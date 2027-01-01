// MoonForest 0.4 — Mobile Thermal Guard & Power Management (모바일 발열 억제 엔진)
// 0.3-only module: zero impact on 0.2 or desktop defaults.
// Combines:
//   1. Minute-0 GPU/CPU efficiency on mobile (1.52 DPR cap in 'auto', talks, told scenes, menus and standing still at 45 FPS,
//      mobile detailCull floor, static-idle shadow throttling)
//   2. Proactive 3-stage thermal step-down (Stage 0 cool -> Stage 1 warm -> Stage 2 hot) watching
//      real frame workMs, AdaptivePerformance level, and PressureObserver cpuPressure, with hysteresis
//   3. One-tap user mode selector in Display Settings:
//      - 'auto' (자동 발열 관리 · 기본 on mobile): 60 FPS cool and warm -> hot 45 FPS, never less
//      - 'cool' (저발열 모드): steady 45 FPS + 1.32 DPR cap + trimmed meadow/shadows for cool marathon play
//      - 'max'  (최대 성능 · 기본 on PC): disables automatic thermal downscaling
//
// The author, 2026-12-30: "뜨거워지면 30프레임으로 낮추지말고 45프레임까지로 해." "메뉴화면도 45프레임 하한 걸어." So 45 is the least anywhere (it was 30, 24 in
// talks); only what does not move at all is not drawn (a dialog over a standing picture, a hidden tab). What
// 30 used to win is won elsewhere, in this order, the unseen first; each step waits until the one before has had its time (HEAT.deeper):
//   warm    1. the lighting's inner pictures (mirror, shafts, blur, contact shade: look/sky-governor.js, `lean` steps of its ladder) one size down
//           2. people's shadows are drawn anew for every second picture, and only within 18 m
//   hot     3. 45 pictures a second; `lean` 8; people's shadows within 12 m; small things on the ground up to 32 m
//   hot b   4. `lean` 12, the end of the ladder; small things up to 24 m; no pollen
//   hot c   5. and only now the picture itself: drawn 6 % smaller each way
//   hot d   6. 10 % smaller, the last
// Until 12-29 the picture was made smaller already when warm, and the S23 was "warm" from its 21st second on (12-28), from the work of loading.
// Steps are taken back one by one, and only when the phone itself is as quick again as it was (`gauge`), not because a frame costs less.
// 2027-01-01 (author: "하한선 아이폰 기준 60으로 거는게 맞을거 같음. 45라고 거니까 자꾸 거기에 맞춰서 농땡이 피움. 45fps 제한을 없애고..."):
//   - 60 FPS is the hard floor across ALL profiles (auto0..auto2d, cool, idle, talks, menus, play, combat, cutscenes). No 45 FPS cap anywhere.
//   - Auto thermal profiles NEVER apply hidden DPR caps (maxTouchPixelRatio: Infinity) and NEVER degrade grass, pollen, shadows, detail culling, or look inner targets.
//   - Initial default render scale is 125%; automatic warm/hot stepping adjusts renderScaleMul smoothly down to 0.80 (= 100% floor of base quality DPR, enforced in main.js) while holding >=60 FPS.
export const THERMAL_MODE_KEY = 'moonforest-v03-thermal-v1';
export const THERMAL_MODES = Object.freeze(['auto', 'cool', 'max']);

export const THERMAL_PROFILES = Object.freeze({
  // Stage 0 (auto cool): full 125% starting resolution, 60 FPS floor (no 45 FPS idle rest), zero visual cuts.
  auto0: Object.freeze({
    stage: 0, label: 'cool', activeFpsCap: 60, idleFpsCap: 60, idleRest: false,
    renderScaleMul: 1.0, maxTouchPixelRatio: Infinity,
    meadowScale: 1.0, detailCullCap: 0, shadowRefresh: null, actorShadowRange: null, skipPollen: false, lean: 0,
  }),
  // Stage 1 (auto warm): gentle 125% -> 120% step (60 FPS floor, zero visual cuts).
  auto1: Object.freeze({
    stage: 1, label: 'warm', activeFpsCap: 60, idleFpsCap: 60, idleRest: false,
    renderScaleMul: 0.96, maxTouchPixelRatio: Infinity,
    meadowScale: 1.0, detailCullCap: 0, shadowRefresh: null, actorShadowRange: null, skipPollen: false, lean: 0,
  }),
  // Stage 1 for a GPU-fill-bound phone (low CPU workMs < 10.5 ms with slow frame intervals): steps 125% -> 112.5% while preserving 60 FPS floor and all scene detail.
  auto1fill: Object.freeze({
    stage: 1, label: 'warm', activeFpsCap: 60, idleFpsCap: 60, idleRest: false,
    renderScaleMul: 0.90, maxTouchPixelRatio: Infinity,
    meadowScale: 1.0, detailCullCap: 0, shadowRefresh: null, actorShadowRange: null, skipPollen: false, lean: 0,
  }),
  // Stage 2 (auto hot): holds 60 FPS floor and gradual 112.5% -> 107.5% -> 102.5% -> 100% floor (never below 100%, zero visual cuts).
  auto2: Object.freeze({
    stage: 2, label: 'hot', activeFpsCap: 60, idleFpsCap: 60, idleRest: false,
    renderScaleMul: 0.90, maxTouchPixelRatio: Infinity,
    meadowScale: 1.0, detailCullCap: 0, shadowRefresh: null, actorShadowRange: null, skipPollen: false, lean: 0,
  }),
  auto2b: Object.freeze({
    stage: 2, label: 'hot', activeFpsCap: 60, idleFpsCap: 60, idleRest: false,
    renderScaleMul: 0.86, maxTouchPixelRatio: Infinity,
    meadowScale: 1.0, detailCullCap: 0, shadowRefresh: null, actorShadowRange: null, skipPollen: false, lean: 0,
  }),
  auto2c: Object.freeze({
    stage: 2, label: 'hot', activeFpsCap: 60, idleFpsCap: 60, idleRest: false,
    renderScaleMul: 0.82, maxTouchPixelRatio: Infinity,
    meadowScale: 1.0, detailCullCap: 0, shadowRefresh: null, actorShadowRange: null, skipPollen: false, lean: 0,
  }),
  auto2d: Object.freeze({
    stage: 2, label: 'hot', activeFpsCap: 60, idleFpsCap: 60, idleRest: false,
    renderScaleMul: 0.80, maxTouchPixelRatio: Infinity,
    meadowScale: 1.0, detailCullCap: 0, shadowRefresh: null, actorShadowRange: null, skipPollen: false, lean: 0,
  }),
  // Explicit low-heat marathon mode (user opt-in only): steady 60 FPS floor + 1.32 DPR cap.
  cool: Object.freeze({
    stage: 2, label: 'cool-lock', activeFpsCap: 60, idleFpsCap: 60, idleRest: false,
    renderScaleMul: 0.88, maxTouchPixelRatio: 1.32,
    meadowScale: 0.85, detailCullCap: 28, shadowRefresh: 2, actorShadowRange: 14, skipPollen: true, lean: 12,
  }),
  // Uncapped max-performance mode (desktop default / user opt-out on mobile).
  max: Object.freeze({
    stage: 0, label: 'max', activeFpsCap: null, idleFpsCap: null, idleRest: false,
    renderScaleMul: 1.0, maxTouchPixelRatio: Infinity,
    meadowScale: 1.0, detailCullCap: 0, shadowRefresh: null, actorShadowRange: null, skipPollen: false, lean: 0,
  }),
});

export function defaultThermalMode(touchDevice = false) {
  return touchDevice ? 'auto' : 'max';
}

export function normalizeThermalMode(value, touchDevice = false) {
  return THERMAL_MODES.includes(value) ? value : defaultThermalMode(touchDevice);
}

export function readThermalMode(storage, touchDevice = false) {
  try {
    return normalizeThermalMode(storage?.getItem?.(THERMAL_MODE_KEY), touchDevice);
  } catch {
    return defaultThermalMode(touchDevice);
  }
}

export function writeThermalMode(storage, mode, touchDevice = false) {
  const clean = normalizeThermalMode(mode, touchDevice);
  try { storage?.setItem?.(THERMAL_MODE_KEY, clean); } catch { /* storage optional */ }
  return clean;
}

const WINDOW_MS = 2000;
const WARM_HOLD_MS = 10000;
const HOT_HOLD_MS = 12000;
const COOLDOWN_MS = 24000;
const MAX_HISTORY = 16;
// Is the phone itself slower than it was? (S23 record 2026-12-24: 9 of 10 minutes held at 30 FPS on the frame's work alone, while a fixed
// sum took as long at the end as at the start. Held at 30, a phone runs at a lower clock and the same frame costs more, so work can neither
// prove heat nor show that it has gone.) `gauge` times that sum (some 5 ms, hence rarely): FIRST readings are the phone as it began; it counts as
// slowed when the middle of the last RECENT is SLOWER times that, as recovered below EASED. Held, it is asked again after PROBE_MS, each time
// it had to be held again after twice as long. But one that is as quick as at its start (WELL) while it is held has cooled: it does not wait
// for the doubled time (S23 record 2026-12-28: the fourth hold ran 15 minutes, the last three of them with the sum back at its first time).
// Still slowed after `deeper` ms of being held: the next of the steps above.
export const HEAT = Object.freeze({ every: 10000, first: 5, recent: 3, slower: 1.35, eased: 1.2, well: 1.05, probe: 40000, probeMost: 320000, deeper: 60000 });
const HOT_STEPS = [THERMAL_PROFILES.auto2, THERMAL_PROFILES.auto2b, THERMAL_PROFILES.auto2c, THERMAL_PROFILES.auto2d];

export function createThermalGuard({
  touchDevice = false,
  storage = null,
  now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
  getCpuPressure = null,
  gauge = null,
  onChange = () => {},
} = {}) {
  let mode = readThermalMode(storage, touchDevice);
  let stage = 0; // 0 = cool, 1 = warm, 2 = hot (used when mode === 'auto')
  let workSum = 0, workCount = 0, intervalCount = 0, windowElapsed = 0;
  let warmMs = 0, hotMs = 0, coolMs = 0;
  let lastAvgWorkMs = 0, lastPressure = null, changes = 0;
  const history = [];
  const began = [], lately = [];
  let sinceGauge = Infinity, heldMs = 0, probeMs = HEAT.probe;
  let depth = 0, sinceStep = 0, filled = false; // how many of the hot steps are taken; warm because of the graphics chip
  const middle = list => [...list].sort((a, b) => a - b)[list.length >> 1];
  // How many times slower than at the start; 0 until that is known.
  const slowness = () => began.length < HEAT.first || lately.length < HEAT.recent ? 0 : middle(lately) / middle(began);
  function read(dtMs) {
    if (!gauge || (sinceGauge += dtMs) < HEAT.every) return;
    sinceGauge = 0;
    const ms = gauge();
    if (!(ms > 0)) return;
    if (began.length < HEAT.first) began.push(ms);
    lately.push(ms);
    if (lately.length > HEAT.recent) lately.shift();
  }
  const listeners = new Set();

  function activeProfile() {
    if (!touchDevice || mode === 'max') return THERMAL_PROFILES.max;
    if (mode === 'cool') return THERMAL_PROFILES.cool;
    return stage >= 2 ? HOT_STEPS[depth] : stage === 1 ? (filled ? THERMAL_PROFILES.auto1fill : THERMAL_PROFILES.auto1) : THERMAL_PROFILES.auto0;
  }

  function emit(reason) {
    const profile = activeProfile();
    for (const fn of listeners) { try { fn(profile, mode, reason); } catch { /* isolate */ } }
    onChange(profile, mode, reason);
  }

  function resetWindow() {
    workSum = 0; workCount = 0; intervalCount = 0; windowElapsed = 0;
  }

  function setStage(next, reason, avgWorkMs) {
    if (next === stage) return false;
    const from = stage;
    stage = next;
    filled = reason === 'gpu-bound';depth = 0;sinceStep = 0;
    warmMs = 0; hotMs = 0; coolMs = 0;
    changes++;
    history.push({ atMs: Math.round(now()), from, to: next, reason, avgWorkMs: Math.round(avgWorkMs * 10) / 10 });
    if (history.length > MAX_HISTORY) history.shift();
    emit(reason);
    return true;
  }

  // One step further, or one back, within the hot stage.
  function setDepth(next, reason, avgWorkMs) {
    history.push({ atMs: Math.round(now()), from: 2, to: 2, depth: next, reason, avgWorkMs: Math.round(avgWorkMs * 10) / 10 });
    if (history.length > MAX_HISTORY) history.shift();
    depth = next; sinceStep = 0; changes++;
    emit(reason);
    return activeProfile();
  }

  function setMode(next) {
    const clean = writeThermalMode(storage, next, touchDevice);
    if (clean === mode) return activeProfile();
    mode = clean;
    if (mode !== 'auto') { stage = 0; depth = 0; filled = false; warmMs = 0; hotMs = 0; coolMs = 0; resetWindow(); }
    changes++;
    emit('mode-change');
    return activeProfile();
  }

  // Feed per-frame timing & hardware hints. Zero allocations on hot path; evaluates every 2s window.
  function sample(intervalMs, { active = true, workMs = null, adaptiveLevel = 0, cpuPressure = null, domainActive = false, displayCapSlots = 1, told = false } = {}) {
    if (!touchDevice || mode !== 'auto') return null;
    // A talk or a told scene says nothing of the game's own work, but the phone cools through it all the same: the time held goes on and the
    // sum is read. Let go only in play, by the next window. (S23 record 2026-12-28: chapter 2 is told for minutes on end, and there the clock
    // of the hold stood still: 15 minutes at 30 and 24 FPS, the last ones on a phone as quick as at its start.)
    if (told && stage === 2 && intervalMs > 0 && intervalMs <= 250) { heldMs += intervalMs; sinceStep += intervalMs; read(intervalMs); }
    if (!active || !(intervalMs > 0) || intervalMs > 250 || domainActive) {
      resetWindow();
      return null;
    }
    windowElapsed += intervalMs;
    intervalCount++;
    if (Number.isFinite(workMs) && workMs >= 0) {
      workSum += workMs;
      workCount++;
    }
    if (cpuPressure) lastPressure = cpuPressure;
    if (windowElapsed < WINDOW_MS) return null;
    if (!cpuPressure && typeof getCpuPressure === 'function') {
      const p = getCpuPressure();
      if (p) lastPressure = p;
    }

    const avgWork = workCount > 0 ? workSum / workCount : 0;
    const avgInterval = intervalCount > 0 ? windowElapsed / intervalCount : 0;
    const dtMs = windowElapsed;
    lastAvgWorkMs = avgWork;
    read(dtMs);
    resetWindow();

    const pressureHot = lastPressure === 'serious' || lastPressure === 'critical';
    const pressureWarm = lastPressure === 'fair';

    if (stage === 0) {
      // GPU-fill bound detection requires genuinely low CPU workMs (< 10.5 ms) so a CPU-bound phone
      // (like S23 at 18 ms CPU work) is never misclassified as GPU-fill-bound.
      const gpuBound = displayCapSlots === 1 && adaptiveLevel >= 3 && avgInterval >= 24.5 && avgWork > 0 && avgWork < 10.5;
      const isWarm = avgWork >= 10.5 || (adaptiveLevel >= 2 && avgWork >= 8.5) || gpuBound || pressureWarm || pressureHot;
      if (isWarm) {
        warmMs += pressureHot ? dtMs * 2 : dtMs;
        if (warmMs >= WARM_HOLD_MS) {
          setStage(1, pressureHot ? 'cpu-pressure' : gpuBound ? 'gpu-bound' : adaptiveLevel >= 2 ? 'adaptive-level' : 'sustained-work', avgWork);
          return activeProfile();
        }
      } else {
        warmMs = Math.max(0, warmMs - dtMs * 0.5);
      }
      return null;
    }

    if (stage === 1) {
      // Never lock a cool phone into 30 FPS purely because adaptiveLevel reached 4 during
      // transient shader compiles while real per-frame work stays comfortably below 10.5 ms.
      const isHot = pressureHot || (avgWork >= 14.5 || (adaptiveLevel >= 4 && avgWork >= 10.5)) && (!gauge || slowness() >= HEAT.slower);
      const isCool = avgWork > 0 && avgWork < 8.8 && adaptiveLevel <= 1 && !pressureWarm && !pressureHot && slowness() < HEAT.eased;
      if (isHot) {
        coolMs = 0;
        hotMs += pressureHot ? dtMs * 2 : dtMs;
        if (hotMs >= HOT_HOLD_MS) {
          heldMs = 0;
          setStage(2, pressureHot ? 'cpu-pressure-hot' : adaptiveLevel >= 4 ? 'adaptive-hot' : 'sustained-hot', avgWork);
          return activeProfile();
        }
      } else if (isCool) {
        hotMs = 0;
        coolMs += dtMs;
        if (coolMs >= COOLDOWN_MS) {
          setStage(0, 'cooled', avgWork);
          return activeProfile();
        }
      } else {
        hotMs = Math.max(0, hotMs - dtMs * 0.5);
        coolMs = Math.max(0, coolMs - dtMs * 0.5);
      }
      return null;
    }

    heldMs += dtMs; sinceStep += dtMs;
    const slow = gauge ? slowness() : 0;
    // Held and no slower than it was: one step back, from the last to the first, then it runs again.
    if (slow > 0 && !pressureHot && (heldMs >= probeMs && slow < HEAT.eased || heldMs >= HEAT.probe && slow < HEAT.well)) {
      if (sinceStep < HEAT.every) return null; // each step back is answered by a new reading
      if (depth > 0) return setDepth(depth - 1, 'eased', avgWork);
      probeMs = Math.min(HEAT.probeMost, probeMs * 2);
      setStage(1, 'not-slowed', avgWork);
      return activeProfile();
    }
    // Still hot after its time: the next step. A phone that cannot be asked (no gauge) is judged by its work, as before.
    const hotter = pressureHot || (slow > 0 ? slow >= HEAT.eased : avgWork >= 14.5);
    if (hotter && depth < HOT_STEPS.length - 1 && sinceStep >= HEAT.deeper) return setDepth(depth + 1, 'still-hot', avgWork);
    // Without a word from the phone itself: let go once the work has dropped comfortably below the threshold, including breaking the
    // adaptiveLevel 4 <-> Stage 2 deadlock when real frame work is < 9.2 ms. A phone that says it is still slow stays held, whatever a frame costs.
    const canRecover = !(slow >= HEAT.eased) && avgWork > 0 && ((avgWork < 10.5 && adaptiveLevel <= 2) || (avgWork < 9.2 && adaptiveLevel <= 4)) && !pressureHot;
    if (canRecover) {
      coolMs += dtMs;
      if (coolMs >= COOLDOWN_MS) {
        setStage(1, 'cooled-from-hot', avgWork);
        return activeProfile();
      }
    } else {
      coolMs = Math.max(0, coolMs - dtMs * 0.5);
    }
    return null;
  }

  return {
    get mode() { return mode; },
    get stage() { return stage; },
    get depth() { return stage >= 2 ? depth : 0; },
    get profile() { return activeProfile(); },
    setMode,
    sample,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    inspect() {
      const p = activeProfile();
      return {
        touchDevice,
        mode,
        stage: p.stage,
        label: p.label,
        slowness: Math.round(slowness() * 100) / 100,
        activeFpsCap: p.activeFpsCap,
        idleFpsCap: p.idleFpsCap,
        depth: stage >= 2 ? depth : 0,
        lean: p.lean,
        renderScaleMul: p.renderScaleMul,
        maxTouchPixelRatio: Number.isFinite(p.maxTouchPixelRatio) ? p.maxTouchPixelRatio : null,
        meadowScale: p.meadowScale,
        detailCullCap: p.detailCullCap,
        shadowRefresh: p.shadowRefresh,
        lastAvgWorkMs: Math.round(lastAvgWorkMs * 10) / 10,
        lastPressure,
        changes,
        history: history.map(e => ({ ...e })),
      };
    },
  };
}

export function mountThermalSettings({ doc, host, guard, t = key => key }) {
  if (!doc || !host || !guard || host.querySelector('.v03-thermal-row')) return null;
  const display = host.querySelector('.settings-display-options') ?? host;
  const row = doc.createElement('label');
  row.className = 'v03-thermal-row mf-a11y-row';
  const label = doc.createElement('span');
  label.textContent = t('settings.thermal');
  const select = doc.createElement('select');
  select.id = 'v03-thermal-select';
  select.className = 'quality-select';
  const opts = [
    ['auto', 'settings.thermalAuto'],
    ['cool', 'settings.thermalCool'],
    ['max', 'settings.thermalMax'],
  ];
  for (const [val, key] of opts) {
    const o = doc.createElement('option');
    o.value = val;
    o.textContent = t(key);
    select.append(o);
  }
  const note = doc.createElement('small');
  note.className = 'mf-a11y-note';
  note.textContent = t('settings.thermalNote');
  row.append(label, select);

  const sync = () => { select.value = guard.mode; };
  const onSelect = () => { guard.setMode(select.value); };
  select.addEventListener('change', onSelect);
  const unsub = guard.subscribe(sync);
  display.append(row, note);
  sync();
  return {
    row, note, select, sync,
    dispose() {
      unsub();
      select.removeEventListener('change', onSelect);
      row.remove();
      note.remove();
    },
  };
}
