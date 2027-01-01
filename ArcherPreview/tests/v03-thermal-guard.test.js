import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core';
import { createWorld } from '../src/world.js';
import { RenderActivity } from '../src/render-policy.js';
import {
  THERMAL_MODE_KEY,
  THERMAL_PROFILES,
  createThermalGuard,
  defaultThermalMode,
  mountThermalSettings,
  readThermalMode,
} from '../src/v03/thermal-guard.js';
import { createV03NatureMeadow } from '../src/v03/nature-meadow.js';
import { createV03NatureWeather } from '../src/v03/nature-weather.js';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
}

test('0.3 thermal guard defaults to auto on mobile, max on PC, and steps through warm/hot/cooldown cleanly', () => {
  assert.equal(defaultThermalMode(true), 'auto');
  assert.equal(defaultThermalMode(false), 'max');

  const store = memoryStorage();
  let clock = 0;
  const changes = [];
  const guard = createThermalGuard({
    touchDevice: true,
    storage: store,
    now: () => clock,
    onChange: (profile, mode, reason) => changes.push({ stage: profile.stage, mode, reason }),
  });

  // Minute-0 mobile cool state: 60 FPS floor (no 45 FPS idle cap), uncapped 125% DPR, 100% lush grass, zero detail cuts
  assert.equal(guard.mode, 'auto');
  assert.equal(guard.stage, 0);
  assert.equal(guard.profile.activeFpsCap, 60);
  assert.equal(guard.profile.idleFpsCap, 60);
  assert.equal(guard.profile.idleRest, false);
  assert.equal(guard.profile.maxTouchPixelRatio, Infinity);
  assert.equal(guard.profile.renderScaleMul, 1.0);
  assert.equal(guard.profile.meadowScale, 1.0);
  assert.equal(guard.profile.detailCullCap, 0);

  const advance = (seconds, opts) => {
    const steps = Math.ceil(seconds / 0.02);
    for (let i = 0; i < steps; i++) {
      clock += 20;
      guard.sample(20, opts);
    }
  };

  // Sustained warm workload (>=10.5 ms for 10s+) -> Stage 1 warm (still 60 FPS, 125%->120%, zero visual cuts)
  advance(12, { active: true, workMs: 12.5, adaptiveLevel: 2 });
  assert.equal(guard.stage, 1, 'enters warm stage after sustained load');
  assert.equal(guard.profile.activeFpsCap, 60, 'warm stage preserves 60 FPS');
  assert.equal(guard.profile.renderScaleMul, 0.96);
  for (const key of ['maxTouchPixelRatio', 'meadowScale', 'detailCullCap', 'skipPollen', 'lean', 'shadowRefresh', 'actorShadowRange']) assert.equal(guard.profile[key], THERMAL_PROFILES.auto0[key], key + ' never degrades visually');

  // Domain Expansion pauses thermal stepping so 2P fight does not trigger mid-cut transitions
  advance(15, { active: true, workMs: 18, adaptiveLevel: 5, domainActive: true });
  assert.equal(guard.stage, 1, 'ignores frames while 2P Domain Expansion owns the scene');

  // Sustained hot workload (>=14.5 ms / Lv 4 for 12s+) -> Stage 2 hot (60 FPS floor, 112.5% down to 100% floor, zero visual cuts)
  advance(14, { active: true, workMs: 16.4, adaptiveLevel: 4 });
  assert.equal(guard.stage, 2, 'enters hot cool-down stage under sustained throttling');
  assert.equal(guard.profile.activeFpsCap, 60, '60 FPS floor even in hot stage (author 2027-01-01)');
  assert.equal(guard.profile.renderScaleMul, 0.90);
  assert.equal(guard.profile.meadowScale, 1);

  // Sustained light workload (<10.5 ms for 26s+) -> recovers smoothly Stage 2 -> 1 -> 0
  advance(28, { active: true, workMs: 7.5, adaptiveLevel: 1 });
  assert.equal(guard.stage, 1, 'cools down from stage 2 to stage 1');
  advance(28, { active: true, workMs: 7.0, adaptiveLevel: 0 });
  assert.equal(guard.stage, 0, 'recovers fully to stage 0 once phone is cool');
  assert.ok(changes.length >= 4);

  // Explicit cool mode and max mode persist cleanly
  guard.setMode('cool');
  assert.equal(readThermalMode(store, true), 'cool');
  assert.equal(store.getItem(THERMAL_MODE_KEY), 'cool');
  assert.equal(guard.profile, THERMAL_PROFILES.cool);
  assert.equal(guard.profile.activeFpsCap, 60);

  guard.setMode('max');
  assert.equal(guard.profile, THERMAL_PROFILES.max);
  assert.equal(guard.profile.idleRest, false);
  assert.equal(guard.profile.maxTouchPixelRatio, Infinity);

  // Desktop stays uncapped by default
  const pcGuard = createThermalGuard({ touchDevice: false, storage: memoryStorage() });
  assert.equal(pcGuard.mode, 'max');
  assert.equal(pcGuard.profile, THERMAL_PROFILES.max);
});

test('RenderActivity applies the idle and overlay thermal rest on touch only, waking immediately on input', () => {
  let clock = 1000;
  const phone = new RenderActivity(true, () => clock);
  const pc = new RenderActivity(false, () => clock);

  // Existing callers without thermalRest keep exact 60 / 120 defaults
  assert.equal(phone.limit(), 60);
  assert.equal(pc.limit(), 120);

  // Active play stays 60 FPS
  assert.equal(phone.limit({ busy: true, thermalRest: true, restFps: 30, activeCap: 60 }), 60);

  // Dialogue / menu overlay immediately rests at 30 FPS when not in combat/moving
  assert.equal(phone.limit({ busy: false, overlayOpen: true, thermalRest: true, restFps: 30, activeCap: 60 }), 30);
  // Combat or movement overrides overlay rest immediately
  assert.equal(phone.limit({ busy: true, overlayOpen: true, thermalRest: true, restFps: 30, activeCap: 60 }), 60);

  // Standing idle: stays 60 FPS for 3s grace, then rests at 30 FPS
  clock += 2000;
  assert.equal(phone.limit({ busy: false, thermalRest: true, restFps: 30, activeCap: 60 }), 60);
  clock += 1500;
  assert.equal(phone.limit({ busy: false, thermalRest: true, restFps: 30, activeCap: 60 }), 30);

  // Instant wakeup on touch / wake()
  phone.wake();
  assert.equal(phone.limit({ busy: false, thermalRest: true, restFps: 30, activeCap: 60 }), 60);

  // Cool mode active cap = 30 FPS
  assert.equal(phone.limit({ busy: true, thermalRest: true, restFps: 24, activeCap: 30 }), 30);
  assert.equal(phone.limit({ busy: false, overlayOpen: true, thermalRest: true, restFps: 24, activeCap: 30 }), 24);

  // Desktop never rests even if thermalRest passed
  clock += 10000;
  assert.equal(pc.limit({ busy: false, overlayOpen: true, thermalRest: true, restFps: 30 }), 120);
});

test('meadow density scaling and weather pollen skip respond cleanly to thermal profiles without breaking rain', () => {
  const engine = new NullEngine();
  const world = createWorld(engine, { village: true, plains: true, touchDevice: true, gameplayV03: true });
  try {
    const meadow = createV03NatureMeadow(world, { ios: false });
    const weather = createV03NatureWeather(world, { ios: false });
    const state = { nature: true, particleMode: 'pollen', rainIntensity: 0, skipPollen: false, weatherMode: 'clear', timeMode: 'morning' };
    meadow.syncState(state);
    meadow.update(1, 0.016, { x: 0, y: 0, z: 0 }, state);
    const fullCount = meadow.inspect().grassCount;
    assert.ok(fullCount > 100, `meadow fills grass tufts (${fullCount})`);

    meadow.setDensityScale(0.52);
    const hotCount = meadow.inspect().grassCount;
    assert.ok(hotCount < fullCount * 0.65 && hotCount > fullCount * 0.42, `hot density scales grass smoothly (${fullCount} -> ${hotCount})`);
    // Verify per-chunk density scaling preserves full forward reach (never truncates distant chunks!)
    {
      const buf = meadow.grassMesh._thinInstanceDataStorage.matrixData;
      let maxDist = 0;
      for (let i = 0; i < hotCount; i++) {
        maxDist = Math.max(maxDist, Math.hypot(buf[i * 16 + 12], buf[i * 16 + 14]));
      }
      assert.ok(maxDist >= 30, `scaled meadow must keep full forward reach >=30m instead of truncating distant chunks (got ${maxDist.toFixed(1)}m)`);
    }

    meadow.setDensityScale(1.0);
    assert.equal(meadow.inspect().grassCount, fullCount, 'restoring density restores full grass count');

    weather.syncState(state);
    assert.equal(weather.glowMesh.isEnabled(), true);
    state.skipPollen = true;
    weather.update(2, 0.016, { x: 0, y: 0, z: 0 }, state);
    assert.equal(weather.glowMesh.isEnabled(), false, 'thermal skipPollen hides ambient glow motes');
    state.particleMode = 'rain';
    state.rainIntensity = 0.8;
    weather.update(3, 0.016, { x: 0, y: 0, z: 0 }, state);
    assert.equal(weather.rainMesh.isEnabled(), true, 'rain remains visible even when pollen is skipped');

    meadow.dispose();
    weather.dispose();
  } finally {
    engine.dispose();
  }
});

test('mountThermalSettings renders options, updates guard mode, and cleans up on dispose', () => {
  const created = [];
  const makeEl = tag => {
    const listeners = new Map();
    const el = {
      tagName: tag.toUpperCase(),
      className: '',
      id: '',
      textContent: '',
      value: '',
      children: [],
      append(...nodes) { this.children.push(...nodes); },
      addEventListener(ev, fn) { listeners.set(ev, fn); },
      removeEventListener(ev) { listeners.delete(ev); },
      dispatch(ev) { listeners.get(ev)?.(); },
      remove() { this.removed = true; },
      querySelector() { return null; },
    };
    created.push(el);
    return el;
  };
  const doc = { createElement: makeEl };
  const display = makeEl('div');
  const host = { querySelector: sel => (sel === '.settings-display-options' ? display : null) };
  const guard = createThermalGuard({ touchDevice: true, storage: memoryStorage() });
  const ui = mountThermalSettings({ doc, host, guard });
  assert.ok(ui);
  assert.equal(ui.select.value, 'auto');
  assert.equal(ui.select.children.length, 3);
  ui.select.value = 'cool';
  ui.select.dispatch('change');
  assert.equal(guard.mode, 'cool');
  ui.dispose();
  assert.equal(ui.row.removed, true);
  assert.equal(ui.note.removed, true);
});

test('thermal guard never deadlocks a cool phone at the held rate when adaptiveLevel sits at 4 with light workMs', () => {
  let clock = 0;
  const guard = createThermalGuard({ touchDevice: true, storage: memoryStorage(), now: () => clock });
  const advance = (seconds, opts) => {
    for (let i = 0; i < Math.ceil(seconds / 0.02); i++) {
      clock += 20;
      guard.sample(20, opts);
    }
  };
  // Enter warm stage under moderate load
  advance(12, { active: true, workMs: 11.5, adaptiveLevel: 2 });
  assert.equal(guard.stage, 1);

  // S23 regression: adaptiveLevel reached 4 from shader spikes, but real per-frame work is only 8.3 ms -> must stay at 60 FPS (Stage 1)
  advance(20, { active: true, workMs: 8.3, adaptiveLevel: 4 });
  assert.equal(guard.stage, 1, 'cool 8.3 ms frames must not enter Stage 2 purely from adaptiveLevel 4');
  assert.equal(guard.profile.activeFpsCap, 60);

  // Genuine heavy load (15 ms, Lv 4) still enters Stage 2 while maintaining 60 FPS floor
  advance(14, { active: true, workMs: 15.0, adaptiveLevel: 4 });
  assert.equal(guard.stage, 2);
  assert.equal(guard.profile.activeFpsCap, 60);

  // Once work cools below 9.2 ms, Stage 2 recovers back to 60 FPS Stage 1 even if adaptiveLevel is still 4
  advance(28, { active: true, workMs: 8.4, adaptiveLevel: 4 });
  assert.equal(guard.stage, 1, 'recovers out of Stage 2 when real work cools below 9.2 ms despite adaptiveLevel 4');
  assert.equal(guard.profile.activeFpsCap, 60);
});

test('iPhone GPU-bound slowdown with low CPU workMs enters Stage 1 warm proactively without firing under a 30 Hz display cap', () => {
  let clock = 0;
  const gpuBound = createThermalGuard({ touchDevice: true, storage: memoryStorage(), now: () => clock });
  const advance30 = (guard, seconds, opts) => {
    for (let i = 0; i < Math.ceil(seconds / 0.031); i++) {
      clock += 31;
      guard.sample(31, opts);
    }
  };
  // iPhone village: ~32 fps (31 ms/frame) at adaptiveLevel 4 while CPU workMs is only 6 ms
  advance30(gpuBound, 12, { active: true, workMs: 6.0, adaptiveLevel: 4, displayCapSlots: 1 });
  assert.equal(gpuBound.stage, 1, 'GPU-bound 32 fps at Lv 4 proactively enters Stage 1 warm');
  assert.equal(gpuBound.profile.activeFpsCap, 60, 'warm stage keeps 60 fps cap while trimming DPR & shadow refresh');
  assert.equal(gpuBound.inspect().history.at(-1).reason, 'gpu-bound');

  // CPU-bound S23 slowdown (high workMs 18 ms + slow interval 28 ms at Lv 4) must NOT trigger gpu-bound auto1fill
  const cpuBound = createThermalGuard({ touchDevice: true, storage: memoryStorage(), now: () => clock });
  advance30(cpuBound, 12, { active: true, workMs: 18.0, adaptiveLevel: 4, displayCapSlots: 1 });
  assert.equal(cpuBound.stage, 1);
  assert.notEqual(cpuBound.inspect().history.at(-1).reason, 'gpu-bound', 'CPU-bound S23 must not misclassify as gpu-bound');
  assert.equal(cpuBound.profile, THERMAL_PROFILES.auto1);

  // 30 Hz Low Power Mode display cap (displayCapSlots = 2) stays cool at Stage 0
  const capped = createThermalGuard({ touchDevice: true, storage: memoryStorage(), now: () => clock });
  advance30(capped, 16, { active: true, workMs: 6.0, adaptiveLevel: 4, displayCapSlots: 2 });
  assert.equal(capped.stage, 0, '30 Hz display cap must not falsely enter GPU-bound warm stage');
});

// S23 record 2026-12-24: heavy frames alone do not enter stage 2; a phone that has slowed steps down resolution (125%->100%) while holding the 60 FPS floor, then recovers.
test('heavy frames alone do not hold a phone; a phone that has slowed enters stage 2 while keeping 60 FPS floor and recovers again', () => {
  let pace = 6;
  const guard = createThermalGuard({ touchDevice: true, storage: new Map(), gauge: () => pace }), run = (seconds, workMs, adaptiveLevel = 4) => { for (let t = 0; t < seconds * 1000; t += 20) guard.sample(20, { active: true, workMs, adaptiveLevel }); };
  run(600, 18);
  assert.equal(guard.profile.activeFpsCap, 60, 'ten minutes of 18 ms frames'); assert.equal(guard.stage, 1);
  pace = 9; run(60, 18);
  assert.equal(guard.profile.activeFpsCap, 60, '60 FPS floor kept even when slowed'); assert.equal(guard.stage, 2); run(120, 25);
  assert.equal(guard.stage, 2, 'as long as it is slow');
  pace = 6.4; run(60, 25);
  assert.equal(guard.profile.activeFpsCap, 60, 'no slower than it began, whatever the frames cost at the lower clock');
  assert.equal(guard.stage, 1);
  assert.equal(guard.inspect().history.at(-1).reason, 'not-slowed');
});

// S23 record 2026-12-28: held for the fourth time, the wait had doubled to 320 s; the phone was as quick as at its start long before that.
test('held again and again, a phone that is as quick as at its start is let go without the doubled wait', () => {
  let pace = 6;
  const guard = createThermalGuard({ touchDevice: true, storage: new Map(), gauge: () => pace }), run = (seconds, workMs) => { for (let t = 0; t < seconds * 1000; t += 20) guard.sample(20, { active: true, workMs, adaptiveLevel: 4 }); };
  run(120, 18);
  for (let k = 0; k < 4; k++) { pace = 9; run(80, 18); assert.equal(guard.stage, 2, 'held, time ' + k); pace = 6; run(75, 18); assert.equal(guard.stage, 1, 'let go, time ' + k); }
  // Only a little slower than at the start is not cooled: there the doubled wait stays.
  pace = 9; run(80, 18); assert.equal(guard.stage, 2); pace = 6.6; run(200, 18); assert.equal(guard.stage, 2, 'still held');
});

// The same record: chapter 2 is told for minutes on end, and the guard's clock stood still through every talk.
test('a phone that cools through a long talk is let go in the first seconds of play after it, not before', () => {
  let pace = 6;
  const guard = createThermalGuard({ touchDevice: true, storage: new Map(), gauge: () => pace });
  const run = (seconds, state) => { for (let t = 0; t < seconds * 1000; t += 20) guard.sample(20, { active: true, workMs: 18, adaptiveLevel: 4, ...state }); };
  run(120); pace = 9; run(80); assert.equal(guard.stage, 2, 'held');
  pace = 6; run(200, { active: false, told: true }); assert.equal(guard.stage, 2, 'nothing changes on the picture of a talk');
  run(4); assert.equal(guard.stage, 1, 'let go');
  // Still hot after the talk: held on. And a covered screen (neither played nor told) counts for nothing.
  pace = 9; run(80); assert.equal(guard.stage, 2); run(200, { active: false, told: true }); run(4); assert.equal(guard.stage, 2, 'still slow');
  pace = 6; run(200, { active: false }); run(4); assert.equal(guard.stage, 2, 'behind the loading cover no time is counted');
});

// The author, 2027-01-01: "하한선 아이폰 기준 60으로 거는게 맞을거 같음. 45fps 제한을 없애고..." & "최초 125%~ 줄여서 100% 정도로", zero visual cuts in auto stages.
test('nothing the heat guard does is slower than 60 pictures a second, and auto resolution steps monotonically within 125% -> 100% without visual cuts', () => {
  for (const [name, p] of Object.entries(THERMAL_PROFILES)) {
    for (const key of Object.keys(p).filter(key => /FpsCap$/.test(key))) assert.ok(p[key] === null || p[key] >= 60, name + '.' + key);
    assert.equal(p.idleRest, false, name + '.idleRest must be false (no sub-60 idle rest)');
  }
  const { auto0, auto1, auto2, auto2b, auto2c, auto2d } = THERMAL_PROFILES, steps = [auto0, auto1, auto2, auto2b, auto2c, auto2d];
  assert.deepEqual(steps.map(p => p.renderScaleMul), [1, 0.96, 0.90, 0.86, 0.82, 0.80]);
  for (let i = 1; i < steps.length; i++) {
    assert.ok(steps[i].activeFpsCap <= steps[i - 1].activeFpsCap, `step ${i} gives activeFpsCap back`);
    assert.ok(steps[i].renderScaleMul <= steps[i - 1].renderScaleMul, `step ${i} gives renderScaleMul back`);
  }
  for (const p of steps) {
    assert.equal(p.maxTouchPixelRatio, Infinity);
    assert.equal(p.meadowScale, 1);
    assert.equal(p.detailCullCap, 0);
    assert.equal(p.skipPollen, false);
    assert.equal(p.lean, 0);
  }
});

test('still hot, it goes one step further a minute; cooled, one step back at a time, and it is let go only when the phone is as quick as it was', () => {
  let pace = 6, clock = 0;
  const guard = createThermalGuard({ touchDevice: true, storage: new Map(), gauge: () => pace, now: () => clock }), order = [THERMAL_PROFILES.auto2, THERMAL_PROFILES.auto2b, THERMAL_PROFILES.auto2c, THERMAL_PROFILES.auto2d];
  const run = (seconds, workMs = 18, state) => { for (let t = 0; t < seconds * 1000; t += 20) { clock += 20; guard.sample(20, { active: true, workMs, adaptiveLevel: 4, ...state }); } };
  run(120); assert.equal(guard.profile, THERMAL_PROFILES.auto1); pace = 9;
  const at = []; for (let k = 0, last = guard.profile; k < 300; k++) { run(1); if (guard.profile !== last) { last = guard.profile; at.push([order.indexOf(last), clock]); } }
  assert.deepEqual(at.map(a => a[0]), [0, 1, 2, 3]); for (let k = 1; k < 4; k++) { const seconds = (at[k][1] - at[k - 1][1]) / 1000; assert.ok(seconds >= 60 && seconds <= 63, `step ${k} after ${seconds} s`); }
  run(300); assert.equal(guard.profile, order[3], 'there is no further one'); assert.equal(guard.profile.activeFpsCap, 60);
  // Lighter frames are no proof: the phone itself is as slow as before.
  run(120, 6, { adaptiveLevel: 0 }); assert.equal(guard.profile, order[3], 'held until it has really cooled');
  pace = 6.2; const seen = []; for (let k = 0; k < 40 && guard.stage === 2; k++) { run(5); if (seen.at(-1) !== guard.profile) seen.push(guard.profile); }
  assert.deepEqual(seen.slice(0, 5).map(p => order.indexOf(p)), [3, 2, 1, 0, -1], 'one by one'); assert.equal(guard.stage, 1);
  // From warm to cool too: not while it is slow.
  pace = 8; run(60, 6, { adaptiveLevel: 0 }); assert.equal(guard.stage, 1); pace = 6; run(60, 6, { adaptiveLevel: 0 }); assert.equal(guard.stage, 0);
});

test('a talk, menu, idle and hot phone all keep the 60 FPS floor (no 45 FPS cap)', () => {
  let time = 0; const phone = new RenderActivity(true, () => time), hot = THERMAL_PROFILES.auto2;
  const limit = (state, rest) => phone.limit({ thermalRest: hot.idleRest, activeCap: hot.activeFpsCap, restFps: rest, ...state });
  assert.equal(limit({ busy: true }, hot.idleFpsCap), 60); assert.equal(limit({ overlayOpen: true }, hot.idleFpsCap), 60); assert.equal(phone.limit({ thermalRest: true, overlayOpen: true, activeCap: 60 }), 60, 'default restFps is 60');
  assert.equal(phone.resting({ busy: true, overlayOpen: true }), false); assert.equal(phone.resting({ overlayOpen: true }), true); phone.wake(); assert.equal(phone.resting({}), false); time = 3000; assert.equal(phone.resting({}), true);
  assert.equal(new RenderActivity(false, () => 9e9).resting({}), false, 'a PC never rests');
});
