import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Bone, Color3, FreeCamera, Matrix, MeshBuilder, NullEngine, PBRMaterial,
  Scene, Skeleton, TransformNode, Vector3, VertexBuffer,
} from '@babylonjs/core';
import {drawMergeCounts, drawMergeOn, setDrawMerge} from '../src/v03/draw-merge-fast.js';
import {joinInks, setOneInk} from '../src/v03/one-ink.js';
import {outlineMaterial} from '../src/character-outlines.js';
import {VillageOutlines} from '../src/village-outlines.js';
import {applyVillageToon} from '../src/village-toon.js';
import {prepareTreeOcclusion} from '../src/tree-occlusion.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {installSolidFade} from '../src/solid-fade.js';
import {createInk} from '../src/v03/rika-new/page/src/fur-cape/ink.js';

function skinnedPart(scene, name, skeleton, {updatablePos = false} = {}) {
  const m = MeshBuilder.CreateBox(name, {size: 1}, scene);
  const n = m.getTotalVertices();
  if (updatablePos) {
    const pos = Float32Array.from(m.getVerticesData(VertexBuffer.PositionKind));
    m.setVerticesData(VertexBuffer.PositionKind, pos, true);
  }
  const idx = new Float32Array(n * 4);
  const w = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) w[i * 4] = 1;
  m.setVerticesData(VertexBuffer.MatricesIndicesKind, idx, false);
  m.setVerticesData(VertexBuffer.MatricesWeightsKind, w, false);
  m.skeleton = skeleton;
  m.numBoneInfluencers = 4;
  m.computeBonesUsingShaders = true;
  m.metadata = {moonforestOutline: true, characterStyleGroup: 'player', outlinePixels: 0.6, outlineWidth: 0.0035};
  m.material = outlineMaterial(scene, 'painted-hero');
  m.computeWorldMatrix(true);
  return m;
}

test('drawmerge toggle enables/disables cleanly', () => {
  const prev = drawMergeOn();
  try {
    setDrawMerge(false);
    assert.equal(drawMergeOn(), false);
    setDrawMerge(true);
    assert.equal(drawMergeOn(), true);
  } finally {
    setDrawMerge(prev);
  }
});

test('5B: one-ink merges updatable battle-face head shell while jaw is at rest and falls back while jaw opens', t => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const camera = new FreeCamera('cam', new Vector3(0, 1.5, -4), scene);
  t.after(() => { setDrawMerge(true); setOneInk(true); scene.dispose(); engine.dispose(); });
  setDrawMerge(true);
  setOneInk(true);

  const skel = new Skeleton('s', 's', scene);
  new Bone('root', skel, null, Matrix.Identity());
  let jaw = 0;
  const head = skinnedPart(scene, 'rika_new_primitive0 / silhouette', skel, {updatablePos: true});
  head.metadata.mouthRest = () => !(jaw > 1e-4);
  const body = skinnedPart(scene, 'rika_new_primitive1 / silhouette', skel, {updatablePos: false});

  const beforeMerged = drawMergeCounts.rikaHeadMerged;
  const res = joinInks(scene, [head, body]);
  t.after(() => res.dispose());
  assert.equal(res.made.length, 1, 'head + body merge into 1 OneInk');
  assert.equal(drawMergeCounts.rikaHeadMerged, beforeMerged + 1);

  // At rest (jaw === 0): returns merged mesh for head, null (suppressed) for body
  scene.incrementRenderId();
  const merged = res.made[0].standFor(head, camera);
  assert.ok(merged && merged.metadata?.oneInkMesh, 'head returns merged OneInk when jaw is at rest');
  assert.equal(res.made[0].standFor(body, camera), null, 'body is suppressed into merged draw');

  // While shouting (jaw > 0): falls back to per-part rendering (undefined) so live jaw vertices show
  jaw = 0.6;
  scene.incrementRenderId();
  assert.equal(res.made[0].standFor(head, camera), undefined, 'falls back when jaw opens');
  assert.equal(res.made[0].standFor(body, camera), undefined);

  // Jaw closes again -> merged resumes
  jaw = 0;
  scene.incrementRenderId();
  assert.ok(res.made[0].standFor(head, camera)?.metadata?.oneInkMesh);

  // drawMerge off -> falls back immediately
  setDrawMerge(false);
  scene.incrementRenderId();
  assert.equal(res.made[0].standFor(head, camera), undefined);
  setDrawMerge(true);
});

test('5C: fur-cape brooch and chain ink skip beyond zero-pixel close() range and re-enable up close', t => {
  const engine = new NullEngine({renderWidth: 915, renderHeight: 412});
  const scene = new Scene(engine);
  t.after(() => { setDrawMerge(true); scene.dispose(); engine.dispose(); });
  setDrawMerge(true);

  const node = new TransformNode('cape-node', scene);
  const black = MeshBuilder.CreatePlane('black', {size: 1}, scene);
  black.setVerticesBuffer(new VertexBuffer(engine, new Float32Array(black.getTotalVertices() * 4), 'mark', false, false, 4));
  const fur = MeshBuilder.CreatePlane('fur', {size: 1}, scene);
  fur.setVerticesBuffer(new VertexBuffer(engine, new Float32Array(fur.getTotalVertices() * 4), 'mark', false, false, 4));
  fur.setVerticesBuffer(new VertexBuffer(engine, new Float32Array(fur.getTotalVertices() * 4), 'soft', false, false, 4));
  const hare = MeshBuilder.CreateBox('hare', {size: 0.1}, scene);
  const chain = MeshBuilder.CreateBox('chain', {size: 0.1}, scene);
  chain.setVerticesBuffer(new VertexBuffer(engine, new Float32Array(chain.getTotalVertices() * 2), 'mark', false, false, 2));
  const C2 = 4, R2 = 4;
  const sheet = {C2, R2, from: 2, P: new Float32Array(C2 * R2 * 3), N: new Float32Array(C2 * R2 * 3)};
  const trim = {fur: {O: new Float32Array(fur.getTotalVertices() * 3), I: [0, 1, 2], roll: 0}, ring: new Float32Array(4), sway: new Float32Array(4)};
  const pull = 'uniform mat4 world;uniform mat4 viewProjection;uniform vec3 eyeAt;uniform vec3 nape;uniform float pullMost;float pullBy(vec3 a){return 0.;}vec4 before(vec4 w,vec3 n,float b){return viewProjection*w;}\n';

  const ink = createInk({scene, node, black, fur, hare, chain, trim, sheet, pull});
  const moon = ink.meshes.find(m => m.name === 'rika-cape-hare-ink');
  const links = ink.meshes.find(m => m.name === 'rika-cape-chain-ink');
  const cloth = ink.meshes.find(m => m.name === 'rika-cape-ink');
  assert.ok(moon && links && cloth);

  const seat = Matrix.Identity();
  const nape = new Vector3(0, 1.3, 0);
  const pixel = 0.0008; // ~S23 gameplay pixel/metre

  // Gameplay distance (~5.0m): (5.0 - 0.25) * 0.0008 = 0.0038 >= 0.00285 -> moon & links skipped, cloth stays enabled
  const beforeSkips = drawMergeCounts.capeInkSkipped;
  ink.look({eye: new Vector3(0, 1.3, -5.0), nape, pixel, seat});
  assert.equal(cloth.isEnabled(), true);
  assert.equal(moon.isEnabled(), false, 'hare ink disabled when close()===0');
  assert.equal(links.isEnabled(), false, 'chain ink disabled when close()===0');
  assert.equal(drawMergeCounts.capeInkSkipped, beforeSkips + 2);

  // Close-up (~2.0m): (2.0 - 0.25) * 0.0008 = 0.0014 < 0.00285 -> re-enabled
  ink.look({eye: new Vector3(0, 1.3, -2.0), nape, pixel, seat});
  assert.equal(moon.isEnabled(), true, 'hare ink enabled in close-up');
  assert.equal(links.isEnabled(), true, 'chain ink enabled in close-up');

  // Toggle off -> stays enabled even at 5.0m
  setDrawMerge(false);
  ink.look({eye: new Vector3(0, 1.3, -5.0), nape, pixel, seat});
  assert.equal(moon.isEnabled(), true);
  assert.equal(links.isEnabled(), true);
});

test('5D: VillageOutlines 0.4 batches all outlined scenery contiguously before transparents with single material bind', async t => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  caveFogFallback(scene).getInternalTexture().isReady = true;
  engine.getCaps().instancedArrays = true;
  const solidFade = installSolidFade(scene);
  t.after(() => { setDrawMerge(true); solidFade.dispose(); scene.dispose(); engine.dispose(); });
  setDrawMerge(true);

  const camera = new FreeCamera('camera', new Vector3(0, 2, -8), scene);
  camera.setTarget(Vector3.Zero());
  const lighting = {direction: Vector3.Up(), shadowsActive: false};
  const root = new TransformNode('root', scene);
  const sources = [MeshBuilder.CreateBox('houseA', {size: 2}, scene), MeshBuilder.CreateBox('houseB', {size: 2}, scene), MeshBuilder.CreateBox('houseC', {size: 2}, scene)];
  const records = [];
  for (let i = 0; i < sources.length; i++) {
    const s = sources[i];
    s.material = new PBRMaterial('mat-' + i, scene);
    applyVillageToon([s], lighting);
    prepareTreeOcclusion([s]);
    s.isVisible = false;
    const inst = s.createInstance('inst-' + i);
    inst.parent = root;
    inst.position.x = (i - 1) * 2.5;
    inst.instancedBuffers.treeCoverage = 1;
    inst.computeWorldMatrix(true);
    records.push({root, meshes: [inst], placement: {kind: 'building'}});
  }
  const stats = {};
  const ink = new VillageOutlines({scene, camera, touchDevice: false, edition: 'moonforest-0.4'}, records, stats);
  t.after(() => ink.dispose());
  for (const s of sources) await s.material.forceCompilationAsync(s, {useInstances: true});
  await ink.prepare();

  const order = [];
  let materialBinds = 0;
  const origBind = ink.material.bind.bind(ink.material);
  ink.material.bind = function(...args) { materialBinds++; return origBind(...args); };
  for (const s of sources) {
    const proc = s._processRendering;
    s._processRendering = function(...args) {
      order.push(ink.drawing ? 'ink' : 'base');
      return proc.apply(this, args);
    };
  }

  // With drawMerge ON: all 3 bases draw first, then all 3 inks contiguously with 1 material.bind()!
  ink.next = 0;
  scene.render();
  assert.deepEqual(order, ['base', 'base', 'base', 'ink', 'ink', 'ink'], 'all base draws complete before contiguous ink batch');
  assert.equal(materialBinds, 1, 'shared ink material bound only once for 3 batched meshes');
  assert.equal(engine.getDepthWrite(), true, 'depthWrite restored after batch');

  // With drawMerge OFF: restores immediate interleaved base->ink order
  setDrawMerge(false);
  order.length = 0;
  materialBinds = 0;
  ink.next = 0;
  scene.render();
  assert.deepEqual(order, ['base', 'ink', 'base', 'ink', 'base', 'ink']);
  assert.equal(materialBinds, 3);
});
