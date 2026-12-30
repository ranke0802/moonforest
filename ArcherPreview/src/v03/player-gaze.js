// Natural upper-body & head gaze toward a conversation partner (0.3).
// Splits the turn across Spine2 (22%), Neck (62%, matching Mixamo chin skinning)
// and Head (16%) within comfortable human limits (~46 deg yaw, ~13 deg pitch),
// smoothly eases in/out, and restores local quaternions before each clip sample
// so nothing ever accumulates or drifts. Zero per-frame allocations.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createJointLine} from '../pose-matrices.js';
import {aimFace,createEyes} from './eye-line.js';

// Off with ?gazepose=full: every joint with all its ancestors on every question, as before 2026-12-25.
const FRESH_ONCE=(()=>{try{return new URLSearchParams(globalThis.location?.search??'').get('gazepose')!=='full';}catch{return true;}})();

export const PLAYER_GAZE_LIMITS=Object.freeze({
 maxTotalYaw:.80,       // ~45.8 deg total comfortable turn
 spineYawShare:.22,     // max ~10.1 deg upper chest
 neckYawShare:.62,      // max ~28.4 deg neck (main turn; avoids Mixamo jaw stretch)
 headYawShare:.16,      // max ~7.3 deg head
 maxPitchUp:.42,        // ~24 deg up
 maxPitchDown:.44,      // ~25 deg down: to a child's eyes, and to those of somebody who sits (until 2026-12-26 .18: she looked over their heads)
 neckPitchShare:.65,
 headPitchShare:.35,
 behindStart:1.85,      // ~106 deg: begins easing into a natural over-the-shoulder glance
 behindDead:3.04,       // ~174 deg: directly behind spine -> relax gently
 easeInRate:3.4,        // ~0.30 s smooth entry
 easeOutRate:4.0,       // ~0.25 s smooth return
 trackRate:9.0,
 defaultTargetHeight:1.52,
});

const UP=new Vector3(0,1,0);
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

// Maps any relative yaw (-PI..PI) to a natural, non-grotesque head-turn angle.
export function naturalGazeYaw(relYaw,sideLock=0){
 const a=wrap(relYaw),abs=Math.abs(a),L=PLAYER_GAZE_LIMITS;
 if(abs<=L.behindStart)return clamp(a,-L.maxTotalYaw,L.maxTotalYaw);
 if(abs>=L.behindDead)return 0;
 const sign=sideLock||(a<0?-1:1);
 // Smooth over-the-shoulder glance: holds ~44 deg near 106 deg, eases down toward ~22 deg before dead-behind.
 const t=(abs-L.behindStart)/(L.behindDead-L.behindStart);
 const smooth=t*t*(3-2*t);
 return sign*L.maxTotalYaw*(1-smooth*.52);
}

function findNode(list,name){
 for(let i=0;i<list.length;i++){
  const node=list[i];
  if(!node||node.isDisposed?.())continue;
  if(node.name===name||node.name.endsWith(' '+name)||node.name.endsWith('.'+name))return node;
 }
 return null;
}

export function createPlayerGaze({actor,nodes=null,forwardYaw=()=>0,freshOnce=FRESH_ONCE}={}){
 const list=nodes??actor?.getDescendants?.(false)??[];
 const spine=findNode(list,'mixamorig:Spine2');
 const neck=findNode(list,'mixamorig:Neck');
 const head=findNode(list,'mixamorig:Head');
 const joints=[spine,neck,head].filter(Boolean);
 const jointChildren=new Map(joints.map(node=>[node,node.getDescendants(false)]));
 const saved=joints.map(()=>new Quaternion());
 // While she talks the way from her feet to her head is built once a frame, and what hangs from a turned joint once at the end. Asked by
 // force, each of the five turns built every finger with all its ancestors: 4,000 matrices a frame, two thirds of a talk's (2026-12-25).
 const line=createJointLine(actor,joints),kept=freshOnce&&line.whole&&joints.length>0,hanging=kept?[...new Set(joints.flatMap(node=>jointChildren.get(node)))].filter(node=>node.computeWorldMatrix):null;
 let applied=false;

 const targetPoint=new Vector3();
 // eye to eye (eye-line.js): where her own eyes are, and which way the face looks as the clip has it
 const sees=head?createEyes(list,'warrior'):null,own=new Vector3(),way=new Vector3(),aimed={yaw:0,nod:0},aims={eye:own,way,head:null,neck:null,to:targetPoint,yawShare:PLAYER_GAZE_LIMITS.neckYawShare/(1-PLAYER_GAZE_LIMITS.spineYawShare),nodShare:PLAYER_GAZE_LIMITS.neckPitchShare};
 let theirs=null,measured=false,clipYaw=0,clipPitch=0;
 let liveTarget=null,targetHeight=PLAYER_GAZE_LIMITS.defaultTargetHeight,hasTarget=false;
 let weight=0,currentYaw=0,currentPitch=0,sideLock=0;

 const deltaQ=new Quaternion(),desiredQ=new Quaternion(),parentInvQ=new Quaternion();
 const rightAxis=new Vector3(),headPos=new Vector3();

 function ensureQuat(node){
  if(!node.rotationQuaternion){
   node.rotationQuaternion=Quaternion.FromEulerAngles(node.rotation?.x??0,node.rotation?.y??0,node.rotation?.z??0);
  }
  return node.rotationQuaternion;
 }

 function rotateWorld(node,axis,radians){
  if(!node||Math.abs(radians)<1e-5||!node.parent)return;
  const q=ensureQuat(node);
  node.computeWorldMatrix(!kept);
  Quaternion.RotationAxisToRef(axis,radians,deltaQ);
  deltaQ.multiplyToRef(node.absoluteRotationQuaternion,desiredQ);
  node.parent.computeWorldMatrix(!kept);
  parentInvQ.copyFrom(node.parent.absoluteRotationQuaternion).conjugateInPlace();
  parentInvQ.multiplyToRef(desiredQ,q);
  q.normalize();
  node.markAsDirty();
  if(kept)return;
  node.computeWorldMatrix(true);
  const children=jointChildren.get(node);
  if(children)for(let i=0;i<children.length;i++)children[i].computeWorldMatrix?.(true);
 }

 function restore(){
  if(!applied)return;
  applied=false;
  for(let i=0;i<joints.length;i++){
   const node=joints[i];
   if(!node||node.isDisposed?.()||!node.rotationQuaternion)continue;
   node.rotationQuaternion.copyFrom(saved[i]);
   node.markAsDirty();
  }
 }

 // eyes(out): where theirs are, asked every frame; without it a height over their feet.
 function setTarget(point,height,eyes=null){
  theirs=point&&typeof eyes==='function'?eyes:null;
  if(point&&Number.isFinite(point.x)&&Number.isFinite(point.z)){
   liveTarget=point;
   targetHeight=Number.isFinite(height)&&height>0?height*.88:PLAYER_GAZE_LIMITS.defaultTargetHeight;
   targetPoint.set(point.x,(Number.isFinite(point.y)?point.y:0)+targetHeight,point.z);
   if(!hasTarget)sideLock=0;
   hasTarget=true;
  }else{
   liveTarget=null;
   hasTarget=false;
   sideLock=0;
  }
 }

 function apply(dt,enabled=true){
  if(!joints.length||!actor||actor.isDisposed?.())return false;
  const step=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;
  const want=hasTarget&&enabled?1:0;
  if(want>weight)weight=Math.min(1,weight+step*PLAYER_GAZE_LIMITS.easeInRate);
  else if(want<weight)weight=Math.max(0,weight-step*PLAYER_GAZE_LIMITS.easeOutRate);
  if(weight<=1e-4){
   weight=0;currentYaw=0;currentPitch=0;sideLock=0;measured=false;
   return false;
  }

  if(hasTarget&&liveTarget&&Number.isFinite(liveTarget.x)&&Number.isFinite(liveTarget.z)){
   targetPoint.set(liveTarget.x,(Number.isFinite(liveTarget.y)?liveTarget.y:0)+targetHeight,liveTarget.z);
  }

  const met=!!sees&&!!neck&&theirs?.(targetPoint)===true;if(met)measured=true;
  if(kept)line.freshen();else actor.computeWorldMatrix(true);
  if(head&&!head.isDisposed?.()){head.computeWorldMatrix(!kept);headPos.copyFrom(head.getAbsolutePosition());}
  else headPos.set(actor.position.x,actor.position.y+1.38,actor.position.z);

  const facing=(actor.rotation?.y??0)-(forwardYaw?.()??0);clipYaw=clipPitch=0;
  if(measured){neck.computeWorldMatrix(!kept);sees.at(own);sees.way(way);clipYaw=wrap(Math.atan2(way.x,way.z)-facing);clipPitch=Math.asin(clamp(way.y,-1,1));if(met){aims.head=headPos;aims.neck=neck.getAbsolutePosition();aimFace(aimed,aims);}}
  const dx=targetPoint.x-headPos.x,dy=targetPoint.y-headPos.y,dz=targetPoint.z-headPos.z;
  const horiz=Math.hypot(dx,dz);
  if(horiz>.12){
   const relYaw=wrap((met?aimed.yaw:Math.atan2(dx,dz))-facing);
   if(!sideLock&&Math.abs(relYaw)>1.35&&Math.abs(relYaw)<PLAYER_GAZE_LIMITS.behindDead){
    sideLock=relYaw<0?-1:1;
   }
   const goalYaw=naturalGazeYaw(relYaw,sideLock);
   const rawPitch=clamp(met?-aimed.nod:Math.atan2(dy,horiz),-PLAYER_GAZE_LIMITS.maxPitchDown,PLAYER_GAZE_LIMITS.maxPitchUp);
   const goalPitch=met?rawPitch:rawPitch*Math.max(.35,Math.cos(goalYaw));
   const alpha=step>0?1-Math.exp(-PLAYER_GAZE_LIMITS.trackRate*step):1;
   currentYaw+=(goalYaw-currentYaw)*alpha;
   currentPitch+=(goalPitch-currentPitch)*alpha;
  }

  const eased=weight*weight*(3-2*weight);
  const yaw=wrap(currentYaw-clipYaw)*eased,pitch=(currentPitch-clipPitch)*eased;
  if(Math.abs(yaw)<1e-4&&Math.abs(pitch)<1e-4)return false;

  for(let i=0;i<joints.length;i++){
   saved[i].copyFrom(ensureQuat(joints[i]));
  }
  applied=true;

  const lookYaw=facing+clipYaw+yaw;
  rightAxis.set(Math.cos(lookYaw),0,-Math.sin(lookYaw));

  // Distribute turn smoothly from chest -> neck -> head (parents before children).
  if(spine&&!spine.isDisposed?.())rotateWorld(spine,UP,yaw*PLAYER_GAZE_LIMITS.spineYawShare);
  if(neck&&!neck.isDisposed?.()){
   rotateWorld(neck,UP,yaw*PLAYER_GAZE_LIMITS.neckYawShare);
  }
  if(head&&!head.isDisposed?.())rotateWorld(head,UP,yaw*PLAYER_GAZE_LIMITS.headYawShare);
  if(neck&&!neck.isDisposed?.())rotateWorld(neck,rightAxis,-pitch*PLAYER_GAZE_LIMITS.neckPitchShare);
  if(head&&!head.isDisposed?.())rotateWorld(head,rightAxis,-pitch*PLAYER_GAZE_LIMITS.headPitchShare);
  if(kept){for(let i=0;i<joints.length;i++)joints[i].computeWorldMatrix();for(let i=0;i<hanging.length;i++)hanging[i].computeWorldMatrix();}
  return true;
 }

 function reset(){
  restore();
  liveTarget=theirs=null;hasTarget=measured=false;weight=0;currentYaw=0;currentPitch=0;sideLock=0;
 }

 return {
  get ready(){return joints.length>0;},
  get active(){return applied;},
  // Where she looks (the eyes of whom she talks with, a point of the world); null: at nobody.
  get target(){return hasTarget&&weight>0?targetPoint:null;},
  setTarget,
  restore,
  apply,
  reset,
  // The middle between her own eyes; false without a head.
  eyes(out){if(!sees||head.isDisposed?.())return false;sees.at(out,true);return true;},
  inspect:()=>({
   ready:joints.length>0,
   active:applied,
   hasTarget,
   weight:+weight.toFixed(3),
   yawDeg:+(currentYaw*180/Math.PI).toFixed(1),
   pitchDeg:+(currentPitch*180/Math.PI).toFixed(1),
  }),
 };
}
