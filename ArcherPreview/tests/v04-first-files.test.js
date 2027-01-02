import {besideFight} from '../src/v03/title-camera.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {beginPlayerFiles,prepareStartupResources} from '../src/startup-resources.js';
import {placedSources} from '../src/authored-placement-runtime.js';
import {ASSET_CATALOG} from '../src/asset-catalog.js';
import {loadingArtResources} from '../src/loading-art.js';
import {applyMinimapArrivalPose} from '../src/minimap-travel.js';
import {CAST_CACHE,fetchCastBytes} from '../src/v03/cast-buffers.js';
import {setFast} from '../src/fast-switch.js';

// The heroine's own files are on the line before there is a world, what the placed props are made of comes with the first download, and the
// first plan is made for the view the load ends with (2026-12-30).
const moment=()=>new Promise(resolve=>setTimeout(resolve,3)),until=async f=>{for(let i=0;i<3000&&!f();i++)await moment();assert.ok(f(),'it never came');};
const content=letter=>'content/'+letter.repeat(64)+'.bin',name=path=>path.split('/').at(-1);
let page=0;
// A site with its lists; every content file waits until the test lets it come.
function site({hers='abc',map='de',ground='f',broken=''}={}){
 const base=`https://first-files.test/${++page}/assets/`,sizes=Object.fromEntries([...loadingArtResources.map(name),...[...hers+map+ground+'012'].map(l=>name(content(l)))].map(file=>[file,4]));
 const lists={'resource-index':{version:1,revision:String(page).padStart(64,'0'),files:sizes,bundles:[]},hero:{resources:[...hers].map(content)},floor:{resources:[...ground].map(content)},
  sky:{texture:content('0')},environment:{assets:{scarecrow:{resources:[]}}},'ktx2-decoder':{urls:{a:content('1')}},'meshopt-decoder':{url:content('2')}};
 let all=false;const asked=[],gates=new Map(),store=new Map(),before={fetch:globalThis.fetch,caches:globalThis.caches};
 globalThis.caches={open:async()=>({match:async key=>store.get(String(key))?.clone(),put:async(key,response)=>{store.set(String(key),new Response(await response.arrayBuffer()));},keys:async()=>[...store.keys()].map(url=>({url})),delete:async key=>store.delete(String(key))})};
 globalThis.fetch=async (url,options)=>{const path=String(url?.href??url).split('?')[0];if(!path.startsWith(base))throw new Error('not of this site '+path);const list=path.slice(base.length).replace('.json','');
  if(list in lists)return new Response(JSON.stringify(lists[list]));asked.push(name(path)[0]);
  if(broken.includes(name(path)[0]))throw new Error('no line');return new Promise((resolve,reject)=>{const come=()=>resolve(new Response(new Uint8Array(4)));options?.signal?.addEventListener('abort',()=>reject(options.signal.reason));gates.set(name(path)[0],come);if(all||loadingArtResources.some(file=>name(file)===name(path)))come();});};
 const observable={addOnce:f=>f,add:f=>f,remove(){}},world={edition:'moonforest-0.4',gameplayV03:true,mapId:'great-plains',groundManifest:'floor',scene:{onDisposeObservable:observable},villagePrepared:{resources:[...map].map(content),plan:[]}};
 return {url:new URL(base+'hero.json'),asked,store,world,come:(...letters)=>{for(const l of letters)gates.get(l)?.();},everything:()=>{all=true;for(const come of gates.values())come();},back:()=>Object.assign(globalThis,before)};
}
const flag=promise=>{const seen={state:'waiting'};promise.then(()=>{seen.state='here';},()=>{seen.state='failed';});return seen;};

test('her files are asked for before anybody has a plan, two at a time; which they are is known before they are here',async()=>{
 const s=site();try{
  const hers=beginPlayerFiles(s.url),known=flag(hers.known),job=flag(hers.job),told=[];hers.onProgress=()=>told.push(hers.last.loaded);
  await until(()=>s.asked.length===2);assert.deepEqual(s.asked,['a','b']);assert.equal(known.state,'here');assert.equal(job.state,'waiting');assert.equal(hers.files,3);
  s.come('a','b');await until(()=>s.asked.length===3);s.come('c');await until(()=>job.state==='here');assert.equal(hers.last.loaded,12);assert.ok(told.length);assert.deepEqual([hers.settled,hers.failed],[true,false]);assert.equal(s.store.size,3);
 }finally{s.back();}
});

test('the first plan leaves hers out and waits for them: nothing is fetched twice, the card counts all bytes, the end is the end of both',async()=>{
 const s=site();try{
  const hers=beginPlayerFiles(s.url),progress=[];let plan=null;
  const whole=prepareStartupResources(s.world,s.url,state=>progress.push({...state}),()=>{},{playerFiles:hers,onPlan:p=>{plan=p;}}),end=flag(whole);
  await until(()=>plan&&s.asked.length>=5);const her=flag(plan.ready('player')),floor=flag(plan.ready('ground'));
  s.come(...'120fde');await until(()=>s.asked.includes('e'));s.come(...'120fde');await until(()=>floor.state==='here');await moment();
  assert.equal(end.state,'waiting','the map is here, she is not');assert.equal(her.state,'waiting');
  s.come('a','b');await until(()=>s.asked.includes('c'));s.come('c');assert.deepEqual((await whole).resources,[...'abc'].map(content));assert.equal(her.state,'here');
  assert.equal(new Set(s.asked).size,s.asked.length,'every file once');const last=progress.at(-1);assert.equal(last.loaded,last.total);assert.equal(last.total,4*s.asked.length);assert.equal(last.complete,true);assert.equal(hers.onProgress,null);
  assert.equal(s.world.startupResources.files,s.asked.length);
 }finally{s.back();}
});

test('hers have failed before the plan: the plan takes them back; they fail after it: the load hears it',async()=>{
 const s=site({broken:'a'});try{
  const hers=beginPlayerFiles(s.url);await until(()=>hers.failed);await hers.known;assert.equal(s.asked.filter(l=>l==='a').length>0,true);
  let plan=null;const again=prepareStartupResources(s.world,s.url,()=>{},()=>{},{playerFiles:hers,onPlan:p=>{plan=p;}});again.catch(()=>{});await until(()=>plan);const n=s.asked.length;
  s.everything();await assert.rejects(again,/no line/);assert.ok(s.asked.length>=n);assert.equal(flag(plan.ready('ground')).state,'waiting');
 }finally{s.back();}
 const t=site();try{
  const hers=beginPlayerFiles(t.url);let plan=null;const whole=prepareStartupResources(t.world,t.url,()=>{},()=>{},{playerFiles:hers,onPlan:p=>{plan=p;}});whole.catch(()=>{});await until(()=>plan&&t.asked.includes('a'));
  hers.cancel();await assert.rejects(whole);assert.equal(hers.failed,true);
 }finally{t.back();}
});

test('another list than hers (the pictures\' size was changed meanwhile), or none: the plan is whole as before',async()=>{
 const s=site();try{
  const other={url:new URL('other.json',s.url),failed:false,known:Promise.resolve(),job:new Promise(()=>{})};let plan=null;
  const whole=prepareStartupResources(s.world,s.url,()=>{},()=>{},{playerFiles:other,onPlan:p=>{plan=p;}});await until(()=>plan);
  s.everything();await whole;assert.ok(['a','b','c','d','e'].every(l=>s.asked.includes(l)));
 }finally{s.back();}
});

test('what the placed props are made of is in the first download; a list that cannot be read, or a file the size list does not know, stops nothing',async()=>{
 const s=site();try{
  let plan=null;const whole=prepareStartupResources(s.world,s.url,()=>{},()=>{},{placedFiles:async()=>[content('d'),'content/'+'9'.repeat(64)+'.bin',content('b')],onPlan:p=>{plan=p;}});await until(()=>plan);
  s.everything();await whole;assert.equal(new Set(s.asked).size,s.asked.length);assert.ok(!s.asked.includes('9'));
  const t=site();let other=null;const second=prepareStartupResources(t.world,t.url,()=>{},()=>{},{placedFiles:async()=>{throw new Error('no list');},onPlan:p=>{other=p;}});await until(()=>other);t.everything();await second;t.back();
 }finally{s.back();}
 // The same question the props' own loader asks: every kind once, its near model's files, a broken list names none.
 const kinds=Object.values(ASSET_CATALOG.assets??ASSET_CATALOG).flat?.().slice?.(0,3)??[],rows=kinds.filter(k=>k?.runtime).map(k=>({assetId:k.assetId??k.id,assetVersion:k.assetVersion??k.version}));
 if(rows.length>1){const read=[],lists=await Promise.all(placedSources([...rows,...rows],{catalog:ASSET_CATALOG,baseUrl:new URL('https://moon.test/'),world:{touchDevice:true,gameplayV03:true},readManifest:async url=>{read.push(url.href);if(read.length===1)throw new Error('gone');return {assets:Object.fromEntries(kinds.map(k=>[k.runtime.assetKey,{lods:[{level:0,resources:['near']},{level:2,resources:['far']}]}]))};}}));
  assert.equal(lists.length,new Set(rows.map(r=>r.assetId+'@'+r.assetVersion)).size);assert.deepEqual(lists[0],[]);assert.deepEqual(lists.at(-1),['near']);}
});

test('the first plan looks where the load ends: her back on the way she faces, or as the player left the camera; asked twice it is the same view',()=>{
 const text=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),body=/function placeFirstCamera\(arrival=null\)\{[\s\S]*?\n\}/.exec(text)[0];
 assert.match(text,/world\.camera\.beta=1\.25;if\(isVillage\(\)&&world\.gameplayV03\)applyMinimapArrivalPose\(actor,world\.camera,input\.panOffset,\{destination:character,position:mapSpawn\(\)\}\)/,'this is how the load ends');
 const engine=new NullEngine(),scene=new Scene(engine);
 try{
  const camera=new ArcRotateCamera('c',1.194,1.18,4.8,new Vector3(0,1.02,0),scene),world={camera,terrain:{heightAt:()=>.02}},spawn={x:-87,z:-32};
  const make=(first,resumePose=null,two=false)=>new Function('world','resetCamera','isVillage','villageOverview','villageHorizon','mapSpawn','Vector3','WARRIOR_DIMENSIONS','FIRST_VIEW','resumePose','cameraZoom','isV2','applyMinimapArrivalPose','character','turnToTwo','return '+body)(
   world,()=>{camera.alpha=Math.PI*.38;camera.beta=.88;camera.radius=13;},()=>true,false,false,()=>spawn,Vector3,{stableFocusHeight:1.45},first,resumePose,{apply(){}},()=>true,applyMinimapArrivalPose,'warrior-plains',(lens,yaw)=>{if(two&&Number.isFinite(yaw))lens.alpha=besideFight(yaw);});
  const place=make(true);place();const once=[...camera.getViewMatrix().m];place();assert.deepEqual([...camera.getViewMatrix().m],once);
  const actor={rotation:{y:0}},end={alpha:0};applyMinimapArrivalPose(actor,end,null,{destination:'warrior-plains',position:spawn});assert.equal(camera.alpha,end.alpha);assert.equal(camera.beta,1.25);assert.equal(camera.radius,13);assert.equal(camera.target.x,-87);
  place({yaw:1});assert.equal(camera.beta,.88,'somebody who comes in on the road keeps the way he came');
  make(true,{yaw:0,camera:{alpha:2,beta:1.1,radius:9}})();assert.deepEqual([camera.alpha,camera.beta,camera.radius],[2,1.1,9]);
  make(true,{yaw:0})();assert.equal(camera.beta,.88);
  // The title of Joachim and Elena is seen from the side of the fight, whichever way she had been left looking (v03/title-camera.js besideFight; the title's own lens goes there: v04-title-fight).
  make(true,null,true)();assert.equal(camera.alpha,besideFight(actor.rotation.y));assert.ok(Math.abs(Math.atan2(Math.sin(camera.alpha-end.alpha),Math.cos(camera.alpha-end.alpha)))>2,'not from behind her');assert.equal(camera.beta,1.25);
  make(true,{yaw:.4,camera:{alpha:2,beta:1.1,radius:9}},true)();assert.deepEqual([camera.alpha,camera.beta,camera.radius],[besideFight(.4),1.1,9]);
  assert.match(text,/const turnToTwo=\(camera,yaw\)=>\{if\(twoOnTitle&&world\.firstPicture&&Number\.isFinite\(yaw\)\)camera\.alpha=besideFight\(yaw\);\};/);assert.match(text,/restoreMapCamera\(\);turnToTwo\(world\.camera,actor\.rotation\.y\);/,'and so the load ends');
 }finally{scene.dispose();engine.dispose();}
});

test('immutable content-hashed cast models reuse persistent Cache Storage on revisit and never cache 404s or unhashed paths',async()=>{
 const store=new Map(),opened=[],beforeCaches=globalThis.caches;
 globalThis.caches={open:async name=>{opened.push(name);return {match:async k=>store.get(String(k))?.clone(),put:async(k,r)=>{store.set(String(k),new Response(await r.arrayBuffer(),{status:r.status}));},keys:async()=>[...store.keys()].map(url=>({url})),delete:async k=>store.delete(String(k))};}};
 let calls=0;
 const payload=new Uint8Array([1,2,3,4,5,6,7,8]).buffer;
 const get=async url=>{calls++;if(String(url).includes('missing'))return new Response('',{status:404});return new Response(payload.slice(0),{status:200,headers:{'Content-Type':'model/gltf-binary'}});};
 try{
  const hashed=new URL('https://moon.test/ArcherPreviewSite/assets/rika-r1/rika-a1b2c3d4.glb');
  const first=await fetchCastBytes(hashed,{get});
  assert.equal(first.byteLength,8);assert.equal(calls,1);assert.equal(opened[0],CAST_CACHE);
  await new Promise(r=>setTimeout(r,5));
  const second=await fetchCastBytes(hashed,{get});
  assert.equal(second.byteLength,8);assert.equal(calls,1,'second load hits Cache Storage with zero network calls');
  const unhashed=new URL('https://moon.test/ArcherPreviewSite/assets/plain.glb');
  await fetchCastBytes(unhashed,{get});await fetchCastBytes(unhashed,{get});
  assert.equal(calls,3,'unhashed files bypass immutable cast cache');
  await assert.rejects(fetchCastBytes(new URL('https://moon.test/ArcherPreviewSite/assets/missing-a1b2c3d4.glb'),{get}),/404/);
  assert.equal(store.size,1,'404 failure is never cached');
  setFast('load',false);
  const bypassed=await fetchCastBytes(hashed,{get});
  assert.equal(bypassed.byteLength,8);assert.equal(calls,5,'?fast-load=0 bypasses cast Cache Storage');
 }finally{setFast('load',true);globalThis.caches=beforeCaches;}
});
