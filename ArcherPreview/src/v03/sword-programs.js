// The sword's own GPU programs, all of them, behind the loading picture (0.4). S23 record 2026-12-24: three stops of 190 to 290 ms in the
// village, each one the sword, its sheath and its belt being compiled anew: with the shadows (drawn again when the frame guard
// brings them back) and without them, alone or as one of several. The preparation of the map (adaptive-shadow-warmup.js) takes what is
// in the picture, and the sword of whoever is not there yet was not. The sheath and its belt are unlit: they need no light at all
// (warrior-scabbard.js), which leaves them one program.
import {createBossPreparation} from '../boss-preparation.js';
import {keepPreparedEffect} from '../prepared-effect-lifetime.js';
import {readMaterialVariant,shaderVariantError} from '../render-variant-state.js';

/** meshes: what is drawn of the sword. Every program is asked for once and then waited for; resolves with how many are kept. */
export async function prepareSwordPrograms(meshes,{current=()=>true,job:given,read=readMaterialVariant,keep=keepPreparedEffect}={}){
 const drawn=[];for(const mesh of meshes)if(mesh?.getTotalVertices?.()>0&&mesh.material&&!mesh.isDisposed?.())for(const sub of mesh.subMeshes??[])drawn.push({mesh,sub});
 if(!drawn.length)return 0;
 const scene=drawn[0].mesh.getScene(),engine=scene.getEngine(),live=()=>current()&&!scene.isDisposed;
 const job=given??createBossPreparation({label:'sword',scene,isCurrent:live,timeoutMs:8000}),pass=engine.createRenderPassId('moonforest-sword');
 const pending=[],kept=new Set();
 for(const row of drawn)for(const shadows of row.mesh.receiveShadows&&!row.mesh.material.disableLighting?[true,false]:[true])for(const instances of [false,true])pending.push({...row,shadows,instances});
 try{
  while(pending.length){
   for(let i=pending.length-1;i>=0;i--){
    await job.pause();if(!live())return kept.size;
    const {mesh,sub,shadows,instances}=pending[i];if(mesh.isDisposed?.()){pending.splice(i,1);continue;}
    // Only this synchronous reading sees the changed value, on a pass nothing is drawn in (as in adaptive-shadow-warmup.js).
    const was=scene._shadowsEnabled;let found;try{scene._shadowsEnabled=shadows;found=read(mesh,sub,{instances,pass});}finally{scene._shadowsEnabled=was;}
    job.checkpoint?.('sword');
    if(found.ready||shaderVariantError(found.effect)){if(found.ready&&found.effect&&keep(found.effect))kept.add(found.effect);pending.splice(i,1);}
   }
   if(pending.length)await job.nextFrame();
  }
  return kept.size;
 }finally{for(const {sub} of drawn)sub._removeDrawWrapper?.(pass);engine.releaseRenderPassId(pass);}
}
