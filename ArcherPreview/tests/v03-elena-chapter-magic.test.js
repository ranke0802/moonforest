import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,Vector3} from '@babylonjs/core';
import {ElenaBrain,ELENA_SPELLS,MOURNING_SPELLS} from '../src/elena-spec.js';
import {ChapterElenaMagic} from '../src/v03/elena-chapter-magic.js';
import {armoredDamage} from '../src/equipment-stats.js';
import {levelHp} from '../src/v03/character-progression.js';
import {createChapterWildlife} from '../src/v03/chapter-wildlife.js';

const clips=Object.fromEntries([...ELENA_SPELLS,...MOURNING_SPELLS].map(s=>[s.name,3]));
function brain(witch=true){return new ElenaBrain(clips,{mourning:witch,chapterMagic:true});}
test('two chapter spellbooks, eight spaced releases from one cast, an interrupt and a once-only half-health cast',()=>{
  const saint=brain(false),witch=brain(),serial=witch.serial;
  assert.deepEqual(saint.spells.map(s=>s.magic),['ray','poison']);
  assert.deepEqual(witch.spells.map(s=>s.magic),['ray','poison','hands']);
  assert.equal(new ElenaBrain(clips).spells,ELENA_SPELLS);
  witch.cast();const times=[];
  for(let i=0;i<420;i++)if(witch.update(1/60,5,true,{manual:true}).events.length)times.push(i/60);
  assert.equal(times.length,8);assert.ok(times.slice(1).every((t,i)=>Math.abs(t-times[i]-.48)<.02));
  assert.equal(witch.serial,serial+2);
  for(const caster of [saint,witch]){
    const hp=levelHp(10),d=armoredDamage(caster.spells[0].damage,15);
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
  cast(b.spells[0]);assert.equal(spell.view.ray.isEnabled(),true);assert.deepEqual(owner.hits,[125]);
  hero.position.x=3;spell.pulse(owner,hero,{},null,b.spells[0]);assert.equal(owner.hits.length,1);
  hero.position.x=0;cast(b.spells[1]);spell.reset();assert.ok(spell.view.poison.isEnabled());
  for(let i=0;i<600;i++){hero.position.x=i>=180&&i<300?10:0;spell.advance(1/60,owner,hero);spell.poisonContact(owner,{});}
  assert.equal(owner.damage.length,8);assert.equal(spell.view.poison.isEnabled(),false);
  cast(b.spells[1]);spell.endFight();assert.equal(spell.view.poison.isEnabled(),false);
});
test('hands can be dodged; captured hero descends, release is fatal and cancellation restores control and floor',t=>{
  const {spell,b,hero,owner,cast}=arena(t);
  cast(b.spells[2],{state:'dodge'});assert.equal(spell.caught,undefined);
  cast(b.spells[2]);assert.equal(owner.combat.grabOwner,owner);
  spell.advance(.3,owner,hero);assert.ok(hero.position.y<0);
  spell.endFight();assert.equal(owner.combat.grabOwner,null);assert.equal(hero.position.y,0);assert.equal(owner.damage.length,0);
  cast(b.spells[2]);spell.advance(.65,owner,hero);assert.equal(owner.damage[0],210);assert.equal(owner.combat.grabOwner,null);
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
