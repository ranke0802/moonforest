// MoonForest 0.4 Shared Procedural VFX Atlas — 1 Texture Per Scene (256x256 RGBA, 256 KB VRAM)
// Reference-counted per scene via WeakMap: zero duplicate uploads in play, zero leaked textures on dispose(),
// zero extra scene.onDisposeObservable observers.
//   R: Hand-painted Canvas2D dry-brush calligraphic bristles + carved hair splits (seamless U)
//   G: 3-octave C2 periodic Gradient Perlin FBM with domain warp (silky ink/flame erosion dissolve)
//   B: Fast squared-distance periodic Voronoi ridges & fracture facets
//   A: Soft organic multi-lobe ink-wash / smoke cloud silhouette
import { Constants, RawTexture, Texture } from '@babylonjs/core';

export const VFX_ATLAS_SIZE = 256;
export const VFX_ATLAS_NAME = 'v03-vfx-atlas-256';

function mulberry32(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const GRAD_ANGLES = 32;
const GRAD_X = new Float32Array(GRAD_ANGLES);
const GRAD_Y = new Float32Array(GRAD_ANGLES);
for (let i = 0; i < GRAD_ANGLES; i++) {
  const a = (i / GRAD_ANGLES) * Math.PI * 2;
  GRAD_X[i] = Math.cos(a);
  GRAD_Y[i] = Math.sin(a);
}

function hashGrad(ix, iy, period, seed) {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) & (GRAD_ANGLES - 1);
}

function gradNoisePeriodic(u, v, periodX, periodY, seed) {
  const x = u * periodX, y = v * periodY;
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const g00 = hashGrad(ix, iy, periodX, seed);
  const g10 = hashGrad(ix + 1, iy, periodX, seed);
  const g01 = hashGrad(ix, iy + 1, periodX, seed);
  const g11 = hashGrad(ix + 1, iy + 1, periodX, seed);
  const d00 = GRAD_X[g00] * fx + GRAD_Y[g00] * fy;
  const d10 = GRAD_X[g10] * (fx - 1) + GRAD_Y[g10] * fy;
  const d01 = GRAD_X[g01] * fx + GRAD_Y[g01] * (fy - 1);
  const d11 = GRAD_X[g11] * (fx - 1) + GRAD_Y[g11] * (fy - 1);
  const a = d00 + (d10 - d00) * sx;
  const b = d01 + (d11 - d01) * sx;
  return 0.5 + 0.65 * (a + (b - a) * sy);
}

function fbmGrad3(u, v, px, py, seed) {
  const n0 = gradNoisePeriodic(u, v, px, py, seed);
  const n1 = gradNoisePeriodic(u, v, px << 1, py << 1, seed + 53);
  const n2 = gradNoisePeriodic(u, v, px << 2, py << 2, seed + 106);
  return clamp01(n0 * 0.5714 + n1 * 0.2857 + n2 * 0.1429);
}

function buildVoronoiGrid(period, seed) {
  const n = period * period;
  const px = new Float32Array(n), py = new Float32Array(n);
  const rand = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    px[i] = 0.15 + 0.70 * rand();
    py[i] = 0.15 + 0.70 * rand();
  }
  return { period, px, py };
}

function sampleVoronoiFast(u, v, grid) {
  const p = grid.period;
  const x = u * p, y = v * p;
  const ix = Math.floor(x), iy = Math.floor(y);
  let d1Sq = 9, d2Sq = 9;
  for (let oy = -1; oy <= 1; oy++) {
    const cy = iy + oy;
    const row = (((cy % p) + p) % p) * p;
    for (let ox = -1; ox <= 1; ox++) {
      const cx = ix + ox;
      const idx = row + (((cx % p) + p) % p);
      const dx = (cx + grid.px[idx]) - x;
      const dy = (cy + grid.py[idx]) - y;
      const dSq = dx * dx + dy * dy;
      if (dSq < d1Sq) { d2Sq = d1Sq; d1Sq = dSq; }
      else if (dSq < d2Sq) { d2Sq = dSq; }
    }
  }
  const d1 = Math.sqrt(d1Sq);
  return { d1, edge: Math.sqrt(d2Sq) - d1 };
}

function renderCanvasLayers(size) {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  let rCtx = null, aCtx = null;
  try {
    const rCanvas = document.createElement('canvas');
    rCanvas.width = rCanvas.height = size;
    rCtx = rCanvas.getContext('2d');
    if (!rCtx || typeof rCtx.createLinearGradient !== 'function') return null;

    // Channel R: Calligraphic dry-brush stroke (44 bristles + 16 negative hair splits, culled across U wrap)
    rCtx.fillStyle = '#000';
    rCtx.fillRect(0, 0, size, size);
    const spineGrad = rCtx.createLinearGradient(0, size * 0.50, 0, size * 0.99);
    spineGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
    spineGrad.addColorStop(0.54, 'rgba(255,255,255,0.40)');
    spineGrad.addColorStop(0.76, 'rgba(255,255,255,0.98)');
    spineGrad.addColorStop(0.88, 'rgba(255,255,255,1.0)');
    spineGrad.addColorStop(0.95, 'rgba(255,255,255,0.20)');
    spineGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
    rCtx.fillStyle = spineGrad;
    rCtx.fillRect(0, size * 0.50, size, size * 0.50);

    const rand = mulberry32(20261221);
    rCtx.lineCap = 'round';
    for (let i = 0; i < 44; i++) {
      const band = Math.pow(rand(), 0.72);
      const y0 = size * (0.10 + band * 0.78);
      const wave = (rand() - 0.5) * size * 0.055;
      const xStart = rand() * size;
      const len = size * (0.36 + rand() * 0.54);
      const thick = (1.3 + rand() * 4.8) * (0.45 + 0.65 * band);
      const alpha = (0.22 + rand() * 0.52) * smoothstep(0.04, 0.45, band);
      for (const shift of [-size, 0, size]) {
        const sx = xStart + shift, ex = sx + len;
        if (ex < 0 || sx > size) continue;
        const grad = rCtx.createLinearGradient(sx, y0, ex, y0);
        grad.addColorStop(0.0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.22, `rgba(255,255,255,${alpha.toFixed(3)})`);
        grad.addColorStop(0.74, `rgba(255,255,255,${(alpha * 0.85).toFixed(3)})`);
        grad.addColorStop(1.0, 'rgba(255,255,255,0)');
        rCtx.strokeStyle = grad;
        rCtx.lineWidth = thick;
        rCtx.beginPath();
        rCtx.moveTo(sx, y0);
        rCtx.quadraticCurveTo(sx + len * 0.5, y0 + wave, ex, y0 + wave * 0.35);
        rCtx.stroke();
      }
    }

    rCtx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 16; i++) {
      const y0 = size * (0.08 + rand() * 0.62);
      const xStart = rand() * size;
      const len = size * (0.28 + rand() * 0.46);
      const wave = (rand() - 0.5) * size * 0.035;
      const thick = 1.0 + rand() * 2.5;
      const strength = 0.28 + rand() * 0.48;
      for (const shift of [-size, 0, size]) {
        const sx = xStart + shift, ex = sx + len;
        if (ex < 0 || sx > size) continue;
        const grad = rCtx.createLinearGradient(sx, y0, ex, y0);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.45, `rgba(0,0,0,${strength.toFixed(3)})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        rCtx.strokeStyle = grad;
        rCtx.lineWidth = thick;
        rCtx.beginPath();
        rCtx.moveTo(sx, y0);
        rCtx.quadraticCurveTo(sx + len * 0.5, y0 + wave, ex, y0);
        rCtx.stroke();
      }
    }
    rCtx.globalCompositeOperation = 'source-over';
    const rPixels = rCtx.getImageData(0, 0, size, size).data;

    // Channel A: Soft organic multi-lobe wash (28 lobes, tightly culled)
    const aCanvas = document.createElement('canvas');
    aCanvas.width = aCanvas.height = size;
    aCtx = aCanvas.getContext('2d');
    aCtx.fillStyle = '#000';
    aCtx.fillRect(0, 0, size, size);
    const randA = mulberry32(99173);
    for (let i = 0; i < 28; i++) {
      const cx = randA() * size, cy = randA() * size;
      const rad = size * (0.11 + randA() * 0.17);
      const a = 0.18 + randA() * 0.26;
      for (const ox of [-size, 0, size]) {
        const gx = cx + ox;
        if (gx + rad < 0 || gx - rad > size) continue;
        for (const oy of [-size, 0, size]) {
          const gy = cy + oy;
          if (gy + rad < 0 || gy - rad > size) continue;
          const g = aCtx.createRadialGradient(gx, gy, rad * 0.08, gx, gy, rad);
          g.addColorStop(0, `rgba(255,255,255,${a.toFixed(3)})`);
          g.addColorStop(0.55, `rgba(255,255,255,${(a * 0.45).toFixed(3)})`);
          g.addColorStop(1, 'rgba(255,255,255,0)');
          aCtx.fillStyle = g;
          aCtx.beginPath();
          aCtx.arc(gx, gy, rad, 0, Math.PI * 2);
          aCtx.fill();
        }
      }
    }
    const aPixels = aCtx.getImageData(0, 0, size, size).data;
    return { rPixels, aPixels };
  } catch {
    return null;
  }
}

// Bake pixel buffer once per process and reuse across scenes/map reloads (0 ms on subsequent scenes!)
let cachedPixels = null;
let cachedBakeMs = 0;

export function getVfxAtlasPixels(size = VFX_ATLAS_SIZE) {
  if (cachedPixels && cachedPixels.length === size * size * 4) return cachedPixels;
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const data = new Uint8Array(size * size * 4);
  const canvasLayers = renderCanvasLayers(size);
  const vGrid1 = buildVoronoiGrid(6, 313);
  const vGrid2 = buildVoronoiGrid(12, 419);
  const invSize = 1 / size;

  for (let y = 0; y < size; y++) {
    const v = y * invSize;
    for (let x = 0; x < size; x++) {
      const u = x * invSize;
      const idx = (y * size + x) * 4;
      let rVal;
      if (canvasLayers) {
        rVal = canvasLayers.rPixels[idx] / 255;
      } else {
        const spine = Math.exp(-Math.pow((v - 0.85) / 0.11, 2));
        const streak = fbmGrad3(u, v, 4, 14, 17);
        rVal = clamp01(spine + smoothstep(0.12, 0.78, v) * (1 - smoothstep(0.88, 0.99, v)) * streak);
      }
      const wx = gradNoisePeriodic(u, v, 3, 3, 101) - 0.5;
      const wy = gradNoisePeriodic(u + 0.41, v + 0.27, 3, 3, 149) - 0.5;
      const gVal = fbmGrad3(u + wx * 0.22, v + wy * 0.16, 4, 6, 211);
      const w1 = sampleVoronoiFast(u + wx * 0.06, v + wy * 0.06, vGrid1);
      const w2 = sampleVoronoiFast(u, v, vGrid2);
      const bVal = clamp01(Math.max((1 - smoothstep(0.015, 0.16, w1.edge)) * 0.92, (1 - smoothstep(0.07, 0.24, w2.d1)) * 0.86));
      const cloudBase = canvasLayers ? (canvasLayers.aPixels[idx] / 255) : fbmGrad3(u, v, 4, 4, 503);
      const aVal = clamp01(cloudBase * 0.72 + gVal * 0.28);

      data[idx] = Math.round(rVal * 255);
      data[idx + 1] = Math.round(gVal * 255);
      data[idx + 2] = Math.round(bVal * 255);
      data[idx + 3] = Math.round(aVal * 255);
    }
  }
  cachedPixels = data;
  cachedBakeMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
  return data;
}

const sceneAtlases = new WeakMap();

export function acquireVfxAtlas(scene) {
  if (!scene || scene.isDisposed) return null;
  let entry = sceneAtlases.get(scene);
  if (entry && entry.tex && !entry.tex.isDisposed?.() && entry.tex.getInternalTexture()) {
    entry.refs++;
    return entry.tex;
  }
  const pixels = getVfxAtlasPixels(VFX_ATLAS_SIZE);
  const tex = new RawTexture(
    pixels, VFX_ATLAS_SIZE, VFX_ATLAS_SIZE,
    Constants.TEXTUREFORMAT_RGBA, scene,
    false, false, Texture.BILINEAR_SAMPLINGMODE
  );
  tex.name = VFX_ATLAS_NAME;
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  const internal = tex.getInternalTexture?.();
  if (internal) internal.isReady = true;
  tex.metadata = { size: VFX_ATLAS_SIZE, bytes: pixels.byteLength, bakeMs: cachedBakeMs };
  sceneAtlases.set(scene, { tex, refs: 1 });
  return tex;
}

export function releaseVfxAtlas(scene) {
  if (!scene) return;
  const entry = sceneAtlases.get(scene);
  if (!entry) return;
  entry.refs--;
  if (entry.refs <= 0) {
    sceneAtlases.delete(scene);
    try { entry.tex?.dispose?.(); } catch { /* scene already disposed */ }
  }
}

export function inspectVfxAtlas(scene) {
  const entry = scene ? sceneAtlases.get(scene) : null;
  return {
    active: !!entry,
    refs: entry?.refs ?? 0,
    size: VFX_ATLAS_SIZE,
    bytes: VFX_ATLAS_SIZE * VFX_ATLAS_SIZE * 4,
    bakeMs: cachedBakeMs,
  };
}
