import {Color3,Constants,MaterialPluginBase} from '@babylonjs/core';
import {LOOK_LIGHT_GLSL,LOOK_SAMPLERS,LOOK_UNIFORMS} from './v03/look/sky-glsl.js';
import {lookPossible} from './v03/look/options.js';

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
  constructor(material,lighting,{ground=false}={}){super(material,'MoonforestVillageToon',310,{MOONFOREST_VILLAGE_TOON:true,MOONFOREST_VILLAGE_GROUND_SHADE:ground,MOONFOREST_LOOK_LIGHT:!ground&&lookPossible(material.getScene().getEngine())},true,false);
    // The new look of the land (v03/look, 0.4): houses, fences and tools stand in the same light, shade and air as ground and trees. Part of the program from the start, so that a switch never builds one.
    this._look=!ground&&lookPossible(material.getScene().getEngine());this.doNotSerialize=true;this.lighting=lighting;this._ground=ground;this.registerForExtraEvents=true;this._enable(true);}
  getClassName(){return 'MoonforestVillageToonShade';}
  getSamplers(samplers){if(this._look)samplers.push(...LOOK_SAMPLERS);}
  getUniforms(){return {...(this._look?{externalUniforms:[...LOOK_UNIFORMS]}:{}),ubo:[{name:'villageSun',size:4,type:'vec4'},{name:'villageFarTone',size:4,type:'vec4'},{name:'villageFarClip',size:2,type:'vec2'},{name:'villageRemasterSun',size:4,type:'vec4'},{name:'villageRemasterShadow',size:4,type:'vec4'},{name:'villageRemasterFog',size:4,type:'vec4'},{name:'villageRockStyle',size:4,type:'vec4'},{name:'villageGroundContact',size:4,type:'vec4'},{name:'villageFireflyLight',size:4,type:'vec4'}],fragment:'uniform vec4 villageSun;uniform vec4 villageFarTone;uniform vec2 villageFarClip;uniform vec4 villageRemasterSun;uniform vec4 villageRemasterShadow;uniform vec4 villageRemasterFog;uniform vec4 villageRockStyle;uniform vec4 villageGroundContact;uniform vec4 villageFireflyLight;'};}
  bindForSubMesh(buffer){const {direction,shadowsActive}=this.lighting;buffer.updateFloat4('villageSun',direction.x,direction.y,direction.z,shadowsActive?1:0);}
  hardBindForSubMesh(buffer,_scene,_engine,subMesh){
    if(this._look&&subMesh?.effect){const look=this.lighting.look;if(look)look.bind(subMesh.effect);else subMesh.effect.setFloat4('lkOut',0,0,0,0);}
    const scene=this._material.getScene(),p=VILLAGE_DISTANCE_TONE,paint=scene.metadata?.cavePaintLighting,rm=scene.metadata?.v03Remaster;
    const isCave=rm?.mapId==='witch-cave'||(paint&&!paint.disposed);
    const startRatio=rm?.active&&!isCave?0.35:p.startRatio;
    const start=Math.max(p.minimumStart,scene.fogStart*startRatio),end=Math.max(start+1,scene.fogEnd*p.endRatio);
    // Retained/frozen LOD materials bind the CURRENT region, never the map in
    // which they were first loaded. CavePaint/FoW own all cave attenuation.
    buffer.updateFloat4('villageFarTone',start,end,p.farFactor,paint&&!paint.disposed?0:1);
    const clipStart=rm?.active&&Number.isFinite(rm.farClipStart)?rm.farClipStart:scene.fogStart;
    const clipEnd=rm?.active&&Number.isFinite(rm.farClipEnd)?rm.farClipEnd:scene.fogEnd;
    buffer.updateFloat2('villageFarClip',clipStart,Math.max(clipStart+1,clipEnd));
    if(rm?.active){
      const sun=this._ground?rm.groundTint:rm.sunTint,sh=this._ground?rm.groundShadowTint:rm.shadowTint;
      // VillageGroundShade runs on StandardMaterial (sRGB), while VillageToonShade runs on
      // PBRMaterial (linear -> gamma 1/2.2). Convert outdoor PBR sun/shadow tints to linear
      // so rocks, trees and bushes match terrain brightness and color temperature across day/sunset/night.
      const toLinear=!this._ground&&!isCave;
      const sr=toLinear?Math.max(0,sun[0])**2.2:sun[0],sg=toLinear?Math.max(0,sun[1])**2.2:sun[1],sb=toLinear?Math.max(0,sun[2])**2.2:sun[2];
      const hr=toLinear?Math.max(0,sh[0])**2.2:sh[0],hg=toLinear?Math.max(0,sh[1])**2.2:sh[1],hb=toLinear?Math.max(0,sh[2])**2.2:sh[2];
      buffer.updateFloat4('villageRemasterSun',sr,sg,sb,rm.satBoost??1);
      buffer.updateFloat4('villageRemasterShadow',hr,hg,hb,rm.topLift??0);
      const fc=scene.fogColor;
      const fr=fc?Math.max(0,fc.r)**2.2:.28,fg=fc?Math.max(0,fc.g)**2.2:.48,fb=fc?Math.max(0,fc.b)**2.2:.68;
      buffer.updateFloat4('villageRemasterFog',fr,fg,fb,Math.min(.84,0.42+(rm.fogIntensity??0)*0.40+(rm.skyNight??0)*0.10));
      const isForest=rm.mapId==='monster-forest';
      const rockCool=isForest?Math.min(1,0.72+(rm.caveApproach??0)*0.28):0;
      const isOutdoorRock=!this._ground&&!isCave&&this._material.metadata?.outdoorRockTone===true?1:0;
      const wood=this._look&&!isCave&&this._material.metadata?.groundContactKind==='prop';   // fences, carts, casks, signposts: they have stood out in the weather
      buffer.updateFloat4('villageRockStyle',isOutdoorRock,rockCool,this._ground?1:wood?.4:0,rm.rainIntensity??0);
      if(toLinear){
        const kind=this._material.metadata?.groundContactKind??(isOutdoorRock?'rock':null);
        const nightLift=Math.max(0,Math.min(1,rm.skyNight??0))*0.92;
        if(kind==='rock')buffer.updateFloat4('villageGroundContact',0.78,0.54,0.28,nightLift);
        else if(kind==='tree')buffer.updateFloat4('villageGroundContact',1.05,0.52,0.26,nightLift);
        else if(kind==='plant')buffer.updateFloat4('villageGroundContact',0.52,0.56,0.34,nightLift);
        else if(kind==='prop')buffer.updateFloat4('villageGroundContact',0.38,0.34,0.14,nightLift);
        else buffer.updateFloat4('villageGroundContact',0,0,0,nightLift);
      }else{
        buffer.updateFloat4('villageGroundContact',0,0,0,0);
      }
      const fl=rm.fireflyLight;
      if(!isCave&&fl&&fl[3]>0.001){
        buffer.updateFloat4('villageFireflyLight',fl[0],fl[1],fl[2],fl[3]);
      }else{
        buffer.updateFloat4('villageFireflyLight',0,0,0,0);
      }
    }else{
      buffer.updateFloat4('villageRemasterSun',1,1,1,0);
      buffer.updateFloat4('villageRemasterShadow',.76,.76,.76,0);
      buffer.updateFloat4('villageRemasterFog',0,0,0,0);
      buffer.updateFloat4('villageRockStyle',0,0,0,0);
      buffer.updateFloat4('villageGroundContact',0,0,0,0);
      buffer.updateFloat4('villageFireflyLight',0,0,0,0);
    }
  }
  getCustomCode(type){
    if(type==='vertex'){
      return {
        CUSTOM_VERTEX_DEFINITIONS:'varying float vVillageBaseH;',
        CUSTOM_VERTEX_MAIN_END:'vVillageBaseH=max(0.0,worldPos.y-finalWorld[3].y);',
      };
    }
    if(type!=='fragment')return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS:`${this._look?LOOK_LIGHT_GLSL:''}
        varying float vVillageBaseH;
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
        float rmSat = villageRockStyle.x > 0.5 ? 0.52 : villageRemasterSun.w;
        rmAlbedo = max(vec3(0.0), mix(vec3(rmLuma), rmAlbedo, rmSat));
        float rmUp = clamp(normalW.y * 0.5 + 0.5, 0.0, 1.0) * villageRemasterShadow.w;
        if (villageRockStyle.x > 0.5) {
          // 0.3 outdoor rock unification in linear PBR space: match terrain cliff granite/slate
          // (sRGB 0.39..0.55 -> linear 0.13..0.27) while preserving authored crevices and moss patches.
          float mossKeep = clamp((surfaceAlbedo.g - surfaceAlbedo.r) * 4.5, 0.0, 1.0);
          vec3 graniteBase = mix(vec3(0.185, 0.175, 0.145), vec3(0.085, 0.115, 0.165), villageRockStyle.y);
          vec3 gradedStone = mix(graniteBase * (0.48 + 1.45 * clamp(rmLuma, 0.0, 0.75)), rmAlbedo * vec3(0.76, 0.84, 0.72), mossKeep * 0.85);
          rmAlbedo = mix(gradedStone, rmAlbedo * vec3(0.74, 0.78, 0.74), 0.08);
          float rockMoss = smoothstep(0.60, 0.94, normalW.y) * 0.24;
          vec3 mossCol = mix(vec3(0.048, 0.082, 0.028), vec3(0.022, 0.048, 0.052), villageRockStyle.y);
          rmAlbedo = mix(rmAlbedo, mossCol, rockMoss);
          rmUp *= 0.35;
        }
        // Subtle rain darkening across all outdoor rocks, trees, bushes and props
        rmAlbedo *= 1.0 - villageRockStyle.w * 0.12;
        // 0-draw ground contact AO + subtle terrain color bounce along the object's base seam
        float baseT = villageGroundContact.x > 0.01 ? (1.0 - smoothstep(0.0, villageGroundContact.x, vVillageBaseH)) : 0.0;
        float baseGrad = baseT * baseT;
        if (baseGrad > 0.001) {
          vec3 baseEarth = mix(vec3(0.068, 0.095, 0.044), vec3(0.026, 0.046, 0.050), villageRockStyle.y);
          rmAlbedo = mix(rmAlbedo, baseEarth, baseGrad * villageGroundContact.z);
        }
        float baseAo = 1.0 - baseGrad * villageGroundContact.y;
        rmUp *= (1.0 - baseGrad);
        float formShade = smoothstep(-0.22, 0.35, villageFacing);
        float coolMix = min(villageShadow, mix(0.48, 1.0, formShade));
        vec3 rmShadowCol = mix(villageRemasterShadow.rgb, vec3(1.0), coolMix);
        finalDiffuse = rmAlbedo * (rmBand + rmUp) * villageRemasterSun.rgb * rmShadowCol * baseAo;${this._look?`
        if (lkOut.x > 0.0) {
          // Old wood out of doors is greyer than a new board, here more, there less.
          if (villageRockStyle.z > 0.2 && villageRockStyle.z < 0.5) {
            // (the fences were painted orange like toys: the louder the wood, the more the weather has taken of it)
            float lkMost = max(rmAlbedo.r, max(rmAlbedo.g, rmAlbedo.b)), lkLeast = min(rmAlbedo.r, min(rmAlbedo.g, rmAlbedo.b));
            float lkOld = 0.20 + 0.34 * texture2D(lkTile, vPositionW.xz * 0.21 + vPositionW.y * 0.33).r + 0.34 * smoothstep(0.74, 0.90, (lkMost - lkLeast) / max(lkMost, 0.02)) * step(rmAlbedo.b, rmAlbedo.g);
            rmAlbedo = mix(rmAlbedo, vec3(1.05, 1.0, 0.90) * dot(rmAlbedo, vec3(0.299, 0.587, 0.114)), lkOld) * (1.0 - 0.25 * lkOld);
          }
          // Down along the light to the land: the crowns that shade it there shade this point too.
          vec3 lkFoot = vPositionW - lkToward.xyz * (vVillageBaseH / max(lkToward.y, 0.2));
          float lkSeen = min(villageShadow, lkCrowns(lkFoot)) * lkClouds(lkFoot.xz);
          finalDiffuse = rmAlbedo * (lkSun.rgb * lkBand(villageFacing) * lkSeen + lkSky(normalize(normalW)) * (1.0 + rmUp * 2.0)) * baseAo;
        }`:''}
        if (villageGroundContact.w > 0.001) {
          // Gentle cool moonlight top-contour lift at night for silhouette readability without floating the base
          float nightRim = smoothstep(0.18, 0.88, normalW.y) * villageGroundContact.w * (1.0 - baseGrad);
          finalDiffuse += rmAlbedo * vec3(0.16, 0.24, 0.42) * nightRim;
        }
        if (villageFireflyLight.w > 0.001) {
          // 0-draw, 0-PointLight soft warm yellow-green firefly radiance (7.5m around player)
          float ffDist = length(vPositionW - villageFireflyLight.xyz);
          float ff = 1.0 - smoothstep(0.5, 7.5, ffDist);
          finalDiffuse += rmAlbedo * ${this._look?'(lkOut.x > 0.0 ? vec3(0.060, 0.050, 0.088) : vec3(0.29, 0.42, 0.17))':'vec3(0.29, 0.42, 0.17)'} * (ff * ff * villageFireflyLight.w);
        }
      } else {
        finalDiffuse = surfaceAlbedo * villageBand * mix(0.76, 1.0, villageShadow);
      }
      if (villageFarTone.w > 0.5) {
        float villageFarBlend = smoothstep(villageFarTone.x, villageFarTone.y, villageCamDist);
        ${this._look?'if (lkOut.x > 0.0) finalDiffuse = lkAir(finalDiffuse, vPositionW); else ':''}if (villageRemasterSun.w > 0.01) {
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
          // 0.3 outdoor terrain cliffs: natural multi-scale triplanar rock grain from the
          // existing detail texture's stone/pebble channel (.g) with zero vertical UV stretch
          // and zero procedural grid/stripe lines, matching unified 3D granite/slate rocks.
          cliffW = 1.0 - smoothstep(0.40, 0.82, abs(normalW.y));
          if (cliffW > 0.001) {
            float cTex = 0.5;
            #ifdef MOONFOREST_GROUND_DETAIL
            vec2 cSide = abs(normalW.xz);
            cSide *= cSide;
            cSide /= max(cSide.x + cSide.y, 1e-4);
            mat2 cRot = mat2(0.84, 0.54, -0.54, 0.84);
            float cCoarse = texture2D(villageSurfaceSampler, vPositionW.xy * vec2(0.08, 0.13)).g * cSide.y
                          + texture2D(villageSurfaceSampler, vPositionW.zy * vec2(0.08, 0.13) + vec2(0.41, 0.23)).g * cSide.x;
            float cFine = texture2D(villageSurfaceSampler, cRot * vPositionW.xy * 0.26 + vec2(0.31, 0.17)).g * cSide.y
                        + texture2D(villageSurfaceSampler, cRot * vPositionW.zy * 0.26 + vec2(0.19, 0.43)).g * cSide.x;
            cTex = clamp(0.5 + (cCoarse - 0.5) * 2.0 + (cFine - 0.5) * 1.4, 0.0, 1.0);
            #else
            cTex = clamp(0.5 + 0.10 * sin(vPositionW.y * 0.45 + vPositionW.x * 0.12) * cos(vPositionW.z * 0.14), 0.0, 1.0);
            #endif
            vec3 cBase = mix(
              mix(vec3(0.39, 0.38, 0.34), vec3(0.55, 0.53, 0.48), cTex),
              mix(vec3(0.27, 0.31, 0.38), vec3(0.42, 0.46, 0.52), cTex),
              villageRockStyle.y
            );
            float cFacing = dot(normalize(normalW), villageSun.xyz);
            float cBand = 0.74 + 0.17 * smoothstep(-0.12, 0.04, cFacing) + 0.11 * smoothstep(0.42, 0.62, cFacing);
            vec3 cRock = cBase * cBand * (1.0 - villageRockStyle.w * 0.12);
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
        if (villageFireflyLight.w > 0.001) {
          float gFfDist = length(vPositionW - villageFireflyLight.xyz);
          float gFf = 1.0 - smoothstep(0.5, 7.5, gFfDist);
          color.rgb += vec3(0.13, 0.19, 0.085) * (gFf * gFf * villageFireflyLight.w);
        }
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
