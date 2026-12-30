import {reducedMotion,vibrate as buzz} from './accessibility.js';
import {TAP_BEATS} from '../longsword-review/tap-cuts.js';

// 0.3 hit feel and the early lessons it carries (1127-combat, 2026-11-27).
// - hit stop: the whole world runs at FREEZE_SCALE for a few real milliseconds after a hit
//   (boot multiplies it into the 0.3 timeScale that main.js already applies each frame).
// - camera kick: a short additive offset of the game camera's targetScreenOffset (no new camera,
//   no FOV fight with the slow-motion zoom). Heavy, Starfall and finishing hits also roll the view a
//   little (2026-11-30, hit feel step 1): the rolled view matrix is written by an observer on the
//   camera's onViewMatrixChangedObservable that exists only while a roll is on. Reduced motion: no kick, no roll.
// - impact: every enemy hit is reported once to onImpact(kind, foe) for the contact flash (hit-marks.js):
//   'light', 'counter', 'heavy' (first contact of a heavy action), 'echo' (its later pulses), 'kill', 'starfall',
//   and 'wave' for a sword wave's cut (wave(): a short stop and a kick on the first foe, a longer stop for a kill;
//   the swing already counted toward the light streak).
// - dodge counter: a dodge through a foe's blow opens COUNTER.seconds in which the next
//   COUNTER.hits sword hits deal COUNTER.bonus more (read by main.js as strikeBonus).
// - heavy lesson: after LIGHT_STREAK plain hits with no heavy attack, the 'light-streak' tip;
//   a heavy attack that fells a foe says so and earns FINISH_XP of its kill experience more.
// Nothing here allocates per frame. Idle (no hit, no kick, no counter, no fight) update() returns at once.
export const FREEZE_SCALE=.06;
export const HIT_STOP=Object.freeze({light:.042,lightFinish:.075,heavy:.115,parryRiposte:.130,counter:.085,justGuard:.125,postureBreak:.150,kill:.140,heavyKill:.195,signatureKill:.200,chain:.065,wave:.065,waveKill:.110});
// rollHeavy / rollKill: view roll in radians at the peak of the kick (single directional punch + 1 damped return).
export const KICK=Object.freeze({light:.072,lightFinish:.130,wave:.105,heavy:.195,kill:.215,signatureKill:.255,chain:.090,justGuard:.205,postureBreak:.235,playerHit:.145,block:.075,seconds:.20,rollHeavy:.022,rollKill:.032,rollJustGuard:.026,rollPostureBreak:.030,rollPlayerHit:.020});
// Lightweight 0-cost slow-motion tails (decoupled from legacy focus-lines slow-fx setting).
export const SLOW_TAIL=Object.freeze({
 justGuard:Object.freeze({scale:.24,seconds:.24}),
 postureBreak:Object.freeze({scale:.22,seconds:.28}),
 parryRiposte:Object.freeze({scale:.30,seconds:.22}),
 evade:Object.freeze({scale:.38,seconds:.20}),
 kill:Object.freeze({scale:.22,seconds:.32}),
 signatureKill:Object.freeze({scale:.16,seconds:.58}),
});
// Approved audio.json cue mapping until Phase 1 HTML comparison review approves replacements.
export const SIGNATURE_SFX=Object.freeze({
 glintParry:'charge_ready',
 emberParry:'parry',
 emberParryAccent:'charge_ready',
 riposteCut:null,
 signatureKill:'critical',
 signatureKillSub:'land',
 wolfSnarl:'boss_warning',
});
// Micro FOV punches applied through story.js's single FOV owner (with pinScreenArea LOD guard).
export const FOV_PUNCH=Object.freeze({
 lightFinish:Object.freeze({drop:.030,hold:.03,fade:.13}),
 heavy:Object.freeze({drop:.065,hold:.06,fade:.18}),
 parryRiposte:Object.freeze({drop:.075,hold:.07,fade:.20}),
 justGuard:Object.freeze({drop:.085,hold:.09,fade:.22}),
 postureBreak:Object.freeze({drop:.095,hold:.10,fade:.24}),
 kill:Object.freeze({drop:.085,hold:.09,fade:.26}),
 signatureKill:Object.freeze({drop:.115,hold:.15,fade:.38}),
});
// Screen-wide background tone dimming disabled (2026-12-15 user feedback: screen flicker causes eye strain).
// Preserved as neutral zero-op presets so combat-feel API stays stable without flashing screen luminance.
export const TONE_PULSE=Object.freeze({
 heavy:Object.freeze({dim:0,cool:0,sat:1,hold:0,fade:0}),
 parryRiposte:Object.freeze({dim:0,cool:0,sat:1,hold:0,fade:0}),
 justGuard:Object.freeze({dim:0,cool:0,sat:1,hold:0,fade:0}),
 postureBreak:Object.freeze({dim:0,cool:0,sat:1,hold:0,fade:0}),
 kill:Object.freeze({dim:0,cool:0,sat:1,hold:0,fade:0}),
 signatureKill:Object.freeze({dim:0,cool:0,sat:1,hold:0,fade:0}),
});
export const COUNTER=Object.freeze({seconds:2,hits:3,bonus:14,range:4.5});
// Ember Parry riposte window: a just guard opens one guaranteed-critical strike with extra power.
export const PARRY_COUNTER=Object.freeze({seconds:2.2,hits:1,bonus:22});
// Heavy (judgment) sword hits in 0.3: each of its three contacts deals this much more.
export const HEAVY_BONUS=8;
export const LIGHT_STREAK=6;
// (in the clock of the old clip, whose length is 3 s: where the second hit of the longsword's second cut begins)
const FINISH_CUT=TAP_BEATS.attack.strikes[1].from*3;
export const FINISH_XP=.5,FINISH_SECONDS=6;
const HIT_GRACE=.4,DODGE_GRACE=.12,TREMOR_HZ=7;
const clamp=(n,lo,hi)=>n<lo?lo:n>hi?hi:n;
// Telegraphs the game already warns for (action-audio.js). Not global: test() keeps no lastIndex state.
// The word a blow turned by the blade brings with it (boss-encounter.js); a blade merely held says GUARD.
const PARRIED=new Set(['PARRY','CLASH!','BREAK!']);
const OWN_WARNING=/Skill|Flying|Spin/;

export function createCombatFeel({camera=()=>null,controller=()=>null,battle=()=>null,player=()=>null,
 onTip=()=>{},onFlash=()=>{},onImpact=()=>{},onTonePulse=()=>{},sound=()=>{},text=key=>key,lessonsOpen=()=>true,isSignatureFoe=()=>false,reduced=reducedMotion,vibrate=buzz}={}){
 let clock=0,stop=0,kickAge=-1,kickAmp=0,kickX=0,kickY=0,appliedX=0,appliedY=0,kickCamera=null;
 let kickRoll=0,appliedRoll=0,rollTurn=1,rollCamera=null,rollObserver=null;
 // Action-beat slow tail: waits while hit stop holds, then eases back to 1x.
 let slowScale=1,slowElapsed=0,slowDur=0;
 // Micro FOV punch (read by story.js single FOV owner).
 let fovDrop=0,fovHold=0,fovFade=0,fovElapsed=-1,fovCur=1;
 // Soft finish focus (scalar coordinates only; never retains an actor reference).
 let focusX=0,focusY=0,focusZ=0,focusAge=-1,focusDur=0,focusMax=0;
 const focusOut={x:0,y:0,z:0,weight:0};
 let counterLeft=0,counterHits=0,counterShown=false,lastDodge=-1,lastPlayerHit=-1,light=0,streakSent=false;
 let parryCounterLeft=0,parryCounterHits=0;
 // Single-slot enemy impact tremor: applied only to the foe's visual carrier right before render()
 // and undone right after render(), so physics, collision and pose sampling stay untouched.
 let tremorFoe=null,tremorAge=-1,tremorDur=0,tremorAmp=0,tremorDirX=1,tremorDirZ=0,tremorAppliedX=0,tremorAppliedZ=0,tremorNode=null;
 let finishKind=null,finishAt=-1,stopAction=null,disposed=false;
 const stats={hits:0,heavy:0,kills:0,heavyKills:0,counters:0,counterHits:0,justGuards:0,postureBreaks:0,parryRipostes:0,playerHits:0,blocks:0,parries:0,stops:0,waves:0,signatureKills:0,encounterBeats:0};
 // The warning cue's options: audio.play reads them during the call; the foe's position is let go after it.
 const warning={position:null,volume:.4};
 const killAudioOpt={position:null,volume:.85};
 const killSubAudioOpt={position:null,volume:.55,rate:.65};
 const riposteAudioOpt={position:null,volume:.75};
 const dirScratch={x:0,y:0};
 function warn(position){warning.position=position;try{sound('v04_line_warning',warning);}finally{warning.position=null;}}
 function playSignatureKillAudio(position,skipCrit=false){
  if(!skipCrit&&SIGNATURE_SFX.signatureKill){
   killAudioOpt.position=position;
   try{sound(SIGNATURE_SFX.signatureKill,killAudioOpt);}finally{killAudioOpt.position=null;}
  }
  if(SIGNATURE_SFX.signatureKillSub){
   killSubAudioOpt.position=position;
   try{sound(SIGNATURE_SFX.signatureKillSub,killSubAudioOpt);}finally{killSubAudioOpt.position=null;}
  }
 }
 function runSignatureKill(foe,{slowSeconds=SLOW_TAIL.signatureKill.seconds,focusSeconds=.65,playAudio=false,skipCrit=false}={}){
  stats.signatureKills++;
  freeze(HIT_STOP.signatureKill);
  if(slowSeconds>0){slowScale=SLOW_TAIL.signatureKill.scale;slowDur=slowSeconds;slowElapsed=0;}
  kickFrom(foe,true,KICK.signatureKill,0,-1,KICK.rollKill);
  startFov(FOV_PUNCH.signatureKill);startTone(TONE_PULSE.signatureKill);
  if(focusSeconds>0)startFocus(foe,focusSeconds,.44);
  vibrate(34);
  if(playAudio)playSignatureKillAudio(foe?.actor?.position??null,skipCrit);
 }
 function freeze(seconds){if(seconds>stop)stop=seconds;stats.stops++;}
 function startSlow(spec){
  if(!spec||!(spec.seconds>0)||!(spec.scale>0&&spec.scale<1))return;
  if(slowDur>0&&slowElapsed<slowDur&&slowScale<=spec.scale&&slowDur-slowElapsed>=spec.seconds)return;
  slowScale=spec.scale;slowDur=spec.seconds;slowElapsed=0;
 }
 function startFov(spec){
  if(reduced()||!spec||!(spec.drop>0))return;
  const total=(spec.hold??0)+(spec.fade??.16);
  if(!(total>0))return;
  if(fovElapsed>=0&&fovDrop>spec.drop&&fovElapsed<(fovHold+fovFade)*.5)return;
  fovDrop=clamp(spec.drop,0,.14);fovHold=Math.max(0,spec.hold??0);fovFade=Math.max(.04,spec.fade??.16);fovElapsed=0;fovCur=1-fovDrop;
 }
 function startTone(spec){
  if(!spec)return;
  if(!(spec.dim>0)&&!(spec.cool>0)&&(spec.sat===undefined||spec.sat===1))return;
  try{onTonePulse(spec);}catch{/* tone pulse is optional */}
 }
 function startFocus(foe,seconds=.45,maxWeight=.36){
  if(reduced()||!foe?.actor?.position||!(seconds>0))return;
  const a=foe.actor.position;
  if(!Number.isFinite(a.x)||!Number.isFinite(a.y)||!Number.isFinite(a.z))return;
  focusX=a.x;focusY=a.y+Math.min(1.6,Math.max(.55,(foe.radius??.65)*1.1));focusZ=a.z;
  focusAge=0;focusDur=seconds;focusMax=clamp(maxWeight,0,.45);
 }
 function cancelFocus(){focusAge=-1;focusDur=0;focusMax=0;focusOut.weight=0;}
 // Project world impact direction into view screen space (0-alloc); falls back cleanly for mock cameras.
 function projectKick(foe,towardFoe,fallbackX,fallbackY){
  const p=player()?.position,a=foe?.actor?.position,cam=camera();
  const m=cam?._computedViewMatrix?.m;
  if(p&&a&&m&&m.length>=12){
   let dx=a.x-p.x,dz=a.z-p.z;
   if(!towardFoe){dx=-dx;dz=-dz;}
   const d=Math.hypot(dx,dz);
   if(d>1e-4){
    dx/=d;dz/=d;
    let sx=dx*m[0]+dz*m[8];
    const sz=dx*m[2]+dz*m[10];
    if(Math.abs(sx)<.25&&fallbackX!==0)sx=sx*.5+Math.sign(fallbackX)*.38;
    const sy=fallbackY!==0?fallbackY*.8+clamp(-sz*.35,-.35,.35):clamp(-sz*.5,-.5,.5);
    const len=Math.hypot(sx,sy);
    if(len>1e-4){dirScratch.x=sx/len;dirScratch.y=sy/len;return dirScratch;}
   }
  }
  dirScratch.x=fallbackX;dirScratch.y=fallbackY;
  return dirScratch;
 }
 function kick(amp,x,y,roll=0){
  if(reduced()||amp<=0)return;
  if(kickAge>=0&&kickAge<KICK.seconds*.5&&kickAmp>amp)return;
  kickAge=0;kickAmp=amp;kickX=x;kickY=y;
  // Alternate the lean so a string of heavy blows does not drift one way.
  if(roll>0){rollTurn=-rollTurn;kickRoll=roll*rollTurn;}else kickRoll=0;
 }
 function kickFrom(foe,towardFoe,amp,fallbackX,fallbackY,roll=0){
  const dir=projectKick(foe,towardFoe,fallbackX,fallbackY);
  kick(amp,dir.x,dir.y,roll);
 }
 // View-space roll: V' = V * RotationZ(appliedRoll), applied to the freshly computed view matrix.
 // Rotating about the view axis keeps the camera position (and the matrix inverse Babylon takes next).
 function rollView(cam){
  const m=cam?._computedViewMatrix,v=m?.m;if(!v||!appliedRoll)return;
  const c=Math.cos(appliedRoll),s=Math.sin(appliedRoll);
  for(let row=0;row<4;row++){
   const i=row*4,x=v[i],y=v[i+1];
   m.setRowFromFloats(row,x*c-y*s,x*s+y*c,v[i+2],v[i+3]);
  }
 }
 function setRoll(cam,value){
  if(value===appliedRoll)return;
  appliedRoll=value;
  if(value&&!rollCamera&&cam?.onViewMatrixChangedObservable){rollCamera=cam;rollObserver=cam.onViewMatrixChangedObservable.add(rollView);}
  const target=rollCamera;
  if(!value&&rollCamera){rollCamera.onViewMatrixChangedObservable.remove(rollObserver);rollObserver=null;rollCamera=null;}
  // The view is cached while the camera holds still: recompute it with the new roll.
  target?.getViewMatrix?.(true);
 }
 function applyKick(dt){
  const cam=camera(),offset=cam?.targetScreenOffset;
  if(kickCamera&&kickCamera!==cam)restoreKick();
  if(!offset){kickAge=-1;setRoll(null,0);return;}
  kickCamera=cam;
  let x=0,y=0,r=0;
  if(kickAge>=0){
   kickAge+=dt;const k=kickAge/KICK.seconds;
   if(k>=1||reduced())kickAge=-1;
   // Single directional impact punch + one damped elastic rebound (no dizzy multi-oscillation).
   else{const fall=(1-k)*(1-k),wave=Math.cos(k*Math.PI*1.5);x=kickX*kickAmp*fall*wave;y=kickY*kickAmp*fall*wave;r=kickRoll*fall*wave;}
  }
  if(x!==appliedX||y!==appliedY){offset.x+=x-appliedX;offset.y+=y-appliedY;appliedX=x;appliedY=y;}
  setRoll(cam,r);
 }
 function restoreKick(){
  const offset=kickCamera?.targetScreenOffset;
  if(offset&&(appliedX||appliedY)){offset.x-=appliedX;offset.y-=appliedY;}
  appliedX=appliedY=0;kickAge=-1;kickCamera=null;kickRoll=0;setRoll(null,0);
 }
 function clearTremor(){
  afterRender();
  tremorFoe=null;tremorAge=-1;tremorDur=0;tremorAmp=0;
 }
 function tremorAmpFor(foe,strong){
  const radius=Number.isFinite(foe?.radius)&&foe.radius>0?foe.radius:.6;
  const scale=clamp(radius/.72,.78,1.75);
  return strong?clamp(.095*scale,.080,.135):clamp(.062*scale,.052,.088);
 }
 function startTremor(foe,strong=false,durOverride=0,ampScale=1){
  if(reduced()||!foe?.carrier?.position)return;
  const amp=tremorAmpFor(foe,strong)*(Number.isFinite(ampScale)&&ampScale>0?ampScale:1),dur=durOverride>0?durOverride:(strong?.17:.12);
  if(!(amp>0)||!(dur>0))return;
  afterRender();
  tremorFoe=foe;tremorAge=0;tremorDur=dur;tremorAmp=amp;
  const p=player()?.position,a=foe.actor?.position;
  let dx=a&&p?a.x-p.x:1,dz=a&&p?a.z-p.z:0;
  const d=Math.hypot(dx,dz);
  if(d>1e-4){tremorDirX=dx/d;tremorDirZ=dz/d;}else{tremorDirX=1;tremorDirZ=0;}
 }
 function beforeRender(){
  if(disposed||!tremorFoe||tremorAge<0||reduced())return;
  const node=tremorFoe.carrier;
  if(!node?.position||node.isDisposed?.()){clearTremor();return;}
  const k=tremorAge/tremorDur;
  if(k>=1){clearTremor();return;}
  const decay=1-k;
  const wave=Math.sin(k*Math.PI*TREMOR_HZ)*decay*Math.sqrt(decay)*tremorAmp;
  tremorAppliedX=tremorDirX*wave;tremorAppliedZ=tremorDirZ*wave;
  node.position.x+=tremorAppliedX;node.position.z+=tremorAppliedZ;
  node.computeWorldMatrix?.(true);
  tremorNode=node;
 }
 function afterRender(){
  if(!tremorNode)return;
  if(tremorNode.position&&!tremorNode.isDisposed?.()){
   tremorNode.position.x-=tremorAppliedX;tremorNode.position.z-=tremorAppliedZ;
  }
  tremorAppliedX=tremorAppliedZ=0;tremorNode=null;
 }
 function openCounter(){
  if(counterLeft>0&&counterHits===0)return;
  counterLeft=COUNTER.seconds;counterHits=0;counterShown=false;stats.counters++;
  startSlow(SLOW_TAIL.evade);
  if(lessonsOpen())onTip('dodge-counter');
 }
 // Foes whose blow just landed (rising edge of brain.impacted) while the warrior rolled near them.
 // Also the telegraph hold of a heavy blow (brain.telegraphSerial): one warning cue.
 function watchFoes(){
  const b=battle(),list=b?.encounters;if(!list||!(b.combatCount>0))return;
  const me=player(),p=me?.position;
  const rolled=clock-lastDodge<=DODGE_GRACE;
  for(let i=0;i<list.length;i++){
   const foe=list[i],brain=foe?.brain;if(!foe.active||!brain||!(brain.hp>0))continue;
   if(brain.telegraphSerial&&foe.v03FeelTelegraph!==brain.telegraphSerial){
    foe.v03FeelTelegraph=brain.telegraphSerial;
    const cueOwns=foe.storyHold||!!(foe.tellState?.windup&&foe.tellState.serial===brain.serial);
    if(!cueOwns&&!OWN_WARNING.test(brain.state))warn(foe.actor?.position);
   }
   const struck=brain.mode==='attack'&&brain.impacted===true;
   const mark=struck?brain.serial:-1;
   if(struck&&foe.v03FeelImpact!==mark&&rolled&&clock-lastPlayerHit>HIT_GRACE&&p&&foe.actor){
    const a=foe.actor.position,dx=a.x-p.x,dz=a.z-p.z;
    if(dx*dx+dz*dz<=COUNTER.range*COUNTER.range)openCounter();
   }
   foe.v03FeelImpact=mark;
  }
 }
 return {
  // main.js damage feedback, through boot.combatEvent: kind 'enemy' (the warrior hit foe),
  // 'player' / 'block' (foe hit the warrior), 'evade' (a dodge took the blow).
  note(kind,foe,damage,heavyFlag=false){
   if(disposed)return;
   if(kind==='player'){
    lastPlayerHit=clock;counterLeft=0;parryCounterLeft=0;stats.playerHits++;
    kickFrom(foe,false,KICK.playerHit,(stats.playerHits&1)?1:-1,.55,KICK.rollPlayerHit);vibrate(22);
    return;
   }
   if(kind==='block'){
    stats.blocks++;if(PARRIED.has(damage))stats.parries++;
    kickFrom(foe,false,KICK.block,0,.65);vibrate(10);
    return;
   }
   if(kind==='evade'){openCounter();return;}
   if(kind!=='enemy'||!foe?.brain||typeof damage!=='number')return;
   const c=controller(),action=c?.action,state=c?.state,heavy=heavyFlag||state==='judgment';
   const skill=!!action?.greatAttack,killed=!(foe.brain.hp>0),isShieldPush=state==='shieldPush';
   stats.hits++;
   const parryRiposte=!isShieldPush&&parryCounterLeft>0&&parryCounterHits<PARRY_COUNTER.hits;
   if(parryRiposte){parryCounterHits++;stats.parryRipostes++;onFlash(text('combat.counter'));}
   const counter=!isShieldPush&&!parryRiposte&&counterLeft>0&&counterHits<COUNTER.hits;
   if(counter){counterHits++;stats.counterHits++;if(!counterShown){counterShown=true;onFlash(text('combat.counter'));}}
   if(heavy){stats.heavy++;light=0;}
   else if(!isShieldPush&&++light>=LIGHT_STREAK&&!streakSent&&lessonsOpen()){streakSent=true;onTip('light-streak');}
   // Heavy bursts and Starfall land several contacts in one action: stop once per action.
   const id=action?.id??null,first=id===null||id!==stopAction;stopAction=id;
   // Distinguish the 2nd combo's follow-cut finisher (clip time >= 1.05s) from lighter opener hits.
   const lightFinish=!heavy&&!isShieldPush&&state==='attack'&&Number.isFinite(action?.time)&&action.time>=(action.cut?FINISH_CUT:1.05);
   const mourningPoise=foe.kind==='elena'&&foe.phase===2&&foe.brain.chapterMagic&&!(foe.brain.stagger>0)&&(foe.brain.mode==='attack'||(foe.brain.repositioning&&foe.brain.moveKind==='charge'));
   startTremor(foe,(heavy||parryRiposte||killed||lightFinish)&&!mourningPoise,0,mourningPoise?.4:1);
   if(killed){
    stats.kills++;
    const signature=!skill&&foe.risesAgain!==true&&isSignatureFoe(foe)===true;
    if(signature){
     runSignatureKill(foe,{playAudio:true,skipCrit:parryRiposte});
    }else{
     // Starfall keeps its own timing: no stop for the foes it fells.
     if(!skill){freeze(heavy?HIT_STOP.heavyKill:HIT_STOP.kill);startSlow(SLOW_TAIL.kill);}
     kickFrom(foe,true,KICK.kill,0,-1,KICK.rollKill);startFov(FOV_PUNCH.kill);startTone(TONE_PULSE.kill);vibrate(heavy?40:24);
    }
    onImpact(skill?'starfall':signature?'signatureKill':'kill',foe);
    // A foe that rises again (Elena's first phase) is not finished: no finish line or bonus (Astra 0020).
    if(heavy&&!skill&&foe.risesAgain!==true){stats.heavyKills++;finishKind=foe.summonKind??foe.kind??null;finishAt=clock;onFlash(text('combat.heavyFinish'));}
    return;
   }
   if(skill){if(first)kickFrom(foe,true,KICK.heavy,0,-1,KICK.rollHeavy);onImpact('starfall',foe);return;}
   if(parryRiposte){
    freeze(HIT_STOP.parryRiposte);startSlow(SLOW_TAIL.parryRiposte);kickFrom(foe,true,KICK.heavy,0,-1,KICK.rollHeavy);startFov(FOV_PUNCH.parryRiposte);startTone(TONE_PULSE.parryRiposte);vibrate(24);
    if(SIGNATURE_SFX.riposteCut){riposteAudioOpt.position=foe?.actor?.position??null;try{sound(SIGNATURE_SFX.riposteCut,riposteAudioOpt);}finally{riposteAudioOpt.position=null;}}
    onImpact('counter',foe);return;
   }
   if(heavy){if(first){freeze(HIT_STOP.heavy);kickFrom(foe,true,KICK.heavy,0,-1,KICK.rollHeavy);startFov(FOV_PUNCH.heavy);startTone(TONE_PULSE.heavy);vibrate(18);}onImpact(first?'heavy':'echo',foe);return;}
   const lightStop=counter?HIT_STOP.counter:lightFinish?HIT_STOP.lightFinish:HIT_STOP.light;
   const lightKick=counter?KICK.heavy:lightFinish?KICK.lightFinish:KICK.light;
   freeze(lightStop);kickFrom(foe,true,lightKick,(stats.hits&1)?1:-1,lightFinish?-.55:.35,lightFinish?KICK.rollHeavy*.55:0);
   if(lightFinish)startFov(FOV_PUNCH.lightFinish);
   onImpact(counter?'counter':lightFinish?'heavy':'light',foe);
  },
  // Ember Parry: called on a just guard to freeze briefly, slow-tail, punch FOV/tone, kick camera, shake attacker and open riposte.
  justGuard(foe){
   if(disposed)return;
   stats.justGuards++;
   parryCounterLeft=PARRY_COUNTER.seconds;parryCounterHits=0;
   freeze(HIT_STOP.justGuard);startSlow(SLOW_TAIL.justGuard);
   kickFrom(foe,false,KICK.justGuard,0,-1,KICK.rollJustGuard);
   startFov(FOV_PUNCH.justGuard);startTone(TONE_PULSE.justGuard);vibrate(28);
   startTremor(foe,true);
  },
  // Boss super-armor posture break (0.3 Mourning Elena shield-push stun or parry interrupt):
  // explosive hit-stop, slow tail, FOV punch, directional roll kick, heightened tremor & riposte window.
  postureBreak(foe,{towardFoe=true}={}){
   if(disposed)return;
   stats.postureBreaks++;
   parryCounterLeft=PARRY_COUNTER.seconds;parryCounterHits=0;
   freeze(HIT_STOP.postureBreak);startSlow(SLOW_TAIL.postureBreak);
   kickFrom(foe,towardFoe,KICK.postureBreak,0,-1,KICK.rollPostureBreak);
   startFov(FOV_PUNCH.postureBreak);startTone(TONE_PULSE.postureBreak);vibrate(32);
   startTremor(foe,true,.24,1.35);
   startFocus(foe,.45,.30);
  },
  // Shared signature finish beat (tutorial first wolf & upcoming 2/3/4 boss kills).
  signatureKill(foe,options={}){
   if(disposed)return;
   runSignatureKill(foe,options);
  },
  // Shared lightweight beat for encounter intros / phase turns without stealing player control.
  encounterBeat({dim=0,cool=0,sat=1,hold=0,fade=0,fovPunch=0,fovSeconds=.35}={}){
   if(disposed)return;
   stats.encounterBeats++;
   startTone({dim,cool,sat,hold,fade});
   if(fovPunch>0)startFov({drop:fovPunch,hold:fovSeconds*.28,fade:fovSeconds*.72});
  },
  cancelFocus,
  // The Chain of Light took hold of a foe or a tree/rock (light-chain.js): a short stop and a kick
  // toward the target (no kick with reduced motion, as for every kick).
  chain(){if(disposed)return;freeze(HIT_STOP.chain);kick(KICK.chain,0,-1);vibrate(14);},
  // A sword wave cut this foe (boot.js, from sword-wave.js); first: the wave's first foe.
  wave(foe,first=true){
   if(disposed||!foe?.brain)return;
   stats.hits++;stats.waves++;
   const parryRiposte=first&&parryCounterLeft>0&&parryCounterHits<PARRY_COUNTER.hits;
   if(parryRiposte){parryCounterHits++;stats.parryRipostes++;onFlash(text('combat.counter'));}
   startTremor(foe,parryRiposte);
   if(!(foe.brain.hp>0)){
    stats.kills++;
    if(foe.risesAgain!==true&&isSignatureFoe(foe)===true){
     runSignatureKill(foe,{playAudio:true,skipCrit:parryRiposte});
    }else{
     freeze(HIT_STOP.waveKill);startSlow(SLOW_TAIL.kill);kickFrom(foe,true,KICK.heavy,(stats.hits&1)?1:-1,.35);startFov(FOV_PUNCH.kill);startTone(TONE_PULSE.kill);vibrate(16);
    }
    onImpact('waveKill',foe);return;
   }
   if(first){freeze(parryRiposte?HIT_STOP.parryRiposte:HIT_STOP.wave);if(parryRiposte)startSlow(SLOW_TAIL.parryRiposte);kickFrom(foe,true,parryRiposte?KICK.heavy:KICK.wave,(stats.waves&1)?.75:-.75,-.6);if(parryRiposte){startFov(FOV_PUNCH.parryRiposte);startTone(TONE_PULSE.parryRiposte);}vibrate(parryRiposte?22:16);}
   onImpact(parryRiposte?'counter':'wave',foe);
  },
  // One ray of Elena's volley (party/party-volley.js): fourteen and more in a second. Each only shakes the picture a little and stops
  // nothing; the last one of a foe is felt as a blow. One that fells a foe does not hold up those that are still to come.
  rain(foe,last=false){
   if(disposed||!foe?.brain)return;const dead=!(foe.brain.hp>0);
   if(dead&&last){this.wave(foe,true);return;}
   stats.hits++;stats.waves++;startTremor(foe,last);
   if(dead){stats.kills++;freeze(HIT_STOP.light);kickFrom(foe,true,KICK.wave,(stats.waves&1)?1:-1,.35);vibrate(14);onImpact('waveKill',foe);return;}
   kickFrom(foe,true,last?KICK.lightFinish:KICK.light*.62,(stats.waves&1)?1:-1,last?-.55:.4);if(last){freeze(HIT_STOP.light);vibrate(16);onImpact('wave',foe);}
  },
  update(dt){
   if(disposed||!(dt>0))return;
   clock+=dt;
   let slowDt=dt;
   if(stop>0){
    if(dt>=stop){slowDt=dt-stop;stop=0;}
    else{stop-=dt;slowDt=0;}
   }
   if(slowDt>0&&slowDur>0){
    slowElapsed+=slowDt;
    if(slowElapsed>=slowDur){slowDur=0;slowElapsed=0;slowScale=1;}
   }
   if(fovElapsed>=0){
    fovElapsed+=dt;
    const total=fovHold+fovFade;
    if(reduced()||fovElapsed>=total){fovElapsed=-1;fovDrop=0;fovCur=1;}
    else if(fovElapsed<=fovHold){
     // Hold clean peak punch throughout fovHold (no frame-1 dip back toward 1).
     fovCur=1-fovDrop;
    }else{
     const u=(fovElapsed-fovHold)/fovFade,inv=1-u;
     fovCur=1-fovDrop*inv*inv;
    }
   }else fovCur=1;
   if(focusAge>=0){
    focusAge+=dt;
    if(reduced()||focusAge>=focusDur){cancelFocus();}
    else{
     const rise=.12,w=focusAge<rise?(focusAge/rise):Math.max(0,1-(focusAge-rise)/Math.max(.01,focusDur-rise));
     focusOut.x=focusX;focusOut.y=focusY;focusOut.z=focusZ;focusOut.weight=focusMax*w*w*(3-2*w);
    }
   }else focusOut.weight=0;
   if(counterLeft>0)counterLeft=Math.max(0,counterLeft-dt);
   if(parryCounterLeft>0)parryCounterLeft=Math.max(0,parryCounterLeft-dt);
   if(tremorAge>=0){tremorAge+=dt;if(tremorAge>=tremorDur)clearTremor();}
   if(controller()?.state==='dodge')lastDodge=clock;
   watchFoes();
   if(kickAge>=0||appliedX||appliedY||appliedRoll)applyKick(dt);
  },
  beforeRender,afterRender,
  // Remaining hit-stop seconds (read by main.js in 0.3 to avoid stacking controller.pauseOnImpact).
  get hitStopRemaining(){return stop;},
  // Multiplied into the 0.3 time scale: 1 unless a hit stop or action-beat slow tail holds.
  get timeScale(){
   if(stop>0)return FREEZE_SCALE;
   if(slowDur>0){
    const u=clamp(slowElapsed/slowDur,0,1),inv=1-u;
    return slowScale+(1-slowScale)*(1-inv*inv*inv);
   }
   return 1;
  },
  get fovScale(){return reduced()?1:fovCur;},
  get focusOffset(){return focusOut.weight>1e-4?focusOut:null;},
  // Added to the sword's attack for the strike sampled this frame (main.js).
  get strikeBonus(){
   const c=controller();let bonus=c?.state==='judgment'&&!c.action?.greatAttack?HEAVY_BONUS:0;
   if(parryCounterLeft>0&&parryCounterHits<PARRY_COUNTER.hits)bonus+=PARRY_COUNTER.bonus;
   else if(counterLeft>0&&counterHits<COUNTER.hits)bonus+=COUNTER.bonus;
   return bonus;
  },
  // Counted on this page, read each frame by the lessons (story.js).
  get tally(){return stats;},
  get counterOpen(){return counterLeft>0&&counterHits<COUNTER.hits;},
  get parryCounterOpen(){return parryCounterLeft>0&&parryCounterHits<PARRY_COUNTER.hits;},
  // town-services defeat(): true once when this kind was just felled by a heavy attack.
  takeFinish(kind){
   if(finishKind===null||clock-finishAt>FINISH_SECONDS||kind!==finishKind)return false;
   finishKind=null;return true;
  },
  // A map change or a new record: nothing carries over.
  reset(){stop=0;slowScale=1;slowElapsed=0;slowDur=0;fovDrop=0;fovHold=0;fovFade=0;fovElapsed=-1;fovCur=1;cancelFocus();counterLeft=0;counterHits=0;parryCounterLeft=0;parryCounterHits=0;light=0;finishKind=null;stopAction=null;clearTremor();restoreKick();},
  inspect(){return {...stats,stop,slowScale:slowDur>0?this.timeScale:1,fovScale:this.fovScale,focusWeight:focusOut.weight,counterLeft,parryCounterLeft,light,streakSent,kick:kickAge>=0,tremor:tremorAge>=0,applied:[appliedX,appliedY],roll:appliedRoll};},
  dispose(){if(disposed)return;clearTremor();restoreKick();cancelFocus();disposed=true;},
 };
}
