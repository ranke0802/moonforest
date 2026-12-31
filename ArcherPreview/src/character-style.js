import {Material,MaterialPluginBase,VertexBuffer} from '@babylonjs/core';
import {firstPersonCut,firstPersonCoverage,firstPersonFlashes} from './first-person-surface.js';
import {CHARACTER_STYLE_DEFAULTS} from './character-style-settings.js';
import {canvasCss} from './canvas-size.js';
import {AIR_CODE,characterAir} from './character-air.js';
import {AURA_CODE,auraPhase,auraStrength} from './character-aura.js';
import {INK_FADE,inkScreenFade,inkScreenFadeEnabled} from './character-ink-shaders.js';
import {fastOn} from './fast-switch.js';
import {inkStrength} from './ink-tone.js';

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
  if(inkScreenFadeEnabled()&&mesh.metadata?.characterStyleGroup==='boss'&&cssPixels>0){
    // 0.4 enemy silhouettes (wolf, goblin, ghoul, zombie) match Elena's reference render-pixel floor
    // so mobile/HiDPI scaling never shrinks enemy outlines below a readable pixel.
    const scale=mesh.getScene()?.getEngine?.()?.getHardwareScalingLevel?.()||1;
    return Math.max(cssPixels,1.10*scale);
  }
  if(mesh.metadata?.characterStyleGroup!=='mourning'||cssPixels<.5)return cssPixels;
  const scene=mesh.getScene();
  if(scene.metadata?.caveFogRuntime?.world?.edition!=='moonforest-0.4')return cssPixels;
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

// CSS pixels one metre covers at this mesh. The crease ink below reads the change from one pixel to the next: on a small,
// far character every pixel is a crease, so its strength follows the size on the screen (character-ink-shaders.js).
const CREASE_HEIGHT=1.8;
function creaseFade(mesh,engine){
  const camera=mesh.getScene()?.activeCamera,center=mesh.getBoundingInfo?.().boundingSphere?.centerWorld,eye=camera?.globalPosition;
  if(!inkScreenFadeEnabled()||!center||!eye||!(camera.fov>0))return 1;
  const distance=Math.hypot(center.x-eye.x,center.y-eye.y,center.z-eye.z);
  return inkScreenFade(CREASE_HEIGHT*(engine?canvasCss(engine).height||720:720)/(2*Math.tan(camera.fov/2)*Math.max(.1,distance)));
}

// Only foes are cut away in dots close before the eye, and only in first person (first-person-surface.js). The program of everybody else had that
// `discard` too, and a program that may throw a pixel away costs the graphics chip more even where it never does (solid-scenery.js). So who is styled as
// the hero, a villager or a thing on the ground gets a program without it. Should one of them be a foe one day, the first drawing that asks for the cut
// brings it back. Off: ?fast-nearcut=0.
export const NEAR_CUT='MOONFOREST_NEAR_CUT';
const NEVER_CUT=new Set(['player','npc','drop']),spare=fastOn('nearcut');
export const mayBeCut=group=>!spare||!NEVER_CUT.has(group);
// The hero's sword and shield have their picture as light (black paint, a white glow with a texture): the hour, the weather and the shade are laid on the paint and never reached them, and the gold of the hilt shone like a lamp at ten at night (2026-12-30).
export const PAINT_IS_LIGHT='MOONFOREST_PAINT_IS_LIGHT';
const paintIsLight=m=>!!m.emissiveTexture&&!m.albedoTexture&&!!m.albedoColor&&m.albedoColor.r+m.albedoColor.g+m.albedoColor.b<.01&&!!m.emissiveColor&&m.emissiveColor.r>.9&&m.emissiveColor.g>.9&&m.emissiveColor.b>.9;
export class CharacterSurfaceStyle extends MaterialPluginBase{
  constructor(material,{cut=true}={}){super(material,'MoonforestCharacterStyle',335,{MOONFOREST_CHARACTER_STYLE:true,[NEAR_CUT]:cut,[PAINT_IS_LIGHT]:paintIsLight(material)},true,false);this.doNotSerialize=true;this.registerForExtraEvents=true;this._enable(true);}
  getClassName(){return 'MoonforestCharacterSurfaceStyle';}
  getUniforms(){return {ubo:[{name:'characterPaint',size:2,type:'vec2'},{name:'firstPersonNear',size:1,type:'float'},{name:'firstPersonFlash',size:1,type:'float'},{name:'characterAir',size:4,type:'vec4'},{name:'characterAura',size:2,type:'vec2'}],fragment:'uniform vec4 characterAir; uniform vec2 characterAura; uniform vec2 characterPaint; uniform float firstPersonNear; uniform float firstPersonFlash;'};}
  hardBindForSubMesh(buffer,scene,engine,subMesh){
    const mesh=subMesh.getRenderingMesh(),air=characterAir(scene,mesh),style=mesh.metadata?.elenaInlineFlash?neutral:characterStyleFor(mesh);
    const boss=mesh.metadata?.characterStyleGroup==='boss'&&!mesh.metadata?.elenaInlineFlash;
    // Other monsters predate Elena's painted bands. The common default must be
    // neutral on their approved surface; only adjustments add extra crease ink.
    const drawInterior=interiorLines&&style.internal&&!mesh.metadata?.exteriorInkOnly;
    const near=firstPersonCoverage(mesh);
    if(near>0){const wrapper=subMesh._drawWrapper,defines=wrapper?.defines;if(defines?.[NEAR_CUT]===false){defines[NEAR_CUT]=true;defines.markAsUnprocessed();wrapper._wasPreviouslyReady=false;}}
    buffer.updateFloat4('characterAir',air[0],air[1],air[2],air[3]);
    buffer.updateFloat2('characterAura',auraStrength(mesh),auraPhase(mesh));
    buffer.updateFloat('firstPersonNear',near);
    buffer.updateFloat('firstPersonFlash',near&&!mesh.metadata?.elenaInlineFlash?(firstPersonFlashes.get(mesh)??0):0);
    buffer.updateFloat2('characterPaint',style.brightness/(boss?1.4:1),drawInterior?Math.max(0,style.internalStrength-(boss ? .26 : 0))*creaseFade(mesh,engine):0);
  }
  getCustomCode(type){if(type!=='fragment')return null;return {CUSTOM_FRAGMENT_MAIN_BEGIN:'\n#ifdef '+NEAR_CUT+'\n'+firstPersonCut+'\n#endif\n',CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:AURA_CODE+'\n    finalColor.rgb = mix(finalColor.rgb, vec3(1.0), firstPersonFlash);',CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:`
    float characterPaintFactor = characterPaint.x;
    if (characterPaint.y > 0.0) {
      float characterCrease = clamp(length(fwidth(normalW))*2.0,0.0,1.0);
      float characterPaintEdge = clamp(length(fwidth(surfaceAlbedo + finalEmissive))*1.5,0.0,1.0);
      characterPaintFactor *= 1.0-characterPaint.y*max(characterCrease,characterPaintEdge);
    }
    finalDiffuse *= characterPaintFactor;
    finalEmissive *= characterPaintFactor;
    ${AIR_CODE}
    #ifdef ${PAINT_IS_LIGHT}
    ${AIR_CODE.replaceAll('finalDiffuse','finalEmissive')}
    #endif
  `};}
}

// What else lies on the paint of everybody drawn this way: rain and water (v03/look/wet-shade.js wearWet). Set before the first figure is loaded; without it no program has anything of that.
let over=null;
export function setFigureOver(value){over=value;}

// The approved warrior already contains inverted-hull geometry. Keep it and
// add a signed pixel correction after skinning; zero exactly preserves its pose.
// 0.4 (inkHull): that hull is .6 to .9 mm thick plus .15 px, about .3 px at 6 m on a 1080 screen, and less than the
// step between two antialiasing samples: 13 % of a line's length had no ink at 6 m and 24 % at 11 m (4x; 41 % and 53 %
// with 2x), other places every frame. The hull is now held at INK_FADE.hullFloor device pixels and blended with
// the share of ink its own width would have given: as dark as before on average, whole and still.
export class AuthoredCharacterInk extends MaterialPluginBase{
  constructor(material){super(material,'MoonforestAuthoredInk',340,{MOONFOREST_AUTHORED_INK:true},true,false);this.doNotSerialize=true;this.registerForExtraEvents=true;this._enable(true);}
  getClassName(){return 'MoonforestAuthoredCharacterInk';}
  getUniforms(){return {ubo:[{name:'characterInk',size:4,type:'vec4'},{name:'inkHull',size:4,type:'vec4'},{name:'firstPersonNear',size:1,type:'float'}],vertex:'uniform vec4 characterInk; uniform vec4 inkHull;',fragment:'uniform vec4 characterInk; uniform vec4 inkHull; uniform float firstPersonNear;'};}
  hardBindForSubMesh(buffer,_scene,engine,subMesh){
    const mesh=subMesh.getRenderingMesh(),style=characterStyleFor(mesh),css=canvasCss(engine);
    buffer.updateFloat('firstPersonNear',firstPersonCoverage(mesh));
    // x: baked thickness in metres, y: least width in CSS px (0: opaque, its own width), z: which way the normals point.
    buffer.updateFloat4('inkHull',INK_FADE.hullMetres,this.fades?INK_FADE.hullFloor*(engine.getHardwareScalingLevel?.()||1):0,mesh.metadata.characterInkNormalSign??-1,0);
    buffer.updateFloat4('characterInk',style.outlineWidth*(mesh.metadata.characterInkNormalSign??-1),style.outline?inkStrength():0,css.width,css.height);
  }
  // Blended, but it still writes depth like the opaque hull it replaces, so nothing behind it is drawn over the line.
  fade(){this.fades=true;const m=this._material;m.transparencyMode=Material.MATERIAL_ALPHABLEND;m.forceDepthWrite=true;}
  getCustomCode(type){if(type==='vertex')return {CUSTOM_VERTEX_DEFINITIONS:'varying float vInkThin;',CUSTOM_VERTEX_MAIN_END:`
    vInkThin = 1.0;
    #ifdef NORMAL
    float inkPush = characterInk.x;
    if (inkHull.y > 0.0) {
      float inkPerMetre = length(vec3(viewProjection[0][1],viewProjection[1][1],viewProjection[2][1]))*characterInk.w*0.5/max(gl_Position.w,0.001);
      float inkWidth = max(0.0,characterInk.x*inkHull.z+inkHull.x*inkPerMetre);
      float inkHeld = max(inkWidth,inkHull.y);
      inkPush += inkHull.z*(inkHeld-inkWidth);
      vInkThin = inkWidth/inkHeld;
    }
    if (inkPush != 0.0) {
      vec3 inkNormal = normalize(mat3(finalWorld)*normalUpdated);
      vec4 inkDisplaced = viewProjection*(worldPos+vec4(inkNormal,0.0));
      vec2 inkDelta = (inkDisplaced.xy/inkDisplaced.w-gl_Position.xy/gl_Position.w)*characterInk.zw;
      if (dot(inkDelta,inkDelta) > .000001) gl_Position.xy += normalize(inkDelta)*inkPush*2.0/characterInk.zw*gl_Position.w;
    }
    #endif
  `};if(type==='fragment')return {CUSTOM_FRAGMENT_DEFINITIONS:'varying float vInkThin;',CUSTOM_FRAGMENT_MAIN_BEGIN:firstPersonCut+'\nif (characterInk.y < .004) discard;',CUSTOM_FRAGMENT_UPDATE_ALPHA:'alpha *= vInkThin*characterInk.y;'};return null;}
}
export function applyCharacterSurfaceStyle(asset,group){
  for(const mesh of asset.meshes){
    if(!mesh.getTotalVertices?.()||mesh.metadata?.moonforestOutline)continue;
    mesh.metadata={...mesh.metadata,characterStyleGroup:group};
    const material=mesh.material;if(material?.getClassName()!=='PBRMaterial')continue;
    over?.(material,mesh);
    if(/outline/i.test(mesh.name)||/outline/i.test(material.name)){
      if(!inkPlugins.has(material)){inkPlugins.set(material,new AuthoredCharacterInk(material));}
      if(group==='player'&&inkScreenFadeEnabled()&&INK_FADE.hullFloor>0)inkPlugins.get(material).fade();
      if(mesh.metadata.characterInkNormalSign===undefined){
        const p=mesh.getVerticesData(VertexBuffer.PositionKind),n=mesh.getVerticesData(VertexBuffer.NormalKind),center=mesh.getBoundingInfo().boundingBox.center;
        let direction=0;for(let i=0;p&&n&&i<p.length;i+=3)direction+=(p[i]-center.x)*n[i]+(p[i+1]-center.y)*n[i+1]+(p[i+2]-center.z)*n[i+2];
        mesh.metadata.characterInkNormalSign=direction<0?-1:1;
      }
      registerCharacterInk(mesh,group);
    }else if(!surfacePlugins.has(material)){surfacePlugins.set(material,new CharacterSurfaceStyle(material,{cut:mayBeCut(group)}));}
  }
}
