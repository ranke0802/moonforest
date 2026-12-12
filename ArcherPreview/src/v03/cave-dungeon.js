// MoonForest 0.3 — Witch Cave 4-Chamber Sealed Dungeon & Saint Elena Clues
// 0.3-only module: zero impact on 0.2 witch-cave layout, navigation, or existing CHAPTER_CAMPS tests.
//
// Dungeon Progression (topology verified via A* on real witch-cave navigation):
//   Chamber 1 — Flooded Pilgrim Hall (entry -> north hall -> refuge):
//     Defeat 2 corrupted guardians (zombie / corrupted-wolf) -> shatters Seal 1 (east passage)
//     Clue #1 in refuge: "Faded Saint's Prayer Book" (NanoBanana WebP)
//   Chamber 2 — Moonlit Flooded Plaza (east plaza & central bridge):
//     Defeat 2 corrupted guardians (corrupted-bear / ghoul-warrior) -> shatters Seal 2 (alchemy wing)
//     Clue #2 on flooded plaza altar: "Cracked Chalice of Healing" (NanoBanana WebP)
//   Chamber 3 — Forbidden Alchemy Workshop (west lab & south hall):
//     Inspect Clue #3 on workbench: "Blood-Stained Alchemy Journal" (NanoBanana WebP)
//     -> Resonates & shatters Final Sanctuary Seal (Cathedral entrance)
//   Chamber 4 — Cathedral of Sorrow (Elena Boss Arena):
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
import { createAuthoredPlacementNavigation } from '../authored-placement-navigation.js';

const CLUE_ART_URLS = Object.freeze({
  'prayer-book': new URL('./art/clue-prayer-book.webp', import.meta.url).href,
  chalice: new URL('./art/clue-chalice.webp', import.meta.url).href,
  'alchemy-journal': new URL('./art/clue-alchemy-journal.webp', import.meta.url).href,
});

const yawAcross = (dx, dz) => Math.atan2(dx, dz);

// Every barrier lies across a narrow witch-cave corridor; A*-verified to isolate Chambers 1 -> 2 -> 3 -> 4 cleanly.
export const CAVE_DUNGEON_SEALS = Object.freeze([
  // Stage 1 seal: opens once Chamber 1 guardians (2 kills) fall
  Object.freeze({ id: 'v03-dungeon-seal-1-east', stage: 1, x: 13.0, z: 25.6, yaw: yawAcross(17, -4), halfWidth: 5.6, halfDepth: 0.7, height: 4.8 }),
  // Stage 2 seals: open once Chamber 2 guardians (2 kills) fall
  Object.freeze({ id: 'v03-dungeon-seal-2-west', stage: 2, x: -35.0, z: 3.0, yaw: yawAcross(0, -16), halfWidth: 4.6, halfDepth: 0.7, height: 4.8 }),
  Object.freeze({ id: 'v03-dungeon-seal-2-bridge', stage: 2, x: -26.0, z: -7.0, yaw: yawAcross(15, -4), halfWidth: 4.8, halfDepth: 0.7, height: 4.8 }),
  Object.freeze({ id: 'v03-dungeon-seal-2-east', stage: 2, x: 41.5, z: -5.5, yaw: yawAcross(7, -15), halfWidth: 5.0, halfDepth: 0.7, height: 4.8 }),
  // Stage 3 seals (Sanctuary gate): open once Clue #3 (Alchemy Journal) is inspected in the workshop
  Object.freeze({ id: 'v03-dungeon-seal-3-west', stage: 3, x: 14.5, z: -27.5, yaw: yawAcross(17, 5), halfWidth: 5.8, halfDepth: 0.7, height: 5.2 }),
  Object.freeze({ id: 'v03-dungeon-seal-3-east', stage: 3, x: 37.5, z: -20.0, yaw: yawAcross(-10, -4), halfWidth: 5.5, halfDepth: 0.7, height: 5.2 }),
]);

export const CAVE_DUNGEON_SEAL_IDS = Object.freeze(CAVE_DUNGEON_SEALS.map(s => s.id));

export const CAVE_DUNGEON_CLUES = Object.freeze([
  Object.freeze({
    id: 'prayer-book',
    index: 1,
    stage: 0,
    x: -27.2,
    z: 19.2,
    reach: 2.7,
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
    reach: 2.7,
    color: Object.freeze([0.76, 0.62, 1.0]),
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
    color: Object.freeze([0.95, 0.44, 0.86]),
    art: CLUE_ART_URLS['alchemy-journal'],
    titleKey: 'caveDungeon.clue3Title',
    whereKey: 'caveDungeon.clue3Where',
    descKey: 'caveDungeon.clue3Desc',
    thoughtKey: 'caveDungeon.clue3Thought',
  }),
]);

export const CHAMBER1_KINDS = new Set(['zombie', 'corrupted-wolf']);
export const CHAMBER2_KINDS = new Set(['corrupted-bear', 'ghoul-warrior']);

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

const SEAL_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
varying vec3 vWorldPos;
uniform float uTime;
uniform float uAlpha;
uniform vec3 uColor;
uniform vec3 uPlayerPos;

float hexGrid(vec2 p) {
  vec2 r = vec2(1.0, 1.73205);
  vec2 h = r * 0.5;
  vec2 a = mod(p, r) - h;
  vec2 b = mod(p - h, r) - h;
  vec2 g = dot(a, a) < dot(b, b) ? a : b;
  vec2 ag = abs(g);
  float d = max(dot(ag, normalize(r)), ag.x);
  return smoothstep(0.055, 0.01, 0.5 - d);
}

void main() {
  if (uAlpha <= 0.01) discard;
  vec2 q = vUv * vec2(8.0, 4.2);
  float grid = hexGrid(q + vec2(0.0, -uTime * 0.35));
  float scan = 0.5 + 0.5 * sin(vUv.y * 22.0 - uTime * 3.8 + sin(vUv.x * 9.0) * 1.1);
  float edgeV = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
  float edgeH = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
  float pillar = smoothstep(0.11, 0.0, vUv.x) + smoothstep(0.89, 1.0, vUv.x);
  float prox = smoothstep(4.5, 0.6, distance(vWorldPos.xz, uPlayerPos.xz));
  float ripple = prox * (0.5 + 0.5 * sin(distance(vWorldPos.xz, uPlayerPos.xz) * 7.0 - uTime * 8.0));
  float sigilRing = smoothstep(0.06, 0.0, abs(length((vUv - vec2(0.5, 0.48)) * vec2(1.8, 1.0)) - 0.26));
  float base = (0.14 + grid * 0.36 + scan * 0.10 + sigilRing * 0.55 + ripple * 0.42) * edgeV * edgeH + pillar * 0.45 * edgeV;
  vec3 col = mix(uColor, vec3(0.98, 0.86, 1.0), clamp(grid * 0.45 + sigilRing * 0.7 + ripple * 0.5 + pillar * 0.4, 0.0, 1.0));
  float a = clamp(base * uAlpha, 0.0, 0.92);
  if (a < 0.015) discard;
  gl_FragColor = vec4(col * (1.1 + ripple * 0.6), a);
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
  let cleared = false;
  let forceOpen = false; // preview=elena2p or M08 cleared

  let visit = null; // { ground, root, sealMats, seals, clues }
  let failedGround = null;
  let navBase = null;
  let navOurs = null;
  let navStageApplied = -1;
  let navSerial = 0;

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
    if (stage === 0 && (CHAMBER1_KINDS.has(kind) || /^drowned-road|^black-wolf/.test(eid ?? ''))) {
      ch1Kills = Math.min(2, ch1Kills + 1);
      changed = true;
      if (ch1Kills >= 2) {
        advanceStage(1, 'caveDungeon.seal1Broken');
      } else {
        hud?.guide?.(t('caveDungeon.chamber1Progress', { n: ch1Kills, total: 2 }), { seconds: 3.4 });
      }
      persist();
    } else if (stage === 1 && (CHAMBER2_KINDS.has(kind) || /^black-bear|^ghoul-patrol/.test(eid ?? ''))) {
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

    // 3 per-stage barrier materials (allows independent smooth dissolve per unlocked stage)
    const stageColors = {
      1: new Color3(0.56, 0.34, 0.96),
      2: new Color3(0.72, 0.30, 0.94),
      3: new Color3(0.92, 0.28, 0.68),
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
      const y = heightAt(spec.x, spec.z);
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

      // Crossed vertical beacon planes (only 4 triangles total per clue!)
      const b1 = MeshBuilder.CreatePlane(`v03-clue-beam-a-${spec.id}`, { width: 1.05, height: 3.1 }, scene);
      b1.parent = holder; b1.position.y = 1.55; b1.material = mat; b1.isPickable = false; b1.applyFog = false; b1.metadata = { caveNoShadow: true };
      const b2 = MeshBuilder.CreatePlane(`v03-clue-beam-b-${spec.id}`, { width: 1.05, height: 3.1 }, scene);
      b2.parent = holder; b2.position.y = 1.55; b2.rotation.y = Math.PI * 0.5; b2.material = mat; b2.isPickable = false; b2.applyFog = false; b2.metadata = { caveNoShadow: true };

      // Floating glowing diamond crystal marker at waist height
      const gem = MeshBuilder.CreatePolyhedron(`v03-clue-gem-${spec.id}`, { type: 1, size: 0.24 }, scene);
      gem.parent = holder; gem.position.y = 1.05; gem.material = mat; gem.isPickable = false; gem.applyFog = false; gem.metadata = { caveNoShadow: true };

      return { spec, holder, mat, meshes: [b1, b2, gem], gem };
    });

    return { ground: w.ground, root, sealMats, seals, clues };
  }

  // ----- Navigation Collision (safe wrapper, coexists cleanly with cave-gate.js) -----
  function syncCollision() {
    const w = world(), nav = w?.navigation;
    if (!nav) return;
    const ours = navOurs?.deref();
    if (nav !== ours) {
      navBase = new WeakRef(nav);
      navOurs = null;
      navStageApplied = -1;
    }
    const eff = effectiveStage();
    if (navStageApplied === eff) return;
    const base = navBase?.deref();
    if (!base) return;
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
      const next = createAuthoredPlacementNavigation(base, activeBoxes, 'v03-cave-dungeon-' + (++navSerial), { removedIds: CAVE_DUNGEON_SEAL_IDS });
      w.navigation = next;
      navOurs = new WeakRef(next);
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
    const k = clue ? `${clue.id}:${t(clue.titleKey)}` : '';
    if (k === promptKey) return;
    promptKey = k;
    nearClue = clue;
    prompt = clue
      ? {
          key: touch ? null : 'E',
          name: t(clue.titleKey),
          action: t('caveDungeon.inspect'),
          mark: foundClues.has(clue.id) ? null : 'clue',
          label: t('caveDungeon.inspect'),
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
      }
      for (const mat of visit.sealMats.values()) {
        try { mat?.dispose(); } catch { /* ignore */ }
      }
      try { visit.root?.dispose(false, false); } catch { /* ignore */ }
      visit = null;
    }
    const w = world(), ours = navOurs?.deref(), base = navBase?.deref();
    if (w && ours && w.navigation === ours && base) w.navigation = base;
    navOurs = null;
    navBase = null;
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

      // Animate clue beacons & detect nearest inspectable clue
      let closest = null, closestDist = Infinity;
      for (const c of visit.clues) {
        c.mat.setFloat('uTime', clock);
        c.mat.setFloat('uDim', foundClues.has(c.spec.id) ? 1 : 0);
        c.gem.rotation.y = clock * 1.45 + c.spec.index;
        c.gem.position.y = 1.05 + Math.sin(clock * 2.4 + c.spec.index) * 0.14;
        if (player && free && !modalOpen && !w.elenaDomainActive) {
          const d = Math.hypot(player.x - c.spec.x, player.z - c.spec.z);
          if (d <= c.spec.reach && d < closestDist) {
            closestDist = d;
            closest = c.spec;
          }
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
