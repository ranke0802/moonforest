import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Matrix,Vector3,Quaternion} from '@babylonjs/core';
import {loadPoseAsset,loadPlayerPoseAsset} from './helpers/gltf-pose.js';
import {GoblinEncounter} from '../src/goblin-encounter.js';
import {PlayerStrikeSampler,PLAYER_STRIKE_AIM_YAW} from '../src/player-strikes.js';
import {WarriorV2Controller} from '../src/warrior-v2.js';
import {MeleeContactGate} from '../src/melee-collision.js';
import {WARRIOR_SCALE,WARRIOR_DIMENSIONS,LEGACY_PLAYER_DIMENSIONS} from '../src/player-dimensions.js';

const warrior=loadPlayerPoseAsset(new URL('../public/assets/violet-warrior-v2.glb',import.meta.url));
const warrior160=loadPoseAsset(new URL('../public/assets/violet-warrior-v2.glb',import.meta.url),WARRIOR_SCALE);
const goblin=loadPoseAsset(new URL('../assets/models/hooded-goblin.glb',import.meta.url));
const config=JSON.parse(readFileSync(new URL('../assets/goblin/config.json',import.meta.url)));
const poses=[['Walking',0],['Running',.2],['Sneaky_Walk_inplace',.8],['Right_Jab_from_Guard',.4],['Sword_Judgment',.8]];
const attacks=[['slash','Right_Hand_Sword_Slash'],['attack','Thrust_Slash'],['judgment','Sword_Judgment']];

function capsulesAt(pose,time,distance,x=0){
 const nodes=goblin.pose(pose,time),hip=nodes['mixamorig:Hips'].getTranslation();
 const clip=config.catalog.find(c=>c.name===pose),ground=clip.groundTrack[Math.floor(time*30)];
 const world=Matrix.Compose(Vector3.One().scale(config.scale),Quaternion.RotationYawPitchRoll(Math.PI,0,0),new Vector3(x,0,distance));
 const enemy=new GoblinEncounter({},()=>{});enemy.config=config;enemy.brain={mode:'move'};enemy.actor={position:new Vector3(x,0,distance)};
 enemy.nodes=Object.fromEntries(Object.entries(nodes).map(([name,matrix])=>[name,{getAbsolutePosition:()=>Vector3.TransformCoordinates(matrix.getTranslation().subtract(new Vector3(hip.x,-ground,hip.z)),world)}]));
 return enemy.hurtCapsules();
}
function strike(state,clip,capsules,source=warrior,dimensions=LEGACY_PLAYER_DIMENSIONS){
 const sampler=new PlayerStrikeSampler(),gate=new MeleeContactGate(),hits=[];let matrix;
 const sword={computeWorldMatrix(){},getWorldMatrix:()=>matrix};
 for(let t=0;t<source.durations[clip]+.4;t+=1/60){
  matrix=source.pose(clip,Math.min(t,source.durations[clip])).Golden_Oathblade.multiply(Matrix.RotationY(PLAYER_STRIKE_AIM_YAW[state]??0));
  const sample=sampler.sample({state,clipTime:t,actionId:1,actionElapsed:t},sword,null,true,PLAYER_STRIKE_AIM_YAW[state]??0,0,dimensions);
  hits.push(...gate.collect({...sample,capsules}).hits);
 }
 return hits;
}

test('actual sword motion hits the small goblin across walking, crouching and attack poses',()=>{
 for(const [pose,time] of poses)for(const distance of [1.05,1.3])for(const [state,clip] of attacks){
  const hits=strike(state,clip,capsulesAt(pose,time,distance));
  assert.ok(hits.length>0,`${pose}/${distance}/${state}`);
  if(state==='judgment')assert.deepEqual(hits.map(h=>h.damage),[20,20,24]);
  else if(state==='attack')assert.deepEqual(hits.map(h=>h.damage),[18,20],`${pose}/${distance}: both normal strikes`);
  else assert.equal(new Set(hits.map(h=>h.id)).size,hits.length,'One hit per actual strike window');
 }
});

test('160 cm warrior still reaches the actual small goblin at body contact and misses distant bodies',()=>{
 for(const [pose,time]of poses)for(const distance of [.95,1.1])for(const [state,clip]of attacks){
  const hits=strike(state,clip,capsulesAt(pose,time,distance),warrior160,WARRIOR_DIMENSIONS);
  assert.ok(hits.length>0,`${pose}/${distance}/${state}: actual smaller blade must reach`);
 }
 for(const [state,clip]of attacks)assert.equal(strike(state,clip,capsulesAt('Walking',0,4),warrior160,WARRIOR_DIMENSIONS).length,0);
});

test('aimed two-hit combo connects at goblin melee distance across frame rates and attack speeds',()=>{
 for(const dt of [1/60,1/20,.1])for(const speed of [.5,1,2])for(const distance of [1.05,1.2,1.35]){
  const c=new WarriorV2Controller({durations:{idle:2,run:1,attack:3}});c.setAttackSpeed(speed);c.startAttack('attack');
  const sampler=new PlayerStrikeSampler(),gate=new MeleeContactGate(),capsules=capsulesAt('Walking',0,distance),hits=[];let matrix;
  const sword={computeWorldMatrix(){},getWorldMatrix:()=>matrix};
  for(let t=0;t<5;t+=dt){
   const result=c.update(dt);matrix=warrior.pose('Thrust_Slash',result.clipTime).Golden_Oathblade.multiply(Matrix.RotationY(PLAYER_STRIKE_AIM_YAW.attack));
   const sample=sampler.sample(result,sword,null,true,PLAYER_STRIKE_AIM_YAW.attack);if(sample)hits.push(...gate.collect({...sample,capsules}).hits);
  }
  assert.deepEqual(hits.map(h=>h.damage),[18,20],`${dt}/${speed}/${distance}`);
 }
});

test('both aimed blade passes also reach a goblin farther along the thrust',()=>{
 for(const [pose,time] of poses)for(const distance of [1.6,1.8]){
  assert.deepEqual(strike('attack','Thrust_Slash',capsulesAt(pose,time,distance)).map(h=>h.damage),[18,20]);
 }
});
test('goblin height assistance does not award hits outside the actual horizontal sword sweep',()=>{
 for(const [state,clip] of attacks){
  assert.deepEqual(strike(state,clip,capsulesAt('Walking',0,4)),[]);
  assert.deepEqual(strike(state,clip,capsulesAt('Walking',0,1.3,3)),[]);
 }
 const capsules=capsulesAt('Walking',0,1.3),gate=new MeleeContactGate();
 const blade=[[0,.5,1.3],[0,1.5,1.3]];
 assert.deepEqual(gate.collect({actionId:null,window:null,blade,capsules}).hits,[],'Idle sword is harmless');
});

test('the hooded goblin gains the chapter bonus once per summon in edition 0.3',()=>{
 for(const [edition,hp,damage,scale] of [[null,180,15,1],['moonforest-0.3',480,65,1.15]]){
  const enemy=new GoblinEncounter({edition},()=>{});
  for(let summon=0;summon<2;summon++){
   const brain=enemy.createBrain({});assert.equal(brain.hp,hp);assert.equal(brain.maxHp,hp);
   assert.equal(enemy.attackDamage({damage:15}),damage);assert.equal(enemy.radius,.34*scale);
  }
 }
});
