import test from 'node:test';
import assert from 'node:assert/strict';
import {FreeCamera, NullEngine, Scene, TransformNode, Vector3, VertexBuffer} from '@babylonjs/core';
import {createFootDust} from '../src/v03/foot-dust.js';
import {setupAccessibility, disposeAccessibility} from '../src/v03/accessibility.js';

function setup(t, reduced = false) {
  const engine = new NullEngine(), scene = new Scene(engine);
  const camera = new FreeCamera('camera', new Vector3(0, 1.8, -5), scene);
  camera.setTarget(new Vector3(0, .5, 0));
  const actor = new TransformNode('warrior', scene);
  const preference = new EventTarget();
  preference.matches = reduced;
  const view = {matchMedia(query) { assert.equal(query, '(prefers-reduced-motion: reduce)'); return preference; }};
  setupAccessibility({doc: {documentElement: {dataset: {}, style: {setProperty() {}, removeProperty() {}}}}, view});
  const dust = createFootDust(actor);
  const mesh = scene.getMeshByName('v03-foot-dust');
  t.after(() => { dust.dispose(); scene.dispose(); engine.dispose(); disposeAccessibility(); });
  return {
    engine, scene, actor, dust, mesh,
    setReduced(matches) {
      preference.matches = matches;
      preference.dispatchEvent(Object.assign(new Event('change'), {matches}));
    },
  };
}

async function waitReady(dust, mesh) {
  const deadline = performance.now() + 2000;
  while (!mesh.isEnabled(false) && performance.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 10));
    dust.update(.016, .6);
  }
  assert.equal(mesh.isEnabled(false), true, 'prepared foot dust shader draws while running');
}

test('warrior foot dust uses one static draw while running, zero at rest, and frees resources on dispose', async t => {
  const {dust, mesh, engine, scene, actor} = setup(t);
  assert.equal(mesh.parent, actor);
  assert.equal(mesh.isEnabled(), false);
  assert.equal(mesh.isPickable, false);
  assert.equal(mesh.material.disableDepthWrite, true);
  assert.equal(mesh.material.getActiveTextures().length, 0);
  assert.equal(mesh.getTotalVertices(), 42);
  assert.equal(mesh.getTotalIndices() / 3, 36);
  assert.equal(mesh.subMeshes.length, 1);
  const buffer = mesh.getVertexBuffer(VertexBuffer.PositionKind);
  assert.equal(buffer.isUpdatable(), false);

  const draws = t.mock.method(engine, 'drawElementsType');
  dust.update(1 / 60, 0);
  scene.render();
  assert.equal(draws.mock.callCount(), 0);

  await waitReady(dust, mesh);
  await scene.whenReadyAsync();
  scene.render();
  assert.equal(draws.mock.callCount(), 1);
  for (let i = 0; i < 15; i++) dust.update(1 / 60, .85, {cave: i > 7});
  assert.equal(mesh.getVertexBuffer(VertexBuffer.PositionKind), buffer);

  // Stopping decays smoothly to zero draws.
  for (let i = 0; i < 60; i++) dust.update(1 / 60, 0);
  assert.equal(mesh.isEnabled(false), false);
  scene.render();
  assert.equal(draws.mock.callCount(), 1);

  const material = mesh.material;
  dust.dispose();
  dust.update(1 / 60, 1);
  assert.equal(scene.meshes.includes(mesh), false);
  assert.equal(scene.materials.includes(material), false);
});

test('reduced motion disables warrior foot dust immediately and actor disposal releases it', async t => {
  const {dust, mesh, actor, scene, setReduced} = setup(t, true);
  dust.update(.016, 1);
  assert.equal(mesh.isEnabled(), false);
  setReduced(false);
  await waitReady(dust, mesh);
  setReduced(true);
  assert.equal(mesh.isEnabled(), false);
  const material = mesh.material;
  actor.dispose();
  setReduced(false);
  dust.update(.016, 1);
  assert.equal(mesh.isDisposed(), true);
  assert.equal(scene.materials.includes(material), false);
});
