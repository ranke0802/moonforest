const housesAndChapel=new Set(['house-01-cottage','house-02-tall-home','house-03-workshop','house-04-forest-hut','chapel']);
export const usesBuildingTextureSetting=id=>housesAndChapel.has(id);
const standardProfiles=new WeakMap();

// Mobile starts near with the 1K base. Reuse the opaque ETC1S color map already
// shipped in the desktop near model without loading that model a second time.
function standardBuildingProfile(config){
  if(!config)return null;
  if(!standardProfiles.has(config)){
    const near=config.lods?.find(level=>level.level===0);
    const textures=near?.resources?.filter(path=>path.endsWith('.ktx2'))??[];
    const profile=near?.textureSize===2048&&textures.length===1&&config.highTextures?.shading==='toon-color'
      ?{shading:'toon-color',textures:{albedo:{url:textures[0],width:2048,height:2048,codec:'etc1s',alpha:false}},resources:textures}:null;
    standardProfiles.set(config,profile);
  }
  return standardProfiles.get(config);
}

// This changes color residency only; geometry LOD/coverage policies are shared.
export function protectedSceneryTexture(id,config){
  return config?.category==='building'||id==='village-approach'||id==='chapel'||String(id).startsWith('house');
}
// maxSize (0.3: 2048 on every device, user 2026-12-04 — the 4096 files cost 21 MB each on the graphics card and
// their upload stalls a slow one): nothing wider is promoted. A building then follows its standard setting,
// a desktop near model that already carries the size keeps it, and what is left takes the derived file
// phones use. Without a file of that size the scenery stays on its near texture (null: no promotion).
export function sceneryHighTextureProfile(id,config,touchDevice,buildingQuality,sourceId=id,maxSize=Infinity){
  const capped=maxSize<4096;
  if((buildingQuality==='standard'||capped)&&usesBuildingTextureSetting(sourceId)){
    // Desktop already draws the 2K near material and needs no promotion.
    return touchDevice?standardBuildingProfile(config):null;
  }
  const original=config?.highTextures,mobile=config?.mobileHighTextures;
  const allowed=capped?(original?.textures?.albedo?.width<=maxSize?original:null):original;
  if((!touchDevice&&!capped)||protectedSceneryTexture(id,config)||!mobile)return allowed;
  const albedo=mobile.textures?.albedo,source=original?.textures?.albedo;
  // Invalid/unsupported derived metadata fails open to the reviewed original.
  if(mobile.shading!=='toon-color'||original?.shading!=='toon-color'||
     ![512,1024,2048].includes(albedo?.width)||albedo.height!==albedo.width||
     !source||albedo.width>source.width||!['etc1s','uastc'].includes(albedo.codec)||!albedo.url||
     mobile.resources?.length!==1||mobile.resources[0]!==albedo.url||Object.keys(mobile.textures).length!==1)return allowed;
  if(capped&&albedo.width>maxSize)return allowed;
  if(capped&&!touchDevice&&(config.lods?.find(level=>level.level===0)?.textureSize??0)>=albedo.width)return null;
  return mobile;
}
