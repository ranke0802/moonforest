import {MaterialPluginBase,MeshBuilder,ShaderMaterial,Texture} from '@babylonjs/core';
import {canInlineHitFlash} from './hit-feedback.js';
import {characterStyleFor,interiorLinesEnabled} from './character-style.js';
import {CHARACTER_CAS_GLSL} from './player-detail.js';
export const ELENA_STYLE=Object.freeze({outlinePixels:.3,internalLineStrength:.26,brightness:1.4,contactGround:true,pbr:false});
export class ElenaPaint extends MaterialPluginBase{
  get _useCas(){return false;}
  constructor(material,defines={MOONFOREST_ELENA_PAINT:true}){
    super(material,'ElenaPaint',330,defines,true,false);
    this.doNotSerialize=true;this.registerForExtraEvents=true;this._enable(true);
  }
  getClassName(){return 'MoonforestElenaPaint';}
  getUniforms(){return {ubo:[{name:'elenaHitFlash',size:1,type:'float'},{name:'elenaPaintStyle',size:2,type:'vec2'}],fragment:'uniform float elenaHitFlash;\nuniform vec2 elenaPaintStyle;'};}
  hardBindForSubMesh(buffer,_scene,_engine,subMesh){
    const mesh=subMesh.getRenderingMesh();buffer.updateFloat('elenaHitFlash',canInlineHitFlash(mesh)?mesh.overlayAlpha??0:0);
    const style=characterStyleFor(mesh);buffer.updateFloat2('elenaPaintStyle',style.brightness,interiorLinesEnabled()&&style.internal?style.internalStrength:0);
  }
  getCustomCode(type){
    if(type!=='fragment')return null;
    return {
      ...(this._useCas?{
        CUSTOM_FRAGMENT_DEFINITIONS:CHARACTER_CAS_GLSL,
        '!vec4 albedoTexture=TEXRD\\(albedoSampler,([^)]*)\\);':'vec4 albedoTexture=texture2D(albedoSampler,$1,-0.6);albedoTexture.rgb=mfCharacterCas(albedoSampler,$1,albedoTexture.rgb,-0.6,0.155);',
      }:{}),
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:`
    // Approved unbanded painted albedo (no cel quantization or metallic/roughness reflection).
    float elenaPaintFactor = elenaPaintStyle.x;
    if (elenaPaintStyle.y > 0.0) {
      float elenaCrease = clamp(length(fwidth(normalW))*2.0,0.0,1.0);
      float elenaPaintEdge = clamp(length(fwidth(surfaceAlbedo))*1.5,0.0,1.0);
      elenaPaintFactor *= 1.0 - elenaPaintStyle.y*max(elenaCrease,elenaPaintEdge);
    }
    finalDiffuse *= elenaPaintFactor;
  `,
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:`
    // The legacy white overlay blends after fog and image processing. Opaque
    // Elena meshes produce the same final RGB in their existing body pass.
    if (elenaHitFlash > 0.0) finalColor.rgb = mix(finalColor.rgb, vec3(1.0), elenaHitFlash);
  `,
    };
  }
}
export class ElenaPaintCas extends ElenaPaint{
  get _useCas(){return true;}
  constructor(material){super(material,{MOONFOREST_ELENA_PAINT:true,MOONFOREST_ELENA_CAS:true});}
}
export function applyElenaStyle(asset,{v03Sharpen=false}={}){
  for(const material of new Set(asset.meshes.map(m=>m.material))){
    if(material?.getClassName()!=='PBRMaterial'||material.metadata?.elenaStyle)continue;
    const maxAniso=material.getScene?.()?.getEngine?.()?.getCaps?.()?.maxAnisotropy??8;
    for(const tex of [material.albedoTexture,material.emissiveTexture]){
      if(!tex)continue;
      tex.updateSamplingMode?.(Texture.TRILINEAR_SAMPLINGMODE);
      tex.anisotropicFilteringLevel=Math.min(8,maxAniso);
    }
    if(v03Sharpen)new ElenaPaintCas(material);else new ElenaPaint(material);
    material.metadata={...material.metadata,elenaStyle:ELENA_STYLE,elenaStyleCas:!!v03Sharpen};
  }
  for(const mesh of asset.meshes)if(mesh.getTotalVertices()&&mesh.material?.metadata?.elenaStyle)mesh.metadata={...mesh.metadata,elenaInlineFlash:true,characterStyleGroup:'boss'};
}
// One soft contact patch, not a new shadow map or downloaded texture.
export function createElenaContact(world){
  const mesh=MeshBuilder.CreateGround('elena-contact-ground',{width:.9,height:.65},world.scene);
  const material=new ShaderMaterial('elena-contact-soft',world.scene,{vertexSource:'precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 vUV;void main(){vUV=uv;gl_Position=worldViewProjection*vec4(position,1.0);}',fragmentSource:'precision mediump float;varying vec2 vUV;uniform float opacity;void main(){float a=1.0-smoothstep(.05,1.0,length((vUV-.5)*2.0));gl_FragColor=vec4(.09,.06,.12,a*a*.23*opacity);}'},{attributes:['position','uv'],uniforms:['worldViewProjection','opacity'],needAlphaBlending:true});
  material.disableDepthWrite=true;mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=false;mesh.setEnabled(false);
  return {mesh,update(actor,visible,opacity=1){mesh.setEnabled(visible);if(!visible)return;mesh.position.copyFrom(actor.position);mesh.position.y=(world.terrain?.heightAt(actor.position.x,actor.position.z)??actor.position.y)+.035;mesh.rotation.y=actor.rotation.y;material.setFloat('opacity',opacity);},hide(){mesh.setEnabled(false);},dispose(){mesh.dispose();material.dispose();}};
}
