import {Color3,Constants,MaterialPluginBase} from '@babylonjs/core';

export const VILLAGE_DISTANCE_TONE=Object.freeze({startRatio:.45,endRatio:.80,minimumStart:18,farFactor:.62});
export function villageDistanceFactor(distance,fogStart=65,fogEnd=80,enabled=true){
  if(!enabled)return 1;
  const p=VILLAGE_DISTANCE_TONE,start=Math.max(p.minimumStart,fogStart*p.startRatio),end=Math.max(start+1,fogEnd*p.endRatio),t=Math.max(0,Math.min(1,(distance-start)/(end-start)));
  return 1-(1-p.farFactor)*t*t*(3-2*t);
}
export function villageDistanceCoverage(distance,fogStart=65,fogEnd=80,enabled=true){
  if(!enabled)return 1;
  const t=Math.max(0,Math.min(1,(distance-fogStart)/Math.max(1,fogEnd-fogStart)));
  return 1-t*t*(3-2*t);
}

// Keep glTF's correct sRGB decoding and Babylon's shadow/instance support.
// Replace the lighting result with painted color and three bright diffuse bands.
export class VillageToonShade extends MaterialPluginBase {
  constructor(material,lighting,{ground=false}={}){super(material,'MoonforestVillageToon',310,{MOONFOREST_VILLAGE_TOON:true,MOONFOREST_VILLAGE_GROUND_SHADE:ground},true,false);this.doNotSerialize=true;this.lighting=lighting;this._ground=ground;this.registerForExtraEvents=true;this._enable(true);}
  getClassName(){return 'MoonforestVillageToonShade';}
  getUniforms(){return {ubo:[{name:'villageSun',size:4,type:'vec4'},{name:'villageFarTone',size:4,type:'vec4'},{name:'villageFarClip',size:2,type:'vec2'},{name:'villageRemasterSun',size:4,type:'vec4'},{name:'villageRemasterShadow',size:4,type:'vec4'},{name:'villageRemasterFog',size:4,type:'vec4'},{name:'villageRockStyle',size:4,type:'vec4'}],fragment:'uniform vec4 villageSun;uniform vec4 villageFarTone;uniform vec2 villageFarClip;uniform vec4 villageRemasterSun;uniform vec4 villageRemasterShadow;uniform vec4 villageRemasterFog;uniform vec4 villageRockStyle;'};}
  bindForSubMesh(buffer){const {direction,shadowsActive}=this.lighting;buffer.updateFloat4('villageSun',direction.x,direction.y,direction.z,shadowsActive?1:0);}
  hardBindForSubMesh(buffer){
    const scene=this._material.getScene(),p=VILLAGE_DISTANCE_TONE,start=Math.max(p.minimumStart,scene.fogStart*p.startRatio),end=Math.max(start+1,scene.fogEnd*p.endRatio),paint=scene.metadata?.cavePaintLighting,rm=scene.metadata?.v03Remaster;
    // Retained/frozen LOD materials bind the CURRENT region, never the map in
    // which they were first loaded. CavePaint/FoW own all cave attenuation.
    buffer.updateFloat4('villageFarTone',start,end,p.farFactor,paint&&!paint.disposed?0:1);
    buffer.updateFloat2('villageFarClip',scene.fogStart,Math.max(scene.fogStart+1,scene.fogEnd));
    if(rm?.active){
      const sun=this._ground?rm.groundTint:rm.sunTint,sh=this._ground?rm.groundShadowTint:rm.shadowTint;
      buffer.updateFloat4('villageRemasterSun',sun[0],sun[1],sun[2],rm.satBoost??1);
      buffer.updateFloat4('villageRemasterShadow',sh[0],sh[1],sh[2],rm.topLift??0);
      const fc=scene.fogColor;
      const fr=fc?Math.max(0,fc.r)**2.2:.28,fg=fc?Math.max(0,fc.g)**2.2:.48,fb=fc?Math.max(0,fc.b)**2.2:.68;
      buffer.updateFloat4('villageRemasterFog',fr,fg,fb,0.34);
      const isForest=rm.mapId==='monster-forest';
      const rockCool=isForest?Math.min(1,0.72+(rm.caveApproach??0)*0.28):0;
      const isOutdoorRock=!this._ground&&this._material.metadata?.outdoorRockTone===true?1:0;
      buffer.updateFloat4('villageRockStyle',isOutdoorRock,rockCool,this._ground?1:0,rm.rainIntensity??0);
    }else{
      buffer.updateFloat4('villageRemasterSun',1,1,1,0);
      buffer.updateFloat4('villageRemasterShadow',.76,.76,.76,0);
      buffer.updateFloat4('villageRemasterFog',0,0,0,0);
      buffer.updateFloat4('villageRockStyle',0,0,0,0);
    }
  }
  getCustomCode(type){
    if(type!=='fragment')return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS:`
        float villageDistanceBayer2(vec2 p){return 2.0*mod(p.x+p.y,2.0)+mod(p.y,2.0);}`,
      CUSTOM_FRAGMENT_MAIN_BEGIN:`
        // The old sky fog hid the CPU cell-cull edge. Retain that coverage,
        // without washing painted colours pale or adding a transparent pass.
        // The same fixed Bayer rule as tree-view coverage and ink composes
        // as min(coverage), never a second multiplicative transparency.
        float villageCamDist=0.0;
        if(villageFarTone.w>0.5){
          villageCamDist=length(vPositionW-vEyePosition.xyz);
          float villageFarCoverage=1.0-smoothstep(villageFarClip.x,villageFarClip.y,villageCamDist);
          if(villageFarCoverage<0.999){
            vec2 villageFarPixel=mod(floor(gl_FragCoord.xy),4.0);
            float villageFarThreshold=(4.0*villageDistanceBayer2(mod(villageFarPixel,2.0))+villageDistanceBayer2(floor(villageFarPixel/2.0))+0.5)/16.0;
            if(villageFarCoverage<villageFarThreshold)discard;
          }
        }`,
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:`
      float villageFacing = dot(normalize(normalW), villageSun.xyz);
      float villageBand = 0.78 + 0.14 * smoothstep(-0.10, -0.02, villageFacing)
                               + 0.12 * smoothstep(0.48, 0.56, villageFacing);
      float villageShadow = 1.0;
      #ifndef UNLIT
      if (villageSun.w > 0.5 && numLights > 0.0) {
        villageShadow = clamp(1.0 - numLights * (1.0 - aggShadow), 0.0, 1.0);
      }
      #endif
      if (villageRemasterSun.w > 0.01) {
        float rmBand = 0.71 + 0.19 * smoothstep(-0.10, -0.02, villageFacing)
                            + 0.14 * smoothstep(0.48, 0.56, villageFacing);
        vec3 rmAlbedo = surfaceAlbedo;
        float rmLuma = dot(rmAlbedo, vec3(0.299, 0.587, 0.114));
        float rmSat = villageRockStyle.x > 0.5 ? 0.56 : villageRemasterSun.w;
        rmAlbedo = max(vec3(0.0), mix(vec3(rmLuma), rmAlbedo, rmSat));
        float rmUp = clamp(normalW.y * 0.5 + 0.5, 0.0, 1.0) * villageRemasterShadow.w;
        if (villageRockStyle.x > 0.5) {
          // 0.3 outdoor rock unification: preserve authored stone luminance relief and genuine green moss
          // patches while remapping salmon/purple rock albedo onto the neutral weathered granite palette
          // shared identically with terrain cliffs (warmer gray-taupe on plains/village, cool slate in forest).
          float mossKeep = clamp((surfaceAlbedo.g - surfaceAlbedo.r) * 4.5, 0.0, 1.0);
          vec3 graniteBase = mix(vec3(0.45, 0.44, 0.40), vec3(0.30, 0.35, 0.42), villageRockStyle.y);
          vec3 gradedStone = mix(graniteBase * (0.44 + 1.38 * rmLuma), rmAlbedo * vec3(0.76, 0.84, 0.72), mossKeep * 0.85);
          rmAlbedo = mix(gradedStone, rmAlbedo * vec3(0.74, 0.78, 0.74), 0.18) * (1.0 - villageRockStyle.w * 0.14);
          float rockMoss = smoothstep(0.60, 0.94, normalW.y) * 0.22;
          vec3 mossCol = mix(vec3(0.15, 0.23, 0.10), vec3(0.08, 0.15, 0.16), villageRockStyle.y);
          rmAlbedo = mix(rmAlbedo, mossCol, rockMoss);
          rmUp *= 0.35;
        }
        float formShade = smoothstep(-0.22, 0.35, villageFacing);
        float coolMix = min(villageShadow, mix(0.48, 1.0, formShade));
        vec3 rmShadowCol = mix(villageRemasterShadow.rgb, vec3(1.0), coolMix);
        finalDiffuse = rmAlbedo * (rmBand + rmUp) * villageRemasterSun.rgb * rmShadowCol;
      } else {
        finalDiffuse = surfaceAlbedo * villageBand * mix(0.76, 1.0, villageShadow);
      }
      if (villageFarTone.w > 0.5) {
        float villageFarBlend = smoothstep(villageFarTone.x, villageFarTone.y, villageCamDist);
        if (villageRemasterSun.w > 0.01) {
          finalDiffuse = mix(finalDiffuse, villageRemasterFog.rgb, villageFarBlend * villageRemasterFog.w);
        } else {
          finalDiffuse *= mix(1.0, villageFarTone.z, villageFarBlend);
        }
      }
      finalAmbient = vec3(0.0);
      finalEmissive = vec3(0.0);
    `};
  }
}

// StandardMaterial clamps its bright ambient + key light before texturing.
// Apply the shadow visibility afterward so the painted floor retains shadows
// even when that lighting sum saturates; fog and exposure still run normally.
export class VillageGroundShade extends VillageToonShade {
  constructor(material,lighting){super(material,lighting,{ground:true});}
  getClassName(){return 'MoonforestVillageGroundShade';}
  getCustomCode(type){
    if(type!=='fragment')return null;
    return {CUSTOM_FRAGMENT_BEFORE_FOG:`
      float villageGroundShadow = 1.0;
      if (villageSun.w > 0.5 && numLights > 0.0) {
        villageGroundShadow = clamp(1.0 - numLights * (1.0 - aggShadow), 0.0, 1.0);
      }
      if (villageRemasterSun.w > 0.01) {
        float cliffW = 0.0;
        #ifdef NORMAL
        if (villageRockStyle.z > 0.5) {
          // 0.3 outdoor terrain cliffs: triplanar rock detail (zero vertical UV stretch) + sharp
          // terraced strata & fracture crevices matching our unified 3D granite/slate rock tone.
          cliffW = 1.0 - smoothstep(0.40, 0.82, abs(normalW.y));
          if (cliffW > 0.001) {
            float cTex = 0.5;
            #ifdef MOONFOREST_GROUND_DETAIL
            vec2 cSide = abs(normalW.xz);
            cSide /= max(cSide.x + cSide.y, 1e-4);
            vec2 cTriA = texture2D(villageSurfaceSampler, vPositionW.xy * 0.22).rg * cSide.y
                       + texture2D(villageSurfaceSampler, vPositionW.zy * 0.22).rg * cSide.x;
            vec2 cTriB = texture2D(villageSurfaceSampler, vPositionW.xy * 0.56 + vec2(0.31, 0.17)).rg * cSide.y
                       + texture2D(villageSurfaceSampler, vPositionW.zy * 0.56 + vec2(0.19, 0.43)).rg * cSide.x;
            cTex = clamp(0.5 + (cTriA.g * 0.62 + cTriB.r * 0.38 - 0.5) * 2.1, 0.0, 1.0);
            #else
            cTex = clamp(0.5 + 0.25 * sin(vPositionW.y * 1.15 + vPositionW.x * 0.28) + 0.25 * cos(vPositionW.x * 0.55 - vPositionW.z * 0.48), 0.0, 1.0);
            #endif
            float cLedgeWave = fract(vPositionW.y * 0.52 + (cTex - 0.5) * 0.90 + sin(vPositionW.x * 0.22 + vPositionW.z * 0.19) * 0.32);
            float cLedge = smoothstep(0.08, 0.28, cLedgeWave) * (1.0 - smoothstep(0.84, 0.98, cLedgeWave) * 0.35);
            float cCrackA = abs(sin(vPositionW.x * 0.65 - vPositionW.z * 0.60 + cTex * 2.8));
            float cCrackB = abs(sin(vPositionW.y * 1.10 + vPositionW.z * 0.30 + cTex * 2.2));
            float cCrack = smoothstep(0.08, 0.46, min(cCrackA, cCrackB * 1.15));
            vec3 cBase = mix(
              mix(vec3(0.41, 0.40, 0.36), vec3(0.54, 0.52, 0.47), cTex),
              mix(vec3(0.28, 0.32, 0.38), vec3(0.40, 0.44, 0.50), cTex),
              villageRockStyle.y
            );
            float cFacing = dot(normalize(normalW), villageSun.xyz);
            float cBand = 0.74 + 0.17 * smoothstep(-0.12, 0.04, cFacing) + 0.11 * smoothstep(0.42, 0.62, cFacing);
            vec3 cRock = cBase * mix(0.72, 1.14, cLedge) * mix(0.58, 1.05, cCrack) * cBand * (1.0 - villageRockStyle.w * 0.12);
            color.rgb = mix(color.rgb, cRock, cliffW * 0.90);
          }
        }
        #endif
        // Soften cast shadows slightly on steep cliffs so embedded 3D rock buttresses don't stamp harsh black cutout stripes behind them.
        float rmShVal = mix(villageGroundShadow, 0.48 + 0.52 * villageGroundShadow, cliffW * 0.68);
        vec3 rmGroundShadow = mix(villageRemasterShadow.rgb, vec3(1.0), rmShVal);
        color.rgb *= villageRemasterSun.rgb * rmGroundShadow;
        float rmGroundLuma = dot(color.rgb, vec3(0.299, 0.587, 0.114));
        float rmGroundSat = mix(0.92, villageRemasterSun.w, rmShVal);
        color.rgb = max(vec3(0.0), mix(vec3(rmGroundLuma), color.rgb, rmGroundSat));
      } else {
        color.rgb *= mix(0.60, 1.0, villageGroundShadow);
      }
    `};
  }
}

export function applyVillageToon(meshes,lighting){
  for(const mesh of meshes){
    const material=mesh.material;
    if(!mesh.getTotalVertices?.()||material?.getClassName()!=='PBRMaterial'||material.metadata?.villageToon)continue;
    material.unfreeze();
    // Pale sky fog ran AFTER toon shading and washed distant trees white.
    // Scenery now keeps its authored hue and uses the continuous linear-space
    // distance tone above. Characters and the outdoor floor keep their fog.
    material.fogEnabled=false;
    // Lighting stays enabled solely to obtain the shadow visibility term. PBR
    // highlights, reflection, metallic/roughness and normal maps are disabled.
    material.unlit=false;material.disableLighting=false;
    material.bumpTexture=null;material.metallicTexture=null;material.ambientTexture=null;
    material.reflectionTexture=null;material.refractionTexture=null;material.emissiveTexture=null;
    material.emissiveColor=Color3.Black();material.reflectivityColor=Color3.Black();
    material.metallic=0;material.roughness=1;material.metallicF0Factor=0;
    material.environmentIntensity=0;material.specularIntensity=0;
    material.directIntensity=1;material.maxSimultaneousLights=3;
    // Mark visible base pixels in the existing pass. Hull ink may only draw
    // outside them, so open meshes and leaf clumps cannot turn solid black.
    Object.assign(material.stencil,{enabled:true,func:Constants.ALWAYS,backFunc:Constants.ALWAYS,funcRef:4,funcMask:4,mask:4,opStencilDepthPass:Constants.REPLACE,backOpStencilDepthPass:Constants.REPLACE});
    material.metadata={...material.metadata,villageToon:true};
    new VillageToonShade(material,lighting);
  }
}
