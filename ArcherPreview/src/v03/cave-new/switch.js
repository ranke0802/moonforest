// Which witch's cave this page has: the new one (laid out anew on 30 Dec 2026: /src/v03/cave-new), which the author put in the place of November's on 31 Dec 2026, or that old one.
// ?cave=old asks for November's, ?cave=new for the new one. One answer for the whole page: every module that keeps a place of the cave reads it once while it loads.
// A worker does not know the address of its page: nothing that differs between the two caves may be asked of one (workerKnows; the new cave grows in a worker of its own).
// BY_ITSELF: what a page has that asks for neither.
const BY_ITSELF='new';
const asked=()=>{try{return globalThis.MOONFOREST_CAVE??new URLSearchParams(globalThis.location?.search??'').get('cave');}catch{return null;}};
export const CAVE_NEW=(word=>word==='new'||word==='old'?word:BY_ITSELF)(asked())==='new';
export const newer=(old,anew)=>CAVE_NEW?anew:old;
/** Whether the terrain worker can be asked for the ground of a map. Of the cave it knows only the one a page has by itself, and the new one has to grow first: so only November's, and only while pages have it by themselves. */
export const workerKnows=(mapId,page=CAVE_NEW,itself=BY_ITSELF==='new')=>mapId!=='witch-cave'||!page&&!itself;
