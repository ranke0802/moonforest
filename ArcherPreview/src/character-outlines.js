import {firstPersonCut,firstPersonCoverage} from './first-person-surface.js';
import {simplifierAvailable,simplifySharedShell} from './mesh-simplify.js';
import { Color3, Constants, Matrix, Mesh, Quaternion, ShaderMaterial, VertexBuffer } from '@babylonjs/core';
import { BindBonesParameters } from '@babylonjs/core/Materials/materialHelper.functions.js';
import { CAVE_FOG_GLSL } from './cave-fog-cover.js';
import { bindCaveFogMaterial,readyShaderEffect } from './cave-fog-binding.js';
import {AURA,auraInk,auraPhase,auraStrength} from './character-aura.js';
import {characterStyleFor,exteriorInkPixels,registerCharacterInk} from './character-style.js';
import {canvasCss} from './canvas-size.js';
import {CHARACTER_STYLE_DEFAULTS} from './character-style-settings.js';
import {INK_FADE} from './character-ink-shaders.js';
import {inkStrength} from './ink-tone.js';
import {configureCharacterExteriorStencil} from './character-ink-stencil.js';
import {orderCharacterInkAfterSurfaces,trimEmptyBoneSlots,trimEmptyBoneSlotsAsync} from './character-render-cost.js';
import {prepareMourningCameraCulling,prepareMourningCameraCullingAsync} from './mourning-camera-culling.js';
import {canPosedClone,posedClone} from './posed-bounds.js';
import {quietly} from './quiet.js';
import '@babylonjs/core/Shaders/ShadersInclude/bonesDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/bonesVertex.js';
import '@babylonjs/core/Shaders/ShadersInclude/morphTargetsVertexGlobalDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/morphTargetsVertexDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/morphTargetsVertexGlobal.js';
import '@babylonjs/core/Shaders/ShadersInclude/morphTargetsVertex.js';

// One unlit back-face pass, using the original GPU geometry and skeleton.
// No screen-sized render target, extra shadow pass or CPU skinning. The cave
// shares its small visibility mask (one complete fallback texel outside it).
const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
uniform mat4 world;
uniform mat4 viewProjection;
uniform float outlineWidth;
uniform float outlinePixels;
uniform vec2 outlineViewport;
#ifdef HERO_LINE
uniform vec3 heroLine;
uniform float heroMost;
varying float vHeroThin;
#endif
#ifdef MOURNING_HULL
uniform vec2 mourningDepthBias;
#endif
varying vec3 caveInkPosition;
#include<bonesDeclaration>
#include<morphTargetsVertexGlobalDeclaration>
#include<morphTargetsVertexDeclaration>[0..maxSimultaneousMorphTargets]
void main(void) {
  vec3 positionUpdated = position;
  vec3 normalUpdated = normal;
  #include<morphTargetsVertexGlobal>
  #include<morphTargetsVertex>[0..maxSimultaneousMorphTargets]
  mat4 finalWorld = world;
  #include<bonesVertex>
  vec4 worldPosition = finalWorld * vec4(positionUpdated, 1.0);
  caveInkPosition = worldPosition.xyz;
  vec3 worldNormal = normalize(mat3(finalWorld) * normalUpdated);
  worldPosition.xyz += worldNormal * outlineWidth;
  float linePixels = outlinePixels;
  #ifdef HERO_LINE
  // The hero's own line (character-style.js AuthoredCharacterInk): the width set for her and the thickness of her hull at this distance;
  // where that is less than the picture can hold, it is held and its ink is thinned by what was added.
  float heroPerMetre = length(vec3(viewProjection[0][1],viewProjection[1][1],viewProjection[2][1]))*outlineViewport.y*0.5/max((viewProjection*worldPosition).w,0.001);
  float heroWidth = clamp(heroLine.x+heroLine.y*heroPerMetre,0.0,heroMost);
  linePixels = max(heroWidth,heroLine.z)*outlinePixels;
  vHeroThin = heroLine.z > heroWidth ? heroWidth/heroLine.z : 1.0;
  #endif
  if (linePixels != 0.0) {
    gl_Position = viewProjection * worldPosition;
    vec4 displaced = viewProjection * (worldPosition + vec4(worldNormal,0.0));
    vec2 delta = (displaced.xy / displaced.w - gl_Position.xy / gl_Position.w) * outlineViewport;
    if (dot(delta,delta) > .000001) gl_Position.xy += normalize(delta) * linePixels * 2.0 / outlineViewport * gl_Position.w;
  } else {
    gl_Position = viewProjection * worldPosition;
  }
  #ifdef MOURNING_HULL
  // Compare with the opaque scene 3.5 cm behind this hull, at the same XY.
  // For perspective clip.z = A*w + B, the correction below evaluates z/w
  // at w + gap. Projection term -B already carries the reverse-Z sign.
  if (mourningDepthBias.x>0.0 && gl_Position.w>0.0)
    gl_Position.z += mourningDepthBias.y*mourningDepthBias.x/(gl_Position.w+mourningDepthBias.x);
  #endif
}`;
const fragmentSource = `
precision mediump float;
uniform vec3 outlineColor;
uniform float outlineOpacity;
uniform float firstPersonNear;
uniform float hitFlash;
varying vec3 caveInkPosition;
#ifdef HERO_LINE
varying float vHeroThin;
#endif
${CAVE_FOG_GLSL}
void main(void) {
  ${firstPersonCut}
  if (caveFogHidesInk(caveInkPosition)) discard;
  float inkOpacity = outlineOpacity;
  #ifdef HERO_LINE
  inkOpacity *= vHeroThin;
  #endif
  gl_FragColor = vec4(mix(outlineColor, vec3(1.0), hitFlash), inkOpacity);
}`;
const materials = new WeakMap(),auraLine=new Color3();
// Stencil bits 1, 2 and 4 belong to Mourning, fading enemies and scenery.
const PET_STENCIL_BIT = 8;
// 'chapter-foe' (0.3 chapter goblins, ghoul, zombie): a 4 mm world hull vanished below a
// pixel at play distance (2026-12-08, user: goblins had no outline), so it is drawn
// in screen pixels like the wolf's.
const widths = { sword: .0025, shield: .0035, wolf: .003, bear: .006, goblin: .004, 'chapter-foe': .004, elena: .003, scarecrow: .0035 };
const pixelProfiles = new Set(['elena','wolf','chapter-foe','sword','shield']);
export const isRuntimeOutline = mesh => mesh.metadata?.moonforestOutline === true;

// Keep Babylon's complete Mesh clone pipeline, including posed bounds, but
// take those bounds from an earlier clone of the same geometry in the same
// pose when there is one (posed-bounds.js). Silhouettes are never pickable or
// collision meshes, so the per-vertex point cache is not built either.
function cloneOutlineMesh(source,name){
  // Custom mesh classes or hooks retain their own cloning behavior untouched.
  if(!canPosedClone(source))return source.clone(name,source,true);
  return posedClone(source,name,source,true);
}

/** How far behind (metres) a surface must lie before a painted model's hull inks the edge over it. */
export const PAINTED_INK_GAP=.012;
// more: something of a figure's own in the hull's vertex program, a variant of the same material: {key, attributes, uniforms, head, first (GLSL, on positionUpdated), main (GLSL, after all else), bind(effect,mesh,scene)}
// (v03/rika-new/arm-over.js).
// A source's metadata.inkMore gives it to its hull.
export function outlineMaterial(scene,exterior=false,more=null) {
  let cache=materials.get(scene);if(!cache){cache=new Map();materials.set(scene,cache);}
  const kind=more?exterior+'|'+more.key:exterior;if(cache.has(kind))return cache.get(kind);
  // 'hero', 'painted-hero' (applyNpcLook): the people around her, in her line. Blended, for that thinned ink.
  // 'pet-line': an animal's outer edge alone (its body's stencil keeps the hull out), in that same line.
  const pet=exterior==='pet-line',hero=exterior==='hero'||exterior==='painted-hero'||pet,painted=exterior==='painted'||exterior==='painted-hero';
  const suffix = exterior===true ? '-mourning-exterior' : exterior ? `-${exterior}-exterior` : '';
  const material = new ShaderMaterial('moonforest-character-outline'+suffix, scene,
    { vertexSource: more?vertexSource.replace('void main(void) {',()=>more.head+'void main(void) {').replace('mat4 finalWorld = world;',()=>(more.first??'')+'mat4 finalWorld = world;').replace(/\}$/,()=>more.main+'}'):vertexSource, fragmentSource }, {
      attributes: ['position', 'normal',...more?.attributes??[]],
      ...(hero?{needAlphaBlending:true}:{}),
      defines: ['#define NORMAL',...(exterior===true||painted?['#define MOURNING_HULL']:[]),...(hero?['#define HERO_LINE']:[])],
      uniforms: ['world', 'viewProjection', 'outlineWidth', 'outlinePixels', 'outlineViewport', 'outlineColor', 'outlineOpacity', 'firstPersonNear', 'hitFlash', 'caveFogRect', 'caveFogActive','caveFogOrigin',...(hero?['heroLine','heroMost']:[]),...(exterior===true||painted?['mourningDepthBias']:[]),...more?.uniforms??[]],
      samplers: ['caveFogMap'],
    });
  // Thinner ink (ink-tone.js) is laid over what is behind it; in full it is the opaque line it was.
  const blended=material.needAlphaBlending.bind(material);material.needAlphaBlending=()=>blended()||inkStrength()<1;
  material.backFaceCulling = true;
  material.cullBackFaces = false;
  material.disableDepthWrite = true;
  // The shell sits a hair behind the body in depth (2026-11-20, user: NPCs looked
  // torn). With the thin NPC hull (0.4 px) it won the depth test against its own
  // body along every edge and showed as black dots and slashes over faces and hair.
  // A painted model has its folds and strands drawn on it. Its hull only draws
  // where the next surface lies clearly behind, or every small fold gets a second line.
  if(!exterior||painted||hero){material.zOffset=2;material.zOffsetUnits=4;}
  const srgb=x=>x<=.0031308?x*12.92:1.055*Math.pow(x,1/2.4)-.055;
  const inkColor=exterior===true?new Color3(...[.028,.022,.030].map(srgb)):new Color3(.035,.025,.035);
  material.setColor3('outlineColor', inkColor);
  if(exterior&&!painted&&(!hero||pet))configureCharacterExteriorStencil(null,material,pet||exterior==='pet'?PET_STENCIL_BIT:exterior==='enemy'?2:1);
  material.setFloat('outlineWidth', .004);
  material.setFloat('outlineOpacity', 1);
  material.setFloat('hitFlash', 0);
  material.setFloat('firstPersonNear', 0);
  material.setFloat('caveFogActive', 0);
  // Per-frame invariant & consecutive-bind cache: avoids repeated DOM layout reads (canvasCss) and
  // redundant cave-fog / skeleton matrix uploads across consecutive outline draws on the same material,
  // while always invoking effect uniform setters so Babylon's native _valueCache and mock effects stay exact.
  const effectCache=new WeakMap();
  let frameId=-1,fCssW=0,fCssH=0,fHw=1,fUserDelta=0,fMetresCss=0,fFloorCss=0,fProj14=0,fProj15=0;
  let fullRebind=true;
  const origMustRebind=material._mustRebind?.bind(material);
  if(origMustRebind)material._mustRebind=function(s,e,v){const r=origMustRebind(s,e,v);fullRebind=r;return r;};
  material.onBindObservable.add(quietly(mesh => {
    const effect = readyShaderEffect(material._activeEffect??material.getEffect());
    if(!effect)return;
    const engine=scene.getEngine(),curFrame=engine?.frameId??-1,renderId=scene.getRenderId();
    const pipe=effect._pipelineContext??null;
    const fresh=fullRebind||curFrame<=0||!pipe;
    fullRebind=true;
    let c=effectCache.get(effect);
    if(!c){c={pipe,fogFrame:-1,fogRender:-1,skel:null,skelRender:-1};effectCache.set(effect,c);}
    else if(c.pipe!==pipe){c.pipe=pipe;c.fogFrame=-1;c.skel=null;}
    if(fresh||curFrame!==frameId){
      frameId=curFrame;
      const css=canvasCss(engine);fCssW=css.width;fCssH=css.height;
      if(hero){
        fHw=engine?.getHardwareScalingLevel?.()||1;
        const playerWidth=scene.metadata?.characterStyleSettings?.player?.outlineWidth??CHARACTER_STYLE_DEFAULTS.player.outlineWidth;
        fUserDelta=playerWidth-CHARACTER_STYLE_DEFAULTS.player.outlineWidth;
        const heightNorm=Math.max(fCssH,720)/Math.max(fCssH,240);
        fMetresCss=INK_FADE.hullMetres*.75*heightNorm*fHw;
        fFloorCss=Math.max(INK_FADE.hullFloor,1.10)*fHw;
      }
      if(exterior===true||painted){const p=scene.getProjectionMatrix().m;fProj14=p[14];fProj15=p[15];}
    }

    effect.setFloat('firstPersonNear',firstPersonCoverage(mesh));
    more?.bind(effect,mesh,scene);
    if(fresh||c.fogFrame!==curFrame||c.fogRender!==renderId){bindCaveFogMaterial(scene,material,effect);c.fogFrame=curFrame;c.fogRender=renderId;}
    // ShaderMaterial caches bone bindings with the shared material. Consecutive silhouettes bind their
    // own rig unless the same skeleton was already bound on this effect in this render pass.
    const skel=mesh.skeleton??null;
    if(fresh||!skel||c.skel!==skel||c.skelRender!==renderId){BindBonesParameters(mesh, effect);c.skel=skel;c.skelRender=renderId;}
    // The unfrozen ShaderMaterial already binds each mesh's morph influences
    // and texture immediately before this observer, including cached draws.
    const meta=mesh.metadata,group=meta.characterStyleGroup,style=characterStyleFor(mesh);
    const pixelOutline=meta.outlinePixels!==undefined;
    const boss=group==='boss'||group==='mourning';
    const weapon=meta.weaponOutline===true&&group==='player'&&!meta.forgeOutline;
    effect?.setFloat('outlineWidth', pixelOutline?0:meta.outlineWidth*(boss?style.outlineWidth/.5:1));
    const cssPixels=weapon
      ? Math.max(0, (meta.outlinePixels ?? 0.04) + style.outlineWidth)
      : (group==='player'||(boss&&pixelOutline)?style.outlineWidth:meta.outlinePixels??0);
    const aura=auraStrength(mesh);
    // hero: a share of her line (1), not a width of its own.
    effect?.setFloat('outlinePixels',(hero?1:exteriorInkPixels(mesh,cssPixels))*(1+AURA.line*aura));
    // heroLineAdd: css pixels more than hers (Elena's turn, v03/elena-turn-ink.js).
    // Elena's reference line (PERSON_LOOK.outlinePixels = 0.6): scale in render pixels normalized to a
    // 720p+ reference viewport so S23, iPhone and PC draw consistent outlines at dialogue and walking
    // distances without vHeroThin crushing mobile outlines or thermal DPR scaling fading them out.
    if(hero){
      const elenaShare=meta.outlinePixels>0?meta.outlinePixels/.6:1;
      const baseCss=Math.max(0,(.95*elenaShare+fUserDelta)*fHw+(meta.heroLineAdd??0));
      effect.setFloat3('heroLine',baseCss,fMetresCss,fFloorCss);
      // heroLineMost: css pixels her line never passes, however near the picture is (none has one now); Elena's turn draws its own.
      effect.setFloat('heroMost',meta.heroLineAdd===undefined?meta.heroLineMost??1e3:1e3);
    }
    effect?.setFloat2('outlineViewport',fCssW,fCssH);
    effect?.setFloat('outlineOpacity',mesh.visibility*inkStrength());
    // The shared hull binds the current mesh's ink, including NPC and ground-loot colours.
    // A blessed one's ink turns to gold (character-aura.js): the same line, no other draw.
    const ink=meta.outlineTint ?? inkColor;
    effect?.setColor3?.('outlineColor',aura>0?auraInk(auraLine,ink,aura,auraPhase(mesh)):ink);
    const source = mesh.parent ?? mesh._masterMesh?.parent;
    // This witch's pale body supplies the damage flash. Whitening its outline
    // at the same time erases the contrast exactly when the attack connects.
    const caveWitch=group==='mourning'&&scene.metadata?.caveFogRuntime?.world?.edition==='moonforest-0.4';
    if(exterior===true){
      // Whole-body stencil would also mask a foreground hand against another
      // limb. Opaque skin already writes depth: reject the hand's own surface
      // with a small gap, while the farther limb still receives its silhouette.
      // The translucent death fade and non-cave appearances retain stencil.
      const opaque=caveWitch&&mesh.visibility===1&&source?.visibility===1&&source.material?.alpha===1
        &&!source.material.disableDepthWrite&&!source.material.needAlphaBlendingForMesh(source)&&fProj15===0;
      material.stencil.func=material.stencil.backFunc=opaque?Constants.ALWAYS:Constants.NOTEQUAL;
      effect.setFloat2('mourningDepthBias',opaque?.035:0,-fProj14);
    }
    if(painted){
      effect.setFloat2('mourningDepthBias',fProj15===0?meta.inkGap??PAINTED_INK_GAP:0,-fProj14);
    }
    effect?.setFloat('hitFlash',!caveWitch&&source&&(source.renderOverlay||source.metadata?.elenaInlineFlash)?Math.max(0,source.overlayAlpha):0); // below zero: her veins (elena-style.js), not a flash
  }));
  cache.set(kind, material);
  return material;
}

// The same hull geometry, pass, colour and per-mesh fade uniforms. Share one
// stencil variant for enemies; never mutate player/NPC or Mourning ink.
export function prepareEnemyExteriorOutline(mesh){
  if(!isRuntimeOutline(mesh)||mesh.parent?.metadata?.mourningReferenceLook)return false;
  // The Fallen Saint of 0.4 wears a person's ink (applyNpcLook), Elena's own line on every lock and fold. It was taken from her here and only her outer
  // edge was left (user 2026-12-28: "테두리가 엘레나랑 너무 차이남"): she keeps it while she lives and changes it where the fade begins.
  const living=mesh.material?.name==='moonforest-character-outline-painted-hero-exterior'?mesh.material:null;
  if(!living)mesh.material=outlineMaterial(mesh.getScene(),'enemy');
  mesh.metadata={...mesh.metadata,enemyFadeExterior:true,...(living?{livingInk:living}:{})};return true;
}
export function wearEnemyFadeInk(mesh,fading){
  const living=mesh.metadata?.livingInk;if(!living||mesh.isDisposed?.())return false;
  mesh.material=fading?outlineMaterial(mesh.getScene(),'enemy'):living;return true;
}

export const OUTLINE_FAR_DISTANCE=32;
// Far outlines are drawn by default again (2026-11-19); the settings switch
// turns the 32 m cut back on. Shells are actors' own meshes and leave this set
// when they are disposed.
const farOutlineShells=new Set();let farOutlines=true;
export function setFarOutlinesEnabled(value){
  value=!!value;if(value===farOutlines)return;farOutlines=value;
  for(const shell of farOutlineShells){if(shell.isDisposed()){farOutlineShells.delete(shell);continue;}if(value)shell.removeLODLevel(null);else shell.addLODLevel(OUTLINE_FAR_DISTANCE,null);}
}
export function attachCharacterOutlines(asset, kind, {skipBoneProof=false,deferCameraCulling=false}={}) {
  const added = [];
  for (const source of [...asset.meshes]) {
    if (!source.getTotalVertices?.() || isRuntimeOutline(source) || /outline/i.test(source.name)) continue;
    // The r9 mouth is an interior surface collapsed to a point while closed.
    // Inflating its normals would add a black mark to the unchanged resting face.
    if (/Lament_Mouth_Interior/.test(source.name)) continue;
    let profile = kind;
    if (kind === 'warrior') {
      profile = source.metadata?.warriorScabbard === true
        ? 'sword'
        : { Golden_Oathblade: 'sword', Bunnyguard_Shield: 'shield' }[source.name];
      if (!profile) continue;
    }
    if (!widths[profile] || !source.isVerticesDataPresent(VertexBuffer.NormalKind)) continue;
    if (source.getChildMeshes(true).some(isRuntimeOutline)) continue;
    if(kind!=='warrior'&&!skipBoneProof)trimEmptyBoneSlots(source);
    orderCharacterInkAfterSurfaces(source.getScene(),source.renderingGroupId);
    const shell = cloneOutlineMesh(source,`${source.name} / silhouette`);
    // The parent supplies the source's entire animated transform. Copy only its skin bind pose.
    shell.position.setAll(0); shell.rotation.setAll(0);
    shell.rotationQuaternion = Quaternion.Identity(); shell.scaling.setAll(1);
    shell.setPivotMatrix(Matrix.Identity());
    shell.updatePoseMatrix(source.getPoseMatrix());
    shell.skeleton = source.skeleton;
    shell.morphTargetManager = source.morphTargetManager;
    shell.numBoneInfluencers = source.numBoneInfluencers;
    shell.computeBonesUsingShaders = source.computeBonesUsingShaders;
    const mourning=source.metadata?.mourningReferenceLook===true;
    const saintOutline=kind==='elena'&&!mourning;
    const weaponOutline=profile==='sword'||profile==='shield';
    shell.metadata = { moonforestOutline: true, outlineWidth: widths[profile], ...(pixelProfiles.has(profile)?{outlinePixels:weaponOutline?0.04:.5}:{}),...(weaponOutline?{weaponOutline:true}:{}),...(saintOutline?{saintOutline:true}:{}),...(source.metadata?.characterStyleOverrideGroup?{characterStyleOverrideGroup:source.metadata.characterStyleOverrideGroup}:{}) };
    const exteriorOnly = source.metadata?.exteriorInkOnly === true;
    if(exteriorOnly)configureCharacterExteriorStencil(source.material,null,PET_STENCIL_BIT);
    shell.material = outlineMaterial(source.getScene(),exteriorOnly?'pet':mourning||(source.metadata?.fullInk===true?'painted':false),source.metadata?.inkMore??null);
    shell.isPickable = false; shell.checkCollisions = false; shell.receiveShadows = false;
    shell.renderOutline = false; shell.renderOverlay = false;
    shell.alwaysSelectAsActiveMesh = source.alwaysSelectAsActiveMesh;
    shell.visibility = source.visibility; shell.isVisible = source.isVisible;
    // With the switch off, the extra hull pass is dropped beyond this distance
    // (the ink is thin there). The player's own outline (including new Rika) always stays.
    if(kind!=='warrior'&&source.metadata?.moonforestPlayerFlash!==true){farOutlineShells.add(shell);shell.onDisposeObservable.addOnce(()=>farOutlineShells.delete(shell));if(!farOutlines)shell.addLODLevel(OUTLINE_FAR_DISTANCE,null);}
    // 0.3: the hull keeps half its triangles over the body's own vertex buffers.
    // Keep full silhouette fidelity on Fallen Saint Elena so hood/hair ink never breaks.
    if(simplifierAvailable()&&!saintOutline&&source.metadata?.fullInk!==true)simplifySharedShell(shell,{ratio:.5,error:.01});
    if(kind==='warrior')registerCharacterInk(shell,'player');
    else if(kind==='bear'||kind==='goblin'||kind==='chapter-foe'||kind==='elena'||kind==='wolf')registerCharacterInk(shell,mourning?'mourning':'boss');
    added.push(shell);
  }
  asset.meshes.push(...added);
  if(kind==='elena'&&!deferCameraCulling)prepareMourningCameraCulling(asset);
  return added;
}
export async function attachCharacterOutlinesAsync(asset,kind,preparation){
  const added=[];
  for(const source of [...asset.meshes]){
    if(!source.getTotalVertices?.()||isRuntimeOutline(source)||/outline/i.test(source.name)||/Lament_Mouth_Interior/.test(source.name))continue;
    if(kind!=='warrior')await trimEmptyBoneSlotsAsync(source,preparation);
    const shells=await preparation.step('outline:'+source.name,()=>attachCharacterOutlines({meshes:[source]},kind,{skipBoneProof:true,deferCameraCulling:true}));
    // Commit every completed shell before the next yield. Cancelled jobs resume
    // without orphan clones, duplicate silhouettes or another morph manager.
    asset.meshes.push(...shells);added.push(...shells);
  }
  if(kind==='elena')await prepareMourningCameraCullingAsync(asset,preparation);
  return added;
}
