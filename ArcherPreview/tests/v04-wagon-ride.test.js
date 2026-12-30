// The wagon a told scene drives (story.js carriage, party/stage-director.js `ride`), on the story's own wagon, horse and
// driver (boxes): how it rolls, which wagon stands on the road, what happens when it never comes, and the way
// E32/sleepless → E32/road → E33/rika with something in between at every point of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshBuilder} from '@babylonjs/core';
import {createQuestLog} from '../src/v03/quests.js';
import {LEGACY_STEPS} from '../src/v03/quest-migration.js';
import {questKey} from '../src/v03/chapter-progress.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {createChapter2,memory,play,useFrameClock} from './helpers/chapter2-fixture.js';
import {boxModels,standIn} from './helpers/wagon-road.js';

const quiet=t=>{const real=console.warn;console.warn=(...a)=>{if(!/unavailable|skipped|wagon|horse/i.test(String(a[0])))real(...a);};t.after(()=>{console.warn=real;});};
const WAGONS=['v03-opening-wagon','v04-spring-wagon','v04-rika-wagon'];
function road(t,options={}){
 const records=new Map(),g=createChapter2({ownWagon:true,records,member:id=>{const {place:_p,roam:_r,talk:_t,dispose:_d,position:_o,settled:_s,...more}=standIn(null,null,{id});return {...more,hold(name){this.holding=name;},overlay(fn){this.over=fn;}};},...options});
 for(const id of WAGONS)records.set(id,{meshes:[MeshBuilder.CreateBox(id,{},g.scene)]});
 g.placed=()=>WAGONS.filter(id=>records.get(id).meshes[0].isVisible);
 g.body=()=>g.scene.getTransformNodeByName('v03-story-wagon');
 g.horse=()=>{const mesh=g.scene.meshes.find(row=>row.name==='imported horse');return mesh?.parent??mesh??null;};
 return g;
}
const start=(t,options,models)=>{quiet(t);boxModels(t,models);const restore=useFrameClock(),g=road(t,options);t.after(()=>{g.dispose();restore();});return g;};
const flat=v=>({x:v.x,z:v.z}),gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// c2-road begins on the hill road without a wagon (a winter and the spring that comes of it, party/plays/act4b-road.js); it comes in the set `watch`, and the driver's words after it: since 2026-12-30 the picture stands before the
// line (its cue `before`, dialogue.js), for on a slow machine he had said them into the dark.
const WATCH=g=>g.content.DIALOGUES[g.step.scene].findIndex(line=>line.cue?.before?.set==='watch');
const toWagon=async g=>{assert.ok(await g.until(()=>g.story.dialogueOpen));const from=g.key()==='E32/road'?WATCH(g):0;for(let i=0;i<from;i++){g.click('.v03-dialogue-next');await g.frames(12);}return from;};
const PROPS=new Map(elenaJournal('ko').PROPS.map(prop=>[prop.id,prop]));

for(const [at,id] of [['E21/wagon','v04-spring-wagon'],['E32/road','v04-rika-wagon']])test(`${at}: the wagon rolls toward its place, never back within a shot nor faster than it says, and all that rides on it comes along`,async t=>{
 const g=start(t,{at}),prop=PROPS.get(id),dir={x:Math.sin(prop.yaw),z:Math.cos(prop.yaw)};
 const from=at==='E32/road'?await toWagon(g):0;
 assert.ok(await g.until(()=>g.director.active&&g.wagon.on));assert.equal(g.wagon.on,true);
 let last=null,moved=0,shots=new Set();const dt=1/30;
 const look=()=>{
  if(!g.director.active)return;const at=g.wagon.at,cam=g.director.inspect().cam;shots.add(cam);
  // What it says and where the wagon, the horse and the driver are, is one place.
  g.body().computeWorldMatrix(true);g.horse().computeWorldMatrix(true);
  assert.ok(gap(flat(g.body().getAbsolutePosition()),at)<.01,'the wagon');assert.ok(Math.abs(gap(flat(g.horse().getAbsolutePosition()),at)-3.55)<.01,'the horse in its shafts');
  const driver=g.wagon.driver;assert.ok(gap(driver,at)<2,'the driver on his bench');assert.equal(driver.visual.holding,'Sit_Ride');assert.equal(typeof driver.visual.over,'function','the reins in his hands');
  assert.ok(Math.abs((prop.x-at.x)*dir.x+(prop.z-at.z)*dir.z-at.along)<1e-6,'on the line of the road');
  if(last&&last.cam===cam){const step=last.along-at.along;assert.ok(step>=-1e-9,`${cam}: back by ${-step}`);assert.ok(step<=.85*dt+1e-6,`${cam}: ${step/dt} m/s`);moved+=Math.max(0,step);}
  last={cam,along:at.along};
 };
 const frame=g.frame;g.frame=function(...a){frame.apply(this,a);look();};
 // A slow reader: twenty seconds a line. It never gets there by itself.
 const lines=g.content.DIALOGUES[g.step.scene];await g.until(()=>g.story.dialogueOpen);let halted=false;
 for(let i=from;i<lines.length&&g.director.active&&!lines[i].cue?.black;i++){
  halted||=!!lines[i].cue?.halt;await g.frames(600);
  if(halted)assert.ok(g.wagon.at.along<.03,'told to stop it comes to rest on its place: '+g.wagon.at.along);else assert.ok(g.wagon.at.along>=1.4-1e-9,'still on its way');
  if(id==='v04-spring-wagon'){const e=g.director.person('e');assert.ok(gap(e,g.wagon.at)<1.45&&e.pose==='bench','she sits on the bench');}
  g.click('.v03-dialogue-next');
 }
 assert.ok(moved>10,'it rolled '+moved);assert.equal(halted,id==='v04-spring-wagon');
 g.frame=frame;while(g.story.dialogueOpen){await g.frames(3);g.click('.v03-dialogue-next');}
 assert.ok(await g.until(()=>g.key()!==at,300));await g.until(()=>!g.wagon.on,120);
 // Over: it stands on its place, he is himself again.
 assert.equal(g.wagon.on,false);
 if(at==='E21/wagon'){await g.frames(30);g.body().computeWorldMatrix(true);assert.ok(gap(flat(g.body().getAbsolutePosition()),prop)<.01);assert.equal(g.wagon.driver.visual.holding,null);assert.equal(g.wagon.driver.visual.over,null);assert.equal(g.director.active,false);assert.equal(g.director.covered,false);assert.equal(g.api.input.suspended,false);}
});

test('one wagon on the road: the story’s own instead of the placed one, and no other chapter’s beside it',async t=>{
 const g=start(t,{at:'E21/wagon'});
 // Before its model is there the placed one stands in for it.
 g.frame();assert.deepEqual(g.placed(),['v04-spring-wagon']);
 await g.until(()=>g.director.active);assert.deepEqual(g.placed(),[]);assert.ok(g.body());
 assert.ok(await play(g));await g.frames(60);assert.equal(g.key(),'E21/horse');assert.deepEqual(g.placed(),[]);
 // The title gives the map back as it was; on again it is hidden again.
 g.title();assert.deepEqual(g.placed(),WAGONS);g.resume();await g.until(()=>g.placed().length===0,200);assert.deepEqual(g.placed(),[]);
});
test('between the two springs no wagon stands there; a year later it is Rika’s',async t=>{
 const g=start(t,{at:'E25/herbs'});await g.frames(60);assert.equal(g.key(),'E25/herbs');assert.deepEqual(g.placed(),[],'it has driven on');assert.equal(g.wagon.ready,false);
 const h=road(t,{at:'E32/road'});try{await h.until(()=>h.director.active);assert.equal(h.wagon.on,false,'not in the winter before it');await toWagon(h);await h.until(()=>h.wagon.on);assert.deepEqual(h.placed(),[]);assert.equal(h.wagon.on,true);h.body().computeWorldMatrix(true);assert.ok(gap(h.wagon.at,PROPS.get('v04-rika-wagon'))<=17.9);}finally{h.dispose();}
});

for(const model of ['wagon','horse'])for(const at of ['E21/wagon'])test(`${at}: the ${model} never loads: told in the plain window after a while, and the story goes on in the light`,async t=>{
 const g=start(t,{at},{fail:kind=>kind===model}),lines=g.content.DIALOGUES[g.step.scene];let waited=0;
 while(!g.story.dialogueOpen&&waited<30*20){await g.frames(1);waited++;}
 assert.ok(g.story.dialogueOpen,'the words come');assert.ok(waited<=30*16,`after ${waited/30} s`);assert.equal(g.director.active,false);await g.frames(20);assert.equal(g.director.covered,false,'not in the dark');
 const text=()=>g.document.querySelector('.v03-dialogue-text').textContent;assert.equal(text(),lines[0].text);
 assert.ok(await play(g),'and it can be finished');assert.equal(g.wagon.on,false);assert.deepEqual(g.errors,[]);
 assert.ok(await play(g),'so can the next step');
});

// The road through the winter needs no wagon: it is told in its pictures, and only the words of the driver come in the plain window, in the light.
for(const model of ['wagon','horse'])test(`E32/road: the ${model} never loads: the winter and the spring are seen, the driver’s words come in the plain window after a while, and the story goes on in the light`,async t=>{
 const g=start(t,{at:'E32/road'},{fail:kind=>kind===model}),lines=g.content.DIALOGUES[g.step.scene],text=()=>g.document.querySelector('.v03-dialogue-text').textContent;
 const from=await toWagon(g);assert.ok(from>=3);let waited=0;while((g.director.active||g.director.covered||text()!==lines[from].text)&&waited<30*20){if(text()===lines[from].text)assert.equal(g.director.covered,false,'he does not speak in the dark');await g.frames(1);waited++;}
 assert.ok(waited<=30*12,`in the light after ${waited/30} s`);assert.equal(g.story.dialogueOpen,true);assert.equal(text(),lines[from].text,'the words wait for whoever reads them');
 assert.ok(await play(g),'and it can be finished');assert.equal(g.wagon.on,false);assert.deepEqual(g.errors,[]);assert.ok(await play(g),'so can the next step');
});
// Where in the scene something else comes in between.
const POINTS={
 dark:g=>g.until(()=>g.director.covered,200),
 picture:async g=>{await g.until(()=>g.director.active);await g.frames(40);},
 'first line':async g=>{await g.until(()=>g.story.dialogueOpen);await g.frames(10);},
 'later line':async g=>{await g.until(()=>g.story.dialogueOpen);for(let i=0;i<4;i++){g.click('.v03-dialogue-next');await g.frames(20);}},
};
// On the hill road there is more: while the snow goes, while the wagon is on its way into the picture, while the wolves run.
const ROAD_POINTS={...POINTS,
 thaw:async g=>{await g.until(()=>g.story.dialogueOpen);const lines=g.content.DIALOGUES[g.step.scene],n=lines.findIndex(line=>line.cue?.act==='spring');for(let i=0;i<n;i++){g.click('.v03-dialogue-next');await g.frames(12);}await g.frames(20);assert.equal(g.director.season,'bloom');},
 wagon:async g=>{await toWagon(g);await g.frames(3);},'the wagon rolls':async g=>{await toWagon(g);await g.until(()=>g.wagon.on);await g.frames(20);},
 wolves:async g=>{await g.until(()=>g.story.dialogueOpen);const n=g.content.DIALOGUES[g.step.scene].length;for(let i=1;i<n;i++){g.click('.v03-dialogue-next');await g.frames(20);}await g.frames(40);},
};
for(const at of ['E21/wagon','E32/road'])test(`${at}: to the title at any moment of the ride and on again: it is told from its beginning, and it ends`,async t=>{
 quiet(t);boxModels(t);const restore=useFrameClock();t.after(restore);
 const winter=at==='E32/road';for(const [point,go] of Object.entries(winter?ROAD_POINTS:POINTS)){
  const g=road(t,{at});await go(g);g.title();assert.equal(g.director.season,null,point+': the land has its own season back');
  assert.equal(g.wagon.on,false,point);assert.equal(g.director.active,false,point);assert.deepEqual(g.placed(),WAGONS,point);await g.frames(20);assert.equal(g.story.dialogueOpen,false,point+': nothing goes on behind the title');assert.equal(g.director.covered,false,point);
  g.resume();assert.equal(g.key(),at);assert.ok(await g.until(()=>g.story.dialogueOpen),point);assert.equal(g.director.set,winter?'hillRoad':'ride',point);assert.equal(g.wagon.on,!winter);if(winter)assert.equal(g.director.season,'winter',point);else assert.ok(g.wagon.at.along>8,'from its beginning');
  assert.ok(await play(g),point);assert.deepEqual(g.errors,[]);g.dispose();
 }
});
test('E32/sleepless → E32/road → E33/rika: from the cave to the plains and back, with the title in between at every step of the way',async t=>{
 quiet(t);boxModels(t);const restore=useFrameClock();t.after(restore);
 const straight=road(t,{at:'E32/sleepless'}),maps=[];
 for(const key of ['E32/sleepless','E32/road','E33/rika']){assert.equal(straight.key(),key);assert.ok(await play(straight),key);maps.push(straight.state.mapId);}
 assert.deepEqual(maps,['witch-cave','great-plains','witch-cave']);assert.equal(straight.key(),'E33/duel');await straight.frames(60);assert.equal(straight.director.active,false);assert.equal(straight.director.covered,false);straight.dispose();
 for(const [key,next] of [['E32/sleepless','E32/road'],['E32/road','E33/rika'],['E33/rika','E33/duel']])for(const [point,go] of Object.entries({...POINTS,'as it ends':async g=>{await play(g);},'on the way':async g=>{await play(g);await g.until(()=>g.step.map===g.state.mapId,200);}})){
  const g=road(t,{at:key}),what=key+', '+point;await go(g);g.title();await g.frames(30);assert.equal(g.director.covered,false,what);
  g.resume();const at=g.key();assert.ok(at===key||at===next,what+': '+at);
  for(let i=0;i<3&&g.step.type==='scene';i++){const now=g.key();assert.ok(await play(g),what+': '+now+' has no way forward');}
  assert.equal(g.key(),'E33/duel',what);assert.deepEqual(g.errors,[],what);g.dispose();
 }
});
test('the trip to the plains, or back to the cave, that could not begin is asked for again',async t=>{
 quiet(t);boxModels(t);const restore=useFrameClock();t.after(restore);
 for(const at of ['E32/sleepless','E32/road']){
  const g=road(t,{at}),travel=g.api.travel;assert.ok(await play(g));let refused=0;g.api.travel=async map=>refused++<2?false:travel(map);
  await g.until(()=>g.step.map===g.state.mapId,1500);assert.equal(refused,3,at);assert.ok(await play(g),at);g.dispose();
 }
});

// ----- records written before 2026-12-23 09:15, when E32 had four steps (as in commit f52386cb) -----
const BEFORE={E21:'wagon horse thanks village',E22:'arrive herbalist alarm gate wound tend meet cover bell',E23:'excuse valtan',E24:'night swap after hold count',E25:'fever ride herbs rain back wake',E26:'plan raid captain back',E27:'soup moon ring wish',E28:'forest camp vial home',E29:'walk ask promise',E30:'water bell stand dart numb run reach close1 close2 close3 farewell silence rage',E31:'door woods cave',E32:'lab dark halian sleepless',E33:'rika duel fall',E34:'table room relief hand'};
// Between the first bout and her fall there is more since 2026-12-24 (fear, turn, witch): a record at the fall hears it from there on.
// E34 (red team, the same day): she says it there more than once before he stirs.
const MOVED={'E33/fall':'fear','E34/hand':'vain'};
test('a record from before the road was told stands on the same step; a finished one stays finished',()=>{
 const quests=elenaJournal('ko').QUESTS,read=row=>{const storage=memory();storage.setItem(questKey(2),JSON.stringify(row));const log=createQuestLog({quests,storage,key:questKey(2)});log.load();return log;};
 Object.entries(BEFORE).forEach(([id,steps],quest)=>steps.split(' ').forEach((step,index)=>{const log=read({v:2,id,quest,step:index,count:0,done:[]});assert.equal(log.quest()?.id,id);assert.equal(log.step()?.id,MOVED[id+'/'+step]??step,`${id} ${index}`);}));
 // The cursor is quest by name, step by number: only what is added at a quest's end leaves the older records where they were.
 // E23 has steps in between since 2026-12-26, E21 and E22 since 2026-12-28: there an older record's number is read in its own order (quest-migration.js LEGACY_STEPS, the loop above).
 for(const [id,steps] of Object.entries(BEFORE))if(!LEGACY_STEPS[id])assert.deepEqual(quests.find(quest=>quest.id===id).steps.map(step=>step.id).slice(0,steps.split(' ').length),steps.split(' ').map(step=>MOVED[id+'/'+step]??step),id+' keeps its order');
 assert.equal(read({v:2,id:'#end',quest:Object.keys(BEFORE).length,step:0,count:0,done:[]}).finished,true);
 // Whoever had just gone from E32 to E33 is not sent back for the road.
 assert.equal(read({v:2,id:'E33',quest:12,step:0,count:0,done:[]}).step().id,'rika');
 // The first draft of the chapter (22 December, ten quests with other steps): somewhere valid, or from the beginning.
 for(const quest of quests)for(let step=0;step<16;step++){const log=read({v:2,id:quest.id,quest:3,step,count:9,done:['x']});assert.ok(log.step());assert.equal(log.quest().id,step<quest.steps.length?quest.id:'E21');}
});
test('such a record at E32/sleepless, E33/rika or later goes on to the end',async t=>{
 quiet(t);boxModels(t);const restore=useFrameClock();t.after(restore);
 for(const at of ['E32/sleepless','E33/rika','E34/hand']){
  const g=road(t,{at});for(let i=0;i<20&&g.step;i++)assert.ok(await play(g),g.key());assert.equal(g.story.log.finished,true,at);await g.frames(40);assert.equal(g.api.input.suspended,false);g.dispose();
 }
});
