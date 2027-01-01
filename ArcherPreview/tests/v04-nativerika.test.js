import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Animation, AnimationGroup, Bone, FreeCamera, Matrix, NullEngine, Quaternion,
  Scene, Skeleton, TransformNode, Vector3,
} from '@babylonjs/core';
import {nativeRikaCounts, nativeRikaOn, setNativeRika, resetNativeRikaCounts} from '../src/v03/native-rika-fast.js';
import {CharacterAnimator} from '../src/animation.js';
import {createPuppet} from '../src/v03/rika-new/puppet.js';
import {createRelease} from '../src/v03/rika-new/page/src/release.js';

function makeClip(scene, name, node, fromQ, toQ, frames = 30) {
  const g = new AnimationGroup(name, scene);
  const anim = new Animation(name + ':rot', 'rotationQuaternion', 30, Animation.ANIMATIONTYPE_QUATERNION, Animation.ANIMATIONLOOPMODE_CYCLE);
  anim.setKeys([{ frame: 0, value: fromQ }, { frame: frames, value: toQ }]);
  g.addTargetedAnimation(anim, node);
  g.normalize(0, frames);
  return g;
}

test('nativerika toggle defaults off (opt-in trial) and setNativeRika roundtrip works', () => {
  const prev = nativeRikaOn();
  try {
    assert.equal(prev, false);
    setNativeRika(true);
    assert.equal(nativeRikaOn(), true);
    setNativeRika(false);
    assert.equal(nativeRikaOn(), false);
  } finally {
    setNativeRika(prev);
  }
});

test('CharacterAnimator.update(dt, {skipWrite: true}) advances clipTime without writing bone transforms, and full update resumes seamlessly', () => {
  const engine = new NullEngine(), scene = new Scene(engine);
  const bone = new TransformNode('mixamorig:Spine', scene);
  bone.rotationQuaternion = Quaternion.Identity();
  const q0 = Quaternion.Identity();
  const q1 = Quaternion.RotationAxis(Vector3.Up(), Math.PI * 0.5);
  const idle = makeClip(scene, 'Idle_02', bone, q0, q1, 30);
  const run = makeClip(scene, 'Run', bone, q0, Quaternion.RotationAxis(Vector3.Right(), Math.PI * 0.5), 30);
  const animator = new CharacterAnimator([idle, run], { idle: 'Idle_02', run: 'Run' }, { retainBindings: true });
  try {
    animator.transition('idle', { loop: true });
    animator.update(0);
    const snapBefore = bone.rotationQuaternion.clone();

    // Advance 0.5s with skipWrite: true -> clipTime advances, bone stays untouched
    animator.update(0.5, { skipWrite: true });
    const entry = animator.active.get('idle');
    assert.ok(Math.abs(entry.clipTime - 0.5) < 1e-4, `expected clipTime ~0.5, got ${entry.clipTime}`);
    assert.ok(bone.rotationQuaternion.equalsWithEpsilon(snapBefore, 1e-6), 'bone must remain untouched under skipWrite');

    // Immediate 0-frame handoff on combat/sprint/aggro: update(0) materializes exact bone pose at clipTime=0.5
    animator.update(0);
    const expectedMid = Quaternion.Slerp(q0, q1, 0.5);
    assert.ok(Math.abs(Quaternion.Dot(bone.rotationQuaternion, expectedMid)) > 0.9999, 'update(0) must materialize exact clipTime=0.5 pose');
  } finally {
    animator.dispose();
    scene.dispose();
    engine.dispose();
  }
});

test('puppet.copyHipsOnly / settleHipsOnly / give(skipOldFrom) skip finger & non-hip work and preserve scabbard Hips world matrix', () => {
  const engine = new NullEngine(), scene = new Scene(engine);
  new FreeCamera('cam', new Vector3(0, 1.5, -4), scene);
  const prev = nativeRikaOn();
  setNativeRika(true);
  resetNativeRikaCounts();
  try {
    const actor = new TransformNode('actor', scene);
    actor.position.set(3, 0.5, -2);
    actor.rotationQuaternion = Quaternion.RotationAxis(Vector3.Up(), 0.7);
    const root = new TransformNode('Armature', scene);
    root.parent = actor;
    const skel = new Skeleton('old', 'old', scene);
    const names = ['mixamorig:Hips', 'mixamorig:Spine', 'mixamorig:LeftArm', 'mixamorig:LeftHand', 'mixamorig:LeftHandIndex1', 'mixamorig:RightHandThumb1'];
    const nodes = new Map();
    for (const n of names) {
      const tn = new TransformNode(n, scene);
      tn.parent = n === 'mixamorig:Hips' ? root : nodes.get('mixamorig:Hips');
      tn.position.set(0, 0.5, 0);
      tn.rotationQuaternion = Quaternion.Identity();
      nodes.set(n, tn);
      const b = new Bone(n, skel, null, Matrix.Identity());
      b.linkTransformNode(tn);
    }
    const puppet = createPuppet({ scene, container: { skeletons: [skel] }, actor, grow: 1.0 });

    // Count computeWorldMatrix calls on finger vs non-finger old nodes
    let fingerCalls = 0, hipsCalls = 0;
    const fingerNode = nodes.get('mixamorig:LeftHandIndex1');
    const hipsNode = nodes.get('mixamorig:Hips');
    const origFingerCwm = fingerNode.computeWorldMatrix.bind(fingerNode);
    const origHipsCwm = hipsNode.computeWorldMatrix.bind(hipsNode);
    fingerNode.computeWorldMatrix = (...a) => { fingerCalls++; return origFingerCwm(...a); };
    hipsNode.computeWorldMatrix = (...a) => { hipsCalls++; return origHipsCwm(...a); };

    // Native frame: copyHipsOnly + settleHipsOnly + give(true)
    nodes.get('mixamorig:Hips').rotationQuaternion = Quaternion.RotationAxis(Vector3.Up(), 0.25);
    puppet.copyHipsOnly(0.5);
    puppet.settleHipsOnly();
    assert.ok(puppet.joint('Hips').rotationQuaternion.equalsWithEpsilon(Quaternion.RotationAxis(Vector3.Up(), 0.25), 1e-6));
    puppet.give(true);
    assert.equal(fingerCalls, 0, 'native give(true) skips finger computeWorldMatrix');
    assert.equal(hipsCalls, 0, 'native give(true) skips old-rig computeWorldMatrix');
    assert.equal(nativeRikaCounts.giveNativeSkips, 1);

    // Non-native frame (combat/sprint): give(false) updates limbs but still skips 30 fingers
    puppet.give(false);
    assert.equal(fingerCalls, 0, 'non-native give(false) skips finger computeWorldMatrix under nativerika');
    assert.ok(hipsCalls >= 1, 'non-native give(false) updates non-finger limb world matrices');
    assert.equal(nativeRikaCounts.giveFingerSkips, 1);

    // ?fast-nativerika=0 restores legacy full give() loop
    setNativeRika(false);
    puppet.give(false);
    assert.ok(fingerCalls >= 1, '?fast-nativerika=0 restores legacy finger computeWorldMatrix');

    puppet.dispose();
  } finally {
    setNativeRika(prev);
    scene.dispose();
    engine.dispose();
  }
});

test('createRelease.active tracks ring/blend state accurately', () => {
  const engine = new NullEngine(), scene = new Scene(engine);
  const spine = new TransformNode('mixamorig:Spine', scene);
  spine.rotationQuaternion = Quaternion.Identity();
  const sword = new TransformNode('sword', scene);
  sword.rotationQuaternion = Quaternion.Identity();
  const rel = createRelease({ nodes: [spine], sword, seconds: 0.3 });
  assert.equal(rel.active, false);
  rel.apply(0.016, true, true);
  assert.equal(rel.active, true, 'active while ring is held');
  rel.apply(0.016, false, true);
  assert.equal(rel.active, true, 'still active during 0.3s release blend');
  rel.apply(0.35, false, true);
  assert.equal(rel.active, false, 'inactive after blend finishes');
  scene.dispose();
  engine.dispose();
});
