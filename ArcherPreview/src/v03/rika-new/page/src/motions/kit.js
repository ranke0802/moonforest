// (copied from the comparison page by sync.sh: do not change here)
// kit.js : what every movement's file works with. All in the rig's own model space: x to her left, y up, z ahead, metres (her height 1.64). Shared: do not change what is here, add if need be.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {readPose} from '../../../../../v03/party/party-rig.js';
export {Quaternion,Vector3};
export const D=Math.PI/180,clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);},mix=(a,b,k)=>a+(b-a)*k;
export const X=Object.freeze(new Vector3(1,0,0)),Y=Object.freeze(new Vector3(0,1,0)),Z=Object.freeze(new Vector3(0,0,1));
// A value that glides without a jump: const g=glide(18); g.to(want,dt) -> now
export function glide(k=18,x=0){let v=0;return {get x(){return x;},set(n){x=n;v=0;},to(want,dt){const d=x-want,m=(v+k*d)*dt,e=Math.exp(-k*dt);v=(v-k*m)*e;return x=want+(d+m)*e;}};}
export function createKit(rig){
 const J=n=>rig.joint(n),q=new Quaternion(),t=new Quaternion(),r=new Quaternion();
 const kit={rig,J,read(){readPose(rig);},
  // a joint's turn in model space, its children carried along (their local turns stay). read() again before asking for places below it.
  set(j,world){const up=j.parent<0?null:rig.joints[j.parent];if(up){Quaternion.InverseToRef(up.q,q);q.multiplyToRef(world,j.node.rotationQuaternion);}else j.node.rotationQuaternion.copyFrom(world);j.node.rotationQuaternion.normalize();j.node.markAsDirty();j.q.copyFrom(world);},
  // turned by an angle about an axis of model space
  turn(j,axis,angle){Quaternion.RotationAxisToRef(axis,angle,t);t.multiplyToRef(j.q,r);kit.set(j,r.clone());},
  // the hips' own way (metres, model space)
  shift(v){const h=J('Hips'),up=h.parent<0?null:rig.joints[h.parent],w=v.clone();if(up)w.rotateByQuaternionToRef(Quaternion.Inverse(up.q),w);h.node.position.addInPlace(w.scaleInPlace(1/h.above));h.node.markAsDirty();},
  // two bones to a place: limb 'LeftArm'|'RightArm'|'LeftUpLeg'|'RightUpLeg'; pole: to which side elbow or knee goes (left out: where it is); keep: the hand's or foot's own turn in model space stays
  reach(limb,to,{pole=null,keep=true}={}){
   readPose(rig);const s=/^Left/.test(limb)?'Left':'Right',arm=/Arm$/.test(limb),a=J(s+(arm?'Arm':'UpLeg')),b=J(s+(arm?'ForeArm':'Leg')),c=J(s+(arm?'Hand':'Foot')),end=c.q.clone(),S=a.p.clone(),E=b.p.clone(),W=c.p.clone(),la=Vector3.Distance(S,E),lb=Vector3.Distance(E,W),d=to.subtract(S);let far=d.length()||1e-6;d.scaleInPlace(1/far);far=clamp(far,Math.abs(la-lb)*1.02+1e-3,(la+lb)*.9995);
   const side=(pole??E.subtract(S)).clone();side.subtractInPlace(d.scale(Vector3.Dot(side,d)));if(side.lengthSquared()<1e-8)side.copyFromFloats(0,arm?-1:0,arm?0:1);side.normalize();
   const cos=clamp((la*la+far*far-lb*lb)/(2*la*far),-1,1),sin=Math.sqrt(1-cos*cos),u=d.scale(cos).addInPlace(side.scaleInPlace(sin)).normalize(),lead=(from,want,j)=>{const x=new Quaternion();Quaternion.FromUnitVectorsToRef(from,want,x);return x.multiply(j.q).normalize();};
   const E2=S.add(u.scale(la)),W2=S.add(d.scale(far)),qa=lead(E.subtract(S).normalize(),u,a),qb=lead(W.subtract(E).normalize(),W2.subtract(E2).normalize(),b);kit.set(a,qa);kit.set(b,qb);if(keep)kit.set(c,end);readPose(rig);},
  // how far a joint is bent, degrees: elbow('Left'), knee('Right')
  bend(limb){const s=/^Left/.test(limb)?'Left':'Right',arm=/Arm$/.test(limb),a=J(s+(arm?'Arm':'UpLeg')).p,b=J(s+(arm?'ForeArm':'Leg')).p,c=J(s+(arm?'Hand':'Foot')).p;return Math.acos(clamp(Vector3.Dot(b.subtract(a).normalize(),c.subtract(b).normalize()),-1,1))/D;}};
 return kit;
}
