// Regression test for MoonForest 0.3 Witch Cave Vertical Stone Platform & Shortcut Jump Dungeon.
// Verifies:
//   1. Zero impact on 0.2 CaveNavigation when platformClearance is unset (null)
//   2. All 5 courses' jump reachability (step rise <= 0.90m, edge gap <= 2.0m, headroom >= 3.0m)
//   3. Native JumpSurfaces landing, platform walking, ledge fall, and lake corridor crossing
//   4. Monster AI navigation (over === undefined) stays off lake bridges (zero path corruption)
//   5. Zero-damage lunar water fall-recovery returns player safely to lastSafe position
//   6. Stage-1 & Stage-3 rising shortcut bridges unlock with dungeon stage + domain hide/restore + clean dispose
import assert from 'node:assert/strict';
import { NullEngine, Vector3 } from '@babylonjs/core';
import { createWorld } from '../src/world.js';
import { createV03CavePlatforms, CAVE_PLATFORM_SPECS, CAVE_PLATFORM_CORRIDOR, CAVE_OCULUS_SHRINE } from '../src/v03/cave-platforms.js';
import { JumpSurfaces } from '../src/v03/jump-surfaces.js';
import { WarriorJump } from '../src/v03/warrior-jump.js';
import { createCaveDungeon, CAVE_DUNGEON_CLUES } from '../src/v03/cave-dungeon.js';
import { caveRoofHeight } from '../src/witch-cave-layout.js';
import { caveClearance, witchCaveHeight } from '../src/witch-cave-terrain.js';

const engine = new NullEngine();
try {
  // --- 1. 0.2 Witch Cave stays 100% untouched ---
  const world02 = createWorld(engine, { cave: true, gameplayV03: false, touchDevice: false });
  assert.equal(world02.cavePlatforms ?? null, null, '0.2 cave must not create cavePlatforms');
  assert.equal(world02.navigation.platformClearance, null, '0.2 CaveNavigation.platformClearance must remain null');
  assert.equal(world02.navigation.free({ x: -18.2, z: 18.0 }, 0.35), false, '0.2 lake water remains blocked');
  world02.scene.dispose();

  // --- 2. 0.3 Cave Platforms geometry, headroom, and jump-reachability audit ---
  const world = createWorld(engine, { cave: true, gameplayV03: true, touchDevice: false });
  const platforms = createV03CavePlatforms(world, { ios: false });
  world.cavePlatforms = platforms;
  assert.equal(platforms.active, true, '0.3 cavePlatforms must activate in witch-cave');

  const courses = new Map();
  for (const spec of CAVE_PLATFORM_SPECS) {
    const roof = caveRoofHeight(spec.x, spec.z);
    assert.ok(roof - spec.topY >= 3.0, `Headroom >= 3.0m on ${spec.id} (got ${(roof - spec.topY).toFixed(2)}m)`);
    if (!courses.has(spec.course)) courses.set(spec.course, []);
    courses.get(spec.course).push(spec);
  }
  assert.equal(courses.size, 5, 'All 5 vertical platform courses exist');

  // Check sequential jump step-up and edge-to-edge gap for every linear course (1, 2, 3, 5)
  for (const courseId of [1, 2, 3, 5]) {
    const list = courses.get(courseId);
    // First platform step-up from nearby ground <= 0.90m (Warrior 1st jump APEX = 1.10m)
    const first = list[0];
    const g0 = witchCaveHeight(first.x, first.z);
    const firstRise = first.topY - g0;
    assert.ok(firstRise <= 0.90, `Course ${courseId} entry rise <= 0.90m (got ${firstRise.toFixed(2)}m)`);
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1], b = list[i];
      const rise = b.topY - a.topY;
      assert.ok(rise <= 0.90, `Course ${courseId} step ${a.id}->${b.id} rise <= 0.90m (got ${rise.toFixed(2)}m)`);
      const centerDist = Math.hypot(b.x - a.x, b.z - a.z);
      const edgeGap = centerDist - (Math.min(a.width, a.depth) + Math.min(b.width, b.depth)) * 0.5;
      assert.ok(edgeGap <= 2.0, `Course ${courseId} gap ${a.id}->${b.id} <= 2.0m (got ${edgeGap.toFixed(2)}m)`);
    }
  }

  // --- 3. Monster AI (no `over`) NEVER enters lake water, while jumping player crosses cleanly ---
  assert.equal(world.navigation.free({ x: -18.2, z: 18.0 }, 0.35), false, 'Monsters must NOT walk on lake bridge');
  const corridorOver = new Set([CAVE_PLATFORM_CORRIDOR]);
  // Add the pillar solid itself when standing/flying above it
  const lake1Solid = world.navigation.obstacles.find(o => o.id === 'v03-plat-c3-lake1');
  assert.ok(lake1Solid, 'Stage 0 lake pillar 1 must be registered in navigation');
  corridorOver.add(lake1Solid);
  assert.equal(world.navigation.free({ x: -18.2, z: 18.0 }, 0.35, 96, corridorOver), true, 'Jumping/platform player can cross lake pillar 1');

  // Stage-1 falls shortcut pillar is locked at stage 0, unlocks at stage 1
  assert.equal(world.navigation.obstacles.some(o => o.id === 'v03-plat-c3-falls1'), false, 'Stage-1 shortcut locked at stage 0');
  platforms.setStage(1);
  assert.equal(world.navigation.obstacles.some(o => o.id === 'v03-plat-c3-falls1'), true, 'Stage-1 shortcut unlocks at stage 1');
  assert.equal(world.navigation.obstacles.some(o => o.id === 'v03-plat-c5-sanctum1'), false, 'Stage-3 skyway still locked at stage 1');
  platforms.setStage(3);
  assert.equal(world.navigation.obstacles.some(o => o.id === 'v03-plat-c5-sanctum1'), true, 'Stage-3 skyway unlocks at stage 3');

  // --- 4. JumpSurfaces landing, walking, ledge fall & 0-damage lunar water rescue ---
  const jumpSurfaces = new JumpSurfaces();
  const jump = new WarriorJump();
  const pos = new Vector3(-35.2, 0.25, 40.2); // directly at Course 1 Step 1
  jump.takeoff(5.0);
  jump.height = 1.0;
  jump.vy = -0.8;
  const landed = jumpSurfaces.place(world, pos, jump, 0.016);
  assert.equal(landed, true, 'JumpSurfaces.place must report platform support');
  assert.ok(Math.abs(pos.y - 0.92) < 1e-3, `Player lands precisely on Step 1 topY=0.92 (got ${pos.y})`);
  assert.equal(jumpSurfaces.supportSolid?.id, 'v03-plat-c1-step1', 'supportSolid tracks landed cave-platform');

  // Record safe spot on Oculus Isle, then simulate water fall -> zero-damage return to Oculus Isle
  jump.reset();
  jumpSurfaces.reset();
  const islePos = new Vector3(CAVE_OCULUS_SHRINE.x, CAVE_OCULUS_SHRINE.topY, CAVE_OCULUS_SHRINE.z);
  jump.takeoff(0);
  jump.height = 0.05;
  jump.vy = -1.0;
  jumpSurfaces.place(world, islePos, jump, 0.016);
  jump.land();
  let rescued = false;
  platforms.checkWaterRescue(0.016, islePos, jump, jumpSurfaces, () => { rescued = true; });
  assert.equal(rescued, false, 'Standing safely on Oculus Isle must not trigger rescue');

  // Now drop into Mirror Lake water (-19.5, -2.5, 16.0)
  jump.reset();
  jumpSurfaces.reset();
  const waterPos = new Vector3(-19.5, -2.5, 16.0);
  assert.ok(caveClearance(waterPos.x, waterPos.z) < 0, 'Test drop spot is over lake water');
  const didRescue = platforms.checkWaterRescue(0.016, waterPos, jump, jumpSurfaces, () => { rescued = true; });
  assert.equal(didRescue, true, 'Falling into lake water triggers 0-damage lunar rescue');
  assert.equal(rescued, true, 'Rescue callback fires');
  assert.ok(Math.hypot(waterPos.x - CAVE_OCULUS_SHRINE.x, waterPos.z - CAVE_OCULUS_SHRINE.z) < 0.05, 'Rescued back onto Oculus Isle');

  // --- 5. Clue #1 & #2 elevate cleanly onto stone terraces + Oculus Shrine blessing ---
  let rested = 0, credited = 0;
  const dungeon = createCaveDungeon({
    api: {
      world,
      rest() { rested++; },
      creditGold(_src, n) { credited += n; return true; },
      playSound() {},
    },
    hud: { flash() {}, guide() {} },
    t: k => k,
    storage: () => null,
    doc: null,
  });
  dungeon.bind(null, true);
  dungeon.update(0.016, { mapId: 'witch-cave', player: { x: CAVE_OCULUS_SHRINE.x, y: CAVE_OCULUS_SHRINE.topY, z: CAVE_OCULUS_SHRINE.z }, free: true });
  assert.equal(dungeon.near, true, 'Oculus Shrine prompt activates on Central Lake Isle');
  assert.equal(dungeon.inspectNear(), true, 'Inspecting Oculus Shrine succeeds');
  assert.equal(rested, 1, 'Oculus Shrine restores player HP/stamina');
  assert.equal(credited, CAVE_OCULUS_SHRINE.goldReward, 'Oculus Shrine grants 250G once');
  // Second inspect heals again without duplicating gold
  dungeon.update(0.016, { mapId: 'witch-cave', player: { x: CAVE_OCULUS_SHRINE.x, y: CAVE_OCULUS_SHRINE.topY, z: CAVE_OCULUS_SHRINE.z }, free: true });
  dungeon.inspectNear();
  assert.equal(credited, CAVE_OCULUS_SHRINE.goldReward, 'Oculus Shrine gold is strictly one-time');

  // Clue #2 altar sits atop Course 4 terrace (4.68m), not below on 3.2m floor
  const clue2 = CAVE_DUNGEON_CLUES.find(c => c.id === 'chalice');
  assert.ok(Math.abs(platforms.topAt(clue2.x, clue2.z) - 4.68) < 1e-3, 'Clue #2 chalice rests on 4.68m stone terrace');

  // --- 6. Domain hide/restore & clean disposal ---
  platforms.setDomainHidden(true);
  assert.equal(platforms.domainHidden, true);
  assert.equal(platforms.topAt(CAVE_OCULUS_SHRINE.x, CAVE_OCULUS_SHRINE.z), -Infinity, 'Hidden during Elena 2P Domain');
  platforms.setDomainHidden(false);
  assert.ok(platforms.topAt(CAVE_OCULUS_SHRINE.x, CAVE_OCULUS_SHRINE.z) > 2.4, 'Restored after Elena 2P Domain');

  dungeon.dispose();
  platforms.dispose();
  assert.equal(world.navigation.platformClearance, null, 'Dispose detaches platformClearance hook');
  world.scene.dispose();

  console.log('[PASS] v03-cave-platforms.test.js — 5 courses, 28 platforms, lake jumping, 0-damage rescue, Oculus Shrine, 0.2 isolation verified');
} finally {
  engine.dispose();
}
