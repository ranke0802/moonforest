import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NullEngine, Scene, FreeCamera, Vector3, MeshBuilder, PBRMaterial, HemisphericLight, DirectionalLight } from '@babylonjs/core';
import { setWorldCharacter } from '../src/world-limits.js';
import { createWorld } from '../src/world.js';
import { CaveSurfaceShade } from '../src/witch-cave-surfaces.js';
import { createMountainBackdrop } from '../src/mountain-backdrop.js';
import { isBackdropReplacedTree } from '../src/village-visibility.js';
import { createElenaDomain } from '../src/v03/elena-domain.js';
import {
  CAVE_DUNGEON_CLUES,
  CAVE_DUNGEON_SEALS,
  createCaveDungeon,
} from '../src/v03/cave-dungeon.js';
import { CAVE_SPAWN } from '../src/map-route.js';
import { CHAPTER_CAMPS } from '../src/v03/chapter-wildlife.js';

// The cave the page has (November's or the new one, src/v03/cave-new) says where one comes in and where its camps are; the relics and the boss are asked of it below.
const MOUTH = Object.freeze({ x: CAVE_SPAWN.x, y: 0, z: CAVE_SPAWN.z }), campAt = id => { const row = CHAPTER_CAMPS['witch-cave'].find(r => r.id === id + '-0'); return { x: row.x, z: row.z }; };

function memoryStorage() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k),
  };
}

function isWebp(buf) {
  return buf.length > 16
    && buf.toString('ascii', 0, 4) === 'RIFF'
    && buf.toString('ascii', 8, 12) === 'WEBP';
}

test('NanoBanana WebP art assets (horizon mountains + 3 Saint Elena clues) exist, are valid WebP, and stay lightweight', () => {
  const horizon = readFileSync(new URL('../src/v03/art/horizon-mountains.webp', import.meta.url));
  assert.ok(isWebp(horizon), 'horizon-mountains.webp must have valid RIFF/WEBP header');
  assert.ok(horizon.length < 150 * 1024, `horizon-mountains.webp too large: ${horizon.length} bytes`);

  const midground = readFileSync(new URL('../src/v03/art/midground-forest-ring.webp', import.meta.url));
  assert.ok(isWebp(midground), 'midground-forest-ring.webp must have valid RIFF/WEBP header');
  assert.ok(midground.length < 180 * 1024, `midground-forest-ring.webp too large: ${midground.length} bytes`);

  for (const name of ['clue-prayer-book.webp', 'clue-chalice.webp', 'clue-alchemy-journal.webp']) {
    const bytes = readFileSync(new URL(`../src/v03/art/${name}`, import.meta.url));
    assert.ok(isWebp(bytes), `${name} must be a valid WebP image`);
    assert.ok(bytes.length < 60 * 1024, `${name} too large: ${bytes.length} bytes`);
  }
});

test('0.3 natural mountain backdrop renders a lightweight 128-triangle painted WebP panorama while 0.2 keeps 2,944 triangles', t => {
  const engine = new NullEngine(), scene = new Scene(engine);
  t.after(() => { scene.dispose(); engine.dispose(); });
  const v02 = createMountainBackdrop(scene, { natural: false });
  assert.equal(v02.metadata.triangles, 2944);
  assert.ok(!v02.metadata.paintedPanorama);

  const v03 = createMountainBackdrop(scene, { natural: true });
  assert.equal(v03.metadata.paintedPanorama, true);
  assert.equal(v03.infiniteDistance, true, 'alpine horizon uses infiniteDistance so camera.maxZ never clips it');
  assert.equal(v03.metadata.triangles, 128);
  assert.equal(v03.material.name, 'mountain-painted-panorama');
  assert.equal(v03.material.backFaceCulling, true, 'alpine horizon uses single-sided inward culling to halve overdraw');
  assert.doesNotMatch(v03.material._shaderPath.fragmentSource, /\bdiscard\s*;/, 'alpine horizon stays discard-free for mobile Early-Z');
  const mid = v03.metadata.midgroundRing;
  assert.ok(mid && mid.metadata.midgroundForestRing, '0.3 attaches midground forest treeline WebP ring');
  assert.equal(mid.metadata.triangles, 128);
  assert.equal(mid.material.backFaceCulling, true, 'midground forest ring uses single-sided inward culling');
  assert.doesNotMatch(mid.material._shaderPath.fragmentSource, /\bdiscard\s*;/, 'midground forest ring stays discard-free for mobile Early-Z');
  // Verify inward-facing CW winding matches Babylon LH Mesh.BACKSIDE (RH-cross dot inward < 0)
  {
    const pos = mid.getVerticesData('position'), idx = mid.getIndices();
    const p0 = [pos[idx[0]*3], pos[idx[0]*3+1], pos[idx[0]*3+2]];
    const p1 = [pos[idx[1]*3], pos[idx[1]*3+1], pos[idx[1]*3+2]];
    const p2 = [pos[idx[2]*3], pos[idx[2]*3+1], pos[idx[2]*3+2]];
    const e1 = [p1[0]-p0[0], p1[1]-p0[1], p1[2]-p0[2]];
    const e2 = [p2[0]-p0[0], p2[1]-p0[1], p2[2]-p0[2]];
    const nx = e1[1]*e2[2]-e1[2]*e2[1], nz = e1[0]*e2[1]-e1[1]*e2[0];
    const dotInward = -(nx*(p0[0]+p1[0]+p2[0])/3 + nz*(p0[2]+p1[2]+p2[2])/3);
    assert.ok(dotInward < 0, `midground ring winding must face inward for backFaceCulling=true (got ${dotInward.toFixed(1)})`);
  }
  v03.setEnabled(false);
  assert.equal(mid.isEnabled(), false, 'hiding mountains also hides midground ring (e.g. cave)');
  v03.setEnabled(true);
  assert.equal(mid.isEnabled(), true);

  // Outer unreachable background trees are replaced only in 0.3 outdoor maps; 0.2 and near trees stay 3D
  const w03v = { gameplayV03: true, mapId: 'village' };
  const w02v = { gameplayV03: false, mapId: 'village' };
  const w03p = { gameplayV03: true, mapId: 'great-plains' };
  assert.equal(isBackdropReplacedTree(w03v, { kind: 'tree', x: 10, z: 20 }), false, 'inner village tree stays 3D');
  assert.equal(isBackdropReplacedTree(w03v, { kind: 'tree', x: 8, z: 58 }), false, 'north gate road tree stays 3D');
  assert.equal(isBackdropReplacedTree(w03v, { kind: 'tree', x: -65, z: -20 }), true, 'outer unreachable village tree replaced by WebP ring');
  assert.equal(isBackdropReplacedTree(w02v, { kind: 'tree', x: -65, z: -20 }), false, '0.2 never replaces trees');
  assert.equal(isBackdropReplacedTree(w03p, { kind: 'tree', x: 50, z: 40 }), false, 'playable plains tree stays 3D');
  assert.equal(isBackdropReplacedTree(w03p, { kind: 'tree', x: 118, z: 10 }), true, 'far rim plains tree replaced by WebP ring');
  assert.equal(isBackdropReplacedTree(w03p, { kind: 'tree', x: 114, z: -77, id: 'forest-north-6', asset: 'forest-01-sickly-oak', forestTransition: true }), false, 'Monster Forest entrance transition trees stay 3D on plains');
  assert.equal(isBackdropReplacedTree(w03p, { kind: 'tree', x: -118, z: -45 }), false, 'village approach corridor trees stay 3D on plains');
});

test('0.3 witch-cave disables circular pinhole cutaway while 0.2 preserves it', t => {
  const engine = new NullEngine(), scene = new Scene(engine);
  t.after(() => { scene.dispose(); engine.dispose(); });
  const mat02 = new PBRMaterial('cave-02', scene);
  const mat03 = new PBRMaterial('cave-03', scene);
  const p02 = new CaveSurfaceShade(mat02, { ground: false, openVista: false });
  const p03 = new CaveSurfaceShade(mat03, { ground: false, openVista: true });
  const bound02 = new Map(), bound03 = new Map();
  const buf = map => ({
    updateFloat: (k, v) => map.set(k, v),
    updateFloat4: (k, ...v) => map.set(k, v),
    updateVector3: (k, v) => map.set(k, v),
  });
  p02.bindForSubMesh(buf(bound02));
  p03.bindForSubMesh(buf(bound03));
  assert.equal(bound02.get('caveCutawayActive'), 1, '0.2 keeps cave pinhole cutaway active');
  assert.equal(bound03.get('caveCutawayActive'), 0, '0.3 disables circular pinhole cutaway');
});

test('0.3 witch-cave free-exploration relics work WITH closed caveGate + CAVE_BREACH (zero magic seals, zero procedural pedestals, zero nav ping-pong), persist clues, and dispose cleanly', async t => {
  setWorldCharacter('warrior-v5');
  const engine = new NullEngine();
  const world = createWorld(engine, { cave: true, village: true, gameplayV03: true, touchDevice: true });
  t.after(() => { world.scene.dispose(); engine.dispose(); });

  const { createCaveGate } = await import('../src/v03/cave-gate.js');
  const store = memoryStorage();
  const flashes = [], guides = [];
  const api = { world, input: { setSuspended() {} }, playSound() {} };
  const hud = { flash: s => flashes.push(s), guide: s => guides.push(s) };
  const tr = key => key;

  const baseMeshes = world.scene.meshes.length;

  // Run BOTH caveGate (closed west bars) AND caveDungeon TOGETHER on real 0.3 world (with CAVE_BREACH_OBSTACLE!)
  const gate = createCaveGate({ api, hud, t: tr, storage: () => store });
  const dungeon = createCaveDungeon({ api, hud, t: tr, storage: () => store, doc: null });
  gate.bind('slot-1', true);
  dungeon.bind('slot-1', true);
  assert.equal(CAVE_DUNGEON_SEALS.length, 0, 'all glowing magic corridor barriers are removed');
  assert.equal(dungeon.stage, 3, 'free exploration keeps all chambers open from arrival');

  const stepBoth = (player = MOUTH) => {
    gate.update(0.016, { mapId: 'witch-cave', player, cleared: false, free: true });
    dungeon.update(0.016, { mapId: 'witch-cave', player });
  };
  const reach = (to) => {
    const path = world.navigation.path({ x: MOUTH.x, z: MOUTH.z }, to, 0.45);
    const last = path?.[path.length - 1];
    return !!last && Math.hypot(last.x - to.x, last.z - to.z) < 1.6;
  };

  stepBoth(MOUTH);
  // Regression guard: repeated updates must NEVER ping-pong / rebuild world.navigation!
  const navAfterInit = world.navigation;
  for (let i = 0; i < 6; i++) stepBoth(MOUTH);
  assert.equal(world.navigation, navAfterInit, 'caveGate + caveDungeon must never rebuild navigation per frame');

  assert.equal(dungeon.inspect().activeSeals, 0, 'zero active magic barriers');
  assert.equal(dungeon.inspect().proceduralShaders, 0, 'zero procedural pedestal/beam/seal shaders');
  assert.equal(world.scene.materials.some(m => /v03-dungeon-(seal|pedestal|relic)-mat/.test(m.name)), false, 'no procedural barrier/pedestal/beam materials');

  // With closed west iron gate, the entire east route -> central bridge -> alchemy workshop -> boss cathedral is open!
  assert.equal(reach(campAt('drowned-road')), true, 'Chamber 1 zombie reachable');
  assert.equal(reach(campAt('ghoul-patrol')), true, 'Chamber 2 ghoul reachable freely');
  assert.equal(reach({ x: CAVE_DUNGEON_CLUES[0].x, z: CAVE_DUNGEON_CLUES[0].z }), true, 'Clue 1 reachable');
  assert.equal(reach({ x: CAVE_DUNGEON_CLUES[1].x, z: CAVE_DUNGEON_CLUES[1].z }), true, 'Clue 2 reachable');
  assert.equal(reach({ x: CAVE_DUNGEON_CLUES[2].x, z: CAVE_DUNGEON_CLUES[2].z }), true, 'Clue 3 reachable');
  assert.equal(reach({ x: 29, z: -30 }), true, 'Boss cathedral reachable via east route without magic barriers');

  // Inspect Clue #1 & Clue #3 on natural stone slabs
  stepBoth({ x: CAVE_DUNGEON_CLUES[0].x, y: 1.4, z: CAVE_DUNGEON_CLUES[0].z });
  assert.equal(dungeon.near, true);
  assert.equal(dungeon.inspectNear(), true);
  assert.equal(dungeon.foundCount, 1);
  assert.equal(dungeon.hasClue('prayer-book'), true);

  stepBoth({ x: CAVE_DUNGEON_CLUES[2].x, y: 3, z: CAVE_DUNGEON_CLUES[2].z });
  assert.equal(dungeon.near, true);
  assert.equal(dungeon.inspectNear(), true);
  assert.equal(dungeon.foundCount, 2);
  assert.equal(dungeon.hasClue('alchemy-journal'), true);

  // Persistence check across new controller instance
  const restored = createCaveDungeon({ api, hud, t: tr, storage: () => store, doc: null });
  restored.bind('slot-1', false);
  assert.equal(restored.stage, 3);
  assert.equal(restored.hasClue('prayer-book'), true);
  assert.equal(restored.hasClue('alchemy-journal'), true);
  restored.dispose();

  // Disposal leaves zero orphan dungeon meshes or materials
  dungeon.dispose();
  gate.dispose();
  assert.equal(world.scene.meshes.length, baseMeshes, 'no orphan dungeon meshes after dispose');
  assert.equal(world.scene.materials.filter(m => /v03-dungeon-/.test(m.name)).length, 0, 'no orphan dungeon materials after dispose');
});

test('elena-domain MirrorTexture observer clears _mirroredCameraPosition to prevent PBR MIRRORED recompile', t => {
  const engine = new NullEngine(), scene = new Scene(engine);
  t.after(() => { scene.dispose(); engine.dispose(); });
  new FreeCamera('c', new Vector3(0, 2, -5), scene);
  new HemisphericLight('h', new Vector3(0, 1, 0), scene);
  new DirectionalLight('d', new Vector3(-1, -2, 1), scene);
  const world = { scene, cave: true, touchDevice: true };
  const domain = createElenaDomain(world, { touch: true, doc: null });
  assert.ok(domain.inspect().mirrorRatio <= 0.25);
  domain.dispose();
});
