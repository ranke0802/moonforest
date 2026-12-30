// Which witch's cave this page has: the one of November, or the new one (30 Dec 2026, laid out anew: /src/v03/cave-new).
// ?cave=new asks for the new one, ?cave=old for November's. One answer for the whole page: every module that keeps a place of the cave reads it once while it loads.
// A worker does not know the address of its page: nothing that differs between the two caves may be asked of one (next-map-prefetch.js warmNextMapTerrain; the new cave grows in a worker of its own).
// BY_ITSELF: what a page has that asks for neither. The day the author decides for the new cave, this one word becomes 'new'.
const BY_ITSELF='old';
const asked=()=>{try{return globalThis.MOONFOREST_CAVE??new URLSearchParams(globalThis.location?.search??'').get('cave');}catch{return null;}};
export const CAVE_NEW=(word=>word==='new'||word==='old'?word:BY_ITSELF)(asked())==='new';
export const newer=(old,anew)=>CAVE_NEW?anew:old;
