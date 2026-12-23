import {Color3,Matrix,ShaderMaterial,Texture,VertexBuffer} from '@babylonjs/core';
import {BindBonesParameters,BindFogParameters} from '@babylonjs/core/Materials/materialHelper.functions.js';
import {canInlineHitFlash} from './hit-feedback.js';
import {characterStyleFor} from './character-style.js';
import {CHARACTER_STYLE_DEFAULTS} from './character-style-settings.js';
import {configureCharacterExteriorStencil} from './character-ink-stencil.js';
import {registerNpcInteriorInk} from './character-interior-ink.js';
import {CAVE_FOG_GLSL} from './cave-fog-cover.js';
import {bindCaveFogMaterial,caveFogFallback,readyShaderEffect} from './cave-fog-binding.js';
import '@babylonjs/core/Shaders/ShadersInclude/fogVertexDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/fogVertex.js';
import '@babylonjs/core/Shaders/ShadersInclude/fogFragmentDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/fogFragment.js';

// The dark she rises out of in her turn (v03/elena-turn-cut.js): x how dark 0..1, y..z the heights in the world between which the
// light gives way to it. All zero outside that cut: her approved colour comes out bit for bit.
const night=new Float32Array(4);
// below: what is left of the dark under that height.
export function setMourningNight(amount=0,from=0,to=1,below=0){night[0]=amount;night[1]=from;night[2]=Math.max(from+.01,to);night[3]=Math.min(amount,below);}
export const MOURNING_REFERENCE_LOOK=Object.freeze({...CHARACTER_STYLE_DEFAULTS.mourning,pbr:false});
const vertexSource=`precision highp float;
attribute vec3 position;attribute vec3 normal;
#ifdef HASPAINTMAP
attribute vec2 uv;
#endif
uniform mat4 world,view,viewProjection,paintMatrix;
varying vec3 paintNormal;varying vec2 paintUV;varying vec3 paintPosition;
#ifdef VERTEXCOLOR
attribute vec4 color;varying vec4 paintColor;
#endif
#include<fogVertexDeclaration>
#include<bonesDeclaration>
#include<morphTargetsVertexGlobalDeclaration>
#include<morphTargetsVertexDeclaration>[0..maxSimultaneousMorphTargets]
void main(){
 vec3 positionUpdated=position;vec3 normalUpdated=normal;
 #include<morphTargetsVertexGlobal>
 #include<morphTargetsVertex>[0..maxSimultaneousMorphTargets]
 mat4 finalWorld=world;
 #include<bonesVertex>
 vec4 worldPos=finalWorld*vec4(positionUpdated,1.);
 paintPosition=worldPos.xyz;paintNormal=normalize(mat3(finalWorld)*normalUpdated);
 #ifdef HASPAINTMAP
 paintUV=(paintMatrix*vec4(uv,1.,0.)).xy;
 #else
 paintUV=vec2(0.);
 #endif
 #ifdef VERTEXCOLOR
 paintColor=color;
 #endif
 #include<fogVertex>
 gl_Position=viewProjection*worldPos;
}`;
const fragmentSource=`precision highp float;
varying vec3 paintNormal;varying vec2 paintUV;varying vec3 paintPosition;
#ifdef VERTEXCOLOR
varying vec4 paintColor;
#endif
uniform sampler2D paintSampler;uniform vec3 paintBase;
uniform float paintHasMap,paintHardwareSRGB,paintExposure,paintOpacity,paintHitFlash,paintCrisp;uniform vec4 paintNight;
#include<fogFragmentDeclaration>
${CAVE_FOG_GLSL}
vec3 paintToLinear(vec3 x){return mix(x/12.92,pow((x+.055)/1.055,vec3(2.4)),step(vec3(.04045),x));}
vec3 paintToSRGB(vec3 x){return mix(x*12.92,1.055*pow(max(x,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),x));}
vec3 paintCas(sampler2D s,vec2 uv,vec3 c,float bias,float amount){
 #if __VERSION__ >= 300 || defined(GL_OES_standard_derivatives)
 if(amount<=.001)return c;
 vec2 dx=clamp(dFdx(uv),vec2(-.0075),vec2(.0075))*.75;
 vec2 dy=clamp(dFdy(uv),vec2(-.0075),vec2(.0075))*.75;
 float step2=dot(dx,dx)+dot(dy,dy);
 if(step2<1e-11)return c;
 float seamGuard=1.-smoothstep(.00025,.0012,step2);
 if(seamGuard<=.001)return c;
 vec3 n=texture2D(s,uv-dy,bias).rgb;
 vec3 u=texture2D(s,uv+dy,bias).rgb;
 vec3 l=texture2D(s,uv-dx,bias).rgb;
 vec3 r=texture2D(s,uv+dx,bias).rgb;
 vec3 mn=min(c,min(min(n,u),min(l,r)));
 vec3 mx=max(c,max(max(n,u),max(l,r)));
 vec3 amp=sqrt(clamp(min(mn,1.-mx)/max(mx,vec3(.0001)),0.,1.));
 vec3 w=-amp*(amount*seamGuard);
 vec3 outRgb=(c+(n+u+l+r)*w)/max(vec3(.0001),1.+4.*w);
 return clamp(outRgb,mn*.92,min(vec3(1.),mx*1.08));
 #else
 return c;
 #endif
}
void main(){
 vec4 texel=vec4(1.);
 float mipBias=-.65*paintCrisp;
 if(paintHasMap>.5){
  texel=texture2D(paintSampler,paintUV,mipBias);
  if(paintCrisp>.01)texel.rgb=paintCas(paintSampler,paintUV,texel.rgb,mipBias,.175*paintCrisp);
 }
 vec3 base=paintHasMap>.5&&paintHardwareSRGB<.5?paintToLinear(texel.rgb):texel.rgb;
 base*=paintBase;float alpha=texel.a*paintOpacity;
 #ifdef VERTEXCOLOR
 base*=paintColor.rgb;alpha*=paintColor.a;
 #endif
 // Approved unbanded painted albedo: exposure in linear colour, then exact sRGB.
 // On 0.3 (paintCrisp=1), add soft highlight shoulder + gentle form shading so white hair/gown keep fine creases.
 vec3 rawLit=clamp(base*paintExposure,0.,1.);
 vec3 softLit=max(base*paintExposure,vec3(0.))*(.93+.10*clamp(normalize(paintNormal).y*.65+.35,0.,1.));
 vec3 over=max(softLit-vec3(.62),vec3(0.));
 vec3 toned=clamp(min(softLit,vec3(.62))+.38*(over/(over+vec3(.38))),0.,1.);
 vec4 color=vec4(paintToSRGB(mix(rawLit,toned,paintCrisp)),alpha);
 if(paintNight.x>0.){
  // In the dark only the moon draws her: two painted steps on the sides turned to it, violet dark on the others.
  float moon=dot(normalize(paintNormal)*(gl_FrontFacing?1.:-1.),vec3(-.3401,.8602,.3801));
  vec3 shade=mix(mix(vec3(.15,.10,.24),vec3(.42,.38,.60),smoothstep(-.12,-.02,moon)),vec3(.90,.89,1.02),smoothstep(.40,.50,moon));
  color.rgb*=mix(vec3(1.),shade,mix(paintNight.w,paintNight.x,smoothstep(paintNight.y,paintNight.z,paintPosition.y)));
 }
 #include<fogFragment>
 color.rgb=mix(color.rgb,vec3(1.),paintHitFlash);
 color.rgb=caveFogShadeSurface(color.rgb,paintPosition,0.);
 gl_FragColor=color;
}`;

// Shared immutable paint/texture resources; independent rigs and fade uniforms.
// ShaderMaterial retains the reviewed colour pipeline without PBR reflections.
const paints=new WeakMap();
function paintMaterial(source,scene){
  let cache=paints.get(scene);if(!cache){cache=new Map();paints.set(scene,cache);scene.onDisposeObservable.addOnce(()=>paints.delete(scene));}
  if(cache.has(source))return cache.get(source);
  const texture=source.albedoTexture??source.diffuseTexture??null;
  if(texture){
    texture.updateSamplingMode?.(Texture.TRILINEAR_SAMPLINGMODE);
    texture.anisotropicFilteringLevel=Math.min(8,scene.getEngine?.()?.getCaps?.()?.maxAnisotropy??8);
  }
  const material=new ShaderMaterial('mourning-reference-'+source.name,scene,{vertexSource,fragmentSource},{attributes:texture?['position','normal','uv']:['position','normal'],defines:texture?['#define NORMAL','#define HASPAINTMAP']:['#define NORMAL'],uniforms:['world','view','viewProjection','paintMatrix','paintBase','paintHasMap','paintHardwareSRGB','paintExposure','paintOpacity','paintHitFlash','paintCrisp','paintNight','vFogInfos','vFogColor','caveFogRect','caveFogActive','caveFogOrigin'],samplers:['paintSampler','caveFogMap']});
  material.backFaceCulling=false;material.disableDepthWrite=false;material.alpha=source.alpha??1;
  material.setColor3('paintBase',(source.albedoColor??source.diffuseColor??Color3.White()).clone());
  const isV03=()=>scene.metadata?.gameplayV03===true||scene.metadata?.caveFogRuntime?.world?.edition==='moonforest-0.4';
  material.setFloat('paintHasMap',texture?1:0);material.setFloat('paintOpacity',material.alpha);material.setFloat('paintExposure',MOURNING_REFERENCE_LOOK.brightness);material.setFloat('paintHitFlash',0);material.setFloat('paintCrisp',isV03()?1:0);
  material.setMatrix('paintMatrix',texture?.getTextureMatrix?.()??Matrix.Identity());material.setTexture('paintSampler',texture??caveFogFallback(scene));
  material.metadata={moonforestMonsterToon:true,mourningReferenceLook:true,pbr:false,originalTexture:texture?.name??null};
  configureCharacterExteriorStencil(material);bindCaveFogMaterial(scene,material);
  material.onBindObservable.add(mesh=>{
    const effect=readyShaderEffect(material._activeEffect??material.getEffect());if(!effect)return;
    BindBonesParameters(mesh,effect);BindFogParameters(scene,mesh,effect);bindCaveFogMaterial(scene,material,effect);
    effect.setFloat('paintExposure',characterStyleFor(mesh).brightness);
    effect.setFloat('paintOpacity',material.alpha*mesh.visibility);
    effect.setFloat('paintHitFlash',canInlineHitFlash(mesh)?mesh.overlayAlpha??0:0);
    effect.setFloat('paintCrisp',isV03()?1:0);effect.setFloat4('paintNight',night[0],night[1],night[2],night[3]);
    effect.setFloat('paintHardwareSRGB',texture?.getInternalTexture?.()?._useSRGBBuffer?1:0);
    if(texture){effect.setTexture('paintSampler',texture);effect.setMatrix('paintMatrix',texture.getTextureMatrix());}
  });
  cache.set(source,material);return material;
}

export function applyMourningElenaLook(asset,actor,config){
  for(const mesh of asset.meshes){
    if(!mesh.getTotalVertices?.()||mesh.metadata?.moonforestOutline||!mesh.material)continue;
    if(!mesh.material.metadata?.mourningReferenceLook)mesh.material=paintMaterial(mesh.material,mesh.getScene());
    mesh.metadata={...mesh.metadata,characterStyleGroup:'mourning',mourningReferenceLook:true,elenaInlineFlash:true};
    // One scene-wide normal/depth pass, shared with existing NPCs. Getters keep
    // settings live; fading corpses lose internal ink at the same eased rate.
    if(mesh.name!=='Lament_Mouth_Interior'&&mesh.isVerticesDataPresent(VertexBuffer.NormalKind))registerNpcInteriorInk(mesh,{root:actor,height:config.height??3.2,baseScale:config.scale,look:{get interior(){return characterStyleFor(mesh).internal;},get interiorStrength(){return characterStyleFor(mesh).internalStrength*mesh.visibility;}}});
  }
}
