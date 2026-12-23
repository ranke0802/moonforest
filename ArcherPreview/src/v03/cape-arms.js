// A short cape over the shoulders and the arms under it. The model has two joints at each shoulder, one for the cloth
// before the arm and one for the cloth behind it (scripts/cast-rig/capew.py). An arm swung forward carries the front cloth
// and leaves the back hanging; swung back, the other way round; raised to the side, both. The twist of the arm about its
// own length moves no cloth. So no sleeve comes through, and no shoulder puffs up when she runs.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

// How much of the arm's way the cloth goes, how far at most (radians), and how soon it is there (1/s). slack: the arm's first
// degrees move under the cloth without it; near the body the cloth goes a part of the way (she keeps her shoulders when she
// runs), with an arm held far out nearly all of it (far), but the cloth itself is never lifted past some 45 degrees: higher it folded back on itself in shreds when she casts, and what
// comes over it there is the upper sleeve, which is of the cape's own colour (sleevetop_e.py). Sleeves counted in scripts/cast-rig/capetune.py.
export const CAPE_ARMS=Object.freeze({forward:.75,back:.70,far:.95,slack:.04,out:.9,mostForward:.75,mostBack:1.0,mostOut:.8,quick:60});
const SIDES=Object.freeze([['Left','L',1],['Right','R',-1]]);
// The upper arms as the model was bound: hanging, a little out from the body.
// Joints at her own shoulders, 13 cm from the middle (user 2026-12-23; they had sat under the hood's edge).
const HUNG=Object.freeze({swing:-0.005,out:0.131});
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const share=(near,far,way)=>{const t=clamp((Math.abs(way)-.35)/.6,0,1);return near+(far-near)*t*t*(3-2*t);};
const RIGHT=new Vector3(1,0,0),AHEAD=new Vector3(0,0,1);   // the characters face +z, their left is +x

const frame=new Quaternion(),inverse=new Quaternion(),swing=new Quaternion(),out=new Quaternion(),mix=new Quaternion(),direction=new Vector3(),goal=[0,0,0];

export function createCapeArms(nodes,{ways=CAPE_ARMS}={}){
 const named=new Map(nodes.map(node=>[node.name.replace('mixamorig:',''),node])),chest=named.get('Spine2'),upright=named.get('cloth_cape'),arms=[];
 if(!chest||!upright)return null;
 for(const [side,letter,sign] of SIDES){
  const front=named.get('cloth_cape'+letter+'F'),back=named.get('cloth_cape'+letter+'B'),arm=named.get(side+'Arm'),elbow=named.get(side+'ForeArm');
  if(!front?.parent||!back?.parent||!arm||!elbow)continue;
  for(const node of [front,back])node.rotationQuaternion=node.rotationQuaternion??node.rotation.toQuaternion();
  arms.push({front,back,arm,elbow,sign,rests:[front.rotationQuaternion.clone(),back.rotationQuaternion.clone()],now:null});
 }
 if(!arms.length)return null;
 // From the hips out to the elbows: worked again in this order, for the pose is newer than what the last frame left there.
 const line=[];for(const end of [chest,...arms.map(a=>a.elbow)]){const own=[];for(let n=end;n?.computeWorldMatrix;n=n.parent)own.unshift(n);for(const n of own)if(!line.includes(n))line.push(n);}
 // The body's own upright frame: what a joint of the chest that was bound upright is turned to now.
 const stand=(upright.rotationQuaternion??upright.rotation.toQuaternion()).clone();
 function turn(node,forward,side){
  // out about the way she faces, then the swing about her side
  Quaternion.RotationAxisToRef(RIGHT,-forward,swing);Quaternion.RotationAxisToRef(AHEAD,side,out);
  Quaternion.InverseToRef(node.parent.absoluteRotationQuaternion,inverse);inverse.multiplyToRef(frame,mix);mix.multiplyToRef(out,mix);mix.multiplyToRef(swing,node.rotationQuaternion);node.rotationQuaternion.normalize();
  node.markAsDirty();node.computeWorldMatrix();
 }
 return {
  arms,
  rest(){for(const a of arms){a.front.rotationQuaternion.copyFrom(a.rests[0]);a.back.rotationQuaternion.copyFrom(a.rests[1]);a.now=null;}},
  update(seconds){
   // The root is worked with all above it, the rest once each in order: a forced call would go up to the root every time.
   line[0].computeWorldMatrix(true);for(let i=1;i<line.length;i++){line[i].markAsDirty();line[i].computeWorldMatrix();}
   chest.absoluteRotationQuaternion.multiplyToRef(stand,frame);
   for(const a of arms){
    direction.copyFrom(a.elbow.getAbsolutePosition()).subtractInPlace(a.arm.getAbsolutePosition());const long=direction.length();if(!(long>1e-6))continue;
    direction.scaleInPlace(1/long);Quaternion.InverseToRef(frame,inverse);direction.rotateByQuaternionToRef(inverse,direction);
    // an arm above the shoulder counts as one held level
    const way=Math.atan2(direction.z,Math.max(.22,-direction.y))-HUNG.swing,side=Math.asin(clamp(direction.x*a.sign,-1,1))-HUNG.out;
    goal[0]=clamp(way-ways.slack,0,ways.mostForward)*share(ways.forward,ways.far,way);goal[1]=clamp(way+ways.slack,-ways.mostBack,0)*share(ways.back,ways.far,way);goal[2]=clamp(side,0,ways.mostOut)*ways.out;
    if(a.now){const k=1-Math.exp(-Math.max(0,seconds)*ways.quick);for(let i=0;i<3;i++)a.now[i]+=(goal[i]-a.now[i])*k;}else a.now=[...goal];
    turn(a.front,a.now[0],a.sign*a.now[2]);turn(a.back,a.now[1],a.sign*a.now[2]);
   }
  },
 };
}
