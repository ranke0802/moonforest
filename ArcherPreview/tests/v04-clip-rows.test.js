// A clip read into rows (src/clip-rows.js) against the way through Babylon's objects: twin bodies with the same made-up clips (plain, still, stepped, with tangents,
// unpacked, keys exchanged on the way) are driven by both samplers of the game through the same life. Every number of every joint must be the same to the last bit,
// and the same joints must be marked.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Animation,AnimationGroup,NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {packAnimationGroup} from '../src/animation-packing.js';
import {clipRows,setClipRows} from '../src/clip-rows.js';
import {createCinematicPoseSampler} from '../src/cinematic-pose-sampler.js';
import {CharacterAnimator} from '../src/animation.js';

const dice=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),single=x=>Math.fround(x);
const engine=new NullEngine(),scene=new Scene(engine);
function keysOf(kind,r,frames,shape){
 const keys=[],still=shape==='still',value=kind==='rotationQuaternion'?()=>{const q=new Quaternion(r()-.5,r()-.5,r()-.5,r()-.3).normalize();q.copyFromFloats(single(q.x),single(q.y),single(q.z),single(q.w));return q;}:()=>new Vector3(single(r()-.5),single(r()),single(r()*.2));
 const first=value();let last=first;
 for(let f=0;f<=frames;f+=still?frames:1+Math.floor(r()*3)){const next=still?first.clone():value();
  // Neighbours are near each other, as in a clip; now and then they jump, now and then the turn changes its sign.
  if(!still&&r()<.8){if(next.w!==undefined){Quaternion.SlerpToRef(last,next,.02+r()*.1,next);next.copyFromFloats(single(next.x),single(next.y),single(next.z),single(next.w));if(r()<.05)next.scaleInPlace(-1);}else Vector3.LerpToRef(last,next,.1,next);}
  const key={frame:f,value:next};if(shape==='step'&&r()<.3)key.interpolation=1;if(shape==='tangent'){key.inTangent=next.scale(.1);key.outTangent=next.scale(.1);}keys.push(key);last=next;}
 if(keys.at(-1).frame<frames)keys.push({frame:frames,value:value()});return keys;
}
function rig(seed,{joints=14,odd=true}={}){
 const r=dice(seed),root=new TransformNode('root',scene),nodes=[],groups=[];root.rotationQuaternion=new Quaternion();
 for(let i=0;i<joints;i++){const node=new TransformNode('j'+i,scene);node.parent=i?nodes[Math.max(0,i-1-Math.floor(r()*3))]:root;node.rotationQuaternion=new Quaternion();nodes.push(node);}
 const hanging=new TransformNode('sword',scene);hanging.parent=nodes[3];
 for(const [name,frames] of [['idle',90],['walk',40],['wave',61],['run',22]]){
  const group=new AnimationGroup(name,scene);
  for(const node of nodes)for(const kind of ['position','rotationQuaternion','scaling']){
   if(odd&&r()<.1)continue;const shape=kind==='scaling'||r()<.4?'still':odd&&r()<.08?'step':odd&&r()<.08?'tangent':'plain';
   const a=new Animation(name+node.name+kind,kind,60,kind==='rotationQuaternion'?Animation.ANIMATIONTYPE_QUATERNION:Animation.ANIMATIONTYPE_VECTOR3,Animation.ANIMATIONLOOPMODE_CYCLE);a.setKeys(keysOf(kind,r,frames,shape),true);group.addTargetedAnimation(a,node);}
  group.normalize(0,frames);if(!odd||name!=='wave')packAnimationGroup(group,{on:true});groups.push(group);
 }
 return {root,nodes:[...nodes,hanging],groups};
}
const numbers=body=>{const row=[];for(const n of [body.root,...body.nodes]){const q=n.rotationQuaternion,p=n.position,s=n.scaling;row.push(p.x,p.y,p.z,s.x,s.y,s.z,...(q?[q.x,q.y,q.z,q.w]:[0,0,0,0]),n._isDirty?1:0,p._isDirty?1:0,q?._isDirty?1:0,s._isDirty?1:0);}return row;};
// What the engine keeps in each channel of the clips that play: frame, key, weight, value.
const channels=animator=>{const row=[];for(const [state,entry] of animator.active)for(const one of entry.group.animatables)for(const r of one.getAnimations()){const v=r.currentValue;row.push(state.length,entry.weight,r.currentFrame,r._animationState.key,r._weight,r._currentActiveTarget?.uniqueId?1:0,...(v?[v.x,v.y,v.z,v.w??0]:[9,9,9,9]));}return row;};
const alike=(a,b,where,x=numbers(a),y=numbers(b))=>{for(let i=0;i<x.length;i++)if(x[i]!==y[i])assert.fail(`${where}, number ${i}: ${x[i]} is ${y[i]}`);return x.length;};
const off=f=>{setClipRows(false);try{return f();}finally{setClipRows(true);}};

test('the sampler of villagers, companions and scenes gives the same joints',t=>{
 let compared=0;clipRows.frames=clipRows.mixed=0;
 for(let seed=1;seed<=24;seed++){
  // Every other village has plain clips only: there the fades go in one walk too.
  const plain={odd:seed%2===0},a=rig(seed,plain),b=rig(seed,plain),r=dice(seed+500),make=body=>createCinematicPoseSampler({actor:body.root,asset:{transformNodes:[body.root,...body.nodes],meshes:[],animationGroups:body.groups},config:{animations:{idle:'idle'}}}),A=off(()=>make(a)),B=make(b);
  let time=0;const names=['idle','walk','wave','run'];let clip='idle';
  for(let k=0;k<400;k++){
   time+=r()<.9?1/60:r()*3;if(r()<.02)clip=names[Math.floor(r()*4)];if(r()<.02)time=r()*-1;
   const mix=r(),input=mix<.8?[{clipId:clip,time,weight:r()<.5?1:.3}]:mix<.95?[{clipId:clip,time,weight:.4},{clipId:names[k%4],time:time*.5,weight:.6}]:mix<.98?null:[{clipId:clip,time,weight:0}],build=r()<.5;
   off(()=>A.sample(input,0,false,build));B.sample(input,0,false,build);compared+=alike(a,b,`seed ${seed} step ${k}`);
   // Somebody turns a joint by hand, takes its quaternion away, asks a matrix; keys are exchanged while the clip runs.
   if(r()<.1)for(const body of [a,b]){const node=body.nodes[k%14];node.rotationQuaternion?.copyFromFloats(.1,.2,.3,.9);node.markAsDirty();node.computeWorldMatrix(true);}
   if(r()<.01)for(const body of [a,b])body.nodes[k%14].rotationQuaternion=null;
   if(r()<.01){const n=Math.floor(r()*20),q=dice(k);for(const body of [a,b]){const row=body.groups.find(g=>g.name===clip).targetedAnimations[n];if(row)row.animation.setKeys(keysOf(row.animation.targetProperty,dice(k+seed),40,'plain'),true);}q();}
   if(r()<.01)for(const body of [a,b]){const row=body.groups[0].targetedAnimations[k%20];row.animation.getKeys()[0].value.copyFrom(row.animation.getKeys().at(-1).value);}   // a number of a key written over in place
  }
 }
 t.diagnostic(`${compared} numbers alike; ${clipRows.frames} poses and ${clipRows.mixed} fades in one walk, ${clipRows.made} clips read`);assert.ok(clipRows.frames>5000);assert.ok(clipRows.mixed>0);
});
test('the animator of the heroine and the common foes gives the same joints, through fades, starts and stops',t=>{
 let compared=0;clipRows.frames=clipRows.mixed=0;
 for(let seed=1;seed<=24;seed++){
  const plain=seed%3>0,a=rig(seed+70,{odd:!plain}),b=rig(seed+70,{odd:!plain}),r=dice(seed+900),names={idle:'idle',walk:'walk',attack:'wave',run:'run'},options={bindingCacheSize:seed%2?4:0,prewarmBindings:seed%4===1};
  const make=body=>new CharacterAnimator(body.groups,names,options),A=off(()=>make(a)),B=make(b),states=Object.keys(names);
  for(const one of [A,B])one.transition('idle',{loop:true});
  for(let k=0;k<700;k++){
   if(r()<.07){const state=states[Math.floor(r()*4)],o={loop:r()<.7,blendDuration:r()<.2?0:.05+r()*.2,phase:r()<.3?r():0,timeScale:.5+r(),actionId:r()<.3?k:null};if(r()<.2)o.clipTime=r();A.transition(state,o);B.transition(state,o);}
   const dt=r()<.95?1/60:r()*.3;off(()=>A.update(dt));B.update(dt);if(seed%5===0){scene.animate?.();}compared+=alike(a,b,`seed ${seed} step ${k}`)+alike(a,b,`seed ${seed} step ${k}, channels`,channels(A),channels(B));
   if(r()<.3)for(const body of [a,b])for(const node of body.nodes)node.computeWorldMatrix();
   if(r()<.005){A.resetForReuse();B.resetForReuse();}
  }
  A.dispose();B.dispose();
 }
 t.diagnostic(`${compared} numbers alike; ${clipRows.frames} poses and ${clipRows.mixed} fades in one walk`);assert.ok(clipRows.frames>4000);assert.ok(clipRows.mixed>2000);
});
