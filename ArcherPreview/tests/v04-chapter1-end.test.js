// 0.4 (user 2026-12-22): after the Witch of Grief, Rika comes home, meets the village, writes the letter; then the
// title stands with its chapters. Chapter 1 can be walked into again, and a new game may begin in chapter 2. Played
// through the real boot with the page and the player of v03-playthrough.test.js, also from a page that was reloaded
// straight into the game.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createSaveSession} from '../src/v03/save-slots.js';
import {questKey} from '../src/v03/chapter-progress.js';
import {chapterWords} from '../src/v03/chapter-select.js';
import {QUESTS} from '../src/v03/data/chapter1.js';
globalThis.playthroughLibrary=true;
const {harness,createPlayer,playChapterOne,seedSlot,stepMap,settle,E}=await import('./v03-playthrough.test.js');

const index=id=>QUESTS.findIndex(quest=>quest.id===id);
const at=(id,step=0,count=0)=>({v:2,id,quest:index(id),step,count,done:[]});
const words=chapterWords('ko');
// The page as a reload leaves it: the record is asked for by the address, the title is never shown first.
function reloaded(seeded,slot=1){createSaveSession({local:seeded.local,session:seeded.session,edition:E,now:()=>60}).request(slot,'load');return seeded;}
// What the player is left with: is the pad held while nothing is on screen (the short dark before the letter is: it runs in real time), and does the camera get its own limits back.
function watchControls(h){
 const seen={held:0,longest:0,calls:0},frame=h.update,limits={low:h.camera.lowerRadiusLimit,high:h.camera.upperRadiusLimit};let held=null;
 h.api.input.setSuspended=value=>{held=value===true;seen.calls++;};
 h.update=dt=>{frame(dt);const story=h.shell.story,free=h.shell.screen==='play'&&!story.dialogueOpen&&!story.sceneActive&&!story.cutActive&&!h.shell.director?.covered;seen.held=free&&held?seen.held+1:0;seen.longest=Math.max(seen.longest,seen.held);};
 seen.limits=()=>({low:h.camera.lowerRadiusLimit,high:h.camera.upperRadiusLimit});seen.first=limits;return seen;
}
const stuck=notes=>notes.filter(note=>note.kind==='막힘'||note.text.startsWith('빛무리'));

test('from the witch to the letter: a page reloaded into any step of the ending comes home, writes, and stands at its chapters',{timeout:240000},async()=>{
 const steps=['M08','M14','M09','M13'].flatMap(id=>QUESTS[index(id)].steps.map((_,step)=>[id,step]));
 for(const [id,step] of steps){
  const name=id+'/'+QUESTS[index(id)].steps[step].id,h=harness(reloaded(seedSlot({cursor:at(id,step),map:stepMap(QUESTS[index(id)],step)}))),notes=[],p=createPlayer(h,{notes}),pad=watchControls(h);
  try{
   h.finishSplash();await h.reveal();await settle(40);p.frames(3);p.hiddenTitle=true;
   assert.equal(h.shell.screen,'play',name+' opens in the game');if(h.shell.story.dialogueOpen)await p.finish();
   await playChapterOne(h,p,{errands:false,start:'here'});
   assert.deepEqual(stuck(notes),[],name);assert.equal(p.log().finished,true,name);
   assert.equal(p.lines.some(line=>line.at.startsWith('M13/')),true,name+': the letter is read');
   assert.ok(pad.longest<=2,name+': the pad is held '+pad.longest+' frames with nothing open');assert.deepEqual(pad.limits(),pad.first,name+': camera limits');
  }finally{h.shell.dispose?.();}
 }
});
const press=async(h,selector,times=12)=>{const button=h.document.querySelector(selector);assert.ok(button,selector+' is there');assert.equal(button.disabled,false,selector+' can be pressed');h.click(selector);await settle(times);return button;};
const panel=async(h,slot=1)=>{await press(h,'[data-action="load"]');await press(h,`.v03-slot[data-slot="${slot}"]`);};
const detail=(h,id)=>h.document.querySelector(`[data-chapter="${id}"] .v03-slot-detail`).textContent;
const toTitle=async h=>{assert.equal(await h.shell.returnToTitle(),true);await settle();};
const told={v:2,id:'#end',quest:QUESTS.length,step:0,count:0,done:[]};

test('a told chapter 1 is walked into again, played again from the wagon and left half way: its end and its purse stay',{timeout:120000},async()=>{
 const seeded=seedSlot({cursor:told,map:'village'}),h=harness(seeded),notes=[],p=createPlayer(h,{notes}),pad=watchControls(h);
 try{
  h.finishSplash();await h.reveal();await panel(h);assert.equal(detail(h,1),words.complete);
  await press(h,'[data-chapter="1"]',40);p.frames(30);assert.equal(h.shell.screen,'play');assert.equal(p.log().finished,true);assert.equal(await p.talk('innkeeper'),true);const purse=h.wallet.balance;
  await toTitle(h);await panel(h);await press(h,'[data-replay="1"]',40);p.frames(1400);
  assert.equal(h.shell.screen,'play');assert.equal(p.log().quest().id,'M00');assert.equal(h.shell.story.sceneActive,false,'the opening ends');
  // The page is closed there and opened again on the same record.
  h.shell.dispose();
  const again=harness(reloaded(seeded)),q=createPlayer(again,{notes});
  try{
   again.finishSplash();await again.reveal();await settle(40);q.frames(60);
   assert.equal(again.shell.screen,'play');assert.equal(q.log().quest().id,'M00','the second telling goes on where it was');
   assert.equal(JSON.parse(again.save.journey.getItem(questKey(1))).id,'#end','the first one stays told');assert.equal(again.wallet.balance,purse);
   await toTitle(again);await again.reveal();await panel(again);await press(again,'[data-exit-replay="1"]',40);q.frames(10);assert.equal(q.log().finished,true,'and can be left');
  }finally{again.shell.dispose?.();}
  assert.deepEqual(stuck(notes),[]);assert.ok(pad.longest<=2);
 }finally{h.shell.dispose?.();}
});

test('a new game may begin in chapter 2 with nothing played: her chapter opens, and chapter 1 can still be begun in the same record',{timeout:120000},async()=>{
 const seeded={local:seedSlot({cursor:at('M03'),map:'great-plains',credits:{old:900}}).local,session:seedSlot({cursor:told}).session},h=harness(seeded),notes=[],p=createPlayer(h,{notes});
 try{
  h.finishSplash();await h.reveal();await press(h,'[data-action="new"]');await press(h,'.v03-slot[data-slot="2"]');
  assert.deepEqual([detail(h,1),detail(h,2)],[words.newSlot,words.after[2]],'open, and it says which comes first');assert.equal(h.document.querySelector('.v03-chapter-news'),null,'a choice, not a reward');assert.equal(h.document.querySelector('[data-replay]'),null);
  await press(h,'[data-chapter="2"]',40);p.frames(30);
  assert.equal(h.shell.screen,'play');assert.equal(h.save.slot,2);assert.equal(h.save.meta().chapter,2);assert.equal(h.shell.story.log.quest().id,'E21');
  assert.equal(h.save.journey.getItem(questKey(1)),null,'chapter 1 is not told by it');assert.equal(h.save.inspectSlot(1).getItem(questKey(1)).includes('M03'),true,'the other record stays');
  h.shell.story.chapterEvent({type:'noop',id:'-'});
  // The ride goes up behind a fade of its own (real time here) before the first line is said.
  for(let i=0;i<200&&!h.shell.story.dialogueOpen;i++){p.frames(3);await new Promise(resolve=>setTimeout(resolve,20));}
  assert.equal(h.shell.story.dialogueOpen,true,'the first line comes');await p.finish();
  const spring=h.save.journey.getItem(questKey(2));assert.equal(JSON.parse(spring).id,'E21');
  // A reload goes on in it.
  h.shell.dispose();const again=harness(reloaded(seeded,2)),q=createPlayer(again,{notes}),pad=watchControls(again);
  try{
   again.finishSplash();await again.reveal();await settle(40);q.frames(10);assert.equal(again.shell.screen,'play');assert.equal(again.save.journey.getItem(questKey(2)),spring);assert.equal(again.shell.story.log.step().id,'horse');
   // Chapter 1 for the first time: the dream, the wagon and the wolf, not an empty road.
   await toTitle(again);await again.reveal();await panel(again,2);assert.deepEqual([detail(again,1),detail(again,2)],[words.newSlot,words.resume]);
   again.summons.length=0;await press(again,'[data-chapter="1"]',60);q.frames(1400);
   assert.equal(again.shell.screen,'play');assert.equal(q.log().quest().id,'M00');assert.ok(again.summons.some(row=>row.startsWith('gray-wolf')),'the wolf of the opening: '+again.summons);assert.equal(again.save.meta().chapter,1);
   assert.equal(JSON.parse(again.save.journey.getItem('v03-chapters-v1')).replay,false,'told for the first time, with its rewards');
   // Both chapters keep their own place from here.
   await toTitle(again);await panel(again,2);assert.deepEqual([detail(again,1),detail(again,2)],[words.resume,words.resume]);
   await press(again,'[data-chapter="2"]',40);q.frames(10);assert.equal(again.shell.story.log.step().id,'horse');
   await toTitle(again);await panel(again,2);await press(again,'[data-chapter="1"]',40);q.frames(10);assert.equal(q.log().quest().id,'M00');
   // Told to its end, chapter 1 opens the chapters again and announces nothing that is already begun.
   await toTitle(again);again.save.journey.setItem(questKey(1),JSON.stringify(at('M13')));await panel(again,2);await press(again,'[data-chapter="1"]',40);
   await playChapterOne(again,q,{errands:false,start:'here'});
   assert.equal(q.log().finished,true);assert.ok(pad.longest<=2,String(pad.longest));
   await toTitle(again);await panel(again,2);assert.equal(again.document.querySelector('.v03-chapter-news'),null);assert.deepEqual([detail(again,1),detail(again,2)],[words.complete,words.resume]);
  }finally{again.shell.dispose?.();}
  assert.deepEqual(stuck(notes),[]);
 }finally{h.shell.dispose?.();}
});

test('a new game that begins in chapter 1 still earns chapter 2: locked in its record until the letter',async()=>{
 const seeded=seedSlot({cursor:told}),h=harness(seeded),p=createPlayer(h,{notes:[]});
 try{
  h.finishSplash();await h.reveal();await press(h,'[data-action="new"]');await press(h,'.v03-slot[data-slot="3"]');await press(h,'[data-chapter="1"]',40);p.frames(1400);
  assert.equal(h.shell.screen,'play');await toTitle(h);await panel(h,3);assert.equal(detail(h,2),words.locked);assert.equal(h.document.querySelector('[data-chapter="2"]').disabled,true);
 }finally{h.shell.dispose?.();}
});

test('the light leads home from every map, and to the gate from inside the village',async()=>{
 const missing=[];
 for(const [id,step] of [['M14',0],['M14',1],['M09',0],['M09',1],['M13',0]])for(const map of ['witch-cave','monster-forest','great-plains','village']){
  const h=harness(reloaded(seedSlot({cursor:at(id,step),map}))),p=createPlayer(h,{notes:[]});
  try{
   h.finishSplash();await h.reveal();await settle(40);Object.assign(h.player.position,map==='village'?{x:-20,z:0}:{x:0,z:0});p.frames(30);
   if(!h.shell.inspect().story.guide&&!h.shell.story.dialogueOpen)missing.push(id+'/'+step+'@'+map);
  }finally{h.shell.dispose?.();}
 }
 assert.deepEqual(missing,[]);
});

test('to the title in the middle of a scene of the ending: nothing is told by it, the scene waits, the pad is free after it',{timeout:120000},async()=>{
 for(const [id,step,scene] of [['M14',0,true],['M14',1,false],['M09',1,false],['M13',0,true]]){
  const name=id+'/'+step,h=harness(seedSlot({cursor:at(id,step),map:'village'})),notes=[],p=createPlayer(h,{notes}),pad=watchControls(h),quest=QUESTS[index(id)].steps[step];
  try{
   h.finishSplash();await h.reveal();await panel(h);await press(h,'[data-chapter="1"]',40);p.frames(3);
   const open=async()=>{
    if(scene){if(quest.at)Object.assign(h.player.position,{x:quest.at.x,z:quest.at.z});for(let i=0;i<60&&!h.shell.story.dialogueOpen;i++){p.frames(10);await settle(2);if(h.shell.director?.covered)await new Promise(resolve=>setTimeout(resolve,25));}}
    else{const who=h.shell.story.castVisual(quest.targets[0]).position;Object.assign(h.player.position,{x:who.x,z:who.z});p.frames(2);h.click('.v03-prompt');await settle(2);}
    assert.equal(h.shell.story.dialogueOpen,true,name+' opens');
   };
   const before=h.save.journey.getItem(questKey(1)),purse=h.wallet.balance;
   for(const lines of [0,2]){
    await open();for(let i=0;i<lines;i++){h.click('.v03-dialogue-next');await settle(1);}
    await toTitle(h);assert.equal(h.shell.story.dialogueOpen,false);assert.equal(h.document.querySelector('.v03-chapter-end'),null);
    assert.equal(h.save.journey.getItem(questKey(1)),before,name+' is not told by leaving');assert.equal(h.wallet.balance,purse);
    await panel(h);await press(h,'[data-chapter="1"]',40);p.frames(3);assert.equal(h.shell.screen,'play');
   }
   await open();await p.finish();if(id==='M13')await settle(40);else p.frames(20);
   assert.notEqual(h.save.journey.getItem(questKey(1)),before,name+' is told once it is heard');
   assert.ok(pad.longest<=2,name+': '+pad.longest);assert.deepEqual(stuck(notes),[]);
  }finally{h.shell.dispose?.();}
 }
});

test('the wagon scene cut short by the title at any moment: camera, pad and wolf are as after the whole of it',{timeout:120000},async()=>{
 const seeded=seedSlot({cursor:told}),h=harness(seeded),notes=[],p=createPlayer(h,{notes}),pad=watchControls(h);
 try{
  h.finishSplash();await h.reveal();
  for(const seconds of [1,7,12,15,17,19,21]){
   await press(h,'[data-action="new"]');await press(h,'.v03-slot[data-slot="3"]');if(h.document.querySelector('.v03-panel-accept'))await press(h,'.v03-panel-accept');await press(h,'[data-chapter="1"]',40);
   for(let i=0;i<seconds*60;i++)h.update(1/60);
   assert.equal(h.shell.story.sceneActive,true,'still riding at '+seconds);assert.equal(h.document.querySelector('.v03-wake-veil'),null);
   await toTitle(h);assert.equal(h.shell.story.sceneActive,false);assert.deepEqual(pad.limits(),pad.first,'limits at '+seconds);
   h.summons.length=0;await panel(h,3);await press(h,'[data-chapter="1"]',40);p.frames(60);
   assert.equal(h.shell.screen,'play');assert.equal(p.log().quest().id,'M00');assert.equal(h.shell.story.sceneActive,false,'the ride is not told twice');
   assert.ok(h.summons.some(row=>row.startsWith('gray-wolf')),'a wolf to fight at '+seconds);assert.ok(pad.held<=2,'pad at '+seconds+': '+pad.held);
   await toTitle(h);
  }
 }finally{h.shell.dispose?.();}
});
