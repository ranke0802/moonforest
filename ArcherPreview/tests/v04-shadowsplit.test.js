import test from 'node:test';
import assert from 'node:assert/strict';
import {DirectionalLight,FreeCamera,HemisphericLight,MeshBuilder,NullEngine,Scene,ShadowGenerator,StandardMaterial,Vector3} from '@babylonjs/core';
import {SceneLighting,installShadowCasterCulling,setShadowSplit} from '../src/scene-lighting.js';
import {StillCasters,markStaticShadowCaster,setIosShadowBlit,setStaticShadowSplit,staticShadowCacheAllowed} from '../src/static-shadow-cache.js';
import {setCasterTable} from '../src/shadow-caster-table.js';
import {VillageActiveCandidates} from '../src/village-active-candidates.js';

test('shadowsplit filters hidden/disabled dynamic casters in both partition and CasterTable identically', t => {
  const engine = new NullEngine({renderWidth: 800, renderHeight: 400});
  const scene = new Scene(engine);
  const camera = new FreeCamera('cam', new Vector3(0, 20, -30), scene);
  camera.setTarget(Vector3.Zero());
  scene.activeCamera = camera;
  const candidates = new VillageActiveCandidates(scene, {holdLod: true, guard: 'events', view: true});
  const mat = new StandardMaterial('m', scene);
  const map = {renderList: []};

  const visActor = MeshBuilder.CreateBox('visActor', {size: 1}, scene);
  visActor.material = mat; visActor.skeleton = {bones: [], prepare() {}};
  const hiddenActor = MeshBuilder.CreateBox('hiddenActor', {size: 1}, scene);
  hiddenActor.material = mat; hiddenActor.skeleton = {bones: [], prepare() {}}; hiddenActor.isVisible = false;
  const disabledActor = MeshBuilder.CreateBox('disabledActor', {size: 1}, scene);
  disabledActor.material = mat; disabledActor.skeleton = {bones: [], prepare() {}}; disabledActor.setEnabled(false);
  const staticBox = MeshBuilder.CreateBox('staticBox', {size: 2}, scene);
  staticBox.material = mat; staticBox.computeWorldMatrix(true); staticBox.freezeWorldMatrix();
  markStaticShadowCaster(staticBox);

  map.renderList.push(staticBox, visActor, hiddenActor, disabledActor);
  const lighting = {
    scene, gameplayV03: true,
    key: {direction: new Vector3(0.65, -1, -0.45), shadowFrustumSize: 56},
    focus: Vector3.Zero(),
    staticShadows: {active: true, levels: 0, readyFor: () => true, waiting: []},
  };
  const shadows = {getShadowMap: () => map};
  installShadowCasterCulling(shadows, lighting);

  t.after(() => {
    setShadowSplit(true); setCasterTable(true);
    visActor.skeleton = hiddenActor.skeleton = disabledActor.skeleton = null;
    candidates.dispose(); scene.dispose(); engine.dispose();
  });

  // With shadowSplit ON: hidden and disabled actors are excluded from both dynamics and collect()
  setShadowSplit(true);
  scene._frameId++;
  setCasterTable(true);
  const tblOn = lighting.shadowCasterLists();
  assert.deepEqual(tblOn.dynamics.map(m => m.name), ['visActor']);
  assert.deepEqual(tblOn.statics.map(m => m.name), ['staticBox']);

  setCasterTable(false);
  scene._frameId++;
  const partOn = lighting.shadowCasterLists();
  assert.deepEqual(partOn.dynamics.map(m => m.name), ['visActor']);
  assert.deepEqual(partOn.statics.map(m => m.name), ['staticBox']);

  // With shadowSplit OFF (?fast-shadowsplit=0): legacy behavior restores hidden dynamic casters in list
  setShadowSplit(false);
  scene._frameId++;
  setCasterTable(true);
  const tblOff = lighting.shadowCasterLists();
  assert.deepEqual(tblOff.dynamics.map(m => m.name), ['visActor', 'hiddenActor', 'disabledActor']);
});

test('shadowsplit reduces static shadow redraw cadence while keeping exact texel phase alignment and immediate sun-change updates', t => {
  const engine = new NullEngine({renderWidth: 800, renderHeight: 400});
  const scene = new Scene(engine);
  const ambient = new HemisphericLight('a', Vector3.Up(), scene);
  const key = new DirectionalLight('k', new Vector3(0.65, -1, -0.45), scene);
  const rim = new DirectionalLight('r', Vector3.Down(), scene);
  const shadows = new ShadowGenerator(1024, key);
  const lighting = new SceneLighting(scene, {ambient, key, rim, shadows, touchDevice: true, village: true, gameplayV03: true});
  lighting.setQuality('high');
  // Simulate active static shadow cache
  lighting.staticShadows = {active: true, invalidate() {}};

  t.after(() => {
    setShadowSplit(true);
    setStaticShadowSplit(true);
    scene.dispose(); engine.dispose();
  });

  const walkMoves = enabled => {
    setShadowSplit(enabled);
    lighting.follow(Vector3.Zero(), true);
    let moves = 0;
    let prevPos = key.position.clone();
    const mapSize = shadows.getShadowMap().getSize().width;
    const probe = new Vector3(5, 0, -4);
    let prevPx = null;
    for (let i = 1; i <= 120; i++) {
      lighting.follow(new Vector3(i * 0.14, 0, i * 0.11));
      scene.incrementRenderId();
      if (!key.position.equals(prevPos)) {
        moves++;
        prevPos.copyFrom(key.position);
      }
      const proj = Vector3.TransformCoordinates(probe, shadows.getTransformMatrix());
      const px = [proj.x * mapSize / 2, proj.y * mapSize / 2];
      if (prevPx) {
        for (let a = 0; a < 2; a++) {
          const shift = px[a] - prevPx[a];
          assert.ok(Math.abs(shift - Math.round(shift)) < 0.004, `texel phase drift ${shift}`);
        }
      }
      prevPx = px;
    }
    return moves;
  };

  const legacyMoves = walkMoves(false);
  const splitMoves = walkMoves(true);
  assert.ok(splitMoves < legacyMoves, `expected fewer static shadow repositions (${splitMoves} < ${legacyMoves})`);

  // Sun angle change (e.g. season/sun height) forces immediate update
  const beforeDir = key.direction.clone();
  lighting.setSunHeight(0.6);
  assert.ok(Vector3.DistanceSquared(key.direction, beforeDir) > 1e-4);

  // StillCasters widens absorption under shadowSplit and restores defaults when off
  const sc = new StillCasters({wait: 40, most: 12, split: true});
  const m1 = {name: 'a'}, m2 = {name: 'b'};
  setStaticShadowSplit(true);
  assert.equal(sc.sort([m1], true, 0), true);
  assert.equal(sc.sort([m1, m2], false, 50), false, 'waits up to 90 frames under shadowSplit');
  assert.equal(sc.sort([m1, m2], false, 140), true, 'absorbs after 90 frames');
  setStaticShadowSplit(false);
  assert.equal(sc.sort([m1], true, 200), true);
  assert.equal(sc.sort([m1, m2], false, 201), false);
  assert.equal(sc.sort([m1, m2], false, 241), true, 'restores 40-frame wait when off');
});

test('iosshadowblit enables iOS static shadow cache only when WebGL2 blitFramebuffer is available and respects toggle', t => {
  t.after(() => setIosShadowBlit(true));
  const noGl = {isWebGPU: false, webGLVersion: 2, _features: {supportDepthStencilTexture: true}};
  const withBlit = {isWebGPU: false, webGLVersion: 2, _features: {supportDepthStencilTexture: true}, _gl: {blitFramebuffer() {}}};
  setIosShadowBlit(true);
  assert.equal(staticShadowCacheAllowed(noGl, {touch: true, v03: true, ios: true}), false, 'without _gl.blitFramebuffer iOS stays disabled');
  assert.equal(staticShadowCacheAllowed(withBlit, {touch: true, v03: true, ios: true}), true, 'with WebGL2 blitFramebuffer iOS static shadow cache enables');
  setIosShadowBlit(false);
  assert.equal(staticShadowCacheAllowed(withBlit, {touch: true, v03: true, ios: true}), false, '?fast-iosshadowblit=0 disables iOS blit cache');
});
