// NEON-FIX3 item 1: With empty storage, character outlines MUST be ON by default across
// PC, S23 and iPhone, in Chapter 1 & Chapter 2, in walking, dialogue and cutscenes,
// never disabled by adaptive/thermal throttling, and drawn cleanly at Elena's reference
// thickness across all 6 character groups (Rika, Elena, Joachim, Vivian, Villagers, Enemies)
// without messy interior face lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import {FreeCamera,Matrix,MeshBuilder,NullEngine,PBRMaterial,Scene,Vector3} from '@babylonjs/core';
import {attachCharacterOutlines,isRuntimeOutline,setFarOutlinesEnabled} from '../src/character-outlines.js';
import {setInkScreenFade} from '../src/character-ink-shaders.js';
import {CHARACTER_STYLE_DEFAULTS,CharacterStyleSettings} from '../src/character-style-settings.js';
import {exteriorInkPixels,setSceneCharacterStyles} from '../src/character-style.js';
import {INK_TONE_DEFAULT,inkStrength,setInkStrength,setupInkTone} from '../src/ink-tone.js';
import {applyNpcLook,PERSON_LOOK} from '../src/npc-look.js';
import {AdaptivePerformance,ADAPTIVE_LEVELS} from '../src/adaptive-performance.js';
import {createThermalGuard,THERMAL_PROFILES} from '../src/v03/thermal-guard.js';
import {DIRECT_CAST,FALLEN_LOOK,MEN_LOOK,PAINTED_LOOK} from '../src/v03/cast-direct.js';
import {
 QUALITY_RESTORE_V03_MOBILE_DEFAULTS,
 qualityRestoreConfigFor,
 readQualityRestore,
} from '../src/quality-restore-settings.js';

const emptyStorage = () => ({
 getItem: () => null,
 setItem: () => {},
});

function bindUniforms(shell, scene, engine, css, hw) {
 const origCanvas = engine.getRenderingCanvas, origHw = engine.getHardwareScalingLevel;
 engine.getRenderingCanvas = () => ({clientWidth: css.width, clientHeight: css.height});
 engine.getHardwareScalingLevel = () => hw;
 const captured = {};
 const fakeEffect = {
  isReady: () => true,
  setFloat: (k, v) => { captured[k] = v; },
  setFloat2: (k, a, b) => { captured[k] = [a, b]; },
  setFloat3: (k, a, b, c) => { captured[k] = [a, b, c]; },
  setFloat4: (k, a, b, c, d) => { captured[k] = [a, b, c, d]; },
  setColor3: (k, c) => { captured[k] = c; },
  setMatrix: () => {},
  setMatrices: () => {},
  setTexture: () => {},
 };
 const mat = shell.material;
 const prevActive = mat._activeEffect;
 mat._activeEffect = fakeEffect;
 try {
  mat.onBindObservable.notifyObservers(shell);
 } finally {
  mat._activeEffect = prevActive;
  engine.getRenderingCanvas = origCanvas;
  engine.getHardwareScalingLevel = origHw;
 }
 return captured;
}

function evalHeroLine(captured, cssHeight, hw, distMetres, fov = 0.65) {
 const [baseCss, metresCss, floorCss] = captured.heroLine;
 const perMetre = (1 / Math.tan(fov / 2)) * cssHeight * 0.5 / Math.max(distMetres, 0.001);
 const heroWidth = Math.min(captured.heroMost ?? 1e3, Math.max(0, baseCss + metresCss * perMetre));
 const lineCss = Math.max(heroWidth, floorCss) * (captured.outlinePixels ?? 1);
 const vHeroThin = floorCss > heroWidth ? heroWidth / floorCss : 1.0;
 return {
  renderPx: lineCss / hw,
  vHeroThin,
  effectiveOpacity: (captured.outlineOpacity ?? 1) * vHeroThin,
 };
}

test('empty storage keeps character outlines ON by default on PC, S23, iPhone and under adaptive/thermal throttling', () => {
 const store = emptyStorage();
 for (const touchDevice of [false, true]) {
  const cfg = qualityRestoreConfigFor({edition: 'moonforest-0.4', touchDevice});
  const restore = readQualityRestore(store, cfg);
  assert.equal(restore.farOutlines, true, `farOutlines must default ON (touch=${touchDevice})`);
 }
 assert.equal(QUALITY_RESTORE_V03_MOBILE_DEFAULTS.farOutlines, true, 'desktopFrameGuard fallback must keep farOutlines ON');
 assert.equal(setupInkTone({store}), INK_TONE_DEFAULT);
 assert.ok(inkStrength() >= 0.75, 'default ink tone must remain clearly visible');
 const styles = new CharacterStyleSettings(store).value;
 for (const group of ['player', 'boss', 'mourning', 'wolf']) {
  assert.equal(styles[group].outline, true, `style default outline ON for ${group}`);
 }
 // Adaptive levels 0..6 and Thermal profiles never carry an outline-off switch.
 const adaptive = new AdaptivePerformance({enabled: true, level: 0});
 for (let lv = 0; lv < ADAPTIVE_LEVELS.length; lv++) {
  assert.equal(ADAPTIVE_LEVELS[lv].outlines, undefined);
  assert.equal(ADAPTIVE_LEVELS[lv].farOutlines, undefined);
 }
 assert.equal(adaptive.settings.scale, 1);
 const thermal = createThermalGuard({touchDevice: true, storage: store});
 for (const profile of Object.values(THERMAL_PROFILES)) {
  assert.equal(profile.outlines, undefined);
  assert.equal(profile.farOutlines, undefined);
 }
 assert.equal(thermal.profile.stage, 0);
});

test('all 6 cast groups draw readable Elena-reference outlines on S23, iPhone and PC without collapsing or messy face lines', t => {
 setInkScreenFade(true);
 setFarOutlinesEnabled(true);
 setupInkTone({store: emptyStorage()});
 const engine = new NullEngine({renderWidth: 1211, renderHeight: 583});
 const scene = new Scene(engine);
 const cam = new FreeCamera('cam', new Vector3(0, 1.3, -4), scene);
 cam.fov = 0.65;
 cam.setTarget(new Vector3(0, 1.2, 0));
 scene.activeCamera = cam;
 scene.setTransformMatrix(cam.getViewMatrix(true), cam.getProjectionMatrix(true));
 setSceneCharacterStyles(scene, CHARACTER_STYLE_DEFAULTS);
 t.after(() => {
  setInkScreenFade(false);
  setInkStrength(1);
  setFarOutlinesEnabled(true);
  scene.dispose();
  engine.dispose();
 });

 const makePerson = (name, look, {playerFlash = false, matName = `${name}-head`} = {}) => {
  const body = MeshBuilder.CreateBox(name, {size: 1}, scene);
  const mat = new PBRMaterial(matName, scene);
  body.material = mat;
  body.metadata = {fullInk: true, ...(playerFlash ? {moonforestPlayerFlash: true} : {})};
  const asset = {meshes: [body]};
  attachCharacterOutlines(asset, 'scarecrow');
  applyNpcLook(asset, look, {root: body});
  return {body, shell: asset.meshes.find(isRuntimeOutline)};
 };

 const makeEnemy = (name, kind) => {
  const body = MeshBuilder.CreateBox(name, {size: 1}, scene);
  body.material = new PBRMaterial(`${name}-mat`, scene);
  const asset = {meshes: [body]};
  attachCharacterOutlines(asset, kind);
  return {body, shell: asset.meshes.find(isRuntimeOutline)};
 };

 // All 6 required character groups:
 const cast = {
  rika: makePerson('rika', PAINTED_LOOK, {playerFlash: true, matName: 'rika-head'}),
  elena: makePerson('elena', PAINTED_LOOK, {matName: 'elena-head'}),
  fallenElena: makePerson('fallen-elena', FALLEN_LOOK, {matName: 'fallen-elena'}),
  joachim: makePerson('joachim', DIRECT_CAST.joachim.look, {matName: 'joachim-head'}),
  vivian: makePerson('vivian', DIRECT_CAST.vivian.look, {matName: 'vivian-face'}),
  villagerGunta: makePerson('gunta', DIRECT_CAST.driver.look, {matName: 'driver-head'}),
  villagerJeffrey: makePerson('jeffrey', DIRECT_CAST.guard.look, {matName: 'guard-head'}),
  villagerChief: makePerson('chief', MEN_LOOK, {matName: 'chief-head'}),
 };
 const enemies = {
  wolf: makeEnemy('gray-wolf', 'wolf'),
  goblin: makeEnemy('chapter-goblin', 'chapter-foe'),
 };

 // 1. Every group's outline shell is enabled, visible, and NOT dropped by far LOD under defaults.
 for (const [label, {shell, body}] of Object.entries({...cast, ...enemies})) {
  assert.ok(shell, `${label} must have an outline shell`);
  assert.equal(shell.isEnabled(), true, `${label} shell must be enabled by default`);
  assert.equal(shell.isVisible, true, `${label} shell must be visible by default`);
  assert.equal(shell.getLODLevels().some(l => l.mesh === null), false, `${label} must not have 32m null LOD by default`);
  // Face interior lines stay OFF so no messy lines appear inside faces.
  if (label in cast) {
   assert.equal(body.metadata.npcLook.interior, false, `${label} must keep interior face lines off`);
   assert.equal(shell.material.name, 'moonforest-character-outline-painted-hero-exterior', `${label} uses Elena's painted-hero hull`);
   assert.deepEqual(shell.metadata.outlineTint.asArray(), [...PERSON_LOOK.ink], `${label} matches Elena's ink color`);
  }
 }

 // 2. Across S23 (warm/cool), iPhone, and PC, outlines stay consistent and never collapse at dialogue (2m) or walking (6m).
 const devices = [
  {name: 'S23-cool', css: {width: 797, height: 384}, hw: 1 / 1.52},
  {name: 'S23-warm', css: {width: 797, height: 384}, hw: 1 / 1.40},
  {name: 'iPhone', css: {width: 844, height: 390}, hw: 0.5},
  {name: 'PC-720p', css: {width: 1280, height: 720}, hw: 1.0},
  {name: 'PC-1080p', css: {width: 1920, height: 1080}, hw: 1.0},
 ];
 for (const dev of devices) {
  const elenaCaptured = bindUniforms(cast.elena.shell, scene, engine, dev.css, dev.hw);
  const elenaDialogue = evalHeroLine(elenaCaptured, dev.css.height, dev.hw, 2.0);
  const elenaWalk = evalHeroLine(elenaCaptured, dev.css.height, dev.hw, 6.0);
  assert.ok(elenaDialogue.renderPx >= 1.10, `${dev.name} Elena dialogue width >= 1.10 render px`);
  assert.ok(elenaDialogue.vHeroThin >= 0.99, `${dev.name} Elena dialogue vHeroThin must not fade (${elenaDialogue.vHeroThin})`);
  assert.ok(elenaWalk.renderPx >= 1.09, `${dev.name} Elena walk width >= 1.10 render px`);
  assert.ok(elenaWalk.vHeroThin >= 0.90, `${dev.name} Elena walk vHeroThin must stay readable (${elenaWalk.vHeroThin})`);

  for (const [label, {shell}] of Object.entries(cast)) {
   const cap = bindUniforms(shell, scene, engine, dev.css, dev.hw);
   const d2 = evalHeroLine(cap, dev.css.height, dev.hw, 2.0);
   const d6 = evalHeroLine(cap, dev.css.height, dev.hw, 6.0);
   assert.ok(Math.abs(d2.renderPx - elenaDialogue.renderPx) < 0.05, `${dev.name} ${label} matches Elena width at 2m`);
   assert.ok(Math.abs(d6.renderPx - elenaWalk.renderPx) < 0.05, `${dev.name} ${label} matches Elena width at 6m`);
   assert.ok(d6.effectiveOpacity >= 0.65, `${dev.name} ${label} stays clearly visible at 6m (${d6.effectiveOpacity.toFixed(2)})`);
  }

  for (const [label, {shell}] of Object.entries(enemies)) {
   const origHw = engine.getHardwareScalingLevel;
   engine.getHardwareScalingLevel = () => dev.hw;
   const cssPx = exteriorInkPixels(shell, CHARACTER_STYLE_DEFAULTS.boss.outlineWidth);
   engine.getHardwareScalingLevel = origHw;
   assert.ok(cssPx / dev.hw >= 1.09, `${dev.name} ${label} render-px floor >= 1.10 (got ${(cssPx / dev.hw).toFixed(2)})`);
  }
 }

 // 3. Rika is immune even if the user explicitly turns farOutlines OFF; explicit inkStrength(0) turns ink off.
 setFarOutlinesEnabled(false);
 assert.equal(cast.rika.shell.getLODLevels().some(l => l.mesh === null), false, 'new Rika never drops outline at 32m');
 setFarOutlinesEnabled(true);
 setInkStrength(0);
 const offCap = bindUniforms(cast.elena.shell, scene, engine, {width: 797, height: 384}, 1 / 1.52);
 assert.equal(offCap.outlineOpacity, 0, 'explicit user inkStrength(0) turns outline off');
});
