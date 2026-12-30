// 100 by default since 2026-12-29 (user: "캐릭터와 점점 멀어질 수록 해상도 흐려지고"): at 85 a full HD monitor was drawn at 1632x918 and stretched, and a phone at 1.27 of its CSS pixels.
// Over 100: more than the quality level gives, for whoever wants the figures far off as clear as the near ones and has the machine for it.
export const RENDER_SCALE_PERCENTAGES=Object.freeze([75,85,100,125,150]);
export const defaultRenderScale=()=>100;
// What a phone may draw at most (thermal-guard.js) goes up with a choice over 100; one whose picture had to be made smaller for heat keeps its limit.
export const touchRatioLimit=(thermal,percent=100)=>thermal.maxTouchPixelRatio*((thermal.stage<2||thermal.renderScaleMul>=1)&&percent>100?percent/100:1);
export function normalizeRenderScale(value,touchDevice=false){
  const percent=Number(value);
  return RENDER_SCALE_PERCENTAGES.includes(percent)?percent:defaultRenderScale(touchDevice);
}

// Apply the explicit 3D scale after the existing quality/DPR cap. Do not clamp
// again: battery mode at 75% intentionally renders below one CSS pixel per pixel.
export function renderPixelRatio(deviceRatio, quality, touchDevice, renderPercent=100, options=null) {
  const tier = !touchDevice ? options?.gpuTier : null;
  const caps = touchDevice
    ? { high: 2, balanced: 1.5, battery: 1 }
    : tier === 'software' || tier === 'integrated-low'
      ? { high: 1, balanced: 1, battery: 1 }
      : tier === 'integrated-mid'
        ? { high: 1.5, balanced: 1.25, battery: 1 }
        : { high: 3, balanced: 2, battery: 1 };
  let cap = caps[quality] ?? caps.high;
  // Runtime low-FPS PC guard: even when WebGL masks the GPU string as 'unknown',
  // cap HiDPI desktop DPR (1.25 at Lv 2-3, 1.0 at Lv 4+) so unaccelerated or weak
  // PCs stop burning 2.25x-4x fill rate while keeping crisp 1:1 CSS pixels.
  if (!touchDevice && Number.isInteger(options?.adaptiveLevel) && options.adaptiveLevel >= 2) {
    cap = Math.min(cap, options.adaptiveLevel >= 4 ? 1 : 1.25);
  }
  const base=Math.max(1, Math.min(Number(deviceRatio) || 1, cap));
  return base*normalizeRenderScale(renderPercent)/100;
}

export class RenderActivity {
  constructor(touchDevice, now = () => performance.now()) {
    this.touchDevice = touchDevice;
    this.now = now;
    this.lastActive = now();
    this.targetFps = touchDevice ? 60 : 120;
    this.userSelectedFps = false;
  }
  wake() { this.lastActive = this.now(); }
  setTargetFps(value) { const fps=Number(value);this.userSelectedFps=true;this.targetFps=fps===120?120:fps===30?30:60;return this.targetFps; }
  applyDefaultTargetForGpu(tier) {
    if (this.touchDevice || this.userSelectedFps) return this.targetFps;
    if (tier === 'software' || tier === 'integrated-low' || tier === 'integrated-mid') this.targetFps = 60;
    return this.targetFps;
  }
  // Nobody moves anything: a talk or a menu is open, or nothing has been touched for a while. (Not read off the rate: a hot phone runs at the resting
  // rate all the time.)
  resting({ busy = false, overlayOpen = false, idleMs = 3000 } = {}) {
    return this.touchDevice && !busy && (overlayOpen || this.now() - this.lastActive >= idleMs);
  }
  limit({ busy = false, thermalRest = false, overlayOpen = false, restFps = 45, activeCap = null, idleMs = 3000 } = {}) {
    if (busy) this.wake();
    // Explicit user choice is independent of device and resolution quality.
    // Real frame time still drives simulation; this is a cap, not a time scale.
    const base = activeCap > 0 ? Math.min(this.targetFps, activeCap) : this.targetFps;
    if (!this.touchDevice || !thermalRest || !(restFps > 0) || base <= restFps) return base;
    if (overlayOpen && !busy) return Math.min(base, restFps);
    if (!busy && this.now() - this.lastActive >= idleMs) return Math.min(base, restFps);
    return base;
  }
}
