import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera, FreeCamera, NullEngine, Scene, Vector3} from '@babylonjs/core';
import {parseHTML} from 'linkedom';
import {
 createCombatFeel, FREEZE_SCALE, HIT_STOP, KICK, SLOW_TAIL, FOV_PUNCH, TONE_PULSE, SIGNATURE_SFX,
} from '../src/v03/combat-feel.js';
import {createHitMarks, FLASH_KINDS} from '../src/v03/hit-marks.js';
import {createAttackCues} from '../src/v03/attack-cue-fx.js';
import {tellBrainDt} from '../src/v03/attack-tells.js';
import {createV03Remaster} from '../src/v03/remaster-theme.js';
import {createCoachDrillController, TUTORIAL_BEATS} from '../src/v03/story-coach-drill.js';
import {createStory} from '../src/v03/story.js';
import * as chapter1 from '../src/v03/data/chapter1.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {applyHitFlash, PARRY_FLASH_TINT} from '../src/hit-feedback.js';
import {WarriorV2Controller} from '../src/warrior-v2.js';

const run = (fn, seconds, dt = 1 / 60) => {
 for (let s = 0; s < seconds - 1e-9; s += dt) fn(dt);
};

test('combat-feel: justGuard, evade, and signatureKill drive independent slow tails, FOV punches, tone pulses, and soft finish focus', () => {
 const engine = new NullEngine();
 const scene = new Scene(engine);
 const cam = new ArcRotateCamera('cam', 0, 1.2, 7, new Vector3(0, 1, 0), scene);
 cam.getViewMatrix(true);
 const ctrl = {state: 'idle', action: null};
 const tones = [];
 const carrier = {position: {x: 0, y: 0, z: 0}, computeWorldMatrix() {}};
 const foe = {kind: 'wolf', radius: 1.4, brain: {hp: 100, mode: 'idle', serial: 1}, active: true, actor: {position: {x: 2, y: 0, z: 1}}, carrier};
 const feel = createCombatFeel({
  camera: () => cam,
  controller: () => ctrl,
  battle: () => ({combatCount: 1, encounters: [foe]}),
  player: () => ({position: {x: 0, y: 0, z: 0}}),
  onTonePulse: spec => tones.push(spec),
  reduced: () => false,
  vibrate: () => false,
 });

 // 1) Just Guard: hit stop -> slow tail -> FOV punch -> body-scaled tremor (no eye-straining screen flicker)
 feel.justGuard(foe);
 assert.equal(feel.timeScale, FREEZE_SCALE);
 assert.ok(feel.fovScale < 1 && feel.fovScale >= 0.88, 'justGuard applies micro FOV punch: ' + feel.fovScale);
 assert.equal(tones.length, 0, 'combat hits do not flash screen-wide brightness');
 assert.equal(TONE_PULSE.justGuard.dim, 0);

 // Body-scaled tremor: large foe (radius 1.4) peaks > 8cm and <= 14cm, restoring to exact 0 every frame
 let peakTremor = 0;
 for (let i = 0; i < 6; i++) {
  feel.update(1 / 120);
  feel.beforeRender();
  peakTremor = Math.max(peakTremor, Math.hypot(carrier.position.x, carrier.position.z));
  feel.afterRender();
  assert.equal(carrier.position.x, 0);
  assert.equal(carrier.position.z, 0);
 }
 assert.ok(peakTremor > 0.08 && peakTremor <= 0.14, 'scaled tremor peak visible on large foe: ' + peakTremor);

 // After HIT_STOP.justGuard ends, slow tail holds timeScale below 1 before recovering to 1
 run(dt => feel.update(dt), HIT_STOP.justGuard);
 assert.ok(feel.timeScale > FREEZE_SCALE && feel.timeScale < 0.9, 'slow tail bridges hit stop into riposte: ' + feel.timeScale);
 run(dt => feel.update(dt), SLOW_TAIL.justGuard.seconds + 0.1);
 assert.equal(feel.timeScale, 1);
 assert.equal(feel.fovScale, 1);

 // 2) Evade: short slow tail with 0% FOV punch (no camera nausea)
 feel.note('evade', foe, 'Dodge');
 assert.ok(feel.timeScale < 0.6 && feel.timeScale > FREEZE_SCALE);
 assert.equal(feel.fovScale, 1, 'evade never alters FOV');
 run(dt => feel.update(dt), SLOW_TAIL.evade.seconds + 0.05);
 assert.equal(feel.timeScale, 1);

 // 3) Signature Kill: freeze -> slow tail -> FOV punch -> soft focus cancelled immediately on user input (no screen flicker)
 feel.signatureKill(foe, {slowSeconds: 0.35, focusSeconds: 0.45});
 assert.equal(feel.timeScale, FREEZE_SCALE);
 assert.equal(tones.length, 0, 'signatureKill keeps stable screen brightness');
 assert.equal(TONE_PULSE.signatureKill.dim, 0);
 assert.ok(Math.abs(feel.fovScale - (1 - FOV_PUNCH.signatureKill.drop)) < 0.02);
 feel.update(0.06);
 assert.ok(feel.focusOffset && feel.focusOffset.weight > 0, 'soft finish focus active');
 feel.cancelFocus();
 assert.equal(feel.focusOffset, null, 'user drag cancels soft finish focus immediately');

 run(dt => feel.update(dt), 1.0);
 assert.equal(feel.timeScale, 1);
 assert.equal(feel.fovScale, 1);
 assert.ok(Math.abs(cam.targetScreenOffset.x) < 1e-12 && Math.abs(cam.targetScreenOffset.y) < 1e-12);
 feel.dispose();
 scene.dispose();
 engine.dispose();
});

test('combat-feel: reducedMotion disables FOV punch, soft focus, kick, and tremor while keeping hit stop & slow beat', () => {
 const cam = {targetScreenOffset: {x: 0, y: 0}};
 const carrier = {position: {x: 0, y: 0, z: 0}};
 const foe = {kind: 'wolf', radius: 0.7, brain: {hp: 0}, active: true, actor: {position: {x: 2, y: 0, z: 0}}, carrier};
 const feel = createCombatFeel({
  camera: () => cam,
  controller: () => ({state: 'idle', action: null}),
  battle: () => ({combatCount: 1, encounters: [foe]}),
  player: () => ({position: {x: 0, y: 0, z: 0}}),
  reduced: () => true,
  vibrate: () => false,
 });
 feel.signatureKill(foe, {slowSeconds: 0.35, focusSeconds: 0.45});
 assert.equal(feel.timeScale, FREEZE_SCALE);
 assert.equal(feel.fovScale, 1);
 feel.update(1 / 60);
 assert.equal(feel.focusOffset, null);
 assert.equal(cam.targetScreenOffset.x, 0);
 assert.equal(cam.targetScreenOffset.y, 0);
 feel.beforeRender();
 assert.equal(carrier.position.x, 0);
 feel.afterRender();
 feel.dispose();
});

test('hit-marks: 4-ray eye glint and single hollow parry ring reuse the single pooled 1-DC flash mesh (0 new shaders)', async t => {
 const engine = new NullEngine();
 Object.assign(engine.getCaps(), {instancedArrays: true});
 const scene = new Scene(engine);
 const camera = new FreeCamera('cam', new Vector3(0, 2, -5), scene);
 camera.setTarget(new Vector3(0, 1, 0));
 caveFogFallback(scene).getInternalTexture().isReady = true;
 t.after(() => { fx.dispose(); scene.dispose(); engine.dispose(); });

 let wall = 1000;
 const fx = createHitMarks({scene, now: () => wall, ground: () => 0, clear: () => true});
 await fx.preparation;
 const meshesBefore = scene.meshes.length;
 const effectsBefore = Object.keys(engine._compiledEffects).length;

 assert.ok(FLASH_KINDS.glint && FLASH_KINDS.glintDanger && FLASH_KINDS.parry);
 assert.equal(fx.flash('glint', 1, 1.1, 2), true);
 assert.equal(fx.flash('glintDanger', -1, 1.2, 2), true);
 assert.equal(fx.flash('parry', 0, 1.1, 1), true);
 assert.equal(fx.inspect().flashes, 3);
 assert.equal(scene.meshes.length, meshesBefore, '0 new meshes for eye glints & parry ring');
 scene.render();
 assert.equal(Object.keys(engine._compiledEffects).length, effectsBefore, '0 new shader compilations for eye glints & parry ring');

 // Scaled tick slows flash expiration during hit stop instead of vanishing in real time
 fx.reset();
 fx.flash('light', 0, 1, 0);
 for (let i = 0; i < 12; i++) fx.tick(1 / 60, 0.15); // 0.2s real time -> 0.03s flash time (< 0.18s)
 assert.equal(fx.inspect().flashes, 1, 'flash stays alive through hit stop when ticked with timeScale');
 for (let i = 0; i < 20; i++) fx.tick(1 / 60, 1); // +0.33s -> expires
 assert.equal(fx.inspect().flashes, 0);
});

test('remaster-theme: pulseTone modulates frozen-material UBO tints without touching exposure, contrast, or fogMode', () => {
 const engine = new NullEngine();
 const scene = new Scene(engine);
 const baseExp = 1.15, baseCon = 1.08;
 scene.imageProcessingConfiguration.exposure = baseExp;
 scene.imageProcessingConfiguration.contrast = baseCon;
 const initialFogMode = scene.fogMode;
 const world = {scene, mapId: 'great-plains', cave: false};
 const remaster = createV03Remaster({world, getWeather: () => 'clear'});
 remaster.apply({instantWeather: true});
 const st = scene.metadata.v03Remaster;
 const origSun = [...st.sunTint];
 const origGround = [...st.groundTint];
 const origSat = st.satBoost;

 assert.equal(remaster.pulseTone({dim: 0.30, cool: 0.25, sat: 0.75, hold: 0.08, fade: 0.20}), true);
 assert.ok(st.sunTint[0] < origSun[0] * 0.75, 'sunTint dimmed & cooled during pulse');
 assert.ok(st.groundTint[0] < origGround[0] * 0.75, 'groundTint dimmed during pulse');
 assert.ok(st.satBoost < origSat, 'saturation trimmed during pulse');

 // Periodic 0.25s apply() must NOT wipe an active tone pulse
 remaster.apply();
 assert.ok(st.sunTint[0] < origSun[0] * 0.75, 'apply() preserves active tone pulse');

 // Real-dt tick advances pulse even when scaled game dt is tiny (hit stop)
 remaster.tick(1, 0.001, null, {playing: true, realDt: 0.4});
 assert.ok(Math.abs(st.sunTint[0] - origSun[0]) < 1e-6, 'sunTint restores exactly after pulse');
 assert.ok(Math.abs(st.groundTint[0] - origGround[0]) < 1e-6, 'groundTint restores exactly after pulse');
 assert.ok(Math.abs(st.satBoost - origSat) < 1e-6, 'satBoost restores exactly after pulse');
 assert.equal(scene.imageProcessingConfiguration.exposure, baseExp);
 assert.equal(scene.imageProcessingConfiguration.contrast, baseCon);
 assert.equal(scene.fogMode, initialFogMode);

 remaster.dispose();
 scene.dispose();
 engine.dispose();
});

test('hit-feedback: applyHitFlash supports optional parry tint without altering default white flash', () => {
 const mesh = {metadata: {}, overlayColor: null, overlayAlpha: 0, renderOverlay: false};
 applyHitFlash([mesh], 0.22, 0.22);
 assert.equal(mesh.overlayColor.r, 1);
 assert.equal(mesh.overlayColor.g, 1);
 assert.equal(mesh.overlayColor.b, 1);
 applyHitFlash([mesh], 0.45, 0.45, PARRY_FLASH_TINT);
 assert.equal(mesh.overlayColor, PARRY_FLASH_TINT);
 assert.equal(mesh.renderOverlay, true);
 applyHitFlash([mesh], 0, 0.45);
 assert.equal(mesh.renderOverlay, false);
});

test('story-coach-drill: tutorial wolf uses brace anticipation, fires eye glints, triggers Ember Parry on timed guard, and flinches on block', () => {
 const hints = [
  {id: 'move', text: '이동', keys: 'W', touch: 'stick', allow: ['move'], wolf: 'feed', done: {moved: 1.8}},
  {id: 'dodge', text: '회피', keys: 'Shift', touch: 'boot', allow: ['move', 'camera', 'dodge'], wolf: 'charge', done: {evade: true}},
  {id: 'guard', text: '방어', keys: 'F', touch: 'shield', allow: ['move', 'camera', 'guard'], wolf: 'snap', done: {block: true}},
  {id: 'attack', text: '공격', keys: 'J', touch: 'sword', allow: ['move', 'camera', 'attack'], wolf: 'stand', done: {states: ['attack'], combo: 2}},
 ];
 const sounds = [], glints = [], beats = [], justGuards = [], damages = [];
 const mesh = {metadata: {}, overlayColor: null, overlayAlpha: 0, renderOverlay: false};
 const foe = {
  active: true,
  kind: 'wolf',
  radius: 0.65,
  actor: {position: {x: 0, y: 0, z: 1.2}, rotation: {y: Math.PI}},
  nodes: {head: {getAbsolutePosition: () => ({x: 0, y: 0.9, z: 0.8})}},
  asset: {meshes: [mesh]},
  brain: {hp: 300, maxHp: 300, flash: 0, flashDuration: 0.22, mode: 'idle', configureAttacks() {}},
  _flashTint: null,
  triggerFlash(dur = 0.45, {parry = false} = {}) {
   this.brain.flash = Math.max(0, dur);
   if (dur > 0) this.brain.flashDuration = dur;
   this._flashTint = dur > 0 && parry ? PARRY_FLASH_TINT : null;
   applyHitFlash(this.asset.meshes, this.brain.flash, this.brain.flashDuration || 0.45, this._flashTint);
  },
  tickFlash(dt) {
   if (!(this.brain.flash > 0)) return;
   this.brain.flash = Math.max(0, this.brain.flash - dt);
   if (this.brain.flash <= 0) this._flashTint = null;
   applyHitFlash(this.asset.meshes, this.brain.flash, this.brain.flashDuration, this._flashTint);
  },
  storyHold: null,
  storyTell: null,
  onDamage(...args) { damages.push(args); },
  hitPlayer() { damages.push(['hitPlayer']); },
 };
 const player = {position: {x: 0, y: 0, z: 0}};
 // Real WarriorV2Controller (action.id / action.elapsed — NOT legacy mock actionId/actionElapsed).
 const ctrl = new WarriorV2Controller({
  durations: {idle: 1, run: 1, slash: 1, attack: 1.8, judgment: 2, shieldPush: 1.4, dodge: 0.8, hit: 0.5, knockdown: 1, getUp: 1},
 });
 const battle = {
  encounters: [foe],
  combat: {
   hp: 100, maxHp: 100,
   justGuard: {window: 0.25, stagger: 1.6},
   onJustGuard(f) { justGuards.push(f); },
  },
 };
 const doc = {documentElement: {dataset: {}}};
 const hud = {setHint() {}, setRing() {}};
 const scene = {active: false, wolfGait: 'stand', wolfRate: 1};
 const coachState = {index: 1, moved: 0, lastX: null, lastZ: null, alpha: 0, shown: 0, held: 0, nudge: 0, nudgeFrom: null, evaded: false, blocked: false};
 const log = {quest: () => ({id: 'M00'}), step: () => ({id: 'fight'})};
 // Start camera looking away from the wolf (+PI/2 vs desired -PI/2) to exercise Option A soft gaze.
 const camera = {alpha: Math.PI / 2};
 let cameraDragged = false;

 const drill = createCoachDrillController({
  api: {
   world: {mapId: 'great-plains', camera},
   battle,
   getPlayer: () => player,
   getController: () => ctrl,
   playSound: (cue, opts) => sounds.push({cue, opts}),
  },
  doc, hud, getLog: () => log, scene, tips: {showing: null}, coachState, hintSeconds: 40, touch: false,
  getStarted: () => true,
  getContent: () => ({COMBAT_HINTS: hints}),
  heightAt: () => 0,
  wolfRunSpeed: () => 6,
  wolfGait: () => { scene.wolfGait = 'run'; },
  holdWolf: f => { f.storyHold = () => {}; },
  releaseWolf: f => { f.storyHold = null; f.storyTell = null; },
  feedWolf: () => {},
  t: k => k,
  flashPoint: (kind, x, y, z) => { glints.push({kind, x, y, z}); return true; },
  onEncounterBeat: spec => beats.push(spec),
  isCameraControlled: () => cameraDragged,
  reduced: () => false,
 });

 // 1) Turn into charge lesson -> turn beat + danger glint + Option A soft gaze + single warning cue
 drill.coach(0.05);
 assert.equal(beats[0], TUTORIAL_BEATS.turn, 'turn into first drill emits encounter beat');
 assert.equal(glints[0].kind, 'glintDanger', 'turn emits danger glint');
 assert.equal(drill.gazeActive, true, 'Option A soft gaze starts when camera faces away from wolf');
 const alphaBefore = camera.alpha;
 run(dt => drill.coach(dt), 0.25);
 assert.notEqual(camera.alpha, alphaBefore, 'soft gaze eases camera toward wolf');
 // Finish gaze (0.45s total) and enter ready brace
 run(dt => drill.coach(dt), 0.35);
 assert.equal(drill.gazeActive, false, 'soft gaze completes cleanly after 0.45s');
 assert.equal(scene.wolfGait, 'brace', 'ready phase holds crouch brace pose instead of stand');
 run(dt => drill.coach(dt), 0.5); // pass glintAt(0.45)
 assert.ok(glints.length >= 2 && glints[1].kind === 'glintDanger', 'charge ready fires danger glint');
 assert.ok(foe.tellState, 'drill syncs tellState for attack-cue-fx');
 run(dt => drill.coach(dt), 0.45); // enter charge run
 const warningCountInCharge = sounds.filter(s => s.cue === SIGNATURE_SFX.wolfSnarl).length;
 assert.equal(warningCountInCharge, 1, 'charge drill plays boss_warning/wolfSnarl only once (no triple spam)');

 // 2) Move to guard ('snap') lesson -> real WarriorV2Controller timed shield triggers Ember Parry
 coachState.index = 2;
 drill.coach(0.05); // switch play to 'snap' (rest 0.6s)
 run(dt => drill.coach(dt), 0.65); // enter snap ready
 assert.equal(scene.wolfGait, 'brace', 'snap ready holds crouch brace');
 run(dt => drill.coach(dt), 0.50); // pass parry glint lead on stationary crouched wolf (ready 0.62 - 0.16 = 0.46s)
 assert.ok(glints.some(g => g.kind === 'glint'), 'snap fires golden parry-timing eye glint on stationary brace before bite');
 for (let i = 0; i < 30 && drill.strike.phase !== 'bite'; i++) drill.coach(1 / 60);
 assert.equal(drill.strike.phase, 'bite');
 assert.equal(foe.tellState.windup, true, 'bite keeps tellState active for attack-cue-fx ribbon');

 // Raise shield with real WarriorV2Controller right before contact (within 0.25s justGuard window)
 assert.equal(ctrl.setShieldHeld(true), true);
 ctrl.advance(0.08);
 assert.equal(ctrl.action.state, 'shieldPush');
 assert.ok(ctrl.action.id != null && ctrl.action.actionId === undefined, 'real WarriorV2Controller uses action.id, not actionId');
 assert.ok(Math.abs(ctrl.action.elapsed - 0.08) < 1e-6 && ctrl.action.actionElapsed === undefined, 'real WarriorV2Controller uses action.elapsed');
 run(dt => drill.coach(dt), 0.30); // cross impact 0.28s

 assert.equal(justGuards.length, 1, 'timed guard with real WarriorV2Controller triggers Ember Parry (onJustGuard)');
 assert.equal(justGuards[0], foe);
 assert.equal(mesh.overlayColor, PARRY_FLASH_TINT, 'parried tutorial wolf flashes parry tint');
 assert.equal(drill.strike.phase, 'flinch', 'parried wolf immediately enters flinch recoil');
 assert.equal(coachState.index, 3, 'successful parry advances guard lesson straight into attack follow-up');
 ctrl.setShieldHeld(false);

 // 3) Completing all lessons unleashes wolf with signature beat + danger glint
 coachState.index = hints.length;
 drill.coach(0.05);
 assert.equal(foe.storyHold, null, 'wolf released into live combat');
 assert.equal(beats.at(-1), TUTORIAL_BEATS.unleash, 'release emits unleash encounter beat');
 assert.equal(glints.at(-1).kind, 'glintDanger', 'release fires danger glint');
});

test('story-coach-drill: Option A soft gaze cancels immediately on user drag or reducedMotion and fires 0-frame parry before advance()', () => {
 const hints = [
  {id: 'dodge', text: '회피', keys: 'Shift', touch: 'boot', allow: ['move', 'camera', 'dodge'], wolf: 'charge', done: {evade: true}},
  {id: 'guard', text: '방어', keys: 'F', touch: 'shield', allow: ['move', 'camera', 'guard'], wolf: 'snap', done: {block: true}},
 ];
 const foe = {
  active: true, kind: 'wolf', radius: 0.65,
  actor: {position: {x: 0, y: 0, z: 1.2}, rotation: {y: Math.PI}},
  brain: {hp: 300, maxHp: 300, flash: 0, flashDuration: 0.22, mode: 'idle', configureAttacks() {}},
  storyHold: null, storyTell: null, onDamage() {}, hitPlayer() {},
 };
 const justGuards = [];
 const ctrl = new WarriorV2Controller({
  durations: {idle: 1, run: 1, slash: 1, attack: 1.8, judgment: 2, shieldPush: 1.4, dodge: 0.8, hit: 0.5, knockdown: 1, getUp: 1},
 });
 const camera = {alpha: Math.PI / 2};
 let dragged = false, reduced = false;
 const coachState = {index: 0, moved: 0, lastX: null, lastZ: null, alpha: 0, shown: 0, held: 0, nudge: 0, nudgeFrom: null, evaded: false, blocked: false};
 const drill = createCoachDrillController({
  api: {
   world: {mapId: 'great-plains', camera},
   battle: {encounters: [foe], combat: {hp: 100, maxHp: 100, justGuard: {window: 0.25, stagger: 1.6}, onJustGuard: f => justGuards.push(f)}},
   getPlayer: () => ({position: {x: 0, y: 0, z: 0}}),
   getController: () => ctrl,
   playSound() {},
  },
  doc: {documentElement: {dataset: {}}},
  hud: {setHint() {}, setRing() {}},
  getLog: () => ({quest: () => ({id: 'M00'}), step: () => ({id: 'fight'})}),
  scene: {active: false, wolfGait: 'stand', wolfRate: 1},
  tips: {showing: null}, coachState, hintSeconds: 40, touch: false,
  getStarted: () => true, getContent: () => ({COMBAT_HINTS: hints}),
  heightAt: () => 0, wolfRunSpeed: () => 6, wolfGait() {},
  holdWolf: f => { f.storyHold = () => {}; }, releaseWolf: f => { f.storyHold = null; }, feedWolf() {},
  t: k => k, isCameraControlled: () => dragged, reduced: () => reduced,
 });

 // User drag cancels soft gaze immediately
 drill.coach(0.05);
 assert.equal(drill.gazeActive, true);
 dragged = true;
 const frozenAlpha = camera.alpha;
 drill.coach(0.05);
 assert.equal(drill.gazeActive, false, 'user drag cancels soft gaze immediately');
 assert.equal(camera.alpha, frozenAlpha);

 // reducedMotion skips soft gaze entirely
 drill.resetStrike();
 dragged = false; reduced = true; camera.alpha = Math.PI / 2;
 drill.coach(0.05);
 assert.equal(drill.gazeActive, false, 'reducedMotion disables soft gaze');
 assert.equal(camera.alpha, Math.PI / 2);

 // 0-frame shield press (setShieldHeld before controller.advance) still registers Ember Parry
 coachState.index = 1;
 drill.coach(0.05);
 for (let i = 0; i < 120 && drill.strike.phase !== 'bite'; i++) drill.coach(1 / 60);
 assert.equal(drill.strike.phase, 'bite');
 run(dt => drill.coach(dt), 0.22); // right before 0.28 impact
 ctrl.setShieldHeld(true); // NOT calling ctrl.advance() — simulates same-frame keydown before advance
 assert.equal(ctrl.state, 'idle');
 assert.equal(ctrl.shieldPending, true);
 run(dt => drill.coach(dt), 0.10); // crosses impact 0.28s
 assert.equal(justGuards.length, 1, 'same-frame shieldPending press before advance() registers Ember Parry');
});

test('combat-feel + story: single-shot signatureKill fires once on 0th kill frame (no double roll/sound) and combo cadence distinguishes light vs follow-cut vs heavy', () => {
 const engine = new NullEngine();
 const scene = new Scene(engine);
 const cam = new ArcRotateCamera('cam', 0, 1.2, 7, new Vector3(0, 1, 0), scene);
 cam.getViewMatrix(true);
 const baseFov = cam.fov;
 const {document} = parseHTML('<html><body><main id="app"></main></body></html>');
 const sounds = [];
 const ctrl = {state: 'slash', action: {id: 1, state: 'slash', time: 0.45}};
 const wolf = {active: true, kind: 'wolf', radius: 0.65, brain: {hp: 100}, actor: {position: {x: 1, y: 0, z: 2}}};
 const world = {scene, camera: cam, mapId: 'great-plains', navigation: {obstacles: []}};
 const journey = {getItem: () => null, setItem() {}, removeItem() {}};
 const api = {
  world,
  battle: {encounters: [wolf], combatCount: 1},
  getController: () => ctrl,
  getPlayer: () => ({position: {x: 0, y: 0, z: 0}}),
  input: {setSuspended() {}},
  playSound: (cue, opts) => sounds.push({cue, opts}),
 };
 let storyRef = null;
 const feel = createCombatFeel({
  camera: () => cam,
  controller: () => ctrl,
  battle: () => api.battle,
  player: () => api.getPlayer(),
  sound: (cue, opts) => sounds.push({cue, opts}),
  isSignatureFoe: f => storyRef?.isSignatureFoe?.(f) === true,
  reduced: () => false,
  vibrate: () => false,
 });
 storyRef = createStory({api, doc: document, content: chapter1, save: {journey, touch() {}}, combatFeel: feel});
 const story = storyRef;

 try {
  // 1) Combo cadence: slash(light) < attack follow-cut(lightFinish) < heavy < parryRiposte
  feel.note('enemy', wolf, 20, false);
  const stopLight = feel.hitStopRemaining;
  feel.reset();

  ctrl.state = 'attack';
  ctrl.action = {id: 2, state: 'attack', time: 1.20}; // follow-cut window (>= 1.05s)
  feel.note('enemy', wolf, 22, false);
  const stopFinish = feel.hitStopRemaining;
  feel.reset();

  ctrl.state = 'judgment';
  ctrl.action = {id: 3, state: 'judgment', time: 0.90};
  feel.note('enemy', wolf, 36, true);
  const stopHeavy = feel.hitStopRemaining;
  feel.reset();

  feel.justGuard(wolf);
  feel.update(HIT_STOP.justGuard + 0.01);
  ctrl.state = 'slash';
  ctrl.action = {id: 4, state: 'slash', time: 0.45};
  feel.note('enemy', wolf, 40, false);
  const stopRiposte = feel.hitStopRemaining;
  feel.reset();

  assert.equal(stopLight, HIT_STOP.light);
  assert.equal(stopFinish, HIT_STOP.lightFinish);
  assert.equal(stopHeavy, HIT_STOP.heavy);
  assert.equal(stopRiposte, HIT_STOP.parryRiposte);
  assert.ok(stopLight < stopFinish && stopFinish < stopHeavy && stopHeavy < stopRiposte, 'cadence strictly ordered');
  assert.ok(KICK.light < KICK.lightFinish && KICK.lightFinish < KICK.heavy);

  // 2) Single FOV owner + 0-frame syncFov() pins screenArea immediately after combatFeel impact
  assert.equal(Object.prototype.hasOwnProperty.call(cam, 'screenArea'), false, 'unpinned at rest');
  feel.note('enemy', wolf, 36, true);
  story.syncFov(); // called in boot.beforeRender() on frame 0
  assert.equal(Object.prototype.hasOwnProperty.call(cam, 'screenArea'), true, 'screenArea pinned on 0th impact frame');
  assert.ok(cam.fov < baseFov, 'camera.fov punches on 0th frame via syncFov()');
  feel.reset();
  story.resetCombatTransient();
  assert.equal(Object.prototype.hasOwnProperty.call(cam, 'screenArea'), false, 'screenArea unpinned on resetCombatTransient');
  assert.ok(Math.abs(cam.fov - baseFov) < 1e-9);

  // 3) M00/fight tutorial wolf kill fires signatureKill ONCE on 0th frame; story.defeat() never double-fires
  story.start({fresh: false});
  assert.equal(story.log.quest()?.id, 'M00');
  assert.equal(story.log.step()?.id, 'fight');
  assert.equal(story.isSignatureFoe(wolf), true);

  sounds.length = 0;
  wolf.brain.hp = 0;
  ctrl.state = 'slash';
  ctrl.action = {id: 5, state: 'slash', time: 0.45};
  feel.note('enemy', wolf, 25, false);
  assert.equal(feel.inspect().signatureKills, 1, '0th kill frame fires signatureKill once');
  assert.equal(feel.hitStopRemaining, HIT_STOP.signatureKill);
  assert.equal(sounds.filter(s => s.cue === SIGNATURE_SFX.signatureKill).length, 1);
  assert.equal(sounds.filter(s => s.cue === SIGNATURE_SFX.signatureKillSub).length, 1);

  // Next-frame story.defeat() advances quest without double-firing signatureKill or audio
  story.defeat({kind: 'wolf', position: {x: 1, y: 0, z: 2}});
  assert.equal(feel.inspect().signatureKills, 1, 'story.defeat() does not duplicate signatureKill');
  assert.equal(sounds.filter(s => s.cue === SIGNATURE_SFX.signatureKill).length, 1, 'no duplicate kill audio');
  // Conservative rollout: after M00/fight ends, regular foes are not signature foes
  assert.equal(story.isSignatureFoe(wolf), false, 'signatureKill stays scoped to M00/fight (conservative rollout)');
 } finally {
  feel.dispose();
  story.dispose();
  scene.dispose();
  engine.dispose();
 }
});

test('attack-cue-fx: shared eye glint fires once per attack HOLD for live foes, respects camera facing, and skips storyHold tutorial wolf', async t => {
 const engine = new NullEngine();
 const scene = new Scene(engine);
 const cam = new FreeCamera('cam', new Vector3(0, 2, -5), scene);
 cam.setTarget(new Vector3(0, 1, 5));
 cam.getViewMatrix(true);
 caveFogFallback(scene).getInternalTexture().isReady = true;

 const sounds = [], glints = [];
 const makeFoe = (z, storyHold = null) => ({
  active: true,
  kind: 'wolf',
  regularWolfId: 'gray-wolf',
  radius: 0.65,
  actor: {position: new Vector3(0, 0, z), rotation: {y: Math.PI}},
  nodes: {head: {getAbsolutePosition: () => new Vector3(0, 0.9, z)}},
  brain: {hp: 100, mode: 'attack', serial: 11, stagger: 0, impacted: false, durations: {Bite: 1}, state: 'Bite', time: 0},
  motionSpec: () => ({impact: 0.30}), // natural impact 0.268s < TELL.min(0.45s) -> triggers HOLD
  storyHold,
 });
 const liveFront = makeFoe(4, null);
 const liveBehind = makeFoe(-12, null);
 const tutorialHeld = makeFoe(3, () => {});
 tutorialHeld.tellState = {serial: 9001, charge: false, windup: true, total: 0.5, hold: 0.1, held: true, factor: 1, remaining: 0.2, since: 0, impactSerial: -1};

 const cues = createAttackCues({
  scene,
  encounters: () => [liveFront, liveBehind, tutorialHeld],
  sound: (cue, opts) => sounds.push({cue, opts}),
  flashPoint: (kind, x, y, z) => { glints.push({kind, x, y, z}); return true; },
  camera: () => cam,
 });
 t.after(() => { cues.dispose(); scene.dispose(); engine.dispose(); });

 // Drive live foes into HOLD via real tellBrainDt
 for (let i = 0; i < 16; i++) {
  const dt = 1 / 60;
  liveFront.brain.time += tellBrainDt(liveFront, dt) * 1.12;
  liveBehind.brain.time += tellBrainDt(liveBehind, dt) * 1.12;
  cues.update();
 }
 assert.equal(liveFront.tellState.held, true);
 assert.equal(glints.length, 1, 'live foe in front of camera emits shared HOLD eye glint once per serial');
 assert.equal(glints[0].kind, 'glint');
 assert.equal(sounds.length, 2, 'only the 2 live foes emit alert sounds; storyHold tutorial wolf is skipped');
});

test('0.2 isolation & 5-locale guard parry hints stay intact', async () => {
 const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
 const bossSrc = readFileSync(new URL('../src/boss-encounter.js', import.meta.url), 'utf8');
 assert.match(mainSrc, /const v03Stop=world\.gameplayV03\?\(world\.v03\?\.hitStopRemaining\?\?0\):0;/);
 assert.match(mainSrc, /const focusDt=focusActive&&Number\.isFinite\(options\?\.realDt\)&&options\.realDt>0\?options\.realDt:dt;/);
 assert.match(bossSrc, /this\._flashTint=parryRiposte&&this\.world\?\.gameplayV03\?PARRY_FLASH_TINT:null;/);

 const guardHint = chapter1.COMBAT_HINTS.find(h => h.id === 'guard');
 assert.deepEqual(guardHint.done, {block: true}, 'guard tutorial completion stays beginner-safe normal block');
 assert.match(guardHint.keys, /패링/);
 assert.match(guardHint.touch, /패링/);
 for (const lang of ['en', 'ja', 'zh', 'vi']) {
  const {default: pack} = await import(`../src/v03/locales/${lang}.js`);
  assert.ok(pack.story.hints.guard.keys.includes('·'), lang + ' guard keys carries parry sub-hint');
  assert.ok(pack.story.hints.guard.touch.includes('·'), lang + ' guard touch carries parry sub-hint');
 }
});

test('Elena 2P signature combat: postureBreak, armored tremor contrast, danger glint cues, and story.isSignatureFoe', t => {
 const engine = new NullEngine();
 const scene = new Scene(engine);
 const cam = new ArcRotateCamera('cam', -Math.PI / 2, 1.2, 8, new Vector3(0, 1.5, 4), scene);
 cam.getViewMatrix(true);
 caveFogFallback(scene).getInternalTexture().isReady = true;
 t.after(() => { feel.dispose(); cues.dispose(); scene.dispose(); engine.dispose(); });

 const carrier = {position: {x: 0, y: 0, z: 0}, computeWorldMatrix() {}};
 const witch = {
  kind: 'elena',
  phase: 2,
  radius: 1.5,
  active: true,
  storyHold: null,
  actor: {position: new Vector3(0, 0, 5), rotation: {y: Math.PI}},
  carrier,
  nodes: {'mixamorig:Head': {getAbsolutePosition: () => new Vector3(0, 4.1, 5)}},
  brain: {
   hp: 1800, maxHp: 1800, chapterMagic: true, stagger: 0,
   mode: 'attack', serial: 7, impacted: false,
   spell: {magic: 'ray'}, castWarningDuration: 1.6, castWarningElapsed: 1.3,
   repositioning: false, moveKind: null, time: 0.4,
  },
 };
 const feel = createCombatFeel({
  camera: () => cam,
  controller: () => ({state: 'judgment', action: {id: 1, time: 0.8}}),
  battle: () => ({combatCount: 1, encounters: [witch]}),
  player: () => ({position: new Vector3(0, 0, 0)}),
  reduced: () => false,
  vibrate: () => false,
 });

 // 1) Heavy hit against super-armor keeps subdued tremor (40% contrast)
 feel.note('enemy', witch, 64, true);
 let armoredPeak = 0;
 for (let i = 0; i < 6; i++) {
  feel.update(1 / 120);
  feel.beforeRender();
  armoredPeak = Math.max(armoredPeak, Math.hypot(carrier.position.x, carrier.position.z));
  feel.afterRender();
 }
 assert.ok(armoredPeak > 0 && armoredPeak < 0.06, 'super-armor heavy strike suppresses boss tremor: ' + armoredPeak);

 // 2) Posture break (parry or shield push stun) triggers explosive hit-stop, slow tail, FOV punch, riposte window & amplified tremor
 feel.postureBreak(witch);
 assert.equal(feel.timeScale, FREEZE_SCALE);
 assert.equal(feel.parryCounterOpen, true);
 assert.equal(TONE_PULSE.postureBreak.dim, 0);
 assert.ok(feel.fovScale <= 1 - FOV_PUNCH.postureBreak.drop + 0.01);
 let breakPeak = 0;
 for (let i = 0; i < 6; i++) {
  feel.update(1 / 120);
  feel.beforeRender();
  breakPeak = Math.max(breakPeak, Math.hypot(carrier.position.x, carrier.position.z));
  feel.afterRender();
 }
 assert.ok(breakPeak > armoredPeak * 2, `postureBreak tremor (${breakPeak}) clearly dwarfs armored hit (${armoredPeak})`);
 assert.equal(feel.inspect().postureBreaks, 1);

 // 3) Curated 2P Death Ray & charge danger glints reuse pooled flashPoint with 0 new meshes/shaders
 const glints = [], sounds = [];
 const cues = createAttackCues({
  scene,
  encounters: () => [witch],
  sound: (cue, opts) => sounds.push({cue, opts}),
  flashPoint: (kind, x, y, z) => { glints.push({kind, x, y, z}); return true; },
  camera: () => cam,
 });
 cues.update();
 cues.update(); // same serial: must fire only once
 assert.equal(glints.length, 1);
 assert.equal(glints[0].kind, 'glintDanger');
 assert.ok(sounds.some(s => s.cue === 'boss_warning'));

 // Switch to charge windup with new serial -> fires a fresh danger glint
 witch.brain.serial = 8;
 witch.brain.mode = 'move';
 witch.brain.repositioning = true;
 witch.brain.moveKind = 'charge';
 witch.brain.time = 0.4;
 cues.update();
 assert.equal(glints.length, 2);
 assert.equal(glints[1].kind, 'glintDanger');

 // 4) story.isSignatureFoe enables signatureKill for Mourning Elena 2P (not 1P Saint)
 const {document} = parseHTML('<html><body></body></html>');
 const story = createStory({
  api: {world: {scene, camera: cam, mapId: 'witch-cave'}, battle: {encounters: [], combat: {}}, getPlayer: () => null, getController: () => null, input: {setSuspended() {}}},
  doc: document,
  save: {slot: 1, load: () => ({}), save() {}, meta: () => ({}), touch() {}},
  content: chapter1,
  combatLocksTravel: () => false,
 });
 story.start();
 assert.equal(story.isSignatureFoe({kind: 'elena', phase: 2}), true, 'Mourning Elena 2P is a signature foe');
 assert.equal(story.isSignatureFoe({kind: 'elena', phase: 1}), false, 'Phase 1 Saint is not a signature kill');
 story.dispose();
});
