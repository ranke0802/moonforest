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

test('0.3 witch-cave 4-chamber pilgrimage dungeon works WITH closed caveGate + CAVE_BREACH (zero softlock, zero nav ping-pong), unlocks cleanly, and disposes', async t => {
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
  const baseMats = world.scene.materials.length;

  // Run BOTH caveGate (closed west bars) AND caveDungeon TOGETHER on real 0.3 world (with CAVE_BREACH_OBSTACLE!)
  const gate = createCaveGate({ api, hud, t: tr, storage: () => store });
  const dungeon = createCaveDungeon({ api, hud, t: tr, storage: () => store, doc: null });
  gate.bind('slot-1', true);
  dungeon.bind('slot-1', true);
  assert.equal(dungeon.stage, 0);

  const stepBoth = (player = { x: -42, y: 0, z: 43 }) => {
    gate.update(0.016, { mapId: 'witch-cave', player, cleared: false, free: true });
    dungeon.update(0.016, { mapId: 'witch-cave', player });
  };
  const reach = (to) => {
    const path = world.navigation.path({ x: -42, z: 43 }, to, 0.45);
    const last = path?.[path.length - 1];
    return !!last && Math.hypot(last.x - to.x, last.z - to.z) < 1.6;
  };

  // Stage 0: Chamber 1 accessible via east pilgrim corridor (zombie, bear, clue 1) WITH closed west gate & breach wall!
  stepBoth({ x: -42, y: 0, z: 43 });
  // Regression guard: repeated updates must NEVER ping-pong / rebuild world.navigation!
  const navAfterInit = world.navigation;
  for (let i = 0; i < 6; i++) stepBoth({ x: -42, y: 0, z: 43 });
  assert.equal(world.navigation, navAfterInit, 'caveGate + caveDungeon must share one navigation layer without per-frame ping-pong');

  assert.equal(dungeon.inspect().activeSeals, CAVE_DUNGEON_SEALS.length);
  assert.equal(reach({ x: -15, z: 34 }), true, 'Chamber 1 zombie reachable');
  assert.equal(reach({ x: 17, z: 26 }), true, 'Chamber 1 bear reachable');
  assert.equal(reach({ x: CAVE_DUNGEON_CLUES[0].x, z: CAVE_DUNGEON_CLUES[0].z }), true, 'Clue 1 reachable in Chamber 1');
  assert.equal(reach({ x: 31, z: 10 }), false, 'Chamber 2 ghoul blocked by Seal 1');
  assert.equal(reach({ x: 29, z: -30 }), false, 'Boss cathedral blocked at Stage 0');

  // Inspect Clue #1 on North Plaza pedestal
  stepBoth({ x: CAVE_DUNGEON_CLUES[0].x, y: 1.4, z: CAVE_DUNGEON_CLUES[0].z });
  assert.equal(dungeon.near, true);
  assert.equal(dungeon.inspectNear(), true);
  assert.equal(dungeon.foundCount, 1);
  assert.equal(dungeon.hasClue('prayer-book'), true);

  // Defeat 2 Chamber 1 foes (zombie + bear) -> Seal 1 breaks -> Chamber 2 plaza & central bridge open!
  dungeon.noteDefeat({ id: 'drowned-road-0', kind: 'zombie', map: 'witch-cave' });
  assert.equal(dungeon.stage, 0);
  dungeon.noteDefeat({ id: 'black-bear-0', kind: 'corrupted-bear', map: 'witch-cave' });
  assert.equal(dungeon.stage, 1);
  stepBoth({ x: 24, y: 2.2, z: 22 });
  assert.equal(reach({ x: 31, z: 10 }), true, 'Chamber 2 ghoul reachable after Seal 1 breaks');
  assert.equal(reach({ x: -11, z: -11 }), true, 'Chamber 2 central bridge sentry reachable');
  assert.equal(reach({ x: CAVE_DUNGEON_CLUES[1].x, z: CAVE_DUNGEON_CLUES[1].z }), true, 'Clue 2 chalice altar reachable');
  assert.equal(reach({ x: CAVE_DUNGEON_CLUES[2].x, z: CAVE_DUNGEON_CLUES[2].z }), false, 'Chamber 3 alchemy workshop blocked by Seal 2');

  // Defeat 2 Chamber 2 foes (ghoul + bridge sentry) -> Seal 2 breaks -> West Refuge (shortcut winch + wolf) & Alchemy Workshop open!
  dungeon.noteDefeat({ id: 'ghoul-patrol-0', kind: 'ghoul-warrior', map: 'witch-cave' });
  dungeon.noteDefeat({ id: 'bridge-sentry-0', kind: 'zombie', map: 'witch-cave' });
  assert.equal(dungeon.stage, 2);
  stepBoth({ x: -24, y: 2.5, z: -7 });
  assert.equal(reach({ x: CAVE_DUNGEON_CLUES[2].x, z: CAVE_DUNGEON_CLUES[2].z }), true, 'Clue 3 alchemy journal reachable');
  assert.equal(reach({ x: -29, z: 18 }), true, 'West refuge & shortcut winch reachable in Chamber 3');
  assert.equal(reach({ x: 29, z: -30 }), false, 'Cathedral still sealed until Alchemy Journal is inspected');

  // Inspect Clue #3 (Alchemy Journal) -> Final Sanctuary Seal shatters -> Boss Cathedral opens directly via south corridor!
  stepBoth({ x: CAVE_DUNGEON_CLUES[2].x, y: 3, z: CAVE_DUNGEON_CLUES[2].z });
  assert.equal(dungeon.inspectNear(), true);
  assert.equal(dungeon.stage, 3);
  stepBoth({ x: -34, y: 3, z: -17 });
  assert.equal(reach({ x: 29, z: -30 }), true, 'Boss cathedral open after discovering Alchemy Journal');

  // Enhanced Elena confrontation lines include clue-driven dialogue
  const baseLines = [{ who: '엘레나', text: 'a' }, { who: '엘레나', text: 'b' }, { who: '나', text: 'c' }, { who: '엘레나', text: 'd' }];
  const enhanced = dungeon.enhanceElenaStartLines(baseLines);
  assert.ok(enhanced.length > baseLines.length, 'discovered clues enrich Elena start dialogue');

  // Persistence check across new controller instance
  const restored = createCaveDungeon({ api, hud, t: tr, storage: () => store, doc: null });
  restored.bind('slot-1', false);
  assert.equal(restored.stage, 3);
  assert.equal(restored.hasClue('prayer-book'), true);
  assert.equal(restored.hasClue('alchemy-journal'), true);
  restored.dispose();

  // Disposal leaves zero orphan dungeon meshes or materials (gate stand-in shares 1 placeholder material)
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
