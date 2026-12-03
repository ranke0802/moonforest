// A remembered answer for ShadowGenerator.isReady (Babylon 9.31).
//
// For every caster on every shadow pass Babylon rebuilds the caster's define list (eight strings glued in
// _prepareShadowDefines, more in isReady), an attribute list, an EffectFallbacks and the joined string, then
// compares that string with the one the sub-mesh already holds and finds the effect it already has.
// Measured (PC, deployed 6eae5b3d, great plains standing still, 2026-12-03): 77 calls a frame, about 900 B
// each; the whole frame allocated 355 KB with Babylon's check and 292 KB with this one.
//
// The answer is reused only while everything the defines are built from is what it was at the last full
// check: the sub-mesh's material, its need for an alpha texture and that texture, the mesh's skeleton, bone
// influencer count, morph targets and baked animation, hardware or thin instancing, the generator's filter,
// normal bias, soft transparency and custom shader, the render pass, and the effect the sub-mesh's draw
// wrapper holds for that pass (still ready). Anything else Babylon reads (clip planes, a light swapped for
// another kind) is covered by the full check every REVALIDATE frames. A wrong reuse draws one caster with the
// program it had a moment ago for at most that long; it cannot bind a program the sub-mesh never had.
//
// Not used: materials with a shadowDepthWrapper (their own readiness), blurred filters (they also make
// post-processes ready there). Off: ?shadowready=0. Lifetime: the entries hang off the sub-meshes (WeakMap)
// and go with them; remove() puts the generator's own method back.
export const SHADOW_READY_REVALIDATE=30;
// ShadowGenerator.FILTER_BLUREXPONENTIALSHADOWMAP / FILTER_BLURCLOSEEXPONENTIALSHADOWMAP
const ShadowGenerator_BLUR_ESM=3,ShadowGenerator_BLUR_CLOSE_ESM=5;

export function shadowReadyCacheAllowed(){
 try{return new URLSearchParams(globalThis.location?.search??'').get('shadowready')!=='0';}catch{return true;}
}

export function installShadowReadyCache(generator,{scene=generator?._scene,revalidate=SHADOW_READY_REVALIDATE}={}){
 if(!generator||!scene||typeof generator.isReady!=='function')return null;
 if(generator.moonforestShadowReady)return generator.moonforestShadowReady;
 const owned=Object.prototype.hasOwnProperty.call(generator,'isReady'),full=generator.isReady;
 const entries=new WeakMap(),stats={reused:0,checked:0};
 let epoch=0;
 const engine=scene.getEngine();
 // The generator's own settings are read once a frame (a number property read makes a small object in code
 // the engine has not optimised yet); a change makes every remembered answer stale.
 let settingsFrame=-1,filter,normalBias,soft,custom,opacityMode;
 function settings(self,frame){
  settingsFrame=frame;
  const bias=!!self.normalBias;
  if(self.filter===filter&&bias===normalBias&&self.enableSoftTransparentShadow===soft&&self.customShaderOptions===custom&&self.useOpacityTextureForTransparentShadow===opacityMode)return;
  filter=self.filter;normalBias=bias;soft=self.enableSoftTransparentShadow;custom=self.customShaderOptions;opacityMode=self.useOpacityTextureForTransparentShadow;epoch++;
 }
 function fast(self,entry,subMesh,useInstances,isTransparent,frame){
  if(entry.epoch!==epoch||entry.instances!==useInstances||entry.transparent!==isTransparent||entry.pass!==engine.currentRenderPassId)return false;
  if(frame-entry.frame>=revalidate)return false;
  const material=subMesh.getMaterial();
  if(material!==entry.material||material.shadowDepthWrapper)return false;
  const mesh=subMesh.getMesh();
  if(mesh.skeleton!==entry.skeleton||mesh.numBoneInfluencers!==entry.influencers||mesh.computeBonesUsingShaders!==entry.gpuBones||mesh.morphTargetManager!==entry.morph||(mesh.bakedVertexAnimationManager?.isEnabled===true)!==entry.baked)return false;
  if(useInstances&&subMesh.getRenderingMesh().hasThinInstances!==entry.thin)return false;
  if((material.needAlphaTestingForMesh(mesh)||material.needAlphaBlendingForMesh(mesh))!==entry.alpha)return false;
  const opacity=entry.opacity;
  if(entry.alpha){
   if((self.useOpacityTextureForTransparentShadow?material.opacityTexture:material.getAlphaTestTexture())!==opacity)return false;
   if(opacity&&(!opacity.isReady()||(material.alphaCutOff??null)!==entry.cutOff))return false;
  }
  const wrapper=subMesh._getDrawWrapper(undefined,false);
  if(!wrapper||wrapper.effect!==entry.effect||wrapper.defines!==entry.defines||!entry.effect.isReady())return false;
  // What the full check leaves behind for the draw that follows it.
  self._opacityTexture=opacity;
  return true;
 }
 function remember(self,subMesh,useInstances,isTransparent){
  const material=subMesh.getMaterial(),wrapper=subMesh._getDrawWrapper(undefined,false);
  if(!material||material.shadowDepthWrapper||!wrapper?.effect)return;
  let entry=entries.get(subMesh);if(!entry){entry={};entries.set(subMesh,entry);}
  const mesh=subMesh.getMesh();
  entry.epoch=epoch;entry.instances=useInstances;entry.transparent=isTransparent;entry.pass=engine.currentRenderPassId;entry.frame=scene.getFrameId();
  entry.material=material;entry.skeleton=mesh.skeleton;entry.influencers=mesh.numBoneInfluencers;entry.gpuBones=mesh.computeBonesUsingShaders;entry.morph=mesh.morphTargetManager;
  entry.baked=mesh.bakedVertexAnimationManager?.isEnabled===true;entry.thin=useInstances?subMesh.getRenderingMesh().hasThinInstances:false;
  entry.alpha=material.needAlphaTestingForMesh(mesh)||material.needAlphaBlendingForMesh(mesh);entry.opacity=self._opacityTexture;entry.cutOff=material.alphaCutOff??null;
  entry.effect=wrapper.effect;entry.defines=wrapper.defines;
 }
 generator.isReady=function(subMesh,useInstances,isTransparent){
  useInstances=!!useInstances;isTransparent=!!isTransparent;
  const frame=scene.getFrameId();
  if(frame!==settingsFrame)settings(this,frame);
  if(filter!==ShadowGenerator_BLUR_ESM&&filter!==ShadowGenerator_BLUR_CLOSE_ESM&&!this.useKernelBlur){
   const entry=entries.get(subMesh);
   if(entry&&fast(this,entry,subMesh,useInstances,isTransparent,frame)){stats.reused++;return true;}
  }
  stats.checked++;
  const ready=full.call(this,subMesh,useInstances,isTransparent);
  if(ready)remember(this,subMesh,useInstances,isTransparent);else entries.delete(subMesh);
  return ready;
 };
 const control={
  stats,
  // Every remembered answer is checked in full at its next use.
  invalidate(){epoch++;},
  remove(){if(generator.moonforestShadowReady!==control)return;if(owned)generator.isReady=full;else delete generator.isReady;delete generator.moonforestShadowReady;},
 };
 generator.moonforestShadowReady=control;
 return control;
}
