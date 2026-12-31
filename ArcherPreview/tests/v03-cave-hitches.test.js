// Two play-time hitches of the PC cave record 2026-11-30T06-35-46 (RTX 4060).
// 1. +224.5 s, 90.2 ms frame: the berserk (mourning Elena) background preparation cloned
//    its model (47.5 ms model-clone) inside the KTX worker completion task of the model's
//    last texture (80 ms Worker.onmessage incl. a 12.1 ms 4096 BC7 upload).
// 2. +103.4-104.2 s, just after the cave arrival cover: shader:gray-wolf-body 4x and
//    shader:zombie-body 4x (8-9 ms each), shader:boss-attack-warning 2x, built in play.
//    The cave beasts were never warmed, and the zombie warmed behind the cover let its
//    programs go one frame after its warm foe was disposed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {AssetContainer,FreeCamera,MeshBuilder,NullEngine,PBRMaterial,Scene,ShaderMaterial,StandardMaterial,TransformNode,Vector3} from '@babylonjs/core';
import {GLTFFileLoader} from '@babylonjs/loaders/glTF/glTFFileLoader.js';
import '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import '@babylonjs/loaders/glTF/2.0/Extensions/index.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {BossBattle} from '../src/boss-battle.js';
import {BossModelLibrary} from '../src/boss-models.js';
import {coverPreparation,createBossPreparation} from '../src/boss-preparation.js';
import {setFrameWorkContext,frameWorkSnapshot} from '../src/frame-work-coordinator.js';
import {isRegularWolf,regularWolfManifest} from '../src/regular-wolf-spec.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {setWorldCharacter} from '../src/world-limits.js';
import {WARRIOR_DIMENSIONS} from '../src/player-dimensions.js';
import {acquireFoeWeapon,mountEnemyWeapon} from '../src/v03/foe-weapons.js';
import {createChapterEnemyFactory} from '../src/v03/chapter-enemy-encounter.js';
import {createCorruptedBeastFactory} from '../src/v03/corrupted-beasts.js';
import {CHAPTER_CAMPS,createChapterWildlife} from '../src/v03/chapter-wildlife.js';
import {CAVE_NEW} from '../src/v03/cave-new/switch.js';
import {CAVE_SPAWN} from '../src/map-route.js';

// The browser's frame callback is a task of its own; Node has none (bossPreparationFrame
// would fall back to a microtask). A real task keeps the task-boundary assertions honest.
globalThis.requestAnimationFrame??=callback=>setTimeout(()=>callback(performance.now()),0);
globalThis.cancelAnimationFrame??=handle=>clearTimeout(handle);

const base=new URL('../public/assets/',import.meta.url);
const settle=ms=>new Promise(resolve=>setTimeout(resolve,ms));

// A stand-in for Worker.onmessage of the KTX supervisor: a real macrotask. `inside` stays
// true through the microtask checkpoint that follows the callback (where a promise chain
// continued from the callback runs) and is cleared by the next task.
function ktxCompletionTask(){
  const channel=new MessageChannel();let inside=false,work=null;
  channel.port1.onmessage=()=>{inside=true;setImmediate(()=>{inside=false;});const run=work;work=null;run?.();};
  return {get inside(){return inside;},complete(fn){work=fn;channel.port2.postMessage(0);},close(){channel.port1.close();channel.port2.close();}};
}

test('the berserk background preparation clones in a task of its own, not in the KTX completion task of its last texture',async t=>{
  setWorldCharacter('warrior-v5');t.after(()=>setWorldCharacter('warrior'));
  const engine=new NullEngine({renderWidth:1280,renderHeight:720}),scene=new Scene(engine);scene.useRightHandedSystem=true;
  Object.assign(engine.getCaps(),{textureFloat:true,canUseGLVertexID:true,maxVertexTextureImageUnits:16,maxTextureSize:4096});
  engine.createRawTexture2DArray=(data,w,h,depth,format,mips,invertY,sampling,compression,type)=>{const texture=engine.createRawTexture(data,w,h,format,mips,invertY,sampling,compression,type);texture.depth=depth;texture.is2DArray=true;return texture;};
  caveFogFallback(scene).getInternalTexture().isReady=true;new FreeCamera('camera',new Vector3(29,10,-13),scene);
  // The real mourning model, read like boss-hidden-preparation.test.js (no KTX in Node).
  const config=JSON.parse(readFileSync(new URL('mourning-elena.json',base))),decoded=await readRuntimeGltf(new URL(config.model,base)),gltf=structuredClone(decoded.gltf);
  for(const key of ['extensionsUsed','extensionsRequired'])gltf[key]=(gltf[key]??[]).filter(x=>x!=='EXT_meshopt_compression');
  for(const buffer of gltf.buffers)if(buffer.uri)buffer.uri='data:application/octet-stream;base64,'+decoded.files.get(buffer.uri).data.toString('base64');
  const loader=new GLTFFileLoader();loader.skipMaterials=true;const container=await loader.loadAssetContainerAsync(scene,{json:gltf},'');for(const group of container.animationGroups)group.stop();
  const paint=new PBRMaterial('mourning-source-paint',scene);paint.unlit=true;for(const mesh of container.meshes)if(mesh.getTotalVertices())mesh.material=paint;
  const ktx=ktxCompletionTask(),clones=[];
  const instantiate=container.instantiateModelsToScene.bind(container);
  container.instantiateModelsToScene=(...args)=>{clones.push({inKtxTask:ktx.inside});return instantiate(...args);};
  // The library's shared load settles when its last texture's decode completes, inside that task.
  const models=new BossModelLibrary(scene,'mourning-elena');let finishLoad;const loaded=new Promise(resolve=>finishLoad=resolve);
  models.load=()=>models.pending??=loaded;
  const world={scene,cave:true,mapId:'witch-cave',release:'moonforest-0.2',terrain:{heightAt:()=>0,place:p=>{p.y=0;}},shadows:{addShadowCaster(){},removeShadowCaster(){}}},events=[];
  const battle=new BossBattle(world,()=>{},()=>{},()=>true,{mourningModels:models,onDiagnosticEvent:event=>events.push(event)});
  setFrameWorkContext(scene,{active:true,frameId:1,budgetMs:.25});
  t.after(()=>{ktx.close();battle.hide();loader.dispose();scene.dispose();engine.dispose();});
  const warm=battle.preloadMourning();
  await settle(5);assert.equal(clones.length,0,'nothing is cloned before the model has loaded');
  ktx.complete(()=>{Object.assign(models,{config,container,loads:1});finishLoad();});
  const prepared=await warm;
  assert.equal(clones.length,1,'one clone for the hidden berserk actor');
  assert.deepEqual(clones,[{inKtxTask:false}],'the clone ran after the completion task, not in its microtask checkpoint');
  const end=events.find(event=>event.type==='prefetch-end');
  // Since the clone is cut into slices (boss-models.js instantiateBossModelAsync) each slice has a name of its own.
  const steps=end.preparationStats.steps,names=steps.map(step=>step.name);
  assert.deepEqual(names.slice(0,2),['clone-source-prep','independent-actor-clone']);assert.ok(names.indexOf('node-collection')>1);
  assert.equal(names.filter(name=>name==='independent-actor-clone').length,1,'the clone is counted once');
  const budget=frameWorkSnapshot(scene);
  assert.ok(budget.overrunsByStep.some(row=>row.step==='independent-actor-clone'),'a clone over the shared budget is named in the record (was folded into the next boundary)');
  t.diagnostic(`berserk preparation ${end.status}${prepared?'':' (hidden preparation stopped after the clone in Node)'}; clone ${steps[1].ms.toFixed(1)} ms (Node, NullEngine)`);
});

test('a cold library clone (actor factories) also starts in a new task after the load settles',async t=>{
  const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});
  const container=new AssetContainer(scene),mesh=MeshBuilder.CreateBox('cold-box',{size:1},scene);container.meshes.push(mesh);container.populateRootNodes();container.removeAllFromScene();
  const ktx=ktxCompletionTask(),clones=[];t.after(()=>ktx.close());
  const instantiate=container.instantiateModelsToScene.bind(container);
  container.instantiateModelsToScene=(...args)=>{clones.push(ktx.inside);return instantiate(...args);};
  const models=new BossModelLibrary(scene,'cold-box');let finishLoad;const loaded=new Promise(resolve=>finishLoad=resolve);models.load=()=>models.pending??=loaded;
  const preparation=createBossPreparation({scene,incremental:true});
  const pending=models.instantiate({preparation});
  ktx.complete(()=>{Object.assign(models,{config:{scale:1},container});finishLoad();});
  const {asset}=await pending;assert.deepEqual(clones,[false]);assert.ok(asset.meshes.length>0);
  // Without an incremental preparation the call keeps its old synchronous clone.
  const sync=await models.instantiate();assert.deepEqual(clones,[false,false]);
  for(const value of [asset,sync.asset])for(const node of [...value.meshes,...value.transformNodes])node.dispose();
});

// --- 2. the cave arrival ---------------------------------------------------------------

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
// The beasts' species models (gray wolf, bear) as the real library contract (one shared
// request per library) with the model bytes read from disk (no KTX2 in Node), painted with
// one PBR material like the game's toon base, so the cave coat applies as in play.
function beastLibraries(){
  const libraries=[];
  return {libraries,libraryFactory(scene,id){
    const manifest=isRegularWolf(id)?regularWolfManifest(id):id,library=new BossModelLibrary(scene,manifest,{scoped:true}),record={id,disposed:false};libraries.push(record);
    library.load=async function(){
      if(this.disposed)throw new Error('library disposed');
      this.pending??=(async()=>{
        const config=JSON.parse(readFileSync(new URL(manifest+'.json',base))),decoded=await readRuntimeGltf(new URL(config.model,base)),gltf=structuredClone(decoded.gltf);
        for(const key of ['extensionsUsed','extensionsRequired'])gltf[key]=(gltf[key]??[]).filter(x=>x!=='EXT_meshopt_compression'&&x!=='KHR_texture_basisu');
        for(const buffer of gltf.buffers)if(buffer.uri)buffer.uri='data:application/octet-stream;base64,'+decoded.files.get(buffer.uri).data.toString('base64');
        const loader=new GLTFFileLoader();loader.skipMaterials=true;const container=await loader.loadAssetContainerAsync(scene,{json:gltf},'');loader.dispose();
        const paint=new PBRMaterial(manifest+'-paint',scene);for(const mesh of container.meshes)if(mesh.getTotalVertices())mesh.material=paint;container.materials.push(paint);
        for(const group of container.animationGroups)group.stop();
        const dispose=container.dispose.bind(container);container.dispose=()=>{record.disposed=true;dispose();};
        this.config=config;this.container=container;this.loads++;
      })();
      await this.pending;
    };
    return {library,owned:true};
  }};
}
function caveFixture(t){
  const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
  Object.assign(engine.getCaps(),{maxVertexUniformVectors:256,maxVertexTextureImageUnits:16,textureFloat:true});
  caveFogFallback(scene).getInternalTexture().isReady=true;
  scene.activeCamera=new FreeCamera('camera',new Vector3(0,2,3),scene);
  // The 2026-11-30 record's cave arrival, at the mouth of the cave the page has; and as far out as one can go there (its camps lie farther from the middle than the training ground is wide).
  setWorldCharacter('warrior-v5');t.after(()=>setWorldCharacter('warrior'));
  const player=new TransformNode('player',scene);player.metadata={playerDimensions:WARRIOR_DIMENSIONS};player.position.set(CAVE_SPAWN.x,0,CAVE_SPAWN.z);
  const world={scene,mapId:'witch-cave',release:'moonforest-0.2',edition:'v03',terrain:{heightAt:()=>0,place:p=>{p.y=0;}},shadows:{addShadowCaster(){},removeShadowCaster(){}}};
  const battle=new BossBattle(world,()=>{},()=>{},()=>true);battle.currentPlayer=player;battle.combat.reset();
  // A build is a program the engine did not have (Babylon caches by source + defines);
  // `mesh` is the mesh whose readiness check asked for it (the record's shader:<mesh> label).
  let asking='',covered=false;const builds=[],errors=[];
  const createEffect=engine.createEffect.bind(engine);
  engine.createEffect=(...args)=>{const before=Object.keys(engine._compiledEffects).length,effect=createEffect(...args);if(Object.keys(engine._compiledEffects).length>before)builds.push({mesh:asking,covered});return effect;};
  const restore=[];
  for(const Material of [PBRMaterial,StandardMaterial]){const original=Material.prototype.isReadyForSubMesh;restore.push(()=>Material.prototype.isReadyForSubMesh=original);Material.prototype.isReadyForSubMesh=function(mesh,...args){asking=mesh?.name??'';return original.call(this,mesh,...args);};}
  const shaderReady=ShaderMaterial.prototype.isReady;restore.push(()=>ShaderMaterial.prototype.isReady=shaderReady);ShaderMaterial.prototype.isReady=function(mesh,...args){asking=mesh?.name??'';return shaderReady.call(this,mesh,...args);};
  const beasts=beastLibraries(),made={enemies:null,beasts:null};
  const wildlife=createChapterWildlife({world,battle,getPlayer:()=>player,onDefeat(){},onError:(...args)=>errors.push(args),
    makeEnemies:options=>made.enemies=createChapterEnemyFactory({...options,loadModel:readRig,mountWeapon:(scene,owner,kind)=>mountEnemyWeapon(scene,owner,kind,(scene,id)=>acquireFoeWeapon(scene,id,readRig))}),
    makeBeasts:options=>made.beasts=createCorruptedBeastFactory({...options,libraryFactory:beasts.libraryFactory})});
  // The cover draws frames: a disposed mesh's programs go when the frame after it ends
  // (DrawWrapper.dispose -> SetImmediate -> onEndFrameObservable -> Effect.dispose).
  const frameEnd=async()=>{await settle(6);engine.onEndFrameObservable.notifyObservers(engine);};
  t.after(()=>{for(const undo of restore)undo();wildlife.dispose();battle.hide();scene.dispose();engine.dispose();});
  const beastFactory=()=>{const factory=createCorruptedBeastFactory({world,battle,onDefeat(){},libraryFactory:beasts.libraryFactory});t.after(()=>factory.dispose());return factory;};
  return {engine,scene,world,battle,player,wildlife,builds,errors,made,beasts,beastFactory,frameEnd,setCovered:value=>{covered=value;}};
}
// Walk up to each camp in turn (8 m off it); the visit spawns it at 25 m, as in play.
async function visitCamps(f){
  const spawned=[];
  for(const row of CHAPTER_CAMPS['witch-cave']){
    f.player.position.set(row.x+8,0,row.z);const before=new Set(f.battle.encounters),built=f.builds.length;
    const request=f.wildlife.update(.3);await request;
    for(let i=0;i<200&&f.wildlife.inspect().pending;i++)await settle(2);
    assert.deepEqual(f.errors,[]);assert.equal(f.wildlife.inspect().lastError,null);
    const live=f.battle.encounters.find(enemy=>!before.has(enemy));
    assert.ok(live,row.id+' spawned');
    await f.frameEnd();spawned.push({kind:row.kind,builds:f.builds.length-built});
  }
  return spawned;
}

test('cave arrival: every camp kind, cave beasts included, is shader-prepared behind the cover; the camps met in play build no program',async t=>{
  const f=caveFixture(t);
  // Scene-lifetime singletons made on first use are not the visit's: the shared outline
  // materials (character-outlines.js) and Babylon's PBR BRDF lookup texture.
  const shared=item=>/^moonforest-character-outline/.test(item.name)||/EnvironmentBRDFTexture/.test(item.name);
  const counts=()=>Object.fromEntries(['meshes','materials','textures','geometries','transformNodes','skeletons','animationGroups','morphTargetManagers'].map(key=>[key,f.scene[key].filter(item=>!shared(item)).length]));
  const baseline=counts();
  const uncover=coverPreparation();f.setCovered(true);
  let warmed;try{warmed=await f.wildlife.prepare();await f.frameEnd();await f.frameEnd();}finally{uncover();f.setCovered(false);}
  assert.deepEqual(warmed,CAVE_NEW?['zombie','corrupted-bear','corrupted-wolf','ghoul-warrior']:['corrupted-wolf','zombie','corrupted-bear','ghoul-warrior'],'nearest camp first, beasts included');
  assert.equal(f.battle.encounters.length,0,'warm actors never join the battle');
  const behind=f.builds.filter(build=>build.covered).length;assert.ok(behind>0);
  const spawned=await visitCamps(f);
  // Where the camps stand is the layout's business (cave-dungeon.js moved them): every kind is met, and none builds.
  assert.deepEqual([...new Set(spawned.map(row=>row.kind))].sort(),['corrupted-bear','corrupted-wolf','ghoul-warrior','zombie']);
  assert.deepEqual(spawned.filter(row=>row.builds),[]);
  const inPlay=f.builds.filter(build=>!build.covered);
  assert.deepEqual(inPlay,[],'no program is built after the cover lifts');
  assert.deepEqual(f.beasts.libraries.map(library=>library.id),CAVE_NEW?['guardian-bear','gray-wolf']:['gray-wolf','guardian-bear'],'each beast model was loaded once, behind the cover, and held for the visit');
  assert.ok(f.beasts.libraries.every(library=>!library.disposed));
  t.diagnostic(`programs built behind the cover: ${behind}; after it: ${inPlay.length}`);
  // The visit releases what it held.
  f.wildlife.dispose();await settle(5);await f.frameEnd();
  assert.ok(f.beasts.libraries.every(library=>library.disposed),'held beast models are released with the visit');
  assert.deepEqual(counts(),baseline,'the visit leaves no mesh, material, texture, geometry, node, skeleton or animation behind');
});

test('control: without the covered preparation the same camps build their programs in play',async t=>{
  const f=caveFixture(t);
  const spawned=await visitCamps(f);
  assert.ok(spawned[0].builds>0,'the first camp met builds programs in play');
  const names=[...new Set(f.builds.map(build=>build.mesh))];
  assert.ok(names.includes('zombie-body')&&names.includes('boss-attack-warning'),'the record\'s shader:zombie-body / shader:boss-attack-warning kind of build: '+names.join(', '));
  t.diagnostic(`programs built in play without the warm: ${spawned.map(camp=>camp.kind+' '+camp.builds).join(', ')} (Node: later kinds reuse programs of earlier ones)`);
});

// Per beast, so no other kind's programs can stand in for its own (cave coat included).
for(const kind of ['corrupted-wolf','corrupted-bear'])test(`cave beasts: ${kind} warmed behind the cover builds nothing when its camp spawns it in play`,async t=>{
  const row=CHAPTER_CAMPS['witch-cave'].find(value=>value.kind===kind),spawn=async f=>{
    f.player.position.set(row.x+8,0,row.z);const factory=f.made.beasts??=f.beastFactory(),built=f.builds.length;
    const handle=await factory.create({...row,player:f.player,isCurrent:()=>true});await f.frameEnd();
    const builds=f.builds.length-built;await handle.dispose();return builds;
  };
  const cold=caveFixture(t),coldBuilds=await spawn(cold);
  assert.ok(coldBuilds>0,'without the warm its first spawn builds programs in play');
  const warm=caveFixture(t);warm.made.beasts=warm.beastFactory();
  assert.deepEqual(await warm.made.beasts.warm([kind],{isCurrent:()=>true}),[kind]);
  assert.equal(warm.battle.encounters.length,0,'the warm beast never joins the battle');
  await warm.frameEnd();await warm.frameEnd();
  const warmBuilds=await spawn(warm);
  assert.equal(warmBuilds,0,'after the warm: no program built in play');
  assert.equal(warm.beasts.libraries.length,1,'one model load for the visit (the warm and the camp beast share it)');
  t.diagnostic(`${kind}: ${coldBuilds} programs at its first spawn without the warm, 0 with it`);
});
