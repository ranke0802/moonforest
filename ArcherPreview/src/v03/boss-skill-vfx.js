// MoonForest 0.4 — Unified Boss, Monster & Swordsmanship Style A (Calligraphic Ink) Skill VFX Engine
// Promoted from the approved Style A design into a zero-thermal, pre-compiled 0.3 runtime module.
// Strictly isolated from 0.2 (created only inside 0.3 boot behind the map loading cover).
//
// Performance & Red-Team Guardrails (S23 / iPhone 14 Pro):
//   - Shares the single scene-scoped 256x256 calligraphic brush atlas (`vfx-atlas.js`)
//   - One procedural 512x128 arcane rune strip RawTexture (256 KB VRAM, created once per scene)
//   - 6 unique shader programs pre-compiled once behind loading cover (`prepareModelShaders`), 0 mid-combat compiles
//   - All meshes prefixed `v03-bs-` (whitelisted inside Elena 2P Mirror of Sorrow domain)
//   - All unused slots disabled (`activeDC: 0` at idle); particles (96 quads) & ribbons (4 strips) are 1 DC each
//   - Zero per-frame heap allocations in `update(dt)`; terrain floor height cached per particle at spawn
//   - Full `CAVE_FOG_GLSL` integration so corridor fog hides unseen spells with 1 shader variant across all maps
import {
  BoundingInfo, Color3, Constants, Mesh, ShaderMaterial,
  Quaternion, Vector3, VertexBuffer, VertexData,
} from '@babylonjs/core';
import { prepareModelShaders } from '../boss-shader-warmup.js';
import { CAVE_FOG_GLSL } from '../cave-fog-cover.js';
import { bindCaveFogMaterial } from '../cave-fog-binding.js';
import { VFX_GLSL_HUE_RAMP, VFX_PALETTE } from './vfx-palette.js';
import { acquireVfxAtlas, releaseVfxAtlas } from './vfx-atlas.js';
import { CIRCLE_GLSL, acquireRuneStrip, releaseRuneStrip } from './vfx-runes.js';
import { earthLight } from './earth-light.js';

const TAU = Math.PI * 2;
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

// Right-sized production pools (0 DC when idle)
const ARC_CAP = 6;
const BEAM_CAP = 4;
const SEAL_CAP = 13; // six circles of the sword rite beside her own three and those of the rays that go on
const COL_CAP = 7; // 0..5 open cylinders, 6 vertical rift card
const PART_CAP = 176;
const RIB_SLOTS = 9;
const RIB_SEG = 34;

const LARGE_MIN = new Vector3(-1e4, -1e4, -1e4);
const LARGE_MAX = new Vector3(1e4, 1e4, 1e4);

// Where the upright circle of a cast stands and the ray leaves it, in metres before her and over the floor: clear of all of her.
// The witch's forelegs reach 3.8 m before her and the fingers of her great hand 4.55 m (measured through every frame of the cast,
// 2026-12-28, user: "마법진이 몸을 관통함", "레이저 빔을 쏘는데 마법진이 안생김"): at 2.55 m the circle stood in her legs, and at 1.45 m
// the ray's own was hidden in her body.
export const CAST_CIRCLE = Object.freeze({
  saint: Object.freeze({ ahead: 1.05, up: 1.25, radius: 0.85 }),
  witch: Object.freeze({ ahead: 4.75, up: 2.2, radius: 1.7 }),
});

// Unified Style A 3-stop boss & monster color themes
export const BOSS_SKILL_THEMES = Object.freeze({
  alphaWolf: Object.freeze({
    deep: VFX_PALETTE.bossAlphaWolfDeep,
    mid: VFX_PALETTE.bossAlphaWolfMid,
    core: VFX_PALETTE.coreWarm,
  }),
  guardianBear: Object.freeze({
    deep: VFX_PALETTE.bossBearDeep,
    mid: VFX_PALETTE.bossBearMid,
    core: VFX_PALETTE.coreWarm,
  }),
  elenaSaint: Object.freeze({
    deep: VFX_PALETTE.bossElenaDeep,
    mid: VFX_PALETTE.bossElenaMid,
    accent: VFX_PALETTE.bossElenaGold,
    core: Object.freeze([1.0, 0.96, 1.0]),
  }),
  elenaWitch: Object.freeze({
    deep: Object.freeze([0.07, 0.03, 0.14]),
    mid: Object.freeze([0.56, 0.20, 0.72]),
    crimson: Object.freeze([0.84, 0.18, 0.42]),
    core: VFX_PALETTE.coreCool,
  }),
  hobgoblin: Object.freeze({
    deep: VFX_PALETTE.bossHobgoblinDeep,
    mid: VFX_PALETTE.bossHobgoblinMid,
    core: VFX_PALETTE.coreWarm,
  }),
  ghoul: Object.freeze({
    deep: VFX_PALETTE.bossGhoulDeep,
    mid: VFX_PALETTE.bossGhoulMid,
    core: Object.freeze([0.90, 1.00, 0.92]),
  }),
  goblin: Object.freeze({
    deep: VFX_PALETTE.foeDeep,
    mid: VFX_PALETTE.foeWarnMid,
    core: VFX_PALETTE.coreWarm,
  }),
  shaman: Object.freeze({
    deep: Object.freeze([0.09, 0.18, 0.10]),
    mid: Object.freeze([0.40, 0.78, 0.28]),
    accent: Object.freeze([0.52, 0.26, 0.68]),
    core: Object.freeze([0.90, 1.00, 0.76]),
  }),
  steelParry: Object.freeze({
    deep: VFX_PALETTE.parryDeep,
    mid: VFX_PALETTE.parryMid,
    core: VFX_PALETTE.coreWarm,
  }),
  steelGuard: Object.freeze({
    deep: VFX_PALETTE.guardDeep,
    mid: VFX_PALETTE.guardMid,
    core: VFX_PALETTE.coreCool,
  }),
  playerGold: Object.freeze({
    deep: VFX_PALETTE.rewardGoldDeep,
    mid: VFX_PALETTE.rewardGoldMid,
    core: VFX_PALETTE.coreWarm,
  }),
});

// The saint's rites burn in blood, not in the violet of her rays.
const RITE_BLOOD = Object.freeze({ deep: Object.freeze([0.22, 0.02, 0.05]), mid: Object.freeze([0.90, 0.16, 0.14]), accent: Object.freeze([0.98, 0.62, 0.30]), core: Object.freeze([1.0, 0.94, 0.82]) });

// What a broken posture sheds: plate, bone, the earth under its feet.
const SHARD_STEEL = Object.freeze([0.44, 0.43, 0.47]), SHARD_BONE = Object.freeze([0.72, 0.66, 0.56]), SHARD_DUST = Object.freeze([0.50, 0.42, 0.30]);

// ============================================================================================
// 1. INK ARC SLASH — Sculpted 3D Curved Calligraphic Ribbon
// ============================================================================================
const ARC_VS = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 worldViewProjection;
uniform float uProgress;
uniform float uRadius;
uniform float uWidth;
uniform float uSweep;
uniform float uTwist;
varying vec2 vUv;
varying vec3 vWorldPos;
void main() {
  float snap = 1.0 - pow(1.0 - min(1.0, uProgress * 4.5), 3.0);
  float ang = (uv.x - 0.5) * uSweep * (0.28 + 0.72 * snap);
  float headTaper = smoothstep(0.0, 0.12, uv.x) * (1.0 - 0.85 * pow(uv.x, 2.2));
  float halfW = uWidth * (0.35 + 0.65 * headTaper) * (1.0 - 0.42 * smoothstep(0.55, 1.0, uProgress));
  float r = uRadius * (0.76 + 0.28 * snap) + (uv.y - 0.5) * halfW;
  float tiltY = (uv.y - 0.5) * halfW * uTwist;
  vec3 p = vec3(sin(ang) * r, tiltY, cos(ang) * r);
  vUv = uv;
  vWorldPos = (world * vec4(p, 1.0)).xyz;
  gl_Position = worldViewProjection * vec4(p, 1.0);
}`;

const ARC_FS = `
precision highp float;
uniform sampler2D uAtlas;
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uCore;
uniform float uProgress;
uniform float uIntensity;
uniform float uArcLen;
varying vec2 vUv;
varying vec3 vWorldPos;
${CAVE_FOG_GLSL}
${VFX_GLSL_HUE_RAMP}
void main() {
  if (caveFogHidesInk(vWorldPos)) discard;
  float across = vUv.y;
  float along = vUv.x;
  vec2 bUv = vec2(along * max(1.0, uArcLen * 0.45) - uProgress * 0.55, across);
  vec4 at = texture2D(uAtlas, bUv);
  float grain = at.r;
  float noise = at.g;

  float bladeEdge = smoothstep(0.68, 0.90, across) * (1.0 - smoothstep(0.92, 1.0, across));
  float bodyBand = smoothstep(0.05, 0.36, across) * (1.0 - smoothstep(0.90, 1.0, across));
  float bristle = smoothstep(0.18 + uProgress * 0.58, 0.82, grain * 0.72 + noise * 0.38);

  float cutIn = smoothstep(0.0, 0.10, uProgress);
  float tailMask = smoothstep(uProgress * 1.15 - 0.25, uProgress * 1.15 + 0.08, 1.0 - along);
  float shape = (bodyBand * bristle * 0.88 + bladeEdge * (0.65 + 0.35 * grain)) * cutIn * (0.18 + 0.82 * tailMask);
  float fade = 1.0 - smoothstep(0.42, 1.0, uProgress);
  float alpha = clamp(shape * fade * 1.35, 0.0, 1.0);
  if (alpha < 0.015) discard;

  float heat = clamp(bladeEdge * 0.92 + grain * 0.35 * (1.0 - uProgress * 0.5), 0.0, 1.0);
  vec3 col = vfxHueRamp(heat, uDeep, uMid, uCore);
  float sumiRim = smoothstep(0.04, 0.22, across) * (1.0 - smoothstep(0.22, 0.42, across)) * (1.0 - bladeEdge);
  col = mix(col, uDeep * 0.42, sumiRim * 0.55);
  gl_FragColor = vec4(col * uIntensity, alpha * 0.94);
}`;

function buildArcRibbonGeo(segs = 28) {
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    positions.push(0, 0, 0, 0, 0, 0);
    uvs.push(u, 0, u, 1);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const vd = new VertexData();
  vd.positions = positions; vd.uvs = uvs; vd.indices = indices;
  return vd;
}

// Her circle, for whatever is drawn with it. gPx is set by the caller (vfx-runes.js).
const MAGIC_CIRCLE_GLSL = `${CIRCLE_GLSL}vec3 evalMagicCircle(vec2 p, float r, float t, float prog, float sides) {
  float snap = 1.0 - pow(1.0 - min(1.0, prog * 5.0), 3.0);
  float sr = r / max(0.25, 0.35 + 0.65 * snap);
  if (sr > 1.0) return vec3(0.0);
  vec2 sp = p / max(0.25, 0.35 + 0.65 * snap);
  float ang = atan(sp.y, sp.x);
  float normAng = fract(ang / 6.2831853);

  vec4 br = texture2D(uAtlas, vec2(fract(normAng * 4.0 + t * 0.12), clamp(sr, 0.0, 1.0)));
  float brushTooth = 0.72 + 0.36 * br.r;

  float borderOuter = crispRing(sr, 0.945, 0.015) * brushTooth;
  float borderOuter2 = crispRing(sr, 0.910, 0.008);
  float borderMidOut = crispRing(sr, 0.735, 0.011) * brushTooth;
  float borderMidIn = crispRing(sr, 0.680, 0.009);
  float borderInner = crispRing(sr, 0.460, 0.010) * brushTooth;
  float borderCore = crispRing(sr, 0.195, 0.009);
  float rings = max(max(borderOuter, borderOuter2 * 0.75), max(max(borderMidOut, borderMidIn * 0.7), max(borderInner, borderCore * 0.85)));

  // Runes too small to read melt into a soft written band.
  float fine = 1.0 - smoothstep(0.009, 0.028, gPx);
  float outerRune = 0.0;
  if (sr >= 0.745 && sr <= 0.900) {
    float rv = (sr - 0.745) / (0.900 - 0.745);
    float ru = fract(normAng + t * 0.065);
    vec4 rTex = texture2D(uRunes, vec2(ru, rv * 0.48 + 0.01));
    outerRune = rTex.r * mix(0.42, 1.15, fine) + rTex.g * mix(0.62, 0.38, fine);
  }

  float innerRune = 0.0;
  if (sr >= 0.485 && sr <= 0.645) {
    float rv = (sr - 0.485) / (0.645 - 0.485);
    float ru = fract(normAng - t * 0.105);
    vec4 rTex = texture2D(uRunes, vec2(ru, 0.51 + rv * 0.48));
    innerRune = rTex.r * mix(0.40, 1.10, fine) + rTex.g * mix(0.58, 0.35, fine);
  }

  float rotA = t * 0.42;
  float rotB = -t * 0.54 + 3.14159265 / sides;
  float polyA = inkLine(sdRegularPolyOutline(sp, 0.725, sides, rotA), 0.004, 0.014) * step(sr, 0.74);
  float polyB = inkLine(sdRegularPolyOutline(sp, 0.725, sides, rotB), 0.004, 0.014) * step(sr, 0.74);
  float polyC = inkLine(sdRegularPolyOutline(sp, 0.455, sides, t * 0.85), 0.003, 0.012) * step(sr, 0.465);

  float nodesA = polyVertices(sp, 0.725, sides, rotA, 0.038);
  float nodesB = polyVertices(sp, 0.725, sides, rotB, 0.032);
  float nodesCore = polyVertices(sp, 0.195, sides, -t * 0.9, 0.022);

  float crescent = (1.0 - smoothstep(0.06, 0.115, length(sp))) * smoothstep(0.055, 0.105, length(sp - vec2(0.042 * cos(t), 0.042 * sin(t))));
  float starCross = max(
    (1.0 - smoothstep(0.003, 0.011, abs(sp.x))) * (1.0 - smoothstep(0.02, 0.17, abs(sp.y))),
    (1.0 - smoothstep(0.003, 0.011, abs(sp.y))) * (1.0 - smoothstep(0.02, 0.17, abs(sp.x)))
  );

  float wash = (1.0 - smoothstep(0.15, 0.95, sr)) * (0.11 + 0.05 * br.g);
  float geoLine = max(max(rings, max(polyA, polyB)), max(polyC * 0.85, max(crescent * 0.9, starCross)));
  float runeGlow = max(outerRune, innerRune);
  float nodes = max(nodesA, max(nodesB * 0.88, nodesCore * 0.85));
  float bright = clamp(max(max(geoLine, runeGlow), nodes), 0.0, 1.0);
  float accentMix = clamp(innerRune * 0.85 + polyB * 0.8 + nodesA * 0.9 + crescent * 0.7, 0.0, 1.0);
  float alpha = clamp(bright * 0.95 + wash, 0.0, 1.0);
  return vec3(bright, accentMix, alpha);
}
`;

// ============================================================================================
// 2. A RAY OF HER LIGHT, AND A SHAFT OF IT OUT OF THE FLOOR (1 DC). What comes out of a circle is light, never another circle, and never
// ink, flames or drawn bursts (user 2026-12-28: "바닥과 시전 마법진이면 충분하다는거임. 나머지는 그 결과로 발생하는 이펙트가 나와야지").
// uv.y = layer * 2 + v:
//  0 the light round it · 1 three threads wound about the ray, the halves behind · 2 the body, white at its heart and soft at its edge ·
//  3 the threads' halves before it · 4 strokes of light that race along it · 5 the light where it leaves and where it strikes.
// uRay 1: the ray; 0: the shaft (the pillar of atonement), that stands up fast, thins toward its top and goes from the floor upward.
// ============================================================================================
const BEAM_VS = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
uniform float uProgress;
uniform float uRadius;
uniform float uLength;
uniform float uTime;
uniform float uRay;
uniform vec3 uEye;
varying vec2 vUv;
varying float vLayer;
varying float vFace;
varying float vSide;
varying float vAlong;
varying vec3 vWorldPos;
float roll(float n) { return fract(sin(n * 12.9898 + 4.1) * 43758.5453); }
void main() {
  float layer = floor(uv.y * 0.5 + 0.001);
  float v = uv.y - layer * 2.0;
  float head = 1.0 - pow(1.0 - min(1.0, uProgress * mix(4.5, 9.0, uRay)), 2.0), spent = smoothstep(0.50, 1.0, uProgress), thin = 1.0 - mix(0.88, 0.75, uRay) * spent;
  vec3 origin = world[3].xyz, along = normalize(world[2].xyz), right = normalize(world[0].xyz), up = normalize(world[1].xyz);
  float z = position.z, metres = z * uLength;
  vec3 at = origin + along * z * head * uLength;
  vec3 eye = normalize(uEye - at), aside = normalize(cross(along, eye) + vec3(1e-5));
  vec3 p = at;
  vFace = 1.0; vSide = 1.0;
  if (layer < 0.5) {
    p += aside * position.x * uRadius * mix(2.6 * (1.0 + 0.5 * exp(-metres * 1.6)), 3.1, uRay) * (0.4 + 0.6 * thin);
    vFace = position.x;
  } else if (layer < 1.5 || (layer > 2.5 && layer < 3.5)) {
    // position.x: across the thread, position.y: which of the three.
    float n = position.y, turn = n * 2.0943951 + metres * (0.9 + 0.14 * n) - uTime * 8.0;
    float wide = 1.10 + 0.14 * n + 0.8 * exp(-metres * 1.3) + 0.16 * sin(metres * 2.3 + n * 2.0 - uTime * 9.0) + 0.07 * sin(metres * 6.1 - uTime * 21.0 + n);
    vec3 out3 = right * cos(turn) + up * sin(turn);
    p += (out3 * uRadius * wide * (0.45 + 0.55 * thin) + along * position.x * uRadius * 0.17) * uRay;
    vFace = position.x;
    vSide = dot(out3, eye);
  } else if (layer < 2.5) {
    float beat = 1.0 + 0.05 * sin(metres * 2.6 - uTime * 24.0) + 0.03 * sin(metres * 5.7 - uTime * 41.0);
    float r = uRadius * mix(0.92 * (1.0 + 0.55 * exp(-metres * 2.0)) * mix(1.0, 0.50, z), 0.74 * (1.0 + 0.55 * exp(-metres * 2.2)), uRay) * thin * beat;
    vec3 out3 = right * position.x + up * position.y;
    p += out3 * r;
    vec3 flat3 = eye - along * dot(eye, along);
    vFace = dot(out3, flat3) / max(0.08, length(flat3));
  } else if (layer < 4.5) {
    // position.y: which stroke; position.z: from its tail to its tip.
    float n = position.y, h1 = roll(n), h2 = roll(n + 17.0), turn = n * 2.399963, long1 = mix(0.10, 0.22, h2);
    float run = uRay > 0.5 ? fract(h1 + uTime * (1.5 + 1.3 * h2)) : clamp(uProgress * (1.5 + 1.3 * h1) - 0.18 * h2, 0.0, 1.25);
    float s1 = clamp(run - long1 * (1.0 - z), 0.0, 1.0);
    vec3 out3 = right * cos(turn) + up * sin(turn);
    p = origin + along * s1 * uLength * mix(1.12, head, uRay) + out3 * uRadius * mix(0.7 + 1.5 * h2, 0.85 + 1.0 * h2, uRay);
    vec3 e = normalize(uEye - p);
    p += normalize(cross(along, e) + vec3(1e-5)) * position.x * uRadius * mix(0.075, 0.085, uRay);
    vFace = position.x; vSide = run; vAlong = s1;
  } else {
    // Soft light that faces the eye: at her circle, and where the ray comes down.
    vec3 w = normalize(cross(vec3(0.0, 1.0, 0.0), eye) + vec3(1e-5)), h = cross(eye, w);
    float size = position.z < 0.5 ? mix(3.4, 3.0, uRay) : 4.6 * smoothstep(0.05, 0.16, uProgress) * uRay;
    p += (w * position.x + h * position.y) * uRadius * size + eye * uRadius * 0.9;
    vFace = position.x; vSide = position.y;
  }
  vUv = vec2(uv.x, v);
  vLayer = layer;
  if (layer < 3.5 || layer > 4.5) vAlong = z;
  vWorldPos = p;
  gl_Position = viewProjection * vec4(p, 1.0);
}`;

const BEAM_FS = `
precision highp float;
uniform sampler2D uAtlas;
uniform sampler2D uRunes;
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uCore;
uniform float uProgress;
uniform float uTime;
uniform float uLength;
uniform float uRadius;
uniform float uRay;
varying vec2 vUv;
varying float vLayer;
varying float vFace;
varying float vSide;
varying float vAlong;
varying vec3 vWorldPos;
${CAVE_FOG_GLSL}
void main() {
  if (caveFogHidesInk(vWorldPos)) discard;
  // The ray pales as one; the shaft lets go of the floor first.
  float spent = smoothstep(0.42, 1.0, uProgress), left = uRay > 0.5 ? 1.0 - smoothstep(0.55, 1.0, uProgress) : 1.0 - smoothstep(vAlong * 0.55, vAlong * 0.55 + 0.45, spent);
  float metres = vAlong * uLength, ends = uRay > 0.5 ? smoothstep(0.0, 0.05, vAlong) * (1.0 - smoothstep(0.93, 1.0, vAlong)) : 1.0 - smoothstep(0.25, 1.0, vAlong);
  vec3 white = mix(uCore, vec3(1.0), 0.6);
  if (vLayer < 0.5) {
    float f = 1.0 - abs(vFace), a = (f * f * f * 0.42 + f * 0.05) * ends * left;
    if (a < 0.008) discard;
    gl_FragColor = vec4(uMid * 1.15, a);
    return;
  }
  if (vLayer < 1.5 || (vLayer > 2.5 && vLayer < 3.5)) {
    bool front = vLayer > 2.0;
    if (uRay < 0.5 || front != (vSide > 0.0)) discard;
    float f = 1.0 - abs(vFace), a = f * (0.35 + 0.65 * f) * (0.45 + 0.55 * sin(metres * 1.9 - uTime * 13.0 + vUv.x * 9.0)) * ends * left * (front ? 1.0 : 0.45);
    if (a < 0.02) discard;
    gl_FragColor = vec4(mix(uMid * 1.2, white, f * f), a);
    return;
  }
  if (vLayer < 2.5) {
    if (vFace < 0.0) discard;
    // Light that streams: long soft veins of her colour within the white, faster toward the heart.
    float speed = mix(0.7, 1.3, uRay);
    vec4 n = texture2D(uAtlas, vec2(metres * 0.045 - uTime * speed, vUv.x * 2.0)), m = texture2D(uAtlas, vec2(metres * 0.11 - uTime * speed * 2.1, vUv.x * 3.0 + 0.37));
    float vein = n.g * 0.6 + m.g * 0.4, f = clamp(vFace + (vein - 0.5) * 0.34, 0.0, 1.0), body = smoothstep(0.06, 0.72, f);
    vec3 c = mix(uMid * 1.10, mix(uMid, uCore, 0.55) * 1.14, smoothstep(0.30, 0.66, f));
    float heart = smoothstep(mix(0.70, 0.56, uRay), mix(0.99, 0.92, uRay), f + (vein - 0.5) * 0.35);
    c = mix(c, white * 1.06, heart * mix(1.0 - 0.45 * vAlong, 1.0, uRay));
    c = mix(uMid * 1.10, c, smoothstep(0.0, 0.85, left));
    float a = uRay > 0.5 ? body * smoothstep(0.0, 0.45, metres) * (1.0 - smoothstep(uLength - 0.5, uLength, metres)) : body * mix(0.96, 0.70, vAlong) * smoothstep(0.0, 0.40, metres + 0.10 * f) * mix(1.0, smoothstep(0.26, 0.74, vein), 0.35 + 0.55 * vAlong) * smoothstep(0.0, 0.30, ends + (vein - 0.5) * 0.5) * min(1.0, ends * 1.6);
    a *= left; if (a < 0.01) discard;
    gl_FragColor = vec4(c, a);
    return;
  }
  if (vLayer < 4.5) {
    float f = 1.0 - abs(vFace), tail = vUv.y, live = uRay > 0.5 ? smoothstep(0.0, 0.10, vAlong) * (1.0 - smoothstep(0.86, 1.0, vAlong)) : (1.0 - smoothstep(0.55, 1.05, vAlong)) * step(0.001, vSide);
    float a = f * tail * tail * (1.0 - smoothstep(0.92, 1.0, tail)) * live * (uRay > 0.5 ? left : 1.0 - smoothstep(0.75, 1.0, uProgress));
    if (a < 0.02) discard;
    gl_FragColor = vec4(mix(uMid * 1.2, white, f * tail), a);
    return;
  }
  float r = length(vec2(vFace, vSide)), g = max(0.0, 1.0 - r), start = 1.0 - step(0.5, vAlong);
  float a = (g * g * g * 0.95 + g * 0.10) * mix(0.85, 0.60, start) * (uRay > 0.5 ? left : 1.0 - smoothstep(0.10, 0.60, uProgress));
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(uMid * 1.15, white, smoothstep(mix(0.45, 0.62, start), 0.95, g)), a);
}`;

function buildBeamGeo(sides = 14) {
  const positions = [], uvs = [], indices = [];
  const strip = (layer, rows, at) => {
    const base = positions.length / 3;
    for (let k = 0; k <= rows; k++) for (let e = 0; e < 2; e++) { const [p, u, v] = at(k / rows, e); positions.push(...p); uvs.push(u, layer * 2 + v); }
    for (let k = 0; k < rows; k++) { const o = base + k * 2; indices.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  };
  strip(0, 10, (z, e) => [[e * 2 - 1, 0, z], e, z]);
  for (const layer of [1, 2, 3]) {
    if (layer !== 2) { for (let n = 0; n < 3; n++) strip(layer, 44, (z, e) => [[e * 2 - 1, n, z], n / 3, z]); continue; }
    // The ray's rows stand closer where it leaves the circle.
    const base = positions.length / 3, rows = 22, stride = sides + 1;
    for (let r = 0; r <= rows; r++) for (let i = 0; i <= sides; i++) { const a = i / sides * TAU, z = Math.pow(r / rows, 1.35); positions.push(Math.cos(a), Math.sin(a), z); uvs.push(i / sides, layer * 2 + z); }
    for (let r = 0; r < rows; r++) for (let i = 0; i < sides; i++) { const k = base + r * stride + i; indices.push(k, k + 1, k + stride, k + 1, k + stride + 1, k + stride); }
  }
  for (let n = 0; n < 16; n++) strip(4, 3, (z, e) => [[e * 2 - 1, n, z], e, z]);
  for (const z of [0, 1]) strip(5, 1, (u, e) => [[u * 2 - 1, e * 2 - 1, z], u, e]);
  const vd = new VertexData();
  vd.positions = positions; vd.uvs = uvs; vd.indices = indices;
  return vd;
}

// ============================================================================================
// 3. COUNTER-ROTATING ARCANE RUNE MAGIC CIRCLE / POISON MIRE / FISSURE / MIRROR SHATTER (1 DC)
// ============================================================================================
const SEAL_VS = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 worldViewProjection;
varying vec2 vLocal;
varying vec3 vWorldPos;
void main() {
  vLocal = uv * 2.0 - 1.0;
  vWorldPos = (world * vec4(position, 1.0)).xyz;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

const SEAL_FS = `
precision highp float;
uniform sampler2D uAtlas;
uniform sampler2D uRunes;
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uCore;
uniform vec3 uAccent;
uniform float uProgress;
uniform float uTime;
uniform float uKind;
uniform float uSides;
varying vec2 vLocal;
varying vec3 vWorldPos;
${CAVE_FOG_GLSL}
${VFX_GLSL_HUE_RAMP}

${MAGIC_CIRCLE_GLSL}
float poolHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float poolNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(poolHash(i), poolHash(i + vec2(1.0, 0.0)), f.x), mix(poolHash(i + vec2(0.0, 1.0)), poolHash(i + 1.0), f.x), f.y);
}
void main() {
  if (caveFogHidesInk(vWorldPos)) discard;
  float r = length(vLocal);
  gPx = length(vec2(length(dFdx(vLocal)), length(dFdy(vLocal)))) * 0.72;
  if (r > 1.0) discard;
  float fadeIn = smoothstep(0.0, 0.09, uProgress);
  float fadeOut = 1.0 - smoothstep(0.74, 1.0, uProgress);
  float env = fadeIn * fadeOut;

  if (uKind < 0.5) {
    vec3 mc = evalMagicCircle(vLocal, r, uTime, uProgress, max(3.0, uSides));
    float a = mc.z * env;
    if (a < 0.015) discard;
    vec3 midMix = mix(uMid, uAccent, mc.y * 0.72);
    vec3 col = vfxHueRamp(mc.x * 0.88, uDeep, midMix, mix(midMix, uCore, 0.72));
    col = mix(uDeep * 0.50, col * 1.16, smoothstep(0.05, 0.35, mc.x));
    gl_FragColor = vec4(col, a);
    return;
  }

  if (uKind < 1.5) {
    // Standing poison: a thin green pool with a soft border, slow clouds in it, a bubble that swells and opens now and then. No runes, no cracks. Never
    // red: red on the ground is the blow that is coming (ground-warning.js), and dark with a red ring it looked like a hole in it (user 2026-12-28).
    vec2 at = vLocal * 2.4, drift = vec2(uTime * 0.05, -uTime * 0.04);
    float cloud = poolNoise(at + drift + 0.9 * vec2(poolNoise(at * 0.8 - drift), poolNoise(at * 0.8 + 7.0 + drift)));
    float pool = 1.0 - smoothstep(0.66, 0.985, r + (poolNoise(vLocal * 5.0) - 0.5) * 0.07), brim = smoothstep(0.62, 0.86, r) * (1.0 - smoothstep(0.86, 1.0, r)), light = 0.0, body = 0.0;
    for (int k = 0; k < 7; k++) {
      float n = float(k), life = fract(uTime * 0.42 + n * 0.371), seed = floor(uTime * 0.42 + n * 0.371) + n * 17.0;
      float away = sqrt(fract(sin(seed * 12.9898) * 43758.5453)) * 0.80, way = 6.2831853 * fract(sin(seed * 78.233) * 24634.6345);
      float d = length(vLocal - vec2(cos(way), sin(way)) * away), size = (0.020 + 0.028 * fract(seed * 0.618)) * sqrt(life);
      float gone = 1.0 - smoothstep(0.72, 1.0, life), ringed = life > 0.82 ? 1.0 + (life - 0.82) * 6.0 : 1.0;
      light = max(light, (1.0 - smoothstep(0.0, gPx + 0.005, abs(d - size * ringed) - 0.003)) * gone);
      body = max(body, (1.0 - smoothstep(size - gPx, size, d)) * step(life, 0.82) * 0.5);
    }
    float lit = clamp(smoothstep(0.40, 0.80, cloud) * 0.50 + brim * 0.45 + body * 0.5 + light * 0.9, 0.0, 1.0);
    float a = pool * (0.26 + 0.30 * lit) * env;
    if (a < 0.012) discard;
    gl_FragColor = vec4(mix(mix(uDeep, uMid, 0.45 + 0.55 * lit), uCore, light * 0.5), a);
    return;
  }

  if (uKind < 2.5) {
    float ang = atan(vLocal.y, vLocal.x);
    float normAng = fract(ang / 6.2831853);
    float snap = 1.0 - pow(1.0 - min(1.0, uProgress * 4.5), 3.0);
    float crackEdge = voronoiEdge(vLocal * 3.8 + vec2(0.7, 1.3));
    float radialCut = abs(sin(ang * 4.0 + r * 3.5));
    float crack = (1.0 - smoothstep(0.015, 0.095, crackEdge)) * (0.55 + 0.45 * (1.0 - radialCut));
    float reach = 1.0 - smoothstep(0.15, 0.95 * snap, r);
    vec4 at = texture2D(uAtlas, vec2(fract(normAng * 4.0), r));
    float shock = smoothstep(0.08, 0.012, abs(r - snap * 0.92)) * (0.5 + 0.6 * at.r) * (1.0 - smoothstep(0.25, 0.78, uProgress));
    float scorch = (1.0 - smoothstep(0.10, 0.82 * snap, r)) * 0.34 * at.g * (1.0 - smoothstep(0.55, 1.0, uProgress));
    float glow = crack * reach * (1.0 - smoothstep(0.30, 0.95, uProgress));
    float a = clamp((glow * 1.15 + shock * 0.95 + scorch) * fadeIn, 0.0, 1.0);
    if (a < 0.015) discard;
    vec3 col = vfxHueRamp(clamp(glow * 0.95 + shock * 0.72, 0.0, 1.0), uDeep, uMid, uCore);
    col = mix(col, vec3(0.06, 0.05, 0.07), scorch * (1.0 - glow) * 0.85);
    gl_FragColor = vec4(col * 1.30, a);
    return;
  }

  if (uKind > 3.5) {
    // Light thrown over the floor by what came down or broke out there: a white heart, long soft rays, one thin wave that runs out.
    float ang = fract(atan(vLocal.y, vLocal.x) / 6.2831853), run = 1.0 - pow(1.0 - min(1.0, uProgress * 1.25), 3.0), gone = 1.0 - smoothstep(0.30, 1.0, uProgress);
    vec4 far = texture2D(uAtlas, vec2(ang * 2.0, r * 0.22 - uProgress * 0.35)), near = texture2D(uAtlas, vec2(ang * 5.0 + 0.3, r * 0.30 - uProgress * 0.55));
    float veins = smoothstep(0.38, 0.86, far.g * 0.62 + near.g * 0.42), front = r / max(0.05, run * 0.94);
    float rays = veins * (1.0 - smoothstep(0.35, 1.0, front)) * gone, heart = exp(-r * r * 11.0) * (1.0 - smoothstep(0.12, 0.70, uProgress));
    float wave = exp(-pow((r - run * 0.94) / (0.016 + 0.030 * uProgress), 2.0)) * (0.55 + 0.6 * far.r) * pow(1.0 - uProgress, 1.4), wake = smoothstep(0.55, 1.0, front) * step(front, 1.0) * 0.26 * pow(1.0 - uProgress, 1.6);
    float a = clamp(max(heart, max(rays * 0.85, wave)) + wake, 0.0, 1.0) * (1.0 - smoothstep(0.97, 1.0, r)) * smoothstep(0.0, 0.05, uProgress);
    if (a < 0.012) discard;
    gl_FragColor = vec4(mix(uMid * 1.15, mix(uCore, vec3(1.0), 0.5), clamp(heart * 1.1 + wave * 0.65 + rays * 0.45, 0.0, 1.0)), a);
    return;
  }

  vec3 mc = evalMagicCircle(vLocal, r, uTime * 1.1, uProgress, 4.0);
  float waveR = fract(uProgress * 1.25);
  float ripple = smoothstep(0.055, 0.008, abs(r - waveR)) * (1.0 - waveR);
  float crystal = (1.0 - smoothstep(0.007, 0.048, voronoiEdge(vLocal * 4.6))) * smoothstep(0.16, 0.40, uProgress);
  float bright = clamp(max(mc.x * 0.95, max(ripple, crystal)), 0.0, 1.0);
  float a = clamp((bright * 0.95 + mc.z * 0.45) * env, 0.0, 1.0);
  if (a < 0.015) discard;
  vec3 col = vfxHueRamp(bright, uDeep, mix(uMid, uAccent, max(crystal, mc.y * 0.65)), uCore);
  gl_FragColor = vec4(col * 1.42, a);
}`;

function buildGroundQuadGeo() {
  const vd = new VertexData();
  vd.positions = [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1];
  vd.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
  vd.indices = [0, 1, 2, 0, 2, 3];
  return vd;
}

// ============================================================================================
// 4. INK PLUME COLUMN — Infernal Hands / Poison Plumes / Cast Wisps / Summon Rift
// ============================================================================================
const COLUMN_VS = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 worldViewProjection;
uniform float uProgress;
uniform float uTime;
uniform float uRadius;
uniform float uHeight;
uniform float uKind;
varying vec2 vUv;
varying vec3 vWorldPos;
void main() {
  vec3 p = position;
  float h = uv.y;
  float snap = 1.0 - pow(1.0 - min(1.0, uProgress * 3.6), 3.0);
  if (uKind < 1.5) {
    float rise = min(1.0, uProgress * 5.0) * (1.0 - smoothstep(0.75, 1.0, uProgress));
    float clawBend = sin(h * 3.14159) * 0.24 - h * h * 0.34;
    float sway = sin(uTime * 5.2 + uv.x * 18.0) * 0.07 * h;
    float rad = uRadius * (1.0 + clawBend);
    p.x = p.x * rad + sway;
    p.z = p.z * rad + cos(uTime * 4.6 + uv.x * 14.0) * 0.07 * h;
    p.y = h * uHeight * rise;
  } else if (uKind < 2.5) {
    float taper = mix(1.04, 0.74, h);
    float twist = h * 0.95 - uTime * 1.25;
    float c = cos(twist), s = sin(twist);
    vec2 rot = vec2(p.x * c - p.z * s, p.x * s + p.z * c);
    p.x = rot.x * uRadius * taper;
    p.z = rot.y * uRadius * taper;
    p.y = h * uHeight * (0.25 + 0.75 * snap);
  } else {
    float open = smoothstep(0.0, 0.24, uProgress) * (1.0 - smoothstep(0.80, 1.0, uProgress));
    p.x *= uRadius * open;
    p.y *= uHeight;
  }
  vUv = uv;
  vWorldPos = (world * vec4(p, 1.0)).xyz;
  gl_Position = worldViewProjection * vec4(p, 1.0);
}`;

const COLUMN_FS = `
precision highp float;
uniform sampler2D uAtlas;
uniform sampler2D uRunes;
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uCore;
uniform vec3 uAccent;
uniform float uProgress;
uniform float uTime;
uniform float uKind;
uniform float uRadius;
uniform float uHeight;
varying vec2 vUv;
varying vec3 vWorldPos;
${CAVE_FOG_GLSL}
${VFX_GLSL_HUE_RAMP}
// How far p is from a limb that narrows from a (ra) to b (rb).
float limb(vec2 p, vec2 a, vec2 b, float ra, float rb) { vec2 e = b - a; float t = clamp(dot(p - a, e) / dot(e, e), 0.0, 1.0); return length(p - a - e * t) - mix(ra, rb, t); }
void main() {
  if (caveFogHidesInk(vWorldPos)) discard;
  float fade = smoothstep(0.0, 0.12, uProgress) * (1.0 - smoothstep(0.72, 1.0, uProgress));
  if (uKind > 2.5) {
    vec2 p = vUv * 2.0 - 1.0;
    float wave = 0.045 * sin(p.y * 4.8 - uTime * 2.4);
    float aperture = pow(max(0.0, 1.0 - p.y * p.y), 0.62);
    float x = (p.x - wave) / max(0.04, aperture);
    float d = length(vec2(x * 1.25, p.y * 0.92));
    vec4 at = texture2D(uAtlas, fract(vec2(atan(p.y, x + 1e-4) * 0.35 - uTime * 0.28, d * 1.6 - uTime * 0.45)));
    float slit = 1.0 - smoothstep(0.0, 0.36, d);
    float inkRim = smoothstep(0.28, 0.56, d) * (1.0 - smoothstep(0.62, 0.94, d)) * (0.55 + 0.55 * at.r);
    float abyss = (1.0 - smoothstep(0.18, 0.54, d)) * (0.45 + 0.55 * at.g);
    float a = clamp((slit * 0.95 + inkRim * 0.95 + abyss * 0.55) * fade, 0.0, 1.0);
    if (a < 0.018) discard;
    vec3 col = vfxHueRamp(clamp(slit * 0.92 + inkRim * 0.45 * at.r, 0.0, 1.0), uDeep, mix(uMid, uAccent, inkRim), uCore);
    col = mix(col, vec3(0.03, 0.02, 0.08), abyss * (1.0 - slit) * 0.72);
    gl_FragColor = vec4(col * 1.35, a);
    return;
  }

  if (uKind < 0.5) {
    float fingerWave = pow(0.5 + 0.5 * sin(vUv.x * 6.2831853 * 9.0 + vUv.y * 1.8), 2.2);
    vec4 at = texture2D(uAtlas, vec2(vUv.x * 4.0, vUv.y * 1.6 - uTime * 1.4));
    float tipTaper = 1.0 - smoothstep(0.62, 1.0, vUv.y);
    float rootBase = smoothstep(0.0, 0.14, vUv.y);
    float claws = smoothstep(0.28, 0.68, fingerWave * (0.65 + 0.55 * at.r)) * tipTaper * rootBase;
    float a = clamp(claws * fade * 1.25, 0.0, 1.0);
    if (a < 0.02) discard;
    float rim = smoothstep(0.45, 0.85, vUv.y) * at.r;
    vec3 col = vfxHueRamp(clamp(rim * 0.85, 0.0, 1.0), uDeep * 0.55, uAccent, uCore);
    gl_FragColor = vec4(col * 1.22, a * 0.94);
    return;
  }

  if (uKind < 1.5) {
    // Seven dead arms reaching up out of the floor (they were soft posts): forearm, palm, four fingers and a thumb that close as they hold.
    float N = 7.0, slot = vUv.x * N, id = mod(floor(slot), N), h1 = fract(sin(id * 12.9898 + uRadius * 3.1) * 43758.5453), h2 = fract(h1 * 17.31);
    float size = (0.86 + 0.34 * h1) * uHeight * 0.40, up = smoothstep(0.0, 0.16, uProgress - 0.05 * h2) * (1.0 - smoothstep(0.80, 1.0, uProgress));
    vec2 q = vec2((fract(slot) - 0.5) * 6.2831853 * uRadius / N - (h2 - 0.5) * 0.30, vUv.y * uHeight) / size;
    q.y += (1.0 - up) * 2.2; q.x += 0.10 * sin(q.y * 2.1 + h1 * 6.0 + uTime * 2.2);
    if (h1 > 0.5) q.x = -q.x;
    float grip = smoothstep(0.18, 0.42, uProgress), d = limb(q, vec2(0.02, -0.4), vec2(0.0, 1.22), 0.165, 0.100);
    d = min(d, length((q - vec2(0.0, 1.40)) * vec2(1.0, 0.80)) - 0.165);
    for (int i = 0; i < 4; i++) {
      float f = float(i) - 1.5; vec2 k0 = vec2(f * 0.088, 1.50), k1 = vec2(f * 0.155 + 0.02, 1.80 - abs(f) * 0.035), k2 = mix(vec2(f * 0.21, 2.12 - abs(f) * 0.06), vec2(f * 0.10 + 0.20, 2.02 - abs(f) * 0.05), grip);
      d = min(d, min(limb(q, k0, k1, 0.052, 0.042), limb(q, k1, k2, 0.042, 0.006)));
    }
    d = min(d, min(limb(q, vec2(0.10, 1.30), vec2(0.27, 1.50), 0.055, 0.042), limb(q, vec2(0.27, 1.50), mix(vec2(0.33, 1.76), vec2(0.20, 1.80), grip), 0.042, 0.006)));
    if (d > 0.0 || up < 0.02) discard;
    vec4 at = texture2D(uAtlas, vec2(q.x * 0.6 + h1, q.y * 0.5));
    if (vUv.y * uHeight / size < 0.10 + 0.30 * at.g) discard;
    float lit = step(0.0, q.x * 0.7 + (at.g - 0.5) * 0.10 - 0.035);
    vec3 col = mix(uDeep * 0.34, uDeep * 0.95, lit);
    col = mix(col, uAccent, step(-0.030, d) * step(q.x * 0.7 + (q.y - 1.4) * 0.35, 0.10));
    col = mix(col, uCore, step(1.93, q.y) * step(d, -0.004));
    gl_FragColor = vec4(col, 1.0);
    return;
  }

  float strandPhase = fract(vUv.x * 6.0 + vUv.y * 0.85 - uTime * 0.35);
  float strand = smoothstep(0.18, 0.02, abs(strandPhase - 0.5));
  vec4 br = texture2D(uAtlas, vec2(vUv.y * 2.2 - uTime * 1.5, strandPhase));
  float vertical = smoothstep(0.02, 0.16, vUv.y) * (1.0 - smoothstep(0.62, 0.98, vUv.y));
  float ribbon = strand * (0.45 + 0.65 * br.r) * vertical * 0.72;

  float beltRune = 0.0;
  if (vUv.y >= 0.28 && vUv.y <= 0.46) {
    float rv = (vUv.y - 0.28) / 0.18;
    vec4 rt = texture2D(uRunes, vec2(fract(vUv.x * 2.0 + uTime * 0.22), rv * 0.48 + 0.01));
    beltRune = (rt.r * 1.05 + rt.g * 0.30) * smoothstep(0.0, 0.12, rv) * (1.0 - smoothstep(0.88, 1.0, rv));
  }
  float beltLine = (1.0 - smoothstep(0.004, 0.013, abs(vUv.y - 0.28))) * 0.55 + (1.0 - smoothstep(0.004, 0.013, abs(vUv.y - 0.46))) * 0.55;
  float bright = clamp(max(ribbon, max(beltRune, beltLine * 0.65)), 0.0, 1.0);
  float a = bright * fade;
  if (a < 0.02) discard;
  vec3 col = vfxHueRamp(bright, uDeep, mix(uMid, uAccent, beltRune * 0.8), uCore);
  gl_FragColor = vec4(col * 1.32, a * 0.92);
}`;

function buildOpenCylinderGeo(segs = 28) {
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, a = u * TAU, c = Math.cos(a), s = Math.sin(a);
    positions.push(c, 0, s, c, 1, s);
    uvs.push(u, 0, u, 1);
  }
  for (let i = 0; i < segs; i++) {
    const k = i * 2;
    indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const vd = new VertexData();
  vd.positions = positions; vd.uvs = uvs; vd.indices = indices;
  return vd;
}

function buildVerticalCardGeo() {
  const vd = new VertexData();
  vd.positions = [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0];
  vd.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
  vd.indices = [0, 1, 2, 0, 2, 3];
  return vd;
}

// ============================================================================================
// 5. POOLED CALLIGRAPHIC PARTICLES (Steel Sparks, Shards, Embers, Toxic Drops, Dust — 1 DC)
// ============================================================================================
const PART_VS = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 worldViewProjection;
varying vec2 vUv;
varying vec4 vCol;
varying vec3 vWorldPos;
void main() {
  vUv = uv;
  vCol = color;
  vWorldPos = position;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

const PART_FS = `
precision highp float;
uniform sampler2D uAtlas;
varying vec2 vUv;
varying vec4 vCol;
varying vec3 vWorldPos;
${CAVE_FOG_GLSL}
float chip(float n) { return fract(sin(n * 12.9898 + 2.31) * 4375.85453); }
void main() {
  if (caveFogHidesInk(vWorldPos)) discard;
  float mode = floor(vUv.x), shape = floor(vUv.y * 0.5);
  vec2 lu = vec2(vUv.x - mode, vUv.y - shape * 2.0);
  vec4 at = texture2D(uAtlas, lu);
  vec2 c = lu * 2.0 - 1.0;
  float r = length(c);
  float mask = 0.0;
  if (mode > 4.5) {
    // Earth dust that stays low and drifts (its foot at the bottom of the card): two flat tones, torn above and thinning out.
    float old = 1.0 - vCol.a, sx = lu.x * 0.95 + shape * 0.31;
    vec4 puff = texture2D(uAtlas, vec2(sx * 0.62 - old * 0.16, lu.y * 0.46 + shape * 0.37)), fine = texture2D(uAtlas, vec2(sx * 1.15 - old * 0.30, lu.y * 1.25 + shape * 0.17));
    float flank = 1.0 - pow(abs(c.x), 2.2), rise = lu.y > 0.36 ? (lu.y - 0.36) / 0.64 : (0.36 - lu.y) / 0.30, thin = 0.18 + 0.52 * rise * rise + 0.46 * (1.0 - flank) + 0.36 * old, mist = puff.a * 0.40 + puff.g * 0.34 + fine.g * 0.34;
    float a5 = smoothstep(thin - 0.05, thin + 0.05, mist) * min(1.0, vCol.a * 1.8) * smoothstep(0.0, 0.12, flank) * 0.37;
    if (a5 < 0.02) discard;
    gl_FragColor = vec4(vCol.rgb * mix(0.93, 1.06, step(thin + 0.07, mist + 0.20 * (lu.y - 0.4))), a5);
    return;
  }
  if (mode > 3.5) {
    // A shard of plate or bone: a broken flat piece with one lit face and a hem of ink.
    float d = 0.0;
    for (int i = 0; i < 5; i++) {
      float n = float(i), h = chip(n + shape * 7.0), t = (n + 0.75 * (h - 0.5)) * 1.2566;
      d = max(d, dot(c, vec2(cos(t), sin(t))) / (0.42 + 0.50 * chip(n + shape * 7.0 + 3.7)));
    }
    if (d > 1.0) discard;
    float face = step(0.05 + 0.3 * chip(shape + 1.3), c.x * 0.6 + c.y * 0.8);
    gl_FragColor = vec4(mix(mix(vCol.rgb * 0.34, vCol.rgb, face), vec3(0.030, 0.027, 0.032), step(0.82, d)), min(1.0, vCol.a * 1.6));
    return;
  }
  if (mode > 2.5) {
    // A spark: hottest at its point, cooling along its own tail to a dark thread; a hair of ink round it for bright ground.
    float x = lu.x, half0 = x > 0.90 ? sqrt(max(0.0, (1.0 - x) / 0.10)) : 0.14 + 0.86 * pow(x / 0.90, 1.5), side = abs(c.y) / max(0.05, half0);
    if (side > 1.0) discard;
    vec3 heat = mix(vec3(0.30, 0.035, 0.022), vCol.rgb, smoothstep(0.12, 0.66, x));
    gl_FragColor = vec4(mix(vec3(0.050, 0.022, 0.020), heat, 1.0 - smoothstep(0.62, 0.86, side)), vCol.a * smoothstep(0.0, 0.25, x));
    return;
  }
  if (mode > 1.5) {
    // A splinter of light: a fine needle, white at its heart.
    float side2 = max(0.0, 1.0 - abs(c.y) / max(0.05, 0.75 * pow(max(0.0, 1.0 - abs(c.x)), 0.7))), a2 = side2 * min(1.0, vCol.a * 1.5);
    if (a2 < 0.02) discard;
    gl_FragColor = vec4(mix(vCol.rgb, vec3(1.0), side2 * side2 * 0.75) * 1.12, a2);
    return;
  } else if (mode > 0.5) {
    // A torn wash of ink that thins as it goes, never a round dot.
    vec4 tear = texture2D(uAtlas, lu * 0.62 + vCol.rg * 0.7);
    float edge = r + (tear.g - 0.5) * 1.05, worn = 1.0 - vCol.a;
    float a1 = (1.0 - smoothstep(0.05, 0.80 - 0.25 * worn, edge)) * (1.0 - smoothstep(0.70, 1.0, r)) * min(1.0, vCol.a * 1.4) * 0.55;
    if (a1 < 0.012) discard;
    gl_FragColor = vec4(vCol.rgb * (0.90 + 0.20 * at.g), a1);
    return;
  } else {
    // A mote of light: a small pointed diamond in a soft glow.
    float gem = 1.0 - smoothstep(0.22, 0.42, abs(c.x) * 1.5 + abs(c.y)), glow = max(0.0, 1.0 - r), a0 = max(gem, glow * glow * 0.45) * min(1.0, vCol.a * 1.5);
    if (a0 < 0.02) discard;
    gl_FragColor = vec4(mix(vCol.rgb, vec3(1.0), gem * 0.65) * 1.1, a0);
    return;
  }
  float a = mask * vCol.a;
  if (a < 0.02) discard;
  gl_FragColor = vec4(vCol.rgb, a);
}`;

// ============================================================================================
// 6. CALLIGRAPHIC SPIRIT / VENOM / WIND RIBBON (1 DC)
// ============================================================================================
const RIBBON_VS = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 worldViewProjection;
varying vec2 vUv;
varying vec4 vCol;
varying vec3 vWorldPos;
void main() {
  vUv = uv;
  vCol = color;
  vWorldPos = position;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

const RIBBON_FS = `
precision highp float;
uniform sampler2D uAtlas;
uniform float uTime;
varying vec2 vUv;
varying vec4 vCol;
varying vec3 vWorldPos;
${CAVE_FOG_GLSL}
void main() {
  if (caveFogHidesInk(vWorldPos)) discard;
  // A thread of light: white at its heart, its colour outward, soft at the edge.
  vec4 at = texture2D(uAtlas, vec2(vUv.x * 1.1 - uTime * 1.4, vUv.y * 0.5 + 0.2));
  float f = max(0.0, 1.0 - abs(vUv.y * 2.0 - 1.0)), a = f * (0.30 + 0.70 * f) * (0.80 + 0.35 * at.r) * vCol.a;
  if (a < 0.012) discard;
  gl_FragColor = vec4(mix(vCol.rgb, vec3(1.0, 0.98, 0.95), pow(f, 2.2) * 0.75) * 1.18, min(1.0, a));
}`;

function smoothSnapFade(u) {
  const inF = clamp01(u / 0.12);
  const outF = 1 - clamp01((u - 0.55) / 0.45);
  return inF * outF * outF;
}

export function createBossSkillVfx({ scene, ground = () => 0, prepare = true } = {}) {
  const atlas = acquireVfxAtlas(scene);
  const runeTex = acquireRuneStrip(scene);
  const ownedMeshes = [];
  const ownedMaterials = [];
  let simTime = 0;
  let disposed = false;
  let ready = !prepare;

  const floorAt = (x, z, fallback = 0) => {
    try {
      const h = ground?.(x, z);
      if (Number.isFinite(h)) return h;
    } catch { /* fallback */ }
    return Number.isFinite(fallback) ? fallback : 0;
  };

  // A ground circle is one flat disc, and the cave floor is never quite flat: laid level, half of a
  // wide circle sinks into the rise. Fit the plane of the floor under it (steps and walls left out)
  // and lift it by what still stands above that plane.
  const lay = { gx: 0, gz: 0, up: 0 };
  function layOnFloor(x, z, radius, y0) {
    let sxx = 0, szz = 0, sxz = 0, sx = 0, sz = 0, up = 0;
    lay.gx = 0; lay.gz = 0; lay.up = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2, d = radius * (i % 2 ? 0.95 : 0.55), dx = Math.cos(a) * d, dz = Math.sin(a) * d;
        const h = floorAt(x + dx, z + dz, y0) - y0;
        if (Math.abs(h) > 0.7) continue;
        if (pass === 0) { sxx += dx * dx; szz += dz * dz; sxz += dx * dz; sx += dx * h; sz += dz * h; }
        else up = Math.max(up, h - lay.gx * dx - lay.gz * dz);
      }
      if (pass === 0) {
        const det = sxx * szz - sxz * sxz;
        if (det > 1e-4) { lay.gx = (sx * szz - sz * sxz) / det; lay.gz = (sz * sxx - sx * sxz) / det; }
      }
    }
    lay.up = Math.min(up, 0.35);
    return lay;
  }
  // The circle turns about its own axis, whatever way it leans.
  function turnSeal(slot, spin) {
    slot.spin = spin;
    if (!slot.leans) { slot.mesh.rotation.y = spin; return; }
    const sy = Math.sin(spin / 2), cy = Math.cos(spin / 2), { tx, tz, tw } = slot;
    slot.quat.set(tx * cy - tz * sy, tw * sy, tz * cy + tx * sy, tw * cy);
  }

  function setupStaticMesh(mesh, mat) {
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.receiveShadows = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.doNotSyncBoundingInfo = true;
    mesh.setBoundingInfo(new BoundingInfo(LARGE_MIN, LARGE_MAX));
    mesh.setEnabled(false);
    bindCaveFogMaterial(scene, mat);
    mat.onBindObservable.add(() => bindCaveFogMaterial(scene, mat, mat._activeEffect));
    ownedMeshes.push(mesh);
    ownedMaterials.push(mat);
  }

  // --- Pool 1: Ink Arc Slashes ---
  const arcGeo = buildArcRibbonGeo(28);
  const arcs = [];
  for (let i = 0; i < ARC_CAP; i++) {
    const mesh = new Mesh('v03-bs-arc-' + i, scene);
    arcGeo.applyToMesh(mesh);
    const mat = new ShaderMaterial('v03-bs-arc-mat-' + i, scene, { vertexSource: ARC_VS, fragmentSource: ARC_FS }, {
      attributes: ['position', 'uv'],
      uniforms: ['world', 'worldViewProjection', 'uProgress', 'uRadius', 'uWidth', 'uSweep', 'uTwist', 'uDeep', 'uMid', 'uCore', 'uIntensity', 'uArcLen', 'caveFogRect', 'caveFogActive', 'caveFogOrigin'],
      samplers: ['uAtlas', 'caveFogMap'],
      needAlphaBlending: true,
    });
    mat.setTexture('uAtlas', atlas);
    mat.backFaceCulling = false;
    mat.disableDepthWrite = true;
    mat.depthFunction = Constants.LEQUAL;
    setupStaticMesh(mesh, mat);
    arcs.push({ mesh, mat, age: 0, dur: 0.4, active: false, spinRate: 0 });
  }

  // --- Pool 2: Ink Beams ---
  const beamGeo = buildBeamGeo();
  const beams = [];
  for (let i = 0; i < BEAM_CAP; i++) {
    const mesh = new Mesh('v03-bs-beam-' + i, scene);
    beamGeo.applyToMesh(mesh);
    const mat = new ShaderMaterial('v03-bs-beam-mat-' + i, scene, { vertexSource: BEAM_VS, fragmentSource: BEAM_FS }, {
      attributes: ['position', 'uv'],
      uniforms: ['world', 'viewProjection', 'uProgress', 'uRadius', 'uLength', 'uRay', 'uDeep', 'uMid', 'uCore', 'uTime', 'uEye', 'caveFogRect', 'caveFogActive', 'caveFogOrigin'],
      samplers: ['uAtlas', 'uRunes', 'caveFogMap'],
      needAlphaBlending: true,
    });
    mat.setTexture('uAtlas', atlas);
    mat.setTexture('uRunes', runeTex);
    mat.setFloat('uRay', 1);
    mat.setVector3('uEye', new Vector3(0, 6, -8));
    mat.backFaceCulling = false;
    mat.disableDepthWrite = true;
    mat.depthFunction = Constants.LEQUAL;
    setupStaticMesh(mesh, mat);
    beams.push({ mesh, mat, age: 0, dur: 0.55, active: false });
  }

  // --- Pool 3: Counter-Rotating Magic Circles / Poison Mires / Fissures / Shatters ---
  const sealGeo = buildGroundQuadGeo();
  const seals = [];
  for (let i = 0; i < SEAL_CAP; i++) {
    const mesh = new Mesh('v03-bs-seal-' + i, scene);
    sealGeo.applyToMesh(mesh);
    const mat = new ShaderMaterial('v03-bs-seal-mat-' + i, scene, { vertexSource: SEAL_VS, fragmentSource: SEAL_FS }, {
      attributes: ['position', 'uv'],
      uniforms: ['world', 'worldViewProjection', 'uProgress', 'uTime', 'uKind', 'uSides', 'uDeep', 'uMid', 'uCore', 'uAccent', 'caveFogRect', 'caveFogActive', 'caveFogOrigin'],
      samplers: ['uAtlas', 'uRunes', 'caveFogMap'],
      needAlphaBlending: true,
    });
    mat.setTexture('uAtlas', atlas);
    mat.setTexture('uRunes', runeTex);
    mat.backFaceCulling = false;
    mat.disableDepthWrite = true;
    mat.depthFunction = Constants.LEQUAL;
    setupStaticMesh(mesh, mat);
    seals.push({ mesh, mat, age: 0, dur: 1.5, active: false, rotSpeed: 0, spin: 0, leans: false, tx: 0, tz: 0, tw: 1, quat: new Quaternion() });
  }

  // --- Pool 4: Vertical Columns (Infernal Hands / Poison Plumes / Cast Aura) + 1 Rift Card ---
  const cylGeo = buildOpenCylinderGeo(28);
  const cardGeo = buildVerticalCardGeo();
  const columns = [];
  for (let i = 0; i < COL_CAP; i++) {
    const isCard = i === COL_CAP - 1;
    const mesh = new Mesh('v03-bs-col-' + i, scene);
    (isCard ? cardGeo : cylGeo).applyToMesh(mesh);
    const mat = new ShaderMaterial('v03-bs-col-mat-' + i, scene, { vertexSource: COLUMN_VS, fragmentSource: COLUMN_FS }, {
      attributes: ['position', 'uv'],
      uniforms: ['world', 'worldViewProjection', 'uProgress', 'uTime', 'uRadius', 'uHeight', 'uKind', 'uDeep', 'uMid', 'uCore', 'uAccent', 'caveFogRect', 'caveFogActive', 'caveFogOrigin'],
      samplers: ['uAtlas', 'uRunes', 'caveFogMap'],
      needAlphaBlending: true,
    });
    mat.setTexture('uAtlas', atlas);
    mat.setTexture('uRunes', runeTex);
    mat.backFaceCulling = false;
    mat.disableDepthWrite = true;
    mat.depthFunction = Constants.LEQUAL;
    setupStaticMesh(mesh, mat);
    columns.push({ mesh, mat, age: 0, dur: 1.4, active: false, isCard, rotSpeed: 0, billboardY: isCard });
  }

  // --- Pool 5: Unified Calligraphic Particle Pool (96 quads, 1 DC) ---
  const partMesh = new Mesh('v03-bs-particles', scene);
  const partPos = new Float32Array(PART_CAP * 12);
  const partUv = new Float32Array(PART_CAP * 8);
  const partCol = new Float32Array(PART_CAP * 16);
  const partIdx = [];
  for (let i = 0; i < PART_CAP; i++) {
    const b = i * 4;
    partIdx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const partVd = new VertexData();
  partVd.positions = partPos; partVd.uvs = partUv; partVd.colors = partCol; partVd.indices = partIdx;
  partVd.applyToMesh(partMesh, true);
  const partMat = new ShaderMaterial('v03-bs-particles-mat', scene, { vertexSource: PART_VS, fragmentSource: PART_FS }, {
    attributes: ['position', 'uv', 'color'],
    uniforms: ['worldViewProjection', 'caveFogRect', 'caveFogActive', 'caveFogOrigin'],
    samplers: ['uAtlas', 'caveFogMap'],
    needAlphaBlending: true,
  });
  partMat.setTexture('uAtlas', atlas);
  partMat.backFaceCulling = false;
  partMat.disableDepthWrite = true;
  partMat.depthFunction = Constants.LEQUAL;
  partMesh.hasVertexAlpha = true;
  setupStaticMesh(partMesh, partMat);

  const particles = Array.from({ length: PART_CAP }, () => ({
    active: false, age: 0, dur: 0.6, mode: 2,
    px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0,
    grav: -6, drag: 1.5, size: 0.14, swirl: 0,
    cx: 0, cz: 0, r: 1, g: 0.8, b: 0.4, a: 1, bounce: false, floorY: 0.04, stretch: 1, hot: false, spin: 0, turn: 0, rest: 0.42, shape: 0,
  }));
  let partCursor = 0;
  let activeParticleCount = 0;

  // --- Pool 6: Dynamic Calligraphic Ribbon Mesh (1 DC) ---
  const ribMesh = new Mesh('v03-bs-ribbons', scene);
  const ribPos = new Float32Array(RIB_SLOTS * (RIB_SEG + 1) * 2 * 3);
  const ribUv = new Float32Array(RIB_SLOTS * (RIB_SEG + 1) * 2 * 2);
  const ribCol = new Float32Array(RIB_SLOTS * (RIB_SEG + 1) * 2 * 4);
  const ribIdx = [];
  for (let s = 0; s < RIB_SLOTS; s++) {
    const base = s * (RIB_SEG + 1) * 2;
    for (let i = 0; i <= RIB_SEG; i++) {
      const u = i / RIB_SEG, o = (base + i * 2) * 2;
      ribUv[o] = u; ribUv[o + 1] = 0; ribUv[o + 2] = u; ribUv[o + 3] = 1;
    }
    for (let i = 0; i < RIB_SEG; i++) {
      const k = base + i * 2;
      ribIdx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const ribVd = new VertexData();
  ribVd.positions = ribPos; ribVd.uvs = ribUv; ribVd.colors = ribCol; ribVd.indices = ribIdx;
  ribVd.applyToMesh(ribMesh, true);
  const ribMat = new ShaderMaterial('v03-bs-ribbons-mat', scene, { vertexSource: RIBBON_VS, fragmentSource: RIBBON_FS }, {
    attributes: ['position', 'uv', 'color'],
    uniforms: ['worldViewProjection', 'uTime', 'caveFogRect', 'caveFogActive', 'caveFogOrigin'],
    samplers: ['uAtlas', 'caveFogMap'],
    needAlphaBlending: true,
  });
  ribMat.setTexture('uAtlas', atlas);
  ribMat.backFaceCulling = false;
  ribMat.disableDepthWrite = true;
  ribMat.depthFunction = Constants.LEQUAL;
  ribMesh.hasVertexAlpha = true;
  setupStaticMesh(ribMesh, ribMat);

  const ribbons = Array.from({ length: RIB_SLOTS }, () => ({
    active: false, age: 0, dur: 1.0,
    ax: 0, ay: 1, az: 0, bx: 0, by: 1, bz: 2,
    width: 0.14, sag: 0.20, spiral: 0.12, r: 1, g: 0.82, b: 0.34, a: 1,
  }));

  // 1 representative mesh per unique shader program (6 programs total) compiled once behind loading cover
  const warmupMeshes = [arcs[0].mesh, beams[0].mesh, seals[0].mesh, columns[0].mesh, partMesh, ribMesh];
  const preparation = prepare
    ? prepareModelShaders({ meshes: warmupMeshes }, { includeInstanceVariants: false, keepPrograms: false })
        .then(() => { ready = !disposed; })
        .catch(error => { if (!disposed && !scene.isDisposed) console.warn('[MoonForest 0.4] boss skill vfx preparation', error); })
    : Promise.resolve();

  const tmpRight = new Vector3();
  const tmpUp = new Vector3();
  const tmpDir = new Vector3();
  const tmpView = new Vector3();
  const tmpSide = new Vector3();

  let activeSlots = 0;
  const eyeAt = new Vector3(0, 6, -8);

  function setVec3Color(mat, name, arr) {
    // ShaderMaterial keeps the very object it is given. One shared Color3 here made every layer of every skill take the
    // colour set last (0.3 until 2026-12-22: rays, circles and slashes in one flat tone); each uniform now owns its colour.
    const own = mat.v03Tints ??= {};
    mat.setColor3(name, (own[name] ??= new Color3()).set(arr[0], arr[1], arr[2]));
  }

  function pickSlot(pool) {
    let oldest = pool[0];
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].active) return pool[i];
      if (pool[i].age / pool[i].dur > oldest.age / oldest.dur) oldest = pool[i];
    }
    return oldest;
  }

  function spawnArc({
    x = 0, y = 1.0, z = 0, yaw = 0, pitch = 0, roll = 0,
    radius = 1.8, width = 0.65, sweep = Math.PI * 1.15, twist = 0.15,
    dur = 0.42, spinRate = 0, intensity = 1.35, additive = false,
    deep, mid, core,
  }) {
    if (disposed || !ready) return null;
    const slot = pickSlot(arcs);
    if (!slot.active) activeSlots++;
    slot.active = true; slot.age = 0; slot.dur = dur; slot.rush = 1; slot.spinRate = spinRate;
    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.set(pitch, yaw, roll);
    slot.mat.alphaMode = additive ? Constants.ALPHA_ADD : Constants.ALPHA_COMBINE;
    slot.mat.setFloat('uProgress', 0);
    slot.mat.setFloat('uRadius', radius);
    slot.mat.setFloat('uWidth', width);
    slot.mat.setFloat('uSweep', sweep);
    slot.mat.setFloat('uTwist', twist);
    slot.mat.setFloat('uIntensity', intensity);
    slot.mat.setFloat('uArcLen', Math.max(1, radius * sweep));
    setVec3Color(slot.mat, 'uDeep', deep);
    setVec3Color(slot.mat, 'uMid', mid);
    setVec3Color(slot.mat, 'uCore', core);
    slot.mesh.setEnabled(true);
    return slot;
  }

  function spawnBeam({
    x = 0, y = 1.1, z = 0, yaw = 0, pitch = 0,
    radius = 0.42, length = 9.5, dur = 0.65, ray = 1, additive = false,
    deep, mid, core,
  }) {
    if (disposed || !ready) return null;
    const slot = pickSlot(beams);
    if (!slot.active) activeSlots++;
    slot.active = true; slot.age = 0; slot.dur = dur; slot.rush = 1;
    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.set(pitch, yaw, 0);
    slot.mat.setFloat('uProgress', 0);
    slot.mat.setFloat('uRadius', radius);
    slot.mat.setFloat('uLength', length);
    slot.mat.setFloat('uRay', ray);
    slot.mat.alphaMode = additive ? Constants.ALPHA_ADD : Constants.ALPHA_COMBINE;
    slot.mat.setFloat('uTime', simTime);
    slot.mat.setVector3('uEye', eyeAt);
    setVec3Color(slot.mat, 'uDeep', deep);
    setVec3Color(slot.mat, 'uMid', mid);
    setVec3Color(slot.mat, 'uCore', core);
    slot.mesh.setEnabled(true);
    return slot;
  }

  // An upright circle turned edge-on to the eye is a line, and the ray came out of nothing (user 2026-12-28): it turns to the eye so far that
  // about half its width is seen.
  const EDGE_ON = 58 * Math.PI / 180;
  function towardEye(x, z, yaw) {
    const eye = scene.activeCamera?.globalPosition;
    if (!eye) return yaw;
    let off = Math.atan2(eye.x - x, eye.z - z) - yaw;
    off = Math.atan2(Math.sin(off), Math.cos(off));
    const back = Math.abs(off) > Math.PI / 2;
    if (back) off -= Math.sign(off) * Math.PI;
    return yaw + (Math.abs(off) > EDGE_ON ? Math.sign(off) * (Math.abs(off) - EDGE_ON) : 0);
  }
  // The circles a ray is cast from: they stand, whole, from the first sign until the ray has burnt out. charge, ground: of the saint, of the witch.
  const RAY_CIRCLES = [{ charge: null, ground: null }, { charge: null, ground: null }];
  const WHOLE = 0.10, FADES = 0.74;
  const handOver = (slot, next) => {
    if (slot?.active && slot !== next && slot.owner === RAY_CIRCLES) { slot.age = slot.dur; slot.owner = null; }
    return null;
  };

  function spawnSeal({
    x = 0, y = 0, z = 0, radius = 2.4, dur = 1.6, kind = 0, sides = 3,
    pitch = 0, yaw = 0, rotSpeed = 0, additive = false,
    deep, mid, core, accent = mid,
  }) {
    if (disposed || !ready) return null;
    const slot = pickSlot(seals);
    if (!slot.active) activeSlots++;
    slot.active = true; slot.age = 0; slot.dur = dur; slot.rush = 1; slot.rotSpeed = rotSpeed; slot.owner = null;
    let placedY = y;
    // What lies on the ground for long lies under the warning of the next blow.
    slot.mesh.alphaIndex = kind === 1 ? 10 : Number.MAX_VALUE;
    slot.leans = false;
    if (pitch === 0) {
      const y0 = floorAt(x, z, y), { gx, gz, up } = layOnFloor(x, z, radius, y0), slope = Math.hypot(gx, gz);
      placedY = y0 + up + 0.055;
      if (slope > 1e-4) {
        const half = Math.atan(slope) / 2, s = Math.sin(half) / slope;
        slot.leans = true; slot.tx = -gz * s; slot.tz = gx * s; slot.tw = Math.cos(half);
      }
    }
    slot.mesh.position.set(x, placedY, z);
    slot.mesh.scaling.set(radius, 1, radius);
    slot.mesh.rotation.set(pitch, yaw, 0);
    slot.mesh.rotationQuaternion = slot.leans ? slot.quat : null;
    turnSeal(slot, yaw);
    slot.mat.alphaMode = additive ? Constants.ALPHA_ADD : Constants.ALPHA_COMBINE;
    slot.mat.setFloat('uProgress', 0);
    slot.mat.setFloat('uTime', simTime);
    slot.mat.setFloat('uKind', kind);
    slot.mat.setFloat('uSides', sides);
    setVec3Color(slot.mat, 'uDeep', deep);
    setVec3Color(slot.mat, 'uMid', mid);
    setVec3Color(slot.mat, 'uCore', core);
    setVec3Color(slot.mat, 'uAccent', accent);
    slot.mesh.setEnabled(true);
    return slot;
  }

  function spawnColumn({
    x = 0, y = 0, z = 0, radius = 1.4, height = 2.4, dur = 1.4, kind = 0,
    rotSpeed = 0.6, additive = false, deep, mid, core, accent = mid,
  }) {
    if (disposed || !ready) return null;
    const isCard = kind >= 3;
    let slot;
    if (isCard) {
      slot = columns[COL_CAP - 1];
    } else {
      slot = columns[0];
      for (let i = 0; i < COL_CAP - 1; i++) {
        if (!columns[i].active) { slot = columns[i]; break; }
        if (columns[i].age / columns[i].dur > slot.age / slot.dur) slot = columns[i];
      }
    }
    if (!slot.active) activeSlots++;
    slot.active = true; slot.age = 0; slot.dur = dur; slot.rush = 1; slot.rotSpeed = rotSpeed;
    slot.mesh.position.set(x, floorAt(x, z, y) + (isCard ? 0.14 : 0.03), z);
    slot.mesh.rotation.set(0, 0, 0);
    slot.mat.alphaMode = additive ? Constants.ALPHA_ADD : Constants.ALPHA_COMBINE;
    slot.mat.setFloat('uProgress', 0);
    slot.mat.setFloat('uTime', simTime);
    slot.mat.setFloat('uRadius', radius);
    slot.mat.setFloat('uHeight', height);
    slot.mat.setFloat('uKind', kind);
    setVec3Color(slot.mat, 'uDeep', deep);
    setVec3Color(slot.mat, 'uMid', mid);
    setVec3Color(slot.mat, 'uCore', core);
    setVec3Color(slot.mat, 'uAccent', accent);
    slot.mesh.setEnabled(true);
    return slot;
  }

  function spawnParticle(cfg) {
    if (disposed || !ready) return;
    const p = particles[partCursor];
    partCursor = (partCursor + 1) % PART_CAP;
    if (!p.active) activeParticleCount++;
    p.active = true; p.age = 0;
    p.dur = cfg.dur ?? 0.65;
    p.mode = cfg.mode ?? 2;
    p.px = cfg.x ?? 0; p.py = cfg.y ?? 0.5; p.pz = cfg.z ?? 0;
    p.vx = cfg.vx ?? 0; p.vy = cfg.vy ?? 1; p.vz = cfg.vz ?? 0;
    p.grav = cfg.grav ?? -5.5;
    p.drag = cfg.drag ?? 1.8;
    p.size = cfg.size ?? 0.14;
    p.swirl = cfg.swirl ?? 0;
    p.cx = cfg.cx ?? p.px; p.cz = cfg.cz ?? p.pz;
    const col = cfg.color ?? VFX_PALETTE.rewardGoldMid;
    p.r = col[0]; p.g = col[1]; p.b = col[2]; p.a = cfg.alpha ?? 1;
    p.bounce = !!cfg.bounce;
    p.hot = !!cfg.hot; p.stretch = cfg.stretch ?? 1; p.spin = cfg.spin ?? 0; p.turn = cfg.turn ?? 0; p.rest = cfg.rest ?? 0.42; p.shape = cfg.shape ?? 0;
    p.floorY = (cfg.floorY !== undefined ? cfg.floorY : floorAt(p.px, p.pz, p.py - 0.5)) + 0.04;
  }

  function spawnRibbon(cfg) {
    if (disposed || !ready) return null;
    const slot = pickSlot(ribbons);
    if (!slot.active) activeSlots++;
    slot.active = true; slot.age = 0; slot.dur = cfg.dur ?? 0.85; slot.rush = 1;
    slot.ax = cfg.ax ?? 0; slot.ay = cfg.ay ?? 1; slot.az = cfg.az ?? 0;
    slot.bx = cfg.bx ?? 0; slot.by = cfg.by ?? 1; slot.bz = cfg.bz ?? 2;
    slot.width = cfg.width ?? 0.14;
    slot.sag = cfg.sag ?? 0.20;
    slot.spiral = cfg.spiral ?? 0.12;
    const col = cfg.color ?? VFX_PALETTE.rewardGoldMid;
    slot.r = col[0]; slot.g = col[1]; slot.b = col[2]; slot.a = cfg.alpha ?? 0.95;
    return slot;
  }

  function reset() {
    for (let i = 0; i < arcs.length; i++) { arcs[i].active = false; arcs[i].mesh.setEnabled(false); }
    for (let i = 0; i < beams.length; i++) { beams[i].active = false; beams[i].mesh.setEnabled(false); }
    for (let i = 0; i < seals.length; i++) { seals[i].active = false; seals[i].mesh.setEnabled(false); }
    for (let i = 0; i < columns.length; i++) { columns[i].active = false; columns[i].mesh.setEnabled(false); }
    for (let i = 0; i < particles.length; i++) particles[i].active = false;
    for (let i = 0; i < ribbons.length; i++) ribbons[i].active = false;
    partMesh.setEnabled(false);
    ribMesh.setEnabled(false);
    activeParticleCount = 0;
    activeSlots = 0;
  }

  // The fight is over: what is still shown runs through the rest of its own fade within `seconds` (a mire laid for ten
  // seconds lay on through the witch's turn and her fall). Shorter ones and the dust end by themselves.
  const HELD = [arcs, beams, seals, columns, ribbons];
  function settle(seconds = 0.45) {
    for (const pool of HELD) for (let i = 0; i < pool.length; i++) {
      const slot = pool[i], left = slot.dur - slot.age;
      if (slot.active && left > seconds) slot.rush = Math.max(slot.rush, left / seconds);
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    scene.onDisposeObservable?.remove(disposeObserver);
    reset();
    for (let i = 0; i < ownedMeshes.length; i++) ownedMeshes[i].dispose();
    for (let i = 0; i < ownedMaterials.length; i++) ownedMaterials[i].dispose();
    releaseRuneStrip(scene);
    releaseVfxAtlas(scene);
  }
  const disposeObserver = scene.onDisposeObservable?.addOnce(dispose) ?? null;
  // One request for every puff of shadowWisp(): spawnParticle copies it.
  const spark = { mode: 3, grav: -12, drag: 1.3, size: 0.015, dur: 0.3, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, color: VFX_PALETTE.coreWarm, alpha: 0.98, bounce: true, floorY: 0, stretch: 1, hot: true };
  const shard = { mode: 4, grav: -15, drag: 0.5, size: 0.05, dur: 1.1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, color: SHARD_STEEL, alpha: 1, bounce: true, floorY: 0, spin: 0, turn: 0, rest: 0.20, shape: 0 };
  const bank = { mode: 5, grav: 0, drag: 2.6, size: 0.5, dur: 0.9, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, color: SHARD_DUST, alpha: 1, floorY: 0, shape: 0 };
  const heading = { x: 0, y: 0, z: 0 }, hour = { r: 1, g: 1, b: 1 }, plate = [0, 0, 0], bone3 = [0, 0, 0], dust3 = [0, 0, 0];
  const lit = (paint, out) => { out[0] = paint[0] * hour.r; out[1] = paint[1] * hour.g; out[2] = paint[2] * hour.b; return out; };
  // The one way steel throws its sparks: the way given, or to one side and up.
  function headingOf(way) {
    if (way && Number.isFinite(way.x) && Number.isFinite(way.y) && Number.isFinite(way.z)) { heading.x = way.x; heading.y = way.y; heading.z = way.z; return heading; }
    const a = Math.random() * TAU, up = 0.35 + Math.random() * 0.25, flat = Math.sqrt(1 - up * up);
    heading.x = Math.cos(a) * flat; heading.y = up; heading.z = Math.sin(a) * flat;
    return heading;
  }
  const wisp = { mode: 1, grav: 0.30, drag: 1.3, size: 0.2, dur: 0.8, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, color: VFX_PALETTE.sumiInk, alpha: 0.42, floorY: 0 };

  const api = {
    scene,
    warmupMeshes,
    preparation,
    get ready() { return ready && !disposed; },
    get active() { return !disposed && (activeSlots > 0 || activeParticleCount > 0); },
    reset,
    settle,

    // ========================================================================================
    // SWORDSMANSHIP & DOPPELGANGER CALLIGRAPHIC STEEL SPARKS (Replaces 24 legacy CreateBox!)
    // ========================================================================================
    // One spray, all of it to one side (way), as edges throw it: a dense fast heart, slow heavy drops round it. The sparks
    // are heavy, fall in an arc and hop once or twice on the ground while they cool.
    emitSteelSparks(origin, { count = 14, speedMul = 1.0, way = null } = {}) {
      if (!origin || !Number.isFinite(origin.x)) return;
      const fy = floorAt(origin.x, origin.z, origin.y - 1.0), d = headingOf(way), n = Math.min(46, Math.max(4, count | 0));
      // Two directions across the spray: level, and up over it.
      const flat = Math.sqrt(d.x * d.x + d.z * d.z) || 1, sx = -d.z / flat, sz = d.x / flat, ux = -d.x * d.y / flat, uy = flat, uz = -d.z * d.y / flat;
      for (let i = 0; i < n; i++) {
        // Three kinds: streaks off the heart of it, a crowd of small ones, and heavy drops that go down first and hop.
        const kind = i % 7 < 2 ? 0 : i % 7 < 5 ? 1 : 2, wide = kind === 0 ? 0.20 : kind === 1 ? 0.46 : 0.70;
        const a = (Math.random() + Math.random() - 1) * wide * 1.5, b = (Math.random() + Math.random() - 1) * wide - (kind === 2 ? 0.25 : 0);
        const spd = (kind === 0 ? 6.0 + Math.random() * 5.5 : kind === 1 ? 2.2 + Math.random() * 4.2 : 1.0 + Math.random() * 2.2) * speedMul;
        spark.x = origin.x; spark.y = origin.y; spark.z = origin.z;
        spark.vx = (d.x + sx * a + ux * b) * spd; spark.vy = (d.y + uy * b) * spd; spark.vz = (d.z + sz * a + uz * b) * spd;
        spark.size = kind === 0 ? 0.0060 + Math.random() * 0.0035 : kind === 1 ? 0.0042 + Math.random() * 0.0038 : 0.0070 + Math.random() * 0.0055;
        spark.stretch = 0.55 + Math.random() * 0.95;
        spark.dur = kind === 0 ? 0.26 + Math.random() * 0.24 : kind === 1 ? 0.34 + Math.random() * 0.46 : 0.75 + Math.random() * 0.50; spark.floorY = fy;
        spawnParticle(spark);
      }
    },

    swordParrySparks(origin, { clash = false, broken = false, guardBreak = false, blockOnly = false, way = null } = {}) {
      if (!origin || !Number.isFinite(origin.x)) return;
      // Her guard is beaten down: the sparks go the way her own blade was driven. No ring on the ground: red circles there
      // are the foe's warnings.
      if (guardBreak) { this.emitSteelSparks(origin, { count: 26, speedMul: 0.85, way }); return; }
      // A held guard: a few sparks. A perfect parry: the whole spray (2026-12-23: with a gold crescent round it, it looked
      // like a toy; the line and the thrown weapon are in hit-marks.js).
      this.emitSteelSparks(origin, { count: blockOnly ? 12 : broken || clash ? 44 : 38, speedMul: blockOnly ? 0.62 : broken ? 1.08 : 1, way });
    },

    // The posture of a foe breaks (its fissure: hit-marks.js rupture): dark pieces of plate and bone drop off the front of
    // the body, heavily, and dust runs out low to one side from under the knee that gives way.
    // toward: where she stands. side: 1 or -1, the side the dust runs to.
    postureShards(at, { toward = null, side = 1, height = 1.3, radius = 0.4, bone = false } = {}) {
      if (!at || !Number.isFinite(at.x) || !Number.isFinite(at.z)) return;
      const fy = floorAt(at.x, at.z, at.y);
      let fx = toward ? toward.x - at.x : 0, fz = toward ? toward.z - at.z : 1;
      const far = Math.sqrt(fx * fx + fz * fz) || 1; fx /= far; fz /= far;
      const rx = fz * side, rz = -fx * side;
      earthLight(scene, hour); lit(SHARD_STEEL, plate); lit(SHARD_BONE, bone3); bank.color = lit(SHARD_DUST, dust3);
      for (let i = 0; i < 16; i++) {
        const across = (Math.random() - 0.5) * 1.5, big = i % 4 === 0, spd = 0.5 + Math.random() * 1.5;
        shard.x = at.x + fx * radius * 0.85 + rx * across * radius; shard.z = at.z + fz * radius * 0.85 + rz * across * radius;
        shard.y = fy + height * (0.48 + Math.random() * 0.42);
        shard.vx = fx * spd + rx * (across * 1.1 + 0.25); shard.vz = fz * spd + rz * (across * 1.1 + 0.25); shard.vy = 0.2 + Math.random() * 1.3;
        shard.size = big ? 0.070 + Math.random() * 0.035 : 0.028 + Math.random() * 0.034;
        shard.dur = 0.95 + Math.random() * 0.45; shard.spin = (Math.random() - 0.5) * 17; shard.turn = Math.random() * TAU;
        shard.shape = i % 6; shard.color = (i % 3 === 0) === bone ? plate : bone3; shard.floorY = fy + shard.size * 0.35;
        spawnParticle(shard);
      }
      for (let i = 0; i < 4; i++) {
        const out = i / 3, spd = 0.7 + out * 2.0;
        bank.x = at.x + fx * radius * 0.5 + rx * radius * (0.1 + out * 0.9); bank.z = at.z + fz * radius * 0.5 + rz * radius * (0.1 + out * 0.9); bank.y = fy;
        bank.vx = rx * spd + fx * (0.3 + Math.random() * 0.5); bank.vz = rz * spd + fz * (0.3 + Math.random() * 0.5);
        bank.size = (0.30 + 0.28 * Math.random()) * (1.1 - out * 0.35); bank.dur = 0.80 + Math.random() * 0.45; bank.shape = i; bank.floorY = fy; spawnParticle(bank);
      }
    },

    // A puff of thin ink off the edge of a shadow figure (ink-shadow-look.js), called many times a second:
    // the dust's own pool and draw, and no object per call.
    shadowWisp(x, y, z, vx = 0, vz = 0) {
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
      wisp.x = x; wisp.y = y; wisp.z = z; wisp.vx = vx; wisp.vz = vz;
      wisp.vy = 0.16 + Math.random() * 0.22;
      wisp.size = 0.15 + Math.random() * 0.12; wisp.dur = 0.60 + Math.random() * 0.40;
      wisp.floorY = y - 3;
      spawnParticle(wisp);
    },

    wrestleBurst(origin) {
      if (!origin || !Number.isFinite(origin.x)) return;
      const th = BOSS_SKILL_THEMES.guardianBear;
      const fy = floorAt(origin.x, origin.z, origin.y);
      spawnArc({
        x: origin.x, y: fy + 0.14, z: origin.z, yaw: 0, pitch: 0, roll: 0,
        radius: 1.45, width: 0.34, sweep: TAU * 0.96, dur: 0.38, spinRate: 2.0,
        intensity: 1.3, deep: th.deep, mid: th.mid, core: th.core,
      });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU, spd = 2.2 + Math.random() * 2.5;
        spawnParticle({
          x: origin.x, y: fy + 0.2, z: origin.z,
          vx: Math.cos(a) * spd, vy: 0.9 + Math.random() * 1.4, vz: Math.sin(a) * spd,
          mode: i % 2 ? 1 : 2, grav: i % 2 ? -1.4 : -8.0, size: i % 2 ? 0.30 : 0.09,
          dur: 0.45, color: i % 2 ? VFX_PALETTE.dustPlains : th.core, bounce: !(i % 2), floorY: fy,
        });
      }
    },

    // ========================================================================================
    // 1. ALPHA WOLF / WOLVES / FOX / BOAR
    // ========================================================================================
    wolfClawLunge(pos, dirYaw, scale = 1.0) {
      if (!pos) return;
      const th = BOSS_SKILL_THEMES.alphaWolf;
      const fy = floorAt(pos.x, pos.z, pos.y);
      const clawRange = scale >= 0.85 ? 1 : 0;
      for (let i = -clawRange; i <= clawRange; i++) {
        spawnArc({
          x: pos.x + Math.sin(dirYaw) * 1.1 * scale, y: fy + (1.05 + i * 0.28) * scale, z: pos.z + Math.cos(dirYaw) * 1.1 * scale,
          yaw: dirYaw, pitch: 0.18 + i * 0.10, roll: -0.42 + i * 0.08,
          radius: (1.95 + Math.abs(i) * 0.12) * scale, width: (i === 0 ? 0.42 : 0.28) * scale, sweep: Math.PI * 0.88,
          twist: 0.22, dur: 0.40 + Math.abs(i) * 0.05, intensity: i === 0 ? 1.55 : 1.25,
          deep: th.deep, mid: th.mid, core: th.core,
        });
      }
      const pCount = scale >= 0.85 ? 16 : 8;
      for (let i = 0; i < pCount; i++) {
        const a = dirYaw + Math.PI + (Math.random() - 0.5) * 1.4, spd = (2.4 + Math.random() * 4.0) * scale;
        spawnParticle({
          x: pos.x, y: fy + 0.18, z: pos.z,
          vx: Math.sin(a) * spd, vy: (0.8 + Math.random() * 2.0) * scale, vz: Math.cos(a) * spd,
          mode: i < pCount * 0.6 ? 2 : 1, size: (i < pCount * 0.6 ? 0.11 : 0.32) * scale, dur: 0.50 + Math.random() * 0.25,
          color: i < pCount * 0.6 ? th.mid : VFX_PALETTE.dustPlains, bounce: i < pCount * 0.6, floorY: fy,
        });
      }
    },

    wolfFangBite(pos, dirYaw, scale = 1.0) {
      if (!pos) return;
      const th = BOSS_SKILL_THEMES.alphaWolf;
      const fy = floorAt(pos.x, pos.z, pos.y);
      const fx = Math.sin(dirYaw), fz = Math.cos(dirYaw);
      const tx = pos.x + fx * 1.55 * scale, tz = pos.z + fz * 1.55 * scale;
      spawnArc({ x: tx, y: fy + 1.15 * scale, z: tz, yaw: dirYaw, pitch: 0.55, roll: 0.58, radius: 1.15 * scale, width: 0.46 * scale, sweep: Math.PI * 0.72, dur: 0.36, intensity: 1.55, deep: th.deep, mid: th.mid, core: th.core });
      spawnArc({ x: tx, y: fy + 0.92 * scale, z: tz, yaw: dirYaw, pitch: -0.52, roll: -0.58, radius: 1.15 * scale, width: 0.46 * scale, sweep: Math.PI * 0.72, dur: 0.38, intensity: 1.50, deep: th.deep, mid: th.mid, core: th.core });
      if (scale >= 0.85) {
        spawnSeal({ x: tx, y: fy, z: tz, radius: 1.85, dur: 0.72, kind: 2, deep: th.deep, mid: th.mid, core: th.core });
      }
      const n = scale >= 0.85 ? 14 : 7;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, spd = (2.4 + Math.random() * 3.8) * scale;
        spawnParticle({ x: tx, y: fy + 0.95 * scale, z: tz, vx: Math.cos(a) * spd, vy: 1.4 + Math.random() * 2.6, vz: Math.sin(a) * spd, mode: 2, size: 0.11 * scale, dur: 0.45, color: i % 3 === 0 ? th.core : th.mid, bounce: true, floorY: fy });
      }
    },

    wolfHowlWave(pos, headPos, scale = 1.0) {
      if (!pos) return;
      const th = BOSS_SKILL_THEMES.alphaWolf;
      const fy = floorAt(pos.x, pos.z, pos.y);
      const hx = headPos?.x ?? pos.x, hy = headPos?.y ?? (fy + 1.75 * scale), hz = headPos?.z ?? pos.z;
      spawnArc({ x: pos.x, y: fy + 0.12, z: pos.z, yaw: 0, pitch: 0, roll: 0, radius: 3.4 * scale, width: 0.45 * scale, sweep: TAU * 0.98, dur: 0.95, spinRate: 1.6, intensity: 1.35, deep: th.deep, mid: th.mid, core: th.core });
      spawnArc({ x: hx, y: hy, z: hz, yaw: 0, pitch: 0, roll: 0, radius: 1.65 * scale, width: 0.34 * scale, sweep: TAU * 0.96, dur: 0.58, spinRate: 2.4, intensity: 1.4, deep: th.deep, mid: th.mid, core: th.core });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        spawnParticle({ x: hx, y: hy, z: hz, vx: Math.cos(a) * 3.4 * scale, vy: (Math.random() - 0.3) * 1.4, vz: Math.sin(a) * 3.4 * scale, mode: 2, grav: -0.5, size: 0.10 * scale, dur: 0.5, color: th.mid, floorY: fy });
      }
    },

    boarChargeImpact(pos, dirYaw, scale = 0.72) {
      if (!pos) return;
      const th = BOSS_SKILL_THEMES.guardianBear;
      const fy = floorAt(pos.x, pos.z, pos.y);
      const fx = Math.sin(dirYaw), fz = Math.cos(dirYaw);
      spawnArc({ x: pos.x + fx * 0.9, y: fy + 0.65, z: pos.z + fz * 0.9, yaw: dirYaw, pitch: 0.16, roll: 0, radius: 1.35 * scale, width: 0.55 * scale, sweep: Math.PI * 0.82, dur: 0.40, intensity: 1.4, deep: th.deep, mid: th.mid, core: th.core });
      for (let i = 0; i < 12; i++) {
        const spread = (Math.random() - 0.5) * 1.1, spd = 2.8 + Math.random() * 3.8, a = dirYaw + spread;
        spawnParticle({ x: pos.x + fx * 0.7, y: fy + 0.25, z: pos.z + fz * 0.7, vx: Math.sin(a) * spd, vy: 0.9 + Math.random() * 1.8, vz: Math.cos(a) * spd, mode: i < 6 ? 2 : 1, grav: i < 6 ? -7.5 : -1.2, size: i < 6 ? 0.10 : 0.30, dur: 0.52, color: i < 6 ? th.mid : VFX_PALETTE.dustPlains, bounce: i < 6, floorY: fy });
      }
    },

    // ========================================================================================
    // 2. GUARDIAN BEAR (Tectonic Earth Fissures + 360 Cyclone + Fist Shockwave)
    // ========================================================================================
    bearGroundSlam(pos) {
      if (!pos) return;
      const th = BOSS_SKILL_THEMES.guardianBear;
      const fy = floorAt(pos.x, pos.z, pos.y);
      spawnSeal({ x: pos.x, y: fy, z: pos.z, radius: 4.4, dur: 1.75, kind: 2, deep: th.deep, mid: th.mid, core: th.core });
      spawnArc({ x: pos.x, y: fy + 0.16, z: pos.z, yaw: 0, pitch: 0, roll: 0, radius: 3.5, width: 0.55, sweep: TAU * 0.98, dur: 0.72, spinRate: 1.1, intensity: 1.4, deep: th.deep, mid: th.mid, core: th.core });
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * TAU, rad = 0.6 + Math.random() * 1.4, spd = 2.4 + Math.random() * 4.4;
        const isDust = i >= 14;
        spawnParticle({
          x: pos.x + Math.cos(a) * rad, y: fy + 0.14, z: pos.z + Math.sin(a) * rad,
          vx: Math.cos(a) * spd * (isDust ? 0.75 : 1.0), vy: isDust ? (1.4 + Math.random() * 1.8) : (3.6 + Math.random() * 3.0), vz: Math.sin(a) * spd * (isDust ? 0.75 : 1.0),
          mode: isDust ? 1 : 2, grav: isDust ? -1.4 : -9.5, size: isDust ? 0.46 : 0.14, dur: isDust ? 0.92 : 0.65,
          color: isDust ? VFX_PALETTE.dustPlains : (i % 3 === 0 ? th.core : th.mid), bounce: !isDust, floorY: fy,
        });
      }
    },

    bearSpinCyclone(pos, dirYaw) {
      if (!pos) return;
      const th = BOSS_SKILL_THEMES.guardianBear;
      const fy = floorAt(pos.x, pos.z, pos.y);
      spawnArc({ x: pos.x, y: fy + 1.35, z: pos.z, yaw: dirYaw, pitch: 0.06, roll: 0.08, radius: 2.75, width: 0.92, sweep: TAU * 0.94, twist: 0.18, dur: 0.68, spinRate: 4.6, intensity: 1.45, deep: th.deep, mid: th.mid, core: th.core });
      spawnArc({ x: pos.x, y: fy + 0.75, z: pos.z, yaw: dirYaw + Math.PI, pitch: -0.08, roll: -0.08, radius: 2.45, width: 0.65, sweep: TAU * 0.88, twist: -0.15, dur: 0.74, spinRate: 5.2, intensity: 1.25, deep: th.deep, mid: th.mid, core: th.core });
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        spawnParticle({ x: pos.x + Math.cos(a) * 2.4, y: fy + 0.35 + (i % 3) * 0.35, z: pos.z + Math.sin(a) * 2.4, vx: -Math.sin(a) * 4.5, vy: 1.2 + Math.random() * 1.8, vz: Math.cos(a) * 4.5, mode: i % 2 ? 2 : 1, size: i % 2 ? 0.12 : 0.34, dur: 0.62, color: i % 2 ? th.mid : VFX_PALETTE.dustPlains, floorY: fy });
      }
    },

    bearFistShock(pos, dirYaw) {
      if (!pos) return;
      const th = BOSS_SKILL_THEMES.guardianBear;
      const fy = floorAt(pos.x, pos.z, pos.y);
      const fx = Math.sin(dirYaw), fz = Math.cos(dirYaw);
      spawnArc({ x: pos.x + fx * 1.4, y: fy + 1.35, z: pos.z + fz * 1.4, yaw: dirYaw, pitch: 0.25, roll: 0.2, radius: 1.85, width: 0.78, sweep: Math.PI * 0.82, dur: 0.44, intensity: 1.5, deep: th.deep, mid: th.mid, core: th.core });
      for (let i = 0; i < 14; i++) {
        const spread = (Math.random() - 0.5) * 0.85, spd = 4.0 + Math.random() * 5.0, a = dirYaw + spread;
        spawnParticle({ x: pos.x + fx * 1.2, y: fy + 1.25, z: pos.z + fz * 1.2, vx: Math.sin(a) * spd, vy: 0.6 + Math.random() * 1.8, vz: Math.cos(a) * spd, mode: i < 9 ? 2 : 1, size: i < 9 ? 0.12 : 0.30, dur: 0.48, color: i < 9 ? th.mid : VFX_PALETTE.dustPlains, floorY: fy });
      }
    },

    // ========================================================================================
    // 3. FALLEN SAINT ELENA (1P) & MOURNING WITCH ELENA (2P)
    // ========================================================================================
    // The circle under her; before her the upright one only when a ray comes out of it: for every other spell it hid her body with nothing
    // to show for it (user 2026-12-28), and so did the wall of standing runes round her, which is gone.
    elenaCastAura(pos, isWitch = false, dirYaw = 0, { dur = 1.45, ray = false } = {}) {
      if (!pos) return;
      const th = isWitch ? BOSS_SKILL_THEMES.elenaWitch : BOSS_SKILL_THEMES.elenaSaint;
      const fy = floorAt(pos.x, pos.z, pos.y);
      const scale = isWitch ? 1.85 : 1.05;
      const sides = isWitch ? 4 : 3;
      const acc = isWitch ? th.crimson : th.accent;
      const fx = Math.sin(dirYaw), fz = Math.cos(dirYaw);
      const at = isWitch ? CAST_CIRCLE.witch : CAST_CIRCLE.saint;
      const own = RAY_CIRCLES[isWitch ? 1 : 0], stands = ray ? dur / FADES : dur;
      handOver(own.ground); handOver(own.charge); own.ground = own.charge = null;
      const under = spawnSeal({ x: pos.x, y: fy, z: pos.z, radius: isWitch ? 4.4 : 2.5, dur: stands, kind: 0, sides, deep: th.deep, mid: th.mid, core: th.core, accent: acc });
      if (ray) {
        const cx = pos.x + fx * at.ahead, cz = pos.z + fz * at.ahead;
        const before = spawnSeal({ x: cx, y: fy + at.up, z: cz, radius: at.radius, dur: stands, kind: 0, sides, pitch: Math.PI * 0.5, yaw: towardEye(cx, cz, dirYaw), deep: th.deep, mid: acc, core: th.core, accent: th.mid });
        if (under) { under.owner = RAY_CIRCLES; own.ground = under; }
        if (before) { before.owner = RAY_CIRCLES; own.charge = before; }
      }
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU, r = (isWitch ? 3.2 : 0.85) + Math.random() * 0.55 * scale;
        spawnParticle({
          x: pos.x + Math.cos(a) * r, y: fy + 0.18, z: pos.z + Math.sin(a) * r,
          vx: 0, vy: 1.2 + Math.random() * 1.2, vz: 0, grav: 0.15, drag: 0.4, swirl: 2.3, cx: pos.x, cz: pos.z,
          mode: 0, size: 0.10 * scale, dur: Math.min(1.35, dur * 0.85), color: i % 3 === 0 ? acc : th.mid, floorY: fy,
        });
      }
    },

    // hand: where her great hand is; its light runs into the circle, and the ray comes out of the circle.
    // stop: where a blade or a shield has met it. It ends there and goes by on both sides in tongues; it is not seen to go through her
    // who holds it off (user 2026-12-28: "그냥 맞는거 처럼 보임").
    elenaDeathRay(origin, dirYaw, isWitch = false, { casterPos = null, spawnGround = true, length = null, radius = null, hand = null, stop = null } = {}) {
      if (!origin) return;
      const th = isWitch ? BOSS_SKILL_THEMES.elenaWitch : BOSS_SKILL_THEMES.elenaSaint;
      const len = Number.isFinite(length) && length > 0 ? length : (isWitch ? 11.5 : 9.5);
      const rad = Number.isFinite(radius) && radius > 0 ? radius : (isWitch ? 0.46 : 0.32);
      const sides = isWitch ? 4 : 3;
      const acc = isWitch ? th.crimson : th.accent;
      const fx = Math.sin(dirYaw), fz = Math.cos(dirYaw);
      const gx = casterPos ? casterPos.x : origin.x;
      const gz = casterPos ? casterPos.z : origin.z;
      const fy = floorAt(gx, gz, casterPos?.y ?? (origin.y - 1.1));
      const at = isWitch ? CAST_CIRCLE.witch : CAST_CIRCLE.saint;
      // A wall close before her: the circle keeps before it, with some ray left.
      const muzzleDist = Math.min(at.ahead, Math.max(0.72, len - 1.2));
      const mx = origin.x + fx * muzzleDist, my = isWitch ? fy + at.up : origin.y;
      const mz = origin.z + fz * muzzleDist;
      const held = stop ? (stop.x - mx) * fx + (stop.z - mz) * fz : 0, met = held > 0.7;
      const beamLen = met ? held : Math.max(1.0, len - muzzleDist);
      const ex = met ? stop.x : mx + fx * beamLen, ez = met ? stop.z : mz + fz * beamLen, ground0 = floorAt(ex, ez, fy), ey = met ? stop.y : ground0;
      // From the height of her hand down to where it strikes; hers of before goes level.
      const drop = met ? my - ey : isWitch ? Math.max(0, my - ey - rad * 1.05) : 0, pitch = Math.atan2(drop, beamLen);
      // The ray takes over the circle it was charged in, whole as it stands, and it stays until the ray is out.
      const own = RAY_CIRCLES[isWitch ? 1 : 0], burns = isWitch ? 0.68 : 0.56;
      own.charge = handOver(own.charge);
      const circle = spawnSeal({
        x: mx, y: my, z: mz,
        radius: at.radius, dur: (burns + 0.06) / (FADES - WHOLE), kind: 0, sides,
        pitch: Math.PI * 0.5, yaw: towardEye(mx, mz, dirYaw), additive: false,
        deep: th.deep, mid: th.mid, core: th.core, accent: acc,
      });
      if (circle) circle.age = circle.dur * WHOLE;
      if (spawnGround) {
        // Three shots of the repeated ray long.
        const under = spawnSeal({
          x: gx, y: fy, z: gz,
          radius: isWitch ? 4.4 : 2.5, dur: (isWitch ? 1.55 : burns + 0.06) / (FADES - WHOLE), kind: 0, sides,
          deep: th.deep, mid: th.mid, core: th.core, accent: acc,
        });
        handOver(own.ground, under); own.ground = under;
        if (under) { under.age = under.dur * WHOLE; under.owner = RAY_CIRCLES; }
      }
      spawnBeam({ x: mx + fx * 0.06, y: my, z: mz + fz * 0.06, yaw: dirYaw, pitch, radius: rad, length: Math.hypot(beamLen, drop), dur: isWitch ? 0.68 : 0.56, deep: th.deep, mid: th.mid, core: th.core });
      if (hand && Number.isFinite(hand.x)) for (let i = 0; i < 3; i++) spawnRibbon({ ax: hand.x, ay: hand.y, az: hand.z, bx: mx, by: my, bz: mz, width: 0.12 - i * 0.03, sag: 0.05, spiral: (i % 2 ? -1 : 1) * (0.06 + i * 0.05), dur: 0.5, color: i === 1 ? acc : i ? th.core : th.mid });
      if (met) {
        const big = isWitch ? 1.5 : 1;
        for (let i = 0; i < 8; i++) {
          const side = i % 2 ? -1 : 1, k = i >> 1, a = 0.42 + 0.24 * k + Math.random() * 0.1, L = (2.3 + Math.random() * 1.1) * big, c = Math.cos(a) * L, w = Math.sin(a) * L * side;
          const tx = ex + fx * c - fz * w, tz = ez + fz * c + fx * w;
          spawnRibbon({ ax: ex, ay: ey, az: ez, bx: tx, by: Math.max(ground0 + 0.12, ey + [1.0, 0.25, -0.45, -1.0][k] * big), bz: tz, width: (0.24 - 0.035 * k) * big, sag: 0.12, spiral: 0.02, dur: 0.38 + 0.05 * k, color: k === 0 ? th.core : k === 2 ? acc : th.mid });
        }
        for (let i = 0; i < 18; i++) {
          const a = (i % 2 ? -1 : 1) * (0.5 + Math.random() * 1.0), v = 5 + Math.random() * 5;
          spawnParticle({ x: ex, y: ey, z: ez, vx: (fx * Math.cos(a) - fz * Math.sin(a)) * v, vy: (Math.random() - 0.25) * 5, vz: (fz * Math.cos(a) + fx * Math.sin(a)) * v, mode: 2, grav: -7, size: 0.12, dur: 0.5, color: i % 3 ? th.core : acc, bounce: true, floorY: ground0 });
        }
      } else {
        spawnSeal({ x: ex, y: ey, z: ez, radius: rad * (isWitch ? 6.4 : 6.0), dur: 0.95, kind: 4, deep: th.deep, mid: th.mid, core: th.core });
        for (let i = 0; i < 10; i++) {
          const a = Math.random() * TAU, spd = 2.2 + Math.random() * 3.4;
          spawnParticle({ x: ex, y: ey + 0.3, z: ez, vx: Math.cos(a) * spd - fx * 1.2, vy: 1.8 + Math.random() * 3, vz: Math.sin(a) * spd - fz * 1.2, mode: i % 3 ? 2 : 0, grav: -9, size: i % 3 ? 0.13 : 0.17, dur: 0.6, color: i % 3 ? (i % 2 ? th.core : acc) : th.mid, bounce: true, floorY: ey });
        }
      }
      for (let i = 0; i < 16; i++) {
        const d = 0.4 + (i / 16) * (beamLen * 0.85), side = (Math.random() - 0.5) * 0.75;
        spawnParticle({
          x: mx + fx * d - fz * side, y: origin.y + (Math.random() - 0.5) * 0.42, z: mz + fz * d + fx * side,
          vx: fx * 3.6 + (Math.random() - 0.5) * 1.4, vy: (Math.random() - 0.3) * 1.2, vz: fz * 3.6 + (Math.random() - 0.5) * 1.4,
          mode: 2, grav: -0.6, size: 0.10, dur: 0.44, color: i % 3 === 0 ? th.core : (i % 2 ? th.mid : acc), floorY: fy,
        });
      }
    },

    poisonMireSkill(targetPos, radius = 2.2, themeKey = 'shaman', { dur = 2.8 } = {}) {
      if (!targetPos) return;
      const th = BOSS_SKILL_THEMES.shaman;
      const fy = floorAt(targetPos.x, targetPos.z, targetPos.y);
      const sides = themeKey === 'elena' ? 3 : 5;
      spawnSeal({ x: targetPos.x, y: fy, z: targetPos.z, radius, dur, kind: 1, sides, deep: th.deep, mid: th.mid, core: th.core, accent: th.accent });
      for (let i = 0; i < 18; i++) {
        const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * radius * 0.76;
        spawnParticle({
          x: targetPos.x + Math.cos(a) * r, y: fy + 0.12, z: targetPos.z + Math.sin(a) * r,
          vx: (Math.random() - 0.5) * 0.45, vy: 0.7 + Math.random() * 1.15, vz: (Math.random() - 0.5) * 0.45,
          mode: i % 3 === 0 ? 0 : 1, grav: 0.22, drag: 0.6, size: i % 3 === 0 ? 0.11 : 0.32, dur: 1.15 + Math.random() * 0.65,
          color: i % 4 === 0 ? th.accent : th.mid, alpha: 0.82, floorY: fy,
        });
      }
    },

    // The mire while it stands: bubbles that swell and burst, a wisp now and then.
    mireBreath(at, radius) {
      if (!at) return;
      const th = BOSS_SKILL_THEMES.shaman, a = Math.random() * TAU, r = Math.sqrt(Math.random()) * radius * 0.8, x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r, fy = floorAt(x, z, at.y);
      spawnParticle({ x, y: fy + 0.1, z, vx: 0, vy: 0.55, vz: 0, mode: 1, grav: 0.25, drag: 0.4, size: 0.36, dur: 1.5, color: th.mid, alpha: 0.62, floorY: fy });
      for (let i = 0; i < 4; i++) {
        const b = Math.random() * TAU, spd = 0.7 + Math.random() * 0.9;
        spawnParticle({ x, y: fy + 0.12, z, vx: Math.cos(b) * spd, vy: 1.5 + Math.random() * 1.1, vz: Math.sin(b) * spd, mode: 0, grav: -5.2, size: 0.075, dur: 0.6, color: i % 2 ? th.core : th.mid, floorY: fy });
      }
    },

    witchInfernalHands(targetPos, radius = 2.6, { claws = true } = {}) {
      if (!targetPos) return;
      const th = BOSS_SKILL_THEMES.elenaWitch;
      const fy = floorAt(targetPos.x, targetPos.z, targetPos.y);
      spawnSeal({ x: targetPos.x, y: fy, z: targetPos.z, radius: radius * 1.15, dur: 1.55, kind: 0, sides: 4, deep: th.deep, mid: th.crimson, core: th.core, accent: th.mid });
      if (claws) spawnColumn({ x: targetPos.x, y: fy, z: targetPos.z, radius: radius * 0.72, height: 2.5, dur: 1.32, kind: 1, rotSpeed: 0.35, deep: th.deep, mid: th.mid, core: th.core, accent: th.crimson });
      if (claws) spawnColumn({ x: targetPos.x, y: fy, z: targetPos.z, radius: radius * 0.42, height: 2.1, dur: 1.24, kind: 1, rotSpeed: -0.48, deep: th.deep, mid: th.crimson, core: th.core, accent: th.mid });
      spawnSeal({ x: targetPos.x, y: fy, z: targetPos.z, radius: radius * 1.05, dur: 1.25, kind: 2, deep: th.deep, mid: th.crimson, core: th.core });
      for (let i = 0; i < 18; i++) {
        const a = Math.random() * TAU, r = 0.35 + Math.random() * radius * 0.72;
        spawnParticle({
          x: targetPos.x + Math.cos(a) * r, y: fy + 0.15, z: targetPos.z + Math.sin(a) * r,
          vx: -Math.cos(a) * 0.75, vy: 2.2 + Math.random() * 2.0, vz: -Math.sin(a) * 0.75,
          mode: i % 2 ? 0 : 2, grav: -1.2, size: 0.15, dur: 0.98,
          color: i % 3 === 0 ? th.crimson : th.mid, alpha: 0.9, floorY: fy,
        });
      }
    },

    witchSummonRift(targetPos) {
      if (!targetPos) return;
      const th = BOSS_SKILL_THEMES.elenaWitch;
      const fy = floorAt(targetPos.x, targetPos.z, targetPos.y);
      spawnSeal({ x: targetPos.x, y: fy, z: targetPos.z, radius: 2.6, dur: 2.2, kind: 0, sides: 4, deep: th.deep, mid: th.mid, core: th.core, accent: th.crimson });
      spawnColumn({ x: targetPos.x, y: fy, z: targetPos.z, radius: 1.35, height: 3.3, dur: 2.15, kind: 3, rotSpeed: 0, deep: th.deep, mid: th.mid, core: th.core, accent: th.crimson });
      for (let i = 0; i < 18; i++) {
        const a = Math.random() * TAU, rad = 0.5 + Math.random() * 1.4;
        spawnParticle({
          x: targetPos.x + Math.cos(a) * rad, y: fy + 0.4 + Math.random() * 2.4, z: targetPos.z + Math.sin(a) * rad,
          vx: -Math.cos(a) * 0.7, vy: 0.6 + Math.random() * 0.8, vz: -Math.sin(a) * 0.7,
          mode: 0, grav: 0.15, swirl: 1.8, cx: targetPos.x, cz: targetPos.z, size: 0.12, dur: 1.5,
          color: i % 3 === 0 ? th.core : th.mid, floorY: fy,
        });
      }
    },

    // ========================================================================================
    // 0.4 RITES (elena-rites.js): circles, pillars, shards, the turned healing, swords, the cry
    // ========================================================================================
    riteSeal(at, radius, dur, isWitch = false, { spin = 0.3 } = {}) {
      const th = isWitch ? BOSS_SKILL_THEMES.elenaWitch : BOSS_SKILL_THEMES.elenaSaint, acc = isWitch ? th.crimson : th.accent;
      return spawnSeal({ x: at.x, y: at.y, z: at.z, radius, dur, kind: 0, sides: isWitch ? 4 : 3, rotSpeed: spin, deep: th.deep, mid: th.mid, core: th.core, accent: acc });
    },

    // The same circle before the fall (0.4 chapter 2, user 2026-12-22: "비탄의 마녀 엘레나에서 가져와서 마법진 적용해주고"): gold and
    // dawn instead of violet. kind 'heal': it opens, light climbs a turning column out of it and goes; 'bless': a wide slow
    // one that stays under her. Returns the circles, so the caller can keep them at her feet (blessingAt).
    // size: of the healing circle, for a body larger than hers (a horse); column false: the circle alone, no light standing on it.
    blessing(at, { kind = 'heal', dur = 1.5, size = 1, column = true } = {}) {
      const deep = [0.52, 0.26, 0.06], mid = [1.0, 0.76, 0.32], core = [1.0, 0.98, 0.88], accent = kind === 'bless' ? [0.78, 0.70, 1.0] : [1.0, 0.90, 0.62];
      const made = [], own = slot => { if (slot) made.push(slot); return slot; }, fy = floorAt(at.x, at.z, at.y ?? 0);
      if (kind === 'heal') {
        own(spawnSeal({ x: at.x, y: fy, z: at.z, radius: 1.75 * size, dur, kind: 0, sides: 6, rotSpeed: 0.9, deep, mid, core, accent }));
        if (column) own(spawnColumn({ x: at.x, y: fy, z: at.z, radius: 0.92 * size, height: 2.5, dur: dur * 0.82, kind: 0, rotSpeed: 1.1, additive: true, deep, mid, core, accent }));
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU, r = (0.5 + (i % 4) * 0.28) * size;
          spawnParticle({ x: at.x + Math.cos(a) * r, y: fy + 0.1, z: at.z + Math.sin(a) * r, vx: 0, vy: 1.1 + (i % 5) * 0.22, vz: 0, mode: 0, grav: -0.25, swirl: 1.6, cx: at.x, cz: at.z, size: 0.10, dur: 1.15, color: i % 3 === 0 ? core : mid, floorY: fy });
        }
      } else {
        own(spawnSeal({ x: at.x, y: fy, z: at.z, radius: 2.1, dur, kind: 0, sides: 4, rotSpeed: 0.55, deep, mid, core, accent }));
        own(spawnSeal({ x: at.x, y: fy + 0.02, z: at.z, radius: 1.12, dur, kind: 0, sides: 3, rotSpeed: -0.85, deep, mid: accent, core, accent: mid }));
      }
      return made;
    },

    // A veil of light held up before somebody (party.js: she steps in between): an upright circle, turned the way of the blow, that
    // turns slowly while it stands. Returns it, to be kept before her.
    ward(at, yaw, { radius = 0.92, dur = 1.1, dark = false } = {}) {
      const deep = dark ? [0.20, 0.03, 0.30] : [0.52, 0.26, 0.06], mid = dark ? [0.62, 0.20, 0.86] : [1.0, 0.80, 0.40], core = dark ? [0.96, 0.78, 1.0] : [1.0, 0.98, 0.88];
      const slot = spawnSeal({ x: at.x, y: at.y, z: at.z, radius, dur, kind: 0, sides: 6, rotSpeed: 0.8, pitch: Math.PI * 0.5, yaw, deep, mid, core, accent: mid });
      return slot ? [slot] : [];
    },

    // On whoever the healing reaches (user 2026-12-24: "힐 받았는지 몰라"): a narrow turning light round the body itself and leaves of
    // fresh green climbing it, feet to head. The big circle is hers who prays; this one says who was mended. Returns the column, to be
    // kept on them (party.js).
    // radius, height: of the light, where not a whole person is meant (a horse's leg).
    mended(at, { radius = 0.46, height = 1.95, dur = 1.15 } = {}) {
      const fy = floorAt(at.x, at.z, at.y ?? 0), deep = [0.08, 0.42, 0.20], mid = [0.46, 1.0, 0.56], core = [0.94, 1.0, 0.90], made = [];
      const column = spawnColumn({ x: at.x, y: fy, z: at.z, radius, height, dur, kind: 0, rotSpeed: 2.4, additive: true, deep, mid, core, accent: [1.0, 0.92, 0.62] }); if (column) made.push(column);
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4, r = (0.34 + (i % 3) * 0.09) * radius / 0.46;
        spawnParticle({ x: at.x + Math.cos(a) * r, y: fy + 0.05 + (i % 7) * 0.16 * height / 1.95, z: at.z + Math.sin(a) * r, vx: 0, vy: 1.25 + (i % 4) * 0.2, vz: 0, mode: 0, grav: -0.2, swirl: 2.6, cx: at.x, cz: at.z, size: i % 4 === 0 ? 0.13 : 0.085, dur: 1.05, color: i % 4 === 0 ? core : mid, floorY: fy });
      }
      return made;
    },

    // The pillar of atonement: out of her circle on the floor a shaft of light, and light thrown over the floor round it.
    // marked: the circle it was announced by lies there still; a second one over it made a tangle of runes.
    ritePillar(at, radius, height, isWitch = false, { marked = false } = {}) {
      const th = isWitch ? BOSS_SKILL_THEMES.elenaWitch : RITE_BLOOD, fy = floorAt(at.x, at.z, at.y);
      spawnBeam({ x: at.x, y: fy - 0.1, z: at.z, pitch: -Math.PI * 0.5, radius: radius * 0.56, length: height, dur: 0.95, ray: 0, additive: true, deep: th.deep, mid: th.mid, core: th.core });
      if (!marked) spawnSeal({ x: at.x, y: fy, z: at.z, radius: radius * 1.16, dur: 1.15, kind: 0, sides: isWitch ? 4 : 3, rotSpeed: 1.2, deep: th.deep, mid: th.mid, core: th.core, accent: th.accent ?? th.crimson });
      spawnSeal({ x: at.x, y: fy + 0.02, z: at.z, radius: radius * 2.5, dur: 0.85, kind: 4, deep: th.deep, mid: th.mid, core: th.core });
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU + Math.random() * 0.3, spd = 1.4 + Math.random() * 2.6, up = i % 3 === 0;
        spawnParticle({
          x: at.x + Math.cos(a) * radius * 0.5, y: fy + 0.15, z: at.z + Math.sin(a) * radius * 0.5,
          vx: Math.cos(a) * spd, vy: up ? 5.4 + Math.random() * 2.6 : 2.0 + Math.random() * 2.4, vz: Math.sin(a) * spd,
          mode: up ? 0 : 2, grav: up ? -1.6 : -9.0, size: up ? 0.13 : 0.11, dur: up ? 1.05 : 0.62, color: i % 4 === 0 ? th.core : th.mid, bounce: !up, floorY: fy,
        });
      }
    },

    // The circle at her hand bursts and lets the shards go.
    riteShardLaunch(at, dirYaw, isWitch = false) {
      const th = isWitch ? BOSS_SKILL_THEMES.elenaWitch : BOSS_SKILL_THEMES.elenaSaint, acc = isWitch ? th.crimson : th.accent;
      const fx = Math.sin(dirYaw), fz = Math.cos(dirYaw);
      spawnSeal({ x: at.x + fx * 0.8, y: at.y, z: at.z + fz * 0.8, radius: 1.15, dur: 0.6, kind: 0, sides: 3, pitch: Math.PI * 0.5, yaw: dirYaw, deep: th.deep, mid: acc, core: th.core, accent: th.mid });
      spawnArc({ x: at.x + fx * 0.3, y: at.y, z: at.z + fz * 0.3, yaw: dirYaw, pitch: 0.04, roll: 0, radius: 2.1, width: 0.5, sweep: Math.PI * 0.62, dur: 0.36, intensity: 1.35, deep: th.deep, mid: acc, core: th.core });
      for (let i = 0; i < 10; i++) {
        const a = dirYaw + (Math.random() - 0.5) * 1.5, spd = 4.5 + Math.random() * 4.5;
        spawnParticle({ x: at.x + fx * 0.7, y: at.y, z: at.z + fz * 0.7, vx: Math.sin(a) * spd, vy: (Math.random() - 0.3) * 2.2, vz: Math.cos(a) * spd, mode: 2, grav: -3.5, size: 0.09, dur: 0.42, color: i % 3 ? acc : th.core, floorY: at.y - 1.1 });
      }
    },

    riteShardTrail(from, to, isWitch = false) {
      const th = isWitch ? BOSS_SKILL_THEMES.elenaWitch : RITE_BLOOD;
      spawnRibbon({ ax: from.x, ay: from.y, az: from.z, bx: to.x, by: to.y, bz: to.z, width: 0.085, sag: 0, spiral: 0.02, dur: 0.72, color: th.accent ?? th.crimson, alpha: 0.7 });
    },

    riteShatter(at, isWitch = false, scale = 1) {
      const th = isWitch ? BOSS_SKILL_THEMES.elenaWitch : BOSS_SKILL_THEMES.elenaSaint, acc = isWitch ? th.crimson : th.accent, fy = floorAt(at.x, at.z, at.y - 1);
      spawnArc({ x: at.x, y: at.y, z: at.z, yaw: Math.random() * TAU, pitch: 0.3, roll: Math.random() - 0.5, radius: 0.72 * scale, width: 0.2 * scale, sweep: TAU * 0.86, dur: 0.24, spinRate: 4, additive: true, deep: th.deep, mid: acc, core: th.core });
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * TAU, spd = (2.4 + Math.random() * 3.8) * scale;
        spawnParticle({ x: at.x, y: at.y, z: at.z, vx: Math.cos(a) * spd, vy: 1.2 + Math.random() * 3.2, vz: Math.sin(a) * spd, mode: 2, grav: -10, size: 0.1 * scale, dur: 0.5, color: i % 3 ? acc : th.core, bounce: true, floorY: fy });
      }
    },

    // The healing circle turned inside out: it closes on her, and light is torn out of whoever stood in it.
    riteDrain(at, radius, from = null, isWitch = false) {
      const th = isWitch ? BOSS_SKILL_THEMES.elenaWitch : RITE_BLOOD, fy = floorAt(at.x, at.z, at.y);
      spawnSeal({ x: at.x, y: fy, z: at.z, radius: radius * 1.08, dur: 1.25, kind: 3, sides: 4, deep: th.deep, mid: th.mid, core: th.core, accent: th.accent });
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * TAU, r = radius * (0.82 + Math.random() * 0.2), spd = r / 0.8;
        spawnParticle({ x: at.x + Math.cos(a) * r, y: fy + 0.25 + Math.random() * 0.5, z: at.z + Math.sin(a) * r, vx: -Math.cos(a) * spd * 1.5, vy: 0.9 + Math.random() * 0.8, vz: -Math.sin(a) * spd * 1.5, mode: i % 2 ? 0 : 2, grav: 0.4, drag: 0.7, swirl: 1.1, cx: at.x, cz: at.z, size: 0.13, dur: 0.95, color: i % 3 ? th.mid : th.core, floorY: fy });
      }
      if (from) for (let i = 0; i < 3; i++) spawnRibbon({ ax: from.x, ay: from.y + 0.7 + i * 0.32, az: from.z, bx: at.x, by: fy + 1.25, bz: at.z, width: 0.15 - i * 0.02, sag: -0.5 + i * 0.34, spiral: 0.08, dur: 0.95 + i * 0.12, color: i === 1 ? th.core : th.mid });
    },

    riteSwordTrail(from, to, isWitch = true) {
      const th = isWitch ? BOSS_SKILL_THEMES.elenaWitch : BOSS_SKILL_THEMES.elenaSaint, acc = isWitch ? th.crimson : th.accent;
      spawnRibbon({ ax: from.x, ay: from.y, az: from.z, bx: to.x, by: to.y, bz: to.z, width: 0.26, sag: 0, spiral: 0.03, dur: 0.46, color: acc });
      const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz) || 1, fy = floorAt(to.x, to.z, to.y - 1);
      for (let i = 0; i < 6; i++) {
        const u = 0.25 + i * 0.13;
        spawnParticle({ x: from.x + dx * u, y: from.y, z: from.z + dz * u, vx: dx / d * 3 + (Math.random() - 0.5) * 2, vy: 0.4 + Math.random() * 1.4, vz: dz / d * 3 + (Math.random() - 0.5) * 2, mode: 2, grav: -5, size: 0.09, dur: 0.42, color: i % 2 ? acc : th.core, floorY: fy });
      }
    },

    // Her cry leaves her: a circle under her, and light thrown out over the floor. The waves that run on are elena-rites.js's.
    riteWail(at, isWitch = true) {
      const th = isWitch ? BOSS_SKILL_THEMES.elenaWitch : BOSS_SKILL_THEMES.elenaSaint, acc = isWitch ? th.crimson : th.accent, fy = floorAt(at.x, at.z, at.y);
      spawnSeal({ x: at.x, y: fy, z: at.z, radius: 2.8, dur: 1.0, kind: 0, sides: isWitch ? 4 : 3, rotSpeed: 0.8, deep: th.deep, mid: th.mid, core: th.core, accent: acc });
      spawnSeal({ x: at.x, y: fy + 0.02, z: at.z, radius: 3.6, dur: 0.8, kind: 4, deep: th.deep, mid: acc, core: th.core });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU, spd = 4.2 + Math.random() * 2;
        spawnParticle({ x: at.x + Math.cos(a) * 1.4, y: fy + 0.4, z: at.z + Math.sin(a) * 1.4, vx: Math.cos(a) * spd, vy: 1.6 + Math.random() * 2, vz: Math.sin(a) * spd, mode: i % 2 ? 0 : 2, grav: -2.4, size: 0.17, dur: 0.8, color: i % 2 ? th.mid : th.core, floorY: fy });
      }
    },

    witchDomainMirror(pos, dirYaw = 0) {
      if (!pos) return;
      const th = BOSS_SKILL_THEMES.elenaWitch;
      const fy = floorAt(pos.x, pos.z, pos.y);
      const fx = Math.sin(dirYaw), fz = Math.cos(dirYaw);
      spawnSeal({ x: pos.x + fx * 0.6, y: fy, z: pos.z + fz * 0.6, radius: 6.8, dur: 2.25, kind: 3, sides: 4, additive: false, deep: th.deep, mid: th.mid, core: th.core, accent: th.crimson });
      // (No upright circle: 2.6 m before her it stood in her own limbs, and nothing came out of it.)
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU, spd = 3.2 + Math.random() * 4.4;
        spawnParticle({
          x: pos.x + fx * 1.8 + Math.cos(a) * 0.8, y: fy + 0.6 + Math.random() * 2.5, z: pos.z + fz * 1.8 + Math.sin(a) * 0.8,
          vx: Math.cos(a) * spd, vy: 0.8 + Math.random() * 1.8, vz: Math.sin(a) * spd,
          mode: 0, grav: -1.8, size: 0.15, dur: 1.25, color: i % 3 === 0 ? th.core : (i % 2 ? th.mid : th.crimson), floorY: fy,
        });
      }
    },

    // ========================================================================================
    // 4. CHAPTER BOSSES & MONSTERS (Hobgoblin, Ghoul, Goblin Shaman, Goblin Warrior, Zombie)
    // ========================================================================================
    hobgoblinClubSlam(pos, dirYaw) {
      if (!pos) return;
      const th = BOSS_SKILL_THEMES.hobgoblin;
      const fy = floorAt(pos.x, pos.z, pos.y);
      const fx = Math.sin(dirYaw), fz = Math.cos(dirYaw);
      const hitX = pos.x + fx * 1.95, hitZ = pos.z + fz * 1.95;
      const hitFy = floorAt(hitX, hitZ, fy);
      spawnArc({ x: pos.x + fx * 0.75, y: fy + 1.55, z: pos.z + fz * 0.75, yaw: dirYaw, pitch: 0.12, roll: Math.PI * 0.48, radius: 1.85, width: 0.68, sweep: Math.PI * 0.95, dur: 0.44, intensity: 1.55, deep: th.deep, mid: th.mid, core: th.core });
      spawnSeal({ x: hitX, y: hitFy, z: hitZ, radius: 2.9, dur: 1.40, kind: 2, deep: th.deep, mid: th.mid, core: th.core });
      for (let i = 0; i < 20; i++) {
        const a = Math.random() * TAU, spd = 2.6 + Math.random() * 4.5;
        spawnParticle({ x: hitX, y: hitFy + 0.18, z: hitZ, vx: Math.cos(a) * spd, vy: 2.4 + Math.random() * 3.5, vz: Math.sin(a) * spd, mode: i < 14 ? 2 : 1, grav: i < 14 ? -8.5 : -1.5, size: i < 14 ? 0.12 : 0.34, dur: 0.68, color: i < 14 ? (i % 3 === 0 ? th.core : th.mid) : VFX_PALETTE.dustCave, bounce: i < 14, floorY: hitFy });
      }
    },

    hobgoblinSweep(pos, dirYaw) {
      if (!pos) return;
      const th = BOSS_SKILL_THEMES.hobgoblin;
      const fy = floorAt(pos.x, pos.z, pos.y);
      spawnArc({ x: pos.x, y: fy + 1.28, z: pos.z, yaw: dirYaw, pitch: 0.08, roll: -0.14, radius: 2.45, width: 0.76, sweep: Math.PI * 1.45, dur: 0.48, spinRate: 2.5, intensity: 1.5, deep: th.deep, mid: th.mid, core: th.core });
      for (let i = 0; i < 16; i++) {
        const a = dirYaw - 1.2 + (i / 16) * 2.4;
        spawnParticle({ x: pos.x + Math.sin(a) * 2.1, y: fy + 1.2, z: pos.z + Math.cos(a) * 2.1, vx: Math.sin(a) * 3.6, vy: 1.2 + Math.random() * 2.0, vz: Math.cos(a) * 3.6, mode: 2, size: 0.11, dur: 0.52, color: i % 2 ? th.mid : th.core, bounce: true, floorY: fy });
      }
    },

    ghoulCleaverCurse(pos, dirYaw) {
      if (!pos) return;
      const th = BOSS_SKILL_THEMES.ghoul;
      const fy = floorAt(pos.x, pos.z, pos.y);
      const fx = Math.sin(dirYaw), fz = Math.cos(dirYaw);
      spawnArc({ x: pos.x + fx * 0.55, y: fy + 1.22, z: pos.z + fz * 0.55, yaw: dirYaw, pitch: 0.16, roll: 0.42, radius: 1.85, width: 0.56, sweep: Math.PI * 1.05, dur: 0.38, intensity: 1.42, deep: th.deep, mid: th.mid, core: th.core });
      spawnArc({ x: pos.x + fx * 0.65, y: fy + 1.12, z: pos.z + fz * 0.65, yaw: dirYaw, pitch: -0.14, roll: -0.48, radius: 1.92, width: 0.52, sweep: Math.PI * 1.05, dur: 0.50, intensity: 1.38, deep: th.deep, mid: th.mid, core: th.core });
      for (let i = 0; i < 14; i++) {
        const a = dirYaw + (Math.random() - 0.5) * 1.5, spd = 2.4 + Math.random() * 3.6;
        spawnParticle({ x: pos.x + fx * 1.2, y: fy + 1.15, z: pos.z + fz * 1.2, vx: Math.sin(a) * spd, vy: 0.9 + Math.random() * 1.8, vz: Math.cos(a) * spd, mode: i % 2 ? 2 : 0, size: 0.12, dur: 0.54, color: i % 3 === 0 ? th.core : th.mid, floorY: fy });
      }
    },

    goblinSlash(pos, dirYaw, { undead = false } = {}) {
      if (!pos) return;
      const th = undead ? BOSS_SKILL_THEMES.ghoul : BOSS_SKILL_THEMES.goblin;
      const fy = floorAt(pos.x, pos.z, pos.y);
      const fx = Math.sin(dirYaw), fz = Math.cos(dirYaw);
      spawnArc({ x: pos.x + fx * 0.45, y: fy + 0.95, z: pos.z + fz * 0.45, yaw: dirYaw, pitch: 0.10, roll: -0.26, radius: 1.22, width: 0.38, sweep: Math.PI * 0.92, dur: 0.34, intensity: 1.38, deep: th.deep, mid: th.mid, core: th.core });
      for (let i = 0; i < 7; i++) {
        const a = dirYaw + (Math.random() - 0.5) * 1.2, spd = 2.0 + Math.random() * 2.8;
        spawnParticle({ x: pos.x + fx * 0.9, y: fy + 0.95, z: pos.z + fz * 0.9, vx: Math.sin(a) * spd, vy: 0.7 + Math.random() * 1.4, vz: Math.cos(a) * spd, mode: 2, size: 0.09, dur: 0.38, color: i % 2 ? th.mid : th.core, bounce: true, floorY: fy });
      }
    },

    shamanPoisonLaunch(fromPos, toPos) {
      if (!fromPos || !toPos) return;
      const th = BOSS_SKILL_THEMES.shaman;
      spawnSeal({
        x: fromPos.x, y: fromPos.y, z: fromPos.z, radius: 0.72, dur: 0.68, kind: 0, sides: 5,
        pitch: Math.PI * 0.5, yaw: Math.atan2(toPos.x - fromPos.x, toPos.z - fromPos.z),
        additive: true, deep: th.deep, mid: th.mid, core: th.core, accent: th.accent,
      });
      spawnRibbon({
        ax: fromPos.x, ay: fromPos.y, az: fromPos.z,
        bx: toPos.x, by: toPos.y + 0.15, bz: toPos.z,
        width: 0.22, sag: -0.65, spiral: 0.14, dur: 0.48, color: th.mid,
      });
    },

    // ========================================================================================
    // PER-FRAME ZERO-ALLOCATION UPDATE
    // ========================================================================================
    update(dt) {
      if (disposed || (!activeSlots && !activeParticleCount)) return;
      const step = Math.max(0, Math.min(0.1, Number.isFinite(dt) ? dt : 0));
      simTime = (simTime + step) % 600;
      const cam = scene.activeCamera;
      const eye = cam?.globalPosition ?? cam?.position;
      if (eye) eyeAt.copyFrom(eye);
      let liveNonPart = 0;

      for (let i = 0; i < arcs.length; i++) {
        const s = arcs[i];
        if (!s.active) continue;
        s.age += step * s.rush;
        const p = s.age / s.dur;
        if (p >= 1) { s.active = false; s.mesh.setEnabled(false); continue; }
        liveNonPart++;
        s.mat.setFloat('uProgress', p);
        if (s.spinRate) s.mesh.rotation.y += s.spinRate * step;
      }

      for (let i = 0; i < beams.length; i++) {
        const s = beams[i];
        if (!s.active) continue;
        s.age += step * s.rush;
        const p = s.age / s.dur;
        if (p >= 1) { s.active = false; s.mesh.setEnabled(false); continue; }
        liveNonPart++;
        s.mat.setFloat('uProgress', p);
        s.mat.setFloat('uTime', simTime);
      }

      for (let i = 0; i < seals.length; i++) {
        const s = seals[i];
        if (!s.active) continue;
        s.age += step * s.rush;
        const p = s.age / s.dur;
        if (p >= 1) { s.active = false; s.mesh.setEnabled(false); continue; }
        liveNonPart++;
        s.mat.setFloat('uProgress', p);
        s.mat.setFloat('uTime', simTime);
        if (s.rotSpeed) turnSeal(s, s.spin + s.rotSpeed * step);
      }

      for (let i = 0; i < columns.length; i++) {
        const s = columns[i];
        if (!s.active) continue;
        s.age += step * s.rush;
        const p = s.age / s.dur;
        if (p >= 1) { s.active = false; s.mesh.setEnabled(false); continue; }
        liveNonPart++;
        s.mat.setFloat('uProgress', p);
        s.mat.setFloat('uTime', simTime);
        if (s.billboardY && cam) {
          const cp = cam.globalPosition ?? cam.position;
          if (cp) s.mesh.rotation.y = Math.atan2(cp.x - s.mesh.position.x, cp.z - s.mesh.position.z);
        } else if (s.rotSpeed) {
          s.mesh.rotation.y += s.rotSpeed * step;
        }
      }

      let pCount = 0;
      if (activeParticleCount > 0 || partMesh.isEnabled(false)) {
        if (cam?.getDirectionToRef) {
          cam.getDirectionToRef(Vector3.RightReadOnly, tmpRight);
          cam.getDirectionToRef(Vector3.UpReadOnly, tmpUp);
        } else {
          tmpRight.set(1, 0, 0); tmpUp.set(0, 1, 0);
        }
        for (let i = 0; i < PART_CAP; i++) {
          const p = particles[i];
          if (!p.active) {
            partCol[i * 16 + 3] = partCol[i * 16 + 7] = partCol[i * 16 + 11] = partCol[i * 16 + 15] = 0;
            continue;
          }
          p.age += step;
          const u = p.age / p.dur;
          if (u >= 1) {
            p.active = false;
            partCol[i * 16 + 3] = partCol[i * 16 + 7] = partCol[i * 16 + 11] = partCol[i * 16 + 15] = 0;
            continue;
          }
          pCount++;
          const damp = Math.exp(-p.drag * step);
          p.vx *= damp; p.vz *= damp; p.vy += p.grav * step;
          if (p.swirl) {
            const dx = p.px - p.cx, dz = p.pz - p.cz;
            const ca = Math.cos(p.swirl * step), sa = Math.sin(p.swirl * step);
            p.px = p.cx + dx * ca - dz * sa;
            p.pz = p.cz + dx * sa + dz * ca;
          }
          p.px += p.vx * step; p.py += p.vy * step; p.pz += p.vz * step;
          if (p.bounce && p.py < p.floorY) {
            p.py = p.floorY; p.vy = Math.abs(p.vy) * p.rest; p.vx *= 0.72; p.vz *= 0.72; p.spin *= 0.35;
          }

          const snapSize = p.size * (p.mode === 1 ? (0.45 + 0.85 * Math.sqrt(u)) : (1.0 - 0.55 * u));
          let alpha = p.a * smoothSnapFade(u);
          if (p.hot) {
            // Struck steel cools as it flies: white, orange, a dark red coal.
            alpha = p.a * (u < 0.78 ? 1 : (1 - u) / 0.22);
            const w = u < 0.14 ? 0 : u < 0.36 ? (u - 0.14) / 0.22 : 1, k = u < 0.42 ? 0 : u < 0.80 ? (u - 0.42) / 0.38 : 1;
            p.r = 1 - 0.56 * k; p.g = (0.98 - 0.44 * w) * (1 - k) + 0.07 * k; p.b = (0.90 - 0.76 * w) * (1 - k) + 0.04 * k;
          }
          let ax = tmpRight.x * snapSize, ay = tmpRight.y * snapSize, az = tmpRight.z * snapSize;
          let bx = tmpUp.x * snapSize, by = tmpUp.y * snapSize, bz = tmpUp.z * snapSize;
          if (p.mode === 2) {
            const spd = Math.hypot(p.vx, p.vy, p.vz);
            if (spd > 0.25) {
              const inv = 1 / spd, len = snapSize * (1.2 + Math.min(3.5, spd * 0.45));
              ax = p.vx * inv * len; ay = p.vy * inv * len; az = p.vz * inv * len;
              bx = tmpUp.x * snapSize * 0.55; by = tmpUp.y * snapSize * 0.55; bz = tmpUp.z * snapSize * 0.55;
            }
          } else if (p.mode === 3) {
            // Lies in its flight, its flat side to the eye.
            // As long as the way it goes in a blink: fast ones are streaks, slow ones coals.
            const spd = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz) || 1, len = (p.size * 1.5 + Math.min(0.20, spd * 0.0125 * p.stretch)) * (1 - 0.30 * u) / spd;
            ax = p.vx * len; ay = p.vy * len; az = p.vz * len;
            const nx = tmpRight.y * tmpUp.z - tmpRight.z * tmpUp.y, ny = tmpRight.z * tmpUp.x - tmpRight.x * tmpUp.z, nz = tmpRight.x * tmpUp.y - tmpRight.y * tmpUp.x;
            bx = ay * nz - az * ny; by = az * nx - ax * nz; bz = ax * ny - ay * nx;
            const w = p.size * (1 - 0.35 * u) / (Math.sqrt(bx * bx + by * by + bz * bz) || 1);
            bx *= w; by *= w; bz *= w;
          }
          let my = p.py;
          if (p.mode === 4) {
            // Tumbles: turned in the plane of the eye, and seen edge-on now and then.
            p.turn += p.spin * step;
            const c = Math.cos(p.turn) * p.size, s = Math.sin(p.turn) * p.size, thin = (0.40 + 0.09 * (p.shape % 4)) * (0.55 + 0.45 * Math.abs(Math.cos(p.turn * 0.7 + p.shape)));
            ax = tmpRight.x * c + tmpUp.x * s; ay = tmpRight.y * c + tmpUp.y * s; az = tmpRight.z * c + tmpUp.z * s;
            bx = (tmpUp.x * c - tmpRight.x * s) * thin; by = (tmpUp.y * c - tmpRight.y * s) * thin; bz = (tmpUp.z * c - tmpRight.z * s) * thin;
            alpha = p.a * (u < 0.80 ? 1 : (1 - u) / 0.20);
          } else if (p.mode === 5) {
            // Stands on the ground and spreads along it.
            const grow = 0.45 + 0.75 * Math.sqrt(u), wide = p.size * grow * 2.1, tall = p.size * grow * 0.52, flat = Math.sqrt(tmpRight.x * tmpRight.x + tmpRight.z * tmpRight.z) || 1;
            ax = tmpRight.x / flat * wide; ay = 0; az = tmpRight.z / flat * wide; bx = 0; by = tall; bz = 0; my = p.floorY - 0.03 + tall * 0.90;
            alpha = p.a * Math.min(1, 0.25 + u * 9) * (1 - Math.max(0, (u - 0.18) / 0.82));
          }
          const vo = i * 12;
          partPos[vo] = p.px - ax - bx; partPos[vo + 1] = my - ay - by; partPos[vo + 2] = p.pz - az - bz;
          partPos[vo + 3] = p.px + ax - bx; partPos[vo + 4] = my + ay - by; partPos[vo + 5] = p.pz + az - bz;
          partPos[vo + 6] = p.px + ax + bx; partPos[vo + 7] = my + ay + by; partPos[vo + 8] = p.pz + az + bz;
          partPos[vo + 9] = p.px - ax + bx; partPos[vo + 10] = my - ay + by; partPos[vo + 11] = p.pz - az + bz;
          const uo = i * 8;
          partUv[uo] = p.mode; partUv[uo + 1] = p.shape * 2;
          partUv[uo + 2] = p.mode + 0.99; partUv[uo + 3] = p.shape * 2;
          partUv[uo + 4] = p.mode + 0.99; partUv[uo + 5] = p.shape * 2 + 1;
          partUv[uo + 6] = p.mode; partUv[uo + 7] = p.shape * 2 + 1;
          for (let k = 0; k < 4; k++) {
            const co = i * 16 + k * 4;
            partCol[co] = p.r; partCol[co + 1] = p.g; partCol[co + 2] = p.b; partCol[co + 3] = alpha;
          }
        }
        activeParticleCount = pCount;
        if (pCount > 0) {
          partMesh.updateVerticesData(VertexBuffer.PositionKind, partPos, false);
          partMesh.updateVerticesData(VertexBuffer.UVKind, partUv, false);
          partMesh.updateVerticesData(VertexBuffer.ColorKind, partCol, false);
          if (!partMesh.isEnabled(false)) partMesh.setEnabled(true);
        } else if (partMesh.isEnabled(false)) {
          partMesh.setEnabled(false);
        }
      }

      let rActive = 0;
      const camPos = cam?.globalPosition ?? cam?.position;
      for (let s = 0; s < RIB_SLOTS; s++) {
        const r = ribbons[s];
        const vBase = s * (RIB_SEG + 1) * 2;
        if (!r.active) {
          for (let i = 0; i <= RIB_SEG; i++) {
            const co = (vBase + i * 2) * 4;
            ribCol[co + 3] = 0; ribCol[co + 7] = 0;
          }
          continue;
        }
        r.age += step * r.rush;
        const u = r.age / r.dur;
        if (u >= 1) {
          r.active = false;
          for (let i = 0; i <= RIB_SEG; i++) {
            const co = (vBase + i * 2) * 4;
            ribCol[co + 3] = 0; ribCol[co + 7] = 0;
          }
          continue;
        }
        rActive++;
        liveNonPart++;
        const fade = smoothSnapFade(u);
        const dx = r.bx - r.ax, dy = r.by - r.ay, dz = r.bz - r.az;
        tmpDir.set(dx, dy, dz);
        if (tmpDir.lengthSquared() > 1e-6) tmpDir.normalize(); else tmpDir.set(0, 0, 1);
        for (let i = 0; i <= RIB_SEG; i++) {
          const t = i / RIB_SEG;
          const sagY = r.sag * 4 * t * (1 - t);
          const ang = t * TAU * 2.5 - simTime * 8.0;
          const px = r.ax + dx * t + Math.cos(ang) * r.spiral * Math.sin(Math.PI * t);
          const py = r.ay + dy * t - sagY + Math.sin(ang) * r.spiral * Math.sin(Math.PI * t);
          const pz = r.az + dz * t;
          if (camPos) {
            tmpView.set(camPos.x - px, camPos.y - py, camPos.z - pz);
            Vector3.CrossToRef(tmpDir, tmpView, tmpSide);
            if (tmpSide.lengthSquared() < 1e-6) tmpSide.set(0, 1, 0);
            tmpSide.normalize();
          } else {
            tmpSide.set(0, 1, 0);
          }
          const w = r.width * (0.25 + 0.75 * Math.sin(Math.PI * t));
          const po = (vBase + i * 2) * 3;
          ribPos[po] = px - tmpSide.x * w; ribPos[po + 1] = py - tmpSide.y * w; ribPos[po + 2] = pz - tmpSide.z * w;
          ribPos[po + 3] = px + tmpSide.x * w; ribPos[po + 4] = py + tmpSide.y * w; ribPos[po + 5] = pz + tmpSide.z * w;
          const co = (vBase + i * 2) * 4;
          const ea = r.a * fade * Math.sin(Math.PI * t);
          ribCol[co] = r.r; ribCol[co + 1] = r.g; ribCol[co + 2] = r.b; ribCol[co + 3] = ea;
          ribCol[co + 4] = r.r; ribCol[co + 5] = r.g; ribCol[co + 6] = r.b; ribCol[co + 7] = ea;
        }
      }
      if (rActive > 0) {
        ribMat.setFloat('uTime', simTime);
        ribMesh.updateVerticesData(VertexBuffer.PositionKind, ribPos, false);
        ribMesh.updateVerticesData(VertexBuffer.ColorKind, ribCol, false);
        if (!ribMesh.isEnabled(false)) ribMesh.setEnabled(true);
      } else if (ribMesh.isEnabled(false)) {
        ribMesh.setEnabled(false);
      }

      activeSlots = liveNonPart;
    },

    inspect() {
      let dc = 0;
      for (let i = 0; i < ownedMeshes.length; i++) if (ownedMeshes[i].isEnabled(false)) dc++;
      return {
        ready: ready && !disposed,
        active: !disposed && (activeSlots > 0 || activeParticleCount > 0),
        activeDC: dc,
        activeParticles: activeParticleCount,
        particleCap: PART_CAP,
        meshCount: ownedMeshes.length,
        atlasName: atlas?.name ?? null,
        runeTexName: runeTex.name,
      };
    },

    dispose,
  };

  return api;
}
