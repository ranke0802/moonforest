// 0.3 jump (2026-11-30, user): Space jumps, Shift taps roll / holds sprint, the learned double jump
// somersaults toward the stick, and the warrior slashes once, plunges or guards in the air.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine,Scene,TransformNode,Vector3,Quaternion} from '@babylonjs/core';
import {PlaygroundInput} from '../src/input.js';
import {DodgeSprintGesture} from '../src/dodge-sprint-input.js';
import {WarriorV2Controller} from '../src/warrior-v2.js';
import {JUMP,PLUNGE_FALLBACK} from '../src/v03/warrior-jump.js';
import {createJumpPose,plungeLandObservable,adoptJumpClips,JUMP_CLIP_NAMES,JUMP_POSE,JUMP_VIEW,JUMP_ROM} from '../src/v03/jump-pose.js';
import {shieldIntercepts,setPlayerGuardLift,PlayerStrikeSampler} from '../src/player-strikes.js';
import {normalizeProgression,PASSIVE_LIMITS} from '../src/v03/character-progression.js';
import {PASSIVE_CELLS,SKILL_OPEN} from '../src/v03/character-menu-data.js';
import ko from '../src/v03/locales/ko.js';

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const durations={idle:56/30,run:.8,attack:3,slash:1.5,judgment:130/30,shieldPush:71/30,dodge:74/30,knockdown:2,getUp:2};
const STEP=1/120;
function warrior({jump=true,stamina=false}={}){const c=new WarriorV2Controller({durations,speeds:{run:4.4371},staminaEnabled:stamina});if(jump)c.enableJump();return c;}
// Runs the controller like the frame does; returns the last result.
function run(c,seconds,input={x:0,y:0},each){let last;for(let t=0;t<seconds-1e-9;t+=STEP){last=c.update(STEP,input);each?.(last);}return last;}
function untilLanded(c,input,limit=3){let last,t=0;do{last=c.update(STEP,input);t+=STEP;}while((c.jump.airborne)&&t<limit);return {last,t};}

class Surface{
 constructor(){this.events=new Map();this.style={};this.hidden=true;this.captured=new Set();}
 addEventListener(name,fn,options={}){if(!this.events.has(name))this.events.set(name,[]);this.events.get(name).push(fn);options.signal?.addEventListener('abort',()=>this.events.set(name,this.events.get(name).filter(f=>f!==fn)),{once:true});}
 emit(type,props={}){const e={type,target:this,preventDefault(){},...props};for(const fn of this.events.get(type)??[])fn(e);return e;}
 focus(){}getBoundingClientRect(){return {left:0,top:0,width:1000,height:800};}
 setPointerCapture(id){this.captured.add(id);}hasPointerCapture(id){return this.captured.has(id);}releasePointerCapture(id){this.captured.delete(id);}
 removeEventListener(){}
}
// The real input owner and dodge/sprint gesture, with the actions the frame would call.
function keyboard(edition){
 const elements=Object.fromEntries(['#joystick','#joystick-knob','#joystick-hint'].map(key=>[key,new Surface()]));
 globalThis.window=new Surface();globalThis.document=new Surface();document.querySelector=key=>elements[key]??null;
 const canvas=new Surface(),root=new Surface();canvas.closest=()=>root;root.contains=()=>true;
 let now=0;const controller=warrior({jump:edition,stamina:true});const jumps=[];
 const gesture=new DodgeSprintGesture({now:()=>now,onDodge:()=>controller.dodge(),onSprint:(held,seconds)=>controller.setSprintHeld(held,seconds)});
 const input=new PlaygroundInput(canvas,{alpha:0,beta:1,radius:5},{canMove:()=>true,
  setDodgeHeld:(held,source)=>held?gesture.begin(source):gesture.end(source),cancelDodgeInput:source=>gesture.cancel(source),
  ...(edition?{jumpKeys:()=>!!controller.jump,jump:()=>{const r=controller.requestJump();jumps.push(r);return r;}}:{})});
 const step=ms=>{now+=ms;gesture.advance(ms/1000);controller.update(ms/1000,{x:0,y:1});};
 const key=(type,code)=>window.emit(type,{code,target:{tagName:'DIV'}});
 return {controller,input,step,key,jumps};
}

test('Space jumps in 0.3 and still rolls in 0.2',()=>{
 const v3=keyboard(true);v3.key('keydown','Space');assert.deepEqual(v3.jumps,['jump']);assert.equal(v3.controller.jump.phase,'crouch');
 v3.step(100);v3.key('keyup','Space');assert.notEqual(v3.controller.action?.state,'dodge','Space never rolls in 0.3');assert.equal(v3.controller.jump.flying,true);v3.input.dispose();
 const v2=keyboard(false);v2.key('keydown','Space');v2.step(100);v2.key('keyup','Space');
 assert.equal(v2.controller.action?.state,'dodge','0.2 keeps Space = dodge');assert.equal(v2.controller.jump,null);assert.equal(v2.controller.requestJump(),false);v2.input.dispose();
});

test('0.3 Shift: a short press rolls on release, a long press sprints and never rolls',()=>{
 const f=keyboard(true);
 f.key('keydown','ShiftLeft');f.step(100);assert.equal(f.controller.action,null,'nothing before the release');
 f.key('keyup','ShiftLeft');assert.equal(f.controller.action?.state,'dodge');f.controller.cancelAttack();
 f.key('keydown','ShiftRight');for(let i=0;i<10;i++)f.step(50);assert.equal(f.controller.sprintHeld,true);
 f.key('keyup','ShiftRight');assert.equal(f.controller.sprintHeld,false);assert.equal(f.controller.action,null,'a held press does not roll on release');
 assert.deepEqual(f.jumps,[]);f.input.dispose();
 // The 0.2 Shift does neither.
 const old=keyboard(false);old.key('keydown','ShiftLeft');old.step(100);old.key('keyup','ShiftLeft');assert.equal(old.controller.action,null);old.input.dispose();
});

test('apex and airtime follow the frozen constants',()=>{
 assert.ok(Object.isFrozen(JUMP));
 assert.ok(Math.abs(JUMP.pushHeight+JUMP.takeoffSpeed**2/(2*JUMP.gravity)-JUMP.apex)<1e-9);
 assert.ok(Math.abs(JUMP.pushSeconds+(JUMP.takeoffSpeed+JUMP.landingSpeed)/JUMP.gravity-JUMP.airtime)<1e-9);
 assert.ok(Math.abs(JUMP.doubleSpeed**2/(2*JUMP.gravity)-JUMP.doubleApex)<1e-9);
 const c=warrior();assert.equal(c.requestJump(),'jump');
 let peak=0,air=0,crouch=0;
 const {t}=untilLanded(c,{x:0,y:0});
 const d=warrior();d.requestJump();
 for(let i=0;i<200&&(d.jump.airborne||i===0);i++){const r=d.update(STEP,{x:0,y:0});peak=Math.max(peak,r.jump.height);if(r.jump.phase==='air')air+=STEP;if(r.jump.phase==='crouch')crouch+=STEP;}
 assert.ok(Math.abs(peak-JUMP.apex)<.01,'apex '+peak);
 assert.ok(Math.abs(air-JUMP.airtime)<2*STEP,'airtime '+air);
 assert.ok(crouch<=JUMP.crouchSeconds+STEP,'the press leaves the ground within the crouch');
 assert.ok(Math.abs(t-(JUMP.crouchSeconds+JUMP.airtime))<3*STEP);
 assert.equal(c.jump.phase,'land','an idle landing shows the contact');
});

test('authored toe-off and the second leap match the travel of the controller',()=>{
 const stick={x:0,y:1};
 for(const hz of [30,60,120]){
  const dt=1/hz;
  function travel(secondAt){
   const c=warrior();c.doubleJumpLevel=1;c.requestJump();let distance=0,peak=0,from=0,second=false;
   for(let t=0;t<3;t+=dt){
    if(!second&&t>=secondAt){from=c.jump.height;assert.equal(c.requestJump(),'double');second=true;distance=0;peak=0;}
    const v=c.update(dt,stick).jump;
    distance+=Math.hypot(v.dx,v.dz);peak=Math.max(peak,v.height-from);
    if(v.phase==='ground'||v.phase==='land')break;
   }
   return {distance,peak};
  }
  const first=travel(Infinity);
  for(const secondAt of [.12,.35,.55]){
   const second=travel(secondAt);
   assert.ok(Math.abs(second.peak-1.32)<.01);
   assert.ok(Math.abs(second.distance/first.distance-2)<.12,JSON.stringify({hz,first,second}));
  }
 }
 const c=warrior();c.requestJump();
 const h=c.update(JUMP.crouchSeconds+JUMP.pushSeconds/2,stick).jump.height;
 assert.ok(Math.abs(h-JUMP.pushHeight*.5**2.5)<1e-8);
 const toe=c.update(JUMP.pushSeconds/2,stick).jump;
 assert.ok(Math.abs(toe.height-JUMP.pushHeight)<1e-8&&Math.abs(toe.vy-JUMP.takeoffSpeed)<1e-8);
});

test('air control is reduced steering; the takeoff carries the run speed',()=>{
 const c=warrior();run(c,.2,{x:0,y:1});c.requestJump();
 const first=run(c,JUMP.crouchSeconds+STEP,{x:0,y:1});
 const ground=c.runSpeed;assert.ok(Math.abs(Math.hypot(c.jump.vx,c.jump.vz)-ground)<1e-6,'takeoff keeps the run speed');
 assert.equal(first.moving,false,'the run does not move the anchor in the air');assert.equal(first.state,'idle');
 // Turn the stick sideways: after 0.1 s the air velocity has only partly followed.
 run(c,.1,{x:1,y:0});
 const sideways=Math.abs(c.jump.vx),forward=Math.abs(c.jump.vz);
 assert.ok(sideways>.2&&sideways<ground*.5,'steers toward the stick, slowly: '+sideways);assert.ok(forward>ground*.5,'keeps most of its momentum');
 // Released stick: it coasts.
 const before=Math.hypot(c.jump.vx,c.jump.vz);run(c,.1,{x:0,y:0});assert.ok(Math.hypot(c.jump.vx,c.jump.vz)>before*.85);
 // A blocked frame (navigation) takes the speed.
 c.jump.commitTravel(.1,0);assert.equal(Math.hypot(c.jump.vx,c.jump.vz),0);
});

test('air travel still gives wall contacts back to the controller',()=>{
 // The frame's air travel (main.js) constrains like the run and gives the blocked part back.
 const start=main.indexOf('if(result.airborne&&result.jump&&');
 const block=main.slice(start,main.indexOf('    if (result.moving) {',start));
 assert.match(block,/constrainPlayerPosition\(jumpBefore\)/);assert.match(block,/commitTravel/);
 const c=warrior();run(c,.2,{x:0,y:1});c.requestJump();
 const position={x:0,z:0},wall=.5,navigation={constrain(p){if(p.z>wall)p.z=wall;}};
 for(let i=0;i<120;i++){
  const r=c.update(STEP,{x:0,y:1});if(!r.airborne)break;
  const bx=position.x,bz=position.z;position.x+=r.jump.dx;position.z+=r.jump.dz;navigation.constrain(position);
  c.jump.commitTravel(Math.hypot(r.jump.dx,r.jump.dz),Math.hypot(position.x-bx,position.z-bz));
 }
 assert.ok(position.z<=wall+1e-9,'never past the wall');
});

test('one slash per airborne phase; it comes back after landing',()=>{
 const c=warrior();c.requestJump();run(c,.1);
 c.setAttackHeld(true);c.update(STEP);c.setAttackHeld(false);
 assert.equal(c.action?.state,'slash');assert.equal(c.action.air,true);const id=c.action.id;
 c.setAttackHeld(true);c.update(STEP);c.setAttackHeld(false);run(c,.05);
 assert.equal(c.action?.id,id,'a second tap in the air is ignored');
 c.cancelAttack();run(c,.05);c.setAttackHeld(true);c.update(STEP);c.setAttackHeld(false);
 assert.equal(c.action,null,'still one slash per jump after the first ended');
 untilLanded(c,{x:0,y:0});run(c,.3);
 c.setAttackHeld(true);c.update(STEP);c.setAttackHeld(false);assert.equal(c.action?.state,'slash','a new slash on the ground');
 assert.equal(c.attackIndex,1,'the ground combo counts from the start');
});

test('heavy in the air is the plunge: a fast drop, an area hit and the landing event',async t=>{
 const c=warrior({stamina:true});c.requestJump();run(c,.3);
 const height=c.jump.height;assert.ok(height>.8);
 c.setAttackHeld(true);let r=run(c,JUMP.plungeHold+STEP);
 assert.equal(r.state,'plunge');assert.equal(c.action.state,'plunge');assert.equal(c.stamina,100-JUMP.stamina.plunge);
 // Hang, then the drop: the remaining height falls in far less than a normal descent.
 let fall=0;const serial=c.jump.impactSerial;
 while(c.jump.airborne&&fall<1){r=c.update(STEP,{x:0,y:0});fall+=STEP;}
 assert.ok(fall<JUMP.plungeHangSeconds+height/JUMP.plungeSpeed+3*STEP,'fast drop: '+fall);
 assert.equal(c.jump.impactSerial,serial+1);assert.equal(r.jump.plunge,'land');assert.equal(r.state,'plunge');
 assert.ok(r.clipTime>=PLUNGE_FALLBACK.landFrom-1e-9,'the descending cut plays on landing');
 c.setAttackHeld(false);assert.equal(c.action?.state,'plunge','the release does not add a slash');
 run(c,JUMP.plungeRecoverySeconds+.02);assert.equal(c.action,null,'recovery ends');assert.equal(c.jump.plunge,null);
 // The frame's side: the area hit through the sample, the scene event, dust and the camera kick.
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});
 const rig=fakeRig(scene);const pose=createJumpPose({scene,actor:rig.actor,lift:rig.lift,nodes:rig.nodes,animator:{clips:{},durations:{}},mapId:()=>'great-plains'});
 const events=[];plungeLandObservable(scene).add(e=>events.push({x:e.position.x,strength:e.strength,map:e.mapId}));
 const d=warrior();d.requestJump();run(d,.25);d.setAttackHeld(true);
 let landed=null;for(let i=0;i<200&&!landed;i++){const res=d.update(STEP,{x:0,y:0});pose.update(res,STEP);if(res.jump.impactSerial)landed=res;}
 assert.equal(events.length,1);assert.equal(events[0].map,'great-plains');assert.ok(events[0].strength>=.4&&events[0].strength<=1);
 const after=d.update(STEP*4,{x:0,y:0});pose.update(after,STEP*4);
 assert.ok(pose.cameraOffset()<pose.inspect().camera-.01,'a downward kick on the slam');
 const sample={actionId:landed.actionId,blade:[[0,1,0],[0,0,1]],contacts:[]};
 assert.equal(pose.strikeFrame(sample,landed,d.jump,5),true);
 assert.equal(sample.contacts.length,1);assert.equal(sample.contacts[0].window.heavy,true);assert.equal(sample.contacts[0].window.id,'plunge-slam');
 assert.ok(sample.contacts[0].window.damage>=Math.round(JUMP.plungeDamage*.7)+5);
 assert.equal(sample.radialAttack.contains({x:.3,y:0,z:1},null),true);assert.equal(sample.radialAttack.contains({x:0,y:0,z:5},null),false);
 assert.equal(pose.strikeFrame({actionId:landed.actionId,blade:[],contacts:[]},landed,d.jump,5),false,'once per landing');
 pose.dispose();
});

test('the air guard rises at once and blocks as on the ground; the shield press is never refused for being airborne',async t=>{
 const c=warrior({stamina:true});c.requestJump();run(c,.15);
 assert.equal(c.setShieldHeld(true),true);assert.equal(c.guarding,true,'no 0.2 s wait in the air');
 const r=run(c,.1);assert.equal(r.guarding,true);assert.ok(r.jump.height>0,'still flying');assert.ok(c.stamina<100,'the guard drains');
 c.setShieldHeld(false);assert.equal(c.action,null,'no shield push in the air');
 // main.js: the shield (and the parallel chain item on its button) checks no airborne state.
 const shield=main.slice(main.indexOf('  setShieldHeld(held,source'),main.indexOf('  cancelShieldInput(source)'));
 assert.doesNotMatch(shield,/airborne|jump/);
 // Lifted shield: an attack line at ground height meets it once the lift is given back.
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{setPlayerGuardLift(0);scene.dispose();engine.dispose();});
 const node=new TransformNode('shield',scene);node.position.set(0,1.0+1.1,.3);node.computeWorldMatrix(true);
 const from=new Vector3(0,1.0,2),to=new Vector3(0,1.0,0);
 setPlayerGuardLift(0);assert.equal(shieldIntercepts(from,to,node),false,'in the air the raw line passes under it');
 setPlayerGuardLift(1.1);assert.equal(shieldIntercepts(from,to,node),true,'judged at its standing height');
 // The sword is judged the same way (the trail adds the lift back).
 const sword=new TransformNode('sword',scene);sword.position.set(0,2.5,.5);sword.computeWorldMatrix(true);
 const sampler=new PlayerStrikeSampler(),air=sampler.sample({actionId:1,state:'slash',clipTime:.5},sword,null,true,0,0,undefined,1.1);
 const ground=new PlayerStrikeSampler().sample({actionId:1,state:'slash',clipTime:.5},sword,null,true,0,0,undefined,0);
 assert.ok(Math.abs(air.blade[0][1]-(ground.blade[0][1]-1.1))<1e-9);
});

test('double jump: only when learned, once per jump, a somersault toward the stick',()=>{
 const plain=warrior();plain.requestJump();run(plain,.2);assert.equal(plain.requestJump(),false,'not learned');
 const c=warrior({stamina:true});c.doubleJumpLevel=1;c.requestJump();run(c,.2);
 const before=c.jump.height,stamina=c.stamina;
 assert.equal(c.requestJump({x:1,z:0}),'double');assert.equal(c.stamina,stamina-JUMP.stamina.doubleJump);
 assert.equal(c.jump.vy,JUMP.doubleSpeed);assert.deepEqual([c.jump.headingX,c.jump.headingZ],[1,0]);
 assert.ok(c.jump.vx>0&&c.jump.vz===0,'rolls toward the input');
 assert.equal(c.requestJump({x:0,z:1}),false,'once per jump');
 let peak=0,angle=0,flips=0;
 const r=run(c,JUMP.flipSeconds-STEP,{x:0,y:0},res=>{peak=Math.max(peak,res.jump.height);if(res.jump.flipping){flips++;angle=Math.max(angle,res.jump.flipAngle);}});
 assert.ok(angle>Math.PI*1.9,'a whole turn: '+angle);assert.ok(flips>10);
 const {last}=untilLanded(c,{x:0,y:0});assert.equal(last.jump.flipping,false);
 assert.ok(peak>=before+JUMP.doubleApex*.9,'the second leap rises about doubleApex');
 c.requestJump();run(c,.2);assert.equal(c.requestJump(),'double','a new jump gives a new double jump');
 // An attack mid-roll finishes the turn quickly.
 const d=warrior();d.doubleJumpLevel=1;d.requestJump();run(d,.2);d.requestJump();run(d,.05);
 d.setAttackHeld(true);d.update(STEP);d.setAttackHeld(false);run(d,JUMP.flipFinishSeconds+STEP);assert.equal(d.jump.flipping,false);assert.equal(d.action?.state,'slash');
});

test('the landing contact is cancelled by movement, an attack or another jump',()=>{
 for(const cancel of ['move','attack','jump']){
  const c=warrior();c.requestJump();untilLanded(c,{x:0,y:0});assert.equal(c.jump.phase,'land');
  if(cancel==='move'){const r=c.update(STEP,{x:0,y:1});assert.equal(r.state,'run');assert.equal(c.jump.phase,'ground');}
  if(cancel==='attack'){c.setAttackHeld(true);c.update(STEP);c.setAttackHeld(false);c.update(STEP);assert.equal(c.action?.state,'slash');assert.equal(c.jump.phase,'ground');}
  if(cancel==='jump'){assert.equal(c.requestJump(),'jump');assert.equal(c.jump.phase,'crouch');}
 }
 // A jump pressed at the end of a roll still jumps (buffer).
 const b=warrior();b.dodge();run(b,durations.dodge/b.playbackRate('dodge')-.05);assert.equal(b.requestJump(),'buffered');run(b,.1);assert.equal(b.jump.airborne,true);
 // No roll in the air.
 const a=warrior();a.requestJump();run(a,.1);assert.equal(a.dodge(),false);
});

test('knockdown, a hit or a capture in the air come down safely',()=>{
 const k=warrior();k.requestJump();run(k,.2);
 assert.equal(k.knockdown(),true);const {last,t}=untilLanded(k,{x:0,y:0});
 assert.equal(k.jump.phase,'ground','no landing pose under a knockdown');assert.equal(last.jump.height,0);assert.ok(t<1);assert.equal(k.knockedDown,true);
 const h=warrior();h.requestJump();run(h,.1);assert.ok(h.jump.vy>0);h.hit(.2);assert.ok(h.jump.vy<=0,'a hit stops the rise');untilLanded(h,{x:0,y:0});assert.equal(h.jump.height,0);
 const g=warrior();g.requestJump();run(g,.2);g.capture();assert.equal(g.jump.height,0);assert.equal(g.jump.airborne,false);
 const p=warrior();p.requestJump();run(p,.25);p.setAttackHeld(true);run(p,JUMP.plungeHold+STEP);p.knockdown();assert.equal(p.jump.plunge,null);untilLanded(p,{x:0,y:0});assert.equal(p.jump.impactSerial,0,'an interrupted plunge does not slam');
});

test('old saves load with the double jump unlearned; the tree shows it under footwork',()=>{
 assert.equal(PASSIVE_LIMITS.doubleJump,1);
 const old=normalizeProgression({totalXp:2000,skills:{weaponCare:2,greatAttack:1},quests:[]});
 assert.equal(old.skills.doubleJump,0);assert.equal(old.skills.weaponCare,2);assert.equal(old.skills.greatAttack,1);
 assert.equal(normalizeProgression({totalXp:2000,skills:{doubleJump:1}}).skills.doubleJump,1);
 const cell=PASSIVE_CELLS.find(row=>row.id==='doubleJump');assert.equal(cell.branch,'footwork');
 assert.ok(SKILL_OPEN.some(([row,col])=>row===cell.row&&col===cell.col),'in an open cell');
 for(const key of ['char.skill.doubleJump','char.skillText.doubleJump','guide.jump','guide.jumpKeys','guide.jumpTouch','guide.air','guide.airKeys','guide.airTouch'])assert.ok(ko.ui[key],key);
 // Town services give the learned rank to the controller.
 const services=readFileSync(new URL('../src/v03/town-services.js',import.meta.url),'utf8');assert.match(services,/c\.doubleJumpLevel=s\.progression\.skills\.doubleJump/);
});

test('the pose layer: rotations only, moderate angles, lift and roll on the whole body, clips by name',async t=>{
 for(const key of ['hipTuck','kneeTuck','hipFlip','kneeFlip','hipLand','kneeLand','armOut'])assert.ok(JUMP_POSE[key]<=90,key);
 assert.deepEqual(Object.values(JUMP_CLIP_NAMES),['Jump_Start','Jump_Air','Jump_Land','Jump_Flip','Jump_Plunge','Jump_Plunge_Land']);
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});
 const rig=fakeRig(scene),animator={clips:{},durations:{}};
 const pose=createJumpPose({scene,actor:rig.actor,lift:rig.lift,nodes:rig.nodes,animator});
 const c=warrior();c.doubleJumpLevel=1;c.requestJump();
 let r=run(c,.2,{x:0,y:0},res=>pose.update(res,STEP));
 assert.ok(rig.lift.position.y*rig.actor.scaling.y>.5,'the model rises above its anchor');assert.equal(rig.actor.position.y,0,'the anchor stays on the ground');
 const before=rig.nodes.map(n=>n.rotationQuaternion.clone()),scales=rig.nodes.map(n=>n.scaling.clone()),positions=rig.nodes.map(n=>n.position.clone());
 pose.apply(r);
 const hip=rig.byName['mixamorig:LeftUpLeg'];assert.ok(Quaternion.Dot(hip.rotationQuaternion,before[rig.nodes.indexOf(hip)])<.99,'the thigh comes up');
 rig.nodes.forEach((n,i)=>{assert.ok(n.scaling.equals(scales[i]));assert.ok(n.position.equals(positions[i]),'no bone length change');});
 const spine=rig.byName['mixamorig:Spine'];assert.ok(spine.rotationQuaternion.equals(before[rig.nodes.indexOf(spine)]),'the spine is untouched');
 pose.restore();rig.nodes.forEach((n,i)=>assert.ok(n.rotationQuaternion.equalsWithEpsilon(before[i],1e-9),'restored before the next sample'));
 assert.ok(pose.cameraOffset()<JUMP_VIEW.follow*c.jump.height+1e-6,'the camera rises only by a smoothed share');
 c.requestJump({x:0,z:1});r=run(c,.2,{x:0,y:0},res=>pose.update(res,STEP));
 assert.ok(Math.abs(rig.lift.rotation.x)>.1,'the somersault turns the whole body node');
 // Blender clips drop in by name and replace the temporary pose for their phase.
 const group=name=>({name,from:0,to:30,targetedAnimations:[{target:rig.byName['mixamorig:Hips'],animation:{framePerSecond:60,targetProperty:'rotationQuaternion'}}],stop(){}});
 const clipAnimator={clips:{},durations:{},addClip(state,g){this.clips[state]=g;this.durations[state]=.5;return true;}};
 assert.deepEqual(adoptJumpClips(clipAnimator,[group('Jump_Air'),group('Other')]),['jumpAir']);
 const withClips=createJumpPose({scene,actor:rig.actor,lift:rig.lift,nodes:rig.nodes,animator:clipAnimator});
 const e=warrior();e.requestJump();const air=run(e,.3);
 assert.equal(withClips.animation(air)?.state,'jumpAir');assert.equal(withClips.animation({...air,state:'plunge',jump:{...air.jump,plunge:'dive'},actionId:3,clipTime:.8})?.state,'judgment','plunge fallback clip');
 withClips.dispose();pose.dispose();
 // main.js: the clip hook goes through the same animator path.
 assert.match(main,/animator\.transition\(jumpShown\?jumpShown\.state:result\.state==='chainThrow'\?'shieldPush':result\.state, jumpShown\?\?result\)/);
});

test('the temporary pose stays in human range, eases in and out, and leaves the arms to a strike',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});
 const rig=fakeRig(scene),pose=createJumpPose({scene,actor:rig.actor,lift:rig.lift,nodes:rig.nodes,animator:{clips:{},durations:{}}});
 const at=name=>{const n=rig.byName['mixamorig:'+name];n.computeWorldMatrix(true);return n.getAbsolutePosition().clone();};
 const c=warrior();c.requestJump();let r=run(c,.2,{x:0,y:0},res=>pose.update(res,STEP));pose.apply(r);
 // Thighs forward, shins back, knees apart, arms out: the bends point the human way.
 const hip=at('LeftUpLeg'),knee=at('LeftLeg'),foot=at('LeftFoot'),rknee=at('RightLeg');
 assert.ok(knee.z>hip.z+.05,'thigh comes forward');assert.ok(foot.z<knee.z,'shin folds back (no hyperextension)');
 assert.ok(knee.x<hip.x&&rknee.x>0,'knees stay on opposite sides');
 assert.ok(at('RightFoot').x>0&&at('RightFoot').x<at('RightUpLeg').x,'the trailing foot hangs under the pelvis');
 assert.ok(at('LeftForeArm').x<at('LeftArm').x,'left arm out to the left');assert.ok(at('RightForeArm').x>at('RightArm').x,'right arm out to the right');
 const thigh=knee.subtract(hip),shin=foot.subtract(knee);
 assert.ok(Math.acos(Vector3.Dot(thigh.normalize(),shin.normalize()))*180/Math.PI<=JUMP_ROM.kneeFlex+1e-6);
 pose.restore();
 // A clip that already bends the knee deeply: the layer only adds what is left in range.
 const leg=rig.byName['mixamorig:LeftLeg'];leg.rotationQuaternion=Quaternion.RotationAxis(new Vector3(1,0,0),110*Math.PI/180);
 pose.apply(r);
 const k2=at('LeftLeg'),f2=at('LeftFoot'),h2=at('LeftUpLeg');
 const bend=Math.acos(Vector3.Dot(k2.subtract(h2).normalize(),f2.subtract(k2).normalize()))*180/Math.PI;
 assert.ok(bend<=JUMP_ROM.kneeFlex+.5,'total knee flexion within range: '+bend);
 pose.restore();leg.rotationQuaternion=Quaternion.Identity();
 // Landing: the knees bend over a few frames, not in one.
 let landing=null,descending=Infinity;
 for(let i=0;i<200&&!landing;i++){const res=c.update(STEP,{x:0,y:0});pose.update(res,STEP);if(res.jump.phase==='land')landing=res;else if(res.jump.vy<0)descending=Math.min(descending,res.jump.tuck);}
 assert.ok(descending<.1,'the legs reach for the ground before the contact');
 assert.ok(pose.inspect().knee<JUMP_POSE.kneeLand*.6,'eases in: '+pose.inspect().knee);
 run(c,.03,{x:0,y:0},res=>pose.update(res,STEP));assert.ok(pose.inspect().knee>JUMP_POSE.kneeLand*.3);
 run(c,.4,{x:0,y:0},res=>pose.update(res,STEP));assert.ok(pose.inspect().knee<1,'eases out after the contact');
 // A strike in the air: the arms leave within armReleaseSeconds and are not touched after.
 const s=warrior();s.requestJump();run(s,.2,{x:0,y:0},res=>pose.update(res,STEP));assert.ok(pose.inspect().arms>.9);
 s.setAttackHeld(true);s.update(STEP);s.setAttackHeld(false);
 r=run(s,JUMP_POSE.armReleaseSeconds+STEP,{x:0,y:0},res=>pose.update(res,STEP));
 assert.equal(r.state,'slash');assert.equal(pose.inspect().arms,0);
 const arm=rig.byName['mixamorig:RightArm'],before=arm.rotationQuaternion.clone();pose.apply(r);
 assert.ok(arm.rotationQuaternion.equals(before),'the sword arm stays as the clip authored it');assert.ok(pose.inspect().knee>1,'the legs keep the tuck');
 pose.restore();pose.dispose();
});

test('0.2 is untouched: no jump on the controller or in the frame',()=>{
 const c=warrior({jump:false});const r=c.update(.1,{x:0,y:1});
 assert.equal(r.jump,undefined);assert.equal(r.airborne,undefined);assert.equal(c.requestJump(),false);
 assert.match(main,/if\(isV2\(\)&&world\.gameplayV03&&actor\.metadata\?\.jumpLift\)\{\r?\n\s+controller\.enableJump\(\);/);
});

// A minimal warrior skeleton: actor (scaled) → lift → Hips → legs, spine → shoulders → arms.
function fakeRig(scene){
 const actor=new TransformNode('actor',scene);actor.scaling.setAll(1.634);
 const lift=new TransformNode('lift',scene);lift.parent=actor;
 const byName={},nodes=[];
 const make=(name,parent,y,x=0)=>{const n=new TransformNode('mixamorig:'+name,scene);n.parent=parent;n.position.set(x,y,0);n.rotationQuaternion=Quaternion.Identity();byName[n.name]=n;nodes.push(n);return n;};
 const hips=make('Hips',lift,.55);
 // Facing +Z in a left-handed frame: the warrior's left is -X.
 for(const [side,x] of [['Left',-.06],['Right',.06]]){const up=make(side+'UpLeg',hips,-.03,x);const leg=make(side+'Leg',up,-.25);make(side+'Foot',leg,-.25);}
 const spine=make('Spine',hips,.08),spine2=make('Spine2',spine,.15);
 for(const [side,x] of [['Left',-.1],['Right',.1]]){const shoulder=make(side+'Shoulder',spine2,.1,x);const arm=make(side+'Arm',shoulder,0,x);const fore=make(side+'ForeArm',arm,-.18);make(side+'Hand',fore,-.18);}
 return {actor,lift,nodes,byName};
}

test('the Chain of Light carries the jump: no gravity, steering or landing while carried; let go, it falls; a high fall rolls',()=>{
 const c=warrior({stamina:true});
 c.jump.carry(2,0,3,0);
 for(let i=0;i<30;i++)c.update(STEP,{x:0,y:1,worldX:1,worldZ:0});
 assert.equal(c.jump.height,2,'the chain sets the height');assert.equal(c.jump.vx,0,'the stick does not steer it');assert.ok(c.jump.airborne);
 assert.equal(c.jump.publish(STEP).dx,0,'the chain moves the anchor itself');
 assert.equal(c.requestJump({x:0,z:1}),false,'no jump while carried');
 c.jump.carry(2,2,0,0);c.jump.uncarry();
 const stamina=c.stamina,{last}=untilLanded(c,{x:0,y:0});
 assert.equal(c.action?.state,'dodge','a fall from 2 m lands in a roll');assert.equal(c.action.breakfall,true);
 assert.equal(c.breakfallSerial,1);assert.ok(c.breakfallX>.99,'in the travel direction');assert.ok(c.stamina>=stamina-1e-9,'free of stamina');
 assert.ok(last.rollFrom!=null,'the roll moves this frame (main.js rollDirection)');
 const low=warrior();low.jump.carry(.4,0,0,0);low.jump.uncarry();untilLanded(low,{x:0,y:0});
 assert.notEqual(low.action?.state,'dodge','a low fall lands normally');assert.equal(low.breakfallSerial,0);
 // An ordinary jump never rolls, however it falls.
 const plain=warrior();plain.requestJump();untilLanded(plain,{x:0,y:0});assert.equal(plain.breakfallSerial,0);
 assert.match(main,/controller\.breakfallSerial!==breakfallSeen/,'main.js turns the roll toward the travel direction');
});
