// MoonForest 0.4 Medieval Swordsmanship Timing + Clash-Cut Parry System.
// Pure, zero-allocation hot-path evaluation used by both field/boss encounters and tests.
//
// Two Perfect Parry paths (zero damage, stamina restore, golden ring, hit-stop, riposte window):
//   1. Timing Parry (`timing_parry`): entering/switching into a defensive guard (Ochs/Pflug/Hub)
//      or pressing the quick blade-parry tap within `timingWindowSec` before impact.
//   2. Clash-Cut Parry (`clash_parry` / Meisterhau counter): colliding with an incoming attack
//      during the early-to-mid active sweep of a swordsmanship cut/thrust or normal 1-2 slash.
//
// Fallback when holding a defensive guard past the timing window:
//   3. Blade Block (`blade_block`): mitigates 75% damage at the cost of stamina (guard breaks if empty).
//
// 0.4: a blow comes along a line (upper/lower left/right, or straight). A guard taken toward that line turns it
// (`timing_parry`, reason `line_met`) without the timing window; one that has been held for long stops it whole
// for a little stamina; one held the wrong way lets half through. A guard taken while the blow is lit is a cut as well
// (guard-answer.js); it is told as `clash_parry`, reason `answering_cut`, and turns what the bare guard would have turned.
//
// Unparryable attacks (`grab`, `ignoresGuard`, or rear ambushes) remain dodge-roll territory.

import { guardMeetsLine } from './attack-lines.js';

export const SWORD_PARRY_CONFIG = Object.freeze({
  timingWindowSec: 0.24,
  // 0.4: a guard held toward the blow turns it (attack-lines.js). Held longer than this it only stops it.
  lineFreshSec: 1.4,
  lineHoldStaminaCost: 8,
  wrongLineDamageScale: 0.5,
  clashPhaseMin: 0.06,
  clashPhaseMax: 0.64,
  tapClashMinSec: 0.05,
  tapClashMaxSec: 0.36,
  clashCooldownSec: 0.35,
  frontParryCos: -0.45,     // ~±117 deg frontal arc for parries
  frontBlockCos: -0.25,     // ~±104 deg frontal arc for sustained blade guard
  blockDamageScale: 0.25,   // 75% mitigation on sustained guard block
  blockStaminaCost: 14,
  parryStaminaGain: 12,
  normalStaggerSec: 1.8,
  bossStaggerSec: 1.25,
  bossBreakStaggerSec: 2.6,
  bossPostureDecaySec: 5.5,
  doppelgangerRiposteBonus: 1.30,
});

export const PARRY_GUARD_IDS = Object.freeze(new Set([
  'ochs_left',
  'ochs_right',
  'pflug_left',
  'pflug_right',
  'zwerch_hub',
]));

export const BOSS_POSTURE_THRESHOLDS = Object.freeze({
  wolf: 2,
  'alpha-wolf': 2,
  bear: 3,
  'guardian-bear': 3,
  hobgoblin: 2,
  'hobgoblin-boss': 2,
  elena: 2,
  'mourning-elena': 2,
});

export function bossPostureThreshold(kind) {
  if (!kind) return 1;
  return Object.hasOwn(BOSS_POSTURE_THRESHOLDS, kind) ? BOSS_POSTURE_THRESHOLDS[kind] : 1;
}

export function isBossPostureKind(kind) {
  return bossPostureThreshold(kind) > 1;
}

function frontalCos(playerPos, playerYaw, sourcePos) {
  if (!playerPos || !sourcePos) return 1;
  const dx = sourcePos.x - playerPos.x;
  const dz = sourcePos.z - playerPos.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-4) return 1;
  const fx = Math.sin(playerYaw || 0);
  const fz = Math.cos(playerYaw || 0);
  return (dx * fx + dz * fz) / d;
}

const OUT_SCRATCH = {
  outcome: 'none',
  reason: 'ineligible',
  damageScale: 1,
  staminaDelta: 0,
};

/**
 * Evaluate incoming enemy hit against the player's current Swordsmanship state.
 * Pass `out` to avoid allocations on the combat hot path.
 */
export function evaluateSwordParry({
  eligible = false,
  lsState = null,
  guardChangeAge = Infinity,
  clashCooldown = 0,
  parryTapRemain = 0,
  playerPos = null,
  playerYaw = 0,
  sourcePos = null,
  grab = false,
  ignoresGuard = false,
  stamina = 100,
  line = null,
  neverBroken = false,
} = {}, out = OUT_SCRATCH) {
  out.outcome = 'none';
  out.reason = 'none';
  out.damageScale = 1;
  out.staminaDelta = 0;

  if (!eligible) {
    out.reason = 'ineligible';
    return out;
  }
  if (grab || ignoresGuard) {
    out.reason = grab ? 'unparryable_grab' : 'unparryable_guard_pierce';
    return out;
  }

  const cos = frontalCos(playerPos, playerYaw, sourcePos);
  if (cos < SWORD_PARRY_CONFIG.frontParryCos) {
    out.reason = 'rear_attack';
    return out;
  }

  const mode = lsState?.mode ?? 'idle';
  if (mode === 'lever_deflect') {
    out.reason = 'staggered';
    return out;
  }

  const guardId = lsState?.currentGuard ?? 'zwerch_hub';
  const isDefGuard = PARRY_GUARD_IDS.has(guardId);
  const tr = lsState?.transition ?? null;
  const cutting = mode === 'lever_move' && !!tr?.isStrike && tr.arcStyle !== 'wrestle_throw';
  // Guard and cut in one (guard-answer.js): the cut that takes the lit guard defends as the bare guard shift would.
  const answering = cutting && tr.answers === true;
  const isStriking = cutting && !answering;
  const isTapSwinging = mode === 'tap_combo' && !!lsState?.tapAttack;

  // 1. Timing Parry: quick blade-parry tap OR freshly entered/shifted defensive guard within timing window
  if (parryTapRemain > 0) {
    out.outcome = 'timing_parry';
    out.reason = 'parry_tap';
    out.damageScale = 0;
    out.staminaDelta = SWORD_PARRY_CONFIG.parryStaminaGain;
    return out;
  }
  if (lsState?.active && !isStriking && isDefGuard && guardChangeAge <= SWORD_PARRY_CONFIG.timingWindowSec) {
    out.outcome = answering ? 'clash_parry' : 'timing_parry';
    out.reason = answering ? 'answering_cut' : 'fresh_guard_shift';
    out.damageScale = 0;
    out.staminaDelta = SWORD_PARRY_CONFIG.parryStaminaGain;
    return out;
  }

  const meets = !!line && !!lsState?.active && !isStriking && mode !== 'tap_combo' && guardMeetsLine(guardId, line);
  if (meets) {
    const fresh = guardChangeAge <= SWORD_PARRY_CONFIG.lineFreshSec;
    out.outcome = !fresh ? 'blade_block' : answering ? 'clash_parry' : 'timing_parry';
    out.reason = !fresh ? 'line_held' : answering ? 'answering_cut' : 'line_met';
    out.damageScale = 0;
    out.staminaDelta = fresh ? SWORD_PARRY_CONFIG.parryStaminaGain : -Math.min(SWORD_PARRY_CONFIG.lineHoldStaminaCost, Math.max(0, stamina));
    return out;
  }

  // 2. Clash-Cut Parry (Meisterhau counter): blade meets incoming attack mid-swing. 0.4: a blow that has a line is met only by a cut that goes to the
  // guard of that line; any swing at all turned it, and cutting up and down without looking was the best defence there is (user 2026-12-28).
  if (clashCooldown <= 1e-4) {
    if (cutting) {
      const elsewhere = !!line && !guardMeetsLine(lsState.toGuard ?? guardId, line);
      // The cut of guard and cut in one still has its guard to fall back on (3).
      if (elsewhere && isStriking) { out.reason = 'cut_elsewhere'; return out; }
      const p = Number(lsState.phase ?? 0);
      if (!elsewhere && p >= SWORD_PARRY_CONFIG.clashPhaseMin && p <= SWORD_PARRY_CONFIG.clashPhaseMax) {
        out.outcome = 'clash_parry';
        out.reason = 'meisterhau_clash';
        out.damageScale = 0;
        out.staminaDelta = SWORD_PARRY_CONFIG.parryStaminaGain;
        return out;
      }
    } else if (isTapSwinging && !line) {
      const ct = Number(lsState.tapClipTime ?? 0);
      if (ct >= SWORD_PARRY_CONFIG.tapClashMinSec && ct <= SWORD_PARRY_CONFIG.tapClashMaxSec) {
        out.outcome = 'clash_parry';
        out.reason = 'tap_slash_clash';
        out.damageScale = 0;
        out.staminaDelta = SWORD_PARRY_CONFIG.parryStaminaGain;
        return out;
      }
    }
  }

  // 3. Sustained Blade Block (holding a defensive guard past the perfect timing window)
  if (lsState?.active && !isStriking && isDefGuard && cos >= SWORD_PARRY_CONFIG.frontBlockCos) {
    if (neverBroken || stamina >= SWORD_PARRY_CONFIG.blockStaminaCost) {
      out.outcome = 'blade_block';
      out.reason = 'held_guard';
      out.damageScale = line ? SWORD_PARRY_CONFIG.wrongLineDamageScale : SWORD_PARRY_CONFIG.blockDamageScale;
      out.staminaDelta = -Math.min(SWORD_PARRY_CONFIG.blockStaminaCost, Math.max(0, stamina));
    } else {
      out.outcome = 'guard_break';
      out.reason = 'stamina_exhausted';
      out.damageScale = 1;
      out.staminaDelta = -Math.max(0, stamina);
    }
    return out;
  }

  out.reason = 'unguarded';
  return out;
}

/**
 * Tracks boss parry posture stacks (WeakMap-backed, zero leak on foe disposal).
 */
export function createPostureTracker() {
  const map = new WeakMap();
  const result = { stacks: 0, threshold: 1, broken: false, isBoss: false };

  return {
    recordParry(foe, nowSec) {
      const kind = foe?.kind ?? null;
      const threshold = bossPostureThreshold(kind);
      const isBoss = threshold > 1;
      if (!foe || typeof foe !== 'object') {
        result.stacks = 1; result.threshold = threshold; result.broken = !isBoss; result.isBoss = isBoss;
        return result;
      }
      let rec = map.get(foe);
      if (!rec) {
        rec = { stacks: 0, lastAt: -Infinity };
        map.set(foe, rec);
      }
      if (nowSec - rec.lastAt > SWORD_PARRY_CONFIG.bossPostureDecaySec) {
        rec.stacks = 0;
      }
      rec.stacks += 1;
      rec.lastAt = nowSec;
      const broken = isBoss && rec.stacks >= threshold;
      if (broken) rec.stacks = 0;
      result.stacks = broken ? threshold : rec.stacks;
      result.threshold = threshold;
      result.broken = broken;
      result.isBoss = isBoss;
      return result;
    },
    peek(foe, nowSec) {
      if (!foe || typeof foe !== 'object') return 0;
      const rec = map.get(foe);
      if (!rec || nowSec - rec.lastAt > SWORD_PARRY_CONFIG.bossPostureDecaySec) return 0;
      return rec.stacks;
    },
    reset(foe) {
      if (foe && typeof foe === 'object') map.delete(foe);
    },
  };
}
