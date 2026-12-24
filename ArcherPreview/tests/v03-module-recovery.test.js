import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {parseHTML} from 'linkedom';
import {createLoadingView} from '../src/loading-view.js';

const source=name=>readFileSync(new URL('../public/'+name,import.meta.url),'utf8');
const scope='https://example.test/game/';
function worker(responses,{page='moonforest-0.4.html',onDelay}={}){
 const calls=[],delays=[],listeners=[];
 const context=vm.createContext({URL,Response,console,
  setTimeout(fn,ms){delays.push(ms);onDelay?.();return setTimeout(fn,0);},clearTimeout,
  self:{registration:{scope},clients:{get:async()=>({url:scope+page})},
   addEventListener(type,fn){if(type==='fetch')listeners.push(fn);}},
  fetch:async(request,options)=>{
   calls.push({url:request.url,options});
   const next=responses[calls.length-1];
   if(next instanceof Error)throw next;
   return new Response('module',{status:next.status??next,headers:next.headers});
  },
 });
 context.importScripts=path=>vm.runInContext(source(path),context);
 vm.runInContext(source('resource-cache-0.4-r1.js'),context);
 return {calls,delays,load(path,init){
  let found;const event={clientId:'tab',request:new Request(new URL(path,scope),init),respondWith(p){assert.equal(found,undefined);found=p;}};
  for(const fn of listeners)fn(event);
  return found;
 }};
}
const shader='assets/shadows.fragment-Cm7EQpx0.js';
test('a transient JS module response is retried once, keeping the URL and bypassing the failed response',async()=>{
 for(const problem of [502,503,504,new TypeError('Failed to fetch')]){
  const sw=worker([problem,200]);
  assert.equal((await sw.load(shader)).status,200);
  assert.equal(sw.calls.length,2);assert.deepEqual(sw.delays,[160]);
  assert.equal(sw.calls[0].url,sw.calls[1].url);assert.equal(sw.calls[1].options.cache,'reload');
 }
 const repeat=worker([503,503]);assert.equal((await repeat.load(shader)).status,503);assert.equal(repeat.calls.length,2);
});
test('hashed imports recover in the Galaxy shell and its 0.3 game frame',async()=>{
 for(const page of ['moonforest-shell.html?rev=build','moonforest-shell.html?game=moonforest-0.4.html','moonforest-0.4.html?character=warrior-plains']){
  const sw=worker([503,200],{page});assert.equal((await sw.load(shader)).status,200);assert.equal(sw.calls.length,2);
 }
 for(const page of ['moonforest-0.3.html','elsewhere/moonforest-shell.html']){
  const sw=worker([503],{page});assert.equal((await sw.load(shader)).status,503);assert.equal(sw.calls.length,1);
 }
});

test('only a retryable response for an eligible client and JS URL gets another request',async()=>{
 for(const status of [200,401,404,429,500]){
  const sw=worker([status]);assert.equal((await sw.load(shader)).status,status);assert.equal(sw.calls.length,1);
 }
 for(const page of ['moonforest-0.2.html','index.html']){
  const sw=worker([503],{page});assert.equal((await sw.load(shader)).status,503);assert.equal(sw.calls.length,1);
 }
 const sw=worker([]);
 for(const path of ['assets/scene.js','assets/nested/scene-Cm7EQpx0.js','https://other.test/game/'+shader,'assets/tree-Cm7EQpx0.glb']){
  assert.equal(sw.load(path),undefined);
 }
 assert.equal(sw.load(shader,{method:'POST'}),undefined);
 assert.equal(sw.load(shader,{headers:{Range:'bytes=2-3'}}),undefined);
 const wait=worker([{status:503,headers:{'Retry-After':'1'}},200]);await wait.load(shader);assert.deepEqual(wait.delays,[1000]);
 const later=worker([{status:503,headers:{'Retry-After':'20'}}]);assert.equal((await later.load(shader)).status,503);assert.equal(later.calls.length,1);
 const controller=new AbortController();
 const stopped=worker([503],{onDelay:()=>queueMicrotask(()=>controller.abort())});
 await assert.rejects(stopped.load(shader,{signal:controller.signal}),e=>e.name==='AbortError');
 assert.equal(stopped.calls.length,1);
});
test('a detached lazy import rejection during screen preparation immediately retains its URL through the later timeout',async()=>{
 const {document,window}=parseHTML(readFileSync(new URL('../index.html',import.meta.url),'utf8'));
 let report;
 const card=createLoadingView(document,{clipboard:{writeText:async s=>{report=JSON.parse(s);}}});
 const target=new EventTarget();let preparing=false;
 const stop=card.watchModuleFailures(target,()=>preparing,()=> 'screen');
 const error=new TypeError('Failed to fetch dynamically imported module: '+new URL(shader,scope).href);
 const reject=reason=>target.dispatchEvent(Object.assign(new Event('unhandledrejection'),{reason}));
 card.begin();
 reject(error);assert.equal(card.failed,false);
 preparing=true;reject(new Error('ordinary renderer warning'));assert.equal(card.failed,false);
 reject(error);assert.equal(card.failed,true);assert.equal(card.moduleFailure,error);
 card.fail('time out','time out',{error:new Error('screen timed out after 45000ms')});
 document.getElementById('copy-loading-diagnostics').dispatchEvent(new window.Event('click'));await Promise.resolve();
 assert.equal(report.failure.phase,'screen');assert.equal(report.failure.message,error.message);
 assert.equal(report.failure.recovery,'reload-page');assert.equal(document.getElementById('retry-load').hidden,false);
 const navigations=[],page={href:scope+'moonforest-0.4.html?character=warrior-plains',replace:url=>navigations.push(url)};
 assert.equal(card.retryPageIfRequired(page),true);assert.equal(card.retryPageIfRequired(page),true);assert.equal(navigations.length,1);
 stop();card.begin();reject(error);assert.equal(card.failed,false);
});

test('an uncontrolled first visit may auto-refresh once; repeat failures and unavailable storage allow manual retry',t=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const switches=[],values=new Map();
 const prior=Object.fromEntries(['sessionStorage','location'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 const page={href:scope+'moonforest-0.4.html',replace(url){switches.push(url);this.href=url;}};
 const storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:storage});
 Object.defineProperty(globalThis,'location',{configurable:true,value:page});
 t.mock.timers.enable({apis:['setTimeout','Date'],now:Date.UTC(2026,10,30)});
 try{
  const fail=()=>{
   const view=createLoadingView(parseHTML(html).document);
   view.fail('','',{error:new Error('Importing a module script failed.'),retry:false});
   t.mock.timers.tick(401);
   return view;
  };
  fail();assert.equal(switches.length,1);
  t.mock.timers.tick(90000);
  fail();assert.equal(switches.length,1,'an automatic reload marker survives a slow repeat startup');
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,get(){throw new Error('disabled');}});
  page.href=scope+'moonforest-0.4.html';
  const view=fail();assert.equal(switches.length,1);
  assert.equal(view.retryPageIfRequired(page),true);assert.equal(switches.length,2);
 }finally{
  for(const [key,descriptor] of Object.entries(prior)){
   if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];
  }
 }
});

test('resource-cache-0.4-r1 serves immutable hashed JS chunks cache-first, preserves retry and never caches failures',async()=>{
 const stores=new Map();
 const caches={async open(name){
  if(!stores.has(name))stores.set(name,new Map());
  const map=stores.get(name);
  return {
   async match(url){const hit=map.get(url);return hit?new Response(hit,{status:200}):undefined;},
   async put(url,res){map.set(url,await res.text());},
   async keys(){return [...map.keys()].map(url=>({url}));},
   async delete(req){return map.delete(typeof req==='string'?req:req.url);},
  };
 }};
 const calls=[],listeners=[],pending=[];
 const responses=[200,503,200];
 const context=vm.createContext({URL,Response,console,caches,Map,Set,
  setTimeout(fn){return setTimeout(fn,0);},clearTimeout,
  self:{registration:{scope},clients:{get:async()=>({url:scope+'moonforest-0.4.html'})},
   skipWaiting(){},
   addEventListener(type,fn){if(type==='fetch')listeners.push(fn);}},
  fetch:async(request,options)=>{
   calls.push({url:request.url,options});
   const status=responses[calls.length-1]??200;
   return new Response('chunk-'+calls.length,{status});
  },
 });
 context.importScripts=path=>vm.runInContext(source(path),context);
 vm.runInContext(source('resource-cache-0.4-r1.js'),context);
 const load=async(path,init)=>{
  let found;const event={clientId:'tab',request:new Request(new URL(path,scope),init),respondWith(p){found=p;},waitUntil(p){pending.push(p);}};
  for(const fn of listeners)fn(event);
  const res=await found;await Promise.all(pending.splice(0));return res;
 };
 // First visit fetches from network and populates the separate module cache.
 const first=await load(shader);
 assert.equal(first.status,200);assert.equal(await first.text(),'chunk-1');assert.equal(calls.length,1);
 assert.ok(stores.has('moonforest-modules-0.4-v1'),'uses dedicated module cache separate from moonforest-resources-v1');
 assert.equal(stores.has('moonforest-resources-v1'),false);
 // Revisit hits cache directly without any network round-trip (no 304).
 const second=await load(shader);
 assert.equal(second.status,200);assert.equal(await second.text(),'chunk-1');assert.equal(calls.length,1);
 // Transient 503 on another chunk retries once and caches only the 200 retry.
 const other='assets/v03-AbCdEf12.js';
 const recovered=await load(other);
 assert.equal(recovered.status,200);assert.equal(calls.length,3);
 assert.equal((await load(other)).status,200);assert.equal(calls.length,3,'recovered 200 chunk is now cached');
 // Repair/reload request bypasses cache.
 await load(shader,{headers:{'X-Moonforest-Cache-Repair':'1'}});
 assert.equal(calls.length,4);
 // Immutable content-hashed UI PNG/WebP, WOFF2 font and CSS assets are also served cache-first on revisits.
 for(const asset of ['assets/menu-press-4x4-3CFIB5E5.png','assets/elder-Cr8JbMnp.webp','assets/galmuri-bold-D_UVhCL1.woff2','assets/moonforestV3-AbCdEf12.css']){
  const before=calls.length;
  assert.equal((await load(asset)).status,200);assert.equal(calls.length,before+1,asset+' fetched once');
  assert.equal((await load(asset)).status,200);assert.equal(calls.length,before+1,asset+' served from cache on revisit');
 }
 // Unhashed assets, nested paths, GLB files and Range requests stay out of the hashed asset cache.
 for(const skip of ['assets/menu.png','assets/nested/icon-3CFIB5E5.png','assets/tree-Cm7EQpx0.glb']){
  let handled=false;const event={clientId:'tab',request:new Request(new URL(skip,scope)),respondWith(){handled=true;},waitUntil(){}};
  for(const fn of listeners)fn(event);
  assert.equal(handled,false,skip+' is ignored by r3');
 }
 {
  let handled=false;const event={clientId:'tab',request:new Request(new URL('assets/gallop-CivRK8Fi.mp3',scope),{headers:{Range:'bytes=0-1023'}}),respondWith(){handled=true;},waitUntil(){}};
  for(const fn of listeners)fn(event);
  assert.equal(handled,false,'Range requests are never intercepted by r3');
 }
 // Google Fonts @import is no longer render-blocking in styles.css and loads asynchronously in moonforest-0.4.html.
 const css=readFileSync(new URL('../src/styles.css',import.meta.url),'utf8');
 assert.equal(css.includes('@import'),false,'styles.css must not contain blocking @import');
 const html=readFileSync(new URL('../moonforest-0.4.html',import.meta.url),'utf8');
 assert.match(html,/rel="stylesheet"[^>]+fonts\.googleapis\.com[^>]+media="print"[^>]+onload="this\.media='all'"/);
});

// 2026-12-24: after the game had stopped in E33 its own button left an empty dark map with no quest and no companion.
test('once the running game has stopped, its button begins the page anew; 0.2 and a failed download load again in place',async()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),source=main.slice(main.indexOf('async function retryLoading(){'));const retry=source.slice(0,source.indexOf('\n}\n')+2);
 const run=async({edition,failure})=>{const log=[];await Function('loadingView','loadingAsset','mapTransition','frameFailure','versionRoute','runBeforePageReload','location','loadCharacter',`${retry};return retryLoading();`)(
  {retryPageIfRequired:()=>false},false,null,failure,{edition},async()=>{log.push('saved');},{reload:()=>log.push('reload')},async()=>{log.push('hero');});await new Promise(resolve=>setImmediate(resolve));return log.join();};
 assert.equal(await run({edition:'moonforest-0.4',failure:{message:'x'}}),'saved,reload');assert.equal(await run({edition:'moonforest-0.4',failure:null}),'hero');assert.equal(await run({edition:null,failure:{message:'x'}}),'hero');
});
