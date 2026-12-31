// The sword's own GPU programs, all of them, behind the loading picture (0.4). S23 record 2026-12-24: three stops of 190 to 290 ms in the
// village, each one the sword, its sheath and its belt being compiled anew: with the shadows (drawn again when the frame guard
// brings them back) and without them, alone or as one of several. The preparation of the map (adaptive-shadow-warmup.js) takes what is
// in the picture, and the sword of whoever is not there yet was not. The sheath and its belt are unlit: they need no light at all
// (warrior-scabbard.js), which leaves them one program.
import {createBossPreparation,preparationCovered} from '../boss-preparation.js';
import {keepPreparedEffect} from '../prepared-effect-lifetime.js';
import {laterProgram,withoutWaiting} from '../program-queue.js';
import {readMaterialVariant,shaderInstanceModes,shaderVariantError} from '../render-variant-state.js';

/** meshes: what is drawn of the sword. Every program is asked for once and then waited for; resolves with how many are kept. */
export async function prepareSwordPrograms(meshes,{current=()=>true,job:given,read=readMaterialVariant,keep=keepPreparedEffect,currentShadowOnly=false,ahead=preparationCovered()}={}){
 const drawn=[];for(const mesh of meshes)if(mesh?.getTotalVertices?.()>0&&mesh.material&&!mesh.isDisposed?.())for(const sub of mesh.subMeshes??[])drawn.push({mesh,sub});
 if(!drawn.length)return 0;
 const scene=drawn[0].mesh.getScene(),engine=scene.getEngine(),live=()=>current()&&!scene.isDisposed;
 const job=given??createBossPreparation({label:'sword',scene,isCurrent:live,timeoutMs:8000}),pass=engine.createRenderPassId('moonforest-sword');
 const pending=[],kept=new Set();
 const activeShadow=scene._shadowsEnabled!==false;
 for(const row of drawn){
  const shadowModes=row.mesh.receiveShadows&&!row.mesh.material.disableLighting?(currentShadowOnly?[activeShadow]:[true,false]):[true];
  const instanceModes=shaderInstanceModes(row.mesh,row.sub,{includeInstanceVariants:false});
  for(const shadows of shadowModes)for(const instances of instanceModes)pending.push({...row,shadows,instances});
 }
 const probe=(mesh,sub,shadows,instances)=>{
  const was=scene._shadowsEnabled;
  try{scene._shadowsEnabled=shadows;return withoutWaiting(engine,()=>read(mesh,sub,{instances,pass}));}
  finally{scene._shadowsEnabled=was;}
 };
 try{
  if(ahead){
   for(let i=pending.length-1;i>=0;i--){
    await job.pause();if(!live())return kept.size;
    const {mesh,sub,shadows,instances}=pending[i];if(mesh.isDisposed?.()){pending.splice(i,1);continue;}
    const found=probe(mesh,sub,shadows,instances);
    job.checkpoint?.('sword-ahead');
    if(found.ready||laterProgram(found.effect)||shaderVariantError(found.effect)){if(found.effect&&keep(found.effect))kept.add(found.effect);pending.splice(i,1);}
   }
  }
  while(pending.length){
   for(let i=pending.length-1;i>=0;i--){
    await job.pause();if(!live())return kept.size;
    const {mesh,sub,shadows,instances}=pending[i];if(mesh.isDisposed?.()){pending.splice(i,1);continue;}
    // Only this synchronous reading sees the changed value, on a pass nothing is drawn in (as in adaptive-shadow-warmup.js).
    const found=probe(mesh,sub,shadows,instances);
    job.checkpoint?.('sword');
    if(found.ready||laterProgram(found.effect)||shaderVariantError(found.effect)){if(found.effect&&keep(found.effect))kept.add(found.effect);pending.splice(i,1);}
   }
   if(pending.length)await job.nextFrame();
  }
  return kept.size;
 }finally{for(const {sub} of drawn)sub._removeDrawWrapper?.(pass);engine.releaseRenderPassId(pass);}
}
