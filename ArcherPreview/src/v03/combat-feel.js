import {reducedMotion,vibrate as buzz} from './accessibility.js';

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
export const HIT_STOP=Object.freeze({light:.045,heavy:.085,counter:.07,justGuard:.09,kill:.11,heavyKill:.17,chain:.06,wave:.065,waveKill:.09});
// rollHeavy / rollKill: view roll in radians at the peak of the kick (about 0.8 and 1.2 degrees).
export const KICK=Object.freeze({light:.045,wave:.075,heavy:.09,kill:.11,chain:.06,justGuard:.085,playerHit:.065,block:.035,seconds:.16,rollHeavy:.014,rollKill:.021,rollJustGuard:.016,rollPlayerHit:.012});
export const COUNTER=Object.freeze({seconds:2,hits:3,bonus:14,range:4.5});
// Ember Parry riposte window: a just guard opens one guaranteed-critical strike with extra power.
export const PARRY_COUNTER=Object.freeze({seconds:2.2,hits:1,bonus:22});
// Heavy (judgment) sword hits in 0.3: each of its three contacts deals this much more.
export const HEAVY_BONUS=8;
export const LIGHT_STREAK=6;
export const FINISH_XP=.5,FINISH_SECONDS=6;
const HIT_GRACE=.4,DODGE_GRACE=.12,TREMOR_HZ=5;
// Telegraphs the game already warns for (action-audio.js). Not global: test() keeps no lastIndex state.
const OWN_WARNING=/Skill|Flying|Spin/;

export function createCombatFeel({camera=()=>null,controller=()=>null,battle=()=>null,player=()=>null,
 onTip=()=>{},onFlash=()=>{},onImpact=()=>{},sound=()=>{},text=key=>key,lessonsOpen=()=>true,reduced=reducedMotion,vibrate=buzz}={}){
 let clock=0,stop=0,kickAge=-1,kickAmp=0,kickX=0,kickY=0,appliedX=0,appliedY=0,kickCamera=null;
 let kickRoll=0,appliedRoll=0,rollTurn=1,rollCamera=null,rollObserver=null;
 let counterLeft=0,counterHits=0,counterShown=false,lastDodge=-1,lastPlayerHit=-1,light=0,streakSent=false;
 let parryCounterLeft=0,parryCounterHits=0;
 // Single-slot enemy impact tremor: applied only to the foe's visual carrier right before render()
 // and undone right after render(), so physics, collision and pose sampling stay untouched.
 let tremorFoe=null,tremorAge=-1,tremorDur=0,tremorAmp=0,tremorDirX=1,tremorDirZ=0,tremorAppliedX=0,tremorAppliedZ=0,tremorNode=null;
 let finishKind=null,finishAt=-1,stopAction=null,disposed=false;
 const stats={hits:0,heavy:0,kills:0,heavyKills:0,counters:0,counterHits:0,justGuards:0,parryRipostes:0,playerHits:0,blocks:0,stops:0,waves:0};
 // The warning cue's options: audio.play reads them during the call; the foe's position is let go after it.
 const warning={position:null,volume:.4};
 function warn(position){warning.position=position;try{sound('boss_warning',warning);}finally{warning.position=null;}}
 function freeze(seconds){if(seconds>stop)stop=seconds;stats.stops++;}
 function kick(amp,x,y,roll=0){
  if(reduced()||amp<=0)return;
  if(kickAge>=0&&kickAge<KICK.seconds*.5&&kickAmp>amp)return;
  kickAge=0;kickAmp=amp;kickX=x;kickY=y;
  // Alternate the lean so a string of heavy blows does not drift one way.
  if(roll>0){rollTurn=-rollTurn;kickRoll=roll*rollTurn;}else kickRoll=0;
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
   else{const fall=(1-k)*(1-k),wave=Math.cos(k*Math.PI*3);x=kickX*kickAmp*fall*wave;y=kickY*kickAmp*fall*wave;r=kickRoll*fall*wave;}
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
 function startTremor(foe,amp,dur){
  if(reduced()||!foe?.carrier?.position||amp<=0||dur<=0)return;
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
  const wave=Math.sin(k*Math.PI*TREMOR_HZ)*(1-k)*tremorAmp;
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
    if(!OWN_WARNING.test(brain.state))warn(foe.actor?.position);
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
    kick(KICK.playerHit,(stats.playerHits&1)?1:-1,.55,KICK.rollPlayerHit);vibrate(22);
    return;
   }
   if(kind==='block'){
    stats.blocks++;
    kick(KICK.block,0,.6);vibrate(10);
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
   startTremor(foe,heavy||parryRiposte||killed?.028:.018,heavy||parryRiposte||killed?.11:.08);
   if(killed){
    stats.kills++;
    // Starfall keeps its own timing: no stop for the foes it fells.
    if(!skill)freeze(heavy?HIT_STOP.heavyKill:HIT_STOP.kill);kick(KICK.kill,0,-1,KICK.rollKill);vibrate(heavy?40:24);
    onImpact(skill?'starfall':'kill',foe);
    // A foe that rises again (Elena's first phase) is not finished: no finish line or bonus (Astra 0020).
    if(heavy&&!skill&&foe.risesAgain!==true){stats.heavyKills++;finishKind=foe.summonKind??foe.kind??null;finishAt=clock;onFlash(text('combat.heavyFinish'));}
    return;
   }
   if(skill){if(first)kick(KICK.heavy,0,-1,KICK.rollHeavy);onImpact('starfall',foe);return;}
   if(parryRiposte){freeze(HIT_STOP.heavy);kick(KICK.heavy,0,-1,KICK.rollHeavy);vibrate(24);onImpact('counter',foe);return;}
   if(heavy){if(first){freeze(HIT_STOP.heavy);kick(KICK.heavy,0,-1,KICK.rollHeavy);vibrate(18);}onImpact(first?'heavy':'echo',foe);return;}
   freeze(counter?HIT_STOP.counter:HIT_STOP.light);kick(counter?KICK.heavy:KICK.light,(stats.hits&1)?1:-1,.35);
   onImpact(counter?'counter':'light',foe);
  },
  // Ember Parry: called on a just guard to freeze briefly, kick the camera, shake the attacker and open a riposte.
  justGuard(foe){
   if(disposed)return;
   stats.justGuards++;
   parryCounterLeft=PARRY_COUNTER.seconds;parryCounterHits=0;
   freeze(HIT_STOP.justGuard);kick(KICK.justGuard,0,-1,KICK.rollJustGuard);vibrate(28);
   startTremor(foe,.026,.11);
  },
  // The Chain of Light took hold of a foe or a tree/rock (light-chain.js): a short stop and a kick
  // toward the target (no kick with reduced motion, as for every kick).
  chain(){if(disposed)return;freeze(HIT_STOP.chain);kick(KICK.chain,0,-1);vibrate(14);},
  // A sword wave cut this foe (boot.js, from sword-wave.js); first: the wave's first foe.
  wave(foe,first=true){
   if(disposed||!foe?.brain)return;
   stats.hits++;stats.waves++;
   const parryRiposte=first&&parryCounterLeft>0&&parryCounterHits<PARRY_COUNTER.hits;
   if(parryRiposte){parryCounterHits++;stats.parryRipostes++;onFlash(text('combat.counter'));}
   startTremor(foe,parryRiposte?.026:.02,parryRiposte?.10:.08);
   if(!(foe.brain.hp>0)){
    stats.kills++;freeze(HIT_STOP.waveKill);kick(KICK.heavy,(stats.hits&1)?1:-1,.35);vibrate(16);
    onImpact('waveKill',foe);return;
   }
   if(first){freeze(parryRiposte?HIT_STOP.heavy:HIT_STOP.wave);kick(parryRiposte?KICK.heavy:KICK.wave,(stats.waves&1)?.75:-.75,-.6);vibrate(parryRiposte?22:16);}
   onImpact(parryRiposte?'counter':'wave',foe);
  },
  update(dt){
   if(disposed||!(dt>0))return;
   clock+=dt;
   if(stop>0)stop=Math.max(0,stop-dt);
   if(counterLeft>0)counterLeft=Math.max(0,counterLeft-dt);
   if(parryCounterLeft>0)parryCounterLeft=Math.max(0,parryCounterLeft-dt);
   if(tremorAge>=0){tremorAge+=dt;if(tremorAge>=tremorDur)clearTremor();}
   if(controller()?.state==='dodge')lastDodge=clock;
   watchFoes();
   if(kickAge>=0||appliedX||appliedY||appliedRoll)applyKick(dt);
  },
  beforeRender,afterRender,
  // Multiplied into the 0.3 time scale: 1 unless a hit stop holds.
  get timeScale(){return stop>0?FREEZE_SCALE:1;},
  // Added to the sword's attack for the strike sampled this frame (main.js).
  get strikeBonus(){
   const c=controller();let bonus=c?.state==='judgment'&&!c.action?.greatAttack?HEAVY_BONUS:0;
   if(parryCounterLeft>0&&parryCounterHits<PARRY_COUNTER.hits)bonus+=PARRY_COUNTER.bonus;
   else if(counterLeft>0&&counterHits<COUNTER.hits)bonus+=COUNTER.bonus;
   return bonus;
  },
  get counterOpen(){return counterLeft>0&&counterHits<COUNTER.hits;},
  get parryCounterOpen(){return parryCounterLeft>0&&parryCounterHits<PARRY_COUNTER.hits;},
  // town-services defeat(): true once when this kind was just felled by a heavy attack.
  takeFinish(kind){
   if(finishKind===null||clock-finishAt>FINISH_SECONDS||kind!==finishKind)return false;
   finishKind=null;return true;
  },
  // A map change or a new record: nothing carries over.
  reset(){stop=0;counterLeft=0;counterHits=0;parryCounterLeft=0;parryCounterHits=0;light=0;finishKind=null;stopAction=null;clearTremor();restoreKick();},
  inspect(){return {...stats,stop,counterLeft,parryCounterLeft,light,streakSent,kick:kickAge>=0,tremor:tremorAge>=0,applied:[appliedX,appliedY],roll:appliedRoll};},
  dispose(){if(disposed)return;clearTremor();restoreKick();disposed=true;},
 };
}
