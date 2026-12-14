// MoonForest 0.3 GPU ambient & weather particle effects.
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
  float nearCamFade=smoothstep(2.4,5.8,length(centerW-uEyePos));
  float pulse=0.45+0.55*sin(uTime*2.2+moteSeed.w*17.0);
  // Camera-facing billboard quad
  vec3 camRight=vec3(view[0][0],view[1][0],view[2][0]);
  vec3 camUp=vec3(view[0][1],view[1][1],view[2][1]);
  float size=uScale*(0.65+0.55*fract(moteSeed.w*13.7));
  vec3 worldPos=centerW+(camRight*position.x+camUp*position.y)*size;
  vUv=uv;
  vAlpha=edgeFade*nearCamFade*pulse;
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
  // Soft Gaussian glow core + delicate halo (zero hard polygon edges)
  float core=exp(-r2*9.5);
  float halo=exp(-r2*3.4)*0.52;
  float glow=(core+halo)*vAlpha*uIntensity;
  if(glow<0.01)discard;
  vec3 col=mix(uColorA,uColorB,vSeed);
  col+=vec3(0.45,0.48,0.42)*core;
  gl_FragColor=vec4(col*glow,clamp(glow,0.0,1.0));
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
  vec3 camRight=vec3(view[0][0],view[1][0],view[2][0]);
  vec3 streakDir=normalize(vec3(-0.14,-1.0,-0.04));
  vec3 worldPos=centerW+camRight*(position.x*0.016)+streakDir*(position.y*0.62);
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
  float a=across*along*vFade*uIntensity*0.52;
  if(a<0.01)discard;
  gl_FragColor=vec4(0.76,0.85,0.92,a);
}`;

const RIPPLE_VERTEX=`precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 rippleSeed; // x=xOff, y=zOff, z=phase, w=scale
attribute float rippleY;   // per-ripple terrain ground Y offset relative to uCenter.y
#include<instancesDeclaration>
uniform mat4 viewProjection;
uniform float uTime;
uniform vec3 uCenter;
varying vec2 vUv;
varying float vPhase;
void main(void){
  #include<instancesVertex>
  float phase=fract(uTime*1.35+rippleSeed.z);
  float rad=(0.10+phase*0.42)*rippleSeed.w;
  vec3 worldPos=vec3(uCenter.x+rippleSeed.x+position.x*rad,uCenter.y+rippleY+0.04,uCenter.z+rippleSeed.y+position.z*rad);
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

export function createV03NatureWeather(world,{ios=false}={}){
  const scene=world.scene;
  const touch=!!world.touchDevice;
  const moteCount=ios?56:touch?72:96;
  const rainCount=ios?110:touch?140:200;
  const rippleCount=ios?24:touch?30:40;

  // 1. Soft radial glow motes (pollen by day, fireflies by night/forest)
  const glowMesh=buildQuad('v03-weather-glow',scene,false);
  const glowMat=new ShaderMaterial('v03-weather-glow-mat',scene,{vertexSource:GLOW_VERTEX,fragmentSource:GLOW_FRAGMENT},{
    attributes:['position','uv','moteSeed'],
    uniforms:['world','view','viewProjection','uTime','uCenter','uEyePos','uBoxSize','uScale','uSpeed','uColorA','uColorB','uIntensity'],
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
    uniforms:['world','view','viewProjection','uTime','uCenter','uBoxSize','uIntensity'],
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
    uniforms:['world','viewProjection','uTime','uCenter','uIntensity'],
    needAlphaBlending:true,
    needAlphaTesting:false,
  });
  rippleMat.backFaceCulling=false;
  rippleMat.disableDepthWrite=true;
  rippleMesh.material=rippleMat;
  const rippleSeeds=new Float32Array(rippleCount*4);
  const rippleHeights=new Float32Array(rippleCount);
  for(let i=0;i<rippleCount;i++){
    const a=seedVal(i,131)*Math.PI*2,r=Math.sqrt(seedVal(i,149))*8.5;
    rippleSeeds[i*4]=Math.cos(a)*r;
    rippleSeeds[i*4+1]=Math.sin(a)*r;
    rippleSeeds[i*4+2]=seedVal(i,163);
    rippleSeeds[i*4+3]=0.7+seedVal(i,179)*0.6;
  }
  rippleMesh.thinInstanceSetBuffer('matrix',fillIdentityMatrices(rippleCount),16,true);
  rippleMesh.thinInstanceSetBuffer('rippleSeed',rippleSeeds,4,true);
  rippleMesh.thinInstanceSetBuffer('rippleY',rippleHeights,1,false);
  rippleMesh.thinInstanceCount=rippleCount;
  let lastRippleX=1e9,lastRippleZ=1e9;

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

  const center=new Vector3(0,2,0);
  const glowBox=new Vector3(26,5.5,26);
  const rainBox=new Vector3(24,14,24);
  const colorA=new Color3(1.0,0.95,0.72),colorB=new Color3(0.84,1.0,0.76);
  let mode='none',enabled=false,rainAmount=0,skipPollen=false,caveApproach=0,disposed=false;
  glowMat.setVector3('uBoxSize',glowBox);
  rainMat.setVector3('uBoxSize',rainBox);
  let glowStyleDirty=true,lastGlowIntensity=-1;

  function applyVisibility(){
    if(disposed)return;
    const outdoor=enabled&&!world.cave;
    const raining=outdoor&&(mode==='rain'||rainAmount>0.02);
    const showGlow=outdoor&&!skipPollen&&(mode==='pollen'||mode==='firefly')&&rainAmount<0.95;
    const showCaveVeil=outdoor&&world.mapId==='monster-forest';
    if(glowMesh.isEnabled()!==showGlow)glowMesh.setEnabled(showGlow);
    if(rainMesh.isEnabled()!==raining)rainMesh.setEnabled(raining);
    if(rippleMesh.isEnabled()!==raining)rippleMesh.setEnabled(raining);
    if(caveVeilMesh.isEnabled()!==showCaveVeil)caveVeilMesh.setEnabled(showCaveVeil);
  }

  function syncState(state){
    if(disposed)return;
    enabled=!!state?.nature&&!world.cave;
    mode=enabled?(state?.particleMode??'none'):'none';
    rainAmount=enabled&&Number.isFinite(state?.rainIntensity)?Math.max(0,Math.min(1,state.rainIntensity)):0;
    skipPollen=state?.skipPollen===true;
    caveApproach=enabled&&world.mapId==='monster-forest'&&Number.isFinite(state?.caveApproach)?Math.max(0,Math.min(1,state.caveApproach)):0;
    const phase=state?.timePhase??state?.timeMode;
    if(mode==='firefly'){
      const ca=caveApproach;
      colorA.set(0.55+(0.42-0.55)*ca,1.0+(0.86-1.0)*ca,0.88+(1.0-0.88)*ca);
      colorB.set(0.95+(0.66-0.95)*ca,0.96+(0.42-0.96)*ca,0.52+(0.98-0.52)*ca);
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
    lastRippleX=1e9;lastRippleZ=1e9;
    applyVisibility();
  }

  function update(seconds,_dt,playerPos,state){
    if(disposed||!enabled||world.cave)return;
    if(state){
      const nextRain=Number.isFinite(state.rainIntensity)?Math.max(0,Math.min(1,state.rainIntensity)):0;
      const nextMode=state.particleMode??'none';
      const nextSkip=state.skipPollen===true;
      const nextApproach=world.mapId==='monster-forest'&&Number.isFinite(state.caveApproach)?Math.max(0,Math.min(1,state.caveApproach)):0;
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
    if(glowMesh.isEnabled()){
      const isFirefly=mode==='firefly';
      const eye=world.camera?.globalPosition??world.camera?.position??center;
      const fade=Math.max(0,1-rainAmount);
      center.set(px,py+(isFirefly?1.65:2.1),pz);
      glowMat.setFloat('uTime',seconds);
      glowMat.setVector3('uCenter',center);
      glowMat.setVector3('uEyePos',eye);
      const glowIntensity=(isFirefly?0.92:0.56)*fade;
      if(glowStyleDirty){
        glowStyleDirty=false;
        glowMat.setFloat('uScale',isFirefly?0.105:0.058);
        glowMat.setFloat('uSpeed',isFirefly?0.85:0.55);
        glowMat.setColor3('uColorA',colorA);
        glowMat.setColor3('uColorB',colorB);
        glowMat.setFloat('uIntensity',glowIntensity);
        lastGlowIntensity=glowIntensity;
      }else if(Math.abs(glowIntensity-lastGlowIntensity)>0.005){
        glowMat.setFloat('uIntensity',glowIntensity);
        lastGlowIntensity=glowIntensity;
      }
    }
    if(rainMesh.isEnabled()){
      const rainAmt=state?.rainIntensity??rainAmount??1;
      center.set(px,py+6.5,pz);
      rainMat.setFloat('uTime',seconds);
      rainMat.setVector3('uCenter',center);
      rainMat.setFloat('uIntensity',rainAmt);

      const terrain=world.terrain;
      const baseY=terrain?.heightAt?.(px,pz)??py;
      const rdx=px-lastRippleX,rdz=pz-lastRippleZ;
      if(rdx*rdx+rdz*rdz>=1.44){
        lastRippleX=px;lastRippleZ=pz;
        if(terrain?.heightAt){
          for(let i=0;i<rippleCount;i++){
            const hy=terrain.heightAt(px+rippleSeeds[i*4],pz+rippleSeeds[i*4+1]);
            rippleHeights[i]=Number.isFinite(hy)?hy-baseY:0;
          }
        }else{
          rippleHeights.fill(0);
        }
        rippleMesh.thinInstanceBufferUpdated('rippleY');
      }
      center.set(px,baseY,pz);
      rippleMat.setFloat('uTime',seconds);
      rippleMat.setVector3('uCenter',center);
      rippleMat.setFloat('uIntensity',rainAmt);
    }
  }

  applyVisibility();
  return {
    glowMesh,rainMesh,rippleMesh,caveVeilMesh,
    syncState,onMapChanged,update,
    inspect:()=>({
      disposed,enabled,mode,rainAmount,
      moteCount,rainCount,rippleCount,
      draws:(glowMesh.isEnabled()?1:0)+(rainMesh.isEnabled()?1:0)+(rippleMesh.isEnabled()?1:0)+(caveVeilMesh.isEnabled()?1:0),
      extraTextureBytes:0,
    }),
    dispose(){
      if(disposed)return;
      disposed=true;
      glowMesh.dispose();glowMat.dispose();
      rainMesh.dispose();rainMat.dispose();
      rippleMesh.dispose();rippleMat.dispose();
      caveVeilMesh.dispose();caveVeilMat.dispose();
    },
  };
}
