import {Constants,MaterialPluginBase,RawTexture,Texture,Vector4} from '@babylonjs/core';
import {getCavePaintLight,caveRockPaintReceiver,CAVE_PAINT_LIGHT_CONFIG as CONFIG} from './cave-painted-light.js';
import {caveFogFallback,readyShaderEffect} from './cave-fog-binding.js';
import {CAVE_PLAYER_FILL,CAVE_PLAYER_FILL_GLSL} from './cave-player-fill.js';
import {arenaLight} from './v03/cave-arena-light.js';
import {CAVE_NEW} from './v03/cave-new/switch.js';
import {paintedMap} from './v03/cave-new/paint-map.js';

const INACTIVE_PAINT_PLAYER=new Vector4(0,0,0,0);

export const CAVE_PAINT_UNIFORMS=['cavePaintRect','cavePaintActive','cavePaintPlayer','cavePaintForward'];
export const CAVE_PAINT_SAMPLERS=['cavePaintLightMap'];
export const CAVE_PAINT_LIGHT_GLSL=`
#ifndef CAVE_PAINT_LIGHT_DEFINED
#define CAVE_PAINT_LIGHT_DEFINED
uniform sampler2D cavePaintLightMap;
uniform vec4 cavePaintRect;
uniform float cavePaintActive;
uniform vec4 cavePaintPlayer;uniform vec4 cavePaintForward;
#ifndef CAVE_FOG_STATE_DEFINED
#ifdef MOONFOREST_CAVE_OPEN_VISTA
float caveFogLanternVisibility(vec3 p){return 1.;}
#else
float caveFogLanternVisibility(vec3 p);
#endif
#endif
${CAVE_PLAYER_FILL_GLSL}
vec4 cavePaintSample(vec3 p){
 vec2 uv=clamp((p.xz-cavePaintRect.xy)/cavePaintRect.zw,vec2(0.),vec2(1.));
 return texture2D(cavePaintLightMap,uv);
}
float cavePaintFloorHeight(vec4 light){return ${CONFIG.floorMin.toFixed(1)}+light.a*${(CONFIG.floorMax-CONFIG.floorMin).toFixed(1)};}
vec3 cavePaintFactorFromSample(vec3 p,vec4 light){
 if(cavePaintActive<.5)return vec3(1.);
 float floorHeight=cavePaintFloorHeight(light);
 float heightFactor=1.-${(1-CONFIG.heightMinimum).toFixed(4)}*smoothstep(${CONFIG.heightStart.toFixed(2)},${CONFIG.heightEnd.toFixed(1)},max(0.,p.y-floorHeight));
 vec3 staticFactor=light.rgb*heightFactor;
 vec3 toPlayer=p-cavePaintPlayer.xyz;
 // In particular, distant roofs need no moving-light visibility lookup at all.
 if(cavePaintPlayer.w<.5||dot(toPlayer,toPlayer)>=${(CAVE_PLAYER_FILL.range**2).toFixed(2)})return staticFactor;
 // Both contributions are linear illumination factors. The lantern can only
 // lift current non-opaque cells only. The first wall retains its existing
 // static light/surface colour, while its conservative cell adds no lantern.
 return max(staticFactor,cavePlayerFillFactor(p,caveFogLanternVisibility(p)));
}
vec3 cavePaintFactor(vec3 p){
 if(cavePaintActive<.5)return vec3(1.);
 return cavePaintFactorFromSample(p,cavePaintSample(p));
}
#endif
`;
const functions=CAVE_PAINT_LIGHT_GLSL.replace('uniform vec4 cavePaintRect;','').replace('uniform float cavePaintActive;','').replace('uniform vec4 cavePaintPlayer;uniform vec4 cavePaintForward;','');
const openVistaFunctions=functions.replace('#ifdef MOONFOREST_CAVE_OPEN_VISTA\nfloat caveFogLanternVisibility(vec3 p){return 1.;}\n#else\nfloat caveFogLanternVisibility(vec3 p);\n#endif','float caveFogLanternVisibility(vec3 p){return 1.;}');

export function buildV03SanctuaryLightBytes(map,{arena=true}={}){
  const src=map.data,out=new Uint8Array(src.length),rgb=[0,0,0],w=map.width,h=map.height,[rx,rz,rw,rh]=map.rect;
  const clamp01=v=>v<0?0:v>1?1:v;
  const smooth=(a,b,x)=>{const t=clamp01((x-a)/(b-a));return t*t*(3-2*t);};
  for(let row=0;row<h;row++)for(let col=0;col<w;col++){
    const x=rx+(col+.5)*rw/w,z=rz+(row+.5)*rh/h,i=(row*w+col)*4;
    // Start from existing baked wall-shadowed lantern light, then calibrate in LINEAR
    // light space for the 0.3 "Sunken Moonlit Catacomb" palette (0 extra runtime lights!).
    // Keeping linear values balanced (0.085..0.50) ensures PBR 3D arches/columns and
    // gamma-matched terrain walls converge to rich moonlit slate instead of chalky white vs black.
    let r=src[i]/255,g=src[i+1]/255,b=src[i+2]/255;
    // 1) Deep wet moonlit-slate ambient base (sRGB after rock*1.15^0.4545 -> ~46..68/255)
    r=Math.max(r*.58,.085);g=Math.max(g*.58,.115);b=Math.max(b*.62,.195);
    // 2) Central open-oculus silver-cyan moonlight + entry & east overlook turquoise bounce
    const moonCenter=1-smooth(0,28,Math.hypot(x+10,z-7));
    const moonEntry=1-smooth(0,19,Math.hypot(x+40,z-40));
    const moonEast=1-smooth(0,18,Math.hypot(x-7,z-27));
    const moon=Math.max(moonCenter,moonEntry*.88);
    r=Math.max(r,.085+.135*moon);g=Math.max(g,.115+.205*moon+.095*moonEast);b=Math.max(b,.195+.285*moon+.110*moonEast);
    // 3) Saint's Refuge (-30, 19): warm golden candlelight pool contrasting cool blue stone
    const refuge=1-smooth(0,13,Math.hypot(x+30,z-19));
    if(refuge>0){r=r+(.52-r)*refuge*.72;g=g+(.35-g)*refuge*.64;b=b+(.16-b)*refuge*.56;}
    // 4) Alchemy Laboratory (-35, -18): eerie amethyst-violet ritual glow
    const lab=1-smooth(0,13.5,Math.hypot(x+35,z+18));
    if(lab>0){r=r+(.28-r)*lab*.64;g=g+(.16-g)*lab*.52;b=b+(.48-b)*lab*.74;}
    // 5) Cathedral of Sorrow Boss Arena (29, -30): solemn moonlit indigo-violet cathedral illumination
    const boss=1-smooth(0,23,Math.hypot(x-29,z+30));
    if(boss>0){r=r+(.26-r)*boss*.62;g=g+(.20-g)*boss*.52;b=b+(.46-b)*boss*.74;}
    // 6) Sacred golden-amethyst glow radiating from the Resurrection Altar (29, -39.5)
    const altarGlow=1-smooth(0,11.5,Math.hypot(x-29,z+39.5));
    if(altarGlow>0){r=Math.max(r,.48*altarGlow);g=Math.max(g,.34*altarGlow);b=Math.max(b,.52*altarGlow);}
    // 7) The boss ring's own shape: moonlit circle, dark band, warm mouths, cold altar (v03/cave-arena-light.js)
    if(arena){rgb[0]=r;rgb[1]=g;rgb[2]=b;arenaLight(x,z,rgb);r=rgb[0];g=rgb[1];b=rgb[2];}
    out[i]=Math.round(clamp01(r)*255);out[i+1]=Math.round(clamp01(g)*255);out[i+2]=Math.round(clamp01(b)*255);out[i+3]=src[i+3];
  }
  return out;
}

export class CavePaintLightRuntime{
 constructor(world){
  this.world=world;this.disposed=false;this.shaderDisposals=new Map();this.forward=new Vector4(0,0,1,0);this.map=CAVE_NEW?paintedMap():getCavePaintLight(world.terrain,{receiverAt:caveRockPaintReceiver});this.rect=new Vector4(...this.map.rect);this.inactivePlayer=new Vector4(0,0,0,0);
  const data=world.gameplayV03&&!CAVE_NEW?buildV03SanctuaryLightBytes(this.map):this.map.data;
  this.texture=new RawTexture(data,this.map.width,this.map.height,Constants.TEXTUREFORMAT_RGBA,world.scene,false,false,Texture.BILINEAR_SAMPLINGMODE,Constants.TEXTURETYPE_UNSIGNED_BYTE);
  this.texture.name='cave-static-painted-light';this.texture.gammaSpace=false;this.texture.wrapU=this.texture.wrapV=Texture.CLAMP_ADDRESSMODE;
  this.texture.anisotropicFilteringLevel=1;
  world.scene.metadata={...world.scene.metadata,cavePaintLighting:this};
  this.sceneDispose=world.scene.onDisposeObservable.addOnce(()=>this.dispose());
 }
 bind(material,effect=null){
  if(this.disposed){bindCavePaintLight(material,this.world,effect);return;}
  if(!this.shaderDisposals.has(material))this.shaderDisposals.set(material,material.onDisposeObservable?.addOnce(()=>this.shaderDisposals.delete(material)));
  material.setTexture('cavePaintLightMap',this.texture);material.setVector4('cavePaintRect',this.rect);material.setFloat('cavePaintActive',1);
  const player=this.world.caveFog?.playerView,forward=this.world.caveFog?.playerForward??this.forward;material.setVector4('cavePaintPlayer',player??this.inactivePlayer);material.setVector4('cavePaintForward',forward);
  effect=readyShaderEffect(effect);if(!effect)return;
  effect.setTexture('cavePaintLightMap',this.texture);effect.setVector4('cavePaintRect',this.rect);effect.setFloat('cavePaintActive',1);
  effect.setVector4('cavePaintPlayer',player??this.inactivePlayer);effect.setVector4('cavePaintForward',forward);
 }
 inspect(){return {bytes:this.map.data.byteLength,width:this.map.width,height:this.map.height,emitters:this.map.emitters.length,additionalLights:0,additionalShadowPasses:0,frameUploads:0,disposed:this.disposed};}
 dispose(){
  if(this.disposed)return;this.disposed=true;this.world.scene.onDisposeObservable.remove(this.sceneDispose);
  for(const [material,observer]of this.shaderDisposals){material.onDisposeObservable?.remove(observer);if(!this.world.scene.isDisposed&&material._textures?.cavePaintLightMap===this.texture)bindCavePaintLight(material,this.world);}
  this.shaderDisposals.clear();this.texture.dispose();
  if(this.world.scene.metadata?.cavePaintLighting===this)this.world.scene.metadata.cavePaintLighting=null;
 }
}

export class CavePaintLightShade extends MaterialPluginBase{
 constructor(material,{ground=false,openVista=false}={}){super(material,'CavePaintLight',400,{MOONFOREST_CAVE_PAINT_LIGHT:true,MOONFOREST_CAVE_PAINT_GROUND:ground,MOONFOREST_CAVE_OPEN_VISTA:openVista},true,false);this.doNotSerialize=true;this.ground=ground;this.openVista=openVista===true;this.active=true;this.registerForExtraEvents=true;this._enable(true);}
 getClassName(){return 'MoonforestCavePaintLightShade';}
 prepareDefines(defines){defines.MOONFOREST_CAVE_OPEN_VISTA=this.openVista===true;}
 getSamplers(samplers){samplers.push('cavePaintLightMap');}
 getUniforms(){return {ubo:[{name:'cavePaintRect',size:4,type:'vec4'},{name:'cavePaintActive',size:1,type:'float'},{name:'cavePaintPlayer',size:4,type:'vec4'},{name:'cavePaintForward',size:4,type:'vec4'}],fragment:'uniform vec4 cavePaintRect;uniform float cavePaintActive;uniform vec4 cavePaintPlayer;uniform vec4 cavePaintForward;'};}
 hardBindForSubMesh(buffer){
  const scene=this._material.getScene(),runtime=scene.metadata?.cavePaintLighting,active=this.active&&runtime&&!runtime.disposed;
  buffer.setTexture('cavePaintLightMap',active?runtime.texture:caveFogFallback(scene));buffer.updateFloat('cavePaintActive',active?1:0);
  if(active)buffer.updateFloat4('cavePaintRect',runtime.rect.x,runtime.rect.y,runtime.rect.z,runtime.rect.w);
  const player=active?scene.metadata?.caveFogRuntime?.playerView:null;
  buffer.updateFloat4('cavePaintPlayer',player?.x??0,player?.y??0,player?.z??0,player?.w??0);
  const forward=active?scene.metadata?.caveFogRuntime?.playerForward:null;buffer.updateFloat4('cavePaintForward',forward?.x??0,0,forward?.z??1,0);
 }
 getCustomCode(type){
  if(type!=='fragment')return null;
  if(this.openVista){
   return {
    CUSTOM_FRAGMENT_DEFINITIONS:openVistaFunctions,
    CUSTOM_FRAGMENT_BEFORE_FOG:this.ground?`
if(cavePaintActive>.5){
 vec3 cLit=cavePaintFactor(vPositionW);
 float cCliff=0.0;
 #ifdef NORMAL
 cCliff=1.0-smoothstep(.42,.86,abs(normalW.y));
 #endif
 // Unify sRGB terrain cliffs with PBR 3D cave rocks (matching PBR's 1.08 contrast S-curve
 // darkening at dark midtones) and identical 26..118m moonlit navy mist so canyon walls and
 // 3D arches/columns lock 1:1 in brightness and hue.
 vec3 cWallCol=pow(max(color.rgb*cLit*.56,vec3(0.)),vec3(.454545));
 vec3 cFloorCol=color.rgb*pow(max(cLit*.96,vec3(0.)),vec3(.454545));
 color.rgb=mix(cFloorCol,cWallCol,cCliff*.92);
 float cHaze=smoothstep(26.,118.,length(vPositionW-vEyePosition.xyz));
 color.rgb=mix(color.rgb,vec3(.032,.056,.145),cHaze*.88);
}`:'',
    CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:this.ground?'':`
if(cavePaintActive>.5){
 finalDiffuse*=cavePaintFactor(vPositionW);
 float cHaze=smoothstep(26.,118.,length(vPositionW-vEyePosition.xyz));
 finalDiffuse=mix(finalDiffuse,vec3(.00045,.00155,.0124),cHaze*.88);
}`,
   };
  }
  return {CUSTOM_FRAGMENT_DEFINITIONS:functions,CUSTOM_FRAGMENT_BEFORE_FOG:this.ground?'color.rgb*=cavePaintFactor(vPositionW);':'',CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:this.ground?'':'finalDiffuse*=cavePaintFactor(vPositionW);'};
 }
}

export function bindCavePaintLight(material,world,effect=null){
 const runtime=world.scene.metadata?.cavePaintLighting;
 if(runtime&&!runtime.disposed){runtime.bind(material,effect);return;}
 const fallback=caveFogFallback(world.scene);material.setTexture('cavePaintLightMap',fallback);material.setFloat('cavePaintActive',0);material.setVector4('cavePaintPlayer',INACTIVE_PAINT_PLAYER);
 effect=readyShaderEffect(effect);if(effect){effect.setTexture('cavePaintLightMap',fallback);effect.setFloat('cavePaintActive',0);effect.setFloat4('cavePaintPlayer',0,0,0,0);}
}
