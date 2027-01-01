import test from 'node:test';
import assert from 'node:assert/strict';
import {FreeCamera,Mesh,MeshBuilder,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {setStaticBatch,staticBatchOn,staticBatchStats} from '../src/v03/static-batch-fast.js';
import {setActiveMeshBoard} from '../src/active-mesh-board.js';
import {VillageActiveCandidates} from '../src/village-active-candidates.js';

test('staticbatch skips 0-vertex __root__ container meshes in ActiveMeshBoard while preserving real meshes and toggle-off', t => {
  const engine = new NullEngine({renderWidth: 800, renderHeight: 400});
  const scene = new Scene(engine);
  const camera = new FreeCamera('c', new Vector3(0, 8, -20), scene);
  camera.setTarget(Vector3.Zero());
  scene.activeCamera = camera;
  const candidates = new VillageActiveCandidates(scene, {holdLod: true, guard: 'events', view: true});
  t.after(() => { setStaticBatch(true); setActiveMeshBoard(true); candidates.dispose(); scene.dispose(); engine.dispose(); });

  const roots = [];
  for (let i = 0; i < 8; i++) roots.push(new Mesh('__root__', scene));
  const box = MeshBuilder.CreateBox('house', {size: 2}, scene);
  box.position.set(0, 1, 0);

  const run = enabled => {
    setStaticBatch(enabled);
    scene._evaluateActiveMeshes.board.build();
    scene._frameId++; scene._renderId++;
    engine.currentRenderPassId = camera.renderPassId;
    scene.updateTransformMatrix(true);
    scene._evaluateActiveMeshes();
    return scene.getActiveMeshes().data.slice(0, scene.getActiveMeshes().length).map(m => m.name);
  };

  const offList = run(false);
  assert.ok(offList.includes('__root__'));
  assert.ok(offList.includes('house'));

  const beforeSkip = staticBatchStats.emptyRootsSkipped;
  const onList = run(true);
  assert.equal(staticBatchOn(), true);
  assert.ok(!onList.includes('__root__'), '0-vertex __root__ meshes skipped');
  assert.ok(onList.includes('house'), 'real geometry mesh preserved');
  assert.ok(staticBatchStats.emptyRootsSkipped >= beforeSkip + 8);
});
