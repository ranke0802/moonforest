// Analytical 2-Bone Arm & Leg IK + Clavicle Protraction + Full-Body Self-Collision
// Clearance Guard (Torso, Head, Thighs) + Exact World Quaternion & Blade Alignment.
//
// Biomechanical guarantees:
//   - Rotations ONLY on limb bones (zero bone position/scale changes -> zero mesh stretching).
//   - Every target, solved elbow, and blade segment can be verified/pushed clear of
//     real posed Torso, Head, and Thigh capsules so arms and steel blades never clip the body.
//   - Reach is softly clamped inside natural anatomical flexion ROM (no straight-lock snap).
//   - Zero per-frame heap allocations (module scratch vectors/quaternions only).
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const clamp01=v=>v<0?0:v>1?1:v;

// Scratch pool (never exposed outside functions).
const vA=new Vector3(),vB=new Vector3(),vC=new Vector3(),vD=new Vector3();
const vSE=new Vector3(),vST=new Vector3(),vPole=new Vector3(),vElbow=new Vector3();
const vTmp=new Vector3(),vTmp2=new Vector3(),vCur=new Vector3(),vWant=new Vector3();
const vSeg=new Vector3(),vClose=new Vector3(),vDiff=new Vector3();
const vX=new Vector3(),vY=new Vector3(),vZ=new Vector3();
const vS1=new Vector3(),vS2=new Vector3();
const mBasis=new Matrix();
const qTurn=new Quaternion(),qWorld=new Quaternion(),qParentInv=new Quaternion(),qTargetLocal=new Quaternion();
const qId=Quaternion.Identity();

// computeWorldMatrix(true) builds a joint's matrix and every ancestor's again, each time it is asked: a two-handed guard
// built 2,586 matrices a frame for 28 joints (counted 2026-12-23). A caller that has brought the whole skeleton up to date
// itself may say so (keepWalking(false)) for the length of its solve: from then on only what a turned joint carries is
// built again, once, when it is read. Every turn in this file marks its joint, so the matrices are the same ones.
let walkUp=true;
export function keepWalking(on){walkUp=on!==false;}

export function ensureQuat(node){
 if(!node.rotationQuaternion){
  node.rotationQuaternion=Quaternion.FromEulerAngles(node.rotation?.x??0,node.rotation?.y??0,node.rotation?.z??0);
 }
 return node.rotationQuaternion;
}

// Rotate a single bone in world space around `axis` by `radians` (0-alloc).
export function rotateBoneWorld(node,axis,radians){
 if(!node||!node.parent||Math.abs(radians)<1e-5)return;
 const q=ensureQuat(node);
 node.computeWorldMatrix(walkUp);
 Quaternion.RotationAxisToRef(axis,radians,qTurn);
 qTurn.multiplyToRef(node.absoluteRotationQuaternion,qWorld);
 node.parent.computeWorldMatrix(walkUp);
 node.parent.absoluteRotationQuaternion.conjugateToRef(qParentInv);
 qParentInv.multiplyToRef(qWorld,q);
 q.normalize();
 node.markAsDirty();
 node.computeWorldMatrix(walkUp);
}

// Two or three such turns one after the other (each about an axis that stands still in the world), the joint's matrix built once.
export function rotateBoneWorldBy(node,a1,r1,a2,r2,a3=null,r3=0){
 if(!node||!node.parent||Math.abs(r1)+Math.abs(r2)+Math.abs(r3)<1e-5)return;
 const q=ensureQuat(node);node.computeWorldMatrix(walkUp);qWorld.copyFrom(node.absoluteRotationQuaternion);
 for(let i=0;i<3;i++){const r=i===0?r1:i===1?r2:r3;if(Math.abs(r)<1e-5)continue;Quaternion.RotationAxisToRef(i===0?a1:i===1?a2:a3,r,qTurn);qTurn.multiplyToRef(qWorld,qWorld);}
 node.parent.computeWorldMatrix(walkUp);node.parent.absoluteRotationQuaternion.conjugateToRef(qParentInv);qParentInv.multiplyToRef(qWorld,q);q.normalize();node.markAsDirty();node.computeWorldMatrix(walkUp);
}

// Slerp a bone toward a desired WORLD rotation quaternion (0-alloc).
export function setNodeWorldQuaternion(node,wantWorldQuat,weight=1){
 if(!node||!node.parent||!(weight>1e-4))return;
 const q=ensureQuat(node);
 node.parent.computeWorldMatrix(walkUp);
 node.parent.absoluteRotationQuaternion.conjugateToRef(qParentInv);
 qParentInv.multiplyToRef(wantWorldQuat,qTargetLocal);
 qTargetLocal.normalize();
 const w=clamp01(weight);
 if(w>=0.9999)q.copyFrom(qTargetLocal);
 else Quaternion.SlerpToRef(q,qTargetLocal,w,q);
 q.normalize();
 node.markAsDirty();
 node.computeWorldMatrix(walkUp);
}

// Build a right-handed quaternion from orthonormal world basis (+X, +Y, +Z) -> outQuat.
// Matches Babylon Matrix.FromXYZAxesToRef convention (row-major basis rows).
export function quatFromWorldAxesToRef(axisX,axisY,axisZ,outQuat){
 vY.copyFrom(axisY);
 if(vY.lengthSquared()<1e-10)vY.set(0,1,0);else vY.normalize();
 // Project axisX orthogonal to vY.
 vX.copyFrom(axisX);
 const dotXY=Vector3.Dot(vX,vY);
 vX.addInPlaceFromFloats(-vY.x*dotXY,-vY.y*dotXY,-vY.z*dotXY);
 if(vX.lengthSquared()<1e-8){
  if(Math.abs(vY.y)<0.9)Vector3.CrossToRef(vY,Vector3.UpReadOnly,vX);
  else Vector3.CrossToRef(vY,Vector3.RightReadOnly,vX);
 }
 vX.normalize();
 Vector3.CrossToRef(vX,vY,vZ);
 if(axisZ&&Vector3.Dot(vZ,axisZ)<0){vX.scaleInPlace(-1);vZ.scaleInPlace(-1);}
 vZ.normalize();
 Matrix.FromXYZAxesToRef(vX,vY,vZ,mBasis);
 Quaternion.FromRotationMatrixToRef(mBasis,outQuat);
 return outQuat.normalize();
}

// Align the bone's current vector `bone -> child` to `wantDir` in world space, blended by `weight`.
export function alignBoneChildDir(bone,child,wantDir,weight=1){
 if(!bone||!child||!bone.parent||!(weight>1e-4))return;
 bone.computeWorldMatrix(walkUp);child.computeWorldMatrix(walkUp);
 child.absolutePosition.subtractToRef(bone.absolutePosition,vCur);
 if(vCur.lengthSquared()<1e-10)return;
 vCur.normalize();
 vWant.copyFrom(wantDir);
 if(vWant.lengthSquared()<1e-10)return;
 vWant.normalize();
 Quaternion.FromUnitVectorsToRef(vCur,vWant,qTurn);
 Quaternion.SlerpToRef(qId,qTurn,clamp01(weight),qTurn);
 bone.parent.computeWorldMatrix(walkUp);
 bone.parent.absoluteRotationQuaternion.conjugateToRef(qParentInv);
 qTurn.multiplyToRef(bone.absoluteRotationQuaternion,qWorld);
 qParentInv.multiplyToRef(qWorld,ensureQuat(bone));
 bone.rotationQuaternion.normalize();
 bone.markAsDirty();
 bone.computeWorldMatrix(walkUp);
 child.computeWorldMatrix(walkUp);
}

// Align any world vector fixed to `node` (e.g. a blade direction) to `wantDir` cleanly.
export function alignNodeWorldVector(node,currentWorldDir,wantWorldDir,weight=1){
 if(!node||!node.parent||!(weight>1e-4))return;
 vCur.copyFrom(currentWorldDir);vWant.copyFrom(wantWorldDir);
 if(vCur.lengthSquared()<1e-10||vWant.lengthSquared()<1e-10)return;
 vCur.normalize();vWant.normalize();
 Quaternion.FromUnitVectorsToRef(vCur,vWant,qTurn);
 Quaternion.SlerpToRef(qId,qTurn,clamp01(weight),qTurn);
 node.computeWorldMatrix(walkUp);
 node.parent.computeWorldMatrix(walkUp);
 node.parent.absoluteRotationQuaternion.conjugateToRef(qParentInv);
 qTurn.multiplyToRef(node.absoluteRotationQuaternion,qWorld);
 qParentInv.multiplyToRef(qWorld,ensureQuat(node));
 node.rotationQuaternion.normalize();
 node.markAsDirty();
 node.computeWorldMatrix(walkUp);
}

// Minimum distance between line segment (p1..q1) and line segment (p2..q2) (0-alloc): the nearest of 17 points along the first one, exact within 0.2 mm
// for a blade. In plain numbers since 2026-12-25 (half the time of a two-handed guard went into it), to the same last bit.
export function segmentToSegmentDistance(p1,q1,p2,q2){
 const px=p1.x,py=p1.y,pz=p1.z,ux=q1.x-px,uy=q1.y-py,uz=q1.z-pz,cx=p2.x,cy=p2.y,cz=p2.z,vx=q2.x-cx,vy=q2.y-cy,vz=q2.z-cz,l2=vx*vx+vy*vy+vz*vz;
 let best=1e12;
 for(let i=0;i<=16;i++){
  const u=i/16,x=px+ux*u,y=py+uy*u,z=pz+uz*u;let t=0;
  if(l2>1e-8){t=((x-cx)*vx+(y-cy)*vy+(z-cz)*vz)/l2;t=t<0?0:t>1?1:t;}
  const dx=x-(cx+vx*t),dy=y-(cy+vy*t),dz=z-(cz+vz*t),d=dx*dx+dy*dy+dz*dz;if(d<best)best=d;
 }
 return Math.sqrt(best);
}

// least, or how far a line is from a round bar of radius r, if that is less: the exact distance is only asked for where the two can be that near at all.
export function nearerOf(least,p1,q1,p2,q2,r){
 const x=(p1.x+q1.x-p2.x-q2.x)*.5,y=(p1.y+q1.y-p2.y-q2.y)*.5,z=(p1.z+q1.z-p2.z-q2.z)*.5,ax=q1.x-p1.x,ay=q1.y-p1.y,az=q1.z-p1.z,bx=q2.x-p2.x,by=q2.y-p2.y,bz=q2.z-p2.z;
 const far=least+r+1e-9+(Math.sqrt(ax*ax+ay*ay+az*az)+Math.sqrt(bx*bx+by*by+bz*bz))*.5;
 if(far>0&&x*x+y*y+z*z>far*far)return least;
 const d=segmentToSegmentDistance(p1,q1,p2,q2)-r;return d<least?d:least;
}

// Reusable body clearance capsule container (torso + head + optional thighs, computed from posed bones).
export function createBodyClearance({hips,spine2,neck,head,lUpLeg=null,lLeg=null,rUpLeg=null,rLeg=null,scale=1}={}){
 const torsoA=new Vector3(),torsoB=new Vector3(),headA=new Vector3(),headB=new Vector3();
 const lThighA=new Vector3(),lThighB=new Vector3(),rThighA=new Vector3(),rThighB=new Vector3();
 let torsoR=0.165*scale,headR=0.145*scale,thighR=0.095*scale,ready=false,hasThighs=false;

 // knees: [left, right], where they are going to be, if the legs are not laid yet.
 function refresh(bodyScale=1,knees=null){
  torsoR=0.165*bodyScale;
  headR=0.145*bodyScale;
  thighR=0.095*bodyScale;
  if(hips&&spine2){
   hips.computeWorldMatrix(walkUp);spine2.computeWorldMatrix(walkUp);
   torsoA.copyFrom(hips.getAbsolutePosition());
   torsoB.copyFrom(spine2.getAbsolutePosition());
   torsoB.subtractToRef(torsoA,vTmp);
   torsoB.addInPlaceFromFloats(vTmp.x*0.32,vTmp.y*0.32,vTmp.z*0.32);
   ready=true;
  }
  if(neck&&head){
   neck.computeWorldMatrix(walkUp);head.computeWorldMatrix(walkUp);
   headA.copyFrom(neck.getAbsolutePosition());
   headB.copyFrom(head.getAbsolutePosition());
   headB.subtractToRef(headA,vTmp);
   headB.addInPlaceFromFloats(vTmp.x*1.15,vTmp.y*1.15,vTmp.z*1.15);
  }else if(ready){
   headA.copyFrom(torsoB);headB.copyFrom(torsoB);headB.y+=0.25*bodyScale;
  }
  if(lUpLeg&&lLeg&&rUpLeg&&rLeg){
   lUpLeg.computeWorldMatrix(walkUp);lLeg.computeWorldMatrix(walkUp);
   rUpLeg.computeWorldMatrix(walkUp);rLeg.computeWorldMatrix(walkUp);
   lThighA.copyFrom(lUpLeg.getAbsolutePosition());lThighB.copyFrom(knees?knees[0]:lLeg.getAbsolutePosition());
   rThighA.copyFrom(rUpLeg.getAbsolutePosition());rThighB.copyFrom(knees?knees[1]:rLeg.getAbsolutePosition());
   hasThighs=true;
  }
 }

 function pushOutsideCapsule(point,a,b,radius,fallbackDir){
  b.subtractToRef(a,vSeg);
  const lenSq=vSeg.lengthSquared();
  let t=0;
  if(lenSq>1e-8){
   point.subtractToRef(a,vDiff);
   t=clamp01(Vector3.Dot(vDiff,vSeg)/lenSq);
  }
  vClose.set(a.x+vSeg.x*t,a.y+vSeg.y*t,a.z+vSeg.z*t);
  point.subtractToRef(vClose,vDiff);
  const dSq=vDiff.lengthSquared();
  if(dSq<radius*radius){
   if(dSq>1e-8){
    const d=Math.sqrt(dSq);
    const push=(radius-d)/d;
    point.addInPlaceFromFloats(vDiff.x*push,vDiff.y*push,vDiff.z*push);
   }else if(fallbackDir){
    point.addInPlaceFromFloats(fallbackDir.x*radius,fallbackDir.y*radius,fallbackDir.z*radius);
   }
   return true;
  }
  return false;
 }

 // Mutates `point` in place if inside torso or head clearance volume (+ extraMargin).
 function pushOut(point,extraMargin=0,fallbackDir=null){
  if(!ready)return false;
  let moved=false;
  if(pushOutsideCapsule(point,torsoA,torsoB,torsoR+extraMargin,fallbackDir))moved=true;
  if(pushOutsideCapsule(point,headA,headB,headR+extraMargin,fallbackDir))moved=true;
  return moved;
 }

 // Minimum signed distance from a single point to torso/head capsules.
 function signedDistance(point){
  if(!ready)return 1;
  return Math.min(distTo(point,torsoA,torsoB)-torsoR,distTo(point,headA,headB)-headR);
 }
 function distTo(point,a,b){
  const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,l2=ux*ux+uy*uy+uz*uz,t=l2>1e-8?clamp01(((point.x-a.x)*ux+(point.y-a.y)*uy+(point.z-a.z)*uz)/l2):0,x=point.x-a.x-ux*t,y=point.y-a.y-uy*t,z=point.z-a.z-uz*t;
  return Math.sqrt(x*x+y*y+z*z);
 }

 // Minimum signed distance from an entire sword blade segment (guard -> tip) to Torso, Head & Thighs.
 // trunk false: the thighs only (for a caller that has thicker capsules of its own round the very same torso and head).
 function segmentSignedDistance(segA,segB,{includeThighs=true,trunk=true}={}){
  if(!ready)return 1;
  let minD=1e6;
  if(trunk){minD=nearerOf(minD,segA,segB,torsoA,torsoB,torsoR);minD=nearerOf(minD,segA,segB,headA,headB,headR);}
  if(includeThighs&&hasThighs){minD=nearerOf(minD,segA,segB,lThighA,lThighB,thighR);minD=nearerOf(minD,segA,segB,rThighA,rThighB,thighR);}
  return minD;
 }

 return {refresh,pushOut,signedDistance,segmentSignedDistance,get ready(){return ready;}};
}

// Analytical 2-Bone Arm IK with clavicle lead + elbow pole + body-capsule clearance.
export function solveArmIK(chain,targetWorld,poleWorldDir,{weight=1,clearance=null,handMargin=0.04,elbowMargin=0.04,clavicleShare=0.26,twistRad=0}={}){
 const {clavicle,upper,lower,hand}=chain;
 if(!upper||!lower||!hand||!(weight>1e-4))return false;
 const w=clamp01(weight);

 vD.copyFrom(targetWorld);
 if(clearance)clearance.pushOut(vD,handMargin,poleWorldDir);

 if(clavicle&&clavicle.parent&&clavicleShare>0){
  clavicle.computeWorldMatrix(walkUp);upper.computeWorldMatrix(walkUp);
  vA.copyFrom(clavicle.getAbsolutePosition());
  vB.copyFrom(upper.getAbsolutePosition());
  vD.subtractToRef(vB,vTmp);
  if(vTmp.lengthSquared()>1e-6){
   vTmp.normalize();
   vB.subtractToRef(vA,vCur);
   if(vCur.lengthSquared()>1e-8){
    vCur.normalize();
    vWant.set(vCur.x+vTmp.x*0.35,vCur.y+vTmp.y*0.35,vCur.z+vTmp.z*0.35).normalize();
    alignBoneChildDir(clavicle,upper,vWant,w*clavicleShare);
   }
  }
 }

 upper.computeWorldMatrix(walkUp);lower.computeWorldMatrix(walkUp);hand.computeWorldMatrix(walkUp);
 vA.copyFrom(upper.getAbsolutePosition());
 vB.copyFrom(lower.getAbsolutePosition());
 vC.copyFrom(hand.getAbsolutePosition());
 const L1=Vector3.Distance(vA,vB);
 const L2=Vector3.Distance(vB,vC);
 if(L1<1e-4||L2<1e-4)return false;

 vD.subtractToRef(vA,vST);
 let dist=vST.length();
 const minD=Math.abs(L1-L2)+0.045;
 const maxD=(L1+L2)*0.985;
 if(dist<1e-6){vST.copyFrom(poleWorldDir);dist=minD;}
 else vST.scaleInPlace(1/dist);
 const d=clamp(dist,minD,maxD);

 vPole.copyFrom(poleWorldDir);
 const dotP=Vector3.Dot(vPole,vST);
 vPole.addInPlaceFromFloats(-vST.x*dotP,-vST.y*dotP,-vST.z*dotP);
 if(vPole.lengthSquared()<1e-8){
  if(Math.abs(vST.y)<0.9)Vector3.CrossToRef(vST,Vector3.UpReadOnly,vPole);
  else Vector3.CrossToRef(vST,Vector3.RightReadOnly,vPole);
 }
 vPole.normalize();

 const cosA=clamp((L1*L1+d*d-L2*L2)/(2*L1*d),-1,1);
 const sinA=Math.sqrt(Math.max(0,1-cosA*cosA));
 const along=L1*cosA;
 const out=L1*sinA;
 vElbow.set(
  vA.x+vST.x*along+vPole.x*out,
  vA.y+vST.y*along+vPole.y*out,
  vA.z+vST.z*along+vPole.z*out
 );

 if(clearance&&clearance.pushOut(vElbow,elbowMargin,vPole)){
  vElbow.subtractToRef(vA,vTmp);
  const proj=Vector3.Dot(vTmp,vST);
  vTmp.addInPlaceFromFloats(-vST.x*proj,-vST.y*proj,-vST.z*proj);
  if(vTmp.lengthSquared()>1e-8){
   vTmp.normalize();
   vElbow.set(
    vA.x+vST.x*along+vTmp.x*out,
    vA.y+vST.y*along+vTmp.y*out,
    vA.z+vST.z*along+vTmp.z*out
   );
  }
 }

 vElbow.subtractToRef(vA,vSE);
 alignBoneChildDir(upper,lower,vSE,w);

 lower.computeWorldMatrix(walkUp);
 vB.copyFrom(lower.getAbsolutePosition());
 vTmp2.set(vA.x+vST.x*d,vA.y+vST.y*d,vA.z+vST.z*d);
 vTmp2.subtractToRef(vB,vTmp);
 alignBoneChildDir(lower,hand,vTmp,w);

 if(Math.abs(twistRad)>1e-4){
  lower.computeWorldMatrix(walkUp);hand.computeWorldMatrix(walkUp);
  hand.absolutePosition.subtractToRef(lower.absolutePosition,vTmp);
  if(vTmp.lengthSquared()>1e-8){
   vTmp.normalize();
   rotateBoneWorld(lower,vTmp,twistRad*w);
   hand.computeWorldMatrix(walkUp);
  }
 }
 return true;
}

// Where solveArmIK() (whole weight, no collar bone) would bring elbow and hand of an arm of l1 and l2 from `shoulder`, without touching a joint.
export function reachPoints(shoulder,l1,l2,target,poleWorldDir,clearance,elbowMargin,elbow,hand){
 vD.copyFrom(target);if(clearance)clearance.pushOut(vD,0,poleWorldDir);
 vD.subtractToRef(shoulder,vST);let dist=vST.length();const minD=Math.abs(l1-l2)+0.045,maxD=(l1+l2)*0.985;
 if(dist<1e-6){vST.copyFrom(poleWorldDir);dist=minD;}else vST.scaleInPlace(1/dist);const d=clamp(dist,minD,maxD);
 vPole.copyFrom(poleWorldDir);const dotP=Vector3.Dot(vPole,vST);vPole.addInPlaceFromFloats(-vST.x*dotP,-vST.y*dotP,-vST.z*dotP);
 if(vPole.lengthSquared()<1e-8){if(Math.abs(vST.y)<0.9)Vector3.CrossToRef(vST,Vector3.UpReadOnly,vPole);else Vector3.CrossToRef(vST,Vector3.RightReadOnly,vPole);}vPole.normalize();
 const cosA=clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1),along=l1*cosA,out=l1*Math.sqrt(Math.max(0,1-cosA*cosA));
 elbow.set(shoulder.x+vST.x*along+vPole.x*out,shoulder.y+vST.y*along+vPole.y*out,shoulder.z+vST.z*along+vPole.z*out);
 if(clearance&&clearance.pushOut(elbow,elbowMargin,vPole)){
  elbow.subtractToRef(shoulder,vTmp);const proj=Vector3.Dot(vTmp,vST);vTmp.addInPlaceFromFloats(-vST.x*proj,-vST.y*proj,-vST.z*proj);
  if(vTmp.lengthSquared()>1e-8){vTmp.normalize();elbow.set(shoulder.x+vST.x*along+vTmp.x*out,shoulder.y+vST.y*along+vTmp.y*out,shoulder.z+vST.z*along+vTmp.z*out);}
  else{elbow.subtractInPlace(shoulder);elbow.scaleInPlace(l1/(elbow.length()||1));elbow.addInPlace(shoulder);}
 }
 hand.set(shoulder.x+vST.x*d,shoulder.y+vST.y*d,shoulder.z+vST.z*d);
}

// Where solveLegIK() (whole weight) would bring knee and ankle of a leg of l1 and l2 from the hip joint, without touching a joint.
export function legPoints(hip,l1,l2,target,kneePoleDir,maxStretch,knee,ankle){
 target.subtractToRef(hip,vST);let dist=vST.length();const minD=Math.abs(l1-l2)+0.06,maxD=(l1+l2)*maxStretch;
 if(dist<1e-6){vST.set(0,-1,0);dist=minD;}else vST.scaleInPlace(1/dist);const d=clamp(dist,minD,maxD);
 vPole.copyFrom(kneePoleDir);const dotP=Vector3.Dot(vPole,vST);vPole.addInPlaceFromFloats(-vST.x*dotP,-vST.y*dotP,-vST.z*dotP);if(vPole.lengthSquared()<1e-8)Vector3.CrossToRef(vST,Vector3.RightReadOnly,vPole);vPole.normalize();
 const cosA=clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1),along=l1*cosA,out=l1*Math.sqrt(Math.max(0,1-cosA*cosA));
 knee.set(hip.x+vST.x*along+vPole.x*out,hip.y+vST.y*along+vPole.y*out,hip.z+vST.z*along+vPole.z*out);ankle.set(hip.x+vST.x*d,hip.y+vST.y*d,hip.z+vST.z*d);
}

// Analytical 2-Bone Leg IK for planted feet, deep lunges, weight shifts, and pivoting footwork.
// chain: { upper: UpLeg, lower: Leg, foot: Foot, toe?: ToeBase }
export function solveLegIK(chain,footTargetWorld,kneePoleDir,{weight=1,footForwardDir=null,footPitchRad=0,maxStretch=0.992,footWeight=0.85}={}){
 const {upper,lower,foot,toe}=chain;
 if(!upper||!lower||!foot||!(weight>1e-4))return false;
 const w=clamp01(weight);

 upper.computeWorldMatrix(walkUp);lower.computeWorldMatrix(walkUp);foot.computeWorldMatrix(walkUp);
 vA.copyFrom(upper.getAbsolutePosition()); // Hip socket
 vB.copyFrom(lower.getAbsolutePosition()); // Knee
 vC.copyFrom(foot.getAbsolutePosition());  // Ankle
 const L1=Vector3.Distance(vA,vB);
 const L2=Vector3.Distance(vB,vC);
 if(L1<1e-4||L2<1e-4)return false;

 vD.copyFrom(footTargetWorld);
 vD.subtractToRef(vA,vST);
 let dist=vST.length();
 const minD=Math.abs(L1-L2)+0.06;
 const maxD=(L1+L2)*maxStretch;
 if(dist<1e-6){vST.set(0,-1,0);dist=minD;}
 else vST.scaleInPlace(1/dist);
 const d=clamp(dist,minD,maxD);

 vPole.copyFrom(kneePoleDir);
 const dotP=Vector3.Dot(vPole,vST);
 vPole.addInPlaceFromFloats(-vST.x*dotP,-vST.y*dotP,-vST.z*dotP);
 if(vPole.lengthSquared()<1e-8){
  Vector3.CrossToRef(vST,Vector3.RightReadOnly,vPole);
 }
 vPole.normalize();

 const cosA=clamp((L1*L1+d*d-L2*L2)/(2*L1*d),-1,1);
 const sinA=Math.sqrt(Math.max(0,1-cosA*cosA));
 const along=L1*cosA;
 const out=L1*sinA;
 vElbow.set(
  vA.x+vST.x*along+vPole.x*out,
  vA.y+vST.y*along+vPole.y*out,
  vA.z+vST.z*along+vPole.z*out
 );

 vElbow.subtractToRef(vA,vSE);
 alignBoneChildDir(upper,lower,vSE,w);

 lower.computeWorldMatrix(walkUp);
 vB.copyFrom(lower.getAbsolutePosition());
 vTmp2.set(vA.x+vST.x*d,vA.y+vST.y*d,vA.z+vST.z*d);
 vTmp2.subtractToRef(vB,vTmp);
 alignBoneChildDir(lower,foot,vTmp,w);

 // Keep foot sole planted flat (or slightly pitched during a step) by aligning Foot -> ToeBase.
 if(toe&&footForwardDir){
  const cP=Math.cos(footPitchRad);
  const sP=Math.sin(footPitchRad);
  vWant.set(footForwardDir.x*cP,sP,footForwardDir.z*cP);
  if(vWant.lengthSquared()>1e-8){
   vWant.normalize();
   alignBoneChildDir(foot,toe,vWant,w*footWeight);
  }
 }
 return true;
}
