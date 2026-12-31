// 0.4 Vom Tag pose: blade hangs back and down (30-45 deg) over the right shoulder, keeping the
// current standing legs and keeping the face clear, with all 16 hung transitions meeting the held pose.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix, Vector3 } from '@babylonjs/core';
import { BLADE, HELD, SHOWN } from '../src/v03/rika-new/page/src/grasp-table.js';
import { TURN } from '../src/v03/rika-new/page/src/motions/stance.js';
import { chooseCloak, forgetCloak } from '../src/v03/rika-new/cloak.js';
import { newRikaPlayer, newRikaStage, newRikaStep } from './helpers/new-rika-stage.js';
import { createMeter } from './helpers/joint-angles.js';

function decodeBlade(text) {
  const s = atob(text);
  const w = new Float32Array(s.length >> 1);
  for (let n = 0; n < w.length; n++) {
    let v = s.charCodeAt(n * 2) | (s.charCodeAt(n * 2 + 1) << 8);
    if (v > 32767) v -= 65536;
    w[n] = n % 7 < 3 ? v / 20000 : v / 32767;
  }
  return w;
}

function quatGapDeg(a, b) {
  const dot = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]);
  const dotH = Math.abs((-a[2]) * b[0] + a[3] * b[1] + a[0] * b[2] + (-a[1]) * b[3]);
  return 2 * Math.acos(Math.min(1, Math.max(dot, dotH))) * 180 / Math.PI;
}

test('vom Tag defaults to hung behind the back and all 16 hung ways meet SHOWN["hung vom_tag"]', () => {
  assert.equal(TURN.tagBlade, 0);
  const shown = SHOWN['hung vom_tag'];
  assert.ok(Array.isArray(shown) && shown.length === 7);
  assert.ok(Array.isArray(HELD['hung vom_tag']) && HELD['hung vom_tag'].length === 6);

  const keys = Object.keys(BLADE).filter(k => k.startsWith('hung '));
  assert.equal(keys.length, 16);
  for (const k of keys) {
    const w = decodeBlade(BLADE[k]);
    const n = w.length / 7;
    const idx = k.endsWith('>vom_tag') ? (n - 1) * 7 : 0;
    const posGap = Math.hypot(w[idx] - shown[0], w[idx + 1] - shown[1], w[idx + 2] - shown[2]);
    const rotGap = quatGapDeg([w[idx + 3], w[idx + 4], w[idx + 5], w[idx + 6]], shown.slice(3));
    assert.ok(posGap < 0.002, `${k} pos gap ${(posGap * 100).toFixed(2)} cm`);
    assert.ok(rotGap < 0.5, `${k} rot gap ${rotGap.toFixed(2)} deg`);
  }
});

test('held vom Tag hangs 30-45 deg behind the right shoulder, keeps face clear, legs set, joints in bounds, and clears cape/head/shoulder by >= 2 cm', async t => {
  forgetCloak();
  chooseCloak('fur');
  const st = newRikaStage();
  let p = null;
  t.after(() => { p?.dispose(); forgetCloak(); st.release(); });
  p = await newRikaPlayer(st, { newRika: true });
  const { rig, root, rika } = p.played.rika;
  const cloak = p.played.rika.cloak;
  for (let w = 0; w < 60 && !cloak.ready; w++) await new Promise(r => setTimeout(r, 20));
  assert.equal(cloak.ready, true, 'fur cloak loaded');

  const rows = rig.joints.filter(j => j.restQ && !/cloth|puff|half_|bust|fold|scapula|trap|delt|sleeve|^pit|axfront|axrear|^elbow[LR]$/i.test(j.name));
  const index = new Map(rows.map((j, i) => [j, i]));
  const nodes = rows.map(j => {
    let up = j;
    do up = up.parent < 0 ? null : rig.joints[up.parent];
    while (up && !index.has(up));
    return { name: j.name, parent: up ? index.get(up) : -1, bind: [...Matrix.Compose(j.node.scaling, j.restQ, j.restP).m] };
  });
  const [l, r] = rika.hinge ?? [];
  const meter = createMeter(nodes, l ? { flexTo: { L: l, R: r } } : {});
  const line = n => {
    const up = [];
    for (let k = n; k?.computeWorldMatrix; k = k.parent) up.push(k);
    while (up.length) up.pop().computeWorldMatrix(true);
    return n.getAbsolutePosition().clone();
  };

  for (let i = 0; i < 30; i++) newRikaStep(st, [p], 1 / 60);
  p.attack();
  for (let i = 0; i < 100; i++) newRikaStep(st, [p], 1 / 60);
  p.guard('vom_tag');

  let checked = false;
  for (let i = 0; i < 120; i++) {
    newRikaStep(st, [p], 1 / 60, () => {
      if (i !== 119) return;
      checked = true;
      const ang = meter.measure(k => { line(rows[k].node); return rows[k].node.getWorldMatrix().m; });
      const sw = p.sword;
      line(sw);
      const sm = sw.getWorldMatrix().m;
      const posData = sw.getVerticesData('position');
      let minY = 1e9, maxY = -1e9;
      for (let k = 1; k < posData.length; k += 3) {
        if (posData[k] < minY) minY = posData[k];
        if (posData[k] > maxY) maxY = posData[k];
      }
      const swordPt = ly => new Vector3(sm[12] + sm[4] * ly, sm[13] + sm[5] * ly, sm[14] + sm[6] * ly);
      const tip = swordPt(minY), guard = swordPt(0.58), pommel = swordPt(maxY);
      const bladeDir = tip.subtract(guard).normalize();
      const yaw = p.actor.rotation.y;
      const c = Math.cos(-yaw), s = Math.sin(-yaw);
      const toActor = v => {
        const d = v.subtract(root.position);
        return new Vector3(d.x * c + d.z * s, d.y, -d.x * s + d.z * c);
      };
      const bLocal = new Vector3(bladeDir.x * c + bladeDir.z * s, bladeDir.y, -bladeDir.x * s + bladeDir.z * c);
      const downDeg = Math.atan2(-bLocal.y, Math.hypot(bLocal.x, bLocal.z)) * 180 / Math.PI;
      assert.ok(bLocal.z < -0.5, `blade should point behind her back, got z=${bLocal.z.toFixed(3)}`);
      assert.ok(downDeg >= 30 && downDeg <= 45, `blade angle ${downDeg.toFixed(1)} deg outside 30-45`);

      const headA = toActor(line(rig.joint('Head').node));
      const lHandA = toActor(line(rig.joint('LeftHand').node));
      const rHandA = toActor(line(rig.joint('RightHand').node));
      const guardA = toActor(guard), pommelA = toActor(pommel);
      assert.ok(pommelA.y > guardA.y + 0.05 && pommelA.z > guardA.z + 0.05, 'pommel should sit forward and above guard');
      assert.ok(lHandA.x < headA.x - 0.10 && rHandA.x < headA.x - 0.15 && guardA.x < headA.x - 0.10, 'hands and hilt stay right of face');

      // Legs stay apart with left foot forward
      const lFootA = toActor(line(rig.joint('LeftFoot').node));
      const rFootA = toActor(line(rig.joint('RightFoot').node));
      assert.ok(lFootA.x - rFootA.x > 0.20, 'feet stay apart');
      assert.ok(lFootA.z - rFootA.z > 0.30, 'left foot stays forward');

      // Joint angle rules: wrists < 35, elbows < 145, forearm twist < 80
      for (const k of ['L.wristFlex', 'R.wristFlex', 'L.wristSide', 'R.wristSide']) {
        assert.ok(Math.abs(ang[k]) < 35, `${k}=${ang[k].toFixed(1)}`);
      }
      for (const k of ['L.elbow', 'R.elbow']) {
        assert.ok(ang[k] < 145, `${k}=${ang[k].toFixed(1)}`);
      }
      for (const k of ['L.foreTwist', 'R.foreTwist']) {
        assert.ok(Math.abs(ang[k]) < 80, `${k}=${ang[k].toFixed(1)}`);
      }

      // Blade clearance >= 2 cm from head, right shoulder, and fur cape
      const bladePts = [];
      for (let idx = 0; idx <= 20; idx++) bladePts.push(swordPt(0.48 + (minY - 0.48) * (idx / 20)));
      const minMeshDist = (meshes, boneFilter) => {
        let best = 1e9;
        const tmp = new Vector3();
        for (const mesh of meshes) {
          if (!mesh.isEnabled() || !mesh.isVisible || /outline|ink|silhouette/i.test(mesh.name)) continue;
          const vp = mesh.getVerticesData('position');
          if (!vp) continue;
          line(mesh);
          const wm = mesh.getWorldMatrix();
          const skel = mesh.skeleton;
          let mats = null, bones = null;
          if (skel) { skel.prepare(); mats = skel.getTransformMatrices(mesh); bones = skel.bones; }
          const bi = skel ? mesh.getVerticesData('matricesIndices') : null;
          const bw = skel ? mesh.getVerticesData('matricesWeights') : null;
          const stride = vp.length / 3 > 2500 ? 2 : 1;
          for (let vi = 0; vi < vp.length / 3; vi += stride) {
            let domBone = '';
            const x = vp[vi * 3], y = vp[vi * 3 + 1], z = vp[vi * 3 + 2];
            if (mats && bi && bw) {
              let sx = 0, sy = 0, sz = 0, bwMax = -1;
              for (let k = 0; k < 4; k++) {
                const w = bw[vi * 4 + k];
                if (w <= 0) continue;
                const bIdx = bi[vi * 4 + k];
                if (w > bwMax) { bwMax = w; domBone = bones?.[bIdx]?.name || ''; }
                const o = bIdx * 16;
                sx += w * (x * mats[o] + y * mats[o + 4] + z * mats[o + 8] + mats[o + 12]);
                sy += w * (x * mats[o + 1] + y * mats[o + 5] + z * mats[o + 9] + mats[o + 13]);
                sz += w * (x * mats[o + 2] + y * mats[o + 6] + z * mats[o + 10] + mats[o + 14]);
              }
              tmp.set(sx, sy, sz);
              Vector3.TransformCoordinatesToRef(tmp, wm, tmp);
            } else {
              tmp.set(x, y, z);
              Vector3.TransformCoordinatesToRef(tmp, wm, tmp);
            }
            if (boneFilter && !boneFilter(domBone)) continue;
            for (const bp of bladePts) {
              const d = Math.hypot(tmp.x - bp.x, tmp.y - bp.y, tmp.z - bp.z);
              if (d < best) best = d;
            }
          }
        }
        return best;
      };
      const bodyMeshes = st.scene.meshes.filter(m => !p.container.meshes.includes(m) && !cloak.meshes.includes(m) && m !== sw && !/sword|sheath|scabbard/i.test(m.name));
      const headClear = minMeshDist(bodyMeshes, b => /Head|Neck|Hair/i.test(b));
      const shoulderClear = minMeshDist(bodyMeshes, b => /RightShoulder|RightArm|delt_R|scapula_R/i.test(b));
      const capeClear = minMeshDist(cloak.meshes, null);
      t.diagnostic(`down=${downDeg.toFixed(1)}deg clear(cm): head=${(headClear * 100).toFixed(2)}, rShoulder=${(shoulderClear * 100).toFixed(2)}, furCape=${(capeClear * 100).toFixed(2)}`);
      assert.ok(headClear >= 0.02, `head clearance ${(headClear * 100).toFixed(2)} cm < 2 cm`);
      assert.ok(shoulderClear >= 0.02, `shoulder clearance ${(shoulderClear * 100).toFixed(2)} cm < 2 cm`);
      assert.ok(capeClear >= 0.02, `fur cape clearance ${(capeClear * 100).toFixed(2)} cm < 2 cm`);
    });
  }
  assert.equal(checked, true);
});
