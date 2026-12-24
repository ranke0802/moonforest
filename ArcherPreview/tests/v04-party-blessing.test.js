// The blessing of vigour and the breath of each (user 2026-12-23): 90 seconds, for both, a line under each health bar, a small
// sign on each picture, a quiet gold light on both bodies.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {CAST,createParty} from '../src/v03/party/party.js';
import {createPartyHud} from '../src/v03/party/party-hud.js';
import {AURA,auraInk,auraPhase,auraStrength} from '../src/character-aura.js';
import {V2_STAMINA_REGEN} from '../src/warrior-v2.js';

function field(){
 const {document:doc}=parseHTML('<html><head></head><body><div id="app"></div></body></html>'),line={observers:[],add(fn){this.observers.push(fn);return fn;},remove(){}};
 const actor={position:{x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z});}},rotation:{y:0},metadata:{},isEnabled:()=>true,getChildMeshes:()=>[],computeWorldMatrix(){},absoluteScaling:{x:1}},scene={isDisposed:false,onBeforeRenderObservable:line},circles=[],controller={state:'idle',stamina:100,maxStamina:100,spendStamina:()=>true};
 const blessing=(at,{dur})=>{const slot={active:true,age:0,dur,mesh:{position:{x:at.x,y:0,z:at.z,set(x,y,z){Object.assign(this,{x,y,z});}}}};circles.push(slot);return [slot];};
 const api={world:{scene,terrain:{heightAt:()=>0},navigation:{segmentClear:()=>true,constrain(){},findFree:p=>p},v03:{bossSkillVfx:{blessing}}},battle:{encounters:[],combat:{hp:5},playerHp:5,playerMaxHp:5,playerAlive:true},getPlayer:()=>actor,getController:()=>controller,playerModel:()=>null,forwardYaw:()=>0};
 const made=new Map(),body=({id})=>{const b={id,ready:false,shown:false,clipTime:0,place:{x:0,y:0,z:0},yaw:0,aura:{strength:0,phase:0},load:async()=>{b.ready=true;},show(on){b.shown=on;},play(){},stroke(){},at(x,y,z){b.place.x=x;b.place.z=z;},follow(){},pose(){},attach(){},joint:()=>null,dispose(){}};made.set(id,b);return b;};
 const party=createParty({api,doc,root:doc.getElementById('app'),strokes:async()=>null,sword:()=>null,fencer:async()=>null,magic:()=>({update(){},ring(){},pass(){},charge(){},drop(){},reset(){},dispose(){},inspect:()=>null}),bodies:body});
 const run=(seconds,state={})=>{for(let i=0;i<Math.round(seconds*30);i++)party.update(1/30,{playing:true,blocked:false,ready:true,...state});};
 return {party,made,controller,circles,doc,run};
}
async function both(){const f=field();f.party.set({members:['elena','joachim'],active:'elena'});await f.party.prepare();f.run(1);return f;}
async function blessed(){const f=await both();assert.equal(f.party.skillHeld(true),true);f.run(CAST.skillHold+1.2);f.party.skillHeld(false);assert.ok(f.party.inspect().blessed>85,'blessed '+f.party.inspect().blessed);return f;}

test('ninety seconds, twice the breath, and gone after that',async()=>{
 assert.equal(CAST.bless.seconds,90);assert.equal(CAST.bless.stamina,2);const f=await blessed();assert.equal(f.controller.staminaBlessing,2);
 f.run(80);assert.equal(f.controller.staminaBlessing,2);f.run(12);assert.equal(f.controller.staminaBlessing,1);assert.equal(f.party.inspect().blessed,0);f.party.dispose();
});
test('a circle under each of the two, let go before its slot is somebody else’s',async()=>{
 const f=await blessed();assert.equal(f.circles.length,2);const [a,b]=f.circles;assert.ok(Math.hypot(a.mesh.position.x-b.mesh.position.x,a.mesh.position.z-b.mesh.position.z)>.5,'not both under the same feet');
 f.run(CAST.bless.circle+.5);a.mesh.position.set(50,0,50);f.run(1);assert.equal(a.mesh.position.x,50,'the pool has it back');f.party.dispose();
});
test('both bodies wear the gold light; it goes when the time is over, and in a told scene nothing is worn by the others',async()=>{
 const f=await blessed();f.run(3);const [her,him]=[...f.made.values()];assert.ok(her.aura.strength>.9&&him.aura.strength>.9,her.aura.strength+' '+him.aura.strength);
 f.run(92);assert.equal(her.aura.strength,0);assert.equal(him.aura.strength,0);f.party.dispose();
});
test('each has a breath of their own, and the one who rests gets it back, twice as fast when blessed',async()=>{
 const plain=await both();plain.controller.stamina=10;assert.equal(plain.party.swap(),true);assert.equal(plain.controller.stamina,100,'he comes rested');plain.run(2);
 plain.controller.stamina=60;assert.equal(plain.party.swap(),true);assert.ok(Math.abs(plain.controller.stamina-(10+2*V2_STAMINA_REGEN))<1.2,'she had two seconds: '+plain.controller.stamina);plain.party.dispose();
 const f=await blessed();f.controller.stamina=10;assert.equal(f.party.swap(),true);assert.equal(f.controller.staminaBlessing,2,'the blessing stays through the change');f.run(2);f.party.swap();assert.ok(Math.abs(f.controller.stamina-(10+4*V2_STAMINA_REGEN))<2.2,'twice: '+f.controller.stamina);f.party.dispose();
});
test('the pictures: a line of breath under each health bar and one small sign while blessed',()=>{
 const {document:doc}=parseHTML('<html><head></head><body><div id="app"></div></body></html>'),hud=createPartyHud({doc,host:doc.getElementById('app')});
 hud.set({members:['elena','joachim'],active:'elena',shown:true,heals:true,swap:true});hud.breath('elena',.2);hud.breath('joachim',.8);
 const wind=[...doc.querySelectorAll('.v03-party .wind i')],buff=[...doc.querySelectorAll('.v03-party .buff')];assert.equal(wind.length,2);assert.equal(buff.length,2);
 assert.match(wind[0].style.transform,/scaleX\(0\.2\)/);assert.ok(wind[0].classList.contains('is-low'));assert.match(wind[1].style.transform,/scaleX\(0\.8\)/);
 assert.ok(buff.every(item=>item.hidden));hud.blessing(1);assert.ok(buff.every(item=>!item.hidden));assert.ok(buff[0].title);hud.blessing(.05);assert.ok(doc.querySelector('.v03-party.is-fading'));hud.blessing(0);assert.ok(buff.every(item=>item.hidden));assert.equal(doc.querySelector('.v03-party.is-fading'),null);hud.dispose();
});
test('the light costs nobody anything who is not blessed, and is laid on after every paint',()=>{
 assert.equal(auraStrength({metadata:{}}),0);assert.equal(auraStrength(null),0);assert.equal(auraStrength({metadata:{aura:{strength:3}}}),1);assert.equal(auraPhase({metadata:{aura:{strength:1,phase:2}}}),2);assert.ok(AURA.rim<.8&&AURA.veil<.1,'quiet');
 const ink={r:.035,g:.025,b:.035},line=auraInk({},ink,1,Math.PI/2);assert.ok(line.r>.85&&line.g>.65&&line.b<.45,'the outline is gold');assert.deepEqual(auraInk({},ink,0,1),ink);
 const style=readFileSync(new URL('../src/character-style.js',import.meta.url),'utf8');assert.match(style,/CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:AURA_CODE/);assert.match(style,/updateFloat2\('characterAura'/);
});
test('the healing button is as clear as the other buttons, blessed or not',()=>{
 const css=readFileSync(new URL('../src/v03/party/party-hud.js',import.meta.url),'utf8');assert.match(css,/\.v03-party-heal::before\{[^}]*opacity:var\(--mf-touch-art,\.58\)/);assert.doesNotMatch(css,/v03-party-heal[^{]*is-blessed[^{]*\{opacity:1/);
});
test('taken off at once when the story lets hours go by',async()=>{const f=await blessed();f.party.unbless();assert.equal(f.party.inspect().blessed,0);assert.equal(f.controller.staminaBlessing,1);assert.match(readFileSync(new URL('../src/v03/party/chapter-stage.js',import.meta.url),'utf8'),/party\.unbless/);f.party.dispose();});
