// Combat reaction & biomechanical knockdown/getup overlays (Motion Review Lab):
//   - Directional hit flinch & heavy knockback (replaces frozen-frame stagger)
//   - Guard impact recoil & Just-Guard parry snap
//   - Groggy fatigued stagger sway
//   - Knockdown reflexive breakfall (ukemi: arms reach back-down to cushion impact, chin tucks)
//   - Knockdown_GetUp real ground-braced push-off via 2-bone Arm IK (hands plant on floorY
//     while hips rise — no floating hips with hands in mid-air!) + Hips vertical seam bridge
// Restores every touched bone & Hips position before each CharacterAnimator pass. Zero per-frame alloc.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {
 alignNodeWorldVector,createBodyClearance,ensureQuat,rotateBoneWorld,solveArmIK,
} from './arm-ik.js';

export const REACTION_DURATIONS=Object.freeze({
 hitFlinch:0.26,
 heavyKnockback:0.44,
 guardBlock:0.28,
 justGuard:0.36,
 groggy:1.50,
 knockdownImproved:1.62,
 getUpImproved:0.96,
});

export const KNOCKDOWN_SEAM=Object.freeze({
 nativeKnockdown:2.2666667,
 nativeGetUp:0.9666667,
 impactElapsed:0.64,
 getUpStartDrop:-0.108,    // bridges Knockdown end (0.131) -> GetUp start (0.247)
 getUpEndDrop:-0.072,      // bridges GetUp end (0.600) -> Idle_02 (0.524)
 skidDistance:1.15,
});

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const clamp01=v=>v<0?0:v>1?1:v;
const smooth=t=>{const x=clamp01(t);return x*x*(3-2*x);};
const lerp=(a,b,t)=>a+(b-a)*t;

export function warpKnockdownTime(elapsed,nativeDuration=KNOCKDOWN_SEAM.nativeKnockdown){
 const total=REACTION_DURATIONS.knockdownImproved;
 const e=clamp(elapsed,0,total);
 const k0=0.32,k1=0.68;
 const n0=nativeDuration*0.23;
 const n1=nativeDuration*0.42;
 if(e<=k0){const u=e/k0;return n0*(u*u*(1.4-0.4*u));}
 if(e<=k1){const u=(e-k0)/(k1-k0);return n0+(n1-n0)*u;}
 const u=(e-k1)/(total-k1);
 return n1+(nativeDuration-n1)*u;
}

export function warpGetUpTime(elapsed,nativeDuration=KNOCKDOWN_SEAM.nativeGetUp){
 const total=REACTION_DURATIONS.getUpImproved;
 const e=clamp(elapsed,0,total);
 const k0=0.44;
 const n0=nativeDuration*0.36; // grounded hand-braced push-off phase
 if(e<=k0){const u=e/k0;return n0*(0.82*u+0.18*u*u);}
 const u=(e-k0)/(total-k0);
 return n0+(nativeDuration-n0)*(u*(1.14-0.14*u));
}

export function easeOutCubic(p){const x=1-clamp01(p);return 1-x*x*x;}

const UNIT_FWD=new Vector3(0,0,1);
const UNIT_NEG_Y=new Vector3(0,-1,0);
const vUp=new Vector3(),vFront=new Vector3(),vLeft=new Vector3(),vRight=new Vector3();
const vShL=new Vector3(),vShR=new Vector3(),vHandL=new Vector3(),vHandR=new Vector3();
const vTgtL=new Vector3(),vTgtR=new Vector3(),vPoleL=new Vector3(),vPoleR=new Vector3();
const vBlade=new Vector3(),vWantBlade=new Vector3();

function findNode(list,name){
 for(let i=0;i<list.length;i++){
  const n=list[i];
  if(!n||n.isDisposed?.())continue;
  if(n.name===name||n.name.endsWith(' '+name)||n.name.endsWith('.'+name))return n;
 }
 return null;
}

function setBodyDir(out,upC,frontC,rightC){
 out.set(
  vUp.x*upC+vFront.x*frontC+vRight.x*rightC,
  vUp.y*upC+vFront.y*frontC+vRight.y*rightC,
  vUp.z*upC+vFront.z*frontC+vRight.z*rightC
 );
 return out.normalize();
}

export function createCombatReactionPose({actor,nodes=null,sword=null}={}){
 const list=nodes??actor?.getDescendants?.(false)??[];
 const hips=findNode(list,'mixamorig:Hips');
 const spine=findNode(list,'mixamorig:Spine');
 const spine1=findNode(list,'mixamorig:Spine1');
 const spine2=findNode(list,'mixamorig:Spine2');
 const neck=findNode(list,'mixamorig:Neck');
 const head=findNode(list,'mixamorig:Head');
 const lShoulder=findNode(list,'mixamorig:LeftShoulder');
 const lArm=findNode(list,'mixamorig:LeftArm');
 const lFore=findNode(list,'mixamorig:LeftForeArm');
 const lHand=findNode(list,'mixamorig:LeftHand');
 const rShoulder=findNode(list,'mixamorig:RightShoulder');
 const rArm=findNode(list,'mixamorig:RightArm');
 const rFore=findNode(list,'mixamorig:RightForeArm');
 const rHand=findNode(list,'mixamorig:RightHand');
 const swordNode=sword??findNode(list,'Golden_Oathblade');

 const leftChain={clavicle:lShoulder,upper:lArm,lower:lFore,hand:lHand};
 const rightChain={clavicle:rShoulder,upper:rArm,lower:rFore,hand:rHand};
 const clearance=createBodyClearance({hips,spine2,neck,head});

 const joints=[hips,spine,spine1,spine2,neck,head,lShoulder,lArm,lFore,lHand,rShoulder,rArm,rFore,rHand].filter(Boolean);
 const savedQuats=joints.map(()=>new Quaternion());
 const savedHipsPos=new Vector3();
 let applied=false,hipsPosChanged=false;

 function save(){
  for(let i=0;i<joints.length;i++)savedQuats[i].copyFrom(ensureQuat(joints[i]));
  if(hips)savedHipsPos.copyFrom(hips.position);
  applied=true;
 }

 function restore(){
  if(!applied)return;
  applied=false;
  for(let i=0;i<joints.length;i++){
   const j=joints[i];
   if(!j||j.isDisposed?.()||!j.rotationQuaternion)continue;
   j.rotationQuaternion.copyFrom(savedQuats[i]);
   j.markAsDirty();
  }
  if(hipsPosChanged&&hips&&!hips.isDisposed?.()){
   hips.position.copyFrom(savedHipsPos);
   hips.markAsDirty();
  }
  hipsPosChanged=false;
 }

 function readBodyFrame(){
  const m=actor.computeWorldMatrix(true);
  Vector3.TransformNormalToRef(Vector3.UpReadOnly,m,vUp);vUp.normalize();
  Vector3.TransformNormalToRef(UNIT_FWD,m,vFront);vFront.normalize();
  Vector3.TransformNormalToRef(Vector3.RightReadOnly,m,vLeft);vLeft.normalize(); // +X in warrior-v3 is LEFT
  vLeft.scaleToRef(-1,vRight);
  const bodyScale=Math.max(0.6,Math.hypot(m.m[4],m.m[5],m.m[6])/1.63);
  clearance.refresh(bodyScale);
 }

 function applySpine(pitch,roll,yaw){
  if(spine){rotateBoneWorld(spine,vLeft,pitch*0.28);rotateBoneWorld(spine,vFront,roll*0.30);rotateBoneWorld(spine,vUp,yaw*0.28);}
  if(spine1){rotateBoneWorld(spine1,vLeft,pitch*0.34);rotateBoneWorld(spine1,vFront,roll*0.35);rotateBoneWorld(spine1,vUp,yaw*0.34);}
  if(spine2){rotateBoneWorld(spine2,vLeft,pitch*0.38);rotateBoneWorld(spine2,vFront,roll*0.35);rotateBoneWorld(spine2,vUp,yaw*0.38);}
 }

 function keepBladeClearOfFloor(wantDir,weight){
  if(!rHand||!swordNode||!(weight>1e-4))return;
  if(swordNode.parent!==rHand)return;
  rHand.computeWorldMatrix(true);swordNode.computeWorldMatrix(true);
  Vector3.TransformNormalToRef(UNIT_NEG_Y,swordNode.getWorldMatrix(),vBlade);
  if(vBlade.lengthSquared()<1e-8)return;
  vBlade.normalize();
  alignNodeWorldVector(rHand,vBlade,wantDir,weight);
  swordNode.computeWorldMatrix(true);
 }

 function apply(spec={}){
  if(!spec.enabled||!spec.kind||spec.kind==='none'||!actor||actor.isDisposed?.()||!joints.length)return false;
  const defaultDur=spec.kind==='knockdown'?REACTION_DURATIONS.knockdownImproved:spec.kind==='getUp'?REACTION_DURATIONS.getUpImproved:(REACTION_DURATIONS[spec.kind]??0.3);
  const dur=spec.duration>1e-4?spec.duration:defaultDur;
  const p=clamp01((spec.elapsed??0)/dur);
  if(p>=1&&spec.kind!=='groggy')return false;

  save();
  readBodyFrame();

  const kind=spec.kind;
  const hitDir=spec.hitDir??'front';
  const floorY=Number.isFinite(spec.floorY)?spec.floorY:actor.position.y;

  if(kind==='hitFlinch'||kind==='heavyKnockback'){
   const heavy=kind==='heavyKnockback';
   const rise=smooth(p/0.18);
   const decay=p<=0.18?rise:Math.exp(-5.0*(p-0.18))*Math.cos((p-0.18)*Math.PI*1.35);
   const env=clamp(decay,-0.25,1);
   const amp=heavy?1.48:1.0;

   let pitch=0,roll=0,yaw=0,headExtra=0;
   if(hitDir==='front'){pitch=-0.34*amp;headExtra=-0.22*amp;yaw=0.10*amp;}
   else if(hitDir==='back'){pitch=0.36*amp;headExtra=-0.28*amp;}
   else if(hitDir==='left'){roll=0.30*amp;yaw=-0.28*amp;pitch=-0.12*amp;headExtra=-0.14*amp;}
   else if(hitDir==='right'){roll=-0.30*amp;yaw=0.28*amp;pitch=-0.12*amp;headExtra=-0.14*amp;}

   applySpine(pitch*env,roll*env,yaw*env);
   if(neck)rotateBoneWorld(neck,vLeft,headExtra*0.6*env);
   if(head)rotateBoneWorld(head,vLeft,headExtra*0.4*env);
   if(rArm)rotateBoneWorld(rArm,vFront,-0.22*amp*env);
   if(lArm)rotateBoneWorld(lArm,vFront,0.20*amp*env);
   return true;
  }

  if(kind==='guardBlock'){
   const snap=p<0.22?smooth(p/0.22):Math.exp(-5.8*(p-0.22));
   const brace=p>0.22&&p<0.75?Math.sin(((p-0.22)/0.53)*Math.PI)*0.22:0;
   applySpine((-0.16*snap+0.05*brace),0.06*snap,0.22*snap);
   if(neck)rotateBoneWorld(neck,vLeft,0.10*snap);
   if(lShoulder)rotateBoneWorld(lShoulder,vUp,0.16*snap);
   if(lArm){rotateBoneWorld(lArm,vUp,0.18*snap);rotateBoneWorld(lArm,vLeft,-0.14*snap);}
   if(lFore)rotateBoneWorld(lFore,vLeft,-0.12*snap);
   if(rArm)rotateBoneWorld(rArm,vUp,-0.10*snap);
   return true;
  }

  if(kind==='justGuard'){
   const absorb=p<0.14?Math.sin((p/0.14)*Math.PI):0;
   const sweep=p<0.10?0:p<0.42?smooth((p-0.10)/0.32):1-smooth((p-0.42)/0.58);
   applySpine(-0.09*absorb+0.07*sweep,-0.12*sweep,0.12*absorb-0.30*sweep);
   if(neck)rotateBoneWorld(neck,vUp,0.24*sweep);
   if(lShoulder)rotateBoneWorld(lShoulder,vUp,-0.24*sweep);
   if(lArm){rotateBoneWorld(lArm,vUp,-0.46*sweep);rotateBoneWorld(lArm,vFront,0.26*sweep);}
   if(lFore)rotateBoneWorld(lFore,vUp,-0.22*sweep);
   if(rArm){rotateBoneWorld(rArm,vUp,-0.26*sweep);rotateBoneWorld(rArm,vLeft,-0.14*sweep);}
   return true;
  }

  if(kind==='groggy'){
   const t=spec.elapsed??0;
   const envIn=smooth(t/0.16);
   const envOut=1-smooth((t-(dur-0.26))/0.26);
   const w=envIn*envOut;
   const gasp=Math.sin(t*7.8);
   const sway=Math.sin(t*4.1);
   applySpine((0.28+0.055*gasp)*w,sway*0.105*w,Math.cos(t*4.1)*0.11*w);
   if(neck)rotateBoneWorld(neck,vLeft,(0.16+0.04*gasp)*w);
   if(head)rotateBoneWorld(head,vFront,-sway*0.09*w);
   if(lShoulder)rotateBoneWorld(lShoulder,vFront,0.12*gasp*w);
   if(rShoulder)rotateBoneWorld(rShoulder,vFront,-0.12*gasp*w);
   if(lArm)rotateBoneWorld(lArm,vLeft,0.22*w);
   if(rArm)rotateBoneWorld(rArm,vLeft,0.22*w);
   return true;
  }

  if(kind==='knockdown'){
   const t=spec.elapsed??0;
   // 1. Initial stagger snap (0..0.28s) + chin tuck (ukemi head protection) through impact.
   if(t<0.30){
    const w=Math.sin((t/0.30)*Math.PI);
    applySpine(-0.22*w,0.05*w,0.08*w);
   }
   // Reflexive ukemi chin-tuck when falling and hitting the ground so back of skull stays clear.
   const tuckW=t<0.22?smooth(t/0.22):t<1.05?1:1-smooth((t-1.05)/0.45);
   if(neck)rotateBoneWorld(neck,vLeft,0.26*tuckW);
   if(head)rotateBoneWorld(head,vLeft,0.16*tuckW);

   // 2. Ground impact bounce when back hits floor (~0.56..0.92s).
   if(t>=0.56&&t<=0.92){
    const u=(t-0.56)/0.36;
    const bounce=Math.sin(u*Math.PI)*Math.exp(-2.8*u);
    applySpine(0.12*bounce,0,0);
   }

   // 3. Reflexive Breakfall Hand-Reach (0.10..1.05s):
   //    Both hands instinctively reach back-down-outward toward the floor to cushion the fall!
   const reachIn=smooth((t-0.08)/0.22);
   const reachOut=1-smooth((t-0.90)/0.40);
   const reachW=reachIn*reachOut;
   if(reachW>1e-3&&lArm&&lFore&&lHand&&rArm&&rFore&&rHand){
    clearance.refresh();
    lArm.computeWorldMatrix(true);rArm.computeWorldMatrix(true);
    vShL.copyFrom(lArm.getAbsolutePosition());
    vShR.copyFrom(rArm.getAbsolutePosition());

    // Target hands back-and-downward toward the floor, cleanly outside hips (never clipping torso or dirt).
    const groundY=floorY+0.06;
    vTgtL.set(
     vShL.x+vLeft.x*0.24-vFront.x*0.26,
     Math.max(groundY,vShL.y-0.36),
     vShL.z+vLeft.z*0.24-vFront.z*0.26
    );
    vTgtR.set(
     vShR.x+vRight.x*0.26-vFront.x*0.22,
     Math.max(groundY,vShR.y-0.34),
     vShR.z+vRight.z*0.26-vFront.z*0.22
    );
    setBodyDir(vPoleL,0.55,-0.45,-0.70);
    setBodyDir(vPoleR,0.55,-0.45,0.70);
    solveArmIK(leftChain,vTgtL,vPoleL,{weight:reachW*0.88,clearance,handMargin:0.04,elbowMargin:0.05});
    solveArmIK(rightChain,vTgtR,vPoleR,{weight:reachW*0.88,clearance,handMargin:0.04,elbowMargin:0.05});
    // Angle sword blade cleanly outward-upward away from legs and ground.
    setBodyDir(vWantBlade,0.35,0.45,0.82);
    keepBladeClearOfFloor(vWantBlade,reachW*0.85);
   }
   return true;
  }

  if(kind==='getUp'){
   // 1. Bridge measured Hips vertical seam at start (+21cm pop) and end (+14cm too tall).
   if(hips){
    const startBridge=1-smooth(p/0.34);
    const endBridge=smooth((p-0.70)/0.30);
    const yDelta=KNOCKDOWN_SEAM.getUpStartDrop*startBridge+KNOCKDOWN_SEAM.getUpEndDrop*endBridge;
    if(Math.abs(yDelta)>1e-5){
     hips.position.y+=yDelta;
     hips.markAsDirty();
     hips.computeWorldMatrix(true);
     hipsPosChanged=true;
    }
   }

   // 2. Torso leans forward over the planted hands as she drives weight onto her feet.
   const drive=Math.sin(clamp01(p/0.58)*Math.PI);
   applySpine(0.18*drive,-0.06*drive,0);
   if(neck)rotateBoneWorld(neck,vLeft,-0.12*drive);

   // 3. REAL GROUND-BRACED PUSH-OFF (2-Bone Arm IK):
   //    Hands stay planted ON the floor (y = floorY + 0.045) while hips lift, then push off
   //    athletically as weight transfers onto the boots!
   clearance.refresh();
   const groundY=floorY+0.045;
   const ax=actor.position.x,az=actor.position.z;

   // Right arm (primary ground push-off beside right hip: planted 0.00..0.48, releases 0.48..0.72).
   if(rArm&&rFore&&rHand){
    const plantR=p<0.46?1:1-smooth((p-0.46)/0.26);
    if(plantR>1e-3){
     rArm.computeWorldMatrix(true);vShR.copyFrom(rArm.getAbsolutePosition());
     // Planted right hand sits cleanly outside her right hip on the ground!
     vTgtR.set(
      ax+vRight.x*0.36-vFront.x*0.06,
      groundY,
      az+vRight.z*0.36-vFront.z*0.06
     );
     // Elbow points backward-up-right so the arm presses straight down into the dirt.
     setBodyDir(vPoleR,0.52,-0.62,0.58);
     solveArmIK(rightChain,vTgtR,vPoleR,{weight:plantR,clearance,handMargin:0.03,elbowMargin:0.045,clavicleShare:0.25});
     // Keep blade pointed cleanly outward-forward parallel to ground (never stabbing floor or leg!).
     setBodyDir(vWantBlade,0.22,0.68,0.70);
     keepBladeClearOfFloor(vWantBlade,plantR*0.92);
    }
   }

   // Left arm (secondary ground brace behind-left 0.00..0.34, then swings forward for counterbalance 0.34..0.68).
   if(lArm&&lFore&&lHand){
    if(p<0.68){
     lArm.computeWorldMatrix(true);vShL.copyFrom(lArm.getAbsolutePosition());
     if(p<0.34){
      const wL=p<0.26?1:1-smooth((p-0.26)/0.08)*0.25;
      // Planted on ground behind-left of hips during initial torso lift.
      vTgtL.set(
       ax+vLeft.x*0.24-vFront.x*0.32,
       groundY+0.015,
       az+vLeft.z*0.24-vFront.z*0.32
      );
      setBodyDir(vPoleL,0.58,-0.55,-0.60);
      solveArmIK(leftChain,vTgtL,vPoleL,{weight:wL,clearance,handMargin:0.03,elbowMargin:0.045,clavicleShare:0.22});
     }else{
      // Push off and swing left shield arm forward-left to counterbalance rising hips!
      const u=smooth((p-0.34)/0.34);
      vHandL.set(ax+vLeft.x*0.24-vFront.x*0.32,groundY+0.015,az+vLeft.z*0.24-vFront.z*0.32);
      vTgtL.set(
       lerp(vHandL.x,vShL.x+vLeft.x*0.18+vFront.x*0.28,u),
       lerp(vHandL.y,vShL.y-0.18,u),
       lerp(vHandL.z,vShL.z+vLeft.z*0.18+vFront.z*0.28,u)
      );
      setBodyDir(vPoleL,-0.25,-0.65,-0.72);
      solveArmIK(leftChain,vTgtL,vPoleL,{weight:1-u,clearance,handMargin:0.05,elbowMargin:0.05});
     }
    }
   }
   return true;
  }

  return false;
 }

 return {
  get ready(){return joints.length>0;},
  restore,
  apply,
  reset:restore,
 };
}
