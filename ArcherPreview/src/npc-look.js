import {applyCharacterSurfaceStyle,registerCharacterInk} from './character-style.js';
import {isRuntimeOutline,outlineMaterial} from './character-outlines.js';
import {inkScreenFadeEnabled} from './character-ink-shaders.js';
import {MaterialPluginBase} from '@babylonjs/core/Materials/materialPluginBase.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {registerNpcInteriorInk} from './npc-interior-ink.js';
import {AIR_CODE} from './character-air.js';

const bounded=(value,min,max,fallback)=>Number.isFinite(value)?Math.max(min,Math.min(max,value)):fallback;
const plugins=new WeakMap();
const npcOutline=new Color3(.028,.022,.030),castOutline=new Color3(.215,.130,.125);
// How far behind (metres) the next surface must lie before a villager's ink draws the edge over it: their locks are broader than Elena's (character-outlines.js PAINTED_INK_GAP).
const CAST_INK_GAP=.008;
// plain (user 2026-12-26 of Jena beside her own model: "원래 정면, 원래 45도가 훨씬 나은데 왜 기괴하게 바꾸는거야?"): the model's paint alone. No tone breaks over the facets of a face, no line
// lies inside a face or between locks: ink only where nothing of the body is behind it, its outer edge.
const PLAIN_INK_GAP=.32;
// A face that is a net of its own: the edge of the jaw over the throat, none of the nose over the cheek.
const FACE_INK_GAP=.025;
const careOff=()=>globalThis.moonforestFaceCare===false||/[?&]faces=old\b/.test(globalThis.location?.search??'');
// One look for every person of the story (user 2026-12-28: "엘레나 기준으로 맞춰줘. 통일감때문에 중요한 부분임."): the apprentice's own shade, line and brightness (v03/cast-direct.js PAINTED_LOOK), whatever
// the model's file says. Before, three ways of painting stood side by side: hers and Joachim's, the paint alone (Milona, Jena, Vivian) and three bands of tone (everybody else).
// What still differs is where a line may lie inside the figure (inkGap in applyNpcLook). ?look=old (or globalThis.moonforestOneLook=false before they are loaded) shows them as they were.
export const PERSON_LOOK=Object.freeze({outline:true,outlinePixels:.6,interior:false,interiorStrength:0,brightness:.875,painted:true,ink:Object.freeze([.27,.165,.155])});
// The sheets that were lifted to 1.2 under three bands are painted darker than hers (cheek 185 of 255 beside her 210 at her own .875): their middle band, 1.1, is what one saw of them, and gives 205.
const DARK_PAINT=1.1;
export const oneLook=()=>globalThis.moonforestOneLook??!/[?&]look=old\b/.test(globalThis.location?.search??'');
export function personLook(value={}){
 if(value.painted===true||!oneLook())return value;
 const {plain,even,...own}=value;return {...own,...PERSON_LOOK,brightness:value.brightness===undefined||value.brightness>1?DARK_PAINT:PERSON_LOOK.brightness};
}
// monster-toon.js names its paint after the model's own: …-head-painted-unlit. Until 2026-12-28 the names were looked for without this, and no face or head was ever told from its body here.
const PAINT_NAME=/-painted-unlit$/;
const DEFAULT_NPC_LIGHT=new Vector3(-.35,.65,.75).normalize();
export function npcLookProfile(value={}){return {toon:true,pbr:false,outline:value.outline!==false,outlinePixels:bounded(value.outlinePixels,0,4,.6),interior:value.interior!==false,interiorStrength:bounded(value.interiorStrength,0,1,.25),brightness:bounded(value.brightness,.1,3,1.2),...(Number(value.lineMost)>0?{lineMost:bounded(value.lineMost,0,4,1)}:{}),...(Number(value.inkGap)>0?{inkGap:bounded(value.inkGap,.0005,.32,.012)}:{}),...(Number(value.headGap)>0?{headGap:bounded(value.headGap,.0005,.32,.012)}:{}),...(value.painted===true?{painted:true}:{}),...(value.plain===true?{plain:true,interior:false,interiorStrength:0}:{}),...(value.even===true?{even:true}:{}),...(Array.isArray(value.ink)?{ink:Object.freeze(value.ink.slice(0,3).map(v=>bounded(v,0,1,0)))}:{})};}
// A villager's face, where it is a net of its own (…-face) or a sheet over it (cast-life.js): one tone, between the two lighter ones of the rest of him, and no line within it (user 2026-12-26: the
// tones broke over its facets). Hair, neck and clothes keep theirs. look.even: also a head that is one net with its hair (…-head: Jeffrey), and where the whole body is one net, all of it: the paint
// of those has light and shade of its own.
export const evenLook=look=>look?.toon&&!look.plain&&!look.painted&&!careOff()?{...look,plain:true,interior:false,interiorStrength:0,brightness:look.brightness*.98}:look;
export class NpcToonBands extends MaterialPluginBase{
 constructor(material){super(material,'MoonforestNpcToonBands',336,{MOONFOREST_NPC_TOON:true},true,false);this.doNotSerialize=true;this.registerForExtraEvents=true;this._enable(true);}
 getClassName(){return 'MoonforestNpcToonBands';}
 getUniforms(){return {ubo:[{name:'npcPaint',size:2,type:'vec2'},{name:'npcLightDir',size:4,type:'vec4'}],fragment:'uniform vec2 npcPaint; uniform vec4 npcLightDir;'};}
 hardBindForSubMesh(buffer,_scene,_engine,subMesh){
  const meta=subMesh.getRenderingMesh().metadata,look=meta?.npcLook,forge=meta?.forgeToon===true;
  if(forge){
   const dir=meta.forgeLightDir??DEFAULT_NPC_LIGHT;
   buffer.updateFloat2('npcPaint',2,look?.brightness??1.12);
   buffer.updateFloat4('npcLightDir',dir.x,dir.y,dir.z,meta.forgeHearthGlow??.35);
  }else{
   buffer.updateFloat2('npcPaint',look?look.plain?.6:look.painted?.75:1:0,look?.brightness??1);
   buffer.updateFloat4('npcLightDir',DEFAULT_NPC_LIGHT.x,DEFAULT_NPC_LIGHT.y,DEFAULT_NPC_LIGHT.z,0);
  }
 }
 getCustomCode(type){return type==='fragment'?{CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:`
  if(npcPaint.x>.5){
   float facing=dot(normalize(normalW),normalize(npcLightDir.xyz));
   if(npcPaint.x>1.5){
    // First-person smithy cel-shading: camera-locked hearth key light, crisp anime bands & warm ember bounce.
    float midStep=smoothstep(-.12,.02,facing);
    float hiStep=smoothstep(.42,.54,facing);
    float rim=smoothstep(.58,.90,facing);
    vec3 cel=mix(vec3(.76,.73,.78),vec3(.97,.95,.92),midStep);
    cel=mix(cel,vec3(1.11,1.06,.98),hiStep);
    finalDiffuse=surfaceAlbedo*cel*npcPaint.y+surfaceAlbedo*vec3(.14,.068,.020)*(rim*(.65+.75*npcLightDir.w));
    // forgeHearthGlow below 0: by moonlight alone, wherever it comes from (a told place at night, party/plays): what is turned away from it lies in a cool dark, -w: how much of its paint is left there.
    if(npcLightDir.w<0.){
     float seen=clamp(dot(normalize(normalW),viewDirectionW),0.,1.);
     finalDiffuse=surfaceAlbedo*mix(vec3(.95,.84,1.42)*(-npcLightDir.w),vec3(.90,.88,1.04),.60*smoothstep(-.04,.09,facing)+.40*smoothstep(.30,.42,facing))*npcPaint.y;
     // and against it a thin pale edge (only for whoever looks toward the light)
     finalDiffuse+=vec3(.50,.46,.66)*pow(1.-seen,4.2)*smoothstep(-.30,.12,facing)*smoothstep(-.1,.6,-dot(viewDirectionW,normalize(npcLightDir.xyz)));
    }
   }else if(npcPaint.x<.9){
    // A painted model carries its own light and shade: only the side turned well away is one step darker.
    // plain: not even that, the paint as its painter left it.
    finalDiffuse=surfaceAlbedo*(npcPaint.x<.7?vec3(1.0):mix(vec3(.90,.875,.89),vec3(1.0),smoothstep(-.52,-.30,facing)))*npcPaint.y;
   }else{
    float npcBand=.78+.14*smoothstep(-.10,-.02,facing)+.12*smoothstep(.48,.56,facing);
    finalDiffuse=surfaceAlbedo*npcBand*npcPaint.y;
   }
   // the hour and the weather once more: this paint is laid over what character-style.js gave
   #ifdef MOONFOREST_CHARACTER_STYLE
   ${AIR_CODE}
   #endif
   finalAmbient=vec3(0.0);finalEmissive=vec3(0.0);
  }
 `}:null;}
}
// Per-mesh uniforms, not scene defaults or replacement textures. Geometry,
// skeleton targets and source animation keys remain exactly as loaded.
export function applyNpcLook(asset,value={}, {root,referenceHeight=1.85,baseScale=1,person=!!root}={}){
 const cast=person&&inkScreenFadeEnabled()&&!careOff();
 // Supplied InteriorInk is a normal/depth screen contour, never albedo or
 // triangle-edge derivatives. Keep the older surface-style crease branch off.
 const one=cast&&oneLook()&&value.painted!==true,look=npcLookProfile(one?personLook(value):value),faces=/-face$/,heads=/-(face|head)$/,named=mesh=>{const name=mesh?.material?.name??'';return oneLook()?name.replace(PAINT_NAME,''):name;},parted=asset.meshes.some(mesh=>heads.test(named(mesh))),face=mesh=>{const name=named(mesh);return faces.test(name)||value.even===true&&(parted?heads.test(name):true);},style={outline:look.outline&&look.outlinePixels>0,outlineWidth:look.outlinePixels,internal:false,internalStrength:0,brightness:1};
 applyCharacterSurfaceStyle(asset,'npc');
 // Open cloth (sleeves, shawls, aprons) shows its inside instead of the black
 // outline hull behind it (2026-11-20, user: black shards at sleeves in gestures).
 for(const mesh of asset.meshes)if(mesh.material&&!isRuntimeOutline(mesh)&&mesh.material.backFaceCulling!==false){mesh.material.backFaceCulling=false;if('twoSidedLighting' in mesh.material)mesh.material.twoSidedLighting=true;}
 for(const mesh of asset.meshes){
  const own=cast&&!isRuntimeOutline(mesh)&&face(mesh)?evenLook(look):look;
  mesh.metadata={...mesh.metadata,characterStyleGroup:'npc',npcCharacterStyle:{...style},npcLook:{...own}};
  if(isRuntimeOutline(mesh)){
   mesh.metadata.outlinePixels=look.outlinePixels;
   mesh.metadata.outlineTint=look.ink?new Color3(...look.ink):cast?castOutline:npcOutline;
   if(look.lineMost)mesh.metadata.heroLineMost=look.lineMost;
   // inkGap: a head of its own, as fine as Elena's (cast-direct.js INNKEEPER_LOOK), says itself how near the next surface may lie.
   // one: her cloth's gap (character-outlines.js PAINTED_INK_GAP) where it said none of its own.
   if(cast&&value.painted!==true){const gap=look.inkGap??(value.plain&&!one?PLAIN_INK_GAP:value.plain||face(mesh.parent)?FACE_INK_GAP:one?undefined:CAST_INK_GAP);if(gap)mesh.metadata.inkGap=gap;}
   // headGap: the head alone, on a painted body whose cloth keeps the painted gap (cast-direct.js JOACHIM_LOOK).
   if(look.headGap&&heads.test(named(mesh.parent)))mesh.metadata.inkGap=look.headGap;
   // 0.4 (user 2026-12-24: everybody else's line was heavier than Rika's): their hull takes her line, as wide and as pale as hers at the same
   // distance. A width of its own (.4 to .6 px whatever the distance, in full ink) was two to three times hers in play.
   // cast (0.4, user 2026-12-26: "얼굴 퀄리티 차이가 엘레나랑 다른 캐릭터 사이에 큰 격차가 있음"): a person's ink is Elena's and Joachim's: their brown, and none where a lock lies on the
   // next one. As wide as before. Without it every facet of a villager's hair had a black stroke of its own.
   if(inkScreenFadeEnabled()&&look.outlinePixels>0&&/^moonforest-character-outline(-painted-exterior)?$/.test(mesh.material?.name??''))mesh.material=outlineMaterial(mesh.getScene(),cast||/painted/.test(mesh.material.name)?'painted-hero':'hero',mesh.parent?.metadata?.inkMore??null);
   registerCharacterInk(mesh,'npc');mesh.setEnabled(style.outline);
  }else if(mesh.getTotalVertices?.()>0){
   if(mesh.material?.getClassName()==='PBRMaterial'&&!plugins.has(mesh.material))plugins.set(mesh.material,new NpcToonBands(mesh.material));
   if(root)registerNpcInteriorInk(mesh,{root,look:own,height:referenceHeight,baseScale});
  }
 }
 return look;
}
