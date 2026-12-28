import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { createV03LongswordRuntime } from '../src/v03/v03-longsword-runtime.js';
import { PlaygroundInput } from '../src/input.js';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import '@babylonjs/loaders/glTF/index.js';
import { readRuntimeGltf } from './helpers/read-runtime-gltf.js';
import { readMapContainer } from '../src/map-container.js';
import { configurePlayerSize, playerDimensions } from '../src/player-dimensions.js';
import { CharacterAnimator } from '../src/animation.js';
import { createLongswordBiomechanics } from '../src/longsword-review/longsword-biomechanics.js';
import { classifyTransition, GUARD_IDS } from '../src/longsword-review/meisterhau-data.js';

import {
  SWORD_PARRY_CONFIG,
  evaluateSwordParry,
  createPostureTracker,
  bossPostureThreshold,
} from '../src/v03/sword-parry.js';
import { createLeverController, LEVER_CONFIG } from '../src/longsword-review/lever-controller.js';
import { createDuelRival, RIVAL_STAMINA, RIVAL_DIFFICULTIES, RIVAL_DIFFICULTY_ORDER } from '../src/longsword-review/duel-rival.js';
import { createBladeBindPhysics } from '../src/longsword-review/blade-bind-physics.js';
import { DOPPELGANGER_MAX_HP } from '../src/v03/village-doppelganger.js';
import {
  WarriorV2Controller,
  V2_STAMINA_COST,
  V2_STAMINA_REGEN,
  V2_SHIELD_GUARD_REGEN_SCALE,
} from '../src/warrior-v2.js';
import { BACKPEDAL, backpedalSpeed, createBackpedalPose } from '../src/v03/backpedal-pose.js';
import { heavyImpacts } from '../src/v03/heavy-impact.js';
import { BossEncounter, isBossSuperArmorHeavy, V03_MONSTER_HP_MULTIPLIER } from '../src/boss-encounter.js';
import { BossBrain, BOSS_HEAVY_ATTACKS } from '../src/boss-spec.js';
import { WolfV02Brain } from '../src/wolf-v02-spec.js';
import { ElenaBrain } from '../src/elena-spec.js';
import { CHAPTER_COMBAT, ChapterEnemyBrain, HOBGOBLIN_DOWN_POISE_HITS } from '../src/v03/chapter-enemy-brain.js';
import { VillageNavigation } from '../src/village-navigation.js';

const DUR = { idle: 1, run: 0.72, slash: 1.08, attack: 1.5, judgment: 2.0, shieldPush: 1.2, dodge: 0.85, knockdown: 1.2, getUp: 1.2 };

test('Timing + Clash-Cut Parry evaluates timing window, mid-swing clash, sustained block, guard break, and unparryables', () => {
  const playerPos = { x: 0, y: 0, z: 0 };
  const frontFoe = { x: 0, y: 0, z: 2 };
  const rearFoe = { x: 0, y: 0, z: -2 };

  // 1. Fresh defensive guard shift within 0.24s -> Timing Parry
  const timing = evaluateSwordParry({
    eligible: true,
    lsState: { active: true, mode: 'lever_hold', currentGuard: 'ochs_left', phase: 1, transition: { isStrike: false } },
    guardChangeAge: 0.12,
    playerPos, playerYaw: 0, sourcePos: frontFoe,
    stamina: 50,
  }, {});
  assert.equal(timing.outcome, 'timing_parry');
  assert.equal(timing.damageScale, 0);
  assert.equal(timing.staminaDelta, SWORD_PARRY_CONFIG.parryStaminaGain);

  // 2. Idle: nothing turns a blow but the sword's own guard (the quick parry tap went with the guard button, 2026-12-28)
  assert.equal(evaluateSwordParry({ eligible: true, lsState: { active: false, mode: 'idle', currentGuard: 'zwerch_hub' }, playerPos, playerYaw: 0, sourcePos: frontFoe, stamina: 5 }, {}).outcome, 'none');

  // 3. Mid-swing Clash-Cut Parry (Meisterhau counter)
  const clash = evaluateSwordParry({
    eligible: true,
    lsState: { active: true, mode: 'lever_move', currentGuard: 'pflug_right', phase: 0.32, transition: { isStrike: true, arcStyle: 'langort' } },
    guardChangeAge: 0.5,
    clashCooldown: 0,
    playerPos, playerYaw: 0, sourcePos: frontFoe,
    stamina: 30,
  }, {});
  assert.equal(clash.outcome, 'clash_parry');
  assert.equal(clash.damageScale, 0);
  assert.equal(clash.staminaDelta, SWORD_PARRY_CONFIG.parryStaminaGain);

  // 4. Clash cooldown blocks spam invulnerability
  const clashCd = evaluateSwordParry({
    eligible: true,
    lsState: { active: true, mode: 'lever_move', currentGuard: 'pflug_right', phase: 0.32, transition: { isStrike: true, arcStyle: 'langort' } },
    guardChangeAge: 0.5,
    clashCooldown: 0.2,
    playerPos, playerYaw: 0, sourcePos: frontFoe,
    stamina: 30,
  }, {});
  assert.equal(clashCd.outcome, 'none');

  // 5. Held defensive guard past timing window -> Blade Block (75% mitigation, stamina cost)
  const block = evaluateSwordParry({
    eligible: true,
    lsState: { active: true, mode: 'lever_hold', currentGuard: 'pflug_left', phase: 1, transition: { isStrike: false } },
    guardChangeAge: 0.65,
    playerPos, playerYaw: 0, sourcePos: frontFoe,
    stamina: 40,
  }, {});
  assert.equal(block.outcome, 'blade_block');
  assert.equal(block.damageScale, SWORD_PARRY_CONFIG.blockDamageScale);
  assert.equal(block.staminaDelta, -SWORD_PARRY_CONFIG.blockStaminaCost);

  // 6. Held defensive guard with insufficient stamina -> Guard Break
  const gBreak = evaluateSwordParry({
    eligible: true,
    lsState: { active: true, mode: 'lever_hold', currentGuard: 'pflug_left', phase: 1, transition: { isStrike: false } },
    guardChangeAge: 0.65,
    playerPos, playerYaw: 0, sourcePos: frontFoe,
    stamina: 5,
  }, {});
  assert.equal(gBreak.outcome, 'guard_break');
  assert.equal(gBreak.damageScale, 1);

  // 7. Unparryables: grab, ignoresGuard, rear ambush, ineligible
  assert.equal(evaluateSwordParry({ eligible: true, lsState: { active: true, mode: 'lever_hold', currentGuard: 'ochs_left' }, guardChangeAge: 0.1, playerPos, playerYaw: 0, sourcePos: frontFoe, grab: true }, {}).outcome, 'none');
  assert.equal(evaluateSwordParry({ eligible: true, lsState: { active: true, mode: 'lever_hold', currentGuard: 'ochs_left' }, guardChangeAge: 0.1, playerPos, playerYaw: 0, sourcePos: frontFoe, ignoresGuard: true }, {}).outcome, 'none');
  assert.equal(evaluateSwordParry({ eligible: true, lsState: { active: true, mode: 'lever_hold', currentGuard: 'ochs_left' }, guardChangeAge: 0.1, playerPos, playerYaw: 0, sourcePos: rearFoe }, {}).outcome, 'none');
  assert.equal(evaluateSwordParry({ eligible: false, lsState: { active: true, mode: 'lever_hold', currentGuard: 'ochs_left' }, guardChangeAge: 0.1, playerPos, playerYaw: 0, sourcePos: frontFoe }, {}).outcome, 'none');
});

test('Boss posture tracker accumulates parries cleanly and decays after timeout', () => {
  const tracker = createPostureTracker();
  const wolfBoss = { kind: 'wolf' };
  const bearBoss = { kind: 'bear' };
  const grunt = { kind: 'fox' };

  assert.equal(bossPostureThreshold('wolf'), 2);
  assert.equal(bossPostureThreshold('bear'), 3);
  assert.equal(bossPostureThreshold('fox'), 1);

  assert.equal(tracker.recordParry(grunt, 1.0).broken, false);
  const w1 = tracker.recordParry(wolfBoss, 1.0);
  assert.equal(w1.isBoss, true);
  assert.equal(w1.broken, false);
  assert.equal(w1.stacks, 1);
  const w2 = tracker.recordParry(wolfBoss, 3.0);
  assert.equal(w2.broken, true);
  assert.equal(tracker.peek(wolfBoss, 3.1), 0);

  // Bear requires 3 parries within decay window; waiting > 5.5s resets stacks
  tracker.recordParry(bearBoss, 10.0);
  tracker.recordParry(bearBoss, 12.0);
  assert.equal(tracker.peek(bearBoss, 13.0), 2);
  assert.equal(tracker.peek(bearBoss, 20.0), 0);
  const b1 = tracker.recordParry(bearBoss, 20.0);
  assert.equal(b1.stacks, 1);
  assert.equal(b1.broken, false);
});

test('Swordsmanship strikes (including heavy cuts and thrust) consume normal slash stamina; guard shifts cost 0; shield guard in 0.3 recovers stamina slowly', () => {
  const ctrl = new WarriorV2Controller({ durations: DUR, staminaEnabled: true, shieldGuardRegenScale: V2_SHIELD_GUARD_REGEN_SCALE });
  const lever = createLeverController({
    onConsumeStrikeStamina: () => ctrl.spendStamina('slash', V2_STAMINA_COST.slash),
  });

  // Entering guard & adjacent defensive shift cost 0 stamina
  lever.triggerGuard('ochs_left', { keepHolding: true });
  for (let i = 0; i < 8; i++) lever.step(0.05);
  assert.equal(ctrl.stamina, 100);
  lever.triggerGuard('vom_tag', { keepHolding: true }); // 45-deg parry_shift -> non-strike
  for (let i = 0; i < 8; i++) lever.step(0.05);
  assert.equal(ctrl.stamina, 100);

  // Heavy Scheitelhau (vom_tag -> alber) consumes normal slash stamina (10, NOT 30!)
  assert.equal(lever.triggerGuard('alber', { keepHolding: true }), true);
  assert.equal(ctrl.stamina, 100 - V2_STAMINA_COST.slash);

  // Wait for strike completion + 0.20s cooldown
  for (let i = 0; i < 20; i++) lever.step(0.05);
  assert.equal(LEVER_CONFIG.strikeCooldownSec, 0.20);
  // Thrust also consumes normal slash stamina (10)
  const thrustOk = lever.triggerThrust();
  assert.equal(thrustOk, true);
  assert.equal(ctrl.stamina, 100 - 2 * V2_STAMINA_COST.slash);

  // Low stamina (< 10) refuses strike cleanly
  for (let i = 0; i < 20; i++) lever.step(0.05);
  ctrl.stamina = 5;
  assert.equal(lever.triggerGuard('vom_tag', { keepHolding: true }), false);
  assert.equal(ctrl.stamina, 5);

  // Holding swordsmanship stance (no active strike) lets controller recover stamina normally
  ctrl.staminaSpent = false;
  ctrl.update(0.5, { x: 0, y: 0, alive: true });
  assert.ok(Math.abs(ctrl.stamina - (5 + V2_STAMINA_REGEN * 0.5)) < 1e-6);

  // Shield guard in 0.3 recovers stamina slowly (0.35x normal regen) and works even at 0 stamina!
  const shieldCtrl = new WarriorV2Controller({ durations: DUR, staminaEnabled: true, shieldGuardRegenScale: V2_SHIELD_GUARD_REGEN_SCALE });
  shieldCtrl.stamina = 0;
  assert.equal(shieldCtrl.setShieldHeld(true), true);
  assert.equal(shieldCtrl.shieldExhausted, false);
  shieldCtrl.update(0.2, { x: 0, y: 0, alive: true }); // enters guarding after 0.2s hold
  assert.equal(shieldCtrl.guarding, true);
  const beforeGuard = shieldCtrl.stamina;
  shieldCtrl.update(1.0, { x: 0, y: 0, alive: true });
  const gained = shieldCtrl.stamina - beforeGuard;
  const expectedSlow = V2_STAMINA_REGEN * V2_SHIELD_GUARD_REGEN_SCALE;
  assert.ok(Math.abs(gained - expectedSlow) < 1e-6, `expected slow shield regen ${expectedSlow}, got ${gained}`);
  assert.ok(gained > 0 && gained < V2_STAMINA_REGEN * 0.5);
});

test('Village Doppelganger uses 5x HP (500 vs 500) with 50% execution scaling and supports Timing/Clash Parry', () => {
  assert.equal(DOPPELGANGER_MAX_HP, 500);
  const rival = createDuelRival({ maxHp: DOPPELGANGER_MAX_HP });
  assert.equal(rival.maxHp, 500);
  assert.equal(rival.playerHp, 500);
  assert.equal(rival.rivalHp, 500);

  // Neck execution deals 50% of maxHp (250)
  const bind = createBladeBindPhysics();
  rival.rivalLife.state = 'thrown_down';
  assert.equal(rival.completeNeckExecution(bind), true);
  assert.equal(rival.rivalHp, 250);

  // Reset restores 500/500
  rival.reset();
  assert.equal(rival.playerHp, 500);
  assert.equal(rival.rivalHp, 500);

  // Timing parry during rival strike produces perfectParry with 0 damage to player
  const pCtrl = createLeverController();
  pCtrl.triggerGuard('ochs_left', { keepHolding: true });
  pCtrl.step(0.05); // guardChangeAge = 0.05 <= 0.24s!
  // Force rival mid-strike facing player
  rival.ctrl.triggerGuard('vom_tag', { keepHolding: true });
  for (let i = 0; i < 6; i++) rival.ctrl.step(0.04);
  rival.ctrl.triggerGuard('alber', { keepHolding: true });
  for (let i = 0; i < 8; i++) rival.ctrl.step(0.04); // inside activeCut
  const pMetrics = {
    guardWorld: new Vector3(0, 1.2, 0.5), tipWorld: new Vector3(0, 1.3, 1.4),
    prevGuardWorld: new Vector3(0, 1.2, 0.5), prevTipWorld: new Vector3(0, 1.3, 1.4),
  };
  const rMetrics = {
    guardWorld: new Vector3(0, 1.3, 1.5), tipWorld: new Vector3(0, 1.2, 0.55),
    prevGuardWorld: new Vector3(0, 1.4, 1.5), prevTipWorld: new Vector3(0, 1.4, 0.55),
  };
  const ex = rival.resolveExchange({
    playerCtrl: pCtrl,
    playerState: pCtrl.state,
    playerMetrics: pMetrics,
    playerPos: new Vector3(0, 0, 0),
    rivalMetrics: rMetrics,
    bindPhysics: bind,
    playerInvuln: false,
  });
  assert.equal(ex.perfectParry, true);
  assert.equal(ex.parryKind, 'timing');
  assert.equal(rival.playerHp, 500);
  // Getting parried drains rival stamina (attackCost 10 + parriedPenalty 14 = 24 -> 76)
  assert.equal(rival.rivalStamina, RIVAL_STAMINA.max - RIVAL_STAMINA.attackCost - RIVAL_STAMINA.parriedPenalty);
});

test('Doppelganger consumes stamina on strikes, enters defensive stamina recovery when low, and recovers back to combat; wrestling succeeds on guard/bind and only counters mid-strike', () => {
  const rival = createDuelRival({ maxHp: DOPPELGANGER_MAX_HP });
  const bind = createBladeBindPhysics();
  const pPos = new Vector3(0, 0, 0);
  rival.pos.set(0, 0, 0.78);

  // 1. Wrestling against a rival holding guard (lever_hold) succeeds cleanly (fixes always-counter bug!)
  rival.ctrl.triggerGuard('ochs_right', { keepHolding: true });
  for (let i = 0; i < 8; i++) rival.ctrl.step(0.05);
  assert.equal(rival.state.mode, 'lever_hold');
  assert.equal(rival.inflictWrestleThrow(pPos, bind), true);
  assert.equal(rival.rivalLife.state, 'thrown_falling');

  // 2. Wrestling blindly into an ACTIVE mid-swing strike gets countered fairly
  rival.reset();
  rival.pos.set(0, 0, 0.78);
  rival.ctrl.triggerGuard('vom_tag', { keepHolding: true });
  for (let i = 0; i < 8; i++) rival.ctrl.step(0.05);
  rival.ctrl.triggerGuard('alber', { keepHolding: true });
  for (let i = 0; i < 5; i++) rival.ctrl.step(0.04); // mid-strike phase ~0.35
  const prevHp = rival.playerHp;
  assert.equal(rival.inflictWrestleThrow(pPos, bind), false);
  assert.ok(rival.playerHp < prevHp, 'countered mid-strike');

  // 3. Even if bind was released right at grapple start, `hadBind: true` honors the bind-to-wrestle throw!
  rival.reset();
  rival.pos.set(0, 0, 0.78);
  rival.ctrl.triggerGuard('vom_tag', { keepHolding: true });
  for (let i = 0; i < 8; i++) rival.ctrl.step(0.05);
  rival.ctrl.triggerGuard('alber', { keepHolding: true });
  for (let i = 0; i < 5; i++) rival.ctrl.step(0.04);
  assert.equal(rival.inflictWrestleThrow(pPos, bind, null, { hadBind: true }), true);
  assert.equal(rival.rivalLife.state, 'thrown_falling');

  // 4. Rival stamina drain -> recovery mode -> full recovery exit
  rival.reset();
  rival.pos.set(0, 0, 1.8);
  assert.equal(rival.rivalStamina, 100);
  assert.equal(rival.rivalRecoveringStamina, false);
  // Perform repeated strikes until stamina drops into recovery threshold (<= 18)
  for (let k = 0; k < 10; k++) {
    rival.ctrl.triggerGuard(k % 2 === 0 ? 'vom_tag' : 'alber', { keepHolding: true });
    for (let i = 0; i < 16; i++) rival.ctrl.step(0.05);
  }
  assert.ok(rival.rivalStamina <= RIVAL_STAMINA.recoverEnter, `stamina drained to ${rival.rivalStamina}`);
  assert.equal(rival.rivalRecoveringStamina, true);
  const lowStam = rival.rivalStamina;
  // Advance AI step() while holding defensive posture -> stamina regenerates & exits recovery once >= 52!
  const idlePlayer = { active: true, mode: 'lever_hold', currentGuard: 'ochs_left', phase: 1, stanceGraceRemain: 0 };
  for (let i = 0; i < 90; i++) {
    rival.step(0.05, { playerPos: pPos, playerState: idlePlayer, bindState: bind.state });
  }
  assert.ok(rival.rivalStamina > lowStam + 35, `stamina recovered from ${lowStam} to ${rival.rivalStamina}`);
  assert.equal(rival.rivalRecoveringStamina, false);
});

test('Peaceful (non-combat) backpedal speed is 1.4x combat backpedal speed', () => {
  assert.equal(BACKPEDAL.peacefulSpeedMultiplier, 1.4);
  const combatSpd = backpedalSpeed(4.4371, 1.4, 1, { peaceful: false });
  const peacefulSpd = backpedalSpeed(4.4371, 1.4, 1, { peaceful: true });
  assert.ok(Math.abs(peacefulSpd / combatSpd - 1.4) < 1e-6);
});

test('Swordsmanship forward/backward walk and sideways shuffle keep planted foot locked to ground (zero foot skating, zero crossing)', async t => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  t.after(() => { scene.dispose(); engine.dispose(); });
  scene.useRightHandedSystem = true;
  engine.getCaps().maxVertexUniformVectors = 1024;

  const base = new URL('../public/assets/', import.meta.url);
  const cfg = JSON.parse(readFileSync(new URL('warrior-v3-mobile4k.json', base)));
  const { gltf, files } = await readRuntimeGltf(new URL(cfg.model, base));
  for (const buffer of gltf.buffers) {
    if (buffer.uri) buffer.uri = 'data:application/octet-stream;base64,' + files.get(buffer.uri).data.toString('base64');
  }
  delete gltf.extensionsRequired;
  delete gltf.extensionsUsed;

  const asset = await readMapContainer(scene, gltf, '', { skipMaterials: true });
  asset.addAllToScene();
  const actor = new TransformNode('player-world-transform', scene);
  for (const node of [...asset.meshes, ...asset.transformNodes]) {
    if (!node.parent) node.parent = actor;
  }
  configurePlayerSize(actor, cfg, { warrior: true });
  for (const group of asset.animationGroups) group.stop();
  const animator = new CharacterAnimator(asset.animationGroups, cfg.animations);
  animator.transition('idle', { clipTime: 0, loop: true, blendDuration: 0 });
  animator.update(0);

  const biomech = createLongswordBiomechanics({ actor, scene, swordScale: 1.15 });
  const find = name => asset.transformNodes.find(n => n.name === name);
  const lFoot = find('mixamorig:LeftFoot');
  const rFoot = find('mixamorig:RightFoot');
  const lever = createLeverController();
  lever.triggerGuard('ochs_left', { keepHolding: true });
  for (let i = 0; i < 10; i++) lever.step(0.05);

  const runGaitCase = ({ label, mode, stride, speed, localFwd, localRight }) => {
    actor.position.set(0, 0, 0);
    actor.rotation.y = 0;
    const walk = { blend: 1, sprintBlend: 0, useClipRun: false, mode, stride, phase: 0.1, localFwd, localRight };
    const dt = 1 / 60;
    const stepDist = speed * dt;
    // Facing +Z in RHS: +fwd = +Z, +right = -X
    const dirX = -localRight;
    const dirZ = localFwd;
    // Prime bodyScale
    biomech.restore();
    animator.update(dt);
    biomech.apply({ leverState: lever.state, floorY: 0, walk });
    const bScale = biomech.bodyScale;
    const cycleDist = 4 * stride * bScale;

    let prevL = null, prevR = null;
    let maxPlantedSlip = 0;
    let minSep = Infinity;
    for (let f = 0; f < 40; f++) {
      actor.position.x += dirX * stepDist;
      actor.position.z += dirZ * stepDist;
      walk.phase = (walk.phase + stepDist / cycleDist) % 1;
      biomech.restore();
      animator.update(dt);
      biomech.apply({ leverState: lever.state, floorY: 0, walk });
      lFoot.computeWorldMatrix(true);
      rFoot.computeWorldMatrix(true);
      const curL = lFoot.getAbsolutePosition().clone();
      const curR = rFoot.getAbsolutePosition().clone();
      const uR = walk.phase;
      const uL = (uR + 0.5) % 1;
      // Measure ground-plane slip strictly inside middle of planted stance (0.05..0.45)
      if (prevR && uR > 0.06 && uR < 0.44) {
        const slip = Math.hypot(curR.x - prevR.x, curR.z - prevR.z);
        if (slip > maxPlantedSlip) maxPlantedSlip = slip;
      }
      if (prevL && uL > 0.06 && uL < 0.44) {
        const slip = Math.hypot(curL.x - prevL.x, curL.z - prevL.z);
        if (slip > maxPlantedSlip) maxPlantedSlip = slip;
      }
      const sep = mode === 'strafe'
        ? Math.hypot(curL.x - curR.x, curL.z - curR.z)
        : (curL.x - curR.x); // RHS: left is +X, right is -X
      if (sep < minSep) minSep = sep;
      prevL = curL;
      prevR = curR;
    }
    assert.ok(maxPlantedSlip < 0.02, `${label}: planted foot slip ${(maxPlantedSlip * 1000).toFixed(1)}mm must be < 20mm`);
    assert.ok(minSep > 0.10, `${label}: feet never collide or cross (min 3D sep ${(minSep * 100).toFixed(1)}cm)`);
  };

  runGaitCase({ label: 'forward walk', mode: 'walk_fb', stride: 0.34, speed: 2.85, localFwd: 1, localRight: 0 });
  runGaitCase({ label: 'backward walk', mode: 'walk_fb', stride: 0.34, speed: 2.59, localFwd: -1, localRight: 0 });
  runGaitCase({ label: 'sideways broad step right', mode: 'strafe', stride: 0.22, speed: 2.05, localFwd: 0, localRight: 1 });
  runGaitCase({ label: 'sideways broad step left', mode: 'strafe', stride: 0.22, speed: 2.05, localFwd: 0, localRight: -1 });
  biomech.dispose();
});

test('Parry blows rival sword backward with knockback & flinch, and bout completion resets BOTH player & rival HP regardless of winner', () => {
  const rival = createDuelRival({ maxHp: DOPPELGANGER_MAX_HP });
  const bind = createBladeBindPhysics();
  const pCtrl = createLeverController();
  const pPos = new Vector3(0, 0, 0);
  rival.pos.set(0, 0, 1.55);

  // Setup Timing Parry during rival overhead strike
  pCtrl.triggerGuard('ochs_left', { keepHolding: true });
  pCtrl.step(0.05);
  rival.ctrl.triggerGuard('vom_tag', { keepHolding: true });
  for (let i = 0; i < 6; i++) rival.ctrl.step(0.04);
  rival.ctrl.triggerGuard('alber', { keepHolding: true });
  for (let i = 0; i < 8; i++) rival.ctrl.step(0.04);

  const pMetrics = {
    guardWorld: new Vector3(0, 1.2, 0.5), tipWorld: new Vector3(0, 1.3, 1.4),
    prevGuardWorld: new Vector3(0, 1.2, 0.5), prevTipWorld: new Vector3(0, 1.3, 1.4),
  };
  const rMetrics = {
    guardWorld: new Vector3(0, 1.3, 1.5), tipWorld: new Vector3(0, 1.2, 0.55),
    prevGuardWorld: new Vector3(0, 1.4, 1.5), prevTipWorld: new Vector3(0, 1.4, 0.55),
  };
  const ex = rival.resolveExchange({
    playerCtrl: pCtrl, playerState: pCtrl.state, playerMetrics: pMetrics,
    playerPos: pPos, rivalMetrics: rMetrics, bindPhysics: bind, playerInvuln: false,
  });
  assert.equal(ex.perfectParry, true);
  assert.equal(rival.state.mode, 'lever_deflect');
  assert.equal(rival.state.transition?.blowBack, true, 'parried sword blows back behind rival shoulder');
  assert.ok(rival.rivalFlinch >= 0.4, 'rival torso flinch triggered on parry');

  // Stepping rival pushes rival visibly backward from knockback velocity
  const zBefore = rival.pos.z;
  for (let i = 0; i < 12; i++) {
    rival.step(0.03, { playerPos: pPos, playerState: pCtrl.state, bindState: bind.state });
  }
  assert.ok(rival.pos.z - zBefore > 0.35, `parry knockback pushed rival by ${(rival.pos.z - zBefore).toFixed(2)}m`);

  // Bout completion (player victory -> rival falls -> 2s down -> gets up) resets BOTH HPs to 500 and increments roundResetSeq!
  rival.playerHp = 180;
  rival.rivalHp = 0;
  rival.rivalLife.state = 'down';
  rival.rivalLife.elapsed = 1.95;
  const seqBefore = rival.roundResetSeq;
  for (let i = 0; i < 40; i++) {
    rival.step(0.05, { playerPos: pPos, playerState: pCtrl.state, bindState: bind.state });
  }
  assert.equal(rival.rivalLife.state, 'alive');
  assert.equal(rival.playerHp, DOPPELGANGER_MAX_HP, 'player HP reset to 500 after winning bout');
  assert.equal(rival.rivalHp, DOPPELGANGER_MAX_HP, 'rival HP reset to 500 after losing bout');
  assert.equal(rival.roundResetSeq, seqBefore + 1);

  // Bout completion (player defeat -> player getting_up completes) also resets BOTH HPs to 500!
  rival.playerHp = 0;
  rival.rivalHp = 210;
  rival.playerLife.state = 'getting_up';
  rival.playerLife.elapsed = 0.85;
  const seqBefore2 = rival.roundResetSeq;
  for (let i = 0; i < 10; i++) {
    rival.step(0.05, { playerPos: pPos, playerState: pCtrl.state, bindState: bind.state });
  }
  assert.equal(rival.playerHp, DOPPELGANGER_MAX_HP);
  assert.equal(rival.rivalHp, DOPPELGANGER_MAX_HP);
  assert.equal(rival.roundResetSeq, seqBefore2 + 1);
});

test('Unified swordsmanship HUD keeps native #attack-button, removes duplicate dodge & Korean labels, and expands 8-direction ring cleanly around #attack-button on touch', () => {
  const { document } = parseHTML(`
    <html><body>
      <div id="app" data-hud-input="touch">
        <div class="action-controls">
          <button id="attack-button" type="button"></button>
          <button id="dodge-button" type="button"></button>
        </div>
      </div>
    </body></html>
  `);
  const root = document.getElementById('app');
  const attackBtn = document.getElementById('attack-button');
  attackBtn.getBoundingClientRect = () => ({ left: 700, top: 260, width: 84, height: 84, right: 784, bottom: 344 });

  const rt = createV03LongswordRuntime({
    doc: document,
    root,
    canvas: null,
    getWorld: () => null,
    getPlayer: () => null,
    getAnimator: () => null,
    getController: () => null,
    getCamera: () => null,
    getBattle: () => ({ combatCount: 0 }),
    getScabbard: () => null,
    getMoveInput: () => ({ x: 0, y: 0 }),
    isEligible: () => true,
    getDoppelganger: () => null,
  });

  // Step once to sync HUD
  rt.stepBeforeAnim(0.016, { x: 0, y: 0 });
  const pad = document.getElementById('v03-ls-pad');
  assert.ok(pad, '8-direction ring mounted');
  assert.equal(document.getElementById('v03-ls-wrestle'), null, 'the guard and grapple button is gone (2026-12-28)');
  assert.equal(document.getElementById('v03-ls-dodge'), null, 'duplicate dodge button removed');
  assert.equal(attackBtn.hidden, false, 'native #attack-button stays visible');
  assert.equal(pad.querySelectorAll('text').length, 0, 'zero SVG text labels on 8-direction ring');
  assert.equal(pad.querySelector('.ls-lever-badge'), null, 'Korean top badge removed');
  assert.equal(pad.querySelector('.ls-attack-face'), null, 'fake mobile face button removed');
  assert.equal(/[가-힣]/.test(pad.textContent), false, 'zero Korean characters inside pad');
  assert.equal(pad.classList.contains('is-touch-ring'), true, 'touch mode uses outer-ring anchor');
  assert.equal(pad.style.left, '742.0px', 'touch ring centers exactly on native #attack-button X');
  assert.equal(pad.style.top, '302.0px', 'touch ring centers exactly on native #attack-button Y');
  rt.dispose();
});

test('Swordsmanship air-swings play the approved longsword swing cues (never silent non-existent keys)', () => {
  const { document, window } = parseHTML('<!doctype html><html><body><div id="app" data-hud-input="pc"><button id="attack-button"></button><button id="guard-button"></button></div><canvas id="c"></canvas></body></html>');
  const root = document.getElementById('app');
  const canvas = document.getElementById('c');
  const actor = { position: { x: 0, y: 0, z: 0 }, rotation: { y: 0 }, getDescendants: () => [] };
  const played = [];
  const rt = createV03LongswordRuntime({
    doc: document, root, canvas,
    getWorld: () => null, getPlayer: () => actor, getAnimator: () => null,
    getController: () => ({ state: 'idle', action: { state: 'idle' }, spendStamina: () => true }),
    getCamera: () => ({ alpha: -Math.PI / 2 }), getBattle: () => ({ combatCount: 0, encounters: [] }),
    getScabbard: () => null, getMoveInput: () => ({ x: 0, y: 0 }), isEligible: () => true,
    getDoppelganger: () => null,
    playSound: (cue) => played.push(cue),
  });
  // Trigger a fresh guard-to-guard strike (12->6 Oberhau) + thrust in thin air (no targets)
  rt.lever.triggerGuard('vom_tag');
  for (let i = 0; i < 20; i++) rt.stepBeforeAnim(0.02, { x: 0, y: 0 });
  rt.lever.triggerGuard('alber');
  rt.stepBeforeAnim(0.02, { x: 0, y: 0 });
  for (let i = 0; i < 40; i++) rt.stepBeforeAnim(0.02, { x: 0, y: 0 });
  rt.lever.triggerThrust();
  rt.stepBeforeAnim(0.02, { x: 0, y: 0 });
  assert.ok(played.length >= 2, `air swings trigger audio cues, got ${played.length}`);
  assert.ok(played.every(c => c === 'v04_sword_swing' || c === 'v04_sword_heavy'), `expected approved slash/slash_heavy cues, got: ${played.join(',')}`);
  rt.dispose();
});

test('1.5x wide stance, planted feet on adjacent shifts, upright Zwerch Hub, foe-aimed side Zwerch, and behind-head offline beheading cleave', async t => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  t.after(() => { scene.dispose(); engine.dispose(); });
  scene.useRightHandedSystem = true;
  engine.getCaps().maxVertexUniformVectors = 1024;

  const base = new URL('../public/assets/', import.meta.url);
  const cfg = JSON.parse(readFileSync(new URL('warrior-v3-mobile4k.json', base)));
  const { gltf, files } = await readRuntimeGltf(new URL(cfg.model, base));
  for (const buffer of gltf.buffers) {
    if (buffer.uri) buffer.uri = 'data:application/octet-stream;base64,' + files.get(buffer.uri).data.toString('base64');
  }
  delete gltf.extensionsRequired;
  delete gltf.extensionsUsed;

  const asset = await readMapContainer(scene, gltf, '', { skipMaterials: true });
  asset.addAllToScene();
  const actor = new TransformNode('player-world-transform', scene);
  for (const node of [...asset.meshes, ...asset.transformNodes]) {
    if (!node.parent) node.parent = actor;
  }
  configurePlayerSize(actor, cfg, { warrior: true });
  for (const group of asset.animationGroups) group.stop();
  const animator = new CharacterAnimator(asset.animationGroups, cfg.animations);
  animator.transition('idle', { clipTime: 0, loop: true, blendDuration: 0 });
  animator.update(0);

  const biomech = createLongswordBiomechanics({ actor, scene, swordScale: 1.15 });
  const find = name => asset.transformNodes.find(n => n.name === name);
  const lUpLeg = find('mixamorig:LeftUpLeg');
  const lLeg = find('mixamorig:LeftLeg');
  const lFoot = find('mixamorig:LeftFoot');
  const lToe = find('mixamorig:LeftToeBase');
  const rUpLeg = find('mixamorig:RightUpLeg');
  const rLeg = find('mixamorig:RightLeg');
  const rFoot = find('mixamorig:RightFoot');
  const rToe = find('mixamorig:RightToeBase');
  const kneeDeg = (u, l, f) => {
    u.computeWorldMatrix(true); l.computeWorldMatrix(true); f.computeWorldMatrix(true);
    const a = l.getAbsolutePosition().subtract(u.getAbsolutePosition()).normalize();
    const b = f.getAbsolutePosition().subtract(l.getAbsolutePosition()).normalize();
    return Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(a, b)))) * (180 / Math.PI);
  };
  const footPitchDeg = (f, toe) => {
    f.computeWorldMatrix(true); toe.computeWorldMatrix(true);
    const d = toe.getAbsolutePosition().subtract(f.getAbsolutePosition());
    return Math.atan2(d.y, Math.hypot(d.x, d.z)) * (180 / Math.PI);
  };

  // 1. All 9 guards: 1.5x stride (>=70cm), 0mm ground error, clean wrists, zero clipping, Zwerch geometry
  let seq = 1;
  for (const id of GUARD_IDS) {
    biomech.restore();
    biomech.apply({
      leverState: {
        active: true, weight: 1, mode: 'lever_hold',
        fromGuard: id, toGuard: id, currentGuard: id,
        phase: 1, stepProgress: 1, holdClock: 0, leverNx: 0, leverNy: 0,
        pivotSeq: seq++, activeCut: false, transition: null,
      },
      floorY: 0, deterministic: true,
    });
    lFoot.computeWorldMatrix(true); rFoot.computeWorldMatrix(true);
    const stride = Math.abs(lFoot.getAbsolutePosition().z - rFoot.getAbsolutePosition().z);
    const m = biomech.metrics;
    const bDir = m.tipWorld.subtract(m.guardWorld).normalize();
    assert.ok(stride >= 0.60, `${id} stride ${(stride * 100).toFixed(1)}cm must be >= 60cm (wide 1.5x stance)`);
    assert.ok(m.leftFootGroundErrMm < 12 && m.rightFootGroundErrMm < 12, `${id} feet planted on floor (${m.leftFootGroundErrMm.toFixed(1)}/${m.rightFootGroundErrMm.toFixed(1)})`);
    assert.ok(m.rightGripErrMm < 2 && m.leftGripErrMm < 2, `${id} exact two-handed grip`);
    assert.ok(m.rightWristDeg < 60 && m.leftWristDeg < 45, `${id} clean wrists (${m.rightWristDeg.toFixed(1)}/${m.leftWristDeg.toFixed(1)})`);
    assert.ok(m.minBodyClearanceMm >= 30, `${id} zero body clipping (${m.minBodyClearanceMm.toFixed(1)}mm)`);
    if (id === 'zwerch_hub') {
      // Longpoint (Langort) guard: arms extended far forward (+Z >= 0.42m), horizontal-forward straight point, TRUE EDGE DOWN (edgeY < -0.90) for wolf/alpha fang blades!
      assert.ok(m.guardWorld.z >= 0.42 && Math.abs(bDir.x) < 0.04 && bDir.z > 0.98 && Math.abs(bDir.y) < 0.15, `zwerch_hub Longpoint guard (gZ=${m.guardWorld.z.toFixed(2)}, dir=${bDir.x.toFixed(2)},${bDir.y.toFixed(2)},${bDir.z.toFixed(2)})`);
      assert.ok(m.bladeEdgeWorld.y < -0.90, `zwerch_hub edge must face DOWN (-Y) so fang blades face downward, got edgeY=${m.bladeEdgeWorld.y.toFixed(2)}`);
      const leadFP = footPitchDeg(lFoot, lToe);
      assert.ok(leadFP < -18 && leadFP > -29, `zwerch_hub front boot sole must sit flat on ground (footPitch=${leadFP.toFixed(1)}°)`);
    } else if (id === 'vom_tag') {
      // Deep behind-back winding Vom Tag: blade tilted deeply behind & down close to the back (bDir.z < -0.75, bDir.y < -0.45)!
      assert.ok(bDir.z < -0.75 && bDir.y < -0.45 && m.tipWorld.z < -0.45, `vom_tag deep behind-back winding (tipZ=${m.tipWorld.z.toFixed(2)}, bDir=${bDir.y.toFixed(2)},${bDir.z.toFixed(2)})`);
      // Vom Tag ONLY: rear leg deeply bent while front leg extends long & straight forward!
      const lKB = kneeDeg(lUpLeg, lLeg, lFoot), rKB = kneeDeg(rUpLeg, rLeg, rFoot);
      assert.ok(lKB < 26 && rKB > lKB + 25, `vom_tag straightens front leg (${lKB.toFixed(1)}°) while bending rear leg (${rKB.toFixed(1)}°)`);
    } else if (id === 'zwerch_right') {
      assert.ok(bDir.z > 0.90 && bDir.x > 0.15, `zwerch_right points toward opponent (${bDir.x.toFixed(2)}, ${bDir.z.toFixed(2)})`);
    } else if (id === 'zwerch_left') {
      assert.ok(bDir.z > 0.90 && bDir.x < -0.15, `zwerch_left points toward opponent (${bDir.x.toFixed(2)}, ${bDir.z.toFixed(2)})`);
    }
  }

  // 2. Adjacent guard shifts: keepFeet === true & planted feet stay in place (< 3.5cm micro-shift, no foot swap!)
  for (const [a, b] of [['zwerch_hub', 'ochs_left'], ['ochs_left', 'vom_tag'], ['ochs_right', 'zwerch_right'], ['pflug_right', 'alber'], ['alber', 'pflug_left']]) {
    const tr = classifyTransition(a, b);
    assert.equal(tr.keepFeet, true, `${a}->${b} keeps feet planted`);
    assert.equal(tr.step.fwd, 0, `${a}->${b} zero world fwd step`);
    assert.equal(tr.step.right, 0, `${a}->${b} zero world lateral step`);
    biomech.restore();
    biomech.apply({
      leverState: { active: true, weight: 1, mode: 'lever_hold', fromGuard: a, toGuard: a, currentGuard: a, phase: 1, stepProgress: 1, holdClock: 0, leverNx: 0, leverNy: 0, pivotSeq: seq, activeCut: false, transition: null },
      floorY: 0, deterministic: true,
    });
    lFoot.computeWorldMatrix(true); rFoot.computeWorldMatrix(true);
    const lf0 = lFoot.getAbsolutePosition().clone(), rf0 = rFoot.getAbsolutePosition().clone();
    seq++;
    let maxMove = 0;
    for (let i = 0; i <= 10; i++) {
      const p = i / 10;
      biomech.restore();
      biomech.apply({
        leverState: { active: true, weight: 1, mode: 'lever_move', fromGuard: a, toGuard: b, currentGuard: b, phase: p, stepProgress: p, holdClock: 0, leverNx: 0, leverNy: 0, pivotSeq: seq, activeCut: false, transition: tr },
        floorY: 0, deterministic: true,
      });
      lFoot.computeWorldMatrix(true); rFoot.computeWorldMatrix(true);
      maxMove = Math.max(maxMove, Vector3.Distance(lf0, lFoot.getAbsolutePosition()), Vector3.Distance(rf0, rFoot.getAbsolutePosition()));
    }
    assert.ok(maxMove < 0.065, `${a}->${b} must not swap feet in place (moved ${(maxMove * 100).toFixed(1)}cm)`);
  }

  // 3. Ochs -> opposite Zwerch/Pflug: behind-head rotation + 45-deg offline flank-front step + clean joints
  for (const [a, b, expRightSign] of [
    ['ochs_left', 'zwerch_right', 1],
    ['ochs_left', 'pflug_right', 1],
    ['ochs_right', 'zwerch_left', -1],
    ['ochs_right', 'pflug_left', -1],
  ]) {
    const tr = classifyTransition(a, b);
    assert.equal(tr.arcStyle, 'behind_head_behead', `${a}->${b} uses behind_head_behead`);
    assert.equal(tr.breaksBind, true, `${a}->${b} breaks bind`);
    assert.ok(tr.step.fwd >= 0.55 && Math.sign(tr.step.right) === expRightSign && Math.abs(tr.step.right) >= 0.55, `${a}->${b} steps 45-deg offline flank-front`);
    seq++;
    let minBZ = 1, maxBZ = -1, peakLat = 0, maxRW = 0, maxLW = 0, minClr = 999, maxFootErr = 0;
    for (let i = 0; i <= 24; i++) {
      const p = i / 24;
      biomech.restore();
      biomech.apply({
        leverState: { active: true, weight: 1, mode: 'lever_move', fromGuard: a, toGuard: b, currentGuard: b, phase: p, stepProgress: p, holdClock: 0, leverNx: 0, leverNy: 0, pivotSeq: seq, activeCut: p >= tr.activeWindow[0] && p <= tr.activeWindow[1], transition: tr },
        floorY: 0, deterministic: true,
      });
      const m = biomech.metrics;
      const bDir = m.tipWorld.subtract(m.guardWorld).normalize();
      minBZ = Math.min(minBZ, bDir.z);
      maxBZ = Math.max(maxBZ, bDir.z);
      lFoot.computeWorldMatrix(true); rFoot.computeWorldMatrix(true);
      peakLat = Math.max(peakLat, Math.abs(lFoot.getAbsolutePosition().x), Math.abs(rFoot.getAbsolutePosition().x));
      maxRW = Math.max(maxRW, m.rightWristDeg);
      maxLW = Math.max(maxLW, m.leftWristDeg);
      minClr = Math.min(minClr, m.minBodyClearanceMm);
      maxFootErr = Math.max(maxFootErr, m.leftFootGroundErrMm, m.rightFootGroundErrMm);
      assert.ok(m.rightGripErrMm < 2 && m.leftGripErrMm < 2, `${a}->${b} p=${p.toFixed(2)} exact two-handed grip`);
    }
    assert.ok(minBZ < -0.55, `${a}->${b} blade rotates behind head (minBZ=${minBZ.toFixed(2)})`);
    assert.ok(maxBZ > 0.94, `${a}->${b} blade drives forward through neck (maxBZ=${maxBZ.toFixed(2)})`);
    assert.ok(peakLat >= 0.28, `${a}->${b} foot steps offline laterally (peakLat=${(peakLat * 100).toFixed(1)}cm)`);
    assert.ok(maxRW < 65 && maxLW < 68, `${a}->${b} clean wrists (R=${maxRW.toFixed(1)}°, L=${maxLW.toFixed(1)}°)`);
    assert.ok(minClr >= 25, `${a}->${b} zero body/head clipping (minClr=${minClr.toFixed(1)}mm)`);
    assert.ok(maxFootErr < 16, `${a}->${b} feet planted (maxFootErr=${maxFootErr.toFixed(1)}mm)`);
  }

  // 4. Vom Tag -> Alber / Pflug_L / Pflug_R: Meyer's Circle Feint (wide 3D circular tip loop, zero clip, planted feet)
  for (const dst of ['alber', 'pflug_left', 'pflug_right']) {
    const tr = classifyTransition('vom_tag', dst);
    assert.equal(tr.arcStyle, 'circle_feint', `vom_tag->${dst} uses circle_feint`);
    seq++;
    let minX = 9, maxX = -9, minY = 9, maxY = -9, minZ = 9, maxZ = -9, maxRW = 0, maxLW = 0, minClr = 999, maxFootErr = 0;
    for (let i = 0; i <= 28; i++) {
      const p = i / 28;
      biomech.restore();
      biomech.apply({
        leverState: { active: true, weight: 1, mode: 'lever_move', fromGuard: 'vom_tag', toGuard: dst, currentGuard: dst, phase: p, stepProgress: p, holdClock: 0, leverNx: 0, leverNy: 0, pivotSeq: seq, activeCut: p >= tr.activeWindow[0] && p <= tr.activeWindow[1], transition: tr },
        floorY: 0, deterministic: true,
      });
      const m = biomech.metrics;
      minX = Math.min(minX, m.tipWorld.x); maxX = Math.max(maxX, m.tipWorld.x);
      minY = Math.min(minY, m.tipWorld.y); maxY = Math.max(maxY, m.tipWorld.y);
      minZ = Math.min(minZ, m.tipWorld.z); maxZ = Math.max(maxZ, m.tipWorld.z);
      maxRW = Math.max(maxRW, m.rightWristDeg); maxLW = Math.max(maxLW, m.leftWristDeg);
      minClr = Math.min(minClr, m.minBodyClearanceMm);
      maxFootErr = Math.max(maxFootErr, m.leftFootGroundErrMm, m.rightFootGroundErrMm);
      assert.ok(m.rightGripErrMm < 2 && m.leftGripErrMm < 2, `vom_tag->${dst} p=${p.toFixed(2)} exact grip`);
    }
    assert.ok((maxX - minX) >= 1.10 && (maxY - minY) >= 1.10, `vom_tag->${dst} sweeps wide 3D Circle Feint loop (${(maxX - minX).toFixed(2)}x${(maxY - minY).toFixed(2)}m)`);
    assert.ok(minZ < -0.45 && maxZ > 1.15, `vom_tag->${dst} unwinds from behind back to full forward cleave`);
    assert.ok(maxRW < 68 && maxLW < 68, `vom_tag->${dst} clean wrists (R=${maxRW.toFixed(1)}°, L=${maxLW.toFixed(1)}°)`);
    assert.ok(minClr >= 25, `vom_tag->${dst} zero body/head clipping (minClr=${minClr.toFixed(1)}mm)`);
    assert.ok(maxFootErr < 22, `vom_tag->${dst} feet planted (maxFootErr=${maxFootErr.toFixed(1)}mm)`);
    if (dst === 'alber') {
      // Confirm Passing Step: rear foot stepped boldly forward past old lead, AND driving rear knee locks straight (< 16 deg) at cleave peak!
      biomech.restore();
      biomech.apply({
        leverState: { active: true, weight: 1, mode: 'lever_move', fromGuard: 'vom_tag', toGuard: 'alber', currentGuard: 'alber', phase: 0.72, stepProgress: 0.72, holdClock: 0, leverNx: 0, leverNy: 0, pivotSeq: seq, activeCut: true, transition: tr },
        floorY: 0, deterministic: true,
      });
      lFoot.computeWorldMatrix(true); rFoot.computeWorldMatrix(true);
      const rearIsLeft = lFoot.getAbsolutePosition().z < rFoot.getAbsolutePosition().z;
      const rearKB = rearIsLeft ? kneeDeg(lUpLeg, lLeg, lFoot) : kneeDeg(rUpLeg, rLeg, rFoot);
      const leadZ = Math.max(lFoot.getAbsolutePosition().z, rFoot.getAbsolutePosition().z);
      assert.ok(leadZ >= 0.36, `vom_tag->alber passing step drives new front foot ahead (leadZ=${leadZ.toFixed(2)}m)`);
      assert.ok(rearKB < 16, `vom_tag->alber advancing cleave straightens rear knee (${rearKB.toFixed(1)}°)`);
    }
  }

  // 5. Sweeping lever from Ochs_L or Vom Tag through brief center Hub graze upgrades seamlessly
  const ctrl = createLeverController();
  ctrl.triggerGuard('ochs_left', { keepHolding: true });
  for (let i = 0; i < 15; i++) ctrl.step(0.03);
  assert.equal(ctrl.state.currentGuard, 'ochs_left');
  ctrl.triggerGuard('zwerch_hub', { keepHolding: true });
  ctrl.step(0.05);
  ctrl.triggerGuard('zwerch_right', { keepHolding: true });
  assert.equal(ctrl.state.transition?.arcStyle, 'behind_head_behead', 'hub graze upgrades seamlessly into behind_head_behead');
  assert.equal(ctrl.state.fromGuard, 'ochs_left');
  assert.equal(ctrl.state.toGuard, 'zwerch_right');

  const ctrl2 = createLeverController();
  ctrl2.triggerGuard('vom_tag', { keepHolding: true });
  for (let i = 0; i < 15; i++) ctrl2.step(0.03);
  ctrl2.triggerGuard('zwerch_hub', { keepHolding: true });
  ctrl2.step(0.05);
  ctrl2.triggerGuard('pflug_left', { keepHolding: true });
  assert.equal(ctrl2.state.transition?.arcStyle, 'circle_feint', 'vom_tag->hub graze->pflug_left upgrades seamlessly into circle_feint');
  assert.equal(ctrl2.state.fromGuard, 'vom_tag');
  assert.equal(ctrl2.state.toGuard, 'pflug_left');

  biomech.dispose();
});

test('0.3 shield guard supports 360-degree swordsmanship-style movement (forward, backpedal, strafe, sprint) with zero-slip Leg IK and intact raised shield upper body', async t => {
  // 1. Controller movement speeds, stamina rules, and 0.2 default preservation
  let now = 0;
  const ctrl03 = new WarriorV2Controller({
    durations: DUR,
    speeds: { run: 4.4371 },
    holdNow: () => now,
    shieldGuardRegenScale: V2_SHIELD_GUARD_REGEN_SCALE,
    shieldGuardMoveEnabled: true,
  });
  ctrl03.stamina = 60;
  ctrl03.setShieldHeld(true);
  now += 250;
  const fwdRes = ctrl03.update(0.25, { x: 0, y: 1, guardLocalFwd: 1, guardLocalRight: 0, backpedalPeaceful: false });
  assert.equal(fwdRes.guarding, true);
  assert.equal(fwdRes.guardMove, true);
  assert.equal(fwdRes.moving, true);
  assert.ok(Math.abs(fwdRes.speed - 2.85) < 1e-4, `forward guard walk speed ${fwdRes.speed}`);
  assert.ok(ctrl03.stamina > 60, 'non-sprint shield guard walking still recovers stamina slowly');

  now += 100;
  const backCombat = ctrl03.update(0.1, { x: 0, y: -1, guardLocalFwd: -1, guardLocalRight: 0, backpedalPeaceful: false });
  assert.equal(backCombat.guardBackpedal, true);
  assert.ok(Math.abs(backCombat.speed - 1.85) < 1e-4, `combat guard backpedal speed ${backCombat.speed}`);

  now += 100;
  const backPeace = ctrl03.update(0.1, { x: 0, y: -1, guardLocalFwd: -1, guardLocalRight: 0, backpedalPeaceful: true });
  assert.equal(backPeace.guardBackpedal, true);
  assert.ok(Math.abs(backPeace.speed - 1.85 * 1.4) < 1e-4, `peaceful guard backpedal speed ${backPeace.speed}`);

  now += 100;
  const strafeRes = ctrl03.update(0.1, { x: 1, y: 0, guardLocalFwd: 0, guardLocalRight: 1 });
  assert.equal(strafeRes.guardStrafe, true);
  assert.ok(Math.abs(strafeRes.speed - 2.05) < 1e-4, `guard strafe speed ${strafeRes.speed}`);

  ctrl03.setSprintHeld(true);
  const stamBeforeSprint = ctrl03.stamina;
  now += 200;
  const sprintRes = ctrl03.update(0.2, { x: 0, y: 1, guardLocalFwd: 1, guardLocalRight: 0 });
  assert.equal(sprintRes.guardSprint, true);
  assert.ok(Math.abs(sprintRes.speed - 4.4371 * 1.52) < 1e-3, `guard sprint speed ${sprintRes.speed}`);
  ctrl03.commitSprintMovement(sprintRes.speed * 0.2, sprintRes.speed * 0.2);
  assert.ok(ctrl03.stamina < stamBeforeSprint, 'shield guard sprint consumes sprint stamina');

  // 0.2 default remains stationary while guarding
  const ctrl02 = new WarriorV2Controller({ durations: DUR });
  ctrl02.setShieldHeld(true);
  const res02 = ctrl02.update(0.3, { x: 0, y: 1 });
  assert.equal(res02.guarding, true);
  assert.equal(res02.moving, false);
  assert.equal(res02.speed, 0);

  // 2. Real warrior rig: zero-slip ground-locked lower-body IK across guard_walk / guard_strafe / guard_sprint
  //    while leaving upper-body arm/shield bones 100% untouched!
  const engine = new NullEngine();
  const scene = new Scene(engine);
  t.after(() => { scene.dispose(); engine.dispose(); });
  scene.useRightHandedSystem = true;
  engine.getCaps().maxVertexUniformVectors = 1024;

  const base = new URL('../public/assets/', import.meta.url);
  const cfg = JSON.parse(readFileSync(new URL('warrior-v3-mobile4k.json', base)));
  const { gltf, files } = await readRuntimeGltf(new URL(cfg.model, base));
  for (const buffer of gltf.buffers) {
    if (buffer.uri) buffer.uri = 'data:application/octet-stream;base64,' + files.get(buffer.uri).data.toString('base64');
  }
  delete gltf.extensionsRequired;
  delete gltf.extensionsUsed;

  const asset = await readMapContainer(scene, gltf, '', { skipMaterials: true });
  asset.addAllToScene();
  const actor = new TransformNode('player-world-transform', scene);
  for (const node of [...asset.meshes, ...asset.transformNodes]) {
    if (!node.parent) node.parent = actor;
  }
  configurePlayerSize(actor, cfg, { warrior: true });
  for (const group of asset.animationGroups) group.stop();
  const animator = new CharacterAnimator(asset.animationGroups, cfg.animations);
  animator.transition('shieldPush', { clipTime: 0.5, loop: false, blendDuration: 0 });
  animator.update(0);

  const pose = createBackpedalPose({ actor, nodes: asset.transformNodes });
  const find = name => asset.transformNodes.find(n => n.name === name);
  const lFoot = find('mixamorig:LeftFoot');
  const rFoot = find('mixamorig:RightFoot');
  const lArm = find('mixamorig:LeftArm');
  const rArm = find('mixamorig:RightArm');
  const lArmRef = lArm.rotationQuaternion.clone();
  const rArmRef = rArm.rotationQuaternion.clone();

  for (const c of [
    { label: 'guard forward walk', mode: 'guard_walk', speed: 2.85, localFwd: 1, localRight: 0 },
    { label: 'guard backpedal', mode: 'guard_walk', speed: 1.85, localFwd: -1, localRight: 0 },
    { label: 'guard strafe right', mode: 'guard_strafe', speed: 2.05, localFwd: 0, localRight: 1 },
    { label: 'guard strafe left', mode: 'guard_strafe', speed: 2.05, localFwd: 0, localRight: -1 },
    { label: 'guard sprint', mode: 'guard_sprint', speed: 6.7, localFwd: 1, localRight: 0 },
  ]) {
    pose.reset();
    actor.position.set(0, 0, 0);
    actor.rotation.y = 0;
    const dt = 1 / 60;
    const stepDist = c.speed * dt;
    const dirX = -c.localRight, dirZ = c.localFwd;
    const bScale = playerDimensions(actor).ratio;
    // Settle blend to 1
    for (let w = 0; w < 25; w++) {
      pose.restore();
      animator.update(0);
      pose.apply({ dt, active: true, movedDist: 0, floorY: 0, bodyScale: bScale, mode: c.mode, localFwd: c.localFwd, localRight: c.localRight });
    }
    let prevL = null, prevR = null, maxSlip = 0, minSep = Infinity;
    for (let f = 0; f < 36; f++) {
      actor.position.x += dirX * stepDist;
      actor.position.z += dirZ * stepDist;
      pose.restore();
      animator.update(0);
      pose.apply({ dt, active: true, movedDist: stepDist, floorY: 0, bodyScale: bScale, mode: c.mode, localFwd: c.localFwd, localRight: c.localRight });
      // Upper-body shield/sword arm local rotations stay bit-exact!
      assert.ok(lArm.rotationQuaternion.equalsWithEpsilon(lArmRef, 1e-6), `${c.label}: LeftArm shield pose untouched`);
      assert.ok(rArm.rotationQuaternion.equalsWithEpsilon(rArmRef, 1e-6), `${c.label}: RightArm sword pose untouched`);
      lFoot.computeWorldMatrix(true); rFoot.computeWorldMatrix(true);
      const curL = lFoot.getAbsolutePosition().clone();
      const curR = rFoot.getAbsolutePosition().clone();
      const sep = Math.hypot(curL.x - curR.x, curL.z - curR.z);
      if (sep < minSep) minSep = sep;
      const uR = pose.inspect().guardPhase;
      const uL = (uR + 0.5) % 1;
      if (prevR && uR > 0.08 && uR < 0.42) {
        const slip = Math.hypot(curR.x - prevR.x, curR.z - prevR.z);
        if (slip > maxSlip) maxSlip = slip;
      }
      if (prevL && uL > 0.08 && uL < 0.42) {
        const slip = Math.hypot(curL.x - prevL.x, curL.z - prevL.z);
        if (slip > maxSlip) maxSlip = slip;
      }
      prevL = curL; prevR = curR;
    }
    assert.ok(maxSlip < 0.015, `${c.label}: planted support foot slip ${(maxSlip * 1000).toFixed(1)}mm must be < 15mm`);
    assert.ok(minSep > 0.10, `${c.label}: feet never collide/cross (min sep ${(minSep * 100).toFixed(1)}cm)`);
  }
  pose.dispose();
});

test('PlaygroundInput survives Pointer Lock without InvalidStateError and swordsmanship re-engages enemy auto-facing in combat', () => {
  const { document, window } = parseHTML('<!doctype html><html><body><div id="app" data-hud-input="pc"><div id="joystick" hidden><div id="joystick-knob"></div></div><div id="joystick-hint"></div><button id="attack-button"></button><button id="guard-button"></button></div><canvas id="c"></canvas></body></html>');
  const prevDoc = globalThis.document, prevWin = globalThis.window;
  globalThis.document = document; globalThis.window = window;
  try {
    const canvas = document.getElementById('c');
    canvas.focus = () => {};
    canvas.hasPointerCapture = () => false;
    canvas.releasePointerCapture = () => {};
    let captureCalls = 0;
    canvas.setPointerCapture = () => { captureCalls++; throw new DOMException('InvalidStateError', 'InvalidStateError'); };
    // Simulate active Pointer Lock on canvas
    Object.defineProperty(document, 'pointerLockElement', { configurable: true, value: canvas });

    let attackHeld = false;
    const cam = { alpha: -Math.PI / 2, beta: 1.2, radius: 4.8 };
    const input = new PlaygroundInput(canvas, cam, {
      setAttackHeld: held => { attackHeld = held; },
      canMove: () => true,
    });
    assert.doesNotThrow(() => {
      input.pointerDown({ pointerType: 'mouse', pointerId: 1, button: 0, buttons: 1, clientX: 200, clientY: 200, preventDefault() {} });
    }, 'pointerDown during pointer lock must not throw InvalidStateError');
    assert.equal(captureCalls, 0, 'skips setPointerCapture while pointerLockElement is active');
    assert.equal(attackHeld, true, 'mouse button update still runs after skipping capture');

    // Even without pointerLockElement, a throwing setPointerCapture is safely caught
    Object.defineProperty(document, 'pointerLockElement', { configurable: true, value: null });
    assert.doesNotThrow(() => {
      input.pointerDown({ pointerType: 'mouse', pointerId: 2, button: 0, buttons: 1, clientX: 200, clientY: 200, preventDefault() {} });
    }, 'setPointerCapture throwing InvalidStateError is caught cleanly');
    input.dispose();

    // Swordsmanship auto-facing turns actor toward active enemy/doppelganger during combat
    const actor = { position: new Vector3(0, 0, 0), rotation: { y: 0 }, getDescendants: () => [] };
    const dop = { active: true, position: new Vector3(2.0, 0, 0.0) }; // Target at +X (wantYaw = +PI/2)
    const rt = createV03LongswordRuntime({
      doc: document, root: document.getElementById('app'), canvas,
      getWorld: () => null, getPlayer: () => actor, getAnimator: () => null,
      getController: () => ({ state: 'idle', action: { state: 'idle' }, spendStamina: () => true }),
      getCamera: () => ({ alpha: -Math.PI / 2 }),
      getBattle: () => ({ combatCount: 1, encounters: [] }),
      getScabbard: () => null, getMoveInput: () => ({ x: 0, y: 0 }),
      isEligible: () => true, getDoppelganger: () => dop,
    });
    rt.lever.triggerGuard('zwerch_hub', { keepHolding: true });
    for (let i = 0; i < 30; i++) rt.stepBeforeAnim(0.03, { x: 0, y: 0 });
    assert.ok(Math.abs(actor.rotation.y - Math.PI / 2) < 0.08, `actor auto-faces active opponent (+PI/2), got ${actor.rotation.y.toFixed(3)}`);
    rt.dispose();
  } finally {
    globalThis.document = prevDoc; globalThis.window = prevWin;
  }
});

test('Vom Tag 5-way 4x bowstring-dash + mid-dash circle cleave, stop-at-enemy brake, and 360-degree Zwerch spin_cleave biomechanics & radial hit', async t => {
  // 1. Vom Tag -> 5 non-Ochs targets: 4x dash distances, heavy tier 3, stopAtEnemy, bowstring coil (0 advance for p < 0.18)
  const expectedDash = { alber: 4.08, pflug_left: 3.60, pflug_right: 3.60, zwerch_left: 2.80, zwerch_right: 2.80 };
  for (const [dst, wantFwd] of Object.entries(expectedDash)) {
    const tr = classifyTransition('vom_tag', dst);
    assert.equal(tr.arcStyle, 'circle_feint', `vom_tag->${dst} uses circle_feint`);
    assert.equal(tr.powerTier, 3);
    assert.equal(tr.heavy, true);
    assert.equal(tr.stopAtEnemy, true);
    assert.ok(Math.abs(tr.step.fwd - wantFwd) < 1e-6, `vom_tag->${dst} 4x dash=${tr.step.fwd}`);

    const ctrl = createLeverController();
    ctrl.triggerGuard('vom_tag', { keepHolding: true });
    for (let i = 0; i < 16; i++) ctrl.step(0.02);
    ctrl.triggerGuard(dst, { keepHolding: true });
    let coilMoved = 0, totalMoved = 0, activeCutDuringDash = false;
    for (let i = 0; i < 60; i++) {
      const st = ctrl.step(0.015);
      if (st.mode === 'lever_move') {
        if (st.phase < 0.17) coilMoved += st.stepDeltaFwd;
        totalMoved += st.stepDeltaFwd;
        if (st.activeCut && st.stepDeltaFwd > 0.005) activeCutDuringDash = true;
      }
    }
    assert.ok(coilMoved < 0.01, `vom_tag->${dst} holds bowstring coil before launch (coilMoved=${coilMoved.toFixed(3)})`);
    assert.ok(Math.abs(totalMoved - wantFwd) < 0.06, `vom_tag->${dst} integrated dash ${totalMoved.toFixed(2)}m ~= ${wantFwd}m`);
    assert.equal(activeCutDuringDash, true, `vom_tag->${dst} unleashes binding-circle strike DURING the dash`);
  }

  // 2. Zwerch L <-> R: 360° spin_cleave with 1.40m advance, 2.8m radial sweep, heavy tier 3
  for (const [src, dst, dir] of [['zwerch_left', 'zwerch_right', 1], ['zwerch_right', 'zwerch_left', -1]]) {
    const tr = classifyTransition(src, dst);
    assert.equal(tr.arcStyle, 'spin_cleave');
    assert.equal(tr.spinDir, dir);
    assert.equal(tr.radialRadius, 2.8);
    assert.equal(tr.powerTier, 3);
    assert.equal(tr.heavy, true);
    assert.ok(Math.abs(tr.step.fwd - 1.40) < 1e-6);
  }

  // 3. Real warrior-v3 rig verification of spin_cleave & Vom Tag -> Zwerch 4x circle_feint (zero clip, clean grip/wrist/feet, full 360° sweep!)
  const engine = new NullEngine();
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  t.after(() => { scene.dispose(); engine.dispose(); });
  engine.getCaps().maxVertexUniformVectors = 1024;
  const base = new URL('../public/assets/', import.meta.url);
  const config = JSON.parse(readFileSync(new URL('warrior-v3-mobile4k.json', base)));
  const { gltf, files } = await readRuntimeGltf(new URL(config.model, base));
  for (const buffer of gltf.buffers) {
    if (buffer.uri) buffer.uri = 'data:application/octet-stream;base64,' + files.get(buffer.uri).data.toString('base64');
  }
  delete gltf.extensionsRequired;
  delete gltf.extensionsUsed;
  const container = await readMapContainer(scene, gltf, '', { skipMaterials: true });
  container.addAllToScene();
  for (const g of container.animationGroups) g.stop();
  const actor = new TransformNode('warrior-v3-spin', scene);
  for (const n of new Set([...container.meshes, ...container.transformNodes])) { if (!n.parent) n.parent = actor; }
  configurePlayerSize(actor, config, { warrior: true });
  const animator = new CharacterAnimator(container.animationGroups, config.animations);
  animator.transition('idle', { clipTime: 0, loop: true });
  animator.update(0);
  const allNodes = actor.getDescendants(false);
  const biomech = createLongswordBiomechanics({ scene, actor, nodes: allNodes, manageShield: false });

  let seq = 500;
  for (const [src, dst] of [['zwerch_left', 'zwerch_right'], ['zwerch_right', 'zwerch_left'], ['vom_tag', 'zwerch_left'], ['vom_tag', 'zwerch_right']]) {
    const tr = classifyTransition(src, dst);
    seq++;
    let minX = 9, maxX = -9, minZ = 9, maxZ = -9, maxRW = 0, maxLW = 0, minClr = 999, maxFootErr = 0;
    for (let i = 0; i <= 24; i++) {
      const p = i / 24;
      biomech.restore();
      biomech.apply({
        leverState: { active: true, weight: 1, mode: 'lever_move', fromGuard: src, toGuard: dst, currentGuard: dst, phase: p, stepProgress: p, holdClock: 0, leverNx: 0, leverNy: 0, pivotSeq: seq, activeCut: p >= tr.activeWindow[0] && p <= tr.activeWindow[1], transition: tr },
        floorY: 0, deterministic: true,
      });
      const m = biomech.metrics;
      minX = Math.min(minX, m.tipWorld.x); maxX = Math.max(maxX, m.tipWorld.x);
      minZ = Math.min(minZ, m.tipWorld.z); maxZ = Math.max(maxZ, m.tipWorld.z);
      maxRW = Math.max(maxRW, m.rightWristDeg); maxLW = Math.max(maxLW, m.leftWristDeg);
      minClr = Math.min(minClr, m.minBodyClearanceMm);
      maxFootErr = Math.max(maxFootErr, m.leftFootGroundErrMm, m.rightFootGroundErrMm);
      assert.ok(m.rightGripErrMm < 2 && m.leftGripErrMm < 2, `${src}->${dst} p=${p.toFixed(2)} exact grip (R=${m.rightGripErrMm.toFixed(1)}, L=${m.leftGripErrMm.toFixed(1)})`);
    }
    assert.ok(maxRW < 68 && maxLW < 68, `${src}->${dst} clean wrists (R=${maxRW.toFixed(1)}°, L=${maxLW.toFixed(1)}°)`);
    assert.ok(minClr >= 25, `${src}->${dst} zero body clip (minClr=${minClr.toFixed(1)}mm)`);
    assert.ok(maxFootErr < 22, `${src}->${dst} feet planted (maxFootErr=${maxFootErr.toFixed(1)}mm)`);
    if (tr.arcStyle === 'spin_cleave') {
      assert.ok((maxX - minX) >= 2.2 && (maxZ - minZ) >= 2.2, `${src}->${dst} sweeps full 360° circle around body (${(maxX - minX).toFixed(2)}x${(maxZ - minZ).toFixed(2)}m)`);
    }
  }
  biomech.dispose();

  // 4. Runtime stopAtEnemy brake + spin_cleave 2.8m radialAttack + heavy=true strike window
  const { document, window } = parseHTML('<!doctype html><html><body><div id="app" data-hud-input="pc"><button id="attack-button"></button></div><canvas id="c"></canvas></body></html>');
  const prevDoc = globalThis.document, prevWin = globalThis.window;
  globalThis.document = document; globalThis.window = window;
  try {
    const pActor = actor;
    pActor.position.set(0, 0, 0); pActor.rotation.y = 0;
    const foe = { active: true, corpseGone: false, radius: 0.48, brain: { hp: 500 }, actor: { position: new Vector3(0, 0, 2.2) } };
    const rt = createV03LongswordRuntime({
      doc: document, root: document.getElementById('app'), canvas: document.getElementById('c'),
      getWorld: () => ({ scene }), getPlayer: () => pActor, getAnimator: () => animator,
      getController: () => ({ state: 'idle', action: { state: 'idle' }, spendStamina: () => true }),
      getCamera: () => ({ alpha: -Math.PI / 2 }),
      getBattle: () => ({ combatCount: 1, encounters: [foe], nearestTarget: () => foe }),
      getScabbard: () => null, getMoveInput: () => ({ x: 0, y: 0 }),
      isEligible: () => true, getDoppelganger: () => null,
    });
    // Dash from z=0 toward enemy at z=2.2 with vom_tag->alber (4.08m dash) -> must brake right in front of foe (~z=0.80), NEVER pass through z=2.2!
    rt.lever.triggerGuard('vom_tag', { keepHolding: true });
    for (let i = 0; i < 16; i++) rt.stepBeforeAnim(0.02, { x: 0, y: 0 });
    rt.lever.triggerGuard('alber', { keepHolding: true });
    let heavySampleSeen = false, vomTagCanKnockdown = false;
    for (let i = 0; i < 45; i++) {
      rt.stepBeforeAnim(0.016, { x: 0, y: 0 });
      const s = rt.applyAfterAnim(0, { ratio: 1, bladeRadius: 0.12 });
      if (s?.window?.heavy) {
        heavySampleSeen = true;
        if (s.window.noKnockdown === false) vomTagCanKnockdown = true;
      }
    }
    assert.ok(pActor.position.z > 0.55 && pActor.position.z < 1.15, `stopAtEnemy brakes cleanly in front of foe at z=2.2 (stopped at z=${pActor.position.z.toFixed(2)})`);
    assert.equal(heavySampleSeen, true, 'vom_tag->alber strike sample carries heavy=true for boss knockback');
    assert.equal(vomTagCanKnockdown, true, 'vom_tag->alber strike allows knockdown (noKnockdown=false)');

    // Now fire spin_cleave and verify 2.8m 360° radialAttack hits foes behind AND beside the player, WITHOUT knockdown!
    rt.lever.clearStrikeCooldown();
    rt.lever.triggerGuard('zwerch_left', { keepHolding: true });
    for (let i = 0; i < 16; i++) rt.stepBeforeAnim(0.02, { x: 0, y: 0 });
    rt.lever.triggerGuard('zwerch_right', { keepHolding: true });
    let radialSample = null;
    for (let i = 0; i < 20; i++) {
      rt.stepBeforeAnim(0.016, { x: 0, y: 0 });
      const s = rt.applyAfterAnim(0, { ratio: 1, bladeRadius: 0.12 });
      if (s?.radialAttack) { radialSample = s; break; }
    }
    assert.ok(radialSample && radialSample.radialAttack, 'spin_cleave publishes radialAttack for 360° AoE');
    assert.equal(radialSample.window.heavy, true, 'spin_cleave strike carries heavy=true');
    assert.equal(radialSample.window.noKnockdown, true, 'non-Vom-Tag skill (spin_cleave) sets noKnockdown=true so foes NEVER fall down');
    const px = pActor.position.x, pz = pActor.position.z;
    assert.equal(radialSample.radialAttack.contains({ x: px, y: 0, z: pz - 2.4 }, null, 0), true, '360° spin hits enemy 2.4m directly BEHIND player');
    assert.equal(radialSample.radialAttack.contains({ x: px + 2.5, y: 0, z: pz }, null, 0), true, '360° spin hits enemy 2.5m to the SIDE');
    assert.equal(radialSample.radialAttack.contains({ x: px, y: 0, z: pz + 3.6 }, null, 0), false, '360° spin respects 2.8m outer radius');
    rt.dispose();
  } finally {
    globalThis.document = prevDoc; globalThis.window = prevWin;
  }
});

test('0.3 Heavy Knockback shoves ALL bosses 2.2-3.2m (keeping red signature patterns active), goblins knock down & reverse-recover, and 0.3 monsters get 3x HP', () => {
  // 1. All bosses get 2.2-3.2m forced heavy pushback even for heavy masses & Elena / unflinching!
  for (const kind of ['bear', 'wolf', 'hobgoblin-boss', 'ghoul-warrior', 'elena']) {
    const world = { mapId: 'plains', gameplayV03: true, ground: {}, heavyImpacts, navigation: new VillageNavigation([]) };
    const foe = {
      kind, radius: 0.7, active: true, actor: { position: new Vector3(0, 0, 0), rotation: new Vector3() },
      world, brain: { mode: 'attack', hp: 1000, unflinching: kind === 'wolf' }, knockVelocity: new Vector3(),
    };
    const launched = heavyImpacts.begin(foe, { x: 0, z: 1 }, 77, false, null, { forceHeavyPush: true, noLift: true });
    assert.equal(launched, true, `${kind} launches under v03 forceHeavyPush`);
    assert.equal(foe.impactFlight.arc, 0, `${kind} stays grounded (noLift) during boss push`);
    for (let i = 0; i < 30; i++) heavyImpacts.update(foe, 1 / 60);
    assert.ok(foe.actor.position.z >= 2.2 && foe.actor.position.z <= 3.25, `${kind} shoved ${foe.actor.position.z.toFixed(2)}m (expected 2.2-3.2m)`);
  }

  // 2. Boss red signature patterns stay active (`keepPattern: true`) when hit by heavy strikes
  const bearBrain = new BossBrain({ Axe_Spin_Attack: 2.0, Block6: 1.0, Knock_Down_1: 1.5, Stand_Up3: 2.0 });
  bearBrain.start('Axe_Spin_Attack', 'attack');
  assert.equal(isBossSuperArmorHeavy({ kind: 'bear', brain: bearBrain }), true);
  bearBrain.hit({ damage: 36, heavy: true, keepPattern: true });
  assert.equal(bearBrain.mode, 'attack', 'Bear red heavy attack pattern is NOT cancelled on keepPattern heavy hit');
  assert.equal(bearBrain.state, 'Axe_Spin_Attack');
  assert.equal(bearBrain.hp, 900 - 36);

  const wolfBrain = new WolfV02Brain({ Wolf_Run: 1.0, Wolf_Watch: 1.0, Wolf_Staggered_Collapse_V02: 1.2 });
  wolfBrain.startAction('lunge', { distance: 4.5 });
  assert.equal(isBossSuperArmorHeavy({ kind: 'wolf', brain: wolfBrain }), true);
  wolfBrain.hit({ damage: 36, heavy: true, keepPattern: true });
  assert.equal(wolfBrain.mode, 'attack', 'Alpha Wolf red lunge pattern is NOT cancelled on keepPattern heavy hit');

  const elenaBrain = new ElenaBrain({ cast: 2.0, walk: 1.0, idle: 1.0, dead: 2.0 }, { mourning: true, chapterMagic: true });
  elenaBrain.cast();
  assert.equal(isBossSuperArmorHeavy({ kind: 'elena', brain: elenaBrain }), true);
  elenaBrain.hit({ damage: 36, heavy: true, keepPattern: true });
  assert.equal(elenaBrain.mode, 'attack', 'Mourning Witch red cast pattern is NOT cancelled on keepPattern heavy hit');

  // 3. 0.3 Goblin family knockdown -> hold -> reverse get-up state machine!
  const clips = { idle: 1, walk: 1, attack: 1.5, hit: 0.6, death: 1.2 };
  for (const kind of ['goblin-warrior', 'goblin-archer', 'goblin-shaman']) {
    const gb = new ChapterEnemyBrain(CHAPTER_COMBAT[kind], clips, kind);
    gb.hit({ damage: 30, heavy: true });
    assert.equal(gb.mode, 'down', `${kind} immediately knocks down on heavy hit`);
    assert.equal(gb.state, 'death');
    // Advance through fall + 0.55s down hold -> transitions to reverse recover
    let sawRecover = false;
    for (let i = 0; i < 120; i++) {
      gb.update(0.03, 2, true);
      if (gb.mode === 'recover') { sawRecover = true; break; }
    }
    assert.equal(sawRecover, true, `${kind} transitions from down -> reverse recover`);
    const recStartT = gb.time;
    gb.update(0.05, 2, true);
    assert.ok(gb.time < recStartT, `${kind} plays Death clip in REVERSE during recover (${recStartT.toFixed(2)} -> ${gb.time.toFixed(2)})`);
    for (let i = 0; i < 60 && gb.mode === 'recover'; i++) gb.update(0.03, 2, true);
    assert.equal(gb.mode, 'idle', `${kind} stands back up cleanly to idle`);
  }

  // Hobgoblin boss: requires 3 accumulated Vom Tag heavy hits (noKnockdown: false) to knock down; non-Vom-Tag hits NEVER knock down!
  const hob = new ChapterEnemyBrain(CHAPTER_COMBAT['hobgoblin-boss'], clips, 'hobgoblin-boss');
  for (let i = 0; i < 4; i++) {
    hob.stagger = 0; hob.change('idle', 'idle');
    hob.hit({ damage: 36, heavy: true, noKnockdown: true });
    assert.equal(hob.mode, 'hit', 'non-Vom-Tag heavy hits NEVER knock down hobgoblin or accumulate down poise');
    assert.equal(hob.heavyPoiseHits, 0);
  }
  const gwNoDown = new ChapterEnemyBrain(CHAPTER_COMBAT['goblin-warrior'], clips, 'goblin-warrior');
  gwNoDown.hit({ damage: 36, heavy: true, noKnockdown: true });
  assert.equal(gwNoDown.mode, 'hit', 'non-Vom-Tag heavy hit NEVER knocks down regular goblin');

  const bearNoDown = new BossBrain({ Block6: 1.0, Knock_Down_1: 1.5, Stand_Up3: 2.0 });
  bearNoDown.hit({ damage: 36, heavy: true, noKnockdown: true });
  assert.notEqual(bearNoDown.mode, 'down', 'non-Vom-Tag heavy hit NEVER knocks down bear');

  const wolfNoDown = new WolfV02Brain({ Wolf_Run: 1.0, Wolf_Watch: 1.0, Wolf_Staggered_Collapse_V02: 1.2, Hit_Cower_R5: 0.8 });
  wolfNoDown.hit({ damage: 36, heavy: true, noKnockdown: true });
  assert.notEqual(wolfNoDown.mode, 'down', 'non-Vom-Tag heavy hit NEVER knocks down wolf');

  const elena1NoDown = new ElenaBrain({ Elena_Idle: 1.0, Walking: 1.0, Knock_Down: 1.5, Stand_Up9: 1.5 }, { mourning: false, chapterMagic: true });
  elena1NoDown.hit({ damage: 36, heavy: true, noKnockdown: true });
  assert.notEqual(elena1NoDown.mode, 'down', 'non-Vom-Tag heavy hit NEVER knocks down Elena phase 1');

  hob.stagger = 0; hob.change('idle', 'idle');
  hob.hit({ damage: 36, heavy: true });
  assert.equal(hob.mode, 'hit', 'Hobgoblin resists knockdown on 1st heavy hit');
  assert.equal(hob.heavyPoiseHits, 1);
  hob.stagger = 0; hob.change('idle', 'idle');
  hob.hit({ damage: 36, heavy: true });
  assert.equal(hob.mode, 'hit', 'Hobgoblin resists knockdown on 2nd heavy hit');
  assert.equal(hob.heavyPoiseHits, 2);
  hob.stagger = 0; hob.change('idle', 'idle');
  hob.hit({ damage: 36, heavy: true });
  assert.equal(hob.mode, 'down', `Hobgoblin knocks down on ${HOBGOBLIN_DOWN_POISE_HITS}th heavy hit!`);
  assert.equal(hob.heavyPoiseHits, 0);

  // 4. 0.3 HP multiplier constant = 2 (2026-12-22, was 3)
  assert.equal(V03_MONSTER_HP_MULTIPLIER, 2);
});

test('Master difficulty uses full swordsmanship mastery (mid-range Vom Tag dash, thrust interrupt, fast bind reversal) while obeying stamina rules', () => {
  assert.deepEqual([...RIVAL_DIFFICULTY_ORDER], ['novice', 'beginner', 'intermediate', 'advanced', 'master']);
  assert.ok(RIVAL_DIFFICULTIES.master.usesLongsword);
  assert.ok(RIVAL_DIFFICULTIES.master.defendRate > RIVAL_DIFFICULTIES.advanced.defendRate);
  assert.ok(RIVAL_DIFFICULTIES.master.bindCounterSec < RIVAL_DIFFICULTIES.advanced.bindCounterSec);

  const rival = createDuelRival({ maxHp: DOPPELGANGER_MAX_HP });
  const bind = createBladeBindPhysics();
  rival.setDifficulty('master');
  assert.equal(rival.difficulty, 'master');

  // 1. Mid-range (2.8m) Vom Tag 4x binding-circle dash initiation
  rival.reset(2.8);
  const pPos = new Vector3(0, 0, 0);
  const idlePlayer = { active: true, mode: 'lever_hold', currentGuard: 'ochs_left', phase: 1, stanceGraceRemain: 0 };
  let sawVomTagChamber = false;
  let sawVomTagDashStrike = false;
  for (let i = 0; i < 60; i++) {
    rival.pos.set(0, 0, 2.8); // hold mid-range spacing while testing decision pick
    const rs = rival.step(0.05, { playerPos: pPos, playerState: idlePlayer, bindState: bind.state });
    if (rs.currentGuard === 'vom_tag') sawVomTagChamber = true;
    if (rs.mode === 'lever_move' && rs.fromGuard === 'vom_tag' && rs.transition?.isStrike) {
      sawVomTagDashStrike = true;
      break;
    }
  }
  assert.equal(sawVomTagChamber, true, 'Master chambers Vom Tag from mid-range (2.8m)');
  assert.equal(sawVomTagDashStrike, true, 'Master executes Vom Tag 4x dash strike from mid-range');

  // 2. Instant fast thrust counter-interrupt when player winds up a slow breaker (Vom Tag -> Alber)
  rival.reset(2.1);
  for (let i = 0; i < 10; i++) rival.ctrl.step(0.05);
  const playerBreaker = {
    active: true, mode: 'lever_move', fromGuard: 'vom_tag', toGuard: 'alber',
    currentGuard: 'alber', phase: 0.08, strikeId: 77, stanceGraceRemain: 0,
    transition: { isStrike: true, interruptible: true, arcStyle: 'vom_tag_circle', attackZone: 'high_center', kind: 'scheitelhau' },
  };
  const rsInt = rival.step(0.02, { playerPos: pPos, playerState: playerBreaker, bindState: bind.state });
  assert.equal(rsInt.mode, 'lever_move', 'Master reacts immediately to slow breaker windup');
  assert.equal(rsInt.transition?.arcStyle, 'thrust', 'Master interrupts slow breaker with fast thrust');

  // 3. Lightning bind reversal (~0.14s) when blades are bound
  rival.reset(1.35);
  for (let i = 0; i < 10; i++) rival.ctrl.step(0.05);
  let sawBindReversal = false;
  for (let i = 0; i < 10; i++) {
    const rsB = rival.step(0.03, {
      playerPos: pPos,
      playerState: idlePlayer,
      bindState: { active: true, leveragePlayer: 0.45, leverageRival: 0.55 },
    });
    if (rsB.mode === 'lever_move' && rsB.transition?.isStrike) { sawBindReversal = true; break; }
  }
  assert.equal(sawBindReversal, true, 'Master executes fast bind reversal within ~0.3s');
});

test('Doppelganger player defeat plays knockdown -> getUp animation, keeps player position, and longsword runtime yields while knockedDown', () => {
  // 1. WarriorV2Controller knockdown progresses through knockdown -> getUp -> idle with knockedDown=true throughout
  const ctrl = new WarriorV2Controller({ durations: DUR, staminaEnabled: true });
  assert.equal(ctrl.knockdown(), true);
  assert.equal(ctrl.knockedDown, true);
  assert.equal(ctrl.state, 'knockdown');
  let sawGetUp = false;
  for (let i = 0; i < 60 && ctrl.knockedDown; i++) {
    const r = ctrl.update(0.05, { x: 1, y: 1, alive: true });
    if (r.state === 'getUp') sawGetUp = true;
    if (r.knockedDown) assert.equal(r.moving, false, 'Player cannot move while knocked down');
  }
  assert.equal(sawGetUp, true, 'Knockdown transitions cleanly into getUp animation');
  assert.equal(ctrl.knockedDown, false, 'Player exits knockedDown after getUp completes');
  assert.ok(ctrl.state === 'idle' || ctrl.state === 'run', `Player resumes control cleanly (${ctrl.state})`);

  // 2. Longsword runtime immediately yields & cancels active stance while ctrl.knockedDown is true
  const { document: doc, window: win } = parseHTML('<!doctype html><html><body><div id="app"><canvas id="renderCanvas"></canvas></div></body></html>');
  const prevWin = globalThis.window;
  globalThis.window = win;
  try {
    const actor = { position: new Vector3(0, 0, 0), rotation: { y: 0 } };
    const camera = { alpha: -Math.PI * 0.5 };
    const rt = createV03LongswordRuntime({
      doc,
      root: doc.getElementById('app'),
      canvas: doc.getElementById('renderCanvas'),
      getWorld: () => ({}),
      getPlayer: () => actor,
      getController: () => ctrl,
      getCamera: () => camera,
      isEligible: () => true,
    });
    rt.lever.triggerGuard('ochs_left', { keepHolding: true });
    for (let i = 0; i < 6; i++) rt.lever.step(0.05);
    assert.equal(rt.state.active, true);
    ctrl.knockdown();
    assert.equal(rt.stepBeforeAnim(1 / 60, { x: 0, y: 0 }), false, 'Longsword runtime yields to knockdown clip');
    assert.equal(rt.state.active, false, 'Active swordsmanship guard cancels cleanly on knockdown');
    rt.dispose();
  } finally {
    globalThis.window = prevWin;
  }

  // 3. Village Doppelganger wiring contract: player defeat calls ctrl.knockdown() & waits for knockdown end, then resets HP with keepPlayerPos: true
  const dopSrc = readFileSync(new URL('../src/v03/village-doppelganger.js', import.meta.url), 'utf8');
  assert.match(dopSrc, /function triggerPlayerDefeatKnockdown\(/);
  assert.match(dopSrc, /ctrl\?\.knockdown\?\.\(\)/);
  assert.match(dopSrc, /placeDuelists\(world,\s*\{\s*keepPlayerPos:\s*true\s*\}\)/);
});
