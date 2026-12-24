import test from 'node:test';
import assert from 'node:assert/strict';
import {ALLY,createAlly} from '../src/v03/party/party-ally.js';
import {DUEL,createDuelist} from '../src/v03/party/party-duelist.js';

// A small seeded dice: the same fight every run.
const dice=seed=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const foe=(x,z,hp=1000)=>({active:true,radius:.45,config:{radius:.45},brain:{hp,mode:'idle'},actor:{position:{x,z},rotation:{y:0}}});
const leader={x:0,z:0,yaw:0,hurt:0};
function fight({seconds=20,foes,alert=true,start=[0,-1.5],assist=null,seed=7,onStep=()=>{}}){
 const random=dice(seed),duelist=createDuelist({random}),ally=createAlly({style:'blade',random,duelist}),struck={id:-1,set:new Set()},hits=[],cuts=new Set();ally.set(...start,0);
 for(let i=0;i<seconds*60;i++){
  if(i===30&&assist)ally.assist(assist);
  const out=ally.update(1/60,{leader,foes,alert});
  if(out.gait==='duel'){duelist.blows(foes,ally.self,struck,(target,blow)=>hits.push({t:i/60,target,...blow}));if(duelist.cutting)cuts.add(duelist.state.strikeId);}
  onStep(i/60,ally,out,duelist);
 }
 return {ally,duelist,hits,cuts};
}
test('he answers the blow the player strikes: from outside the fight, at once and at a run',()=>{
 const far=foe(0,15);let moved=null,met=null;
 const {hits}=fight({foes:[far],alert:false,assist:far,seconds:8,onStep:(t,ally,out)=>{if(moved===null&&out.gait==='run')moved=t;if(met===null&&out.gait==='duel')met=t;}});
 assert.ok(moved!==null&&moved<=.6,'sets off '+(moved-.5)+' s after her blow');assert.ok(met<3.6,'there at '+met);assert.ok(hits.length>=4,'hits '+hits.length);
 // Without her blow a foe nobody fights is left alone.
 assert.equal(fight({foes:[foe(0,6)],alert:false,seconds:3}).hits.length,0);
});
test('he fences like the rival’s advanced level: chains of cuts, most of them landing, never through the foe',()=>{
 const target=foe(0,4);let closest=9;
 const {hits,cuts}=fight({foes:[target],seconds:20,onStep:(t,ally)=>{closest=Math.min(closest,Math.hypot(ally.self.x-target.actor.position.x,ally.self.z-target.actor.position.z));}});
 assert.ok(cuts.size>=20,cuts.size+' cuts in 20 s');assert.ok(hits.length>=cuts.size*.7,`${hits.length} of ${cuts.size} land`);assert.ok(closest>.62,'closest '+closest);
 let run=1,best=1;for(let i=1;i<hits.length;i++){run=hits[i].t-hits[i-1].t<.75?run+1:1;best=Math.max(best,run);}assert.ok(best>=3,'longest chain '+best);
 assert.ok(hits.some(row=>row.heavy)&&hits.some(row=>!row.heavy));
});
test('one cut meets a foe once; a sweep meets several',()=>{
 const ring=[foe(.9,3),foe(-.9,3),foe(0,4.4)],{hits}=fight({foes:ring,seconds:20});
 const seen=new Set();for(const {t,target} of hits){const key=t+':'+ring.indexOf(target);assert.ok(!seen.has(key));seen.add(key);}
 assert.ok(hits.some((row,i)=>hits.some((other,k)=>k!==i&&other.t===row.t&&other.target!==row.target)),'two foes in one cut');
 assert.ok(new Set(hits.map(row=>row.target)).size>=2);
});
test('a blow aimed at him is stepped aside and answered',()=>{
 const target=foe(0,2.2);let side=0,last=null,answered=0;target.actor.rotation.y=Math.PI;
 fight({foes:[target],seconds:16,seed:3,onStep:(t,ally,out,duelist)=>{target.brain.mode=t%2.4>1.9?'attack':'idle';if(last&&target.brain.mode==='attack')side=Math.max(side,Math.hypot(ally.self.x-last.x,ally.self.z-last.z)*60);last={x:ally.self.x,z:ally.self.z};if(duelist.cutting&&t%2.4<.5)answered++;}});
 assert.ok(side>DUEL.void.distance/DUEL.void.seconds*.8,'step '+side.toFixed(1)+' m/s');assert.ok(answered>0);
});
test('a dead target is let go and he comes back to the player',()=>{
 const target=foe(0,9),{ally,duelist}=fight({foes:[target],assist:target,alert:false,seconds:12,onStep:t=>{if(t>6)target.brain.hp=0;}});
 assert.equal(ally.focus,null);assert.equal(duelist.engaged,false);assert.ok(Math.hypot(ally.self.x,ally.self.z)<ALLY.follow.start+.2);
});

// Seen in the game 2026-12-24: the second bout began in the moment the blade was still being let down from the first. The guard asked for then was
// lost, and Rika stood where she had come in, sword lowered, to the end.
test('a second fight right after the first is let go: the blade comes up again, whatever it was doing',()=>{
 const random=dice(3);let stood=0;
 for(let trial=0;trial<40;trial++){
  const one=createDuelist({random}),self={x:0,z:6.4,yaw:Math.PI},him=foe(0,0);
  const go=frames=>{for(let i=0;i<frames;i++){const step=one.update(1/60,{self,foe:him,d:Math.hypot(self.x,self.z)});self.x+=step.dx;self.z+=step.dz;self.yaw=step.yaw;}};
  one.reset();go(200+trial*7);one.leave();one.ctrl.triggerGuard('vom_tag',{keepHolding:true});self.x=0;self.z=6.4;self.yaw=Math.PI;one.reset();go(120);if(Math.hypot(self.x,self.z)>5)stood++;
 }
 assert.equal(stood,0);
});
