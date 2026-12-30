// Full-Body Two-Handed Medieval Longsword Biomechanics Solver (R3 — Guard-to-Guard Langort Arcs
// + Upper/Lower Body Split In-Stance Footwork Walking, Zero-Alloc, 60 FPS Ready).
//
// Core guarantees:
//   - Bold, athletic German Longsword Guard silhouettes (Vom Tag, Left/Right Ochs "ox-horn",
//     Left/Right Zwerch, Left/Right Pflug, Alber, Zwerchhau Hub)
//   - Guard A -> Guard B transitions sweep through a wide forward Langort (long-point) arc with
//     clavicle protraction, pelvis-leading hip torque, 3-segment spine whip, and passing/offline steps
//   - Seamless live departure pose capture on mid-swing pivots (zero pop/snap)
//   - Simultaneous In-Stance Walking: procedural footwork Leg IK synced to real ground travel
//     while upper body maintains exact two-handed sword guard/cut
//   - Authentic Daumengriff cylindrical hilt spin + 85% forearm twist distribution (< 80 deg wrist)
//   - Coupled bimanual reach & body clearance (RightHand & LeftHand welded to Golden_Oathblade,
//     zero torso/head/thigh clipping, bit-identical restore()).

import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import {
  alignBoneChildDir, createBodyClearance, ensureQuat, keepWalking, legPoints, nearerOf, quatFromWorldAxesToRef,
  reachPoints, rotateBoneWorld, rotateBoneWorldBy, segmentToSegmentDistance, setNodeWorldQuaternion, solveArmIK, solveLegIK,
} from '../motion-review/arm-ik.js';
import { createJointLine } from '../pose-matrices.js';
import { DEFAULT_BACK_SHIELD_CONFIG } from '../v03/scabbard-stance.js';
import { HINGES, bonesOf, createJointSettle } from '../v03/joint-settle.js';
import { HILTS, bodyOf, chestHint, createFist, createSwordArm, swordHint, swordRoad } from './sword-arms.js';
import { classifyTransition, GUARDS } from './meisterhau-data.js';
import { tapGone, tapTime, tapWay } from './tap-cuts.js';

const BLADE_GUARD_LOCAL_Y = 0.50;
const BLADE_TIP_LOCAL_Y = -0.951;
const RIGHT_GRIP_PIVOT_Y = 0.67;
const LEFT_POMMEL_GRIP_Y = 0.865;

const WITH_THIGHS = Object.freeze({ includeThighs: true }), WITHOUT_THIGHS = Object.freeze({ includeThighs: false }), THIGHS_ONLY = Object.freeze({ includeThighs: true, trunk: false });
// Off with ?swordpose=full: every matrix by the full walk up the skeleton, as before 2026-12-23 (arm-ik.js keepWalking).
const FRESH_ONCE = (() => { try { return new URLSearchParams(globalThis.location?.search ?? '').get('swordpose') !== 'full'; } catch { return true; } })();
// Off with ?swordarms=old: elbows, forearms and the grip as they were before 2026-12-25 (sword-arms.js).
const HUMAN_ARMS = (() => { try { return new URLSearchParams(globalThis.location?.search ?? '').get('swordarms') !== 'old'; } catch { return true; } })();
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { const x = clamp01(t); return x * x * (3 - 2 * x); };
// Razor-sharp Martial WHIPPING impact curve:
//   - 0.00..0.24: crisp loaded anticipation coil (only 7% travel -> stores explosive kinetic tension!)
//   - 0.24..0.58: BLISTERING WHIP SNAP across the strike zone (85% travel in 34% time -> ~5.5x peak velocity!)
//   - 0.58..1.00: powerful weighted follow-through deceleration settling crisply into destination guard!
function strikeEase(t) {
  const x = clamp01(t);
  if (x < 0.24) {
    const u = x / 0.24;
    return 0.07 * u * u;
  }
  if (x < 0.58) {
    const u = (x - 0.24) / 0.34;
    // Quintic S-snap inside the impact window for blistering mid-strike acceleration!
    const s = u * u * u * (u * (u * 6 - 15) + 10);
    return 0.07 + 0.85 * s;
  }
  const u = (x - 0.58) / 0.42;
  return 0.92 + 0.08 * (1 - (1 - u) * (1 - u));
}

const UNIT_FWD = new Vector3(0, 0, 1);
const KNEES_ONLY = Object.freeze({ limbs: false }), CLEAR = 0.034, HAND_CLEAR = 0.026, AROUND = Math.PI / 15, ANKLE_MOST = 32.5 * Math.PI / 180;

function findNode(list, name) {
  for (let i = 0; i < list.length; i++) {
    const n = list[i];
    if (!n || n.isDisposed?.()) continue;
    if (n.name === name || n.name.endsWith(' ' + name) || n.name.endsWith('.' + name)) return n;
  }
  return null;
}

const vLHX = new Vector3(), vLHY = new Vector3(), vLHZ = new Vector3();
const vLHEdge = new Vector3(), vLHTan = new Vector3(), vLHFore = new Vector3();
const vPtA = new Vector3(), vPtB = new Vector3(), vPtCur = new Vector3();
const vPtEA = new Vector3(), vPtEB = new Vector3(), vPtCross = new Vector3();
const qPtA = new Quaternion(), qPtB = new Quaternion();
const mLHBasis = new Matrix();

// Parallel-transport edge interpolation (0-alloc, singularity-free across 120..180 deg blade sweeps!):
// Transports A's edge from A's blade axis to `curBlade` and B's edge from B's blade axis to `curBlade`,
// guaranteeing both endpoints lie cleanly on the unit circle orthogonal to `curBlade` (zero collapse/pop!).
function transportEdgeLerp(aB, aE, bB, bE, curBUp, curBFwd, curBRight, t, out) {
  vPtA.set(aB[0], aB[1], aB[2]); if (vPtA.lengthSquared() < 1e-8) vPtA.set(0, 1, 0); else vPtA.normalize();
  vPtB.set(bB[0], bB[1], bB[2]); if (vPtB.lengthSquared() < 1e-8) vPtB.set(0, 1, 0); else vPtB.normalize();
  vPtCur.set(curBUp, curBFwd, curBRight); if (vPtCur.lengthSquared() < 1e-8) vPtCur.set(0, 1, 0); else vPtCur.normalize();

  // Transport A.edge onto curBlade
  Quaternion.FromUnitVectorsToRef(vPtA, vPtCur, qPtA);
  vPtEA.set(aE[0], aE[1], aE[2]);
  vPtEA.rotateByQuaternionToRef(qPtA, vPtEA);
  const dA = Vector3.Dot(vPtEA, vPtCur);
  vPtEA.addInPlaceFromFloats(-vPtCur.x * dA, -vPtCur.y * dA, -vPtCur.z * dA);
  if (vPtEA.lengthSquared() > 1e-6) vPtEA.normalize(); else vPtEA.set(1, 0, 0);

  // Transport B.edge onto curBlade
  Quaternion.FromUnitVectorsToRef(vPtB, vPtCur, qPtB);
  vPtEB.set(bE[0], bE[1], bE[2]);
  vPtEB.rotateByQuaternionToRef(qPtB, vPtEB);
  const dB = Vector3.Dot(vPtEB, vPtCur);
  vPtEB.addInPlaceFromFloats(-vPtCur.x * dB, -vPtCur.y * dB, -vPtCur.z * dB);
  if (vPtEB.lengthSquared() > 1e-6) vPtEB.normalize(); else vPtEB.copyFrom(vPtEA);

  // Shortest-arc angular slerp on the circle perpendicular to vPtCur (deterministic upward/forward tie-break at ~180 deg)
  const cosAng = clamp(Vector3.Dot(vPtEA, vPtEB), -1, 1);
  Vector3.CrossToRef(vPtCur, vPtEA, vPtCross);
  if (vPtCross.lengthSquared() > 1e-6) vPtCross.normalize();
  let ang = Math.atan2(Vector3.Dot(vPtEB, vPtCross), cosAng);
  // If near ±pi, pick the direction whose midpoint has positive +Up/+Fwd (avoiding rolling behind forearm)
  if (Math.abs(Math.abs(ang) - Math.PI) < 0.25) {
    // Midpoint along +vPtCross vs -vPtCross: prefer +Up/+Fwd (index 0=Up, 1=Fwd)
    const pref = vPtCross.x * 0.8 + vPtCross.y * 0.6;
    ang = pref >= 0 ? Math.abs(ang) : -Math.abs(ang);
  }
  const theta = ang * clamp01(t);
  const ct = Math.cos(theta), st = Math.sin(theta);
  out.eUp = vPtEA.x * ct + vPtCross.x * st;
  out.eFwd = vPtEA.y * ct + vPtCross.y * st;
  out.eRight = vPtEA.z * ct + vPtCross.z * st;
}

// Authentic two-handed cylindrical pommel grip:
//   - Aligns LeftHand metacarpals (+Y) smoothly with the left forearm (`wantForeDir`) so the
//     left wrist stays relaxed & straight (5..28 deg) as both arms converge in an A-frame on the hilt!
//   - Locks radial/thumb (+Z) firmly toward the blade tip (-hiltAxisUp) so the left hand is NEVER
//     upside-down (`radialToTip >= +0.76`), and uses a SAME-HEMISPHERE fallback when `wantForeDir`
//     approaches collinearity with the hilt (eliminating 177 deg singularity flips mid-swing!).
function computeLeftHandGripQuat(hiltAxisUp, wantForeDir, fallbackPerp, outQuat) {
  const d = Vector3.Dot(wantForeDir, hiltAxisUp);
  vLHFore.set(
    wantForeDir.x - hiltAxisUp.x * d,
    wantForeDir.y - hiltAxisUp.y * d,
    wantForeDir.z - hiltAxisUp.z * d
  );
  const perpLen = vLHFore.length();
  if (fallbackPerp) {
    const df = Vector3.Dot(fallbackPerp, hiltAxisUp);
    vLHEdge.set(
      fallbackPerp.x - hiltAxisUp.x * df,
      fallbackPerp.y - hiltAxisUp.y * df,
      fallbackPerp.z - hiltAxisUp.z * df
    );
    if (vLHEdge.lengthSquared() > 1e-6) vLHEdge.normalize();
    else vLHEdge.copyFrom(vUp);
  } else {
    vLHEdge.copyFrom(vUp);
  }
  if (perpLen < 1e-4) {
    vLHY.copyFrom(vLHEdge);
  } else {
    vLHFore.scaleInPlace(1 / perpLen);
    // Keep fallback in the SAME hemisphere as vLHFore so lerp NEVER cancels through zero & flips 180 deg!
    if (Vector3.Dot(vLHEdge, vLHFore) < 0) vLHEdge.scaleInPlace(-1);
    const blend = smooth(clamp01((perpLen - 0.10) / 0.24));
    vLHY.set(
      lerp(vLHEdge.x, vLHFore.x, blend),
      lerp(vLHEdge.y, vLHFore.y, blend),
      lerp(vLHEdge.z, vLHFore.z, blend)
    );
    if (vLHY.lengthSquared() < 1e-6) vLHY.copyFrom(vLHFore);
    else vLHY.normalize();
  }

  // Natural cupped pommel diagonal tilt along hilt axis:
  // Negative tilt tilts knuckles toward blade tip (+bladeDir = -hiltAxisUp) — classic handshake pommel grip!
  // Allows up to -38 deg (-0.62) cupped pommel extension during full-reach cuts/binds while capping
  // backward tilt at +0.14 so left thumb ALWAYS stays aimed toward the blade tip.
  const tilt = clamp(d * 0.68, -0.62, 0.14);
  const perp = Math.sqrt(Math.max(0, 1 - tilt * tilt));
  vLHY.set(
    vLHY.x * perp + hiltAxisUp.x * tilt,
    vLHY.y * perp + hiltAxisUp.y * tilt,
    vLHY.z * perp + hiltAxisUp.z * tilt
  ).normalize();
  vLHZ.set(-hiltAxisUp.x, -hiltAxisUp.y, -hiltAxisUp.z).normalize();
  Vector3.CrossToRef(vLHY, vLHZ, vLHX);
  if (vLHX.lengthSquared() < 1e-6) {
    if (Math.abs(vLHY.y) < 0.9) Vector3.CrossToRef(vLHY, Vector3.UpReadOnly, vLHX);
    else Vector3.CrossToRef(vLHY, Vector3.RightReadOnly, vLHX);
  }
  vLHX.normalize();
  Vector3.CrossToRef(vLHX, vLHY, vLHZ).normalize();
  Matrix.FromXYZAxesToRef(vLHX, vLHY, vLHZ, mLHBasis);
  Quaternion.FromRotationMatrixToRef(mLHBasis, outQuat);
  return outQuat.normalize();
}

// Scratch pool (ZERO per-frame heap allocations)
const vUp = new Vector3(), vFront = new Vector3(), vLeft = new Vector3(), vRight = new Vector3();
const vRestHips = new Vector3(), vHipsW = new Vector3();
const vHipsDeltaW = new Vector3(), vHipsDeltaL = new Vector3();
const vFootTgtL = new Vector3(), vFootTgtR = new Vector3();
const vKneePoleL = new Vector3(), vKneePoleR = new Vector3();
const vFootDirL = new Vector3(), vFootDirR = new Vector3();
const vGuardTgt = new Vector3(), vBladeTgt = new Vector3(), vEdgeTgt = new Vector3();
const vPoleR = new Vector3(), vPoleL = new Vector3();
const vBladePrev = new Vector3(), vTipVel = new Vector3(), vDynEdge = new Vector3();
const vSwordY = new Vector3(), vSwordX = new Vector3(), vSwordZ = new Vector3();
const vGuardOff = new Vector3(), vTmp = new Vector3(), vTmp2 = new Vector3(), vTmp3 = new Vector3();
const vHandTgtR = new Vector3(), vHandTgtL = new Vector3(), vPommelW = new Vector3();
const vShR = new Vector3(), vShL = new Vector3();
const vToHand = new Vector3(), vForeDir = new Vector3(), vNatRad = new Vector3();
const vBladeTipChk = new Vector3(), vLookDir = new Vector3();
const vBendA = new Vector3(), vBendB = new Vector3();
const vPivotOff = new Vector3(), vPivotSpin = new Vector3();
const vHiltMid = new Vector3(), vQuilA = new Vector3(), vQuilB = new Vector3();
const vForeA = new Vector3(), vForeB = new Vector3(), vForeMidA = new Vector3(), vForeMidB = new Vector3();
const vTorsoA = new Vector3(), vTorsoB = new Vector3(), vHeadA = new Vector3(), vHeadB = new Vector3();
const vLShinA = new Vector3(), vLShinB = new Vector3(), vRShinA = new Vector3(), vRShinB = new Vector3();
const vSegClose = new Vector3(), vSegTmp = new Vector3();
const mParentInv = new Matrix();

const qSwordW = new Quaternion(), qHandWR = new Quaternion(), qHandWL = new Quaternion();
const qGripSpin = new Quaternion(), qGripTilt = new Quaternion(), qGripLocal = new Quaternion();
const qSwordSpinRot = new Quaternion(), qSwordSpinInv = new Quaternion();
const qForeParentInv = new Quaternion(), qHandLocalChk = new Quaternion(), qHandTwist = new Quaternion();
const qId = Quaternion.Identity();
const gripPair = { spin: 0, tilt: 0 };

function makeSample() {
  return {
    gUp: 0.3, gFwd: 0.34, gRight: 0.1,
    bUp: 0.15, bFwd: 0.8, bRight: -0.5,
    eUp: 0.18, eFwd: 0.6, eRight: 0.78,
    pRUp: 0.4, pRFwd: 0.2, pRRight: 0.88,
    pLUp: -0.18, pLFwd: 0.28, pLRight: -0.94,
    hipsDrop: 0.1, hipsFwd: 0, hipsRight: 0, hipsYaw: 0, hipsPitch: 0.06, hipsRoll: 0,
    spineYaw: 0, spinePitch: 0.06, spineRoll: 0,
    lFwd: 0.2, lRight: -0.17, rFwd: -0.18, rRight: 0.18,
    lLift: 0, rLift: 0, lPitch: 0, rPitch: 0,
    tUp: 0.18, tFwd: 0.6, tRight: 0.78, leaves: 0, sinks: 0,
  };
}
function copySample(src, dst) {
  dst.gUp = src.gUp; dst.gFwd = src.gFwd; dst.gRight = src.gRight;
  dst.bUp = src.bUp; dst.bFwd = src.bFwd; dst.bRight = src.bRight;
  dst.eUp = src.eUp; dst.eFwd = src.eFwd; dst.eRight = src.eRight;
  dst.pRUp = src.pRUp; dst.pRFwd = src.pRFwd; dst.pRRight = src.pRRight;
  dst.pLUp = src.pLUp; dst.pLFwd = src.pLFwd; dst.pLRight = src.pLRight;
  dst.hipsDrop = src.hipsDrop; dst.hipsFwd = src.hipsFwd; dst.hipsRight = src.hipsRight;
  dst.hipsYaw = src.hipsYaw; dst.hipsPitch = src.hipsPitch; dst.hipsRoll = src.hipsRoll;
  dst.spineYaw = src.spineYaw; dst.spinePitch = src.spinePitch; dst.spineRoll = src.spineRoll;
  dst.lFwd = src.lFwd; dst.lRight = src.lRight; dst.rFwd = src.rFwd; dst.rRight = src.rRight;
  dst.lLift = src.lLift; dst.rLift = src.rLift; dst.lPitch = src.lPitch; dst.rPitch = src.rPitch;
  dst.tUp = src.tUp; dst.tFwd = src.tFwd; dst.tRight = src.tRight; dst.leaves = src.leaves; dst.sinks = src.sinks;
}

const sTmpEval = makeSample();

const stScratchA = { lFwd: 0, lRight: 0, rFwd: 0, rRight: 0 };
const stScratchB = { lFwd: 0, lRight: 0, rFwd: 0, rRight: 0 };

// Keep planted lead foot when shifting between adjacent guards (`keepFeet`), and swap lead foot ONLY on real steps!
function stanceForLead(st, leadSide, dst) {
  const leadFwd = Math.max(st.lFwd, st.rFwd);
  const trailFwd = Math.min(st.lFwd, st.rFwd);
  if (leadSide === 'right') {
    dst.lFwd = trailFwd; dst.lRight = st.lRight; dst.rFwd = leadFwd; dst.rRight = st.rRight;
  } else {
    dst.lFwd = leadFwd; dst.lRight = st.lRight; dst.rFwd = trailFwd; dst.rRight = st.rRight;
  }
  return dst;
}

// Alber (2026-12-30, author: "알버 자세에서 검 면을 아래로 두는게 아니라 검 날을 아래로", "손목 팔 관절 꺾이지 않게 주의"; meisterhau-data.js `placed`, `rest`):
// - Where hilt and point go is worked out as ever (`placed`: the edge that was asked for before): every blow stays what it was.
// - How the blade lies about its own line is told apart from it (turnBlade): the true edge looks down in the guard.
// - Held, the sword rests lower than its cuts begin and end, where both arms hang as arms do. A cut has left the rest before it bites and sinks back to it once it has bitten;
//   flung aside, from a thrust or a finishing blow (LATER) the sword comes to where it always came, and sinks from there once the guard is held.
const PLACED = Object.freeze(Object.fromEntries(Object.entries(GUARDS).map(([id, g]) => [id, g.placed ? Object.freeze({ ...g, edge: g.placed }) : g])));
const LATER = /^(wide_deflect|thrust|execute_neck)$/, isHeld = mode => mode === 'lever_hold' || mode === 'lever_enter' || mode === 'lever_exit';
// out.leaves, out.sinks: how much of the sword's place is the one it sets out from, and the one it comes to rest in; out.tUp, tFwd, tRight: where its true edge looks.
function evalGuardPose(fromId, toId, trSpec, phase, mode, leverNx, leverNy, holdClock, stepProgress, departSample, out, fromLeadSide = 'left', toLeadSide = 'left') {
  const tr = trSpec ?? classifyTransition(fromId, toId), p = clamp01(phase), held = isHeld(mode);
  evalGuardPath(fromId, toId, tr, phase, mode, leverNx, leverNy, holdClock, stepProgress, departSample, out, fromLeadSide, toLeadSide);
  out.leaves = 0; out.sinks = GUARDS[toId]?.rest ? 1 : 0;
  if (!held) {
    const from = departSample ? Math.max(departSample.sinks, departSample.leaves) : GUARDS[fromId]?.rest ? 1 : 0, bitten = tr.isStrike ? tr.activeWindow?.[1] ?? 0.74 : 0;
    if (from > 0) out.leaves = from * (1 - (tr.keys ? tapGone(p, 0.2) : smooth(!tr.isStrike && tr.arcStyle === 'direct' ? p : p / (tr.blowBack ? 0.09 : 0.20))));// (thrown back over the shoulder it is out of there at once)
    if (out.sinks) out.sinks = LATER.test(tr.arcStyle) ? 0 : smooth((p - bitten) / Math.max(0.1, 1 - bitten));
    // (A blow into such a guard passes the belly a finger's breadth farther out: for the hand on the pommel.)
    if (GUARDS[toId]?.rest && tr.isStrike) out.gFwd += 0.012 * Math.sin(Math.PI * clamp01((p - bitten + 0.08) / (1.08 - bitten))) ** 2;
  }
  turnBlade(fromId, toId, tr, p, held, departSample, out);
  if (tr.first && departSample && p < TAP_LATE && !held) tapOver(fromId, toId, tr, p, departSample, out);
  return out;
}

// The blade about its own line, into and out of a guard that has `placed`: carried along its way without a turn of its own, and what is missing at the end to the
// edge asked for there spread over the way (early in a cut, so that an edge leads when it bites). Worked out once a move; so it can never flip.
const TURN_STEPS = 48, turns = new WeakMap(), sTurn = makeSample();
const vTurnB = new Vector3(), vTurnC = new Vector3(), vTurnE = new Vector3(), vTurnX = new Vector3(), qTurn = new Quaternion();
const square = (e, b) => { const d = Vector3.Dot(e, b); e.addInPlaceFromFloats(-b.x * d, -b.y * d, -b.z * d); return e.normalize(); };
const rollBy = (e, b, angle) => { Vector3.CrossToRef(b, e, vTurnX); const c = Math.cos(angle), s = Math.sin(angle); return e.set(e.x * c + vTurnX.x * s, e.y * c + vTurnX.y * s, e.z * c + vTurnX.z * s); };
const angleTo = (e, to, b) => { Vector3.CrossToRef(b, e, vTurnX); return Math.atan2(Vector3.Dot(vTurnX, to), Vector3.Dot(e, to)); };// about b, both square to it
const carried = (e, from, to) => { Quaternion.FromUnitVectorsToRef(from, to, qTurn); return square(e.rotateByQuaternionToRef(qTurn, e), to); };
const lineOf = (v, a) => v.set(a.bUp, a.bFwd, a.bRight).normalize();
// In a cut of the normal attack the true edge leads all through the bite: from the first guard's edge to there, and on to the next guard's, by as even a turn as there is time for.
const nTurn = new Float32Array(TURN_STEPS + 1), LEVER = 0.62;// (metres from the hilt: the part of the blade that cuts)
function tapTurn(fromId, toId, tr) {
  const row = new Float32Array((TURN_STEPS + 1) * 6), start = tr.edge ?? GUARDS[fromId].edge, end = GUARDS[toId].edge, [b0, b1] = tr.activeWindow, i0 = Math.round(b0 * TURN_STEPS), i1 = Math.round(b1 * TURN_STEPS), point = [];
  for (let i = 0; i <= TURN_STEPS; i++) {
    evalGuardPath(fromId, toId, tr, i / TURN_STEPS, 'lever_move', 0, 0, 0, 1, null, sTurn, 'left', 'left'); lineOf(vTurnC, sTurn);
    if (i) carried(vTurnE, vTurnB, vTurnC); else square(vTurnE.set(start[0], start[1], start[2]), vTurnC);
    vTurnB.copyFrom(vTurnC); row.set([vTurnC.x, vTurnC.y, vTurnC.z, vTurnE.x, vTurnE.y, vTurnE.z], i * 6);
    point.push([sTurn.gUp + vTurnC.x * LEVER, sTurn.gFwd + vTurnC.y * LEVER, sTurn.gRight + vTurnC.z * LEVER]);
  }
  const at = i => { const o = i * 6; vTurnB.set(row[o], row[o + 1], row[o + 2]); return vTurnE.set(row[o + 3], row[o + 4], row[o + 5]); }, near = (a, b) => a + 2 * Math.PI * Math.round((b - a) / (2 * Math.PI));
  let last = (tr.roll ?? 1) * 1.7;
  for (let i = i0; i <= i1; i++) { at(i); const a = point[i - 1], b = point[i + 1]; last = nTurn[i] = near(angleTo(vTurnE, square(vPtEA.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), vTurnB), vTurnB), last); }
  at(TURN_STEPS); const done = near(angleTo(vTurnE, square(vPtEA.set(end[0], end[1], end[2]), vTurnB), vTurnB), nTurn[i1]);
  const t0 = tapTime(b0), t1 = tapTime(b1), t2 = tapTime(1);// (evenly in time: the blade does not go evenly along its way)
  for (let i = 0; i < i0; i++) nTurn[i] = nTurn[i0] * smooth(tapTime(i / TURN_STEPS) / t0);
  for (let i = i1 + 1; i <= TURN_STEPS; i++) nTurn[i] = nTurn[i1] + (done - nTurn[i1]) * smooth((tapTime(i / TURN_STEPS) - t1) / (t2 - t1));
  // (no corner where the bite begins and ends)
  for (let n = 0; n < 6; n++) { let was = nTurn[0]; for (let i = 1; i < TURN_STEPS; i++) { const now = nTurn[i]; nTurn[i] = (was + now * 2 + nTurn[i + 1]) / 4; was = now; } }
  for (let i = 0; i <= TURN_STEPS; i++) { at(i); rollBy(vTurnE, vTurnB, nTurn[i]); const o = i * 6; row[o + 3] = vTurnE.x; row[o + 4] = vTurnE.y; row[o + 5] = vTurnE.z; }
  turns.set(tr, row); return row;
}
function turnRow(fromId, toId, tr) {
  let row = turns.get(tr); if (row) return row; if (tr.keys) return tapTurn(fromId, toId, tr);
  row = new Float32Array((TURN_STEPS + 1) * 6);
  const start = (GUARDS[fromId] ?? GUARDS.zwerch_hub).edge, end = (GUARDS[toId] ?? GUARDS.zwerch_hub).edge, share = tr.arcStyle === 'circle_feint' ? [0.12, 0.80] : tr.isStrike && tr.arcStyle !== 'thrust' && tr.arcStyle !== 'execute_neck' ? [0, 0.46] : tr.arcStyle === 'wide_deflect' ? [0, 0.38] : [0, 1];
  for (let i = 0; i <= TURN_STEPS; i++) {
    evalGuardPath(fromId, toId, tr, i / TURN_STEPS, 'lever_move', 0, 0, 0, i / TURN_STEPS, null, sTurn, 'left', 'left'); lineOf(vTurnC, sTurn);
    if (i) carried(vTurnE, vTurnB, vTurnC); else square(vTurnE.set(start[0], start[1], start[2]), vTurnC);
    vTurnB.copyFrom(vTurnC); row.set([vTurnC.x, vTurnC.y, vTurnC.z, vTurnE.x, vTurnE.y, vTurnE.z], i * 6);
  }
  const missing = angleTo(vTurnE, square(vPtEA.set(end[0], end[1], end[2]), vTurnB), vTurnB);
  for (let i = 0; i <= TURN_STEPS; i++) {
    const o = i * 6; vTurnB.set(row[o], row[o + 1], row[o + 2]); rollBy(vTurnE.set(row[o + 3], row[o + 4], row[o + 5]), vTurnB, missing * smooth((i / TURN_STEPS - share[0]) / (share[1] - share[0])));
    row[o + 3] = vTurnE.x; row[o + 4] = vTurnE.y; row[o + 5] = vTurnE.z;
  }
  turns.set(tr, row); return row;
}
function turnBlade(fromId, toId, tr, p, held, departSample, out) {
  const A = GUARDS[fromId], B = GUARDS[toId];
  if (held ? !B?.placed : !A?.placed && !B?.placed && !tr.keys) { out.tUp = out.eUp; out.tFwd = out.eFwd; out.tRight = out.eRight; return; }
  const row = held ? null : turnRow(fromId, toId, tr);
  lineOf(vTurnC, out);
  if (held) square(vTurnE.set(B.edge[0], B.edge[1], B.edge[2]), vTurnC);
  else {
    const at = p * TURN_STEPS, i = Math.min(TURN_STEPS - 1, Math.floor(at)) * 6, u = at - i / 6, mix = k => row[i + k] + (row[i + 6 + k] - row[i + k]) * u;
    vTurnB.set(mix(0), mix(1), mix(2)).normalize(); carried(square(vTurnE.set(mix(3), mix(4), mix(5)), vTurnB), vTurnB, vTurnC);
    // Broken off another move: from where the edge looked then.
    if (departSample && p < 0.3) {
      vPtA.set(row[0], row[1], row[2]); lineOf(vPtB, departSample); carried(vPtEB.set(departSample.tUp, departSample.tFwd, departSample.tRight), vPtB, vPtA);
      const off = angleTo(vPtEA.set(row[3], row[4], row[5]), vPtEB, vPtA); if (Math.abs(off) > 1e-3) rollBy(vTurnE, vTurnC, off * (1 - (tr.keys ? tapGone(p, 0.3) : smooth(p / 0.3))));
    }
  }
  out.tUp = vTurnE.x; out.tFwd = vTurnE.y; out.tRight = vTurnE.z;
}

// A cut of the normal attack (tap-cuts.js): its way is told moment by moment. Broken off another move, it comes from where the sword and the body were.
const TAPPED = ['gUp', 'gFwd', 'gRight', 'bUp', 'bFwd', 'bRight', 'hipsDrop', 'hipsFwd', 'hipsRight', 'hipsYaw', 'hipsPitch', 'hipsRoll', 'spineYaw', 'spinePitch', 'spineRoll'];
const TAP_LATE = 0.32;
const nTap = new Float32Array(TAPPED.length), nTapFrom = new Float32Array(TAPPED.length);
function tapPath(A, B, stA, stB, tr, p, departSample, out) {
  const now = tapWay(tr.keys, p, nTap), s = smooth(p), arc = Math.sin(s * Math.PI), late = departSample && !tr.first && p < TAP_LATE ? 1 - tapGone(p, TAP_LATE) : 0;
  if (late > 0) { const from = tapWay(tr.keys, 0, nTapFrom); for (let i = 0; i < TAPPED.length; i++) now[i] += (departSample[TAPPED[i]] - from[i]) * late; }
  for (let i = 0; i < TAPPED.length; i++) out[TAPPED[i]] = now[i];
  transportEdgeLerp(A.blade, A.edge, B.blade, B.edge, out.bUp, out.bFwd, out.bRight, s, out);
  out.pRUp = lerp(A.poleR[0], B.poleR[0], s); out.pRFwd = lerp(A.poleR[1], B.poleR[1], s) + 0.2 * arc; out.pRRight = lerp(A.poleR[2], B.poleR[2], s);
  out.pLUp = lerp(A.poleL[0], B.poleL[0], s); out.pLFwd = lerp(A.poleL[1], B.poleL[1], s) + 0.2 * arc; out.pLRight = lerp(A.poleL[2], B.poleL[2], s);
  out.lFwd = lerp(stA.lFwd, stB.lFwd, s); out.lRight = lerp(stA.lRight, stB.lRight, s); out.rFwd = lerp(stA.rFwd, stB.rFwd, s); out.rRight = lerp(stA.rRight, stB.rRight, s);
  out.lLift = out.rLift = out.lPitch = out.rPitch = 0;
  return out;
}

// The first cut out of any other guard: straight to where the sword is drawn back to over the right shoulder, not round by the guard this cut begins in; the point by the shortest way and
// the blade about its own line evenly with it.
const TAP_BACK = 0.27, qOver = new Quaternion();
function tapOver(fromId, toId, tr, p, from, out) {
  const s = tapGone(p, TAP_LATE), q = Math.max(p, TAP_BACK), row = turnRow(fromId, toId, tr), to = tapWay(tr.keys, q, nTap), at = q * TURN_STEPS, i = Math.min(TURN_STEPS - 1, Math.floor(at)) * 6, u = at - i / 6;
  for (let k = 0; k < TAPPED.length; k++) out[TAPPED[k]] = from[TAPPED[k]] + (to[k] - from[TAPPED[k]]) * s;
  out.gFwd += (0.06 + 0.4 * Math.max(0, -from.gRight) * clamp01((from.gUp - 0.3) / 0.2)) * Math.sin(Math.PI * s);// (from the left over to the right at the height of her face: farther out)
  lineOf(vPtA, from); vPtB.set(to[3], to[4], to[5]).normalize(); square(vPtEB.set(from.tUp, from.tFwd, from.tRight), vPtA);
  square(vTurnE.set(lerp(row[i + 3], row[i + 9], u), lerp(row[i + 4], row[i + 10], u), lerp(row[i + 5], row[i + 11], u)), vPtB); const roll = angleTo(carried(vPtEA.copyFrom(vPtEB), vPtA, vPtB), vTurnE, vPtB);
  Quaternion.FromUnitVectorsToRef(vPtA, vPtB, qOver); Quaternion.SlerpToRef(qId, qOver, s, qOver); vPtA.rotateByQuaternionToRef(qOver, vTurnC); vTurnC.normalize(); rollBy(carried(vPtEB, vPtA, vTurnC), vTurnC, roll * s);
  out.bUp = vTurnC.x; out.bFwd = vTurnC.y; out.bRight = vTurnC.z; out.tUp = vPtEB.x; out.tFwd = vPtEB.y; out.tRight = vPtEB.z;
}

// Evaluate bold Guard-to-Guard posture, Langort cut, Behind-Head Umschlagen, OR Behind-Head Offline Beheading Cleave at phase p in [0, 1].
function evalGuardPath(fromId, toId, tr, phase, mode, leverNx, leverNy, holdClock, stepProgress, departSample, out, fromLeadSide, toLeadSide) {
  const A = PLACED[fromId] ?? GUARDS.zwerch_hub;
  const B = PLACED[toId] ?? GUARDS.zwerch_hub;
  const stA = stanceForLead(A.stance, fromLeadSide, stScratchA);
  const stB = stanceForLead(B.stance, toLeadSide, stScratchB);

  if (isHeld(mode)) {
    const breath = Math.sin(holdClock * 2.4) * 0.010;
    const microR = clamp(leverNx, -1, 1) * 0.032;
    const microU = clamp(leverNy, -1, 1) * 0.028;
    out.gUp = B.guard[0] + breath + microU;
    out.gFwd = B.guard[1];
    out.gRight = B.guard[2] + microR;
    out.bUp = B.blade[0] + microU * 1.3;
    out.bFwd = B.blade[1];
    out.bRight = B.blade[2] + microR * 1.3;
    out.eUp = B.edge[0]; out.eFwd = B.edge[1]; out.eRight = B.edge[2];
    out.pRUp = B.poleR[0]; out.pRFwd = B.poleR[1]; out.pRRight = B.poleR[2];
    out.pLUp = B.poleL[0]; out.pLFwd = B.poleL[1]; out.pLRight = B.poleL[2];
    out.hipsDrop = B.hips.drop + breath * 0.5;
    out.hipsFwd = B.hips.fwd; out.hipsRight = B.hips.right;
    out.hipsYaw = B.hips.yaw; out.hipsPitch = B.hips.pitch; out.hipsRoll = B.hips.roll;
    out.spineYaw = B.spine.yaw; out.spinePitch = B.spine.pitch + breath * 0.6; out.spineRoll = B.spine.roll;
    out.lFwd = stB.lFwd; out.lRight = stB.lRight;
    out.rFwd = stB.rFwd; out.rRight = stB.rRight;
    out.lLift = 0; out.rLift = 0; out.lPitch = 0; out.rPitch = 0;
    return out;
  }

  const p = clamp01(phase);
  if (tr.keys) return tapPath(A, B, stA, stB, tr, p, departSample, out);
  // True 4-stage kinetic chain whipping: Pelvis leads -> Spine follows -> Hands snap -> Blade tip lags & whips past at peak impact!
  const s = tr.isStrike ? strikeEase(p) : smooth(p);
  const sBlade = tr.isStrike ? strikeEase(clamp01(p - 0.035)) : s;
  const arc = Math.sin(s * Math.PI);
  const bladeArc = Math.sin(sBlade * Math.PI);
  const sHips = tr.isStrike ? strikeEase(clamp01(p + 0.09)) : s;
  const sSpine = tr.isStrike ? strikeEase(clamp01(p + 0.04)) : s;

  const dBlend = departSample ? (1 - smooth(p / 0.20)) : 0;
  const aGUp = lerp(A.guard[0], departSample ? departSample.gUp : A.guard[0], dBlend);
  const aGFwd = lerp(A.guard[1], departSample ? departSample.gFwd : A.guard[1], dBlend);
  const aGRight = lerp(A.guard[2], departSample ? departSample.gRight : A.guard[2], dBlend);
  const aBUp = lerp(A.blade[0], departSample ? departSample.bUp : A.blade[0], dBlend);
  const aBFwd = lerp(A.blade[1], departSample ? departSample.bFwd : A.blade[1], dBlend);
  const aBRight = lerp(A.blade[2], departSample ? departSample.bRight : A.blade[2], dBlend);

  const wShift = (tr.weightShiftRight ?? 0) * arc;

  const isRightLead = (tr.step?.leadFoot ?? 'right') === 'right';
  const lungeScale = tr.lungeScale ?? (tr.isStrike ? 0.38 : 0);
  const arcScale = tr.arcScale ?? (tr.isStrike ? 1.0 : 1.0);
  // Dynamic Thrust-class lunge envelope for distance-scaled power cuts (peaks at p=0.46..0.66, settles smoothly to 0 at p=1!)
  const cutLungeEnv = (tr.isStrike && lungeScale > 0.01)
    ? (p < 0.46
      ? strikeEase(p / 0.46)
      : (p < 0.66 ? 1.0 : 1 - smooth((p - 0.66) / 0.34)))
    : 0;
  // Crisp anticipation coil (peaks at p~0.13) & explosive impact follow-through (peaks at p~0.56, settles cleanly by p=0.84!)
  const coilEnv = tr.isStrike ? Math.sin(clamp01(p / 0.26) * Math.PI) : 0;
  const followEnv = tr.isStrike ? Math.sin(clamp01((p - 0.28) / 0.56) * Math.PI) : 0;
  let thrustExt = 0;

  if (tr.arcStyle === 'wide_deflect') {
    // HEAVY GUARD-BREAK BLAST (hit by Vom Tag -> Alber OR Zwerch <-> Zwerch):
    //   0.00..0.38: Defender's sword is BLASTED WIDE away from centerline (outward or downward-outward),
    //               torsos recoil & wrench open leaving head/chest completely exposed!
    //   0.38..0.82: 0.30s stagger freeze with blade flung wide and slight shock tremor!
    //   0.82..1.00: Begin recovering back toward destination guard B.
    const side = tr.blowSide ?? 1; // +1 = blown wide to defender's RIGHT, -1 = blown wide to defender's LEFT
    const down = !!tr.blowDown;
    const back = !!tr.blowBack;    // Parried recoil: sword flung BACK & outward behind shoulder, chest wide open!
    const peakGUp = back ? 0.40 : (down ? 0.02 : 0.32);
    const peakGFwd = back ? -0.08 : (down ? 0.36 : 0.30);
    const peakGRight = side * (back ? 0.42 : (down ? 0.32 : 0.38));
    const peakBUp = back ? 0.48 : (down ? -0.78 : 0.44);
    const peakBFwd = back ? -0.52 : (down ? 0.18 : 0.16);
    const peakBRight = side * (back ? 0.72 : (down ? 0.60 : 0.88));
    const peakEUp = back ? 0.60 : (down ? 0.35 : 0.88);
    const peakEFwd = back ? -0.35 : (down ? 0.86 : 0.34);
    const peakERight = side * (back ? 0.62 : (down ? -0.36 : 0.33));
    const peakHipsDrop = back ? 0.14 : (down ? 0.24 : 0.16);
    const peakHipsYaw = -side * (back ? 0.56 : (down ? 0.34 : 0.48));
    const peakHipsPitch = back ? -0.22 : (down ? 0.14 : -0.12);
    const peakHipsRoll = -side * 0.12;
    const peakSpineYaw = -side * (down ? 0.30 : 0.44);
    const peakSpinePitch = down ? 0.16 : -0.20;
    const peakSpineRoll = -side * 0.12;

    if (p < 0.38) {
      const u = clamp01(p / 0.38);
      const snap = 1 - (1 - u) * (1 - u) * (1 - u); // Fast violent knock-back!
      const clearArc = Math.sin(u * Math.PI);
      out.gUp = lerp(aGUp, peakGUp, snap);
      out.gFwd = lerp(aGFwd, peakGFwd, snap) + 0.14 * clearArc;
      out.gRight = lerp(aGRight, peakGRight, snap);
      out.bUp = lerp(aBUp, peakBUp, snap) + (down ? 0 : 0.28 * clearArc);
      out.bFwd = lerp(aBFwd, peakBFwd, snap);
      out.bRight = lerp(aBRight, peakBRight, snap);
      out.eUp = lerp(A.edge[0], peakEUp, snap);
      out.eFwd = lerp(A.edge[1], peakEFwd, snap);
      out.eRight = lerp(A.edge[2], peakERight, snap);
      out.pRUp = lerp(A.poleR[0], down ? -0.06 : -0.10, snap);
      out.pRFwd = lerp(A.poleR[1], 0.50, snap);
      out.pRRight = lerp(A.poleR[2], 0.86, snap);
      out.pLUp = lerp(A.poleL[0], down ? -0.06 : -0.10, snap);
      out.pLFwd = lerp(A.poleL[1], 0.50, snap);
      out.pLRight = lerp(A.poleL[2], -0.86, snap);
      out.hipsDrop = lerp(A.hips.drop, peakHipsDrop, snap);
      out.hipsFwd = lerp(A.hips.fwd, -0.08, snap);
      out.hipsRight = lerp(A.hips.right, side * 0.09, snap);
      out.hipsYaw = lerp(A.hips.yaw, peakHipsYaw, snap);
      out.hipsPitch = lerp(A.hips.pitch, peakHipsPitch, snap);
      out.hipsRoll = lerp(A.hips.roll, peakHipsRoll, snap);
      out.spineYaw = lerp(A.spine.yaw, peakSpineYaw, snap);
      out.spinePitch = lerp(A.spine.pitch, peakSpinePitch, snap);
      out.spineRoll = lerp(A.spine.roll, peakSpineRoll, snap);
    } else if (p < 0.82) {
      const tremor = Math.sin((p - 0.38) * 46) * 0.014;
      out.gUp = peakGUp + tremor;
      out.gFwd = peakGFwd;
      out.gRight = peakGRight + side * Math.abs(tremor);
      out.bUp = peakBUp + tremor * 1.4;
      out.bFwd = peakBFwd;
      out.bRight = peakBRight;
      out.eUp = peakEUp; out.eFwd = peakEFwd; out.eRight = peakERight;
      out.pRUp = down ? -0.06 : -0.10; out.pRFwd = 0.50; out.pRRight = 0.86;
      out.pLUp = down ? -0.06 : -0.10; out.pLFwd = 0.50; out.pLRight = -0.86;
      out.hipsDrop = peakHipsDrop; out.hipsFwd = -0.08; out.hipsRight = side * 0.09;
      out.hipsYaw = peakHipsYaw; out.hipsPitch = peakHipsPitch; out.hipsRoll = peakHipsRoll;
      out.spineYaw = peakSpineYaw; out.spinePitch = peakSpinePitch; out.spineRoll = peakSpineRoll;
    } else {
      const u = smooth((p - 0.82) / 0.18);
      out.gUp = lerp(peakGUp, B.guard[0], u);
      out.gFwd = lerp(peakGFwd, B.guard[1], u);
      out.gRight = lerp(peakGRight, B.guard[2], u);
      out.bUp = lerp(peakBUp, B.blade[0], u);
      out.bFwd = lerp(peakBFwd, B.blade[1], u);
      out.bRight = lerp(peakBRight, B.blade[2], u);
      out.eUp = lerp(peakEUp, B.edge[0], u); out.eFwd = lerp(peakEFwd, B.edge[1], u); out.eRight = lerp(peakERight, B.edge[2], u);
      out.pRUp = lerp(down ? -0.06 : -0.10, B.poleR[0], u); out.pRFwd = lerp(0.50, B.poleR[1], u); out.pRRight = lerp(0.86, B.poleR[2], u);
      out.pLUp = lerp(down ? -0.06 : -0.10, B.poleL[0], u); out.pLFwd = lerp(0.50, B.poleL[1], u); out.pLRight = lerp(-0.86, B.poleL[2], u);
      out.hipsDrop = lerp(peakHipsDrop, B.hips.drop, u);
      out.hipsFwd = lerp(-0.08, B.hips.fwd, u);
      out.hipsRight = lerp(side * 0.09, B.hips.right, u);
      out.hipsYaw = lerp(peakHipsYaw, B.hips.yaw, u);
      out.hipsPitch = lerp(peakHipsPitch, B.hips.pitch, u);
      out.hipsRoll = lerp(peakHipsRoll, B.hips.roll, u);
      out.spineYaw = lerp(peakSpineYaw, B.spine.yaw, u);
      out.spinePitch = lerp(peakSpinePitch, B.spine.pitch, u);
      out.spineRoll = lerp(peakSpineRoll, B.spine.roll, u);
    }
    const recoil = p < 0.82 ? smooth(p / 0.34) : 1 - smooth((p - 0.82) / 0.18);
    out.lFwd = lerp(stA.lFwd, -0.32, recoil);
    out.lRight = lerp(stA.lRight, -0.22 + side * 0.06, recoil);
    out.rFwd = lerp(stA.rFwd, 0.36, recoil);
    out.rRight = lerp(stA.rRight, 0.22 + side * 0.06, recoil);
    out.lLift = 0; out.rLift = 0; out.lPitch = 0; out.rPitch = 0;
    return out;
  }

  if (tr.arcStyle === 'wrestle_throw') {
    // RINGEN AM SCHWERT — SHOULDER-TO-BELLY KNEE-HOOK TAKEDOWN:
    //   0.00..0.36: level-change & drive LEFT SHOULDER forward straight into opponent's BELLY
    //               (deep forward torso lean + negative yaw driving left shoulder ahead to y~0.88m, z~+0.60m),
    //               right hand clears sword single-handed out to the right flank, while FREE left hand
    //               dives down to opponent's KNEE (y~0.45m) and hooks behind it!
    //   0.36..0.74: drive shoulder HARD through opponent's belly while scooping/pulling the hooked knee
    //               backward & upward with left arm to flip opponent onto their back!
    //   0.74..1.00: rise back upright & return left hand smoothly onto the pommel!
    if (p < 0.36) {
      const u = smooth(p / 0.36);
      // Right hand clears sword forward-and-out around torso to the right flank (single-handed, zero skim)!
      const clearArc = Math.sin(u * Math.PI);
      out.gUp = lerp(aGUp, 0.26, u);
      out.gFwd = lerp(aGFwd, 0.24, u) + 0.12 * clearArc;
      out.gRight = lerp(aGRight, 0.42, u);
      // Hold single-handed sword naturally outward-back-right along forearm extension (<65deg wrist through full throw!)
      out.bUp = lerp(aBUp, 0.34, u);
      out.bFwd = lerp(aBFwd, -0.14, u) + 0.04 * clearArc;
      out.bRight = lerp(aBRight, 0.93, u);
      out.eUp = lerp(A.edge[0], -0.18, u); out.eFwd = lerp(A.edge[1], 0.97, u); out.eRight = lerp(A.edge[2], 0.14, u);
      out.pRUp = lerp(A.poleR[0], -0.40, u); out.pRFwd = lerp(A.poleR[1], 0.08, u); out.pRRight = lerp(A.poleR[2], 0.91, u);
      out.pLUp = lerp(A.poleL[0], 0.14, u); out.pLFwd = lerp(A.poleL[1], 0.48, u); out.pLRight = lerp(A.poleL[2], -0.87, u);
      // Deep forward shoulder-drive tackle: drop hips, drive pelvis forward, pitch torso deeply forward,
      // and rotate NEGATIVE yaw (-Y) so the LEFT SHOULDER rams straight into opponent's BELLY!
      out.hipsDrop = lerp(A.hips.drop, 0.24, u);
      out.hipsFwd = lerp(A.hips.fwd, 0.25, u);
      out.hipsRight = lerp(A.hips.right, 0.03, u);
      out.hipsYaw = lerp(A.hips.yaw, -0.34, u);
      out.hipsPitch = lerp(A.hips.pitch, 0.34, u);
      out.hipsRoll = lerp(A.hips.roll, -0.09, u);
      out.spineYaw = lerp(A.spine.yaw, -0.24, u);
      out.spinePitch = lerp(A.spine.pitch, 0.46, u);
      out.spineRoll = lerp(A.spine.roll, -0.08, u);
    } else if (p < 0.74) {
      const u = strikeEase((p - 0.36) / 0.38);
      out.gUp = lerp(0.26, 0.24, u);
      out.gFwd = lerp(0.24, 0.18, u);
      out.gRight = lerp(0.42, 0.44, u);
      out.bUp = lerp(0.34, 0.26, u);
      out.bFwd = lerp(-0.14, -0.26, u);
      out.bRight = lerp(0.93, 0.93, u);
      out.eUp = -0.16; out.eFwd = 0.95; out.eRight = 0.24;
      out.pRUp = -0.40; out.pRFwd = 0.06; out.pRRight = 0.91;
      out.pLUp = 0.18; out.pLFwd = 0.56; out.pLRight = -0.81;
      // Ram left shoulder forward-through opponent's belly while surging upward & torquing to topple them!
      out.hipsDrop = lerp(0.24, 0.14, u);
      out.hipsFwd = lerp(0.25, 0.30, u);
      out.hipsRight = lerp(0.03, 0.08, u);
      out.hipsYaw = lerp(-0.34, -0.56, u);
      out.hipsPitch = lerp(0.34, 0.20, u);
      out.hipsRoll = lerp(-0.09, -0.12, u);
      out.spineYaw = lerp(-0.24, -0.40, u);
      out.spinePitch = lerp(0.46, 0.24, u);
      out.spineRoll = lerp(-0.08, -0.10, u);
    } else {
      const u = smooth((p - 0.74) / 0.26);
      out.gUp = lerp(0.24, B.guard[0], u);
      out.gFwd = lerp(0.18, B.guard[1], u);
      out.gRight = lerp(0.44, B.guard[2], u);
      out.bUp = lerp(0.26, B.blade[0], u);
      out.bFwd = lerp(-0.26, B.blade[1], u);
      out.bRight = lerp(0.93, B.blade[2], u);
      out.eUp = lerp(-0.16, B.edge[0], u); out.eFwd = lerp(0.95, B.edge[1], u); out.eRight = lerp(0.24, B.edge[2], u);
      out.pRUp = lerp(-0.40, B.poleR[0], u); out.pRFwd = lerp(0.06, B.poleR[1], u); out.pRRight = lerp(0.91, B.poleR[2], u);
      out.pLUp = lerp(0.18, B.poleL[0], u); out.pLFwd = lerp(0.56, B.poleL[1], u); out.pLRight = lerp(-0.81, B.poleL[2], u);
      out.hipsDrop = lerp(0.14, B.hips.drop, u);
      out.hipsFwd = lerp(0.30, B.hips.fwd, u);
      out.hipsRight = lerp(0.08, B.hips.right, u);
      out.hipsYaw = lerp(-0.56, B.hips.yaw, u);
      out.hipsPitch = lerp(0.20, B.hips.pitch, u);
      out.hipsRoll = lerp(-0.12, B.hips.roll, u);
      out.spineYaw = lerp(-0.40, B.spine.yaw, u);
      out.spinePitch = lerp(0.24, B.spine.pitch, u);
      out.spineRoll = lerp(-0.10, B.spine.roll, u);
    }
    // Deep single-leg penetration step: LEFT foot shoots deep between/beside opponent's legs, RIGHT foot drives from behind!
    const wrLunge = p < 0.74 ? smooth(p / 0.36) : 1 - smooth((p - 0.74) / 0.26);
    out.lFwd = lerp(stA.lFwd, 0.46, wrLunge);
    out.lRight = lerp(stA.lRight, -0.18, wrLunge);
    out.rFwd = lerp(stA.rFwd, -0.34, wrLunge);
    out.rRight = lerp(stA.rRight, 0.24, wrLunge);
    out.lLift = p < 0.30 ? 0.09 * Math.sin((p / 0.30) * Math.PI) : 0;
    out.rLift = 0; out.lPitch = 0; out.rPitch = 0.22 * wrLunge;
    return out;
  }

  if (tr.arcStyle === 'execute_neck') {
    // COUP DE GRACE (Vertical downward two-handed plunge straight into downed opponent's NECK!):
    //   0.00..0.28: raise both hands high in front, inverting point straight downward toward ground neck
    //   0.28..0.54: EXPLOSIVE downward plunge dropping into deep kneeling lunge — tip drives deep to y~0.14m!
    //   0.54..0.72: brief brutal hold with steel planted in opponent's neck
    //   0.72..1.00: crisp extraction rising back to guard!
    let plunge = 0;
    let prep = 0;
    if (p < 0.28) {
      prep = smooth(p / 0.28);
      out.gUp = lerp(aGUp, 0.48, prep);
      out.gFwd = lerp(aGFwd, 0.38, prep);
      out.gRight = lerp(aGRight, 0.0, prep);
      out.bUp = lerp(aBUp, -0.82, prep);
      out.bFwd = lerp(aBFwd, 0.57, prep);
      out.bRight = lerp(aBRight, 0.0, prep);
      out.eUp = 0.57; out.eFwd = 0.82; out.eRight = 0.0;
      out.pRUp = 0.28; out.pRFwd = 0.36; out.pRRight = 0.89;
      out.pLUp = 0.24; out.pLFwd = 0.38; out.pLRight = -0.89;
      out.hipsDrop = lerp(A.hips.drop, 0.10, prep);
      out.hipsFwd = lerp(A.hips.fwd, 0.06, prep);
      out.hipsRight = 0; out.hipsYaw = 0; out.hipsPitch = lerp(A.hips.pitch, 0.10, prep); out.hipsRoll = 0;
      out.spineYaw = 0; out.spinePitch = lerp(A.spine.pitch, 0.14, prep); out.spineRoll = 0;
    } else if (p < 0.72) {
      plunge = p < 0.54 ? strikeEase((p - 0.28) / 0.26) : 1.0;
      out.gUp = lerp(0.48, 0.04, plunge);
      out.gFwd = lerp(0.38, 0.44, plunge);
      out.gRight = 0.0;
      // Blade plunges steeply straight downward into downed enemy's neck (~0.15m off floor)!
      out.bUp = lerp(-0.82, -0.92, plunge);
      out.bFwd = lerp(0.57, 0.39, plunge);
      out.bRight = 0.0;
      out.eUp = 0.39; out.eFwd = 0.92; out.eRight = 0.0;
      out.pRUp = lerp(0.28, 0.10, plunge); out.pRFwd = 0.42; out.pRRight = 0.90;
      out.pLUp = lerp(0.24, 0.08, plunge); out.pLFwd = 0.44; out.pLRight = -0.89;
      out.hipsDrop = lerp(0.10, 0.26, plunge);
      out.hipsFwd = lerp(0.06, 0.16, plunge);
      out.hipsRight = 0; out.hipsYaw = 0;
      out.hipsPitch = lerp(0.10, 0.24, plunge); out.hipsRoll = 0;
      out.spineYaw = 0; out.spinePitch = lerp(0.14, 0.32, plunge); out.spineRoll = 0;
    } else {
      const u = smooth((p - 0.72) / 0.28);
      plunge = 1 - u;
      out.gUp = lerp(0.04, B.guard[0], u);
      out.gFwd = lerp(0.44, B.guard[1], u);
      out.gRight = lerp(0.0, B.guard[2], u);
      out.bUp = lerp(-0.92, B.blade[0], u);
      out.bFwd = lerp(0.39, B.blade[1], u);
      out.bRight = lerp(0.0, B.blade[2], u);
      out.eUp = lerp(0.39, B.edge[0], u); out.eFwd = lerp(0.92, B.edge[1], u); out.eRight = lerp(0.0, B.edge[2], u);
      out.pRUp = B.poleR[0]; out.pRFwd = B.poleR[1]; out.pRRight = B.poleR[2];
      out.pLUp = B.poleL[0]; out.pLFwd = B.poleL[1]; out.pLRight = B.poleL[2];
      out.hipsDrop = lerp(0.26, B.hips.drop, u);
      out.hipsFwd = lerp(0.16, B.hips.fwd, u);
      out.hipsRight = lerp(0, B.hips.right, u);
      out.hipsYaw = lerp(0, B.hips.yaw, u);
      out.hipsPitch = lerp(0.24, B.hips.pitch, u);
      out.hipsRoll = lerp(0, B.hips.roll, u);
      out.spineYaw = lerp(0, B.spine.yaw, u);
      out.spinePitch = lerp(0.32, B.spine.pitch, u);
      out.spineRoll = lerp(0, B.spine.roll, u);
    }
    out.rFwd = lerp(stA.rFwd, 0.46, plunge);
    out.rRight = lerp(stA.rRight, 0.20, plunge);
    out.lFwd = lerp(stA.lFwd, -0.32, plunge);
    out.lRight = lerp(stA.lRight, -0.20, plunge);
    out.rLift = 0; out.lLift = 0; out.rPitch = 0; out.lPitch = 0.22 * plunge;
    return out;
  }

  if (tr.arcStyle === 'thrust') {
    // DEEP EXPLOSIVE LUNGE THRUST (Ausfall-Stich) with coil -> blistering snap lunge -> heavy recovery!
    // 0.00..0.22: coiled tension | 0.22..0.50: explosive lunge snap! | 0.50..0.68: peak hold | 0.68..1.00: recovery
    thrustExt = p < 0.50
      ? strikeEase(p / 0.50)
      : (p < 0.68 ? 1.0 : 1 - smooth((p - 0.68) / 0.32));
    const guardHeight = clamp(A.guard[0], 0.12, 0.36);
    out.gUp = lerp(aGUp, guardHeight, thrustExt);
    out.gFwd = lerp(aGFwd, 0.64, thrustExt);       // Maximum full-arm forward reach!
    out.gRight = lerp(aGRight, 0.0, thrustExt);    // Converges cleanly onto dead centerline!
    // Aim blade dead straight forward along centerline (+Z)!
    // Preserve starting edge's vertical hemisphere (or smoothly roll around forward axis) so thrusting
    // from low Pflug NEVER linearly passes edge through (0,0,0) and snaps the wrist!
    out.bUp = lerp(aBUp, 0.02, thrustExt);
    out.bFwd = lerp(aBFwd, 0.999, thrustExt);
    out.bRight = lerp(aBRight, 0.0, thrustExt);
    const lowStart = A.edge[0] < -0.25;
    const tEdgeU = lowStart ? -0.78 : 0.88;
    const tEdgeR = lowStart ? (A.guard[2] >= 0 ? 0.62 : -0.62) : (A.guard[2] >= 0 ? 0.46 : -0.46);
    out.eUp = lerp(A.edge[0], tEdgeU, thrustExt);
    out.eFwd = lerp(A.edge[1], 0.02, thrustExt);
    out.eRight = lerp(A.edge[2], tEdgeR, thrustExt);
    out.pRUp = lerp(A.poleR[0], -0.16, thrustExt); out.pRFwd = lerp(A.poleR[1], 0.42, thrustExt); out.pRRight = lerp(A.poleR[2], 0.89, thrustExt);
    out.pLUp = lerp(A.poleL[0], -0.20, thrustExt); out.pLFwd = lerp(A.poleL[1], 0.42, thrustExt); out.pLRight = lerp(A.poleL[2], -0.88, thrustExt);
    // Deep martial lunge: straight extended rear leg pushing forward, athletic front knee bend!
    out.hipsDrop = 0.078 + 0.048 * thrustExt;
    out.hipsFwd = A.hips.fwd + 0.14 * thrustExt;
    out.hipsRight = lerp(A.hips.right, 0.0, thrustExt);
    out.hipsYaw = lerp(A.hips.yaw, isRightLead ? -0.30 : 0.30, thrustExt);
    out.hipsPitch = A.hips.pitch + 0.15 * thrustExt;
    out.hipsRoll = lerp(A.hips.roll, 0.0, thrustExt);
    out.spineYaw = lerp(A.spine.yaw, isRightLead ? -0.18 : 0.18, thrustExt);
    out.spinePitch = A.spine.pitch + 0.22 * thrustExt;
    out.spineRoll = lerp(A.spine.roll, 0.0, thrustExt);
  } else if (tr.arcStyle === 'behind_head') {
    // BEHIND-HEAD UMSCHLAGEN (e.g. Left Ochs -> Right Ochs or Bind-Escape Counter!):
    // Hands & blade rotate AWAY from the blocked opponent blade, whip cleanly OVER & BEHIND
    // the head (safe clearance above skull!), then cleave forcefully into the open opposite side!
    const dir = tr.whipDir ?? (B.x >= A.x ? 1 : -1); // +1 = whipping over/behind to right flank then cleaving IN, -1 = to left flank
    if (p < 0.38) {
      // Phase 1 (0..0.38): Lift hands boldly above brow & sweep blade cleanly OVER & around the head!
      const u = smooth(p / 0.38);
      const liftArc = Math.sin(u * Math.PI * 0.5);
      out.gUp = lerp(aGUp, 0.56, u);
      out.gFwd = lerp(aGFwd, 0.28, u);
      out.gRight = lerp(aGRight, dir * 0.14, u);
      // Blade tilts cleanly backward over the crown FIRST (C0-continuous into Phase 2 at p=0.38!)
      const upLead = Math.sin(u * Math.PI * 0.5);
      out.bUp = lerp(aBUp, 0.62, upLead);
      out.bFwd = lerp(aBFwd, -0.46, upLead);
      out.bRight = lerp(aBRight, dir * 0.63, u);
      out.eUp = lerp(A.edge[0], 0.48, u);
      out.eFwd = lerp(A.edge[1], 0.74, u);
      out.eRight = lerp(A.edge[2], dir * 0.46, u);
      out.pRUp = lerp(A.poleR[0], -0.02, u); out.pRFwd = lerp(A.poleR[1], 0.66, u); out.pRRight = lerp(A.poleR[2], 0.75, u);
      out.pLUp = lerp(A.poleL[0], -0.04, u); out.pLFwd = lerp(A.poleL[1], 0.66, u); out.pLRight = lerp(A.poleL[2], -0.75, u);
      out.hipsDrop = lerp(A.hips.drop, 0.08, liftArc);
      out.hipsFwd = lerp(A.hips.fwd, 0.02, u);
      out.hipsRight = lerp(A.hips.right, dir * 0.04, u);
      out.hipsYaw = lerp(A.hips.yaw, dir * 0.28, u); // Counter-coil torso before whip!
      out.hipsPitch = lerp(A.hips.pitch, -0.04, u);
      out.hipsRoll = lerp(A.hips.roll, -dir * 0.06, u);
      out.spineYaw = lerp(A.spine.yaw, dir * 0.20, u);
      out.spinePitch = lerp(A.spine.pitch, -0.10, u);
      out.spineRoll = lerp(A.spine.roll, -dir * 0.05, u);
    } else if (p < 0.78) {
      // Phase 2 (0.38..0.78): Whip boldly around destination flank & cleave diagonally across opponent's opening!
      const u = strikeEase((p - 0.38) / 0.40);
      const flank = Math.sin(u * Math.PI);
      out.gUp = lerp(0.56, 0.38, u);
      out.gFwd = lerp(0.28, 0.40, u) + 0.06 * flank;
      out.gRight = lerp(dir * 0.14, dir * 0.12, u) + dir * 0.10 * flank;
      // Diagonal sweeping cut across centerline (C0-continuous from Phase 1 & into Phase 3,
      // keeping edge on the anatomical outer/upper cutting face so right wrist never opposes forearm!)
      out.bUp = lerp(0.62, -0.18, u);
      out.bFwd = lerp(-0.46, 0.84, u);
      out.bRight = lerp(dir * 0.63, -dir * 0.50, u) + dir * 0.18 * flank;
      out.eUp = lerp(0.48, 0.55, u);
      out.eFwd = lerp(0.74, 0.25, u);
      out.eRight = lerp(dir * 0.46, dir * 0.68, u);
      out.pRUp = lerp(-0.02, B.poleR[0], u); out.pRFwd = lerp(0.66, B.poleR[1] + 0.06, u); out.pRRight = lerp(0.75, B.poleR[2], u);
      out.pLUp = lerp(-0.04, B.poleL[0], u); out.pLFwd = lerp(0.66, B.poleL[1] + 0.06, u); out.pLRight = lerp(-0.75, B.poleL[2], u);
      out.hipsDrop = lerp(0.08, B.hips.drop + 0.06, u);
      out.hipsFwd = lerp(0.02, B.hips.fwd + 0.12, u);
      out.hipsRight = lerp(dir * 0.04, B.hips.right + dir * 0.06, u);
      out.hipsYaw = lerp(dir * 0.28, B.hips.yaw - dir * 0.16, u);
      out.hipsPitch = lerp(-0.04, B.hips.pitch + 0.14, u);
      out.hipsRoll = lerp(-dir * 0.06, B.hips.roll - dir * 0.08, u);
      out.spineYaw = lerp(dir * 0.20, B.spine.yaw - dir * 0.14, u);
      out.spinePitch = lerp(-0.10, B.spine.pitch + 0.18, u);
      out.spineRoll = lerp(-dir * 0.05, B.spine.roll - dir * 0.07, u);
    } else {
      // Phase 3 (0.78..1.00): Settle crisply back into destination roof guard B (e.g. Right Ochs)!
      const u = smooth((p - 0.78) / 0.22);
      out.gUp = lerp(0.38, B.guard[0], u);
      out.gFwd = lerp(0.40, B.guard[1], u);
      out.gRight = lerp(dir * 0.12, B.guard[2], u);
      out.bUp = lerp(-0.18, B.blade[0], u);
      out.bFwd = lerp(0.84, B.blade[1], u);
      out.bRight = lerp(-dir * 0.50, B.blade[2], u);
      out.eUp = lerp(0.55, B.edge[0], u); out.eFwd = lerp(0.25, B.edge[1], u); out.eRight = lerp(dir * 0.68, B.edge[2], u);
      out.pRUp = B.poleR[0]; out.pRFwd = B.poleR[1]; out.pRRight = B.poleR[2];
      out.pLUp = B.poleL[0]; out.pLFwd = B.poleL[1]; out.pLRight = B.poleL[2];
      out.hipsDrop = lerp(B.hips.drop + 0.06, B.hips.drop, u);
      out.hipsFwd = lerp(B.hips.fwd + 0.12, B.hips.fwd, u);
      out.hipsRight = lerp(B.hips.right + dir * 0.06, B.hips.right, u);
      out.hipsYaw = lerp(B.hips.yaw - dir * 0.16, B.hips.yaw, u);
      out.hipsPitch = lerp(B.hips.pitch + 0.14, B.hips.pitch, u);
      out.hipsRoll = lerp(B.hips.roll - dir * 0.08, B.hips.roll, u);
      out.spineYaw = lerp(B.spine.yaw - dir * 0.14, B.spine.yaw, u);
      out.spinePitch = lerp(B.spine.pitch + 0.18, B.spine.pitch, u);
      out.spineRoll = lerp(B.spine.roll - dir * 0.07, B.spine.roll, u);
    }
  } else if (tr.arcStyle === 'behind_head_behead') {
    // OCHS -> OPPOSITE ZWERCH / OPPOSITE PFLUG:
    //   0.00..0.34: Smooth overhead/behind-head blade rotation (hands stay comfortably high & forward
    //               above brow so shoulders/deltoids NEVER pinch or invert, while blade whips cleanly
    //               behind the crown and loads back to the departure flank!)
    //   0.34..0.76: Explosive decapitating cleave across neck height (`beheadLevel === 'neck'`) or
    //               steep diagonal neck-to-shoulder cleave (`'cleave'`) while stepping 45 deg OFF-LINE
    //               to the flank-front (측·정면) with full hip-spine rotational whip!
    //   0.76..1.00: Crisp athletic follow-through settling into destination Zwerch (point at foe) or Pflug!
    const dir = tr.whipDir ?? (B.x >= A.x ? 1 : -1); // +1 = Left Ochs -> Right Zwerch/Pflug, -1 = Right Ochs -> Left
    const isNeck = tr.beheadLevel === 'neck';
    // Peak wind-up pose at p = 0.34 (blade wrapped cleanly behind head, hands high & in front of crown -> zero joint crunch!)
    const wGUp = 0.57, wGFwd = 0.22, wGRight = -dir * 0.12;
    const wBUp = 0.46, wBFwd = -0.74, wBRight = -dir * 0.49;
    const wEUp = 0.62, wEFwd = 0.72, wERight = dir * 0.30;
    // End-of-cleave pose at p = 0.76 (driven through opponent's neck across to destination flank!)
    const fGUp = isNeck ? 0.32 : 0.16;
    const fGFwd = isNeck ? 0.48 : 0.45;
    const fGRight = dir * (isNeck ? 0.24 : 0.19);
    const fBUp = isNeck ? 0.05 : 0.02;
    const fBFwd = isNeck ? 0.95 : 0.96;
    const fBRight = dir * (isNeck ? 0.28 : 0.18);
    const fEUp = isNeck ? 0.46 : -0.68;
    const fEFwd = isNeck ? 0.26 : 0.32;
    const fERight = dir * (isNeck ? 0.85 : 0.66);

    if (p < 0.34) {
      const u = smooth(p / 0.34);
      const crownArc = Math.sin(u * Math.PI); // Lifts blade smoothly over top of skull at p~0.17!
      out.gUp = lerp(aGUp, wGUp, u) + 0.04 * crownArc;
      out.gFwd = lerp(aGFwd, wGFwd, u) + 0.04 * crownArc;
      out.gRight = lerp(aGRight, wGRight, u);
      out.bUp = lerp(aBUp, wBUp, u) + 0.56 * crownArc;
      out.bFwd = lerp(aBFwd, wBFwd, u);
      out.bRight = lerp(aBRight, wBRight, u) - dir * 0.16 * crownArc;
      out.eUp = lerp(A.edge[0], wEUp, u);
      out.eFwd = lerp(A.edge[1], wEFwd, u);
      out.eRight = lerp(A.edge[2], wERight, u);
      // Keep elbows open forward-and-outward above shoulders so arms NEVER twist behind torso!
      out.pRUp = lerp(A.poleR[0], 0.06, u); out.pRFwd = lerp(A.poleR[1], 0.66, u); out.pRRight = lerp(A.poleR[2], 0.75, u);
      out.pLUp = lerp(A.poleL[0], 0.04, u); out.pLFwd = lerp(A.poleL[1], 0.66, u); out.pLRight = lerp(A.poleL[2], -0.75, u);
      // Counter-coil pelvis & spine into departure side (+dir*yaw in RHS = coil left when dir=+1)
      out.hipsDrop = lerp(A.hips.drop, 0.095, u);
      out.hipsFwd = lerp(A.hips.fwd, 0.04, u);
      out.hipsRight = lerp(A.hips.right, -dir * 0.02, u);
      out.hipsYaw = lerp(A.hips.yaw, dir * 0.32, u);
      out.hipsPitch = lerp(A.hips.pitch, -0.04, u);
      out.hipsRoll = lerp(A.hips.roll, dir * 0.05, u);
      out.spineYaw = lerp(A.spine.yaw, dir * 0.24, u);
      out.spinePitch = lerp(A.spine.pitch, -0.09, u);
      out.spineRoll = lerp(A.spine.roll, dir * 0.04, u);
    } else if (p < 0.76) {
      const u = strikeEase((p - 0.34) / 0.42);
      const sweepBell = Math.sin(u * Math.PI); // Wide horizontal/diagonal decapitation arc around neck!
      const whipLead = Math.sin(u * Math.PI * 0.72);
      out.gUp = lerp(wGUp, fGUp, u) + (isNeck ? 0.05 : 0.02) * sweepBell;
      out.gFwd = lerp(wGFwd, fGFwd, u) + 0.14 * sweepBell;
      out.gRight = lerp(wGRight, fGRight, u) - dir * 0.06 * Math.sin(u * Math.PI * 0.5) * (1 - u);
      // Sweeps wide around departure outer arc (-dir*0.92 at u~0.35), then rockets flat/diagonal through
      // opponent's neck (bFwd ~ +0.98 at u~0.65) and finishes across on destination flank!
      const outArc = Math.sin(u * Math.PI) * (1 - 0.65 * u);
      out.bUp = lerp(wBUp, fBUp, u) + (isNeck ? 0.08 : -0.10) * sweepBell;
      out.bFwd = lerp(wBFwd, fBFwd, u) + 0.56 * sweepBell;
      out.bRight = lerp(wBRight, fBRight, u) - dir * 0.68 * outArc;
      out.eUp = lerp(wEUp, fEUp, u);
      out.eFwd = lerp(wEFwd, fEFwd, u) + 0.20 * sweepBell;
      out.eRight = lerp(wERight, fERight, u) + dir * 0.34 * sweepBell;
      out.pRUp = lerp(0.06, B.poleR[0], u); out.pRFwd = lerp(0.66, B.poleR[1] + 0.10 * sweepBell, u); out.pRRight = lerp(0.75, B.poleR[2], u);
      out.pLUp = lerp(0.04, B.poleL[0], u); out.pLFwd = lerp(0.66, B.poleL[1] + 0.10 * sweepBell, u); out.pLRight = lerp(-0.75, B.poleL[2], u);
      // Explosive offline flank-front lunge (straight driving rear leg + rotational beheading torque!)
      out.hipsDrop = lerp(0.085, 0.135, u);
      out.hipsFwd = lerp(0.04, 0.12, whipLead);
      out.hipsRight = lerp(-dir * 0.02, dir * 0.11, u);
      out.hipsYaw = lerp(dir * 0.32, -dir * 0.42, u);
      out.hipsPitch = lerp(-0.04, 0.14, whipLead);
      out.hipsRoll = lerp(dir * 0.05, -dir * 0.09, u);
      out.spineYaw = lerp(dir * 0.24, -dir * 0.28, u);
      out.spinePitch = lerp(-0.09, 0.17, whipLead);
      out.spineRoll = lerp(dir * 0.04, -dir * 0.08, u);
    } else {
      const u = smooth((p - 0.76) / 0.24);
      out.gUp = lerp(fGUp, B.guard[0], u);
      out.gFwd = lerp(fGFwd, B.guard[1], u);
      out.gRight = lerp(fGRight, B.guard[2], u);
      out.bUp = lerp(fBUp, B.blade[0], u);
      out.bFwd = lerp(fBFwd, B.blade[1], u);
      out.bRight = lerp(fBRight, B.blade[2], u);
      out.eUp = lerp(fEUp, B.edge[0], u);
      out.eFwd = lerp(fEFwd, B.edge[1], u);
      out.eRight = lerp(fERight, B.edge[2], u);
      out.pRUp = B.poleR[0]; out.pRFwd = B.poleR[1]; out.pRRight = B.poleR[2];
      out.pLUp = B.poleL[0]; out.pLFwd = B.poleL[1]; out.pLRight = B.poleL[2];
      out.hipsDrop = lerp(0.135, B.hips.drop, u);
      out.hipsFwd = lerp(0.12, B.hips.fwd, u);
      out.hipsRight = lerp(dir * 0.11, B.hips.right, u);
      out.hipsYaw = lerp(-dir * 0.42, B.hips.yaw, u);
      out.hipsPitch = lerp(0.14, B.hips.pitch, u);
      out.hipsRoll = lerp(-dir * 0.09, B.hips.roll, u);
      out.spineYaw = lerp(-dir * 0.28, B.spine.yaw, u);
      out.spinePitch = lerp(0.17, B.spine.pitch, u);
      out.spineRoll = lerp(-dir * 0.08, B.spine.roll, u);
    }
  } else if (tr.arcStyle === 'spin_cleave') {
    // 360-DEGREE HIGH-SPEED WHIRLWIND CLEAVE (좌 즈버크 <-> 우 즈버크 고속 360° 회전 광역참!):
    // Paired with full-body `spinYaw` (0 -> -dir * 2*PI) in apply() so pelvis, spine, both arms,
    // sword and legs rotate together with ZERO joint twisting, ZERO clipping, and HUGE horizontal reach!
    //   0.00..0.14: crisp compact launch coil into horizontal wide-sweep extension
    //   0.14..0.82: full-arm extended horizontal whirlwind cleave (blade sweeping 360° flat at chest/neck height!)
    //   0.82..1.00: weighty settle back into opposite destination Zwerch guard B
    const dir = tr.spinDir ?? (B.x >= A.x ? 1 : -1); // +1 = L->R clockwise spin, -1 = R->L counter-clockwise spin
    // Peak extended horizontal whirlwind pose (blade sweeps wide outward-forward along spin tangent!)
    const sGUp = 0.28, sGFwd = 0.50, sGRight = dir * 0.14;
    const sBUp = 0.04, sBFwd = 0.88, sBRight = -dir * 0.47;
    // True cutting edge aims squarely along the rotational tangent (+dir * Right, slightly forward)
    const sEUp = 0.04, sEFwd = 0.46, sERight = dir * 0.89;
    const sPRUp = -0.10, sPRFwd = 0.48, sPRRight = 0.87;
    const sPLUp = -0.12, sPLFwd = 0.48, sPLRight = -0.87;
    if (p < 0.14) {
      const u = smooth(p / 0.14);
      out.gUp = lerp(aGUp, sGUp, u);
      out.gFwd = lerp(aGFwd, sGFwd, u);
      out.gRight = lerp(aGRight, sGRight, u);
      out.bUp = lerp(aBUp, sBUp, u);
      out.bFwd = lerp(aBFwd, sBFwd, u);
      out.bRight = lerp(aBRight, sBRight, u);
      out.eUp = lerp(A.edge[0], sEUp, u);
      out.eFwd = lerp(A.edge[1], sEFwd, u);
      out.eRight = lerp(A.edge[2], sERight, u);
      out.pRUp = lerp(A.poleR[0], sPRUp, u); out.pRFwd = lerp(A.poleR[1], sPRFwd, u); out.pRRight = lerp(A.poleR[2], sPRRight, u);
      out.pLUp = lerp(A.poleL[0], sPLUp, u); out.pLFwd = lerp(A.poleL[1], sPLFwd, u); out.pLRight = lerp(A.poleL[2], sPLRight, u);
      out.hipsDrop = lerp(A.hips.drop, 0.115, u);
      out.hipsFwd = lerp(A.hips.fwd, 0.09, u);
      out.hipsRight = lerp(A.hips.right, dir * 0.04, u);
      out.hipsYaw = lerp(A.hips.yaw, -dir * 0.22, u);
      out.hipsPitch = lerp(A.hips.pitch, 0.11, u);
      out.hipsRoll = lerp(A.hips.roll, -dir * 0.08, u);
      out.spineYaw = lerp(A.spine.yaw, -dir * 0.20, u);
      out.spinePitch = lerp(A.spine.pitch, 0.14, u);
      out.spineRoll = lerp(A.spine.roll, -dir * 0.07, u);
    } else if (p < 0.82) {
      const u = (p - 0.14) / 0.68;
      const whip = Math.sin(u * Math.PI);
      out.gUp = sGUp + 0.03 * whip;
      out.gFwd = sGFwd + 0.06 * whip;
      out.gRight = sGRight + dir * 0.06 * whip;
      out.bUp = sBUp;
      out.bFwd = sBFwd + 0.08 * whip;
      out.bRight = sBRight + dir * 0.20 * u;
      out.eUp = sEUp;
      out.eFwd = sEFwd;
      out.eRight = sERight;
      out.pRUp = sPRUp; out.pRFwd = sPRFwd + 0.08 * whip; out.pRRight = sPRRight;
      out.pLUp = sPLUp; out.pLFwd = sPLFwd + 0.08 * whip; out.pLRight = sPLRight;
      out.hipsDrop = 0.115 + 0.025 * whip;
      out.hipsFwd = 0.09 + 0.04 * whip;
      out.hipsRight = dir * 0.04;
      out.hipsYaw = -dir * (0.22 + 0.10 * whip);
      out.hipsPitch = 0.11 + 0.05 * whip;
      out.hipsRoll = -dir * (0.08 + 0.05 * whip);
      out.spineYaw = -dir * (0.20 + 0.12 * whip);
      out.spinePitch = 0.14 + 0.05 * whip;
      out.spineRoll = -dir * (0.07 + 0.04 * whip);
    } else {
      const u = smooth((p - 0.82) / 0.18);
      out.gUp = lerp(sGUp, B.guard[0], u);
      out.gFwd = lerp(sGFwd, B.guard[1], u);
      out.gRight = lerp(sGRight, B.guard[2], u);
      out.bUp = lerp(sBUp, B.blade[0], u);
      out.bFwd = lerp(sBFwd, B.blade[1], u);
      out.bRight = lerp(sBRight + dir * 0.20, B.blade[2], u);
      out.eUp = lerp(sEUp, B.edge[0], u);
      out.eFwd = lerp(sEFwd, B.edge[1], u);
      out.eRight = lerp(sERight, B.edge[2], u);
      out.pRUp = lerp(sPRUp, B.poleR[0], u); out.pRFwd = lerp(sPRFwd, B.poleR[1], u); out.pRRight = lerp(sPRRight, B.poleR[2], u);
      out.pLUp = lerp(sPLUp, B.poleL[0], u); out.pLFwd = lerp(sPLFwd, B.poleL[1], u); out.pLRight = lerp(sPLRight, B.poleL[2], u);
      out.hipsDrop = lerp(0.115, B.hips.drop, u);
      out.hipsFwd = lerp(0.09, B.hips.fwd, u);
      out.hipsRight = lerp(dir * 0.04, B.hips.right, u);
      out.hipsYaw = lerp(-dir * 0.22, B.hips.yaw, u);
      out.hipsPitch = lerp(0.11, B.hips.pitch, u);
      out.hipsRoll = lerp(-dir * 0.08, B.hips.roll, u);
      out.spineYaw = lerp(-dir * 0.20, B.spine.yaw, u);
      out.spinePitch = lerp(0.14, B.spine.pitch, u);
      out.spineRoll = lerp(-dir * 0.07, B.spine.roll, u);
    }
  } else if (tr.arcStyle === 'circle_feint') {
    // BOWSTRING-COILED 4x EXPLOSIVE DASH + MID-DASH BINDING-CIRCLE CLEAVE (폼탁 출발 5종: 알버/좌우 플루크/좌우 즈버크):
    //   0.00..0.18: Taut BOWSTRING BINDING COIL — deep rear crouch, pelvis pulled back, sword coiled tightly behind back!
    //   0.18..0.36: EXPLOSIVE LAUNCH — as the 4x dash erupts forward, sword unwinds over crown into forward feint threat `K1`!
    //   0.36..0.56: MID-DASH CIRCLE LOOP — right in the middle of the explosive dash, blade whips in a wide 3D circular loop
    //               through low-outer flank up to opposite high crown `K2`!
    //   0.56..0.84: BRAKE & MOMENTUM TRUE CLEAVE — sudden brake right in front of the enemy unleashes full rotational
    //               momentum into the target finish (`alber` vertical smash, `pflug` diagonal cleave, `zwerch` horizontal behead)!
    //   0.84..1.00: Crisp weighted settle into destination guard B.
    const fDir = tr.feintDir ?? 1;
    const isAlber = toId === 'alber';
    const isZwerch = toId === 'zwerch_left' || toId === 'zwerch_right';
    // Keyframe 0 (p=0.18): Bowstring taut compression coil (deep rear-weighted pelvis/spine spring while preserving exact Vom Tag grip reach!)
    const k0GUp = A.guard[0];
    const k0GFwd = A.guard[1];
    const k0GRight = A.guard[2];
    const k0BUp = A.blade[0];
    const k0BFwd = A.blade[1];
    const k0BRight = A.blade[2];
    // Keyframe 1 (p=0.36): Forward feint threat mid-dash launch
    const k1GUp = 0.39, k1GFwd = 0.46, k1GRight = fDir * 0.14;
    const k1BUp = -0.05, k1BFwd = 0.90, k1BRight = fDir * 0.42;
    const k1EUp = 0.48, k1EFwd = 0.34, k1ERight = fDir * 0.81;
    // Keyframe 2 (p=0.56): Top of the Mid-Dash Circle (opposite high crown loaded for explosive strike!)
    const k2GUp = 0.55, k2GFwd = 0.32, k2GRight = -fDir * 0.16;
    const k2BUp = 0.78, k2BFwd = 0.20, k2BRight = -fDir * 0.59;
    const k2EUp = 0.46, k2EFwd = 0.76, k2ERight = -fDir * 0.46;
    // Keyframe 3 (p=0.84): Explosive true cleave finish (vertical smash / diagonal cleave / horizontal zwerch sweep)
    const k3GUp = isAlber ? 0.04 : (isZwerch ? 0.30 : 0.16);
    const k3GFwd = isAlber ? 0.50 : (isZwerch ? 0.50 : 0.46);
    const k3GRight = B.guard[2];
    const k3BUp = isAlber ? -0.58 : (isZwerch ? 0.06 : 0.20);
    const k3BFwd = isAlber ? 0.81 : (isZwerch ? 0.94 : 0.97);
    const k3BRight = B.blade[2];

    if (p < 0.18) {
      // Phase 1 (0.00..0.18): Bowstring binding compression (deep rear-weighted spring keeping bimanual pommel grip exact!)
      const u = smooth(p / 0.18);
      out.gUp = lerp(aGUp, k0GUp - 0.02, u);
      out.gFwd = lerp(aGFwd, k0GFwd + 0.02, u);
      out.gRight = lerp(aGRight, k0GRight, u);
      out.bUp = lerp(aBUp, k0BUp, u);
      out.bFwd = lerp(aBFwd, k0BFwd, u);
      out.bRight = lerp(aBRight, k0BRight, u);
      out.eUp = A.edge[0]; out.eFwd = A.edge[1]; out.eRight = A.edge[2];
      out.pRUp = A.poleR[0]; out.pRFwd = A.poleR[1]; out.pRRight = A.poleR[2];
      out.pLUp = A.poleL[0]; out.pLFwd = A.poleL[1]; out.pLRight = A.poleL[2];
      out.hipsDrop = lerp(A.hips.drop, 0.135, u);
      out.hipsFwd = lerp(A.hips.fwd, -0.08, u);
      out.hipsRight = lerp(A.hips.right, 0.02, u);
      out.hipsYaw = lerp(A.hips.yaw, A.hips.yaw - 0.06, u);
      out.hipsPitch = lerp(A.hips.pitch, -0.02, u);
      out.hipsRoll = lerp(A.hips.roll, -0.05, u);
      out.spineYaw = lerp(A.spine.yaw, A.spine.yaw - 0.05, u);
      out.spinePitch = lerp(A.spine.pitch, -0.04, u);
      out.spineRoll = lerp(A.spine.roll, -0.04, u);
    } else if (p < 0.36) {
      // Phase 2A (0.18..0.36): Explosive dash eruption + crown unwind into forward feint!
      const u = smooth((p - 0.18) / 0.18);
      const crown = Math.sin(u * Math.PI);
      out.gUp = lerp(k0GUp - 0.02, k1GUp, u) + 0.08 * crown;
      out.gFwd = lerp(k0GFwd + 0.02, k1GFwd, u) + 0.08 * crown;
      out.gRight = lerp(k0GRight, k1GRight, u) + 0.04 * crown;
      out.bUp = lerp(k0BUp, k1BUp, u) + 1.05 * crown;
      out.bFwd = lerp(k0BFwd, k1BFwd, u);
      out.bRight = lerp(k0BRight, k1BRight, u) + fDir * 0.24 * crown;
      out.eUp = lerp(A.edge[0], k1EUp, u);
      out.eFwd = lerp(A.edge[1], k1EFwd, u) + 0.30 * crown;
      out.eRight = lerp(A.edge[2], k1ERight, u);
      out.pRUp = lerp(A.poleR[0], -0.22, u); out.pRFwd = lerp(A.poleR[1], 0.48, u); out.pRRight = lerp(A.poleR[2], 0.85, u);
      out.pLUp = lerp(A.poleL[0], -0.24, u); out.pLFwd = lerp(A.poleL[1], 0.48, u); out.pLRight = lerp(A.poleL[2], -0.84, u);
      out.hipsDrop = lerp(0.135, 0.105, u);
      out.hipsFwd = lerp(-0.08, 0.09, u);
      out.hipsRight = lerp(0.02, fDir * 0.04, u);
      out.hipsYaw = lerp(A.hips.yaw - 0.06, -fDir * 0.26, u);
      out.hipsPitch = lerp(-0.02, 0.10, u);
      out.hipsRoll = lerp(-0.05, -fDir * 0.05, u);
      out.spineYaw = lerp(A.spine.yaw - 0.05, -fDir * 0.18, u);
      out.spinePitch = lerp(-0.04, 0.12, u);
      out.spineRoll = lerp(-0.04, -fDir * 0.04, u);
    } else if (p < 0.56) {
      // Phase 2B (0.36..0.56): Wide visible mid-dash circular binding loop!
      const u = smooth((p - 0.36) / 0.20);
      const loopSin = Math.sin(u * Math.PI);
      out.gUp = lerp(k1GUp, k2GUp, u) - 0.16 * loopSin;
      out.gFwd = lerp(k1GFwd, k2GFwd, u) + 0.08 * loopSin;
      out.gRight = lerp(k1GRight, k2GRight, u) - fDir * 0.11 * loopSin;
      out.bUp = lerp(k1BUp, k2BUp, u) - 0.88 * loopSin;
      out.bFwd = lerp(k1BFwd, k2BFwd, u) + 0.30 * loopSin;
      out.bRight = lerp(k1BRight, k2BRight, u) - fDir * 0.70 * loopSin;
      out.eUp = lerp(k1EUp, k2EUp, u);
      out.eFwd = lerp(k1EFwd, k2EFwd, u) + 0.20 * loopSin;
      out.eRight = lerp(k1ERight, k2ERight, u) - fDir * 0.32 * loopSin;
      out.pRUp = lerp(-0.22, -0.04, u); out.pRFwd = lerp(0.48, 0.62, u); out.pRRight = lerp(0.85, 0.78, u);
      out.pLUp = lerp(-0.24, -0.06, u); out.pLFwd = lerp(0.48, 0.62, u); out.pLRight = lerp(-0.84, -0.78, u);
      out.hipsDrop = lerp(0.105, 0.095, u) + 0.025 * loopSin;
      out.hipsFwd = lerp(0.09, 0.11, u);
      out.hipsRight = lerp(fDir * 0.04, -fDir * 0.05, u);
      out.hipsYaw = lerp(-fDir * 0.26, fDir * 0.34, u);
      out.hipsPitch = lerp(0.10, 0.02, u);
      out.hipsRoll = lerp(-fDir * 0.05, fDir * 0.06, u);
      out.spineYaw = lerp(-fDir * 0.18, fDir * 0.24, u);
      out.spinePitch = lerp(0.12, -0.02, u);
      out.spineRoll = lerp(-fDir * 0.04, fDir * 0.05, u);
    } else if (p < 0.84) {
      // Phase 3 (0.56..0.84): Brake & drive full dash-circle momentum into explosive true cleave!
      const u = strikeEase((p - 0.56) / 0.28);
      const bell = Math.sin(u * Math.PI);
      out.gUp = lerp(k2GUp, k3GUp, u) + (isZwerch ? 0.04 : 0.06) * bell;
      out.gFwd = lerp(k2GFwd, k3GFwd, u) + 0.18 * bell;
      out.gRight = lerp(k2GRight, k3GRight, u);
      out.bUp = lerp(k2BUp, k3BUp, u) + (isZwerch ? 0.06 : 0.12) * bell;
      out.bFwd = lerp(k2BFwd, k3BFwd, u) + 0.68 * bell;
      out.bRight = lerp(k2BRight, k3BRight, u) + (isZwerch ? -fDir * 0.18 * bell : 0);
      out.eUp = lerp(k2EUp, B.edge[0], u);
      out.eFwd = lerp(k2EFwd, B.edge[1], u) + 0.18 * bell;
      out.eRight = lerp(k2ERight, B.edge[2], u);
      out.pRUp = lerp(-0.04, B.poleR[0], u); out.pRFwd = lerp(0.62, B.poleR[1] + 0.10 * bell, u); out.pRRight = lerp(0.78, B.poleR[2], u);
      out.pLUp = lerp(-0.06, B.poleL[0], u); out.pLFwd = lerp(0.62, B.poleL[1] + 0.10 * bell, u); out.pLRight = lerp(-0.78, B.poleL[2], u);
      out.hipsDrop = lerp(0.095, 0.122, u);
      out.hipsFwd = lerp(0.11, 0.145, u);
      out.hipsRight = lerp(-fDir * 0.05, B.hips.right, u);
      out.hipsYaw = lerp(fDir * 0.34, B.hips.yaw, u);
      out.hipsPitch = lerp(0.02, B.hips.pitch + 0.14, u);
      out.hipsRoll = lerp(fDir * 0.06, B.hips.roll, u);
      out.spineYaw = lerp(fDir * 0.24, B.spine.yaw, u);
      out.spinePitch = lerp(-0.02, B.spine.pitch + 0.18, u);
      out.spineRoll = lerp(fDir * 0.05, B.spine.roll, u);
    } else {
      const u = smooth((p - 0.84) / 0.16);
      out.gUp = lerp(k3GUp, B.guard[0], u);
      out.gFwd = lerp(k3GFwd, B.guard[1], u);
      out.gRight = lerp(k3GRight, B.guard[2], u);
      out.bUp = lerp(k3BUp, B.blade[0], u);
      out.bFwd = lerp(k3BFwd, B.blade[1], u);
      out.bRight = lerp(k3BRight, B.blade[2], u);
      out.eUp = B.edge[0]; out.eFwd = B.edge[1]; out.eRight = B.edge[2];
      out.pRUp = B.poleR[0]; out.pRFwd = B.poleR[1]; out.pRRight = B.poleR[2];
      out.pLUp = B.poleL[0]; out.pLFwd = B.poleL[1]; out.pLRight = B.poleL[2];
      out.hipsDrop = lerp(0.122, B.hips.drop, u);
      out.hipsFwd = lerp(0.145, B.hips.fwd, u);
      out.hipsRight = B.hips.right;
      out.hipsYaw = B.hips.yaw;
      out.hipsPitch = lerp(B.hips.pitch + 0.14, B.hips.pitch, u);
      out.hipsRoll = B.hips.roll;
      out.spineYaw = B.spine.yaw;
      out.spinePitch = lerp(B.spine.pitch + 0.18, B.spine.pitch, u);
      out.spineRoll = B.spine.roll;
    }
  } else if (tr.arcStyle === 'krumphau') {
    // AUTHENTIC KRUMPHAU (Crooked Offline Cut with Crossed Forearms/Wrists + Distance-Scaled Power Lunge!):
    // Steps strongly OFFLINE while driving the hilt across the flank and angling the blade crookedly
    // inward-downward across the opponent's sword/hands to break high guards from the side!
    const dir = tr.whipDir ?? (B.x >= A.x ? 1 : -1); // +1 = step right & crooked cut inward-left, -1 = step left & cut inward-right
    const crook = Math.sin(s * Math.PI);
    const kBoost = 1 + (arcScale - 1) * 0.45;
    out.gUp = lerp(aGUp, B.guard[0], s) + 0.15 * kBoost * crook;
    out.gFwd = clamp(lerp(aGFwd, B.guard[1], s) + (0.34 + 0.14 * lungeScale) * crook, 0.14, 0.65);
    out.gRight = clamp(lerp(aGRight, B.guard[2], s) + dir * (0.18 + 0.06 * lungeScale) * crook, -0.38, 0.38);

    // Blade angles crookedly across centerline toward opponent's blade/hands (distinct from straight Langort!)
    out.bUp = lerp(aBUp, B.blade[0], sBlade) - 0.32 * kBoost * bladeArc;
    out.bFwd = lerp(aBFwd, B.blade[1], sBlade) + (1.20 + 0.32 * lungeScale) * bladeArc;
    out.bRight = lerp(aBRight, B.blade[2], sBlade) - dir * 0.78 * kBoost * bladeArc;

    out.eUp = lerp(A.edge[0], B.edge[0], s) - 0.35 * crook;
    out.eFwd = lerp(A.edge[1], B.edge[1], s) + 0.45 * crook;
    out.eRight = lerp(A.edge[2], B.edge[2], s) - dir * 0.65 * crook;

    // Crossed-arm elbow poles: lead elbow high-forward, off-elbow tucked under for authentic Krumphau wrap!
    out.pRUp = lerp(A.poleR[0], B.poleR[0], s) + (dir > 0 ? 0.26 : -0.18) * crook;
    out.pRFwd = lerp(A.poleR[1], B.poleR[1], s) + 0.24 * crook;
    out.pRRight = lerp(A.poleR[2], B.poleR[2], s);
    out.pLUp = lerp(A.poleL[0], B.poleL[0], s) + (dir < 0 ? 0.26 : -0.18) * crook;
    out.pLFwd = lerp(A.poleL[1], B.poleL[1], s) + 0.24 * crook;
    out.pLRight = lerp(A.poleL[2], B.poleL[2], s);

    out.hipsDrop = lerp(A.hips.drop, B.hips.drop, sHips) + (0.05 + 0.07 * lungeScale) * cutLungeEnv;
    out.hipsFwd = lerp(A.hips.fwd, B.hips.fwd, sHips) + (0.09 + 0.10 * lungeScale) * cutLungeEnv;
    out.hipsRight = lerp(A.hips.right, B.hips.right, sHips) + dir * (0.14 + 0.05 * lungeScale) * crook;
    out.hipsYaw = lerp(A.hips.yaw, B.hips.yaw, sHips) + dir * 0.14 * lungeScale * coilEnv - dir * (0.22 + 0.06 * lungeScale) * crook;
    out.hipsPitch = lerp(A.hips.pitch, B.hips.pitch, sHips) + (0.08 + 0.08 * lungeScale) * cutLungeEnv;
    out.hipsRoll = lerp(A.hips.roll, B.hips.roll, sHips) - dir * (0.09 + 0.05 * lungeScale) * crook;
    out.spineYaw = lerp(A.spine.yaw, B.spine.yaw, sSpine) + dir * 0.12 * lungeScale * coilEnv - dir * (0.18 + 0.06 * lungeScale) * crook;
    out.spinePitch = lerp(A.spine.pitch, B.spine.pitch, sSpine) + (0.09 + 0.11 * lungeScale) * cutLungeEnv;
    out.spineRoll = lerp(A.spine.roll, B.spine.roll, sSpine) - dir * (0.08 + 0.05 * lungeScale) * crook;
  } else {
    // Standard Direct Guard Shift OR Distance-Scaled Explosive Langort Meisterhau Power Lunge Cut!
    const fwdBoost = tr.arcBoostFwd ?? (tr.isStrike ? 0.28 : 0.05);
    const upBoost = tr.arcBoostUp ?? 0;
    const dxCut = (B.x ?? 0) - (A.x ?? 0);
    const dyCut = (B.y ?? 0) - (A.y ?? 0);
    const cutMag = Math.hypot(dxCut, dyCut);
    const uxCut = cutMag > 0.25 ? dxCut / cutMag : 0;
    const uyCut = cutMag > 0.25 ? dyCut / cutMag : 0;
    const isDescCut = tr.isStrike && uyCut < -0.45;
    const isRiseCut = tr.isStrike && uyCut > 0.45;

    // Dramatic anticipation backswing/crouch -> full-arm Langort extension -> wide sweeping follow-through!
    const handCoilUp = isDescCut ? (0.08 * lungeScale * coilEnv) : (isRiseCut ? (-0.06 * lungeScale * coilEnv) : 0);
    const handFollowUp = isDescCut ? (-0.05 * lungeScale * followEnv) : (isRiseCut ? (0.07 * lungeScale * followEnv) : 0);
    const handBowRight = tr.isStrike
      ? (-uxCut * 0.05 * lungeScale * coilEnv + uxCut * 0.05 * lungeScale * followEnv)
      : 0;
    out.gUp = lerp(aGUp, B.guard[0], s) + upBoost * arc + handCoilUp + handFollowUp;
    out.gFwd = clamp(
      lerp(aGFwd, B.guard[1], s) + fwdBoost * arc - (tr.isStrike ? 0.04 * lungeScale * coilEnv : 0),
      0.14,
      0.62
    );
    out.gRight = clamp(lerp(aGRight, B.guard[2], s) + handBowRight, -0.34, 0.34);

    const bladeFwdBoost = tr.isStrike ? (1.38 + 0.30 * arcScale) : 0.26;
    // Authentic HEMA monotonic-active cleaving blade sweep scaled dramatically by clock distance (`arcScale`):
    //   - Before activeWindow (0..aw0): chamber tip boldly back toward departure quadrant (+1)
    //   - Across ENTIRE activeWindow (aw0..aw1): whip tip MONOTONICALLY (+1 -> -1) along TRUE cutting vector!
    //     (Velocity NEVER reverses during activeCut -> zero mid-cut edge flip & clean wrist ROM!)
    //   - After activeWindow (aw1..1): recover crisply (-1 -> 0) into destination guard B!
    let cleaveUp = 0, cleaveRight = 0;
    if (tr.isStrike && cutMag > 0.25) {
      const aw0 = Math.max(0.14, tr.activeWindow?.[0] ?? 0.22);
      const aw1 = Math.min(0.86, tr.activeWindow?.[1] ?? 0.74);
      let coil = 0;
      if (p < aw0) {
        coil = Math.sin((p / aw0) * Math.PI * 0.5);
      } else if (p <= aw1) {
        const uCut = strikeEase((p - aw0) / Math.max(0.1, aw1 - aw0));
        coil = Math.cos(uCut * Math.PI); // Strictly decreasing +1 -> -1 across entire activeWindow!
      } else {
        coil = -Math.cos(((p - aw1) / Math.max(0.1, 1 - aw1)) * Math.PI * 0.5);
      }
      const amp = Math.min(0.76, cutMag * (0.28 + 0.09 * arcScale));
      cleaveRight = -uxCut * amp * coil;
      cleaveUp = -uyCut * amp * coil;
    }
    out.bUp = lerp(aBUp, B.blade[0], sBlade) + (tr.isStrike ? (0.08 + 0.06 * lungeScale) * bladeArc : 0) + cleaveUp;
    out.bFwd = lerp(aBFwd, B.blade[1], sBlade) + bladeFwdBoost * bladeArc;
    out.bRight = lerp(aBRight, B.blade[2], sBlade) + cleaveRight;

    // Singularity-free parallel-transport edge interpolation along the curved blade trajectory!
    transportEdgeLerp(A.blade, A.edge, B.blade, B.edge, out.bUp, out.bFwd, out.bRight, s, out);

    out.pRUp = lerp(A.poleR[0], B.poleR[0], s);
    out.pRFwd = lerp(A.poleR[1], B.poleR[1], s) + (tr.isStrike ? (0.15 + 0.10 * lungeScale) * arc : 0);
    out.pRRight = lerp(A.poleR[2], B.poleR[2], s);
    out.pLUp = lerp(A.poleL[0], B.poleL[0], s);
    out.pLFwd = lerp(A.poleL[1], B.poleL[1], s) + (tr.isStrike ? (0.15 + 0.10 * lungeScale) * arc : 0);
    out.pLRight = lerp(A.poleL[2], B.poleL[2], s);

    // Whole-body kinetic lunge + counter-coil & explosive whip torque (scales seamlessly from Tier 1 -> Tier 3!)
    // RHS yaw convention: Left = +yaw, Right = -yaw -> sweeping left-to-right (uxCut > 0) counter-coils +yaw then whips -yaw!
    const yawAxis = Math.abs(uxCut) > 0.22 ? uxCut : (isDescCut ? -0.65 : (isRiseCut ? 0.55 : 0));
    const yawCoil = tr.isStrike ? (yawAxis * 0.22 * lungeScale * coilEnv) : 0;
    const yawWhip = tr.isStrike ? (-yawAxis * 0.26 * lungeScale * followEnv) : 0;
    const pitchCoil = isDescCut ? (-0.09 * lungeScale * coilEnv) : (isRiseCut ? (0.08 * lungeScale * coilEnv) : 0);
    const pitchDrive = isRiseCut
      ? (0.07 + 0.05 * lungeScale) * cutLungeEnv - 0.10 * lungeScale * followEnv
      : (0.08 + 0.10 * lungeScale) * cutLungeEnv;
    const spineDrive = isRiseCut
      ? (0.09 + 0.05 * lungeScale) * cutLungeEnv - 0.14 * lungeScale * followEnv
      : (0.12 + 0.13 * lungeScale) * cutLungeEnv;

    const baseDrop = lerp(A.hips.drop, B.hips.drop, sHips);
    out.hipsDrop = baseDrop +
      (tr.isStrike ? (0.025 + 0.040 * lungeScale) * cutLungeEnv + (isRiseCut ? 0.02 * lungeScale * coilEnv : 0) : 0);
    out.hipsFwd = lerp(A.hips.fwd, B.hips.fwd, sHips) + (tr.isStrike ? (0.09 + 0.09 * lungeScale) * cutLungeEnv : 0);
    out.hipsRight = lerp(A.hips.right, B.hips.right, sHips) + wShift;
    out.hipsYaw = lerp(A.hips.yaw, B.hips.yaw, sHips) + yawCoil + yawWhip;
    out.hipsPitch = lerp(A.hips.pitch, B.hips.pitch, sHips) + pitchCoil + (tr.isStrike ? pitchDrive : 0);
    out.hipsRoll = lerp(A.hips.roll, B.hips.roll, sHips) - wShift * 1.15 - (tr.isStrike ? uxCut * 0.09 * lungeScale * arc : 0);

    out.spineYaw = lerp(A.spine.yaw, B.spine.yaw, sSpine) + yawCoil * 0.85 + yawWhip * 1.05;
    out.spinePitch = lerp(A.spine.pitch, B.spine.pitch, sSpine) + pitchCoil * 1.35 + (tr.isStrike ? spineDrive : 0);
    out.spineRoll = lerp(A.spine.roll, B.spine.roll, sSpine) - wShift * 1.05 - (tr.isStrike ? uxCut * 0.08 * lungeScale * arc : 0);
  }

  const sp = smooth(clamp01(stepProgress));
  if (tr.arcStyle === 'thrust') {
    // Explosive fencing lunge: front foot plants flat ahead (+0.40m), rear leg STRAIGHTENED fully back (-0.31m on toe)!
    const lungeArc = p < 0.44 ? Math.sin((p / 0.44) * Math.PI) : 0;
    const lungeLift = 0.15 * lungeArc;
    const leadFwd = 0.40, trailFwd = -0.30;
    if (isRightLead) {
      out.rFwd = lerp(stA.rFwd, leadFwd, thrustExt);
      out.rRight = lerp(stA.rRight, 0.16, thrustExt);
      out.lFwd = lerp(stA.lFwd, trailFwd, thrustExt);
      out.lRight = lerp(stA.lRight, -0.18, thrustExt);
      out.rLift = lungeLift;
      out.lLift = 0;
      out.rPitch = -0.18 * lungeArc;
      out.lPitch = 0;
    } else {
      out.lFwd = lerp(stA.lFwd, leadFwd, thrustExt);
      out.lRight = lerp(stA.lRight, -0.16, thrustExt);
      out.rFwd = lerp(stA.rFwd, trailFwd, thrustExt);
      out.rRight = lerp(stA.rRight, 0.18, thrustExt);
      out.lLift = lungeLift;
      out.rLift = 0;
      out.lPitch = -0.18 * lungeArc;
      out.rPitch = 0;
    }
    return out;
  }

  // Dedicated 45-deg offline flank-front (측·정면) footwork for behind-head beheading cleave (straight rear leg!)
  if (tr.arcStyle === 'behind_head_behead') {
    const dir = tr.whipDir ?? 1; // +1 = step right-front with right lead, -1 = step left-front with left lead
    const env = p < 0.22
      ? 0
      : (p < 0.56 ? smooth((p - 0.22) / 0.34) : (p < 0.76 ? 1.0 : 1 - smooth((p - 0.76) / 0.24)));
    const liftArc = (p >= 0.16 && p <= 0.52) ? Math.sin(((p - 0.16) / 0.36) * Math.PI) : 0;
    const baseLF = lerp(stA.lFwd, stB.lFwd, sp);
    const baseLR = lerp(stA.lRight, stB.lRight, sp);
    const baseRF = lerp(stA.rFwd, stB.rFwd, sp);
    const baseRR = lerp(stA.rRight, stB.rRight, sp);
    if (dir > 0) {
      // Right lead steps wide to flank-front (+0.40, +0.29); left rear leg extends STRAIGHT back (-0.27, -0.11)
      out.rFwd = lerp(baseRF, 0.40, env);
      out.rRight = lerp(baseRR, 0.29, env);
      out.lFwd = lerp(baseLF, -0.27, env);
      out.lRight = lerp(baseLR, -0.11, env);
      out.rLift = 0.14 * liftArc;
      out.lLift = 0;
      out.rPitch = -0.16 * liftArc;
      out.lPitch = 0;
    } else {
      out.lFwd = lerp(baseLF, 0.40, env);
      out.lRight = lerp(baseLR, -0.29, env);
      out.rFwd = lerp(baseRF, -0.27, env);
      out.rRight = lerp(baseRR, 0.11, env);
      out.lLift = 0.14 * liftArc;
      out.rLift = 0;
      out.lPitch = -0.16 * liftArc;
      out.rPitch = 0;
    }
    return out;
  }

  // Dedicated 360-degree whirlwind pivot footwork (`spin_cleave`):
  // Pivot foot anchors the spin while the sweeping foot lifts cleanly in a wide dynamic arc and plants on landing!
  if (tr.arcStyle === 'spin_cleave') {
    const dir = tr.spinDir ?? 1;
    const spinU = smooth(clamp01((p - 0.10) / 0.72));
    const liftArc = (p >= 0.14 && p <= 0.78) ? Math.sin(((p - 0.14) / 0.64) * Math.PI) : 0;
    const baseLF = lerp(stA.lFwd, stB.lFwd, spinU);
    const baseLR = lerp(stA.lRight, stB.lRight, spinU);
    const baseRF = lerp(stA.rFwd, stB.rFwd, spinU);
    const baseRR = lerp(stA.rRight, stB.rRight, spinU);
    if (dir > 0) {
      out.rFwd = lerp(baseRF, 0.34, liftArc);
      out.rRight = lerp(baseRR, 0.20, liftArc);
      out.lFwd = lerp(baseLF, -0.26, liftArc);
      out.lRight = lerp(baseLR, -0.22, liftArc);
      out.lLift = 0.16 * liftArc;
      out.rLift = 0;
      out.lPitch = -0.18 * liftArc;
      out.rPitch = 0;
    } else {
      out.lFwd = lerp(baseLF, 0.34, liftArc);
      out.lRight = lerp(baseLR, -0.20, liftArc);
      out.rFwd = lerp(baseRF, -0.26, liftArc);
      out.rRight = lerp(baseRR, 0.22, liftArc);
      out.rLift = 0.16 * liftArc;
      out.lLift = 0;
      out.rPitch = -0.18 * liftArc;
      out.lPitch = 0;
    }
    return out;
  }

  // Dedicated BOWSTRING-COIL -> 4x DASH PASSING STEP footwork for Vom Tag 5-way Circle Feint:
  //   0.00..0.18: compressed rear-loaded coil (front foot planted straight, rear knee bent)
  //   0.18..0.64: explosive passing stride during the 4x dash (`lift: 0.20`)
  //   0.64..0.84: planted brake lunge (front foot 100% flat on ground, rear leg STRAIGHTENED back on toe!)
  if (tr.arcStyle === 'circle_feint') {
    const passRight = toLeadSide === 'right';
    const passU = smooth(clamp01((p - 0.18) / 0.44));
    const lungeHold = p < 0.74 ? smooth(clamp01((p - 0.42) / 0.24)) : 1 - smooth((p - 0.74) / 0.26);
    const liftArc = (p >= 0.18 && p <= 0.62) ? Math.sin(((p - 0.18) / 0.44) * Math.PI) : 0;
    const baseLF = lerp(stA.lFwd, stB.lFwd, passU);
    const baseLR = lerp(stA.lRight, stB.lRight, passU);
    const baseRF = lerp(stA.rFwd, stB.rFwd, passU);
    const baseRR = lerp(stA.rRight, stB.rRight, passU);
    if (passRight) {
      out.rFwd = lerp(baseRF, 0.42, lungeHold);
      out.rRight = lerp(baseRR, 0.16, lungeHold);
      out.lFwd = lerp(baseLF, -0.31, lungeHold);
      out.lRight = lerp(baseLR, -0.15, lungeHold);
      out.rLift = 0.20 * liftArc;
      out.lLift = 0;
      out.rPitch = -0.18 * liftArc;
      out.lPitch = 0;
    } else {
      out.lFwd = lerp(baseLF, 0.42, lungeHold);
      out.lRight = lerp(baseLR, -0.16, lungeHold);
      out.rFwd = lerp(baseRF, -0.31, lungeHold);
      out.rRight = lerp(baseRR, 0.15, lungeHold);
      out.lLift = 0.20 * liftArc;
      out.rLift = 0;
      out.lPitch = -0.18 * liftArc;
      out.rPitch = 0;
    }
    return out;
  }

  const stepArc = Math.sin(clamp01((p - 0.04) / 0.56) * Math.PI);
  const baseLFwd = lerp(stA.lFwd, stB.lFwd, sp);
  const baseLRight = lerp(stA.lRight, stB.lRight, sp);
  const baseRFwd = lerp(stA.rFwd, stB.rFwd, sp);
  const baseRRight = lerp(stA.rRight, stB.rRight, sp);

  if (tr.isStrike && lungeScale >= 0.40) {
    // Distance-scaled advancing strike lunge: front foot planted flat ahead, rear knee STRAIGHTENED back on toe!
    const targetLeadFwd = lerp(0.38, 0.42, clamp01(lungeScale));
    const targetTrailFwd = lerp(-0.30, -0.32, clamp01(lungeScale));
    const targetLeadLat = lerp(0.14, 0.17, clamp01(lungeScale));
    const targetTrailLat = lerp(0.15, 0.17, clamp01(lungeScale));
    const lungeLift = (tr.step?.lift ?? 0.12) * (p < 0.44 ? Math.sin((p / 0.44) * Math.PI) : 0);
    if (isRightLead) {
      out.rFwd = lerp(baseRFwd, targetLeadFwd, cutLungeEnv);
      out.rRight = lerp(baseRRight, targetLeadLat, cutLungeEnv);
      out.lFwd = lerp(baseLFwd, targetTrailFwd, cutLungeEnv);
      out.lRight = lerp(baseLRight, -targetTrailLat, cutLungeEnv);
      out.rLift = lungeLift;
      out.lLift = 0;
      out.rPitch = -0.18 * (p < 0.44 ? Math.sin((p / 0.44) * Math.PI) : 0);
      out.lPitch = 0;
    } else {
      out.lFwd = lerp(baseLFwd, targetLeadFwd, cutLungeEnv);
      out.lRight = lerp(baseLRight, -targetLeadLat, cutLungeEnv);
      out.rFwd = lerp(baseRFwd, targetTrailFwd, cutLungeEnv);
      out.rRight = lerp(baseRRight, targetTrailLat, cutLungeEnv);
      out.lLift = lungeLift;
      out.rLift = 0;
      out.lPitch = -0.18 * (p < 0.44 ? Math.sin((p / 0.44) * Math.PI) : 0);
      out.rPitch = 0;
    }
    return out;
  }

  const liftAmt = (tr.step?.lift ?? 0.08) * (tr.isStrike && p >= 0.06 && p <= 0.68 ? stepArc : 0);
  out.lFwd = baseLFwd;
  out.lRight = baseLRight;
  out.rFwd = baseRFwd;
  out.rRight = baseRRight;

  out.rLift = isRightLead ? liftAmt : 0;
  out.lLift = isRightLead ? 0 : liftAmt;
  out.rPitch = isRightLead ? -0.22 * stepArc : 0.12 * sp;
  out.lPitch = isRightLead ? 0.12 * sp : -0.22 * stepArc;
  if (!tr.isStrike) {
    out.lLift = 0; out.rLift = 0; out.lPitch = 0; out.rPitch = 0;
  }
  return out;
}

export function createLongswordBiomechanics({
  scene, actor, nodes = null, sword = null, shield = null,
  swordHomeOverride = null, manageShield = true, applyInitialScale = true, freshOnce = FRESH_ONCE,
  arms = HUMAN_ARMS ? 'human' : 'old', bones = null, fists = true,
} = {}) {
  const list = nodes ?? actor?.getDescendants?.(false) ?? [];
  const hips = findNode(list, 'mixamorig:Hips');
  const spine = findNode(list, 'mixamorig:Spine');
  const spine1 = findNode(list, 'mixamorig:Spine1');
  const spine2 = findNode(list, 'mixamorig:Spine2');
  const neck = findNode(list, 'mixamorig:Neck');
  const head = findNode(list, 'mixamorig:Head');
  const lUpLeg = findNode(list, 'mixamorig:LeftUpLeg');
  const lLeg = findNode(list, 'mixamorig:LeftLeg');
  const lFoot = findNode(list, 'mixamorig:LeftFoot');
  const lToe = findNode(list, 'mixamorig:LeftToeBase');
  const rUpLeg = findNode(list, 'mixamorig:RightUpLeg');
  const rLeg = findNode(list, 'mixamorig:RightLeg');
  const rFoot = findNode(list, 'mixamorig:RightFoot');
  const rToe = findNode(list, 'mixamorig:RightToeBase');
  const rShoulder = findNode(list, 'mixamorig:RightShoulder');
  const rArm = findNode(list, 'mixamorig:RightArm');
  const rFore = findNode(list, 'mixamorig:RightForeArm');
  const rHand = findNode(list, 'mixamorig:RightHand');
  const rMid1 = findNode(list, 'mixamorig:RightHandMiddle1');
  const lShoulder = findNode(list, 'mixamorig:LeftShoulder');
  const lArm = findNode(list, 'mixamorig:LeftArm');
  const lFore = findNode(list, 'mixamorig:LeftForeArm');
  const lHand = findNode(list, 'mixamorig:LeftHand');
  const lMid1 = findNode(list, 'mixamorig:LeftHandMiddle1');

  const swordNode = sword ?? findNode(list, 'Golden_Oathblade');
  const shieldNode = shield ?? findNode(list, 'Bunnyguard_Shield');
  const shieldParts = list.filter(n => n && n !== shieldNode && !n.isDisposed?.() && /^Shield_/.test(n.name ?? ''));

  const rightArmChain = { clavicle: rShoulder, upper: rArm, lower: rFore, hand: rHand };
  const leftArmChain = { clavicle: lShoulder, upper: lArm, lower: lFore, hand: lHand };
  const leftLegChain = { upper: lUpLeg, lower: lLeg, foot: lFoot, toe: lToe };
  const rightLegChain = { upper: rUpLeg, lower: rLeg, foot: rFoot, toe: rToe };
  const clearance = createBodyClearance({ hips, spine2, neck, head, lUpLeg, lLeg, rUpLeg, rLeg });

  const touchedBones = [
    hips, spine, spine1, spine2, neck, head,
    lUpLeg, lLeg, lFoot, rUpLeg, rLeg, rFoot,
    rShoulder, rArm, rFore, rHand,
    lShoulder, lArm, lFore, lHand, lToe, rToe,
  ].filter(Boolean);
  const savedQuats = touchedBones.map(() => new Quaternion());
  const savedHipsPos = new Vector3();

  // The joints a solve reads (pose-matrices.js): brought up to date once, then built again only below a joint that turned.
  const jointLine = createJointLine(hips, [...touchedBones, lToe, rToe, lMid1, rMid1]);
  let walkUp = true;
  function freshen() {
    if (!freshOnce || !jointLine.whole) return;
    jointLine.freshen(); jointLine.branch(swordNode);
    walkUp = false; keepWalking(false);
  }

  const leftPalmInHandLocal = new Vector3(0.016, 0.062, 0.004);
  if (lMid1) {
    leftPalmInHandLocal.set(
      (lMid1.position?.x ?? 0) + 0.016,
      lMid1.position?.y ?? 0.063,
      lMid1.position?.z ?? 0.005
    );
  }

  const swordHome = swordHomeOverride ? {
    parent: swordHomeOverride.parent,
    pos: swordHomeOverride.pos.clone(),
    rot: swordHomeOverride.rot.clone(),
    scale: swordHomeOverride.scale.clone(),
  } : (swordNode ? {
    parent: swordNode.parent,
    pos: swordNode.position.clone(),
    rot: swordNode.rotationQuaternion
      ? swordNode.rotationQuaternion.clone()
      : Quaternion.FromEulerAngles(swordNode.rotation.x, swordNode.rotation.y, swordNode.rotation.z),
    scale: swordNode.scaling.clone(),
  } : null);

  const shieldHome = shieldNode ? {
    parent: shieldNode.parent,
    pos: shieldNode.position.clone(),
    rot: shieldNode.rotationQuaternion
      ? shieldNode.rotationQuaternion.clone()
      : Quaternion.FromEulerAngles(shieldNode.rotation.x, shieldNode.rotation.y, shieldNode.rotation.z),
    scale: shieldNode.scaling.clone(),
  } : null;

  const backShieldSocket = spine2 && scene ? new TransformNode('ls-back-shield-socket', scene) : null;
  if (backShieldSocket) {
    backShieldSocket.parent = spine2;
    backShieldSocket.position.set(DEFAULT_BACK_SHIELD_CONFIG.posX, DEFAULT_BACK_SHIELD_CONFIG.posY, DEFAULT_BACK_SHIELD_CONFIG.posZ);
    backShieldSocket.rotationQuaternion = Quaternion.RotationYawPitchRoll(
      DEFAULT_BACK_SHIELD_CONFIG.rotY, DEFAULT_BACK_SHIELD_CONFIG.rotX, DEFAULT_BACK_SHIELD_CONFIG.rotZ
    );
  }
  const forearmShieldSocket = lFore && scene ? new TransformNode('ls-forearm-shield-socket', scene) : null;
  if (forearmShieldSocket) {
    forearmShieldSocket.parent = lFore;
    forearmShieldSocket.position.set(-0.045, 0.085, 0.012);
    forearmShieldSocket.rotationQuaternion = Quaternion.RotationYawPitchRoll(-Math.PI * 0.5, 0.08, 0.0);
  }

  let shieldMode = 'none';
  let swordScaleMul = 1.15;
  let lastBodyScale = 1.0;
  let applied = false;
  let hipsMoved = false;
  let swordSpinApplied = false;
  let hasPrevBlade = false;
  let lastPivotSeq = -1;
  let hasLiveSample = false, departs = false, hasShown = false; const vShown = new Vector3();// where the blade's edge looked in the last frame, in her own directions
  // Persistent lead foot ('left' | 'right'): stays PLANTED across adjacent guard shifts (zero awkward in-place foot-swap!),
  // and transitions ONLY on real stepping strikes / thrusts / throws!
  let activeLeadSide = 'left';
  let moveFromLeadSide = 'left';
  let moveToLeadSide = 'left';
  // Per-instance preallocated pose samples so Player & Rival can run simultaneously (0-alloc!)
  const sCur = makeSample();
  const sPrev = makeSample();
  const sDepart = makeSample();

  const pivotInHandLocal = new Vector3();
  function refreshSwordScaleOffsets(writeNodeScale = true) {
    if (!swordNode || !swordHome) return;
    const sx = swordHome.scale.x * swordScaleMul;
    const sy = swordHome.scale.y * swordScaleMul;
    const sz = swordHome.scale.z * swordScaleMul;
    if (writeNodeScale && swordNode.parent === swordHome.parent) {
      swordNode.scaling.set(sx, sy, sz);
      swordNode.markAsDirty();
    }
    vPivotOff.set(0, RIGHT_GRIP_PIVOT_Y * sy, 0);
    vPivotOff.rotateByQuaternionToRef(swordHome.rot, pivotInHandLocal);
    pivotInHandLocal.addInPlace(swordHome.pos);
  }
  refreshSwordScaleOffsets(applyInitialScale);

  function syncSwordInHandSpin(spinRad, tiltRad = 0) {
    if (!swordNode || !swordHome) return;
    if (Math.abs(spinRad) < 1e-4 && Math.abs(tiltRad) < 1e-4) {
      if (swordSpinApplied) {
        swordSpinApplied = false;
        swordNode.position.copyFrom(swordHome.pos);
        ensureQuat(swordNode).copyFrom(swordHome.rot);
        swordNode.markAsDirty();
      }
      return;
    }
    swordSpinApplied = true;
    const sy = swordHome.scale.y * swordScaleMul;
    Quaternion.RotationAxisToRef(UNIT_FWD, tiltRad, qGripTilt);
    Quaternion.RotationAxisToRef(Vector3.UpReadOnly, spinRad, qGripSpin);
    qGripTilt.multiplyToRef(qGripSpin, qGripLocal);
    swordHome.rot.multiplyToRef(qGripLocal, qSwordSpinRot);
    qSwordSpinRot.normalize();
    ensureQuat(swordNode).copyFrom(qSwordSpinRot);
    vPivotOff.set(0, RIGHT_GRIP_PIVOT_Y * sy, 0);
    vPivotOff.rotateByQuaternionToRef(qSwordSpinRot, vPivotSpin);
    pivotInHandLocal.subtractToRef(vPivotSpin, swordNode.position);
    swordNode.markAsDirty();
  }

  function applyShieldMode(stanceActive) {
    if (!manageShield || !shieldNode || !shieldHome) return;
    if (shieldMode === 'none') {
      shieldNode.setEnabled(false);
      for (let i = 0; i < shieldParts.length; i++) shieldParts[i].setEnabled(false);
      return;
    }
    shieldNode.setEnabled(true);
    if (shieldMode === 'back' && stanceActive && backShieldSocket) {
      if (shieldNode.parent !== backShieldSocket) {
        shieldNode.parent = backShieldSocket;
        shieldNode.position.set(0, 0, 0);
        ensureQuat(shieldNode).copyFrom(qId);
        const s = DEFAULT_BACK_SHIELD_CONFIG.scale;
        shieldNode.scaling.set(s, s, s);
      }
      for (let i = 0; i < shieldParts.length; i++) shieldParts[i].setEnabled(false);
    } else if (shieldMode === 'forearm' && stanceActive && forearmShieldSocket) {
      if (shieldNode.parent !== forearmShieldSocket) {
        shieldNode.parent = forearmShieldSocket;
        shieldNode.position.set(0, 0, 0);
        ensureQuat(shieldNode).copyFrom(qId);
        const s = shieldHome.scale.x * 0.88;
        shieldNode.scaling.set(s, s, s);
      }
      for (let i = 0; i < shieldParts.length; i++) shieldParts[i].setEnabled(false);
    } else {
      if (shieldNode.parent !== shieldHome.parent) {
        shieldNode.parent = shieldHome.parent;
        shieldNode.position.copyFrom(shieldHome.pos);
        ensureQuat(shieldNode).copyFrom(shieldHome.rot);
        shieldNode.scaling.copyFrom(shieldHome.scale);
      }
      for (let i = 0; i < shieldParts.length; i++) shieldParts[i].setEnabled(true);
    }
    shieldNode.computeWorldMatrix(true);
  }
  applyShieldMode(false);

  const metrics = {
    active: false,
    rightGripErrMm: 0,
    leftGripErrMm: 0,
    rightWristDeg: 0,
    leftWristDeg: 0,
    edgeAlignDot: 1,
    minBodyClearanceMm: 999,
    leftFootGroundErrMm: 0,
    rightFootGroundErrMm: 0,
    guardWorld: new Vector3(),
    tipWorld: new Vector3(),
    prevGuardWorld: new Vector3(),
    prevTipWorld: new Vector3(),
    bladeEdgeWorld: new Vector3(),
    leftTargetWorld: new Vector3(),
    rightTargetWorld: new Vector3(),
    shieldOnBack: false,
  };

  function restore() {
    if (swordSpinApplied && swordNode && swordHome) {
      swordSpinApplied = false;
      swordNode.position.copyFrom(swordHome.pos);
      ensureQuat(swordNode).copyFrom(swordHome.rot);
      swordNode.markAsDirty();
    }
    if (!applied) return;
    applied = false;
    for (let i = 0; i < touchedBones.length; i++) {
      const b = touchedBones[i];
      if (!b || b.isDisposed?.() || !b.rotationQuaternion) continue;
      b.rotationQuaternion.copyFrom(savedQuats[i]);
      b.markAsDirty();
    }
    if (human) for (let k = 0; k < 2; k++) { const arm = k ? human.right : human.left; if (arm.closed) { arm.closed = false; arm.fist.open(); } }
    if (hipsMoved && hips && !hips.isDisposed?.()) {
      hips.position.copyFrom(savedHipsPos);
      hips.markAsDirty();
    }
    hipsMoved = false;
  }

  function setBodyOffset(out, origin, upC, fwdC, rightC) {
    out.set(
      origin.x + vUp.x * upC + vFront.x * fwdC + vRight.x * rightC,
      origin.y + vUp.y * upC + vFront.y * fwdC + vRight.y * rightC,
      origin.z + vUp.z * upC + vFront.z * fwdC + vRight.z * rightC
    );
    return out;
  }

  function setBodyDir(out, upC, fwdC, rightC) {
    out.set(
      vUp.x * upC + vFront.x * fwdC + vRight.x * rightC,
      vUp.y * upC + vFront.y * fwdC + vRight.y * rightC,
      vUp.z * upC + vFront.z * fwdC + vRight.z * rightC
    );
    if (out.lengthSquared() < 1e-10) out.copyFrom(vFront);
    else out.normalize();
    return out;
  }

  function shiftHipsWorld(upDelta, fwdDelta, rightDelta) {
    if (!hips || !hips.parent) return;
    vHipsDeltaW.set(
      vUp.x * upDelta + vFront.x * fwdDelta + vRight.x * rightDelta,
      vUp.y * upDelta + vFront.y * fwdDelta + vRight.y * rightDelta,
      vUp.z * upDelta + vFront.z * fwdDelta + vRight.z * rightDelta
    );
    hips.parent.computeWorldMatrix(walkUp);
    hips.parent.getWorldMatrix().invertToRef(mParentInv);
    Vector3.TransformNormalToRef(vHipsDeltaW, mParentInv, vHipsDeltaL);
    hips.position.addInPlace(vHipsDeltaL);
    hips.markAsDirty();
    hips.computeWorldMatrix(walkUp);
    hipsMoved = true;
  }

  function applyArmHandWithForearmTwist(foreNode, handNode, wantHandQuat, weight = 1, twistShare = 0.85) {
    if (!foreNode || !handNode || !(weight > 1e-4)) return;
    if (twistShare > 1e-4) {
      foreNode.computeWorldMatrix(walkUp);
      handNode.computeWorldMatrix(walkUp);
      foreNode.absoluteRotationQuaternion.conjugateToRef(qForeParentInv);
      qForeParentInv.multiplyToRef(wantHandQuat, qHandLocalChk);
      qHandLocalChk.normalize();
      qHandTwist.set(0, qHandLocalChk.y, 0, qHandLocalChk.w);
      const tLen = Math.hypot(qHandTwist.y, qHandTwist.w);
      if (tLen > 1e-6) {
        qHandTwist.y /= tLen; qHandTwist.w /= tLen;
        if (qHandTwist.w < 0) { qHandTwist.y = -qHandTwist.y; qHandTwist.w = -qHandTwist.w; }
        const twistAngle = 2 * Math.atan2(qHandTwist.y, qHandTwist.w);
        handNode.getAbsolutePosition().subtractToRef(foreNode.getAbsolutePosition(), vForeDir);
        if (vForeDir.lengthSquared() > 1e-8 && Math.abs(twistAngle) > 1e-4) {
          vForeDir.normalize();
          rotateBoneWorld(foreNode, vForeDir, twistAngle * twistShare * clamp01(weight));
        }
      }
    }
    setNodeWorldQuaternion(handNode, wantHandQuat, weight);
  }

  function measureTrueWristBendDeg(foreNode, handNode, mid1Node) {
    if (!foreNode || !handNode || !mid1Node) return 0;
    foreNode.computeWorldMatrix(walkUp);
    handNode.computeWorldMatrix(walkUp);
    mid1Node.computeWorldMatrix(walkUp);
    handNode.getAbsolutePosition().subtractToRef(foreNode.getAbsolutePosition(), vBendA);
    mid1Node.getAbsolutePosition().subtractToRef(handNode.getAbsolutePosition(), vBendB);
    if (vBendA.lengthSquared() < 1e-8 || vBendB.lengthSquared() < 1e-8) return 0;
    vBendA.normalize(); vBendB.normalize();
    return Math.acos(clamp(Vector3.Dot(vBendA, vBendB), -1, 1)) * (180 / Math.PI);
  }

  function readHandWorldScale() {
    if (!rHand) return 1.6337;
    const hm = rHand.computeWorldMatrix(walkUp);
    return Math.max(0.5, Math.hypot(hm.m[0], hm.m[1], hm.m[2]));
  }

  function computeSwordAndRightHand(guardWorld, bladeDir, edgeRef, handScale, hiltSpinRad, hiltTiltRad, outRightPos, outRightQuat, outSwordQuat) {
    bladeDir.scaleToRef(-1, vSwordY);
    if (vSwordY.lengthSquared() < 1e-10) vSwordY.copyFrom(vUp);
    else vSwordY.normalize();
    quatFromWorldAxesToRef(edgeRef, vSwordY, null, outSwordQuat);

    if (swordHome) {
      if (Math.abs(hiltSpinRad) > 1e-4 || Math.abs(hiltTiltRad) > 1e-4) {
        Quaternion.RotationAxisToRef(UNIT_FWD, hiltTiltRad, qGripTilt);
        Quaternion.RotationAxisToRef(Vector3.UpReadOnly, hiltSpinRad, qGripSpin);
        qGripTilt.multiplyToRef(qGripSpin, qGripLocal);
        swordHome.rot.multiplyToRef(qGripLocal, qSwordSpinRot);
      } else {
        qSwordSpinRot.copyFrom(swordHome.rot);
      }
      qSwordSpinRot.conjugateToRef(qSwordSpinInv);
      qSwordSpinInv.normalize();
      outSwordQuat.multiplyToRef(qSwordSpinInv, outRightQuat);
    } else {
      outRightQuat.copyFrom(outSwordQuat);
    }
    outRightQuat.normalize();

    const sy = (swordHome?.scale.y ?? 0.29444) * swordScaleMul;
    const guardFromPivotW = (BLADE_GUARD_LOCAL_Y - RIGHT_GRIP_PIVOT_Y) * sy * handScale;
    vTmp.set(pivotInHandLocal.x * handScale, pivotInHandLocal.y * handScale, pivotInHandLocal.z * handScale);
    vTmp.rotateByQuaternionToRef(outRightQuat, vGuardOff);
    outRightPos.set(
      guardWorld.x - vSwordY.x * guardFromPivotW - vGuardOff.x,
      guardWorld.y - vSwordY.y * guardFromPivotW - vGuardOff.y,
      guardWorld.z - vSwordY.z * guardFromPivotW - vGuardOff.z
    );
  }

  function computeLeftHandOnPommel(pommelWorld, hiltAxisUp, wantForeDir, trueEdgeWorld, handScale, outLeftPos, outLeftQuat) {
    computeLeftHandGripQuat(hiltAxisUp, wantForeDir, trueEdgeWorld, outLeftQuat);
    vTmp.set(leftPalmInHandLocal.x * handScale, leftPalmInHandLocal.y * handScale, leftPalmInHandLocal.z * handScale);
    vTmp.rotateByQuaternionToRef(outLeftQuat, vTmp2);
    pommelWorld.subtractToRef(vTmp2, outLeftPos);
  }

  // Authentic longsword right-hand grip inside fist (0-alloc):
  //   - `spin`: cylindrical thumb-grip (Daumengriff) strictly clamped to ±45 deg (±0.78 rad),
  //             branch-cut-free so RightHand NEVER flips 180 deg backwards into reverse grip!
  //   - `tilt`: diagonal handshake grip seat inside the closed palm around blade flat normal (+Z),
  //             strictly clamped to [-14 deg (overhead hammer), +22 deg (point-forward handshake)]!
  function computeNaturalRightHiltGrip(foreDirWorld, swordQuat, out) {
    Vector3.RightReadOnly.rotateByQuaternionToRef(swordQuat, vSwordX).normalize();
    Vector3.UpReadOnly.rotateByQuaternionToRef(swordQuat, vSwordY).normalize();
    UNIT_FWD.rotateByQuaternionToRef(swordQuat, vSwordZ).normalize();
    const dY = Vector3.Dot(foreDirWorld, vSwordY);
    vNatRad.set(
      foreDirWorld.x - vSwordY.x * dY,
      foreDirWorld.y - vSwordY.y * dY,
      foreDirWorld.z - vSwordY.z * dY
    );
    const natLen = vNatRad.length();
    if (natLen < 0.10) {
      out.spin = 0;
    } else {
      vNatRad.scaleInPlace(1 / natLen);
      const xDot = Vector3.Dot(vNatRad, vSwordX);
      const zDot = Vector3.Dot(vNatRad, vSwordZ);
      // Continuous branch-cut-free clamp + smooth taper to 0 when forearm approaches blade collinearity
      // (eliminates +48 -> -48 deg single-frame hand pops when forearm crosses the blade axis mid-cut!)
      const collinFade = smooth(clamp01((natLen - 0.10) / 0.28));
      out.spin = clamp(Math.atan2(zDot, Math.max(xDot, 0.42)), -0.88, 0.88) * collinFade;
    }
    // Forearm-to-blade angle adjustment (native hammer grip = 73.7 deg => asin(0.28) = 0.284 rad).
    const foreBladeDot = clamp(-dY, -0.96, 0.96);
    out.tilt = clamp((Math.asin(foreBladeDot) - 0.284) * 0.88, -0.26, 0.42);
    return out;
  }

  // Right-hand-only anatomical edge guard (0-alloc, branch-cut-free & singularity-safe):
  // Gently biases `edgeDir` back toward `vRPerp` ONLY if `edgeDir` points into the impossible
  // back hemisphere (`Dot < 0.15`) of the right forearm, using smooth vector addition (ZERO atan2 branch-cut!).
  const vRPerp = new Vector3(), vEPerp = new Vector3();
  function sanitizeEdgeToRightForearm(guardPos, bladeDir, edgeDir, shRPos) {
    const eb = Vector3.Dot(edgeDir, bladeDir);
    vEPerp.set(edgeDir.x - bladeDir.x * eb, edgeDir.y - bladeDir.y * eb, edgeDir.z - bladeDir.z * eb);
    if (vEPerp.lengthSquared() < 1e-6) return;
    vEPerp.normalize();

    guardPos.subtractToRef(shRPos, vTmp);
    if (vTmp.lengthSquared() < 1e-6) return;
    vTmp.normalize();
    const rb = Vector3.Dot(vTmp, bladeDir);
    vRPerp.set(vTmp.x - bladeDir.x * rb, vTmp.y - bladeDir.y * rb, vTmp.z - bladeDir.z * rb);
    const rLen = vRPerp.length();
    if (rLen < 0.18) return;
    vRPerp.scaleInPlace(1 / rLen);

    const wellCond = smooth(clamp01((rLen - 0.18) / 0.24));
    const cx = Vector3.Dot(vEPerp, vRPerp);
    const minCos = 0.36; // ~69 deg cone around right forearm (all 9 static guards stay untouched; transitions <=60 deg!)
    if (cx >= minCos) return;

    // Smooth branch-cut-free pull toward vRPerp (+ small upward bias if cx ~ -1 so zero cancellation!)
    const pull = (minCos - cx) * 1.45 * wellCond;
    edgeDir.set(
      vEPerp.x + vRPerp.x * pull + vUp.x * (cx < -0.75 ? 0.18 * wellCond : 0),
      vEPerp.y + vRPerp.y * pull + vUp.y * (cx < -0.75 ? 0.18 * wellCond : 0),
      vEPerp.z + vRPerp.z * pull + vUp.z * (cx < -0.75 ? 0.18 * wellCond : 0)
    );
    const eb2 = Vector3.Dot(edgeDir, bladeDir);
    edgeDir.addInPlaceFromFloats(-bladeDir.x * eb2, -bladeDir.y * eb2, -bladeDir.z * eb2);
    if (edgeDir.lengthSquared() > 1e-6) edgeDir.normalize();
  }

  // Real-mesh calibrated body clearance helpers (matches warrior-v3 armor/hair/shin envelope, 0-alloc)
  let rmTorsoR = 0.172, rmHeadR = 0.162, rmShinR = 0.072;
  let rmReady = false, rmHasShins = false;
  function refreshRealMeshCapsules(bodyScale) {
    rmTorsoR = 0.172 * bodyScale;
    rmHeadR = 0.162 * bodyScale;
    rmShinR = 0.072 * bodyScale;
    rmReady = false;
    rmHasShins = false;
    if (hips && spine2) {
      hips.computeWorldMatrix(walkUp); spine2.computeWorldMatrix(walkUp);
      vTorsoA.copyFrom(hips.getAbsolutePosition());
      vTorsoB.copyFrom(spine2.getAbsolutePosition());
      vTorsoB.subtractToRef(vTorsoA, vSegTmp);
      vTorsoB.addInPlaceFromFloats(vSegTmp.x * 0.32, vSegTmp.y * 0.32, vSegTmp.z * 0.32);
      rmReady = true;
    }
    if (neck && head) {
      neck.computeWorldMatrix(walkUp); head.computeWorldMatrix(walkUp);
      vHeadA.copyFrom(neck.getAbsolutePosition());
      vHeadB.copyFrom(head.getAbsolutePosition());
      vHeadB.subtractToRef(vHeadA, vSegTmp);
      vHeadB.addInPlaceFromFloats(vSegTmp.x * 1.15, vSegTmp.y * 1.15, vSegTmp.z * 1.15);
    } else if (rmReady) {
      vHeadA.copyFrom(vTorsoB); vHeadB.copyFrom(vTorsoB); vHeadB.y += 0.25 * bodyScale;
    }
    if (lLeg && lFoot && rLeg && rFoot) {
      if (knees) { vLShinA.copyFrom(knees[0]); vLShinB.copyFrom(anklesAhead[0]); vRShinA.copyFrom(knees[1]); vRShinB.copyFrom(anklesAhead[1]); }
      else {
        lLeg.computeWorldMatrix(walkUp); lFoot.computeWorldMatrix(walkUp);
        rLeg.computeWorldMatrix(walkUp); rFoot.computeWorldMatrix(walkUp);
        vLShinA.copyFrom(lLeg.getAbsolutePosition()); vLShinB.copyFrom(lFoot.getAbsolutePosition());
        vRShinA.copyFrom(rLeg.getAbsolutePosition()); vRShinB.copyFrom(rFoot.getAbsolutePosition());
      }
      rmHasShins = true;
    }
  }

  function pushOutOf(pt, a, b, rad, fallbackDir) {
    b.subtractToRef(a, vSegTmp);
    const l2 = vSegTmp.lengthSquared();
    let t = 0;
    if (l2 > 1e-8) {
      pt.subtractToRef(a, vSegClose);
      t = clamp01(Vector3.Dot(vSegClose, vSegTmp) / l2);
    }
    vSegClose.set(a.x + vSegTmp.x * t, a.y + vSegTmp.y * t, a.z + vSegTmp.z * t);
    pt.subtractToRef(vSegClose, vSegTmp);
    const dSq = vSegTmp.lengthSquared();
    if (dSq >= rad * rad) return false;
    if (dSq > 1e-8) {
      const d = Math.sqrt(dSq);
      const push = (rad - d) / d;
      pt.addInPlaceFromFloats(vSegTmp.x * push, vSegTmp.y * push, vSegTmp.z * push);
    } else if (fallbackDir) {
      pt.addInPlaceFromFloats(fallbackDir.x * rad, fallbackDir.y * rad, fallbackDir.z * rad);
    }
    return true;
  }
  function pushPointOutRealMesh(pt, extraMargin, fallbackDir) {
    if (!rmReady) return false;
    const torso = pushOutOf(pt, vTorsoA, vTorsoB, rmTorsoR + extraMargin, fallbackDir);
    return pushOutOf(pt, vHeadA, vHeadB, rmHeadR + extraMargin, fallbackDir) || torso;
  }

  function segmentBodyClearance(segA, segB, includeLegs) {
    // (torso and head as clearance has them are the same two lines, only thinner: refreshed together, asked once)
    let minD = 1e6; const mine = rmReady && clearance.ready;
    if (rmReady) {
      minD = nearerOf(nearerOf(minD, segA, segB, vTorsoA, vTorsoB, rmTorsoR), segA, segB, vHeadA, vHeadB, rmHeadR);
      if (includeLegs && rmHasShins) minD = nearerOf(nearerOf(minD, segA, segB, vLShinA, vLShinB, rmShinR), segA, segB, vRShinA, vRShinB, rmShinR);
    }
    if (includeLegs || !mine) minD = Math.min(minD, clearance.segmentSignedDistance(segA, segB, mine ? THIGHS_ONLY : includeLegs ? WITH_THIGHS : WITHOUT_THIGHS));
    return minD;
  }

  // The solvers' options (arm-ik.js reads them during the call): one object each, refilled.
  const armOpt = { weight: 1, clearance, handMargin: 0, elbowMargin: 0, clavicleShare: 0 };
  const legOpt = { weight: 1, footForwardDir: null, footPitchRad: 0, maxStretch: 0.9992, footWeight: 1.0 };
  function armOptions(weight, handMargin, elbowMargin) { armOpt.weight = weight; armOpt.handMargin = handMargin; armOpt.elbowMargin = elbowMargin; return armOpt; }
  function legOptions(weight, dir, pitch) { legOpt.weight = weight; legOpt.footForwardDir = dir; legOpt.footPitchRad = pitch; return legOpt; }

  // How far a hip socket stands above what its stretched leg reaches from it (metres; 0 when it reaches).
  function legShortfall(uNode, lNode, fNode, tgt) {
    uNode.computeWorldMatrix(walkUp); lNode.computeWorldMatrix(walkUp); fNode.computeWorldMatrix(walkUp);
    const uPos = uNode.getAbsolutePosition();
    const maxR = (Vector3.Distance(uPos, lNode.getAbsolutePosition()) + Vector3.Distance(lNode.getAbsolutePosition(), fNode.getAbsolutePosition())) * 0.9985;
    const hx = tgt.x - uPos.x, hz = tgt.z - uPos.z;
    const h2 = hx * hx + hz * hz;
    const dy = uPos.y - tgt.y;
    if (!(dy > 0 && h2 + dy * dy > maxR * maxR)) return 0;
    return Math.max(0, dy - (h2 < maxR * maxR ? Math.sqrt(maxR * maxR - h2) : 0));
  }

  // The arms as two human arms hold the sword that is where it is by now (sword-arms.js looks for them, joint-settle.js lays the bones). bones: the
  // joints with their bind pose, for a body whose skin has been let go (party-fencer.js); else read from the skin. fists: whether fingers are to be seen.
  const human = arms === 'old' || !swordNode || !rShoulder || !lShoulder || !spine2 ? null : (() => {
    const mine = bones ?? bonesOf({ skeletons: list.map(n => n?.skeleton).filter(Boolean) });
    const rows = mine.filter(row => list.includes(row.node)), rest = name => rows.find(row => row.name === name);
    const settle = createJointSettle(rows, { hinge: HINGES.warrior }), chest = rest('Spine2');
    if (settle.arms.length !== 2 || !chest) return null;
    const chestInv = chest.restQ.clone().conjugateInPlace();
    const make = (k, prefix, chain, grip) => {
      const o = settle.arms[k], up = rest(prefix + 'Arm'), collar = rest(prefix + 'Shoulder');
      const solver = createSwordArm({ side: k ? -1 : 1, hand: { along: o.along, thumb: o.thumb }, grip, rest: o.rest });
      const own = new Quaternion(), f = Vector3.FromArray(solver.f), l = Vector3.FromArray(solver.l);
      Quaternion.FromRotationMatrixToRef(Matrix.FromXYZAxesToRef(f, l, Vector3.Cross(f, l), new Matrix()), own);
      const along = o.along.applyRotationQuaternion(rest(prefix + 'Hand').restQ), palm = new Vector3(...solver.n).applyRotationQuaternion(rest(prefix + 'Hand').restQ);
      // A little farther on in the palm than the clips have it and three centimetres back from the crossguard (her forefinger stood in it), so that all four
      // fingers reach round (right); nearer the palm (left).
      const deeper = (k ? o.along.scale(0.006).addInPlace(o.thumb.scale(0.0165)) : o.along.scale(-0.007)).addInPlace(new Vector3(...solver.n).scaleInPlace(0.0025)), held = grip.add(deeper);
      return { k, solver, chain, grip: held, from: grip, deeper, round: 0, fist: fists ? createFist(rows, prefix, along, palm) : null, own: own.conjugateInPlace(), way: up.restP.subtract(collar.restP).normalize(), solid: new Float64Array(12) };
    };
    const ankle = side => {
      const k = rest(side + 'Leg')?.restP, a = rest(side + 'Foot')?.restP, t = rest(side + 'ToeBase')?.restP;
      if (!k || !a || !t) return { own: null, rest: 0, pitch: 0, more: 0 };
      const d = t.subtract(a).normalize(), across = Vector3.Cross(Vector3.Up(), d).normalize(), back = rest(side + 'Foot').restQ.clone().conjugateInPlace(), own = new Quaternion();
      d.rotateByQuaternionToRef(back, d); across.rotateByQuaternionToRef(back, across); Quaternion.FromRotationMatrixToRef(Matrix.FromXYZAxesToRef(d, across, Vector3.Cross(d, across), new Matrix()), own);
      return { own: own.conjugateInPlace(), foot: rest(side + 'Foot').node, toe: rest(side + 'ToeBase').node, pitch: 0, more: 0,
        rest: Math.acos(clamp(Vector3.Dot(k.subtract(a).normalize(), t.subtract(a).normalize()), -1, 1)) };
    };
    return {
      feet: [ankle('Left'), ankle('Right')], settle, chestInv, right: make(1, 'Right', rightArmChain, pivotInHandLocal), left: make(0, 'Left', leftArmChain, leftPalmInHandLocal), leftHold: 1, road: 0, hint: new Float64Array(18), turn: new Float64Array(3),
      body: new Float64Array(26),
    };
  })();
  const vAt = new Vector3(), vTip = new Vector3(), vAhead = new Vector3(), vAloft = new Vector3(), vAside = new Vector3(), vWay = new Vector3(), vCollar = new Vector3();
  const vS = new Vector3(), vE = new Vector3(), vW = new Vector3(), vOldE = new Vector3(), vOldW = new Vector3(), vOldS = new Vector3(), vSwordAt = new Vector3(), vGripR = new Vector3(), vGripL = new Vector3(), qNeck = new Quaternion();
  const qChest = new Quaternion(), qSwordAt = new Quaternion(), qNew = new Quaternion(), mTurn = new Matrix();
  const fill = (row, a, b, i = 0) => { row[i] = a.x; row[i + 1] = a.y; row[i + 2] = a.z; row[i + 3] = b.x; row[i + 4] = b.y; row[i + 5] = b.z; };
  // By how much something goes round a line until it is CLEAR of chest and head: at(angle) puts it there and says how clear it is. The shorter way; as clear as it gets.
  const elbowAt = by => { const c = Math.cos(by), s = Math.sin(by); vE.set(vTmp.x + vTmp2.x * c + vTmp3.x * s, vTmp.y + vTmp2.y * c + vTmp3.y * s, vTmp.z + vTmp2.z * c + vTmp3.z * s); return clearance.signedDistance(vE); };
  if (human) human.clear = at => { vW.copyFromFloats(at[0], at[1], at[2]); return clearance.signedDistance(vW) / lastBodyScale - HAND_CLEAR; };// (for the search: scripts/bake-sword-arms.mjs)
  let gripping = null, mostBent = 0; const wristAt = by => { const row = gripping.goRound(by).W; vW.copyFromFloats(row[0], row[1], row[2]); const bent = gripping.bent(), room = clearance.signedDistance(vW); return room - (Math.max(0, bent - 1.05) * 0.045 + (!(mostBent > 0) ? 0 : bent > mostBent ? 1 : room < HAND_CLEAR * lastBodyScale ? Math.abs(by) * 0.03 : 0)) * lastBodyScale; };// (a wrist broken to get there counts too; mostBent: no farther than so, and as little round the grip as will do)
  function roundTo(at) {
    const enough = (at === wristAt ? HAND_CLEAR : CLEAR) * lastBodyScale; let best = 0, most = at(0); const was = most;
    for (let n = 1; n <= (at === wristAt ? 8 : 12); n++) {
      const a = at(n * AROUND), b = at(-n * AROUND), side = a >= b ? 1 : -1, d = Math.max(a, b); if (d > most) { most = d; best = side * n * AROUND; }
      if (d >= enough) {
        // (halved five times, then straight between the last two: in steps of a third of a degree the arm trembled as she breathed in a held Alber)
        let lo = (n - 1) * AROUND, hi = n * AROUND, less = n > 1 ? at(side * lo) : was, more = d; for (let k = 0; k < 5; k++) { const mid = (lo + hi) / 2, is = at(side * mid); if (is >= enough) { hi = mid; more = is; } else { lo = mid; less = is; } }
        best = side * (more > less ? lo + (hi - lo) * clamp01((enough - less) / (more - less)) : hi); most = enough; break;
      }
    }
    if (most < enough) {
      let d = AROUND / 2, a = 0, b = 0; for (let k = 0; k < 4; k++, d /= 2) { a = at(best + d); b = at(best - d); if (Math.max(a, b) > most) { most = Math.max(a, b); best += a >= b ? d : -d; } }
      // (and the top of the hill the last three make)
      d *= 2; a = at(best + d); b = at(best - d); const bow = a + b - 2 * most; if (bow < -1e-9) best += d * clamp(0.5 * (b - a) / bow, -1, 1);
    }
    at(best); return best;
  }
  function clearElbow() {
    vW.subtractToRef(vS, vTmp); vTmp.normalize(); vE.subtractToRef(vS, vTmp2); const along = Vector3.Dot(vTmp2, vTmp); vTmp2.subtractInPlace(vTmp.scaleToRef(along, vTmp3)); Vector3.CrossToRef(vTmp, vTmp2, vTmp3); vTmp.scaleInPlace(along).addInPlace(vS);
    roundTo(elbowAt); return clearance.signedDistance(vE);
  }
  function turnedBy(solver, by) {
    solver.goRound(by); vW.copyFromFloats(solver.W[0], solver.W[1], solver.W[2]); vE.copyFromFloats(solver.E[0], solver.E[1], solver.E[2]);
    return Math.min(clearElbow(), clearance.signedDistance(vW));
  }
  // The even way (into the normal attack and down from it): the sword as she had it (Was) and where it is by now, which vGuardTgt, vTip and qSwordAt are from here on; both arms hold it there as arms do.
  const vWasAt = new Vector3(), vWasTip2 = new Vector3(), vWasEdge = new Vector3(), vNowTip = new Vector3(), vNowEdge = new Vector3(), qLay = new Quaternion(), qLies = new Quaternion(), vLay = new Vector3(), vLies = new Vector3();
  // (looked for on the way from her standing pose into the right Ochs, the least strain and no joint in a hurry: the hilt's bow ahead, aside, up in metres; how much sooner the elbows and later the
  // hand go; until which share of the way the right hand still lies on the hilt partly as it lay)
  const EVEN = Object.freeze({ arc: [0.06, 0.10, -0.09], elbow: 1.13, hand: 1.7, kept: 0.5 });
  let evenRoll = NaN, tapped = false; const ROUND = 0.3;
  function swordBetween(weight, size) {
    const m = swordNode.computeWorldMatrix(walkUp); Vector3.TransformCoordinatesFromFloatsToRef(0, BLADE_GUARD_LOCAL_Y, 0, m, vWasAt); Vector3.TransformNormalToRef(Vector3.DownReadOnly, m, vWasTip2).normalize(); Vector3.TransformNormalToRef(Vector3.RightReadOnly, m, vWasEdge).normalize();
    // the point by the shortest way, the blade about its own line evenly with it
    Vector3.RightReadOnly.rotateByQuaternionToRef(qSwordAt, vNowEdge); carried(vNowTip.copyFrom(vWasEdge), vWasTip2, vTip); let roll = angleTo(vNowTip, square(vNowEdge, vTip), vTip);
    if (evenRoll === evenRoll) roll += 2 * Math.PI * Math.round((evenRoll - roll) / (2 * Math.PI)); evenRoll = roll;// (the way round it once took, to its end)
    Quaternion.FromUnitVectorsToRef(vWasTip2, vTip, qHandTwist); Quaternion.SlerpToRef(qId, qHandTwist, weight, qHandTwist); vWasTip2.rotateByQuaternionToRef(qHandTwist, vTip).normalize();
    rollBy(carried(vNowEdge.copyFrom(vWasEdge), vWasTip2, vTip), vTip, roll * weight); Vector3.LerpToRef(vWasAt, vGuardTgt, weight, vGuardTgt);
    const T = EVEN.arc, q = Math.sin(Math.PI * weight) * lastBodyScale; vGuardTgt.addInPlaceFromFloats((vFront.x * T[0] + vRight.x * T[1] + vUp.x * T[2]) * q, (vFront.y * T[0] + vRight.y * T[1] + vUp.y * T[2]) * q, (vFront.z * T[0] + vRight.z * T[1] + vUp.z * T[2]) * q);
    vTip.scaleToRef(-1, vSwordY); quatFromWorldAxesToRef(vNowEdge, vSwordY, null, qSwordAt); onHilt(vGuardTgt, vTip, -BLADE_GUARD_LOCAL_Y * size, vSwordAt);
    onHilt(vSwordAt, vTip, RIGHT_GRIP_PIVOT_Y * size, vGripR); onHilt(vSwordAt, vTip, LEFT_POMMEL_GRIP_Y * size, vGripL);
  }
  // A point of the hilt: so far up from there, away from the point.
  const onHilt = (at, tip, far, out) => out.set(at.x - tip.x * far, at.y - tip.y * far, at.z - tip.z * far);
  // What the arms are told meanwhile (sword-arms.js swordHint): elbows, the right hand and how the hilt lies in it, from as they are without the sword up to as they are to hold it.
  function hintBetween(weight) {
    const h = human.hint;
    for (let k = 1; k >= 0; k--) {
      const { upper, lower, hand } = (k ? human.right : human.left).chain; upper.computeWorldMatrix(walkUp); lower.computeWorldMatrix(walkUp); hand.computeWorldMatrix(walkUp);
      hand.absolutePosition.subtractToRef(upper.absolutePosition, vTmp); vTmp.normalize(); lower.absolutePosition.subtractToRef(upper.absolutePosition, vTmp2); turnHint(h, k ? 0 : 6, square(vTmp2, vTmp), 1 - (1 - weight) ** EVEN.elbow);
      if (k) { const f = human.right.solver.f; vTmp.copyFromFloats(f[0], f[1], f[2]).rotateByQuaternionToRef(hand.absoluteRotationQuaternion, vTmp); h[12] = lerp(Math.asin(clamp(Vector3.Dot(vTmp, vWasTip2), -1, 1)), h[12], weight); turnHint(h, 3, vTmp, weight ** EVEN.hand); }
    }
  }
  function turnHint(h, i, from, weight) {
    const a = Vector3.Dot(from, vAhead), b = Vector3.Dot(from, vAloft), c = Vector3.Dot(from, vAside), size = Math.hypot(h[i], h[i + 1], h[i + 2]) || 1, angle = Math.acos(clamp((a * h[i] + b * h[i + 1] + c * h[i + 2]) / size, -1, 1)), s = Math.sin(angle);
    const u = s > 0.02 ? Math.sin((1 - weight) * angle) / s : 1 - weight, v = (s > 0.02 ? Math.sin(weight * angle) / s : weight) / size; h[i] = a * u + h[i] * v; h[i + 1] = b * u + h[i + 1] * v; h[i + 2] = c * u + h[i + 2] * v;
  }
  // The wrist (vW) and the hand (qNew) meanwhile. q, vOldW: as she has them without the sword up. The right hand keeps the hilt across its fist as it lay and lies more and more as it is to; the left one comes to it.
  function onTheWay(k, weight, q, size) {
    qNew.conjugateToRef(qLies); vAt.subtractToRef(vW, vLies); vLies.rotateByQuaternionToRef(qLies, vLies);
    if (k) {
      const kept = smooth(weight / EVEN.kept); q.conjugateToRef(qLay); onHilt(vWasAt, vWasTip2, (RIGHT_GRIP_PIVOT_Y - BLADE_GUARD_LOCAL_Y) * size, vLay); vLay.subtractInPlace(vOldW); vLay.rotateByQuaternionToRef(qLay, vLay); Vector3.LerpToRef(vLay, vLies, kept, vLies);
      Quaternion.FromUnitVectorsToRef(vWasTip2, vTip, qHandTwist); qHandTwist.multiplyToRef(q, qLay); Quaternion.SlerpToRef(qLay, qNew, kept, qNew);
      vLies.rotateByQuaternionToRef(qNew, vTmp); vAt.subtractToRef(vTmp, vW); return kept;
    }
    const comes = smooth(weight); Vector3.LerpToRef(vOldW, vW, comes, vW); Quaternion.SlerpToRef(q, qNew, comes, qNew); vW.addInPlace(vFront.scaleToRef(Math.sin(Math.PI * comes) * 0.05 * lastBodyScale, vTmp)); return comes;
  }
  // vAt: the hilt's middle in this hand; weight: how much of it (into and out of the guard).
  function holdHilt(arm, weight, scale, other) {
    arm.from.addToRef(arm.deeper, arm.grip); arm.solver.seat(arm.grip);
    const { solver, chain, k } = arm, { clavicle, upper, lower, hand } = chain, wrist = k ? vHandTgtR : vHandTgtL;
    vCollar.copyFrom(clavicle.computeWorldMatrix(walkUp) && clavicle.absolutePosition);
    // (lengths do not change with a turn: where the joints stood before the chest went is as good, and nothing is built for it)
    const held = light && weight >= 0.9999; if (!held) { upper.computeWorldMatrix(walkUp); lower.computeWorldMatrix(walkUp); hand.computeWorldMatrix(walkUp); vOldS.copyFrom(upper.absolutePosition); vOldE.copyFrom(lower.absolutePosition); vOldW.copyFrom(hand.absolutePosition); }
    const l1 = held ? (k ? boneR1 : boneL1) : Vector3.Distance(vOldS, vOldE), l2 = held ? (k ? boneR2 : boneL2) : Vector3.Distance(vOldE, vOldW);
    arm.way.rotateByQuaternionToRef(qChest, vWay); vWay.scaleInPlace(held ? arm.collar : Vector3.Distance(vCollar, vOldS));
    solver.set(vAt, vTip, scale, vCollar, vWay, vAhead, vAloft, vAside, l1, l2, (l1 + l2) * 0.985, human.body, other); if (human.train) human.train(solver, k ? 0 : 1); else solver.solve(human.hint, k ? 0 : 1, human.road);
    // A wrist too near the chest: the hand goes round the grip.
    if (!human.train && !human.survey) { let round = 0; vW.copyFromFloats(solver.W[0], solver.W[1], solver.W[2]); if (clearance.signedDistance(vW) < HAND_CLEAR * lastBodyScale) { gripping = solver; solver.goRound(null);
      // (into and out of Alber no wrist is broken for some millimetres of room: only where it would be in the body)
      mostBent = gentle && clearance.signedDistance(vW) > -0.004 * lastBodyScale ? Math.max(solver.bent(), 0.96) + 1e-3 : 0; round = roundTo(wristAt);
      if (mostBent > 0) { vW.copyFromFloats(solver.W[0], solver.W[1], solver.W[2]); if (clearance.signedDistance(vW) < 0.021 * lastBodyScale) { mostBent = 0; round = roundTo(wristAt); } } }
      // (in a tap no hand goes round by more than ROUND a frame, there or back)
      if (tapped && Math.abs(round - arm.round) > ROUND) { if (!round) solver.goRound(null); round = arm.round + clamp(round - arm.round, -ROUND, ROUND); solver.goRound(round); } arm.round = round; }
    vS.copyFromFloats(solver.S[0], solver.S[1], solver.S[2]); vE.copyFromFloats(solver.E[0], solver.E[1], solver.E[2]); vW.copyFromFloats(solver.W[0], solver.W[1], solver.W[2]);
    vTmp.copyFromFloats(solver.hf[0], solver.hf[1], solver.hf[2]); vTmp2.copyFromFloats(solver.hl[0], solver.hl[1], solver.hl[2]); Vector3.CrossToRef(vTmp, vTmp2, vTmp3);
    Matrix.FromXYZAxesToRef(vTmp, vTmp2, vTmp3, mTurn); Quaternion.FromRotationMatrixToRef(mTurn, qNew); qNew.multiplyToRef(arm.own, qHandTwist); qNew.copyFrom(qHandTwist).normalize();
    if (weight < 0.9999) {
      // On the way between the clip's arm and the held one: the hand turns over, the left one comes to the grip, the elbow swings.
      const q = hand.absoluteRotationQuaternion;
      let share = weight; if (even) share = onTheWay(k, weight, q, swordHome.scale.y * swordScaleMul * scale); else {
      // Where the hilt lies in the hand as it is held this time.
      qNew.conjugateToRef(qHandTwist); vAt.subtractToRef(vW, vTmp3); vTmp3.rotateByQuaternionToRef(qHandTwist, vTmp3);
      vTmp3.rotateByQuaternionToRef(q, vTmp); vTmp.addInPlace(vOldW);
      if (!k) Vector3.LerpToRef(vTmp, vAt, weight, vAt);
      Quaternion.SlerpToRef(q, qNew, weight, qNew);
      vTmp3.rotateByQuaternionToRef(qNew, vTmp); vAt.subtractToRef(vTmp, vW);
      }
      vS.subtractToRef(vCollar, vTmp); alignBoneChildDir(clavicle, upper, vTmp, weight); vE.subtractInPlace(vS); vOldE.subtractInPlace(vOldS); Vector3.LerpToRef(vOldE, vE, share, vTmp2);
      vS.copyFrom(upper.absolutePosition); vW.subtractToRef(vS, vTmp); const d = clamp(vTmp.length(), Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.998); vTmp.normalize();
      vTmp2.subtractInPlace(vTmp.scaleToRef(Vector3.Dot(vTmp2, vTmp), vTmp3)).normalize();
      const ca = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
      if (even) { vTmp3.copyFrom(vW); vTmp.scaleToRef(d, vW); vW.addInPlace(vS); if (k) vSwordAt.addInPlace(vW).subtractInPlace(vTmp3); }// (no farther than the arm is long; the sword stays in the hand)
      vTmp.scaleToRef(l1 * ca, vE); vE.addInPlace(vTmp2.scaleToRef(l1 * Math.sqrt(1 - ca * ca), vTmp3)).addInPlace(vS);
    } else { vS.subtractToRef(vCollar, vTmp); alignBoneChildDir(clavicle, upper, vTmp, 1); }
    // An elbow that would come too near the chest (another step, another lean than the one it was worked out for) goes round it, the shorter way. Where no
    // elbow is clear of it (the blade comes over the shoulder, two frames of an answering cut) the hand goes round the grip until one is.
    if (clearance.signedDistance(vE) < CLEAR * lastBodyScale && clearElbow() < 0.022 * lastBodyScale && weight >= 0.9999 && !human.train && !human.survey) {
      solver.goRound(null); let best = 0, most = clearance.signedDistance(vE);
      for (let n = 1; n <= 12 && most < 0.022 * lastBodyScale; n++) { const by = (n & 1 ? 1 : -1) * ((n + 1) >> 1) * 0.26, d = turnedBy(solver, by); if (d > most + 0.002) { most = d; best = by; } }
      turnedBy(solver, best);
      vTmp.copyFromFloats(solver.hf[0], solver.hf[1], solver.hf[2]); vTmp2.copyFromFloats(solver.hl[0], solver.hl[1], solver.hl[2]); Vector3.CrossToRef(vTmp, vTmp2, vTmp3);
      Matrix.FromXYZAxesToRef(vTmp, vTmp2, vTmp3, mTurn); Quaternion.FromRotationMatrixToRef(mTurn, qNew); qNew.multiplyToRef(arm.own, qHandTwist); qNew.copyFrom(qHandTwist).normalize();
    }
    vE.subtractToRef(vS, vTmp); vW.subtractToRef(vE, vTmp2); human.settle.reach(k, vTmp, vTmp2, qNew);
    if (arm.fist) { arm.fist.close(solver.x[2], weight); arm.closed = true; }
    fill(arm.solid, vE, vW); fill(arm.solid, vS, vE, 6); wrist.copyFrom(vW);
  }
  const kneesAhead = [new Vector3(), new Vector3()], anklesAhead = [new Vector3(), new Vector3()]; let knees = null;
  function legsAhead(k, { upper, lower, foot }, target, pole, pitch) {
    upper.computeWorldMatrix(walkUp); lower.computeWorldMatrix(walkUp); foot.computeWorldMatrix(walkUp); const hip = upper.getAbsolutePosition(), at = lower.getAbsolutePosition();
    legPoints(hip, Vector3.Distance(hip, at), Vector3.Distance(at, foot.getAbsolutePosition()), target, pole, legOpt.maxStretch, kneesAhead[k], anklesAhead[k]); human.feet[k].pitch = pitch;
  }
  // An ankle folds no farther than ANKLE_MOST: then the heel comes off the ground over the ball of the foot, which stays where it is. Returns how high.
  function layLeg(k, chain, target, pole, dir) {
    const row = human.feet[k], pitch = row.pitch, c = Math.cos(pitch), s = Math.sin(pitch), up = target.y; row.more = 0;
    kneesAhead[k].subtractToRef(anklesAhead[k], vTmp2); vTmp2.normalize();
    const folded = row.rest - Math.acos(clamp(vTmp2.x * dir.x * c + vTmp2.y * s + vTmp2.z * dir.z * c, -1, 1)) - ANKLE_MOST;
    if (folded > 1e-4) {// (from nothing on: a threshold of half a degree was seen as a tremble of the leg in a held guard)
      const more = Math.min(folded * 0.9, 0.62), p = pitch - more, len = chain.toe.position.length() * row.foot.absoluteScaling.y, c2 = Math.cos(p);
      target.set(target.x + dir.x * (c - c2) * len, target.y + (s - Math.sin(p)) * len, target.z + dir.z * (c - c2) * len); row.pitch = p; row.more = more;
    }
    solveLegIK(chain, target, pole, legOptions(1, dir, row.pitch)); return target.y - up;
  }
  // The sole lies flat across (it stood on its edge by up to 53 degrees), and the toes stay on the ground under a raised heel.
  function standFoot(row, dir, weight) {
    if (!row.own) return;
    vTmp.set(dir.x * Math.cos(row.pitch), Math.sin(row.pitch), dir.z * Math.cos(row.pitch)).normalize(); vTmp2.set(dir.z, 0, -dir.x).normalize(); Vector3.CrossToRef(vTmp, vTmp2, vTmp3);
    Matrix.FromXYZAxesToRef(vTmp, vTmp2, vTmp3, mTurn); Quaternion.FromRotationMatrixToRef(mTurn, qNew); qNew.multiplyToRef(row.own, qHandTwist); setNodeWorldQuaternion(row.foot, qHandTwist.normalize(), weight);
    if (row.more > 1e-4) rotateBoneWorld(row.toe, vTmp2, -row.more * weight);
  }
  // The chest goes with the arms (yaw to the left, bend ahead, lean to the right; radians), the head keeps looking where it looked.
  // Only as far as the blade that goes past keeps clear of it (behind the head, over the shoulder), or as clear as it was.
  const qSpine1 = new Quaternion(), qSpine2 = new Quaternion(), qNeckWas = new Quaternion(), vBladeA = new Vector3(), vBladeB = new Vector3();
  function turnChest(turn, weight) {
    if (Math.abs(turn[0]) + Math.abs(turn[1]) + Math.abs(turn[2]) < 1e-4) return;
    const size = light ? swordHome.scale.y * swordScaleMul * lastHandScale : swordNode.absoluteScaling.y;
    vTip.scaleToRef(-BLADE_GUARD_LOCAL_Y * size, vBladeA); vBladeA.addInPlace(vSwordAt); vTip.scaleToRef(-BLADE_TIP_LOCAL_Y * size, vBladeB); vBladeB.addInPlace(vSwordAt);
    let enough = 0.03 * lastBodyScale;
    qSpine1.copyFrom(spine1.rotationQuaternion); qSpine2.copyFrom(spine2.rotationQuaternion);
    if (neck) { neck.computeWorldMatrix(walkUp); qNeck.copyFrom(neck.absoluteRotationQuaternion); qNeckWas.copyFrom(neck.rotationQuaternion); }
    let share = 1, step = 0.5;
    for (let k = 0; k < 5; k++) {
      if (k) { spine1.rotationQuaternion.copyFrom(qSpine1); spine1.markAsDirty(); spine2.rotationQuaternion.copyFrom(qSpine2); spine2.markAsDirty(); if (neck) { neck.rotationQuaternion.copyFrom(qNeckWas); neck.markAsDirty(); }
        if (k === 1) { clearance.refresh(lastBodyScale, knees); enough = Math.min(enough, clearance.segmentSignedDistance(vBladeA, vBladeB, WITHOUT_THIGHS)); } }
      for (let i = 0; i < 2; i++) { const bone = i ? spine2 : spine1; rotateBoneWorldBy(bone, vUp, turn[0] * weight * share * 0.5, vLeft, turn[1] * weight * share * 0.5, vFront, turn[2] * weight * share * 0.5); }
      if (neck) { setNodeWorldQuaternion(neck, qNeck, 1); head?.computeWorldMatrix(walkUp); }
      clearance.refresh(lastBodyScale, knees);
      const clear = clearance.segmentSignedDistance(vBladeA, vBladeB, WITHOUT_THIGHS) >= enough - 1e-6;
      if (clear && share === 1 || k === 4) break;
      if (k === 3 && !clear) share = Math.max(0, share - step * 2); else if (k < 3) { share += clear ? step : -step; step /= 2; } else break;
    }
    if (human.survey || human.train) refreshRealMeshCapsules(lastBodyScale);
  }
  // Where a foot would be somewhere else from one picture to the next (one way of standing hands over to another), it goes there from where it was, off the ground, within a sixth of a second.
  // context.eases: the seconds of this picture, of whoever is seen from all sides (v03/party/party-fencer.js). All in shares of the body.
  const footGoes = [0, 1].map(() => ({ on: false, f: 0, r: 0, up: 0, atF: 0, atR: 0, byF: 0, byR: 0 }));
  function easeFoot(o, fwd, right, dt) {
    const byF = fwd - o.atF, byR = right - o.atR; if (!o.on) { o.on = true; o.f = o.r = o.up = o.byF = o.byR = 0; } else {
      const leapF = byF - o.byF, leapR = byR - o.byR; if (Math.hypot(leapF, leapR) > 0.045) { o.f -= leapF; o.r -= leapR; } else { o.byF = byF; o.byR = byR; }
      const k = Math.exp(-13 * dt); o.f *= k; o.r *= k; const want = Math.min(0.07, Math.hypot(o.f, o.r) * 0.35); o.up += (want - o.up) * (1 - Math.exp(-40 * dt));
    }
    o.atF = fwd; o.atR = right;
  }
  let fell = 0, settled = false, light = false, even = false, boneR1 = 1, boneR2 = 1, boneL1 = 1, boneL2 = 1;
  const vElbR = new Vector3(), vHaR = new Vector3(), vElbL = new Vector3(), vHaL = new Vector3();
  // Where alignBoneChildDir() would bring the shoulder, without touching a joint.
  function shoulderAt(collar, arm, way, weight, out) {
    const at = collar.absolutePosition; arm.absolutePosition.subtractToRef(at, out); const size = out.length(); out.scaleInPlace(1 / size);
    Quaternion.FromUnitVectorsToRef(out, way, qHandTwist); Quaternion.SlerpToRef(qId, qHandTwist, clamp01(weight), qHandTwist); out.rotateByQuaternionToRef(qHandTwist, out); out.scaleInPlace(size).addInPlace(at);
  }
  function reachRight(w, margin) {
    if (light) { reachPoints(vShR, boneR1, boneR2, vHandTgtR, vPoleR, clearance, margin, vElbR, vHaR); return; }
    solveArmIK(rightArmChain, vHandTgtR, vPoleR, armOptions(w, 0.0, margin));
    rFore.computeWorldMatrix(walkUp); rHand.computeWorldMatrix(walkUp); vElbR.copyFrom(rFore.getAbsolutePosition()); vHaR.copyFrom(rHand.getAbsolutePosition());
  }
  function reachLeft(w, margin) {
    if (light) { reachPoints(vShL, boneL1, boneL2, vHandTgtL, vPoleL, clearance, margin, vElbL, vHaL); return; }
    solveArmIK(leftArmChain, vHandTgtL, vPoleL, armOptions(w, 0.0, margin));
    lFore.computeWorldMatrix(walkUp); lHand.computeWorldMatrix(walkUp); vElbL.copyFrom(lFore.getAbsolutePosition()); vHaL.copyFrom(lHand.getAbsolutePosition());
  }
  function pommelFromGuard(far) {
    vBladeTgt.scaleToRef(-1, vSwordY).normalize(); Vector3.RightReadOnly.rotateByQuaternionToRef(qSwordW, vSwordX).normalize();
    vPommelW.set(vGuardTgt.x + vSwordY.x * far, vGuardTgt.y + vSwordY.y * far, vGuardTgt.z + vSwordY.z * far);
  }
  const hilt = human ? { right: false, left: false, along: new Vector3(), at: [new Vector3(), new Vector3()] } : null;
  if (hilt) HILTS.set(rHand, hilt);
  let lastHandScale = 1;
  function humanArms(state, weight, handScale, bodyScale, withLeft, running, grappling) {
    lastHandScale = handScale;
    swordHint(state, human.hint, running, rests); human.road = swordRoad(state) + (running && rests > 0 && isHeld(state.mode) ? 0.5 : 0); if (!human.hold) chestHint(state, human.turn, rests);
    const { settle, right, left, body } = human;
    if (!right.solver.held) human.leftHold = withLeft ? 1 : 0;
    human.leftHold = clamp01(human.leftHold + (withLeft ? 0.12 : -0.2));
    spine2.computeWorldMatrix(walkUp); settle.keep(!walkUp);
    if (light) {
      const size = swordHome.scale.y * swordScaleMul * handScale; Vector3.UpReadOnly.rotateByQuaternionToRef(qSwordW, vSwordY).normalize(); vTip.copyFrom(vSwordY).scaleInPlace(-1); qSwordAt.copyFrom(qSwordW);
      vSwordY.scaleToRef(-BLADE_GUARD_LOCAL_Y * size, vSwordAt); vSwordAt.addInPlace(vGuardTgt);
      vSwordY.scaleToRef(RIGHT_GRIP_PIVOT_Y * size, vGripR); vGripR.addInPlace(vSwordAt); vSwordY.scaleToRef(LEFT_POMMEL_GRIP_Y * size, vGripL); vGripL.addInPlace(vSwordAt);
    } else {
      swordNode.computeWorldMatrix(walkUp);
      const sm = swordNode.getWorldMatrix(); vSwordAt.copyFrom(swordNode.absolutePosition); qSwordAt.copyFrom(swordNode.absoluteRotationQuaternion);
      Vector3.TransformNormalToRef(Vector3.DownReadOnly, sm, vTip).normalize();
      Vector3.TransformCoordinatesFromFloatsToRef(0, RIGHT_GRIP_PIVOT_Y, 0, sm, vGripR); Vector3.TransformCoordinatesFromFloatsToRef(0, LEFT_POMMEL_GRIP_Y, 0, sm, vGripL);
    }
    if (light) { right.collar = Vector3.Distance(rShoulder.absolutePosition, rArm.absolutePosition); left.collar = Vector3.Distance(lShoulder.absolutePosition, lArm.absolutePosition); }
    if (settled) { settled = false; for (let i = 0; i < 40; i++) chestHint(state, human.turn, rests); }// (no history asked for: where it comes to rest)
    turnChest(human.turn, weight);
    spine2.absoluteRotationQuaternion.multiplyToRef(human.chestInv, qChest);
    UNIT_FWD.rotateByQuaternionToRef(qChest, vAhead); Vector3.UpReadOnly.rotateByQuaternionToRef(qChest, vAloft); Vector3.RightReadOnly.rotateByQuaternionToRef(qChest, vAside);
    if (human.survey || human.train) {
      // What the arms keep out of: asked for by the search only (scripts/bake-sword-arms.mjs).
      Vector3.LerpToRef(vHeadA, vHeadB, 0.55, vTmp); vFront.scaleToRef(0.14 * bodyScale, vTmp2); vTmp.addToRef(vTmp2, vTmp3); vFront.scaleToRef(0.42 * bodyScale, vTmp2); vTmp2.addInPlace(vTmp);
      bodyOf(body, 0, vTorsoA, vTorsoB); bodyOf(body, 7, vHeadA, vHeadB); bodyOf(body, 14, vTmp3, vTmp2); body[21] = rmTorsoR; body[22] = rmHeadR; body[23] = 0.115 * bodyScale; body[24] = 0.036 * bodyScale; body[25] = 0.088 * bodyScale;
    }
    if (even) { rShoulder.computeWorldMatrix(walkUp); rArm.computeWorldMatrix(walkUp); rFore.computeWorldMatrix(walkUp); rHand.computeWorldMatrix(walkUp); swordBetween(weight, swordHome.scale.y * swordScaleMul * handScale); hintBetween(weight); }
    vAt.copyFrom(vGripR); holdHilt(right, weight, handScale, null);
    // The sword stays; it lies in the hand as the hand has turned on it.
    rHand.absoluteRotationQuaternion.conjugateToRef(qSwordSpinInv); qSwordSpinInv.multiplyToRef(qSwordAt, ensureQuat(swordNode)); swordNode.rotationQuaternion.normalize();
    rHand.getWorldMatrix().invertToRef(mParentInv); Vector3.TransformCoordinatesToRef(vSwordAt, mParentInv, swordNode.position); swordNode.markAsDirty(); swordNode.computeWorldMatrix(walkUp); swordSpinApplied = true;
    if (human.leftHold > 1e-4) {
      vAt.copyFrom(vGripL); holdHilt(left, weight * smooth(human.leftHold), handScale, right.solid);
    } else {
      left.solver.forget();
      // Reaching for a knee: the arm lies as it was brought there, its elbow a hinge.
      if (grappling && weight > 0.5) {
        lArm.computeWorldMatrix(walkUp); lFore.computeWorldMatrix(walkUp); lHand.computeWorldMatrix(walkUp); lFore.absolutePosition.subtractToRef(lArm.absolutePosition, vTmp); lHand.absolutePosition.subtractToRef(lFore.absolutePosition, vTmp2);
        settle.reach(0, vTmp, vTmp2, qNew.copyFrom(lHand.absoluteRotationQuaternion));
      }
    }
    hilt.right = weight > 0.5; hilt.left = hilt.right && human.leftHold > 0.5;
    if (hilt.right) {
      rHand.getWorldMatrix().invertToRef(mParentInv); Vector3.TransformNormalToRef(vTip, mParentInv, hilt.along); hilt.along.normalize();
      Vector3.TransformCoordinatesToRef(vGripR, mParentInv, hilt.at[0]); Vector3.TransformCoordinatesToRef(vGripL, mParentInv, hilt.at[1]);
    }
  }

  // Whichever edge is nearer to the way leads the cut, by a turn of LEAD at most.
  const LEAD = 34 * Math.PI / 180;
  function leadWith(edge, blade, way, share) {
    if (!(share > 0)) return;
    square(edge, blade); let turn = angleTo(edge, way, blade); if (Math.abs(turn) > Math.PI / 2) turn -= Math.sign(turn) * Math.PI;
    rollBy(edge, blade, clamp(turn, -LEAD, LEAD) * share * smooth((Math.PI / 2 - Math.abs(turn)) / 0.7));
  }
  // The sword as it is held at last: turned about its own line to where its edge looks; and where it sets out from a rest or comes to one, on its way from there and
  // to there. The resting place was looked for together with both arms, clear of belt, thighs and ground, so nothing gives way there. Where the hand already carries
  // the sword (into and out of the stance) it is moved in the hand.
  // vPlace, vPlaceTip: hilt and blade in the body's own directions in the last frame before this move; vWas, vWasTip: in the last frame.
  const vRestTip = new Vector3(), vRestEdge = new Vector3(), vLowAt = new Vector3(), vLowTip = new Vector3(), vFromAt = new Vector3(), vFromTip = new Vector3();
  const vPlace = new Vector3(), vPlaceTip = new Vector3(), vWas = new Vector3(), vWasTip = new Vector3(), vGaveAt = new Vector3(), qGave = new Quaternion(); let hasPlace = false, hasWas = false, bound = 0, rests = 0, goesBack = 0, halts = 0, sunk = 1, gentle = false;
  function layBlade(leaves, sinks, weight) {
    vGaveAt.copyFrom(vGuardTgt); vBladeTgt.scaleToRef(-1, vSwordY); quatFromWorldAxesToRef(vEdgeTgt, vSwordY, null, qGave);
    if (leaves > 0) { Vector3.LerpToRef(vGuardTgt, vFromAt, leaves, vGuardTgt); Vector3.LerpToRef(vBladeTgt, vFromTip, leaves, vBladeTgt); vBladeTgt.normalize(); }
    if (sinks > 0) { Vector3.LerpToRef(vGuardTgt, vLowAt, sinks, vGuardTgt); Vector3.LerpToRef(vBladeTgt, vLowTip, sinks, vBladeTgt); vBladeTgt.normalize(); }
    carried(vEdgeTgt.copyFrom(vRestEdge), vRestTip, vBladeTgt); vBladeTgt.scaleToRef(-1, vSwordY); quatFromWorldAxesToRef(vEdgeTgt, vSwordY, null, qSwordW);
    if (light || !swordNode?.parent) return;
    swordNode.computeWorldMatrix(walkUp); Vector3.TransformCoordinatesFromFloatsToRef(0, BLADE_GUARD_LOCAL_Y, 0, swordNode.getWorldMatrix(), vTmp); swordNode.absolutePosition.subtractToRef(vTmp, vTmp2);
    qGave.conjugateInPlace(); qSwordW.multiplyToRef(qGave, qHandTwist); Quaternion.SlerpToRef(qId, qHandTwist.normalize(), clamp01(weight), qHandTwist); vTmp2.rotateByQuaternionToRef(qHandTwist, vTmp2);
    vGuardTgt.subtractToRef(vGaveAt, vTmp3); vTmp.addInPlaceFromFloats(vTmp3.x * weight + vTmp2.x, vTmp3.y * weight + vTmp2.y, vTmp3.z * weight + vTmp2.z);
    qHandTwist.multiplyToRef(swordNode.absoluteRotationQuaternion, qSwordSpinRot); const hand = swordNode.parent; hand.computeWorldMatrix(walkUp);
    hand.absoluteRotationQuaternion.conjugateToRef(qSwordSpinInv); qSwordSpinInv.multiplyToRef(qSwordSpinRot, ensureQuat(swordNode)); swordNode.rotationQuaternion.normalize();
    hand.getWorldMatrix().invertToRef(mParentInv); Vector3.TransformCoordinatesToRef(vTmp, mParentInv, swordNode.position); swordNode.markAsDirty(); swordNode.computeWorldMatrix(walkUp); swordSpinApplied = true;
  }

  // context: { leverState, floorY, targetWorldPos, walk: { blend, phase, localFwd, localRight } }
  function apply(context = {}) {
    try { return solve(context); } finally { walkUp = true; keepWalking(true); }
  }
  function solve(context) {
    const ls = context.leverState;
    const stanceActive = !!(ls && ls.active && ls.weight > 1e-4);
    applyShieldMode(stanceActive);
    metrics.shieldOnBack = shieldMode === 'back' && stanceActive;

    // Always update live blade endpoints (unless Pass-2 same-frame bind re-solve preserves prev sweep start!)
    if (swordNode) {
      swordNode.computeWorldMatrix(true);
      const sm = swordNode.getWorldMatrix();
      if (hasPrevBlade && !context.preservePrevBlade) {
        metrics.prevGuardWorld.copyFrom(metrics.guardWorld);
        metrics.prevTipWorld.copyFrom(metrics.tipWorld);
      }
      Vector3.TransformCoordinatesFromFloatsToRef(0, BLADE_GUARD_LOCAL_Y, 0, sm, metrics.guardWorld);
      Vector3.TransformCoordinatesFromFloatsToRef(0, BLADE_TIP_LOCAL_Y, 0, sm, metrics.tipWorld);
      Vector3.TransformNormalToRef(Vector3.RightReadOnly, sm, metrics.bladeEdgeWorld);
      metrics.bladeEdgeWorld.normalize();
      if (!hasPrevBlade) {
        metrics.prevGuardWorld.copyFrom(metrics.guardWorld);
        metrics.prevTipWorld.copyFrom(metrics.tipWorld);
        hasPrevBlade = true;
      }
    }

    if (!stanceActive || !actor || actor.isDisposed?.() || !hips || !rArm || !rFore || !rHand || !lArm || !lFore || !lHand) {
      metrics.active = false;
      if (human) { human.right.solver.forget(); human.left.solver.forget(); human.right.round = human.left.round = 0; human.turn.fill(0); hilt.right = hilt.left = false; }
      hasLiveSample = hasWas = hasAnkles = hasShown = footGoes[0].on = footGoes[1].on = false; evenRoll = NaN; bound = goesBack = halts = 0;
      lastPivotSeq = -1;
      activeLeadSide = 'left';
      moveFromLeadSide = 'left';
      moveToLeadSide = 'left';
      return false;
    }

    const w = clamp01(ls.weight);
    const floorY = Number.isFinite(context.floorY) ? context.floorY : actor.position.y;

    // Capture live departure pose & lead-foot continuity whenever a new guard transition starts!
    const tr = ls.transition ?? classifyTransition(ls.fromGuard, ls.toGuard);
    const pSeq = ls.pivotSeq ?? -1;
    if (pSeq !== lastPivotSeq) {
      lastPivotSeq = pSeq;
      hasPlace = hasWas && hasLiveSample && !context.deterministic; if (hasPlace) { vPlace.copyFrom(vWas); vPlaceTip.copyFrom(vWasTip); }
      departs = hasLiveSample && !context.deterministic;
      if (departs) { copySample(sCur, sDepart); if (tr.keys && hasShown) { sDepart.tUp = vShown.x; sDepart.tFwd = vShown.y; sDepart.tRight = vShown.z; } }// (its edge where it was seen)
      else copySample(evalGuardPose(ls.fromGuard, ls.fromGuard, null, 1, 'lever_hold', 0, 0, 0, 1, null, sPrev, activeLeadSide, activeLeadSide), sDepart);
      const isSteppingMove = Boolean(tr.isStrike || tr.arcStyle === 'wrestle_throw' || tr.arcStyle === 'execute_neck');
      const nextStepLead = tr.step?.leadFoot === 'pass'
        ? (activeLeadSide === 'left' ? 'right' : 'left')
        : ((tr.step?.leadFoot === 'left' || tr.step?.leadFoot === 'right') ? tr.step.leadFoot : activeLeadSide);
      moveFromLeadSide = activeLeadSide;
      moveToLeadSide = (isSteppingMove && !tr.keepFeet) ? nextStepLead : activeLeadSide;
      activeLeadSide = moveToLeadSide;
    }

    for (let i = 0; i < touchedBones.length; i++) savedQuats[i].copyFrom(ensureQuat(touchedBones[i]));
    savedHipsPos.copyFrom(hips.position);
    applied = true;
    freshen();

    const m = actor.computeWorldMatrix(walkUp);
    Vector3.TransformNormalToRef(Vector3.UpReadOnly, m, vUp); vUp.normalize();
    Vector3.TransformNormalToRef(UNIT_FWD, m, vFront); vFront.normalize();
    Vector3.TransformNormalToRef(Vector3.RightReadOnly, m, vLeft); vLeft.normalize();
    vLeft.scaleToRef(-1, vRight);

    // 360° high-speed whirlwind cleave (`spin_cleave`): rotate the entire body solver basis
    // (`vFront`/`vLeft`/`vRight`) and pelvis synchronously around `vUp` by `0 -> -spinDir * 2*PI`
    // so arms, legs, spine, blade and hips spin cleanly together with ZERO twist distortion!
    let spinYaw = 0;
    const isSpinCleave = ls.mode === 'lever_move' && tr.arcStyle === 'spin_cleave';
    if (isSpinCleave) {
      const spinDir = tr.spinDir ?? 1;
      const spinU = strikeEase(clamp01((ls.phase - 0.06) / 0.80));
      spinYaw = -spinDir * Math.PI * 2 * spinU;
      if (Math.abs(spinYaw) > 1e-6) {
        const cS = Math.cos(spinYaw), sS = Math.sin(spinYaw);
        const fx = vFront.x, fy = vFront.y, fz = vFront.z;
        const lx = vLeft.x, ly = vLeft.y, lz = vLeft.z;
        vFront.set(fx * cS + lx * sS, fy * cS + ly * sS, fz * cS + lz * sS).normalize();
        vLeft.set(-fx * sS + lx * cS, -fy * sS + ly * cS, -fz * sS + lz * cS).normalize();
        vLeft.scaleToRef(-1, vRight);
      }
    }

    const actorWorldScale = Math.max(0.6, Math.hypot(m.m[4], m.m[5], m.m[6]));
    const bodyScale = actorWorldScale / 1.6337;
    lastBodyScale = bodyScale;
    const handScale = readHandWorldScale();
    const swordWorldScale = (swordHome?.scale.y ?? 0.29444) * swordScaleMul * handScale;
    // Exact warrior sole-contact ankle heights (measured from Idle_02 Foot->ToeBase -15.5 deg pitch & mesh minY = 0):
    //   - Front / planted flat foot: ankle at 0.128m + footPitch -0.43 rad -> entire boot sole (heel & toe!) planted 100% flat on y=0!
    //   - Rear pushing foot: ankle lifted to 0.164m + footPitch -0.70 rad -> natural ball-of-foot (족두) drive with straight rear knee!
    const ankleH = 0.128 * bodyScale;
    const rearAnkleLift = 0.036 * bodyScale;
    const FLAT_FOOT_PITCH = -0.43;
    const REAR_TOE_PITCH = -0.70;

    hips.computeWorldMatrix(walkUp);
    vRestHips.copyFrom(hips.getAbsolutePosition());

    const departUse = !context.deterministic && ls.mode === 'lever_move' && (departs || !tr.first) ? sDepart : null;// (from the hip the sword comes by its even way)
    const holdLead = ls.mode === 'lever_move' ? moveFromLeadSide : activeLeadSide;
    const dstLead = ls.mode === 'lever_move' ? moveToLeadSide : activeLeadSide;
    evalGuardPose(
      ls.fromGuard, ls.toGuard, tr, ls.phase,
      ls.mode, ls.leverNx, ls.leverNy, ls.holdClock, ls.stepProgress, departUse, sCur, holdLead, dstLead
    );
    // (sunk: how far the hold has gone from where such a move ends to the rest, within a quarter of a second)
    if (isHeld(ls.mode)) { sunk = !hasLiveSample || context.deterministic ? 1 : Math.min(1, sunk + 1 / 15); if (sCur.sinks > 0) sCur.sinks = smooth(sunk); } else sunk = 0.5 - Math.sin(Math.asin(1 - 2 * clamp01(sCur.sinks)) / 3);
    hasLiveSample = true;
    // The normal attack says itself where each foot is: one stands where it stands while the other passes it (tap-cuts.js).
    const told = ls.feet ?? null;
    if (told) { sCur.lFwd = told.lFwd; sCur.lRight = told.lRight; sCur.rFwd = told.rFwd; sCur.rRight = told.rRight; sCur.lLift = told.lLift; sCur.rLift = told.rLift; sCur.lPitch = told.lPitch; sCur.rPitch = told.rPitch; activeLeadSide = moveToLeadSide = told.rFwd > told.lFwd ? 'right' : 'left'; }

    // Upper/Lower Body Split:
    //   - When `walk.useClipRun` is true (In-Stance Shift Sprint), keep the REAL native `Run_03`
    //     lower-body running animation untouched (zero shuffling!) and overlay ONLY the upper-body
    //     two-handed sword guard on Spine/Arms/Sword!
    //   - For In-Stance walking (`!useClipRun && walk.blend > 0`):
    //       * Forward/Backward (`walk.mode !== 'strafe'`): wide natural stride (0.34m) with exact
    //         constant-velocity ground-locked stance phase (zero foot skating, synced 1:1 to ground travel!).
    //       * Sideways strafe (`walk.mode === 'strafe'`): crisp narrow medieval side-shuffle (0.13m stride,
    //         0.15m lateral lane clearance so feet never cross or slide!).
    const walk = context.walk;
    const useClipRun = !!(walk && walk.useClipRun);
    const wb = !useClipRun && walk && walk.blend > 0.01 ? clamp01(walk.blend) : 0;
    const sb = useClipRun ? 1.0 : (walk && walk.sprintBlend > 0.01 ? clamp01(walk.sprintBlend) * wb : 0);
    const isStrafe = walk?.mode === 'strafe', slant = walk?.aside >= 0 ? clamp01(walk.aside) : -1, across = slant >= 0 ? slant : isStrafe ? 1 : 0;// (aside: 0 ahead or back .. 1 sideways, of whoever goes slanting too; else it is one or the other)
    let walkBob = 0, walkSway = 0, walkHipsYaw = 0, walkHipsRoll = 0, sprintLean = 0, sprintDrop = 0, sprintFwd = 0;
    let lWalkFwd = 0, lWalkRight = 0, lWalkLift = 0, lWalkPitch = 0;
    let rWalkFwd = 0, rWalkRight = 0, rWalkLift = 0, rWalkPitch = 0;
    if (wb > 0) {
      // Normalized cycle u in [0, 1):
      //   - Stance [0, 0.5): foot planted on ground moving linearly +stride -> -stride (-4*stride*du = -movedDist -> ZERO SLIP!)
      //   - Swing  [0.5, 1): foot lifts in clean arc moving -stride -> +stride with smoothstep + heel/toe ankle articulation.
      const uR = ((walk.phase ?? 0) % 1 + 1) % 1;
      const uL = (uR + 0.5) % 1;
      const dirF = walk.localFwd ?? 0;
      const dirR = walk.localRight ?? 0;
      const stride = (walk.stride > 0.04 ? walk.stride : (isStrafe ? 0.22 : 0.34)) * wb;
      const liftH = lerp(0.115, 0.10, across) * wb;
      const fwdSign = slant >= 0 ? clamp(dirF * 3, -1, 1) : dirF >= -0.05 ? 1 : -1;

      // Right foot
      let rAlong = 0, rLiftVal = 0, rPitchVal = 0;
      if (uR < 0.5) {
        rAlong = (1 - 4 * uR) * stride;
        rLiftVal = 0;
        const t = uR * 2;
        rPitchVal = fwdSign * (t < 0.22 ? (1 - t / 0.22) * 0.14 : (t > 0.72 ? -((t - 0.72) / 0.28) * 0.18 : 0));
      } else {
        const s = (uR - 0.5) * 2;
        const sm = s * s * (3 - 2 * s);
        rAlong = (-1 + 2 * sm) * stride;
        rLiftVal = Math.sin(Math.PI * s) * liftH;
        rPitchVal = fwdSign * (-0.18 * (1 - s) + 0.14 * s);
      }

      // Left foot (opposite phase: always 1 planted support foot while the other swings!)
      let lAlong = 0, lLiftVal = 0, lPitchVal = 0;
      if (uL < 0.5) {
        lAlong = (1 - 4 * uL) * stride;
        lLiftVal = 0;
        const t = uL * 2;
        lPitchVal = fwdSign * (t < 0.22 ? (1 - t / 0.22) * 0.14 : (t > 0.72 ? -((t - 0.72) / 0.28) * 0.18 : 0));
      } else {
        const s = (uL - 0.5) * 2;
        const sm = s * s * (3 - 2 * s);
        lAlong = (-1 + 2 * sm) * stride;
        lLiftVal = Math.sin(Math.PI * s) * liftH;
        lPitchVal = fwdSign * (-0.18 * (1 - s) + 0.14 * s);
      }

      rWalkFwd = dirF * rAlong;
      rWalkRight = dirR * rAlong;
      rWalkLift = rLiftVal;
      rWalkPitch = rPitchVal * wb * (1 - across);

      lWalkFwd = dirF * lAlong;
      lWalkRight = dirR * lAlong;
      lWalkLift = lLiftVal;
      lWalkPitch = lPitchVal * wb * (1 - across);

      const stepWave = Math.sin(uR * Math.PI * 2);
      const bobWave = Math.abs(Math.sin(uR * Math.PI * 2));
      walkBob = bobWave * lerp(0.026, 0.024, across) * wb;
      walkSway = stepWave * lerp(0.024, 0.030, across) * wb;
      walkHipsYaw = stepWave * lerp(0.095 * fwdSign, 0.06, across) * wb;
      walkHipsRoll = stepWave * lerp(0.032, 0.036, across) * wb;
      sprintLean = lerp(lerp(-0.03, 0.065, (fwdSign + 1) / 2), 0.025, across) * wb;
      sprintDrop = lerp(0.022, 0.024, across) * wb;
    }
    const stanceKeep = 1 - clamp01(wb * 0.94 + sb * 0.26);
    // (told feet while the steps she came with are still dying away: the feet are where they are told to be, only the rest of her sways out)
    const stands = told !== null && walk?.feet === false, footKeep = stands ? 1 : stanceKeep;
    if (stands) lWalkFwd = lWalkRight = lWalkLift = lWalkPitch = rWalkFwd = rWalkRight = rWalkLift = rWalkPitch = 0;

    // 1 & 2. Pelvis + Leg IK (SKIPPED during `useClipRun` so native Run_03 two-leg sprint plays 100% authentically!)
    const finLLift = useClipRun ? 0 : Math.max(sCur.lLift * footKeep, lWalkLift);
    const finRLift = useClipRun ? 0 : Math.max(sCur.rLift * footKeep, rWalkLift);
    // The legs are laid once, after the sword: until then it is enough to know where knees and ankles will be.
    const later = !!human && !useClipRun && w >= 0.9999 && !!human.feet[0].own && !!human.feet[1].own && swordNode.parent === rHand;
    let lTargetAnkleY = floorY + ankleH + finLLift * bodyScale;
    let rTargetAnkleY = floorY + ankleH + finRLift * bodyScale;
    if (!useClipRun) {
      shiftHipsWorld(
        (-sCur.hipsDrop - sprintDrop + walkBob) * bodyScale * w,
        (sCur.hipsFwd + sprintFwd) * bodyScale * w,
        (sCur.hipsRight + walkSway) * bodyScale * w
      );
      rotateBoneWorldBy(hips, vUp, (spinYaw + sCur.hipsYaw * stanceKeep + walkHipsYaw) * (1 - sb * 0.35) * w,
        vLeft, (sCur.hipsPitch + sprintLean * 0.55) * w, vFront, (sCur.hipsRoll * stanceKeep + walkHipsRoll) * w);

      const baseFootOrigin = vTmp;
      baseFootOrigin.set(actor.position.x, floorY + ankleH, actor.position.z);
      // Authentic fencing / Liechtenauer foot turnout when planted; relaxed wide staggered lanes during strafe
      // (+0.10m / -0.10m fwd offset) so big 44cm side steps never clip or shuffle!
      const laneHalfW = lerp(0.115, 0.16, across);
      const strafeStagger = stands ? 0 : 0.10 * wb * across;
      let lFootFwdVal = sCur.lFwd * footKeep + lWalkFwd + strafeStagger;
      let rFootFwdVal = sCur.rFwd * footKeep + rWalkFwd - strafeStagger;
      let lFootRight = lerp(-laneHalfW, sCur.lRight, footKeep) + lWalkRight, rFootRight = lerp(laneHalfW, sCur.rRight, footKeep) + rWalkRight, lUp = finLLift, rUp = finRLift;
      if (context.eases > 0) {
        easeFoot(footGoes[0], lFootFwdVal, lFootRight, context.eases); lFootFwdVal += footGoes[0].f; lFootRight += footGoes[0].r; lUp = Math.max(lUp, footGoes[0].up);
        easeFoot(footGoes[1], rFootFwdVal, rFootRight, context.eases); rFootFwdVal += footGoes[1].f; rFootRight += footGoes[1].r; rUp = Math.max(rUp, footGoes[1].up);
      }
      const isVomTagStance = ls.currentGuard === 'vom_tag' && ls.mode !== 'lever_move';
      const lIsRear = (rFootFwdVal - lFootFwdVal) > 0.08 && wb < 0.35;
      const rIsRear = (lFootFwdVal - rFootFwdVal) > 0.08 && wb < 0.35;
      // Rear foot rises onto the ball-of-foot (족두) EXCEPT Vom Tag where rear leg bends flat under back-shifted weight!
      const lRearToe = lIsRear && !isVomTagStance && lUp < 0.01;
      const rRearToe = rIsRear && !isVomTagStance && rUp < 0.01;
      // (told feet: how much each one is the one behind, without a step from one picture to the next)
      const lBack = told ? smooth((rFootFwdVal - lFootFwdVal) / 0.42) * (1 - smooth(lUp / 0.03)) : lRearToe ? 1 : 0, rBack = told ? smooth((lFootFwdVal - rFootFwdVal) / 0.42) * (1 - smooth(rUp / 0.03)) : rRearToe ? 1 : 0;
      const lTurned = told ? smooth((rFootFwdVal - lFootFwdVal + 0.06) / 0.48) : lIsRear ? 1 : 0, rTurned = told ? smooth((lFootFwdVal - rFootFwdVal + 0.06) / 0.48) : rIsRear ? 1 : 0;
      const lExtraY = lBack * rearAnkleLift;
      const rExtraY = rBack * rearAnkleLift;
      lTargetAnkleY = floorY + ankleH + lUp * bodyScale + lExtraY;
      rTargetAnkleY = floorY + ankleH + rUp * bodyScale + rExtraY;
      setBodyOffset(vFootTgtL, baseFootOrigin, lUp * bodyScale + lExtraY, lFootFwdVal * bodyScale, lFootRight * bodyScale);
      setBodyOffset(vFootTgtR, baseFootOrigin, rUp * bodyScale + rExtraY, rFootFwdVal * bodyScale, rFootRight * bodyScale);
      // Physical pelvis-ground coupling: if either planted foot target exceeds full leg reach (L1 + L2),
      // lower the pelvis by the exact vertical deficit so planted boots NEVER float off the floor
      // while the stretched leg locks cleanly straight (~5-8 deg)!
      if (lUpLeg && lLeg && lFoot && rUpLeg && rLeg && rFoot) {
        // (told feet: little by little as the foot comes down, or the hips would fall by centimetres in the picture in which it lands)
        const dropNeed = told
          ? Math.max(lUp < 0.045 ? legShortfall(lUpLeg, lLeg, lFoot, vFootTgtL) * (1 - smooth(lUp / 0.045)) : 0, rUp < 0.045 ? legShortfall(rUpLeg, rLeg, rFoot, vFootTgtR) * (1 - smooth(rUp / 0.045)) : 0)
          : Math.max(lUp > 0.005 ? 0 : legShortfall(lUpLeg, lLeg, lFoot, vFootTgtL), rUp > 0.005 ? 0 : legShortfall(rUpLeg, rLeg, rFoot, vFootTgtR));
        // (and no faster than a body sinks and rises)
        const need = Math.min(dropNeed, 0.14 * bodyScale), most = told ? 0.9 * bodyScale * told.dt : 1; fell = hasWas ? fell + clamp(need - fell, -most, most) : need;
        if (fell > 1e-4) shiftHipsWorld(-fell * w, 0, 0);
      }
      if (lUpLeg && lLeg && lFoot) {
        setBodyDir(vKneePoleL, 0.10, told ? lerp(0.98, 0.78, lTurned) : lIsRear ? 0.78 : 0.98, told ? lerp(-0.12, -0.60, lTurned) : lIsRear ? -0.60 : -0.12);
        setBodyDir(vFootDirL, 0, told ? lerp(0.99, 0.74, lTurned) : lIsRear ? 0.74 : 0.99, told ? lerp(-0.06, -0.67, lTurned) : lIsRear ? -0.67 : -0.06);
        const lPitch = (told ? lerp(FLAT_FOOT_PITCH, REAR_TOE_PITCH, lBack) : lRearToe ? REAR_TOE_PITCH : FLAT_FOOT_PITCH) + sCur.lPitch * footKeep + lWalkPitch;
        if (later) legsAhead(0, leftLegChain, vFootTgtL, vKneePoleL, lPitch); else solveLegIK(leftLegChain, vFootTgtL, vKneePoleL, legOptions(w, vFootDirL, lPitch));
      }
      if (rUpLeg && rLeg && rFoot) {
        setBodyDir(vKneePoleR, 0.10, told ? lerp(0.98, 0.78, rTurned) : rIsRear ? 0.78 : 0.98, told ? lerp(0.12, 0.60, rTurned) : rIsRear ? 0.60 : 0.12);
        setBodyDir(vFootDirR, 0, told ? lerp(0.99, 0.74, rTurned) : rIsRear ? 0.74 : 0.99, told ? lerp(0.06, 0.67, rTurned) : rIsRear ? 0.67 : 0.06);
        const rPitch = (told ? lerp(FLAT_FOOT_PITCH, REAR_TOE_PITCH, rBack) : rRearToe ? REAR_TOE_PITCH : FLAT_FOOT_PITCH) + sCur.rPitch * footKeep + rWalkPitch;
        if (later) legsAhead(1, rightLegChain, vFootTgtR, vKneePoleR, rPitch); else solveLegIK(rightLegChain, vFootTgtR, vKneePoleR, legOptions(w, vFootDirR, rPitch));
      }
    }

    // 3. Spine 3-segment kinetic whip (preserves upper-body guard cleanly atop Run_03 lower body!)
    const spineSprintPitch = useClipRun ? 0 : sprintLean * 0.65;
    const spineYawMul = useClipRun ? 0.55 : 1.0;
    if (spine) {
      rotateBoneWorldBy(spine, vUp, sCur.spineYaw * 0.28 * spineYawMul * w, vLeft, (sCur.spinePitch + spineSprintPitch) * 0.28 * w, vFront, sCur.spineRoll * 0.30 * w);
    }
    if (spine1) {
      rotateBoneWorldBy(spine1, vUp, sCur.spineYaw * 0.34 * spineYawMul * w, vLeft, (sCur.spinePitch + spineSprintPitch) * 0.34 * w, vFront, sCur.spineRoll * 0.35 * w);
    }
    if (spine2) {
      rotateBoneWorldBy(spine2, vUp, sCur.spineYaw * 0.38 * spineYawMul * w, vLeft, (sCur.spinePitch + spineSprintPitch) * 0.38 * w, vFront, sCur.spineRoll * 0.35 * w);
    }

    // 4. Head gaze lock on forward opponent
    const totalTorsoYaw = sCur.hipsYaw + sCur.spineYaw;
    const totalTorsoPitch = sCur.hipsPitch + sCur.spinePitch;
    let extraGazeYaw = 0;
    if (!isSpinCleave && context.targetWorldPos && head) {
      head.computeWorldMatrix(walkUp);
      context.targetWorldPos.subtractToRef(head.getAbsolutePosition(), vLookDir);
      vLookDir.y = 0;
      if (vLookDir.lengthSquared() > 0.04) {
        vLookDir.normalize();
        const fwdDot = clamp(Vector3.Dot(vLookDir, vFront), -1, 1);
        const leftDot = Vector3.Dot(vLookDir, vLeft);
        extraGazeYaw = clamp(Math.atan2(leftDot, fwdDot), -0.58, 0.58);
      }
    }
    const headYawComp = clamp(-totalTorsoYaw * 0.85 + extraGazeYaw * 0.75, -0.82, 0.82) * w;
    const headPitchComp = clamp(-totalTorsoPitch * 0.72, -0.38, 0.38) * w;
    if (neck) rotateBoneWorldBy(neck, vUp, headYawComp * 0.52, vLeft, headPitchComp * 0.52);
    if (head) rotateBoneWorldBy(head, vUp, headYawComp * 0.48, vLeft, headPitchComp * 0.48);

    knees = later ? kneesAhead : null;
    clearance.refresh(bodyScale, knees);
    refreshRealMeshCapsules(bodyScale);

    // 5. Sword world pose + sharp-bind mutual drag + dynamic cutting-edge alignment
    hips.computeWorldMatrix(walkUp);
    if (useClipRun && spine2) {
      // Anchor guard relative to Run_03's pitched chest (spine2) so arms & blade ride cleanly in front of the leaning torso!
      spine2.computeWorldMatrix(walkUp);
      vHipsW.copyFrom(spine2.getAbsolutePosition());
      vHipsW.addInPlaceFromFloats(
        -vUp.x * 0.236 * bodyScale + vFront.x * 0.18 * bodyScale,
        -vUp.y * 0.236 * bodyScale + vFront.y * 0.18 * bodyScale,
        -vUp.z * 0.236 * bodyScale + vFront.z * 0.18 * bodyScale
      );
      setBodyOffset(vGuardTgt, vHipsW, sCur.gUp * bodyScale, (sCur.gFwd + 0.27) * bodyScale, sCur.gRight * bodyScale);
    } else {
      vHipsW.copyFrom(hips.getAbsolutePosition());
      vHipsW.y = lerp(vRestHips.y, vHipsW.y, 0.65);
      setBodyOffset(vGuardTgt, vHipsW, sCur.gUp * bodyScale, (sCur.gFwd + 0.15 * sb) * bodyScale, sCur.gRight * bodyScale);
    }
    setBodyDir(vBladeTgt, sCur.bUp, sCur.bFwd, sCur.bRight);
    // Avoid degenerate edge vector if A.edge and B.edge oppose mid-lerp
    if (sCur.eUp * sCur.eUp + sCur.eFwd * sCur.eFwd + sCur.eRight * sCur.eRight < 0.04) {
      setBodyDir(vEdgeTgt, 0.72, 0.69, 0.0);
    } else {
      setBodyDir(vEdgeTgt, sCur.eUp, sCur.eFwd, sCur.eRight);
    }
    setBodyDir(vPoleR, sCur.pRUp, sCur.pRFwd, sCur.pRRight);
    setBodyDir(vPoleL, sCur.pLUp, sCur.pLFwd, sCur.pLRight);

    // Apply physical sharp-on-sharp blade bind drag (mutual pull + exact 3D steel-on-steel contact lock!)
    // Clamp inward/downward bind pull so enemy force NEVER drives our hands/forearms through our own breastplate
    // or forces a >58 deg broken wrist!
    const bp = context.bindPull;
    const hasExactContact = !!(bp && bp.active && bp.contactTarget);
    if (bp && (bp.guardPull || bp.tipPull)) {
      const bladeLenNom = 0.70 * bodyScale * swordScaleMul;
      if (bp.guardPull) {
        const backPull = Vector3.Dot(bp.guardPull, vFront);
        const safeBack = Math.max(backPull, -0.05 * bodyScale);
        const pullDelta = safeBack - backPull;
        vGuardTgt.addInPlaceFromFloats(
          bp.guardPull.x + vFront.x * pullDelta,
          bp.guardPull.y + vFront.y * pullDelta,
          bp.guardPull.z + vFront.z * pullDelta
        );
      }
      if (hasExactContact) {
        // Aim blade ray toward the 3D contact point, clamping extreme downward/backward deflection
        // so the sword never folds straight back into our chest/wrists!
        bp.contactTarget.subtractToRef(vGuardTgt, vTmp);
        const dC = vTmp.length();
        if (dC > 0.12 && dC < bladeLenNom * 1.35) {
          vTmp.scaleInPlace(1 / dC);
          // Blend softly if contact pulls blade >70 deg away from anatomical guard direction
          const alignOrig = Vector3.Dot(vTmp, vBladeTgt);
          if (alignOrig < 0.35) {
            const blendC = clamp01((alignOrig + 0.30) / 0.65);
            vBladeTgt.set(
              lerp(vBladeTgt.x, vTmp.x, blendC),
              lerp(vBladeTgt.y, vTmp.y, blendC),
              lerp(vBladeTgt.z, vTmp.z, blendC)
            ).normalize();
          } else {
            vBladeTgt.copyFrom(vTmp);
          }
        }
      } else if (bp.tipPull) {
        vTmp.set(
          vBladeTgt.x * bladeLenNom + bp.tipPull.x - (bp.guardPull?.x ?? 0),
          vBladeTgt.y * bladeLenNom + bp.tipPull.y - (bp.guardPull?.y ?? 0),
          vBladeTgt.z * bladeLenNom + bp.tipPull.z - (bp.guardPull?.z ?? 0)
        );
        if (vTmp.lengthSquared() > 1e-4) vBladeTgt.copyFrom(vTmp).normalize();
      }
    }

    // Into, out of and in a guard that stands on its edge: where it comes from, where it rests, and where its true edge looks.
    const moves = ls.mode === 'lever_move' || ls.mode === 'lever_deflect' || ls.mode === 'lever_clash', own = !!(GUARDS[ls.toGuard]?.placed || moves && (GUARDS[ls.fromGuard]?.placed || tr.keys));
    if (own) {
      vRestTip.copyFrom(vBladeTgt); setBodyDir(vRestEdge, sCur.tUp, sCur.tFwd, sCur.tRight);
      const at = GUARDS[ls.toGuard]?.rest ?? GUARDS[ls.fromGuard]?.rest;
      if (at) {
      const low = useClipRun ? at.run : at;// (in a run her chest carries it: nearer)
      // breath and the lever's own small way go on in a guard that is held
      const line = PLACED[ls.toGuard] ?? GUARDS.zwerch_hub, live = isHeld(ls.mode) ? 1 : 0;
      // (stepping back her shoulder stays behind: the hilt a little higher, or the arm stands straight)
      goesBack += (wb * Math.max(0, -(walk?.localFwd ?? 0)) - goesBack) * 0.15;
      // (and as a run comes to a halt she still leans over it for some frames: it stays ahead of her elbows)
      halts = useClipRun ? 1 : Math.max(0, halts - 0.17);
      setBodyOffset(vLowAt, vHipsW, (low.guard[0] + goesBack * 0.034 + live * (sCur.gUp - line.guard[0])) * bodyScale, (low.guard[1] - goesBack * 0.008 + (useClipRun ? 0 : halts * 0.07)) * bodyScale, (low.guard[2] + live * (sCur.gRight - line.guard[2])) * bodyScale);
      setBodyDir(vLowTip, low.blade[0] + live * (sCur.bUp - line.blade[0]), low.blade[1], low.blade[2] + live * (sCur.bRight - line.blade[2]));
      if (sCur.leaves > 0) {
        if (departUse && hasPlace) { setBodyOffset(vFromAt, hips.getAbsolutePosition(), vPlace.x, vPlace.y, vPlace.z); setBodyDir(vFromTip, vPlaceTip.x, vPlaceTip.y, vPlaceTip.z); } else { vFromAt.copyFrom(vLowAt); vFromTip.copyFrom(vLowTip); }
      }
      }
    }

    const edgeSign = tr.edgeSign ?? 1;
    let tipVelValid = false;
    if (ls.mode === 'lever_move' && tr.isStrike && ls.phase > 0.03) {
      const eps = 0.025;
      evalGuardPose(
        ls.fromGuard, ls.toGuard, tr, Math.max(0, ls.phase - eps),
        ls.mode, ls.leverNx, ls.leverNy, ls.holdClock, Math.max(0, ls.stepProgress - eps), departUse, sPrev, holdLead, dstLead
      );
      setBodyDir(vBladePrev, sPrev.bUp, sPrev.bFwd, sPrev.bRight);
      if (isSpinCleave) {
        const spinDir = tr.spinDir ?? 1;
        const prevSpinU = strikeEase(clamp01((Math.max(0, ls.phase - eps) - 0.06) / 0.80));
        const dSpin = (-spinDir * Math.PI * 2 * prevSpinU) - spinYaw;
        if (Math.abs(dSpin) > 1e-6) {
          Quaternion.RotationAxisToRef(vUp, dSpin, qGripSpin);
          vBladePrev.rotateByQuaternionToRef(qGripSpin, vBladePrev);
        }
      }
      const bladeLen = 0.70 * bodyScale * swordScaleMul;
      vTipVel.set(
        (vBladeTgt.x - vBladePrev.x) * bladeLen + vUp.x * (sCur.gUp - sPrev.gUp) + vFront.x * (sCur.gFwd - sPrev.gFwd) + vRight.x * (sCur.gRight - sPrev.gRight),
        (vBladeTgt.y - vBladePrev.y) * bladeLen + vUp.y * (sCur.gUp - sPrev.gUp) + vFront.y * (sCur.gFwd - sPrev.gFwd) + vRight.y * (sCur.gRight - sPrev.gRight),
        (vBladeTgt.z - vBladePrev.z) * bladeLen + vUp.z * (sCur.gUp - sPrev.gUp) + vFront.z * (sCur.gFwd - sPrev.gFwd) + vRight.z * (sCur.gRight - sPrev.gRight)
      );
      const along = Vector3.Dot(vTipVel, vBladeTgt);
      vTipVel.addInPlaceFromFloats(-vBladeTgt.x * along, -vBladeTgt.y * along, -vBladeTgt.z * along);
      if (vTipVel.lengthSquared() > 1e-6) {
        vTipVel.normalize();
        tipVelValid = true;
        // Smooth bell envelope across activeWindow so cutting-edge aligns cleanly to swing velocity
        // (sharp edge leads the cut with avgEdgeDot >= 0.85 while ramping smoothly with zero frame-1 pop!)
        const aw0 = tr.activeWindow?.[0] ?? 0.25;
        const aw1 = tr.activeWindow?.[1] ?? 0.78;
        const winSpan = Math.max(0.08, aw1 - aw0);
        const ramp = Math.min(0.06, winSpan * 0.22);
        const cutEnv = ls.phase >= aw0 && ls.phase <= aw1
          ? Math.min(smooth((ls.phase - aw0) / ramp), smooth((aw1 - ls.phase) / ramp))
          : 0;
        if (own && !tr.keys && tr.arcStyle !== 'thrust' && tr.arcStyle !== 'execute_neck') leadWith(vRestEdge, vBladeTgt, vTipVel, smooth((ls.phase - (tr.arcStyle === 'circle_feint' ? 0.6 : aw0)) / 0.2) * smooth((aw1 + 0.06 - ls.phase) / 0.2));
        if (cutEnv > 1e-4 && tr.arcStyle !== 'behind_head' && tr.arcStyle !== 'behind_head_behead' && tr.arcStyle !== 'circle_feint' && tr.arcStyle !== 'spin_cleave' && tr.arcStyle !== 'execute_neck' && tr.arcStyle !== 'thrust') {
          vDynEdge.set(vTipVel.x * edgeSign, vTipVel.y * edgeSign, vTipVel.z * edgeSign);
          const alignW = 0.86 * cutEnv;
          const dotDyn = Vector3.Dot(vEdgeTgt, vDynEdge);
          if (dotDyn < -0.85) {
            vEdgeTgt.set(
              lerp(vEdgeTgt.x, vDynEdge.x, alignW) + vFront.x * 0.25 * (1 - alignW),
              lerp(vEdgeTgt.y, vDynEdge.y, alignW) + vFront.y * 0.25 * (1 - alignW),
              lerp(vEdgeTgt.z, vDynEdge.z, alignW) + vFront.z * 0.25 * (1 - alignW)
            );
          } else {
            vEdgeTgt.set(
              lerp(vEdgeTgt.x, vDynEdge.x, alignW),
              lerp(vEdgeTgt.y, vDynEdge.y, alignW),
              lerp(vEdgeTgt.z, vDynEdge.z, alignW)
            );
          }
          if (vEdgeTgt.lengthSquared() > 1e-6) vEdgeTgt.normalize();
        }
      }
    }

    // 6. GENEROUS COUPLED BIMANUAL REACH + CLEARANCE RELAXATION
    // During close-quarters Wrestle Throw, Right Hand holds the sword SINGLE-HANDED while Left Arm
    // smoothly releases the pommel after p=0.04, dives down around opponent's KNEE, and scoop-throws them!
    const leftArmGrapple = ls.mode === 'lever_move' && tr.arcStyle === 'wrestle_throw' && ls.phase > 0.04 && ls.phase < 0.86;
    // Pre-protract BOTH clavicles toward their respective targets first so shoulders physically extend
    // for bold, uncramped reach, then measure exact post-clavicle shoulder positions!
    // Keep clavicle protraction athletic (0.30 instead of hunched 0.42) so shoulders stay broad & wrists comfortable!
    const clavPull = useClipRun ? 0.72 : 0.30;
    // (light: the arms of this section are only looked for, to see how far the sword has to give way to them; humanArms() lays the real ones)
    // (even: into the normal attack and down from it. The sword goes from where she had it to where it is held in one turn, both hands with it: humanArms().)
    even = !!human && !!ls.even && w < 0.9999 && swordNode.parent === rHand && !leftArmGrapple && !context.oneHanded;
    if (!even) evenRoll = NaN; tapped = !!ls.even;
    light = !!human && (w >= 0.9999 || even) && swordNode.parent === rHand && !leftArmGrapple;
    const clavShare = even ? clavPull : w * clavPull;
    if (light) { vShR.copyFrom(rArm.computeWorldMatrix(walkUp) && rArm.absolutePosition); vShL.copyFrom(lArm.computeWorldMatrix(walkUp) && lArm.absolutePosition); }
    if (rShoulder && rArm) {
      rShoulder.computeWorldMatrix(walkUp); rArm.computeWorldMatrix(walkUp);
      vGuardTgt.subtractToRef(rArm.getAbsolutePosition(), vTmp);
      if (vTmp.lengthSquared() > 1e-6) {
        vTmp.normalize();
        rArm.getAbsolutePosition().subtractToRef(rShoulder.getAbsolutePosition(), vTmp2);
        if (vTmp2.lengthSquared() > 1e-8) {
          vTmp2.normalize();
          vTmp3.set(vTmp2.x + vTmp.x * clavPull, vTmp2.y + vTmp.y * clavPull, vTmp2.z + vTmp.z * clavPull).normalize();
          if (light) shoulderAt(rShoulder, rArm, vTmp3, clavShare, vShR); else alignBoneChildDir(rShoulder, rArm, vTmp3, clavShare);
        }
      }
    }
    if (lShoulder && lArm) {
      lShoulder.computeWorldMatrix(walkUp); lArm.computeWorldMatrix(walkUp);
      if (context.oneHanded) {
      // Sword and shield: the left arm keeps the pose the clip and the shield give it.
      vHandTgtL.copyFrom(lHand.getAbsolutePosition()); if (human && !light) vTmp.setAll(0);// (light: only where the sword has always stood is asked, from the right shoulder's way)
    } else if (leftArmGrapple) {
        // Protract left clavicle smoothly DOWN-FORWARD toward opponent's knee (no pop at p=0!)
        const wp = clamp01(ls.phase);
        const kneeAimU = wp < 0.22
          ? lerp(0.15, -0.68, smooth((wp - 0.04) / 0.18))
          : (wp < 0.38 ? -0.68 : lerp(-0.68, 0.30, clamp01((wp - 0.38) / 0.38)));
        setBodyDir(vTmp, kneeAimU, 0.72, -0.14);
      } else {
        vGuardTgt.subtractToRef(lArm.getAbsolutePosition(), vTmp);
      }
      if (vTmp.lengthSquared() > 1e-6) {
        vTmp.normalize();
        lArm.getAbsolutePosition().subtractToRef(lShoulder.getAbsolutePosition(), vTmp2);
        if (vTmp2.lengthSquared() > 1e-8) {
          vTmp2.normalize();
          vTmp3.set(vTmp2.x + vTmp.x * clavPull, vTmp2.y + vTmp.y * clavPull, vTmp2.z + vTmp.z * clavPull).normalize();
          if (light) shoulderAt(lShoulder, lArm, vTmp3, clavShare, vShL); else alignBoneChildDir(lShoulder, lArm, vTmp3, clavShare);
        }
      }
    }

    rArm.computeWorldMatrix(walkUp); rFore.computeWorldMatrix(walkUp); rHand.computeWorldMatrix(walkUp);
    lArm.computeWorldMatrix(walkUp); lFore.computeWorldMatrix(walkUp); lHand.computeWorldMatrix(walkUp);
    boneR1 = Vector3.Distance(rArm.getAbsolutePosition(), rFore.getAbsolutePosition()); boneR2 = Vector3.Distance(rFore.getAbsolutePosition(), rHand.getAbsolutePosition());
    boneL1 = Vector3.Distance(lArm.getAbsolutePosition(), lFore.getAbsolutePosition()); boneL2 = Vector3.Distance(lFore.getAbsolutePosition(), lHand.getAbsolutePosition());
    if (!light) { vShR.copyFrom(rArm.getAbsolutePosition()); vShL.copyFrom(lArm.getAbsolutePosition()); }
    const armLenR = boneR1 + boneR2, armLenL = boneL1 + boneL2;
    const maxReachR = armLenR * 0.955;
    const maxReachL = armLenL * 0.955;

    const bladeLenWorld = (BLADE_GUARD_LOCAL_Y - BLADE_TIP_LOCAL_Y) * swordWorldScale;
    const pommelFromGuardW = (LEFT_POMMEL_GRIP_Y - BLADE_GUARD_LOCAL_Y) * swordWorldScale;
    const quillonHalfW = 0.198 * swordWorldScale;
    let rightHiltSpin = 0;
    let rightHiltTilt = 0;

    if (!ls.activeCut || tr.arcStyle === 'behind_head' || tr.arcStyle === 'behind_head_behead' || tr.arcStyle === 'circle_feint' || tr.arcStyle === 'spin_cleave') {
      sanitizeEdgeToRightForearm(vGuardTgt, vBladeTgt, vEdgeTgt, vShR);
    }

    for (let iter = 0; iter < 6; iter++) {
      pushPointOutRealMesh(vGuardTgt, 0.062 * bodyScale, vFront);
      if (!leftArmGrapple) {
        vPommelW.set(
          vGuardTgt.x - vBladeTgt.x * pommelFromGuardW,
          vGuardTgt.y - vBladeTgt.y * pommelFromGuardW,
          vGuardTgt.z - vBladeTgt.z * pommelFromGuardW
        );
        vTmp3.copyFrom(vPommelW);
        if (pushPointOutRealMesh(vTmp3, 0.056 * bodyScale, vFront)) {
          vGuardTgt.addInPlaceFromFloats(vTmp3.x - vPommelW.x, vTmp3.y - vPommelW.y, vTmp3.z - vPommelW.z);
          vPommelW.copyFrom(vTmp3);
        }
        // Check hilt midpoint against chest/head so the grip never skims the neck/chin
        vHiltMid.set(
          (vGuardTgt.x + vPommelW.x) * 0.5,
          (vGuardTgt.y + vPommelW.y) * 0.5,
          (vGuardTgt.z + vPommelW.z) * 0.5
        );
        vTmp3.copyFrom(vHiltMid);
        if (pushPointOutRealMesh(vTmp3, 0.052 * bodyScale, vFront)) {
          vGuardTgt.addInPlaceFromFloats(vTmp3.x - vHiltMid.x, vTmp3.y - vHiltMid.y, vTmp3.z - vHiltMid.z);
        }
      }

      // Check BOTH crossguard quillon tips against real-mesh head(hair) & torso!
      const eAlongB = Vector3.Dot(vEdgeTgt, vBladeTgt);
      vTmp2.set(
        vEdgeTgt.x - vBladeTgt.x * eAlongB,
        vEdgeTgt.y - vBladeTgt.y * eAlongB,
        vEdgeTgt.z - vBladeTgt.z * eAlongB
      );
      if (vTmp2.lengthSquared() > 1e-6) {
        vTmp2.normalize();
        vQuilA.set(vGuardTgt.x + vTmp2.x * quillonHalfW, vGuardTgt.y + vTmp2.y * quillonHalfW, vGuardTgt.z + vTmp2.z * quillonHalfW);
        vQuilB.set(vGuardTgt.x - vTmp2.x * quillonHalfW, vGuardTgt.y - vTmp2.y * quillonHalfW, vGuardTgt.z - vTmp2.z * quillonHalfW);
        vTmp3.copyFrom(vQuilA);
        if (pushPointOutRealMesh(vTmp3, 0.022 * bodyScale, vFront)) {
          vGuardTgt.addInPlaceFromFloats(vTmp3.x - vQuilA.x, vTmp3.y - vQuilA.y, vTmp3.z - vQuilA.z);
        }
        vTmp3.copyFrom(vQuilB);
        if (pushPointOutRealMesh(vTmp3, 0.022 * bodyScale, vFront)) {
          vGuardTgt.addInPlaceFromFloats(vTmp3.x - vQuilB.x, vTmp3.y - vQuilB.y, vTmp3.z - vQuilB.z);
        }
      }

      vBladeTipChk.set(
        vGuardTgt.x + vBladeTgt.x * bladeLenWorld,
        vGuardTgt.y + vBladeTgt.y * bladeLenWorld,
        vGuardTgt.z + vBladeTgt.z * bladeLenWorld
      );
      const bladeClear = segmentBodyClearance(vGuardTgt, vBladeTipChk, true);
      const isDeepBackVomTag = (ls.currentGuard === 'vom_tag' && ls.mode !== 'lever_move') ||
        (ls.fromGuard === 'vom_tag' && ls.mode === 'lever_move' && ls.phase < 0.20);
      const bladeClrMin = (isDeepBackVomTag ? 0.014 : 0.032) * bodyScale;
      if (bladeClear < bladeClrMin) {
        const pushAmt = (bladeClrMin + 0.012 * bodyScale) - bladeClear;
        if (isDeepBackVomTag) {
          vGuardTgt.addInPlaceFromFloats(vRight.x * pushAmt * 0.8 + vUp.x * pushAmt * 0.4, vRight.y * pushAmt * 0.8 + vUp.y * pushAmt * 0.4, vRight.z * pushAmt * 0.8 + vUp.z * pushAmt * 0.4);
          vBladeTgt.addInPlaceFromFloats(vRight.x * 0.12 - vFront.x * 0.06, vRight.y * 0.12 - vFront.y * 0.06, vRight.z * 0.12 - vFront.z * 0.06).normalize();
        } else {
          vGuardTgt.addInPlaceFromFloats(
            vFront.x * pushAmt * 0.85 + vUp.x * pushAmt * 0.65,
            vFront.y * pushAmt * 0.85 + vUp.y * pushAmt * 0.65,
            vFront.z * pushAmt * 0.85 + vUp.z * pushAmt * 0.65
          );
          vBladeTgt.addInPlaceFromFloats(vFront.x * 0.14 + vUp.x * 0.08, vFront.y * 0.14 + vUp.y * 0.08, vFront.z * 0.14 + vUp.z * 0.08).normalize();
        }
      }

      computeSwordAndRightHand(vGuardTgt, vBladeTgt, vEdgeTgt, handScale, rightHiltSpin, rightHiltTilt, vHandTgtR, qHandWR, qSwordW);
      vHandTgtR.subtractToRef(vShR, vForeDir);
      if (vForeDir.lengthSquared() > 1e-6) {
        vForeDir.normalize();
        computeNaturalRightHiltGrip(vForeDir, qSwordW, gripPair);
        rightHiltSpin = gripPair.spin;
        rightHiltTilt = gripPair.tilt;
        computeSwordAndRightHand(vGuardTgt, vBladeTgt, vEdgeTgt, handScale, rightHiltSpin, rightHiltTilt, vHandTgtR, qHandWR, qSwordW);
      }

      if (!leftArmGrapple) {
        vBladeTgt.scaleToRef(-1, vSwordY).normalize();
        Vector3.RightReadOnly.rotateByQuaternionToRef(qSwordW, vSwordX).normalize();
        vPommelW.set(
          vGuardTgt.x + vSwordY.x * pommelFromGuardW,
          vGuardTgt.y + vSwordY.y * pommelFromGuardW,
          vGuardTgt.z + vSwordY.z * pommelFromGuardW
        );
        vPommelW.subtractToRef(vShL, vForeDir);
        if (vForeDir.lengthSquared() < 1e-6) vForeDir.copyFrom(vFront);
        else vForeDir.normalize();
        computeLeftHandOnPommel(vPommelW, vSwordY, vForeDir, vSwordX, handScale, vHandTgtL, qHandWL);

        vTmp3.copyFrom(vHandTgtL);
        if (pushPointOutRealMesh(vTmp3, 0.036 * bodyScale, vFront)) {
          vGuardTgt.addInPlaceFromFloats(vTmp3.x - vHandTgtL.x, vTmp3.y - vHandTgtL.y, vTmp3.z - vHandTgtL.z);
        }
      }
      vTmp3.copyFrom(vHandTgtR);
      if (pushPointOutRealMesh(vTmp3, 0.036 * bodyScale, vFront)) {
        vGuardTgt.addInPlaceFromFloats(vTmp3.x - vHandTgtR.x, vTmp3.y - vHandTgtR.y, vTmp3.z - vHandTgtR.z);
      }

      if (!leftArmGrapple) {
        vHandTgtL.subtractToRef(vShL, vToHand);
        const distL = vToHand.length();
        if (distL > maxReachL && distL > 1e-5) {
          const pull = (distL - maxReachL) * 1.02;
          vGuardTgt.addInPlaceFromFloats(-(vToHand.x / distL) * pull, -(vToHand.y / distL) * pull, -(vToHand.z / distL) * pull);
        }
      }
      vHandTgtR.subtractToRef(vShR, vToHand);
      const distR = vToHand.length();
      if (distR > maxReachR && distR > 1e-5) {
        const pull = (distR - maxReachR) * 1.02;
        vGuardTgt.addInPlaceFromFloats(-(vToHand.x / distR) * pull, -(vToHand.y / distR) * pull, -(vToHand.z / distR) * pull);
      }
      // After clamping vGuardTgt into arm reach, re-aim vBladeTgt toward the 3D steel contact point
      // while strictly keeping blade & guard clear of real-mesh torso/head!
      if (hasExactContact) {
        bp.contactTarget.subtractToRef(vGuardTgt, vTmp);
        const dC = vTmp.length();
        if (dC > 0.12 && dC < bladeLenWorld * 1.30) {
          vTmp.scaleInPlace(1 / dC);
          if (Vector3.Dot(vTmp, vFront) > 0.05) {
            vBladeTgt.copyFrom(vTmp);
          }
        }
        vBladeTipChk.set(
          vGuardTgt.x + vBladeTgt.x * bladeLenWorld,
          vGuardTgt.y + vBladeTgt.y * bladeLenWorld,
          vGuardTgt.z + vBladeTgt.z * bladeLenWorld
        );
        const boundBladeClear = segmentBodyClearance(vGuardTgt, vBladeTipChk, true);
        if (boundBladeClear < 0.032 * bodyScale) {
          const bPush = 0.044 * bodyScale - boundBladeClear;
          vGuardTgt.addInPlaceFromFloats(
            vFront.x * bPush * 0.90 + vUp.x * bPush * 0.55,
            vFront.y * bPush * 0.90 + vUp.y * bPush * 0.55,
            vFront.z * bPush * 0.90 + vUp.z * bPush * 0.55
          );
          vBladeTgt.addInPlaceFromFloats(vFront.x * 0.28 + vUp.x * 0.14, vFront.y * 0.28 + vUp.y * 0.14, vFront.z * 0.28 + vUp.z * 0.14).normalize();
        }
        if (!ls.activeCut || tr.arcStyle === 'behind_head' || tr.arcStyle === 'behind_head_behead' || tr.arcStyle === 'circle_feint' || tr.arcStyle === 'spin_cleave') {
      sanitizeEdgeToRightForearm(vGuardTgt, vBladeTgt, vEdgeTgt, vShR);
    }
      }
    }

    if (useClipRun) {
      // Lift & project elbows forward-outward clear of Run_03's pitched chest/head!
      vPoleR.addInPlaceFromFloats(vFront.x * 0.72 + vUp.x * 0.25 + vRight.x * 0.20, vFront.y * 0.72 + vUp.y * 0.25 + vRight.y * 0.20, vFront.z * 0.72 + vUp.z * 0.25 + vRight.z * 0.20).normalize();
      vPoleL.addInPlaceFromFloats(vFront.x * 0.72 + vUp.x * 0.25 + vLeft.x * 0.20, vFront.y * 0.72 + vUp.y * 0.25 + vLeft.y * 0.20, vFront.z * 0.72 + vUp.z * 0.25 + vLeft.z * 0.20).normalize();
    }
    const elbMargin = (useClipRun ? 0.125 : (hasExactContact ? 0.095 : 0.068)) * bodyScale;

    // 7. SOLVE RIGHT ARM + FOREARM ANTI-CLIPPING GUARD
    computeSwordAndRightHand(vGuardTgt, vBladeTgt, vEdgeTgt, handScale, rightHiltSpin, rightHiltTilt, vHandTgtR, qHandWR, qSwordW);
    reachRight(w, elbMargin);
    for (let rPass = 0; rPass < 2; rPass++) {
      // Forearm-segment real-mesh chest/head clearance check: if midpoint of right forearm skims torso/head,
      // swing elbow pole outward/forward and nudge guard cleanly clear!
      vForeA.copyFrom(vElbR);
      vForeB.copyFrom(vHaR);
      vForeMidA.set(lerp(vForeA.x, vForeB.x, 0.10), lerp(vForeA.y, vForeB.y, 0.10), lerp(vForeA.z, vForeB.z, 0.10));
      const rForeClr = segmentBodyClearance(vForeMidA, vForeB, false);
      if (rForeClr < 0.012 * bodyScale) {
        const deficit = 0.022 * bodyScale - rForeClr;
        vPoleR.addInPlaceFromFloats(
          vRight.x * 0.45 + vFront.x * 0.45,
          vRight.y * 0.45 + vFront.y * 0.45,
          vRight.z * 0.45 + vFront.z * 0.45
        ).normalize();
        vGuardTgt.addInPlaceFromFloats(vFront.x * deficit * 0.9, vFront.y * deficit * 0.9, vFront.z * deficit * 0.9);
      }
      // During non-cutting transitions / deflects / heavy binds, verify vEdgeTgt against the ACTUAL solved
      // right forearm (rFore -> rHand) so right wrist NEVER bends >60 deg against a bent elbow!
      // During activeCut, allow full sharp-edge alignment up to 90 deg from forearm, only gently protecting
      // against >95 deg anatomical hyper-bend!
      if (((!ls.activeCut || tr.arcStyle === 'behind_head' || tr.arcStyle === 'behind_head_behead' || tr.arcStyle === 'circle_feint' || tr.arcStyle === 'execute_neck') && ls.mode !== 'lever_hold') || hasExactContact) {
        sanitizeEdgeToRightForearm(vForeB, vBladeTgt, vEdgeTgt, vForeA);
      } else if (ls.activeCut) {
        // Soft guard during active cuts: keeps avgEdgeDot >= 0.88 while capping extreme wrist spikes!
        const eb = Vector3.Dot(vEdgeTgt, vBladeTgt);
        vEPerp.set(vEdgeTgt.x - vBladeTgt.x * eb, vEdgeTgt.y - vBladeTgt.y * eb, vEdgeTgt.z - vBladeTgt.z * eb);
        vForeB.subtractToRef(vForeA, vTmp);
        if (vEPerp.lengthSquared() > 1e-6 && vTmp.lengthSquared() > 1e-6) {
          vEPerp.normalize(); vTmp.normalize();
          const rb = Vector3.Dot(vTmp, vBladeTgt);
          vRPerp.set(vTmp.x - vBladeTgt.x * rb, vTmp.y - vBladeTgt.y * rb, vTmp.z - vBladeTgt.z * rb);
          const rl = vRPerp.length();
          if (rl > 0.22) {
            vRPerp.scaleInPlace(1 / rl);
            const cx = Vector3.Dot(vEPerp, vRPerp);
            if (cx < 0.05) {
              const pull = (0.05 - cx) * 0.85 * smooth(clamp01((rl - 0.22) / 0.25));
              vEdgeTgt.set(vEPerp.x + vRPerp.x * pull, vEPerp.y + vRPerp.y * pull, vEPerp.z + vRPerp.z * pull);
              const eb2 = Vector3.Dot(vEdgeTgt, vBladeTgt);
              vEdgeTgt.addInPlaceFromFloats(-vBladeTgt.x * eb2, -vBladeTgt.y * eb2, -vBladeTgt.z * eb2);
              if (vEdgeTgt.lengthSquared() > 1e-6) vEdgeTgt.normalize();
            }
          }
        }
      }
      vHaR.subtractToRef(vElbR, vForeDir);
      if (vForeDir.lengthSquared() > 1e-6) {
        vForeDir.normalize();
        computeSwordAndRightHand(vGuardTgt, vBladeTgt, vEdgeTgt, handScale, rightHiltSpin, rightHiltTilt, vHandTgtR, qHandWR, qSwordW);
        computeNaturalRightHiltGrip(vForeDir, qSwordW, gripPair);
        rightHiltSpin = gripPair.spin;
        rightHiltTilt = gripPair.tilt;
        computeSwordAndRightHand(vGuardTgt, vBladeTgt, vEdgeTgt, handScale, rightHiltSpin, rightHiltTilt, vHandTgtR, qHandWR, qSwordW);
        vHandTgtR.subtractToRef(vShR, vToHand);
        const dR2 = vToHand.length();
        if (dR2 > maxReachR && dR2 > 1e-5) {
          const pull = (dR2 - maxReachR) * 1.04;
          vGuardTgt.addInPlaceFromFloats(-(vToHand.x / dR2) * pull, -(vToHand.y / dR2) * pull, -(vToHand.z / dR2) * pull);
          pushPointOutRealMesh(vGuardTgt, 0.056 * bodyScale, vFront);
          computeSwordAndRightHand(vGuardTgt, vBladeTgt, vEdgeTgt, handScale, rightHiltSpin, rightHiltTilt, vHandTgtR, qHandWR, qSwordW);
        }
        reachRight(w, elbMargin);
      }
    }
    // Final convergence pass (pole frozen) -> 0.0mm grip err & exact post-IK wrist alignment!
    vHaR.subtractToRef(vElbR, vForeDir);
    if (vForeDir.lengthSquared() > 1e-6) {
      vForeDir.normalize();
      computeNaturalRightHiltGrip(vForeDir, qSwordW, gripPair);
      rightHiltSpin = gripPair.spin;
      rightHiltTilt = gripPair.tilt;
      computeSwordAndRightHand(vGuardTgt, vBladeTgt, vEdgeTgt, handScale, rightHiltSpin, rightHiltTilt, vHandTgtR, qHandWR, qSwordW);
      reachRight(w, elbMargin);
    }
    if (!light) { applyArmHandWithForearmTwist(rFore, rHand, qHandWR, w, 0.85); syncSwordInHandSpin(rightHiltSpin, rightHiltTilt); }

    // 8. SOLVE LEFT ARM: either FREE KNEE-HOOK WRAP (while left shoulder rams opponent's belly!) OR welded to live pommel!
    if (leftArmGrapple) {
      // As LEFT SHOULDER rams straight into opponent's belly (y ~ 0.88m, z ~ +0.60m), FREE LEFT HAND
      // dives down around opponent's KNEE (y ~ 0.45m), wraps behind it, then pulls it BACK & UP to flip them!
      const wp = clamp01(ls.phase);
      let gU = -0.18, gF = 0.46, gR = -0.16;
      if (wp < 0.20) {
        const u = smooth((wp - 0.04) / 0.16);
        gU = lerp(0.18, -0.18, u);  // Drop straight down to opponent's knee height (~0.45m off floor)!
        gF = lerp(0.36, 0.50, u);
        gR = lerp(-0.18, -0.20, u); // Reach outside opponent's knee as shoulder drives into belly!
      } else if (wp < 0.36) {
        const u = smooth((wp - 0.20) / 0.16);
        gU = lerp(-0.18, -0.16, u); // Clamp firmly behind opponent's knee (~0.45m off floor)!
        gF = lerp(0.50, 0.42, u);
        gR = lerp(-0.20, 0.10, u);  // Wrap inward behind opponent's knee!
      } else if (wp < 0.74) {
        const u = strikeEase((wp - 0.36) / 0.38);
        gU = lerp(-0.16, 0.26, u);  // Yank/scoop the hooked knee BACK & UP while shoulder drives belly forward!
        gF = lerp(0.42, 0.28, u);
        gR = lerp(0.10, 0.22, u);
      } else {
        const u = smooth((wp - 0.74) / 0.12);
        gU = lerp(0.26, 0.24, u);
        gF = lerp(0.28, 0.28, u);
        gR = lerp(0.22, 0.06, u);
      }
      // Anchor relative to actual lowered hips so deep shoulder-drive crouch reaches true knee height (~0.45m)!
      hips.computeWorldMatrix(walkUp);
      vTmp.copyFrom(hips.getAbsolutePosition());
      setBodyOffset(vHandTgtL, vTmp, gU * bodyScale, gF * bodyScale, gR * bodyScale);
      // Smoothly blend out of live pommel on p=0.04..0.14 so releasing the hilt never snaps or pierces!
      if (wp < 0.14 && swordNode) {
        swordNode.computeWorldMatrix(walkUp);
        Vector3.TransformCoordinatesFromFloatsToRef(0, LEFT_POMMEL_GRIP_Y, 0, swordNode.getWorldMatrix(), vPommelW);
        const rel = smooth((wp - 0.04) / 0.10);
        vHandTgtL.set(
          lerp(vPommelW.x, vHandTgtL.x, rel),
          lerp(vPommelW.y, vHandTgtL.y, rel),
          lerp(vPommelW.z, vHandTgtL.z, rel)
        );
      }
      pushPointOutRealMesh(vHandTgtL, 0.058 * bodyScale, vFront);
      lArm.computeWorldMatrix(walkUp);
      vHandTgtL.subtractToRef(lArm.getAbsolutePosition(), vToHand);
      const dGL = vToHand.length();
      if (dGL > maxReachL && dGL > 1e-5) {
        const sc = maxReachL / dGL;
        vHandTgtL.set(
          lArm.getAbsolutePosition().x + vToHand.x * sc,
          lArm.getAbsolutePosition().y + vToHand.y * sc,
          lArm.getAbsolutePosition().z + vToHand.z * sc
        );
      }
      setBodyDir(vPoleL, 0.08, 0.56, -0.82);
      solveArmIK(leftArmChain, vHandTgtL, vPoleL, armOptions(w, 0.015 * bodyScale, elbMargin));
    } else if (!context.oneHanded || light || !human) {// a shield on that arm stays where the shield is (it went into her chest by 5 to 8 cm); the sword goes where it went (light: no joint is touched)
      if (swordNode && !light) {
        swordNode.computeWorldMatrix(walkUp);
        const sm = swordNode.getWorldMatrix();
        Vector3.TransformCoordinatesFromFloatsToRef(0, LEFT_POMMEL_GRIP_Y, 0, sm, vPommelW);
        Vector3.TransformNormalToRef(Vector3.UpReadOnly, sm, vSwordY).normalize();
        Vector3.TransformNormalToRef(Vector3.RightReadOnly, sm, vSwordX).normalize();
      } else {
        pommelFromGuard(pommelFromGuardW);
      }
      lArm.computeWorldMatrix(walkUp);
      vPommelW.subtractToRef(light ? vShL : lArm.getAbsolutePosition(), vForeDir);
      if (vForeDir.lengthSquared() < 1e-6) vForeDir.copyFrom(vFront);
      else vForeDir.normalize();
      computeLeftHandOnPommel(vPommelW, vSwordY, vForeDir, vSwordX, handScale, vHandTgtL, qHandWL);
      reachLeft(w, elbMargin);
      // Converge left forearm, wrist grip, chest-segment clearance & arm-vs-arm crossing separation!
      // Passes 0..1 resolve chest clearance & arm-vs-arm crossing; passes 2..3 keep vPoleL FROZEN
      // so (vForeDir -> qHandWL -> vHandTgtL -> solveArmIK) converges quadratically to <1mm grip AND <35 deg wrist!
      // (the left arm itself is laid by humanArms(); what these passes still settle is how far the sword gives way to it)
      const leftPasses = human && swordNode.parent === rHand ? 2 : 4;
      for (let lPass = 0; lPass < leftPasses; lPass++) {
        if (lPass < 2) {
          vForeA.copyFrom(vElbL);
          vForeB.copyFrom(vHaL);
          vForeMidA.set(lerp(vForeA.x, vForeB.x, 0.10), lerp(vForeA.y, vForeB.y, 0.10), lerp(vForeA.z, vForeB.z, 0.10));
          const lForeClr = segmentBodyClearance(vForeMidA, vForeB, false);
          if (lForeClr < 0.012 * bodyScale) {
            vPoleL.addInPlaceFromFloats(
              vFront.x * 0.65 + vLeft.x * 0.40 - vUp.x * 0.22,
              vFront.y * 0.65 + vLeft.y * 0.40 - vUp.y * 0.22,
              vFront.z * 0.65 + vLeft.z * 0.40 - vUp.z * 0.22
            ).normalize();
            if (lForeClr < 0.008 * bodyScale) {
              const def = Math.min(0.068 * bodyScale, (0.018 * bodyScale - lForeClr) * 1.25);
              vGuardTgt.addInPlaceFromFloats(
                vFront.x * def + vLeft.x * def * 0.30,
                vFront.y * def + vLeft.y * def * 0.30,
                vFront.z * def + vLeft.z * def * 0.30
              );
              computeSwordAndRightHand(vGuardTgt, vBladeTgt, vEdgeTgt, handScale, rightHiltSpin, rightHiltTilt, vHandTgtR, qHandWR, qSwordW);
              vHandTgtR.subtractToRef(vShR, vToHand);
              const dRC = vToHand.length();
              if (dRC > maxReachR && dRC > 1e-5) {
                const pull = (dRC - maxReachR) * 1.02;
                vGuardTgt.addInPlaceFromFloats(-(vToHand.x / dRC) * pull, -(vToHand.y / dRC) * pull, -(vToHand.z / dRC) * pull);
                computeSwordAndRightHand(vGuardTgt, vBladeTgt, vEdgeTgt, handScale, rightHiltSpin, rightHiltTilt, vHandTgtR, qHandWR, qSwordW);
              }
              reachRight(w, elbMargin);
              if (!light) { applyArmHandWithForearmTwist(rFore, rHand, qHandWR, w, 0.85); syncSwordInHandSpin(rightHiltSpin, rightHiltTilt); }
              if (light) pommelFromGuard(pommelFromGuardW);
              else if (swordNode) {
                swordNode.computeWorldMatrix(walkUp);
                const sm2 = swordNode.getWorldMatrix();
                Vector3.TransformCoordinatesFromFloatsToRef(0, LEFT_POMMEL_GRIP_Y, 0, sm2, vPommelW);
                Vector3.TransformNormalToRef(Vector3.UpReadOnly, sm2, vSwordY).normalize();
                Vector3.TransformNormalToRef(Vector3.RightReadOnly, sm2, vSwordX).normalize();
              }
            }
          }
          // Prevent forearm-through-forearm clipping in crossed guards (e.g. Right Ochs / Krumphau / heavy bind):
          // drop left elbow cleanly beneath & outward of right forearm!
          vForeMidB.set(lerp(vForeA.x, vForeB.x, 0.72), lerp(vForeA.y, vForeB.y, 0.72), lerp(vForeA.z, vForeB.z, 0.72));
          vTmp.copyFrom(vElbR);
          vTmp2.copyFrom(vHaR);
          vTmp3.set(lerp(vTmp.x, vTmp2.x, 0.72), lerp(vTmp.y, vTmp2.y, 0.72), lerp(vTmp.z, vTmp2.z, 0.72));
          if (segmentToSegmentDistance(vForeA, vForeMidB, vTmp, vTmp3) < 0.078 * bodyScale) {
            vPoleL.addInPlaceFromFloats(
              -vUp.x * 0.95 + vFront.x * 0.35 + vLeft.x * 0.72,
              -vUp.y * 0.95 + vFront.y * 0.35 + vLeft.y * 0.72,
              -vUp.z * 0.95 + vFront.z * 0.35 + vLeft.z * 0.72
            ).normalize();
          }
        }
        // Use fixed `vPommelW - lFore` (NOT oscillating `lHand - lFore`!) so the wrist-to-palm offset
        // NEVER enters a 2-cycle UP<->DOWN fixed-point oscillation!
        vPommelW.subtractToRef(vElbL, vForeDir);
        if (vForeDir.lengthSquared() > 1e-6) {
          vForeDir.normalize();
          computeLeftHandOnPommel(vPommelW, vSwordY, vForeDir, vSwordX, handScale, vHandTgtL, qHandWL);
          reachLeft(w, elbMargin);
        }
      }
      if (leftPasses > 2) applyArmHandWithForearmTwist(lFore, lHand, qHandWL, w, 0.85);
    }

    // (steel on steel says where the blade is: in a bind the rest gives way, within some frames)
    const pulled = !bp ? 0 : bp.active ? 1 : Math.min(1, ((bp.guardPull?.length() ?? 0) + (bp.tipPull?.length() ?? 0)) * 30);
    bound += clamp(pulled - bound, -0.12, 0.25);
    rests = own ? Math.min(1, sCur.leaves + sCur.sinks) * (1 - bound) : 0; gentle = own && !(moves && LATER.test(tr.arcStyle) && !GUARDS[ls.fromGuard]?.rest);
    if (own) layBlade(sCur.leaves * (1 - bound), sCur.sinks * (1 - bound), w);
    { vGuardTgt.subtractToRef(hips.getAbsolutePosition(), vTmp); vWas.set(Vector3.Dot(vTmp, vUp), Vector3.Dot(vTmp, vFront), Vector3.Dot(vTmp, vRight)); vWasTip.set(Vector3.Dot(vBladeTgt, vUp), Vector3.Dot(vBladeTgt, vFront), Vector3.Dot(vBladeTgt, vRight)); hasWas = true; }
    if (later) {
      // Knees bend as knees do, the feet lie as feet lie; last, so that the sword is where it was.
      lTargetAnkleY += layLeg(0, leftLegChain, vFootTgtL, vKneePoleL, vFootDirL); rTargetAnkleY += layLeg(1, rightLegChain, vFootTgtR, vKneePoleR, vFootDirR);
      human.settle.keep(!walkUp); human.settle.apply(w, KNEES_ONLY); standFoot(human.feet[0], vFootDirL, w); standFoot(human.feet[1], vFootDirR, w);
    }
    if (human && context.deterministic) { human.right.solver.forget(); human.left.solver.forget(); human.leftHold = 1; settled = true; }
    if (human && swordNode.parent === rHand) humanArms(ls, w, handScale, bodyScale, !leftArmGrapple && !context.oneHanded, useClipRun, leftArmGrapple);

    // 9. EXACT POST-SOLVE QUANTITATIVE TELEMETRY
    rHand.computeWorldMatrix(walkUp);
    lHand.computeWorldMatrix(walkUp);
    rFore.computeWorldMatrix(walkUp);
    lFore.computeWorldMatrix(walkUp);
    if (swordNode) {
      swordNode.computeWorldMatrix(walkUp);
      const sm = swordNode.getWorldMatrix();
      Vector3.TransformCoordinatesFromFloatsToRef(0, BLADE_GUARD_LOCAL_Y, 0, sm, metrics.guardWorld);
      Vector3.TransformCoordinatesFromFloatsToRef(0, BLADE_TIP_LOCAL_Y, 0, sm, metrics.tipWorld);
      Vector3.TransformNormalToRef(Vector3.RightReadOnly, sm, metrics.bladeEdgeWorld);
      metrics.bladeEdgeWorld.normalize();
      vShown.set(Vector3.Dot(metrics.bladeEdgeWorld, vUp), Vector3.Dot(metrics.bladeEdgeWorld, vFront), Vector3.Dot(metrics.bladeEdgeWorld, vRight)); hasShown = true;
      metrics.leftTargetWorld.copyFrom(vHandTgtL);
      metrics.leftGripErrMm = Vector3.Distance(lHand.getAbsolutePosition(), vHandTgtL) * 1000;
    } else {
      metrics.leftGripErrMm = 0;
    }
    metrics.rightTargetWorld.copyFrom(vHandTgtR);
    metrics.rightGripErrMm = Vector3.Distance(rHand.getAbsolutePosition(), vHandTgtR) * 1000;
    metrics.rightWristDeg = measureTrueWristBendDeg(rFore, rHand, rMid1);
    metrics.leftWristDeg = measureTrueWristBendDeg(lFore, lHand, lMid1);
    metrics.edgeAlignDot = tipVelValid ? edgeSign * Vector3.Dot(metrics.bladeEdgeWorld, vTipVel) : 1;

    const bladeD = clearance.segmentSignedDistance(metrics.guardWorld, metrics.tipWorld, WITH_THIGHS);
    const rHandD = clearance.signedDistance(rHand.getAbsolutePosition());
    const lHandD = clearance.signedDistance(lHand.getAbsolutePosition());
    const rElbD = clearance.signedDistance(rFore.getAbsolutePosition());
    const lElbD = clearance.signedDistance(lFore.getAbsolutePosition());
    metrics.minBodyClearanceMm = Math.min(bladeD, rHandD, lHandD, rElbD, lElbD) * 1000;

    if (!useClipRun && lFoot) {
      lFoot.computeWorldMatrix(walkUp);
      metrics.leftFootGroundErrMm = Math.abs(lFoot.getAbsolutePosition().y - lTargetAnkleY) * 1000;
    } else {
      metrics.leftFootGroundErrMm = 0;
    }
    if (!useClipRun && rFoot) {
      rFoot.computeWorldMatrix(walkUp);
      metrics.rightFootGroundErrMm = Math.abs(rFoot.getAbsolutePosition().y - rTargetAnkleY) * 1000;
    } else {
      metrics.rightFootGroundErrMm = 0;
    }
    if ((hasAnkles = !useClipRun && !!lFoot && !!rFoot)) { ankles[0] = lFoot.absolutePosition.x; ankles[1] = lFoot.absolutePosition.z; ankles[2] = rFoot.absolutePosition.x; ankles[3] = rFoot.absolutePosition.z; ankles[4] = lFoot.absolutePosition.y; ankles[5] = rFoot.absolutePosition.y; }

    metrics.active = true;
    return true;
  }
  // Where both ankles are on the ground, [left x, z, right x, z]: as they were laid last, or as the clip has them (tap-cuts.js: a foot that stands stays there).
  const ankles = new Float64Array(6); let hasAnkles = false;
  function anklesNow(out) {
    if (!hasAnkles && lFoot && rFoot) { for (let i = 0; i < 2; i++) { const foot = i ? rFoot : lFoot; foot.computeWorldMatrix(true); ankles[i * 2] = foot.absolutePosition.x; ankles[i * 2 + 1] = foot.absolutePosition.z; ankles[4 + i] = foot.absolutePosition.y; } }
    for (let i = 0; i < out.length; i++) out[i] = ankles[i]; return out;
  }

  function setShieldMode(next) {
    if (next !== 'none' && next !== 'back' && next !== 'forearm') return;
    shieldMode = next;
    applyShieldMode(metrics.active);
  }

  function setSwordScale(mul) {
    swordScaleMul = clamp(Number(mul) || 1.0, 0.85, 1.35);
    refreshSwordScaleOffsets();
  }

  function dispose() {
    restore();
    if (swordNode && swordHome) swordNode.scaling.copyFrom(swordHome.scale);
    if (shieldNode && shieldHome) {
      shieldNode.parent = shieldHome.parent;
      shieldNode.position.copyFrom(shieldHome.pos);
      ensureQuat(shieldNode).copyFrom(shieldHome.rot);
      shieldNode.scaling.copyFrom(shieldHome.scale);
      shieldNode.setEnabled(true);
    }
    for (let i = 0; i < shieldParts.length; i++) shieldParts[i].setEnabled(true);
    backShieldSocket?.dispose();
    forearmShieldSocket?.dispose();
  }

  return {
    apply,
    restore,
    setShieldMode,
    setSwordScale,
    dispose,
    get shieldMode() { return shieldMode; },
    get swordScale() { return swordScaleMul; },
    get bodyScale() { return lastBodyScale; },
    get metrics() { return metrics; },
    get arms() { return human; },
    anklesNow,
  };
}
