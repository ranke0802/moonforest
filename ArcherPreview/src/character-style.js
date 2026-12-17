import {MaterialPluginBase,VertexBuffer} from '@babylonjs/core';
import {firstPersonCut,firstPersonCoverage,firstPersonFlashes} from './first-person-surface.js';
import {CHARACTER_STYLE_DEFAULTS} from './character-style-settings.js';

const scenes=new WeakMap(),surfacePlugins=new WeakMap(),inkPlugins=new WeakMap();
// Master switch for every drawn interior line (material ink on the hero,
// bosses, wolves, NPC looks). Off by default (2026-11-18); outlines stay.
let interiorLines=false;
export function setInteriorLinesEnabled(value){interiorLines=!!value;}
export function interiorLinesEnabled(){return interiorLines;}
const neutral=Object.freeze({outline:true,outlineWidth:0,internal:false,internalStrength:0,brightness:1});
export function characterStyleFor(mesh){
  if(mesh?.metadata?.npcCharacterStyle)return mesh.metadata.npcCharacterStyle;
  const group=mesh?.metadata?.characterStyleOverrideGroup??mesh?.metadata?.characterStyleGroup;
  return mesh?.getScene().metadata?.characterStyleSettings?.[group]??CHARACTER_STYLE_DEFAULTS[group]??neutral;
}
// Keep the mobile sampling aid at its original 0.50 px threshold. Lower slider
// values, including the approved 0.40 px look, render at their selected width.
export function exteriorInkPixels(mesh,cssPixels){
  if(mesh.metadata?.weaponOutline===true&&mesh.metadata?.characterStyleGroup==='player'&&!mesh.metadata?.forgeOutline&&cssPixels>0){
    // Match worn sword/shield ink directly to the protagonist's body outline
    // (AuthoredCharacterInk adds style.outlineWidth in CSS px with ~0.04 px baked hull, no DPR-scale inflation).
    return Math.min(cssPixels,1.5);
  }
  if(mesh.metadata?.forgeOutline===true&&cssPixels>0){
    const scale=mesh.getScene()?.getEngine?.()?.getHardwareScalingLevel?.()||1;
    // Match MoonForest's crisp character/prop ink thickness instead of bloated 0.85+ px forge borders.
    return Math.max(cssPixels,0.34*scale);
  }
  if(mesh.metadata?.saintOutline===true&&cssPixels>0){
    const scale=mesh.getScene()?.getEngine?.()?.getHardwareScalingLevel?.()||1;
    // Keep Fallen Saint Elena's silhouette fine and consistent with the protagonist
    // (2026-12-16 S23 review: previous 2.8x/1.35*scale floor made her outline overly thick).
    const base=Math.max(cssPixels*1.25,0.42*scale);
    return cssPixels<=0.45?Math.min(base,0.68*scale):base;
  }
  if(mesh.metadata?.characterStyleGroup!=='mourning'||cssPixels<.5)return cssPixels;
  const scene=mesh.getScene();
  if(scene.metadata?.caveFogRuntime?.world?.edition!=='moonforest-0.3')return cssPixels;
  return Math.max(cssPixels+.5,1.5*scene.getEngine().getHardwareScalingLevel());
}
export function setSceneCharacterStyles(scene,value){
  scene.metadata={...scene.metadata,characterStyleSettings:value};
  for(const mesh of scenes.get(scene)??[])applyInkEnabled(mesh);
}
function applyInkEnabled(mesh){
  const style=characterStyleFor(mesh);
  // Only own this ink mesh's local switch; never enable the actor, source or a
  // FoW-hidden parent. FoW separately owns isVisible, including its restore cache.
  const boss=['boss','mourning'].includes(mesh.metadata.characterStyleGroup);
  mesh.setEnabled(mesh.metadata.characterInkInitiallyEnabled&&style.outline&&(!boss||style.outlineWidth>0));
}
export function registerCharacterInk(mesh,group){
  if(mesh.metadata?.characterInkRegistered)return;
  mesh.metadata={...mesh.metadata,characterStyleGroup:group,characterInkRegistered:true,characterInkInitiallyEnabled:mesh.isEnabled(false)};
  const scene=mesh.getScene();let entries=scenes.get(scene);if(!entries){entries=new Set();scenes.set(scene,entries);}
  entries.add(mesh);mesh.onDisposeObservable.addOnce(()=>entries.delete(mesh));applyInkEnabled(mesh);
}

export class CharacterSurfaceStyle extends MaterialPluginBase{
  constructor(material){super(material,'MoonforestCharacterStyle',335,{MOONFOREST_CHARACTER_STYLE:true},true,false);this.doNotSerialize=true;this.registerForExtraEvents=true;this._enable(true);}
  getClassName(){return 'MoonforestCharacterSurfaceStyle';}
  getUniforms(){return {ubo:[{name:'characterPaint',size:2,type:'vec2'},{name:'firstPersonNear',size:1,type:'float'},{name:'firstPersonFlash',size:1,type:'float'}],fragment:'uniform vec2 characterPaint; uniform float firstPersonNear; uniform float firstPersonFlash;'};}
  hardBindForSubMesh(buffer,_scene,_engine,subMesh){
    const mesh=subMesh.getRenderingMesh(),style=mesh.metadata?.elenaInlineFlash?neutral:characterStyleFor(mesh);
    const boss=mesh.metadata?.characterStyleGroup==='boss'&&!mesh.metadata?.elenaInlineFlash;
    // Other monsters predate Elena's painted bands. The common default must be
    // neutral on their approved surface; only adjustments add extra crease ink.
    const drawInterior=interiorLines&&style.internal&&!mesh.metadata?.exteriorInkOnly;
    const near=firstPersonCoverage(mesh);
    buffer.updateFloat('firstPersonNear',near);
    buffer.updateFloat('firstPersonFlash',near&&!mesh.metadata?.elenaInlineFlash?(firstPersonFlashes.get(mesh)??0):0);
    buffer.updateFloat2('characterPaint',style.brightness/(boss?1.4:1),drawInterior?Math.max(0,style.internalStrength-(boss ? .26 : 0)):0);
  }
  getCustomCode(type){if(type!=='fragment')return null;return {CUSTOM_FRAGMENT_MAIN_BEGIN:firstPersonCut,CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:'finalColor.rgb = mix(finalColor.rgb, vec3(1.0), firstPersonFlash);',CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:`
    float characterPaintFactor = characterPaint.x;
    if (characterPaint.y > 0.0) {
      float characterCrease = clamp(length(fwidth(normalW))*2.0,0.0,1.0);
      float characterPaintEdge = clamp(length(fwidth(surfaceAlbedo + finalEmissive))*1.5,0.0,1.0);
      characterPaintFactor *= 1.0-characterPaint.y*max(characterCrease,characterPaintEdge);
    }
    finalDiffuse *= characterPaintFactor;
    finalEmissive *= characterPaintFactor;
  `};}
}

// The approved warrior already contains inverted-hull geometry. Keep it and
// add a signed pixel correction after skinning; zero exactly preserves its pose.
export class AuthoredCharacterInk extends MaterialPluginBase{
  constructor(material){super(material,'MoonforestAuthoredInk',340,{MOONFOREST_AUTHORED_INK:true},true,false);this.doNotSerialize=true;this.registerForExtraEvents=true;this._enable(true);}
  getClassName(){return 'MoonforestAuthoredCharacterInk';}
  getUniforms(){return {ubo:[{name:'characterInk',size:4,type:'vec4'},{name:'firstPersonNear',size:1,type:'float'}],vertex:'uniform vec4 characterInk;',fragment:'uniform vec4 characterInk; uniform float firstPersonNear;'};}
  hardBindForSubMesh(buffer,_scene,engine,subMesh){
    const mesh=subMesh.getRenderingMesh(),style=characterStyleFor(mesh),canvas=engine.getRenderingCanvas();
    buffer.updateFloat('firstPersonNear',firstPersonCoverage(mesh));
    buffer.updateFloat4('characterInk',style.outlineWidth*(mesh.metadata.characterInkNormalSign??-1),style.outline?1:0,canvas?.clientWidth||engine.getRenderWidth(),canvas?.clientHeight||engine.getRenderHeight());
  }
  getCustomCode(type){if(type==='vertex')return {CUSTOM_VERTEX_MAIN_END:`
    #ifdef NORMAL
    if (characterInk.x != 0.0) {
      vec3 inkNormal = normalize(mat3(finalWorld)*normalUpdated);
      vec4 inkDisplaced = viewProjection*(worldPos+vec4(inkNormal,0.0));
      vec2 inkDelta = (inkDisplaced.xy/inkDisplaced.w-gl_Position.xy/gl_Position.w)*characterInk.zw;
      if (dot(inkDelta,inkDelta) > .000001) gl_Position.xy += normalize(inkDelta)*characterInk.x*2.0/characterInk.zw*gl_Position.w;
    }
    #endif
  `};if(type==='fragment')return {CUSTOM_FRAGMENT_MAIN_BEGIN:firstPersonCut+'\nif (characterInk.y < .5) discard;'};return null;}
}
export function applyCharacterSurfaceStyle(asset,group){
  for(const mesh of asset.meshes){
    if(!mesh.getTotalVertices?.()||mesh.metadata?.moonforestOutline)continue;
    mesh.metadata={...mesh.metadata,characterStyleGroup:group};
    const material=mesh.material;if(material?.getClassName()!=='PBRMaterial')continue;
    if(/outline/i.test(mesh.name)||/outline/i.test(material.name)){
      if(!inkPlugins.has(material)){inkPlugins.set(material,new AuthoredCharacterInk(material));}
      if(mesh.metadata.characterInkNormalSign===undefined){
        const p=mesh.getVerticesData(VertexBuffer.PositionKind),n=mesh.getVerticesData(VertexBuffer.NormalKind),center=mesh.getBoundingInfo().boundingBox.center;
        let direction=0;for(let i=0;p&&n&&i<p.length;i+=3)direction+=(p[i]-center.x)*n[i]+(p[i+1]-center.y)*n[i+1]+(p[i+2]-center.z)*n[i+2];
        mesh.metadata.characterInkNormalSign=direction<0?-1:1;
      }
      registerCharacterInk(mesh,group);
    }else if(!surfacePlugins.has(material)){surfacePlugins.set(material,new CharacterSurfaceStyle(material));}
  }
}
