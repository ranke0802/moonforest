import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NullEngine, Scene, FreeCamera, Vector3, TransformNode, MeshBuilder, PBRMaterial } from '@babylonjs/core';
import { RETIRED_MANIFESTS, editionScan } from '../scripts/edition-deployment.mjs';
import { BossModelLibrary } from '../src/boss-models.js';
import { BossBattle } from '../src/boss-battle.js';
import { VillageOutlines } from '../src/village-outlines.js';
import { safeQueryBounds } from '../src/village-occlusion.js';
import { ADAPTIVE_LEVELS } from '../src/adaptive-performance.js';
import { CAST_ENTRIES, VIVIAN_CAST } from '../src/v03/cast-catalog.js';

const assets = new URL('../public/assets/', import.meta.url);
const json = name => JSON.parse(readFileSync(new URL(name, assets), 'utf8'));

test('dead manifests and >2048 outskirts / 4K village-approach files are excluded from 0.3 edition scan', () => {
  for (const name of ['audio-creatures-r1.json', 'npc-moonforest-tripo-blacksmith.json']) {
    assert.ok(RETIRED_MANIFESTS.includes(name), name);
  }
  assert.equal(CAST_ENTRIES.some(e => e.assetId === 'moonforest-tripo-blacksmith'), false);
  // The village's two guards wear it since 2026-12-24 (militia).
  assert.ok(CAST_ENTRIES.some(e => e.assetId === 'moonforest-tripo-vigilante'));
  assert.equal(VIVIAN_CAST.look.toon, true);

  const gp = editionScan('great-plains.json', json('great-plains.json'));
  const gpStr = JSON.stringify(gp);
  assert.equal(gpStr.includes('df3020b42f478be68e9b079e117b51aaede96720eda78391fac3e7f1d7c03041.ktx2'), false);
  assert.equal(gpStr.includes('bc70ff9e9c809de821a746d2d364643ff29043ebbe236a20d5e520c81af94aa6.gltf'), false);

  const outskirts = json('village-plains-outskirts.json');
  const scannedOutskirts = editionScan('village-plains-outskirts.json', outskirts);
  assert.ok(scannedOutskirts.resources.length < outskirts.resources.length, 'dropped wide highTextures from outskirts top-level resources');
});

test('BossModelLibrary tracks borrow count and BossBattle releases idle alpha-wolf when off plains', () => {
  const lib = new BossModelLibrary({ isDisposed: false }, 'alpha-wolf');
  let disposed = 0;
  lib.container = { meshes: [], dispose() { disposed++; } };
  lib.pending = Promise.resolve();
  lib.borrow();
  assert.equal(lib.release(), false, 'borrowed library cannot be released');
  assert.equal(disposed, 0);
  lib.unborrow();
  const battle = Object.create(BossBattle.prototype);
  Object.assign(battle, {
    world: { gameplayV03: true, plains: false, cave: false },
    wolfPool: [],
    wolfModels: lib,
    elenaPool: [],
    mourningPool: [],
    elenaModels: new BossModelLibrary({ isDisposed: false }, 'elena'),
    mourningModels: new BossModelLibrary({ isDisposed: false }, 'mourning-elena'),
  });
  const res = battle.releaseIdleV03Models();
  assert.deepEqual(res, { encounters: 0, libraries: 1 });
  assert.equal(disposed, 1);
  assert.equal(lib.container, null);
});

test('non-cave VillageOutlines skips cave cutaway/fog shader code and update early-outs when suspended', t => {
  const engine = new NullEngine(), scene = new Scene(engine);
  const camera = new FreeCamera('c', new Vector3(0, 2, -5), scene);
  t.after(() => { scene.dispose(); engine.dispose(); });
  const outdoor = new VillageOutlines({ scene, camera, touchDevice: true, cave: false }, [], {});
  assert.equal(outdoor.material.shaderPath.fragmentSource.includes('caveFogHidesInk'), false);
  assert.equal(outdoor.material.shaderPath.fragmentSource.includes('caveForegroundCutaway'), false);
  outdoor.suspended = true;
  const prevNext = outdoor.next;
  outdoor.update(prevNext + 1000);
  assert.equal(outdoor.next, prevNext, 'suspended outline skips update work');
  outdoor.dispose();

  const cave = new VillageOutlines({ scene, camera, touchDevice: true, cave: true }, [], {});
  assert.equal(cave.material.shaderPath.fragmentSource.includes('caveFogHidesInk'), true);
  cave.dispose();
});

test('safeQueryBounds scalar check and adaptive Lv4-6 detailRange match expected bounds', () => {
  const min = { x: 0, y: 0, z: 0 }, max = { x: 2, y: 2, z: 2 };
  const near = { normal: { x: 0, y: 0, z: 1 }, d: 5 };
  assert.equal(safeQueryBounds(min, max, { x: 1, y: 1, z: 1 }, near), false);
  assert.equal(safeQueryBounds(min, max, { x: 0, y: 0, z: -5 }, near), true);
  assert.deepEqual(ADAPTIVE_LEVELS.slice(4).map(l => l.detailRange), [45, 40, 35]);
});
