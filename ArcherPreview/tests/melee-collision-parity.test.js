import test from 'node:test';
import assert from 'node:assert/strict';
import {bladeTouchesCapsule,MeleeContactGate} from '../src/melee-collision.js';
import {WolfV02ContactGate} from '../src/wolf-v02-hurt.js';
import {hitScale,setHitScale} from '../src/hit-scale.js';

// Verbatim copy of the pre-optimization MeleeContactGate (commit e6194165) to verify
// exact parity of hits, window ids, hitStop, burst timing/flags, defense breaks and wolf gates.
class ReferenceMeleeContactGate{
 constructor(){this.previous=null;this.actionId=null;this.hits=new Set();this.pending=[];}
 reset(){this.previous=null;this.actionId=null;this.hits.clear();this.pending=[];}
 collect(sample){
  if(this.actionId!==sample.actionId){this.reset();this.actionId=sample.actionId;}
  const now=sample.elapsed??0,hits=[];let hitStop=0;
  for(const contact of sample.contacts??[sample]){
   if(!this.check({...sample,...contact}))continue;
   const window=contact.window;
   if(window.burst){
    hitStop=Math.max(hitStop,(window.burst.length-1)*window.interval+.015);
    window.burst.forEach((damage,i)=>this.pending.push({at:now+i*window.interval,hit:{...window,damage,heavy:i===window.burst.length-1,burstIndex:i+1}}));
   }else hits.push(window);
  }
  for(const pending of this.pending)if(pending.at<=now+1e-8)hits.push(pending.hit);
  this.pending=this.pending.filter(p=>p.at>now+1e-8);
  return {hits,hitStop};
 }
 check({actionId,window,blade,previous,capsule,radius,capsules,bladeRadius=0,rangeContact=false,areaContact,lateral=null}){
  if(this.actionId!==actionId){this.reset();this.actionId=actionId;}
  if(!window){this.previous=null;return false;}
  const hit=!this.hits.has(window.id)&&(areaContact??(rangeContact||(capsules||[{points:capsule,radius}]).some(c=>bladeTouchesCapsule(previous||this.previous,blade,c.points,c.radius*hitScale.monsterHurt+bladeRadius,lateral))));
  this.previous=blade;
  if(hit)this.hits.add(window.id);
  return hit;
 }
}

test('zero-alloc MeleeContactGate matches reference across single/multi/burst/lateral/range/area/single-capsule sweeps',t=>{
 t.after(()=>setHitScale({}));
 setHitScale({playerStrike:1.15,monsterHurt:1.15,playerHurt:1.15});
 const ref=new ReferenceMeleeContactGate(),gate=new MeleeContactGate(),gateDirect=new MeleeContactGate();
 const capsules=[
  {points:[[0,.2,1],[0,1.0,1]],radius:.24},
  {points:[[0,1.0,1],[0,1.45,1]],radius:.18},
  {points:[[-.18,0,1],[-.18,.6,1]],radius:.12},
 ];
 let seed=20261206;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const windows=[
  {id:'thrust',damage:18,heavy:false},
  {id:'follow-cut',damage:20,heavy:false},
  {id:'jump-cut',damage:12,burst:[12,12,24],interval:.07,heavy:true},
  {id:'shield-push',damage:10,stun:1.5},
 ];
 let totalHits=0,burstHits=0;
 for(let step=0;step<400;step++){
  const actionId=Math.floor(step/10),tSec=(step%10)*.04;
  const x0=(rand()-.5)*1.4,y0=.1+rand()*1.5,z0=.4+rand()*1.2;
  const x1=x0+(rand()-.5)*1.6,y1=y0+(rand()-.5)*.9,z1=z0+(rand()-.5)*1.1;
  const px0=x0+(rand()-.5)*.3,py0=y0+(rand()-.5)*.2,pz0=z0+(rand()-.5)*.3;
  const px1=x1+(rand()-.5)*.3,py1=y1+(rand()-.5)*.2,pz1=z1+(rand()-.5)*.3;
  const blade=[[x0,y0,z0],[x1,y1,z1]],previous=step%4?[[px0,py0,pz0],[px1,py1,pz1]]:null;
  const lateral=step%3===0?{axis:[1,0,0],halfWidth:.3}:null;
  const wA=windows[step%windows.length],wB=windows[(step+1)%windows.length];
  const contacts=step%5===0?[{window:wA,blade,previous,lateral},{window:wB,blade,previous,lateral}]:step%7===0?[]:[{window:wA,blade,previous,lateral}];
  const rangeContact=step%19===0;
  const areaContact=step%23===0?true:step%29===0?false:undefined;
  const sample={actionId,elapsed:tSec,blade,previous:null,bladeRadius:.055,contacts};
  const r0=ref.collect({...sample,capsules,rangeContact,areaContact});
  const r1=gate.collect({...sample,capsules,rangeContact,areaContact});
  const r2=gateDirect.collect(sample,capsules,rangeContact,areaContact);
  assert.deepEqual(r1.hits,r0.hits,`spread step ${step} hits`);
  assert.equal(r1.hitStop,r0.hitStop,`spread step ${step} hitStop`);
  assert.deepEqual(r2.hits,r0.hits,`direct step ${step} hits`);
  assert.equal(r2.hitStop,r0.hitStop,`direct step ${step} hitStop`);
  assert.equal(gateDirect._hits,r2.hits,'reuses gate-owned hits array');
  totalHits+=r0.hits.length;
  for(const h of r0.hits)if(h.burstIndex!=null)burstHits++;
 }
 // Also check single-capsule legacy path (no capsules array, no contacts array)
 for(let step=0;step<40;step++){
  const blade=[[-.5+step*.05,.8,1],[.5+step*.05,.8,1]];
  const req={actionId:900+Math.floor(step/5),elapsed:step*.05,window:{id:'single',damage:15},blade,previous:null,capsule:[[0,0,1],[0,1.6,1]],radius:.3,bladeRadius:.05};
  const r0=ref.collect(req),r1=gate.collect(req);
  assert.deepEqual(r1.hits,r0.hits,`legacy single step ${step}`);
  assert.equal(r1.hitStop,r0.hitStop,`legacy single step ${step} hitStop`);
 }
 assert.ok(totalHits>=25,`exercised real hits (${totalHits})`);
 assert.ok(burstHits>=9,`exercised burst pulses (${burstHits})`);
});

test('WolfV02ContactGate preserves rangeContact=false override and jump-cut burst heavy flags via both call forms',()=>{
 const capsules=[{points:[[0,0,5],[0,1,5]],radius:.3}];
 const farBlade=[[0,1,0],[0,1,1]];
 const burstWin={id:'jump-cut',damage:10,burst:[10,10,20],interval:.05,heavy:true};
 // Distant downed wolf must NOT be hit by rangeContact=true
 const g1=new WolfV02ContactGate(),g2=new WolfV02ContactGate();
 const sample={actionId:1,elapsed:0,blade:farBlade,previous:null,contacts:[{window:burstWin,blade:farBlade,previous:null}]};
 assert.equal(g1.collect({...sample,capsules,rangeContact:true}).hits.length,0);
 assert.equal(g2.collect(sample,capsules,true,undefined).hits.length,0);
 assert.equal(sample.rangeContact,undefined,'direct call does not mutate caller sample');
 // Actual contact triggers jump-cut burst with heavy only on burstIndex===1
 const nearBlade=[[0,.5,4.8],[0,.5,5.2]];
 const hitSample={actionId:2,elapsed:0,blade:nearBlade,previous:null,contacts:[{window:burstWin,blade:nearBlade,previous:null}]};
 const all1=[],all2=[];
 for(const t of [0,.05,.10]){
  all1.push(...g1.collect({...hitSample,elapsed:t,capsules}).hits.map(h=>({id:h.id,burstIndex:h.burstIndex,heavy:h.heavy,cosmeticHeavy:h.cosmeticHeavy,damage:h.damage})));
  all2.push(...g2.collect({...hitSample,elapsed:t},capsules,false,undefined).hits.map(h=>({id:h.id,burstIndex:h.burstIndex,heavy:h.heavy,cosmeticHeavy:h.cosmeticHeavy,damage:h.damage})));
 }
 assert.deepEqual(all2,all1);
 assert.deepEqual(all2.map(h=>[h.burstIndex,h.heavy,h.cosmeticHeavy]),[[1,true,false],[2,false,false],[3,false,true]]);
});
