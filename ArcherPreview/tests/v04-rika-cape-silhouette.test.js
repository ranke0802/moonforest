// NEON-FIX3 item 2: Rika's fur cape hugs her shoulder curve below the fur collar,
// falls nearly vertically under gravity without ballooning into a bell shape below,
// never penetrates her arms, scabbard or body across standing, walking, running,
// drawing sword, attacking, rolling and riding, and keeps flutter on movement.
import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseCloak} from '../src/v03/rika-new/cloak.js';
import {newRikaPlayer,newRikaStage,newRikaStep} from './helpers/new-rika-stage.js';

function capeBoundsLocal(rika, made) {
 const {sheet} = made;
 const {C2, R2, P} = sheet;
 const pos = rika.root.position;
 const wm = rika.root.computeWorldMatrix(true).m;
 const rx = wm[0], ry = wm[1], rz = wm[2], ux = wm[4], uy = wm[5], uz = wm[6], fx = wm[8], fy = wm[9], fz = wm[10];
 const rl = Math.hypot(rx, ry, rz) || 1, ul = Math.hypot(ux, uy, uz) || 1, fl = Math.hypot(fx, fy, fz) || 1;
 let minX = 9, maxX = -9, minY = 9, maxY = -9, minZ = 9, maxZ = -9;
 let shoulderMinX = 9, shoulderMaxX = -9;
 let armMinX = 9, armMaxX = -9;
 let lowerMinX = 9, lowerMaxX = -9;
 let hemZ = 0, hemCount = 0;
 for (let r = 0; r < R2; r++) {
  for (let c = 0; c < C2; c++) {
   const o = (r * C2 + c) * 3;
   const wx = P[o] - pos.x, wy = P[o + 1] - pos.y, wz = P[o + 2] - pos.z;
   const lx = (wx * rx + wy * ry + wz * rz) / rl;
   const ly = (wx * ux + wy * uy + wz * uz) / ul;
   const lz = (wx * fx + wy * fy + wz * fz) / fl;
   if (lx < minX) minX = lx; if (lx > maxX) maxX = lx;
   if (ly < minY) minY = ly; if (ly > maxY) maxY = ly;
   if (lz < minZ) minZ = lz; if (lz > maxZ) maxZ = lz;
   if (ly >= 1.27 && ly <= 1.33) { if (lx < shoulderMinX) shoulderMinX = lx; if (lx > shoulderMaxX) shoulderMaxX = lx; }
   if (ly >= 1.05 && ly <= 1.22) { if (lx < armMinX) armMinX = lx; if (lx > armMaxX) armMaxX = lx; }
   if (ly >= 0.84 && ly <= 0.98) { if (lx < lowerMinX) lowerMinX = lx; if (lx > lowerMaxX) lowerMaxX = lx; }
   if (r === R2 - 1 && c >= 20 && c <= 60) {
    const {at, front} = made.env.pose;
    hemZ += (P[o] - at[0]) * front[0] + (P[o + 1] - at[1]) * front[1] + (P[o + 2] - at[2]) * front[2];
    hemCount++;
   }
  }
 }
 return {
  maxWidth: maxX - minX,
  shoulderWidth: shoulderMaxX > shoulderMinX ? shoulderMaxX - shoulderMinX : 0,
  armWidth: armMaxX > armMinX ? armMaxX - armMinX : 0,
  lowerWidth: lowerMaxX > lowerMinX ? lowerMaxX - lowerMinX : 0,
  heightSpan: maxY - minY,
  hemZ: hemCount ? hemZ / hemCount : 0,
  minY,
  maxY,
 };
}

// Measure genuine radial protrusion of Rika's skinned body/arms & scabbard through the covered cape
// envelope (m): at matching local height y and azimuth around her spine, a covered body/scabbard vertex
// protrudes only if its radial distance from her torso axis exceeds the cape surface at that angle.
function worstRealProtrusion(rika, made, {upperOnly = false} = {}) {
 const {sheet, env} = made;
 const {C2, R2, P} = sheet;
 const pos = rika.root.position;
 const wm = rika.root.computeWorldMatrix(true).m;
 const toLocal = (wx, wy, wz) => {
  const dx = wx - pos.x, dy = wy - pos.y, dz = wz - pos.z;
  return [
   dx * wm[0] + dy * wm[1] + dz * wm[2],
   dx * wm[4] + dy * wm[5] + dz * wm[6],
   dx * wm[8] + dy * wm[9] + dz * wm[10],
  ];
 };
 const spine = rika.joint('Spine2');
 spine.computeWorldMatrix(true);
 const spL = toLocal(spine.getAbsolutePosition().x, spine.getAbsolutePosition().y, spine.getAbsolutePosition().z);
 const cx0 = spL[0], cz0 = spL[2];

 // Project cape sheet vertices into local cylindrical coordinates (y, az, r) around spine axis.
 const cape = [];
 for (let r = 4; r < R2; r++) {
  for (let c = 0; c < C2; c++) {
   const o = (r * C2 + c) * 3;
   const [lx, ly, lz] = toLocal(P[o], P[o + 1], P[o + 2]);
   const rx = lx - cx0, rz = lz - cz0;
   const rad = Math.hypot(rx, rz);
   const az = Math.atan2(rx, rz); // 0 = front, -PI/+PI = back, - = right, + = left
   cape.push({lx, ly, lz, rad, az, r, c});
  }
 }
 const marginAz = 0.28; // ~16 deg inward from open front edge

 const checkPoint = (lx, ly, lz) => {
  if (ly > 1.31 || ly < 0.88) return 0;
  const rx = lx - cx0, rz = lz - cz0;
  const rad = Math.hypot(rx, rz);
  if (rad < 0.08) return 0;
  const az = Math.atan2(rx, rz);
  const absAz = Math.abs(az);
  const isLeft = az >= 0;
  // Find cape front-edge azimuth, local hem height, and outer radius at this height band
  let edgeAz = Math.PI, capeRad = -1, localHemY = 9;
  for (let i = 0; i < cape.length; i++) {
   const cp = cape[i];
   let da = Math.abs(cp.az - az);
   if (da > Math.PI) da = Math.PI * 2 - da;
   if (cp.r === R2 - 1 && da <= 0.16 && cp.ly < localHemY) localHemY = cp.ly;
   if (Math.abs(cp.ly - ly) > 0.05) continue;
   if (isLeft ? cp.c === C2 - 5 : cp.c === 4) edgeAz = Math.min(edgeAz, Math.abs(cp.az));
   if (da > 0.14) continue;
   if (cp.rad > capeRad) capeRad = cp.rad;
  }
  if (localHemY < 8 && ly < localHemY + 0.015) return 0; // cleanly below the short elbow-length cape hem
  const s = isLeft ? 1 : 0;
  // When an arm is out in front of the cape (out > 0.1), the front edge sweeps across ~95-125 deg behind that arm.
  const gate = (env.pose.out[s] > 0.1 ? Math.max(edgeAz + 0.48, 2.12) : edgeAz + marginAz);
  if (absAz < gate || capeRad < 0) return 0; // in front of open cape edge or below hem
  return Math.max(0, rad - capeRad);
 };

 const skinMeshes = rika.meshes.filter(m => m.skeleton && !m.metadata?.moonforestOutline && m.material?.name !== 'rika-head');
 let worstBody = 0, worstSheath = 0;
 for (const m of skinMeshes) {
  m.skeleton.prepare(true);
  const pd = m.getPositionData(true, true);
  const armAt = m.getVerticesData('armAt');
  const bm = m.computeWorldMatrix(true).m;
  for (let i = 0; i < pd.length; i += 9) {
   const a = armAt ? armAt[i / 3] : -1;
   if (a >= 0) {
    const s = a >= 10 ? 1 : 0;
    const posAlong = a >= 10 ? a - 10 : a;
    // Never skip upper arm / white puff sleeve vertices (posAlong < 1.15); only forearm bracer & hand may emerge in front.
    if (upperOnly && posAlong >= 1.15) continue;
    if (env.pose.cut[s] < 3.95 && posAlong >= Math.max(1.15, env.pose.cut[s] - 0.15)) continue;
    if (posAlong > 2.2) continue;
   }
   const wx = pd[i] * bm[0] + pd[i + 1] * bm[4] + pd[i + 2] * bm[8] + bm[12];
   const wy = pd[i] * bm[1] + pd[i + 1] * bm[5] + pd[i + 2] * bm[9] + bm[13];
   const wz = pd[i] * bm[2] + pd[i + 1] * bm[6] + pd[i + 2] * bm[10] + bm[14];
   const [lx, ly, lz] = toLocal(wx, wy, wz);
   const p = checkPoint(lx, ly, lz);
   if (p > worstBody) worstBody = p;
  }
 }

 const sheathMesh = rika.sheath?.meshes?.[0];
 if (sheathMesh && sheathMesh.isEnabled()) {
  const sm = sheathMesh.computeWorldMatrix(true).m;
  const sp = sheathMesh.getVerticesData('position');
  for (let i = 0; i < sp.length; i += 3) {
   const sx = sp[i] * sm[0] + sp[i + 1] * sm[4] + sp[i + 2] * sm[8] + sm[12];
   const sy = sp[i] * sm[1] + sp[i + 1] * sm[5] + sp[i + 2] * sm[9] + sm[13];
   const sz = sp[i] * sm[2] + sp[i + 1] * sm[6] + sp[i + 2] * sm[10] + sm[14];
   const [lx, ly, lz] = toLocal(sx, sy, sz);
   const p = checkPoint(lx, ly, lz);
   if (p > worstSheath) worstSheath = p;
  }
 }
 return {body: worstBody, sheath: worstSheath};
}

test('standing fur cape hugs shoulders, stays below max width cap, does not bell-flare below, and flutters naturally across motions', async t => {
 chooseCloak('fur');
 const st = newRikaStage();
 t.after(() => st.release());
 const p = await newRikaPlayer(st, {newRika: true});
 const {rika} = p.played, {cloak} = rika;
 for (let i = 0; i < 400 && !cloak.ready; i++) await new Promise(done => setTimeout(done, 10));
 assert.equal(cloak.worn, 'fur');
 assert.ok(cloak.ready);

 const step = n => { for (let i = 0; i < n; i++) newRikaStep(st, [p], 1 / 60); };
 step(90);

 const made = cloak.cape.made;
 const stand = capeBoundsLocal(rika, made);
 t.diagnostic(`standing cape: maxW=${stand.maxWidth.toFixed(3)}m shoulderW=${stand.shoulderWidth.toFixed(3)}m armW=${stand.armWidth.toFixed(3)}m lowerW=${stand.lowerWidth.toFixed(3)}m span=${stand.heightSpan.toFixed(3)}m hemZ=${stand.hemZ.toFixed(3)}m`);

 // Upper bound on standing cape width (short elbow-length A-line cape, 2027-01-02 rika-design-0102.jpg):
 // hugs shoulders (<=0.40m) and flares cleanly into an even A-line down to elbow height without shoulder puffing.
 assert.ok(stand.maxWidth <= 0.56, `standing cape max width ${stand.maxWidth.toFixed(3)}m exceeds 0.56m cap`);
 assert.ok(stand.armWidth <= 0.56, `standing elbow-band width ${stand.armWidth.toFixed(3)}m still flares wider than 0.56m`);
 assert.ok(stand.shoulderWidth <= 0.40, `shoulder width ${stand.shoulderWidth.toFixed(3)}m still puffs out (>0.40m)`);
 // Short elbow-length cape span (~0.34..0.48 m from collar to flat elbow hem).
 assert.ok(stand.heightSpan >= 0.34 && stand.heightSpan <= 0.48, `cape length span ${stand.heightSpan.toFixed(3)}m out of expected range`);
 // Fur collar, crescent clasp and chest bunny brooch remain intact.
 const names = cloak.meshes.map(m => m.name);
 for (const need of ['rika-fur-cape', 'rika-cape-fur', 'rika-cape-hare', 'rika-cape-bunny']) {
  assert.ok(names.includes(need), `missing cape piece ${need}`);
 }

 // Motion checks: standing, walking, running (flutter!), stopping (returns!), drawing sword, attacking, rolling.
 // (Riding is verified triangle-by-triangle in tests/v04-rika-new-horse.test.js.)
 let runHemZ = stand.hemZ;
 const runMove = (label, frames, init) => {
  init();
  let worstB = 0, worstS = 0;
  for (let i = 0; i < frames; i++) {
   newRikaStep(st, [p], 1 / 60);
   if (i % 12 === 11) {
    const ov = worstRealProtrusion(rika, made);
    worstB = Math.max(worstB, ov.body);
    worstS = Math.max(worstS, ov.sheath);
    if (label === 'run') runHemZ = Math.min(runHemZ, capeBoundsLocal(rika, made).hemZ);
   }
  }
  t.diagnostic(`${label}: maxBodyProtrude=${(worstB * 1000).toFixed(1)}mm maxSheathProtrude=${(worstS * 1000).toFixed(1)}mm`);
  assert.ok(worstB < 0.015, `${label}: body/arm protruded outside cape by ${(worstB * 1000).toFixed(1)}mm`);
  assert.ok(worstS < 0.015, `${label}: scabbard protruded outside cape by ${(worstS * 1000).toFixed(1)}mm`);
 };

 runMove('stand', 40, () => {});
 runMove('walk', 75, () => { p.move.y = 0.35; });
 runMove('run', 75, () => { p.move.y = 1.0; p.controller.setSprintHeld(true, 1); });
 // Verify fast-rikacloth (cloth.isQuiet()) never freezes the cape mid-settle right after stopping from a sprint.
 p.controller.setSprintHeld(false); p.move.y = 0;
 let quietWhileWide = false;
 for (let i = 0; i < 18; i++) {
  newRikaStep(st, [p], 1 / 60);
  const w = capeBoundsLocal(rika, made).lowerWidth;
  if (w > 0.52 && made.cloth.isQuiet()) quietWhileWide = true;
 }
 assert.equal(quietWhileWide, false, 'cloth.isQuiet() must stay false while post-stop lift/tent is still settling');
 runMove('stop', 72, () => {});
 const afterStop = capeBoundsLocal(rika, made);
 assert.ok(stand.hemZ - runHemZ >= 0.04, `cape must trail back while running (stand=${stand.hemZ.toFixed(3)}m run=${runHemZ.toFixed(3)}m)`);
 assert.ok(afterStop.maxWidth <= 0.58, `after stopping, cape must settle back under 0.58m (got ${afterStop.maxWidth.toFixed(3)}m)`);
 assert.ok(afterStop.lowerWidth <= 0.50, `after stopping, lower cape must settle back under 0.50m (got ${afterStop.lowerWidth.toFixed(3)}m)`);
 runMove('draw-and-attack', 100, () => { p.attack(); });
 // Upper arm and white puff sleeve (armAt < 1.15) must never be depth-pulled ahead of the dark cape during attacks;
 // only forearm bracer, wrist, hand and sword past the elbow hem may pull ahead.
 assert.ok(made.over[0] > 0 && made.over[1] >= 1.15, `drawn sword right-arm depth-pull start ${made.over[1].toFixed(3)} must stay >=1.15 below puff sleeve`);
 runMove('roll', 90, () => { p.move.y = 1.0; p.dodge(); });
 runMove('settle', 75, () => { p.move.y = 0; });
 // Also verify full 4-hit combo (hits 1, 2, 3, 4) upper-arm / puff-sleeve protrusion (previously untested!).
 for (const hit of [1, 2, 3, 4]) {
  p.attack();
  let worstUpper = 0;
  for (let i = 0; i < 42; i++) {
   newRikaStep(st, [p], 1 / 60);
   if (i % 7 === 6) {
    const ov = worstRealProtrusion(rika, made, {upperOnly: true});
    worstUpper = Math.max(worstUpper, ov.body);
   }
  }
  t.diagnostic(`combo-hit-${hit}: maxUpperArmProtrude=${(worstUpper * 1000).toFixed(1)}mm`);
  assert.ok(worstUpper < 0.015, `combo-hit-${hit}: upper arm/puff sleeve protruded ${(worstUpper * 1000).toFixed(1)}mm`);
 }

 p.dispose();
});
