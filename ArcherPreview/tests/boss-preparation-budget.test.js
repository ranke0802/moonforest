import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {NullEngine,Scene,StandardMaterial,FreeCamera,Vector3,AssetContainer,MorphTargetManager} from '@babylonjs/core';
import {GLTFFileLoader} from '@babylonjs/loaders/glTF/glTFFileLoader.js';
import '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import '@babylonjs/loaders/glTF/2.0/Extensions/index.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {BossModelLibrary,instantiateBossModel} from '../src/boss-models.js';
import {prepareBossMorphUpload} from '../src/boss-gpu-preparation.js';
import {createBossPreparation} from '../src/boss-preparation.js';
import {ElenaEncounter} from '../src/elena-encounter.js';
import {MourningElenaEncounter} from '../src/mourning-elena-encounter.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
const base=new URL('../public/assets/',import.meta.url),records=[],digest=v=>createHash('sha256').update(Buffer.from(v.buffer,v.byteOffset,v.byteLength)).digest('hex'),cpuMs=s=>{const u=process.cpuUsage(s);return (u.user+u.system)/1000;};
async function fixture(t,id){const loadStart=performance.now(),loadCpu=process.cpuUsage(),engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;Object.assign(engine.getCaps(),{textureFloat:true,canUseGLVertexID:true,maxVertexTextureImageUnits:16,texture2DArrayMaxLayerCount:256,maxTextureSize:4096});const uploads=[];engine.createRawTexture2DArray=(data,w,h,d,f,m,i,s,c,type)=>{uploads.push({bytes:data.byteLength,width:w,height:h,depth:d,hash:digest(data)});const texture=engine.createRawTexture(data,w,h,f,m,i,s,c,type);texture.depth=d;texture.is2DArray=true;return texture;};new FreeCamera('view',new Vector3(0,4,-10),scene);const config=JSON.parse(readFileSync(new URL(id+'.json',base))),decoded=await readRuntimeGltf(new URL(config.model,base)),gltf=structuredClone(decoded.gltf);for(const k of ['extensionsUsed','extensionsRequired'])gltf[k]=(gltf[k]??[]).filter(x=>x!=='EXT_meshopt_compression');for(const b of gltf.buffers)if(b.uri)b.uri='data:application/octet-stream;base64,'+decoded.files.get(b.uri).data.toString('base64');const loader=new GLTFFileLoader({onMeshLoaded:prepareBossMorphUpload});loader.skipMaterials=true;const container=await loader.loadAssetContainerAsync(scene,{json:gltf},'');for(const g of container.animationGroups)g.stop();const paint=new StandardMaterial('source-paint',scene);for(const m of container.meshes)if(m.getTotalVertices())m.material=paint;const library=new BossModelLibrary(scene,id);Object.assign(library,{container,config,load:async()=>{}});t.after(()=>{container.dispose();loader.dispose();scene.dispose();engine.dispose();});return {engine,scene,container,library,config,uploads,load:{wallMs:performance.now()-loadStart,processCpuMs:cpuMs(loadCpu)}};}

test('coalesced preparation respects both task and time budgets, explicit barriers, cancellation and generator order',async()=>{
 let clock=0,frames=0,current=true;const p=createBossPreparation({now:()=>clock,frame:async()=>{frames++;},isCurrent:()=>current,budgetMs:1.5,maxBlocks:4}),order=[];
 for(let i=0;i<8;i++)await p.step('cheap',()=>order.push(i));assert.equal(frames,2);assert.equal(p.stats.coalescedPauses,6);clock+=2;await p.step('budget-expired',()=>{});assert.equal(frames,3);await p.nextFrame();assert.equal(frames,4,'explicit scheduling barriers remain unconditional');
 const iterator=(function*(){for(let i=0;i<12;i++){clock+=.5;yield i;}return 17;})();assert.equal(await p.run(iterator),17);assert.deepEqual(order,[0,1,2,3,4,5,6,7]);assert.ok(p.stats.maxSliceMs<=1.5);current=false;await assert.rejects(p.step('cancelled',()=>assert.fail('late task')),{name:'AbortError'});assert.equal(p.pendingWaits,0);
});

test('twenty actual mourning clones retain complete independent rigs with shared immutable data and bounded morph allocations',async t=>{
 async function profile(optimized){const f=await fixture(t,'mourning-elena'),actors=[],cloneTimes=[],beforeGeometry=new Set(f.container.meshes.map(m=>m.geometry).filter(Boolean)).size,sourceMeshes=f.container.meshes.length,start=performance.now(),cpu=process.cpuUsage(),rawSource=f.container.meshes.find(m=>m.name==='Elina_Chimera_Skin'),rawSourceHash=digest(rawSource.morphTargetManager.getTargetByName('Death_Ground_Contact').getPositions());for(let i=0;i<20;i++){const began=performance.now();let asset;if(optimized)asset=(await f.library.instantiate()).asset;else{const instance=f.container.instantiateModelsToScene(n=>n,false,{doNotInstantiate:true}),nodes=[...new Set(instance.rootNodes.flatMap(r=>[r,...r.getDescendants(false)]))];asset={meshes:nodes.filter(n=>n.getTotalVertices),transformNodes:nodes.filter(n=>!n.getTotalVertices),skeletons:instance.skeletons,animationGroups:instance.animationGroups};}MourningElenaEncounter.prototype.prepareAsset.call({asset});actors.push(asset);cloneTimes.push(performance.now()-began);}const wallMs=performance.now()-start,processCpuMs=cpuMs(cpu),arrays=f.uploads.length,inputBytes=f.uploads.reduce((s,u)=>s+u.bytes,0),allManagers=actors.flatMap(a=>[...new Set(a.meshes.map(m=>m.morphTargetManager).filter(Boolean))]);assert.equal(new Set(actors.map(a=>a.skeletons[0])).size,20);assert.equal(allManagers.length,40);assert.equal(new Set(allManagers).size,40);assert.equal(f.scene.geometries.length,beforeGeometry);assert.equal(f.scene.meshes.length,sourceMeshes*20);assert.equal(f.scene.morphTargetManagers.length,40);for(const a of actors)MourningElenaEncounter.prototype.prepareAsset.call({asset:a});assert.equal(f.uploads.length,arrays,'warm per-actor preparation allocates no morph textures');const targets=actors.map(a=>a.meshes.find(m=>m.name==='Elina_Chimera_Skin').morphTargetManager.getTargetByName('Death_Ground_Contact'));assert.equal(new Set(targets).size,20);targets[0].influence=.75;assert.ok(targets.slice(1).every(v=>v.influence===0));if(optimized){assert.equal(new Set(targets.map(v=>v.getPositions())).size,1);assert.equal(new Set(targets.map(v=>v.getNormals())).size,1);assert.notEqual(digest(targets[0].getPositions()),rawSourceHash,'approved r10 death correction remains present');assert.equal(rawSource.morphTargetManager._targetStoreTexture,null,'detached source container releases duplicate 13.8 MiB morph texture');assert.ok(f.container.meshes.every(m=>!m.parent||f.container.meshes.includes(m.parent)||f.container.transformNodes.includes(m.parent)));}const result={load:f.load,wallMs,processCpuMs,clones:20,cloneTimes,textureArrayInputCalls:arrays,textureArrayInputBytes:inputBytes,textureDimensions:[...new Map(f.uploads.map(u=>[u.width+"x"+u.height+"x"+u.depth,{width:u.width,height:u.height,depth:u.depth,bytes:u.bytes}])).values()],warmAdditionalMorphAllocations:0,immutableTextureStoreOwnership:"Two per clone, owned independently by Babylon; no private GPU store sharing",gpuStorageResidencyMeasured:false,independentSkeletons:20,independentMorphManagers:40,sourceMeshArrayGrowth:f.scene.meshes.length,geometries:f.scene.geometries.length,deathPositionsSha256:digest(targets[0].getPositions()),deathNormalsSha256:digest(targets[0].getNormals())};f.container.dispose();f.scene.dispose();f.engine.dispose();return result;}
 const baseline=await profile(false),optimized=await profile(true);assert.equal(baseline.textureArrayInputCalls,82);assert.equal(optimized.textureArrayInputCalls,42);assert.deepEqual([optimized.deathPositionsSha256,optimized.deathNormalsSha256],[baseline.deathPositionsSha256,baseline.deathNormalsSha256]);assert.ok(optimized.textureArrayInputBytes<baseline.textureArrayInputBytes);records.push({case:'20-mourning-model-clones',baseline,optimized,inputBytesAvoided:baseline.textureArrayInputBytes-optimized.textureArrayInputBytes,note:'CPU morph packing and texture-array input payload events from the actual SDK with an inert NullEngine array shim; not GPU memory residency, upload completion or physical FPS.'});
});

test('actual hidden Elena preparation coalesces artificial scheduling waits without changing prepared geometry or visibility',async t=>{
 for(const id of ['elena','mourning-elena']){
  const runs=[];
  for(const legacyFrames of [true,false]){
   const f=await fixture(t,id),world={scene:f.scene,mapId:'village',terrain:{heightAt:()=>0,place:p=>p.y=0}},Encounter=id==='elena'?ElenaEncounter:MourningElenaEncounter;
   // NullEngine does not complete raw GPU uploads. Match the existing shader
   // fixture's inert fallback sampler; never force production readiness.
   caveFogFallback(f.scene).getInternalTexture().isReady=true;
   const encounter=new Encounter(world,()=>{},()=>{},()=>true,{loadAsset:()=>f.library.instantiate()});
   // Windows may quantize setTimeout(2) to ~15.6ms. Model the requested 2ms
   // while still yielding the real event loop and counting physical CPU/time.
   // The production 45s deadline and all task/time ceilings stay unchanged.
   let syntheticFrameWaitMs=0;
   const preparation=createBossPreparation({now:()=>performance.now()+syntheticFrameWaitMs,frame:async()=>{
    assert.notEqual(encounter.actor?.isEnabled(),true);await new Promise(r=>setImmediate(r));syntheticFrameWaitMs+=2;
   }});
   if(legacyFrames)preparation.pause=async()=>preparation.nextFrame();
   const start=performance.now(),cpu=process.cpuUsage();await encounter.prepareHidden({preparation});
   const cold={wallMs:performance.now()-start,processCpuMs:cpuMs(cpu),virtualSchedulerWaitMs:preparation.stats.frameWaitMs,syntheticFrameWaitMs,yields:preparation.stats.yields,coalescedPauses:preparation.stats.coalescedPauses};
   const warm=createBossPreparation({frame:async()=>{assert.fail('already prepared actor must not wait for a new frame');}}),warmStart=performance.now(),warmCpu=process.cpuUsage();await encounter.prepareHidden({preparation:warm});
   runs.push({legacyFrames,cold,warm:{wallMs:performance.now()-warmStart,processCpuMs:cpuMs(warmCpu),yields:warm.stats.yields},triangles:encounter.asset.meshes.filter(m=>!m.metadata?.moonforestOutline).reduce((s,m)=>s+m.getTotalIndices()/3,0),meshNames:encounter.asset.meshes.map(m=>m.name),stillHidden:encounter.actor.isEnabled()===false});
  }
  assert.equal(runs[0].triangles,runs[1].triangles);assert.deepEqual(runs[0].meshNames,runs[1].meshNames);assert.ok(runs.every(r=>r.stillHidden));assert.ok(runs[1].cold.coalescedPauses>0);assert.ok(runs[1].cold.yields<runs[0].cold.yields);
  records.push({case:id+'-hidden-preparation',runs,frameDelay:'Real setImmediate event-loop opportunities with exactly2ms synthetic offset per yield; wallMs/processCpuMs are physical, virtualSchedulerWaitMs uses physical+synthetic clock. No browser/rAF or real GPU timing.'});
 }
});

test('source clone hooks restore on failure and disposed library cannot create a late actor',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine),container=new AssetContainer(scene),manager=new MorphTargetManager(scene),original=manager.clone;container.meshes=[{morphTargetManager:manager}];container.instantiateModelsToScene=()=>{throw Error('injected clone failure');};assert.throws(()=>instantiateBossModel(container),/injected clone failure/);assert.strictEqual(manager.clone,original);const library=new BossModelLibrary(scene,'elena');Object.assign(library,{load:async()=>{},container,config:{}});library.disposed=true;await assert.rejects(library.instantiate(),{name:'AbortError'});scene.dispose();engine.dispose();
});

test.after(()=>{const folder=new URL('../reports/summon-preparation-2026-11-09/',import.meta.url);mkdirSync(folder,{recursive:true});writeFileSync(new URL('model-preparation.json',folder),JSON.stringify({scope:'Actual packed models, Babylon NullEngine clone/hidden-preparation CPU and synthetic scheduling waits; immutable geometry/texture quality unchanged. No physical GPU, device FPS or temperature claims.',records},null,2)+'\n');});
