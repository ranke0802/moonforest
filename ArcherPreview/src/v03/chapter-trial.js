// A door straight into a later chapter (0.4, user 2026-12-22: "엘레나랑 요아힘 플레이할 수 있는 주소 알려줘"):
// moonforest-0.4.html?chapter=2 plays chapter 2 without clearing chapter 1. It keeps a save space of its own
// (moonforest-0.4-ch2:…), so the player's real records are neither read by the game nor written. The first visit fills
// that space once: the chapters before are written as told, and what the newest real record has learnt (hints seen)
// comes along. What Rika carries does not: the chapter's people have their own (data/chapter-kits.js).
//
// …?chapter=2&new=1 begins that chapter anew whatever was played before (user 2026-12-24: only a private window did, and there a phone takes no
// pictures): the space is emptied and filled again. `new` is then taken off the address (anewDone), so a reload goes on from where one is.
//
// Pure storage logic: no DOM, no engine. Reloads keep the address, and with it the space.
import {CHAPTER_KITS} from './data/chapter-kits.js';
import {readSlotIndex,slotPrefix,editionPrefix,chapterOwns,plainKey} from './save-slots.js';
import {CHAPTERS,openNewGame,questKey} from './chapter-progress.js';

const CHAPTERS_KEY='v03-chapters-v1';
const STORY=/^(v0[34]-story|v03-chapters|v0[34]-.*(errand|greet|pick|page|phase))/;
export function trialChapter(search){
 const id=Number(new URLSearchParams(search??'').get('chapter'));
 return CHAPTERS.some(row=>row.id===id&&row.id>1&&row.entry)?id:null;
}
// The chapters before `chapter` as told, in a slot's own storage: a new game in this space may start there too (boot.js 새로하기).
export function tellEarlierChapters(storage,chapter){
 storage.setItem(CHAPTERS_KEY,JSON.stringify({id:chapter,done:CHAPTERS.filter(row=>row.id<chapter).map(row=>row.id),places:{}}));
 for(const row of CHAPTERS)if(row.id<chapter)storage.setItem(questKey(row.id),JSON.stringify({v:2,id:'#end',quest:99,step:0,count:0,done:[]}));
 storage.removeItem(questKey(chapter));
}
// What the chapter choice of a new game reads: nothing told and every chapter open, or everything before `chapter` told.
export function blankRecord(chapter=null){
 const rows=new Map(),store={setItem:(key,value)=>rows.set(key,value),removeItem:key=>rows.delete(key)};if(chapter)tellEarlierChapters(store,chapter);else openNewGame(store);
 return Object.freeze({getItem:key=>rows.get(key)??null,setItem(){},removeItem(){}});
}
const anew=search=>new URLSearchParams(search??'').get('new')==='1';
function emptySpace(raw,space){const prefix=editionPrefix(space),keys=[];for(let i=0;i<raw.length;i++){const key=raw.key(i);if(typeof key==='string'&&key.startsWith(prefix))keys.push(key);}for(const key of keys)raw.removeItem(key);}
// Takes `new` off this page's address and off the shell's round it (moonforest-shell.html holds the game in a frame on phones).
export function anewDone(view=globalThis){
 for(const w of new Set([view,view?.parent]))try{const url=new URL(w.location.href);if(!url.searchParams.has('new'))continue;url.searchParams.delete('new');w.history.replaceState(w.history.state,'',url);}catch{/* another site's frame */}
}
// Returns {chapter,edition,fresh} with the space ready, or null when the address asks for nothing (or storage is shut).
export function openChapterTrial({raw,edition,search,now=()=>Date.now()}){
 const chapter=trialChapter(search);if(!chapter||!raw||typeof raw.setItem!=='function')return null;
 const space=edition+'-ch'+chapter,index=editionPrefix(space)+'slots:v1';
 try{
  if(anew(search))emptySpace(raw,space);
  if(raw.getItem(index)!==null)return {chapter,edition:space,fresh:false};
  const from=readSlotIndex(raw,edition).filter(meta=>meta.used).sort((a,b)=>(b.savedAt??0)-(a.savedAt??0))[0]??null,to=slotPrefix(space,1),rows=[];
  if(from){const prefix=slotPrefix(edition,from.slot);for(let i=0;i<raw.length;i++){const key=raw.key(i);if(typeof key!=='string'||!key.startsWith(prefix))continue;const name=key.slice(prefix.length);if(!STORY.test(plainKey(name))&&!chapterOwns(plainKey(name)))rows.push([name,raw.getItem(key)]);}}
  for(const [key,value] of rows)raw.setItem(to+key,value);
  tellEarlierChapters({setItem:(key,value)=>raw.setItem(to+key,value),removeItem:key=>raw.removeItem(to+key)},chapter);
  raw.setItem(editionPrefix(space)+'last-slot:v1','1');raw.setItem(editionPrefix(space)+'had-saves:v1','1');raw.setItem(editionPrefix(space)+'imported:v1','0');
  const entry=CHAPTERS.find(row=>row.id===chapter);
  raw.setItem(index,JSON.stringify({1:{slot:1,used:true,chapter,title:'',titleKey:entry.questIds?.[0],place:'',character:entry.entry,level:CHAPTER_KITS[chapter]?.level??1,playSeconds:0,createdAt:now(),savedAt:now()}}));
  return {chapter,edition:space,fresh:true};
 }catch{return null;}
}
