// The cave awake (user, 2026-12-24): Vivian breaks the suppressor as she leaves, and from then on the cave is a dungeon (cave-depths.js, suppressor.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {DEPTH_ROOMS,DEPTH_WAYS,createCaveDepths,depthPlan,depthReward} from '../src/v03/cave-depths.js';
import {SUPPRESSORS,createSuppressor} from '../src/v03/suppressor.js';
import {createErrandLog} from '../src/v03/errands.js';
import {createWaveRaid} from '../src/v03/defense-waves.js';
import {CHAPTER_COMBAT} from '../src/v03/chapter-enemy-brain.js';
import {DIALOGUES,ERRANDS} from '../src/v03/data/chapter1.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {CAVE_ENTRY,CAVE_ROUTES,CAVE_BOSS,caveSurface} from '../src/cave-layout.js';
import {CAVE_NEW} from '../src/v03/cave-new/switch.js';
import {MAP_PORTALS} from '../src/map-route.js';

test('a level is another way through the cave each time, ends at the altar, and grows',()=>{
 const ways=new Set(),kinds=new Set(['zombie','ghoul-warrior','corrupted-wolf','corrupted-bear']);
 for(let level=1;level<=12;level++)for(let run=0;run<8;run++){
  const plan=depthPlan(level,run);assert.deepEqual(plan,depthPlan(level,run),'the same throw gives the same level');ways.add(plan.rooms.map(room=>room.id).join('>'));
  assert.equal(plan.rooms.at(-1).id,'altar');assert.ok(plan.rooms.at(-1).queue.includes('ghoul-warrior'));assert.ok(plan.rooms.length>=3);
  for(const room of plan.rooms){assert.ok(room.queue.length>=3&&room.queue.length<=10);for(const kind of room.queue)assert.ok(kinds.has(kind),kind);assert.ok(room.queue.filter(kind=>kind==='corrupted-bear').length<=2);if(level===1)assert.ok(room.queue.every((kind,i)=>kind==='zombie'||kind==='corrupted-wolf'||room.last&&i===room.queue.length-1));}
  if(level===1)assert.equal(plan.odd,null);
 }
 assert.equal(ways.size,DEPTH_WAYS.length);const plain=n=>1+.06*(n-1);assert.ok(depthPlan(9).hp>=plain(9)&&depthPlan(9).damage>depthPlan(1).damage);
 for(let n=1;n<9;n++){assert.ok(depthReward(n+1,true).gold>depthReward(n,true).gold);assert.ok(depthReward(n,true).gold>depthReward(n,false).gold);}
});
test('every room lies on the cave’s own paths; the suppressors stand off them, inside the map',()=>{
 const off=p=>{let best=Infinity;for(const way of CAVE_ROUTES)for(let i=1;i<way.length;i++){const [ax,az]=way[i-1],[bx,bz,,r]=way[i],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((p.x-ax)*dx+(p.z-az)*dz)/(dx*dx+dz*dz)));best=Math.min(best,Math.hypot(p.x-ax-dx*t,p.z-az-dz*t)-r);}return best;};
 for(const room of Object.values(DEPTH_ROOMS))assert.ok(CAVE_NEW?caveSurface(room.x,room.z).distance<-1.5:off(room)<3,JSON.stringify(room));// (the new cave has halls as well as paths: on their floor)
 const {great,small}=SUPPRESSORS;assert.ok(Math.hypot(great.x-CAVE_BOSS.x,great.z-CAVE_BOSS.z)<CAVE_BOSS.r-.8&&Math.hypot(great.x-CAVE_BOSS.x,great.z-CAVE_BOSS.z)>9);
 assert.ok(Math.hypot(small.x-CAVE_ENTRY.x,small.z-CAVE_ENTRY.z)>3.6&&Math.hypot(small.x-CAVE_ENTRY.x,small.z-CAVE_ENTRY.z)<7);
});

function world(t){
 const shelf=new Map(),storage={getItem:k=>shelf.get(k)??null,setItem:(k,v)=>shelf.set(k,String(v)),removeItem:k=>shelf.delete(k)},engine=new NullEngine(),scene=new Scene(engine),hero=new TransformNode('hero',scene),battle={encounters:[]},made=[];t.after(()=>{scene.dispose();engine.dispose();});
 let report=null;const factory={createChapterEnemyFactory({onDefeat}){report=onDefeat;return {async create(ask){await null;const {kind,id,x,z}=ask,profile={hp:100,...CHAPTER_COMBAT[kind]},encounter={active:true,kind,profile,world:{},brain:{hp:profile.hp,maxHp:profile.hp,engaged:false},actor:{position:new Vector3(x,0,z)},spawn:{x,z}};const handle={id,kind,encounter,ask,dispose(){handle.gone=true;}};battle.encounters.push(encounter);made.push(handle);return handle;},dispose(){}};}};
 const w={mapId:'witch-cave',scene,terrain:{heightAt:()=>0},navigation:{free:()=>true}},seen=[];let raid=null;w.chapterResidents={raid:()=>raid??=createWaveRaid({world:w,battle,getPlayer:()=>hero,onDefeat:event=>seen.push(event.family),loadEnemies:async()=>factory,loadBeasts:async()=>({createCorruptedBeastFactory:factory.createChapterEnemyFactory})})};
 const gold=[],given=[],flashes=[],toasts=[],api={world:w,creditGold:(source,n)=>{if(gold.some(row=>row[0]===source))return 0;gold.push([source,n]);return n;},grantItem:(id,n)=>{given.push([id,n]);return true;},addPotions:n=>n,playSound(){},toast:text=>toasts.push(text)};
 const errands=createErrandLog({errands:ERRANDS,storage}),results=[],depths=createCaveDepths({api,storage:()=>storage,hud:{flash:text=>flashes.push(text)},content:{ERRANDS},results:rows=>results.push(...rows)});depths.bind(errands,'test');
 const tick=async(n=30)=>{for(let i=0;i<n;i++){depths.update(1/10,{mapId:w.mapId,player:hero.position});raid?.update(1/10);await new Promise(resolve=>setImmediate(resolve));}};
 const at=p=>{hero.position.x=p.x;hero.position.z=p.z;},fell=()=>{for(const row of made)if(!row.dead&&row.encounter.brain.hp>0){row.dead=true;row.encounter.brain.hp=0;row.encounter.active=false;row.encounter.corpseGone=true;report({id:row.id,kind:row.kind,position:row.encounter.actor.position});}};
 return {api,battle,w,hero,errands,depths,results,gold,given,flashes,toasts,made,seen,tick,at,fell,storage,drop(){raid?.dispose();raid=null;}};
}
async function level(g){const {rooms}=depthPlan(g.depths.best+1,g.depths.inspect().runs);g.at(SUPPRESSORS.small);await g.tick(2);assert.equal(g.depths.near,true);assert.equal(g.depths.begin(),true);for(const room of rooms){g.at(room.at);for(let i=0;i<60&&g.depths.running&&g.depths.inspect().run?.rooms[g.depths.inspect().run.k]===room.id;i++){await g.tick(6);g.fell();}}}
test('the errand: nothing before it is taken; five levels, room after room, then a word to Valtan; and the cave goes on',async t=>{
 const g=world(t);g.at(SUPPRESSORS.small);await g.tick(2);assert.equal(g.depths.near,false);assert.equal(g.errands.accept('W02'),true);
 const shift=g.depths.inspect().runs;assert.equal(shift,0);
 for(let n=1;n<=5;n++){g.at(SUPPRESSORS.small);await g.tick(2);assert.match(g.depths.objective('W02'),new RegExp(String(n)));await level(g);if(n<5){await g.tick(1);assert.equal(g.depths.objective('W02'),'동굴 입구로 돌아가기','by the altar: the way back');}assert.equal(g.depths.running,false,'level '+n);assert.equal(g.depths.best,n);assert.equal(g.errands.count('W02'),n);}
 assert.equal(g.errands.waitingOn('foster-father')?.id,'W02');assert.equal(g.depths.guide().npc,'foster-father');assert.equal(g.errands.complete('W02','foster-father').errandDone,true);
 assert.deepEqual(g.gold.map(row=>row[1]),[1,2,3,4,5].map(n=>depthReward(n,true).gold));assert.ok(g.given.every(([id])=>id==='rune-shard'));assert.ok(!g.seen.includes('goblin'),'no goblins among the dead');
 await level(g);assert.equal(g.depths.best,6);assert.ok(g.made.some(row=>row.kind==='zombie'&&row.ask.emerge===true));
});
test('left or fallen in the middle: the level begins anew, and what was reached stays',async t=>{
 const g=world(t);g.errands.accept('W02');await level(g);g.at(SUPPRESSORS.small);await g.tick(2);g.depths.begin();g.at(depthPlan(2,1).rooms[0].at);await g.tick(8);assert.equal(g.depths.inspect().run.phase,'fight');
 assert.equal(g.depths.playerDown(),false,'the death screen comes as ever');
 g.api.battle=g.battle;g.battle.combat={hp:0,maxHp:250};let put=null;g.api.resetStage=at=>{put=at;};assert.equal(g.depths.onDeathRestart(),true);
 assert.equal(g.battle.combat.hp,250,'whole again');assert.ok(Math.hypot(put.x-SUPPRESSORS.small.x,put.z-SUPPRESSORS.small.z)<3,'at the stone by the mouth');assert.ok(Math.hypot(put.x-MAP_PORTALS['witch-cave'].x,put.z-MAP_PORTALS['witch-cave'].z)>4,'not in the door');assert.equal(g.depths.running,false);assert.equal(g.depths.best,1);
 g.at(SUPPRESSORS.small);await g.tick(2);g.depths.begin();g.w.mapId='village';await g.tick(1);assert.equal(g.depths.running,false);assert.equal(g.toasts.length,1);
 const again=createCaveDepths({api:{world:g.w},storage:()=>g.storage,hud:{},content:{ERRANDS}});again.bind(g.errands,'test');assert.equal(again.best,1);
});
test('the suppressor: whole until she breaks it, broken from then on, and none where the throne is',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});const asked=[],w={mapId:'witch-cave',scene,ground:{},terrain:{heightAt:()=>6}},rift=()=>({meshes:[],setPillar(){},dispose(){}});
 const one=createSuppressor({api:{world:w},rift,load:async(_,id)=>{asked.push(id);const node=new TransformNode(id,scene);return {rootNodes:[node],meshes:[],dispose(){node.dispose();}};}});const step=async(n,state={})=>{for(let i=0;i<n;i++){one.update(.1,{mapId:w.mapId,...state});await null;}};
 await step(3);assert.equal(one.state,'whole');assert.deepEqual(asked,['suppressor-whole']);let flashed=0;const heard=[];assert.equal(one.burst({flash:()=>flashed++,sound:cue=>heard.push(cue)}),true);assert.equal(one.burst(),false);await step(5);assert.equal(one.state,'whole');await step(6);assert.equal(one.state,'broken');assert.equal(flashed,1);assert.deepEqual(heard,['gather','break']);
 await step(60);assert.equal(one.state,'broken','before the story’s own record says so');await step(1,{hidden:true});assert.equal(one.state,null);one.release();
 asked.length=0;await step(2,{broken:true});assert.deepEqual(asked,['suppressor-broken'],'the whole one is not fetched where it has long been broken');w.mapId='village';await step(1);assert.equal(one.inspect(),null);
});
test('told in both chapters: she breaks it as she goes, and says what it was',()=>{
 assert.equal(DIALOGUES['elena-seal'].length,4);assert.equal(DIALOGUES['elena-seal'].at(-1).text,'이 인과율에 엮이다니. 너도 참 안됐구나.');
 const book=elenaJournal('ko'),fall=book.DIALOGUES['c2-fall'];assert.ok(fall.some(line=>/억제기/.test(line.text)));assert.ok(book.DIALOGUES['c2-lab'].some(line=>/억제기/.test(line.text)));
 assert.equal(book.SUPPRESSOR.broken({finished:false,hasReached:()=>false}),false);assert.equal(book.SUPPRESSOR.hidden({finished:false,hasReached:id=>id==='E34'}),true);
});
// Seen in play 2026-12-24: it stood in the zone of the way out, and whoever went to the depths was in the forest.
test('the broken stone where a run begins is clear of the way out of the cave, for its whole reach',()=>{
 const {x,z}=SUPPRESSORS.small;assert.ok(Math.hypot(x+46,z-47)>3+3+.5,`${Math.hypot(x+46,z-47)}`);
});
test('from the great stone by the altar one is back at the mouth, and only between two levels',async t=>{
 const g=world(t);g.errands.accept('W02');let put=null;g.api.resetStage=at=>{put=at;g.at(at);};
 g.at({x:SUPPRESSORS.great.x-1.7,z:SUPPRESSORS.great.z+1.6});await g.tick(2);assert.equal(g.depths.near,true);assert.ok(Math.hypot(g.depths.guide().x-SUPPRESSORS.great.x,g.depths.guide().z-SUPPRESSORS.great.z)<3);
 assert.equal(g.depths.begin(),true);assert.equal(g.depths.running,false,'no level begins there');assert.ok(Math.hypot(put.x-SUPPRESSORS.small.x,put.z-SUPPRESSORS.small.z)<3);
 g.at(SUPPRESSORS.small);await g.tick(2);assert.equal(g.depths.begin(),true);assert.equal(g.depths.running,true);g.at({x:SUPPRESSORS.great.x-1.7,z:SUPPRESSORS.great.z+1.6});g.depths.update(1/60,{mapId:'witch-cave',player:g.hero.position});assert.equal(g.depths.near,false);
 assert.ok(depthPlan(1).lord<depthPlan(3).lord&&depthPlan(12).lord===1);for(let run=0;run<30;run++)for(const room of depthPlan(5,run).rooms)assert.ok(room.queue.filter(kind=>kind==="ghoul-warrior").length<=1,"one ghoul in arms a room");
});

test('fallen in the second room: from the stone she is back at the last room she has quieted, its foes gone, and the next one waits',async t=>{
 const g=world(t);g.errands.accept('W02');await level(g);g.at(SUPPRESSORS.small);await g.tick(2);g.depths.begin();const {rooms}=depthPlan(2,1);g.at(rooms[0].at);for(let i=0;i<60&&g.depths.inspect().run.k===0;i++){await g.tick(6);g.fell();}
 g.at(rooms[1].at);await g.tick(8);assert.equal(g.depths.inspect().run.phase,'fight');g.depths.playerDown();g.api.battle=g.battle;g.battle.combat={hp:0,maxHp:250};let put=null;g.api.resetStage=at=>{put=at;};g.depths.onDeathRestart();
 g.at(SUPPRESSORS.small);await g.tick(2);put=null;assert.equal(g.depths.begin(),true);assert.equal(g.depths.inspect().run.k,1);assert.deepEqual([put.x,put.z],[rooms[0].at.x,rooms[0].at.z]);
});
