import {Vector3} from '@babylonjs/core';
import {addChargeWindup} from './v03/attack-tells.js';
import {WolfV02Encounter} from './wolf-v02-encounter.js';
import {WolfV02Brain,WOLF_V02_COMBAT_PROFILES} from './wolf-v02-spec.js';
import {WolfV02HurtVolumes} from './wolf-v02-hurt.js';
import {WOLF_CLIPS} from './wolf-spec.js';
import {WOLF_V02_ACTIVE_CLIP_NAMES} from './wolf-v02-clip-names.js';
import {REGULAR_WOLF_VARIANTS,regularWolfBalance,regularWolfRuntimeProfile} from './regular-wolf-spec.js';
import {playerDimensions} from './player-dimensions.js';
import {RegularBoarBrain} from './regular-boar-brain.js';

export class RegularWolfEncounter extends WolfV02Encounter{
 constructor(world,onChange,onDamage,onPlayerHit,options={}){
  super(world,onChange,onDamage,onPlayerHit,options);
  const id=options.regularWolfId;if(!REGULAR_WOLF_VARIANTS[id])throw new Error('Regular wolf variant is required');
  this.summonKind=this.regularWolfId=id;this.displayName=REGULAR_WOLF_VARIANTS[id].label;
  const onDefeat=this.onDefeat;this.onDefeat=event=>onDefeat({...event,kind:id,actorVariant:id});
  this.balance=regularWolfBalance(id);for(const key of ['radius','separationRadius','stopDistance','renderRangePadding'])this[key]=this.balance[key];
  // Wolves and foxes stop the victim in place. Boar retains its existing
  // ram/throw/maul contract independently of the ordinary canine policy.
  this.combatProfile=id==='boar'?WOLF_V02_COMBAT_PROFILES.regularWolf:WOLF_V02_COMBAT_PROFILES.regularCanine;
 }
 async prepareAssetAsync(){}
 prepareAsset(){
  this.runtimeProfile=regularWolfRuntimeProfile(this.regularWolfId,this.config);
  // New, registered fitted GLBs embed their own keys. The original R8 hash
  // guard remains unchanged and cannot attach its absolute keys to these rigs.
  const names=this.asset.animationGroups.map(group=>group.name),required=[...Object.values(WOLF_CLIPS),...WOLF_V02_ACTIVE_CLIP_NAMES];
  if(new Set(names).size!==names.length||required.some(name=>!names.includes(name))||names.length!==22)throw new Error('Regular wolf requires all 22 fitted clips');
  if(!this.runtimeProfile.hurtVolumes?.length||!this.runtimeProfile.contactShapes)throw new Error('Regular wolf anatomy/contact profile is missing');
  this.contactShapes=Object.fromEntries(Object.entries(this.runtimeProfile.contactShapes).map(([name,shape])=>[name,{offset:Vector3.FromArray(shape.offset),radius:shape.radius}]));
 }
 createBrain(durations){
  const Brain=this.regularWolfId==='boar'?RegularBoarBrain:WolfV02Brain;
  const brain=new Brain(durations,this.balance,Math.random,this.runtimeProfile);
  brain.ramReach=this.runtimeProfile.ramReach;
  // 0.3: wolves and the fox crouch before a gallop ram (the boar keeps its own watch); v03/attack-tells.js.
  if(this.regularWolfId!=='boar'&&this.world.edition==='moonforest-0.3')addChargeWindup(brain);
  // 0.3 combat personality (0.2 and R6 territory boundaries stay untouched):
  // - Fox: nimble early-game beast (180 HP, quick 0.85-1.3s flanking, bite-and-dart rhythm).
  // - Regular wolves: crisper 1.25-1.8s pack circling instead of slow 2-3s loops.
  if(this.world?.gameplayV03===true){
   if(this.regularWolfId==='fox'){
    brain.hp=brain.maxHp=180;
    brain.v03FlankWindow=[.85,.45];
    brain.v03NimbleCanine=true;
   }else if(this.regularWolfId!=='boar'){
    brain.v03FlankWindow=[1.25,.55];
   }
  }
  return brain;
 }
 update(dt,player){this.playerMeleePoseReady=false;return super.update(dt,player);}
 preparePlayerMeleePose(player,result){
  // Aim and damage consume the SAME final root/foot/attention pose. This is
  // selected-target-only work, reused by its ordinary contact pass below.
  this.playerMeleePoseReady=false;
  const distance=super.prepareContactPose(player,result),p=this.actor.position,proof=this.playerMeleePose??={};
  Object.assign(proof,{player,actionId:result.actionId,state:result.state,serial:this.brain.serial,time:this.brain.time,x:p.x,y:p.y,z:p.z,px:player.position.x,py:player.position.y,pz:player.position.z,distance});this.playerMeleePoseReady=true;
 }
 prepareContactPose(player,result){
  const proof=this.playerMeleePose,p=this.actor.position,ready=this.playerMeleePoseReady;this.playerMeleePoseReady=false;
  if(ready&&proof.player===player&&proof.actionId===result.actionId&&proof.state===result.state&&proof.serial===this.brain.serial&&proof.time===this.brain.time&&proof.x===p.x&&proof.y===p.y&&proof.z===p.z&&proof.px===player.position.x&&proof.py===player.position.y&&proof.pz===player.position.z)return proof.distance;
  return super.prepareContactPose(player,result);
 }
 contactShape(name,kind){return this.contactShapes[kind==='ram'&&name==='head'?'headRam':kind==='maul'&&name==='jaw'?'jawMaul':name.includes('paw')?'paw':name]??this.contactShapes.head;}
 contactSeparation(){
  // Small animals must allow a real close-range strike. The legacy standing
  // convenience gap is almost 30 cm wider than the warrior's actual body.
  // Keep ram/dodge leases first, then use the same physical pair in idle/move.
  if(this.v02Ram?.hasClearanceLease()||this.dodgeContactClearance)return super.contactSeparation();
  return this.radius+playerDimensions(this.player).moveRadius;
 }
 hurtCapsules(){this.v02Hurt??=new WolfV02HurtVolumes(this.nodes,this.config.scale,this.runtimeProfile.hurtVolumes);return this.v02Hurt.sample();}
 inspect(){return {...super.inspect(),source:this.config?.sourceAssetId,variant:this.regularWolfId,combatProfile:this.combatProfile.ramStaggerOnly?'regularCanine':'regularWolf',fittedHeight:this.config?.height};}
}
