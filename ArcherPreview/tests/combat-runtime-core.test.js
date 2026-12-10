// 2026-12-10: Shared combat runtime core primitives (R6) unit tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
 xzDistance,
 angleDelta,
 computeFacingDot,
 sampleBoneCapsules,
 updateVerticalCapsule,
 hasLineOfSight,
 createSightProbe,
 stepWatchConfirm,
} from '../src/combat-runtime-core.js';

const mockNode = (x, y, z) => ({getAbsolutePosition: () => ({x, y, z})});

test('sampleBoneCapsules reuses exact slot instances (zero alloc) and restores length after external mutation', () => {
 const nodes = {
  Hips: mockNode(0, 1, 0),
  Chest: mockNode(0, 2, 0),
  Head: mockNode(0, 3, 0),
 };
 const pairs = [['Hips', 'Chest', 0.2], ['Chest', 'Head', 0.15]];
 const state = {};
 const first = sampleBoneCapsules(nodes, pairs, 2, state);
 assert.equal(first.length, 2);
 assert.deepEqual(first[0], {points: [[0, 1, 0], [0, 2, 0]], radius: 0.4});
 assert.deepEqual(first[1], {points: [[0, 2, 0], [0, 3, 0]], radius: 0.3});

 // Simulate GoblinEncounter pushing an extra assist capsule onto the returned array
 const assist = updateVerticalCapsule(null, 1, 0.5, 2.5, 3, 0.45);
 first.push(assist);
 assert.equal(first.length, 3);

 // Next sample restores length to 2 and reuses exact same slot references
 const slot0 = first[0];
 const second = sampleBoneCapsules(nodes, pairs, 1.5, state);
 assert.equal(second, first);
 assert.equal(second.length, 2);
 assert.equal(second[0], slot0, 'reuses exact capsule slot object');
 assert.ok(Math.abs(second[0].radius - 0.3) < 1e-12);
});

test('createSightProbe caches static sight queries while resting and invalidates on movement or placement revision', () => {
 let calls = 0;
 let clear = true;
 const world = {
  placementRevision: 1,
  navigation: {segmentClear: () => { calls++; return clear; }},
 };
 const probe = createSightProbe({interval: 0.1, moveThreshold: 0.55});
 const actorPos = {x: 0, z: 0};
 const targetPos = {x: 5, z: 0};

 assert.equal(probe.sample(0.016, {world, actorPos, targetPos, inWatchZone: true, dynamic: false}), true);
 assert.equal(calls, 1);

 // Within interval and unmoved: zero extra navigation calls
 assert.equal(probe.sample(0.05, {world, actorPos, targetPos, inWatchZone: true, dynamic: false}), true);
 assert.equal(calls, 1);

 // Timer elapses while both stationary & same revision: still cached
 assert.equal(probe.sample(0.1, {world, actorPos, targetPos, inWatchZone: true, dynamic: false}), true);
 assert.equal(calls, 1);

 // Placement revision changes -> re-queries immediately on next interval
 clear = false;
 world.placementRevision = 2;
 assert.equal(probe.sample(0.1, {world, actorPos, targetPos, inWatchZone: true, dynamic: false}), false);
 assert.equal(calls, 2);

 // Leaving watch zone resets immediately without querying navigation
 assert.equal(probe.sample(0.016, {world, actorPos, targetPos, inWatchZone: false, dynamic: false}), false);
 assert.equal(calls, 2);
});

test('stepWatchConfirm, computeFacingDot, xzDistance, angleDelta, and hasLineOfSight match combat contracts', () => {
 assert.equal(xzDistance({x: 3, z: 4}, {x: 0, z: 0}), 5);
 assert.ok(Math.abs(angleDelta(Math.PI * 1.9, Math.PI * 0.1) - (-0.2 * Math.PI)) < 1e-6);
 assert.equal(computeFacingDot({x: 0, z: 0}, 0, {x: 0, z: 10}), 1);
 assert.equal(computeFacingDot({x: 0, z: 0}, 0, {x: 0, z: -10}), -1);
 assert.equal(hasLineOfSight({navigation: null}, {x: 0, z: 0}, {x: 1, z: 1}), true);

 let r = stepWatchConfirm(0, 0.5, {hasSight: true, withinCombat: true, confirmSeconds: 0.85});
 assert.deepEqual(r, {confirmed: false, timer: 0.5});
 r = stepWatchConfirm(r.timer, 0.35, {hasSight: true, withinCombat: true, confirmSeconds: 0.85});
 assert.deepEqual(r, {confirmed: true, timer: 0});
 // Sight lost while inside combat radius decays smoothly
 r = stepWatchConfirm(0.4, 0.15, {hasSight: false, withinCombat: true, confirmSeconds: 0.85});
 assert.equal(r.confirmed, false);
 assert.ok(Math.abs(r.timer - 0.25) < 1e-6);
 // Stepping outside combat radius resets timer to 0 immediately
 r = stepWatchConfirm(0.4, 0.1, {hasSight: false, withinCombat: false, confirmSeconds: 0.85});
 assert.deepEqual(r, {confirmed: false, timer: 0});
});
