import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FreeCamera,NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {WolfV02Brain,WOLF_V02_ACTIONS} from '../src/wolf-v02-spec.js';
import {WOLF_V02_AUTHORED_CLIPS} from '../src/wolf-v02-authored-clips.js';
import {GoblinBrain,GOBLIN_BY_NAME} from '../src/goblin-spec.js';
import {impactIn,tellBrainDt,addChargeWindup,TELL,HOLD,CHARGE} from '../src/v03/attack-tells.js';
import {createAttackCues,setupAttackTrails,setAttackTrails,attackTrailsOn,ATTACK_TRAIL_KEY} from '../src/v03/attack-cue-fx.js';
import {FLASH_KINDS} from '../src/v03/hit-marks.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';

const config=JSON.parse(fs.readFileSync(new URL('../public/assets/alpha-wolf.json',import.meta.url)));
const wolfDurations=Object.fromEntries([...config.catalog,...WOLF_V02_AUTHORED_CLIPS].map(c=>[c.name,c.duration]));
const goblinCatalog=JSON.parse(fs.readFileSync(new URL('../assets/goblin/config.json',import.meta.url),'utf8')).catalog;
const goblinDurations=Object.fromEntries(goblinCatalog.map(c=>[c.name,c.duration]));
const DT=1/60;

// Real seconds from the start of an attack to its contact, with or without the tell.
function timeToContact(foe,tell){
 let real=0;
 for(let i=0;i<600;i++){
  if(impactIn(foe)<=0&&real>0)return real;
  const dt=tell?tellBrainDt(foe,DT):DT;foe.brain.update(dt,1.2);real+=DT;
 }
 throw new Error('no contact');
}

test('a quick wolf snap holds its drawn-back pose until the wind-up reaches the floor, then strikes at full speed',()=>{
 for(const id of ['quick-bite','paw-swipe']){
  const make=()=>{const brain=new WolfV02Brain(wolfDurations);brain.configureAttacks({custom:true,sequence:[id],speed:1});brain.startAction(id);return {kind:'wolf',brain};};
  const natural=timeToContact(make(),false),told=make();
  assert.ok(natural<TELL.min,`${id} is quicker than the floor (${natural})`);
  const seen=[];
  for(let real=0;impactIn(told)>0&&real<2;real+=DT){const dt=tellBrainDt(told,DT);seen.push(dt/DT);told.brain.update(dt,1.2);}
  const real=seen.length*DT;
  assert.ok(real>=TELL.min-2*DT&&real<=TELL.min+3*DT,`${id} contact after ${real.toFixed(3)} s`);
  // Full speed into the pose, a creep while gathering, full speed for the strike: no uniform slow motion.
  assert.equal(seen[0],1);assert.equal(seen.at(-1),1);
  assert.ok(seen.some(f=>Math.abs(f-HOLD.creep)<1e-9),'the pose is held');
 }
});

test('attacks already slow enough are left alone; the boar keeps its own watch',()=>{
 const pin=WOLF_V02_ACTIONS.find(a=>a.id==='pin');
 if(pin){const brain=new WolfV02Brain(wolfDurations);brain.configureAttacks({custom:true,sequence:['pin'],speed:1});brain.startAction('pin');
  const foe={kind:'wolf',brain};for(let i=0;i<20;i++)assert.equal(tellBrainDt(foe,DT),DT);}
 const slow=Object.values(GOBLIN_BY_NAME).find(m=>m.role==='attack'&&goblinDurations[m.name]*m.impact/(m.playRate??1.15)>=TELL.min);
 const brain=new GoblinBrain(goblinDurations,()=>.5);brain.start(slow.name,'attack');
 const foe={kind:'goblin',brain,motionSpec:name=>GOBLIN_BY_NAME[name]};
 assert.ok(impactIn(foe)>=TELL.min);assert.equal(tellBrainDt(foe,DT),DT);
});

test('a quick goblin jab gets the same floor',()=>{
 const make=()=>{const brain=new GoblinBrain(goblinDurations,()=>.5);brain.start('Right_Jab_from_Guard','attack');return {kind:'goblin',brain,motionSpec:name=>GOBLIN_BY_NAME[name]};};
 const natural=impactIn(make());
 if(natural>=TELL.min)return;
 const told=make();let real=0;
 for(;impactIn(told)>0&&real<2;real+=DT)told.brain.time+=tellBrainDt(told,DT)*(GOBLIN_BY_NAME[told.brain.state].playRate??1.15);
 assert.ok(real>=TELL.min-2*DT,`jab contact after ${real}`);
});

test('a gallop ram crouches for the charge wind-up first, then rams from the carried run phase',()=>{
 const brain=addChargeWindup(new WolfV02Brain(wolfDurations));
 brain.configureAttacks({custom:true,sequence:['lunge'],speed:1});
 brain.start('Wolf_Run_V02' in wolfDurations?'Wolf_Run_V02':brain.state,'move');
 brain.startAction('lunge');
 assert.ok(brain.chargeWindup.pending,'held before the ram');assert.equal(brain.mode,'idle');assert.notEqual(brain.mode,'attack');
 const foe={kind:'wolf',brain};
 assert.ok(Math.abs(impactIn(foe)-CHARGE.seconds)<1e-9);
 let t=0;while(brain.chargeWindup.pending&&t<2){const result=brain.update(tellBrainDt(foe,DT),6);assert.equal(result.speed,0);t+=DT;}
 assert.ok(Math.abs(t-CHARGE.seconds)<2*DT,`crouched ${t}`);
 assert.equal(brain.mode,'attack');assert.equal(brain.action.momentumRam,true);
 // A hit during the crouch cancels the ram.
 const struck=addChargeWindup(new WolfV02Brain(wolfDurations));struck.configureAttacks({custom:true,sequence:['lunge'],speed:1});struck.startAction('lunge');
 struck.hit({damage:1,heavy:true});assert.equal(struck.chargeWindup.pending,null);
});

test('the player gets a hurt cut and a guard star from the same flash program',()=>{
 assert.equal(FLASH_KINDS.hurt.tint,9);assert.equal(FLASH_KINDS.guard.tint,10);
 const tints=new Set(Object.values(FLASH_KINDS).map(k=>k.tint));assert.equal(tints.size,15,'every look has a tint of its own (the glints, the parry and the broken guard came later)');
});

test('attack trails: one mesh, one draw while live, off when idle, setting turns them off, released on dispose',async()=>{
 const values=new Map(),store={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 setupAttackTrails({store});assert.equal(attackTrailsOn(),true);
 const engine=new NullEngine();const scene=new Scene(engine);
 const camera=new FreeCamera('camera',new Vector3(0,3,-6),scene);camera.setTarget(Vector3.Zero());
 caveFogFallback(scene).getInternalTexture().isReady=true;
 let time=1000;const sounds=[];
 const jaw=new TransformNode('jaw',scene);
 const brain=new WolfV02Brain(wolfDurations);brain.configureAttacks({custom:true,sequence:['quick-bite'],speed:1});brain.startAction('quick-bite');
 const foe={kind:'wolf',active:true,brain,actor:{position:new Vector3()},nodes:{'Hand.R':jaw}};
 const before={meshes:scene.meshes.length,materials:scene.materials.length,geometries:scene.geometries.length};
 const cues=createAttackCues({scene,encounters:()=>[foe],sound:(cue)=>sounds.push(cue),now:()=>time});
 await new Promise(r=>setTimeout(r,20));
 assert.equal(scene.meshes.length,before.meshes+1);
 // The foe is far from the world origin: no vertex of a live trail may be anywhere but at the limb.
 // (2026-12-03: unreached stations stayed at the origin and the ribbon's last quad crossed the map.)
 jaw.position.set(400,1,-250);jaw.computeWorldMatrix(true);
 const mesh=scene.getMeshByName('v03-attack-cues');
 let opened=false,farthest=0,lit=0;
 for(let i=0;i<90;i++){
  brain.update(tellBrainDt(foe,DT),1.2);jaw.position.x+=.05;jaw.computeWorldMatrix(true);
  cues.update();time+=DT*1000;
  if(!cues.live)continue;
  opened=true;
  const at=mesh.getVerticesData('position'),look=mesh.getVerticesData('cue'),slot=cues.inspect().slots.findIndex(Boolean);
  for(let v=slot*24;v<slot*24+24;v++){
   if(look[v*4]>0)lit++;
   // Every vertex of the slot belongs to a triangle with a lit one once the trail has two stations.
   if(lit)farthest=Math.max(farthest,Math.hypot(at[v*3]-jaw.position.x,at[v*3+1]-jaw.position.y,at[v*3+2]-jaw.position.z));
  }
 }
 assert.ok(lit>0,'the trail was drawn');
 assert.ok(farthest<3,`a trail vertex ${farthest.toFixed(1)} m from the limb`);
 assert.ok(opened,'a trail followed the strike');assert.deepEqual(sounds,['bear_attack'],'the wolf growls as it draws back (attack-cue-fx.js GROWLS)');
 assert.equal(cues.live,0);assert.equal(cues.inspect().enabled,false);
 setAttackTrails(false);assert.equal(values.get(ATTACK_TRAIL_KEY),'off');
 brain.startAction('quick-bite');
 for(let i=0;i<60;i++){brain.update(tellBrainDt(foe,DT),1.2);cues.update();time+=DT*1000;assert.equal(cues.live,0);}
 setAttackTrails(true);
 cues.dispose();
 assert.deepEqual({meshes:scene.meshes.length,materials:scene.materials.length,geometries:scene.geometries.length},before);
 scene.dispose();engine.dispose();
});
