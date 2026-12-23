// 2026-12-10: Single-transaction SaveStore (R4) unit & integration tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
 createSaveStore,
 runStorageTransaction,
 createCloudSyncManager,
 createMemoryCloudAdapter,
 mergeProfilePayloads,
 slotBackupKey,
 slotPreservedKey,
 PROFILE_BUNDLE_FORMAT,
} from '../src/v03/save-store.js';
import {
 createSaveSession,
 slotStorage,
 editionStorage,
 writeSlotMeta,
 readSlotIndex,
} from '../src/v03/save-slots.js';
import {GOLD_LEDGER_KEY,GOLD_STORAGE_KEY} from '../src/gold-loot.js';
import {LANG_KEY} from '../src/v03/i18n.js';

const edition='moonforest-0.4';

function memoryStorage(initial={}){
 const map=new Map(Object.entries(initial).map(([k,v])=>[k,String(v)]));
 return {
  get length(){return map.size;},
  key:i=>Array.from(map.keys())[i]??null,
  getItem:k=>map.has(k)?map.get(k):null,
  setItem:(k,v)=>{map.set(k,String(v));},
  removeItem:k=>{map.delete(k);},
  snapshot:()=>Object.fromEntries(map),
  map,
 };
}

function quotaStorage(base,extraChars){
 const total=()=>{let n=0;for(const [k,v] of base.map)n+=k.length+v.length;return n;};
 const cap=total()+extraChars;
 return {
  get length(){return base.length;},
  key:i=>base.key(i),
  getItem:k=>base.getItem(k),
  removeItem:k=>base.removeItem(k),
  setItem(k,v){
   v=String(v);
   const prev=base.map.has(k)?k.length+base.map.get(k).length:0;
   if(total()-prev+k.length+v.length>cap){
    const err=new Error('quota exceeded');err.name='QuotaExceededError';throw err;
   }
   base.setItem(k,v);
  },
 };
}

function seedSlot(raw,slot,{gold=120,title='마을의 부탁',savedAt=1765000000000,playSeconds=300,chapter=1}={}){
 writeSlotMeta(raw,edition,slot,{chapter,title,titleKey:'M01',place:'몬트하임 마을',placeKey:'warrior-v3',character:'warrior-v3',level:3,playSeconds,savedAt,createdAt:savedAt-1000});
 const s=slotStorage(raw,edition,slot);
 s.setItem(GOLD_LEDGER_KEY,JSON.stringify({version:1,balance:gold,credits:{'v03-quest-M01':50},town:{version:1,bag:{'field-sword':1,'field-shield':1,potion:5}}}));
 s.setItem(GOLD_STORAGE_KEY,String(gold));
 s.setItem('v03-story-v1',JSON.stringify({v:2,id:'M01',quest:1,step:1,count:0,done:['M00']}));
}

test('runStorageTransaction commits atomically, verifies readback, detects conflicts, and rolls back 100% on quota or error',()=>{
 const raw=memoryStorage({a:'1',b:'2',keep:'ok'});
 const ok=runStorageTransaction(raw,tx=>{
  assert.equal(tx.getItem('a'),'1');
  tx.setItem('a','10');
  tx.setItem('c','30');
  tx.removeItem('b');
  assert.equal(tx.getItem('a'),'10');
  assert.equal(tx.getItem('b'),null);
 });
 assert.equal(ok.ok,true);
 assert.deepEqual(raw.snapshot(),{a:'10',c:'30',keep:'ok'});

 // Conflict guard rejects stale cross-tab writes without mutating storage
 const beforeConflict=raw.snapshot();
 const conflict=runStorageTransaction(raw,tx=>{tx.setItem('a','99');},{guardKey:'a',expectedRaw:'stale'});
 assert.equal(conflict.ok,false);
 assert.equal(conflict.code,'conflict');
 assert.deepEqual(raw.snapshot(),beforeConflict);

 // QuotaExceededError halfway through multi-key write rolls back every prior write
 const quotaErrors=[];
 const limited=quotaStorage(raw,12);
 const beforeQuota=raw.snapshot();
 const qRes=runStorageTransaction(limited,tx=>{
  tx.setItem('x','1234');
  tx.setItem('y','01234567890123456789');
 },{onStorageError:(kind,err)=>quotaErrors.push(kind)});
 assert.equal(qRes.ok,false);
 assert.equal(qRes.code,'quota');
 assert.deepEqual(quotaErrors,['quota']);
 assert.deepEqual(raw.snapshot(),beforeQuota,'partial writes rolled back completely');

 // Readback mismatch rolls back completely
 const flaky={...raw,get length(){return raw.length;},key:i=>raw.key(i),getItem:k=>k==='bad'&&raw.map.has('bad')?'corrupted':raw.getItem(k),setItem:(k,v)=>raw.setItem(k,v),removeItem:k=>raw.removeItem(k)};
 const beforeVerify=raw.snapshot();
 const vRes=runStorageTransaction(flaky,tx=>{tx.setItem('a','11');tx.setItem('bad','good');});
 assert.equal(vRes.ok,false);
 assert.equal(vRes.code,'verify');
 assert.deepEqual(raw.snapshot(),beforeVerify,'failed readback rolled back');
});

test('SaveStore slot backup skips identical snapshots, refuses corrupt overwrite, and explicitly recovers while preserving broken source',()=>{
 const raw=memoryStorage();
 seedSlot(raw,1,{gold:250,savedAt:1765001000000});
 const store=createSaveStore({raw,edition,now:()=>1765002000000});

 const first=store.captureSlotBackup(1);
 assert.equal(first.ok,true);
 assert.equal(first.skipped,false);
 assert.equal(store.hasValidBackup(1),true);

 // Identical state skips redundant write
 const second=store.captureSlotBackup(1);
 assert.equal(second.ok,true);
 assert.equal(second.skipped,true);

 // Corrupt live gold ledger
 const ledgerFull=`${edition}:slot1:${GOLD_LEDGER_KEY}`;
 raw.setItem(ledgerFull,'{broken-json');
 const audit=store.auditSlot(1);
 assert.equal(audit.ok,false);
 assert.deepEqual(audit.corruptKeys,[GOLD_LEDGER_KEY]);
 assert.equal(audit.hasValidBackup,true);

 // Refuses to overwrite valid backup with corrupt live data
 const refused=store.captureSlotBackup(1);
 assert.equal(refused.ok,false);
 assert.equal(refused.code,'corrupt-source');

 // Explicit recovery restores slot atomically AND preserves broken data
 const recovered=store.recoverSlotFromBackup(1,{preserveCorrupt:true});
 assert.equal(recovered.ok,true);
 assert.equal(store.auditSlot(1).ok,true);
 assert.equal(JSON.parse(raw.getItem(ledgerFull)).balance,250);
 const preserved=JSON.parse(raw.getItem(slotPreservedKey(edition,1)));
 assert.equal(preserved.data[GOLD_LEDGER_KEY],'{broken-json');

 // The story of chapter 2 has a key of its own (0.4): a broken one must not replace the good copy either.
 const spring=`${edition}:slot1:v04-story-chapter-2`;
 raw.setItem(spring,'{"v":2,"id":"E25","quest":4,"step":1}');assert.equal(store.captureSlotBackup(1).ok,true);
 raw.setItem(spring,'{"v":2,"id":"E2');
 assert.deepEqual(store.auditSlot(1).corruptKeys,['v04-story-chapter-2']);
 assert.equal(store.captureSlotBackup(1).code,'corrupt-source');
 assert.equal(store.recoverSlotFromBackup(1).ok,true);assert.equal(JSON.parse(raw.getItem(spring)).id,'E25');

 // Clearing backup removes backup key
 assert.equal(store.clearSlotBackup(1),true);
 assert.equal(raw.getItem(slotBackupKey(edition,1)),null);
});

test('whole-profile single-file bundle exports all slots + preferences + language, rejects tampering, and imports atomically',async()=>{
 const src=memoryStorage();
 seedSlot(src,1,{gold:300,savedAt:1765001000000});
 seedSlot(src,2,{gold:900,title:'마녀의 동굴',savedAt:1765005000000,chapter:2});
 editionStorage(src,null,edition).setItem('moonforest-frame-rate-v2','60');
 src.setItem(LANG_KEY,'en');
 src.setItem(`${edition}:last-slot:v1`,'2');
 src.setItem('unrelated-other-app','keep-me');

 const storeA=createSaveStore({raw:src,edition,now:()=>1765006000000});
 const exported=await storeA.exportProfileBundle();
 assert.ok(exported);
 assert.equal(exported.envelope.format,PROFILE_BUNDLE_FORMAT);
 assert.equal(exported.slotCount,2);

 // Reject tampered text
 const tampered=exported.text.replace('900','999');
 const bad=await storeA.inspectProfileBundle(tampered);
 assert.equal(bad.ok,false);
 assert.equal(bad.code,'damaged');

 // Import into fresh device storage
 const dst=memoryStorage({'unrelated-dst':'stay'});
 const storeB=createSaveStore({raw:dst,edition});
 const inspected=await storeB.inspectProfileBundle(exported.text);
 assert.equal(inspected.ok,true);
 assert.equal(inspected.check,'sha256');
 const imported=storeB.importProfileBundle({inspected});
 assert.equal(imported.ok,true);
 assert.deepEqual(imported.slotsRestored,[1,2]);
 assert.equal(dst.getItem(LANG_KEY),'en');
 assert.equal(editionStorage(dst,null,edition).getItem('moonforest-frame-rate-v2'),'60');
 assert.equal(dst.getItem('unrelated-dst'),'stay','unrelated keys untouched');
 assert.equal(JSON.parse(slotStorage(dst,edition,2).getItem(GOLD_LEDGER_KEY)).balance,900);

 // Quota failure during import rolls back 100%
 const dstFail=memoryStorage({existing:'untouched'});
 const beforeFail=dstFail.snapshot();
 const storeFail=createSaveStore({raw:quotaStorage(dstFail,60),edition});
 const failRes=storeFail.importProfileBundle({inspected});
 assert.equal(failRes.ok,false);
 assert.equal(failRes.code,'quota');
 assert.deepEqual(dstFail.snapshot(),beforeFail);
});

test('CloudSyncManager handles push, pull, up-to-date, and per-slot conflict merge across devices',async()=>{
 const adapter=createMemoryCloudAdapter('steam-cloud-mock');
 const pcRaw=memoryStorage();
 const phoneRaw=memoryStorage();

 // PC progresses Slot 1 further; Phone progresses Slot 2 further (true cross-device divergence!)
 seedSlot(pcRaw,1,{gold:500,savedAt:1765010000000,playSeconds:1200});
 seedSlot(pcRaw,2,{gold:50,savedAt:1765001000000,playSeconds:100});
 seedSlot(phoneRaw,1,{gold:100,savedAt:1765002000000,playSeconds:200});
 seedSlot(phoneRaw,2,{gold:880,savedAt:1765020000000,playSeconds:2400});

 const pcStore=createSaveStore({raw:pcRaw,edition,now:()=>1765010000000});
 const phoneStore=createSaveStore({raw:phoneRaw,edition,now:()=>1765020000000});
 const pcSync=createCloudSyncManager({store:pcStore,adapter});
 const phoneSync=createCloudSyncManager({store:phoneStore,adapter});

 // 1. PC pushes to empty cloud
 const firstSync=await pcSync.sync();
 assert.equal(firstSync.ok,true);
 assert.equal(firstSync.action,'pushed');

 // 2. PC checks again -> up-to-date
 const secondCheck=await pcSync.pull();
 assert.equal(secondCheck.status,'up-to-date');

 // 3. Phone pulls -> detects true per-slot conflict (PC newer on Slot 1, Phone newer on Slot 2)
 const phoneCheck=await phoneSync.pull();
 assert.equal(phoneCheck.status,'conflict');

 // 4. Phone resolves with default slot-merge: keeps PC Slot 1 (500G) + Phone Slot 2 (880G) and pushes merged!
 const merged=await phoneSync.sync({strategy:'slot-merge'});
 assert.equal(merged.ok,true);
 assert.equal(merged.action,'merged');
 assert.equal(JSON.parse(slotStorage(phoneRaw,edition,1).getItem(GOLD_LEDGER_KEY)).balance,500,'kept PC slot 1');
 assert.equal(JSON.parse(slotStorage(phoneRaw,edition,2).getItem(GOLD_LEDGER_KEY)).balance,880,'kept Phone slot 2');

 // 5. PC syncs -> pulls merged cloud cleanly and receives Phone Slot 2 (880G)
 const pcPull=await pcSync.sync();
 assert.equal(pcPull.ok,true);
 assert.equal(pcPull.action,'pulled');
 assert.equal(JSON.parse(slotStorage(pcRaw,edition,1).getItem(GOLD_LEDGER_KEY)).balance,500);
 assert.equal(JSON.parse(slotStorage(pcRaw,edition,2).getItem(GOLD_LEDGER_KEY)).balance,880);

 // 6. Direct mergeProfilePayloads tie-breaker prefers greater playSeconds on equal savedAt
 const m=mergeProfilePayloads(
  {slots:{1:{meta:{slot:1,used:true,savedAt:100,playSeconds:30},data:{k:'a'}}},latestSavedAt:100},
  {slots:{1:{meta:{slot:1,used:true,savedAt:100,playSeconds:90},data:{k:'b'}}},latestSavedAt:100},
 );
 assert.equal(m.slots['1'].data.k,'b');
});

test('createSaveSession integrates cleanly with SaveStore safe-boundary backups without breaking existing slot contracts',()=>{
 const local=memoryStorage();
 const session=createSaveSession({local,session:memoryStorage(),edition,now:()=>1765030000000});
 assert.equal(session.slot,1);
 session.commit({chapter:1,title:'테스트',place:'몬트하임 마을'});
 session.journey.setItem(GOLD_LEDGER_KEY,JSON.stringify({version:1,balance:77,credits:{}}));
 const store=createSaveStore({raw:session.local,edition});
 assert.equal(store.captureSlotBackup(1).ok,true);
 assert.equal(readSlotIndex(local,edition)[0].used,true);
});
