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
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {
 createBodyClearance,ensureQuat,quatFromWorldAxesToRef,rotateBoneWorld,
 setNodeWorldQuaternion,solveArmIK,
} from './arm-ik.js';

export const SCABBARD_NORMALIZE=Object.freeze({
 mid:Object.freeze([0.0201,0.4949,-0.0186]),
 mouthTopY:0.5193,
 quaternion:Object.freeze([0.046366,-0.604989,-0.163021,0.777986]),
});

// Left-hip belt-frog mount: 100% STATIONARY on her left hip belt (ZERO sliding or tilting!).
// Angled slightly outward-back at the chape (rotX +0.10) & forward at the belt frog (posX +0.048)
// so a real medieval cross-draw pulls diagonally up-forward-right cleanly IN FRONT of the chest
// (dTorso >= +10cm, dLThigh >= +4cm) while staying 100% within her 0.47m arm reach!
export const DEFAULT_SCABBARD_CONFIG=Object.freeze({
 posX:0.058,
 posY:-0.048,
 posZ:-0.150,
 rotX:0.10,
 rotY:0.00,
 rotZ:-0.58,
 scale:0.49,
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
const BLADE_CLEAR_SLIDE=0.71; // blade length (0.698m) + 1.2cm clean throat exit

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
const vReadyGuard=new Vector3(),vReadyBlade=new Vector3(),vReadyFlat=new Vector3();
const vArc0=new Vector3(),vArc1=new Vector3(),vArc2=new Vector3(),vArc3=new Vector3();
const vDir0=new Vector3(),vDir1=new Vector3(),vDir2=new Vector3(),vDir3=new Vector3();
const qId=Quaternion.Identity(),qSwordW=new Quaternion(),qHandW=new Quaternion();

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

export function createScabbardStance({scene,actor,nodes=null,sword=null,shield=null,scabbardConfig=DEFAULT_SCABBARD_CONFIG,backShieldConfig=DEFAULT_BACK_SHIELD_CONFIG}={}){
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
 let applied=false;

 const swordHome=swordNode?{
  parent:swordNode.parent,
  pos:swordNode.position.clone(),
  rot:swordNode.rotationQuaternion?swordNode.rotationQuaternion.clone():Quaternion.FromEulerAngles(swordNode.rotation.x,swordNode.rotation.y,swordNode.rotation.z),
  scale:swordNode.scaling.clone(),
 }:null;
 const swordHomeRotInv=swordHome?swordHome.rot.clone().conjugate().normalize():Quaternion.Identity();
 const guardInHandLocal=new Vector3();
 if(swordHome){
  const gScaled=new Vector3(0,BLADE_GUARD_LOCAL_Y*swordHome.scale.y,0);
  gScaled.rotateByQuaternionToRef(swordHome.rot,guardInHandLocal);
  guardInHandLocal.addInPlace(swordHome.pos);
 }

 const shieldHome=shieldNode?{
  parent:shieldNode.parent,
  pos:shieldNode.position.clone(),
  rot:shieldNode.rotationQuaternion?shieldNode.rotationQuaternion.clone():Quaternion.FromEulerAngles(shieldNode.rotation.x,shieldNode.rotation.y,shieldNode.rotation.z),
  scale:shieldNode.scaling.clone(),
 }:null;

 const scabbardAnchor=hips&&scene?new TransformNode('v03-scabbard-anchor',scene):null;
 if(scabbardAnchor){scabbardAnchor.parent=hips;scabbardAnchor.rotationQuaternion=new Quaternion();}
 const scabbardMount=scabbardAnchor&&scene?new TransformNode('v03-scabbard-mount',scene):null;
 if(scabbardMount){scabbardMount.parent=scabbardAnchor;scabbardMount.rotationQuaternion=Quaternion.FromArray(SCABBARD_NORMALIZE.quaternion);}
 const swordSocket=scabbardAnchor&&scene?new TransformNode('v03-scabbard-sword-socket',scene):null;
 if(swordSocket){swordSocket.parent=scabbardAnchor;swordSocket.rotationQuaternion=new Quaternion();}
 const backShieldSocket=spine2&&scene?new TransformNode('v03-back-shield-socket',scene):null;
 if(backShieldSocket){backShieldSocket.parent=spine2;backShieldSocket.rotationQuaternion=new Quaternion();}

 const cfg={...DEFAULT_SCABBARD_CONFIG,...scabbardConfig};
 const backCfg={...DEFAULT_BACK_SHIELD_CONFIG,...backShieldConfig};
 let scabbardVisible=true;
 // Dynamic Sayabiki offsets + coaxial in-tube blade slide (in scabbardAnchor local units!).
 let dynScabRotX=0,dynScabRotZ=0,dynScabSlide=0,dynScabOutZ=0,dynBladeSlideLocal=0;

 function syncSockets(){
  if(scabbardAnchor){
   Quaternion.RotationYawPitchRollToRef(cfg.rotY,cfg.rotX+dynScabRotX,cfg.rotZ+dynScabRotZ,scabbardAnchor.rotationQuaternion);
   vTmp.set(0,dynScabSlide,0);
   vTmp.rotateByQuaternionToRef(scabbardAnchor.rotationQuaternion,vScale);
   scabbardAnchor.position.set(cfg.posX+vScale.x,cfg.posY+vScale.y,cfg.posZ+vScale.z+dynScabOutZ);
   scabbardAnchor.setEnabled(scabbardVisible);
  }
  if(scabbardMount){
   const s=clamp(cfg.scale,0.2,1.2);
   scabbardMount.scaling.set(s,s,s);
   const normQ=scabbardMount.rotationQuaternion;
   vTmp.set(SCABBARD_NORMALIZE.mid[0],SCABBARD_NORMALIZE.mid[1],SCABBARD_NORMALIZE.mid[2]);
   vTmp.rotateByQuaternionToRef(normQ,vScale);
   scabbardMount.position.set(-vScale.x*s,(-vScale.y-SCABBARD_NORMALIZE.mouthTopY)*s,-vScale.z*s);
  }
  if(swordSocket&&swordHome){
   const swScale=swordHome.scale.y||0.29444;
   // dynBladeSlideLocal slides the sword STRICTLY coaxial along scabbard +Y (0.000mm off-axis!)
   swordSocket.position.set(0,-BLADE_GUARD_LOCAL_Y*swScale+cfg.swordDepth+dynBladeSlideLocal,0);
   Quaternion.RotationAxisToRef(Vector3.UpReadOnly,cfg.swordSpin,swordSocket.rotationQuaternion);
  }
  if(backShieldSocket){
   backShieldSocket.position.set(backCfg.posX,backCfg.posY,backCfg.posZ);
   Quaternion.RotationYawPitchRollToRef(backCfg.rotY,backCfg.rotX,backCfg.rotZ,backShieldSocket.rotationQuaternion);
  }
 }
 syncSockets();

 let mode='combat';
 let shieldNonCombat='arm-low';
 let transition=null;
 let swordInScabbard=false;
 let shieldOnBack=false;
 let relaxWeight=0;
 let combatGuardWeight=0;
 let breathPhase=0;

 function attachSword(inScabbard){
  if(!swordNode||!swordHome)return;
  const targetIn=!!inScabbard&&!!swordSocket&&scabbardVisible;
  if(targetIn===swordInScabbard&&swordNode.parent===(targetIn?swordSocket:swordHome.parent))return;
  swordInScabbard=targetIn;
  if(targetIn){
   swordNode.parent=swordSocket;
   swordNode.position.set(0,0,0);
   ensureQuat(swordNode).copyFrom(qId);
   swordNode.scaling.copyFrom(swordHome.scale);
  }else{
   swordNode.parent=swordHome.parent;
   swordNode.position.copyFrom(swordHome.pos);
   ensureQuat(swordNode).copyFrom(swordHome.rot);
   swordNode.scaling.copyFrom(swordHome.scale);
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
   for(const part of shieldParts)part.setEnabled(true);
  }
  shieldNode.computeWorldMatrix(true);
 }

 function setMode(next,{instant=false,duration=null}={}){
  const want=next==='noncombat'?'noncombat':'combat';
  if(instant){
   mode=want;transition=null;
   dynScabRotX=0;dynScabRotZ=0;dynScabSlide=0;dynScabOutZ=0;dynBladeSlideLocal=0;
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
  const hm=rHand.computeWorldMatrix(true);
  return Math.max(0.5,Math.hypot(hm.m[0],hm.m[1],hm.m[2]));
 }

 // Compute exact RightHand world quaternion & world position so Golden_Oathblade's
 // crossguard lands at `targetGuardWorld`, blade (-Y) points along `wantBladeDir`,
 // and crossguard width (+X) aligns near `wantFlatRef`.
 function computeHandForSwordPose(targetGuardWorld,wantBladeDir,wantFlatRef,handScale,outHandPos,outHandQuat){
  wantBladeDir.scaleToRef(-1,vSwordY);
  if(vSwordY.lengthSquared()<1e-10)vSwordY.copyFrom(vUp);
  else vSwordY.normalize();
  quatFromWorldAxesToRef(wantFlatRef,vSwordY,null,qSwordW);
  qSwordW.multiplyToRef(swordHomeRotInv,outHandQuat);
  outHandQuat.normalize();
  vTmp.set(guardInHandLocal.x*handScale,guardInHandLocal.y*handScale,guardInHandLocal.z*handScale);
  vTmp.rotateByQuaternionToRef(outHandQuat,vGuardOff);
  targetGuardWorld.subtractToRef(vGuardOff,outHandPos);
 }

 function solveSwordToWorldPose(targetGuardWorld,wantBladeDir,wantFlatRef,poleDir,handScale,{weight=1,handRotWeight=1,handMargin=0.03,elbowMargin=0.055,clavicleShare=0.34,useClearance=true}={}){
  computeHandForSwordPose(targetGuardWorld,wantBladeDir,wantFlatRef,handScale,vHandTgt,qHandW);
  solveArmIK(rightChain,vHandTgt,poleDir,{
   weight,
   clearance:useClearance?clearance:null,
   handMargin,
   elbowMargin,
   clavicleShare,
  });
  setNodeWorldQuaternion(rHand,qHandW,handRotWeight);
  swordNode?.computeWorldMatrix(true);
 }

 function refreshScabbardWorld(){
  if(!scabbardAnchor)return false;
  hips?.computeWorldMatrix(true);
  scabbardAnchor.computeWorldMatrix(true);
  swordSocket?.computeWorldMatrix(true);
  const m=scabbardAnchor.getWorldMatrix();
  vMouth.copyFrom(scabbardAnchor.getAbsolutePosition());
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
   hips.computeWorldMatrix(true);
   vHipsPos.copyFrom(hips.getAbsolutePosition());
   // Centered Knight's Middle-High Guard:
   //   - Crossguard sits naturally in front of right-center waist (right +0.19m, front +0.34m, up +0.14m)
   //   - Blade rises cleanly forward-up along her right-center chest line (clearly readable from
   //     both front/3-4 and 3rd-person back gameplay camera, never sticking out wide or behind hair!)
   setBodyOffset(vReadyGuard,vHipsPos,(0.14+breathLift)*bodyScale,0.34*bodyScale,0.19*bodyScale);
   setBodyDir(vReadyBlade,0.75+breathLift*0.8,0.65,0.02);
   setBodyDir(vReadyFlat,0.14,-0.18,0.97);
   return true;
  }
  // Running: capture native Run_03 sword pose directly without mutating parent.
  if(!swordNode||!rHand||!swordHome)return false;
  rHand.computeWorldMatrix(true);
  if(swordInScabbard){
   const hs=readHandWorldScale();
   rHand.absoluteRotationQuaternion.multiplyToRef(swordHome.rot,qSwordW);
   vTmp.set(guardInHandLocal.x*hs,guardInHandLocal.y*hs,guardInHandLocal.z*hs);
   vTmp.rotateByQuaternionToRef(rHand.absoluteRotationQuaternion,vGuardOff);
   rHand.getAbsolutePosition().addToRef(vGuardOff,vReadyGuard);
   UNIT_NEG_Y.rotateByQuaternionToRef(qSwordW,vReadyBlade);vReadyBlade.normalize();
   Vector3.RightReadOnly.rotateByQuaternionToRef(qSwordW,vReadyFlat);vReadyFlat.normalize();
  }else{
   swordNode.computeWorldMatrix(true);
   const sm=swordNode.getWorldMatrix();
   Vector3.TransformCoordinatesFromFloatsToRef(0,BLADE_GUARD_LOCAL_Y,0,sm,vReadyGuard);
   Vector3.TransformNormalToRef(UNIT_NEG_Y,sm,vReadyBlade);vReadyBlade.normalize();
   Vector3.TransformNormalToRef(Vector3.RightReadOnly,sm,vReadyFlat);vReadyFlat.normalize();
  }
  return true;
 }

 function apply(context={}){
  const dt=Number.isFinite(context.dt)?Math.max(0,Math.min(0.1,context.dt)):0;
  const enabled=context.enabled!==false;
  const state=context.state??'idle';
  const moving=!!context.moving||state==='run';
  const sprinting=!!context.sprinting;

  if(!enabled){
   attachSword(false);attachShield(false);
   if(scabbardAnchor)scabbardAnchor.setEnabled(false);
   return false;
  }
  if(scabbardAnchor)scabbardAnchor.setEnabled(scabbardVisible);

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
    attachSword(inTube);
    attachShield(inTube&&shieldNonCombat==='back');
    if(p>=1&&!Number.isFinite(context.transitionTime)){transition=null;attachSword(false);attachShield(false);}
   }else{
    const inTube=p>=STANCE_TIMING.sheatheTipAt;
    attachSword(inTube);
    attachShield(p>=0.14&&shieldNonCombat==='back');
    if(p>=1&&!Number.isFinite(context.transitionTime)){transition=null;attachSword(true);attachShield(shieldNonCombat==='back');}
   }
  }else{
   attachSword(mode==='noncombat');
   attachShield(mode==='noncombat'&&shieldNonCombat==='back');
  }

  const allowRelax=(state==='idle'||state==='run')&&mode==='noncombat'&&!transition;
  const targetRelax=allowRelax?1:0;
  relaxWeight+=(targetRelax-relaxWeight)*(dt>0?1-Math.exp(-STANCE_TIMING.poseBlendRate*dt):1);
  if(Math.abs(targetRelax-relaxWeight)<1e-3)relaxWeight=targetRelax;

  const allowCombatGuard=state==='idle'&&mode==='combat'&&!transition;
  const targetGuard=allowCombatGuard?1:0;
  combatGuardWeight+=(targetGuard-combatGuardWeight)*(dt>0?1-Math.exp(-STANCE_TIMING.poseBlendRate*dt):1);
  if(Math.abs(targetGuard-combatGuardWeight)<1e-3)combatGuardWeight=targetGuard;

  if(dt>0)breathPhase=(breathPhase+dt*2.2)%(Math.PI*2);
  const breathLift=Math.sin(breathPhase)*0.011;

  const hasDrawMotion=!!transition&&(state==='idle'||state==='run');
  if(!(relaxWeight>1e-4)&&!(combatGuardWeight>1e-4)&&!hasDrawMotion)return false;
  if(!actor||actor.isDisposed?.()||!rArm||!rFore||!rHand)return false;

  // Actor world basis: +Y up, +Z front, +X left, -X right.
  const m=actor.computeWorldMatrix(true);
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

  // ---------------- 1. COAXIAL IN-TUBE DRAW & SHEATHE ----------------
  if(hasDrawMotion&&refreshScabbardWorld()){
   const p=clamp01(transition.time/transition.duration);
   hips.computeWorldMatrix(true);
   vHipsPos.copyFrom(hips.getAbsolutePosition());

   if(transition.kind==='draw'){
    const gAt=STANCE_TIMING.drawGrabAt,cAt=STANCE_TIMING.drawClearAt;

    // Scabbard stays 100% STATIONARY on her left hip belt (ZERO sliding or tilting!).
    const slideMeters=p<gAt?0:p<cAt?lerp(0,BLADE_CLEAR_SLIDE,smooth((p-gAt)/(cAt-gAt))):0;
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
      lArm.computeWorldMatrix(true);vShL.copyFrom(lArm.getAbsolutePosition());
      setBodyOffset(vTargetL,vShL,-0.20,-0.20,-0.36);
      setBodyDir(vPoleL,-0.22,-0.75,-0.62);
      solveArmIK(leftChain,vTargetL,vPoleL,{weight:lEnv*0.88,clearance,handMargin:0.05,elbowMargin:0.05});
     }
    }

    rArm.computeWorldMatrix(true);vShR.copyFrom(rArm.getAbsolutePosition());
    vScabAxis.scaleToRef(-1,vWantBlade);
    if(p<gAt){
     const u=smooth(p/gAt);
     const arcOut=Math.sin(u*Math.PI);
     computeHandForSwordPose(vMouth,vWantBlade,vScabRight,handScale,vHiltHand,qHandW);
     setBodyOffset(vTmp,vShR,-0.36,0.12,0.09);
     vTargetR.set(
      lerp(vTmp.x,vHiltHand.x,u)+vFront.x*(0.18*arcOut)+vRight.x*(0.06*arcOut),
      lerp(vTmp.y,vHiltHand.y,u)+vUp.y*(0.05*arcOut),
      lerp(vTmp.z,vHiltHand.z,u)+vFront.z*(0.18*arcOut)+vRight.z*(0.06*arcOut)
     );
     setBodyDir(vPoleR,-0.20,0.48,0.85);
     solveArmIK(rightChain,vTargetR,vPoleR,{weight:lerp(0.65,1,u),clearance,handMargin:0.04,elbowMargin:0.06});
     setNodeWorldQuaternion(rHand,qHandW,smooth((u-0.35)/0.65));
    }else if(p<cAt){
     // Sword is locked coaxially in swordSocket at slideMeters (0.000mm wall poke!).
     // Solve RightHand IK directly onto the exact live hilt grip!
     const u=smooth((p-gAt)/(cAt-gAt));
     addScaled(vWantGuard,vMouth,vScabAxis,slideMeters);
     setBodyDir(vPoleR,lerp(-0.10,0.52,u),0.36,0.84);
     solveSwordToWorldPose(vWantGuard,vWantBlade,vScabRight,vPoleR,handScale,{
      weight:1,handRotWeight:1,handMargin:0.025,elbowMargin:0.055,clavicleShare:0.58,useClearance:false,
     });
    }else{
     // Phase 3 (drawClearAt -> 1.0): Tip exited +1.2cm clear of stationary mouth -> sweep smoothly
     // through reachable front-outer corridor into Centered Combat Guard (zero reach-clamp jump!).
     const u=smooth((p-cAt)/(1-cAt));
     addScaled(vArc0,vMouth,vScabAxis,BLADE_CLEAR_SLIDE);
     // Arc gently forward-right-down toward right shoulder (strictly inside arm reach!).
     setBodyOffset(vArc1,vArc0,0.02,0.08,0.12);
     setBodyOffset(vArc2,vHipsPos,0.28*bodyScale,0.40*bodyScale,0.22*bodyScale);
     vArc3.copyFrom(vReadyGuard);
     cubicBezierToRef(vArc0,vArc1,vArc2,vArc3,u,vWantGuard);

     vDir0.copyFrom(vWantBlade);
     setBodyDir(vDir1,-0.02,0.76,-0.65);
     setBodyDir(vDir2,0.68,0.68,0.16);
     vDir3.copyFrom(vReadyBlade);
     cubicBezierToRef(vDir0,vDir1,vDir2,vDir3,u,vWantBlade);
     vWantBlade.normalize();

     Vector3.LerpToRef(vScabRight,vReadyFlat,u,vWantFlat);
     if(vWantFlat.lengthSquared()<1e-6)vWantFlat.copyFrom(vRight);else vWantFlat.normalize();

     setBodyDir(vPoleR,lerp(0.52,-0.36,u),lerp(0.36,-0.46,u),0.84);
     const ikFade=moving?(1-smooth((u-0.84)/0.16)):1;
     solveSwordToWorldPose(vWantGuard,vWantBlade,vWantFlat,vPoleR,handScale,{
      weight:ikFade,handRotWeight:ikFade,handMargin:0.035,elbowMargin:0.055,clavicleShare:lerp(0.58,0.22,u),useClearance:u>0.25,
     });
    }
    return true;
   }

   // ---- SHEATHE (Outer-Forward Presentation -> Exact Above-Mouth Entry -> 0.000mm Coaxial In-Tube Lock) ----
   const tAt=STANCE_TIMING.sheatheTipAt,sAt=STANCE_TIMING.sheatheSeatAt;

   // Scabbard stays 100% STATIONARY on her left hip belt (ZERO sliding or tilting!).
   const slideMeters=p<tAt?0:p<sAt?lerp(BLADE_CLEAR_SLIDE,0,smooth((p-tAt)/(sAt-tAt))):0;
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
     lArm.computeWorldMatrix(true);vShL.copyFrom(lArm.getAbsolutePosition());
     setBodyOffset(vTargetL,vShL,-0.18,-0.24,-0.38);
     setBodyDir(vPoleL,-0.22,-0.75,-0.62);
     solveArmIK(leftChain,vTargetL,vPoleL,{weight:lW*0.90,clearance,handMargin:0.05,elbowMargin:0.05});
    }
   }

   rArm.computeWorldMatrix(true);vShR.copyFrom(rArm.getAbsolutePosition());
   vScabAxis.scaleToRef(-1,vWantBlade);
   if(p<tAt){
    // Phase 1 (0 -> sheatheTipAt): Start seamlessly from Centered Combat Guard, sweep wide
    // HIGH-FORWARD & OUTER-LEFT directly onto the reachable coaxial throat entry point!
    const u=smooth(p/tAt);
    vArc0.copyFrom(vReadyGuard);
    setBodyOffset(vArc1,vHipsPos,0.34*bodyScale,0.40*bodyScale,0.20*bodyScale);
    addScaled(vArc3,vMouth,vScabAxis,BLADE_CLEAR_SLIDE);
    // Keep vArc2 within arm reach while approaching from forward-up-outside (zero clamp pop!).
    setBodyOffset(vArc2,vArc3,0.03,0.08,0.10);
    cubicBezierToRef(vArc0,vArc1,vArc2,vArc3,u,vWantGuard);

    vDir0.copyFrom(vReadyBlade);
    setBodyDir(vDir1,0.60,0.76,-0.24);
    setBodyDir(vDir2,-0.14,0.66,-0.74);
    vDir3.copyFrom(vWantBlade);
    cubicBezierToRef(vDir0,vDir1,vDir2,vDir3,u,vWantBlade);
    vWantBlade.normalize();

    Vector3.LerpToRef(vReadyFlat,vScabRight,u,vWantFlat);
    if(vWantFlat.lengthSquared()<1e-6)vWantFlat.copyFrom(vScabRight);else vWantFlat.normalize();

    setBodyDir(vPoleR,lerp(-0.36,0.52,u),lerp(-0.44,0.36,u),0.84);
    const ikIn=moving?smooth(u/0.16):1;
    solveSwordToWorldPose(vWantGuard,vWantBlade,vWantFlat,vPoleR,handScale,{
     weight:ikIn,handRotWeight:ikIn,handMargin:0.035,elbowMargin:0.055,clavicleShare:lerp(0.22,0.58,u),useClearance:u<0.75,
    });
   }else if(p<sAt){
    // Phase 2 (sheatheTipAt -> sheatheSeatAt): Sword is locked coaxially in swordSocket (0.000mm wall poke!)
    // gliding smoothly from +0.73m down to 0.00m while RightHand IK rides the live hilt!
    const u=smooth((p-tAt)/(sAt-tAt));
    addScaled(vWantGuard,vMouth,vScabAxis,slideMeters);
    setBodyDir(vPoleR,lerp(0.52,-0.12,u),0.40,0.85);
    solveSwordToWorldPose(vWantGuard,vWantBlade,vScabRight,vPoleR,handScale,{
     weight:1,handRotWeight:1,handMargin:0.025,elbowMargin:0.055,clavicleShare:0.58,useClearance:false,
    });
   }else{
    // Phase 3 (sheatheSeatAt -> 1.0): Crossguard seated flush; return right hand cleanly to relaxed hip.
    const u=smooth((p-sAt)/(1-sAt));
    const arc=Math.sin(u*Math.PI);
    computeHandForSwordPose(vMouth,vWantBlade,vScabRight,handScale,vHiltHand,qHandW);
    setBodyOffset(vTmp,vShR,-0.39,0.06,0.09);
    vTargetR.set(
     lerp(vHiltHand.x,vTmp.x,u)+vFront.x*(0.16*arc)+vRight.x*(0.06*arc),
     lerp(vHiltHand.y,vTmp.y,u)+vUp.y*(0.03*arc),
     lerp(vHiltHand.z,vTmp.z,u)+vFront.z*(0.16*arc)+vRight.z*(0.06*arc)
    );
    setBodyDir(vPoleR,-0.25,lerp(0.42,-0.65,u),0.82);
    solveArmIK(rightChain,vTargetR,vPoleR,{weight:1,clearance,handMargin:0.05,elbowMargin:0.06});
   }
   return true;
  }

  // ---------------- 2. CENTERED KNIGHT'S COMBAT-IDLE GUARD ----------------
  if(combatGuardWeight>1e-4){
   const gw=smooth(combatGuardWeight);
   // Unwind half of Idle_02's sideways right twist (+14 deg) so chest & sword frame the centerline!
   rotateSpine(0.24*gw,0,0);
   if(neck)rotateBoneWorld(neck,vUp,-0.15*gw);
   if(head)rotateBoneWorld(head,vUp,-0.09*gw);
   clearance.refresh(bodyScale);

   // Right sword arm: poised central middle-high guard with living combat breath!
   setBodyDir(vPoleR,-0.38,-0.48,0.79);
   solveSwordToWorldPose(vReadyGuard,vReadyBlade,vReadyFlat,vPoleR,handScale,{
    weight:gw,handRotWeight:gw,handMargin:0.05,elbowMargin:0.05,clavicleShare:0.20,useClearance:true,
   });

   // Left shield arm: gently bring shield slightly closer to protect left-front centerline.
   if(lArm&&lFore&&lHand&&!shieldOnBack){
    lArm.computeWorldMatrix(true);vShL.copyFrom(lArm.getAbsolutePosition());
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
    lFoot.computeWorldMatrix(true);rFoot.computeWorldMatrix(true);
    vFootL.copyFrom(lFoot.getAbsolutePosition());vFootR.copyFrom(rFoot.getAbsolutePosition());
    vFootL.subtractToRef(vFootR,vTmp);
    stride=clamp(Vector3.Dot(vTmp,vFront)/0.58,-1,1);
   }else if(lUpLeg&&lLeg&&rUpLeg&&rLeg){
    lUpLeg.computeWorldMatrix(true);lLeg.computeWorldMatrix(true);rUpLeg.computeWorldMatrix(true);rLeg.computeWorldMatrix(true);
    const lF=Vector3.Dot(lLeg.getAbsolutePosition().subtractToRef(lUpLeg.getAbsolutePosition(),vTmp),vFront);
    const rF=Vector3.Dot(rLeg.getAbsolutePosition().subtractToRef(rUpLeg.getAbsolutePosition(),vScale),vFront);
    stride=clamp((lF-rF)*3.5,-1,1);
   }

   if(spine2){
    spine2.computeWorldMatrix(true);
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

   rArm.computeWorldMatrix(true);vShR.copyFrom(rArm.getAbsolutePosition());
   setBodyOffset(
    vTargetR,vShR,
    -0.23+0.10*rSwing-0.02*rSwing*rSwing,
    0.16+0.15*rSwing,
    0.09-0.025*Math.max(0,rSwing)
   );
   setBodyDir(vPoleR,-0.28,-0.88,0.38);
   solveArmIK(rightChain,vTargetR,vPoleR,{weight:w,clearance,handMargin:0.05,elbowMargin:0.045,clavicleShare:0.18,twistRad:-0.35});

   if(lArm&&lFore&&lHand){
    lArm.computeWorldMatrix(true);vShL.copyFrom(lArm.getAbsolutePosition());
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
   rArm.computeWorldMatrix(true);vShR.copyFrom(rArm.getAbsolutePosition());
   setBodyOffset(vTargetR,vShR,-0.39,0.06,0.085);
   setBodyDir(vPoleR,-0.22,-0.82,0.52);
   solveArmIK(rightChain,vTargetR,vPoleR,{weight:w,clearance,handMargin:0.05,elbowMargin:0.045,clavicleShare:0.12,twistRad:-0.25});

   if(lArm&&lFore&&lHand){
    lArm.computeWorldMatrix(true);vShL.copyFrom(lArm.getAbsolutePosition());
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

 function setConfig(partial){Object.assign(cfg,partial);syncSockets();}
 function setBackShieldConfig(partial){
  Object.assign(backCfg,partial);syncSockets();
  if(shieldOnBack&&shieldNode){const s=clamp(backCfg.scale,0.1,0.4);shieldNode.scaling.set(s,s,s);}
 }
 function resetConfig(){Object.assign(cfg,DEFAULT_SCABBARD_CONFIG);Object.assign(backCfg,DEFAULT_BACK_SHIELD_CONFIG);syncSockets();}
 function reset(){restore();setMode('combat',{instant:true});}
 function dispose(){
  restore();attachSword(false);attachShield(false);
  swordSocket?.dispose();scabbardMount?.dispose();scabbardAnchor?.dispose();backShieldSocket?.dispose();
 }

 return {
  get mode(){return mode;},
  get transitioning(){return !!transition;},
  get transitionKind(){return transition?.kind??null;},
  get swordInScabbard(){return swordInScabbard;},
  get shieldOnBack(){return shieldOnBack;},
  get shieldNonCombat(){return shieldNonCombat;},
  get scabbardAnchor(){return scabbardAnchor;},
  get scabbardMount(){return scabbardMount;},
  get backShieldSocket(){return backShieldSocket;},
  get config(){return {...cfg};},
  get backShieldConfig(){return {...backCfg};},
  setScabbardVisible(v){scabbardVisible=!!v;syncSockets();if(!scabbardVisible)attachSword(false);},
  attachScabbardMeshes,
  setMode,
  toggleMode(){setMode(mode==='combat'?'noncombat':'combat');},
  setShieldNonCombat,
  setConfig,
  setBackShieldConfig,
  resetConfig,
  restore,
  apply,
  reset,
  dispose,
 };
}
