// Which witch's cave this page has: the one of November, or the new one (30 Dec 2026, laid out anew: /src/v03/cave-new).
// ?cave=new asks for the new one. Without it nothing of the old cave changes. One answer for the whole page: every module that keeps a place of the cave
// reads it once while it loads. A worker has no address of its own page, so whoever starts one tells it (terrain-worker.js, rock-worker.js).
export const CAVE_NEW=(()=>{try{return globalThis.MOONFOREST_CAVE==='new'||new URLSearchParams(globalThis.location?.search??'').get('cave')==='new';}catch{return false;}})();
export const newer=(old,anew)=>CAVE_NEW?anew:old;
