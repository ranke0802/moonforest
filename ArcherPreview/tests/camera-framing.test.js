import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine, Scene, ArcRotateCamera, Vector3, Matrix } from '@babylonjs/core';
import { LOWER_FRAMING, computeLowerFramingOffset, createLowerFraming } from '../src/camera-framing.js';
import { WARRIOR_DIMENSIONS } from '../src/player-dimensions.js';

function createCameraRig(width = 1280, height = 720) {
  const engine = new NullEngine({ renderWidth: width, renderHeight: height, textureSize: 256, deterministicLockstep: false, lockstepMaxSteps: 1 });
  const scene = new Scene(engine);
  const focusH = WARRIOR_DIMENSIONS.stableFocusHeight;
  const camera = new ArcRotateCamera('cam', -Math.PI / 2, 1.25, 8.5, new Vector3(0, focusH, 0), scene);
  camera.fov = 0.65;
  const viewport = camera.viewport.toGlobal(width, height);
  return { engine, scene, camera, viewport, width, height };
}

function projectY(camera, viewport, height, worldY) {
  camera.getViewMatrix(true);
  const tm = camera.getViewMatrix().multiply(camera.getProjectionMatrix(true));
  const p = Vector3.Project(new Vector3(0, worldY, 0), Matrix.Identity(), tm, viewport);
  return p.y / height;
}

test('zooming stays pinned to exact screen center (never drifts to character head) while keeping full body in lower half', () => {
  const rig = createCameraRig();
  try {
    const framing = createLowerFraming();
    const focusH = WARRIOR_DIMENSIONS.stableFocusHeight;
    const headH = WARRIOR_DIMENSIONS.height;
    const scale = WARRIOR_DIMENSIONS.ratio;
    const yCenter = headH + LOWER_FRAMING.centerAboveHead * scale;

    let firstOffsetY = null;
    for (const radius of [1.7, 2.5, 3.5, 4.5, 6.5, 8.5, 11.0, 13.08, 17.0]) {
      rig.camera.radius = radius;
      rig.camera.beta = 1.25;
      const targetBefore = rig.camera.target.clone();

      framing.update(rig.camera, { active: true, snap: true, focusHeight: focusH, headHeight: headH, bodyScale: scale, scene: rig.scene }, 1 / 60);

      // World camera.target must remain untouched.
      assert.ok(Vector3.Distance(rig.camera.target, targetBefore) < 1e-9, `target unchanged at r=${radius}`);
      // Offset must be invariant to zoom radius (pure screen-center zoom!).
      if (firstOffsetY === null) firstOffsetY = rig.camera.targetScreenOffset.y;
      assert.ok(Math.abs(rig.camera.targetScreenOffset.y - firstOffsetY) < 1e-9, `offsetY independent of r=${radius}`);

      // The world screen-center anchor stays at EXACT 50.0% across every zoom radius.
      const centerY = projectY(rig.camera, rig.viewport, rig.height, yCenter);
      const headY = projectY(rig.camera, rig.viewport, rig.height, headH);
      const feetY = projectY(rig.camera, rig.viewport, rig.height, 0);

      assert.ok(Math.abs(centerY - 0.5) < 1e-4, `exact screen center at r=${radius}: ${centerY.toFixed(4)}`);
      assert.ok(headY > 0.52, `character head stays below screen center at r=${radius}: headY=${headY.toFixed(3)}`);
      if (radius >= 6.5) {
        assert.ok(feetY <= 0.92, `full body visible in lower half at r=${radius}: feetY=${feetY.toFixed(3)}`);
      }
    }
  } finally {
    rig.engine.dispose();
  }
});

test('screen-center pivot stays exact across camera pitch angles and mounted height', () => {
  const rig = createCameraRig();
  try {
    const framing = createLowerFraming();
    const focusH = WARRIOR_DIMENSIONS.stableFocusHeight;
    const headH = WARRIOR_DIMENSIONS.height;
    const scale = WARRIOR_DIMENSIONS.ratio;
    const yCenter = headH + LOWER_FRAMING.centerAboveHead * scale;

    for (const beta of [0.45, 0.85, 1.15, 1.25, 1.5, 1.75]) {
      rig.camera.radius = 8.5;
      rig.camera.beta = beta;
      framing.update(rig.camera, { active: true, snap: true, focusHeight: focusH, headHeight: headH, bodyScale: scale, scene: rig.scene }, 1 / 60);
      const centerY = projectY(rig.camera, rig.viewport, rig.height, yCenter);
      const headY = projectY(rig.camera, rig.viewport, rig.height, headH);
      const feetY = projectY(rig.camera, rig.viewport, rig.height, 0);
      assert.ok(Math.abs(centerY - 0.5) < 1e-4, `screen center locked at beta=${beta}: ${centerY.toFixed(4)}`);
      assert.ok(headY > 0.51 && feetY < 0.90, `warrior full body in lower half at beta=${beta}: ${headY.toFixed(3)}..${feetY.toFixed(3)}`);
    }

    // Mounted framing (horse + rider)
    const mountedFocusH = 1.9;
    const mountedHeadH = 2.45 * scale;
    const mountedCenter = mountedHeadH + LOWER_FRAMING.centerAboveHead * scale;
    rig.camera.setTarget(new Vector3(0, mountedFocusH, 0), false, false, true);
    rig.camera.radius = 9.0;
    rig.camera.beta = 1.25;
    framing.update(rig.camera, { active: true, snap: true, focusHeight: mountedFocusH, headHeight: mountedHeadH, bodyScale: scale, scene: rig.scene }, 1 / 60);
    const riderCenterY = projectY(rig.camera, rig.viewport, rig.height, mountedCenter);
    const hoofY = projectY(rig.camera, rig.viewport, rig.height, 0);
    assert.ok(Math.abs(riderCenterY - 0.5) < 1e-4);
    assert.ok(hoofY > 0.70 && hoofY < 0.95, `horse hooves visible in lower half: ${hoofY.toFixed(3)}`);
  } finally {
    rig.engine.dispose();
  }
});

test('delta updates preserve additive camera kicks and cleanly restore on inactive/first-person/reset', () => {
  const rig = createCameraRig();
  try {
    const framing = createLowerFraming();
    const focusH = WARRIOR_DIMENSIONS.stableFocusHeight;
    const headH = WARRIOR_DIMENSIONS.height;
    const scale = WARRIOR_DIMENSIONS.ratio;

    rig.camera.targetScreenOffset.y = 0.08;
    framing.update(rig.camera, { active: true, snap: true, focusHeight: focusH, headHeight: headH, bodyScale: scale, scene: rig.scene }, 1 / 60);
    const expected = computeLowerFramingOffset(8.5, 1.25, 0.65, focusH, headH, scale);
    assert.ok(Math.abs(rig.camera.targetScreenOffset.y - (0.08 + expected)) < 1e-6);

    rig.camera.targetScreenOffset.y -= 0.08;
    assert.ok(Math.abs(rig.camera.targetScreenOffset.y - expected) < 1e-6);

    // Entering cutscene or first person restores framing delta immediately to 0.
    framing.update(rig.camera, { active: false, scene: rig.scene }, 1 / 60);
    assert.ok(Math.abs(rig.camera.targetScreenOffset.y) < 1e-6);
    assert.equal(framing.appliedY, 0);

    // Returning to free play without snap eases smoothly toward full framing.
    framing.update(rig.camera, { active: true, snap: false, focusHeight: focusH, headHeight: headH, bodyScale: scale, scene: rig.scene }, 1 / 60);
    assert.ok(framing.weight > 0 && framing.weight < 1);
    for (let i = 0; i < 45; i++) {
      framing.update(rig.camera, { active: true, snap: false, focusHeight: focusH, headHeight: headH, bodyScale: scale, scene: rig.scene }, 1 / 60);
    }
    assert.equal(framing.weight, 1);
    assert.ok(Math.abs(rig.camera.targetScreenOffset.y - expected) < 1e-5);

    framing.reset(rig.camera, rig.scene);
    assert.ok(Math.abs(rig.camera.targetScreenOffset.y) < 1e-6);
  } finally {
    rig.engine.dispose();
  }
});
