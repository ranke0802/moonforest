import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {ResourceDownloads,resourceUrl,recentResourceDownloadStats} from '../src/resource-downloads.js';
import {modelByteProgress} from '../src/v03/model-byte-progress.js';
import {createLoadingView} from '../src/loading-view.js';
const base='https://example.test/ArcherPreviewSite/assets/',a='content/'+'a'.repeat(64)+'.bin',b='content/'+'b'.repeat(64)+'.ktx2';
function setup(){
 const stored=new Map(),calls=[],events=[];
 const sizes={[a.split('/').at(-1)]:8,[b.split('/').at(-1)]:12};
 const cache={async match(url){return stored.get(url)?.clone();},async put(url,r){stored.set(url,new Response(await r.arrayBuffer()));},async delete(url){stored.delete(url);}};
 const downloads=new ResourceDownloads(sizes,base,{cacheStorage:{async open(){return cache;}},fetcher:async url=>{
  calls.push(url);const length=sizes[new URL(url).pathname.split('/').at(-1)];
  return new Response(new ReadableStream({async start(c){c.enqueue(new Uint8Array(3));await new Promise(r=>setTimeout(r,1));c.enqueue(new Uint8Array(length-3));c.close();}}));
 }});
 return {stored,calls,events,downloads,cache};
}
test('byte progress has a fixed missing-byte denominator, streams chunks, deduplicates revisions and survives reload',async()=>{
 const s=setup();await s.downloads.prepare([a,a+'?rev=old',b],e=>s.events.push(e));
 assert.equal(s.calls.length,2);assert.ok(s.events.every(e=>e.total===20));
 assert.ok(s.events.some(e=>e.loaded===3&&e.ratio===.15));assert.equal(s.events.at(-1).loaded,20);assert.equal(s.events.at(-1).complete,true);
 const state=await s.downloads.prepare([a+'?rev=new',b]);assert.equal(state.total,0);assert.equal(state.cached,20);assert.equal(s.calls.length,2);
 await s.cache.delete(resourceUrl(b,base));const changed=await s.downloads.prepare([a,b]);assert.equal(changed.total,12);assert.equal(s.calls.length,3);
});
test('queued streaming jobs never download concurrently or repeat a shared resource',async()=>{
 const s=setup();let concurrent=0,max=0;const fetcher=s.downloads.fetcher;
 s.downloads.fetcher=async(...args)=>{max=Math.max(max,++concurrent);await new Promise(r=>setTimeout(r,4));const result=await fetcher(...args);concurrent--;return result;};
 await Promise.all([s.downloads.prepare([a,b]),s.downloads.prepare([a]),s.downloads.prepare([b])]);assert.equal(max,1);assert.equal(s.calls.length,2);
});
test('failed or truncated downloads cannot complete progress or remain cached; no automatic retry',async()=>{
 const s=setup();s.downloads.fetcher=async()=>new Response(new Uint8Array(3));
 await assert.rejects(s.downloads.prepare([a],e=>s.events.push(e)),/불완전/);assert.equal(s.stored.size,0);assert.ok(s.events.every(e=>!e.complete));
 s.downloads.fetcher=async()=>new Response('',{status:503});await assert.rejects(s.downloads.prepare([b]),/503/);assert.equal(s.stored.size,0);
});
test('denied persistent storage avoids prefetching a second copy and reports unknown progress',async()=>{
 const s=setup();s.downloads.storage={async open(){throw new Error('denied');}};
 await s.downloads.prepare([a],e=>s.events.push(e));assert.equal(s.calls.length,0);assert.equal(s.events.at(-1).unavailable,true);
});

test('large downloads have one body consumer, bounded reads and throttled byte progress',async()=>{
 const s=setup(),events=[];let produced=0,consumed=0,maximum=0,ticks=0,storedBytes=0;
 s.downloads.sizes[a.split('/').at(-1)]=1000;s.downloads.now=()=>ticks++;
 s.downloads.fetcher=async()=>{
  const response=new Response(new ReadableStream({pull(c){
   if(produced===1000){c.close();return;}produced++;maximum=Math.max(maximum,produced-consumed);c.enqueue(new Uint8Array(1));
  }},{highWaterMark:0}),{headers:{'Content-Encoding':'gzip','Content-Length':'20','Content-Type':'application/octet-stream'}});
  response.clone=()=>{throw new Error('Body must not be cloned');};return response;
 };
 s.cache.put=async(url,response)=>{
  assert.equal(response.headers.get('Content-Encoding'),null);assert.equal(response.headers.get('Content-Length'),'1000');
  const reader=response.body.getReader();for(;;){const {done,value}=await reader.read();if(done)break;consumed+=value.byteLength;storedBytes+=value.byteLength;}
 };
 const result=await s.downloads.prepare([a],x=>events.push(x));
 assert.equal(storedBytes,1000);assert.ok(maximum<=1);assert.ok(events.length<=13,'no per-chunk DOM updates');
 assert.equal(result.loaded,1000);assert.equal(result.complete,true);assert.equal(events.at(-1).ratio,1);
});

test('mid-stream network failure and oversized bodies never become cache hits',async()=>{
 for(const oversized of [false,true]){
  const s=setup();let pulls=0;
  s.downloads.fetcher=async()=>new Response(new ReadableStream({pull(c){
   if(oversized){c.enqueue(new Uint8Array(9));c.close();}
   else if(pulls++===0)c.enqueue(new Uint8Array(3));else c.error(new Error('connection lost'));
  }}));
  await assert.rejects(s.downloads.prepare([a]),oversized?/불완전/:/connection lost/);assert.equal(s.stored.size,0);
 }
});

test('quota rejection cancels the stream and stops prefetch without retrying the plan',async()=>{
 const s=setup();let cancelled=0;
 s.downloads.fetcher=async url=>{s.calls.push(url);return new Response(new ReadableStream({cancel(){cancelled++;}}));};
 s.cache.put=async()=>{throw new DOMException('quota','QuotaExceededError');};
 const state=await s.downloads.prepare([a,b]);
 assert.equal(state.storageAvailable,false);assert.equal(state.complete,false);assert.equal(cancelled,1);assert.equal(s.calls.length,1);
 await s.downloads.prepare([a,b]);assert.equal(s.calls.length,1,'actual loader handles storage fallback; prefetch does not repeat');
});
test("a browser's CacheStorage write error falls back to the HTTP loader",async()=>{
 const s=setup();
 s.cache.put=async()=>{throw new DOMException('Cache.put() encountered a network error','NetworkError');};
 const state=await s.downloads.prepare([a,b],e=>s.events.push(e));
 assert.equal(state.storageAvailable,false);
 assert.equal(state.complete,false);
 assert.equal(s.events.at(-1).unavailable,true);
 assert.equal(s.calls.length,1);
 await s.downloads.prepare([a,b]);
 assert.equal(s.calls.length,1);
});
test('a truncated response cannot fall back when CacheStorage wraps the body error',async()=>{
 const s=setup();
 s.downloads.fetcher=async()=>new Response(new Uint8Array(3));
 s.cache.put=async(url,response)=>{
  try{await response.arrayBuffer();}
  catch{throw new DOMException('Cache.put() encountered a network error','NetworkError');}
 };
 await assert.rejects(s.downloads.prepare([a],e=>s.events.push(e)),/불완전/);
 assert.ok(s.events.every(e=>!e.unavailable&&!e.complete));
});

test('map departure cancels the active stream and queued jobs but preserves completed files for the next map',async()=>{
 const s=setup();await s.downloads.prepare([a]);let signal,cancelled=0,started;
 const reading=new Promise(resolve=>{started=resolve;});
 s.downloads.fetcher=async(url,options)=>{
  s.calls.push(url);signal=options.signal;
  let first=true;
  return new Response(new ReadableStream({pull(c){if(first){first=false;c.enqueue(new Uint8Array(3));}else started();},cancel(){cancelled++;}},{highWaterMark:0}));
 };
 const active=s.downloads.prepare([b]),queued=s.downloads.prepare([b]);
 const results=Promise.allSettled([active,queued]);await reading;
 s.downloads.cancel();s.downloads.cancel();
 const settled=await results;assert.ok(settled.every(r=>r.status==='rejected'&&r.reason.name==='AbortError'));
 assert.ok(signal.aborted);assert.equal(cancelled,1);assert.equal(s.calls.length,2);
 assert.equal(s.stored.size,1);assert.ok(s.stored.has(resourceUrl(a,base)));assert.ok(!s.stored.has(resourceUrl(b,base)));
 const next=new ResourceDownloads(s.downloads.sizes,base,{cacheStorage:s.downloads.storage,fetcher:()=>{throw new Error('Cached bytes should not be requested');}});
 assert.equal((await next.prepare([a])).total,0);
});

test('departure before the queue runs causes no network calls or completed progress',async()=>{
 const s=setup(),pending=s.downloads.prepare([a,b],e=>s.events.push(e));s.downloads.cancel();
 await assert.rejects(pending,{name:'AbortError'});assert.equal(s.calls.length,0);assert.equal(s.events.length,0);
});

test('initial loading curtain stays up after all download bytes until the first scene is ready',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(html,/<html[^>]+data-loading="true"/);assert.match(html,/#app>#loading\{[^}]+background:#000/);assert.match(html,/html\[data-loading\] #app>:not\(#loading\)\{visibility:hidden!important/);
 const {document:doc}=parseHTML(html),get=id=>doc.getElementById(id),view=createLoadingView(doc);view.begin('warrior-v3');
 view.download({loaded:25e6,total:100e6,ratio:.25});assert.equal(get('loading-text').textContent,'불러오는 중 (25.0/100.0MB)');assert.equal(get('loading-progress').style.width,'17.5%');assert.equal(doc.querySelector('[role="progressbar"]').getAttribute('aria-valuenow'),'18');
 view.download({loaded:100e6,total:100e6,ratio:1,complete:true});view.preparing();assert.equal(get('loading').hidden,false);assert.equal(doc.documentElement.dataset.loading,'true');
 assert.equal(get('loading-progress').style.width,'70%');view.reveal();assert.equal(get('loading-progress').style.width,'100%');assert.equal(get('loading').hidden,true);assert.equal(doc.documentElement.dataset.loading,undefined);
});

test('Cache Storage reads are counted apart from transfers: key lists, matches and their time',async()=>{
 const names=Array.from({length:20},(_,i)=>'content/'+String(i).padStart(2,'0').repeat(32)+'.bin'),sizes=Object.fromEntries(names.map(n=>[n.split('/').at(-1),4]));
 let clock=0,keyLists=0;const stored=new Set(names.map(n=>resourceUrl(n,base)));
 const cache={async keys(){keyLists++;clock+=7;return [...stored].map(url=>({url}));},async match(url){clock+=2;return stored.has(url)?new Response(new Uint8Array(4)):undefined;},async put(){},async delete(){}};
 const downloads=new ResourceDownloads(sizes,base,{cacheStorage:{async open(){return cache;}},now:()=>clock,fetcher:async()=>{throw new Error('no transfer expected');}});
 await downloads.prepare(names);await downloads.prepare(names);await downloads.prepare(names.slice(0,3));
 const stats=downloads.stats;
 assert.equal(stats.jobs,3);assert.equal(stats.cacheKeyLists,2);assert.equal(keyLists,2,'each large job lists the keys again (the current policy)');
 assert.equal(stats.cacheKeyListMs,14);assert.equal(stats.cacheKeyListMaxMs,7);assert.equal(stats.cacheEntries,20);
 assert.equal(stats.cacheMatches,3);assert.equal(stats.cacheMatchMs,6);assert.equal(stats.downloadBytes,0);assert.equal(stats.cacheHits,43);
 const recent=recentResourceDownloadStats();assert.deepEqual(recent.at(-1),{...stats});assert.notEqual(recent.at(-1),stats,'records get copies');
 assert.ok(recent.length<=8);
});

test('a competing successful writer keeps its bytes when another tab receives a truncated response',async()=>{
 const s=setup(),url=resourceUrl(a,base);
 s.downloads.fetcher=async()=>{
  s.stored.set(url,new Response(new Uint8Array(8).fill(42)));
  return new Response(new Uint8Array(3));
 };
 await assert.rejects(s.downloads.prepare([a]),/불완전/);
 assert.deepEqual(new Uint8Array(await (await s.cache.match(url)).arrayBuffer()),new Uint8Array(8).fill(42));
 assert.equal((await s.downloads.prepare([a])).cached,8);
});
test('storage permission revoked during either cache read falls back to the real loader once',async()=>{
 for(const method of ['keys','match']){
  const s=setup();let refusals=0;
  const paths=Array.from({length:method==='keys'?18:3},(_,i)=>'content/'+i.toString(16).padStart(64,'0')+'.bin');
  for(const path of paths)s.downloads.sizes[path.slice(8)]=4;
  s.cache[method]=async()=>{refusals++;throw new DOMException('Read permission revoked','SecurityError');};
  for(let i=0;i<2;i++){
   const result=await s.downloads.prepare(paths,e=>s.events.push(e));
   assert.equal(result.storageAvailable,false);assert.equal(result.complete,false);
  }
  assert.equal(refusals,1);assert.equal(s.calls.length,0);
  assert.equal(s.events.at(-1).unavailable,true);
  assert.ok(s.downloads.snapshot().files.every(row=>row.status==='loader-fallback'));
 }
});

test('targeted cache comparison checks current keys with bounded concurrency across revisits',async()=>{
 const paths=Array.from({length:19},(_,i)=>'content/'+i.toString(16).padStart(64,'0')+'.bin');
 const sizes=Object.fromEntries(paths.map(p=>[p.slice(8),4]));
 const resident=new Set(paths.map(p=>resourceUrl(p,base)));
 let active=0,peak=0,queries=0,writes=0;
 const cache={async keys(url,options){
   assert.ok(url);assert.equal(options.ignoreVary,true);queries++;peak=Math.max(peak,++active);
   await Promise.resolve();active--;return resident.has(url)?[{url}]:[];
 },async put(url,response){assert.equal((await response.arrayBuffer()).byteLength,4);resident.add(url);writes++;}};
 const dl=new ResourceDownloads(sizes,base,{probeCacheKeys:true,cacheStorage:{open:async()=>cache},
   fetcher:async()=>new Response(new Uint8Array(4))});
 assert.equal((await dl.prepare(paths)).cached,76);assert.equal(writes,0);
 resident.delete(resourceUrl(paths[3],base));
 const revisit=await dl.prepare(paths);assert.equal(revisit.loaded,4);assert.equal(revisit.cached,72);
 assert.equal(queries,38);assert.equal(peak,4);assert.equal(writes,1);
 assert.equal(dl.stats.cacheKeyLists,0);assert.equal(dl.stats.cacheMatches,0);assert.equal(dl.stats.cacheProbeBatches,10);
 cache.keys=async()=>{throw new DOMException('Denied','NotAllowedError');};
 assert.equal((await dl.prepare(paths)).storageAvailable,false);assert.equal(writes,1);
});

test('blocked CacheStorage getter still lets the normal loader fetch once',async()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'caches');
 Object.defineProperty(globalThis,'caches',{configurable:true,get(){throw new DOMException('Storage blocked','SecurityError');}});
 try{
  const downloads=new ResourceDownloads({[a.split('/').at(-1)]:8},base,{fetcher:()=>assert.fail('unexpected prefetch')});
  const state=await downloads.prepare([a]);assert.equal(state.storageAvailable,false);
  const {repairCachedResource}=await import('../src/resource-repair.js');
  assert.equal((await repairCachedResource(resourceUrl(a,base))).status,'unavailable');
 }finally{if(previous)Object.defineProperty(globalThis,'caches',previous);else delete globalThis.caches;}
});

test('adaptive map preparation validates only requested keys on a warm revisit and detects eviction across managers',async()=>{
 const paths=Array.from({length:1270},(_,i)=>'content/'+i.toString(16).padStart(64,'0')+'.bin');
 const sizes=Object.fromEntries(paths.map(path=>[path.slice(8),4])),resident=new Set(paths.map(path=>resourceUrl(path,base)));
 let clock=0,listCalls=0,returnedKeys=0,probeCalls=0,fetches=0,probeCost=1,active=0,peak=0,pendingRead;
 const cache={
   async keys(url){
     if(!url){listCalls++;clock+=1669.7;returnedKeys+=resident.size;return [...resident].map(url=>({url}));}
     probeCalls++;peak=Math.max(peak,++active);await pendingRead;active--;clock+=probeCost;
     if(!resident.has(url))return [];
     returnedKeys++;return [{url}];
   },
   async put(url,response){assert.equal((await response.arrayBuffer()).byteLength,4);resident.add(url);}
 };
 const storage={open:async()=>cache};
 const create=(cacheStorage=storage)=>new ResourceDownloads(sizes,base,{cacheStorage,adaptiveCacheKeys:true,now:()=>clock,
   fetcher:async()=>{fetches++;return new Response(new Uint8Array(4));}});
 await create().prepare(paths.slice(0,115));
 assert.equal(listCalls,1);assert.equal(returnedKeys,1270);
 const before=returnedKeys,requested=paths.slice(100,315);
 resident.delete(resourceUrl(requested.at(-1),base));
 const visit=create(),result=await visit.prepare(requested);
 assert.equal(listCalls,1);assert.equal(probeCalls,215);assert.equal(returnedKeys-before,214);
 assert.equal(result.cached,214*4);assert.equal(result.loaded,4);assert.equal(fetches,1);assert.equal(peak,4);
 // Expensive exact reads on the same device switch back to a full snapshot.
 probeCost=40;
 await create().prepare(requested);
 assert.equal(listCalls,2);assert.equal(probeCalls,219);
 await create().prepare(requested);
 assert.equal(listCalls,3);assert.equal(probeCalls,219,'an equally large visit skips known slow probes');
 // A new CacheStorage context must learn its own full-list cost.
 const newStorage={open:async()=>cache};
 await create(newStorage).prepare(requested);assert.equal(listCalls,4);
 // A stalled native metadata batch must not hold up the fallback. Even a
 // late negative result cannot schedule a download or overwrite a newer hit.
 let resume;pendingRead=new Promise(resolve=>{resume=resolve;});
 const stalled=create(newStorage);
 try{
   assert.equal((await stalled.prepare(requested)).cached,215*4);
   assert.equal(listCalls,5);assert.equal(stalled.stats.cacheAdaptiveFallbacks,1);assert.equal(probeCalls,223);
 }finally{resume();}
 assert.equal(fetches,1);
});

test('0.3 shows actual transfer and completed model MB on cold and cached retries',()=>{
 const {document}=parseHTML(readFileSync(new URL('../moonforest-0.3.html',import.meta.url),'utf8'));
 const view=createLoadingView(document),bytes=document.getElementById('loading-bytes');
 view.enableEstimate({setInterval:()=>1,clearInterval:()=>{}});
 const first=view.begin('warrior-plains');
 view.download({loaded:1e6,total:3e6},first);
 assert.equal(bytes.textContent,'다운로드 1.0 / 3.0 MB');
 const plan=modelByteProgress(['a.bin','b.gltf','a.bin','c.png'],{'a.bin':2e6,'b.gltf':1e6,'c.png':8e6});
 view.preparing(undefined,first);plan.finish(['a.bin','a.bin']);view.modelBytes(plan,first);
 assert.equal(bytes.textContent,'모델 처리 2.0 / 3.0 MB');
 plan.finish(['b.gltf']);view.modelBytes(plan,first);view.preparing({completed:2,total:8},first);
 assert.equal(bytes.textContent,'모델 처리 3.0 / 3.0 MB');
 const retry=view.begin('warrior-plains');view.download({loaded:0,total:0,cached:3e6},retry);
 view.modelBytes(plan,first);assert.equal(bytes.textContent,'저장된 리소스 사용');
 view.reveal(retry);
});

test('bounded parallel transfers respect concurrency cap, preserve cache hits and abort siblings on quota failure',async()=>{
 const paths=Array.from({length:8},(_,i)=>'content/'+String(i+1).padStart(2,'0').repeat(32)+'.ktx2');
 const sizes=Object.fromEntries(paths.map(p=>[p.split('/').at(-1),10]));
 const stored=new Map();
 const cache={async match(url){return stored.get(url)?.clone();},async put(url,r){stored.set(url,new Response(await r.arrayBuffer()));},async delete(url){stored.delete(url);}};
 let active=0,peak=0,fetches=0;
 const downloads=new ResourceDownloads(sizes,base,{concurrency:4,cacheStorage:{async open(){return cache;}},fetcher:async url=>{
  fetches++;active++;peak=Math.max(peak,active);
  await new Promise(r=>setTimeout(r,8));
  active--;
  return new Response(new Uint8Array(10));
 }});
 const first=await downloads.prepare(paths);
 assert.equal(first.complete,true);assert.equal(first.loaded,80);assert.equal(fetches,8);
 assert.ok(peak>=2&&peak<=4,`expected 2..4 concurrent fetches, got ${peak}`);
 assert.equal(downloads.stats.peakConcurrentTransfers,peak);
 const warm=await downloads.prepare(paths);
 assert.equal(warm.total,0);assert.equal(warm.cached,80);assert.equal(fetches,8);

 let siblingAborted=0;
 const quotaCache={async match(){return undefined;},async put(url){
  if(url.endsWith('01'.repeat(32)+'.ktx2'))throw new DOMException('quota','QuotaExceededError');
  await new Promise(r=>setTimeout(r,20));
 }};
 const qDownloads=new ResourceDownloads(sizes,base,{concurrency:4,cacheStorage:{async open(){return quotaCache;}},fetcher:async(url,{signal})=>{
  signal.addEventListener('abort',()=>{siblingAborted++;},{once:true});
  await new Promise(r=>setTimeout(r,2));
  return new Response(new Uint8Array(10));
 }});
 const qState=await qDownloads.prepare(paths);
 assert.equal(qState.storageAvailable,false);assert.equal(qState.complete,false);
 assert.ok(siblingAborted>=1,'sibling transfers abort when quota fails');
});

test('persisted scan telemetry skips full cache.keys() after reload with 8-way probes and heals if cache was cleared',async()=>{
 const paths=Array.from({length:1200},(_,i)=>'content/'+i.toString(16).padStart(64,'0')+'.bin');
 const sizes=Object.fromEntries(paths.map(path=>[path.slice(8),4]));
 const resident=new Set(paths.map(path=>resourceUrl(path,base)));
 const kv=new Map();
 const store={getItem:k=>kv.has(k)?kv.get(k):null,setItem:(k,v)=>kv.set(k,String(v)),removeItem:k=>kv.delete(k)};
 let clock=0,listCalls=0,probeCalls=0,fetches=0,active=0,peak=0;
 const cache={
  async keys(url){
   if(!url){listCalls++;clock+=1800;return [...resident].map(u=>({url:u}));}
   probeCalls++;peak=Math.max(peak,++active);await Promise.resolve();active--;clock+=1;
   return resident.has(url)?[{url}]:[];
  },
  async put(url,response){assert.equal((await response.arrayBuffer()).byteLength,4);resident.add(url);}
 };
 const makeIndex=revision=>({version:1,revision,files:sizes,bundles:[]});
 const visit=(revision,opts={})=>new ResourceDownloads(sizes,base,{
  cacheStorage:{open:async()=>cache},index:makeIndex(revision),adaptiveCacheKeys:true,probeConcurrency:8,
  scanHistoryStorage:store,now:()=>clock,fetcher:async()=>{fetches++;return new Response(new Uint8Array(4));},...opts
 });
 const requested=paths.slice(0,120),rev1='a'.repeat(64),rev2='b'.repeat(64);
 const first=visit(rev1);
 assert.equal((await first.prepare(requested)).cached,120*4);
 assert.equal(listCalls,1);assert.equal(probeCalls,0);assert.equal(first.stats.cacheAdaptiveSeeded,false);
 assert.ok(kv.has('moonforest-cache-key-scan-v1'));

 resident.delete(resourceUrl(requested[17],base));
 const reload=visit(rev2);
 const reloadClockStart=clock;
 const reloadResult=await reload.prepare(requested);
 assert.equal(listCalls,1,'revisit after reload must not run full cache.keys()');
 assert.equal(reload.stats.cacheAdaptiveSeeded,true);
 assert.equal(probeCalls,120);assert.equal(peak,8);
 assert.equal(reloadResult.cached,119*4);assert.equal(reloadResult.loaded,4);assert.equal(fetches,1);
 assert.ok(clock-reloadClockStart<250,'targeted 8-way probes finish well under 1.8s full list');

 resident.clear();
 const cleared=visit(rev2);
 const clearedResult=await cleared.prepare(requested.slice(0,20));
 assert.equal(clearedResult.cached,0);assert.equal(clearedResult.loaded,20*4);
 assert.equal(kv.has('moonforest-cache-key-scan-v1'),false,'stale telemetry cleared after empty live cache');

 kv.set('moonforest-cache-key-scan-v1','{corrupt');
 const corrupt=visit(rev2);
 assert.equal((await corrupt.prepare(requested.slice(0,20))).cached,20*4);
 assert.equal(listCalls,2);
 const brokenStore={getItem(){throw new Error('denied');},setItem(){throw new Error('denied');},removeItem(){throw new Error('denied');}};
 const denied=visit(rev2,{scanHistoryStorage:brokenStore});
 assert.equal((await denied.prepare(requested.slice(0,20))).cached,20*4);
 assert.equal(listCalls,3);
});

test('persisted scan telemetry ignores legacy slowPlanSize poison and keeps same-tab prefetch on 8-way probes across revisions',async()=>{
 const paths=Array.from({length:1115},(_,i)=>'content/'+i.toString(16).padStart(64,'0')+'.bin');
 const sizes=Object.fromEntries(paths.map(path=>[path.slice(8),4]));
 const resident=new Set(paths.map(path=>resourceUrl(path,base)));
 const kv=new Map();
 const rev1='1'.repeat(64),rev2='2'.repeat(64);
 // Simulate an existing S23 device whose localStorage was poisoned with slowPlanSize=137 on rev1
 kv.set('moonforest-cache-key-scan-v1',JSON.stringify({revision:rev1,entries:1115,ms:1900,slowPlanSize:137}));
 const store={getItem:k=>kv.has(k)?kv.get(k):null,setItem:(k,v)=>kv.set(k,String(v)),removeItem:k=>kv.delete(k)};
 let clock=0,listCalls=0,probeCalls=0,matchPeak=0,matchActive=0;
 const cache={
  async keys(url){
   if(!url){listCalls++;clock+=1900;return [...resident].map(u=>({url:u}));}
   probeCalls++;await Promise.resolve();clock+=0.5;
   return resident.has(url)?[{url}]:[];
  },
  async match(url){
   matchPeak=Math.max(matchPeak,++matchActive);
   await new Promise(r=>setTimeout(r,2));
   matchActive--;
   return resident.has(url)?new Response(new Uint8Array(4)):undefined;
  }
 };
 const sharedStorage={open:async()=>cache};
 const makeIndex=revision=>({version:1,revision,files:sizes,bundles:[]});
 // Visit #1 (foreground startup on rev2) seeds from storage and refreshes revision
 const fg=new ResourceDownloads(sizes,base,{cacheStorage:sharedStorage,index:makeIndex(rev2),adaptiveCacheKeys:true,probeConcurrency:8,scanHistoryStorage:store,now:()=>clock});
 assert.equal((await fg.prepare(paths.slice(0,144))).cached,144*4);
 assert.equal(listCalls,0,'poisoned slowPlanSize=137 must not trigger full cache.keys()');
 // Visit #2 (background next-map-prefetch on rev2 with 272 URLs in the same tab) stays on 8-way probes
 const bg=new ResourceDownloads(sizes,base,{cacheStorage:sharedStorage,index:makeIndex(rev2),adaptiveCacheKeys:true,probeConcurrency:8,scanHistoryStorage:store,now:()=>clock});
 assert.equal((await bg.prepare(paths.slice(0,272))).cached,272*4);
 assert.equal(listCalls,0,'same-tab next-map-prefetch must not fall back to full cache.keys()');
 assert.equal(probeCalls,144+272);
 // Small plan (<16 URLs) runs cache.match() in bounded parallel lanes rather than serially
 const small=new ResourceDownloads(sizes,base,{cacheStorage:sharedStorage,index:makeIndex(rev2),adaptiveCacheKeys:true,probeConcurrency:8,scanHistoryStorage:store,now:()=>clock});
 assert.equal((await small.prepare(paths.slice(0,8))).cached,8*4);
 assert.ok(matchPeak>=2&&matchPeak<=8,`expected parallel small-plan cache.match (2..8), got ${matchPeak}`);
});

// 2026-12-08 iPhone 14 Pro: a slow-plan size learnt while the cache was small kept
// every later visit on full cache.keys() listings (6 of them, 6.2 s) after the
// cache grew to 979 entries.
test('a slow-plan size learnt on a small cache is dropped once the cache has grown and listing got slow',async()=>{
 const name=i=>'content/'+i.toString(16).padStart(64,'0')+'.bin';
 const paths=Array.from({length:1000},(_,i)=>name(i)),sizes=Object.fromEntries(paths.map(p=>[p.split('/').at(-1),4]));
 const resident=new Set(paths.slice(0,200).map(p=>resourceUrl(p,base)));
 let clock=0,listCost=100,probeCost=50,listCalls=0,probeCalls=0;
 const cache={
  async keys(url){if(url===undefined){listCalls++;clock+=listCost;return [...resident].map(u=>({url:u}));}probeCalls++;clock+=probeCost;return resident.has(url)?[{url}]:[];},
  async match(url){return resident.has(url)?new Response(new Uint8Array(4)):undefined;},
  async put(url){resident.add(url);}
 };
 const storage={open:async()=>cache};
 const visit=plan=>new ResourceDownloads(sizes,base,{cacheStorage:storage,adaptiveCacheKeys:true,scanHistoryStorage:null,now:()=>clock,
  fetcher:async()=>new Response(new Uint8Array(4))}).prepare(plan);
 await visit(paths.slice(0,150));assert.equal(listCalls,1);
 await visit(paths.slice(0,120));assert.equal(listCalls,2,'slow probes fall back and learn 120 as a slow plan size');
 await visit(paths.slice(0,130));assert.equal(listCalls,3,'a plan that large lists again');
 for(const p of paths.slice(200,979))resident.add(resourceUrl(p,base));listCost=2364;
 const grown=new ResourceDownloads(sizes,base,{cacheStorage:storage,adaptiveCacheKeys:true,scanHistoryStorage:null,now:()=>clock,fetcher:async()=>new Response(new Uint8Array(4))});
 await grown.prepare(paths.slice(0,130));assert.equal(listCalls,4);assert.equal(grown.stats.cacheSlowPlanResets,1);
 probeCost=0;const probes=probeCalls;
 await visit(paths.slice(0,130));
 assert.equal(listCalls,4,'the next visit probes again instead of listing 979 entries');assert.equal(probeCalls-probes,130);
});

// 2026-12-08 records: one map change ran 40-62 small plans with 134-188 cache.match()
// calls (2.5-5.1 s), mostly for files the same change had just found or written.
test('0.3 reuses a recent cache hit or write for a short time, then checks again',async()=>{
 const stored=new Map();let clock=0,matches=0,fetches=0;
 const sizes={[a.split('/').at(-1)]:8,[b.split('/').at(-1)]:12};
 const cache={async match(url){matches++;return stored.get(url)?.clone();},async put(url,r){stored.set(url,new Response(await r.arrayBuffer()));}};
 const create=verifiedTtlMs=>new ResourceDownloads(sizes,base,{cacheStorage:{async open(){return cache;}},concurrency:2,now:()=>clock,verifiedTtlMs,
  fetcher:async url=>{fetches++;return new Response(new Uint8Array(sizes[new URL(url).pathname.split('/').at(-1)]));}});
 const downloads=create(1000);
 assert.equal((await downloads.prepare([a,b])).loaded,20);assert.equal(fetches,2);
 const before=matches;clock+=500;
 const again=await downloads.prepare([a,b]);assert.equal(again.cached,20);assert.equal(matches,before,'just written: no match');
 assert.equal((await downloads.prepare([b])).cached,12);assert.equal(matches,before,'a single-file plan too');
 assert.equal(downloads.stats.cacheVerifiedReuse,2);
 stored.delete(resourceUrl(b,base));clock+=1500;
 const later=await downloads.prepare([a,b]);assert.equal(later.loaded,12,'after the window an evicted file is fetched again');
 assert.equal(fetches,3);assert.equal(matches,before+2);
 // Off by default (0.2, prefetch instances): every plan matches as before.
 const plain=create(0),m=matches;await plain.prepare([a,b]);await plain.prepare([a,b]);assert.equal(matches,m+4);
});

test('cold first-batch probe jitter does not prematurely fall back to full cache.keys(), and verified TTL shares across managers',async()=>{
 const paths=Array.from({length:80},(_,i)=>'content/'+i.toString(16).padStart(64,'0')+'.bin');
 const sizes=Object.fromEntries(paths.map(p=>[p.split('/').at(-1),4]));
 const resident=new Set(paths.map(p=>resourceUrl(p,base)));
 let clock=0,listCalls=0,probeCalls=0,matchCalls=0,batchTick=0;
 const cache={
  async keys(url){
   if(url===undefined){listCalls++;clock+=640;return [...resident].map(u=>({url:u}));}
   probeCalls++;
   // First 8 probes (batch 1) incur cold-open jitter (80ms total -> est 720ms > 640ms, < 2.5x)
   clock+=batchTick<8?10:0.5;batchTick++;
   return resident.has(url)?[{url}]:[];
  },
  async match(url){matchCalls++;return resident.has(url)?new Response(new Uint8Array(4)):undefined;},
  async put(url,response){await response.arrayBuffer();resident.add(url);}
 };
 const storage={open:async()=>cache};
 const make=(extra={})=>new ResourceDownloads(sizes,base,{cacheStorage:storage,adaptiveCacheKeys:true,probeConcurrency:8,scanHistoryStorage:null,now:()=>clock,fetcher:async()=>new Response(new Uint8Array(4)),...extra});
 // Seed prior scan (640ms for 300 entries so adaptive probes apply for 80 URLs)
 for(let i=80;i<300;i++)resident.add(resourceUrl('content/'+i.toString(16).padStart(64,'0')+'.bin',base));
 await make().prepare(paths.slice(0,20));
 assert.equal(listCalls,1);
 // Next visit has first-batch jitter (80ms -> est 720ms > 640ms, but < 2.5*640ms) then fast batches: stays on probes!
 const v1=make({verifiedTtlMs:120000});
 assert.equal((await v1.prepare(paths)).cached,80*4);
 assert.equal(listCalls,1,'must not fall back to full cache.keys() on mild 1st-batch jitter');
 assert.equal(v1.stats.cacheAdaptiveFallbacks,0);
 assert.equal(probeCalls,80);
 // Second manager sharing the same CacheStorage within 120s reuses verified URLs on both small and large plans
 clock+=10000;
 const v2=make({verifiedTtlMs:120000});
 const beforeMatches=matchCalls,beforeProbes=probeCalls;
 assert.equal((await v2.prepare(paths.slice(0,6))).cached,6*4);
 assert.equal((await v2.prepare(paths.slice(0,40))).cached,40*4);
 assert.equal(matchCalls,beforeMatches,'small plan across map-change managers skips cache.match within TTL');
 assert.equal(probeCalls,beforeProbes,'large plan across map-change managers skips cache.keys(url) within TTL');
 assert.equal(v2.stats.cacheVerifiedReuse,46);
 // After TTL expires, eviction is detected normally
 resident.delete(resourceUrl(paths[0],base));
 clock+=130000;
 const v3=make({verifiedTtlMs:120000});
 const afterExpiry=await v3.prepare(paths.slice(0,4));
 assert.equal(afterExpiry.loaded,4,'evicted file re-fetched after shared TTL expires');
});
