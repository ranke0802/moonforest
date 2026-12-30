import {readMaterialVariant,subMeshMaterial,cameraRenderPass} from './render-variant-state.js';
import {createBossPreparation,preparationCovered} from './boss-preparation.js';
import {askProgram,solidStands} from './solid-scenery.js';
// Hold only a bounded set of linked programs across map disposal. No scene,
// material, geometry or texture is retained. Babylon 9.31's createEffect and
// Effect.dispose use this same reference counter for shared shader ownership.
const caches=new WeakMap();
export const MAP_SHADER_CACHE_LIMIT=128;
export function retainMapEffect(effect){
  if(!effect?.isReady()||effect._isDisposed||!Number.isFinite(effect._refCount))return;
  const engine=effect.getEngine();let cache=caches.get(engine);
  if(!cache){cache=new Set();caches.set(engine,cache);engine.onDisposeObservable.addOnce(()=>{for(const e of cache)e.dispose();cache.clear();caches.delete(engine);});}
  if(cache.delete(effect)){cache.add(effect);return;}
  while(cache.size>=MAP_SHADER_CACHE_LIMIT){const oldest=cache.values().next().value;cache.delete(oldest);oldest.dispose();}
  effect._refCount++;cache.add(effect);
}
export function mapShaderCacheSize(engine){return caches.get(engine)?.size??0;}

// budgetMs/timeoutMs: left out, the actor preparation defaults apply (1.5 ms of work, then a
// 16 ms wait; 45 s in all). A map's first load passes its own (village-streamed-environment.js).
export function createMapMaterialPreparation(scene,{cancelled=()=>false,now,wait=()=>new Promise(resolve=>setTimeout(resolve,16)),budgetMs,timeoutMs}={}){
  // Hot checks can share a slice, bounded by the same CPU budget as actor preparation.
  return createBossPreparation({label:'map-materials',scene,now,frame:wait,maxBlocks:256,isCurrent:()=>!cancelled()&&!scene?.isDisposed,...(budgetMs>0?{budgetMs}:null),...(timeoutMs>0?{timeoutMs}:null)});
}

// First load of a map (0.3): the map is behind its loading screen and no frame is drawn, so
// checks share slices of INITIAL_PREPARATION_MS and yield a task, not a frame; one preparation
// spans the whole load (see village-streamed-environment.js for the measurement).
export const INITIAL_PREPARATION_MS=8,INITIAL_PREPARATION_TIMEOUT_MS=600000;
// How many preparations took the covered rule (load trace).
let coveredPreparations=0;export const coveredMapPreparations=()=>coveredPreparations;
export const createInitialMapPreparation=(scene,{cancelled}={})=>createMapMaterialPreparation(scene,{cancelled,budgetMs:INITIAL_PREPARATION_MS,timeoutMs:INITIAL_PREPARATION_TIMEOUT_MS,wait:()=>new Promise(resolve=>setTimeout(resolve,0))});

// Kick off driver shader compilation for every unique submesh without waiting.
// Lets multiple initial placement assets submit their shaders to the GPU process
// in parallel before a single shared prepareMapMaterials() pass awaits completion.
export function primeMapMaterials(meshes,{material:override,instances=true}={}){
  const seen=new Map();
  for(const mesh of meshes){
    let subs=seen.get(mesh);if(!subs){subs=new Set();seen.set(mesh,subs);}
    for(const subMesh of mesh.subMeshes?.length?mesh.subMeshes:[null]){
      if(subs.has(subMesh))continue;subs.add(subMesh);
      const material=subMeshMaterial(mesh,subMesh,override);if(!material)continue;
      const pass=cameraRenderPass(mesh.getScene?.()),{ready,effect}=readMaterialVariant(mesh,subMesh,{material,instances,pass});
      if(ready)retainMapEffect(effect);
      // Scenery has two programs (solid-scenery.js): the second is asked for at the same time.
      if(askProgram(mesh,subMesh,true,pass)){const second=readMaterialVariant(mesh,subMesh,{material,instances,pass});if(second.ready)retainMapEffect(second.effect);askProgram(mesh,subMesh,false,pass);}
    }
  }
}

// Warm the actual instanced submesh variant. Material.forceCompilationAsync
// creates temporary PBR submeshes, and warms ShaderMaterial without INSTANCES;
// neither guarantees the first real draw is ready.
export async function prepareMapMaterials(meshes,{material:override,cancelled=()=>false,instances=true,now,wait,preparation,signal}={}){
  const pending=[],seen=new Map();
  for(const mesh of meshes){
    let subs=seen.get(mesh);if(!subs){subs=new Set();seen.set(mesh,subs);}
    for(const subMesh of mesh.subMeshes?.length?mesh.subMeshes:[null]){
      if(subs.has(subMesh))continue;subs.add(subMesh);
      const material=subMeshMaterial(mesh,subMesh,override);if(material)pending.push({mesh,material,subMesh});
    }
  }
  if(!pending.length||cancelled())return;
  // Behind a loading cover (boss-preparation.js coverPreparation: the first load and the black title of 0.3) nothing
  // drawn can stutter, so a check made there takes the first-load slices and yields a task, not 16 ms. Until
  // 2026-12-04 only a map's first load did; scenery streamed in behind the title kept the rule for play, one
  // preparation a model and one more for its outlines (S23: 13.6-20.2 s from the title's world to the menu).
  const scene=pending[0].mesh.getScene?.(),covered=!preparation&&!wait&&preparationCovered();
  const job=preparation??(covered?createMapMaterialPreparation(scene,{cancelled,now,budgetMs:INITIAL_PREPARATION_MS,wait:()=>new Promise(resolve=>setTimeout(resolve,0))}):createMapMaterialPreparation(scene,{cancelled,now,wait}));
  if(covered)coveredPreparations++;
  // Failure record only: an owner deadline that fires while this loop still
  // polls gets a primitive snapshot of what was not ready (no live references).
  const onAbort=()=>{const reason=signal.reason;if(reason instanceof Error&&reason.name!=='AbortError'&&!reason.mapMaterialWait)try{reason.mapMaterialWait=describeMaterialWait(pending,scene);}catch{/* A frozen reason keeps its plain timeout. */}};
  signal?.addEventListener('abort',onAbort,{once:true});
  try{
    while(pending.length&&!cancelled()){
      const before=pending.length;
      for(let i=pending.length-1;i>=0;i--){const entry=pending[i],{mesh,material,subMesh}=entry;
        // Previously every pending submesh was forced ready in one task. The
        // actual SDK check remains atomic, but subsequent checks share the same
        // bounded preparation slices as actors/NPCs/cutscenes, even with logging off.
        await job.pause();if(cancelled())return;
        const pass=cameraRenderPass(mesh.getScene?.()),read=()=>readMaterialVariant(mesh,subMesh,{material,instances,pass});
        let {ready,effect}=read();
        // Scenery has two programs, with and without its dots (solid-scenery.js): once the first stands, the second is waited for.
        if(ready&&!entry.first&&askProgram(mesh,subMesh,true,pass)){retainMapEffect(effect);entry.first=effect;job.checkpoint?.();({ready,effect}=read());}
        job.checkpoint?.();
        if(ready){retainMapEffect(effect);if(entry.first)solidStands(subMesh,entry.first,effect);pending.splice(i,1);}
        else if(effect?.getCompilationError?.()&&effect.allFallbacksProcessed?.())throw new Error('화면 셰이더를 준비하지 못했습니다. 새로고침해 주세요.');
      }
      if(pending.length){
        // Covered loads yield setTimeout(0) while making progress; if a full pass made
        // zero progress, the GPU compiler is still linking — back off 16 ms instead of busy-polling.
        if(!wait&&(covered||preparationCovered())&&pending.length===before&&job.sleep)await job.sleep(16);
        else await job.nextFrame();
      }
    }
    job.check();
  }catch(error){if(error.name!=='AbortError'||!cancelled())throw error;}
  finally{signal?.removeEventListener('abort',onAbort);}
}

// Strings, numbers and booleans only: the record outlives the failed map in
// the error/diagnostic, so it must not reach meshes, materials, effects or textures.
const text=(value,limit)=>value==null?null:String(value).slice(0,limit);
const effectLabel=effect=>{const name=effect?.name;return text(typeof name==='string'?name:[name?.vertex??name?.vertexElement,name?.fragment??name?.fragmentElement].filter(Boolean).join('/')||'?',48);};
// Babylon's own PBR configuration plugins are always present; list the game's.
const BUILT_IN_PLUGINS=new Set(['PBRBRDF','PBRClearCoat','PBRIridescence','PBRAnisotropic','PBRSheen','Sheen','PBRSubSurface','SubSurface','DetailMap']);
let materialWaitDescriptions=0;
export const mapMaterialWaitStats=()=>({descriptions:materialWaitDescriptions});
// Mirrors readMaterialVariant's effect lookup for the same pass.
export function describeMaterialWait(pending,scene){
  materialWaitDescriptions++;
  const pass=cameraRenderPass(scene),subMeshes=[];
  for(const {mesh,material,subMesh} of pending.slice(0,6)){
    const row={mesh:text(mesh?.name,48),material:text(material?.name,48),class:text(material?.getClassName?.(),32)};
    try{
      row.plugins=(material?.pluginManager?._plugins??[]).filter(plugin=>!BUILT_IN_PLUGINS.has(plugin?.name)).slice(0,6).map(plugin=>text(plugin?.name,40));
      const color=material?.albedoTexture??material?.diffuseTexture;row.colorTexture=color?!!color.isReady?.():null;
      const stored=material?._storeEffectOnSubMeshes&&subMesh,effect=stored?(subMesh._getDrawWrapper?.(pass,false)?.effect??subMesh.effect):material?.getEffect?.();
      row.effect=!!effect;
      if(effect){const context=effect._pipelineContext;row.effectReady=!!effect.isReady?.();row.pipeline=!!context;row.pipelineReady=context?!!context.isReady:null;row.error=text(effect.getCompilationError?.()||null,160);}
    }catch(error){row.inspectError=text(error?.message??error,80);}
    subMeshes.push(row);
  }
  const engine=scene?.getEngine?.(),brdf=scene?.environmentBRDFTexture,effects=[];let effectsNotReady=0;
  try{for(const key in engine?._compiledEffects??{}){const effect=engine._compiledEffects[key];if(!effect||effect.isReady?.())continue;effectsNotReady++;if(effects.length<4)effects.push(effectLabel(effect));}}catch{/* Engine bookkeeping is optional evidence. */}
  return {
    pending:pending.length,subMeshes,
    brdf:brdf?{ready:!!brdf.isReady?.(),internalReady:!!brdf.getInternalTexture?.()?.isReady,rgbd:!!brdf.isRGBD}:null,
    effectsNotReady,effects,parallelCompile:!!engine?.getCaps?.().parallelShaderCompile,
  };
}
