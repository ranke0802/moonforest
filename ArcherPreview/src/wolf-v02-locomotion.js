import {Quaternion,Vector3} from '@babylonjs/core';
import {playerDimensions} from './player-dimensions.js';
import {WOLF_V02_GAIT,WOLF_V02_BRACE} from './wolf-v02-spec.js';
import {foesOn} from './calm-foes.js';

const up=new Vector3(0,1,0),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const angleDelta=(to,from)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
const RUN_STANCE=Object.freeze({'fore.L':[.58-17/30,.72-17/30],'fore.R':[.1216666667,.2616666667],'hind.L':[.2916666667,.3916666667],'hind.R':[.3583333333,.4583333333]});
function braceSupport(clip,name){
 const phases=clip?.supportPhases;
 if(Array.isArray(phases))return phases.filter(phase=>phase.feet.includes(name+'.paw')).map(phase=>[phase.start,phase.end]);
 return phases?.[name]??((name==='fore.R'||name==='hind.L')?[[0,.04],[.40,.90]]:[[0,.43],[.82,.90]]);
}

// A single post-sampler pose owner. All vectors, quaternions and original-pose
// slots live with the actor. The next animation sample always starts from its
// unadjusted pose, including when a transition captures its blend origin.
export class WolfV02LocomotionPose{
 constructor(encounter){
  this.e=encounter;this.slots=new Map();this.edited=false;this.sample=-1;
  this.parent=Quaternion.Identity();this.world=Quaternion.Identity();this.delta=Quaternion.Identity();this.local=Quaternion.Identity();this.desired=Quaternion.Identity();
  this.a=new Vector3();this.b=new Vector3();this.c=new Vector3();this.d=new Vector3();this.v=new Vector3();this.bend=new Vector3();this.knee=new Vector3();this.from=new Vector3();this.to=new Vector3();this.forward=new Vector3();this.right=new Vector3();
  for(const name of ['pelvis','spine','chest','neck','head',...['fore.L','fore.R','hind.L','hind.R'].flatMap(n=>[n+'.upper',n+'.lower',n.startsWith('hind')?n+'.metatarsal':n+'.paw',n+'.paw'])]){
   const node=encounter.nodes[name];if(node&&!this.slots.has(node))this.slots.set(node,{node,original:Quaternion.Identity(),changed:false,branch:[]});
  }
  // The sampler already orders this actor's imported nodes parent first. Cache
  // only the descendants each editable joint can affect; a knee/head change
  // must not invalidate the other legs, torso or imported root every time.
  for(const slot of this.slots.values())for(const node of encounter.animator.nodes){
   for(let ancestor=node;ancestor;ancestor=ancestor.parent)if(ancestor===slot.node){slot.branch.push(node);break;}
  }
  const brace=encounter.config.catalog.find(clip=>clip.name===WOLF_V02_BRACE);
  this.legs=['fore.L','fore.R','hind.L','hind.R'].map(name=>({name,upper:encounter.nodes[name+'.upper'],lower:encounter.nodes[name+'.lower'],end:encounter.nodes[name+(name.startsWith('hind')?'.metatarsal':'.paw')],foot:encounter.nodes[name+'.paw'],anchor:new Vector3(),previous:new Vector3(),offset:new Vector3(),endWorld:Quaternion.Identity(),footWorld:Quaternion.Identity(),planted:false,braceSupport:braceSupport(brace,name)}));
  this.maxReachError=0;this.releasedPlants=0;this.serial=null;
  this.alertPosition=Vector3.Zero();this.emphasis=Quaternion.Identity();
  this.watchHeadBase=Quaternion.Identity();this.watchNeckBase=Quaternion.Identity();this.watchChest=new Vector3();this.watchMuzzle=new Vector3();this.watchMuzzleOffset=encounter.contactShape?.('jaw','maul')?.offset??new Vector3(0,.11,.01);
  this.watchYaw=this.watchPitch=0;this.watchSample=-1;this.watchActive=false;
  this.motionProfile={alertDropRatio:.065,diagonalYaw:.09,diagonalRoll:.045,...encounter.config.motionProfile};
  // How deep it crouches: by the length of its upper arm as the skeleton has it. (Measured between the joints of the first picture it came out
  // otherwise in the last figures from one place, and one moment, to the next: a picture's matrices round, tests/v04-calm-foes.test.js.)
  const {upper,lower}=this.legs[0],bone=lower.parent===upper?lower.position.length():Vector3.Distance(upper.getAbsolutePosition(),lower.getAbsolutePosition())/encounter.config.scale;
  this.alertDrop=Math.min(.04,bone*this.motionProfile.alertDropRatio);
 }
 restore(){
  if(this.edited&&this.sample===this.e.animator.samples)for(const slot of this.slots.values()){if(slot.changed)slot.node.rotationQuaternion.copyFrom(slot.original);if(slot.positionChanged)slot.node.position.copyFrom(this.alertPosition);}
  for(const slot of this.slots.values())slot.positionChanged=false;
  for(const slot of this.slots.values())slot.changed=false;
  this.edited=false;
 }
 remember(node){const slot=this.slots.get(node);if(!slot.changed){slot.original.copyFrom(node.rotationQuaternion);slot.changed=true;}this.edited=true;this.sample=this.e.animator.samples;}
 refresh(node){
  // Babylon propagates this invalidation to children. Mark the changed joint
  // once, then refresh its cached descendants parent first without forcing or
  // recursively invalidating the same branch again for every descendant.
  // The joint itself is worked out at once (its turn in the world is read straight from it); what hangs from it when it is asked for: the engine makes a marked
  // matrix there and then (?fast-foes=0: all at once).
  node.markAsDirty();if(foesOn()){node.computeWorldMatrix();return;}for(const affected of this.slots.get(node).branch)affected.computeWorldMatrix();
 }
 setWorldRotation(node,rotation){
  // TransformNode caches the same matrix decomposition until its world matrix
  // changes. Feet sharing a pelvis and repeated head/neck corrections can read
  // that parent rotation without decomposing it again. Refresh the matrix first:
  // absoluteRotationQuaternion by itself does not compute a dirty parent.
  this.remember(node);node.parent.getWorldMatrix();this.parent.copyFrom(node.parent.absoluteRotationQuaternion);this.parent.conjugateInPlace();this.parent.multiplyToRef(rotation,this.local);node.rotationQuaternion.copyFrom(this.local).normalize();this.refresh(node);
 }
 rotateWorld(node,rotation){node.getWorldMatrix();this.world.copyFrom(node.absoluteRotationQuaternion);rotation.multiplyToRef(this.world,this.desired);this.setWorldRotation(node,this.desired);}
 turnToward(node,radians){if(Math.abs(radians)<1e-7)return;Quaternion.RotationAxisToRef(up,radians,this.delta);this.rotateWorld(node,this.delta);}
 alertCrouch(){
  const e=this.e,b=e.brain;
  if(b.hp<=0||b.stagger||b.behavior!=='flank')return;
  const pelvis=e.nodes.pelvis,slot=this.slots.get(pelvis);if(!slot)return;
  this.alertPosition.copyFrom(pelvis.position);slot.positionChanged=true;this.edited=true;this.sample=e.animator.samples;
  pelvis.position.y-=this.alertDrop;this.refresh(pelvis);
 }
 groundAlertFeet(){
  const e=this.e;
  for(const leg of this.legs){if(leg.planted)continue;const p=leg.foot.getAbsolutePosition(),floor=(e.world.terrain?.heightAt?.(p.x,p.z)??e.actor.position.y)+.008;if(p.y>=floor)continue;
   this.plant(leg);leg.anchor.y=floor;this.solveLeg(leg);leg.planted=false;
  }
 }
 attackEmphasis(){
  const e=this.e,b=e.brain,a=b.action;
  if(b.mode!=='attack'||!a||a.momentumRam||a.id==='pin')return;
  // Enlarge the existing diagonal upper-body rotation, never limb lengths.
  const time=b.time,peak=a.impact,width=.17,weight=Math.max(0,1-Math.abs(time-peak)/width);if(!weight)return;
  const sign=a.id==='paw-swipe'?-1:1,node=e.nodes.chest;
  this.remember(node);Quaternion.RotationYawPitchRollToRef(sign*this.motionProfile.diagonalYaw*weight,0,sign*this.motionProfile.diagonalRoll*weight,this.emphasis);node.rotationQuaternion.multiplyToRef(this.emphasis,this.local);node.rotationQuaternion.copyFrom(this.local);this.refresh(node);
 }
 aimJoint(node,head,player,height,yawLimit,pitchLimit,fraction=1){
  let p=head.getAbsolutePosition();Vector3.TransformNormalToRef(up,head.getWorldMatrix(),this.forward);
  let yaw=Math.atan2(this.forward.x,this.forward.z),target=Math.atan2(player.x-p.x,player.z-p.z);
  this.turnToward(node,clamp(angleDelta(target,yaw)*fraction,-yawLimit,yawLimit));
  p=head.getAbsolutePosition();Vector3.TransformNormalToRef(up,head.getWorldMatrix(),this.forward);
  yaw=Math.atan2(this.forward.x,this.forward.z);this.right.set(Math.cos(yaw),0,-Math.sin(yaw));
  const pitch=Math.atan2(this.forward.y,Math.hypot(this.forward.x,this.forward.z)),targetPitch=Math.atan2(player.y+height-p.y,Math.hypot(player.x-p.x,player.z-p.z));
  Quaternion.RotationAxisToRef(this.right,-clamp((targetPitch-pitch)*fraction,-pitchLimit,pitchLimit),this.delta);this.rotateWorld(node,this.delta);
 }
 applyWatchAngles(yaw,pitch,sourceYaw){
  const head=this.e.nodes.head,neck=this.e.nodes.neck;
  neck.rotationQuaternion.copyFrom(this.watchNeckBase);head.rotationQuaternion.copyFrom(this.watchHeadBase);this.refresh(neck);
  this.turnToward(neck,yaw*.32);this.right.set(Math.cos(sourceYaw+yaw),0,-Math.sin(sourceYaw+yaw));Quaternion.RotationAxisToRef(this.right,-pitch*.32,this.delta);this.rotateWorld(neck,this.delta);
  this.turnToward(head,yaw*.68);Quaternion.RotationAxisToRef(this.right,-pitch*.68,this.delta);this.rotateWorld(head,this.delta);
 }
 watchAnglesClear(headDistance,muzzleDistance,muzzleHeight,baseDot){
  const e=this.e,head=e.nodes.head,jaw=e.nodes.jaw??head;
  this.watchChest.subtractToRef(head.getAbsolutePosition(),this.to);const distance=this.to.length();this.to.scaleInPlace(1/Math.max(1e-8,distance));Vector3.TransformNormalToRef(up,head.getWorldMatrix(),this.forward);this.forward.normalize();
  Vector3.TransformCoordinatesToRef(this.watchMuzzleOffset,jaw.getWorldMatrix(),this.watchMuzzle);
  return Vector3.Dot(this.forward,this.to)<=Math.min(-.08,baseDot+.3)&&distance>=headDistance*.94&&Vector3.Distance(this.watchMuzzle,this.watchChest)>=muzzleDistance*.94&&this.watchMuzzle.y>=muzzleHeight-.04*e.config.scale;
 }
 aimWatch(){
  const e=this.e,head=e.nodes.head,neck=e.nodes.neck,jaw=e.nodes.jaw??head,player=e.player.position;
  this.watchHeadBase.copyFrom(head.rotationQuaternion);this.watchNeckBase.copyFrom(neck.rotationQuaternion);this.watchChest.copyFrom(e.nodes.chest.getAbsolutePosition());
  const origin=head.getAbsolutePosition();this.watchChest.subtractToRef(origin,this.to);const headDistance=this.to.length();this.to.scaleInPlace(1/Math.max(1e-8,headDistance));
  Vector3.TransformNormalToRef(up,head.getWorldMatrix(),this.forward);this.forward.normalize();const baseDot=Vector3.Dot(this.forward,this.to),yaw=Math.atan2(this.forward.x,this.forward.z),pitch=Math.atan2(this.forward.y,Math.hypot(this.forward.x,this.forward.z));
  Vector3.TransformCoordinatesToRef(this.watchMuzzleOffset,jaw.getWorldMatrix(),this.watchMuzzle);const muzzleDistance=Vector3.Distance(this.watchMuzzle,this.watchChest),muzzleHeight=this.watchMuzzle.y;
  const targetYaw=angleDelta(Math.atan2(player.x-origin.x,player.z-origin.z),yaw),targetPitch=Math.atan2(player.y+playerDimensions(e.player).bodyAimHeight-origin.y,Math.hypot(player.x-origin.x,player.z-origin.z))-pitch;
  // Behind the shoulders, keep a visible bounded side glance. The anatomical
  // clearance guard below still prevents curling the face into the chest.
  let desiredYaw=clamp(targetYaw,-.90,.90),desiredPitch=clamp(targetPitch,-.28,.28);
  const sameSample=this.watchActive&&this.watchSample===e.animator.samples;
  if(sameSample){this.applyWatchAngles(this.watchYaw,this.watchPitch,yaw);return;}
  // Find a safe TARGET before advancing the persistent attention state. The
  // old guard halved that state after every rejected frame, then rebuilt it on
  // the next one: a stationary opponent could cause large repeating snaps.
  let safe=false;
  for(let attempt=0;attempt<4;attempt++){
   this.applyWatchAngles(desiredYaw,desiredPitch,yaw);
   if(this.watchAnglesClear(headDistance,muzzleDistance,muzzleHeight,baseDot)){safe=true;break;}
   desiredYaw*=.5;desiredPitch*=.5;
  }
  if(!safe)desiredYaw=desiredPitch=0;
  if(!this.watchActive)this.watchYaw=this.watchPitch=0;
  const dt=Math.max(0,e.dt??0),fromYaw=this.watchYaw,fromPitch=this.watchPitch,dy=desiredYaw-fromYaw,dp=desiredPitch-fromPitch;
  const fraction=Math.min(1,Math.abs(dy)>1e-8?1.2*dt/Math.abs(dy):1,Math.abs(dp)>1e-8?.82*dt/Math.abs(dp):1);
  let nextYaw=fromYaw+dy*fraction,nextPitch=fromPitch+dp*fraction;
  this.applyWatchAngles(nextYaw,nextPitch,yaw);
  if(!this.watchAnglesClear(headDistance,muzzleDistance,muzzleHeight,baseDot)){
   // A changing authored source pose can move the old feasible boundary. Use
   // the already safe target rather than feeding a half-angle into next frame.
   nextYaw=desiredYaw;nextPitch=desiredPitch;this.applyWatchAngles(nextYaw,nextPitch,yaw);
  }
  this.watchYaw=nextYaw;this.watchPitch=nextPitch;this.watchSample=e.animator.samples;this.watchActive=true;
 }
 aim(){
  const e=this.e,b=e.brain;
  if(!e.player||b.hp<=0||b.stagger||['down','recover'].includes(b.mode)||b.behavior==='rest'){this.watchActive=false;return;}
  if(b.mode==='attack'&&b.action?.authoredAttention){this.watchActive=false;return;}
  const head=e.nodes.head,neck=e.nodes.neck,player=e.player.position;
  const height=playerDimensions(e.player).bodyAimHeight;
  if(b.mode==='attack'){
   this.watchActive=false;
   // Counter-aim only the head while the authored neck/chest carry the diagonal
   // strike. Applying bounded yaw/pitch to the sampled quaternion keeps its
   // authored roll; no look-at basis, root turn or changed charge path is used.
   this.aimJoint(head,head,player,height,.70,.35);return;
  }
  this.aimWatch();
 }
 resetPlants(){for(const leg of this.legs)leg.planted=false;this.serial=null;}
 capturePreviousFeet(){for(const leg of this.legs)leg.previous.copyFrom(leg.foot.getAbsolutePosition());this.hasPreviousFeet=true;}
 plantRun(){
  const e=this.e,b=e.brain;
  const firstSample=this.serial!==b.serial;
  if(firstSample){this.resetPlants();this.serial=b.serial;}
  for(const leg of this.legs){
   const range=RUN_STANCE[leg.name],phase=b.time-WOLF_V02_GAIT.runSourceStart,stance=phase>=range[0]&&phase<=range[1];
   if(!stance){leg.planted=false;continue;}
   this.plant(leg,firstSample||e.animator.blend<1);this.solveLeg(leg);
  }
 }
 plantBrace(){
  const e=this.e,b=e.brain,firstSample=this.serial!==b.serial;
  if(firstSample){this.resetPlants();this.serial=b.serial;}
  for(const leg of this.legs){
   let stance=false;for(const range of leg.braceSupport)if(b.time>=range[0]&&b.time<=range[1]){stance=true;break;}
   if(!stance){leg.planted=false;continue;}
   this.plant(leg,firstSample);this.solveLeg(leg);
  }
 }
 plant(leg,usePrevious=false){
  if(leg.planted)return;
  leg.anchor.copyFrom(usePrevious&&this.hasPreviousFeet?leg.previous:leg.foot.getAbsolutePosition());leg.offset.copyFrom(leg.foot.getAbsolutePosition()).subtractInPlace(leg.end.getAbsolutePosition());
  leg.end.getWorldMatrix().decompose(undefined,leg.endWorld);leg.foot.getWorldMatrix().decompose(undefined,leg.footWorld);leg.planted=true;
 }
 plantOrbit(left){
  const e=this.e,b=e.brain,duration=e.animator.durations[b.state],phase=b.time/duration;
  const firstSample=this.serial!==b.serial;
  if(firstSample){this.resetPlants();this.serial=b.serial;}
  for(const leg of this.legs){
   const first=left?(leg.name==='fore.L'||leg.name==='hind.R'):(leg.name==='fore.R'||leg.name==='hind.L');
   const stance=first?phase<.5:phase>=.5&&phase<1;
   if(!stance){leg.planted=false;continue;}
   this.plant(leg,firstSample);
   this.solveLeg(leg);
  }
 }
 solveLeg(leg){
  this.a.copyFrom(leg.upper.getAbsolutePosition());this.b.copyFrom(leg.lower.getAbsolutePosition());this.c.copyFrom(leg.end.getAbsolutePosition());
  leg.anchor.subtractToRef(leg.offset,this.d);this.d.subtractToRef(this.a,this.v);
  const l1=Vector3.Distance(this.a,this.b),l2=Vector3.Distance(this.b,this.c),requested=this.v.length(),maximum=l1+l2-1e-5,minimum=Math.abs(l1-l2)+1e-5;
  const excess=Math.max(0,requested-maximum,minimum-requested);this.maxReachError=Math.max(this.maxReachError,excess);
  // A moving target can pull an old plant outside the fixed-length chain.
  // Release it and let the authored lift finish; never stretch a leg to chase.
  if(excess>.025){leg.planted=false;this.releasedPlants++;this.e.brain.stalkBlocked=true;return;}
  const distance=clamp(requested,minimum,maximum);this.v.scaleInPlace(1/Math.max(requested,1e-8));
  this.b.subtractToRef(this.a,this.bend);this.v.scaleToRef(Vector3.Dot(this.bend,this.v),this.from);this.bend.subtractInPlace(this.from);
  if(this.bend.lengthSquared()<1e-10)return;
  this.bend.normalize();const along=(distance*distance+l1*l1-l2*l2)/(2*distance),height=Math.sqrt(Math.max(0,l1*l1-along*along));
  this.v.scaleToRef(along,this.knee);this.knee.addInPlace(this.a);this.bend.scaleToRef(height,this.from);this.knee.addInPlace(this.from);
  this.b.subtractToRef(this.a,this.from).normalize();this.knee.subtractToRef(this.a,this.to).normalize();Quaternion.FromUnitVectorsToRef(this.from,this.to,this.delta);this.rotateWorld(leg.upper,this.delta);
  this.b.copyFrom(leg.lower.getAbsolutePosition());this.c.copyFrom(leg.end.getAbsolutePosition());this.c.subtractToRef(this.b,this.from).normalize();this.d.subtractToRef(this.b,this.to).normalize();Quaternion.FromUnitVectorsToRef(this.from,this.to,this.delta);this.rotateWorld(leg.lower,this.delta);
  this.setWorldRotation(leg.end,leg.endWorld);if(leg.end!==leg.foot)this.setWorldRotation(leg.foot,leg.footWorld);
 }
}
