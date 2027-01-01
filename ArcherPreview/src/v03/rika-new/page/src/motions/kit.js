// (copied from the comparison page by sync.sh: do not change here)
// kit.js : what every movement's file works with. All in the rig's own model space: x to her left, y up, z ahead, metres (her height 1.64). Shared: do not change what is here, add if need be.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {readPose,readPoseSubset} from '../../../../../v03/party/party-rig.js';
export {Quaternion,Vector3};
export const D=Math.PI/180,clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);},mix=(a,b,k)=>a+(b-a)*k;
export const X=Object.freeze(new Vector3(1,0,0)),Y=Object.freeze(new Vector3(0,1,0)),Z=Object.freeze(new Vector3(0,0,1));
// A value that glides without a jump: const g=glide(18); g.to(want,dt) -> now
export function glide(k=18,x=0){let v=0;return {get x(){return x;},set(n){x=n;v=0;},to(want,dt){const d=x-want,m=(v+k*d)*dt,e=Math.exp(-k*dt);v=(v-k*m)*e;return x=want+(d+m)*e;}};}
export function createKit(rig){
 const J=n=>rig.joint(n),q=new Quaternion(),t=new Quaternion(),r=new Quaternion();
 const _end=new Quaternion(),_qa=new Quaternion(),_qb=new Quaternion(),_qx=new Quaternion(),_invQ=new Quaternion();
 const _S=new Vector3(),_E=new Vector3(),_W=new Vector3(),_d=new Vector3(),_side=new Vector3(),_u=new Vector3(),_E2=new Vector3(),_W2=new Vector3(),_v0=new Vector3(),_v1=new Vector3(),_sh=new Vector3();
 const chainCache=new Map();
 const limbChain=limb=>{
  let c=chainCache.get(limb);if(c)return c;
  const s=/^Left/.test(limb)?'Left':'Right',arm=/Arm$/.test(limb),a=J(s+(arm?'Arm':'UpLeg')),b=J(s+(arm?'ForeArm':'Leg')),end=J(s+(arm?'Hand':'Foot'));
  const aIdx=rig.joints.indexOf(a),set=new Set();
  for(let i=aIdx;i>=0;i=rig.joints[i].parent)set.add(i);
  for(let i=0;i<rig.joints.length;i++){for(let p=i;p>=0;p=rig.joints[p].parent)if(p===aIdx){set.add(i);break;}}
  c={a,b,c:end,arm,indices:Uint16Array.from([...set].sort((x,y)=>x-y))};chainCache.set(limb,c);return c;
 };
 const kit={rig,J,read(){readPose(rig);},
  // a joint's turn in model space, its children carried along (their local turns stay). read() again before asking for places below it.
  set(j,world){const up=j.parent<0?null:rig.joints[j.parent];if(up){Quaternion.InverseToRef(up.q,q);q.multiplyToRef(world,j.node.rotationQuaternion);}else j.node.rotationQuaternion.copyFrom(world);j.node.rotationQuaternion.normalize();j.node.markAsDirty();j.q.copyFrom(world);},
  // turned by an angle about an axis of model space
  turn(j,axis,angle){Quaternion.RotationAxisToRef(axis,angle,t);t.multiplyToRef(j.q,r);kit.set(j,r);},
  // the hips' own way (metres, model space)
  shift(v){const h=J('Hips'),up=h.parent<0?null:rig.joints[h.parent];_sh.copyFrom(v);if(up){Quaternion.InverseToRef(up.q,_invQ);_sh.rotateByQuaternionToRef(_invQ,_sh);}h.node.position.addInPlace(_sh.scaleInPlace(1/h.above));h.node.markAsDirty();},
  // two bones to a place: limb 'LeftArm'|'RightArm'|'LeftUpLeg'|'RightUpLeg'; pole: to which side elbow or knee goes (left out: where it is); keep: the hand's or foot's own turn in model space stays
  reach(limb,to,{pole=null,keep=true}={}){
   const L=limbChain(limb),{a,b,c,arm,indices}=L;
   readPoseSubset(rig,indices);
   _end.copyFrom(c.q);_S.copyFrom(a.p);_E.copyFrom(b.p);_W.copyFrom(c.p);
   const la=Vector3.Distance(_S,_E),lb=Vector3.Distance(_E,_W);
   to.subtractToRef(_S,_d);let far=_d.length()||1e-6;_d.scaleInPlace(1/far);far=clamp(far,Math.abs(la-lb)*1.02+1e-3,(la+lb)*.9995);
   if(pole)_side.copyFrom(pole);else _E.subtractToRef(_S,_side);
   const sd=Vector3.Dot(_side,_d);_side.x-=_d.x*sd;_side.y-=_d.y*sd;_side.z-=_d.z*sd;
   if(_side.lengthSquared()<1e-8)_side.copyFromFloats(0,arm?-1:0,arm?0:1);_side.normalize();
   const cos=clamp((la*la+far*far-lb*lb)/(2*la*far),-1,1),sin=Math.sqrt(1-cos*cos);
   _u.copyFromFloats(_d.x*cos+_side.x*sin,_d.y*cos+_side.y*sin,_d.z*cos+_side.z*sin).normalize();
   _E2.copyFromFloats(_S.x+_u.x*la,_S.y+_u.y*la,_S.z+_u.z*la);
   _W2.copyFromFloats(_S.x+_d.x*far,_S.y+_d.y*far,_S.z+_d.z*far);
   _E.subtractToRef(_S,_v0).normalize();Quaternion.FromUnitVectorsToRef(_v0,_u,_qx);_qx.multiplyToRef(a.q,_qa).normalize();
   _W.subtractToRef(_E,_v0).normalize();_W2.subtractToRef(_E2,_v1).normalize();Quaternion.FromUnitVectorsToRef(_v0,_v1,_qx);_qx.multiplyToRef(b.q,_qb).normalize();
   kit.set(a,_qa);kit.set(b,_qb);if(keep)kit.set(c,_end);readPoseSubset(rig,indices);},
  // how far a joint is bent, degrees: elbow('Left'), knee('Right')
  bend(limb){const s=/^Left/.test(limb)?'Left':'Right',arm=/Arm$/.test(limb),a=J(s+(arm?'Arm':'UpLeg')).p,b=J(s+(arm?'ForeArm':'Leg')).p,c=J(s+(arm?'Hand':'Foot')).p;_v0.copyFrom(b).subtractInPlace(a).normalize();_v1.copyFrom(c).subtractInPlace(b).normalize();return Math.acos(clamp(Vector3.Dot(_v0,_v1),-1,1))/D;}};
 return kit;
}
