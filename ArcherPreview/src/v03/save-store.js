// Single-transaction SaveStore (R4, 2026-12-10):
// 1. Atomic multi-key transactions with readback verification, optimistic conflict guard, and full rollback.
// 2. Safe-boundary single-key checksum slot backups & explicit corrupt-slot recovery (preserving broken source).
// 3. Whole-profile single-file bundle export/inspect/import (all slots + preferences + language) compatible with v1 .mfsave.
// 4. Platform-agnostic CloudSyncAdapter interface (Steam Cloud / Play Games / Web backend) with slot-level merge.
import {SLOT_COUNT,editionPrefix,slotPrefix,readSlotIndex} from './save-slots.js';
import {canonical,cyrb53,nestingDepth} from './save-transfer.js';
import {LANG_KEY} from './i18n.js';

export const PROFILE_BUNDLE_FORMAT='moonforest-profile-bundle';
export const PROFILE_BUNDLE_VERSION=1;
export const SLOT_BACKUP_FORMAT='moonforest-slot-backup';
export const SLOT_BACKUP_VERSION=1;
export const MAX_BUNDLE_BYTES=2*1024*1024;
const INDEX_KEY='slots:v1';
const LAST_KEY='last-slot:v1';
const ABSENT=Symbol('absent');
const FORBIDDEN_KEYS=new Set(['__proto__','constructor','prototype']);
const JSON_AUDIT_KEYS=Object.freeze([
 'moonforest-gold-ledger-v1',
 'v03-story-v1',
 'v04-story-chapter-2',
 'v03-chapters-v1',
 'v03-errands-v1',
 'v03-tips-v1',
 'v03-greeted-v1',
 'v03-riding-v1',
 'moonforest-map-position-v1',
 'ch2:moonforest-gold-ledger-v1',
 'ch2:moonforest-map-position-v1',
 'v04-pets-v1',
 'ch2:v04-pets-v1',
]);

const usable=raw=>!!raw&&typeof raw.getItem==='function'&&typeof raw.setItem==='function'&&typeof raw.removeItem==='function';
const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const validSlot=n=>Number.isInteger(n)&&n>=1&&n<=SLOT_COUNT;
const isQuota=err=>err?.name==='QuotaExceededError'||err?.name==='NS_ERROR_DOM_QUOTA_REACHED'||err?.code===22||err?.code===1014;
const defaultSubtle=()=>globalThis.crypto?.subtle??null;
const utf8Bytes=str=>new TextEncoder().encode(str);
const toHex=buf=>Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join('');

async function sha256Hex(text,subtle=defaultSubtle()){
 if(!subtle||typeof subtle.digest!=='function')return null;
 try{return toHex(await subtle.digest('SHA-256',utf8Bytes(text)));}catch{return null;}
}

function collectPrefixed(raw,prefix){
 const out={};
 if(!raw||typeof raw.key!=='function')return out;
 const len=raw.length??0;
 for(let i=0;i<len;i++){
  const full=raw.key(i);
  if(typeof full!=='string'||!full.startsWith(prefix))continue;
  const rel=full.slice(prefix.length);
  if(FORBIDDEN_KEYS.has(rel))continue;
  const val=raw.getItem(full);
  if(typeof val==='string')out[rel]=val;
 }
 return out;
}

function listPrefixedKeys(raw,prefix){
 const keys=[];
 if(!raw||typeof raw.key!=='function')return keys;
 const len=raw.length??0;
 for(let i=0;i<len;i++){
  const full=raw.key(i);
  if(typeof full==='string'&&full.startsWith(prefix))keys.push(full);
 }
 return keys;
}

function cleanStringRecord(obj,{maxKeys=256,maxValueLen=512*1024}={}){
 if(!plain(obj))return null;
 const keys=Object.keys(obj);
 if(keys.length>maxKeys)return null;
 const out={};
 for(const k of keys){
  if(FORBIDDEN_KEYS.has(k)||typeof k!=='string'||!k.length||k.length>180)return null;
  const v=obj[k];
  if(typeof v!=='string'||v.length>maxValueLen)return null;
  out[k]=v;
 }
 return out;
}

export function slotBackupKey(edition,slot){return `${editionPrefix(edition)}backup:slot${slot}:v1`;}
export function slotPreservedKey(edition,slot){return `${editionPrefix(edition)}preserved:slot${slot}:v1`;}

/**
 * Atomic multi-key transaction over a Web Storage-like backend.
 * - Buffers all writes/deletes in memory until commit.
 * - Optional optimistic lock via guardKey/expectedRaw (detects stale cross-tab state).
 * - Verifies every written/removed key via readback; rolls back 100% on any failure.
 */
export function runStorageTransaction(raw,fn,{guardKey=null,expectedRaw=undefined,onStorageError=null}={}){
 if(!usable(raw))return {ok:false,code:'no-storage',written:[]};
 const staged=new Map();
 const tx={
  getItem(key){
   if(staged.has(key)){const v=staged.get(key);return v===ABSENT?null:v;}
   try{return raw.getItem(key)??null;}catch{return null;}
  },
  setItem(key,value){staged.set(key,String(value));},
  removeItem(key){staged.set(key,ABSENT);},
  getJson(key){
   const s=tx.getItem(key);
   if(s===null)return null;
   try{return JSON.parse(s);}catch{return null;}
  },
  setJson(key,obj){tx.setItem(key,JSON.stringify(obj));},
  keysStartingWith(prefix){
   const set=new Set(listPrefixedKeys(raw,prefix));
   for(const [k,v] of staged){
    if(!k.startsWith(prefix))continue;
    if(v===ABSENT)set.delete(k);else set.add(k);
   }
   return [...set];
  },
 };

 let resultValue;
 try{
  resultValue=fn(tx);
  if(resultValue===false)return {ok:false,code:'aborted',written:[]};
 }catch(error){
  return {ok:false,code:'exception',error,written:[]};
 }

 if(staged.size===0)return {ok:true,code:'noop',written:[],value:resultValue};

 if(guardKey!==null){
  let currentGuard=null;
  try{currentGuard=raw.getItem(guardKey)??null;}catch(error){return {ok:false,code:'storage',error,written:[]};}
  if(currentGuard!==expectedRaw)return {ok:false,code:'conflict',written:[]};
 }

 const before=new Map();
 try{
  for(const key of staged.keys()){
   const prev=raw.getItem(key);
   before.set(key,prev===null||prev===undefined?ABSENT:prev);
  }
 }catch(error){
  return {ok:false,code:'storage',error,written:[]};
 }

 const touched=[];
 const rollback=()=>{
  for(let i=touched.length-1;i>=0;i--){
   const key=touched[i];
   const prev=before.get(key);
   try{
    if(prev===ABSENT)raw.removeItem(key);
    else raw.setItem(key,prev);
   }catch{/* best-effort rollback */}
  }
 };

 try{
  for(const [key,next] of staged){
   touched.push(key);
   if(next===ABSENT)raw.removeItem(key);
   else raw.setItem(key,next);
  }
  // Readback verification for every mutated key before reporting success.
  for(const [key,next] of staged){
   const actual=raw.getItem(key);
   if(next===ABSENT){
    if(actual!==null&&actual!==undefined)throw Object.assign(new Error('remove verify failed'),{code:'verify'});
   }else if(actual!==next){
    throw Object.assign(new Error('write verify failed'),{code:'verify'});
   }
  }
  return {ok:true,code:'committed',written:[...staged.keys()],value:resultValue};
 }catch(error){
  rollback();
  if(isQuota(error)){
   onStorageError?.('quota',error);
   return {ok:false,code:'quota',error,written:[]};
  }
  return {ok:false,code:error?.code==='verify'?'verify':'storage',error,written:[]};
 }
}

function readVerifiedSlotBackup(raw,edition,slot){
 if(!usable(raw)||!validSlot(slot))return null;
 let str=null;
 try{str=raw.getItem(slotBackupKey(edition,slot));}catch{return null;}
 if(!str)return null;
 try{
  const parsed=JSON.parse(str);
  if(!plain(parsed)||parsed.format!==SLOT_BACKUP_FORMAT||parsed.version!==SLOT_BACKUP_VERSION)return null;
  if(parsed.edition!==edition||parsed.slot!==slot)return null;
  if(!plain(parsed.meta)||parsed.meta.used!==true)return null;
  const data=cleanStringRecord(parsed.data);
  if(!data)return null;
  const body=canonical({format:parsed.format,version:parsed.version,edition:parsed.edition,slot:parsed.slot,savedAt:parsed.savedAt,meta:parsed.meta,data});
  if(parsed.cyrb53!==cyrb53(body))return null;
  return {savedAt:parsed.savedAt,cyrb53:parsed.cyrb53,meta:parsed.meta,data};
 }catch{return null;}
}

export function createSaveStore({raw,edition,now=()=>Date.now(),onStorageError=null}){
 const prefix=editionPrefix(edition);
 const indexKey=prefix+INDEX_KEY;
 const lastKey=prefix+LAST_KEY;
 const prefPrefix=prefix+'pref:';
 const lastBackupHash=new Map();

 function transact(fn,options={}){
  return runStorageTransaction(raw,fn,{onStorageError,...options});
 }

 function auditSlot(slot){
  if(!usable(raw)||!validSlot(slot))return {slot,used:false,ok:false,corruptKeys:[],hasValidBackup:false,backupSavedAt:0};
  const meta=readSlotIndex(raw,edition)[slot-1];
  const sp=slotPrefix(edition,slot);
  const corruptKeys=[];
  for(const rel of JSON_AUDIT_KEYS){
   let val=null;
   try{val=raw.getItem(sp+rel);}catch{corruptKeys.push(rel);continue;}
   if(val===null||val===undefined)continue;
   try{
    const parsed=JSON.parse(val);
    if(parsed===null||typeof parsed!=='object')corruptKeys.push(rel);
   }catch{corruptKeys.push(rel);}
  }
  const backup=readVerifiedSlotBackup(raw,edition,slot);
  return {
   slot,
   used:meta.used===true,
   ok:corruptKeys.length===0,
   corruptKeys,
   hasValidBackup:!!backup,
   backupSavedAt:backup?.savedAt??0,
  };
 }

 function captureSlotBackup(slot){
  if(!usable(raw)||!validSlot(slot))return {ok:false,code:'invalid-slot'};
  const audit=auditSlot(slot);
  if(!audit.used)return {ok:false,code:'empty-slot'};
  // Never overwrite a valid backup with a corrupted live snapshot.
  if(!audit.ok)return {ok:false,code:'corrupt-source',corruptKeys:audit.corruptKeys};
  const meta=readSlotIndex(raw,edition)[slot-1];
  const data=collectPrefixed(raw,slotPrefix(edition,slot));
  const contentHash=cyrb53(canonical({meta,data}));
  if(lastBackupHash.get(slot)===contentHash&&readVerifiedSlotBackup(raw,edition,slot)){
   return {ok:true,skipped:true,cyrb53:contentHash};
  }
  const savedAt=meta.savedAt||now();
  const bodyObj={format:SLOT_BACKUP_FORMAT,version:SLOT_BACKUP_VERSION,edition,slot,savedAt,meta,data};
  const checksum=cyrb53(canonical(bodyObj));
  const envelope={...bodyObj,cyrb53:checksum};
  const res=transact(tx=>{tx.setJson(slotBackupKey(edition,slot),envelope);});
  if(res.ok)lastBackupHash.set(slot,contentHash);
  return res.ok?{ok:true,skipped:false,cyrb53:checksum}:{ok:false,code:res.code};
 }

 function clearSlotBackup(slot){
  if(!validSlot(slot))return false;
  lastBackupHash.delete(slot);
  if(!usable(raw))return false;
  const res=transact(tx=>{tx.removeItem(slotBackupKey(edition,slot));});
  return res.ok;
 }

 /**
  * Explicitly restores a slot from its verified checksum backup.
  * Preserves the broken live snapshot under preservedKey before overwriting (AGENTS.md safe recovery rule).
  */
 function recoverSlotFromBackup(slot,{preserveCorrupt=true}={}){
  if(!usable(raw)||!validSlot(slot))return {ok:false,code:'invalid-slot'};
  const backup=readVerifiedSlotBackup(raw,edition,slot);
  if(!backup)return {ok:false,code:'no-backup'};
  const sp=slotPrefix(edition,slot);
  const currentData=collectPrefixed(raw,sp);
  const res=transact(tx=>{
   if(preserveCorrupt&&Object.keys(currentData).length>0){
    tx.setJson(slotPreservedKey(edition,slot),{preservedAt:now(),slot,data:currentData});
   }
   for(const full of tx.keysStartingWith(sp))tx.removeItem(full);
   for(const [rel,val] of Object.entries(backup.data))tx.setItem(sp+rel,val);
   let idx={};
   try{
    const parsed=JSON.parse(tx.getItem(indexKey)??'{}');
    if(plain(parsed))idx=parsed;
   }catch{idx={};}
   idx[slot]={...backup.meta,slot,used:true};
   tx.setJson(indexKey,idx);
  });
  return res.ok?{ok:true,slot,restoredAt:backup.savedAt}:{ok:false,code:res.code};
 }

 async function exportProfileBundle({subtle=defaultSubtle()}={}){
  if(!usable(raw))return null;
  const index=readSlotIndex(raw,edition);
  const slots={};
  let latestSavedAt=0;
  for(const meta of index){
   if(!meta.used)continue;
   const data=collectPrefixed(raw,slotPrefix(edition,meta.slot));
   slots[String(meta.slot)]={meta,data};
   if((meta.savedAt??0)>latestSavedAt)latestSavedAt=meta.savedAt;
  }
  const preferences=collectPrefixed(raw,prefPrefix);
  const language=raw.getItem(LANG_KEY)??null;
  const lastSlotRaw=raw.getItem(lastKey);
  const lastSlot=validSlot(Number(lastSlotRaw))?Number(lastSlotRaw):null;
  const createdAt=new Date(now()).toISOString();
  const payload={slots,preferences,language,lastSlot,latestSavedAt};
  const header={format:PROFILE_BUNDLE_FORMAT,formatVersion:PROFILE_BUNDLE_VERSION,edition,createdAt,payload};
  const body=canonical(header);
  const hash=cyrb53(body);
  const sha=await sha256Hex(body,subtle);
  const integrity=sha?{sha256:sha,cyrb53:hash}:{cyrb53:hash};
  const envelope={...header,integrity};
  return {
   envelope,
   text:JSON.stringify(envelope,null,2),
   cyrb53:hash,
   sha256:sha,
   latestSavedAt,
   slotCount:Object.keys(slots).length,
  };
 }

 async function inspectProfileBundle(text,{expectedEdition=edition,subtle=defaultSubtle()}={}){
  const fail=code=>({ok:false,code});
  if(typeof text!=='string'||!text.trim())return fail('not-bundle');
  if(utf8Bytes(text).byteLength>MAX_BUNDLE_BYTES)return fail('too-large');
  if(nestingDepth(text)>48)return fail('damaged');
  let file;
  try{file=JSON.parse(text);}catch{return fail('not-bundle');}
  if(!plain(file)||file.format!==PROFILE_BUNDLE_FORMAT)return fail('not-bundle');
  if(!Number.isInteger(file.formatVersion))return fail('damaged');
  if(file.formatVersion>PROFILE_BUNDLE_VERSION)return fail('newer');
  if(file.formatVersion<PROFILE_BUNDLE_VERSION)return fail('older');
  if(typeof file.edition!=='string'||file.edition!==expectedEdition)return fail('other-edition');
  if(!plain(file.payload)||!plain(file.integrity)||typeof file.integrity.cyrb53!=='string')return fail('damaged');
  const header={format:file.format,formatVersion:file.formatVersion,edition:file.edition,createdAt:file.createdAt,payload:file.payload};
  const body=canonical(header);
  if(cyrb53(body)!==file.integrity.cyrb53)return fail('damaged');
  let check='cyrb53';
  if(typeof file.integrity.sha256==='string'){
   const sha=await sha256Hex(body,subtle);
   if(sha){
    if(sha!==file.integrity.sha256)return fail('damaged');
    check='sha256';
   }
  }
  const {slots,preferences,language,lastSlot,latestSavedAt}=file.payload;
  if(!plain(slots))return fail('damaged');
  const cleanSlots={};
  for(const [slotKey,entry] of Object.entries(slots)){
   const slotNum=Number(slotKey);
   if(!validSlot(slotNum)||String(slotNum)!==slotKey||!plain(entry)||!plain(entry.meta)||entry.meta.used!==true)return fail('damaged');
   const data=cleanStringRecord(entry.data);
   if(!data)return fail('damaged');
   cleanSlots[slotKey]={meta:{...entry.meta,slot:slotNum,used:true},data};
  }
  const cleanPrefs=cleanStringRecord(preferences??{});
  if(!cleanPrefs)return fail('damaged');
  if(language!==null&&language!==undefined&&(typeof language!=='string'||language.length>12))return fail('damaged');
  if(lastSlot!==null&&lastSlot!==undefined&&!validSlot(lastSlot))return fail('damaged');
  return {
   ok:true,
   check,
   edition:file.edition,
   createdAt:file.createdAt,
   cyrb53:file.integrity.cyrb53,
   latestSavedAt:Number.isFinite(latestSavedAt)?latestSavedAt:0,
   payload:{slots:cleanSlots,preferences:cleanPrefs,language:language??null,lastSlot:lastSlot??null,latestSavedAt:Number.isFinite(latestSavedAt)?latestSavedAt:0},
  };
 }

 function importProfileBundle({inspected,includePreferences=true}){
  if(!usable(raw))return {ok:false,code:'no-storage'};
  if(!inspected?.ok||inspected.edition!==edition)return {ok:false,code:'not-bundle'};
  const {slots,preferences,language,lastSlot}=inspected.payload;
  const res=transact(tx=>{
   const nextIndex={};
   for(let s=1;s<=SLOT_COUNT;s++){
    const sp=slotPrefix(edition,s);
    for(const full of tx.keysStartingWith(sp))tx.removeItem(full);
    tx.removeItem(slotBackupKey(edition,s));
    const entry=slots[String(s)];
    if(entry){
     for(const [rel,val] of Object.entries(entry.data))tx.setItem(sp+rel,val);
     nextIndex[s]={...entry.meta,slot:s,used:true};
    }
   }
   tx.setJson(indexKey,nextIndex);
   if(validSlot(lastSlot))tx.setItem(lastKey,String(lastSlot));
   else tx.removeItem(lastKey);
   if(includePreferences){
    for(const full of tx.keysStartingWith(prefPrefix))tx.removeItem(full);
    for(const [rel,val] of Object.entries(preferences))tx.setItem(prefPrefix+rel,val);
    if(language)tx.setItem(LANG_KEY,language);
   }
  });
  if(res.ok)lastBackupHash.clear();
  return res.ok?{ok:true,slotsRestored:Object.keys(slots).map(Number)}:{ok:false,code:res.code};
 }

 return {
  edition,
  transact,
  auditSlot,
  captureSlotBackup,
  clearSlotBackup,
  recoverSlotFromBackup,
  hasValidBackup:slot=>!!readVerifiedSlotBackup(raw,edition,slot),
  exportProfileBundle,
  inspectProfileBundle,
  importProfileBundle,
 };
}

/**
 * In-memory CloudSyncAdapter reference implementation (for tests and local staging).
 * Real platform adapters (Steam Cloud, Google Play Games, Web REST) implement the exact same 3 methods:
 *   { id: string, read(edition): Promise<string|null>, write(edition, text): Promise<boolean>, remove?(edition): Promise<boolean> }
 */
export function createMemoryCloudAdapter(id='memory-cloud'){
 const blobs=new Map();
 return {
  id,
  async read(edition){return blobs.has(edition)?blobs.get(edition):null;},
  async write(edition,text){blobs.set(edition,String(text));return true;},
  async remove(edition){blobs.delete(edition);return true;},
  snapshot:()=>Object.fromEntries(blobs),
 };
}

function slotRank(entry){
 if(!entry?.meta?.used)return -1;
 return (entry.meta.savedAt??0)*1e6+(entry.meta.playSeconds??0);
}

/**
 * Merge two validated profile bundle payloads per slot (keeping the newer/further record per slot).
 */
export function mergeProfilePayloads(localPayload,remotePayload){
 const mergedSlots={};
 let latestSavedAt=0;
 for(let s=1;s<=SLOT_COUNT;s++){
  const k=String(s);
  const a=localPayload?.slots?.[k]??null;
  const b=remotePayload?.slots?.[k]??null;
  const pick=slotRank(b)>slotRank(a)?b:a;
  if(pick){
   mergedSlots[k]=pick;
   if((pick.meta.savedAt??0)>latestSavedAt)latestSavedAt=pick.meta.savedAt;
  }
 }
 const remoteNewer=(remotePayload?.latestSavedAt??0)>(localPayload?.latestSavedAt??0);
 const prefsSource=remoteNewer?remotePayload:localPayload;
 return {
  slots:mergedSlots,
  preferences:{...(prefsSource?.preferences??{})},
  language:prefsSource?.language??localPayload?.language??remotePayload?.language??null,
  lastSlot:prefsSource?.lastSlot??localPayload?.lastSlot??remotePayload?.lastSlot??null,
  latestSavedAt,
 };
}

export function createCloudSyncManager({store,adapter,subtle=defaultSubtle()}){
 if(!store||!adapter||typeof adapter.read!=='function'||typeof adapter.write!=='function'){
  throw new TypeError('CloudSyncManager requires a SaveStore and a CloudSyncAdapter {read, write}');
 }
 async function push(){
  const bundle=await store.exportProfileBundle({subtle});
  if(!bundle)return {ok:false,code:'no-storage'};
  const written=await adapter.write(store.edition,bundle.text);
  return written?{ok:true,cyrb53:bundle.cyrb53,latestSavedAt:bundle.latestSavedAt,slotCount:bundle.slotCount}:{ok:false,code:'adapter-write'};
 }
 async function pull(){
  const localBundle=await store.exportProfileBundle({subtle});
  if(!localBundle)return {ok:false,code:'no-storage'};
  const remoteText=await adapter.read(store.edition);
  if(remoteText===null||remoteText===undefined){
   return {ok:true,status:'remote-empty',local:localBundle,remote:null};
  }
  const remote=await store.inspectProfileBundle(remoteText,{expectedEdition:store.edition,subtle});
  if(!remote.ok)return {ok:false,status:'invalid',code:remote.code,local:localBundle,remote:null};
  if(remote.cyrb53===localBundle.cyrb53){
   return {ok:true,status:'up-to-date',local:localBundle,remote};
  }
  const localEmpty=localBundle.slotCount===0;
  const remoteEmpty=Object.keys(remote.payload.slots).length===0;
  if(localEmpty&&!remoteEmpty)return {ok:true,status:'remote-newer',local:localBundle,remote};
  if(!localEmpty&&remoteEmpty)return {ok:true,status:'local-newer',local:localBundle,remote};
  if(remote.latestSavedAt>localBundle.latestSavedAt){
   // Check if local has any slot strictly newer than remote -> true conflict!
   let localHasNewerSlot=false;
   for(let s=1;s<=SLOT_COUNT;s++){
    const k=String(s);
    if(slotRank(localBundle.envelope.payload.slots[k])>slotRank(remote.payload.slots[k])){localHasNewerSlot=true;break;}
   }
   return {ok:true,status:localHasNewerSlot?'conflict':'remote-newer',local:localBundle,remote};
  }
  if(localBundle.latestSavedAt>remote.latestSavedAt){
   let remoteHasNewerSlot=false;
   for(let s=1;s<=SLOT_COUNT;s++){
    const k=String(s);
    if(slotRank(remote.payload.slots[k])>slotRank(localBundle.envelope.payload.slots[k])){remoteHasNewerSlot=true;break;}
   }
   return {ok:true,status:remoteHasNewerSlot?'conflict':'local-newer',local:localBundle,remote};
  }
  return {ok:true,status:'conflict',local:localBundle,remote};
 }
 async function sync({strategy='slot-merge',includePreferences=true}={}){
  const check=await pull();
  if(!check.ok)return check;
  if(check.status==='up-to-date')return {ok:true,action:'noop',status:'up-to-date'};
  if(check.status==='remote-empty'||check.status==='local-newer'){
   const pushed=await push();
   return pushed.ok?{ok:true,action:'pushed',status:check.status,cyrb53:pushed.cyrb53}:pushed;
  }
  if(check.status==='remote-newer'||strategy==='remote'){
   const applied=store.importProfileBundle({inspected:check.remote,includePreferences});
   return applied.ok?{ok:true,action:'pulled',status:check.status,slotsRestored:applied.slotsRestored}:applied;
  }
  if(strategy==='local'){
   const pushed=await push();
   return pushed.ok?{ok:true,action:'pushed-local',status:'conflict',cyrb53:pushed.cyrb53}:pushed;
  }
  if(strategy==='newer'){
   if(check.remote.latestSavedAt>=check.local.latestSavedAt){
    const applied=store.importProfileBundle({inspected:check.remote,includePreferences});
    return applied.ok?{ok:true,action:'pulled-newer',status:'conflict',slotsRestored:applied.slotsRestored}:applied;
   }
   const pushed=await push();
   return pushed.ok?{ok:true,action:'pushed-newer',status:'conflict',cyrb53:pushed.cyrb53}:pushed;
  }
  // Default 'slot-merge': combine freshest record per slot, commit atomically locally, then push merged bundle.
  const mergedPayload=mergeProfilePayloads(check.local.envelope.payload,check.remote.payload);
  const syntheticInspected={ok:true,edition:store.edition,payload:mergedPayload};
  const applied=store.importProfileBundle({inspected:syntheticInspected,includePreferences});
  if(!applied.ok)return applied;
  const pushed=await push();
  return pushed.ok?{ok:true,action:'merged',status:'conflict',slotsRestored:applied.slotsRestored,cyrb53:pushed.cyrb53}:pushed;
 }
 return {adapterId:adapter.id,push,pull,sync};
}
