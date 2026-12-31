import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MeshBuilder, NullEngine, PBRMaterial, TransformNode, Vector3 } from '@babylonjs/core';
import { WebGL2ShaderProcessor } from '@babylonjs/core/Engines/WebGL/webGL2ShaderProcessors.js';
import { createWorld, replaceWorldMap } from '../src/world.js';
import { prepareMapMaterials } from '../src/map-shader-cache.js';
import { cameraRenderPass } from '../src/render-variant-state.js';
import { applyVillageToon } from '../src/village-toon.js';
import { prepareTreeOcclusion } from '../src/tree-occlusion.js';
import { prepareVillageInstancing } from '../src/village-instancing.js';
import { createV03CaveSanctuary, landmarkSight, segmentHitsAabb, stoneOnLine } from '../src/v03/cave-sanctuary.js';
import { createElenaDomain, domainTodForHpRatio } from '../src/v03/elena-domain.js';
import { parseCavePreview, createCavePreviewController } from '../src/v03/cave-preview.js';
import { CAVE_BOSS } from '../src/cave-layout.js';
import { CAVE_NEW } from '../src/v03/cave-new/switch.js';
import { CaveCameraGuard } from '../src/witch-cave-camera.js';
import { VillageVisibility } from '../src/village-visibility.js';

test('0.3 witch-cave enables open-vista moonlit sanctuary without breaking 0.2 defaults', () => {
  // (0.2 has November's cave and no other: with the new one on the page there is nothing to keep.)
  if (!CAVE_NEW) {
    const engine02 = new NullEngine();
    const world02 = createWorld(engine02, { cave: true, gameplayV03: false, touchDevice: false });
    try {
      assert.equal(world02.caveFog.openVista, false, '0.2 keeps classic cave fog-of-war');
      assert.equal(world02.caveAtmosphere.inspect().v03Sanctuary, false);
      assert.ok(world02.scene.clearColor.b < 0.05, '0.2 keeps classic dark clearColor');
    } finally {
      engine02.dispose();
    }
  }

  const engine03 = new NullEngine();
  const world03 = createWorld(engine03, { cave: true, gameplayV03: true, touchDevice: false });
  try {
    assert.equal(world03.caveFog.openVista, true, '0.3 lifts 2D black fog-of-war walls');
    assert.equal(world03.caveFog.allowsPoint({ x: 29, z: -30 }), true, 'distant boss sanctuary visible on entry');
    world03.caveFog.update({ position: new Vector3(-42, 0, 43), rotation: { y: 0 } }, 0);
    assert.equal(world03.caveFog.playerView.w, 1, 'playerView still tracked for foreground cutaway & camera guard');
    // November's roof is a sheet of its own with a hole for the sky; the new cave's roof is the rock itself (tests/v04-cave-new.test.js).
    if (!CAVE_NEW) {
      assert.equal(world03.caveAtmosphere.inspect().v03Sanctuary, true);
      assert.ok(world03.scene.clearColor.b > 0.14, '0.3 uses luminous moonlit indigo clearColor');

      const roof = world03.scene.getMeshByName('cave-distant-ceiling');
      assert.ok(roof?.material?.shaderPath?.fragmentSource?.includes('dMain<1.0'), '0.3 carves open skylight Oculus');
    }
    const water = world03.scene.getMeshByName('cave-still-water');
    assert.ok(water?.material?.shaderPath?.fragmentSource?.includes('moonSpec'), '0.3 uses emerald mirror water shader');

    const sanctuary = createV03CaveSanctuary(world03, { assetsBaseUrl: null });
    world03.caveSanctuary = sanctuary;
    assert.equal(sanctuary.active, true);
    assert.equal(sanctuary.inspect().meshes, CAVE_NEW ? 7 : 6, 'restrained moonlit cavern creates sky dome, 3 god rays (4 in the new cave), lantern flames & lake mist');
    assert.equal(world03.scene.getMeshByName('v03-cave-boss-pillar'), null, 'boss violet cylinder pillar removed');
    assert.equal(world03.scene.getMeshByName('v03-cave-altar-seal'), null, 'boss 15.6m purple floor magic seal removed');
    assert.equal(world03.scene.getMeshByName('v03-cave-wisps'), null, 'excessive floating neon spores removed');
    assert.equal(world03.scene.getMeshByName('v03-cave-tether-0'), null, 'violet soul tether tubes removed');
    for (const matName of ['v03-cave-godray-mat', 'v03-cave-flame-mat', 'v03-cave-lake-mist-mat']) {
      const m = world03.scene.getMaterialByName(matName);
      assert.ok(m, `expected restrained sanctuary material ${matName}`);
      assert.doesNotMatch(m.shaderPath.fragmentSource, /\bdiscard\s*;/, `${matName} must stay discard-free for mobile Early-Z`);
    }
    const lakeMist = world03.scene.getMeshByName('v03-cave-lake-mist');
    const seeds = lakeMist?._userThinInstanceBuffersStorage?.data?.mistSeed;
    const mist = CAVE_NEW ? { sheets: 7, rings: 6 } : { sheets: 10, rings: 9 }; // (its lake is smaller and has three rocks to step on instead of seven)
    assert.ok(seeds && seeds.length >= 4 * (mist.sheets + mist.rings), 'lake mist batch merges drifting sheets + island shoreline ripples into 1 draw');
    let positiveSeeds = 0, negativeSeeds = 0;
    for (let i = 3; i < seeds.length; i += 4) {
      if (seeds[i] > 0) positiveSeeds++;
      else if (seeds[i] < 0) negativeSeeds++;
    }
    assert.ok(positiveSeeds >= mist.sheets && negativeSeeds >= mist.rings, `expected mist sheets (${positiveSeeds}) and island/spire waterline ripples (${negativeSeeds})`);
    sanctuary.update(1.5);

    // Leaving cave cleanly releases sanctuary meshes
    replaceWorldMap(world03, 'warrior-v4');
    sanctuary.onMapChanged();
    assert.equal(sanctuary.active, false);
    assert.equal(sanctuary.inspect().meshes, 0);
    sanctuary.dispose();
  } finally {
    engine03.dispose();
  }
});

test('Mourning Elena 2P Domain Expansion (Mirror of Sorrow) expands, hides cave, shifts HP sky continuously, cracks for 1.4s, and shatters cleanly', () => {
  assert.equal(domainTodForHpRatio(1.0), 0.725, 'HP 100% starts at crimson sunset 17.4h');
  const midTod = domainTodForHpRatio(0.55);
  assert.ok(midTod > 0.75 && midTod < 0.80, `HP 55% smoothly deepens into amethyst twilight (got ${midTod})`);
  const lowTod = domainTodForHpRatio(0.15);
  assert.ok(lowTod < 0.08, `HP <=20% shifts to starry Milky Way night (got ${lowTod})`);

  const engine = new NullEngine();
  const world = createWorld(engine, { cave: true, gameplayV03: true, touchDevice: false });
  const sanctuary = createV03CaveSanctuary(world, { assetsBaseUrl: null });
  world.caveSanctuary = sanctuary;
  const guard = new CaveCameraGuard(world);
  const domainEvents = [];
  const domain = createElenaDomain(world, { ios: false, touch: false, doc: null, onEvent: kind => domainEvents.push(kind) });
  try {
    assert.equal(domain.mode, 'idle');
    assert.equal(world.ground.isEnabled(), true);

    assert.equal(domain.expand({ x: CAVE_BOSS.x, y: CAVE_BOSS.height, z: CAVE_BOSS.z }), true);
    assert.equal(domain.mode, 'expanding');

    const saltGround = world.scene.getMeshByName('v03-domain-salt-ground');
    assert.ok(saltGround, 'domain mirror ground exists');
    assert.ok(saltGround.position.y > CAVE_BOSS.height && saltGround.position.y < CAVE_BOSS.height + 0.02, 'mirror floor sits strictly below +0.045 telegraphs');
    assert.ok(saltGround.position.y > CAVE_BOSS.height + 0.0185, 'and over the stones of the cave floor while they are still there');

    const mockPlayer = { position: new Vector3(CAVE_BOSS.x - 5, CAVE_BOSS.height, CAVE_BOSS.z + 2) };
    const mockBoss = { actor: { position: new Vector3(CAVE_BOSS.x, CAVE_BOSS.height, CAVE_BOSS.z) }, brain: { hp: 1000, maxHp: 1000, actionId: 'idle' } };

    // Verify cave rock root, authoredPlacements Map records, and quest-prop chests stay disabled during Domain Expansion
    const caveRockRoot = MeshBuilder.CreateBox('test-cave-rock-root', { size: 2 }, world.scene);
    const authoredPropRoot = new TransformNode('test-authored-prop', world.scene);
    const questChestRoot = new TransformNode('quest-prop-chest-0', world.scene);
    // Chapter 2, E33: Rika, and Elena's own light and circles, fight inside the domain (Rika was hidden with the cave: seen in play 2026-12-24).
    const partyRoots = ['v03-party-fencer', 'v03-party-magic', 'v03-party-circles'].map(name => new TransformNode(name, world.scene));
    const rockRec = { root: caveRockRoot, placement: { x: CAVE_BOSS.x, z: CAVE_BOSS.z, kind: 'rock' }, min: new Vector3(CAVE_BOSS.x - 1, 0, CAVE_BOSS.z - 1), max: new Vector3(CAVE_BOSS.x + 1, 2, CAVE_BOSS.z + 1), meshes: [caveRockRoot] };
    world.villagePrepared = { records: [rockRec] };
    world.authoredPlacements = { records: new Map([['authored-1', { root: authoredPropRoot }]]) };
    world.shadows = { addShadowCaster() {}, removeShadowCaster() {} };
    const visibility = new VillageVisibility(world, [rockRec], { touch: true });
    world.villageVisibility = visibility;
    const origFogMode = world.scene.fogMode;
    const origFogStart = world.scene.fogStart;
    const origFogEnd = world.scene.fogEnd;

    // Step through 2.6 s expansion -> cave hides at r > 24 m and completes to 'active'
    for (let i = 0; i < 60; i++) domain.update(0.05, { player: mockPlayer, boss: mockBoss });
    for (const root of partyRoots) assert.equal(root.isEnabled(), true, root.name + ' stays in the domain');
    assert.equal(domain.mode, 'active');
    assert.equal(domain.caveHidden, true);
    assert.equal(world.elenaDomainActive, true);
    assert.equal(world.scene.fogMode, origFogMode, 'Domain Expansion must never mutate scene.fogMode (avoids 1.4-1.8s full-scene shader recompiles)');
    assert.ok(world.scene.fogStart >= 400 && world.scene.fogEnd >= 800, 'Domain pushes fog range past arena instead of toggling FOGMODE');
    assert.equal(caveRockRoot.isEnabled(), false, 'cave rocks disabled during Domain Expansion');
    assert.equal(authoredPropRoot.isEnabled(), false, 'Map-backed authoredPlacements hidden during Domain Expansion');
    assert.equal(questChestRoot.isEnabled(), false, 'quest-prop treasure chests hidden during Domain Expansion');
    const domainSky = world.scene.getMeshByName('v03-domain-sky');
    assert.ok(domainSky && domainSky.alphaIndex < 0, 'domain sky draws after opaque salt mirror ground for Early-Z culling');
    // Camera update must NOT re-enable hidden cave rocks during Domain Expansion
    visibility.timer = 0;
    visibility.update(world.camera.globalPosition, mockPlayer.position, 0.016);
    assert.equal(caveRockRoot.isEnabled(), false, 'VillageVisibility stays paused while elenaDomainActive');
    assert.equal(world.ground.isEnabled(), false, 'heavy cave ground hidden during Domain Expansion');
    assert.equal(world.caveAtmosphere.inspect().domainHidden, true, 'cave water/ceiling hidden during Domain Expansion');
    assert.equal(sanctuary.domainHidden, true, 'cave sanctuary landmarks hidden during Domain Expansion');

    // Camera guard skips rock clamp while inside infinite mirror sky
    guard.follow(new Vector3(CAVE_BOSS.x, CAVE_BOSS.height + 1.5, CAVE_BOSS.z), 0.016);
    assert.equal(guard.beginFrame(), false, 'CaveCameraGuard bypassed while elenaDomainActive');

    // Drop Mourning Elena HP to 20% and trigger a cast -> sky shifts smoothly toward starry night
    mockBoss.brain.hp = 200;
    mockBoss.brain.actionId = 'cast_ring_of_loss';
    for (let i = 0; i < 80; i++) domain.update(0.05, { player: mockPlayer, boss: mockBoss });
    assert.ok(domain.tod < 0.12 || domain.tod > 0.92, `HP 20% shifts sky toward starry night (tod=${domain.tod})`);

    // Defeat -> 2-stage glass crack (1.4s mirror world retained while uCrack spreads 0->1) -> single cave restoration on shatter peak -> idle
    assert.equal(domain.shatter(), true);
    assert.equal(domain.mode, 'cracking');
    assert.equal(domain.caveHidden, true, 'mirror world stays up during 1.4s glass crack propagation');
    assert.ok(domain.crack > 0 && domain.crack < 0.3, `initial crack starts immediately (got ${domain.crack})`);
    for (let i = 0; i < 14; i++) domain.update(0.05, { player: mockPlayer, boss: mockBoss });
    assert.equal(domain.mode, 'cracking');
    assert.ok(domain.crack > 0.35 && domain.crack < 0.99, `mid-crack progresses smoothly (got ${domain.crack})`);
    assert.equal(domain.caveHidden, true, 'cave still hidden until shatter peak');
    for (let i = 0; i < 16; i++) domain.update(0.05, { player: mockPlayer, boss: mockBoss });
    assert.equal(domain.mode, 'shattering');
    assert.equal(domain.caveHidden, false);
    assert.equal(world.elenaDomainActive, false);
    assert.equal(world.scene.fogMode, origFogMode);
    assert.equal(world.scene.fogStart, origFogStart);
    assert.equal(world.scene.fogEnd, origFogEnd);
    assert.equal(caveRockRoot.isEnabled(), true, 'cave rocks restored on shatter');
    assert.equal(authoredPropRoot.isEnabled(), true, 'Map-backed authoredPlacements restored on shatter');
    assert.equal(questChestRoot.isEnabled(), true, 'quest-prop treasure chests restored on shatter');
    assert.deepEqual(domainEvents, ['cave-hidden', 'crack-start', 'shatter-peak']);
    visibility.dispose();
    assert.equal(world.ground.isEnabled(), true, 'cave ground restored on shatter');
    assert.equal(world.caveAtmosphere.inspect().domainHidden, false);
    assert.equal(sanctuary.domainHidden, false);

    for (let i = 0; i < 40; i++) domain.update(0.05, { player: mockPlayer, boss: mockBoss });
    assert.equal(domain.mode, 'idle');

    // Immediate shatter fallback restores cave in one step when requested
    assert.equal(domain.activateImmediate({ x: CAVE_BOSS.x, z: CAVE_BOSS.z }, 1), true);
    assert.equal(domain.shatter({ immediate: true }), true);
    assert.equal(domain.mode, 'shattering');
    assert.equal(domain.caveHidden, false);
    domain.reset();

    // Immediate activation (Phase 2 retry) works & dispose cleans up
    assert.equal(domain.activateImmediate({ x: CAVE_BOSS.x, z: CAVE_BOSS.z }, 1), true);
    assert.equal(domain.mode, 'active');
    assert.equal(domain.caveHidden, true);
    domain.dispose();
    assert.equal(world.elenaDomainActive, false);
    assert.equal(world.ground.isEnabled(), true);
  } finally {
    sanctuary.dispose();
    guard.dispose();
    engine.dispose();
  }
});

test('all assembled WebGL2 GLSL shaders for 0.2 and 0.3 witch-cave and Elena domain have zero undefined prototypes or unresolved includes', async () => {
  function assertValidGlsl(label, vert, frag) {
    assert.ok(vert && vert.length > 50, `${label}: missing vertex shader`);
    assert.ok(frag && frag.length > 50, `${label}: missing fragment shader`);
    const protoRe = /\b(?:void|float|vec2|vec3|vec4|int|bool|mat3|mat4)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\([^)]*\)\s*;/g;
    const defRe = /\b(?:void|float|vec2|vec3|vec4|int|bool|mat3|mat4)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\([^)]*\)\s*\{/g;
    for (const [stage, src] of [['VS', vert], ['FS', frag]]) {
      const defs = new Set();
      let m;
      while ((m = defRe.exec(src))) defs.add(m[1]);
      while ((m = protoRe.exec(src))) {
        assert.ok(defs.has(m[1]), `${label} ${stage}: undefined prototype '${m[1]}' (causes WebGL2 GPU link crash)`);
      }
      if (/\bcaveFogLanternVisibility\s*\(/.test(src)) {
        assert.ok(defs.has('caveFogLanternVisibility'), `${label} ${stage}: calls caveFogLanternVisibility without concrete body`);
      }
      assert.equal(src.includes('#include<'), false, `${label} ${stage}: unresolved #include directive`);
      let depth = 0;
      for (const ch of src) {
        if (ch === '{') depth++;
        else if (ch === '}') depth--;
        assert.ok(depth >= 0, `${label} ${stage}: unmatched closing brace`);
      }
      assert.equal(depth, 0, `${label} ${stage}: unbalanced braces (${depth})`);
    }
    // WebGL2 / OpenGL ES 3.0 linker rejects shared uniforms with mismatched default float precision.
    const defaultPrec = s => (s.match(/precision\s+(lowp|mediump|highp)\s+float\s*;/) || [])[1] || 'highp';
    const extractUniformPrec = (s, defP) => {
      const map = new Map();
      const re = /\buniform\s+(?:(lowp|mediump|highp)\s+)?(?:float|vec[234]|mat[234])\s+([a-zA-Z_][a-zA-Z0-9_]*)\b/g;
      let m;
      while ((m = re.exec(s))) map.set(m[2], m[1] || defP);
      return map;
    };
    const vsU = extractUniformPrec(vert, defaultPrec(vert));
    const fsU = extractUniformPrec(frag, defaultPrec(frag));
    for (const [name, vp] of vsU) {
      if (fsU.has(name)) {
        assert.equal(fsU.get(name), vp, `${label}: uniform '${name}' precision mismatch (VS=${vp}, FS=${fsU.get(name)})`);
      }
    }
  }

  for (const gameplayV03 of CAVE_NEW ? [true] : [false, true]) {
    const engine = new NullEngine();
    engine._webGLVersion = 2;
    engine._getShaderProcessor = () => new WebGL2ShaderProcessor();
    engine.getCaps().instancedArrays = true;
    engine.createCanvas = (w, h) => ({ width: w, height: h, getContext: () => ({ fillRect() {}, strokeRect() {}, fillText() {} }) });
    const world = createWorld(engine, { village: true, cave: true, touchDevice: true, gameplayV03 });
    try {
      const pass = cameraRenderPass(world.scene);
      const rock = MeshBuilder.CreateBox('test-rock', { size: 1 }, world.scene);
      rock.material = new PBRMaterial('test-rock-pbr', world.scene);
      prepareVillageInstancing([rock]);
      applyVillageToon([rock], world.lighting);
      prepareTreeOcclusion([rock]);
      world.caveAtmosphere.attachMaterial(rock.material);
      world.caveFog.attach(rock.material);
      world.lighting.registerMeshes([rock]);
      const inst = rock.createInstance('test-rock-i');
      inst.instancedBuffers.treeCoverage = 1;

      await prepareMapMaterials([rock, world.ground]);
      const rockEff = rock.subMeshes[0]._getDrawWrapper(pass, false)?.effect;
      const gndEff = world.ground.subMeshes[0]._getDrawWrapper(pass, false)?.effect;
      assertValidGlsl(`${gameplayV03 ? 'v03' : 'v02'}:cave-rock-PBR`, rockEff?.vertexSourceCode, rockEff?.fragmentSourceCode);
      assertValidGlsl(`${gameplayV03 ? 'v03' : 'v02'}:cave-ground-Std`, gndEff?.vertexSourceCode, gndEff?.fragmentSourceCode);

      if (gameplayV03) {
        // replaceGround must stay a no-op under 0.3 openVista (never spawn dark 0.2 FoW cover)
        world.caveFog.replaceGround(world.ground, { force: true });
        assert.equal(world.caveFog.cover ?? null, null, '0.3 openVista must never install opaque 0.2 fog cover');

        if (CAVE_NEW) await world.caveAtmosphere.ready; // (its rock is grown first)
        for (const name of ['cave-still-water', 'cave-waterfall-0', ...(CAVE_NEW ? ['cave-new-rock', 'cave-new-stones', 'cave-new-outside'] : ['cave-distant-ceiling']), 'cave-glow-source-votive-lantern']) {
          const m = world.scene.getMeshByName(name);
          assert.ok(m, `missing atmosphere mesh ${name}`);
          await prepareMapMaterials([m], { instances: name.includes('glow') });
          const eff = m.subMeshes[0]._getDrawWrapper(pass, false)?.effect ?? m.material.getEffect();
          assertValidGlsl(`v03:${name}`, eff?.vertexSourceCode, eff?.fragmentSourceCode);
        }

        const sanc = createV03CaveSanctuary(world, { ios: false, assetsBaseUrl: null });
        for (const name of ['v03-cave-oculus-sky', 'v03-cave-ray-0', 'v03-cave-lantern-flames', 'v03-cave-lake-mist']) {
          const m = world.scene.getMeshByName(name);
          assert.ok(m, `missing sanctuary mesh ${name}`);
          await prepareMapMaterials([m], { instances: m.hasThinInstances });
          const eff = m.subMeshes[0]._getDrawWrapper(pass, false)?.effect ?? m.material.getEffect();
          assertValidGlsl(`v03:${name}`, eff?.vertexSourceCode, eff?.fragmentSourceCode);
        }

        const { createRift } = await import('../src/v03/elena-cinema.js');
        const rift = createRift(world.scene);
        rift.set(CAVE_BOSS.x, CAVE_BOSS.height, CAVE_BOSS.z, 1, { height: 2.8, glow: 1.2, time: 1.0 });
        rift.setPillar(CAVE_BOSS.x, CAVE_BOSS.height, CAVE_BOSS.z, 0.9, { height: 3.0, radius: 1.5, glow: 1.3, time: 1.0, crimson: true, seal: true });
        for (const m of rift.meshes) {
          await prepareMapMaterials([m], { instances: false });
          const eff = m.subMeshes[0]._getDrawWrapper(pass, false)?.effect ?? m.material.getEffect();
          assertValidGlsl(`v03:${m.name}`, eff?.vertexSourceCode, eff?.fragmentSourceCode);
        }
        rift.dispose();

        const dom = createElenaDomain(world, { ios: true, touch: true, doc: null });
        dom.expand();
        for (const name of ['v03-domain-sky', 'v03-domain-salt-ground', 'v03-domain-shell']) {
          const m = world.scene.getMeshByName(name);
          assert.ok(m, `missing domain mesh ${name}`);
          await prepareMapMaterials([m], { instances: false });
          const eff = m.subMeshes[0]._getDrawWrapper(pass, false)?.effect ?? m.material.getEffect();
          assertValidGlsl(`v03:${name}`, eff?.vertexSourceCode, eff?.fragmentSourceCode);
          if (name === 'v03-domain-salt-ground') {
            const fxCalls = (eff.fragmentSourceCode.match(/\bfxSky\s*\(/g) ?? []).length;
            assert.equal(fxCalls, 2, 'salt shader declares fxSky once and invokes it only once (no duplicate horizon fxSky call)');
            assert.equal((eff.fragmentSourceCode.match(/texture(?:2D)?\s*\(\s*mirrorTex/g) ?? []).length, 1, 'mobile domain emits single-tap mirror lookup instead of 5-tap blur');
          }
        }
        dom.dispose();
        sanc.dispose();
      }
    } finally {
      engine.dispose();
    }
  }

  // Also verify all 0.3 meadow and weather shaders assemble cleanly with zero undefined prototypes or #include leaks
  const { createV03NatureMeadow } = await import('../src/v03/nature-meadow.js');
  const { createV03NatureWeather } = await import('../src/v03/nature-weather.js');
  const outdoorEngine = new NullEngine();
  outdoorEngine._webGLVersion = 2;
  outdoorEngine._getShaderProcessor = () => new WebGL2ShaderProcessor();
  outdoorEngine.getCaps().instancedArrays = true;
  outdoorEngine.createCanvas = (w, h) => ({ width: w, height: h, getContext: () => ({ fillRect() {}, strokeRect() {}, fillText() {} }) });
  const outdoorWorld = createWorld(outdoorEngine, { village: true, plains: true, touchDevice: true, gameplayV03: true });
  try {
    const oPass = cameraRenderPass(outdoorWorld.scene);
    const meadow = createV03NatureMeadow(outdoorWorld, { ios: true });
    const weather = createV03NatureWeather(outdoorWorld, { ios: true });
    for (const m of [meadow.grassMesh, meadow.flowerMesh, weather.glowMesh, weather.rainMesh, weather.rippleMesh]) {
      m.setEnabled(true);
      if (m.thinInstanceCount === 0) m.thinInstanceCount = 1;
      await prepareMapMaterials([m], { instances: true });
      const eff = m.subMeshes[0]._getDrawWrapper(oPass, false)?.effect ?? m.material.getEffect();
      assertValidGlsl(`v03:${m.name}`, eff?.vertexSourceCode, eff?.fragmentSourceCode);
    }
    // Verify discard-free Early-Z on assembled grass & flower fragment shaders
    const gEff = meadow.grassMesh.subMeshes[0]._getDrawWrapper(oPass, false)?.effect ?? meadow.grassMesh.material.getEffect();
    const fEff = meadow.flowerMesh.subMeshes[0]._getDrawWrapper(oPass, false)?.effect ?? meadow.flowerMesh.material.getEffect();
    assert.doesNotMatch(gEff.fragmentSourceCode, /\bdiscard\s*;/, 'assembled grass FS must stay discard-free');
    assert.doesNotMatch(fEff.fragmentSourceCode, /\bdiscard\s*;/, 'assembled flower FS must stay discard-free');
    meadow.dispose();
    weather.dispose();
  } finally {
    outdoorEngine.dispose();
  }
});

test('0.3 cave & 2P domain preview routes parse safely, auto-play 1P->2P turn + Domain Expansion + 3s shatter finish, and clean up on dispose', async () => {
  assert.equal(parseCavePreview('').enabled, false);
  assert.equal(parseCavePreview('?preview=unknown').enabled, false);
  assert.deepEqual(parseCavePreview('?preview=cave').mode, 'cave');
  assert.equal(parseCavePreview('?preview=elena2p').character, 'warrior-v5');

  const engine = new NullEngine();
  const world = createWorld(engine, { cave: true, gameplayV03: true, touchDevice: true });
  try {
    const saint = { kind: 'elena', phase: 1, active: true, actor: { position: new Vector3(CAVE_BOSS.x, CAVE_BOSS.height, CAVE_BOSS.z), rotation: { y: 0 } }, brain: { hp: 1200, maxHp: 1200, idle: 'Elena_Idle', serial: 1 } };
    const witch = { kind: 'elena', phase: 2, active: true, actor: { position: new Vector3(CAVE_BOSS.x, CAVE_BOSS.height, CAVE_BOSS.z), rotation: { y: 0 } }, brain: { hp: 1800, maxHp: 1800, idle: 'idle', serial: 2 } };
    const player = { position: new Vector3(CAVE_BOSS.x, CAVE_BOSS.height, CAVE_BOSS.z + 7) };
    const activated = [];
    const sounds = [];
    const battle = {
      encounters: [],
      combat: { invulnerable: 0 },
      potions: { setRemaining() {} },
      preloadMourning: () => Promise.resolve(true),
      async activateResident(_p, opts) {
        activated.push(opts);
        const foe = opts.phase === 2 ? witch : saint;
        battle.encounters.splice(0, battle.encounters.length, foe);
        return true;
      },
    };
    const api = {
      world,
      resetStage() {},
      getPlayer: () => player,
      playSound: (key, opts) => sounds.push({ key, opts }),
      input: { setSuspended() {} },
    };
    const ctrl = createCavePreviewController({ doc: null, view: null, root: null, battle, api, mode: 'elena2p' });
    assert.equal(await ctrl.start(), true);
    assert.equal(activated.length, 1);
    assert.equal(activated[0].phase, 1, 'elena2p preview opens on Phase 1 Saint for the 1P->2P transformation');
    assert.equal(ctrl.cutActive, true);
    assert.ok(ctrl.cameraFocus, 'cutscene exposes scripted cameraFocus');
    // The game's own turn (elena-turn-cut.js): the witch is asked for when the flesh has closed over the saint.
    saint.onTransform = () => { void battle.activateResident(player, { phase: 2 }); };
    for (let i = 0; i < 140 && activated.length < 2; i++) {
      ctrl.update(0.05);
      await Promise.resolve();
    }
    assert.equal(activated.at(-1).phase, 2, 'preview automatically transforms into Mourning Elena Phase 2');
    // The crawl, the rise, the prayer, then the domain -> enters free fight
    for (let i = 0; i < 420 && ctrl.inspect().stage === 'turn'; i++) ctrl.update(0.05);
    assert.equal(ctrl.inspect().stage, 'fight');
    assert.equal(ctrl.cutActive, false, 'control returns automatically when Domain Expansion completes');
    assert.equal(ctrl.inspect().expanded, true);
    assert.equal(world.elenaDomainActive, true, '2P preview auto-expands Mirror of Sorrow domain');
    assert.ok(sounds.some(s => s.key === 'v04_turn_choir') && sounds.some(s => s.key === 'portal_arrive'), 'the approved cues fire during turn & domain open');
    // Defeat -> 3.0s auto finish (1.4s glass crack -> shatter peak cave restoration -> 1.6s cave orbit)
    witch.brain.hp = 0;
    ctrl.update(0.05);
    assert.equal(ctrl.inspect().shattered, true);
    assert.equal(ctrl.inspect().stage, 'finish');
    assert.equal(ctrl.cutActive, true);
    assert.equal(world.elenaDomainActive, true, 'mirror domain stays up while glass cracks spread');
    for (let i = 0; i < 32; i++) ctrl.update(0.05);
    assert.equal(world.elenaDomainActive, false, 'cave restores at 1.4s shatter peak');
    for (let i = 0; i < 36; i++) ctrl.update(0.05);
    assert.equal(ctrl.inspect().stage, 'done');
    assert.equal(ctrl.cutActive, false, 'controls return after 3.0s finish orbit');
    ctrl.dispose();
    assert.equal(world.elenaDomainActive, false, 'disposing preview restores cave state cleanly');
  } finally {
    engine.dispose();
  }
});

test('Fallen Saint Elena outline stays crisp and fine like the protagonist without altering non-saint boss defaults', async () => {
  const { exteriorInkPixels } = await import('../src/character-style.js');
  const { CHARACTER_STYLE_DEFAULTS } = await import('../src/character-style-settings.js');
  const mockScene = { getEngine: () => ({ getHardwareScalingLevel: () => 1.4 }), metadata: {} };
  const saintMesh = { metadata: { characterStyleGroup: 'boss', saintOutline: true }, getScene: () => mockScene };
  const bearMesh = { metadata: { characterStyleGroup: 'boss' }, getScene: () => mockScene };
  const saintPx = exteriorInkPixels(saintMesh, CHARACTER_STYLE_DEFAULTS.boss.outlineWidth);
  const bearPx = exteriorInkPixels(bearMesh, CHARACTER_STYLE_DEFAULTS.boss.outlineWidth);
  assert.ok(saintPx >= 0.45 && saintPx <= 0.96, `Fallen Saint outline stays crisp and fine on mobile (got ${saintPx} CSS px)`);
  assert.equal(bearPx, CHARACTER_STYLE_DEFAULTS.boss.outlineWidth, `Non-saint boss outline preserves approved default (${bearPx})`);
});

test('0.3 touch witch-cave suspends outdoor panorama textures while indoors and restores cleanly outdoors', () => {
  const prevDoc = globalThis.document;
  globalThis.document = { documentElement: { dataset: { edition: 'moonforest-0.4' } }, addEventListener() {}, removeEventListener() {} };
  const engine = new NullEngine();
  try {
    const world = createWorld(engine, { village: true, cave: true, gameplayV03: true, touchDevice: true });
    const panoCount = () => world.scene.textures.filter(t => /horizon-mountains|midground-forest-ring/.test(t.name)).length;
    assert.equal(world.mountains.metadata.paintedPanorama, true);
    assert.equal(world.mountains.metadata.caveSuspended, true, 'touch cave starts with outdoor panorama textures suspended');
    assert.equal(panoCount(), 2);
    const indoorTextures = world.scene.textures.length;
    replaceWorldMap(world, 'warrior-v4');
    assert.equal(world.mountains.metadata.caveSuspended, false, 'leaving cave restores outdoor panorama textures');
    assert.equal(panoCount(), 2, 'restoring textures disposes old fallbacks cleanly without leaking');
    replaceWorldMap(world, 'warrior-v5');
    assert.equal(world.mountains.metadata.caveSuspended, true, 're-entering cave suspends outdoor panorama textures again');
    assert.equal(panoCount(), 2, 're-suspending disposes replaced textures cleanly without leaking');
    assert.equal(world.scene.textures.length, indoorTextures, 'roundtrip cave -> forest -> cave leaves exact texture count');
  } finally {
    engine.dispose();
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
});

test('0.3 boot skips splash language-picker wait on direct ?preview=elena2p / ?mode=duel routes', () => {
  const bootSrc = readFileSync(new URL('../src/v03/boot.js', import.meta.url), 'utf8');
  assert.match(bootSrc, /const skipSplashLang\s*=\s*!!\s*\(\s*duel\s*\|\|\s*cavePreview\s*\)/, 'direct duel/preview routes bypass splash.picked wait');
  assert.match(bootSrc, /skipSplashLang\s*\?\s*useLanguage\(/, 'direct duel/preview routes load language immediately without blocking on a removed splash picker');
});

test('0.3 Elena 2P domain enforces strict allowlist isolation (hides chests, rocks, late props; keeps player, boss, FX) and restores cleanly', () => {
  const engine = new NullEngine();
  const world = createWorld(engine, { cave: true, gameplayV03: true, touchDevice: false });
  try {
    const playerRoot = new TransformNode('player-world-transform', world.scene);
    const bossActor = new TransformNode('guardian-bear-world', world.scene);
    const fxMesh = MeshBuilder.CreateBox('v03-contact-flash', { size: 0.2 }, world.scene);
    const strayChest = new TransformNode('quest-prop-cave-chest-1', world.scene);
    const strayDesk = new TransformNode('cave-alchemist-desk', world.scene);
    const strayRock = MeshBuilder.CreateBox('cave-rock-stray', { size: 1 }, world.scene);
    const boss = { actor: bossActor, brain: { hp: 1800, maxHp: 1800 } };

    const dom = createElenaDomain(world, { touch: false });
    dom.activateImmediate(new Vector3(CAVE_BOSS.x, CAVE_BOSS.height, CAVE_BOSS.z), 1, { player: playerRoot, boss });
    assert.equal(world.elenaDomainActive, true);
    assert.equal(playerRoot.isEnabled(), true, 'player stays visible in 2P domain');
    assert.equal(bossActor.isEnabled(), true, 'Mourning Elena stays visible in 2P domain');
    assert.equal(fxMesh.isEnabled(), true, 'combat FX stays visible in 2P domain');
    assert.equal(strayChest.isEnabled(), false, 'field treasure chest is hidden during 2P domain');
    assert.equal(strayDesk.isEnabled(), false, 'cave desk prop is hidden during 2P domain');
    assert.equal(strayRock.isEnabled(), false, 'stray cave rock is hidden during 2P domain');

    // The turn skipped: she stands there while the domain still holds the saint for its foe. Seen again as soon as it is she.
    const witchActor = new TransformNode('guardian-bear-world', world.scene);
    dom.update(0.016, { player: playerRoot, boss });
    assert.equal(witchActor.isEnabled(), false);
    const witch = { actor: witchActor, brain: { hp: 1800, maxHp: 1800 } };
    for (let i = 0; i < 3; i++) dom.update(0.016, { player: playerRoot, boss: witch });
    assert.equal(witchActor.isEnabled(), true, 'the witch is seen in the fight after a skipped turn');
    dom.update(0.016, { player: playerRoot, boss });

    // Late-arriving async chest/prop spawned mid-domain is caught on the very next update tick
    const lateChest = new TransformNode('quest-prop-late-chest', world.scene);
    // Simulating VillageGeometryStreaming -> caveFog.updateRecords() trying to re-enable a workbench mid-domain
    strayDesk.setEnabled(true);
    world.caveFog?.updateRecords?.([{ root: strayDesk, meshes: [], min: new Vector3(20, 5, -25), max: new Vector3(22, 7, -23) }]);
    assert.equal(strayDesk.isEnabled(), false, 'caveFog.updateRecords never re-enables streamed cave props during 2P domain');
    dom.update(0.016, { player: playerRoot, boss });
    assert.equal(lateChest.isEnabled(), false, 'late-loaded chest is immediately hidden while domain is active');

    // Shatter restores every hidden cave prop back to its prior enabled state
    dom.shatter({ immediate: true });
    assert.equal(world.elenaDomainActive, false);
    assert.equal(strayChest.isEnabled(), true, 'chest restores after domain shatter');
    assert.equal(strayDesk.isEnabled(), true, 'cave desk restores after domain shatter');
    assert.equal(strayRock.isEnabled(), true, 'cave rock restores after domain shatter');
    assert.equal(lateChest.isEnabled(), true, 'late chest restores after domain shatter');
    dom.dispose();
  } finally {
    engine.dispose();
  }
});

test('the cave sight line takes off an added landmark only when its stone is in the way, and never the rock of the cave itself', () => {
  assert.equal(segmentHitsAabb(0, 2, 10, 0, 0, -10, -1, 0, 4, 1, 6, 6, 0.5), true, 'wall between camera (z=10) and focus (z=0) hits');
  assert.equal(segmentHitsAabb(0, 2, 10, 0, 0, -10, -1, 0, -6, 1, 6, -4, 0.5), false, 'wall behind focus (z=-5) is never culled');

  const engine = new NullEngine();
  const world = createWorld(engine, { cave: true, gameplayV03: true, touchDevice: false });
  try {
    const sanc = createV03CaveSanctuary(world, { ios: false });
    // The rock of the cave is the solid camera's business (witch-cave-camera.js, v04-cave-rock-stays.test.js).
    const rockRoot = new TransformNode('cave-wall-front', world.scene);
    world.villagePrepared = { records: [{ root: rockRoot, placement: { asset: 'cave-01-eroded-wall' }, min: new Vector3(28, 4, -25), max: new Vector3(30, 12, -23) }] };
    world.camera.setTarget(new Vector3(29, 7, -30));
    world.camera.alpha = Math.PI / 2;
    world.camera.beta = Math.PI / 2;
    world.camera.radius = 10;
    world.camera.computeWorldMatrix();
    world.camera.getViewMatrix(true);
    assert.equal(sanc.updateSightlineOcclusion(new Vector3(29, 6, -30)), 0);
    assert.equal(rockRoot.isEnabled(), true, 'the rock of the cave stays');

    // A gateway: two posts and a lintel. Its box is mostly the way through it.
    const gateway = new TransformNode('v03-cave-arch-test', world.scene);
    for (const [w, h, x, y] of [[1, 4, -2, 2], [1, 4, 2, 2], [5, 1, 0, 4.5]]) {
      const stone = MeshBuilder.CreateBox('stone', { width: w, height: h, depth: 2 }, world.scene);
      stone.parent = gateway; stone.position.set(x, y, 0);
    }
    const sight = landmarkSight(gateway);
    assert.equal(sight.parts.length, 3);
    assert.equal(segmentHitsAabb(0, 2, 6, 0, -.8, -6, sight.minX, sight.minY, sight.minZ, sight.maxX, sight.maxY, sight.maxZ), true, 'she stands in its box');
    assert.equal(stoneOnLine(sight, 0, 2, 6, 0, 1.2, 0), false, 'in the opening nothing hides her');
    assert.equal(stoneOnLine(sight, 2, 2, 6, 2, 1.2, -4), true, 'behind a post it does');
    assert.equal(stoneOnLine(sight, 2, 2, 0, 2, 1.2, 5), true, 'and with the eye inside the post');
    sanc.dispose();
  } finally {
    engine.dispose();
  }
});
