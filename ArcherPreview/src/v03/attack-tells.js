// Monster attack tells (2026-12-03, user: "몬스터들이 공격 시 전조 없이 바로 들이 받는 경우가 많음").
//
// 1. A floor on the wind-up. From the moment an attack is chosen to its first contact there are at least
//    TELL.min seconds (TELL.heavyMin for the big foes): when the authored attack is quicker (a wolf's snap
//    landed 0.33 s after it began), the foe holds its drawn-back pose for the difference (tellBrainDt, HOLD),
//    on its own clock, so pose, root motion, contact window and damage all stay in step. Measured: a person needs about 0.25 s
//    to see and react, a phone's touch adds to it.
// 2. A charge from a run (the wolves' gallop ram) first crouches for CHARGE.seconds (addChargeWindup), the
//    way the boar already stops and watches for 0.9 s before its charge.
// 3. tellState(foe) tells the cues (attack-cue-fx.js) where each foe is: winding up, how long to contact.
//
// Which clock a brain runs on differs by family; impactIn() reads each one:
//  wolves, fox, boar (WolfV02Brain): action.whip maps real seconds to clip time; contact at action.impact
//  bear, goblin (BossBrain, GoblinBrain): clip time, duration*spec.impact, at the spec's play rate
//  chapter foes (ChapterEnemyBrain): elapsed seconds against profile.windup, or an authored move's hits
//  Elena casts spells that already mark the ground first: not read here.
// Lifetime: the state is a plain object on the encounter (foe.tellState); a new brain starts it over.
import {whipElapsedAt} from '../wolf-v02-spec.js';
import {WOLF_CLIPS} from '../wolf-spec.js';

// 0.4: the direction of the blow has to be read and answered with a guard, not only seen (attack-lines.js), so the
// floors are longer; a second blow of a combination has its own, shorter one.
export const TELL=Object.freeze({min:.62,heavyMin:.8,followMin:.4});
export const CHARGE=Object.freeze({seconds:.55,clip:'Wolf_Backward_Brace_V02'});
const COOLDOWNS=['retreatCooldown','tacticalCooldown','evadeCooldown'];
const BIG=new Set(['bear','hobgoblin-boss','ghoul-warrior']);

function specRate(foe,spec){return (spec.playRate??(foe.kind==='goblin'?1.15:1.12))*(foe.brain.castSpeed??1);}

// Natural seconds to the next contact of the attack under way, or -1 when none is coming.
export function impactIn(foe){
 const b=foe.brain;
 if(!b||!(b.hp>0)||b.stagger>0||foe.kind==='elena')return -1;
 const charge=b.chargeWindup?.pending??b.boarPreparation;
 if(charge)return Math.max(0,(b.chargeWindup?.seconds??.9)-charge.elapsed);
 if(b.mode!=='attack')return -1;
 if(b.profile&&'elapsed' in b){
  const hit=b.move?b.move.hits[b.nextHit]:null;
  // Only a heavy blow holds before it lands (chapter-enemy-brain.js advanceMove).
  const tele=(b.move?hit?.heavy:true)&&b.profile.telegraph>0?b.profile.telegraph:0;
  const holdRem=tele>0&&b.heldHit!==b.nextHit?Math.max(0,tele-(b.hold||0)):0;
  if(b.move)return hit?Math.max(0,hit.at-b.elapsed)+holdRem:-1;
  return b.impacted?-1:Math.max(0,b.profile.windup-b.elapsed)+holdRem;
 }
 if(b.action){
  const a=b.action;
  if(b.impacted||a.momentumRam||a.ramPhases||!a.whip)return -1;
  return Math.max(0,(whipElapsedAt(a,a.impact)-(b.actionElapsed??0))/(b.castSpeed||1));
 }
 if(b.impacted||!b.durations)return -1;
 const spec=foe.motionSpec?.(b.state);if(!spec||!(spec.impact>0))return -1;
 return Math.max(0,(b.durations[b.state]*spec.impact-b.time)/specRate(foe,spec));
}

// A foe the story keeps out of sight gives no sign (2026-12-23, user: a red cross and a sound over an empty hill; it was the
// hidden bear, about to strike). No ground, no mark, no eyes, no sound, no arrow at the edge of the screen.
// Nor one that is meant for somebody else (militia/militia-prey.js): what is shown is what comes to the player.
export const unseen=foe=>!!foe?.prey||!!foe?.storyHold&&foe.actor?.isEnabled?.(false)===false;

export function tellMinimum(foe){return BIG.has(foe.kind)||foe.brain?.profile?.boss?TELL.heavyMin:TELL.min;}

function freshState(){return {brain:null,serial:-1,pass:0,charge:false,windup:false,total:0,hold:0,creep:0,held:false,factor:1,remaining:-1,since:0,impactSerial:-1};}
export function tellState(foe){return foe.tellState??=freshState();}

// boss-encounter.js, before brain.update: the dt the foe's own clock gets this frame.
// The extra wind-up is not slow motion (user 2026-12-03: "빛나는거 말고 공격전 힘 모으는 듯한 자세"): the clip
// plays at its own speed into its drawn-back pose (HOLD.at of the way to contact, where the jaw or arm is
// pulled back before the snap), stays there gathering itself (the clock creeps at HOLD.creep), then strikes
// at full speed. The strike itself keeps its authored snap.
export const HOLD=Object.freeze({at:.55,creep:.1});
export function tellBrainDt(foe,dt){
 const s=tellState(foe),left=impactIn(foe),b=foe.brain;
 if(!(left>0)){
  if(s.windup){s.windup=false;s.since=0;s.impactSerial=s.serial;}
  else s.since+=dt;
  s.remaining=-1;s.factor=1;s.hold=0;return dt;
 }
 const charge=!!(b.chargeWindup?.pending||b.boarPreparation),pass=b.move?b.nextHit:0;
 // The brain too: a foe summoned again counts its attacks from the start (its state outlives the brain).
 if(!s.windup||s.brain!==b||s.serial!==b.serial||s.charge!==charge||s.pass!==pass){
  s.brain=b;s.serial=b.serial;s.pass=pass;s.charge=charge;s.windup=true;s.total=left;s.held=false;
  // A charge's pause is already long enough; anything else gets the floor. The clock creeps through at most half of what
  // is left at the held pose: the bear's leg grab (0.12 s of wind-up) crept to its contact 0.35 s before the hold was over.
  const missing=charge?0:Math.max(0,(pass?TELL.followMin:tellMinimum(foe))-left),spare=left*(1-HOLD.at)*.5;
  s.hold=Math.min(missing/(1-HOLD.creep),missing+spare);s.creep=s.hold>0?Math.min(HOLD.creep,spare/s.hold):0;
 }
 let factor=1;
 if(s.hold>0&&left<=s.total*(1-HOLD.at)+1e-6){s.held=true;const use=Math.min(dt,s.hold);s.hold-=use;factor=(use*s.creep+(dt-use))/dt;}
 s.factor=factor;
 s.remaining=left+s.hold*(1-s.creep);
 return dt*factor;
}

// A charge from a run crouches first (0.3 wolves; the boar keeps its own watch). Patched onto the brain
// instance: the shared WolfV02Brain class is unchanged for 0.2.
export function addChargeWindup(brain,{seconds=CHARGE.seconds,clip=CHARGE.clip}={}){
 if(!brain||brain.chargeWindup||brain.boarPreparation!==undefined)return brain;
 const own=brain.durations?.[clip]>0?clip:WOLF_CLIPS.watch;
 const startAction=brain.startAction.bind(brain),update=brain.update.bind(brain),start=brain.start.bind(brain),hit=brain.hit.bind(brain);
 const ram=typeof brain.updateMomentumRam==='function'?brain.updateMomentumRam.bind(brain):null;
 const windup=brain.chargeWindup={seconds,clip:own,pending:null};
 brain.start=(state,mode)=>{windup.pending=null;return start(state,mode);};
 brain.startAction=(id,options={})=>{
  const selected=id===WOLF_CLIPS.lunge?'lunge':id,action=brain.actions?.[selected];
  if(!action?.momentumRam)return startAction(id,options);
  const carry=brain.state===WOLF_CLIPS.run&&brain.mode==='move'?{time:brain.time}:null;
  brain.start(own,'idle');brain.behavior='charge-windup';
  windup.pending={id:selected,options:{...options},elapsed:0,carry};
  return action;
 };
 const quiet={events:[],speed:0};
 if(ram)brain.updateMomentumRam=dt=>{if(!windup.pending)return ram(dt);quiet.events.length=0;return quiet;};
 brain.hit=(options={})=>{const pending=windup.pending,accepted=hit(options);if(accepted&&pending&&windup.pending===pending&&!(options.keepPattern&&brain.hp>0))windup.pending=null;return accepted;};
 const cancel=typeof brain.cancelBout==='function'?brain.cancelBout.bind(brain):null;
 if(cancel)brain.cancelBout=(...args)=>{windup.pending=null;return cancel(...args);};
 const still={events:[],speed:0};
 brain.update=(dt,distance,playerAlive=true)=>{
  const pending=windup.pending;
  if(!pending)return update(dt,distance,playerAlive);
  dt=Number.isFinite(dt)?Math.max(0,dt):0;distance=Number.isFinite(distance)?Math.max(0,distance):Infinity;
  if(!playerAlive||!(brain.hp>0)||brain.stagger>0||brain.sightBlocked||distance>(brain.balance?.detectRange??Infinity)){
   windup.pending=null;if(brain.hp>0&&brain.mode==='idle')brain.beginStalk?.();return update(dt,distance,playerAlive);
  }
  // As the boar's watch: game time, and the attack-speed settings cannot shorten it.
  brain.lastDistance=distance;brain.combatClock=(brain.combatClock??0)+dt;brain.flash=Math.max(0,(brain.flash??0)-dt);
  for(const key of COOLDOWNS)if(brain[key]>0)brain[key]=Math.max(0,brain[key]-dt);
  pending.elapsed+=dt;brain.time=Math.min(brain.durations[own]??seconds,pending.elapsed);
  if(pending.elapsed+1e-9>=seconds){
   windup.pending=null;
   if(pending.carry){brain.state=WOLF_CLIPS.run;brain.mode='move';brain.time=pending.carry.time;}
   startAction(pending.id,{...pending.options,distance});
  }
  still.events.length=0;return still;
 };
 return brain;
}
