// The old scenery where the new land stands for it (0.4, 2026-12-30; the author: "지금 리뉴얼한 환경, 배경, 풍경 설정 게임에 반영해"). A map that wears the new look no longer fetches nor draws the old trees, bushes, rocks and tufts.
// Their places stay: the records with foot, box and name are what stops a walker, what the lists of the game count and where the new ones stand. One light model of each stays as well, unseen, because the game asks its surface:
// one stands on a rock (jump-surfaces.js), a blade finds bark or stone (scenery-strikes.js), things break (destruction-visual.js), a rock throws the shadow near by. So:
//   rocks   the near model at every distance (all three have the same 700 triangles; 512 or 1024 texels)
//   trees   the middle one, bushes, logs and dead trees the far one
//   tufts   nothing at all: the new meadow stands where they stood
// No finer texture is ever laid over these (highTextures), no farther copy made of them (v04/detail-lod.js looks at `landUnder`). On the plains that is some 8 MB less on the way and as much less on the graphics chip.
// Pure lists, nothing to release. ?look=0, the cave and every other edition get the manifest as it is.
import {lookOn} from './options.js';
export const LIGHT=Object.freeze({'rock-01-mossy-boulder':0,'rock-02-jagged-outcrop':0,'tree-01-round-oak':1,'tree-02-slender-pine':1,'forest-01-sickly-oak':1,'forest-02-dead-tree':2,'forest-03-fallen-log':2,'forest-05-thorn-bramble':2,bush:2});
export const GONE=new Set(['grass-tuft']);
const MAPS=new Set(['great-plains','village','monster-forest']);
/** Whether this map is worn new from the start. */
export const landIsNew=world=>world?.edition==='moonforest-0.4'&&!!world.look&&lookOn()&&MAPS.has(world.mapId);
/** An entry of the manifest with one light model for every distance; everything that measures the thing (height, bounds, category) stays. */
export function lightModel(id,config,touch=false){
 // the plains before the village gate: their net comes by itself (village-plains-vista.js), their paint is the new ground's; the file is named, should the net not come, but not fetched
 if(config?.vistaGround){const bare=level=>({...level,resources:[]});return {...config,lods:config.lods.map(bare),mobileNear:bare(config.mobileNear)};}
 const tier=LIGHT[id];if(tier===undefined||!config?.geometryLod||!(config.lods?.length>2))return config;
 const one=tier===0&&touch&&config.mobileNear?config.mobileNear:config.lods[tier],at=level=>({...one,level});
 return {...config,lods:[at(0),at(1),at(2)],mobileNear:at(0),highTextures:undefined,mobileHighTextures:undefined,landUnder:true};
}
export function lightManifest(world,manifest){
 if(!landIsNew(world))return manifest;const assets={};for(const id in manifest.assets)assets[id]=lightModel(id,manifest.assets[id],!!world.touchDevice);return {...manifest,assets};
}
/** Placements without the things that are gone. */
export const stillPlaced=(world,placements)=>landIsNew(world)?placements.filter(p=>!GONE.has(p.asset)):placements;
/** The same for what the author has placed by hand (placement-document.js: assetId). The document itself keeps them: whoever goes on editing it loses nothing. */
export const drawnByHand=(world,instances)=>landIsNew(world)?instances.filter(row=>!GONE.has(row.assetId)):instances;
