// On and off the horse in chapter 2 (0.4, user 2026-12-23): who whistles, who gets on first, who gets off first, and that
// nothing can hang or leave somebody in the air.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {ArcRotateCamera,NullEngine,Quaternion,Scene} from '@babylonjs/core';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {bareCast} from './helpers/cast-rig.js';
import {MOUNT,createPartyMount} from '../src/v03/party/party-mount.js';
import {createRidingHorse} from '../src/v03/riding-horse.js';

const DT=1/30,flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),both=['elena','joachim'];
// blocked(p): where nobody can stand.
const makeWorld=(blocked=()=>false)=>({mapId:'great-plains',terrain:{heightAt:()=>0},navigation:{free:p=>!blocked(p),segmentClear:()=>true}});
const actorAt=(x=0,z=0)=>({position:{x,y:0,z},rotation:{y:0}});
// The distance of a point from the middle line of the horse that stands beside `foot`.
const fromHorse=(p,foot,h)=>(p.x-foot.x)*Math.cos(h)-(p.z-foot.z)*Math.sin(h)+.94;
function crew({active='elena',ally={x:1,z:-1.5,yaw:0},members=both,world=makeWorld()}={}){
 const stages=[],mount=createPartyMount({onStage:s=>stages.push(s)}).with({members,active,ally});return {mount,world,stages};
}
function ride(mount,{limit=600}={}){let n=0;while(!mount.arrived(DT)&&n++<limit)mount.approach(DT,n*DT,mount.played.yaw);let m=0;while(!mount.up(DT)&&m++<limit);return {wait:n,up:m};}

test('alone: the one who is played gets on from where they stand, in the warrior’s own time',()=>{
 for(const active of both){
  const {mount,world,stages}=crew({active,members:[active],ally:null}),plan=mount.call(world,actorAt(),0);assert.ok(plan.route);assert.equal(mount.duo,false);
  assert.deepEqual([mount.front.id,mount.front.played,plan.foot.x,plan.foot.z],[active,true,0,0]);const {wait,up}=ride(mount);assert.equal(wait,0);assert.ok(Math.abs(up*DT-MOUNT.up)<.07,'up in '+up*DT);
  assert.equal(mount.armed,active==='joachim');mount.end(true);assert.deepEqual(stages,['call','up','seated']);
 }
});
test('together: he gets on first and she follows when his leg is over, whoever whistled; she gets off first',()=>{
 for(const active of both){
  const {mount,world,stages}=crew({active}),plan=mount.call(world,actorAt(),0);assert.ok(plan.route&&mount.duo);
  assert.equal(mount.front.id,'joachim');assert.equal(mount.rear.id,'elena');assert.equal(mount.played.id,active);
  // Whoever whistled need not walk: she is beside the place already, he stands on it.
  const at={x:mount.played.x,z:mount.played.z};let n=0;while(!mount.arrived(DT)&&n++<200)mount.approach(DT,n*DT,mount.played.yaw);
  assert.ok(n*DT<MOUNT.patience.arrive+.1);assert.ok(flat(mount.played,at)<.01,active+' stayed');assert.ok(flat(mount.front,plan.foot)<.01);
  assert.ok(fromHorse(mount.rear,plan.foot,mount.heading)>1.5,'she is clear of his leg');
  let time=0,first=null;while(time<8){time+=DT;const done=mount.up(DT);if(mount.rear.t>0&&first===null){first=mount.front.t;assert.ok(first>=MOUNT.follow);assert.ok(mount.rear.still>=MOUNT.plant,'both her feet stand before one goes into the iron');assert.ok(flat(mount.rear,plan.foot)<=MOUNT.back+.01);}if(done)break;}
  assert.ok(first!==null);assert.deepEqual([mount.front.t,mount.rear.t,mount.iron],[1,1,0]);assert.ok(time<=MOUNT.up*2+.35,'both up in '+time.toFixed(2));mount.end(true);assert.equal(mount.on,false);

  const down=mount.leaveSaddle(world,{x:5,z:5},.4);assert.ok(down.landing&&down.route);assert.deepEqual([mount.front.t,mount.rear.t],[1,1]);time=0;let order=null,stirred=false;
  while(time<8){time+=DT;const done=mount.down(DT);if(mount.front.t<1&&order===null)order=mount.rear.t;if(!stirred&&mount.rear.t<1){stirred=true;assert.equal(mount.room,1,'his sheath has swung out of her way first');}
   // His boot comes round her side of the horse from here on.
   if(mount.front.t<.72)assert.ok(fromHorse(mount.rear,down.landing,.4)>1.5,'she has stepped away: '+fromHorse(mount.rear,down.landing,.4));if(done)break;}
  assert.equal(order,0,'he waits until she stands');assert.ok(time<=MOUNT.down*2+.6,'both down in '+time.toFixed(2));assert.ok(flat(mount.front,mount.rear)>.8);assert.ok(flat(mount.front,down.landing)<.01);
  mount.end();assert.deepEqual(stages,['call','up','near','follow','seated','down','aside','last','off']);
 }
});
test('no wait lasts: somebody who cannot arrive is there after the time given',()=>{
 const {mount,world}=crew({active:'elena',ally:{x:-3,z:-4,yaw:0}}),plan=mount.call(world,actorAt(),0);let n=0;
 // He never moves (approach is not called): the climb begins all the same, from the place he was to reach.
 while(!mount.arrived(DT)&&n<900)n++;assert.ok(n*DT<=MOUNT.patience.arrive+.1);assert.ok(flat(mount.front,plan.foot)<.01);
 let held=0;const other=crew({active:'joachim',ally:{x:-3,z:-1,yaw:0}}),way=other.mount.call(other.world,actorAt(),0);while(other.mount.hold(DT,way.route)&&held<900)held++;assert.ok(held*DT<=MOUNT.patience.hold+.1);
});
test('the horse waits out of sight while somebody still crosses its way, and not when nobody does',()=>{
 const right=crew({active:'joachim',ally:{x:-4,z:-3,yaw:0}}),plan=right.mount.call(right.world,actorAt(),0),h=right.mount.heading;
 const across=(right.mount.rear.x-plan.foot.x)*Math.cos(h)-(right.mount.rear.z-plan.foot.z)*Math.sin(h);
 const start={points:[plan.route.end,plan.route.end]};assert.equal(right.mount.hold(DT,start),across<=-.25);
 const alone=crew({members:['elena'],ally:null});const p=alone.mount.call(alone.world,actorAt(),0);assert.equal(alone.mount.hold(DT,p.route),false);
});
test('she called where there is no room beside her: she steps aside after the whistle and he gets on where she stood',()=>{
 // Free: her own place and what is out from the horse; the places the horse would need for the easy way are not.
 const world=makeWorld(p=>p.x<-1.75&&p.z>-9),{mount}=crew({active:'elena',world}),plan=mount.call(world,actorAt(),0);assert.ok(plan,'there is a way');
 for(let i=0;i<90&&!mount.arrived(DT);i++)mount.approach(DT,i*DT,mount.played.yaw);assert.ok(flat(mount.front,plan.foot)<.01);assert.ok(flat(mount.rear,plan.foot)>.8);
});
test('broken off at any moment, both stand on the ground and not inside each other',()=>{
 for(const active of both)for(const stop of [.05,.4,1.0,1.4,1.7,2.4,2.9]){
  const {mount,world,stages}=crew({active});mount.call(world,actorAt(),0);while(!mount.arrived(DT))mount.approach(DT,1,mount.played.yaw);for(let t=0;t<stop;t+=DT)mount.up(DT);
  const at={x:mount.played.x,z:mount.played.z};mount.end();assert.equal(mount.on,false);assert.equal(stages.at(-1),'off');assert.deepEqual([mount.front.t,mount.rear.t],[0,0]);assert.ok(flat(mount.played,at)<.4);assert.ok(flat(mount.front,mount.rear)>.7,`${active} ${stop}: ${flat(mount.front,mount.rear)}`);
  mount.leaveSaddle(world,{x:0,z:0},0);for(let t=0;t<stop;t+=DT)mount.down(DT);mount.end();assert.ok(flat(mount.front,mount.rear)>.7,`down ${active} ${stop}: ${flat(mount.front,mount.rear)}`);
 }
});

// ---- with the horse (riding-horse.js) ----
function stable({partner}={}){
 const {document:doc}=parseHTML('<html lang="en"><body><main id="app"><div class="top-actions"></div><button id="attack-button"></button></main></body></html>'),root=doc.getElementById('app');
 const slot=new Map([['v03:stable:horse','1']]),world=makeWorld(),saddle={position:new Vector3(),rotation:new Vector3(),parent:{computeWorldMatrix:()=>Matrix.IdentityReadOnly},isDisposed:()=>false},horse={position:new Vector3()};
 const actor={position:{x:0,y:0,z:0},rotation:{y:0},metadata:{saddleOffset:saddle},getChildMeshes:()=>[]};let alive=true;const notices=[];
 const ride=createRidingHorse({root,world,player:()=>actor,partner,storage:{getItem:k=>slot.get(k),setItem:(k,v)=>slot.set(k,v)},ridingAllowed:()=>true,riderAlive:()=>alive,forwardYaw:()=>0,tell:text=>notices.push(text),
  pose:()=>({ready:true,hips:{computeWorldMatrix(){},get absolutePosition(){return new Vector3(0,1+saddle.position.y,0);}},apply(){}}),
  makeHorse:()=>({ready:Promise.resolve({}),play(){},saddleContactToRef(v){v.set(0,1.48,0);return true;},speed(){},place(){},dispose(){}})});
 ride.updateAvailability();const button=root.querySelector('.v03-ride-toggle'),run=(until,limit=900)=>{let n=0;while(!until()&&n++<limit)ride.afterMove({state:'idle'},0,DT);assert.ok(until(),'reached after '+n);return n*DT;};
 return {ride,actor,world,button,run,notices,die:()=>{alive=false;}};
}
function together(active){
 const mount=createPartyMount(),ally={x:1,z:-1.5,yaw:0};return {mount,partner:()=>mount.with({members:both,active,ally})};
}
test('with the horse: both up, both down, and the unseen warrior ends where the played one stands',async()=>{
 for(const active of both){
  const {mount,partner}=together(active),h=stable({partner});await h.button.onclick();assert.equal(h.ride.phase,'approaching');assert.ok(h.ride.crew===mount&&h.ride.locksRider);
  h.run(()=>h.ride.phase==='mounting');assert.equal(h.ride.active,false);// The camera goes up with the one who is played: never back, never in one step.
  let raised=0;const up=h.run(()=>{const now=h.ride.raised;assert.ok(now>=raised-1e-9&&now-raised<.09,active+' raised '+raised+' > '+now);raised=now;return h.ride.active;});assert.equal(raised,1);assert.ok(up<MOUNT.up*2+.3,'up '+up);assert.equal(h.ride.crew,null);assert.equal(mount.on,false);
  const saddle={x:h.actor.position.x,z:h.actor.position.z};await h.button.onclick();assert.equal(h.ride.phase,'dismounting');assert.ok(h.ride.locksRider);const down=h.run(()=>h.ride.phase==='departing');assert.ok(down<MOUNT.down*2+.7,'down '+down);
  assert.ok(flat(h.actor.position,mount.played)<.001);assert.ok(Math.abs(h.actor.rotation.y-mount.played.yaw)<1e-9);assert.ok(flat(h.actor.position,saddle)>.8);assert.equal(h.ride.crew,null);assert.ok(!h.ride.locksRider);
  h.run(()=>h.ride.phase==='on-foot');h.ride.dispose();
 }
});
test('a hit, a capture, a second press, a told scene: the horse goes and nobody is left in the crew',async()=>{
 for(const active of both)for(const [name,until,act] of [
  ['press again',h=>h.ride.phase==='approaching',h=>h.button.onclick()],['hit on the way up',h=>h.ride.crew?.front.t>.5,h=>h.ride.playerDamaged({})],['captured while she climbs',h=>h.ride.crew?.rear.t>.5,h=>h.ride.playerCaptured()],
  ['a scene',h=>h.ride.crew?.rear.t>.2,h=>h.ride.leave()],['walked off',h=>h.ride.phase==='approaching',h=>{h.actor.position.x+=1;h.ride.afterMove({state:'walk'},1,DT);}]]){
  const {mount,partner}=together(active),h=stable({partner});await h.button.onclick();h.run(()=>until(h));await act(h);
  assert.equal(h.ride.crew,null,name);assert.equal(mount.on,false,name);assert.equal(h.ride.active,false,name);assert.ok(!h.ride.locksRider,name);assert.equal(h.actor.position.y,0,name);assert.ok(flat(mount.front,mount.rear)>.7,name);h.ride.dispose();
 }
});
test('on the way down too: whoever is hit stands where they were landing',async()=>{
 for(const active of both)for(const wait of [.2,1.0,1.8,2.4]){
  const {mount,partner}=together(active),h=stable({partner});await h.button.onclick();h.run(()=>h.ride.active);await h.button.onclick();for(let t=0;t<wait;t+=DT)h.ride.afterMove({state:'idle'},0,DT);
  assert.equal(h.ride.phase,'dismounting');h.ride.playerDamaged({});assert.equal(h.ride.phase,'on-foot');assert.equal(h.ride.crew,null);assert.ok(flat(h.actor.position,mount.played)<.001);assert.ok(flat(mount.front,mount.rear)>.7);h.ride.dispose();
 }
});
test('no crew: the warrior gets on and off as she always did',async()=>{
 const h=stable();await h.button.onclick();const at={...h.actor.position};assert.equal(h.ride.crew,null);h.run(()=>h.ride.phase==='mounting');assert.deepEqual({...h.actor.position},at);
 h.ride.afterMove({state:'idle'},0,DT);assert.equal(h.ride.raised,0,'her camera changes when she sits, as before');
 const up=h.run(()=>h.ride.active);assert.ok(Math.abs(up-1.45)<.08);await h.button.onclick();const down=h.run(()=>h.ride.phase==='departing');assert.ok(Math.abs(down-1.30)<.08);h.ride.dispose();
});

test('the character window of a rider: they stand on the ground, whole, and sit again joint for joint afterwards',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);t.after(()=>{scene.dispose();engine.dispose();});
 for(const [id,height] of [['apprentice-elena',1.6],['joachim',1.8]]){
  const body=createPartyBody({world:{scene},id,height,makeWorld:(w,spec)=>createDirectCastWorld(w,spec,bareCast)});await body.load();body.show(true);body.at(0,0,0,.7);body.play('Idle_Stand');body.pose(1/60);
  const node=name=>body.rig.joint(name).node,at=name=>node(name).getAbsolutePosition().clone();
  // Up in the saddle: the seat high, both legs drawn up.
  body.root.position.y=.9;for(const side of ['Left','Right'])node(side+'UpLeg').rotationQuaternion.multiplyInPlace(Quaternion.RotationAxis(Vector3.Right(),1.2));
  for(let i=0;i<12;i++){body.root.getDescendants(false).forEach(n=>n.computeWorldMatrix?.(true));body.record.cloth?.update(1/60);}
  const all=()=>body.rig.joints.flatMap(({node:n})=>[...n.rotationQuaternion.asArray(),...n.position.asArray()]),before=all(),place=body.root.position.clone();let first=null;
  for(let round=0;round<2;round++){
   const said=body.stood(3,0,4,-.4,()=>{
    for(const n of ['LeftFoot','RightFoot']){const p=at(n);assert.ok(p.y>.02&&p.y<.2,`${id} ${n} ${p.y}`);assert.ok(Math.hypot(p.x-3,p.z-4)<.45);}
    assert.ok(at('Head').y>height*.80,id+' head '+at('Head').y);assert.ok(at('LeftLeg').y>height*.2&&at('LeftLeg').y<height*.36,id+' knee');
    if(first)assert.deepEqual(all(),first,'the same picture each time');else first=all();return 'drawn';});
   assert.equal(said,'drawn');assert.deepEqual(all(),before);assert.ok(body.root.position.equals(place));
  }
  assert.throws(()=>body.stood(0,0,0,0,()=>{throw new Error('lost');}),/lost/);assert.deepEqual(all(),before,'also when the picture fails');body.dispose();
 }
});
