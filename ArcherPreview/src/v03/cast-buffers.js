// One-shot hand-off of prefetched cast GLB buffers: taken once by loadOwnedModel (owned-model.js) so a pair started behind the logo is never downloaded twice; unclaimed entries expire so nothing is retained.
// Also caches immutable content-hashed cast models/textures (.glb/.ktx2/.bin/.json with 8-char hash) in Cache Storage ('moonforest-cast-0.4-v1') so mobile revisits skip 20+ MB of redundant network transfers (?fast-load=0 disables).
import {fastSwitch} from '../fast-switch.js';
export const PREFETCH_TTL_MS=30000;
export const CAST_CACHE='moonforest-cast-0.4-v1';
const CAST_CACHE_MAX=40;
const HASHED_CAST=/\/assets\/(?:rika-r1\/)?[^/]+-[A-Za-z0-9_-]{8}\.(?:glb|ktx2|bin|json)$/;
let loadCacheOn=fastSwitch('load',value=>{loadCacheOn=value;});
export const prefetchedCast=new Map();
export function takeCastBuffer(url){
 const key=typeof url==='string'?url:url?.href;if(!key)return null;
 const entry=prefetchedCast.get(key);if(!entry)return null;
 prefetchedCast.delete(key);if(entry.timer)clearTimeout(entry.timer);
 return entry.promise;
}
function cacheableCastHref(url){
 if(!loadCacheOn||typeof globalThis.caches==='undefined')return null;
 try{
  const parsed=typeof url==='string'?new URL(url,globalThis.location?.href??'http://localhost/'):new URL(url.href);
  parsed.search='';parsed.hash='';
  return HASHED_CAST.test(parsed.pathname)?parsed.href:null;
 }catch{return null;}
}
async function trimCastCache(cache){
 try{
  const keys=await cache.keys();
  if(keys.length>CAST_CACHE_MAX)for(const old of keys.slice(0,keys.length-CAST_CACHE_MAX))await cache.delete(old);
 }catch{/* ignore trim errors */}
}
/** Fetch a content-hashed cast GLB/KTX2/BIN with persistent Cache Storage reuse on revisits. Falls back cleanly to network fetch when Cache Storage is unavailable or denied. */
export async function fetchCastBytes(url,{get=globalThis.fetch,signal,priority}={}){
 const cacheHref=cacheableCastHref(url);
 let cache=null;
 if(cacheHref){
  try{
   cache=await globalThis.caches.open(CAST_CACHE);
   const hit=await cache.match(cacheHref,{ignoreVary:true});
   if(hit&&hit.ok){
    if(signal?.aborted)throw new DOMException('Model load cancelled','AbortError');
    return await hit.arrayBuffer();
   }
  }catch(error){if(error?.name==='AbortError')throw error;cache=null;}
 }
 const init={};if(signal)init.signal=signal;if(priority)init.priority=priority;
 const response=await get(url,init);
 if(!response?.ok)throw new Error('Model fetch failed: '+(response?.status??'network'));
 const bytes=await response.arrayBuffer();
 if(cache&&cacheHref&&bytes.byteLength>0){
  const ct=response.headers?.get?.('Content-Type')||'application/octet-stream';
  void cache.put(cacheHref,new Response(bytes.slice(0),{status:200,headers:{'Content-Type':ct}})).then(()=>trimCastCache(cache)).catch(()=>{});
 }
 return bytes;
}
