import {fastOn} from './fast-switch.js';
import {instantiateStaticMap} from './static-map-instances.js';
import {loadMapContainer} from './map-container.js';
import {readMapManifest} from './map-manifests.js';
import {villagePlacements} from './fixed-layouts.js';
import {plainsGateAssets,forestCampAssets,villageWorksAssets} from './v03/settlement-scenery.js';
import {vistaRenderPlacements} from './v03/scenery-diagnostics.js';
import outskirtsManifest from '../public/assets/village-plains-outskirts-r2.json' with {type:'json'};
import {applyVillagePlainsOutskirtsGround,bareVista,isVillagePlainsOutskirtsGround} from './village-plains-outskirts-ground.js';
import {vistaGroundData} from './v03/village-plains-vista.js';
import {createVillageTransform} from './village-transform.js';
import {placementBounds,villageDemand,VillageGeometryStreaming} from './village-demand.js';
import {villageLodSources,hasVillageGeometry,VILLAGE_LOD_COVERAGE} from './village-lod.js';
import {VillageVisibility} from './village-visibility.js';
import {TreeOcclusion,keepsStub,prepareTreeOcclusion,viewRole,TALL_PROPS,LOW_COVER_PROPS,NEAR_LENS_ASSETS} from './tree-occlusion.js';
import {exitRoadX} from './map-travel.js';
import {VillageOutlines} from './village-outlines.js';
import {VillageTextureStreaming} from './village-texture-streaming.js';
import {applyVillageToon} from './village-toon.js';
import {initializeVillageKtx2} from './village-ktx2.js';
import {initializeVillageMeshopt} from './village-meshopt.js';
import {applyVillageGround} from './village-ground.js';
import {prepareVillageInstancing} from './village-instancing.js';
import {VillageActiveCandidates,candidateGuardFromLocation} from './village-active-candidates.js';
import {VillageWorkBudget} from './village-work-budget.js';
import {createMapMaterialPreparation,prepareMapMaterials,primeMapMaterials,retainMapEffect,INITIAL_PREPARATION_MS,INITIAL_PREPARATION_TIMEOUT_MS} from './map-shader-cache.js';
import {laboratoryLegacySource} from './cave-layout.js';
import {MapLoadLifetime,mapLoadAbortError,MAP_MODEL_TIMEOUT_MS,mapLoadSnapshot,checkMapLoadSnapshot,stacklessError} from './map-load-lifetime.js';
import {runtimeTimers} from './runtime-timers.js';
import {InstancedMesh,Mesh,SubMesh} from '@babylonjs/core';
import {registerSceneryDistanceSource as registerCinematicSceneryLod} from './scenery-distance-state.js';
import {groupVillageRecords} from './village-scenery-cache.js';
import {installDetailLods,detailLodEnabled,detailTiersFor,DETAIL_LOD_KINDS} from './v04/detail-lod.js';
import {filterDuelArenaPlacements} from './v03/duel-mode.js';
import {landIsNew,lightManifest,stillPlaced} from './v03/look/sky-old.js';
import {singleWorldCounts,singleWorldOn} from './v03/single-world-fast.js';
import {splitFirstPlan,viewFromAbove} from './first-picture.js';
import {GATE_LEAF_ASSET,dressGateLeaf} from './v03/gate-leaf.js';
import {cutIntoPieces,sunDrawing} from './mesh-pieces.js';

const geometry=c=>c.meshes.filter(m=>m.getTotalVertices?.()>0);
const tallProps=TALL_PROPS;
// The village fades only its inner trees (the boundary forest is out of
// reach), but the exit road runs through that forest out to z 78: trees along
// it, and within the camera's reach of it, fade as well.
const villageRoadside=placement=>placement.z>=40&&Math.abs(placement.x-exitRoadX(placement.z))<=36;
// 0.4 (2026-12-28): how far from the village's middle a tree's leaves can still reach the lens: she walks to 48 m, the eye is
// up to 14 m behind her, a crown reaches 5 to 6 m from its trunk. Until then the ring ended at 54 m, and past it nothing gave way.
const VILLAGE_LENS_REACH=70;
// The arch the west gate of the cave hangs in (v03/cave-gate.js): without it the way beside the bars looks open (2026-12-28).
export const CAVE_GATE_ROCK=new Set(['cavern-88']);
/** Which placements give way to the eye. 'background' is scenery that no one walks to, but the camera behind her does go there: the
 *  trees about the village gate as the plains draw them hung before the lens and were never asked. Trees only: the rest of it is
 *  one picture of a whole village, or cliffs. */
export function givesWay(world,placement,config){
  if(world.cave&&CAVE_GATE_ROCK.has(placement.id))return false;
  const tree=placement.kind==='tree'||config?.category==='tree';
  if(placement.background&&!(world.gameplayV03===true&&tree))return false;
  if(world.forest||world.plains||world.cave)return true;
  return Math.hypot(placement.x,placement.z)<(world.gameplayV03===true&&(tree||placement.kind==='shrub')?VILLAGE_LENS_REACH:54)||villageRoadside(placement);
}
// These authored two-sided surfaces have real open edges in every packed LOD.
// Keep the source's coloured back faces instead of leaving only the ink hull.
// Solid walls, foundations and the closed canopy retain the ordinary policy.
export const CAVE_OPEN_SURFACE_ASSETS=Object.freeze(['cave-04-natural-arch','cave-13-votive-lantern','cave-15-resurrection-altar','cave-16-soul-collector-arm','cave-17-faded-sacred-emblem','cave-s03-dry-spillway-rock','forest-06-witch-cave-mouth']);
const openCaveSurfaces=new Set(CAVE_OPEN_SURFACE_ASSETS);
// These exact approved R2 near meshes were reviewed with their authored
// double-sided surfaces. Existing lower LODs keep their previous culling policy.
export const R2_REVIEWED_TWO_SIDED_ASSETS=Object.freeze(['forest-03-fallen-log','chest-common','cave-08-timber-brace','cave-09-iron-gate-leaf','cave-11-sluice-shutter','cave-12-lift-platform','cave-14-hidden-pressure-stone','cave-19-apothecary-shelf']);
const r2TwoSided=new Set(R2_REVIEWED_TWO_SIDED_ASSETS);
export function configureVillageSurfaceCulling(mesh,{cave=false,assetId,category,level,r2Geometry,approvedVillageExterior}={}){
  const material=mesh.material;if(!material)return;
  material.metadata??={};
  if(!Object.hasOwn(material.metadata,'villageAuthoredBackFaceCulling'))material.metadata.villageAuthoredBackFaceCulling=material.backFaceCulling;
  const authoredTwoSided=material.metadata.villageAuthoredBackFaceCulling===false;
  const reviewedNear=level===0&&r2Geometry?.revision==='approved-review-r2-2026-11-09'&&r2Geometry.assetId===assetId&&r2TwoSided.has(assetId)&&authoredTwoSided;
  const reviewedExterior=assetId==='village-approach'&&approvedVillageExterior?.revision==='approved-village-exterior-2026-11-09'&&approvedVillageExterior.assetId===assetId&&authoredTwoSided;
  material.backFaceCulling=!(['tree','plant'].includes(category)||reviewedNear||reviewedExterior||(cave&&authoredTwoSided&&openCaveSurfaces.has(assetId)));
}
// Diagnostic record of the await a failed asset load was in. Copies primitives
// only; the material snapshot was taken by prepareMapMaterials at the deadline.
const LOADER_COUNTS=['views','viewsDone','images','imagesDone','textures','texturesReady'];
export function attachModelWait(error,wait,now){
  if(!error||typeof error!=='object'||error.modelWait)return;
  const record={step:wait.step,stepMs:Math.round(now-wait.stepAt),totalMs:Math.round(now-wait.started),subStep:wait.subStep};
  if(wait.subStep&&wait.subStep!=='json'){record.loader={};for(const key of LOADER_COUNTS)if(Number.isFinite(wait[key]))record.loader[key]=wait[key];}
  if(error.mapMaterialWait){record.materials=error.mapMaterialWait;try{delete error.mapMaterialWait;}catch{/* kept as is */}}
  try{error.modelWait=record;}catch{/* A frozen external error keeps its own fields. */}
}
export function caveStructuralRecord(record,asset){return record.placement.kind==='rock'||asset?.config?.category==='rock';}

// The asset graph a map streams from: its own manifest plus the scenery this
// document adds to it. Shared with the next-map prefetch (0.3), which must
// name the same files before that map exists.
export function sceneryManifestFor(world,original){
  // 0.4: what the new land stands for comes as one light model (v03/look/sky-old.js).
  if(world.duelArena)return lightManifest(world,original);
  return lightManifest(world,world.mapId==='village'?{...original,assets:{...original.assets,...outskirtsManifest.assets,...(world.gameplayV03?villageWorksAssets:null)}}:
    world.gameplayV03&&world.plains?{...original,assets:{...original.assets,...plainsGateAssets}}:
    world.gameplayV03&&world.forest?{...original,assets:{...original.assets,...forestCampAssets}}:original);
}

export {INITIAL_PREPARATION_MS,INITIAL_PREPARATION_TIMEOUT_MS};
export async function prepareVillageStart(world,{signal,lifetime,timeoutMs,timers}={}){
  if(world.villagePrepared)return world.villagePrepared;
  const ownLifetime=!lifetime;lifetime??=new MapLoadLifetime({signal,timeoutMs,timers,stage:'map-plan'});const snapshot=mapLoadSnapshot(world);
  const observer=world.scene.onDisposeObservable.addOnce(()=>lifetime.abort(mapLoadAbortError()));
  try{
  checkMapLoadSnapshot(world,snapshot,lifetime);
  const url=new URL(`${import.meta.env?.BASE_URL??'/'}assets/${world.environmentManifest??'village'}.json`,location.href);
  const original=await lifetime.run(()=>readMapManifest(url,{timeoutMs,timers,signal:lifetime.signal}));checkMapLoadSnapshot(world,snapshot,lifetime);
  // The village's approved 25-asset graph stays intact. A bounded reciprocal
  // vista reuses its sources and this same streaming/lifetime path, town only.
  const manifest=sceneryManifestFor(world,original);
  if(world.villagePrepared)return world.villagePrepared;
  if(!manifest.complete||manifest.developmentFixture)throw new Error('완성된 마을 에셋이 필요합니다.');
  const assets=new Map(Object.entries(manifest.assets).map(([id,config])=>[id,{config,levels:villageLodSources(config,world.touchDevice,world.gameplayV03),tiers:new Map(),baseLevel:Infinity,cover:['building','tree','rock'].includes(config.category)||tallProps.has(id)||world.gameplayV03===true&&LOW_COVER_PROPS.has(id)||world.gameplayV03===true&&!world.cave&&NEAR_LENS_ASSETS.has(id)}]));
  const sourcePlacements=world.duelArena?filterDuelArenaPlacements(world.placements??villagePlacements(),world.duelArena):(world.placements??villagePlacements());
  const records=stillPlaced(world,vistaRenderPlacements(world,sourcePlacements)).map(placement=>{
    const asset=assets.get(placement.asset);if(!asset)throw new Error('Missing village asset '+placement.asset);
    const {root,facing}=createVillageTransform(world,placement,asset.config),bounds=placementBounds(world,placement,asset.config);
    const essentialStructural=world.cave&&asset.config.essentialStructural===true;
    root.metadata={...root.metadata,...viewRole(world,placement.kind,asset.config.category,placement.asset,placement.id)};
    return {root,facing,placement,bounds,min:bounds.min,max:bounds.max,meshes:[],blocksPlayerView:asset.cover,essentialStructural,structuralReady:!essentialStructural,...(asset.config.landUnder?{unseen:true}:{})};
  });
  world.caveFog?.updateRecords(records);
  const plan=villageDemand(world,records);
  // Structural far geometry replaces a previously always-closed room surface.
  // It must finish before the loading veil lifts, even outside current FoW.
  for(const id of new Set(records.filter(r=>r.essentialStructural).map(r=>r.placement.asset))){
    if(!assets.get(id).levels.some(l=>l.level===2))throw Error('Essential cave structure requires a far LOD');
    const previous=plan.findIndex(r=>r.id===id&&r.level===2);if(previous>=0)plan.splice(previous,1);
    plan.unshift({id,level:2,priority:Infinity});
  }
  const recordsByAsset=groupVillageRecords(records),files=rows=>[...new Set(rows.flatMap(r=>assets.get(r.id).levels.find(l=>l.level===r.level).resources))];
  // The first plan of a visit that comes to the title (main.js sets world.firstPicture for it): what that picture does not show comes after the menu (first-picture.js). A phone may be turned until then: as wide as it can become.
  let now=plan,later=[];if(world.firstPicture===true){const camera=world.camera,aspect=world.scene.getEngine().getAspectRatio(camera);({now,later}=splitFirstPlan(plan,{records:id=>recordsByAsset.get(id)??[],config:id=>assets.get(id).config,view:viewFromAbove(camera.globalPosition,camera.target,camera.fov,Math.max(aspect,1/aspect))}));}
  const resources=files(now);
  return world.villagePrepared={url,manifest,assets,records,recordsByAsset,plan:now,resources,later,laterResources:files(later).filter(path=>!resources.includes(path))};
  }finally{snapshot.scene.onDisposeObservable.remove(observer);if(ownLifetime)lifetime.close();}
}

// Promote only the routing mesh. Its existing instances keep their transforms,
// shadow/occlusion identity and native screen-coverage LOD selection. Coarser
// geometry stays in separate LOD sources before a finer geometry is installed.
export function refreshVillagePromotionBounds(base){
  const safe=!base.skeleton&&!base.morphTargetManager&&base.refreshBoundingInfo===Mesh.prototype.refreshBoundingInfo&&
    base._getData===Mesh.prototype._getData&&base._refreshBoundingInfo===Mesh.prototype._refreshBoundingInfo&&
    base.getVerticesData===Mesh.prototype.getVerticesData&&base.hasBoundingInfo&&!base.getBoundingInfo().isLocked&&base.subMeshes?.length===1&&base.subMeshes[0].IsGlobal;
  const bounds=safe?base.getBoundingInfo():null;
  for(const instance of base.instances){
    // Global submeshes use their parent bounds. Multi-submesh, deformed, locked
    // or custom instances retain Babylon's complete per-instance refresh.
    if(!safe||instance.sourceMesh!==base||instance.refreshBoundingInfo!==InstancedMesh.prototype.refreshBoundingInfo||
       instance._refreshBoundingInfo!==InstancedMesh.prototype._refreshBoundingInfo||instance.getTotalVertices!==InstancedMesh.prototype.getTotalVertices||
       instance._updateBoundingInfo!==InstancedMesh.prototype._updateBoundingInfo||!instance.hasBoundingInfo||
       instance.getBoundingInfo().isLocked||instance.subMeshes?.length!==1||!instance.subMeshes[0].IsGlobal||
       instance.subMeshes[0].refreshBoundingInfo!==SubMesh.prototype.refreshBoundingInfo){
      instance.refreshBoundingInfo();continue;
    }
    instance.getBoundingInfo().reConstruct(bounds.minimum,bounds.maximum);
    // Even a global submesh invalidates its cached collision vertices before
    // returning; this is a constant-time SDK call with no vertex scan.
    instance.subMeshes[0].refreshBoundingInfo();
    instance._updateBoundingInfo();
  }
}
export function installVillageGeometry(asset,container,level,world){
  const incoming=geometry(container);
  if(!asset.source){
    asset.source=container;asset.baseMeshes=incoming;
    const archive=level===0?incoming:incoming.map(mesh=>{
      const copy=mesh.clone(mesh.name+'-stream-lod-'+level,null,true);
      // Babylon treats a null clone parent as "inherit source parent". Detach
      // explicitly so glTF root instantiation cannot duplicate the LOD archive.
      copy.parent=null;copy.metadata={...mesh.metadata};prepareVillageInstancing([copy],{recoverContext:world.gameplayV03});if(asset.cover)prepareTreeOcclusion([copy],{stub:asset.stub});return copy;
    });
    asset.tiers.set(level,{container,meshes:archive});
  }else{
    if(incoming.length!==asset.baseMeshes.length)throw new Error('LOD mesh layout differs');
    asset.tiers.set(level,{container,meshes:incoming});
  }
  if(level<asset.baseLevel){
    for(let i=0;i<incoming.length;i++){
      const base=asset.baseMeshes[i],next=incoming[i];
      if(base!==next){
        next.geometry.applyToMesh(base);
        // applyToMesh retains old submeshes when their smaller ranges still fit
        // the new buffers. A coarse-to-fine promotion then draws only fragments
        // of the new topology. Copy the authored primitive ranges as well.
        base.releaseSubMeshes();
        for(const subMesh of next.subMeshes)subMesh.clone(base,base);
        base.synchronizeInstances();
      }
      base.material=next.material;base.metadata={...next.metadata,villageLodLevel:level};base.refreshBoundingInfo();
      refreshVillagePromotionBounds(base);
    }
    asset.baseLevel=level;
  }
  if(level===0||asset.levels?.some(l=>l.level===0&&l.model===asset.levels.find(t=>t.level===level)?.model))asset.nearSource=container;
  for(let i=0;i<asset.baseMeshes.length;i++){
    const base=asset.baseMeshes[i];base.useLODScreenCoverage=true;base.isPickable=false;
    for(const tier of [1,2]){
      const low=asset.tiers.get(tier)?.meshes[i];if(!low||base.getLODLevels().some(l=>l.mesh===low))continue;
      base.addLODLevel(tier===1?VILLAGE_LOD_COVERAGE.mid:VILLAGE_LOD_COVERAGE.far,low);if(!world.scene.meshes.includes(low))world.scene.addMesh(low);
    }
    registerCinematicSceneryLod(world,base);
  }
}

export function loadStreamedVillage(world,{
  initialize=async options=>{await initializeVillageKtx2(options);await initializeVillageMeshopt(options);},
  ground=applyVillageGround,
  loadContainer=loadMapContainer,onInitialModelReady=null,
  // 0.4: the plan's files are still on their way (startup-resources.js onPlan): files.ready(paths or 'decoders'/'ground') tells when some of them are here.
  files=null,
  signal,modelTimeoutMs=MAP_MODEL_TIMEOUT_MS,modelTimers,setupTimeoutMs=modelTimeoutMs,setupTimers=modelTimers,
}={}){
  if(world.villagePromise)return world.villagePromise;
  const owner={},controller=new AbortController();world.villageLoadOwner=owner;let ownedPrepared=null;
  const forwardAbort=()=>controller.abort(signal.reason??mapLoadAbortError());
  if(signal?.aborted)forwardAbort();else signal?.addEventListener('abort',forwardAbort,{once:true});
  // Release is available even while a manifest/decoder config has not answered.
  // Only this owner can clear the fields; a retry may already own the same world.
  world.releaseEnvironment=async()=>{controller.abort(mapLoadAbortError());if(world.villageLoadOwner===owner){for(const r of ownedPrepared?.records??[])r.root.dispose();Object.assign(world,{villageLoadOwner:null,villagePrepared:null,villagePromise:null,releaseEnvironment:null});}};
  world.villagePromise=(async()=>{
    // Waited for before any deadline begins: a slow line is not a failure.
    if(files)await Promise.all([files.ready('decoders'),files.ready('ground')]);
    if(controller.signal.aborted)throw controller.signal.reason;
    const setup=new MapLoadLifetime({signal:controller.signal,timeoutMs:setupTimeoutMs,timers:setupTimers,stage:'map-plan'}),snapshot=mapLoadSnapshot(world),setupObserver=world.scene.onDisposeObservable.addOnce(()=>controller.abort(mapLoadAbortError()));let prepared;
    try{
      prepared=await setup.run(()=>prepareVillageStart(world,{lifetime:setup,timeoutMs:setupTimeoutMs,timers:setupTimers}));checkMapLoadSnapshot(world,snapshot,setup);ownedPrepared=prepared;
      setup.stage='decoder-init';await setup.run(()=>initialize({timeoutMs:setupTimeoutMs,timers:setupTimers}));checkMapLoadSnapshot(world,snapshot,setup);
      setup.stage='ground';await setup.run(()=>ground(world,{lifetime:setup}));checkMapLoadSnapshot(world,snapshot,setup);
    }catch(error){setup.abort(error);error.stage??=setup.stage;throw error;}finally{setup.close();snapshot.scene.onDisposeObservable.remove(setupObserver);}
    const {url,manifest,assets,records,plan}=prepared,recordsByAsset=prepared.recordsByAsset??groupVillageRecords(records),containers=[];
    const instanceOptions={transformGltfRoot:world.mapId==='village'&&world.edition==='moonforest-0.4'};
    const stats=world.environment={ready:false,mode:world.mapId??'village',sourceAssets:assets.size,loadedAssets:0,homes:world.mapId==='village'?20:0,instances:0,missing:[],loadedLods:{0:0,1:0,2:0},largestTexture:0,geometryLod:true,textureTier:'근거리 최대 4K / 중거리 1K / 원거리 512·256',geometryPending:0,geometryError:null,modelFailure:null,initialLodModels:plan.length};
    const guard=candidateGuardFromLocation(world.edition==='moonforest-0.4'?'events':'full');
    const visibility=new VillageVisibility(world,records,{touch:world.touchDevice}),outlines=new VillageOutlines(world,[],stats),candidates=new VillageActiveCandidates(world.scene,{holdLod:true,guard,view:world.edition==='moonforest-0.4'});stats.activeMeshCandidates=candidates.stats;world.villageActiveCandidates=candidates;
    // Diagnostic handle only (render-target-diagnostics.js inspectVillageInk): a WeakRef, so the
    // scene-lived world never keeps this map's ink, materials or meshes alive.
    world.villageOutlinesRef=new WeakRef(outlines);
    if(world.gameplayV03)world.sceneryInk=outlines;
    world.villageVisibility=visibility;stats.visibility=visibility.stats;world.treeOcclusion=new TreeOcclusion([],world.gameplayV03===true?{crownCoverage:0,viewCoverage:0}:{});
    let textures,disposed=false,initializing=true;const pendingLoads=new Set();
    const deferredOcclusion=[],deferredOutlines=[];
    world.restoreLegacyOcclusion=()=>{
      if(disposed||!deferredOcclusion.length||!world.treeOcclusion)return 0;
      const roots=[];
      for(const r of deferredOcclusion)if(!r.root?.isDisposed?.()&&r.meshes?.length)roots.push(r.root);
      deferredOcclusion.length=0;
      if(roots.length)world.treeOcclusion.refreshRoots(roots);
      return roots.length;
    };
    world.restoreLegacyOutlines=()=>{
      if(disposed||!deferredOutlines.length)return 0;
      const batch=deferredOutlines.splice(0);let added=0;
      for(const {activeSources,instances} of batch){
        for(const mesh of activeSources)if(!mesh.isDisposed?.())outlines.sourceFor(mesh);
        outlines.addRecords(instances);added+=instances.length;
      }
      outlines.next=0;
      return added;
    };
    const retryTimeouts=world.gameplayV03&&(world.mapId==='village'||world.mapId==='great-plains');
    // 0.3: one preparation for the whole first load of a map. Behind the loading screen up to
    // 3 distinct initial assets pipeline concurrently (CacheStorage I/O, Meshopt/KTX2 workers,
    // and KHR_parallel_shader_compile) while sharing long 8 ms task slices.
    const initialPreparation=world.gameplayV03?createMapMaterialPreparation(world.scene,{cancelled:()=>disposed,budgetMs:INITIAL_PREPARATION_MS,timeoutMs:INITIAL_PREPARATION_TIMEOUT_MS,wait:()=>new Promise(resolve=>setTimeout(resolve,0))}):null;
    const has=r=>hasVillageGeometry(assets.get(r.id),r.level);
    // Main-thread time of each synchronous stretch of a streamed load once the map is up
    // (diagnostics; phone recording 2026-11-20: long frames while scenery is prepared, with
    // nothing to say which step). A count, a sum and the worst single stretch with its asset.
    const streamLoad=stats.streamLoad={};const streamSteps=stats.streamSteps={};
    const stageTime=(name,since,id,level)=>{
      if(initializing)return;const ms=performance.now()-since;let row=streamLoad[name];if(!row)row=streamLoad[name]={count:0,ms:0,maxMs:0,worst:null};
      row.count++;row.ms+=ms;if(ms>row.maxMs){row.maxMs=ms;row.worst=id+':'+level;}
    };
    const load=async(request,retry=false)=>{
      const {id,level}=request;
      if(disposed)return;const asset=assets.get(id),config=asset.levels.find(l=>l.level===level);if(!config)throw new Error('Missing LOD '+id+':'+level);
      const lifetime=new MapLoadLifetime({signal:controller.signal,timeoutMs:modelTimeoutMs,timers:modelTimers}),cancelled=()=>disposed||lifetime.signal.aborted;
      // Which await this asset is in, for the failure record only (primitives; one object per load).
      // streamSteps: the time each step of a streamed load took from its start to the next step (awaits included),
      // a count, a sum and the longest. streamLoad above holds only the synchronous stretches.
      const wait={step:'prefetch',stepAt:lifetime.now(),started:lifetime.now(),subStep:null},step=name=>{if(!initializing){const ms=lifetime.now()-wait.stepAt;let row=streamSteps[wait.step];if(!row)row=streamSteps[wait.step]={count:0,ms:0,maxMs:0,worst:null};row.count++;row.ms+=ms;if(ms>row.maxMs){row.maxMs=ms;row.worst=id+':'+level;}}wait.step=name;wait.stepAt=lifetime.now();},signal=lifetime.signal;
      let beforeInstall=null;
      const operation=lifetime.run(async()=>{
      const work=new VillageWorkBudget(()=>world.villageStreaming?.active,cancelled);
      const materialOptions={cancelled,signal};
      const outskirtsGround=isVillagePlainsOutskirtsGround(asset.config);
      let since;
      // A retry after installation resumes preparation using the existing tier.
      // In particular, do not replace or duplicate a tier when only ink stalled.
      if(!retry||!has(request)){
        // 0.3: a container the previous map staged for this model while the player
        // walked up to the road (v03/next-map-prefetch.js). Taking it hands it over
        // for good: from here it is owned and disposed like one loaded below.
        lifetime.check();
        const model=new URL(config.model,url),staged=world.nextMapPrefetch?.take?.(model,world.mapId)??null;
        if(!staged){await lifetime.run(()=>world.prefetchResources?.(config.resources,{initial:initializing}));lifetime.check();}
        step('container');
        // The ground beyond the village gate comes with its patch (0.4); with the new land that is all of it, there is no file to wait for.
        const net=asset.config.vistaGround?await lifetime.run(()=>vistaGroundData()):null,bare=net&&!staged&&landIsNew(world);
        const container=staged??(bare?bareVista(world.scene):await lifetime.run(()=>loadContainer(model,world.scene,{signal:lifetime.signal,lifetime,wait}),{onLate:container=>container?.dispose()}));
        if(staged)stats.stagedModels=(stats.stagedModels??0)+1;
        beforeInstall=container;
        step('setup');
        lifetime.check();containers.push(container);
        since=performance.now();
        const meshes=geometry(container);
        applyVillagePlainsOutskirtsGround(world,container,{config:asset.config,net});
        if(id===GATE_LEAF_ASSET)dressGateLeaf(meshes); // its free edge was black
        if(world.cave&&asset.config.category==='rock'){for(const mesh of meshes)if(mesh.material)mesh.material.metadata={...mesh.material.metadata,caveRockTone:true,caveRockPaletteOnly:asset.config.surfaceStyle==='cave-palette',caveLegacyLaboratoryClip:laboratoryLegacySource(id)};}
        // What a thing is: its foot stands in shade and earth, old wood is weathered (village-toon.js). Until 2026-12-30 this never ran out of doors, its `else` hung on the loop's own `if`: older pages keep their look, the new land has it.
        else if(!world.cave&&landIsNew(world)){
          const cat=asset.config.category;
          const groundKind=cat==='rock'||cat==='tree'||cat==='plant'||cat==='building'?cat:(['prop','fence','wall','tower','landmark','defense'].includes(cat)?'prop':null);
          if(cat==='rock'||groundKind)for(const mesh of meshes)if(mesh.material)mesh.material.metadata={...mesh.material.metadata,...(cat==='rock'?{outdoorRockTone:true}:{}),...(groundKind?{groundContactKind:groundKind}:{})};
        }
        // (one net as large as a village, its outer works seen from the plains, is sent piece by piece: mesh-pieces.js)
        if(world.gameplayV03&&!world.cave)for(const mesh of meshes)cutIntoPieces(mesh,{sun:()=>sunDrawing(mesh.getEngine())});
        prepareVillageInstancing(meshes,{recoverContext:world.gameplayV03});if(!outskirtsGround){applyVillageToon(meshes,world.lighting);if(asset.cover)prepareTreeOcclusion(meshes,{stub:asset.stub=keepsStub(world,asset.config.category,id)});}
        for(const mesh of meshes){world.caveAtmosphere?.attachMaterial(mesh.material);world.caveFog?.attach(mesh.material);}
        for(const mesh of meshes){mesh.isPickable=false;mesh.metadata={...mesh.metadata,villageLodLevel:level};configureVillageSurfaceCulling(mesh,{cave:world.cave,assetId:id,category:asset.config.category,level,r2Geometry:asset.config.r2Geometry,approvedVillageExterior:asset.config.approvedVillageExterior});}
        world.lighting.registerMeshes(meshes);stageTime('setup',since,id,level);
        // The surface and its outlines belong to the same LOD: installation time
        // between them counts against the remaining preparation slice.
        if(initializing&&initialPreparation)materialOptions.preparation=initialPreparation;
        if(initializing&&world.gameplayV03)primeMapMaterials(meshes);
        step('materials');await lifetime.run(()=>prepareMapMaterials(meshes,materialOptions));lifetime.check();
        step('install');since=performance.now();beforeInstall=null;
        installVillageGeometry(asset,container,level,world);stageTime('install',since,id,level);
      }
      const instances=recordsByAsset.get(id)??[];
      // 0.3/0.4: derived far-distance levels for outdoor trees/shrubs/rocks/props (see v04/detail-lod.js).
      // Cave interiors keep their full structural rock & sanctuary geometry untouched.
      if(detailLodEnabled()&&!world.cave&&!asset.detailLods&&!asset.config.landUnder){
        const tiers=instances.length&&!outskirtsGround&&instances.every(record=>DETAIL_LOD_KINDS.has(record.placement.kind))?detailTiersFor(instances.map(record=>record.placement.kind)):null;
        asset.detailLods=tiers?asset.baseMeshes.flatMap(base=>installDetailLods(base,{tiers,prepare:mesh=>{prepareVillageInstancing([mesh],{recoverContext:world.gameplayV03});if(asset.cover)prepareTreeOcclusion([mesh],{stub:asset.stub});}})):[];
        // Scattered vegetation over the open map, drawn from the same models (v04/meadow.js).
        // Switched off (2026-11-18): the evenly scattered tufts and dark shrubs read as
        // litter on the ground, not as a meadow. The plains keep their authored
        // Keep authored ground placements; procedural scatter stays disabled until hand-composed patches return.
        if(asset.detailLods.length){world.lighting.registerMeshes(asset.detailLods);step('detail-materials');await lifetime.run(()=>prepareMapMaterials(asset.detailLods,{cancelled,signal,preparation:materialOptions.preparation}));lifetime.check();stats.detailLods=(stats.detailLods??0)+asset.detailLods.length;}
      }
      step('instances');
      const skipBackdrop=singleWorldOn();
      for(const record of instances)if(!record.meshes.length){
        if(skipBackdrop&&record.backdropReplaced===true){
          record.noMesh=true;record.facing.freezeWorldMatrix();record.root.freezeWorldMatrix();singleWorldCounts.backdropMeshSkipped++;continue;
        }
        if(work.due('instance:'+id))await lifetime.run(()=>work.yield());lifetime.check();
        since=performance.now();
        const instance=instantiateStaticMap(asset.source,name=>record.root.name+'-'+name,instanceOptions);
        for(const node of instance.rootNodes)node.parent=record.facing;
        const children=record.root.getChildMeshes();
        record.meshes=children.filter(m=>m.getTotalVertices()>0);
        for(const mesh of children)if(!mesh.getTotalVertices())candidates.addEmptyRoot(mesh);
        for(const mesh of record.meshes){mesh.isPickable=false;mesh.computeWorldMatrix(true);mesh.freezeWorldMatrix();candidates.add(mesh);}
        record.facing.freezeWorldMatrix();record.root.freezeWorldMatrix();stats.instances++;stageTime('instance',since,id,level);
      }
      world.caveFog?.updateRecords(instances);
      if(world.elenaDomainActive)for(const record of instances)if(!record.root.isDisposed?.())record.root.setEnabled(false);
      const activeSources=[...new Set([...asset.baseMeshes,...[...asset.tiers.values()].flatMap(t=>t.meshes),...(asset.detailLods??[])])];
      world.lighting.registerMeshes(activeSources);
      const singleNew=singleWorldOn()&&landIsNew(world);
      if(!outskirtsGround){
        if(singleNew&&asset.config.landUnder===true){
          deferredOutlines.push({activeSources,instances});
          singleWorldCounts.outlinesSkipped+=instances.length;
        }else{
          since=performance.now();
          for(const mesh of activeSources)outlines.sourceFor(mesh);
          outlines.addRecords(instances);stageTime('outlines',since,id,level);step('outlines');await lifetime.run(()=>outlines.prepare(activeSources,materialOptions));lifetime.check();
        }
      }
      if(level===2&&instances.some(r=>r.essentialStructural)){
        for(const record of instances)if(record.essentialStructural)record.structuralReady=true;
        world.caveFog?.updateRecords(instances);
      if(world.elenaDomainActive)for(const record of instances)if(!record.root.isDisposed?.())record.root.setEnabled(false);
        world.caveAtmosphere?.activateLaboratoryGeometry?.();
      }
      // Cave rock walls use a narrow eye-to-player cutaway; never fade an
      // entire room wall like a tree canopy and reveal rooms behind it.
      step('occlusion');
      const covered=instances.filter(r=>r.blocksPlayerView&&!(world.cave&&caveStructuralRecord(r,asset))&&givesWay(world,r.placement,asset.config));
      for(const record of covered){
        if(singleWorldOn()&&record.backdropReplaced===true)continue;
        if(singleNew&&record.unseen===true){deferredOcclusion.push(record);singleWorldCounts.occlusionSkipped++;continue;}
        if(work.due('occlusion:'+id))await lifetime.run(()=>work.yield());lifetime.check();
        since=performance.now();world.treeOcclusion.refreshRoots([record.root]);stageTime('occlusion',since,id,level);
      }
      if(world.destruction)for(const record of instances)world.destruction.recordInstalled(record);
      step('done');
      if(asset.tiers.has(level))stats.loadedLods[level]++;
      stats.loadedAssets=[...assets.values()].filter(a=>a.source).length;stats.largestTexture=Math.max(stats.largestTexture,config.textureSize);
      if(initializing)onInitialModelReady?.(config.resources);
      });pendingLoads.add(operation);
      try{return await operation;}catch(error){
        if(retryTimeouts&&!initializing&&error.name==='TimeoutError'&&beforeInstall){
          // This candidate has no live instances or tiers. Release it before
          // another import. A late result still uses the original lifetime hook.
          const owned=containers.indexOf(beforeInstall);if(owned>=0)containers.splice(owned,1);
          try{beforeInstall.dispose();}catch(cleanupError){lifetime.noteCleanupError(cleanupError);}
        }
        if(error.name!=='AbortError'){error.assetId??=id;error.level??=level;attachModelWait(error,wait,lifetime.now());stats.modelFailure={name:error.name,code:error.code??null,timeoutMs:error.timeoutMs??null,assetId:id,level,modelWait:error.modelWait??null,message:String(error.message??error)};}
        throw error;
      }finally{pendingLoads.delete(operation);lifetime.close();}
    };
    const streaming=new VillageGeometryStreaming(world,records,load,has,stats,{recordsByAsset,assets,retryTimeouts,now:runtimeTimers(modelTimers).now});world.villageStreaming=streaming;
    streaming.keepBack(prepared.later?.map(row=>row.id));
    let cleaned=false;
    const stop=()=>{if(disposed)return;disposed=true;controller.abort(mapLoadAbortError());streaming.dispose();textures?.dispose();};
    const cleanup=()=>{
      if(cleaned)return;cleaned=true;
      // Capture the variants that really drew (including active shadows), not
      // only the prewarm variants compiled before the first caster selection.
      if(!world.scene.isDisposed){
        for(const material of [outlines.material,outlines.tintedMaterial,outlines.vertexColorMaterial,outlines.tintedVertexColorMaterial])if(material)retainMapEffect(material.getEffect());
        for(const c of containers)for(const mesh of c.meshes)for(const sub of mesh.subMeshes??[])retainMapEffect(sub.effect);
      }
      if(world.sceneryInk===outlines)world.sceneryInk=null;
      if(world.villageActiveCandidates===candidates)world.villageActiveCandidates=null;
      candidates.dispose();outlines.dispose();visibility.dispose();
      for(const r of records)r.root.dispose();
      for(const asset of assets.values())for(const tier of asset.tiers.values())for(const mesh of tier.meshes)if(!mesh.isDisposed())mesh.dispose();
      world.meadow?.dispose();world.meadow=null;
      for(const asset of assets.values())for(const mesh of asset.detailLods??[])if(!mesh.isDisposed())mesh.dispose();
      for(const c of containers)c.dispose();
      world.scene.onDisposeObservable.remove(disposeObserver);
      signal?.removeEventListener('abort',forwardAbort);
      if(world.villageLoadOwner===owner)Object.assign(world,{villageLoadOwner:null,villagePrepared:null,villagePromise:null,villageVisibility:null,treeOcclusion:null,villageStreaming:null,villageRenderRecords:null,releaseEnvironment:null,restoreLegacyOcclusion:null,restoreLegacyOutlines:null});
    };
    const dispose=()=>{stop();cleanup();};
    const disposeObserver=world.scene.onDisposeObservable.addOnce(dispose);
    world.releaseEnvironment=async()=>{stop();await Promise.allSettled([...pendingLoads,streaming.pending,textures?.pendingTask].filter(Boolean));cleanup();};
    try{
      // 0.4: six at a time. A model is mostly waited for (S23: every file asked of the store takes 20 to 37 ms, one after the other within a model); the work itself is done by the decoders' own threads.
      await streaming.initial(plan,{concurrency:world.gameplayV03?world.edition==='moonforest-0.4'&&fastOn('overlap')?6:3:1,onError:error=>controller.abort(error),ready:files?request=>files.ready(assets.get(request.id).levels.find(l=>l.level===request.level).resources):null});
      initializing=false;onInitialModelReady=null;
      if(disposed)throw stacklessError(()=>Object.assign(new Error('Map load was released'),{name:'AbortError'}));
      textures=world.duelArena?null:new VillageTextureStreaming(world,assets,records,url,stats,{cacheCandidates:true});
      world.villageRenderRecords=records;stats.ready=true;return stats;
    }catch(error){dispose();throw error;}
  })().catch(error=>{signal?.removeEventListener('abort',forwardAbort);if(world.villageLoadOwner===owner){for(const r of ownedPrepared?.records??[])r.root.dispose();Object.assign(world,{villageLoadOwner:null,villagePrepared:null,villagePromise:null,villageVisibility:null,treeOcclusion:null,villageStreaming:null,releaseEnvironment:null});}throw error;});
  return world.villagePromise;
}
