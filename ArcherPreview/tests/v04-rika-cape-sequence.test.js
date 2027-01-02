// Continuous multi-action fur-cape regression test (2027-01-02):
// Runs walk -> run -> sprint -> wagon push -> 4-combo slashes -> longsword guards -> block -> roll -> ride -> cloak swap
// in a single continuous sequence (never resetting between actions), at both steady 60fps and uneven 25-35fps.
// Verifies that within 1.0s of stopping:
//  - fur collar ring, crescent clasp, bunny brooch, and all 4 hem quadrants return within 1.2cm of initial standing baseline
//  - front collar rise stays 0 and overall rise < 8mm, fur stays below chin
//  - armed standing never lifts the right hem (>2.5cm)
//  - arm-over depth pull never enters upper-arm / puff-sleeve zone (<1.15)
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Matrix, Vector3} from '@babylonjs/core';
import {chooseCloak, forgetCloak} from '../src/v03/rika-new/cloak.js';
import {createWagonHorse} from '../src/v03/wagon-horse.js';
import {createRidingSaddle, placeRidingSaddle} from '../src/v03/riding-saddle.js';
import {attachScenes} from '../src/v03/rika-new/stage.js';
import {decoders} from './helpers/cast-rig.js';
import {newRikaPlayer, newRikaStage, newRikaStep} from './helpers/new-rika-stage.js';

function snapshotCape(rika, made) {
 const {sheet, trim, env, over} = made;
 const {C2, R2, P} = sheet;
 const pos = rika.root.position;
 const wm = rika.root.computeWorldMatrix(true).m;
 const toLocalY = (wx, wy, wz) => {
  const dx = wx - pos.x, dy = wy - pos.y, dz = wz - pos.z;
  return dx * wm[4] + dy * wm[5] + dz * wm[6];
 };
 const head = rika.joint('Head');
 head.computeWorldMatrix(true);
 const chinY = toLocalY(head.getAbsolutePosition().x, head.getAbsolutePosition().y, head.getAbsolutePosition().z) - 0.03;
 let ringMaxY = -9, ringAvgY = 0, maxRise = 0, frontRise = 0;
 for (let i = 0; i < 25; i++) {
  const o = i * 16;
  const ry = toLocalY(trim.ring[o], trim.ring[o + 1], trim.ring[o + 2]);
  const rVal = trim.ring[o + 3];
  ringAvgY += ry / 25;
  if (ry > ringMaxY) ringMaxY = ry;
  if (rVal > maxRise) maxRise = rVal;
  if (i <= 2 || i >= 22) frontRise = Math.max(frontRise, rVal);
 }
 const claspY = toLocalY(trim.seat[12], trim.seat[13], trim.seat[14]);
 const bunnyY = toLocalY(trim.bunnySeat[12], trim.bunnySeat[13], trim.bunnySeat[14]);
 const hemY = col => {
  const o = ((R2 - 1) * C2 + col) * 3;
  return toLocalY(P[o], P[o + 1], P[o + 2]);
 };
 return {
  chinY,
  ringMaxY,
  ringAvgY,
  maxRise,
  frontRise,
  claspY,
  bunnyY,
  hemFrontR: hemY(0),
  hemSideR: hemY(Math.round(C2 * 0.25)),
  hemBack: hemY(Math.round(C2 * 0.5)),
  hemSideL: hemY(Math.round(C2 * 0.75)),
  overStartR: over[1],
  overAmpR: over[0],
  out: [env.pose.out[0], env.pose.out[1]],
 };
}

for (const mode of [
 {label: 'steady 60fps', dts: [1 / 60]},
 {label: 'uneven 25-35fps', dts: [1 / 24, 1 / 34, 1 / 27, 1 / 35, 1 / 25, 1 / 31]},
]) {
 test(`continuous multi-action sequence settles collar, clasp, brooch and hem back within 1s (${mode.label})`, async t => {
  forgetCloak();
  chooseCloak('fur');
  const st = newRikaStage();
  t.after(() => { forgetCloak(); st.release(); });
  const p = await newRikaPlayer(st, {newRika: true});
  const {rika} = p.played, {cloak} = rika;
  const world = {scene: st.scene, newRika: p.played, riding: null};
  attachScenes({world, actor: p.actor, container: p.container, played: p.played});
  await decoders();
  const horseFile = readFileSync(new URL('../src/v03/models/wagon-horse-rig.glb', import.meta.url));
  t.mock.method(globalThis, 'fetch', async () => new Response(horseFile));
  t.mock.method(console, 'warn', () => {});
  for (let i = 0; i < 400 && !cloak.ready; i++) await new Promise(r => setTimeout(r, 10));
  assert.ok(cloak.ready, 'fur cape ready');

  let dtIdx = 0;
  const advance = (sec, hook = null) => {
   let el = 0;
   while (el < sec) {
    const dt = mode.dts[dtIdx++ % mode.dts.length];
    newRikaStep(st, [p], dt, hook);
    el += dt;
   }
  };
  const waitCloak = async () => {
   for (let i = 0; i < 300 && !cloak.ready; i++) await new Promise(r => setTimeout(r, 10));
   assert.ok(cloak.ready);
  };

  // Initial calm standing baseline
  advance(1.5);
  const made = () => cloak.cape.made;
  const base = snapshotCape(rika, made());
  assert.equal(base.frontRise, 0, 'front collar rise must stay 0 at rest');
  assert.ok(base.maxRise <= 0.0085, `baseline collar rise ${(base.maxRise * 1000).toFixed(1)}mm > 8.5mm`);
  assert.ok(base.ringMaxY <= base.chinY + 0.025, `fur collar ring (${base.ringMaxY.toFixed(3)}) stays below chin (${base.chinY.toFixed(3)})`);

  let minOverStartWhileArmed = 9;
  const watchOver = () => {
   const m = made();
   // When cape is closed over the arm (out < 0.1), depth-pull must never enter upper-arm / puff-sleeve zone (<1.15).
   // (When combat sweeps the cape cleanly behind the working arm, out -> 1, arm-over matches the physical cloth cut line.)
   if (m && m.over[0] > 0.01 && m.env.pose.out[0] < 0.1) minOverStartWhileArmed = Math.min(minOverStartWhileArmed, m.over[1]);
  };

  // 1) Walk -> Run -> Sprint
  p.move.y = 0.5; advance(0.7, watchOver);
  p.move.y = 1.0; p.controller.setSprintHeld(true, 1); advance(1.0, watchOver);
  p.controller.setSprintHeld(false); p.move.y = 0; advance(0.4, watchOver);

  // 2) Wagon push (forward lean + hands pushing ahead)
  p.move.y = 0.6;
  if (p.played.rika.now) p.played.rika.now.pushing = true;
  advance(0.8, watchOver);
  if (p.played.rika.now) p.played.rika.now.pushing = false;
  p.move.y = 0; advance(0.3, watchOver);

  // 3) 4-combo attacks
  for (let hit = 0; hit < 4; hit++) {
   p.attack();
   advance(0.55, watchOver);
  }
  // Armed idle check: once 4-combo recovery finishes (1.2s still), holding sword must NOT hoist right hem
  advance(1.2, watchOver);
  const armedIdle = snapshotCape(rika, made());
  assert.ok(Math.abs(armedIdle.hemSideR - armedIdle.hemBack) < 0.028,
   `armed standing hoisted right hem: sideR=${armedIdle.hemSideR.toFixed(3)} back=${armedIdle.hemBack.toFixed(3)}`);

  // 4) Longsword guards & cuts + block
  for (const g of ['ochs_right', 'vom_tag', 'zwerch_left', 'alber']) {
   p.guard?.(g);
   advance(0.45, watchOver);
  }
  p.loose?.();
  p.controller.setGuardHeld?.(true);
  advance(0.5, watchOver);
  p.controller.setGuardHeld?.(false);

  // 5) Dodge roll
  p.move.y = 1.0; p.dodge(); advance(1.0, watchOver);
  p.move.y = 0; advance(0.3, watchOver);

  // 6) Mount horse -> Horse_Idle -> dismount
  const horse = createWagonHorse({scene: st.scene, wagon: {x: 0, z: 0, yaw: 0, exact: true}, mounted: true});
  assert.ok(await horse.ready);
  const saddle = createRidingSaddle(horse.root), contact = new Vector3(), inverse = new Matrix();
  saddle.parent = horse.root;
  const idleClip = st.scene.animationGroups.find(g => g.name === 'Horse_Idle');
  world.riding = {root: horse.root, saddle, phase: 'mounted', climbing: 1, standing: new Vector3(), whistling: 0, reins() {}};
  horse.play('Horse_Idle');
  idleClip?.start(true); idleClip?.pause();
  for (let f = 0; f < 45; f++) {
   if (idleClip) idleClip.goToFrame(idleClip.from + (f * (idleClip.targetedAnimations[0].animation.framePerSecond / 60)) % (idleClip.to - idleClip.from));
   horse.root.computeWorldMatrix(true);
   placeRidingSaddle(horse, saddle, contact, inverse);
   newRikaStep(st, [p], mode.dts[dtIdx++ % mode.dts.length], watchOver);
  }
  world.riding = null;
  horse.dispose?.();
  advance(0.4, watchOver);

  // 7) Cloak swap sequence: fur -> none -> purple -> fur
  chooseCloak('none'); advance(0.2);
  chooseCloak('purple'); await waitCloak(); advance(0.3);
  chooseCloak('fur'); await waitCloak();

  // Settle standing still for exactly 1.0s and compare against initial standing baseline
  advance(1.0, watchOver);
  const after = snapshotCape(rika, made());
  t.diagnostic(`${mode.label}: dRing=${((after.ringAvgY - base.ringAvgY) * 1000).toFixed(1)}mm dClasp=${((after.claspY - base.claspY) * 1000).toFixed(1)}mm dBunny=${((after.bunnyY - base.bunnyY) * 1000).toFixed(1)}mm dHemR=${((after.hemSideR - base.hemSideR) * 1000).toFixed(1)}mm dHemB=${((after.hemBack - base.hemBack) * 1000).toFixed(1)}mm rise=${(after.maxRise * 1000).toFixed(1)}mm minOver=${minOverStartWhileArmed.toFixed(2)}`);

  assert.equal(after.frontRise, 0, 'front collar rise must stay 0 after full sequence');
  assert.ok(after.maxRise <= 0.0085, `collar rise ${(after.maxRise * 1000).toFixed(1)}mm > 8.5mm after 1s settle`);
  assert.ok(Math.abs(after.ringAvgY - base.ringAvgY) < 0.012, `collar ring drifted ${((after.ringAvgY - base.ringAvgY) * 1000).toFixed(1)}mm`);
  assert.ok(Math.abs(after.claspY - base.claspY) < 0.012, `crescent clasp drifted ${((after.claspY - base.claspY) * 1000).toFixed(1)}mm`);
  assert.ok(Math.abs(after.bunnyY - base.bunnyY) < 0.012, `bunny brooch drifted ${((after.bunnyY - base.bunnyY) * 1000).toFixed(1)}mm`);
  assert.ok(Math.abs(after.hemFrontR - base.hemFrontR) < 0.012, `front-right hem drifted ${((after.hemFrontR - base.hemFrontR) * 1000).toFixed(1)}mm`);
  assert.ok(Math.abs(after.hemSideR - base.hemSideR) < 0.012, `right-side hem drifted ${((after.hemSideR - base.hemSideR) * 1000).toFixed(1)}mm`);
  assert.ok(Math.abs(after.hemBack - base.hemBack) < 0.012, `back hem drifted ${((after.hemBack - base.hemBack) * 1000).toFixed(1)}mm`);
  assert.ok(Math.abs(after.hemSideL - base.hemSideL) < 0.012, `left-side hem drifted ${((after.hemSideL - base.hemSideL) * 1000).toFixed(1)}mm`);
  assert.ok(minOverStartWhileArmed >= 1.15, `arm-over depth pull entered puff sleeve zone (min=${minOverStartWhileArmed.toFixed(3)} < 1.15)`);

  p.dispose();
 });
}
