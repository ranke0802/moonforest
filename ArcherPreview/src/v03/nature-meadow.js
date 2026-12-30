// MoonForest 0.4 procedural meadow grass & wildflower system.
// Renders across outdoor maps (village, great-plains, monster-forest) with:
//   - 2 ThinInstance draw calls total (lush curved grass tufts + subtle wildflowers)
//   - 0 MB extra texture memory (binds world.floorMaterial.diffuseTexture directly)
//   - Pre-grown forward-shifted meadow window: full height across the entire player view
//     (0-41m ahead on mobile, 0-53m on desktop) with optical ground-color melt at the far rim
//     so grass never visibly sprouts/grows in front of the camera
//   - Pre-packed Float32Array chunks copied via native memcpy (0 per-frame alloc, <0.2ms rebuild)
//   - Exact sRGB StandardMaterial ground color inheritance + root grounding AO (no double gamma!)
//   - O(1) spatial-grid road/plaza exclusion + Early-Z discard-free opaque shaders
//   - Dual-wave GPU wind + player footstep bend with trailing recovery
import {Color3,Mesh,ShaderMaterial,Vector2,Vector3,Vector4,VertexData} from '@babylonjs/core';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex.js';
import {PLAINS_CLEARINGS,PLAINS_ROUTES,PLAINS_STREAM} from '../great-plains-layout-base.js';
import {FOREST_CLEARINGS,FOREST_ROUTES} from '../monster-forest-layout.js';
import {VILLAGE_GROUND_ROUTES,sampleGroundCurve} from '../village-ground-layout.js';
import {onVillageFloor} from './village-works.js';
import {lookOn,lookPossible} from './look/options.js';
import {villageToPlains} from '../village-plains-boundary.js';
import {VISTA_GROUND,vistaNetHeight,vistaNetReady} from './village-plains-vista.js';
import {createBossPreparation} from '../boss-preparation.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';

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
      0.45,
    );
  }
  return cachedPlainsRoad(x,z);
}
function onForestRoad(x,z){
  if(!cachedForestRoad){
    cachedForestRoad=buildRoadLookup(
      FOREST_ROUTES.map(r=>({halfWidth:r.width*0.5,samples:r.samples})),
      FOREST_CLEARINGS,
      0.40,
    );
  }
  return cachedForestRoad(x,z);
}
function onVillageRoad(x,z){
  if(!cachedVillageRoad){
    cachedVillageRoad=buildRoadLookup(
      VILLAGE_GROUND_ROUTES.map(r=>({halfWidth:r.width*0.5+0.55,samples:sampleGroundCurve(r.points,{closed:!!r.closed,step:1.1})})),
      [],
      0.35,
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
varying float vMelt;
varying float vTintSeed;
varying float vWave;
void main(void){
  #include<instancesVertex>
  vec4 baseWorld=finalWorld*vec4(0.0,0.0,0.0,1.0);
  float distCenter=length(baseWorld.xz-uMeadowRange.xy);
  float scaleFade=1.0-smoothstep(uMeadowRange.z,uMeadowRange.w,distCenter);
  // The lens of the prologue (world.meadowBrush, wider than anybody's step): what it is about to touch is small, and grows as it draws away.
  if(uPlayerPos.w>1.9)scaleFade*=smoothstep(0.50,1.20,length(baseWorld.xz-uPlayerPos.xz));
  if(scaleFade<0.05){
    vUv=uv;vWorldPos=baseWorld.xyz;vGroundRgb=vec3(0.32,0.40,0.22);vMelt=1.0;vTintSeed=grassMeta.z;vWave=0.0;
    gl_Position=vec4(2.0,2.0,2.0,1.0);
    return;
  }
  vec3 gCol=vec3(0.32,0.40,0.22);
  if(uHasGroundMap>0.5){
    vec2 gAt=baseWorld.xz;
    // Past the edge of the village's picture of its ground there is only its last row, drawn out: the green beside the road instead.
    if(gAt.y>uTerrainBounds.x-0.6)gAt=vec2(gAt.x+(gAt.x<0.0?-9.0:9.0),uTerrainBounds.x-3.0-mod(gAt.y,5.0));
    vec2 gUv=vec2((gAt.x+uTerrainBounds.x)*uTerrainBounds.y,(gAt.y+uTerrainBounds.x)*uTerrainBounds.y);
    gUv.y=gUv.y*uGroundUvScale.x+uGroundUvScale.y;
    vec4 gSample=texture2D(uGroundMap,clamp(gUv,0.002,0.998));
    gCol=gSample.rgb;
    float soilMask=clamp((gSample.a*255.0-64.0)/191.0,0.0,1.0);
    scaleFade*=1.0-smoothstep(0.28,0.78,soilMask)*0.78;
    if(scaleFade<0.05){
      vUv=uv;vWorldPos=baseWorld.xyz;vGroundRgb=gCol;vMelt=1.0;vTintSeed=grassMeta.z;vWave=0.0;
      gl_Position=vec4(2.0,2.0,2.0,1.0);
      return;
    }
  }
  // Keep blades 100% full-grown across the visible playfield; gently melt color into
  // the painted ground texture before the distant horizon edge terminates them.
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
  vMelt=smoothstep(uMeadowRange.z*0.72,uMeadowRange.z*1.02,distCenter);
  vTintSeed=grassMeta.z;
  vWave=clamp(w1*0.5+0.5,0.0,1.0);
  gl_Position=viewProjection*worldPos;
}`;

const GRASS_FRAGMENT=`precision highp float;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vGroundRgb;
varying float vMelt;
varying float vTintSeed;
varying float vWave;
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
  // Seamless Ghibli/BotW ground color inheritance with clear readable blade contrast:
  // grounded root shadow (0.80x) lifting into sunlit warm-green tips so grass reads clearly
  // as living foliage without clashing with the painted terrain palette.
  vec3 rootCol=groundCol*0.80;
  vec3 tipGain=mix(vec3(1.10,1.17,0.93),uTipTint,0.40)*(0.93+vTintSeed*0.14);
  vec3 tipCol=groundCol*tipGain;
  vec3 col=mix(rootCol,tipCol,smoothstep(0.05,0.92,vUv.y));
  // Subtle 2-ALU blade midrib fold + rolling sunlit wind-wave sheen across upper tips
  float midrib=0.93+0.12*abs(vUv.x*2.0-1.0);
  float waveSheen=1.0+vWave*vUv.y*0.12*(1.0-vMelt);
  col*=midrib*waveSheen;
  vec3 viewDir=normalize(uEyePos-vWorldPos);
  float backLit=pow(clamp(dot(-viewDir,normalize(uSunDir)),0.0,1.0),3.5)*vUv.y*0.18*(1.0-vMelt);
  col+=tipCol*backLit;
  // Optical ground-color merge at the far edge so blades dissolve into terrain without popping
  col=mix(col,groundCol,vMelt*0.86);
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
uniform vec3 uEyePos;
uniform sampler2D uGroundMap;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vGroundRgb;
varying float vPart;
varying float vColorIdx;
varying float vMelt;
void main(void){
  #include<instancesVertex>
  vec4 baseWorld=finalWorld*vec4(0.0,0.0,0.0,1.0);
  float distCenter=length(baseWorld.xz-uMeadowRange.xy);
  float scaleFade=1.0-smoothstep(uMeadowRange.z,uMeadowRange.w,distCenter);
  // The lens of the prologue (world.meadowBrush, wider than anybody's step): what it is about to touch is small, and grows as it draws away.
  if(uPlayerPos.w>1.9)scaleFade*=smoothstep(0.50,1.20,length(baseWorld.xz-uPlayerPos.xz));
  if(scaleFade<0.06){
    vUv=uv;vWorldPos=baseWorld.xyz;vGroundRgb=vec3(0.32,0.40,0.22);vPart=partMask;vColorIdx=flowerMeta.x;vMelt=1.0;
    gl_Position=vec4(2.0,2.0,2.0,1.0);
    return;
  }
  vec3 gCol=vec3(0.32,0.40,0.22);
  if(uHasGroundMap>0.5){
    vec2 gAt=baseWorld.xz;
    // Past the edge of the village's picture of its ground there is only its last row, drawn out: the green beside the road instead.
    if(gAt.y>uTerrainBounds.x-0.6)gAt=vec2(gAt.x+(gAt.x<0.0?-9.0:9.0),uTerrainBounds.x-3.0-mod(gAt.y,5.0));
    vec2 gUv=vec2((gAt.x+uTerrainBounds.x)*uTerrainBounds.y,(gAt.y+uTerrainBounds.x)*uTerrainBounds.y);
    gUv.y=gUv.y*uGroundUvScale.x+uGroundUvScale.y;
    vec4 gSample=texture2D(uGroundMap,clamp(gUv,0.002,0.998));
    gCol=gSample.rgb;
    float soilMask=clamp((gSample.a*255.0-64.0)/191.0,0.0,1.0);
    scaleFade*=1.0-smoothstep(0.28,0.78,soilMask)*0.78;
    if(scaleFade<0.06){
      vUv=uv;vWorldPos=baseWorld.xyz;vGroundRgb=gCol;vPart=partMask;vColorIdx=flowerMeta.x;vMelt=1.0;
      gl_Position=vec4(2.0,2.0,2.0,1.0);
      return;
    }
  }
  // On bare soil and far off a plant is small, not flat: only its height had shrunk, and coins of petals lay about on the ground (main, 2026-12-29).
  vec4 worldPos=finalWorld*vec4(position*scaleFade,1.0);
  // The stalk is one ribbon and always turned to the lens: edge on it was not there and the blossoms hung in the air.
  if(partMask<0.5){vec3 toLens=uEyePos-worldPos.xyz;vec2 across=vec2(toLens.z,-toLens.x)/max(0.001,length(toLens.xz));worldPos.xz+=across*(uv.x-0.5)*mix(0.030,0.018,uv.y)*length(finalWorld[1].xyz)*max(scaleFade,0.6);}
  float bend=mix(uv.y*uv.y,0.85+uv.y*0.15,partMask);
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
  vUv=uv;vWorldPos=worldPos.xyz;vGroundRgb=gCol;vPart=partMask;vColorIdx=flowerMeta.x;
  vMelt=smoothstep(uMeadowRange.z*0.72,uMeadowRange.z*1.02,distCenter);
  gl_Position=viewProjection*worldPos;
}`;

const FLOWER_FRAGMENT=`precision highp float;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vGroundRgb;
varying float vPart;
varying float vColorIdx;
varying float vMelt;
uniform vec3 uEyePos;
uniform vec3 uGroundTint;
uniform vec3 uSunTint;
uniform vec3 uFogColor;
uniform vec2 uFogRange;
uniform vec2 uImageProc;
uniform float uNightMode;
void main(void){
  // Vertex shader clips scaleFade < 0.06 so flowers stay discard-free (Early-Z safe).
  vec3 groundCol=vGroundRgb*uGroundTint;
  vec3 col;
  if(vPart<0.5){
    // Green on whatever ground: in the colour of the soil under it the stalk was not to be seen.
    col=mix(groundCol,vec3(0.24,0.36,0.13)*uGroundTint,0.62)*mix(0.80,1.04,vUv.y);
  }else{
    // Subtle natural sRGB wildflower tones with warm golden stamen center -> soft outer petals
    vec3 c0=mix(vec3(0.86,0.84,0.75),vec3(0.56,0.78,0.88),uNightMode);
    vec3 c1=mix(vec3(0.90,0.74,0.30),vec3(0.66,0.82,0.48),uNightMode);
    vec3 c2=mix(vec3(0.66,0.57,0.86),vec3(0.52,0.64,0.92),uNightMode);
    vec3 petal=vColorIdx<0.5?c0:(vColorIdx<1.5?c1:c2);
    vec3 stamen=mix(vec3(0.94,0.72,0.22),vec3(0.60,0.74,0.44),uNightMode);
    float radial=smoothstep(0.32,0.72,vUv.y);
    vec3 bloom=mix(stamen,petal,radial);
    float cupShade=mix(0.84,1.04,smoothstep(0.25,1.0,vUv.y));
    col=bloom*cupShade*mix(uSunTint,vec3(1.0),0.45)*0.90;
    col+=bloom*uNightMode*0.18;
  }
  col=mix(col,groundCol,vMelt*0.88);
  col=clamp(col*uImageProc.x,0.0,1.0);
  col=mix(col,col*col*(3.0-2.0*col),clamp(uImageProc.y,0.0,1.0));
  float dist=length(uEyePos-vWorldPos);
  float fog=clamp((dist-uFogRange.x)/max(1.0,uFogRange.y-uFogRange.x),0.0,1.0);
  col=mix(col,uFogColor,fog);
  gl_FragColor=vec4(col,1.0);
}`;

// Build a realistic, readable 6-blade slender curved meadow grass tuft (18 triangles;
// balanced width avoids sub-pixel dropout while staying crisp and slender, never thick ribbons).
function buildGrassTuftMesh(scene){
  const positions=[],uvs=[],indices=[];
  const angles=[0.12,1.18,2.24,3.31,4.38,5.42];
  const heights=[0.28,0.43,0.34,0.48,0.31,0.44];
  const leans=[0.12,0.25,0.17,0.30,0.15,0.23];
  const radii=[0.036,0.120,0.076,0.146,0.092,0.132];
  const widths=[0.034,0.038,0.032,0.040,0.032,0.036];
  for(let b=0;b<angles.length;b++){
    const angle=angles[b];
    const ca=Math.cos(angle),sa=Math.sin(angle);
    const rx=-sa,rz=ca;
    const rad=radii[b];
    const bx=ca*rad,bz=sa*rad;
    const h=heights[b];
    const lean=leans[b];
    const w0=widths[b],w1=w0*0.56;
    const base=positions.length/3;
    positions.push(bx-rx*w0,0,bz-rz*w0, bx+rx*w0,0,bz+rz*w0);
    uvs.push(0,0, 1,0);
    const mx=bx+ca*lean*0.42,mz=bz+sa*lean*0.42,my=h*0.56;
    positions.push(mx-rx*w1,my,mz-rz*w1, mx+rx*w1,my,mz+rz*w1);
    uvs.push(0,0.56, 1,0.56);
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

// Build a delicate 3-blossom cupped wildflower cluster (18 triangles, 27 vertices).
// Each blossom is a 5-vertex cupped star/diamond: center at vUv.y=0.25 (golden stamen)
// rising to 4 cupped outer petal tips at vUv.y=1.0 (soft colored petals).
function buildWildflowerMesh(scene){
  const positions=[],uvs=[],masks=[],indices=[];
  const stalks=3;
  for(let s=0;s<stalks;s++){
    const a=s*2.12+0.4,r=0.085+s*0.03;
    const ca=Math.cos(a),sa=Math.sin(a);
    const ox=ca*r,oz=sa*r;
    const h=0.34+s*0.06,lx=ca*0.065,lz=sa*0.065;
    let base=positions.length/3;
    // Both sides of the stalk on its middle line: the shader gives it its width.
    positions.push(ox,0,oz, ox,0,oz, ox+lx,h,oz+lz, ox+lx,h,oz+lz);
    uvs.push(0,0, 1,0, 0,0.9, 1,0.9);
    masks.push(0,0,0,0);
    indices.push(base,base+1,base+2, base+1,base+3,base+2);
    const cx=ox+lx,cy=h+0.012,cz=oz+lz,pr=0.056+(s%2)*0.008;
    const rot=a+s*0.35;
    const dx=Math.cos(rot)*pr,dz=Math.sin(rot)*pr;
    const px=-dz,pz=dx;
    base=positions.length/3;
    // Center stamen vertex (cupped slightly downward) + 4 outer cupped petal tips
    positions.push(
      cx,cy-0.008,cz,
      cx+dx,cy+0.017,cz+dz,
      cx+px,cy+0.023,cz+pz,
      cx-dx,cy+0.015,cz-dz,
      cx-px,cy+0.021,cz-pz,
    );
    uvs.push(0.5,0.25, 0,1, 1,1, 0,1, 1,1);
    masks.push(1,1,1,1,1);
    indices.push(
      base,base+1,base+2,
      base,base+2,base+3,
      base,base+3,base+4,
      base,base+4,base+1,
    );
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

// 0.4 with the new look of the land (v03/look): its own meadow stands there (look/ground-grass.js), so this one is not made at all: no meshes, no programs, no chunks. It comes only when that look could not be
// put on (world.look is null), or when its ground did not come about (look/ground-part.js calls world.oldMeadow()).
export function createV03NatureMeadow(world,options={}){return world.edition==='moonforest-0.4'&&lookOn()&&lookPossible(world.scene.getEngine())?sleepingMeadow(world,options):makeMeadow(world,options);}
function sleepingMeadow(world,options){
  let real=null,state=null,scale=1,gone=false;
  const wake=()=>{if(real||gone)return;real=makeMeadow(world,options);real.setDensityScale(scale);if(state)real.syncState(state);};
  world.oldMeadow=wake;
  return {
    get grassMesh(){return real?.grassMesh??null;},get flowerMesh(){return real?.flowerMesh??null;},
    bindGroundTexture(){real?.bindGroundTexture();},
    syncState(next){state=next;real?.syncState(next);},
    setDensityScale(next){scale=next;real?.setDensityScale(next);},
    onMapChanged(){real?.onMapChanged();},
    update(seconds,dt,playerPos,next){if(!real&&world.look===null)wake();real?.update(seconds,dt,playerPos,next);},
    inspect:()=>real?.inspect()??{disposed:gone,enabled:false,asleep:true,grassCount:0,flowerCount:0,cachedChunks:0,draws:0,extraTextureBytes:0},
    dispose(){if(gone)return;gone=true;if(world.oldMeadow===wake)world.oldMeadow=null;real?.dispose();real=state=null;},
  };
}
function makeMeadow(world,{ios=false}={}){
  const scene=world.scene;
  const touch=!!world.touchDevice;
  // 12-tri 4-blade tufts keep the exact mobile triangle budget (21.6k iOS / 28.8k touch)
  // while extending full-grown grass out to 43-48m ahead along the player's camera view
  // (60m on desktop) with a full 360-degree near safety bubble around the character.
  const maxGrass=ios?1800:touch?2400:3800;
  const maxFlowers=ios?240:touch?320:520;
  const chunkSize=8;
  const forwardShift=ios?13:touch?15:18;
  const meadowRadius=ios?30:touch?33:42; // forward reach = shift + radius = 43m / 48m / 60m
  const nearBubble=ios?17:touch?18:22;
  const coneCos=0.42; // +/-65 deg (130 deg total) generous forward cone
  const searchRadius=Math.ceil((forwardShift+meadowRadius)/chunkSize)+1;
  // ~44-52 grass tufts per 8x8m playable chunk (~0.75 tufts/m^2, dense across full 48m forward reach)
  const grassPerChunk=ios?42:touch?48:54;
  const flowersPerChunk=ios?6:touch?7:8;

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
  const rangeVec=new Vector4(0,0,meadowRadius*0.84,meadowRadius);
  const terrainBounds=new Vector2(144,1/288);
  const groundUvScale=new Vector2(1,0);
  const groundTint=new Color3(1.03,1.04,0.96),sunTint=new Color3(1,1,1),shadowTint=new Color3(0.65,0.82,0.92),tipTint=new Color3(1.10,1.15,0.90);
  const fogRange=new Vector2(65,120),imageProc=new Vector2(1.07,0.08);
  const fallbackSun=new Vector3(0.4,0.9,0.3),cachedSun=new Vector3(0.4,0.9,0.3);
  const fallbackEye=Vector3.Zero();
  const fallbackFogColor=Color3.Black();
  const spotScratch={x:0,z:0};

  let enabled=false,disposed=false,resting=false,mapId=world.mapId??'village';
  let lastChunkX=1e9,lastChunkZ=1e9,lastFwdX=0,lastFwdZ=1,hasGroundTexture=false,pendingChunks=false;
  let rawGrassCount=0,rawFlowerCount=0,densityScale=1;
  let trailX=0,trailZ=0,trailInit=false,trailStrength=0;
  const slowCache=new Float32Array(22);
  let slowBound=false;
  const chunkCache=new Map();
  // Pre-sorted offsets (closest to player first) so nearby meadow around the warrior always fills first.
  const chunkOffsets=[];
  for(let dz=-searchRadius;dz<=searchRadius;dz++){
    for(let dx=-searchRadius;dx<=searchRadius;dx++){
      const d2=dx*dx+dz*dz;
      if(d2>(searchRadius+0.5)**2)continue;
      chunkOffsets.push([dx,dz,d2]);
    }
  }
  chunkOffsets.sort((a,b)=>a[2]-b[2]);
  const MAX_CACHE_CHUNKS=420;
  const EVICT_BATCH=64;
  // Reusable scratch buffers for buildChunk so chunk generation never allocates intermediate JS arrays.
  const tmpGMat=new Float32Array(grassPerChunk*2*16);
  const tmpGMeta=new Float32Array(grassPerChunk*2*4);
  const tmpFMat=new Float32Array(flowersPerChunk*2*16);
  const tmpFMeta=new Float32Array(flowersPerChunk*2*4);
  const patchX=new Float64Array(6),patchZ=new Float64Array(6);
  const patchK=new Int32Array(6),patchIn=new Int32Array(6);

  function setVisible(on){
    if(disposed)return;
    // The new look of the land has a meadow of its own (look/ground-grass.js): this one stays out of the picture for as long as it is worn.
    const show=!!on&&!world.cave&&!world.lookMeadow;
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

  function cameraForwardXZ(eye,px,pz){
    const cam=world.camera;
    if(cam){
      const tgt=cam.target??cam.getTarget?.();
      if(tgt&&Number.isFinite(tgt.x)&&Number.isFinite(tgt.z)){
        const dx=tgt.x-eye.x,dz=tgt.z-eye.z;
        const len=Math.hypot(dx,dz);
        if(len>1e-3)return [dx/len,dz/len];
      }
      if(Number.isFinite(eye.x)&&Number.isFinite(eye.z)){
        const dx=px-eye.x,dz=pz-eye.z;
        const len=Math.hypot(dx,dz);
        if(len>1e-3)return [dx/len,dz/len];
      }
    }
    return [lastFwdX,lastFwdZ];
  }

  // Returns ground height if playable, or NaN if excluded (avoids duplicate terrain.heightAt calls).
  function samplePlayableHeight(x,z){
    if(mapId==='great-plains'){
      if(x*x+z*z>102*102)return NaN;
      if(onPlainsRoad(x,z))return NaN;
      if(nearPlainsStream(x,z))return NaN;
    }else if(mapId==='monster-forest'){
      if(x*x+z*z>74*74)return NaN;
      if(onForestRoad(x,z))return NaN;
    }else if(mapId==='village'&&z>VISTA_GROUND.minZ+.5){
      // Beyond the gate it grows as on the plains (0.4, 2026-12-29): off their roads, on their ground.
      const p=villageToPlains({x,z});
      if(p.x*p.x+p.z*p.z>102*102||onPlainsRoad(p.x,p.z)||nearPlainsStream(p.x,p.z))return NaN;
      const y=vistaNetHeight(x,z);
      return Math.abs(vistaNetHeight(x+0.8,z)-y)>0.58||Math.abs(vistaNetHeight(x,z+0.8)-y)>0.58?NaN:y;
    }else if(mapId==='village'){
      // Cover the entire village AND the north-gate exit corridor out to z=79.5 so grass
      // and wildflowers continue seamlessly across the plains boundary without a bare strip.
      const inTown=x*x+z*z<=58*58;
      const inNorthExit=z>=40&&z<=79.5&&Math.abs(x)<=44;
      if(!inTown&&!inNorthExit)return NaN;
      if(onVillageRoad(x,z)||onVillageFloor(x,z))return NaN;
    }else{
      if(x*x+z*z>54*54)return NaN;
    }
    // In the village north-gate exterior (z > 48), navigation marks outside the corridor
    // non-walkable even though visual meadow grass should fill the roadside verge.
    if(world.navigation?.free&&!(mapId==='village'&&z>48)){
      spotScratch.x=x;spotScratch.z=z;
      if(!world.navigation.free(spotScratch,0.50))return NaN;
    }
    const terrain=world.terrain;
    if(!terrain?.heightAt)return 0;
    const h0=terrain.heightAt(x,z);
    const hx=terrain.heightAt(x+0.8,z),hz=terrain.heightAt(x,z+0.8);
    if(Math.abs(hx-h0)>0.58||Math.abs(hz-h0)>0.58)return NaN;
    return h0;
  }

  function buildChunk(cx,cz){
    const key=(cx+512)*1024+(cz+512);
    const existing=chunkCache.get(key);
    if(existing)return existing;
    const x0=cx*chunkSize,z0=cz*chunkSize;
    const densityBoost=mapId==='village'?0.96:mapId==='monster-forest'?0.88:1.0;
    // Phones: beyond the gate, with trees and rocks standing there too, one tuft in five is left out.
    const beyondGate=mapId==='village'&&z0>=80&&touch?0.8:1;
    const gTarget=Math.round(grassPerChunk*densityBoost*beyondGate);
    // Natural meadow clustering: 6 patch centers per 8x8m chunk, stored in round-robin
    // patch-interleaved order so even mild density scaling keeps all 6 patches evenly populated
    // instead of wiping half the chunk's patches!
    const patches=6;
    const perPatch=Math.max(5,Math.ceil(gTarget/patches));
    const maxAttempts=perPatch*2;
    for(let p=0;p<patches;p++){
      patchX[p]=x0+cellHash(cx,cz,p*17+3)*chunkSize;
      patchZ[p]=z0+cellHash(cx,cz,p*17+7)*chunkSize;
      patchK[p]=0;
      patchIn[p]=0;
    }
    let gCount=0;
    for(let round=0;round<perPatch&&gCount<gTarget;round++){
      let placedAny=false;
      for(let p=0;p<patches&&gCount<gTarget;p++){
        if(patchIn[p]>=perPatch)continue;
        while(patchK[p]<maxAttempts){
          const k=patchK[p]++;
          const ang=cellHash(cx,cz,p*31+k*7+1)*Math.PI*2;
          const dist=Math.sqrt(cellHash(cx,cz,p*31+k*7+2))*2.05;
          const x=patchX[p]+Math.cos(ang)*dist,z=patchZ[p]+Math.sin(ang)*dist;
          const h=samplePlayableHeight(x,z);
          if(h!==h)continue;
          const r3=cellHash(cx,cz,p*31+k*7+3),r4=cellHash(cx,cz,p*31+k*7+4);
          const sx=0.90+r3*0.48,sy=0.86+r3*0.54;
          writeMatrix(tmpGMat,gCount*16,x,h-0.025,z,r4*Math.PI*2,sx,sy,sx);
          const mo=gCount*4;
          tmpGMeta[mo]=sy;tmpGMeta[mo+1]=r3*6.283;tmpGMeta[mo+2]=r4;tmpGMeta[mo+3]=1;
          patchIn[p]++;gCount++;placedAny=true;
          break;
        }
      }
      if(!placedAny)break;
    }
    const fTarget=Math.round(flowersPerChunk*(mapId==='great-plains'?1.15:mapId==='village'?1.10:0.75));
    let fCount=0;
    for(let i=0;i<fTarget*3&&fCount<fTarget;i++){
      const rx=cellHash(cx+71,cz-37,i*4+1),rz=cellHash(cx+71,cz-37,i*4+2);
      const x=x0+rx*chunkSize,z=z0+rz*chunkSize;
      const h=samplePlayableHeight(x,z);
      if(h!==h)continue;
      const r3=cellHash(cx+71,cz-37,i*4+3),r4=cellHash(cx+71,cz-37,i*4+4);
      const s=0.84+r3*0.48;
      const colorIdx=r4<0.40?0:r4<0.72?1:2;
      writeMatrix(tmpFMat,fCount*16,x,h-0.02,z,r3*Math.PI*2,s,s,s);
      const fo=fCount*4;
      tmpFMeta[fo]=colorIdx;tmpFMeta[fo+1]=r4*6.283;tmpFMeta[fo+2]=r3;tmpFMeta[fo+3]=1;
      fCount++;
    }
    const data={
      gCount,
      gMat:gCount?tmpGMat.slice(0,gCount*16):null,
      gMeta:gCount?tmpGMeta.slice(0,gCount*4):null,
      fCount,
      fMat:fCount?tmpFMat.slice(0,fCount*16):null,
      fMeta:fCount?tmpFMeta.slice(0,fCount*4):null,
    };
    // Evict oldest chunks incrementally instead of clearing the entire cache.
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

  let waitsForVista=false;
  function rebuildAround(px,pz,fwdX,fwdZ,force=false){
    if(waitsForVista&&vistaNetReady()){waitsForVista=false;pendingChunks=true;}
    const cx=Math.floor(px/chunkSize),cz=Math.floor(pz/chunkSize);
    const moved=cx!==lastChunkX||cz!==lastChunkZ;
    // Also refresh when the camera rotates noticeably (>= ~18 deg) so the forward cone
    // immediately covers the newly viewed direction with pre-grown cached grass.
    const turned=(fwdX*lastFwdX+fwdZ*lastFwdZ)<0.95;
    if(!force&&!moved&&!turned&&!pendingChunks)return;
    const firstFill=lastChunkX===1e9;
    lastChunkX=cx;lastChunkZ=cz;lastFwdX=fwdX;lastFwdZ=fwdZ;
    const centerX=px+fwdX*forwardShift,centerZ=pz+fwdZ*forwardShift;
    const halfChunk=chunkSize*0.5;
    const chunkPad=chunkSize*0.72;
    const nearLimSq=(nearBubble+chunkPad)**2;
    const centerLimSq=(meadowRadius+chunkPad)**2;
    // Complete the initial fill synchronously behind/at map entry so all visible grass is
    // already grown before play starts; during locomotion keep tight CPU budget like Saturday build.
    const budgetMs=(firstFill||force)?Infinity:(touch?2.0:3.2);
    const startMs=(firstFill||force)?0:(typeof performance!=='undefined'?performance.now():Date.now());
    let builtNew=0,incomplete=false;
    let gCount=0,fCount=0;
    for(let o=0;o<chunkOffsets.length;o++){
      const dx=chunkOffsets[o][0],dz=chunkOffsets[o][1];
      const wx=(cx+dx)*chunkSize+halfChunk,wz=(cz+dz)*chunkSize+halfChunk;
      const rx=wx-px,rz=wz-pz;
      const dPlayerSq=rx*rx+rz*rz;
      if(dPlayerSq>nearLimSq){
        const cdx=wx-centerX,cdz=wz-centerZ;
        if(cdx*cdx+cdz*cdz>centerLimSq)continue;
        // Outside the 360-degree near safety bubble, restrict to the generous 130-deg forward cone.
        const invLen=1/Math.sqrt(dPlayerSq);
        if((rx*fwdX+rz*fwdZ)*invLen<coneCos)continue;
      }
      const key=(cx+dx+512)*1024+(cz+dz+512);
      let chunk=chunkCache.get(key);
      if(chunk){
        touchChunk(key,chunk);
      }else if(mapId==='village'&&wz-halfChunk>VISTA_GROUND.minZ&&!vistaNetReady()){
        // The ground beyond the gate is still on its way: its grass comes with it.
        waitsForVista=true;continue;
      }else{
        if(builtNew>0&&budgetMs<Infinity){
          const elapsedMs=(typeof performance!=='undefined'?performance.now():Date.now())-startMs;
          if(elapsedMs>=budgetMs){incomplete=true;continue;}
        }
        chunk=buildChunk(cx+dx,cz+dz);
        builtNew++;
      }
      // Scale tuft density uniformly PER CHUNK (never by truncating the tail of the distance-ordered
      // buffer, which previously chopped off distant forward chunks and caused visible grass sprouting!).
      if(chunk.gCount&&gCount<maxGrass){
        const scaledG=densityScale<0.995?Math.max(1,Math.round(chunk.gCount*densityScale)):chunk.gCount;
        const take=Math.min(scaledG,chunk.gCount,maxGrass-gCount);
        grassMatrices.set(take===chunk.gCount?chunk.gMat:chunk.gMat.subarray(0,take*16),gCount*16);
        grassMeta.set(take===chunk.gCount?chunk.gMeta:chunk.gMeta.subarray(0,take*4),gCount*4);
        gCount+=take;
      }
      if(chunk.fCount&&fCount<maxFlowers){
        const scaledF=densityScale<0.995?Math.max(1,Math.round(chunk.fCount*densityScale)):chunk.fCount;
        const take=Math.min(scaledF,chunk.fCount,maxFlowers-fCount);
        flowerMatrices.set(take===chunk.fCount?chunk.fMat:chunk.fMat.subarray(0,take*16),fCount*16);
        flowerMeta.set(take===chunk.fCount?chunk.fMeta:chunk.fMeta.subarray(0,take*4),fCount*4);
        fCount+=take;
      }
    }
    pendingChunks=incomplete;
    rawGrassCount=gCount;
    rawFlowerCount=fCount;
    grassMesh.thinInstanceCount=gCount;
    grassMesh.thinInstanceBufferUpdated('matrix');
    grassMesh.thinInstanceBufferUpdated('grassMeta');
    flowerMesh.thinInstanceCount=fCount;
    flowerMesh.thinInstanceBufferUpdated('matrix');
    flowerMesh.thinInstanceBufferUpdated('flowerMeta');
  }

  let lastRebuildPx=0,lastRebuildPz=0;
  function setDensityScale(scale){
    if(disposed)return;
    const next=Number.isFinite(scale)?Math.max(0.45,Math.min(1,scale)):1;
    if(Math.abs(next-densityScale)<0.01)return;
    densityScale=next;
    // Immediately re-pack from cached chunks at uniform per-chunk density so full forward reach stays 100% covered!
    if(lastChunkX!==1e9){
      rebuildAround(lastRebuildPx,lastRebuildPz,lastFwdX,lastFwdZ,true);
    }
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
    rawGrassCount=0;rawFlowerCount=0;
    grassMesh.thinInstanceCount=0;
    flowerMesh.thinInstanceCount=0;
    setVisible(enabled&&!world.cave);
  }

  function update(seconds,dt,playerPos,state){
    if(disposed||!enabled||world.cave)return;
    if(resting!==!!world.lookMeadow){resting=!!world.lookMeadow;setVisible(true);lastChunkX=1e9;}
    if(resting)return;
    if(!hasGroundTexture&&world.floorMaterial?.diffuseTexture)bindGroundTexture();
    const px=Number.isFinite(playerPos?.x)?playerPos.x:0;
    const py=Number.isFinite(playerPos?.y)?playerPos.y:0;
    const pz=Number.isFinite(playerPos?.z)?playerPos.z:0;
    lastRebuildPx=px;lastRebuildPz=pz;
    const eye=world.camera?.globalPosition??world.camera?.position??fallbackEye;
    const [fwdX,fwdZ]=cameraForwardXZ(eye,px,pz);
    rebuildAround(px,pz,fwdX,fwdZ);

    if(!trailInit){trailX=px;trailZ=pz;trailInit=true;trailStrength=0;}
    else{
      const step=Math.hypot(px-trailX,pz-trailZ);
      const rate=Math.min(1,(dt||0.016)*3.2);
      trailX+=(px-trailX)*rate;trailZ+=(pz-trailZ)*rate;
      trailStrength=Math.min(1,step*1.4);
    }
    // Who walks through it presses it aside; in the prologue of chapter 2 it is the lens (party/spring-film.js).
    const brush=world.meadowBrush;if(brush)playerVec.set(brush.x,brush.y,brush.z,brush.r);else playerVec.set(px,py,pz,1.35);
    trailVec.set(trailX,py,trailZ,trailStrength);
    // Keep grass 100% full-grown across 0..86% of the forward-shifted field (0..43m ahead on S23),
    // tapering only in the far rim where color has already melted into the painted ground texture.
    rangeVec.set(px+fwdX*forwardShift,pz+fwdZ*forwardShift,meadowRadius*0.86,meadowRadius);

    const windBoost=1+Math.min(1,(state?.cloudIntensity??0)/.46)*(1-(state?.fogIntensity??0))*.2+(state?.gust??0)*.55;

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
  // Pre-compile the 2 ThinInstance meadow shaders off-screen behind the loading cover so the
  // first outdoor frame never blocks drawSubmissionMs (S23 12-12: 73.5 ms).
  if(scene?.getEngine?.()){
    grassMesh.thinInstanceCount=1;flowerMesh.thinInstanceCount=1;
    const warmJob=createBossPreparation({label:'meadow-shaders',scene,isCurrent:()=>!disposed&&!scene.isDisposed});
    void prepareModelShaders({meshes:[grassMesh,flowerMesh]},{preparation:warmJob,includeInstanceVariants:false,keepPrograms:true})
      .catch(()=>{})
      .finally(()=>{
        if(!disposed&&lastChunkX===1e9){
          grassMesh.thinInstanceCount=0;flowerMesh.thinInstanceCount=0;
        }
      });
  }

  return {
    grassMesh,
    flowerMesh,
    bindGroundTexture,
    syncState,
    setDensityScale,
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
      forwardReach:forwardShift+meadowRadius,
      fullHeightAhead:forwardShift+meadowRadius*0.84,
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
