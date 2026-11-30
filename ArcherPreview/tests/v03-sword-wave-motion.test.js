import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Animation,NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {readAccessor} from '../scripts/web-geometry.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {createStrikeWhip,ELBOW_LIMIT} from '../src/v03/strike-whip.js';

const base=new URL('../public/assets/',import.meta.url);
const config=JSON.parse(readFileSync(new URL('warrior-v3.json',base)));
const {gltf,files}=await readRuntimeGltf(new URL(config.model,base));
const degrees=180/Math.PI;

function rig(t){
 const engine=new NullEngine(),scene=new Scene(engine),root=new TransformNode('warrior',scene);
 t.after(()=>engine.dispose());
 const nodes=gltf.nodes.map(n=>{
  const node=new TransformNode(n.name,scene);
  node.position.copyFromFloats(...(n.translation??[0,0,0]));node.scaling.copyFromFloats(...(n.scale??[1,1,1]));
  node.rotationQuaternion=Quaternion.FromArray(n.rotation??[0,0,0,1]);return node;
 });
 gltf.nodes.forEach((n,i)=>{for(const c of n.children??[])nodes[c].parent=nodes[i];});
 for(const n of nodes)if(!n.parent)n.parent=root;
 const clips={};
 for(const state of ['attack','slash']){
  const asset=gltf.animations.find(a=>a.name===config.animations[state]),tracks=[];
  for(const {target,sampler} of asset.channels){
   if(target.path!=='rotation')continue;
   const s=asset.samplers[sampler],times=readAccessor(gltf,files,s.input),qs=readAccessor(gltf,files,s.output);
   const anim=new Animation('authored','rotationQuaternion',60,Animation.ANIMATIONTYPE_QUATERNION);
   anim.setKeys(Array.from(times,(time,k)=>({frame:60*time,value:Quaternion.FromArray(qs,k*4)})));
   tracks.push({target:nodes[target.node],animation:anim});
  }
  clips[state]={from:0,targetedAnimations:tracks};
 }
 const animator={current:null,clips},whip=createStrikeWhip({scene});t.after(()=>whip.dispose());
 const find=(side,bone)=>nodes.find(n=>n.name==='mixamorig:'+side+bone);
 const elbows=['Right','Left'].map(side=>({joint:find(side,'ForeArm'),hand:find(side,'Hand')}));
 return {nodes,root,animator,whip,elbows};
}

// Project hand and shoulder directions onto the same hinge plane before and after
// the overlay. Each clip's deepest authored bend identifies the bending direction.
function bendReader({joint,hand},clip){
 const shoulder=joint.position.clone().normalize(),forearm=hand.position.clone().normalize();
 const direction=new Vector3(),cross=new Vector3(),axis=new Vector3();
 const keys=clip.targetedAnimations.find(t=>t.target===joint).animation.getKeys();
 let deepest=0;
 for(const key of keys){
  forearm.rotateByQuaternionToRef(key.value,direction);Vector3.CrossToRef(shoulder,direction,cross);
  const bend=Math.atan2(cross.length(),Vector3.Dot(shoulder,direction));
  if(bend>deepest){deepest=bend;axis.copyFrom(cross).normalize();}
 }
 assert.ok(deepest>Math.PI/4);
 return ()=>{
  forearm.rotateByQuaternionToRef(joint.rotationQuaternion,direction);
  Vector3.CrossToRef(shoulder,direction,cross);
  return Math.atan2(Vector3.Dot(cross,axis),Vector3.Dot(shoulder,direction));
 };
}

test('authored warrior elbows stay within the limit in both combo orders; the next pose is restored',t=>{
 for(const order of [['slash','attack'],['attack','slash']]){
  const {root,whip,animator,elbows,nodes}=rig(t);
  let refreshCalls=0;
  for(const node of nodes){
   const compute=node.computeWorldMatrix;
   node.computeWorldMatrix=function(force,camera){refreshCalls++;return compute.call(this,force,camera);};
  }
  for(const state of order){
   const clip=animator.clips[state],tracks=clip.targetedAnimations;
   animator.current=state;
   const bends=elbows.map(e=>bendReader(e,clip));
   let minimumBefore=0,minimumAfter=0,changed=0,maxRefresh=0;
   const last=Math.round(Math.max(...tracks.map(({animation})=>animation.getKeys().at(-1).frame)));
   for(let f=0;f<=last;f++){
    for(const {target,animation} of tracks)target.rotationQuaternion.copyFrom(animation.evaluate(f));
    const originals=elbows.map(e=>e.joint.rotationQuaternion.clone());
    for(const bend of bends)minimumBefore=Math.min(minimumBefore,bend());
    refreshCalls=0;
    if(whip.apply({state,actionId:1,clipTime:f/60},root,animator,true)){
     changed++;maxRefresh=Math.max(maxRefresh,refreshCalls);
     for(const {hand} of elbows){
      const displayed=hand.getWorldMatrix().clone();
      assert.ok(displayed.equalsWithEpsilon(hand.computeWorldMatrix(true),1e-5),'world-space hands match the sampled pose');
     }
    }
    for(const bend of bends)minimumAfter=Math.min(minimumAfter,bend());
    whip.restore();
    elbows.forEach((e,i)=>assert.ok(e.joint.rotationQuaternion.equals(originals[i]),'authored elbow restored'));
   }
   t.diagnostic(state+' after '+order[0]+': '+(minimumBefore*degrees).toFixed(2)+' → '+(minimumAfter*degrees).toFixed(2)+' degrees, max '+maxRefresh+' matrix calls/frame');
   assert.ok(changed>10);assert.ok(minimumBefore<-ELBOW_LIMIT);
   assert.ok(minimumAfter>=-ELBOW_LIMIT-.5/degrees,state+' elbow reached '+(minimumAfter*degrees));
   assert.ok(maxRefresh<=2*nodes.length,'a changed pose takes linear matrix work');
  }
 }
});
