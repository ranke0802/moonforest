// MoonForest 0.4 — Mobile Thermal Guard & Power Management (모바일 발열 억제 엔진)
// 0.3-only module: zero impact on 0.2 or desktop defaults.
// Combines:
//   1. Minute-0 GPU/CPU efficiency on mobile (1.65 DPR cap in 'auto', idle/dialogue/menu 30 FPS rest,
//      mobile detailCull floor, static-idle shadow throttling)
//   2. Proactive 3-stage thermal step-down (Stage 0 cool -> Stage 1 warm -> Stage 2 hot) watching
//      real frame workMs, AdaptivePerformance level, and PressureObserver cpuPressure, with hysteresis
//      cool-down recovery so phones never lock into a 35 FPS thermal death spiral
//   3. One-tap user mode selector in Display Settings:
//      - 'auto' (자동 발열 관리 · 기본 on mobile): 60 FPS cool -> warm GPU trim -> hot 30 FPS cool-down
//      - 'cool' (저발열 모드): steady 30 FPS VSync lock + 1.35 DPR cap + trimmed meadow/shadows for cool marathon play
//      - 'max'  (최대 성능 · 기본 on PC): disables automatic thermal downscaling
export const THERMAL_MODE_KEY = 'moonforest-v03-thermal-v1';
export const THERMAL_MODES = Object.freeze(['auto', 'cool', 'max']);

export const THERMAL_PROFILES = Object.freeze({
  // Stage 0 (auto cool): crisp 60 FPS active play, 30 FPS rest during dialogue/menus/idle,
  // 1.52 DPR cap keeps hero & boss edges crisp (~46% fewer pixels than 2.0 DPR on S23) while
  // tightening distant small-prop culling (44m) to stay cool with 100% lush meadow grass.
  auto0: Object.freeze({
    stage: 0, label: 'cool', activeFpsCap: 60, idleFpsCap: 30, idleRest: true,
    renderScaleMul: 1.0, maxTouchPixelRatio: 1.52,
    meadowScale: 1.0, detailCullCap: 44, shadowRefresh: null, actorShadowRange: null, skipPollen: false,
  }),
  // Stage 1 (auto warm): proactive GPU wattage trim BEFORE chassis heats up; keeps full 60 FPS,
  // protects character sharpness (1.40 DPR floor) by offsetting with tighter background prop & shadow range.
  auto1: Object.freeze({
    stage: 1, label: 'warm', activeFpsCap: 60, idleFpsCap: 30, idleRest: true,
    renderScaleMul: 0.94, maxTouchPixelRatio: 1.40,
    meadowScale: 0.90, detailCullCap: 32, shadowRefresh: 2, actorShadowRange: 18, skipPollen: true,
  }),
  // Stage 2 (auto hot): breaks sustained thermal throttling with clean 2:1 VSync 30 FPS while
  // defending a 1.30 DPR floor (preventing sub-450p blurry character soup) via tighter 24m prop / 12m shadow trim.
  auto2: Object.freeze({
    stage: 2, label: 'hot', activeFpsCap: 30, idleFpsCap: 24, idleRest: true,
    renderScaleMul: 0.90, maxTouchPixelRatio: 1.30,
    meadowScale: 0.82, detailCullCap: 24, shadowRefresh: 2, actorShadowRange: 12, skipPollen: true,
  }),
  // Explicit low-heat marathon mode: cuts SoC wattage via locked 30 FPS while keeping crisp character readability.
  cool: Object.freeze({
    stage: 2, label: 'cool-lock', activeFpsCap: 30, idleFpsCap: 24, idleRest: true,
    renderScaleMul: 0.88, maxTouchPixelRatio: 1.32,
    meadowScale: 0.85, detailCullCap: 28, shadowRefresh: 2, actorShadowRange: 14, skipPollen: true,
  }),
  // Uncapped max-performance mode (desktop default / user opt-out on mobile).
  max: Object.freeze({
    stage: 0, label: 'max', activeFpsCap: null, idleFpsCap: null, idleRest: false,
    renderScaleMul: 1.0, maxTouchPixelRatio: Infinity,
    meadowScale: 1.0, detailCullCap: 0, shadowRefresh: null, actorShadowRange: null, skipPollen: false,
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
export const HEAT = Object.freeze({ every: 10000, first: 5, recent: 3, slower: 1.35, eased: 1.2, well: 1.05, probe: 40000, probeMost: 320000 });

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
    return stage >= 2 ? THERMAL_PROFILES.auto2 : stage === 1 ? THERMAL_PROFILES.auto1 : THERMAL_PROFILES.auto0;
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
    warmMs = 0; hotMs = 0; coolMs = 0;
    changes++;
    history.push({ atMs: Math.round(now()), from, to: next, reason, avgWorkMs: Math.round(avgWorkMs * 10) / 10 });
    if (history.length > MAX_HISTORY) history.shift();
    emit(reason);
    return true;
  }

  function setMode(next) {
    const clean = writeThermalMode(storage, next, touchDevice);
    if (clean === mode) return activeProfile();
    mode = clean;
    if (mode !== 'auto') { stage = 0; warmMs = 0; hotMs = 0; coolMs = 0; resetWindow(); }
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
    if (told && stage === 2 && intervalMs > 0 && intervalMs <= 250) { heldMs += intervalMs; read(intervalMs); }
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
      // Apple Silicon iPhone can be GPU-fill bound (~32 fps, interval >= 24.5 ms) at adaptive Lv 3+
      // while CPU workMs stays ~6 ms: step proactively to Stage 1 warm (1.32 DPR, shadowRefresh 2,
      // keeping 60 fps cap & 90% grass) before chassis heat builds up. Never fires under 30 Hz display cap.
      const gpuBound = displayCapSlots === 1 && adaptiveLevel >= 3 && avgInterval >= 24.5;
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
      const isCool = avgWork > 0 && avgWork < 8.8 && adaptiveLevel <= 1 && !pressureWarm && !pressureHot;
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

    // Held at 30 and no slower than it was: let it run again.
    heldMs += dtMs;
    if (gauge && !pressureHot && slowness() > 0 && (heldMs >= probeMs && slowness() < HEAT.eased || heldMs >= HEAT.probe && slowness() < HEAT.well)) {
      probeMs = Math.min(HEAT.probeMost, probeMs * 2);
      setStage(1, 'not-slowed', avgWork);
      return activeProfile();
    }
    // stage === 2 (hot 30 FPS cool-down): recover cleanly once work drops comfortably below threshold,
    // including breaking the adaptiveLevel 4 <-> Stage 2 deadlock when real frame work is < 9.2 ms.
    const canRecover = avgWork > 0 && ((avgWork < 10.5 && adaptiveLevel <= 2) || (avgWork < 9.2 && adaptiveLevel <= 4)) && !pressureHot;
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
