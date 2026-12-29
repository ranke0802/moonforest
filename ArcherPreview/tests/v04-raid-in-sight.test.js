// Whoever is there to be fought is there to be seen (user 2026-12-29, at the edge of the forest: "허공에 스킬을 타격함. 모델이 안나오는거 같음").
// The raid of E23 with the real data, the real goblins (their files, without textures), the real battle loop and the camp that lives on that spot.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {FreeCamera,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {createChapter2,tick,useFrameClock} from './helpers/chapter2-fixture.js';
import {BossBattle} from '../src/boss-battle.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {isRuntimeOutline} from '../src/character-outlines.js';
import {encounterInCombat} from '../src/combat-readability.js';
import {isEnemySolid} from '../src/enemy-collision.js';
import {GONE,canStrike,drawn,putAway} from '../src/foe-seen.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {VillageNavigation} from '../src/village-navigation.js';
import {setWorldCharacter} from '../src/world-limits.js';
import {createChapterEnemyFactory} from '../src/v03/chapter-enemy-encounter.js';
import {createChapterWildlife} from '../src/v03/chapter-wildlife.js';
import {acquireFoeWeapon,mountEnemyWeapon} from '../src/v03/foe-weapons.js';
import {createVolley} from '../src/v03/party/party-volley.js';

async function readRig(scene,url){
 const raw=await fs.readFile(url),jsonLength=raw.readUInt32LE(12),doc=JSON.parse(raw.subarray(20,20+jsonLength));
 delete doc.textures;delete doc.images;delete doc.extensionsUsed;delete doc.extensionsRequired;
 for(const mat of doc.materials??[])if(mat.pbrMetallicRoughness)delete mat.pbrMetallicRoughness.baseColorTexture;
 const json=Buffer.from(JSON.stringify(doc)),padded=Math.ceil(json.length/4)*4,bytes=Buffer.alloc(20+padded+raw.length-20-jsonLength,32);
 raw.copy(bytes,0,0,20);bytes.writeUInt32LE(bytes.length,8);bytes.writeUInt32LE(padded,12);json.copy(bytes,20);raw.copy(bytes,20+padded,20+jsonLength);
 return readBinaryMapContainer(scene,new Uint8Array(bytes),new URL('.',url).href,{fileName:url.pathname.split('/').pop()});
}
// What is really in the picture: every mesh of the body with a surface, as the engine would take it.
const bodyOf=foe=>foe.asset.meshes.filter(mesh=>mesh.getTotalVertices()&&!isRuntimeOutline(mesh));
const seen=foe=>{const body=bodyOf(foe);return body.length>0&&body.every(mesh=>mesh.isEnabled()&&mesh.isVisible&&mesh.visibility===1)&&foe.actor.position.y>-1;};

async function field(t,at){
 const real=console.warn;console.warn=(...a)=>{if(!/unavailable|skipped/.test(String(a[0])))real(...a);};t.after(()=>{console.warn=real;});
 setWorldCharacter('warrior-v4');const restore=useFrameClock(),g=createChapter2({at}),{scene,world,hero}=g;scene.useRightHandedSystem=true;caveFogFallback(scene).getInternalTexture().isReady=true;
 const camera=scene.activeCamera=new FreeCamera('camera',new Vector3(0,6,45),scene);
 // As the ground of the forest does it: whoever stands on it is set on it (what lifted the hidden ones back up).
 world.terrain.place=p=>{p.y=0;return p;};Object.assign(world,{navigation:new VillageNavigation([]),gameplayV03:true,shadows:{addShadowCaster(){},removeShadowCaster(){}}});
 const hurt=[],battle=new BossBattle(world,()=>{},(...a)=>hurt.push(a),()=>{});
 Object.defineProperties(g.battle,{encounters:{get:()=>battle.encounters,set(v){battle.encounters=v;}},combatCount:{get:()=>battle.combatCount}});
 const factory=options=>createChapterEnemyFactory({...options,battle,incremental:false,loadModel:readRig,mountWeapon:(s,owner,kind)=>mountEnemyWeapon(s,owner,kind,(s2,id)=>acquireFoeWeapon(s2,id,readRig))});
 g.foes.module.createChapterEnemyFactory=factory;
 const camp=createChapterWildlife({world,battle,getPlayer:()=>hero,makeEnemies:factory,onDefeat:event=>g.story.defeat(event)}),eye=new Vector3();
 let away=false;
 const frame=async(dt=1/30)=>{
  g.frame(dt);camp.update(dt);battle.combat.hp=battle.combat.maxHp;if(battle.active)battle.update(dt,hero);battle.poseAndContacts(hero,{state:'idle',actionId:null},null,null);
  camera.position.copyFromFloats(hero.position.x,6,hero.position.z+(away?400:9));eye.copyFrom(camera.position);for(const foe of battle.encounters)foe.updateRenderRange(eye);
  await tick();check();
 };
 // The rule, every frame: alive and in the picture's reach is drawn; and what is not drawn is nobody's target, in no fight and in no one's way.
 const stats={foes:new Set(),frames:0,hidden:new Set()};
 function check(){
  stats.frames++;for(const foe of battle.encounters){
   if(!foe.active||!(foe.brain?.hp>0))continue;stats.foes.add(foe);const shown=seen(foe),label=`${foe.id} at ${foe.actor.position.x.toFixed(1)},${foe.actor.position.z.toFixed(1)} frame ${stats.frames}`;
   assert.equal(canStrike(foe),shown,label+': what can be hurt is what can be seen');
   if(!shown)stats.hidden.add(foe.id);if(putAway(foe)){assert.equal(encounterInCombat(foe),false,label);assert.equal(isEnemySolid(foe),false,label);}
   if((foe.raider||foe.sent)&&!away&&!g.director.active)assert.ok(shown,label+': one of the raid is seen');
  }
 }
 t.after(()=>{camp.dispose();g.dispose();battle.hide();restore();});
 return {g,battle,camp,hero,hurt,frame,stats,look:on=>{away=!on;},async frames(n){for(let i=0;i<n;i++)await frame();},async until(done,most=6000){for(let i=0;i<most;i++){if(done())return true;await frame();if(i%20===0)await new Promise(r=>setImmediate(r));}return !!done();}};
}
const fell=foe=>{foe.brain.hit({damage:99999});};

test('E23, the edge of the forest: all four who come are seen from the first frame to the last, and nobody else is there to be hit',async t=>{
 const f=await field(t,'E23/edge'),{g,battle,hero}=f;await g.until(()=>g.party.ready);
 // As she comes in: near enough for the two of the camp who live there, not yet for the raid.
 hero.position.set(4,0,44);assert.ok(await f.until(()=>battle.encounters.some(foe=>foe.id==='trail-scouts-0')&&battle.encounters.some(foe=>foe.id==='trail-scouts-1')),'the scouts of the camp stand on this very spot');
 assert.ok(await f.until(()=>['trail-scouts-0','trail-scouts-1'].every(id=>[...f.stats.foes].some(foe=>foe.id===id)),300),'both are awake there');await f.frames(4);for(const foe of battle.encounters){assert.equal(foe.storyHold,GONE,foe.id);assert.equal(drawn(foe),false);assert.ok(Math.abs(foe.actor.position.y)<1,'where it stood');}
 hero.position.set(3.6,0,33);assert.ok(await f.until(()=>battle.encounters.filter(foe=>foe.raider).length===3),'three at once');
 const volley=createVolley({foes:()=>battle.encounters,chest:(foe,out)=>{out.x=foe.actor.position.x;out.y=1;out.z=foe.actor.position.z;return out;},circles:{front(){},pour(){}},shoot(){}});
 const aimed=()=>{const p=hero.position;for(let s=0;s<=1.3;s+=1/30){volley.hold({x:p.x,y:1.2,z:p.z},Math.PI,s);volley.update(1/30);}const got=volley.rows.slice(0,volley.count).map(row=>row.foe).filter(Boolean);volley.reset();return got;};
 let falls=0;for(let i=0;i<4;i++){
  assert.ok(await f.until(()=>battle.encounters.some(foe=>foe.raider&&canStrike(foe)&&Math.hypot(foe.actor.position.x-hero.position.x,foe.actor.position.z-hero.position.z)<14)),'number '+(i+1));await f.frames(1);/* a frame of the game after it has arrived */
  const got=aimed();assert.ok(got.length>0&&got.every(foe=>foe.raider&&seen(foe)),'her light goes for those of the raid alone: '+got.map(foe=>foe.id));
  // Looking away and back between two of them.
  if(i===1){f.look(false);await f.frames(20);for(const foe of battle.encounters)if(foe.active)assert.equal(foe.renderVisible,false);assert.deepEqual(aimed(),[],'beyond the end of the view');f.look(true);await f.frames(2);}
  // A picture is told: all are put away, and stand there again in the frame after it.
  if(i===2){const was=Object.getOwnPropertyDescriptor(g.director,'active');Object.defineProperty(g.director,'active',{configurable:true,get:()=>true});await f.frames(6);assert.deepEqual(battle.encounters.filter(foe=>foe.brain.hp>0&&canStrike(foe)),[]);Object.defineProperty(g.director,'active',was);await f.frames(1);assert.ok(battle.encounters.filter(foe=>foe.raider&&foe.brain.hp>0).every(seen));}
  fell(battle.encounters.find(foe=>foe.raider&&canStrike(foe)));falls++;await f.frames(12);
 }
 assert.ok(await f.until(()=>g.key()==='E23/coal2',400),'four, and it is over: '+g.key());assert.equal(falls,4);assert.ok(f.stats.foes.size>=6);
 // The names over the fallen go with their bodies (enemy-death.js, ten seconds).
 await f.frames(330);assert.deepEqual(battle.encounters.filter(foe=>foe.raider&&!foe.corpseGone),[]);
 for(const id of f.stats.hidden)assert.match(id,/^trail-scouts|^camp|^wave/);
});

test('one that comes to live there while the raid is on is put away too; one who is in the fight already does not go up in the air',async t=>{
 const f=await field(t,'E23/edge'),{g,battle,hero}=f;await g.until(()=>g.party.ready);
 // The camp of the west lies 32 m on: out of its reach from the edge, within it once she has followed one down the road.
 hero.position.set(3.6,0,33);assert.ok(await f.until(()=>battle.encounters.filter(foe=>foe.raider).length===3));hero.position.set(2,0,20);
 assert.ok(await f.until(()=>battle.encounters.some(foe=>/^camp-west/.test(foe.id))),'they come to live there');await f.frames(3);
 const west=battle.encounters.filter(foe=>/^camp-west/.test(foe.id));assert.ok(west.every(putAway));
 const one=west[0];one.storyHold=null;one.actor.setEnabled(true);one.engaged=one.brain.engaged=true;await f.frame();assert.equal(putAway(one),false,'before their eyes nobody disappears');
 one.engaged=one.brain.engaged=false;await f.frame();assert.equal(putAway(one),true,'once it has let go of them it does');
});

test('a body put away for the story and summoned anew is seen again: the beasts of the plains are pooled',async t=>{
 const f=await field(t,'E23/edge'),{battle,hero}=f;hero.position.set(4,0,44);
 assert.ok(await f.until(()=>battle.encounters.some(foe=>foe.id==='trail-scouts-0'&&putAway(foe))));const foe=battle.encounters.find(one=>one.id==='trail-scouts-0');
 foe.hide();assert.equal(foe.storyHold,GONE);await foe.summon(hero,{position:new Vector3(4,0,60)});
 assert.equal(foe.storyHold,null);assert.ok(seen(foe)&&canStrike(foe));
});
