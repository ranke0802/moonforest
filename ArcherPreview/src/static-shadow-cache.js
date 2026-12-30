import { EffectRenderer, EffectWrapper, ShadowGenerator, Vector3 } from '@babylonjs/core';
import {selectShadowLodMesh} from './shadow-lod.js';
import {installDepthOnly} from './shadow-depth-only.js';

// Static shadow cache (2026-11-18).
// Trees, rocks and buildings were redrawn into the shadow map every frame and
// made up ~3/4 of the shadow pass on the plains. They now go into a second
// depth map that is redrawn only when something it depends on changes (light
// focus/direction, the caster set, a fade step, an effect still compiling).
// Each frame the live map starts as a copy of that depth (one full-screen
// draw) and only actors are drawn on top, so the result is the same map as
// before: same light matrix, bias, filter and resolution.
export const staticShadowCasters=new WeakSet();
export function markStaticShadowCaster(mesh){if(mesh)staticShadowCasters.add(mesh);}

const COPY_DEPTH=`precision highp float;
varying vec2 vUV;
uniform sampler2D staticDepth;
void main(void){gl_FragDepth=texture2D(staticDepth,vUV).r;gl_FragColor=vec4(1.0);}`;
const ALWAYS=519;
// Off by default since 2026-11-19: shadows flickered on every step while
// walking (PC and phone). The cause was a VAO the cache shared with the live
// pass (0001/0003, fixed by isolateCachedVertexArrays). Since 2026-11-29 the
// cache is on by default for 0.3 on touch devices (0004); elsewhere it stays
// opt-in. ?shadowcache=1 / ?shadowcache=0 force it either way; the GPU
// requirements below apply in every case.
export const STATIC_SHADOW_CACHE_OPT_IN=true;
export const staticShadowCacheDefault=({touch=false,v03=false,lowShadow=false}={})=>v03===true&&(touch===true||lowShadow===true);

export function staticShadowCacheAllowed(engine,device={}){
  const forced=new URLSearchParams(globalThis.location?.search??'').get('shadowcache');
  if(forced==='0')return false;
  if(device?.ios===true&&forced!=='1')return false;
  if(STATIC_SHADOW_CACHE_OPT_IN&&forced!=='1'&&!staticShadowCacheDefault(device))return false;
  return !engine.isWebGPU&&engine.webGLVersion>=2&&!!engine._features?.supportDepthStencilTexture;
}

// Village scenery keeps instance buffers per render pass
// (useMonoDataStorageRenderPass=false, village-instancing.js) but Babylon 9.31
// keeps one VAO cache per mesh, keyed only by the effect. The cache and the
// live map draw with the same shadow effect, so whichever pass recorded the VAO
// first made the other pass draw with its instance buffers: a tree drawn
// through a LOD level in both passes put the live pass's instances into the
// cached depth and lost its own (0001: oak 537 missing on the first step,
// 2026-11-29). The cached pass now records and binds VAOs of its own. A VAO
// cache replaced in the meantime (Babylon invalidates on buffer or geometry
// changes) drops ours too. Released when the mesh is disposed.
// Lifetime: the WeakMap entry and the GL objects live as long as the mesh.
export function isolateCachedVertexArrays(generator){
  const engine=generator.getLight().getScene().getEngine(),own=new WeakMap(),entries=new Set();
  const release=vaos=>{for(const key in vaos)engine.releaseVertexArrayObject(vaos[key]);};
  const restoreObserver=engine.onContextRestoredObservable?.add(()=>{
    // Old GL VAO handles are invalid after WebGL context loss; drop them without calling glDeleteVertexArrays.
    for(const entry of entries)entry.vaos={};
  });
  generator.getLight().getScene().onDisposeObservable.addOnce(()=>{
    if(restoreObserver)engine.onContextRestoredObservable?.remove(restoreObserver);
    entries.clear();
  });
  const swapIn=mesh=>{
    const storage=mesh?._userInstancedBuffersStorage;
    if(!storage||storage.vertexArrayObjects===undefined||mesh._instanceDataStorage?.useMonoDataStorageRenderPass!==false)return null;
    let entry=own.get(storage);
    if(!entry){
      entry={storage,vaos:{},live:storage.vertexArrayObjects};own.set(storage,entry);entries.add(entry);
      mesh.onDisposeObservable.addOnce(()=>{entries.delete(entry);release(entry.vaos);entry.vaos={};});
    }else if(entry.live!==storage.vertexArrayObjects){release(entry.vaos);entry.vaos={};}
    entry.live=storage.vertexArrayObjects;storage.vertexArrayObjects=entry.vaos;
    return entry;
  };
  const swapOut=entry=>{
    // Babylon replaced the dictionary while drawing (new cache-pass buffers).
    if(entry.storage.vertexArrayObjects!==entry.vaos)entry.vaos=entry.storage.vertexArrayObjects;
    entry.storage.vertexArrayObjects=entry.live;
  };
  const render=generator._renderSubMeshForShadowMap;
  generator._renderSubMeshForShadowMap=function(subMesh,isTransparent){
    const entry=swapIn(subMesh.getRenderingMesh());
    try{return render.call(this,subMesh,isTransparent);}finally{if(entry)swapOut(entry);}
  };
  return generator;
}

// After a cached draw the renderer's lists are not needed until the next one
// (rare: focus moves, list changes). Babylon only resets their lengths, so the
// arrays kept the meshes drawn last, across map changes too (0005: a disposed
// village bush stayed in _activeMeshes.data[25] after village -> plains ->
// village -> plains). Truncating after each cached draw costs nothing per frame.
const RENDER_GROUP_LISTS=Object.freeze(['_opaqueSubMeshes','_transparentSubMeshes','_alphaTestSubMeshes','_depthOnlySubMeshes','_particleSystems','_spriteManagers','_edgesRenderers']);
const truncateList=list=>{if(list?.data){list.length=0;list.data.length=0;}};
export function releaseCachedRenderLists(target){
  const renderer=target?._objectRenderer;if(!renderer)return;
  truncateList(renderer._activeMeshes);truncateList(renderer._activeBoundingBoxes);
  for(const group of renderer._renderingManager?._renderingGroups??[])if(group)for(const key of RENDER_GROUP_LISTS)truncateList(group[key]);
}

export function installStaticShadowCache(lighting,{decorate}={}){
  const scene=lighting.scene,engine=scene.getEngine(),main=lighting.shadows,mainMap=main.getShadowMap();
  const nav=globalThis.navigator,ios=!!nav&&(/iPad|iPhone|iPod/.test(nav.userAgent??'')||(nav.platform==='MacIntel'&&nav.maxTouchPoints>1));
  if(!staticShadowCacheAllowed(engine,{touch:lighting.touchDevice===true,v03:lighting.gameplayV03===true,lowShadow:lighting.lowShadow===true,ios})||main.filter!==ShadowGenerator.FILTER_PCF)return null;
  const light=lighting.key,size=mainMap.getSize().width,key={};
  // A camera key keeps the light's own (null) slot pointing at the live map;
  // dropping the entry afterwards keeps Babylon from rendering it by itself.
  const cache=new ShadowGenerator(size,light,undefined,key);
  light._shadowGenerators?.delete(key);cache._camera=null;
  cache.usePercentageCloserFiltering=true;cache.filteringQuality=main.filteringQuality;
  cache.bias=main.bias;cache.normalBias=main.normalBias;cache.depthScale=main.depthScale;
  decorate?.(cache);
  isolateCachedVertexArrays(cache);
  const map=cache.getShadowMap();
  // Plain (non-comparison) depth so it can be read back by the copy pass.
  map.createDepthStencilTexture(0,false,false,1,14,'MoonForestStaticShadowDepth');
  if(lighting.gameplayV03===true)installDepthOnly(cache);
  map.renderList=mainMap.renderList;
  const state={active:true,dirty:true,renders:0,copies:0,statics:[],last:[],position:new Vector3(NaN,0,0),direction:new Vector3(NaN,0,0),missing:false,levels:0};
  map.getCustomRenderList=()=>state.statics;
  const isReady=cache.isReady.bind(cache);
  cache.isReady=(...args)=>{const ready=isReady(...args);if(!ready)state.missing=true;return ready;};
  // A caster joins the cached set only once the cache generator can draw it.
  // Until then it stays in the live map. Otherwise a newly streamed tree's
  // shadow vanished for as long as its cache shader compiled (phones: a
  // visible on/off flicker while walking, 2026-11-19), then reappeared.
  const readySet=new WeakSet();
  let shadowLodActive=false;
  state.setShadowLodCamera=cam=>{
    shadowLodActive=!!cam;
    if(map?._objectRenderer)map._objectRenderer.cameraForLOD=cam;
    state.dirty=true;state.levels++;
  };
  state.readyFor=mesh=>{
    const source=mesh.sourceMesh??mesh;
    const renderMesh=shadowLodActive&&mesh.isAnInstance&&mesh.sourceMesh?selectShadowLodMesh(source):source;
    if(readySet.has(renderMesh))return true;
    const instances=!!mesh.sourceMesh||!!renderMesh.hasInstances||!!renderMesh.hasThinInstances,subMeshes=renderMesh.subMeshes??[];
    if(!subMeshes.length)return false;
    for(const subMesh of subMeshes)if(!isReady(subMesh,instances,false))return false;
    readySet.add(renderMesh);return true;
  };

  const renderer=new EffectRenderer(engine);
  const copy=new EffectWrapper({engine,name:'moonforest-static-shadow-copy',fragmentShader:COPY_DEPTH,samplerNames:['staticDepth'],uniformNames:[]});
  copy.onApplyObservable.add(()=>copy.effect.setDepthStencilTexture('staticDepth',map));

  const forget=()=>{if(state.last.length){state.last=[];state.statics=state.last;state.dirty=true;}};
  const sameList=(a,b)=>{if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;};
  const before=scene.onBeforeRenderTargetsRenderObservable.add(()=>{
    // Off (or no lists): drop the remembered casters too; they may belong to a
    // map that is gone. The next draw redoes the cache anyway.
    if(!state.active||!scene.shadowsEnabled||!lighting.shadowsActive||!light.isEnabled()){forget();return;}
    const lists=lighting.shadowCasterLists?.();if(!lists){forget();return;}
    state.statics=lists.statics;
    if(!sameList(state.statics,state.last)){state.dirty=true;state.last=state.statics.slice();}
    if(!light.position.equals(state.position)||!light.direction.equals(state.direction)){state.dirty=true;state.position.copyFrom(light.position);state.direction.copyFrom(light.direction);}
    if(!state.dirty)return;
    state.missing=false;
    map.render(false);state.renders++;releaseCachedRenderLists(map);
    state.dirty=state.missing;
  });
  // The live map's own clear (depth = 1) runs first; then the cached depth
  // replaces it wholesale. Color writes are already off for PCF.
  const clear=mainMap.onClearObservable.add(()=>{
    if(!state.active||!copy.effect?.isReady()||!map.depthStencilTexture)return;
    const depth=engine.depthCullingState,depthFunction=depth.depthFunc,depthWrite=depth.depthMask;
    renderer.saveStates();renderer.setViewport();renderer.applyEffectWrapper(copy,true);
    depth.depthFunc=ALWAYS;depth.depthMask=true;
    renderer.draw();
    depth.depthFunc=depthFunction??515;depth.depthMask=depthWrite;
    renderer.restoreStates();state.copies++;
  });
  const restoreCache=engine.onContextRestoredObservable?.add(()=>{state.dirty=true;});
  state.invalidate=()=>{state.dirty=true;};
  // Map replaced (SceneLighting.releaseRenderLists): forget the last casters; the next draw redoes the cache.
  state.releaseLists=()=>{forget();releaseCachedRenderLists(map);};
  state.dispose=()=>{
    scene.onBeforeRenderTargetsRenderObservable.remove(before);mainMap.onClearObservable.remove(clear);
    if(restoreCache)engine.onContextRestoredObservable?.remove(restoreCache);
    copy.dispose();renderer.dispose();cache.dispose();state.active=false;
  };
  scene.onDisposeObservable.addOnce(()=>state.dispose());
  return state;
}
