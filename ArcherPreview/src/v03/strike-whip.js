import {Quaternion,Vector3} from '@babylonjs/core';
import {WAVE_SWINGS} from './sword-wave-data.js';

// Strike whip and elbow range (2026-11-30, with the sword wave skill; user: "타격시에는 모션 휘핑",
// "인체 관절 가동범위 내에서", "절대 모션이 이상한 방향으로 깨지면 안됨").
//
// Whip: around each contact moment of the authored swing (WAVE_SWINGS `at`) the sword arm is played
// a little out of step, proximal to distal: the upper chest leads, then the shoulder, upper arm,
// forearm and hand, each sampled `lag` clip frames earlier while the blow winds up, catching up
// fast through the contact (the distal joints turn up to about 1.7x their authored speed there:
// the whip) and running a little ahead after it (the follow-through), then settling back onto the
// clip. Every joint only ever takes rotations its own authored track takes a few frames away, so no
// joint leaves the range the clip already uses, and the sampled time never runs backward (no
// reversal, no snap). Hips and the lower spine keep the authored lead.
//
// Elbows: the authored Right_Hand_Sword_Slash bends the shield arm's elbow backward by up to 31
// degrees around .6 s and Thrust_Slash the sword arm's by up to 15 degrees in the follow-cut
// (tests/v03-sword-wave-motion.test.js measures both). A soft limit keeps each elbow within
// ELBOW_LIMIT of straight: it rotates the forearm about the elbow's own hinge axis (read from the
// clip's most bent pose), smoothly (the correction grows from nothing as the arm passes straight).
//
// Both are applied after the animations (main.js, next to the melee aim, before the strike sample,
// so the blade that hits is the blade drawn) and taken back before the next animation pass only
// where the value is still the one written here. Leaving a swing fades the last offsets out over
// FADE seconds instead of dropping them. No allocation per frame: node lists and key arrays are
// resolved once per warrior and per clip.
export const WHIP_CHAIN=Object.freeze([
 Object.freeze(['mixamorig:Spine2',1]),
 Object.freeze(['mixamorig:RightShoulder',1.5]),
 Object.freeze(['mixamorig:RightArm',2]),
 Object.freeze(['mixamorig:RightForeArm',2.5]),
 Object.freeze(['mixamorig:RightHand',3]),
]);
// The lag envelope around a contact at c (clip seconds): rises over RISE, released through the
// contact over RELEASE, a follow-through lead of OVERSHOOT, gone by SETTLE after the contact.
export const WHIP=Object.freeze({rise:.2,release:.1,lead:.3,overshoot:.35,through:.14,settle:.36,fade:.1});
export const ELBOW_LIMIT=6*Math.PI/180;
const ELBOWS=Object.freeze([['mixamorig:RightArm','mixamorig:RightForeArm','mixamorig:RightHand'],['mixamorig:LeftArm','mixamorig:LeftForeArm','mixamorig:LeftHand']]);

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
// Lag weight at clip time t for a contact at c: 1 = full lag, negative = running ahead.
export function whipEnvelope(t,c){
 const d=t-c;
 if(d<-WHIP.lead||d>=WHIP.settle)return 0;
 if(d<-WHIP.release)return smooth((d+WHIP.lead)/WHIP.rise);
 if(d<0)return 1-smooth((d+WHIP.release)/WHIP.release);
 if(d<WHIP.through)return -WHIP.overshoot*smooth(d/WHIP.through);
 return -WHIP.overshoot*(1-smooth((d-WHIP.through)/(WHIP.settle-WHIP.through)));
}
export function whipWeight(state,clipTime){
 const swings=WAVE_SWINGS[state];if(!swings)return 0;
 let weight=0;
 for(let i=0;i<swings.length;i++)weight+=whipEnvelope(clipTime,swings[i].at);
 return weight;
}
// Soft limit of a signed elbow bend (radians, negative = bent backward).
export function elbowLimit(angle){return angle>=0?angle:-ELBOW_LIMIT*(1-Math.exp(angle/ELBOW_LIMIT));}

// Babylon keys of one node's rotation in a group, sampled at a clip time (slerp between keys).
export function sampleRotationKeys(keys,frame,out){
 const last=keys.length-1;
 if(frame<=keys[0].frame)return out.copyFrom(keys[0].value);
 if(frame>=keys[last].frame)return out.copyFrom(keys[last].value);
 let low=0,high=last;
 while(high-low>1){const mid=(low+high)>>1;if(keys[mid].frame<=frame)low=mid;else high=mid;}
 const a=keys[low],b=keys[high];
 if(a.interpolation===1)return out.copyFrom(a.value);
 return Quaternion.SlerpToRef(a.value,b.value,(frame-a.frame)/(b.frame-a.frame),out);
}

const IDENTITY=new Quaternion();
const scratch={a:new Quaternion(),b:new Quaternion(),c:new Quaternion(),d:new Quaternion(),
 u:new Vector3(),f:new Vector3(),x:new Vector3(),child:new Vector3(),hinge:new Vector3()};

export function createStrikeWhip({scene}){
 // Per warrior root: the nodes; per clip: the key arrays of those nodes (or null when not animated).
 let root=null,chain=null,elbows=null,branch=null,disposed=false;
 const clips=new WeakMap();
 // Written values, to take back only what is still ours; the last applied offsets for the fade.
 const slots=[];
 let fade=0,wasActive=false,pending=false;
 const stats={frames:0,fades:0,elbowFixes:0,maxElbowFix:0};

 function bind(next){
  if(next===root)return !!chain;
  restore();root=next;chain=null;elbows=null;branch=null;slots.length=0;
  if(!root?.getDescendants)return false;
  const nodes=root.getDescendants(false),byName=new Map();
  for(const node of nodes)if(node.rotationQuaternion)byName.set(node.name,node);
  const found=WHIP_CHAIN.map(([name,lag])=>({node:byName.get(name)??null,lag:lag/60}));
  if(found.some(row=>!row.node))return false;
  chain=found;
  elbows=ELBOWS.map(([upper,joint,child])=>{const node=byName.get(joint),hand=byName.get(child);return node&&hand&&byName.get(upper)?{node,hand,axis:null}:null;}).filter(Boolean);
  // Everything that rides on the upper chest, parents first, for one world-matrix refresh.
  const top=chain[0].node;branch=[top,...top.getDescendants(false)];
  for(const row of [...chain,...elbows])slots.push({node:row.node,original:new Quaternion(),written:new Quaternion(),offset:new Quaternion(),changed:false});
  return true;
 }
 function clipOf(group){
  let entry=clips.get(group);if(entry)return entry;
  const keysOf=node=>{for(const {target,animation} of group.targetedAnimations)if(target===node&&animation.targetProperty==='rotationQuaternion'){const keys=animation.getKeys();return keys.length>1?keys:null;}return null;};
  const fps=group.targetedAnimations[0]?.animation.framePerSecond||60;
  entry={fps,from:group.from,chain:chain.map(row=>keysOf(row.node)),elbows:elbows.map(row=>keysOf(row.node))};
  clips.set(group,entry);
  return entry;
 }
 // The elbow's hinge (in the upper arm's frame): the bend axis of its most bent authored pose.
 function hingeOf(elbow,keys){
  if(elbow.axis||!keys)return elbow.axis;
  scratch.child.copyFrom(elbow.hand.position).normalize();
  scratch.u.copyFrom(elbow.node.position).normalize();
  // The search runs in scratch; only a found hinge gets its own vector (a clip without one searches again next frame).
  let best=-1;const axis=scratch.hinge;
  for(const key of keys){
   scratch.child.rotateByQuaternionToRef(key.value,scratch.f);
   Vector3.CrossToRef(scratch.u,scratch.f,scratch.x);
   const bend=Math.atan2(scratch.x.length(),Vector3.Dot(scratch.u,scratch.f));
   if(bend>best&&scratch.x.lengthSquared()>1e-8){best=bend;axis.copyFrom(scratch.x).normalize();}
  }
  if(best>20*Math.PI/180)elbow.axis=axis.clone();
  return elbow.axis;
 }
 function write(slot,value){
  if(!slot.changed){slot.original.copyFrom(slot.node.rotationQuaternion);slot.changed=true;}
  slot.node.rotationQuaternion.copyFrom(value);slot.written.copyFrom(value);pending=true;
 }
 // Before the next animation pass: give back what is still ours (another layer may already have).
 // Newest first: the right forearm carries the whip and then the elbow limit.
 function restore(){
  pending=false;
  for(let i=slots.length-1;i>=0;i--){
   const slot=slots[i];
   if(!slot.changed)continue;
   const q=slot.node.rotationQuaternion;
   if(q&&q.x===slot.written.x&&q.y===slot.written.y&&q.z===slot.written.z&&q.w===slot.written.w){q.copyFrom(slot.original);slot.node.markAsDirty?.();}
   slot.changed=false;
  }
 }
 const observer=scene.onBeforeAnimationsObservable.add(restore);
 function refresh(){
  // The chest dirties its descendants. Refresh once in parent order so each
  // hand sees the modified spine without recomputing all of its ancestors.
  branch[0].markAsDirty();
  branch[0].computeWorldMatrix(true);
  for(let i=1;i<branch.length;i++)branch[i].computeWorldMatrix();
 }

 function limitElbows(weight){
  let changed=false;
  for(let i=0;i<elbows.length;i++){
   const elbow=elbows[i],axis=elbow.axis;if(!axis)continue;
   const q=elbow.node.rotationQuaternion;
   scratch.u.copyFrom(elbow.node.position).normalize();
   scratch.child.copyFrom(elbow.hand.position).normalize();
   scratch.child.rotateByQuaternionToRef(q,scratch.f);
   Vector3.CrossToRef(scratch.u,scratch.f,scratch.x);
   const angle=Math.atan2(Vector3.Dot(scratch.x,axis),Vector3.Dot(scratch.u,scratch.f));
   const fix=(elbowLimit(angle)-angle)*weight;
   if(fix<1e-5)continue;
   Quaternion.RotationAxisToRef(axis,fix,scratch.a);
   scratch.a.multiplyToRef(q,scratch.b);
   write(slots[chain.length+i],scratch.b);
   stats.elbowFixes++;if(fix>stats.maxElbowFix)stats.maxElbowFix=fix;changed=true;
  }
  return changed;
 }

 return {
  // main.js (through boot.strikePose), after the melee aim: result is the controller's frame,
  // player the warrior root, animator the CharacterAnimator. enabled: the sword wave is learned.
  apply(result,player,animator,enabled,dt=1/60){
   if(disposed||!bind(player))return false;
   // Normally taken back before the animations; if no animation pass ran since, do it now.
   if(pending)restore();
   const state=result?.state,group=animator?.clips?.[state];
   const active=!!(enabled&&group&&WAVE_SWINGS[state]&&animator.current===state&&result.actionId!=null&&!result.staggered&&!result.captured);
   if(active){fade=1;wasActive=true;}
   else if(wasActive){fade=Math.max(0,fade-Math.max(0,dt)/WHIP.fade);if(fade<=0)wasActive=false;stats.fades++;}
   if(!active&&fade<=0)return false;
   let changed=false;
   if(active){
    const clip=clipOf(group),t=result.clipTime??0,lag=whipWeight(state,t);
    for(let i=0;i<chain.length;i++){
     const row=chain[i],keys=clip.chain[i],slot=slots[i];
     if(!keys||lag===0){slot.offset.set(0,0,0,1);continue;}
     const fps=clip.fps,at=clip.from+t*fps,warped=clip.from+Math.max(0,t-row.lag*lag)*fps;
     sampleRotationKeys(keys,at,scratch.a);sampleRotationKeys(keys,warped,scratch.b);
     // offset = q(t)^-1 * q(tau): what the warp changes, applied on whatever the pose is now.
     Quaternion.InverseToRef(scratch.a,scratch.c);scratch.c.multiplyToRef(scratch.b,slot.offset);
     row.node.rotationQuaternion.multiplyToRef(slot.offset,scratch.d);
     write(slot,scratch.d);changed=true;
    }
    for(let i=0;i<elbows.length;i++)hingeOf(elbows[i],clip.elbows[i]);
    if(limitElbows(1))changed=true;
   }else{
    // Interrupted or finished: the last offsets ease out instead of dropping in one frame.
    for(let i=0;i<chain.length;i++){
     const slot=slots[i];
     if(slot.offset.w>=1-1e-9)continue;
     Quaternion.SlerpToRef(IDENTITY,slot.offset,fade,scratch.a);
     chain[i].node.rotationQuaternion.multiplyToRef(scratch.a,scratch.d);
     write(slot,scratch.d);changed=true;
    }
    if(limitElbows(fade))changed=true;
   }
   if(changed){refresh();stats.frames++;}
   return changed;
  },
  restore,
  inspect:()=>({...stats,bound:!!chain,fade}),
  dispose(){
   if(disposed)return;disposed=true;restore();
   scene.onBeforeAnimationsObservable.remove(observer);
   root=chain=elbows=branch=null;slots.length=0;
  },
 };
}
