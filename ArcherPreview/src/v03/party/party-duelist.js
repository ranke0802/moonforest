// The swordsman who fights at the player's side (0.4, chapter 2; user 2026-12-22: "적어도 도플갱어 고급 수준은 되어야 함").
// Guards, thrusts and footwork are those of the duel's doppelganger, through the very same lever controller (longsword-review/lever-controller.js); his ordinary attack is that of
// whoever fights with a longsword: four cuts from guard to guard (longsword-review/tap-cuts.js, author 2026-12-30: "요아힘 등 검술모드 사용하는 모든 캐릭터 동일하게"). Nothing here is a
// recording. This file is his head: whom to go for, how to close the distance, which cut comes next, when to give ground. No scene, no DOM; party-fencer.js puts it on his body and
// party.js lands the blows. Rika at the cave's heart (party-rival.js) fights with the same head.
//
// - He goes for what the player attacks (assist), at once and from far; then for whoever threatens the player.
// - He comes in at a run, the sword in the right Ochs; near, three to five cuts flow into each other, always in the one order: right Ochs, left Pflug, right Pflug, left Pflug,
//   right Ochs. The next chain goes on where the last one ended. Now and then a thrust out of the right Pflug comes between them.
// - A blow aimed his way he steps off the line and answers; between chains he circles in guard, never standing still.
import {createLeverController} from '../../longsword-review/lever-controller.js';
import {TAP_BEATS,TAP_CUTS,nextTapCut} from '../../longsword-review/tap-cuts.js';
import {canStrike} from '../../foe-seen.js';

export const DUEL=Object.freeze({
 // near: so much before the first cut reaches the foe he is out of his run; lost: the fight is left when the foe is so far; rush: how one who begins it from farther off covers the way;
 // lunge: how far a cut goes with him.
 near:.15,lost:6.3,rush:5.2,lunge:.7,stand:1.28,step:2.9,back:1.9,side:1.75,
 // link: the guard between two cuts of a chain; thrust: how often one comes after the second cut.
 chain:Object.freeze([3,5]),link:.085,rest:Object.freeze([.34,.72]),guardHold:.13,thrust:.35,
 void:Object.freeze({chance:.62,seconds:.27,distance:1.35,reach:2.7}),
 reach:1.72,arc:1.0,
 // What each of the four is worth beside the plain cut of the damage table (strike-power.js allyCut), and which of them break off what the foe is doing (party-blow.js: heavy). Until 2026-12-30
 // he cut half as often again, out of the ring, for .86 to 1.3 each: what he does in a second is the same (tests/v04-party-duelist.test.js).
 power:Object.freeze([1.8,1.38,1.8,1.8]),heavy:Object.freeze([true,false,true,true]),thrustPower:.86,
});
// Guards the sword goes to and fro between without a cut and without an arm turning over: between the chains, and to meet a light.
const WAITING=Object.freeze({pflug_left:['alber'],pflug_right:['alber'],alber:['pflug_left','pflug_right']});
const PARRIES=Object.freeze({ochs_right:['pflug_right'],pflug_right:['ochs_right','alber'],pflug_left:['pflug_right','ochs_left','alber'],ochs_left:['pflug_left'],alber:['pflug_right','pflug_left']});
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const foeBody=foe=>Math.max(.3,foe?.bodyRadius??foe?.config?.radius??foe?.radius??.45);
// Seconds of a cut: when the blade is in the next guard, when its edge has gone through, when it is heard, and when he goes with it.
const CUT=TAP_BEATS.slash.end*TAP_BEATS.slash.seconds,THROUGH=TAP_BEATS.slash.hit[1]*TAP_BEATS.slash.seconds,LOUD=TAP_BEATS.slash.sound*TAP_BEATS.slash.seconds,GOES=TAP_BEATS.slash.step.map(v=>v*TAP_BEATS.slash.seconds);

// low(foe): whether it is something low (a wolf, a goblin): he goes down with the cut.
export function createDuelist({random=Math.random,low=()=>false}={}){
 const ctrl=createLeverController({}),between=([a,b])=>a+random()*(b-a),pick=list=>list[Math.floor(random()*list.length)%list.length];
 const walk={blend:0,phase:0,mode:'walk_fb',stride:.34,aside:0,localFwd:0,localRight:0,feet:true},out={dx:0,dz:0,yaw:null,struck:false};
 // The cut that is on: which one, out of which guard, how much of it is over (0..1 of the whole tap), and how far he still goes with it.
 // hops, goX, goZ: he leaps off the line, and how far still.
 const blow={on:false,id:1e6,cut:null,tap:'slash',from:null,share:0,ahead:0,hops:false,goX:0,goZ:0};
 let at=0,far=0,pushed=0,gone=0,turned=0,aimed=null,last=-1,thrusting=false;
 let left=0,linkWait=0,rest=.12,side=random()<.5?-1:1,sideFor=.8,dodge=0,dodgeX=0,dodgeZ=0,feared=null,engaged=false,arriving=false,idle=0,tempo=1;
 const cutting=()=>{if(blow.on)return true;const s=ctrl.state;return s.mode==='lever_move'&&!!s.transition?.isStrike;};
 const biting=()=>{if(!blow.on)return !!ctrl.state.activeCut;const [a,b]=TAP_BEATS[blow.tap].hit;return blow.share>=a&&blow.share<=b;};
 function guard(id,bare=false){if(ctrl.state.currentGuard===id&&ctrl.state.active)return;ctrl.triggerGuard(id,{keepHolding:true,defensiveOnly:bare});}
 // Among several he stands to them so that one cut takes two: how far from the one he fights he turns to whoever else is in reach.
 function amid(self,foe,foes){
  let near=DUEL.arc*1.9,by=0;if(!foes)return by;const p=foe.actor.position,a=Math.atan2(p.x-self.x,p.z-self.z);
  for(const other of foes){
   if(other===foe||!canStrike(other))continue;const q=other.actor.position;if(flat(self,q)>DUEL.reach+foeBody(other)+far*.5)continue;
   const off=wrap(Math.atan2(q.x-self.x,q.z-self.z)-a);if(Math.abs(off)<near){near=Math.abs(off);by=near>DUEL.arc*.85?off/2:0;}
  }
  return by;
 }
 // The next blow: the cut that follows in the order, or a thrust before it. He is d away and wants to be `want`; pace: he comes at a run.
 function strike(self,foe,foes,d,want,pace){
  const from=ctrl.state.active?ctrl.state.currentGuard:null;ctrl.clearStrikeCooldown?.();arriving=false;aimed=foe;// (null: the sword comes up with the cut)
  if(last===1&&from==='pflug_right'&&!thrusting&&random()<DUEL.thrust){thrusting=true;turned=0;ctrl.triggerThrust({});return;}
  thrusting=false;if(last>=0&&TAP_CUTS[last].to!==from)last=-1;// (he has gone into another guard since: a new chain)
  const cut=nextTapCut(last,from,low(foe));last=cut.index;
  blow.id++;blow.cut=cut;blow.tap=cut.tap;blow.from=from;blow.share=0;blow.on=true;at=gone=0;far=Math.max(0,Math.min(DUEL.lunge,d-want*.94));pushed=Math.max(0,Math.min(pace*GOES[1],far*3));blow.ahead=far;turned=amid(self,foe,foes);
  ctrl.standIn(cut.to);
 }
 // One step of the cut; returns how far he goes with it: at the foe with the first of it, on out of his run if he comes at one.
 function run(h){
  at+=h;blow.share=Math.min(1,at/TAP_BEATS[blow.tap].seconds);
  const u=Math.max(0,Math.min(1,pushed>0?at/GOES[1]:(at-GOES[0])/(GOES[1]-GOES[0]))),s=far*(3-2*u)*u*u+pushed*u*(1-u)*(1-u),ahead=s-gone;gone=s;blow.ahead=Math.max(0,far-s);
  if(at>=CUT){blow.on=false;blow.ahead=0;linkWait=DUEL.link*tempo;}
  return ahead;
 }
 function stop(){blow.on=blow.hops=false;blow.ahead=blow.goX=blow.goZ=dodge=0;last=-1;thrusting=false;aimed=null;}
 return {
  ctrl,walk,blow,get state(){return ctrl.state;},get cutting(){return cutting();},get biting(){return biting();},get engaged(){return engaged;},
  // The number of the blow that is on (another for each), whether it is one of the heavy ones, and whether it is heard already.
  get stroke(){return blow.on?blow.id:ctrl.state.strikeId;},get heavy(){return blow.on&&DUEL.heavy[blow.cut.index];},get loud(){return blow.on?at>=LOUD:cutting();},
  // Her pauses beside the plain ones (1).
  get tempo(){return tempo;},set tempo(v){tempo=v>0?v:1;},
  // The sword goes to meet a light: a guard, if it is not on its way to something else.
  parry(){const to=PARRIES[ctrl.state.currentGuard];if(to&&!cutting()&&ctrl.state.mode==='lever_hold')guard(pick(to),true);},
  reset(){ctrl.reset();stop();left=0;linkWait=0;rest=.12;feared=null;engaged=false;arriving=false;walk.blend=0;},
  // The blade is lowered once nobody is left (the body fades to its own stance).
  leave(){if(!engaged)return;engaged=false;arriving=false;left=0;stop();ctrl.releaseToIdle();},
  // Whoever he fought is gone: the cut he is in goes through to its end all the same. False once it is over.
  finish(dt){if(!engaged||!cutting())return false;const h=Math.min(.05,dt);dodge=blow.goX=blow.goZ=0;blow.hops=false;if(blow.on)run(h);ctrl.step(h,{});walk.blend*=Math.exp(-12*h);walk.feet=!blow.on;return cutting();},
  // Whether he is so near that the fight begins (out of his run, straight into the first cut).
  near(foe,d){return d<=DUEL.stand+foeBody(foe)*.72+DUEL.lunge+DUEL.near;},
  // self {x,z,yaw}; foe: whom he fights; d: distance between centres; foes: everybody who might stand in his cut; pace: how fast he came.
  // Returns this frame's step (dx,dz) and the way he faces; the caller keeps him out of walls.
  update(dt,{self,foe,d,foes=null,threat=null,calm=false,pace:came=0}){
   const h=Math.min(.05,dt),p=foe.actor.position,toward=Math.atan2(p.x-self.x,p.z-self.z),want=DUEL.stand+foeBody(foe)*.72;
   out.dx=out.dz=0;
   if(!engaged){
    engaged=true;left=Math.round(between(DUEL.chain));rest=0;last=-1;arriving=true;
    if(!calm&&this.near(foe,d)){strike(self,foe,foes,d,want,came);left--;}else{guard('ochs_right');linkWait=.06;}
   }
   let ahead=blow.on?run(h):0;if(blow.ahead>0)blow.ahead=Math.min(blow.ahead,Math.max(0,d-want*.94));const moving=cutting(),s=ctrl.state;let fwd=0,right=0;
   // (another one than the cut was meant for: he turns to it when the cut is through)
   out.yaw=!blow.on?toward:foe!==aimed?null:toward+turned;
   // A guard asked for in the very moment the blade was let down is lost with it: she stood there with a lowered sword for the whole bout
   // (Rika, 2026-12-24). It is asked for again.
   if(s.mode==='idle'){if((idle+=h)>.2){idle=0;ctrl.reset();ctrl.triggerGuard('ochs_right',{keepHolding:true});arriving=true;linkWait=.1;}}else idle=0;
   // A blow coming his way: off the line in the guard he is in (what is left of a cut once its edge is through runs out on the way), and the answer straight after.
   if(threat&&threat!==feared&&dodge<=0&&(!moving||blow.on&&at>THROUGH)){feared=threat;if(random()<DUEL.void.chance){
    side=random()<.5?-1:1;dodge=DUEL.void.seconds;blow.hops=true;dodgeX=Math.cos(toward)*side*.92-Math.sin(toward)*.38;dodgeZ=-Math.sin(toward)*side*.92-Math.cos(toward)*.38;
    rest=0;linkWait=0;left=Math.max(left,2);}}
   if(!threat)feared=null;
   // Out of breath: nothing but the guard, and round the foe.
   if(calm&&!moving){rest=Math.max(rest,.12);left=0;arriving=false;}
   if(dodge>0){
    // (quick off the ground, softer where he lands)
    const u=1-dodge/DUEL.void.seconds;dodge=Math.max(0,dodge-h);const w=1-dodge/DUEL.void.seconds,go=k=>k+.5*k*(1-k),by=DUEL.void.distance*(go(w)-go(u)),still=DUEL.void.distance*(1-go(w));
    out.dx+=dodgeX*by;out.dz+=dodgeZ*by;blow.goX=dodgeX*still;blow.goZ=dodgeZ*still;blow.hops=dodge>0;
   }
   else if(!moving){
    if(rest>0){
     // Between chains: around the foe in guard, a little farther out, eyes on it.
     rest-=h;sideFor-=h;if(sideFor<=0){sideFor=.7+random()*.8;side=-side;}
     right=side*DUEL.side;fwd=d<want+.35?-DUEL.back*.6:d>want+1.05?DUEL.step*.7:0;
     // (none of his cuts begins in the left Ochs)
     if(rest<=0){left=Math.round(between(DUEL.chain));if(s.currentGuard==='ochs_left')guard('pflug_left',true);linkWait=DUEL.guardHold;}
    }else if(d>want+.5)fwd=arriving?DUEL.rush:DUEL.step+Math.min(1.7,(d-want)*.9);
    else if(d<want-.42)fwd=-DUEL.back;
    if((linkWait-=h)<=0&&rest<=0&&s.mode==='lever_hold'&&d<=want+DUEL.lunge){
     strike(self,foe,foes,d,want,Math.max(0,fwd));fwd=right=0;
     if(--left<=0){rest=between(DUEL.rest)*tempo;left=0;}
    }
   }
   if(rest>0&&!cutting()&&s.mode==='lever_hold'&&s.holdClock>.5&&WAITING[s.currentGuard]&&random()<h*1.1)guard(pick(WAITING[s.currentGuard]));
   const state=ctrl.step(h,{});
   // His own step in a cut or a thrust: into the foe, never through it.
   ahead+=state.stepDeltaFwd;if(ahead>0)ahead=Math.min(ahead,Math.max(0,d-want*.94));
   const across=state.stepDeltaRight,sin=Math.sin(self.yaw),cos=Math.cos(self.yaw);out.dx+=sin*(ahead+fwd*h)+cos*(across+right*h);out.dz+=cos*(ahead+fwd*h)-sin*(across+right*h);
   const pace=Math.hypot(fwd,right),go=!cutting()&&dodge<=0&&pace>.12;
   // (in a cut each foot is where the cut has it: party-fencer.js)
   walk.feet=!blow.on&&dodge<=0;walk.blend+=((go?1:0)-walk.blend)*(1-Math.exp(-12*h));if(go){// (his steps turn into the way he goes, they do not leap there)
    const k=walk.blend<.03?1:1-Math.exp(-12*h);walk.localFwd+=(fwd/pace-walk.localFwd)*k;walk.localRight+=(right/pace-walk.localRight)*k;walk.aside=walk.localRight*walk.localRight;walk.stride=.34-.12*walk.aside;walk.mode=walk.aside>.5?'strafe':'walk_fb';}
   if(walk.blend>.01)walk.phase=(walk.phase+pace*h/(4*walk.stride))%1;
   return out;
  },
  // Whom the blade meets now: every foe in its arc once per cut. hit(foe,{power,heavy}).
  blows(foes,self,struck,hit){
   if(!foes||!biting())return 0;const cut=blow.on?blow.cut:null,id=cut?blow.id:ctrl.state.strikeId;if(struck.id!==id){struck.id=id;struck.set.clear();}
   const reach=DUEL.reach+(cut?0:.35);let n=0;
   for(const foe of foes){
    if(!canStrike(foe)||struck.set.has(foe))continue;
    const p=foe.actor.position,d=flat(self,p);if(d>reach+foeBody(foe)||Math.abs(wrap(Math.atan2(p.x-self.x,p.z-self.z)-self.yaw))>DUEL.arc)continue;
    struck.set.add(foe);n++;hit(foe,{power:cut?DUEL.power[cut.index]:DUEL.thrustPower,heavy:!!cut&&DUEL.heavy[cut.index]});
   }
   return n;
  },
 };
}
