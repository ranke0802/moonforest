// Mobile & low-FPS PC shadow-pass LOD selection (0.3).
// Renders soft PCF scenery shadows from an already-prepared lower-poly LOD
// (detail-mid preferred, else lightest packed LOD with fewer vertices) without
// touching the main camera's LOD0 meshes, textures, outlines or _villageLod cache.
import {shadowFadeAttribute} from './village-shadow-fade.js';

export const SHADOW_LOD_CAMERA=Object.freeze({isShadowLodCamera:true});

function isSafeShadowLod(cand,source){
  return !!cand&&cand!==source&&!cand.isDisposed?.()&&
    (cand.getTotalVertices?.()??0)>0&&(cand.subMeshes?.length??0)>0&&
    cand.instancedBuffers?.[shadowFadeAttribute]!==undefined&&
    cand._instanceDataStorage?.useMonoDataStorageRenderPass===false;
}

export function selectShadowLodMesh(source){
  const levels=source?._internalMeshDataInfo?._LODLevels;
  if(!levels?.length)return source;
  const baseVerts=source.getTotalVertices?.()??Infinity;
  let detailMid=null,bestPacked=null,bestPackedVerts=baseVerts;
  for(let i=0;i<levels.length;i++){
    const cand=levels[i]?.mesh;
    if(!isSafeShadowLod(cand,source))continue;
    if(cand.metadata?.detailLod==='mid'){detailMid=cand;break;}
    if(cand.metadata?.detailLod)continue;
    const verts=cand.getTotalVertices();
    if(verts<bestPackedVerts){bestPacked=cand;bestPackedVerts=verts;}
  }
  return detailMid??bestPacked??source;
}

export function selectShadowLod(mesh){
  if(!mesh?.isAnInstance||!mesh.sourceMesh){
    // A story body with a lighter copy of itself for this pass (v03/cast-lighter.js).
    // Several parts of a figure on the same bones may be one body here (v03/one-shade.js): one of them brings it, the others are not drawn (null).
    const worn=mesh?.metadata,one=worn?.oneShade;if(one!==undefined){const body=one.standFor(mesh);if(body!==undefined)return body;}
    const standIn=worn?.shadowStandIn;return standIn&&!standIn.isDisposed()?standIn:mesh;
  }
  const source=mesh.sourceMesh,chosen=selectShadowLodMesh(source);
  mesh._currentLOD=chosen;
  if(chosen!==source){
    // Once a map for all its instances (_preActivate leaves the number of the picture as its mark).
    if(chosen._internalMeshDataInfo?._preActivateId===source.getScene?.()?.getRenderId())return chosen;
    chosen._preActivate?.();
    chosen._updateSubMeshesBoundingInfo?.(source.worldMatrixFromCache);
  }
  return chosen;
}
