import {Texture,Color3,MaterialPluginBase} from '@babylonjs/core';
import {VillageGroundShade} from './village-toon.js';
import {fastOn} from './fast-switch.js';
import {readMapManifest} from './map-manifests.js';
import {MapLoadLifetime,mapLoadAbortError,mapLoadSnapshot,checkMapLoadSnapshot} from './map-load-lifetime.js';
import {releaseMapTexture} from './map-texture-lifetime.js';
import {repairCachedResource} from './resource-repair.js';
import {landIsNew} from './v03/look/sky-old.js';
import {CAVE_NEW} from './v03/cave-new/switch.js';
import {paintCaveFloor} from './v03/cave-new/view.js';

// Hex tiling of the detail (2026-11-30, user asked whether the ground's repeat can be broken; shown
// before/after first): each detail read becomes three reads at random offsets on a hex grid, blended
// by distance, so the 5.5 m and 3.2 m repeats of the 256 px detail stop lining up. No texture memory,
// no draw call; four more texture reads per ground pixel. WebGL2 only (textureGrad keeps the mip
// level across cell edges); WebGL1 keeps the two plain reads. Off until approved: ?antitile=1.
export const GROUND_HEX_TILING=(()=>{try{return new URLSearchParams(globalThis.location?.search??'').get('antitile')==='1';}catch{return false;}})();
const FLOOR_GLINT_CUT=fastOn('glint'),black=color=>!!color&&color.r===0&&color.g===0&&color.b===0;
const HEX_FUNCTIONS=`
#if defined(MOONFOREST_GROUND_HEX) && defined(WEBGL2)
vec2 mfHexHash(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
vec2 mfHexDetail(vec2 uv){
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  vec2 skewed=vec2(uv.x-0.57735027*uv.y,1.15470054*uv.y)*1.7320508;
  vec2 base=floor(skewed);vec3 f=vec3(fract(skewed),0.0);f.z=1.0-f.x-f.y;
  vec3 w;vec2 v1,v2,v3;
  if(f.z>0.0){w=vec3(f.z,f.y,f.x);v1=base;v2=base+vec2(0.0,1.0);v3=base+vec2(1.0,0.0);}
  else{w=vec3(-f.z,1.0-f.y,1.0-f.x);v1=base+vec2(1.0,1.0);v2=base+vec2(1.0,0.0);v3=base+vec2(0.0,1.0);}
  w=w*w*w;w/=dot(w,vec3(1.0));
  return textureGrad(villageSurfaceSampler,uv+mfHexHash(v1),dx,dy).rg*w.x
    +textureGrad(villageSurfaceSampler,uv+mfHexHash(v2),dx,dy).rg*w.y
    +textureGrad(villageSurfaceSampler,uv+mfHexHash(v3),dx,dy).rg*w.z;
}
#define MF_DETAIL(uv) mfHexDetail(uv)
#else
#define MF_DETAIL(uv) texture2D(villageSurfaceSampler,uv).rg
#endif
`;
// One small packed texture, two differently rotated scales, zero new draw calls.
// Macro colors and the road mask are unique across the entire terrain.
export class VillageGroundDetail extends MaterialPluginBase {
  constructor(material,texture,{hex=GROUND_HEX_TILING}={}){super(material,'MoonforestGroundDetail',305,{MOONFOREST_GROUND_DETAIL:true,MOONFOREST_GROUND_HEX:false},true,true);this.doNotSerialize=true;this.texture=texture;this.hex=hex===true;}
  // The floor has no glint (specularColor black), but its program worked out one for every light and multiplied it by that black.
  // (RTX 4060, 2026-12-30: 18 % of the floor's cost per pixel. Off: ?fast-glint=0.)
  prepareDefines(defines){defines.MOONFOREST_GROUND_HEX=this.hex;if(FLOOR_GLINT_CUT&&defines.SPECULARTERM&&black(this._material.specularColor))defines.SPECULARTERM=false;}
  getClassName(){return 'MoonforestVillageGroundDetail';}
  getSamplers(samplers){samplers.push('villageSurfaceSampler');}
  getActiveTextures(textures){textures.push(this.texture);}
  hasTexture(texture){return texture===this.texture;}
  isReadyForSubMesh(){return this.texture?.isReady()??false;}
  bindForSubMesh(buffer){buffer.setTexture('villageSurfaceSampler',this.texture);}
  getCustomCode(type){
    if(type!=='fragment')return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS:'uniform sampler2D villageSurfaceSampler;'+HEX_FUNCTIONS,
      CUSTOM_FRAGMENT_BEFORE_FOG:`
        vec2 villageDetailA = MF_DETAIL(vPositionW.xz * 0.18);
        vec2 villageDetailB = MF_DETAIL(mat2(0.8,0.6,-0.6,0.8) * vPositionW.xz * 0.311 + vec2(0.271,0.639));
        vec2 villageDetail = villageDetailA * 0.68 + villageDetailB * 0.32;
        float villageSoilMask = clamp((baseColor.a * 255.0 - 64.0) / 191.0, 0.0, 1.0);
        float villageSurface = mix(villageDetail.r, villageDetail.g, villageSoilMask);
        float villageDetailFade = 1.0 - smoothstep(30.0,65.0,length(vEyePosition.xyz-vPositionW));
        color.rgb *= 1.0 + (villageSurface - 0.5) * 0.95 * villageDetailFade;
      `,
    };
  }
}

function groundTextureError(role,url,message,cause){
  const loaderMessage=String(message??'').slice(0,240),loaderCause=String(cause?.message??cause??'').slice(0,400);
  const moduleFailed=/failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module/i.test(`${loaderMessage} ${loaderCause}`);
  return Object.assign(new Error('마을 바닥 텍스처를 불러오지 못했습니다.',{cause}),{code:moduleFailed?'APP_MODULE_LOAD_FAILED':'GROUND_TEXTURE_LOAD',textureRole:role,resourceUrl:url,loaderMessage,loaderCause});
}

// 0.4: the new look of the land (v03/look) paints the ground itself. Its old picture (0.7 to 1.3 MB on the way, 6 MB on the graphics chip) is not fetched any more: the floor keeps one plain colour for
// the moment until then, behind the picture of the arrival. Should the new ground not come about, its part asks for this one after all (world.oldGround, once, for as long as the map stands).
export const PLAIN_GROUND=Object.freeze([.40,.48,.29]);
function plainGround(world){
  world.releaseGround?.();const material=world.floorMaterial;material.unfreeze();material.diffuseColor=new Color3(...PLAIN_GROUND);material.specularColor=Color3.Black();
  world.groundProfile={colorSize:0,detailSize:0,gpuBytes:0,extraDrawCalls:0};
  const ask=()=>{if(world.oldGround===ask)world.oldGround=null;return applyVillageGround(world,{old:true});},release=()=>{if(world.oldGround===ask)world.oldGround=null;if(world.releaseGround===release)world.releaseGround=null;};
  world.oldGround=ask;world.releaseGround=release;world.v03Remaster?.onGroundReady?.();
}
export async function applyVillageGround(world,{old=false,signal,lifetime,timeoutMs,timers,repairResource=repairCachedResource,createTexture=(scene,callbacks)=>new Texture(null,scene,{noMipmap:false,invertY:true,samplingMode:Texture.TRILINEAR_SAMPLINGMODE,...callbacks})}={}){
  if(CAVE_NEW&&world.cave){paintCaveFloor(world);return;}
  if(!old&&landIsNew(world)){plainGround(world);return;}
  const ownLifetime=!lifetime;lifetime??=new MapLoadLifetime({signal,timeoutMs,timers,stage:'ground'});const snapshot=mapLoadSnapshot(world),scene=snapshot.scene,material=snapshot.floorMaterial,textures=new Set(),disposedTextures=new WeakSet();let released=false,installed=false;
  const disposeTexture=texture=>{if(disposedTextures.has(texture))return;disposedTextures.add(texture);releaseMapTexture(texture,scene);};
  const release=()=>{if(released)return;released=true;if(!installed)lifetime.abort(mapLoadAbortError());for(const texture of textures)disposeTexture(texture);textures.clear();scene.onDisposeObservable.remove(observer);if(world.releaseGround===release)world.releaseGround=null;};
  world.releaseGround?.();const observer=scene.onDisposeObservable.addOnce(release);world.releaseGround=release;
  const abort=()=>release();lifetime.signal.addEventListener('abort',abort,{once:true});
  const check=()=>{checkMapLoadSnapshot(world,snapshot,lifetime);if(released)throw mapLoadAbortError();};
  try{
  check();const url=new URL(`${import.meta.env?.BASE_URL??'/'}assets/${snapshot.groundManifest??'village-ground'}.json`,location.href);
  const config=await lifetime.run(()=>readMapManifest(url,{timeoutMs,timers,signal:lifetime.signal}));check();
  if(config.span!==world.terrain.size||config.color.width!==2048||config.detail.width!==256||config.soilMaskAlphaRange?.join(',')!=='64,255')throw new Error('마을 바닥 재질 규격이 다릅니다.');
  const loadOnce=(role,resource)=>lifetime.run(()=>new Promise((resolve,reject)=>{
    let texture,settled=false;
    const resourceUrl=new URL(resource.url,url).href;
    const finish=error=>{if(settled)return;settled=true;lifetime.signal.removeEventListener('abort',cancel);if(error){if(texture){textures.delete(texture);disposeTexture(texture);}reject(error);}else resolve(texture);};
    const cancel=()=>finish(lifetime.signal.reason??mapLoadAbortError());lifetime.signal.addEventListener('abort',cancel,{once:true});
    try{
    texture=createTexture(scene,{onLoad:()=>queueMicrotask(()=>{try{check();finish();}catch(error){finish(error);}}),onError:(message,cause)=>queueMicrotask(()=>finish(groundTextureError(role,resourceUrl,message,cause)))});textures.add(texture);
    // KTX2 blocks cannot be flipped during GPU upload. The old bitmap loader
    // inverted Y for this world map; preserve those UVs explicitly.
    if(resource.codec){texture.vScale=-1;texture.vOffset=1;}
    texture.hasAlpha=false;texture.anisotropicFilteringLevel=4;
    check();texture.updateURL(resourceUrl);check();
    }catch(error){finish(error);}
  }));
  const load=async(role,resource)=>{
    try{return await loadOnce(role,resource);}catch(error){
      check();if(error.code!=='GROUND_TEXTURE_LOAD')throw error;
      let repair;
      try{repair=await lifetime.run(()=>repairResource(error.resourceUrl,{signal:lifetime.signal,expectedSize:resource.bytes,check}));check();}
      catch(repairError){check();error.repairStatus='failed';error.repairError=String(repairError?.message??repairError).slice(0,400);throw error;}
      error.repairStatus=repair.status;
      if(!repair.repaired)throw error;
      try{return await loadOnce(role,resource);}catch(retryError){retryError.repairStatus=repair.status;throw retryError;}
    }
  };
  // Color alpha stores the soil mask; it never enables transparency/blending.
  const color=await load('color',config.color);check();const detail=await load('detail',config.detail);check();
  color.wrapU=color.wrapV=Texture.CLAMP_ADDRESSMODE;
  detail.wrapU=detail.wrapV=Texture.WRAP_ADDRESSMODE;detail.gammaSpace=false;
  material.unfreeze();if(material.diffuseTexture?.getInternalTexture?.())material.diffuseTexture.dispose();
  material.diffuseTexture=color;material.diffuseColor=Color3.White();material.specularColor=Color3.Black();
  const existingDetail=material.pluginManager?.getPlugin('MoonforestGroundDetail');
  if(existingDetail)existingDetail.texture=detail;else new VillageGroundDetail(material,detail);
  const existingShade=material.pluginManager?.getPlugin('MoonforestVillageToon');
  if(existingShade)existingShade.lighting=world.lighting;else new VillageGroundShade(material,world.lighting);
  world.groundProfile={colorSize:2048,detailSize:256,gpuBytes:config.gpuBytesWithMips,extraDrawCalls:0};
  world.v03Remaster?.onGroundReady?.();
  installed=true;
  }catch(error){lifetime.abort(error);release();error.stage??='ground';throw error;}finally{lifetime.signal.removeEventListener('abort',abort);if(ownLifetime)lifetime.close();}
}
