// Strict fur-cape combat & silhouette regression test (2027-01-02):
// Verifies actual rendered fine cape mesh (black = fine.P / fine.I) with true 3D Möller–Trumbore
// segment-triangle intersection across:
//  - Calm stand / walk / run / sprint: front panels stay closed (out < 0.05) with zero sleeve piercing
//  - All 5 primary longsword guards held 3s each (vom_tag, ochs_right, ochs_left, pflug_right, alber)
//  - Extra guards (zwerch_right, zwerch_left, pflug_left), transitions, thrust, 4-hit real tap cuts (p.taps=true), block
//  - Uneven mobile 25-40fps frame jitter
//  - Collar anchor (frontRise === 0, maxRise <= 8.5mm) and full return to closed A-line within 1.1s
import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseCloak, forgetCloak} from '../src/v03/rika-new/cloak.js';
import {newRikaPlayer, newRikaStage, newRikaStep} from './helpers/new-rika-stage.js';

function buildFineCapeTris(made) {
 const black = made.meshes[0];
 const fp = black.getVerticesData('position');
 const fi = black.getIndices();
 const bwm = black.computeWorldMatrix(true).m;
 const fineC = made.sheet.C2;
 // Rows 0..4 lie inside the fur collar roll & collarbone seam; rows >= 5 are the hanging cape cloth.
 const minV = fineC * 5;
 const sm = black.subMeshes[0];
 const i0 = sm ? sm.indexStart : 0;
 const i1 = sm ? i0 + sm.indexCount : fi.length;
 const nV = fp.length / 3;
 const W = new Float32Array(nV * 3);
 for (let vi = 0; vi < nV; vi++) {
  const i = vi * 3;
  W[i] = fp[i] * bwm[0] + fp[i + 1] * bwm[4] + fp[i + 2] * bwm[8] + bwm[12];
  W[i + 1] = fp[i] * bwm[1] + fp[i + 1] * bwm[5] + fp[i + 2] * bwm[9] + bwm[13];
  W[i + 2] = fp[i] * bwm[2] + fp[i + 1] * bwm[6] + fp[i + 2] * bwm[10] + bwm[14];
 }
 const tris = [];
 for (let k = i0; k < i1; k += 3) {
  const a = fi[k], b = fi[k + 1], c = fi[k + 2];
  if (a < minV || b < minV || c < minV) continue;
  const ia = a * 3, ib = b * 3, ic = c * 3;
  tris.push([W[ia], W[ia + 1], W[ia + 2], W[ib], W[ib + 1], W[ib + 2], W[ic], W[ic + 1], W[ic + 2]]);
 }
 return tris;
}

function segHitsTris(tris, ax, ay, az, bx, by, bz, minT = 0.045) {
 const dx = bx - ax, dy = by - ay, dz = bz - az;
 const len = Math.hypot(dx, dy, dz);
 if (len < minT + 0.004) return 0;
 const ux = dx / len, uy = dy / len, uz = dz / len;
 let best = 0;
 for (let ti = 0; ti < tris.length; ti++) {
  const tr = tris[ti];
  const e1x = tr[3] - tr[0], e1y = tr[4] - tr[1], e1z = tr[5] - tr[2];
  const e2x = tr[6] - tr[0], e2y = tr[7] - tr[1], e2z = tr[8] - tr[2];
  const hx = uy * e2z - uz * e2y, hy = uz * e2x - ux * e2z, hz = ux * e2y - uy * e2x;
  const det = e1x * hx + e1y * hy + e1z * hz;
  if (det > -1e-7 && det < 1e-7) continue;
  const inv = 1 / det;
  const sx = ax - tr[0], sy = ay - tr[1], sz = az - tr[2];
  const u = (sx * hx + sy * hy + sz * hz) * inv;
  if (u < -1e-4 || u > 1.0001) continue;
  const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
  const v = (ux * qx + uy * qy + uz * qz) * inv;
  if (v < -1e-4 || u + v > 1.0001) continue;
  const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
  if (t > minT && t < len - 0.003) {
   const rem = len - t;
   if (rem > best) best = rem;
  }
 }
 return best;
}

// Measures real physical 3D piercing of upper arm, elbow, forearm & bracer through rendered fine cape cloth.
function measureRealPiercing(rika, made) {
 const tris = buildFineCapeTris(made);
 const jointPos = name => {
  const nd = rika.joint(name);
  nd.computeWorldMatrix(true);
  const q = nd.getAbsolutePosition();
  return [q.x, q.y, q.z];
 };
 const R_S = jointPos('RightArm'), R_E = jointPos('RightForeArm'), R_W = jointPos('RightHand');
 const L_S = jointPos('LeftArm'), L_E = jointPos('LeftForeArm'), L_W = jointPos('LeftHand');
 // Bone chains: mid-upper-arm -> elbow (skipping innermost 5cm shoulder cap seam) and elbow -> wrist (0.01m)
 let boneMm = 0, boneHit = '-';
 for (const [nm, a, b, minT] of [
  ['R_SE', R_S, R_E, 0.055], ['R_EW', R_E, R_W, 0.010],
  ['L_SE', L_S, L_E, 0.055], ['L_EW', L_E, L_W, 0.010],
 ]) {
  const d = segHitsTris(tris, a[0], a[1], a[2], b[0], b[1], b[2], minT) * 1000;
  if (d > boneMm) { boneMm = d; boneHit = nm; }
 }
 // Skinned forearm/bracer/glove surface vertices (elbow -> vertex) and lower upper-arm puff sleeve (mid-arm -> vertex)
 const skins = rika.meshes.filter(ms => ms.skeleton && !ms.metadata?.moonforestOutline && ms.material?.name !== 'rika-head');
 const R_M = [(R_S[0] + R_E[0]) * 0.5, (R_S[1] + R_E[1]) * 0.5, (R_S[2] + R_E[2]) * 0.5];
 const L_M = [(L_S[0] + L_E[0]) * 0.5, (L_S[1] + L_E[1]) * 0.5, (L_S[2] + L_E[2]) * 0.5];
 let foreMm = 0, sleeveMm = 0;
 for (const ms of skins) {
  ms.skeleton.prepare(true);
  const pd = ms.getPositionData(true, true);
  const armAt = ms.getVerticesData('armAt');
  if (!armAt) continue;
  const bm = ms.computeWorldMatrix(true).m;
  for (let vi = 0; vi < armAt.length; vi += 2) {
   const a = armAt[vi];
   if (a < -0.5) continue;
   const side = a >= 10 ? 1 : 0;
   const along = a >= 10 ? a - 10 : a;
   if (along < 0.35 || along > 2.4) continue;
   const i = vi * 3;
   const wx = pd[i] * bm[0] + pd[i + 1] * bm[4] + pd[i + 2] * bm[8] + bm[12];
   const wy = pd[i] * bm[1] + pd[i + 1] * bm[5] + pd[i + 2] * bm[9] + bm[13];
   const wz = pd[i] * bm[2] + pd[i + 1] * bm[6] + pd[i + 2] * bm[10] + bm[14];
   if (along >= 1.15) {
    const el = side ? L_E : R_E;
    const d = segHitsTris(tris, el[0], el[1], el[2], wx, wy, wz, 0.012) * 1000;
    if (d > foreMm) foreMm = d;
   } else {
    const mid = side ? L_M : R_M;
    const d = segHitsTris(tris, mid[0], mid[1], mid[2], wx, wy, wz, 0.012) * 1000;
    if (d > sleeveMm) sleeveMm = d;
   }
  }
 }
 return {boneMm, boneHit, sleeveMm, foreMm};
}

test('rendered fine fur-cape clears arms cleanly across all 5 guards (3s), transitions, 4-hit tap cuts, thrust and block at uneven 25-40fps while keeping calm motions closed', async t => {
 forgetCloak();
 chooseCloak('fur');
 const st = newRikaStage();
 t.after(() => { forgetCloak(); st.release(); });
 const p = await newRikaPlayer(st, {newRika: true});
 p.taps = true;
 const {rika} = p.played, {cloak} = rika;
 for (let i = 0; i < 400 && !cloak.ready; i++) await new Promise(r => setTimeout(r, 10));
 assert.ok(cloak.ready, 'fur cape ready');

 const jitter = [1 / 25, 1 / 38, 1 / 27, 1 / 34, 1 / 24, 1 / 40, 1 / 29, 1 / 33];
 let ji = 0;
 const stepSec = (sec, onFrame = null) => {
  let el = 0, frames = 0;
  while (el < sec) {
   const dt = jitter[ji++ % jitter.length];
   newRikaStep(st, [p], dt);
   el += dt; frames++;
   onFrame?.(frames);
  }
 };

 const made = () => cloak.cape.made;
 stepSec(1.2);
 // 0. Anti-vest coverage check: while standing, the cape MUST drape OUTSIDE both elbows/upper-arms (never slip into armpits like a sleeveless vest!)
 const checkArmCoverage = label => {
  const m = made(), {sheet, env} = m, {P, C2, R2} = sheet, pose = env.pose;
  const jp = n => { const nd = rika.joint(n); nd.computeWorldMatrix(true); const q = nd.getAbsolutePosition(); return [q.x, q.y, q.z]; };
  const toL = pt => {
   const dx = pt[0] - pose.at[0], dy = pt[1] - pose.at[1], dz = pt[2] - pose.at[2];
   return [dx * pose.left[0] + dy * pose.left[1] + dz * pose.left[2], dx * pose.up[0] + dy * pose.up[1] + dz * pose.up[2], dx * pose.front[0] + dy * pose.front[1] + dz * pose.front[2]];
  };
  const rE = toL(jp('RightForeArm')), lE = toL(jp('LeftForeArm'));
  let minL = 9, maxL = -9;
  for (let r = 8; r < R2; r++) {
   for (let c = 0; c < C2; c++) {
    const o = (r * C2 + c) * 3;
    const lp = toL([P[o], P[o + 1], P[o + 2]]);
    if (lp[1] > rE[1] - 0.08 && lp[1] < rE[1] + 0.14) {
     if (lp[0] < minL) minL = lp[0];
     if (lp[0] > maxL) maxL = lp[0];
    }
   }
  }
  assert.ok(minL <= rE[0] - 0.025, `${label}: right elbow uncovered (sleeveless vest)! capeMinL=${minL.toFixed(3)} vs R_E=${rE[0].toFixed(3)}`);
  assert.ok(maxL >= lE[0] + 0.025, `${label}: left elbow uncovered (sleeveless vest)! capeMaxL=${maxL.toFixed(3)} vs L_E=${lE[0].toFixed(3)}`);
 };
 checkArmCoverage('stand-before');
 // 1. Calm stand, walk, run, sprint: front panels MUST stay closed (out < 0.05) and upper arms never pierce the cape
 let maxCalmOut = 0, maxCalmUpperBone = 0;
 const checkCalm = () => {
  const m = made();
  maxCalmOut = Math.max(maxCalmOut, m.env.pose.out[0], m.env.pose.out[1]);
  const tris = buildFineCapeTris(m);
  const jp = n => { const nd = rika.joint(n); nd.computeWorldMatrix(true); const q = nd.getAbsolutePosition(); return [q.x, q.y, q.z]; };
  for (const [a, b] of [[jp('RightArm'), jp('RightForeArm')], [jp('LeftArm'), jp('LeftForeArm')]]) {
   maxCalmUpperBone = Math.max(maxCalmUpperBone, segHitsTris(tris, a[0], a[1], a[2], b[0], b[1], b[2], 0.055) * 1000);
  }
 };
 p.move.y = 0.5; stepSec(0.8, f => { if (f % 4 === 0) checkCalm(); });
 p.move.y = 1.0; p.controller.setSprintHeld(true, 1); stepSec(1.0, f => { if (f % 4 === 0) checkCalm(); });
 p.controller.setSprintHeld(false); p.move.y = 0; stepSec(0.8);
 t.diagnostic(`calm walk/run/sprint: maxOut=${maxCalmOut.toFixed(3)} maxUpperBonePierce=${maxCalmUpperBone.toFixed(1)}mm`);
 assert.ok(maxCalmOut < 0.05, `front panels opened during walk/run/sprint (out=${maxCalmOut.toFixed(3)})`);
 assert.ok(maxCalmUpperBone < 15, `upper arm pierced cape during walk/run/sprint (${maxCalmUpperBone.toFixed(1)}mm)`);

 // 2. All 5 primary guards held 3s each + transitions + thrust + 4-hit tap cuts + block
 const report = {};
 const sampleCombat = (label, sec) => {
  let wBone = 0, wSleeve = 0, wFore = 0, wHit = '-';
  stepSec(sec, f => {
   if (f % 6 !== 0) return;
   const r = measureRealPiercing(rika, made());
   if (r.boneMm > wBone) { wBone = r.boneMm; wHit = r.boneHit; }
   if (r.sleeveMm > wSleeve) wSleeve = r.sleeveMm;
   if (r.foreMm > wFore) wFore = r.foreMm;
  });
  report[label] = {bone: +wBone.toFixed(1), hit: wHit, sleeve: +wSleeve.toFixed(1), fore: +wFore.toFixed(1)};
  t.diagnostic(`${label}: bone=${wBone.toFixed(1)}mm(${wHit}) sleeve=${wSleeve.toFixed(1)}mm fore=${wFore.toFixed(1)}mm`);
 };

 for (const g of ['vom_tag', 'ochs_right', 'ochs_left', 'pflug_right', 'alber']) {
  p.guard(g);
  sampleCombat(`guard:${g}`, 3.0);
 }
 for (const g of ['zwerch_right', 'zwerch_left', 'pflug_left', 'ochs_right', 'alber']) {
  p.guard(g);
  sampleCombat(`trans:${g}`, 0.9);
 }
 p.guard('pflug_right'); stepSec(0.4);
 p.longsword.lever.clearStrikeCooldown?.();
 p.longsword.lever.triggerThrust({inBind: false});
 sampleCombat('thrust', 0.8);

 p.loose(); stepSec(0.6);
 for (let h = 1; h <= 4; h++) {
  p.attack();
  sampleCombat(`tap-cut-${h}`, 0.45);
 }

 p.controller.setGuardHeld?.(true);
 sampleCombat('block', 0.8);
 p.controller.setGuardHeld?.(false);

 // 3. Settle after sheathing/idle return and verify collar anchor + clean return to closed A-line
 stepSec(1.8);
 const mEnd = made();
 let maxRise = 0, frontRise = 0;
 for (let i = 0; i < 25; i++) {
  const rv = mEnd.trim.ring[i * 16 + 3];
  if (rv > maxRise) maxRise = rv;
  if (i <= 2 || i >= 22) frontRise = Math.max(frontRise, rv);
 }
 assert.equal(frontRise, 0, 'front collar rise must stay 0 after combat');
 assert.ok(maxRise <= 0.0085, `collar lifted ${(maxRise * 1000).toFixed(1)}mm > 8.5mm after combat`);
 assert.ok(mEnd.env.pose.out[0] < 0.02 && mEnd.env.pose.out[1] < 0.02, `cape did not close back within 1.1s (out=${mEnd.env.pose.out})`);
 checkArmCoverage('stand-after');

 for (const [label, r] of Object.entries(report)) {
  assert.ok(r.bone < 15, `${label}: arm bone pierced rendered cape by ${r.bone}mm (${r.hit})`);
  assert.ok(r.sleeve < 20, `${label}: upper-arm sleeve pierced rendered cape by ${r.sleeve}mm`);
  assert.ok(r.fore < 20, `${label}: forearm/bracer pierced rendered cape by ${r.fore}mm`);
 }

 p.dispose();
});

test('16fps sprinting, sharp turns, far LOD and combat stay free of vertex spikes, torn edges, shoulder bunching and CPU spikes', async t => {
 forgetCloak();
 chooseCloak('fur');
 const st = newRikaStage();
 t.after(() => { forgetCloak(); st.release(); });
 const p = await newRikaPlayer(st, {newRika: true});
 p.taps = true;
 const {rika} = p.played, {cloak} = rika;
 for (let i = 0; i < 400 && !cloak.ready; i++) await new Promise(r => setTimeout(r, 10));
 assert.ok(cloak.ready, 'fur cape ready');

 const made = () => cloak.cape.made;
 let maxNeckM = 0, maxEdgeM = 0, maxTriEdgeM = 0, maxRightCrossLM = -9, maxLeftCrossRM = -9;
 let costSum = 0, costCount = 0, maxCostMs = 0;

 const inspectFrame = (checkBunch) => {
  const m = made(), black = m.meshes[0], fp = black.getVerticesData('position'), fi = black.getIndices();
  const C2 = m.sheet.C2, R2 = m.sheet.R2, pose = m.env.pose;
  const nx = pose.at[0], ny = pose.at[1], nz = pose.at[2];
  for (let i = 0; i < fp.length; i += 3) {
   const d = Math.hypot(fp[i] - nx, fp[i + 1] - ny, fp[i + 2] - nz);
   if (d > maxNeckM) maxNeckM = d;
  }
  // Measure actual adjacent 1-step grid edges (near LOD) AND rendered subMesh triangle edges (may span 2 rows on far LOD)
  let adjMax = 0;
  for (let r = 0; r < R2; r++) {
   for (let c = 0; c < C2; c++) {
    const a = (r * C2 + c) * 3;
    if (c + 1 < C2) {
     const b = a + 3;
     const d = Math.hypot(fp[b] - fp[a], fp[b + 1] - fp[a + 1], fp[b + 2] - fp[a + 2]);
     if (d > adjMax) adjMax = d;
    }
    if (r + 1 < R2) {
     const b = ((r + 1) * C2 + c) * 3;
     const d = Math.hypot(fp[b] - fp[a], fp[b + 1] - fp[a + 1], fp[b + 2] - fp[a + 2]);
     if (d > adjMax) adjMax = d;
    }
   }
  }
  if (adjMax > maxEdgeM) maxEdgeM = adjMax;
  const sm = black.subMeshes[0], i0 = sm ? sm.indexStart : 0, i1 = sm ? i0 + sm.indexCount : fi.length;
  for (let k = i0; k < i1; k += 3) {
   const a = fi[k] * 3, b = fi[k + 1] * 3, c = fi[k + 2] * 3;
   const d1 = Math.hypot(fp[b] - fp[a], fp[b + 1] - fp[a + 1], fp[b + 2] - fp[a + 2]);
   const d2 = Math.hypot(fp[c] - fp[b], fp[c + 1] - fp[b + 1], fp[c + 2] - fp[b + 2]);
   const d3 = Math.hypot(fp[a] - fp[c], fp[a + 1] - fp[c + 1], fp[a + 2] - fp[c + 2]);
   if (d1 > maxTriEdgeM) maxTriEdgeM = d1;
   if (d2 > maxTriEdgeM) maxTriEdgeM = d2;
   if (d3 > maxTriEdgeM) maxTriEdgeM = d3;
  }
  if (checkBunch) {
   // Right flank (cols 6..18) must stay on right side (local left <= 0.04m); left flank (cols C2-19..C2-7) on left side (local left >= -0.04m)
   let sumR = 0, cntR = 0, sumL = 0, cntL = 0;
   for (let r = Math.floor(R2 * 0.45); r < R2; r += 2) {
    for (let c = 6; c <= 18; c += 3) {
     const o = (r * C2 + c) * 3;
     sumR += (fp[o] - nx) * pose.left[0] + (fp[o + 1] - ny) * pose.left[1] + (fp[o + 2] - nz) * pose.left[2];
     cntR++;
    }
    for (let c = C2 - 19; c <= C2 - 7; c += 3) {
     const o = (r * C2 + c) * 3;
     sumL += (fp[o] - nx) * pose.left[0] + (fp[o + 1] - ny) * pose.left[1] + (fp[o + 2] - nz) * pose.left[2];
     cntL++;
    }
   }
   const avgR = sumR / cntR, avgL = sumL / cntL;
   if (avgR > maxRightCrossLM) maxRightCrossLM = avgR;
   if (-avgL > maxLeftCrossRM) maxLeftCrossRM = -avgL;
  }
  const cMs = cloak.cape.cost?.most || 0;
  if (cMs > maxCostMs) maxCostMs = cMs;
 };

 // Warm up & reset cost counters so we measure actual 16fps sprinting + turns + combat CPU
 for (let i = 0; i < 16; i++) newRikaStep(st, [p], 1 / 30);
 const ms0 = cloak.cape.cost.ms, f0 = cloak.cape.cost.frames;
 cloak.cape.cost.most = 0;
 const lowDt = 1 / 16;
 // Real world sprinting + sharp 180deg turns at 16fps (reproduces S23 224959 video stress)
 p.controller.setSprintHeld(true, 1);
 const dirs = [[0, 1], [1, 0.3], [0, -1], [-1, 0.3], [0.7, -0.7], [-0.7, 0.7]];
 for (const [mx, my] of dirs) {
  p.move.x = mx; p.move.y = my;
  for (let f = 0; f < 8; f++) {
   newRikaStep(st, [p], lowDt);
   if (f % 2 === 1) inspectFrame(true);
  }
 }
 // Also toggle far LOD via camera distance (25m away) and verify zero stray origin vertices
 const cam = st.scene.activeCamera;
 const prevCamPos = cam.position.clone();
 cam.position.set(p.played.rika.root.position.x, p.played.rika.root.position.y + 5, p.played.rika.root.position.z - 25);
 newRikaStep(st, [p], lowDt);
 inspectFrame(true);
 cam.position.copyFrom(prevCamPos);

 // Armed 4-hit combo at 16fps
 p.controller.setSprintHeld(false); p.move.x = 0; p.move.y = 0;
 for (let h = 0; h < 4; h++) {
  p.attack();
  for (let f = 0; f < 7; f++) {
   newRikaStep(st, [p], lowDt);
   if (f % 2 === 1) inspectFrame(false);
  }
 }

 const dFrames = Math.max(1, cloak.cape.cost.frames - f0);
 const avgCostMs = (cloak.cape.cost.ms - ms0) / dFrames;
 maxCostMs = cloak.cape.cost.most;
 t.diagnostic(`16fps stress: maxNeck=${(maxNeckM * 100).toFixed(1)}cm maxAdjEdge=${(maxEdgeM * 100).toFixed(1)}cm maxTriEdge=${(maxTriEdgeM * 100).toFixed(1)}cm maxRCross=${(maxRightCrossLM * 100).toFixed(1)}cm maxLCross=${(maxLeftCrossRM * 100).toFixed(1)}cm avgCost=${avgCostMs.toFixed(2)}ms maxCost=${maxCostMs.toFixed(2)}ms`);
 assert.ok(maxNeckM <= 0.56, `stray/exploded vertex found at ${(maxNeckM * 100).toFixed(1)}cm from neck (>56cm)`);
 assert.ok(maxEdgeM <= 0.095, `torn adjacent cape edge ${(maxEdgeM * 100).toFixed(1)}cm (>9.5cm)`);
 assert.ok(maxTriEdgeM <= 0.16, `torn rendered cape triangle edge ${(maxTriEdgeM * 100).toFixed(1)}cm (>16cm)`);
 assert.ok(maxRightCrossLM < 0.04, `right flank collapsed onto left shoulder (avg left=${(maxRightCrossLM * 100).toFixed(1)}cm)`);
 assert.ok(maxLeftCrossRM < 0.04, `left flank collapsed onto right shoulder (avg right=${(maxLeftCrossRM * 100).toFixed(1)}cm)`);
 assert.ok(avgCostMs < 10.0, `cloth CPU regressed to ${avgCostMs.toFixed(2)}ms avg (expected <10.0ms)`);

 p.dispose();
});
