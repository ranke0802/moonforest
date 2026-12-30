// MoonForest 0.4 — Witch Cave Natural Rock Island Pilot (Central Mirror Lake)
// 0.3-only module: zero impact on 0.2 witch-cave layout, collision, navigation, or monster AI.
//
// Replaces the previous procedural octagonal stone prisms & blue jump runes with 100% real
// sculpted KTX2 3D assets already resident in witch-cave.json (0 extra downloads, 0 extra textures):
//   - Walkable natural rock plateaus: `cave-02-rock-ledge` (flat sculpted top within +/-2cm)
//   - Submerged sea-stack pillar roots: `cave-03-great-column` (sunk >=0.5m below lakebed, zero floating)
//   - Natural waterline shoal outcrops: `rock-01-mossy-boulder` & `rock-02-jagged-outcrop` (700 tris)
//   - Minimal natural wayfinding & Oculus Shrine: `cave-14-hidden-pressure-stone` & `cave-13-votive-lantern`
//
// Pilot Route (Exploration & Scenic Focus — broad 3.8..5.6m rock ledges, effortless 0.85..1.25m hops):
//   North Shore (-16.6, 21.8) -> 7 sculpted natural rock islands across the Moonlit Mirror Lake
//   -> Oculus Sanctuary Isle (-22.5, 10.1) -> leap directly UNDER the half-submerged Cathedral Arch
//   -> Waterfall Vista Ledge -> Central Bridge Bank (-12.6, -10.5).
import { TransformNode } from '@babylonjs/core';
import { CAVE_POOLS } from '../witch-cave-layout.js';
import { caveClearance } from '../witch-cave-terrain.js';
import { instantiateStaticMap } from '../static-map-instances.js';
import { initializeVillageMeshopt } from '../village-meshopt.js';
import { initializeVillageKtx2 } from '../village-ktx2.js';
import { applyVillageToon } from '../village-toon.js';
import { createBossPreparation } from '../boss-preparation.js';
import { prepareModelShaders } from '../boss-shader-warmup.js';
import { loadOwnedModel } from './owned-model.js';
import { syncCaveNavLayer, releaseCaveNavLayer } from './cave-nav-layers.js';
import { CAVE_NEW } from './cave-new/switch.js';
import { PLATFORMS, PLATFORM_LANE, SHRINE, PLATFORM_SHORE } from './cave-new/places.js';

// Shared token placed in JumpSurfaces' `over` Set so ONLY the jumping/platform-walking
// player receives lake-bridge corridor clearance; monsters & 0.2 navigation never see it.
export const CAVE_PLATFORM_CORRIDOR = Symbol('v03-cave-platform-corridor');

export const CAVE_OCULUS_SHRINE = Object.freeze({
  id: 'oculus-blessing-shrine',
  ...(CAVE_NEW ? SHRINE : { x: -22.5, z: 10.1, topY: 2.02 }),
  reach: 2.8,
  goldReward: 250,
});

// Measured flat top heights from decoded witch-cave.json GLTF meshes (in normalized asset height units):
//   cave-02-rock-ledge: flat top plateau across ~7.0x5.4m lies at 2.80m (full bounds height 3.00m)
//   cave-03-great-column: flat top crown lies at 11.75m (full bounds height 12.00m)
const LEDGE_TOP_AT_UNIT_SCALE = 2.80;
const COLUMN_TOP_AT_UNIT_SCALE = 11.75;
const FALLBACK_DELAY_SECONDS = 1.25;

// 7 broad sculpted natural rock islands forming the Central Mirror Lake pilot course.
// All specs are verified against witch-cave terrain/pools/columns/arch/waterfall:
//   - Broad natural plateaus: width 4.0..5.6m, depth 3.4..4.6m
//   - Gentle scenic water gaps: 0.82..1.24m (effortless single-jump, zero touch-control stress)
//   - Gentle step rise: +0.16..+0.28m (Warrior 1st jump apex = 1.10m)
//   - Deeply rooted submerged trunks: column base plunges >= 0.55m below lakebed (zero floating)
//   - All open naturally from arrival (no artificial pop-up-from-water gimmick).
// The rocks of the new cave are part of its one skin (cave-new/rock.js): only where one stands is said here, no model is set there.
export const CAVE_PLATFORM_SPECS = CAVE_NEW ? Object.freeze(PLATFORMS.map((p, i) => Object.freeze({ id: 'v03-lake-step-' + (i + 1), course: 'mirror-lake', minStage: 0, overWater: true, ...p, inRock: true }))) : Object.freeze([
  Object.freeze({
    id: 'v03-lake-north-shelf',
    course: 'mirror-lake',
    minStage: 0,
    overWater: true,
    x: -18.0,
    z: 19.3,
    width: 4.1,
    depth: 3.4,
    yaw: -0.40,
    topY: 1.46,
    ledgeScale: 0.54,
    colScale: 0.45,
    colYaw: 0.30,
  }),
  Object.freeze({
    id: 'v03-lake-moon-ledge',
    course: 'mirror-lake',
    minStage: 0,
    overWater: true,
    x: -20.6,
    z: 15.2,
    width: 4.2,
    depth: 3.5,
    yaw: -0.52,
    topY: 1.74,
    ledgeScale: 0.56,
    colScale: 0.48,
    colYaw: 1.70,
    shoal: Object.freeze({ asset: 'rock-01-mossy-boulder', ox: -2.4, oz: 0.5, y: -1.15, scale: 0.85, yaw: 0.9 }),
  }),
  Object.freeze({
    id: 'v03-lake-oculus-isle',
    course: 'mirror-lake',
    minStage: 0,
    overWater: true,
    x: -22.5,
    z: 10.1,
    width: 5.6,
    depth: 4.6,
    yaw: -0.18,
    topY: 2.02,
    ledgeScale: 0.74,
    colScale: 0.56,
    colYaw: 2.90,
    grand: true,
    shoal: Object.freeze({ asset: 'rock-02-jagged-outcrop', ox: -3.2, oz: -1.4, y: -3.15, scale: 0.92, yaw: 2.1 }),
  }),
  Object.freeze({
    id: 'v03-lake-arch-ledge',
    course: 'mirror-lake',
    minStage: 0,
    overWater: true,
    x: -20.0,
    z: 5.1,
    width: 4.3,
    depth: 3.6,
    yaw: 0.52,
    topY: 2.26,
    ledgeScale: 0.56,
    colScale: 0.52,
    colYaw: 4.10,
  }),
  Object.freeze({
    id: 'v03-lake-falls-ledge',
    course: 'mirror-lake',
    minStage: 0,
    overWater: true,
    x: -17.3,
    z: 0.8,
    width: 4.3,
    depth: 3.6,
    yaw: 0.46,
    topY: 2.48,
    ledgeScale: 0.56,
    colScale: 0.54,
    colYaw: 5.20,
    shoal: Object.freeze({ asset: 'rock-01-mossy-boulder', ox: 2.5, oz: -0.6, y: -1.35, scale: 0.90, yaw: 3.7 }),
  }),
  Object.freeze({
    id: 'v03-lake-south-ledge',
    course: 'mirror-lake',
    minStage: 0,
    overWater: true,
    x: -15.3,
    z: -3.7,
    width: 4.1,
    depth: 3.4,
    yaw: 0.32,
    topY: 2.68,
    ledgeScale: 0.54,
    colScale: 0.52,
    colYaw: 0.90,
  }),
  Object.freeze({
    id: 'v03-lake-bridge-shelf',
    course: 'mirror-lake',
    minStage: 0,
    overWater: true,
    x: -13.6,
    z: -8.1,
    width: 4.0,
    depth: 3.4,
    yaw: 0.22,
    topY: 2.84,
    ledgeScale: 0.52,
    colScale: 0.48,
    colYaw: 2.30,
  }),
]);

export const CAVE_PLATFORM_IDS = Object.freeze(CAVE_PLATFORM_SPECS.map(p => p.id));

// Minimal real Saint's votive lanterns (cave-13-votive-lantern) replacing all blue magic runes.
// Exported so cave-sanctuary.js appends their flame glows into its single thin-instance draw call.
export const CAVE_PILOT_LANTERNS = CAVE_NEW ? Object.freeze([
  Object.freeze({ id: 'v03-lake-lantern-isle-nw', x: SHRINE.x - 1.75, y: SHRINE.topY - 0.03, z: SHRINE.z + 1.05, yaw: 0.9, scale: 0.9, violet: false }),
  Object.freeze({ id: 'v03-lake-lantern-isle-se', x: SHRINE.x + 1.75, y: SHRINE.topY - 0.03, z: SHRINE.z - 1.05, yaw: -2.2, scale: 0.9, violet: false }),
]) : Object.freeze([
  // North shore entry beacon on outer west edge of Island 1
  Object.freeze({ id: 'v03-lake-lantern-north', x: -19.55, y: 1.42, z: 18.85, yaw: 0.45, scale: 0.90, violet: false }),
  // Pair of votive lanterns framing the ancient stone slab on Oculus Sanctuary Isle
  Object.freeze({ id: 'v03-lake-lantern-isle-nw', x: -24.35, y: 1.98, z: 10.85, yaw: 0.90, scale: 0.92, violet: false }),
  Object.freeze({ id: 'v03-lake-lantern-isle-se', x: -20.65, y: 1.98, z: 9.25, yaw: -2.20, scale: 0.92, violet: false }),
  // Bridgehead exit lantern marking the south bank transition from both ends
  Object.freeze({ id: 'v03-lake-lantern-bridge', x: -15.10, y: 2.80, z: -7.75, yaw: -0.60, scale: 0.90, violet: false }),
]);

// Lake-crossing jump corridors: capsule segments connecting consecutive broad rock islands.
// Generous halfWidth covers the entire walkable rock plateau while keeping players inside the lane.
const LAKE_CORRIDORS = CAVE_NEW ? Object.freeze(PLATFORM_LANE.slice(1).map(([bx, bz], i) => Object.freeze({ minStage: 0, ax: PLATFORM_LANE[i][0], az: PLATFORM_LANE[i][1], bx, bz, halfWidth: 2.6 }))) : Object.freeze([
  Object.freeze({ minStage: 0, ax: -16.6, az: 21.8, bx: -18.0, bz: 19.3, halfWidth: 2.9 }),
  Object.freeze({ minStage: 0, ax: -18.0, az: 19.3, bx: -20.6, bz: 15.2, halfWidth: 2.9 }),
  Object.freeze({ minStage: 0, ax: -20.6, az: 15.2, bx: -22.5, bz: 10.1, halfWidth: 3.4 }),
  Object.freeze({ minStage: 0, ax: -22.5, az: 10.1, bx: -20.0, bz: 5.1, halfWidth: 3.4 }),
  Object.freeze({ minStage: 0, ax: -20.0, az: 5.1, bx: -17.3, bz: 0.8, halfWidth: 3.0 }),
  Object.freeze({ minStage: 0, ax: -17.3, az: 0.8, bx: -15.3, bz: -3.7, halfWidth: 2.9 }),
  Object.freeze({ minStage: 0, ax: -15.3, az: -3.7, bx: -13.6, bz: -8.1, halfWidth: 2.8 }),
  Object.freeze({ minStage: 0, ax: -13.6, az: -8.1, bx: -12.6, bz: -10.5, halfWidth: 2.9 }),
]);

// ---------------------------------------------------------------------------
// Geometry Math Helpers (zero per-frame allocations)
// ---------------------------------------------------------------------------
function pointInPlatform(x, z, spec, margin = 0) {
  const dx = x - spec.x;
  const dz = z - spec.z;
  const cos = Math.cos(spec.yaw), sin = Math.sin(spec.yaw);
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

// Build the flat list of real 3D instances that compose the Mirror Lake pilot.
function buildInstanceSpecs() {
  const list = [];
  for (const spec of CAVE_PLATFORM_SPECS) {
    if (spec.inRock) continue;
    // 1. Flat sculpted natural rock plateau (cave-02-rock-ledge)
    const ledgeY = spec.topY - LEDGE_TOP_AT_UNIT_SCALE * spec.ledgeScale;
    list.push({
      key: `${spec.id}-ledge`,
      asset: 'cave-02-rock-ledge',
      x: spec.x,
      y: ledgeY,
      z: spec.z,
      yaw: spec.yaw,
      scale: spec.ledgeScale,
    });
    // 2. Submerged sea-stack pillar trunk (cave-03-great-column) deeply rooted below lakebed
    const colY = spec.topY - 0.65 - COLUMN_TOP_AT_UNIT_SCALE * spec.colScale;
    list.push({
      key: `${spec.id}-column`,
      asset: 'cave-03-great-column',
      x: spec.x,
      y: colY,
      z: spec.z,
      yaw: spec.colYaw ?? spec.yaw,
      scale: spec.colScale,
    });
    // 3. Optional waterline natural rock shoal accent outside the walking plateau
    if (spec.shoal) {
      list.push({
        key: `${spec.id}-shoal`,
        asset: spec.shoal.asset,
        x: spec.x + spec.shoal.ox,
        y: spec.shoal.y,
        z: spec.z + spec.shoal.oz,
        yaw: spec.shoal.yaw,
        scale: spec.shoal.scale,
      });
    }
  }
  // 4. Oculus Sanctuary Isle ancient carved stone slab (cave-14-hidden-pressure-stone)
  list.push({
    key: 'v03-oculus-shrine-slab',
    asset: 'cave-14-hidden-pressure-stone',
    x: CAVE_OCULUS_SHRINE.x,
    y: CAVE_OCULUS_SHRINE.topY - 0.12,
    z: CAVE_OCULUS_SHRINE.z,
    yaw: -0.18,
    scale: 1.05,
  });
  // 5. Minimal real votive lanterns (cave-13-votive-lantern) replacing blue jump runes
  for (const l of CAVE_PILOT_LANTERNS) {
    list.push({
      key: l.id,
      asset: 'cave-13-votive-lantern',
      x: l.x,
      y: l.y,
      z: l.z,
      yaw: l.yaw,
      scale: l.scale,
    });
  }
  return list;
}

const PILOT_INSTANCE_SPECS = Object.freeze(buildInstanceSpecs().map(Object.freeze));

// ---------------------------------------------------------------------------
// Public Factory: createV03CavePlatforms(world, options)
// ---------------------------------------------------------------------------
export function createV03CavePlatforms(world, { ios = false, assetsBaseUrl = null } = {}) {
  const scene = world?.scene;
  let active = false;
  let domainHidden = false;
  let disposed = false;
  let unlockedStage = 0;
  let navApplied = false;
  let boundNav = null;
  let root = null;
  let shrineClaimed = false;
  let visitSerial = 0;
  let elapsedSinceMap = 0;
  let fallbackTriggered = false;

  const activeSolids = [];
  const instantiatedKeys = new Set();
  const ownedNodes = [];
  const ownedMeshes = [];
  const ownedFallbackAssets = [];
  const fallbackSources = new Map(); // assetId -> { asset, normScale, frontYaw }

  // Safe fall-recovery tracking (zero HP loss on water fall)
  const lastSafe = CAVE_NEW ? { valid: false, x: PLATFORM_SHORE.x, y: PLATFORM_SHORE.y, z: PLATFORM_SHORE.z } : { valid: false, x: -42, y: 0, z: 43 };
  let rescueCooldown = 0;

  function resolveAssetsBase() {
    if (assetsBaseUrl) return assetsBaseUrl;
    if (!globalThis.location?.href) return null;
    const base = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : './';
    return new URL(`${base}assets/`, globalThis.location.href);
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
    if (!force && navApplied && activeSolids.length) return;
    activeSolids.length = 0;
    for (let i = 0; i < CAVE_PLATFORM_SPECS.length; i++) {
      activeSolids.push(makeSolid(CAVE_PLATFORM_SPECS[i]));
    }
    try {
      syncCaveNavLayer(world, 'v03-cave-platforms', {
        key: 'mirror-lake-pilot-v1',
        obstacles: activeSolids.slice(),
        removedIds: CAVE_PLATFORM_IDS,
      });
    } catch (error) {
      console.warn('[MoonForest 0.4] cave platform nav sync skipped', error);
    }
    navApplied = true;
  }

  function syncEnabled() {
    const showRoot = active && !domainHidden && !disposed;
    if (root && !root.isDisposed?.()) root.setEnabled(showRoot);
  }

  // Primary zero-download path: instance directly from world.villagePrepared.assets (shared LOD/KTX2/toon)
  function spawnFromPrepared(item, preparedAsset) {
    const cfg = preparedAsset.config;
    const rawH = cfg?.bounds?.[1] ?? cfg?.height ?? 1;
    const norm = rawH > 0.01 ? (cfg?.height ?? rawH) / rawH : 1;
    const frontYaw = cfg?.frontYawOffset ?? 0;

    const holder = new TransformNode(item.key, scene);
    holder.parent = root;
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
      mesh.metadata = { ...mesh.metadata, caveNoShadow: true, v03CavePlatform: true };
      mesh.computeWorldMatrix(true);
      mesh.freezeWorldMatrix();
      ownedMeshes.push(mesh);
    }
    facing.computeWorldMatrix(true);
    facing.freezeWorldMatrix();
    holder.computeWorldMatrix(true);
    holder.freezeWorldMatrix();
    ownedNodes.push(holder, facing);
    instantiatedKeys.add(item.key);
  }

  // Safety fallback path: only used if an asset was not streamed yet (e.g. instant ?preview=cave jump)
  function spawnFromFallback(item, fb) {
    const holder = new TransformNode(item.key, scene);
    holder.parent = root;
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
        m.metadata = { ...m.metadata, caveNoShadow: true, v03CavePlatform: true };
        m.computeWorldMatrix(true);
        m.freezeWorldMatrix();
        ownedMeshes.push(m);
      }
    }
    facing.computeWorldMatrix(true);
    facing.freezeWorldMatrix();
    holder.computeWorldMatrix(true);
    holder.freezeWorldMatrix();
    ownedNodes.push(holder, facing);
    instantiatedKeys.add(item.key);
  }

  function tryInstantiateReady() {
    if (!root || root.isDisposed?.() || !scene || scene.isDisposed) return true;
    const assetsMap = world?.villagePrepared?.assets;
    let remaining = 0;
    for (let i = 0; i < PILOT_INSTANCE_SPECS.length; i++) {
      const item = PILOT_INSTANCE_SPECS[i];
      if (instantiatedKeys.has(item.key)) continue;
      const prepared = assetsMap?.get?.(item.asset);
      if (prepared?.source) {
        spawnFromPrepared(item, prepared);
        continue;
      }
      const fb = fallbackSources.get(item.asset);
      if (fb) {
        spawnFromFallback(item, fb);
        continue;
      }
      remaining++;
    }
    return remaining === 0;
  }

  async function loadMissingFallbackAssets(myVisit) {
    if (fallbackTriggered || typeof fetch !== 'function') return;
    const baseUrl = resolveAssetsBase();
    if (!baseUrl) return;
    const assetsMap = world?.villagePrepared?.assets;
    const missing = new Set();
    for (const item of PILOT_INSTANCE_SPECS) {
      if (instantiatedKeys.has(item.key)) continue;
      if (assetsMap?.get?.(item.asset)?.source) continue;
      if (fallbackSources.has(item.asset)) continue;
      missing.add(item.asset);
    }
    if (!missing.size) return;
    fallbackTriggered = true;
    try {
      await Promise.all([initializeVillageMeshopt(), initializeVillageKtx2()]);
      if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) return;

      const infos = await Promise.all([...missing].map(async id => {
        const info = await resolveCaveManifestAsset(baseUrl, id).catch(() => null);
        return info ? [id, info] : null;
      }));
      if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) return;

      const valid = infos.filter(Boolean);
      const resources = valid.flatMap(([, info]) => info.resources);
      if (resources.length && typeof world.prefetchResources === 'function') {
        await world.prefetchResources(resources).catch(() => null);
        if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) return;
      }

      const warmSamples = [];
      for (const [id, info] of valid) {
        // Re-check villagePrepared in case streaming finished while prefetching
        if (world?.villagePrepared?.assets?.get?.(id)?.source) continue;
        const loaded = await loadOwnedModel(scene, info.url);
        if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) { loaded.dispose(); return; }
        ownedFallbackAssets.push(loaded);
        for (const m of loaded.meshes) { m.isVisible = false; m.isPickable = false; }
        unifyFallbackMaterials(world, loaded.meshes, { caveRockTone: info.isRock });
        const sample = loaded.meshes.find(m => m.getTotalVertices?.() > 0 && m.material);
        if (sample) warmSamples.push(sample);
        fallbackSources.set(id, { asset: loaded, normScale: info.normScale, frontYaw: info.frontYaw });
      }
      if (warmSamples.length && scene.getEngine?.()) {
        const job = createBossPreparation({
          label: 'cave-platforms-fallback',
          scene,
          isCurrent: () => !disposed && !scene.isDisposed && visitSerial === myVisit && !!root,
        });
        try {
          await prepareModelShaders({ meshes: warmSamples }, { preparation: job, includeInstanceVariants: false, keepPrograms: true });
        } catch { /* optional warmup */ }
        if (disposed || scene.isDisposed || visitSerial !== myVisit || !root) return;
      }
      tryInstantiateReady();
      syncEnabled();
    } catch (error) {
      if (!disposed) console.warn('[MoonForest 0.4] cave platform asset fallback skipped', error);
    }
  }

  function release() {
    visitSerial++;
    active = false;
    elapsedSinceMap = 0;
    fallbackTriggered = false;
    detachNavHook();
    releaseCaveNavLayer(world, 'v03-cave-platforms');
    navApplied = false;
    activeSolids.length = 0;
    instantiatedKeys.clear();
    fallbackSources.clear();
    lastSafe.valid = false;
    rescueCooldown = 0;
    for (const m of ownedMeshes) { try { if (!m.isDisposed?.()) m.dispose(false, false); } catch { /* ignore */ } }
    ownedMeshes.length = 0;
    for (const n of ownedNodes) { try { if (!n.isDisposed?.()) n.dispose(false, false); } catch { /* ignore */ } }
    ownedNodes.length = 0;
    for (const a of ownedFallbackAssets) { try { a.dispose(); } catch { /* ignore */ } }
    ownedFallbackAssets.length = 0;
    try { root?.dispose(false, false); } catch { /* ignore */ }
    root = null;
  }

  function onMapChanged() {
    release();
    if (disposed || !world.cave || world.mapId !== 'witch-cave' || !scene || scene.isDisposed) return;
    active = true;
    try {
      if (typeof scene.getUniqueId === 'function') {
        root = new TransformNode('v03-cave-platforms', scene);
        tryInstantiateReady();
        syncEnabled();
      }
      syncNavLayer(true);
    } catch (error) {
      console.warn('[MoonForest 0.4] cave platforms setup skipped', error);
      release();
    }
  }

  function setStage(stage) {
    unlockedStage = Math.max(0, Math.min(3, Number.isFinite(stage) ? Math.floor(stage) : 0));
    if (active) attachNavHook();
  }

  function topAt(x, z, margin = 0.08) {
    if (!active || domainHidden) return -Infinity;
    let best = -Infinity;
    for (let i = 0; i < CAVE_PLATFORM_SPECS.length; i++) {
      const spec = CAVE_PLATFORM_SPECS[i];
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
      if (capsuleClearance(fx, fz, c.ax, c.az, c.bx, c.bz, c.halfWidth + 1.4) >= 0 ||
          capsuleClearance(tx, tz, c.ax, c.az, c.bx, c.bz, c.halfWidth + 1.4) >= 0) {
        return true;
      }
    }
    return false;
  }

  // Zero-damage lunar fall-recovery when a player steps or slips into the mirror lake.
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
      const rx = lastSafe.valid ? lastSafe.x : CAVE_NEW ? PLATFORM_SHORE.x : -16.6;
      const rz = lastSafe.valid ? lastSafe.z : CAVE_NEW ? PLATFORM_SHORE.z : 21.8;
      const ry = lastSafe.valid ? lastSafe.y : (world.terrain?.heightAt?.(rx, rz) ?? 1.2);
      jump?.reset?.();
      jumpSurfaces?.reset?.();
      actorPos.set(rx, ry, rz);
      onRescue?.();
      return true;
    }
    return false;
  }

  function update(_seconds, dt = 0.016) {
    if (!active || domainHidden || disposed || !scene || scene.isDisposed) return;
    attachNavHook();
    const step = Math.min(0.1, Math.max(0, dt || 0.016));
    elapsedSinceMap += step;
    if (instantiatedKeys.size < PILOT_INSTANCE_SPECS.length) {
      const allReady = tryInstantiateReady();
      if (!allReady && !fallbackTriggered && elapsedSinceMap >= FALLBACK_DELAY_SECONDS) {
        void loadMissingFallbackAssets(visitSerial);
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
        instantiatedCount: instantiatedKeys.size,
        expectedInstances: PILOT_INSTANCE_SPECS.length,
        proceduralShaders: 0,
        shrineClaimed,
      };
    },
  };
}
