import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Animation,AnimationGroup,NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {readAccessor} from '../scripts/web-geometry.js';

// The same animator module twice: with the direct write for a clip seeking alone (the default) and with
// ?solowrite=0 (every seek weighted, as before 2026-12-03). A query on the specifier gives a second instance.
globalThis.location={search:'?solowrite=0'};
const {CharacterAnimator:Weighted}=await import('../src/animation.js?solowrite=0');
globalThis.location={search:''};
const {CharacterAnimator:Direct}=await import('../src/animation.js?solowrite=1');
delete globalThis.location;

// Shipped warrior TRS tracks and hierarchy (as animation-cache-budget.test.js).
const base=new URL('../public/assets/',import.meta.url),config=JSON.parse(readFileSync(new URL('warrior-v3.json',base)));
const {gltf,files}=await readRuntimeGltf(new URL(config.model,base));
const property={translation:'position',rotation:'rotationQuaternion',scale:'scaling'};
const vector=(path,value)=>path==='rotation'?Quaternion.FromArray(value):Vector3.FromArray(value);
const tracks=gltf.animations.map(clip=>({name:clip.name,channels:clip.channels.map(channel=>{
 const sampler=clip.samplers[channel.sampler],read=index=>{const accessor=gltf.accessors[index],width={SCALAR:1,VEC3:3,VEC4:4}[accessor.type],values=readAccessor(gltf,files,index);return Array.from({length:accessor.count},(_,i)=>Array.from(values.subarray(i*width,i*width+width)));};
 return {...channel.target,interpolation:sampler.interpolation??'LINEAR',times:read(sampler.input).flat(),values:read(sampler.output)};
})}));
function fixture(Animator){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const nodes=gltf.nodes.map(n=>{const node=new TransformNode(n.name,scene);node.position.copyFromFloats(...(n.translation??[0,0,0]));node.rotationQuaternion=Quaternion.FromArray(n.rotation??[0,0,0,1]);node.scaling.copyFromFloats(...(n.scale??[1,1,1]));return node;});
 gltf.nodes.forEach((node,i)=>(node.children??[]).forEach(child=>nodes[child].parent=nodes[i]));
 const groups=tracks.map(clip=>{const group=new AnimationGroup(clip.name,scene);for(const channel of clip.channels){
  const animation=new Animation(clip.name+'-'+channel.node+'-'+channel.path,property[channel.path],60,channel.path==='rotation'?Animation.ANIMATIONTYPE_QUATERNION:Animation.ANIMATIONTYPE_VECTOR3);
  animation.setKeys(channel.times.map((time,i)=>({frame:time*60,value:vector(channel.path,channel.values[i]),...(channel.interpolation==='STEP'?{interpolation:1}:{})})));group.addTargetedAnimation(animation,nodes[channel.node]);
 }return group;});
 const animator=new Animator(groups,config.animations,{bindingCacheSize:4});
 return {engine,scene,nodes,animator,dispose(){animator.dispose();scene.dispose();engine.dispose();}};
}
// World matrices: a rotation and its negated quaternion are the same pose (Slerp at 1 may return either).
function pose(f,out=[]){out.length=0;for(const node of f.nodes){const m=node.computeWorldMatrix(true).m;for(let i=0;i<16;i++)out.push(m[i]);}return out;}
function distance(a,b){let worst=0;for(let i=0;i<a.length;i++)worst=Math.max(worst,Math.abs(a[i]-b[i]));return worst;}
const seekingClips=f=>[...f.animator.active.values()].filter(entry=>entry.appliedWeight!==0).length;
// Idle, a run, an attack, back to idle: steady stretches with cross-fades between them; then every ordered pair
// of clips cut short after two frames, so three clips are fading at once.
const STEADY=[['idle',40],['run',50],['slash',36],['idle',45],['dodge',30],['run',40],['idle',30]];
const STATES=Object.keys(config.animations),CUT=[];for(const from of STATES)for(const to of STATES)if(from!==to)CUT.push([from,2],[to,5]);

test('a clip seeking alone is copied straight into its targets; every pose is the weighted animator\'s',t=>{
 const a=fixture(Weighted),b=fixture(Direct);t.after(()=>{a.dispose();b.dispose();});
 const pa=[],pb=[],before=[];let frames=0,soloFrames=0,fadeFrames=0,triple=0,actionId=0,worst=0;
 for(const [state,count] of [...STEADY,...CUT]){
  actionId++;let time=0;
  for(let i=0;i<count;i++){
   time+=1/60;
   const loop=state==='idle'||state==='run',result={clipTime:loop?undefined:Math.min(time,a.animator.durations[state]),actionId,loop,blendDuration:.1};
   for(const f of [a,b]){f.animator.transition(state,result);f.animator.update(1/60);}
   const bound=b.scene._registeredForLateAnimationBindings.length,seeking=seekingClips(b);
   assert.equal(seekingClips(a),seeking);
   pose(b,before);
   for(const f of [a,b])f.scene._animate(0);
   const error=distance(pose(a,pa),pose(b,pb));worst=Math.max(worst,error);
   assert.ok(error<1e-6,`frame ${frames} (${state}, ${seeking} seeking): pose error ${error}`);
   // Weights are what they were: nothing but the write itself is different.
   for(const entry of b.animator.active.values())for(const native of entry.group.animatables)assert.ok(native.weight>=0&&native.weight<=1);
   if(seeking===1){soloFrames++;assert.equal(bound,0,'nothing registered for late binding');assert.equal(distance(before,pb),0,'the animation step changes nothing');}
   else{fadeFrames++;assert.ok(bound>0,'fading clips are blended by Babylon');if(seeking>2)triple++;}
   frames++;
  }
 }
 assert.ok(soloFrames>120&&fadeFrames>200&&triple>20,`steady ${soloFrames}, fading ${fadeFrames}, three or more clips ${triple}`);
 t.diagnostic(JSON.stringify({frames,soloFrames,fadeFrames,triple,worst,nodes:a.nodes.length}));
});

test('steady idle: the direct write allocates a fraction of the weighted one',{skip:typeof globalThis.gc!=='function'},t=>{
 const measure=Animator=>{
  const f=fixture(Animator);
  try{
   const frame=()=>{f.animator.transition('idle',{loop:true});f.animator.update(1/60);f.scene._animate(0);};
   for(let i=0;i<400;i++)frame();
   // A round with no collection in it shows the whole allocation: the largest of several short rounds.
   let best=0;
   for(let round=0;round<8;round++){globalThis.gc();const start=process.memoryUsage().heapUsed;for(let i=0;i<60;i++)frame();best=Math.max(best,(process.memoryUsage().heapUsed-start)/60);}
   return best;
  }finally{f.dispose();}
 };
 const weighted=measure(Weighted),direct=measure(Direct);
 t.diagnostic(`per frame: weighted ${Math.round(weighted)} B, direct ${Math.round(direct)} B`);
 assert.ok(weighted>20000,`weighted ${weighted}`);
 assert.ok(direct<weighted*.25,`direct ${direct} against weighted ${weighted}`);
});
