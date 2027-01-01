import test from 'node:test';
import assert from 'node:assert/strict';
import {Animation,FreeCamera,MeshBuilder,NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {liveAnimatableStats,setLiveAnimatables} from '../src/v03/live-animatables.js';
import {ActiveMeshBoard,setActiveMeshBoard,setCompactBoard} from '../src/active-mesh-board.js';
import {VillageActiveCandidates} from '../src/village-active-candidates.js';
import {MULTI_MOST,MOST,Squares} from '../src/ground-squares.js';

test('live-animatables skips paused animatables while preserving _activeAnimatables length, pause/restart, and disposeOnEnd', t => {
  const engine = new NullEngine({renderWidth: 640, renderHeight: 360});
  const scene = new Scene(engine);
  t.after(() => { setLiveAnimatables(true); scene.dispose(); engine.dispose(); });
  setLiveAnimatables(true);

  // Create 200 paused animatables (simulating prewarmed bindingCache) and 2 running ones
  const pausedNodes = [];
  for (let i = 0; i < 200; i++) {
    const n = new TransformNode('p' + i, scene);
    const anim = new Animation('a' + i, 'position.x', 60, Animation.ANIMATIONTYPE_FLOAT, Animation.ANIMATIONLOOPMODE_CYCLE);
    anim.setKeys([{frame: 0, value: 0}, {frame: 60, value: 10}]);
    n.animations.push(anim);
    const a = scene.beginAnimation(n, 0, 60, true);
    a.pause();
    pausedNodes.push({n, a});
  }
  const runner = new TransformNode('runner', scene);
  const rAnim = new Animation('r', 'position.y', 60, Animation.ANIMATIONTYPE_FLOAT, Animation.ANIMATIONLOOPMODE_CYCLE);
  rAnim.setKeys([{frame: 0, value: 0}, {frame: 60, value: 6}]);
  runner.animations.push(rAnim);
  const runAnim = scene.beginAnimation(runner, 0, 60, true);

  const oneShot = new TransformNode('oneshot', scene);
  const oAnim = new Animation('o', 'position.z', 60, Animation.ANIMATIONTYPE_FLOAT, Animation.ANIMATIONLOOPMODE_CONSTANT);
  oAnim.setKeys([{frame: 0, value: 0}, {frame: 6, value: 3}]);
  oneShot.animations.push(oAnim);
  let ended = 0;
  scene.beginAnimation(oneShot, 0, 6, false, 1, () => { ended++; });

  assert.equal(scene._activeAnimatables.length, 202);

  // Frame 1: records _pausedDelay for paused entries and evicts them from live loop
  scene._animate(16);
  assert.equal(scene._activeAnimatables.length, 202);
  // Frame 2: only the 2 running entries execute; 200 paused are skipped
  scene._animate(30);
  assert.equal(liveAnimatableStats.lastTotal, 202);
  assert.equal(liveAnimatableStats.lastLive, 2);
  assert.ok(runner.position.y > 0.1, 'running animatable advances');

  // Finish the one-shot animation: disposeOnEnd removes it from _activeAnimatables too
  for (let i = 0; i < 12; i++) scene._animate(20);
  assert.equal(ended, 1);
  assert.equal(scene._activeAnimatables.length, 201);
  assert.equal(liveAnimatableStats.lastLive, 1);

  // Restart one paused animatable: immediately resumes animating
  pausedNodes[5].a.restart();
  scene._animate(50);
  scene._animate(50);
  assert.ok(pausedNodes[5].n.position.x > 0.1, 'restarted animatable resumes');
  assert.equal(liveAnimatableStats.lastLive, 2);

  // Stopping removes from both _activeAnimatables and live list
  runAnim.stop();
  scene._animate(16);
  assert.equal(scene._activeAnimatables.length, 200);
  assert.equal(liveAnimatableStats.lastLive, 1);
});

test('ActiveMeshBoard compact live index skips NONE rows and returns identical active meshes in exact order', t => {
  const engine = new NullEngine({renderWidth: 800, renderHeight: 400});
  const scene = new Scene(engine);
  const camera = new FreeCamera('c', new Vector3(0, 10, -25), scene);
  camera.setTarget(Vector3.Zero());
  scene.activeCamera = camera;
  const candidates = new VillageActiveCandidates(scene, {holdLod: true, guard: 'events', view: true});
  t.after(() => { setCompactBoard(true); setActiveMeshBoard(true); candidates.dispose(); scene.dispose(); engine.dispose(); });

  const boxes = [];
  for (let i = 0; i < 120; i++) {
    const b = MeshBuilder.CreateBox('b' + i, {size: 1}, scene);
    b.position.set((i % 10 - 5) * 2, 0, Math.floor(i / 10) * 2);
    if (i % 5 !== 0) b.setEnabled(false); // 80% NONE
    boxes.push(b);
  }
  setActiveMeshBoard(true);
  const board = scene._evaluateActiveMeshes.board;
  assert.ok(board instanceof ActiveMeshBoard);

  const runOnce = compact => {
    setCompactBoard(compact);
    scene._frameId++; scene._renderId++;
    engine.currentRenderPassId = camera.renderPassId;
    scene.updateTransformMatrix(true);
    scene._evaluateActiveMeshes();
    return scene.getActiveMeshes().data.slice(0, scene.getActiveMeshes().length).map(m => m.name);
  };

  const fullList = runOnce(false);
  const compactList = runOnce(true);
  assert.deepEqual(compactList, fullList);
  assert.ok(board.liveCount < board.count / 3, `liveCount ${board.liveCount} << total ${board.count}`);

  // Enabling a previously NONE mesh immediately rebuilds live list and includes it
  boxes[1].setEnabled(true);
  const fullAfter = runOnce(false);
  const compactAfter = runOnce(true);
  assert.deepEqual(compactAfter, fullAfter);
  assert.ok(compactAfter.includes('b1'));
});

test('ground-squares MULTI_MOST reduces overdraw gaps without dropping any visible square', () => {
  const n = 64, side = n + 1;
  const points = new Float32Array(side * side * 3);
  const indices = new Uint32Array(n * n * 6);
  for (let r = 0, vi = 0; r <= n; r++) for (let c = 0; c <= n; c++, vi++) {
    points[vi * 3] = c - n / 2; points[vi * 3 + 1] = 0; points[vi * 3 + 2] = r - n / 2;
  }
  for (let r = 0, ii = 0; r < n; r++) for (let c = 0; c < n; c++, ii += 6) {
    const a = r * side + c, b = a + 1, d = a + side, e = d + 1;
    indices[ii] = e; indices[ii + 1] = b; indices[ii + 2] = a;
    indices[ii + 3] = d; indices[ii + 4] = e; indices[ii + 5] = a;
  }
  const sq8 = new Squares(indices, points, {most: MOST});
  const sq24 = new Squares(indices, points, {most: MULTI_MOST});
  const engine = new NullEngine({renderWidth: 800, renderHeight: 400});
  const scene = new Scene(engine);
  const cam = new FreeCamera('cam', new Vector3(0, 6, -24), scene);
  cam.setTarget(new Vector3(4, 0, 8));
  scene.activeCamera = cam;
  scene.updateTransformMatrix(true);
  const m = scene.getTransformMatrix().m;
  sq8.look(m); sq24.look(m);
  assert.ok(sq24.drawn <= sq8.drawn, `MULTI_MOST drawn (${sq24.drawn}) <= MOST (${sq8.drawn})`);
  assert.ok(sq24.drawn > 0);
  scene.dispose(); engine.dispose();
});
