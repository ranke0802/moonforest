// Screen area incorporates both distance and placement scale. Tiny rocks do not
// keep a 5K mesh merely because the camera happens to pass nearby.
import {sceneryDistanceScale as cinematicSceneryScale} from './scenery-distance-state.js';
import mobileExterior from '../public/assets/v03-mobile-village-exterior.json' with {type:'json'};
// Share of the screen a placement's bounding sphere must cover to be drawn at the near tier (above mid)
// or the middle tier (above far). The tiers differ mostly in texture size (trees 2048/1024/512, rocks and
// shrubs 512/256) and only slightly in triangles: a pointer-driven screen keeps the sharper tiers out to
// about 1.7x (near) and 2.4x (middle) the distance for +5% triangles; touch keeps the lighter table.
const COVERAGE_TOUCH=Object.freeze({mid:.22,far:.035}),COVERAGE_DESKTOP=Object.freeze({mid:.12,far:.014});
export function lodCoverageFor(coarsePointer){return coarsePointer?COVERAGE_TOUCH:COVERAGE_DESKTOP;}
export const VILLAGE_LOD_COVERAGE=lodCoverageFor(globalThis.matchMedia?.('(pointer: coarse)')?.matches!==false);

export function projectedCoverage(camera,sphere,world){
  const distance=camera.mode===1?camera.minZ:Math.hypot(sphere.centerWorld.x-camera.globalPosition.x,sphere.centerWorld.y-camera.globalPosition.y,sphere.centerWorld.z-camera.globalPosition.z);
  const radius=sphere.radiusWorld*camera.minZ/Math.max(distance,.001);
  const coverage=Math.PI*radius*radius/camera.screenArea,scale=cinematicSceneryScale(world);
  return scale===1?coverage:coverage*scale*scale;
}
export function villageLodTier(coverage){
  return coverage>VILLAGE_LOD_COVERAGE.mid?0:coverage>VILLAGE_LOD_COVERAGE.far?1:2;
}
export function villageLodSources(config,touch,gameplayV03=false){
  let levels;
  if(!config.geometryLod)levels=config.lods.filter(l=>!touch||l.level>0);
  else{
    // Close-up interior story set (병동): keep the 2048 near texture on touch too (same 5,600 triangles, 4x texel clarity).
    const keepNear2048=gameplayV03&&config.category==='building'&&config.name==='병동'&&config.lods?.[0]?.textureSize===2048;
    levels=[touch&&!keepNear2048?config.mobileNear:config.lods[0],config.lods[1],config.lods[2]];
    // 0.3, every device (2026-12-04, user: nothing above 2048): the 2048 exterior phones already used.
    if(gameplayV03&&config.approvedVillageExterior?.assetId==='village-approach'){
      // Change both model dependencies and prefetch together, only for the reviewed shell.
      levels=levels.map(level=>level.model===mobileExterior.sourceModel?{...level,...mobileExterior.level}:level);
    }
  }
  const near=levels[0];
  if(gameplayV03&&near?.triangles>0){
    return levels.map((tier,idx)=>(idx>0&&tier?.triangles>near.triangles?{...near,level:tier.level}:tier));
  }
  return levels;
}

// Some distant prefabs intentionally use the same content-addressed model at
// every tier. A tier change must not decode/instantiate that exact file again.
// Different model URLs (including texture-only variants) remain separate LODs.
export function hasVillageGeometry(asset,level){
  if(asset.tiers.has(level))return true;
  const model=asset.levels.find(l=>l.level===level)?.model;
  return !!model&&asset.levels.some(l=>l.model===model&&asset.tiers.has(l.level));
}
