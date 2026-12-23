// Whom Joachim looks at (party.js SIGHT, living-face.js watch, party-ally.js regard), on the shipped bodies.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '@babylonjs/core';
import {partyStage} from './helpers/party-stage.js';

// User 2026-12-23: "요아힘이 딴곳을 보고 있음. 요아힘은 성녀 근처에 있을 때 항상 성녀를 봤으면 함. 적이 나타나지 않는다면."
const eyesOf=body=>{const head=body.rig.joint('Head').node,front=body.record.encounter.asset.transformNodes.find(n=>/headfront$/.test(n.name));head.computeWorldMatrix(true);front.computeWorldMatrix(true);return {head:head.absolutePosition.clone(),way:front.absolutePosition.subtract(head.absolutePosition).normalize()};};
// Degrees between where his face points and a place.
const off=(body,to)=>{const {head,way}=eyesOf(body),want=to.subtract(head).normalize();return Math.acos(Math.max(-1,Math.min(1,Vector3.Dot(way,want))))*57.3;};
test('near her, with no foe about, he looks at her: the head first, the body too when she is behind him; a foe has his eyes at once',async t=>{
 const {party,frame,battle,foe,hero}=await partyStage(t);battle.encounters=[];battle.combatCount=0;party.set({members:['elena','joachim'],active:'elena'});assert.equal(await party.prepare(),true);
 const he=party.body('joachim'),her=()=>eyesOf(party.body('elena')).head,run=(seconds,each=null)=>{for(let i=0;i<seconds*60;i++){each?.();frame();}};
 run(3);let worst=0;run(6,()=>{worst=Math.max(worst,off(he,her()));});assert.ok(worst<14,'standing beside her: '+worst.toFixed(1)+' degrees off');
 // She walks round behind him: his head goes with her, and only then the rest of him.
 const at=party.ally,yaw=at.yaw,spot={x:at.x-Math.sin(yaw)*1.6,z:at.z-Math.cos(yaw)*1.6};hero.root.position.x=spot.x;hero.root.position.z=spot.z;
 run(.3);assert.ok(Math.abs(party.ally.yaw-yaw)<.02,'he does not spin at once');assert.ok(Math.abs(he.record.living.state.faceYaw)>.35,'his head is on its way');
 run(3);assert.ok(off(he,her())<14,'turned to her: '+off(he,her()).toFixed(1));assert.equal(he.clip,'Idle_Stand','and he stands again');
 // On the way: ahead, and over to her now and then.
 foe.actor.position.set(party.ally.x+4,0,party.ally.z+1);battle.encounters=[foe];run(1.6);const eyes=foe.actor.position.add(new Vector3(0,1.05,0));assert.ok(off(he,eyes)<14,'the foe has his eyes: '+off(he,eyes).toFixed(1));
 battle.encounters=[];run(3);assert.ok(off(he,her())<14,'and then she again');
 // Somebody talks to them in the plain window: he stands there and looks at her, whatever he was doing.
 hero.root.position.x+=6;run(.4);assert.notEqual(he.clip,'Idle_Stand');const talk={playing:true,blocked:true,talking:true,ready:true};for(let i=0;i<200;i++)frame(talk);assert.equal(he.clip,'Idle_Stand');assert.ok(off(he,her())<14);
});
test('breath and look are in the frame that is drawn, not under the clip that is sampled after them',async t=>{
 const {party,frame,battle}=await partyStage(t);battle.encounters=[];battle.combatCount=0;party.set({members:['elena','joachim'],active:'elena'});await party.prepare();for(let i=0;i<200;i++)frame();
 for(const id of ['elena','joachim']){const body=party.body(id),chest=body.rig.joint('Spine2').node.rotationQuaternion;let most=0;for(let i=0;i<240;i++){frame();const drawn=chest.clone();body.record.living.rest();most=Math.max(most,2*Math.acos(Math.min(1,Math.abs(drawn.x*chest.x+drawn.y*chest.y+drawn.z*chest.z+drawn.w*chest.w))));}assert.ok(most>.004,id+': '+most);}
});
// User 2026-12-23: "달릴 때 뒤에서 보면 성녀 다리가 옷을 그대로 뚫고 올라옴": her skirt made room for the legs of the frame before. Drawn on the CPU
// at 12 pictures a second, 924 dots of leg were seen from behind at the worst; 164 now, as many as at 200 a second.
test('the skirt is worked out from the legs of the frame that is drawn, after breath, once a frame',async t=>{
 const {party,frame,battle,hero}=await partyStage(t);battle.encounters=[];battle.combatCount=0;party.set({members:['elena','joachim'],active:'elena'});await party.prepare();
 for(const id of ['elena','joachim']){
  const {record,rig}=party.body(id),{cloth,living}=record,joints=['LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','Spine2'].map(name=>rig.joint(name).node.rotationQuaternion),order=[];let seen=null;
  const life=living.update,hang=cloth.update;living.update=dt=>{order.push('life');life(dt);};cloth.update=dt=>{order.push('cloth');seen=joints.map(q=>q.clone());hang(dt);};
  for(let i=0;i<30;i++){hero.root.position.z+=4.2/12;order.length=0;frame();assert.deepEqual(order,['life','cloth'],id);joints.forEach((q,k)=>assert.ok(q.equals(seen[k]),id+' joint '+k));}
  living.update=life;cloth.update=hang;
 }
});
