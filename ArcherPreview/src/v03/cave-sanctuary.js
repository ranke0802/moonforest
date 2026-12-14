// MoonForest 0.3 — Witch Cave Redesign: "Sunken Moonlit Cathedral" (수몰된 월광 대성당)
// 0.3-only module: zero impact on 0.2, zero changes to collision/navigation/quests.
// Provides:
//   - Shared FX Lab 0-texture procedural sky GLSL + palette (reused by 2P Domain Expansion)
//     with `#ifdef MOBILE_DOMAIN` fast path for 60 FPS mobile fragment budget
//   - Starry Milky Way & full moon dome seen through the open ceiling Oculus
//   - 3 Volumetric Moonlight God Rays, 28m Boss Violet Soul Pillar, Soul Collector Tethers
//   - 1-draw GPU zone-colored rising Spores/Candle Embers/Soul Wisps + Lantern Flame Glows
//   - 1-draw low-lying Mirror Lake Mist + 1-draw Sacred Boss Cathedral Floor Rune Seal
//   - 100% tone-unified KTX2 cave/dark-forest landmarks (applyVillageToon + caveAtmosphere + caveFog):
//     * Colossal stone cathedral arches (Apse, Twin Wings, Cliff Overlook, Submerged Lake Arch)
//     * 8 towering Cathedral Great Columns ringing the outer Boss Sanctuary + 2 sunken lake spires
//     * 6 hanging Oculus Stalactite Canopies framing the open starry skylights
//     * 4 petrified dead trees gripping high rock shoulders along the sunlit/moonlit rim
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
import { CAVE_BOSS, CAVE_PLACEMENTS, CAVE_STORY_ZONES } from '../witch-cave-layout.js';
import { initializeVillageMeshopt } from '../village-meshopt.js';
import { initializeVillageKtx2 } from '../village-ktx2.js';
import { applyVillageToon } from '../village-toon.js';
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
// 2. Cave Sanctuary Volumetric, Mist, Floor Rune & Particle Shaders (0 textures)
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

// 1-draw horizontal drifting mist sheets hovering softly above the central mirror lake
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
  float driftX=sin(uTime*.14+mistSeed.x*6.283)*1.6;
  float driftZ=cos(uTime*.11+mistSeed.y*6.283)*1.4;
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
  vec2 p=vUv*2.-1.;float r2=dot(p,p);if(r2>1.)discard;
  float radial=pow(1.-r2,1.85);
  float n=vnoise(vUv*3.1+vec2(uTime*.055+vSeed.x*5.,-uTime*.04+vSeed.y*5.));
  float wisps=.52+.48*smoothstep(.22,.82,n);
  float a=radial*wisps*vSeed.w*uIntensity;
  vec3 col=mix(vec3(.24,.56,.78),vec3(.56,.86,.94),n);
  gl_FragColor=vec4(col*a,a);
}
`;

// 1-draw sacred arcane floor seal etched across the Boss Cathedral stone floor
const ALTAR_SEAL_VS = /* glsl */`
precision highp float;
attribute vec3 position;attribute vec2 uv;
uniform mat4 world;uniform mat4 viewProjection;
varying vec2 vUv;
void main(){vUv=uv;gl_Position=viewProjection*(world*vec4(position,1.));}
`;

const ALTAR_SEAL_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform float uTime;uniform float uIntensity;
void main(){
  vec2 p=vUv*2.-1.;float r=length(p);if(r>1.)discard;
  float ang=atan(p.y,p.x);
  float outer=exp(-pow((r-.88)*32.,2.));
  float mid=exp(-pow((r-.64)*34.,2.));
  float inner=exp(-pow((r-.34)*30.,2.));
  float petal=exp(-pow((r-(.49+.14*cos(ang*8.+uTime*.18)))*26.,2.));
  float rays=pow(max(0.,cos(ang*8.-uTime*.12)),12.)*smoothstep(.32,.40,r)*smoothstep(.88,.68,r);
  float notches=step(.55,sin(ang*24.+uTime*.22))*exp(-pow((r-.76)*24.,2.))*.65;
  float breath=.78+.22*sin(uTime*1.35-r*4.5);
  float glow=(outer*.95+mid*.80+inner*.72+petal*.62+rays*.45+notches)*breath;
  float halo=smoothstep(1.,.12,r)*.16*breath;
  float a=(glow+halo)*uIntensity;
  if(a<.005)discard;
  vec3 col=mix(vec3(.48,.28,.92),vec3(.88,.82,1.0),clamp(glow*.85,0.,1.));
  gl_FragColor=vec4(col*a,clamp(a,0.,1.));
}
`;

// ---------------------------------------------------------------------------
// 3. Tone-Unified Architectural & Ecological Placements (verified vs real terrain)
//    All coordinates strictly outside walkable routes & CAVE_BOSS combat circle!
// ---------------------------------------------------------------------------

// Monumental stone cathedral arches (cave-04-natural-arch, 9m wide x 4.6m tall)
const ARCH_PLACEMENTS = Object.freeze([
  // 1) Half-submerged cathedral arch rising out of the central mirror lake (-10, 7) beneath the main moonlight beam
  Object.freeze({ x: -14.2, y: -3.85, z: 4.5, rotY: 0.65, rotX: 0.03, rotZ: -0.04, scale: 1.95 }),
  // 2) Grand Sanctuary Apse Arch framing the Resurrection Altar & 28m Violet Soul Pillar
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
]);

// 8 towering Cathedral Great Columns ringing the Boss Sanctuary perimeter (r=15.8 > CAVE_BOSS.r=14)
// avoiding west/east approach roads, plus 2 sunken lake ruin spires in the central cavern.
const BOSS_COLUMN_ANGLES = Object.freeze([-2.62, -2.10, -1.04, -0.52, 0.16, 1.28, 1.88, 2.46]);
const LAKE_SPIRE_PLACEMENTS = Object.freeze([
  Object.freeze({ x: -4.5, y: -4.2, z: 13.8, rotY: 1.1, scale: 1.05 }),
  Object.freeze({ x: -19.5, y: -4.0, z: -2.5, rotY: 2.6, scale: 0.95 }),
]);

// 6 hanging Oculus Stalactite Canopies framing the open ceiling skylights against the Milky Way
const OCULUS_CANOPY_PLACEMENTS = Object.freeze([
  // Around Boss Cathedral Oculus (29, -30)
  Object.freeze({ x: 17.5, y: 15.4, z: -36.5, rotY: 0.7, scale: 1.65 }),
  Object.freeze({ x: 40.5, y: 15.2, z: -36.5, rotY: -0.8, scale: 1.65 }),
  Object.freeze({ x: 29.0, y: 16.0, z: -42.8, rotY: 0.0, scale: 1.75 }),
  // Around Central Mirror Lake Oculus (-10, 7)
  Object.freeze({ x: -24.5, y: 14.8, z: 15.5, rotY: 2.1, scale: 1.70 }),
  Object.freeze({ x: 6.5, y: 14.8, z: 15.0, rotY: -1.4, scale: 1.65 }),
  Object.freeze({ x: -12.0, y: 15.2, z: -6.5, rotY: 0.4, scale: 1.75 }),
]);

// 4 ancient petrified dead trees gripping high rock shoulders around the moonlit oculus rim
const DEAD_TREE_PLACEMENTS = Object.freeze([
  Object.freeze({ x: -23.0, z: 27.5, rotY: 0.85, rotX: 0.06, rotZ: -0.10, scale: 1.28 }),
  Object.freeze({ x: 17.5, z: 16.5, rotY: -1.35, rotX: 0.05, rotZ: 0.08, scale: 1.32 }),
  Object.freeze({ x: -38.0, z: 29.0, rotY: 2.25, rotX: -0.05, rotZ: 0.09, scale: 1.18 }),
  Object.freeze({ x: 20.5, z: -45.5, rotY: -0.45, rotX: 0.08, rotZ: 0.05, scale: 1.35 }),
]);

// Slope-verified flat-edge bioluminescent mushroom clusters (strictly clear of cutscenes & walkways)
const FUNGI_SPOTS = Object.freeze([
  // Moonlit turquoise clusters along entry, refuge & lake banks
  [-46.0, 41.0, 1.85, false], [-35.0, 24.0, 1.75, false], [-24.0, 17.0, 2.05, false],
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

export function createV03CaveSanctuary(world, { ios = false, assetsBaseUrl = null } = {}) {
  const scene = world.scene;
  const mobile = ios || !!world.touchDevice;
  let root = null;
  let skyDome = null;
  let skyMat = null;
  let godRayMat = null;
  let bossPillarMat = null;
  let tetherMat = null;
  let wispMat = null;
  let flameMat = null;
  let lakeMistMat = null;
  let altarSealMat = null;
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
    for (const mat of [skyMat, godRayMat, bossPillarMat, tetherMat, wispMat, flameMat, lakeMistMat, altarSealMat]) {
      try { mat?.dispose(); } catch { /* ignore */ }
    }
    skyDome = null; skyMat = null; godRayMat = null; bossPillarMat = null;
    tetherMat = null; wispMat = null; flameMat = null; lakeMistMat = null; altarSealMat = null;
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

    // 2) Volumetric Moonlight God Rays streaming down through the open ceiling Oculus
    godRayMat = new ShaderMaterial('v03-cave-godray-mat', scene, { vertexSource: GODRAY_VS, fragmentSource: GODRAY_FS }, {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['world', 'viewProjection', 'cameraPos', 'uTime', 'uIntensity', 'uColor'],
      needAlphaBlending: true,
    });
    godRayMat.alphaMode = Constants.ALPHA_ADD;
    godRayMat.disableDepthWrite = true;
    godRayMat.backFaceCulling = false;
    godRayMat.setColor3('uColor', new Color3(0.56, 0.86, 1.0));

    [[-10, 9.5, 7, 3.8, 9.5, 26], [-38, 10.5, 39, 2.5, 6.2, 24], [7, 10.5, 25, 2.6, 6.4, 24]].forEach(([x, y, z, dt, db, h], i) => {
      const cone = MeshBuilder.CreateCylinder(`v03-cave-ray-${i}`, { height: h, diameterTop: dt, diameterBottom: db, tessellation: 18, cap: Mesh.NO_CAP }, scene);
      cone.parent = root;
      cone.position.set(x, y, z);
      cone.rotation.z = -0.14;
      cone.material = godRayMat;
      cone.isPickable = false;
      cone.metadata = { caveNoShadow: true };
      ownedMeshes.push(cone);
    });

    // 3) 28m Boss Violet Soul Pillar rising from the Resurrection Altar (29, -39.5)
    bossPillarMat = new ShaderMaterial('v03-cave-boss-pillar-mat', scene, { vertexSource: GODRAY_VS, fragmentSource: GODRAY_FS }, {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['world', 'viewProjection', 'cameraPos', 'uTime', 'uIntensity', 'uColor'],
      needAlphaBlending: true,
    });
    bossPillarMat.alphaMode = Constants.ALPHA_ADD;
    bossPillarMat.disableDepthWrite = true;
    bossPillarMat.backFaceCulling = false;
    bossPillarMat.setColor3('uColor', new Color3(0.82, 0.44, 1.0));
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

    // 7) 1-draw Low-Lying Drifting Silver-Turquoise Mist over the central mirror lake & waterfalls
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
    const mistSpots = [
      [-10, -2.55, 7, 13.5, 0.85], [-18, -2.48, 3, 10.0, 0.78], [-3, -2.50, 12, 11.0, 0.80],
      [-14, -2.42, 14, 9.5, 0.72], [-4, -2.45, -1, 10.5, 0.75], [-21, -2.35, -1, 8.5, 0.92],
      [2, -0.55, -16, 11.5, 0.70], [12, -0.55, -18, 9.5, 0.65], [-10, -2.50, 44, 11.0, 0.68],
      [28, -3.75, 36, 9.0, 0.85],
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

    // 8) 1-draw Sacred Arcane Floor Seal etched onto the Boss Cathedral stone floor
    altarSealMat = new ShaderMaterial('v03-cave-altar-seal-mat', scene, { vertexSource: ALTAR_SEAL_VS, fragmentSource: ALTAR_SEAL_FS }, {
      attributes: ['position', 'uv'],
      uniforms: ['world', 'viewProjection', 'uTime', 'uIntensity'],
      needAlphaBlending: true,
    });
    altarSealMat.alphaMode = Constants.ALPHA_ADD;
    altarSealMat.disableDepthWrite = true;
    altarSealMat.backFaceCulling = false;
    const seal = MeshBuilder.CreateGround('v03-cave-altar-seal', { width: 15.6, height: 15.6, subdivisions: 1 }, scene);
    seal.parent = root;
    seal.position.set(CAVE_BOSS.x, CAVE_BOSS.height + 0.014, CAVE_BOSS.z - 2.2);
    seal.material = altarSealMat;
    seal.isPickable = false;
    seal.metadata = { caveNoShadow: true };
    seal.freezeWorldMatrix();
    ownedMeshes.push(seal);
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

      const [archInfo, colInfo, canopyInfo, treeInfo, fungiInfo] = await Promise.all([
        resolveManifestModelUrl(baseUrl, 'witch-cave.json', 'cave-04-natural-arch').catch(() => null),
        resolveManifestModelUrl(baseUrl, 'witch-cave.json', 'cave-03-great-column').catch(() => null),
        resolveManifestModelUrl(baseUrl, 'witch-cave.json', 'cave-06-stalactite-canopy').catch(() => null),
        resolveManifestModelUrl(baseUrl, 'monster-forest.json', 'forest-02-dead-tree').catch(() => null),
        resolveManifestModelUrl(baseUrl, 'monster-forest.json', 'forest-04-poison-fungi').catch(() => null),
      ]);
      if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) return;

      const allResources = [
        ...(archInfo?.resources ?? []),
        ...(colInfo?.resources ?? []),
        ...(canopyInfo?.resources ?? []),
        ...(treeInfo?.resources ?? []),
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
      if (archInfo?.url) {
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
      if (colInfo?.url) {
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

      // 3) 6 Hanging Oculus Stalactite Canopies framing the open starry sky windows
      if (canopyInfo?.url) {
        const canopyAsset = await loadOwnedModel(scene, canopyInfo.url);
        if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) { canopyAsset.dispose(); return; }
        ownedAssets.push(canopyAsset);
        for (const m of canopyAsset.meshes) { m.isVisible = false; m.isPickable = false; }
        unifySanctuaryMaterials(world, canopyAsset.meshes, { caveRockTone: true });
        OCULUS_CANOPY_PLACEMENTS.forEach((p, idx) => {
          const h = instantiateFrom(canopyAsset, `v03-cave-canopy-${idx}`, p.x, p.y, p.z, p.rotY, p.scale * canopyInfo.normScale, { hidden: true });
          hiddenHolders.push(h);
          if (idx === 0) recordSample(h);
        });
      }

      // 4) 4 Ancient Petrified Dead Trees gripping the high rock shoulders around the oculus rim
      if (treeInfo?.url) {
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
            cyanMat = m.material.clone('v03-cave-fungi-cyan');
            violetMat = m.material.clone('v03-cave-fungi-violet');
            ownedClonedMaterials.push(cyanMat, violetMat);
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
      godRayMat?.setFloat('uIntensity', 0.25);
      bossPillarMat?.setFloat('uIntensity', 0.36);
      tetherMat?.setFloat('uIntensity', 0.74);
      wispMat?.setFloat('uIntensity', 0.85);
      flameMat?.setFloat('uIntensity', 1.0);
      lakeMistMat?.setFloat('uIntensity', 0.16);
      altarSealMat?.setFloat('uIntensity', 0.44);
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
    if (lakeMistMat) lakeMistMat.setFloat('uTime', seconds);
    if (altarSealMat) altarSealMat.setFloat('uTime', seconds);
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
