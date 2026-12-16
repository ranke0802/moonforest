import { Color3, Constants, Mesh, PBRMaterial, RawTexture, ShaderMaterial, Texture, Vector2, VertexData } from '@babylonjs/core';
const HORIZON_MOUNTAINS_URL = new URL('./v03/art/horizon-mountains.webp', import.meta.url).href;
const MIDGROUND_FOREST_URL = new URL('./v03/art/midground-forest-ring.webp', import.meta.url).href;
const VILLAGE_PLAINS_VISTA_URL = new URL('./v03/art/village-plains-vista.webp', import.meta.url).href;

const TAU = Math.PI * 2;
const clamp = value => Math.max(0, Math.min(1, value));
const mix = (a, b, weight) => a.map((value, i) => value + (b[i] - value) * weight);
const grass = [.32, .40, .29], rock = [.53, .54, .49], distant = [.40, .51, .55];
// 0.3 loading-art inspired layered Alpine palette: deep pine-slate foothills + misty twilight-blue peaks
const alpineFoothill = [.20, .31, .31], alpinePineRock = [.34, .42, .47], alpineMist = [.55, .67, .79], alpinePeak = [.29, .41, .57], alpineCrest = [.68, .77, .86];
// Irregular peak spacing leaves valleys and avoids enclosing the clearing with
// a continuous wall. Heights/widths are authored, not regenerated on each load.
const nearPeaks = [[.12,8,.28],[.73,6,.23],[1.22,10,.31],[1.95,6,.35],[2.43,9,.26],[3.18,7,.38],[3.81,9,.28],[4.4,5,.23],[4.88,8,.36],[5.54,6,.3],[6.04,7,.21]];
const farPeaks = [[.28,17,.3],[.94,20,.39],[1.65,14,.3],[2.19,19,.33],[2.91,15,.31],[3.58,21,.42],[4.25,17,.35],[4.99,20,.45],[5.75,17,.32]];
// Continuous 360-degree layered Alpine horizon for 0.3 (inspired by Montheim loading illustration):
// unbroken overlapping foothills & soaring jagged peaks with dramatic saddles, zero isolated lone cones.
const naturalNearPeaks = [
  [.08,9.5,.38],[.52,8.0,.34],[.98,11.5,.42],[1.42,8.8,.36],[1.82,11.0,.40],[2.28,9.2,.36],[2.72,10.5,.40],
  [3.18,8.5,.38],[3.62,11.2,.42],[4.08,8.2,.36],[4.52,9.8,.38],[4.98,10.8,.42],[5.44,8.6,.36],[5.92,9.6,.38]
];
const naturalFarPeaks = [
  [.18,22,.48],[.66,26,.46],[1.14,21,.44],[1.56,28,.52],[2.04,24,.46],[2.52,27,.50],[3.02,21,.46],
  [3.48,26,.50],[3.96,23,.48],[4.44,27,.50],[4.92,22,.46],[5.38,25,.48],[5.86,23,.48]
];
export const MOUNTAIN_RIDGE_LAYOUT=Object.freeze({
  far:Object.freeze({segments:128,radii:Object.freeze([79,90,110,123,143])}),
  near:Object.freeze({segments:192,radii:Object.freeze([43,50,55,58,68,86])}),
});
// 0.3 (2026-11-20, user: the mountains read as round bulges): concave peak
// sides instead of a smoothstep dome, and ridged noise along the crest so the
// skyline breaks into shoulders and notches. Same mesh, same vertex count.
function ridged(angle, seed) {
  let sum=0, amp=1, freq=7, total=0;
  for (let k=0;k<4;k++) { sum+=amp*(1-Math.abs(Math.sin(angle*freq+seed*(k+1)*1.7))); total+=amp; amp*=.5; freq*=2.13; }
  return sum/total;
}
function naturalHeight(angle, peaks, far) {
  let height=0;
  for (const [center,top,width] of peaks) {
    const distance=Math.abs(Math.atan2(Math.sin(angle-center),Math.cos(angle-center)));
    const t=Math.max(0,1-distance/(width*1.15));
    height=Math.max(height,top*Math.pow(t,1.6));
  }
  const crest=ridged(angle,far?2.3:.7)-.62;
  return Math.max(0,height+crest*(far?7:2.6)*(.35+.65*Math.min(1,height/(far?14:6))));
}
function peakHeight(angle, peaks) {
  let height=0;
  for (const [center,top,width] of peaks) {
    const distance=Math.abs(Math.atan2(Math.sin(angle-center),Math.cos(angle-center)));
    const t=Math.max(0,1-distance/width);
    height=Math.max(height,top*t*t*(3-2*t));
  }
  return height;
}

// Far horizon (alpine mountains + sky + moon) stays locked in true 3D world coordinates
// (0% yaw damping): orbiting in place never drags distant peaks across the midground forest,
// while walking preserves natural infinite-distance parallax.
export const FAR_BACKDROP_YAW_DAMP = 0;

const PANORAMA_VS = /* glsl */`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
uniform float uYawOffset;
varying vec2 vUv;
void main() {
  vUv = uv;
  float cy = cos(uYawOffset);
  float sy = sin(uYawOffset);
  vec3 pos = vec3(position.x * cy - position.z * sy, position.y, position.x * sy + position.z * cy);
  gl_Position = viewProjection * (world * vec4(pos, 1.0));
  // Keep distant alpine peaks strictly behind all 3D terrain/scenery and just in front of MovingSky (0.999999)
  // so camera.maxZ never clips a hole through the mountain horizon.
  gl_Position.z = gl_Position.w * 0.999985;
}
`;

const PANORAMA_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec3 uTint;
uniform vec3 uHaze;
uniform float uHazeStrength;
uniform vec3 uSunGlow;
uniform vec2 uImageProc;
void main() {
  // Discard-free alpha blend preserves mobile hardware Early-Z / LRZ so pixels occluded
  // by terrain, buildings, trees and grass skip this shader completely (0 texture fetches).
  vec4 tex = texture2D(uTex, vUv);
  float alpha = smoothstep(0.015, 0.06, tex.a);
  float crestMask = smoothstep(0.32, 0.94, vUv.y);
  // Softly blend the lower alpine pine skirt into horizon mist so distant peaks transition cleanly behind the midground treeline.
  float valleyMist = smoothstep(0.42, 0.04, vUv.y) * 0.30;
  vec3 col = tex.rgb * uTint + uSunGlow * crestMask * 0.36;
  col = mix(col, uHaze, clamp(uHazeStrength + valleyMist, 0.0, 0.90));
  col = clamp(col * uImageProc.x, 0.0, 1.0);
  col = mix(col, col * col * (3.0 - 2.0 * col), clamp(uImageProc.y, 0.0, 1.0));
  gl_FragColor = vec4(col, alpha);
}
`;

const MIDGROUND_VS = /* glsl */`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec2 uv2;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec2 vUv;
varying float vFade;
void main() {
  vUv = uv;
  vFade = uv2.x;
  gl_Position = viewProjection * (world * vec4(position, 1.0));
}
`;

const MIDGROUND_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
varying float vFade;
uniform sampler2D uTex;
uniform vec3 uTint;
uniform vec3 uHaze;
uniform float uHazeStrength;
uniform vec3 uSunGlow;
uniform vec3 uGroundBlend;
uniform vec2 uImageProc;
void main() {
  // Discard-free alpha blend keeps mobile Early-Z / LRZ intact behind terrain, houses & trees.
  vec4 tex = texture2D(uTex, vUv);
  float alpha = smoothstep(0.03, 0.10, tex.a) * vFade;
  float crownMask = smoothstep(0.45, 0.95, vUv.y);
  float footBlend = smoothstep(0.18, 0.0, vUv.y);
  // Match 3D outdoor tree foliage warmth and softly anchor the base into terrain mist.
  vec3 baseCol = mix(tex.rgb, max(tex.rgb, vec3(0.12, 0.16, 0.10)), 0.22);
  vec3 col = baseCol * uTint + uSunGlow * crownMask * 0.24;
  col = mix(col, uGroundBlend, footBlend * 0.62);
  col = mix(col, uHaze, clamp(uHazeStrength, 0.0, 0.82));
  col = clamp(col * uImageProc.x, 0.0, 1.0);
  col = mix(col, col * col * (3.0 - 2.0 * col), clamp(uImageProc.y, 0.0, 1.0));
  gl_FragColor = vec4(col, alpha);
}
`;

const VILLAGE_VISTA_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
varying float vFade;
uniform sampler2D uTex;
uniform vec3 uTint;
uniform vec3 uHaze;
uniform float uHazeStrength;
uniform vec3 uSunGlow;
uniform vec3 uGroundBlend;
uniform vec2 uImageProc;
void main() {
  // Discard-free alpha blend for Village -> Great Plains WebP vista (1 draw call, soft edges & ground melt).
  vec4 tex = texture2D(uTex, vUv);
  float sideFade = smoothstep(0.0, 0.09, vUv.x) * smoothstep(1.0, 0.91, vUv.x);
  float bottomFade = smoothstep(0.01, 0.13, vUv.y);
  float alpha = smoothstep(0.03, 0.12, tex.a) * sideFade * bottomFade * vFade;
  float crownMask = smoothstep(0.45, 0.92, vUv.y);
  float footBlend = smoothstep(0.18, 0.02, vUv.y);
  vec3 col = tex.rgb * uTint + uSunGlow * crownMask * 0.22;
  col = mix(col, uGroundBlend, footBlend * 0.38);
  col = mix(col, uHaze, clamp(uHazeStrength * 0.65, 0.0, 0.72));
  col = clamp(col * uImageProc.x, 0.0, 1.0);
  col = mix(col, col * col * (3.0 - 2.0 * col), clamp(uImageProc.y, 0.0, 1.0));
  gl_FragColor = vec4(col, alpha);
}
`;

export function buildVillagePlainsVistaGeometry() {
  // Concave arc just beyond Montheim Village north signpost/cart (z=84..86) and in front of the
  // bare outskirts hill (z=122..152): shows Great Plains hilltop oak, wagon, horse, coachman & rail fences.
  // In RHS looking +Z, +X is screen-left (u=0) and -X is screen-right (u=1).
  const segments = 16;
  const cx = 0.35, cz = 46.0, radius = 54.0, halfArc = 0.50;
  const yBottom = -4.2, yTop = 23.8; // 54m arc width x 28m height (~16:9 matching 1024x576 WebP)
  const positions = [], uvs = [], uvs2 = [], indices = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    // u=0 -> angle PI/2 - halfArc (+X, screen-left); u=1 -> angle PI/2 + halfArc (-X, screen-right)
    const angle = Math.PI * 0.5 - halfArc + u * (halfArc * 2);
    const x = cx + Math.cos(angle) * radius;
    const z = cz + Math.sin(angle) * radius;
    positions.push(x, yBottom, z, x, yTop, z);
    uvs.push(u, 0, u, 1);
    uvs2.push(1, 0, 1, 0);
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  return { positions, uvs, uvs2, indices };
}

function createFallbackTex(scene, name, fallbackRgba) {
  const tex = new RawTexture(new Uint8Array(fallbackRgba), 1, 1, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Texture.BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE);
  tex.name = name + '-fallback';
  const internal = tex.getInternalTexture?.();
  if (internal) internal.isReady = true;
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  return tex;
}

function loadWebpOrFallback(scene, url, name, fallbackRgba, { noMipmap = false, deferred = false } = {}) {
  const eng = scene.getEngine?.();
  const isNull = eng?.constructor?.name === 'NullEngine' || !eng?._gl;
  if (isNull || deferred) return createFallbackTex(scene, name, fallbackRgba);
  const tex = new Texture(url, scene, noMipmap, true, Texture.BILINEAR_SAMPLINGMODE);
  tex.name = name;
  tex.anisotropicFilteringLevel = 1;
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  return tex;
}

const smoothstep01 = t => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };
function angularPassage(angle, center, inner, outer) {
  const d = Math.abs(Math.atan2(Math.sin(angle - center), Math.cos(angle - center)));
  return 1 - smoothstep01((d - inner) / (outer - inner));
}

export function buildMidgroundRingGeometry(mode = 'village') {
  const segments = 64, texAspect = 4.0; // midground-forest-ring.webp is 2048x512 (4:1)
  const baseR = mode === 'great-plains' ? 142 : mode === 'monster-forest' ? 84 : 96;
  const yBottom = mode === 'great-plains' ? -6 : -3.5;
  const yTop = mode === 'great-plains' ? 21 : mode === 'monster-forest' ? 17.5 : 18.5;
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = t * TAU;
    let r = baseR;
    let top = yTop;
    let fade = 1;
    if (mode === 'village') {
      // Push back past the north gate's plains-outskirts lookout hill (+Z = +90 deg)
      // AND smoothly open alpha to 0 across the north Great Plains sight corridor so a
      // dense 2D forest wall never blocks the open plains vista ahead of the village road.
      const northOpen = angularPassage(angle, Math.PI * 0.5, 0.52, 0.96);
      r += northOpen * 119;
      top += northOpen * 10;
      fade = 1 - angularPassage(angle, Math.PI * 0.5, 0.60, 1.05);
    } else if (mode === 'great-plains') {
      // Push back past the 3D village exterior (center (-164,-65), r=176m, world angle -158.5 deg)
      // so the full Montheim village roofs & watchtowers sit cleanly in front of the forest ring.
      const townOpen = angularPassage(angle, -158.5 * Math.PI / 180, 0.36, 0.66);
      // Push back past the Monster Forest entrance & sickly/dead transition treeline (-46 deg, r=110..155m)
      // so the dark 3D Monster Forest entrance remains completely unobstructed.
      const forestOpen = angularPassage(angle, -46.0 * Math.PI / 180, 0.36, 0.68);
      r += Math.max(townOpen * 106, forestOpen * 62);
      top += Math.max(townOpen * 9.5, forestOpen * 6.0);
    }
    pts.push({ x: Math.cos(angle) * r, z: Math.sin(angle) * r, top, fade });
  }
  // Arc-length-proportional U mapping keeps tree proportions near 1:1 native aspect (4:1)
  // around the whole cylinder AND along radial push-out shoulders (no horizontal taffy stretch).
  const uRaw = new Float64Array(segments + 1);
  for (let i = 1; i <= segments; i++) {
    const ds = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    const avgH = 0.5 * ((pts[i].top - yBottom) + (pts[i - 1].top - yBottom));
    uRaw[i] = uRaw[i - 1] + ds / (Math.max(8, avgH) * texAspect);
  }
  const totalU = uRaw[segments] || 1;
  const tiles = Math.max(4, Math.round(totalU));
  const uScale = tiles / totalU;
  const positions = [], uvs = [], uvs2 = [], indices = [];
  for (let i = 0; i <= segments; i++) {
    const { x, z, top, fade } = pts[i];
    const u = uRaw[i] * uScale;
    positions.push(x, yBottom, z, x, top, z);
    uvs.push(u, 0, u, 1);
    uvs2.push(fade, 0, fade, 0);
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    // Inward-facing CW winding (matches Babylon LH Mesh.BACKSIDE) so backFaceCulling = true culls the far shell.
    indices.push(a, b, c, b, d, c);
  }
  return { positions, uvs, uvs2, indices };
}

function createPaintedHorizonBackdrop(scene, { touchDevice = false, cave = false } = {}) {
  // Infinite-distance Alpine peak cylinder: horizon-mountains.webp is 2048x768 (2.67:1).
  // Use even repeatU=6 with height=31m so broad, calm alpine ranges wrap seamlessly under
  // yaw parallax damping while leaving generous open sky above roofs & treetops.
  const segments = 64, radius = 140, yBottom = -10, yTop = 21.0, repeatU = 6;
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = t * TAU;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const u = t * repeatU;
    positions.push(x, yBottom, z, x, yTop, z);
    // Babylon Texture defaults to invertY=true, so v=0 is bottom (pine foothills) and v=1 is top (alpine peaks)
    uvs.push(u, 0, u, 1);
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    // Inward-facing CW winding (matches Babylon LH Mesh.BACKSIDE) so backFaceCulling = true draws only the inner face.
    indices.push(a, b, c, b, d, c);
  }
  const mesh = new Mesh('forest-mountain-backdrop', scene);
  const data = new VertexData();
  data.positions = positions;
  data.uvs = uvs;
  data.indices = indices;
  data.applyToMesh(mesh, false);

  const material = new ShaderMaterial('mountain-painted-panorama', scene,
    { vertexSource: PANORAMA_VS, fragmentSource: PANORAMA_FS },
    {
      attributes: ['position', 'uv'],
      uniforms: ['world', 'viewProjection', 'uYawOffset', 'uTint', 'uHaze', 'uHazeStrength', 'uSunGlow', 'uImageProc'],
      samplers: ['uTex'],
      needAlphaBlending: true,
    });
  material.backFaceCulling = true;
  material.disableDepthWrite = true;
  material.setFloat('uYawOffset', 0);
  material.setColor3('uTint', new Color3(1.0, 1.03, 1.08));
  material.setColor3('uHaze', new Color3(0.56, 0.72, 0.84));
  material.setFloat('uHazeStrength', 0.24);
  material.setColor3('uSunGlow', new Color3(0.08, 0.06, 0.03));
  material.setVector2('uImageProc', new Vector2(1.0, 0.0));

  let suspended = !!(cave && touchDevice);
  let tex = loadWebpOrFallback(scene, HORIZON_MOUNTAINS_URL, 'horizon-mountains-webp', [92, 118, 138, 255], { noMipmap: touchDevice, deferred: suspended });
  material.setTexture('uTex', tex);

  mesh.material = material;
  mesh.infiniteDistance = true;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.alphaIndex = -500;
  mesh.applyFog = false;
  mesh.isPickable = false;
  mesh.checkCollisions = false;
  mesh.receiveShadows = false;
  // Never freezeWorldMatrix() on an infiniteDistance mesh: Babylon updates its translation
  // to activeCamera.globalPosition every frame so horizon parallax stays centered on the player.

  // Midground painted forest treeline ring: bridges warm olive 3D foreground trees with
  // cool alpine peaks, hides distant pale fog skirts, and replaces unreachable outer pop-in trees.
  const midMesh = new Mesh('forest-midground-ring', scene);
  const midGeom = buildMidgroundRingGeometry('village');
  const midData = new VertexData();
  midData.positions = midGeom.positions;
  midData.uvs = midGeom.uvs;
  midData.uvs2 = midGeom.uvs2;
  midData.indices = midGeom.indices;
  midData.applyToMesh(midMesh, false);

  const midMat = new ShaderMaterial('midground-forest-panorama', scene,
    { vertexSource: MIDGROUND_VS, fragmentSource: MIDGROUND_FS },
    {
      attributes: ['position', 'uv', 'uv2'],
      uniforms: ['world', 'viewProjection', 'uTint', 'uHaze', 'uHazeStrength', 'uSunGlow', 'uGroundBlend', 'uImageProc'],
      samplers: ['uTex'],
      needAlphaBlending: true,
    });
  midMat.backFaceCulling = true;
  midMat.disableDepthWrite = true;
  midMat.setColor3('uTint', new Color3(0.98, 1.0, 0.94));
  midMat.setColor3('uHaze', new Color3(0.54, 0.70, 0.80));
  midMat.setFloat('uHazeStrength', 0.13);
  midMat.setColor3('uSunGlow', new Color3(0.06, 0.05, 0.02));
  midMat.setColor3('uGroundBlend', new Color3(0.35, 0.42, 0.25));
  midMat.setVector2('uImageProc', new Vector2(1.0, 0.0));

  let midTex = loadWebpOrFallback(scene, MIDGROUND_FOREST_URL, 'midground-forest-ring-webp', [86, 108, 62, 255], { noMipmap: touchDevice, deferred: suspended });
  midMat.setTexture('uTex', midTex);

  midMesh.material = midMat;
  midMesh.alwaysSelectAsActiveMesh = true;
  midMesh.alphaIndex = -480;
  midMesh.applyFog = false;
  midMesh.isPickable = false;
  midMesh.checkCollisions = false;
  midMesh.receiveShadows = false;
  midMesh.freezeWorldMatrix();
  midMesh.metadata = { background: true, midgroundForestRing: true, mode: 'village', triangles: midGeom.indices.length / 3 };

  // Montheim Village -> Great Plains north-gate painted WebP vista (1 draw call, Village-only).
  const vistaMesh = new Mesh('village-plains-vista', scene);
  const vistaGeom = buildVillagePlainsVistaGeometry();
  const vistaData = new VertexData();
  vistaData.positions = vistaGeom.positions;
  vistaData.uvs = vistaGeom.uvs;
  vistaData.uvs2 = vistaGeom.uvs2;
  vistaData.indices = vistaGeom.indices;
  vistaData.applyToMesh(vistaMesh, false);

  const vistaMat = new ShaderMaterial('village-plains-vista-mat', scene,
    { vertexSource: MIDGROUND_VS, fragmentSource: VILLAGE_VISTA_FS },
    {
      attributes: ['position', 'uv', 'uv2'],
      uniforms: ['world', 'viewProjection', 'uTint', 'uHaze', 'uHazeStrength', 'uSunGlow', 'uGroundBlend', 'uImageProc'],
      samplers: ['uTex'],
      needAlphaBlending: true,
    });
  vistaMat.backFaceCulling = false;
  vistaMat.disableDepthWrite = true;
  vistaMat.setColor3('uTint', new Color3(0.98, 1.0, 0.94));
  vistaMat.setColor3('uHaze', new Color3(0.54, 0.70, 0.80));
  vistaMat.setFloat('uHazeStrength', 0.10);
  vistaMat.setColor3('uSunGlow', new Color3(0.06, 0.05, 0.02));
  vistaMat.setColor3('uGroundBlend', new Color3(0.35, 0.42, 0.25));
  vistaMat.setVector2('uImageProc', new Vector2(1.0, 0.0));

  let vistaLoaded = false;
  let vistaTex = createFallbackTex(scene, 'village-plains-vista-fallback', [0, 0, 0, 0]);
  vistaTex.wrapU = Texture.CLAMP_ADDRESSMODE;
  vistaMat.setTexture('uTex', vistaTex);
  const setVillageVistaMode = (wantVillage) => {
    const show = !!wantVillage && !suspended && !mesh.isDisposed?.() && !vistaMesh.isDisposed?.();
    if (!vistaMesh.isDisposed?.()) vistaMesh.setEnabled(show && mesh.isEnabled());
    if (show && !vistaLoaded && !scene.isDisposed) {
      const old = vistaTex;
      vistaTex = loadWebpOrFallback(scene, VILLAGE_PLAINS_VISTA_URL, 'village-plains-vista-webp', [86, 108, 62, 0], { noMipmap: touchDevice, deferred: false });
      vistaTex.wrapU = Texture.CLAMP_ADDRESSMODE;
      vistaTex.wrapV = Texture.CLAMP_ADDRESSMODE;
      vistaMat.setTexture('uTex', vistaTex);
      vistaLoaded = true;
      try { old?.dispose?.(); } catch { /* ignore */ }
    } else if (!show && vistaLoaded && touchDevice && !scene.isDisposed) {
      const old = vistaTex;
      vistaTex = createFallbackTex(scene, 'village-plains-vista-fallback', [0, 0, 0, 0]);
      vistaTex.wrapU = Texture.CLAMP_ADDRESSMODE;
      vistaMat.setTexture('uTex', vistaTex);
      vistaLoaded = false;
      try { old?.dispose?.(); } catch { /* ignore */ }
    }
  };

  vistaMesh.material = vistaMat;
  vistaMesh.alwaysSelectAsActiveMesh = true;
  vistaMesh.alphaIndex = -460;
  vistaMesh.applyFog = false;
  vistaMesh.isPickable = false;
  vistaMesh.checkCollisions = false;
  vistaMesh.receiveShadows = false;
  vistaMesh.freezeWorldMatrix();
  vistaMesh.setEnabled(false);
  vistaMesh.metadata = { background: true, villagePlainsVista: true, triangles: vistaGeom.indices.length / 3 };

  // Keep midground ring & village vista lifecycle synced with world.mountains (e.g., cave hides all automatically)
  const origSetEnabled = mesh.setEnabled.bind(mesh);
  let villageVistaWanted = false;
  mesh.setEnabled = (value) => {
    origSetEnabled(value);
    if (!midMesh.isDisposed?.()) midMesh.setEnabled(value);
    if (!vistaMesh.isDisposed?.()) vistaMesh.setEnabled(!!value && villageVistaWanted && !suspended);
  };
  mesh.onDisposeObservable.addOnce(() => {
    if (!midMesh.isDisposed?.()) midMesh.dispose(false, true);
    if (!vistaMesh.isDisposed?.()) vistaMesh.dispose(false, true);
  });

  // On mobile/iOS inside indoor witch-cave, release the uncompressed outdoor panorama
  // textures (~10 MiB VRAM) and rebind them from HTTP cache when returning outdoors.
  const setCaveSuspended = (want) => {
    const next = !!want;
    if (next === suspended || mesh.isDisposed?.() || midMesh.isDisposed?.() || scene.isDisposed) return;
    suspended = next;
    const oldTex = tex, oldMid = midTex;
    tex = loadWebpOrFallback(scene, HORIZON_MOUNTAINS_URL, 'horizon-mountains-webp', [92, 118, 138, 255], { noMipmap: touchDevice, deferred: next });
    midTex = loadWebpOrFallback(scene, MIDGROUND_FOREST_URL, 'midground-forest-ring-webp', [86, 108, 62, 255], { noMipmap: touchDevice, deferred: next });
    material.setTexture('uTex', tex);
    midMat.setTexture('uTex', midTex);
    try { oldTex?.dispose?.(); } catch { /* ignore */ }
    try { oldMid?.dispose?.(); } catch { /* ignore */ }
    setVillageVistaMode(villageVistaWanted);
  };

  mesh.metadata = {
    background: true,
    paintedPanorama: true,
    triangles: indices.length / 3,
    midgroundRing: midMesh,
    midgroundMaterial: midMat,
    villagePlainsVista: vistaMesh,
    villagePlainsVistaMaterial: vistaMat,
    setVillageVista(active) {
      villageVistaWanted = !!active;
      setVillageVistaMode(villageVistaWanted);
    },
    setCaveSuspended,
    get caveSuspended() { return suspended; },
  };
  return mesh;
}

// Two closed, irregular ridgelines (0.2) or 360-degree hand-painted WebP Alpine panorama (0.3 natural).
export function createMountainBackdrop(scene, {natural=false,touchDevice=false,cave=false}={}) {
  if (natural) return createPaintedHorizonBackdrop(scene, { touchDevice, cave });
  const positions = [], colors = [], indices = [];
  function triangle(a, b, c, palette, variation, far) {
    const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2];
    const vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
    const nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx;
    const length = Math.hypot(nx, ny, nz);
    const sunlight = Math.max(0, (nx*.42+ny*.83+nz*.37)/length);
    const shade = natural ? (.66 + sunlight*.34 + variation) : (.73 + sunlight*.27 + variation);
    if (!far) palette=mix(palette,natural?alpinePineRock:rock,clamp((.94-ny/length)*1.8));
    const start = positions.length/3;
    for (const point of [a,b,c]) {
      let foot;
      if (natural) {
        if (far) {
          // Aerial perspective: misty valley haze pooling at base -> deep indigo mid -> sunlit crest
          const mistBand = clamp(1 - point[1] / 14) * .72;
          const crestLift = clamp((point[1] - 18) / 14) * .45;
          foot = mix(mix(palette, alpineMist, mistBand), alpineCrest, crestLift);
        } else {
          // Layered dark spruce foothills softening into cool valley mist near ground level
          const baseMist = clamp(1 - point[1] / 4.2) * .48;
          foot = mix(palette, alpineMist, baseMist);
        }
      } else {
        foot = far ? palette : mix(palette,[.50,.52,.39],clamp(1-point[1]/3)*.8);
      }
      const tint = new Color3(...foot.map(value => value * shade)).toLinearSpace();
      positions.push(...point); colors.push(tint.r,tint.g,tint.b,1);
    }
    indices.push(start,start+1,start+2);
  }
  function ridge(segments, far) {
    const rows = far ? [0,.23,1,.53,0] : [0,.16,.34,.78,1,0];
    const radii = MOUNTAIN_RIDGE_LAYOUT[far?'far':'near'].radii;
    const points = [], profiles = [];
    for (let i=0;i<segments;i++) {
      const angle = i/segments*TAU;
      const height = (far?(natural?7.5:4):(natural?2.8:1.5))+(natural?naturalHeight(angle,far?naturalFarPeaks:naturalNearPeaks,far):peakHeight(angle,far?farPeaks:nearPeaks));
      const cliff = clamp((Math.sin(angle*3+.6)*.6+Math.cos(angle*5-1.8)*.4-.05)*3);
      const bend = Math.sin(angle*3-.5)*3+Math.sin(angle*9)*1.6;
      profiles.push({angle,cliff});
      points.push(rows.map((fraction,row) => {
        const radius = radii[row]+bend+Math.sin(angle*13+row*1.9)*(row?2.8:0);
        const offset = row===0 || row===rows.length-1 ? -2 : 0;
        // Soft slopes between outcrops, with steeper faces only in cliff patches.
        const shelf = !far && row===3 ? fraction-(1-cliff)*.2 : fraction;
        const ridgeAngle=angle+Math.sin(angle*5+row*2)*.012*(row?1:0);
        // Natural: gullies down the faces (ridged noise per row), not one smooth hump.
        const relief=row===0||row===rows.length-1?0:natural?(ridged(angle*1.3+row*.9,row+4)-.6)*(far?3.2:1.2)*fraction:Math.sin(angle*29+row*2.3)*.35;
        return [Math.cos(ridgeAngle)*radius, height*shelf+offset+relief, Math.sin(ridgeAngle)*radius];
      }));
    }
    for (let i=0;i<segments;i++) {
      const next=(i+1)%segments, {angle,cliff}=profiles[i];
      for (let row=0;row<rows.length-1;row++) {
        let palette;
        if (far) palette=natural?mix(alpinePeak,alpineMist,row===2?.28:row===1?.45:0):mix(distant,[.49,.57,.58],row===2?.35:0);
        else {
          const stone = row===2 ? .15+cliff*.3 : row===3 ? .1+cliff*.2 : row===4 ? .3 : .08;
          palette=mix(natural?alpineFoothill:grass,natural?alpinePineRock:rock,stone);
          // A restrained cool tint separates the ridges from the playable forest.
          palette=mix(palette,natural?alpineMist:distant,natural?.18:.12);
        }
        const variation=Math.sin(angle*23+row*4)*.018;
        const a=points[i][row], b=points[next][row], c=points[i][row+1], d=points[next][row+1];
        // Alternate diagonals to avoid a visible repeating grid on the slopes.
        if ((i+row)%2) {
          triangle(a,b,d,palette,variation,far); triangle(a,d,c,palette,variation,far);
        } else {
          triangle(a,b,c,palette,variation,far); triangle(b,d,c,palette,variation,far);
        }
      }
    }
  }
  ridge(MOUNTAIN_RIDGE_LAYOUT.far.segments,true);
  ridge(MOUNTAIN_RIDGE_LAYOUT.near.segments,false);
  // Shared corner colors are averaged once at creation. This removes the
  // conspicuous per-triangle color facets without extra meshes or frame work.
  const corners=new Map();
  for(let i=0;i<positions.length;i+=3){const key=positions[i]+','+positions[i+1]+','+positions[i+2];let c=corners.get(key);if(!c){c={r:0,g:0,b:0,n:0};corners.set(key,c);}const j=i/3*4;c.r+=colors[j];c.g+=colors[j+1];c.b+=colors[j+2];c.n++;}
  for(let i=0;i<positions.length;i+=3){const c=corners.get(positions[i]+','+positions[i+1]+','+positions[i+2]),j=i/3*4;colors[j]=c.r/c.n;colors[j+1]=c.g/c.n;colors[j+2]=c.b/c.n;}
  const mesh = new Mesh('forest-mountain-backdrop',scene);
  const data = new VertexData();
  data.positions=positions;data.colors=colors;data.indices=indices;data.applyToMesh(mesh,false);
  const material = new PBRMaterial('mountain-baked-colors',scene);
  material.unlit=true;material.maxSimultaneousLights=0;material.albedoColor=Color3.White();
  material.backFaceCulling=false;material.freeze();
  mesh.material=material;mesh.applyFog=false;mesh.isPickable=false;
  mesh.checkCollisions=false;mesh.receiveShadows=false;mesh.freezeWorldMatrix();
  mesh.metadata={background:true,triangles:indices.length/3};
  return mesh;
}
