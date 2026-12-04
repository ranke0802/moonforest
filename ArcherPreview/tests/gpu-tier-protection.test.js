import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readRendererInfo,classifyGpuTier,isConstrainedDesktopGpu,isIntegratedDesktopGpu} from '../src/renderer-diagnostics.js';
import {renderPixelRatio,RenderActivity} from '../src/render-policy.js';

const tierFor = (renderer, caps = null) =>
  classifyGpuTier(readRendererInfo({webGLVersion: 2, getGlInfo: () => ({renderer})}), caps);

test('classifyGpuTier separates software, integrated-low, integrated-mid, discrete and unknown GPUs', () => {
  assert.equal(tierFor('ANGLE (Google, Vulkan SwiftShader Device (LLVM))'), 'software');
  assert.equal(tierFor('Microsoft Basic Render Driver'), 'software');

  for (const low of [
    'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0)',
    'ANGLE (Intel, Intel(R) HD Graphics 520 Direct3D11)',
    'ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0)',
    'ANGLE (AMD, AMD Radeon(TM) Vega 8 Graphics)',
  ]) {
    assert.equal(tierFor(low), 'integrated-low', low);
    assert.equal(isConstrainedDesktopGpu(tierFor(low), false), true, low);
    assert.equal(isConstrainedDesktopGpu(tierFor(low), true), false, 'touch uses mobile path');
  }

  for (const mid of [
    'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0)',
    'ANGLE (AMD, AMD Radeon(TM) 780M Graphics Direct3D11)',
    'Apple M2',
  ]) {
    assert.equal(tierFor(mid), 'integrated-mid', mid);
    assert.equal(isIntegratedDesktopGpu(tierFor(mid), false), true, mid);
    assert.equal(isConstrainedDesktopGpu(tierFor(mid), false), false, mid);
  }

  for (const high of [
    'ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 D3D11)',
    'ANGLE (AMD, AMD Radeon RX 7800 XT Direct3D11)',
    'Apple M3 Pro',
    'Adreno (TM) 740',
  ]) {
    assert.equal(tierFor(high), 'discrete', high);
    assert.equal(isIntegratedDesktopGpu(tierFor(high), false), false, high);
  }

  assert.equal(tierFor('ANGLE'), 'unknown');
  assert.equal(tierFor('ANGLE', {maxTextureSize: 2048}), 'integrated-low');
});

test('renderPixelRatio caps HiDPI resolution on integrated/software desktop GPUs without changing touch or discrete PC', () => {
  // Existing 4-argument behavior stays identical
  assert.equal(renderPixelRatio(2, 'high', false, 85), 1.7);
  assert.equal(renderPixelRatio(2, 'high', true, 85), 1.7);

  // Constrained desktop GPU caps DPR at 1.0 even on 2x HiDPI notebook
  assert.equal(renderPixelRatio(2, 'high', false, 85, {gpuTier: 'integrated-low'}), 0.85);
  assert.equal(renderPixelRatio(2, 'high', false, 85, {gpuTier: 'software'}), 0.85);

  // Mid integrated GPU caps DPR at 1.5
  assert.equal(renderPixelRatio(2, 'high', false, 100, {gpuTier: 'integrated-mid'}), 1.5);

  // Discrete GPU keeps full desktop DPR
  assert.equal(renderPixelRatio(2, 'high', false, 100, {gpuTier: 'discrete'}), 2);

  // Touch device ignores desktop gpuTier override
  assert.equal(renderPixelRatio(2, 'high', true, 100, {gpuTier: 'integrated-low'}), 2);
});

test('RenderActivity lowers default desktop FPS to 60 on integrated GPUs unless user chose explicitly', () => {
  const desktop = new RenderActivity(false);
  assert.equal(desktop.limit(), 120);
  desktop.applyDefaultTargetForGpu('integrated-low');
  assert.equal(desktop.limit(), 60);

  const chosen = new RenderActivity(false);
  chosen.setTargetFps(120);
  chosen.applyDefaultTargetForGpu('integrated-low');
  assert.equal(chosen.limit(), 120);
});

test('main.js enables AdaptivePerformance for 0.3 desktops as well as touch devices', () => {
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(src, /new AdaptivePerformance\(\{enabled:!!versionRoute\.edition,/);
  assert.match(src, /lowShadow:!!versionRoute\.edition&&isConstrainedDesktopGpu\(gpuTier,touchDevice\)/);
});
