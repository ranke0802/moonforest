// MoonForest 0.4 Longsword 1:1 Duel System — Authentic German Longsword Guards (Leger),
// Per-Guard Defense Zone Coverage, Adjacent Parry-Shifts, Behind-Head Umschlagen, & Offline Steps (R4).
//
// Key Martial Rules (user-confirmed):
//   1. Every guard covers a specific defensive opening set (`defends`):
//        - Left/Right Ochs keep the hilt high beside/BEHIND the head line so the forte &
//          crossguard form a roof shielding the skull against an opponent's Vom Tag overhead strike!
//        - Pflug covers low/mid openings; Zwerch covers flank/high; Alber covers low; Vom Tag covers high center.
//   2. Adjacent 1-step guard changes (45 deg neighbors, e.g. Left Ochs <-> Vom Tag, Right Ochs <-> Right Zwerch)
//      are DEFENSIVE GUARD SHIFTS (`isStrike: false`, `kind: 'parry_shift'`) — moving the sword to defend
//      or Winden (drag/press while bound), NOT attacks!
//   3. Non-adjacent transitions (>= 2 steps) are full attacks WITH offline footwork & weight shift so
//      your body steps clear of the enemy's blade line while striking:
//        - Left Ochs (11) <-> Right Ochs (1) OR cross-side counter from a Bind:
//          `umschlagen` (`arcStyle: 'behind_head'`) — wrists, arms & blade rotate AWAY from the
//          bound opponent blade and whip BEHIND/OVER the head to strike the open opposite side!
//        - 12 Vom Tag -> 6 Alber: Scheitelhau (high_center) + slight offline advance step
//        - 11 -> 5 / 1 -> 7: Zornhau (high_right / high_left) + diagonal offline passing step
//        - 9 <-> 3: Zwerchhau (high_right / high_left; uses behind_head whip if bound!)
//        - 1 -> 5 / 11 -> 7 / 3 -> 7 / 9 -> 5 (flank break): Krumphau + wide offline side step
//        - Low -> High (6 -> 12, 5 -> 11, 7 -> 1): Unterhau (rising cut)
//
// Coordinate convention (warrior-v3 RHS, actor local):
//   +up = +Y, +fwd = +Z (toward enemy), +right = -X (screen right in 3rd-person view).
//   Note: warrior-v3 Head sits at Hips + (up: +0.444, fwd: -0.085, right: 0).

export const GUARD_SECTORS = Object.freeze([
  { id: 'vom_tag',      idx: 0, label: '폼 탁 (상단)',    short: '폼 탁',    clock: '12시',   angleMin: -22.5,  angleMax: 22.5,   x:  0.000, y:  1.000, color: '#f2d072' },
  { id: 'ochs_right',   idx: 1, label: '우 옥스 (소뿔)',  short: '우 옥스',  clock: '1~2시',  angleMin:  22.5,  angleMax: 67.5,   x:  0.707, y:  0.707, color: '#f08b5b' },
  { id: 'zwerch_right', idx: 2, label: '우 즈버크',       short: '우 즈버크', clock: '3시',    angleMin:  67.5,  angleMax: 112.5,  x:  1.000, y:  0.000, color: '#7cd4f5' },
  { id: 'pflug_right',  idx: 3, label: '우 플루크 (쟁기)', short: '우 플루크', clock: '4~5시',  angleMin: 112.5,  angleMax: 157.5,  x:  0.707, y: -0.707, color: '#c795f2' },
  { id: 'alber',        idx: 4, label: '알버 (하단)',     short: '알버',     clock: '6시',    angleMin: 157.5,  angleMax: 180.0,  x:  0.000, y: -1.000, color: '#9cd9a0' },
  { id: 'pflug_left',   idx: 5, label: '좌 플루크 (쟁기)', short: '좌 플루크', clock: '7~8시',  angleMin: -157.5, angleMax: -112.5, x: -0.707, y: -0.707, color: '#c795f2' },
  { id: 'zwerch_left',  idx: 6, label: '좌 즈버크',       short: '좌 즈버크', clock: '9시',    angleMin: -112.5, angleMax: -67.5,  x: -1.000, y:  0.000, color: '#7cd4f5' },
  { id: 'ochs_left',    idx: 7, label: '좌 옥스 (소뿔)',  short: '좌 옥스',  clock: '10~11시', angleMin: -67.5,  angleMax: -22.5,  x: -0.707, y:  0.707, color: '#f08b5b' },
]);

export const HUB_META = Object.freeze({
  id: 'zwerch_hub',
  idx: -1,
  label: '즈버크하우 태세',
  short: '즈버크',
  clock: '중앙',
  x: 0, y: 0,
  color: '#e8d49c',
});

// Defense zone labels (defender's anatomical perspective, facing opponent)
export const ZONE_LABELS = Object.freeze({
  high_center: '12시 상단',
  high_left:   '12~9시(좌상)',
  high_right:  '12~3시(우상)',
  low_center:  '6시 하단',
  low_left:    '9~6시(좌하)',
  low_right:   '3~6시(우하)',
});

// Heroic, Athletic German Longsword Silhouettes (Upright Spine, Narrow-Athletic Passing Stance,
// Heavy Dropped Elbows, Bold Forward Guard Projection) + STRICT 4-Guard Defensive Coverage (`defends`):
//   - ONLY Ochs (Left 12~9, Right 12~3) and Pflug (Left 9~6, Right 3~6) can defend cuts & thrusts!
//   - Vom Tag (12), Alber (6), Left/Right Zwerch (9/3) and Hub are ATTACK-ONLY stances (`defends: []`)!
export const GUARDS = Object.freeze({
  // Central Front Guard: Longpoint (Langort) — arms extended cleanly forward on centerline,
  // horizontal-forward blade with TRUE EDGE DOWN (-Up) so curved wolf/alpha fang blades face cleanly downward!
  zwerch_hub: Object.freeze({
    ...HUB_META,
    isHub: true,
    defends: Object.freeze([]),
    defendsLabel: '롱포인트 · 찌르기 방어 (옥스↔옥스·강타 불가)',
    guard:  [0.30, 0.54,  0.00],
    blade:  [0.06, 0.998, 0.00],
    edge:   [-0.998, 0.06, 0.00],
    poleR:  [-0.50, 0.34,  0.80],
    poleL:  [-0.50, 0.34, -0.80],
    hips:   { drop: 0.078, fwd: 0.03, right: 0.00, yaw: -0.14, pitch: 0.05, roll: 0.00 },
    spine:  { yaw: -0.06, pitch: 0.06, roll: 0.00 },
    stance: { lFwd: 0.32, lRight: -0.14, rFwd: -0.29, rRight: 0.15 },
  }),

  // 12 o'clock: Vom Tag (Deep Behind-Back Winding Roof Guard — Meyer style!)
  // Rear leg bent supporting coiled back-shifted weight while lead leg extends LONG & STRAIGHT forward,
  // and blade tilts deeply downward-behind the back resting close along the spine ready for Circle Feint!
  vom_tag: Object.freeze({
    ...GUARD_SECTORS[0],
    isHub: false,
    defends: Object.freeze([]),
    defendsLabel: '공격 전용 (등 뒤 밀착 와인딩 · 서클 페인트)',
    guard:  [0.54, -0.02,  0.26],
    blade:  [-0.60, -0.80, 0.04],
    edge:   [0.80, -0.60,  0.14],
    poleR:  [-0.74, 0.64,  0.20],
    poleL:  [-0.42, 0.70, -0.57],
    hips:   { drop: 0.108, fwd: -0.06, right: 0.02, yaw: -0.40, pitch: -0.06, roll: 0.00 },
    spine:  { yaw: -0.24, pitch: -0.07, roll: 0.00 },
    stance: { lFwd: 0.36, lRight: -0.13, rFwd: -0.26, rRight: 0.16 },
  }),

  // 1~2 o'clock: Right Ochs — DEFENDS 12~3 o'clock cuts & thrusts!
  // Left foot forward, crossed forearms (verschränkt, left elbow cleanly dropped below shoulder),
  // hilt high beside/above right temple so the eyes look cleanly out beneath the horizontal roof crossguard,
  // with the point aimed dead-center at the opponent's face!
  ochs_right: Object.freeze({
    ...GUARD_SECTORS[1],
    isHub: false,
    defends: Object.freeze(['high_center', 'high_right']),
    defendsLabel: '12~3시 방어 (베기·찌르기)',
    guard:  [0.57, 0.28,  0.20],
    blade:  [-0.008, 0.988, -0.154],
    edge:   [0.77,  0.12,  0.62],
    poleR:  [ 0.14, 0.42,  0.90],
    poleL:  [-0.86, 0.38, -0.34],
    hips:   { drop: 0.086, fwd: 0.025, right: 0.03, yaw: -0.36, pitch: 0.04, roll: -0.03 },
    spine:  { yaw: -0.22, pitch: 0.04, roll: -0.03 },
    stance: { lFwd: 0.32, lRight: -0.14, rFwd: -0.29, rRight: 0.16 },
  }),

  // 3 o'clock: Right Zwerch — post-swing threatening finish: hands extended to right flank,
  // blade point aimed squarely back toward the opponent's throat/face!
  zwerch_right: Object.freeze({
    ...GUARD_SECTORS[2],
    isHub: false,
    defends: Object.freeze([]),
    defendsLabel: '공격 전용 (방어 불가)',
    guard:  [0.30, 0.42,  0.23],
    blade:  [0.06, 0.955, -0.29],
    edge:   [0.48, 0.24,  0.84],
    poleR:  [-0.36, 0.36,  0.86],
    poleL:  [-0.42, 0.56, -0.71],
    hips:   { drop: 0.086, fwd: 0.03, right: 0.04, yaw: -0.28, pitch: 0.05, roll: -0.03 },
    spine:  { yaw: -0.18, pitch: 0.05, roll: -0.03 },
    stance: { lFwd: -0.29, lRight: -0.14, rFwd: 0.32, rRight: 0.16 },
  }),

  // 4~5 o'clock: Right Pflug — DEFENDS 3~6 o'clock cuts & thrusts!
  // Authentic Liechtenauer non-crossed Pflug: LEFT foot forward, hands coiled beside right hip-flank
  // (compact athletic elbows ready to explode into a thrust), point aimed dead-center at opponent's throat!
  pflug_right: Object.freeze({
    ...GUARD_SECTORS[3],
    isHub: false,
    defends: Object.freeze(['low_center', 'low_right']),
    defendsLabel: '3~6시 방어 (베기·찌르기)',
    guard:  [0.12, 0.31,  0.18],
    blade:  [0.260, 0.955, -0.145],
    edge:   [-0.82, 0.28,  0.50],
    poleR:  [-0.76, 0.26,  0.59],
    poleL:  [-0.50, 0.56, -0.66],
    hips:   { drop: 0.086, fwd: 0.03, right: 0.03, yaw: -0.30, pitch: 0.06, roll: -0.03 },
    spine:  { yaw: -0.18, pitch: 0.06, roll: -0.03 },
    stance: { lFwd: 0.32, lRight: -0.15, rFwd: -0.29, rRight: 0.16 },
  }),

  // 6 o'clock: Alber (Fool's Guard) — upright inviting stance, hands lowered cleanly to hip/thigh level
  // with relaxed downward-angled arms, point lowered toward the ground inviting an overhead cut!
  // edge: the true edge looks at the ground, back and quillon up (author 2026-12-30: "검 면을 아래로 두는게 아니라 검 날을 아래로"; before, the flat did).
  // placed: the edge its cuts are worked out with, as ever: hilt and point go where they always went, so that no blow changes.
  // rest: where hilt and point are while the guard is held, seen from the hips (30 deg down, the hilt 12 cm lower than its cuts set out from and end at: with the
  // edge down no body can hold it up there); run: in the In-Stance sprint. longsword-biomechanics.js evalGuardPose, layBlade; the arms: sword-arm-routes.js.
  alber: Object.freeze({
    ...GUARD_SECTORS[4],
    isHub: false,
    defends: Object.freeze([]),
    defendsLabel: '공격 전용 (방어 불가)',
    guard:  [-0.04, 0.34,  0.02],
    blade:  [-0.66, 0.75,  0.00],
    edge:   [-0.75, -0.66,  0.00],
    placed: [-0.28, -0.25, -0.93],
    rest:   Object.freeze({ guard: [-0.126, 0.454, 0.00], blade: [-0.500, 0.866, 0.00], run: Object.freeze({ guard: [-0.120, 0.300, 0.00], blade: [-0.469, 0.883, 0.00] }) }),
    poleR:  [-0.80, 0.18,  0.57],
    poleL:  [-0.80, 0.18, -0.57],
    hips:   { drop: 0.078, fwd: 0.03, right: 0.00, yaw: 0.10, pitch: 0.06, roll: 0.00 },
    spine:  { yaw: 0.05, pitch: 0.07, roll: 0.00 },
    stance: { lFwd: -0.29, lRight: -0.14, rFwd: 0.32, rRight: 0.14 },
  }),

  // 7~8 o'clock: Left Pflug — DEFENDS 9~6 o'clock cuts & thrusts!
  // Authentic Liechtenauer non-crossed Pflug: RIGHT foot forward, hands coiled beside left hip-flank
  // with left elbow tucked naturally down by the ribs, point rising aggressively dead-center toward throat!
  pflug_left: Object.freeze({
    ...GUARD_SECTORS[5],
    isHub: false,
    defends: Object.freeze(['low_center', 'low_left']),
    defendsLabel: '9~6시 방어 (베기·찌르기)',
    guard:  [0.12, 0.31, -0.16],
    blade:  [0.260, 0.957,  0.132],
    edge:   [-0.82, 0.28, -0.50],
    poleR:  [-0.50, 0.56,  0.66],
    poleL:  [-0.88, 0.16, -0.45],
    hips:   { drop: 0.086, fwd: 0.03, right: -0.03, yaw: 0.30, pitch: 0.06, roll: 0.03 },
    spine:  { yaw: 0.18, pitch: 0.06, roll: 0.03 },
    stance: { lFwd: -0.29, lRight: -0.16, rFwd: 0.32, rRight: 0.15 },
  }),

  // 9 o'clock: Left Zwerch — post-swing threatening finish: hands extended to left flank,
  // blade point aimed squarely back toward the opponent's throat/face!
  zwerch_left: Object.freeze({
    ...GUARD_SECTORS[6],
    isHub: false,
    defends: Object.freeze([]),
    defendsLabel: '공격 전용 (방어 불가)',
    guard:  [0.30, 0.42, -0.21],
    blade:  [0.06, 0.955,  0.29],
    edge:   [0.48, 0.24, -0.84],
    poleR:  [-0.42, 0.56,  0.71],
    poleL:  [-0.72, 0.24, -0.65],
    hips:   { drop: 0.086, fwd: 0.03, right: -0.04, yaw: 0.28, pitch: 0.05, roll: 0.03 },
    spine:  { yaw: 0.18, pitch: 0.05, roll: 0.03 },
    stance: { lFwd: 0.32, lRight: -0.16, rFwd: -0.29, rRight: 0.14 },
  }),

  // 10~11 o'clock: Left Ochs — DEFENDS 12~9 o'clock cuts & thrusts!
  // Right foot forward, open uncrossed arms, hilt beside/above left temple with horizontal roof crossguard
  // & point aimed dead-center at opponent's face!
  ochs_left: Object.freeze({
    ...GUARD_SECTORS[7],
    isHub: false,
    defends: Object.freeze(['high_center', 'high_left']),
    defendsLabel: '12~9시 방어 (베기·찌르기)',
    guard:  [0.54, 0.26, -0.20],
    blade:  [0.024, 0.988,  0.153],
    edge:   [0.78,  0.10, -0.62],
    poleR:  [-0.25, 0.62,  0.74],
    poleL:  [-0.38, 0.48, -0.79],
    hips:   { drop: 0.086, fwd: 0.025, right: -0.03, yaw: 0.30, pitch: 0.04, roll: 0.03 },
    spine:  { yaw: 0.16, pitch: 0.04, roll: 0.03 },
    stance: { lFwd: -0.29, lRight: -0.16, rFwd: 0.32, rRight: 0.14 },
  }),
});

export const GUARD_IDS = Object.freeze(Object.keys(GUARDS));
export const OUTER_GUARD_IDS = Object.freeze(GUARD_SECTORS.map(s => s.id));

// Circular 8-way distance between two outer guards (0..4; 1 = immediately adjacent 45-deg neighbor!)
export function guardStepDistance(fromId, toId) {
  const a = GUARDS[fromId], b = GUARDS[toId];
  if (!a || !b || a.isHub || b.isHub) return 0;
  const d = Math.abs(a.idx - b.idx);
  return Math.min(d, 8 - d);
}

// Does `defenderGuardId` cover an incoming attack aimed at `attackZone` (in defender's anatomical frame)?
// Note: attacker's 'high_right' (attacker's right side) lands on defender's 'high_left' (facing each other)!
export function mirrorZoneToDefender(attackerZone) {
  if (attackerZone === 'high_left') return 'high_right';
  if (attackerZone === 'high_right') return 'high_left';
  if (attackerZone === 'low_left') return 'low_right';
  if (attackerZone === 'low_right') return 'low_left';
  if (attackerZone === 'low_center') return 'low_center';
  return 'high_center';
}

export function doesGuardDefendAttack(defenderGuardId, attackerZone) {
  const g = GUARDS[defenderGuardId];
  if (!g || !attackerZone) return false;
  const defZone = mirrorZoneToDefender(attackerZone);
  return g.defends.includes(defZone);
}

export const COMBAT_BALANCE = Object.freeze({
  maxPoise: 100,
  guardCampGraceSec: 1.2,      // Holding passive guard >1.2s stops poise recovery & drains poise
  guardCampDrainPerSec: 14,    // Prevents infinite passive turtling
  guardCampFloor: 5,           // Camping drains down to 5 -> a single follow-up breaks guard!
  poiseRecoverPerSec: 26,      // Fast poise recovery when moving/attacking/resetting
  poiseBreakStaggerSec: 0.35,  // Guard-collapse stagger when Poise hits 0
  optimalMeasureMinM: 1.05,    // Longsword sweet-spot starts at >=1.05m (cramped clinch reduces cut power!)
  clinchCutDmgScale: 0.55,     // Cuts inside <1.05m deal reduced damage (encourages real measure!)
  counterInterruptBonus: 10,   // Fast thrust/cut interrupting slow breaker/Umschlagen windup
  thrownDownWindowSec: 2.0,    // Tight, thrilling window to land the -50% HP neck plunge
  passiveContactCdSec: 1.40,   // Prevents close-range blade-rubbing cheese
  passiveContactMaxDistM: 1.15,// Idle mid-range guard never farms free passive tip damage!
  bladeDefendEngageM: 0.24,    // Tighter real steel parry proximity (was 0.30m)
  // Differentiated Cut vs Thrust damage: Cuts own high lethality (Head 30 / Armor 9);
  // Thrusts own fast speed & interrupt utility (Head 16 / Armor 7, +10 on Breaker counter-interrupt!)
  cutHeadDmg: 30,
  cutArmorDmg: 9,
  thrustHeadDmg: 16,
  thrustArmorDmg: 7,
  passiveHeadDmg: 3,
  passiveArmorDmg: 1,
  thrustBlockedPoisePenalty: 18, // Blocked thrust drains attacker poise & opens counter window
});

// Complete Martial Guard-vs-Attack Matchup Resolver (Balanced Liechtenauer Rock-Paper-Scissors):
//   0. Guard Breakers (Vom Tag -> Alber AND Left Zwerch <-> Right Zwerch):
//      Break Ochs, Front Zwerch Hub, and Pflug guards — blasting the defender's blade WIDE away
//      with a crisp 0.30s stagger (`deflect_wide`). Countered by fast Thrust interrupt or Shift Dodge!
//   1. Alber -> Vom Tag rising beat vs Front Zwerch Hub (`zwerch_hub`):
//      Knocks opponent's blade UPWARD into `vom_tag` posture + 0.34s stagger!
//   2. Front Zwerch Hub (`zwerch_hub`):
//      - Defends all Thrusts (`kind === 'thrust'`)!
//      - Vulnerable to ALL cuts (Zornhau, Unterhau, Umschlagen) and Guard Breakers!
//   3. Ochs (`ochs_left` / `ochs_right`):
//      - Defends matching upper-quadrant cuts & thrusts (12~9 / 12~3), INCLUDING a predicted
//        behind-head Umschlagen arriving on that Ochs's defended side (no unblockable Ochs spam!).
//      - CANNOT defend Pflug -> Ochs / Vom Tag rising attacks (clean bypass!) or Guard Breakers!
//   4. Pflug (`pflug_left` / `pflug_right`):
//      - Defends matching lower-quadrant cuts & thrusts (9~6 / 3~6), including Alber -> Vom Tag!
//      - Vulnerable to upper Zornhau cuts & Guard Breakers; serves as the counter hub against Ochs!
//   5. Vom Tag / Alber / Left & Right Zwerch: ATTACK-ONLY (cannot passively defend).
export function evaluateGuardMatchup(defenderGuardId, attackerFromGuard, attackerToGuard, transition) {
  const defG = GUARDS[defenderGuardId];
  if (!defG || !transition) return { outcome: 'bypass', deflectToGuard: null, staggerSec: 0, reason: 'none' };

  const isThrust = transition.kind === 'thrust' || transition.arcStyle === 'thrust';
  const isOchsToOchs = (attackerFromGuard === 'ochs_left' && attackerToGuard === 'ochs_right') ||
    (attackerFromGuard === 'ochs_right' && attackerToGuard === 'ochs_left');
  const isVomTagToAlber = attackerFromGuard === 'vom_tag' && attackerToGuard === 'alber';
  const isZwerchCross = (attackerFromGuard === 'zwerch_left' && attackerToGuard === 'zwerch_right') ||
    (attackerFromGuard === 'zwerch_right' && attackerToGuard === 'zwerch_left');
  const isVomTagToPflug = attackerFromGuard === 'vom_tag' && (attackerToGuard === 'pflug_left' || attackerToGuard === 'pflug_right');
  const isAlberToVomTag = attackerFromGuard === 'alber' && attackerToGuard === 'vom_tag';
  const isPflugRising = (attackerFromGuard === 'pflug_left' || attackerFromGuard === 'pflug_right') &&
    (attackerToGuard === 'ochs_left' || attackerToGuard === 'ochs_right' || attackerToGuard === 'vom_tag');

  // 0. HEAVY GUARD BREAKERS — Vom Tag -> Alber (overhead cleave) OR Zwerch <-> Zwerch (horizontal whip):
  //    Knocks Ochs, Front Zwerch Hub, and Pflug blades WIDE away + 0.30s stagger!
  const isGuardStance = defenderGuardId === 'zwerch_hub' ||
    defenderGuardId === 'ochs_left' || defenderGuardId === 'ochs_right' ||
    defenderGuardId === 'pflug_left' || defenderGuardId === 'pflug_right';
  if (isGuardStance && (isVomTagToAlber || isZwerchCross)) {
    if (isZwerchCross) {
      const blowSide = attackerToGuard === 'zwerch_right' ? -1 : 1;
      const deflectToGuard = blowSide < 0 ? 'zwerch_left' : 'zwerch_right';
      return {
        outcome: 'deflect_wide',
        deflectToGuard,
        staggerSec: 0.30,
        wide: true,
        blowSide,
        blowDown: false,
        reason: 'zwerch_cross_blows_blade',
      };
    }
    const blowSide = defenderGuardId === 'ochs_left' || defenderGuardId === 'pflug_left' ? -1 : 1;
    const deflectToGuard = defenderGuardId === 'zwerch_hub' ? 'alber'
      : (blowSide < 0 ? 'pflug_left' : 'pflug_right');
    return {
      outcome: 'deflect_wide',
      deflectToGuard,
      staggerSec: 0.30,
      wide: true,
      blowSide,
      blowDown: true,
      reason: 'vom_tag_alber_blows_blade',
    };
  }

  // 1. Alber -> Vom Tag rising beat against Front Zwerch Hub -> knocks blade UP into Vom Tag + stagger!
  if (isAlberToVomTag && defenderGuardId === 'zwerch_hub') {
    return { outcome: 'deflect_up_vom_tag', deflectToGuard: 'vom_tag', staggerSec: 0.34, reason: 'alber_lifts_zwerch' };
  }

  // 2. Front Zwerch Hub (`zwerch_hub`): defends Thrusts; vulnerable to Ochs<->Ochs & all cuts!
  if (defenderGuardId === 'zwerch_hub') {
    if (isOchsToOchs) {
      return { outcome: 'bypass', deflectToGuard: null, staggerSec: 0, reason: 'hub_vulnerable' };
    }
    if (isVomTagToPflug) {
      const dirGuard = attackerToGuard === 'pflug_right' ? 'pflug_left' : 'pflug_right';
      return { outcome: 'deflect_heavy', deflectToGuard: dirGuard, staggerSec: 0.32, reason: 'vom_tag_knocks_blade' };
    }
    if (isThrust) {
      return { outcome: 'defend', deflectToGuard: null, staggerSec: 0, reason: 'hub_parries_thrust' };
    }
    return { outcome: 'bypass', deflectToGuard: null, staggerSec: 0, reason: 'hub_open_to_cut' };
  }

  // 3. Ochs (`ochs_left` / `ochs_right`): CANNOT defend Pflug -> Ochs / Vom Tag rising attacks!
  //    Balanced Umschlagen: Left->Right Ochs beats Right Ochs (the bound side), BUT is defended if
  //    the defender reads it and switches to Left Ochs (matching the arrival quadrant)!
  if (defenderGuardId === 'ochs_left' || defenderGuardId === 'ochs_right') {
    if (isPflugRising) {
      return { outcome: 'bypass', deflectToGuard: null, staggerSec: 0, reason: 'ochs_vulnerable_to_pflug_rise' };
    }
    if (isVomTagToPflug) {
      const knocked = attackerToGuard === 'pflug_right' ? 'pflug_left' : 'pflug_right';
      return { outcome: 'deflect_heavy', deflectToGuard: knocked, staggerSec: 0.32, reason: 'vom_tag_pflug_deflects' };
    }
    if (doesGuardDefendAttack(defenderGuardId, transition.attackZone)) {
      return { outcome: 'defend', deflectToGuard: null, staggerSec: 0, reason: 'ochs_quadrant_defend' };
    }
    return { outcome: 'bypass', deflectToGuard: null, staggerSec: 0, reason: 'ochs_outside_zone' };
  }

  // 4. Pflug (`pflug_left` / `pflug_right`): defends 9~6 / 3~6 cuts & thrusts (including low Umschlagen on matching side!)
  if (defenderGuardId === 'pflug_left' || defenderGuardId === 'pflug_right') {
    if (isVomTagToPflug) {
      const knocked = attackerToGuard === 'pflug_right' ? 'pflug_left' : 'pflug_right';
      return { outcome: 'deflect_heavy', deflectToGuard: knocked, staggerSec: 0.32, reason: 'vom_tag_knocks_pflug' };
    }
    if (doesGuardDefendAttack(defenderGuardId, transition.attackZone)) {
      return { outcome: 'defend', deflectToGuard: null, staggerSec: 0, reason: 'pflug_quadrant_defend' };
    }
    return { outcome: 'bypass', deflectToGuard: null, staggerSec: 0, reason: 'pflug_outside_zone' };
  }

  // 5. Attack-only stances (Vom Tag, Alber, Left/Right Zwerch) cannot passively defend!
  return { outcome: 'bypass', deflectToGuard: null, staggerSec: 0, reason: 'attack_only_stance' };
}

// Classify ANY Guard A -> Guard B transition!
//   - Hub <-> Guard OR Adjacent 1-step neighbor (`stepDist === 1`): DEFENSIVE PARRY SHIFT (`isStrike: false`!)
//   - Left Ochs (11) <-> Right Ochs (1) OR cross-side move while bound (`inBind`):
//     BEHIND-HEAD UMSCHLAGEN (`arcStyle: 'behind_head'`, wraps over/behind head to attack the opposite opening!)
//   - Non-adjacent (>= 2 steps): Authentic Meisterhau strike + offline evasive step & weight shift!
export function classifyTransition(fromId, toId, { inBind = false } = {}) {
  const from = GUARDS[fromId] ?? GUARDS.zwerch_hub;
  const to = GUARDS[toId] ?? GUARDS.zwerch_hub;

  const isTargetOchs = toId === 'ochs_left' || toId === 'ochs_right';

  // 0. BIND ESCAPE TO OCHS FROM HUB (e.g. Front Zwerch Hub bound -> push Left/Right Ochs):
  //    Immediately breaks the bind & whips behind the head (Umschlagen) to strike the opposite head opening!
  if (inBind && from.isHub && isTargetOchs) {
    const goingRight = toId === 'ochs_right';
    return {
      kind: goingRight ? 'umschlagen_right' : 'umschlagen_left',
      arcStyle: 'behind_head',
      whipDir: goingRight ? 1 : -1,
      stepDist: 2,
      powerTier: 2,
      lungeScale: 0.65,
      arcScale: 1.25,
      label: goingRight
        ? '움슐라겐 (머리 뒤 회전 → 우측 반대편 공격!)'
        : '움슐라겐 (머리 뒤 회전 → 좌측 반대편 공격!)',
      isStrike: true,
      breaksBind: true,
      attackZone: goingRight ? 'high_right' : 'high_left',
      edgeSign: goingRight ? 1 : -1,
      duration: 0.38,
      activeWindow: [0.36, 0.78],
      cooldownSec: 0.20,
      poiseDamage: 30,
      interruptible: true,
      arcBoostFwd: 0.34,
      arcBoostUp: 0.18,
      weightShiftRight: goingRight ? 0.09 : -0.09,
      step: { fwd: 0.74, right: goingRight ? 0.18 : -0.18, leadFoot: goingRight ? 'right' : 'left', lift: 0.14 },
      damage: 38,
      counters: ['high_center', goingRight ? 'high_left' : 'high_right'],
    };
  }

  // 1. Center Hub <-> Outer Guard = Guard Shift (non-attack, planted feet — zero awkward in-place foot-swap!)
  if (from.isHub || to.isHub) {
    return {
      kind: 'guard_shift',
      arcStyle: 'direct',
      label: to.isHub ? '즈버크하우 태세 복귀' : `${to.label} 방어자세`,
      isStrike: false,
      breaksBind: false,
      keepFeet: true,
      attackZone: null,
      edgeSign: 1,
      duration: 0.24,
      activeWindow: [0, 0],
      arcBoostFwd: 0.05,
      arcBoostUp: 0.02,
      weightShiftRight: 0,
      step: { fwd: 0.0, right: 0.0, leadFoot: 'keep', lift: 0.0 },
      damage: 0,
      counters: [],
    };
  }

  const stepDist = guardStepDistance(fromId, toId);
  const dx = to.x - from.x;
  const dy = to.y - from.y;

  // 2. IMMEDIATELY ADJACENT 1-STEP GUARD CHANGE (e.g. Ochs -> Vom Tag, Ochs <-> Zwerch, Pflug <-> Alber):
  //    DEFENSIVE GUARD / PARRY SHIFT (NOT an attack!). Planted feet (`keepFeet: true`) so shifting
  //    between adjacent stances NEVER awkwardly shuffles/swaps feet in place!
  //    Exception: while BOUND in Vom Tag (12 o'clock), shifting into Left/Right Ochs breaks the bind into Umschlagen!
  const isBoundVomTagToOchs = inBind && fromId === 'vom_tag' && isTargetOchs;
  if (stepDist <= 1 && !isBoundVomTagToOchs) {
    return {
      kind: inBind ? 'winden_drag' : 'parry_shift',
      arcStyle: 'direct',
      label: inBind
        ? `빈덴 · 검 끌며 ${to.short} 전환`
        : `방어 전환 (${from.short}→${to.short})`,
      isStrike: false,
      breaksBind: false, // Keeps sharp blades locked so opponent's blade gets dragged!
      keepFeet: true,
      attackZone: null,
      edgeSign: 1,
      duration: inBind ? 0.28 : 0.23,
      activeWindow: [0, 0],
      arcBoostFwd: 0.04,
      arcBoostUp: 0.02,
      weightShiftRight: dx * 0.04,
      step: inBind
        ? { fwd: 0.04, right: dx * 0.10, leadFoot: 'keep', lift: 0.0 }
        : { fwd: 0.0, right: 0.0, leadFoot: 'keep', lift: 0.0 },
      damage: 0,
      counters: [],
    };
  }

  // 2b. OCHS -> OPPOSITE ZWERCH OR OPPOSITE PFLUG (11->3, 11->5, 1->9, 1->7):
  //     Signature Behind-the-Head Overhead Rotation + 45-deg Offline Diagonal-Side Step Beheading Cleave!
  //     Swings the sword cleanly OVER/BEHIND the head with zero joint crunch, steps diagonally OFF-LINE
  //     to the flank-front (측·정면), and cleaves powerfully across the opponent's neck!
  const isOchsCrossBehead =
    (fromId === 'ochs_left' && (toId === 'zwerch_right' || toId === 'pflug_right')) ||
    (fromId === 'ochs_right' && (toId === 'zwerch_left' || toId === 'pflug_left'));
  if (isOchsCrossBehead) {
    const goingRight = fromId === 'ochs_left';
    const isNeckZwerch = toId === 'zwerch_right' || toId === 'zwerch_left';
    const bTier = isNeckZwerch ? 2 : 3;
    return {
      kind: goingRight ? 'zorn_right' : 'zorn_left',
      arcStyle: 'behind_head_behead',
      beheadLevel: isNeckZwerch ? 'neck' : 'cleave',
      whipDir: goingRight ? 1 : -1,
      stepDist,
      powerTier: bTier,
      lungeScale: isNeckZwerch ? 0.88 : 0.96,
      arcScale: isNeckZwerch ? 1.48 : 1.62,
      label: isNeckZwerch
        ? (goingRight ? '머리뒤 회전 참수 (좌옥스→우즈버크 · 측정면 강베기)' : '머리뒤 회전 참수 (우옥스→좌즈버크 · 측정면 강베기)')
        : (goingRight ? '머리뒤 회전 대참수 (좌옥스→우플루크 · 측정면 강내려치기)' : '머리뒤 회전 대참수 (우옥스→좌플루크 · 측정면 강내려치기)'),
      isStrike: true,
      breaksBind: true,
      attackZone: goingRight ? 'high_left' : 'high_right',
      edgeSign: goingRight ? -1 : 1,
      duration: 0.34,
      activeWindow: [0.32, 0.78],
      cooldownSec: 0.20,
      poiseDamage: isNeckZwerch ? 34 : 38,
      interruptible: false,
      arcBoostFwd: 0.44,
      arcBoostUp: 0.16,
      weightShiftRight: goingRight ? 0.12 : -0.12,
      // 45-deg offline flank-front (측·정면) step clearing enemy centerline while decapitating across neck!
      step: {
        fwd: isNeckZwerch ? 0.60 : 0.64,
        right: goingRight ? (isNeckZwerch ? 0.64 : 0.60) : (isNeckZwerch ? -0.64 : -0.60),
        leadFoot: goingRight ? 'right' : 'left',
        lift: 0.16,
      },
      damage: 40,
      counters: [goingRight ? 'high_right' : 'high_left'],
    };
  }

  // 3. LEFT OCHS (11) <-> RIGHT OCHS (1)  OR  BOUND MOVE INTO OCHS / CROSS-SIDE ESCAPE FROM A BIND:
  //    BEHIND-HEAD UMSCHLAGEN (blade, hands & wrists rotate AWAY from the bound enemy blade,
  //    whip over/behind the head, and cleave into the open opposite side with offline evasion step!)
  const isOchsFlip = (fromId === 'ochs_left' && toId === 'ochs_right') ||
    (fromId === 'ochs_right' && toId === 'ochs_left');
  const isBoundCrossFlip = inBind && (Math.abs(dx) >= 0.85 || isTargetOchs);
  if (isOchsFlip || isBoundCrossFlip) {
    const goingRight = isTargetOchs ? (toId === 'ochs_right') : (dx > 0);
    const targetLow = to.y < -0.3;
    const uTier = stepDist >= 4 ? 3 : 2;
    return {
      kind: goingRight ? 'umschlagen_right' : 'umschlagen_left',
      arcStyle: 'behind_head',
      whipDir: goingRight ? 1 : -1,
      stepDist,
      powerTier: uTier,
      lungeScale: uTier >= 3 ? 0.90 : 0.68,
      arcScale: uTier >= 3 ? 1.45 : 1.25,
      label: goingRight
        ? '움슐라겐 (머리 뒤 회전 → 우측 반대편 공격!)'
        : '움슐라겐 (머리 뒤 회전 → 좌측 반대편 공격!)',
      isStrike: true,
      breaksBind: true, // Disengages stuck sharp blade cleanly over the top!
      attackZone: targetLow
        ? (goingRight ? 'low_right' : 'low_left')
        : (goingRight ? 'high_right' : 'high_left'),
      edgeSign: goingRight ? 1 : -1,
      duration: 0.38,             // Snappy overhead wrap -> fast & flashy, still interruptible if read!
      activeWindow: [0.36, 0.78],
      cooldownSec: 0.20,
      poiseDamage: 30,
      interruptible: true,
      arcBoostFwd: 0.34,
      arcBoostUp: 0.18,
      weightShiftRight: goingRight ? 0.09 : -0.09,
      // Offline step away from the bound enemy blade while driving firmly into striking measure!
      step: { fwd: uTier >= 3 ? 0.86 : 0.74, right: goingRight ? 0.18 : -0.18, leadFoot: goingRight ? 'right' : 'left', lift: 0.14 },
      damage: 38,
      counters: ['high_center', goingRight ? 'high_left' : 'high_right'],
    };
  }

  // Distance-based martial power scaling around the 8-point clock dial:
  //   - stepDist === 4 (180 deg opposite: 12<->6, 11<->5, 1<->7, 9<->3) -> Tier 3 GRAND LUNGE CLEAVE!
  //   - stepDist === 3 (135 deg cross-dial: 12->4/8, 6->2/10, 11/1->6, 5/7->12, 11->3, 1->9, etc.) -> Tier 2 FAR POWER LUNGE!
  //   - pflug_left <-> pflug_right (7~8 <-> 4~5 cross-body low sweep) -> Tier 2+ EXPLOSIVE CROSS-PFLUG LUNGE!
  //   - stepDist === 2 (other 90 deg cuts) -> Tier 1 CRISP STRIKE!
  const isCrossPflug = (fromId === 'pflug_left' && toId === 'pflug_right') ||
    (fromId === 'pflug_right' && toId === 'pflug_left');
  const powerTier = stepDist >= 4 ? 3 : ((stepDist === 3 || isCrossPflug) ? 2 : 1);
  const lungeScale = powerTier === 3 ? 1.00 : (isCrossPflug ? 0.90 : (powerTier === 2 ? 0.84 : 0.48));
  const arcScale = powerTier === 3 ? 1.65 : (isCrossPflug ? 1.48 : (powerTier === 2 ? 1.38 : 1.12));

  // 4. Vertical descending cut (12 Vom Tag -> 6 Alber): BOW-COIL 4x EXPLOSIVE LUNGE + MID-DASH BINDING CIRCLE CLEAVE!
  // Coils tightly behind back like a drawn bow (0..0.18), then launches 4x forward while executing
  // the binding-circle sweep MID-DASH, braking sharply in front of the foe for a devastating overhead cleave!
  if (dy <= -1.15 && Math.abs(dx) <= 0.65) {
    const isCircleFeint = fromId === 'vom_tag' && toId === 'alber';
    return {
      kind: 'scheitel',
      arcStyle: isCircleFeint ? 'circle_feint' : 'langort',
      feintDir: 1,
      stepDist,
      powerTier: 3,
      heavy: true,
      stopAtEnemy: isCircleFeint,
      lungeScale: 1.00,
      arcScale: isCircleFeint ? 2.00 : 1.68,
      label: isCircleFeint
        ? '활시위 바인딩 4배 돌진 · 서클 대샤이텔하우 (정수리 강타)'
        : '대 샤이텔하우 (12→6시 도약 정수리 강타 · 브레이커)',
      isStrike: true,
      breaksBind: false,
      attackZone: 'high_center',
      edgeSign: 1,
      duration: isCircleFeint ? 0.54 : 0.31,
      activeWindow: isCircleFeint ? [0.30, 0.84] : [0.28, 0.78],
      cooldownSec: 0.20,
      poiseDamage: 55,
      interruptible: true,
      arcBoostFwd: 0.56,
      arcBoostUp: 0.24,
      weightShiftRight: 0.04,
      step: { fwd: isCircleFeint ? 4.08 : 1.02, right: 0.05, leadFoot: isCircleFeint ? 'pass' : 'right', lift: isCircleFeint ? 0.22 : 0.16 },
      damage: isCircleFeint ? 42 : 36,
      counters: ['low_left', 'low_right'],
    };
  }

  // 5. Diagonal descending cut (11->5, 1->7 [Tier 3] | 12->4/8/3/9 [Vom Tag 4x Bow-Coil Lunge + Mid-Dash Circle!]): ZORNHAU!
  if (dy <= -0.55 && Math.abs(dx) >= 0.45) {
    const rightGoing = dx > 0;
    const fromVomTag = fromId === 'vom_tag';
    const isVomTagSide = fromVomTag && (toId === 'zwerch_left' || toId === 'zwerch_right');
    const isCircleFeint = fromVomTag && (toId === 'pflug_left' || toId === 'pflug_right' || isVomTagSide);
    const effTier = isCircleFeint ? 3 : powerTier;
    const isGrand = effTier === 3;
    const isFar = effTier >= 2;
    const fwdStep = isCircleFeint
      ? (isVomTagSide ? 2.80 : 3.60)
      : (isGrand ? 0.98 : (isFar ? 0.90 : 0.70));
    return {
      kind: rightGoing ? 'zorn_right' : 'zorn_left',
      arcStyle: isCircleFeint ? 'circle_feint' : 'langort',
      feintDir: (toId === 'pflug_right' || toId === 'zwerch_right') ? -1 : 1, // Feints toward opposite side mid-dash, circles around, then cleaves!
      stepDist,
      powerTier: effTier,
      heavy: isGrand,
      stopAtEnemy: isCircleFeint,
      lungeScale: isCircleFeint ? 1.00 : lungeScale,
      arcScale: isCircleFeint ? 1.95 : arcScale,
      label: isCircleFeint
        ? (isVomTagSide
          ? (rightGoing ? '활시위 바인딩 4배 돌진 · 서클 우즈버크 강참' : '활시위 바인딩 4배 돌진 · 서클 좌즈버크 강참')
          : (rightGoing ? '활시위 바인딩 4배 돌진 · 서클 우플루크 대참격' : '활시위 바인딩 4배 돌진 · 서클 좌플루크 대참격'))
        : (isGrand
          ? (rightGoing ? '대 존하우 (11→5시 도약 사선 대참격)' : '대 존하우 (1→7시 도약 사선 대참격)')
          : (isFar
            ? (rightGoing ? '장거리 존하우 (우 사선 도약 강베기)' : '장거리 존하우 (좌 사선 도약 강베기)')
            : (rightGoing ? '존하우 (사선 강베기)' : '존하우 (사선 강베기)'))),
      isStrike: true,
      breaksBind: false,
      attackZone: rightGoing ? 'high_left' : 'high_right',
      edgeSign: (rightGoing && !fromVomTag) ? -1 : 1,
      duration: isCircleFeint ? 0.54 : (isGrand ? 0.30 : (isFar ? 0.29 : 0.30)),
      activeWindow: isCircleFeint ? [0.30, 0.84] : [0.22, 0.74],
      cooldownSec: 0.20,
      poiseDamage: fromVomTag ? 48 : (isGrand ? 34 : (isFar ? 30 : 28)),
      interruptible: fromVomTag,
      arcBoostFwd: isCircleFeint ? 0.56 : (isGrand ? 0.50 : (isFar ? 0.46 : 0.38)),
      arcBoostUp: isCircleFeint ? 0.22 : (isGrand ? 0.20 : (isFar ? 0.18 : 0.13)),
      weightShiftRight: rightGoing ? (isFar ? 0.10 : 0.07) : (isFar ? -0.10 : -0.07),
      // 4x Explosive Bow-Coil Forward Lunge for Vom Tag (Passing Step), braking sharply before enemy!
      step: {
        fwd: fwdStep,
        right: rightGoing ? (isCircleFeint ? 0.28 : (isGrand ? 0.24 : (isFar ? 0.22 : 0.18))) : (isCircleFeint ? -0.28 : (isGrand ? -0.24 : (isFar ? -0.22 : -0.18))),
        leadFoot: isCircleFeint ? 'pass' : (rightGoing ? 'right' : 'left'),
        lift: isCircleFeint ? 0.22 : (isGrand ? 0.16 : (isFar ? 0.15 : 0.12)),
      },
      damage: isCircleFeint ? 42 : 40,
      counters: [rightGoing ? 'high_right' : 'high_left'],
    };
  }

  // 6. Horizontal cross-cut:
  //    - 9<->3 (zwerch_left <-> zwerch_right): 360-DEG HIGH-SPEED SPINNING CLEAVE (`spin_cleave`) sweeping 2.8m around!
  //    - 7~8<->4~5: Explosive Cross-Pflug Lunge Sweep!
  if (Math.abs(dx) >= 0.95 && Math.abs(dy) <= 0.65) {
    const rightGoing = dx > 0;
    const isLow = (from.y + to.y) < -0.6;
    const isFullZwerch = (fromId === 'zwerch_left' && toId === 'zwerch_right') ||
      (fromId === 'zwerch_right' && toId === 'zwerch_left');
    const isGrand = isFullZwerch || powerTier === 3;
    const isFar = isGrand || isCrossPflug || powerTier >= 2;
    return {
      kind: rightGoing ? 'zwerch_right' : 'zwerch_left',
      arcStyle: isFullZwerch ? 'spin_cleave' : 'langort',
      spinDir: rightGoing ? 1 : -1,
      radialRadius: isFullZwerch ? 2.8 : 0,
      stepDist,
      powerTier: isGrand ? 3 : (isFar ? 2 : 1),
      heavy: isGrand,
      lungeScale: isGrand ? 1.00 : (isCrossPflug ? 0.90 : (isFar ? 0.84 : 0.50)),
      arcScale: isFullZwerch ? 2.00 : (isGrand ? 1.62 : (isCrossPflug ? 1.48 : (isFar ? 1.38 : 1.12))),
      label: isFullZwerch
        ? (rightGoing ? '선풍 대즈버크 (360° 고속 회전 광역참 · 브레이커)' : '역선풍 대즈버크 (360° 고속 회전 광역참 · 브레이커)')
        : (isCrossPflug
          ? (rightGoing ? '좌→우 플루크 대횡참 (전진 도약 베기)' : '우→좌 플루크 대횡참 (전진 도약 베기)')
          : (rightGoing ? '대 즈버크하우 (좌→우 도약 수평 횡참 · 브레이커)' : '대 즈버크하우 (우→좌 도약 짧은날 횡참 · 브레이커)')),
      isStrike: true,
      breaksBind: isFullZwerch,
      attackZone: isLow
        ? (rightGoing ? 'low_left' : 'low_right')
        : (rightGoing ? 'high_left' : 'high_right'),
      edgeSign: rightGoing ? -1 : 1,
      duration: isFullZwerch ? 0.44 : (isCrossPflug ? 0.27 : (isGrand ? 0.28 : 0.29)),
      activeWindow: isFullZwerch ? [0.18, 0.82] : [0.22, 0.74],
      cooldownSec: 0.20,
      poiseDamage: isFullZwerch ? 60 : (isCrossPflug ? 32 : 26),
      interruptible: isFullZwerch,
      arcBoostFwd: isFullZwerch ? 0.58 : (isGrand ? 0.50 : (isCrossPflug ? 0.48 : 0.38)),
      arcBoostUp: isCrossPflug ? 0.16 : (isGrand ? 0.14 : 0.09),
      weightShiftRight: rightGoing ? (isFar ? 0.11 : 0.07) : (isFar ? -0.11 : -0.07),
      step: {
        fwd: isFullZwerch ? 1.40 : (isGrand ? 0.96 : (isCrossPflug ? 0.94 : 0.70)),
        right: rightGoing ? (isFullZwerch ? 0.22 : (isFar ? 0.26 : 0.22)) : (isFullZwerch ? -0.22 : (isFar ? -0.26 : -0.22)),
        leadFoot: isFullZwerch ? 'pass' : (rightGoing ? 'right' : 'left'),
        lift: isFullZwerch ? 0.18 : (isFar ? 0.15 : 0.11),
      },
      damage: isFullZwerch ? 40 : (isCrossPflug ? 36 : 32),
      counters: ['high_center'],
    };
  }

  // 7. Rising diagonal or vertical cut (6->12, 5->11, 7->1 [Tier 3] | 6->2/10, 5/7->12, 5->9, 7->3 [Tier 2]): UNTERHAU!
  if (dy >= 0.65) {
    const isVertical = Math.abs(dx) < 0.4;
    const rightGoing = dx >= 0;
    const isGrand = powerTier === 3;
    const isFar = powerTier >= 2;
    return {
      kind: 'unterhau',
      arcStyle: 'langort',
      stepDist,
      powerTier,
      lungeScale,
      arcScale,
      label: isVertical
        ? '대 운터하우 (6→12시 도약 수직 대올려베기)'
        : (isGrand
          ? '대 운터하우 (도약 사선 대올려베기 · 옥스 파훼)'
          : (isFar ? '장거리 운터하우 (도약 사선 올려베기 · 옥스 파훼)' : '운터하우 (사선 올려베기 · 옥스 파훼)')),
      isStrike: true,
      breaksBind: false,
      attackZone: isVertical ? 'low_center' : (rightGoing ? 'low_left' : 'low_right'),
      edgeSign: isVertical ? 1 : (rightGoing ? -1 : 1),
      duration: isGrand ? 0.27 : (isFar ? 0.28 : 0.30),
      activeWindow: [0.22, 0.74],
      cooldownSec: 0.20,
      poiseDamage: isGrand ? 34 : (isFar ? 30 : 26),
      interruptible: false,
      arcBoostFwd: isGrand ? 0.52 : (isFar ? 0.46 : 0.40),
      arcBoostUp: isGrand ? 0.24 : (isFar ? 0.21 : 0.17),
      weightShiftRight: isVertical ? 0 : (rightGoing ? (isFar ? 0.08 : 0.05) : (isFar ? -0.08 : -0.05)),
      step: {
        fwd: isGrand ? 1.00 : (isFar ? 0.90 : 0.70),
        right: isVertical ? 0 : (rightGoing ? (isGrand ? 0.24 : (isFar ? 0.20 : 0.16)) : (isGrand ? -0.24 : (isFar ? -0.20 : -0.16))),
        leadFoot: rightGoing ? 'right' : 'left',
        lift: isGrand ? 0.16 : (isFar ? 0.15 : 0.12),
      },
      damage: isGrand ? 38 : 34,
      counters: ['low_left', 'low_right'],
    };
  }

  // 8. 2~3-step crooked flank cut (1->5, 11->7, 3->6, 9->6, etc.): AUTHENTIC KRUMPHAU (Crossed-wrist crooked offline cut!)
  const stepRightSign = to.x !== 0 ? Math.sign(to.x) : (dx >= 0 ? 1 : -1);
  const isFarKrump = powerTier >= 2;
  return {
    kind: stepRightSign >= 0 ? 'krump_right' : 'krump_left',
    arcStyle: 'krumphau',
    whipDir: stepRightSign >= 0 ? 1 : -1,
    stepDist,
    powerTier,
    lungeScale,
    arcScale,
    label: stepRightSign >= 0
      ? (isFarKrump ? '장거리 크럼프하우 (우 대도약 굽어베기)' : '크럼프하우 (우 오프라인 손목 교차 굽어베기)')
      : (isFarKrump ? '장거리 크럼프하우 (좌 대도약 굽어베기)' : '크럼프하우 (좌 오프라인 손목 교차 굽어베기)'),
    isStrike: true,
    breaksBind: false,
    attackZone: stepRightSign >= 0 ? 'low_right' : 'low_left',
    edgeSign: 1,
    duration: isFarKrump ? 0.29 : 0.30,
    activeWindow: [0.22, 0.74],
    cooldownSec: 0.20,
    poiseDamage: isFarKrump ? 32 : 28,
    interruptible: false,
    arcBoostFwd: isFarKrump ? 0.46 : 0.40,
    arcBoostUp: isFarKrump ? 0.15 : 0.11,
    weightShiftRight: stepRightSign * (isFarKrump ? 0.12 : 0.10),
    step: {
      fwd: isFarKrump ? 0.88 : 0.70,
      right: stepRightSign * (isFarKrump ? 0.32 : 0.28),
      leadFoot: stepRightSign >= 0 ? 'right' : 'left',
      lift: isFarKrump ? 0.15 : 0.12,
    },
    damage: isFarKrump ? 36 : 34,
    counters: ['high_center', stepRightSign >= 0 ? 'high_right' : 'high_left'],
  };
}

const LEGACY_ZONE_ALIAS = Object.freeze({
  overhead: 'high_center',
  right_diag: 'high_right',
  left_diag: 'high_left',
  low_left: 'low_left',
  low_right: 'low_right',
});

export function doesTransitionCounter(transitionSpec, incomingAttackZone) {
  if (!transitionSpec || !incomingAttackZone || !transitionSpec.counters) return false;
  const canonical = LEGACY_ZONE_ALIAS[incomingAttackZone] ?? incomingAttackZone;
  return transitionSpec.counters.includes(incomingAttackZone) || transitionSpec.counters.includes(canonical);
}

export const SHOWCASE_SEQUENCES = Object.freeze({
  all_four: Object.freeze({
    label: '4대 마이스터하우 + 머리뒤 움슐라겐 시연',
    steps: Object.freeze([
      { guard: 'ochs_left',    hold: 0.42 }, // 11시 좌옥스 (머리 뒤 지붕 방어)
      { guard: 'ochs_right',   hold: 0.30 }, // 11→1시 머리 뒤 회전 반대편 공격!
      { guard: 'pflug_left',   hold: 0.26 }, // 1→7시 존하우 사선 강베기!
      { guard: 'vom_tag',      hold: 0.32 }, // 12시 폼탁 상단!
      { guard: 'alber',        hold: 0.28 }, // 12→6시 샤이텔하우!
      { guard: 'zwerch_left',  hold: 0.22 }, // 9시 좌즈버크
      { guard: 'zwerch_right', hold: 0.22 }, // 9→3시 즈버크하우!
      { guard: 'ochs_left',    hold: 0.32 }, // 3→11시 복귀
    ]),
  }),
  ox_whip: Object.freeze({
    label: '좌옥스 ↔ 우옥스 머리 뒤 회전 연속 공격',
    steps: Object.freeze([
      { guard: 'ochs_left',  hold: 0.42 },
      { guard: 'ochs_right', hold: 0.28 },
      { guard: 'ochs_left',  hold: 0.28 },
      { guard: 'ochs_right', hold: 0.28 },
      { guard: 'pflug_left', hold: 0.32 },
    ]),
  }),
  ox_to_plough: Object.freeze({
    label: '11시 소뿔 ↔ 5시 쟁기 (존하우·운터하우)',
    steps: Object.freeze([
      { guard: 'ochs_left',   hold: 0.40 },
      { guard: 'pflug_right', hold: 0.26 },
      { guard: 'ochs_left',   hold: 0.26 },
      { guard: 'ochs_right',  hold: 0.26 },
      { guard: 'pflug_left',  hold: 0.26 },
    ]),
  }),
});
