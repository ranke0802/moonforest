// How the three Elenas move while they fight (0.4, user 2026-12-26: "공격 모션이나 다른 모션 레드팀입장에서 검수하고 일반적인 게이머가 위화감 없이 받아들일 수 있도록
// 자연스럽게 개선해줘"). Looks only: a spell's length, the moment it is loosed, its warning, where anybody stands and how fast are what they were; only the clip that is
// shown for it, which moment of that clip, and the way the body is turned on its own place are chosen here. Measured before (joints/elena): every new
// step turned her 99 to 105 degrees in one frame (the witch 120, her hands 3 m), the light left up to .58 s after the hand had struck, one spell in five was
// the first seconds of an eleven second clip and did not move at all, and the witch's casting arm sprang 69 degrees between two rays.
// ?elenamotion=old (or globalThis.moonforestElenaMotion=false before they are made) shows them as they were.
//
// Lifetime: the tables live with the module, an acting object with its encounter or body. No allocation per frame.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {MOURNING_MOVEMENT,SAINT_CAST_RATE,DEATH_RAY_INTERVAL,MOURNING_CAST_RATE} from '../elena-spec.js';

export const elenaMotionOn=()=>globalThis.moonforestElenaMotion??!/[?&]elenamotion=old\b/.test(globalThis.location?.search??'');
const TAU=Math.PI*2,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=v=>{const k=clamp(v);return k*k*(3-2*k);};

// ---- which moment of a clip is shown when: [seconds of the action, seconds of the clip] ----
// A smooth line through the marks that never runs back between two that rise (Fritsch and Carlson). sway: past the last mark the clip breathes to and fro there.
export function beat(marks,sway=null){
 const n=marks.length,t=new Float64Array(n),v=new Float64Array(n),m=new Float64Array(n),d=new Float64Array(n);
 for(let i=0;i<n;i++){t[i]=marks[i][0];v[i]=marks[i][1];}
 for(let i=0;i<n-1;i++)d[i]=(v[i+1]-v[i])/(t[i+1]-t[i]);
 m[0]=d[0]??0;m[n-1]=n>1&&!sway?d[n-2]:0;for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:(d[i-1]+d[i])/2;
 for(let i=0;i<n-1;i++){if(!d[i]){m[i]=m[i+1]=0;continue;}const a=m[i]/d[i],b=m[i+1]/d[i],s=a*a+b*b;if(s>9){const k=3/Math.sqrt(s);m[i]=k*a*d[i];m[i+1]=k*b*d[i];}}
 return Object.freeze({t,v,m,sway,end:t[n-1]});
}
export function along(b,at){
 const {t,v,m}=b,n=t.length;if(at<=t[0])return v[0];
 if(at>=t[n-1])return v[n-1]+(b.sway?b.sway.by*Math.sin((at-t[n-1])*TAU*b.sway.rate):0);
 let i=n-2;while(i>0&&at<t[i])i--;
 const h=t[i+1]-t[i],k=(at-t[i])/h,q=k*k,c=q*k;return (2*c-3*q+1)*v[i]+(c-2*q+k)*h*m[i]+(3*q-2*c)*v[i+1]+(c-q)*h*m[i+1];
}

// ---- a body turned on its own place ----
// The game turns whoever walks or casts at once; what is seen comes after it as a weight on a spring does (critically damped), never faster than `most`.
export function createTurning({pull=11,most=6.5}={}){
 let seen=NaN,speed=0;
 return {
  get speed(){return speed;},get seen(){return seen;},
  set(yaw){seen=yaw;speed=0;},forget(){seen=NaN;speed=0;},
  // Returns how far the shown body stands from the game's own way (radians).
  step(want,dt,from=want){
   if(!Number.isFinite(seen)){seen=want;speed=0;}
   else if(dt>0){
    // Small steps: the same way at 20 and at 120 pictures a second.
    let left=Math.min(dt,.25);while(left>1e-6){const h=Math.min(left,1/120),off=wrap(want-seen);speed+=(off*pull*pull-2*pull*speed)*h;speed=clamp(speed,-most,most);seen=wrap(seen+speed*h);left-=h;}
   }
   // There: nothing moves any more (what is worked out from her place stays as it is).
   if(Math.abs(wrap(want-seen))<8e-4&&Math.abs(speed)<8e-3){seen=want;speed=0;}
   return wrap(seen-from);
  },
 };
}

// ---- the Fallen Saint ----
// One motion for each spell, so that a player learns them: both palms thrust and held (the ray); a hand flung over her front (poison); down to the ground and up
// over her head (the pillars rise); one palm thrust (the shards); round once and both hands to the ground about her (the healing turned round). The clips the
// brain names only give the length. Until then the same spell came in three motions and one motion served three spells.
// ready, gather: where the breath is drawn (slow), coil: the last of it, strike: the moment the light goes, on: the reach after it, rest: held until, out: back.
export const SAINT_ACTS=Object.freeze({
 ray:Object.freeze({clip:'mage_soell_cast_3',ready:.28,gather:.60,coil:.82,strike:1.02,on:1.14,rest:2.2,out:2.86}),
 poison:Object.freeze({clip:'mage_soell_cast_4',ready:.02,gather:.24,coil:.40,strike:.62,on:.86,rest:1.02,out:1.58}),
 pillars:Object.freeze({clip:'mage_soell_cast_6',ready:.06,gather:.40,coil:.68,strike:.97,on:1.10,rest:1.24,out:1.78}),
 shards:Object.freeze({clip:'mage_soell_cast_7',ready:.14,gather:.48,coil:.62,strike:.86,on:.97,rest:1.42,out:1.92}),
 drain:Object.freeze({clip:'mage_soell_cast_2',ready:.10,gather:.66,coil:1.08,strike:1.31,on:1.40,rest:1.54,out:2.02}),
});
// Seconds before the light at which the last of the breath is drawn, after it at which the reach ends, and before the end at which she lets go of it.
const COIL=.19,REACH=.13,LET=.42,GATHER=.52;
const acts=new Map();
export function saintBeat(magic,release,length,rate=SAINT_CAST_RATE){
 const act=SAINT_ACTS[magic];if(!act)return null;const key=magic+'|'+release+'|'+length;let made=acts.get(key);if(made)return made;
 const s=rate,coil=release-COIL*s,on=release+REACH*s,rest=Math.max(on+.05,length-LET*s);
 made=Object.freeze({clip:act.clip,at:beat([[0,act.ready],[coil*GATHER,act.gather],[coil,act.coil],[release,act.strike],[on,act.on],[rest,act.rest],[length,act.out]])});
 if(acts.size>64)acts.clear();acts.set(key,made);return made;
}
// Metres a second her walk covers at its own speed (she stands 1.7 m; the heel on the ground against the hips).
export const SAINT_WALK=1.52;
const BACK=1.66,ASIDE=1.25,SPINE=[['mixamorig:Spine',.45],['mixamorig:Spine1',.40],['mixamorig:Spine2',.35]];

export function createSaintActing(foe,{spellImpact}){
 const turning=createTurning({pull:11,most:6.5}),nodes=foe.nodes,spine=SPINE.map(([name,share])=>({node:nodes[name],share})).filter(row=>row.node),head=nodes['mixamorig:Head'],arms=[nodes['mixamorig:LeftArm'],nodes['mixamorig:RightArm']],Q=new Quaternion();
 let gait=0,serial=null,back=false,plan=null,free=1,round=0,was='idle',hp=foe.brain?.hp??0,bend=0,bendSpeed=0,clock=0;const mark={x:0,y:0,z:0};
 const self={
  state:null,time:0,offset:0,
  get backing(){return back;},get free(){return free;},get bend(){return bend;},
  reset(){turning.forget();serial=null;back=false;plan=null;round=0;bend=bendSpeed=0;free=1;hp=foe.brain?.hp??0;self.state=null;self.offset=0;foe.carrier?.rotation?.set(0,0,0);},
  // The clip to be shown for this frame of the brain; options: what the animator is told (animation.js transition), rewritten here.
  show(options){
   const brain=foe.brain,dt=foe.dt>0?foe.dt:0,mode=brain.mode,actor=foe.actor;let state=brain.state,time=options.clipTime;
   if(serial!==brain.serial){
    serial=brain.serial;back=false;plan=null;
    // She falls as she is seen to stand.
    if((mode==='down'||mode==='dead')&&Number.isFinite(turning.seen)&&!foe.knockTurn)actor.rotation.y=turning.seen;
    if(mode==='attack')plan=saintBeat(brain.spell?.magic,spellImpact(brain.spell,brain.effectiveCastDuration),brain.effectiveCastDuration);
    // A step back or aside from whom she fights: she goes backwards and keeps her face to them.
    else if(mode==='move'&&brain.repositioning&&foe.player){const p=foe.player.position,to=Math.atan2(p.x-actor.position.x,p.z-actor.position.z);back=Math.abs(wrap(actor.rotation.y-to))>BACK;}
   }
   self.offset=turning.step(actor.rotation.y+(back?Math.PI:0),dt,actor.rotation.y);foe.carrier.rotation.y=self.offset;
   options.blendDuration=mode==='down'||mode==='dead'?.12:mode==='move'?was==='attack'?.30:.20:mode==='attack'?.22:.24;
   // Turned on the spot she takes steps.
   round=mode==='idle'&&Math.abs(turning.speed)>.9?.22:Math.max(0,round-dt);
   if(plan&&mode==='attack'){state=plan.clip;time=along(plan.at,time);}
   else if(mode==='move'||round>0){
    const pace=mode==='move'?brain.state==='Running'?2.1:1.1:.62,length=foe.animator.durations.Walking;state='Walking';
    gait+=dt*pace/SAINT_WALK*(back?-1:1);gait%=length;if(gait<0)gait+=length;time=gait;options.loop=true;
   }
   if(mode!==was)was=mode;
   options.clipTime=time;self.state=state;self.time=time;
   return state;
  },
  // Where the hips stand over her place: as the clip has them, so that a planted foot stays (0: pinned over it, as told moments want it).
  hips(){const held=!!foe.storyHold||foe.brain.hp<=0;if(foe.storyHold&&self.offset){self.offset=0;turning.forget();foe.carrier.rotation.y=0;}free+=((held?0:1)-free)*(held&&foe.storyHold?1:Math.min(1,(foe.dt>0?foe.dt:0)*6));return free;},
  // A blow is seen on her: chest and neck give way and come back; while she is stunned she stays bent.
  give(dt){
   const brain=foe.brain;if(!(dt>0)||foe.storyHold){hp=brain.hp;return;}
   if(brain.hp<hp&&brain.hp>0&&brain.mode!=='down')bendSpeed-=brain.mode==='attack'&&!brain.stagger?1.8:4.6;hp=brain.hp;clock+=dt;
   const to=brain.stagger>.12?.40+.03*Math.sin(clock*7):0;let left=Math.min(dt,.1);
   while(left>1e-6){const h=Math.min(left,1/120);bendSpeed+=((to-bend)*190-21*bendSpeed)*h;bend+=bendSpeed*h;left-=h;}
   if(Math.abs(bend)<2e-3&&Math.abs(bendSpeed)<2e-2)return;
   for(const {node,share} of spine){Quaternion.RotationAxisToRef(Vector3.RightReadOnly,bend*share,Q);node.rotationQuaternion.multiplyToRef(Q,node.rotationQuaternion);node.markAsDirty();}
  },
  // Whom she looks at, as a point her neck can turn to from the chest she has right now; null: nobody.
  gaze(){
   const brain=foe.brain,player=foe.player;if(!foe.engaged||foe.storyHold||!player||brain.hp<=0||brain.mode==='down'||brain.mode==='recover'||brain.stagger>.25||!head)return null;
   return neckTo(mark,head,arms,player.position.x,(player.position.y??0)+1.45,player.position.z,foe.actor.rotation.y+self.offset);
  },
 };
 return self;
}
// A point as far as the one meant, no farther aside of the chest than a neck turns. body: the way the body faces; null when it lies behind her.
export function neckTo(out,head,arms,x,y,z,body,most=.96){
 const at=head.absolutePosition,dx=x-at.x,dz=z-at.z,far=Math.hypot(dx,dz);if(far<.3)return null;
 const to=Math.atan2(dx,dz);if(Math.abs(wrap(to-body))>ASIDE+.55)return null;
 let yaw=to;const l=arms[0]?.absolutePosition,r=arms[1]?.absolutePosition;
 if(l&&r){const cx=r.z-l.z,cz=l.x-r.x;if(Math.hypot(cx,cz)>.05){const chest=Math.atan2(cx,cz),off=wrap(to-chest);if(Math.abs(off)>most)yaw=chest+Math.sign(off)*most;}}
 out.x=at.x+Math.sin(yaw)*far;out.y=y;out.z=at.z+Math.cos(yaw)*far;return out;
}

// ---- the witch of lament ----
// Her great hand is up while the warning runs and comes down as the spell is loosed; between two rays it draws back and thrusts anew; before a charge she rears on her
// hind limbs with that hand over her head, and lets it fall as she goes. Seconds of the clip (elena-spec.js: 1.4 of them a second).
const WITCH_BEATS=Object.freeze({
 cast:beat([[0,0],[.95,.72],[1.40,.95],[1.65,1.20],[1.9,1.32],[2.35,2.1],[3,3]]),
 cast_alternate:beat([[0,0],[.55,.46],[1.0,.72],[1.40,1.02],[1.65,1.40],[1.9,1.66],[2.35,2.14],[3,3]]),
 cast_slam:beat([[0,0],[.7,.72],[1.2,1.02],[1.42,1.28],[1.65,1.65],[1.95,1.95],[3,3]]),
 shot:beat([[0,1.20],[.20,1.035],[.62,1.01],[1,1.20]]),
 rear:beat([[0,0],[.46,.50],[.70,.66],[.90,1.10]]),
});
// Faster than this her limbs turn 40 degrees between two pictures and are seen as a flicker.
const GAIT_MOST=6.42;
export const WITCH_BEAT=name=>WITCH_BEATS[name];
export function createWitchActing(foe){
 foe.animator.easeCast=true;
 const turning=createTurning({pull:7.5,most:3.4}),options={clipTime:0,castVariant:'cast',actionId:null,staggerRemaining:0};
 let serial=null,back=false,from=0,push=0,pushSpeed=0,lean=0;
 const spring=(to,dt)=>{let left=Math.min(dt,.1);while(left>1e-6){const h=Math.min(left,1/120);pushSpeed+=((to-push)*70-15*pushSpeed)*h;push+=pushSpeed*h;left-=h;}if(!to&&Math.abs(push)<1e-3&&Math.abs(pushSpeed)<1e-2)push=pushSpeed=0;};
 const self={
  offset:0,state:null,time:0,get backing(){return back;},get push(){return push;},
  reset(){turning.forget();serial=null;back=false;push=pushSpeed=lean=0;self.offset=0;foe.carrier?.rotation?.set(0,0,0);if(foe.animator)foe.animator.turning=false;},
  // Turned on her own place toward `want`; for whoever leads her without the brain (party/elena-turn-play.js) too.
  turn(dt,want=foe.actor.rotation.y){self.offset=turning.step(want,dt,foe.actor.rotation.y);foe.carrier.rotation.y=self.offset;foe.animator.turning=Math.abs(turning.speed)>.45;return turning.speed;},
  // The game has turned her once more after show() (each of the eight rays is aimed anew): what is seen stays where it was.
  keep(){if(Number.isFinite(turning.seen)){self.offset=wrap(turning.seen-foe.actor.rotation.y);foe.carrier.rotation.y=self.offset;}},
  show(given){
   const brain=foe.brain,dt=foe.dt>0?foe.dt:0,actor=foe.actor,mode=brain.mode,animator=foe.animator;let state=brain.state,time=brain.time,variant=given.castVariant;
   if(serial!==brain.serial){serial=brain.serial;back=false;from=0;
    if(mode==='move'&&brain.repositioning&&brain.moveKind!=='charge'&&foe.player){const p=foe.player.position,to=Math.atan2(p.x-actor.position.x,p.z-actor.position.z);back=Math.abs(wrap(actor.rotation.y-to))>BACK;}}
   const speed=self.turn(dt,actor.rotation.y+(back?Math.PI:0)),charging=mode==='move'&&brain.repositioning&&brain.moveKind==='charge'&&!!foe.chargeOrigin,rearing=charging&&brain.time<MOURNING_MOVEMENT.chargeWarning;
   if(mode==='attack'){
    const shots=brain.spell?.shots??1,every=DEATH_RAY_INTERVAL*MOURNING_CAST_RATE*(brain.castSpeed??1),first=1.65,last=first+(shots-1)*every;
    time=shots>1&&time>first&&time<=last+.05?along(WITCH_BEATS.shot,((time-first)/every)%1):along(WITCH_BEATS[variant]??WITCH_BEATS.cast,Math.min(time,shots>1?1.9:3));
   }else if(rearing){
    // Not before the hand of the last cast has let go.
    if(animator.castReleaseWeight>0&&animator.current!=='cast')from=brain.time;
    else if(brain.time>0){state='cast';variant='cast_alternate';time=along(WITCH_BEATS.rear,MOURNING_MOVEMENT.chargeWarning*(brain.time-from)/(MOURNING_MOVEMENT.chargeWarning-from));}
   }
   else if(mode==='move'){const pace=Math.min(GAIT_MOST,Math.abs(animator.gaitRate));animator.gaitRate=back?-pace:pace;}
   else if(animator.turning)animator.gaitRate=1.5*(speed<0?-1:1);
   if(mode==='attack'&&animator.turning)animator.gaitRate=2;
   spring(rearing?-.85*smooth(brain.time/.55):charging?.30:0,dt);lean+=((rearing?-.17:charging?.05:0)-lean)*Math.min(1,dt*(rearing?5:9));if(!charging&&Math.abs(lean)<5e-4)lean=0;
   // Where alignPose() will put her: her joints are worked out once a picture (mourning-elena-animation.js ensurePoseCurrent).
   const at=foe.config.centerOffset;foe.carrier.position.set(at?.[0]??0,at?.[1]??0,at?.[2]??0);self.place(foe.carrier);
   given.clipTime=time;given.castVariant=variant;self.state=state;self.time=time;return state;
  },
  // Over her own place: drawn back before a charge, thrown forward in it (metres).
  // The witch as somebody's own body (party/elena-turn-play.js), who says how fast she goes: her steps keep to the ground.
  tread(pace,seconds){const least=Math.abs(turning.speed)>.45?1.4:.7;foe.animator.gaitRate=clamp(pace/seconds,least,GAIT_MOST);},
  place(carrier){if(foe.storyHold&&!foe.played){if(self.offset||push||lean){turning.forget();push=pushSpeed=lean=self.offset=0;carrier.rotation.set(0,0,0);foe.animator.turning=false;}return;}
   const away=push/(foe.actor.scaling?.x||1);carrier.position.x+=Math.sin(self.offset)*away;carrier.position.z+=Math.cos(self.offset)*away;carrier.rotation.x=lean;
   // On her hind limbs when she rears, on the front ones when she throws herself forward: the others leave the ground, none goes into it.
   carrier.position.y+=Math.abs(lean)*(lean<0?2.7:2.4)/(foe.actor.scaling?.y||1);},
  options,
 };
 return self;
}

// ---- the apprentice ----
// Taps go on from one another: up from below with the right hand, out across her front, both palms; then from the first again, as the figures of the circle do
// (party-circle.js). [clock of the cast, seconds of the clip]; the clocks are party.js CAST's own (from, at, end).
export const THROWS=Object.freeze({
 quick:Object.freeze([
  Object.freeze({clip:'mage_soell_cast_6',at:beat([[.60,.72],[.72,.755],[.90,.93],[1.04,1.10],[1.42,1.33]])}),
  Object.freeze({clip:'mage_soell_cast_6',at:beat([[.60,1.27],[.74,1.31],[.90,1.46],[1.06,1.60],[1.42,1.76]])}),
  Object.freeze({clip:'mage_soell_cast_3',at:beat([[.60,.80],[.71,.835],[.90,.985],[1.06,1.08],[1.42,1.45]])}),
 ]),
 // Both hands close about the light that gathers between them, and breathe with it.
 charge:Object.freeze([Object.freeze({clip:'mage_soell_cast_3',at:beat([[.40,.56],[.66,.76],[.90,.845],[1.15,.875]],{by:.016,rate:.62})})]),
 lance:Object.freeze([Object.freeze({clip:'mage_soell_cast_3',at:beat([[.72,.875],[.83,.81],[1.03,1.0],[1.20,1.09],[1.62,1.6]])})]),
 heal:Object.freeze([Object.freeze({clip:'mage_soell_cast',at:beat([[.34,.30],[.52,.43],[.75,.71],[.95,.84],[1.30,1.12]])})]),
 // For somebody else (the light leaves her hands for the wound, party.js sendLight): both hands held out to them, softly.
 tend:Object.freeze([Object.freeze({clip:'mage_soell_cast_3',at:beat([[.34,.66],[.54,.82],[.75,.975],[.95,1.04],[1.30,1.4]])})]),
 bless:Object.freeze([Object.freeze({clip:'mage_soell_cast',at:beat([[.20,.14],[.50,.40],[.80,.72],[1.05,.88],[1.45,1.12]])})]),
});
// What she does of her own where she had the warrior's motion: a roll turned her skirt over her head, and thrown down she lay with it open to whoever stood before
// her. She darts away low and quick on her own feet, as far and as long as the roll; and she falls to her knees, bows over them, and gets up from there: from rise on she stands up over rising seconds, her feet on the ground. Seconds of the
// controller's state (warrior-v2.js), seconds of the clip.
export const HER_FALL=Object.freeze({clip:'Pull_Radish',knockdown:beat([[0,.42],[.40,.70],[.80,1.30],[1.70,1.75],[2.3,2.25]]),getUp:beat([[0,2.40],[.40,3.25],[.98,3.75]]),rise:.40,rising:.66,dart:.30});
export const throwOf=(kind,chain=0)=>{const list=THROWS[kind];return list?.[chain%list.length]??null;};
// Metres a second Elena's own steps cover at the clip's speed (she stands 1.60 m).
export const ELENA_PACE=Object.freeze({walk:1.43,run:5.2,back:1.43});
