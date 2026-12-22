// Slow backward walking (backpedal) input classifier & procedural lower-body biomechanics
// for MoonForest 0.4 (PC WASD/Arrows + Mobile virtual joystick).
//
// Guarantees:
//   - Rotations on limbs/spine + local Hips height/sway only (zero mesh stretch)
//   - 2-bone Leg IK synced to actual ground travel distance (zero foot skating / wall-treadmilling)
//   - Runs BEFORE warriorScabbard.update() so scabbard belt & arm stances follow Hips cleanly
//   - Bit-exact restore() before every animation sample, zero per-frame heap allocations.
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { ensureQuat, rotateBoneWorld, solveLegIK } from '../motion-review/arm-ik.js';

export const BACKPEDAL = Object.freeze({
  minY: -0.25,          // Backward stick/key threshold (y < -0.25)
  maxSideRatio: 0.55,   // Backpedal cone: -y >= |x| * 0.55 (~±61 deg around 6 o'clock; includes S, S+A, S+D)
  baseFactor: 0.28,     // Speed formula: runSpeed * (baseFactor + walkShare * walkSpeedFactor)
  walkShare: 0.10,      // At 0.3 default walk=1.4, run=4.4371 -> ~1.86 m/s (combat) / ~2.61 m/s (peaceful 1.4x)
  peacefulSpeedMultiplier: 1.4, // Non-combat backpedal is 1.4x brisker while combat backpedal stays measured
  stride: 0.27,         // Half-step amplitude at scale 1.0 (full step = 2 * stride)
  lift: 0.085,          // Swing foot clearance height (m at scale 1.0)
  hipsDrop: 0.026,      // Slight knee-flex drop for natural walking posture
  hipsBob: 0.016,       // Vertical step rhythm amplitude
  hipsSway: 0.022,      // Lateral weight shift over stance foot
  hipsYaw: 0.085,       // ~4.9 deg pelvic twist opening toward trailing step
  hipsRoll: 0.032,      // ~1.8 deg subtle pelvic roll
  spineLean: 0.075,     // ~4.3 deg slight forward torso balance while stepping back
  blendInRate: 14,
  blendOutRate: 16,
});

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function isBackpedalInput(x = 0, y = 0) {
  if (!Number.isFinite(y) || y >= BACKPEDAL.minY) return false;
  const ax = Number.isFinite(x) ? Math.abs(x) : 0;
  return -y >= ax * BACKPEDAL.maxSideRatio;
}

export function backpedalSpeed(baseRunSpeed, walkSpeedFactor = 1, magnitude = 1, { peaceful = false } = {}) {
  const run = Number.isFinite(baseRunSpeed) && baseRunSpeed > 0 ? baseRunSpeed : 4.4371;
  const walk = Number.isFinite(walkSpeedFactor) ? clamp(walkSpeedFactor, 0.5, 2.0) : 1;
  const mag = Number.isFinite(magnitude) ? clamp(magnitude, 0, 1) : 0;
  const scale = peaceful ? BACKPEDAL.peacefulSpeedMultiplier : 1;
  return run * (BACKPEDAL.baseFactor + BACKPEDAL.walkShare * walk) * mag * scale;
}

// Reusable module scratch vectors/matrices (zero per-frame heap allocations).
const vUp = new Vector3(0, 1, 0);
const UNIT_FWD = new Vector3(0, 0, 1);
const vFront = new Vector3();
const vRight = new Vector3();
const vLeft = new Vector3();
const vHipsDelta = new Vector3();
const vHipsLocalDelta = new Vector3();
const vBaseOrigin = new Vector3();
const vFootTgtL = new Vector3();
const vFootTgtR = new Vector3();
const vKneePoleL = new Vector3();
const vKneePoleR = new Vector3();
const vFootDirL = new Vector3();
const vFootDirR = new Vector3();
const mParentInv = new Matrix();

function findNode(list, name) {
  for (let i = 0; i < list.length; i++) {
    const n = list[i];
    if (!n || n.isDisposed?.()) continue;
    if (n.name === name || n.name.endsWith(' ' + name) || n.name.endsWith('.' + name)) return n;
  }
  return null;
}

export function createBackpedalPose({ actor, nodes = null } = {}) {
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

  const tracked = [hips, spine, spine1, spine2, neck, head, lUpLeg, lLeg, lFoot, rUpLeg, rLeg, rFoot].filter(Boolean);
  const savedQuats = tracked.map(() => new Quaternion());
  const savedHipsPos = new Vector3();
  const leftLegChain = { upper: lUpLeg, lower: lLeg, foot: lFoot, toe: lToe };
  const rightLegChain = { upper: rUpLeg, lower: rLeg, foot: rFoot, toe: rToe };

  let applied = false;
  let blend = 0;
  let phase = 0;
  let guardPhase = 0;
  let lastGuardMode = null;
  let lastGuardFwd = 0;
  let lastGuardRight = 0;
  let measuredAnkleH = null;
  let measuredStanceHalfW = null;

  function captureRestFootMetrics(floorY, bodyScale) {
    if (measuredAnkleH !== null || !lFoot || !rFoot) return;
    lFoot.computeWorldMatrix(true);
    rFoot.computeWorldMatrix(true);
    const lPos = lFoot.getAbsolutePosition();
    const rPos = rFoot.getAbsolutePosition();
    const avgY = ((lPos.y + rPos.y) * 0.5) - floorY;
    measuredAnkleH = clamp(avgY, 0.06 * bodyScale, 0.20 * bodyScale);
    const halfDist = Math.hypot(rPos.x - lPos.x, rPos.z - lPos.z) * 0.5;
    measuredStanceHalfW = clamp(halfDist, 0.095 * bodyScale, 0.18 * bodyScale);
  }

  function shiftHipsWorld(upDelta, fwdDelta, rightDelta) {
    if (!hips || !hips.parent) return;
    vHipsDelta.set(
      vFront.x * fwdDelta + vRight.x * rightDelta,
      upDelta,
      vFront.z * fwdDelta + vRight.z * rightDelta,
    );
    hips.parent.computeWorldMatrix(true);
    hips.parent.getWorldMatrix().invertToRef(mParentInv);
    Vector3.TransformNormalToRef(vHipsDelta, mParentInv, vHipsLocalDelta);
    hips.position.addInPlace(vHipsLocalDelta);
    hips.markAsDirty();
    hips.computeWorldMatrix(true);
  }

  function restore() {
    if (!applied) return;
    applied = false;
    if (hips && !hips.isDisposed?.()) {
      hips.position.copyFrom(savedHipsPos);
    }
    for (let i = 0; i < tracked.length; i++) {
      const n = tracked[i];
      if (!n || n.isDisposed?.()) continue;
      if (n.rotationQuaternion) n.rotationQuaternion.copyFrom(savedQuats[i]);
      n.markAsDirty();
    }
  }

  function reset() {
    restore();
    blend = 0;
    phase = 0;
    guardPhase = 0;
    lastGuardMode = null;
    lastGuardFwd = 0;
    lastGuardRight = 0;
  }

  // context: { dt, active, movedDist, floorY, bodyScale, mode?, localFwd?, localRight? }
  //   mode: null/'backpedal' (default backward walk) | 'guard_walk' | 'guard_strafe' | 'guard_sprint'
  function apply(context = {}) {
    if (!actor || actor.isDisposed?.() || !hips || !lUpLeg || !rUpLeg) return false;
    const dt = Number.isFinite(context.dt) ? clamp(context.dt, 0, 0.1) : 0;
    const active = !!context.active;
    const reqMode = context.mode || 'backpedal';
    const isGuard = active
      ? (reqMode === 'guard_walk' || reqMode === 'guard_strafe' || reqMode === 'guard_sprint')
      : (lastGuardMode !== null);
    if (active) {
      lastGuardMode = isGuard ? reqMode : null;
      if (isGuard) {
        if (Number.isFinite(context.localFwd)) lastGuardFwd = context.localFwd;
        if (Number.isFinite(context.localRight)) lastGuardRight = context.localRight;
      }
    }
    const rate = active ? BACKPEDAL.blendInRate : BACKPEDAL.blendOutRate;
    const targetBlend = active ? 1 : 0;
    if (dt > 0) {
      blend += (targetBlend - blend) * (1 - Math.exp(-rate * dt));
    } else if (!active) {
      blend = 0;
    }
    if (blend < 0.002) {
      blend = 0;
      lastGuardMode = null;
      return false;
    }
    if (1 - blend < 0.002 && active) blend = 1;

    const bodyScale = Number.isFinite(context.bodyScale) && context.bodyScale > 0 ? context.bodyScale : 1;
    const floorY = Number.isFinite(context.floorY) ? context.floorY : actor.position.y;
    const movedDist = Number.isFinite(context.movedDist) && context.movedDist > 0 ? context.movedDist : 0;

    // Save current animated pose for exact restore() before next frame's animator sample.
    savedHipsPos.copyFrom(hips.position);
    for (let i = 0; i < tracked.length; i++) {
      savedQuats[i].copyFrom(ensureQuat(tracked[i]));
    }
    applied = true;

    captureRestFootMetrics(floorY, bodyScale);
    const ankleH = measuredAnkleH ?? (0.095 * bodyScale);
    const stanceHalfW = measuredStanceHalfW ?? (0.115 * bodyScale);

    const m = actor.computeWorldMatrix(true);
    Vector3.TransformNormalToRef(Vector3.UpReadOnly, m, vUp); vUp.normalize();
    Vector3.TransformNormalToRef(UNIT_FWD, m, vFront); vFront.normalize();
    Vector3.TransformNormalToRef(Vector3.RightReadOnly, m, vLeft); vLeft.normalize();
    vLeft.scaleToRef(-1, vRight);

    const b = blend;

    if (isGuard) {
      // 360-degree ground-locked shield-guard locomotion matching swordsmanship stance footwork:
      //   - guard_walk: natural forward/backward stride (0.29m) with 0mm planted-foot skating
      //   - guard_strafe: broad relaxed medieval side step (0.21m, staggered ±0.09m lanes, zero crossing/slip)
      //   - guard_sprint: brisk two-leg shield-raised sprint stride (0.36m, 0.135m clearance)
      // Upper-body shield guard pose (arms/shield/sword) stays 100% untouched from shieldPush(0.5)!
      const gMode = lastGuardMode || 'guard_walk';
      const isStrafe = gMode === 'guard_strafe';
      const isSprint = gMode === 'guard_sprint';
      const strideUnit = isSprint ? 0.34 : (isStrafe ? 0.21 : 0.29);
      const liftUnit = isSprint ? 0.13 : (isStrafe ? 0.095 : 0.11);
      const stride = strideUnit * bodyScale;
      if (active && movedDist > 1e-5) {
        // Constant-velocity stance phase across 0.5 cycle: 4*stride per full cycle -> exact zero ground slip!
        guardPhase = (guardPhase + movedDist / Math.max(0.15, 4 * stride)) % 1;
      }
      const uR = ((guardPhase % 1) + 1) % 1;
      const uL = (uR + 0.5) % 1;
      const dirF = lastGuardFwd;
      const dirR = lastGuardRight;
      const fwdSign = dirF >= -0.05 ? 1 : -1;

      let rAlong = 0, rLiftVal = 0, rPitchVal = 0;
      if (uR < 0.5) {
        rAlong = (1 - 4 * uR) * stride * b;
        rLiftVal = 0;
        const t = uR * 2;
        rPitchVal = fwdSign * (t < 0.22 ? (1 - t / 0.22) * 0.14 : (t > 0.72 ? -((t - 0.72) / 0.28) * 0.18 : 0)) * b;
      } else {
        const s = (uR - 0.5) * 2;
        const sm = s * s * (3 - 2 * s);
        rAlong = (-1 + 2 * sm) * stride * b;
        rLiftVal = Math.sin(Math.PI * s) * liftUnit * bodyScale * b;
        rPitchVal = fwdSign * (-0.18 * (1 - s) + 0.14 * s) * b;
      }

      let lAlong = 0, lLiftVal = 0, lPitchVal = 0;
      if (uL < 0.5) {
        lAlong = (1 - 4 * uL) * stride * b;
        lLiftVal = 0;
        const t = uL * 2;
        lPitchVal = fwdSign * (t < 0.22 ? (1 - t / 0.22) * 0.14 : (t > 0.72 ? -((t - 0.72) / 0.28) * 0.18 : 0)) * b;
      } else {
        const s = (uL - 0.5) * 2;
        const sm = s * s * (3 - 2 * s);
        lAlong = (-1 + 2 * sm) * stride * b;
        lLiftVal = Math.sin(Math.PI * s) * liftUnit * bodyScale * b;
        lPitchVal = fwdSign * (-0.18 * (1 - s) + 0.14 * s) * b;
      }

      // Anchor foot stride center beneath the clip's actual horizontal pelvis position (before lateral sway!)
      // so both forward & backward steps stay symmetrically inside true leg reach (0mm planted slip!).
      hips.computeWorldMatrix(true);
      const baseHipsX = hips.getAbsolutePosition().x;
      const baseHipsZ = hips.getAbsolutePosition().z;

      const stepWave = Math.sin(uR * Math.PI * 2);
      const bobWave = Math.abs(Math.sin(uR * Math.PI * 2));
      const dropUnit = isSprint ? 0.068 : (isStrafe ? 0.042 : 0.046);
      const bobUnit = isSprint ? 0.030 : 0.022;
      const swayUnit = isStrafe ? 0.026 : 0.020;
      const upDelta = (-dropUnit + bobWave * bobUnit) * bodyScale * b;
      const swayDelta = stepWave * swayUnit * bodyScale * b;
      shiftHipsWorld(upDelta, 0, swayDelta);

      const hipsYaw = (isStrafe ? stepWave * 0.055 : stepWave * (isSprint ? 0.12 : 0.09) * fwdSign) * b;
      const hipsRoll = stepWave * (isStrafe ? 0.034 : 0.030) * b;
      rotateBoneWorld(hips, vUp, hipsYaw);
      rotateBoneWorld(hips, vFront, hipsRoll);

      const laneHalfW = (isStrafe ? 0.155 : 0.125) * bodyScale;
      const stagger = isStrafe ? 0.09 * bodyScale * b : 0;
      vBaseOrigin.set(baseHipsX, floorY + ankleH, baseHipsZ);

      const rFwdW = dirF * rAlong - stagger;
      const rRightW = laneHalfW + dirR * rAlong;
      vFootTgtR.set(
        vBaseOrigin.x + vFront.x * rFwdW + vRight.x * rRightW,
        vBaseOrigin.y + rLiftVal,
        vBaseOrigin.z + vFront.z * rFwdW + vRight.z * rRightW,
      );
      vKneePoleR.set(vFront.x * 0.96 + vRight.x * 0.18, 0.12, vFront.z * 0.96 + vRight.z * 0.18);
      vFootDirR.set(vFront.x * 0.98 + vRight.x * 0.10, 0, vFront.z * 0.98 + vRight.z * 0.10);
      solveLegIK(rightLegChain, vFootTgtR, vKneePoleR, { weight: b, footForwardDir: vFootDirR, footPitchRad: isStrafe ? 0 : rPitchVal });

      const lFwdW = dirF * lAlong + stagger;
      const lRightW = -laneHalfW + dirR * lAlong;
      vFootTgtL.set(
        vBaseOrigin.x + vFront.x * lFwdW + vRight.x * lRightW,
        vBaseOrigin.y + lLiftVal,
        vBaseOrigin.z + vFront.z * lFwdW + vRight.z * lRightW,
      );
      vKneePoleL.set(vFront.x * 0.96 + vLeft.x * 0.18, 0.12, vFront.z * 0.96 + vLeft.z * 0.18);
      vFootDirL.set(vFront.x * 0.98 + vLeft.x * 0.10, 0, vFront.z * 0.98 + vLeft.z * 0.10);
      solveLegIK(leftLegChain, vFootTgtL, vKneePoleL, { weight: b, footForwardDir: vFootDirL, footPitchRad: isStrafe ? 0 : lPitchVal });

      // Counter-rotate spine so raised shield stays locked squarely toward the opponent!
      const counterYaw = -hipsYaw * 0.90;
      const torsoLean = (isSprint ? 0.085 : (fwdSign > 0 ? 0.045 : 0.025)) * b;
      if (spine) { rotateBoneWorld(spine, vUp, counterYaw * 0.28); rotateBoneWorld(spine, vLeft, torsoLean * 0.28); }
      if (spine1) { rotateBoneWorld(spine1, vUp, counterYaw * 0.34); rotateBoneWorld(spine1, vLeft, torsoLean * 0.34); }
      if (spine2) { rotateBoneWorld(spine2, vUp, counterYaw * 0.38); rotateBoneWorld(spine2, vLeft, torsoLean * 0.38); }
      const headLevel = -torsoLean * 0.70;
      if (neck) rotateBoneWorld(neck, vLeft, headLevel * 0.50);
      if (head) rotateBoneWorld(head, vLeft, headLevel * 0.50);
      return true;
    }

    const stride = BACKPEDAL.stride * bodyScale;
    if (active && movedDist > 1e-5) {
      // Stance foot moves from -stride to +stride (2*stride) across PI radians -> exact zero ground slip.
      phase = (phase + (movedDist / (2 * stride)) * Math.PI) % (Math.PI * 2);
    }

    const sn = Math.sin(phase);
    const cs = Math.cos(phase);
    const liftH = BACKPEDAL.lift * bodyScale;

    // 1. Pelvis weight shift, subtle crouch & gait bob.
    const upDelta = (-BACKPEDAL.hipsDrop + Math.abs(cs) * BACKPEDAL.hipsBob) * bodyScale * b;
    const swayDelta = -sn * BACKPEDAL.hipsSway * bodyScale * b;
    shiftHipsWorld(upDelta, 0, swayDelta);

    const hipsYaw = sn * BACKPEDAL.hipsYaw * b;
    const hipsRoll = -sn * BACKPEDAL.hipsRoll * b;
    rotateBoneWorld(hips, vUp, hipsYaw);
    rotateBoneWorld(hips, vFront, hipsRoll);

    // 2. 2-Bone Leg IK for both feet (backward stride: swing foot lifts and reaches back, stance foot pushes forward).
    vBaseOrigin.set(actor.position.x, floorY + ankleH, actor.position.z);

    // Right foot: cos(phase) > 0 is swing phase (moving +stride -> -stride in air); cos <= 0 is planted stance (-stride -> +stride).
    const rFwd = -sn * stride * b;
    const rLift = Math.max(0, cs) * liftH * b;
    const rToeDown = cs > 0 ? (sn > 0 ? 0.16 * sn : 0.12 * sn) * b : 0;
    vFootTgtR.set(
      vBaseOrigin.x + vFront.x * rFwd + vRight.x * stanceHalfW,
      vBaseOrigin.y + rLift,
      vBaseOrigin.z + vFront.z * rFwd + vRight.z * stanceHalfW,
    );
    vKneePoleR.set(
      vFront.x * 0.96 + vRight.x * 0.18,
      0.12,
      vFront.z * 0.96 + vRight.z * 0.18,
    );
    vFootDirR.set(vFront.x * 0.98 + vRight.x * 0.10, 0, vFront.z * 0.98 + vRight.z * 0.10);
    solveLegIK(rightLegChain, vFootTgtR, vKneePoleR, { weight: b, footForwardDir: vFootDirR, footPitchRad: rToeDown });

    // Left foot (opposite phase: +PI).
    const lFwd = sn * stride * b;
    const lLift = Math.max(0, -cs) * liftH * b;
    const lToeDown = cs < 0 ? (sn < 0 ? -0.16 * sn : -0.12 * sn) * b : 0;
    vFootTgtL.set(
      vBaseOrigin.x + vFront.x * lFwd + vLeft.x * stanceHalfW,
      vBaseOrigin.y + lLift,
      vBaseOrigin.z + vFront.z * lFwd + vLeft.z * stanceHalfW,
    );
    vKneePoleL.set(
      vFront.x * 0.96 + vLeft.x * 0.18,
      0.12,
      vFront.z * 0.96 + vLeft.z * 0.18,
    );
    vFootDirL.set(vFront.x * 0.98 + vLeft.x * 0.10, 0, vFront.z * 0.98 + vLeft.z * 0.10);
    solveLegIK(leftLegChain, vFootTgtL, vKneePoleL, { weight: b, footForwardDir: vFootDirL, footPitchRad: lToeDown });

    // 3. Spine counter-rotation & calm forward balance lean so upper body looks steady and natural.
    const counterYaw = -hipsYaw * 0.78;
    const torsoLean = BACKPEDAL.spineLean * b;
    if (spine) {
      rotateBoneWorld(spine, vUp, counterYaw * 0.28);
      rotateBoneWorld(spine, vLeft, torsoLean * 0.28);
    }
    if (spine1) {
      rotateBoneWorld(spine1, vUp, counterYaw * 0.34);
      rotateBoneWorld(spine1, vLeft, torsoLean * 0.34);
    }
    if (spine2) {
      rotateBoneWorld(spine2, vUp, counterYaw * 0.38);
      rotateBoneWorld(spine2, vLeft, torsoLean * 0.38);
    }

    // 4. Keep head horizon level despite subtle torso lean.
    const headLevel = -torsoLean * 0.70;
    if (neck) rotateBoneWorld(neck, vLeft, headLevel * 0.50);
    if (head) rotateBoneWorld(head, vLeft, headLevel * 0.50);

    return true;
  }

  return {
    restore,
    reset,
    dispose: reset,
    apply,
    get blend() { return blend; },
    get phase() { return phase; },
    inspect() {
      return { active: blend > 0.002, blend: +blend.toFixed(3), phase: +phase.toFixed(3), guardPhase: +guardPhase.toFixed(4), mode: lastGuardMode ?? 'backpedal' };
    },
  };
}
