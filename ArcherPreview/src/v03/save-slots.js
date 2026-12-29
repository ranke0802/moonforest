// 0.3 save namespaces. Preferences live at edition level; progress lives in a
// slot. Pure storage logic: no DOM, no engine, safe to import from main.js.
export const SLOT_COUNT=3;
// Keys only a started story writes (quests.js, chapter-progress.js).
const PROGRESS_KEYS=Object.freeze(['v03-story-v1','v03-chapters-v1']);
const INDEX_KEY='slots:v1',INTENT_KEY='intent:v1',LAST_KEY='last-slot:v1';
// Display/input preferences a returning 0.2 player keeps. Progress, authored
// drafts and combat sequences are intentionally not inherited.
export const INHERITED_PREFERENCES=Object.freeze(['archer-render-quality','moonforest-frame-rate-v2','moonforest-render-scale-v1','moonforest-plains-view-distance-v2','moonforest-weather-v1','moonforest-sword-trail-v1','moonforest-camera-motion-follow-v1','moonforest-camera-upward-limit-v1','moonforest-player-texture-pc-v1','moonforest-movement-speed-v1','moonforest-character-style-v1']);
// What belongs to the people of one chapter and not to the record (0.4, user 2026-12-22: chapter 1 and chapter 2 keep
// their gear apart): the ledger (bag, gear, gold, growth, opened chests), where they stand, their horse, what they have
// broken, how fond the animals of the village are of them. Chapter 1 keeps the plain keys every older save has; a later chapter's stand beside them as 'ch2:<key>'.
const CHAPTERS_KEY='v03-chapters-v1';
const CHAPTER_OWN=new Set(['moonforest-gold-ledger-v1','moonforest-gold-v1','moonforest-v03-armor-v1','moonforest-map-position-v1','v03:stable:horse','v03:stable:coat','v04-pets-v1']);
const CHAPTER_WORLD=/^v03-(?:fragments|destroyed|cleared)-v1:/;
export const chapterOwns=key=>CHAPTER_OWN.has(key)||CHAPTER_WORLD.test(key);
// A key as its loader knows it, without the chapter in front.
export const plainKey=key=>key.replace(/^ch\d+:/,'');
const usable=raw=>!!raw&&typeof raw.getItem==='function'&&typeof raw.setItem==='function';
const isQuota=error=>error?.name==='QuotaExceededError'||error?.name==='NS_ERROR_DOM_QUOTA_REACHED'||error?.code===22||error?.code===1014;
function prefixed(raw,prefix,fallback=null,inherited=[],onError=null,byChapter=false){
 const inherit=new Set(inherited);
 let bindingRevision=0,chapterText=null,chapter=1;
 // The chapter the record is on, from the record itself: whoever writes it, every reader follows at the next access.
 function lane(){
  let text=null;try{text=raw?.getItem(prefix+CHAPTERS_KEY)??null;}catch{text=null;}
  if(text!==chapterText){chapterText=text;let id=1;try{id=JSON.parse(text)?.id;}catch{id=1;}id=Number.isInteger(id)&&id>1&&id<10?id:1;if(id!==chapter){chapter=id;bindingRevision++;}}
  return chapter;
 }
 const place=key=>byChapter&&chapterOwns(key)&&lane()>1?prefix+'ch'+chapter+':':prefix;
 return {
  // Points the same object at another namespace (a new game in another slot
  // without a page reload: every holder of this storage follows).
  rebind(next){prefix=next;bindingRevision++;if(byChapter)lane();},
  // Which chapter's things are read and written here (1 for a record without chapters).
  get chapter(){return byChapter?lane():1;},
  get bindingRevision(){return bindingRevision;},
  get available(){return usable(raw);},
  getItem(key){
   let value=null;try{value=raw?.getItem(place(key)+key)??null;}catch{value=null;}
   if(value!==null||!fallback||!inherit.has(key))return value;
   try{return fallback.getItem(key)??null;}catch{return null;}
  },
  setItem(key,value){
   if(!usable(raw))throw new Error('브라우저 저장소를 사용할 수 없습니다.');
   try{raw.setItem(place(key)+key,String(value));}
   catch(error){if(isQuota(error))onError?.('quota',error);throw error;}
  },
  keysStartingWith(start){
   const keys=[],at=place(start);
   for(let i=0;i<(raw?.length??0);i++){
    const key=raw.key(i);
    if(key?.startsWith(at+start))keys.push(key.slice(at.length));
   }
   return keys;
  },
  removeItem(key){if(!usable(raw))throw new Error('브라우저 저장소를 사용할 수 없습니다.');raw.removeItem?.(place(key)+key);},
 };
}
export const editionPrefix=edition=>edition+':';
export const slotPrefix=(edition,slot)=>edition+':slot'+slot+':';
export function editionStorage(raw,fallback,edition){return prefixed(raw,editionPrefix(edition)+'pref:',fallback,INHERITED_PREFERENCES);}
export function slotStorage(raw,edition,slot,onError=null){return prefixed(raw,slotPrefix(edition,slot),null,[],onError,true);}
const validSlot=value=>Number.isInteger(value)&&value>=1&&value<=SLOT_COUNT;
const emptyMeta=slot=>({slot,used:false});
function cleanMeta(slot,value){
 if(!value||typeof value!=='object'||value.used!==true)return emptyMeta(slot);
 const text=(v,max)=>typeof v==='string'?v.slice(0,max):'';
 const number=(v,min,max)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):min;
 return {slot,used:true,chapter:number(value.chapter,1,9),title:text(value.title,60),titleKey:text(value.titleKey,60)||undefined,place:text(value.place,40),placeKey:text(value.placeKey,40)||undefined,character:text(value.character,24),
  level:number(value.level,1,99),playSeconds:Math.floor(number(value.playSeconds,0,3.6e7)),createdAt:number(value.createdAt,0,8.64e15),savedAt:number(value.savedAt,0,8.64e15)};
}
function recoverSlotsFromKeys(raw,edition){
 const recovered=Array.from({length:SLOT_COUNT},(_,i)=>emptyMeta(i+1));
 if(!raw||typeof raw.key!=='function')return recovered;
 const count=raw.length??0;
 for(let slot=1;slot<=SLOT_COUNT;slot++){
  // Only story progress makes a record. The page writes placement data and settings into its boot slot
  // before anyone plays; counting those offered a first visitor a "continue" that did not exist.
  let played=false;
  try{for(let i=0;i<count&&!played;i++)played=PROGRESS_KEYS.some(key=>raw.key(i)===slotPrefix(edition,slot)+key);}catch{played=false;}
  if(played)recovered[slot-1]=cleanMeta(slot,{used:true,chapter:1,title:'',level:1,playSeconds:0});
 }
 return recovered;
}
export function readSlotIndex(raw,edition){
 let rawIndex=null;try{rawIndex=raw?.getItem(editionPrefix(edition)+INDEX_KEY)??null;}catch{rawIndex=null;}
 let parsed=null,damaged=false;
 if(rawIndex!==null){try{parsed=JSON.parse(rawIndex);}catch{parsed=null;damaged=true;}}
 if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)){
  if(damaged||rawIndex===null)return recoverSlotsFromKeys(raw,edition);
  parsed=null;
 }
 return Array.from({length:SLOT_COUNT},(_,i)=>cleanMeta(i+1,parsed?.[i+1]));
}
function writeIndex(raw,edition,index,onError=null){
 if(!usable(raw))return false;
 const out={};for(const meta of index)if(meta.used)out[meta.slot]=meta;
 try{raw.setItem(editionPrefix(edition)+INDEX_KEY,JSON.stringify(out));return true;}
 catch(error){if(isQuota(error))onError?.('quota',error);return false;}
}
export function writeSlotMeta(raw,edition,slot,patch,onError=null){
 if(!validSlot(slot))return false;
 const index=readSlotIndex(raw,edition),current=index[slot-1];
 index[slot-1]=cleanMeta(slot,{...current,...patch,used:true,createdAt:current.used?current.createdAt:patch.createdAt??patch.savedAt});
 return writeIndex(raw,edition,index,onError);
}
// Removes every key of one slot. Other slots, preferences and other editions
// are never touched; an unreadable storage reports false instead of throwing.
export function wipeSlot(raw,edition,slot){
 if(!validSlot(slot)||!usable(raw))return false;
 const prefix=slotPrefix(edition,slot),ed=editionPrefix(edition),doomed=[];
 const backupKeys=[`${ed}backup:slot${slot}:v1`,`${ed}preserved:slot${slot}:v1`];
 try{
  for(let i=0;i<(raw.length??0);i++){const key=raw.key(i);if(typeof key==='string'&&key.startsWith(prefix))doomed.push(key);}
  for(const key of doomed)raw.removeItem(key);
  for(const key of backupKeys)raw.removeItem(key);
 }catch{return false;}
 const index=readSlotIndex(raw,edition);index[slot-1]=emptyMeta(slot);
 return writeIndex(raw,edition,index);
}
// The page boots into the slot a first-time "new game" would use, so that
// starting it needs no reload: explicit request → first empty → last played.
export function chooseBootSlot(index,{requested=null,last=null}={}){
 if(validSlot(requested))return requested;
 const empty=index.find(meta=>!meta.used);if(empty)return empty.slot;
 if(validSlot(last))return last;
 return [...index].sort((a,b)=>(b.savedAt??0)-(a.savedAt??0))[0]?.slot??1;
}
export function readIntent(session,edition){
 try{const value=JSON.parse(session?.getItem(editionPrefix(edition)+INTENT_KEY)??'null');
  if(value&&validSlot(value.slot)&&(value.mode==='new'||value.mode==='load'))return {slot:value.slot,mode:value.mode};
 }catch{/* A damaged intent is simply ignored. */}
 return null;
}
export function writeIntent(session,edition,intent){if(!usable(session))return false;try{session.setItem(editionPrefix(edition)+INTENT_KEY,JSON.stringify(intent));return true;}catch{return false;}}
export function clearIntent(session,edition){try{session?.removeItem(editionPrefix(edition)+INTENT_KEY);}catch{/* optional */}}

// A storage that lives as long as the page. The review addresses (?preview=cave, ?preview=elena2p) save here: they start
// from a blank record each time, and what is picked up, spent or broken there never reaches a slot of the player.
export function memoryStorage(){
 const rows=new Map();
 return {get length(){return rows.size;},key:index=>[...rows.keys()][index]??null,getItem:key=>rows.get(String(key))??null,setItem:(key,value)=>{rows.set(String(key),String(value));},removeItem:key=>{rows.delete(String(key));}};
}

// One object for the page: which slot this document is bound to, and why.
export function createSaveSession({local,session,edition,now=()=>Date.now(),onStorageError=null}){
 const intent=readIntent(session,edition);clearIntent(session,edition);
 let last=null;try{last=Number(local?.getItem(editionPrefix(edition)+LAST_KEY));}catch{last=null;}
 const listeners=new Set();if(onStorageError)listeners.add(onStorageError);
 const reportError=(kind,error)=>{for(const fn of listeners)try{fn(kind,error);}catch{/* listener error */}};
 const index=readSlotIndex(local,edition);let slot=chooseBootSlot(index,{requested:intent?.slot??null,last});
 const journey=slotStorage(local,edition,slot,reportError);
 return {
  edition,intent,journey,
  onStorageError(fn){if(typeof fn==='function')listeners.add(fn);return ()=>listeners.delete(fn);},
  get slot(){return slot;},
  // New game in place (2026-11-19): wipe the target slot and bind this page's
  // progress storage to it, so the title's own click keeps sound and no reload
  // is needed. The caller resets what it keeps in memory.
  restartIn(target){if(!validSlot(target)||!wipeSlot(local,edition,target))return false;slot=target;journey.rebind(slotPrefix(edition,target));return true;},
  // Load another record in place (2026-11-21): bind this page's progress storage to an
  // existing record, nothing is wiped. The caller reads again what it keeps in memory.
  bindTo(target){
   if(!validSlot(target)||!readSlotIndex(local,edition)[target-1].used)return false;
   slot=target;journey.rebind(slotPrefix(edition,target));try{local?.setItem(editionPrefix(edition)+LAST_KEY,String(slot));}catch{/* optional */}return true;
  },
  get available(){return usable(local);},
  // One chapter's own things of this record, to be read whatever chapter is played (party/rival-skill.js).
  journeyOf(chapter){const lane=chapter>1?'ch'+chapter+':':'';return {getItem:key=>{try{return local?.getItem(slotPrefix(edition,slot)+(chapterOwns(key)?lane:'')+key)??null;}catch{return null;}}};},
  // The raw storage, for slot export/restore (save-transfer.js).
  get local(){return local;},
  index:()=>readSlotIndex(local,edition),
  inspectSlot:target=>validSlot(target)?slotStorage(local,edition,target):null,
  meta:()=>readSlotIndex(local,edition)[slot-1],
  // Marks the bound slot as a real save. Called when a game actually starts.
  commit(patch={}){const at=now();try{local?.setItem(editionPrefix(edition)+LAST_KEY,String(slot));}catch{/* optional */}return writeSlotMeta(local,edition,slot,{...patch,savedAt:at,createdAt:at},reportError);},
  // Updates an existing save only: a slot becomes a save through commit().
  touch(patch={}){if(!readSlotIndex(local,edition)[slot-1].used)return false;return writeSlotMeta(local,edition,slot,{...patch,savedAt:now()},reportError);},
  wipe(target){
   if(!wipeSlot(local,edition,target))return false;
   if(target===slot)journey.rebind(slotPrefix(edition,slot));
   return true;
  },
  // A different slot, or restarting a used one, needs a clean document.
  request(target,mode){return writeIntent(session,edition,{slot:target,mode});},
 };
}
