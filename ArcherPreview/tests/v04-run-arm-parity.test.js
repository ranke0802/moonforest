// Regression test for Priority 1 (2027-01-02): running arms must never jitter or get sliced by
// fur-cape arm-over depth pull, sheath-rest must never throttle with a multi-frame skip, and
// nativeRika idle bypass must stay opt-in (default OFF) so idle->run / stroll->run transitions match 48ab445a.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Quaternion} from '@babylonjs/core';
import {nativeRikaOn} from '../src/v03/native-rika-fast.js';
import {chooseCloak, forgetCloak} from '../src/v03/rika-new/cloak.js';
import {newRikaPlayer, newRikaStage, newRikaStep} from './helpers/new-rika-stage.js';

const S23_DT = [0.032, 0.025, 0.049, 0.033, 0.026, 0.056, 0.034, 0.024, 0.047, 0.033, 0.062, 0.028];
const qAng = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w))) * 180 / Math.PI;

test('sheath-rest has no 85ms throttle skip and nativeRika defaults off', () => {
  assert.equal(nativeRikaOn(), false, 'nativeRika idle bypass must default off');
  const sheathSrc = readFileSync(new URL('../src/v03/rika-new/page/src/sheath-rest.js', import.meta.url), 'utf8');
  assert.equal(/sheathAcc\s*\+\s*dt/.test(sheathSrc), false, 'sheath-rest must not skip frames with multi-frame accumulator');
});

test('sheathed running with fur cape keeps 48ab445a arm-over depth pull (c - 0.12) and smooth arm motion across 60fps, 30fps, jitter, sprint and turns', async t => {
  forgetCloak();
  chooseCloak('fur');
  const st = newRikaStage();
  let p = null;
  t.after(() => { p?.dispose(); forgetCloak(); st.release(); });
  p = await newRikaPlayer(st, {newRika: true});
  const cloak = p.played.rika.cloak;
  for (let w = 0; w < 100 && !cloak.ready; w++) await new Promise(r => setTimeout(r, 15));
  assert.equal(cloak.ready, true);

  p.controller.setMovementSpeedMultipliers?.({walk: 1.35, sprint: 1.8});
  // Settle idle
  for (let i = 0; i < 45; i++) newRikaStep(st, [p], 1 / 60);

  const made = cloak.cape.made;
  const {rig} = p.played.rika;
  const maxOverDrift = {r: 0, l: 0};
  let maxCutJump = 0;
  let prevOverR = null, prevOverL = null;
  let prevLA = null, prevRA = null, maxStep60 = 0;

  // 1) Steady 60fps sheathed forward run: arm-over must match c - 0.12 (never clamped to 0.58 or shifted by +0.16!)
  p.move.x = 0; p.move.y = 1;
  for (let i = 0; i < 60; i++) {
    newRikaStep(st, [p], 1 / 60, () => {
      const cutR = made.env.pose.cut[0], cutL = made.env.pose.cut[1];
      if (cutR < 3.95) maxOverDrift.r = Math.max(maxOverDrift.r, Math.abs(made.over[1] - (cutR - 0.12)));
      if (cutL < 3.95) maxOverDrift.l = Math.max(maxOverDrift.l, Math.abs(made.over[4] - (cutL - 0.12)));
      if (i >= 15) {
        const la = rig.joint('LeftArm').node.rotationQuaternion.clone();
        const ra = rig.joint('RightArm').node.rotationQuaternion.clone();
        if (prevLA) {
          maxStep60 = Math.max(maxStep60, qAng(prevLA, la), qAng(prevRA, ra));
        }
        prevLA = la; prevRA = ra;
      }
    });
  }
  assert.ok(maxOverDrift.r < 1e-4, `sheathed right arm over[1] drifted ${maxOverDrift.r.toFixed(4)} from c - 0.12`);
  assert.ok(maxOverDrift.l < 1e-4, `sheathed left arm over[4] drifted ${maxOverDrift.l.toFixed(4)} from c - 0.12`);
  assert.ok(maxStep60 < 14, `60fps steady run upper-arm step ${maxStep60.toFixed(1)} deg exceeded 14 deg`);

  // 2) Jittery 30fps sprint + turns + stroll<->run transitions must never push sheathed over[1]/over[4] past c - 0.12
  for (let i = 0; i < 60; i++) {
    const dt = S23_DT[i % S23_DT.length];
    p.move.x = i >= 20 && i < 40 ? Math.sin(i * 0.35) : 0;
    p.move.y = i >= 40 && i < 50 ? 0.32 : 1;
    p.controller.setSprintHeld?.(i < 20);
    newRikaStep(st, [p], dt, () => {
      const cutR = made.env.pose.cut[0], cutL = made.env.pose.cut[1];
      if (cutR < 3.95) assert.ok(Math.abs(made.over[1] - (cutR - 0.12)) < 1e-4);
      if (cutL < 3.95) assert.ok(Math.abs(made.over[4] - (cutL - 0.12)) < 1e-4);
      if (prevOverR != null && made.over[0] > 0) maxCutJump = Math.max(maxCutJump, Math.abs(made.over[1] - prevOverR));
      if (prevOverL != null && made.over[3] > 0) maxCutJump = Math.max(maxCutJump, Math.abs(made.over[4] - prevOverL));
      prevOverR = made.over[1]; prevOverL = made.over[4];
    });
  }
  assert.ok(maxCutJump < 1.5, `unexpected cape depth-pull discontinuity ${maxCutJump.toFixed(2)}`);

  // 3) Drawn sword still guards right shoulder yoke (>=0.58) without shifting past c - 0.12
  p.move.x = 0; p.move.y = 0; p.controller.setSprintHeld?.(false);
  p.attack();
  for (let i = 0; i < 80; i++) newRikaStep(st, [p], 1 / 60);
  assert.ok(made.over[0] > 0 && made.over[1] >= 0.575, `drawn sword right-arm over[1]=${made.over[1].toFixed(3)} must protect shoulder yoke >= 0.58`);
});
