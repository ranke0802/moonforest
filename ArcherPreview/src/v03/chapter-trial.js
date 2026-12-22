// A door straight into a later chapter (0.4, user 2026-12-22: "엘레나랑 요아힘 플레이할 수 있는 주소 알려줘"):
// moonforest-0.4.html?chapter=2 plays chapter 2 without clearing chapter 1. It keeps a save space of its own
// (moonforest-0.4-ch2:…), so the player's real records are neither read by the game nor written. The first visit fills
// that space once: with a copy of the newest real record (level, gear, gold) when there is one. The chapters before are
// written as told, and the game credits their experience itself (character-progression.js recordedQuestIds).
//
// Pure storage logic: no DOM, no engine. Reloads keep the address, and with it the space.
import {readSlotIndex,slotPrefix,editionPrefix} from './save-slots.js';
import {CHAPTERS,questKey} from './chapter-progress.js';

const CHAPTERS_KEY='v03-chapters-v1';
const STORY=/^(v0[34]-story|v03-chapters|v0[34]-.*(errand|greet|pick|page|phase))/;
export function trialChapter(search){
 const id=Number(new URLSearchParams(search??'').get('chapter'));
 return CHAPTERS.some(row=>row.id===id&&row.id>1&&row.entry)?id:null;
}
// Returns {chapter,edition,fresh} with the space ready, or null when the address asks for nothing (or storage is shut).
export function openChapterTrial({raw,edition,search,now=()=>Date.now()}){
 const chapter=trialChapter(search);if(!chapter||!raw||typeof raw.setItem!=='function')return null;
 const space=edition+'-ch'+chapter,index=editionPrefix(space)+'slots:v1';
 try{
  if(raw.getItem(index)!==null)return {chapter,edition:space,fresh:false};
  const from=readSlotIndex(raw,edition).filter(meta=>meta.used).sort((a,b)=>(b.savedAt??0)-(a.savedAt??0))[0]??null,to=slotPrefix(space,1),rows=[];
  if(from){const prefix=slotPrefix(edition,from.slot);for(let i=0;i<raw.length;i++){const key=raw.key(i);if(typeof key==='string'&&key.startsWith(prefix)&&!STORY.test(key.slice(prefix.length)))rows.push([key.slice(prefix.length),raw.getItem(key)]);}}
  for(const [key,value] of rows)raw.setItem(to+key,value);
  raw.setItem(to+CHAPTERS_KEY,JSON.stringify({id:chapter,done:CHAPTERS.filter(row=>row.id<chapter).map(row=>row.id),places:{}}));
  for(const row of CHAPTERS)if(row.id<chapter)raw.setItem(to+questKey(row.id),JSON.stringify({v:2,id:'#end',quest:99,step:0,count:0,done:[]}));
  raw.removeItem(to+questKey(chapter));
  raw.setItem(editionPrefix(space)+'last-slot:v1','1');raw.setItem(editionPrefix(space)+'had-saves:v1','1');raw.setItem(editionPrefix(space)+'imported:v1','0');
  const entry=CHAPTERS.find(row=>row.id===chapter);
  raw.setItem(index,JSON.stringify({1:{slot:1,used:true,chapter,title:'',titleKey:entry.questIds?.[0],place:'',character:entry.entry,level:from?.level??1,playSeconds:0,createdAt:now(),savedAt:now()}}));
  return {chapter,edition:space,fresh:true};
 }catch{return null;}
}
