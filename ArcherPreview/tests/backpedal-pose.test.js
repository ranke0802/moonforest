import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NullEngine, Scene, TransformNode, Vector3 } from '@babylonjs/core';
import { BACKPEDAL, isBackpedalInput, backpedalSpeed, createBackpedalPose } from '../src/v03/backpedal-pose.js';
import { WarriorV2Controller } from '../src/warrior-v2.js';
import { readRuntimeGltf } from './helpers/read-runtime-gltf.js';
import { readMapContainer } from '../src/map-container.js';
import { configurePlayerSize, playerDimensions } from '../src/player-dimensions.js';
import { CharacterAnimator } from '../src/animation.js';

const durations = { idle: 2, run: 0.8, slash: 1.5, attack: 3, judgment: 4.33, shieldPush: 2.37, dodge: 2.46, knockdown: 1, getUp: 1 };

test('isBackpedalInput classifies PC S/S+A/S+D and mobile lower joystick cone identically', () => {
  // PC keyboard S, S+A, S+D
  assert.equal(isBackpedalInput(0, -1), true);
  assert.equal(isBackpedalInput(-Math.SQRT1_2, -Math.SQRT1_2), true);
  assert.equal(isBackpedalInput(Math.SQRT1_2, -Math.SQRT1_2), true);
  // Mobile analog joystick pulled downward (partial and full, within lower cone)
  assert.equal(isBackpedalInput(0, -0.35), true);
  assert.equal(isBackpedalInput(0.35, -0.75), true);
  assert.equal(isBackpedalInput(-0.4, -0.8), true);
  // Forward, sideways, neutral, and shallow deadzone do NOT trigger backpedal
  assert.equal(isBackpedalInput(0, 1), false);
  assert.equal(isBackpedalInput(1, 0), false);
  assert.equal(isBackpedalInput(-1, 0), false);
  assert.equal(isBackpedalInput(Math.SQRT1_2, Math.SQRT1_2), false);
  assert.equal(isBackpedalInput(0.95, -0.20), false);
  assert.equal(isBackpedalInput(0.95, -0.30), false);
  assert.equal(isBackpedalInput(0, 0), false);
});

test('WarriorV2Controller moves slowly in backpedal without spending stamina, and sprints normally when Shift is held', () => {
  const c = new WarriorV2Controller({ durations, speeds: { run: 4.4371 } });
  c.setMovementSpeed({ walk: 1.4, sprint: 1.8 });
  c.stamina = 60;

  // Forward run baseline
  const fwd = c.update(1 / 60, { x: 0, y: 1, backpedal: false });
  assert.equal(fwd.state, 'run');
  assert.equal(fwd.moving, true);
  assert.equal(fwd.backpedaling, false);
  assert.ok(fwd.speed > 5.5, `forward speed ${fwd.speed}`);

  // Slow backpedal (PC S or mobile joystick down)
  const staminaBefore = c.stamina;
  const back = c.update(0.5, { x: 0, y: -1, backpedal: true });
  assert.equal(back.state, 'idle', 'uses calm idle upper body instead of Run_03 sprint arms');
  assert.equal(back.moving, true);
  assert.equal(back.backpedaling, true);
  assert.ok(back.speed > 1.5 && back.speed < 2.3, `slow backpedal speed ${back.speed}`);
  assert.ok(Math.abs(back.speed - backpedalSpeed(4.4371, 1.4, 1)) < 1e-6);
  assert.ok(c.stamina > staminaBefore, 'stamina regenerates during calm backpedal');

  // Holding Shift/sprint overrides backpedal into full-speed retreat run
  c.setSprintHeld(true);
  const sprintBack = c.update(1 / 60, { x: 0, y: -1, backpedal: true });
  assert.equal(sprintBack.state, 'run');
  assert.equal(sprintBack.backpedaling, false);
  assert.ok(sprintBack.speed > 7.0, `sprint overrides backpedal: ${sprintBack.speed}`);
});

test('backpedalPose on real shipped warrior rig maintains non-crossed feet, forward knees, ground contact, and bit-exact restore', async t => {
  const engine = new NullEngine({ renderWidth: 1280, renderHeight: 720 });
  const scene = new Scene(engine);
  t.after(() => { scene.dispose(); engine.dispose(); });
  scene.useRightHandedSystem = true;
  engine.getCaps().maxVertexUniformVectors = 1024;

  const base = new URL('../public/assets/', import.meta.url);
  const cfg = JSON.parse(readFileSync(new URL('warrior-v3-mobile4k.json', base)));
  const { gltf, files } = await readRuntimeGltf(new URL(cfg.model, base));
  for (const buffer of gltf.buffers) {
    if (buffer.uri) buffer.uri = 'data:application/octet-stream;base64,' + files.get(buffer.uri).data.toString('base64');
  }
  delete gltf.extensionsRequired;
  delete gltf.extensionsUsed;

  const asset = await readMapContainer(scene, gltf, '', { skipMaterials: true });
  asset.addAllToScene();
  const actor = new TransformNode('player-world-transform', scene);
  for (const node of [...asset.meshes, ...asset.transformNodes]) {
    if (!node.parent) node.parent = actor;
  }
  configurePlayerSize(actor, cfg, { warrior: true });
  for (const group of asset.animationGroups) group.stop();
  const animator = new CharacterAnimator(asset.animationGroups, cfg.animations);
  animator.transition('idle', { clipTime: 0, loop: true, blendDuration: 0 });
  animator.update(0);

  const dims = playerDimensions(actor);
  const pose = createBackpedalPose({ actor, nodes: asset.transformNodes });
  const find = name => asset.transformNodes.find(n => n.name === name);
  const hips = find('mixamorig:Hips');
  const lUp = find('mixamorig:LeftUpLeg'), lKnee = find('mixamorig:LeftLeg'), lFoot = find('mixamorig:LeftFoot');
  const rUp = find('mixamorig:RightUpLeg'), rKnee = find('mixamorig:RightLeg'), rFoot = find('mixamorig:RightFoot');
  assert.ok(hips && lUp && lKnee && lFoot && rUp && rKnee && rFoot);

  // Snapshot original Idle_02 pose for exact restore check
  const origHipsPos = hips.position.clone();
  const origLUpQ = lUp.rotationQuaternion.clone();
  const origRUpQ = rUp.rotationQuaternion.clone();

  // Simulate 45 frames (~0.75s) of calm backpedal at 1.86 m/s (yaw = 0 -> front=+Z, right=-X)
  const stepDist = 1.86 / 60;
  let minFootSep = Infinity;
  let minFootY = Infinity;
  let maxFootLift = 0;
  for (let i = 0; i < 45; i++) {
    pose.restore();
    animator.update(1 / 60);
    pose.apply({ dt: 1 / 60, active: true, movedDist: stepDist, floorY: 0, bodyScale: dims.ratio });
    lUp.computeWorldMatrix(true); lKnee.computeWorldMatrix(true); lFoot.computeWorldMatrix(true);
    rUp.computeWorldMatrix(true); rKnee.computeWorldMatrix(true); rFoot.computeWorldMatrix(true);
    const lPos = lFoot.getAbsolutePosition();
    const rPos = rFoot.getAbsolutePosition();
    // Facing +Z in right-handed system: Left is +X, Right is -X => lPos.x > rPos.x (never crossed!)
    const footSep = lPos.x - rPos.x;
    minFootSep = Math.min(minFootSep, footSep);
    minFootY = Math.min(minFootY, lPos.y, rPos.y);
    maxFootLift = Math.max(maxFootLift, lPos.y, rPos.y);

    // Knees must bend forward (+Z relative to hip-ankle midpoint), never backward hyperextension
    const lMidZ = (lUp.getAbsolutePosition().z + lPos.z) * 0.5;
    const rMidZ = (rUp.getAbsolutePosition().z + rPos.z) * 0.5;
    assert.ok(lKnee.getAbsolutePosition().z >= lMidZ - 0.02, `left knee bent forward at frame ${i}`);
    assert.ok(rKnee.getAbsolutePosition().z >= rMidZ - 0.02, `right knee bent forward at frame ${i}`);
  }

  assert.ok(minFootSep > 0.12, `feet never crossed (min sep=${minFootSep.toFixed(3)}m)`);
  assert.ok(minFootY >= 0.06, `feet never sink below ground (minY=${minFootY.toFixed(3)}m)`);
  assert.ok(maxFootLift > minFootY + 0.04, `feet clearly alternate lifting during backpedal (range ${minFootY.toFixed(3)}..${maxFootLift.toFixed(3)}m)`);

  // Verify bit-exact restore on Idle_02 frame 0
  pose.restore();
  animator.transition('idle', { clipTime: 0, loop: true, blendDuration: 0 });
  animator.update(0);
  pose.apply({ dt: 1 / 60, active: true, movedDist: stepDist, floorY: 0, bodyScale: dims.ratio });
  pose.restore();
  assert.ok(Vector3.Distance(hips.position, origHipsPos) < 1e-6, 'Hips position restored exactly');
  assert.ok(Math.abs(lUp.rotationQuaternion.x - origLUpQ.x) < 1e-6 && Math.abs(lUp.rotationQuaternion.w - origLUpQ.w) < 1e-6);
  assert.ok(Math.abs(rUp.rotationQuaternion.x - origRUpQ.x) < 1e-6 && Math.abs(rUp.rotationQuaternion.w - origRUpQ.w) < 1e-6);
  assert.ok(BACKPEDAL.stride > 0);
});
