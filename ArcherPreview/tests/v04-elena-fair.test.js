// The fight with Elena (0.4): the choice of spells, a warning before every blow, and nothing of hers left when it ends.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine,Scene,Vector3} from '@babylonjs/core';
import {ElenaBrain,DEATH_RAY_INTERVAL} from '../src/elena-spec.js';
import {spellContains} from '../src/elena-ground-magic.js';
import {ChapterElenaMagic} from '../src/v03/elena-chapter-magic.js';
import {RITES} from '../src/v03/elena-rites.js';
import {createBossSkillVfx} from '../src/v03/boss-skill-vfx.js';

const asset=name=>JSON.parse(readFileSync(new URL('../public/assets/'+name,import.meta.url)));
const clips=name=>Object.fromEntries(asset(name).catalog.map(row=>[row.name,row.duration]));
const SAINT=clips('elena.json'),WITCH=clips('mourning-elena.json');
const seeded=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const brainOf=(witch,seed=1)=>{const b=new ElenaBrain(witch?WITCH:SAINT,{mourning:witch,chapterMagic:true});b.v03Phases=true;b.random=seeded(seed);return b;};

test('over a long fight the spells are drawn evenly, never one twice in a row, two others between two death rays',()=>{
 for(const witch of [false,true])for(const [name,place] of [['close',()=>1.6],['middle',()=>3.5],['far',()=>7],['moving',random=>1.3+random()*7]]){
  const b=brainOf(witch,7),random=seeded(11),count={};b.summoned=true;let last=null,since=9;
  for(let i=0;i<400;i++){
   b.distance=place(random);const {magic}=b.cast();if(magic==='poison')b.poisonWait=0;
   assert.notEqual(magic,last,name+': '+magic+' twice in a row');last=magic;
   if(magic==='ray'){assert.ok(since>=2,name+': a death ray after only '+since+' other spells');since=0;}else since++;
   count[magic]=(count[magic]??0)+1;
  }
  assert.ok(Object.keys(count).length>=4,name+' shows '+Object.keys(count));
  assert.ok(count.ray<=104,name+': death ray '+count.ray+' of 400');
  for(const [magic,n] of Object.entries(count))assert.ok(n>=60,name+': '+magic+' only '+n+' of 400');
 }
});

test('every cast is told on the floor for at least 0.9 s with the shipped clips, every ray after the first for its own beat',()=>{
 for(const witch of [false,true]){
  const b=brainOf(witch);b.summoned=true;b.distance=4;
  for(let i=0;i<40;i++){b.cast();b.poisonWait=0;assert.ok(b.castWarningDuration>=.9,b.spell.label+' warns '+b.castWarningDuration.toFixed(2)+' s');}
 }
 assert.ok(DEATH_RAY_INTERVAL>=.45);
});

function arena(t,{witch=true,clear=null,vfx=false}={}){
 const engine=new NullEngine(),scene=new Scene(engine),world={scene,mapId:'witch-cave',terrain:{heightAt:()=>0},v03:{}};
 if(clear)world.navigation={segmentClear:clear};
 if(vfx)world.v03.bossSkillVfx=createBossSkillVfx({scene,ground:()=>0,prepare:false});
 const spell=new ChapterElenaMagic(world,witch),brain=brainOf(witch),hero={position:new Vector3(0,0,5)},blows=[];
 spell.rites.seed(seeded(3));
 const owner={active:true,playerAlive:true,playerHp:1e6,combat:{defense:0},brain,phase:witch?2:1,actor:{position:new Vector3(),rotation:{y:0}},onPlayerHit(){},hitPlayer(damage){blows.push({damage,clock});},receiveBossHit(hit){blows.push({damage:hit.damage,clock});}};
 let clock=0;
 t.after(()=>{spell.dispose();world.v03.bossSkillVfx?.dispose();scene.dispose();engine.dispose();});
 const cast=magic=>{const spec=brain.spells.find(row=>row.magic===magic)??magic;const at=spec.self?Vector3.Zero():hero.position;brain.spell=spec;
  const plan=spell.aim(++brain.serial,spec.pattern,Vector3.Zero(),at,{range:spec.range,bossRadius:witch?1.8:.66,targetRadius:spec.area,halfWidth:spec.halfWidth,halfAngle:spec.halfAngle,magic:spec.magic});
  spell.pulse(owner,hero,{},null,spec);return plan;};
 const step=(dt,action={})=>{clock+=dt;spell.advance(dt,owner,hero);const before=blows.length;spell.poisonContact(owner,action,hero,null);return blows.length>before;};
 return {world,spell,brain,hero,owner,blows,cast,step,get clock(){return clock;}};
}
const onLane=(m,p,pad)=>{const x=p.x-m.x,z=p.z-m.z,along=x*m.dx+z*m.dz,side=Math.abs(x*m.dz-z*m.dx);return along>=-pad&&along<=m.length+pad&&side<=m.half+pad;};
const inDisc=(m,p,pad)=>Math.hypot(p.x-m.x,p.z-m.z)<=m.r+pad;

test('no blow of a rite lands where the floor did not show it at least 0.42 s before',t=>{
 for(const [magic,witch] of [['pillars',false],['shards',false],['swords',true],['wail',true]])for(const dt of [1/60,1/20])for(const d of [1.9,2.8,4,6,8.5]){
  const f=arena(t,{witch});f.hero.position.set(0,0,d);f.step(dt);
  const plan=f.cast(magic),told=f.blows.length,cue=[];let landed=told;
  for(let i=0;i<6/dt;i++){
   // He walks sideways slowly: out of the first mark, never out of a blow.
   f.hero.position.x+=dt*.5;
   const shown=f.spell.rites.inspect();
   for(const m of shown.shown)if(m.kind?onLane(m,f.hero.position,.6):inDisc(m,f.hero.position,.6))cue.push({at:f.clock-m.age,until:f.clock+m.fuse-m.age});
   for(const cry of shown.cries)if(cry.wait>0&&cry.wait>RITES.wail.gather-dt*1.5)cue.push({at:f.clock,until:f.clock+3});
   if(!f.step(dt))continue;landed++;
   const p=f.hero.position,first=magic==='shards'&&spellContains(plan,p,{radius:.4})&&f.clock<.5+d/RITES.shards.speed;
   assert.ok(first||cue.some(row=>row.until>=f.clock-.9&&f.clock-row.at>=.42-dt),`${magic} at ${d} m, ${Math.round(1/dt)} fps: a blow at ${f.clock.toFixed(2)} s without a warning`);
  }
  if(magic==='swords'||magic==='wail')assert.ok(landed>told,magic+' at '+d+' m reaches who does nothing');
 }
});

test('the shards fly as far as the marked fan and stop at rock; the second handful keeps to the lines it shows',t=>{
 const f=arena(t,{witch:false});f.hero.position.set(0,0,30);f.step(1/60);f.cast('shards');let far=0;
 for(let i=0;i<180;i++){f.step(1/60);for(const s of f.spell.rites.inspect().flying)far=Math.max(far,Math.hypot(s.x,s.z));}
 const range=f.brain.spells.find(row=>row.magic==='shards').range;assert.ok(far<=range+.05&&far>range-1,'shards end at '+far.toFixed(2)+' m of '+range);
 const wall=arena(t,{witch:false,clear:(a,b)=>Math.max(a.z,b.z)<4});wall.hero.position.set(0,0,7);wall.step(1/60);wall.cast('shards');const before=wall.blows.length;
 for(let i=0;i<180;i++){wall.step(1/60);for(const s of wall.spell.rites.inspect().flying)assert.ok(s.z<4.2);}
 assert.equal(wall.blows.length,before,'nobody is hit through the rock');
 // Off the lines in time: a step to the side as they show.
 const g=arena(t,{witch:false});g.hero.position.set(0,0,5);g.step(1/60);g.cast('shards');
 while(g.clock<RITES.shards.second-RITES.shards.warn+.02)g.step(1/60);
 const lanes=g.spell.rites.inspect().shown.filter(m=>m.kind===1);assert.equal(lanes.length,RITES.shards.more);
 while(g.clock<2.4){if(g.hero.position.x<2.2)g.hero.position.x+=4.4/60;if(g.clock<RITES.shards.second)g.blows.length=0;g.step(1/60);}
 assert.equal(g.blows.length,0,'running aside clears the second handful');
});

test('a cry can be jumped and rolled through, and gathers before it runs',t=>{
 for(const action of [{airborne:true},{state:'dodge',actionId:4}]){
  const f=arena(t);f.owner.onDamage=()=>{};f.hero.position.set(0,0,3);f.step(1/60);f.cast('wail');f.blows.length=0;
  assert.equal(f.step(1/60),false);const [cry]=f.spell.rites.inspect().cries;assert.ok(cry.wait>.35&&cry.r===RITES.wail.from);
  for(let i=0;i<300;i++)f.step(1/60,action);
  assert.equal(f.blows.length,0);
 }
});

test('when the fight ends nothing of hers goes on: rites, mire, circles, the hands',t=>{
 const f=arena(t,{vfx:true}),vfx=f.world.v03.bossSkillVfx;assert.equal(vfx.ready,true);
 f.brain.mode='attack';f.brain.impacted=false;f.owner.storyHold=null;
 for(const magic of ['poison','swords','wail']){f.cast(magic);for(let i=0;i<30;i++){f.step(1/60);vfx.update(1/60);}}
 assert.equal(f.spell.rites.active,true);assert.equal(vfx.active,true);
 f.spell.endFight();
 assert.deepEqual(f.spell.rites.meshes.map(mesh=>mesh.isEnabled(false)),[false,false,false,false]);assert.equal(f.spell.rites.active,false);
 for(let i=0;i<32;i++)vfx.update(1/60);
 for(const mesh of vfx.warmupMeshes)if(!/part/i.test(mesh.name))assert.equal(mesh.isEnabled(false),false,mesh.name+' still shows after the fight');
 const hits=f.blows.length;f.hero.position.set(0,0,2);for(let i=0;i<300;i++)f.step(1/60);assert.equal(f.blows.length,hits);
});

test('when nobody can rise she calls twice, then goes on with her own spells',t=>{
 const f=arena(t);f.brain.hp=f.brain.maxHp*.4;const cast=[];
 for(let i=0;i<8;i++){const spec=f.brain.cast();cast.push(spec.magic);if(spec.magic==='summon')f.cast(spec);f.brain.poisonWait=0;}
 assert.deepEqual(cast.slice(0,2),['summon','summon']);assert.ok(cast.slice(2).every(magic=>magic!=='summon'),cast.join(' '));
});
