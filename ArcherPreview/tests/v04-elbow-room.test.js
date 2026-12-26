// The companion makes room (user 2026-12-25: "캐릭터들이 이동할 때 서로 관통함"): she turns back or runs up to him, and he is beside her, never in her.
import test from 'node:test';
import assert from 'node:assert/strict';
import {partyStage} from './helpers/party-stage.js';

test('she walks and runs straight at him from every side: he steps out of her way',async t=>{
 const {hero,party,frame,battle}=await partyStage(t);battle.encounters=[];battle.combatCount=0;party.set({members:['elena','joachim'],active:'elena'});assert.equal(await party.prepare(),true);for(let i=0;i<60;i++)frame();
 let least=9,steps=0;
 for(const [turn,speed] of [[0,1.8],[1.7,4.4],[3.1,4.4],[4.4,1.8],[.6,4.4]]){
  // From three metres off, through where he stands and three metres on.
  const him=party.ally,from={x:him.x-Math.sin(turn)*2.8,z:him.z-Math.cos(turn)*2.8};hero.root.position.x=from.x;hero.root.position.z=from.z;hero.root.rotation.y=turn;frame();const at=party.ally,yaw=Math.atan2(at.x-from.x,at.z-from.z);hero.root.rotation.y=yaw;
  for(let i=0;i<60*6/speed;i++){hero.root.position.x+=Math.sin(yaw)*speed/60;hero.root.position.z+=Math.cos(yaw)*speed/60;frame();const p=party.ally;least=Math.min(least,Math.hypot(p.x-hero.root.position.x,p.z-hero.root.position.z));steps++;}
 }
 assert.ok(steps>500);assert.ok(least>.45,'nearest '+least.toFixed(2)+' m');assert.ok(Number.isFinite(party.besideAt?.x),'he is known to whoever walks');party.dispose();
});

test('a chapter begun anew has no blessing of the one before: stamina comes back at its own pace, and her light is ready (user 2026-12-25)',async t=>{
 const {party,frame,controller}=await partyStage(t);party.set({members:['elena','joachim'],active:'elena'});assert.equal(await party.prepare(),true);for(let i=0;i<30;i++)frame();
 party.skillHeld(true);for(let i=0;i<150&&!(controller.staminaBlessing>1);i++)frame();party.skillHeld(false);assert.ok(controller.staminaBlessing>1,'blessed');controller.stamina=20;
 party.anew();for(let i=0;i<5;i++)frame();assert.equal(controller.staminaBlessing,1);assert.equal(controller.stamina,100);
 const shell=(await import('node:fs')).readFileSync(new URL('../src/v03/boot.js',import.meta.url),'utf8');assert.match(shell,/party\.anew\(\);story\.start\(/);party.dispose();
});
