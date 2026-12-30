// The first visit (2026-12-30): what every start needs is asked for by the page itself, before the game's own script is there. On a visit with nothing in any store the line lay idle from 1.1 to 3.2 s on the author's PC and about as long on a
// phone: the script was read, the engine and the world were made, and only then did anybody know which files the first map wants. They are the same ones for everybody, so scripts/preload-start-chunks.mjs writes them into the page
// (src/generated/start-content.json), and a few lines there fetch them at once, with low priority, behind the scripts. Here the downloads take them over instead of asking the server.
// Only on the very first visit: whoever has been here has them in the store (AHEAD_KEY, set when the first load is through; BEEN_HERE, what earlier versions of the game left; the game's worker), and after an update the downloads fetch what is new and
// nothing else. A pack is not kept by the browser besides what is in it (no-store, as in resource-bundles.js). What is not on the list, did not come, or is asked for a second time is fetched as ever. ?fast-ahead=0, ?fast-start=0 or ?fast=0: nothing is asked for ahead.
// Lifetime: the bytes of a file are held by the page until the download takes them (once), the rest is let go of when the first load is through (endAhead).
export const AHEAD_KEY='moonforest:first-files:v1',BEEN_HERE=Object.freeze(['moonforest-cache-key-scan-v1','moonforest-0.4:slots:v1']);
const page=()=>globalThis.__moonforestAhead??null;
/** left: how many files of the list nobody asked for (then the list is old: scripts/start-content.mjs); in the load trace. */
export const aheadStats={taken:0,bytes:0,failed:0,left:0,unasked:[]};
/** fetch(), but for a file the page holds already or is just getting. */
export function fetchAhead(url,init){
 const held=page()?.files,job=held?.get(String(url));if(!job)return fetch(url,init);held.delete(String(url));
 const signal=init?.signal,gone=()=>signal.reason??new DOMException('aborted','AbortError');if(signal?.aborted)return Promise.reject(gone());
 return new Promise((yes,no)=>{
  const stop=()=>no(gone());signal?.addEventListener('abort',stop,{once:true});
  job.then(([bytes,type])=>{aheadStats.taken++;aheadStats.bytes+=bytes.byteLength;yes(new Response(bytes,{status:200,headers:{'Content-Type':type||'application/octet-stream','Content-Length':String(bytes.byteLength)}}));},()=>{aheadStats.failed++;yes(fetch(url,init));}).finally(()=>signal?.removeEventListener('abort',stop));
 });
}
/** The first load is through: nobody needs the page's list again, on this visit or the next. */
export function endAhead(storage=globalThis.localStorage){const held=page();if(!held)return;aheadStats.left=held.files.size;aheadStats.unasked=[...held.files.keys()].slice(0,12).map(url=>url.split('/').at(-1).slice(0,16));held.files.clear();globalThis.__moonforestAhead=null;try{storage?.setItem(AHEAD_KEY,'1');}catch{/* no storage: asked for ahead the next time as well, and found in the browser's own store */}}
/** Which list of start programs this device has been through with: the page does not fetch that one again. */
export const PROGRAMS_KEY='moonforest:start-programs:v1';
const nameOf=url=>String(url).split(/[?#]/)[0].split('/').at(-1);
/** The list of the shader programs a start needs (program-lists.js). The page asks for it in its first lines and unpacks it while the game's script is still on its way (scripts/preload-start-chunks.mjs): {list}. Read here it would wait behind every long
 *  task of the start, and most of the programs would have been asked for by then. Not asked for by the page, or not come: the file itself, a Response. */
export async function startPrograms(url){
 const early=globalThis.__moonforestStartPrograms;globalThis.__moonforestStartPrograms=null;
 if(early?.name===nameOf(url))try{return {list:await early.list};}catch{/* asked for once more */}
 return fetch(url,{priority:'high'});
}
/** The device has a list of its own from this start: the page need not fetch this one until another build brings another. */
export function keepStartPrograms(url,storage=globalThis.localStorage){try{storage?.setItem(PROGRAMS_KEY,nameOf(url));}catch{/* no storage: fetched again the next time, from the browser's own store */}}
