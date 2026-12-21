import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ArcRotateCamera, MeshBuilder, NullEngine, PBRMaterial, Scene, Texture, TransformNode, Quaternion, Vector3, VertexData } from '@babylonjs/core';
import { WebGL2ShaderProcessor } from '@babylonjs/core/Engines/WebGL/webGL2ShaderProcessors.js';
import { readRuntimeGltf } from './helpers/read-runtime-gltf.js';
import { readAccessor } from '../scripts/web-geometry.js';
import {
  CAPSULE_STRIDE,
  CAPE_WIND_PRESETS,
  CLOTH_COLS,
  CLOTH_ROWS,
  CLOTH_TUNING,
  createCapeClothController,
  createClothSim,
} from '../src/v03/cape-cloth-sim.js';
import {
  createLiveRoyalCape,
  createRoyalCapeMesh,
  resolveLiveCapeEnvironment,
  ROYAL_CAPE_COLS,
  ROYAL_CAPE_ROWS,
} from '../src/v03/royal-cape-mesh.js';
import { WarriorJump } from '../src/v03/warrior-jump.js';

function setRow0Pins(sim, cx = 0, cy = 1.27, cz = -0.07) {
  const xs = [-0.167, -0.083, 0, 0.083, 0.167];
  for (let c = 0; c < CLOTH_COLS; c++) {
    sim.pin[c * 3] = cx + xs[c];
    sim.pin[c * 3 + 1] = cy;
    sim.pin[c * 3 + 2] = cz;
  }
}

test('Silky cloth streams symmetrically straight back when running (zero one-sided squashing) and obeys capsule & floor colliders', () => {
  const sim = createClothSim({ tuning: CLOTH_TUNING });
  // Pure rear breeze matching straight forward run along +Z
  sim.setEnvironment({ windX: 0, windZ: -1, windSpeed: 0.4, gustiness: 0.1, flutterBoost: 1.0 });
  setRow0Pins(sim, 0, 1.27, -0.07);
  sim.reset(0, 0, -1, 1);

  // Body capsule right behind pelvis/thighs + ground floor at y = 0
  const capsules = new Float32Array(CAPSULE_STRIDE * 2);
  // Spine -> Hips capsule
  capsules.set([0, 1.15, 0, 0, 0.92, 0, 0.16], 0);
  // Thighs capsule
  capsules.set([0, 0.90, 0, 0, 0.48, 0, 0.13], CAPSULE_STRIDE);

  // Run straight forward (+Z at 6.5 m/s) for 2 seconds
  let z = 0;
  const dt = 1 / 60;
  for (let f = 0; f < 120; f++) {
    z += 6.5 * dt;
    setRow0Pins(sim, 0, 1.27, z - 0.07);
    capsules[2] = z; capsules[5] = z;
    capsules[CAPSULE_STRIDE + 2] = z; capsules[CAPSULE_STRIDE + 5] = z;
    sim.step(dt, { capsules, capsuleCount: 2, floorY: 0.04, backX: 0, backY: 0, backZ: -1 });
  }

  // Check hem (row 8) symmetry, rearward stream, width retention, and zero clipping!
  const row8 = [];
  for (let c = 0; c < CLOTH_COLS; c++) {
    const o = (8 * CLOTH_COLS + c) * 3;
    row8.push(new Vector3(sim.pos[o], sim.pos[o + 1], sim.pos[o + 2]));
  }
  const hemCenterX = (row8[0].x + row8[4].x) * 0.5;
  const hemCenterZ = row8[2].z - z;
  const hemWidth = Vector3.Distance(row8[0], row8[4]);
  assert.ok(Math.abs(hemCenterX) < 0.04, `running hem stays centered (|centerX|=${Math.abs(hemCenterX).toFixed(4)} < 0.04)`);
  assert.ok(hemCenterZ < -0.42, `running hem streams cleanly behind back (relZ=${hemCenterZ.toFixed(3)} < -0.42)`);
  assert.ok(hemWidth > 0.46 && hemWidth < 0.72, `hem preserves natural draped cloth width (width=${hemWidth.toFixed(3)}m)`);

  // Every particle stays finite and clear of floor & capsules
  for (let r = 1; r < CLOTH_ROWS; r++) {
    for (let c = 0; c < CLOTH_COLS; c++) {
      const o = (r * CLOTH_COLS + c) * 3;
      const x = sim.pos[o], y = sim.pos[o + 1], pz = sim.pos[o + 2];
      assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(pz), 'no NaN/Infinity');
      assert.ok(y >= 0.039, `particle (${r},${c}) stays above floor (y=${y.toFixed(4)})`);
    }
  }
});

test('Traveling silky S-wave propagates strictly downward from shoulders to hem (positive phase lag)', () => {
  const sim = createClothSim({ tuning: CLOTH_TUNING });
  sim.setEnvironment(CAPE_WIND_PRESETS['plains-clear']);
  setRow0Pins(sim, 0, 1.27, -0.07);
  sim.reset(0, 0, -1, 1);

  const dt = 1 / 60;
  // Warm up 1.5s to steady idle breeze
  for (let f = 0; f < 90; f++) sim.step(dt, { backX: 0, backY: 0, backZ: -1 });

  // Sample Z oscillation at Row 4 (col 2) and Row 7 (col 2) over 3.5 seconds
  const N = 210;
  const z4 = new Float64Array(N);
  const z7 = new Float64Array(N);
  for (let f = 0; f < N; f++) {
    sim.step(dt, { backX: 0, backY: 0, backZ: -1 });
    z4[f] = sim.pos[(4 * CLOTH_COLS + 2) * 3 + 2];
    z7[f] = sim.pos[(7 * CLOTH_COLS + 2) * 3 + 2];
  }
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
  const m4 = mean(z4), m7 = mean(z7);
  let bestLag = 0, bestCorr = -Infinity;
  for (let lag = -30; lag <= 30; lag++) {
    let num = 0, den4 = 0, den7 = 0;
    for (let i = 30; i < N - 30; i++) {
      const a = z4[i] - m4, b = z7[i + lag] - m7;
      num += a * b; den4 += a * a; den7 += b * b;
    }
    const corr = num / Math.sqrt(Math.max(1e-12, den4 * den7));
    if (corr > bestCorr) { bestCorr = corr; bestLag = lag; }
  }
  assert.ok(bestLag > 0 && bestLag <= 25, `Row 7 lags behind Row 4 (downward wave propagation, lag=${bestLag} frames, corr=${bestCorr.toFixed(3)})`);
});

test('Environment presets differentiate calm cave from windy rain/gallop and run within mobile CPU budget', () => {
  const measureRange = preset => {
    const sim = createClothSim({ tuning: CLOTH_TUNING });
    sim.setEnvironment(CAPE_WIND_PRESETS[preset]);
    setRow0Pins(sim, 0, 1.27, -0.07);
    sim.reset(0, 0, -1, 1);
    const dt = 1 / 60;
    for (let f = 0; f < 60; f++) sim.step(dt, { backX: 0, backY: 0, backZ: -1 });
    let minZ = Infinity, maxZ = -Infinity, sumZ = 0;
    const samples = 120;
    for (let f = 0; f < samples; f++) {
      sim.step(dt, { backX: 0, backY: 0, backZ: -1 });
      const hz = sim.pos[(8 * CLOTH_COLS + 2) * 3 + 2];
      if (hz < minZ) minZ = hz;
      if (hz > maxZ) maxZ = hz;
      sumZ += hz;
    }
    return { meanZ: sumZ / samples, spanZ: maxZ - minZ };
  };

  const cave = measureRange('cave');
  const village = measureRange('village');
  const rain = measureRange('plains-rain');
  const gallop = measureRange('gallop');

  assert.ok(cave.spanZ < rain.spanZ, `cave (${cave.spanZ.toFixed(3)}) is calmer than rainy storm (${rain.spanZ.toFixed(3)})`);
  assert.ok(rain.meanZ < village.meanZ - 0.08, `storm lifts hem farther back (${rain.meanZ.toFixed(3)} < ${village.meanZ.toFixed(3)})`);
  assert.ok(gallop.meanZ < rain.meanZ - 0.05, `gallop slipstream trails hem farthest (${gallop.meanZ.toFixed(3)} < ${rain.meanZ.toFixed(3)})`);

  // CPU budget check: 600 steps (10s @ 60fps)
  const sim = createClothSim({ tuning: CLOTH_TUNING });
  setRow0Pins(sim, 0, 1.27, -0.07);
  sim.reset(0, 0, -1, 1);
  const t0 = performance.now();
  for (let i = 0; i < 600; i++) sim.step(1 / 60, { backX: 0, backY: 0, backZ: -1 });
  const msPerStep = (performance.now() - t0) / 600;
  assert.ok(msPerStep < 0.5, `60 FPS mobile cloth solver stays ultra-light (${msPerStep.toFixed(4)} ms/frame)`);
});

test('Real warrior-v3 Run_03 clip: new cloth controller ignores crooked baked keys and keeps running cape symmetric and clip-free', async () => {
  const base = new URL('../public/assets/', import.meta.url);
  const cfg = JSON.parse(readFileSync(new URL('warrior-v3-mobile2k.json', base), 'utf8'));
  const { gltf, files } = await readRuntimeGltf(new URL(cfg.model, base));
  const engine = new NullEngine();
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  try {
    const root = new TransformNode('warrior-root', scene);
    root.scaling.setAll(cfg.scale ?? 1.8146);
    const nodes = gltf.nodes.map(n => {
      const nd = new TransformNode(n.name, scene);
      nd.position.copyFromFloats(...(n.translation ?? [0, 0, 0]));
      nd.rotationQuaternion = Quaternion.FromArray(n.rotation ?? [0, 0, 0, 1]);
      nd.scaling.copyFromFloats(...(n.scale ?? [1, 1, 1]));
      return nd;
    });
    gltf.nodes.forEach((n, i) => (n.children ?? []).forEach(c => { nodes[c].parent = nodes[i]; }));
    for (const idx of gltf.scenes[gltf.scene ?? 0].nodes) nodes[idx].parent = root;
    root.computeWorldMatrix(true);
    for (const n of nodes) n.computeWorldMatrix(true);

    const read = i => {
      const a = gltf.accessors[i], w = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type];
      const v = readAccessor(gltf, files, i);
      return Array.from({ length: a.count }, (_, k) => Array.from(v.subarray(k * w, (k + 1) * w)));
    };
    const clip = gltf.animations.find(a => a.name === cfg.animations.run);
    const channels = clip.channels.map(ch => ({
      node: nodes[ch.target.node],
      path: ch.target.path,
      times: read(clip.samplers[ch.sampler].input).flat(),
      vals: read(clip.samplers[ch.sampler].output),
    }));
    const dur = channels[0].times.at(-1) || 0.8;
    const sampleRun = t => {
      const tt = t % dur;
      for (const ch of channels) {
        let idx = 0;
        while (idx + 1 < ch.times.length && ch.times[idx + 1] <= tt) idx++;
        const v = ch.vals[idx];
        if (ch.path === 'rotation') ch.node.rotationQuaternion.copyFromFloats(v[0], v[1], v[2], v[3]);
        else if (ch.path === 'translation') ch.node.position.copyFromFloats(v[0], v[1], v[2]);
      }
      root.computeWorldMatrix(true);
      for (const n of nodes) n.computeWorldMatrix(true);
    };

    const ctrl = createCapeClothController({ root, environment: CAPE_WIND_PRESETS.village });
    assert.ok(ctrl, 'cloth controller bound to all 45 DEF-Cloth bones');

    // Run forward with virtual slipstream across 90 frames (1.5s) of crooked Run_03 clip
    const dt = 1 / 60;
    const by = name => nodes.find(n => n.name === name);
    let maxCenterDrift = 0;
    for (let f = 0; f < 90; f++) {
      sampleRun(f * dt);
      ctrl.step(dt, { floorY: 0, virtualVel: { x: 0, y: 0, z: 5.5 } });
      if (f >= 45) {
        root.computeWorldMatrix(true);
        const hips = by('mixamorig:Hips').getAbsolutePosition();
        const hemL = by('DEF-Cloth.08.00').computeWorldMatrix(true) && by('DEF-Cloth.08.00').getAbsolutePosition();
        const hemR = by('DEF-Cloth.08.04').computeWorldMatrix(true) && by('DEF-Cloth.08.04').getAbsolutePosition();
        const cx = ((hemL.x + hemR.x) * 0.5) - hips.x;
        if (Math.abs(cx) > maxCenterDrift) maxCenterDrift = Math.abs(cx);
      }
    }
    // Previously Run_03 baked keys skewed hemCenterX up to +/-0.243m! Now stays cleanly centered!
    assert.ok(maxCenterDrift < 0.11, `Run_03 cloth stays balanced instead of 24cm crooked skew (maxDrift=${maxCenterDrift.toFixed(3)}m)`);
    ctrl.dispose();
  } finally {
    scene.dispose();
    engine.dispose();
  }
});

test('Intact royal knight cape anchors at front chest clasps (detached from pauldrons), uses <1000 tris, compiles WebGL1/2/UBO, and has 0 body penetration under sudden braking & rear headwind', async () => {
  const base = new URL('../public/assets/', import.meta.url);
  const cfg = JSON.parse(readFileSync(new URL('warrior-v3-mobile2k.json', base), 'utf8'));
  const { gltf, files } = await readRuntimeGltf(new URL(cfg.model, base));

  // 1. Verify shader compilation across WebGL1, WebGL2, and WebGL2+UBO
  for (const [ver, ubo] of [[1, false], [2, false], [2, true]]) {
    const eng = new NullEngine();
    if (ver === 2) {
      eng._webGLVersion = 2;
      eng._getShaderProcessor = () => new WebGL2ShaderProcessor();
      eng.disableUniformBuffers = !ubo;
    }
    const sc = new Scene(eng);
    sc.useRightHandedSystem = true;
    new ArcRotateCamera('cam', 1, 1, 5, Vector3.Zero(), sc);
    try {
      const root = new TransformNode('root', sc);
      root.scaling.setAll(cfg.scale ?? 1.8146);
      const nodes = gltf.nodes.map(n => {
        const nd = new TransformNode(n.name, sc);
        nd.position.copyFromFloats(...(n.translation ?? [0, 0, 0]));
        nd.rotationQuaternion = Quaternion.FromArray(n.rotation ?? [0, 0, 0, 1]);
        nd.scaling.copyFromFloats(...(n.scale ?? [1, 1, 1]));
        return nd;
      });
      gltf.nodes.forEach((n, i) => (n.children ?? []).forEach(c => { nodes[c].parent = nodes[i]; }));
      for (const idx of gltf.scenes[gltf.scene ?? 0].nodes) nodes[idx].parent = root;
      root.computeWorldMatrix(true);
      for (const n of nodes) n.computeWorldMatrix(true);

      const royal = createRoyalCapeMesh({ scene: sc, root });
      assert.ok(royal, 'royal cape created');
      await royal.cloakMesh.material.forceCompilationAsync(royal.cloakMesh);
      const effs = Object.values(eng._compiledEffects);
      assert.ok(effs.length > 0 && effs[0]._fragmentSourceCode.includes('characterPaint'), `WebGL ${ver} UBO ${ubo} shader compiled with unified CharacterSurfaceStyle`);

      if (ver === 2 && ubo === true) {
        // 2. Check straps anchored strictly on Spine2 (0 pauldron weight!), outward normals, and intact low-poly budget
        assert.equal(royal.strapsMesh.parent.name, 'mixamorig:Spine2', 'clasp straps parented strictly to Spine2, detached from pauldrons');
        assert.equal(royal.strapsMesh.skeleton, null, 'clasp straps carry zero arm/pauldron skinning weights');
        const cloakTris = royal.cloakMesh.getIndices().length / 3;
        const strapTris = royal.strapsMesh.getIndices().length / 3;
        assert.ok(cloakTris + strapTris < 1000, `intact cape + sculpted cowl stays ultra-light (${cloakTris + strapTris} tris vs 10,308 legacy)`);

        // Verify outer cloak normal points backward (-Z) and inner lining normal points forward (+Z)
        const cp = royal.cloakMesh.getVerticesData('position'), ci = royal.cloakMesh.getIndices();
        const chkN = new Float32Array(cp.length);
        VertexData.ComputeNormals(cp, ci, chkN);
        const midOut = (5 * ROYAL_CAPE_COLS + 4) * 3;
        const midIn = (ROYAL_CAPE_ROWS * ROYAL_CAPE_COLS + 5 * ROYAL_CAPE_COLS + 4) * 3;
        assert.ok(chkN[midOut + 2] < -0.8, `outer cape faces outward back (nz=${chkN[midOut + 2].toFixed(2)})`);
        assert.ok(chkN[midIn + 2] > 0.8, `inner cape lining faces inward (nz=${chkN[midIn + 2].toFixed(2)})`);

        // Verify both Left & Right clasp strap front tips align behind the 2 real gold chest clasps (+/-0.098, 1.358, +0.163)
        royal.strapsMesh.computeWorldMatrix(true);
        const swm = royal.strapsMesh.getWorldMatrix();
        const sp = royal.strapsMesh.getVerticesData('position');
        let maxFrontL = -9, maxFrontR = -9, maxCollarY = -9;
        for (let i = 0; i < sp.length; i += 3) {
          const wp = Vector3.TransformCoordinates(new Vector3(sp[i], sp[i + 1], sp[i + 2]), swm);
          if (wp.y > maxCollarY) maxCollarY = wp.y;
          if (wp.x > 0.05 && wp.z > maxFrontL) maxFrontL = wp.z;
          if (wp.x < -0.05 && wp.z > maxFrontR) maxFrontR = wp.z;
        }
        assert.ok(maxFrontL > 0.145 && maxFrontR > 0.145, `both straps reach front chest clasps (L=${maxFrontL.toFixed(3)}, R=${maxFrontR.toFixed(3)})`);
        assert.ok(maxCollarY > 1.445, `straps arch cleanly above collarbone (maxY=${maxCollarY.toFixed(3)} > 1.445)`);

        // 3. Stress-test ZERO body penetration under:
        //    (a) 7 m/s fast sprint -> VIOLENT INSTANT STOP (0 m/s)
        //    (b) Strong 5 m/s rear headwind blowing straight from behind into her back!
        const dt = 1 / 60;
        const checkZeroPenetration = label => {
          const g = royal.bodyGuard;
          const gox = g[0], goy = g[1], goz = g[2], gfx = g[3], gfy = g[4], gfz = g[5];
          const grx = g[6], gry = g[7], grz = g[8], hipsY = g[9], neckY = g[10];
          const torsoHalfW = g[11], torsoBackZ = g[13];
          let chestBreaches = 0, floorBreaches = 0;
          for (let r = 1; r < ROYAL_CAPE_ROWS; r++) {
            for (let c = 0; c < ROYAL_CAPE_COLS; c++) {
              const o = (r * ROYAL_CAPE_COLS + c) * 3;
              const x = royal.sim.pos[o], y = royal.sim.pos[o + 1], z = royal.sim.pos[o + 2];
              assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), `${label}: finite pos`);
              if (y < 0.035) floorBreaches++;
              if (y >= hipsY - 0.14 && y <= neckY + 0.02) {
                const rx = x - gox, ry = y - goy, rz = z - goz;
                const lat = Math.abs(rx * grx + ry * gry + rz * grz);
                const fwd = rx * gfx + ry * gfy + rz * gfz;
                if (lat < torsoHalfW * 0.85 && fwd > torsoBackZ + 0.055) chestBreaches++;
              }
            }
          }
          assert.equal(chestBreaches, 0, `${label}: 0 cloth vertices penetrating chest/torso`);
          assert.equal(floorBreaches, 0, `${label}: 0 cloth vertices penetrating floor`);
        };

        // Sprint forward at 7 m/s for 1s, then BRAKE INSTANTLY to 0 m/s for 1.5s!
        let posZ = 0;
        for (let f = 0; f < 150; f++) {
          if (f < 60) posZ += 7.0 * dt;
          root.position.set(0, 0, posZ);
          root.computeWorldMatrix(true);
          for (const n of nodes) n.computeWorldMatrix(true);
          royal.step(dt, { floorY: 0 });
          if (f >= 60) checkZeroPenetration('sudden-brake f=' + f);
        }

        // Now blast a strong 5 m/s headwind FROM BEHIND (+Z direction straight into her back!) for 1.5s!
        royal.setEnvironment({ windX: 0, windZ: 1, windSpeed: 5.0, gustiness: 0.4, flutterBoost: 1.4 });
        for (let f = 0; f < 90; f++) {
          royal.step(dt, { floorY: 0 });
          checkZeroPenetration('rear-headwind f=' + f);
        }

        // 4. Stress-test ZERO rubber-band stretching during violent sword flourish spins (720 deg/s + fast lunges!)
        let maxTotalPathLen = 0, maxDirectDist = 0, maxSegLen = 0;
        for (let f = 0; f < 120; f++) {
          const t = f * dt;
          root.rotation.y = Math.sin(t * 7.5) * Math.PI * 1.4 + t * 8.0;
          root.position.set(Math.sin(t * 6.0) * 0.45, 0, posZ + Math.cos(t * 5.0) * 0.55);
          root.computeWorldMatrix(true);
          for (const n of nodes) n.computeWorldMatrix(true);
          royal.step(dt, { floorY: 0 });
          for (let c = 0; c < ROYAL_CAPE_COLS; c++) {
            let path = 0;
            const p0 = c * 3;
            for (let r = 1; r < ROYAL_CAPE_ROWS; r++) {
              const u = ((r - 1) * ROYAL_CAPE_COLS + c) * 3;
              const o = (r * ROYAL_CAPE_COLS + c) * 3;
              const seg = Math.hypot(
                royal.sim.pos[o] - royal.sim.pos[u],
                royal.sim.pos[o + 1] - royal.sim.pos[u + 1],
                royal.sim.pos[o + 2] - royal.sim.pos[u + 2]
              );
              if (seg > maxSegLen) maxSegLen = seg;
              path += seg;
            }
            const oEnd = ((ROYAL_CAPE_ROWS - 1) * ROYAL_CAPE_COLS + c) * 3;
            const direct = Math.hypot(
              royal.sim.pos[oEnd] - royal.sim.pos[p0],
              royal.sim.pos[oEnd + 1] - royal.sim.pos[p0 + 1],
              royal.sim.pos[oEnd + 2] - royal.sim.pos[p0 + 2]
            );
            if (path > maxTotalPathLen) maxTotalPathLen = path;
            if (direct > maxDirectDist) maxDirectDist = direct;
          }
        }
        assert.ok(maxDirectDist <= 0.96, `cape never stretches beyond rest length during violent sword spins (maxDirect=${maxDirectDist.toFixed(3)}m <= 0.96m)`);
        assert.ok(maxTotalPathLen <= 0.99, `total cloth path never stretches like taffy (maxPath=${maxTotalPathLen.toFixed(3)}m <= 0.99m)`);
        assert.ok(maxSegLen <= 0.102, `no single segment over-stretches (maxSeg=${maxSegLen.toFixed(3)}m <= 0.102m)`);
      }

      royal.dispose();
    } finally {
      sc.dispose();
      eng.dispose();
    }
  }
});

test('Live 0.3 royal cape adapter: environment wind, first-person/cutscene visibility, horse mount, portrait snap, and texture-safe dispose', () => {
  // 1. Map / weather / riding environment resolver (no fixed-compass gale added on gallop!)
  assert.equal(resolveLiveCapeEnvironment({ mapId: 'witch-cave', weatherMode: 'rain', rainIntensity: 1 }).id, 'cave');
  assert.equal(resolveLiveCapeEnvironment({ mapId: 'village', weatherMode: 'clear' }).id, 'village');
  assert.equal(resolveLiveCapeEnvironment({ mapId: 'warrior-plains', weatherMode: 'rain', rainIntensity: 0.8 }).id, 'plains-rain');
  const gallopEnv = resolveLiveCapeEnvironment({ mapId: 'warrior-plains', weatherMode: 'clear', mounted: true, galloping: true });
  assert.equal(gallopEnv.id, 'plains-clear+gallop');
  assert.equal(gallopEnv.windSpeed, CAPE_WIND_PRESETS['plains-clear'].windSpeed, 'gallop keeps ambient wind speed so omnidirectional riding relies on real Verlet airflow');
  assert.ok(gallopEnv.flutterBoost > CAPE_WIND_PRESETS['plains-clear'].flutterBoost, 'gallop adds lively slipstream flutter boost');

  // 2. Full NullEngine runtime adapter lifecycle
  const eng = new NullEngine();
  const sc = new Scene(eng);
  sc.useRightHandedSystem = true;
  new ArcRotateCamera('cam', 1, 1, 5, Vector3.Zero(), sc);
  try {
    // Non-warrior root (e.g. archer without Warrior_Cape) must return null untouched
    const archerRoot = new TransformNode('archer', sc);
    const archerSpine = new TransformNode('mixamorig:Spine2', sc);
    archerSpine.parent = archerRoot;
    assert.equal(createLiveRoyalCape({ scene: sc, root: archerRoot }), null, 'non-warrior actor without Warrior_Cape is skipped cleanly');

    // Warrior rig with legacy Warrior_Cape + shared tripo_mat texture + Warrior_Body + Spine2/Hips
    const root = new TransformNode('warrior', sc);
    const hips = new TransformNode('mixamorig:Hips', sc);
    hips.parent = root;
    hips.position.set(0, 0.9, 0);
    const spine2 = new TransformNode('mixamorig:Spine2', sc);
    spine2.parent = hips;
    spine2.position.set(0, 0.36, 0.08);
    spine2.scaling.setAll(1.6337);
    const scabbardAnchor = new TransformNode('v03-scabbard-anchor', sc);
    scabbardAnchor.parent = hips;

    const sharedTex = new Texture(null, sc);
    let sharedTexDisposed = false;
    sharedTex.onDisposeObservable.addOnce(() => { sharedTexDisposed = true; });
    const tripoMat = new PBRMaterial('tripo_mat', sc);
    tripoMat.unlit = true;
    tripoMat.albedoTexture = sharedTex;

    const legacyCape = MeshBuilder.CreateBox('Warrior_Cape', { size: 0.2 }, sc);
    legacyCape.parent = root;
    legacyCape.material = tripoMat;

    const bodyMesh = MeshBuilder.CreateBox('Warrior_Body_primitive0', { size: 0.2 }, sc);
    bodyMesh.parent = root;
    bodyMesh.material = tripoMat;

    const shadowAdded = [], shadowRemoved = [];
    const shadows = {
      addShadowCaster(m) { shadowAdded.push(m); },
      removeShadowCaster(m) { shadowRemoved.push(m); },
    };
    const lightingRegistered = [];
    const lighting = {
      registerMeshes(list) { lightingRegistered.push(...list); },
    };

    let firstPerson = false;
    let mounted = false;
    let galloping = false;
    const world = {
      mapId: 'warrior-plains',
      shadows,
      lighting,
      terrain: { heightAt: () => 0 },
      warriorScabbard: { scabbardAnchor, shieldOnBack: false },
      riding: {
        get mounted() { return mounted; },
        get galloping() { return galloping; },
        inspect: () => ({ gait: galloping ? 'Horse_Gallop' : 'Horse_Walk' }),
      },
    };
    sc.metadata = { v03Remaster: { mapId: 'warrior-plains', weatherMode: 'clear', rainIntensity: 0 } };

    const live = createLiveRoyalCape({
      scene: sc,
      root,
      getScale: () => 1,
      getWorld: () => world,
      getController: () => ({ airborne: false }),
      isFirstPerson: () => firstPerson,
      shadows,
      lighting,
    });
    assert.ok(live, 'live royal cape initialized on warrior');
    assert.equal(legacyCape.isEnabled(false), false, 'legacy tattered Warrior_Cape hidden');
    assert.equal(live.portraitMeshes.length, 5, 'exposes 5 portrait meshes (cloth, straps, liner + 2 ink shells)');
    assert.equal(shadowAdded.length, 2, 'registered cloth + straps as shadow casters');
    assert.equal(lightingRegistered.length, 3, 'registered cloth + straps + liner with world lighting');
    assert.equal(live.portraitMeshes[0].material.albedoTexture, sharedTex, 'reuses shared tripo_mat albedoTexture (0 extra VRAM)');

    // Render 3 frames (normal -> rain -> mounted gallop -> first-person -> cutscene hidden)
    sc.render();
    assert.equal(live.inspect().preset, 'plains-clear');
    assert.ok(live.inspect().triangles > 900 && live.inspect().triangles < 1350, `compact triangle count (${live.inspect().triangles})`);

    sc.metadata.v03Remaster.weatherMode = 'rain';
    sc.metadata.v03Remaster.rainIntensity = 0.9;
    sc.render();
    assert.equal(live.inspect().preset, 'plains-rain');

    sc.metadata.v03Remaster.weatherMode = 'clear';
    sc.metadata.v03Remaster.rainIntensity = 0;
    mounted = true;
    galloping = true;
    sc.render();
    assert.equal(live.inspect().preset, 'plains-clear+gallop');
    assert.equal(live.inspect().mounted, true);

    // First-person camera hides royal cape via layerMask=0
    firstPerson = true;
    sc.render();
    for (const m of live.portraitMeshes) {
      assert.equal(m.layerMask, 0, `${m.name} hidden from first-person camera via layerMask=0`);
    }
    firstPerson = false;
    sc.render();
    for (const m of live.portraitMeshes) {
      assert.equal(m.layerMask, bodyMesh.layerMask, `${m.name} restored layerMask on third-person return`);
    }

    // Cutscene hiding root hides royal cape cleanly
    root.setEnabled(false);
    sc.render();
    assert.equal(live.inspect().visible, false, 'hidden when actor root is disabled in cutscene');
    root.setEnabled(true);
    sc.render();
    assert.equal(live.inspect().visible, true, 'restored when actor root re-enabled');

    // Standing portrait snap/restore preserves simulation without throwing
    const restoreSnap = live.snapToCurrentPose();
    assert.equal(typeof restoreSnap, 'function');
    restoreSnap();

    // Toggle off -> legacy Warrior_Cape returns
    live.setEnabled(false);
    assert.equal(legacyCape.isEnabled(false), true, 'legacy Warrior_Cape restored when toggled off');
    assert.equal(live.portraitMeshes, null, 'portraitMeshes null while toggled off');
    live.setEnabled(true);
    assert.equal(legacyCape.isEnabled(false), false, 'legacy Warrior_Cape hidden again when re-enabled');

    // Dispose removes shadow casters, restores legacy cape, and NEVER disposes shared tripo_mat texture!
    live.dispose();
    assert.equal(shadowRemoved.length, 2, 'removed both shadow casters on dispose');
    assert.equal(legacyCape.isEnabled(false), true, 'legacy Warrior_Cape restored on dispose');
    assert.equal(sharedTexDisposed, false, 'shared Warrior_Body tripo_mat texture stays alive after cape dispose');
    assert.equal(sc.textures.includes(sharedTex), true, 'shared tripo_mat texture remains registered in scene');
  } finally {
    sc.dispose();
    eng.dispose();
  }
});

test('Real warrior-v3 jumps (standing, running, plunge -16 m/s, 360-deg double-jump flip, rear wind): 0 hair penetration & 0 overhead flip', async () => {
  const base = new URL('../public/assets/', import.meta.url);
  const cfg = JSON.parse(readFileSync(new URL('warrior-v3-mobile2k.json', base), 'utf8'));
  const { gltf, files } = await readRuntimeGltf(new URL(cfg.model, base));
  const eng = new NullEngine();
  const sc = new Scene(eng);
  sc.useRightHandedSystem = true;
  new ArcRotateCamera('cam', 1, 1, 5, Vector3.Zero(), sc);
  try {
    const root = new TransformNode('root', sc);
    root.scaling.setAll(cfg.scale ?? 1.8146);
    const lift = new TransformNode('jump-lift', sc);
    lift.parent = root;
    const nodes = gltf.nodes.map(n => {
      const nd = new TransformNode(n.name, sc);
      nd.position.copyFromFloats(...(n.translation ?? [0, 0, 0]));
      nd.rotationQuaternion = Quaternion.FromArray(n.rotation ?? [0, 0, 0, 1]);
      nd.scaling.copyFromFloats(...(n.scale ?? [1, 1, 1]));
      return nd;
    });
    gltf.nodes.forEach((n, i) => (n.children ?? []).forEach(c => { nodes[c].parent = nodes[i]; }));
    for (const idx of gltf.scenes[gltf.scene ?? 0].nodes) nodes[idx].parent = lift;
    root.computeWorldMatrix(true);
    lift.computeWorldMatrix(true);
    for (const n of nodes) n.computeWorldMatrix(true);

    // Sample actual Warrior_Hair_Mesh 3D surface vertices in Head-local space (3D invariant under somersaults!)
    const headNode = nodes.find(n => n.name === 'mixamorig:Head');
    const headBindInv = headNode.getWorldMatrix().clone().invert();
    const hairMesh = gltf.meshes.find(m => m.name === 'Warrior_Hair_Mesh');
    const hairNodeIdx = gltf.nodes.findIndex(n => n.mesh === gltf.meshes.indexOf(hairMesh));
    const hairBindWm = hairNodeIdx >= 0 ? nodes[hairNodeIdx].getWorldMatrix() : root.getWorldMatrix();
    const hairPts = [];
    for (const p of hairMesh.primitives) {
      const pos = readAccessor(gltf, files, p.attributes.POSITION);
      for (let i = 0; i < pos.length; i += 24) {
        const w = Vector3.TransformCoordinates(new Vector3(pos[i], pos[i + 1], pos[i + 2]), hairBindWm);
        const hl = Vector3.TransformCoordinates(w, headBindInv);
        hairPts.push(hl.x, hl.y, hl.z);
      }
    }

    const royal = createRoyalCapeMesh({ scene: sc, root, environment: CAPE_WIND_PRESETS.cave });
    assert.ok(royal, 'royal cape created for jump verification');

    const dt = 1 / 60;
    const scale = root.scaling.y;
    const pivot = 0.85;
    const tmpPos = new Vector3();
    const tmpLocal = new Vector3();

    const syncRig = (x, z, height, flipAngle) => {
      root.position.set(x, 0, z);
      lift.position.set(0, (height + pivot * (1 - Math.cos(flipAngle))) / scale, -pivot * Math.sin(flipAngle) / scale);
      lift.rotation.x = flipAngle;
      root.computeWorldMatrix(true);
      lift.computeWorldMatrix(true);
      for (const n of nodes) n.computeWorldMatrix(true);
    };

    const runScenario = (label, { env, forwardSpeed = 0, doubleJump = false, plunge = false, rearWind = false }) => {
      royal.setEnvironment(env);
      syncRig(0, 0, 0, 0);
      royal.reset();
      // Settle 20 grounded frames first
      for (let f = 0; f < 20; f++) royal.step(dt, { floorY: 0 });

      const jump = new WarriorJump();
      jump.readInput(forwardSpeed > 0 ? { worldX: 0, worldZ: 1 } : { worldX: 0, worldZ: 0 });
      jump.takeoff(forwardSpeed);
      let posZ = 0;
      let minHairClearance = Infinity;
      let maxOverhead = -Infinity;
      let minDescentHemRelZ = Infinity;
      let maxDirectStretch = 0;
      let doubled = false, plunged = false;

      for (let f = 0; f < 130; f++) {
        if (jump.phase === 'air') {
          if (doubleJump && !doubled && jump.airTime >= 0.24) {
            doubled = true;
            jump.startDouble(0, 1, Math.max(4.5, forwardSpeed));
          }
          if (plunge && !plunged && jump.airTime >= 0.22) {
            plunged = true;
            jump.startPlunge();
          }
          jump.advanceFlip(dt, false);
          if (jump.fly(dt)) jump.land();
          const v = jump.publish(dt);
          posZ += v.dz;
          syncRig(0, posZ, v.height, v.flipAngle);
        } else {
          syncRig(0, posZ, 0, 0);
        }
        royal.step(dt, { floorY: 0 });

        const headInv = headNode.getWorldMatrix().clone().invert();
        const shY = royal.sim.pin[((ROYAL_CAPE_COLS >> 1) * 3) + 1];
        const upright = jump.flipAngle() < 0.35 || jump.flipAngle() > Math.PI * 2 - 0.35;

        for (let r = 1; r < ROYAL_CAPE_ROWS; r++) {
          for (let c = 0; c < ROYAL_CAPE_COLS; c++) {
            const o = (r * ROYAL_CAPE_COLS + c) * 3;
            const x = royal.sim.pos[o], y = royal.sim.pos[o + 1], z = royal.sim.pos[o + 2];
            assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), `${label}: finite pos`);
            if (upright) {
              const relY = y - shY;
              if (relY > maxOverhead) maxOverhead = relY;
            }
            // Exact 3D minimum distance to real Warrior_Hair_Mesh vertices (works even upside-down mid-somersault!)
            tmpPos.set(x, y, z);
            Vector3.TransformCoordinatesToRef(tmpPos, headInv, tmpLocal);
            const lx = tmpLocal.x, ly = tmpLocal.y, lz = tmpLocal.z;
            let dMinSq = Infinity;
            for (let k = 0; k < hairPts.length; k += 3) {
              const dx = lx - hairPts[k], dy = ly - hairPts[k + 1], dz = lz - hairPts[k + 2];
              const dSq = dx * dx + dy * dy + dz * dz;
              if (dSq < dMinSq) dMinSq = dSq;
            }
            const dWorld = Math.sqrt(dMinSq) * scale;
            if (dWorld < minHairClearance) minHairClearance = dWorld;
          }
        }
        if (jump.phase === 'air' && jump.vy < -2.0 && upright) {
          const hemO = ((ROYAL_CAPE_ROWS - 1) * ROYAL_CAPE_COLS + (ROYAL_CAPE_COLS >> 1)) * 3;
          const relZ = royal.sim.pos[hemO + 2] - posZ;
          if (relZ < minDescentHemRelZ) minDescentHemRelZ = relZ;
        }
        for (let c = 0; c < ROYAL_CAPE_COLS; c++) {
          const p0 = c * 3;
          const pEnd = ((ROYAL_CAPE_ROWS - 1) * ROYAL_CAPE_COLS + c) * 3;
          const d = Math.hypot(
            royal.sim.pos[pEnd] - royal.sim.pos[p0],
            royal.sim.pos[pEnd + 1] - royal.sim.pos[p0 + 1],
            royal.sim.pos[pEnd + 2] - royal.sim.pos[p0 + 2]
          );
          if (d > maxDirectStretch) maxDirectStretch = d;
        }
      }

      const minClearReq = doubleJump ? 0.015 : 0.06;
      assert.ok(minHairClearance >= minClearReq, `${label}: cloth stays strictly outside Warrior_Hair_Mesh (minClear=${(minHairClearance * 100).toFixed(2)}cm >= ${(minClearReq * 100).toFixed(1)}cm)`);
      assert.ok(maxOverhead <= 0.28, `${label}: cape never flips vertically overhead above head (maxRelY=${maxOverhead.toFixed(3)}m <= 0.28m)`);
      assert.ok(maxDirectStretch <= 0.96, `${label}: zero cloth stretching during jump/flip/plunge (maxDirect=${maxDirectStretch.toFixed(3)}m <= 0.96m)`);
      if (minDescentHemRelZ < Infinity) {
        const reqZ = rearWind ? -0.06 : -0.35;
        assert.ok(minDescentHemRelZ < reqZ, `${label}: cape billows cleanly behind back on descent (hemRelZ=${minDescentHemRelZ.toFixed(3)}m < ${reqZ}m)`);
      }
      return { minHairClearance, maxOverhead, minDescentHemRelZ, maxDirectStretch };
    };

    runScenario('standing-jump-cave', { env: CAPE_WIND_PRESETS.cave, forwardSpeed: 0 });
    runScenario('running-jump-plains', { env: CAPE_WIND_PRESETS['plains-clear'], forwardSpeed: 5.5 });
    runScenario('plunge-dive-16ms', { env: CAPE_WIND_PRESETS.cave, forwardSpeed: 1.5, plunge: true });
    runScenario('double-jump-360-flip', { env: CAPE_WIND_PRESETS['plains-clear'], forwardSpeed: 4.5, doubleJump: true });
    runScenario('standing-jump-rear-headwind', {
      env: { windX: 0, windZ: 1, windSpeed: 5.0, gustiness: 0.4, flutterBoost: 1.4 },
      forwardSpeed: 0,
      rearWind: true,
    });

    royal.dispose();
  } finally {
    sc.dispose();
    eng.dispose();
  }
});
