import test from 'node:test';
import assert from 'node:assert/strict';
import {VillageWorkBudget} from '../src/village-work-budget.js';

test('runtime setup yields to frames in bounded chunks without skipping, duplicating or reordering placements',async()=>{
 let time=0,frameWork=0;const chunks=[],placements=[];
 const work=new VillageWorkBudget(()=>true,()=>false,{now:()=>time,frame:async()=>{chunks.push(frameWork);frameWork=0;}});
 for(let i=0;i<120;i++){
  if(work.due())await work.yield();
  placements.push(i);time+=.8;frameWork+=.8;
 }
 assert.deepEqual(placements,Array.from({length:120},(_,i)=>i));
 assert.ok(chunks.length>=29);assert.ok(chunks.every(ms=>ms<=3.21),'one atomic item may finish past the 3ms budget');
});
test('startup incurs no frame waits, and disposal while waiting cancels remaining placement work',async()=>{
 let time=0,cancelled=false,active=false,release,placed=0;
 const work=new VillageWorkBudget(()=>active,()=>cancelled,{now:()=>time,frame:()=>new Promise(resolve=>{release=resolve;})});
 time=100;assert.equal(work.due(),false);active=true;assert.equal(work.due(),true);
 const pending=(async()=>{if(work.due())await work.yield();if(cancelled)return;placed++;})();
 assert.equal(placed,0);cancelled=true;release();await pending;assert.equal(placed,0);assert.equal(work.due(),false);
});
test('behind a loading cover chunks are longer and give way to a task, and the frame pace returns with the cover',async()=>{
 const {coverPreparation,COVERED_BUDGET_MS}=await import('../src/boss-preparation.js');
 let time=0;const work=new VillageWorkBudget(()=>true,()=>false,{now:()=>time});
 assert.equal(work.due(),false);time=3.5;assert.equal(work.due(),true,'3 ms chunks without a cover');
 const release=coverPreparation();
 try{
  assert.equal(work.due(),false);time=COVERED_BUDGET_MS+.1;assert.equal(work.due(),true);
  // No requestAnimationFrame exists here: a frame wait would throw.
  await work.yield();assert.equal(work.due(),false);
 }finally{release();}
 time+=3.5;assert.equal(work.due(),true);
 // A caller's own frame keeps its pace under a cover.
 let frames=0;const own=new VillageWorkBudget(()=>true,()=>false,{now:()=>time,frame:async()=>{frames++;}});const again=coverPreparation();
 try{own.due();time+=3.5;assert.equal(own.due(),true);await own.yield();assert.equal(frames,1);}finally{again();}
});
