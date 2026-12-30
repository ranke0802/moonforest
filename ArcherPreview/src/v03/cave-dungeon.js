// MoonForest 0.4 — Witch Cave Free-Exploration Relics & Saint Elena Clues
// 0.3-only module: zero impact on 0.2 witch-cave layout, navigation, or existing tests.
//
// Free-Exploration Design (magic barrier planes & procedural pedestals removed):
//   - Zero glowing corridor barrier planes (existing real-3D west iron bars + winch in cave-gate.js remain)
//   - 3 Saint Elena clue shrines grounded directly on natural cave floors using real witch-cave.json
//     3D KTX2 assets (`cave-14-hidden-pressure-stone` carved stone slab + `cave-13-votive-lantern`),
//     instanced from `world.villagePrepared` with zero procedural shaders and zero `discard` passes:
//       * Clue #1 (North Prayer Hall, 7.0, 29.8): "Faded Saint's Prayer Book"
//       * Clue #2 (East Flooded Plaza, 35.5, 11.2): "Cracked Chalice of Healing"
//       * Clue #3 (Alchemy Workshop, -34.2, -17.2): "Blood-Stained Alchemy Journal"
//   - Oculus Sanctuary Isle Blessing Shrine (-22.5, 10.1): one-time 250G + full HP/stamina restoration
//   - Each clue found is one thing Rika can call out to Saint Elena in the fight (elena-plea.js).
import { TransformNode } from '@babylonjs/core';
import { instantiateStaticMap } from '../static-map-instances.js';
import { initializeVillageMeshopt } from '../village-meshopt.js';
import { initializeVillageKtx2 } from '../village-ktx2.js';
import { applyVillageToon } from '../village-toon.js';
import { createBossPreparation } from '../boss-preparation.js';
import { prepareModelShaders } from '../boss-shader-warmup.js';
import { loadOwnedModel } from './owned-model.js';
import { releaseCaveNavLayer } from './cave-nav-layers.js';
import { CAVE_OCULUS_SHRINE } from './cave-platforms.js';
import { CAVE_NEW } from './cave-new/switch.js';
import { CLUES } from './cave-new/places.js';

const CLUE_ART_URLS = Object.freeze({
  'prayer-book': new URL('./art/clue-prayer-book.webp', import.meta.url).href,
  chalice: new URL('./art/clue-chalice.webp', import.meta.url).href,
  'alchemy-journal': new URL('./art/clue-alchemy-journal.webp', import.meta.url).href,
});

// All glowing magic barrier planes are removed in the natural-cave redesign (kept empty for export compat).
export const CAVE_DUNGEON_SEALS = Object.freeze([]);
export const CAVE_DUNGEON_SEAL_IDS = Object.freeze([]);

// In the new cave each stands where its story is: the chalice by the spring, the journal in the laboratory, the prayer book in her room.
const inThisCave = clue => CAVE_NEW ? Object.freeze({ ...clue, x: CLUES[clue.id].x, z: CLUES[clue.id].z, yaw: CLUES[clue.id].yaw, lanternOffset: CLUES[clue.id].lantern, lift: CLUES[clue.id].lift ?? 0, lanternScale: CLUES[clue.id].small, whereKey: clue.whereKey + 'New' }) : clue;
export const CAVE_DUNGEON_CLUES = Object.freeze([
  Object.freeze({
    id: 'prayer-book',
    index: 1,
    stage: 0,
    x: 7.0,
    z: 29.8,
    yaw: 0.25,
    lanternOffset: Object.freeze([-1.15, 0.35]),
    violet: false,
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
    stage: 0,
    x: 35.5,
    z: 11.2,
    yaw: 0.15,
    lanternOffset: Object.freeze([-1.10, -0.45]),
    violet: false,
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
    stage: 0,
    x: -34.2,
    z: -17.2,
    yaw: 1.40,
    lanternOffset: Object.freeze([0.45, -1.15]),
    violet: true,
    reach: 2.9,
    color: Object.freeze([0.95, 0.48, 0.88]),
    art: CLUE_ART_URLS['alchemy-journal'],
    titleKey: 'caveDungeon.clue3Title',
    whereKey: 'caveDungeon.clue3Where',
    descKey: 'caveDungeon.clue3Desc',
    thoughtKey: 'caveDungeon.clue3Thought',
  }),
].map(inThisCave));

// Exported so cave-sanctuary.js folds these 3 clue votive lanterns into its single 1-draw flame buffer.
export const CAVE_CLUE_LANTERNS = Object.freeze(
  CAVE_DUNGEON_CLUES.map(c => Object.freeze({
    id: `v03-clue-lantern-${c.id}`,
    x: c.x + c.lanternOffset[0],
    z: c.z + c.lanternOffset[1],
    yaw: c.yaw,
    scale: c.lanternScale ?? 0.90,
    lift: c.lift ?? 0,
    violet: c.violet,
  })),
);

export const CHAMBER1_KINDS = new Set(['zombie', 'corrupted-bear']);
export const CHAMBER2_KINDS = new Set(['ghoul-warrior', 'zombie', 'corrupted-wolf']);

const FALLBACK_DELAY_SECONDS = 1.25;

// Her two thoughts about the relics (user 2026-12-26: nobody knew why to look for them). near: metres from the first one that can be
// seen; sure: metres from which walls are not asked; after: seconds in the cave before it, every: seconds between two looks.
export const RELIC_THOUGHT = Object.freeze({ near: 13, sure: 5, rise: 3.5, after: 2.5, every: 0.25 });

async function resolveCaveManifestAsset(baseUrl, assetKey) {
  const res = await fetch(new URL('witch-cave.json', baseUrl));
  if (!res.ok) return null;
  const manifest = await res.json();
  const entry = manifest?.assets?.[assetKey];
  if (!entry) return null;
  const picked = entry.mobileNear ?? entry.lods?.[0];
  if (!picked?.model) return null;
  const rawH = entry.bounds?.[1] ?? entry.height ?? 1;
  const normScale = rawH > 0.01 ? (entry.height ?? rawH) / rawH : 1;
  const frontYaw = entry.frontYawOffset ?? 0;
  const resources = Array.isArray(picked.resources) && picked.resources.length ? picked.resources : [picked.model];
  const isRock = entry.category === 'rock';
  return { url: new URL(picked.model.replace(/^\.\//, ''), baseUrl), normScale, frontYaw, resources, isRock };
}

function unifyFallbackMaterials(world, meshes, { caveRockTone = false } = {}) {
  if (world.lighting) applyVillageToon(meshes, world.lighting);
  for (const m of meshes) {
    const mat = m.material;
    if (!mat) continue;
    if (caveRockTone) mat.metadata = { ...mat.metadata, caveRockTone: true };
    world.caveAtmosphere?.attachMaterial?.(mat);
    world.caveFog?.attach?.(mat);
    if (!mat.isFrozen) mat.freeze();
  }
}

export function createCaveDungeon({
  api,
  hud,
  t,
  storage,
  touch = false,
  doc = globalThis.document,
  onModalChange = () => {},
  // Rika to herself about the relics (data/chapter1.js 'cave-relic', 'cave-relic-read'): true once it is being said.
  think = () => false,
} = {}) {
  let key = 'v03-cave-dungeon-v1';
  let ch1Kills = 0;
  let ch2Kills = 0;
  const killedIds = new Set();
  const foundClues = new Set();
  let shrineClaimed = false;
  // What she has thought already (kept with the record), and whether the thought after the first relic is due.
  const thought = new Set();
  let readDue = false, lookIn = 0;

  // visit: { ground, root, items, instantiated, ownedNodes, ownedMeshes, ownedAssets, fallbackSources, elapsed, fallbackTriggered, serial }
  let visit = null;
  let visitSerial = 0;
  let failedGround = null;

  let nearClue = null;
  let prompt = null;
  let promptKey = '';
  let hudChip = null;
  let lastHudText = '';
  let modal = null;
  let modalOpen = false;
  let modalKeyHandler = null;

  const world = () => api?.world;

  // Free exploration: all chambers are open from entry (stage = 3).
  function effectiveStage() {
    return 3;
  }

  function resolveAssetsBase() {
    if (!globalThis.location?.href) return null;
    const base = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : './';
    return new URL(`${base}assets/`, globalThis.location.href);
  }

  function load() {
    ch1Kills = 0;
    ch2Kills = 0;
    killedIds.clear();
    foundClues.clear();
    thought.clear();
    readDue = false;
    shrineClaimed = false;
    try {
      const raw = storage?.()?.getItem?.(key);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        ch1Kills = Math.max(0, Math.min(2, Number(parsed.ch1Kills) || 0));
        ch2Kills = Math.max(0, Math.min(2, Number(parsed.ch2Kills) || 0));
        if (Array.isArray(parsed.clues)) {
          for (const id of parsed.clues) if (CLUE_ART_URLS[id]) foundClues.add(id);
        }
        shrineClaimed = parsed.shrineClaimed === true;
        if (Array.isArray(parsed.thought)) for (const id of parsed.thought) if (id === 'near' || id === 'read') thought.add(id);
      }
    } catch { /* fresh dungeon state */ }
  }

  function persist() {
    try {
      storage?.()?.setItem?.(key, JSON.stringify({
        v: 2,
        stage: 3,
        ch1Kills,
        ch2Kills,
        clues: [...foundClues],
        shrineClaimed,
        thought: [...thought],
      }));
    } catch { /* storage optional */ }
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
    if (CHAMBER1_KINDS.has(kind) || /^drowned-road|^black-bear/.test(eid ?? '')) {
      ch1Kills = Math.min(2, ch1Kills + 1);
      changed = true;
    } else if (CHAMBER2_KINDS.has(kind) || /^ghoul-patrol|^bridge-sentry|^black-wolf/.test(eid ?? '')) {
      ch2Kills = Math.min(2, ch2Kills + 1);
      changed = true;
    }
    if (changed) persist();
    return changed;
  }

  // ----- 3D Visuals: 100% real witch-cave.json KTX2 stone slabs & votive lanterns (0 procedural shaders) -----
  function buildVisuals() {
    const w = world(), scene = w?.scene;
    if (!scene || typeof scene.getUniqueId !== 'function' || !w.terrain) return null;
    const root = new TransformNode('v03-cave-dungeon', scene);
    const heightAt = (x, z) => w.terrain.heightAt(x, z);
    const items = [];
    const clues = [];

    for (const spec of CAVE_DUNGEON_CLUES) {
      const platTop = w.cavePlatforms?.topAt?.(spec.x, spec.z) ?? -Infinity;
      const altarY = Math.max(heightAt(spec.x, spec.z), platTop);
      clues.push({ spec, altarY });

      // Grounded ancient carved stone slab (cave-14-hidden-pressure-stone)
      if (!CAVE_NEW) items.push({ // (in the new cave one of the three lies on a table, two on broken plates of its own stone: cave-new/places.js CLUES, litter.js plates)
        key: `v03-clue-slab-${spec.id}`,
        asset: 'cave-14-hidden-pressure-stone',
        x: spec.x,
        y: altarY - 0.05,
        z: spec.z,
        yaw: spec.yaw,
        scale: 1.0,
      });

      // Real Saint's votive lantern beside the stone slab (cave-13-votive-lantern)
      const lx = spec.x + spec.lanternOffset[0];
      const lz = spec.z + spec.lanternOffset[1];
      const ly = Math.max(heightAt(lx, lz), w.cavePlatforms?.topAt?.(lx, lz) ?? -Infinity);
      items.push({
        key: `v03-clue-lantern-${spec.id}`,
        asset: 'cave-13-votive-lantern',
        x: lx,
        y: ly - 0.03 + (spec.lift ?? 0),
        z: lz,
        yaw: spec.yaw,
        scale: spec.lanternScale ?? 0.90,
      });
    }

    const v = {
      ground: w.ground,
      root,
      clues,
      items,
      instantiated: new Set(),
      ownedNodes: [],
      ownedMeshes: [],
      ownedAssets: [],
      fallbackSources: new Map(),
      elapsed: 0,
      fallbackTriggered: false,
      serial: ++visitSerial,
    };
    tryInstantiateReady(v);
    return v;
  }

  function spawnFromPrepared(v, item, preparedAsset) {
    const scene = world()?.scene;
    if (!scene || scene.isDisposed || !v.root || v.root.isDisposed?.()) return;
    const cfg = preparedAsset.config;
    const rawH = cfg?.bounds?.[1] ?? cfg?.height ?? 1;
    const norm = rawH > 0.01 ? (cfg?.height ?? rawH) / rawH : 1;
    const frontYaw = cfg?.frontYawOffset ?? 0;

    const holder = new TransformNode(item.key, scene);
    holder.parent = v.root;
    holder.position.set(item.x, item.y, item.z);
    holder.rotation.y = item.yaw;
    holder.scaling.setAll(norm * item.scale);

    const facing = new TransformNode(`${item.key}-front`, scene);
    facing.parent = holder;
    facing.rotation.y = frontYaw;

    const made = instantiateStaticMap(preparedAsset.source, part => `${item.key}-${part}`);
    for (const node of made.rootNodes) node.parent = facing;
    for (const mesh of holder.getChildMeshes()) {
      mesh.isPickable = false;
      mesh.receiveShadows = false;
      mesh.cullingStrategy = 1;
      mesh.metadata = { ...mesh.metadata, caveNoShadow: true, v03CaveClue: true };
      mesh.computeWorldMatrix(true);
      mesh.freezeWorldMatrix();
      v.ownedMeshes.push(mesh);
    }
    facing.computeWorldMatrix(true);
    facing.freezeWorldMatrix();
    holder.computeWorldMatrix(true);
    holder.freezeWorldMatrix();
    v.ownedNodes.push(holder, facing);
    v.instantiated.add(item.key);
  }

  function spawnFromFallback(v, item, fb) {
    const scene = world()?.scene;
    if (!scene || scene.isDisposed || !v.root || v.root.isDisposed?.()) return;
    const holder = new TransformNode(item.key, scene);
    holder.parent = v.root;
    holder.position.set(item.x, item.y, item.z);
    holder.rotation.y = item.yaw;
    holder.scaling.setAll(fb.normScale * item.scale);

    const facing = new TransformNode(`${item.key}-front`, scene);
    facing.parent = holder;
    facing.rotation.y = fb.frontYaw;

    for (const srcMesh of fb.asset.meshes) {
      if (!srcMesh.getTotalVertices?.()) continue;
      const m = srcMesh.createInstance(`${item.key}_${srcMesh.name}`);
      if (m) {
        m.parent = facing;
        m.isVisible = true;
        m.isPickable = false;
        m.receiveShadows = false;
        m.cullingStrategy = 1;
        m.metadata = { ...m.metadata, caveNoShadow: true, v03CaveClue: true };
        m.computeWorldMatrix(true);
        m.freezeWorldMatrix();
        v.ownedMeshes.push(m);
      }
    }
    facing.computeWorldMatrix(true);
    facing.freezeWorldMatrix();
    holder.computeWorldMatrix(true);
    holder.freezeWorldMatrix();
    v.ownedNodes.push(holder, facing);
    v.instantiated.add(item.key);
  }

  function tryInstantiateReady(v) {
    const assetsMap = world()?.villagePrepared?.assets;
    let remaining = 0;
    for (const item of v.items) {
      if (v.instantiated.has(item.key)) continue;
      const prepared = assetsMap?.get?.(item.asset);
      if (prepared?.source) {
        spawnFromPrepared(v, item, prepared);
        continue;
      }
      const fb = v.fallbackSources.get(item.asset);
      if (fb) {
        spawnFromFallback(v, item, fb);
        continue;
      }
      remaining++;
    }
    return remaining === 0;
  }

  async function loadMissingFallbackAssets(v) {
    if (v.fallbackTriggered || typeof fetch !== 'function') return;
    const w = world(), scene = w?.scene;
    const baseUrl = resolveAssetsBase();
    if (!w || !scene || scene.isDisposed || !baseUrl) return;

    const assetsMap = w.villagePrepared?.assets;
    const missing = new Set();
    for (const item of v.items) {
      if (v.instantiated.has(item.key)) continue;
      if (assetsMap?.get?.(item.asset)?.source) continue;
      if (v.fallbackSources.has(item.asset)) continue;
      missing.add(item.asset);
    }
    if (!missing.size) return;
    v.fallbackTriggered = true;
    const mySerial = v.serial;
    try {
      await Promise.all([initializeVillageMeshopt(), initializeVillageKtx2()]);
      if (visit !== v || visitSerial !== mySerial || scene.isDisposed) return;

      const infos = await Promise.all([...missing].map(async id => {
        const info = await resolveCaveManifestAsset(baseUrl, id).catch(() => null);
        return info ? [id, info] : null;
      }));
      if (visit !== v || visitSerial !== mySerial || scene.isDisposed) return;

      const valid = infos.filter(Boolean);
      const resources = valid.flatMap(([, info]) => info.resources);
      if (resources.length && typeof w.prefetchResources === 'function') {
        await w.prefetchResources(resources).catch(() => null);
        if (visit !== v || visitSerial !== mySerial || scene.isDisposed) return;
      }

      const warmSamples = [];
      for (const [id, info] of valid) {
        if (w.villagePrepared?.assets?.get?.(id)?.source) continue;
        const loaded = await loadOwnedModel(scene, info.url);
        if (visit !== v || visitSerial !== mySerial || scene.isDisposed) { loaded.dispose(); return; }
        v.ownedAssets.push(loaded);
        for (const m of loaded.meshes) { m.isVisible = false; m.isPickable = false; }
        unifyFallbackMaterials(w, loaded.meshes, { caveRockTone: info.isRock });
        const sample = loaded.meshes.find(m => m.getTotalVertices?.() > 0 && m.material);
        if (sample) warmSamples.push(sample);
        v.fallbackSources.set(id, { asset: loaded, normScale: info.normScale, frontYaw: info.frontYaw });
      }
      if (warmSamples.length && scene.getEngine?.()) {
        const job = createBossPreparation({
          label: 'cave-clue-fallback',
          scene,
          isCurrent: () => visit === v && visitSerial === mySerial && !scene.isDisposed,
        });
        try {
          await prepareModelShaders({ meshes: warmSamples }, { preparation: job, includeInstanceVariants: false, keepPrograms: true });
        } catch { /* optional warmup */ }
        if (visit !== v || visitSerial !== mySerial || scene.isDisposed) return;
      }
      tryInstantiateReady(v);
    } catch (error) {
      if (visit === v) console.warn('[MoonForest 0.4] cave clue asset fallback skipped', error);
    }
  }

  // ----- Compact Exploration HUD Chip (clue discovery progress, zero HUD CSS changes) -----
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
    const line = t('caveDungeon.clueCounter', { n: foundClues.size, total: CAVE_DUNGEON_CLUES.length });
    el.hidden = false;
    el.dataset.stage = String(foundClues.size);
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
    delete doc?.documentElement?.dataset?.v03Window;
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
    // The HUD goes for as long as it is up (v03.css), and what it has to say waits (play-hud.js, reward-celebration.js).
    if (doc?.documentElement?.dataset) doc.documentElement.dataset.v03Window = '';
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
    if (newlyFound && !thought.has('read')) readDue = true;
    persist();
    api?.playSound?.('item', { volume: 0.75 });
    // Its window says what was found and how many there are: no line at the top besides (it came up behind the window, or after it a second time).
    showClueModal(clue);
    return true;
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

  // Why she looks for them: said when the first can be seen, and again once she has read one. Nothing waits on either.
  function thinkOfRelics(step, player) {
    if (readDue) {
      if (think('cave-relic-read', null) === true) { readDue = false; thought.add('read'); persist(); }
      return;
    }
    if (thought.has('near') || foundClues.size > 0 || visit.elapsed < RELIC_THOUGHT.after || (lookIn -= step) > 0) return;
    lookIn = RELIC_THOUGHT.every;
    const nav = world()?.navigation;
    for (const clue of visit.clues) {
      const d = Math.hypot(player.x - clue.spec.x, player.z - clue.spec.z);
      if (d > RELIC_THOUGHT.near || Math.abs((player.y ?? clue.altarY) - clue.altarY) > RELIC_THOUGHT.rise) continue;
      // The slab is solid itself: the way is asked for up to a step before it.
      if (d > RELIC_THOUGHT.sure) {
        const k = 1 - 1.6 / d, to = { x: player.x + (clue.spec.x - player.x) * k, z: player.z + (clue.spec.z - player.z) * k };
        if (nav?.segmentClear?.(player, to, 0.1) === false) continue;
      }
      if (think('cave-relic', clue.spec) === true) { thought.add('near'); persist(); }
      return;
    }
  }

  function release() {
    visitSerial++;
    readDue = false;
    lookIn = 0;
    closeModal();
    updateHudChip(false);
    setPromptFor(null);
    if (visit) {
      for (const m of visit.ownedMeshes) { try { if (!m.isDisposed?.()) m.dispose(false, false); } catch { /* ignore */ } }
      for (const n of visit.ownedNodes) { try { if (!n.isDisposed?.()) n.dispose(false, false); } catch { /* ignore */ } }
      for (const a of visit.ownedAssets) { try { a.dispose(); } catch { /* ignore */ } }
      try { visit.root?.dispose(false, false); } catch { /* ignore */ }
      visit = null;
    }
    releaseCaveNavLayer(world(), 'v03-cave-dungeon');
  }

  return {
    bind(recordKey, fresh = false) {
      key = recordKey ? recordKey + ':cave-dungeon' : 'v03-cave-dungeon-v1';
      if (fresh) {
        ch1Kills = 0;
        ch2Kills = 0;
        killedIds.clear();
        foundClues.clear();
        thought.clear();
        readDue = false;
        shrineClaimed = false;
        try { storage?.()?.removeItem?.(key); } catch { /* optional */ }
      } else {
        load();
      }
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
    update(dt, { mapId, player = null, free = true, relics = true, cleared = false } = {}) {
      const w = world();
      if (mapId !== 'witch-cave' || !w?.scene) {
        if (visit || hudChip?.hidden === false) release();
        return;
      }
      if (visit && visit.ground !== w.ground) release();
      if (!visit) {
        if (failedGround === w.ground) return;
        try { visit = buildVisuals(); }
        catch (error) { visit = null; failedGround = w.ground; console.warn('[MoonForest 0.4] cave dungeon skipped', error); }
        if (!visit) return;
      }

      const step = Math.min(0.1, Math.max(0, dt || 0));
      visit.elapsed += step;
      if (visit.instantiated.size < visit.items.length) {
        const allReady = tryInstantiateReady(visit);
        if (!allReady && !visit.fallbackTriggered && visit.elapsed >= FALLBACK_DELAY_SECONDS) {
          void loadMissingFallbackAssets(visit);
        }
      }
      if (visit.root && !visit.root.isDisposed?.()) {
        const show = relics && !w.elenaDomainActive;
        if (visit.root.isEnabled() !== show) visit.root.setEnabled(show);
      }

      updateHudChip(relics);

      if (w.cavePlatforms) {
        w.cavePlatforms.setStage?.(3);
        w.cavePlatforms.shrineClaimed = shrineClaimed;
      }

      // Detect nearest inspectable clue shrine or Oculus Isle blessing slab
      let closest = null, closestDist = Infinity;
      for (const c of visit.clues) {
        if (player && free && relics && !modalOpen && !w.elenaDomainActive) {
          const d = Math.hypot(player.x - c.spec.x, player.z - c.spec.z);
          const dy = Math.abs((player.y ?? c.altarY) - c.altarY);
          if (d <= c.spec.reach && dy <= 1.7 && d < closestDist) {
            closestDist = d;
            closest = c.spec;
          }
        }
      }
      if (!closest && player && free && relics && !modalOpen && !w.elenaDomainActive && w.cavePlatforms?.active) {
        const ds = Math.hypot(player.x - CAVE_OCULUS_SHRINE.x, player.z - CAVE_OCULUS_SHRINE.z);
        const dys = Math.abs((player.y ?? CAVE_OCULUS_SHRINE.topY) - CAVE_OCULUS_SHRINE.topY);
        if (ds <= CAVE_OCULUS_SHRINE.reach && dys <= 1.7) {
          closest = CAVE_OCULUS_SHRINE;
        }
      }
      setPromptFor(closest);
      if (player && free && relics && !cleared && !modalOpen && !w.elenaDomainActive) thinkOfRelics(step, player);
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
        savedStage: 3,
        ch1Kills,
        ch2Kills,
        clues: [...foundClues],
        modalOpen,
        nearClue: nearClue?.id ?? null,
        activeSeals: 0,
        proceduralShaders: 0,
        instantiatedCount: visit?.instantiated?.size ?? 0,
      };
    },
  };
}
