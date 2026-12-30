import {CONTENT_NAME as CONTENT,validateResourceIndex,planResourceTransfers,getResourceCacheStorage} from './resource-index.js';
import {canExtractResourceBundles,extractResourceBundle} from './resource-bundles.js';
import {MapLoadLifetime,stacklessError} from './map-load-lifetime.js';
import {ResourceLoadLedger} from './resource-load-ledger.js';
import {runtimeTimers} from './runtime-timers.js';
import {resolveAssetBaseUrl,resolveImmutableAssetUrl} from './asset-base-url.js';
import {fastOn} from './fast-switch.js';
import {fetchAhead} from './files-ahead.js';
export function resourceUrl(path,base){
  const url=new URL(path,base);
  if(!CONTENT.test(url.pathname.split('/').at(-1)))throw new Error('Invalid content resource');
  url.search='';url.hash='';return url.href;
}
// How long a file seen in the store counts as there. Two minutes, until the phone's records of 2026-12-28: every question to the store took it 21 to
// 37 ms, 57 to 95 of them on one map (1.6 to 2.1 s in which a texture or a nearer model was only waited for). A browser throws a site's store away as
// a whole or not at all, and whoever reads a file that is gone gets it from the network as ever. 0.4: half an hour (?fast-store=0: two minutes).
export const seenFor=world=>!world?.gameplayV03?0:world.edition==='moonforest-0.4'&&fastOn('store')?1800000:120000;
export function downloadText({loaded,total}){return `${(loaded/1e6).toFixed(1)} / ${(total/1e6).toFixed(1)} MB`;}

// A fixed plan counts only missing files. Stored bytes are never reported as a
// new download, and file count is never substituted for byte progress.
// The last few visits' counters (plain numbers; no map objects), for records.
const storageDenied=error=>['QuotaExceededError','NotAllowedError','SecurityError'].includes(error?.name);
const recentStats=[];
// Only retain scan costs and plan sizes in this document (and optional
// persisted cost telemetry across reloads). Presence of any content hash must
// still be checked on the live cache.
const lastKeyScan=new WeakMap();
const sharedVerifiedUrls=new WeakMap();
function verifiedUrlMap(storage){
  if(!storage||typeof storage!=='object')return new Map();
  let map=sharedVerifiedUrls.get(storage);
  if(!map){map=new Map();sharedVerifiedUrls.set(storage,map);}
  return map;
}
const KEY_SCAN_STORAGE_KEY='moonforest-cache-key-scan-v1';
function defaultScanHistoryStorage(cacheStorage){
  if(!cacheStorage||cacheStorage!==getResourceCacheStorage())return null;
  try{return globalThis.localStorage??null;}catch{return null;}
}
function readPersistedKeyScan(store){
  if(!store?.getItem)return null;
  try{
    const raw=store.getItem(KEY_SCAN_STORAGE_KEY);
    if(!raw)return null;
    const parsed=JSON.parse(raw);
    if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return null;
    const entries=Number(parsed.entries),ms=Number(parsed.ms);
    if(!Number.isInteger(entries)||entries<=0||!Number.isFinite(ms)||ms<=0)return null;
    // Never carry transient slowPlanSize across reloads: one busy mobile frame
    // must not permanently force 1-2 s full cache.keys() scans on future sessions.
    const revision=typeof parsed.revision==='string'?parsed.revision:null;
    return {revision,entries,ms,slowPlanSize:Infinity};
  }catch{return null;}
}
function writePersistedKeyScan(store,record){
  if(!store?.setItem||!record)return;
  if(!Number.isInteger(record.entries)||record.entries<=0||!Number.isFinite(record.ms)||record.ms<=0)return;
  try{
    store.setItem(KEY_SCAN_STORAGE_KEY,JSON.stringify({
      revision:typeof record.revision==='string'?record.revision:null,
      entries:record.entries,
      ms:Math.round(record.ms*10)/10
    }));
  }catch{/* private browsing or quota */}
}
async function boundedKeyProbe(read,timers,delay){
  let timer;
  try{return await Promise.race([read,new Promise(resolve=>{timer=timers.setTimeout(()=>resolve(null),delay);})]);}
  finally{timers.clearTimeout(timer);}
}
export const recentResourceDownloadStats=()=>recentStats.map(stats=>({...stats}));
export class ResourceDownloads {
  constructor(sizes,base,{cacheStorage=getResourceCacheStorage(),fetcher=fetchAhead,now=()=>performance.now(),index=null,idleTimeoutMs=30000,timers,ledgerMaxEntries=4096,ledgerTiming=null,probeCacheKeys=false,adaptiveCacheKeys=false,probeConcurrency=4,scanHistoryStorage,concurrency=1,packConcurrency=1,assetBase,verifiedTtlMs=0,arrivals=false,firstWanted=false}={}){
    this.sizes=sizes;this.base=base;this.storage=cacheStorage;this.fetcher=fetcher;this.now=now;this.tail=Promise.resolve();this.storageUnavailable=false;
    this.assetBase=assetBase===undefined?resolveAssetBaseUrl():assetBase;
    this.probeCacheKeys=probeCacheKeys;this.adaptiveCacheKeys=adaptiveCacheKeys;
    // 0.3 (2026-12-08 records: one map change ran 40-62 small plans and 134-188
    // cache.match() calls, 2.5-5.1 s, mostly on files the same change had just
    // found or written). A file seen in the cache within verifiedTtlMs counts as
    // cached without another match. Later revisits still check for eviction, and
    // model/texture reads always use the normal cache/network path. 0 = off.
    this.verifiedTtlMs=Math.max(0,Number(verifiedTtlMs)||0);this.verifiedUrls=this.verifiedTtlMs?verifiedUrlMap(this.storage):null;
    this.probeConcurrency=Math.max(1,Math.min(12,Math.floor(probeConcurrency)||4));
    this.scanHistoryStorage=scanHistoryStorage!==undefined?scanHistoryStorage:defaultScanHistoryStorage(cacheStorage);
    this.concurrency=Math.max(1,Math.min(8,Math.floor(concurrency)||1));
    this.firstWanted=firstWanted;
    this.packConcurrency=Math.max(1,Math.min(6,Math.floor(packConcurrency)||1));
    this.index=index?validateResourceIndex(index):null;
    // Cache Storage reads are counted apart from transfers (2026-11-24): how many
    // times a visit listed the cache's keys or matched one file, and how long.
    this.stats={revision:index?.revision??null,bundleRequests:0,fileRequests:0,extractedFiles:0,cacheHits:0,downloadBytes:0,jobs:0,cacheKeyLists:0,cacheKeyListMs:0,cacheKeyListMaxMs:0,cacheEntries:null,cacheMatches:0,cacheMatchMs:0,cacheProbeMode:probeCacheKeys,cacheAdaptiveMode:adaptiveCacheKeys,cacheAdaptiveSeeded:false,cacheAdaptiveFallbacks:0,cacheProbeUrls:0,cacheProbeBatches:0,cacheProbeMs:0,concurrency:this.concurrency,packConcurrency:this.packConcurrency,peakConcurrentTransfers:0};
    recentStats.push(this.stats);if(recentStats.length>8)recentStats.shift();
    // Told file by file (2026-12-30): what is built from some of the files need not wait for the whole plan.
    this.here=arrivals?new Set():null;this.waiting=new Map();this.settled=false;this.broken=null;
    this.abort=new AbortController();
    this.idleTimeoutMs=idleTimeoutMs;this.timers=timers;
    this.ledger=new ResourceLoadLedger({base,sizes,now,maxEntries:ledgerMaxEntries,timing:ledgerTiming});
  }
  cancel(){this.ledger.close();this.abort.abort(stacklessError(()=>new DOMException('Map resources released','AbortError')));}
  markReady(){this.ledger.markReady();}
  snapshot(){return this.ledger.snapshot();}
  noteReuse(paths,options){this.ledger.reuse(paths,options);}
  async timedRead(kind,task){
    const started=this.now();
    try{return await task();}
    finally{
      const ms=Math.max(0,this.now()-started),stats=this.stats;
      if(kind==='list'){stats.cacheKeyLists++;stats.cacheKeyListMs=Math.round((stats.cacheKeyListMs+ms)*10)/10;stats.cacheKeyListMaxMs=Math.round(Math.max(stats.cacheKeyListMaxMs,ms)*10)/10;}
      else if(kind==='probe'){stats.cacheProbeBatches++;stats.cacheProbeMs=Math.round((stats.cacheProbeMs+ms)*10)/10;}
      else{stats.cacheMatches++;stats.cacheMatchMs=Math.round((stats.cacheMatchMs+ms)*10)/10;}
    }
  }
  prepare(paths,onProgress=()=>{}){
    const job=this.tail.then(()=>this.run(paths,onProgress));this.tail=job.catch(()=>{});return job;
  }
  noteStored(url){
    if(!this.here||this.here.has(url))return;
    this.here.add(url);const waiting=this.waiting.get(url);if(!waiting)return;
    this.waiting.delete(url);for(const wait of waiting)if(--wait.left===0)wait.resolve();
  }
  /** Resolves once these files of the plan are in the store, or every file has to come by itself (no store). Rejects when the plan fails. */
  whenStored(urls){
    const missing=[...new Set(urls)].filter(url=>!this.here?.has(url));
    if(!missing.length||this.settled)return Promise.resolve();
    if(this.broken)return Promise.reject(this.broken);
    return new Promise((resolve,reject)=>{const wait={left:missing.length,resolve,reject};for(const url of missing){const list=this.waiting.get(url);if(list)list.push(wait);else this.waiting.set(url,[wait]);}});
  }
  // The plan is through, or its files come by themselves: nobody waits any longer. With an error they all hear it.
  settleArrivals(error=null){
    if(!this.here||this.settled||this.broken)return;if(error)this.broken=error;else this.settled=true;
    const waits=new Set([...this.waiting.values()].flat());this.waiting.clear();for(const wait of waits)if(error)wait.reject(error);else wait.resolve();
  }
  recentlyVerified(url,at){
    const seen=this.verifiedUrls?.get(url);
    return seen!==undefined&&at>=seen&&at-seen<=this.verifiedTtlMs;
  }
  markVerified(url,at=this.now()){
    const seen=this.verifiedUrls;if(!seen)return;
    seen.delete(url);seen.set(url,at);
    if(seen.size>4096)seen.delete(seen.keys().next().value);
  }
  async run(paths,onProgress){
    const lifetime=new MapLoadLifetime({signal:this.abort.signal,timeoutMs:this.idleTimeoutMs,timers:this.timers,stage:'resource-cache'});
    const job={phase:this.ledger.phase(),activeRow:null,failureRecorded:false};
    try{const state=await lifetime.run(()=>this.runPlan(paths,state=>{lifetime.check();onProgress(state);},lifetime,job));this.settleArrivals();return state;}
    catch(error){this.settleArrivals(error);if(!job.failureRecorded)this.ledger.fail(job.activeRow,job.phase,error);lifetime.abort(error);this.stats.lastFailure={stage:lifetime.stage,message:String(error.message??error).slice(0,240),code:error.code??null};throw error;}
    finally{lifetime.close();this.stats.waitStage=null;}
  }
  async runPlan(paths,onProgress,lifetime,job){
    const signal=lifetime.signal;signal.throwIfAborted();
    const step=async(stage,task,onLate)=>{lifetime.check();lifetime.stage=stage;this.stats.waitStage=stage;const value=await lifetime.run(task,{onLate});lifetime.renew(stage);return value;};
    const urls=[...new Set(paths.map(p=>resourceUrl(p,this.base)))];
    const phase=job.phase,rows=new Map();
    let cache;try{if(!this.storageUnavailable)cache=await step('resource-cache-open',()=>this.storage?.open('moonforest-resources-v1'));}catch(error){signal.throwIfAborted();if(storageDenied(error))this.storageUnavailable=true;}
    const readCache=async(kind,stage,read)=>{
      try{return await this.timedRead(kind,()=>step(stage,read));}
      catch(error){
        signal.throwIfAborted();
        if(!storageDenied(error))throw error;
        this.storageUnavailable=true;cache=null;
      }
    };
    // A region may need only a fraction of the hashes stored for the release.
    // Compare metadata read costs, without using an old list as proof of a hit.
    this.stats.jobs++;
    let cachedUrls=null;
    const reusedUrls=this.verifiedUrls?new Set():null;
    const largePlan=urls.length>=16;
    let history=this.adaptiveCacheKeys&&largePlan?lastKeyScan.get(this.storage):null;
    let seededFromStorage=false;
    if(!history&&this.adaptiveCacheKeys&&largePlan&&this.scanHistoryStorage){
      history=readPersistedKeyScan(this.scanHistoryStorage);
      if(history){lastKeyScan.set(this.storage,history);seededFromStorage=true;this.stats.cacheAdaptiveSeeded=true;}
    }
    const priorScan=history&&(history.revision===this.stats.revision||seededFromStorage)?history:null;
    let slowPlanSize=priorScan?.slowPlanSize??Infinity;
    const adaptive=priorScan?.entries>urls.length&&priorScan.ms>0&&urls.length<slowPlanSize&&!this.probeCacheKeys;
    if(cache?.keys&&(this.probeCacheKeys||adaptive)){
      const started=this.now(),timers=runtimeTimers(this.timers),batchSize=this.probeConcurrency;
      cachedUrls=new Set();
      let probeUrls=urls;
      if(this.verifiedUrls){
        const at=this.now();probeUrls=[];
        for(const url of urls){
          if(this.recentlyVerified(url,at)){cachedUrls.add(url);reusedUrls.add(url);this.stats.cacheVerifiedReuse=(this.stats.cacheVerifiedReuse??0)+1;}
          else probeUrls.push(url);
        }
      }
      let batches=0;
      for(let start=0;start<probeUrls.length&&cache;start+=batchSize){
        const batch=probeUrls.slice(start,start+batchSize);
        this.stats.cacheProbeUrls+=batch.length;
        const hits=await readCache('probe','resource-cache-probe',()=>{
          const read=Promise.all(batch.map(url=>cache.keys(url,{ignoreVary:true}).then(keys=>keys.some(key=>key.url===url))));
          // Native key reads cannot be cancelled. Late results are metadata
          // only. Start the full scan promptly if this batch is still waiting.
          return adaptive?boundedKeyProbe(read,timers,Math.min(100,priorScan.ms/8)):read;
        });
        if(hits)batch.forEach((url,i)=>{if(hits[i])cachedUrls.add(url);});
        batches++;
        const checked=start+batch.length,remaining=(this.now()-started)*(probeUrls.length-checked)/checked;
        // Cold CacheStorage open jitter in the first 1-2 batches must not trigger
        // a full cache.keys() scan unless probes are clearly >2.5x slower; once
        // 3 batches (or 24 URLs) are sampled, apply the normal 1x crossover.
        const earlyFactor=batches>=3||checked>=24?1:2.5;
        if(adaptive&&cache&&(hits===null||remaining>priorScan.ms*earlyFactor)){
          slowPlanSize=urls.length;
          cachedUrls=null;this.stats.cacheAdaptiveFallbacks++;break;
        }
      }
      if(adaptive&&seededFromStorage&&cachedUrls){
        if(probeUrls.length>0&&cachedUrls.size===0){
          // Persisted telemetry claimed a populated cache, yet live probes found 0 hits
          // (e.g. CacheStorage cleared separately). Clear the stale telemetry so the next
          // populated visit re-measures actual full-scan cost.
          lastKeyScan.delete(this.storage);
          try{this.scanHistoryStorage?.removeItem?.(KEY_SCAN_STORAGE_KEY);}catch{/* optional */}
        }else if(history&&history.revision!==this.stats.revision){
          // Keep the seeded scan cost aligned with the active release revision so subsequent
          // ResourceDownloads instances in this tab (e.g. next-map-prefetch) stay on probes.
          const updated={...history,revision:this.stats.revision};
          lastKeyScan.set(this.storage,updated);
          writePersistedKeyScan(this.scanHistoryStorage,updated);
        }
      }
    }
    if(!cachedUrls&&cache?.keys&&largePlan){
      const started=this.now();
      const listed=await readCache('list','resource-cache-keys',()=>cache.keys());
      if(listed){
        cachedUrls=new Set(listed.map(request=>request.url));this.stats.cacheEntries=cachedUrls.size;
        if(this.adaptiveCacheKeys){
          // A slow-plan size learnt on a small cache must not hold once the cache
          // has grown or listing it has become slow (2026-12-08 iPhone: learnt at 55
          // entries, then 6 full listings of up to 979 entries, 6.2 s in all).
          const ms=this.now()-started;
          if(priorScan&&Number.isFinite(slowPlanSize)&&(cachedUrls.size>(priorScan.entries??0)*1.5||ms>Math.max(250,(priorScan.ms??0)*1.5))){
            slowPlanSize=Infinity;this.stats.cacheSlowPlanResets=(this.stats.cacheSlowPlanResets??0)+1;
          }
          const record={revision:this.stats.revision,entries:cachedUrls.size,ms,slowPlanSize};
          lastKeyScan.set(this.storage,record);
          writePersistedKeyScan(this.scanHistoryStorage,record);
        }
      }
    }
    const missing=[];let cached=0;
    const urlSizes=[];
    for(const url of urls){
      signal.throwIfAborted();
      const size=this.sizes[new URL(url).pathname.split('/').at(-1)];
      if(!Number.isSafeInteger(size)||size<0)throw new Error('리소스 용량 목록이 일치하지 않습니다. 새로고침해 주세요.');
      const row=this.ledger.request(url,phase);rows.set(url,row);
      urlSizes.push({url,size,row});
    }
    if(!cachedUrls&&cache&&urlSizes.length>1&&(this.adaptiveCacheKeys||this.probeCacheKeys||this.concurrency>1)){
      // Batch small-plan cache.match() checks in bounded parallel lanes instead of serially
      // (S23 28-min record: 142 serial small-plan matches took 3,184 ms).
      cachedUrls=new Set();
      const laneSize=this.probeConcurrency,at=this.now();let pending=urlSizes;
      if(this.verifiedUrls){
        pending=[];
        for(const entry of urlSizes)if(this.recentlyVerified(entry.url,at)){cachedUrls.add(entry.url);reusedUrls.add(entry.url);this.stats.cacheVerifiedReuse=(this.stats.cacheVerifiedReuse??0)+1;}else pending.push(entry);
      }
      for(let start=0;start<pending.length&&cache;start+=laneSize){
        const activeCache=cache,slice=pending.slice(start,start+laneSize);
        const matches=await Promise.all(slice.map(entry=>readCache('match','resource-cache-match',()=>activeCache.match(entry.url,{ignoreVary:true}))));
        for(let i=0;i<slice.length;i++)if(matches[i])cachedUrls.add(slice[i].url);
      }
    }
    for(const {url,size,row}of urlSizes){
      signal.throwIfAborted();
      const singleReused=!cachedUrls&&cache&&this.recentlyVerified(url,this.now());
      if(cachedUrls?cachedUrls.has(url):cache&&(singleReused||await readCache('match','resource-cache-match',()=>cache.match(url,{ignoreVary:true})))){
        cached+=size;this.ledger.cached(row,phase);this.noteStored(url);
        if(cache&&!singleReused&&!reusedUrls?.has(url))this.markVerified(url);
        continue;
      }
      missing.push({url,size});
    }
    const plan=planResourceTransfers(missing,canExtractResourceBundles()?this.index:null);
    if(this.firstWanted&&plan.packs.length>1){
      // The list names first what is needed first: a bundle comes as early as the first of its files.
      const place=new Map(missing.map(({url},i)=>[url.slice(url.lastIndexOf('/')+1),i])),first=pack=>pack.files.reduce((least,name)=>Math.min(least,place.get(name)??Infinity),Infinity);
      const at=new Map(plan.packs.map(pack=>[pack,first(pack)]));plan.packs.sort((x,y)=>at.get(x)-at.get(y));
    }
    this.stats.cacheHits+=urls.length-missing.length;
    const state={loaded:0,total:plan.bytes,cached,complete:false,storageAvailable:!!cache};
    let lastProgress=-Infinity;
    const emit=()=>onProgress({...state,ratio:state.total?state.loaded/state.total:1});emit();
    const countFor=row=>bytes=>{lifetime.check();if(bytes>0)lifetime.renew('resource-transfer');state.loaded+=bytes;this.stats.downloadBytes+=bytes;this.ledger.body(row,phase,bytes);const time=this.now();if(time-lastProgress>=100){lastProgress=time;emit();}};
    // Without persistent storage, let the actual loader fetch once via normal
    // HTTP caching; prefetching would otherwise risk a second download.
    if(!cache){for(const {url}of missing)this.ledger.deferred(rows.get(url));onProgress({...state,ratio:0,unavailable:true});return state;}
    let activeTransfers=0;
    const trackTransfer=async task=>{
      activeTransfers++;
      if(activeTransfers>this.stats.peakConcurrentTransfers)this.stats.peakConcurrentTransfers=activeTransfers;
      try{return await task();}finally{activeTransfers--;}
    };
    const runPool=async(items,limit,worker)=>{
      if(!items.length)return 'ok';
      const workers=Math.min(Math.max(1,limit),items.length);
      if(workers===1){
        for(const item of items){
          const outcome=await worker(item,signal);
          if(outcome==='unavailable')return 'unavailable';
        }
        return 'ok';
      }
      const batchAbort=new AbortController();
      const onParentAbort=()=>batchAbort.abort(signal.reason);
      if(signal.aborted)batchAbort.abort(signal.reason);
      else signal.addEventListener('abort',onParentAbort,{once:true});
      let cursor=0,firstError=null,unavailable=false;
      const lane=async()=>{
        while(!firstError&&!unavailable&&!batchAbort.signal.aborted){
          const index=cursor++;if(index>=items.length)return;
          try{
            const outcome=await worker(items[index],batchAbort.signal);
            if(outcome==='unavailable'){
              unavailable=true;
              if(!batchAbort.signal.aborted)batchAbort.abort(stacklessError(()=>new DOMException('Storage unavailable','AbortError')));
              return;
            }
          }catch(error){
            if(unavailable&&batchAbort.signal.aborted&&!signal.aborted)return;
            if(!firstError){
              firstError=error;
              if(!batchAbort.signal.aborted)batchAbort.abort(error);
            }
            return;
          }
        }
      };
      try{
        await Promise.all(Array.from({length:workers},()=>lane()));
      }finally{
        signal.removeEventListener('abort',onParentAbort);
      }
      if(unavailable&&!signal.aborted)return 'unavailable';
      if(firstError)throw firstError;
      signal.throwIfAborted();
      return 'ok';
    };
    const packOutcome=await runPool(plan.packs,this.packConcurrency,async(pack,workerSignal)=>trackTransfer(async()=>{
      workerSignal.throwIfAborted();
      const startedAtMs=this.now(),url=new URL(pack.url,this.base).href,fetchUrl=this.assetBase?resolveImmutableAssetUrl(new URL(url).pathname,this.base,this.assetBase):url,bundle=job.activeRow=this.ledger.fetchBundle(pack,phase);
      const count=countFor(bundle);
      try{
        this.stats.bundleRequests++;
        await step('resource-bundle',()=>extractResourceBundle({pack,index:this.index,base:this.base,fetchUrl,fetcher:this.fetcher,cache,signal:workerSignal,count,onFile:name=>{lifetime.renew('resource-bundle-cache');this.stats.extractedFiles++;const extractedUrl=new URL('content/'+name,this.base).href;this.markVerified(extractedUrl);this.noteStored(extractedUrl);this.ledger.extracted(rows.get(extractedUrl),phase,bundle);}}));
        this.ledger.finishBundle(bundle,phase,url,startedAtMs);
      }catch(error){
        if(storageDenied(error)){
          this.ledger.fail(bundle,phase,error);job.failureRecorded=true;
          this.storageUnavailable=true;state.storageAvailable=false;return 'unavailable';
        }
        throw error;
      }
      emit();
      return 'ok';
    }));
    if(packOutcome==='unavailable'){onProgress({...state,ratio:0,unavailable:true});return state;}
    const fileOutcome=await runPool(plan.files,this.concurrency,async({url,size},workerSignal)=>trackTransfer(async()=>{
      workerSignal.throwIfAborted();
      const row=job.activeRow=rows.get(url),startedAtMs=this.now();this.ledger.fetchFile(row,phase);
      const count=countFor(row);
      // This page writes the stream to CacheStorage. Tell the worker not to tee
      // and write a second copy of large player textures at the same time.
      this.stats.fileRequests++;
      // A server busy for a moment (GitHub Pages answered 503 right after a
      // deploy, 2026-11-20) gets two more tries before the error card.
      const networkUrl=this.assetBase?resolveImmutableAssetUrl(new URL(url).pathname,this.base,this.assetBase):url;
      const isExternal=networkUrl!==url;
      let response=null;
      for(let attempt=0;;attempt++){
        const init=isExternal?{cache:'force-cache',signal:workerSignal}:{cache:'force-cache',headers:{'X-Moonforest-Cache-Writer':'page'},signal:workerSignal};
        response=await step('resource-response',()=>this.fetcher(networkUrl,init),response=>{response.body?.cancel().catch(()=>{});});
        if(response.ok||attempt>=2||!(response.status>=500||response.status===429)||workerSignal.aborted)break;
        await response.body?.cancel().catch(()=>{});
        await new Promise(resolve=>setTimeout(resolve,700*(attempt+1)));
      }
      if(workerSignal.aborted){await response?.body?.cancel().catch(()=>{});workerSignal.throwIfAborted();}
      if(!response.ok)throw new Error(`리소스 다운로드 실패 (${response.status})`);
      let received=0,bodyFailure=null;const reader=response.body?.getReader();
      const abortRead=()=>{reader?.cancel(workerSignal.reason).catch(()=>{});};
      workerSignal.addEventListener('abort',abortRead,{once:true});
      const incomplete=()=>new Error('리소스가 불완전하게 다운로드되었습니다. 다시 시도해 주세요.');
      // One body consumer, with backpressure from CacheStorage. Response.clone()
      // tees the entire file and can retain a second large buffer when one reader
      // runs faster. Validate before closing so partial files cannot be committed.
      const body=reader?new ReadableStream({
        async pull(controller){
          try{
            workerSignal.throwIfAborted();
            const {done,value}=await reader.read();
            workerSignal.throwIfAborted();
            if(done){if(received!==size)throw incomplete();controller.close();return;}
            received+=value.byteLength;if(received>size)throw incomplete();
            count(value.byteLength);controller.enqueue(value);
          }catch(error){bodyFailure=error;controller.error(error);await reader.cancel(error).catch(()=>{});}
        },cancel:reason=>reader.cancel(reason),
      },{highWaterMark:0}):null;
      try{
        const headers=new Headers(response.headers);
        // fetch has already decoded any HTTP transport compression.
        headers.delete('Content-Encoding');headers.set('Content-Length',String(size));
        let data=body;
        if(!reader){data=await response.arrayBuffer();received=data.byteLength;if(received!==size)throw incomplete();count(received);}
        await step('resource-cache-write',()=>cache.put(url,new Response(data,{status:response.status,statusText:response.statusText,headers})));
        this.markVerified(url);this.noteStored(url);
        this.ledger.complete(row,phase,url,startedAtMs);
      }catch(error){
        reader?.cancel(error).catch(()=>{});
        // A late failed write must not delete a successful same-hash retry.
        // CacheStorage commits complete bodies atomically; aborted writes need
        // no global cleanup or cache deletion while a new owner may be active.
        workerSignal.throwIfAborted();
        // Chromium can wrap either a failed body or its own CacheStorage
        // stream write in NetworkError. Only the latter permits HTTP fallback.
        if(bodyFailure)throw bodyFailure;
        if(storageDenied(error)||reader&&error?.name==='NetworkError'){
          this.ledger.fail(row,phase,error);job.failureRecorded=true;
          this.storageUnavailable=true;state.storageAvailable=false;
          return 'unavailable';
        }
        throw error;
      }finally{workerSignal.removeEventListener('abort',abortRead);}
      emit();
      return 'ok';
    }));
    if(fileOutcome==='unavailable'){onProgress({...state,ratio:0,unavailable:true});return state;}
    state.complete=true;emit();return state;
  }
}
