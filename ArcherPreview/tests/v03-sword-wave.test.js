import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FreeCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {heavyImpacts} from '../src/v03/heavy-impact.js';
import {createDestruction} from '../src/v03/destruction.js';
import {DESTRUCTIBLES} from '../src/v03/data/destructibles.js';
import {createSwordWave,WAVE_VERTICES,WAVE_INDICES} from '../src/v03/sword-wave.js';
import {SWORD_WAVE_CAPACITY,SWORD_WAVE_LEVELS,SWORD_WAVE_MAX,WAVE_FLIGHT,WAVE_SWINGS,swordWaveStats,swordWaveText,waveDamage} from '../src/v03/sword-wave-data.js';
import {PASSIVE_LIMITS,normalizeProgression,progressionStatus} from '../src/v03/character-progression.js';
import {PASSIVE_CELLS,SKILL_TREE} from '../src/v03/character-menu-data.js';
import {strikeLungeStep,applyStrikeTravel,STRIKE_LUNGE,SWORD_WAVE_LUNGE,SWORD_WAVE_GLIDE,glideFraction,GLIDE_NEAR} from '../src/v03/strike-approach.js';
import {createCombatFeel,HIT_STOP} from '../src/v03/combat-feel.js';
import {createHitMarks,MARK_SECONDS,MARK_STATIONS} from '../src/v03/hit-marks.js';
import {PLAYER_STRIKES} from '../src/player-strikes.js';
import {VillageNavigation} from '../src/village-navigation.js';
import {ArenaNavigation} from '../src/navigation.js';
import {LEGACY_PLAYER_DIMENSIONS} from '../src/player-dimensions.js';
import {WarriorV2Controller} from '../src/warrior-v2.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {WAVE_TURN_RATE} from '../src/v03/sword-wave.js';

const deg=Math.PI/180;
function foe(x,z,{kind='wolf',hp=500,defense=null,radius=.5,y=0}={}){
 const e={kind,active:true,radius,hitCount:0,actor:{position:{x,y,z}},damage:[],knocks:0,
  brain:{hp,mode:'idle',defense,flash:0,flashDuration:.22,hit(h){if(this.defense)return false;this.hp=Math.max(0,this.hp-h.damage);return true;}},
  knockVelocity:{set(){e.knocks++;}},animator:{reactToHit(){}},
  onDamage(_at,damage,heavy,kind_){e.damage.push({damage,heavy,kind:kind_});},onChange(){}};
 return e;
}
function fixture({ground=()=>0,clear=()=>true,foes=[],navigation=null,scenery=()=>null,onAim=null}={}){
 const engine=new NullEngine();Object.assign(engine.getCaps(),{instancedArrays:true});
 const scene=new Scene(engine);
 const camera=new FreeCamera('camera',new Vector3(0,4,-6),scene);camera.setTarget(new Vector3(0,1,4));
 // NullEngine never uploads the shared one-texel cave sampler; the game marks it ready on first use.
 caveFogFallback(scene).getInternalTexture().isReady=true;
 const bursts=[],scars=[],trims=[];
 const wave=createSwordWave({scene,ground,clear,navigation,scenery,onAim,encounters:()=>foes,lightHit:()=>({push:2.5,skip:['bear']}),
  onBurst:(x,y,z)=>bursts.push({x,y,z}),onScar:(feet,heading,from,length,reveal)=>{scars.push({feet:{...feet},heading,from,length,reveal});return scars.length;},
  onScarTrim:(id,cut)=>trims.push({id,cut})});
 const mesh=scene.getMeshByName('v03-sword-wave');
 const drawn={calls:0,instances:0},submit=engine.drawElementsType.bind(engine);
 engine.drawElementsType=(fill,start,count,instances)=>{drawn.calls++;drawn.instances+=instances||0;return submit(fill,start,count,instances);};
 return {engine,scene,wave,mesh,bursts,scars,trims,foes,
  frame(){drawn.calls=0;drawn.instances=0;scene.render();return {...drawn};},
  fly(seconds,step=1/60){for(let t=0;t<seconds-1e-9;t+=step)wave.update(step);},
  dispose(){wave.dispose();scene.dispose();engine.dispose();}};
}
const feet0={x:0,y:0,z:0};
// One action: the controller's frames at these clip times.
function swing(wave,state,actionId,times,{feet=feet0,heading=0,level=1,bonus=0,blade=null}={}){
 let fired=0;
 for(const clipTime of times)fired+=wave.strike({state,actionId,clipTime},blade,feet,heading,level,bonus);
 return fired;
}
const frames=(from,to,step=.03)=>{const out=[];for(let t=from;t<=to+1e-9;t+=step)out.push(+t.toFixed(4));return out;};

test('a normal heavy volley pushes the struck monster into standing scenery and persists its destruction',async t=>{
 for(const kind of ['tree','boulder','stone'])for(const enabled of [false,true]){
  const target=DESTRUCTIBLES.find(d=>d.kind===kind&&d.mapId==='great-plains');
  const mob=foe(target.x,target.z-2.3,{kind:'gray-wolf',hp:999});
  mob.knockVelocity=new Vector3();
  const obstacle={id:target.id,x:target.x,z:target.z,radius:.4,height:2};
  const navigation=new VillageNavigation(kind==='stone'?[]:[obstacle]);
  const record={placement:{id:target.id},meshes:[{}],min:{x:target.x-.4,y:0,z:target.z-.4},max:{x:target.x+.4,y:2,z:target.z+.4}};
  const world=mob.world={ground:{},mapId:target.mapId,navigation,heavyImpacts,terrain:{heightAt:()=>0},villagePrepared:{records:[record]}};
  const broken=[],contacts=[];
  world.onHeavyBodyContact=p=>contacts.push(p);
  world.destruction=createDestruction(world,{progress:{has:()=>false,destroy:(_,id)=>broken.push(id)},publish:()=>true,
   visualFactory:()=>({prepare:async()=>true,collapse:()=>true,update(){},dispose(){}})});
  world.destruction.enter();world.destruction.setEnabled(enabled);t.after(()=>world.destruction.dispose());
  const f=fixture({foes:[mob],navigation:()=>navigation,scenery:()=>world.destruction});t.after(()=>f.dispose());await f.wave.preparation;
  const marks=[];
  mob.hurtCapsules=()=>[{points:[[mob.actor.position.x,.3,mob.actor.position.z],[mob.actor.position.x,1.25,mob.actor.position.z]],radius:.45}];
  mob.onDamage=()=>{const p=f.wave.contact;marks.push(p.clone());assert.ok(p.z<mob.actor.position.z);assert.ok(p.y>=.3&&p.y<=1.7);};
  // The prop lies beyond the volley itself. Only the moving body can break it.
  const feet={x:target.x,y:0,z:target.z-8.3};
  assert.equal(swing(f.wave,'judgment',9,[0,.95],{feet,level:1}),3);
  for(let frame=0;frame<60;frame++){f.wave.update(1/60);heavyImpacts.update(mob,1/60);}
  assert.ok(marks.length>0);assert.equal(f.wave.contact,null);assert.ok(mob.actor.position.z>target.z-2);
  assert.deepEqual(broken,enabled?[target.id]:[],kind+' destruction option '+enabled);
  if(enabled)assert.ok(contacts.length>0);
 }
});

test('the skill: a fifth passive, five ranks, five languages; an older record loads it unlearned',()=>{
 assert.equal(PASSIVE_LIMITS.swordWave,SWORD_WAVE_MAX);assert.equal(SWORD_WAVE_MAX,5);
 assert.deepEqual(Object.keys(PASSIVE_LIMITS).at(-1),'swordWave','added last, so older records keep every point where it was');
 const old={totalXp:2000,skills:{weaponCare:2,guardTraining:1,greatAttack:3},quests:[]};
 const loaded=normalizeProgression(old);
 assert.equal(loaded.skills.swordWave,0);
 assert.deepEqual({weaponCare:loaded.skills.weaponCare,guardTraining:loaded.skills.guardTraining,greatAttack:loaded.skills.greatAttack},{weaponCare:2,guardTraining:1,greatAttack:3});
 assert.equal(progressionStatus(loaded).spent,6);
 assert.equal(normalizeProgression({...old,skills:{...old.skills,swordWave:9}}).skills.swordWave,5,'clamped to the limit');
 const cell=PASSIVE_CELLS.find(row=>row.id==='swordWave');
 assert.deepEqual([cell.branch,cell.row,cell.col,cell.need],['sword',2,1,['combo']]);
 const combo=SKILL_TREE.find(row=>row.id==='combo');
 assert.ok(combo.col===cell.col&&combo.row<cell.row,'straight under the normal attack');
 const used=new Set([...SKILL_TREE,...PASSIVE_CELLS].map(row=>row.row+'/'+row.col));
 assert.equal(used.size,SKILL_TREE.length+PASSIVE_CELLS.length,'its own cell');
 assert.deepEqual(SWORD_WAVE_LEVELS.slice(1).map(s=>[s.range,s.damage,s.hits,s.width]),[[6,.6,2,1],[7,.7,3,1.15],[8,.8,4,1.3],[9,.9,5,1.45],[10,1,6,1.6]]);
 assert.equal(swordWaveStats(0),null);assert.equal(swordWaveStats(9),SWORD_WAVE_LEVELS[5]);
 assert.deepEqual(swordWaveText(0),{range:6,damage:60,hits:2,width:100},'the first rank is shown before a point is spent');
 assert.deepEqual(swordWaveText(3),{range:8,damage:80,hits:4,width:130});
});

test('every language names the skill and carries the numbers',async()=>{
 for(const lang of ['ko','en','ja','vi','zh']){
  const pack=(await import(`../src/v03/locales/${lang}.js`)).default;
  const ui=pack.ui??pack;
  assert.ok(ui['char.skill.swordWave'],lang+' name');
  const text=ui['char.skillText.swordWave'];
  for(const key of ['{range}','{damage}','{hits}','{width}'])assert.ok(text?.includes(key),lang+' '+key);
  assert.ok(text.includes(ui['char.skill.greatAttack']),lang+' names the excluded skill');
 }
});

test('unlearned: no wave from any swing, and nothing is drawn',async t=>{
 const f=fixture();t.after(()=>f.dispose());await f.wave.preparation;
 assert.equal(swing(f.wave,'slash',1,frames(0,1.5),{level:0}),0);
 assert.equal(swing(f.wave,'attack',2,frames(0,3),{level:0}),0);
 f.fly(1);
 assert.equal(f.wave.inspect().fired,0);assert.equal(f.mesh.isEnabled(false),false);
 assert.deepEqual(f.frame(),{calls:0,instances:0});
});

test('learned: the first normal swing and every swing of the combo fire at their contact moment, lying with the blade',async t=>{
 const f=fixture();t.after(()=>f.dispose());await f.wave.preparation;
 const heading=.6;
 // Slash: nothing before its cut crosses the line, one wave as it does.
 assert.equal(swing(f.wave,'slash',1,frames(0,.57),{heading}),0);
 assert.equal(swing(f.wave,'slash',1,[.6],{heading}),1);
 assert.equal(swing(f.wave,'slash',1,frames(.63,1.5),{heading}),0,'one per swing');
 let waves=f.wave.waves();
 assert.equal(waves.length,1);
 assert.ok(Math.abs(waves[0].heading-heading)<1e-9,'flies along the strike heading');
 assert.ok(Math.abs(waves[0].roll-WAVE_SWINGS.slash[0].roll)<1e-9&&Math.abs(waves[0].roll-24*deg)<1e-9,'a rising cut: a tilted crescent');
 // Thrust_Slash: the thrust (upright, narrow) and the follow-cut (the other way).
 assert.equal(swing(f.wave,'attack',2,frames(0,.87),{heading}),0);
 assert.equal(swing(f.wave,'attack',2,[.9],{heading}),1);
 assert.equal(swing(f.wave,'attack',2,frames(.93,1.53),{heading}),0);
 assert.equal(swing(f.wave,'attack',2,[1.56],{heading}),1);
 waves=f.wave.waves().filter(w=>w.actionId===2);
 assert.equal(waves.length,2);
 assert.ok(waves[0].thrust&&Math.abs(waves[0].roll-90*deg)<1e-9&&waves[0].span<WAVE_FLIGHT.span,'the thrust: upright and narrow');
 assert.ok(!waves[1].thrust&&Math.abs(waves[1].roll+20*deg)<1e-9);
 // The next slash of the chain (a new action) fires again; a slow frame that jumps the moment still fires once.
 assert.equal(swing(f.wave,'slash',3,[.3,.9],{heading}),1);
 assert.equal(f.wave.inspect().fired,4);
 // Hit-stun, Starfall, a plunge and the shield do not fire.
 assert.equal(f.wave.strike({state:'slash',actionId:4,clipTime:.7,staggered:true},null,feet0,0,1,0),0);
 assert.equal(f.wave.strike({state:'judgment',actionId:5,clipTime:1,greatAttack:{}},null,feet0,0,1),0);
 assert.equal(swing(f.wave,'plunge',7,frames(0,2)),0);
 assert.equal(swing(f.wave,'shieldPush',6,frames(0,2)),0);
});

test('the flying wave hits the first standing prop on arrival, with cover and guard taking priority',async t=>{
 const target=DESTRUCTIBLES.find(row=>row.kind==='house'),{id,mapId,x,z}=target;
 const rec={placement:{id},meshes:[{}],min:{x:x-4,y:0,z:z-4},max:{x:x+4,y:5,z:z+4}};
 const closed=new Set(),impacts=[],world={mapId,villagePrepared:{records:[rec]},v03:{surfaceImpact:(p,h)=>impacts.push(h)}};
 const scenery=createDestruction(world,{progress:{has:()=>false,destroy:(_,k)=>closed.add(k)},
  visualFactory:()=>({prepare:()=>true,dispose(){},collapse:()=>true}),publish:()=>true});
 scenery.enter();t.after(()=>scenery.dispose());
 let wall=true;const guards=[],f=fixture({foes:guards,scenery:()=>scenery,clear:(a,b)=>!wall||b.z>z+5});
 t.after(()=>f.dispose());await f.wave.preparation;
 const origin={feet:{x,y:0,z:z+7},heading:Math.PI,level:5};
 const fire=id=>swing(f.wave,'slash',id,[.6],origin);
 fire(1);f.fly(.8);assert.deepEqual(impacts,[],'solid cover intercepts');
 wall=false;guards.push(foe(x,z+5.6,{defense:'block'}));fire(2);f.fly(.8);
 assert.deepEqual(impacts,[],'the guard stops the front before the wall of the house');
 guards.length=0;fire(3);assert.deepEqual(impacts,[],'launch alone does not hurt it');f.fly(.8);
 assert.deepEqual(impacts,[false]);
 swing(f.wave,'judgment',4,[.94],origin);f.fly(1);
 assert.deepEqual(impacts,[false,true,true],'two of the three bolts finish the six remaining health');
 assert.ok(closed.has(id));
});

test('each release chooses the nearest living foe in rank range, otherwise the current facing',async t=>{
 const far=foe(0,6.01),near=foe(-3,0),other=foe(0,4),dead=foe(1,0,{hp:0});
 const f=fixture({foes:[far,other,dead,near]});t.after(()=>f.dispose());await f.wave.preparation;
 swing(f.wave,'slash',1,[.6],{heading:.4});
 assert.equal(f.wave.waves()[0].heading,-Math.PI/2);
 f.wave.reset();near.active=other.active=false;
 swing(f.wave,'attack',2,[.2],{heading:-1});
 swing(f.wave,'attack',2,[.9,1.56],{heading:.4});
 for(const w of f.wave.waves())assert.ok(Math.abs(w.heading-.4)<1e-9);
 f.wave.reset();
 swing(f.wave,'slash',3,[.6],{level:2,heading:.4});
 assert.equal(f.wave.waves()[0].heading,0);
});

test('a tracked wave turns at the rate limit, then keeps its bearing when its target dies',async t=>{
 const target=foe(0,6),other=foe(-4,4);
 const f=fixture({foes:[target]});t.after(()=>f.dispose());await f.wave.preparation;
 swing(f.wave,'slash',1,[.6]);target.actor.position.x=4;f.foes.push(other);
 f.wave.update(.01);
 const w=f.wave.waves()[0];
 assert.ok(Math.abs(w.heading-WAVE_TURN_RATE*.01)<1e-7);
 target.brain.hp=0;f.wave.update(.03);
 assert.equal(f.wave.waves()[0].heading,w.heading);
 f.wave.update(.03);assert.equal(f.wave.waves()[0].heading,w.heading);
});

test('a curved wave stops on a rotated wall or a ledge on the new route',async t=>{
 for(const kind of ['wall','ledge']){
  const nav=new VillageNavigation([{id:'wall',shape:'box',x:1.25,z:3.6,yaw:.2,halfWidth:.43,halfDepth:.38,radius:.58,height:2}]);
  const target=foe(0,6);
  const f=fixture({foes:[target],navigation:kind==='wall'?()=>nav:null,
   clear:(a,b)=>kind!=='wall'||nav.segmentClear(a,b,0,true),ground:(x,z)=>kind==='ledge'&&x>.15&&z>2?2:0});
  t.after(()=>f.dispose());await f.wave.preparation;
  swing(f.wave,'slash',1,[.6]);assert.ok(!f.wave.waves()[0].blocked);
  target.actor.position.x=4;
  f.fly(.8);assert.equal(f.bursts.length,1,kind);assert.equal(target.damage.length,0);
 }
});

test('a removed target leaves the front travelling straight without selecting its replacement',async t=>{
 const target=foe(2,4),f=fixture({foes:[target]});t.after(()=>f.dispose());await f.wave.preparation;
 swing(f.wave,'slash',1,[.6]);
 const heading=f.wave.waves()[0].heading;
 target.actor.position.x=-2;f.foes[0]=foe(-3,0);
 f.wave.update(.02);
 assert.equal(f.wave.waves()[0].heading,heading);
});

test('each delayed heavy wave makes its own lock at launch',async t=>{
 const front=foe(0,5),side=foe(-4,0);
 const turns=[];
 const f=fixture({foes:[front],onAim:(yaw,id)=>turns.push([yaw,id])});t.after(()=>f.dispose());await f.wave.preparation;
 swing(f.wave,'judgment',7,[PLAYER_STRIKES.judgment[0].from],{heading:.3});
 assert.equal(f.wave.waves()[0].heading,0);
 front.active=false;f.foes.push(side);f.wave.update(PLAYER_STRIKES.judgment[0].interval);
 assert.equal(f.wave.waves()[1].heading,-Math.PI/2);
 side.active=false;f.wave.update(PLAYER_STRIKES.judgment[0].interval);
 assert.ok(Math.abs(f.wave.waves()[2].heading-.3)<1e-8);
 assert.deepEqual(turns,[[0,7],[-Math.PI/2,7]],'the warrior turns at each targeted release and keeps facing on an empty release');
 f.fly(.3);assert.equal(turns.length,2,'flight steering never drives the warrior');
});

test('ordinary Judgment releases three consecutive waves at the native damage intervals and checks each new launch path once',async t=>{
 const target=foe(0,4),melee=foe(0,2);
 let groundReads=0,wallChecks=0;
 const f=fixture({foes:[target,melee],ground:()=>{groundReads++;return 0;},clear:()=>{wallChecks++;return true;}});
 t.after(()=>f.dispose());await f.wave.preparation;
 const heavy=PLAYER_STRIKES.judgment[0],bonus=3;
 assert.equal(swing(f.wave,'judgment',1,[heavy.from-.03]),0);f.wave.noteMelee(melee);
 assert.equal(swing(f.wave,'judgment',1,[heavy.from],{level:4,bonus}),3);
 assert.equal(f.wave.inspect().fired,1);assert.equal(f.wave.inspect().pending,2);
 assert.equal(f.frame().instances,1);
 assert.equal(swing(f.wave,'judgment',1,[heavy.from,heavy.from+.05],{level:4,bonus}),0);
 f.wave.update(heavy.interval-.001);assert.equal(f.wave.waves().length,1);
 f.wave.update(.001);assert.equal(f.frame().instances,2);
 f.wave.update(heavy.interval);assert.equal(f.frame().instances,3);
 const waves=f.wave.waves();
 assert.ok(waves[0].along>waves[1].along&&waves[1].along>waves[2].along,'separate moving fronts');
 const before=groundReads;f.fly(.8);
 assert.deepEqual(target.damage.map(hit=>hit.damage),heavy.burst.map(n=>waveDamage(n+bonus,4)));
 assert.equal(melee.damage.length,0);assert.equal(f.scars.length,1);
 assert.equal(wallChecks,3);assert.equal(groundReads,before);
 assert.equal(f.wave.inspect().fired,3);
});

test('each rank expands both the horizontal glowing mesh and collision across slash and upright thrust',async t=>{
 for(const [state,at] of [['slash',.6],['attack',.9]]){
  let baseGlow,baseReach;
  for(let level=1;level<=5;level++){
   const f=fixture();t.after(()=>f.dispose());await f.wave.preparation;
   swing(f.wave,state,1,[at],{level});
   const {reach}=f.wave.waves()[0],scale=SWORD_WAVE_LEVELS[level].width;
   assert.equal(f.mesh.getVertexBuffer('waveInfo').getData()[3],level,'per-instance lightning rank');
   const positions=f.mesh.getVerticesData('position'),matrix=f.mesh.thinInstanceGetWorldMatrices()[0].m;
   let min=Infinity,max=-Infinity;
   for(let i=0;i<positions.length;i+=3){
    const x=matrix[0]*positions[i]+matrix[4]*positions[i+1]+matrix[8]*positions[i+2];
    min=Math.min(min,x);max=Math.max(max,x);
   }
   baseGlow??=max-min;baseReach??=reach;
   assert.ok(Math.abs((max-min)/baseGlow-scale)<1e-6,state+' visible width rank '+level);
   assert.ok(Math.abs(reach/baseReach-scale)<1e-6,state+' hit width rank '+level);
   const inside=foe(reach-.01,4,{radius:0}),outside=foe(reach+.01,4,{radius:0});
   f.foes.push(inside,outside);f.fly(.8);
   assert.equal(inside.damage.length,1);assert.equal(outside.damage.length,0);
  }
 }
});

test('a wave starts at the blade tip and keeps the height of a swing made in the air',async t=>{
 const f=fixture({ground:()=>1});t.after(()=>f.dispose());await f.wave.preparation;
 const feet={x:0,y:1,z:0};
 swing(f.wave,'slash',1,[.6],{feet,blade:[[0,2,0],[0,2.4,1.6]]});
 let w=f.wave.waves()[0];
 assert.ok(Math.abs(w.start-1.6)<1e-9,'from the tip\'s forward reach');
 assert.ok(Math.abs(w.y-2.4)<1e-9,'at the tip\'s height first');
 f.fly(.3);w=f.wave.waves()[0];
 assert.ok(Math.abs(w.y-(1+WAVE_FLIGHT.cruise))<.02,'then just under waist height over the ground: '+w.y);
 // Mid-air (a jump's swing): it fires the same and keeps that height above the ground.
 const air=fixture({ground:()=>0});t.after(()=>air.dispose());await air.wave.preparation;
 assert.equal(swing(air.wave,'slash',7,[.6],{feet:{x:0,y:1.5,z:0}}),1);
 air.fly(.3);
 assert.ok(Math.abs(air.wave.waves()[0].y-(1.5+WAVE_FLIGHT.cruise))<.02);
 assert.equal(air.scars.length,0,'no scar under a wave high in the air');
});

test('a jumping warrior keeps grounded melee while the wave flies and hits at the visible blade height',async t=>{
 const groundFoe=foe(0,5),raisedFoe=foe(0,5,{y:3.3});
 const f=fixture({foes:[groundFoe,raisedFoe]});t.after(()=>f.dispose());await f.wave.preparation;
 const projectedBlade=[[0,.9,.5],[0,1.4,1.6]],lift=3.3;
 f.wave.strike({state:'slash',actionId:1,clipTime:.6},projectedBlade,feet0,0,5,0,lift);
 assert.ok(Math.abs(f.wave.waves()[0].y-(1.4+lift))<1e-6);
 assert.equal(projectedBlade[1][1],1.4,'the melee sample is shared and stays at foot height');
 f.fly(.4);assert.equal(groundFoe.damage.length,0);assert.equal(raisedFoe.damage.length,1);
 assert.equal(f.scars.length,0);
});

test('range per rank, measured past the tip; the low wave cuts a scar that opens at its speed',async t=>{
 for(let level=1;level<=5;level++){
  const f=fixture();t.after(()=>f.dispose());await f.wave.preparation;
  swing(f.wave,'slash',1,[.6],{level});
  const w=f.wave.waves()[0],range=SWORD_WAVE_LEVELS[level].range;
  assert.ok(Math.abs(w.end-(WAVE_FLIGHT.startMin+range))<1e-9,'level '+level+': '+w.end);
  const flight=range/WAVE_FLIGHT.speed;
  f.fly(flight*.5);assert.ok(f.wave.waves()[0].along<w.end,'still flying');
  f.fly(flight*.5+.05);assert.ok(f.wave.waves()[0]?.fading??true,'at the end of its range it fades');
  f.fly(WAVE_FLIGHT.burst+.05);assert.equal(f.wave.waves().length,0);
  assert.equal(f.bursts.length,0,'open ground: no burst');
  assert.equal(f.scars.length,1);
  assert.ok(Math.abs(f.scars[0].length-range)<1e-9&&Math.abs(f.scars[0].reveal-range/WAVE_FLIGHT.speed)<1e-9);
 }
});

test('damage is a part of the blow that fired it; each foe is cut once per wave, nearest first, up to the rank\'s count',async t=>{
 for(const level of [1,5]){
  const line=[2,3,4,5,6,7,8].map(z=>foe(0,z));
  const f=fixture({foes:line});t.after(()=>f.dispose());await f.wave.preparation;
  swing(f.wave,'slash',1,[.6],{level,bonus:6});
  f.fly(1.2);
  const blow=PLAYER_STRIKES.slash[0].damage+6,expected=waveDamage(blow,level);
  assert.equal(expected,Math.round(blow*SWORD_WAVE_LEVELS[level].damage));
  const hit=line.filter(e=>e.damage.length);
  assert.equal(hit.length,Math.min(line.length,SWORD_WAVE_LEVELS[level].hits),'level '+level);
  assert.deepEqual(hit,line.slice(0,hit.length),'nearest first');
  for(const e of hit){assert.equal(e.damage.length,1,'once');assert.deepEqual(e.damage[0],{damage:expected,heavy:false,kind:'enemy'});assert.equal(e.brain.hp,500-expected);}
  assert.equal(f.wave.inspect().hits,hit.length);
  if(level===1)assert.ok(f.trims.length===1&&f.trims[0].cut<1,'its scar ends with the wave');
 }
 // The thrust and the follow-cut use their own windows.
 assert.equal(waveDamage(PLAYER_STRIKES.attack[0].damage,1),Math.round(18*.6));
});

test('a foe beside the line, behind the start or far above is not cut; one that keeps pace is cut once',async t=>{
 const side=foe(3,4),behind=foe(0,.2),above=foe(0,5,{y:6}),pacing=foe(0,3);
 const f=fixture({foes:[side,behind,above,pacing]});t.after(()=>f.dispose());await f.wave.preparation;
 swing(f.wave,'slash',1,[.6],{level:5});
 for(let i=0;i<40;i++){f.wave.update(1/60);const w=f.wave.waves()[0];if(w)pacing.actor.position.z=w.along+.1;}
 assert.equal(side.damage.length,0);assert.equal(behind.damage.length,0);assert.equal(above.damage.length,0);
 assert.equal(pacing.damage.length,1);
 // The next swing's wave may cut it again, once.
 pacing.actor.position.z=4;swing(f.wave,'slash',2,[.6],{level:5});f.fly(1);
 assert.equal(pacing.damage.length,2);
});

test('the swing\'s own melee target is left to the blade; a raised guard stops the wave',async t=>{
 const front=foe(0,1.6),behind=foe(0,3),guard=foe(0,2.5,{defense:'block'}),past=foe(0,4);
 const f=fixture({foes:[front,behind]});t.after(()=>f.dispose());await f.wave.preparation;
 swing(f.wave,'slash',1,[.3]);f.wave.noteMelee(front);swing(f.wave,'slash',1,[.6]);
 f.fly(1);
 assert.equal(front.damage.length,0,'already cut by that swing');assert.equal(behind.damage.length,1);
 const g=fixture({foes:[guard,past]});t.after(()=>g.dispose());await g.wave.preparation;
 swing(g.wave,'slash',1,[.6],{level:5});g.fly(1);
 assert.equal(guard.damage.length,0);assert.equal(past.damage.length,0,'nothing behind the shield');
 assert.equal(g.bursts.length,1,'it breaks on the guard');
 assert.ok(g.bursts[0].z<2.5);
});

test('walls, rocks and trees stop it with a small burst; one at the blade stops it at once',async t=>{
 const f=fixture({clear:(_from,to)=>to.z<4});t.after(()=>f.dispose());await f.wave.preparation;
 swing(f.wave,'slash',1,[.6],{level:5});
 const w=f.wave.waves()[0];
 assert.ok(w.end<4&&w.end>3.9,'clipped before the wall: '+w.end);assert.ok(w.blocked);
 const target=foe(0,6),touchingWall=foe(0,4.1,{radius:.5});f.foes.push(target,touchingWall);
 f.fly(1);
 assert.equal(target.damage.length,0,'nothing past the wall');
 assert.equal(touchingWall.damage.length,0,'the radius of a foe behind the wall cannot leak a hit through it');
 assert.equal(f.bursts.length,1);assert.ok(Math.abs(f.bursts[0].z-w.end)<1e-6);
 const wall=fixture({clear:()=>false});t.after(()=>wall.dispose());await wall.wave.preparation;
 swing(wall.wave,'slash',1,[.6]);
 assert.equal(wall.bursts.length,1,'the light breaks at the blade');assert.equal(wall.scars.length,0);
 wall.fly(.5);assert.equal(wall.wave.waves().length,0);
 // A ledge (a step over a metre) ends it before the drop.
 const ledge=fixture({ground:(_x,z)=>z>5?-3:0});t.after(()=>ledge.dispose());await ledge.wave.preparation;
 swing(ledge.wave,'slash',1,[.6],{level:5});
 assert.ok(ledge.wave.waves()[0].end<=5);
});

test('two successive cuts keep their own melee targets while the previous wave is flying',async t=>{
 const first=foe(0,4),second=foe(0,5);
 const f=fixture({foes:[first,second]});t.after(()=>f.dispose());await f.wave.preparation;
 swing(f.wave,'attack',1,[.6]);f.wave.noteMelee(first);swing(f.wave,'attack',1,[.9]);
 swing(f.wave,'attack',1,[1.2,1.56]);f.wave.noteMelee(second);
 swing(f.wave,'slash',2,[0]);f.fly(1);
 assert.equal(first.damage.length,1,'only the follow-cut wave can hit the first melee target');
 assert.equal(second.damage.length,1,'only the thrust wave can hit the second melee target');
});

test('one pooled mesh: at most six waves in one draw, none when idle, and the program exists before the first wave',async t=>{
 const f=fixture();t.after(()=>f.dispose());
 await f.wave.preparation;
 assert.equal(f.wave.ready,true);
 const programs=Object.keys(f.engine._compiledEffects).length;
 assert.ok(programs>=1);
 assert.ok(f.mesh.material.isReady(f.mesh,true),'ready in the instanced mode it is drawn in');
 assert.deepEqual(f.frame(),{calls:0,instances:0},'idle: no draws');
 const meshes=f.scene.meshes.length,materials=f.scene.materials.length;
 for(let id=1;id<=SWORD_WAVE_CAPACITY+3;id++)swing(f.wave,'slash',id,[.6],{heading:id*.2,level:5});
 assert.equal(f.wave.inspect().flying,SWORD_WAVE_CAPACITY,'the oldest give way');
 assert.equal(f.scene.meshes.length,meshes);assert.equal(f.scene.materials.length,materials);
 assert.deepEqual(f.frame(),{calls:1,instances:SWORD_WAVE_CAPACITY},'all of them in one draw');
 f.fly(.1);f.frame();
 assert.equal(Object.keys(f.engine._compiledEffects).length,programs,'no program is made in the fight');
 f.fly(1.5);
 assert.equal(f.mesh.isEnabled(false),false);assert.equal(f.wave.active,false);
 assert.deepEqual(f.frame(),{calls:0,instances:0});
 const info=f.wave.inspect();
 assert.equal(info.vertices,WAVE_VERTICES);assert.equal(info.indices,WAVE_INDICES);
 assert.ok(WAVE_VERTICES<=100&&WAVE_INDICES/3<=96,'a light shape: '+WAVE_VERTICES+' vertices, '+WAVE_INDICES/3+' triangles');
 // Map leave: emptied at once.
 swing(f.wave,'slash',50,[.6]);f.wave.reset();
 assert.equal(f.wave.waves().length,0);assert.equal(f.mesh.isEnabled(false),false);
});

test('making and releasing the wave four times leaves the scene as it was',async()=>{
 const engine=new NullEngine();Object.assign(engine.getCaps(),{instancedArrays:true});
 const scene=new Scene(engine);new FreeCamera('camera',new Vector3(0,3,-6),scene);
 caveFogFallback(scene).getInternalTexture().isReady=true;
 const count=()=>[scene.meshes.length,scene.materials.length,scene.textures.length,scene.geometries.length,scene.transformNodes.length,scene.onDisposeObservable.observers.length];
 const before=count(),refs=[],foes=[foe(0,3)];
 async function strikeAndRelease(round){
  const wave=createSwordWave({scene,encounters:()=>foes});
  await wave.preparation;
  wave.strike({state:'slash',actionId:round+1,clipTime:.7},null,feet0,0,3,0);wave.update(1/30);scene.render();
  refs.push(new WeakRef(wave.mesh));
  wave.dispose();
  assert.equal(wave.mesh.isDisposed(),true);
 }
 for(let round=0;round<4;round++){
  // Leave the owner function before checking reachability across an async suspension.
  await strikeAndRelease(round);
  await new Promise(resolve=>setTimeout(resolve,5));
  assert.deepEqual(count(),before,'round '+round);
 }
 if(globalThis.gc){await new Promise(resolve=>setTimeout(resolve,0));globalThis.gc();assert.equal(refs.filter(ref=>ref.deref()).length,0);}
 const wave=createSwordWave({scene});scene.dispose();assert.equal(wave.mesh.isDisposed(),true);
 engine.dispose();
});

test('combat-feel: a wave\'s first cut stops briefly, later ones do not; a felled foe is a kill; no streak or counter',()=>{
 const impacts=[],ctrl={state:'slash',action:{id:1}};
 const feel=createCombatFeel({controller:()=>ctrl,onImpact:kind=>impacts.push(kind),reduced:()=>true,vibrate:()=>false,lessonsOpen:()=>true,onTip:()=>{throw Error('no tip');}});
 const live={brain:{hp:10}},dead={brain:{hp:0}};
 feel.wave(live,true);
 assert.equal(feel.inspect().stop,HIT_STOP.wave);assert.ok(HIT_STOP.wave>HIT_STOP.light&&HIT_STOP.wave<HIT_STOP.heavy);
 feel.update(1);feel.wave(live,false);
 assert.equal(feel.inspect().stop,0,'no stop for the foes it passes on');
 feel.wave(dead,false);
 assert.equal(feel.inspect().stop,HIT_STOP.waveKill);
 assert.deepEqual(impacts,['wave','wave','waveKill']);
 for(let i=0;i<10;i++)feel.wave(live,true);
 const state=feel.inspect();
 assert.equal(state.light,0,'not a plain hit for the heavy lesson');assert.equal(state.counterHits,0);assert.equal(state.waves,13);
 feel.dispose();
});

test('the wave scar: the heavy\'s groove, longer, without sparks, opening at the wave\'s pace and cut short',async t=>{
 const engine=new NullEngine();Object.assign(engine.getCaps(),{instancedArrays:true});
 const scene=new Scene(engine);new FreeCamera('camera',new Vector3(0,3,-6),scene);
 caveFogFallback(scene).getInternalTexture().isReady=true;
 let time=0;const marks=createHitMarks({scene,ground:()=>0,now:()=>time});
 t.after(()=>{marks.dispose();scene.dispose();engine.dispose();});
 await marks.preparation;
 const groove=scene.getMeshByName('v03-sword-marks');
 const id=marks.mark({x:0,y:0,z:0},0,.45,1.6,6,6/18,false);
 assert.ok(id>0);
 const motion=groove.getVerticesData('markMotion'),info=groove.getVerticesData('markInfo'),position=groove.getVerticesData('position');
 assert.ok(Math.abs(position[3*((MARK_STATIONS-1)*3+1)+2]-7.6)<1e-6,'from 1.6 m to 7.6 m');
 assert.equal(motion[0],1);assert.ok(Math.abs(motion[1]-6/18)<1e-6,'opens in the wave\'s time');
 const firstSpark=MARK_STATIONS*3;assert.equal(info[4*firstSpark+2],0,'no sparks');
 assert.equal(marks.trim(id,.5),true);
 assert.equal(groove.getVerticesData('markMotion')[0],.5);
 assert.equal(marks.trim(999,.5),false);
 // It lives as long as the heavy's mark after it has fully opened.
 time+=(MARK_SECONDS+.2)*1000;marks.tick();assert.equal(marks.inspect().live,1);
 time+=.2*1000;marks.tick();assert.equal(marks.inspect().live,0);
 // A heavy's own groove is unchanged: sparks and the short reveal.
 const heavy=marks.mark({x:0,y:0,z:0},0);
 assert.ok(heavy>0);
 assert.ok(groove.getVerticesData('markMotion')[1]-.07<1e-6);
});

// ---- the advance (strike-approach.js) ----
const player=()=>({position:new Vector3(0,0,0),rotation:{y:0}});
function lunge(profile,state,duration,{foe:target=null,manual=false,ratio=1,step=.03}={}){
 const ledger={},who=player(),track=[];let total=0;
 for(let t=0;t<=duration+1e-9;t+=step){
  const d=strikeLungeStep(ledger,who,{actionId:1,state,clipTime:t},profile[state],target,null,manual,ratio,duration,step/1.8,true);
  total+=d;track.push([+t.toFixed(3),d]);
 }
 return {total,track,ledger};
}
test('with the skill and no foe near, each swing glides forward inside its airborne beat; a near foe keeps the lunge',()=>{
 assert.equal(SWORD_WAVE_LUNGE.judgment,STRIKE_LUNGE.judgment,'the heavy is untouched');
 for(const [state,duration] of [['slash',1.5],['attack',3]]){
  const glide=SWORD_WAVE_GLIDE[state];
  assert.ok(glide.distance>=.6&&glide.distance<=.9);
  const shares=glide.segments.reduce((sum,s)=>sum+s[2],0);assert.ok(Math.abs(shares-1)<1e-9);
  for(const ratio of [1,.9]){
   const free=lunge(SWORD_WAVE_LUNGE,state,duration,{ratio});
   assert.ok(Math.abs(free.total-glide.distance*ratio)<1e-6,state+' advances '+glide.distance*ratio+': '+free.total);
   // Only inside the glide segments, eased in and out (no jump in speed at either end).
   for(const [t,d] of free.track)if(d>1e-9)assert.ok(glide.segments.some(([a,b])=>t>a-1e-9&&t<b+.031),state+' moves at '+t);
   const peak=Math.max(...free.track.map(([,d])=>d));
   const first=free.track.find(([,d])=>d>1e-9)[1];assert.ok(first<peak*.35,'eases in');
  }
  assert.ok(Math.abs(glideFraction(glide.segments,0))<1e-12&&Math.abs(glideFraction(glide.segments,duration)-1)<1e-12);
  // A direction held (manual) glides the same.
  assert.ok(Math.abs(lunge(SWORD_WAVE_LUNGE,state,duration,{manual:true}).total-glide.distance)<1e-6);
  // A foe within the lunge's reach: exactly the lunge, never the glide on top.
  const near=foe(0,2.2);near.active=true;
  const regular=lunge(STRIKE_LUNGE,state,duration,{foe:near}),skill=lunge(SWORD_WAVE_LUNGE,state,duration,{foe:near});
  assert.deepEqual(skill.track,regular.track,state+': not doubled');
  assert.ok(skill.total<=STRIKE_LUNGE[state].distance+1e-9);
  // A foe further away: the glide, still stopping short of it.
  const far=foe(0,1.3+STRIKE_LUNGE[state].distance+GLIDE_NEAR+.3);
  const toward=lunge(SWORD_WAVE_LUNGE,state,duration,{foe:far});
  assert.ok(toward.ledger.glide,'glides toward it');assert.ok(toward.total<=far.actor.position.z-1.3+1e-9);
 }
});

test('a far chain candidate cannot turn the warrior away from a prop or an empty forward shot',()=>{
 for(const state of ['slash','attack','judgment']){
  const actor=player(),lock=foe(35,28),ledger={},profile=SWORD_WAVE_LUNGE[state];
  for(let i=0;i<40;i++)strikeLungeStep(ledger,actor,{actionId:1,state,clipTime:i/60},profile,lock,null,false,1,2,1/60,true,0);
  assert.equal(actor.rotation.y,0,state);
 }
});

test('the glide is navigation-checked: a rock on the line stops the warrior at its edge',()=>{
 const navigation=new ArenaNavigation([{id:'rock',x:0,z:1,radius:.5,height:2}]);
 const world={navigation,terrain:null},who=player(),ledger={};
 for(let t=0;t<=1.5;t+=.03){
  const action={actionId:1,state:'slash',clipTime:t};
  const step=strikeLungeStep(ledger,who,action,SWORD_WAVE_LUNGE.slash,null,null,true,1,1.5,.03/1.8,true);
  applyStrikeTravel(who,action,0,step,world,[],100,LEGACY_PLAYER_DIMENSIONS,null);
 }
 assert.ok(who.position.z<=1-.5-LEGACY_PLAYER_DIMENSIONS.moveRadius+1e-3,'stopped before the rock: '+who.position.z);
});

test('the controller carries the rank; a new warrior starts unlearned',()=>{
 const c=new WarriorV2Controller({durations:{idle:1,run:1,slash:1.5,attack:3,judgment:4.33,shieldPush:2.4,dodge:2.5,knockdown:2.3,getUp:1}});
 assert.equal(c.swordWaveLevel,0);
});

test('main.js and boot.js wire the wave, the whip and the glide at their connection points',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 const aim=main.indexOf('meleeAim?.apply(combatResult,actor,meleeAimDt);'),pose=main.indexOf('world.v03?.strikePose?.(combatResult,actor,animator,meleeAimDt);'),sample=main.indexOf('let sample=strikeSampler.sample(');
 assert.ok(aim>0&&pose>aim&&sample>pose,'the whip after the melee aim, before the blade is sampled');
 assert.ok(main.includes('world.v03?.strikeFrame?.(combatResult,sample?.blade??null,actor.position,strikeHeading(combatResult.state),attackBonus,strikeLift,waveFacing());'));
 assert.match(main,/world\.v03\?\.prepareHitMarks\?\.\(\);[^\n]*world\.v03\?\.prepareSwordWave\?\.\(controller\.swordWaveLevel\);/,'made behind each map-loading cover');
 const boot=readFileSync(new URL('../src/v03/boot.js',import.meta.url),'utf8');
 assert.match(boot,/function resetGreatAttackFx\(\)\{[^}]*swordWave\?\.reset\(\)/,'map leave empties the waves');
 assert.match(boot,/swordWave\?\.dispose\(\);swordWave=null;strikeWhip\?\.dispose\(\);strikeWhip=null;/,'released with boot');
 // 0.4: a cast or an ally's cut of the party counts like the wave: no hit stop, never the first strike.
 assert.match(boot,/if\(kind==='enemy'&&\(swordWave\?\.striking\|\|party\.striking\)\)combatFeel\.wave\(foe,!party\.striking&&swordWave\.firstStrike\);/);
 assert.match(boot,/swordWave\.update\(dt\*story\.timeScale\*combatFeel\.timeScale\)/,'game time');
 assert.match(boot,/lunge&&waveLevel\(\)>0\?SWORD_WAVE_LUNGE:lunge/);
 const services=readFileSync(new URL('../src/v03/town-services.js',import.meta.url),'utf8');
 assert.ok(services.includes('c.swordWaveLevel=s.progression.skills.swordWave??0;'));
});
