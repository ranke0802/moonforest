// Found on the phone's screen of the live game, 2026-12-28: beside the overturned wagon the wolf of the first fight stood still through the
// whole lesson of the parry. The way straight to her was blocked, so it never bit, and nothing ended the lesson but its forty seconds.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createCoachDrillController} from '../src/v03/story-coach-drill.js';
import {COMBAT_HINTS} from '../src/v03/data/chapter1.js';

const RADIUS=.65;
function fight({wolf,blocks,her={x:0,y:0,z:0}}){
 const at=COMBAT_HINTS.findIndex(row=>row.id==='parry'),controller={state:'idle',attackIndex:0,action:null},bites=[];
 const free=(p,r=RADIUS)=>blocks.every(b=>Math.max(Math.abs(p.x-b.x)-b.w/2,0)**2+Math.max(Math.abs(p.z-b.z)-b.d/2,0)**2>=r*r);
 const foe={active:true,radius:RADIUS,brain:{hp:60,maxHp:60,configureAttacks(){}},actor:{position:{x:wolf.x,y:0,z:wolf.z},rotation:{y:0}},hitPlayer(damage){bites.push(damage);},onDamage(){},triggerFlash(){}};
 assert.equal(free(foe.actor.position),true,'the wolf starts on open ground');
 const coachState={index:at,moved:0,lastX:null,lastZ:null,alpha:0,shown:0,held:0,nudge:0,nudgeFrom:null,evaded:false,blocked:false},log={quest:()=>({id:'M00'}),step:()=>({id:'fight'})};
 const sword={state:{strikeId:1,active:false},answer:null,evaluateIncomingHit(){return this.answer;}};
 const drill=createCoachDrillController({api:{world:{mapId:'great-plains',camera:{alpha:0},navigation:{free},v03Longsword:sword},battle:{encounters:[foe],combat:{hp:100,maxHp:100}},getPlayer:()=>({position:her}),getController:()=>controller,playSound(){}},doc:{documentElement:{dataset:{}}},hud:{setHint(){},setRing(){}},getLog:()=>log,scene:{active:false,wolfGait:'stand',wolfRate:1},tips:{showing:null},coachState,hintSeconds:40,touch:true,getStarted:()=>true,getContent:()=>({COMBAT_HINTS}),heightAt:()=>0,wolfRunSpeed:()=>5.5,wolfGait(){},holdWolf(f){f.storyHold=()=>{};},releaseWolf(f){f.storyHold=null;},feedWolf(){},t:k=>k,reduced:()=>true});
 let inside=0;const run=s=>{for(let i=0;i<Math.round(s*60);i++){drill.coach(1/60);if(!free(foe.actor.position,RADIUS-1e-6))inside++;}};
 return {run,foe,bites,sword,coachState,get inside(){return inside;},get lesson(){return COMBAT_HINTS[coachState.index]?.id??'done';}};
}
const PLACES={
 'the shaft of the wagon, an arm\'s length off':{wolf:{x:0,z:1.85},blocks:[{x:0,z:.86,w:.5,d:.6}]},
 'the horse on the ground between them':{wolf:{x:.2,z:3.1},blocks:[{x:0,z:1.55,w:2.1,d:.8}]},
 'the length of the wagon':{wolf:{x:-.4,z:4.6},blocks:[{x:0,z:2.5,w:4.4,d:1.7}]},
 'a corner of wagon and horse':{wolf:{x:.6,z:3.4},blocks:[{x:0,z:1.7,w:2.6,d:.7},{x:1.9,z:2.4,w:1,d:2.2}]},
 'open ground':{wolf:{x:3,z:3},blocks:[]},
};
test('whatever stands between them, the wolf comes to bite, and goes through nothing on its way',()=>{
 for(const [place,setting] of Object.entries(PLACES)){
  const f=fight(setting);f.run(9);assert.ok(f.bites.length>=1,`${place}: no bite in nine seconds, ${Math.hypot(f.foe.actor.position.x,f.foe.actor.position.z).toFixed(2)} m off`);
  assert.equal(f.inside,0,`${place}: inside something for ${f.inside} frames`);assert.equal(f.lesson,'parry');
  f.sword.answer={outcome:'timing_parry'};f.run(6);assert.notEqual(f.lesson,'parry',`${place}: parried, and the lesson stays`);
 }
});
