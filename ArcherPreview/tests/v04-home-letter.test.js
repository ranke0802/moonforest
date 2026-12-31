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
import makeLetterNight, { LETTER_LAYOUT, LETTER_PROPS } from '../src/v03/party/plays/letter-night.js';
import { attachScenes } from '../src/v03/rika-new/stage.js';
import { newRikaPlayer, newRikaStage, newRikaStep } from './helpers/new-rika-stage.js';
import { createMeter } from './helpers/joint-angles.js';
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
  }
});
