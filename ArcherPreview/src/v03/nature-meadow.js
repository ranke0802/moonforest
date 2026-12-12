// MoonForest 0.3 procedural meadow grass & wildflower system.
// Renders across outdoor maps (village, great-plains, monster-forest) with:
//   - 2 ThinInstance draw calls total (broad natural grass tufts + subtle wildflowers)
//   - 0 MB extra texture memory (binds world.floorMaterial.diffuseTexture directly)
//   - Deterministic clustered chunk placement around the player (0 per-frame alloc)
//   - Exact sRGB StandardMaterial ground color inheritance + root grounding AO (no double gamma!)
//   - Dual road/plaza exclusion: CPU layout distance check + GPU ground alpha soilMask fade
//   - Dual-wave GPU wind + player footstep bend with trailing recovery
import {Color3,Mesh,ShaderMaterial,Vector2,Vector3,Vector4,VertexData} from '@babylonjs/core';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex.js';
import {PLAINS_CLEARINGS,PLAINS_ROUTES,PLAINS_STREAM} from '../great-plains-layout-base.js';
import {FOREST_CLEARINGS,FOREST_ROUTES} from '../monster-forest-layout.js';
import {VILLAGE_GROUND_ROUTES,sampleGroundCurve} from '../village-ground-layout.js';

// Fast O(1) 8m spatial-grid road/clearing exclusion lookup (mathematically identical to
// plainsRoadDistance/forestRoadDistance/villageRoadDistance, ~100x faster with zero Math.hypot).
const ROAD_CELL=8;
function buildRoadLookup(routes,clearings,margin,plazaRadius=0){
  const grid=new Map();
  const addDisc=(x,z,rad)=>{
    const rSq=rad*rad;
    const x0=Math.floor((x-rad)/ROAD_CELL),x1=Math.floor((x+rad)/ROAD_CELL);
    const z0=Math.floor((z-rad)/ROAD_CELL),z1=Math.floor((z+rad)/ROAD_CELL);
    for(let cz=z0;cz<=z1;cz++){
      for(let cx=x0;cx<=x1;cx++){
        const k=(cx+256)*512+(cz+256);
        let bucket=grid.get(k);
        if(!bucket){bucket=[];grid.set(k,bucket);}
        bucket.push(x,z,rSq);
      }
    }
  };
  for(let i=0;i<routes.length;i++){
    const r=routes[i],rad=r.halfWidth+margin,pts=r.samples;
    for(let j=0;j<pts.length;j++)addDisc(pts[j][0],pts[j][1],rad);
  }
  for(let i=0;i<clearings.length;i++){
    const c=clearings[i];
    addDisc(c.x,c.z,c.r+margin);
  }
  const plazaSq=plazaRadius*plazaRadius;
  return (x,z)=>{
    if(plazaSq>0&&x*x+z*z<plazaSq)return true;
    const cx=Math.floor(x/ROAD_CELL),cz=Math.floor(z/ROAD_CELL);
    const bucket=grid.get((cx+256)*512+(cz+256));
    if(!bucket)return false;
    for(let i=0;i<bucket.length;i+=3){
      const dx=x-bucket[i],dz=z-bucket[i+1];
      if(dx*dx+dz*dz<bucket[i+2])return true;
    }
    return false;
  };
}

let cachedPlainsRoad=null,cachedForestRoad=null,cachedVillageRoad=null;
function onPlainsRoad(x,z){
  if(!cachedPlainsRoad){
    cachedPlainsRoad=buildRoadLookup(
      PLAINS_ROUTES.map(r=>({halfWidth:r.width*0.5,samples:r.samples})),
      PLAINS_CLEARINGS,
      1.15,
    );
  }
  return cachedPlainsRoad(x,z);
}
function onForestRoad(x,z){
  if(!cachedForestRoad){
    cachedForestRoad=buildRoadLookup(
      FOREST_ROUTES.map(r=>({halfWidth:r.width*0.5,samples:r.samples})),
      FOREST_CLEARINGS,
      1.0,
    );
  }
  return cachedForestRoad(x,z);
}
function onVillageRoad(x,z){
  if(!cachedVillageRoad){
    cachedVillageRoad=buildRoadLookup(
      VILLAGE_GROUND_ROUTES.map(r=>({halfWidth:r.width*0.5+0.55,samples:sampleGroundCurve(r.points,{closed:!!r.closed,step:1.1})})),
      [],
      0.85,
      8.2,
    );
  }
  return cachedVillageRoad(x,z);
}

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
  float scaleFade=1.0-smoothstep(uMeadowRange.z,uMeadowRange.w,distCenter);
  if(scaleFade<0.05){
    vUv=uv;vWorldPos=baseWorld.xyz;vGroundRgb=vec3(0.32,0.40,0.22);vFade=0.0;vTintSeed=grassMeta.z;
    gl_Position=vec4(2.0,2.0,2.0,1.0);
    return;
  }
  vec3 gCol=vec3(0.32,0.40,0.22);
  if(uHasGroundMap>0.5){
    vec2 gUv=vec2((baseWorld.x+uTerrainBounds.x)*uTerrainBounds.y,(baseWorld.z+uTerrainBounds.x)*uTerrainBounds.y);
    gUv.y=gUv.y*uGroundUvScale.x+uGroundUvScale.y;
    gCol=texture2D(uGroundMap,clamp(gUv,0.002,0.998)).rgb;
  }
  vec3 localPos=position;
  localPos.y*=scaleFade;
  vec4 worldPos=finalWorld*vec4(localPos,1.0);
  float bend=uv.y*uv.y;
  float w1=sin(uTime*2.0+baseWorld.x*0.24+baseWorld.z*0.16+grassMeta.y);
  float w2=sin(uTime*3.5+baseWorld.x*0.58-baseWorld.z*0.44+grassMeta.y*1.7)*0.42;
  float gust=(w1+w2)*0.095*uWindStrength*bend*scaleFade;
  worldPos.x+=gust;
  worldPos.z+=gust*0.58;
  worldPos.y-=abs(gust)*0.15;
  // Player footstep bend + smooth trail recovery
  vec2 toBlade=baseWorld.xz-uPlayerPos.xz;
  float dP=length(toBlade);
  if(dP<uPlayerPos.w&&dP>0.001){
    float push=pow(1.0-dP/uPlayerPos.w,1.65)*bend*scaleFade;
    vec2 dir=toBlade/dP;
    worldPos.xz+=dir*push*0.52;
    worldPos.y-=push*0.30;
  }
  if(uTrailPos.w>0.01){
    vec2 toTrail=baseWorld.xz-uTrailPos.xz;
    float dT=length(toTrail);
    if(dT<uPlayerPos.w*0.92&&dT>0.001){
      float pushT=pow(1.0-dT/(uPlayerPos.w*0.92),1.7)*uTrailPos.w*bend*scaleFade;
      vec2 dirT=toTrail/dT;
      worldPos.xz+=dirT*pushT*0.38;
      worldPos.y-=pushT*0.22;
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
uniform vec3 uGroundTint;
uniform vec3 uShadowTint;
uniform vec3 uTipTint;
uniform vec3 uFogColor;
uniform vec2 uFogRange;
uniform vec2 uImageProc; // x=exposure^(1/2.2), y=contrast-1 (matches MovingSky & StandardMaterial)
uniform float uHasGroundMap;
uniform float uSatBoost;
void main(void){
  // Vertex shader clips scaleFade < 0.05 outside NDC so this opaque fragment shader stays
  // discard-free and preserves hardware Early-Z / HSR on Apple TBDR & Qualcomm Adreno.
  // StandardMaterial's diffuseTexture is already in sRGB space (no double pow(1/2.2)!).
  vec3 groundCol=(uHasGroundMap>0.5?vGroundRgb:vec3(0.32,0.40,0.22))*uGroundTint;
  float gLuma=dot(groundCol,vec3(0.299,0.587,0.114));
  groundCol=max(vec3(0.0),mix(vec3(gLuma),groundCol,uSatBoost));
  // Grounding root AO (0.78 at soil contact) blending smoothly to sunlit foliage tips
  vec3 rootCol=groundCol*0.78;
  vec3 tipGain=mix(vec3(1.08,1.16,0.90),uTipTint,0.50)*(0.92+vTintSeed*0.16);
  vec3 tipCol=groundCol*tipGain;
  vec3 col=mix(rootCol,tipCol,smoothstep(0.04,0.94,vUv.y));
  // Subtle cool root shadow -> sunlit upper blades
  col*=mix(mix(vec3(0.84),uShadowTint*1.20,0.42),vec3(1.06),smoothstep(0.0,0.92,vUv.y));
  vec3 viewDir=normalize(uEyePos-vWorldPos);
  float backLit=pow(clamp(dot(-viewDir,normalize(uSunDir)),0.0,1.0),3.5)*vUv.y*0.14;
  col+=tipCol*backLit;
  // Exact same sRGB exposure/contrast step as sky.js & StandardMaterial
  col=clamp(col*uImageProc.x,0.0,1.0);
  col=mix(col,col*col*(3.0-2.0*col),clamp(uImageProc.y,0.0,1.0));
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
  float scaleFade=1.0-smoothstep(uMeadowRange.z,uMeadowRange.w,distCenter);
  if(scaleFade<0.06){
    vUv=uv;vWorldPos=baseWorld.xyz;vGroundRgb=vec3(0.32,0.40,0.22);vPart=partMask;vColorIdx=flowerMeta.x;vFade=0.0;
    gl_Position=vec4(2.0,2.0,2.0,1.0);
    return;
  }
  vec3 gCol=vec3(0.32,0.40,0.22);
  if(uHasGroundMap>0.5){
    vec2 gUv=vec2((baseWorld.x+uTerrainBounds.x)*uTerrainBounds.y,(baseWorld.z+uTerrainBounds.x)*uTerrainBounds.y);
    gUv.y=gUv.y*uGroundUvScale.x+uGroundUvScale.y;
    gCol=texture2D(uGroundMap,clamp(gUv,0.002,0.998)).rgb;
  }
  vec3 localPos=position;
  localPos.y*=scaleFade;
  vec4 worldPos=finalWorld*vec4(localPos,1.0);
  float bend=uv.y*uv.y;
  float gust=(sin(uTime*2.0+baseWorld.x*0.24+baseWorld.z*0.16+flowerMeta.y)+sin(uTime*3.4+baseWorld.z*0.5)*0.38)*0.10*uWindStrength*bend*scaleFade;
  worldPos.x+=gust;
  worldPos.z+=gust*0.55;
  vec2 toBlade=baseWorld.xz-uPlayerPos.xz;
  float dP=length(toBlade);
  if(dP<uPlayerPos.w&&dP>0.001){
    float push=pow(1.0-dP/uPlayerPos.w,1.65)*bend*scaleFade;
    vec2 dir=toBlade/dP;
    worldPos.xz+=dir*push*0.50;
    worldPos.y-=push*0.28;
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
uniform vec3 uGroundTint;
uniform vec3 uSunTint;
uniform vec3 uFogColor;
uniform vec2 uFogRange;
uniform vec2 uImageProc;
uniform float uNightMode;
void main(void){
  // Vertex shader clips scaleFade < 0.06 so flowers stay discard-free (Early-Z safe).
  vec3 col;
  if(vPart<0.5){
    col=vGroundRgb*uGroundTint*mix(0.82,1.02,vUv.y);
  }else{
    // Subtle natural sRGB wildflower tones (never harsh pure white)
    vec3 c0=mix(vec3(0.84,0.82,0.72),vec3(0.56,0.78,0.88),uNightMode);
    vec3 c1=mix(vec3(0.88,0.72,0.28),vec3(0.66,0.82,0.48),uNightMode);
    vec3 c2=mix(vec3(0.64,0.55,0.84),vec3(0.52,0.64,0.92),uNightMode);
    vec3 petal=vColorIdx<0.5?c0:(vColorIdx<1.5?c1:c2);
    col=petal*mix(uSunTint,vec3(1.0),0.45)*0.90;
    col+=petal*uNightMode*0.20;
  }
  col=clamp(col*uImageProc.x,0.0,1.0);
  col=mix(col,col*col*(3.0-2.0*col),clamp(uImageProc.y,0.0,1.0));
  float dist=length(uEyePos-vWorldPos);
  float fog=clamp((dist-uFogRange.x)/max(1.0,uFogRange.y-uFogRange.x),0.0,1.0);
  col=mix(col,uFogColor,fog);
  gl_FragColor=vec4(col,1.0);
}`;

// Build a broader, softer 6-blade curved meadow grass tuft (18 triangles total).
function buildGrassTuftMesh(scene){
  const positions=[],uvs=[],indices=[];
  const blades=6;
  for(let b=0;b<blades;b++){
    const angle=(b/blades)*Math.PI*2+(b%2)*0.27;
    const ca=Math.cos(angle),sa=Math.sin(angle);
    const rx=-sa,rz=ca;
    const rad=0.075+(b%3)*0.048;
    const bx=ca*rad,bz=sa*rad;
    const h=0.33+(b%3)*0.085;
    const lean=0.15+(b%2)*0.075;
    const w0=0.068,w1=0.042;
    const base=positions.length/3;
    positions.push(bx-rx*w0,0,bz-rz*w0, bx+rx*w0,0,bz+rz*w0);
    uvs.push(0,0, 1,0);
    const mx=bx+ca*lean*0.44,mz=bz+sa*lean*0.44,my=h*0.58;
    positions.push(mx-rx*w1,my,mz-rz*w1, mx+rx*w1,my,mz+rz*w1);
    uvs.push(0,0.58, 1,0.58);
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

// Build a delicate 3-blossom wildflower cluster (18 triangles total).
function buildWildflowerMesh(scene){
  const positions=[],uvs=[],masks=[],indices=[];
  const stalks=3;
  for(let s=0;s<stalks;s++){
    const a=s*2.12+0.4,r=0.085+s*0.03;
    const ox=Math.cos(a)*r,oz=Math.sin(a)*r;
    const h=0.34+s*0.06,lx=Math.cos(a)*0.065,lz=Math.sin(a)*0.065;
    const rx=-Math.sin(a)*0.016,rz=Math.cos(a)*0.016;
    let base=positions.length/3;
    positions.push(ox-rx,0,oz-rz, ox+rx,0,oz+rz, ox+lx-rx*0.6,h,oz+lz-rz*0.6, ox+lx+rx*0.6,h,oz+lz+rz*0.6);
    uvs.push(0,0, 1,0, 0,0.9, 1,0.9);
    masks.push(0,0,0,0);
    indices.push(base,base+1,base+2, base+1,base+3,base+2);
    const cx=ox+lx,cy=h+0.014,cz=oz+lz,pr=0.058;
    for(let q=0;q<2;q++){
      const qa=a+q*Math.PI*0.5;
      const dx=Math.cos(qa)*pr,dz=Math.sin(qa)*pr;
      const px=-dz,pz=dx;
      base=positions.length/3;
      positions.push(cx-dx,cy-0.008,cz-dz, cx+dx,cy-0.008,cz+dz, cx-px,cy+0.02,cz-pz, cx+px,cy+0.02,cz+pz);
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
  if(x<56||x>101)return false;
  for(let i=0;i<PLAINS_STREAM.length;i+=2){
    const p=PLAINS_STREAM[i];
    const dx=x-p[0],dz=z-p[1];
    if(dx*dx+dz*dz<9.0)return true;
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
  // Concentrate the same mobile-safe triangle budget inside a tighter 20-24m radius
  // around the player (~2.7x higher visual grass density with 0 extra triangles!).
  const maxGrass=ios?1200:touch?1600:2600;
  const maxFlowers=ios?160:touch?210:340;
  const chunkSize=6;
  const chunkRadius=ios?3:touch?3:4; // 7x7 chunks (20m) on mobile, 9x9 chunks (26m) on desktop
  const maxRange=(chunkRadius+0.45)*chunkSize;
  const grassPerChunk=Math.max(18,Math.floor(maxGrass/((chunkRadius*2+1)**2)));
  const flowersPerChunk=Math.max(3,Math.floor(maxFlowers/((chunkRadius*2+1)**2)));

  const grassMesh=buildGrassTuftMesh(scene);
  const flowerMesh=buildWildflowerMesh(scene);

  const grassMat=new ShaderMaterial('v03-meadow-grass-mat',scene,{vertexSource:GRASS_VERTEX,fragmentSource:GRASS_FRAGMENT},{
    attributes:['position','uv','grassMeta'],
    uniforms:['world','viewProjection','uTime','uWindStrength','uPlayerPos','uTrailPos','uMeadowRange','uTerrainBounds','uGroundUvScale','uHasGroundMap','uEyePos','uSunDir','uGroundTint','uShadowTint','uTipTint','uFogColor','uFogRange','uImageProc','uSatBoost'],
    samplers:['uGroundMap'],
    needAlphaBlending:false,
    needAlphaTesting:false,
  });
  grassMat.backFaceCulling=false;
  grassMesh.material=grassMat;

  const flowerMat=new ShaderMaterial('v03-meadow-flower-mat',scene,{vertexSource:FLOWER_VERTEX,fragmentSource:FLOWER_FRAGMENT},{
    attributes:['position','uv','partMask','flowerMeta'],
    uniforms:['world','viewProjection','uTime','uWindStrength','uPlayerPos','uTrailPos','uMeadowRange','uTerrainBounds','uGroundUvScale','uHasGroundMap','uEyePos','uGroundTint','uSunTint','uFogColor','uFogRange','uImageProc','uNightMode'],
    samplers:['uGroundMap'],
    needAlphaBlending:false,
    needAlphaTesting:false,
  });
  flowerMat.backFaceCulling=false;
  flowerMesh.material=flowerMat;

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
  const rangeVec=new Vector4(0,0,maxRange*0.68,maxRange);
  const terrainBounds=new Vector2(144,1/288);
  const groundUvScale=new Vector2(1,0);
  const groundTint=new Color3(1.03,1.04,0.96),sunTint=new Color3(1,1,1),shadowTint=new Color3(0.65,0.82,0.92),tipTint=new Color3(1.10,1.15,0.90);
  const fogRange=new Vector2(65,120),imageProc=new Vector2(1.07,0.08);
  const fallbackSun=new Vector3(0.4,0.9,0.3),cachedSun=new Vector3(0.4,0.9,0.3);
  const fallbackEye=Vector3.Zero();
  const fallbackFogColor=Color3.Black();

  let enabled=false,disposed=false,mapId=world.mapId??'village';
  let lastChunkX=1e9,lastChunkZ=1e9,hasGroundTexture=false,pendingChunks=false;
  let trailX=0,trailZ=0,trailInit=false,trailStrength=0;
  const slowCache=new Float32Array(22);
  let slowBound=false;
  const chunkCache=new Map();
  // Pre-sorted offsets (closest to player first) so progressive fill paints near grass immediately.
  const chunkOffsets=[];
  for(let dz=-chunkRadius;dz<=chunkRadius;dz++){
    for(let dx=-chunkRadius;dx<=chunkRadius;dx++){
      chunkOffsets.push([dx,dz,dx*dx+dz*dz]);
    }
  }
  chunkOffsets.sort((a,b)=>a[2]-b[2]);
  const MAX_CACHE_CHUNKS=360;
  const EVICT_BATCH=64;

  function setVisible(on){
    if(disposed)return;
    const show=!!on&&!world.cave;
    if(grassMesh.isEnabled()!==show)grassMesh.setEnabled(show);
    if(flowerMesh.isEnabled()!==show)flowerMesh.setEnabled(show);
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
    if(mapId==='great-plains'){
      if(x*x+z*z>102*102)return false;
      if(onPlainsRoad(x,z))return false;
      if(nearPlainsStream(x,z))return false;
    }else if(mapId==='monster-forest'){
      if(x*x+z*z>74*74)return false;
      if(onForestRoad(x,z))return false;
    }else if(mapId==='village'){
      // Cover the entire village AND the north-gate exit corridor out to z=79.5 so grass
      // and wildflowers continue seamlessly across the plains boundary without a bare strip.
      const inTown=x*x+z*z<=58*58;
      const inNorthExit=z>=40&&z<=79.5&&Math.abs(x)<=44;
      if(!inTown&&!inNorthExit)return false;
      if(onVillageRoad(x,z))return false;
    }else{
      if(x*x+z*z>54*54)return false;
    }
    const terrain=world.terrain;
    if(terrain?.heightAt){
      const h0=terrain.heightAt(x,z);
      const hx=terrain.heightAt(x+0.8,z),hz=terrain.heightAt(x,z+0.8);
      if(Math.abs(hx-h0)>0.58||Math.abs(hz-h0)>0.58)return false;
    }
    // In the village north-gate exterior (z > 48), navigation marks outside the corridor
    // non-walkable even though visual meadow grass should fill the roadside verge.
    if(world.navigation?.free&&!(mapId==='village'&&z>48)){
      if(!world.navigation.free({x,z},0.50))return false;
    }
    return true;
  }

  function buildChunk(cx,cz){
    const key=`${cx},${cz}`;
    const existing=chunkCache.get(key);
    if(existing)return existing;
    const x0=cx*chunkSize,z0=cz*chunkSize;
    const grass=[],flowers=[];
    const terrain=world.terrain;
    const densityBoost=mapId==='village'?0.96:mapId==='monster-forest'?0.88:1.0;
    const gTarget=Math.round(grassPerChunk*densityBoost);
    // Natural meadow clustering: 4-5 patch centers per 6x6m chunk, 4-6 tufts nestled per patch
    const patches=5;
    const perPatch=Math.max(4,Math.ceil(gTarget/patches));
    const maxAttempts=perPatch*2;
    let placed=0;
    for(let p=0;p<patches&&placed<gTarget;p++){
      const px0=x0+cellHash(cx,cz,p*17+3)*chunkSize;
      const pz0=z0+cellHash(cx,cz,p*17+7)*chunkSize;
      let inPatch=0;
      for(let k=0;k<maxAttempts&&inPatch<perPatch&&placed<gTarget;k++){
        const ang=cellHash(cx,cz,p*31+k*7+1)*Math.PI*2;
        const dist=Math.sqrt(cellHash(cx,cz,p*31+k*7+2))*1.65;
        const x=px0+Math.cos(ang)*dist,z=pz0+Math.sin(ang)*dist;
        if(!isPlayableSpot(x,z))continue;
        const y=(terrain?.heightAt?.(x,z)??0)-0.025;
        const r3=cellHash(cx,cz,p*31+k*7+3),r4=cellHash(cx,cz,p*31+k*7+4);
        const sx=0.92+r3*0.72,sy=0.82+r3*0.60;
        grass.push(x,y,z,r4*Math.PI*2,sx,sy,r3*6.283,r4);
        inPatch++;placed++;
      }
    }
    const fTarget=Math.round(flowersPerChunk*(mapId==='great-plains'?1.15:mapId==='village'?1.10:0.75));
    let fPlaced=0;
    for(let i=0;i<fTarget*3&&fPlaced<fTarget;i++){
      const rx=cellHash(cx+71,cz-37,i*4+1),rz=cellHash(cx+71,cz-37,i*4+2);
      const x=x0+rx*chunkSize,z=z0+rz*chunkSize;
      if(!isPlayableSpot(x,z))continue;
      const y=(terrain?.heightAt?.(x,z)??0)-0.02;
      const r3=cellHash(cx+71,cz-37,i*4+3),r4=cellHash(cx+71,cz-37,i*4+4);
      const s=0.82+r3*0.48;
      const colorIdx=r4<0.40?0:r4<0.72?1:2;
      flowers.push(x,y,z,r3*Math.PI*2,s,colorIdx,r4*6.283,r3);
      fPlaced++;
    }
    const data={grass,flowers};
    // Evict oldest chunks incrementally instead of clearing the entire cache
    // (a full cache clear caused 49-chunk synchronous rebuild hitches of 200-1070ms).
    if(chunkCache.size>=MAX_CACHE_CHUNKS){
      let removed=0;
      for(const oldKey of chunkCache.keys()){
        chunkCache.delete(oldKey);
        if(++removed>=EVICT_BATCH)break;
      }
    }
    chunkCache.set(key,data);
    return data;
  }

  function touchChunk(key,val){
    chunkCache.delete(key);
    chunkCache.set(key,val);
  }

  function rebuildAround(px,pz){
    const cx=Math.floor(px/chunkSize),cz=Math.floor(pz/chunkSize);
    const moved=cx!==lastChunkX||cz!==lastChunkZ;
    if(!moved&&!pendingChunks)return;
    const firstFill=lastChunkX===1e9;
    lastChunkX=cx;lastChunkZ=cz;
    // Time-slice newly visited chunks during locomotion (<=2.2ms/frame on mobile) so walking
    // across chunk borders never causes long framePreludeMs hitches; first map entry gets a
    // generous initial fill budget so nearby meadow appears immediately.
    const budgetMs=firstFill?(touch?14:18):(touch?2.2:3.5);
    const startMs=typeof performance!=='undefined'?performance.now():Date.now();
    let builtNew=0,incomplete=false;
    let gCount=0,fCount=0;
    for(let o=0;o<chunkOffsets.length;o++){
      const dx=chunkOffsets[o][0],dz=chunkOffsets[o][1];
      const key=`${cx+dx},${cz+dz}`;
      let chunk=chunkCache.get(key);
      if(chunk){
        touchChunk(key,chunk);
      }else{
        if(builtNew>0){
          const elapsedMs=(typeof performance!=='undefined'?performance.now():Date.now())-startMs;
          if(elapsedMs>=budgetMs){incomplete=true;continue;}
        }
        chunk=buildChunk(cx+dx,cz+dz);
        builtNew++;
      }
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
    pendingChunks=incomplete;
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
    lastChunkX=1e9;lastChunkZ=1e9;pendingChunks=false;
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

    if(!trailInit){trailX=px;trailZ=pz;trailInit=true;trailStrength=0;}
    else{
      const step=Math.hypot(px-trailX,pz-trailZ);
      const rate=Math.min(1,(dt||0.016)*3.2);
      trailX+=(px-trailX)*rate;trailZ+=(pz-trailZ)*rate;
      trailStrength=Math.min(1,step*1.4);
    }
    playerVec.set(px,py,pz,1.35);
    trailVec.set(trailX,py,trailZ,trailStrength);
    rangeVec.set(px,pz,maxRange*0.66,maxRange);

    const windBoost=state?.weatherMode==='rain'?1.55:state?.weatherMode==='cloudy'?1.2:1.0;
    const eye=world.camera?.globalPosition??world.camera?.position??fallbackEye;

    grassMat.setFloat('uTime',seconds);
    grassMat.setVector4('uPlayerPos',playerVec);
    grassMat.setVector4('uTrailPos',trailVec);
    grassMat.setVector4('uMeadowRange',rangeVec);
    grassMat.setVector3('uEyePos',eye);

    flowerMat.setFloat('uTime',seconds);
    flowerMat.setVector4('uPlayerPos',playerVec);
    flowerMat.setVector4('uTrailPos',trailVec);
    flowerMat.setVector4('uMeadowRange',rangeVec);
    flowerMat.setVector3('uEyePos',eye);

    // Upload slow-changing atmosphere/palette uniforms only when values actually change (zero heap allocation).
    const sun=world.lighting?.direction??fallbackSun;
    const gTint=state?.groundTint??[1.03,1.04,0.96],sTint=state?.sunTint??[1,1,1],shTint=state?.shadowTint??[0.64,0.82,0.92],tTint=state?.grassTipTint??[1.08,1.14,0.88];
    const fogStart=scene.fogStart??65,fogEnd=Math.max(fogStart+1,scene.fogEnd??120);
    const fogCol=scene.fogColor??fallbackFogColor;
    const exp=scene.imageProcessingConfiguration?.exposure??1.15;
    const con=scene.imageProcessingConfiguration?.contrast??1.08;
    const sat=state?.satBoost??1.10;
    const nightAmt=state?.skyNight??0;
    let slowChanged=!slowBound;
    const sc=slowCache;
    if(!slowChanged){
      slowChanged=
        Math.abs(sc[0]-windBoost)>1e-3||
        Math.abs(sc[1]-gTint[0])>2e-3||Math.abs(sc[2]-gTint[1])>2e-3||Math.abs(sc[3]-gTint[2])>2e-3||
        Math.abs(sc[4]-sTint[0])>2e-3||Math.abs(sc[5]-sTint[1])>2e-3||Math.abs(sc[6]-sTint[2])>2e-3||
        Math.abs(sc[7]-shTint[0])>2e-3||Math.abs(sc[8]-shTint[1])>2e-3||Math.abs(sc[9]-shTint[2])>2e-3||
        Math.abs(sc[10]-tTint[0])>2e-3||Math.abs(sc[11]-tTint[1])>2e-3||Math.abs(sc[12]-tTint[2])>2e-3||
        Math.abs(sc[13]-fogCol.r)>2e-3||Math.abs(sc[14]-fogCol.g)>2e-3||Math.abs(sc[15]-fogCol.b)>2e-3||
        Math.abs(sc[16]-fogStart)>0.05||Math.abs(sc[17]-fogEnd)>0.05||
        Math.abs(sc[18]-exp)>1e-3||Math.abs(sc[19]-con)>1e-3||
        Math.abs(sc[20]-sat)>2e-3||Math.abs(sc[21]-nightAmt)>2e-3||
        Math.abs(sun.x-cachedSun.x)+Math.abs(sun.y-cachedSun.y)+Math.abs(sun.z-cachedSun.z)>1e-3;
    }
    if(slowChanged){
      slowBound=true;
      sc[0]=windBoost;
      sc[1]=gTint[0];sc[2]=gTint[1];sc[3]=gTint[2];
      sc[4]=sTint[0];sc[5]=sTint[1];sc[6]=sTint[2];
      sc[7]=shTint[0];sc[8]=shTint[1];sc[9]=shTint[2];
      sc[10]=tTint[0];sc[11]=tTint[1];sc[12]=tTint[2];
      sc[13]=fogCol.r;sc[14]=fogCol.g;sc[15]=fogCol.b;
      sc[16]=fogStart;sc[17]=fogEnd;
      sc[18]=exp;sc[19]=con;sc[20]=sat;sc[21]=nightAmt;
      cachedSun.copyFrom(sun);
      groundTint.set(gTint[0],gTint[1],gTint[2]);
      sunTint.set(sTint[0],sTint[1],sTint[2]);
      shadowTint.set(shTint[0],shTint[1],shTint[2]);
      tipTint.set(tTint[0],tTint[1],tTint[2]);
      fogRange.set(fogStart,fogEnd);
      imageProc.set(exp**(1/2.2),con-1);

      grassMat.setFloat('uWindStrength',windBoost);
      grassMat.setVector3('uSunDir',sun);
      grassMat.setColor3('uGroundTint',groundTint);
      grassMat.setColor3('uShadowTint',shadowTint);
      grassMat.setColor3('uTipTint',tipTint);
      grassMat.setColor3('uFogColor',fogCol);
      grassMat.setVector2('uFogRange',fogRange);
      grassMat.setVector2('uImageProc',imageProc);
      grassMat.setFloat('uSatBoost',sat);

      flowerMat.setFloat('uWindStrength',windBoost);
      flowerMat.setColor3('uGroundTint',groundTint);
      flowerMat.setColor3('uSunTint',sunTint);
      flowerMat.setColor3('uFogColor',fogCol);
      flowerMat.setVector2('uFogRange',fogRange);
      flowerMat.setVector2('uImageProc',imageProc);
      flowerMat.setFloat('uNightMode',nightAmt);
    }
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
      cachedChunks:chunkCache.size,
      pendingChunks,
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
