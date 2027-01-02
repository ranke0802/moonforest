import { EffectRenderer, EffectWrapper, ShadowGenerator, Vector3 } from '@babylonjs/core';
import {selectShadowLodMesh} from './shadow-lod.js';
import {installDepthOnly} from './shadow-depth-only.js';
import {fastSwitch} from './fast-switch.js';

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
  const canBlit=typeof engine?._gl?.blitFramebuffer==='function';
  if(device?.ios===true&&forced!=='1'&&!(canBlit&&iosShadowBlit))return false;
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

// Who stands in the still map, and who of the still ones waits in the moving one (2026-12-30).
//
// A tree she walks up to has a shadow that grows; when it has come to its full strength the tree changes over from the moving map to the still one, and all still
// shadows were drawn anew for that one: together with what the cherry trees asked for, in a third of all pictures while she runs. Now a newcomer stays where he
// is, in the moving map, until the still one has to be drawn anyway (the light's box moves every three metres, somebody has gone), until there are more than
// `most` of them, or until nothing more has come for `wait` pictures. The two maps lie one over the other and only the nearest depth counts: which of them
// somebody is drawn into makes no difference to the picture. Off: ?fast-still=0 (or ?fast=0).
let patient=fastSwitch('still',value=>{patient=value;});
let shadowSplitCache=fastSwitch('shadowsplit',value=>{shadowSplitCache=value;});
let iosShadowBlit=fastSwitch('iosshadowblit',value=>{iosShadowBlit=value;});
export const stillCastersWait=()=>patient;
export function setStillCastersWait(value){patient=!!value;}
export function setStaticShadowSplit(value){shadowSplitCache=!!value;}
export const iosShadowBlitOn=()=>iosShadowBlit;
export function setIosShadowBlit(value){iosShadowBlit=!!value;}
export class StillCasters{
 constructor({wait=40,most=12,split=false}={}){this.wait=wait;this.most=most;this.split=split;this.drawn=[];this.waiting=[];this.count=0;this.since=-1;}
 /** wanted: the still casters of this picture in the order of the map's list; due: the map is to be drawn anew anyway. True: draw it now, with `drawn` in it. Together
  *  `drawn` and `waiting` are always the wanted ones. */
 sort(wanted,due,frame){
  const {drawn,waiting}=this;let met=0,n=0;
  for(let i=0;i<wanted.length;i++){const mesh=wanted[i];if(met<drawn.length&&drawn[met]===mesh)met++;else waiting[n++]=mesh;}
  if(n!==this.count){this.count=n;this.since=frame;}
  const waitLimit=this.split&&shadowSplitCache?Math.max(this.wait,90):this.wait;
  const mostLimit=this.split&&shadowSplitCache?Math.max(this.most,16):this.most;
  // Somebody of those drawn has gone (or stands at another place of the list): anew.
  if(!due&&met===drawn.length&&(n===0||patient&&n<=mostLimit&&frame-this.since<waitLimit)){waiting.length=n;return false;}
  for(let i=0;i<wanted.length;i++)drawn[i]=wanted[i];drawn.length=wanted.length;waiting.length=0;this.count=0;this.since=frame;return true;
 }
 forget(){const had=this.drawn.length>0;this.drawn.length=this.waiting.length=this.count=0;return had;}
}

// The still map is laid under the moving one by two triangles over the whole of it. The helper of the engine looks every part of them up anew and turns their one place for vertex data on and
// off again outside of any vertex array; here they have an array of their own, and the picture is bound when another one lies there. Off: ?fast-shadowcopy=0 (or ?fast=0).
let shortCopy=fastSwitch('shadowcopy',value=>{shortCopy=value;});
export function setShortShadowCopy(value){shortCopy=!!value;}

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
  const gl=engine._gl;
  const forceBlit=new URLSearchParams(globalThis.location?.search??'').get('shadowblit')==='1';
  const mainDepth=mainMap.depthStencilTexture;
  const useBlit=!!gl&&typeof gl.blitFramebuffer==='function'&&(ios&&iosShadowBlit||forceBlit)&&!!mainDepth;
  // When hardware depth blit is enabled (iOS WebGL2 -> Metal MTLBlitCommandEncoder, zero gl_FragDepth TBDR stall),
  // match mainMap's exact depth-stencil internal format so gl.blitFramebuffer(DEPTH_BUFFER_BIT) is spec-identical.
  if(useBlit){
    map.createDepthStencilTexture(0,false,mainDepth._generateStencilBuffer!==false,1,mainDepth.format,'MoonForestStaticShadowDepth');
  }else{
    // Plain (non-comparison) depth so it can be read back by the copy pass.
    map.createDepthStencilTexture(0,false,false,1,14,'MoonForestStaticShadowDepth');
  }
  if(lighting.gameplayV03===true)installDepthOnly(cache);
  map.renderList=mainMap.renderList;
  const casters=new StillCasters({split:true}),state={active:true,dirty:true,renders:0,copies:0,blits:0,blitMode:useBlit,statics:casters.drawn,waiting:casters.waiting,position:new Vector3(NaN,0,0),direction:new Vector3(NaN,0,0),missing:false,levels:0};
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

  const renderer=useBlit?null:new EffectRenderer(engine);
  const copy=useBlit?null:new EffectWrapper({engine,name:'moonforest-static-shadow-copy',fragmentShader:COPY_DEPTH,samplerNames:['staticDepth'],uniformNames:[]});
  copy?.onApplyObservable.add(()=>copy.effect.setDepthStencilTexture('staticDepth',map));

  const forget=()=>{if(casters.forget())state.dirty=true;};
  const before=scene.onBeforeRenderTargetsRenderObservable.add(()=>{
    // Off (or no lists): drop the remembered casters too; they may belong to a
    // map that is gone. The next draw redoes the cache anyway.
    if(!state.active||!scene.shadowsEnabled||!lighting.shadowsActive||!light.isEnabled()){forget();return;}
    const lists=lighting.shadowCasterLists?.();if(!lists){forget();return;}
    const dirMoved=shadowSplitCache
      ?(!Number.isFinite(state.direction.x)||Vector3.DistanceSquared(light.direction,state.direction)>1e-6)
      :!light.direction.equals(state.direction);
    if(!light.position.equals(state.position)||dirMoved){state.dirty=true;state.position.copyFrom(light.position);state.direction.copyFrom(light.direction);}
    if(!casters.sort(lists.statics,state.dirty,scene.getFrameId()))return;
    state.missing=false;
    map.render(false);state.renders++;releaseCachedRenderLists(map);
    state.dirty=state.missing;
  });
  // The live map's own clear (depth = 1) runs first; then the cached depth
  // replaces it wholesale. Color writes are already off for PCF.
  let triangles=null,blitVerified=false,blitFailed=false;
  const clear=mainMap.onClearObservable.add(()=>{
    if(!state.active||!map.depthStencilTexture)return;
    if(useBlit&&!blitFailed){
      const srcFb=map.renderTarget?._framebuffer,dstFb=mainMap.renderTarget?._framebuffer;
      if(!srcFb||!dstFb||srcFb===dstFb)return;
      const hadScissor=gl.isEnabled(gl.SCISSOR_TEST);
      if(hadScissor)gl.disable(gl.SCISSOR_TEST);
      const depthMask=gl.getParameter(gl.DEPTH_WRITEMASK);
      if(!depthMask)gl.depthMask(true);
      if(!blitVerified)while(gl.getError()!==gl.NO_ERROR){}
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,srcFb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,dstFb);
      gl.blitFramebuffer(0,0,size,size,0,0,size,size,gl.DEPTH_BUFFER_BIT,gl.NEAREST);
      const err=blitVerified?0:gl.getError();
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,engine._currentFramebuffer??dstFb);
      if(!depthMask)gl.depthMask(false);
      if(hadScissor)gl.enable(gl.SCISSOR_TEST);
      if(err!==0){
        blitFailed=true;state.active=false;state.blitMode=false;forget();
        console.warn('[MoonForest] static shadow depth blit failed, disabling static shadow cache:',err);
        return;
      }
      blitVerified=true;state.blits++;state.copies++;return;
    }
    if(!copy?.effect?.isReady())return;
    const depth=engine.depthCullingState,depthFunction=depth.depthFunc,depthWrite=depth.depthMask;
    if(shortCopy&&copy.effect===copy.drawWrapper.effect){
      const {effect}=copy,stencil=engine.stencilState,tested=depth.depthTest,stencilled=stencil.stencilTest;
      triangles??=engine.recordVertexArrayObject(renderer._vertexBuffers,renderer._indexBuffer,effect);
      engine.setState(true);depth.depthTest=true;stencil.stencilTest=false;engine.enableEffect(copy.drawWrapper);engine.bindVertexArrayObject(triangles,renderer._indexBuffer);
      effect.setFloat2('scale',1,1);effect.setDepthStencilTexture('staticDepth',map);depth.depthFunc=ALWAYS;depth.depthMask=true;engine.drawElementsType(0,0,6);
      depth.depthFunc=depthFunction??515;depth.depthMask=depthWrite;depth.depthTest=tested;stencil.stencilTest=stencilled;state.copies++;return;
    }
    renderer.saveStates();renderer.setViewport();renderer.applyEffectWrapper(copy,true);
    depth.depthFunc=ALWAYS;depth.depthMask=true;
    renderer.draw();
    depth.depthFunc=depthFunction??515;depth.depthMask=depthWrite;
    renderer.restoreStates();state.copies++;
  });
  const restoreCache=engine.onContextRestoredObservable?.add(()=>{state.dirty=true;triangles=null;blitVerified=false;});
  state.invalidate=()=>{state.dirty=true;};
  // Map replaced (SceneLighting.releaseRenderLists): forget the last casters; the next draw redoes the cache.
  state.releaseLists=()=>{forget();releaseCachedRenderLists(map);};
  state.dispose=()=>{
    scene.onBeforeRenderTargetsRenderObservable.remove(before);mainMap.onClearObservable.remove(clear);
    if(restoreCache)engine.onContextRestoredObservable?.remove(restoreCache);
    if(triangles){engine.releaseVertexArrayObject(triangles);triangles=null;}
    copy?.dispose();renderer?.dispose();cache.dispose();state.active=false;
  };
  scene.onDisposeObservable.addOnce(()=>state.dispose());
  return state;
}
