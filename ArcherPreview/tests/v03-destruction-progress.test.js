import test from 'node:test';
import assert from 'node:assert/strict';
import {DESTRUCTIBLES} from '../src/v03/data/destructibles.js';
import {createDestructionProgress,validDestructionRecord} from '../src/v03/destruction-progress.js';
import {createSaveSession,slotPrefix} from '../src/v03/save-slots.js';
import {canonical,cyrb53,exportSlot,inspectFile,restoreInto} from '../src/v03/save-transfer.js';

const edition='moonforest-0.3';
const first=DESTRUCTIBLES[0],second=DESTRUCTIBLES[1];
function memory(){
 const data=new Map();
 return {
  reads:0,writes:0,get length(){return data.size;},
  key:index=>Array.from(data.keys())[index]??null,
  getItem(key){this.reads++;return data.get(key)??null;},
  setItem(key,value){this.writes++;data.set(key,String(value));},
  removeItem:key=>data.delete(key),
 };
}

test('only full destruction of designated placements is stored, once per object',()=>{
 const local=memory(),save=createSaveSession({local,edition});
 const progress=createDestructionProgress(save.journey);
 assert.equal(progress.has(first.mapId,first.id),false);
 const reads=local.reads;
 for(let n=0;n<120;n++)assert.equal(progress.has(first.mapId,first.id),false);
 assert.equal(local.reads,reads,'frame queries remain in memory');
 assert.equal(local.writes,0);
 assert.equal(progress.destroy('unregistered',first.id),false);
 assert.equal(progress.destroy(first.mapId,'unregistered'),false);
 for(const {mapId,id} of DESTRUCTIBLES){
  assert.equal(progress.destroy(mapId,id),true);
  assert.equal(progress.destroy(mapId,id),false);
 }
 assert.equal(local.writes,DESTRUCTIBLES.length);
 assert.equal(local.length,DESTRUCTIBLES.length);
 for(let i=0;i<local.length;i++)assert.equal(local.getItem(local.key(i)),'1');
});

test('a restart of the stage keeps completed placements; slot changes and a new game forget previous state',()=>{
 const local=memory(),save=createSaveSession({local,edition});
 const progress=createDestructionProgress(save.journey);
 save.commit();
 progress.destroy(first.mapId,first.id);
 const reentered=createDestructionProgress(save.journey);
 assert.equal(reentered.has(first.mapId,first.id),true);
 assert.equal(reentered.has(second.mapId,second.id),false);
 assert.equal(save.restartIn(2),true);
 save.commit();
 assert.equal(progress.has(first.mapId,first.id),false);
 progress.destroy(second.mapId,second.id);
 assert.equal(save.bindTo(1),true);
 assert.equal(progress.has(first.mapId,first.id),true);
 assert.equal(progress.has(second.mapId,second.id),false);
 assert.equal(save.restartIn(1),true);
 assert.equal(progress.has(first.mapId,first.id),false);
 assert.equal(save.bindTo(2),true);
 assert.equal(progress.has(second.mapId,second.id),true);
 assert.equal(save.wipe(2),true);
 assert.equal(progress.has(second.mapId,second.id),false);
});

test('old and new save files restore their own scenery alongside existing journey data',async()=>{
 const raw=memory(),save=createSaveSession({local:raw,edition});
 save.commit();
 save.journey.setItem('v03-story-v1','{"quest":6}');
 const backup=()=>exportSlot({raw,edition,slot:1});
 const old=await backup();
 const progress=createDestructionProgress(save.journey);
 progress.destroy(first.mapId,first.id);
 const newer=await backup();
 for(const [slot,file,broken] of [[2,old,false],[3,newer,true]]){
  const inspected=await inspectFile(file.text,{edition});
  assert.equal(inspected.ok,true);
  assert.deepEqual(restoreInto({raw,edition,slot,inspected}),{ok:true,slot});
  const storage=save.inspectSlot(slot);
  assert.equal(createDestructionProgress(storage).has(first.mapId,first.id),broken);
  assert.equal(storage.getItem('v03-story-v1'),'{"quest":6}');
 }
});

test('independent completions cannot overwrite each other and stray values are never exported',async()=>{
 const raw=memory(),save=createSaveSession({local:raw,edition});
 save.commit();
 const left=createDestructionProgress(save.journey),right=createDestructionProgress(save.journey);
 right.has(second.mapId,second.id);
 left.destroy(first.mapId,first.id);
 right.destroy(second.mapId,second.id);
 const fresh=createDestructionProgress(save.journey);
 assert.equal(fresh.has(first.mapId,first.id),true);
 assert.equal(fresh.has(second.mapId,second.id),true);
 const unknown='v03-destroyed-v1:unknown:anything',invalid='v03-destroyed-v1:'+first.mapId+':'+first.id;
 raw.setItem(slotPrefix(edition,1)+unknown,'1');
 raw.setItem(slotPrefix(edition,1)+invalid,'0.5');
 assert.equal(validDestructionRecord(unknown,'1'),false);
 assert.equal(validDestructionRecord(invalid,'0.5'),false);
 const inspected=await inspectFile((await exportSlot({raw,edition,slot:1})).text,{edition});
 assert.equal(inspected.ok,true);
 assert.equal(Object.hasOwn(inspected.payload.data,unknown),false);
 assert.equal(Object.hasOwn(inspected.payload.data,invalid),false);
 assert.equal(createDestructionProgress(save.journey).has(first.mapId,first.id),false);
 const {integrity,...body}=JSON.parse((await exportSlot({raw,edition,slot:1,subtle:null})).text);
 for(const [key,value] of [[unknown,'1'],[invalid,'0.5']]){
  body.payload.data[key]=value;
  integrity.cyrb53=cyrb53(canonical(body));
  assert.deepEqual(await inspectFile(JSON.stringify({...body,integrity}),{edition,subtle:null}),{ok:false,code:'damaged'});
  delete body.payload.data[key];
 }
});

test('restore clears both destruction formats across maps only in the active slot',()=>{
 const local=memory(),save=createSaveSession({local,edition});
 const p=createDestructionProgress(save.journey);
 save.commit();p.destroy(first.mapId,first.id);
 p.placed.destroy('village','home-15');
 p.placed.destroy('monster-forest','forest-bush-112');
 save.journey.setItem('v03-quest','done');
 save.restartIn(2);save.commit();p.placed.destroy('village','home-15');
 save.bindTo(1);
 const afterRestart=createDestructionProgress(save.journey);
 afterRestart.restoreAll();afterRestart.restoreAll();
 assert.equal(afterRestart.has(first.mapId,first.id),false);
 assert.equal(afterRestart.placed.has('village','home-15'),false);
 assert.equal(afterRestart.placed.has('monster-forest','forest-bush-112'),false);
 assert.equal(save.journey.getItem('v03-quest'),'done');
 save.bindTo(2);
 assert.ok(afterRestart.placed.has('village','home-15'));
});
