// The player's own settings reach what 0.4 added: turned off means off for every blade, not only the warrior's.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ShaderMaterial} from '@babylonjs/core';
import {createSwordTrailV03} from '../src/v03/sword-trail-v03.js';
import {createActorContactShadows} from '../src/actor-contact-shadows.js';
import {createPartyRival} from '../src/v03/party/party-rival.js';
import {createDamageNumbers} from '../src/damage-numbers.js';
import {bareStage,partyStage} from './helpers/party-stage.js';

// Nothing is painted here: the programs count as built.
const compiled=t=>t.mock.method(ShaderMaterial.prototype,'forceCompilationAsync',async()=>{});
const rest=()=>new Promise(resolve=>setTimeout(resolve,0)),trailsDrawn=scene=>scene.meshes.filter(mesh=>/sword-trail/.test(mesh.name)&&mesh.isEnabled(false)).length;

test('a trail that follows the setting: off at once, on again at once',async t=>{
 const {scene}=bareStage(t);compiled(t);let wanted=false,x=0;const trail=createSwordTrailV03(scene,{shown:()=>wanted}),blade=[[0,1,0],[0,2,0]],previous=[[0,1,0],[0,2,0]],sample={contacts:[{blade,previous}]};let clock=0;
 const swing=async n=>{for(let i=0;i<n;i++){previous[1][0]=x;x+=.2;blade[1][0]=x;trail.update(sample,'longsword',clock+=1/60,'original',0,'slash');await rest();}};
 await swing(8);assert.equal(trailsDrawn(scene),0);assert.equal(trail.inspect().prepared,false,'nothing built for a trail nobody wants');
 wanted=true;await swing(8);assert.ok(trailsDrawn(scene)>0);
 wanted=false;await swing(1);assert.equal(trailsDrawn(scene),0);trail.dispose();
});

for(const wanted of [true,false])test(`the companion and the rival fence ${wanted?'with':'without'} the trail the player ${wanted?'has':'turned off'}`,async t=>{
 compiled(t);const {scene,party,frame,api,document,root,world,loadFencer}=await partyStage(t);api.swordTrails=()=>wanted;let drawn=0;
 party.set({members:['elena','joachim'],active:'elena'});assert.equal(await party.prepare(),true);
 for(let i=0;i<240;i++){frame();if(i%6===0)await rest();drawn+=trailsDrawn(scene);}
 assert.equal(party.inspect().fencing,true);assert.equal(drawn>0,wanted,`${drawn} trails drawn beside her`);party.leave();
 const rival=createPartyRival({api:{...api,world:{...world}},doc:document,host:root,makeFencer:options=>loadFencer({...options,world:null,visible:false}),random:()=>.4});assert.equal(await rival.load(),true);rival.place(0,3);rival.begin();drawn=0;
 for(let i=0;i<240;i++){rival.update(1/60,true);scene.onBeforeRenderObservable.notifyObservers(scene);if(i%6===0)await rest();drawn+=trailsDrawn(scene);}
 assert.equal(drawn>0,wanted,`${drawn} trails of the rival`);rival.dispose();
});

test('the game hands its setting to the party and to the double',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.equal(main.match(/swordTrails:\(\)=>swordTrailSettings\.enabled/g)?.length,2);
 assert.match(readFileSync(new URL('../src/v03/village-doppelganger.js',import.meta.url),'utf8'),/createSwordTrailV03\(scene, \{ shown: swordTrails \}\)/);
});

test('with the sun\'s shadows off (the last quality step) the companion, the one who lies there and her rival keep one on the ground',async t=>{
 const {scene,party,frame,hero,api,world}=await partyStage(t),contact=createActorContactShadows(scene),lighting={shadowsActive:false},under=()=>{const rows=[];party.forEachShadow((x,_y,z)=>rows.push([+x.toFixed(2),+z.toFixed(2)]));
  // The player's own blob is one more in the same draw.
  assert.equal(contact.update({player:hero.root,encounters:null,forEachNpc:party.forEachShadow,lighting,terrain:world.terrain}),rows.length+1);return rows;};
 party.set({members:['elena','joachim'],active:'elena'});assert.equal(await party.prepare(),true);api.battle.encounters=[];api.battle.combatCount=0;hero.root.position.set(0,0,0);for(let i=0;i<20;i++)frame();
 const he=party.ally;assert.deepEqual(under(),[[+he.x.toFixed(2),+he.z.toFixed(2)]],'one for him, and none twice for her');
 party.set({members:['elena'],active:'elena',ghost:'joachim',ghostAt:{x:4,z:1,yaw:0}});for(let i=0;i<5;i++)frame();assert.deepEqual(under(),[[4,1]]);
 party.rival={active:true,self:{x:-2,z:5,yaw:0},foe:{active:false}};assert.deepEqual(under(),[[4,1],[-2,5]]);party.rival=null;
 world.riding={active:true};party.set({members:['elena','joachim'],active:'elena'});for(let i=0;i<20;i++)frame();assert.equal(party.inspect().pillion,true);assert.equal(under().length,0,'on one horse: the horse\'s own');
 lighting.shadowsActive=true;assert.equal(contact.update({player:hero.root,forEachNpc:party.forEachShadow,lighting,terrain:world.terrain}),0);contact.dispose();
 assert.match(readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),/actorShadowState\.forEachNpc=forEachStandingShadow/);
});

// 2026-12-24, played on a phone: the first light that struck her stopped the whole game (E33 could not be finished). The number over whoever
// was hit follows them, and she had no place for it.
test('her light strikes the rival: the number stands over her and goes with her; a foe without a place of its own keeps it where it was struck',async t=>{
 compiled(t);const {api,document,root,world,loadFencer}=await partyStage(t),host=document.createElement('div');root.append(host);const real=globalThis.document;globalThis.document=document;t.after(()=>{globalThis.document=real;});
 for(const near of [true,false]){
  const numbers=createDamageNumbers(null,host,{near}),seen=[],projection={project:p=>{seen.push([+p.x.toFixed(2),+p.z.toFixed(2)]);return {x:9,y:9,visible:true};}},battle={...api.battle,onDamage:(...hit)=>numbers.show(...hit)};
  const rival=createPartyRival({api:{...api,battle,world:{...world}},doc:document,host:root,makeFencer:options=>loadFencer({...options,world:null,visible:false}),random:()=>.99});assert.equal(await rival.load(),true);
  rival.place(0,3);rival.begin();assert.equal(rival.take({damage:20}),'hit');numbers.update(1/60,projection);rival.place(2,4);numbers.update(1/60,projection);assert.deepEqual(seen,[[0,3],[2,4]]);
  numbers.show(rival.foe.actor.position,5,false,'enemy',0,false,{active:true,brain:{}});numbers.update(1/60,projection);assert.deepEqual(seen.at(-1),[2,4]);rival.dispose();numbers.dispose();
 }
});
