import {Vector3} from '@babylonjs/core';
import {PLAINS_ROUTES} from './great-plains-layout-base.js';
import {MonsterWatchLook} from './monster-watch-look.js';
import {monsterSceneryRadius,monsterScenerySpace,monsterSceneryWaypoint} from './monster-scenery-space.js';
import {BEAR_SOURCE_GAIT_SPEED} from './bear-locomotion.js';

const reactions=new Set(['down','recover','hit','dead']);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const MONSTER_DISENGAGE_SECONDS=2.5;
// 0.3 (user, 2026-11-21): a fight that has begun holds until the player or the monster is
// this many alert radii from the territory's centre, and a monster on its way home takes
// the fight up again at once when the player comes back inside that wider circle before
// it has arrived. 1 keeps the authored circle as the leash (0.2).
let combatLeashScale=1;
export function setMonsterCombatLeashScale(scale){combatLeashScale=Number.isFinite(scale)&&scale>=1?scale:1;}

// A bear that sleeps at home (territory.sleeps; the witch's new cave, 2026-12-30). All his clips stand upright; but the one he gets up with begins with him sitting on the ground, leaning back, his paws on his belly.
// So he sleeps in its first half second, to and fro as he breathes, gets up with the rest of it when it is time to fight, and stands with hanging arms in its quiet end instead of in a boxer's guard.
// He gets up the way he sat, and only then turns, walking: to her in a bend with his first steps (turn radians and walk metres a second; on the spot when she is nearer than `near`), at home on the spot until his back is to his stone.
const SLEEP=Object.freeze({clip:'Stand_Up3',breath:[.02,.50],breathSeconds:4.6,up:117/30,rate:1.5,still:[117/30,5.9],stillSeconds:5,turn:1.9,walk:1.35,near:2.4,first:.4/* metres straight on, out of the ring of his stone */,close:.09,longest:4,corner:4.5});
const sway=(from,to,seconds,t)=>from+(to-from)*(.5-.5*Math.cos(t/seconds*Math.PI*2));
const past=a=>Math.atan2(Math.sin(a),Math.cos(a));

// Opt-in awareness uses the ordinary encounter clock, walking, navigation and
// incoming hit/death paths. State, targets and movement results stay actor-owned.
export function installMonsterTerritory(encounter,territory,{walkSpeed=1,getPlayer=()=>encounter.player}={}){
  if(!Number.isFinite(walkSpeed)||walkSpeed<=0)throw new Error('Invalid monster territory walk speed');
  const state=encounter.territoryState={enabled:false,phase:'ambient',engaged:false};
  const center={x:0,z:0},home=new Vector3(),target=new Vector3(),motion={target,stopDistance:.25},brains=new WeakSet();
  const walkResult={events:[],speed:walkSpeed},stopResult={events:[],speed:0};
  const sceneryRoute={},sceneryTarget=new Vector3(),sceneryMotion={target:sceneryTarget,stopDistance:.05,direct:true},directMotion={target,stopDistance:.25,direct:true};
  let radius=0,combatRadius=0,wanderRadius=0,returnRadius=0,reengageRadius=0,ready=false,arrived=false,reason=null,fought=false;
  // The leash: the authored circle, or the wider one once this monster has fought and not yet come home.
  const leash=()=>fought?radius*combatLeashScale:radius;
  let walkState,idleState,restState,alertState,riseState,watchState,innerTime=0,ambientTime=3,disengageRemaining=0,travelWait=0,ambientMoving=false,lastPlayer=null,rising=false,settling=false,stood=false;
  const originalUpdate=encounter.update,originalMotion=encounter.movementPlan,originalContacts=encounter.poseAndContacts,originalReceive=encounter.receiveBossHit,originalAlign=encounter.alignPose;
  let watchLook;
  let sleeper=false,combatState,breath=0;
  // Of a sleeper on his feet: what he is turning to ('her', 'way': the way home, 'seat': as he sat; or null), how long and how far already.
  let turning=null,turnTime=0,turnWay=0,homeward=false;const ahead=new Vector3(),aheadMotion={target:ahead,stopDistance:0,direct:true},turnResult={events:[],speed:0};
  const turnOff=()=>{const a=encounter.actor,p=turning==='way'?home:lastPlayer?.position;return turning==='seat'?homeYaw===null?0:past(homeYaw-a.rotation.y):p?past(Math.atan2(p.x-a.position.x,p.z-a.position.z)-a.rotation.y):0;};
  const nearHer=()=>!lastPlayer?.position||distance(lastPlayer.position,encounter.actor.position)<SLEEP.near;
  const turned=()=>turnTime>SLEEP.longest||Math.abs(turnOff())<SLEEP.close&&(turning!=='her'||nearHer()||turnWay>=SLEEP.first);
  function startTurn(to){
    if(!sleeper||!encounter.actor)return false;
    turning=to;turnTime=turnWay=0;if(turned()){turning=null;return false;}
    encounter.brain.start(walkState,'move');encounter.brain.behavior=behavior();return true;
  }
  const restsAtHome=()=>sleeper||encounter.kind==='wolf'&&!encounter.regularWolfId;
  const riseEnd=b=>sleeper?SLEEP.up:b.durations[riseState];
  state.asleep=()=>sleeper&&!stood&&!rising&&!settling&&state.phase!=='combat';// (monster-watch-look.js)
  const protectedReaction=b=>b.hp<=0||b.stagger>0||reactions.has(b.mode);
  // Keep checking the actual actor and the authored alert circle every frame.
  // Returning, alert, hit, rising and combat actors keep their normal clocks.
  encounter.ambientUpdatePeriod=player=>{
    const b=encounter.brain,p=player?.position,a=encounter.actor?.position;
    if(!state.enabled||!ready||state.phase!=='ambient'||!p||!a||!b||protectedReaction(b)||
       rising||settling||turning||encounter.grab?.active||encounter.knockTurn||encounter.knockVelocity?.lengthSquared()>1e-6||
       (b.mode!=='idle'&&b.mode!=='move'))return 0;
    if((a.x-p.x)**2+(a.z-p.z)**2<144||(p.x-center.x)**2+(p.z-center.z)**2<=(radius+1)**2||
       (a.x-center.x)**2+(a.z-center.z)**2>radius*radius)return 0;
    return ambientMoving ? .5 : 1;
  };
  // Nothing but resting, getting up, lying down or strolling: the neck follows nobody, no step is planted, nobody strikes or is struck (calm-foes.js).
  encounter.atPeace=()=>{
    const b=encounter.brain;
    return state.enabled&&ready&&state.phase==='ambient'&&!!b&&b.behavior==='rest'&&(b.mode==='idle'||b.mode==='move'||b.mode==='rise'||b.mode==='settle')&&!protectedReaction(b)&&
      !encounter.grab?.active&&!encounter.knockTurn&&!encounter.impactFlight&&!(encounter.externalHold>0)&&!encounter.storyHold&&!encounter.prey&&!(encounter.knockVelocity?.lengthSquared()>1e-6);
  };
  const lying=b=>b.state===restState||b.state===alertState;
  const sceneryRadius=()=>monsterSceneryRadius(encounter.regularWolfId??(encounter.kind==='wolf'?'alpha-wolf':null));
  const random=()=>{const value=Number(encounter.brain?.random?.()??Math.random());return Number.isFinite(value)?Math.max(0,Math.min(1,value)):.5;};
  const behavior=()=>state.phase==='ambient'?'rest':'territory-'+state.phase;
  function silence(){
    encounter.pendingEvents.length=0;if(encounter.ring?.isVisible)encounter.ring.isVisible=false;
    encounter.v02Telegraph?.reset();
  }
  function clearAttack(){
    const b=encounter.brain;if(!b)return;
    if(rising&&b.state!==riseState)rising=false;
    if(settling&&b.state!==riseState)settling=false;
    silence();encounter.gate?.reset();encounter.spell?.reset();
    // Release only this actor's capture, never another owner's player control.
    const owner=encounter.combat?.grabOwner;
    if(owner===encounter||(!owner&&encounter.grab?.active))encounter.grab?.reset();
    encounter.v02Ram?.reset();encounter.v02RamPhase=null;encounter.v02ContactSerial=null;encounter.v02ResolvedSerial=null;
    b.cancelBout?.();b.plannedId=b.stalkPlannedId=b.followupId=null;b.followChain=false;b.chainRemaining=0;
    encounter.lastRoot=null;encounter.lastSerial=null;encounter.routeState={};
  }
  function startRise(){
    const b=encounter.brain;
    if(!rising&&!stood&&riseState&&lying(b)){const at=sleeper?Math.min(b.time||0,SLEEP.breath[1]):0;rising=true;b.start(riseState,'rise');b.time=at;b.behavior=behavior();return true;}
    return rising;
  }
  function lieDown(b){settling=true;b.start(riseState,'settle');b.time=riseEnd(b);b.behavior='rest';encounter.lastRoot=null;encounter.lastSerial=null;}
  function noncombatPose(){
    const b=encounter.brain;if(!b||protectedReaction(b)||rising||settling||turning)return;
    const moving=travelWait<=0&&!encounter.combat?.grabOwner&&((state.phase==='return'&&!arrived)||(state.phase==='ambient'&&ambientMoving));
    if(moving&&startRise())return;
    const clip=moving?walkState:['watch','disengage'].includes(state.phase)?watchState:stood?idleState:restState;
    if(b.state!==clip||b.mode!==(moving?'move':'idle'))b.start(clip,moving?'move':'idle');
    b.behavior=behavior();
  }
  function changePhase(next){
    if(state.phase===next)return;
    turning=null;homeward=false;
    // Watch may finish lying down. A committed fight or homeward walk instead
    // reverses smoothly from the current source pose into the same rise clip.
    if(settling&&(next==='combat'||next==='return')){settling=false;if(!protectedReaction(encounter.brain)){rising=true;encounter.brain.mode='rise';}}
    state.phase=next;state.engaged=next==='combat';innerTime=0;travelWait=0;
    if(encounter.brain)encounter.brain.territoryEngaged=state.engaged;
    if((next==='watch'||next==='disengage')&&riseState&&(rising||settling)&&!protectedReaction(encounter.brain)){
      // Noticing someone is not a command to finish an ambient stand-up.
      // Return along the same keys from the current pose, keeping the head free.
      rising=false;settling=true;stood=false;watchState=alertState;encounter.brain.mode='settle';encounter.brain.behavior=behavior();
    }
    if(next!=='combat'){clearAttack();noncombatPose();}
  }
  function nativeCombat(){
    const b=encounter.brain;if(protectedReaction(b))return;
    const p=lastPlayer??getPlayer();
    const gap=p?.position&&encounter.actor?.position?distance(p.position,encounter.actor.position):0;
    if(b.beginStalk){
      b.beginStalk();
      // When combat starts beyond close flank range (e.g. expanded R6 combat rings), charge into
      // attack positioning instead of circling 2-3 s from afar before closing in.
      const flankLimit=6.5*(b.spatialScale??1);
      if(gap>flankLimit&&b.behavior==='flank'){
        b.boutObserved=true;b.flankRemaining=0;b.behavior='position';b.positionElapsed=0;
        b.plannedId=b.stalkPlannedId??b.chooseAction?.(gap)??b.plannedId;
      }else if(b.boarObserving){
        b.boarObserving=false;b.observation=0;b.boutObserved=true;b.behavior='position';
        b.plannedId=b.stalkPlannedId=b.chooseAction?.(gap)??'lunge';
      }
    }else{b.start(combatState??idleState,'idle');b.wait=Math.min(.25,Math.max(.15,b.wait??.25));}
  }
  function engage(player){
    const b=encounter.brain;
    const limit=leash();
    if(!ready||!state.enabled||!b||b.hp<=0||!player?.position||distance(player.position,center)>limit||distance(encounter.actor.position,center)>limit)return false;
    if(state.phase==='combat')return true;
    changePhase('combat');reason=null;ambientMoving=false;fought=true;
    if(!protectedReaction(b)&&!startRise()&&!startTurn('her'))nativeCombat();
    return true;
  }
  function disengage(why){
    watchState=lying(encounter.brain)&&!stood?alertState:idleState;
    ambientMoving=false;arrived=false;reason=why;disengageRemaining=MONSTER_DISENGAGE_SECONDS;
    changePhase('disengage');
  }
  function check(player,dt=0){
    const b=encounter.brain;if(!ready||!state.enabled||!encounter.active||!b||!player?.position)return;
    lastPlayer=player;
    if(b.hp<=0){state.engaged=false;return;}
    const limit=leash(),resumes=fought&&combatLeashScale>1;
    const actorOutside=distance(encounter.actor.position,center)>limit,playerDistance=distance(player.position,center);
    // Contact checks run more than once per frame. Only the update's game dt
    // advances this pause; checking a pose must not consume the watch period.
    if(state.phase==='disengage'){
      if(!actorOutside&&playerDistance<=limit){disengageRemaining=0;reason=null;if(!(resumes&&engage(player)))changePhase('watch');return;}
      disengageRemaining=Math.max(0,disengageRemaining-dt);
      if(disengageRemaining<=1e-6&&!protectedReaction(b)){
        arrived=distance(encounter.actor.position,home)<=returnRadius+1e-6;
        if(arrived&&!actorOutside){reason=null;fought=false;ambientTime=3+random()*3;changePhase('ambient');}
        else{target.copyFrom(home);motion.stopDistance=returnRadius;changePhase('return');}
      }
      return;
    }
    if(state.phase!=='return'&&(actorOutside||state.phase==='combat'&&playerDistance>limit)){
      disengage(actorOutside?'actor-left':'player-left');return;
    }
    if(state.phase==='return'){
      // Not home yet and the player is back inside the wider circle: the fight goes on.
      if(resumes&&!actorOutside&&playerDistance<=limit&&!protectedReaction(b)&&engage(player))return;
      arrived=distance(encounter.actor.position,home)<=returnRadius+1e-6;target.copyFrom(home);motion.stopDistance=returnRadius;
      if(arrived&&!actorOutside&&!protectedReaction(b)){
        reason=null;fought=false;ambientMoving=false;ambientTime=3;watchState=stood?idleState:alertState;
        changePhase(playerDistance<=reengageRadius?'watch':'ambient');
      }
      return;
    }
    if(state.phase==='combat')return;
    const actorDistance=distance(player.position,encounter.actor.position);
    if(playerDistance<=radius||actorDistance<=combatRadius){
      if(state.phase!=='watch'){watchState=lying(b)&&!stood?alertState:idleState;ambientMoving=false;changePhase('watch');}
      // A wandering animal must still notice a close approach to its actual
      // body. The authored outer circle remains the hard combat leash.
      innerTime=!encounter.dialoguePaused&&Math.min(playerDistance,actorDistance)<=combatRadius?innerTime+dt:0;
      if(innerTime+1e-6>=1){
        // An inner circle on the other side of a cliff/wall is not an
        // invitation to fight. Test only at confirmation, not every frame.
        const navigation=encounter.movementNavigation;
        if(!navigation?.segmentClear||navigation.segmentClear(encounter.actor.position,player.position,0,true)){innerTime=0;engage(player);}
        else innerTime=.75;
      }
    }else if(state.phase!=='ambient')disengage('player-left');
  }
  function clearRoad(p){
    if(encounter.world.mapId!=='great-plains')return true;
    const body=encounter.radius??0;
    for(const road of PLAINS_ROUTES){const gap=road.width*.5+body+.25,limit=gap*gap;for(const sample of road.samples){const dx=p.x-sample[0],dz=p.z-sample[1];if(dx*dx+dz*dz<=limit)return false;}}
    return true;
  }
  function chooseWander(){
    if(restsAtHome())return false;
    const navigation=encounter.movementNavigation,body=Math.max(encounter.radius??0,sceneryRadius()),space=monsterScenerySpace(encounter.world);
    const available=Math.min(wanderRadius,Math.max(0,radius-distance(home,center)-body-.25));
    if(available<.25)return false;
    // At most six candidates at a rest/walk boundary, never a scene inventory.
    for(let i=0;i<6;i++){
      const angle=random()*Math.PI*2,reach=available*(.35+.65*random());target.set(home.x+Math.sin(angle)*reach,home.y,home.z+Math.cos(angle)*reach);
      if(!clearRoad(target)||!space.free(target,body)||!space.segmentClear(encounter.actor.position,target,body))continue;
      target.y=encounter.world.terrain?.heightAt?.(target.x,target.z)??home.y;motion.stopDistance=.25;return true;
    }
    return false;
  }
  const controller={
    get returning(){return state.enabled&&state.phase==='return';},
    configure(value){
      encounter._ambientSleeping=false;encounter._ambientPending=0;
      state.enabled=state.engaged=ready=arrived=fought=false;state.phase='ambient';reason=null;innerTime=disengageRemaining=travelWait=0;ambientMoving=rising=settling=stood=false;turning=null;lastPlayer=null;sleeper=value?.sleeps===true;breath=0;if(!value)return;
      const {x,z}=value;radius=value.radius;combatRadius=value.combatRadius??radius*.55;wanderRadius=value.wanderRadius??Math.min(2,radius*.2);
      if(![x,z,radius,combatRadius,wanderRadius].every(Number.isFinite)||radius<=0||combatRadius<=0||combatRadius>radius||wanderRadius<0||wanderRadius>radius)throw new Error('Invalid monster territory');
      returnRadius=value.returnRadius??Math.min(2,radius*.25);reengageRadius=value.reengageRadius??Math.max(0,radius-1.5);
      if(![returnRadius,reengageRadius].every(v=>Number.isFinite(v)&&v>=0&&v<=radius))throw new Error('Invalid monster territory thresholds');
      center.x=x;center.z=z;state.enabled=true;
    },
    reset(position){
      if(!state.enabled)return;
      if(!position||![position.x,position.z].every(Number.isFinite)||distance(position,center)>radius+1e-6)throw new Error('Monster home must be inside its territory');
      home.copyFrom(position);target.copyFrom(position);sceneryRoute.point=sceneryRoute.space=null;sceneryRoute.wait=0;ready=true;arrived=fought=false;reason=null;innerTime=disengageRemaining=travelWait=0;ambientTime=3+random()*2;ambientMoving=rising=settling=false;turning=null;
      stood=!restsAtHome()&&!lying(encounter.brain);watchState=stood?idleState:alertState;state.phase='ambient';state.engaged=false;if(encounter.brain)encounter.brain.territoryEngaged=false;noncombatPose();
    },
    bindBrain(brain){
      if(brains.has(brain))return;brains.add(brain);
      idleState=Number.isFinite(brain.durations.Circle_Watch_R5)?'Circle_Watch_R5':brain.state;
      walkState=[encounter.config?.animations?.walk,'Wolf_Walk_R5','Walking'].find(clip=>clip&&Number.isFinite(brain.durations[clip]));
      if(!walkState)throw new Error('Monster territory requires an existing walk clip');
      restState=encounter.regularWolfId!=='boar'&&Number.isFinite(brain.durations.Rest_Lie_R5)?'Rest_Lie_R5':idleState;
      alertState=restState==='Rest_Lie_R5'&&Number.isFinite(brain.durations.Alert_Lie_R5)?'Alert_Lie_R5':restState;
      riseState=restState==='Rest_Lie_R5'&&Number.isFinite(brain.durations.Rise_From_Lie_R5)?'Rise_From_Lie_R5':null;combatState=null;
      if(sleeper&&brain.durations[SLEEP.clip]>=SLEEP.still[1]){combatState=idleState;idleState=restState=alertState=riseState=SLEEP.clip;}else sleeper=false;
      watchState=alertState;
      const update=brain.update,hit=brain.hit;
      brain.hit=function(options){const hp=this.hp,accepted=hit.call(this,options);if(accepted&&this.hp<hp&&this.hp>0){if(settling){settling=false;if(!protectedReaction(this)&&this.state===riseState){rising=true;this.mode='rise';}}if(protectedReaction(this)||this.state!==riseState)rising=false;engage(lastPlayer??getPlayer());}return accepted;};
      brain.update=function(dt,range,alive){
        if(!state.enabled||!ready)return update.call(this,dt,range,alive);
        dt=Number.isFinite(dt)?Math.max(0,dt):0;
        travelWait=Math.max(0,travelWait-dt);
        if(protectedReaction(this)){
          rising=settling=false;turning=null;const result=update.call(this,dt,range,true);
          if(state.phase!=='combat'){result.events.length=0;result.speed=0;noncombatPose();}
          return result;
        }
        if(rising){
          this.time=Math.min(riseEnd(this),this.time+dt*(sleeper?SLEEP.rate:1));this.flash=Math.max(0,(this.flash??0)-dt);
          if(this.time>=riseEnd(this)){rising=false;stood=true;breath=0;watchState=idleState;if(state.phase!=='combat')noncombatPose();else if(!startTurn('her'))nativeCombat();}
          return stopResult;
        }
        if(turning){
          turnTime+=dt;
          if(!turned()){this.flash=Math.max(0,(this.flash??0)-dt);this.time=(this.time+dt)%Math.max(.001,this.durations[this.state]??1);turnResult.speed=turning!=='her'||nearHer()?0:SLEEP.walk;return turnResult;}
          const seat=turning==='seat';turning=null;
          if(state.phase==='combat'){nativeCombat();return stopResult;}
          if(seat&&state.phase==='ambient'){lieDown(this);return stopResult;}
        }
        if(settling){
          this.time=Math.max(0,this.time-dt);this.flash=Math.max(0,(this.flash??0)-dt);
          if(this.time<=0){settling=false;stood=false;breath=0;watchState=alertState;noncombatPose();}
          return stopResult;
        }
        if(state.phase==='combat'){this.territoryEngaged=true;if(sleeper&&this.state!==SLEEP.clip)stood=true;/* (struck in his sleep: he is on his feet since) */return update.call(this,dt,range,alive);}
        this.territoryEngaged=false;
        if(sleeper&&state.phase==='return'&&!homeward&&!arrived){homeward=true;if(startTurn('way'))return stopResult;}
        if(state.phase==='ambient'){
          ambientTime-=dt;
          // The alpha rests between encounters. A completed homeward walk
          // settles along the existing rise keys, never a new rig/pose layer.
          if(restsAtHome()&&!ambientMoving&&stood&&riseState){
            if(startTurn('seat'))return stopResult;
            lieDown(this);
          }
          if(ambientMoving&&(distance(encounter.actor.position,target)<=.25+1e-6||ambientTime<=0)){
            ambientMoving=false;ambientTime=3+random()*3;
            if(riseState&&stood&&random()<.65){
              // Reuse the existing rise keys in reverse only for peaceful
              // settling. Boar/bear never have riseState and keep standing.
              settling=true;this.start(riseState,'settle');this.time=this.durations[riseState];this.behavior='rest';encounter.lastRoot=null;encounter.lastSerial=null;
            }
          }
          else if(!ambientMoving&&ambientTime<=0){ambientMoving=chooseWander();ambientTime=ambientMoving?Math.max(4,wanderRadius/walkSpeed+2):2+random()*2;}
        }
        noncombatPose();this.flash=Math.max(0,(this.flash??0)-dt);
        if(rising||settling)return stopResult;
        const moving=this.mode==='move'&&!encounter.combat?.grabOwner;
        if(sleeper&&!moving&&this.state===SLEEP.clip){breath+=dt;this.time=stood?sway(...SLEEP.still,SLEEP.stillSeconds,breath):sway(...SLEEP.breath,SLEEP.breathSeconds,breath);return stopResult;}
        // Circle_Watch contains authored circular steps beyond its opening
        // pose. A stationary lookout keeps that opening body pose, not a walk
        // in place; the separate neck/head owner supplies its attention.
        if(encounter.kind==='wolf'&&this.state===idleState&&!moving)this.time=0;
        else if(this.state===alertState&&['watch','disengage'].includes(state.phase))this.time=Math.min(this.durations[this.state],this.time+dt);
        else this.time=(this.time+dt*(moving?(encounter.balance?.locomotionPlaybackRate??1):1))%Math.max(.001,this.durations[this.state]??1);
        return moving?walkResult:stopResult;
      };
    },
    inspect:()=>({enabled:state.enabled,sleeper,phase:state.phase,engaged:state.engaged,returning:controller.returning,arrived,reason,innerTime,disengageRemaining,travelWait,ambientMoving,rising,settling,turning,home:{x:home.x,y:home.y,z:home.z},target:{x:target.x,y:target.y,z:target.z},x:center.x,z:center.z,radius,combatRadius,wanderRadius,returnRadius,reengageRadius}),
  };
  encounter.update=function(dt,player){
    watchLook?.restore();
    const step=Number.isFinite(dt)?Math.max(0,dt):0,beforeYaw=this.actor?.rotation.y,beforeX=this.actor?.position.x,beforeZ=this.actor?.position.z,beforeTime=this.brain?.time,beforeState=this.brain?.state,beforeSerial=this.brain?.serial,beforeMode=this.brain?.mode;check(player,step);
    const result=originalUpdate.call(this,dt,player);check(player);
    if(sleeper&&ready&&(rising||turning)&&Number.isFinite(beforeYaw)&&!protectedReaction(this.brain)){
      this.actor.rotation.y=beforeYaw;
      if(turning){
        const off=turnOff(),way=Math.hypot(this.actor.position.x-beforeX,this.actor.position.z-beforeZ),most=SLEEP.turn*step*Math.min(1,.3+turnTime*3)*Math.min(1,.25+Math.abs(off)*2),by=Math.max(-most,Math.min(most,off)),gait=this.bearLocomotion;
        this.actor.rotation.y+=by;turnWay+=way;
        // (his feet step as he turns, not only as he goes: a stride a second)
        if(gait&&gait.gaitSerial===this.brain.serial)gait.gaitTime+=Math.max(0,Math.abs(by)/SLEEP.turn-way/(BEAR_SOURCE_GAIT_SPEED.Walking*this.config.scale));
      }
      this.actor.computeWorldMatrix(true);
    }else if(sleeper&&ready&&state.phase==='return'&&this.brain.mode==='move'&&Number.isFinite(beforeYaw)){
      // (a heavy body: no corner of his way home turns him in one picture)
      const most=SLEEP.corner*step;this.actor.rotation.y=beforeYaw+Math.max(-most,Math.min(most,past(this.actor.rotation.y-beforeYaw)));this.actor.computeWorldMatrix(true);
    }
    if(state.enabled&&ready&&state.phase!=='combat'){
      silence();
      const clearance=sceneryRadius();
      if(clearance&&!protectedReaction(this.brain)&&(this.actor.position.x!==beforeX||this.actor.position.z!==beforeZ)&&!monsterScenerySpace(this.world).travelClear({x:beforeX,z:beforeZ},this.actor.position,clearance)){
        this.actor.position.x=beforeX;this.actor.position.z=beforeZ;this.world.terrain?.place(this.actor.position);
      }
      if(step>0&&!turning&&!protectedReaction(this.brain)&&this.brain.mode==='move'){
        const moved=Math.hypot(this.actor.position.x-beforeX,this.actor.position.z-beforeZ),b=this.brain;
        if(moved<1e-5&&beforeMode==='move'&&beforeState===walkState){
          if(state.phase==='ambient'){ambientMoving=false;ambientTime=2+random()*2;}else travelWait=.5;
          if(sleeper&&state.phase==='return')returnRadius=Math.max(returnRadius,Math.min(.6,returnRadius+.1));// (he wants his very seat; if he cannot get there, he is content near by)
          noncombatPose();if(!this._ambientLogicalOnly){this.playPose(b.state,{clipTime:b.time,actionId:b.serial,blendDuration:.12},0);}
        }else if(moved>=1e-5&&this.kind==='wolf'){
          // The imported walk is in-place. Its source phase follows accepted
          // world travel, so obstruction cannot keep advancing the feet.
          const source=beforeState===b.state&&beforeSerial===b.serial?beforeTime:0,duration=b.durations[b.state],rate=this.balance?.locomotionPlaybackRate??1,time=(source+moved/walkSpeed*rate)%Math.max(.001,duration??1);
          if(Math.abs(time-b.time)>1e-6){b.time=time;if(!this._ambientLogicalOnly){this.playPose(b.state,{clipTime:time,actionId:b.serial},0);}}
        }
      }
      // The native encounter faces an idle actor toward the player. Restore
      // the resting body heading; the existing neck/head pose owns its gaze.
      if(!protectedReaction(this.brain)&&this.brain.mode!=='move'&&Number.isFinite(beforeYaw)){
        this.actor.rotation.y=beforeYaw;
        // (he sits down the way he lay: his back to the stone he leans on)
        if(sleeper&&state.phase==='ambient'&&homeYaw!==null){const off=Math.atan2(Math.sin(homeYaw-beforeYaw),Math.cos(homeYaw-beforeYaw)),most=SLEEP.turn*step;this.actor.rotation.y+=Math.max(-most,Math.min(most,off));}
        if((state.phase==='watch'||state.phase==='disengage')&&(this.actor.position.x!==beforeX||this.actor.position.z!==beforeZ)){
          this.actor.position.x=beforeX;this.actor.position.z=beforeZ;this.world.terrain?.place(this.actor.position);
        }
        this.actor.computeWorldMatrix(true);
      }
    }
    return result;
  };
  let homeYaw=null;
  const origReset=controller.reset;
  controller.reset=function(position){
    if(Number.isFinite(encounter.actor?.rotation?.y))homeYaw=encounter.actor.rotation.y;
    return origReset.call(this,position);
  };
  // Death restart (2026-12-04): return a living territory monster cleanly to its
  // home in non-combat watch/ambient state without tearing down the map population.
  encounter.resetTerritoryToHome=function(){
    const b=encounter.brain;
    if(!state.enabled||!ready||!encounter.active||!b||b.hp<=0)return false;
    clearAttack();
    b.hp=b.maxHp;b.stagger=0;b.flash=0;
    encounter.knockVelocity?.setAll?.(0);encounter.knockTurn=null;encounter.bossReaction?.reset?.();
    if(encounter.actor){
      encounter.actor.position.copyFrom(home);
      encounter.world.terrain?.place?.(encounter.actor.position);
      if(Number.isFinite(homeYaw))encounter.actor.rotation.y=homeYaw;
      encounter.actor.computeWorldMatrix(true);
    }
    origReset.call(controller,home);
    if(encounter.v02Pose){encounter.v02Pose.watchActive=false;encounter.v02Pose.watchYaw=encounter.v02Pose.watchPitch=0;}
    return true;
  };
  encounter.alignPose=function(){
    watchLook?.restore();const result=originalAlign.call(this);
    if(state.enabled&&ready&&this.kind==='bear'&&this.bearSize)watchLook??=new MonsterWatchLook(this);
    watchLook?.apply();return result;
  };
  encounter.movementPlan=function(player,result,range){
    if(turning){const {x,y,z}=this.actor.position,yaw=this.actor.rotation.y;ahead.set(x+Math.sin(yaw)*3,y,z+Math.cos(yaw)*3);return aheadMotion;}
    if(!state.enabled||state.phase==='combat')return originalMotion.call(this,player,result,range);
    const clearance=sceneryRadius();if(!clearance||result.speed<=0)return motion;
    const waypoint=monsterSceneryWaypoint(this.world,this.actor.position,target,clearance,sceneryRoute,this.dt??0);
    if(waypoint===target){directMotion.stopDistance=motion.stopDistance;return directMotion;}
    sceneryTarget.set(waypoint.x,this.actor.position.y,waypoint.z);return sceneryMotion;
  };
  encounter.poseAndContacts=function(player,result,sample,shield){check(player);if(state.enabled&&!state.engaged)silence();const hitStop=originalContacts.call(this,player,result,sample,shield);check(player);if(state.enabled&&!state.engaged)silence();return hitStop;};
  encounter.receiveBossHit=function(options){return state.enabled&&!state.engaged?false:originalReceive.call(this,options);};
  const startGrab=encounter.grab.start;encounter.grab.start=function(player,nodes,serial,critical){return state.enabled&&!state.engaged?false:startGrab.call(this,player,nodes,serial,critical);};
  controller.configure(territory);return controller;
}
