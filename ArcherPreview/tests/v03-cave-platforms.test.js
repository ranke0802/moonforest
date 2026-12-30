// Regression test for MoonForest 0.4 Witch Cave Natural Rock Island Pilot (Central Mirror Lake).
// Verifies:
//   1. Zero impact on 0.2 CaveNavigation when platformClearance is unset (null)
//   2. Central Mirror Lake 7-island natural rock metrics:
//      - Wide plateaus (>=3.8m x 3.2m), gentle water gaps (0.75..1.35m), step rise <=0.35m, headroom >=3.0m
//      - Submerged column roots plunge >=0.5m below lakebed (zero floating)
//      - Zero procedural prism/rune ShaderMaterials
//   3. Real villagePrepared instancing path instantiates all rock ledges, columns, shoals, slab & lanterns
//   4. Monster AI navigation (over === undefined) stays off the lake, while jumping player crosses cleanly
//   5. JumpSurfaces landing, 0-damage lunar rescue, Oculus Shrine blessing, Elena 2P Domain hide/restore & clean dispose
import './helpers/november-cave.js';
import assert from 'node:assert/strict';
import { MeshBuilder, NullEngine, TransformNode, Vector3 } from '@babylonjs/core';
import { createWorld } from '../src/world.js';
import {
  createV03CavePlatforms,
  CAVE_PLATFORM_SPECS,
  CAVE_PLATFORM_CORRIDOR,
  CAVE_OCULUS_SHRINE,
  CAVE_PILOT_LANTERNS,
} from '../src/v03/cave-platforms.js';
import { JumpSurfaces } from '../src/v03/jump-surfaces.js';
import { WarriorJump } from '../src/v03/warrior-jump.js';
import { createCaveDungeon } from '../src/v03/cave-dungeon.js';
import { caveRoofHeight } from '../src/witch-cave-layout.js';
import { caveClearance, witchCaveHeight } from '../src/witch-cave-terrain.js';

function ellipRadius(spec, ux, uz) {
  const c = Math.cos(spec.yaw), s = Math.sin(spec.yaw);
  const lx = ux * c - uz * s;
  const lz = ux * s + uz * c;
  return 1 / Math.hypot(lx / (spec.width * 0.5), lz / (spec.depth * 0.5));
}

const engine = new NullEngine();
try {
  // --- 1. 0.2 Witch Cave stays 100% untouched ---
  const world02 = createWorld(engine, { cave: true, gameplayV03: false, touchDevice: false });
  assert.equal(world02.cavePlatforms ?? null, null, '0.2 cave must not create cavePlatforms');
  assert.equal(world02.navigation.platformClearance, null, '0.2 CaveNavigation.platformClearance must remain null');
  assert.equal(world02.navigation.free({ x: -20.6, z: 15.2 }, 0.35), false, '0.2 lake water remains blocked');
  world02.scene.dispose();

  // --- 2. 0.3 Natural Rock Pilot geometry, footing, gap & zero-procedural-shader audit ---
  const world = createWorld(engine, { cave: true, gameplayV03: true, touchDevice: false });

  // Provide mock villagePrepared asset containers matching witch-cave.json so real instancing is exercised
  const preparedAssets = new Map();
  const mockSources = [];
  for (const [id, h] of [
    ['cave-02-rock-ledge', 3.0],
    ['cave-03-great-column', 12.0],
    ['cave-14-hidden-pressure-stone', 0.3],
    ['cave-13-votive-lantern', 1.2],
    ['rock-01-mossy-boulder', 2.2],
    ['rock-02-jagged-outcrop', 4.5],
  ]) {
    const rootNode = new TransformNode(`mock-src-${id}`, world.scene);
    const mesh = MeshBuilder.CreateBox(`mock-mesh-${id}`, { size: 1 }, world.scene);
    mesh.parent = rootNode;
    mesh.isVisible = false;
    mockSources.push(rootNode, mesh);
    preparedAssets.set(id, {
      config: { height: h, bounds: [1, h, 1], frontYawOffset: 0 },
      source: { scene: world.scene, rootNodes: [rootNode], meshes: [mesh], transformNodes: [rootNode] },
    });
  }
  world.villagePrepared = { assets: preparedAssets, records: [] };

  const platforms = createV03CavePlatforms(world, { ios: false, assetsBaseUrl: null });
  world.cavePlatforms = platforms;
  assert.equal(platforms.active, true, '0.3 cavePlatforms must activate in witch-cave');

  const info = platforms.inspect();
  assert.equal(info.totalPlatforms, 7, 'Central Mirror Lake pilot has 7 broad natural rock islands');
  assert.equal(info.activePlatforms, 7, 'All 7 natural rock islands are open naturally from arrival');
  assert.equal(info.proceduralShaders, 0, 'Zero procedural stone/rune ShaderMaterials');
  assert.equal(info.instantiatedCount, info.expectedInstances, 'All real 3D rock/slab/lantern instances spawned from villagePrepared');
  assert.equal(CAVE_PILOT_LANTERNS.length, 4, 'Minimal 4 real votive lanterns replace blue jump runes');
  assert.equal(world.scene.materials.some(m => /cave-platform-(stone|rune)|oculus-shrine-gem/.test(m.name)), false, 'No procedural stone/rune/gem shaders exist');

  // Verify exploration-friendly dimensions, gaps, gentle rises, headroom & deeply rooted lakebed footing
  const northShore = { x: -16.6, z: 21.8, h: witchCaveHeight(-16.6, 21.8) };
  const bridgeBank = { x: -12.6, z: -10.5, h: witchCaveHeight(-12.6, -10.5) };
  for (let i = 0; i < CAVE_PLATFORM_SPECS.length; i++) {
    const spec = CAVE_PLATFORM_SPECS[i];
    assert.ok(spec.width >= 3.8 && spec.depth >= 3.2, `Broad natural plateau on ${spec.id}`);
    const roof = caveRoofHeight(spec.x, spec.z);
    assert.ok(roof - spec.topY >= 3.0, `Headroom >= 3.0m on ${spec.id}`);
    const bed = witchCaveHeight(spec.x, spec.z);
    const colFoot = spec.topY - 0.65 - 11.75 * spec.colScale;
    assert.ok(colFoot <= bed - 0.5, `Submerged column root on ${spec.id} must sink >=0.5m below bed (foot=${colFoot.toFixed(2)}, bed=${bed.toFixed(2)})`);
    if (i === 0) {
      const d = Math.hypot(spec.x - northShore.x, spec.z - northShore.z);
      const gap = d - ellipRadius(spec, (spec.x - northShore.x) / d, (spec.z - northShore.z) / d);
      assert.ok(gap >= 0.75 && gap <= 1.35, `North shore entry gap in [0.75,1.35]m (got ${gap.toFixed(2)}m)`);
      assert.ok(spec.topY - northShore.h <= 0.35, 'North shore rise <= 0.35m');
    } else {
      const prev = CAVE_PLATFORM_SPECS[i - 1];
      const d = Math.hypot(spec.x - prev.x, spec.z - prev.z);
      const ux = (spec.x - prev.x) / d, uz = (spec.z - prev.z) / d;
      const gap = d - ellipRadius(prev, ux, uz) - ellipRadius(spec, ux, uz);
      assert.ok(gap >= 0.75 && gap <= 1.35, `Hop ${prev.id}->${spec.id} gap in [0.75,1.35]m (got ${gap.toFixed(2)}m)`);
      assert.ok(spec.topY - prev.topY <= 0.35, `Hop ${prev.id}->${spec.id} rise <= 0.35m`);
    }
  }
  const last = CAVE_PLATFORM_SPECS[CAVE_PLATFORM_SPECS.length - 1];
  const dEnd = Math.hypot(bridgeBank.x - last.x, bridgeBank.z - last.z);
  const exitGap = dEnd - ellipRadius(last, (bridgeBank.x - last.x) / dEnd, (bridgeBank.z - last.z) / dEnd);
  assert.ok(exitGap >= 0.70 && exitGap <= 1.35, `Bridge bank exit gap in [0.70,1.35]m (got ${exitGap.toFixed(2)}m)`);

  // --- 3. Monster AI (no `over`) NEVER enters lake water, while jumping player crosses cleanly ---
  assert.equal(world.navigation.free({ x: -20.6, z: 15.2 }, 0.35), false, 'Monsters must NOT walk on lake rock islands');
  const corridorOver = new Set([CAVE_PLATFORM_CORRIDOR]);
  const moonSolid = world.navigation.obstacles.find(o => o.id === 'v03-lake-moon-ledge');
  assert.ok(moonSolid, 'Moonlit Crossing Ledge solid must be registered in navigation');
  corridorOver.add(moonSolid);
  assert.equal(world.navigation.free({ x: -20.6, z: 15.2 }, 0.35, 96, corridorOver), true, 'Jumping/platform player crosses lake rock island cleanly');

  // --- 4. JumpSurfaces landing, walking & 0-damage lunar water rescue ---
  const jumpSurfaces = new JumpSurfaces();
  const jump = new WarriorJump();
  const pos = new Vector3(-18.0, 1.2, 19.3); // North Shelf
  jump.takeoff(5.0);
  jump.height = 0.6;
  jump.vy = -0.8;
  const landed = jumpSurfaces.place(world, pos, jump, 0.016);
  assert.equal(landed, true, 'JumpSurfaces.place must report platform support');
  assert.ok(Math.abs(pos.y - 1.46) < 1e-3, `Player lands precisely on North Shelf topY=1.46 (got ${pos.y})`);
  assert.equal(jumpSurfaces.supportSolid?.id, 'v03-lake-north-shelf', 'supportSolid tracks landed natural rock ledge');

  // Record safe spot on Oculus Sanctuary Isle, then simulate water fall -> zero-damage return to Oculus Isle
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

  jump.reset();
  jumpSurfaces.reset();
  const waterPos = new Vector3(-17.0, -2.5, 13.0);
  assert.ok(caveClearance(waterPos.x, waterPos.z) < 0, 'Test drop spot is over lake water');
  const didRescue = platforms.checkWaterRescue(0.016, waterPos, jump, jumpSurfaces, () => { rescued = true; });
  assert.equal(didRescue, true, 'Falling into lake water triggers 0-damage lunar rescue');
  assert.equal(rescued, true, 'Rescue callback fires');
  assert.ok(Math.hypot(waterPos.x - CAVE_OCULUS_SHRINE.x, waterPos.z - CAVE_OCULUS_SHRINE.z) < 0.05, 'Rescued back onto Oculus Isle');

  // --- 5. Oculus Sanctuary Isle Blessing (250G once + repeatable full rest) ---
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
  assert.equal(dungeon.near, true, 'Oculus Shrine prompt activates on Oculus Sanctuary Isle');
  assert.equal(dungeon.inspectNear(), true, 'Inspecting Oculus Shrine succeeds');
  assert.equal(rested, 1, 'Oculus Shrine restores player HP/stamina');
  assert.equal(credited, CAVE_OCULUS_SHRINE.goldReward, 'Oculus Shrine grants 250G once');
  dungeon.update(0.016, { mapId: 'witch-cave', player: { x: CAVE_OCULUS_SHRINE.x, y: CAVE_OCULUS_SHRINE.topY, z: CAVE_OCULUS_SHRINE.z }, free: true });
  dungeon.inspectNear();
  assert.equal(credited, CAVE_OCULUS_SHRINE.goldReward, 'Oculus Shrine gold is strictly one-time');

  // --- 6. Domain hide/restore & clean disposal ---
  platforms.setDomainHidden(true);
  assert.equal(platforms.domainHidden, true);
  assert.equal(platforms.topAt(CAVE_OCULUS_SHRINE.x, CAVE_OCULUS_SHRINE.z), -Infinity, 'Hidden during Elena 2P Domain');
  platforms.setDomainHidden(false);
  assert.ok(Math.abs(platforms.topAt(CAVE_OCULUS_SHRINE.x, CAVE_OCULUS_SHRINE.z) - 2.02) < 1e-3, 'Restored after Elena 2P Domain');

  dungeon.dispose();
  platforms.dispose();
  assert.equal(world.navigation.platformClearance, null, 'Dispose detaches platformClearance hook');
  for (const n of mockSources) n.dispose();
  world.scene.dispose();

  console.log('[PASS] v03-cave-platforms.test.js — 7-island natural rock pilot, 0 procedural shaders, lake jumping, 0-damage rescue, Oculus Shrine & 0.2 isolation verified');
} finally {
  engine.dispose();
}
