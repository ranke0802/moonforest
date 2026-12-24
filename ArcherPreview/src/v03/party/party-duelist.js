// The swordsman who fights at the player's side (0.4, chapter 2; user 2026-12-22: "적어도 도플갱어 고급 수준은 되어야 함").
// The same guards, cuts and footwork as the duel's doppelganger, through the very same lever controller
// (longsword-review/lever-controller.js): nothing here is a recording. This file is his head: whom to go for, how to
// close the distance, which cut follows from where the blade is, when to give ground. No scene, no DOM; party-fencer.js
// puts the controller's state on his body and party.js lands the blows.
//
// - He goes for what the player attacks (assist), at once and from far; then for whoever threatens the player.
// - From four metres he comes in with the long falling cut from Vom Tag; near, three to five cuts flow into each other,
//   each from the guard the last one ended in; among several foes he turns through them (the Zwerch).
// - A blow aimed his way he steps off the line and answers; between chains he circles in guard, never standing still.
import {createLeverController} from '../../longsword-review/lever-controller.js';
import {classifyTransition} from '../../longsword-review/meisterhau-data.js';

export const DUEL=Object.freeze({
 near:3.35,leap:Object.freeze([2.7,5.2]),stand:1.28,step:2.9,back:1.9,side:1.75,
 chain:Object.freeze([3,5]),link:.085,rest:Object.freeze([.34,.72]),guardHold:.13,
 void:Object.freeze({chance:.62,seconds:.27,distance:1.35,reach:2.7}),
 reach:1.72,arc:1.0,sweep:2.35,
 // What a cut is worth beside the plain one, by the controller's own power tier.
 power:Object.freeze({1:.86,2:1,3:1.3}),
});
// Where the blade may go from each guard: strikes that keep it moving. The first of a list is the favoured one.
export const FLOW=Object.freeze({
 zwerch_hub:[],
 vom_tag:['alber','pflug_left','pflug_right'],
 alber:['vom_tag','ochs_right','ochs_left','zwerch_left'],
 pflug_left:['ochs_right','pflug_right','zwerch_right','vom_tag'],
 pflug_right:['thrust','ochs_left','pflug_left','zwerch_left'],
 ochs_left:['pflug_right','alber','pflug_left','zwerch_right'],
 ochs_right:['pflug_left','alber','pflug_right','zwerch_left'],
 zwerch_left:['pflug_right','zwerch_right','ochs_right','alber'],
 zwerch_right:['pflug_left','zwerch_left','ochs_left','vom_tag'],
});
const WAITING=['ochs_right','ochs_left','pflug_right','pflug_left','vom_tag'];
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const foeBody=foe=>Math.max(.3,foe?.bodyRadius??foe?.config?.radius??foe?.radius??.45);

export function createDuelist({random=Math.random}={}){
 const ctrl=createLeverController({}),between=([a,b])=>a+random()*(b-a),pick=list=>list[Math.floor(random()*list.length)%list.length];
 const walk={blend:0,phase:0,mode:'walk_fb',stride:.34,localFwd:0,localRight:0},out={dx:0,dz:0,yaw:null,struck:false};
 let left=0,linkWait=0,rest=.12,side=random()<.5?-1:1,sideFor=.8,dodge=0,dodgeX=0,dodgeZ=0,answer=false,feared=null,lastTo=null,engaged=false,leaping=false,idle=0,tempo=1;
 const strikes=(from,to)=>to==='thrust'||classifyTransition(from,to,{}).isStrike;
 const cutting=()=>{const s=ctrl.state;return s.mode==='lever_move'&&!!s.transition?.isStrike;};
 function guard(id){if(ctrl.state.currentGuard===id&&ctrl.state.active)return;ctrl.triggerGuard(id,{keepHolding:true});}
 function cut(to){ctrl.clearStrikeCooldown?.();lastTo=to;if(to==='thrust'){ctrl.triggerThrust({});return;}ctrl.triggerGuard(to,{keepHolding:true});}
 // The next cut from here: natural, not the one just made back and forth, a sweep when several stand close.
 function next(crowd){
  const from=ctrl.state.currentGuard,list=FLOW[from]??[];if(!list.length)return null;
  if(crowd>1&&(from==='zwerch_left'||from==='zwerch_right')&&random()<.8)return from==='zwerch_left'?'zwerch_right':'zwerch_left';
  const open=list.filter(to=>strikes(from,to)&&to!==lastTo);const from2=open.length?open:list.filter(to=>strikes(from,to));if(!from2.length)return null;
  return random()<.46?from2[0]:pick(from2);
 }
 return {
  ctrl,walk,get state(){return ctrl.state;},get cutting(){return cutting();},get engaged(){return engaged;},get leaping(){return leaping;},
  // Her pauses beside the plain ones (1).
  get tempo(){return tempo;},set tempo(v){tempo=v>0?v:1;},
  // The sword goes to meet a light: a guard, if it is not on its way to something else.
  parry(){if(!cutting())guard(pick(['ochs_right','ochs_left','pflug_right','pflug_left']));},
  reset(){ctrl.reset();left=0;linkWait=0;rest=.12;dodge=0;answer=false;feared=null;lastTo=null;engaged=false;leaping=false;walk.blend=0;},
  // Now, whatever pause she was in: the falling cut from afar, or the next cut of a chain (at somebody coming out of a roll).
  spring(d){if(cutting())return false;rest=0;engaged=true;left=Math.max(left,2);if(d>=DUEL.leap[0]){guard('vom_tag');leaping=true;linkWait=.06;}else linkWait=0;return true;},
  // The blade is lowered once nobody is left (the body fades to its own stance).
  leave(){if(!engaged)return;engaged=false;leaping=false;left=0;ctrl.releaseToIdle();},
  // The far foe is close enough for the falling cut from the shoulder.
  canLeap(d){return !cutting()&&d>=DUEL.leap[0]&&d<=DUEL.leap[1];},
  // self {x,z,yaw}; foe: whom he fights; d: distance between centres; crowd: how many stand within a sweep.
  // Returns this frame's step (dx,dz) and the way he faces; the caller keeps him out of walls.
  update(dt,{self,foe,d,crowd=1,threat=null,calm=false}){
   const h=Math.min(.05,dt),p=foe.actor.position,toward=Math.atan2(p.x-self.x,p.z-self.z),body=foeBody(foe),want=DUEL.stand+body*.72;
   out.dx=out.dz=0;out.yaw=toward;
   if(!engaged){engaged=true;left=Math.round(between(DUEL.chain));rest=0;linkWait=0;
    // Into the fight: the shoulder guard on the run, then the long cut; close by, whatever guard is at hand.
    if(d>DUEL.leap[0]){guard('vom_tag');linkWait=.1;leaping=true;}else{guard(pick(['ochs_right','ochs_left','zwerch_left']));linkWait=.06;leaping=false;}
   }
   const s=ctrl.state,moving=cutting();let fwd=0,right=0;
   // A guard asked for in the very moment the blade was let down is lost with it: she stood there with a lowered sword for the whole bout
   // (Rika, 2026-12-24). It is asked for again.
   if(s.mode==='idle'){if((idle+=h)>.2){idle=0;ctrl.reset();ctrl.triggerGuard('vom_tag',{keepHolding:true});leaping=d>DUEL.leap[0];linkWait=.1;}}else idle=0;
   // A blow coming his way: off the line, and the answer straight after.
   if(threat&&threat!==feared&&!moving&&dodge<=0){feared=threat;if(random()<DUEL.void.chance){
    side=random()<.5?-1:1;dodge=DUEL.void.seconds;dodgeX=Math.cos(toward)*side*.92-Math.sin(toward)*.38;dodgeZ=-Math.sin(toward)*side*.92-Math.cos(toward)*.38;
    guard(side>0?'ochs_right':'ochs_left');answer=true;rest=0;linkWait=DUEL.void.seconds+.03;left=Math.max(left,2);}}
   if(!threat)feared=null;
   // Out of breath: nothing but the guard, and round the foe.
   if(calm&&!moving){rest=Math.max(rest,.12);left=0;leaping=false;}
   if(dodge>0){dodge-=h;const v=DUEL.void.distance/DUEL.void.seconds;out.dx+=dodgeX*v*h;out.dz+=dodgeZ*v*h;}
   else if(!moving){
    if(rest>0){
     // Between chains: around the foe in guard, a little farther out, eyes on it.
     rest-=h;sideFor-=h;if(sideFor<=0){sideFor=.7+random()*.8;side=-side;}
     right=side*DUEL.side;fwd=d<want+.35?-DUEL.back*.6:d>want+1.05?DUEL.step*.7:0;
     if(rest<=0){left=Math.round(between(DUEL.chain));const from=ctrl.state.currentGuard;if(!(FLOW[from]??[]).length)guard('ochs_right');linkWait=DUEL.guardHold;}
    }else if(d>want+.5&&!leaping){fwd=DUEL.step+Math.min(1.7,(d-want)*.9);}
    else if(d<want-.42)fwd=-DUEL.back;
    if((linkWait-=h)<=0&&rest<=0&&s.mode==='lever_hold'){
     const reachable=leaping?d<=DUEL.leap[1]:d<=want+.85;
     if(reachable){
      const to=leaping?'alber':answer?(FLOW[s.currentGuard].find(id=>strikes(s.currentGuard,id))??null):next(crowd);leaping=false;answer=false;
      if(to){cut(to);left--;linkWait=DUEL.link*tempo;}
      else{guard(pick(['ochs_right','ochs_left']));linkWait=DUEL.guardHold;}
      if(left<=0){rest=between(DUEL.rest)*tempo;left=0;}
     }else if(leaping&&d>DUEL.leap[1])fwd=DUEL.step*1.9;
    }
   }
   const state=ctrl.step(h,{});
   // The controller's own step: into the foe, never through it.
   let ahead=state.stepDeltaFwd,across=state.stepDeltaRight;if(ahead>0)ahead=Math.min(ahead,Math.max(0,d-want*.94));
   const sin=Math.sin(self.yaw),cos=Math.cos(self.yaw);out.dx+=sin*(ahead+fwd*h)+cos*(across+right*h);out.dz+=cos*(ahead+fwd*h)-sin*(across+right*h);
   const pace=Math.hypot(fwd,right),aside=Math.abs(right)>Math.abs(fwd),go=!moving&&dodge<=0&&pace>.12;
   walk.blend+=((go?1:0)-walk.blend)*(1-Math.exp(-12*h));walk.mode=aside?'strafe':'walk_fb';walk.stride=aside?.22:.34;
   walk.localFwd=aside?0:Math.sign(fwd);walk.localRight=aside?Math.sign(right):0;if(walk.blend>.01)walk.phase=(walk.phase+pace*h/(4*walk.stride))%1;
   if(rest>0&&!moving&&state.mode==='lever_hold'&&state.holdClock>.5&&random()<h*1.1)guard(pick(WAITING.filter(id=>id!==state.currentGuard&&!strikes(state.currentGuard,id))) ??state.currentGuard);
   return out;
  },
  // Whom the blade meets now: every foe in its arc once per cut. hit(foe,{power,heavy,sweep}).
  blows(foes,self,struck,hit){
   const s=ctrl.state;if(!s.activeCut||!foes)return 0;if(struck.id!==s.strikeId){struck.id=s.strikeId;struck.set.clear();}
   const tr=s.transition,sweep=tr.arcStyle==='spin_cleave',tier=tr.powerTier??1,reach=(sweep?DUEL.sweep:DUEL.reach)+(tr.arcStyle==='thrust'?.35:tr.arcStyle==='circle_feint'?.3:0);let n=0;
   for(const foe of foes){
    if(!foe?.active||!(foe.brain?.hp>0)||foe.renderVisible===false||struck.set.has(foe))continue;
    const p=foe.actor.position,d=flat(self,p);if(d>reach+foeBody(foe))continue;
    if(!sweep&&Math.abs(wrap(Math.atan2(p.x-self.x,p.z-self.z)-self.yaw))>DUEL.arc)continue;
    struck.set.add(foe);n++;hit(foe,{power:(DUEL.power[tier]??1)*(tr.arcStyle==='circle_feint'?1.15:1),heavy:tier>=3,sweep});
   }
   return n;
  },
 };
}
