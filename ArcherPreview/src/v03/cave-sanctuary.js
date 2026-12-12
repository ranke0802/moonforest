// MoonForest 0.3 — Witch Cave Redesign: "Sunken Moonlit Catacomb" (수몰된 월광 성소)
// 0.3-only module: zero impact on 0.2, zero changes to collision/navigation/quests.
// Provides:
//   - Shared FX Lab 0-texture procedural sky GLSL + palette (reused by 2P Domain Expansion)
//   - Starry Milky Way & full moon dome seen through the open ceiling Oculus
//   - 3 Volumetric Moonlight God Rays, 28m Boss Violet Soul Pillar, Soul Collector Tethers
//   - 1-draw GPU zone-colored rising Spores/Candle Embers/Soul Wisps + Lantern Flame Glows
//   - Real textured KTX2 hero landmarks loaded async from shipped village/forest assets:
//     * Half-sunken tilted stone chapel in the central mirror lake
//     * Towering Joachim's Sanctuary chapel behind the Resurrection Altar
//     * Ruined cathedral walls ringing the outer Boss Cathedral perimeter
//     * Bioluminescent turquoise & amethyst glowing fungi clusters along rock/water margins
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
import { CAVE_BOSS, CAVE_PLACEMENTS, CAVE_STORY_ZONES } from '../witch-cave-layout.js';
import { initializeVillageMeshopt } from '../village-meshopt.js';
import { initializeVillageKtx2 } from '../village-ktx2.js';
import { loadOwnedModel } from './owned-model.js';
import { createBossPreparation } from '../boss-preparation.js';
import { prepareModelShaders } from '../boss-shader-warmup.js';

const lerp = (a, b, t) => a + (b - a) * t;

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
void main(){vDir=position;gl_Position=viewProjection*(world*vec4(position,1.));}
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
// 2. Cave Sanctuary Volumetric & Particle Shaders (0 textures, ALPHA_ADD)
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
  float edge=pow(abs(dot(normalize(vN),V)),1.95);
  float along=smoothstep(0.,.22,vUv.y)*smoothstep(1.,.22,vUv.y);
  float dust=.65+.35*vnoise(vec2(vUv.x*7.,vUv.y*3.-uTime*.22));
  float a=edge*along*dust*uIntensity;
  gl_FragColor=vec4(uColor*a,a);
}
`;

const TETHER_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform float uTime;uniform float uIntensity;uniform vec3 uColorA;uniform vec3 uColorB;
void main(){
  float core=exp(-pow((vUv.x-.5)*5.2,2.));
  float pulse=.55+.45*sin(vUv.y*22.-uTime*5.2);
  float ends=smoothstep(0.,.08,vUv.y)*smoothstep(1.,.88,vUv.y);
  float a=core*pulse*ends*uIntensity;
  vec3 col=mix(uColorA,uColorB,core);
  gl_FragColor=vec4(col*a*1.35,clamp(a,0.,1.));
}
`;

const WISP_VS = /* glsl */`
precision highp float;
attribute vec3 position;attribute vec2 uv;attribute vec4 wispSeed;
#include<instancesDeclaration>
uniform mat4 view;uniform mat4 viewProjection;uniform float uTime;
varying vec2 vUv;varying float vAlpha;varying vec3 vCol;
void main(){
  #include<instancesVertex>
  vec3 base=finalWorld[3].xyz;
  base.y+=mod(uTime*(.42+wispSeed.w*.45)+wispSeed.z*8.,7.5);
  base.x+=sin(uTime*.85+wispSeed.x*18.)*.7;
  base.z+=cos(uTime*.78+wispSeed.y*15.)*.7;
  vec3 right=vec3(view[0][0],view[1][0],view[2][0]);
  vec3 up=vec3(view[0][1],view[1][1],view[2][1]);
  float sz=.12+wispSeed.w*.14;
  vec3 wp=base+(right*position.x+up*position.y)*sz;
  vUv=uv;
  vAlpha=.45+.55*sin(uTime*2.6+wispSeed.z*25.);
  // Real witch-cave zone coloring:
  // Boss Cathedral (29,-30) / Lab (-35,-18) -> amethyst; Refuge (-30,19) -> warm candle;
  // Central flooded lake (-10,7) -> turquoise emerald; Entry (-42,43) -> silver-blue moonlight
  if(length(base.xz-vec2(29.,-30.))<24. || length(base.xz-vec2(-35.,-18.))<15.) vCol=vec3(.84,.48,1.0);
  else if(length(base.xz-vec2(-30.,19.))<11.) vCol=vec3(1.0,.76,.38);
  else if(length(base.xz-vec2(-10.,7.))<24.) vCol=vec3(.30,.96,.84);
  else vCol=vec3(.56,.88,1.0);
  gl_Position=viewProjection*vec4(wp,1.);
}
`;

const WISP_FS = /* glsl */`
precision highp float;
varying vec2 vUv;varying float vAlpha;varying vec3 vCol;
uniform float uIntensity;
void main(){
  vec2 d=vUv*2.-1.;float r2=dot(d,d);if(r2>1.)discard;
  float g=(exp(-r2*9.)+exp(-r2*3.)*.45)*vAlpha*uIntensity;
  gl_FragColor=vec4(vCol*g,clamp(g,0.,1.));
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

const FLAME_FS = /* glsl */`
precision highp float;
varying vec2 vUv;varying float vFlicker;varying vec3 vCol;
uniform float uIntensity;
void main(){
  vec2 d=vUv*2.-1.;float r2=dot(d,d);if(r2>1.)discard;
  float core=exp(-r2*14.);
  float halo=exp(-r2*2.8)*.52;
  vec3 c=mix(vCol,vec3(1.,.96,.85),core)*vFlicker*uIntensity;
  gl_FragColor=vec4(c*(core+halo),clamp(core+halo,0.,1.));
}
`;

// Curated hero landmark placements inside the real witch-cave coordinates
// (All strictly outside walkable routes & boss combat circle — zero navigation impact!)
const CHAPEL_PLACEMENTS = Object.freeze([
  // 1) Half-sunken tilted ancient stone chapel rising out of central mirror lake (-10, 7)
  Object.freeze({ x: -12.5, y: -4.1, z: 4.5, rotY: 2.35, rotX: 0.09, rotZ: -0.07, scale: 1.18 }),
  // 2) Towering Joachim's Sanctuary behind the Resurrection Altar (29, -39.5)
  Object.freeze({ x: 29.0, y: 5.55, z: -49.2, rotY: 0.0, rotX: 0.0, rotZ: 0.0, scale: 1.42 }),
]);

// Ruined cathedral walls framing the outer perimeter of Boss Cathedral (29, -30, r=16.2 > CAVE_BOSS.r=14)
const BOSS_RUIN_ANGLES = Object.freeze([-2.65, -2.15, -0.95, -0.45, 0.25, 0.85, 2.25, 2.75]);

// Bioluminescent mushroom clusters along water banks, refuge cliffs, lab & boss perimeter
const FUNGI_SPOTS = Object.freeze([
  // Turquoise moonlit bioluminescent clusters (entry / central flooded lake / east overlook)
  [-38.5, 36.5, 2.2, false], [-32.0, 26.5, 2.0, false], [-22.5, 16.5, 2.6, false],
  [-15.5, 18.5, 2.4, false], [-6.5, 17.5, 2.5, false], [4.5, 22.0, 2.4, false],
  [12.5, 23.0, 2.2, false], [20.5, 16.5, 2.4, false], [29.5, 12.5, 2.3, false],
  [-24.5, 2.5, 2.6, false], [-18.5, -6.5, 2.5, false], [3.5, -10.5, 2.5, false],
  // Amethyst violet bioluminescent clusters (alchemy laboratory & boss cathedral perimeter)
  [-39.5, -13.5, 2.2, true], [-31.0, -22.5, 2.3, true], [-26.5, -15.0, 2.1, true],
  [14.5, -25.5, 2.5, true], [18.5, -39.0, 2.8, true], [39.5, -39.0, 2.8, true],
  [43.0, -25.0, 2.6, true], [16.5, -21.0, 2.4, true], [36.5, -16.5, 2.5, true],
  [22.5, -42.5, 2.5, true],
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

function tuneSanctuaryMaterial(mat, { masonry = false, fungiTint = null } = {}) {
  if (!mat) return;
  if (mat.usePhysicalLightFalloff !== undefined) mat.usePhysicalLightFalloff = false;
  if (mat.metallic !== undefined) mat.metallic = 0;
  if (mat.roughness !== undefined) mat.roughness = 0.92;
  if (mat.directIntensity !== undefined) mat.directIntensity = 1.25;
  if (masonry) {
    if (mat.albedoColor) mat.albedoColor = new Color3(0.76, 0.85, 0.98);
    if (mat.emissiveColor) mat.emissiveColor = new Color3(0.065, 0.095, 0.16);
  } else if (fungiTint === 'cyan') {
    if (mat.albedoColor) mat.albedoColor = new Color3(0.45, 1.0, 0.94);
    if (mat.emissiveColor) mat.emissiveColor = new Color3(0.16, 0.72, 0.66);
  } else if (fungiTint === 'violet') {
    if (mat.albedoColor) mat.albedoColor = new Color3(0.88, 0.58, 1.0);
    if (mat.emissiveColor) mat.emissiveColor = new Color3(0.48, 0.20, 0.80);
  }
}

export function createV03CaveSanctuary(world, { ios = false, assetsBaseUrl = null } = {}) {
  const scene = world.scene;
  let root = null;
  let skyDome = null;
  let skyMat = null;
  let godRayMat = null;
  let bossPillarMat = null;
  let tetherMat = null;
  let wispMat = null;
  let flameMat = null;
  const ownedAssets = [];
  const ownedClonedMaterials = [];
  const ownedMeshes = [];
  const ownedNodes = [];
  const skyScratch = createFxSkyScratch();
  let active = false;
  let domainHidden = false;
  let disposed = false;
  let visitSerial = 0;
  let landmarksStarted = false;

  function resolveAssetsBase() {
    if (assetsBaseUrl) return assetsBaseUrl;
    if (!globalThis.location?.href) return null;
    const base = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : './';
    return new URL(`${base}assets/`, globalThis.location.href);
  }

  function release() {
    visitSerial++;
    active = false;
    landmarksStarted = false;
    for (const a of ownedAssets) { try { a.dispose(); } catch { /* ignore */ } }
    ownedAssets.length = 0;
    for (const m of ownedClonedMaterials) { try { m.dispose(false, false); } catch { /* ignore */ } }
    ownedClonedMaterials.length = 0;
    for (const m of ownedMeshes) { try { if (!m.isDisposed()) m.dispose(false, false); } catch { /* ignore */ } }
    ownedMeshes.length = 0;
    for (const n of ownedNodes) { try { if (!n.isDisposed()) n.dispose(); } catch { /* ignore */ } }
    ownedNodes.length = 0;
    for (const mat of [skyMat, godRayMat, bossPillarMat, tetherMat, wispMat, flameMat]) {
      try { mat?.dispose(); } catch { /* ignore */ }
    }
    skyDome = null; skyMat = null; godRayMat = null; bossPillarMat = null;
    tetherMat = null; wispMat = null; flameMat = null;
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
    skyMat = new ShaderMaterial('v03-cave-oculus-sky-mat', scene, { vertexSource: FXLAB_SKY_VS, fragmentSource: FXLAB_SKY_FS }, {
      attributes: ['position'],
      uniforms: ['world', 'viewProjection', 'uSkyAlpha', ...FXLAB_SKY_UNIFORMS],
      needAlphaBlending: false,
    });
    skyMat.backFaceCulling = false;
    skyMat.disableDepthWrite = true;
    skyMat.setFloat('uSkyAlpha', 1);
    sampleFxSkyPalette(0.02, skyScratch, { oculusMoon: true });
    applyFxSkyUniforms([skyMat], skyScratch);

    skyDome = MeshBuilder.CreateSphere('v03-cave-oculus-sky', { diameter: 900, segments: 24, sideOrientation: Mesh.BACKSIDE }, scene);
    skyDome.infiniteDistance = true;
    skyDome.alwaysSelectAsActiveMesh = true;
    skyDome.material = skyMat;
    skyDome.isPickable = false;
    skyDome.applyFog = false;
    skyDome.metadata = { caveNoShadow: true, caveBackdrop: true };
    ownedMeshes.push(skyDome);

    // 2) Volumetric Moonlight God Rays streaming down through the open ceiling Oculus
    godRayMat = new ShaderMaterial('v03-cave-godray-mat', scene, { vertexSource: GODRAY_VS, fragmentSource: GODRAY_FS }, {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['world', 'viewProjection', 'cameraPos', 'uTime', 'uIntensity', 'uColor'],
      needAlphaBlending: true,
    });
    godRayMat.alphaMode = Constants.ALPHA_ADD;
    godRayMat.disableDepthWrite = true;
    godRayMat.backFaceCulling = false;
    godRayMat.setColor3('uColor', new Color3(0.58, 0.88, 1.0));

    // Positioned directly beneath the 3 open skylight windows: central lake, entry overlook, east overlook
    [[-10, 9.5, 7, 3.6, 9.0, 26], [-38, 10.5, 39, 2.4, 6.0, 24], [7, 10.5, 25, 2.5, 6.2, 24]].forEach(([x, y, z, dt, db, h], i) => {
      const cone = MeshBuilder.CreateCylinder(`v03-cave-ray-${i}`, { height: h, diameterTop: dt, diameterBottom: db, tessellation: 18, cap: Mesh.NO_CAP }, scene);
      cone.parent = root;
      cone.position.set(x, y, z);
      cone.rotation.z = -0.14;
      cone.material = godRayMat;
      cone.isPickable = false;
      cone.metadata = { caveNoShadow: true };
      ownedMeshes.push(cone);
    });

    // 3) 28m Boss Violet Soul Pillar rising from the Resurrection Altar (29, -39.5) — 1-second entrance WOW landmark!
    bossPillarMat = new ShaderMaterial('v03-cave-boss-pillar-mat', scene, { vertexSource: GODRAY_VS, fragmentSource: GODRAY_FS }, {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['world', 'viewProjection', 'cameraPos', 'uTime', 'uIntensity', 'uColor'],
      needAlphaBlending: true,
    });
    bossPillarMat.alphaMode = Constants.ALPHA_ADD;
    bossPillarMat.disableDepthWrite = true;
    bossPillarMat.backFaceCulling = false;
    bossPillarMat.setColor3('uColor', new Color3(0.84, 0.44, 1.0));
    const ritual = CAVE_STORY_ZONES.resurrection;
    const pillar = MeshBuilder.CreateCylinder('v03-cave-boss-pillar', { height: 28, diameterTop: 2.6, diameterBottom: 5.4, tessellation: 20, cap: Mesh.NO_CAP }, scene);
    pillar.parent = root;
    pillar.position.set(ritual.x, ritual.height + 13.5, ritual.z);
    pillar.material = bossPillarMat;
    pillar.isPickable = false;
    pillar.metadata = { caveNoShadow: true };
    ownedMeshes.push(pillar);

    // 4) Flowing Violet Soul Tether Ribbons from Soul Collector Arms -> Resurrection Altar Apex
    tetherMat = new ShaderMaterial('v03-cave-tether-mat', scene, { vertexSource: GODRAY_VS, fragmentSource: TETHER_FS }, {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['world', 'viewProjection', 'uTime', 'uIntensity', 'uColorA', 'uColorB'],
      needAlphaBlending: true,
    });
    tetherMat.alphaMode = Constants.ALPHA_ADD;
    tetherMat.disableDepthWrite = true;
    tetherMat.backFaceCulling = false;
    tetherMat.setColor3('uColorA', new Color3(0.66, 0.30, 1.0));
    tetherMat.setColor3('uColorB', new Color3(1.0, 0.80, 1.0));
    const apex = new Vector3(ritual.x, ritual.height + 8.6, ritual.z);
    const tetherSources = [
      new Vector3(24.7, ritual.height + 3.6, -39.3),
      new Vector3(33.3, ritual.height + 3.6, -39.3),
      new Vector3(18.5, ritual.height + 4.4, -33.0),
      new Vector3(39.5, ritual.height + 4.4, -33.0),
    ];
    tetherSources.forEach((src, i) => {
      const mid = src.add(apex).scale(0.5);
      mid.y += 3.0 + (i % 2) * 1.1;
      const pts = [];
      for (let s = 0; s <= 10; s++) {
        const k = s / 10, ik = 1 - k;
        pts.push(new Vector3(
          ik * ik * src.x + 2 * ik * k * mid.x + k * k * apex.x,
          ik * ik * src.y + 2 * ik * k * mid.y + k * k * apex.y,
          ik * ik * src.z + 2 * ik * k * mid.z + k * k * apex.z,
        ));
      }
      const tube = MeshBuilder.CreateTube(`v03-cave-tether-${i}`, { path: pts, radius: 0.12, tessellation: 6 }, scene);
      tube.parent = root;
      tube.material = tetherMat;
      tube.isPickable = false;
      tube.metadata = { caveNoShadow: true };
      ownedMeshes.push(tube);
    });

    // 5) 1-draw GPU Zone-Colored Rising Spores / Candle Embers / Soul Wisps
    const wispMesh = new Mesh('v03-cave-wisps', scene);
    wispMesh.parent = root;
    const wvd = new VertexData();
    wvd.positions = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
    wvd.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
    wvd.indices = [0, 1, 2, 0, 2, 3];
    wvd.applyToMesh(wispMesh, false);
    wispMat = new ShaderMaterial('v03-cave-wisp-mat', scene, { vertexSource: WISP_VS, fragmentSource: WISP_FS }, {
      attributes: ['position', 'uv', 'wispSeed'],
      uniforms: ['world', 'view', 'viewProjection', 'uTime', 'uIntensity'],
      needAlphaBlending: true,
    });
    wispMat.alphaMode = Constants.ALPHA_ADD;
    wispMat.disableDepthWrite = true;
    wispMat.backFaceCulling = false;
    wispMesh.material = wispMat;
    wispMesh.isPickable = false;
    wispMesh.alwaysSelectAsActiveMesh = true;
    wispMesh.metadata = { caveNoShadow: true };
    const wispCount = ios ? 96 : 150;
    const wMats = new Float32Array(wispCount * 16);
    const wSeeds = new Float32Array(wispCount * 4);
    let ws = 109;
    const wrnd = () => { ws = (Math.imul(ws, 1664525) + 1013904223) >>> 0; return ws / 4294967296; };
    const wm = new Matrix();
    for (let i = 0; i < wispCount; i++) {
      const x = -48 + wrnd() * 98, z = -44 + wrnd() * 92;
      const baseH = Number.isFinite(world.terrain?.heightAt?.(x, z)) ? world.terrain.heightAt(x, z) : 0;
      const y = Math.max(-2.2, baseH) + 0.3 + wrnd() * 5.0;
      Matrix.TranslationToRef(x, y, z, wm);
      wm.copyToArray(wMats, i * 16);
      wSeeds[i * 4] = wrnd(); wSeeds[i * 4 + 1] = wrnd(); wSeeds[i * 4 + 2] = wrnd(); wSeeds[i * 4 + 3] = wrnd();
    }
    wispMesh.thinInstanceSetBuffer('matrix', wMats, 16, true);
    wispMesh.thinInstanceSetBuffer('wispSeed', wSeeds, 4, true);
    ownedMeshes.push(wispMesh);

    // 6) 1-draw GPU Flickering Lantern Flame Billboards inside every real votive-lantern
    const lanterns = CAVE_PLACEMENTS.filter(p => p.asset?.includes('votive-lantern'));
    if (lanterns.length) {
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
      const fMats = new Float32Array(lanterns.length * 16);
      const fSeeds = new Float32Array(lanterns.length * 4);
      const fm = new Matrix();
      lanterns.forEach((p, i) => {
        const y = (p.elevation ?? world.terrain?.heightAt?.(p.x, p.z) ?? 0) + 0.86 * (p.scale ?? 1);
        const isViolet = Math.hypot(p.x - CAVE_BOSS.x, p.z - CAVE_BOSS.z) < 22 || Math.hypot(p.x + 35, p.z + 18) < 13;
        Matrix.TranslationToRef(p.x, y, p.z, fm);
        fm.copyToArray(fMats, i * 16);
        fSeeds[i * 4] = i * 0.37;
        fSeeds[i * 4 + 1] = i * 0.71;
        fSeeds[i * 4 + 2] = 0.42 * (p.scale ?? 1);
        fSeeds[i * 4 + 3] = isViolet ? 1 : 0;
      });
      flameMesh.thinInstanceSetBuffer('matrix', fMats, 16, true);
      flameMesh.thinInstanceSetBuffer('flameSeed', fSeeds, 4, true);
      ownedMeshes.push(flameMesh);
    }
  }

  // Async non-blocking load of 3 real KTX2 textured landmarks (chapel, wall-03-breached, poison-fungi)
  async function loadRealLandmarks(myVisit) {
    if (landmarksStarted || typeof fetch !== 'function') return;
    const baseUrl = resolveAssetsBase();
    if (!baseUrl) return;
    landmarksStarted = true;
    try {
      await Promise.all([initializeVillageMeshopt(), initializeVillageKtx2()]);
      if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) return;

      const [chapelInfo, wallInfo, fungiInfo] = await Promise.all([
        resolveManifestModelUrl(baseUrl, 'village.json', 'chapel').catch(() => null),
        resolveManifestModelUrl(baseUrl, 'village.json', 'wall-03-breached').catch(() => null),
        resolveManifestModelUrl(baseUrl, 'monster-forest.json', 'forest-04-poison-fungi').catch(() => null),
      ]);
      if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) return;

      // Ensure shipped .mfp.gz bundles containing these 3 models are unpacked into Cache Storage
      const allResources = [
        ...(chapelInfo?.resources ?? []),
        ...(wallInfo?.resources ?? []),
        ...(fungiInfo?.resources ?? []),
      ];
      if (allResources.length && typeof world.prefetchResources === 'function') {
        await world.prefetchResources(allResources).catch(() => null);
        if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) return;
      }

      const instantiateFrom = (asset, name, x, y, z, rotY, scale, { rotX = 0, rotZ = 0, mat = null, hidden = false } = {}) => {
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
          let m;
          if (mat) {
            m = srcMesh.clone(`${name}_${srcMesh.name}`, holder, true);
            if (m) m.material = mat;
          } else {
            m = srcMesh.createInstance(`${name}_${srcMesh.name}`);
            if (m) m.parent = holder;
          }
          if (m) {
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

      // 1) Half-sunken Chapel in central lake + Towering Joachim's Sanctuary behind Boss Altar
      if (chapelInfo?.url) {
        const chapelAsset = await loadOwnedModel(scene, chapelInfo.url);
        if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) { chapelAsset.dispose(); return; }
        ownedAssets.push(chapelAsset);
        for (const m of chapelAsset.meshes) {
          m.isVisible = false; m.isPickable = false;
          tuneSanctuaryMaterial(m.material, { masonry: true });
          if (m.material && !m.material.isFrozen) m.material.freeze();
        }
        CHAPEL_PLACEMENTS.forEach((p, idx) => {
          const h = instantiateFrom(chapelAsset, `v03-cave-chapel-${idx}`, p.x, p.y, p.z, p.rotY, p.scale * chapelInfo.normScale, { rotX: p.rotX, rotZ: p.rotZ, hidden: true });
          hiddenHolders.push(h);
          if (idx === 0) recordSample(h);
        });
      }

      // 2) Ruined Cathedral perimeter walls framing Boss Cathedral (29, -30)
      if (wallInfo?.url) {
        const wallAsset = await loadOwnedModel(scene, wallInfo.url);
        if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) { wallAsset.dispose(); return; }
        ownedAssets.push(wallAsset);
        for (const m of wallAsset.meshes) {
          m.isVisible = false; m.isPickable = false;
          tuneSanctuaryMaterial(m.material, { masonry: true });
          if (m.material && !m.material.isFrozen) m.material.freeze();
        }
        BOSS_RUIN_ANGLES.forEach((ang, idx) => {
          const wx = CAVE_BOSS.x + Math.cos(ang) * 16.4;
          const wz = CAVE_BOSS.z + Math.sin(ang) * 16.4;
          const h = instantiateFrom(wallAsset, `v03-cave-ruin-${idx}`, wx, CAVE_BOSS.height - 0.15, wz, -ang + Math.PI / 2, 1.35 * wallInfo.normScale, { hidden: true });
          hiddenHolders.push(h);
          if (idx === 0) recordSample(h);
        });
      }

      // 3) Bioluminescent Turquoise & Amethyst Fungi Clusters along lake banks & sanctuary margins
      //    Use 2 shared source meshes (cyan + violet) + hardware instances -> 2 draw calls total (was 44)!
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
            cyanMat = m.material.clone('v03-cave-fungi-cyan');
            violetMat = m.material.clone('v03-cave-fungi-violet');
            tuneSanctuaryMaterial(cyanMat, { fungiTint: 'cyan' });
            tuneSanctuaryMaterial(violetMat, { fungiTint: 'violet' });
            if (!cyanMat.isFrozen) cyanMat.freeze();
            if (!violetMat.isFrozen) violetMat.freeze();
            ownedClonedMaterials.push(cyanMat, violetMat);
          }
          const cSrc = m.clone(`v03-cave-fungi-cyan-src_${m.name}`, null, true);
          const vSrc = m.clone(`v03-cave-fungi-violet-src_${m.name}`, null, true);
          if (cSrc) { cSrc.material = cyanMat ?? m.material; cSrc.isVisible = false; cSrc.isPickable = false; cyanSources.push(cSrc); ownedMeshes.push(cSrc); }
          if (vSrc) { vSrc.material = violetMat ?? m.material; vSrc.isVisible = false; vSrc.isPickable = false; violetSources.push(vSrc); ownedMeshes.push(vSrc); }
        }
        const cyanGroup = { meshes: cyanSources }, violetGroup = { meshes: violetSources };
        const spots = (ios || world.touchDevice) ? FUNGI_SPOTS.filter((_, i) => i % 2 === 0) : FUNGI_SPOTS;
        let sampledCyan = false, sampledViolet = false;
        spots.forEach(([fx, fz, sc, isViolet], idx) => {
          const fy = (world.terrain?.heightAt?.(fx, fz) ?? 0) - 0.08;
          const group = isViolet ? violetGroup : cyanGroup;
          const ha = instantiateFrom(group, `v03-cave-fungi-${idx}a`, fx, fy, fz, idx * 1.7, sc * fungiInfo.normScale, { hidden: true });
          const hb = instantiateFrom(group, `v03-cave-fungi-${idx}b`, fx + Math.cos(idx * 2.3) * 0.55, fy, fz + Math.sin(idx * 2.3) * 0.55, idx * 2.9 + 1.1, sc * 0.68 * fungiInfo.normScale, { hidden: true });
          hiddenHolders.push(ha, hb);
          if (!isViolet && !sampledCyan) { sampledCyan = true; recordSample(ha); }
          if (isViolet && !sampledViolet) { sampledViolet = true; recordSample(ha); }
        });
      }

      // Warm landmark PBR instance shaders incrementally while hidden so revealing cave landmarks
      // never blocks drawSubmissionMs with a 94 ms synchronous compile hitch (S23 12-12 log).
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

      syncEnabled();
    } catch (error) {
      landmarksStarted = false;
      if (!disposed) console.warn('[MoonForest 0.3] cave sanctuary landmarks skipped', error);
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
      console.warn('[MoonForest 0.3] cave sanctuary setup skipped', error);
      release();
    }
  }

  function update(seconds) {
    if (!active || domainHidden || disposed || !scene || scene.isDisposed) return;
    const camPos = world.camera?.globalPosition ?? world.camera?.position;
    if (!staticUniformsBound) {
      staticUniformsBound = true;
      godRayMat?.setFloat('uIntensity', 0.24);
      bossPillarMat?.setFloat('uIntensity', 0.34);
      tetherMat?.setFloat('uIntensity', 0.72);
      wispMat?.setFloat('uIntensity', 0.85);
      flameMat?.setFloat('uIntensity', 1.0);
    }
    if (skyMat) skyMat.setFloat('skyTime', seconds);
    if (godRayMat && camPos) {
      godRayMat.setVector3('cameraPos', camPos);
      godRayMat.setFloat('uTime', seconds);
    }
    if (bossPillarMat && camPos) {
      bossPillarMat.setVector3('cameraPos', camPos);
      bossPillarMat.setFloat('uTime', seconds);
    }
    if (tetherMat) tetherMat.setFloat('uTime', seconds);
    if (wispMat) wispMat.setFloat('uTime', seconds);
    if (flameMat) flameMat.setFloat('uTime', seconds);
  }

  function setDomainHidden(hidden) {
    domainHidden = hidden === true;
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
    setDomainHidden,
    dispose,
    inspect() {
      return {
        active,
        domainHidden,
        landmarksLoaded: ownedAssets.length,
        meshes: ownedMeshes.length,
      };
    },
  };
}
