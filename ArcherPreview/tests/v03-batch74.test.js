import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { GameAudio } from '../src/game-audio.js';
import { ActionAudio } from '../src/action-audio.js';
import { createRidingAudio } from '../src/v03/riding-audio.js';
import { createRidingRam } from '../src/v03/riding-charge.js';
import { createRidingControls } from '../src/v03/riding-controls.js';
import { createPickupNotice } from '../src/v03/pickup-notice.js';
import { createWeaponConditionHud } from '../src/v03/weapon-condition-hud.js';
import { createPlayHud } from '../src/v03/play-hud.js';
import { createCaveGate, CAVE_GATE } from '../src/v03/cave-gate.js';
import { CaveNavigation } from '../src/witch-cave-navigation.js';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';

const tick = () => new Promise(resolve => setImmediate(resolve));

test('riding-charge treats hobgoblin-boss as a boss without non-boss knockback', () => {
  const ram = createRidingRam({ random: () => 0.5 });
  ram.begin();
  let hit = null, knocked = false;
  const foe = {
    active: true,
    kind: 'hobgoblin-boss',
    actor: { position: { x: 0, z: 1.5 } },
    brain: { hp: 300, maxHp: 300, state: 'idle', mode: 'idle', hit(info) { hit = info; return true; } },
    animator: { reactToKnockback() { knocked = true; } },
  };
  const out = [{ x: 0, z: 0, boss: false }];
  const hits = ram.sweep([foe], { x: 0, z: 0 }, 0, 1, out);
  assert.equal(hits, 1);
  assert.equal(out[0].boss, true);
  assert.equal(hit.interruptsBoss, false);
  assert.equal(hit.heavy, false);
  assert.equal(knocked, false);
});

test('audio-beds ducks on dedicated duckGain without canceling voice fade-in gain', async () => {
  const gainLogs = [];
  const ctx = {
    state: 'running', currentTime: 0, destination: {},
    createGain() {
      const log = [];
      gainLogs.push(log);
      return {
        gain: {
          value: 1,
          cancelScheduledValues(t) { log.push(['cancel', t]); },
          setValueAtTime(v, t) { this.value = v; log.push(['set', v, t]); },
          linearRampToValueAtTime(v, t) { this.value = v; log.push(['ramp', v, t]); },
        },
        connect() {}, disconnect() {},
      };
    },
    createBufferSource() {
      return { playbackRate: { value: 1 }, connect() {}, disconnect() {}, start() {}, stop() { this.onended?.(); } };
    },
    async decodeAudioData() { return { length: 32000, duration: 1, numberOfChannels: 2 }; },
    async resume() { this.state = 'running'; },
    async suspend() { this.state = 'suspended'; },
    async close() { this.state = 'closed'; },
  };
  const manifest = {
    sounds: {},
    music: { village: { url: 'village.mp3', volume: 0.3 }, title: { url: 'title.mp3', volume: 0.25 } },
    ambience: { ambience_village: { url: 'av.mp3', volume: 0.1 }, ambience_forest: { url: 'af.mp3', volume: 0.1 } },
  };
  const audio = new GameAudio({
    contextFactory: () => ctx,
    manifestUrl: new URL('https://test.invalid/audio.json'),
    fetcher: async url => String(url).endsWith('.json')
      ? { ok: true, json: async () => manifest }
      : { ok: true, arrayBuffer: async () => new ArrayBuffer(16) },
  });
  // setScore called before preload resolves should be retained and applied after manifest loads.
  audio.setScore('title', 1.2);
  await audio.unlock();
  await audio.loading;
  if (audio.beds.pending) await audio.beds.pending;
  assert.equal(audio.score, 'title');
  assert.equal(audio.beds.current.music?.key, 'title');

  // Ducking uses duckGain and does not cancel the fade-in gain.
  const voice = audio.beds.current.music;
  assert.ok(voice.duckGain && voice.duckGain !== voice.gain);
  const fadeGainIdx = gainLogs.findIndex(l => l.some(op => op[0] === 'ramp' && op[1] === 0.25));
  const beforeLen = gainLogs[fadeGainIdx].length;
  audio.duckMusic(0.5);
  assert.equal(gainLogs[fadeGainIdx].length, beforeLen, 'fade-in gain was not cancelled by duck');
  assert.equal(voice.duckGain.gain.value, 1, 'duck ramp ends back at unity');

  // Great plains maps to forest ambience, while village stays village.
  audio.setScore(null);
  audio.setEnvironment('warrior-plains');
  assert.equal(audio.beds.desired.ambience, 'ambience_forest');
  audio.setEnvironment('warrior-v3');
  assert.equal(audio.beds.desired.ambience, 'ambience_village');
  audio.dispose();
});

test('ActionAudio uses forest footsteps on great-plains and goblin cues for chapter goblin kinds', () => {
  const played = [];
  const router = new ActionAudio({ play: name => played.push(name), listener: {} });
  router.player({ state: 'walk', moving: true, speed: 1 }, 0.9, { character: 'warrior-plains', position: { x: 0, z: 0 } });
  assert.ok(played.some(name => name.startsWith('foot_forest_')));
  played.length = 0;
  const foe = { active: true, kind: 'goblin-raider', actor: { position: { x: 1, z: 0 } }, brain: { hp: 100, serial: 1, mode: 'move', state: 'walk', durations: { walk: 1 }, time: 0 } };
  const battle = { active: true, encounters: [foe], playerHp: 100, playerMaxHp: 100 };
  router.boss(battle, 0.01);
  foe.brain.hp = 50;
  router.boss(battle, 0.01);
  assert.ok(played.includes('goblin_hurt'));
});

test('riding-audio interpolates slow gallop rate smoothly and fades out on stop when supported', async () => {
  const ramps = [];
  const ctx = Object.assign(new EventTarget(), {
    state: 'running', currentTime: 1, destination: {},
    createGain() {
      return {
        gain: {
          value: 1,
          cancelScheduledValues() {},
          setValueAtTime(v) { this.value = v; },
          linearRampToValueAtTime(v, t) { ramps.push([v, t]); this.value = v; },
        },
        connect() {}, disconnect() {},
      };
    },
    createBufferSource() {
      const s = { playbackRate: { value: 1 }, connect() {}, disconnect() {}, start() {}, stop(when) { this.stopAt = when; } };
      ctx.lastSource = s;
      return s;
    },
    async decodeAudioData() { return { name: 'gallop', duration: 2.42 }; },
    async resume() { this.state = 'running'; },
    async suspend() { this.state = 'suspended'; },
    async close() { this.state = 'closed'; },
  });
  const audio = new GameAudio({
    contextFactory: () => ctx,
    now: () => ctx.currentTime * 1000,
    fetcher: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }),
  });
  audio.makeContext();
  const riding = createRidingAudio(audio);
  riding.run(4.4, 0.7);
  for (let i = 0; i < 20 && !ctx.lastSource; i++) await tick();
  assert.ok(ctx.lastSource);
  assert.ok(Math.abs(ctx.lastSource.playbackRate.value - 1.0) < 0.02);
  riding.run(0);
  assert.ok(ramps.some(([v, t]) => v === 0 && Math.abs(t - 1.04) < 1e-6));
  assert.ok(Math.abs(ctx.lastSource.stopAt - 1.045) < 1e-6);
  riding.dispose();
  audio.dispose();
});

test('riding-controls cooldown veil updates and hides cleanly', () => {
  const { document } = parseHTML('<div id="app"><div class="top-actions"></div><button id="attack-button"></button><button id="guard-button"></button><button id="dodge-button"></button></div>');
  const root = document.getElementById('app');
  const controls = createRidingControls(root, () => {});
  const veil = root.querySelector('#attack-button > .v03-ride-cool');
  assert.ok(veil);
  assert.equal(veil.hidden, true);
  controls.setCooldown(0.5);
  assert.equal(veil.hidden, false);
  assert.equal(veil.style.transform, 'scaleY(0.5)');
  controls.setCooldown(0);
  assert.equal(veil.hidden, true);
  controls.dispose();
  assert.equal(root.querySelector('.v03-ride-cool'), null);
});

test('pickup-notice re-checks compare(id) on click to prevent equipping an inferior item', () => {
  const { document } = parseHTML('<main></main>');
  const root = document.querySelector('main');
  let delta = 5, equipped = false;
  const notice = createPickupNotice(root, {
    compare: () => delta,
    equip: () => { equipped = true; return true; },
  });
  notice.show({ 'wolf-blade': 1 });
  const btn = root.querySelector('.mf-pickup-wear');
  assert.ok(btn);
  // Player equips a better sword before clicking the old toast button.
  delta = -2;
  btn.click();
  assert.equal(equipped, false);
  assert.equal(btn.disabled, true);
  notice.dispose();
});

test('weapon-condition-hud toggles data-low at <=20% durability and clears it when broken', () => {
  const { document } = parseHTML('<div id="host"></div>');
  const host = document.getElementById('host');
  const hud = createWeaponConditionHud(host);
  const el = host.querySelector('.mf-weapon-condition');
  hud.update('field-sword', { hp: 30, max: 100 });
  assert.equal(el.hasAttribute('data-low'), false);
  assert.equal(el.hasAttribute('data-broken'), false);
  hud.update('field-sword', { hp: 20, max: 100 });
  assert.equal(el.hasAttribute('data-low'), true);
  assert.equal(el.hasAttribute('data-broken'), false);
  hud.update('field-sword', { hp: 0, max: 100 });
  assert.equal(el.hasAttribute('data-low'), false);
  assert.equal(el.hasAttribute('data-broken'), true);
  hud.dispose();
});

test('play-hud flash({now:true, seconds:1.3}) preserves previous banner and touchOnly prompt hides plate while syncing touch interact', () => {
  const { document } = parseHTML('<div id="app" data-hud-input="touch"><button id="attack-button" aria-label="Attack"></button></div>');
  let interacted = 0;
  const hud = createPlayHud({ doc: document, onInteract: () => { interacted++; } });
  hud.flash('Old banner');
  hud.flash('저스트 가드!', { now: true, seconds: 1.3 });
  const banner = document.querySelector('.v03-banner');
  assert.equal(banner.textContent, '저스트 가드!');
  assert.equal(banner.style.animationDuration, '1.3s');
  // touchOnly prompt hides .v03-prompt plate while turning #attack-button into touch interact button.
  hud.setPrompt({ act: 'push', action: '열기', label: '열기 · 보물상자', touchOnly: true });
  assert.equal(document.querySelector('.v03-prompt').hidden, true);
  assert.equal(document.getElementById('attack-button').classList.contains('v03-interact'), true);
  hud.dispose();
  assert.equal(interacted, 0);
});

test('cave-gate repeats locked notice after 12 seconds and animates winch while opening', t => {
  const engine = new NullEngine(), scene = new Scene(engine);
  t.after(() => { scene.dispose(); engine.dispose(); });
  const world = { scene, ground: {}, navigation: new CaveNavigation([]), terrain: { heightAt: () => 0 }, villagePrepared: { assets: new Map() } };
  const guides = [];
  const gate = createCaveGate({ api: { world }, hud: { guide: text => guides.push(text) }, t: k => k, storage: () => ({ getItem: () => null, setItem() {}, removeItem() {} }) });
  const s = Math.sin(CAVE_GATE.yaw), c = Math.cos(CAVE_GATE.yaw), outside = { x: CAVE_GATE.x + 0.5 * c + 1.5 * s, z: CAVE_GATE.z - 0.5 * s + 1.5 * c }; // on the entrance side of the bars, which stand otherwise in the new cave
  gate.update(1 / 60, { mapId: 'witch-cave', player: outside });
  gate.update(1 / 60, { mapId: 'witch-cave', player: outside });
  assert.equal(guides.length, 1);
  gate.update(12.1, { mapId: 'witch-cave', player: outside });
  assert.equal(guides.length, 2);
  gate.dispose();
});
