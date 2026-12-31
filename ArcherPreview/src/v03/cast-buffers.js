// One-shot hand-off of prefetched cast GLB buffers: taken once by loadOwnedModel (owned-model.js) so a pair started behind the logo is never downloaded twice; unclaimed entries expire so nothing is retained.
export const PREFETCH_TTL_MS=30000;
export const prefetchedCast=new Map();
export function takeCastBuffer(url){
 const key=typeof url==='string'?url:url?.href;if(!key)return null;
 const entry=prefetchedCast.get(key);if(!entry)return null;
 prefetchedCast.delete(key);if(entry.timer)clearTimeout(entry.timer);
 return entry.promise;
}
