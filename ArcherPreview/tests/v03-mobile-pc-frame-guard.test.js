import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DirectionalLight,FreeCamera,HemisphericLight,MeshBuilder,NullEngine,PBRMaterial,Scene,ShadowGenerator,Vector3} from '@babylonjs/core';
import {GLTFFileLoader} from '@babylonjs/loaders/glTF/glTFFileLoader.js';
import '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import '@babylonjs/loaders/glTF/2.0/Extensions/index.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {VillageGeometryStreaming} from '../src/village-demand.js';
import {KtxWorkerSupervisor,KTX_WORKER_IDLE_MS} from '../src/ktx-worker-supervisor.js';
import {MeshoptWorkerSupervisor,MESHOPT_WORKER_IDLE_MS} from '../src/meshopt-worker-supervisor.js';
import {BossModelLibrary} from '../src/boss-models.js';
import {createBossPreparation} from '../src/boss-preparation.js';
import {MourningElenaAnimator,createMourningElenaAnimatorAsync} from '../src/mourning-elena-animation.js';
import {qualityRestoreConfigFor,hasSavedQualityRestore,setupQualityRestoreSettings,QUALITY_RESTORE_KEY,QUALITY_RESTORE_DEFAULTS,QUALITY_RESTORE_V03,QUALITY_RESTORE_V03_MOBILE_DEFAULTS} from '../src/quality-restore-settings.js';
import {SceneLighting} from '../src/scene-lighting.js';
import {VillageActiveCandidates} from '../src/village-active-candidates.js';
import {prepareVillageInstancing} from '../src/village-instancing.js';
import {SHADOW_LOD_CAMERA,selectShadowLod} from '../src/shadow-lod.js';
import {staticShadowCacheAllowed,staticShadowCacheDefault} from '../src/static-shadow-cache.js';
import {readRendererInfo,classifyGpuTier,isConstrainedDesktopGpu} from '../src/renderer-diagnostics.js';
import {AdaptivePerformance,ADAPTIVE_LEVELS,ADAPTIVE_NORMAL_LAST} from '../src/adaptive-performance.js';
import {renderPixelRatio} from '../src/render-policy.js';

const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
const deferred=()=>{let resolve,reject;const promise=new Promise((res,rej)=>{resolve=res;reject=rej;});return {promise,resolve,reject};};

function fakeDoc(){
  const listeners=new Map();
  return {
    hidden:false,
    addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(fn);},
    removeEventListener(type,fn){listeners.get(type)?.delete(fn);},
    emit(type){for(const fn of [...listeners.get(type)??[]])fn();},
    listenerCount(type){return listeners.get(type)?.size??0;},
  };
}

function fakeHost(){
  const nodes=[],doc={createElement:tag=>{const listeners={};return {tag,children:[],textContent:'',append(...items){this.children.push(...items);},addEventListener(type,fn){listeners[type]=fn;},removeEventListener(type,fn){if(listeners[type]===fn)delete listeners[type];},remove(){this.removed=true;},fire(type){listeners[type]?.();}};}};
  return {ownerDocument:doc,append(...items){nodes.push(...items);},nodes};
}
const storageOf=(initial={})=>{const data=new Map(Object.entries(initial));return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,String(value)),data};};

test('Phase 1B: VillageGeometryStreaming.initial pipelines distinct assets up to concurrency while keeping same-asset LODs strictly serial and aborting siblings on error',async t=>{
  const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>engine.dispose());
  const camera=new FreeCamera('cam',new Vector3(0,4,-12),scene);camera.setTarget(Vector3.Zero());
  const world={scene,camera,touchDevice:true};
  const gates=new Map(),order=[],activeByAsset=new Map();
  let inFlight=0,peakInFlight=0,sameAssetOverlap=false;
  const loaded=new Set();
  const stream=new VillageGeometryStreaming(world,[],async req=>{
    const key=req.id+':'+req.level;
    inFlight++;peakInFlight=Math.max(peakInFlight,inFlight);
    if((activeByAsset.get(req.id)??0)>0)sameAssetOverlap=true;
    activeByAsset.set(req.id,(activeByAsset.get(req.id)??0)+1);
    order.push('start:'+key);
    const gate=deferred();gates.set(key,gate);
    try{await gate.promise;loaded.add(key);order.push('end:'+key);}
    finally{inFlight--;activeByAsset.set(req.id,activeByAsset.get(req.id)-1);}
  },req=>loaded.has(req.id+':'+req.level),{});
  t.after(()=>stream.dispose());

  const plan=[{id:'a',level:2},{id:'a',level:0},{id:'b',level:2},{id:'c',level:2},{id:'d',level:2}];
  const pending=stream.initial(plan,{concurrency:3});
  await tick();
  // Distinct assets a:2, b:2, c:2 run together; a:0 must wait for a:2; d:2 waits for a slot.
  assert.equal(peakInFlight,3);
  assert.equal(sameAssetOverlap,false);
  assert.equal(gates.has('a:2'),true);assert.equal(gates.has('b:2'),true);assert.equal(gates.has('c:2'),true);
  assert.equal(gates.has('a:0'),false);assert.equal(gates.has('d:2'),false);
  gates.get('a:2').resolve();await tick();
  assert.equal(gates.has('a:0'),true,'same-asset tier starts only after prior tier finishes');
  gates.get('b:2').resolve();gates.get('c:2').resolve();await tick();
  assert.equal(gates.has('d:2'),true);
  gates.get('a:0').resolve();gates.get('d:2').resolve();
  await pending;
  assert.equal(sameAssetOverlap,false);
  assert.equal(loaded.size,5);

  // Error path invokes onError immediately and awaits all in-flight siblings before rejecting.
  const errGates=new Map();let abortedWith=null,siblingSettled=false;
  const errStream=new VillageGeometryStreaming(world,[],async req=>{
    const g=deferred();errGates.set(req.id,g);
    try{await g.promise;}finally{if(req.id==='y')siblingSettled=true;}
  },()=>false,{});
  t.after(()=>errStream.dispose());
  const failed=errStream.initial([{id:'x',level:2},{id:'y',level:2}],{concurrency:2,onError:err=>{abortedWith=err;errGates.get('y')?.resolve();}}).catch(e=>e);
  await tick();
  const boom=new Error('boom');errGates.get('x').reject(boom);
  assert.strictEqual(await failed,boom);
  assert.strictEqual(abortedWith,boom);
  assert.equal(siblingSettled,true);
});

test('Phase 1C: KTX2 and Meshopt supervisors keep warm workers for 35 s and immediately retire idle workers on document.hidden without killing active jobs',async t=>{
  assert.equal(KTX_WORKER_IDLE_MS,35000);
  assert.equal(MESHOPT_WORKER_IDLE_MS,35000);
  const doc=fakeDoc();
  const ktxWorkers=[],meshoptWorkers=[];
  class FakeKtxWorker{
    constructor(){this.listeners=new Map();this.terminated=0;ktxWorkers.push(this);}
    addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(fn);}
    removeEventListener(type,fn){this.listeners.get(type)?.delete(fn);}
    emit(type,ev){for(const fn of [...this.listeners.get(type)??[]])fn(ev);}
    postMessage(msg){if(msg.action==='init')queueMicrotask(()=>this.emit('message',{data:{action:'init'}}));}
    decoded(){this.emit('message',{data:{action:'decoded',success:true,decodedData:{transcodedFormat:1,mipmaps:[]}}});}
    terminate(){this.terminated++;}
  }
  class FakeMeshoptWorker{
    constructor(){this.listeners=new Map();this.terminated=0;this.lastId=0;meshoptWorkers.push(this);}
    addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(fn);}
    removeEventListener(type,fn){this.listeners.get(type)?.delete(fn);}
    emit(type,ev){for(const fn of [...this.listeners.get(type)??[]])fn(ev);}
    postMessage(msg){if(msg.action==='init')queueMicrotask(()=>this.emit('message',{data:{action:'ready'}}));if(msg.action==='decode')this.lastId=msg.id;}
    complete(){this.emit('message',{data:{action:'decoded',id:this.lastId,value:new Uint8Array(4)}});}
    terminate(){this.terminated++;}
  }
  const ktx=new KtxWorkerSupervisor({createWorker:()=>new FakeKtxWorker(),urls:{jsDecoderModule:'https://t/d.js'},doc});
  const meshopt=new MeshoptWorkerSupervisor({createWorker:()=>new FakeMeshoptWorker(),decoderUrl:'https://t/m.js',doc});
  t.after(()=>{ktx.dispose();meshopt.dispose();});
  assert.equal(doc.listenerCount('visibilitychange'),2);

  // Active jobs must NOT be killed when hidden fires.
  const kActive=ktx.decode(new Uint8Array(4),{},{},{});
  const mActive=meshopt.decodeGltfBufferAsync(new Uint8Array(4),1,4,'ATTRIBUTES','NONE');
  await tick();
  doc.hidden=true;doc.emit('visibilitychange');
  assert.equal(ktxWorkers[0].terminated,0,'active KTX job survives hidden');
  assert.equal(meshoptWorkers[0].terminated,0,'active Meshopt job survives hidden');

  // Complete both -> now idle -> hidden immediately retires both workers.
  doc.hidden=false;
  ktxWorkers[0].decoded();await kActive;
  meshoptWorkers[0].complete();await mActive;await tick();
  assert.equal(ktxWorkers[0].terminated,0);assert.equal(meshoptWorkers[0].terminated,0);
  doc.hidden=true;doc.emit('visibilitychange');
  assert.equal(ktxWorkers[0].terminated,1,'idle KTX worker retires on hidden');
  assert.equal(meshoptWorkers[0].terminated,1,'idle Meshopt worker retires on hidden');

  ktx.dispose();meshopt.dispose();
  assert.equal(doc.listenerCount('visibilitychange'),0,'dispose removes visibility listeners');
});

test('Phase 1D: incremental Mourning Elena clone and animator slice across steps while preserving independent node/morph targets and identical animator tracks',async t=>{
  const base=new URL('../public/assets/',import.meta.url);
  const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
  Object.assign(engine.getCaps(),{textureFloat:true,canUseGLVertexID:true,maxTextureSize:4096});
  engine.createRawTexture2DArray=(data,w,h,d,f,m,i,s,c,type)=>{const tex=engine.createRawTexture(data,w,h,f,m,i,s,c,type);tex.depth=d;tex.is2DArray=true;return tex;};
  const config=JSON.parse(readFileSync(new URL('mourning-elena.json',base)));
  const decoded=await readRuntimeGltf(new URL(config.model,base)),gltf=structuredClone(decoded.gltf);
  for(const key of ['extensionsUsed','extensionsRequired'])gltf[key]=(gltf[key]??[]).filter(x=>x!=='EXT_meshopt_compression');
  for(const buffer of gltf.buffers)if(buffer.uri)buffer.uri='data:application/octet-stream;base64,'+decoded.files.get(buffer.uri).data.toString('base64');
  const loader=new GLTFFileLoader();loader.skipMaterials=true;
  const container=await loader.loadAssetContainerAsync(scene,{json:gltf},'');
  for(const g of container.animationGroups)g.stop();
  const library=new BossModelLibrary(scene,'mourning-elena');
  Object.assign(library,{config,container,load:async()=>{}});
  t.after(()=>{container.dispose();loader.dispose();scene.dispose();engine.dispose();});

  const syncClone=await library.instantiate();
  const prep=createBossPreparation({scene,incremental:true,budgetMs:0,maxBlocks:1,frame:async()=>{}});
  const asyncClone=await library.instantiate({preparation:prep});
  const stepNames=prep.stats.steps.map(s=>s.name);
  assert.ok(stepNames.includes('clone-source-prep'));
  assert.ok(stepNames.includes('independent-actor-clone'));
  assert.ok(stepNames.includes('clone-morph-upload'));
  assert.ok(stepNames.filter(n=>n==='clone-anim-groups').length>=4,'10 animation groups sliced into multiple batches');
  assert.ok(stepNames.includes('clone-node-collection'));

  // Every animation group and target (TransformNode AND MorphTarget) must be remapped to independent clones.
  assert.equal(asyncClone.asset.animationGroups.length,syncClone.asset.animationGroups.length);
  const sourceTargets=new Set([
    ...container.meshes,...container.transformNodes,
    ...[...new Set(container.meshes.map(m=>m.morphTargetManager).filter(Boolean))].flatMap(mgr=>Array.from({length:mgr.numTargets},(_,i)=>mgr.getTarget(i))),
  ]);
  for(let i=0;i<syncClone.asset.animationGroups.length;i++){
    const ga=asyncClone.asset.animationGroups[i],gb=syncClone.asset.animationGroups[i];
    assert.equal(ga.name,gb.name);
    assert.equal(ga.targetedAnimations.length,gb.targetedAnimations.length);
    for(let j=0;j<ga.targetedAnimations.length;j++){
      assert.equal(sourceTargets.has(ga.targetedAnimations[j].target),false,'cloned animation target never points back to template container');
      assert.notStrictEqual(ga.targetedAnimations[j].target,gb.targetedAnimations[j].target);
      assert.strictEqual(ga.targetedAnimations[j].animation,gb.targetedAnimations[j].animation);
    }
  }

  // Incremental animator build slices per clip and matches synchronous MourningElenaAnimator.
  const actorA=new (await import('@babylonjs/core')).TransformNode('a',scene);
  const actorB=new (await import('@babylonjs/core')).TransformNode('b',scene);
  const animPrep=createBossPreparation({scene,incremental:true,budgetMs:0,maxBlocks:1,frame:async()=>{}});
  const animAsync=await createMourningElenaAnimatorAsync(asyncClone.asset,config,actorA,animPrep);
  const animSync=new MourningElenaAnimator(syncClone.asset,config,actorB);
  const animSteps=animPrep.stats.steps.map(s=>s.name);
  assert.ok(animSteps.includes('animator:walk'));
  assert.ok(animSteps.includes('animator:cast'));
  assert.ok(animSteps.includes('animator:dead'));
  assert.ok(animSteps.includes('animator:assemble'));
  assert.deepEqual(animAsync.durations,animSync.durations);
  assert.equal(animAsync.body.length,animSync.body.length);
  assert.equal(animAsync.hair.length,animSync.hair.length);
  assert.equal(animAsync.fixed.length,animSync.fixed.length);
  assert.equal(animAsync.deathChannels.length,animSync.deathChannels.length);
  animAsync.dispose();animSync.dispose();
});

test('Phase 2A: qualityRestoreConfigFor relaxes 0.3 mobile defaults while keeping PC, 0.2 and explicit saved preferences intact',()=>{
  assert.deepEqual(qualityRestoreConfigFor({edition:null,touchDevice:true}),{key:QUALITY_RESTORE_KEY,defaults:QUALITY_RESTORE_DEFAULTS});
  assert.deepEqual(qualityRestoreConfigFor({edition:'moonforest-0.4',touchDevice:false}),QUALITY_RESTORE_V03);
  assert.deepEqual(qualityRestoreConfigFor({edition:'moonforest-0.4',touchDevice:true}),{key:QUALITY_RESTORE_V03.key,defaults:QUALITY_RESTORE_V03_MOBILE_DEFAULTS});

  const empty=storageOf(),saved=storageOf({[QUALITY_RESTORE_V03.key]:'{"steadyShadows":true}'});
  assert.equal(hasSavedQualityRestore(empty,{key:QUALITY_RESTORE_V03.key}),false);
  assert.equal(hasSavedQualityRestore(saved,{key:QUALITY_RESTORE_V03.key}),true);

  const host=fakeHost(),ctrl=setupQualityRestoreSettings({host,storage:empty,...qualityRestoreConfigFor({edition:'moonforest-0.4',touchDevice:true})});
  assert.equal(ctrl.hasSaved,false);
  assert.deepEqual(ctrl.value,QUALITY_RESTORE_V03_MOBILE_DEFAULTS);
  const inputs=host.nodes.filter(n=>n.tag==='label').map(l=>l.children[0]);
  assert.deepEqual(inputs.map(i=>i.checked),[false,false,false]);
  inputs[0].checked=true;inputs[0].fire('change');
  assert.equal(ctrl.hasSaved,true);
  assert.equal(ctrl.value.steadyShadows,true);
  ctrl.dispose();
});

test('Phase 2B: shadow-pass LOD picks detail-mid or lighter packed LOD without touching main camera _villageLod cache and toggles cleanly',t=>{
  const engine=new NullEngine({renderWidth:640,renderHeight:360}),scene=new Scene(engine);
  t.after(()=>engine.dispose());
  const camera=new FreeCamera('cam',new Vector3(0,4,-12),scene);camera.setTarget(Vector3.Zero());
  const ambient=new HemisphericLight('sky',Vector3.Up(),scene);
  const key=new DirectionalLight('sun',new Vector3(.65,-1,-.45),scene);
  const rim=new DirectionalLight('rim',Vector3.Down(),scene);
  const shadows=new ShadowGenerator(1024,key);shadows.usePercentageCloserFiltering=true;
  const lighting=new SceneLighting(scene,{ambient,key,rim,shadows,touchDevice:false,lowShadow:false,village:true,gameplayV03:true});
  assert.equal(lighting.shadowLodEnabled,false,'healthy discrete PC starts with full LOD0 shadows');
  assert.equal(shadows.getShadowMap()._objectRenderer.cameraForLOD,undefined);

  const candidates=new VillageActiveCandidates(scene,{holdLod:true});
  t.after(()=>candidates.dispose());

  // Build base LOD0 (high vertex count) + packed LOD2 + derived detail-mid + unsafe LOD (no shadowFade).
  const base=MeshBuilder.CreateSphere('oak-lod0',{segments:12},scene);
  const lod2=MeshBuilder.CreateSphere('oak-lod2',{segments:6},scene);
  const detailMid=MeshBuilder.CreateBox('oak-detail-mid',{size:1},scene);
  detailMid.metadata={detailLod:'mid'};
  const detailFar=MeshBuilder.CreatePlane('oak-detail-far',{size:1},scene);
  detailFar.metadata={detailLod:'far'};
  const mat=new PBRMaterial('oak-mat',scene);
  for(const m of [base,lod2,detailMid,detailFar])m.material=mat;
  prepareVillageInstancing([base,lod2,detailMid,detailFar]);
  base.useLODScreenCoverage=true;
  base.addLODLevel(.035,lod2);
  base.addLODLevel(.025,detailMid);
  base.addLODLevel(.008,detailFar);

  const inst=base.createInstance('oak-inst-1');
  inst.freezeWorldMatrix();
  candidates.add(inst);

  // Main camera selects LOD0 (close to camera) and caches _villageLod.
  scene.activeCamera=camera;
  const mainLod=scene.customLODSelector(inst,camera);
  assert.strictEqual(mainLod,base,'main camera stays on full LOD0');
  assert.strictEqual(inst._villageLod,base);

  // Shadow LOD camera picks detail-mid without overwriting inst._villageLod.
  lighting.setShadowLodEnabled(true);
  assert.strictEqual(shadows.getShadowMap()._objectRenderer.cameraForLOD,SHADOW_LOD_CAMERA);
  const shadowLod=scene.customLODSelector(inst,SHADOW_LOD_CAMERA);
  assert.strictEqual(shadowLod,detailMid,'shadow pass uses detail-mid instead of LOD0 or detail-far');
  assert.strictEqual(inst._villageLod,base,'main camera _villageLod cache stays untouched');

  // If no detail-mid exists, falls back to lightest safe packed LOD (lod2).
  base.removeLODLevel(detailMid);
  assert.strictEqual(selectShadowLod(inst),lod2,'falls back to lighter packed LOD2 when no detail-mid exists');

  // If LOD lacks per-pass instancing or shadowFade, falls back safely to base source mesh.
  lod2._instanceDataStorage.useMonoDataStorageRenderPass=true;
  assert.strictEqual(selectShadowLod(inst),base,'unsafe LOD falls back cleanly to source mesh');

  // Turning shadow LOD off restores null cameraForLOD (healthy PC recovery).
  lighting.setShadowLodEnabled(false);
  assert.equal(lighting.shadowLodEnabled,false);
  assert.equal(shadows.getShadowMap()._objectRenderer.cameraForLOD,undefined);
});

test('Phase 2C: GPU-unlinked & low-FPS PC guard (software/VDI detection, lowShadow static cache, minLevel floor, HiDPI DPR cap)',()=>{
  // 1. Virtualized / unaccelerated software renderers classify as constrained desktop GPUs.
  for(const name of ['VMware SVGA3D','VirtualBox Graphics Adapter','Parallels Display Adapter','Apple Software Renderer']){
    const info=readRendererInfo({webGLVersion:2,getGlInfo:()=>({renderer:name})});
    assert.equal(info.mode,'software',name);
    const tier=classifyGpuTier(info);
    assert.equal(tier,'software',name);
    assert.equal(isConstrainedDesktopGpu(tier,false),true,name);
  }

  // 2. Static shadow cache activates on lowShadow constrained PCs (0.3, non-iOS) while leaving discrete PCs & iOS untouched.
  const webgl2={isWebGPU:false,webGLVersion:2,_features:{supportDepthStencilTexture:true}};
  assert.equal(staticShadowCacheDefault({touch:false,v03:true,lowShadow:true}),true);
  assert.equal(staticShadowCacheDefault({touch:false,v03:true,lowShadow:false}),false);
  assert.equal(staticShadowCacheAllowed(webgl2,{touch:false,v03:true,lowShadow:true,ios:false}),true);
  assert.equal(staticShadowCacheAllowed(webgl2,{touch:false,v03:true,lowShadow:false,ios:false}),false);
  assert.equal(staticShadowCacheAllowed(webgl2,{touch:true,v03:true,lowShadow:true,ios:true}),false,'iOS keeps static shadow cache off');

  // 3. AdaptivePerformance.setMinLevel(2) holds floor across map travel and calm recovery.
  let clock=0;
  const guard=new AdaptivePerformance({now:()=>clock,level:0});
  guard.setMinLevel(2);
  assert.equal(guard.level,2);assert.equal(guard.floor,2);
  guard.enter('village');
  guard.enter('great-plains');
  assert.equal(guard.level,2,'map travel does not drop below minLevel');
  for(let i=0;i<15;i++){for(let t=0;t<2000;t+=16.7){clock+=16.7;guard.sample(16.7);}}
  assert.equal(guard.level,2,'calm recovery respects minLevel floor');
  assert.equal(ADAPTIVE_LEVELS.every(l=>l.scale===1),true,'ADAPTIVE_LEVELS.scale stays 1');
  assert.ok(guard.level<=ADAPTIVE_NORMAL_LAST);

  // 4. HiDPI masked ('unknown') PC caps DPR at Lv 2-3 (1.25) and Lv 4+ (1.0), leaving Lv 0-1 & mobile untouched.
  assert.equal(renderPixelRatio(2,'high',false,100,{gpuTier:'unknown',adaptiveLevel:0}),2,'healthy Lv 0 PC keeps full 2x DPR');
  assert.equal(renderPixelRatio(2,'high',false,100,{gpuTier:'unknown',adaptiveLevel:1}),2,'Lv 1 PC keeps full 2x DPR');
  assert.equal(renderPixelRatio(2,'high',false,100,{gpuTier:'unknown',adaptiveLevel:2}),1.25,'Lv 2 low-FPS PC caps DPR to 1.25');
  assert.equal(renderPixelRatio(2,'high',false,100,{gpuTier:'unknown',adaptiveLevel:4}),1,'Lv 4 low-FPS PC caps DPR to 1.0');
  assert.equal(renderPixelRatio(2,'high',true,100,{gpuTier:'unknown',adaptiveLevel:4}),2,'mobile path untouched by PC adaptiveLevel cap');
});
