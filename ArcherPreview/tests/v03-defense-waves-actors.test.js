// Jeffrey's defense errand with the real chapter foes (GLB rigs, NullEngine):
// shared sources, the march on the palisade, tuned hits, release with the visit.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {FreeCamera,NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {V03_MONSTER_HP_MULTIPLIER} from '../src/v03/monster-hp.js';
import {PlayerCombat} from '../src/player-combat.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {acquireFoeWeapon,mountEnemyWeapon} from '../src/v03/foe-weapons.js';
import {createChapterEnemyFactory} from '../src/v03/chapter-enemy-encounter.js';
import {createWaveRaid,wavePlan} from '../src/v03/defense-waves.js';
import {ERRANDS} from '../src/v03/data/chapter1.js';
import {villageTravelLimit,clampVillageExit} from '../src/map-travel.js';
import {setWorldCharacter,setEnemyTravelRule} from '../src/world-limits.js';
import {CHAPTER_COMBAT} from '../src/v03/chapter-enemy-brain.js';

const STEP=ERRANDS.find(errand=>errand.id==='W01').steps[0];
async function readRig(scene,url){
 // As in v03-chapter-enemy-encounter.test.js: real skinned meshes, no texture codec.
 const raw=await fs.readFile(url),jsonLength=raw.readUInt32LE(12),doc=JSON.parse(raw.subarray(20,20+jsonLength));
 delete doc.textures;delete doc.images;delete doc.extensionsUsed;delete doc.extensionsRequired;
 for(const mat of doc.materials??[])if(mat.pbrMetallicRoughness)delete mat.pbrMetallicRoughness.baseColorTexture;
 const json=Buffer.from(JSON.stringify(doc)),padded=Math.ceil(json.length/4)*4;
 const bytes=Buffer.alloc(20+padded+raw.length-20-jsonLength,32);
 raw.copy(bytes,0,0,20);bytes.writeUInt32LE(bytes.length,8);bytes.writeUInt32LE(padded,12);
 json.copy(bytes,20);raw.copy(bytes,20+padded,20+jsonLength);
 return readBinaryMapContainer(scene,new Uint8Array(bytes),new URL('.',url).href,{fileName:url.pathname.split('/').pop()});
}
const until=async(ok,label,ms=60000)=>{const end=Date.now()+ms;while(!ok()){if(Date.now()>end)throw new Error('timed out: '+label);await new Promise(r=>setTimeout(r,5));}};

test('a stage brings real foes in, marches them on the palisade, tunes their hits and releases them with the visit',async()=>{
 setWorldCharacter('warrior-v3');
 setEnemyTravelRule({limit:(p,r)=>villageTravelLimit(p,r+.5)-.5,clamp:clampVillageExit});
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 caveFogFallback(scene).getInternalTexture().isReady=true;
 scene.activeCamera=new FreeCamera('camera',new Vector3(0,2,3),scene);
 const player=new TransformNode('player',scene);player.position.set(0,0,27);
 const world={scene,mapId:'village',shadows:{addShadowCaster(){},removeShadowCaster(){}}};
 const battle={combat:new PlayerCombat(),encounters:[],bossChanged(){}};battle.combat.reset();
 const loads=new Map(),defeats=[];
 const loadEnemies=async()=>({createChapterEnemyFactory:options=>createChapterEnemyFactory({...options,incremental:false,
  loadModel:(scene,url,signal)=>{const name=url.pathname.split('/').pop();loads.set(name,(loads.get(name)??0)+1);return readRig(scene,url,signal);},
  mountWeapon:(scene,owner,kind)=>mountEnemyWeapon(scene,owner,kind,(scene,id)=>acquireFoeWeapon(scene,id,readRig))})});
 const raid=createWaveRaid({world,battle,getPlayer:()=>player,onDefeat:event=>defeats.push(event),loadEnemies,onError:(label,error)=>{throw error;}});
 try{
  const plan=wavePlan(STEP,5);// 4 goblins, 2 archers, 1 hobgoblin
  assert.ok(raid.begin(plan));
  await until(()=>raid.alive===6&&!raid.pending,'six foes');
  assert.equal(battle.encounters.length,6);
  assert.equal(loads.get('goblin-warrior.glb'),1,'one source for every goblin');assert.equal(loads.get('goblin-archer.glb'),1);
  const foes=[...battle.encounters];
  for(const foe of foes)assert.ok(foe.actor.position.z>=65,'they come from the village’s north edge, beyond the palisade');
  const goblin=foes.find(foe=>foe.kind==='goblin-warrior');
  assert.equal(goblin.brain.maxHp,Math.round(415*1.2));assert.equal(goblin.profile.damage,Math.round(68*1.1));
  assert.equal(goblin.attackDamage({damage:68}),Math.round(68*1.1));
  // Nothing moves before the talk ends.
  const before=goblin.actor.position.z;
  for(let i=0;i<20;i++){for(const foe of foes)foe.update(.05,player);raid.update(.05);}
  assert.ok(Math.abs(goblin.actor.position.z-before)<.05,'they wait outside');
  raid.go();
  for(let i=0;i<400;i++){for(const foe of foes)foe.update(.05,player);raid.update(.05);}
  assert.ok(goblin.actor.position.z<58&&goblin.brain.engaged&&!goblin.brain.returning,`the goblin invaded into the village (z ${before.toFixed(1)} → ${goblin.actor.position.z.toFixed(1)})`);
  // Retreating deeper into Montheim village must NOT leash wave foes back to the entrance.
  player.position.set(0,0,-15);
  const midZ=goblin.actor.position.z;
  for(let i=0;i<160;i++){for(const foe of foes)foe.update(.05,player);raid.update(.05);}
  assert.ok(goblin.brain.engaged&&!goblin.brain.returning,'still engaged deep inside the village');
  assert.ok(goblin.actor.position.z<midZ-5,`keeps pursuing deeper into town (z ${midZ.toFixed(1)} → ${goblin.actor.position.z.toFixed(1)})`);
  // 0.3 dialogue open: engaged foes must hold off attacks, arrows and damage until dialogue closes.
  world.gameplayV03=true;
  world.v03={story:{dialogueOpen:true}};
  const archer=foes.find(foe=>foe.kind==='goblin-archer');
  player.position.set(goblin.actor.position.x,0,goblin.actor.position.z-1);
  const hpBefore=battle.combat.hp;
  for(let i=0;i<60;i++){for(const foe of foes)foe.update(.05,player);raid.update(.05);}
  assert.notEqual(goblin.brain.mode,'attack','goblin does not attack while dialogue is open');
  assert.notEqual(archer.brain.mode,'attack','archer does not attack while dialogue is open');
  assert.equal(archer.flying,false,'archer does not launch arrows while dialogue is open');
  assert.equal(goblin.receiveBossHit({damage:40,bodyContact:true}),false,'melee hit is ignored during dialogue');
  goblin.hitPlayer(40,goblin.actor.position);
  goblin.poisonPlayer(15);
  assert.equal(battle.combat.hp,hpBefore,'player takes zero damage while dialogue is open');
  // 0.2 isolation: dialogue flag does nothing when gameplayV03 is false.
  world.gameplayV03=false;
  assert.equal(goblin.dialoguePaused,false,'0.2 ignores 0.3 dialogue pause');
  world.gameplayV03=true;
  world.v03.story.dialogueOpen=false;
  let attackedAfterClose=false;
  for(let i=0;i<80;i++){for(const foe of foes)foe.update(.05,player);raid.update(.05);if(goblin.brain.mode==='attack')attackedAfterClose=true;}
  assert.ok(attackedAfterClose,'goblin resumes attacking once dialogue closes');
  // One falls: the next (the hobgoblin, last in the queue) comes in.
  goblin.brain.hit({damage:9999});goblin.update(.02,player);goblin.update(.02,player);
  assert.equal(defeats.length,1);assert.equal(defeats[0].wave,5);assert.equal(defeats[0].family,'goblin');assert.equal(defeats[0].kind,'goblin-warrior');
  raid.update(.3);
  await until(()=>raid.alive===6&&!raid.pending,'the next one');
  assert.ok(battle.encounters.some(foe=>foe.kind==='hobgoblin-boss'));
  const elite=battle.encounters.find(foe=>foe.kind==='hobgoblin-boss');
  assert.equal(elite.brain.maxHp,Math.round(CHAPTER_COMBAT['hobgoblin-boss'].hp*1.2*.6*V03_MONSTER_HP_MULTIPLIER));assert.ok(elite.waveElite);
  assert.equal(raid.left,6);
 }finally{
  setEnemyTravelRule(null);raid.dispose();
  assert.equal(battle.encounters.length,0,'the visit releases every foe');
  assert.equal(scene.skeletons.length,0);assert.equal(scene.animationGroups.length,0);
  scene.dispose();engine.dispose();
 }
});
