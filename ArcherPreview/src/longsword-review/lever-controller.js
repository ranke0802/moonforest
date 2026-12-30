// Dynamic-Lever State Machine for MoonForest 0.4 Medieval Longsword (R3).
//
// Core Mechanics (User-verified design):
//   - Short Left-Click / Button Tap (< 0.14s & < 12px): runs the EXACT in-game 1-2 normal combo
//     (1st hit: `slash` @ 1.8x -> 2nd hit: `attack` @ 2.88x, 0.8s combo grace + input buffering!).
//     With both hands on the hilt these are the four cuts of tap-cuts.js, one after the other.
//   - Hold (>= 0.14s) OR Drag (>= 12px): enters two-handed Longsword Guard stance.
//   - 8 Outer Directions = 8 Defensive Guards (Leger):
//       12: Vom Tag | 1-2: Right Ochs | 3: Right Zwerch | 4-5: Right Pflug
//       6: Alber    | 7-8: Left Pflug | 9: Left Zwerch  | 10-11: Left Ochs
//       Center: Zwerchhau Coiled Hub
//   - Guard A -> Guard B transition IS the strike (classified dynamically via classifyTransition):
//       * Center -> Guard B smoothly assumes Guard B (e.g. pushing 11 o'clock lifts sword into
//         Left Ochs ox-horn posture pointing forward!).
//       * Moving from 11 o'clock (Left Ochs) -> 5 o'clock (Right Pflug) fires a sweeping Zornhau
//         diagonal cut and lands in Right Pflug!
//       * Moving from 12 o'clock (Vom Tag) -> 6 o'clock (Alber) fires Scheitelhau straight down!
//   - Supports direct cross-pad sweeping (e.g. dragging straight across center from 11 -> 5 does
//     NOT accidentally cancel into hub! A short hub-dwell filter ignores quick center pass-throughs!).

import { classifyTransition, GUARD_SECTORS, GUARDS } from './meisterhau-data.js';
import { nextTapCut, TAP_BEATS, TAP_CUTS } from './tap-cuts.js';
import { V2_ATTACK_BASE_RATE, V2_COMBO, V2_COMBO_GRACE, V2_MOTION_DEFAULTS } from '../warrior-v2.js';

export const LEVER_CONFIG = Object.freeze({
  holdEnterSec: 0.14,
  dragEnterPx: 10,
  // A thumb on glass: it stays 0.15 to 0.2 s for what is meant as a tap (measured from the user's recording, 2026-12-28:
  // every one of his taps opened the stance instead of cutting) and lands beside the middle of the button. So a touch
  // gets longer, and what counts as a drag is how far it has gone from where it came down.
  touchHoldEnterSec: 0.26,
  touchDragEnterPx: 14,
  maxRadiusPx: 48,         // Compact, low-effort drag (~32px reaches the thin directional rim!)
  outerEnterR: 0.68,       // Wide central hub (~68%); outer rim triggers right on contact
  hubReturnR: 0.54,        // Clean hysteresis leaving the thin outer rim
  hubDwellSec: 0.22,       // Generous cross-center window for diagonal 5->11 / 12->6 slashes!
  sectorSettleSec: 0.055,  // Ignore grazed intermediate sectors during fast rim sweeps
  directSlashDist: 1.92,   // True 180-deg opposite jumps (5<->11, 1<->7, 12<->6, 9<->3) fire INSTANTLY!
  angleHystDeg: 4.5,
  enterBlendSec: 0.14,
  exitBlendSec: 0.20,
  stanceReleaseGraceSec: 0.6, // Keep medieval stance active for 0.6s after releasing lever
  doubleClickThrustSec: 0.30, // Re-press within 0.30s from holding a guard -> deep Thrust (Stich) from that guard!
  thrustDurationSec: 0.48,    // Crisp lunge thrust
  thrustCooldownSec: 0.20,    // 0.20s inter-attack cooldown across swordsmanship strikes
  strikeCooldownSec: 0.20,    // 0.20s recovery delay between attacks
  chainPivotFrom: 0.98,       // Strikes complete cleanly before entering the 0.10s inter-attack cooldown!
  maxSteerRad: 28 * Math.PI / 180,
  stepScaleMin: 0.65,
  stepScaleMax: 1.25,
});

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = t => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };

// Classify normalized lever vector (nx right+, ny up+) into 8 outer guards or 'zwerch_hub'
export function classifyLeverSector(nx, ny, currentId = 'zwerch_hub', outerEnterR = LEVER_CONFIG.outerEnterR, hubReturnR = LEVER_CONFIG.hubReturnR) {
  const r = Math.hypot(nx, ny);
  const inHub = currentId === 'zwerch_hub';
  if (inHub ? r < outerEnterR : r < hubReturnR) {
    return 'zwerch_hub';
  }
  const deg = Math.atan2(nx, ny) * (180 / Math.PI); // 0=12, +90=3, -90=9, +-180=6

  // Check Alber (6 o'clock: >= 157.5 or <= -157.5) with hysteresis
  const h = LEVER_CONFIG.angleHystDeg;
  if (currentId === 'alber' && (deg >= 157.5 - h || deg <= -157.5 + h)) return 'alber';
  if (!inHub && currentId !== 'alber') {
    const cur = GUARD_SECTORS.find(s => s.id === currentId);
    if (cur && deg >= cur.angleMin - h && deg <= cur.angleMax + h) return cur.id;
  }

  if (deg >= 157.5 || deg <= -157.5) return 'alber';
  for (let i = 0; i < GUARD_SECTORS.length; i++) {
    const s = GUARD_SECTORS[i];
    if (s.id === 'alber') continue;
    if (deg >= s.angleMin && deg <= s.angleMax) return s.id;
  }
  return 'alber';
}

// Sword and shield (0.4, user 2026-12-22): the shield does the guarding, so the held attack has only the striking
// stances: overhead (12), low (6), either side (9 and 3) and straight ahead (the middle). Each takes a quarter of the ring.
export const HEAVY_STANCES = Object.freeze(['vom_tag', 'alber', 'zwerch_left', 'zwerch_right', 'zwerch_hub']);
// What each stance strikes when the button is let go.
export const HEAVY_STRIKE = Object.freeze({ vom_tag: 'alber', alber: 'vom_tag', zwerch_left: 'zwerch_right', zwerch_right: 'zwerch_left', zwerch_hub: null });
export function classifyHeavySector(nx, ny, currentId = 'zwerch_hub', outerEnterR = LEVER_CONFIG.outerEnterR, hubReturnR = LEVER_CONFIG.hubReturnR) {
  const r = Math.hypot(nx, ny);
  if (currentId === 'zwerch_hub' ? r < outerEnterR : r < hubReturnR) return 'zwerch_hub';
  // The stance held now keeps a little more than its quarter, so a thumb on the border does not flicker.
  const bias = currentId === 'vom_tag' || currentId === 'alber' ? 0.86 : currentId === 'zwerch_left' || currentId === 'zwerch_right' ? 1.16 : 1;
  if (Math.abs(nx) * bias >= Math.abs(ny) / bias) return nx >= 0 ? 'zwerch_right' : 'zwerch_left';
  return ny >= 0 ? 'vom_tag' : 'alber';
}

export function computeSteeredStep(stepSpec, moveRight = 0, moveFwd = 0, out = { fwd: 0, right: 0 }) {
  const baseFwd = stepSpec?.fwd ?? 0;
  const baseRight = stepSpec?.right ?? 0;
  const baseMag = Math.hypot(baseFwd, baseRight);
  if (baseMag < 1e-5) { out.fwd = 0; out.right = 0; return out; }
  const scale = clamp(1 + moveFwd * 0.25, LEVER_CONFIG.stepScaleMin, LEVER_CONFIG.stepScaleMax);
  const steer = clamp(moveRight, -1, 1) * LEVER_CONFIG.maxSteerRad;
  const cs = Math.cos(steer), sn = Math.sin(steer);
  out.fwd = (baseFwd * cs - baseRight * sn) * scale;
  out.right = (baseFwd * sn + baseRight * cs) * scale;
  return out;
}

// answerShift(from, to, plain): what a change of guard becomes while a blow is on its way (0.4, v03/guard-answer.js); null
// or absent: the change stays what classifyTransition makes of it. Only the player's own controller has it.
// restGuard(): the guard the blade comes up in while nothing is pointed at, instead of the middle; null: the middle (0.4: before Elena the high one).
export function createLeverController({ clipDurations = { slash: 1.08, attack: 1.50 }, onConsumeStrikeStamina = null, answerShift = null, restGuard = null } = {}) {
  let durations = { slash: clipDurations.slash ?? 1.08, attack: clipDurations.attack ?? 1.50 };
  let activeMaxRadiusPx = LEVER_CONFIG.maxRadiusPx;
  let activeOuterEnterR = LEVER_CONFIG.outerEnterR;
  let activeHubReturnR = LEVER_CONFIG.hubReturnR;
  let holdEnterSec = LEVER_CONFIG.holdEnterSec, dragEnterPx = LEVER_CONFIG.dragEnterPx;

  // 'all': the eight guards of the longsword. 'heavy': the five striking stances of sword and shield.
  let classify = classifyLeverSector;
  let twoHanded = true;
  function setGuardSet(set) { twoHanded = set !== 'heavy'; classify = twoHanded ? classifyLeverSector : classifyHeavySector; }
  function sectorOf(nx, ny, current, enterR, returnR) {
    const rest = restGuard?.() ?? null;
    if (!rest) return classify(nx, ny, current, enterR, returnR);
    const id = classify(nx, ny, current === rest ? 'zwerch_hub' : current, enterR, returnR);
    return id === 'zwerch_hub' ? rest : id;
  }

  function setInputProfile({ maxRadiusPx, outerEnterR, hubReturnR } = {}) {
    if (Number.isFinite(maxRadiusPx) && maxRadiusPx >= 16) activeMaxRadiusPx = maxRadiusPx;
    if (Number.isFinite(outerEnterR) && outerEnterR > 0.2 && outerEnterR < 0.95) activeOuterEnterR = outerEnterR;
    if (Number.isFinite(hubReturnR) && hubReturnR > 0.1 && hubReturnR < activeOuterEnterR) activeHubReturnR = hubReturnR;
  }

  let pressed = false;
  let pressElapsed = 0;
  let originX = 0, originY = 0;
  let prevX = 0, prevY = 0;
  let stickX = 0, stickY = 0;  // Clamped virtual lever coordinates inside maxRadiusPx (never drifts outside!)
  let maxDragPx = 0;
  let downX = NaN, downY = NaN; // where a finger came down; not given for a mouse, which starts in the middle
  const dragged = () => maxDragPx >= dragEnterPx;
  let leverNx = 0, leverNy = 0, leverMag = 0;
  let padImmediateMode = false;
  let hubDwellTimer = 0;       // Prevents 5 -> 11 straight drag across center from resetting to hub
  let pendingSector = null;    // Candidate sector being settled (filters grazed 6,7,8,9,10!)
  let pendingSectorTimer = 0;

  // Mode: 'idle' | 'tap_combo' | 'lever_enter' | 'lever_hold' | 'lever_move' | 'lever_clash' | 'lever_deflect' | 'lever_exit'
  let mode = 'idle';
  let modeTime = 0;
  let clashPhase = 0.45;       // Exact 3D swing phase where steel clashed & halted (zero pass-through!)
  let deflectStaggerSec = 0.42;// Remaining stagger duration while sword is knocked aside!
  let currentGuard = 'zwerch_hub';
  let fromGuard = 'zwerch_hub';
  let queuedGuard = null;
  let activeTransition = classifyTransition('zwerch_hub', 'zwerch_hub');
  let strikeId = 0;
  let comboCount = 0;
  let strikeCooldown = 0;      // 0.30s recovery delay between attacks!
  let releasePending = false;
  let stanceGraceRemain = 0;   // 1.0s grace holding active guard after releasing lever before returning to idle!
  let startedFromGrace = false; // Allows crisp short-tap 1-2 normal attack even during 1.0s stance grace!
  let enterWeight = 0;
  let lastStanceReleaseAge = 99; // Tracks time since releasing an active guard (<= 0.30s -> deep thrust!)
  let lastReleasedGuard = 'zwerch_hub';
  let lastTapAt = 99;            // Secondary double-click timer (<= 0.30s between rapid re-clicks)

  // In-game identical 1-2 Normal Attack Combo state (matches WarriorV2Controller!)
  let tapComboIndex = 0;       // 0 -> 'slash' (1타), 1 -> 'attack' (2타)
  let tapCut = null;           // which of the four cuts it is (tap-cuts.js); null behind a shield: the old one-handed clips
  let tapState = 'slash';      // 'slash' | 'attack'
  let tapClipTime = 0;
  let tapQueued = false;
  let tapComboGrace = 0;       // V2_COMBO_GRACE = 0.8s window after 1st hit!
  let tapActionId = 0;

  // Step integration
  let stepTotalFwd = 0, stepTotalRight = 0;
  let stepPrevProgress = 0;
  const steeredScratch = { fwd: 0, right: 0 };
  let holdClock = 0;
  let guardChangeAge = 99;     // Seconds since last guard entry/shift (used for Timing Parry window!)

  const snapshot = {
    mode: 'idle',
    active: false,
    weight: 0,
    fromGuard: 'zwerch_hub',
    toGuard: 'zwerch_hub',
    currentGuard: 'zwerch_hub',
    transition: activeTransition,
    phase: 1,
    activeCut: false,
    strikeId: 0,
    comboCount: 0,
    // In-game 1-2 normal combo telemetry
    tapAttack: false,
    tapState: 'slash',         // 'slash' (1타) | 'attack' (2타)
    tapClipTime: 0,
    tapRate: V2_ATTACK_BASE_RATE,
    tapActiveHit: false,
    tapActionId: 0,
    tapCut: null,              // the cut (its guards and the zone it comes from), kept until the chain is over
    tapShare: 0,               // 0..1 of this hit
    tapHolds: false,           // the guard it ended in is held for the next one
    // Lever UI telemetry
    leverActive: false,
    leverNx: 0,
    leverNy: 0,
    leverMag: 0,
    hoveredGuard: 'zwerch_hub',
    queuedGuard: null,
    // Footwork step delta
    stepDeltaFwd: 0,
    stepDeltaRight: 0,
    stepProgress: 0,
    stepTotalFwd: 0,
    stepTotalRight: 0,
    strikeCooldown: 0,
    stanceGraceRemain: 0,
    staggered: false,
    holdClock: 0,
    guardChangeAge: 99,
    pivotSeq: 0,
  };

  function setClipDurations(next) {
    if (next?.slash > 0.1) durations.slash = next.slash;
    if (next?.attack > 0.1) durations.attack = next.attack;
  }

  function startTapComboHit() {
    const kind = V2_COMBO[tapComboIndex % V2_COMBO.length]; // 'slash' -> 'attack'
    tapCut = twoHanded ? nextTapCut(tapComboIndex > 0 && tapCut ? tapCut.index : -1) : null;
    tapComboIndex = (tapComboIndex + 1) % TAP_CUTS.length;  // (four cuts; the two hits take turns in them)
    tapState = kind;
    tapClipTime = 0;
    tapQueued = false;
    tapComboGrace = 0;
    tapActionId++;
    strikeId++;
    mode = 'tap_combo';
    modeTime = 0;
  }

  function beginGuardTransition(nextGuardId, moveRight = 0, moveFwd = 0, inBind = false, defensiveOnly = false) {
    if (!GUARDS[nextGuardId]) return false;
    // If we JUST started a brief center/12-o'clock graze (< 0.22s) while sweeping:
    //   - Ochs -> opposite Ochs / Zwerch / Pflug (behind-head Umschlagen / Offline Behead)
    //   - Vom Tag -> Alber / Pflug_L / Pflug_R across brief Hub graze (Circle Feint!)
    let departId = currentGuard;
    const isOchsFrom = fromGuard === 'ochs_left' || fromGuard === 'ochs_right';
    const isOppFromLeft = fromGuard === 'ochs_left' && (nextGuardId === 'ochs_right' || nextGuardId === 'zwerch_right' || nextGuardId === 'pflug_right');
    const isOppFromRight = fromGuard === 'ochs_right' && (nextGuardId === 'ochs_left' || nextGuardId === 'zwerch_left' || nextGuardId === 'pflug_left');
    const isVomTagCircle = fromGuard === 'vom_tag' && currentGuard === 'zwerch_hub' &&
      (nextGuardId === 'alber' || nextGuardId === 'pflug_left' || nextGuardId === 'pflug_right' || nextGuardId === 'zwerch_left' || nextGuardId === 'zwerch_right');
    if (!defensiveOnly && mode === 'lever_move' && !activeTransition.isStrike && modeTime < 0.22 &&
      ((isOchsFrom && (currentGuard === 'vom_tag' || currentGuard === 'zwerch_hub') && (isOppFromLeft || isOppFromRight)) || isVomTagCircle)) {
      departId = fromGuard;
    }
    const bareShift = () => ({
          kind: 'parry_shift',
          arcStyle: 'direct',
          label: `방어 전환 (${GUARDS[departId]?.short ?? ''}→${GUARDS[nextGuardId]?.short ?? ''})`,
          isStrike: false,
          keepFeet: true,
          breaksBind: false,
          attackZone: null,
          edgeSign: 1,
          duration: 0.16,
          activeWindow: [0, 0],
          arcBoostFwd: 0.04,
          arcBoostUp: 0.02,
          weightShiftRight: 0,
          step: { fwd: 0, right: 0, leadFoot: 'keep', lift: 0 },
          damage: 0,
          counters: [],
        });
    let candidate = defensiveOnly ? bareShift() : classifyTransition(departId, nextGuardId, { inBind });
    let paid = false;
    // Into the guard that meets the coming blow: guard and cut in one. Too soon after the last cut, or out of breath, the
    // blade still gets there, as the bare guard: a defence is never refused for want of a cut.
    const answer = defensiveOnly || !answerShift ? null : answerShift(departId, nextGuardId, candidate);
    if (answer) {
      const ready = strikeCooldown <= 1e-4 && (!onConsumeStrikeStamina || onConsumeStrikeStamina(answer));
      if (ready) { candidate = answer; paid = true; }
      else if (candidate.isStrike) candidate = bareShift();
    }
    // Enforce mandatory 0.30s inter-attack delay!
    // Exception: intentional Bind-escape Umschlagen (`breaksBind`) from a standard clash (<= 0.31s; excludes 0.44s blocked-thrust penalty)
    // fires responsively without feeling stuck in a sword bind!
    const effectiveCd = (inBind && candidate.breaksBind && strikeCooldown <= 0.31) ? 0 : strikeCooldown;
    if (candidate.isStrike && effectiveCd > 1e-4) {
      queuedGuard = nextGuardId;
      return false;
    }
    if (candidate.isStrike && !paid && onConsumeStrikeStamina && !onConsumeStrikeStamina(candidate)) {
      queuedGuard = null;
      return false;
    }
    if (inBind && candidate.breaksBind) strikeCooldown = 0;
    fromGuard = departId;
    currentGuard = nextGuardId;
    queuedGuard = null;
    activeTransition = candidate;
    mode = 'lever_move';
    modeTime = 0;
    guardChangeAge = 0;
    snapshot.pivotSeq++;
    if (activeTransition.isStrike) {
      strikeId++;
      comboCount++;
    }
    computeSteeredStep(activeTransition.step, moveRight, moveFwd, steeredScratch);
    stepTotalFwd = steeredScratch.fwd;
    stepTotalRight = steeredScratch.right;
    stepPrevProgress = 0;
    snapshot.mode = mode;
    snapshot.fromGuard = fromGuard;
    snapshot.toGuard = currentGuard;
    snapshot.currentGuard = currentGuard;
    snapshot.transition = activeTransition;
    snapshot.stepTotalFwd = stepTotalFwd;
    snapshot.stepTotalRight = stepTotalRight;
    return true;
  }

  function enterLeverMode(moveRight = 0, moveFwd = 0) {
    releasePending = false;
    stanceGraceRemain = 0;
    startedFromGrace = false;
    comboCount = 0;
    tapQueued = false;
    hubDwellTimer = 0;
    const target = sectorOf(leverNx, leverNy, 'zwerch_hub', activeOuterEnterR, activeHubReturnR);
    if (mode === 'idle' || mode === 'tap_combo' || mode === 'lever_exit') {
      currentGuard = 'zwerch_hub';
      fromGuard = 'zwerch_hub';
      enterWeight = mode === 'lever_exit' ? snapshot.weight : 0;
      if (target !== 'zwerch_hub') {
        beginGuardTransition(target, moveRight, moveFwd);
      } else {
        activeTransition = classifyTransition('zwerch_hub', 'zwerch_hub');
        mode = 'lever_enter';
        modeTime = enterWeight * LEVER_CONFIG.enterBlendSec;
        guardChangeAge = 0;
        queuedGuard = null;
        stepTotalFwd = 0; stepTotalRight = 0; stepPrevProgress = 0;
      }
    } else if (target !== currentGuard) {
      beginGuardTransition(target, moveRight, moveFwd);
    }
  }

  function beginThrust(guardId, moveRight = 0, moveFwd = 0, inBind = false) {
    // STRICT anti-cancel & cooldown lock:
    //   - Vom Tag (12 o'clock high roof) does NOT thrust
    //   - NEVER cancel an active strike, lunge, deflect stagger, or steel clash with E-spam!
    //   - Respect full inter-attack strikeCooldown!
    if (guardId === 'vom_tag' || strikeCooldown > 1e-4) return false;
    if (mode === 'lever_move' || mode === 'lever_deflect' || mode === 'lever_clash') return false;
    if (onConsumeStrikeStamina && !onConsumeStrikeStamina({ kind: 'thrust', isStrike: true })) return false;
    const g = GUARDS[guardId] ?? GUARDS.zwerch_hub;
    // Map thrust attackZone to the 4 directional quadrants so Ochs (12~9 / 12~3) & Pflug (9~6 / 3~6)
    // defend matching high/low quadrant thrusts cleanly!
    const thrustZone = guardId === 'ochs_left' || guardId === 'zwerch_left' ? 'high_left'
      : guardId === 'ochs_right' || guardId === 'zwerch_right' ? 'high_right'
      : guardId === 'pflug_left' ? 'low_left'
      : guardId === 'pflug_right' ? 'low_right'
      : guardId === 'alber' ? 'low_center'
      : 'high_center';
    fromGuard = g.id;
    currentGuard = g.id;
    queuedGuard = null;
    activeTransition = {
      kind: 'thrust',
      arcStyle: 'thrust',
      label: `${g.short} → 큰 한걸음 정중앙 깊게 찌르기 (슈티히!)`,
      isStrike: true,
      breaksBind: false, // Blocked cleanly if opponent covers that quadrant with Ochs/Pflug steel!
      attackZone: thrustZone,
      edgeSign: 1,
      duration: LEVER_CONFIG.thrustDurationSec,
      activeWindow: [0.32, 0.62], // True lunge extension (~0.16s..0.30s; balanced with faster cuts!)
      cooldownSec: LEVER_CONFIG.thrustCooldownSec,
      poiseDamage: 20,
      interruptible: false,
      arcBoostFwd: 0.36,
      arcBoostUp: 0.0,
      weightShiftRight: 0,
      step: { fwd: 0.74, right: 0, leadFoot: g.x >= 0 ? 'right' : 'left', lift: 0.16 },
      damage: 16,
      counters: ['high_center', 'low_left', 'low_right'],
    };
    mode = 'lever_move';
    modeTime = 0;
    enterWeight = 1;
    releasePending = false;
    stanceGraceRemain = 0;
    snapshot.pivotSeq++;
    strikeId++;
    comboCount++;
    computeSteeredStep(activeTransition.step, moveRight, moveFwd, steeredScratch);
    stepTotalFwd = steeredScratch.fwd;
    stepTotalRight = steeredScratch.right;
    stepPrevProgress = 0;
    snapshot.mode = mode;
    snapshot.fromGuard = fromGuard;
    snapshot.toGuard = currentGuard;
    snapshot.currentGuard = currentGuard;
    snapshot.transition = activeTransition;
    snapshot.stepTotalFwd = stepTotalFwd;
    snapshot.stepTotalRight = stepTotalRight;
    return true;
  }

  // touch: { x, y } where the finger came down (x, y are the middle of the button).
  function pressStart(x = 0, y = 0, { immediate = false, moveRight = 0, moveFwd = 0, inBind = false, touch = null } = {}) {
    holdEnterSec = touch ? LEVER_CONFIG.touchHoldEnterSec : LEVER_CONFIG.holdEnterSec;
    dragEnterPx = touch ? LEVER_CONFIG.touchDragEnterPx : LEVER_CONFIG.dragEnterPx;
    downX = touch ? touch.x : NaN; downY = touch ? touch.y : NaN;
    // Do not interrupt an already-launching thrust if user rapid-taps a 2nd click mid-lunge!
    const thrustLaunching = mode === 'lever_move' && activeTransition.kind === 'thrust' && modeTime < 0.30;
    // 0.30s Double-Click Deep Thrust (all guards EXCEPT Vom Tag! Never cancels mid-strike or cooldown!):
    if (!thrustLaunching && mode !== 'lever_move' && mode !== 'lever_deflect' && mode !== 'lever_clash' &&
      strikeCooldown <= 1e-4 && lastStanceReleaseAge <= LEVER_CONFIG.doubleClickThrustSec && lastReleasedGuard && lastReleasedGuard !== 'vom_tag') {
      pressed = true;
      pressElapsed = 0;
      originX = x; originY = y;
      prevX = x; prevY = y;
      stickX = 0; stickY = 0;
      maxDragPx = 0;
      padImmediateMode = true;
      hubDwellTimer = 0; pendingSector = null; pendingSectorTimer = 0;
      releasePending = false;
      stanceGraceRemain = 0;
      lastStanceReleaseAge = 99;
      if (beginThrust(lastReleasedGuard, moveRight, moveFwd, inBind)) return 'thrust';
    }

    pressed = true;
    pressElapsed = 0;
    originX = x; originY = y;
    prevX = x; prevY = y;
    stickX = 0; stickY = 0;
    maxDragPx = 0;
    leverNx = 0; leverNy = 0; leverMag = 0;
    padImmediateMode = !!immediate;
    hubDwellTimer = 0;
    pendingSector = null;
    pendingSectorTimer = 0;
    releasePending = false;
    startedFromGrace = !immediate && (mode === 'lever_hold' || mode === 'lever_clash') && stanceGraceRemain > 0;
    stanceGraceRemain = 0;
    if (mode === 'lever_exit') {
      mode = 'lever_hold';
      modeTime = 0;
    }
    return 'start';
  }

  function applyStickClampAndTrigger(moveRight = 0, moveFwd = 0) {
    const rawDist = Math.hypot(stickX, stickY);
    const travel = Number.isFinite(downX) ? Math.hypot(prevX - downX, prevY - downY) : rawDist;
    if (travel > maxDragPx) maxDragPx = travel;

    // Hard-clamp stick strictly inside the circular lever boundary!
    const maxR = activeMaxRadiusPx;
    if (rawDist > maxR && rawDist > 1e-4) {
      const sc = maxR / rawDist;
      stickX *= sc;
      stickY *= sc;
    }
    const dist = Math.min(rawDist, maxR);
    const r = dist / maxR;
    if (dist > 1e-4) {
      leverNx = (stickX / dist) * r;
      leverNy = (stickY / dist) * r;
    } else {
      leverNx = 0; leverNy = 0;
    }
    leverMag = r;

    if ((mode === 'idle' || mode === 'tap_combo') && (padImmediateMode || dragged())) {
      enterLeverMode(moveRight, moveFwd);
    } else if (mode === 'lever_enter') {
      const hovered = sectorOf(leverNx, leverNy, 'zwerch_hub', activeOuterEnterR, activeHubReturnR);
      if (hovered !== 'zwerch_hub') {
        beginGuardTransition(hovered, moveRight, moveFwd);
      }
    }
  }

  function pressMove(x, y, { moveRight = 0, moveFwd = 0, absolute = false } = {}) {
    if (!pressed) return;
    if (absolute) {
      stickX = x - originX;
      stickY = -(y - originY);
    } else {
      stickX += x - prevX;
      stickY += -(y - prevY);
    }
    prevX = x;
    prevY = y;
    applyStickClampAndTrigger(moveRight, moveFwd);
  }

  // Relative delta movement for Pointer Lock (e.movementX, e.movementY) — cursor never leaves the circular lever!
  function pressMoveDelta(dx, dy, { moveRight = 0, moveFwd = 0 } = {}) {
    if (!pressed) return;
    stickX += dx;
    stickY -= dy;
    applyStickClampAndTrigger(moveRight, moveFwd);
  }

  function pressEnd() {
    if (!pressed) return 'none';
    pressed = false;
    const wasTap = !padImmediateMode &&
      ((mode === 'idle' || mode === 'tap_combo') || startedFromGrace) &&
      pressElapsed < holdEnterSec && !dragged();
    startedFromGrace = false;
    padImmediateMode = false;
    hubDwellTimer = 0;
    pendingSector = null;
    pendingSectorTimer = 0;
    leverNx = 0; leverNy = 0; leverMag = 0;

    if (wasTap) {
      if (mode === 'tap_combo') {
        // Buffer next combo hit (1타 -> 2타!) identically to WarriorV2Controller!
        tapQueued = true;
      } else {
        startTapComboHit();
      }
      return 'tap';
    }
    if (mode === 'lever_move') {
      queuedGuard = null;
      releasePending = true;
      stanceGraceRemain = LEVER_CONFIG.stanceReleaseGraceSec;
      lastStanceReleaseAge = 0;
      lastReleasedGuard = currentGuard;
    } else if (mode === 'lever_enter' || mode === 'lever_hold' || mode === 'lever_clash' || mode === 'lever_deflect') {
      queuedGuard = null;
      lastStanceReleaseAge = 0;
      lastReleasedGuard = currentGuard;
      // Keep active medieval longsword stance for 1.0s grace instead of dropping immediately to idle!
      // Enables 1-thumb mobile play: lift thumb off lever -> tap Wrestle button while stance & bind stay live!
      stanceGraceRemain = LEVER_CONFIG.stanceReleaseGraceSec;
      if (mode === 'lever_deflect' || mode === 'lever_enter') {
        releasePending = true;
      }
    }
    return 'release';
  }

  function beginWrestleThrow() {
    fromGuard = currentGuard;
    currentGuard = 'zwerch_hub';
    queuedGuard = null;
    activeTransition = {
      kind: 'wrestle_throw',
      arcStyle: 'wrestle_throw',
      label: '🤼 어깨 배 들이받기·무릎 감아 메치기',
      isStrike: false,
      breaksBind: true,
      attackZone: null,
      edgeSign: 1,
      duration: 0.72,
      activeWindow: [0.34, 0.52],
      arcBoostFwd: 0.14,
      arcBoostUp: 0.0,
      weightShiftRight: 0,
      step: { fwd: 0.42, right: 0, leadFoot: 'left', lift: 0.09 },
      damage: 0,
      counters: [],
    };
    mode = 'lever_move';
    modeTime = 0;
    enterWeight = 1;
    releasePending = !pressed;
    stanceGraceRemain = pressed ? 0 : LEVER_CONFIG.stanceReleaseGraceSec;
    snapshot.pivotSeq++;
    strikeId++;
    stepTotalFwd = 0.42;
    stepTotalRight = 0;
    stepPrevProgress = 0;
    snapshot.mode = mode;
    snapshot.active = true;
    snapshot.weight = 1;
    snapshot.fromGuard = fromGuard;
    snapshot.toGuard = currentGuard;
    snapshot.currentGuard = currentGuard;
    snapshot.transition = activeTransition;
    snapshot.stepTotalFwd = stepTotalFwd;
    snapshot.stepTotalRight = 0;
    return true;
  }

  function beginNeckExecution() {
    fromGuard = currentGuard;
    currentGuard = 'alber';
    queuedGuard = null;
    activeTransition = {
      kind: 'execute_neck',
      arcStyle: 'execute_neck',
      label: '⚔ 급소 검 꽂기 (-50% HP)',
      isStrike: true,
      breaksBind: true,
      attackZone: 'high_center',
      edgeSign: 1,
      duration: 0.96,
      activeWindow: [0.40, 0.68],
      arcBoostFwd: 0.06,
      arcBoostUp: 0.0,
      weightShiftRight: 0,
      step: { fwd: 0.22, right: 0, leadFoot: 'right', lift: 0.06 },
      damage: 50,
      counters: [],
    };
    mode = 'lever_move';
    modeTime = 0;
    enterWeight = 1;
    releasePending = !pressed;
    stanceGraceRemain = pressed ? 0 : LEVER_CONFIG.stanceReleaseGraceSec;
    snapshot.pivotSeq++;
    strikeId++;
    stepTotalFwd = 0.22;
    stepTotalRight = 0;
    stepPrevProgress = 0;
    snapshot.mode = mode;
    snapshot.active = true;
    snapshot.weight = 1;
    snapshot.fromGuard = fromGuard;
    snapshot.toGuard = currentGuard;
    snapshot.currentGuard = currentGuard;
    snapshot.transition = activeTransition;
    snapshot.stepTotalFwd = stepTotalFwd;
    snapshot.stepTotalRight = 0;
    return true;
  }

  function triggerThrust({ moveRight = 0, moveFwd = 0, inBind = false } = {}) {
    const g = (mode === 'idle' || mode === 'tap_combo') ? (lastStanceReleaseAge <= 0.5 ? lastReleasedGuard : 'ochs_left') : currentGuard;
    return beginThrust(g, moveRight, moveFwd, inBind);
  }

  // Immediately arrest an active strike at the EXACT 3D point of steel-on-steel blade collision!
  // Prevents the blocked sword from continuing through the defender's blade or body, locks it into
  // a live clash-bind recoil posture, and still allows immediate guard changes / Winding / Umschlagen!
  function arrestIntoClash(recoilPhase = 0.045, extraCooldownSec = 0) {
    if (mode === 'lever_move') {
      const dur = Math.max(0.08, activeTransition.duration);
      const curP = clamp(modeTime / dur, 0, 1);
      clashPhase = clamp(curP - recoilPhase, 0.16, 0.74);
      mode = 'lever_clash';
      modeTime = 0;
      strikeCooldown = Math.max(LEVER_CONFIG.strikeCooldownSec, extraCooldownSec);
      queuedGuard = null;
      stepTotalFwd = 0;
      stepTotalRight = 0;
      // Keep the departed guard side active so the fighter can immediately Wind or Umschlagen from clash!
      if (fromGuard && fromGuard !== 'zwerch_hub') currentGuard = fromGuard;
      snapshot.mode = mode;
      snapshot.phase = clashPhase;
      snapshot.activeCut = false;
      snapshot.currentGuard = currentGuard;
      snapshot.stepDeltaFwd = 0;
      snapshot.stepDeltaRight = 0;
      return true;
    }
    if (mode === 'tap_combo') {
      mode = 'lever_hold';
      modeTime = 0;
      currentGuard = 'zwerch_hub';
      fromGuard = 'zwerch_hub';
      enterWeight = 1;
      activeTransition = classifyTransition('zwerch_hub', 'zwerch_hub');
      tapQueued = false;
      snapshot.mode = mode;
      snapshot.active = true;
      snapshot.weight = 1;
      snapshot.tapAttack = false;
      snapshot.tapActiveHit = false;
      snapshot.activeCut = false;
      snapshot.currentGuard = currentGuard;
      return true;
    }
    return false;
  }

  // Knock the defender's sword forcibly into `toGuardId` (or blast it WIDE away on Vom Tag->Alber / Zwerch<->Zwerch!) + stagger!
  function applyDeflect(toGuardId, { staggerSec = 0.42, label = '검 튕겨남 (경직!)', wide = false, blowSide = 1, blowDown = false, blowBack = false } = {}) {
    const dest = GUARDS[toGuardId] ? toGuardId : 'alber';
    fromGuard = currentGuard;
    currentGuard = dest;
    queuedGuard = null;
    deflectStaggerSec = Math.max(0.24, staggerSec);
    const stepFwd = blowBack ? -0.42 : (wide ? -0.26 : -0.14);
    const stepRight = wide ? (blowSide * 0.22) : 0;
    activeTransition = {
      kind: wide ? 'deflect_wide' : 'deflect_recoil',
      arcStyle: wide ? 'wide_deflect' : 'direct',
      label,
      isStrike: false,
      breaksBind: true,
      attackZone: null,
      edgeSign: 1,
      duration: wide ? deflectStaggerSec : 0.22,
      activeWindow: [0, 0],
      arcBoostFwd: wide ? -0.10 : -0.06,
      arcBoostUp: dest === 'vom_tag' ? 0.14 : (blowDown ? -0.18 : -0.06),
      weightShiftRight: wide ? blowSide * 0.12 : 0,
      blowSide,
      blowDown,
      blowBack: !!blowBack,
      step: { fwd: stepFwd, right: stepRight, leadFoot: blowSide >= 0 ? 'left' : 'right', lift: wide ? 0.07 : 0.04 },
      damage: 0,
      counters: [],
    };
    mode = 'lever_deflect';
    modeTime = 0;
    enterWeight = 1;
    strikeCooldown = Math.max(strikeCooldown, deflectStaggerSec);
    stepTotalFwd = stepFwd;
    stepTotalRight = stepRight;
    stepPrevProgress = 0;
    snapshot.pivotSeq++;
    snapshot.mode = mode;
    snapshot.active = true;
    snapshot.weight = 1;
    snapshot.fromGuard = fromGuard;
    snapshot.toGuard = currentGuard;
    snapshot.currentGuard = currentGuard;
    snapshot.transition = activeTransition;
    snapshot.activeCut = false;
    snapshot.staggered = true;
    return true;
  }

  function triggerGuard(guardId, { moveRight = 0, moveFwd = 0, keepHolding = true, inBind = false, defensiveOnly = false } = {}) {
    if (!GUARDS[guardId]) return false;
    if (mode === 'lever_deflect') { queuedGuard = guardId; return false; }
    releasePending = !keepHolding;
    stanceGraceRemain = 0;
    if (mode === 'idle' || mode === 'tap_combo' || mode === 'lever_exit') {
      currentGuard = 'zwerch_hub';
      fromGuard = 'zwerch_hub';
      enterWeight = mode === 'lever_exit' ? snapshot.weight : 0;
      if (guardId === 'zwerch_hub') {
        activeTransition = classifyTransition('zwerch_hub', 'zwerch_hub', { inBind });
        mode = 'lever_enter';
        modeTime = enterWeight * LEVER_CONFIG.enterBlendSec;
        guardChangeAge = 0;
        queuedGuard = null;
      } else {
        beginGuardTransition(guardId, moveRight, moveFwd, inBind, defensiveOnly);
      }
      return true;
    }
    if (mode === 'lever_move') {
      if (defensiveOnly && !activeTransition.isStrike) {
        return beginGuardTransition(guardId, moveRight, moveFwd, inBind, true);
      }
      const isQuickUpgrade = !activeTransition.isStrike && (currentGuard === 'vom_tag' || currentGuard === 'zwerch_hub') && (
        (fromGuard === 'ochs_left' && (guardId === 'ochs_right' || guardId === 'zwerch_right' || guardId === 'pflug_right')) ||
        (fromGuard === 'ochs_right' && (guardId === 'ochs_left' || guardId === 'zwerch_left' || guardId === 'pflug_left')) ||
        (fromGuard === 'vom_tag' && currentGuard === 'zwerch_hub' && (guardId === 'alber' || guardId === 'pflug_left' || guardId === 'pflug_right'))
      );
      if (isQuickUpgrade) {
        return beginGuardTransition(guardId, moveRight, moveFwd, inBind, defensiveOnly);
      }
      const dur = Math.max(0.08, activeTransition.duration);
      const p = modeTime / dur;
      if (p < LEVER_CONFIG.chainPivotFrom) {
        queuedGuard = guardId;
        return true;
      }
      return beginGuardTransition(guardId, moveRight, moveFwd, inBind, defensiveOnly);
    }
    if (guardId === currentGuard) return true;
    return beginGuardTransition(guardId, moveRight, moveFwd, inBind, defensiveOnly);
  }

  // At once in this guard: somebody else has brought the sword there (a cut of the normal attack that is not run in here: v03/party/party-duelist.js).
  function standIn(guardId) {
    if (!GUARDS[guardId]) return false;
    fromGuard = currentGuard = guardId; queuedGuard = null; activeTransition = classifyTransition(guardId, guardId);
    mode = 'lever_hold'; modeTime = holdClock = guardChangeAge = strikeCooldown = 0; enterWeight = 1; releasePending = false; stanceGraceRemain = 0;
    stepTotalFwd = stepTotalRight = stepPrevProgress = 0;
    snapshot.mode = mode; snapshot.active = true; snapshot.weight = snapshot.phase = 1; snapshot.fromGuard = snapshot.toGuard = snapshot.currentGuard = guardId; snapshot.transition = activeTransition;
    snapshot.activeCut = false; snapshot.holdClock = snapshot.stepDeltaFwd = snapshot.stepDeltaRight = 0;
    return true;
  }

  function triggerTapAttack() {
    if (mode === 'tap_combo') { tapQueued = true; return; }
    if (mode === 'idle') startTapComboHit();
  }

  // Immediately drop stance/clash for an instant Dodge Roll without losing pointer-hold continuity!
  function cancelForDodge() {
    pressed = false;
    padImmediateMode = false;
    leverNx = 0; leverNy = 0; leverMag = 0;
    mode = 'idle';
    modeTime = 0;
    enterWeight = 0;
    queuedGuard = null;
    releasePending = false;
    stanceGraceRemain = 0;
    stepTotalFwd = 0; stepTotalRight = 0; stepPrevProgress = 0;
    snapshot.mode = 'idle';
    snapshot.active = false;
    snapshot.weight = 0;
    snapshot.activeCut = false;
    snapshot.tapAttack = false;
    snapshot.tapActiveHit = false;
    snapshot.stanceGraceRemain = 0;
    snapshot.stepDeltaFwd = 0;
    snapshot.stepDeltaRight = 0;
  }

  // Restore the fighter's exact previous guard smoothly right after a Dodge Roll finishes (defensive stance, NOT an attack)!
  function restoreGuardAfterDodge(guardId, { keepPressed = false, nx = 0, ny = 0 } = {}) {
    const dest = GUARDS[guardId] ? guardId : 'zwerch_hub';
    fromGuard = dest;
    currentGuard = dest;
    queuedGuard = null;
    activeTransition = classifyTransition(dest, dest);
    mode = 'lever_enter';
    modeTime = 0;
    guardChangeAge = 0;
    enterWeight = 0;
    releasePending = false;
    hubDwellTimer = 0;
    pendingSector = null;
    pendingSectorTimer = 0;
    stepTotalFwd = 0; stepTotalRight = 0; stepPrevProgress = 0;
    pressed = !!keepPressed;
    if (pressed) {
      const m = Math.hypot(nx, ny);
      const cnx = m > 1 ? nx / m : nx;
      const cny = m > 1 ? ny / m : ny;
      leverNx = cnx; leverNy = cny; leverMag = Math.min(1, m);
      stickX = cnx * activeMaxRadiusPx;
      stickY = cny * activeMaxRadiusPx;
      stanceGraceRemain = 0;
    } else {
      leverNx = 0; leverNy = 0; leverMag = 0;
      stickX = 0; stickY = 0;
      stanceGraceRemain = LEVER_CONFIG.stanceReleaseGraceSec;
      lastStanceReleaseAge = 0;
      lastReleasedGuard = dest;
    }
    snapshot.mode = mode;
    snapshot.active = true;
    snapshot.weight = 0;
    snapshot.fromGuard = dest;
    snapshot.toGuard = dest;
    snapshot.currentGuard = dest;
    snapshot.transition = activeTransition;
    snapshot.activeCut = false;
    snapshot.stanceGraceRemain = stanceGraceRemain;
    snapshot.stepDeltaFwd = 0;
    snapshot.stepDeltaRight = 0;
    return true;
  }

  function releaseToIdle() {
    pressed = false;
    padImmediateMode = false;
    hubDwellTimer = 0;
    pendingSector = null;
    pendingSectorTimer = 0;
    leverNx = 0; leverNy = 0; leverMag = 0;
    queuedGuard = null;
    stanceGraceRemain = 0;
    if (mode === 'lever_move') releasePending = true;
    else if (mode !== 'idle' && mode !== 'tap_combo') { mode = 'lever_exit'; modeTime = 0; }
  }

  function reset() {
    pressed = false;
    pressElapsed = 0;
    maxDragPx = 0;
    padImmediateMode = false;
    hubDwellTimer = 0;
    pendingSector = null;
    pendingSectorTimer = 0;
    leverNx = 0; leverNy = 0; leverMag = 0;
    mode = 'idle';
    modeTime = 0;
    currentGuard = 'zwerch_hub';
    fromGuard = 'zwerch_hub';
    queuedGuard = null;
    activeTransition = classifyTransition('zwerch_hub', 'zwerch_hub');
    releasePending = false;
    stanceGraceRemain = 0;
    startedFromGrace = false;
    comboCount = 0;
    strikeCooldown = 0;
    enterWeight = 0;
    lastStanceReleaseAge = 99;
    lastReleasedGuard = 'zwerch_hub';
    tapComboIndex = 0;
    tapQueued = false;
    tapComboGrace = 0;
    tapCut = null;
    stepTotalFwd = 0; stepTotalRight = 0; stepPrevProgress = 0;
    holdClock = 0;
    guardChangeAge = 99;
    snapshot.guardChangeAge = 99;
  }

  function step(dt, { moveRight = 0, moveFwd = 0, inBind = false } = {}) {
    const h = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0;
    let stepDeltaFwd = 0, stepDeltaRight = 0;
    let stepProgress = 0;
    if (guardChangeAge < 99) guardChangeAge += h;
    if (!pressed && lastStanceReleaseAge < 99) lastStanceReleaseAge += h;
    if (strikeCooldown > 0 && mode !== 'lever_move') {
      strikeCooldown = Math.max(0, strikeCooldown - h);
    }

    // Combo grace countdown when idle after 1st hit (V2_COMBO_GRACE = 0.8s)
    if (mode === 'idle' && tapComboGrace > 0) {
      tapComboGrace = Math.max(0, tapComboGrace - h);
      if (tapComboGrace === 0) tapComboIndex = 0;
    }

    if (pressed) {
      pressElapsed += h;
      if ((mode === 'idle' || mode === 'tap_combo') && (padImmediateMode || pressElapsed >= holdEnterSec)) {
        enterLeverMode(moveRight, moveFwd);
      }
    }

    // A finger that may still be a tap (in the grace after a cut the stance is up already) points nowhere yet.
    const undecided = Number.isFinite(downX) && !padImmediateMode && pressElapsed < holdEnterSec && !dragged();
    const rawHovered = !pressed ? 'zwerch_hub' : undecided ? currentGuard : sectorOf(leverNx, leverNy, currentGuard, activeOuterEnterR, activeHubReturnR);

    // Smart diagonal pass-through filter:
    //   1) Passing through center on a 5->11 or 12->6 slash is ignored unless dwelling >= hubDwellSec (0.14s).
    //   2) Grazing adjacent sectors (6,7,8,9,10 on a 5->11 sweep) is ignored until settled >= 55ms,
    //      EXCEPT big diagonal / opposite jumps (dist >= 1.35, e.g. 5->11, 11->5, 12->6, 9->3) which fire INSTANTLY!
    let effectiveHovered = currentGuard;
    if (pressed) {
      if (rawHovered === currentGuard) {
        hubDwellTimer = 0;
        pendingSector = null;
        pendingSectorTimer = 0;
        effectiveHovered = currentGuard;
      } else if (rawHovered === 'zwerch_hub' || leverMag < activeHubReturnR) {
        pendingSector = null;
        pendingSectorTimer = 0;
        hubDwellTimer += h;
        effectiveHovered = hubDwellTimer >= LEVER_CONFIG.hubDwellSec ? rawHovered : currentGuard;
      } else {
        hubDwellTimer = 0;
        const fromG = GUARDS[currentGuard] ?? GUARDS.zwerch_hub;
        const toG = GUARDS[rawHovered] ?? GUARDS.zwerch_hub;
        const jumpDist = Math.hypot(toG.x - fromG.x, toG.y - fromG.y);
        const isOchsToOchs = (currentGuard === 'ochs_left' && rawHovered === 'ochs_right') ||
          (currentGuard === 'ochs_right' && rawHovered === 'ochs_left');
        const isBoundToOchs = inBind && (rawHovered === 'ochs_left' || rawHovered === 'ochs_right') && rawHovered !== currentGuard;
        if (currentGuard === 'zwerch_hub' || jumpDist >= LEVER_CONFIG.directSlashDist || isOchsToOchs || isBoundToOchs) {
          // Instant response for Hub->Guard entry, opposite/diagonal cuts, Left<->Right Ochs Umschlagen, & Bind->Ochs escape!
          pendingSector = null;
          pendingSectorTimer = 0;
          effectiveHovered = rawHovered;
        } else {
          // When sweeping Left Ochs <-> Right Ochs across 12 o'clock Vom Tag, give Vom Tag a wider pass-through window (130ms)
          // so dragging from 11 -> 1 NEVER accidentally gets trapped in 12 o'clock Vom Tag!
          const grazingVomTagFromOchs = (currentGuard === 'ochs_left' || currentGuard === 'ochs_right') && rawHovered === 'vom_tag';
          const settleThreshold = grazingVomTagFromOchs ? 0.13 : LEVER_CONFIG.sectorSettleSec;
          if (pendingSector !== rawHovered) {
            pendingSector = rawHovered;
            pendingSectorTimer = 0;
          } else {
            pendingSectorTimer += h;
          }
          effectiveHovered = pendingSectorTimer >= settleThreshold ? rawHovered : currentGuard;
        }
      }
    } else {
      hubDwellTimer = 0;
      pendingSector = null;
      pendingSectorTimer = 0;
      effectiveHovered = 'zwerch_hub';
    }

    let tapRate = V2_ATTACK_BASE_RATE * (V2_MOTION_DEFAULTS[tapState] ?? 1);
    let tapActiveHit = false;

    if (mode === 'tap_combo') {
      const dur = durations[tapState] ?? 1.08;
      tapRate = V2_ATTACK_BASE_RATE * (V2_MOTION_DEFAULTS[tapState] ?? 1);
      tapClipTime += h * tapRate;
      const frac = clamp(tapClipTime / Math.max(0.1, dur), 0, 1);
      // In-game active blade windows: slash (~0.26..0.68), attack (~0.20..0.72); of the longsword's cuts: while the blade goes through
      const hit = tapCut ? TAP_BEATS[tapState].hit : null;
      tapActiveHit = hit ? (frac >= hit[0] && frac <= hit[1]) : tapState === 'slash' ? (frac >= 0.24 && frac <= 0.68) : (frac >= 0.18 && frac <= 0.74);

      if (tapClipTime >= dur) {
        if (tapQueued) {
          startTapComboHit();
        } else {
          mode = 'idle';
          modeTime = 0;
          tapComboGrace = tapState === 'slash' || tapCut ? V2_COMBO_GRACE : 0;
          if (tapState !== 'slash' && !tapCut) tapComboIndex = 0;
        }
      }
    } else if (mode === 'lever_enter') {
      modeTime += h;
      enterWeight = clamp(modeTime / LEVER_CONFIG.enterBlendSec, 0, 1);
      if (pressed && rawHovered !== currentGuard && (currentGuard === 'zwerch_hub' || rawHovered !== 'zwerch_hub')) {
        beginGuardTransition(rawHovered, moveRight, moveFwd);
      } else if (modeTime >= LEVER_CONFIG.enterBlendSec) {
        if (!pressed && releasePending) {
          releasePending = false;
          if (stanceGraceRemain > 1e-4) { mode = 'lever_hold'; modeTime = 0; }
          else { mode = 'lever_exit'; modeTime = 0; }
        } else {
          mode = 'lever_hold'; modeTime = 0;
        }
      }
    } else if (mode === 'lever_hold' || mode === 'lever_clash') {
      modeTime += h;
      holdClock += h;
      enterWeight = 1;
      if (pressed && effectiveHovered !== currentGuard) {
        beginGuardTransition(effectiveHovered, moveRight, moveFwd, inBind);
      } else if (queuedGuard && queuedGuard !== currentGuard && strikeCooldown <= 1e-4) {
        beginGuardTransition(queuedGuard, moveRight, moveFwd, inBind);
      } else if (mode === 'lever_clash' && !inBind && modeTime >= 0.32) {
        mode = 'lever_hold';
        modeTime = 0;
      } else if (!pressed && stanceGraceRemain > 0) {
        stanceGraceRemain = Math.max(0, stanceGraceRemain - h);
        if (stanceGraceRemain === 0) {
          mode = 'lever_exit';
          modeTime = 0;
        }
      }
    } else if (mode === 'lever_deflect') {
      modeTime += h;
      enterWeight = 1;
      const dur = Math.max(0.10, activeTransition.duration);
      const p = clamp(modeTime / dur, 0, 1);
      stepProgress = smooth(p);
      const dProg = Math.max(0, stepProgress - stepPrevProgress);
      stepPrevProgress = stepProgress;
      stepDeltaFwd = stepTotalFwd * dProg;
      stepDeltaRight = stepTotalRight * dProg;
      if (modeTime >= deflectStaggerSec) {
        if (releasePending && !pressed) {
          releasePending = false;
          if (stanceGraceRemain > 1e-4) {
            mode = 'lever_hold';
            modeTime = 0;
          } else {
            mode = 'lever_exit';
            modeTime = 0;
          }
        } else {
          mode = 'lever_hold';
          modeTime = 0;
        }
      }
    } else if (mode === 'lever_move') {
      const dur = Math.max(0.08, activeTransition.duration);
      modeTime += h;
      enterWeight = Math.min(1, enterWeight + h / LEVER_CONFIG.enterBlendSec);
      const p = clamp(modeTime / dur, 0, 1);

      // Explosive whip-synced lunge timing for deep Thrust, Behind-Head Offline Behead,
      // Vom Tag Bow-Coil 4x Dash-Circle (`circle_feint`), 360-deg Spin Cleave (`spin_cleave`) & Power Cuts!
      if (activeTransition.arcStyle === 'circle_feint') {
        // 0..0.18: coiled bow compression (0 forward); 0.18..0.76: explosive bow-snap 4x launch WHILE circling!
        const u = clamp((p - 0.18) / 0.58, 0, 1);
        stepProgress = u > 0 ? (1 - Math.pow(1 - u, 2.35)) : 0;
      } else if (activeTransition.arcStyle === 'spin_cleave') {
        stepProgress = smooth((p - 0.08) / 0.68);
      } else {
        stepProgress = activeTransition.arcStyle === 'thrust'
          ? smooth((p - 0.12) / 0.38)
          : (activeTransition.arcStyle === 'behind_head_behead'
            ? smooth((p - 0.22) / 0.36)
            : ((activeTransition.powerTier ?? 1) >= 2
              ? smooth((p - 0.10) / 0.42)
              : smooth((p - 0.14) / 0.50)));
      }
      const dProg = Math.max(0, stepProgress - stepPrevProgress);
      stepPrevProgress = stepProgress;
      stepDeltaFwd = stepTotalFwd * dProg;
      stepDeltaRight = stepTotalRight * dProg;

      if (pressed && effectiveHovered !== currentGuard) {
        queuedGuard = effectiveHovered;
      } else if (pressed && effectiveHovered === currentGuard) {
        queuedGuard = null;
      }

      // Guard shifts pivot quickly (and Ochs->VomTag/Hub or VomTag->Hub graze upgrades IMMEDIATELY into Umschlagen/Behead/Circle Feint!)
      const isOppTarget = (fromGuard === 'ochs_left' && (queuedGuard === 'ochs_right' || queuedGuard === 'zwerch_right' || queuedGuard === 'pflug_right')) ||
        (fromGuard === 'ochs_right' && (queuedGuard === 'ochs_left' || queuedGuard === 'zwerch_left' || queuedGuard === 'pflug_left')) ||
        (fromGuard === 'vom_tag' && currentGuard === 'zwerch_hub' && (queuedGuard === 'alber' || queuedGuard === 'pflug_left' || queuedGuard === 'pflug_right'));
      const quickOchsUpgrade = !activeTransition.isStrike && queuedGuard &&
        ((inBind && (queuedGuard === 'ochs_left' || queuedGuard === 'ochs_right')) ||
         ((currentGuard === 'vom_tag' || currentGuard === 'zwerch_hub') && isOppTarget));
      // A cut that answered one blow leaves for the next guard once its edge has passed, as the bare shift would have.
      const answered = activeTransition.answers && activeTransition.isStrike && p >= activeTransition.activeWindow[1];
      if (answered && queuedGuard && queuedGuard !== currentGuard) strikeCooldown = Math.max(strikeCooldown, LEVER_CONFIG.strikeCooldownSec);
      if ((!activeTransition.isStrike && (p >= 0.45 || quickOchsUpgrade) || answered) && queuedGuard && queuedGuard !== currentGuard &&
        beginGuardTransition(queuedGuard, moveRight, moveFwd, inBind)) {
        // Under way to the next guard.
      } else if (p >= 1) {
        if (activeTransition.isStrike) {
          strikeCooldown = Math.max(LEVER_CONFIG.strikeCooldownSec, activeTransition.cooldownSec ?? LEVER_CONFIG.strikeCooldownSec);
        }
        if (releasePending) {
          releasePending = false;
          if (!pressed && stanceGraceRemain > 1e-4) {
            mode = 'lever_hold';
            modeTime = 0;
          } else {
            mode = 'lever_exit';
            modeTime = 0;
          }
        } else {
          mode = 'lever_hold';
          modeTime = 0;
          // If a defensive (non-strike) guard shift was queued, apply it immediately!
          if (queuedGuard && queuedGuard !== currentGuard) {
            const nextTr = classifyTransition(currentGuard, queuedGuard, { inBind });
            if (!nextTr.isStrike || strikeCooldown <= 1e-4) {
              beginGuardTransition(queuedGuard, moveRight, moveFwd, inBind);
            }
          }
        }
      }
    } else if (mode === 'lever_exit') {
      modeTime += h;
      if (modeTime >= LEVER_CONFIG.exitBlendSec) {
        mode = 'idle';
        modeTime = 0;
        enterWeight = 0;
        currentGuard = 'zwerch_hub';
        fromGuard = 'zwerch_hub';
        comboCount = 0;
      }
    }

    const dur = Math.max(0.08, activeTransition.duration);
    let weight = 0;
    let phase = 1;
    let activeCut = false;

    if (mode === 'lever_enter') {
      weight = smooth(enterWeight);
      phase = weight;
    } else if (mode === 'lever_hold') {
      weight = 1;
      phase = 1;
    } else if (mode === 'lever_clash') {
      weight = 1;
      phase = clashPhase;
      activeCut = false;
    } else if (mode === 'lever_deflect') {
      weight = 1;
      phase = clamp(modeTime / Math.max(0.10, activeTransition.duration), 0, 1);
      activeCut = false;
    } else if (mode === 'lever_move') {
      weight = smooth(Math.max(0.35, enterWeight));
      phase = clamp(modeTime / dur, 0, 1);
      if (activeTransition.isStrike) {
        const [a0, a1] = activeTransition.activeWindow;
        activeCut = phase >= a0 && phase <= a1;
      }
    } else if (mode === 'lever_exit') {
      weight = 1 - smooth(modeTime / LEVER_CONFIG.exitBlendSec);
      phase = 1;
    }

    snapshot.mode = mode;
    snapshot.active = weight > 1e-4;
    snapshot.weight = weight;
    snapshot.fromGuard = fromGuard;
    snapshot.toGuard = currentGuard;
    snapshot.currentGuard = currentGuard;
    snapshot.transition = activeTransition;
    snapshot.phase = phase;
    snapshot.activeCut = activeCut;
    snapshot.strikeId = strikeId;
    snapshot.comboCount = comboCount;
    snapshot.tapAttack = mode === 'tap_combo';
    snapshot.tapState = tapState;
    snapshot.tapClipTime = tapClipTime;
    snapshot.tapRate = V2_ATTACK_BASE_RATE * (V2_MOTION_DEFAULTS[tapState] ?? 1);
    snapshot.tapActiveHit = tapActiveHit;
    snapshot.tapActionId = tapActionId;
    snapshot.tapCut = tapCut;
    snapshot.tapShare = clamp(tapClipTime / Math.max(0.1, durations[tapState] ?? 1.08), 0, 1);
    snapshot.tapHolds = !!tapCut && mode === 'idle' && tapComboGrace > 0;
    snapshot.leverActive = pressed && (mode === 'lever_enter' || mode === 'lever_hold' || mode === 'lever_move');
    snapshot.leverNx = leverNx;
    snapshot.leverNy = leverNy;
    snapshot.leverMag = leverMag;
    snapshot.hoveredGuard = rawHovered;
    snapshot.queuedGuard = queuedGuard;
    snapshot.stepDeltaFwd = stepDeltaFwd;
    snapshot.stepDeltaRight = stepDeltaRight;
    snapshot.stepProgress = stepProgress;
    snapshot.stepTotalFwd = stepTotalFwd;
    snapshot.stepTotalRight = stepTotalRight;
    snapshot.strikeCooldown = strikeCooldown;
    snapshot.stanceGraceRemain = (!pressed && (mode === 'lever_hold' || mode === 'lever_clash')) ? stanceGraceRemain : 0;
    snapshot.staggered = mode === 'lever_deflect';
    snapshot.holdClock = holdClock;
    snapshot.guardChangeAge = guardChangeAge;
    return snapshot;
  }

  function clearStrikeCooldown() {
    strikeCooldown = 0;
    snapshot.strikeCooldown = 0;
  }

  return {
    setClipDurations,
    setInputProfile,
    setGuardSet,
    pressStart,
    pressMove,
    pressMoveDelta,
    pressEnd,
    triggerGuard,
    triggerThrust,
    beginWrestleThrow,
    beginNeckExecution,
    standIn,
    triggerTapAttack,
    arrestIntoClash,
    applyDeflect,
    clearStrikeCooldown,
    shortenRecoveryForBreak: (cdSec = 0.06) => {
      if (strikeCooldown > cdSec) strikeCooldown = cdSec;
      if (mode === 'lever_move' && activeTransition?.isStrike) {
        activeTransition = { ...activeTransition, cooldownSec: Math.min(activeTransition.cooldownSec ?? LEVER_CONFIG.strikeCooldownSec, cdSec) };
      }
    },
    cancelForDodge,
    restoreGuardAfterDodge,
    releaseToIdle,
    reset,
    step,
    get state() { return snapshot; },
    get pressed() { return pressed; },
  };
}
