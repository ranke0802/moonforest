// Mirror Swordsman Rival AI & 1:1 Medieval Longsword Duel Arbitrator.
//
// Controls a second full warrior-v3 actor using the EXACT same LeverController +
// LongswordBiomechanics + Soft Cape pipeline as the player, tinted crimson-steel for instant
// silhouette readability, with three reviewable sparring behaviors:
//   - 'duel'          : Full interactive 1:1 Liechtenauer duel (guard defense, Vom Tag overhead,
//                       Zornhau, Zwerchhau, Winden bind pressure, and behind-head Umschlagen!)
//   - 'bind_drill'    : Actively mirrors & meets the player's blade into a steady sharp-on-sharp
//                       bind so the user can test mutual drag, Winding, and Left->Right Ochs
//                       behind-head Umschlagen freely!
//   - 'overhead_drill': Repeatedly chambers Vom Tag (12 o'clock) for 0.85s and cleaves straight
//                       down (Scheitelhau) so the user can test Ochs behind-head skull defense!

import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { segmentToSegmentDistance } from '../motion-review/arm-ik.js';
import { REACTION_DURATIONS } from '../motion-review/combat-reaction-pose.js';
import {
  COMBAT_BALANCE, doesGuardDefendAttack, evaluateGuardMatchup, GUARDS, mirrorZoneToDefender,
} from './meisterhau-data.js';
import { createLeverController } from './lever-controller.js';
import { detectSweptBladeClash } from './blade-bind-physics.js';

export const RIVAL_REVIVE_DELAY_SEC = 2.0;
export const THROWN_DOWN_WINDOW_SEC = COMBAT_BALANCE.thrownDownWindowSec;

export const RIVAL_DIFFICULTY_ORDER = Object.freeze(['novice', 'beginner', 'intermediate', 'advanced', 'master']);
export const RIVAL_DIFFICULTIES = Object.freeze({
  novice: Object.freeze({
    id: 'novice', label: '초보', short: '초보(1·2타)',
    desc: '검술 미사용 · 일반공격 1·2타 반복',
    usesLongsword: false,
    idealDist: 1.56,
    actIntervalSec: 2.45,
    tapDmgScale: 0.55,
    backpedalClinch: false,
  }),
  beginner: Object.freeze({
    id: 'beginner', label: '초급', short: '초급',
    desc: '검술을 쓰지만 어설프고 느린 대응',
    usesLongsword: true,
    idealDist: 1.78,
    defendEveryN: 4,           // 25% clumsy defense reaction
    breakerInterruptEveryN: 0, // Never counter-interrupts slow breakers
    adaptSpam: false,
    punishCamp: false,
    punishStagger: false,
    campThresholdSec: 99,
    bindCounterSec: 1.70,
    waitScale: 1.30,
    actIntervalSec: 2.10,
    reactMinPhase: 0.30,
    backpedalClinch: false,
  }),
  intermediate: Object.freeze({
    id: 'intermediate', label: '중급', short: '중급',
    desc: '검술을 이해하고 균형 있게 공방 대응',
    usesLongsword: true,
    idealDist: 1.76,
    defendEveryN: 2,           // 50% balanced guard defense
    breakerInterruptEveryN: 2, // 50% thrust interrupt on slow breakers
    adaptSpam: true,
    punishCamp: true,
    punishStagger: true,
    campThresholdSec: 1.0,
    bindCounterSec: 0.85,
    waitScale: 1.0,
    actIntervalSec: 1.85,
    reactMinPhase: 0.18,
    backpedalClinch: true,
  }),
  advanced: Object.freeze({
    id: 'advanced', label: '고급', short: '고급',
    desc: '검술 완전 이해 · 상황별 맞춤 방어·파훼·반격',
    usesLongsword: true,
    idealDist: 1.66,
    defendRate: 0.88,          // Crisp situational defense even from chamber!
    breakerInterruptRate: 0.86,// Fast thrust counter-interrupt vs slow breakers/Umschlagen!
    adaptSpam: true,
    punishCamp: true,
    punishStagger: true,
    campThresholdSec: 0.65,
    bindCounterSec: 0.24,
    waitScale: 0.68,
    actIntervalSec: 1.35,
    reactMinPhase: 0.04,
    backpedalClinch: true,
  }),
  master: Object.freeze({
    id: 'master', label: '마스터', short: '마스터(검성)',
    desc: '모든 검술 운용 마스터 · 선제 간파·맞베기·폼탁 4배 돌진·360° 회전참·빈덴·움슐라겐 완벽 구사',
    usesLongsword: true,
    idealDist: 1.60,
    defendRate: 0.96,          // Near-perfect 4-guard reads & clash counters from frame 1!
    breakerInterruptRate: 0.94,// Instant thrust counter-interrupt vs slow breakers & Umschlagen!
    adaptSpam: true,
    punishCamp: true,
    punishStagger: true,
    campThresholdSec: 0.42,    // Punishes static guard camping almost immediately
    bindCounterSec: 0.14,      // Lightning Winden leverage -> behind-head Umschlagen / behead!
    waitScale: 0.52,
    actIntervalSec: 0.95,
    reactMinPhase: 0.01,
    backpedalClinch: true,
  }),
});

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));

// Guard that mirrors / meets the player's blade cleanly face-to-face into a sharp bind
const MIRROR_GUARD = Object.freeze({
  zwerch_hub:   'zwerch_hub',
  vom_tag:      'ochs_left',
  ochs_left:    'ochs_right',   // Player's left (11) meets Rival's right (1) face-to-face!
  ochs_right:   'ochs_left',
  zwerch_left:  'zwerch_right',
  zwerch_right: 'zwerch_left',
  pflug_left:   'pflug_right',
  pflug_right:  'pflug_left',
  alber:        'alber',
});

// Pick one of the 4 STRICT defensive guards (Ochs 12~9/12~3, Pflug 9~6/3~6) for an incoming attack zone
function defenseGuardForAttack(attackerZone) {
  const defZone = mirrorZoneToDefender(attackerZone);
  if (defZone === 'high_center') return 'ochs_left';
  if (defZone === 'high_left') return 'ochs_left';
  if (defZone === 'high_right') return 'ochs_right';
  if (defZone === 'low_center') return 'pflug_left';
  if (defZone === 'low_left') return 'pflug_left';
  if (defZone === 'low_right') return 'pflug_right';
  return 'ochs_left';
}

// Reusable scratch vectors (0-alloc)
const vCapA = new Vector3(), vCapB = new Vector3(), vG = new Vector3(), vT = new Vector3();

export const RIVAL_STAMINA = Object.freeze({
  max: 100,
  attackCost: 10,       // Identical to player's normal slash stamina cost (10)
  blockCost: 12,        // Stamina spent when blocking an incoming strike
  parriedPenalty: 14,   // Extra stamina drain when parried or blasted wide
  regenPerSec: 15,      // Identical to player's V2_STAMINA_REGEN (15/s) while holding stance / resting
  regenDelaySec: 0.35,  // Brief pause after spending stamina before recovery resumes
  recoverEnter: 18,     // Below this threshold Rival shifts to defensive breather & recovery
  recoverExit: 52,      // Resumes offense once recovered past 52%
});

export function createDuelRival({ clipDurations = { slash: 1.08, attack: 1.50 }, maxHp = 100 } = {}) {
  const MAX_HP = Math.max(1, Number(maxHp) || 100);
  let rivalStamina = RIVAL_STAMINA.max;
  let rivalStaminaDelay = 0;
  let rivalRecoveringStamina = false;
  function spendRivalStamina(cost) {
    if (rivalStamina + 1e-6 < cost) {
      rivalRecoveringStamina = true;
      return false;
    }
    rivalStamina = Math.max(0, rivalStamina - cost);
    rivalStaminaDelay = RIVAL_STAMINA.regenDelaySec;
    if (rivalStamina <= RIVAL_STAMINA.recoverEnter) rivalRecoveringStamina = true;
    return true;
  }
  const ctrl = createLeverController({
    clipDurations,
    onConsumeStrikeStamina: () => spendRivalStamina(RIVAL_STAMINA.attackCost),
  });
  const pos = new Vector3(0, 0, 1.92);
  let yaw = Math.PI; // Faces player at (0, 0, 0)!
  const walkState = { blend: 0, phase: 0, mode: 'walk_fb', stride: 0.34, localFwd: 0, localRight: 0 };

  let aiMode = 'duel'; // 'duel' | 'bind_drill' | 'overhead_drill'
  let difficulty = 'intermediate'; // 'novice' | 'beginner' | 'intermediate' | 'advanced' | 'master'
  let noviceSecondQueued = false;
  let aiTimer = 0;
  let aiStep = 0;
  let nextActAt = 1.65;
  let pendingStrikeTo = null;
  let pendingStrikeWait = 0;
  let bindHoldTimer = 0;
  let staggerTimer = 0;
  let rivalKnockX = 0;
  let rivalKnockZ = 0;
  let rivalFlinch = 0;
  let rivalRevivingFromKO = false;
  let roundResetSeq = 0;

  function pushRivalAway(fromPos, speed) {
    if (!fromPos || !(speed > 0)) return;
    const kx = pos.x - fromPos.x, kz = pos.z - fromPos.z;
    const kd = Math.hypot(kx, kz);
    const ux = kd > 1e-4 ? kx / kd : -Math.sin(yaw);
    const uz = kd > 1e-4 ? kz / kd : -Math.cos(yaw);
    rivalKnockX = ux * speed;
    rivalKnockZ = uz * speed;
  }

  let playerHp = MAX_HP, rivalHp = MAX_HP;
  let playerRiposteWindow = 0; // 2.2s guaranteed +30% riposte bonus after Timing or Clash-Cut Parry!
  let playerPoise = COMBAT_BALANCE.maxPoise;
  let rivalPoise = COMBAT_BALANCE.maxPoise;
  let playerGuardCampSec = 0;
  let rivalGuardCampSec = 0;
  let lastPlayerGuardId = '';
  let lastRivalGuardId = '';
  let wrestleCooldown = 0;
  let clinchGraceTimer = 0;
  let wasInClinch = false;
  let aiReactCounter = 0;
  let lastReactedStrikeId = -1;
  let playerThrustStreak = 0;
  let playerCutStreak = 0;
  let lastPlayerMoveKind = '';
  let lastPlayerStrikeResolved = -1;
  let lastPlayerStrikeZone = null; // Allows an active cut sweeping Armor -> Head to upgrade to Head (net 30 DMG)!
  let lastPlayerStrikeDmg = 0;
  let lastRivalStrikeResolved = -1;
  let lastRivalStrikeZone = null;
  let lastRivalStrikeDmg = 0;
  let playerContactCd = 0;     // Cooldown (1.40s) for passive sharp-blade body contact damage!
  let rivalContactCd = 0;

  // Life state machine: 'alive' | 'falling' | 'down' | 'getting_up'
  const playerLife = { state: 'alive', elapsed: 0 };
  const rivalLife = { state: 'alive', elapsed: 0 };

  function triggerKnockdown(who, bindPhysics) {
    if (who === 'rival') {
      if (rivalLife.state !== 'alive') return;
      rivalHp = 0;
      rivalRevivingFromKO = true;
      rivalLife.state = 'falling';
      rivalLife.elapsed = 0;
      pendingStrikeTo = null; pendingStrikeWait = 0; bindHoldTimer = 0;
      ctrl.releaseToIdle();
      bindPhysics?.reset();
      stats.lastBanner = '🏆 라이벌 HP 소진! 쓰러졌습니다 — 2초 뒤 양측 체력을 초기화해 재대결합니다!';
      stats.bannerTone = 'counter';
    } else {
      if (playerLife.state !== 'alive') return;
      playerHp = 0;
      playerLife.state = 'falling';
      playerLife.elapsed = 0;
      pendingStrikeTo = null; pendingStrikeWait = 0; bindHoldTimer = 0;
      bindPhysics?.reset();
      stats.lastBanner = '💀 HP 모두 소진! 쓰러졌습니다 — 잠시 후 양측 체력을 초기화해 재대결합니다!';
      stats.bannerTone = 'warn';
    }
  }

  // Duel stats
  let wrestleExecuted = false;
  const stats = {
    playerHits: 0,
    rivalHits: 0,
    playerBlocks: 0,
    rivalBlocks: 0,
    umschlagenHits: 0,
    wrestleThrows: 0,
    executions: 0,
    lastBanner: '⚔ 1:1 동일 검사 대전 · 몸 밀착 [F] 레슬링 메치기 → 넘어진 적 공격 시 검 꽂기(-50% HP)!',
    bannerTone: 'normal', // 'normal' | 'bind' | 'counter' | 'warn' | 'hit'
  };

  function canWrestleRival(playerPos, bindActive = false, playerState = null) {
    if (playerLife.state !== 'alive' || rivalLife.state !== 'alive') return false;
    if (wrestleCooldown > 1e-4) return false;
    // Wrestling (Ringen) is ONLY possible when body-to-body chest contact is reached (<= 0.88m)!
    const d = Vector3.Distance(playerPos, pos);
    return !!(playerState?.active || bindActive) && d <= 0.88;
  }

  function inflictWrestleThrow(playerPos, bindPhysics, playerCtrl = null, { hadBind = false } = {}) {
    if (rivalLife.state !== 'alive' || wrestleCooldown > 1e-4) return false;
    wrestleCooldown = COMBAT_BALANCE.wrestleCooldownSec;
    // Fair Ringen am Schwert Rule:
    //   - Succeeds cleanly when blades were bound (`hadBind` or live bind), Rival is staggered/recovering/holding guard/idle!
    //   - Only gets countered when blindly charging head-on into an ACTIVE incoming sword cut/thrust (`rivalMidStrike`)!
    const rSt = ctrl.state;
    const inActiveBind = Boolean(hadBind || bindPhysics?.state?.active || rSt.mode === 'lever_clash');
    const rivalStaggered = staggerTimer > 0 || rSt.mode === 'lever_deflect' || rSt.mode === 'lever_clash';
    const rivalMidStrike = (rSt.mode === 'lever_move' && !!rSt.transition?.isStrike && rSt.phase >= 0.10 && rSt.phase <= 0.78) ||
      (rSt.tapAttack && rSt.tapActiveHit);
    const rivalFreeAlert = !inActiveBind && !rivalStaggered && !rivalRecoveringStamina && rivalMidStrike;
    if (rivalFreeAlert) {
      playerHp = Math.max(0, playerHp - COMBAT_BALANCE.wrestleCounterDmg);
      stats.rivalHits++;
      bindPhysics?.releaseBind(0.5);
      const dx = playerPos.x - pos.x, dz = playerPos.z - pos.z;
      const d = Math.hypot(dx, dz) || 1;
      playerPos.x = clamp(playerPos.x + (dx / d) * 0.65, -15, 15);
      playerPos.z = clamp(playerPos.z + (dz / d) * 0.65, -15, 15);
      playerCtrl?.applyDeflect?.('alber', { staggerSec: 0.30, label: '⚡ 레슬링 역카운터 피격!', wide: false });
      stats.lastBanner = `🩸 상대가 칼을 휘두르는 도중 레슬링 돌진 → 역카운터! (-${COMBAT_BALANCE.wrestleCounterDmg} HP)`;
      stats.bannerTone = 'warn';
      if (playerHp <= 0) { playerCtrl?.releaseToIdle?.(); triggerKnockdown('player', bindPhysics); }
      return false;
    }

    rivalLife.state = 'thrown_falling';
    rivalLife.elapsed = 0;
    wrestleExecuted = false;
    pendingStrikeTo = null; pendingStrikeWait = 0; bindHoldTimer = 0;
    ctrl.releaseToIdle();
    bindPhysics?.releaseBind(0.85);
    // Drive Rival ~0.58m backward onto the ground from the shoulder-to-belly knee-hook tackle!
    const dx = pos.x - playerPos.x, dz = pos.z - playerPos.z;
    const d = Math.hypot(dx, dz) || 1;
    pos.x = clamp(pos.x + (dx / d) * 0.58, -14, 14);
    pos.z = clamp(pos.z + (dz / d) * 0.58, -14, 14);
    stats.wrestleThrows++;
    stats.lastBanner = '🤼 어깨 배 들이받기 + 무릎 감아 메치기!! 지금 넘어진 상대를 공격해 검을 꽂으세요(-50% HP)!';
    stats.bannerTone = 'counter';
    return true;
  }

  function canExecuteRival(playerPos) {
    if (playerLife.state !== 'alive' || wrestleExecuted) return false;
    const downedForExec = rivalLife.state === 'thrown_down' ||
      (rivalLife.state === 'thrown_falling' && rivalLife.elapsed >= 0.65);
    if (!downedForExec) return false;
    return Vector3.Distance(playerPos, pos) <= 2.45;
  }

  function completeNeckExecution(bindPhysics) {
    if (wrestleExecuted || (rivalLife.state !== 'thrown_down' && rivalLife.state !== 'thrown_falling')) return false;
    wrestleExecuted = true;
    const execDmg = Math.round(MAX_HP * 0.5);
    rivalHp = Math.max(0, rivalHp - execDmg);
    bindPhysics?.reset();
    stats.executions++;
    stats.playerHits++;
    if (rivalHp <= 0) {
      rivalRevivingFromKO = true;
      rivalLife.state = 'down'; // Dead on ground -> revives via GetUp motion after 2.0s!
      rivalLife.elapsed = 0;
      stats.lastBanner = '⚔ 급소 검 꽂기 (-50% HP) → 라이벌 쓰러짐! (2초 뒤 양측 체력 초기화)';
    } else {
      // Survived with remaining HP -> recovers via GetUp right as the blade extracts (~0.55s)!
      rivalLife.state = 'thrown_down';
      rivalLife.elapsed = Math.max(0, THROWN_DOWN_WINDOW_SEC - 0.55);
      stats.lastBanner = `⚔ 급소 검 꽂기! -50% HP (라이벌 남은 HP ${rivalHp} · 곧 기상)`;
    }
    stats.bannerTone = 'counter';
    return true;
  }

  function setDifficulty(next) {
    if (!RIVAL_DIFFICULTIES[next]) return;
    difficulty = next;
    const d = RIVAL_DIFFICULTIES[next];
    aiTimer = 0; aiStep = 0; pendingStrikeTo = null; pendingStrikeWait = 0; bindHoldTimer = 0;
    noviceSecondQueued = false;
    nextActAt = next === 'master' ? 0.48 : (next === 'advanced' ? 0.65 : (next === 'beginner' ? 1.45 : 1.0));
    if (aiMode === 'duel') {
      if (!d.usesLongsword) ctrl.releaseToIdle();
      else ctrl.triggerGuard('ochs_right', { keepHolding: true });
      stats.lastBanner = `⚔ 라이벌 난이도 [${d.label}] · ${d.desc}`;
      stats.bannerTone = 'normal';
    }
  }

  function setAiMode(next) {
    if (next !== 'duel' && next !== 'bind_drill' && next !== 'overhead_drill') return;
    aiMode = next;
    aiTimer = 0; aiStep = 0; pendingStrikeTo = null; pendingStrikeWait = 0; bindHoldTimer = 0;
    noviceSecondQueued = false;
    nextActAt = next === 'overhead_drill' ? 0.65 : 1.0;
    if (next === 'duel' && !RIVAL_DIFFICULTIES[difficulty].usesLongsword) {
      ctrl.releaseToIdle();
    } else {
      ctrl.triggerGuard(next === 'overhead_drill' ? 'vom_tag' : 'ochs_right', { keepHolding: true });
    }
    stats.bannerTone = 'normal';
    if (next === 'bind_drill') {
      stats.lastBanner = '🧲 바인드·머리뒤 회전 연습 · 상대 검을 맞대고 인접 이동(끌기) 또는 좌옥스→우옥스(머리뒤 회전)를 해보세요!';
    } else if (next === 'overhead_drill') {
      stats.lastBanner = '⬇ 폼탁 내려찍기 반복 · 11시/1시 옥스(머리 뒤 검)로 막아 바인드를 만들고 반격해 보세요!';
    } else {
      const d = RIVAL_DIFFICULTIES[difficulty];
      stats.lastBanner = `⚔ 1:1 자유 대전 [${d.label}] · ${d.desc}`;
    }
  }

  function reset(startZ = null) {
    const d = RIVAL_DIFFICULTIES[difficulty];
    const z = startZ ?? (aiMode === 'bind_drill' ? 1.38 : (aiMode === 'duel' && !d.usesLongsword ? 1.68 : 1.74));
    pos.set(0, 0, z);
    yaw = Math.PI;
    walkState.blend = 0; walkState.phase = 0;
    ctrl.reset();
    if (aiMode === 'duel' && !d.usesLongsword) {
      ctrl.releaseToIdle();
    } else {
      ctrl.triggerGuard(aiMode === 'overhead_drill' ? 'vom_tag' : 'ochs_right', { keepHolding: true });
    }
    aiTimer = 0; aiStep = 0; nextActAt = difficulty === 'master' ? 1.05 : (difficulty === 'advanced' ? 1.35 : 1.65);
    pendingStrikeTo = null; pendingStrikeWait = 0; noviceSecondQueued = false;
    bindHoldTimer = 0; staggerTimer = 0;
    rivalKnockX = 0; rivalKnockZ = 0; rivalFlinch = 0; rivalRevivingFromKO = false;
    playerHp = MAX_HP; rivalHp = MAX_HP;
    rivalStamina = RIVAL_STAMINA.max;
    rivalStaminaDelay = 0;
    rivalRecoveringStamina = false;
    playerRiposteWindow = 0;
    playerPoise = COMBAT_BALANCE.maxPoise;
    rivalPoise = COMBAT_BALANCE.maxPoise;
    playerGuardCampSec = 0; rivalGuardCampSec = 0;
    lastPlayerGuardId = ''; lastRivalGuardId = '';
    wrestleCooldown = 0;
    clinchGraceTimer = 0; wasInClinch = false;
    aiReactCounter = 0; lastReactedStrikeId = -1; playerThrustStreak = 0; playerCutStreak = 0; lastPlayerMoveKind = '';
    playerLife.state = 'alive'; playerLife.elapsed = 0;
    rivalLife.state = 'alive'; rivalLife.elapsed = 0;
    wrestleExecuted = false;
    lastPlayerStrikeResolved = -1; lastPlayerStrikeZone = null; lastPlayerStrikeDmg = 0;
    lastRivalStrikeResolved = -1; lastRivalStrikeZone = null; lastRivalStrikeDmg = 0;
    playerContactCd = 0; rivalContactCd = 0;
  }

  function step(dt, { playerPos, playerState, bindState }) {
    const h = Number.isFinite(dt) ? Math.max(0, Math.min(0.05, dt)) : 0;
    aiTimer += h;
    if (staggerTimer > 0) staggerTimer = Math.max(0, staggerTimer - h);
    if (rivalFlinch > 0) rivalFlinch = Math.max(0, rivalFlinch - h);
    if (playerRiposteWindow > 0) playerRiposteWindow = Math.max(0, playerRiposteWindow - h);
    if (playerContactCd > 0) playerContactCd = Math.max(0, playerContactCd - h);
    if (rivalContactCd > 0) rivalContactCd = Math.max(0, rivalContactCd - h);
    if (wrestleCooldown > 0) wrestleCooldown = Math.max(0, wrestleCooldown - h);

    // Update symmetric Guard Poise (prevents infinite passive turtling while rewarding active footwork/offense!)
    // During mobile 1-thumb 3.0s release grace (`stanceGraceRemain > 0`), pause camp drain so releasing to press Wrestle never taxes poise!
    const isDefensiveGuardId = id => id === 'zwerch_hub' || id === 'ochs_left' || id === 'ochs_right' || id === 'pflug_left' || id === 'pflug_right';
    const pInReleaseGrace = (playerState?.stanceGraceRemain ?? 0) > 0.01;
    const pHoldingDef = !!(playerState?.active && playerState.mode === 'lever_hold' && isDefensiveGuardId(playerState.currentGuard) && !pInReleaseGrace);
    if (pHoldingDef) {
      if (playerState.currentGuard === lastPlayerGuardId) playerGuardCampSec += h;
      else { lastPlayerGuardId = playerState.currentGuard; playerGuardCampSec = 0; }
      if (playerGuardCampSec > COMBAT_BALANCE.guardCampGraceSec) {
        playerPoise = Math.max(COMBAT_BALANCE.guardCampFloor, playerPoise - COMBAT_BALANCE.guardCampDrainPerSec * h);
      }
    } else if (!pInReleaseGrace) {
      playerGuardCampSec = 0;
      lastPlayerGuardId = '';
      if (playerState?.mode !== 'lever_deflect') {
        playerPoise = Math.min(COMBAT_BALANCE.maxPoise, playerPoise + COMBAT_BALANCE.poiseRecoverPerSec * h);
      }
    }
    const rNowSt = ctrl.state;
    const rSwingingNow = (rNowSt.mode === 'lever_move' && !!rNowSt.transition?.isStrike) || !!rNowSt.tapAttack;
    if (rivalStaminaDelay > 0) {
      rivalStaminaDelay = Math.max(0, rivalStaminaDelay - h);
    } else if (!rSwingingNow && rivalLife.state === 'alive' && rNowSt.mode !== 'lever_deflect') {
      rivalStamina = Math.min(RIVAL_STAMINA.max, rivalStamina + RIVAL_STAMINA.regenPerSec * h);
      if (rivalRecoveringStamina && rivalStamina >= RIVAL_STAMINA.recoverExit) {
        rivalRecoveringStamina = false;
      }
    }
    const rHoldingDef = !!(rNowSt.active && rNowSt.mode === 'lever_hold' && isDefensiveGuardId(rNowSt.currentGuard));
    if (rHoldingDef) {
      if (rNowSt.currentGuard === lastRivalGuardId) rivalGuardCampSec += h;
      else { lastRivalGuardId = rNowSt.currentGuard; rivalGuardCampSec = 0; }
      if (rivalGuardCampSec > COMBAT_BALANCE.guardCampGraceSec) {
        rivalPoise = Math.max(COMBAT_BALANCE.guardCampFloor, rivalPoise - COMBAT_BALANCE.guardCampDrainPerSec * h);
      }
    } else {
      rivalGuardCampSec = 0;
      lastRivalGuardId = '';
      if (rNowSt.mode !== 'lever_deflect') {
        rivalPoise = Math.min(COMBAT_BALANCE.maxPoise, rivalPoise + COMBAT_BALANCE.poiseRecoverPerSec * h);
      }
    }

    // Advance Player knockdown state (stays down on ground until player resets!)
    if (playerLife.state === 'falling') {
      playerLife.elapsed += h;
      if (playerLife.elapsed >= REACTION_DURATIONS.knockdownImproved) {
        playerLife.state = 'down';
        playerLife.elapsed = 0;
      }
    } else if (playerLife.state === 'down') {
      playerLife.elapsed += h;
    } else if (playerLife.state === 'getting_up') {
      playerLife.elapsed += h;
      if (playerLife.elapsed >= REACTION_DURATIONS.getUpImproved) {
        playerLife.state = 'alive';
        playerLife.elapsed = 0;
        playerHp = MAX_HP;
        rivalHp = MAX_HP;
        rivalStamina = RIVAL_STAMINA.max;
        rivalStaminaDelay = 0;
        rivalRecoveringStamina = false;
        playerPoise = COMBAT_BALANCE.maxPoise;
        rivalPoise = COMBAT_BALANCE.maxPoise;
        rivalRevivingFromKO = false;
        roundResetSeq++;
      }
    }

    // Advance Rival thrown-down (wrestled) -> 3.2s execution window -> GetUp recovery!
    if (rivalLife.state === 'thrown_falling') {
      rivalLife.elapsed += h;
      walkState.blend = 0;
      if (Math.hypot(rivalKnockX, rivalKnockZ) > 0.02) {
        pos.x = clamp(pos.x + rivalKnockX * h, -14, 14);
        pos.z = clamp(pos.z + rivalKnockZ * h, -14, 14);
        const decay = Math.exp(-9.5 * h);
        rivalKnockX *= decay; rivalKnockZ *= decay;
      }
      if (rivalLife.elapsed >= REACTION_DURATIONS.knockdownImproved) {
        rivalLife.state = 'thrown_down';
        rivalLife.elapsed = 0;
      }
      return ctrl.step(h, { inBind: false });
    }
    if (rivalLife.state === 'thrown_down') {
      rivalLife.elapsed += h;
      walkState.blend = 0;
      if (rivalLife.elapsed >= THROWN_DOWN_WINDOW_SEC) {
        rivalLife.state = 'getting_up';
        rivalLife.elapsed = 0;
        stats.lastBanner = '⚡ 넘어진 라이벌이 일어나고 있습니다!';
        stats.bannerTone = 'normal';
      }
      return ctrl.step(h, { inBind: false });
    }

    // Advance Rival knockdown -> 2.0s down -> GetUp revival sequence!
    if (rivalLife.state === 'falling') {
      rivalLife.elapsed += h;
      walkState.blend = 0;
      if (Math.hypot(rivalKnockX, rivalKnockZ) > 0.02) {
        pos.x = clamp(pos.x + rivalKnockX * h, -14, 14);
        pos.z = clamp(pos.z + rivalKnockZ * h, -14, 14);
        const decay = Math.exp(-9.5 * h);
        rivalKnockX *= decay; rivalKnockZ *= decay;
      }
      if (rivalLife.elapsed >= REACTION_DURATIONS.knockdownImproved) {
        rivalLife.state = 'down';
        rivalLife.elapsed = 0;
      }
      return ctrl.step(h, { inBind: false });
    }
    if (rivalLife.state === 'down') {
      rivalLife.elapsed += h;
      walkState.blend = 0;
      if (rivalLife.elapsed >= RIVAL_REVIVE_DELAY_SEC) {
        rivalLife.state = 'getting_up';
        rivalLife.elapsed = 0;
        stats.lastBanner = '⚡ 라이벌이 일어나며 부활 중…';
        stats.bannerTone = 'normal';
      }
      return ctrl.step(h, { inBind: false });
    }
    if (rivalLife.state === 'getting_up') {
      rivalLife.elapsed += h;
      walkState.blend = 0;
      if (rivalLife.elapsed >= REACTION_DURATIONS.getUpImproved) {
        const finishedBout = rivalRevivingFromKO || rivalHp <= 0;
        rivalRevivingFromKO = false;
        rivalLife.state = 'alive';
        rivalLife.elapsed = 0;
        if (finishedBout) {
          rivalHp = MAX_HP;
          playerHp = MAX_HP;
          playerPoise = COMBAT_BALANCE.maxPoise;
          rivalPoise = COMBAT_BALANCE.maxPoise;
          rivalKnockX = 0; rivalKnockZ = 0; rivalFlinch = 0;
          roundResetSeq++;
        }
        rivalStamina = RIVAL_STAMINA.max;
        rivalStaminaDelay = 0;
        rivalRecoveringStamina = false;
        nextActAt = aiTimer + (finishedBout ? 1.45 : (difficulty === 'master' ? 0.65 : 0.9));
        ctrl.reset();
        if (aiMode === 'duel' && !RIVAL_DIFFICULTIES[difficulty].usesLongsword) {
          ctrl.releaseToIdle();
        } else {
          ctrl.triggerGuard(aiMode === 'overhead_drill' ? 'vom_tag' : 'ochs_right', { keepHolding: true });
        }
        stats.lastBanner = finishedBout
          ? '🔄 승부 종료 — 양측 HP·스태미나 초기화! 새 라운드 시작!'
          : '🔄 라이벌 기상 완료! 다시 1:1 대전 시작!';
        stats.bannerTone = 'normal';
      }
      return ctrl.step(h, { inBind: false });
    }

    // If Player is already downed, Rival pauses attacks politely!
    if (playerLife.state !== 'alive') {
      walkState.blend = 0;
      return ctrl.step(h, { inBind: false });
    }

    // Face player smoothly
    const toPX = playerPos.x - pos.x;
    const toPZ = playerPos.z - pos.z;
    const dist = Math.hypot(toPX, toPZ);
    if (dist > 0.15) {
      const wantYaw = Math.atan2(toPX, toPZ);
      yaw = wrapAngle(yaw + wrapAngle(wantYaw - yaw) * (1 - Math.exp(-9.0 * h)));
    }

    const rFwdX = Math.sin(yaw), rFwdZ = Math.cos(yaw);
    const rRightX = -rFwdZ, rRightZ = rFwdX;
    const inBind = !!bindState?.active;
    const curState = ctrl.state;

    // 1. Rival AI decision making
    if (staggerTimer <= 0) {
      if (aiMode === 'bind_drill') {
        // Mirror player's guard to naturally cross blades & sustain sharp-on-sharp binding!
        const pGuard = playerState?.active ? playerState.currentGuard : 'ochs_left';
        const want = MIRROR_GUARD[pGuard] ?? 'ochs_right';
        if (!inBind && curState.mode === 'lever_hold' && curState.currentGuard !== want) {
          ctrl.triggerGuard(want, { keepHolding: true, inBind: false });
        } else if (inBind) {
          bindHoldTimer += h;
          // Hold steady while player tests dragging / Winding / behind-head Umschlagen!
        } else {
          bindHoldTimer = 0;
        }
      } else if (aiMode === 'overhead_drill') {
        if (inBind) {
          bindHoldTimer += h;
          if (bindHoldTimer >= 1.15) {
            bindHoldTimer = 0;
            ctrl.triggerGuard('vom_tag', { keepHolding: true, inBind: true });
            pendingStrikeTo = null;
          }
        } else {
          bindHoldTimer = 0;
          if (pendingStrikeTo) {
            pendingStrikeWait -= h;
            if (pendingStrikeWait <= 0) {
              const tgt = pendingStrikeTo;
              pendingStrikeTo = null;
              ctrl.triggerGuard(tgt, { keepHolding: true, inBind: false });
            }
          } else if (curState.mode === 'lever_hold' && aiTimer >= nextActAt) {
            if (curState.currentGuard !== 'vom_tag') {
              ctrl.triggerGuard('vom_tag', { keepHolding: true, inBind: false });
              pendingStrikeTo = 'alber';
              pendingStrikeWait = 0.82; // Clear overhead telegraph!
              stats.lastBanner = '⚠ 라이벌 폼 탁(12시) 내려찍기 예고! → 좌/우 옥스(11시/1시)로 머리 위 방어!';
              stats.bannerTone = 'warn';
            } else {
              ctrl.triggerGuard('alber', { keepHolding: true, inBind: false });
            }
            nextActAt = aiTimer + 2.3;
          }
        }
      } else if (!RIVAL_DIFFICULTIES[difficulty].usesLongsword) {
        // NOVICE AI: Never uses medieval longsword stances — simply walks in & repeats 1st -> 2nd normal tap combo!
        const diff = RIVAL_DIFFICULTIES[difficulty];
        if (curState.active) ctrl.releaseToIdle();
        if (curState.tapAttack) {
          if (curState.tapState === 'slash' && !noviceSecondQueued && curState.tapClipTime >= 0.20 && !rivalRecoveringStamina) {
            if (spendRivalStamina(RIVAL_STAMINA.attackCost)) {
              ctrl.triggerTapAttack(); // Queue 2nd hit (attack) right after 1st hit (slash)!
              noviceSecondQueued = true;
            }
          }
          nextActAt = aiTimer + diff.actIntervalSec;
        } else if (curState.mode === 'idle' && aiTimer >= nextActAt && dist <= 2.02 && !rivalRecoveringStamina) {
          if (spendRivalStamina(RIVAL_STAMINA.attackCost)) {
            noviceSecondQueued = false;
            ctrl.triggerTapAttack(); // Launch 1st hit (slash)!
            nextActAt = aiTimer + diff.actIntervalSec;
            stats.lastBanner = '⚔ [초보] 라이벌이 일반공격 1·2타 연격을 시도합니다! (옥스로 막아보세요)';
            stats.bannerTone = 'normal';
          }
        } else if (rivalRecoveringStamina) {
          stats.lastBanner = '💨 [초보] 라이벌 스태미나 고갈 — 잠시 숨 고르며 회복 중!';
          stats.bannerTone = 'counter';
        }
      } else {
        // Longsword Duel AI scaled across 4 martial tiers: beginner (초급) / intermediate (중급) / advanced (고급) / master (마스터)!
        const diff = RIVAL_DIFFICULTIES[difficulty];
        const isMaster = difficulty === 'master';
        const isAdv = difficulty === 'advanced';
        const isHighTier = isAdv || isMaster;
        const isBeg = difficulty === 'beginner';
        const tierTag = isMaster ? '[마스터]' : '[고급]';
        const playerAttacking = playerState?.mode === 'lever_move' && playerState?.transition?.isStrike &&
          playerState.phase >= diff.reactMinPhase && playerState.phase < (isMaster ? 0.72 : 0.62);
        const spamAdaptActive = !isBeg && diff.adaptSpam && (playerThrustStreak >= 2 || playerCutStreak >= 2);
        // Advanced/Master (and Intermediate when reading repeated spam!) can abort non-strike chambers to execute instant parries!
        const rivalReadyToReact = curState.mode === 'lever_hold' ||
          ((isHighTier || spamAdaptActive) && curState.mode === 'lever_move' && !curState.transition?.isStrike);
        if (playerAttacking && !inBind && rivalReadyToReact && (!pendingStrikeTo || isHighTier || spamAdaptActive) && playerState.strikeId !== lastReactedStrikeId) {
          lastReactedStrikeId = playerState.strikeId;
          const isBreaker = !!playerState.transition?.interruptible;
          const isPlayerThrust = playerState.transition?.arcStyle === 'thrust';
          const isPlayerUmschlag = playerState.transition?.arcStyle === 'behind_head' ||
            playerState.transition?.arcStyle === 'behind_head_behead';
          const moveKind = playerState.transition?.kind ?? '';
          const isPflugRising = (playerState.fromGuard === 'pflug_left' || playerState.fromGuard === 'pflug_right') &&
            (playerState.toGuard === 'ochs_left' || playerState.toGuard === 'ochs_right' || playerState.toGuard === 'vom_tag');
          // Track full looping cut patterns (Zornhau + Unterhau return + Krumphau!) so cut-loop spam is recognized!
          const sameFamilyCut = !isPlayerThrust && !isBreaker &&
            (moveKind.startsWith('zorn') || moveKind === 'unterhau' || moveKind.startsWith('krump') || moveKind === lastPlayerMoveKind);
          if (isPlayerThrust) { playerThrustStreak = Math.min(5, playerThrustStreak + 1); playerCutStreak = 0; }
          else if (sameFamilyCut) { playerCutStreak = Math.min(5, playerCutStreak + 1); playerThrustStreak = Math.max(0, playerThrustStreak - 1); }
          else { playerThrustStreak = Math.max(0, playerThrustStreak - 1); playerCutStreak = 0; }
          lastPlayerMoveKind = moveKind;

          const reactRoll = aiReactCounter++;
          const canThrustNow = !rivalRecoveringStamina && rivalStamina >= RIVAL_STAMINA.attackCost && curState.mode === 'lever_hold' && curState.currentGuard !== 'vom_tag' && (curState.strikeCooldown ?? 0) <= 0.01;
          const interruptReach = isMaster ? 2.95 : 2.35;
          const wantsInterrupt = isBreaker && dist < interruptReach && canThrustNow && (
            isMaster ? (reactRoll % 16 !== 15)
              : (isAdv ? (reactRoll % 7 !== 6)
                : (diff.breakerInterruptEveryN > 0 && reactRoll % diff.breakerInterruptEveryN === 0))
          );
          if (wantsInterrupt) {
            // Read slow Guard Breaker / Vom Tag dash / 360 Spin / Umschlagen windup -> counter-interrupt with fast Thrust!
            pendingStrikeTo = null;
            ctrl.triggerThrust({ inBind: false });
            stats.lastBanner = isHighTier
              ? `⚡ ${tierTag} 라이벌이 강타 준비를 간파하고 즉각 선제 찌르기 인터럽트!`
              : '⚡ 라이벌이 느린 강타 준비를 읽고 선제 찌르기 인터럽트 시도!';
            stats.bannerTone = 'warn';
          } else if (isPlayerThrust) {
            const shouldBlock = isMaster
              ? (reactRoll % 20 !== 19) // 95% Longpoint Hub defense!
              : (isAdv
                ? (reactRoll % 6 !== 5) // 83% crisp Hub defense!
                : (diff.adaptSpam && playerThrustStreak >= 2 ? (reactRoll % 5 !== 4)
                  : (diff.defendEveryN > 0 && reactRoll % diff.defendEveryN === 0)));
            if (shouldBlock) {
              pendingStrikeTo = null;
              const defG = (isHighTier || (diff.adaptSpam && playerThrustStreak >= 2))
                ? 'zwerch_hub'
                : defenseGuardForAttack(playerState.transition.attackZone);
              if (defG !== curState.currentGuard) ctrl.triggerGuard(defG, { keepHolding: true, inBind: false, defensiveOnly: true });
              if (!isBeg) {
                pendingStrikeTo = defG === 'zwerch_hub'
                  ? (isMaster ? (dist > 2.25 ? 'vom_tag' : '__thrust__') : (isAdv ? '__thrust__' : 'pflug_right'))
                  : (defG === 'ochs_right' ? 'pflug_left' : 'pflug_right');
                pendingStrikeWait = isMaster ? 0.14 : (isAdv ? 0.20 : 0.36);
              }
            }
          } else if (isPlayerUmschlag && isHighTier && (isMaster ? (reactRoll % 16 !== 15) : (reactRoll % 5 !== 4))) {
            // Advanced/Master reads behind-head Umschlagen/behead and switches cleanly to the arrival-side Ochs + immediate riposte!
            pendingStrikeTo = null;
            const arriveDef = (playerState.toGuard === 'ochs_right' || playerState.toGuard === 'zwerch_right') ? 'ochs_left' : 'ochs_right';
            if (arriveDef !== curState.currentGuard) ctrl.triggerGuard(arriveDef, { keepHolding: true, inBind: false, defensiveOnly: true });
            pendingStrikeTo = isMaster
              ? (arriveDef === 'ochs_left' ? 'zwerch_right' : 'zwerch_left')
              : (arriveDef === 'ochs_left' ? 'pflug_right' : 'pflug_left');
            pendingStrikeWait = isMaster ? 0.14 : 0.22;
          } else if (!isBreaker) {
            const shouldBlock = isMaster
              ? (reactRoll % 20 !== 19) // 95% exact 4-guard read or active clash counter!
              : (isAdv
                ? (playerCutStreak >= 2 ? (reactRoll % 8 !== 7) : (reactRoll % 6 !== 5))
                : (diff.adaptSpam && playerCutStreak >= 2
                  ? (reactRoll % 4 !== 3)
                  : (diff.defendEveryN > 0 && reactRoll % diff.defendEveryN === 0)));
            if (shouldBlock) {
              pendingStrikeTo = null;
              // Master occasionally answers mid-range diagonal cuts with an active Master-cut counter-clash when stamina is healthy!
              const masterActiveClash = isMaster && !isPflugRising && dist < 2.25 && !rivalRecoveringStamina &&
                rivalStamina >= 28 && curState.mode === 'lever_hold' && (curState.strikeCooldown ?? 0) <= 0.01 &&
                (reactRoll % 4 === 0);
              if (masterActiveClash) {
                const clashTarget = curState.currentGuard === 'ochs_left' ? 'pflug_right'
                  : (curState.currentGuard === 'ochs_right' ? 'pflug_left' : '__thrust__');
                if (clashTarget === '__thrust__') ctrl.triggerThrust({ inBind: false });
                else ctrl.triggerGuard(clashTarget, { keepHolding: true, inBind: false });
                stats.lastBanner = '⚡ [마스터] 검선을 읽어 즉각 맞베기 카운터!';
                stats.bannerTone = 'warn';
              } else {
                // Beginner clumsily picks wrong/delayed guard sometimes; Intermediate/Advanced/Master pick exact defensive guard!
                let defG = defenseGuardForAttack(playerState.transition.attackZone);
                if (isPflugRising && !isBeg) {
                  defG = playerState.fromGuard === 'pflug_right' ? 'pflug_left' : 'pflug_right';
                }
                if (isBeg && reactRoll % 2 === 1) defG = 'ochs_right';
                if (defG !== curState.currentGuard) {
                  ctrl.triggerGuard(defG, { keepHolding: true, inBind: false, defensiveOnly: true });
                }
                if (isMaster) {
                  // Master follows every clean guard read with an instant varied riposte (Zornhau, Behead cross, Pflug->Ochs, or Thrust)!
                  pendingStrikeTo = defG === 'ochs_left' ? (reactRoll % 3 === 0 ? 'zwerch_right' : 'pflug_right')
                    : (defG === 'ochs_right' ? (reactRoll % 3 === 0 ? 'zwerch_left' : 'pflug_left')
                      : (defG === 'pflug_left' ? 'ochs_right' : (defG === 'pflug_right' ? 'ochs_left' : '__thrust__')));
                  pendingStrikeWait = 0.14;
                } else if (isAdv) {
                  // Advanced follows every clean guard read with an immediate riposte (Zornhau or Thrust)!
                  pendingStrikeTo = defG === 'ochs_left' ? 'pflug_right'
                    : (defG === 'ochs_right' ? 'pflug_left' : '__thrust__');
                  pendingStrikeWait = playerCutStreak >= 2 ? 0.22 : 0.28;
                } else if (!isBeg && playerCutStreak >= 2) {
                  pendingStrikeTo = '__thrust__';
                  pendingStrikeWait = 0.30;
                }
              }
            }
          }
        } else if (inBind) {
          // Tactical Winding (Winden) Reward: dominating bind leverage (>= 62%) while actively Winding drains opponent's Guard Poise!
          const pWinding = playerState?.mode === 'lever_move' && playerState?.transition?.kind === 'winden_drag';
          const rWinding = curState.mode === 'lever_move' && curState.transition?.kind === 'winden_drag';
          if (pWinding && (bindState?.leveragePlayer ?? 0.5) >= 0.62) {
            rivalPoise = Math.max(0, rivalPoise - 34 * h);
            if (rivalPoise <= 0) {
              rivalPoise = COMBAT_BALANCE.maxPoise;
              ctrl.applyDeflect('alber', { staggerSec: 0.34, label: '💥 빈덴 지렛대 제압! 가드 개방!', wide: true, blowSide: 1, blowDown: true });
              staggerTimer = Math.max(staggerTimer, 0.34);
              stats.lastBanner = '⚡ 빈덴(검 끌기) 지렛대 압도!! 라이벌 검을 제치고 가드를 열었습니다!';
              stats.bannerTone = 'counter';
            }
          } else if (rWinding && (bindState?.leverageRival ?? 0.5) >= 0.62) {
            playerPoise = Math.max(COMBAT_BALANCE.guardCampFloor, playerPoise - 28 * h);
          }
          bindHoldTimer += h;
          const bindCounterDelay = isBeg
            ? diff.bindCounterSec
            : (isMaster ? diff.bindCounterSec
              : ((diff.adaptSpam && (playerThrustStreak >= 2 || dist < 1.05)) ? 0.26
                : ((diff.adaptSpam && playerCutStreak >= 2) ? 0.40 : diff.bindCounterSec)));
          if (bindHoldTimer >= bindCounterDelay && !rivalRecoveringStamina && rivalStamina >= RIVAL_STAMINA.attackCost && (curState.mode === 'lever_hold' || curState.mode === 'lever_clash')) {
            bindHoldTimer = 0;
            const g = curState.currentGuard;
            const leftSide = g === 'ochs_left' || g === 'zwerch_left' || g === 'pflug_left';
            const rightSide = g === 'ochs_right' || g === 'zwerch_right' || g === 'pflug_right';
            // Master alternates between Winden pressure (when holding strong leverage), opposite-Ochs Umschlagen, and Ochs->Zwerch behead!
            if (isMaster && (bindState?.leverageRival ?? 0.5) >= 0.58 && (aiStep++ % 3 === 0)) {
              const windTarget = g === 'ochs_left' ? 'zwerch_left'
                : (g === 'ochs_right' ? 'zwerch_right' : (leftSide ? 'ochs_left' : 'ochs_right'));
              ctrl.triggerGuard(windTarget, { keepHolding: true, inBind: true });
              stats.lastBanner = '⚠ [마스터] 빈덴 지렛대 압박! 체간이 깎이기 전에 반대 옥스 회전이나 회피로 이탈하세요!';
              stats.bannerTone = 'warn';
            } else if (isMaster && (g === 'ochs_left' || g === 'ochs_right') && (aiStep++ % 2 === 1)) {
              const beheadTarget = g === 'ochs_left' ? 'zwerch_right' : 'zwerch_left';
              ctrl.triggerGuard(beheadTarget, { keepHolding: true, inBind: true });
              stats.lastBanner = '⚠ [마스터] 바인드 이탈 머리 뒤 측정면 참수 반격!';
              stats.bannerTone = 'warn';
            } else if (leftSide) {
              ctrl.triggerGuard('ochs_right', { keepHolding: true, inBind: true });
              stats.lastBanner = isMaster
                ? '⚠ [마스터] 바인드 즉각 머리 뒤 회전 반격(움슐라겐)!'
                : '⚠ 라이벌이 바인드에서 머리 뒤 회전 반격 시도! (반대쪽 옥스 방어 또는 회피!)';
              stats.bannerTone = 'warn';
            } else if (rightSide) {
              ctrl.triggerGuard('ochs_left', { keepHolding: true, inBind: true });
              stats.lastBanner = isMaster
                ? '⚠ [마스터] 바인드 즉각 머리 뒤 회전 반격(움슐라겐)!'
                : '⚠ 라이벌이 바인드에서 머리 뒤 회전 반격 시도! (반대쪽 옥스 방어 또는 회피!)';
              stats.bannerTone = 'warn';
            } else {
              ctrl.triggerGuard('ochs_right', { keepHolding: true, inBind: true });
              stats.lastBanner = '⚠ 라이벌이 바인드에서 머리 뒤 회전 반격 시도! (반대쪽 옥스 방어 또는 회피!)';
              stats.bannerTone = 'warn';
            }
          }
        } else {
          bindHoldTimer = 0;
          if (rivalRecoveringStamina) {
            // Stamina recovery phase: cancel queued offense, hold a defensive guard & catch breath until >= 52%!
            pendingStrikeTo = null;
            if (curState.mode === 'lever_hold' && !isDefensiveGuardId(curState.currentGuard)) {
              ctrl.triggerGuard('ochs_right', { keepHolding: true, inBind: false, defensiveOnly: true });
            }
            stats.lastBanner = `💨 도플갱어 스태미나 회복 중 (${Math.round(rivalStamina)}%) · 방어 자세로 거리 조절 (압박 기회!)`;
            stats.bannerTone = 'counter';
          } else if (pendingStrikeTo) {
            pendingStrikeWait -= h;
            if (pendingStrikeWait <= 0) {
              const tgt = pendingStrikeTo;
              pendingStrikeTo = null;
              if (tgt === '__thrust__') ctrl.triggerThrust({ inBind: false });
              else ctrl.triggerGuard(tgt, { keepHolding: true, inBind: false });
            }
          } else if (curState.mode === 'lever_hold' && aiTimer >= nextActAt && dist < (isMaster ? 3.85 : 2.45)) {
            let pick;
            const pGuard = playerState?.currentGuard ?? '';
            const pExposed = !playerState?.active || pGuard === 'vom_tag' || pGuard === 'alber' || pGuard === 'zwerch_left' || pGuard === 'zwerch_right';
            if (isMaster && dist >= 2.25) {
              // Master exploits mid-to-long measure with explosive Vom Tag 4x binding-circle dash strikes!
              const dashPool = [
                { chamber: 'vom_tag', strike: 'alber',        wait: 0.22, msg: '⚡ [마스터] 중거리 간파! 폼탁 4배 폭발 돌진-서클 샤이텔하우!' },
                { chamber: 'vom_tag', strike: 'pflug_right',  wait: 0.22, msg: '⚡ [마스터] 폼탁 와인딩 4배 돌진 사선 강타!' },
                { chamber: 'vom_tag', strike: 'pflug_left',   wait: 0.22, msg: '⚡ [마스터] 폼탁 와인딩 4배 돌진 반대 사선 강타!' },
                { chamber: 'vom_tag', strike: 'zwerch_right', wait: 0.22, msg: '⚡ [마스터] 폼탁 와인딩 4배 돌진 횡강타!' },
              ];
              pick = dashPool[aiStep++ % dashPool.length];
            } else if (diff.punishStagger && playerState?.mode === 'lever_deflect') {
              pick = isMaster
                ? ((aiStep++ % 2 === 0)
                  ? { chamber: 'vom_tag', strike: 'alber', wait: 0.02, msg: '⚡ [마스터] 경직 포착! 폼탁 폭발 강타 추격!' }
                  : { chamber: 'ochs_left', strike: 'zwerch_right', wait: 0.02, msg: '⚡ [마스터] 경직 포착! 머리 뒤 측정면 참수 추격!' })
                : { chamber: 'ochs_left', strike: 'pflug_right', wait: isAdv ? 0.04 : 0.08, msg: '⚠ 경직 틈 추격타!' };
            } else if (diff.punishCamp && playerGuardCampSec >= diff.campThresholdSec) {
              // Situational counter against specific camped guard (takes priority over generic clinch logic!)
              if (isHighTier && pGuard === 'zwerch_hub') {
                const mod = aiStep++ % (isMaster ? 3 : 2);
                pick = mod === 0
                  ? { chamber: 'alber', strike: 'vom_tag', wait: isMaster ? 0.22 : 0.34, msg: `⚡ ${tierTag} 롱포인트 파훼! 알버→폼탁 올려치기!` }
                  : (mod === 1
                    ? { chamber: 'vom_tag', strike: 'alber', wait: isMaster ? 0.24 : 0.36, msg: `⚡ ${tierTag} 롱포인트 파쇄! 폼탁→알버 4배 돌진 강타!` }
                    : { chamber: 'zwerch_left', strike: 'zwerch_right', wait: 0.22, msg: '⚡ [마스터] 롱포인트 파쇄! 360° 즈버크 회전참!' });
              } else if (isHighTier && (pGuard === 'ochs_left' || pGuard === 'ochs_right')) {
                const mod = aiStep++ % (isMaster ? 3 : 2);
                pick = mod === 0
                  ? { chamber: 'pflug_right', strike: 'ochs_left', wait: isMaster ? 0.20 : 0.32, msg: `⚡ ${tierTag} 옥스 파훼! 플루크→옥스 올려치기!` }
                  : (mod === 1
                    ? { chamber: 'zwerch_left', strike: 'zwerch_right', wait: isMaster ? 0.22 : 0.34, msg: `⚡ ${tierTag} 옥스 파쇄! 360° 즈버크 회전참 브레이커!` }
                    : { chamber: pGuard === 'ochs_left' ? 'ochs_left' : 'ochs_right', strike: pGuard === 'ochs_left' ? 'zwerch_right' : 'zwerch_left', wait: 0.20, msg: '⚡ [마스터] 옥스 사각 공략! 머리 뒤 측정면 목 참수!' });
              } else if (isHighTier && (pGuard === 'pflug_left' || pGuard === 'pflug_right')) {
                pick = (isMaster && aiStep++ % 2 === 1)
                  ? { chamber: 'vom_tag', strike: 'pflug_right', wait: 0.22, msg: '⚡ [마스터] 플루크 상단 파쇄! 폼탁 돌진 강타!' }
                  : { chamber: 'ochs_left', strike: 'pflug_right', wait: isMaster ? 0.20 : 0.32, msg: `⚡ ${tierTag} 플루크 상단 허점 공략 존하우!` };
              } else {
                const antiCamp = [
                  { chamber: 'vom_tag',      strike: 'alber',        wait: 0.48 * diff.waitScale, msg: '⚠ 방어 캠핑 파훼! 폼탁→알버 강타 예고 (빠른 찌르기 인터럽트 또는 회피!)' },
                  { chamber: 'zwerch_left',  strike: 'zwerch_right', wait: 0.46 * diff.waitScale, msg: '⚠ 방어 캠핑 파훼! 좌→우 즈버크 횡참 예고 (찌르기 인터럽트 또는 회피!)' },
                  { chamber: 'pflug_right',  strike: 'ochs_left',    wait: 0.44 * diff.waitScale, msg: '⚠ 옥스 파훼! 플루크→옥스 올려치기 예고 (좌 플루크로 방어!)' },
                ];
                pick = antiCamp[aiStep++ % antiCamp.length];
              }
            } else if (!isBeg && dist < 1.18) {
              // Avoid thrusting straight into Front Zwerch Hub!
              const closeMod = aiStep++ % (isMaster ? 3 : 2);
              pick = (closeMod === 0 && pGuard !== 'zwerch_hub')
                ? { chamber: 'pflug_right', strike: '__thrust__', wait: 0.24 * diff.waitScale, msg: '⚠ 초근접 저지 찌르기 예고! (중앙 즈바크·플루크 방어 또는 회피!)' }
                : (closeMod === 2
                  ? { chamber: 'zwerch_right', strike: 'zwerch_left', wait: 0.20, msg: '⚡ [마스터] 초근접 360° 즈버크 회전참 이탈!' }
                  : { chamber: 'zwerch_left', strike: 'zwerch_right', wait: 0.36 * diff.waitScale, msg: '⚠ 근접 이탈 360° 즈버크 회전참 예고! (빠른 찌르기로 인터럽트 가능!)' });
            } else if (isHighTier && pExposed && dist < 2.25 && (isMaster || aiStep % 2 === 0)) {
              // High-tier immediately exploits exposed attack-only stances or idle posture!
              const expMod = aiStep++ % (isMaster ? 4 : 2);
              pick = expMod === 0
                ? { chamber: 'ochs_left', strike: 'pflug_right', wait: isMaster ? 0.16 : 0.26, msg: `⚡ ${tierTag} 빈틈 포착! 고속 존하우 직격!` }
                : (expMod === 1
                  ? { chamber: 'pflug_right', strike: '__thrust__', wait: isMaster ? 0.14 : 0.22, msg: `⚡ ${tierTag} 무방비 빈틈 즉각 찌르기!` }
                  : (expMod === 2
                    ? { chamber: 'zwerch_left', strike: 'zwerch_right', wait: 0.18, msg: '⚡ [마스터] 빈틈 포착! 360° 즈버크 회전참!' }
                    : { chamber: 'ochs_right', strike: 'zwerch_left', wait: 0.18, msg: '⚡ [마스터] 빈틈 포착! 머리 뒤 측정면 목 참수!' }));
            } else if (isBeg) {
              // Beginner: simple, readable, telegraphed basic cuts & thrusts
              const begScript = [
                { chamber: 'ochs_left',   strike: 'pflug_right', wait: 0.78, msg: '⚔ [초급] 라이벌 우상단 사선 베기 예고 → 우 옥스로 막아보세요!' },
                { chamber: 'vom_tag',     strike: 'alber',       wait: 0.88, msg: '⚔ [초급] 라이벌 폼탁 내려찍기 예고 → 찌르기나 회피로 대응!' },
                { chamber: 'ochs_right',  strike: 'pflug_left',  wait: 0.78, msg: '⚔ [초급] 라이벌 좌상단 사선 베기 예고 → 좌 옥스로 막아보세요!' },
                { chamber: 'pflug_right', strike: '__thrust__',  wait: 0.74, msg: '⚔ [초급] 라이벌 정면 찌르기 예고 → 중앙 즈바크·좌 플루크 방어!' },
              ];
              pick = begScript[aiStep++ % begScript.length];
            } else if (isMaster) {
              // Master reads every live stance and seamlessly chains full Liechtenauer + expressive arsenal!
              if (pGuard === 'zwerch_hub') {
                const m = aiStep++ % 3;
                pick = m === 0
                  ? { chamber: 'alber', strike: 'vom_tag', wait: 0.20, msg: '⚡ [마스터] 롱포인트 간파 → 알버→폼탁 올려치기!' }
                  : (m === 1
                    ? { chamber: 'vom_tag', strike: 'alber', wait: 0.22, msg: '⚡ [마스터] 롱포인트 간파 → 폼탁 4배 돌진 강타!' }
                    : { chamber: 'zwerch_left', strike: 'zwerch_right', wait: 0.20, msg: '⚡ [마스터] 롱포인트 파쇄 → 360° 즈버크 회전참!' });
              } else if (pGuard === 'ochs_left' || pGuard === 'ochs_right') {
                const m = aiStep++ % 3;
                pick = m === 0
                  ? { chamber: 'pflug_right', strike: 'ochs_left', wait: 0.18, msg: '⚡ [마스터] 옥스 간파 → 플루크→옥스 하단 올려치기!' }
                  : (m === 1
                    ? { chamber: 'ochs_left', strike: 'zwerch_right', wait: 0.18, msg: '⚡ [마스터] 옥스 사각 돌파 → 머리 뒤 측정면 목 참수!' }
                    : { chamber: 'zwerch_right', strike: 'zwerch_left', wait: 0.20, msg: '⚡ [마스터] 옥스 파쇄 → 360° 역회전 즈버크참!' });
              } else if (pGuard === 'pflug_left' || pGuard === 'pflug_right') {
                const m = aiStep++ % 3;
                pick = m === 0
                  ? { chamber: 'ochs_left', strike: 'pflug_right', wait: 0.18, msg: '⚡ [마스터] 플루크 상단 빈틈 고속 존하우!' }
                  : (m === 1
                    ? { chamber: 'ochs_right', strike: 'zwerch_left', wait: 0.18, msg: '⚡ [마스터] 플루크 상단 압박 → 측정면 목 참수!' }
                    : { chamber: 'vom_tag', strike: 'pflug_left', wait: 0.20, msg: '⚡ [마스터] 플루크 돌파 → 폼탁 돌진 사선 강타!' });
              } else {
                const masterScript = [
                  { chamber: 'ochs_left',    strike: 'pflug_right',  wait: 0.18, msg: '⚡ [마스터] 방어 겸비 고속 존하우!' },
                  { chamber: 'zwerch_left',  strike: 'zwerch_right', wait: 0.20, msg: '⚡ [마스터] 360° 즈버크 회전참!' },
                  { chamber: 'pflug_right',  strike: '__thrust__',   wait: 0.16, msg: '⚡ [마스터] 플루크 고속 정중앙 찌르기!' },
                  { chamber: 'ochs_right',   strike: 'zwerch_left',  wait: 0.18, msg: '⚡ [마스터] 머리 뒤 측정면 목 참수!' },
                  { chamber: 'vom_tag',      strike: 'alber',        wait: 0.20, msg: '⚡ [마스터] 폼탁 바인딩 4배 돌진-서클 강타!' },
                  { chamber: 'pflug_left',   strike: 'ochs_right',   wait: 0.18, msg: '⚡ [마스터] 플루크→옥스 기습 올려치기!' },
                ];
                pick = masterScript[aiStep++ % masterScript.length];
              }
            } else if (isAdv) {
              // Advanced always reads the opponent's live guard and picks the exact Liechtenauer counter-line!
              if (pGuard === 'zwerch_hub') {
                pick = (aiStep++ % 2 === 0)
                  ? { chamber: 'alber', strike: 'vom_tag', wait: 0.30, msg: '⚡ [고급] 정면 즈바크 포착 → 알버→폼탁 올려치기!' }
                  : { chamber: 'vom_tag', strike: 'alber', wait: 0.32, msg: '⚡ [고급] 정면 즈바크 포착 → 폼탁→알버 가드 브레이크!' };
              } else if (pGuard === 'ochs_left' || pGuard === 'ochs_right') {
                pick = (aiStep++ % 2 === 0)
                  ? { chamber: 'pflug_right', strike: 'ochs_left', wait: 0.28, msg: '⚡ [고급] 옥스 상단 방어 포착 → 플루크→옥스 하단 올려치기!' }
                  : { chamber: 'ochs_right', strike: 'pflug_left', wait: 0.28, msg: '⚡ [고급] 반대편 사선 압박 존하우!' };
              } else if (pGuard === 'pflug_left' || pGuard === 'pflug_right') {
                pick = (aiStep++ % 2 === 0)
                  ? { chamber: 'ochs_left', strike: 'pflug_right', wait: 0.28, msg: '⚡ [고급] 플루크 하단 방어 포착 → 상단 사선 존하우!' }
                  : { chamber: 'ochs_right', strike: 'pflug_left', wait: 0.28, msg: '⚡ [고급] 플루크 상단 빈틈 존하우 직격!' };
              } else {
                const advScript = [
                  { chamber: 'ochs_left',   strike: 'pflug_right', wait: 0.28, msg: '⚡ [고급] 방어 겸비 상단 존하우!' },
                  { chamber: 'pflug_right', strike: '__thrust__',  wait: 0.24, msg: '⚡ [고급] 플루크 고속 정중앙 찌르기!' },
                  { chamber: 'ochs_right',  strike: 'pflug_left',  wait: 0.28, msg: '⚡ [고급] 방어 겸비 반대 사선 존하우!' },
                  { chamber: 'pflug_right', strike: 'ochs_left',   wait: 0.28, msg: '⚡ [고급] 플루크→옥스 기습 올려치기!' },
                ];
                pick = advScript[aiStep++ % advScript.length];
              }
            } else {
              const script = [
                { chamber: 'ochs_left',    strike: 'pflug_right',  wait: 0.50 * diff.waitScale, msg: '⚠ 라이벌 우상단 사선 존하우 예고! → 우 옥스 방어 또는 찌르기!' },
                { chamber: 'vom_tag',      strike: 'alber',        wait: 0.56 * diff.waitScale, msg: '⚠ 라이벌 폼탁→알버 강타 예고! (방어 시 검 날아감 → 빠른 찌르기·회피!)' },
                { chamber: 'pflug_right',  strike: 'ochs_left',    wait: 0.50 * diff.waitScale, msg: '⚠ 라이벌 플루크→옥스 올려치기 예고! (옥스 불가 → 좌 플루크 방어!)' },
                { chamber: 'zwerch_left',  strike: 'zwerch_right', wait: 0.52 * diff.waitScale, msg: '⚠ 라이벌 좌→우 즈버크 횡참 예고! (찌르기 인터럽트·회피로 반격!)' },
                { chamber: 'alber',        strike: 'vom_tag',      wait: 0.48 * diff.waitScale, msg: '⚠ 라이벌 알버→폼탁 올려치기 예고! (중앙 즈바크 주의 → 플루크 방어!)' },
                { chamber: 'pflug_right',  strike: '__thrust__',   wait: 0.46 * diff.waitScale, msg: '⚠ 라이벌 찌르기 예고! → 중앙 즈바크 또는 좌 플루크로 방어!' },
              ];
              pick = script[aiStep++ % script.length];
            }
            ctrl.triggerGuard(pick.chamber, { keepHolding: true, inBind: false });
            pendingStrikeTo = pick.strike;
            pendingStrikeWait = pick.wait;
            const fastFollow = diff.punishCamp && (playerGuardCampSec >= diff.campThresholdSec || dist < 1.18);
            nextActAt = aiTimer + (fastFollow ? diff.actIntervalSec * 0.78 : diff.actIntervalSec);
            stats.lastBanner = pick.msg;
            stats.bannerTone = isBeg ? 'normal' : 'warn';
          }
        }
      }
    }

    // 2. Step Rival's LeverController (same state machine as player!)
    const rState = ctrl.step(h, { inBind });

    // 3. Rival footwork scaled by difficulty (Novice closes in for 1-2 tap attacks; Intermediate/Advanced control measure!)
    const diffFoot = RIVAL_DIFFICULTIES[difficulty];
    const prevX = pos.x, prevZ = pos.z;
    let rStepFwd = rState.stepDeltaFwd;
    if (rState.transition?.stopAtEnemy && rStepFwd > 1e-4) {
      const fwdProj = toPX * rFwdX + toPZ * rFwdZ;
      if (fwdProj > 0.15) {
        rStepFwd = Math.min(rStepFwd, Math.max(0, fwdProj - 1.35));
      }
    }
    let dx = rFwdX * rStepFwd + rRightX * rState.stepDeltaRight;
    let dz = rFwdZ * rStepFwd + rRightZ * rState.stepDeltaRight;

    // Close-clinch hold window (0.60s): prevents Rival from moonwalking instantly out of 0.88m wrestling range
    // during the 0.40s mobile 1-thumb transition from lever -> Wrestle button!
    if (dist <= 0.98) {
      if (!wasInClinch) { wasInClinch = true; clinchGraceTimer = 0.60; }
      else if (clinchGraceTimer > 0) clinchGraceTimer = Math.max(0, clinchGraceTimer - h);
    } else if (dist > 1.15) {
      wasInClinch = false;
      clinchGraceTimer = 0;
    }

    const baseIdealDist = inBind ? 1.34 : (aiMode === 'bind_drill' ? 1.38 : diffFoot.idealDist);
    // Step back slightly to recover breath when stamina is exhausted!
    const idealDist = rivalRecoveringStamina && !inBind ? Math.max(baseIdealDist + 0.65, 2.35) : baseIdealDist;
    const playerStriking = playerState?.mode === 'lever_move' && !!playerState?.transition?.isStrike;
    const rivalBusy = (rState.mode === 'lever_move' && rState.transition?.isStrike) || rState.tapAttack;
    let walkFwdCmd = 0;
    if (staggerTimer <= 0 && !rivalBusy) {
      if (dist > idealDist + 0.12) walkFwdCmd = clamp((dist - idealDist) * 1.7, 0, 1);
      else if ((diffFoot.backpedalClinch || rivalRecoveringStamina) && !playerStriking && !inBind && clinchGraceTimer <= 0 && dist < idealDist - 0.18) {
        const clinchUrgency = dist < 1.25 ? 1.55 : 1.25;
        walkFwdCmd = -clamp((idealDist - dist) * clinchUrgency, 0, 0.85);
      }
      const fwdSpd = inBind ? 2.6 : (difficulty === 'master' ? 2.75 : (difficulty === 'advanced' ? 2.55 : (difficulty === 'novice' ? 2.15 : 2.35)));
      const spd = walkFwdCmd < 0 ? Math.min(fwdSpd, 1.35) : fwdSpd;
      dx += rFwdX * walkFwdCmd * spd * h;
      dz += rFwdZ * walkFwdCmd * spd * h;
    }

    // Smooth impact knockback velocity decay (tactile pushback on clashes, hits, and parries!)
    if (Math.hypot(rivalKnockX, rivalKnockZ) > 0.02) {
      dx += rivalKnockX * h;
      dz += rivalKnockZ * h;
      const decay = Math.exp(-9.5 * h);
      rivalKnockX *= decay;
      rivalKnockZ *= decay;
    } else {
      rivalKnockX = 0;
      rivalKnockZ = 0;
    }

    pos.x = clamp(pos.x + dx, -14, 14);
    pos.z = clamp(pos.z + dz, -14, 14);
    // Keep personal space at true body-to-body chest contact (~0.72m), tightening to 0.54m during a live
    // shoulder-to-belly tackle drive so player's left shoulder physically rams into rival's midsection!
    const playerWrestlingDrive = playerState?.mode === 'lever_move' &&
      playerState?.transition?.arcStyle === 'wrestle_throw' && (playerState?.phase ?? 1) < 0.45;
    const minSep = playerWrestlingDrive ? 0.54 : 0.72;
    const sepX = pos.x - playerPos.x, sepZ = pos.z - playerPos.z;
    const sepD = Math.hypot(sepX, sepZ);
    if (sepD < minSep && sepD > 1e-4) {
      pos.x = playerPos.x + (sepX / sepD) * minSep;
      pos.z = playerPos.z + (sepZ / sepD) * minSep;
    }

    // Procedural walking gait synced to rival's actual ground movement
    const moved = Math.hypot(pos.x - prevX, pos.z - prevZ);
    const walking = Math.abs(walkFwdCmd) > 0.08 && !(rState.mode === 'lever_move' && rState.transition?.isStrike);
    walkState.blend += ((walking ? Math.abs(walkFwdCmd) : 0) - walkState.blend) * (1 - Math.exp(-12 * h));
    if (walkState.blend > 0.01 && moved > 1e-5) {
      walkState.mode = 'walk_fb';
      walkState.stride = 0.34;
      walkState.phase = (walkState.phase + moved / (4 * 0.34)) % 1;
      walkState.localFwd = walkFwdCmd >= 0 ? 1 : -1;
      walkState.localRight = 0;
    }

    return rState;
  }

  // Evaluate HARD BLADE-VS-BLADE CLASH / STRICT 4-GUARD PARRY FIRST, then open-body hits!
  //   - ONLY Ochs (Left 12~9, Right 12~3) and Pflug (Left 9~6, Right 3~6) defend matching quadrant cuts & thrusts!
  //   - Vom Tag, Alber, Left/Right Zwerch are ATTACK-ONLY (`defends: []`) — passive stance does NOT block!
  //   - Whenever a strike is blocked by a defensive guard OR clashes blade-to-blade with an opposing strike,
  //     the blocked sword is IMMEDIATELY arrested (`arrestIntoClash`) and locked into a non-penetrating steel bind!
  const exchangeOut = { hitstopSec: 0, sparkPos: null, isBindSpark: false, clashed: false, deflected: false, wideDeflect: false, perfectParry: false, parryKind: null, hitZone: null, playerPushBack: 0 };
  const sparkPt = new Vector3();
  const vHeadA = new Vector3(), vHeadB = new Vector3();

  // Returns 'head' | 'armor' | null (checks Head/Neck capsule 1.22..1.66m first, then Plate Armor torso 0.48..1.20m!)
  function checkBladeHitsActor(prevG, prevT, curG, curT, targetPos) {
    vHeadA.set(targetPos.x, targetPos.y + 1.22, targetPos.z);
    vHeadB.set(targetPos.x, targetPos.y + 1.66, targetPos.z);
    vCapA.set(targetPos.x, targetPos.y + 0.48, targetPos.z);
    vCapB.set(targetPos.x, targetPos.y + 1.20, targetPos.z);
    let hitArmor = false;
    for (let s = 0; s <= 4; s++) {
      const u = s / 4;
      vG.set(prevG.x + (curG.x - prevG.x) * u, prevG.y + (curG.y - prevG.y) * u, prevG.z + (curG.z - prevG.z) * u);
      vT.set(prevT.x + (curT.x - prevT.x) * u, prevT.y + (curT.y - prevT.y) * u, prevT.z + (curT.z - prevT.z) * u);
      if (segmentToSegmentDistance(vG, vT, vHeadA, vHeadB) < 0.26) {
        sparkPt.set((vG.x + vT.x) * 0.5, (vG.y + vT.y) * 0.5, (vG.z + vT.z) * 0.5);
        return 'head';
      }
      if (!hitArmor && segmentToSegmentDistance(vG, vT, vCapA, vCapB) < 0.28) {
        sparkPt.set((vG.x + vT.x) * 0.5, (vG.y + vT.y) * 0.5, (vG.z + vT.z) * 0.5);
        hitArmor = true;
      }
    }
    return hitArmor ? 'armor' : null;
  }

  // Authentic Balanced Medieval Damage Scale (100 HP total):
  //   - Cut (optimal measure >= 1.05m): Head 30 DMG / Plate Armor 9 DMG
  //   - Thrust (fast utility / interrupt): Head 18 DMG / Plate Armor 8 DMG
  //   - Cramped Clinch Cut (< 1.05m, non-thrust): 55% power (Head 16 / Armor 5) -> prevents clinch cut spam!
  //   - Counter-Interrupt vs slow Guard Breaker/Umschlagen windup: +8 DMG bonus!
  //   - Passive live-blade contact: Head 3 DMG / Plate Armor 1 DMG (blocked by active guard & idle mid-range!)
  function computeZoneDamage(hitZone, { isStrike = true, isThrust = false, actorDist = 1.6, isCounterInterrupt = false } = {}) {
    if (!isStrike) return hitZone === 'head' ? COMBAT_BALANCE.passiveHeadDmg : COMBAT_BALANCE.passiveArmorDmg;
    const base = isThrust
      ? (hitZone === 'head' ? COMBAT_BALANCE.thrustHeadDmg : COMBAT_BALANCE.thrustArmorDmg)
      : (hitZone === 'head' ? COMBAT_BALANCE.cutHeadDmg : COMBAT_BALANCE.cutArmorDmg);
    const cramped = !isThrust && actorDist < COMBAT_BALANCE.optimalMeasureMinM;
    const scaled = cramped ? Math.max(3, Math.round(base * COMBAT_BALANCE.clinchCutDmgScale)) : base;
    return scaled + (isCounterInterrupt ? COMBAT_BALANCE.counterInterruptBonus : 0);
  }

  function resolveExchange({ playerCtrl = null, playerState, playerMetrics, playerPos, rivalMetrics, bindPhysics, playerInvuln = false }) {
    exchangeOut.hitstopSec = 0;
    exchangeOut.sparkPos = null;
    exchangeOut.isBindSpark = false;
    exchangeOut.clashed = false;
    exchangeOut.deflected = false;
    exchangeOut.wideDeflect = false;
    exchangeOut.perfectParry = false;
    exchangeOut.parryKind = null;
    exchangeOut.hitZone = null;
    exchangeOut.playerPushBack = 0;
    if (playerLife.state !== 'alive' || rivalLife.state !== 'alive') return exchangeOut;
    const rState = ctrl.state;

    const pCanUpgradeHead = playerState.activeCut && !playerState.tapAttack &&
      playerState.transition?.arcStyle !== 'thrust' &&
      playerState.strikeId === lastPlayerStrikeResolved && lastPlayerStrikeZone === 'armor';
    const rCanUpgradeHead = rState.activeCut && rState.transition?.arcStyle !== 'thrust' &&
      rState.strikeId === lastRivalStrikeResolved && lastRivalStrikeZone === 'armor';
    const pAttackActive = (playerState.activeCut || (playerState.tapAttack && playerState.tapActiveHit))
      && (playerState.strikeId !== lastPlayerStrikeResolved || pCanUpgradeHead);
    const rAttackActive = (rState.activeCut || (rState.tapAttack && rState.tapActiveHit))
      && (rState.strikeId !== lastRivalStrikeResolved || rCanUpgradeHead);

    // Continuous 5-substep swept blade-vs-blade proximity check (prevents high-speed tunneling!)
    const swept = detectSweptBladeClash(
      playerMetrics.prevGuardWorld, playerMetrics.prevTipWorld, playerMetrics.guardWorld, playerMetrics.tipWorld,
      rivalMetrics.prevGuardWorld, rivalMetrics.prevTipWorld, rivalMetrics.guardWorld, rivalMetrics.tipWorld,
      0.175
    );

    // 0. MUTUAL SIMULTANEOUS STRIKE CLASH (two attacking blades collide mid-air -> BOTH arrest & bind!)
    if (pAttackActive && rAttackActive && swept.hit) {
      lastPlayerStrikeResolved = playerState.strikeId;
      lastRivalStrikeResolved = rState.strikeId;
      if (rState.tapAttack || playerState.tapAttack) {
        if (rState.tapAttack) { ctrl.cancelForDodge(); staggerTimer = Math.max(staggerTimer, 0.36); }
        else ctrl.arrestIntoClash(0.05);
        if (!playerState.tapAttack) playerCtrl?.arrestIntoClash(0.05);
        stats.playerBlocks++;
        stats.rivalBlocks++;
        exchangeOut.hitstopSec = 0.07;
        exchangeOut.sparkPos = swept.contactPoint;
        exchangeOut.clashed = true;
        exchangeOut.playerPushBack = 0.16;
        pushRivalAway(playerPos, 2.4);
        rivalFlinch = Math.max(rivalFlinch, 0.22);
        stats.lastBanner = '⚔ 쨍!! 일반공격과 검격이 공중 충돌해 서로 튕겨났습니다!';
        stats.bannerTone = 'bind';
        return exchangeOut;
      }
      playerCtrl?.arrestIntoClash(0.05);
      ctrl.arrestIntoClash(0.05);
      bindPhysics.forceBind(playerMetrics.guardWorld, playerMetrics.tipWorld, rivalMetrics.guardWorld, rivalMetrics.tipWorld);
      stats.playerBlocks++;
      stats.rivalBlocks++;
      exchangeOut.hitstopSec = 0.085;
      exchangeOut.sparkPos = bindPhysics.state.contactWorld;
      exchangeOut.isBindSpark = true;
      exchangeOut.clashed = true;
      exchangeOut.playerPushBack = 0.14;
      pushRivalAway(playerPos, 2.0);
      stats.lastBanner = '⚔ 쨍!! 동시 공격 강철 충돌 → 진검 바인드! (인접 끌기 또는 머리 뒤 회전 반격!)';
      stats.bannerTone = 'bind';
      return exchangeOut;
    }

    // 1. Player strike vs Rival (using full martial matchup matrix!)
    if (pAttackActive) {
      const isUmschlag = !playerState.tapAttack && (
        playerState.transition?.arcStyle === 'behind_head' ||
        playerState.transition?.arcStyle === 'behind_head_behead'
      );
      const rivalGuardMeta = GUARDS[rState.currentGuard];
      const hitZone = checkBladeHitsActor(
        playerMetrics.prevGuardWorld, playerMetrics.prevTipWorld,
        playerMetrics.guardWorld, playerMetrics.tipWorld, pos
      );

      const actorDist = Vector3.Distance(playerPos, pos);
      const rivalWindupBreakable = rState.mode === 'lever_move' && !!rState.transition?.interruptible &&
        rState.phase < (rState.transition.activeWindow?.[0] ?? 0.34);
      const rivalCanDefend = rState.active && rState.mode !== 'lever_deflect' && !rivalWindupBreakable;
      const matchup = rivalCanDefend
        ? evaluateGuardMatchup(
            rState.currentGuard,
            playerState.tapAttack ? 'zwerch_hub' : playerState.fromGuard,
            playerState.tapAttack ? 'pflug_left' : playerState.toGuard,
            playerState.tapAttack ? { kind: 'tap', attackZone: 'high_right' } : playerState.transition
          )
        : { outcome: 'bypass', deflectToGuard: null, staggerSec: 0, reason: rivalWindupBreakable ? 'counter_interrupt' : (rState.mode === 'lever_deflect' ? 'staggered_open' : 'unarmed') };

      const bladesEngage = swept.dist <= COMBAT_BALANCE.bladeDefendEngageM || !!hitZone;

      if (pCanUpgradeHead) {
        // Same-strike Armor -> Head upgrade (e.g. rising Alber->VomTag / Unterhau sweeping past chest into jaw/head!)
        if (hitZone === 'head') {
          const isCounterInt = matchup.reason === 'counter_interrupt';
          const fullHeadDmg = computeZoneDamage('head', { isStrike: true, isThrust: false, actorDist, isCounterInterrupt: isCounterInt });
          const delta = Math.max(0, fullHeadDmg - lastPlayerStrikeDmg);
          if (delta > 0) {
            rivalHp = Math.max(0, rivalHp - delta);
            lastPlayerStrikeDmg = fullHeadDmg;
          }
          lastPlayerStrikeZone = 'head';
          staggerTimer = Math.max(staggerTimer, 0.40);
          pushRivalAway(playerPos, 4.2);
          rivalFlinch = Math.max(rivalFlinch, 0.34);
          exchangeOut.hitstopSec = 0.085;
          exchangeOut.sparkPos = sparkPt;
          exchangeOut.hitZone = 'head';
          stats.lastBanner = `🎯 머리 직격!! ${playerState.transition?.label ?? '검격'} · ${fullHeadDmg} DMG (라이벌 HP ${rivalHp})`;
          stats.bannerTone = 'hit';
          if (rivalHp <= 0) triggerKnockdown('rival', bindPhysics);
        }
      } else if (matchup.outcome === 'deflect_wide' && bladesEngage) {
        // Vom Tag -> Alber OR Zwerch <-> Zwerch guard breaker: blasts Rival's blade WIDE away + 0.30s stagger!
        lastPlayerStrikeResolved = playerState.strikeId;
        lastPlayerStrikeZone = 'blocked';
        playerContactCd = 0.55;
        bindPhysics.releaseBind(0.45);
        ctrl.applyDeflect(matchup.deflectToGuard, {
          staggerSec: matchup.staggerSec,
          label: '💥 검 크게 날아감 (0.3초 경직!)',
          wide: true,
          blowSide: matchup.blowSide ?? 1,
          blowDown: !!matchup.blowDown,
        });
        // Frame advantage reward: landing a Guard Break shortens attacker's post-swing cooldown to capitalize on the 0.30s stagger!
        playerCtrl?.shortenRecoveryForBreak?.(0.10);
        staggerTimer = Math.max(staggerTimer, matchup.staggerSec);
        pushRivalAway(playerPos, 4.4);
        rivalFlinch = Math.max(rivalFlinch, 0.30);
        exchangeOut.hitstopSec = 0.09;
        exchangeOut.sparkPos = swept.contactPoint;
        exchangeOut.deflected = true;
        exchangeOut.wideDeflect = true;
        const atkName = matchup.reason === 'zwerch_cross_blows_blade' ? '즈버크 횡참' : '폼탁→알버 강타';
        stats.lastBanner = `💥 ${atkName} 가드 브레이크!! 라이벌 검이 크게 날아가며 0.3초 경직! (열린 틈 추격타!)`;
        stats.bannerTone = 'counter';
      } else if (matchup.outcome === 'deflect_up_vom_tag' && bladesEngage) {
        // Alber -> Vom Tag rising strike lifts Rival's Front Zwerch blade UP into Vom Tag + stagger!
        lastPlayerStrikeResolved = playerState.strikeId;
        lastPlayerStrikeZone = 'blocked';
        playerContactCd = 0.55;
        bindPhysics.releaseBind(0.45);
        ctrl.applyDeflect('vom_tag', { staggerSec: matchup.staggerSec, label: '검 위로 튕겨남 → 폼탁 경직!' });
        staggerTimer = Math.max(staggerTimer, matchup.staggerSec);
        pushRivalAway(playerPos, 3.6);
        rivalFlinch = Math.max(rivalFlinch, 0.26);
        exchangeOut.hitstopSec = 0.085;
        exchangeOut.sparkPos = swept.contactPoint;
        exchangeOut.deflected = true;
        stats.lastBanner = '⚡ 올려치기 튕겨냄!! 라이벌 정면 즈바크 검을 위로 튕겨 폼탁 경직 상태로 열었습니다!';
        stats.bannerTone = 'counter';
      } else if (matchup.outcome === 'deflect_heavy' && bladesEngage) {
        // Vom Tag -> Alber/Pflug heavy cleave knocks Rival's blade aside in the impact direction + stagger!
        lastPlayerStrikeResolved = playerState.strikeId;
        lastPlayerStrikeZone = 'blocked';
        playerContactCd = 0.55;
        bindPhysics.releaseBind(0.45);
        ctrl.applyDeflect(matchup.deflectToGuard, { staggerSec: matchup.staggerSec, label: '강타에 검 튕겨남 (경직!)' });
        staggerTimer = Math.max(staggerTimer, matchup.staggerSec);
        pushRivalAway(playerPos, 3.8);
        rivalFlinch = Math.max(rivalFlinch, 0.28);
        exchangeOut.hitstopSec = 0.085;
        exchangeOut.sparkPos = swept.contactPoint;
        exchangeOut.deflected = true;
        stats.lastBanner = `💥 폼탁 강타 검 튕겨냄!! 라이벌 검이 ${GUARDS[matchup.deflectToGuard]?.short ?? '측면'} 방향으로 튕기며 경직!`;
        stats.bannerTone = 'counter';
      } else if (matchup.outcome === 'defend' && bladesEngage) {
        // Clean steel defense -> costs defender Guard Poise! If Poise breaks -> Guard Collapse (wide deflect)!
        // Blocking a committed Thrust ALSO taxes the attacker's poise & extends recovery!
        lastPlayerStrikeResolved = playerState.strikeId;
        lastPlayerStrikeZone = 'blocked';
        const isPlayerThrust = !playerState.tapAttack && playerState.transition?.arcStyle === 'thrust';
        const poiseCost = playerState.tapAttack ? 18 : (playerState.transition?.poiseDamage ?? 26);
        rivalPoise = Math.max(0, rivalPoise - poiseCost);
        rivalStamina = Math.max(0, rivalStamina - RIVAL_STAMINA.blockCost);
        rivalStaminaDelay = Math.max(rivalStaminaDelay, 0.45);
        if (rivalStamina <= RIVAL_STAMINA.recoverEnter) rivalRecoveringStamina = true;
        if (isPlayerThrust) playerPoise = Math.max(0, playerPoise - COMBAT_BALANCE.thrustBlockedPoisePenalty);
        if (rivalPoise <= 0 || rivalStamina <= 0) {
          rivalPoise = COMBAT_BALANCE.maxPoise;
          bindPhysics.releaseBind(0.45);
          ctrl.applyDeflect('alber', {
            staggerSec: COMBAT_BALANCE.poiseBreakStaggerSec,
            label: '💥 체간 붕괴! 가드 파쇄!',
            wide: true, blowSide: 1, blowDown: true, blowBack: true,
          });
          staggerTimer = Math.max(staggerTimer, COMBAT_BALANCE.poiseBreakStaggerSec);
          pushRivalAway(playerPos, 4.8);
          rivalFlinch = Math.max(rivalFlinch, 0.34);
          exchangeOut.hitstopSec = 0.095;
          exchangeOut.sparkPos = swept.contactPoint;
          exchangeOut.deflected = true;
          exchangeOut.wideDeflect = true;
          stats.lastBanner = '💥 라이벌 가드 안정도(체간) 붕괴!! 검이 크게 날아가며 0.35초 경직!';
          stats.bannerTone = 'counter';
        } else {
          playerCtrl?.arrestIntoClash(0.05, isPlayerThrust ? 0.44 : 0);
          bindPhysics.forceBind(playerMetrics.guardWorld, playerMetrics.tipWorld, rivalMetrics.guardWorld, rivalMetrics.tipWorld);
          stats.rivalBlocks++;
          pushRivalAway(playerPos, 2.0);
          exchangeOut.playerPushBack = 0.14;
          exchangeOut.hitstopSec = 0.08;
          exchangeOut.sparkPos = bindPhysics.state.contactWorld;
          exchangeOut.isBindSpark = true;
          exchangeOut.clashed = true;
          stats.lastBanner = isPlayerThrust
            ? `🧲 쨍! 라이벌 ${rivalGuardMeta?.short} 찌르기 방어! (내 체간 -${COMBAT_BALANCE.thrustBlockedPoisePenalty}% · 반격 주의!)`
            : `🧲 쨍! 라이벌 ${rivalGuardMeta?.short} 방어 (체간 ${Math.round(rivalPoise)}%) → 강철 바인드!`;
          stats.bannerTone = 'bind';
        }
      } else if (hitZone) {
        lastPlayerStrikeResolved = playerState.strikeId;
        lastPlayerStrikeZone = hitZone;
        playerContactCd = COMBAT_BALANCE.passiveContactCdSec;
        stats.playerHits++;
        if (isUmschlag) stats.umschlagenHits++;
        const isThrust = !playerState.tapAttack && playerState.transition?.arcStyle === 'thrust';
        const isCounterInt = matchup.reason === 'counter_interrupt';
        const baseDmg = computeZoneDamage(hitZone, { isStrike: true, isThrust, actorDist, isCounterInterrupt: isCounterInt });
        const riposteActive = playerRiposteWindow > 0;
        if (riposteActive) playerRiposteWindow = 0;
        const dmg = riposteActive ? Math.round(baseDmg * 1.50) : baseDmg;
        lastPlayerStrikeDmg = dmg;
        rivalHp = Math.max(0, rivalHp - dmg);
        staggerTimer = isCounterInt ? 0.36 : (hitZone === 'head' ? (isThrust ? 0.24 : 0.40) : 0.16);
        if (isCounterInt) {
          ctrl.applyDeflect('alber', { staggerSec: 0.30, label: '⚡ 강타 준비 인터럽트!', wide: false });
        }
        const hitKnock = riposteActive ? 5.4 : (isThrust ? 4.8 : (hitZone === 'head' ? 4.2 : 2.6));
        pushRivalAway(playerPos, hitKnock);
        rivalFlinch = Math.max(rivalFlinch, (hitZone === 'head' || riposteActive || isCounterInt) ? 0.34 : 0.22);
        exchangeOut.hitstopSec = (hitZone === 'head' || isCounterInt) ? 0.085 : 0.035;
        exchangeOut.sparkPos = sparkPt;
        exchangeOut.isBindSpark = false;
        exchangeOut.hitZone = hitZone;
        const label = playerState.tapAttack
          ? (playerState.tapState === 'slash' ? '일반 1타' : '일반 2타')
          : (playerState.transition?.label ?? '검격');
        const crampedTag = (!isThrust && actorDist < COMBAT_BALANCE.optimalMeasureMinM) ? ' [초근접 위력↓]' : '';
        stats.lastBanner = isCounterInt
          ? `⚡ 선제 카운터 인터럽트!! 강타 준비를 끊음 · ${dmg} DMG (라이벌 HP ${rivalHp})`
          : (hitZone === 'head'
            ? `🎯 머리 직격!! ${label}${crampedTag} · ${dmg} DMG (라이벌 HP ${rivalHp})`
            : `🛡 갑옷 스침 (${dmg} DMG${crampedTag}) · ${label}`);
        stats.bannerTone = (hitZone === 'head' || isCounterInt) ? ((isUmschlag || isCounterInt) ? 'counter' : 'hit') : 'normal';
        if (rivalHp <= 0) {
          triggerKnockdown('rival', bindPhysics);
        } else if (rivalCanDefend && !playerState.tapAttack &&
          ((playerState.fromGuard === 'vom_tag' && playerState.toGuard === 'alber') ||
           (playerState.fromGuard === 'zwerch_left' && playerState.toGuard === 'zwerch_right') ||
           (playerState.fromGuard === 'zwerch_right' && playerState.toGuard === 'zwerch_left'))) {
          // Even against attack-only stances, Vom Tag->Alber & Zwerch<->Zwerch blast the blade wide + 0.30s stagger!
          const isZwerch = playerState.fromGuard === 'zwerch_left' || playerState.fromGuard === 'zwerch_right';
          const blowSide = isZwerch ? (playerState.toGuard === 'zwerch_right' ? -1 : 1) : 1;
          ctrl.applyDeflect(isZwerch ? (blowSide < 0 ? 'zwerch_left' : 'zwerch_right') : 'alber', {
            staggerSec: 0.30, label: '💥 검 크게 날아감 (0.3초 경직!)', wide: true, blowSide, blowDown: !isZwerch,
          });
          staggerTimer = Math.max(staggerTimer, 0.30);
          exchangeOut.wideDeflect = true;
        }
      }
    }

    // 2. Rival strike vs Player (using symmetric martial matchup matrix; skipped during Dodge i-frames!)
    if (rAttackActive && !playerInvuln) {
      const playerGuardMeta = GUARDS[playerState.currentGuard];
      const hitZone = checkBladeHitsActor(
        rivalMetrics.prevGuardWorld, rivalMetrics.prevTipWorld,
        rivalMetrics.guardWorld, rivalMetrics.tipWorld, playerPos
      );

      const actorDist = Vector3.Distance(playerPos, pos);
      const playerWindupBreakable = playerState.mode === 'lever_move' && !!playerState.transition?.interruptible &&
        playerState.phase < (playerState.transition.activeWindow?.[0] ?? 0.34);
      const playerCanDefend = playerState.active && playerState.mode !== 'lever_deflect' && !playerWindupBreakable;
      const matchup = playerCanDefend
        ? evaluateGuardMatchup(
            playerState.currentGuard,
            rState.tapAttack ? 'zwerch_hub' : rState.fromGuard,
            rState.tapAttack ? (rState.tapState === 'slash' ? 'pflug_left' : 'pflug_right') : rState.toGuard,
            rState.tapAttack ? { kind: 'tap', attackZone: rState.tapState === 'slash' ? 'high_right' : 'high_left', poiseDamage: 16 } : rState.transition
          )
        : { outcome: 'bypass', deflectToGuard: null, staggerSec: 0, reason: playerWindupBreakable ? 'counter_interrupt' : (playerState.mode === 'lever_deflect' ? 'staggered_open' : 'unarmed') };

      const bladesEngage = swept.dist <= COMBAT_BALANCE.bladeDefendEngageM || !!hitZone;
      const pIsClashStrike = (playerState.mode === 'lever_move' && !!playerState.transition?.isStrike &&
        playerState.transition.arcStyle !== 'wrestle_throw' &&
        playerState.phase >= 0.06 && playerState.phase <= 0.64) ||
        (playerState.mode === 'tap_combo' && playerState.tapClipTime >= 0.05 && playerState.tapClipTime <= 0.36);
      const pIsTimingParry = !pIsClashStrike && playerCanDefend &&
        (playerState.guardChangeAge ?? 99) <= 0.24 &&
        (matchup.outcome === 'defend' || matchup.outcome === 'deflect_heavy' || matchup.outcome === 'deflect_up_vom_tag' || matchup.outcome === 'deflect_wide');

      if (rCanUpgradeHead) {
        if (hitZone === 'head') {
          const isCounterInt = matchup.reason === 'counter_interrupt';
          const fullHeadDmg = computeZoneDamage('head', { isStrike: true, isThrust: false, actorDist, isCounterInterrupt: isCounterInt });
          const delta = Math.max(0, fullHeadDmg - lastRivalStrikeDmg);
          if (delta > 0) {
            playerHp = Math.max(0, playerHp - delta);
            lastRivalStrikeDmg = fullHeadDmg;
          }
          lastRivalStrikeZone = 'head';
          exchangeOut.hitstopSec = 0.075;
          exchangeOut.sparkPos = sparkPt;
          exchangeOut.hitZone = 'head';
          stats.lastBanner = `🩸 머리 직격 피격! (-${fullHeadDmg} HP)`;
          stats.bannerTone = 'warn';
          if (playerHp <= 0) { playerCtrl?.releaseToIdle?.(); triggerKnockdown('player', bindPhysics); }
        }
      } else if ((pIsClashStrike || pIsTimingParry) && bladesEngage) {
        // Timing + Clash-Cut Perfect Parry against Rival!
        // Blasts Rival's sword WIDE BACKWARD behind their shoulder + heavy knockback + 1.15s wide-open stagger + 1.5x Riposte!
        lastRivalStrikeResolved = rState.strikeId;
        lastRivalStrikeZone = 'blocked';
        rivalContactCd = 0.75;
        bindPhysics.releaseBind(0.55);
        playerPoise = Math.min(COMBAT_BALANCE.maxPoise, playerPoise + 18);
        rivalPoise = Math.max(0, rivalPoise - 45);
        rivalStamina = Math.max(0, rivalStamina - RIVAL_STAMINA.parriedPenalty);
        rivalStaminaDelay = Math.max(rivalStaminaDelay, 0.75);
        if (rivalStamina <= RIVAL_STAMINA.recoverEnter) rivalRecoveringStamina = true;
        playerRiposteWindow = 2.4;
        playerCtrl?.clearStrikeCooldown?.();
        const blowSide = (rState.toGuard === 'pflug_left' || rState.toGuard === 'zwerch_left' || rState.toGuard === 'ochs_left') ? -1 : 1;
        ctrl.applyDeflect(blowSide < 0 ? 'ochs_left' : 'ochs_right', {
          staggerSec: 1.15,
          label: '✨ 패링 당함! 검 뒤로 튕김 + 대경직',
          wide: true,
          blowSide,
          blowBack: true,
        });
        staggerTimer = Math.max(staggerTimer, 1.15);
        pushRivalAway(playerPos, 6.5);
        rivalFlinch = Math.max(rivalFlinch, 0.45);
        stats.playerBlocks++;
        exchangeOut.hitstopSec = 0.11;
        exchangeOut.sparkPos = swept.contactPoint;
        exchangeOut.deflected = true;
        exchangeOut.wideDeflect = true;
        exchangeOut.perfectParry = true;
        exchangeOut.parryKind = pIsClashStrike ? 'clash' : 'timing';
        stats.lastBanner = pIsClashStrike
          ? '⚡ 맞베기 패링!! 라이벌 검 튕겨냄 + 넉백 대경직 — 지금 반격 시 위력 +50%!'
          : `✨ 타이밍 패링!! (${playerGuardMeta?.short ?? '검'}) 검 뒤로 튕겨냄 + 넉백 — 반격 위력 +50%!`;
        stats.bannerTone = 'counter';
      } else if (matchup.outcome === 'deflect_wide' && bladesEngage) {
        // Rival's Vom Tag -> Alber OR Zwerch <-> Zwerch blasts Player's blade WIDE away + 0.30s stagger!
        lastRivalStrikeResolved = rState.strikeId;
        lastRivalStrikeZone = 'blocked';
        rivalContactCd = 0.55;
        bindPhysics.releaseBind(0.45);
        playerCtrl?.applyDeflect?.(matchup.deflectToGuard, {
          staggerSec: matchup.staggerSec,
          label: '💥 검 크게 날아감 (0.3초 경직!)',
          wide: true,
          blowSide: matchup.blowSide ?? 1,
          blowDown: !!matchup.blowDown,
        });
        exchangeOut.hitstopSec = 0.09;
        exchangeOut.sparkPos = swept.contactPoint;
        exchangeOut.deflected = true;
        exchangeOut.wideDeflect = true;
        exchangeOut.playerPushBack = 0.30;
        const atkName = matchup.reason === 'zwerch_cross_blows_blade' ? '즈버크 횡참' : '폼탁→알버 강타';
        stats.lastBanner = `💥 라이벌 ${atkName}!! 내 검이 크게 날아가며 0.3초 경직! (Shift 구르기 회피 가능)`;
        stats.bannerTone = 'warn';
      } else if (matchup.outcome === 'deflect_up_vom_tag' && bladesEngage) {
        lastRivalStrikeResolved = rState.strikeId;
        lastRivalStrikeZone = 'blocked';
        rivalContactCd = 0.55;
        bindPhysics.releaseBind(0.45);
        playerCtrl?.applyDeflect?.('vom_tag', { staggerSec: matchup.staggerSec, label: '검 위로 튕겨남 → 폼탁 경직!' });
        stats.playerBlocks++;
        exchangeOut.hitstopSec = 0.085;
        exchangeOut.sparkPos = swept.contactPoint;
        exchangeOut.deflected = true;
        exchangeOut.playerPushBack = 0.24;
        stats.lastBanner = '⚡ 라이벌 알버→폼탁 올려치기! 내 정면 즈바크 검이 위로 튕겨 폼탁 경직!';
        stats.bannerTone = 'warn';
      } else if (matchup.outcome === 'deflect_heavy' && bladesEngage) {
        lastRivalStrikeResolved = rState.strikeId;
        lastRivalStrikeZone = 'blocked';
        rivalContactCd = 0.55;
        bindPhysics.releaseBind(0.45);
        playerCtrl?.applyDeflect?.(matchup.deflectToGuard, { staggerSec: matchup.staggerSec, label: '강타에 검 튕겨남 (경직!)' });
        stats.playerBlocks++;
        exchangeOut.hitstopSec = 0.085;
        exchangeOut.sparkPos = swept.contactPoint;
        exchangeOut.deflected = true;
        exchangeOut.playerPushBack = 0.26;
        stats.lastBanner = `⚡ 라이벌 폼탁 강타! 내 검이 ${GUARDS[matchup.deflectToGuard]?.short ?? '측면'}으로 튕기며 경직! (Shift 구르기 탈출 가능)`;
        stats.bannerTone = 'warn';
      } else if (matchup.outcome === 'defend' && bladesEngage) {
        lastRivalStrikeResolved = rState.strikeId;
        lastRivalStrikeZone = 'blocked';
        const isRivalThrust = !rState.tapAttack && rState.transition?.arcStyle === 'thrust';
        const poiseCost = rState.tapAttack ? 16 : (rState.transition?.poiseDamage ?? 26);
        playerPoise = Math.max(0, playerPoise - poiseCost);
        if (isRivalThrust) rivalPoise = Math.max(0, rivalPoise - COMBAT_BALANCE.thrustBlockedPoisePenalty);
        if (playerPoise <= 0) {
          playerPoise = COMBAT_BALANCE.maxPoise;
          bindPhysics.releaseBind(0.45);
          playerCtrl?.applyDeflect?.('alber', {
            staggerSec: COMBAT_BALANCE.poiseBreakStaggerSec,
            label: '💥 체간 붕괴! 가드 파쇄!',
            wide: true, blowSide: -1, blowDown: true, blowBack: true,
          });
          exchangeOut.hitstopSec = 0.095;
          exchangeOut.sparkPos = swept.contactPoint;
          exchangeOut.deflected = true;
          exchangeOut.wideDeflect = true;
          exchangeOut.playerPushBack = 0.34;
          stats.lastBanner = '💥 내 가드 안정도(체간) 붕괴!! 검이 크게 날아가며 0.35초 경직! (Shift 구르기 탈출 가능)';
          stats.bannerTone = 'warn';
        } else if (rState.tapAttack) {
          // Novice 1-2 tap attack blocked cleanly by player's guard -> Novice recoils into idle (stays non-longsword!)
          ctrl.cancelForDodge();
          staggerTimer = Math.max(staggerTimer, 0.42);
          pushRivalAway(playerPos, 2.8);
          rivalFlinch = Math.max(rivalFlinch, 0.24);
          stats.playerBlocks++;
          exchangeOut.hitstopSec = 0.065;
          exchangeOut.sparkPos = swept.contactPoint;
          exchangeOut.clashed = true;
          exchangeOut.playerPushBack = 0.12;
          stats.lastBanner = `🛡 쨍! ${playerGuardMeta?.short}으로 [초보] 일반공격 완벽 방어! (지금 반격하세요!)`;
          stats.bannerTone = 'counter';
        } else {
          ctrl.arrestIntoClash(0.05, isRivalThrust ? 0.44 : 0);
          bindPhysics.forceBind(playerMetrics.guardWorld, playerMetrics.tipWorld, rivalMetrics.guardWorld, rivalMetrics.tipWorld);
          pushRivalAway(playerPos, 1.9);
          stats.playerBlocks++;
          exchangeOut.hitstopSec = 0.085;
          exchangeOut.sparkPos = bindPhysics.state.contactWorld;
          exchangeOut.isBindSpark = true;
          exchangeOut.clashed = true;
          exchangeOut.playerPushBack = 0.14;
          stats.lastBanner = `🛡 쨍! ${playerGuardMeta?.short} 방어 성공 (내 체간 ${Math.round(playerPoise)}%) → 강철 바인드!`;
          stats.bannerTone = 'bind';
        }
      } else if (hitZone) {
        lastRivalStrikeResolved = rState.strikeId;
        lastRivalStrikeZone = hitZone;
        rivalContactCd = COMBAT_BALANCE.passiveContactCdSec;
        stats.rivalHits++;
        const isThrust = !rState.tapAttack && rState.transition?.arcStyle === 'thrust';
        const isCounterInt = matchup.reason === 'counter_interrupt';
        const rawDmg = computeZoneDamage(hitZone, { isStrike: true, isThrust, actorDist, isCounterInterrupt: isCounterInt });
        const dmg = rState.tapAttack ? Math.max(3, Math.round(rawDmg * (RIVAL_DIFFICULTIES[difficulty].tapDmgScale ?? 1))) : rawDmg;
        lastRivalStrikeDmg = dmg;
        playerHp = Math.max(0, playerHp - dmg);
        if (isCounterInt) {
          playerCtrl?.applyDeflect?.('alber', { staggerSec: 0.30, label: '⚡ 강타 준비 인터럽트 피격!', wide: false });
        }
        exchangeOut.hitstopSec = (hitZone === 'head' || isCounterInt) ? 0.075 : 0.03;
        exchangeOut.sparkPos = sparkPt;
        exchangeOut.hitZone = hitZone;
        exchangeOut.playerPushBack = hitZone === 'head' ? 0.34 : 0.20;
        const reason = !playerState.active
          ? '무방비'
          : (isCounterInt ? '느린 강타 준비 중 선제 인터럽트'
            : matchup.reason === 'ochs_vulnerable_to_pflug_rise' ? '옥스는 플루크 올려치기 방어 불가'
            : matchup.reason === 'hub_vulnerable' ? '정면 즈바크 방어 불가 공격'
            : (playerGuardMeta?.defends?.length === 0 ? `${playerGuardMeta.short}=공격전용` : `${playerGuardMeta?.short} 담당 밖`));
        const rAtkTag = rState.tapAttack ? (rState.tapState === 'slash' ? '일반 1타 · ' : '일반 2타 · ') : '';
        stats.lastBanner = hitZone === 'head'
          ? `🩸 머리 직격 피격! (${rAtkTag}${reason} · -${dmg} HP)`
          : `🛡 갑옷 피격 (경미 -${dmg} HP · ${rAtkTag}${reason})`;
        stats.bannerTone = (hitZone === 'head' || isCounterInt) ? 'warn' : 'normal';
        if (playerHp <= 0) {
          playerCtrl?.releaseToIdle?.(); triggerKnockdown('player', bindPhysics);
        } else if (playerCanDefend && !rState.tapAttack &&
          ((rState.fromGuard === 'vom_tag' && rState.toGuard === 'alber') ||
           (rState.fromGuard === 'zwerch_left' && rState.toGuard === 'zwerch_right') ||
           (rState.fromGuard === 'zwerch_right' && rState.toGuard === 'zwerch_left'))) {
          const isZwerch = rState.fromGuard === 'zwerch_left' || rState.fromGuard === 'zwerch_right';
          const blowSide = isZwerch ? (rState.toGuard === 'zwerch_right' ? -1 : 1) : 1;
          playerCtrl?.applyDeflect?.(isZwerch ? (blowSide < 0 ? 'zwerch_left' : 'zwerch_right') : 'alber', {
            staggerSec: 0.30, label: '💥 검 크게 날아감 (0.3초 경직!)', wide: true, blowSide, blowDown: !isZwerch,
          });
          exchangeOut.wideDeflect = true;
        }
      }
    }

    // 3. LIVE SHARP-STEEL PASSIVE CONTACT DAMAGE (light graze: Head 3 / Armor 1, 1.40s CD, zero stagger!)
    //    Requires true close-range press (<=1.15m) OR actively moving blade — idle turtling never farms free wins!
    if (!exchangeOut.clashed && !bindPhysics.state.active && playerLife.state === 'alive' && rivalLife.state === 'alive') {
      const sepDist = Vector3.Distance(playerPos, pos);
      const pBladeDelta = Vector3.Distance(playerMetrics.prevTipWorld, playerMetrics.tipWorld);
      const rBladeDelta = Vector3.Distance(rivalMetrics.prevTipWorld, rivalMetrics.tipWorld);
      const rPassiveGuard = rState.active && rState.mode === 'lever_hold' && (GUARDS[rState.currentGuard]?.defends?.length > 0 || rState.currentGuard === 'zwerch_hub');
      const pActivePress = sepDist <= COMBAT_BALANCE.passiveContactMaxDistM || pBladeDelta >= 0.014;
      if (playerState.active && !pAttackActive && playerContactCd <= 0 && !rPassiveGuard && pActivePress) {
        const contactZone = checkBladeHitsActor(
          playerMetrics.prevGuardWorld, playerMetrics.prevTipWorld,
          playerMetrics.guardWorld, playerMetrics.tipWorld, pos
        );
        if (contactZone) {
          playerContactCd = COMBAT_BALANCE.passiveContactCdSec;
          const dmg = computeZoneDamage(contactZone, { isStrike: false });
          rivalHp = Math.max(0, rivalHp - dmg);
          stats.playerHits++;
          exchangeOut.sparkPos = sparkPt;
          exchangeOut.hitZone = contactZone;
          stats.lastBanner = contactZone === 'head'
            ? `🔪 머리 진검 접촉! · ${dmg} DMG (라이벌 HP ${rivalHp})`
            : `🛡 갑옷 진검 접촉 (${dmg} DMG · 라이벌 HP ${rivalHp})`;
          stats.bannerTone = 'normal';
          if (rivalHp <= 0) triggerKnockdown('rival', bindPhysics);
        }
      }
      const pPassiveGuard = playerState.active && playerState.mode === 'lever_hold' && (GUARDS[playerState.currentGuard]?.defends?.length > 0 || playerState.currentGuard === 'zwerch_hub');
      const rActivePress = sepDist <= COMBAT_BALANCE.passiveContactMaxDistM || rBladeDelta >= 0.014;
      if (rState.active && !rAttackActive && rivalContactCd <= 0 && rivalLife.state === 'alive' && !playerInvuln && !pPassiveGuard && rActivePress) {
        const contactZone = checkBladeHitsActor(
          rivalMetrics.prevGuardWorld, rivalMetrics.prevTipWorld,
          rivalMetrics.guardWorld, rivalMetrics.tipWorld, playerPos
        );
        if (contactZone) {
          rivalContactCd = COMBAT_BALANCE.passiveContactCdSec;
          const dmg = computeZoneDamage(contactZone, { isStrike: false });
          playerHp = Math.max(0, playerHp - dmg);
          stats.rivalHits++;
          exchangeOut.sparkPos = sparkPt;
          exchangeOut.hitZone = contactZone;
          stats.lastBanner = contactZone === 'head'
            ? `🩸 머리 진검 접촉 피격! · -${dmg} HP`
            : `🛡 갑옷 진검 접촉 (경미 -${dmg} HP)`;
          stats.bannerTone = 'normal';
          if (playerHp <= 0) { playerCtrl?.releaseToIdle?.(); triggerKnockdown('player', bindPhysics); }
        }
      }
    }

    return exchangeOut;
  }

  return {
    ctrl,
    pos,
    walkState,
    setAiMode,
    setDifficulty,
    reset,
    step,
    resolveExchange,
    canWrestleRival,
    inflictWrestleThrow,
    canExecuteRival,
    completeNeckExecution,
    get aiMode() { return aiMode; },
    get difficulty() { return difficulty; },
    get difficultyMeta() { return RIVAL_DIFFICULTIES[difficulty]; },
    get yaw() { return yaw; },
    set yaw(v) { if (Number.isFinite(v)) yaw = wrapAngle(v); },
    get state() { return ctrl.state; },
    get maxHp() { return MAX_HP; },
    get playerHp() { return playerHp; },
    set playerHp(v) { if (Number.isFinite(v)) playerHp = clamp(v, 0, MAX_HP); },
    get rivalHp() { return rivalHp; },
    set rivalHp(v) { if (Number.isFinite(v)) rivalHp = clamp(v, 0, MAX_HP); },
    get playerPoise() { return playerPoise; },
    get rivalPoise() { return rivalPoise; },
    get rivalStamina() { return rivalStamina; },
    get rivalMaxStamina() { return RIVAL_STAMINA.max; },
    get rivalRecoveringStamina() { return rivalRecoveringStamina; },
    get wrestleCooldown() { return wrestleCooldown; },
    get rivalFlinch() { return rivalFlinch; },
    get roundResetSeq() { return roundResetSeq; },
    get playerLife() { return playerLife; },
    get rivalLife() { return rivalLife; },
    get stats() { return stats; },
  };
}
