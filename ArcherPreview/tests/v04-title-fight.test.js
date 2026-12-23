// The fight behind the title (user 2026-12-24): Rika with the longsword alone, and Joachim with Elena once chapter 1 is told.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createSwordPilot,SWORD_PILOT} from '../src/v03/attract-pilot.js';
import {createTitleAttractController} from '../src/v03/boot-attract.js';
import {createLeverController} from '../src/longsword-review/lever-controller.js';

const seeded=seed=>()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;};
// A flat field: the pilot's movement and the lever's own step move her, the wolf stands and bites now and then.
function field(seed=7){
 const pilot=createSwordPilot({random:seeded(seed)}),lever=createLeverController({}),player={x:0,z:-7},target={x:0,z:0},did={cuts:[],dodge:0,move:0},actions={move(){did.move++;},dodge(){did.dodge++;}};
 const threat={line:null,remaining:-1,serial:-1};let last=0,t=0;const gaps=[];
 return {pilot,lever,player,target,did,threat,gaps,step(dt=1/60,extra={}){t+=dt;
  pilot.update(dt,{player,target,foe:{radius:.5},cameraAlpha:-Math.PI/2,actions,lever,threat,...extra});
  const m=pilot.movement,s=lever.step(dt,{}),dx=target.x-player.x,dz=target.z-player.z,d=Math.hypot(dx,dz)||1,speed=m.run?4.4:1.9;
  // alpha -90°: forward is +z, right is +x… as main.js has it.
  const a=-Math.PI/2,wx=-Math.cos(a)*m.y+Math.sin(a)*m.x,wz=-Math.sin(a)*m.y-Math.cos(a)*m.x;player.x+=wx*speed*dt;player.z+=wz*speed*dt;
  const ahead=Math.min(s.stepDeltaFwd,Math.max(0,d-1.4));player.x+=dx/d*ahead;player.z+=dz/d*ahead;
  if(s.strikeId!==last){last=s.strikeId;did.cuts.push([+t.toFixed(2),s.fromGuard+'>'+s.toGuard,+d.toFixed(2)]);}gaps.push(d);}};
}
test('Rika comes in, cuts from guard to guard, circles, and never swings at air',()=>{
 for(const seed of [1,7,42]){
  const f=field(seed);for(let i=0;i<60*40;i++)f.step();const cuts=f.did.cuts;
  assert.ok(cuts.length>=18&&cuts.length<90,seed+': '+cuts.length+' cuts in 40 s');assert.ok(new Set(cuts.map(row=>row[1])).size>=6,seed+': varied '+[...new Set(cuts.map(row=>row[1]))]);
  assert.ok(cuts.every(row=>row[2]<SWORD_PILOT.leap+.1),seed+': in reach');
  const pauses=cuts.slice(1).map((row,i)=>row[0]-cuts[i][0]);assert.ok(Math.max(...pauses)<6&&pauses.some(gap=>gap>.8),seed+': a chain, then a breath');
 }
});
test('a bite is met on the side it comes from, or rolled away from; a charge is always rolled away from',()=>{
 let met=0,rolled=0;for(let seed=1;seed<30;seed++){
  const f=field(seed);for(let i=0;i<60*6;i++)f.step();while(f.lever.state.mode==='lever_move')f.step();
  Object.assign(f.threat,{line:'high_left',remaining:.35,serial:9});const before=f.did.dodge;f.step();if(f.did.dodge>before)rolled++;else for(let i=0;i<14;i++){if(f.lever.state.currentGuard==='ochs_left'){met++;break;}f.step();}
 }
 assert.ok(met>=15,'met '+met);assert.ok(rolled>=1,'rolled '+rolled);
 const f=field(3);for(let i=0;i<60*5;i++)f.step();const before=f.did.dodge;f.step(1/60,{targetRam:true});for(let i=0;i<20;i++)f.step(1/60,{targetRam:true});assert.equal(f.did.dodge,before+1,'once per charge');
});
function title({told=false,comes=true}={}){
 const calls=[],actor={position:{x:0,y:0,z:0},enabled:true,setEnabled(on){this.enabled=on;}},state={screen:'title',attract:false,attractFade:1,summoning:false};
 const party={ready:false,ally:null,members:[],set(row){this.members=row?.members??[];this.row=row;calls.push(row?'set':'gone');if(!row)this.ready=false;},async prepare(){calls.push('prepare '+actor.enabled);this.ready=comes;},update(){calls.push('party');}};
 const camera={alpha:0,beta:1,radius:10},lever=createLeverController({}),battle={encounters:[],combat:{hp:3,maxHp:9},resetBattle(){},async summon(_p,count){calls.push('wolves '+count);this.encounters=Array.from({length:count},(_,i)=>({active:true,radius:.5,actor:{position:{x:0,y:0,z:3+i}},brain:{hp:1,maxHp:10,mode:'stand'}}));return true;}};
 const controller={maxStamina:100,stamina:4},api={world:{camera,v03Longsword:{lever,reset(){calls.push('lowered');}},villageRenderRecords:[]},getPlayer:()=>actor,getController:()=>controller,longsword:async()=>calls.push('longsword'),dressAgain:()=>{state.dressed=true;}},plain={update(){calls.push('shield pilot');},reset(){}};
 const attract=createTitleAttractController({api,battle,input:{setSuspended(){}},actions:{move(){},dodge(){}},pilot:plain,pilotInput:{},state,titleFoe:{kind:'wolf',count:1,hpFloor:.4},titleFoeFadeSeconds:1,titleCamera:{radius:10,beta:1.2,orbit:.1},titleLookAhead:[0],swordPilot:createSwordPilot({random:seeded(5)}),lines:{update:()=>null,reset(){}},party,pair:()=>told,wait:async()=>{}});
 return {attract,calls,actor,state,party,battle,controller,camera};
}
test('without chapter 1 told: Rika, one wolf, the longsword, nothing of the pair is asked for',async()=>{
 const f=title();await f.attract.startAttract();assert.deepEqual(f.calls,['longsword','wolves 1']);f.attract.driveAttract(1/60);assert.ok(!f.calls.includes('party')&&!f.calls.includes('shield pilot'));assert.equal(f.controller.stamina,100);assert.equal(f.actor.enabled,true);
 f.attract.stopAttract();assert.ok(f.calls.includes('lowered'));
});
test('chapter 1 told: nobody stands there until both have come, then the wolf (a second one hid Elena, 2026-12-24); leaving the title gives the warrior back',async()=>{
 const f=title({told:true});await f.attract.startAttract();assert.deepEqual(f.calls,['longsword','set','prepare false','wolves 1']);assert.deepEqual(f.party.row,{members:['joachim','elena'],active:'joachim',swap:false,title:true});assert.equal(f.actor.enabled,true);
 f.attract.driveAttract(1/60);assert.ok(f.calls.includes('party'));f.attract.stopAttract();assert.equal(f.actor.enabled,true);
 const none=title({told:true,comes:false});await none.attract.startAttract();assert.ok(none.calls.includes('gone')&&none.calls.includes('wolves 1'),'their models did not come: Rika');assert.equal(none.actor.enabled,true);
});
test('left while the two are still on their way: no fight begins behind the next screen, and she is there',async()=>{
 const f=title({told:true});const load=f.party.prepare;f.party.prepare=async function(){await load.call(this);f.state.screen='resume';f.attract.stopAttract();};await f.attract.startAttract();
 assert.ok(!f.calls.some(call=>call.startsWith('wolves')));assert.equal(f.state.attract,false);assert.equal(f.actor.enabled,true);
});
test('the title’s two become the record’s two: the same bodies, but whoever the record plays',async()=>{
 const {createParty}=await import('../src/v03/party/party.js'),{parseHTML}=await import('linkedom'),{document:doc,window}=parseHTML('<html><head></head><body><div id="app"></div></body></html>'),line={add(){return this;},remove(){}};
 const actor={position:{x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z});}},rotation:{y:0},metadata:{},isEnabled:()=>true,getChildMeshes:()=>[],computeWorldMatrix(){},absoluteScaling:{x:1}},made=[],kept={id:null};
 const api={world:{scene:{isDisposed:false,onBeforeRenderObservable:line},terrain:{heightAt:()=>0},navigation:{segmentClear:()=>true,constrain(){},findFree:p=>p},v03:{}},battle:{encounters:[],combat:{hp:5},playerHp:5,playerMaxHp:5,playerAlive:true},getPlayer:()=>actor,getController:()=>({state:'idle',stamina:100,maxStamina:100}),playerModel:()=>null,forwardYaw:()=>0};
 const party=createParty({api,doc,root:doc.getElementById('app'),played:{get:()=>kept.id,set:id=>{kept.id=id;}},strokes:async()=>null,sword:()=>null,fencer:async()=>null,magic:()=>({update(){},ring(){},pass(){},charge(){},drop(){},reset(){},dispose(){},inspect:()=>null}),bodies:({id})=>{const b={id,ready:false,place:{x:0,y:0,z:0},yaw:0,load:async()=>{b.ready=true;},show(){},play(){},stroke(){},at(){},follow(){},pose(){},attach(){},joint:()=>null,dispose(){b.gone=true;}};made.push(b);return b;}});
 party.set({members:['joachim','elena'],active:'joachim',swap:false,title:true});await party.prepare();party.update(1/30,{playing:true,blocked:false,ready:true});
 const tab=()=>{const event=Object.assign(new window.Event('keydown',{bubbles:true,cancelable:true}),{code:'Tab'});doc.dispatchEvent(event);return event.defaultPrevented;};
 assert.equal(party.active,'joachim');assert.equal(tab(),false,'Tab belongs to the title’s menu');assert.equal(kept.id,null,'nothing is written into the record');
 party.set({members:['elena','joachim']});assert.equal(party.active,'elena');assert.ok(made.every(body=>!body.gone));
 party.set({members:['joachim','elena'],active:'joachim',swap:false,title:true});party.set({members:['joachim','elena']});assert.equal(party.active,'elena','the last one played');party.dispose();
});

test('the beast does not stay between the eye and her, and nothing flashes white behind the title',async()=>{
 const f=title();await f.attract.startAttract();assert.equal(f.state.dressed,true,'no shield on her arm');f.state.revealed=true;const foe=f.battle.encounters[0],camera=f.attract&&f.camera;let cleared=0;foe.brain.flash=.4;foe.triggerFlash=v=>{cleared++;foe.brain.flash=v;};
 camera.alpha=Math.atan2(3,0)-.1;for(let i=0;i<60*6;i++)f.attract.driveAttract(1/60);
 const to=Math.atan2(foe.actor.position.z-f.actor.position.z,foe.actor.position.x-f.actor.position.x),off=Math.abs(Math.atan2(Math.sin(camera.alpha-to),Math.cos(camera.alpha-to)));assert.ok(off>.95,'off the line by '+off.toFixed(2));assert.equal(cleared,1);
});

test('the picture holds both of them, right of the menu; Rika alone keeps the camera’s own middle',async()=>{
 const f=title({told:true});f.party.ally={x:4,z:0};await f.attract.startAttract();for(let i=0;i<90;i++)f.attract.driveAttract(1/60);const at=f.attract.focus,a=f.camera.alpha;assert.equal(at.weight,1);
 // Right on the screen is (sin a, -cos a): both stand to the right of the point looked at's own middle by the same shift.
 const right=p=>(p.x-at.x)*Math.sin(a)-(p.z-at.z)*Math.cos(a);assert.ok(Math.abs((right(f.actor.position)+right(f.party.ally))/2-1.5)<.25);f.attract.stopAttract();assert.equal(at.weight,0);
 const one=title();await one.attract.startAttract();one.attract.driveAttract(1/60);assert.equal(one.attract.focus.weight,0);
});
