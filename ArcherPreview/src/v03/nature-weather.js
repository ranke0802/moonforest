// MoonForest 0.4 GPU ambient & weather particle effects.
//   - Soft radial glow pollen / fireflies: 1 ThinInstance draw call, 0 textures (procedural Gaussian glow, ALPHA_ADD)
//   - Rain streaks + ground splash rings (active only when weather === 'rain'): 2 ThinInstance draw calls, 0 textures
//   - Pure GPU toroidal wrapping around the player: zero per-frame CPU particle loops or allocations.
//   - Automatically hidden inside witch-cave or when nature effects are disabled.
import {Color3,Constants,Mesh,ShaderMaterial,Vector3,Vector4,VertexData} from '@babylonjs/core';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex.js';

const GLOW_VERTEX=`precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 moteSeed; // x=offsetX(0..1), y=offsetY(0..1), z=offsetZ(0..1), w=phase
#include<instancesDeclaration>
uniform mat4 view;
uniform mat4 viewProjection;
uniform float uTime;
uniform vec3 uCenter;
uniform vec3 uEyePos;
uniform vec3 uBoxSize; // x=width, y=height, z=depth
uniform vec4 uExclude; // xz=town center, w=exclusion radius (0=off)
uniform float uScale;
uniform float uSpeed;
varying vec2 vUv;
varying float vAlpha;
varying float vSeed;
void main(void){
  #include<instancesVertex>
  // Wrap smoothly inside a volume around the player in world space
  vec3 raw=moteSeed.xyz*uBoxSize;
  raw.x+=sin(uTime*0.42*uSpeed+moteSeed.w*6.283)*1.8+uTime*0.35*uSpeed;
  raw.z+=cos(uTime*0.36*uSpeed+moteSeed.w*9.17)*1.8;
  raw.y+=sin(uTime*0.65*uSpeed+moteSeed.w*11.3)*0.65+uTime*0.18*uSpeed;
  vec3 rel=mod(raw-uCenter,uBoxSize)-uBoxSize*0.5;
  vec3 centerW=uCenter+rel;
  // Soft fade near volume boundaries and near the camera lens so motes never blow up close-up
  vec3 edgeDist=1.0-abs(rel)/(uBoxSize*0.5);
  float edgeFade=smoothstep(0.0,0.24,min(edgeDist.x,min(edgeDist.y,edgeDist.z)));
  float nearCamFade=smoothstep(1.6,3.8,length(centerW-uEyePos));
  float blink=0.5+0.5*sin(uTime*1.85+moteSeed.w*17.0);
  float pulse=0.30+0.70*blink;
  // Camera-facing billboard quad
  vec3 camRight=vec3(view[0][0],view[1][0],view[2][0]);
  vec3 camUp=vec3(view[0][1],view[1][1],view[2][1]);
  float size=uScale*(0.65+0.55*fract(moteSeed.w*13.7));
  vec3 worldPos=centerW+(camRight*position.x+camUp*position.y)*size;
  float townMask=1.0;
  if(uExclude.w>0.5){
    // Keep fireflies out of Montheim Village center/houses; spawn softly around the outer trees.
    townMask=smoothstep(uExclude.w,uExclude.w+8.0,length(centerW.xz-uExclude.xz));
  }
  vUv=uv;
  vAlpha=edgeFade*nearCamFade*pulse*townMask;
  vSeed=fract(moteSeed.w*7.3);
  gl_Position=viewProjection*vec4(worldPos,1.0);
}`;

const GLOW_FRAGMENT=`precision highp float;
varying vec2 vUv;
varying float vAlpha;
varying float vSeed;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uIntensity;
void main(void){
  vec2 d=vUv*2.0-1.0;
  float r2=dot(d,d);
  if(r2>1.0)discard;
  // Crisp luminous core + soft warm firefly halo (clearly bright without giant white balls)
  float core=exp(-r2*7.8);
  float halo=exp(-r2*2.6)*0.56;
  float glow=(core+halo)*vAlpha*uIntensity;
  if(glow<0.01)discard;
  vec3 col=mix(uColorA,uColorB,vSeed);
  col+=vec3(0.45,0.50,0.24)*core;
  gl_FragColor=vec4(col*glow,clamp(glow,0.0,1.0));
}`;

// 0.3 1-DC single slanted sunbeam (day) / moonbeam (night) descending straight from the
// sky's exact world-space sun/moon direction onto the terrain: 1 axial-billboard quad, 0 textures, 0 discard.
const GODRAY_VERTEX=`precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 raySeed;   // x,y,z=unused, w=phase
attribute vec4 rayGround; // xyz=world terrain contact point, w=unused
#include<instancesDeclaration>
uniform mat4 viewProjection;
uniform vec3 uCenter;
uniform vec3 uEyePos;
uniform vec3 uRayDir;
uniform float uTime;
varying vec2 vUv;
varying float vAlpha;
varying float vSeed;
void main(void){
  #include<instancesVertex>
  vec3 axis=normalize(uRayDir);
  float beamLen=78.0;
  vec3 basePos=rayGround.xyz-axis*2.4;
  vec3 midPos=basePos+axis*(beamLen*0.28);
  vec3 toEye=uEyePos-midPos;
  float eyeDist=length(toEye);
  vec3 eyeDir=toEye/max(eyeDist,0.001);
  vec3 rawSide=cross(axis,eyeDir);
  float sideLen=length(rawSide);
  vec3 side=sideLen>0.001?rawSide/sideLen:vec3(1.0,0.0,0.0);
  // Single graceful shaft: tighter toward the sky/cloud gap, gently fanning out onto the ground
  float halfW=4.2*mix(1.45,0.52,uv.y);
  vec3 worldPos=basePos+axis*(uv.y*beamLen)+side*(position.x*halfW);
  float distFromPlayer=length(rayGround.xz-uCenter.xz);
  float edgeFade=1.0-smoothstep(32.0,44.0,distFromPlayer);
  float nearCamFade=smoothstep(3.5,8.5,eyeDist);
  float angleFade=smoothstep(0.05,0.25,sideLen);
  float driftPulse=0.88+0.12*sin(uTime*0.32+raySeed.w*6.283);
  vUv=uv;
  vAlpha=edgeFade*nearCamFade*angleFade*driftPulse;
  vSeed=raySeed.w;
  gl_Position=viewProjection*vec4(worldPos,1.0);
}`;

const GODRAY_FRAGMENT=`precision highp float;
varying vec2 vUv;
varying float vAlpha;
varying float vSeed;
uniform vec3 uColor;
uniform float uIntensity;
uniform float uTime;
uniform float uOpen;
void main(void){
  float x=vUv.x*2.0-1.0;
  float edgeZero=max(0.0,1.0-x*x);
  float across=exp(-x*x*3.6)*edgeZero;
  // Soft internal light filaments inside one cohesive beam (never separated thin bars)
  float s1=0.5+0.5*sin(vUv.x*12.56+vSeed*10.0+uTime*0.14);
  float s2=0.5+0.5*sin(vUv.x*21.99-vSeed*7.0-uTime*0.09);
  float strands=0.66+0.34*(s1*0.65+s2*0.35);
  // Where the clouds open (uOpen) three stand in one another before the eyes: they thin out over the last ten metres and carry no
  // brighter ring there, which was a burnt white cone on the grass (main, 2026-12-29).
  float foot=mix(smoothstep(0.0,0.08,vUv.y),smoothstep(0.02,0.16,vUv.y),uOpen);
  float top=smoothstep(1.0,0.22,vUv.y);
  float gOff=(vUv.y-0.07)*10.0;
  float groundKiss=1.0+0.55*(1.0-uOpen)*exp(-(gOff*gOff));
  float a=across*strands*foot*top*groundKiss*vAlpha*uIntensity;
  gl_FragColor=vec4(uColor*a,clamp(a,0.0,1.0));
}`;

const RAIN_VERTEX=`precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 rainSeed; // x,y,z=0..1, w=speedJitter
#include<instancesDeclaration>
uniform mat4 view;
uniform mat4 viewProjection;
uniform float uTime;
uniform vec3 uCenter;
uniform vec3 uBoxSize;
uniform vec3 uStreak; // x=half width, y=half length, z=distance from the lens where a streak begins
uniform vec3 uEyePos;
varying vec2 vUv;
varying float vFade;
void main(void){
  #include<instancesVertex>
  float fallSpeed=14.5+rainSeed.w*4.5;
  vec3 raw=rainSeed.xyz*uBoxSize;
  raw.y-=uTime*fallSpeed;
  raw.x-=uTime*2.1;
  vec3 rel=mod(raw-uCenter,uBoxSize)-uBoxSize*0.5;
  vec3 centerW=uCenter+rel;
  vec3 edgeDist=1.0-abs(rel)/(uBoxSize*0.5);
  float edgeFade=smoothstep(0.0,0.18,min(edgeDist.x,min(edgeDist.y,edgeDist.z)));
  edgeFade*=smoothstep(uStreak.z,uStreak.z*2.0,distance(centerW,uEyePos));
  vec3 camRight=vec3(view[0][0],view[1][0],view[2][0]);
  vec3 streakDir=normalize(vec3(-0.14,-1.0,-0.04));
  vec3 worldPos=centerW+camRight*(position.x*uStreak.x)+streakDir*(position.y*uStreak.y);
  vUv=uv;
  vFade=edgeFade;
  gl_Position=viewProjection*vec4(worldPos,1.0);
}`;

const RAIN_FRAGMENT=`precision highp float;
varying vec2 vUv;
varying float vFade;
uniform float uIntensity;
void main(void){
  float across=1.0-abs(vUv.x*2.0-1.0);
  float along=smoothstep(0.0,0.25,vUv.y)*smoothstep(1.0,0.15,vUv.y);
  float a=across*along*vFade*uIntensity*0.66;
  if(a<0.01)discard;
  gl_FragColor=vec4(0.76,0.85,0.92,a);
}`;

// A ring stays where its drop fell (user 2026-12-26): it opens and fades there, whoever walks on, and the next drop falls somewhere else near the player.
const RIPPLE_RATE=1.35,RIPPLE_REACH=8.5;
const RIPPLE_VERTEX=`precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 rippleSeed; // x,y=where the drop fell (world x and z), z=phase, w=scale
attribute float rippleY;   // the ground there (world y)
#include<instancesDeclaration>
uniform mat4 viewProjection;
uniform float uTime;
varying vec2 vUv;
varying float vPhase;
void main(void){
  #include<instancesVertex>
  float phase=fract(uTime*${RIPPLE_RATE.toFixed(2)}+rippleSeed.z);
  float rad=(0.10+phase*0.42)*rippleSeed.w;
  vec3 worldPos=vec3(rippleSeed.x+position.x*rad,rippleY+0.04,rippleSeed.y+position.z*rad);
  vUv=uv;
  vPhase=phase;
  gl_Position=viewProjection*vec4(worldPos,1.0);
}`;

const RIPPLE_FRAGMENT=`precision highp float;
varying vec2 vUv;
varying float vPhase;
uniform float uIntensity;
void main(void){
  vec2 d=vUv*2.0-1.0;
  float r=length(d);
  if(r>1.0)discard;
  float ring=exp(-pow((r-0.78)*11.0,2.0));
  float a=ring*(1.0-vPhase)*uIntensity*0.45;
  if(a<0.01)discard;
  gl_FragColor=vec4(0.80,0.89,0.94,a);
}`;

// 0.3 Monster Forest -> Witch Cave mouth moonlit mist veil (1 draw ONLY in monster-forest,
// 0 extra textures, discard-free Early-Z safe): previews the cave's cyan-amethyst sanctuary air.
const CAVE_VEIL_VERTEX=`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec2 vUv;
void main(){
  vUv=uv;
  gl_Position=viewProjection*(world*vec4(position,1.0));
}`;

const CAVE_VEIL_FRAGMENT=`
precision mediump float;
varying vec2 vUv;
uniform float uTime;
void main(){
  vec2 p=vUv*2.0-1.0;
  float arch=smoothstep(1.0,0.24,length(vec2(p.x*1.04,max(0.0,p.y)*1.12)));
  float baseFade=smoothstep(-1.0,-0.52,p.y);
  float mask=arch*baseFade;
  float w1=0.5+0.5*sin(vUv.x*5.2+uTime*0.45+sin(vUv.y*3.4-uTime*0.6));
  float w2=0.5+0.5*cos(vUv.x*8.4-uTime*0.35-vUv.y*5.6);
  float wisp=pow(max(0.0,sin(vUv.x*12.0+sin(uTime*0.5+vUv.y*4.0))*0.5+0.5),5.0)*smoothstep(0.08,0.78,vUv.y);
  // Deep Witch Cave midnight-indigo void core with drifting moonlit cyan-amethyst wisps
  vec3 voidCol=vec3(0.032,0.056,0.145);
  vec3 mistCol=mix(vec3(0.18,0.44,0.72),vec3(0.56,0.40,0.88),smoothstep(0.28,0.88,vUv.y));
  vec3 col=mix(voidCol,mistCol,clamp(0.16+0.30*w1*w2+0.42*wisp,0.0,0.72));
  float alpha=clamp(mask*(0.84+0.14*w1),0.0,0.94);
  gl_FragColor=vec4(col,alpha);
}`;

function buildQuad(name,scene,horizontal=false){
  const mesh=new Mesh(name,scene);
  const vd=new VertexData();
  vd.positions=horizontal
    ?[-1,0,-1, 1,0,-1, 1,0,1, -1,0,1]
    :[-1,-1,0, 1,-1,0, 1,1,0, -1,1,0];
  vd.uvs=[0,0, 1,0, 1,1, 0,1];
  vd.indices=[0,1,2, 0,2,3];
  vd.applyToMesh(mesh,false);
  mesh.isPickable=false;mesh.receiveShadows=false;mesh.alwaysSelectAsActiveMesh=true;
  return mesh;
}

function seedVal(i,salt){
  let h=Math.imul(i+1,374761393)^Math.imul(salt,668265263);
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967295;
}

function fillIdentityMatrices(count){
  const out=new Float32Array(count*16);
  for(let i=0;i<count;i++){
    const o=i*16;
    out[o]=1;out[o+5]=1;out[o+10]=1;out[o+15]=1;
  }
  return out;
}

// Drops on the grass in the first sun after rain, drawn with the pollen's own motes; where the other shafts stand from the first, metres.
const GLINT=Object.freeze({box:new Vector3(18,1.0,18),size:.046,drift:.02,light:1.5,a:new Color3(1,.98,.90),b:new Color3(.86,.95,1)}),RAY_ASIDE=Object.freeze([[0,0],[-6.5,4.2],[5.6,7.4]]);
export const RAIN_PLAY=Object.freeze({box:new Vector3(16,8,16),streak:new Vector3(0.015,0.62,1.2)});
export const RAIN_NEAR=Object.freeze({box:new Vector3(7.5,4.4,7.5),streak:new Vector3(0.006,0.34,1.1),ahead:5.2});
/** A picture lower than about four metres at her place is a close one; it stays so up to five. */
export const rainIsNear=(distance,fov=0.8,was=false)=>2*distance*Math.tan(fov/2)<(was?5:4.2);

export function createV03NatureWeather(world,{ios=false}={}){
  const scene=world.scene;
  const touch=!!world.touchDevice;
  const moteCount=ios?56:touch?72:96;
  const fireflyCount=ios?9:touch?12:16;
  // Still one draw each. How many of them fall follows how hard it rains: the first are single drops (until 2026-12-26 all of them were there
  // from the start, only fainter, and on a phone nobody had seen that it began to rain).
  const rainCount=ios?480:touch?620:800;
  const rippleCount=ios?44:touch?56:72;
  const some=(count,amount)=>Math.max(1,Math.min(count,Math.ceil(count*amount*amount)));
  // One shaft on the plains; a few beside each other where the clouds open after rain (state.sunAt). One draw.
  const rayCount=3;

  // 1. Soft radial glow motes (pollen by day, fireflies by night/forest)
  const glowMesh=buildQuad('v03-weather-glow',scene,false);
  const glowMat=new ShaderMaterial('v03-weather-glow-mat',scene,{vertexSource:GLOW_VERTEX,fragmentSource:GLOW_FRAGMENT},{
    attributes:['position','uv','moteSeed'],
    uniforms:['world','view','viewProjection','uTime','uCenter','uEyePos','uBoxSize','uExclude','uScale','uSpeed','uColorA','uColorB','uIntensity'],
    needAlphaBlending:true,
    needAlphaTesting:false,
  });
  glowMat.backFaceCulling=false;
  glowMat.disableDepthWrite=true;
  glowMat.alphaMode=Constants.ALPHA_ADD;
  glowMesh.material=glowMat;
  const glowSeeds=new Float32Array(moteCount*4);
  for(let i=0;i<moteCount;i++){
    glowSeeds[i*4]=seedVal(i,11);
    glowSeeds[i*4+1]=seedVal(i,23);
    glowSeeds[i*4+2]=seedVal(i,37);
    glowSeeds[i*4+3]=seedVal(i,53);
  }
  glowMesh.thinInstanceSetBuffer('matrix',fillIdentityMatrices(moteCount),16,true);
  glowMesh.thinInstanceSetBuffer('moteSeed',glowSeeds,4,true);
  glowMesh.thinInstanceCount=moteCount;

  // 2. Rain streaks (hidden unless weather === 'rain')
  const rainMesh=buildQuad('v03-weather-rain',scene,false);
  const rainMat=new ShaderMaterial('v03-weather-rain-mat',scene,{vertexSource:RAIN_VERTEX,fragmentSource:RAIN_FRAGMENT},{
    attributes:['position','uv','rainSeed'],
    uniforms:['world','view','viewProjection','uTime','uCenter','uBoxSize','uIntensity','uStreak','uEyePos'],
    needAlphaBlending:true,
    needAlphaTesting:false,
  });
  rainMat.backFaceCulling=false;
  rainMat.disableDepthWrite=true;
  rainMesh.material=rainMat;
  const rainSeeds=new Float32Array(rainCount*4);
  for(let i=0;i<rainCount;i++){
    rainSeeds[i*4]=seedVal(i,71);
    rainSeeds[i*4+1]=seedVal(i,83);
    rainSeeds[i*4+2]=seedVal(i,97);
    rainSeeds[i*4+3]=seedVal(i,109);
  }
  rainMesh.thinInstanceSetBuffer('matrix',fillIdentityMatrices(rainCount),16,true);
  rainMesh.thinInstanceSetBuffer('rainSeed',rainSeeds,4,true);
  rainMesh.thinInstanceCount=rainCount;

  // 3. Ground raindrop ripples (hidden unless weather === 'rain')
  const rippleMesh=buildQuad('v03-weather-ripples',scene,true);
  const rippleMat=new ShaderMaterial('v03-weather-ripple-mat',scene,{vertexSource:RIPPLE_VERTEX,fragmentSource:RIPPLE_FRAGMENT},{
    attributes:['position','uv','rippleSeed','rippleY'],
    uniforms:['world','viewProjection','uTime','uIntensity'],
    needAlphaBlending:true,
    needAlphaTesting:false,
  });
  rippleMat.backFaceCulling=false;
  rippleMat.disableDepthWrite=true;
  rippleMesh.material=rippleMat;
  const rippleSeeds=new Float32Array(rippleCount*4);
  const rippleHeights=new Float32Array(rippleCount);
  const rippleTurns=new Float64Array(rippleCount).fill(-1); // which drop of its row each ring is showing
  for(let i=0;i<rippleCount;i++){
    rippleSeeds[i*4+2]=seedVal(i,163);
    rippleSeeds[i*4+3]=0.7+seedVal(i,179)*0.6;
  }
  rippleMesh.thinInstanceSetBuffer('matrix',fillIdentityMatrices(rippleCount),16,true);
  rippleMesh.thinInstanceSetBuffer('rippleSeed',rippleSeeds,4,false);
  rippleMesh.thinInstanceSetBuffer('rippleY',rippleHeights,1,false);
  rippleMesh.thinInstanceCount=rippleCount;

  // 4. Monster Forest cave-mouth moonlit mist veil (active ONLY in monster-forest)
  const caveVeilMesh=buildQuad('v03-forest-cave-veil',scene,false);
  const caveVeilMat=new ShaderMaterial('v03-forest-cave-veil-mat',scene,{vertexSource:CAVE_VEIL_VERTEX,fragmentSource:CAVE_VEIL_FRAGMENT},{
    attributes:['position','uv'],
    uniforms:['world','viewProjection','uTime'],
    needAlphaBlending:true,
    needAlphaTesting:false,
  });
  caveVeilMat.backFaceCulling=false;
  caveVeilMat.disableDepthWrite=true;
  caveVeilMat.alphaMode=Constants.ALPHA_COMBINE;
  caveVeilMesh.material=caveVeilMat;
  caveVeilMesh.position.set(28,1.95,-42.3);
  caveVeilMesh.scaling.set(3.2,2.15,1);
  caveVeilMesh.computeWorldMatrix(true);
  caveVeilMesh.freezeWorldMatrix();
  caveVeilMesh.setEnabled(false);

  // 5. 3D slanted ground-reaching sunbeams (day) & moonbeams (night): 1 ThinInstance draw, 0 textures, 0 discard
  const godrayMesh=buildQuad('v03-weather-godrays',scene,false);
  const godrayMat=new ShaderMaterial('v03-weather-godrays-mat',scene,{vertexSource:GODRAY_VERTEX,fragmentSource:GODRAY_FRAGMENT},{
    attributes:['position','uv','raySeed','rayGround'],
    uniforms:['world','viewProjection','uCenter','uEyePos','uRayDir','uTime','uColor','uIntensity','uOpen'],
    needAlphaBlending:true,
    needAlphaTesting:false,
  });
  godrayMat.backFaceCulling=false;
  godrayMat.disableDepthWrite=true;
  godrayMat.alphaMode=Constants.ALPHA_ADD;
  godrayMesh.material=godrayMat;
  const raySeeds=new Float32Array(rayCount*4);
  const rayGround=new Float32Array(rayCount*4);
  raySeeds[3]=0.35;raySeeds[7]=.62;raySeeds[11]=.08;
  godrayMesh.thinInstanceSetBuffer('matrix',fillIdentityMatrices(rayCount),16,true);
  godrayMesh.thinInstanceSetBuffer('raySeed',raySeeds,4,true);
  godrayMesh.thinInstanceSetBuffer('rayGround',rayGround,4,false);
  godrayMesh.thinInstanceCount=1;
  godrayMesh.setEnabled(false);
  let lastRayX=1e9,lastRayZ=1e9,lastRayDirX=1e9,lastRayDirZ=1e9;
  const rayDirVec=new Vector3(0.45,0.68,-0.55);
  const rayColor=new Color3(1.0,0.93,0.72);
  const center=new Vector3(0,2,0);
  godrayMat.setVector3('uCenter',center);
  godrayMat.setVector3('uEyePos',center);
  godrayMat.setVector3('uRayDir',rayDirVec);
  godrayMat.setFloat('uTime',0);
  godrayMat.setColor3('uColor',rayColor);
  godrayMat.setFloat('uIntensity',0);godrayMat.setFloat('uOpen',0);

  const pollenBox=new Vector3(26,5.5,26);
  const fireflyBox=new Vector3(26,4.4,26);
  const rainEye=new Vector3(),rainCenter=new Vector3();
  let rainNear=null;
  const excludeZone=new Vector4(0,0,0,0);
  const colorA=new Color3(1.0,0.95,0.72),colorB=new Color3(0.84,1.0,0.76);
  let mode='none',enabled=false,rainAmount=0,glint=0,skipPollen=false,caveApproach=0,disposed=false;
  glowMat.setVector3('uBoxSize',pollenBox);
  glowMat.setVector4('uExclude',excludeZone);
  // The streaks are few, so they stand where the lens looks: about her in play, and in a close
  // picture in a small box before the lens - otherwise a talk in the rain has one streak or two.
  const rainAt=(px,ground,pz)=>{
    const camera=world.camera,eye=camera?.globalPosition??camera?.position,view=camera?.getViewMatrix?.().m;
    const distance=eye?Math.hypot(eye.x-px,eye.y-ground-1,eye.z-pz):Infinity;
    const near=rainIsNear(distance,camera?.fov,rainNear);
    if(near!==rainNear){
      rainNear=near;
      const look=near?RAIN_NEAR:RAIN_PLAY;
      rainMat.setVector3('uBoxSize',look.box);
      rainMat.setVector3('uStreak',look.streak);
    }
    if(near&&view){
      // The view's third row looks back at the lens in a right-handed scene.
      const flat=(Math.hypot(view[2],view[10])||1)*(scene.useRightHandedSystem?-1:1);
      rainCenter.set(eye.x+view[2]/flat*RAIN_NEAR.ahead,Math.max(eye.y,ground+RAIN_NEAR.box.y*0.4),eye.z+view[10]/flat*RAIN_NEAR.ahead);
    }else rainCenter.set(px,ground+RAIN_PLAY.box.y*0.46,pz);
    if(eye)rainEye.copyFrom(eye);
    rainMat.setVector3('uCenter',rainCenter);
    rainMat.setVector3('uEyePos',rainEye);
  };
  rainAt(0,0,0);
  let glowStyleDirty=true,lastGlowIntensity=-1,told=false;

  function applyVisibility(){
    if(disposed)return;
    const outdoor=enabled&&!world.cave;
    const raining=outdoor&&(mode==='rain'||rainAmount>0.02);
    const showGlow=outdoor&&((mode==='firefly'&&!(told&&rainAmount>.3))||(!skipPollen&&mode==='pollen'&&rainAmount<0.95));
    const showCaveVeil=outdoor&&world.mapId==='monster-forest';
    const showGodrays=outdoor&&!skipPollen&&rainAmount<0.85;
    if(glowMesh.isEnabled()!==showGlow)glowMesh.setEnabled(showGlow);
    if(rainMesh.isEnabled()!==raining)rainMesh.setEnabled(raining);
    if(rippleMesh.isEnabled()!==raining)rippleMesh.setEnabled(raining);
    if(caveVeilMesh.isEnabled()!==showCaveVeil)caveVeilMesh.setEnabled(showCaveVeil);
    if(godrayMesh.isEnabled()!==showGodrays)godrayMesh.setEnabled(showGodrays);
  }

  // 0..1: the clouds have opened in a told scene; when that is over the shafts go in OPEN_OUT seconds, and only then the one of the plains is back in its own place.
  let opened=0,usual=1;const OPEN_IN=1.2,OPEN_OUT=5;
  function opens(dt,state){
    const told=(state?.afterRain??0)>.01&&!!state.sunAt&&scene.metadata?.toldScene===true;
    opened=told?Math.min(1,opened+dt/OPEN_IN):state?.sunAt?Math.max(0,opened-dt/OPEN_OUT):0;usual=opened>0?0:Math.min(1,usual+dt/OPEN_OUT);
  }
  // A warm phone gives these up (thermal-guard.js), but not in the one picture that is about them. Two draws, for seconds.
  const spared=state=>state?.skipPollen===true&&!(opened>0);

  function syncState(state){
    if(disposed)return;
    enabled=!!state?.nature&&!world.cave;
    mode=enabled?(state?.particleMode??'none'):'none';
    rainAmount=enabled&&Number.isFinite(state?.rainIntensity)?Math.max(0,Math.min(1,state.rainIntensity)):0;
    skipPollen=spared(state);
    caveApproach=enabled&&world.mapId==='monster-forest'&&Number.isFinite(state?.caveApproach)?Math.max(0,Math.min(1,state.caveApproach)):0;
    const phase=state?.timePhase??state?.timeMode;
    if(mode==='firefly'){
      const ca=caveApproach;
      colorA.set(0.76+(0.42-0.76)*ca,1.0+(0.86-1.0)*ca,0.46+(1.0-0.46)*ca);
      colorB.set(1.0+(0.66-1.0)*ca,0.94+(0.42-0.94)*ca,0.40+(0.98-0.40)*ca);
    }else if(phase==='sunset'||phase==='dusk'||phase==='dawn'){
      colorA.set(1.0,0.84,0.52);
      colorB.set(1.0,0.94,0.74);
    }else{
      colorA.set(1.0,0.97,0.78);
      colorB.set(0.84,1.0,0.78);
    }
    glowStyleDirty=true;
    applyVisibility();
  }

  function onMapChanged(){
    if(disposed)return;
    rippleTurns.fill(-1);
    lastRayX=1e9;lastRayZ=1e9;lastRayDirX=1e9;lastRayDirZ=1e9;
    glowStyleDirty=true;
    applyVisibility();
  }

  function update(seconds,dt,playerPos,state){
    if(disposed||!enabled||world.cave)return;
    opens(Number.isFinite(dt)?dt:0,state);
    if(state){
      const nextRain=Number.isFinite(state.rainIntensity)?Math.max(0,Math.min(1,state.rainIntensity)):0;
      const nextMode=state.particleMode??'none';
      const nextSkip=spared(state);
      const nextApproach=world.mapId==='monster-forest'&&Number.isFinite(state.caveApproach)?Math.max(0,Math.min(1,state.caveApproach)):0;
      const nextGlint=nextMode==='pollen'&&(state.afterRain??0)>.02;if(nextGlint!==glint>0)glowStyleDirty=true;glint=nextGlint?state.afterRain:0;
      if(nextMode!==mode||nextSkip!==skipPollen||Math.abs(nextRain-rainAmount)>0.015||Math.abs(nextApproach-caveApproach)>0.04){
        syncState(state);
      }
    }
    if(caveVeilMesh.isEnabled()){
      caveVeilMat.setFloat('uTime',seconds);
    }
    const px=Number.isFinite(playerPos?.x)?playerPos.x:0;
    const py=Number.isFinite(playerPos?.y)?playerPos.y:0;
    const pz=Number.isFinite(playerPos?.z)?playerPos.z:0;
    // A told picture (party/stage-director.js) is taken from near by: a glow-worm between lens and people was as large as a head (2026-12-30). None within it, from the lens to what it looks at and
    // some metres round it; in the rain none at all.
    {const now=scene.metadata?.toldScene===true;if(now!==told){told=now;glowStyleDirty=true;applyVisibility();}}
    if(glowMesh.isEnabled()){
      const isFirefly=mode==='firefly';
      const eye=world.camera?.globalPosition??world.camera?.position??center;
      const fade=isFirefly?Math.max(0.45,1-rainAmount*0.55):Math.max(0,1-rainAmount);
      // After rain the same motes lie still on the grass and flash: drops in the sun.
      center.set(px,py+(isFirefly?1.35:glint>0?GLINT.box.y*.42:2.1),pz);
      glowMat.setFloat('uTime',seconds);
      glowMat.setVector3('uCenter',center);
      glowMat.setVector3('uEyePos',eye);
      if(told&&isFirefly){const at=world.camera?.target??center;excludeZone.set((eye.x+at.x)/2,0,(eye.z+at.z)/2,Math.sqrt((eye.x-at.x)**2+(eye.z-at.z)**2)/2+3.5);glowMat.setVector4('uExclude',excludeZone);}
      const glowIntensity=glint>0?GLINT.light*Math.min(1,glint*1.6)*(state?.skipPollen===true?opened:1):(isFirefly?1.55:0.56)*fade;
      if(glowStyleDirty){
        glowStyleDirty=false;
        glowMesh.thinInstanceCount=isFirefly?fireflyCount:moteCount;
        glowMat.setVector3('uBoxSize',isFirefly?fireflyBox:glint>0?GLINT.box:pollenBox);
        // Allow gentle sparse night fireflies across Montheim Village too.
        excludeZone.set(0,0,0,0.0);
        if(!told||!isFirefly)glowMat.setVector4('uExclude',excludeZone);
        glowMat.setFloat('uScale',isFirefly?0.135:glint>0?GLINT.size:0.058);
        glowMat.setFloat('uSpeed',isFirefly?0.72:glint>0?GLINT.drift:0.55);
        glowMat.setColor3('uColorA',glint>0?GLINT.a:colorA);
        glowMat.setColor3('uColorB',glint>0?GLINT.b:colorB);
        glowMat.setFloat('uIntensity',glowIntensity);
        lastGlowIntensity=glowIntensity;
      }else if(Math.abs(glowIntensity-lastGlowIntensity)>0.005){
        glowMat.setFloat('uIntensity',glowIntensity);
        lastGlowIntensity=glowIntensity;
      }
    }
    if(godrayMesh.isEnabled()){
      const skyNight=Number.isFinite(state?.skyNight)?state.skyNight:0;
      const isNight=skyNight>=0.42;
      const srcDir=isNight?state?.moonDir:state?.sunDir;
      const eye=world.camera?.globalPosition??world.camera?.position??center;
      // Transform sky-local sun/moon direction by sky.mesh's world matrix (e.g. outdoor-vista
      // / plains-boundary sky.mesh.rotation.y) so the 3D beam aligns 100% with the visible moon/sun!
      let sx=srcDir&&srcDir[1]>0.02?srcDir[0]:(isNight?0.36:0.48);
      let sy=srcDir&&srcDir[1]>0.02?srcDir[1]:0.68;
      let sz=srcDir&&srcDir[1]>0.02?srcDir[2]:-0.54;
      const skyMesh=world.sky?.mesh;
      if(skyMesh?.getWorldMatrix){
        skyMesh.computeWorldMatrix?.(false);
        const m=skyMesh.getWorldMatrix().m;
        const wx=sx*m[0]+sy*m[4]+sz*m[8];
        const wy=sx*m[1]+sy*m[5]+sz*m[9];
        const wz=sx*m[2]+sy*m[6]+sz*m[10];
        sx=wx;sy=wy;sz=wz;
      }
      rayDirVec.set(sx,sy,sz).normalize();
      // World-locked 92m tile anchor: across a 200m map like Great Plains the player encounters
      // 1-2 serene sunlit/moonlit spots planted firmly on the terrain (never stalking the player).
      // Reposition happens at >46m where edgeFade (32..44m) is already 0, so transitions are invisible.
      const rayTile=92;
      const gx=Math.round((px+22)/rayTile)*rayTile-22;
      const gz=Math.round((pz-8)/rayTile)*rayTile+8;
      // Where the clouds open after rain.
      const open=opened>0?state.sunAt:null,ax=open?open.x:gx,az=open?open.z:gz;
      if(ax!==lastRayX||az!==lastRayZ){
        lastRayX=ax;lastRayZ=az;godrayMesh.thinInstanceCount=open?rayCount:1;
        for(let i=0;i<rayCount;i++){
          const x=ax+RAY_ASIDE[i][0],z=az+RAY_ASIDE[i][1],gy=world.terrain?.heightAt?.(x,z)??py;
          rayGround[i*4]=x;rayGround[i*4+1]=Number.isFinite(gy)?gy:py;rayGround[i*4+2]=z;rayGround[i*4+3]=1;
        }
        godrayMesh.thinInstanceBufferUpdated('rayGround');
      }
      const phase=state?.timePhase??state?.timeMode;
      if(isNight){
        rayColor.set(0.66,0.84,1.0);
      }else if(phase==='sunset'||phase==='dusk'||phase==='dawn'){
        rayColor.set(1.0,0.78,0.46);
      }else{
        rayColor.set(1.0,0.94,0.76);
      }
      const srcElev=srcDir?Math.max(0,Math.min(1,(srcDir[1]-0.02)/0.18)):1;
      const rainSoft=Math.max(0,1-rainAmount*1.15);
      const baseInt=open?(.28+.20*Math.min(1,state.afterRain*1.4))*opened*opened*(3-2*opened):usual*(isNight?0.42:(phase==='sunset'||phase==='dusk'||phase==='dawn')?0.40:0.34);
      center.set(px,py,pz);
      godrayMat.setFloat('uTime',seconds);
      godrayMat.setVector3('uCenter',center);
      godrayMat.setVector3('uEyePos',eye);
      godrayMat.setVector3('uRayDir',rayDirVec);
      godrayMat.setColor3('uColor',rayColor);
      godrayMat.setFloat('uOpen',open?1:0);
      godrayMat.setFloat('uIntensity',baseInt*srcElev*rainSoft);
    }
    if(rainMesh.isEnabled()){
      const rainAmt=state?.rainIntensity??rainAmount??1;
      rainMat.setFloat('uTime',seconds);
      rainMat.setFloat('uIntensity',.45+.55*rainAmt);
      const streaks=some(rainCount,rainAmt),rings=some(rippleCount,rainAmt);
      if(rainMesh.thinInstanceCount!==streaks)rainMesh.thinInstanceCount=streaks;
      if(rippleMesh.thinInstanceCount!==rings)rippleMesh.thinInstanceCount=rings;

      const terrain=world.terrain;
      const baseY=terrain?.heightAt?.(px,pz)??py;
      rainAt(px,baseY,pz);
      let fell=false;
      for(let i=0;i<rippleCount;i++){
        const turn=Math.floor(seconds*RIPPLE_RATE+rippleSeeds[i*4+2]);
        if(turn===rippleTurns[i])continue;
        rippleTurns[i]=turn;fell=true;
        const a=seedVal(i+turn*7.31,131)*Math.PI*2,r=Math.sqrt(seedVal(i+turn*3.17,149))*RIPPLE_REACH,x=px+Math.cos(a)*r,z=pz+Math.sin(a)*r;
        const hy=terrain?.heightAt?terrain.heightAt(x,z):baseY;
        rippleSeeds[i*4]=x;rippleSeeds[i*4+1]=z;rippleHeights[i]=Number.isFinite(hy)?hy:baseY;
      }
      if(fell){rippleMesh.thinInstanceBufferUpdated('rippleSeed');rippleMesh.thinInstanceBufferUpdated('rippleY');}
      rippleMat.setFloat('uTime',seconds);
      rippleMat.setFloat('uIntensity',.6+.4*rainAmt);
    }
  }

  applyVisibility();
  return {
    glowMesh,rainMesh,rippleMesh,caveVeilMesh,godrayMesh,
    syncState,onMapChanged,update,
    inspect:()=>({
      disposed,enabled,mode,rainAmount,
      moteCount,fireflyCount,rainCount,rippleCount,rayCount,
      draws:(glowMesh.isEnabled()?1:0)+(rainMesh.isEnabled()?1:0)+(rippleMesh.isEnabled()?1:0)+(caveVeilMesh.isEnabled()?1:0)+(godrayMesh.isEnabled()?1:0),
      extraTextureBytes:0,
    }),
    dispose(){
      if(disposed)return;
      disposed=true;
      glowMesh.dispose();glowMat.dispose();
      rainMesh.dispose();rainMat.dispose();
      rippleMesh.dispose();rippleMat.dispose();
      caveVeilMesh.dispose();caveVeilMat.dispose();
      godrayMesh.dispose();godrayMat.dispose();
    },
  };
}
