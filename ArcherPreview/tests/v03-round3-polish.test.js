import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseHTML } from 'linkedom';
import { NullEngine, Scene, TransformNode, Vector3, Quaternion, Matrix, Mesh, ArcRotateCamera, MeshBuilder, StandardMaterial, PBRMaterial } from '@babylonjs/core';
import { createWorld, replaceWorldMap } from '../src/world.js';
import { SKY_YAW_DAMP } from '../src/sky.js';
import { FAR_BACKDROP_YAW_DAMP } from '../src/mountain-backdrop.js';
import { settlementPlacements, villagePlainsVistaProps } from '../src/v03/settlement-scenery.js';
import { villagePlacements } from '../src/fixed-layouts.js';
import { VILLAGE_PLAINS_OUTSKIRTS_PLACEMENTS } from '../src/village-plains-outskirts.js';
import { createScabbardStance, STANCE_TIMING, measureSwordBladeFit, DEFAULT_SCABBARD_CONFIG } from '../src/v03/scabbard-stance.js';
import { createForgeBench, FORGE_VIEW } from '../src/v03/forge-bench.js';
import { applyNpcLook } from '../src/npc-look.js';
import { createTownShop } from '../src/v03/town-shop.js';
import { createTownEconomy } from '../src/v03/town-economy.js';
import { GoldLoot } from '../src/gold-loot.js';
import { readRuntimeGltf } from './helpers/read-runtime-gltf.js';
import { readAccessor } from '../scripts/web-geometry.js';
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
    documentElement: { dataset: { edition: 'moonforest-0.4' } },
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

test('0.3 sky stays world-locked on camera orbit while clouds drift slowly and independently, and mountains stay fixed', () => {
  assert.equal(SKY_YAW_DAMP, 0, 'sky does not follow camera rotation');
  assert.equal(FAR_BACKDROP_YAW_DAMP, 0, 'mountains remain world-locked');
  const engine = new NullEngine();
  try {
    const worldV03 = withEditionDoc(() => createWorld(engine, { village: true, gameplayV03: true, touchDevice: false }));
    worldV03.camera.alpha = 1.5;
    worldV03.tick(1.0);
    const drift1 = worldV03.sky.drift.x;
    assert.equal(worldV03.sky.material._floats.uYawOffset, 0, '0.3 sky stays world-locked when orbiting camera');
    assert.equal(worldV03.mountains.material._floats.uYawOffset, 0, '0.3 mountains stay world-locked');
    worldV03.camera.alpha = -2.1;
    worldV03.tick(2.0);
    const drift2 = worldV03.sky.drift.x;
    assert.equal(worldV03.sky.material._floats.uYawOffset, 0, 'sky remains fixed across arbitrary camera turns');
    assert.ok(drift2 > drift1 && (drift2 - drift1) < 0.01, `clouds drift slowly and independently (delta=${(drift2 - drift1).toFixed(5)})`);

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

    // Night fireflies STAY VISIBLE even when thermal skipPollen is true AND inside Montheim Village,
    // with sparse count (9-16) and delicate scale so night stays atmospheric without swarming.
    const nightState = { nature: true, particleMode: 'firefly', rainIntensity: 0, skipPollen: true, weatherMode: 'clear', timeMode: 'night' };
    weather.syncState(nightState);
    weather.update(2.0, 0.016, pos, nightState);
    assert.equal(weather.glowMesh.isEnabled(), true, 'night fireflies remain visible under thermal skipPollen');
    assert.equal(weather.glowMesh.material._vectors4.uExclude.w, 0, 'village night fireflies are not culled by 41m exclusion');
    assert.ok(weather.glowMesh.thinInstanceCount >= 8 && weather.glowMesh.thinInstanceCount <= 16, `sparse mobile firefly count (got ${weather.glowMesh.thinInstanceCount})`);
    assert.ok(weather.glowMesh.material._floats.uScale <= 0.15, `delicate firefly size (got ${weather.glowMesh.material._floats.uScale})`);
    weather.dispose();
  } finally {
    engine.dispose();
  }
});

test('Village -> Great Plains north-gate vista uses real 3D outskirts wagon & rail fences instead of mismatched 2D WebP billboard', () => {
  const engine = new NullEngine();
  try {
    const world = withEditionDoc(() => createWorld(engine, { village: true, gameplayV03: true, touchDevice: false }));
    assert.equal(world.mountains.metadata.villagePlainsVista, undefined, 'no flat 2D WebP billboard card cutting through real 3D outskirts');
    assert.equal(world.scene.getMeshByName('village-plains-vista'), null, 'village-plains-vista mesh removed');
  } finally {
    engine.dispose();
  }

  const town03 = settlementPlacements('village', [...villagePlacements(), ...VILLAGE_PLAINS_OUTSKIRTS_PLACEMENTS]);
  const villageManifest = JSON.parse(readFileSync(resolve(import.meta.dirname, '../public/assets/village.json'), 'utf8'));
  const wagon = town03.find(p => p.id === 'v03-vista-opening-wagon');
  assert.ok(wagon && wagon.asset === 'covered-wagon', 'real 3D covered wagon placed on north Great Plains road');
  assert.ok(Math.abs(wagon.x - 0.79) < 0.05 && Math.abs(wagon.z - 100.3) < 0.1, 'wagon matches exact plainsToVillage coordinates');
  assert.equal(wagon.colliderRadius, 0, 'outskirts vista wagon adds zero village collision');
  const fences = villagePlainsVistaProps.filter(p => p.asset === 'rail-fence');
  assert.ok(fences.length >= 8, 'real 3D Great Plains rail fences mirror road shoulder & meadow');
  for (const prop of villagePlainsVistaProps) {
    assert.ok(town03.includes(prop), `${prop.id} included in 0.3 village overlay`);
    assert.ok(villageManifest.assets[prop.asset], `${prop.asset} reuses existing village.json KTX2 asset (0 extra models/textures)`);
  }
});

test('Attack input while sheathed plays brisk draw first, then chains into tap-slash or held-charge, with 0 delay when already drawn', () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  try {
    const rig = makeMockWarriorRig(scene);
    const scab = createWarriorScabbard({
      scene, actor: rig.actor, nodes: rig.nodes, sword: rig.sword, shield: rig.shield, initialMode: 'noncombat',
    });
    assert.equal(scab.needsAttackDraw(), true, 'sheathed sword requires draw-first on attack');
    assert.equal(scab.needsAttackDraw({ airborne: true }), false, 'mid-air plunge attacks stay immediate');
    assert.equal(scab.needsAttackDraw({ weaponProfile: 'trophy:goblin-archer-bow' }), false, 'non-sword trophies stay immediate');

    // 1. Tap attack while sheathed -> begins brisk coaxial draw -> releasing mid-draw queues a single tap slash
    assert.equal(scab.beginAttackDraw({ held: true }), true);
    assert.equal(scab.isAttackDrawing(), true);
    assert.equal(scab.transitionKind, 'draw');
    scab.setAttackDrawHeld(false);
    let readyKind = null;
    for (let i = 0; i < 30 && !readyKind; i++) {
      scab.restore();
      scab.update({ dt: 0.03, state: 'idle', moving: false, inCombat: false });
      readyKind = scab.consumeReadyAttackDraw();
    }
    assert.equal(readyKind, 'tap', 'tap-attack while sheathed finishes draw and emits tap attack');
    assert.equal(scab.swordInScabbard, false, 'sword is drawn in hand when slash fires');
    assert.equal(scab.needsAttackDraw(), false, 'subsequent attacks while drawn have 0 draw delay');

    // 2. Hold attack while sheathed -> keeping button held emits held charge once draw finishes
    scab.resetPeaceful({ combat: false });
    assert.equal(scab.beginAttackDraw({ held: true }), true);
    readyKind = null;
    for (let i = 0; i < 30 && !readyKind; i++) {
      scab.restore();
      scab.update({ dt: 0.03, state: 'idle', moving: false, inCombat: false });
      readyKind = scab.consumeReadyAttackDraw();
    }
    assert.equal(readyKind, 'hold', 'held-attack while sheathed chains directly into held charge');

    // 3. Dodge / dialogue / cancel interrupts pending attack draw without phantom strike
    scab.resetPeaceful({ combat: false });
    assert.equal(scab.beginAttackDraw({ held: false }), true);
    scab.cancelAttackDraw();
    assert.equal(scab.isAttackDrawing(), false);
    assert.equal(scab.consumeReadyAttackDraw(), null);

    scab.dispose();
  } finally {
    scene.dispose();
    engine.dispose();
  }
});

test('Real warrior-v3 rig: combat guard keeps wrist straight (<15 deg) with cutting edge facing forward, and draw/sheathe stay kink-free with <0.5mm handoff', async () => {
  const base = new URL('../public/assets/', import.meta.url);
  const config = JSON.parse(readFileSync(new URL('warrior-v3-mobile2k.json', base), 'utf8'));
  const { gltf, files } = await readRuntimeGltf(new URL(config.model, base));
  const engine = new NullEngine();
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  try {
    const root = new TransformNode('warrior-root', scene);
    root.scaling.setAll(config.scale ?? 1.8146);
    const nodes = gltf.nodes.map(n => {
      const nd = new TransformNode(n.name, scene);
      nd.position.copyFromFloats(...(n.translation ?? [0, 0, 0]));
      nd.rotationQuaternion = Quaternion.FromArray(n.rotation ?? [0, 0, 0, 1]);
      nd.scaling.copyFromFloats(...(n.scale ?? [1, 1, 1]));
      return nd;
    });
    gltf.nodes.forEach((n, i) => (n.children ?? []).forEach(c => { nodes[c].parent = nodes[i]; }));
    for (const idx of gltf.scenes[gltf.scene ?? 0].nodes) nodes[idx].parent = root;

    const read = i => {
      const a = gltf.accessors[i], w = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type];
      const v = readAccessor(gltf, files, i);
      return Array.from({ length: a.count }, (_, k) => Array.from(v.subarray(k * w, (k + 1) * w)));
    };
    const sampleClip = (clipName, t = 0) => {
      const clip = gltf.animations.find(a => a.name === clipName);
      for (const ch of clip.channels) {
        const smp = clip.samplers[ch.sampler];
        const times = read(smp.input).flat();
        const vals = read(smp.output);
        let idx = 0;
        while (idx + 1 < times.length && times[idx + 1] <= t) idx++;
        const v = vals[idx], nd = nodes[ch.target.node];
        if (ch.target.path === 'rotation') nd.rotationQuaternion.copyFromFloats(v[0], v[1], v[2], v[3]);
        else if (ch.target.path === 'translation') nd.position.copyFromFloats(v[0], v[1], v[2]);
        else if (ch.target.path === 'scale') nd.scaling.copyFromFloats(v[0], v[1], v[2]);
      }
      root.computeWorldMatrix(true);
      for (const n of nodes) n.computeWorldMatrix(true);
    };

    const by = name => nodes.find(x => x.name === name);
    const rFore = by('mixamorig:RightForeArm'), rHand = by('mixamorig:RightHand'), rMid = by('mixamorig:RightHandMiddle1');
    const sword = by('Golden_Oathblade');

    const measureWristAndBlade = () => {
      root.computeWorldMatrix(true);
      for (const n of [rFore, rHand, rMid, sword]) n.computeWorldMatrix(true);
      const fd = rHand.getAbsolutePosition().subtract(rFore.getAbsolutePosition()).normalize();
      const hd = rMid.getAbsolutePosition().subtract(rHand.getAbsolutePosition()).normalize();
      const bendDeg = Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(fd, hd)))) * 180 / Math.PI;
      const qL = rHand.rotationQuaternion.clone().normalize();
      const qT = new Quaternion(0, qL.y, 0, qL.w);
      const tl = Math.hypot(qT.y, qT.w);
      if (tl > 1e-6) { qT.y /= tl; qT.w /= tl; } else qT.set(0, 0, 0, 1);
      const qS = qL.multiply(qT.clone().conjugate());
      const swingDeg = 2 * Math.acos(Math.min(1, Math.abs(qS.w))) * 180 / Math.PI;
      const twistDeg = 2 * Math.acos(Math.min(1, Math.abs(qT.w))) * 180 / Math.PI;
      const sm = sword.getWorldMatrix();
      const edge = Vector3.TransformNormal(Vector3.RightReadOnly, sm).normalize();
      const flat = Vector3.TransformNormal(new Vector3(0, 0, 1), sm).normalize();
      const guardW = Vector3.TransformCoordinates(new Vector3(0, 0.50, 0), sm);
      return { bendDeg, swingDeg, twistDeg, edge, flat, guardW };
    };

    sampleClip(config.animations.idle, 0);
    const stance = createScabbardStance({ scene, actor: root, nodes, sword });

    // 1. Combat Idle Guard: straight wrist (<15 deg) & cutting edge (+X) facing forward (+Z), flat (+Z) sideways!
    stance.setMode('combat', { instant: true });
    stance.apply({ dt: 0, state: 'idle', moving: false });
    const guard = measureWristAndBlade();
    assert.ok(guard.bendDeg < 15, `combat idle wrist bend must stay straight (<15 deg, got ${guard.bendDeg.toFixed(1)})`);
    assert.ok(guard.swingDeg < 15, `combat idle wrist swing must stay straight (<15 deg, got ${guard.swingDeg.toFixed(1)})`);
    assert.ok(guard.twistDeg < 18, `combat idle wrist twist transferred to forearm (<18 deg, got ${guard.twistDeg.toFixed(1)})`);
    assert.ok(guard.edge.z > 0.70, `sword cutting edge (+X) must face forward (+Z > 0.70, got ${guard.edge.z.toFixed(3)})`);
    assert.ok(Math.abs(guard.flat.z) < 0.22, `sword flat face (+Z) must face sideways (|z| < 0.22, got ${guard.flat.z.toFixed(3)})`);
    stance.restore();

    // 2. Non-combat Idle & Run: empty right hand relaxed (<18 deg)
    stance.setMode('noncombat', { instant: true });
    stance.apply({ dt: 0, state: 'idle', moving: false });
    const ncIdle = measureWristAndBlade();
    assert.ok(ncIdle.bendDeg < 18 && ncIdle.twistDeg < 18, `noncombat idle hand relaxed (bend=${ncIdle.bendDeg.toFixed(1)}, twist=${ncIdle.twistDeg.toFixed(1)})`);
    stance.restore();

    sampleClip(config.animations.run, 0.2);
    stance.apply({ dt: 0, state: 'run', moving: true });
    const ncRun = measureWristAndBlade();
    assert.ok(ncRun.bendDeg < 18 && ncRun.twistDeg < 18, `noncombat run hand relaxed (bend=${ncRun.bendDeg.toFixed(1)}, twist=${ncRun.twistDeg.toFixed(1)})`);
    stance.restore();

    // 3. Draw & Sheathe: <0.5mm handoff continuity & zero extreme wrist kinks (<60 deg across entire motion)
    for (const [kind, dur, split] of [['draw', STANCE_TIMING.drawSeconds, STANCE_TIMING.drawClearAt], ['sheathe', STANCE_TIMING.sheatheSeconds, STANCE_TIMING.sheatheTipAt]]) {
      stance.setMode(kind === 'draw' ? 'noncombat' : 'combat', { instant: true });
      stance.setMode(kind === 'draw' ? 'combat' : 'noncombat', { instant: false });
      let beforeSplit = null, afterSplit = null;
      for (const p of [0.10, 0.22, split - 0.001, split + 0.001, 0.55, 0.75, 0.90, 0.99]) {
        sampleClip(config.animations.idle, 0);
        stance.apply({ dt: 0, state: 'idle', moving: false, transitionTime: p * dur });
        const m = measureWristAndBlade();
        assert.ok(m.bendDeg < 60, `${kind} p=${p.toFixed(3)} wrist bend must stay natural (<60 deg, got ${m.bendDeg.toFixed(1)})`);
        if (Math.abs(p - (split - 0.001)) < 1e-6) beforeSplit = m;
        if (Math.abs(p - (split + 0.001)) < 1e-6) afterSplit = m;
        stance.restore();
      }
      assert.ok(Vector3.Distance(beforeSplit.guardW, afterSplit.guardW) < 0.0005, `${kind} handoff guard jump < 0.5mm`);
      assert.ok(Vector3.Dot(beforeSplit.edge, afterSplit.edge) > 0.999, `${kind} handoff edge alignment seamless`);
    }

    stance.dispose();
  } finally {
    scene.dispose();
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

test('Scabbard aligns coaxially with 0 blade poke and shrinks oversized swords (like alpha-fang) to standard size while sheathed, restoring full size on draw', async () => {
  // Confirm snug hip placement (moved back from legacy posZ=-0.06 floating in front of groin to belt line posZ=-0.132)
  assert.ok(DEFAULT_SCABBARD_CONFIG.posZ <= -0.12 && DEFAULT_SCABBARD_CONFIG.posX <= 0.03,
    `scabbard hugs left waist belt (posX=${DEFAULT_SCABBARD_CONFIG.posX}, posZ=${DEFAULT_SCABBARD_CONFIG.posZ})`);

  const engine = new NullEngine();
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  try {
    const rig = makeMockWarriorRig(scene);
    const makeBlade = (name, len, width, thick, shiftX = 0) => {
      const m = MeshBuilder.CreateBox(name, { width, height: len, depth: thick }, scene);
      const pos = m.getVerticesData('position');
      for (let i = 0; i < pos.length; i += 3) {
        pos[i] += shiftX;
        pos[i + 1] += 0.50 - len * 0.5;
      }
      m.setVerticesData('position', pos);
      m.refreshBoundingInfo();
      return m;
    };
    const standard = makeBlade('std-blade', 1.45, 0.117, 0.049);
    const dagger = makeBlade('goblin-dagger', 1.03, 0.22, 0.08);
    const alphaFang = makeBlade('alpha-fang', 2.18, 0.214, 0.074, 0.04);

    const fitStd = measureSwordBladeFit(standard, 0.29444);
    const fitDag = measureSwordBladeFit(dagger, 0.29444);
    const fitBig = measureSwordBladeFit(alphaFang, 0.29444);
    assert.equal(fitStd.oversized, false, 'standard oathblade needs no sheathe shrink');
    assert.equal(fitStd.sheathMulY, 1, 'standard sword stays 1.0x when sheathed');
    assert.ok(fitDag.scaleY < fitStd.scaleY * 0.85, `short dagger shortens scabbard (${fitDag.scaleY.toFixed(3)} < ${fitStd.scaleY.toFixed(3)})`);
    assert.equal(fitBig.oversized, true, 'alpha-fang detected as oversized');
    assert.ok(Math.abs(fitBig.scaleY - fitStd.scaleY) < 0.02, `scabbard stays sleek standard size for alpha-fang (${fitBig.scaleY.toFixed(3)} ≈ ${fitStd.scaleY.toFixed(3)})`);
    assert.ok(fitBig.sheathMulY < 0.72 && fitBig.sheathMulX < 0.72, `alpha-fang shrinks to standard sword dimensions when sheathed (mulX=${fitBig.sheathMulX.toFixed(3)}, mulY=${fitBig.sheathMulY.toFixed(3)})`);

    // Verify dynamic sheathed shrink -> draw expand -> combat full size -> sheathe shrink cycle on oversized alpha-fang!
    alphaFang.parent = rig.rHand;
    alphaFang.rotationQuaternion = Quaternion.Identity();
    alphaFang.scaling.setAll(0.29444);
    const stance = createScabbardStance({ scene, actor: rig.actor, nodes: rig.nodes, sword: alphaFang });
    const sharedMat = new PBRMaterial('scabbard-leather', scene);
    sharedMat.unlit = true;
    const harness = stance.attachBeltHarness(sharedMat);
    assert.ok(harness && harness.getTotalVertices() > 40, 'slim leather waist-belt straps built');
    assert.equal(harness.material, sharedMat, 'straps share scabbard leather material (0 extra textures)');
    assert.equal(harness.metadata?.warriorScabbard, true, 'straps get player-matched thin outline tag');

    // 1. Sheathed (noncombat): alpha-fang shrinks to standard sword scale
    stance.setMode('noncombat', { instant: true });
    stance.apply({ dt: 0, state: 'idle', moving: false });
    assert.ok(alphaFang.scaling.y < 0.29444 * 0.72, `sheathed alpha-fang matches standard sword size (${alphaFang.scaling.y.toFixed(4)})`);
    stance.restore();

    // 2. Draw transition: stays standard size inside tube, then expands smoothly back to full size once drawn!
    stance.setMode('combat', { instant: false });
    stance.apply({ dt: 0, state: 'idle', moving: false, transitionTime: 0.35 * STANCE_TIMING.drawSeconds });
    const inTubeScaleY = alphaFang.scaling.y;
    stance.restore();
    stance.apply({ dt: 0, state: 'idle', moving: false, transitionTime: 0.78 * STANCE_TIMING.drawSeconds });
    const midDrawScaleY = alphaFang.scaling.y;
    stance.restore();
    stance.apply({ dt: 0, state: 'idle', moving: false, transitionTime: 0.98 * STANCE_TIMING.drawSeconds });
    const endDrawScaleY = alphaFang.scaling.y;
    stance.restore();
    assert.ok(inTubeScaleY < 0.29444 * 0.72, 'stays standard-sized while sliding inside scabbard');
    assert.ok(midDrawScaleY > inTubeScaleY + 0.02 && midDrawScaleY < 0.29444, 'smoothly grows back to giant size after clearing throat');
    assert.ok(Math.abs(endDrawScaleY - 0.29444) < 1e-4, 'reaches 100% full combat size when drawn');

    // 3. Sheathe transition: shrinks smoothly to standard size before entering scabbard throat!
    stance.setMode('combat', { instant: true });
    stance.setMode('noncombat', { instant: false });
    stance.apply({ dt: 0, state: 'idle', moving: false, transitionTime: 0.40 * STANCE_TIMING.sheatheSeconds });
    assert.ok(alphaFang.scaling.y < 0.29444 * 0.72, 'shrinks to standard size before sliding into scabbard');
    stance.restore();

    stance.dispose();
    assert.equal(harness.isDisposed(), true, 'straps dispose cleanly with stance');
    sharedMat.dispose();
  } finally {
    scene.dispose();
    engine.dispose();
  }
});

test('3D forge bench uses painterly smithy backdrop, camera-locked toon shading, thin crisp ink, leather-wrap grip and natural shoulder width', () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  try {
    const camera = new ArcRotateCamera('forge-cam', 0.6, 1.1, 11, new Vector3(2, 1, 5), scene);
    const canvas = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
    const anvilTpl = MeshBuilder.CreateBox('tpl-anvil', { width: 0.8, height: 0.63, depth: 0.4 }, scene);
    anvilTpl.material = new PBRMaterial('tpl-anvil-mat', scene);
    applyNpcLook({ meshes: [anvilTpl] }, { outlinePixels: 0, interior: false, brightness: 1.2 });
    const hammerTpl = MeshBuilder.CreateBox('tpl-hammer', { width: 0.5, height: 0.25, depth: 0.08 }, scene);
    hammerTpl.material = anvilTpl.material;

    const bench = createForgeBench({
      scene, camera, canvas, slot: 'sword',
      models: { anvil: anvilTpl, hammer: hammerTpl, armor: {} },
    });
    try {
      const bg = scene.getMeshByName('v03-forge-smithy-bg');
      const anvil = scene.getMeshByName('v03-forge-anvil');
      const hammer = scene.getMeshByName('v03-forge-hammer');
      const anvilInk = scene.getMeshByName('v03-forge-anvil-ink');
      assert.ok(bg, 'painterly smithy backdrop quad mounted');
      assert.equal(bg.material?.disableDepthWrite, true, 'smithy backdrop never clips foreground tools');
      assert.equal(anvil.metadata?.forgeToon, true, 'anvil uses camera-locked smithy toon shader');
      assert.equal(hammer.metadata?.forgeToon, true, 'hammer uses camera-locked smithy toon shader');
      assert.ok(anvilInk.metadata.outlinePixels <= 0.46, `anvil outline is fine & crisp (got ${anvilInk.metadata.outlinePixels})`);
      // 2026-12-28: whole arms from her own shoulders (v04-forge-smithy.test.js measures the joints).
      const wide = FORGE_VIEW.shoulder.Right[0] - FORGE_VIEW.shoulder.Left[0];
      assert.ok(wide > 0.3 && wide <= 0.48, `natural knight shoulder width (got ${wide})`);
      bench.layout({ x: 640, y: 360 }, canvas.getBoundingClientRect());
      try { bench.draw(200, 0.5); } catch { /* NullEngine */ }
      assert.ok(anvil.metadata.forgeLightDir.length() > 0.99, 'camera-locked smithy key light direction stays normalized');
    } finally {
      bench.dispose();
    }
    assert.equal(scene.getMeshByName('v03-forge-smithy-bg'), null, 'smithy backdrop disposed cleanly');
    assert.equal(scene.materials.some(m => m.name === 'v03-forge-smithy-bg-mat'), false, 'smithy backdrop material disposed cleanly');
  } finally {
    scene.dispose();
    engine.dispose();
  }
});

test('Blacksmith crafting tab (장비 제련) tags dialog dataset.tab=make and keeps clean single-column mobile card styling', () => {
  const { document, window } = parseHTML('<html lang="ko"><body><main id="app"></main></body></html>');
  window.requestAnimationFrame = () => 1;
  window.cancelAnimationFrame = () => {};
  const slot = new Map();
  const storage = { getItem: k => slot.get(k) ?? null, setItem: (k, v) => slot.set(k, v) };
  const gold = new GoldLoot({ storage });
  gold.creditCumulative('craft-ui', 2000);
  const economy = createTownEconomy(gold);
  const shop = createTownShop({ root: document.getElementById('app'), economy, onChange() {}, onPause() {} });
  const dialog = document.querySelector('dialog');
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; dialog.dispatchEvent(new window.Event('close')); };
  try {
    void shop.show('smith', 'make');
    assert.equal(dialog.dataset.mode, 'shop');
    assert.equal(dialog.dataset.tab, 'make', 'crafting tab sets data-tab=make for clean mobile card styling');
    const css = readFileSync(resolve(import.meta.dirname, '../src/v03/town-shop.css'), 'utf8');
    assert.match(css, /\.mf-town-shop\[data-mode=shop\]\[data-tab=make\]\[open\]>\.mf-shop-scroll\{[^}]*display:block/, 'mobile landscape craft tab uses single-column desktop-like list');
    assert.match(css, /\.mf-shop-scroll\{[^}]*grid-template-columns:repeat\(2[^}]*grid-auto-rows:max-content/, 'a long row keeps its whole height in the two columns of a phone');
    assert.match(css, /@media \(max-width:600px\)\{[^}]*\.mf-town-shop\[data-mode=shop\]\[data-tab=make\]/, 'mobile portrait craft tab keeps clean card spacing');
  } finally {
    shop.dispose();
  }
});
