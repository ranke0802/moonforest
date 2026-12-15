import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera, FreeCamera, NullEngine, Scene, Vector3} from '@babylonjs/core';
import {parseHTML} from 'linkedom';
import {
 createCombatFeel, FREEZE_SCALE, HIT_STOP, SLOW_TAIL, FOV_PUNCH, TONE_PULSE,
} from '../src/v03/combat-feel.js';
import {createHitMarks, FLASH_KINDS} from '../src/v03/hit-marks.js';
import {createV03Remaster} from '../src/v03/remaster-theme.js';
import {createCoachDrillController, TUTORIAL_BEATS} from '../src/v03/story-coach-drill.js';
import {createStory} from '../src/v03/story.js';
import * as chapter1 from '../src/v03/data/chapter1.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {applyHitFlash, PARRY_FLASH_TINT} from '../src/hit-feedback.js';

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

 // 1) Just Guard: hit stop -> slow tail -> FOV punch -> tone pulse -> body-scaled tremor
 feel.justGuard(foe);
 assert.equal(feel.timeScale, FREEZE_SCALE);
 assert.ok(feel.fovScale < 1 && feel.fovScale >= 0.93, 'justGuard applies micro FOV punch: ' + feel.fovScale);
 assert.equal(tones.at(-1), TONE_PULSE.justGuard);

 // Body-scaled tremor: large foe (radius 1.4) peaks > 5.5cm and <= 8.5cm, restoring to exact 0 every frame
 let peakTremor = 0;
 for (let i = 0; i < 6; i++) {
  feel.update(1 / 120);
  feel.beforeRender();
  peakTremor = Math.max(peakTremor, Math.hypot(carrier.position.x, carrier.position.z));
  feel.afterRender();
  assert.equal(carrier.position.x, 0);
  assert.equal(carrier.position.z, 0);
 }
 assert.ok(peakTremor > 0.055 && peakTremor <= 0.086, 'scaled tremor peak visible on large foe: ' + peakTremor);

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

 // 3) Signature Kill: freeze -> slow tail -> FOV punch -> tone pulse -> soft focus cancelled immediately on user input
 feel.signatureKill(foe, {slowSeconds: 0.35, focusSeconds: 0.45});
 assert.equal(feel.timeScale, FREEZE_SCALE);
 assert.equal(tones.at(-1), TONE_PULSE.signatureKill);
 assert.ok(Math.abs(feel.fovScale - (1 - FOV_PUNCH.signatureKill.drop)) < 0.02);
 feel.update(0.06);
 assert.ok(feel.focusOffset && feel.focusOffset.weight > 0, 'soft finish focus active');
 feel.cancelFocus();
 assert.equal(feel.focusOffset, null, 'user drag cancels soft finish focus immediately');

 run(dt => feel.update(dt), 0.7);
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

test('hit-marks: 4-ray eye glint reuses the single pooled 1-DC flash mesh (0 new shaders) and syncs with hit-stop clock', async t => {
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

 assert.ok(FLASH_KINDS.glint && FLASH_KINDS.glintDanger);
 assert.equal(fx.flash('glint', 1, 1.1, 2), true);
 assert.equal(fx.flash('glintDanger', -1, 1.2, 2), true);
 assert.equal(fx.inspect().flashes, 2);
 assert.equal(scene.meshes.length, meshesBefore, '0 new meshes for eye glints');
 scene.render();
 assert.equal(Object.keys(engine._compiledEffects).length, effectsBefore, '0 new shader compilations for eye glints');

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
 const ctrl = {state: 'idle', guarding: false, shieldPending: false, action: null};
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

 const drill = createCoachDrillController({
  api: {
   world: {mapId: 'great-plains', camera: {alpha: 0}},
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
 });

 // 1) Turn into charge lesson -> turn beat + danger glint + brace pose + ready glint
 drill.coach(0.05);
 assert.equal(beats[0], TUTORIAL_BEATS.turn, 'turn into first drill emits encounter beat');
 assert.equal(glints[0].kind, 'glintDanger', 'turn emits danger glint');
 run(dt => drill.coach(dt), 0.6); // pass DRILL.turn(0.5) -> enter ready
 assert.equal(scene.wolfGait, 'brace', 'ready phase holds crouch brace pose instead of stand');
 run(dt => drill.coach(dt), 0.5); // pass glintAt(0.45)
 assert.ok(glints.length >= 2 && glints[1].kind === 'glintDanger', 'charge ready fires danger glint');
 assert.ok(foe.tellState, 'drill syncs tellState for attack-cue-fx');

 // 2) Move to guard ('snap') lesson -> timed shieldPush triggers Ember Parry + wolf flinch + completes lesson
 coachState.index = 2;
 drill.coach(0.05); // switch play to 'snap' (rest 0.6s)
 run(dt => drill.coach(dt), 0.65); // enter snap ready
 assert.equal(scene.wolfGait, 'brace', 'snap ready holds crouch brace');
 run(dt => drill.coach(dt), 0.60); // enter bite phase
 assert.equal(drill.strike.phase, 'bite');
 // Advance past parry glint timing (impact 0.33 - 0.22 = 0.11s)
 run(dt => drill.coach(dt), 0.14);
 assert.ok(glints.some(g => g.kind === 'glint'), 'snap fires golden parry-timing eye glint before contact');
 assert.equal(foe.tellState.windup, true, 'bite keeps tellState active for attack-cue-fx ribbon');

 // Raise shield right before contact (within 0.25s justGuard window)
 ctrl.state = 'shieldPush';
 ctrl.shieldPending = true;
 ctrl.action = {id: 42, state: 'shieldPush', actionId: 42, actionElapsed: 0.08};
 run(dt => drill.coach(dt), 0.22); // cross impact 0.33s

 assert.equal(justGuards.length, 1, 'timed guard in tutorial triggers Ember Parry (onJustGuard)');
 assert.equal(justGuards[0], foe);
 assert.equal(mesh.overlayColor, PARRY_FLASH_TINT, 'parried tutorial wolf flashes parry tint');
 assert.equal(drill.strike.phase, 'flinch', 'parried wolf immediately enters flinch recoil');
 assert.equal(coachState.index, 3, 'successful parry advances guard lesson straight into attack follow-up');

 // 3) Completing all lessons unleashes wolf with signature beat + danger glint
 coachState.index = hints.length;
 drill.coach(0.05);
 assert.equal(foe.storyHold, null, 'wolf released into live combat');
 assert.equal(beats.at(-1), TUTORIAL_BEATS.unleash, 'release emits unleash encounter beat');
 assert.equal(glints.at(-1).kind, 'glintDanger', 'release fires danger glint');
});

test('story: single FOV owner pins screenArea during combatFeel FOV punch (even with slow-fx OFF) and M00/fight defeat fires signatureKill', t => {
 const engine = new NullEngine();
 const scene = new Scene(engine);
 const cam = new ArcRotateCamera('cam', 0, 1.2, 7, new Vector3(0, 1, 0), scene);
 const baseFov = cam.fov;
 const {document} = parseHTML('<html><body><main id="app"></main></body></html>');
 const sounds = [];
 const sigCalls = [];
 let fovScale = 1;
 const combatFeel = {
  get fovScale() { return fovScale; },
  signatureKill(foe, opts) { sigCalls.push({foe, opts}); },
  encounterBeat() {},
  cancelFocus() {},
 };
 const wolf = {active: true, kind: 'wolf', radius: 0.65, brain: {hp: 0}, actor: {position: {x: 1, y: 0, z: 2}}};
 const world = {scene, camera: cam, mapId: 'great-plains', navigation: {obstacles: []}};
 const journey = {getItem: () => null, setItem() {}, removeItem() {}};
 const api = {
  world,
  battle: {encounters: [wolf], combatCount: 0},
  getController: () => null,
  getPlayer: () => null,
  input: {setSuspended() {}},
  playSound: (cue, opts) => sounds.push({cue, opts}),
 };
 const story = createStory({api, doc: document, content: chapter1, save: {journey, touch() {}}, combatFeel});
 t.after(() => { story.dispose(); scene.dispose(); engine.dispose(); });

 // 1) Single FOV owner with default slow-fx OFF: pinScreenArea while combatFeel.fovScale < 1, restore & unpin at 1
 assert.equal(Object.prototype.hasOwnProperty.call(cam, 'screenArea'), false, 'unpinned at rest');
 fovScale = 0.94;
 story.tickSlow(1 / 60);
 assert.equal(Object.prototype.hasOwnProperty.call(cam, 'screenArea'), true, 'screenArea pinned during FOV punch');
 assert.ok(Math.abs(cam.fov - baseFov * 0.94) < 1e-6, 'camera.fov follows combatFeel.fovScale');

 // Resetting combat transient immediately restores base FOV and unpins screenArea
 fovScale = 1;
 story.resetCombatTransient();
 assert.equal(Object.prototype.hasOwnProperty.call(cam, 'screenArea'), false, 'screenArea unpinned on resetCombatTransient');
 assert.ok(Math.abs(cam.fov - baseFov) < 1e-9, 'base FOV restored cleanly');

 // Normal recovery through tickSlow also restores and unpins
 fovScale = 0.95;
 story.tickSlow(1 / 60);
 assert.equal(Object.prototype.hasOwnProperty.call(cam, 'screenArea'), true);
 fovScale = 1;
 story.tickSlow(1 / 60);
 assert.equal(Object.prototype.hasOwnProperty.call(cam, 'screenArea'), false, 'screenArea unpinned when fovScale returns to 1');
 assert.ok(Math.abs(cam.fov - baseFov) < 1e-9);

 // 2) M00/fight tutorial wolf defeat invokes signatureKill + critical/land sound layering
 story.start({fresh: false});
 assert.equal(story.log.quest()?.id, 'M00');
 assert.equal(story.log.step()?.id, 'fight');
 story.defeat({kind: 'wolf', position: {x: 1, y: 0, z: 2}});
 assert.equal(sigCalls.length, 1, 'M00/fight defeat invokes combatFeel.signatureKill');
 assert.equal(sigCalls[0].foe, wolf);
 assert.equal(sigCalls[0].opts.slowSeconds, 0.35);
 assert.equal(sigCalls[0].opts.focusSeconds, 0.45);
 assert.ok(sounds.some(s => s.cue === 'critical'), 'tutorial wolf kill layers critical sound');
 assert.ok(sounds.some(s => s.cue === 'land'), 'tutorial wolf kill layers heavy land thud');
});
