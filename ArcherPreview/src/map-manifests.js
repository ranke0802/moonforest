import {MapLoadLifetime,mapLoadAbortError} from './map-load-lifetime.js';
import {runningMainModule} from './v03/stale-build.js';

// Named manifests may change between releases. Within a document they are reused in memory;
// across visits on a built release they are also cached in Cache Storage keyed by both the
// running main bundle hash and the freshly validated resource-index.json revision so a new
// deployment always invalidates stale manifests while warm visits skip 8-12 manifest RTTs.
const manifests=new Map(),pending=new Map();
const retryDelays=[160,600,1500],maxRetryWaitMs=3000;
const transientStatuses=new Set([502,503,504]);
const MANIFEST_CACHE_NAME='moonforest-manifests-0.3-v1';
const MANIFEST_REV_HEADER='X-MoonForest-Manifest-Rev';
let cacheRevision=null,explicitBuildTag=null;
export const manifestReadStats={requests:0,retries:0,ms:0,maxMs:0,lastStatus:null,lastFailure:null,cacheHits:0};

export function setManifestCacheRevision(revision,{buildTag}={}){
  cacheRevision=typeof revision==='string'&&revision.trim()?revision.trim():null;
  if(buildTag!==undefined)explicitBuildTag=typeof buildTag==='string'&&buildTag.trim()?buildTag.trim():null;
}

export function clearManifestMemoryCache(){
  manifests.clear();
}

function activeCacheTag(){
  if(!cacheRevision)return null;
  const build=explicitBuildTag??runningMainModule(globalThis.document);
  return build?`${build}:${cacheRevision}`:null;
}

function isCacheableManifest(file){
  return file!=='resource-index.json';
}

async function readCachedManifest(key,tag,lifetime){
  if(!tag||typeof globalThis.caches?.open!=='function')return null;
  try{
    const cache=await lifetime.wait(globalThis.caches.open(MANIFEST_CACHE_NAME));
    const hit=await lifetime.wait(cache.match(key));
    if(!hit||hit.headers?.get?.(MANIFEST_REV_HEADER)!==tag)return null;
    return await lifetime.wait(hit.json());
  }catch{
    return null;
  }
}

function writeCachedManifest(key,tag,data){
  if(!tag||typeof globalThis.caches?.open!=='function')return;
  try{
    const body=JSON.stringify(data);
    void globalThis.caches.open(MANIFEST_CACHE_NAME).then(cache=>cache.put(key,new Response(body,{
      status:200,
      headers:{'Content-Type':'application/json; charset=utf-8',[MANIFEST_REV_HEADER]:tag}
    }))).catch(()=>{});
  }catch{/* non-serializable or storage unavailable */}
}

function retryWait(response,attempt){
  const backoff=retryDelays[attempt],header=response?.headers?.get('Retry-After')?.trim();
  if(!header)return backoff;
  const requested=/^\d+$/.test(header)?Number(header)*1000:Date.parse(header)-Date.now();
  return Number.isNaN(requested)?backoff:Math.max(backoff,requested);
}

async function read(key,lifetime){
  const file=new URL(key).pathname.split('/').pop();
  const tag=isCacheableManifest(file)?activeCacheTag():null;
  if(tag){
    const cacheStart=lifetime.now();
    const cached=await readCachedManifest(key,tag,lifetime);
    if(cached!==null){
      const ms=lifetime.now()-cacheStart;
      manifestReadStats.cacheHits++;
      manifestReadStats.ms=Math.round((manifestReadStats.ms+ms)*10)/10;
      manifestReadStats.maxMs=Math.round(Math.max(manifestReadStats.maxMs,ms)*10)/10;
      return cached;
    }
  }
  let waited=0;
  for(let attempt=0;;attempt++){
    lifetime.check();
    let response,failure;
    try{
      const start=lifetime.now();
      manifestReadStats.requests++;
      if(attempt)manifestReadStats.retries++;
      try{
        response=await lifetime.wait(fetch(key,{cache:attempt?'reload':'no-cache',signal:lifetime.signal}));
      }finally{
        const ms=lifetime.now()-start;
        manifestReadStats.ms=Math.round((manifestReadStats.ms+ms)*10)/10;
        manifestReadStats.maxMs=Math.round(Math.max(manifestReadStats.maxMs,ms)*10)/10;
      }
      manifestReadStats.lastStatus=response.status;
      lifetime.check();
      if(response.ok){
        const data=await lifetime.wait(response.json());
        if(tag)writeCachedManifest(key,tag,data);
        return data;
      }
      failure=new Error(`리소스 목록을 불러오지 못했습니다 (${response.status}).`);
      manifestReadStats.lastFailure={file,status:response.status,attempt:attempt+1};
      if(response.body)void response.body.cancel().catch(()=>{});
      if(!transientStatuses.has(response.status))throw failure;
    }catch(error){
      lifetime.check();
      // fetch() and a network interruption while consuming the body reject with
      // TypeError. A malformed successful JSON response is a content error.
      if(error?.name!=='TypeError'&&error?.name!=='NetworkError')throw error;
      failure=error;
      manifestReadStats.lastStatus='network-error';
      manifestReadStats.lastFailure={file,status:'network-error',attempt:attempt+1};
    }
    if(attempt===retryDelays.length)throw failure;
    const delay=retryWait(response,attempt);
    if(waited+delay>maxRetryWaitMs)throw failure;
    waited+=delay;
    let timer;
    try{await lifetime.wait(new Promise(resolve=>{timer=lifetime.scheduleTimer(resolve,delay);}));}
    finally{lifetime.cancelTimer(timer);}
  }
}

function start(key,options){
  const lifetime=new MapLoadLifetime({...options,stage:'manifest'});
  const entry={lifetime,waiters:new Set(),unscoped:false};
  entry.promise=Promise.resolve().then(()=>read(key,lifetime)).then(data=>{
    lifetime.check();
    if(manifests.size>=24)manifests.delete(manifests.keys().next().value);
    manifests.set(key,data);
    return data;
  }).finally(()=>{
    lifetime.close();
    if(pending.get(key)===entry)pending.delete(key);
  });
  // One completion handler per flight. Cancelled subscribers immediately
  // release their listeners and map closures even if another subscriber stays.
  entry.promise.then(
    data=>{for(const waiter of entry.waiters)waiter.resolve(data);},
    error=>{for(const waiter of entry.waiters)waiter.reject(error);}
  );
  pending.set(key,entry);
  return entry;
}

export function readMapManifest(url,{signal,timeoutMs,timers}={}){
  const key=new URL(url).href;
  if(signal?.aborted)return Promise.reject(signal.reason??mapLoadAbortError());
  if(manifests.has(key))return Promise.resolve(manifests.get(key));
  let entry=pending.get(key);
  if(!entry||entry.lifetime.signal.aborted)entry=start(key,{timeoutMs,timers});
  if(!signal){entry.unscoped=true;return entry.promise;}
  return new Promise((resolve,reject)=>{
    const waiter={
      resolve(value){release();resolve(value);},
      reject(error){release();reject(error);}
    };
    function release(){
      signal.removeEventListener('abort',abort);
      entry.waiters.delete(waiter);
    }
    function abort(){
      waiter.reject(signal.reason??mapLoadAbortError());
      if(!entry.unscoped&&!entry.waiters.size)entry.lifetime.abort();
    }
    entry.waiters.add(waiter);
    signal.addEventListener('abort',abort,{once:true});
  });
}
