// Speed Deploy #1 regression test (2027-01-02):
// 1. CharacterAnimator retainBindingsMax caps inactive zero-weight clips so multi-attack bosses (bear 16 clips x 174)
//    cannot leak unbounded animatables into scene._activeAnimatables.
// 2. CharacterAnimator.stripTargets(/^DEF-Cloth\./) strips unused legacy cloth targets while keeping mixamorig:* poses
//    and bindingCache compatibility intact (including late-added jump clips via addClip).
// 3. VillageOcclusion skips hardware WebGL2 occlusion queries on iOS WebKit UA (preventing 22-134ms Metal stalls)
//    while leaving non-iOS behavior unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Animation, AnimationGroup, NullEngine, Scene, TransformNode, Vector3} from '@babylonjs/core';
import {CharacterAnimator} from '../src/animation.js';
import {isIosWebKit} from '../src/village-occlusion.js';

function makeClip(scene, name, nodes, x) {
  const group = new AnimationGroup(name, scene);
  for (const node of nodes) {
    const anim = new Animation(`${name}:${node.name}`, 'position', 30, Animation.ANIMATIONTYPE_VECTOR3);
    anim.setKeys([{frame: 0, value: new Vector3(x, 0, 0)}, {frame: 30, value: new Vector3(x, 0, 0)}]);
    group.addTargetedAnimation(anim, node);
  }
  return group;
}

test('retainBindingsMax evicts oldest zero-weight clips and bounds scene._activeAnimatables', t => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  t.after(() => { scene.dispose(); engine.dispose(); });
  const bone = new TransformNode('bear_spine', scene);
  const names = {};
  const groups = [];
  for (let i = 0; i < 10; i++) {
    const k = `clip_${i}`;
    names[k] = k;
    groups.push(makeClip(scene, k, [bone], i));
  }
  const animator = new CharacterAnimator(groups, names);
  animator.retainBindings = true;
  animator.retainBindingsMax = 4;

  for (let i = 0; i < 10; i++) {
    animator.transition(`clip_${i}`, {clipTime: 0.1, blendDuration: 0.05});
    animator.update(0.2);
  }
  // 1 active current + at most 4 retained zero-weight inactive clips = <= 5 total in active map
  assert.ok(animator.active.size <= 5, `expected <=5 active entries, got ${animator.active.size}`);
  assert.ok(scene._activeAnimatables.length <= 5, `expected <=5 animatables, got ${scene._activeAnimatables.length}`);
  assert.equal(bone.position.x, 9, 'current clip pose must stay exact');

  animator.pruneInactiveBindings(0);
  assert.equal(animator.active.size, 1, 'pruneInactiveBindings(0) leaves only current clip');
  assert.equal(scene._activeAnimatables.length, 1);
  animator.dispose();
});

test('stripTargets removes DEF-Cloth.* channels, keeps mixamorig:* pose & binding cache, and strips late addClip', t => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  t.after(() => { scene.dispose(); engine.dispose(); });
  const hips = new TransformNode('mixamorig:Hips', scene);
  const cloth1 = new TransformNode('DEF-Cloth.01.00', scene);
  const cloth2 = new TransformNode('DEF-Cloth.08.04', scene);
  const idle = makeClip(scene, 'idle', [hips, cloth1, cloth2], 1);
  const run = makeClip(scene, 'run', [hips, cloth1, cloth2], 5);

  const animator = new CharacterAnimator([idle, run], {idle: 'idle', run: 'run'}, {bindingCacheSize: 2, prewarmBindings: true});
  animator.transition('idle', {clipTime: 0, loop: true});
  animator.update(0);
  assert.equal(scene._activeAnimatables.length, 6, 'before strip: 3 targets x 2 clips = 6 animatables');

  const removed = animator.stripTargets(/^DEF-Cloth\./);
  assert.equal(removed, 4, 'should strip 2 DEF-Cloth targets across 2 clips');
  assert.equal(scene._activeAnimatables.length, 2, 'after strip: only 1 mixamorig target x 2 clips = 2 animatables');
  assert.equal(animator.bindingCacheCompatible, true, 'binding cache compatibility must stay true');
  assert.equal(hips.position.x, 1, 'hips pose stays exact after strip');

  // Late-added jump clip should also have DEF-Cloth stripped automatically
  const jump = makeClip(scene, 'jump', [hips, cloth1, cloth2], 9);
  animator.addClip('jump', jump);
  assert.equal(jump.targetedAnimations.length, 1, 'late addClip strips DEF-Cloth targets');
  assert.equal(scene._activeAnimatables.length, 3, 'binding cache adds only mixamorig channel');

  animator.transition('jump', {clipTime: 0, blendDuration: 0.01});
  animator.update(0.1);
  assert.equal(hips.position.x, 9, 'late clip drives mixamorig:Hips accurately');
  animator.dispose();
});

test('isIosWebKit identifies iPhone/iPad/iPadOS Safari and leaves desktop/Android untouched', () => {
  assert.equal(isIosWebKit({userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15', maxTouchPoints: 5}), true);
  assert.equal(isIosWebKit({userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', maxTouchPoints: 5}), true);
  assert.equal(isIosWebKit({userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', maxTouchPoints: 0}), false);
  assert.equal(isIosWebKit({userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 Chrome/131.0', maxTouchPoints: 5}), false);
});
