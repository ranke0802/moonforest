// What Elena and Joachim do while they stand and wait (src/v03/idle-gestures.js), on the bodies as shipped.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {GESTURES,MELT,WAIT,WEIGHT,along,createGestures,envelope} from '../src/v03/idle-gestures.js';
import {bareCast} from './helpers/cast-rig.js';

const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);
const world={scene,v03:{combatLocksTravel:false}},cast=[];
for(const [id,height] of [['apprentice-elena',1.6],['joachim',1.8]]){
 const body=createPartyBody({world,id,height,makeWorld:(w,spec)=>createDirectCastWorld(w,spec,bareCast)});await body.load();body.show(true);body.at(0,0,0,.7);
 const living=body.record.living,node=name=>body.rig.joint(name).node,at=name=>{node(name).computeWorldMatrix(true);return node(name).getAbsolutePosition().clone();},turn=name=>node(name).rotationQuaternion.clone();
 cast.push({id,body,living,own:living.gestures,node,at,turn,
  // one frame as the game has it; before(): between the clip's pose and what is put on it
  frame({dt=1/60,clip='Idle_Stand',cloth=false,before=null}={}){body.play(clip);body.pose(dt);before?.();living.update(dt);if(cloth)body.record.cloth?.update(dt);},
  settle(){own(this).reset();living.rest();body.play('Idle_Stand',{restart:true});for(let i=0;i<20;i++)this.frame();}});
}
const own=one=>one.living.gestures,length=g=>g.in+g.hold+g.out,apart=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y),Math.abs(a.z-b.z),Math.abs(a.w-b.w));
test.after(()=>{for(const {body} of cast)body.dispose();scene.dispose();engine.dispose();});

test('in and out softly; a hand is turned over and back again',()=>{
 const g={in:1,hold:2,out:1};assert.equal(envelope(-1,g),0);assert.equal(envelope(0,g),0);assert.equal(envelope(1.5,g),1);assert.equal(envelope(4,g),0);assert.ok(envelope(.05,g)<.01&&envelope(3.95,g)<.01);
 assert.equal(envelope(.2,g,.2),0);assert.equal(envelope(3.8,g,.2),0);assert.equal(envelope(2,g,.2),1);
 assert.equal(along(null,.5),0);assert.equal(along([.4],.5),.4);assert.equal(along([0,1,0],.5),1);assert.equal(along([0,1,0],1),0);
});
test('the weight goes over a leg and the feet stay where they are, on both bodies, to both sides',()=>{
 for(const one of cast){
  one.settle();const names=['LeftFoot','RightFoot','LeftToeBase','RightToeBase'],seen=new Set();
  for(let turn=0;turn<2;turn++){
   own(one).start('weight');let slid=0,over=0,bent=0;
   for(let i=0;i<110;i++){let feet,hips,knees;one.frame({before(){feet=names.map(one.at);hips=one.at('Hips');knees=['LeftLeg','RightLeg'].map(one.at);}});names.forEach((n,k)=>{slid=Math.max(slid,Vector3.Distance(feet[k],one.at(n)));});over=Math.max(over,Vector3.Distance(hips,one.at('Hips')));['LeftLeg','RightLeg'].forEach((n,k)=>{bent=Math.max(bent,Vector3.Distance(knees[k],one.at(n)));});}
   assert.ok(slid<.001,one.id+' a foot slid '+slid);assert.ok(over>.02&&over<.05,one.id+' hips '+over);assert.ok(bent>.015,one.id+' no knee gives way '+bent);seen.add(Math.sign(own(one).state.sway));
  }
  assert.deepEqual([...seen].sort(),[-1,1],'first over one leg, then over the other');
 }
});
test('a hand arrives where it is going, is never pushed aside at a blow, and all is as it was afterwards',()=>{
 for(const one of cast)for(const act of own(one).acts.filter(a=>a.g.hand)){
  one.settle();own(one).start(act.name);const {g}=act,side=g.hand.side,hand=side+'Hand';let far=0,fast=0,last=null,mid=null;
  for(let i=0;i<Math.ceil(length(g)*60)+6;i++){let rest;one.frame({cloth:true,before(){rest=one.at(hand);}});const now=one.at(hand);far=Math.max(far,Vector3.Distance(rest,now));if(last)fast=Math.max(fast,Vector3.Distance(now,last)*60);last=now;if(i===Math.round((g.in+g.hold*.5)*60))mid=now;}
  assert.ok(far>.12,one.id+' '+act.name+' goes nowhere '+far);assert.ok(fast<2.2,one.id+' '+act.name+' jumps '+fast.toFixed(2)+' m/s');
  if(act.name==='braid')assert.ok(Math.min(...['cloth_br2','cloth_br3'].map(n=>Vector3.Distance(mid,one.at(n))))<.16,'at the plait');
  let clip;const pose=()=>one.body.rig.joints.map(j=>j.node.rotationQuaternion.clone());one.living.set({look:false,breath:0});one.body.play('Idle_Stand');one.body.pose(1/60);clip=pose();own(one).undo();own(one).update(1/60,true);pose().forEach((q,k)=>assert.ok(apart(q,clip[k])<1e-9,one.id+' '+act.name+' leaves '+one.body.rig.joints[k].name));
 }
});
test('one thing at a time, every nine to eighteen seconds, never the same twice running, and all of them come',()=>{
 for(const one of cast){
  one.settle();const starts=[];let was=null,time=0;
  for(let i=0;i<9000;i++){one.frame({dt:.1});time+=.1;const {last,next}=own(one).state;if(was!==null&&next>was+1)starts.push([last,time]);was=next;}
  assert.ok(starts.length>45&&starts.length<101,one.id+' '+starts.length);assert.ok(starts[0][1]>=WAIT.first-.5);
  for(let i=1;i<starts.length;i++){assert.notEqual(starts[i][0],starts[i-1][0]);const gap=starts[i][1]-starts[i-1][1];assert.ok(gap>=WAIT.next-.2&&gap<=WAIT.next+WAIT.spread+Math.max(...Object.values(GESTURES[one.id==='joachim'?'joachim':'elena']).map(length))+.3,one.id+' gap '+gap);}
  assert.deepEqual(new Set(starts.map(s=>s[0])),new Set(['weight',...own(one).acts.map(a=>a.name)]));
 }
});
test('whatever is asked of them, it melts away at once: a told scene, a fight, a step',()=>{
 for(const one of cast)for(const why of ['scene','fight','step']){
  one.settle();own(one).start('weight');for(let i=0;i<100;i++)one.frame();own(one).start(own(one).acts[0].name);for(let i=0;i<80;i++)one.frame();assert.ok(own(one).state.act&&own(one).state.sway);
  let rest=null,left=0;const steps=Math.ceil(.2*60);world.v03.combatLocksTravel=why==='fight';
  for(let i=0;i<steps;i++){one.body.play(why==='step'?'Casual_Walk':'Idle_Stand');one.body.pose(1/60);if(why==='scene')one.living.set({look:false,breath:.8});rest=one.at('Hips');one.living.update(1/60);left=Vector3.Distance(rest,one.at('Hips'));}
  world.v03.combatLocksTravel=false;assert.equal(own(one).state.act,null,why);assert.equal(own(one).state.sway,0,why);assert.ok(left<1e-6,why+' '+left);assert.ok(MELT<=.2);
 }
});
test('a step off: the pose under it carries what was there, so nothing is put on twice',()=>{
 for(const one of cast){
  one.settle();own(one).start('weight');for(let i=0;i<100;i++)one.frame();const stood=one.at('Hips');
  one.frame({dt:1/240,clip:'Casual_Walk'});assert.ok(Vector3.Distance(stood,one.at('Hips'))<.012,one.id+' hips jump '+Vector3.Distance(stood,one.at('Hips')));
 }
});
test('nothing of it in a fight, under a scene, far away; a pose that is held is not turned twice',()=>{
 for(const one of cast){
  world.v03.combatLocksTravel=true;one.settle();for(let i=0;i<600;i++)one.frame({dt:.1});assert.equal(own(one).state.last===null||!own(one).state.act&&!own(one).state.sway,true);world.v03.combatLocksTravel=false;
  one.settle();own(one).start('weight');for(let i=0;i<120;i++)one.frame();const hips=one.at('Hips'),knee=one.at('LeftLeg');one.living.set({look:false,breath:0,still:true});for(let i=0;i<40;i++)one.living.update(1/60);assert.ok(Vector3.Distance(hips,one.at('Hips'))<1e-3);assert.ok(Vector3.Distance(knee,one.at('LeftLeg'))<2e-3);
  one.living.rest();
 }
 assert.equal(createGestures({nodes:[],root:scene.activeCamera,id:'nobody'}),null);assert.ok(WEIGHT.straight<1);
});
