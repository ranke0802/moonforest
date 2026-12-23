// The written half of the magic circles (0.4): one strip of runes and the line work every circle is drawn with. Elena's
// circles as the boss (boss-skill-vfx.js) and as the one who is played (party/party-circle.js) come from the same hand.
// One texture per scene (256 KB), counted by its users; the pixels are made once per page.
import { RawTexture, Texture } from '@babylonjs/core';

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

// ============================================================================================
// PROCEDURAL ARCANE RUNE STRIP TEXTURE (512x128 RGBA — 256 KB VRAM, cached CPU buffer)
// ============================================================================================
const RUNE_W = 512;
const RUNE_H = 128;

const RUNE_GLYPHS = [
  [[0.50, 0.14, 0.50, 0.86], [0.50, 0.18, 0.80, 0.42], [0.50, 0.46, 0.78, 0.66]],
  [[0.50, 0.14, 0.50, 0.86], [0.50, 0.24, 0.80, 0.50], [0.80, 0.50, 0.50, 0.76]],
  [[0.26, 0.16, 0.26, 0.84], [0.26, 0.22, 0.76, 0.46], [0.26, 0.46, 0.72, 0.72]],
  [[0.28, 0.14, 0.28, 0.86], [0.28, 0.16, 0.74, 0.36], [0.74, 0.36, 0.32, 0.54], [0.32, 0.54, 0.76, 0.84]],
  [[0.50, 0.14, 0.50, 0.86], [0.20, 0.38, 0.50, 0.14], [0.80, 0.38, 0.50, 0.14]],
  [[0.22, 0.20, 0.78, 0.80], [0.78, 0.20, 0.22, 0.80], [0.50, 0.14, 0.50, 0.86]],
  [[0.50, 0.14, 0.50, 0.86], [0.50, 0.30, 0.22, 0.50], [0.50, 0.30, 0.78, 0.50], [0.22, 0.50, 0.50, 0.70], [0.78, 0.50, 0.50, 0.70]],
  [[0.26, 0.16, 0.26, 0.84], [0.74, 0.16, 0.74, 0.84], [0.26, 0.38, 0.74, 0.64]],
  [[0.50, 0.14, 0.50, 0.86], [0.24, 0.48, 0.76, 0.48], [0.34, 0.22, 0.66, 0.22]],
  [[0.50, 0.14, 0.50, 0.86], [0.20, 0.38, 0.50, 0.18], [0.80, 0.38, 0.50, 0.18], [0.24, 0.64, 0.76, 0.64]],
  [[0.28, 0.16, 0.72, 0.44], [0.72, 0.44, 0.28, 0.56], [0.28, 0.56, 0.72, 0.84]],
  [[0.26, 0.16, 0.26, 0.84], [0.26, 0.18, 0.72, 0.40], [0.72, 0.40, 0.26, 0.62]],
  [[0.24, 0.16, 0.76, 0.84], [0.76, 0.16, 0.24, 0.84], [0.24, 0.16, 0.24, 0.84], [0.76, 0.16, 0.76, 0.84]],
  [[0.50, 0.16, 0.78, 0.44], [0.78, 0.44, 0.50, 0.72], [0.50, 0.72, 0.22, 0.44], [0.22, 0.44, 0.50, 0.16], [0.50, 0.72, 0.50, 0.88]],
  [[0.26, 0.16, 0.50, 0.42], [0.74, 0.16, 0.50, 0.42], [0.50, 0.42, 0.50, 0.86], [0.26, 0.64, 0.74, 0.64]],
  [[0.50, 0.14, 0.50, 0.86], [0.24, 0.30, 0.76, 0.70], [0.76, 0.30, 0.24, 0.70]],
];

function distToSeg(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const l2 = vx * vx + vy * vy;
  let t = l2 > 1e-6 ? ((px - ax) * vx + (py - ay) * vy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

let cachedRunePixels = null;
function getRuneStripPixels() {
  if (cachedRunePixels) return cachedRunePixels;
  const data = new Uint8Array(RUNE_W * RUNE_H * 4);
  const halfH = RUNE_H >> 1;

  function drawBand(yOffset, glyphCount, strokeR, haloR, isSecondary) {
    const cellW = RUNE_W / glyphCount;
    for (let i = 0; i < glyphCount; i++) {
      const segs = RUNE_GLYPHS[(i * (isSecondary ? 5 : 1) + (isSecondary ? 3 : 0)) % RUNE_GLYPHS.length];
      const x0 = Math.floor(i * cellW);
      const x1 = Math.ceil((i + 1) * cellW);
      for (let py = 0; py < halfH; py++) {
        const ny = (py + 0.5) / halfH;
        for (let px = x0; px < x1 && px < RUNE_W; px++) {
          const nx = ((px + 0.5) - i * cellW) / cellW;
          let minD = 9;
          for (let s = 0; s < segs.length; s++) {
            const g = segs[s];
            const d = distToSeg(nx, ny, g[0], g[1], g[2], g[3]);
            if (d < minD) minD = d;
          }
          if (isSecondary) {
            const dotD = Math.hypot((nx - 0.06) * 1.4, ny - 0.50);
            if (dotD < minD) minD = dotD;
          }
          const core = clamp01(1 - (minD - strokeR * 0.55) / (strokeR * 0.65));
          const halo = clamp01(1 - minD / haloR);
          const idx = ((yOffset + py) * RUNE_W + px) * 4;
          data[idx] = Math.round(core * 255);
          data[idx + 1] = Math.round(halo * halo * 255);
          data[idx + 2] = Math.round(clamp01(core * 1.15) * 255);
          data[idx + 3] = Math.round(Math.max(core, halo * 0.55) * 255);
        }
      }
    }
  }

  drawBand(0, 16, 0.065, 0.16, false);
  drawBand(halfH, 24, 0.072, 0.17, true);
  cachedRunePixels = data;
  return data;
}

function createRuneStripTexture(scene) {
  const px = getRuneStripPixels();
  const tex = RawTexture.CreateRGBATexture(px, RUNE_W, RUNE_H, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  tex.name = 'v03-bs-rune-strip';
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 4;
  if (tex._texture) tex._texture.isReady = true;
  return tex;
}

const strips = new WeakMap();
export function acquireRuneStrip(scene) {
  let entry = strips.get(scene);
  if (!entry || entry.tex.isDisposed?.() || !entry.tex.getInternalTexture()) strips.set(scene, entry = { tex: createRuneStripTexture(scene), users: 0 });
  entry.users++;
  return entry.tex;
}
export function releaseRuneStrip(scene) {
  const entry = strips.get(scene);
  if (!entry || --entry.users > 0) return;
  strips.delete(scene);
  entry.tex.dispose();
}

// gPx is set by the caller: vLocal's screen derivative, see SEAL_FS.
export const CIRCLE_GLSL = `// One screen pixel in circle units: no line is thinner than that, so a small or distant circle (a phone, a low render
// scale) stays a drawing instead of turning into dots.
float gPx = 0.0;
float inkLine(float d, float a, float b) {
  float k = max(b, gPx * 1.15);
  return (1.0 - smoothstep(a * k / b, k, d)) * mix(0.52, 1.0, clamp(b / k, 0.0, 1.0));
}
float hash12s(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float voronoiEdge(vec2 p) {
  vec2 g = floor(p), f = fract(p);
  float d1 = 8.0, d2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(float(x), float(y));
      vec2 cell = g + o;
      vec2 h = vec2(hash12s(cell), hash12s(cell + 19.7));
      vec2 r = o + (0.2 + 0.6 * h) - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; }
      else if (d < d2) { d2 = d; }
    }
  }
  return sqrt(d2) - sqrt(d1);
}

float sdRegularPolyOutline(vec2 p, float rad, float sides, float rot) {
  float ca = cos(rot), sa = sin(rot);
  vec2 q = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);
  float a = atan(q.y, q.x) + 3.14159265;
  float seg = 6.2831853 / sides;
  float halfSeg = seg * 0.5;
  float d = cos(floor(0.5 + a / seg) * seg - a) * length(q) - rad * cos(halfSeg);
  return abs(d);
}

float polyVertices(vec2 p, float rad, float sides, float rot, float dotR) {
  float ca = cos(rot), sa = sin(rot);
  vec2 q = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);
  float a = atan(q.y, q.x);
  float seg = 6.2831853 / sides;
  float snapped = floor(a / seg + 0.5) * seg;
  vec2 vtx = vec2(cos(snapped), sin(snapped)) * rad;
  float dist = length(q - vtx);
  return inkLine(dist, dotR * 0.35, dotR);
}

float crispRing(float r, float rad, float w) {
  return inkLine(abs(r - rad), w * 0.32, w);
}

`;
