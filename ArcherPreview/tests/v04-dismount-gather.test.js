// What is done with the hands is done on foot (user 2026-12-28: "말탄상태에서 꽃 획득시 모션 없이 획득됨. 이때 내려서 꽃 채집하게 해줘"): they get down, she kneels and takes the herb,
// it goes into her bag, and the horse has waited. And the first time they ride it is Joachim who whistles.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {Matrix,Quaternion,TransformNode,Vector3} from '@babylonjs/core';
import {createPartyMount,MOUNT} from '../src/v03/party/party-mount.js';
import {createPartyGather,GATHER} from '../src/v03/party/party-gather.js';
import {createRidingHorse} from '../src/v03/riding-horse.js';
import {HINGES,bonesOf} from '../src/v03/joint-settle.js';
import {createMeter,flips,over} from './helpers/joint-angles.js';
import {partyStage} from './helpers/party-stage.js';
import {createChapter2,useFrameClock} from './helpers/chapter2-fixture.js';

const DT=1/30,flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),both=['elena','joachim'];
const quiet=t=>{const real=console.warn;console.warn=(...a)=>{if(!/unavailable|skipped/.test(String(a[0])))real(...a);};t.after(()=>{console.warn=real;});};
const plain=()=>({mapId:'great-plains',terrain:{heightAt:()=>0},navigation:{free:()=>true,segmentClear:()=>true}});
function stable({partner=()=>null,active='elena'}={}){
 const {document:doc}=parseHTML('<html lang="ko"><body><main id="app"><div class="top-actions"></div><button id="attack-button"></button></main></body></html>'),root=doc.getElementById('app');
 const slot=new Map([['v03:stable:horse','1']]),world=plain(),saddle={position:new Vector3(),rotation:new Vector3(),parent:{computeWorldMatrix:()=>Matrix.IdentityReadOnly},isDisposed:()=>false};
 const actor={position:{x:0,y:0,z:0},rotation:{y:0},metadata:{saddleOffset:saddle},getChildMeshes:()=>[]},made=[],sounds=[];
 const ride=createRidingHorse({root,world,player:()=>actor,partner,storage:{getItem:k=>slot.get(k),setItem:(k,v)=>slot.set(k,v)},ridingAllowed:()=>true,forwardYaw:()=>0,tell(){},audio:{play:name=>{sounds.push(name);}},
  pose:()=>({ready:true,hips:{computeWorldMatrix(){},get absolutePosition(){return new Vector3(0,1+saddle.position.y,0);}},apply(){}}),
  makeHorse:()=>{const horse={at:null,ready:Promise.resolve({}),play(){},saddleContactToRef(v){v.set(0,1.48,0);return true;},speed(){},place(x,z,yaw){horse.at={x,z,yaw};},dispose(){horse.gone=true;}};made.push(horse);return horse;}});
 ride.updateAvailability();const button=root.querySelector('.v03-ride-toggle');
 const run=(until,limit=900,each=null)=>{let n=0;while(!until()&&n++<limit){ride.afterMove({state:'idle'},0,DT);each?.();}assert.ok(until(),'reached after '+n);return n*DT;};
 return {ride,actor,world,button,run,made,sounds};
}
const crewed=(options={})=>{const mount=createPartyMount(),ally={x:1,z:-1.5,yaw:0};return {mount,ally,partner:()=>mount.with({members:both,active:'elena',ally,...options})};};

test('the first time Joachim whistles, though it is her who is played: he stands while he does, then goes to where he gets on',async()=>{
 const {mount,partner}=crewed({herald:true}),h=stable({partner});await h.button.onclick();assert.equal(mount.whistler,mount.front);assert.equal(mount.whistler.id,'joachim');assert.equal(mount.played.id,'elena');
 const from={x:mount.front.x,z:mount.front.z},her={x:mount.rear.x,z:mount.rear.z};let time=0,left=null;
 h.run(()=>h.ride.phase==='mounting',900,()=>{time+=DT;if(left===null&&flat(mount.front,from)>.03)left=time;});assert.ok(left>=MOUNT.whistle-.05,'he walks after the whistle: '+left);assert.ok(time<7,'and it does not take long: '+time);
 assert.ok(flat(mount.rear,her)<2);h.run(()=>h.ride.active);h.ride.dispose();
 const usual=crewed();const later=stable({partner:usual.partner});await later.button.onclick();assert.equal(usual.mount.whistler.id,'elena','after that whoever is played');later.ride.dispose();
});
test('off for something done by hand, the horse stands and waits; they walk back to it and ride on from that very place',async()=>{
 const {mount,ally,partner}=crewed(),h=stable({partner});await h.button.onclick();h.run(()=>h.ride.active);ally.x=21.5;ally.z=2;h.actor.position.x=20;h.actor.position.z=5;h.actor.rotation.y=.6;h.ride.afterMove({state:'idle'},0,DT);
 const down=h.ride.getDown({wait:true});let stood=null;void down.then(on=>{stood=on;});h.run(()=>h.ride.phase==='waiting');await Promise.resolve();await Promise.resolve();assert.equal(stood,true);assert.equal(h.ride.active,false);assert.ok(!h.ride.locksRider);
 const horse=h.made.at(-1),at={...horse.at};assert.ok(Math.hypot(at.x-20,at.z-5)<.01);assert.ok(flat(h.ride.waitingAt,at)<.01);assert.ok(flat(h.actor.position,at)>.8,'nobody stands in it');
 // A few steps away and back, for as long as they like.
 h.actor.position.x+=4;for(let i=0;i<400;i++)h.ride.afterMove({state:'walk'},1,DT);assert.equal(h.ride.phase,'waiting');const calls=h.sounds.length;
 h.ride.getOn();assert.equal(h.ride.phase,'approaching');assert.equal(mount.whistler,null,'nobody whistles');const time=h.run(()=>h.ride.active);assert.ok(time<9,'on again in '+time);assert.equal(h.made.length,1,'the same horse');
 assert.ok(Math.hypot(h.actor.position.x-20,h.actor.position.z-5)<.01,'where it stood');assert.ok(h.sounds.slice(calls).every(name=>!/whistle|call/.test(name)),h.sounds.slice(calls).join());h.ride.dispose();
});
test('left behind it goes its own way, a blow sends it off, and a warrior alone gets down as she always did',async()=>{
 for(const act of [h=>{h.actor.position.x+=20;},h=>h.ride.playerDamaged({}),h=>h.ride.playerCaptured()]){
  const {partner}=crewed(),h=stable({partner});await h.button.onclick();h.run(()=>h.ride.active);void h.ride.getDown({wait:true});h.run(()=>h.ride.phase==='waiting');act(h);h.run(()=>h.ride.phase==='departing',3);h.run(()=>h.ride.phase==='on-foot');assert.equal(h.ride.waitingAt,null);assert.equal(h.made[0].gone,true);h.ride.dispose();
 }
 const alone=stable();await alone.button.onclick();alone.run(()=>alone.ride.active);let on=null;void alone.ride.getDown({wait:true}).then(v=>{on=v;});alone.run(()=>alone.ride.phase==='departing');await Promise.resolve();await Promise.resolve();assert.equal(on,true);alone.ride.dispose();
 // Broken off on the way down: whoever waited for it is told.
 const {partner}=crewed(),h=stable({partner});await h.button.onclick();h.run(()=>h.ride.active);let told=null;void h.ride.getDown().then(v=>{told=v;});h.ride.afterMove({state:'idle'},0,DT);h.ride.leave();await Promise.resolve();await Promise.resolve();assert.equal(told,false);h.ride.dispose();
});

// ----- the herb itself, on the shipped body -----
function meterOf(body){
 const rows=bonesOf(body.record.encounter.asset),made=new Map(rows.map(row=>[row.node,row])),all=[],index=new Map();
 const visit=node=>{if(index.has(node))return index.get(node);const up=node.parent&&node.parent.name!=='__root__'&&node.parent.rotationQuaternion?visit(node.parent):-1;index.set(node,all.length);all.push({node,parent:up});return all.length-1;};
 for(const node of made.keys())visit(node);
 const nodes=[];for(const [i,{node,parent}] of all.entries()){const row=made.get(node);nodes[i]={name:node.name,parent,bind:Array.from((row?Matrix.Compose(Vector3.One(),row.restQ,row.restP):parent>=0?node.computeWorldMatrix(true).multiply(Matrix.Invert(node.parent.computeWorldMatrix(true))).multiply(Matrix.FromArray(nodes[parent].bind)):node.computeWorldMatrix(true)).m)};}
 const hinge=HINGES[body.spec?.id],meter=createMeter(nodes,{flexTo:hinge&&{L:hinge[0],R:hinge[1]}}),world=()=>{for(const one of all)one.node.computeWorldMatrix(true);const kept=all.map(one=>Array.from(one.node.getWorldMatrix().m));return i=>kept[i];};
 return ()=>{const at=world();return {angles:meter.measure(at),turns:meter.turns(at)};};
}
test('she walks to it, kneels, draws it out, looks at it and puts it into her bag; no joint is wrung on the way, and it is hers only then',async t=>{
 const {scene,hero,party,frame,battle,api}=await partyStage(t);battle.encounters=[];battle.combatCount=0;party.set({members:['elena'],active:'elena'});assert.equal(await party.prepare(),true);
 const root=new TransformNode('herb',scene),plant={x:1.6,z:.9};root.position.set(plant.x,0,plant.z);const gather=createPartyGather({api,party}),body=party.body('elena'),node=name=>body.rig.joints.find(joint=>joint.name===name||joint.node.name.endsWith(name)).node;
 const step=()=>{gather.update(1/60);frame();};for(let i=0;i<40;i++)step();
 let had=null;void gather.begin(plant,{root}).then(v=>{had=v;});assert.equal(gather.begin(plant,{root}),null,'one at a time');
 const measure=meterOf(body),bad=[],seen={},height=name=>node(name).absolutePosition;let before=null,last=null,jump=0,lowest=9,n=0;
 while(gather.active&&n++<900){
  step();await null;const at=gather.at,{angles,turns}=measure();if(at>=0)for(const key of Object.keys(angles)){if(typeof angles[key]!=='number'||/twistAtWrist/.test(key)&&Math.abs(angles[key])<=80)continue;const o=over(key,angles[key],angles);if(o>.6)bad.push(`${at.toFixed(2)} ${key} ${angles[key].toFixed(0)}`);}
  // Every second frame: thirty a second, where a joint may turn by thirty degrees at most (v04-stage-joints.test.js).
  if(n%2===0){if(before&&at>=0)for(const [joint,turned] of Object.entries(flips(before,turns)))if(turned>30)bad.push(at.toFixed(2)+' flip '+joint+' '+turned.toFixed(0));before=turns;}
  const hand=height('mixamorig:RightHand');if(at>=GATHER.down-.05&&at<=GATHER.down+.05){const tip=height('mixamorig:RightHandMiddle3');seen.take=Math.hypot(tip.x-plant.x,tip.z-plant.z);seen.low=tip.y;}
  if(at>=0)lowest=Math.min(lowest,height('mixamorig:Hips').y);
  if(at>GATHER.down&&root.isEnabled()){const p=root.position.clone();if(last)jump=Math.max(jump,Vector3.Distance(p,last));last=p;
   // How far her fist is from the stalk (a line .3 long up from its root).
   const up=Vector3.Up().rotateByQuaternionToRef(root.rotationQuaternion??Quaternion.Identity(),new Vector3()),knuckle=height('mixamorig:RightHandMiddle1'),k=Math.max(0,Math.min(.3,Vector3.Dot(knuckle.subtract(p),up))),own=Vector3.Distance(knuckle,p.add(up.scale(k)));if(at>GATHER.pull+.2&&at<GATHER.stow)seen.held=Math.max(seen.held??0,own);}
  if(at>=GATHER.up&&at<GATHER.up+.1)seen.face=height('mixamorig:Head').y-hand.y;
  if(at>=GATHER.stow&&!seen.bag)seen.bag=Vector3.Distance(root.position,body.record.encounter.asset.transformNodes.find(one=>/cloth_bag$/.test(one.name)).getAbsolutePosition());
  if(at>=GATHER.gone+.02)assert.equal(root.isEnabled(),false,'in the bag it is not seen');else if(at>=0)assert.equal(had,null,'not hers yet');
 }
 await null;await null;assert.equal(had,true);assert.deepEqual([...new Set(bad)],[]);
 const yaw=hero.root.rotation.y,d=Math.hypot(hero.root.position.x-plant.x,hero.root.position.z-plant.z);assert.ok(Math.abs(d-GATHER.reach)<.08,'before it: '+d);assert.ok(Math.abs(Math.atan2(Math.sin(yaw-Math.atan2(plant.x-hero.root.position.x,plant.z-hero.root.position.z)),1))<GATHER.aside+.12,'turned to it');
 /* the plant is .36 high */assert.ok(seen.take<.12&&seen.low<.28,`her fingers are at the stalk: ${seen.take} aside, ${seen.low} up`);assert.ok(lowest<.42,'on her knees: '+lowest);assert.ok(seen.held<.1,'it stays in her hand: '+seen.held);assert.ok(jump<.09,'it does not jump: '+jump);assert.ok(seen.face<.62&&seen.face>.1,'before her breast');assert.ok(seen.bag<.3,'over her bag: '+seen.bag);
 for(let i=0;i<40;i++)step();assert.ok(height('mixamorig:Hips').y>.7,'she stands again');party.dispose();
});
test('from the saddle: the button says so, they get down, it goes on by itself, and the herb counts once it is in the bag',async t=>{
 quiet(t);const restore=useFrameClock(),g=createChapter2({at:'E25/herbs'});t.after(()=>{g.dispose();restore();});await g.until(()=>g.party.ready);
 const herb=g.story.castVisual('herb-1').position,plant=g.story.castVisual('herb-1'),given=[],use=g.stage.use;g.stage.use=(npc,member)=>{given.push(member?.visual);return use.call(g.stage,npc,member);};const asked=[];const riding=g.world.riding={active:true,phase:'mounted',withhold(){},stand(){},unstand(){},leave(){this.active=false;},getDown(how){asked.push(how);return new Promise(resolve=>setTimeout(()=>{riding.active=false;g.hero.position.x-=.94;resolve(true);},2600));}};
 g.hero.position.x=herb.x-1.2;g.hero.position.z=herb.z;g.hero.rotation.y=0;await g.frames(4);const prompt=g.document.querySelector('.v03-prompt');assert.match(prompt.textContent,/내려서 캐기/);
 g.click('.v03-prompt');await g.frames(30);assert.equal(asked.length,1);assert.equal(g.story.log.snapshot().done.length,0,'not from up there');assert.equal(g.party.on,true);g.click('.v03-prompt');await g.frames(2);assert.equal(asked.length,1,'pressed twice, once off');
 await g.frames(60);assert.equal(riding.active,false);assert.equal(g.story.log.snapshot().done.length,0);assert.equal(g.api.input.suspended,true,'her hands are busy');
 let waited=0;assert.ok(await g.until(()=>{waited++;return g.story.log.snapshot().done.length===1;},300));assert.ok(waited/30>2,'kneeling and standing up: '+waited/30);await g.frames(3);assert.equal(g.api.input.suspended,false);assert.equal(g.story.castVisual('herb-1'),null,'it is gone from the ground');
 // The plant that stands there is the one in her hand (found 2026-12-28: the game had handed over its name only, and the flower stayed in the ground until it was gone).
 assert.deepEqual(given,[plant]);assert.match(readFileSync(new URL('../src/v03/boot.js',import.meta.url),'utf8'),/use:\(npc,member\)=>stage2\.use\(npc,member\)/);
 // The horse has waited: the same button gets them on again.
 riding.waitingAt={x:g.hero.position.x+1,z:g.hero.position.z,yaw:0};let on=0;riding.getOn=()=>{on++;};await g.frames(3);assert.match(prompt.textContent,/말 타기/);g.click('.v03-prompt');assert.equal(on,1);
});
