import {Matrix,Quaternion,Vector3} from '@babylonjs/core';
import {PLAYER_STRIKES} from './player-strikes.js';
import {segmentDistanceSquared} from './melee-collision.js';
import {playerDimensions} from './player-dimensions.js';
import {WolfV02ShieldSweep} from './wolf-v02-shield.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const angles=[-.26,-.13,0,.13,.26,.39,.52,.65,.78,.91,1.04,1.17];
// Whoever lies on the ground (wolf-lie.js) has his back a third of a metre over it: for him, and only for him, the arm may go down two steps further.
const lyingAngles=[...angles,1.30,1.43];
const aimYaws=[-1.04,-.78,-.52,-.26,0,.26,.52,.78,1.04];
const swordLocal=[[-.002,.405,0],[-.002,-.951,0]],shieldLocal=[[-.66,0,.192],[.66,0,.192]];
const body=/^(haunch|flank|ribcage|belly|mane|skull|muzzle|jaw|body|torso|pelvis|spine|chest|neck|head)/;
const neck=/^(neck|mane)(\.|$)/;
const shortGoblins=new Set(['goblin','goblin-warrior','goblin-archer','goblin-shaman']);
export const isLowMeleeTarget=target=>!!target&&(!!target.regularWolfId||shortGoblins.has(target.kind));
// Read the posed neck, rather than the animal's ground/root origin. Only the
// selected upper-body branch is refreshed; no scene/mesh traversal is needed.
export function meleeNeckPoint(target,out){
 if(!target?.regularWolfId)return null;
 (target.nodes?.head??target.nodes?.neck)?.computeWorldMatrix(true);
 const capsule=target.hurtCapsules?.().find(part=>neck.test(part.name??''));
 if(!capsule)return null;
 const [a,b]=capsule.points;return out.set((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);
}
// A low biped presents its posed chest; a quadruped presents the fitted neck.
export function meleeApproachPoint(target,out){
 if(shortGoblins.has(target?.kind)){
  const chest=target.nodes?.Chest??target.nodes?.['mixamorig:Spine2'];
  if(chest)return chest.getAbsolutePosition();
 }
 return meleeNeckPoint(target,out)??target?.actor?.position;
}
function neighbors(center,step,low,high){
 const a=clamp(center-step,low,high),b=clamp(center,low,high),c=clamp(center+step,low,high);
 return a===b?b===c?[b]:[b,c]:b===c?[a,b]:[a,b,c];
}
function rotateCS(point,pivot,axis,c,s,out){
 const x=point[0]-pivot.x,y=point[1]-pivot.y,z=point[2]-pivot.z,d=axis.x*x+axis.y*y+axis.z*z,omc=1-c;
 out[0]=pivot.x+x*c+(axis.y*z-axis.z*y)*s+axis.x*d*omc;
 out[1]=pivot.y+y*c+(axis.z*x-axis.x*z)*s+axis.y*d*omc;
 out[2]=pivot.z+z*c+(axis.x*y-axis.y*x)*s+axis.z*d*omc;
}
function rotate(point,pivot,axis,angle,out){
 rotateCS(point,pivot,axis,Math.cos(angle),Math.sin(angle),out);
}

// Adapt the real weapon pose to the selected animal or short biped. Only arm rotations are
// added after native animation, then restored before the next sample. Damage
// still requires the ordinary real 3D weapon sweep; no synthetic low hit volume.
export class PlayerMeleeAim{
 constructor(asset){
  const nodes=[...asset.transformNodes,...asset.meshes];
  this.arms=Object.fromEntries(['Right','Left'].map(side=>{
   const node=nodes.find(n=>n.name==='mixamorig:'+side+'Arm');
   const forearm=nodes.find(n=>n.name==='mixamorig:'+side+'ForeArm'),hand=nodes.find(n=>n.name==='mixamorig:'+side+'Hand');
   return [side,node?{node,original:Quaternion.Identity(),branch:[node,...node.getDescendants(false)],changed:false,elbow:forearm&&hand?{node:forearm,hand,original:Quaternion.Identity(),changed:false}:null}:null];
  }));
  this.weapons={Right:nodes.find(n=>n.name==='Golden_Oathblade'),Left:nodes.find(n=>n.name==='Bunnyguard_Shield')};
  // Reuse the identical cached visible-face hull used by the real contact
  // sweep. A centreline cannot select the low edge of a held shield.
  this.shieldSweep=new WolfV02ShieldSweep();this.shieldLines=[];
  this.representativeShieldProfile=[];this.bodyCapsules=[];this.neckFlags=[];
  this.fitExtended=[];this.fitYawed=[];
  this.representativeShieldLines=[];this.elbowPivot=new Vector3();this.elbowAxis=new Vector3();this.upperDirection=new Vector3();this.lowerDirection=new Vector3();this.extended=[[0,0,0],[0,0,0]];
  this.axis=new Vector3();this.up=new Vector3(0,1,0);this.localAxis=new Vector3();this.localUp=new Vector3();this.pivot=new Vector3();this.point=new Vector3();this.inverseParent=Matrix.Identity();this.localDelta=Quaternion.Identity();this.yawDelta=Quaternion.Identity();this.combinedDelta=Quaternion.Identity();
  this.endpoints=[[0,0,0],[0,0,0]];this.yawed=[[0,0,0],[0,0,0]];this.rotated=[[0,0,0],[0,0,0]];this.reset();
 }
 reset(){this.restore();this.action=null;this.target=this.candidate=null;this.pitch=this.yaw=this.extension=0;this.lastPitch=this.lastYaw=this.lastExtension=0;this.lastError=this.lastNeckError=null;this.resetFit();}
 resetFit(){this.fitReady=false;this.fitClock=0;this.lastWideTime=-Infinity;this.wideMissed=false;this.fitPitch=this.fitYaw=this.fitExtension=0;this.fullFitCount=this.localFitCount=0;}
 // for-in over the two arms (Object.values made an array, twice per frame).
 restore(){const arms=this.arms;for(const side in arms){const arm=arms[side];if(arm&&(arm.changed||arm.elbow?.changed)){if(arm.changed)arm.node.rotationQuaternion.copyFrom(arm.original);if(arm.elbow?.changed){arm.elbow.node.rotationQuaternion.copyFrom(arm.elbow.original);arm.elbow.changed=false;}arm.changed=false;for(const node of arm.branch){node.markAsDirty();node.computeWorldMatrix();}}}}
 begin(result,player,target,chapterMelee=false){
  if(result.actionId===this.action)return;
  this.action=result.actionId;this.pitch=this.yaw=this.extension=0;
  this.resetFit();
  // The foe chosen at the start stays a candidate for the whole action: the
  // judgment leap (and the light-combo step) closes from beyond 3 m, and an
  // aim decided only at the first frame left the descending blade at the
  // player's own chest height, above a standing fox.
  this.candidate=(target?.regularWolfId||chapterMelee&&isLowMeleeTarget(target))?target:null;this.target=null;this.acquire(player);
 }
 acquire(player){
  const target=this.candidate;if(this.target||!target?.active||!(target.brain?.hp>0))return;
  const dx=target.actor.position.x-player.position.x,dz=target.actor.position.z-player.position.z,distance=Math.hypot(dx,dz);
  const forward=distance>1e-6?(dx*Math.sin(player.rotation.y)+dz*Math.cos(player.rotation.y))/distance:1;
  if(distance<3&&forward>.2)this.target=target;
 }
 apply(result,player,dt=1/60){
  this.restore();if(result?.actionId===this.action)this.acquire(player);const strikes=PLAYER_STRIKES[result?.state],target=this.target;
  if(!strikes||result.actionId!==this.action||result.captured||result.staggered||result.guarding||result.shieldPending||!target?.active||target.brain?.hp<=0){this.pitch=0;return;}
  const time=result.clipTime??0,end=strikes.at(-1).to,envelope=clamp(time/.22,0,1)*clamp((end+.18-time)/.18,0,1);
  if(envelope<=0)return;
  const side=result.state==='shieldPush'?'Left':'Right',arm=this.arms[side],weapon=this.weapons[side];if(!arm||!weapon)return;
  // Equipment must really descend from the adjusted shoulder.
  if(!arm.branch.includes(weapon))return;
  if(target.preparePlayerMeleePose)target.preparePlayerMeleePose(player,result);
  else (target.nodes?.head??target.nodes?.neck)?.computeWorldMatrix(true);
  const capsules=target.hurtCapsules?.();if(!capsules?.length)return;
  this.bodyCapsules.length=0;
  const biped=shortGoblins.has(target.kind);
  for(let i=0;i<capsules.length;i++){
   const capsule=capsules[i];
   // Both goblin rigs expose the real hip-to-chest and chest-to-head capsules first.
   // The legacy extra upright assistance capsule is never a weapon-pose target.
   if(biped?i>1:!body.test(capsule.name??''))continue;
   this.neckFlags[this.bodyCapsules.length]=biped?i===1:neck.test(capsule.name??'');
   this.bodyCapsules.push(capsule);
  }
  if(!this.bodyCapsules.length)return;
  this.fitClock+=Math.max(0,dt);
  const pitches=target.animator?.lieShare?.()>.5?lyingAngles:angles;
  const local=side==='Left'?shieldLocal:swordLocal;
  weapon.computeWorldMatrix(true);const matrix=weapon.getWorldMatrix();
  for(let i=0;i<2;i++){Vector3.TransformCoordinatesFromFloatsToRef(...local[i],matrix,this.point);this.point.toArray(this.endpoints[i]);}
  let lines=[this.endpoints];
  if(side==='Left'&&this.shieldSweep.warm(weapon)){
   const profile=this.shieldSweep.profile;
   if(this.shieldLines.length!==profile.length){this.shieldLines=profile.map(()=>[[0,0,0],[0,0,0]]);const rows=[.17,.5,.83].map(part=>Math.round((profile.length-1)*part));this.representativeShieldLines=rows.map(row=>this.shieldLines[row]);this.representativeShieldProfile=rows.map(row=>profile[row]);}
   for(let row=0;row<this.representativeShieldProfile.length;row++)for(let end=0;end<2;end++){Vector3.TransformCoordinatesToRef(this.representativeShieldProfile[row][end],matrix,this.point);this.point.toArray(this.representativeShieldLines[row][end]);}
   lines=this.representativeShieldLines;
  }
  this.pivot.copyFrom(arm.node.getAbsolutePosition());this.axis.set(Math.cos(player.rotation.y),0,-Math.sin(player.rotation.y));
  let extensionLimit=0;
  if(side==='Left'&&arm.elbow){
   this.elbowPivot.copyFrom(arm.elbow.node.getAbsolutePosition());this.elbowPivot.subtractToRef(this.pivot,this.upperDirection);this.upperDirection.normalize();
   arm.elbow.hand.getAbsolutePosition().subtractToRef(this.elbowPivot,this.lowerDirection);this.lowerDirection.normalize();Vector3.CrossToRef(this.lowerDirection,this.upperDirection,this.elbowAxis);
   // Extend only the native elbow bend, leaving a seven-degree pre-bend. This
   // cannot hyperextend the chain and never changes either segment length.
   if(this.elbowAxis.lengthSquared()>1e-8){this.elbowAxis.normalize();extensionLimit=clamp(Math.acos(clamp(Vector3.Dot(this.upperDirection,this.lowerDirection),-1,1))-.12,0,Math.PI/3);}
  }
  const extensions=extensionLimit>.01?[0,extensionLimit*.5,extensionLimit]:[0];
  const margin=side==='Left'?playerDimensions(player).shieldStrikeRadius:playerDimensions(player).bladeRadius;
  let best=0,bestYaw=0,bestExtension=0,bestScore=Infinity,bestError=Infinity,bestNeckError=Infinity;
  while(this.fitExtended.length<lines.length){this.fitExtended.push([[0,0,0],[0,0,0]]);this.fitYawed.push([[0,0,0],[0,0,0]]);}
  // The same elbow/yaw span is evaluated at many shoulder pitches. Precompute trig
  // tables once per candidate set (cuts ~1944 trig calls/search to ~21 on mobile)
  // while preserving the exact candidate & tie-break order.
  const pitchCos=this._pitchCos??(this._pitchCos=new Float64Array(16));
  const pitchSin=this._pitchSin??(this._pitchSin=new Float64Array(16));
  const capsuleReach=this._capsuleReach??(this._capsuleReach=new Float64Array(32));
  const capsuleReachSq=this._capsuleReachSq??(this._capsuleReachSq=new Float64Array(32));
  const capCount=this.bodyCapsules.length;
  for(let part=0;part<capCount;part++){const r=this.bodyCapsules[part].radius+margin;capsuleReach[part]=r;capsuleReachSq[part]=r*r;}
  const search=(turns,yaws,elbows)=>{
   const pLen=turns.length;
   for(let pi=0;pi<pLen;pi++){pitchCos[pi]=Math.cos(turns[pi]);pitchSin[pi]=Math.sin(turns[pi]);}
   for(const extension of elbows){
    const extC=extension?Math.cos(extension):1,extS=extension?Math.sin(extension):0;
    for(let row=0;row<lines.length;row++)for(let end=0;end<2;end++){
     if(extension)rotateCS(lines[row][end],this.elbowPivot,this.elbowAxis,extC,extS,this.fitExtended[row][end]);
     else{const src=lines[row][end],dst=this.fitExtended[row][end];dst[0]=src[0];dst[1]=src[1];dst[2]=src[2];}
    }
    const extSq=extension*extension;
    for(const yaw of yaws){
     const yawC=Math.cos(yaw),yawS=Math.sin(yaw);
     for(let row=0;row<lines.length;row++)for(let end=0;end<2;end++)rotateCS(this.fitExtended[row][end],this.pivot,this.up,yawC,yawS,this.fitYawed[row][end]);
     const yawExtSq=yaw*yaw+extSq;
     for(let pi=0;pi<pLen;pi++){
      const angle=turns[pi],pC=pitchCos[pi],pS=pitchSin[pi];
      let error=Infinity,neckError=Infinity;
      for(let row=0;row<lines.length;row++){
       const span=this.fitYawed[row];rotateCS(span[0],this.pivot,this.axis,pC,pS,this.rotated[0]);rotateCS(span[1],this.pivot,this.axis,pC,pS,this.rotated[1]);
       for(let part=0;part<capCount;part++){
        const capsule=this.bodyCapsules[part],d2=segmentDistanceSquared(this.rotated[0],this.rotated[1],capsule.points[0],capsule.points[1]);
        const gap=d2<=capsuleReachSq[part]?0:Math.sqrt(d2)-capsuleReach[part];
        if(gap<error)error=gap;
        if(this.neckFlags[part]&&gap<neckError)neckError=gap;
       }
       if(neckError===0)break;
      }
      // Real contact takes priority. Among reachable poses prefer the neck; if it
      // is physically out of reach retain a genuine torso hit, never stretch.
      const score=(error>.003?1+error*error*40:0)+Math.min(.5,neckError*neckError)*.25+(angle*angle+yawExtSq)*.00025;
      if(score<bestScore){bestScore=score;best=angle;bestYaw=yaw;bestExtension=extension;bestError=error;bestNeckError=neckError;if(score===0)return;}
     }
    }
   }
  };
  if(this.fitReady){
   // Follow the prior fit with at most 3x3x3 nearby candidates. The complete
   // bounded grid is a warm-up/recovery operation, not per-frame work.
   search(neighbors(this.fitPitch,.13,-.26,pitches.at(-1)),neighbors(this.fitYaw,.26,-1.04,1.04),extensionLimit>.01?neighbors(this.fitExtension,.26,0,extensionLimit):[0]);this.localFitCount++;
  }
  const contactLead=time>=strikes[0].from-.28&&time<=end;
  // The wide grid is 324 poses (85 ms on a phone, recording 2026-11-20). When it could not
  // reach the target it will not reach it 0.15 s later either: wait longer before the next one.
  if(!this.fitReady||((bestError>.005||bestNeckError>.04)&&contactLead&&this.fitClock-this.lastWideTime>=(this.wideMissed?.6:.15))){
   search(pitches,aimYaws,extensions);this.fitReady=true;this.lastWideTime=this.fitClock;this.fullFitCount++;
   this.wideMissed=bestError>.005||bestNeckError>.04;
  }
  this.fitPitch=best;this.fitYaw=bestYaw;this.fitExtension=bestExtension;
  const desired=best*envelope,limit=Math.max(0,dt)*8;this.pitch+=clamp(desired-this.pitch,-limit,limit);this.yaw+=clamp(bestYaw*envelope-this.yaw,-limit,limit);this.extension+=clamp(bestExtension*envelope-this.extension,-limit,limit);
  // The native clip can straighten faster than the additive slew rate. Its
  // CURRENT bend allowance always takes precedence over temporal smoothing.
  this.extension=clamp(this.extension,0,extensionLimit);this.lastPitch=this.pitch;this.lastYaw=this.yaw;this.lastExtension=this.extension;this.lastError=bestError;this.lastNeckError=bestNeckError;
  if(Math.abs(this.pitch)+Math.abs(this.yaw)+Math.abs(this.extension)<1e-6)return;
  if(side==='Left'&&arm.elbow&&Math.abs(this.extension)>1e-6){
   arm.elbow.original.copyFrom(arm.elbow.node.rotationQuaternion);const parentMatrix=arm.elbow.node.parent.getWorldMatrix();parentMatrix.invertToRef(this.inverseParent);
   Vector3.TransformNormalToRef(this.elbowAxis,this.inverseParent,this.localAxis);this.localAxis.normalize();if(parentMatrix.determinant()<0)this.localAxis.scaleInPlace(-1);
   Quaternion.RotationAxisToRef(this.localAxis,this.extension,this.localDelta);this.localDelta.multiplyToRef(arm.elbow.original,arm.elbow.node.rotationQuaternion);arm.elbow.changed=true;
  }
  arm.original.copyFrom(arm.node.rotationQuaternion);const parentMatrix=arm.node.parent.getWorldMatrix();parentMatrix.invertToRef(this.inverseParent);
  Vector3.TransformNormalToRef(this.axis,this.inverseParent,this.localAxis);this.localAxis.normalize();if(parentMatrix.determinant()<0)this.localAxis.scaleInPlace(-1);
  Vector3.TransformNormalToRef(this.up,this.inverseParent,this.localUp);this.localUp.normalize();if(parentMatrix.determinant()<0)this.localUp.scaleInPlace(-1);
  Quaternion.RotationAxisToRef(this.localAxis,this.pitch,this.localDelta);Quaternion.RotationAxisToRef(this.localUp,this.yaw,this.yawDelta);this.localDelta.multiplyToRef(this.yawDelta,this.combinedDelta);this.combinedDelta.multiplyToRef(arm.original,arm.node.rotationQuaternion);arm.changed=true;
  for(const node of arm.branch){node.markAsDirty();node.computeWorldMatrix();}
 }
}
