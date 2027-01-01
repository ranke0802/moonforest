// Lossless Winter & Night (?fast-winternight=0) structural optimizations:
// - SNOW_GLSL reuses lkSnowFine & lkSnowDist from lkSnowOn inside lkSnowLit and skips roll texture fetch beyond 48m.
// - LOOK_LIGHT_GLSL lkThrough skips unused fir/deciduous texture reads in winter and distant faint reads in summer.
// - VillageToonShade early-outs vertical walls (<0.20) before lkSnowSky and skips lkShade fetch on high roofs (>=0.999).
// - LEAN_VERTEX/LEAN_BODY hoist lkSnowMuch() & sun-azimuth to vertex varying, skip >40m nC noise read, skip dead buried normal/leaf math, and skip redundant flat-snow normalize.
// - createGroundTone stays quiet at night when fireflyLight is stationary, restoring idle calm throttling at 22:30.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import {fastOn} from '../src/fast-switch.js';
import {SNOW_GLSL} from '../src/v03/look/ground-snow-glsl.js';
import {LOOK_LIGHT_GLSL} from '../src/v03/look/sky-glsl.js';
import {LEAN_BODY,LEAN_DEFINITIONS,LEAN_VERTEX,LEAN_VERTEX_DEFINITIONS} from '../src/v03/look/ground-cache-glsl.js';
import {createGroundTone} from '../src/v03/look/ground-cover.js';
import {VillageToonShade} from '../src/village-toon.js';

test('winternight fast switch defaults on and shader optimizations are present', () => {
 assert.equal(fastOn('winternight'), true);
 assert.match(SNOW_GLSL, /lkSnowFine/);
 assert.match(SNOW_GLSL, /lkSnowDist/);
 assert.match(LOOK_LIGHT_GLSL, /float sMix=smoothstep\(\.40,\.60,g\)/);
 assert.match(LEAN_VERTEX_DEFINITIONS, /vLgSnow/);
 assert.match(LEAN_VERTEX, /vLgSnow=vec4/);
 assert.match(LEAN_BODY, /vLgSnow\.x/);
 assert.match(LEAN_BODY, /if\(!buried\)/);
 assert.doesNotMatch(LEAN_BODY, /vLgSky\.rgb/);

 const engine = new NullEngine();
 engine._webGLVersion = 2;
 const scene = new Scene(engine);
 try {
  const mat = new PBRMaterial('test-house', scene);
  mat.specularIntensity = 0;
  mat.environmentIntensity = 0;
  const plugin = new VillageToonShade(mat, {direction: {x: 0, y: 1, z: 0}, shadowsActive: true});
  const frag = plugin.getCustomCode('fragment').CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION;
  assert.match(frag, /if \(lkN\.y >= 0\.20\)/);
  assert.match(frag, /lkHigh >= 0\.999 \? 1\.0 : mix\(lkSnowSky/);
 } finally {
  scene.dispose();
  engine.dispose();
 }
});

test('createGroundTone keeps night idle calm when fireflyLight is stationary and wakes immediately on movement', () => {
 const engine = new NullEngine();
 const scene = new Scene(engine);
 scene.metadata = {v03Remaster: {fireflyLight: [10, 0, -5, 1.0]}};
 const options = {amounts: new Float32Array(16).fill(1), INDEX: {noise: 0, normal: 1, rough: 2, ao: 3, scatter: 4}};
 try {
  const tone = createGroundTone({scene, options, season: 'winter', map: {}});
  // First update observes initial fireflyLight (changed from 0 -> [10,0,-5,1])
  assert.equal(tone.quiet, false);
  // Subsequent frames while standing still at 22:30 night (including slow 0.22 Hz firefly breath): quiet=true!
  scene.metadata.v03Remaster.fireflyLight = [10, 0, -5, 0.992];
  tone.update(1 / 60);
  assert.equal(tone.quiet, true, 'stationary fireflyLight with slow breath at night allows idle calm throttling');
  // Moving player shifts fireflyLight -> wakes immediately!
  scene.metadata.v03Remaster.fireflyLight = [10.1, 0, -5, 0.99];
  tone.update(1 / 60);
  assert.equal(tone.quiet, false, 'moving fireflyLight wakes ground tone immediately');
  // Stopping again returns to quiet on next frame
  tone.update(1 / 60);
  assert.equal(tone.quiet, true);
  // Sudden toggle off (entering cave) wakes immediately
  scene.metadata.v03Remaster.fireflyLight = [10.1, 0, -5, 0];
  tone.update(1 / 60);
  assert.equal(tone.quiet, false, 'cave toggle off wakes ground tone immediately');
 } finally {
  scene.dispose();
  engine.dispose();
 }
});
