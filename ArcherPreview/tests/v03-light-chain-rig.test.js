// The Chain of Light on the shipped warrior: the runtime glTF's node hierarchy and clips (the left
// hand is the real 'mixamorig:LeftHand' under the jump lift), the game's frame order and a real
// render pass, so the chain is checked where the player sees it.
// 2026-11-30 user: "사슬 써도 몬스터와 플레이어 사이에 사슬이 안생김".
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Animation,AnimationGroup,ArcRotateCamera,NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {CharacterAnimator} from '../src/animation.js';
import {WarriorV2Controller} from '../src/warrior-v2.js';
import {BossEncounter} from '../src/boss-encounter.js';
import {BossBrain} from '../src/boss-spec.js';
import {ArenaNavigation} from '../src/navigation.js';
import {WARRIOR_SCALE} from '../src/player-dimensions.js';
import {createLightChain,LINK,LINK_PITCH} from '../src/v03/light-chain.js';
import {foeHoldHeight} from '../src/v03/data/light-chain.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {readAccessor} from '../scripts/web-geometry.js';

const base=new URL('../public/assets/',import.meta.url);
const config=JSON.parse(readFileSync(new URL('warrior-v3.json',base))),{gltf,files}=await readRuntimeGltf(new URL(config.model,base));
const property={translation:'position',rotation:'rotationQuaternion',scale:'scaling'};
const accessor=index=>{const a=gltf.accessors[index],width={SCALAR:1,VEC3:3,VEC4:4}[a.type],values=readAccessor(gltf,files,index);return Array.from({length:a.count},(_,i)=>Array.from(values.subarray(i*width,(i+1)*width)));};
const DT=1/60;
const clips=new Proxy({},{get:(_,key)=>typeof key==='string'?1.2:undefined,has:()=>true});

function warrior(){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const actor=new TransformNode('player-world-transform',scene);actor.scaling.setAll(WARRIOR_SCALE);actor.metadata={};
 const lift=new TransformNode('player-jump-lift',scene);lift.parent=actor;
 const saddle=new TransformNode('rider-saddle-offset',scene);saddle.parent=lift;
 const nodes=gltf.nodes.map(n=>{const node=new TransformNode(n.name,scene);node.position.copyFromFloats(...(n.translation??[0,0,0]));node.rotationQuaternion=Quaternion.FromArray(n.rotation??[0,0,0,1]);node.scaling.copyFromFloats(...(n.scale??[1,1,1]));return node;});
 gltf.nodes.forEach((n,i)=>(n.children??[]).forEach(child=>nodes[child].parent=nodes[i]));
 for(const node of nodes)if(!node.parent)node.parent=saddle;
 const groups=gltf.animations.map(clip=>{const group=new AnimationGroup(clip.name,scene);for(const channel of clip.channels){const sampler=clip.samplers[channel.sampler],times=accessor(sampler.input).flat(),values=accessor(sampler.output);
  const animation=new Animation(clip.name+'-'+channel.target.node+'-'+channel.target.path,property[channel.target.path],60,channel.target.path==='rotation'?Animation.ANIMATIONTYPE_QUATERNION:Animation.ANIMATIONTYPE_VECTOR3);
  animation.setKeys(times.map((time,i)=>({frame:time*60,value:channel.target.path==='rotation'?Quaternion.FromArray(values[i]):Vector3.FromArray(values[i])})));group.addTargetedAnimation(animation,nodes[channel.target.node]);}return group;});
 const animator=new CharacterAnimator(groups,config.animations,{});
 const controller=new WarriorV2Controller({durations:animator.durations,staminaEnabled:false});controller.enableJump();
 const navigation=new ArenaNavigation([]),world={scene,navigation,terrain:{place(p){p.y=0;},heightAt:()=>0},mapId:'rig'};
 // The default play camera (main.js resetCamera, world.js): radius 6.5 on a phone, fov 0.65, behind the warrior.
 const camera=new ArcRotateCamera('review-camera',-Math.PI/2,1.35,6.5,new Vector3(0,1.02,0),scene);camera.fov=.65;scene.activeCamera=camera;
 const hand=nodes.find(n=>n.name==='mixamorig:LeftHand');
 animator.transition('idle',{clipTime:0,loop:true});animator.update(0);
 return {engine,scene,actor,lift,nodes,animator,controller,navigation,world,camera,hand};
}
function foeAt(w,kind,z,radius){
 const foe=new BossEncounter(w.world,()=>{});foe.kind=kind;foe.radius=radius;foe.active=true;foe.brain=new BossBrain(clips);
 foe.actor=new TransformNode('foe-'+kind,w.scene);foe.actor.position.set(0,0,z);return foe;
}
// main.js order: the chain, the warrior, his clip, the jump lift; the battle's hold step; the render
// (scene.animate applies the clip, then the chain is drawn before render from the hand's final pose).
function frame(w,chain,foes){
 chain.update(DT);
 const r=w.controller.update(DT,{x:0,y:0});
 w.animator.transition(r.state==='chainThrow'?'shieldPush':r.state,r);w.animator.update(DT);
 w.lift.position.y=(w.controller.jump.height??0)/WARRIOR_SCALE;
 for(const foe of foes){const held=foe.externalHold>0;if(held)foe.stepExternalHold(DT);if(held)foe.pinExternalHold();}
 w.scene.render();
}
function throwAt(kind,z,radius){
 const w=warrior(),foe=foeAt(w,kind,z,radius);
 const chain=createLightChain({scene:w.scene,battle:{encounters:[foe]},getWorld:()=>w.world,getPlayer:()=>w.actor,getController:()=>w.controller,
  getHand:()=>w.hand,getCamera:()=>w.camera,playerRadius:()=>.34,prepare:()=>Promise.resolve()});
 chain.equip(true);w.scene.render();
 assert.equal(chain.tap(),true);
 const out={frames:0,phases:new Set(),worst:0,ringFrames:0,first:null,mover:null};
 for(let i=0;i<400&&!(i>10&&chain.phase==='idle');i++){
  frame(w,chain,[foe]);if(i===100){assert.equal(foe.actor.position.z,z);assert.ok(chain.tap());}out.phases.add(chain.phase);out.mover??=chain.inspect().mover;
  const v=chain.visual,active=w.scene.getActiveMeshes();
  let drawn=false;for(let k=0;k<active.length;k++)if(active.data[k]===v.chain)drawn=true;
  if(v.shownLinks>0){
   assert.ok(drawn&&v.chain.isEnabled(false),'a drawn chain is in the render list');
   out.frames++;out.first??=i;
   // The first link sits on the visible hand this frame (after the clip and the lift).
   const m=w.hand.computeWorldMatrix(true).m,f=v.matrices;
   out.worst=Math.max(out.worst,Math.hypot(f[12]-m[12],f[13]-m[13],f[14]-m[14]));
   if(['bite','pull','bound'].includes(chain.phase)){
    const n=v.shownLinks-1,p=foe.actor.position;
    assert.ok(Math.hypot(f[n*16+12]-p.x,f[n*16+13]-(p.y+foeHoldHeight(foe)),f[n*16+14]-p.z)<LINK_PITCH,'the last link is on the foe');
   }
  }
  if(v.shownRingLinks>0)out.ringFrames++;
 }
 out.end={player:w.actor.position.clone(),foe:foe.actor.position.clone()};
 chain.dispose();w.engine.dispose();
 return out;
}

test('on the shipped rig the chain runs from the left hand to the foe for the whole bind, wrapped rings included',()=>{
 for(const [kind,z,radius] of [['goblin-warrior',7,.34],['goblin-warrior',2.5,.34],['bear',6,.7]]){
  const r=throwAt(kind,z,radius);
  console.log(`${kind} at ${z} m: chain drawn ${r.frames} frames (${(r.frames*DT).toFixed(2)} s) from frame ${r.first}, rings ${r.ringFrames} frames, hand gap ${r.worst.toFixed(3)} m, phases ${[...r.phases].join(' ')}`);
  for(const phase of ['out','bite','bound'])assert.ok(r.phases.has(phase),kind+' '+z+': '+phase);
  assert.equal(r.mover,'both');assert.ok(r.end.foe.z<z&&r.end.player.z>0,kind+' moved both bodies');
  assert.ok(r.worst<LINK_PITCH,'the chain leaves from the hand drawn this frame: '+r.worst.toFixed(3));
  assert.ok(r.frames*DT>=.6,'seen at least 0.6 s, even at arm\'s length: '+(r.frames*DT).toFixed(2));
  assert.ok(r.ringFrames*DT>=.4,'wrapped while bound: '+(r.ringFrames*DT).toFixed(2));
 }
 // On a 390 px tall phone view at the default 6.5 m, a link and its tube in pixels.
 const ppm=390/(2*6.5*Math.tan(.65/2));
 console.log(`link width ${(2*(LINK.radius+LINK.tube)*ppm).toFixed(1)} px, tube ${(2*LINK.tube*ppm).toFixed(1)} px at 6.5 m`);
});
