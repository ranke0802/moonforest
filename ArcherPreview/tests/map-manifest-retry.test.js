import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {getEventListeners,once} from 'node:events';
import {Observable} from '@babylonjs/core/Misc/observable.js';
import {readMapManifest,manifestReadStats,setManifestCacheRevision,clearManifestMemoryCache} from '../src/map-manifests.js';
import {prepareMapResources} from '../src/startup-resources.js';
import {ResourceDownloads} from '../src/resource-downloads.js';

const tick=()=>new Promise(resolve=>setImmediate(resolve));
const url=name=>'https://manifest.test/'+name+'.json';
function clock(){
 let now=0;const timers=new Map(),delays=[];
 return {now:()=>now,delays,get pending(){return timers.size;},
  setTimeout(callback,ms){const id=Symbol();timers.set(id,{at:now+ms,callback});if(ms<45000)delays.push(ms);return id;},
  clearTimeout:id=>timers.delete(id),
  async advance(ms){now+=ms;for(const [id,t] of timers)if(t.at<=now){timers.delete(id);t.callback();}await tick();}
 };
}
function mapWorld(){
 return {mapId:'great-plains',gameplayV03:true,groundManifest:'great-plains-ground-r2',
  scene:{onDisposeObservable:new Observable()},villagePrepared:{resources:[],plan:[]}};
}
test('the plains download stage continues after a real HTTP 503 from the resource index',async t=>{
 const calls=[];const server=createServer((req,res)=>{
  calls.push(req.url);
  if(req.url==='/resource-index.json'&&calls.filter(s=>s===req.url).length===1){res.writeHead(503);res.end();return;}
  res.setHeader('Content-Type','application/json');
  const file=req.url==='/resource-index.json'?'resource-index.json':'great-plains-ground-r2.json';
  res.end(readFileSync(new URL('../public/assets/'+file,import.meta.url)));
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections();return new Promise(resolve=>server.close(resolve));});
 const world=mapWorld();t.after(()=>world.releaseResourceDownloads?.());
 t.mock.method(ResourceDownloads.prototype,'prepare',async()=>({complete:true,total:0,cached:0}));
 const before=manifestReadStats.retries;
 await prepareMapResources(world,new URL('http://127.0.0.1:'+server.address().port+'/'));
 assert.equal(calls.filter(s=>s==='/resource-index.json').length,2);assert.equal(calls.filter(s=>s==='/great-plains-ground-r2.json').length,1);
 assert.equal(manifestReadStats.retries-before,1);assert.equal(manifestReadStats.lastStatus,200);
 assert.deepEqual(manifestReadStats.lastFailure,{file:'resource-index.json',status:503,attempt:1});
 assert.equal(world.startupResources.initialLodModels,0);
});
test('transient HTTP and body/network failures share a bounded retry schedule',async t=>{
 const times=clock(),calls=[],requests=manifestReadStats.requests,retries=manifestReadStats.retries;
 t.mock.method(globalThis,'fetch',async(key,options)=>{
  calls.push(options.cache);
  switch(calls.length){
   case 1:throw new TypeError('Failed to fetch');
   case 2:return new Response(null,{status:502});
   case 3:return {ok:true,status:200,json:()=>Promise.reject(new TypeError('body stream interrupted'))};
   default:return new Response('{"ok":true}');
  }
 });
 const task=readMapManifest(url('network'),{timers:times});await tick();
 for(const ms of [160,600,1500])await times.advance(ms);
 assert.deepEqual(await task,{ok:true});assert.deepEqual(times.delays,[160,600,1500]);assert.equal(times.pending,0);
 assert.deepEqual(calls,['no-cache','reload','reload','reload']);assert.equal(manifestReadStats.retries-retries,3);assert.equal(manifestReadStats.requests-requests,4);
 const cached=await readMapManifest(url('network'));assert.equal(cached,await task);assert.equal(calls.length,4);
});
test('Retry-After seconds and HTTP dates are respected within the total wait budget',async t=>{
 const times=clock(),date=Date.UTC(2026,10,30);t.mock.method(Date,'now',()=>date+times.now());
 let calls=0;t.mock.method(globalThis,'fetch',async()=>{
  const header=['1',new Date(date+3000).toUTCString(),'2'][calls++];return new Response(null,{status:504,headers:{'Retry-After':header}});
 });
 const task=assert.rejects(readMapManifest(url('later'),{timers:times}),/504/);await tick();
 await times.advance(999);assert.equal(calls,1);await times.advance(1);assert.equal(calls,2);
 await times.advance(2000);await task;assert.equal(calls,3);assert.deepEqual(times.delays,[1000,2000]);assert.equal(times.pending,0);
});
test('an oversized delay, a permanent response, malformed JSON and exhausted retries release the entry',async t=>{
 for(const [name,status,headers,pattern] of [['too-late',503,{'Retry-After':'60'},/503/],['missing',404,{},/404/],['invalid',200,{},SyntaxError]]){
  const times=clock();let calls=0;t.mock.method(globalThis,'fetch',async()=>++calls===1?new Response('oops',{status,headers}):new Response('{"fresh":true}'));
  await assert.rejects(readMapManifest(url(name),{timers:times}),pattern);
  assert.equal(calls,1);assert.deepEqual(times.delays,[]);assert.equal(times.pending,0);
  assert.deepEqual(await readMapManifest(url(name),{timers:times}),{fresh:true});assert.equal(calls,2);
 }
 const times=clock();let calls=0;t.mock.method(globalThis,'fetch',async()=>{calls++;return new Response(null,{status:503});});
 const task=assert.rejects(readMapManifest(url('outage'),{timers:times}),/503/);await tick();
 for(const delay of [160,600,1500])await times.advance(delay);
 await task;assert.equal(calls,4);assert.equal(times.pending,0);
});
test('cancelling a map during manifest backoff removes its timers and starts no more requests',async t=>{
 const world=mapWorld(),times=clock(),controller=new AbortController(),calls=[];
 t.mock.method(globalThis,'fetch',async(key,options)=>{calls.push(options.signal);return new Response(null,{status:503});});
 const task=assert.rejects(prepareMapResources(world,new URL('https://cancel-map.test/'),null,null,{timers:times,signal:controller.signal}),{name:'AbortError'});
 await tick();assert.deepEqual(times.delays,[160,160]);world.cancelResourceDownloads();await task;
 await times.advance(45000);assert.equal(calls.length,2);assert.ok(calls.every(s=>s.aborted));assert.equal(times.pending,0);
 assert.equal(getEventListeners(controller.signal,'abort').length,0);assert.equal(world.cancelResourceDownloads,null);
});
test('one cancelled consumer leaves shared backoff live for another; a new visit can replace an aborted flight',async t=>{
 const times=clock(),a=new AbortController(),b=new AbortController();let calls=0;
 t.mock.method(globalThis,'fetch',async()=>++calls===1?new Response(null,{status:503}):new Response('{"revision":2}'));
 const first=assert.rejects(readMapManifest(url('shared'),{timers:times,signal:a.signal}),{name:'AbortError'});
 const second=readMapManifest(url('shared'),{timers:times,signal:b.signal});await tick();a.abort();await first;
 await times.advance(160);assert.deepEqual(await second,{revision:2});assert.equal(calls,2);assert.equal(times.pending,0);
 for(const signal of [a.signal,b.signal])assert.equal(getEventListeners(signal,'abort').length,0);
 const c=new AbortController();calls=0;
 const cancelled=assert.rejects(readMapManifest(url('replace'),{timers:times,signal:c.signal}),{name:'AbortError'});await tick();c.abort();
 const replacement=readMapManifest(url('replace'),{timers:times});
 await cancelled;assert.deepEqual(await replacement,{revision:2});assert.equal(times.pending,0);assert.equal(calls,2);
});
test('built-release manifest cache reuses non-index JSON across visits and invalidates on revision or build change',async t=>{
 const stores=new Map();
 const originalCaches=globalThis.caches;
 globalThis.caches={
  async open(name){
   let store=stores.get(name);
   if(!store){store=new Map();stores.set(name,store);}
   return {
    async match(key){const entry=store.get(key);return entry?entry.clone():undefined;},
    async put(key,response){store.set(key,response.clone());},
   };
  },
 };
 t.after(()=>{globalThis.caches=originalCaches;setManifestCacheRevision(null,{buildTag:null});clearManifestMemoryCache();});
 let fetches=0,version=1;
 t.mock.method(globalThis,'fetch',async(key)=>{
  fetches++;
  if(String(key).endsWith('/resource-index.json'))return new Response(JSON.stringify({revision:'rev-'+version}));
  return new Response(JSON.stringify({version,url:String(key)}));
 });
 setManifestCacheRevision('rev-1',{buildTag:'moonforestV3-aaaa1111.js'});
 // 1. Cold read populates Cache Storage.
 const first=await readMapManifest(url('cached-village'));
 assert.equal(first.version,1);assert.equal(fetches,1);
 await tick();
 // 2. Simulate new visit (memory cleared) on same revision & build -> served from Cache Storage with 0 network fetch.
 clearManifestMemoryCache();
 const hitsBefore=manifestReadStats.cacheHits;
 const warm=await readMapManifest(url('cached-village'));
 assert.equal(warm.version,1);assert.equal(fetches,1);assert.equal(manifestReadStats.cacheHits-hitsBefore,1);
 // 3. resource-index.json is NEVER served from Cache Storage across visits.
 clearManifestMemoryCache();
 await readMapManifest(url('resource-index'));
 clearManifestMemoryCache();
 await readMapManifest(url('resource-index'));
 assert.equal(fetches,3,'resource-index.json must always revalidate over network');
 // 4. New revision invalidates the cached manifest automatically.
 version=2;
 setManifestCacheRevision('rev-2',{buildTag:'moonforestV3-aaaa1111.js'});
 clearManifestMemoryCache();
 const updated=await readMapManifest(url('cached-village'));
 assert.equal(updated.version,2);assert.equal(fetches,4);
 await tick();
 // 5. New build tag also invalidates even if revision stays identical.
 version=3;
 setManifestCacheRevision('rev-2',{buildTag:'moonforestV3-bbbb2222.js'});
 clearManifestMemoryCache();
 const rebuilt=await readMapManifest(url('cached-village'));
 assert.equal(rebuilt.version,3);assert.equal(fetches,5);
});
