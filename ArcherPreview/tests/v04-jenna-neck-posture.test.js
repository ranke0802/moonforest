// Regression test for downward gaze / bow posture (2027-01-02):
// Ensures looking downward distributes pitch across upper back (Spine1/Spine2),
// strictly caps individual Neck forward bend so the head never cranes off the shoulders,
// preserves aim toward low targets, and restores all joints cleanly on undo/rest.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {WATCH,createLiving} from '../src/v03/living-face.js';
import {POSES,createActorPose} from '../src/v03/party/party-poses.js';

function makeHumanRig() {
 const engine = new NullEngine();
 const scene = new Scene(engine);
 scene.useRightHandedSystem = true;
 const nodes = [];
 const add = (name, parent, x, y, z) => {
  const n = new TransformNode(name, scene);
  n.parent = parent;
  n.position.set(x, y, z);
  n.rotationQuaternion = new Quaternion();
  nodes.push(n);
  return n;
 };
 const root = new TransformNode('root', scene);
 root.rotationQuaternion = new Quaternion();
 const hips = add('mixamorig:Hips', root, 0, 0.90, 0);
 const spine = add('mixamorig:Spine', hips, 0, 0.12, 0);
 const spine1 = add('mixamorig:Spine1', spine, 0, 0.13, 0);
 const spine2 = add('mixamorig:Spine2', spine1, 0, 0.14, 0);
 const neck = add('mixamorig:Neck', spine2, 0, 0.13, 0);
 const head = add('mixamorig:Head', neck, 0, 0.10, 0);
 const front = add('headfront', head, 0, 0, 0.12);
 for (const [s, o] of [['Left', 1], ['Right', -1]]) {
  const sh = add(`mixamorig:${s}Shoulder`, spine2, 0.06 * o, 0.08, 0);
  const arm = add(`mixamorig:${s}Arm`, sh, 0.11 * o, -0.02, 0);
  const fore = add(`mixamorig:${s}ForeArm`, arm, 0, -0.25, 0);
  add(`mixamorig:${s}Hand`, fore, 0, -0.24, 0);
 }
 return {engine, scene, root, nodes, spine1, spine2, neck, head, front};
}

function localPitchRad(q) {
 // World/local forward = (0,0,1), downward pitch rotates +Z toward -Y around +X
 const fwd = new Vector3(0, 0, 1).rotateByQuaternionToRef(q, new Vector3());
 return -Math.asin(Math.max(-1, Math.min(1, fwd.y)));
}

test('living-face downward watch shares pitch across Spine1, Spine2, capped Neck and Head without craning forward', () => {
 const rig = makeHumanRig();
 try {
  const living = createLiving({scene: rig.scene, nodes: rig.nodes, root: rig.root, random: () => 0.5});
  living.lead();
  living.set({look: false, breath: 0});
  // Low cot patient target in front & below eye level (like Jenna looking down at the boy in c2-ward)
  const lowTarget = new Vector3(0, 0.62, 1.35);
  living.watch(lowTarget, 0.62, 0);
  for (let i = 0; i < 120; i++) living.update(1 / 60);

  const s1Pitch = localPitchRad(rig.spine1.rotationQuaternion);
  const s2Pitch = localPitchRad(rig.spine2.rotationQuaternion);
  const neckPitch = localPitchRad(rig.neck.rotationQuaternion);
  const headPitch = localPitchRad(rig.head.rotationQuaternion);
  const totalPitch = s1Pitch + s2Pitch + neckPitch + headPitch;

  assert.ok(totalPitch > 0.40, `expected full downward gaze >0.40 rad, got ${totalPitch.toFixed(3)}`);
  assert.ok(s1Pitch > 0.08 && s2Pitch > 0.08, `upper back must share downward bow (spine1=${s1Pitch.toFixed(3)}, spine2=${s2Pitch.toFixed(3)})`);
  assert.ok(neckPitch <= WATCH.neckDownMax + 0.01, `neck bent forward too far: ${neckPitch.toFixed(3)} rad (> ${WATCH.neckDownMax})`);
  assert.ok(headPitch > 0.10, `head must contribute smoothly to downward gaze (head=${headPitch.toFixed(3)})`);

  // Measure true neck craning in Spine2's own frame: how far Head juts forward ahead of the Neck base along chest forward.
  // With Spine1/Spine2 sharing the bow and Neck capped <= 0.10 rad, the head stays aligned over the upper torso (< 1.5cm).
  rig.root.computeWorldMatrix(true);
  rig.spine2.computeWorldMatrix(true);
  rig.neck.computeWorldMatrix(true);
  rig.head.computeWorldMatrix(true);
  const chestFwd = new Vector3(0, 0, 1).rotateByQuaternionToRef(rig.spine2.absoluteRotationQuaternion, new Vector3()).normalize();
  const neckToHead = rig.head.getAbsolutePosition().subtract(rig.neck.getAbsolutePosition());
  const headCraneCm = Vector3.Dot(neckToHead, chestFwd) * 100;
  assert.ok(headCraneCm < 1.5, `head craned too far ahead of chest/neck line: ${headCraneCm.toFixed(2)}cm`);
  assert.ok(neckPitch <= WATCH.neckDownMax + 0.01, `neck forward pitch must stay <= ${(WATCH.neckDownMax * 180 / Math.PI).toFixed(1)} deg, got ${(neckPitch * 180 / Math.PI).toFixed(1)} deg`);

  // Clean restoration on rest()
  living.rest();
  for (const n of [rig.spine1, rig.spine2, rig.neck, rig.head]) {
   assert.ok(Math.abs(Quaternion.Dot(n.rotationQuaternion, Quaternion.Identity())) > 1 - 1e-9, `${n.name} did not restore`);
  }
  living.dispose();
 } finally {
  rig.engine.dispose();
 }
});

test('party-poses downward look shares bow across Spine1/Spine2 and strictly caps Neck forward angle', () => {
 const rig = makeHumanRig();
 try {
  const pose = createActorPose(rig.root, {nodes: rig.nodes, kept: false});
  pose.set(POSES.stand, {cut: true});
  const lowTarget = new Vector3(0, 0.55, 1.25);
  for (let i = 0; i < 90; i++) {
   for (const n of rig.nodes) n.rotationQuaternion.set(0, 0, 0, 1);
   pose.apply(1 / 60, {look: lowTarget, facing: 0});
  }
  const s1Pitch = localPitchRad(rig.spine1.rotationQuaternion);
  const s2Pitch = localPitchRad(rig.spine2.rotationQuaternion);
  const neckPitch = localPitchRad(rig.neck.rotationQuaternion);
  const headPitch = localPitchRad(rig.head.rotationQuaternion);
  assert.ok(s1Pitch > 0.08 && s2Pitch > 0.08, `party-poses must share downward bow with back (s1=${s1Pitch.toFixed(3)}, s2=${s2Pitch.toFixed(3)})`);
  assert.ok(neckPitch <= 0.155, `party-poses neck bent forward too far: ${neckPitch.toFixed(3)} rad`);
  assert.ok(headPitch > 0.10, `party-poses head must share gaze (head=${headPitch.toFixed(3)})`);
 } finally {
  rig.engine.dispose();
 }
});
