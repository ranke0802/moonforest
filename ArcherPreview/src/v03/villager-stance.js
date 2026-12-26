// How somebody of the village stands who has no clip for it: the chief with his arms crossed (user 2026-12-23: "촌장 기본 자세가 너무 엉거주춤함.
// 팔짱 끼고 방어적인 자세였으면 좋겠음"). Laid over the standing clip (cast-models.js): that one's breath and sway go on under it, a walk or a
// gesture takes the arms back. Directions are [up, front, left] in the body's own frame, measured on the model: no hand and no forearm
// in his chest or in the other arm. apply() allocates nothing.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createBonePose} from './bone-pose.js';
import {bonesOf,createJointSettle} from './joint-settle.js';

const m=name=>'mixamorig:'+name;
// arms: upper arm, forearm, fingers, where the thumb lies; curl: how far the fingers close, the same way at every joint;
// fist: from the straight hand the model was made with, whatever the clip's fingers do (they were closed already and went through the palm: 175 degrees).
export const STANCES=Object.freeze({
 crossed:Object.freeze({
  Left:Object.freeze({arm:Object.freeze([-1,1.18,-.02]),fore:Object.freeze([.15,.27,-1]),hand:Object.freeze([.16,-.56,-1]),thumb:Object.freeze([1,-.80,.05]),curl:.34}),
  Right:Object.freeze({arm:Object.freeze([-1,.92,.04]),fore:Object.freeze([-.17,.14,1]),hand:Object.freeze([.02,-.66,1]),thumb:Object.freeze([1,-.62,-.10]),curl:.05}),
 }),
 // The same over a body that stands upright (posture.js): the arms lie farther ahead, clear of the scarf and the waistcoat.
 crossedUpright:Object.freeze({
  Left:Object.freeze({arm:Object.freeze([-1,1.52,.0]),fore:Object.freeze([.15,.30,-1]),hand:Object.freeze([.16,-.56,-1]),thumb:Object.freeze([1,-.80,.05]),curl:.34}),
  Right:Object.freeze({arm:Object.freeze([-1,1.24,.06]),fore:Object.freeze([-.17,.17,1]),hand:Object.freeze([.02,-.66,1]),thumb:Object.freeze([1,-.62,-.10]),curl:.05}),
 }),
});
const ARMS=Object.freeze({legs:false}),FRONT=new Vector3(0,0,1),up=new Vector3(),front=new Vector3(),left=new Vector3(),along=new Vector3(),has=new Vector3(),want=new Vector3(),axis=new Vector3(),turn=new Quaternion(),world=new Quaternion(),inverse=new Quaternion();
const square=v=>{const d=Vector3.Dot(v,along);v.x-=along.x*d;v.y-=along.y*d;v.z-=along.z*d;if(v.lengthSquared()<1e-8)return false;v.normalize();return true;};

// kept: the clip was sampled in this very frame and every joint is up to date or marked (cast-models.js): a joint is then built when it was turned
// or hangs from one that was, not with all its ancestors on every question (170 of the village's 1,000 matrices a frame were the chief's arms).
export function createStance(root,nodes,pose=STANCES.crossed,{kept=false,hinge=null}={}){
 const find=name=>nodes.find(node=>node.name===name||node.name.endsWith(' '+name)||node.name.endsWith('.'+name))??null,sides=['Left','Right'].map(side=>({side,row:pose[side],arm:find(m(side+'Arm')),fore:find(m(side+'ForeArm')),hand:find(m(side+'Hand')),tip:find(m(side+'HandMiddle1')),thumb:find(m(side+'HandThumb1')),
  fingers:['Index','Middle','Ring','Pinky'].flatMap(f=>[1,2,3].map(k=>find(m(side+'Hand'+f+k)))).filter(Boolean)}));
 if(sides.some(s=>!s.arm||!s.fore||!s.hand||!s.tip||!s.thumb))return null;
 const chains=createBonePose(root,sides.flatMap(({side,row})=>[[m(side+'Arm'),m(side+'ForeArm'),row.arm],[m(side+'ForeArm'),m(side+'Hand'),row.fore],[m(side+'Hand'),m(side+'HandMiddle1'),row.hand]]),{nodes,kept});
 // Elbows, forearms and wrists as such joints go (joint-settle.js), the hands where they were put. hinge: how this body's elbows fold (HINGES).
 const skin=root.getChildMeshes?.(false).find(mesh=>mesh.skeleton)?.skeleton,settle=skin?createJointSettle(bonesOf({skeletons:[skin]}),{hinge,kept}):null;
 const made=new Map((skin?bonesOf({skeletons:[skin]}):[]).map(row=>[row.node,row]));
 for(const s of sides)s.straight=s.row.fist?s.fingers.map(node=>{const own=made.get(node),up=made.get(node.parent);return own&&up?Quaternion.Inverse(up.restQ).multiply(own.restQ).normalize():null;}):null;
 // The shoulders as the model was made: under the coachman's clip he lifts one arm to his hat, and his collar bone stayed up there and tore the cape.
 const collars=sides.flatMap(s=>{const node=s.row.fist?find(m(s.side+'Shoulder')):null,own=made.get(node),up=made.get(node?.parent);return own&&up?[{node,made:Quaternion.Inverse(up.restQ).multiply(own.restQ).normalize()}]:[];});
 const joints=[...collars.map(row=>row.node),...sides.flatMap(s=>[s.arm,s.fore,s.hand,...s.fingers])].map(node=>({node,base:new Quaternion(),goal:new Quaternion()}));
 const turned=node=>{node.markAsDirty();node.computeWorldMatrix(!kept);},fresh=kept?node=>{node.computeWorldMatrix();}:turned;
 const rotate=node=>{turn.multiplyToRef(node.absoluteRotationQuaternion,world);Quaternion.InverseToRef(node.parent.absoluteRotationQuaternion,inverse);inverse.multiplyToRef(world,node.rotationQuaternion);node.rotationQuaternion.normalize();turned(node);};
 return {
  settle,
  // weight 0..1 over the clip that has just been sampled. sway: radians both arms are swung ahead (the driver's, by the reins).
  // swayRight: the right arm's own, where the two do not go together.
  apply(weight,sway=0,swayRight=sway){
   if(!(weight>0))return;
   for(const j of joints)j.base.copyFrom(j.node.rotationQuaternion);
   for(let i=0;i<collars.length;i++){collars[i].node.rotationQuaternion.copyFrom(collars[i].made);collars[i].node.markAsDirty();}
   chains.apply(1);const w=root.getWorldMatrix();Vector3.TransformNormalToRef(Vector3.UpReadOnly,w,up);up.normalize();Vector3.TransformNormalToRef(FRONT,w,front);front.normalize();Vector3.TransformNormalToRef(Vector3.RightReadOnly,w,left);left.normalize();
   for(let i=0;i<sides.length;i++){const by=i?swayRight:sway;if(!by)continue;Quaternion.RotationAxisToRef(left,-by,turn);fresh(sides[i].arm);rotate(sides[i].arm);fresh(sides[i].fore);Quaternion.RotationAxisToRef(left,by*.6,turn);rotate(sides[i].fore);}
   for(let i=0;i<sides.length;i++){
    const s=sides[i],t=s.row.thumb,sign=i?-1:1;fresh(s.hand);fresh(s.tip);fresh(s.thumb);s.tip.absolutePosition.subtractToRef(s.hand.absolutePosition,along);along.normalize();s.thumb.absolutePosition.subtractToRef(s.hand.absolutePosition,has);
    want.set(up.x*t[0]+front.x*t[1]+left.x*t[2],up.y*t[0]+front.y*t[1]+left.y*t[2],up.z*t[0]+front.z*t[1]+left.z*t[2]);
    if(square(has)&&square(want)){Quaternion.FromUnitVectorsToRef(has,want,turn);
     // Half of that turn is the forearm's, as in an arm.
     rotate(s.hand);
     axis.copyFrom(want).scaleInPlace(-sign);Quaternion.RotationAxisToRef(axis,s.row.curl,turn);for(let k=0;k<s.fingers.length;k++){const own=s.straight?.[k];if(own){s.fingers[k].rotationQuaternion.copyFrom(own);s.fingers[k].markAsDirty();}fresh(s.fingers[k]);rotate(s.fingers[k]);}}
   }
   settle?.apply(1,ARMS);
   if(weight<1)for(const j of joints){j.goal.copyFrom(j.node.rotationQuaternion);Quaternion.SlerpToRef(j.base,j.goal,weight,j.node.rotationQuaternion);j.node.markAsDirty();}
  },
 };
}
