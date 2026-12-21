// Sharp-on-Sharp Medieval Longsword Blade Binding Physics ("Bite, Stick & Mutual Drag").
//
// Grounded in real HEMA sharp-blade mechanics:
//   - Unlike blunt feders that bounce/skid off each other, sharp steel edges bite into each other
//     on contact, creating a sticky bind where moving one blade physically DRAGS the opposing blade!
//   - Forte (strong near crossguard, t ~ 0.15..0.40) dominates Foible (weak near tip, t ~ 0.70..1.00):
//       * Whoever binds with their forte has higher leverage (`leverageP` vs `leverageR`),
//         dragging the opponent's blade & opening their guard when Winding (adjacent guard shift!).
//   - Players remain FREE to change guards while bound:
//       * Adjacent guard shift (`winden_drag` / `parry_shift`): keeps steel locked & drags the rival's sword!
//       * Behind-head Umschlagen (`breaksBind: true`, e.g. Left Ochs -> Right Ochs): rotates wrists & blade
//         cleanly AWAY from the stuck edge over/behind the head to strike the open opposite side!
//   - Zero per-frame heap allocations.

import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

// Scratch vectors (0-alloc)
const d1 = new Vector3(), d2 = new Vector3(), r = new Vector3();
const c1 = new Vector3(), c2 = new Vector3(), vDiff = new Vector3(), vMid = new Vector3();
const vDirP = new Vector3(), vDirR = new Vector3(), vCross = new Vector3(), vNormTmp = new Vector3();
const swPG = new Vector3(), swPT = new Vector3(), swRG = new Vector3(), swRT = new Vector3();
const swC1 = new Vector3(), swC2 = new Vector3();
const sweptOut = { hit: false, dist: 999, u: 1, t1: 0.5, t2: 0.5, contactPoint: new Vector3() };

// Continuous swept blade-vs-blade clash detector (5 substeps, 0-alloc).
// Catches fast swings that would otherwise tunnel through a defending blade between frames!
export function detectSweptBladeClash(prevPG, prevPT, curPG, curPT, prevRG, prevRT, curRG, curRT, threshold = 0.165) {
  sweptOut.hit = false;
  sweptOut.dist = 999;
  sweptOut.u = 1;
  sweptOut.t1 = 0.5;
  sweptOut.t2 = 0.5;
  if (!prevPG || !prevPT || !curPG || !curPT || !prevRG || !prevRT || !curRG || !curRT) return sweptOut;

  for (let i = 0; i <= 4; i++) {
    const u = i * 0.25;
    swPG.set(prevPG.x + (curPG.x - prevPG.x) * u, prevPG.y + (curPG.y - prevPG.y) * u, prevPG.z + (curPG.z - prevPG.z) * u);
    swPT.set(prevPT.x + (curPT.x - prevPT.x) * u, prevPT.y + (curPT.y - prevPT.y) * u, prevPT.z + (curPT.z - prevPT.z) * u);
    swRG.set(prevRG.x + (curRG.x - prevRG.x) * u, prevRG.y + (curRG.y - prevRG.y) * u, prevRG.z + (curRG.z - prevRG.z) * u);
    swRT.set(prevRT.x + (curRT.x - prevRT.x) * u, prevRT.y + (curRT.y - prevRT.y) * u, prevRT.z + (curRT.z - prevRT.z) * u);
    const res = closestPointsOnSegments(swPG, swPT, swRG, swRT, swC1, swC2);
    if (res.dist < sweptOut.dist) {
      sweptOut.dist = res.dist;
      sweptOut.u = u;
      sweptOut.t1 = res.t1;
      sweptOut.t2 = res.t2;
      sweptOut.contactPoint.set((swC1.x + swC2.x) * 0.5, (swC1.y + swC2.y) * 0.5, (swC1.z + swC2.z) * 0.5);
    }
    if (res.dist <= threshold) {
      sweptOut.hit = true;
      sweptOut.dist = res.dist;
      sweptOut.u = u;
      sweptOut.t1 = res.t1;
      sweptOut.t2 = res.t2;
      sweptOut.contactPoint.set((swC1.x + swC2.x) * 0.5, (swC1.y + swC2.y) * 0.5, (swC1.z + swC2.z) * 0.5);
      return sweptOut;
    }
  }
  return sweptOut;
}

// Exact analytical closest points between segment (p1..q1) and segment (p2..q2) (0-alloc).
// Writes outC1, outC2 and returns { dist, t1, t2 } (reused struct).
const segResult = { dist: 0, t1: 0.5, t2: 0.5 };
export function closestPointsOnSegments(p1, q1, p2, q2, outC1, outC2) {
  q1.subtractToRef(p1, d1);
  q2.subtractToRef(p2, d2);
  p1.subtractToRef(p2, r);
  const a = Vector3.Dot(d1, d1);
  const e = Vector3.Dot(d2, d2);
  const f = Vector3.Dot(d2, r);
  let s = 0, t = 0;

  if (a <= 1e-8 && e <= 1e-8) {
    s = 0; t = 0;
  } else if (a <= 1e-8) {
    s = 0; t = clamp01(f / e);
  } else {
    const c = Vector3.Dot(d1, r);
    if (e <= 1e-8) {
      t = 0; s = clamp01(-c / a);
    } else {
      const b = Vector3.Dot(d1, d2);
      const denom = a * e - b * b;
      if (denom > 1e-8) s = clamp01((b * f - c * e) / denom);
      else s = 0.5;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0; s = clamp01(-c / a);
      } else if (t > 1) {
        t = 1; s = clamp01((b - c) / a);
      }
    }
  }

  outC1.set(p1.x + d1.x * s, p1.y + d1.y * s, p1.z + d1.z * s);
  outC2.set(p2.x + d2.x * t, p2.y + d2.y * t, p2.z + d2.z * t);
  segResult.dist = Vector3.Distance(outC1, outC2);
  segResult.t1 = s;
  segResult.t2 = t;
  return segResult;
}

export function createBladeBindPhysics() {
  let active = false;
  let bindAge = 0;
  let rebindCooldown = 0;
  let lockedTP = 0.45, lockedTR = 0.45;
  let leverageP = 0.5, leverageR = 0.5;
  let bindCount = 0;
  let justBound = false;

  // Smoothed world pull vectors applied to player & rival sword tips/guards during sharp bind
  const contactWorld = new Vector3();
  const bindNormal = new Vector3(0, 1, 0); // Separation normal (Rival -> Player side) preventing blade pass-through!
  const playerTipPull = new Vector3();
  const rivalTipPull = new Vector3();
  const playerGuardPull = new Vector3();
  const rivalGuardPull = new Vector3();

  function captureBindNormal(pGuard, pTip, rGuard, rTip, ptP, ptR) {
    ptP.subtractToRef(ptR, vNormTmp);
    if (vNormTmp.lengthSquared() > 1e-4) {
      vNormTmp.normalize();
      bindNormal.copyFrom(vNormTmp);
      return;
    }
    pTip.subtractToRef(pGuard, vDirP);
    rTip.subtractToRef(rGuard, vDirR);
    Vector3.CrossToRef(vDirP, vDirR, vCross);
    if (vCross.lengthSquared() > 1e-4) {
      vCross.normalize();
      // Keep normal pointing slightly toward player guard side
      pGuard.subtractToRef(rGuard, vNormTmp);
      if (Vector3.Dot(vCross, vNormTmp) < 0) vCross.scaleInPlace(-1);
      bindNormal.copyFrom(vCross);
    } else {
      bindNormal.set(0, 1, 0);
    }
  }

  function applyContactPulls(dt, pGuard, pTip, rGuard, rTip, playerPushing, rivalPushing, immediate = false) {
    c1.set(
      pGuard.x + (pTip.x - pGuard.x) * lockedTP,
      pGuard.y + (pTip.y - pGuard.y) * lockedTP,
      pGuard.z + (pTip.z - pGuard.z) * lockedTP
    );
    c2.set(
      rGuard.x + (rTip.x - rGuard.x) * lockedTR,
      rGuard.y + (rTip.y - rGuard.y) * lockedTR,
      rGuard.z + (rTip.z - rGuard.z) * lockedTR
    );

    c2.subtractToRef(c1, vDiff);
    const sep = vDiff.length();

    // Forte vs Foible leverage law: lower t (closer to crossguard) dominates!
    const strP = 1.28 - 0.72 * lockedTP + (playerPushing ? 0.36 : 0);
    const strR = 1.28 - 0.72 * lockedTR + (rivalPushing ? 0.36 : 0);
    leverageP = clamp(strP / (strP + strR), 0.18, 0.82);
    leverageR = 1 - leverageP;

    // Coupled steel bite point weighted by leverage
    vMid.set(
      c1.x + vDiff.x * leverageR,
      c1.y + vDiff.y * leverageR,
      c1.z + vDiff.z * leverageR
    );
    contactWorld.copyFrom(vMid);

    // HARD NON-PENETRATION CONSTRAINT:
    // Steel blades have physical thickness (~2.2cm). Keep Player blade on +bindNormal side
    // and Rival blade on -bindNormal side so the actual 3D sword meshes physically touch without clipping!
    const steelHalf = 0.011;
    const targetP_x = vMid.x + bindNormal.x * steelHalf;
    const targetP_y = vMid.y + bindNormal.y * steelHalf;
    const targetP_z = vMid.z + bindNormal.z * steelHalf;
    const targetR_x = vMid.x - bindNormal.x * steelHalf;
    const targetR_y = vMid.y - bindNormal.y * steelHalf;
    const targetR_z = vMid.z - bindNormal.z * steelHalf;
    state.playerContactTarget.set(targetP_x, targetP_y, targetP_z);
    state.rivalContactTarget.set(targetR_x, targetR_y, targetR_z);

    // Immediate non-penetration projection so neither blade EVER visually passes through the other!
    const maxPull = 0.58;
    const stickGain = 0.96;
    const smoothK = immediate || dt <= 0 ? 1.0 : (1 - Math.exp(-38 * dt));

    let pDx = (targetP_x - c1.x) * stickGain;
    let pDy = (targetP_y - c1.y) * stickGain;
    let pDz = (targetP_z - c1.z) * stickGain;
    const pMag = Math.hypot(pDx, pDy, pDz);
    if (pMag > maxPull) { const s = maxPull / pMag; pDx *= s; pDy *= s; pDz *= s; }

    let rDx = (targetR_x - c2.x) * stickGain;
    let rDy = (targetR_y - c2.y) * stickGain;
    let rDz = (targetR_z - c2.z) * stickGain;
    const rMag = Math.hypot(rDx, rDy, rDz);
    if (rMag > maxPull) { const s = maxPull / rMag; rDx *= s; rDy *= s; rDz *= s; }

    playerTipPull.set(
      playerTipPull.x + (pDx - playerTipPull.x) * smoothK,
      playerTipPull.y + (pDy - playerTipPull.y) * smoothK,
      playerTipPull.z + (pDz - playerTipPull.z) * smoothK
    );
    playerGuardPull.set(
      playerTipPull.x * (0.58 * (1 - lockedTP * 0.42)),
      playerTipPull.y * (0.58 * (1 - lockedTP * 0.42)),
      playerTipPull.z * (0.58 * (1 - lockedTP * 0.42))
    );

    rivalTipPull.set(
      rivalTipPull.x + (rDx - rivalTipPull.x) * smoothK,
      rivalTipPull.y + (rDy - rivalTipPull.y) * smoothK,
      rivalTipPull.z + (rDz - rivalTipPull.z) * smoothK
    );
    rivalGuardPull.set(
      rivalTipPull.x * (0.58 * (1 - lockedTR * 0.42)),
      rivalTipPull.y * (0.58 * (1 - lockedTR * 0.42)),
      rivalTipPull.z * (0.58 * (1 - lockedTR * 0.42))
    );
    return sep;
  }

  const state = {
    get active() { return active; },
    get justBound() { return justBound; },
    get bindAge() { return bindAge; },
    get bindCount() { return bindCount; },
    get tPlayer() { return lockedTP; },
    get tRival() { return lockedTR; },
    get leveragePlayer() { return leverageP; },
    get leverageRival() { return leverageR; },
    contactWorld,
    bindNormal,
    playerContactTarget: new Vector3(),
    rivalContactTarget: new Vector3(),
    playerTipPull,
    rivalTipPull,
    playerGuardPull,
    rivalGuardPull,
  };

  function decayPulls(dt) {
    const k = dt > 0 ? Math.exp(-14 * dt) : 0;
    playerTipPull.scaleInPlace(k);
    rivalTipPull.scaleInPlace(k);
    playerGuardPull.scaleInPlace(k);
    rivalGuardPull.scaleInPlace(k);
  }

  function releaseBind(cooldownSec = 0.36) {
    active = false;
    justBound = false;
    bindAge = 0;
    rebindCooldown = Math.max(rebindCooldown, cooldownSec);
    // Let decayPulls(dt) smoothly ease residual pull vectors back to 0 instead of 1-frame snap!
    playerTipPull.scaleInPlace(0.45);
    rivalTipPull.scaleInPlace(0.45);
    playerGuardPull.scaleInPlace(0.45);
    rivalGuardPull.scaleInPlace(0.45);
  }

  function forceBind(pGuard, pTip, rGuard, rTip) {
    const hit = closestPointsOnSegments(pGuard, pTip, rGuard, rTip, c1, c2);
    active = true;
    justBound = true;
    bindAge = 0;
    rebindCooldown = 0;
    bindCount++;
    lockedTP = clamp(hit.t1, 0.14, 0.90);
    lockedTR = clamp(hit.t2, 0.14, 0.90);
    captureBindNormal(pGuard, pTip, rGuard, rTip, c1, c2);
    applyContactPulls(0, pGuard, pTip, rGuard, rTip, false, false, true);
    return state;
  }

  function reset() {
    active = false;
    bindAge = 0;
    rebindCooldown = 0;
    justBound = false;
    bindCount = 0;
    lockedTP = 0.45; lockedTR = 0.45;
    leverageP = 0.5; leverageR = 0.5;
    playerTipPull.set(0, 0, 0);
    rivalTipPull.set(0, 0, 0);
    playerGuardPull.set(0, 0, 0);
    rivalGuardPull.set(0, 0, 0);
  }

  // Step sharp-blade binding physics each frame using the UNPULLED nominal blade segments
  // (or last solved segments) of player & rival.
  function update(dt, {
    pGuard, pTip, rGuard, rTip,
    playerActive, rivalActive,
    playerBreaking = false, rivalBreaking = false,
    playerPushing = false, rivalPushing = false,
    actorDist = 1.7,
  }) {
    const h = Number.isFinite(dt) ? Math.max(0, Math.min(0.05, dt)) : 0;
    justBound = false;
    if (rebindCooldown > 0) rebindCooldown = Math.max(0, rebindCooldown - h);

    if (!pGuard || !pTip || !rGuard || !rTip || !playerActive || !rivalActive || actorDist > 2.35) {
      if (active) releaseBind(0.15);
      decayPulls(h);
      return state;
    }

    // Explicit disengage (e.g. Behind-Head Umschlagen rotating away from the stuck blade!):
    // Release bind immediately AND keep rebind suppressed across the full behind-head wrap (~0.52s)!
    if (playerBreaking || rivalBreaking) {
      if (active) releaseBind(0.52);
      else rebindCooldown = Math.max(rebindCooldown, 0.18);
      decayPulls(h);
      return state;
    }

    const res = closestPointsOnSegments(pGuard, pTip, rGuard, rTip, c1, c2);

    if (!active) {
      // Sharp steel edges bite & catch as soon as the two blades physically cross within 16.5cm!
      if (rebindCooldown <= 0 && res.dist <= 0.165) {
        active = true;
        justBound = true;
        bindAge = 0;
        bindCount++;
        lockedTP = clamp(res.t1, 0.14, 0.90);
        lockedTR = clamp(res.t2, 0.14, 0.90);
        captureBindNormal(pGuard, pTip, rGuard, rTip, c1, c2);
      } else {
        decayPulls(h);
        return state;
      }
    }

    // Active Sharp Bind: edges bite & resist passing through each other!
    bindAge += h;
    const slideRate = 1 - Math.exp(-3.0 * h);
    lockedTP += (clamp(res.t1, 0.14, 0.92) - lockedTP) * slideRate;
    lockedTR += (clamp(res.t2, 0.14, 0.92) - lockedTR) * slideRate;

    const sep = applyContactPulls(h, pGuard, pTip, rGuard, rTip, playerPushing, rivalPushing, justBound);

    // Only snap free if dragged far apart (> 0.85m, e.g. wide dash apart); normal strikes cannot tunnel through!
    if (sep > 0.85) {
      releaseBind(0.24);
      decayPulls(h);
      return state;
    }

    return state;
  }

  return {
    update,
    forceBind,
    releaseBind,
    reset,
    get state() { return state; },
  };
}
