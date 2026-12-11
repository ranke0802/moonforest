import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {isStaleBuildError,runningMainModule,newBuildOut,checkNewBuild,buildUpdateUrl,watchStaleBuild} from '../src/v03/stale-build.js';
import {createTitleScreen} from '../src/v03/title-screen.js';

test('the failed lazy import of a replaced release is told apart from other errors',()=>{
 for(const message of [
  'Failed to fetch dynamically imported module: https://ranke0802.github.io/moonforest/ArcherPreviewSite/assets/town-shop-OLD12345.js', // Chrome
  'error loading dynamically imported module: https://x/assets/town-shop-OLD12345.js', // Firefox
  'Importing a module script failed.', // Safari
  'Unable to preload CSS for /assets/town-shop-OLD12345.css', // vite
 ])assert.equal(isStaleBuildError(new TypeError(message)),true,message);
 for(const error of [new Error('shop closed'),new TypeError("Cannot read properties of undefined (reading 'x')"),null,undefined,42])assert.equal(isStaleBuildError(error),false);
});

test('the running main module is read from the page scripts',()=>{
 const doc={scripts:[{src:'https://h/moonforest/ArcherPreviewSite/assets/modulepreload-polyfill-P2Xu9kJm.js'},{src:'https://h/moonforest/ArcherPreviewSite/assets/main-Kn_oOA68.js'}]};
 assert.equal(runningMainModule(doc),'main-Kn_oOA68.js');
 assert.equal(runningMainModule({scripts:[{src:'https://h/moonforest/ArcherPreviewSite/assets/moonforestV3-XyZ98765.js'}]}),'moonforestV3-XyZ98765.js','0.3 production entry module is recognised');
 assert.equal(runningMainModule({scripts:[{src:'http://127.0.0.1:4173/src/main.js'}]}),null,'development has no hashed main');
});

test('only a page that names another main module counts as a new release',async()=>{
 const page=main=>`<script type="module" crossorigin src="./assets/${main}"></script>`;
 const calls=[];
 const fetch=html=>async(href,options)=>{calls.push([href,options.cache]);return {ok:true,text:async()=>html};};
 assert.equal(await newBuildOut({fetch:fetch(page('main-NEW00000.js')),href:'https://h/moonforest-0.3.html',main:'main-Kn_oOA68.js'}),true);
 assert.equal(await newBuildOut({fetch:fetch(page('moonforestV3-NEW99999.js')),href:'https://h/moonforest-0.3.html',main:'moonforestV3-OLD11111.js'}),true,'detects new moonforestV3 build');
 assert.equal(await newBuildOut({fetch:fetch(page('moonforestV3-OLD11111.js')),href:'https://h/moonforest-0.3.html',main:'moonforestV3-OLD11111.js'}),false,'same moonforestV3 build');
 assert.deepEqual(calls[0],['https://h/moonforest-0.3.html','reload'],'past the HTTP cache');
 assert.equal(await newBuildOut({fetch:fetch(page('main-Kn_oOA68.js')),href:'x',main:'main-Kn_oOA68.js'}),false,'same release: a network failure, no reload');
 assert.equal(await newBuildOut({fetch:async()=>{throw new TypeError('Failed to fetch');},href:'x',main:'main-Kn_oOA68.js'}),false,'offline');
 assert.equal(await newBuildOut({fetch:async()=>({ok:false,text:async()=>''}),href:'x',main:'main-Kn_oOA68.js'}),false);
 assert.equal(await newBuildOut({fetch:fetch('<html>maintenance</html>'),href:'x',main:'main-Kn_oOA68.js'}),false,'a page without the game');
 assert.equal(await newBuildOut({fetch:fetch(page('main-NEW00000.js')),href:'x',main:null}),false,'development');
});

test('the watch calls recover once per failure, listens again after rearm, and lets go on dispose',()=>{
 const view=new EventTarget(),seen=[];
 const watch=watchStaleBuild({view,recover:error=>seen.push(error)});
 const preload=payload=>{const event=new Event('vite:preloadError',{cancelable:true});event.payload=payload;view.dispatchEvent(event);return event;};
 const rejection=reason=>{const event=new Event('unhandledrejection');event.reason=reason;view.dispatchEvent(event);};
 rejection(new Error('unrelated'));assert.equal(seen.length,0);
 const first=new TypeError('Failed to fetch dynamically imported module: x');
 const event=preload(first);assert.deepEqual(seen,[first]);assert.equal(event.defaultPrevented,false,'the import still fails for its caller');
 rejection(first);preload(first);assert.equal(seen.length,1,'one recovery at a time');
 watch.rearm();rejection(first);assert.equal(seen.length,2);
 watch.rearm();watch.dispose();preload(first);rejection(first);assert.equal(seen.length,2);
});

test('boot saves and reloads into the same record only for a new release',()=>{
 const boot=readFileSync(new URL('../src/v03/boot.js',import.meta.url),'utf8');
 const body=boot.slice(boot.indexOf('async function reloadForNewBuild'),boot.indexOf('async function reloadForNewBuild')+900);
 assert.match(body,/if\(!fresh\)\{api\.toast\?\.\(t\('toast\.failed'\)\);staleBuild\.rearm\(\);return;\}/);
 assert.match(body,/save\.touch\(metaPatch\(\)\);(?:saveStore\?\.captureSlotBackup\(save\.slot\);)?if\(reloadInto\(save\.slot,'load',gameState\(\)\.character,/);
 assert.match(boot,/staleBuild\.dispose\(\)/);
});

test('checkNewBuild detects a newer release past cache, ignores same/offline/dev, and buildUpdateUrl creates a clean cache-bypassing URL',async()=>{
 const page=main=>`<script type="module" crossorigin src="./assets/${main}"></script>`;
 const calls=[];
 const fakeFetch=html=>async(href,options)=>{calls.push([href,options.cache]);return {ok:true,text:async()=>html};};
 const latest=await checkNewBuild({
  fetch:fakeFetch(page('moonforestV3-NEW99999.js')),
  href:'https://ranke0802.github.io/moonforest/ArcherPreviewSite/moonforest-0.3.html?rev=old123&_v=OLD11111',
  main:'moonforestV3-OLD11111.js',
  now:()=>1700000000000,
 });
 assert.equal(latest,'moonforestV3-NEW99999.js');
 assert.equal(calls[0][0],'https://ranke0802.github.io/moonforest/ArcherPreviewSite/moonforest-0.3.html?_chk=1700000000000');
 assert.equal(calls[0][1],'no-store');
 assert.equal(await checkNewBuild({fetch:fakeFetch(page('moonforestV3-OLD11111.js')),href:'https://h/moonforest-0.3.html',main:'moonforestV3-OLD11111.js'}),null,'same build');
 assert.equal(await checkNewBuild({fetch:async()=>{throw new TypeError('offline');},href:'https://h/moonforest-0.3.html',main:'moonforestV3-OLD11111.js'}),null,'offline ignored');
 assert.equal(await checkNewBuild({fetch:fakeFetch(page('moonforestV3-NEW99999.js')),href:'https://h/moonforest-0.3.html',main:null}),null,'dev mode skipped');

 assert.equal(
  buildUpdateUrl('https://ranke0802.github.io/moonforest/ArcherPreviewSite/moonforest-0.3.html?rev=old&_chk=1&slot=2','moonforestV3-DS4CaGJL.js'),
  'https://ranke0802.github.io/moonforest/ArcherPreviewSite/moonforest-0.3.html?slot=2&_v=DS4CaGJL',
 );
});

test('title screen keeps update button hidden by default and reveals it only when a new release is detected',()=>{
 const {document}=parseHTML('<!doctype html><html><body></body></html>');
 const screen=createTitleScreen({doc:document});
 try{
  const btn=document.querySelector('.v03-title-update');
  assert.ok(btn,'update button mounted');
  assert.equal(btn.hidden,true,'hidden by default when up to date');
  let applied=0;
  screen.setUpdateAvailable(true,()=>{applied++;});
  assert.equal(btn.hidden,false,'shown when newer release detected');
  assert.equal(btn.disabled,false);
  btn.click();
  assert.equal(applied,1,'clicking invokes update handler once');
  assert.equal(btn.disabled,true,'prevents duplicate clicks while applying');
  btn.click();
  assert.equal(applied,1);
  screen.setUpdateAvailable(false);
  assert.equal(btn.hidden,true);
 }finally{
  screen.dispose();
 }
});
