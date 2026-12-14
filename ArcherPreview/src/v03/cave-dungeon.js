// MoonForest 0.3 — Witch Cave 4-Chamber Pilgrimage Dungeon & Saint Elena Clues
// 0.3-only module: zero impact on 0.2 witch-cave layout, navigation, or existing tests.
//
// Clockwise Pilgrimage Loop (A*-verified WITH closed west caveGate + CAVE_BREACH_OBSTACLE,
// guaranteeing ZERO softlocks and ZERO backtracking):
//   Chamber 1 — Flooded Pilgrim Corridor (entry -42,43 -> east hall -15,34 -> north plaza 7,27 -> 17,26):
//     Defeat 2 guardians (zombie / corrupted-bear) -> shatters Ancient Lunar Seal I (east plaza gate)
//     Clue #1 on North Plaza stone altar (7.0, 29.8): "Faded Saint's Prayer Book"
//   Chamber 2 — Moonlit Flooded Plaza & Central Bridge (35,9 -> central bridge -11,-11):
//     Defeat 2 guardians (ghoul-warrior / bridge-sentry zombie) -> shatters Ancient Lunar Seal II (west wing)
//     Clue #2 on Flooded Plaza stone altar (35.5, 11.2): "Cracked Chalice of Healing"
//   Chamber 3 — Saint's Refuge (-30,19: shortcut winch + black-wolf) & Forbidden Alchemy Workshop (-35,-18):
//     Inspect Clue #3 on workshop stone pedestal (-34.2,-17.2): "Blood-Stained Alchemy Journal"
//     -> Resonates & shatters Final Sanctuary Seal III -> direct south corridor into Boss Cathedral
//   Chamber 4 — Cathedral of Sorrow (29,-30):
//     Enhanced Elena confrontation dialogue referencing discovered clues -> Fallen Saint -> Mourning Witch 2P
import {
  Color3,
  Constants,
  Mesh,
  MeshBuilder,
  ShaderMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { syncCaveNavLayer, releaseCaveNavLayer } from './cave-nav-layers.js';
import { CAVE_OCULUS_SHRINE } from './cave-platforms.js';

const CLUE_ART_URLS = Object.freeze({
  'prayer-book': new URL('./art/clue-prayer-book.webp', import.meta.url).href,
  chalice: new URL('./art/clue-chalice.webp', import.meta.url).href,
  'alchemy-journal': new URL('./art/clue-alchemy-journal.webp', import.meta.url).href,
});

const yawAcross = (dx, dz) => Math.atan2(dx, dz);

// Every Ancient Lunar Rune Barrier lies across a narrow witch-cave corridor; A*-verified
// WITH closed west caveGate + CAVE_BREACH_OBSTACLE to isolate Chambers 1 -> 2 -> 3 -> 4 cleanly.
export const CAVE_DUNGEON_SEALS = Object.freeze([
  // Stage 1 seal: east corridor gateway into Moonlit Flooded Plaza (opens after Chamber 1: zombie + bear)
  Object.freeze({ id: 'v03-dungeon-seal-1-east', stage: 1, x: 26.2, z: 20.4, yaw: yawAcross(11, -14), halfWidth: 5.5, halfDepth: 0.7, height: 4.8 }),
  // Stage 2 seals: central bridge exit into West Refuge/Alchemy Wing + east shortcut to Cathedral (opens after Chamber 2: ghoul + bridge sentry)
  Object.freeze({ id: 'v03-dungeon-seal-2-bridge', stage: 2, x: -26.0, z: -7.0, yaw: yawAcross(15, -4), halfWidth: 4.8, halfDepth: 0.7, height: 4.8 }),
  Object.freeze({ id: 'v03-dungeon-seal-2-east', stage: 2, x: 41.5, z: -5.5, yaw: yawAcross(7, -15), halfWidth: 5.0, halfDepth: 0.7, height: 4.8 }),
  // Stage 3 seals (Sanctuary gate): opens once Clue #3 (Alchemy Journal) is inspected in Chamber 3
  Object.freeze({ id: 'v03-dungeon-seal-3-west', stage: 3, x: 14.5, z: -27.5, yaw: yawAcross(17, 5), halfWidth: 5.8, halfDepth: 0.7, height: 5.2 }),
  Object.freeze({ id: 'v03-dungeon-seal-3-east', stage: 3, x: 37.5, z: -20.0, yaw: yawAcross(-10, -4), halfWidth: 5.5, halfDepth: 0.7, height: 5.2 }),
]);

export const CAVE_DUNGEON_SEAL_IDS = Object.freeze(CAVE_DUNGEON_SEALS.map(s => s.id));

export const CAVE_DUNGEON_CLUES = Object.freeze([
  Object.freeze({
    id: 'prayer-book',
    index: 1,
    stage: 0,
    x: 7.0,
    z: 29.8,
    reach: 2.8,
    color: Object.freeze([0.96, 0.85, 0.56]),
    art: CLUE_ART_URLS['prayer-book'],
    titleKey: 'caveDungeon.clue1Title',
    whereKey: 'caveDungeon.clue1Where',
    descKey: 'caveDungeon.clue1Desc',
    thoughtKey: 'caveDungeon.clue1Thought',
  }),
  Object.freeze({
    id: 'chalice',
    index: 2,
    stage: 1,
    x: 35.5,
    z: 11.2,
    reach: 2.8,
    color: Object.freeze([0.72, 0.84, 1.0]),
    art: CLUE_ART_URLS.chalice,
    titleKey: 'caveDungeon.clue2Title',
    whereKey: 'caveDungeon.clue2Where',
    descKey: 'caveDungeon.clue2Desc',
    thoughtKey: 'caveDungeon.clue2Thought',
  }),
  Object.freeze({
    id: 'alchemy-journal',
    index: 3,
    stage: 2,
    x: -34.2,
    z: -17.2,
    reach: 2.9,
    color: Object.freeze([0.95, 0.48, 0.88]),
    art: CLUE_ART_URLS['alchemy-journal'],
    titleKey: 'caveDungeon.clue3Title',
    whereKey: 'caveDungeon.clue3Where',
    descKey: 'caveDungeon.clue3Desc',
    thoughtKey: 'caveDungeon.clue3Thought',
  }),
]);

export const CHAMBER1_KINDS = new Set(['zombie', 'corrupted-bear']);
export const CHAMBER2_KINDS = new Set(['ghoul-warrior', 'zombie', 'corrupted-wolf']);

const SEAL_VS = /* glsl */`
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

// Ancient Lunar Rune Barrier (replaces sci-fi hex grid with rotating sacred lunar rings,
// drifting vertical moonlight aurora veil, floating ancient rune script bands & flanking light pillars;
// discard-free mediump shader preserves mobile Early-Z).
const SEAL_FS = /* glsl */`
precision mediump float;
varying vec2 vUv;
varying vec3 vWorldPos;
uniform float uTime;
uniform float uAlpha;
uniform vec3 uColor;
uniform vec3 uPlayerPos;

void main() {
  vec2 centered = (vUv - vec2(0.5, 0.48)) * vec2(1.9, 1.0);
  float r = length(centered);
  float ang = atan(centered.y, centered.x);
  // Concentric rotating sacred lunar rings + 12-spoke cathedral rose ticks
  float outerRing = exp(-pow((r - 0.34) * 34.0, 2.0));
  float innerRing = exp(-pow((r - 0.22) * 36.0, 2.0));
  float runeTicks = step(0.45, sin(ang * 16.0 + uTime * 0.55)) * exp(-pow((r - 0.28) * 28.0, 2.0)) * 0.72;
  float crescent = exp(-pow((length(centered - vec2(0.05, 0.0)) - 0.14) * 30.0, 2.0)) * smoothstep(0.02, 0.14, length(centered - vec2(0.11, 0.03)));
  float sigil = outerRing * 0.9 + innerRing * 0.75 + runeTicks + crescent * 0.85;
  // Soft flowing vertical veil & rising moonlit dust curtains
  float veilWave = 0.5 + 0.5 * sin(vUv.x * 18.0 + sin(vUv.y * 5.0 - uTime * 1.1) * 1.6);
  float veilRise = 0.5 + 0.5 * sin(vUv.y * 12.0 - uTime * 1.8 + vUv.x * 4.0);
  float edgeV = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.68, vUv.y);
  float edgeH = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
  float groundBand = exp(-pow(vUv.y * 10.0, 2.0)) * edgeH * 0.65;
  float pillar = (smoothstep(0.09, 0.0, vUv.x) + smoothstep(0.91, 1.0, vUv.x)) * edgeV;
  float prox = smoothstep(4.5, 0.7, distance(vWorldPos.xz, uPlayerPos.xz));
  float ripple = prox * (0.5 + 0.5 * sin(distance(vWorldPos.xz, uPlayerPos.xz) * 6.0 - uTime * 6.5));
  float base = (0.09 + veilWave * 0.12 + veilRise * 0.08 + sigil * 0.62 + ripple * 0.34) * edgeV * edgeH + groundBand + pillar * 0.42;
  vec3 silverMoon = vec3(0.86, 0.92, 1.0);
  vec3 col = mix(uColor, silverMoon, clamp(sigil * 0.65 + groundBand * 0.5 + ripple * 0.4 + pillar * 0.35, 0.0, 1.0));
  float a = clamp(base * uAlpha, 0.0, 0.86);
  gl_FragColor = vec4(col * (1.05 + ripple * 0.45), a);
}
`;

const PEDESTAL_VS = /* glsl */`
precision highp float;
attribute vec3 position;
attribute vec3 normal;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vNormal;
varying vec3 vWorldPos;
void main() {
  vec4 wp = world * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(world) * normal);
  gl_Position = viewProjection * wp;
}
`;

const PEDESTAL_FS = /* glsl */`
precision mediump float;
varying vec3 vNormal;
varying vec3 vWorldPos;
uniform vec3 uGlowColor;
void main() {
  vec3 n = normalize(vNormal);
  float topLight = clamp(dot(n, normalize(vec3(-0.25, 0.92, 0.28))), 0.0, 1.0);
  float grain = 0.88 + 0.12 * sin(vWorldPos.x * 9.0 + vWorldPos.z * 7.0) * cos(vWorldPos.y * 14.0);
  vec3 stone = vec3(0.18, 0.21, 0.29) * (0.55 + topLight * 0.65) * grain;
  float rimGlow = smoothstep(0.55, 0.98, n.y) * 0.28;
  gl_FragColor = vec4(stone + uGlowColor * rimGlow, 1.0);
}
`;

const RELIC_VS = /* glsl */`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = viewProjection * (world * vec4(position, 1.0));
}
`;

const RELIC_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uDim;
uniform vec3 uColor;
void main() {
  float radial = 1.0 - abs(vUv.x * 2.0 - 1.0);
  float core = pow(clamp(radial, 0.0, 1.0), 2.4);
  float rise = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.08, vUv.y);
  float shimmer = 0.78 + 0.22 * sin(vUv.y * 14.0 - uTime * 3.4);
  float a = core * rise * shimmer * mix(0.82, 0.26, uDim);
  if (a < 0.01) discard;
  vec3 col = mix(uColor, vec3(1.0, 0.97, 0.92), core * 0.65);
  gl_FragColor = vec4(col * 1.25, a);
}
`;

const clampStage = n => Math.max(0, Math.min(3, Number.isFinite(n) ? Math.floor(n) : 0));

export function createCaveDungeon({
  api,
  hud,
  t,
  storage,
  touch = false,
  doc = globalThis.document,
  onModalChange = () => {},
} = {}) {
  let key = 'v03-cave-dungeon-v1';
  let stage = 0; // 0 = Ch1, 1 = Ch2, 2 = Ch3 (Alchemy Workshop), 3 = Sanctuary Open
  let ch1Kills = 0;
  let ch2Kills = 0;
  const killedIds = new Set();
  const foundClues = new Set();
  let shrineClaimed = false;
  let cleared = false;
  let forceOpen = false; // preview=elena2p or M08 cleared

  let visit = null; // { ground, root, sealMats, seals, clues }
  let failedGround = null;
  let navStageApplied = -1;

  let nearClue = null;
  let prompt = null;
  let promptKey = '';
  let clock = 0;
  let bumpAt = -Infinity;
  let hudChip = null;
  let lastHudText = '';
  let modal = null;
  let modalOpen = false;
  let modalKeyHandler = null;
  const playerScratch = new Vector3();

  const world = () => api?.world;

  function effectiveStage() {
    return (cleared || forceOpen) ? 3 : stage;
  }

  function load() {
    stage = 0;
    ch1Kills = 0;
    ch2Kills = 0;
    killedIds.clear();
    foundClues.clear();
    shrineClaimed = false;
    try {
      const raw = storage?.()?.getItem?.(key);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        stage = clampStage(parsed.stage ?? 0);
        ch1Kills = Math.max(0, Math.min(2, Number(parsed.ch1Kills) || 0));
        ch2Kills = Math.max(0, Math.min(2, Number(parsed.ch2Kills) || 0));
        if (Array.isArray(parsed.clues)) {
          for (const id of parsed.clues) if (CLUE_ART_URLS[id]) foundClues.add(id);
        }
        shrineClaimed = parsed.shrineClaimed === true;
      }
    } catch { /* fresh dungeon state */ }
  }

  function persist() {
    try {
      storage?.()?.setItem?.(key, JSON.stringify({
        v: 1,
        stage,
        ch1Kills,
        ch2Kills,
        clues: [...foundClues],
        shrineClaimed,
      }));
    } catch { /* storage optional */ }
  }

  function advanceStage(next, reasonKey) {
    const target = clampStage(next);
    if (target <= stage) return false;
    stage = target;
    persist();
    if (reasonKey) {
      hud?.flash?.(t(reasonKey));
      hud?.guide?.(t(reasonKey), { seconds: 4.5 });
    }
    api?.playSound?.('land', { volume: 0.85, rate: 0.48 });
    return true;
  }

  function noteDefeat(event) {
    if (!event) return false;
    const mapId = event.map ?? world()?.mapId;
    if (mapId !== 'witch-cave') return false;
    const eid = event.id ? String(event.id) : null;
    if (eid && killedIds.has(eid)) return false;
    if (eid) killedIds.add(eid);

    const kind = String(event.kind ?? '');
    let changed = false;
    if (stage === 0 && (CHAMBER1_KINDS.has(kind) || /^drowned-road|^black-bear/.test(eid ?? ''))) {
      ch1Kills = Math.min(2, ch1Kills + 1);
      changed = true;
      if (ch1Kills >= 2) {
        advanceStage(1, 'caveDungeon.seal1Broken');
      } else {
        hud?.guide?.(t('caveDungeon.chamber1Progress', { n: ch1Kills, total: 2 }), { seconds: 3.4 });
      }
      persist();
    } else if (stage === 1 && (CHAMBER2_KINDS.has(kind) || /^ghoul-patrol|^bridge-sentry|^black-wolf/.test(eid ?? ''))) {
      ch2Kills = Math.min(2, ch2Kills + 1);
      changed = true;
      if (ch2Kills >= 2) {
        advanceStage(2, 'caveDungeon.seal2Broken');
      } else {
        hud?.guide?.(t('caveDungeon.chamber2Progress', { n: ch2Kills, total: 2 }), { seconds: 3.4 });
      }
      persist();
    }
    return changed;
  }

  // ----- 3D Visuals (lightweight shared shaders, zero textures) -----
  function buildVisuals() {
    const w = world(), scene = w?.scene;
    if (!scene || typeof scene.getUniqueId !== 'function' || !w.terrain) return null;
    const root = new TransformNode('v03-cave-dungeon', scene);
    const heightAt = (x, z) => w.terrain.heightAt(x, z);

    // 3 per-stage barrier materials: moonlit sapphire -> silver-amethyst -> crimson-violet sanctuary
    const stageColors = {
      1: new Color3(0.46, 0.72, 0.98),
      2: new Color3(0.68, 0.44, 0.98),
      3: new Color3(0.92, 0.36, 0.74),
    };
    const sealMats = new Map();
    for (const sNum of [1, 2, 3]) {
      const mat = new ShaderMaterial(`v03-dungeon-seal-mat-${sNum}`, scene,
        { vertexSource: SEAL_VS, fragmentSource: SEAL_FS },
        {
          attributes: ['position', 'uv'],
          uniforms: ['world', 'viewProjection', 'uTime', 'uAlpha', 'uColor', 'uPlayerPos'],
          needAlphaBlending: true,
        });
      mat.backFaceCulling = false;
      mat.disableDepthWrite = true;
      mat.alphaMode = Constants.ALPHA_ADD;
      mat.setColor3('uColor', stageColors[sNum]);
      mat.setFloat('uAlpha', effectiveStage() >= sNum ? 0 : 1);
      mat.setVector3('uPlayerPos', playerScratch);
      sealMats.set(sNum, mat);
    }

    const seals = CAVE_DUNGEON_SEALS.map(spec => {
      const y = heightAt(spec.x, spec.z);
      const plane = MeshBuilder.CreatePlane(spec.id + '-mesh', { width: spec.halfWidth * 2, height: spec.height }, scene);
      plane.parent = root;
      plane.position.set(spec.x, y + spec.height * 0.48, spec.z);
      plane.rotation.y = spec.yaw;
      plane.material = sealMats.get(spec.stage);
      plane.isPickable = false;
      plane.applyFog = false;
      plane.metadata = { caveNoShadow: true, dungeonSeal: spec.stage };
      const open = effectiveStage() >= spec.stage;
      plane.setEnabled(!open);
      return { spec, mesh: plane, alpha: open ? 0 : 1 };
    });

    const clues = CAVE_DUNGEON_CLUES.map(spec => {
      const holder = new TransformNode(`v03-dungeon-clue-${spec.id}`, scene);
      const platTop = w.cavePlatforms?.topAt?.(spec.x, spec.z) ?? -Infinity;
      const y = Math.max(heightAt(spec.x, spec.z), platTop);
      holder.parent = root;
      holder.position.set(spec.x, y, spec.z);

      const mat = new ShaderMaterial(`v03-dungeon-relic-mat-${spec.id}`, scene,
        { vertexSource: RELIC_VS, fragmentSource: RELIC_FS },
        {
          attributes: ['position', 'uv'],
          uniforms: ['world', 'viewProjection', 'uTime', 'uDim', 'uColor'],
          needAlphaBlending: true,
        });
      mat.backFaceCulling = false;
      mat.disableDepthWrite = true;
      mat.alphaMode = Constants.ALPHA_ADD;
      mat.setColor3('uColor', new Color3(spec.color[0], spec.color[1], spec.color[2]));
      mat.setFloat('uDim', foundClues.has(spec.id) ? 1 : 0);

      // Grounded 2-tier ancient stone relic altar pedestal (0 textures, replaces floating beam-in-midair)
      const pedMat = new ShaderMaterial(`v03-dungeon-pedestal-mat-${spec.id}`, scene,
        { vertexSource: PEDESTAL_VS, fragmentSource: PEDESTAL_FS },
        {
          attributes: ['position', 'normal'],
          uniforms: ['world', 'viewProjection', 'uGlowColor'],
          needAlphaBlending: false,
        });
      pedMat.setColor3('uGlowColor', new Color3(spec.color[0], spec.color[1], spec.color[2]));
      const baseStep = MeshBuilder.CreateCylinder(`v03-clue-step-${spec.id}`, { height: 0.26, diameterTop: 1.55, diameterBottom: 1.82, tessellation: 8 }, scene);
      baseStep.parent = holder; baseStep.position.y = 0.10; baseStep.material = pedMat; baseStep.isPickable = false; baseStep.metadata = { caveNoShadow: true };
      const plinth = MeshBuilder.CreateCylinder(`v03-clue-plinth-${spec.id}`, { height: 0.74, diameterTop: 0.88, diameterBottom: 1.08, tessellation: 8 }, scene);
      plinth.parent = holder; plinth.position.y = 0.56; plinth.material = pedMat; plinth.isPickable = false; plinth.metadata = { caveNoShadow: true };

      // Crossed vertical beacon planes rising from the altar top (only 4 triangles total per clue!)
      const b1 = MeshBuilder.CreatePlane(`v03-clue-beam-a-${spec.id}`, { width: 0.92, height: 2.35 }, scene);
      b1.parent = holder; b1.position.y = 2.02; b1.material = mat; b1.isPickable = false; b1.applyFog = false; b1.metadata = { caveNoShadow: true };
      const b2 = MeshBuilder.CreatePlane(`v03-clue-beam-b-${spec.id}`, { width: 0.92, height: 2.35 }, scene);
      b2.parent = holder; b2.position.y = 2.02; b2.rotation.y = Math.PI * 0.5; b2.material = mat; b2.isPickable = false; b2.applyFog = false; b2.metadata = { caveNoShadow: true };

      // Floating glowing relic crystal + halo ring hovering over the altar pedestal
      const gem = MeshBuilder.CreatePolyhedron(`v03-clue-gem-${spec.id}`, { type: 1, size: 0.22 }, scene);
      gem.parent = holder; gem.position.y = 1.32; gem.material = mat; gem.isPickable = false; gem.applyFog = false; gem.metadata = { caveNoShadow: true };

      return { spec, holder, mat, pedMat, meshes: [baseStep, plinth, b1, b2, gem], gem, altarY: y };
    });

    return { ground: w.ground, root, sealMats, seals, clues };
  }

  // ----- Navigation Collision (shared layer composer; zero per-frame rebuild ping-pong with cave-gate.js!) -----
  function syncCollision() {
    const w = world();
    if (!w?.navigation) return;
    const eff = effectiveStage();
    const activeBoxes = CAVE_DUNGEON_SEALS
      .filter(s => s.stage > eff)
      .map(s => ({
        id: s.id,
        shape: 'box',
        x: s.x,
        z: s.z,
        yaw: s.yaw,
        halfWidth: s.halfWidth,
        halfDepth: s.halfDepth,
        radius: Math.hypot(s.halfWidth, s.halfDepth),
        height: s.height,
        source: 'v03-cave-dungeon',
      }));
    try {
      syncCaveNavLayer(w, 'v03-cave-dungeon', {
        key: `stage:${eff}`,
        obstacles: activeBoxes,
        removedIds: CAVE_DUNGEON_SEAL_IDS,
      });
      navStageApplied = eff;
    } catch (error) {
      console.warn('[MoonForest 0.3] cave dungeon seal collision skipped', error);
      navStageApplied = eff;
    }
  }

  // ----- Compact Dungeon Objective HUD Chip -----
  function ensureHudChip() {
    if (hudChip || !doc?.createElement) return hudChip;
    const host = doc.querySelector?.('#app') ?? doc.body;
    if (!host) return null;
    hudChip = doc.createElement('div');
    hudChip.className = 'v03-dungeon-hud';
    hudChip.hidden = true;
    hudChip.setAttribute('aria-live', 'polite');
    host.append(hudChip);
    return hudChip;
  }

  function updateHudChip(visible) {
    const el = visible ? ensureHudChip() : hudChip;
    if (!el) return;
    if (!visible || world()?.elenaDomainActive) {
      el.hidden = true;
      lastHudText = '';
      return;
    }
    const eff = effectiveStage();
    const clueCount = foundClues.size;
    let line;
    if (eff === 0) line = t('caveDungeon.hudStage0', { n: ch1Kills, total: 2, clues: clueCount });
    else if (eff === 1) line = t('caveDungeon.hudStage1', { n: ch2Kills, total: 2, clues: clueCount });
    else if (eff === 2) line = t('caveDungeon.hudStage2', { clues: clueCount });
    else line = t('caveDungeon.hudStage3', { clues: clueCount });
    el.hidden = false;
    el.dataset.stage = String(eff);
    if (line !== lastHudText) {
      lastHudText = line;
      el.textContent = line;
    }
  }

  // ----- NanoBanana WebP Relic Discovery Modal -----
  function closeModal() {
    if (!modalOpen) return;
    modalOpen = false;
    if (modal) modal.hidden = true;
    if (modalKeyHandler && doc?.removeEventListener) {
      doc.removeEventListener('keydown', modalKeyHandler, true);
      modalKeyHandler = null;
    }
    onModalChange(false);
  }

  function showClueModal(clue) {
    if (!doc?.createElement) return;
    if (!modal) {
      const host = doc.querySelector?.('#app') ?? doc.body;
      if (!host) return;
      modal = doc.createElement('div');
      modal.className = 'v03-relic-modal';
      modal.hidden = true;
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.innerHTML = `
        <div class="v03-relic-card">
          <div class="v03-relic-art-wrap"><img class="v03-relic-art" alt="" decoding="async" /></div>
          <div class="v03-relic-body">
            <div class="v03-relic-eyebrow"></div>
            <h3 class="v03-relic-title"></h3>
            <p class="v03-relic-desc"></p>
            <p class="v03-relic-thought"></p>
            <div class="v03-relic-foot">
              <span class="v03-relic-count"></span>
              <button type="button" class="v03-relic-close"></button>
            </div>
          </div>
        </div>`;
      modal.addEventListener('click', ev => {
        if (ev.target === modal || ev.target?.closest?.('.v03-relic-close')) closeModal();
      });
      host.append(modal);
    }
    const img = modal.querySelector('.v03-relic-art');
    if (img) { img.src = clue.art; img.alt = t(clue.titleKey); }
    const q = sel => modal.querySelector(sel);
    if (q('.v03-relic-eyebrow')) q('.v03-relic-eyebrow').textContent = t(clue.whereKey);
    if (q('.v03-relic-title')) q('.v03-relic-title').textContent = t(clue.titleKey);
    if (q('.v03-relic-desc')) q('.v03-relic-desc').textContent = t(clue.descKey);
    if (q('.v03-relic-thought')) q('.v03-relic-thought').textContent = t(clue.thoughtKey);
    if (q('.v03-relic-count')) q('.v03-relic-count').textContent = t('caveDungeon.clueCounter', { n: foundClues.size, total: CAVE_DUNGEON_CLUES.length });
    if (q('.v03-relic-close')) q('.v03-relic-close').textContent = t('caveDungeon.close');
    modal.hidden = false;
    modalOpen = true;
    onModalChange(true);
    if (doc?.addEventListener && !modalKeyHandler) {
      modalKeyHandler = ev => {
        if (ev.key === 'Escape' || ev.key === 'e' || ev.key === 'E' || ev.key === ' ' || ev.key === 'Enter') {
          ev.preventDefault();
          ev.stopPropagation();
          closeModal();
        }
      };
      doc.addEventListener('keydown', modalKeyHandler, true);
    }
  }

  function inspectNear() {
    if (modalOpen) { closeModal(); return true; }
    if (!nearClue) return false;
    if (nearClue.id === CAVE_OCULUS_SHRINE.id) {
      const w = world();
      if (!shrineClaimed) {
        shrineClaimed = true;
        if (w?.cavePlatforms) w.cavePlatforms.shrineClaimed = true;
        persist();
        try { api?.rest?.(); } catch { /* optional */ }
        try { api?.creditGold?.('v03-cave-oculus-shrine', CAVE_OCULUS_SHRINE.goldReward); } catch { /* optional */ }
        api?.playSound?.('gold_pickup', { volume: 0.85 });
        hud?.flash?.(t('caveDungeon.shrineBlessed', { gold: CAVE_OCULUS_SHRINE.goldReward }));
        hud?.guide?.(t('caveDungeon.shrineBlessed', { gold: CAVE_OCULUS_SHRINE.goldReward }), { seconds: 4.0 });
      } else {
        try { api?.rest?.(); } catch { /* optional */ }
        api?.playSound?.('item', { volume: 0.6, rate: 1.05 });
        hud?.flash?.(t('caveDungeon.shrineSpent'));
      }
      promptKey = '';
      return true;
    }
    const clue = nearClue;
    const newlyFound = !foundClues.has(clue.id);
    foundClues.add(clue.id);
    persist();
    api?.playSound?.('item', { volume: 0.75 });
    // Discovering Clue #3 (Alchemy Journal) in Chamber 3 resonates and opens the Final Sanctuary Seal!
    if (clue.id === 'alchemy-journal' && stage < 3) {
      advanceStage(3, 'caveDungeon.seal3Broken');
    } else if (newlyFound) {
      hud?.flash?.(t('caveDungeon.clueFoundFlash', { title: t(clue.titleKey), n: foundClues.size, total: CAVE_DUNGEON_CLUES.length }));
    }
    showClueModal(clue);
    return true;
  }

  // Enriches Elena's opening dialogue when the player has uncovered Saint Elena's relics in the dungeon
  function enhanceElenaStartLines(lines) {
    if (!Array.isArray(lines) || !lines.length || foundClues.size === 0) return lines;
    const extra = [];
    if (foundClues.has('prayer-book') || foundClues.has('chalice')) {
      extra.push({ who: '나', text: t('caveDungeon.elenaClueLine1') });
    }
    if (foundClues.has('alchemy-journal')) {
      extra.push({ who: '나', text: t('caveDungeon.elenaClueLine2') });
      extra.push({ who: '엘레나', text: t('caveDungeon.elenaClueReply') });
    }
    if (!extra.length) return lines;
    // Insert right after the hero's first reply (index 2) so the confrontation flows seamlessly
    const insertAt = Math.min(3, lines.length);
    return [...lines.slice(0, insertAt), ...extra, ...lines.slice(insertAt)];
  }

  function setPromptFor(clue) {
    const isShrine = clue?.id === CAVE_OCULUS_SHRINE.id;
    const name = isShrine ? t('caveDungeon.shrineName') : (clue ? t(clue.titleKey) : '');
    const action = isShrine ? t('caveDungeon.shrineAction') : t('caveDungeon.inspect');
    const k = clue ? `${clue.id}:${name}:${shrineClaimed ? 1 : 0}` : '';
    if (k === promptKey) return;
    promptKey = k;
    nearClue = clue;
    prompt = clue
      ? {
          key: touch ? null : 'E',
          name,
          action,
          mark: isShrine ? (shrineClaimed ? null : 'clue') : (foundClues.has(clue.id) ? null : 'clue'),
          label: action,
          act: 'inspect',
        }
      : null;
  }

  function release() {
    closeModal();
    updateHudChip(false);
    setPromptFor(null);
    if (visit) {
      for (const c of visit.clues) {
        try { c.mat?.dispose(); } catch { /* ignore */ }
        try { c.pedMat?.dispose(); } catch { /* ignore */ }
      }
      for (const mat of visit.sealMats.values()) {
        try { mat?.dispose(); } catch { /* ignore */ }
      }
      try { visit.root?.dispose(false, false); } catch { /* ignore */ }
      visit = null;
    }
    releaseCaveNavLayer(world(), 'v03-cave-dungeon');
    navStageApplied = -1;
    clock = 0;
    bumpAt = -Infinity;
  }

  return {
    bind(recordKey, fresh = false) {
      key = recordKey ? recordKey + ':cave-dungeon' : 'v03-cave-dungeon-v1';
      if (fresh) {
        stage = 0;
        ch1Kills = 0;
        ch2Kills = 0;
        killedIds.clear();
        foundClues.clear();
        shrineClaimed = false;
        try { storage?.()?.removeItem?.(key); } catch { /* optional */ }
      } else {
        load();
      }
      navStageApplied = -1;
    },
    get near() { return nearClue !== null; },
    get prompt() { return prompt; },
    get modalOpen() { return modalOpen; },
    get stage() { return effectiveStage(); },
    get foundCount() { return foundClues.size; },
    hasClue(id) { return foundClues.has(id); },
    noteDefeat,
    inspectNear,
    closeModal,
    enhanceElenaStartLines,
    update(dt, { mapId, player = null, cleared: done = false, preview2p = false, free = true } = {}) {
      cleared = done === true;
      forceOpen = preview2p === true;
      const w = world();
      if (mapId !== 'witch-cave' || !w?.scene) {
        if (visit || hudChip?.hidden === false) release();
        return;
      }
      if (visit && visit.ground !== w.ground) release();
      if (!visit) {
        if (failedGround === w.ground) return;
        try { visit = buildVisuals(); }
        catch (error) { visit = null; failedGround = w.ground; console.warn('[MoonForest 0.3] cave dungeon skipped', error); }
        if (!visit) return;
      }

      const step = Math.min(0.05, Math.max(0, dt || 0));
      clock += step;
      syncCollision();
      updateHudChip(true);

      const eff = effectiveStage();
      if (w.cavePlatforms) {
        w.cavePlatforms.setStage?.(eff);
        w.cavePlatforms.shrineClaimed = shrineClaimed;
      }
      if (player) playerScratch.set(player.x ?? 0, player.y ?? 0, player.z ?? 0);

      // Animate seals (smooth dissolve when unlocked; ripple response when player approaches)
      for (const s of visit.seals) {
        const want = eff >= s.spec.stage ? 0 : 1;
        if (s.alpha !== want) {
          s.alpha = want === 0 ? Math.max(0, s.alpha - step * 1.1) : Math.min(1, s.alpha + step * 2.0);
        }
        const enabled = s.alpha > 0.01 && !w.elenaDomainActive;
        if (s.mesh.isEnabled() !== enabled) s.mesh.setEnabled(enabled);
      }
      for (const [sNum, mat] of visit.sealMats) {
        const first = visit.seals.find(s => s.spec.stage === sNum);
        mat.setFloat('uTime', clock);
        mat.setFloat('uAlpha', first ? first.alpha : 0);
        mat.setVector3('uPlayerPos', playerScratch);
      }

      // Animate clue beacons & detect nearest inspectable clue (plus Oculus Isle blessing shrine)
      let closest = null, closestDist = Infinity;
      for (const c of visit.clues) {
        c.mat.setFloat('uTime', clock);
        c.mat.setFloat('uDim', foundClues.has(c.spec.id) ? 1 : 0);
        c.gem.rotation.y = clock * 1.45 + c.spec.index;
        c.gem.position.y = 1.32 + Math.sin(clock * 2.4 + c.spec.index) * 0.12;
        if (player && free && !modalOpen && !w.elenaDomainActive) {
          const d = Math.hypot(player.x - c.spec.x, player.z - c.spec.z);
          const dy = Math.abs((player.y ?? c.altarY) - c.altarY);
          if (d <= c.spec.reach && dy <= 1.7 && d < closestDist) {
            closestDist = d;
            closest = c.spec;
          }
        }
      }
      if (!closest && player && free && !modalOpen && !w.elenaDomainActive && w.cavePlatforms?.active) {
        const ds = Math.hypot(player.x - CAVE_OCULUS_SHRINE.x, player.z - CAVE_OCULUS_SHRINE.z);
        const dys = Math.abs((player.y ?? CAVE_OCULUS_SHRINE.topY) - CAVE_OCULUS_SHRINE.topY);
        if (ds <= CAVE_OCULUS_SHRINE.reach && dys <= 1.7) {
          closest = CAVE_OCULUS_SHRINE;
        }
      }
      setPromptFor(closest);

      // Guide hint if player bumps into an active magical barrier
      if (player && eff < 3 && clock - bumpAt >= 7.5 && !modalOpen) {
        for (const s of CAVE_DUNGEON_SEALS) {
          if (s.stage <= eff) continue;
          const d = Math.hypot(player.x - s.x, player.z - s.z);
          if (d < Math.max(2.6, s.halfWidth * 0.55)) {
            bumpAt = clock;
            const hintKey = s.stage === 1 ? 'caveDungeon.seal1Locked'
              : s.stage === 2 ? 'caveDungeon.seal2Locked'
              : 'caveDungeon.seal3Locked';
            hud?.guide?.(t(hintKey), { seconds: 3.8 });
            break;
          }
        }
      }
    },
    release,
    dispose() {
      release();
      hudChip?.remove?.();
      hudChip = null;
      modal?.remove?.();
      modal = null;
    },
    inspect() {
      return {
        stage: effectiveStage(),
        savedStage: stage,
        ch1Kills,
        ch2Kills,
        clues: [...foundClues],
        modalOpen,
        nearClue: nearClue?.id ?? null,
        activeSeals: CAVE_DUNGEON_SEALS.filter(s => s.stage > effectiveStage()).length,
      };
    },
  };
}
