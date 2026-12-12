import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine, Vector3 } from '@babylonjs/core';
import { createWorld, replaceWorldMap } from '../src/world.js';
import { createV03CaveSanctuary } from '../src/v03/cave-sanctuary.js';
import { createElenaDomain, domainTodForHpRatio } from '../src/v03/elena-domain.js';
import { CAVE_BOSS } from '../src/witch-cave-layout.js';
import { CaveCameraGuard } from '../src/witch-cave-camera.js';

test('0.3 witch-cave enables open-vista moonlit sanctuary without breaking 0.2 defaults', () => {
  const engine02 = new NullEngine();
  const world02 = createWorld(engine02, { cave: true, gameplayV03: false, touchDevice: false });
  try {
    assert.equal(world02.caveFog.openVista, false, '0.2 keeps classic cave fog-of-war');
    assert.equal(world02.caveAtmosphere.inspect().v03Sanctuary, false);
    assert.ok(world02.scene.clearColor.b < 0.05, '0.2 keeps classic dark clearColor');
  } finally {
    engine02.dispose();
  }

  const engine03 = new NullEngine();
  const world03 = createWorld(engine03, { cave: true, gameplayV03: true, touchDevice: false });
  try {
    assert.equal(world03.caveFog.openVista, true, '0.3 lifts 2D black fog-of-war walls');
    assert.equal(world03.caveFog.allowsPoint({ x: 29, z: -30 }), true, 'distant boss sanctuary visible on entry');
    world03.caveFog.update({ position: new Vector3(-42, 0, 43), rotation: { y: 0 } }, 0);
    assert.equal(world03.caveFog.playerView.w, 1, 'playerView still tracked for foreground cutaway & camera guard');
    assert.equal(world03.caveAtmosphere.inspect().v03Sanctuary, true);
    assert.ok(world03.scene.clearColor.b > 0.14, '0.3 uses luminous moonlit indigo clearColor');

    const roof = world03.scene.getMeshByName('cave-distant-ceiling');
    assert.ok(roof?.material?.shaderPath?.fragmentSource?.includes('dMain<1.0'), '0.3 carves open skylight Oculus');
    const water = world03.scene.getMeshByName('cave-still-water');
    assert.ok(water?.material?.shaderPath?.fragmentSource?.includes('moonSpec'), '0.3 uses emerald mirror water shader');

    const sanctuary = createV03CaveSanctuary(world03, { assetsBaseUrl: null });
    world03.caveSanctuary = sanctuary;
    assert.equal(sanctuary.active, true);
    assert.ok(sanctuary.inspect().meshes >= 6, 'creates sky dome, god rays, boss pillar, tethers, wisps, lantern flames');
    sanctuary.update(1.5);

    // Leaving cave cleanly releases sanctuary meshes
    replaceWorldMap(world03, 'warrior-v4');
    sanctuary.onMapChanged();
    assert.equal(sanctuary.active, false);
    assert.equal(sanctuary.inspect().meshes, 0);
    sanctuary.dispose();
  } finally {
    engine03.dispose();
  }
});

test('Mourning Elena 2P Domain Expansion (Mirror of Sorrow) expands, hides cave, shifts HP sky, frees camera, and shatters cleanly', () => {
  assert.equal(domainTodForHpRatio(1.0), 0.725, 'HP 100% starts at crimson sunset 17.4h');
  assert.equal(domainTodForHpRatio(0.55), 0.725, 'HP 55% stays crimson sunset');
  const lowTod = domainTodForHpRatio(0.15);
  assert.ok(lowTod < 0.08, `HP <=20% shifts to starry Milky Way night (got ${lowTod})`);

  const engine = new NullEngine();
  const world = createWorld(engine, { cave: true, gameplayV03: true, touchDevice: false });
  const sanctuary = createV03CaveSanctuary(world, { assetsBaseUrl: null });
  world.caveSanctuary = sanctuary;
  const guard = new CaveCameraGuard(world);
  const domain = createElenaDomain(world, { ios: false, touch: false, doc: null });
  try {
    assert.equal(domain.mode, 'idle');
    assert.equal(world.ground.isEnabled(), true);

    assert.equal(domain.expand({ x: CAVE_BOSS.x, y: CAVE_BOSS.height, z: CAVE_BOSS.z }), true);
    assert.equal(domain.mode, 'expanding');

    const saltGround = world.scene.getMeshByName('v03-domain-salt-ground');
    assert.ok(saltGround, 'domain mirror ground exists');
    assert.ok(saltGround.position.y > CAVE_BOSS.height && saltGround.position.y < CAVE_BOSS.height + 0.02, 'mirror floor sits strictly below +0.045 telegraphs');

    const mockPlayer = { position: new Vector3(CAVE_BOSS.x - 5, CAVE_BOSS.height, CAVE_BOSS.z + 2) };
    const mockBoss = { actor: { position: new Vector3(CAVE_BOSS.x, CAVE_BOSS.height, CAVE_BOSS.z) }, brain: { hp: 1000, maxHp: 1000, actionId: 'idle' } };

    // Step through 2.6 s expansion -> cave hides at r > 24 m and completes to 'active'
    for (let i = 0; i < 60; i++) domain.update(0.05, { player: mockPlayer, boss: mockBoss });
    assert.equal(domain.mode, 'active');
    assert.equal(domain.caveHidden, true);
    assert.equal(world.elenaDomainActive, true);
    assert.equal(world.ground.isEnabled(), false, 'heavy cave ground hidden during Domain Expansion');
    assert.equal(world.caveAtmosphere.inspect().domainHidden, true, 'cave water/ceiling hidden during Domain Expansion');
    assert.equal(sanctuary.domainHidden, true, 'cave sanctuary landmarks hidden during Domain Expansion');

    // Camera guard skips rock clamp while inside infinite mirror sky
    guard.follow(new Vector3(CAVE_BOSS.x, CAVE_BOSS.height + 1.5, CAVE_BOSS.z), 0.016);
    assert.equal(guard.beginFrame(), false, 'CaveCameraGuard bypassed while elenaDomainActive');

    // Drop Mourning Elena HP to 20% and trigger a cast -> sky shifts smoothly toward starry night
    mockBoss.brain.hp = 200;
    mockBoss.brain.actionId = 'cast_ring_of_loss';
    for (let i = 0; i < 80; i++) domain.update(0.05, { player: mockPlayer, boss: mockBoss });
    assert.ok(domain.tod < 0.12 || domain.tod > 0.92, `HP 20% shifts sky toward starry night (tod=${domain.tod})`);

    // Defeat -> shatter restores all cave meshes and returns cleanly to 'idle'
    assert.equal(domain.shatter(), true);
    assert.equal(domain.mode, 'shattering');
    assert.equal(domain.caveHidden, false);
    assert.equal(world.elenaDomainActive, false);
    assert.equal(world.ground.isEnabled(), true, 'cave ground restored on shatter');
    assert.equal(world.caveAtmosphere.inspect().domainHidden, false);
    assert.equal(sanctuary.domainHidden, false);

    for (let i = 0; i < 50; i++) domain.update(0.05, { player: mockPlayer, boss: mockBoss });
    assert.equal(domain.mode, 'idle');

    // Immediate activation (Phase 2 retry) works & dispose cleans up
    assert.equal(domain.activateImmediate({ x: CAVE_BOSS.x, z: CAVE_BOSS.z }, 1), true);
    assert.equal(domain.mode, 'active');
    assert.equal(domain.caveHidden, true);
    domain.dispose();
    assert.equal(world.elenaDomainActive, false);
    assert.equal(world.ground.isEnabled(), true);
  } finally {
    sanctuary.dispose();
    guard.dispose();
    engine.dispose();
  }
});
