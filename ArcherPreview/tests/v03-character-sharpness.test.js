import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ArcRotateCamera,
  MeshBuilder,
  NullEngine,
  PBRMaterial,
  RawTexture,
  Scene,
  Texture,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { WebGL2ShaderProcessor } from '@babylonjs/core/Engines/WebGL/webGL2ShaderProcessors.js';
import { applyPlayerDetail, playerDetailBias } from '../src/player-detail.js';
import { applyElenaStyle } from '../src/elena-style.js';
import { applyMourningElenaLook } from '../src/mourning-elena-look.js';
import { caveFogFallback } from '../src/cave-fog-binding.js';
import { attachCharacterOutlines } from '../src/character-outlines.js';
import { exteriorInkPixels } from '../src/character-style.js';
import { CHARACTER_STYLE_DEFAULTS } from '../src/character-style-settings.js';
import { THERMAL_PROFILES } from '../src/v03/thermal-guard.js';
import { CAPE_TUNING } from '../src/v03/cape-spring.js';
import { createHudBlurDiagnostic, HUD_BLUR_KEY } from '../src/v03/hud-blur-diagnostic.js';
import { createRidingControls } from '../src/v03/riding-controls.js';
import { createChainHud } from '../src/v03/chain-hud.js';
import { readFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';

for (const [webgl, ubo] of [[1, false], [2, false], [2, true]]) {
  test(`WebGL ${webgl} / UBO ${ubo}: 0.3 protagonist 0-FBO CAS sharpening compiles cleanly while 0.2 stays untouched`, async () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const camera = new ArcRotateCamera('cam', 1, 1, 17, Vector3.Zero(), scene);
    try {
      if (webgl === 2) {
        engine._webGLVersion = 2;
        engine._getShaderProcessor = () => new WebGL2ShaderProcessor();
        engine.disableUniformBuffers = !ubo;
      }
      engine.getCaps().maxAnisotropy = 8;
      const tex = RawTexture.CreateRGBATexture(new Uint8Array([140, 120, 160, 255]), 1, 1, scene, true);
      tex.getInternalTexture().isReady = true;

      // 0.3 sharpened hero material
      const v03Mesh = MeshBuilder.CreateBox('hero-v03', {}, scene);
      const v03Mat = new PBRMaterial('hero-v03-mat', scene);
      v03Mat.albedoTexture = tex;
      v03Mat.emissiveTexture = tex;
      v03Mesh.material = v03Mat;
      applyPlayerDetail({ meshes: [v03Mesh] }, camera, { v03Sharpen: true });
      await v03Mat.forceCompilationAsync(v03Mesh);

      // 0.2 unchanged hero material
      const v02Mesh = MeshBuilder.CreateBox('hero-v02', {}, scene);
      const v02Mat = new PBRMaterial('hero-v02-mat', scene);
      v02Mat.albedoTexture = tex;
      v02Mat.emissiveTexture = tex;
      v02Mesh.material = v02Mat;
      applyPlayerDetail({ meshes: [v02Mesh] }, camera);
      await v02Mat.forceCompilationAsync(v02Mesh);

      scene.render();
      const v03Code = v03Mesh.subMeshes[0].effect.fragmentSourceCode;
      const v02Code = v02Mesh.subMeshes[0].effect.fragmentSourceCode;

      assert.match(v03Code, /vec3 mfCharacterCas\(sampler2D/, 'CAS helper function definition MUST be injected into fragment shader');
      assert.match(v03Code, /=mfCharacterCas\(/, 'CAS helper call MUST be injected after texture sample');
      if (webgl === 2) assert.equal((v03Code.match(/\btexture2D\s*\(/g) || []).length, 0, 'WebGL2 CAS shader must translate every texture2D call to texture');
      assert.match(v03Code, /vec4 albedoTexture=texture(?:2D)?\(albedoSampler,[^\n]*playerDetailBias\);/);
      assert.match(v03Code, /vec3 emissiveColorTex=texture(?:2D)?\(emissiveSampler,[^\n]*playerDetailBias\)\.rgb;/);
      assert.doesNotMatch(v02Code, /mfCharacterCas/, '0.2 hero shader must not change');
      assert.equal(playerDetailBias(17), -0.45, '0.2 distance bias helper unchanged');
    } finally {
      engine.dispose();
    }
  });
}

test('Mourning Elena & Fallen Saint Elena gain 0-FBO CAS + trilinear/aniso + soft highlight shoulder on 0.3 with 0.2 preserved', async () => {
  const engine = new NullEngine();
  engine._webGLVersion = 2;
  engine._getShaderProcessor = () => new WebGL2ShaderProcessor();
  engine.disableUniformBuffers = true;
  engine.getCaps().maxAnisotropy = 8;
  const scene = new Scene(engine);
  const camera = new ArcRotateCamera('cam', 1, 1, 13, Vector3.Zero(), scene);
  void camera;
  try {
    caveFogFallback(scene).getInternalTexture().isReady = true;
    const tex = RawTexture.CreateRGBATexture(new Uint8Array([240, 232, 236, 255]), 1, 1, scene, true);
    tex.getInternalTexture().isReady = true;

    // 1. Mourning Elena on 0.3
    scene.metadata = { gameplayV03: true };
    const mourningActor = new TransformNode('mourning-actor', scene);
    const mourningMesh = MeshBuilder.CreateBox('Elina_Chimera_Skin', {}, scene);
    mourningMesh.parent = mourningActor;
    const srcMat = new PBRMaterial('mourning-src', scene);
    srcMat.albedoTexture = tex;
    mourningMesh.material = srcMat;
    applyMourningElenaLook({ meshes: [mourningMesh] }, mourningActor, { height: 3.2, scale: 1 });
    assert.equal(tex.anisotropicFilteringLevel, 8, 'Mourning Elena texture enables 8x anisotropic filtering');
    assert.equal(tex.samplingMode, Texture.TRILINEAR_SAMPLINGMODE, 'Mourning Elena texture uses trilinear mip sampling');
    await mourningMesh.material.forceCompilationAsync(mourningMesh);
    assert.equal(mourningMesh.material.isReadyForSubMesh(mourningMesh, mourningMesh.subMeshes[0]), true);
    const mEffect = mourningMesh.subMeshes[0].effect ?? mourningMesh.material.getEffect();
    assert.match(mEffect.fragmentSourceCode, /vec3 paintCas\(sampler2D/);
    assert.match(mEffect.fragmentSourceCode, /=paintCas\(/);
    assert.equal((mEffect.fragmentSourceCode.match(/\btexture2D\s*\(/g) || []).length, 0, 'WebGL2 Mourning Elena CAS shader translates every texture2D call');
    assert.match(mEffect.fragmentSourceCode, /paintCrisp/);
    assert.match(mEffect.fragmentSourceCode, /clamp\(base\*paintExposure/);
    assert.doesNotMatch(mEffect.fragmentSourceCode, /fwidth/);

    // Verify paintCrisp binds 1 on 0.3 and 0 on 0.2
    scene.render();
    const bound = {};
    const origSetFloat = mEffect.setFloat.bind(mEffect);
    mEffect.setFloat = (k, v) => { bound[k] = v; return origSetFloat(k, v); };
    mourningMesh.material.bind(mourningMesh.getWorldMatrix(), mourningMesh, undefined, mourningMesh.subMeshes[0]);
    assert.equal(bound.paintCrisp, 1, '0.3 enables Mourning Elena crisp CAS + highlight shoulder');
    scene.metadata = { gameplayV03: false };
    mourningMesh.material.bind(mourningMesh.getWorldMatrix(), mourningMesh, undefined, mourningMesh.subMeshes[0]);
    assert.equal(bound.paintCrisp, 0, '0.2 keeps Mourning Elena crisp mode off');

    // 2. Fallen Saint Elena (Phase 1) on 0.3
    const saintTex = RawTexture.CreateRGBATexture(new Uint8Array([190, 175, 205, 255]), 1, 1, scene, true);
    saintTex.getInternalTexture().isReady = true;
    const saintMesh = MeshBuilder.CreateBox('saint-body', {}, scene);
    const saintMat = new PBRMaterial('saint-mat', scene);
    saintMat.albedoTexture = saintTex;
    saintMesh.material = saintMat;
    applyElenaStyle({ meshes: [saintMesh] }, { v03Sharpen: true });
    assert.equal(saintTex.anisotropicFilteringLevel, 8);
    assert.equal(saintTex.samplingMode, Texture.TRILINEAR_SAMPLINGMODE);
    await saintMat.forceCompilationAsync(saintMesh);
    assert.equal(saintMat.isReadyForSubMesh(saintMesh, saintMesh.subMeshes[0]), true);
    const saintCode = (saintMesh.subMeshes[0].effect ?? saintMat.getEffect()).fragmentSourceCode;
    assert.match(saintCode, /vec3 mfCharacterCas\(sampler2D/, 'Fallen Saint CAS helper definition MUST be injected');
    assert.match(saintCode, /=mfCharacterCas\(/, 'Fallen Saint CAS helper call MUST be injected');
    assert.equal((saintCode.match(/\btexture2D\s*\(/g) || []).length, 0, 'WebGL2 Fallen Saint Elena CAS shader translates every texture2D call');
  } finally {
    engine.dispose();
  }
});

test('equipped sword & shield outlines match protagonist body outline thickness without altering loot drops or forge bench', () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  try {
    const actor = new TransformNode('warrior', scene);
    const sword = MeshBuilder.CreateBox('Golden_Oathblade', {}, scene);
    const shield = MeshBuilder.CreateBox('Bunnyguard_Shield', {}, scene);
    sword.parent = actor;
    shield.parent = actor;
    const shells = attachCharacterOutlines({ meshes: [sword, shield] }, 'warrior');
    assert.equal(shells.length, 2);

    // At default player style (outlineWidth = 0.15) and mobile DPR scale (0.71) or desktop (1.0):
    // body outline = ~0.04 baked + 0.15 AuthoredCharacterInk = ~0.19 CSS px.
    for (const scale of [1.0, 1 / 1.4, 1 / 1.52]) {
      engine.getHardwareScalingLevel = () => scale;
      for (const shell of shells) {
        const bound = {};
        shell.material.getEffect = () => ({
          isReady: () => true,
          setTexture() {},
          setFloat: (k, v) => { bound[k] = v; },
          setFloat2() {},
          setColor3() {},
        });
        shell.material.onBindObservable.notifyObservers(shell);
        assert.ok(
          Math.abs(bound.outlinePixels - (0.04 + CHARACTER_STYLE_DEFAULTS.player.outlineWidth)) < 1e-6,
          `worn ${shell.parent.name} outline (${bound.outlinePixels}) matches hero body (0.19 px) at scale ${scale}`
        );
      }
    }

    // Ground drop & forge bench keep their distinct visibility outlines even when spreading weapon metadata
    engine.getHardwareScalingLevel = () => 1.0;
    const dropMesh = { metadata: { weaponOutline: true, characterStyleGroup: 'drop' }, getScene: () => scene };
    assert.equal(exteriorInkPixels(dropMesh, 2.2), 2.2, 'ground loot drop outline is never shrunk to hero hairline');
    const forgeMesh = { metadata: { weaponOutline: true, characterStyleGroup: 'player', forgeOutline: true }, getScene: () => scene };
    assert.equal(exteriorInkPixels(forgeMesh, 0.85), 0.85, 'forge anvil preview outline stays crisp at 0.85px');
  } finally {
    engine.dispose();
  }
});

test('mobile thermal guard defends >=1.30 DPR resolution floor across all stages while offsetting with tighter background cull', () => {
  assert.ok(THERMAL_PROFILES.auto0.maxTouchPixelRatio >= 1.50);
  assert.ok(THERMAL_PROFILES.auto1.maxTouchPixelRatio >= 1.40);
  assert.ok(THERMAL_PROFILES.auto2.maxTouchPixelRatio >= 1.30);
  assert.ok(THERMAL_PROFILES.cool.maxTouchPixelRatio >= 1.30);
  assert.ok(THERMAL_PROFILES.auto0.detailCullCap <= 44);
  // 2026-12-30: the unseen first; small things on the ground go only once the phone is hot.
  assert.ok(THERMAL_PROFILES.auto1.detailCullCap <= 44 && THERMAL_PROFILES.auto1.actorShadowRange <= 18);
  assert.ok(THERMAL_PROFILES.auto2.detailCullCap <= 32 && THERMAL_PROFILES.auto2b.detailCullCap <= 24 && THERMAL_PROFILES.auto2.actorShadowRange <= 12);
});

test('approved soft-cloth cape tuning is active in 0.3 cape-spring.js', () => {
  assert.equal(CAPE_TUNING.springTop, 460);
  assert.equal(CAPE_TUNING.springHem, 110);
  assert.equal(CAPE_TUNING.damping, 0.44);
  assert.equal(CAPE_TUNING.air, 4.2);
  assert.equal(CAPE_TUNING.gust, 3.2);
  assert.equal(CAPE_TUNING.leashTop, 0.025);
  assert.equal(CAPE_TUNING.leashStep, 0.042);
  assert.equal(CAPE_TUNING.stretch, 1.03);
});

test('mobile HUD blur is permanently off on touch devices and cooldown/charge rings align to the drawn 9.5% button rim', () => {
  const { document } = parseHTML('<html><body><div id="app"><div class="top-actions"></div><button id="attack-button"></button><button id="guard-button"><span>방패</span></button><button id="dodge-button"></button><div id="frame-diagnostics-options"><label></label></div></div></body></html>');
  const map = new Map([[HUD_BLUR_KEY, '0']]);
  const store = { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)) };
  const blur = createHudBlurDiagnostic({ doc: document, view: { location: { search: '' } }, storage: store, touchDevice: true });
  assert.equal(blur.off, true, 'mobile forces HUD blur off even if storage had 0');
  assert.equal(document.documentElement.dataset.mfHudBlur, 'off');
  assert.deepEqual(blur.metadata(), { hudBlur: 'off' });
  blur.mount({ host: document.getElementById('frame-diagnostics-options'), t: k => k });
  const box = document.getElementById('v03-hud-blur-toggle');
  assert.equal(box.checked, true);
  assert.equal(box.disabled, true, 'mobile blur toggle stays locked off');
  assert.equal(blur.set(false), true, 'set(false) cannot re-enable blur on mobile');

  // Riding charge & Light Chain cooldown expose CSS vars & attributes for touch rim rings
  const root = document.getElementById('app');
  const attack = document.getElementById('attack-button');
  const guard = document.getElementById('guard-button');
  const riding = createRidingControls(root, () => {});
  riding.setCooldown(0.45);
  assert.equal(attack.dataset.v03RideCool, '1');
  assert.equal(attack.querySelector('.v03-ride-cool').style.getPropertyValue('--cool-progress'), '0.45');
  riding.setCooldown(0);
  assert.equal(attack.dataset.v03RideCool, undefined);
  riding.dispose();

  const chain = createChainHud(root);
  chain.update(true, 0.5, 0.016);
  assert.equal(guard.dataset.v03ChainCool, '1');
  assert.equal(guard.style.getPropertyValue('--chain-cool'), '0.5000');
  chain.update(true, 0, 0.016);
  assert.equal(guard.dataset.v03ChainCool, undefined);
  chain.dispose();

  // Verify touch CSS rules permanently disable backdrop-filter and align charging/cooldown rings to inset 9.5%
  const a11yCss = readFileSync(new URL('../src/v03/accessibility.css', import.meta.url), 'utf8');
  const v03Css = readFileSync(new URL('../src/v03/v03.css', import.meta.url), 'utf8');
  const rideCss = readFileSync(new URL('../src/v03/riding-horse.css', import.meta.url), 'utf8');
  assert.match(a11yCss, /#app\[data-hud-input=touch\][^{]*\{[^}]*backdrop-filter:none!important/);
  assert.match(v03Css, /#app\[data-raster-hud\]\[data-hud-input=touch\] #attack-button\.is-charging::after\{[^}]*inset:calc\(9\.5% - 3px\)/);
  assert.match(v03Css, /#app\[data-raster-hud\]\[data-hud-input=touch\] #guard-button\[data-v03-chain-cool\]::after\{[^}]*inset:calc\(9\.5% - 2\.5px\)/);
  assert.match(rideCss, /#app\[data-raster-hud\]\[data-hud-input=touch\] #attack-button > \.v03-ride-cool \{[^}]*inset: calc\(9\.5% - 2\.5px\)/);
});
