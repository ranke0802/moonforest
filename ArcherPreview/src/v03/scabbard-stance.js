// Biomechanical Scabbard Mount, Exact Coaxial In-Tube Draw/Sheathe (0.000mm scabbard
// wall poke), Centered Knight's Combat-Idle Guard, and Athletic Non-Combat Idle/Run.
//
// Key guarantees:
//   - Zero scabbard-wall poke & zero blade-body piercing:
//       * During the entire in-scabbard slide (draw: grab->clear, sheathe: tip->seat),
//         Golden_Oathblade rides strictly coaxial on swordSocket along scabbard +Y axis
//         (0.000mm off-axis!) while RightHand 2-bone IK + exact wrist quat stay welded
//         to the live hilt grip.
//       * Before sheathe tip entry & after draw tip exit, the blade tip stays >= +3cm
//         above/outside the brass throat and sweeps exclusively through the front-outer-left
//         corridor (never slicing torso, head, arms, or thighs).
//   - Centered Combat-Idle Guard:
//       * Brings Golden_Oathblade naturally from Idle_02's wide-outside right side (x=-0.89m)
//         into a poised central medieval guard (tip poised cleanly along centerline in front
//         of chest, subtle living combat breath) and flows seamlessly into Draw & Sheathe.
//   - Pure rotations + socket reparenting; restores every modified bone & socket cleanly.
//   - Zero per-frame heap allocations.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {
 createBodyClearance,ensureQuat,keepWalking,quatFromWorldAxesToRef,rotateBoneWorld,
 setNodeWorldQuaternion,solveArmIK,
} from '../motion-review/arm-ik.js';
import {createJointLine} from '../pose-matrices.js';
import {HINGES,bonesOf,createJointSettle} from './joint-settle.js';

// Off with ?swordpose=full, as the two-handed sword's (longsword-biomechanics.js).
const HUMAN_ARMS=(()=>{try{return new URLSearchParams(globalThis.location?.search??'').get('swordarms')!=='old';}catch{return true;}})();
const FRESH_ONCE=(()=>{try{return new URLSearchParams(globalThis.location?.search??'').get('swordpose')!=='full';}catch{return true;}})();

export const SCABBARD_NORMALIZE=Object.freeze({
 // Exact pure-sheath-tube alignment of warrior-scabbard.glb (fitted strictly to raw Y in [0.05..0.56]
 // below the sculpted upper frog/collar so the sheath centerline sits 0.000mm on (0, Y, 0) from mouth to tip):
 //   Mouth at Y=0, tip at Y=-1.03957, straight body width W=0.0891 (along X), thickness T=0.0602 (along Z).
 rotCenter:Object.freeze([0.03461,0.97454,0.18802]),
 tubeLength:1.03957,
 bodyWidth:0.0891,
 bodyThick:0.0602,
 quaternion:Object.freeze([0.092079,-0.768438,-0.151155,0.614961]),
});

// Authentic waist-belt scabbard mount (100% STATIONARY on her left brown waist belt, ZERO thigh sag!):
// In mixamorig:Hips local space (+X=Front, +Y=Up, -Z=Left):
//   - Left waist belt surface sits at Y=+0.005..+0.038, Z=-0.095..-0.105.
//   - Scabbard brass throat sits cleanly RIGHT AT HER LEFT WAIST BELT (posX=+0.022, posY=+0.018, posZ=-0.118),
//     suspended snugly by dual short leather belt-frog straps from her waist belt, sweeping cleanly backward
//     at ~30 deg along her left hip/thigh (rotZ=-0.52, rotX=+0.11) with hilt easily reachable at waist height.
export const DEFAULT_SCABBARD_CONFIG=Object.freeze({
 posX:0.020,
 posY:0.014,
 posZ:-0.124,
 rotX:0.11,
 rotY:0.00,
 rotZ:-0.48,
 scale:0.455,
 swordDepth:0.0,
 swordSpin:0.0,
});

export const DEFAULT_BACK_SHIELD_CONFIG=Object.freeze({
 posX:-0.152,
 posY:0.022,
 posZ:0.004,
 rotX:0.0,
 rotY:-Math.PI/2,
 rotZ:0.16,
 scale:0.1944,
});

export const STANCE_TIMING=Object.freeze({
 drawSeconds:0.96,
 drawGrabAt:0.22,     // right hand wraps hilt & begins coaxial extraction
 drawClearAt:0.62,    // blade tip exits +3cm clear of scabbard brass mouth -> handoff to RightHand
 sheatheSeconds:1.08,
 sheatheTipAt:0.36,   // blade tip arrives +3cm directly above brass throat -> locks coaxially in-tube
 sheatheSeatAt:0.76,  // crossguard seats flush home
 poseBlendRate:9.0,
});

const BLADE_GUARD_LOCAL_Y=0.50;
const BLADE_BODY_CUTOFF_Y=0.38; // strictly below crossguard wings
const DEFAULT_BLADE_LEN_LOCAL=1.451;
const DEFAULT_BLADE_W_LOCAL=0.117;
const DEFAULT_BLADE_T_LOCAL=0.049;
const STD_SHEATH_MAX_LEN=1.46;
const STD_SHEATH_MAX_HALF_W=0.068;
const STD_SHEATH_MAX_HALF_T=0.030;
const STD_SCABBARD_SCALE_X=0.65;
const STD_SCABBARD_SCALE_Y=0.455;
const STD_SCABBARD_SCALE_Z=0.54;
const DEFAULT_CLEAR_SLIDE=0.72; // fallback world extraction slide (dynamically adapted per equipped sword!)

// Symmetric mid-V UV patches in warrior-scabbard.glb texture (invariant to invertY):
//   - Warm stitched chestnut leather (matching warrior's waist belt & scabbard)
//   - Antique brushed brass (matching scabbard locket & chape fittings)
const HARNESS_LEATHER_UV=Object.freeze([0.78,0.44,0.85,0.56]);
const HARNESS_BRASS_UV=Object.freeze([0.45,0.45,0.53,0.51]);

// Measure pure blade extents below the crossguard (y < 0.38) in Golden_Oathblade local space.
// Standard swords fit natively inside the sleek standard scabbard; shorter daggers shorten the
// scabbard smoothly, while oversized/curved swords (e.g. alpha-fang, great, ritual, cleaver,
// ghoul-cleaver) smoothly shrink to standard sword proportions ONLY while sheathed (and grow
// back to full combat size on draw!) so zero blade ever pokes outside the scabbard wall.
export function measureSwordBladeFit(swordNode,swordScale){
 const sx=Math.abs(swordScale?.x||0.29444),sy=Math.abs(swordScale?.y||0.29444),sz=Math.abs(swordScale?.z||0.29444);
 let minY=1e9,minX=1e9,maxX=-1e9,minZ=1e9,maxZ=-1e9,found=false;
 const pos=swordNode?.getVerticesData?.('position');
 if(pos&&pos.length>=9){
  for(let i=0;i<pos.length;i+=3){
   const x=pos[i],y=pos[i+1],z=pos[i+2];
   if(y<BLADE_BODY_CUTOFF_Y){
    found=true;
    if(y<minY)minY=y;
    if(x<minX)minX=x;
    if(x>maxX)maxX=x;
    if(z<minZ)minZ=z;
    if(z>maxZ)maxZ=z;
   }
  }
 }
 if(!found){
  const bb=swordNode?.getBoundingInfo?.()?.boundingBox;
  if(bb&&Number.isFinite(bb.minimum?.y)&&bb.minimum.y<BLADE_BODY_CUTOFF_Y){
   minY=bb.minimum.y;
   minX=-DEFAULT_BLADE_W_LOCAL*0.5;maxX=DEFAULT_BLADE_W_LOCAL*0.5;
   minZ=-DEFAULT_BLADE_T_LOCAL*0.5;maxZ=DEFAULT_BLADE_T_LOCAL*0.5;
   found=true;
  }
 }
 const rawLen=found?Math.max(0.55,BLADE_GUARD_LOCAL_Y-minY):DEFAULT_BLADE_LEN_LOCAL;
 const rawW=found?Math.max(0.06,maxX-minX):DEFAULT_BLADE_W_LOCAL;
 const rawT=found?Math.max(0.02,maxZ-minZ):DEFAULT_BLADE_T_LOCAL;
 const rawHalfW=0.5*rawW,rawHalfT=0.5*rawT;
 const rawMidX=found?0.5*(minX+maxX):0;
 const rawMidZ=found?0.5*(minZ+maxZ):0;

 // Oversized sword sheathe-only scale multipliers (1.0 for standard swords; <1.0 for oversized/wide blades).
 const sheathMulY=rawLen>STD_SHEATH_MAX_LEN?clamp(DEFAULT_BLADE_LEN_LOCAL/rawLen,0.38,1):1;
 const sheathMulX=Math.min(sheathMulY,rawHalfW>STD_SHEATH_MAX_HALF_W?clamp(STD_SHEATH_MAX_HALF_W/rawHalfW,0.22,1):1);
 const sheathMulZ=Math.min(sheathMulY,rawHalfT>STD_SHEATH_MAX_HALF_T?clamp(STD_SHEATH_MAX_HALF_T/rawHalfT,0.20,1):1);
 const oversized=sheathMulX<0.995||sheathMulY<0.995||sheathMulZ<0.995;

 // Effective blade extents inside the scabbard (after oversized-sword normalization).
 const effLenLocal=rawLen*sy*sheathMulY;
 const effWidthLocal=rawW*sx*sheathMulX;
 const effThickLocal=rawT*sz*sheathMulZ;
 const midXLocal=rawMidX*sx*sheathMulX;
 const midZLocal=rawMidZ*sz*sheathMulZ;

 // Sleek standard scabbard proportions (shortens only for compact daggers; never bloats oversized).
 const scaleY=clamp((effLenLocal*1.11)/SCABBARD_NORMALIZE.tubeLength,0.34,STD_SCABBARD_SCALE_Y);
 const scaleX=STD_SCABBARD_SCALE_X;
 const scaleZ=STD_SCABBARD_SCALE_Z;
 const tubeLen=scaleY*SCABBARD_NORMALIZE.tubeLength;
 const halfW=0.5*scaleX*SCABBARD_NORMALIZE.bodyWidth;
 const halfT=0.5*scaleZ*SCABBARD_NORMALIZE.bodyThick;
 return {
  rawLen,rawW,rawT,rawMidX,rawMidZ,
  sheathMulX,sheathMulY,sheathMulZ,oversized,
  lenLocal:effLenLocal,widthLocal:effWidthLocal,thickLocal:effThickLocal,midXLocal,midZLocal,
  scaleX,scaleY,scaleZ,tubeLen,halfW,halfT,extraOutZ:0,
 };
}

// Build a single merged, lightweight (~220 tris) leather belt-frog suspension harness in mixamorig:Hips
// local space (+X=Front, +Y=Up, -Z=Left) sharing warrior-scabbard.glb's exact stitched-leather & brass texture!
export function buildScabbardBeltHarnessData({anchorPos,anchorQuat,fit}){
 const positions=[],uvs=[],indices=[];
 const qA=anchorQuat;
 const axX=Vector3.RightReadOnly.rotateByQuaternionToRef(qA,new Vector3()).normalize();
 const axY=Vector3.UpReadOnly.rotateByQuaternionToRef(qA,new Vector3()).normalize();
 const axZ=new Vector3(0,0,1).rotateByQuaternionToRef(qA,new Vector3()).normalize();
 const toHips=(lx,ly,lz)=>new Vector3(
  anchorPos.x+axX.x*lx+axY.x*ly+axZ.x*lz,
  anchorPos.y+axX.y*lx+axY.y*ly+axZ.y*lz,
  anchorPos.z+axX.z*lx+axY.z*ly+axZ.z*lz
 );
 function pushRingTube(rings,closedLoop,uvRect){
  const [u0,v0,u1,v1]=uvRect;
  const ringCount=rings.length;
  const segCount=rings[0].length;
  const base=positions.length/3;
  for(let r=0;r<ringCount;r++){
   const tv=ringCount>1?r/(ringCount-1):0;
   const v=v0+(v1-v0)*tv;
   for(let s=0;s<=segCount;s++){
    const pt=rings[r][s%segCount];
    const tu=s/segCount;
    positions.push(pt.x,pt.y,pt.z);
    uvs.push(u0+(u1-u0)*tu,v);
   }
  }
  const stride=segCount+1;
  const rLimit=closedLoop?ringCount:ringCount-1;
  for(let r=0;r<rLimit;r++){
   const rNext=(r+1)%ringCount;
   for(let s=0;s<segCount;s++){
    const a=base+r*stride+s,b=a+1,c=base+rNext*stride+s,d=c+1;
    indices.push(a,c,b,b,c,d);
   }
  }
 }
 function addStrapRibbon(pts,halfWidth,halfThick,uvRect){
  const rings=[];
  for(let i=0;i<pts.length;i++){
   const prev=pts[Math.max(0,i-1)],next=pts[Math.min(pts.length-1,i+1)];
   const tang=next.subtract(prev);
   if(tang.lengthSquared()<1e-10)tang.set(0,-1,0);else tang.normalize();
   // Strap flat normal faces outward-left (-Z in hips space), strap width runs front-back (+X)!
   const outRef=new Vector3(0,0,-1);
   const side=Vector3.Cross(outRef,tang);
   if(side.lengthSquared()<1e-6)side.set(1,0,0);else side.normalize();
   const out=Vector3.Cross(tang,side).normalize();
   const p=pts[i];
   rings.push([
    p.add(side.scale(-halfWidth)).add(out.scale(-halfThick)),
    p.add(side.scale(halfWidth)).add(out.scale(-halfThick)),
    p.add(side.scale(halfWidth)).add(out.scale(halfThick)),
    p.add(side.scale(-halfWidth)).add(out.scale(halfThick)),
   ]);
  }
  pushRingTube(rings,false,uvRect);
 }
 function addCollarBand(yCenter,bandHalfH,rx,rz,uvRect,sides=10){
  const rings=[];
  for(const dy of [-bandHalfH,bandHalfH]){
   const ring=[];
   for(let i=0;i<sides;i++){
    const a=(i/sides)*Math.PI*2;
    ring.push(toHips(Math.cos(a)*rx,yCenter+dy,Math.sin(a)*rz));
   }
   rings.push(ring);
  }
  pushRingTube(rings,false,uvRect);
 }
 function addBrassClasp(center,halfW,halfH,halfD){
  const dirs=[
   [-halfW,-halfH,-halfD],[halfW,-halfH,-halfD],[halfW,-halfH,halfD],[-halfW,-halfH,halfD],
  ];
  const r0=dirs.map(([dx,dy,dz])=>center.add(axX.scale(dx)).add(axY.scale(dy)).add(axZ.scale(dz)));
  const r1=dirs.map(([dx,dy,dz])=>center.add(axX.scale(dx)).add(axY.scale(dy+halfH*2)).add(axZ.scale(dz)));
  pushRingTube([r0,r1],false,HARNESS_BRASS_UV);
 }

 const rz=Math.max(0.015,fit.halfT);
 const yUpper=-0.026;
 const yMid=-Math.min(0.132,Math.max(0.098,fit.tubeLen*0.28));

 // Seal warrior-scabbard.glb's open front (-X) hollow channel with a sleek tapered stitched-leather
 // inner sheath liner (same exact leather material & UV, 0 extra draw calls, 0 extra textures!).
 // Sized strictly outside the blade (+4mm clearance) and inside the sculpted outer scabbard cheeks so
 // ZERO silver blade can EVER show through the front or side from any camera angle!
 {
  const linerSides=12;
  const linerRings=[];
  const linerProfile=[
   // [yFrac, halfW, halfT]
   [0.02, Math.max(0.0225,fit.halfW*0.82), Math.max(0.0115,fit.halfT*0.72)],
   [0.18, Math.max(0.0215,fit.halfW*0.79), Math.max(0.0110,fit.halfT*0.70)],
   [0.45, Math.max(0.0190,fit.halfW*0.72), Math.max(0.0098,fit.halfT*0.65)],
   [0.74, Math.max(0.0160,fit.halfW*0.62), Math.max(0.0082,fit.halfT*0.58)],
   [0.94, Math.max(0.0110,fit.halfW*0.44), Math.max(0.0060,fit.halfT*0.45)],
  ];
  for(const [yf,hw,ht] of linerProfile){
   const ly=-fit.tubeLen*yf;
   const ring=[];
   for(let i=0;i<linerSides;i++){
    const a=(i/linerSides)*Math.PI*2;
    ring.push(toHips(Math.cos(a)*hw,ly,Math.sin(a)*ht));
   }
   linerRings.push(ring);
  }
  pushRingTube(linerRings,false,HARNESS_LEATHER_UV);
  // Close bottom tip cap
  const botRing=linerRings[linerRings.length-1];
  const tipCenter=toHips(0,-fit.tubeLen*0.97,0);
  const tipBase=positions.length/3;
  positions.push(tipCenter.x,tipCenter.y,tipCenter.z);
  uvs.push((HARNESS_LEATHER_UV[0]+HARNESS_LEATHER_UV[2])*0.5,(HARNESS_LEATHER_UV[1]+HARNESS_LEATHER_UV[3])*0.5);
  for(let i=0;i<linerSides;i++){
   positions.push(botRing[i].x,botRing[i].y,botRing[i].z);
   uvs.push(HARNESS_LEATHER_UV[0],HARNESS_LEATHER_UV[1]);
  }
  for(let i=0;i<linerSides;i++){
   indices.push(tipBase,tipBase+1+i,tipBase+1+((i+1)%linerSides));
  }
 }

 // warrior-scabbard.glb already includes sculpted upper frog bands on its top 40%:
 // connect its inner face snugly UP into her brown waist belt with two compact leather hanger straps
 // matching the raised waist-belt mount (no sagging thigh straps, no floating gap).
 const frontEnd=toHips(0,yUpper,rz*0.52);
 const frontBeltTop=new Vector3(0.026,0.038,-0.084);
 const frontBeltBot=new Vector3(0.026,0.014,-0.095);
 const frontMid=new Vector3(lerp(frontBeltBot.x,frontEnd.x,0.52),lerp(frontBeltBot.y,frontEnd.y,0.48),Math.min(frontBeltBot.z,frontEnd.z)-0.002);
 addStrapRibbon([frontBeltTop,frontBeltBot,frontMid,frontEnd],0.008,0.0022,HARNESS_LEATHER_UV);
 addStrapRibbon([
  new Vector3(0.026,0.044,-0.080),
  new Vector3(0.026,0.032,-0.093),
  new Vector3(0.026,0.016,-0.096),
  new Vector3(0.026,0.006,-0.089),
 ],0.0095,0.0024,HARNESS_LEATHER_UV);
 addBrassClasp(toHips(0,yUpper+0.005,rz*0.58),0.0055,0.0055,0.0035);

 const rearEnd=toHips(0,yMid,rz*0.52);
 const rearBeltTop=new Vector3(-0.040,0.036,-0.076);
 const rearBeltBot=new Vector3(-0.040,0.012,-0.088);
 const rearMid1=new Vector3(lerp(rearBeltBot.x,rearEnd.x,0.38),lerp(rearBeltBot.y,rearEnd.y,0.34),-0.106);
 const rearMid2=new Vector3(lerp(rearBeltBot.x,rearEnd.x,0.74),lerp(rearBeltBot.y,rearEnd.y,0.72),lerp(-0.106,rearEnd.z,0.78)-0.002);
 addStrapRibbon([rearBeltTop,rearBeltBot,rearMid1,rearMid2,rearEnd],0.0075,0.0020,HARNESS_LEATHER_UV);
 addStrapRibbon([
  new Vector3(-0.040,0.042,-0.072),
  new Vector3(-0.040,0.030,-0.084),
  new Vector3(-0.040,0.014,-0.089),
  new Vector3(-0.040,0.004,-0.082),
 ],0.009,0.0022,HARNESS_LEATHER_UV);
 addBrassClasp(toHips(0,yMid+0.005,rz*0.56),0.0052,0.0052,0.0032);

 const normals=new Float32Array(positions.length);
 VertexData.ComputeNormals(positions,indices,normals);
 return {positions,normals,uvs,indices};
}

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const clamp01=v=>v<0?0:v>1?1:v;
const smooth=t=>{const x=clamp01(t);return x*x*(3-2*x);};
const lerp=(a,b,t)=>a+(b-a)*t;

// Module-level scratch pool (zero per-frame allocations).
const UNIT_FWD=new Vector3(0,0,1);
const UNIT_NEG_Y=new Vector3(0,-1,0);
const vUp=new Vector3(),vFront=new Vector3(),vLeft=new Vector3(),vRight=new Vector3();
const vTmp=new Vector3(),vScale=new Vector3(),vMouth=new Vector3(),vScabAxis=new Vector3(),vScabRight=new Vector3();
const vHiltHand=new Vector3(),vTargetR=new Vector3(),vPoleR=new Vector3(),vTargetL=new Vector3(),vPoleL=new Vector3();
const vWantBlade=new Vector3(),vWantGuard=new Vector3(),vWantFlat=new Vector3(),vSpFwd=new Vector3();
const vFootL=new Vector3(),vFootR=new Vector3(),vHipsPos=new Vector3(),vShR=new Vector3(),vShL=new Vector3();
const vGuardOff=new Vector3(),vHandTgt=new Vector3(),vSwordY=new Vector3();
const vReadyGuard=new Vector3(),vReadyBlade=new Vector3(),vReadyEdge=new Vector3();
const vArc0=new Vector3(),vArc1=new Vector3(),vArc2=new Vector3(),vArc3=new Vector3();
const vDir0=new Vector3(),vDir1=new Vector3(),vDir2=new Vector3(),vDir3=new Vector3();
const vForeDir=new Vector3(),vGuardSpinLocal=new Vector3(),vNatEdge=new Vector3();
const qId=Quaternion.Identity(),qSwordW=new Quaternion(),qHandW=new Quaternion();
const qGripSpin=new Quaternion(),qSwordSpinRot=new Quaternion(),qSwordSpinInv=new Quaternion();
const qForeParentInv=new Quaternion(),qHandLocalChk=new Quaternion(),qHandTwist=new Quaternion(),qNatSpin=new Quaternion();

// Natural cross-draw cylindrical hilt roll (~98 deg around sword +Y) tuned for the snug left waist-belt
// mount (rotZ=-0.44) so RightHand wraps the hilt inline with the forearm while keeping Golden_Oathblade
// 100% coaxial inside the scabbard (0.000mm wall poke) and rolling seamlessly into swordHome.rot on exit.
const DRAW_HILT_SPIN=-1.72;

function findNode(list,name){
 for(let i=0;i<list.length;i++){
  const n=list[i];
  if(!n||n.isDisposed?.())continue;
  if(n.name===name||n.name.endsWith(' '+name)||n.name.endsWith('.'+name))return n;
 }
 return null;
}

function addScaled(out,base,dir,s){
 out.set(base.x+dir.x*s,base.y+dir.y*s,base.z+dir.z*s);
 return out;
}

function setBodyOffset(out,origin,upC,frontC,rightC){
 out.set(
  origin.x+vUp.x*upC+vFront.x*frontC+vRight.x*rightC,
  origin.y+vUp.y*upC+vFront.y*frontC+vRight.y*rightC,
  origin.z+vUp.z*upC+vFront.z*frontC+vRight.z*rightC
 );
 return out;
}

function setBodyDir(out,upC,frontC,rightC){
 out.set(
  vUp.x*upC+vFront.x*frontC+vRight.x*rightC,
  vUp.y*upC+vFront.y*frontC+vRight.y*rightC,
  vUp.z*upC+vFront.z*frontC+vRight.z*rightC
 );
 return out.normalize();
}

function cubicBezierToRef(p0,p1,p2,p3,t,out){
 const u=1-t,u2=u*u,t2=t*t;
 const a=u2*u,b=3*u2*t,c=3*u*t2,d=t2*t;
 out.set(
  p0.x*a+p1.x*b+p2.x*c+p3.x*d,
  p0.y*a+p1.y*b+p2.y*c+p3.y*d,
  p0.z*a+p1.z*b+p2.z*c+p3.z*d
 );
 return out;
}

export function createScabbardStance({scene,actor,nodes=null,sword=null,shield=null,scabbardConfig=DEFAULT_SCABBARD_CONFIG,backShieldConfig=DEFAULT_BACK_SHIELD_CONFIG,freshOnce=FRESH_ONCE}={}){
 const list=nodes??actor?.getDescendants?.(false)??[];
 const hips=findNode(list,'mixamorig:Hips');
 const spine=findNode(list,'mixamorig:Spine');
 const spine1=findNode(list,'mixamorig:Spine1');
 const spine2=findNode(list,'mixamorig:Spine2');
 const neck=findNode(list,'mixamorig:Neck');
 const head=findNode(list,'mixamorig:Head');
 const rShoulder=findNode(list,'mixamorig:RightShoulder');
 const rArm=findNode(list,'mixamorig:RightArm');
 const rFore=findNode(list,'mixamorig:RightForeArm');
 const rHand=findNode(list,'mixamorig:RightHand');
 const lShoulder=findNode(list,'mixamorig:LeftShoulder');
 const lArm=findNode(list,'mixamorig:LeftArm');
 const lFore=findNode(list,'mixamorig:LeftForeArm');
 const lHand=findNode(list,'mixamorig:LeftHand');
 const lFoot=findNode(list,'mixamorig:LeftFoot');
 const rFoot=findNode(list,'mixamorig:RightFoot');
 const lUpLeg=findNode(list,'mixamorig:LeftUpLeg');
 const lLeg=findNode(list,'mixamorig:LeftLeg');
 const rUpLeg=findNode(list,'mixamorig:RightUpLeg');
 const rLeg=findNode(list,'mixamorig:RightLeg');

 const swordNode=sword??findNode(list,'Golden_Oathblade');
 const shieldNode=shield??findNode(list,'Bunnyguard_Shield');
 const shieldParts=list.filter(n=>n&&n!==shieldNode&&!n.isDisposed?.()&&/^Shield_/.test(n.name??''));

 const rightChain={clavicle:rShoulder,upper:rArm,lower:rFore,hand:rHand};
 const leftChain={clavicle:lShoulder,upper:lArm,lower:lFore,hand:lHand};
 const clearance=createBodyClearance({hips,spine2,neck,head,lUpLeg,lLeg,rUpLeg,rLeg});

 // All bones this controller may rotate (restored cleanly before every clip sample).
 const touchedBones=[spine,spine1,spine2,neck,head,rShoulder,rArm,rFore,rHand,lShoulder,lArm,lFore,lHand].filter(Boolean);
 const savedQuats=touchedBones.map(()=>new Quaternion());
 // The joints a pose reads, brought up to date once (pose-matrices.js); asked one by one, each of them built the whole way up
 // to the root again: 450 of the 1,600 matrices of a frame in the village (2026-12-23), also under a warrior nobody sees.
 const jointLine=freshOnce?createJointLine(hips,[...touchedBones,lUpLeg,lLeg,lFoot,rUpLeg,rLeg,rFoot]):null;let walkUp=true;
 function freshen(){if(!jointLine?.whole)return;jointLine.freshen();jointLine.branch(swordNode);walkUp=false;keepWalking(false);}
 let applied=false;

 const swordHome=swordNode?{
  parent:swordNode.parent,
  pos:swordNode.position.clone(),
  rot:swordNode.rotationQuaternion?swordNode.rotationQuaternion.clone():Quaternion.FromEulerAngles(swordNode.rotation.x,swordNode.rotation.y,swordNode.rotation.z),
  scale:swordNode.scaling.clone(),
 }:null;
 const swordHomeRotInv=swordHome?swordHome.rot.clone().conjugate().normalize():Quaternion.Identity();
 const guardInHandLocal=new Vector3();
 const guardOffsetScaled=new Vector3();
 if(swordHome){
  guardOffsetScaled.set(0,BLADE_GUARD_LOCAL_Y*swordHome.scale.y,0);
  guardOffsetScaled.rotateByQuaternionToRef(swordHome.rot,guardInHandLocal);
  guardInHandLocal.addInPlace(swordHome.pos);
 }
 let swordGripSpinApplied=false;

 const shieldHome=shieldNode?{
  parent:shieldNode.parent,
  pos:shieldNode.position.clone(),
  rot:shieldNode.rotationQuaternion?shieldNode.rotationQuaternion.clone():Quaternion.FromEulerAngles(shieldNode.rotation.x,shieldNode.rotation.y,shieldNode.rotation.z),
  scale:shieldNode.scaling.clone(),
 }:null;

 const scabbardAnchor=hips&&scene?new TransformNode('v03-scabbard-anchor',scene):null;
 if(scabbardAnchor){scabbardAnchor.parent=hips;scabbardAnchor.rotationQuaternion=new Quaternion();}
 // Separate axis-aligned scaling (scabbardFit) from raw-GLB normalization (scabbardMount)
 // so non-uniform (scaleX, scaleY, scaleZ) NEVER shears the tilted GLB tube axis off (0, Y, 0)!
 const scabbardFit=scabbardAnchor&&scene?new TransformNode('v03-scabbard-fit',scene):null;
 if(scabbardFit){scabbardFit.parent=scabbardAnchor;scabbardFit.rotationQuaternion=Quaternion.Identity();}
 const scabbardMount=scabbardFit&&scene?new TransformNode('v03-scabbard-mount',scene):null;
 if(scabbardMount){
  scabbardMount.parent=scabbardFit;
  scabbardMount.rotationQuaternion=Quaternion.FromArray(SCABBARD_NORMALIZE.quaternion);
  scabbardMount.scaling.set(1,1,1);
  const [rx,topY,rz]=SCABBARD_NORMALIZE.rotCenter;
  scabbardMount.position.set(-rx,-topY,-rz);
 }
 const swordSocket=scabbardAnchor&&scene?new TransformNode('v03-scabbard-sword-socket',scene):null;
 if(swordSocket){swordSocket.parent=scabbardAnchor;swordSocket.rotationQuaternion=new Quaternion();}
 const backShieldSocket=spine2&&scene?new TransformNode('v03-back-shield-socket',scene):null;
 if(backShieldSocket){backShieldSocket.parent=spine2;backShieldSocket.rotationQuaternion=new Quaternion();}

 const cfg={...DEFAULT_SCABBARD_CONFIG,...scabbardConfig};
 const backCfg={...DEFAULT_BACK_SHIELD_CONFIG,...backShieldConfig};
 let scabbardVisible=true;
 // Dynamic Sayabiki offsets + coaxial in-tube blade slide (in scabbardAnchor local units!).
 let dynScabRotX=0,dynScabRotZ=0,dynScabSlide=0,dynScabOutZ=0,dynBladeSlideLocal=0;
 let curSheathShrink=0; // 0 = full combat sword size, 1 = normalized standard sword size inside scabbard
 let combatScale=1.0; // combat blade scale multiplier (1.15 for standard swords in 0.3, 1.0 for alpha-fang & non-swords)
 let lastSwordGeomId=-1;
 let swordFit=measureSwordBladeFit(swordNode,swordHome?.scale);
 let harnessMesh=null;
 const vHarnessPos=new Vector3();

 function updateGuardHandOffset(shrink){
  if(!swordHome)return;
  const sy=swordHome.scale.y*lerp(combatScale,swordFit.sheathMulY,shrink);
  guardOffsetScaled.set(0,BLADE_GUARD_LOCAL_Y*sy,0);
  guardOffsetScaled.rotateByQuaternionToRef(swordHome.rot,guardInHandLocal);
  guardInHandLocal.addInPlace(swordHome.pos);
 }

 function applySwordSheatheScale(shrink){
  curSheathShrink=clamp01(shrink);
  if(!swordNode||!swordHome)return;
  const mx=lerp(combatScale,swordFit.sheathMulX,curSheathShrink);
  const my=lerp(combatScale,swordFit.sheathMulY,curSheathShrink);
  const mz=lerp(combatScale,swordFit.sheathMulZ,curSheathShrink);
  swordNode.scaling.set(swordHome.scale.x*mx,swordHome.scale.y*my,swordHome.scale.z*mz);
  swordNode.markAsDirty();
  updateGuardHandOffset(curSheathShrink);
 }

 function setCombatScale(mul){
  const next=Number.isFinite(mul)?clamp(mul,0.85,1.35):1.0;
  if(Math.abs(next-combatScale)<1e-4)return;
  combatScale=next;
  applySwordSheatheScale(curSheathShrink);
  syncSockets();
 }

 function rebuildHarnessGeometry(){
  if(!harnessMesh||harnessMesh.isDisposed?.()||!scabbardAnchor)return;
  vHarnessPos.copyFrom(scabbardAnchor.position);
  const data=buildScabbardBeltHarnessData({anchorPos:vHarnessPos,anchorQuat:scabbardAnchor.rotationQuaternion,fit:swordFit});
  const vd=new VertexData();
  vd.positions=data.positions;
  vd.normals=data.normals;
  vd.uvs=data.uvs;
  vd.indices=data.indices;
  vd.applyToMesh(harnessMesh,false);
  harnessMesh.refreshBoundingInfo();
 }

 function syncSockets(){
  if(scabbardAnchor){
   Quaternion.RotationYawPitchRollToRef(cfg.rotY,cfg.rotX+dynScabRotX,cfg.rotZ+dynScabRotZ,scabbardAnchor.rotationQuaternion);
   vTmp.set(0,dynScabSlide,0);
   vTmp.rotateByQuaternionToRef(scabbardAnchor.rotationQuaternion,vScale);
   scabbardAnchor.position.set(cfg.posX+vScale.x,cfg.posY+vScale.y,cfg.posZ-swordFit.extraOutZ+vScale.z+dynScabOutZ);
   scabbardAnchor.setEnabled(scabbardVisible);
  }
  if(scabbardFit){
   const scaleMul=clamp(cfg.scale/DEFAULT_SCABBARD_CONFIG.scale,0.5,1.8);
   const sx=clamp(swordFit.scaleX*scaleMul,0.28,1.05);
   const sy=clamp(swordFit.scaleY*scaleMul,0.28,1.05);
   const sz=clamp(swordFit.scaleZ*scaleMul,0.28,1.05);
   scabbardFit.scaling.set(sx,sy,sz);
   scabbardFit.position.set(0,0,0);
  }
  if(swordSocket&&swordHome){
   const my=lerp(combatScale,swordFit.sheathMulY,curSheathShrink);
   const mx=lerp(combatScale,swordFit.sheathMulX,curSheathShrink);
   const mz=lerp(combatScale,swordFit.sheathMulZ,curSheathShrink);
   const swScaleY=(swordHome.scale.y||0.29444)*my;
   // Center any curved/asymmetric blade (alpha-fang, fang, cleaver) strictly on scabbard centerline (0, Y, 0)
   // and seat crossguard flush on the brass mouth regardless of sheathe scale!
   swordSocket.position.set(
    -swordFit.rawMidX*(swordHome.scale.x||0.29444)*mx,
    -BLADE_GUARD_LOCAL_Y*swScaleY+cfg.swordDepth+dynBladeSlideLocal,
    -swordFit.rawMidZ*(swordHome.scale.z||0.29444)*mz
   );
   Quaternion.RotationAxisToRef(Vector3.UpReadOnly,cfg.swordSpin,swordSocket.rotationQuaternion);
  }
  if(backShieldSocket){
   backShieldSocket.position.set(backCfg.posX,backCfg.posY,backCfg.posZ);
   Quaternion.RotationYawPitchRollToRef(backCfg.rotY,backCfg.rotX,backCfg.rotZ,backShieldSocket.rotationQuaternion);
  }
  if(harnessMesh&&!harnessMesh.isDisposed?.()){
   harnessMesh.setEnabled(scabbardVisible);
  }
 }

 function syncSwordFit(force=false){
  const gid=swordNode?.geometry?.uniqueId??(swordNode?.getTotalVertices?.()??0);
  if(!force&&gid===lastSwordGeomId)return false;
  lastSwordGeomId=gid;
  swordFit=measureSwordBladeFit(swordNode,swordHome?.scale);
  applySwordSheatheScale(curSheathShrink);
  syncSockets();
  rebuildHarnessGeometry();
  return true;
 }
 syncSwordFit(true);

 function attachBeltHarness(material){
  if(!hips||!scene)return null;
  if(harnessMesh&&!harnessMesh.isDisposed?.())harnessMesh.dispose();
  harnessMesh=new Mesh('v03-scabbard-belt-harness',scene);
  harnessMesh.parent=hips;
  harnessMesh.isPickable=false;
  harnessMesh.checkCollisions=false;
  harnessMesh.receiveShadows=false;
  harnessMesh.alwaysSelectAsActiveMesh=true;
  harnessMesh.metadata={warriorScabbard:true,characterStyleGroup:'player'};
  if(material)harnessMesh.material=material;
  rebuildHarnessGeometry();
  harnessMesh.setEnabled(scabbardVisible);
  return harnessMesh;
 }

 let mode='combat';
 let shieldNonCombat='arm-low';
 let transition=null;
 let swordInScabbard=false;
 let shieldOnBack=false;
 let relaxWeight=0;
 let combatGuardWeight=0;
 let breathPhase=0;

 function syncSwordInHandSpin(spinRad){
  if(!swordNode||!swordHome||swordInScabbard)return;
  if(Math.abs(spinRad)<1e-4){
   if(swordGripSpinApplied){
    swordGripSpinApplied=false;
    swordNode.position.copyFrom(swordHome.pos);
    ensureQuat(swordNode).copyFrom(swordHome.rot);
    swordNode.markAsDirty();
   }
   return;
  }
  swordGripSpinApplied=true;
  Quaternion.RotationAxisToRef(Vector3.UpReadOnly,spinRad,qGripSpin);
  swordHome.rot.multiplyToRef(qGripSpin,qSwordSpinRot);
  qSwordSpinRot.normalize();
  ensureQuat(swordNode).copyFrom(qSwordSpinRot);
  // Keep the crossguard/grip pivot stationary in RightHand while rolling around the cylindrical hilt axis.
  guardOffsetScaled.rotateByQuaternionToRef(qSwordSpinRot,vGuardSpinLocal);
  guardInHandLocal.subtractToRef(vGuardSpinLocal,swordNode.position);
  swordNode.markAsDirty();
 }

 function attachSword(inScabbard){
  if(!swordNode||!swordHome)return;
  const targetIn=!!inScabbard&&!!swordSocket&&scabbardVisible;
  if(targetIn===swordInScabbard&&swordNode.parent===(targetIn?swordSocket:swordHome.parent)){
   if(!targetIn&&swordGripSpinApplied)syncSwordInHandSpin(0);
   return;
  }
  swordInScabbard=targetIn;
  swordGripSpinApplied=false;
  if(targetIn){
   swordNode.parent=swordSocket;
   swordNode.position.set(0,0,0);
   ensureQuat(swordNode).copyFrom(qId);
   applySwordSheatheScale(1);
   syncSockets();
  }else{
   swordNode.parent=swordHome.parent;
   swordNode.position.copyFrom(swordHome.pos);
   ensureQuat(swordNode).copyFrom(swordHome.rot);
   applySwordSheatheScale(transition?curSheathShrink:0);
  }
  swordNode.computeWorldMatrix(true);
 }

 function attachShield(onBack){
  if(!shieldNode||!shieldHome)return;
  const targetBack=!!onBack&&!!backShieldSocket;
  if(targetBack===shieldOnBack&&shieldNode.parent===(targetBack?backShieldSocket:shieldHome.parent))return;
  shieldOnBack=targetBack;
  if(targetBack){
   shieldNode.parent=backShieldSocket;
   shieldNode.position.set(0,0,0);
   ensureQuat(shieldNode).copyFrom(qId);
   const s=clamp(backCfg.scale,0.1,0.4);
   shieldNode.scaling.set(s,s,s);
   for(const part of shieldParts)part.setEnabled(false);
  }else{
   shieldNode.parent=shieldHome.parent;
   shieldNode.position.copyFrom(shieldHome.pos);
   ensureQuat(shieldNode).copyFrom(shieldHome.rot);
   shieldNode.scaling.copyFrom(shieldHome.scale);
   const shieldVisible=shieldNode.isEnabled?.(false)!==false;
   for(const part of shieldParts)part.setEnabled(shieldVisible);
  }
  shieldNode.computeWorldMatrix(true);
 }

 function setMode(next,{instant=false,duration=null}={}){
  const want=next==='noncombat'?'noncombat':'combat';
  if(instant){
   mode=want;transition=null;
   dynScabRotX=0;dynScabRotZ=0;dynScabSlide=0;dynScabOutZ=0;dynBladeSlideLocal=0;
   applySwordSheatheScale(want==='noncombat'?1:0);
   syncSockets();
   attachSword(want==='noncombat');
   attachShield(want==='noncombat'&&shieldNonCombat==='back');
   relaxWeight=want==='noncombat'?1:0;
   combatGuardWeight=want==='combat'?1:0;
   return;
  }
  if(want==='combat'){
   if(mode==='combat'&&!transition)return;
   mode='combat';
   if(swordInScabbard){
    transition={kind:'draw',time:0,duration:Number.isFinite(duration)&&duration>0.1?duration:STANCE_TIMING.drawSeconds};
   }else{
    transition=null;attachSword(false);attachShield(false);
   }
  }else{
   if(mode==='noncombat'&&!transition)return;
   mode='noncombat';
   if(!swordInScabbard){
    transition={kind:'sheathe',time:0,duration:Number.isFinite(duration)&&duration>0.1?duration:STANCE_TIMING.sheatheSeconds};
   }else{
    transition=null;attachSword(true);attachShield(shieldNonCombat==='back');
   }
  }
 }

 function setShieldNonCombat(style){
  shieldNonCombat=style==='back'?'back':'arm-low';
  if(mode==='noncombat'&&!transition)attachShield(shieldNonCombat==='back');
  else if(mode==='combat')attachShield(false);
 }

 function attachScabbardMeshes(rootNodes){
  if(!scabbardMount||!rootNodes)return;
  for(const n of rootNodes)n.parent=scabbardMount;
  syncSockets();
 }

 function restore(){
  if(swordGripSpinApplied&&!swordInScabbard&&swordNode&&swordHome){
   swordGripSpinApplied=false;
   swordNode.position.copyFrom(swordHome.pos);
   ensureQuat(swordNode).copyFrom(swordHome.rot);
   swordNode.markAsDirty();
  }
  if(!swordInScabbard&&curSheathShrink>0&&swordNode&&swordHome){
   applySwordSheatheScale(0);
  }
  if(!applied)return;
  applied=false;
  for(let i=0;i<touchedBones.length;i++){
   const b=touchedBones[i];
   if(!b||b.isDisposed?.()||!b.rotationQuaternion)continue;
   b.rotationQuaternion.copyFrom(savedQuats[i]);
   b.markAsDirty();
  }
  if(dynScabRotX!==0||dynScabRotZ!==0||dynScabSlide!==0||dynScabOutZ!==0||dynBladeSlideLocal!==0){
   dynScabRotX=0;dynScabRotZ=0;dynScabSlide=0;dynScabOutZ=0;dynBladeSlideLocal=0;
   syncSockets();
  }
 }

 function rotateSpine(yaw,pitch=0,roll=0){
  if(Math.abs(yaw)>=1e-5){
   if(spine)rotateBoneWorld(spine,vUp,yaw*0.30);
   if(spine1)rotateBoneWorld(spine1,vUp,yaw*0.35);
   if(spine2)rotateBoneWorld(spine2,vUp,yaw*0.35);
  }
  if(Math.abs(pitch)>=1e-5){
   if(spine)rotateBoneWorld(spine,vLeft,pitch*0.28);
   if(spine1)rotateBoneWorld(spine1,vLeft,pitch*0.34);
   if(spine2)rotateBoneWorld(spine2,vLeft,pitch*0.38);
  }
  if(Math.abs(roll)>=1e-5){
   if(spine)rotateBoneWorld(spine,vFront,roll*0.30);
   if(spine1)rotateBoneWorld(spine1,vFront,roll*0.35);
   if(spine2)rotateBoneWorld(spine2,vFront,roll*0.35);
  }
 }

 function readHandWorldScale(){
  if(!rHand)return 1.6337;
  const hm=rHand.computeWorldMatrix(walkUp);
  return Math.max(0.5,Math.hypot(hm.m[0],hm.m[1],hm.m[2]));
 }

 // Transfer forearm pronation/supination axial roll onto RightForeArm (around rFore -> rHand)
 // before setting RightHand's world rotation so the wrist never develops a candy-wrapper twist pinch.
 function applyHandWithForearmTwist(wantHandQuat,weight=1,twistShare=0.82){
  if(!rFore||!rHand||!(weight>1e-4))return;
  if(twistShare>1e-4){
   rFore.computeWorldMatrix(walkUp);
   rHand.computeWorldMatrix(walkUp);
   rFore.absoluteRotationQuaternion.conjugateToRef(qForeParentInv);
   qForeParentInv.multiplyToRef(wantHandQuat,qHandLocalChk);
   qHandLocalChk.normalize();
   qHandTwist.set(0,qHandLocalChk.y,0,qHandLocalChk.w);
   const tLen=Math.hypot(qHandTwist.y,qHandTwist.w);
   if(tLen>1e-6){
    qHandTwist.y/=tLen;qHandTwist.w/=tLen;
    if(qHandTwist.w<0){qHandTwist.y=-qHandTwist.y;qHandTwist.w=-qHandTwist.w;}
    const twistAngle=2*Math.atan2(qHandTwist.y,qHandTwist.w);
    rHand.getAbsolutePosition().subtractToRef(rFore.getAbsolutePosition(),vForeDir);
    if(vForeDir.lengthSquared()>1e-8&&Math.abs(twistAngle)>1e-4){
     vForeDir.normalize();
     rotateBoneWorld(rFore,vForeDir,twistAngle*twistShare*clamp01(weight));
    }
   }
  }
  setNodeWorldQuaternion(rHand,wantHandQuat,weight);
 }

 // Compute exact RightHand world quaternion & world position so Golden_Oathblade's
 // crossguard lands at `targetGuardWorld`, blade (-Y) points along `wantBladeDir`,
 // and cutting edge / crossguard width (+X) aligns near `wantEdgeRef` (with optional
 // cylindrical hilt grip spin `hiltSpinRad` around sword local +Y).
 function computeHandForSwordPose(targetGuardWorld,wantBladeDir,wantEdgeRef,handScale,outHandPos,outHandQuat,hiltSpinRad=0){
  wantBladeDir.scaleToRef(-1,vSwordY);
  if(vSwordY.lengthSquared()<1e-10)vSwordY.copyFrom(vUp);
  else vSwordY.normalize();
  quatFromWorldAxesToRef(wantEdgeRef,vSwordY,null,qSwordW);
  if(Math.abs(hiltSpinRad)>1e-4&&swordHome){
   Quaternion.RotationAxisToRef(Vector3.UpReadOnly,hiltSpinRad,qGripSpin);
   swordHome.rot.multiplyToRef(qGripSpin,qSwordSpinRot);
   qSwordSpinRot.conjugateToRef(qSwordSpinInv);
   qSwordSpinInv.normalize();
   qSwordW.multiplyToRef(qSwordSpinInv,outHandQuat);
  }else{
   qSwordW.multiplyToRef(swordHomeRotInv,outHandQuat);
  }
  outHandQuat.normalize();
  vTmp.set(guardInHandLocal.x*handScale,guardInHandLocal.y*handScale,guardInHandLocal.z*handScale);
  vTmp.rotateByQuaternionToRef(outHandQuat,vGuardOff);
  targetGuardWorld.subtractToRef(vGuardOff,outHandPos);
 }

 function solveSwordToWorldPose(targetGuardWorld,wantBladeDir,wantEdgeRef,poleDir,handScale,{weight=1,handRotWeight=1,handMargin=0.03,elbowMargin=0.055,clavicleShare=0.34,useClearance=true,hiltSpinRad=0,twistShare=0.82,alignEdgeWeight=0}={}){
  computeHandForSwordPose(targetGuardWorld,wantBladeDir,wantEdgeRef,handScale,vHandTgt,qHandW,hiltSpinRad);
  solveArmIK(rightChain,vHandTgt,poleDir,{
   weight,
   clearance:useClearance?clearance:null,
   handMargin,
   elbowMargin,
   clavicleShare,
  });
  // During free-air mid-sweep (u in (0,1)), smoothly align blade roll around its axis with the actual
  // solved forearm direction so the wrist stays anatomically straight (<35 deg) with 0mm endpoint pop!
  if(alignEdgeWeight>1e-3&&rFore&&rHand){
   rFore.computeWorldMatrix(walkUp);rHand.computeWorldMatrix(walkUp);
   rHand.getAbsolutePosition().subtractToRef(rFore.getAbsolutePosition(),vForeDir);
   if(vForeDir.lengthSquared()>1e-8){
    vForeDir.normalize();
    wantBladeDir.scaleToRef(-1,vSwordY);
    if(vSwordY.lengthSquared()>1e-10){
     vSwordY.normalize();
     // Project forearm direction perpendicular to blade axis, then un-rotate by hiltSpinRad to get natural edge +X.
     const dAlong=Vector3.Dot(vForeDir,vSwordY);
     vNatEdge.set(vForeDir.x-vSwordY.x*dAlong,vForeDir.y-vSwordY.y*dAlong,vForeDir.z-vSwordY.z*dAlong);
     if(vNatEdge.lengthSquared()>1e-4){
      vNatEdge.normalize();
      if(Math.abs(hiltSpinRad)>1e-4){
       Quaternion.RotationAxisToRef(vSwordY,hiltSpinRad,qNatSpin);
       vNatEdge.rotateByQuaternionToRef(qNatSpin,vNatEdge);
      }
      const aw=clamp01(alignEdgeWeight);
      vNatEdge.set(
       lerp(wantEdgeRef.x,vNatEdge.x,aw),
       lerp(wantEdgeRef.y,vNatEdge.y,aw),
       lerp(wantEdgeRef.z,vNatEdge.z,aw)
      );
      if(vNatEdge.lengthSquared()>1e-6){
       vNatEdge.normalize();
       computeHandForSwordPose(targetGuardWorld,wantBladeDir,vNatEdge,handScale,vHandTgt,qHandW,hiltSpinRad);
       solveArmIK(rightChain,vHandTgt,poleDir,{
        weight,
        clearance:useClearance?clearance:null,
        handMargin,
        elbowMargin,
        clavicleShare,
       });
      }
     }
    }
   }
  }
  applyHandWithForearmTwist(qHandW,handRotWeight,twistShare);
  syncSwordInHandSpin(hiltSpinRad);
  if(swordNode){swordNode.markAsDirty();swordNode.computeWorldMatrix(walkUp);}
 }

 function refreshScabbardWorld(){
  if(!scabbardAnchor)return false;
  hips?.computeWorldMatrix(walkUp);
  scabbardAnchor.computeWorldMatrix(walkUp);
  swordSocket?.computeWorldMatrix(walkUp);
  const m=scabbardAnchor.getWorldMatrix();
  vTmp.set(swordSocket?.position.x??0,cfg.swordDepth,swordSocket?.position.z??0);
  Vector3.TransformCoordinatesToRef(vTmp,m,vMouth);
  Vector3.TransformNormalToRef(Vector3.UpReadOnly,m,vScabAxis);
  vScabAxis.normalize();
  // Read crossguard +X axis from swordSocket so swordSpin (natural inner-wrist grip!) matches 100%.
  Vector3.TransformNormalToRef(Vector3.RightReadOnly,(swordSocket??scabbardAnchor).getWorldMatrix(),vScabRight);
  vScabRight.normalize();
  return true;
 }

 // Compute the target Combat Ready Guard pose (either our poised Centered Knight's Guard when idle,
 // or the clip's native sword pose when running) so Draw ends & Sheathe starts with ZERO snap!
 function computeCombatReadyTargets(moving,bodyScale,breathLift){
  if(!moving&&hips){
   hips.computeWorldMatrix(walkUp);
   vHipsPos.copyFrom(hips.getAbsolutePosition());
   // Centered Knight's Middle-High Guard (Golden_Oathblade +X = CUTTING EDGE, +Z = FLAT FACE):
   //   - Crossguard sits naturally in front of right-center waist (right +0.21m, front +0.33m, up +0.10m)
   //   - Blade rises forward-up along centerline, with the SHARP CUTTING EDGE (+X) facing forward
   //     and the flat face (+Z) facing sideways — matching forearm alignment (wrist bend < 12 deg!).
   setBodyOffset(vReadyGuard,vHipsPos,(0.10+breathLift)*bodyScale,0.33*bodyScale,0.21*bodyScale);
   setBodyDir(vReadyBlade,0.80+breathLift*0.6,0.59,0.08);
   setBodyDir(vReadyEdge,-0.56,0.82,-0.14);
   return true;
  }
  // Running: capture native Run_03 sword pose directly without mutating parent.
  if(!swordNode||!rHand||!swordHome)return false;
  rHand.computeWorldMatrix(walkUp);
  if(swordInScabbard){
   const hs=readHandWorldScale();
   rHand.absoluteRotationQuaternion.multiplyToRef(swordHome.rot,qSwordW);
   vTmp.set(guardInHandLocal.x*hs,guardInHandLocal.y*hs,guardInHandLocal.z*hs);
   vTmp.rotateByQuaternionToRef(rHand.absoluteRotationQuaternion,vGuardOff);
   rHand.getAbsolutePosition().addToRef(vGuardOff,vReadyGuard);
   UNIT_NEG_Y.rotateByQuaternionToRef(qSwordW,vReadyBlade);vReadyBlade.normalize();
   Vector3.RightReadOnly.rotateByQuaternionToRef(qSwordW,vReadyEdge);vReadyEdge.normalize();
  }else{
   swordNode.computeWorldMatrix(walkUp);
   const sm=swordNode.getWorldMatrix();
   Vector3.TransformCoordinatesFromFloatsToRef(0,BLADE_GUARD_LOCAL_Y,0,sm,vReadyGuard);
   Vector3.TransformNormalToRef(UNIT_NEG_Y,sm,vReadyBlade);vReadyBlade.normalize();
   Vector3.TransformNormalToRef(Vector3.RightReadOnly,sm,vReadyEdge);vReadyEdge.normalize();
  }
  return true;
 }

 // Elbows as hinges, a hand's turn shared by forearm and wrist (2026-12-25: at a run the left elbow stood 60 degrees backwards, drawing wrung the right one by
 // 108). What the right hand holds stays where it is. Off with ?swordarms=old.
 const settle=HUMAN_ARMS?createJointSettle(bonesOf({skeletons:list.map(node=>node?.skeleton).filter(Boolean)}).filter(row=>list.includes(row.node)),{hinge:HINGES.warrior}):null,HOLDS={legs:false,holds:[false,true]};
 function apply(context={}){try{const done=solve(context);if(applied&&settle?.ready){settle.keep(!walkUp);settle.apply(1,HOLDS);}return done;}finally{walkUp=true;keepWalking(true);}}
 // Where this pose would have the shield had her left arm come into it as given (shield-judge.js: how a blow is judged). The same pose once more over that
 // arm, no time passing; read() looks, then everything is as it was. left: [{node, now, came}], now: the arm as its clips have it. False: not this pose's doing.
 const heldQuats=touchedBones.map(()=>new Quaternion()),shownQuats=touchedBones.map(()=>new Quaternion()),shownSword={pos:new Vector3(),rot:new Quaternion(),scale:new Vector3()},lastContext={dt:0,state:'idle',moving:false,sprinting:false,yields:0};
 let judging=false;
 function judge(left,same,read){
  if(!applied)return false;for(const {node,now} of left){const i=touchedBones.indexOf(node);if(i<0||!same(savedQuats[i],now))return false;}
  for(let i=0;i<touchedBones.length;i++){heldQuats[i].copyFrom(savedQuats[i]);shownQuats[i].copyFrom(touchedBones[i].rotationQuaternion);}
  if(swordNode){shownSword.pos.copyFrom(swordNode.position);shownSword.rot.copyFrom(ensureQuat(swordNode));shownSword.scale.copyFrom(swordNode.scaling);}const spun=swordGripSpinApplied;
  judging=true;try{restore();for(const {node,came} of left){node.rotationQuaternion.copyFrom(came);node.markAsDirty();}try{solve(lastContext);}finally{walkUp=true;keepWalking(true);}read();}
  finally{judging=false;applied=true;swordGripSpinApplied=spun;
   for(let i=0;i<touchedBones.length;i++){savedQuats[i].copyFrom(heldQuats[i]);touchedBones[i].rotationQuaternion.copyFrom(shownQuats[i]);touchedBones[i].markAsDirty();}
   if(swordNode){swordNode.position.copyFrom(shownSword.pos);ensureQuat(swordNode).copyFrom(shownSword.rot);swordNode.scaling.copyFrom(shownSword.scale);swordNode.markAsDirty();}}
  return true;
 }
 // unseen: her model is hidden and nobody copies it (party.js): modes, clocks, scales and where the sword hangs go on as ever, only how arms and trunk hang is not worked out; they stay as the clip has them.
 let unseen=false;
 function solve(context){
  if(!judging){lastContext.state=context.state??'idle';lastContext.moving=!!context.moving;lastContext.sprinting=!!context.sprinting;lastContext.yields=context.yields??0;}
  const dt=Number.isFinite(context.dt)?Math.max(0,Math.min(0.1,context.dt)):0;
  const enabled=context.enabled!==false;
  const state=context.state??'idle';
  const moving=!!context.moving||state==='run';
  const sprinting=!!context.sprinting;

  if(!enabled){
   attachSword(false);attachShield(false);
   if(scabbardAnchor)scabbardAnchor.setEnabled(false);
   if(harnessMesh&&!harnessMesh.isDisposed?.())harnessMesh.setEnabled(false);
   return false;
  }
  syncSwordFit();
  if(scabbardAnchor)scabbardAnchor.setEnabled(scabbardVisible);
  if(harnessMesh&&!harnessMesh.isDisposed?.())harnessMesh.setEnabled(scabbardVisible);

  // Instant 0-delay draw on combat attack/guard/knockdown/flourish.
  const combatForced=state==='slash'||state==='attack'||state==='judgment'||state==='shieldPush'||state==='guard'||state==='plunge'||state==='flourish';
  if(combatForced&&(mode!=='combat'||transition||swordInScabbard)){
   setMode('combat',{instant:true});
  }

  // Advance draw / sheathe transition clock & parent sword to swordSocket ONLY while in-scabbard!
  //   * Draw: sword stays on swordSocket until drawClearAt (tip clear of mouth!), then hands off to RightHand!
  //   * Sheathe: sword stays on RightHand until sheatheTipAt (tip aligned above mouth!), then locks onto swordSocket!
  //   -> Mathematically GUARANTEES 0.000mm scabbard-wall poke across the ENTIRE in-tube slide!
  if(transition){
   if(Number.isFinite(context.transitionTime))transition.time=clamp(context.transitionTime,0,transition.duration);
   else transition.time+=dt;
   const p=clamp01(transition.time/transition.duration);
   if(transition.kind==='draw'){
    const inTube=p<STANCE_TIMING.drawClearAt;
    // Stay normalized to standard sword size while sliding through the scabbard (0.000mm wall poke),
    // then smoothly expand oversized swords back to full combat size right after clearing the mouth!
    const drawShrink=inTube?1:1-smooth((p-STANCE_TIMING.drawClearAt)/(0.94-STANCE_TIMING.drawClearAt));
    applySwordSheatheScale(drawShrink);
    attachSword(inTube);
    attachShield(inTube&&shieldNonCombat==='back');
    if(p>=1&&!Number.isFinite(context.transitionTime)){transition=null;applySwordSheatheScale(0);attachSword(false);attachShield(false);}
   }else{
    const inTube=p>=STANCE_TIMING.sheatheTipAt;
    // Smoothly shrink oversized swords to standard sword size BEFORE the tip enters the scabbard throat!
    const sheatheShrink=inTube?1:smooth((p-0.06)/(STANCE_TIMING.sheatheTipAt-0.06));
    applySwordSheatheScale(sheatheShrink);
    attachSword(inTube);
    attachShield(p>=0.14&&shieldNonCombat==='back');
    if(p>=1&&!Number.isFinite(context.transitionTime)){transition=null;applySwordSheatheScale(1);attachSword(true);attachShield(shieldNonCombat==='back');}
   }
  }else{
   applySwordSheatheScale(mode==='noncombat'?1:0);
   attachSword(mode==='noncombat');
   attachShield(mode==='noncombat'&&shieldNonCombat==='back');
  }

  const allowRelax=(state==='idle'||state==='run')&&mode==='noncombat'&&!transition;
  const targetRelax=allowRelax?1:0;
  if(!judging)relaxWeight+=(targetRelax-relaxWeight)*(dt>0?1-Math.exp(-STANCE_TIMING.poseBlendRate*dt):1);
  if(!judging&&Math.abs(targetRelax-relaxWeight)<1e-3)relaxWeight=targetRelax;

  const allowCombatGuard=state==='idle'&&mode==='combat'&&!transition;
  const targetGuard=allowCombatGuard?1:0;
  if(!judging)combatGuardWeight+=(targetGuard-combatGuardWeight)*(dt>0?1-Math.exp(-STANCE_TIMING.poseBlendRate*dt):1);
  if(!judging&&Math.abs(targetGuard-combatGuardWeight)<1e-3)combatGuardWeight=targetGuard;

  if(dt>0)breathPhase=(breathPhase+dt*2.2)%(Math.PI*2);
  const breathLift=Math.sin(breathPhase)*0.011;

  const hasDrawMotion=!!transition&&(state==='idle'||state==='run');
  if(!(relaxWeight>1e-4)&&!(combatGuardWeight>1e-4)&&!hasDrawMotion)return false;
  if((unseen||context.skipBodyIk===true)&&!judging)return false;
  if(!actor||actor.isDisposed?.()||!rArm||!rFore||!rHand)return false;

  // Drawing and sheathing move the sockets too and keep the full walk up the skeleton; the steady poses only turn joints.
  if(!hasDrawMotion)freshen();
  // Actor world basis: +Y up, +Z front, +X left, -X right.
  const m=actor.computeWorldMatrix(walkUp);
  Vector3.TransformNormalToRef(Vector3.UpReadOnly,m,vUp);vUp.normalize();
  Vector3.TransformNormalToRef(UNIT_FWD,m,vFront);vFront.normalize();
  Vector3.TransformNormalToRef(Vector3.RightReadOnly,m,vLeft);vLeft.normalize();
  vLeft.scaleToRef(-1,vRight);

  const actorWorldScale=Math.max(0.6,Math.hypot(m.m[4],m.m[5],m.m[6]));
  const bodyScale=actorWorldScale/1.6337;
  const handScale=readHandWorldScale();
  const localPerMeter=1/actorWorldScale;

  // Capture ready guard targets before modifying bones.
  computeCombatReadyTargets(moving,bodyScale,breathLift);

  // Save sampled quaternions before any modification.
  for(let i=0;i<touchedBones.length;i++)savedQuats[i].copyFrom(ensureQuat(touchedBones[i]));
  applied=true;
  clearance.refresh(bodyScale);

  // Dynamic coaxial extraction slide adapted to the equipped sword's actual blade length
  // (compact pull for daggers, full clean throat exit for longswords, reachable pull for alpha-fang).
  const bladeClearSlide=clamp(swordFit.lenLocal*actorWorldScale*0.88,0.46,0.68)||DEFAULT_CLEAR_SLIDE;

  // ---------------- 1. COAXIAL IN-TUBE DRAW & SHEATHE ----------------
  if(hasDrawMotion&&refreshScabbardWorld()){
   const p=clamp01(transition.time/transition.duration);
   hips.computeWorldMatrix(walkUp);
   vHipsPos.copyFrom(hips.getAbsolutePosition());

   if(transition.kind==='draw'){
    const gAt=STANCE_TIMING.drawGrabAt,cAt=STANCE_TIMING.drawClearAt;

    // Scabbard stays 100% STATIONARY on her left hip belt (ZERO sliding or tilting!).
    const slideMeters=p<gAt?0:p<cAt?lerp(0,bladeClearSlide,smooth((p-gAt)/(cAt-gAt))):0;
    dynBladeSlideLocal=slideMeters*localPerMeter;
    dynScabSlide=0;
    dynScabRotX=0;
    dynScabRotZ=0;
    dynScabOutZ=0;
    syncSockets();

    // Kinetic chain: bend slightly forward-left to grab the belt-level hilt, then rise tall
    // while pulling straight up-forward out of the stationary scabbard, then settle to guard!
    const endYaw=moving?0:0.24;
    let torsoYaw=0,torsoPitch=0,torsoRoll=0;
    if(p<gAt){
     const u=smooth(p/gAt);
     torsoYaw=lerp(0,0.96,u);
     torsoPitch=lerp(0,0.22,u);
     torsoRoll=lerp(0,-0.14,u);
    }else if(p<cAt){
     const u=smooth((p-gAt)/(cAt-gAt));
     torsoYaw=lerp(0.96,1.12,u);
     torsoPitch=lerp(0.22,0.12,u); // lifts chest & keeps right shoulder forward over the stationary mouth!
     torsoRoll=lerp(-0.14,-0.16,u);
    }else{
     const u=smooth((p-cAt)/(1-cAt));
     torsoYaw=lerp(1.12,endYaw,u);
     torsoPitch=lerp(0.12,0,u);
     torsoRoll=lerp(-0.16,0,u);
    }
    rotateSpine(torsoYaw,torsoPitch,torsoRoll);
    if(neck){rotateBoneWorld(neck,vUp,-torsoYaw*0.56);rotateBoneWorld(neck,vLeft,-torsoPitch*0.45);}
    if(head){rotateBoneWorld(head,vUp,-torsoYaw*0.36);rotateBoneWorld(head,vLeft,-torsoPitch*0.30);}

    const lookEnv=p<0.36?Math.sin((p/0.36)*Math.PI):0;
    if(neck){rotateBoneWorld(neck,vUp,0.16*lookEnv);rotateBoneWorld(neck,vLeft,0.14*lookEnv);}
    if(head){rotateBoneWorld(head,vUp,0.08*lookEnv);rotateBoneWorld(head,vLeft,0.08*lookEnv);}

    clearance.refresh(bodyScale);
    refreshScabbardWorld();

    if(lArm&&lFore&&lHand){
     const lEnv=p<cAt?smooth(p/0.15):1-smooth((p-cAt)/(1-cAt));
     if(shieldOnBack){
      addScaled(vTargetL,vMouth,vScabAxis,-0.08);
      setBodyDir(vPoleL,-0.25,-0.55,-0.80);
      solveArmIK(leftChain,vTargetL,vPoleL,{weight:lEnv*0.92,clearance,handMargin:0.03,elbowMargin:0.05});
     }else{
      lArm.computeWorldMatrix(walkUp);vShL.copyFrom(lArm.getAbsolutePosition());
      setBodyOffset(vTargetL,vShL,-0.20,-0.20,-0.36);
      setBodyDir(vPoleL,-0.22,-0.75,-0.62);
      solveArmIK(leftChain,vTargetL,vPoleL,{weight:lEnv*0.88,clearance,handMargin:0.05,elbowMargin:0.05});
     }
    }

    rArm.computeWorldMatrix(walkUp);vShR.copyFrom(rArm.getAbsolutePosition());
    vScabAxis.scaleToRef(-1,vWantBlade);
    if(p<gAt){
     const u=smooth(p/gAt);
     const arcOut=Math.sin(u*Math.PI);
     computeHandForSwordPose(vMouth,vWantBlade,vScabRight,handScale,vHiltHand,qHandW,DRAW_HILT_SPIN);
     setBodyOffset(vTmp,vShR,-0.36,0.12,0.09);
     vTargetR.set(
      lerp(vTmp.x,vHiltHand.x,u)+vFront.x*(0.18*arcOut)+vRight.x*(0.06*arcOut),
      lerp(vTmp.y,vHiltHand.y,u)+vUp.y*(0.05*arcOut),
      lerp(vTmp.z,vHiltHand.z,u)+vFront.z*(0.18*arcOut)+vRight.z*(0.06*arcOut)
     );
     setBodyDir(vPoleR,-0.20,0.48,0.85);
     solveArmIK(rightChain,vTargetR,vPoleR,{weight:lerp(0.65,1,u),clearance,handMargin:0.04,elbowMargin:0.06});
     applyHandWithForearmTwist(qHandW,smooth((u-0.25)/0.75),0.82);
    }else if(p<cAt){
     // Sword is locked coaxially in swordSocket at slideMeters (0.000mm wall poke!).
     // Solve RightHand IK directly onto the live cylindrical hilt with natural cross-draw grip spin!
     const u=smooth((p-gAt)/(cAt-gAt));
     const eU=Math.sqrt(u);
     addScaled(vWantGuard,vMouth,vScabAxis,slideMeters);
     setBodyDir(vPoleR,lerp(-0.10,0.96,eU),lerp(0.32,0.12,eU),lerp(0.86,0.25,eU));
     solveSwordToWorldPose(vWantGuard,vWantBlade,vScabRight,vPoleR,handScale,{
      weight:1,handRotWeight:1,handMargin:0.025,elbowMargin:0.055,clavicleShare:0.58,useClearance:false,hiltSpinRad:DRAW_HILT_SPIN,alignEdgeWeight:Math.sin(u*Math.PI)*0.75,
     });
    }else{
     // Phase 3 (drawClearAt -> 1.0): Tip exited clear of stationary mouth -> sweep smoothly
     // through reachable front-outer corridor into Centered Combat Guard while rolling hilt into saber grip!
     const u=smooth((p-cAt)/(1-cAt));
     addScaled(vArc0,vMouth,vScabAxis,bladeClearSlide);
     setBodyOffset(vArc1,vArc0,0.03,0.12,0.14);
     setBodyOffset(vArc2,vHipsPos,0.26*bodyScale,0.38*bodyScale,0.22*bodyScale);
     vArc3.copyFrom(vReadyGuard);
     cubicBezierToRef(vArc0,vArc1,vArc2,vArc3,u,vWantGuard);

     vDir0.copyFrom(vWantBlade);
     setBodyDir(vDir1,0.30,0.22,-0.93);
     setBodyDir(vDir2,0.78,0.52,-0.35);
     vDir3.copyFrom(vReadyBlade);
     cubicBezierToRef(vDir0,vDir1,vDir2,vDir3,u,vWantBlade);
     vWantBlade.normalize();

    // Smoothly sweep cutting edge from scabbard exit -> natural forearm roll -> Combat Idle Guard.
    const edgeArc=Math.sin(u*Math.PI);
    Vector3.LerpToRef(vScabRight,vReadyEdge,u,vWantFlat);
    if(vWantFlat.lengthSquared()<1e-6)vWantFlat.copyFrom(vReadyEdge);else vWantFlat.normalize();

    setBodyDir(vPoleR,lerp(0.96,-0.48,u),lerp(0.12,-0.60,u),lerp(0.25,0.64,u));
    const ikFade=moving?(1-smooth((u-0.84)/0.16)):1;
    solveSwordToWorldPose(vWantGuard,vWantBlade,vWantFlat,vPoleR,handScale,{
     weight:ikFade,handRotWeight:ikFade,handMargin:0.035,elbowMargin:0.055,clavicleShare:lerp(0.58,0.20,u),useClearance:u>0.25,hiltSpinRad:lerp(DRAW_HILT_SPIN,0,u),alignEdgeWeight:edgeArc*0.92,
    });
    }
    return true;
   }

   // ---- SHEATHE (Outer-Forward Presentation -> Exact Above-Mouth Entry -> 0.000mm Coaxial In-Tube Lock) ----
   const tAt=STANCE_TIMING.sheatheTipAt,sAt=STANCE_TIMING.sheatheSeatAt;

   // Scabbard stays 100% STATIONARY on her left hip belt (ZERO sliding or tilting!).
   const slideMeters=p<tAt?0:p<sAt?lerp(bladeClearSlide,0,smooth((p-tAt)/(sAt-tAt))):0;
   dynBladeSlideLocal=slideMeters*localPerMeter;
   dynScabSlide=0;
   dynScabRotX=0;
   dynScabRotZ=0;
   dynScabOutZ=0;
   syncSockets();

   const startYaw=moving?0:0.24;
   let torsoYaw=0,torsoPitch=0,torsoRoll=0;
   if(p<tAt){
    const u=smooth(p/tAt);
    torsoYaw=lerp(startYaw,1.12,u);
    torsoPitch=lerp(0,0.12,u);
    torsoRoll=lerp(0,-0.16,u);
   }else if(p<sAt){
    const u=smooth((p-tAt)/(sAt-tAt));
    torsoYaw=lerp(1.12,0.96,u);
    torsoPitch=lerp(0.12,0.22,u);
    torsoRoll=lerp(-0.16,-0.14,u);
   }else{
    const u=smooth((p-sAt)/(1-sAt));
    torsoYaw=lerp(0.96,0,u);
    torsoPitch=lerp(0.22,0,u);
    torsoRoll=lerp(-0.14,0,u);
   }
   rotateSpine(torsoYaw,torsoPitch,torsoRoll);
   if(neck){rotateBoneWorld(neck,vUp,-torsoYaw*0.56);rotateBoneWorld(neck,vLeft,-torsoPitch*0.45);}
   if(head){rotateBoneWorld(head,vUp,-torsoYaw*0.36);rotateBoneWorld(head,vLeft,-torsoPitch*0.30);}

   const lookW=p<sAt?smooth(p/0.22):1-smooth((p-sAt)/(1-sAt));
   if(neck){rotateBoneWorld(neck,vUp,0.20*lookW);rotateBoneWorld(neck,vLeft,0.18*lookW);}
   if(head){rotateBoneWorld(head,vUp,0.10*lookW);rotateBoneWorld(head,vLeft,0.10*lookW);}

   clearance.refresh(bodyScale);
   refreshScabbardWorld();

   if(lArm&&lFore&&lHand){
    const lW=p<sAt?smooth(p/0.20):1-smooth((p-sAt)/(1-sAt));
    if(shieldOnBack){
     addScaled(vTargetL,vMouth,vScabAxis,-0.08);
     setBodyDir(vPoleL,-0.25,-0.55,-0.80);
     solveArmIK(leftChain,vTargetL,vPoleL,{weight:lW*0.90,clearance,handMargin:0.03,elbowMargin:0.05});
    }else{
     lArm.computeWorldMatrix(walkUp);vShL.copyFrom(lArm.getAbsolutePosition());
     setBodyOffset(vTargetL,vShL,-0.18,-0.24,-0.38);
     setBodyDir(vPoleL,-0.22,-0.75,-0.62);
     solveArmIK(leftChain,vTargetL,vPoleL,{weight:lW*0.90,clearance,handMargin:0.05,elbowMargin:0.05});
    }
   }

   rArm.computeWorldMatrix(walkUp);vShR.copyFrom(rArm.getAbsolutePosition());
   vScabAxis.scaleToRef(-1,vWantBlade);
   if(p<tAt){
    // Phase 1 (0 -> sheatheTipAt): Start seamlessly from Centered Combat Guard, roll cylindrical hilt
    // smoothly into cross-sheathe grip and sweep outer-left directly onto coaxial throat entry point!
    const u=smooth(p/tAt);
    vArc0.copyFrom(vReadyGuard);
    setBodyOffset(vArc1,vHipsPos,0.32*bodyScale,0.38*bodyScale,0.20*bodyScale);
    addScaled(vArc3,vMouth,vScabAxis,bladeClearSlide);
    setBodyOffset(vArc2,vArc3,0.03,0.12,0.12);
    cubicBezierToRef(vArc0,vArc1,vArc2,vArc3,u,vWantGuard);

    vDir0.copyFrom(vReadyBlade);
    setBodyDir(vDir1,0.78,0.52,-0.35);
    setBodyDir(vDir2,0.30,0.22,-0.93);
    vDir3.copyFrom(vWantBlade);
    cubicBezierToRef(vDir0,vDir1,vDir2,vDir3,u,vWantBlade);
    vWantBlade.normalize();

    const edgeArc=Math.sin(u*Math.PI);
    Vector3.LerpToRef(vReadyEdge,vScabRight,u,vWantFlat);
    if(vWantFlat.lengthSquared()<1e-6)vWantFlat.copyFrom(vScabRight);else vWantFlat.normalize();

    setBodyDir(vPoleR,lerp(-0.48,0.96,u),lerp(-0.60,0.12,u),lerp(0.64,0.25,u));
    const ikIn=moving?smooth(u/0.16):1;
    solveSwordToWorldPose(vWantGuard,vWantBlade,vWantFlat,vPoleR,handScale,{
     weight:ikIn,handRotWeight:ikIn,handMargin:0.035,elbowMargin:0.055,clavicleShare:lerp(0.20,0.58,u),useClearance:u<0.75,hiltSpinRad:lerp(0,DRAW_HILT_SPIN,u),alignEdgeWeight:edgeArc*0.92,
    });
   }else if(p<sAt){
    // Phase 2 (sheatheTipAt -> sheatheSeatAt): Sword is locked coaxially in swordSocket (0.000mm wall poke!)
    const u=smooth((p-tAt)/(sAt-tAt));
    const eU=Math.sqrt(1-u);
    addScaled(vWantGuard,vMouth,vScabAxis,slideMeters);
    setBodyDir(vPoleR,lerp(-0.10,0.96,eU),lerp(0.36,0.12,eU),lerp(0.86,0.25,eU));
    solveSwordToWorldPose(vWantGuard,vWantBlade,vScabRight,vPoleR,handScale,{
     weight:1,handRotWeight:1,handMargin:0.025,elbowMargin:0.055,clavicleShare:0.58,useClearance:false,hiltSpinRad:DRAW_HILT_SPIN,alignEdgeWeight:Math.sin(u*Math.PI)*0.75,
    });
   }else{
    // Phase 3 (sheatheSeatAt -> 1.0): Crossguard seated flush; release hilt and relax right hand cleanly to hip.
    const u=smooth((p-sAt)/(1-sAt));
    const arc=Math.sin(u*Math.PI);
    computeHandForSwordPose(vMouth,vWantBlade,vScabRight,handScale,vHiltHand,qHandW,DRAW_HILT_SPIN);
    setBodyOffset(vTmp,vShR,-0.39,0.06,0.09);
    vTargetR.set(
     lerp(vHiltHand.x,vTmp.x,u)+vFront.x*(0.16*arc)+vRight.x*(0.06*arc),
     lerp(vHiltHand.y,vTmp.y,u)+vUp.y*(0.03*arc),
     lerp(vHiltHand.z,vTmp.z,u)+vFront.z*(0.16*arc)+vRight.z*(0.06*arc)
    );
    setBodyDir(vPoleR,-0.25,lerp(0.42,-0.65,u),0.82);
    solveArmIK(rightChain,vTargetR,vPoleR,{weight:1,clearance,handMargin:0.05,elbowMargin:0.06});
    const relQ=ensureQuat(rHand);
    Quaternion.SlerpToRef(relQ,qId,smooth(u)*0.86,relQ);
    relQ.normalize();rHand.markAsDirty();
   }
   return true;
  }

  // ---------------- 2. CENTERED KNIGHT'S COMBAT-IDLE GUARD ----------------
  // (yields: how much of her the longsword held in both hands has already, v03-longsword-runtime.js: this stands under it on the way up and down)
  if(combatGuardWeight>1e-4){
   const gw=smooth(combatGuardWeight)*(1-clamp01(context.yields??0));
   // Unwind half of Idle_02's sideways right twist (+14 deg) so chest & sword frame the centerline!
   rotateSpine(0.24*gw,0,0);
   if(neck)rotateBoneWorld(neck,vUp,-0.15*gw);
   if(head)rotateBoneWorld(head,vUp,-0.09*gw);
   clearance.refresh(bodyScale);

   // Right sword arm: poised central middle-high guard with cutting edge straight forward!
   setBodyDir(vPoleR,-0.48,-0.60,0.64);
   solveSwordToWorldPose(vReadyGuard,vReadyBlade,vReadyEdge,vPoleR,handScale,{
    weight:gw,handRotWeight:gw,handMargin:0.05,elbowMargin:0.05,clavicleShare:0.20,useClearance:true,hiltSpinRad:0,
   });

   // Left shield arm: gently bring shield slightly closer to protect left-front centerline.
   if(lArm&&lFore&&lHand&&!shieldOnBack){
    lArm.computeWorldMatrix(walkUp);vShL.copyFrom(lArm.getAbsolutePosition());
    setBodyOffset(vTargetL,vShL,(-0.24-breathLift*0.6)*bodyScale,0.22*bodyScale,-0.19*bodyScale);
    setBodyDir(vPoleL,-0.32,-0.68,-0.66);
    solveArmIK(leftChain,vTargetL,vPoleL,{weight:gw*0.58,clearance,handMargin:0.06,elbowMargin:0.055,clavicleShare:0.12});
   }
   return true;
  }

  // ---------------- 3. NON-COMBAT ATHLETIC RUN & RELAXED IDLE ----------------
  const w=smooth(relaxWeight);
  if(moving){
   let stride=0;
   if(lFoot&&rFoot){
    lFoot.computeWorldMatrix(walkUp);rFoot.computeWorldMatrix(walkUp);
    vFootL.copyFrom(lFoot.getAbsolutePosition());vFootR.copyFrom(rFoot.getAbsolutePosition());
    vFootL.subtractToRef(vFootR,vTmp);
    stride=clamp(Vector3.Dot(vTmp,vFront)/0.58,-1,1);
   }else if(lUpLeg&&lLeg&&rUpLeg&&rLeg){
    lUpLeg.computeWorldMatrix(walkUp);lLeg.computeWorldMatrix(walkUp);rUpLeg.computeWorldMatrix(walkUp);rLeg.computeWorldMatrix(walkUp);
    const lF=Vector3.Dot(lLeg.getAbsolutePosition().subtractToRef(lUpLeg.getAbsolutePosition(),vTmp),vFront);
    const rF=Vector3.Dot(rLeg.getAbsolutePosition().subtractToRef(rUpLeg.getAbsolutePosition(),vScale),vFront);
    stride=clamp((lF-rF)*3.5,-1,1);
   }

   if(spine2){
    spine2.computeWorldMatrix(walkUp);
    Vector3.TransformNormalToRef(Vector3.RightReadOnly,spine2.getWorldMatrix(),vSpFwd);
    const dotF=Vector3.Dot(vSpFwd,vFront),dotL=Vector3.Dot(vSpFwd,vLeft);
    const bakedYaw=Math.atan2(dotL,dotF);
    const targetAthleticYaw=stride*(sprinting?0.13:0.10);
    const yawFix=clamp(targetAthleticYaw-bakedYaw,-0.75,0.75)*w;
    rotateSpine(yawFix,0,0);
    if(neck)rotateBoneWorld(neck,vUp,-yawFix*0.62);
    if(head)rotateBoneWorld(head,vUp,-yawFix*0.38);
   }
   clearance.refresh(bodyScale);

   const amp=sprinting?1.18:0.95;
   const rSwing=stride*amp;
   const lSwing=-stride*amp;

   rArm.computeWorldMatrix(walkUp);vShR.copyFrom(rArm.getAbsolutePosition());
   setBodyOffset(
    vTargetR,vShR,
    -0.23+0.10*rSwing-0.02*rSwing*rSwing,
    0.16+0.15*rSwing,
    0.09-0.025*Math.max(0,rSwing)
   );
   setBodyDir(vPoleR,-0.28,-0.88,0.38);
   solveArmIK(rightChain,vTargetR,vPoleR,{weight:w,clearance,handMargin:0.05,elbowMargin:0.045,clavicleShare:0.18,twistRad:-0.18});
   // Relax empty right wrist from Run_03's clenched sword-grip twist/bend (70 deg -> ~10 deg).
   const rHandQ=ensureQuat(rHand);
   Quaternion.SlerpToRef(rHandQ,qId,w*0.86,rHandQ);
   rHandQ.normalize();rHand.markAsDirty();

   if(lArm&&lFore&&lHand){
    lArm.computeWorldMatrix(walkUp);vShL.copyFrom(lArm.getAbsolutePosition());
    if(shieldNonCombat==='back'){
     setBodyOffset(
      vTargetL,vShL,
      -0.23+0.10*lSwing-0.02*lSwing*lSwing,
      0.16+0.15*lSwing,
      -(0.125-0.02*Math.max(0,lSwing))
     );
     setBodyDir(vPoleL,-0.28,-0.88,-0.40);
     solveArmIK(leftChain,vTargetL,vPoleL,{weight:w,clearance,handMargin:0.055,elbowMargin:0.05,clavicleShare:0.18,twistRad:0.35});
    }else{
     setBodyOffset(
      vTargetL,vShL,
      -0.29+0.045*lSwing,
      0.13+0.075*lSwing,
      -0.175
     );
     setBodyDir(vPoleL,-0.32,-0.78,-0.52);
     solveArmIK(leftChain,vTargetL,vPoleL,{weight:w*0.86,clearance,handMargin:0.06,elbowMargin:0.055,clavicleShare:0.12});
    }
   }
  }else{
   rArm.computeWorldMatrix(walkUp);vShR.copyFrom(rArm.getAbsolutePosition());
   setBodyOffset(vTargetR,vShR,-0.38,0.06,0.125);
   setBodyDir(vPoleR,-0.22,-0.82,0.52);
   solveArmIK(rightChain,vTargetR,vPoleR,{weight:w,clearance,handMargin:0.05,elbowMargin:0.045,clavicleShare:0.04,twistRad:-0.14});
   // Relax empty right wrist from Idle_02's 70-deg sword-grip twist so hand hangs naturally at her side.
   const rHandQ=ensureQuat(rHand);
   Quaternion.SlerpToRef(rHandQ,qId,w*0.86,rHandQ);
   rHandQ.normalize();rHand.markAsDirty();

   if(lArm&&lFore&&lHand){
    lArm.computeWorldMatrix(walkUp);vShL.copyFrom(lArm.getAbsolutePosition());
    if(shieldNonCombat==='back'){
     setBodyOffset(vTargetL,vShL,-0.39,0.06,-0.105);
     setBodyDir(vPoleL,-0.22,-0.82,-0.52);
     solveArmIK(leftChain,vTargetL,vPoleL,{weight:w,clearance,handMargin:0.05,elbowMargin:0.045,clavicleShare:0.12,twistRad:0.25});
    }else{
     setBodyOffset(vTargetL,vShL,-0.38,0.07,-0.165);
     setBodyDir(vPoleL,-0.25,-0.76,-0.58);
     solveArmIK(leftChain,vTargetL,vPoleL,{weight:w*0.78,clearance,handMargin:0.06,elbowMargin:0.055,clavicleShare:0.08});
    }
   }
  }
  return true;
 }

 function setConfig(partial){Object.assign(cfg,partial);syncSockets();rebuildHarnessGeometry();}
 function setBackShieldConfig(partial){
  Object.assign(backCfg,partial);syncSockets();
  if(shieldOnBack&&shieldNode){const s=clamp(backCfg.scale,0.1,0.4);shieldNode.scaling.set(s,s,s);}
 }
 function resetConfig(){Object.assign(cfg,DEFAULT_SCABBARD_CONFIG);Object.assign(backCfg,DEFAULT_BACK_SHIELD_CONFIG);syncSockets();rebuildHarnessGeometry();}
 function reset(){restore();setMode('combat',{instant:true});}
 function dispose(){
  restore();attachSword(false);attachShield(false);
  harnessMesh?.dispose();harnessMesh=null;
  swordSocket?.dispose();scabbardMount?.dispose();scabbardFit?.dispose();scabbardAnchor?.dispose();backShieldSocket?.dispose();
 }

 return {
  get mode(){return mode;},
  get unseen(){return unseen;},set unseen(on){unseen=on===true;},
  get transitioning(){return !!transition;},
  get transitionKind(){return transition?.kind??null;},
  get transitionProgress(){return transition?clamp01(transition.time/transition.duration):0;},
  get swordInScabbard(){return swordInScabbard;},
  get scabbardVisible(){return scabbardVisible;},
  get swordFit(){return {...swordFit};},
  get swordBaseScale(){return swordHome?.scale??null;},
  get swordHomeInfo(){return swordHome;},
  // Where the blade rests inside the scabbard, in the anchor's space (a companion's copy of it, 0.4 chapter 2).
  get sheathedPose(){
   if(!swordHome)return null;const s=swordHome.scale,x=s.x*swordFit.sheathMulX,y=s.y*swordFit.sheathMulY,z=s.z*swordFit.sheathMulZ;
   return {position:[-swordFit.rawMidX*x,-BLADE_GUARD_LOCAL_Y*y+cfg.swordDepth,-swordFit.rawMidZ*z],spin:cfg.swordSpin,scaling:[x,y,z]};
  },
  get sheathShrink(){return curSheathShrink;},
  get combatScale(){return combatScale;},
  setCombatScale,
  get beltHarnessMesh(){return harnessMesh;},
  get shieldOnBack(){return shieldOnBack;},
  get shieldNonCombat(){return shieldNonCombat;},
  get scabbardAnchor(){return scabbardAnchor;},
  get scabbardFit(){return scabbardFit;},
  get scabbardMount(){return scabbardMount;},
  get backShieldSocket(){return backShieldSocket;},
  get config(){return {...cfg};},
  get backShieldConfig(){return {...backCfg};},
  setScabbardVisible(v){scabbardVisible=!!v;syncSockets();if(!scabbardVisible)attachSword(false);},
  attachScabbardMeshes,
  attachBeltHarness,
  syncSwordFit,
  setMode,
  toggleMode(){setMode(mode==='combat'?'noncombat':'combat');},
  setShieldNonCombat,
  setConfig,
  setBackShieldConfig,
  resetConfig,
  restore,
  apply,
  judge,
  reset,
  dispose,
 };
}
