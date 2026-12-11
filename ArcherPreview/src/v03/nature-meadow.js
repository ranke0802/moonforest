// MoonForest 0.3 procedural meadow grass & wildflower system.
// Renders across outdoor maps (village, great-plains, monster-forest) with:
//   - 2 ThinInstance draw calls total (curved grass tufts + 3-color wildflowers)
//   - 0 MB extra texture memory (binds world.floorMaterial.diffuseTexture directly)
//   - Deterministic chunked world-space placement around the player (0 per-frame alloc)
//   - Seamless ground color inheritance matching Babylon StandardMaterial gamma/exposure/contrast
//   - Automatic road/soil fade from the ground alpha soilMask + obstacle/stream avoidance
//   - Dual-wave GPU wind + player footstep bend with trailing recovery
import {Color3,Constants,Matrix,Mesh,ShaderMaterial,Vector2,Vector3,Vector4,VertexBuffer,VertexData} from '@babylonjs/core';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex.js';
import {PLAINS_STREAM} from '../great-plains-layout-base.js';

const GRASS_VERTEX=`precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 grassMeta; // x=heightScale, y=windPhase, z=tintSeed, w=fadeSeed
#include<instancesDeclaration>
uniform mat4 viewProjection;
uniform float uTime;
uniform float uWindStrength;
uniform vec4 uPlayerPos;   // x,y,z, bendRadius
uniform vec4 uTrailPos;    // x,y,z, trailStrength
uniform vec4 uMeadowRange; // x=centerX, y=centerZ, z=fadeStart, w=fadeEnd
uniform vec2 uTerrainBounds; // x=half, y=1/size
uniform vec2 uGroundUvScale; // x=vScale, y=vOffset
uniform float uHasGroundMap;
uniform sampler2D uGroundMap;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vGroundRgb;
varying float vFade;
varying float vTintSeed;
void main(void){
  #include<instancesVertex>
  vec4 baseWorld=finalWorld*vec4(0.0,0.0,0.0,1.0);
  float distCenter=length(baseWorld.xz-uMeadowRange.xy);
  float rangeFade=1.0-smoothstep(uMeadowRange.z,uMeadowRange.w,distCenter);
  float roadFade=1.0;
  vec3 gCol=vec3(0.18,0.29,0.12);
  if(uHasGroundMap>0.5){
    vec2 gUv=vec2((baseWorld.x+uTerrainBounds.x)*uTerrainBounds.y,(baseWorld.z+uTerrainBounds.x)*uTerrainBounds.y);
    gUv.y=gUv.y*uGroundUvScale.x+uGroundUvScale.y;
    vec4 gSample=texture2D(uGroundMap,clamp(gUv,0.002,0.998));
    gCol=gSample.rgb;
    // Soil mask is encoded in alpha [64..255]; high values mark roads/dirt patches.
    if(gSample.a>0.26&&gSample.a<0.995){
      float soil=clamp((gSample.a*255.0-64.0)/191.0,0.0,1.0);
      roadFade=1.0-smoothstep(0.16,0.48,soil);
    }
  }
  float scaleFade=rangeFade*roadFade;
  vec3 localPos=position;
  localPos.y*=scaleFade;
  vec4 worldPos=finalWorld*vec4(localPos,1.0);
  float bend=uv.y*uv.y;
  float w1=sin(uTime*2.15+baseWorld.x*0.24+baseWorld.z*0.16+grassMeta.y);
  float w2=sin(uTime*3.85+baseWorld.x*0.62-baseWorld.z*0.48+grassMeta.y*1.7)*0.45;
  float gust=(w1+w2)*0.115*uWindStrength*bend*scaleFade;
  worldPos.x+=gust;
  worldPos.z+=gust*0.58;
  worldPos.y-=abs(gust)*0.18;
  // Player footstep bend + smooth trail recovery
  vec2 toBlade=baseWorld.xz-uPlayerPos.xz;
  float dP=length(toBlade);
  if(dP<uPlayerPos.w&&dP>0.001){
    float push=pow(1.0-dP/uPlayerPos.w,1.65)*bend*scaleFade;
    vec2 dir=toBlade/dP;
    worldPos.xz+=dir*push*0.58;
    worldPos.y-=push*0.36;
  }
  if(uTrailPos.w>0.01){
    vec2 toTrail=baseWorld.xz-uTrailPos.xz;
    float dT=length(toTrail);
    if(dT<uPlayerPos.w*0.92&&dT>0.001){
      float pushT=pow(1.0-dT/(uPlayerPos.w*0.92),1.7)*uTrailPos.w*bend*scaleFade;
      vec2 dirT=toTrail/dT;
      worldPos.xz+=dirT*pushT*0.42;
      worldPos.y-=pushT*0.26;
    }
  }
  vUv=uv;
  vWorldPos=worldPos.xyz;
  vGroundRgb=gCol;
  vFade=scaleFade;
  vTintSeed=grassMeta.z;
  gl_Position=viewProjection*worldPos;
}`;

const GRASS_FRAGMENT=`precision highp float;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vGroundRgb;
varying float vFade;
varying float vTintSeed;
uniform vec3 uEyePos;
uniform vec3 uSunDir;
uniform vec3 uSunTint;
uniform vec3 uShadowTint;
uniform vec3 uTipTint;
uniform vec3 uFogColor;
uniform vec2 uFogRange;
uniform vec2 uImageProc; // x=exposure, y=contrast
uniform float uHasGroundMap;
void main(void){
  if(vFade<0.05)discard;
  // Ground KTX2 is sampled in linear space (useSRGBBuffer=true on WebGL2).
  // Match Babylon StandardMaterial's exposure -> gamma(1/2.2) -> contrast pipeline
  // so grass roots blend seamlessly into the exact ground pixel beneath them.
  vec3 baseLin=vGroundRgb;
  if(uHasGroundMap<0.5)baseLin=vec3(0.14,0.24,0.09);
  vec3 tipLin=baseLin*uTipTint*(0.92+vTintSeed*0.18);
  vec3 col=mix(baseLin*0.94,tipLin,smoothstep(0.05,0.92,vUv.y));
  float sunWrap=clamp(0.68+0.32*dot(normalize(uSunDir),vec3(0.0,1.0,0.0)),0.55,1.05);
  col*=mix(uShadowTint,uSunTint,0.35+0.65*vUv.y)*sunWrap;
  // Subtle backlit translucency near blade tips
  vec3 viewDir=normalize(uEyePos-vWorldPos);
  float backLit=pow(clamp(dot(-viewDir,normalize(uSunDir)),0.0,1.0),3.0)*vUv.y*0.22;
  col+=tipLin*backLit;
  // Match scene imageProcessing (linear -> exposure -> sRGB -> contrast)
  col=max(col*uImageProc.x,vec3(0.0));
  col=pow(col,vec3(1.0/2.2));
  col=clamp(col,0.0,1.0);
  float cAmt=uImageProc.y-1.0;
  col=mix(col,col*col*(3.0-2.0*col),clamp(cAmt,0.0,1.0));
  float dist=length(uEyePos-vWorldPos);
  float fog=clamp((dist-uFogRange.x)/max(1.0,uFogRange.y-uFogRange.x),0.0,1.0);
  col=mix(col,uFogColor,fog);
  gl_FragColor=vec4(col,1.0);
}`;

const FLOWER_VERTEX=`precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute float partMask; // 0 = stem/leaf, 1 = petal
attribute vec4 flowerMeta; // x=colorIdx(0..2), y=windPhase, z=tintSeed, w=reserved
#include<instancesDeclaration>
uniform mat4 viewProjection;
uniform float uTime;
uniform float uWindStrength;
uniform vec4 uPlayerPos;
uniform vec4 uTrailPos;
uniform vec4 uMeadowRange;
uniform vec2 uTerrainBounds;
uniform vec2 uGroundUvScale;
uniform float uHasGroundMap;
uniform sampler2D uGroundMap;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vGroundRgb;
varying float vPart;
varying float vColorIdx;
varying float vFade;
void main(void){
  #include<instancesVertex>
  vec4 baseWorld=finalWorld*vec4(0.0,0.0,0.0,1.0);
  float distCenter=length(baseWorld.xz-uMeadowRange.xy);
  float rangeFade=1.0-smoothstep(uMeadowRange.z,uMeadowRange.w,distCenter);
  float roadFade=1.0;
  vec3 gCol=vec3(0.18,0.29,0.12);
  if(uHasGroundMap>0.5){
    vec2 gUv=vec2((baseWorld.x+uTerrainBounds.x)*uTerrainBounds.y,(baseWorld.z+uTerrainBounds.x)*uTerrainBounds.y);
    gUv.y=gUv.y*uGroundUvScale.x+uGroundUvScale.y;
    vec4 gSample=texture2D(uGroundMap,clamp(gUv,0.002,0.998));
    gCol=gSample.rgb;
    if(gSample.a>0.26&&gSample.a<0.995){
      float soil=clamp((gSample.a*255.0-64.0)/191.0,0.0,1.0);
      roadFade=1.0-smoothstep(0.14,0.42,soil);
    }
  }
  float scaleFade=rangeFade*roadFade;
  vec3 localPos=position;
  localPos.y*=scaleFade;
  vec4 worldPos=finalWorld*vec4(localPos,1.0);
  float bend=uv.y*uv.y;
  float gust=(sin(uTime*2.15+baseWorld.x*0.24+baseWorld.z*0.16+flowerMeta.y)+sin(uTime*3.6+baseWorld.z*0.5)*0.4)*0.12*uWindStrength*bend*scaleFade;
  worldPos.x+=gust;
  worldPos.z+=gust*0.55;
  vec2 toBlade=baseWorld.xz-uPlayerPos.xz;
  float dP=length(toBlade);
  if(dP<uPlayerPos.w&&dP>0.001){
    float push=pow(1.0-dP/uPlayerPos.w,1.65)*bend*scaleFade;
    vec2 dir=toBlade/dP;
    worldPos.xz+=dir*push*0.56;
    worldPos.y-=push*0.34;
  }
  vUv=uv;vWorldPos=worldPos.xyz;vGroundRgb=gCol;vPart=partMask;vColorIdx=flowerMeta.x;vFade=scaleFade;
  gl_Position=viewProjection*worldPos;
}`;

const FLOWER_FRAGMENT=`precision highp float;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vGroundRgb;
varying float vPart;
varying float vColorIdx;
varying float vFade;
uniform vec3 uEyePos;
uniform vec3 uSunTint;
uniform vec3 uShadowTint;
uniform vec3 uFogColor;
uniform vec2 uFogRange;
uniform vec2 uImageProc;
uniform float uNightMode;
void main(void){
  if(vFade<0.05)discard;
  vec3 col;
  if(vPart<0.5){
    col=vGroundRgb*vec3(0.95,1.08,0.88)*mix(uShadowTint,uSunTint,0.5+0.5*vUv.y);
  }else{
    // 3 natural wildflower hues (daisy white, buttercup gold, meadow lavender)
    // In moonlit forest mode, shift gently toward soft luminous moon-blossoms.
    vec3 c0=mix(vec3(0.92,0.90,0.82),vec3(0.62,0.86,0.95),uNightMode);
    vec3 c1=mix(vec3(0.96,0.78,0.22),vec3(0.70,0.88,0.55),uNightMode);
    vec3 c2=mix(vec3(0.68,0.56,0.94),vec3(0.56,0.68,0.98),uNightMode);
    vec3 petal=vColorIdx<0.5?c0:(vColorIdx<1.5?c1:c2);
    col=petal*mix(uSunTint,vec3(1.0),0.35);
    col+=petal*uNightMode*0.32;
  }
  col=max(col*uImageProc.x,vec3(0.0));
  col=pow(col,vec3(1.0/2.2));
  col=clamp(col,0.0,1.0);
  float cAmt=uImageProc.y-1.0;
  col=mix(col,col*col*(3.0-2.0*col),clamp(cAmt,0.0,1.0));
  float dist=length(uEyePos-vWorldPos);
  float fog=clamp((dist-uFogRange.x)/max(1.0,uFogRange.y-uFogRange.x),0.0,1.0);
  col=mix(col,uFogColor,fog);
  gl_FragColor=vec4(col,1.0);
}`;

// Build a 5-blade curved grass tuft (15 triangles total, no alpha test needed).
function buildGrassTuftMesh(scene){
  const positions=[],uvs=[],indices=[];
  const blades=5;
  for(let b=0;b<blades;b++){
    const angle=(b/blades)*Math.PI*2+(b%2)*0.31;
    const ca=Math.cos(angle),sa=Math.sin(angle);
    const rx=-sa,rz=ca;
    const rad=0.055+(b%3)*0.025;
    const bx=ca*rad,bz=sa*rad;
    const h=0.28+(b%3)*0.085;
    const lean=0.10+(b%2)*0.055;
    const w0=0.044,w1=0.028;
    const base=positions.length/3;
    // Row 0 (root)
    positions.push(bx-rx*w0,0,bz-rz*w0, bx+rx*w0,0,bz+rz*w0);
    uvs.push(0,0, 1,0);
    // Row 1 (mid)
    const mx=bx+ca*lean*0.38,mz=bz+sa*lean*0.38,my=h*0.52;
    positions.push(mx-rx*w1,my,mz-rz*w1, mx+rx*w1,my,mz+rz*w1);
    uvs.push(0,0.52, 1,0.52);
    // Tip
    positions.push(bx+ca*lean,h,bz+sa*lean);
    uvs.push(0.5,1.0);
    indices.push(base,base+1,base+2, base+1,base+3,base+2, base+2,base+3,base+4);
  }
  const mesh=new Mesh('v03-meadow-grass',scene);
  const vd=new VertexData();
  vd.positions=positions;vd.uvs=uvs;vd.indices=indices;
  vd.applyToMesh(mesh,false);
  mesh.isPickable=false;mesh.receiveShadows=false;mesh.alwaysSelectAsActiveMesh=true;
  return mesh;
}

// Build a 3-blossom wildflower cluster (18 triangles total: 3 stems + 3 crossed petal heads).
function buildWildflowerMesh(scene){
  const positions=[],uvs=[],masks=[],indices=[];
  const stalks=3;
  for(let s=0;s<stalks;s++){
    const a=s*2.12+0.4,r=0.065+s*0.022;
    const ox=Math.cos(a)*r,oz=Math.sin(a)*r;
    const h=0.30+s*0.055,lx=Math.cos(a)*0.06,lz=Math.sin(a)*0.06;
    const rx=-Math.sin(a)*0.015,rz=Math.cos(a)*0.015;
    // Stem quad (2 tris)
    let base=positions.length/3;
    positions.push(ox-rx,0,oz-rz, ox+rx,0,oz+rz, ox+lx-rx*0.6,h,oz+lz-rz*0.6, ox+lx+rx*0.6,h,oz+lz+rz*0.6);
    uvs.push(0,0, 1,0, 0,0.9, 1,0.9);
    masks.push(0,0,0,0);
    indices.push(base,base+1,base+2, base+1,base+3,base+2);
    // Blossom star (2 tilted quads = 4 tris)
    const cx=ox+lx,cy=h+0.015,cz=oz+lz,pr=0.055;
    for(let q=0;q<2;q++){
      const qa=a+q*Math.PI*0.5;
      const dx=Math.cos(qa)*pr,dz=Math.sin(qa)*pr;
      const px=-dz,pz=dx;
      base=positions.length/3;
      positions.push(cx-dx,cy-0.01,cz-dz, cx+dx,cy-0.01,cz+dz, cx-px,cy+0.025,cz-pz, cx+px,cy+0.025,cz+pz);
      uvs.push(0,1, 1,1, 0,1, 1,1);
      masks.push(1,1,1,1);
      indices.push(base,base+1,base+2, base+1,base+3,base+2);
    }
  }
  const mesh=new Mesh('v03-meadow-flowers',scene);
  const vd=new VertexData();
  vd.positions=positions;vd.uvs=uvs;vd.indices=indices;
  vd.applyToMesh(mesh,false);
  mesh.setVerticesData('partMask',masks,false,1);
  mesh.isPickable=false;mesh.receiveShadows=false;mesh.alwaysSelectAsActiveMesh=true;
  return mesh;
}

function cellHash(ix,iz,k){
  let h=Math.imul(ix,374761393)^Math.imul(iz,668265263)^Math.imul(k,1442695041);
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967295;
}

function nearPlainsStream(x,z){
  // Quick bounding box rejection for the eastern river strip in great-plains
  if(x<56||x>101)return false;
  for(let i=0;i<PLAINS_STREAM.length;i+=2){
    const p=PLAINS_STREAM[i];
    const dx=x-p[0],dz=z-p[1];
    if(dx*dx+dz*dz<7.8)return true;
  }
  return false;
}

function writeMatrix(buf,offset,x,y,z,rotY,sx,sy,sz){
  const c=Math.cos(rotY),s=Math.sin(rotY);
  buf[offset]=c*sx;    buf[offset+1]=0;  buf[offset+2]=-s*sx; buf[offset+3]=0;
  buf[offset+4]=0;     buf[offset+5]=sy; buf[offset+6]=0;     buf[offset+7]=0;
  buf[offset+8]=s*sz;  buf[offset+9]=0;  buf[offset+10]=c*sz; buf[offset+11]=0;
  buf[offset+12]=x;    buf[offset+13]=y; buf[offset+14]=z;    buf[offset+15]=1;
}

export function createV03NatureMeadow(world,{ios=false}={}){
  const scene=world.scene;
  const touch=!!world.touchDevice;
  // Tight mobile/iOS triangle budget:
  //   iOS:     1,350 tufts * 15 + 160 flowers * 18 = 23,130 tris (2 draws, 0 MB tex)
  //   Android: 1,750 tufts * 15 + 210 flowers * 18 = 30,030 tris (2 draws, 0 MB tex)
  //   Desktop: 2,900 tufts * 15 + 360 flowers * 18 = 50,000 tris (2 draws, 0 MB tex)
  // Combined with 0.3 background outlines OFF (-107,419 tris), net triangles drop sharply!
  const maxGrass=ios?1350:touch?1750:2900;
  const maxFlowers=ios?160:touch?210:360;
  const chunkSize=8;
  const chunkRadius=ios?3:touch?3:4; // 7x7=49 chunks (28m radius) on mobile, 9x9=81 chunks (36m) on desktop
  const maxRange=(chunkRadius+0.45)*chunkSize;
  const grassPerChunk=Math.max(12,Math.floor(maxGrass/((chunkRadius*2+1)**2)));
  const flowersPerChunk=Math.max(2,Math.floor(maxFlowers/((chunkRadius*2+1)**2)));

  const grassMesh=buildGrassTuftMesh(scene);
  const flowerMesh=buildWildflowerMesh(scene);

  const grassMat=new ShaderMaterial('v03-meadow-grass-mat',scene,{vertexSource:GRASS_VERTEX,fragmentSource:GRASS_FRAGMENT},{
    attributes:['position','uv','grassMeta'],
    uniforms:['world','viewProjection','uTime','uWindStrength','uPlayerPos','uTrailPos','uMeadowRange','uTerrainBounds','uGroundUvScale','uHasGroundMap','uEyePos','uSunDir','uSunTint','uShadowTint','uTipTint','uFogColor','uFogRange','uImageProc'],
    samplers:['uGroundMap'],
    needAlphaBlending:false,
    needAlphaTesting:false,
  });
  grassMat.backFaceCulling=false;
  grassMesh.material=grassMat;

  const flowerMat=new ShaderMaterial('v03-meadow-flower-mat',scene,{vertexSource:FLOWER_VERTEX,fragmentSource:FLOWER_FRAGMENT},{
    attributes:['position','uv','partMask','flowerMeta'],
    uniforms:['world','viewProjection','uTime','uWindStrength','uPlayerPos','uTrailPos','uMeadowRange','uTerrainBounds','uGroundUvScale','uHasGroundMap','uEyePos','uSunTint','uShadowTint','uFogColor','uFogRange','uImageProc','uNightMode'],
    samplers:['uGroundMap'],
    needAlphaBlending:false,
    needAlphaTesting:false,
  });
  flowerMat.backFaceCulling=false;
  flowerMesh.material=flowerMat;

  // Pre-allocated static ThinInstance buffers (zero per-frame heap allocations)
  const grassMatrices=new Float32Array(maxGrass*16);
  const grassMeta=new Float32Array(maxGrass*4);
  const flowerMatrices=new Float32Array(maxFlowers*16);
  const flowerMeta=new Float32Array(maxFlowers*4);

  grassMesh.thinInstanceSetBuffer('matrix',grassMatrices,16,false);
  grassMesh.thinInstanceSetBuffer('grassMeta',grassMeta,4,false);
  grassMesh.thinInstanceCount=0;

  flowerMesh.thinInstanceSetBuffer('matrix',flowerMatrices,16,false);
  flowerMesh.thinInstanceSetBuffer('flowerMeta',flowerMeta,4,false);
  flowerMesh.thinInstanceCount=0;

  const playerVec=new Vector4(0,0,0,1.35);
  const trailVec=new Vector4(0,0,0,0);
  const rangeVec=new Vector4(0,0,maxRange*0.70,maxRange);
  const terrainBounds=new Vector2(144,1/288);
  const groundUvScale=new Vector2(1,0);
  const sunTint=new Color3(1,1,1),shadowTint=new Color3(0.65,0.82,0.92),tipTint=new Color3(1.15,1.22,0.88);
  const fogRange=new Vector2(65,120),imageProc=new Vector2(1.15,1.08);
  const fallbackSun=new Vector3(0.4,0.9,0.3);

  let enabled=false,disposed=false,mapId=world.mapId??'village';
  let lastChunkX=1e9,lastChunkZ=1e9,hasGroundTexture=false;
  let trailX=0,trailZ=0,trailInit=false,trailStrength=0;
  const chunkCache=new Map();

  function setVisible(on){
    if(disposed)return;
    const show=!!on&&!world.cave;
    grassMesh.setEnabled(show);
    flowerMesh.setEnabled(show);
  }

  function bindGroundTexture(){
    if(disposed)return;
    const tex=world.floorMaterial?.diffuseTexture??null;
    const size=world.terrain?.size??288,half=world.terrain?.half??size*0.5;
    terrainBounds.set(half,1/Math.max(1,size));
    if(tex&&!tex.isDisposed?.()){
      hasGroundTexture=true;
      groundUvScale.set(tex.vScale??1,tex.vOffset??0);
      grassMat.setTexture('uGroundMap',tex);
      flowerMat.setTexture('uGroundMap',tex);
    }else{
      hasGroundTexture=false;
      groundUvScale.set(1,0);
    }
    for(const mat of [grassMat,flowerMat]){
      mat.setVector2('uTerrainBounds',terrainBounds);
      mat.setVector2('uGroundUvScale',groundUvScale);
      mat.setFloat('uHasGroundMap',hasGroundTexture?1:0);
    }
  }

  function isPlayableSpot(x,z){
    const limit=mapId==='great-plains'?102:mapId==='monster-forest'?74:56;
    if(x*x+z*z>limit*limit)return false;
    if(mapId==='great-plains'&&nearPlainsStream(x,z))return false;
    // Avoid steep cliff faces (height gradient > 0.72)
    const terrain=world.terrain;
    if(terrain?.heightAt){
      const h0=terrain.heightAt(x,z);
      const hx=terrain.heightAt(x+0.8,z),hz=terrain.heightAt(x,z+0.8);
      if(Math.abs(hx-h0)>0.62||Math.abs(hz-h0)>0.62)return false;
    }
    if(world.navigation?.free&&!world.navigation.free({x,z},0.45))return false;
    return true;
  }

  function buildChunk(cx,cz){
    const key=`${cx},${cz}`;
    const existing=chunkCache.get(key);
    if(existing)return existing;
    const x0=cx*chunkSize,z0=cz*chunkSize;
    const grass=[],flowers=[];
    const terrain=world.terrain;
    const densityBoost=mapId==='village'?0.78:mapId==='monster-forest'?0.88:1.0;
    const gTarget=Math.round(grassPerChunk*densityBoost);
    for(let i=0;i<gTarget;i++){
      const rx=cellHash(cx,cz,i*4+1),rz=cellHash(cx,cz,i*4+2);
      const x=x0+rx*chunkSize,z=z0+rz*chunkSize;
      if(!isPlayableSpot(x,z))continue;
      const y=(terrain?.heightAt?.(x,z)??0)-0.025;
      const r3=cellHash(cx,cz,i*4+3),r4=cellHash(cx,cz,i*4+4);
      const s=0.72+r3*0.76;
      grass.push(x,y,z,r4*Math.PI*2,s,0.75+r3*0.72,r3*6.283,r4);
    }
    const fTarget=Math.round(flowersPerChunk*(mapId==='great-plains'?1.1:0.75));
    for(let i=0;i<fTarget;i++){
      const rx=cellHash(cx+71,cz-37,i*4+1),rz=cellHash(cx+71,cz-37,i*4+2);
      const x=x0+rx*chunkSize,z=z0+rz*chunkSize;
      if(!isPlayableSpot(x,z))continue;
      const y=(terrain?.heightAt?.(x,z)??0)-0.02;
      const r3=cellHash(cx+71,cz-37,i*4+3),r4=cellHash(cx+71,cz-37,i*4+4);
      const s=0.78+r3*0.58;
      const colorIdx=r4<0.42?0:r4<0.74?1:2;
      flowers.push(x,y,z,r3*Math.PI*2,s,colorIdx,r4*6.283,r3);
    }
    const data={grass,flowers};
    if(chunkCache.size>220)chunkCache.clear();
    chunkCache.set(key,data);
    return data;
  }

  function rebuildAround(px,pz){
    const cx=Math.floor(px/chunkSize),cz=Math.floor(pz/chunkSize);
    if(cx===lastChunkX&&cz===lastChunkZ)return;
    lastChunkX=cx;lastChunkZ=cz;
    let gCount=0,fCount=0;
    for(let dz=-chunkRadius;dz<=chunkRadius;dz++){
      for(let dx=-chunkRadius;dx<=chunkRadius;dx++){
        const chunk=buildChunk(cx+dx,cz+dz);
        const g=chunk.grass;
        for(let i=0;i<g.length&&gCount<maxGrass;i+=8){
          writeMatrix(grassMatrices,gCount*16,g[i],g[i+1],g[i+2],g[i+3],g[i+4],g[i+5],g[i+4]);
          const mo=gCount*4;
          grassMeta[mo]=g[i+5];grassMeta[mo+1]=g[i+6];grassMeta[mo+2]=g[i+7];grassMeta[mo+3]=1;
          gCount++;
        }
        const f=chunk.flowers;
        for(let i=0;i<f.length&&fCount<maxFlowers;i+=8){
          writeMatrix(flowerMatrices,fCount*16,f[i],f[i+1],f[i+2],f[i+3],f[i+4],f[i+4],f[i+4]);
          const fo=fCount*4;
          flowerMeta[fo]=f[i+5];flowerMeta[fo+1]=f[i+6];flowerMeta[fo+2]=f[i+7];flowerMeta[fo+3]=1;
          fCount++;
        }
      }
    }
    grassMesh.thinInstanceCount=gCount;
    grassMesh.thinInstanceBufferUpdated('matrix');
    grassMesh.thinInstanceBufferUpdated('grassMeta');
    flowerMesh.thinInstanceCount=fCount;
    flowerMesh.thinInstanceBufferUpdated('matrix');
    flowerMesh.thinInstanceBufferUpdated('flowerMeta');
  }

  function syncState(state){
    if(disposed)return;
    enabled=!!state?.nature&&!world.cave;
    setVisible(enabled);
    if(enabled&&!hasGroundTexture&&world.floorMaterial?.diffuseTexture)bindGroundTexture();
  }

  function onMapChanged(){
    if(disposed)return;
    mapId=world.mapId??'village';
    chunkCache.clear();
    lastChunkX=1e9;lastChunkZ=1e9;
    hasGroundTexture=false;
    trailInit=false;trailStrength=0;
    grassMesh.thinInstanceCount=0;
    flowerMesh.thinInstanceCount=0;
    setVisible(enabled&&!world.cave);
  }

  function update(seconds,dt,playerPos,state){
    if(disposed||!enabled||world.cave)return;
    if(!hasGroundTexture&&world.floorMaterial?.diffuseTexture)bindGroundTexture();
    const px=Number.isFinite(playerPos?.x)?playerPos.x:0;
    const py=Number.isFinite(playerPos?.y)?playerPos.y:0;
    const pz=Number.isFinite(playerPos?.z)?playerPos.z:0;
    rebuildAround(px,pz);

    // Smooth trail recovery behind player movement
    if(!trailInit){trailX=px;trailZ=pz;trailInit=true;trailStrength=0;}
    else{
      const step=Math.hypot(px-trailX,pz-trailZ);
      const rate=Math.min(1,(dt||0.016)*3.2);
      trailX+=(px-trailX)*rate;trailZ+=(pz-trailZ)*rate;
      trailStrength=Math.min(1,step*1.4);
    }
    playerVec.set(px,py,pz,1.35);
    trailVec.set(trailX,py,trailZ,trailStrength);
    rangeVec.set(px,pz,maxRange*0.68,maxRange);

    const windBoost=state?.weatherMode==='rain'?1.55:state?.weatherMode==='cloudy'?1.2:1.0;
    const eye=world.camera?.globalPosition??world.camera?.position??Vector3.Zero();
    const sun=world.lighting?.direction??fallbackSun;
    const sTint=state?.sunTint??[1,1,1],shTint=state?.shadowTint??[0.64,0.82,0.92],tTint=state?.grassTipTint??[1.14,1.2,0.88];
    sunTint.set(sTint[0],sTint[1],sTint[2]);
    shadowTint.set(shTint[0],shTint[1],shTint[2]);
    tipTint.set(tTint[0],tTint[1],tTint[2]);
    fogRange.set(scene.fogStart??65,Math.max((scene.fogStart??65)+1,scene.fogEnd??120));
    imageProc.set(scene.imageProcessingConfiguration?.exposure??1.15,scene.imageProcessingConfiguration?.contrast??1.08);
    const nightAmt=state?.skyNight??0;

    grassMat.setFloat('uTime',seconds);
    grassMat.setFloat('uWindStrength',windBoost);
    grassMat.setVector4('uPlayerPos',playerVec);
    grassMat.setVector4('uTrailPos',trailVec);
    grassMat.setVector4('uMeadowRange',rangeVec);
    grassMat.setVector3('uEyePos',eye);
    grassMat.setVector3('uSunDir',sun);
    grassMat.setColor3('uSunTint',sunTint);
    grassMat.setColor3('uShadowTint',shadowTint);
    grassMat.setColor3('uTipTint',tipTint);
    grassMat.setColor3('uFogColor',scene.fogColor??Color3.Black());
    grassMat.setVector2('uFogRange',fogRange);
    grassMat.setVector2('uImageProc',imageProc);

    flowerMat.setFloat('uTime',seconds);
    flowerMat.setFloat('uWindStrength',windBoost);
    flowerMat.setVector4('uPlayerPos',playerVec);
    flowerMat.setVector4('uTrailPos',trailVec);
    flowerMat.setVector4('uMeadowRange',rangeVec);
    flowerMat.setVector3('uEyePos',eye);
    flowerMat.setColor3('uSunTint',sunTint);
    flowerMat.setColor3('uShadowTint',shadowTint);
    flowerMat.setColor3('uFogColor',scene.fogColor??Color3.Black());
    flowerMat.setVector2('uFogRange',fogRange);
    flowerMat.setVector2('uImageProc',imageProc);
    flowerMat.setFloat('uNightMode',nightAmt);
  }

  bindGroundTexture();
  setVisible(false);

  return {
    grassMesh,
    flowerMesh,
    bindGroundTexture,
    syncState,
    onMapChanged,
    update,
    inspect:()=>({
      disposed,
      enabled,
      maxGrass,
      maxFlowers,
      grassCount:grassMesh.thinInstanceCount,
      flowerCount:flowerMesh.thinInstanceCount,
      draws:enabled&&!world.cave?2:0,
      extraTextureBytes:0,
    }),
    dispose(){
      if(disposed)return;
      disposed=true;
      chunkCache.clear();
      grassMesh.dispose();
      flowerMesh.dispose();
      grassMat.dispose();
      flowerMat.dispose();
    },
  };
}
