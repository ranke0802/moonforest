// The way into the village (user 2026-12-28): a page loaded anew on the way put her in the middle of the plaza; and "제프리 지나서 말걸지말고 좀 앞에서 말 걸게": Jeffrey
// calls to her before she has gone past him. Whatever way she comes in, and in a record that stands inside the gate already, the story goes on.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DIALOGUES,NPCS,QUESTS} from '../src/v03/data/chapter1.js';
import {MAP_PORTALS,CAVE_SPAWN,FOREST_SPAWN,travelUrl,worldSpawn} from '../src/map-route.js';
import {VILLAGE_SPAWN} from '../src/village-layout-base.js';
import {VILLAGE_GATE} from '../src/v03/village-works.js';
import {mapNavigation,mapScenePlacements} from '../src/world.js';
import {setWorldCharacter} from '../src/world-limits.js';
import {villageTravelLimit} from '../src/map-travel.js';
import {applyMinimapArrivalPose} from '../src/minimap-travel.js';
import {MAP_RESUME_KEY,readMapResume} from '../src/map-resume.js';
globalThis.playthroughLibrary=true;
const {harness,createPlayer,seedSlot,settle}=await import('./v03-playthrough.test.js');

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),GATE_ROAD=MAP_PORTALS['great-plains'].arrival;
// main.js's own line, with the game around it given.
const line=main.match(/^const mapSpawn=(.+);$/m)[1],spawn=({character='warrior-v3',search='',v03=true,resumePose=null}={})=>new Function('resumePose','worldSpawn','character','location','world','MAP_PORTALS','VILLAGE_SPAWN','return ('+line+')();')(resumePose,worldSpawn,character,{search},{gameplayV03:v03},MAP_PORTALS,VILLAGE_SPAWN);

test('where she stands without a road in the address: before the gate in the story, the plaza as ever in the old versions, and no other map is touched',()=>{
 assert.deepEqual(spawn(),GATE_ROAD);assert.deepEqual(spawn({search:'?character=warrior-v3&rev=abc'}),GATE_ROAD);
 assert.deepEqual(spawn({v03:false}),VILLAGE_SPAWN);assert.deepEqual(spawn({v03:null}),VILLAGE_SPAWN);
 for(const search of ['','?arrival=portal&from=warrior-v4','?arrival=portal&from=warrior-v3','?arrival=portal&from=warrior-v5'])for(const character of ['warrior-plains','warrior-v4','warrior-v5']){
  assert.deepEqual(spawn({character,search}),spawn({character,search,v03:false}),character+search);assert.deepEqual(spawn({character,search}),worldSpawn(character,search,VILLAGE_SPAWN));
 }
 assert.deepEqual(spawn({character:'warrior-plains'}),MAP_PORTALS.village.arrival);assert.deepEqual(spawn({character:'warrior-v4'}),FOREST_SPAWN);assert.deepEqual(spawn({character:'warrior-v5'}),CAVE_SPAWN);
 // By the road itself nothing is new: the same place in both.
 const road=new URL(travelUrl('https://example.test/?character=warrior-plains','warrior-v3')).search;assert.deepEqual(spawn({search:road}),GATE_ROAD);assert.deepEqual(spawn({search:road,v03:false}),GATE_ROAD);
});
test('a place of his own in the village comes before the gate, on every map',()=>{
 const own={x:-3.4,z:12.5,yaw:.7,camera:null};assert.equal(spawn({resumePose:own}),own);assert.equal(spawn({resumePose:own,search:'?arrival=portal&from=warrior-plains'}),own);
 // As it is read from the record (map-resume.js).
 const storage={getItem:key=>key===MAP_RESUME_KEY?JSON.stringify({version:1,maps:{'warrior-v3':{x:-3.4,z:12.5,yaw:.7}}}):null},world={mapId:'village',terrain:{heightAt:()=>0},navigation:{free:()=>true}};
 const read=readMapResume(storage,'warrior-v3',world);assert.deepEqual([read.x,read.z],[-3.4,12.5]);assert.equal(spawn({resumePose:read}),read);assert.equal(readMapResume({getItem:()=>null},'warrior-v3',world),null);
});
test('she stands on open road, off the way out, and looks at the gate',()=>{
 setWorldCharacter('warrior-v3');const nav=mapNavigation({village:true,placements:mapScenePlacements('village',true),gameplayV03:true}),at=spawn(),portal=MAP_PORTALS.village;
 assert.equal(nav.free(at,.64,villageTravelLimit(at,48)),true);assert.ok(Math.hypot(at.x-portal.x,at.z-portal.z)>portal.radius+1,'not in the way back');
 const actor={rotation:{y:0}},camera={alpha:0,beta:1.25,radius:17},yaw=applyMinimapArrivalPose(actor,camera,{x:1,y:1,z:1},{destination:'warrior-v3',position:at}),d=Math.hypot(VILLAGE_GATE.x-at.x,VILLAGE_GATE.z-at.z);
 assert.ok(Math.sin(yaw)*(VILLAGE_GATE.x-at.x)/d+Math.cos(yaw)*(VILLAGE_GATE.z-at.z)/d>.995);assert.ok(Math.cos(camera.alpha)*(at.x-VILLAGE_GATE.x)+Math.sin(camera.alpha)*(at.z-VILLAGE_GATE.z)>0,'the lens is behind her');
 // Only then: a road, a place of his own and the maps outside keep the look they had.
 assert.match(main,/if\(isV2\(\)&&!arrival&&!resumePose&&[^\n]*if\(isVillage\(\)&&world\.gameplayV03\)applyMinimapArrivalPose\(actor,world\.camera,input\.panOffset,\{destination:character,position:mapSpawn\(\)\}\);/);
});

const index=QUESTS.findIndex(quest=>quest.id==='M01'),CURSOR={v:2,id:'M01',quest:index,step:0,count:0,done:[]},JEFFREY=NPCS.find(npc=>npc.id==='youth'&&npc.map==='village');
async function village({at={x:.35,z:70},riding=false}={}){
 setWorldCharacter('warrior-v3');const h=harness(seedSlot({cursor:CURSOR,map:'village',greeted:NPCS.map(npc=>npc.id)})),p=createPlayer(h,{notes:[]});
 const nav=mapNavigation({village:true,placements:mapScenePlacements('village',true),gameplayV03:true});h.world.navigation=nav;h.api.movementLimit=q=>villageTravelLimit(q,48);
 h.finishSplash();await h.reveal();if(riding)h.world.riding={active:true,locksRider:false,update(){},leave(){}};
 h.click('[data-action="load"]');await settle();h.click('.v03-slot[data-slot="1"]');await settle();h.click('[data-chapter="1"]');Object.assign(h.player.position,at);await settle(40);h.update();
 assert.equal(h.world.mapId,'village');assert.equal(h.shell.screen,'play');
 return {h,p,nav,story:h.shell.story,done:()=>h.shell.dispose?.(),free:(x,z)=>nav.free({x,z},.289,villageTravelLimit({x,z},48))};
}
// Along a way, `pace` metres a frame, until somebody speaks. Gives where that was.
async function walk(g,points,pace=.1){
 const p=g.h.player.position;for(const [x,z] of points)for(;;){
  if(g.story.dialogueOpen)return {x:p.x,z:p.z};const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);if(d<1e-6)break;const step=Math.min(d,pace),at={x:p.x+dx/d*step,z:p.z+dz/d*step};Object.assign(p,at);g.h.update();await settle(1);if(g.story.dialogueOpen)return at;
 }
 return null;
}
const text=g=>g.h.document.querySelector('.v03-dialogue-text').textContent;
async function saidAndDone(g,how){
 assert.equal(text(g),DIALOGUES['jeffrey-gate'][0].text,how);await g.p.finish();assert.equal(g.p.log().step().id,'inn',how+': the story goes on');
 g.p.frames(60);assert.equal(g.story.dialogueOpen,false,how+': once');
}
test('Jeffrey calls while she is still before him: on foot, at a gallop, along either post of the gate',async()=>{
 for(const [how,x,pace,riding] of [['on foot',.35,.08,false],['at a gallop',.35,.42,true],['nearer to the west post',-1.4,.08,false],['along the east post',1.3,.08,false]]){
  const g=await village({at:{x,z:70},riding});
  try{
   const at=await walk(g,[[x,44]],pace);assert.ok(at,how+': he never spoke');
   assert.ok(at.z>JEFFREY.z+1,`${how}: she is past him, z ${at.z.toFixed(2)}`);assert.ok(at.z<VILLAGE_GATE.z+VILLAGE_GATE.depth,how+': from outside the wall '+at.z.toFixed(2));
   // On foot the camera finds its place for it; in the saddle the play's own view stays.
   assert.equal(g.story.shots.active,!riding,how);await saidAndDone(g,how);
  }finally{g.done();}
 }
});
// Between x -2.2 and -1.65 he is seen past the post by a hand's breadth: he calls, and the talk has no place for her and so no camera (talk-shots.js begin wants .35 of open ground).
test('right along the west post the talk has its camera too',async()=>{
 const g=await village({at:{x:-1.9,z:70}});try{const at=await walk(g,[[-1.9,44]],.08);assert.ok(at.z>JEFFREY.z+1);assert.equal(g.story.shots.active,true);}finally{g.done();}
});
test('a wall between them: he waits until he sees her, and speaks at the latest where he always did',async()=>{
 // Inside the palisade, round its east wing behind the post, then across.
 const g=await village({at:{x:5.8,z:53.6}});
 try{
  const seen=(x,z)=>g.nav.segmentClear({x,y:0,z},{x:JEFFREY.x,y:0,z:JEFFREY.z},.12,true)!==false;
  const at=await walk(g,[[5.8,50.6],[5.8,49.5],[0,47]],.06);assert.ok(at);assert.ok(seen(at.x,at.z)||at.z<=50.5,'through a wall '+JSON.stringify(at));await saidAndDone(g,'from the side');
 }finally{g.done();}
 // Never seen at all, whatever stands there by then.
 const b=await village();b.h.world.navigation={free:()=>true,segmentClear:()=>false,path:(from,to)=>[{x:to.x,z:to.z}]};
 try{const at=await walk(b,[[.35,44]]);assert.ok(at&&at.z<=50.6&&at.z>50,'at the old place: '+at?.z);await saidAndDone(b,'behind a wall');}finally{b.done();}
});
test('a record that stands inside already: near the gate he speaks at once, farther in he is gone to and spoken with',async()=>{
 for(const z of [52.5,47,42]){const g=await village({at:{x:.3,z}});try{for(let i=0;i<5&&!g.story.dialogueOpen;i++){g.p.frames(1);await settle(1);}assert.equal(g.story.dialogueOpen,true,'from '+z);await saidAndDone(g,'from '+z);}finally{g.done();}}
 const g=await village({at:{x:0,z:6}});
 try{
  g.p.frames(30);assert.equal(g.story.dialogueOpen,false,'not across the whole village');
  Object.assign(g.h.player.position,{x:JEFFREY.x+3.9,z:JEFFREY.z-11.4});g.p.frames(2);assert.equal(g.story.dialogueOpen,false);
  // From the south, up to him.
  assert.ok(await walk(g,[[JEFFREY.x+3.9,JEFFREY.z-3]]));await saidAndDone(g,'from the plaza');
 }finally{g.done();}
});
test('going on over a fresh page: the place kept in the record, otherwise the road with the gate before her',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),body=main.slice(main.indexOf('function v03ResetStage(stage){'),main.indexOf('\n}',main.indexOf('function v03ResetStage(stage){')));
 // Read before the spawn is asked for; a story stage still wins over it.
 const kept=body.indexOf('else if(world.gameplayV03)resumePose??=readMapResume(');assert.ok(kept>body.indexOf('if(stage)resumePose=null;'));assert.ok(kept<body.indexOf('const spawn=mapSpawn()'));
 assert.match(body,/else if\(resumePose&&world\.gameplayV03\)restoreMapCamera\(\);\n\s*else if\(!staged&&isVillage\(\)&&world\.gameplayV03\)\{applyMinimapArrivalPose\(actor,world\.camera,input\.panOffset,\{destination:character,position:spawn\}\);/);
});
