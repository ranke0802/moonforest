import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '@babylonjs/core';
import {VillageNavigation} from '../src/village-navigation.js';
import {heavyImpacts} from '../src/v03/heavy-impact.js';
import {WolfV02AirReaction} from '../src/wolf-v02-air-reaction.js';
import {WOLF_V02_AIR_REACTION} from '../src/wolf-v02-spec.js';

const wall={id:'home-03-0',shape:'box',halfWidth:3,halfDepth:.02,radius:3.01,height:4,x:0,z:1,yaw:0};
function fixture(kind='goblin',obstacles=[]){
  const events=[],contacts=[],navigation=new VillageNavigation(obstacles),opponents=[];
  const world={mapId:'village',ground:{},heavyImpacts,navigation,destruction:{bodyImpact:hit=>events.push(hit)},onHeavyBodyContact:point=>contacts.push(point)};
  const foe={kind,radius:.34,active:true,actor:{position:new Vector3(),rotation:new Vector3()},world,
    brain:{mode:'hit',hp:200},knockVelocity:new Vector3(),combat:{impactOpponents:()=>opponents}};
  opponents.push(foe);return {world,foe,events,contacts,opponents};
}
const forward={x:0,z:1},step=(e,n,dt)=>{for(let i=0;i<n;i++)heavyImpacts.update(e,dt);};
test('mass sets free travel; at both 30 and 60Hz the first thin wall receives one identical contact and speed',()=>{
  for(const [kind,mass] of [['gray-wolf',30],['hobgoblin-boss',200]]){
    const {foe}=fixture(kind);assert.ok(heavyImpacts.begin(foe,forward,4));step(foe,30,1/30);
    assert.ok(Math.abs(foe.actor.position.z-.225*10*Math.sqrt(47/mass))<1e-6);
    assert.equal(heavyImpacts.begin(foe,forward,4),false);
  }
  const speeds=[];
  for(const fps of [10,30,60,144]){
    const {foe,events,contacts}=fixture('goblin',[wall]);heavyImpacts.begin(foe,forward,1);step(foe,fps,1/fps);
    assert.equal(events.length,1);assert.equal(contacts.length,1);assert.equal(events[0].obstacle,wall);
    assert.ok(Math.abs(foe.actor.position.z-(.98-.34-.002))<1e-6);
    speeds.push(events[0].strength);
  }
  assert.ok(Math.max(...speeds)-Math.min(...speeds)<1e-6);
});
test('low debris can be cleared through the real navigator; a removed wall never receives another impact',()=>{
  const low={...wall,id:'rubble:stone',z:1.2,height:.19},tall={...wall,id:'standing',z:2.05};
  const {foe,events,world}=fixture('fox',[low,tall]);
  const advance=()=>{
    for(let i=0;i<30;i++){
      const from=foe.actor.position.clone();heavyImpacts.update(foe,1/60);
      world.navigation.constrain(foe.actor.position,from,foe.radius,20,foe.impactFlight?.over);
    }
  };
  heavyImpacts.begin(foe,forward,1);advance();assert.deepEqual(events.map(h=>h.obstacle.id),['standing']);
  world.navigation=new VillageNavigation([low]);foe.actor.position.setAll(0);
  heavyImpacts.begin(foe,forward,2);advance();assert.ok(foe.actor.position.z>3.36);
  assert.equal(events.length,1);
});
test('first living monster absorbs travel before a wall, takes recoil without damage; dead and held foes cannot launch',()=>{
  const {foe,world,opponents,events,contacts}=fixture('fox',[wall]);
  const struck=fixture('hobgoblin-boss').foe;struck.world=world;struck.actor.position.z=.8;opponents.push(struck);
  heavyImpacts.begin(foe,forward,8);step(foe,30,1/60);
  assert.equal(events.length,0);assert.equal(contacts.length,1);
  assert.ok(foe.actor.position.z<.13);assert.ok(struck.knockVelocity.z>0);assert.equal(struck.brain.hp,200);
  for(const setup of [e=>{e.brain.hp=0;},e=>{e.storyHold=true;},e=>{e.externalHold=2;},e=>{e.grab={active:true};},e=>{e.brain.unflinching=true;},e=>{e.kind='elena';}]){
    const {foe:e}=fixture();setup(e);assert.equal(heavyImpacts.begin(e,forward,9),false);
  }
  for(const invalidate of [e=>{e.world.ground={};},e=>{e.world.mapId='witch-cave';},e=>{e.brain.hp=0;},e=>{e.externalHold=1;},e=>{e.storyHold=true;},e=>{e.brain={hp:60};}]){
    const {foe:e,events:h}=fixture('goblin',[wall]);heavyImpacts.begin(e,forward,6);invalidate(e);step(e,60,1/60);
    assert.equal(e.actor.position.z,0);assert.equal(e.impactFlight,null);assert.equal(h.length,0);
  }
});
test('the native wolf animation keeps its lift, stops its own horizontal curve at first impact and cannot resume it at touchdown',()=>{
  for(const variant of ['v03','independent','v02']){
    const swept=variant==='v03';
    const {foe,events}=fixture('gray-wolf',[wall]);
    foe.config={catalog:[{name:WOLF_V02_AIR_REACTION,endpointModelGlTF:{headMinusPelvis:[0,0,1]}}]};
    if(swept)heavyImpacts.begin(foe,forward,3);else if(variant==='v02')delete foe.world.heavyImpacts;
    const native=new WolfV02AirReaction(foe);foe.brain.state=WOLF_V02_AIR_REACTION;native.begin(new Vector3(0,0,-1),null,0);
    let peak=0;for(let i=0;i<60;i++){foe.brain.time=i/60;native.applyMotion();peak=Math.max(peak,native.height);}
    assert.ok(peak>.44);assert.equal(native.height,0);assert.equal(events.length,Number(swept));
    assert.ok(Math.abs(foe.actor.position.z-(swept?.638:1.65))<1e-5);
  }
});
