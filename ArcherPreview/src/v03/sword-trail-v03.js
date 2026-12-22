// MoonForest 0.4 Calligraphic Sword Trail — 100% Achromatic Suibokuga (Sumi-e Ink & Dry-Brush) + Crisp Ink Droplet/Streak Splatter
// Strictly isolated from 0.2 (`src/sword-trail.js` remains 100% untouched for 0.2).
// Features:
//   - 64-segment smooth Catmull-Rom blade ribbon with radial chord-inflation (keeps 360° whirlwind arcs perfectly circular!)
//   - 100% pure achromatic monochrome ink palette (sumi charcoal -> diluted ash ink -> crisp rice-paper white razor edge)
//   - Progressive scale & ink density across 4 tiers (heavy tier 3-4 sweeps ~1.8x blade length with thick dark sumi tear)
//   - Built-in 1-draw-call pooled crisp sumi ink droplets & sharp calligraphy flick streaks (SPLASH_CAP = 96, shares uAtlas, 0-alloc)
//   - WebGL2 ES 3.00 compliant, LEQUAL depth, ALPHA_PREMULTIPLIED, caveFogHidesInk aware, zero leaked resources on dispose()
import { Constants, Mesh, ShaderMaterial, VertexBuffer, VertexData } from '@babylonjs/core';
import { CAVE_FOG_GLSL } from '../cave-fog-cover.js';
import { bindCaveFogMaterial } from '../cave-fog-binding.js';
import { SWORD_TRAIL_COLORS, SWORD_TRAIL_TIERS, resolveSwordTrailTier } from '../sword-trail.js';
import { VFX_GLSL_HUE_RAMP } from './vfx-palette.js';
import { acquireVfxAtlas, releaseVfxAtlas } from './vfx-atlas.js';

const TRAIL_SEGS = 64;
const SAMPLE_CAP = 48;
const SPLASH_CAP = 96;
const EPSILON = 1e-8;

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
  varying vec3 vTint;
  varying vec3 vWorldPos;
  void main(void){
    vUV = uv;
    vMeta = trailMeta;
    vTint = trailTint;
    vec4 wp = world * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = viewProjection * wp;
  }
`;

// 100% pure achromatic Suibokuga (sumi-e) slash ribbon:
//   - Deep charcoal sumi ink body + torn dry-brush ink borders + crisp rice-paper white razor edge (zero neon/yellow glare!)
//   - Heavy tiers (tier >= 2) expand ink contrast, bristle splitting, and calligraphic edge weight
const fragmentSource = `
  precision highp float;
  uniform sampler2D uAtlas;
  varying vec2 vUV;       // x: world arc-length u (locked in 3D space), y: across (0 grip .. 1 tip)
  varying vec2 vMeta;     // x: dead (0..1), y: tierNum (0..3)
  varying vec3 vTint;     // achromatic ink luminance profile
  varying vec3 vWorldPos;
  ${CAVE_FOG_GLSL}
  ${VFX_GLSL_HUE_RAMP}
  void main(void){
    if (caveFogHidesInk(vWorldPos)) discard;
    float dead = vMeta.x;
    if (dead >= 0.992) { gl_FragColor = vec4(0.0); return; }

    float arcU = vUV.x, across = vUV.y, tier = vMeta.y;
    float heavy = smoothstep(1.2, 2.2, tier);
    vec4 flowTex = texture2D(uAtlas, vec2(arcU * 0.44, across * 0.88));
    vec2 brushUV = vec2(arcU * 0.72 + (flowTex.g - 0.5) * 0.11, clamp(across + (flowTex.g - 0.5) * 0.065, 0.01, 0.99));
    vec4 tex = texture2D(uAtlas, brushUV);
    vec4 bristleTex = texture2D(uAtlas, vec2(arcU * 1.55, across * 1.40 + (flowTex.r - 0.5) * 0.08));
    float brush = tex.r * 0.70 + bristleTex.r * 0.30;
    float noise = tex.g;

    float headSnap = smoothstep(0.0, 0.04, dead + 0.035);
    float lifeEnv = 1.0 - smoothstep(0.16, 1.0, dead);
    float tipPinch = smoothstep(0.0, 0.11, across) * (1.0 - smoothstep(0.955, 1.0, across));

    // Pure achromatic sumi-e palette (sumi charcoal -> diluted ash ink -> crisp white razor glint)
    vec3 deepInk = vec3(0.035, 0.036, 0.042);
    vec3 midInk = mix(vTint, vec3(0.14, 0.145, 0.16), heavy * 0.55);
    vec3 paperWhite = vec3(0.95, 0.96, 0.97);

    float cut = mix(0.08, 0.94, pow(dead, 0.82));
    // Crisp razor blade gleam along the outer cutting rim + fine dry-brush bristle streak
    float razorOuter = exp(-pow((across - 0.90) / (0.052 + heavy * 0.016), 2.0)) * (1.0 - dead * 0.62);
    float innerStreak = exp(-pow((across - 0.68) / 0.042, 2.0)) * bristleTex.r * (0.34 + heavy * 0.38) * (1.0 - dead * 0.75);
    float field = (brush * 0.84 + noise * 0.34) * tipPinch;
    float body = smoothstep(cut, cut + 0.12, field) * headSnap * lifeEnv;
    // Bold torn dry-brush sumi border & outer ink wash
    float inkTear = smoothstep(cut - 0.05, cut + 0.05, field) * (1.0 - smoothstep(cut + 0.05, cut + 0.22, field)) * lifeEnv * (0.68 + heavy * 0.24);
    float outerWash = smoothstep(0.20, 0.84, across) * (1.0 - smoothstep(0.86, 0.99, across)) * brush * lifeEnv * (0.45 + heavy * 0.32);

    float rampT = clamp(razorOuter * 0.88 + innerStreak * 0.55 + body * 0.26, 0.0, 1.0);
    vec3 col = vfxHueRamp(rampT, deepInk, midInk, paperWhite);

    float inkDensity = clamp((body * 0.62 + inkTear * 0.56 + outerWash * 0.40) * (0.82 + heavy * 0.20), 0.0, 0.90);
    vec3 sumiPigment = mix(col, deepInk, clamp(inkTear * 0.76 + outerWash * 0.55, 0.0, 0.88)) * inkDensity;
    vec3 whiteGleam = paperWhite * (razorOuter * (0.74 + heavy * 0.26) + innerStreak * 0.50) * lifeEnv;
    float outAlpha = clamp(inkDensity + razorOuter * lifeEnv * 0.40, 0.0, 0.94);
    gl_FragColor = vec4(sumiPigment + whiteGleam, outAlpha);
  }
`;

// 1-draw-call pooled crisp Suibokuga ink droplets & sharp calligraphy flick streaks (zero puffy blobs!)
const splashVertexSource = `
  precision highp float;
  attribute vec3 position;
  attribute vec4 splashQuad;  // xy: corner (-1..1), z: size, w: spin/alignment angle rad
  attribute vec4 splashMeta;  // x: age01 (0..1), y: shade (0=deep ink .. 1=pale silver-white), z: stretch (1..4.2), w: packed kind+seed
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
    float size = splashQuad.z * (1.0 - age01 * 0.52);
    vec3 wp = position + (camRight * rot.x + camUp * rot.y) * size;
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
    float shade = vMeta.y;
    float stretch = vMeta.z;
    float seed = vMeta.w;
    float fade = smoothstep(0.0, 0.06, age01 + 0.05) * (1.0 - smoothstep(0.24, 1.0, age01));

    vec2 uv = vCorner * 0.42 + vec2(0.5 + seed * 0.37, 0.5 + fract(seed * 7.13) * 0.37);
    vec4 tex = texture2D(uAtlas, uv);

    float inkMask = 0.0;
    if (stretch > 2.2) {
      // Sharp calligraphic dry-brush flick / flying ink needle (tapered at both ends!)
      float taper = max(0.0, 1.0 - vCorner.x * vCorner.x);
      float yNorm = abs(vCorner.y) / max(0.06, taper * 0.55);
      if (yNorm > 1.0) discard;
      float bristle = (1.0 - smoothstep(0.25, 1.0, yNorm)) * (0.58 + 0.52 * tex.r);
      float cut = mix(0.16, 0.85, age01 * 0.85);
      inkMask = smoothstep(cut, cut + 0.14, bristle) * fade;
    } else {
      // Crisp sumi-e ink droplet (teardrop head + tiny trailing satellite speck — zero cotton-ball puffiness!)
      vec2 pMain = vec2((vCorner.x - 0.14) * 1.15, vCorner.y * 1.25);
      float rMain = length(pMain);
      vec2 pSat = vec2((vCorner.x + 0.52) * 2.4, (vCorner.y - (seed - 0.5) * 0.55) * 2.4);
      float rSat = length(pSat);
      float dropMain = 1.0 - smoothstep(0.42, 0.68, rMain + (tex.g - 0.5) * 0.14);
      float dropSat = (1.0 - smoothstep(0.45, 0.72, rSat)) * 0.85;
      float combined = max(dropMain, dropSat);
      if (combined < 0.04) discard;
      inkMask = combined * fade;
    }
    if (inkMask < 0.03) discard;

    // Pure achromatic monochrome: bold sumi black droplets & crisp silver-white flecks
    vec3 col = mix(vec3(0.03, 0.032, 0.038), vec3(0.92, 0.93, 0.95), shade);
    float alpha = clamp(inkMask * mix(0.92, 0.76, shade), 0.0, 0.94);
    gl_FragColor = vec4(col * alpha, alpha);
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

  // ---- 1-Draw-Call Pooled Crisp Suibokuga Ink Droplets & Calligraphic Flick Streaks ----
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
    age: 0, life: 0.34, size: 0.06, angle: 0, spin: 0, shade: 0, stretch: 1.4, seed: 0,
  }));
  let splashCursor = 0;
  let splashSerial = 0;
  let liveSplashes = 0;

  // Pre-allocated fixed ring buffer of blade stations (0 per-frame object allocations!)
  const ring = Array.from({ length: SAMPLE_CAP }, () => ({
    gx: 0, gy: 0, gz: 0, tx: 0, ty: 0, tz: 0, bladeLen: 1.0,
    born: 0, life: 0.24, arcLen: 0, tierNum: 0, r: 0.42, g: 0.43, b: 0.45,
  }));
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
    liveSplashes = 0;
    for (let i = 0; i < SPLASH_CAP; i++) splashes[i].active = false;
    mesh.setEnabled(false);
    splashMesh.setEnabled(false);
  }

  function emitSplashes(gx, gy, gz, tx, ty, tz, dvx, dvy, dvz, tipDist, tierNum) {
    if (tipDist < 0.035) return;
    const isHeavy = tierNum >= 2;
    const emitCount = isHeavy ? (tipDist > 0.22 ? 8 : 5) : (tipDist > 0.20 ? 4 : 2);
    const invD = 1 / Math.max(1e-4, tipDist);
    const tanX = dvx * invD, tanY = dvy * invD, tanZ = dvz * invD;
    const bx = tx - gx, by = ty - gy, bz = tz - gz;
    const bLen = Math.hypot(bx, by, bz) || 1;
    const outX = bx / bLen, outY = by / bLen, outZ = bz / bLen;

    for (let k = 0; k < emitCount; k++) {
      const p = splashes[splashCursor];
      splashCursor = (splashCursor + 1) % SPLASH_CAP;
      const n = ++splashSerial * 17.31 + k * 5.77;
      const h0 = hash01(n), h1 = hash01(n + 1.3), h2 = hash01(n + 2.7), h3 = hash01(n + 4.1), h4 = hash01(n + 5.9);
      // Spawn along the outer 60% of the extended slash arc (including past the blade tip!)
      const along = 0.42 + h0 * (isHeavy ? 1.35 : 0.96);
      const jitter = (isHeavy ? 0.22 : 0.14);
      p.x = gx + bx * along + (h1 - 0.5) * jitter;
      p.y = gy + by * along + (h2 - 0.5) * jitter;
      p.z = gz + bz * along + (h3 - 0.5) * jitter;

      // Spray briskly outward & tangentially along the swing with sharp scatter!
      const speed = (isHeavy ? 3.8 + h4 * 5.2 : 2.3 + h4 * 3.2) * Math.min(1.65, 0.8 + tipDist * 2.2);
      const outBias = (0.48 + h1 * 0.72) * speed;
      const tanBias = (0.36 + h2 * 0.64) * speed;
      p.vx = outX * outBias + tanX * tanBias + (h3 - 0.5) * speed * 0.68;
      p.vy = outY * outBias + tanY * tanBias + (0.35 + h0 * 1.15);
      p.vz = outZ * outBias + tanZ * tanBias + (h4 - 0.5) * speed * 0.68;

      p.age = 0;
      p.life = isHeavy ? (0.22 + h2 * 0.22) : (0.17 + h2 * 0.18);
      // 45% sharp dry-brush streaks (stretch > 2.2) + 55% crisp sumi ink droplets (stretch <= 1.6)
      const isStreak = h4 > 0.55;
      const isWhiteFleck = h3 > 0.76;
      p.shade = isWhiteFleck ? (0.76 + h1 * 0.22) : (h1 * 0.14);
      p.size = isStreak
        ? (isHeavy ? 0.042 + h0 * 0.055 : 0.030 + h0 * 0.042)
        : (isHeavy ? 0.046 + h0 * 0.072 : 0.032 + h0 * 0.048);
      p.stretch = isStreak ? (2.5 + h0 * 1.6) : (1.05 + h0 * 0.45);
      p.angle = h0 * Math.PI * 2;
      p.spin = isStreak ? ((h1 - 0.5) * 4.5) : ((h1 - 0.5) * 9.0);
      p.seed = h2;
      p.active = true;
    }
  }

  function stepSplashes(dt) {
    let alive = 0;
    const stepDt = Math.max(0, Math.min(0.08, dt));
    const drag = Math.exp(-4.6 * stepDt);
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
      p.vy = p.vy * drag - 4.4 * stepDt;
      p.vz *= drag;
      p.angle += p.spin * stepDt;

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

  function pushPoint(g, t, time, lift, spec, base, tierNum) {
    if (!g || !t) return;
    const gx = g[0], gy = g[1] + lift, gz = g[2];
    const tx = t[0], ty = t[1] + lift, tz = t[2];
    if (!Number.isFinite(gx) || !Number.isFinite(gy) || !Number.isFinite(gz) || !Number.isFinite(tx) || !Number.isFinite(ty) || !Number.isFinite(tz)) return;

    let dvx = 0, dvy = 0, dvz = 0, tipDist = 0;
    if (count > 0) {
      const prev = ring[(head + count - 1) % SAMPLE_CAP];
      dvx = tx - prev.tx; dvy = ty - prev.ty; dvz = tz - prev.tz;
      const distSq = dvx * dvx + dvy * dvy + dvz * dvz;
      if (distSq < EPSILON) return;
      tipDist = Math.sqrt(distSq);
      if (time - prev.born > 0.20 || tipDist > 3.6) {
        head = 0; count = 0; cumArc = 0;
        tipDist = 0;
      } else {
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
    s.bladeLen = Math.max(0.25, Math.hypot(tx - gx, ty - gy, tz - gz));
    s.born = time;
    s.life = tierNum >= 2 ? Math.max(0.32, spec.life + 0.14) : Math.max(0.26, spec.life + 0.08);
    s.arcLen = cumArc;
    s.tierNum = tierNum;

    // 100% pure achromatic Suibokuga ink midtones (darker & bolder for heavy tiers 2..3!)
    const lum = tierNum >= 3 ? 0.16 : tierNum === 2 ? 0.22 : tierNum === 1 ? 0.36 : 0.44;
    s.r = lum; s.g = lum; s.b = lum;

    if (tipDist > 0.035) {
      emitSplashes(gx, gy, gz, tx, ty, tz, dvx, dvy, dvz, tipDist, tierNum);
    }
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
      const base = SWORD_TRAIL_COLORS[style] ?? SWORD_TRAIL_COLORS.original;
      const tierNum = spec.tier - 1;
      lastTier = resolved;
      for (let c = 0; c < sample.contacts.length; c++) {
        const contact = sample.contacts[c];
        if (!count && contact?.previous?.length === 2) {
          pushPoint(contact.previous[0], contact.previous[1], Math.max(0, time - 0.016), lift, spec, base, tierNum);
        }
        if (contact?.blade?.length === 2) {
          pushPoint(contact.blade[0], contact.blade[1], time, lift, spec, base, tierNum);
        }
      }
    }

    // Expire tail samples
    while (count > 0 && time - ring[head].born >= ring[head].life) {
      head = (head + 1) % SAMPLE_CAP;
      count--;
    }

    if (count >= 2) {
      // Dramatic Suibokuga slash width with constant-blade-length radial normalization:
      // prevents high-speed 360° spin arcs from chord-flattening into polygons!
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
        const tx0 = catmull(s0.tx, s1.tx, s2.tx, s3.tx, frac);
        const ty0 = catmull(s0.ty, s1.ty, s2.ty, s3.ty, frac);
        const tz0 = catmull(s0.tz, s1.tz, s2.tz, s3.tz, frac);
        let bx = tx0 - gx0, by = ty0 - gy0, bz = tz0 - gz0;
        const curLen = Math.hypot(bx, by, bz);
        const targetLen = s1.bladeLen + (s2.bladeLen - s1.bladeLen) * frac;
        if (curLen > 1e-4 && curLen < targetLen * 0.995) {
          const radScale = targetLen / curLen;
          bx *= radScale; by *= radScale; bz *= radScale;
        }
        const tierInterp = s1.tierNum + (s2.tierNum - s1.tierNum) * frac;
        const heavyFactor = Math.max(0, Math.min(1, tierInterp - 1));
        const tipExt = 0.42 + 0.36 * heavyFactor;
        const guardPull = -0.10 - 0.06 * heavyFactor;
        const gx = gx0 + bx * guardPull;
        const gy = gy0 + by * guardPull;
        const gz = gz0 + bz * guardPull;
        const tx = gx0 + bx * (1 + tipExt);
        const ty = gy0 + by * (1 + tipExt);
        const tz = gz0 + bz * (1 + tipExt);

        const born = s1.born + (s2.born - s1.born) * frac;
        const life = s1.life + (s2.life - s1.life) * frac;
        const arcLen = s1.arcLen + (s2.arcLen - s1.arcLen) * frac;
        const dead = Math.max(0, Math.min(1, (time - born) / Math.max(0.01, life)));
        const r = s1.r + (s2.r - s1.r) * frac;
        const g = s1.g + (s2.g - s1.g) * frac;
        const b = s1.b + (s2.b - s1.b) * frac;

        const v0 = i * 2, v1 = v0 + 1;
        positions[v0 * 3] = gx; positions[v0 * 3 + 1] = gy; positions[v0 * 3 + 2] = gz;
        positions[v1 * 3] = tx; positions[v1 * 3 + 1] = ty; positions[v1 * 3 + 2] = tz;
        uvs[v0 * 2] = arcLen; uvs[v0 * 2 + 1] = 0;
        uvs[v1 * 2] = arcLen; uvs[v1 * 2 + 1] = 1;
        meta[v0 * 2] = dead; meta[v0 * 2 + 1] = tierInterp;
        meta[v1 * 2] = dead; meta[v1 * 2 + 1] = tierInterp;
        tints[v0 * 3] = r; tints[v0 * 3 + 1] = g; tints[v0 * 3 + 2] = b;
        tints[v1 * 3] = r; tints[v1 * 3 + 1] = g; tints[v1 * 3 + 2] = b;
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
