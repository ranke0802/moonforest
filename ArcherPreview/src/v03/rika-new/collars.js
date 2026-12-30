// An arm that is lifted past the level takes its collar bone along: where the arm is above 90 degrees (of the line from her hips to her neck, as the chest carries it) the collar bone stands at least 5 above its place at rest (CLAUDE.md, joints). The girdle
// (page/src/girdle.js, scapula.js) works from the pose the fighter gives; her arms are laid on their ways to the hilt after that (page/src/grasp.js), and on the quickest of them an arm was up before the collar bone
// was (into the left Ochs: 1 degree at 96, five pictures long). Here, last of all: what is missing is added, softly from 82 degrees on, and the arm is laid anew so that the hand stays where it is, turned as it is.
//  const collars=createCollars(rig);  collars(): when both hands lie where they stay, before straps and cape. No state, no lifetime of its own.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

const D=Math.PI/180,LEAST=5.6,FROM=82,TO=91,clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export function createCollars(rig){
 const J=n=>rig.joint(n),chest=J('Spine2')??J('Spine1');if(!chest)return ()=>0;
 const own=(j,v)=>v.rotateByQuaternionToRef(Quaternion.Inverse(j.restQ),new Vector3()).normalize(),neck=J('Neck')??J('Head'),hips=J('Hips'),line0=new Vector3(),up0=new Vector3(),stood=new Vector3(NaN,0,0);
 const sides=['Left','Right'].map(s=>{const [S,A,F,H]=['Shoulder','Arm','ForeArm','Hand'].map(n=>J(s+n));if(!S||!A||!F||!H)return null;const bone=A.restP.subtract(S.restP);return {S:S.node,A:A.node,F:F.node,H:H.node,lies:bone.normalizeToNew(),bone:own(S,bone),arm:own(A,F.restP.subtract(A.restP)),rest:0};}).filter(Boolean);
 // (where her hips are at rest is only settled when she first follows the fighter, cast.js: the line from hips to neck is taken when it is asked for, and again when they have moved)
 const lines=()=>{stood.copyFrom(hips.restP);neck.restP.subtractToRef(stood,line0);line0.normalize();up0.copyFrom(own(chest,line0.clone()));for(const o of sides)o.rest=Math.asin(clamp(Vector3.Dot(o.lies,line0),-1,1))/D;};
 const up=new Vector3(),b=new Vector3(),a=new Vector3(),t=new Vector3(),axis=new Vector3(),e1=new Vector3(),e2=new Vector3(),e3=new Vector3(),q=new Quaternion(),r=new Quaternion(),qa=new Quaternion(),qh=new Quaternion();
 const line=n=>{const up=[];for(let k=n;k?.computeWorldMatrix;k=k.parent)up.push(k);while(up.length)up.pop().computeWorldMatrix(true);};
 const turnTo=(n,w)=>{n.parent.computeWorldMatrix(true);Quaternion.InverseToRef(n.parent.absoluteRotationQuaternion,r);r.multiplyToRef(w,n.rotationQuaternion);n.rotationQuaternion.normalize();n.markAsDirty();n.computeWorldMatrix(true);};
 return ()=>{
  if(!stood.equals(hips.restP))lines();let most=0;for(const o of sides){
   line(o.H);up0.rotateByQuaternionToRef(chest.node.absoluteRotationQuaternion,up);o.arm.rotateByQuaternionToRef(o.A.absoluteRotationQuaternion,a);const lift=Math.acos(clamp(-Vector3.Dot(a,up),-1,1))/D;if(lift<=FROM)continue;
   o.bone.rotateByQuaternionToRef(o.S.absoluteRotationQuaternion,b);const is=Math.asin(clamp(Vector3.Dot(b,up),-1,1))/D-o.rest,by=(LEAST-is)*smooth(FROM,TO,lift);if(!(LEAST>is)||by<.05)continue;most=Math.max(most,by);
   // the bone up; the arm keeps its turn, and is laid to where the hand was (its elbow in the plane it is in)
   t.copyFrom(o.H.getAbsolutePosition());qa.copyFrom(o.A.absoluteRotationQuaternion);qh.copyFrom(o.H.absoluteRotationQuaternion);Vector3.CrossToRef(b,up,axis);if(axis.lengthSquared()<1e-6)continue;axis.normalize();
   turnTo(o.S,Quaternion.RotationAxisToRef(axis,by*D,q).multiply(o.S.absoluteRotationQuaternion));turnTo(o.A,qa);line(o.H);
   const P=o.A.getAbsolutePosition(),E=o.F.getAbsolutePosition(),la=Vector3.Distance(P,E),lb=Vector3.Distance(E,o.H.getAbsolutePosition());E.subtractToRef(P,e1);e1.scaleInPlace(1/la);t.subtractToRef(P,e2);let far=e2.length();e2.scaleInPlace(1/far);far=clamp(far,Math.abs(la-lb)*1.05,(la+lb)*.9995);
   e2.scaleToRef(Vector3.Dot(e1,e2),e3);e1.subtractToRef(e3,e3);const l=e3.length();if(l>1e-4){e3.scaleInPlace(1/l);const co=clamp((la*la+far*far-lb*lb)/(2*la*far),-1,1),si=Math.sqrt(1-co*co);e3.scaleInPlace(si);e2.scaleToRef(co,b);e3.addInPlace(b).normalize();Quaternion.FromUnitVectorsToRef(e1,e3,q);turnTo(o.A,q.multiply(o.A.absoluteRotationQuaternion));line(o.H);
    o.H.getAbsolutePosition().subtractToRef(o.F.getAbsolutePosition(),e1);e1.normalize();e2.scaleInPlace(far).addInPlace(P).subtractInPlace(o.F.getAbsolutePosition()).normalize();Quaternion.FromUnitVectorsToRef(e1,e2,q);turnTo(o.F,q.multiply(o.F.absoluteRotationQuaternion));}
   turnTo(o.H,qh);
  }
  return most;
 };
}
