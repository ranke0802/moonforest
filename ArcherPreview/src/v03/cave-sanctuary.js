// MoonForest 0.4 — Witch Cave Redesign: "Restrained Moonlit Cavern" (절제된 월광 대동굴)
// 0.3-only module: zero impact on 0.2, zero changes to collision/navigation/quests.
// Provides:
//   - Shared FX Lab 0-texture procedural sky GLSL + palette (reused by 2P Domain Expansion)
//     with `#ifdef MOBILE_DOMAIN` fast path for 60 FPS mobile fragment budget
//   - Starry Milky Way & full moon dome seen through the open ceiling Oculus
//   - 3 Subtle Moonlight God Rays (discard-free)
//   - 1-draw discard-free Lantern Flame Glows covering existing + pilot + clue votive lanterns
//   - 1-draw discard-free low-lying Mirror Lake Mist
//   - 100% tone-unified KTX2 cave/dark-forest landmarks (applyVillageToon + caveAtmosphere + caveFog):
//     * Colossal stone cathedral arches (Submerged Mirror Lake Arch framing the jump lane, Apse, Twin Wings, etc.)
//     * 8 towering Cathedral Great Columns ringing the outer Boss Sanctuary + 2 background lake spires
//     * 4 petrified dead trees gripping high rock shoulders along the moonlit rim
//     * Slope-verified, deeply grounded bioluminescent fungi with true 3D cave toon shading
import {
  Color3,
  Constants,
  Matrix,
  Mesh,
  MeshBuilder,
  ShaderMaterial,
  TransformNode,
  Vector3,
  VertexData,
} from '@babylonjs/core';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex.js';
import { CAVE_BOSS, CAVE_PLACEMENTS } from '../cave-layout.js';
import { initializeVillageMeshopt } from '../village-meshopt.js';
import { initializeVillageKtx2 } from '../village-ktx2.js';
import { applyVillageToon } from '../village-toon.js';
import { loadOwnedModel } from './owned-model.js';
import { createBossPreparation } from '../boss-preparation.js';
import { prepareModelShaders } from '../boss-shader-warmup.js';
import { CAVE_PILOT_LANTERNS, CAVE_PLATFORM_SPECS } from './cave-platforms.js';
import { CAVE_CLUE_LANTERNS } from './cave-dungeon.js';
import { TreeViewSurface } from '../tree-view-surface.js';
import { CAVE_NEW } from './cave-new/switch.js';
import { MIST, FUNGI, SHAFT_CONES } from './cave-new/places.js';

const lerp = (a, b, t) => a + (b - a) * t;

// Pure scalar 0-alloc 3D segment-vs-AABB slab test for camera sightline occlusion culling.
// Only matches obstacles sitting between the camera eye (tLo <= 0 catches eye penetration) and
// strictly in front of the focus subject (tHi < 1 leaves walls behind the target intact).
export function segmentHitsAabb(ex, ey, ez, sx, sy, sz, minX, minY, minZ, maxX, maxY, maxZ, pad = 0.65, tLo = -0.08, tHi = 0.92) {
  let t0 = tLo;
  let t1 = tHi;
  const loX = minX - pad, hiX = maxX + pad;
  if (Math.abs(sx) < 1e-6) {
    if (ex < loX || ex > hiX) return false;
  } else {
    const inv = 1 / sx;
    let a = (loX - ex) * inv, b = (hiX - ex) * inv;
    if (a > b) { const tmp = a; a = b; b = tmp; }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return false;
  }
  const loY = minY - pad, hiY = maxY + pad;
  if (Math.abs(sy) < 1e-6) {
    if (ey < loY || ey > hiY) return false;
  } else {
    const inv = 1 / sy;
    let a = (loY - ey) * inv, b = (hiY - ey) * inv;
    if (a > b) { const tmp = a; a = b; b = tmp; }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return false;
  }
  const loZ = minZ - pad, hiZ = maxZ + pad;
  if (Math.abs(sz) < 1e-6) {
    if (ez < loZ || ez > hiZ) return false;
  } else {
    const inv = 1 / sz;
    let a = (loZ - ez) * inv, b = (hiZ - ez) * inv;
    if (a > b) { const tmp = a; a = b; b = tmp; }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return false;
  }
  return t0 <= t1;
}

/** A landmark as the camera's sight line asks for it: its box (asked first) and its real surface, shared by its copies. */
export function landmarkSight(holder, surfaces = new Map()) {
  const b = holder.getHierarchyBoundingVectors(true);
  if (!b?.min || !b?.max || !Number.isFinite(b.min.x) || !Number.isFinite(b.max.x) || b.max.x < b.min.x) return null;
  const parts = [];
  for (const m of holder.getChildMeshes(false)) {
    const source = m.sourceMesh ?? m, geometry = source.geometry;
    if (!geometry || !m.getTotalVertices?.()) continue;
    if (!surfaces.has(geometry)) surfaces.set(geometry, new TreeViewSurface(source));
    parts.push({ surface: surfaces.get(geometry), inverse: m.computeWorldMatrix(true).clone().invert() });
  }
  return {
    holder, parts,
    minX: b.min.x, minY: b.min.y, minZ: b.min.z,
    maxX: b.max.x, maxY: b.max.y, maxZ: b.max.z,
    culled: false,
  };
}

// Is there stone of it on the line, not only its box? (2026-12-28, user: "가까이 다가가면 돌이 사라져서 갈 수 있을것처럼 보임")
// The box of an arch is mostly the way through it, and whoever stood in it was in its box: the arch about the barred west
// gate went, and beside the bars the way looked open.
const sightEye = new Vector3(), sightEnd = new Vector3();
export function stoneOnLine(o, ex, ey, ez, tx, ty, tz) {
  for (let i = 0; i < o.parts.length; i++) {
    const part = o.parts[i];
    Vector3.TransformCoordinatesFromFloatsToRef(ex, ey, ez, part.inverse, sightEye);
    Vector3.TransformCoordinatesFromFloatsToRef(tx, ty, tz, part.inverse, sightEnd);
    if (part.surface.intersects(sightEye, sightEnd)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// 1. Shared FX Lab 0-Texture Procedural Sky GLSL & Keyframes
//    (Reused by BOTH cave Oculus starry sky AND 2P Elena Domain Expansion!)
// ---------------------------------------------------------------------------
export const FXLAB_NOISE_GLSL = /* glsl */`
float hash12(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1.,0.)),u.x),mix(hash12(i+vec2(0.,1.)),hash12(i+vec2(1.,1.)),u.x),u.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vnoise(p);p=p*2.03+17.1;a*=.5;}return s;}
`;

export const FXLAB_SKY_GLSL = /* glsl */`
uniform vec3 zenithCol;uniform vec3 horizonCol;uniform vec3 sunGlow;uniform vec3 skySunDir;uniform vec3 skySunCol;
uniform float starAmount;uniform float cloudCover;uniform vec3 cloudLight;uniform vec3 cloudShade;uniform float skyTime;
vec3 fxSky(vec3 d){
  float h=clamp(d.y,0.,1.);
  vec3 col=mix(horizonCol,zenithCol,pow(h,.42));
  float sd=max(dot(d,skySunDir),0.);
  col+=sunGlow*(pow(sd,6.)*.45+pow(sd,48.)*.7);
  col+=skySunCol*smoothstep(.9988,.9995,sd)*5.5;
  #ifdef MOBILE_DOMAIN
  if(starAmount>.01){
    vec3 mwN=normalize(vec3(.35,.25,.9));float band=exp(-pow(dot(d,mwN)*2.6,2.));
    float skyAz=atan(d.z,d.x+1e-6);
    float neb=vnoise(vec2(skyAz*2.5,d.y*4.)+3.)*.65+vnoise(vec2(skyAz*5.1,d.y*8.2)+19.7)*.35;
    col+=mix(vec3(.22,.2,.55),vec3(.9,.55,.8),neb)*band*smoothstep(.3,.75,neb)*starAmount*.92;
    vec2 su=vec2(skyAz/6.2832+.5,d.y);
    vec2 g=su*vec2(320.,80.);vec2 id=floor(g);vec2 f=fract(g);
    float r=hash12(id);float th=.92-band*.06;
    vec2 c=vec2(hash12(id+7.1),hash12(id+3.3))*.6+.2;
    float st=smoothstep(.15,0.,length(f-c))*step(th,r)*(.6+.4*sin(skyTime*2.3+r*80.))*1.55;
    col+=vec3(.95,.95,1.)*st*starAmount;
  }
  vec2 cuv=d.xz/(d.y+.12);
  vec2 cp=cuv*1.15+vec2(skyTime*.012,skyTime*.004);
  float c=vnoise(cp)*.64+vnoise(cp*2.12+17.1)*.36;
  float m=smoothstep(.5-cloudCover*.22,.78,c*1.08)*smoothstep(0.,.18,d.y);
  vec3 cc=mix(cloudShade,cloudLight,clamp(c*1.3-.12+sd*.4,0.,1.));
  col=mix(col,cc,m*.90);
  #else
  if(starAmount>.01){
    vec3 mwN=normalize(vec3(.35,.25,.9));float band=exp(-pow(dot(d,mwN)*2.6,2.));
    float skyAz=atan(d.z,d.x+1e-6);
    float neb=fbm(vec2(skyAz*2.5,d.y*4.)+3.);
    col+=mix(vec3(.22,.2,.55),vec3(.9,.55,.8),neb)*band*smoothstep(.3,.75,neb)*starAmount*.92;
    vec2 su=vec2(skyAz/6.2832+.5,d.y);
    float st=0.;
    for(int k=0;k<2;k++){float sc=k==0?70.:160.;vec2 g=su*vec2(sc*4.,sc);vec2 id=floor(g);vec2 f=fract(g);
      float r=hash12(id+float(k)*31.);float th=k==0?.93-band*.05:.86-band*.12;
      vec2 c=vec2(hash12(id+7.1),hash12(id+3.3))*.6+.2;
      float s=smoothstep(k==0?.16:.11,0.,length(f-c))*step(th,r)*(.6+.4*sin(skyTime*2.3+r*80.));
      st+=s*(k==0?1.45:.85);}
    col+=vec3(.95,.95,1.)*st*starAmount;
  }
  vec2 cuv=d.xz/(d.y+.12);
  float c=fbm(cuv*1.1+vec2(skyTime*.012,skyTime*.004));
  float c2=fbm(cuv*2.4-vec2(skyTime*.01,0.)+5.);
  float m=smoothstep(.5-cloudCover*.22,.78,c*.75+c2*.35)*smoothstep(0.,.18,d.y);
  vec3 cc=mix(cloudShade,cloudLight,clamp(c2*1.3-.15+sd*.4,0.,1.));
  col=mix(col,cc,m*.92);
  #endif
  return col;
}
`;

export const FXLAB_SKY_UNIFORMS = Object.freeze([
  'zenithCol', 'horizonCol', 'sunGlow', 'skySunDir', 'skySunCol',
  'starAmount', 'cloudCover', 'cloudLight', 'cloudShade', 'skyTime',
]);

export const FXLAB_SKY_VS = /* glsl */`
precision highp float;
attribute vec3 position;
uniform mat4 world;uniform mat4 viewProjection;
varying vec3 vDir;
void main(){
  vDir=position;
  gl_Position=viewProjection*(world*vec4(position,1.));
  // Pin procedural sky to far depth (just inside 1.0) so camera.maxZ never clips it!
  gl_Position.z=gl_Position.w*.999999;
}
`;

export const FXLAB_SKY_FS = /* glsl */`
precision highp float;
varying vec3 vDir;
uniform float uSkyAlpha;
${FXLAB_NOISE_GLSL}${FXLAB_SKY_GLSL}
void main(){
  vec3 d=normalize(vDir);
  d.y=max(d.y,0.);
  vec3 col=fxSky(normalize(d+vec3(0.,.001,0.)));
  gl_FragColor=vec4(col,uSkyAlpha);
}
`;

export const FXLAB_SKY_KEYS = Object.freeze([
  { t: 0.00, z: [.02, .03, .09], h: [.08, .09, .22], g: [0, 0, 0], st: 1.0, cl: [.14, .16, .30], cs: [.04, .05, .13], cc: .20, sun: [.55, .68, .95], amb: .42 },
  { t: 0.21, z: [.04, .06, .20], h: [.25, .20, .35], g: [.20, .08, .10], st: .55, cl: [.40, .30, .45], cs: [.10, .08, .18], cc: .40, sun: [.60, .50, .60], amb: .48 },
  { t: 0.27, z: [.18, .28, .58], h: [1.0, .62, .45], g: [1.0, .45, .20], st: 0.0, cl: [1.0, .72, .60], cs: [.45, .35, .50], cc: .55, sun: [1.0, .70, .50], amb: .72 },
  { t: 0.50, z: [.15, .41, .85], h: [.69, .83, .96], g: [.42, .36, .25], st: 0.0, cl: [.92, .94, .97], cs: [.60, .65, .77], cc: .60, sun: [1.0, .96, .88], amb: 1.0 },
  { t: 0.725, z: [.24, .22, .54], h: [1.0, .52, .38], g: [1.0, .38, .18], st: 0.08, cl: [1.0, .58, .56], cs: [.48, .28, .50], cc: .72, sun: [1.0, .60, .40], amb: .76 },
  { t: 0.80, z: [.07, .06, .22], h: [.45, .21, .40], g: [.36, .10, .18], st: .55, cl: [.46, .26, .48], cs: [.12, .08, .22], cc: .42, sun: [.56, .40, .58], amb: .48 },
  { t: 1.00, z: [.02, .03, .09], h: [.08, .09, .22], g: [0, 0, 0], st: 1.0, cl: [.14, .16, .30], cs: [.04, .05, .13], cc: .20, sun: [.55, .68, .95], amb: .42 },
]);

export function createFxSkyScratch() {
  return {
    zenithCol: new Color3(),
    horizonCol: new Color3(),
    sunGlow: new Color3(),
    skySunDir: new Vector3(),
    skySunCol: new Color3(),
    cloudLight: new Color3(),
    cloudShade: new Color3(),
    starAmount: 0,
    cloudCover: 0.3,
    ambient: 0.5,
  };
}

export function sampleFxSkyPalette(todVal, out = createFxSkyScratch(), { oculusMoon = false } = {}) {
  const wrapped = ((todVal % 1) + 1) % 1;
  let a = FXLAB_SKY_KEYS[0], b = FXLAB_SKY_KEYS[1];
  for (let i = 0; i < FXLAB_SKY_KEYS.length - 1; i++) {
    if (wrapped >= FXLAB_SKY_KEYS[i].t && wrapped <= FXLAB_SKY_KEYS[i + 1].t) {
      a = FXLAB_SKY_KEYS[i];
      b = FXLAB_SKY_KEYS[i + 1];
      break;
    }
  }
  const k = (wrapped - a.t) / (b.t - a.t || 1);
  const setC = (dst, x, y) => dst.set(lerp(x[0], y[0], k), lerp(x[1], y[1], k), lerp(x[2], y[2], k));
  setC(out.zenithCol, a.z, b.z);
  setC(out.horizonCol, a.h, b.h);
  setC(out.sunGlow, a.g, b.g);
  setC(out.cloudLight, a.cl, b.cl);
  setC(out.cloudShade, a.cs, b.cs);
  setC(out.skySunCol, a.sun, b.sun);
  if (oculusMoon) {
    out.skySunDir.set(-0.20, 0.94, 0.27).normalize();
    out.sunGlow.set(0.35, 0.56, 0.92);
    out.skySunCol.set(0.92, 0.96, 1.0);
    out.starAmount = 1.0;
    out.cloudCover = 0.32;
  } else {
    const ang = (wrapped - 0.25) * Math.PI * 2;
    out.skySunDir.set(Math.cos(ang) * 0.85, Math.sin(ang), 0.45).normalize();
    out.starAmount = lerp(a.st, b.st, k);
    out.cloudCover = lerp(a.cc, b.cc, k);
  }
  out.ambient = lerp(a.amb, b.amb, k);
  return out;
}

export function applyFxSkyUniforms(materials, sample) {
  for (let i = 0; i < materials.length; i++) {
    const m = materials[i];
    if (!m) continue;
    m.setColor3('zenithCol', sample.zenithCol);
    m.setColor3('horizonCol', sample.horizonCol);
    m.setColor3('sunGlow', sample.sunGlow);
    m.setVector3('skySunDir', sample.skySunDir);
    m.setColor3('skySunCol', sample.skySunCol);
    m.setFloat('starAmount', sample.starAmount);
    m.setFloat('cloudCover', sample.cloudCover);
    m.setColor3('cloudLight', sample.cloudLight);
    m.setColor3('cloudShade', sample.cloudShade);
  }
}

// ---------------------------------------------------------------------------
// 2. Cave Sanctuary Restrained Volumetric, Mist & Lantern Flame Shaders (0 textures, discard-free)
// ---------------------------------------------------------------------------
const GODRAY_VS = /* glsl */`
precision highp float;
attribute vec3 position;attribute vec3 normal;attribute vec2 uv;
uniform mat4 world;uniform mat4 viewProjection;
varying vec3 vPos;varying vec3 vN;varying vec2 vUv;
void main(){vec4 wp=world*vec4(position,1.);vPos=wp.xyz;vN=normalize(mat3(world)*normal);vUv=uv;gl_Position=viewProjection*wp;}
`;

const GODRAY_FS = /* glsl */`
precision highp float;
varying vec3 vPos;varying vec3 vN;varying vec2 vUv;
uniform vec3 cameraPos;uniform float uTime;uniform float uIntensity;uniform vec3 uColor;
${FXLAB_NOISE_GLSL}
void main(){
  vec3 V=normalize(cameraPos-vPos);
  float edge=pow(abs(dot(normalize(vN),V)),2.15);
  float along=smoothstep(0.,.26,vUv.y)*smoothstep(1.,.22,vUv.y);
  float dust=.70+.30*vnoise(vec2(vUv.x*6.,vUv.y*2.6-uTime*.18));
  float shafts=.82+.18*sin(vUv.x*18.85+vnoise(vec2(vUv.x*4.,vUv.y*1.5))*2.4);
  float a=edge*along*dust*shafts*uIntensity;
  gl_FragColor=vec4(uColor*a,a);
}
`;

const FLAME_VS = /* glsl */`
precision highp float;
attribute vec3 position;attribute vec2 uv;attribute vec4 flameSeed;
#include<instancesDeclaration>
uniform mat4 view;uniform mat4 viewProjection;uniform float uTime;
varying vec2 vUv;varying float vFlicker;varying vec3 vCol;
void main(){
  #include<instancesVertex>
  vec3 base=finalWorld[3].xyz;
  vec3 right=vec3(view[0][0],view[1][0],view[2][0]);
  vec3 up=vec3(view[0][1],view[1][1],view[2][1]);
  float fl=.88+.12*sin(uTime*8.5+flameSeed.x*19.)*cos(uTime*5.3+flameSeed.y*13.);
  float sz=flameSeed.z*fl;
  vec3 wp=base+(right*position.x+up*position.y)*sz;
  vUv=uv;vFlicker=fl;
  vCol=flameSeed.w>.5?vec3(.78,.48,1.0):vec3(1.0,.76,.36);
  gl_Position=viewProjection*vec4(wp,1.);
}
`;

// Discard-free additive flame billboard (preserves mobile Early-Z / HSR)
const FLAME_FS = /* glsl */`
precision highp float;
varying vec2 vUv;varying float vFlicker;varying vec3 vCol;
uniform float uIntensity;
void main(){
  vec2 d=vUv*2.-1.;float r2=dot(d,d);
  float edge=smoothstep(1.0,.18,r2);
  float core=exp(-r2*14.)*edge;
  float halo=exp(-r2*2.8)*.48*edge;
  float a=clamp(core+halo,0.,1.);
  vec3 c=mix(vCol,vec3(1.,.96,.85),core)*vFlicker*uIntensity;
  gl_FragColor=vec4(c*a,a);
}
`;

// 1-draw discard-free horizontal lake atmosphere:
//   - mistSeed.w > 0: soft drifting silver-turquoise mist sheets hovering over the lake
//   - mistSeed.w < 0: subtle organic waterline ripple & moonlight shimmer lapping rock island shores
const LAKE_MIST_VS = /* glsl */`
precision highp float;
attribute vec3 position;attribute vec2 uv;attribute vec4 mistSeed;
#include<instancesDeclaration>
uniform mat4 viewProjection;uniform float uTime;
varying vec2 vUv;varying vec4 vSeed;
void main(){
  #include<instancesVertex>
  vec3 base=finalWorld[3].xyz;
  float sz=mistSeed.z;
  float drift=mistSeed.w>0.?1.:0.;
  float driftX=sin(uTime*.14+mistSeed.x*6.283)*1.6*drift;
  float driftZ=cos(uTime*.11+mistSeed.y*6.283)*1.4*drift;
  vec3 wp=base+vec3(position.x*sz+driftX,0.,position.z*sz+driftZ);
  vUv=uv;vSeed=mistSeed;
  gl_Position=viewProjection*vec4(wp,1.);
}
`;

const LAKE_MIST_FS = /* glsl */`
precision highp float;
varying vec2 vUv;varying vec4 vSeed;
uniform float uTime;uniform float uIntensity;
${FXLAB_NOISE_GLSL}
void main(){
  vec2 p=vUv*2.-1.;float r2=dot(p,p);
  if(vSeed.w<0.){
    float r=sqrt(max(0.,r2));
    float ringBand=smoothstep(.42,.60,r)*smoothstep(1.0,.72,r);
    float n=vnoise(p*3.4+vec2(uTime*.12+vSeed.x*4.,-uTime*.10+vSeed.y*4.));
    float wave=.5+.5*sin(r*17.0-uTime*1.35+n*3.2+vSeed.x*6.283);
    float shimmer=smoothstep(.48,.92,wave)*(.55+.45*n);
    float a=ringBand*shimmer*(-vSeed.w)*uIntensity;
    vec3 col=mix(vec3(.38,.66,.80),vec3(.74,.90,.96),shimmer);
    gl_FragColor=vec4(col*a,a);
    return;
  }
  float radial=pow(max(0.,1.-r2),2.1);
  float n=vnoise(vUv*3.1+vec2(uTime*.055+vSeed.x*5.,-uTime*.04+vSeed.y*5.));
  float wisps=.52+.48*smoothstep(.22,.82,n);
  float a=radial*wisps*vSeed.w*uIntensity;
  vec3 col=mix(vec3(.24,.56,.78),vec3(.56,.86,.94),n);
  gl_FragColor=vec4(col*a,a);
}
`;

// ---------------------------------------------------------------------------
// 3. Tone-Unified Architectural & Ecological Placements (verified vs real terrain)
//    All coordinates strictly outside walkable routes & CAVE_BOSS combat circle!
// ---------------------------------------------------------------------------

// Monumental stone cathedral arches (cave-04-natural-arch, 9m wide x 4.6m tall)
// (The new cave needs none of what is set up here: its pillars, arches and roof are one rock, cave-new/rock.js.)
const ARCH_PLACEMENTS = CAVE_NEW ? Object.freeze([]) : Object.freeze([
  // 1) Half-submerged cathedral arch spanning directly over the Mirror Lake jump lane
  //    between Oculus Sanctuary Isle (-22.5, 10.1) and Arch Ledge (-20.0, 5.1) — apex y=+6.54m!
  Object.freeze({ x: -20.8, y: -2.2, z: 6.8, rotY: -0.58, rotX: 0.02, rotZ: -0.02, scale: 1.90 }),
  // 2) Grand Sanctuary Apse Arch framing the Resurrection Altar
  Object.freeze({ x: 29.0, y: 4.9, z: -45.2, rotY: 0.0, rotX: 0.0, rotZ: 0.0, scale: 1.95 }),
  // 3) Twin flanking basilica wing arches embracing the Boss Cathedral apse
  Object.freeze({ x: 15.4, y: 5.2, z: -36.8, rotY: 1.15, rotX: 0.0, rotZ: 0.0, scale: 1.48 }),
  Object.freeze({ x: 42.6, y: 5.2, z: -36.8, rotY: -1.15, rotX: 0.0, rotZ: 0.0, scale: 1.48 }),
  // 4) Southern Cliff Overlook Cathedral Arch crowning the Boss Sanctuary from across the lake
  Object.freeze({ x: 29.0, y: 4.6, z: -14.8, rotY: 0.0, rotX: 0.0, rotZ: 0.0, scale: 1.72 }),
  // 5) Chamber 1 Pilgrim Hall entrance arch framing the first vista over the moonlit lake
  Object.freeze({ x: -18.5, y: 0.05, z: 35.2, rotY: 1.24, rotX: 0.0, rotZ: 0.0, scale: 1.38 }),
  // 6) Chamber 2 -> Chamber 3 Alchemy Wing bridge gateway arch
  Object.freeze({ x: -24.0, y: 1.65, z: -7.6, rotY: 1.26, rotX: 0.0, rotZ: 0.0, scale: 1.32 }),
  // 7) First-3-seconds Entrance Threshold Arch framing the arrival sightline from (-42, 43) east toward the lake
  Object.freeze({ x: -34.2, y: -0.35, z: 39.8, rotY: 1.92, rotX: 0.0, rotZ: 0.0, scale: 1.32 }),
  // 8) South Corridor -> Boss Cathedral Processional Arch framing Elena's moonlit sanctuary entry
  Object.freeze({ x: 11.5, y: 4.70, z: -27.6, rotY: 1.48, rotX: 0.0, rotZ: 0.0, scale: 1.48 }),
]);

// 8 towering Cathedral Great Columns ringing the Boss Sanctuary perimeter (r=15.8 > CAVE_BOSS.r=14)
// avoiding west/east approach roads, plus 2 background sunken lake spires and entrance/boss flanking columns.
const BOSS_COLUMN_ANGLES = CAVE_NEW ? Object.freeze([]) : Object.freeze([-2.62, -2.10, -1.04, -0.52, 0.16, 1.28, 1.88, 2.46]);
const LAKE_SPIRE_PLACEMENTS = CAVE_NEW ? Object.freeze([]) : Object.freeze([
  Object.freeze({ x: -4.5, y: -4.2, z: 13.8, rotY: 1.1, scale: 1.05 }),
  Object.freeze({ x: -4.5, y: -4.0, z: -1.8, rotY: 2.6, scale: 0.95 }),
  // Flanking cathedral ruins at cave entrance shoulders (clear of CAVE_ENTRY r=8 clearing & walkways)
  Object.freeze({ x: -46.8, y: -1.4, z: 35.2, rotY: 0.5, scale: 0.88 }),
  Object.freeze({ x: -35.8, y: -1.1, z: 47.2, rotY: 2.1, scale: 0.92 }),
  // Flanking monumental columns announcing the Boss Sanctuary threshold (clear of corridor [-4,-27]->[29,-23])
  Object.freeze({ x: 15.8, y: 3.6, z: -20.8, rotY: 1.4, scale: 1.02 }),
  Object.freeze({ x: 14.4, y: 3.5, z: -33.6, rotY: 3.2, scale: 1.06 }),
]);

// Hanging mid-air oculus canopy boulders were removed in 0.3 (they floated ~15m below
// the open cathedral skylight without ceiling contact); grounded arches & columns frame the vista cleanly.

// 4 ancient petrified dead trees gripping high rock shoulders around the moonlit oculus rim
const DEAD_TREE_PLACEMENTS = CAVE_NEW ? Object.freeze([]) : Object.freeze([
  Object.freeze({ x: -23.0, z: 27.5, rotY: 0.85, rotX: 0.06, rotZ: -0.10, scale: 1.28 }),
  Object.freeze({ x: 17.5, z: 16.5, rotY: -1.35, rotX: 0.05, rotZ: 0.08, scale: 1.32 }),
  Object.freeze({ x: -38.0, z: 29.0, rotY: 2.25, rotX: -0.05, rotZ: 0.09, scale: 1.18 }),
  Object.freeze({ x: 20.5, z: -45.5, rotY: -0.45, rotX: 0.08, rotZ: 0.05, scale: 1.35 }),
]);

// Slope-verified flat-edge bioluminescent mushroom clusters (strictly clear of cutscenes & walkways)
const FUNGI_SPOTS = CAVE_NEW ? FUNGI : Object.freeze([
  // Moonlit turquoise clusters along entry, refuge & lake banks
  [-48.7, 38.2, 1.7, false], [-35.0, 24.0, 1.75, false], [-24.0, 17.0, 2.05, false],
  [-18.0, 19.0, 1.95, false], [-6.0, 22.0, 1.90, false], [4.0, 22.0, 1.85, false],
  [25.0, 19.0, 1.80, false], [36.0, 16.0, 1.85, false], [42.0, 5.0, 1.75, false],
  [-31.0, -1.0, 1.95, false], [-12.0, -14.0, 2.00, false], [5.0, -10.0, 1.95, false],
  // Soft amethyst clusters around laboratory & outer Boss Cathedral margin (clear of rear altar close-up)
  [-42.0, -16.0, 1.85, true], [-33.0, -25.0, 1.90, true], [-4.0, -30.0, 1.80, true],
  [11.0, -31.0, 1.85, true], [17.0, -25.0, 1.95, true], [42.0, -35.0, 2.05, true],
]);

// Resolve shipped asset model URL dynamically from public/assets manifests (no hardcoded hashes)
async function resolveManifestModelUrl(baseUrl, manifestName, assetKey) {
  const mRes = await fetch(new URL(manifestName, baseUrl));
  if (!mRes.ok) return null;
  const manifest = await mRes.json();
  const entry = manifest?.assets?.[assetKey];
  if (!entry) return null;
  const picked = entry.mobileNear ?? entry.lods?.[0];
  if (!picked?.model) return null;
  const rawH = entry.bounds?.[1] ?? entry.height ?? 1;
  const normScale = rawH > 0.01 ? (entry.height ?? rawH) / rawH : 1;
  const resources = Array.isArray(picked.resources) && picked.resources.length ? picked.resources : [picked.model];
  return { url: new URL(picked.model.replace(/^\.\//, ''), baseUrl), normScale, resources };
}

// Grade sanctuary materials through the EXACT witch-cave toon + painted light + cave fog pipeline
// so zero landmarks ever look like detached bright daylight cutouts.
function unifySanctuaryMaterials(world, meshes, { caveRockTone = false, albedoTint = null } = {}) {
  if (world.lighting) applyVillageToon(meshes, world.lighting);
  for (const m of meshes) {
    const mat = m.material;
    if (!mat) continue;
    if (caveRockTone) mat.metadata = { ...mat.metadata, caveRockTone: true };
    if (albedoTint && mat.albedoColor) mat.albedoColor = albedoTint.clone();
    world.caveAtmosphere?.attachMaterial?.(mat);
    world.caveFog?.attach?.(mat);
    if (!mat.isFrozen) mat.freeze();
  }
}

// Another colour of the same surface. clone() copies its pictures as well, and each copy holds the loaded picture until it is thrown away itself.
export function ownCopy(material, name, materials, pictures) {
  const given = new Set(material.getActiveTextures()), copy = material.clone(name);
  materials.push(copy);
  for (const picture of copy.getActiveTextures()) if (!given.has(picture)) pictures.push(picture);
  return copy;
}

export function createV03CaveSanctuary(world, { ios = false, assetsBaseUrl = null } = {}) {
  const scene = world.scene;
  const mobile = ios || !!world.touchDevice;
  let root = null;
  let skyDome = null;
  let skyMat = null;
  let godRayMat = null;
  let flameMat = null;
  let lakeMistMat = null;
  const ownedAssets = [];
  const ownedClonedMaterials = [];
  const ownedClonedPictures = [];
  const ownedMeshes = [];
  const ownedNodes = [];
  const occluderHolders = [];
  let culledCount = 0;
  const skyScratch = createFxSkyScratch();
  let active = false;
  let domainHidden = false;
  let disposed = false;
  let visitSerial = 0;
  let landmarksStarted = false;

  function clearSightlineOcclusion() {
    if (!culledCount && !occluderHolders.length) return;
    const allowShow = active && !domainHidden && !disposed;
    for (let i = 0; i < occluderHolders.length; i++) {
      const entry = occluderHolders[i];
      if (!entry.culled) continue;
      entry.culled = false;
      if (allowShow && entry.holder && !entry.holder.isDisposed?.()) entry.holder.setEnabled(true);
    }
    culledCount = 0;
  }

  function updateSightlineOcclusion(playerPos = null) {
    if (!active || domainHidden || disposed || world.elenaDomainActive || world.firstPerson?.active || !world.camera) {
      clearSightlineOcclusion();
      return 0;
    }
    const cam = world.camera;
    const eye = cam.globalPosition ?? cam.position;
    const tgt = cam.target;
    if (!eye || !tgt || !Number.isFinite(eye.x) || !Number.isFinite(tgt.x)) {
      clearSightlineOcclusion();
      return 0;
    }
    const ex = eye.x, ey = eye.y, ez = eye.z;
    const sx1 = tgt.x - ex, sy1 = tgt.y - ey, sz1 = tgt.z - ez;
    if (sx1 * sx1 + sy1 * sy1 + sz1 * sz1 < 0.09) {
      clearSightlineOcclusion();
      return 0;
    }
    const hasPlayer = !!(playerPos && Number.isFinite(playerPos.x) && Number.isFinite(playerPos.z));
    const px = hasPlayer ? playerPos.x : tgt.x, pz = hasPlayer ? playerPos.z : tgt.z;
    const py = hasPlayer ? (playerPos.y ?? tgt.y - 1.35) : tgt.y - 1.35;
    // Half her width to each side of the line of sight.
    const wide = 0.3 / Math.max(0.3, Math.hypot(px - ex, pz - ez)), wx = -(pz - ez) * wide, wz = (px - ex) * wide;
    let hidden = 0;

    // The great columns, arches, lake spires and dead trees that are added here: the solid camera (witch-cave-camera.js) does
    // not know them. The cave's own rock is not asked: that camera never lets it come between the eye and her, and where a
    // staged shot does, tree-occlusion.js looks at its real surface.
    for (let i = 0; i < occluderHolders.length; i++) {
      const o = occluderHolders[i];
      if (!o.holder || o.holder.isDisposed?.()) continue;
      const hit = (segmentHitsAabb(ex, ey, ez, sx1, sy1, sz1, o.minX, o.minY, o.minZ, o.maxX, o.maxY, o.maxZ, 0.78, -0.08, 0.94)
        || segmentHitsAabb(ex, ey, ez, px - ex, py + 1.15 - ey, pz - ez, o.minX, o.minY, o.minZ, o.maxX, o.maxY, o.maxZ, 0.72, -0.06, 0.90))
        && (stoneOnLine(o, ex, ey, ez, tgt.x, tgt.y, tgt.z)
          || stoneOnLine(o, ex, ey, ez, px + wx, py + 1.15, pz + wz)
          || stoneOnLine(o, ex, ey, ez, px - wx, py + 1.15, pz - wz)
          || stoneOnLine(o, ex, ey, ez, px, py + 0.4, pz));
      if (hit) hidden++;
      if (hit !== o.culled) {
        o.culled = hit;
        o.holder.setEnabled(!hit);
      }
    }
    culledCount = hidden;
    return hidden;
  }

  function resolveAssetsBase() {
    if (assetsBaseUrl) return assetsBaseUrl;
    if (!globalThis.location?.href) return null;
    const base = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : './';
    return new URL(`${base}assets/`, globalThis.location.href);
  }

  function release() {
    clearSightlineOcclusion();
    occluderHolders.length = 0;
    visitSerial++;
    active = false;
    landmarksStarted = false;
    for (const a of ownedAssets) { try { a.dispose(); } catch { /* ignore */ } }
    ownedAssets.length = 0;
    for (const m of ownedClonedMaterials) { try { m.dispose(false, false); } catch { /* ignore */ } }
    ownedClonedMaterials.length = 0;
    for (const t of ownedClonedPictures) { try { t.dispose(); } catch { /* ignore */ } }
    ownedClonedPictures.length = 0;
    for (const m of ownedMeshes) { try { if (!m.isDisposed()) m.dispose(false, false); } catch { /* ignore */ } }
    ownedMeshes.length = 0;
    for (const n of ownedNodes) { try { if (!n.isDisposed()) n.dispose(); } catch { /* ignore */ } }
    ownedNodes.length = 0;
    for (const mat of [skyMat, godRayMat, flameMat, lakeMistMat]) {
      try { mat?.dispose(); } catch { /* ignore */ }
    }
    skyDome = null; skyMat = null; godRayMat = null;
    flameMat = null; lakeMistMat = null;
    try { root?.dispose(); } catch { /* ignore */ }
    root = null;
  }

  function syncEnabled() {
    const show = active && !domainHidden && !disposed;
    if (root && !root.isDisposed()) root.setEnabled(show);
    if (skyDome && !skyDome.isDisposed()) skyDome.setEnabled(show);
  }

  function buildProceduralCore() {
    root = new TransformNode('v03-cave-sanctuary', scene);

    // 1) Procedural FX Lab Starry Milky Way & Full Moon Sky Dome (seen through open ceiling Oculus)
    // Compact unit-scale BACKSIDE sphere pinned at far Z via FXLAB_SKY_VS so camera.maxZ never clips it!
    skyMat = new ShaderMaterial('v03-cave-oculus-sky-mat', scene, { vertexSource: FXLAB_SKY_VS, fragmentSource: FXLAB_SKY_FS }, {
      attributes: ['position'],
      uniforms: ['world', 'viewProjection', 'uSkyAlpha', ...FXLAB_SKY_UNIFORMS],
      defines: mobile ? ['#define MOBILE_DOMAIN'] : [],
      needAlphaBlending: true,
    });
    skyMat.backFaceCulling = true;
    skyMat.disableDepthWrite = true;
    skyMat.setFloat('uSkyAlpha', 1);
    sampleFxSkyPalette(0.02, skyScratch, { oculusMoon: true });
    applyFxSkyUniforms([skyMat], skyScratch);

    skyDome = MeshBuilder.CreateSphere('v03-cave-oculus-sky', { diameter: 4, segments: 24, sideOrientation: Mesh.BACKSIDE }, scene);
    skyDome.infiniteDistance = true;
    skyDome.alwaysSelectAsActiveMesh = true;
    skyDome.alphaIndex = -1000000;
    skyDome.material = skyMat;
    skyDome.isPickable = false;
    skyDome.applyFog = false;
    skyDome.metadata = { caveNoShadow: true, caveBackdrop: true };
    ownedMeshes.push(skyDome);

    // 2) Subtle Volumetric Moonlight God Rays streaming down through the open ceiling Oculus
    godRayMat = new ShaderMaterial('v03-cave-godray-mat', scene, { vertexSource: GODRAY_VS, fragmentSource: GODRAY_FS }, {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['world', 'viewProjection', 'cameraPos', 'uTime', 'uIntensity', 'uColor'],
      needAlphaBlending: true,
    });
    godRayMat.alphaMode = Constants.ALPHA_ADD;
    godRayMat.disableDepthWrite = true;
    godRayMat.backFaceCulling = false;
    godRayMat.setColor3('uColor', new Color3(0.56, 0.86, 1.0));

    (CAVE_NEW ? SHAFT_CONES : [[-15, 9.5, 8.5, 4.0, 10.0, 26], [-38, 10.5, 39, 2.4, 5.8, 24], [7, 10.5, 25, 2.5, 6.0, 24]]).forEach(([x, y, z, dt, db, h, leanX = 0, leanZ = -0.14], i) => {
      const cone = MeshBuilder.CreateCylinder(`v03-cave-ray-${i}`, { height: h, diameterTop: dt, diameterBottom: db, tessellation: 18, cap: Mesh.NO_CAP }, scene);
      cone.parent = root;
      cone.position.set(x, y, z);
      cone.rotation.set(leanX, 0, leanZ);
      cone.material = godRayMat;
      cone.isPickable = false;
      cone.metadata = { caveNoShadow: true };
      ownedMeshes.push(cone);
    });

    // 3) 1-draw discard-free GPU Flickering Lantern Flame Billboards covering ALL real votive lanterns
    //    (original cave lanterns + Central Mirror Lake pilot lanterns + 3 clue sanctuary lanterns)
    const allLanterns = [
      ...CAVE_PLACEMENTS.filter(p => p.asset?.includes('votive-lantern')).map(p => ({
        x: p.x,
        y: (p.elevation ?? world.terrain?.heightAt?.(p.x, p.z) ?? 0) + 0.86 * (p.scale ?? 1),
        z: p.z,
        scale: p.scale ?? 1,
        violet: Math.hypot(p.x - CAVE_BOSS.x, p.z - CAVE_BOSS.z) < 22 || Math.hypot(p.x + 35, p.z + 18) < 13,
      })),
      ...CAVE_PILOT_LANTERNS.map(p => ({
        x: p.x,
        y: p.y + 0.86 * (p.scale ?? 1),
        z: p.z,
        scale: p.scale ?? 1,
        violet: p.violet === true,
      })),
      ...CAVE_CLUE_LANTERNS.map(p => ({
        x: p.x,
        y: (world.terrain?.heightAt?.(p.x, p.z) ?? 0) + (p.lift ?? 0) + 0.86 * (p.scale ?? 1),
        z: p.z,
        scale: p.scale ?? 1,
        violet: p.violet === true,
      })),
    ];
    if (allLanterns.length) {
      const flameMesh = new Mesh('v03-cave-lantern-flames', scene);
      flameMesh.parent = root;
      const fvd = new VertexData();
      fvd.positions = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
      fvd.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
      fvd.indices = [0, 1, 2, 0, 2, 3];
      fvd.applyToMesh(flameMesh, false);
      flameMat = new ShaderMaterial('v03-cave-flame-mat', scene, { vertexSource: FLAME_VS, fragmentSource: FLAME_FS }, {
        attributes: ['position', 'uv', 'flameSeed'],
        uniforms: ['world', 'view', 'viewProjection', 'uTime', 'uIntensity'],
        needAlphaBlending: true,
      });
      flameMat.alphaMode = Constants.ALPHA_ADD;
      flameMat.disableDepthWrite = true;
      flameMat.backFaceCulling = false;
      flameMesh.material = flameMat;
      flameMesh.isPickable = false;
      flameMesh.alwaysSelectAsActiveMesh = true;
      flameMesh.metadata = { caveNoShadow: true };
      const fMats = new Float32Array(allLanterns.length * 16);
      const fSeeds = new Float32Array(allLanterns.length * 4);
      const fm = new Matrix();
      allLanterns.forEach((p, i) => {
        Matrix.TranslationToRef(p.x, p.y, p.z, fm);
        fm.copyToArray(fMats, i * 16);
        fSeeds[i * 4] = i * 0.37;
        fSeeds[i * 4 + 1] = i * 0.71;
        fSeeds[i * 4 + 2] = 0.40 * (p.scale ?? 1);
        fSeeds[i * 4 + 3] = p.violet ? 1 : 0;
      });
      flameMesh.thinInstanceSetBuffer('matrix', fMats, 16, true);
      flameMesh.thinInstanceSetBuffer('flameSeed', fSeeds, 4, true);
      ownedMeshes.push(flameMesh);
    }

    // 4) 1-draw discard-free Low-Lying Drifting Silver-Turquoise Mist over the central mirror lake & waterfalls
    const mistMesh = new Mesh('v03-cave-lake-mist', scene);
    mistMesh.parent = root;
    const mvd = new VertexData();
    mvd.positions = [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1];
    mvd.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
    mvd.indices = [0, 1, 2, 0, 2, 3];
    mvd.applyToMesh(mistMesh, false);
    lakeMistMat = new ShaderMaterial('v03-cave-lake-mist-mat', scene, { vertexSource: LAKE_MIST_VS, fragmentSource: LAKE_MIST_FS }, {
      attributes: ['position', 'uv', 'mistSeed'],
      uniforms: ['world', 'viewProjection', 'uTime', 'uIntensity'],
      needAlphaBlending: true,
    });
    lakeMistMat.alphaMode = Constants.ALPHA_ADD;
    lakeMistMat.disableDepthWrite = true;
    lakeMistMat.backFaceCulling = false;
    mistMesh.material = lakeMistMat;
    mistMesh.isPickable = false;
    mistMesh.alwaysSelectAsActiveMesh = true;
    mistMesh.metadata = { caveNoShadow: true };
    const mistSpots = CAVE_NEW ? MIST : [
      [-10, -2.55, 7, 13.5, 0.85], [-18, -2.48, 3, 10.0, 0.78], [-3, -2.50, 12, 11.0, 0.80],
      [-14, -2.42, 14, 9.5, 0.72], [-4, -2.45, -1, 10.5, 0.75], [-21, -2.35, -1, 8.5, 0.92],
      [2, -0.55, -16, 11.5, 0.70], [12, -0.55, -18, 9.5, 0.65], [-10, -2.50, 44, 11.0, 0.68],
      [28, -3.75, 36, 9.0, 0.85],
      // Negative opacity encodes subtle organic waterline ripples & moonlight shimmer around
      // every rock island and sunken lake spire inside the exact same 1-draw batch (0 extra draws).
      ...CAVE_PLATFORM_SPECS.map(spec => [
        spec.x,
        -2.66,
        spec.z,
        Math.max(spec.width, spec.depth) * 0.88,
        -0.34,
      ]),
      [-4.5, -2.66, 13.8, 3.8, -0.28],
      [-4.5, -2.66, -1.8, 3.5, -0.28],
    ];
    const mMats = new Float32Array(mistSpots.length * 16);
    const mSeeds = new Float32Array(mistSpots.length * 4);
    const mm = new Matrix();
    mistSpots.forEach(([x, y, z, sz, op], i) => {
      Matrix.TranslationToRef(x, y, z, mm);
      mm.copyToArray(mMats, i * 16);
      mSeeds[i * 4] = i * 0.29;
      mSeeds[i * 4 + 1] = i * 0.61;
      mSeeds[i * 4 + 2] = sz;
      mSeeds[i * 4 + 3] = op;
    });
    mistMesh.thinInstanceSetBuffer('matrix', mMats, 16, true);
    mistMesh.thinInstanceSetBuffer('mistSeed', mSeeds, 4, true);
    ownedMeshes.push(mistMesh);
  }

  // Async non-blocking load of 100% tone-unified cave & dark-forest KTX2 landmarks
  async function loadRealLandmarks(myVisit) {
    if (landmarksStarted || typeof fetch !== 'function') return;
    const baseUrl = resolveAssetsBase();
    if (!baseUrl) return;
    landmarksStarted = true;
    try {
      await Promise.all([initializeVillageMeshopt(), initializeVillageKtx2()]);
      if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) return;

      const [archInfo, colInfo, treeInfo, fungiInfo] = await Promise.all([
        resolveManifestModelUrl(baseUrl, 'witch-cave.json', 'cave-04-natural-arch').catch(() => null),
        resolveManifestModelUrl(baseUrl, 'witch-cave.json', 'cave-03-great-column').catch(() => null),
        resolveManifestModelUrl(baseUrl, 'monster-forest.json', 'forest-02-dead-tree').catch(() => null),
        resolveManifestModelUrl(baseUrl, 'monster-forest.json', 'forest-04-poison-fungi').catch(() => null),
      ]);
      if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) return;

      const allResources = [
        ...(CAVE_NEW ? [] : [...(archInfo?.resources ?? []), ...(colInfo?.resources ?? []), ...(treeInfo?.resources ?? [])]),
        ...(fungiInfo?.resources ?? []),
      ];
      if (allResources.length && typeof world.prefetchResources === 'function') {
        await world.prefetchResources(allResources).catch(() => null);
        if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) return;
      }

      const instantiateFrom = (asset, name, x, y, z, rotY, scale, { rotX = 0, rotZ = 0, hidden = false } = {}) => {
        const holder = new TransformNode(name, scene);
        holder.parent = root;
        holder.position.set(x, y, z);
        holder.rotation.set(rotX, rotY, rotZ);
        holder.scaling.setAll(scale);
        holder.computeWorldMatrix(true);
        holder.freezeWorldMatrix();
        if (hidden) holder.setEnabled(false);
        ownedNodes.push(holder);
        for (const srcMesh of asset.meshes) {
          if (!srcMesh.getTotalVertices?.()) continue;
          const m = srcMesh.createInstance(`${name}_${srcMesh.name}`);
          if (m) {
            m.parent = holder;
            m.isVisible = true;
            m.isPickable = false;
            m.receiveShadows = false;
            m.metadata = { caveNoShadow: true };
            m.computeWorldMatrix(true);
            m.freezeWorldMatrix();
            ownedMeshes.push(m);
          }
        }
        return holder;
      };

      const hiddenHolders = [];
      const warmSamples = [];
      const recordSample = (holder) => {
        const first = holder?.getChildMeshes?.(true)?.find(m => m.getTotalVertices?.() > 0 && m.material);
        if (first) warmSamples.push(first);
      };

      // 1) Monumental Stone Cathedral Arches (Apse, Twin Wings, Cliff Overlook, Submerged Lake Arch)
      if (archInfo?.url && ARCH_PLACEMENTS.length) {
        const archAsset = await loadOwnedModel(scene, archInfo.url);
        if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) { archAsset.dispose(); return; }
        ownedAssets.push(archAsset);
        for (const m of archAsset.meshes) { m.isVisible = false; m.isPickable = false; }
        unifySanctuaryMaterials(world, archAsset.meshes, { caveRockTone: true });
        ARCH_PLACEMENTS.forEach((p, idx) => {
          const h = instantiateFrom(archAsset, `v03-cave-arch-${idx}`, p.x, p.y, p.z, p.rotY, p.scale * archInfo.normScale, { rotX: p.rotX, rotZ: p.rotZ, hidden: true });
          hiddenHolders.push(h);
          if (idx === 0) recordSample(h);
        });
      }

      // 2) 8 Towering Boss Cathedral Great Columns + 2 Sunken Mirror Lake Spires
      if (colInfo?.url && BOSS_COLUMN_ANGLES.length) {
        const colAsset = await loadOwnedModel(scene, colInfo.url);
        if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) { colAsset.dispose(); return; }
        ownedAssets.push(colAsset);
        for (const m of colAsset.meshes) { m.isVisible = false; m.isPickable = false; }
        unifySanctuaryMaterials(world, colAsset.meshes, { caveRockTone: true });
        BOSS_COLUMN_ANGLES.forEach((ang, idx) => {
          const cx = CAVE_BOSS.x + Math.cos(ang) * 15.8;
          const cz = CAVE_BOSS.z + Math.sin(ang) * 15.8;
          const sc = (1.24 + (idx % 3) * 0.08) * colInfo.normScale;
          const h = instantiateFrom(colAsset, `v03-cave-col-${idx}`, cx, CAVE_BOSS.height - 2.2, cz, -ang + idx * 0.6, sc, { hidden: true });
          hiddenHolders.push(h);
          if (idx === 0) recordSample(h);
        });
        LAKE_SPIRE_PLACEMENTS.forEach((p, idx) => {
          const h = instantiateFrom(colAsset, `v03-cave-spire-${idx}`, p.x, p.y, p.z, p.rotY, p.scale * colInfo.normScale, { hidden: true });
          hiddenHolders.push(h);
        });
      }

      // 3) 4 Ancient Petrified Dead Trees gripping the high rock shoulders around the oculus rim
      if (treeInfo?.url && DEAD_TREE_PLACEMENTS.length) {
        const treeAsset = await loadOwnedModel(scene, treeInfo.url);
        if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) { treeAsset.dispose(); return; }
        ownedAssets.push(treeAsset);
        for (const m of treeAsset.meshes) { m.isVisible = false; m.isPickable = false; }
        unifySanctuaryMaterials(world, treeAsset.meshes, { albedoTint: new Color3(0.46, 0.54, 0.70) });
        DEAD_TREE_PLACEMENTS.forEach((p, idx) => {
          const ty = (world.terrain?.heightAt?.(p.x, p.z) ?? 6) - 0.85;
          const h = instantiateFrom(treeAsset, `v03-cave-deadtree-${idx}`, p.x, ty, p.z, p.rotY, p.scale * treeInfo.normScale, { rotX: p.rotX, rotZ: p.rotZ, hidden: true });
          hiddenHolders.push(h);
          if (idx === 0) recordSample(h);
        });
      }

      // 5) Slope-verified, deeply grounded bioluminescent fungi with full 3D cave toon shading
      //    (never flat neon pink cutouts, never floating on cliff edges!)
      if (fungiInfo?.url) {
        const fungiAsset = await loadOwnedModel(scene, fungiInfo.url);
        if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) { fungiAsset.dispose(); return; }
        ownedAssets.push(fungiAsset);
        let cyanMat = null, violetMat = null;
        const cyanSources = [], violetSources = [];
        for (const m of fungiAsset.meshes) {
          m.isVisible = false; m.isPickable = false;
          if (!m.getTotalVertices?.()) continue;
          if (!cyanMat && m.material) {
            cyanMat = ownCopy(m.material, 'v03-cave-fungi-cyan', ownedClonedMaterials, ownedClonedPictures);
            violetMat = ownCopy(m.material, 'v03-cave-fungi-violet', ownedClonedMaterials, ownedClonedPictures);
          }
          const cSrc = m.clone(`v03-cave-fungi-cyan-src_${m.name}`, null, true);
          const vSrc = m.clone(`v03-cave-fungi-violet-src_${m.name}`, null, true);
          if (cSrc) { cSrc.material = cyanMat ?? m.material; cSrc.isVisible = false; cSrc.isPickable = false; cyanSources.push(cSrc); ownedMeshes.push(cSrc); }
          if (vSrc) { vSrc.material = violetMat ?? m.material; vSrc.isVisible = false; vSrc.isPickable = false; violetSources.push(vSrc); ownedMeshes.push(vSrc); }
        }
        unifySanctuaryMaterials(world, cyanSources, { albedoTint: new Color3(0.46, 0.98, 0.92) });
        unifySanctuaryMaterials(world, violetSources, { albedoTint: new Color3(0.74, 0.56, 0.98) });

        const cyanGroup = { meshes: cyanSources }, violetGroup = { meshes: violetSources };
        const spots = mobile ? FUNGI_SPOTS.filter((_, i) => i % 2 === 0) : FUNGI_SPOTS;
        let sampledCyan = false, sampledViolet = false;
        const hAt = (x, z) => world.terrain?.heightAt?.(x, z);
        spots.forEach(([fx, fz, sc, isViolet], idx) => {
          const y0 = hAt(fx, fz);
          if (!Number.isFinite(y0) || y0 < -2.4) return;
          const samples = [y0, hAt(fx + 0.45, fz), hAt(fx - 0.45, fz), hAt(fx, fz + 0.45), hAt(fx, fz - 0.45)].filter(Number.isFinite);
          const yMin = Math.min(...samples), yMax = Math.max(...samples);
          if (yMax - yMin > 0.65) return; // Never place on steep cliff faces
          const fy = yMin - 0.08;
          const group = isViolet ? violetGroup : cyanGroup;
          const ha = instantiateFrom(group, `v03-cave-fungi-${idx}a`, fx, fy, fz, idx * 1.7, sc * fungiInfo.normScale, { hidden: true });
          const bx = fx + Math.cos(idx * 2.3) * 0.48, bz = fz + Math.sin(idx * 2.3) * 0.48;
          const by = Math.min(fy, (hAt(bx, bz) ?? fy) - 0.08);
          const hb = instantiateFrom(group, `v03-cave-fungi-${idx}b`, bx, by, bz, idx * 2.9 + 1.1, sc * 0.68 * fungiInfo.normScale, { hidden: true });
          hiddenHolders.push(ha, hb);
          if (!isViolet && !sampledCyan) { sampledCyan = true; recordSample(ha); }
          if (isViolet && !sampledViolet) { sampledViolet = true; recordSample(ha); }
        });
      }

      // Warm landmark shaders incrementally while hidden so revealing cave landmarks
      // never blocks drawSubmissionMs with a synchronous compile hitch.
      if (warmSamples.length && scene.getEngine?.()) {
        const job = createBossPreparation({
          label: 'cave-sanctuary-landmarks',
          scene,
          isCurrent: () => !disposed && !scene.isDisposed && visitSerial === myVisit && !!root,
        });
        try {
          await prepareModelShaders({ meshes: warmSamples }, { preparation: job, includeInstanceVariants: false, keepPrograms: true });
        } catch { /* optional warmup */ }
        if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) return;
      }
      for (const h of hiddenHolders) if (!h.isDisposed?.()) h.setEnabled(true);
      // Cache world-space AABBs once for structural sanctuary landmarks (columns/arches/spires/trees)
      // so per-frame camera sightline occlusion culling runs in <0.02 ms with zero allocations.
      occluderHolders.length = 0;
      const surfaces = new Map();
      for (const h of hiddenHolders) {
        if (!h || h.isDisposed?.() || !/^v03-cave-(?:arch|col|spire|deadtree)-/.test(h.name)) continue;
        try {
          const sight = landmarkSight(h, surfaces);
          if (sight) occluderHolders.push(sight);
        } catch { /* ignore bounds error in headless stubs */ }
      }

      syncEnabled();
    } catch (error) {
      landmarksStarted = false;
      if (!disposed) console.warn('[MoonForest 0.4] cave sanctuary landmarks skipped', error);
    }
  }

  function ensureLandmarks() {
    if (!active || disposed || landmarksStarted || !root) return;
    void loadRealLandmarks(visitSerial);
  }

  let staticUniformsBound = false;

  function onMapChanged() {
    release();
    staticUniformsBound = false;
    if (disposed || !world.cave || world.mapId !== 'witch-cave' || !scene || scene.isDisposed) return;
    active = true;
    const myVisit = visitSerial;
    try {
      buildProceduralCore();
      syncEnabled();
      if (typeof world.prefetchResources === 'function') {
        void loadRealLandmarks(myVisit);
      }
    } catch (error) {
      console.warn('[MoonForest 0.4] cave sanctuary setup skipped', error);
      release();
    }
  }

  function update(seconds) {
    if (!active || domainHidden || disposed || !scene || scene.isDisposed) return;
    const camPos = world.camera?.globalPosition ?? world.camera?.position;
    if (!staticUniformsBound) {
      staticUniformsBound = true;
      godRayMat?.setFloat('uIntensity', 0.16);
      flameMat?.setFloat('uIntensity', 0.92);
      lakeMistMat?.setFloat('uIntensity', 0.12);
    }
    if (skyMat) skyMat.setFloat('skyTime', seconds);
    if (godRayMat && camPos) {
      godRayMat.setVector3('cameraPos', camPos);
      godRayMat.setFloat('uTime', seconds);
    }
    if (flameMat) flameMat.setFloat('uTime', seconds);
    if (lakeMistMat) lakeMistMat.setFloat('uTime', seconds);
  }

  function setDomainHidden(hidden) {
    domainHidden = hidden === true;
    if (domainHidden) clearSightlineOcclusion();
    syncEnabled();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    release();
  }

  // Activate immediately if world was created directly in witch-cave
  if (world.cave && world.mapId === 'witch-cave') onMapChanged();

  return {
    get active() { return active; },
    get domainHidden() { return domainHidden; },
    onMapChanged,
    ensureLandmarks,
    update,
    updateSightlineOcclusion,
    setDomainHidden,
    dispose,
    inspect() {
      return {
        active,
        domainHidden,
        landmarksLoaded: ownedAssets.length,
        meshes: ownedMeshes.length,
        occluders: occluderHolders.length,
        culledCount,
      };
    },
  };
}
