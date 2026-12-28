import {MaterialPluginBase,Texture} from '@babylonjs/core';
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
// Mildly prefer the next finer mip at normal play distance, never disable mips
// or force 8K sampling in the distance. No extra draw or texture sample is added
// on 0.2; 0.3 adds a 0-FBO 4-tap adaptive CAS pass on character pixels only.
export const playerDetailBias=distance=>-.45*smooth(2.5,5,distance)*(1-smooth(28,45,distance))||0;
// 0.4: the sharpened picture asked for a finer mip still (x1.55, -.70) at every distance past 5 m. Up close that keeps the
// painted strokes; farther away several strokes share a pixel and a mip that fine makes them sparkle as she moves
// (sampled from the 2K body picture, 1080 lines: 34 % more change between frames than without a bias at 8 m, 28 % at
// 11 m). Between these camera distances it goes down to the share that is left, so the strokes melt together instead.
// From 9 m on, no longer from 6 (user 2026-12-29: she lost her sharpness as the camera went back): play is at 8.5 m.
export const FAR_STROKES=Object.freeze({from:9,to:14,keep:.45});
export const playerSharpBias=distance=>playerDetailBias(distance)*1.55*(1-(1-FAR_STROKES.keep)*smooth(FAR_STROKES.from,FAR_STROKES.to,distance));
export const CHARACTER_CAS_GLSL=`
vec3 mfCharacterCas(sampler2D s, vec2 uv, vec3 c, float bias, float amount) {
  #if __VERSION__ >= 300 || defined(GL_OES_standard_derivatives)
  if (amount <= 0.001) return c;
  vec2 dx = clamp(dFdx(uv), vec2(-0.0075), vec2(0.0075)) * 0.75;
  vec2 dy = clamp(dFdy(uv), vec2(-0.0075), vec2(0.0075)) * 0.75;
  float step2 = dot(dx, dx) + dot(dy, dy);
  if (step2 < 1e-11) return c;
  float seamGuard = 1.0 - smoothstep(0.00025, 0.0012, step2);
  if (seamGuard <= 0.001) return c;
  vec3 n = texture2D(s, uv - dy, bias).rgb;
  vec3 u = texture2D(s, uv + dy, bias).rgb;
  vec3 l = texture2D(s, uv - dx, bias).rgb;
  vec3 r = texture2D(s, uv + dx, bias).rgb;
  vec3 mn = min(c, min(min(n, u), min(l, r)));
  vec3 mx = max(c, max(max(n, u), max(l, r)));
  vec3 amp = sqrt(clamp(min(mn, 1.0 - mx) / max(mx, vec3(0.0001)), 0.0, 1.0));
  vec3 w = -amp * (amount * seamGuard);
  vec3 outRgb = (c + (n + u + l + r) * w) / max(vec3(0.0001), 1.0 + 4.0 * w);
  return clamp(outRgb, mn * 0.92, min(vec3(1.0), mx * 1.08));
  #else
  return c;
  #endif
}`;
export class PlayerDetail extends MaterialPluginBase{
  get _useCas(){return false;}
  constructor(material,camera,defines={MOONFOREST_PLAYER_DETAIL:true}){
    super(material,'MoonforestPlayerDetail',320,defines,true,true);
    this.doNotSerialize=true;this.camera=camera;
  }
  getClassName(){return 'MoonforestPlayerDetail';}
  getUniforms(){return {ubo:[{name:'playerDetailBias',size:1,type:'float'}],fragment:'uniform float playerDetailBias;'};}
  bindForSubMesh(buffer){
    const distance=this.camera?.radius??17;
    buffer.updateFloat('playerDetailBias',this._useCas?playerSharpBias(distance):playerDetailBias(distance));
  }
  getCustomCode(type){
    if(type!=='fragment')return null;
    if(!this._useCas)return {
      // Babylon appends a newline to injected code. Replace the complete sample
      // statement: splitting off a lone semicolon lets its processor discard it.
      '!vec4 albedoTexture=TEXRD\\(albedoSampler,([^)]*)\\);':'vec4 albedoTexture=texture2D(albedoSampler,$1,playerDetailBias);',
      '!vec3 emissiveColorTex=TEXRD\\(emissiveSampler,([^)]*)\\)\\.rgb;':'vec3 emissiveColorTex=texture2D(emissiveSampler,$1,playerDetailBias).rgb;',
    };
    return {
      CUSTOM_FRAGMENT_DEFINITIONS:CHARACTER_CAS_GLSL,
      '!vec4 albedoTexture=TEXRD\\(albedoSampler,([^)]*)\\);':'vec4 albedoTexture=texture2D(albedoSampler,$1,playerDetailBias);albedoTexture.rgb=mfCharacterCas(albedoSampler,$1,albedoTexture.rgb,playerDetailBias,0.165);',
      '!vec3 emissiveColorTex=TEXRD\\(emissiveSampler,([^)]*)\\)\\.rgb;':'vec3 emissiveColorTex=texture2D(emissiveSampler,$1,playerDetailBias).rgb;emissiveColorTex=mfCharacterCas(emissiveSampler,$1,emissiveColorTex,playerDetailBias,0.155);',
    };
  }
}
// Prototype getter runs inside MaterialPluginBase super() so Babylon registers CUSTOM_FRAGMENT_DEFINITIONS.
export class PlayerDetailCas extends PlayerDetail{
  get _useCas(){return true;}
  constructor(material,camera){super(material,camera,{MOONFOREST_PLAYER_DETAIL:true,MOONFOREST_PLAYER_CAS:true});}
}
export function applyPlayerDetail(container,camera,{v03Sharpen=false}={}){
  if(!container?.meshes||!camera)return;
  for(const material of new Set(container.meshes.map(m=>m.material))){
    if(material?.getClassName()!=='PBRMaterial'||material.metadata?.playerDetail)continue;
    const textures=[material.albedoTexture,material.emissiveTexture].filter(Boolean);if(!textures.length)continue;
    material.unfreeze();
    for(const texture of textures){texture.updateSamplingMode(Texture.TRILINEAR_SAMPLINGMODE);texture.anisotropicFilteringLevel=Math.min(8,camera.getScene().getEngine().getCaps().maxAnisotropy??8);}
    if(v03Sharpen)new PlayerDetailCas(material,camera);else new PlayerDetail(material,camera);
    material.metadata={...material.metadata,playerDetail:true,playerDetailCas:!!v03Sharpen};
  }
}
