import {MapLoadLifetime,mapLoadAbortError} from './map-load-lifetime.js';

// Named manifests may change between releases. Only this document's successful
// reads can be reused without revalidation. Store JSON, never a caller's signal.
const manifests=new Map(),pending=new Map();
const retryDelays=[160,600,1500],maxRetryWaitMs=3000;
const transientStatuses=new Set([502,503,504]);
export const manifestReadStats={requests:0,retries:0,ms:0,maxMs:0,lastStatus:null,lastFailure:null};

function retryWait(response,attempt){
  const backoff=retryDelays[attempt],header=response?.headers?.get('Retry-After')?.trim();
  if(!header)return backoff;
  const requested=/^\d+$/.test(header)?Number(header)*1000:Date.parse(header)-Date.now();
  return Number.isNaN(requested)?backoff:Math.max(backoff,requested);
}

async function read(key,lifetime){
  const file=new URL(key).pathname.split('/').pop();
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
      if(response.ok)return await lifetime.wait(response.json());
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
