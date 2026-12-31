// Chapter 1 closing scene (home-letter): live 3D room upstairs at the inn with new Rika & Milona,
// replacing the old 2D painting while keeping the exact five lines across all five languages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix, NullEngine, Scene, Vector3 } from '@babylonjs/core';
import { parseHTML } from 'linkedom';
import { DIALOGUES } from '../src/v03/data/chapter1.js';
import { STAGE_SETS } from '../src/v03/data/chapter2/stage.js';
import { STAGE_PLAYS } from '../src/v03/party/stage-plays.js';
import { createStageDirector } from '../src/v03/party/stage-director.js';
import makeLetterNight, { LETTER_LAYOUT, LETTER_PROPS, PEN_GRIP_LOCAL } from '../src/v03/party/plays/letter-night.js';
import { attachScenes } from '../src/v03/rika-new/stage.js';
import { newRikaPlayer, newRikaStage, newRikaStep } from './helpers/new-rika-stage.js';
import { createMeter, over } from './helpers/joint-angles.js';
import * as en from '../src/v03/locales/en.js';
import * as ja from '../src/v03/locales/ja.js';
import * as vi from '../src/v03/locales/vi.js';
import * as zh from '../src/v03/locales/zh.js';

test('home-letter preserves the exact five lines in all five languages and removes the 2D painting in favor of the 3D letter stage', () => {
  const lines = DIALOGUES['home-letter'];
  assert.equal(lines.length, 5);
  assert.deepEqual(lines.map(l => l.who), ['여관 주인', '나', '나', '나', '']);
  assert.equal(lines[0].text, '…네가 편지를 쓰는 날도 다 오네.');
  assert.equal(lines[4].text, '편지를 접고 일지를 폈다. 첫 장의 날짜는 지난해 봄이었다.');
  for (const loc of [en, ja, vi, zh]) {
    const tr = loc.default?.story?.dialogues?.['home-letter'];
    assert.equal(tr?.length, 5);
  }
  assert.equal(lines.every(l => !l.illustration && !l.crop), true);
  assert.equal(lines[0].cue?.set, 'letter');
  assert.equal(lines[0].cue?.hour, 22);
  assert.deepEqual(lines.map(l => l.cue?.cam), ['milona', 'desk', 'rika', 'window', 'journal']);
  assert.equal(STAGE_SETS.letter.alone, true);
  assert.ok(STAGE_SETS.letter.hide?.includes('v03-moonlight-inn-guest-wing'), 'hides hollow exterior inn shell');
  assert.equal(typeof STAGE_PLAYS['letter-night'], 'function');
  // Inkwell sits completely outside both the open & closed journal footprints
  const { inkwell, journalOpen, journalClosed } = LETTER_PROPS;
  for (const [label, box] of [['journalOpen', journalOpen], ['journalClosed', journalClosed]]) {
    const dx = Math.max(0, Math.abs(inkwell.left - box.left) - box.w / 2);
    const dz = Math.max(0, Math.abs(inkwell.fwd - box.fwd) - box.d / 2);
    assert.ok(Math.hypot(dx, dz) > inkwell.r + 0.04, `inkwell overlaps ${label} (clearance=${Math.hypot(dx, dz).toFixed(3)})`);
  }
  // All 5 camera eyes sit cleanly inside the enclosed room bounds
  for (const [name, cam] of Object.entries(STAGE_SETS.letter.cams)) {
    const [r, a, u] = cam.eye;
    assert.ok(r > -2.0 && r < 2.0, `${name} eye r=${r} outside room`);
    assert.ok(a > -3.25 && a < -0.1, `${name} eye a=${a} outside room`);
    assert.ok(u > LETTER_LAYOUT.floor + 0.3 && u < LETTER_LAYOUT.floor + 2.3, `${name} eye u=${u} outside room`);
  }
});

test('stage-director opens the alone letter set in chapter 1 (party.on=false), runs all 5 shots, and restores player & meshes cleanly', async t => {
  const engine = new NullEngine(), scene = new Scene(engine);
  t.after(() => { scene.dispose(); engine.dispose(); });
  const { document: doc } = parseHTML('<html><head></head><body><div id="app"></div></body></html>');
  const actor = {
    position: new Vector3(-5.4, 0.12, 11.6),
    rotation: { y: 0.7 },
    metadata: { rikaNew: { toldCalls: [], told(...a) { this.toldCalls.push(a); }, scenes: { rested: false, rest() { this.rested = true; } } } },
    computeWorldMatrix() {},
  };
  const milonaPlaced = [];
  const milona = {
    npc: { id: 'innkeeper', yaw: 1.2 },
    visual: {
      height: 1.66, position: new Vector3(-3.4, 0.12, 10.6),
      settled: Promise.resolve(),
      roam() {}, face() {}, veil() {}, talk() {},
      place(x, y, z, yaw) { this.position.set(x, y, z); milonaPlaced.push([x, y, z, yaw]); },
    },
  };
  const camera = { fov: 0.8, radius: 10, beta: 1.2, alpha: 0, lowerRadiusLimit: 4, upperRadiusLimit: 22, minZ: 0.2 };
  const hours = [];
  const api = {
    world: { scene, mapId: 'village', camera, terrain: { heightAt: () => 0.12 } },
    getPlayer: () => actor,
    forwardYaw: () => 0,
    input: { suspended: false, setSuspended(v) { this.suspended = v; } },
  };
  const party = { on: false, stage() { throw new Error('party.stage must not be called for alone set'); } };
  const director = createStageDirector({
    doc, api, party,
    member: id => id === 'innkeeper' ? milona : null,
    others: () => [milona],
    sky: cue => { if (cue.hour != null) hours.push(cue.hour); },
    plays: { 'letter-night': async () => ({ default: makeLetterNight }) },
  });
  t.after(() => director.dispose());

  assert.equal(director.can('letter'), true);
  const meshBefore = scene.meshes.length;
  const up = await director.open(DIALOGUES['home-letter'][0].cue);
  assert.equal(up, true);
  assert.equal(director.active, true);
  assert.equal(director.alone, true);
  assert.deepEqual(hours, [22]);
  assert.ok(milonaPlaced.length > 0 && milonaPlaced.at(-1)[1] > 3.0, 'Milona placed in the upstairs room');
  assert.ok(actor.position.y > 3.0, 'Rika placed in the upstairs room');

  // Step through all 5 lines and check journal toggle & light count
  for (let i = 0; i < DIALOGUES['home-letter'].length; i++) {
    director.line(DIALOGUES['home-letter'][i], i === 0);
    for (let f = 0; f < 6; f++) director.update(1 / 30);
  }
  const sheet = scene.getMeshByName('v04-letter-sheet');
  const folded = scene.getMeshByName('v04-letter-folded');
  const jOpen = scene.getMeshByName('v04-letter-journal-open');
  assert.equal(sheet?.isEnabled(), false, 'open sheet hidden on line 5');
  assert.equal(folded?.isEnabled(), true, 'folded letter shown on line 5');
  assert.equal(jOpen?.isEnabled(), true, 'open journal shown on line 5');
  assert.ok(actor.metadata.rikaNew.toldCalls.length > 10, 'Rika write pose driven each frame');
  const triCount = scene.meshes.filter(m => m.name.startsWith('v04-letter-')).reduce((sum, m) => sum + Math.floor((m.getTotalIndices?.() ?? 0) / 3), 0);
  assert.ok(triCount > 100 && triCount < 8000, `letter room triangles=${triCount} within budget`);

  director.end();
  assert.equal(director.active, false);
  assert.ok(Math.hypot(actor.position.x - (-5.4), actor.position.z - 11.6) < 1e-4, 'player position restored');
  assert.equal(actor.metadata.rikaNew.scenes.rested, true, 'Rika scene pose rested');
  assert.equal(scene.meshes.length, meshBefore, 'no leaked room meshes after close');
});

test('new Rika write pose (writing, glancing at Milona, opening journal) keeps all joints in natural bounds', async t => {
  const st = newRikaStage();
  let p = null;
  t.after(() => { p?.dispose(); st.release(); });
  p = await newRikaPlayer(st, { newRika: true });
  attachScenes({ world: { scene: st.scene }, actor: p.actor, container: p.container, played: p.played });
  const { rig, rika } = p.played.rika;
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
  const line = n => { const up = []; for (let k = n; k?.computeWorldMatrix; k = k.parent) up.push(k); while (up.length) up.pop().computeWorldMatrix(true); return n.getAbsolutePosition().clone(); };

  for (const [label, glance, journal, floorY] of [['write', 0, 0, 3.18], ['glance', 1, 0, 3.18], ['journal', 0, 1, 3.18]]) {
    let ang = null;
    for (let i = 0; i < 12; i++) {
      p.actor.metadata.rikaNew.told('write', 1, glance, journal, floorY);
      newRikaStep(st, [p], 1 / 60, () => {
        if (i === 11) ang = meter.measure(k => { line(rows[k].node); return rows[k].node.getWorldMatrix().m; });
      });
    }
    assert.ok(Math.abs(p.played.rika.root.position.y - floorY) < 0.02, `${label} root.y=${p.played.rika.root.position.y.toFixed(3)} lifted to upstairs floor ${floorY}`);
    const lHand = line(rig.joint('LeftHand').node), rHand = line(rig.joint('RightHand').node);
    assert.ok(Vector3.Distance(lHand, rHand) > 0.22, `${label} hands separated (${Vector3.Distance(lHand, rHand).toFixed(3)} m)`);
    for (const k of ['L.wristFlex', 'R.wristFlex', 'L.wristSide', 'R.wristSide']) {
      assert.ok(Math.abs(ang[k]) < 35, `${label} ${k}=${ang[k].toFixed(1)}`);
    }
    for (const k of ['L.elbow', 'R.elbow']) {
      assert.ok(ang[k] < 145, `${label} ${k}=${ang[k].toFixed(1)}`);
    }
    for (const k of ['L.foreTwist', 'R.foreTwist']) {
      assert.ok(Math.abs(ang[k]) < 80, `${label} ${k}=${ang[k].toFixed(1)}`);
    }
    // Zero joint-limit violations on wrist and fingers across write, glance, and journal
    for (const [k, v] of Object.entries(ang)) {
      if (typeof v === 'number' && (k.startsWith('R.wrist') || k.startsWith('R.finger') || k === 'R.foreTwist' || k === 'R.twistAtWrist')) {
        assert.equal(over(k, v, ang), 0, `${label} ${k}=${v.toFixed(1)} exceeds anatomical limit`);
      }
    }
  }
});

// 2026-12-31 S23 playtest (Item 1): quill must be rigidly attached to RightHand in a tripod grip —
// zero shaft/skin intersection across all writing frames, thumb & index pads <= 5 mm from shaft on opposite sides, nib on paper.
test('home-letter quill is rigidly attached to RightHand, never intersects hand skin, and stays within 5 mm of thumb & index pads across writing frames', async t => {
  const st = newRikaStage();
  let p = null;
  t.after(() => { p?.dispose(); st.release(); });
  p = await newRikaPlayer(st, { newRika: true });
  attachScenes({ world: { scene: st.scene }, actor: p.actor, container: p.container, played: p.played });
  const { rig, rika, record } = p.played.rika;
  const rh = rig.joint('RightHand').node;

  // Build real letter-night play on this scene to verify rigid parenting in Cuts 1-4 and desk release in Cut 5
  const set = { ...STAGE_SETS.letter, y: 0.12 };
  const stageStub = {
    scene: st.scene,
    height: () => 0.12,
    api: { getPlayer: () => p.actor, forwardYaw: () => 0, world: { newRika: p.played } },
  };
  const play = makeLetterNight(stageStub, set);
  // build() runs synchronously inside prepare(); skip NullEngine shader-warmup wait
  void play.prepare().catch(() => {});
  t.after(() => play.close());
  play.open();

  // Extract all right-hand skinned triangles (RightHand* and RightForeArm)
  const handMeshes = record.encounter.asset.meshes.filter(m => m.skeleton && !m.metadata?.moonforestOutline && m.getTotalVertices?.() > 0);
  const handSkins = [];
  for (const m of handMeshes) {
    const P = m.getVerticesData('position'), I = m.getVerticesData('matricesIndices'), W = m.getVerticesData('matricesWeights'), idx = m.getIndices();
    if (!P || !I || !W || !idx) continue;
    const bones = m.skeleton.bones.map(b => b.name.replace(/^.*mixamorig:/, ''));
    const isRH = bones.map(n => /^RightHand|^RightForeArm/.test(n));
    const vKeep = new Uint8Array(P.length / 3), vBone = new Array(P.length / 3);
    for (let v = 0; v < vKeep.length; v++) {
      let bestK = 0, rhW = 0;
      for (let k = 0; k < 4; k++) {
        const w = W[v * 4 + k], bi = I[v * 4 + k];
        if (w > W[v * 4 + bestK]) bestK = k;
        if (w > 0 && isRH[bi]) rhW += w;
      }
      if (rhW > 0.25) { vKeep[v] = 1; vBone[v] = bones[I[v * 4 + bestK]]; }
    }
    const tris = [];
    for (let i = 0; i < idx.length; i += 3) if (vKeep[idx[i]] && vKeep[idx[i + 1]] && vKeep[idx[i + 2]]) tris.push(idx[i], idx[i + 1], idx[i + 2]);
    if (tris.length) handSkins.push({ mesh: m, P, I, W, tris, vBone });
  }
  assert.ok(handSkins.length > 0, 'extracted right-hand skinned triangles');

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => Math.hypot(a[0], a[1], a[2]);
  const unit = a => { const l = norm(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const quillRadius = s => s <= 0.032 ? 0.0010 + 0.0015 * (s / 0.032) : 0.0025 - 0.0012 * ((s - 0.032) / (0.215 - 0.032));
  function segHitsTri(A, B, V0, V1, V2) {
    const dir = sub(B, A), e1 = sub(V1, V0), e2 = sub(V2, V0), pvec = cross(dir, e2), det = dot(e1, pvec);
    if (Math.abs(det) < 1e-12) return false;
    const inv = 1 / det, tvec = sub(A, V0), u = dot(tvec, pvec) * inv;
    if (u < 0 || u > 1) return false;
    const qvec = cross(tvec, e1), v = dot(dir, qvec) * inv;
    if (v < 0 || u + v > 1) return false;
    const t = dot(e2, qvec) * inv;
    return t >= 0 && t <= 1;
  }
  function ptToTriDist(P, V0, V1, V2) {
    const ab = sub(V1, V0), ac = sub(V2, V0), ap = sub(P, V0);
    const d1 = dot(ab, ap), d2 = dot(ac, ap);
    if (d1 <= 0 && d2 <= 0) return norm(ap);
    const bp = sub(P, V1), d3 = dot(ab, bp), d4 = dot(ac, bp);
    if (d3 >= 0 && d4 <= d3) return norm(bp);
    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return Math.hypot(P[0] - (V0[0] + v * ab[0]), P[1] - (V0[1] + v * ab[1]), P[2] - (V0[2] + v * ab[2])); }
    const cp = sub(P, V2), d5 = dot(ab, cp), d6 = dot(ac, cp);
    if (d6 >= 0 && d5 <= d6) return norm(cp);
    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return Math.hypot(P[0] - (V0[0] + w * ac[0]), P[1] - (V0[1] + w * ac[1]), P[2] - (V0[2] + w * ac[2])); }
    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); const bc = sub(V2, V1); return Math.hypot(P[0] - (V1[0] + w * bc[0]), P[1] - (V1[1] + w * bc[1]), P[2] - (V1[2] + w * bc[2])); }
    const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
    return Math.hypot(P[0] - (V0[0] + ab[0] * v + ac[0] * w), P[1] - (V0[1] + ab[1] * v + ac[1] * w), P[2] - (V0[2] + ab[2] * v + ac[2] * w));
  }

  const pen = st.scene.getMeshByName('v04-letter-pen');
  assert.ok(pen, 'v04-letter-pen mesh exists');
  const paperY = set.y + LETTER_LAYOUT.floor + LETTER_LAYOUT.table + 0.005;

  // Check across Cuts 1-4 (milona, desk, rika, window) and writing motion frames
  for (const shot of ['milona', 'desk', 'rika', 'window']) {
    play.shot(shot);
    for (let step = 0; step < 8; step++) {
      play.update(0.15);
      newRikaStep(st, [p], 1 / 60, () => {
        play.draw();
        if (step !== 7) return;
        assert.equal(pen.parent, rh, `${shot}: quill must be parented directly to RightHand`);
        for (const j of rig.joints) j.node.computeWorldMatrix(true);
        rh.computeWorldMatrix(true);
        pen.computeWorldMatrix(true);
        const penW = pen.getWorldMatrix();
        const nibW = Vector3.TransformCoordinates(Vector3.ZeroReadOnly, penW);
        const topW = Vector3.TransformCoordinates(new Vector3(0, 0.215, 0), penW);
        const A = [nibW.x, nibW.y, nibW.z], B = [topW.x, topW.y, topW.z];
        const d = unit(sub(B, A));
        assert.ok(Math.abs(nibW.y - paperY) <= 0.006, `${shot}: nibY=${nibW.y.toFixed(4)} rests on paperY=${paperY.toFixed(4)}`);

        // Skin right-hand triangles into WORLD space for this exact frame
        const verts = [], tris = [];
        for (const hs of handSkins) {
          hs.mesh.skeleton.prepare(true);
          const mats = hs.mesh.skeleton.getTransformMatrices(hs.mesh);
          const m = hs.mesh.getWorldMatrix().m;
          const map = new Map();
          const getV = vi => {
            let id = map.get(vi);
            if (id !== undefined) return id;
            const px = hs.P[vi * 3], py = hs.P[vi * 3 + 1], pz = hs.P[vi * 3 + 2];
            let sx = 0, sy = 0, sz = 0;
            for (let k = 0; k < 4; k++) {
              const w = hs.W[vi * 4 + k]; if (!w) continue;
              const o = hs.I[vi * 4 + k] * 16;
              sx += w * (mats[o] * px + mats[o + 4] * py + mats[o + 8] * pz + mats[o + 12]);
              sy += w * (mats[o + 1] * px + mats[o + 5] * py + mats[o + 9] * pz + mats[o + 13]);
              sz += w * (mats[o + 2] * px + mats[o + 6] * py + mats[o + 10] * pz + mats[o + 14]);
            }
            id = verts.length;
            verts.push({ p: [m[0] * sx + m[4] * sy + m[8] * sz + m[12], m[1] * sx + m[5] * sy + m[9] * sz + m[13], m[2] * sx + m[6] * sy + m[10] * sz + m[14]], bone: hs.vBone[vi] });
            map.set(vi, id);
            return id;
          };
          for (let i = 0; i < hs.tris.length; i += 3) tris.push(getV(hs.tris[i]), getV(hs.tris[i + 1]), getV(hs.tris[i + 2]));
        }

        let hits = 0, minClear = Infinity, thumbGap = Infinity, indexGap = Infinity, thumbPt = null, indexPt = null, thumbS = 0, indexS = 0;
        const bMin = [Math.min(A[0], B[0]) - 0.015, Math.min(A[1], B[1]) - 0.015, Math.min(A[2], B[2]) - 0.015];
        const bMax = [Math.max(A[0], B[0]) + 0.015, Math.max(A[1], B[1]) + 0.015, Math.max(A[2], B[2]) + 0.015];
        const nearTris = [];
        for (let i = 0; i < tris.length; i += 3) {
          const v0 = verts[tris[i]], v1 = verts[tris[i + 1]], v2 = verts[tris[i + 2]];
          if (Math.max(v0.p[0], v1.p[0], v2.p[0]) < bMin[0] || Math.min(v0.p[0], v1.p[0], v2.p[0]) > bMax[0]) continue;
          if (Math.max(v0.p[1], v1.p[1], v2.p[1]) < bMin[1] || Math.min(v0.p[1], v1.p[1], v2.p[1]) > bMax[1]) continue;
          if (Math.max(v0.p[2], v1.p[2], v2.p[2]) < bMin[2] || Math.min(v0.p[2], v1.p[2], v2.p[2]) > bMax[2]) continue;
          nearTris.push([v0, v1, v2]);
          if (segHitsTri(A, B, v0.p, v1.p, v2.p)) hits++;
        }
        assert.equal(hits, 0, `${shot}: quill centerline must never pierce right-hand skin (hits=${hits})`);

        for (let i = 0; i <= 50; i++) {
          const s = (i / 50) * 0.215, pt = add(A, scl(d, s)), r = quillRadius(s);
          for (const [v0, v1, v2] of nearTris) {
            const dist = ptToTriDist(pt, v0.p, v1.p, v2.p) - r;
            if (dist < minClear) minClear = dist;
            if (v0.bone === 'RightHandThumb3' && dist < thumbGap) { thumbGap = dist; thumbPt = v0.p; thumbS = s; }
            if (v0.bone === 'RightHandIndex3' && dist < indexGap) { indexGap = dist; indexPt = v0.p; indexS = s; }
          }
        }
        assert.ok(minClear >= 0, `${shot}: quill cylinder overlaps right hand (minClear=${(minClear * 1000).toFixed(2)} mm)`);
        assert.ok(thumbGap <= 0.005, `${shot}: thumb tip gap ${(thumbGap * 1000).toFixed(2)} mm exceeds 5 mm limit`);
        assert.ok(indexGap <= 0.005, `${shot}: index tip gap ${(indexGap * 1000).toFixed(2)} mm exceeds 5 mm limit`);
        const vT = sub(thumbPt, add(A, scl(d, thumbS))), vI = sub(indexPt, add(A, scl(d, indexS)));
        const oppDot = dot(unit(sub(vT, scl(d, dot(vT, d)))), unit(sub(vI, scl(d, dot(vI, d)))));
        assert.ok(oppDot < -0.3, `${shot}: thumb & index pads must grip opposite sides of shaft (dot=${oppDot.toFixed(2)})`);
      });
    }
  }

  // Cut 5 (journal): quill detaches from RightHand and rests on desk
  play.shot('journal');
  for (let step = 0; step < 12; step++) {
    play.update(0.2);
    newRikaStep(st, [p], 1 / 60, () => play.draw());
  }
  assert.equal(pen.parent, null, 'Cut 5 journal: quill detached from RightHand onto desk');
  assert.ok(PEN_GRIP_LOCAL.pos.length === 3 && PEN_GRIP_LOCAL.dir.length === 3);
});
