// MoonForest 0.3 — Witch Cave Vertical Stone Platform & Shortcut Jump Dungeon
// 0.3-only module: zero impact on 0.2 witch-cave layout, collision, navigation, or monster AI.
//
// Builds 5 handcrafted vertical exploration & shortcut courses across the Sunken Moonlit Cathedral:
//   Course 1 (Entry Pilgrim Overlook Balcony): instant 3-step jump stairs + 2F overlook above Corridor 1
//   Course 2 (North Prayer Hall Tiered Altar): elevates Clue #1 onto a 2-tier ancient stone dais
//   Course 3 (Central Mirror Lake Oculus Relic Isle + Falls Shortcut): stepping-stone pillars across
//             the open starry lake to the Moonlit Oculus Isle (bonus blessing shrine) + Stage-1 rising
//             shortcut bridge past the waterfall directly to the Central Bridge
//   Course 4 (East Flooded Plaza Twin-Route Chalice Dais): 2-route stepped terrace elevating Clue #2
//   Course 5 (South Abyss Lake Sky Bridge): 10-pillar ascending stone bridge from Alchemy Workshop
//             to a mid-lake Cathedral overlook (Stage 2) and final Stage-3 rising skyway to Boss Cathedral
//
// Performance budget (mobile 60 FPS / low heat):
//   - 0 downloads, 0 textures, discard-free mediump shaders matching 0.3 cave stone palette & 26..118m fog
//   - At most 3 merged stone-architecture meshes (stage 0 / 1 / 3) + 1 merged lunar jump-rune mesh
//   - Zero per-frame heap allocations during update/collision queries.
import {
  Color3,
  Constants,
  Mesh,
  ShaderMaterial,
  TransformNode,
  Vector3,
  VertexData,
} from '@babylonjs/core';
import { CAVE_POOLS } from '../witch-cave-layout.js';
import { caveClearance, witchCaveHeight } from '../witch-cave-terrain.js';
import { syncCaveNavLayer, releaseCaveNavLayer } from './cave-nav-layers.js';

// Shared token placed in JumpSurfaces' `over` Set so ONLY the jumping/platform-walking
// player receives lake-bridge corridor clearance; monsters & 0.2 navigation never see it.
export const CAVE_PLATFORM_CORRIDOR = Symbol('v03-cave-platform-corridor');

export const CAVE_OCULUS_SHRINE = Object.freeze({
  id: 'oculus-blessing-shrine',
  x: -22.0,
  z: 8.8,
  topY: 2.46,
  reach: 2.8,
  goldReward: 250,
});

// All platform specs are A*- and jump-physics-verified:
//   - Every mandatory step rise <= 0.85m (Warrior 1st jump APEX = 1.10m)
//   - Every edge-to-edge gap <= 1.85m (1st jump covers ~2.8-3.5m; 2nd jump skips pillars cleanly)
//   - Every lake pillar sits >= 7m clear of central cavern-82 great-column & existing props
//   - Every pillar shaft descends deep below terrain/lakebed (never floating)
export const CAVE_PLATFORM_SPECS = Object.freeze([
  // --- Course 1: Entry Pilgrim Overlook Balcony (visible immediately upon entering Witch Cave) ---
  Object.freeze({ id: 'v03-plat-c1-step1', course: 1, minStage: 0, overWater: false, x: -35.2, z: 40.2, width: 2.5, depth: 2.3, yaw: -0.24, topY: 0.92, rune: 1.0 }),
  Object.freeze({ id: 'v03-plat-c1-step2', course: 1, minStage: 0, overWater: false, x: -31.7, z: 39.4, width: 2.5, depth: 2.3, yaw: -0.24, topY: 1.56, rune: 1.0 }),
  Object.freeze({ id: 'v03-plat-c1-overlook', course: 1, minStage: 0, overWater: false, x: -27.8, z: 38.4, width: 3.4, depth: 2.8, yaw: -0.25, topY: 2.12, rune: 0.75, grand: true }),
  Object.freeze({ id: 'v03-plat-c1-bridge', course: 1, minStage: 0, overWater: false, x: -23.5, z: 37.3, width: 2.9, depth: 2.6, yaw: -0.28, topY: 1.98, rune: 0.85 }),
  Object.freeze({ id: 'v03-plat-c1-drop', course: 1, minStage: 0, overWater: false, x: -19.4, z: 35.8, width: 2.8, depth: 2.6, yaw: -0.36, topY: 1.52, rune: 0.75 }),

  // --- Course 2: North Prayer Hall Tiered Altar (Clue #1 at 7.0, 29.8) ---
  Object.freeze({ id: 'v03-plat-c2-step', course: 2, minStage: 0, overWater: false, x: 3.9, z: 28.5, width: 2.5, depth: 2.5, yaw: 0.40, topY: 2.12, rune: 0.95 }),
  Object.freeze({ id: 'v03-plat-c2-altar', course: 2, minStage: 0, overWater: false, x: 7.0, z: 29.8, width: 3.6, depth: 3.6, yaw: 0.25, topY: 2.62, rune: 0.55, grand: true }),

  // --- Course 3: Central Mirror Lake Oculus Relic Isle (stage 0) + Waterfall Shortcut (stage 1) ---
  Object.freeze({ id: 'v03-plat-c3-north-dock', course: 3, minStage: 0, overWater: true, x: -15.4, z: 21.6, width: 2.9, depth: 2.9, yaw: -0.58, topY: 1.72, rune: 1.0 }),
  Object.freeze({ id: 'v03-plat-c3-lake1', course: 3, minStage: 0, overWater: true, x: -18.2, z: 18.0, width: 2.8, depth: 2.8, yaw: -0.62, topY: 1.96, rune: 1.0 }),
  Object.freeze({ id: 'v03-plat-c3-lake2', course: 3, minStage: 0, overWater: true, x: -20.6, z: 14.2, width: 2.8, depth: 2.8, yaw: -0.50, topY: 2.20, rune: 1.0 }),
  Object.freeze({ id: 'v03-plat-c3-oculus-isle', course: 3, minStage: 0, overWater: true, x: -22.0, z: 8.8, width: 5.4, depth: 5.4, yaw: -0.22, topY: 2.46, rune: 0.9, grand: true }),
  Object.freeze({ id: 'v03-plat-c3-falls1', course: 3, minStage: 1, overWater: true, x: -20.2, z: 3.4, width: 2.8, depth: 2.8, yaw: 0.36, topY: 2.66, rune: 1.0 }),
  Object.freeze({ id: 'v03-plat-c3-falls2', course: 3, minStage: 1, overWater: true, x: -17.8, z: -0.4, width: 2.8, depth: 2.8, yaw: 0.56, topY: 2.86, rune: 1.0 }),
  Object.freeze({ id: 'v03-plat-c3-south1', course: 3, minStage: 1, overWater: true, x: -15.3, z: -4.2, width: 2.8, depth: 2.8, yaw: 0.58, topY: 3.04, rune: 1.0 }),
  Object.freeze({ id: 'v03-plat-c3-south-dock', course: 3, minStage: 1, overWater: true, x: -12.7, z: -8.0, width: 3.2, depth: 3.0, yaw: 0.60, topY: 3.16, rune: 0.9 }),

  // --- Course 4: East Flooded Plaza Twin-Route Chalice Terrace (Clue #2 at 35.5, 11.2) ---
  Object.freeze({ id: 'v03-plat-c4-step-nw', course: 4, minStage: 0, overWater: false, x: 31.7, z: 12.2, width: 2.8, depth: 2.6, yaw: -0.25, topY: 3.96, rune: 0.95 }),
  Object.freeze({ id: 'v03-plat-c4-step-sw', course: 4, minStage: 0, overWater: false, x: 33.2, z: 7.6, width: 2.6, depth: 2.5, yaw: 0.60, topY: 3.98, rune: 0.95 }),
  Object.freeze({ id: 'v03-plat-c4-altar', course: 4, minStage: 0, overWater: false, x: 35.5, z: 11.2, width: 4.2, depth: 4.2, yaw: 0.15, topY: 4.68, rune: 0.6, grand: true }),

  // --- Course 5: South Abyss Lake Sky Bridge (west overlook stage 0 -> Boss Cathedral skyway stage 3) ---
  Object.freeze({ id: 'v03-plat-c5-west-dock', course: 5, minStage: 0, overWater: true, x: -22.2, z: -16.4, width: 3.0, depth: 3.0, yaw: -0.14, topY: 3.74, rune: 0.95 }),
  Object.freeze({ id: 'v03-plat-c5-abyss1', course: 5, minStage: 0, overWater: true, x: -17.9, z: -16.9, width: 2.9, depth: 2.9, yaw: -0.08, topY: 4.04, rune: 1.0 }),
  Object.freeze({ id: 'v03-plat-c5-abyss2', course: 5, minStage: 0, overWater: true, x: -13.5, z: -17.0, width: 2.9, depth: 2.9, yaw: 0.02, topY: 4.34, rune: 1.0 }),
  Object.freeze({ id: 'v03-plat-c5-abyss3', course: 5, minStage: 0, overWater: true, x: -9.3, z: -16.8, width: 3.0, depth: 3.0, yaw: 0.04, topY: 4.66, rune: 1.0 }),
  Object.freeze({ id: 'v03-plat-c5-abyss-rest', course: 5, minStage: 0, overWater: true, x: -4.0, z: -16.8, width: 4.0, depth: 4.0, yaw: 0.0, topY: 5.00, rune: 0.85, grand: true }),
  Object.freeze({ id: 'v03-plat-c5-sanctum1', course: 5, minStage: 3, overWater: true, x: 1.3, z: -17.0, width: 3.0, depth: 3.0, yaw: -0.05, topY: 5.30, rune: 1.0 }),
  Object.freeze({ id: 'v03-plat-c5-sanctum2', course: 5, minStage: 3, overWater: true, x: 6.0, z: -17.4, width: 3.0, depth: 3.0, yaw: -0.09, topY: 5.56, rune: 1.0 }),
  Object.freeze({ id: 'v03-plat-c5-sanctum3', course: 5, minStage: 3, overWater: true, x: 10.7, z: -18.0, width: 3.0, depth: 3.0, yaw: -0.15, topY: 5.80, rune: 1.0 }),
  Object.freeze({ id: 'v03-plat-c5-sanctum4', course: 5, minStage: 3, overWater: true, x: 15.5, z: -19.2, width: 3.2, depth: 3.2, yaw: -0.28, topY: 6.02, rune: 1.0 }),
  Object.freeze({ id: 'v03-plat-c5-sanctum-dock', course: 5, minStage: 3, overWater: true, x: 20.2, z: -21.0, width: 3.4, depth: 3.2, yaw: -0.38, topY: 6.08, rune: 0.9 }),
]);

export const CAVE_PLATFORM_IDS = Object.freeze(CAVE_PLATFORM_SPECS.map(p => p.id));

// Lake-crossing jump corridors: capsule segments connecting consecutive water platforms.
// Width gives comfortable aerial jump leeway while keeping players cleanly inside the lake bridge lane.
const LAKE_CORRIDORS = Object.freeze([
  // Course 3: North shore -> Oculus Relic Isle (stage 0)
  Object.freeze({ minStage: 0, ax: -14.2, az: 23.0, bx: -15.4, bz: 21.6, halfWidth: 2.4 }),
  Object.freeze({ minStage: 0, ax: -15.4, az: 21.6, bx: -18.2, bz: 18.0, halfWidth: 2.3 }),
  Object.freeze({ minStage: 0, ax: -18.2, az: 18.0, bx: -20.6, bz: 14.2, halfWidth: 2.3 }),
  Object.freeze({ minStage: 0, ax: -20.6, az: 14.2, bx: -22.0, bz: 8.8, halfWidth: 2.8 }),
  // Course 3: Oculus Relic Isle -> Waterfall Shortcut -> Central Bridge (stage 1)
  Object.freeze({ minStage: 1, ax: -22.0, az: 8.8, bx: -20.2, bz: 3.4, halfWidth: 2.5 }),
  Object.freeze({ minStage: 1, ax: -20.2, az: 3.4, bx: -17.8, bz: -0.4, halfWidth: 2.3 }),
  Object.freeze({ minStage: 1, ax: -17.8, az: -0.4, bx: -15.3, bz: -4.2, halfWidth: 2.3 }),
  Object.freeze({ minStage: 1, ax: -15.3, az: -4.2, bx: -12.7, bz: -8.0, halfWidth: 2.4 }),
  Object.freeze({ minStage: 1, ax: -12.7, az: -8.0, bx: -11.4, bz: -10.2, halfWidth: 2.6 }),
  // Course 5: Alchemy Workshop east bank -> Abyss Mid-Lake Overlook (stage 0)
  Object.freeze({ minStage: 0, ax: -25.2, az: -16.2, bx: -22.2, bz: -16.4, halfWidth: 2.6 }),
  Object.freeze({ minStage: 0, ax: -22.2, az: -16.4, bx: -17.9, bz: -16.9, halfWidth: 2.4 }),
  Object.freeze({ minStage: 0, ax: -17.9, az: -16.9, bx: -13.5, bz: -17.0, halfWidth: 2.3 }),
  Object.freeze({ minStage: 0, ax: -13.5, az: -17.0, bx: -9.3, bz: -16.8, halfWidth: 2.3 }),
  Object.freeze({ minStage: 0, ax: -9.3, az: -16.8, bx: -4.0, bz: -16.8, halfWidth: 2.6 }),
  // Course 5: Abyss Overlook -> Boss Cathedral Forecourt Skyway (stage 3)
  Object.freeze({ minStage: 3, ax: -4.0, az: -16.8, bx: 1.3, bz: -17.0, halfWidth: 2.5 }),
  Object.freeze({ minStage: 3, ax: 1.3, az: -17.0, bx: 6.0, bz: -17.4, halfWidth: 2.3 }),
  Object.freeze({ minStage: 3, ax: 6.0, az: -17.4, bx: 10.7, bz: -18.0, halfWidth: 2.3 }),
  Object.freeze({ minStage: 3, ax: 10.7, az: -18.0, bx: 15.5, bz: -19.2, halfWidth: 2.4 }),
  Object.freeze({ minStage: 3, ax: 15.5, az: -19.2, bx: 20.2, bz: -21.0, halfWidth: 2.6 }),
  Object.freeze({ minStage: 3, ax: 20.2, az: -21.0, bx: 22.4, bz: -22.2, halfWidth: 2.8 }),
]);

const STAGE_BUCKETS = Object.freeze([0, 1, 3]);
const RISE_DEPTH = 4.2;

// ---------------------------------------------------------------------------
// 0-Texture Chiseled Moonlit Cathedral Stone Shader (discard-free, mediump)
// Matches 0.3 witch-cave slate rock palette + linear distance fog (26..118m).
// ---------------------------------------------------------------------------
const STONE_VS = /* glsl */`
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying vec2 vLocalUv;
void main() {
  vec4 wp = world * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(world) * normal);
  vLocalUv = uv;
  gl_Position = viewProjection * wp;
}
`;

const STONE_FS = /* glsl */`
precision mediump float;
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying vec2 vLocalUv;
uniform vec3 uCameraPos;
uniform float uTime;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec3 n = normalize(vNormalW);
  float topFace = smoothstep(0.55, 0.92, n.y);

  // Carved ashlar masonry block joints & chiseled stone grain (0 textures)
  float bx = vWorldPos.x * 1.15 + floor(vWorldPos.y * 2.1) * 0.45;
  float bz = vWorldPos.z * 1.15 + floor(vWorldPos.y * 2.1) * 0.35;
  float by = vWorldPos.y * 2.1;
  float gx = abs(fract(bx) - 0.5);
  float gz = abs(fract(bz) - 0.5);
  float gy = abs(fract(by) - 0.5);
  float sideSeam = smoothstep(0.42, 0.485, max(max(gx, gz), gy));
  float topSeam = smoothstep(0.43, 0.49, max(abs(fract(vWorldPos.x * 0.95) - 0.5), abs(fract(vWorldPos.z * 0.95) - 0.5)));
  float seam = mix(sideSeam, topSeam, topFace);

  float micro = 0.88 + 0.12 * sin(vWorldPos.x * 4.7 + sin(vWorldPos.z * 3.1)) * cos(vWorldPos.y * 6.3 + vWorldPos.z * 2.9);
  float blockVar = 0.90 + 0.16 * hash21(floor(vec2(bx + bz * 0.5, by)));

  // 0.3 Witch Cave unified cool moonlit slate palette (matches caveRockAlbedo)
  vec3 baseStone = vec3(0.245, 0.275, 0.365) * micro * blockVar;
  vec3 topSlab = vec3(0.305, 0.345, 0.445) * micro;
  vec3 col = mix(baseStone, topSlab, topFace);

  // Darken mortar crevices + highlight bevelled slab rim for crisp platform readability
  col *= mix(1.0, 0.60, seam * 0.72);
  float edgeRim = smoothstep(0.32, 0.48, max(abs(vLocalUv.x - 0.5), abs(vLocalUv.y - 0.5))) * topFace;
  col += vec3(0.11, 0.16, 0.25) * edgeRim;

  // Damp waterline darkening on submerged lake pillar bases
  float wet = 1.0 - smoothstep(-3.0, -0.4, vWorldPos.y);
  col *= mix(vec3(1.0), vec3(0.56, 0.66, 0.82), wet * 0.72);

  // Moonlit overhead key + subtle cathedral cool rim bounce
  vec3 moonDir = normalize(vec3(-0.22, 0.92, 0.30));
  float ndl = clamp(dot(n, moonDir), 0.0, 1.0);
  float hemi = 0.52 + 0.48 * clamp(n.y * 0.5 + 0.5, 0.0, 1.0);
  col *= (0.48 + ndl * 0.62) * hemi * 1.18;

  // Subtle silvery moonlit edge sheen so silhouettes stand out crisply over dark lakes
  vec3 viewDir = normalize(uCameraPos - vWorldPos);
  float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
  col += vec3(0.14, 0.21, 0.34) * fresnel * (0.45 + 0.35 * topFace);

  // Match 0.3 Witch Cave linear distance fog (26..118m)
  float dist = length(uCameraPos - vWorldPos);
  float fogF = clamp((dist - 26.0) / 92.0, 0.0, 1.0);
  vec3 fogCol = vec3(0.068, 0.088, 0.145);
  col = mix(col, fogCol, fogF * 0.88);

  gl_FragColor = vec4(col, 1.0);
}
`;

// ---------------------------------------------------------------------------
// 0-Texture Moonlit Jump Guide Rune Overlay (1 merged draw, ALPHA_ADD, discard-free)
// ---------------------------------------------------------------------------
const RUNE_VS = /* glsl */`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec2 vUv;
varying vec3 vWorldPos;
void main() {
  vUv = uv;
  vec4 wp = world * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = viewProjection * wp;
}
`;

const RUNE_FS = /* glsl */`
precision mediump float;
varying vec2 vUv;
varying vec3 vWorldPos;
uniform float uTime;
uniform float uAlpha;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float ang = atan(p.y, p.x);
  float outer = exp(-pow((r - 0.72) * 14.0, 2.0));
  float inner = exp(-pow((r - 0.44) * 16.0, 2.0)) * 0.72;
  float ticks = (0.5 + 0.5 * sin(ang * 8.0 + uTime * 0.85)) * exp(-pow((r - 0.58) * 16.0, 2.0)) * 0.55;
  float crescent = exp(-pow((length(p - vec2(0.08, 0.0)) - 0.24) * 14.0, 2.0))
                 * smoothstep(0.04, 0.24, length(p - vec2(0.20, 0.05)));
  float pulse = 0.76 + 0.24 * sin(uTime * 2.2 + vWorldPos.x * 0.25 + vWorldPos.z * 0.25);
  float mask = (outer + inner + ticks + crescent * 0.9) * smoothstep(1.0, 0.82, r);
  vec3 col = mix(vec3(0.42, 0.70, 1.0), vec3(0.90, 0.96, 1.0), clamp(crescent + outer * 0.5, 0.0, 1.0));
  float a = clamp(mask * pulse * 0.46 * uAlpha, 0.0, 0.72);
  gl_FragColor = vec4(col * 1.15, a);
}
`;

// ---------------------------------------------------------------------------
// Procedural Merged Stone Platform Geometry Builder (0 external models/textures)
// ---------------------------------------------------------------------------
function makeBuilder() {
  return { positions: [], normals: [], uvs: [], indices: [] };
}

function pushPrism(b, cx, cz, yaw, yBottom, yTop, rxBottom, rzBottom, rxTop, rzTop, sides = 8) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const rot = (lx, lz) => [cx + lx * cos + lz * sin, cz - lx * sin + lz * cos];

  // Octagonal chamfered ring points (gives chiseled architectural stone bevels, never plain cubes)
  const ring = [];
  if (sides === 8) {
    const c = 0.76;
    ring.push(
      [-c, -1], [c, -1], [1, -c], [1, c],
      [c, 1], [-c, 1], [-1, c], [-1, -c],
    );
  } else {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
      ring.push([Math.cos(a), Math.sin(a)]);
    }
  }
  const n = ring.length;

  // Side quads (flat-shaded per facet for crisp chiseled stone lighting)
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [u0, v0] = ring[i], [u1, v1] = ring[j];
    const [bx0, bz0] = rot(u0 * rxBottom, v0 * rzBottom);
    const [bx1, bz1] = rot(u1 * rxBottom, v1 * rzBottom);
    const [tx0, tz0] = rot(u0 * rxTop, v0 * rzTop);
    const [tx1, tz1] = rot(u1 * rxTop, v1 * rzTop);

    const ex = bx1 - bx0, ey = 0, ez = bz1 - bz0;
    const fx = tx0 - bx0, fy = yTop - yBottom, fz = tz0 - bz0;
    let nx = ey * fz - ez * fy;
    let ny = ez * fx - ex * fz;
    let nz = ex * fy - ey * fx;
    const len = Math.hypot(nx, ny, nz) || 1;
    // Ensure outward normal points away from center (cx, cz)
    const mx = (bx0 + bx1 + tx0 + tx1) * 0.25 - cx;
    const mz = (bz0 + bz1 + tz0 + tz1) * 0.25 - cz;
    const flip = (nx * mx + nz * mz) < 0 ? -1 : 1;
    nx = (nx / len) * flip;
    ny = (ny / len) * flip;
    nz = (nz / len) * flip;

    // Check triangle geometric normal against outward radial direction in Babylon's left-handed winding
    // (tri = base, base+1, base+2 -> edge1 = v1-v0 = (ex,0,ez), edge2 = v2-v0 = (tx1-bx0, yTop-yBottom, tz1-bz0)).
    const g1x = bx1 - bx0, g1y = 0, g1z = bz1 - bz0;
    const g2x = tx1 - bx0, g2y = yTop - yBottom, g2z = tz1 - bz0;
    const wnx = g1y * g2z - g1z * g2y;
    const wnz = g1x * g2y - g1y * g2x;
    const leftHandOut = (wnx * mx + wnz * mz) < 0;

    const base = b.positions.length / 3;
    b.positions.push(bx0, yBottom, bz0, bx1, yBottom, bz1, tx1, yTop, tz1, tx0, yTop, tz0);
    b.normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
    b.uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    if (leftHandOut) b.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else b.indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }

  // Top cap fan (clean flat walkable surface)
  const centerIdx = b.positions.length / 3;
  b.positions.push(cx, yTop, cz);
  b.normals.push(0, 1, 0);
  b.uvs.push(0.5, 0.5);
  for (let i = 0; i < n; i++) {
    const [u, v] = ring[i];
    const [tx, tz] = rot(u * rxTop, v * rzTop);
    b.positions.push(tx, yTop, tz);
    b.normals.push(0, 1, 0);
    b.uvs.push(u * 0.5 + 0.5, v * 0.5 + 0.5);
  }
  for (let i = 0; i < n; i++) {
    const a = centerIdx + 1 + i;
    const next = centerIdx + 1 + ((i + 1) % n);
    b.indices.push(centerIdx, next, a);
  }
}

function pushPlatformGeometry(b, spec, terrainHeightAt) {
  const hw = spec.width * 0.5;
  const hd = spec.depth * 0.5;
  const groundY = terrainHeightAt ? terrainHeightAt(spec.x, spec.z) : witchCaveHeight(spec.x, spec.z);
  const footY = Math.min(groundY - 1.15, spec.overWater ? -4.85 : groundY - 0.95);
  const yTop = spec.topY;
  const capBottom = yTop - 0.34;
  const collarBottom = capBottom - 0.28;

  // 1. Bevelled walkable stone cap slab
  pushPrism(b, spec.x, spec.z, spec.yaw, capBottom, yTop, hw * 0.94, hd * 0.94, hw, hd, 8);
  // 2. Recessed carved cornice collar beneath the slab
  pushPrism(b, spec.x, spec.z, spec.yaw, collarBottom, capBottom + 0.02, hw * 0.78, hd * 0.78, hw * 0.88, hd * 0.88, 8);
  // 3. Deep tapered octagonal stone pier anchored into the terrain/lakebed (zero floating!)
  const shaftBotScale = spec.overWater ? 0.96 : 0.84;
  pushPrism(b, spec.x, spec.z, spec.yaw, footY, collarBottom + 0.04, hw * shaftBotScale, hd * shaftBotScale, hw * 0.68, hd * 0.68, 8);

  // 4. Grand dais/isle architectural corner buttresses (gives silhouette & ancient cathedral feel)
  if (spec.grand) {
    const cos = Math.cos(spec.yaw), sin = Math.sin(spec.yaw);
    const ox = hw * 0.72, oz = hd * 0.72;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = spec.x + (sx * ox) * cos + (sz * oz) * sin;
        const pz = spec.z - (sx * ox) * sin + (sz * oz) * cos;
        pushPrism(b, px, pz, spec.yaw, footY, yTop - 0.08, 0.36, 0.36, 0.28, 0.28, 6);
      }
    }
  }
}

function pushRuneQuad(b, spec) {
  const half = Math.min(spec.width, spec.depth) * 0.36;
  const cos = Math.cos(spec.yaw), sin = Math.sin(spec.yaw);
  const y = spec.topY + 0.028;
  const corners = [[-half, -half, 0, 0], [half, -half, 1, 0], [half, half, 1, 1], [-half, half, 0, 1]];
  const base = b.positions.length / 3;
  for (const [lx, lz, u, v] of corners) {
    b.positions.push(spec.x + lx * cos + lz * sin, y, spec.z - lx * sin + lz * cos);
    b.normals.push(0, 1, 0);
    b.uvs.push(u, v);
  }
  b.indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
}

function buildMergedMesh(name, b, scene, material, parent) {
  if (!b.positions.length) return null;
  const mesh = new Mesh(name, scene);
  const vd = new VertexData();
  vd.positions = b.positions;
  vd.normals = b.normals;
  vd.uvs = b.uvs;
  vd.indices = b.indices;
  vd.applyToMesh(mesh, false);
  mesh.parent = parent;
  mesh.material = material;
  mesh.isPickable = false;
  mesh.applyFog = false;
  mesh.metadata = { caveNoShadow: true, v03CavePlatform: true };
  return mesh;
}

// ---------------------------------------------------------------------------
// Geometry Math Helpers (zero allocations)
// ---------------------------------------------------------------------------
function pointInPlatform(x, z, spec, margin = 0) {
  const dx = x - spec.x;
  const dz = z - spec.z;
  const cos = Math.cos(spec.yaw), sin = Math.sin(spec.yaw);
  // Inverse rotation matching rot(lx, lz) = (lx*cos + lz*sin, -lx*sin + lz*cos)
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  return Math.abs(lx) <= spec.width * 0.5 + margin && Math.abs(lz) <= spec.depth * 0.5 + margin;
}

function capsuleClearance(x, z, ax, az, bx, bz, halfWidth) {
  const dx = bx - ax, dz = bz - az;
  const len2 = dx * dx + dz * dz;
  const t = len2 > 1e-6 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2)) : 0;
  const px = ax + dx * t, pz = az + dz * t;
  return halfWidth - Math.hypot(x - px, z - pz);
}

function poolHeightAt(x, z) {
  let best = -Infinity;
  for (let i = 0; i < CAVE_POOLS.length; i++) {
    const p = CAVE_POOLS[i];
    const d = Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz);
    if (d <= 1.08 && p.height > best) best = p.height;
  }
  return best;
}

// Walk prototype chain to find the underlying CaveNavigation instance so
// cave-gate/cave-dungeon wrappers automatically inherit platformClearance.
function findBaseCaveNav(nav) {
  let cur = nav;
  while (cur) {
    if (typeof cur.clearanceAt === 'function' && Object.prototype.hasOwnProperty.call(cur, 'sharedRouteGrids')) {
      return cur;
    }
    const proto = Object.getPrototypeOf(cur);
    if (!proto || proto === Object.prototype) break;
    cur = proto;
  }
  return nav && typeof nav.clearanceAt === 'function' ? nav : null;
}

// ---------------------------------------------------------------------------
// Public Factory: createV03CavePlatforms(world, options)
// ---------------------------------------------------------------------------
export function createV03CavePlatforms(world, { ios = false } = {}) {
  const scene = world?.scene;
  let active = false;
  let domainHidden = false;
  let disposed = false;
  let unlockedStage = 0;
  let navStageApplied = -1;
  let boundNav = null;
  let root = null;
  let stoneMat = null;
  let runeMat = null;
  let shrineMat = null;
  let shrineNode = null;
  let shrineGem = null;
  let shrineClaimed = false;
  const buckets = new Map(); // stage -> { node, stone, rune, lift }
  const activeSolids = [];

  // Safe fall-recovery tracking (zero HP loss on water fall)
  const lastSafe = { valid: false, x: -42, y: 0, z: 43 };
  let rescueCooldown = 0;

  function platformUnlocked(spec) {
    return spec.minStage <= unlockedStage;
  }

  function makeSolid(spec) {
    const hw = spec.width * 0.5;
    const hd = spec.depth * 0.5;
    return {
      id: spec.id,
      shape: 'box',
      x: spec.x,
      z: spec.z,
      yaw: spec.yaw,
      halfWidth: hw,
      halfDepth: hd,
      radius: Math.hypot(hw, hd),
      height: Math.max(0.6, spec.topY + 4.5),
      topY: spec.topY,
      course: spec.course,
      minStage: spec.minStage,
      overWater: spec.overWater,
      source: 'cave-platform',
    };
  }

  function platformClearanceFn(x, z, radius = 0, over = null) {
    if (!active || domainHidden || !over || !over.has(CAVE_PLATFORM_CORRIDOR)) return -100;
    let best = -100;
    for (let i = 0; i < LAKE_CORRIDORS.length; i++) {
      const c = LAKE_CORRIDORS[i];
      if (c.minStage > unlockedStage) continue;
      const clr = capsuleClearance(x, z, c.ax, c.az, c.bx, c.bz, c.halfWidth);
      if (clr > best) best = clr;
    }
    return best;
  }

  function attachNavHook() {
    const base = findBaseCaveNav(world?.navigation);
    if (!base) return;
    if (boundNav && boundNav !== base && boundNav.platformClearance === platformClearanceFn) {
      boundNav.platformClearance = null;
    }
    boundNav = base;
    base.platformClearance = platformClearanceFn;
  }

  function detachNavHook() {
    if (boundNav && boundNav.platformClearance === platformClearanceFn) {
      boundNav.platformClearance = null;
    }
    boundNav = null;
  }

  function syncNavLayer(force = false) {
    if (!active || !world?.navigation) return;
    attachNavHook();
    if (!force && navStageApplied === unlockedStage && activeSolids.length) return;
    activeSolids.length = 0;
    for (let i = 0; i < CAVE_PLATFORM_SPECS.length; i++) {
      const spec = CAVE_PLATFORM_SPECS[i];
      if (platformUnlocked(spec)) activeSolids.push(makeSolid(spec));
    }
    try {
      syncCaveNavLayer(world, 'v03-cave-platforms', {
        key: `stage:${unlockedStage}`,
        obstacles: activeSolids.slice(),
        removedIds: CAVE_PLATFORM_IDS,
      });
    } catch (error) {
      console.warn('[MoonForest 0.3] cave platform nav sync skipped', error);
    }
    navStageApplied = unlockedStage;
  }

  function syncEnabled() {
    const showRoot = active && !domainHidden;
    if (root && !root.isDisposed?.()) root.setEnabled(showRoot);
    for (const [st, entry] of buckets) {
      const unlocked = st <= unlockedStage;
      const show = showRoot && unlocked;
      if (entry.node && !entry.node.isDisposed?.()) entry.node.setEnabled(show);
    }
  }

  function buildMeshes() {
    if (!scene || scene.isDisposed || typeof scene.getUniqueId !== 'function') return;
    root = new TransformNode('v03-cave-platforms', scene);
    const hAt = (x, z) => world.terrain?.heightAt?.(x, z) ?? witchCaveHeight(x, z);

    stoneMat = new ShaderMaterial('v03-cave-platform-stone-mat', scene,
      { vertexSource: STONE_VS, fragmentSource: STONE_FS },
      {
        attributes: ['position', 'normal', 'uv'],
        uniforms: ['world', 'viewProjection', 'uCameraPos', 'uTime'],
        needAlphaBlending: false,
      });
    stoneMat.backFaceCulling = false;
    stoneMat.setVector3('uCameraPos', new Vector3(0, 6, 0));
    stoneMat.setFloat('uTime', 0);

    runeMat = new ShaderMaterial('v03-cave-platform-rune-mat', scene,
      { vertexSource: RUNE_VS, fragmentSource: RUNE_FS },
      {
        attributes: ['position', 'uv'],
        uniforms: ['world', 'viewProjection', 'uTime', 'uAlpha'],
        needAlphaBlending: true,
      });
    runeMat.backFaceCulling = false;
    runeMat.disableDepthWrite = true;
    runeMat.alphaMode = Constants.ALPHA_ADD;
    runeMat.setFloat('uTime', 0);
    runeMat.setFloat('uAlpha', ios ? 0.85 : 1.0);

    for (const st of STAGE_BUCKETS) {
      const specs = CAVE_PLATFORM_SPECS.filter(s => s.minStage === st);
      if (!specs.length) continue;
      const node = new TransformNode(`v03-cave-platforms-stage-${st}`, scene);
      node.parent = root;
      const stoneB = makeBuilder();
      const runeB = makeBuilder();
      for (const spec of specs) {
        pushPlatformGeometry(stoneB, spec, hAt);
        if (spec.rune > 0) pushRuneQuad(runeB, spec);
      }
      const stone = buildMergedMesh(`v03-cave-platforms-stone-s${st}`, stoneB, scene, stoneMat, node);
      const rune = buildMergedMesh(`v03-cave-platforms-runes-s${st}`, runeB, scene, runeMat, node);
      const initiallyOpen = st <= unlockedStage;
      const lift = initiallyOpen ? 1 : 0;
      node.position.y = (1 - lift) * -RISE_DEPTH;
      buckets.set(st, { node, stone, rune, lift });
    }

    // Bonus Moonlit Oculus Blessing Shrine atop Course 3's Central Lake Isle (-22.0, 8.8)
    const stage0 = buckets.get(0)?.node ?? root;
    shrineNode = new TransformNode('v03-cave-oculus-shrine', scene);
    shrineNode.parent = stage0;
    shrineNode.position.set(CAVE_OCULUS_SHRINE.x, CAVE_OCULUS_SHRINE.topY, CAVE_OCULUS_SHRINE.z);

    const shrineStone = makeBuilder();
    pushPrism(shrineStone, 0, 0, 0, 0, 0.24, 0.95, 0.95, 0.82, 0.82, 8);
    pushPrism(shrineStone, 0, 0, 0, 0.22, 1.02, 0.44, 0.44, 0.34, 0.34, 8);
    buildMergedMesh('v03-oculus-shrine-pedestal', shrineStone, scene, stoneMat, shrineNode);

    shrineMat = new ShaderMaterial('v03-oculus-shrine-gem-mat', scene,
      { vertexSource: RUNE_VS, fragmentSource: RUNE_FS },
      {
        attributes: ['position', 'uv'],
        uniforms: ['world', 'viewProjection', 'uTime', 'uAlpha'],
        needAlphaBlending: true,
      });
    shrineMat.backFaceCulling = false;
    shrineMat.disableDepthWrite = true;
    shrineMat.alphaMode = Constants.ALPHA_ADD;
    shrineMat.setFloat('uTime', 0);
    shrineMat.setFloat('uAlpha', 1.0);

    const gemB = makeBuilder();
    pushPrism(gemB, 0, 0, 0, 0.0, 0.38, 0.02, 0.02, 0.26, 0.26, 6);
    pushPrism(gemB, 0, 0, 0, 0.38, 0.76, 0.26, 0.26, 0.02, 0.02, 6);
    shrineGem = buildMergedMesh('v03-oculus-shrine-gem', gemB, scene, shrineMat, shrineNode);
    if (shrineGem) shrineGem.position.y = 1.24;

    syncEnabled();
  }

  function release() {
    active = false;
    detachNavHook();
    releaseCaveNavLayer(world, 'v03-cave-platforms');
    navStageApplied = -1;
    activeSolids.length = 0;
    lastSafe.valid = false;
    rescueCooldown = 0;
    for (const entry of buckets.values()) {
      try { entry.stone?.dispose(false, false); } catch { /* ignore */ }
      try { entry.rune?.dispose(false, false); } catch { /* ignore */ }
      try { entry.node?.dispose(false, false); } catch { /* ignore */ }
    }
    buckets.clear();
    try { shrineGem?.dispose(false, false); } catch { /* ignore */ }
    try { shrineNode?.dispose(false, false); } catch { /* ignore */ }
    shrineGem = null;
    shrineNode = null;
    try { stoneMat?.dispose(); } catch { /* ignore */ }
    try { runeMat?.dispose(); } catch { /* ignore */ }
    try { shrineMat?.dispose(); } catch { /* ignore */ }
    stoneMat = null;
    runeMat = null;
    shrineMat = null;
    try { root?.dispose(false, false); } catch { /* ignore */ }
    root = null;
  }

  function onMapChanged() {
    release();
    if (disposed || !world.cave || world.mapId !== 'witch-cave' || !scene || scene.isDisposed) return;
    active = true;
    try {
      buildMeshes();
      syncNavLayer(true);
    } catch (error) {
      console.warn('[MoonForest 0.3] cave platforms setup skipped', error);
      release();
    }
  }

  function setStage(stage) {
    const next = Math.max(0, Math.min(3, Number.isFinite(stage) ? Math.floor(stage) : 0));
    if (next === unlockedStage) {
      if (active) attachNavHook();
      return;
    }
    unlockedStage = next;
    if (active) {
      syncNavLayer(true);
      syncEnabled();
    }
  }

  function topAt(x, z, margin = 0.08) {
    if (!active || domainHidden) return -Infinity;
    let best = -Infinity;
    for (let i = 0; i < CAVE_PLATFORM_SPECS.length; i++) {
      const spec = CAVE_PLATFORM_SPECS[i];
      if (!platformUnlocked(spec)) continue;
      if (pointInPlatform(x, z, spec, margin) && spec.topY > best) {
        best = spec.topY;
      }
    }
    return best;
  }

  // Returns true when the player is near or traversing a lake-bridge corridor
  // so JumpSurfaces passes CAVE_PLATFORM_CORRIDOR into CaveNavigation.move.
  function allowsCorridor(from, to, jump, supportSolid) {
    if (!active || domainHidden) return false;
    if (supportSolid?.source === 'cave-platform' && supportSolid.overWater) return true;
    if (!jump?.flying && !supportSolid) return false;
    const fx = from?.x ?? 0, fz = from?.z ?? 0;
    const tx = to?.x ?? fx, tz = to?.z ?? fz;
    for (let i = 0; i < LAKE_CORRIDORS.length; i++) {
      const c = LAKE_CORRIDORS[i];
      if (c.minStage > unlockedStage) continue;
      if (capsuleClearance(fx, fz, c.ax, c.az, c.bx, c.bz, c.halfWidth + 1.4) >= 0 ||
          capsuleClearance(tx, tz, c.ax, c.az, c.bx, c.bz, c.halfWidth + 1.4) >= 0) {
        return true;
      }
    }
    return false;
  }

  // Zero-damage lunar fall-recovery when a player misses a lake stepping-stone jump.
  function checkWaterRescue(dt, actorPos, jump, jumpSurfaces, onRescue) {
    if (!active || domainHidden || !actorPos) return false;
    if (rescueCooldown > 0) rescueCooldown = Math.max(0, rescueCooldown - dt);

    const grounded = !jump?.flying && !jump?.carried;
    const onPlatform = jumpSurfaces?.supportSolid?.source === 'cave-platform';
    const baseClr = caveClearance(actorPos.x, actorPos.z);

    if (grounded && (onPlatform || baseClr >= 0.45)) {
      lastSafe.valid = true;
      lastSafe.x = actorPos.x;
      lastSafe.y = actorPos.y;
      lastSafe.z = actorPos.z;
      return false;
    }

    const poolY = poolHeightAt(actorPos.x, actorPos.z);
    const feetY = actorPos.y + Math.max(0, jump?.height ?? 0);
    const fellIntoWater =
      (poolY > -50 && feetY <= poolY + 0.55) ||
      (grounded && !onPlatform && baseClr < -0.05);

    if (fellIntoWater && rescueCooldown <= 0) {
      rescueCooldown = 0.75;
      const rx = lastSafe.valid ? lastSafe.x : -42;
      const rz = lastSafe.valid ? lastSafe.z : 43;
      const ry = lastSafe.valid ? lastSafe.y : (world.terrain?.heightAt?.(rx, rz) ?? 0);
      jump?.reset?.();
      jumpSurfaces?.reset?.();
      actorPos.set(rx, ry, rz);
      onRescue?.();
      return true;
    }
    return false;
  }

  function update(seconds, dt = 0.016) {
    if (!active || domainHidden || disposed || !scene || scene.isDisposed) return;
    attachNavHook();
    const step = Math.min(0.05, Math.max(0, dt || 0.016));
    const camPos = world.camera?.globalPosition ?? world.camera?.position;
    if (stoneMat) {
      if (camPos) stoneMat.setVector3('uCameraPos', camPos);
      stoneMat.setFloat('uTime', seconds);
    }
    if (runeMat) runeMat.setFloat('uTime', seconds);
    if (shrineMat) {
      shrineMat.setFloat('uTime', seconds);
      shrineMat.setFloat('uAlpha', shrineClaimed ? 0.32 : 1.0);
    }
    if (shrineGem && !shrineGem.isDisposed?.()) {
      shrineGem.rotation.y = seconds * 1.35;
      shrineGem.position.y = 1.24 + Math.sin(seconds * 2.5) * 0.11;
    }

    // Smoothly raise newly unlocked shortcut bridges from the mirror lake!
    for (const [st, entry] of buckets) {
      const target = st <= unlockedStage ? 1 : 0;
      if (entry.lift !== target) {
        entry.lift = target > entry.lift
          ? Math.min(1, entry.lift + step * 0.9)
          : Math.max(0, entry.lift - step * 1.4);
        const eased = entry.lift * entry.lift * (3 - 2 * entry.lift);
        if (entry.node && !entry.node.isDisposed?.()) {
          entry.node.position.y = (1 - eased) * -RISE_DEPTH;
        }
      }
    }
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

  if (world?.cave && world.mapId === 'witch-cave') onMapChanged();

  return {
    get active() { return active; },
    get domainHidden() { return domainHidden; },
    get stage() { return unlockedStage; },
    get shrineClaimed() { return shrineClaimed; },
    set shrineClaimed(v) { shrineClaimed = v === true; },
    onMapChanged,
    setStage,
    topAt,
    allowsCorridor,
    checkWaterRescue,
    update,
    setDomainHidden,
    dispose,
    inspect() {
      return {
        active,
        domainHidden,
        stage: unlockedStage,
        totalPlatforms: CAVE_PLATFORM_SPECS.length,
        activePlatforms: activeSolids.length,
        bucketCount: buckets.size,
        shrineClaimed,
      };
    },
  };
}
