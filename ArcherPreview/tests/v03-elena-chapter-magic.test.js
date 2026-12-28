import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,Vector3} from '@babylonjs/core';
import {ElenaBrain,ELENA_SPELLS,MOURNING_SPELLS,DEATH_RAY_INTERVAL} from '../src/elena-spec.js';
import {ElenaEncounter} from '../src/elena-encounter.js';
import {ChapterElenaMagic} from '../src/v03/elena-chapter-magic.js';
import {armoredDamage} from '../src/equipment-stats.js';
import {levelHp} from '../src/v03/character-progression.js';
import {createChapterWildlife} from '../src/v03/chapter-wildlife.js';

const clips=Object.fromEntries([...ELENA_SPELLS,...MOURNING_SPELLS].map(s=>[s.name,3]));
const spellOf=(b,magic)=>b.spells.find(spell=>spell.magic===magic);
function brain(witch=true){return new ElenaBrain(clips,{mourning:witch,chapterMagic:true});}
test('two chapter spellbooks, eight spaced releases from one cast, an interrupt and a once-only half-health cast',()=>{
  const saint=brain(false),witch=brain(),serial=witch.serial;
  // 0.4: five spells each, one of them the death ray (user 2026-12-22: "너무 데스레이만 남발하지말고").
  assert.deepEqual(saint.spells.map(s=>s.magic),['pillars','ray','shards','poison','drain']);
  assert.deepEqual(witch.spells.map(s=>s.magic),['swords','ray','wail','hands','poison']);
  assert.equal(new ElenaBrain(clips).spells,ELENA_SPELLS);
  witch.cast('corridor');const times=[];
  for(let i=0;i<420;i++)if(witch.update(1/60,5,true,{manual:true}).events.length)times.push(i/60);
  assert.equal(times.length,8);assert.ok(times.slice(1).every((t,i)=>Math.abs(t-times[i]-.48)<.02));
  assert.equal(witch.serial,serial+2);
  for(const caster of [saint,witch]){
    const hp=levelHp(10),d=armoredDamage(spellOf(caster,'ray').damage,15);
    assert.ok(d<hp&&2*d>=hp);assert.equal(hp,210);
  }
  witch.cast('corridor');witch.update(1,5,true);witch.parry();
  assert.ok(!witch.update(2,5,true,{manual:true}).events.length);
  witch.hp=witch.maxHp/2;
  assert.equal(witch.cast().magic,'summon');
  witch.cancelCast();assert.equal(witch.cast().magic,'summon');
  witch.summoned=true;assert.notEqual(witch.cast().magic,'summon');
});

function arena(t){
  const engine=new NullEngine(),scene=new Scene(engine);
  const world={scene,mapId:'witch-cave',terrain:{heightAt:()=>0}};
  const spell=new ChapterElenaMagic(world,true),b=brain(),hero={position:new Vector3(0,0,5)};
  const owner={active:true,playerAlive:true,playerHp:210,combat:{defense:15},brain:b,phase:2,damage:[],hits:[],
    onPlayerHit(){},hitPlayer(n){this.damage.push(armoredDamage(n,this.combat.defense));},receiveBossHit(hit){this.hits.push(hit.damage);}};
  t.after(()=>{spell.dispose();scene.dispose();engine.dispose();});
  const cast=(spec,action={})=>{
    const p=spell.aim(++b.serial,spec.pattern,Vector3.Zero(),hero.position,{range:spec.range,bossRadius:.9,targetRadius:spec.area,halfWidth:spec.halfWidth,magic:spec.magic});
    spell.pulse(owner,hero,action,null,spec);return p;
  };
  return {spell,world,b,hero,owner,cast};
}
test('ray renders on its locked line, poison stays ten seconds through other casts, ends immediately on hide',t=>{
  const {spell,b,hero,owner,cast}=arena(t);
  cast(spellOf(b,'ray'));assert.equal(spell.view.ray.isEnabled(),true);assert.deepEqual(owner.hits,[125]);
  hero.position.x=3;spell.pulse(owner,hero,{},null,spellOf(b,'ray'));assert.equal(owner.hits.length,1);
  hero.position.x=0;cast(spellOf(b,'poison'));spell.reset();assert.ok(spell.view.poison.isEnabled());
  for(let i=0;i<600;i++){hero.position.x=i>=180&&i<300?10:0;spell.advance(1/60,owner,hero);spell.poisonContact(owner,{});}
  assert.equal(owner.damage.length,8);assert.equal(spell.view.poison.isEnabled(),false);
  cast(spellOf(b,'poison'));spell.endFight();assert.equal(spell.view.poison.isEnabled(),false);
});
test('hands can be dodged; captured hero descends, release is fatal and cancellation restores control and floor',t=>{
  const {spell,b,hero,owner,cast}=arena(t);
  cast(spellOf(b,'hands'),{state:'dodge'});assert.equal(spell.caught,undefined);
  cast(spellOf(b,'hands'));assert.equal(owner.combat.grabOwner,owner);
  spell.advance(.3,owner,hero);assert.ok(hero.position.y<0);
  spell.endFight();assert.equal(owner.combat.grabOwner,null);assert.equal(hero.position.y,0);assert.equal(owner.damage.length,0);
  cast(spellOf(b,'hands'));spell.advance(.65,owner,hero);assert.equal(owner.damage[0],210);assert.equal(owner.combat.grabOwner,null);
});
test('two independently fighting zombie handles, no quest drops, late arrivals are disposed when the witch leaves',async t=>{
  const {spell,b,world,owner,hero,cast}=arena(t);const spawned=[],freed=[];
  const wildlife=createChapterWildlife({world,getPlayer:()=>hero,onDefeat:()=>assert.fail('summon rewarded'),
    makeEnemies:()=>({create:async row=>{spawned.push(row);return {dispose:()=>freed.push(row)};},dispose(){}})});
  world.chapterResidents=wildlife;b.hp=900;const summon=b.cast();cast(summon);
  await new Promise(resolve=>setImmediate(resolve));assert.equal(spawned.length,2);
  assert.equal(spawned.every(r=>r.kind==='zombie'&&r.emerge&&r.isCurrent()),true);
  assert.equal(b.summoned,true);spawned[0].onKill();spell.endFight();assert.equal(freed.length,2);
  b.summoned=false;cast(summon);spell.endFight();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(spell.handles.length,0);assert.equal(freed.length,3);wildlife.dispose();
});

test('multi-shot Mourning Witch death ray re-aims toward a moving player between consecutive shots',t=>{
  const {spell,b,world,hero}=arena(t);
  const aims=[],pulses=[];
  const origAim=spell.aim.bind(spell);
  spell.aim=(serial,pattern,origin,target,opts)=>{aims.push({serial,x:target.x,z:target.z});return origAim(serial,pattern,origin,target,opts);};
  spell.pulse=(owner,player,action,shield,spec)=>{pulses.push({serial:spell.serial,dirX:spell.plan.direction.x,dirZ:spell.plan.direction.z});};
  const fake={
    world,phase:2,active:true,corpseGone:false,playerAlive:true,reviewMode:false,storyHold:null,radius:1.5,
    brain:b,spell,actor:{position:new Vector3(0,0,0),rotation:{y:0}},pendingEvents:[],
    prepareVisiblePose(){},canDeferResidentPose(){return false;},
  };
  b.cast('corridor');
  assert.equal(b.spell.shots,8);
  hero.position.set(0,0,6);
  // Simulate frame 0 lock -> shot 1 fires -> player dodges to (+6, 0, 0) -> shot 2 re-aims and fires toward +X.
  const runPose=(fire)=>{
    fake.pendingEvents=fire?[{kind:'ground'}]:[];
    // Call ElenaEncounter's spell tracking portion via super stub
    const superPose=Object.getPrototypeOf(ElenaEncounter.prototype).poseAndContacts;
    const saved=superPose;
    Object.getPrototypeOf(ElenaEncounter.prototype).poseAndContacts=()=>0;
    try{ElenaEncounter.prototype.poseAndContacts.call(fake,hero,{},null,null);}
    finally{Object.getPrototypeOf(ElenaEncounter.prototype).poseAndContacts=saved;}
  };
  runPose(false); // shot 0 windup aimed at (0,0,6)
  assert.equal(aims.length,1);assert.equal(aims[0].z,6);
  b.raysFired=1;hero.position.set(6,0,0); // player dodges right on firing frame
  runPose(true); // shot 1 fires along its telegraphed +Z line
  assert.equal(pulses.length,1);assert.ok(pulses[0].dirZ>.95,'shot 1 keeps telegraphed line on fire frame');
  runPose(false); // next frame re-aims shot 2 toward player's new position (+6, 0, 0)
  assert.equal(aims.length,2);assert.equal(aims[1].x,6);assert.ok(Math.abs(fake.actor.rotation.y-Math.PI/2)<.05,'boss turns toward player');
  b.raysFired=2;
  runPose(true); // shot 2 fires toward +X
  assert.equal(pulses.length,2);assert.ok(pulses[1].dirX>.95,'shot 2 tracks player new position');
});

test('0.3 Mourning Witch keeps boss super-armor against heavy strikes and sword waves while parry/shield stun still break posture',()=>{
  const w=brain(true);
  w.cast('corridor');
  const serial=w.serial,startHp=w.hp;
  w.time=0.5;
  // Heavy sword strike (Judgment/Starfall) deals damage without interrupting cast
  assert.equal(w.hit({damage:64,heavy:true}),true);
  assert.equal(w.hp,startHp-64);assert.equal(w.mode,'attack');assert.equal(w.serial,serial);assert.equal(w.stagger,0);
  // Plunge slam (heavy + interruptsBoss) deals damage without interrupting cast
  assert.equal(w.hit({damage:50,heavy:true,interruptsBoss:true}),true);
  assert.equal(w.mode,'attack');assert.equal(w.serial,serial);assert.equal(w.stagger,0);
  // Sword wave short stun (<1s) does not interrupt cast
  assert.equal(w.hit({damage:30,stun:0.16}),true);
  assert.equal(w.mode,'attack');assert.equal(w.serial,serial);assert.equal(w.stagger,0);
  // Same poise during Mourning charge
  w.movementTurn=3;w.reposition();w.time=1.0;const chargeSerial=w.serial;
  assert.equal(w.hit({damage:64,heavy:true,interruptsBoss:true}),true);
  assert.equal(w.repositioning,true);assert.equal(w.moveKind,'charge');assert.equal(w.serial,chargeSerial);assert.equal(w.stagger,0);
  // Full defensive stun (>=1s shield push) still interrupts charge
  assert.equal(w.hit({damage:10,heavy:true,stun:1.5}),true);
  assert.equal(w.repositioning,false);assert.equal(w.stagger,1.5);
  // Parry still interrupts cast
  w.stagger=0;w.cast('ring');w.parry();
  assert.notEqual(w.mode,'attack');assert.equal(w.stagger,1);
  // Phase 1 Saint still gets knocked down by heavy hits
  const saint=brain(false);saint.cast();
  assert.equal(saint.hit({damage:64,heavy:true}),true);
  assert.equal(saint.mode,'down');
});
test('Elena 1P and 2P telegraphs unify all patterns into crimson cast-time ShaderMaterials with advancing progress',t=>{
  const {spell,b,hero}=arena(t);
  for(const spec of b.spells){
    spell.aim(++b.serial,spec.pattern,Vector3.Zero(),hero.position,{range:spec.range,bossRadius:.9,targetRadius:spec.area,halfWidth:spec.halfWidth,magic:spec.magic});
    // Unified crimson color regardless of ray/poison/hands/summon
    assert.ok(spell.material.emissiveColor.r>.75&&spell.material.emissiveColor.g<.3&&spell.material.emissiveColor.b<.25,`${spec.magic} uses crimson fill`);
    assert.ok(spell.rimMaterial.emissiveColor.r>.5&&spell.rimMaterial.emissiveColor.g<.2&&spell.rimMaterial.emissiveColor.b<.15,`${spec.magic} uses crimson rim`);
    spell.show(0.4,1.0,{flash:false});
    assert.equal(spell.mesh.isEnabled(),true);assert.equal(spell.rim.isEnabled(),false,'the border is drawn with the rest');
    assert.ok(Math.abs(spell._fillState.x-0.4)<1e-6,'cast-time progress drives advancing wave');
    assert.equal(spell._fillState.y,0,'no impact flash before impact');
    spell.show(1.0,1.0,{flash:true});
    assert.equal(spell._fillState.x,1,'progress reaches 1 at impact');
    assert.equal(spell._fillState.y,1,'impact flash lights up at impact');
  }
});
