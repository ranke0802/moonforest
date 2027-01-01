import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Bone, FreeCamera, Matrix, MeshBuilder, NullEngine, Scene, Skeleton,
  StandardMaterial, TransformNode, Vector3, VertexBuffer,
} from '@babylonjs/core';
import {singleWorldCounts, singleWorldOn, setSingleWorld, resetSingleWorldCounts} from '../src/v03/single-world-fast.js';
import {VillageVisibility, isBackdropReplacedTree} from '../src/village-visibility.js';
import {VillageOutlines} from '../src/village-outlines.js';
import {VillageActiveCandidates} from '../src/village-active-candidates.js';
import {ActiveMeshBoard, setActiveMeshBoard} from '../src/active-mesh-board.js';
import {createStarfallAura, AURA_NAME_PREFIX} from '../src/v03/starfall-aura.js';
import {createLevelUpFx} from '../src/v03/levelup-fx.js';
import {setLook} from '../src/v03/look/options.js';

function makeWorld(scene, camera, overrides = {}) {
  return {
    scene, camera, edition: 'moonforest-0.4', mapId: 'village', gameplayV03: true, touchDevice: false,
    look: { parts: [] },
    shadows: { addShadowCaster() {}, removeShadowCaster() {} },
    lighting: { shadowsActive: true },
    ...overrides,
  };
}

function makeRecord(scene, { id, asset, kind, x = 0, z = 0, unseen = false, meshCount = 1 }) {
  const root = new TransformNode(id, scene);
  root.position.set(x, 0, z);
  const src = MeshBuilder.CreateBox(`${id}-src`, { size: 1 }, scene);
  src.material = new StandardMaterial(`${id}-mat`, scene);
  src.isVisible = false;
  const meshes = [];
  for (let i = 0; i < meshCount; i++) {
    const inst = src.createInstance(`${id}-inst-${i}`);
    inst.parent = root;
    inst.computeWorldMatrix(true);
    inst.freezeWorldMatrix();
    meshes.push(inst);
  }
  const min = new Vector3(x - 1, 0, z - 1), max = new Vector3(x + 1, 3, z + 1);
  return {
    root, meshes, min, max,
    placement: { id, asset, kind, x, z, scale: 1, yaw: 0 },
    ...(unseen ? { unseen: true } : {}),
  };
}

test('singleworld toggle default and setSingleWorld roundtrip', () => {
  const prev = singleWorldOn();
  try {
    assert.equal(prev, true);
    setSingleWorld(false);
    assert.equal(singleWorldOn(), false);
    setSingleWorld(true);
    assert.equal(singleWorldOn(), true);
  } finally {
    setSingleWorld(prev);
  }
});

test('6C: VillageVisibility.shadowCandidates skips unseen trees/bushes in new look, keeps rocks & visible props, restores when off', () => {
  const engine = new NullEngine(), scene = new Scene(engine);
  const camera = new FreeCamera('cam', new Vector3(0, 5, -10), scene);
  const prevSW = singleWorldOn();
  setLook(true);
  setSingleWorld(true);
  resetSingleWorldCounts();
  try {
    const world = makeWorld(scene, camera);
    const tree = makeRecord(scene, { id: 'tree-1', asset: 'tree-01-round-oak', kind: 'tree', x: 5, z: 5, unseen: true });
    const bush = makeRecord(scene, { id: 'bush-1', asset: 'bush', kind: 'shrub', x: 6, z: 5, unseen: true });
    const rock = makeRecord(scene, { id: 'rock-1', asset: 'rock-01-mossy-boulder', kind: 'rock', x: 7, z: 5, unseen: true });
    const house = makeRecord(scene, { id: 'house-1', asset: 'house-a', kind: 'building', x: 8, z: 5, unseen: false });
    const vis = new VillageVisibility(world, [tree, bush, rock, house], { touch: true });

    const cands = vis.shadowCandidates(new Vector3(5, 0, 5));
    assert.equal(cands.includes(tree), false, 'unseen tree skipped from shadow candidates');
    assert.equal(cands.includes(bush), false, 'unseen bush skipped from shadow candidates');
    assert.equal(cands.includes(rock), true, 'unseen rock KEEPS real Babylon shadow');
    assert.equal(cands.includes(house), true, 'visible building keeps real shadow');
    assert.ok(singleWorldCounts.shadowsSkipped >= 2);

    // Turning ?fast-singleworld=0 restores legacy shadow candidates
    setSingleWorld(false);
    const candsOff = vis.shadowCandidates(new Vector3(5, 0, 5));
    assert.equal(candsOff.includes(tree), true);
    assert.equal(candsOff.includes(bush), true);
    assert.equal(candsOff.includes(rock), true);
    assert.equal(candsOff.includes(house), true);

    // Turning look off while singleworld is on also restores legacy trees/bushes
    setSingleWorld(true);
    setLook(false);
    const candsOldLook = vis.shadowCandidates(new Vector3(5, 0, 5));
    assert.equal(candsOldLook.includes(tree), true);
    assert.equal(candsOldLook.includes(bush), true);
    vis.dispose();
  } finally {
    setSingleWorld(prevSW);
    setLook(true);
    scene.dispose();
    engine.dispose();
  }
});

test('6D: VillageOutlines skips unseen entries when singleworld + new look are active, keeps visible buildings', () => {
  const engine = new NullEngine(), scene = new Scene(engine);
  const camera = new FreeCamera('cam', new Vector3(0, 2, -6), scene);
  camera.setTarget(new Vector3(0, 1, 5));
  scene.activeCamera = camera;
  const prevSW = singleWorldOn();
  setLook(true);
  setSingleWorld(true);
  try {
    const world = makeWorld(scene, camera);
    const stats = {};
    const unseenTree = makeRecord(scene, { id: 'tree-u', asset: 'tree-01-round-oak', kind: 'tree', x: 0, z: 4, unseen: true });
    const house = makeRecord(scene, { id: 'house-v', asset: 'house-a', kind: 'building', x: 0, z: 4, unseen: false });
    const outlines = new VillageOutlines(world, [unseenTree, house], stats, { minimumCoverage: 0 });
    outlines.update(1000);
    assert.equal(outlines.selectedMeshes.has(unseenTree.meshes[0]), false, 'unseen tree never steals outline slot');
    assert.equal(outlines.selectedMeshes.has(house.meshes[0]), true, 'visible building keeps outline');

    setSingleWorld(false);
    outlines.next = 0;
    outlines.update(2000);
    assert.equal(outlines.selectedMeshes.has(unseenTree.meshes[0]), true, '?fast-singleworld=0 restores legacy behavior');
    outlines.dispose();
  } finally {
    setSingleWorld(prevSW);
    setLook(true);
    scene.dispose();
    engine.dispose();
  }
});

test('6E: ActiveMeshBoard classifies layerMask===0 static instances as NONE and restores STILL when unveiled', () => {
  const engine = new NullEngine(), scene = new Scene(engine);
  const camera = new FreeCamera('cam', new Vector3(0, 2, -10), scene);
  camera.setTarget(Vector3.Zero());
  scene.activeCamera = camera;
  const prevSW = singleWorldOn();
  setSingleWorld(true);
  setActiveMeshBoard(true);
  resetSingleWorldCounts();
  try {
    const candidates = new VillageActiveCandidates(scene, { holdLod: true, guard: 'events', view: true });
    const src = MeshBuilder.CreateBox('rock-src', { size: 1 }, scene);
    src.material = new StandardMaterial('rock-mat', scene);
    const inst = src.createInstance('rock-inst');
    inst.computeWorldMatrix(true);
    inst.freezeWorldMatrix();
    candidates.add(inst);

    scene.render();
    const board = candidates.board;
    assert.ok(board instanceof ActiveMeshBoard);
    assert.equal(board.kinds.still, 1, 'visible rock starts as STILL');

    // Veiling rock via layerMask=0 (ground-stones.js) moves it straight to NONE
    inst.layerMask = 0;
    scene.render();
    assert.equal(board.kinds.still, 0, 'layerMask===0 rock drops out of STILL');
    assert.ok(singleWorldCounts.boardLayerZero >= 1);

    // Restoring layerMask promotes it back to STILL on the very next render
    inst.layerMask = 0x0fffffff;
    scene.render();
    assert.equal(board.kinds.still, 1, 'unveiled rock immediately returns to STILL');
    candidates.dispose();
  } finally {
    setSingleWorld(prevSW);
    scene.dispose();
    engine.dispose();
  }
});

test('6F: StarfallAura and LevelUpFx defer cloning old warrior while rikaNewPending and rebind to New Rika', async () => {
  const engine = new NullEngine(), scene = new Scene(engine);
  new FreeCamera('cam', new Vector3(0, 1.5, -4), scene);
  const prevSW = singleWorldOn();
  setSingleWorld(true);
  resetSingleWorldCounts();
  try {
    const root = new TransformNode('player', scene);
    const paint = new StandardMaterial('paint', scene);
    const skel = new Skeleton('old', 'old', scene);
    new Bone('hips', skel, null, Matrix.Identity());
    const oldBody = MeshBuilder.CreateSphere('Warrior_Body_primitive0', { segments: 24 }, scene);
    oldBody.parent = root; oldBody.material = paint; oldBody.skeleton = skel;
    const n = oldBody.getTotalVertices();
    oldBody.setVerticesData(VertexBuffer.MatricesIndicesKind, new Float32Array(n * 4));
    oldBody.setVerticesData(VertexBuffer.MatricesWeightsKind, new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)));

    const newSkel = new Skeleton('rika', 'rika', scene);
    new Bone('hips', newSkel, null, Matrix.Identity());
    const newBody = MeshBuilder.CreateSphere('Rika_Body', { segments: 24 }, scene);
    newBody.material = paint; newBody.skeleton = newSkel;
    const nn = newBody.getTotalVertices();
    newBody.setVerticesData(VertexBuffer.MatricesIndicesKind, new Float32Array(nn * 4));
    newBody.setVerticesData(VertexBuffer.MatricesWeightsKind, new Float32Array(nn * 4).map((_, i) => (i % 4 ? 0 : 1)));

    root.metadata = { rikaNewPending: true };
    const aura = createStarfallAura({ scene });
    const lv = createLevelUpFx({ scene });

    // While New Rika is loading, neither Starfall nor LevelUp clones hidden old warrior meshes
    assert.equal(aura.bind(root), null);
    assert.equal(lv.bind(root), null);
    assert.equal(aura.shells.length, 0);
    assert.equal(lv.aura.shells.length, 0);
    assert.equal(lv.needsRebind(root), false);
    assert.ok(singleWorldCounts.auraDeferred >= 2);

    // Once New Rika attaches, needsRebind turns true and binding targets ONLY New Rika skins
    root.metadata = { rikaNewPending: false, rikaNew: { skins: [newBody] } };
    assert.equal(lv.needsRebind(root), true);
    await aura.bind(root);
    await lv.bind(root);
    assert.deepEqual(aura.shells.map(s => s.name), [AURA_NAME_PREFIX + 'Rika_Body']);
    assert.deepEqual(lv.aura.shells.map(s => s.name), [AURA_NAME_PREFIX + 'Rika_Body']);
    assert.equal(lv.needsRebind(root), false);
    assert.ok(singleWorldCounts.auraRebound >= 2);

    aura.dispose();
    lv.dispose();
  } finally {
    setSingleWorld(prevSW);
    scene.dispose();
    engine.dispose();
  }
});

test('6A: isBackdropReplacedTree detects village perimeter trees eligible for noMesh skip', () => {
  const world = { gameplayV03: true, mapId: 'village', villageOverview: false };
  assert.equal(isBackdropReplacedTree(world, { id: 'outer-1', kind: 'tree', asset: 'tree-01-round-oak', x: 70, z: 0 }), true);
  assert.equal(isBackdropReplacedTree(world, { id: 'inner-1', kind: 'tree', asset: 'tree-01-round-oak', x: 20, z: 10 }), false);
  assert.equal(isBackdropReplacedTree(world, { id: 'gate-1', kind: 'tree', asset: 'tree-01-round-oak', x: 10, z: 60 }), false);
});
