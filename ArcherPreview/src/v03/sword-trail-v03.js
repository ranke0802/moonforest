// MoonForest 0.4 sword trail: one cut of ink that follows the real blade.
// Strictly isolated from 0.2 (`src/sword-trail.js` remains untouched for 0.2).
// 2026-12-23 (user: "기존 스킬들은 퀄리티 업이 필요함"): before, a grey fan reached from the guard to half a blade past the
// tip, over her own body, through the wind-up as well, and a light cut and a heavy one looked alike. Now:
//   - a crescent on the path of the blade's point: a point at its tail, a belly, a short head; its inner side closes
//     on the edge as it ages. It reaches a few centimetres past the steel, not half a blade.
//   - it is drawn as strongly as the point is quick and only faintly outside the live part of the cut.
//   - a thin dark contour, a bright edge that lives in the newest third, torn dry-brush ink behind it.
//   - light: a slim pale-steel cut. attack: wider. heavy: a broad split stroke with a moonlit edge. ember (the answer
//     to a perfect parry): the same with a glowing edge.
//   - a thrust, whose point runs along the blade, is a needle turned to the eye.
//   - steel flecks and ink splinters leave the point along the cut and lie in their own flight.
// Two draws while a blade cuts, none otherwise; fixed rings, no allocation per frame; shares the scene's brush atlas.
import { Constants, Mesh, ShaderMaterial, VertexBuffer, VertexData } from '@babylonjs/core';
import { CAVE_FOG_GLSL } from '../cave-fog-cover.js';
import { bindCaveFogMaterial } from '../cave-fog-binding.js';
import { SWORD_TRAIL_TIERS, resolveSwordTrailTier } from '../sword-trail.js';
import { VFX_GLSL_HUE_RAMP } from './vfx-palette.js';
import { acquireVfxAtlas, releaseVfxAtlas } from './vfx-atlas.js';

const TRAIL_SEGS = 64;
const SAMPLE_CAP = 48;
const SPLASH_CAP = 96;
const EPSILON = 1e-8;
const NO_VIEW = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); // before the first drawn frame

const catmull = (p0, p1, p2, p3, t) => {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
};

// Deterministic pseudo-random helper (0-alloc, test-reproducible scatter)
const fract = x => x - Math.floor(x);
const hash01 = n => fract(Math.sin(n * 12.9898 + 78.233) * 43758.5453);

const vertexSource = `
  precision highp float;
  attribute vec3 position;
  attribute vec2 uv;
  attribute vec2 trailMeta;
  attribute vec3 trailTint;
  uniform mat4 world;
  uniform mat4 viewProjection;
  varying vec2 vUV;
  varying vec2 vMeta;
  varying vec3 vShape;
  varying vec3 vWorldPos;
  void main(void){
    vUV = uv;
    vMeta = trailMeta;
    vShape = trailTint;
    vec4 wp = world * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = viewProjection * wp;
  }
`;

const fragmentSource = `
  precision highp float;
  uniform sampler2D uAtlas;
  varying vec2 vUV;       // x: metres along the path of the point (lies still in the world), y: across (0 inner side .. 1 past the point)
  varying vec2 vMeta;     // x: age (0..1), y: tier (0 light .. 3 ember)
  varying vec3 vShape;    // x: strength (speed of the point, live part of the cut), y: place from the head (0) to the tail (1), z: 1 for a thrust
  varying vec3 vWorldPos;
  ${CAVE_FOG_GLSL}
  ${VFX_GLSL_HUE_RAMP}
  void main(void){
    if (caveFogHidesInk(vWorldPos)) discard;
    float dead = vMeta.x, power = vShape.x;
    if (dead >= 0.992 || power < 0.02) { gl_FragColor = vec4(0.0); return; }
    float along = vUV.x, tier = vMeta.y, behind = vShape.y, needle = vShape.z;
    float heavy = smoothstep(1.2, 2.0, tier), ember = smoothstep(2.4, 2.9, tier);
    // A thrust has its bright line in the middle and an ink side on either hand.
    float across = mix(vUV.y, 1.0 - abs(vUV.y - 0.5) * 2.0, needle);

    vec4 flow = texture2D(uAtlas, vec2(along * 0.33, across * 0.60 + 0.20));
    vec4 hair = texture2D(uAtlas, vec2(along * 0.62 + (flow.g - 0.5) * 0.10, 0.34 + across * 0.52));
    vec4 fine = texture2D(uAtlas, vec2(along * 1.30, across * 1.70 + flow.g * 0.10));
    float bristle = hair.r * 0.72 + fine.r * 0.28;

    float fade = 1.0 - smoothstep(0.42, 1.0, dead);
    float edgeAt = mix(0.88, 1.0, needle), contour = mix(smoothstep(0.945, 0.965, across) * (1.0 - smoothstep(0.985, 1.0, across)), 0.0, needle);

    // The ink: thick beside the edge, torn into hairs on its inner side and toward its tail.
    float depth = smoothstep(0.0, 0.86, across);
    float tear = mix(0.92, 0.10, depth) + behind * 0.34 + dead * 0.62 - heavy * 0.16;
    float ink = smoothstep(tear, tear + 0.20, bristle * 0.80 + flow.g * 0.36) * (1.0 - smoothstep(0.93, 0.97, across) * (1.0 - needle));
    // A broad stroke splits: two channels of paper run through it.
    float split = 1.7 - smoothstep(0.0, 0.030, abs(across - 0.60 - (flow.g - 0.5) * 0.10)) - 0.7 * smoothstep(0.0, 0.022, abs(across - 0.36 - (flow.g - 0.5) * 0.12));
    ink *= 1.0 - heavy * clamp(split, 0.0, 1.0) * smoothstep(0.10, 0.45, behind + dead) * 0.85;
    ink *= fade;

    // The edge: narrow, white where the steel has just passed, gone behind the newest part of the cut.
    float width = mix(0.034, 0.060, heavy) + needle * 0.10;
    float d = (across - edgeAt) / width;
    float fresh = (1.0 - smoothstep(0.05, mix(0.46, 0.66, heavy), behind)) * (1.0 - smoothstep(0.10, 0.62, dead));
    float edge = exp(-d * d) * fresh * (0.80 + 0.20 * bristle);
    float gleam = exp(-d * d * 0.16) * step(across, edgeAt + 0.03) * fresh * mix(0.16, 0.42, heavy) * (0.45 + 0.75 * fine.r);

    vec3 pigment = vec3(0.026, 0.028, 0.038);
    vec3 steel = mix(vec3(0.44, 0.52, 0.62), vec3(0.30, 0.46, 0.74), heavy);
    steel = mix(steel, vec3(0.92, 0.27, 0.08), ember);
    vec3 white = mix(vec3(0.93, 0.95, 0.98), vec3(1.0, 0.88, 0.68), ember);
    float inkA = clamp(ink * mix(0.50, 0.80, heavy) + contour * fade * mix(0.42, 0.66, heavy), 0.0, 0.86) * power;
    // A breath of steel in the ink keeps the stroke visible at night.
    vec3 body = mix(pigment, steel, 0.10 + 0.16 * heavy * bristle + 0.20 * ember);
    float lightA = clamp(edge + gleam * 0.7, 0.0, 1.0) * power;
    vec3 lit = vfxHueRamp(clamp(edge * 1.05 + gleam * 0.35, 0.0, 1.0), steel * 0.75, mix(steel, white, 0.35), white);
    float a = clamp(inkA + lightA * (1.0 - inkA) * 0.92, 0.0, 0.95);
    gl_FragColor = vec4(body * inkA * (1.0 - lightA) + lit * lightA, a);
  }
`;

// Steel flecks and ink splinters: slim lozenges that lie in the direction they fly (one draw, fixed ring).
const splashVertexSource = `
  precision highp float;
  attribute vec3 position;
  attribute vec4 splashQuad;  // xy: corner (-1..1), z: half thickness (m), w: angle of its flight on the screen
  attribute vec4 splashMeta;  // x: age (0..1), y: 0 ink .. 1 bright steel, 2 glowing, z: length over thickness, w: seed
  uniform mat4 viewProjection;
  uniform mat4 view;
  varying vec2 vCorner;
  varying vec4 vMeta;
  varying vec3 vWorldPos;
  void main(void){
    float age01 = splashMeta.x;
    if (age01 >= 0.995 || splashQuad.z <= 0.0001) {
      vCorner = vec2(0.0);
      vMeta = vec4(1.0, 0.0, 1.0, 0.0);
      vWorldPos = position;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vec3 camRight = vec3(view[0][0], view[1][0], view[2][0]);
    vec3 camUp = vec3(view[0][1], view[1][1], view[2][1]);
    float c = cos(splashQuad.w), s = sin(splashQuad.w);
    vec2 stretched = vec2(splashQuad.x * splashMeta.z, splashQuad.y);
    vec2 rot = vec2(stretched.x * c - stretched.y * s, stretched.x * s + stretched.y * c);
    vec3 wp = position + (camRight * rot.x + camUp * rot.y) * splashQuad.z * (1.0 - age01 * 0.45);
    vCorner = splashQuad.xy;
    vMeta = splashMeta;
    vWorldPos = wp;
    gl_Position = viewProjection * vec4(wp, 1.0);
  }
`;

const splashFragmentSource = `
  precision highp float;
  uniform sampler2D uAtlas;
  varying vec2 vCorner;
  varying vec4 vMeta;
  varying vec3 vWorldPos;
  ${CAVE_FOG_GLSL}
  void main(void){
    if (caveFogHidesInk(vWorldPos)) discard;
    float age01 = vMeta.x;
    if (age01 >= 0.995) discard;
    float bright = clamp(vMeta.y, 0.0, 1.0), glow = clamp(vMeta.y - 1.0, 0.0, 1.0);
    // Sharp in front, drawn out behind, a chipped side.
    float x = vCorner.x, half0 = x > 0.35 ? (1.0 - x) / 0.65 : 0.12 + 0.88 * pow((x + 1.0) / 1.35, 1.4);
    float chip = texture2D(uAtlas, vec2(x * 0.30 + vMeta.w, vMeta.w * 3.1)).g - 0.5;
    float side = abs(vCorner.y) / max(0.05, half0 * (0.92 + chip * 0.5));
    if (side > 1.0) discard;
    float fade = 1.0 - smoothstep(0.55, 1.0, age01);
    vec3 ink = vec3(0.030, 0.032, 0.042);
    vec3 light = mix(vec3(0.90, 0.93, 0.98), mix(vec3(1.0, 0.86, 0.58), vec3(0.86, 0.22, 0.06), age01), glow);
    float core = (1.0 - smoothstep(0.30, 0.62, side)) * bright;
    float a = fade * mix(0.88, 0.94, bright);
    gl_FragColor = vec4(mix(ink, light, core) * a, a);
  }
`;

// shown(): the player's own setting, for the blades of others: asked each frame, so turning it off reaches them at once.
export function createSwordTrailV03(scene, { shown = null, enabled = shown?.() ?? true, prepare = true, onError = () => {}, compile = (material, mesh) => material.forceCompilationAsync(mesh) } = {}) {
  const atlas = acquireVfxAtlas(scene);
  const vertCount = (TRAIL_SEGS + 1) * 2;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const meta = new Float32Array(vertCount * 2);
  const tints = new Float32Array(vertCount * 3);
  const indices = [];
  for (let i = 0; i < TRAIL_SEGS; i++) {
    const a = i * 2, b = a + 2;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
  }

  const mesh = new Mesh('player-sword-trail', scene);
  const data = new VertexData();
  data.positions = positions;
  data.uvs = uvs;
  data.indices = indices;
  data.applyToMesh(mesh, true);
  mesh.setVerticesData('trailMeta', meta, true, 2);
  mesh.setVerticesData('trailTint', tints, true, 3);

  const material = new ShaderMaterial('player-sword-trail-v03-material', scene, { vertexSource, fragmentSource }, {
    attributes: ['position', 'uv', 'trailMeta', 'trailTint'],
    uniforms: ['world', 'viewProjection', 'caveFogRect', 'caveFogActive', 'caveFogOrigin'],
    samplers: ['uAtlas', 'caveFogMap'],
    needAlphaBlending: true,
  });
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  material.alphaMode = Constants.ALPHA_PREMULTIPLIED;
  material.depthFunction = Constants.LEQUAL;
  if (atlas) material.setTexture('uAtlas', atlas);
  bindCaveFogMaterial(scene, material);
  material.onBindObservable.add(() => bindCaveFogMaterial(scene, material, material._activeEffect));

  mesh.material = material;
  mesh.isPickable = false;
  mesh.receiveShadows = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.setEnabled(false);

  // ---- flecks and splinters: one pooled draw ----
  const splashVerts = SPLASH_CAP * 4;
  const splashPos = new Float32Array(splashVerts * 3);
  const splashQuad = new Float32Array(splashVerts * 4);
  const splashMeta = new Float32Array(splashVerts * 4);
  const splashIndices = new Uint16Array(SPLASH_CAP * 6);
  const quadCorners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  for (let i = 0; i < SPLASH_CAP; i++) {
    const vBase = i * 4;
    for (let c = 0; c < 4; c++) {
      const q = (vBase + c) * 4;
      splashQuad[q] = quadCorners[c][0];
      splashQuad[q + 1] = quadCorners[c][1];
      splashQuad[q + 2] = 0;
      splashQuad[q + 3] = 0;
      splashMeta[q] = 1; // dead initially
    }
    const idx = i * 6;
    splashIndices[idx] = vBase;
    splashIndices[idx + 1] = vBase + 1;
    splashIndices[idx + 2] = vBase + 2;
    splashIndices[idx + 3] = vBase + 2;
    splashIndices[idx + 4] = vBase + 1;
    splashIndices[idx + 5] = vBase + 3;
  }
  const splashMesh = new Mesh('player-sword-trail-splash', scene);
  const sData = new VertexData();
  sData.positions = splashPos;
  sData.indices = splashIndices;
  sData.applyToMesh(splashMesh, true);
  splashMesh.setVerticesData('splashQuad', splashQuad, true, 4);
  splashMesh.setVerticesData('splashMeta', splashMeta, true, 4);

  const splashMaterial = new ShaderMaterial('player-sword-trail-splash-v03-material', scene, {
    vertexSource: splashVertexSource,
    fragmentSource: splashFragmentSource,
  }, {
    attributes: ['position', 'splashQuad', 'splashMeta'],
    uniforms: ['viewProjection', 'view', 'caveFogRect', 'caveFogActive', 'caveFogOrigin'],
    samplers: ['uAtlas', 'caveFogMap'],
    needAlphaBlending: true,
  });
  splashMaterial.backFaceCulling = false;
  splashMaterial.disableDepthWrite = true;
  splashMaterial.alphaMode = Constants.ALPHA_PREMULTIPLIED;
  splashMaterial.depthFunction = Constants.LEQUAL;
  if (atlas) splashMaterial.setTexture('uAtlas', atlas);
  bindCaveFogMaterial(scene, splashMaterial);
  splashMaterial.onBindObservable.add(() => bindCaveFogMaterial(scene, splashMaterial, splashMaterial._activeEffect));

  splashMesh.material = splashMaterial;
  splashMesh.isPickable = false;
  splashMesh.receiveShadows = false;
  splashMesh.alwaysSelectAsActiveMesh = true;
  splashMesh.setEnabled(false);

  // Pre-allocated fixed particle ring (0-alloc per frame!)
  const splashes = Array.from({ length: SPLASH_CAP }, () => ({
    active: false,
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    age: 0, life: 0.34, size: 0.02, angle: 0, shade: 0, stretch: 4, seed: 0,
  }));
  let splashCursor = 0;
  let splashSerial = 0;
  let liveSplashes = 0;

  // Pre-allocated fixed ring buffer of blade stations (0 per-frame object allocations!)
  const ring = Array.from({ length: SAMPLE_CAP }, () => ({
    gx: 0, gy: 0, gz: 0, tx: 0, ty: 0, tz: 0, bladeLen: 1.0,
    born: 0, life: 0.24, arcLen: 0, tierNum: 0, power: 0, needle: 0,
  }));
  // The cut being drawn: whether its live part has been seen, and the strength of the last station (it never jumps).
  let cutAction = null, cutLive = false, lastPower = 0;
  let head = 0, count = 0, cumArc = 0;
  let lastTime = null, lastTier = null;
  let disposed = false, prepared = !prepare, preparing = null, failed = false;

  const safeError = error => { try { onError(error); } catch { /* ignore */ } };
  function warm() {
    if (prepared || preparing || disposed || failed) return;
    preparing = Promise.resolve()
      .then(() => (disposed ? null : Promise.all([compile(material, mesh), compile(splashMaterial, splashMesh)])))
      .then(() => { if (!disposed) prepared = true; }, error => { failed = true; safeError(error); })
      .finally(() => { preparing = null; });
  }
  if (enabled) warm();

  function clear() {
    if (!count && !liveSplashes && lastTime === null && lastTier === null) return;
    head = 0; count = 0; cumArc = 0; lastTime = null; lastTier = null;
    cutAction = null; cutLive = false; lastPower = 0;
    liveSplashes = 0;
    for (let i = 0; i < SPLASH_CAP; i++) splashes[i].active = false;
    mesh.setEnabled(false);
    splashMesh.setEnabled(false);
  }

  // Thrown off the point along the cut: a light cut leaves a few, a heavy one a handful, with broken edges between.
  function emitSplashes(gx, gy, gz, tx, ty, tz, dvx, dvy, dvz, tipDist, tierNum, power) {
    if (tipDist < 0.06 || power < 0.45) return;
    const isHeavy = tierNum >= 2, ember = tierNum >= 3;
    const emitCount = isHeavy ? 3 : tierNum >= 1 ? 2 : 1;
    const invD = 1 / tipDist, tanX = dvx * invD, tanY = dvy * invD, tanZ = dvz * invD;
    const bx = tx - gx, by = ty - gy, bz = tz - gz;
    const bLen = Math.sqrt(bx * bx + by * by + bz * bz) || 1;
    const outX = bx / bLen, outY = by / bLen, outZ = bz / bLen;
    for (let k = 0; k < emitCount; k++) {
      const p = splashes[splashCursor];
      splashCursor = (splashCursor + 1) % SPLASH_CAP;
      const n = ++splashSerial * 17.31 + k * 5.77;
      const h0 = hash01(n), h1 = hash01(n + 1.3), h2 = hash01(n + 2.7), h3 = hash01(n + 4.1), h4 = hash01(n + 5.9);
      const along = 0.72 + h0 * 0.32, back = h1 * tipDist;
      p.x = gx + bx * along - tanX * back;
      p.y = gy + by * along - tanY * back;
      p.z = gz + bz * along - tanZ * back;
      const speed = (isHeavy ? 5.0 + h4 * 6.0 : 3.2 + h4 * 3.6), spread = isHeavy ? 1.7 : 1.1;
      p.vx = tanX * speed + outX * (0.3 + h2 * 1.4) + (h3 - 0.5) * spread;
      p.vy = tanY * speed + outY * (0.3 + h2 * 1.4) + (h0 - 0.35) * spread;
      p.vz = tanZ * speed + outZ * (0.3 + h2 * 1.4) + (h1 - 0.5) * spread;
      p.age = 0;
      p.life = isHeavy ? 0.20 + h2 * 0.24 : 0.14 + h2 * 0.14;
      p.shade = h3 > (isHeavy ? 0.52 : 0.62) ? (ember ? 2 : 1) : 0;
      p.size = (isHeavy ? 0.011 + h0 * 0.014 : 0.008 + h0 * 0.008) * (p.shade ? 0.85 : 1.25);
      p.stretch = p.shade ? 6 + h1 * 7 : 3 + h1 * 4;
      p.seed = h2;
      p.active = true;
    }
  }

  function stepSplashes(dt) {
    if (!liveSplashes && !splashes[(splashCursor + SPLASH_CAP - 1) % SPLASH_CAP].active) return;
    let alive = 0;
    const stepDt = Math.max(0, Math.min(0.08, dt));
    const drag = Math.exp(-3.4 * stepDt), view = scene.getViewMatrix()?.m ?? NO_VIEW;
    for (let i = 0; i < SPLASH_CAP; i++) {
      const p = splashes[i];
      const vBase = i * 4;
      if (!p.active) {
        for (let c = 0; c < 4; c++) {
          splashMeta[(vBase + c) * 4] = 1;
          splashQuad[(vBase + c) * 4 + 2] = 0;
        }
        continue;
      }
      p.age += stepDt;
      if (p.age >= p.life) {
        p.active = false;
        for (let c = 0; c < 4; c++) {
          splashMeta[(vBase + c) * 4] = 1;
          splashQuad[(vBase + c) * 4 + 2] = 0;
        }
        continue;
      }
      p.x += p.vx * stepDt;
      p.y += p.vy * stepDt;
      p.z += p.vz * stepDt;
      p.vx *= drag;
      p.vy = p.vy * drag - 7.5 * stepDt;
      p.vz *= drag;
      p.angle = Math.atan2(p.vx * view[1] + p.vy * view[5] + p.vz * view[9], p.vx * view[0] + p.vy * view[4] + p.vz * view[8]);

      const age01 = p.age / Math.max(0.01, p.life);
      for (let c = 0; c < 4; c++) {
        const vi = vBase + c;
        splashPos[vi * 3] = p.x;
        splashPos[vi * 3 + 1] = p.y;
        splashPos[vi * 3 + 2] = p.z;
        splashQuad[vi * 4 + 2] = p.size;
        splashQuad[vi * 4 + 3] = p.angle;
        splashMeta[vi * 4] = age01;
        splashMeta[vi * 4 + 1] = p.shade;
        splashMeta[vi * 4 + 2] = p.stretch;
        splashMeta[vi * 4 + 3] = p.seed;
      }
      alive++;
    }
    liveSplashes = alive;
    if (alive > 0) {
      splashMesh.updateVerticesData(VertexBuffer.PositionKind, splashPos, false);
      splashMesh.updateVerticesData('splashQuad', splashQuad, false);
      splashMesh.updateVerticesData('splashMeta', splashMeta, false);
      splashMesh.setEnabled(true);
    } else if (splashMesh.isEnabled(false)) {
      splashMesh.setEnabled(false);
    }
  }

  // live: how strongly the cut is drawn here (1 in its live part, a breath of it outside).
  function pushPoint(g, t, time, lift, spec, tierNum, live) {
    if (!g || !t) return;
    const gx = g[0], gy = g[1] + lift, gz = g[2];
    const tx = t[0], ty = t[1] + lift, tz = t[2];
    if (!Number.isFinite(gx) || !Number.isFinite(gy) || !Number.isFinite(gz) || !Number.isFinite(tx) || !Number.isFinite(ty) || !Number.isFinite(tz)) return;

    let dvx = 0, dvy = 0, dvz = 0, tipDist = 0, gap = 0;
    if (count > 0) {
      const prev = ring[(head + count - 1) % SAMPLE_CAP];
      dvx = tx - prev.tx; dvy = ty - prev.ty; dvz = tz - prev.tz;
      const distSq = dvx * dvx + dvy * dvy + dvz * dvz;
      if (distSq < EPSILON) return;
      tipDist = Math.sqrt(distSq);
      if (time - prev.born > 0.20 || tipDist > 3.6) {
        head = 0; count = 0; cumArc = 0; lastPower = 0;
        tipDist = 0;
      } else {
        gap = time - prev.born;
        cumArc += tipDist;
      }
    }

    let slot;
    if (count < SAMPLE_CAP) {
      slot = (head + count) % SAMPLE_CAP;
      count++;
    } else {
      slot = head;
      head = (head + 1) % SAMPLE_CAP;
    }
    const s = ring[slot];
    s.gx = gx; s.gy = gy; s.gz = gz;
    s.tx = tx; s.ty = ty; s.tz = tz;
    const bx = tx - gx, by = ty - gy, bz = tz - gz, reach = Math.sqrt(bx * bx + by * by + bz * bz);
    s.bladeLen = Math.max(0.25, reach);
    s.born = time;
    s.life = tierNum >= 2 ? Math.max(0.30, spec.life + 0.10) : Math.max(0.20, spec.life + 0.05);
    s.arcLen = cumArc;
    s.tierNum = tierNum;
    // As strong as the point is quick (3 m/s nothing, 11 m/s all of it), rising and falling over two or three frames.
    const speed = gap > 1e-4 ? tipDist / gap : 0, quick = Math.max(0, Math.min(1, (speed - 3) / 8));
    const want = quick * quick * (3 - 2 * quick) * live;
    lastPower += (want - lastPower) * (want > lastPower ? 0.62 : 0.45);
    s.power = lastPower;
    // The point runs along the blade: a thrust.
    const line = tipDist > 1e-4 && reach > 1e-4 ? Math.abs(dvx * bx + dvy * by + dvz * bz) / (tipDist * reach) : 0;
    s.needle = Math.max(0, Math.min(1, (line - 0.72) / 0.18));
    if (tipDist > 0.05) emitSplashes(gx, gy, gz, tx, ty, tz, dvx, dvy, dvz, tipDist, tierNum, lastPower);
  }

  function setEnabled(value) {
    enabled = !!value;
    if (!enabled) clear();
    else { if (failed) failed = false; warm(); }
  }

  function update(sample, state, time, style = 'original', lift = 0, tier = null) {
    if (disposed) return;
    if (shown && !!shown() !== enabled) setEnabled(!enabled);
    if (!enabled || !prepared) return;
    if (!Number.isFinite(time)) return;
    const swordState = state === 'slash' || state === 'attack' || state === 'judgment' || state === 'longsword';
    if (!count && !liveSplashes && (!swordState || !sample?.contacts?.length)) { lastTime = null; return; }
    const dt = lastTime !== null ? Math.max(0, time - lastTime) : 0;
    if (lastTime !== null && (time < lastTime || time - lastTime > 0.5)) clear();
    lastTime = time;

    if (swordState && sample?.contacts?.length) {
      const resolved = resolveSwordTrailTier(state, tier);
      const spec = SWORD_TRAIL_TIERS[resolved];
      const tierNum = spec.tier - 1;
      lastTier = resolved;
      // The longsword says when its cut is live; the warrior's own clips only hand over contacts while they are.
      const action = sample.actionId ?? null;
      if (action !== cutAction) { cutAction = action; cutLive = false; }
      if (sample.activeCut !== false) cutLive = true;
      // A thrust is quick on its way out, before its point counts: it is drawn from the start.
      const live = sample.activeCut !== false ? 1 : cutLive ? 0.80 : sample.pierces ? 1 : 0.30;
      for (let c = 0; c < sample.contacts.length; c++) {
        const contact = sample.contacts[c];
        if (!count && contact?.previous?.length === 2) {
          pushPoint(contact.previous[0], contact.previous[1], Math.max(0, time - 0.016), lift, spec, tierNum, live);
        }
        if (contact?.blade?.length === 2) {
          pushPoint(contact.blade[0], contact.blade[1], time, lift, spec, tierNum, live);
        }
      }
    }

    // Expire tail samples
    while (count > 0 && time - ring[head].born >= ring[head].life) {
      head = (head + 1) % SAMPLE_CAP;
      count--;
    }

    if (count >= 2) {
      // The crescent: its outer side a hand past the path of the point, its inner side as far up the blade as the stroke is
      // broad there. Constant blade length keeps a quick turn round instead of flattening into chords.
      const newest = ring[(head + count - 1) % SAMPLE_CAP], oldest = ring[head];
      const total = Math.max(0.05, newest.arcLen - oldest.arcLen), eye = (scene.activeCamera ?? null)?.globalPosition ?? null;
      for (let i = 0; i <= TRAIL_SEGS; i++) {
        const k = i / TRAIL_SEGS;
        const fIdx = (1 - k) * (count - 1);
        const i1 = Math.min(count - 1, Math.floor(fIdx));
        const i0 = Math.max(0, i1 - 1), i2 = Math.min(count - 1, i1 + 1), i3 = Math.min(count - 1, i1 + 2);
        const frac = fIdx - i1;
        const s0 = ring[(head + i0) % SAMPLE_CAP];
        const s1 = ring[(head + i1) % SAMPLE_CAP];
        const s2 = ring[(head + i2) % SAMPLE_CAP];
        const s3 = ring[(head + i3) % SAMPLE_CAP];

        const gx0 = catmull(s0.gx, s1.gx, s2.gx, s3.gx, frac);
        const gy0 = catmull(s0.gy, s1.gy, s2.gy, s3.gy, frac);
        const gz0 = catmull(s0.gz, s1.gz, s2.gz, s3.gz, frac);
        let bx = catmull(s0.tx, s1.tx, s2.tx, s3.tx, frac) - gx0, by = catmull(s0.ty, s1.ty, s2.ty, s3.ty, frac) - gy0, bz = catmull(s0.tz, s1.tz, s2.tz, s3.tz, frac) - gz0;
        const curLen = Math.sqrt(bx * bx + by * by + bz * bz), targetLen = s1.bladeLen + (s2.bladeLen - s1.bladeLen) * frac;
        if (curLen > 1e-4 && curLen < targetLen * 0.995) {
          const radScale = targetLen / curLen;
          bx *= radScale; by *= radScale; bz *= radScale;
        }
        const tierInterp = s1.tierNum + (s2.tierNum - s1.tierNum) * frac;
        const born = s1.born + (s2.born - s1.born) * frac, life = s1.life + (s2.life - s1.life) * frac;
        const arcLen = s1.arcLen + (s2.arcLen - s1.arcLen) * frac;
        const dead = Math.max(0, Math.min(1, (time - born) / Math.max(0.01, life)));
        const power = s1.power + (s2.power - s1.power) * frac, needle = s1.needle + (s2.needle - s1.needle) * frac;
        const fromHead = newest.arcLen - arcLen, behind = fromHead / total;
        // How far up the blade: 0.40 of it for a light cut, 0.76 for a heavy one, less at the short head, none at the tail.
        const headIn = Math.min(1, 0.42 + fromHead * 1.45), tailIn = Math.min(1, (1 - behind) * 2.1);
        const wide = Math.min(0.76, 0.40 + 0.12 * tierInterp + 0.12 * Math.max(0, tierInterp - 1)) * headIn * Math.sqrt(tailIn) * Math.pow(1 - dead, 0.75) * (0.35 + 0.65 * power);
        const past = (0.045 + 0.022 * Math.min(2, tierInterp)) * (1 - 0.6 * dead);
        const gx = gx0 + bx, gy = gy0 + by, gz = gz0 + bz, flat = 1 - needle;
        let ix = gx - bx * wide * flat, iy = gy - by * wide * flat, iz = gz - bz * wide * flat;
        let ox = gx + bx * past, oy = gy + by * past, oz = gz + bz * past;
        if (needle > 0.01) {
          // Beside the line of the thrust, turned to the eye.
          const ex = (eye ? eye.x : gx) - gx, ey = (eye ? eye.y : gy + 5) - gy, ez = (eye ? eye.z : gz) - gz;
          let nx = by * ez - bz * ey, ny = bz * ex - bx * ez, nz = bx * ey - by * ex;
          const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, half = 0.105 * needle * tailIn * headIn * (1 - 0.7 * dead) / nl;
          nx *= half; ny *= half; nz *= half;
          ix -= nx; iy -= ny; iz -= nz; ox += nx; oy += ny; oz += nz;
        }

        const v0 = i * 2, v1 = v0 + 1;
        positions[v0 * 3] = ix; positions[v0 * 3 + 1] = iy; positions[v0 * 3 + 2] = iz;
        positions[v1 * 3] = ox; positions[v1 * 3 + 1] = oy; positions[v1 * 3 + 2] = oz;
        uvs[v0 * 2] = arcLen; uvs[v0 * 2 + 1] = 0;
        uvs[v1 * 2] = arcLen; uvs[v1 * 2 + 1] = 1;
        meta[v0 * 2] = dead; meta[v0 * 2 + 1] = tierInterp;
        meta[v1 * 2] = dead; meta[v1 * 2 + 1] = tierInterp;
        tints[v0 * 3] = tints[v1 * 3] = power; tints[v0 * 3 + 1] = tints[v1 * 3 + 1] = behind; tints[v0 * 3 + 2] = tints[v1 * 3 + 2] = needle;
      }
      mesh.updateVerticesData(VertexBuffer.PositionKind, positions, false);
      mesh.updateVerticesData(VertexBuffer.UVKind, uvs, false);
      mesh.updateVerticesData('trailMeta', meta, false);
      mesh.updateVerticesData('trailTint', tints, false);
      mesh.setEnabled(true);
    } else if (mesh.isEnabled(false)) {
      mesh.setEnabled(false);
    }

    stepSplashes(dt);
  }

  const observer = scene.onDisposeObservable.addOnce(() => dispose());
  function dispose() {
    if (disposed) return;
    disposed = true;
    clear();
    scene.onDisposeObservable.remove(observer);
    mesh.dispose();
    material.dispose();
    splashMesh.dispose();
    splashMaterial.dispose();
    releaseVfxAtlas(scene);
  }

  return {
    update,
    clear,
    setEnabled,
    inspect: () => ({
      enabled, prepared, failed, activeSegments: count, capacity: SAMPLE_CAP,
      liveSplashes, splashCapacity: SPLASH_CAP,
      visible: mesh.isEnabled(false) || splashMesh.isEnabled(false),
      ribbonVisible: mesh.isEnabled(false),
      splashVisible: splashMesh.isEnabled(false),
      tier: lastTier, style: 'v03-calligraphic-A',
    }),
    dispose,
    mesh,
    splashMesh,
  };
}
