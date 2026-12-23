import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import v8 from 'node:v8';
import vm from 'node:vm';
import {FreeCamera,NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {PlayerCombat} from '../src/player-combat.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {encounterInCombat} from '../src/combat-readability.js';
import {acquireFoeWeapon,mountEnemyWeapon} from '../src/v03/foe-weapons.js';
import {CHAPTER_COMBAT,ChapterEnemyBrain} from '../src/v03/chapter-enemy-brain.js';
import {createChapterEnemyFactory} from '../src/v03/chapter-enemy-encounter.js';
import {createCombatTrail} from '../src/v03/combat-trail.js';

// Per-frame combat paths reuse their results (2026-12-02 allocation pass). These pin the same
// values as the previous allocating code, and that a reused object is the same one every call.

function rng(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}

// The previous sample()/append()/hit() decisions, kept here as the reference (JSON signature per sample).
function referenceTrail(now){
  const events=[];let signature='',engaged=false,lastSampleAt=-Infinity,nextSample=0;
  const info=foe=>{const kind=foe.summonKind??foe.regularWolfId??foe.actorDefinitionId??foe.kind;
    return {kind,id:foe.actorId??foe.id??null,name:foe.displayName??(kind==='bear'?'그리즐리 베어':kind),mode:foe.brain?.mode??null,motion:foe.brain?.state??null,hp:foe.brain?.hp??null,phase:foe.phase??null};};
  const append=(map,event,foe,playerHp,detail=null)=>{const at=now();if(events.length>=16)events.shift();
    events.push({at,map,event,playerHp,...(foe?{opponent:info(foe)}:{}),...(detail?{detail}:{})});};
  return {events,
    sample(dt,map,foes,playerHp){
      nextSample-=dt;if(nextSample>0)return;nextSample=.75;
      let count=0,opponents;
      for(const foe of foes){
        if(!foe.active||!foe.brain||foe.brain.hp<=0||foe.category==='npc'||foe.type==='npc'||!encounterInCombat(foe))continue;
        if(++count<=6)(opponents??=[]).push(info(foe));
      }
      if(count){
        const next=JSON.stringify([map,count,opponents,playerHp]);
        if(next!==signature||now()-lastSampleAt>=10000){append(map,engaged?'combat-state':'combat-start',null,playerHp,{count,opponents});signature=next;lastSampleAt=now();}
      }else if(engaged){append(map,'combat-ended',null,playerHp);signature='';}
      engaged=count>0;
    },
    hit(map,kind,foe,playerHp,detail=null){if(!foe?.kind&&!foe?.summonKind)return;append(map,kind==='enemy'?'hit-enemy':kind==='player'?'hit-player':kind,foe,playerHp,detail);},
  };
}

test('combat-trail samples record exactly what the JSON signature recorded, odd values included',()=>{
  const weird=[undefined,null,NaN,Infinity,-0,0,'5',5,{a:1},[1,2],()=>1,true,'bear','wolf'];
  for(let seed=1;seed<=12;seed++){
    const r=rng(seed),pick=a=>a[Math.floor(r()*a.length)];let clock=1e6;
    const trail=createCombatTrail({now:()=>clock}),reference=referenceTrail(()=>clock);
    const foes=Array.from({length:8},(_,i)=>({active:true,kind:pick(['bear','goblin','wolf','elena']),id:i,displayName:r()<.5?undefined:'n'+i,
      brain:{mode:'attack',state:'Claw',hp:100},territoryState:{enabled:true,engaged:r()<.6},phase:null}));
    let map='great-plains',hp=500;
    for(let step=0;step<1500;step++){
      clock+=Math.floor(r()*900);
      if(r()<.03)map=pick(['great-plains','village',undefined,null,-0]);
      if(r()<.04)hp=pick([500,499,NaN,null,undefined,0,-0,'x']);
      const f=pick(foes);
      if(r()<.06)f.territoryState.engaged=!f.territoryState.engaged;
      if(r()<.04)f.brain.hp=pick([100,90,0,-0,NaN,null]);
      if(r()<.04)f.brain.mode=pick(['attack','idle','move',undefined]);
      if(r()<.03)f.brain.state=pick(['Claw','Walk',NaN]);
      if(r()<.02)f.phase=pick(weird);
      if(r()<.01)f.displayName=pick(weird);
      if(r()<.005)f.active=!f.active;
      const dt=r()*.9;trail.sample(dt,map,foes,hp);reference.sample(dt,map,foes,hp);
      if(r()<.02){const kind=pick(['enemy','player','block']);trail.hit(map,kind,f,hp);reference.hit(map,kind,f,hp);}
      assert.deepStrictEqual(trail.current?.events??[],reference.events,'seed '+seed+' step '+step);
    }
  }
});

test('combat-trail keeps no object read from a foe once its record has rolled past it',async()=>{
  v8.setFlagsFromString('--expose-gc');const gc=vm.runInNewContext('gc');
  let clock=1e6;const trail=createCombatTrail({now:()=>clock});
  const foe={active:true,kind:'goblin',id:'g',brain:{mode:'attack',state:'Claw',hp:100},territoryState:{enabled:true,engaged:true},phase:null};
  const other={active:true,kind:'wolf',id:'w',brain:{mode:'attack',state:'Bite',hp:50}};
  const ref=(()=>{const phase={big:new Array(1000).fill(1)};foe.phase=phase;return new WeakRef(phase);})();
  trail.sample(1,'m',[foe],400);              // recorded with the object, and compared against next time
  foe.phase=null;
  for(let i=0;i<20;i++){clock+=10;trail.hit('m','enemy',other,400);} // the 16-event record moves on
  await new Promise(r=>setTimeout(r,0));gc();await new Promise(r=>setTimeout(r,0));gc();
  assert.equal(ref.deref(),undefined);
});

test('a chapter brain hands back one result and one event list, refilled by every update',()=>{
  const clips={idle:1,walk:1,hit:1,death:3.5,attack:2},profile=CHAPTER_COMBAT['goblin-warrior'];
  const a=new ChapterEnemyBrain(profile,clips,'goblin-warrior'),b=new ChapterEnemyBrain(profile,clips,'goblin-warrior');
  a.engaged=a.hasSight=true;
  const first=a.update(.36,1),events=first.events;
  assert.notEqual(b.update(.1,1),first);assert.notEqual(b.update(.1,1).events,events);
  let seen=0;
  for(let i=0;i<200;i++){
    const result=a.update(1/60,1);
    assert.equal(result,first);assert.equal(result.events,events);
    seen+=result.events.length;
    for(const event of result.events)assert.equal(event.type,'attack');
    if(result.events.length)assert.equal(a.update(0,1).events.length,0,'the next update starts with an empty list');
  }
  assert.ok(seen>0);
});

async function readRig(scene,url){
  const raw=await fs.readFile(url), jsonLength=raw.readUInt32LE(12), doc=JSON.parse(raw.subarray(20,20+jsonLength));
  delete doc.textures;delete doc.images;delete doc.extensionsUsed;delete doc.extensionsRequired;
  for(const mat of doc.materials??[])if(mat.pbrMetallicRoughness)delete mat.pbrMetallicRoughness.baseColorTexture;
  const json=Buffer.from(JSON.stringify(doc)), padded=Math.ceil(json.length/4)*4;
  const bytes=Buffer.alloc(20+padded+raw.length-20-jsonLength,32);
  raw.copy(bytes,0,0,20);bytes.writeUInt32LE(bytes.length,8);bytes.writeUInt32LE(padded,12);
  json.copy(bytes,20);raw.copy(bytes,20+padded,20+jsonLength);
  return readBinaryMapContainer(scene,new Uint8Array(bytes),new URL('.',url).href,{fileName:url.pathname.split('/').pop()});
}

test('chapter foe capsules, plan and hand contact are rewritten in place with the posed bones',async t=>{
  const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
  caveFogFallback(scene).getInternalTexture().isReady=true;
  scene.activeCamera=new FreeCamera('camera',new Vector3(0,2,3),scene);
  const player=new TransformNode('player',scene);player.position.set(0,0,4);
  const world={scene,mapId:'monster-forest',shadows:{addShadowCaster(){},removeShadowCaster(){}}};
  const battle={combat:new PlayerCombat(),encounters:[],bossChanged(){}};battle.combat.reset();
  const factory=createChapterEnemyFactory({world,battle,incremental:false,loadModel:(...args)=>readRig(...args),
    mountWeapon:(s,owner,kind)=>mountEnemyWeapon(s,owner,kind,(sc,id)=>acquireFoeWeapon(sc,id,readRig))});
  t.after(()=>{factory.dispose();scene.dispose();engine.dispose();});
  const foe=(await factory.create({kind:'goblin-warrior',id:'g',x:0,z:0,player,home:{x:0,z:0,radius:13,combatRadius:7.2}})).encounter;
  const pairs=[['Hips','Chest',.19],['Chest','Head',.16],['Thigh.L','Foot.L',.105],['Thigh.R','Foot.R',.105]];
  const expected=()=>pairs.map(([a,b,r])=>({points:[foe.nodes[a].getAbsolutePosition().asArray(),foe.nodes[b].getAbsolutePosition().asArray()],radius:r*foe.model.height}));
  const capsules=foe.hurtCapsules();
  assert.deepStrictEqual(capsules,expected());
  player.position.set(.4,0,1.6);
  for(let i=0;i<40;i++){
    foe.update(1/30,player);foe.poseAndContacts(player,{state:'idle'},null,null);
    assert.equal(foe.hurtCapsules(),capsules);assert.deepStrictEqual(capsules,expected());
    const plan=foe.movementPlan(player,{speed:1,events:[]});
    assert.equal(plan,foe.movementPlan(player,{speed:1,events:[]}));
    assert.equal(plan.target,player.position);assert.equal(plan.direct,undefined);
    const hand=foe.attackContactPoints();
    assert.equal(hand,foe.attackContactPoints());assert.equal(hand.length,1);assert.equal(hand[0],foe.nodes['Hand.R'].getAbsolutePosition());
  }
  assert.ok(capsules.some(c=>c.points[0][0]!==0),'posed, not the initial zeros');
  foe.brain.returning=true;
  const back=foe.movementPlan(player,{speed:1,events:[]});
  assert.deepStrictEqual({...back},{target:foe.spawn,stopDistance:.10,direct:undefined});
});
