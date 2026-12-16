import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseHTML } from 'linkedom';
import { NullEngine, Scene, TransformNode, Vector3, Quaternion, Matrix, Mesh } from '@babylonjs/core';
import { createWorld, replaceWorldMap } from '../src/world.js';
import { SKY_YAW_DAMP } from '../src/sky.js';
import { FAR_BACKDROP_YAW_DAMP, buildVillagePlainsVistaGeometry } from '../src/mountain-backdrop.js';
import { createElenaDomain, DOMAIN_ARENA_RADIUS } from '../src/v03/elena-domain.js';
import { CAVE_BOSS } from '../src/witch-cave-layout.js';
import { MourningCaveNavigation } from '../src/mourning-cave-navigation.js';
import { createV03NatureWeather } from '../src/v03/nature-weather.js';
import { createWarriorScabbard, WARRIOR_SCABBARD_POLICY } from '../src/v03/warrior-scabbard.js';
import { createRidingHorse } from '../src/v03/riding-horse.js';
import { exteriorInkPixels } from '../src/character-style.js';
import { CHARACTER_STYLE_DEFAULTS } from '../src/character-style-settings.js';
import KO from '../src/v03/locales/ko.js';
import EN from '../src/v03/locales/en.js';
import JA from '../src/v03/locales/ja.js';
import ZH from '../src/v03/locales/zh.js';
import VI from '../src/v03/locales/vi.js';

function withEditionDoc(fn) {
  const prevDoc = globalThis.document;
  globalThis.document = {
    documentElement: { dataset: { edition: 'moonforest-0.3' } },
    addEventListener() {},
    removeEventListener() {},
  };
  try {
    return fn();
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
}

function makeMockWarriorRig(scene) {
  const actor = new TransformNode('warrior-root', scene);
  const makeBone = (name, parent, pos) => {
    const n = new TransformNode(name, scene);
    n.parent = parent;
    n.position.set(pos[0], pos[1], pos[2]);
    n.rotationQuaternion = Quaternion.Identity();
    return n;
  };
  const hips = makeBone('mixamorig:Hips', actor, [0, 0.96, 0]);
  const spine = makeBone('mixamorig:Spine', hips, [0, 0.12, 0]);
  const spine1 = makeBone('mixamorig:Spine1', spine, [0, 0.13, 0]);
  const spine2 = makeBone('mixamorig:Spine2', spine1, [0, 0.14, 0]);
  const neck = makeBone('mixamorig:Neck', spine2, [0, 0.15, 0]);
  const head = makeBone('mixamorig:Head', neck, [0, 0.11, 0]);
  const rSh = makeBone('mixamorig:RightShoulder', spine2, [-0.07, 0.08, 0]);
  const rArm = makeBone('mixamorig:RightArm', rSh, [-0.12, 0, 0]);
  const rFore = makeBone('mixamorig:RightForeArm', rArm, [0, -0.25, 0]);
  const rHand = makeBone('mixamorig:RightHand', rFore, [0, -0.22, 0]);
  const lSh = makeBone('mixamorig:LeftShoulder', spine2, [0.07, 0.08, 0]);
  const lArm = makeBone('mixamorig:LeftArm', lSh, [0.12, 0, 0]);
  const lFore = makeBone('mixamorig:LeftForeArm', lArm, [0, -0.25, 0]);
  const lHand = makeBone('mixamorig:LeftHand', lFore, [0, -0.22, 0]);
  const sword = new Mesh('Golden_Oathblade', scene);
  sword.parent = rHand;
  sword.rotationQuaternion = Quaternion.Identity();
  sword.scaling.setAll(0.29444);
  const shield = new Mesh('Bunnyguard_Shield', scene);
  shield.parent = lFore;
  shield.rotationQuaternion = Quaternion.Identity();
  const strap = new Mesh('Shield_Forearm_Strap', scene);
  strap.parent = lFore;
  const nodes = [hips, spine, spine1, spine2, neck, head, rSh, rArm, rFore, rHand, lSh, lArm, lFore, lHand, sword, shield, strap];
  return { actor, nodes, sword, shield, strap, rHand };
}

test('Fallen Saint Elena outline is refined & thin while Mourning Elena intro title has high-contrast dark scrim', () => {
  const mockScene = { getEngine: () => ({ getHardwareScalingLevel: () => 1.4 }), metadata: {} };
  const saintMesh = { metadata: { characterStyleGroup: 'boss', saintOutline: true }, getScene: () => mockScene };
  const px = exteriorInkPixels(saintMesh, CHARACTER_STYLE_DEFAULTS.boss.outlineWidth);
  assert.ok(px >= 0.45 && px < 0.96, `Fallen Saint outline should be noticeably thinner than legacy 1.89px (got ${px})`);

  const css = readFileSync(resolve(import.meta.dirname, '../src/v03/v03.css'), 'utf8');
  assert.match(css, /\.v03-cine-title\{[^}]*top:67%/, 'title sits lower over darker reflective floor');
  assert.match(css, /\.v03-cine-title\{[^}]*background:linear-gradient/, 'title has dark translucent scrim for contrast against pale witch');
  assert.match(css, /\.v03-cine-title small\{[^}]*color:#f7dca4/, 'kicker uses vivid high-contrast gold instead of pale pink');
});

test('Domain Expansion flattens terrain, opens circular magic arena bypassing cave walls, blocks with barrier signal, and safely restores cave', () => {
  for (const [name, dict] of [['ko', KO], ['en', EN], ['ja', JA], ['zh', ZH], ['vi', VI]]) {
    assert.ok(dict.ui?.['toast.domainBarrier'], `${name} locale defines toast.domainBarrier`);
  }
  assert.match(KO.ui['toast.domainBarrier'], /마력장/);

  const engine = new NullEngine();
  try {
    const world = withEditionDoc(() => createWorld(engine, { village: true, cave: true, gameplayV03: true, touchDevice: false }));
    const domain = createElenaDomain(world, { touch: false, doc: null });
    const player = { position: new Vector3(CAVE_BOSS.x, CAVE_BOSS.height, CAVE_BOSS.z), isDisposed: () => false };
    const mourningNav = new MourningCaveNavigation(world.navigation.obstacles);
    mourningNav.domainSource = world.navigation;

    // Outside the original cave boss room (e.g., +20m east into cave wall): blocked before domain
    const wallPoint = { x: CAVE_BOSS.x + 20, z: CAVE_BOSS.z };
    assert.equal(world.navigation.free(wallPoint, 0.34, 80), false, 'cave wall is blocked outside Domain');

    domain.update(0.016, { player });
    assert.equal(domain.activateImmediate({ x: CAVE_BOSS.x, z: CAVE_BOSS.z }, 1), true);
    assert.equal(world.elenaDomainActive, true);
    assert.equal(world.navigation.domainArena.radius, DOMAIN_ARENA_RADIUS);

    // Terrain is completely flat across the entire domain (even where cave cliffs/water exist)
    const arenaY = world.terrain.heightAt(CAVE_BOSS.x, CAVE_BOSS.z);
    assert.equal(world.terrain.heightAt(wallPoint.x, wallPoint.z), arenaY, 'Domain overrides terrain to flat plane');
    assert.equal(world.terrain.heightAt(CAVE_BOSS.x - 18, CAVE_BOSS.z + 12), arenaY, 'Domain flat everywhere');

    // Both player navigation and MourningCaveNavigation move freely over hidden cave walls inside DOMAIN_ARENA_RADIUS
    assert.equal(world.navigation.free(wallPoint, 0.34, 80), true, 'player moves freely over old cave walls inside Domain');
    assert.equal(mourningNav.free(wallPoint, 1.8, 80), true, 'Mourning Elena moves freely inside Domain');

    // Moving past the outer magic barrier clamps smoothly to the circle & records lastBlockedAt
    const prevBlock = world.navigation.domainArena.lastBlockedAt;
    const clamped = world.navigation.move(
      { x: CAVE_BOSS.x + 20, z: CAVE_BOSS.z },
      { x: CAVE_BOSS.x + DOMAIN_ARENA_RADIUS + 8, z: CAVE_BOSS.z },
      0.34,
      80
    );
    assert.ok(Math.hypot(clamped.x - CAVE_BOSS.x, clamped.z - CAVE_BOSS.z) <= DOMAIN_ARENA_RADIUS - 0.34 + 1e-4);
    assert.notEqual(world.navigation.domainArena.lastBlockedAt, prevBlock, 'outer barrier flags block event for toast');

    // Move player into what would be a cave wall, then reset/shatter -> safely restored onto valid cave floor!
    player.position.set(wallPoint.x, arenaY, wallPoint.z);
    domain.reset();
    assert.equal(world.elenaDomainActive, false);
    assert.equal(world.navigation.domainArena, null);
    assert.equal(world.navigation.free(player.position, 0.34, 80), true, 'player safely relocated onto walkable cave floor after shatter');

    domain.dispose();
  } finally {
    engine.dispose();
  }
});

test('0.3 sky rotates slowly like clouds when orbiting camera while mountains stay world-locked and 0.2 stays exact', () => {
  assert.ok(SKY_YAW_DAMP >= 0.75 && SKY_YAW_DAMP <= 0.9, `SKY_YAW_DAMP slows sky turn (got ${SKY_YAW_DAMP})`);
  assert.equal(FAR_BACKDROP_YAW_DAMP, 0, 'mountains remain world-locked');
  const engine = new NullEngine();
  try {
    const worldV03 = withEditionDoc(() => createWorld(engine, { village: true, gameplayV03: true, touchDevice: false }));
    worldV03.camera.alpha = 1.5;
    worldV03.tick(1.0);
    assert.ok(Math.abs(worldV03.sky.material._floats.uYawOffset - 1.5 * SKY_YAW_DAMP) < 1e-5, '0.3 sky follows camera by SKY_YAW_DAMP');
    assert.equal(worldV03.mountains.material._floats.uYawOffset, 0, '0.3 mountains stay world-locked');

    const worldV02 = createWorld(engine, { village: true, gameplayV03: false, touchDevice: false });
    worldV02.camera.alpha = 1.5;
    worldV02.tick(1.0);
    assert.equal(worldV02.sky.material._floats.uYawOffset, 0, '0.2 sky stays unmodified');
  } finally {
    engine.dispose();
  }
});

test('Night fireflies stay visible even under thermal skipPollen and inside Montheim Village, while daytime pollen still yields to skipPollen', () => {
  const engine = new NullEngine();
  try {
    const world = withEditionDoc(() => createWorld(engine, { village: true, gameplayV03: true, touchDevice: true }));
    const weather = createV03NatureWeather(world, { ios: false });
    const pos = { x: 0, y: 0, z: 0 };

    // Daytime pollen hides under thermal skipPollen
    const dayState = { nature: true, particleMode: 'pollen', rainIntensity: 0, skipPollen: true, weatherMode: 'clear', timeMode: 'morning' };
    weather.syncState(dayState);
    weather.update(1.0, 0.016, pos, dayState);
    assert.equal(weather.glowMesh.isEnabled(), false, 'daytime pollen still disabled by thermal skipPollen');

    // Night fireflies STAY VISIBLE even when thermal skipPollen is true AND inside Montheim Village!
    const nightState = { nature: true, particleMode: 'firefly', rainIntensity: 0, skipPollen: true, weatherMode: 'clear', timeMode: 'night' };
    weather.syncState(nightState);
    weather.update(2.0, 0.016, pos, nightState);
    assert.equal(weather.glowMesh.isEnabled(), true, 'night fireflies remain visible under thermal skipPollen');
    assert.equal(weather.glowMesh.material._vectors4.uExclude.w, 0, 'village night fireflies are not culled by 41m exclusion');
    weather.dispose();
  } finally {
    engine.dispose();
  }
});

test('Village -> Great Plains painted WebP vista asset exists, faces village (+X left u=0 to -X right u=1), and activates only in village', () => {
  const webpPath = resolve(import.meta.dirname, '../src/v03/art/village-plains-vista.webp');
  assert.ok(existsSync(webpPath), 'village-plains-vista.webp exists');
  const bytes = statSync(webpPath).size;
  assert.ok(bytes > 20_000 && bytes < 200_000, `lightweight WebP size (${bytes} B)`);

  const g = buildVillagePlainsVistaGeometry();
  // First vertex (u=0) is screen-left (+X) in RHS looking +Z; last vertex (u=1) is screen-right (-X)
  assert.ok(g.positions[0] > 15, 'u=0 sits on +X (screen-left)');
  assert.ok(g.positions[g.positions.length - 6] < -15, 'u=1 sits on -X (screen-right)');

  const engine = new NullEngine();
  try {
    const world = withEditionDoc(() => createWorld(engine, { village: true, gameplayV03: true, touchDevice: false }));
    const vista = world.mountains.metadata.villagePlainsVista;
    assert.ok(vista, 'villagePlainsVista mesh created');
    assert.equal(vista.isEnabled(), true, 'enabled in Montheim Village');
    replaceWorldMap(world, 'warrior-plains');
    assert.equal(vista.isEnabled(), false, 'disabled in Great Plains');
    replaceWorldMap(world, 'warrior-v3');
    assert.equal(vista.isEnabled(), true, 're-enabled returning to Montheim Village');
  } finally {
    engine.dispose();
  }
});

test('Warrior scabbard handles combat draw, combat run, post-combat sheathe, non-combat run, dialogue sheathe, and pre-mount sheathing', async () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  try {
    const rig = makeMockWarriorRig(scene);
    const scab = createWarriorScabbard({
      scene,
      actor: rig.actor,
      nodes: rig.nodes,
      sword: rig.sword,
      shield: rig.shield,
      initialMode: 'noncombat',
    });

    // Starts sheathed in peaceful mode
    assert.equal(scab.mode, 'noncombat');
    assert.equal(scab.swordInScabbard, true);

    // Non-combat running stays sheathed
    scab.update({ dt: 0.05, state: 'run', moving: true, inCombat: false });
    assert.equal(scab.mode, 'noncombat');
    assert.equal(scab.swordInScabbard, true);
    assert.equal(scab.reason, 'noncombat-run');

    // Entering combat starts smooth coaxial draw
    scab.update({ dt: 0.05, state: 'idle', moving: false, inCombat: true });
    assert.equal(scab.mode, 'combat');
    assert.equal(scab.transitioning, true);
    assert.equal(scab.transitionKind, 'draw');
    for (let i = 0; i < 25; i++) {
      scab.restore();
      scab.update({ dt: 0.05, state: 'run', moving: true, inCombat: true });
    }
    assert.equal(scab.transitioning, false, 'draw finishes cleanly while running in combat');
    assert.equal(scab.swordInScabbard, false, 'sword drawn in hand for combat run');
    assert.equal(rig.sword.parent, rig.rHand);

    // NPC dialogue immediately begins sheathing without waiting for calm delay
    scab.restore();
    scab.update({ dt: 0.05, state: 'idle', moving: false, inCombat: false, dialogueOpen: true });
    assert.equal(scab.mode, 'noncombat');
    assert.equal(scab.transitioning, true);
    assert.equal(scab.transitionKind, 'sheathe');

    // Instant 0-delay draw on combat attack mid-sheathe
    scab.restore();
    scab.update({ dt: 0.016, state: 'slash', moving: false, inCombat: false });
    assert.equal(scab.mode, 'combat');
    assert.equal(scab.transitioning, false);
    assert.equal(scab.swordInScabbard, false, 'combat attack draws instantly with zero input delay');

    // Post-combat calm delay -> smooth sheathe back into scabbard
    for (let i = 0; i < Math.ceil((WARRIOR_SCABBARD_POLICY.postCombatSheatheDelay + 0.2) / 0.05); i++) {
      scab.restore();
      scab.update({ dt: 0.05, state: 'idle', moving: false, inCombat: false });
    }
    assert.equal(scab.mode, 'noncombat');
    assert.equal(scab.transitioning, true);
    assert.equal(scab.transitionKind, 'sheathe');

    // Instant combat draw then test pre-mount sheathing via riding-horse.js!
    scab.resetPeaceful({ combat: true });
    assert.equal(scab.swordInScabbard, false);

    const { document: doc } = parseHTML('<html lang="ko"><body><main id="app"><div class="top-actions"><button data-chapter="bag"></button></div><button id="attack-button"></button><button id="guard-button"></button></main></body></html>');
    const root = doc.getElementById('app');
    const slot = new Map();
    const storage = { getItem: k => slot.get(k), setItem: (k, v) => slot.set(k, v) };
    const saddle = { position: new Vector3(), rotation: new Vector3(), parent: { computeWorldMatrix: () => Matrix.IdentityReadOnly }, isDisposed: () => false };
    rig.actor.metadata = { saddleOffset: saddle };
    const rideWorld = { mapId: 'great-plains', terrain: { heightAt: () => 0 }, warriorScabbard: scab };
    const ride = createRidingHorse({
      root, world: rideWorld, storage, player: () => rig.actor,
      ridingAllowed: () => true, riderAlive: () => true, forwardYaw: () => 0, tell() {},
      pose: () => ({ ready: true, hips: { computeWorldMatrix() {}, get absolutePosition() { return new Vector3(0, 1, 0); } }, apply() {} }),
      makeHorse: () => ({ ready: Promise.resolve({}), play() {}, saddleContactToRef(v) { v.set(0, 1.48, 0); return true; }, speed() {}, place() {}, dispose() {} }),
    });
    ride.offer();
    ride.updateAvailability();
    await root.querySelector('.v03-ride-toggle').onclick();

    // Immediately after clicking Mount while sword is drawn: enters sheathing phase & keeps sword visible while sheathing!
    assert.equal(ride.phase, 'sheathing', 'horse mount waits for pre-mount sheathing first');
    assert.equal(rig.sword.isEnabled(false), true, 'sword stays visible so player watches it slide into scabbard');
    assert.equal(rig.shield.isEnabled(false), false, 'forearm shield is stowed for reins');
    assert.equal(scab.transitionKind, 'sheathe');

    // Advance frames so sheathe finishes -> horse arrives & mounts -> sword stays seated in scabbard!
    for (let i = 0; i < 200 && !ride.active; i++) {
      scab.restore();
      scab.update({ dt: 1 / 30, state: 'idle', moving: false, inCombat: false, ridingPhase: ride.phase });
      ride.afterMove({ state: 'idle' }, 0, 1 / 30);
    }
    assert.equal(ride.active, true, 'rider mounts cleanly once sword is seated in scabbard');
    assert.equal(scab.swordInScabbard, true, 'sword remains seated inside left-hip scabbard while riding');
    assert.equal(rig.sword.isEnabled(false), true, 'sheathed sword remains visible on hip while riding');

    ride.dispose();
    scab.dispose();
  } finally {
    scene.dispose();
    engine.dispose();
  }
});
