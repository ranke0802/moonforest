// Living cast (2026-11-19): idle fidgets, strolling around home, stopping for
// the player, and turning the whole body toward a conversation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createCastVisuals,CAST_PROFILES} from '../src/v03/cast-models.js';
import {NullEngine,Scene,FreeCamera,Vector3} from '@babylonjs/core';
import {AmbientView} from '../src/ambient-view.js';

// These are about the villagers who share the residents' runtime (loadRuntime below): the innkeeper stands for them, with the model she shared until 2026-12-28 (cast-direct.js newResidents).
globalThis.moonforestResidentHeads=false;
function harness(){
 const observers=[];let clock=0;
 const scene={isDisposed:false,onBeforeRenderObservable:{add(fn){observers.push(fn);return fn;},remove(fn){observers.splice(observers.indexOf(fn),1);}}};
 const records=new Map(),samples=[];
 const npc={
  async add(assetId,{instanceId}){
   const root={position:{x:0,y:0,z:0,copyFromFloats(x,y,z){this.x=x;this.y=y;this.z=z;}},rotationQuaternion:{y:0,w:1,copyFromFloats(x,y,z,w){this.y=y;this.w=w;}},computeWorldMatrix(){}};
   records.set(instanceId,{ready:true,entry:{geometry:{clipDurations:{Idle_Stand:9,Casual_Walk:4.2,Talk_with_Hands_Open:4,Stand_and_Chat:5,Agree_Gesture:13,Listening_Gesture:9}}},sampler:{sample(list){samples.push(list.map(row=>row.clipId).join('+'));}},encounter:{actor:root,asset:{transformNodes:[]}}});
  },
  get:id=>records.get(id),remove(){},setTransform(){},
 };
 const visuals=createCastVisuals({getWorld:()=>({scene}),loadRuntime:()=>npc,now:()=>clock});
 const step=(seconds,dt=.05)=>{for(let t=0;t<seconds;t+=dt){clock+=dt*1000;for(const fn of observers.slice())fn();}};
 return {scene,visuals,step,samples,records};
}
const settle=()=>new Promise(resolve=>setTimeout(resolve,0));

test('off-camera village walk keeps time and renders the current foot phase on the first frame back',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine),cam=new FreeCamera('test',new Vector3(0,1,-18),scene);
 t.after(()=>{scene.dispose();engine.dispose();});
 const random=Math.random;Math.random=()=>.1;t.after(()=>{Math.random=random;});
 const look=front=>cam.setTarget(new Vector3(0,1,front?0:-40)),rows=[];
 for(const optimized of [false,true]){
  const h=harness();h.scene.activeCamera=cam;
  // Missing light information takes the old, conservative distance-only path.
  h.scene.shadowsEnabled=optimized?false:true;
  const v=h.visuals(h.scene,'innkeeper');v.place(0,0,0,0);await v.settled;
  let moves=0;v.roam({radius:40,free:()=>true,heightAt:()=>{moves++;return 0;}});
  const frame=()=>{cam.getViewMatrix();cam.getProjectionMatrix();h.step(.016667,.016667);};
  look(true);for(let i=0;i<1000&&v.position.z<.7;i++)frame();
  assert.ok(v.position.z>=.7);
  const start={...v.position},data=[];
  for(let second=0;second<10;second++){
   look(second<2||second>=7);
   const prev=moves,samples=h.samples.length;
   for(let i=0;i<60;i++){
    frame();
    if(second===7&&i===0&&optimized){
     assert.ok(h.samples.length>samples);assert.match(h.samples.at(-1),/Casual_Walk/);
     const root=[...h.records.values()][0].encounter.actor;
     assert.equal(root.position.z,v.position.z);
    }
   }
   data.push({logic:moves-prev,pose:h.samples.length-samples});
  }
  assert.ok(Math.abs(Math.hypot(v.position.x-start.x,v.position.z-start.z)-.95*10)<.06);
  rows.push(data);v.dispose();
 }
 assert.equal(rows[1][3].logic,2);assert.equal(rows[1][3].pose,0);
 assert.ok(rows[0][3].logic>15);t.diagnostic('castAB '+JSON.stringify(rows));
});

test('keep the moving pose when only its projected shadow could reach the view',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),cam=new FreeCamera('test',new Vector3(0,2,0),scene);
 try{
  cam.setTarget(new Vector3(0,2,10));
  const world={scene,lighting:{key:{direction:new Vector3(0,-1,0)}}},view=new AmbientView();
  view.prepare(world);assert.equal(view.hidden(15,2,5,2),true);
  world.lighting.key.direction.set(-1,-.05,0);view.prepare(world);
  assert.equal(view.hidden(15,2,5,2),false);
 }finally{scene.dispose();engine.dispose();}
});

test('a roaming actor strolls within its radius and plays the walk',async t=>{
 // Seeded: walks and fidgets are random draws, and an unlucky minute had no fidget (CI 2026-11-20).
 let seed=7;const random=Math.random;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);t.after(()=>{Math.random=random;});
 const h=harness(),v=h.visuals(h.scene,'innkeeper',{id:'innkeeper'});
 v.place(10,0,10,0);await settle();await settle();
 v.roam({radius:2,free:()=>true,heightAt:()=>0,player:()=>({x:100,y:0,z:100})});
 let moved=0,far=0;for(let i=0;i<60;i++){h.step(1);const p=v.position;moved=Math.max(moved,Math.hypot(p.x-10,p.z-10));far=Math.max(far,Math.hypot(p.x-10,p.z-10));}
 assert.ok(moved>.3,'it walked somewhere');assert.ok(far<=2.05,'and stayed near home');
 assert.ok(h.samples.some(s=>s.includes('Casual_Walk')),'with the walk clip');
 assert.ok(h.samples.some(s=>/Stand_and_Chat|Agree_Gesture|Listening_Gesture/.test(s)),'and an idle fidget now and then');
});
test('the player close by stops the stroll; a conversation turns the body',async()=>{
 const h=harness(),v=h.visuals(h.scene,'innkeeper',{id:'innkeeper'});
 v.place(0,0,0,0);await settle();await settle();
 const player={x:2,y:0,z:0};
 v.roam({radius:2,free:()=>true,heightAt:()=>0,player:()=>player});
 // position is one reused point per actor (2026-12-02): copy it to compare two moments.
 h.step(20);const a={...v.position};h.step(5);const b={...v.position};
 assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<1e-6,'stands still while the player is near');
 v.talk(true,()=>player);h.step(2);
 const record=[...h.records.values()][0],q=record.encounter.actor.rotationQuaternion,yaw=2*Math.atan2(q.y,q.w);
 assert.ok(Math.abs(yaw-Math.PI/2)<.1,'faces the player (+x)');
 assert.match(h.samples.at(-1),/Talk_with_Hands_Open|Listening_Gesture/);
});

test('a cast visual says when its model is on stage; a failed load settles too',async()=>{
 const h=harness(),v=h.visuals(h.scene,'innkeeper',{id:'innkeeper'});
 let done=false;v.settled.then(()=>{done=true;});
 await settle();assert.equal(done,false,'it waits for its place');
 v.place(1,0,1,0);await v.settled;assert.equal(done,true);assert.equal(h.records.size,1);
 const scene=h.scene,broken=createCastVisuals({getWorld:()=>({scene}),loadRuntime:()=>({async add(){throw new Error('offline');},get(){},remove(){},setTransform(){}}),fallback:()=>({place(){},dispose(){}})});
 const warn=console.warn;console.warn=()=>{};
 try{const lost=broken(scene,'innkeeper',{id:'lost'});lost.place(0,0,0,0);await lost.settled;lost.dispose?.();}finally{console.warn=warn;}
});

// 2026-12-09, user: the innkeeper, the grandmother and the herbalist "move grotesquely". Agree_Gesture
// raises both arms to shoulder height twice in 13 s and nods through 46 degrees (measured on the models);
// and with the player standing close a fidget never ended, because the close branch returns before the
// next choice.
test('the three women do not fidget with the arm-raising clip; a fidget is made once, also with the player close',async t=>{
 for(const role of ['elder','innkeeper','herbalist']){
  assert.ok(!CAST_PROFILES[role].fidgets.includes('Agree_Gesture'),role);
  assert.ok(!CAST_PROFILES[role].talk.includes('Agree_Gesture'),role);
 }
 const random=Math.random;Math.random=()=>0;t.after(()=>{Math.random=random;});// every choice is a fidget, the first of the pool
 const h=harness(),v=h.visuals(h.scene,'innkeeper',{id:'innkeeper'});
 v.place(10,0,10,0);await settle();await settle();
 const player={x:100,y:0,z:100};
 v.roam({radius:2,free:()=>false,heightAt:()=>0,player:()=>player});// nowhere to stroll: it stays and fidgets
 h.step(2.5);
 assert.ok(h.samples.at(-1).includes('Listening_Gesture'),'the fidget began: '+h.samples.at(-1));
 player.x=10.8;player.z=10.6;// the player walks up and stands there
 const before=h.samples.length;h.step(30);
 const after=h.samples.slice(before),tail=after.slice(-100);
 assert.ok(after.some(s=>s==='Listening_Gesture'),'the gesture plays through');
 assert.ok(tail.every(s=>s==='Idle_Stand'),'then the actor stands, however long the player stays: '+[...new Set(tail)].join(','));
 // One pass only: the gesture clip is not sampled again after the first return to the idle.
 const firstIdle=after.indexOf('Idle_Stand');
 assert.ok(firstIdle>0&&after.slice(firstIdle).every(s=>s==='Idle_Stand'));
});

test('nearby and talking NPCs step-turn with Casual_Walk instead of sliding feet in Idle_Stand, and keep feet planted for small angles',async()=>{
 const h=harness(),v=h.visuals(h.scene,'youth',{id:'youth'});
 v.place(0,0,0,0);await settle();await settle(); // facing +Z (yaw=0)
 // Player stands slightly off-center (~14 deg): feet stay planted in Idle_Stand, yaw does not slide
 const player={x:0.5,y:0,z:2};
 v.roam({radius:2,free:()=>false,heightAt:()=>0,player:()=>player});
 h.step(1.5);
 const record=[...h.records.values()][0];
 const yawOf=()=>2*Math.atan2(record.encounter.actor.rotationQuaternion.y,record.encounter.actor.rotationQuaternion.w);
 assert.ok(Math.abs(yawOf())<1e-4,'small angle uses head gaze without sliding boots');
 assert.equal(h.samples.at(-1),'Idle_Stand');

 // Player moves behind/beside (+X, -Z, ~135 deg): NPC steps around with Casual_Walk until aligned, then returns to Idle_Stand
 const startIdx=h.samples.length;
 player.x=1.5;player.z=-1.5;
 h.step(2.5);
 const duringTurn=h.samples.slice(startIdx);
 assert.ok(duringTurn.some(s=>s.includes('Casual_Walk')),'wide proximity turn plays Casual_Walk step animation');
 assert.equal(duringTurn.at(-1),'Idle_Stand','settles back to Idle_Stand once facing player');
 assert.ok(Math.abs(yawOf()-Math.atan2(1.5,-1.5))<.12,'faces the player after stepping around');
});
test('a story walker goes round whoever stands in the way, to the end of it (0.4: Jeffrey on his way home between the two of them)',async()=>{
 const h=harness(),v=h.visuals(h.scene,'youth');v.place(0,0,0,0);await v.settled;
 const people=[[0,4,.8],[.3,6.6,.8]],around=list=>{people.forEach((p,i)=>{list[i*3]=p[0];list[i*3+1]=p[1];list[i*3+2]=p[2];});return people.length;};
 v.walkTo(0,12,{yaw:0,speed:4.2,via:[{x:0,z:4},{x:0,z:8}],around});let least=Infinity,side=0;
 for(let i=0;i<120&&v.walking;i++){h.step(.05);for(const [x,z] of people)least=Math.min(least,Math.hypot(v.position.x-x,v.position.z-z));side=Math.max(side,Math.abs(v.position.x));}
 assert.ok(least>.77,'through somebody: '+least);assert.ok(side<2.2,'far round: '+side);assert.equal(v.walking,false);assert.ok(Math.hypot(v.position.x,v.position.z-12)<.2,JSON.stringify(v.position));
 // Where he is going somebody stands: beside them is there.
 people.length=0;people.push([0,20,.8]);v.walkTo(0,20,{yaw:0,speed:4.2,around});for(let i=0;i<120&&v.walking;i++)h.step(.05);const d=Math.hypot(v.position.x,v.position.z-20);assert.equal(v.walking,false);assert.ok(d>.77&&d<1.2,'stops at '+d);
 // Another walk without it is a straight one, as every other villager's.
 v.walkTo(0,24,{yaw:0,speed:4.2});for(let i=0;i<120&&v.walking;i++)h.step(.05);assert.ok(Math.abs(v.position.z-24)<.2);
});

// User 2026-12-25: "캐릭터들이 이동할 때 서로 관통함". Whoever walks knows of everybody else (story.js othersOf), whichever way they go.
test('two residents on their way go round each other: head on, across, from behind, and past one who stands; all of them arrive',async()=>{
 for(const [name,a,b,pace] of [['head on',[[0,0],[0,14]],[[0,14],[0,0]],1.9],['across',[[-6,6],[6,6]],[[0,0],[0,12]],1.9],['from behind',[[0,0],[0,16]],[[0,2.2],[0,15]],.9],['past one who stands',[[0,0],[0,14]],[[.1,7],null],0]]){
  const h=harness(),one=h.visuals(h.scene,'innkeeper'),two=h.visuals(h.scene,'chief');one.place(a[0][0],0,a[0][1],0);two.place(b[0][0],0,b[0][1],0);await one.settled;await two.settled;
  const of=other=>(list,n)=>{const p=other.position;list[n*3]=p.x;list[n*3+1]=p.z;list[n*3+2]=.72;return n+1;};one.people(of(two));two.people(of(one));
  one.walkTo(...a[1],{yaw:0,speed:1.9});if(b[1])two.walkTo(...b[1],{yaw:0,speed:pace});
  let least=9;for(let i=0;i<60*40&&(one.walking||two.walking);i++){h.step(.0167,.0167);least=Math.min(least,Math.hypot(one.position.x-two.position.x,one.position.z-two.position.z));}
  assert.ok(least>.66,name+': '+least.toFixed(2)+' m between them');assert.equal(one.walking||two.walking,false,name+': still walking');
  assert.ok(Math.hypot(one.position.x-a[1][0],one.position.z-a[1][1])<1.1,name);if(b[1])assert.ok(Math.hypot(two.position.x-b[1][0],two.position.z-b[1][1])<1.1,name);
 }
});
