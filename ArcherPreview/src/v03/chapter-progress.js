import {readCursor} from './quests.js';
// 0.4: chapter 2 is Elena's spring in Mondheim, played (data/chapter2.js); 0.3 had two journal pages here (E01, E02).
export const JOURNAL_QUEST_IDS=Object.freeze(['E21','E22','E23','E24','E25','E26','E27','E28','E29','E30','E31','E32','E33','E34']);

// A chapter becomes eligible only when it has both content and a cleared prerequisite.
export const CHAPTERS=Object.freeze([
 {id:1,entry:'warrior-plains',requires:null},
 // Her chapter opens on the plains road, in the wagon (new synopsis 2026-12-22).
 {id:2,entry:'warrior-plains',requires:1,questIds:JOURNAL_QUEST_IDS,load:async lang=>(await import('./data/chapter2.js')).elenaJournal(lang)},
 {id:3,entry:null,requires:2},{id:4,entry:null,requires:3},
 {id:5,entry:null,requires:4},{id:6,entry:null,requires:5},{id:7,entry:null,requires:6},
]);
// The cards of chapter 1 (data/chapter1.js TIPS) that whoever begins with chapter 2 needs as well.
export const BASICS=Object.freeze(['potion','stamina','guide','quest-pages']);
// The TIPS of a chapter told over chapter 1's content: its own, and the basics in the player's language. The rows are chapter 1's own
// objects, which localizeChapter() writes over when the language changes.
export const tipsOf=(content,chapter)=>[...(chapter.TIPS??[]),...(content.TIPS??[]).filter(tip=>BASICS.includes(tip.id))];
const KEY='v03-chapters-v1';
export const questKey=(id,replay=false)=>(replay?'replay:':'')+(id===1?'v03-story-v1':id===2?'v04-story-chapter-2':'v03-story-chapter-'+id);
// A new game may begin in any chapter there is to play, nothing told (0.4): the record keeps that chapter in `open`, so
// the ones before it stay untold and can still be begun. `told`: a chapter chosen that way is no news.
export function openNewGame(storage,id=1){
 const open=CHAPTERS.filter(row=>row.entry&&row.requires&&(id===1||row.id===id)).map(row=>row.id);
 storage.setItem(KEY,JSON.stringify({id,done:[],places:{},open,told:open}));
}
function read(storage){try{return JSON.parse(storage.getItem(KEY))??{};}catch{return {};}}
export function chapterProgress(storage,questSets){
 const record=read(storage);
 const done=new Set((Array.isArray(record.done)?record.done:[]).filter(id=>CHAPTERS.some(row=>row.id===id&&row.entry)));
 // The old chapter 2 (0.3's journal pages) is another story: its end does not end the new one.
 if(done.has(2)&&record.replay!==true){let own=null;try{own=storage.getItem(questKey(2));}catch{/* no storage */}if(!own)done.delete(2);}
 // The end pointer was saved by shipped 0.3 builds, including the last inn conversation.
 for(const row of CHAPTERS){
  if(!questSets[row.id]?.length||done.has(row.id))continue;
  let log;try{log=JSON.parse(storage.getItem(questKey(row.id)));}catch{continue;}
  // readCursor: an index-only record of the shipped chapter 1 order is read in the new one (quest-migration.js).
  const cursor=readCursor(log,questSets[row.id]);
  if(cursor?.quest===questSets[row.id].length&&cursor.step===0)done.add(row.id);
 }
 // Chapters whose opening has been announced (chapter-select.js); the news is given once.
 const ids=value=>new Set((Array.isArray(value)?value:[]).filter(id=>CHAPTERS.some(row=>row.id===id&&row.entry)));
 const told=ids(record.told);
 const open=ids(record.open);
 const available=id=>{const row=CHAPTERS.find(row=>row.id===id);return !!row?.entry&&!!questSets[id]?.length&&(!row.requires||done.has(row.requires)||open.has(id));};
 const id=available(record.id)?record.id:1;
 const replay=record.replay===true&&done.has(id);
 const places={...record.places};
 const lane=(id,replay)=>String(id)+(replay?'-replay':'');
 // Another reader of the same record may have announced a chapter since this one was read.
 const persist=value=>{
  const said=[...new Set([...told,...ids(read(storage).told)])];
  try{storage.setItem(KEY,JSON.stringify({...value,...(open.size?{open:[...open]}:{}),...(said.length?{told:said}:{})}));return true;}catch{return false;}
 };
 return {id,replay,done,available,
  started(next){try{return !!storage.getItem(questKey(next));}catch{return false;}},
  // A chapter that has just opened: not yet announced, and no record walks in it.
  news(next){if(next===1||!available(next)||told.has(next)||id===next)return false;try{return !storage.getItem(questKey(next));}catch{return false;}},
  tell(next){if(told.has(next))return;told.add(next);persist({id,replay,done:[...done],places});},
  markComplete(){
   if(replay){persist({id,replay:false,done:[...done],places});return;}
   if(done.has(id))return;done.add(id);persist({id,replay,done:[...done],places});
  },
  select(next,{again=false,current}={}){
   if(!available(next)||(again&&!done.has(next)))return null;
   if(current?.character)places[lane(id,replay)]={character:current.character,title:current.title,titleKey:current.titleKey,place:current.place};
   // A place without a story cursor of its own (0.3's journal chapter, copied over) is not gone back to.
   const checkpoint=again||next!==1&&!storage.getItem(questKey(next))?null:places[lane(next,false)];
   const destination=checkpoint??{character:CHAPTERS.find(row=>row.id===next).entry};
   if(!persist({id:next,replay:again,done:[...done],places}))return null;
   if(again)storage.removeItem(questKey(next,true));
   return destination;
  },
 };
}
