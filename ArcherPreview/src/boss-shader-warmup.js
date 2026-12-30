import {createBossPreparation,preparationCovered} from './boss-preparation.js';
import {canInlineHitFlash} from './hit-feedback.js';
import {overlaySubMeshReadiness} from './overlay-readiness.js';
import {cameraRenderPass,withRenderPass,shaderInstanceModes,subMeshMaterial,readMaterialVariant,shaderVariantError} from './render-variant-state.js';
import {createPreparedEffectLease,keepPreparedEffect} from './prepared-effect-lifetime.js';
import {laterProgram,withoutWaiting} from './program-queue.js';

// Common actor contract, independent of species or diagnostics. Keep the old
// export as an alias for callers while player/NPC/cutscenes use the same path.
// keepPrograms: the programs stay after this asset is disposed, for the next one like it (prepared-effect-lifetime.js).
export async function prepareModelShaders(asset,{preparation,frame,now,shadows,timeoutMs=45000,includeInstanceVariants=true,keepPrograms=true,instanceProgramOwner=null,onProgress=null,ahead=preparationCovered()}={}){
 const scene=asset.meshes[0]?.getScene?.(),engine=scene?.getEngine?.(),job=preparation??createBossPreparation({label:'shaders',frame,now,timeoutMs,scene,isCurrent:()=>!scene?.isDisposed&&!asset.meshes.some(mesh=>mesh.isDisposed?.())}),visibilityStates=new Map(),lease=createPreparedEffectLease();let committed=false;
 // What nobody sees before the menu is asked for here like everything else, and not waited for (program-queue.js: a list of the game says which that is; without one everything is waited for).
 const waitReady=async(mesh,read)=>{for(;;){job.check();const result=withoutWaiting(engine,read);job.checkpoint?.('shader:'+(mesh.name??''));if(result.ready){lease.retain(mesh,result.effect);return result.effect;}if(laterProgram(result.effect)){keepPreparedEffect(result.effect);return result.effect;}if(shaderVariantError(result.effect))throw new Error('화면 셰이더를 준비하지 못했습니다. 새로고침해 주세요.');await job.sleep(16);}};
 // ahead (behind a loading cover, boss-preparation.js coverPreparation): every variant is asked for once
 // before any of them is waited for, so the programs compile side by side (the driver compiles in
 // parallel; one at a time, 20 player programs took 41.9 s on a first visit with integrated graphics,
 // 2026-12-04). The waiting pass below is unchanged and finds most of them finished.
 // onProgress(done,total): counted in the same walk; without it and without `ahead` nothing extra runs.
 let total=0,done=0;
 const withVisibility=(mesh,value,fn)=>{if(mesh.visibility===value)return fn();const prev=mesh.visibility;mesh.visibility=value;try{return fn();}finally{if(!mesh.isDisposed?.())mesh.visibility=prev;}};
 const shadowRead=(mesh,sub,instances)=>{const material=subMeshMaterial(mesh,sub);if(!sub||!material)return {ready:true};const ready=shadows.isReady(sub,instances,material.needAlphaBlendingForMesh(mesh));return {ready,effect:sub._getDrawWrapper?.()?.effect};};
 try{
  if(ahead||onProgress)for(const mesh of asset.meshes){
   if(!mesh.getTotalVertices?.()||!mesh.material)continue;
   const visibility=mesh.visibility,scene=mesh.getScene?.(),pass=cameraRenderPass(scene);visibilityStates.set(mesh,visibility);
   const variants=(mesh.metadata?.moonforestEnemyFade||mesh.metadata?.moonforestAlphaWarm)&&!mesh.metadata?.moonforestOutline?(visibility<1?[.5,1]:[.5,visibility]):[visibility];
   for(const value of variants){
    for(const sub of mesh.subMeshes?.length?mesh.subMeshes:[null]){
     const modes=withVisibility(mesh,value,()=>withRenderPass(scene,pass,()=>shaderInstanceModes(mesh,sub,{includeInstanceVariants})));
     for(const instances of modes){
      total++;if(!ahead)continue;
      await job.pause();
      withoutWaiting(engine,()=>withVisibility(mesh,value,()=>{
       readMaterialVariant(mesh,sub,{instances,pass});
       const overlay=(mesh.metadata?.moonforestEnemyFade&&!mesh.metadata?.moonforestOutline&&!canInlineHitFlash(mesh)||mesh.metadata?.moonforestPlayerFlash)&&scene?.getOutlineRenderer;
       if(overlay&&sub)overlaySubMeshReadiness(scene,sub,{instances});
       const map=shadows?.getShadowMap?.();
       if(!mesh.metadata?.moonforestOutline&&map&&scene){const passes=map.renderPassIds?.length?map.renderPassIds:[map.renderPassId??pass];for(const shadowPass of passes)withRenderPass(scene,shadowPass,()=>shadowRead(mesh,sub,instances));}
      }));
      job.checkpoint?.('shader-ahead:'+(mesh.name??''));
     }
    }
   }
  }
  if(total)onProgress?.(0,total);
  for(const mesh of asset.meshes){
   if(!mesh.getTotalVertices?.()||!mesh.material)continue;
   const visibility=mesh.visibility,scene=mesh.getScene?.(),pass=cameraRenderPass(scene);visibilityStates.set(mesh,visibility);
   const variants=(mesh.metadata?.moonforestEnemyFade||mesh.metadata?.moonforestAlphaWarm)&&!mesh.metadata?.moonforestOutline?(visibility<1?[.5,1]:[.5,visibility]):[visibility];
   for(const value of variants){
    for(const sub of mesh.subMeshes?.length?mesh.subMeshes:[null]){
     const modes=withVisibility(mesh,value,()=>withRenderPass(scene,pass,()=>shaderInstanceModes(mesh,sub,{includeInstanceVariants})));
     for(const instances of modes){
      await job.pause();
      const effect=await waitReady(mesh,()=>withVisibility(mesh,value,()=>readMaterialVariant(mesh,sub,{instances,pass})));
      // The forest source survives the disposable warm actor until its map visit ends.
      if(instanceProgramOwner&&instances&&value===1&&!mesh.metadata?.moonforestOutline){
       lease.retain(instanceProgramOwner,effect);
      }
      const overlay=(mesh.metadata?.moonforestEnemyFade&&!mesh.metadata?.moonforestOutline&&!canInlineHitFlash(mesh)||mesh.metadata?.moonforestPlayerFlash)&&scene?.getOutlineRenderer;
      if(overlay&&sub){await job.pause();await waitReady(mesh,()=>withVisibility(mesh,value,()=>overlaySubMeshReadiness(scene,sub,{instances})));}
      const map=shadows?.getShadowMap?.();
      if(!mesh.metadata?.moonforestOutline&&map&&scene){
       const passes=map.renderPassIds?.length?map.renderPassIds:[map.renderPassId??pass];
       for(const shadowPass of passes){await job.pause();await waitReady(mesh,()=>withVisibility(mesh,value,()=>withRenderPass(scene,shadowPass,()=>shadowRead(mesh,sub,instances))));}
      }
      if(total)onProgress?.(++done,total);
     }
    }
   }
  }
  job.check();lease.commit({keep:keepPrograms});committed=true;
 }finally{for(const [mesh,value]of visibilityStates)if(!mesh.isDisposed?.())mesh.visibility=value;if(!committed)lease.rollback();}
}
export const prepareBossShaders=prepareModelShaders;
