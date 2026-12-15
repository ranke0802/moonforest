import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera, NullEngine, Scene, Vector3} from '@babylonjs/core';
import {
  OUTDOOR_CAMERA_PADDING,
  OUTDOOR_MAX_BETA_LIFT,
  OutdoorCameraGuard,
  outdoorReadableCamera,
  outdoorTerrainBlocked,
} from '../src/outdoor-camera-guard.js';
import {createGreatPlainsTerrain} from '../src/great-plains-terrain.js';

function makeOutdoorWorld(tCtx, terrain, {gameplayV03 = true, cave = false} = {}) {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const camera = new ArcRotateCamera('cam', 0, 1.38, 6.5, new Vector3(0, 1.6, 0), scene);
  camera.minZ = 0.2;
  scene.activeCamera = camera;
  tCtx.after(() => {
    scene.dispose();
    engine.dispose();
  });
  return {scene, camera, terrain, gameplayV03, cave};
}

test('outdoorReadableCamera preserves full radius on flat ground, lifts beta on gentle slopes, and pulls radius on steep cliffs', () => {
  const flat = {heightAt: () => 0};
  const base = new Vector3(0, 1.6, 0);
  const flatRes = outdoorReadableCamera(flat, base, 0, 1.38, 6.5);
  assert.equal(flatRes.reason, 'requested');
  assert.equal(flatRes.radius, 6.5);
  assert.equal(flatRes.beta, 1.38);

  // Gentle uphill slope in +X (alpha = 0 places camera eye at +X)
  const gentleSlope = {heightAt: (x) => Math.max(0, x * 0.34)};
  const gentleRes = outdoorReadableCamera(gentleSlope, base, 0, 1.48, 6.0);
  assert.equal(gentleRes.reason, 'slope-lift', 'gentle slope lifts pitch rather than snapping zoom inward');
  assert.equal(gentleRes.radius, 6.0, 'full requested radius preserved on gentle slope');
  assert.ok(gentleRes.beta < 1.48 && gentleRes.beta >= 1.48 - OUTDOOR_MAX_BETA_LIFT - 1e-4);
  const gEyeX = base.x + Math.sin(gentleRes.beta) * gentleRes.radius;
  const gEyeY = base.y + Math.cos(gentleRes.beta) * gentleRes.radius;
  assert.equal(outdoorTerrainBlocked(gentleSlope, gEyeX, gEyeY, 0, OUTDOOR_CAMERA_PADDING - 0.02), false);

  // Steep hill / cliff rising abruptly in +X
  const steepHill = {heightAt: (x) => Math.max(0, (x - 1.2) * 1.45)};
  const steepRes = outdoorReadableCamera(steepHill, base, 0, 1.45, 7.0);
  assert.ok(steepRes.reason === 'slope-hybrid' || steepRes.reason === 'slope-pull');
  assert.ok(steepRes.radius < 7.0, 'steep slope pulls camera inward to prevent ground clipping');
  const sEyeX = base.x + Math.sin(steepRes.beta) * steepRes.radius;
  const sEyeY = base.y + Math.cos(steepRes.beta) * steepRes.radius;
  assert.equal(outdoorTerrainBlocked(steepHill, sEyeX, sEyeY, 0, OUTDOOR_CAMERA_PADDING - 0.02), false);
});

test('OutdoorCameraGuard snaps above terrain on first frame, eases smoothly on exit, restores camera in endFrame, and stays off on 0.2/cave/cutscene/1st-person', (tCtx) => {
  const steepHill = {heightAt: (x) => Math.max(0, (x - 1.0) * 1.35)};
  const world = makeOutdoorWorld(tCtx, steepHill, {gameplayV03: true, cave: false});
  const guard = new OutdoorCameraGuard(world);
  tCtx.after(() => guard.dispose());

  // Rotate directly into the steep slope (+X) with low pitch (beta = 1.52)
  world.camera.alpha = 0;
  world.camera.beta = 1.52;
  world.camera.radius = 6.8;
  world.camera.setTarget(new Vector3(0, 1.6, 0));
  guard.follow(new Vector3(0, 1.6, 0), 0.016, {exact: false, bodyScale: 1});

  const applied = guard.beginFrame();
  assert.equal(applied, true, 'guard activates immediately on sloped terrain');
  assert.equal(guard.applied, true);
  // First-frame eye must already be cleanly above terrain (zero 1-frame ground penetration)
  const eye = world.camera.globalPosition;
  const groundUnderEye = steepHill.heightAt(eye.x, eye.z);
  assert.ok(eye.y >= groundUnderEye + OUTDOOR_CAMERA_PADDING - 0.05, `eye.y (${eye.y.toFixed(2)}) must stay above terrain (${groundUnderEye.toFixed(2)}) + padding`);
  assert.ok(world.camera.radius < 6.8 || world.camera.beta < 1.52);

  // endFrame restores exact user-requested radius/beta/target
  guard.endFrame();
  assert.equal(guard.applied, false);
  assert.equal(world.camera.radius, 6.8);
  assert.equal(world.camera.beta, 1.52);

  // Rotating away from the hill (-X = flat ground) eases smoothly back instead of popping
  world.camera.alpha = Math.PI;
  guard.follow(new Vector3(0, 1.6, 0), 0.016, {exact: false, bodyScale: 1});
  guard.beginFrame();
  const midRadius = world.camera.radius;
  guard.endFrame();
  assert.ok(midRadius < 6.8, 'recovery eases smoothly back toward requested radius');
  for (let i = 0; i < 60; i++) {
    guard.follow(new Vector3(0, 1.6, 0), 0.033, {exact: false, bodyScale: 1});
    guard.beginFrame();
    guard.endFrame();
  }
  assert.ok(guard.inspect().effectiveRadius >= 6.79, 'recovers fully back to requested radius on flat ground');

  // Strict isolation gates: 0.2, cave, scripted exact cutscene, and 1st-person view
  world.camera.alpha = 0;
  world.gameplayV03 = false;
  guard.follow(new Vector3(0, 1.6, 0), 0.016);
  assert.equal(guard.beginFrame(), false, '0.2 stays completely untouched');

  world.gameplayV03 = true;
  world.cave = true;
  assert.equal(guard.beginFrame(), false, 'cave remains owned by CaveCameraGuard');

  world.cave = false;
  guard.follow(new Vector3(0, 1.6, 0), 0.016, {exact: true});
  assert.equal(guard.beginFrame(), false, 'scripted cutscene exact shot stays untouched');

  guard.follow(new Vector3(0, 1.6, 0), 0.016, {exact: false});
  world.camera.metadata = {moonforestFirstPerson: true};
  assert.equal(guard.beginFrame(), false, '1st-person mode stays untouched');
});

test('OutdoorCameraGuard keeps camera above real Great Plains sloped hill across full 360 orbit', (tCtx) => {
  const terrain = createGreatPlainsTerrain();
  const world = makeOutdoorWorld(tCtx, terrain, {gameplayV03: true, cave: false});
  const guard = new OutdoorCameraGuard(world);
  tCtx.after(() => guard.dispose());

  // Stand on the Great Plains hillside slope where low-angle orbit previously clipped underground
  const px = 22, pz = 6;
  const py = terrain.heightAt(px, pz) + 1.55;
  for (let i = 0; i < 24; i++) {
    const alpha = (i / 24) * Math.PI * 2;
    world.camera.alpha = alpha;
    world.camera.beta = 1.50;
    world.camera.radius = 6.2;
    world.camera.setTarget(new Vector3(px, py, pz));
    guard.follow(new Vector3(px, py, pz), 0.016, {exact: false, bodyScale: 1});
    guard.beginFrame();
    world.camera.getViewMatrix(true);
    const eye = world.camera.globalPosition;
    const h = terrain.heightAt(eye.x, eye.z);
    assert.ok(eye.y >= h + 0.30, `orbit angle ${alpha.toFixed(2)} eye.y=${eye.y.toFixed(2)} clipped below hill h=${h.toFixed(2)}`);
    guard.endFrame();
  }
});
