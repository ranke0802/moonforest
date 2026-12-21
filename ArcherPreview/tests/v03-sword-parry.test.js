import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { createV03LongswordRuntime } from '../src/v03/v03-longsword-runtime.js';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import '@babylonjs/loaders/glTF/index.js';
import { readRuntimeGltf } from './helpers/read-runtime-gltf.js';
import { readMapContainer } from '../src/map-container.js';
import { configurePlayerSize } from '../src/player-dimensions.js';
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
import { createDuelRival, RIVAL_STAMINA } from '../src/longsword-review/duel-rival.js';
import { createBladeBindPhysics } from '../src/longsword-review/blade-bind-physics.js';
import { DOPPELGANGER_MAX_HP } from '../src/v03/village-doppelganger.js';
import {
  WarriorV2Controller,
  V2_STAMINA_COST,
  V2_STAMINA_REGEN,
  V2_SHIELD_GUARD_REGEN_SCALE,
} from '../src/warrior-v2.js';
import { BACKPEDAL, backpedalSpeed } from '../src/v03/backpedal-pose.js';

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

  // 2. Quick parry tap -> Timing Parry even from idle
  const tap = evaluateSwordParry({
    eligible: true,
    lsState: { active: false, mode: 'idle', currentGuard: 'zwerch_hub' },
    parryTapRemain: 0.15,
    playerPos, playerYaw: 0, sourcePos: frontFoe,
    stamina: 5,
  }, {});
  assert.equal(tap.outcome, 'timing_parry');
  assert.equal(tap.damageScale, 0);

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
  assert.equal(evaluateSwordParry({ eligible: true, parryTapRemain: 0.2, playerPos, playerYaw: 0, sourcePos: frontFoe, grab: true }, {}).outcome, 'none');
  assert.equal(evaluateSwordParry({ eligible: true, parryTapRemain: 0.2, playerPos, playerYaw: 0, sourcePos: frontFoe, ignoresGuard: true }, {}).outcome, 'none');
  assert.equal(evaluateSwordParry({ eligible: true, parryTapRemain: 0.2, playerPos, playerYaw: 0, sourcePos: rearFoe }, {}).outcome, 'none');
  assert.equal(evaluateSwordParry({ eligible: false, parryTapRemain: 0.2, playerPos, playerYaw: 0, sourcePos: frontFoe }, {}).outcome, 'none');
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
  const wrestle = document.getElementById('v03-ls-wrestle');
  assert.ok(pad, '8-direction ring mounted');
  assert.ok(wrestle, 'grapple button mounted');
  assert.equal(document.getElementById('v03-ls-dodge'), null, 'duplicate dodge button removed');
  assert.equal(attackBtn.hidden, false, 'native #attack-button stays visible');
  assert.equal(pad.querySelectorAll('text').length, 0, 'zero SVG text labels on 8-direction ring');
  assert.equal(pad.querySelector('.ls-lever-badge'), null, 'Korean top badge removed');
  assert.equal(pad.querySelector('.ls-attack-face'), null, 'fake mobile face button removed');
  assert.equal(/[가-힣]/.test(pad.textContent), false, 'zero Korean characters inside pad');
  assert.equal(/[가-힣]/.test(wrestle.textContent), false, 'zero Korean characters inside wrestle button');
  assert.equal(pad.classList.contains('is-touch-ring'), true, 'touch mode uses outer-ring anchor');
  assert.equal(pad.style.left, '742.0px', 'touch ring centers exactly on native #attack-button X');
  assert.equal(pad.style.top, '302.0px', 'touch ring centers exactly on native #attack-button Y');
  rt.dispose();
});

test('Swordsmanship air-swings play approved normal slash/slash_heavy SFX cues (never silent non-existent keys)', () => {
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
  assert.ok(played.every(c => c === 'slash' || c === 'slash_heavy'), `expected approved slash/slash_heavy cues, got: ${played.join(',')}`);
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
  const lFoot = find('mixamorig:LeftFoot');
  const rFoot = find('mixamorig:RightFoot');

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
    assert.ok(stride >= 0.70, `${id} stride ${(stride * 100).toFixed(1)}cm must be >= 70cm (1.5x)`);
    assert.ok(m.leftFootGroundErrMm < 5 && m.rightFootGroundErrMm < 5, `${id} feet planted on floor`);
    assert.ok(m.rightGripErrMm < 2 && m.leftGripErrMm < 2, `${id} exact two-handed grip`);
    assert.ok(m.rightWristDeg < 48 && m.leftWristDeg < 45, `${id} clean wrists (${m.rightWristDeg.toFixed(1)}/${m.leftWristDeg.toFixed(1)})`);
    assert.ok(m.minBodyClearanceMm >= 30, `${id} zero body clipping (${m.minBodyClearanceMm.toFixed(1)}mm)`);
    if (id === 'zwerch_hub') {
      // Longpoint (Langort) guard: arms extended far forward (+Z >= 0.42m), horizontal-forward straight point!
      assert.ok(m.guardWorld.z >= 0.42 && Math.abs(bDir.x) < 0.04 && bDir.z > 0.98 && Math.abs(bDir.y) < 0.15, `zwerch_hub Longpoint guard (gZ=${m.guardWorld.z.toFixed(2)}, dir=${bDir.x.toFixed(2)},${bDir.y.toFixed(2)},${bDir.z.toFixed(2)})`);
    } else if (id === 'vom_tag') {
      // Deep behind-back winding Vom Tag: blade wound completely behind back (bDir.z < -0.90, tip.z < -0.55m)!
      assert.ok(bDir.z < -0.90 && m.tipWorld.z < -0.55, `vom_tag deep behind-back winding (tipZ=${m.tipWorld.z.toFixed(2)}, bDirZ=${bDir.z.toFixed(2)})`);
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
    assert.ok(maxMove < 0.035, `${a}->${b} must not swap feet in place (moved ${(maxMove * 100).toFixed(1)}cm)`);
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
    assert.ok(maxFootErr < 10, `${a}->${b} feet planted (maxFootErr=${maxFootErr.toFixed(1)}mm)`);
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
    assert.ok(minZ < -0.55 && maxZ > 1.20, `vom_tag->${dst} unwinds from behind back to full forward cleave`);
    assert.ok(maxRW < 66 && maxLW < 68, `vom_tag->${dst} clean wrists (R=${maxRW.toFixed(1)}°, L=${maxLW.toFixed(1)}°)`);
    assert.ok(minClr >= 25, `vom_tag->${dst} zero body/head clipping (minClr=${minClr.toFixed(1)}mm)`);
    assert.ok(maxFootErr < 10, `vom_tag->${dst} feet planted (maxFootErr=${maxFootErr.toFixed(1)}mm)`);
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
