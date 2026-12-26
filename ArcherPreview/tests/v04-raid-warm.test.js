// The foes of a raid that is to come, made ready behind the arrival picture (defense-waves.js warm, chapter-stage.js foesToCome).
import test from 'node:test';
import assert from 'node:assert/strict';
import {createWaveRaid} from '../src/v03/defense-waves.js';
import {foesToCome} from '../src/v03/party/chapter-stage.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';

const flush=async(n=8)=>{for(let i=0;i<n;i++)await new Promise(resolve=>setImmediate(resolve));};
function raidWorld(module={}){
 const world={mapId:'village',scene:{isDisposed:false},navigation:null},made=[],asked=[];let factories=0;
 const raid=createWaveRaid({world,battle:{},getPlayer:()=>({position:{x:0,z:26}}),onDefeat(){},onError(){},loadEnemies:async()=>({createChapterEnemyFactory:()=>{factories++;return {warm:async(kinds,{isCurrent})=>{asked.push([...kinds]);const done=[];for(const kind of kinds){await flush(2);if(!isCurrent())break;done.push(kind);}return done;},create:async row=>{made.push(row.kind);return {encounter:{brain:{hp:5,maxHp:5},spawn:{x:0,z:0},profile:null},dispose(){}};},dispose(){},...module};}})});
 return {world,raid,made,asked,get factories(){return factories;}};
}
const PLAN={stage:1,queue:['goblin-warrior','goblin-warrior'],hp:1,damage:1,elite:{hp:1,damage:1},eliteKind:'hobgoblin-boss',at:{x:0,z:60,radius:9},from:{x:0,z:68},maxAlive:2};

test('each kind once, beasts by their own way; the fight then uses the same factory',async()=>{
 const f=raidWorld();assert.deepEqual(await f.raid.warm(['goblin-warrior','goblin-archer','goblin-warrior','wild-boar','corrupted-wolf']),['goblin-warrior','goblin-archer']);
 assert.deepEqual(f.asked,[['goblin-warrior','goblin-archer']]);assert.equal(f.raid.running,false,'nobody has come');assert.ok(f.raid.begin(PLAN));await flush();assert.equal(f.made.length,2);assert.equal(f.factories,1);f.raid.dispose();
});
test('it ends with the picture, with the fight and with the visit, and never throws into them',async()=>{
 let up=true;const f=raidWorld(),going=f.raid.warm(['goblin-warrior','goblin-archer','hobgoblin-boss'],{isCurrent:()=>up});await flush(3);up=false;assert.ok((await going).length<3);
 const g=raidWorld(),other=g.raid.warm(['goblin-warrior','goblin-archer','hobgoblin-boss']);await flush(3);g.raid.begin(PLAN);assert.ok((await other).length<3);assert.deepEqual(await g.raid.warm(['goblin-archer']),[],'not in the middle of one');
 const h=raidWorld();h.world.mapId='great-plains';assert.deepEqual(await h.raid.warm(['goblin-warrior']),[]);
 assert.deepEqual(await raidWorld({warm:async()=>{throw new Error('no model');}}).raid.warm(['goblin-warrior']),[]);assert.deepEqual(await raidWorld({warm:undefined}).raid.warm(['goblin-warrior']),[]);
});
test('which foes: the first raid on this map before the story leaves it',()=>{
 const {QUESTS}=elenaJournal('ko'),all=QUESTS.flatMap(quest=>quest.steps.map(step=>({quest,step})));let raids=0;
 for(const {quest,step} of all){
  const at=all.findIndex(row=>row.step===step),map=step.map;if(!map)continue;const next=all.slice(at).find(row=>row.step.raid||row.step.map&&row.step.map!==map),want=next?.step.raid&&(!next.step.map||next.step.map===map)?[...new Set(next.step.raid.queue)]:[];
  assert.deepEqual(foesToCome(QUESTS,quest,step,map),want,quest.id+'/'+step.id);if(want.length)raids++;
 }
 assert.ok(raids>5);assert.deepEqual(foesToCome(QUESTS,null,null,'village'),[]);assert.deepEqual(foesToCome(undefined,undefined,undefined,'village'),[]);
});
