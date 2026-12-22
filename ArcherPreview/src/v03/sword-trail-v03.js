// MoonForest 0.3 Calligraphic Sword Trail — Approved Style A (Suibokuga / Dry-Brush Action)
// Strictly isolated from 0.2 (`src/sword-trail.js` remains 100% untouched for 0.2).
// Features:
//   - 32-segment Catmull-Rom smooth blade ribbon (0 per-frame heap allocations)
//   - World arc-length anchored UV (zero rubber-banding/sliding as samples expire)
//   - Exact handguard-to-tip blade fit (zero forearm clipping)
//   - Shared 256² RGBA calligraphic atlas (1 texture per scene, ref-counted) + Hue-Shifted 3-stop palette
//   - 4 progressive tiers (slash / attack / judgment / ember), respects equipment sword colors & caveFogHidesInk
import { Constants, Mesh, ShaderMaterial, VertexBuffer, VertexData } from '@babylonjs/core';
import { CAVE_FOG_GLSL } from '../cave-fog-cover.js';
import { bindCaveFogMaterial } from '../cave-fog-binding.js';
import { SWORD_TRAIL_COLORS, SWORD_TRAIL_TIERS, resolveSwordTrailTier } from '../sword-trail.js';
import { VFX_GLSL_HUE_RAMP } from './vfx-palette.js';
import { acquireVfxAtlas, releaseVfxAtlas } from './vfx-atlas.js';

const TRAIL_SEGS = 32;
const SAMPLE_CAP = 26;
const EPSILON = 1e-8;

const catmull = (p0, p1, p2, p3, t) => {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
};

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

const fragmentSource = `
  precision highp float;
  uniform sampler2D uAtlas;
  varying vec2 vUV;       // x: world arc-length u (locked in 3D space), y: across (0 grip .. 1 tip)
  varying vec2 vMeta;     // x: dead (0..1), y: tierNum (0..3)
  varying vec3 vTint;     // base equipment / tier midtone pigment
  varying vec3 vWorldPos;
  ${CAVE_FOG_GLSL}
  ${VFX_GLSL_HUE_RAMP}
  void main(void){
    if (caveFogHidesInk(vWorldPos)) discard;
    float dead = vMeta.x;
    if (dead >= 0.992) { gl_FragColor = vec4(0.0); return; }

    float arcU = vUV.x, across = vUV.y, tier = vMeta.y;
    vec4 flowTex = texture2D(uAtlas, vec2(arcU * 0.42, across * 0.85));
    vec2 brushUV = vec2(arcU * 0.65 + (flowTex.g - 0.5) * 0.09, clamp(across + (flowTex.g - 0.5) * 0.05, 0.01, 0.99));
    vec4 tex = texture2D(uAtlas, brushUV);
    float brush = tex.r;
    float noise = tex.g;

    float headSnap = smoothstep(0.0, 0.05, dead + 0.04);
    float lifeEnv = 1.0 - smoothstep(0.18, 1.0, dead);
    float tipPinch = smoothstep(0.0, 0.14, across) * (1.0 - smoothstep(0.96, 1.0, across));

    vec3 coreC = vec3(1.00, 0.98, 0.92);
    vec3 midC = vTint;
    vec3 deepC = tier < 1.5 ? vec3(0.12, 0.24, 0.54)
               : tier < 2.5 ? vec3(0.68, 0.20, 0.06)
               :              vec3(0.56, 0.10, 0.06);

    float cut = mix(0.10, 0.95, pow(dead, 0.85));
    float razorEdge = exp(-pow((across - 0.90) / 0.072, 2.0)) * (1.0 - dead * 0.68);
    float field = (brush * 0.82 + noise * 0.30) * tipPinch;
    float body = smoothstep(cut, cut + 0.11, field) * headSnap * lifeEnv;
    // Crisp saturated pigment border at the dry-brush tear line (zero muddy gray smudge!)
    float inkEdge = smoothstep(cut - 0.03, cut + 0.04, field) * (1.0 - smoothstep(cut + 0.04, cut + 0.16, field)) * lifeEnv * 0.52;

    float rampT = clamp(razorEdge * 0.95 + body * 0.45, 0.0, 1.0);
    vec3 col = vfxHueRamp(rampT, deepC, midC, coreC);
    float tierGain = 0.86 + tier * 0.16;

    float pigmentAlpha = clamp((body * 0.60 + inkEdge * 0.44) * (0.76 + tier * 0.08), 0.0, 0.86);
    vec3 pigmentRgb = mix(col, deepC, inkEdge * 0.62) * pigmentAlpha;
    vec3 glowRgb = col * (body * 0.52 + razorEdge * lifeEnv * 1.58) * tierGain;
    float outAlpha = clamp(pigmentAlpha + razorEdge * lifeEnv * 0.36, 0.0, 0.92);
    gl_FragColor = vec4(pigmentRgb + glowRgb, outAlpha);
  }
`;

export function createSwordTrailV03(scene, { enabled = true, prepare = true, onError = () => {}, compile = (material, mesh) => material.forceCompilationAsync(mesh) } = {}) {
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

  // Pre-allocated fixed ring buffer of blade stations (0 per-frame object allocations!)
  const ring = Array.from({ length: SAMPLE_CAP }, () => ({
    gx: 0, gy: 0, gz: 0, tx: 0, ty: 0, tz: 0,
    born: 0, life: 0.19, arcLen: 0, tierNum: 0, r: 0.62, g: 0.82, b: 0.96,
  }));
  let head = 0, count = 0, cumArc = 0;
  let lastTime = null, lastTier = null;
  let disposed = false, prepared = !prepare, preparing = null, failed = false;

  const safeError = error => { try { onError(error); } catch { /* ignore */ } };
  function warm() {
    if (prepared || preparing || disposed || failed) return;
    preparing = Promise.resolve()
      .then(() => (disposed ? null : compile(material, mesh)))
      .then(() => { if (!disposed) prepared = true; }, error => { failed = true; safeError(error); })
      .finally(() => { preparing = null; });
  }
  if (enabled) warm();

  function clear() {
    if (!count && lastTime === null && lastTier === null) return;
    head = 0; count = 0; cumArc = 0; lastTime = null; lastTier = null;
    mesh.setEnabled(false);
  }

  function pushPoint(g, t, time, lift, spec, base, tierNum) {
    if (!g || !t) return;
    const gx = g[0], gy = g[1] + lift, gz = g[2];
    const tx = t[0], ty = t[1] + lift, tz = t[2];
    if (!Number.isFinite(gx) || !Number.isFinite(gy) || !Number.isFinite(gz) || !Number.isFinite(tx) || !Number.isFinite(ty) || !Number.isFinite(tz)) return;

    if (count > 0) {
      const prev = ring[(head + count - 1) % SAMPLE_CAP];
      const dx = tx - prev.tx, dy = ty - prev.ty, dz = tz - prev.tz;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq < EPSILON) return;
      const dist = Math.sqrt(distSq);
      if (time - prev.born > 0.18 || dist > 2.2) {
        head = 0; count = 0; cumArc = 0;
      } else {
        cumArc += dist;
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
    s.born = time;
    s.life = Math.max(0.22, spec.life + 0.055);
    s.arcLen = cumArc;
    s.tierNum = tierNum;

    // Style A Calligraphic Hue-Shifted midtone blended gracefully with equipped sword color
    if (tierNum === 3) { s.r = 1.00; s.g = 0.42; s.b = 0.12; }
    else if (tierNum === 2) { s.r = 1.00; s.g = 0.72; s.b = 0.22; }
    else if (tierNum === 1) { s.r = base[0] * 0.4 + 0.32 * 0.6; s.g = base[1] * 0.4 + 0.72 * 0.6; s.b = base[2] * 0.4 + 1.00 * 0.6; }
    else { s.r = base[0] * 0.55 + 0.62 * 0.45; s.g = base[1] * 0.55 + 0.82 * 0.45; s.b = base[2] * 0.55 + 0.96 * 0.45; }
  }

  function update(sample, state, time, style = 'original', lift = 0, tier = null) {
    if (disposed || !enabled || !prepared) return;
    if (!Number.isFinite(time)) return;
    const swordState = state === 'slash' || state === 'attack' || state === 'judgment' || state === 'longsword';
    if (!count && (!swordState || !sample?.contacts?.length)) { lastTime = null; return; }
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
      // Extend calligraphic slash ribbon boldly beyond blade tip (+28%) and slightly inward (-6%) for larger dramatic arcs!
      const tipExt = 0.28;
      const guardPull = -0.06;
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
        const bx = tx0 - gx0, by = ty0 - gy0, bz = tz0 - gz0;
        const gx = gx0 + bx * guardPull;
        const gy = gy0 + by * guardPull;
        const gz = gz0 + bz * guardPull;
        const tx = tx0 + bx * tipExt;
        const ty = ty0 + by * tipExt;
        const tz = tz0 + bz * tipExt;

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
        meta[v0 * 2] = dead; meta[v0 * 2 + 1] = s1.tierNum;
        meta[v1 * 2] = dead; meta[v1 * 2 + 1] = s1.tierNum;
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
  }

  const observer = scene.onDisposeObservable.addOnce(() => dispose());
  function dispose() {
    if (disposed) return;
    disposed = true;
    clear();
    scene.onDisposeObservable.remove(observer);
    mesh.dispose();
    material.dispose();
    releaseVfxAtlas(scene);
  }

  return {
    update,
    clear,
    setEnabled(value) {
      enabled = !!value;
      if (!enabled) clear();
      else { if (failed) failed = false; warm(); }
    },
    inspect: () => ({
      enabled, prepared, failed, activeSegments: count, capacity: SAMPLE_CAP,
      visible: mesh.isEnabled(false), tier: lastTier, style: 'v03-calligraphic-A',
    }),
    dispose,
    mesh,
  };
}
