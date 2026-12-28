import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FreeCamera, MeshBuilder, NullEngine, Scene, Vector3 } from '@babylonjs/core';
import { WebGL2ShaderProcessor } from '@babylonjs/core/Engines/WebGL/webGL2ShaderProcessors.js';
import { createWorld } from '../src/world.js';
import { prepareMapMaterials } from '../src/map-shader-cache.js';
import { cameraRenderPass } from '../src/render-variant-state.js';
import { caveFogFallback } from '../src/cave-fog-binding.js';
import { CAST_CIRCLE, createBossSkillVfx } from '../src/v03/boss-skill-vfx.js';
import { createElenaDomain } from '../src/v03/elena-domain.js';
import { ChapterElenaMagic } from '../src/v03/elena-chapter-magic.js';
import { POISON, poisonPools } from '../src/v03/poison-pool.js';
import { CAVE_BOSS } from '../src/witch-cave-layout.js';

function assertValidWebGL2Glsl(label, vert, frag) {
  assert.ok(vert && frag, `${label}: missing shader source`);
  for (const [kind, src] of [['VS', vert], ['FS', frag]]) {
    assert.ok(!/#include\b/.test(src), `${label} ${kind}: unresolved #include`);
    assert.ok(!/\bNaN\b|\bundefined\b/.test(src), `${label} ${kind}: NaN/undefined token`);
  }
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

test('boss-skill-vfx: WebGL2 ES300 shader assembly, cave floor terrain alignment, lifecycle & 0 DC idle', async () => {
  const src = readFileSync(new URL('../src/v03/boss-skill-vfx.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /vfx-review/, 'production runtime module must never import from src/vfx-review/');

  const engine = new NullEngine();
  engine._webGLVersion = 2;
  engine._getShaderProcessor = () => new WebGL2ShaderProcessor();
  engine.getCaps().instancedArrays = true;
  engine.createCanvas = (w, h) => ({ width: w, height: h, getContext: () => ({ fillRect() {}, strokeRect() {}, fillText() {}, clearRect() {}, save() {}, restore() {}, createRadialGradient: () => ({ addColorStop() {} }), beginPath() {}, arc() {}, fill() {} }) });
  const world = createWorld(engine, { cave: true, gameplayV03: true, touchDevice: true });
  // NullEngine leaves RawTexture._texture.isReady=false unless marked ready (real WebGL uploads synchronously)
  if (world.caveFog?.texture?._texture) world.caveFog.texture._texture.isReady = true;
  const fogFallback = caveFogFallback(world.scene);
  if (fogFallback?._texture) fogFallback._texture.isReady = true;
  try {
    const floorH = CAVE_BOSS.height; // 6.0m cave boss floor
    const vfx = createBossSkillVfx({ scene: world.scene, ground: () => floorH, prepare: false });
    assert.equal(vfx.ready, true);
    assert.equal(vfx.active, false);
    assert.equal(vfx.inspect().activeDC, 0, 'idle bossSkillVfx uses 0 draw calls');

    // Assemble & validate all 6 unique WebGL2 shaders through Babylon's shader processor
    const pass = cameraRenderPass(world.scene);
    assert.equal(vfx.warmupMeshes.length, 6, '6 unique shader programs (arc, beam, seal, column, particles, ribbons)');
    for (const m of vfx.warmupMeshes) {
      await prepareMapMaterials([m], { instances: false });
      const eff = m.subMeshes[0]._getDrawWrapper(pass, false)?.effect ?? m.material.getEffect();
      assertValidWebGL2Glsl(`v03-bs:${m.name}`, eff?.vertexSourceCode, eff?.fragmentSourceCode);
      assert.match(eff.fragmentSourceCode, /caveFogHidesInk/, `${m.name} carries cave fog clipping`);
    }

    // Exercise every boss/monster skill trigger + steel sparks at elevated cave floor (y = 6.0)
    const origin = new Vector3(CAVE_BOSS.x, floorH, CAVE_BOSS.z);
    const muzzle = new Vector3(CAVE_BOSS.x, floorH + 1.65, CAVE_BOSS.z);
    vfx.elenaDeathRay(muzzle, 0, true, { casterPos: origin, length: 9.2 });
    const groundSeal = world.scene.getMeshByName('v03-bs-seal-1');
    assert.ok(groundSeal && groundSeal.isEnabled(false), 'ground rune seal enabled on Death Ray');
    assert.ok(Math.abs(groundSeal.position.y - (floorH + 0.055)) < 1e-3, `ground rune seal sits on elevated floor (${groundSeal.position.y} vs ${floorH + 0.055})`);

    vfx.witchInfernalHands(origin, 2.5);
    vfx.witchSummonRift(origin);
    vfx.witchDomainMirror(origin, 0.2);
    vfx.bearGroundSlam(origin);
    vfx.bearSpinCyclone(origin, 0.4);
    vfx.bearFistShock(origin, 0.4);
    vfx.wolfClawLunge(origin, 0.5, 1.0);
    vfx.wolfFangBite(origin, 0.5, 1.0);
    vfx.wolfHowlWave(origin, muzzle, 1.0);
    vfx.boarChargeImpact(origin, 0.5);
    vfx.hobgoblinClubSlam(origin, 0.5);
    vfx.hobgoblinSweep(origin, 0.5);
    vfx.ghoulCleaverCurse(origin, 0.5);
    vfx.goblinSlash(origin, 0.5);
    vfx.shamanPoisonLaunch(muzzle, origin);
    vfx.poisonMireSkill(origin, 1.8, 'shaman', { dur: 1.5 });
    vfx.swordParrySparks(muzzle, { clash: true, broken: true });
    vfx.emitSteelSparks(muzzle, { count: 14, speedMul: 1.1, gold: false });
    vfx.wrestleBurst(origin);

    vfx.update(0.05);
    assert.ok(vfx.inspect().activeDC > 0, 'active skills render while alive');
    assert.ok(vfx.inspect().activeParticles > 0, 'particles active after burst');

    // Advance past longest duration -> returns to 0 active draw calls cleanly
    for (let i = 0; i < 40; i++) vfx.update(0.1);
    assert.equal(vfx.active, false);
    assert.equal(vfx.inspect().activeDC, 0, 'all slots disable back to 0 DC after expiry');

    // Reset immediately clears mid-effect
    vfx.bearGroundSlam(origin);
    vfx.update(0.05);
    assert.ok(vfx.inspect().activeDC > 0);
    vfx.reset();
    assert.equal(vfx.active, false);
    assert.equal(vfx.inspect().activeDC, 0);

    const meshCountBeforeDispose = world.scene.meshes.length;
    vfx.dispose();
    assert.ok(world.scene.meshes.length < meshCountBeforeDispose, 'dispose releases owned meshes');
  } finally {
    engine.dispose();
  }
});

test('Elena 2P domain allowlist preserves v03-attack-cues and v03-bs-* skill VFX while hiding cave props', () => {
  const engine = new NullEngine();
  const world = createWorld(engine, { cave: true, gameplayV03: true, touchDevice: false });
  const domain = createElenaDomain(world, { ios: false, touch: false, doc: null });
  const vfx = createBossSkillVfx({ scene: world.scene, ground: () => CAVE_BOSS.height, prepare: false });
  try {
    const attackCueMesh = MeshBuilder.CreateBox('v03-attack-cues', { size: 1 }, world.scene);
    const caveClutter = MeshBuilder.CreateBox('cave-workbench-prop', { size: 1 }, world.scene);
    const origin = new Vector3(CAVE_BOSS.x, CAVE_BOSS.height, CAVE_BOSS.z);
    vfx.witchDomainMirror(origin, 0);
    vfx.update(0.05);

    domain.expand(origin);
    const player = { position: new Vector3(CAVE_BOSS.x, CAVE_BOSS.height, CAVE_BOSS.z + 6) };
    const boss = { actor: { position: origin }, brain: { hp: 1000, maxHp: 1000 } };
    for (let i = 0; i < 25; i++) domain.update(0.1, { player, boss });

    assert.equal(world.elenaDomainActive, true);
    assert.equal(attackCueMesh.isEnabled(), true, 'v03-attack-cues stays visible in Elena 2P domain');
    assert.equal(world.scene.getMeshByName('v03-bs-seal-0')?.isEnabled(), true, 'v03-bs-* skill VFX stays visible in Elena 2P domain');
    assert.equal(caveClutter.isEnabled(), false, 'unrelated cave clutter stays hidden in Elena 2P domain');
    domain.dispose();
    vfx.dispose();
  } finally {
    engine.dispose();
  }
});

test('ChapterElenaMagic delegates to Style A bossSkillVfx while preserving poison DoT & hands capture timing', () => {
  const engine = new NullEngine();
  const world = createWorld(engine, { cave: true, gameplayV03: true, touchDevice: false });
  const vfx = createBossSkillVfx({ scene: world.scene, ground: () => CAVE_BOSS.height, prepare: false });
  world.v03 = { bossSkillVfx: vfx };
  const magic = new ChapterElenaMagic(world, true);
  try {
    const origin = new Vector3(CAVE_BOSS.x, CAVE_BOSS.height, CAVE_BOSS.z);
    const target = new Vector3(CAVE_BOSS.x, CAVE_BOSS.height, CAVE_BOSS.z + 4);
    const player = { position: target.clone() };
    const hits = [];
    const owner = {
      active: true, phase: 2, reviewMode: false, playerAlive: true, playerHp: 120, storyHold: null,
      externalHold: 0, actor: { position: origin, rotation: { y: 0 } },
      brain: { hp: 1000, mode: 'attack', impacted: false, serial: 7, castWarningDuration: 1.0, castWarningElapsed: 0.2 },
      combat: { grabOwner: null, defense: 0 },
      receiveBossHit(h) { hits.push(h); },
      onPlayerHit(d, o) { hits.push({ d, ...o }); },
      hitPlayer(d, s, o) { hits.push({ d, ...o }); },
    };

    // Cast aura delegates to pro VFX (legacy tube aura disabled)
    magic.advance(0.1, owner, player);
    assert.equal(magic.view.castAura.isEnabled(), false, 'legacy castAura stays disabled when pro VFX is ready');
    assert.ok(vfx.active, 'pro cast aura spawned');

    // Poison cloud delegates visuals while preserving exact DoT tick timing
    magic.aim(1, 'ring', origin, target, { magic: 'poison', targetRadius: 2.5, seconds: 3 });
    magic.pulse(owner, player, null, null, { magic: 'poison', damage: 15, seconds: 3 });
    assert.equal(magic.view.poison.isEnabled(), false, 'legacy 28-layer poison haze stays disabled');
    magic.advance(1.05, owner, player);
    assert.equal(magic.poisonDue, true, 'poison DoT tick still triggers on schedule');

    // Infernal hands delegates visuals while preserving grab sink timer
    magic.aim(2, 'ring', origin, target, { magic: 'hands', targetRadius: 2.6 });
    magic.pulse(owner, player, null, null, { magic: 'hands', damage: 40 });
    assert.equal(magic.view.hands.isEnabled(), false, 'legacy 17-cylinder hands stay disabled');
    assert.equal(magic.handsActive, true);
    assert.equal(magic.caught, player);
    magic.advance(0.7, owner, player);
    assert.equal(magic.caught, null, 'grab resolves & releases cleanly after sink duration');

    magic.dispose();
    vfx.dispose();
  } finally {
    engine.dispose();
  }
});

test('poisonPools supports hideVisual mode (0 legacy draw calls) while keeping DoT damage active', () => {
  const engine = new NullEngine();
  const world = createWorld(engine, { cave: true, gameplayV03: true, touchDevice: false });
  const pools = poisonPools(world.scene).retain();
  try {
    const ticks = [];
    const owner = { active: true, corpseGone: false, brain: { hp: 100 }, poisonPlayer: dmg => ticks.push(dmg) };
    const slot = pools.spawn(owner, 2, 0, 2, { hideVisual: true });
    assert.equal(slot.disc.isVisible, false, 'legacy flat disc hidden when Style A mire renders');
    assert.equal(slot.running, false, 'legacy 70-particle vapour stopped when Style A mire renders');
    const player = { position: new Vector3(2.2, 0, 2.1) };
    pools.update(POISON.tick, player);
    assert.deepEqual(ticks, [POISON.damage], 'DoT damage still ticks identically');
    pools.unuse();
  } finally {
    engine.dispose();
  }
});

test('village-doppelganger uses Style A calligraphic sparks and valid guard flashes (0 CreateBox cubes)', () => {
  const dopSrc = readFileSync(new URL('../src/v03/village-doppelganger.js', import.meta.url), 'utf8');
  assert.doesNotMatch(dopSrc, /v03-dop-spark-/, 'removed legacy 24-box spark pool');
  assert.doesNotMatch(dopSrc, /flashPoint\?\.\(\s*['"]block['"]/, 'no invalid block flash kind passed to hit-marks');
  assert.match(dopSrc, /emitSteelSparks/, 'routes steel sparks through unified 1-DC Style A particle pool');
  assert.match(dopSrc, /swordParrySparks/, 'routes parry/clash bursts through unified Style A parry sparks');
});

test('a ground circle lies on a sloping, uneven floor: no part of it sinks', () => {
  const engine = new NullEngine(), scene = new Scene(engine);
  try {
    const H = (x, z) => 6 + x * 0.12 - z * 0.07 + 0.03 * Math.sin(x * 1.7) * Math.cos(z * 1.3);
    const vfx = createBossSkillVfx({ scene, ground: H, prepare: false });
    const at = new Vector3(3, H(3, -2), -2);
    vfx.elenaDeathRay(at.add(new Vector3(0, 1.65, 0)), 0.6, true, { casterPos: at, length: 9.2 });
    const laid = scene.meshes.filter(m => m.name.startsWith('v03-bs-seal-') && m.isEnabled(false) && m.rotation.x === 0);
    assert.ok(laid.length >= 1);
    for (let step = 0; step < 3; step++) {
      for (const m of laid) {
        const world = m.computeWorldMatrix(true);
        for (let i = 0; i < 24; i++) for (const d of [0.3, 0.6, 0.95]) {
          const a = (i / 24) * Math.PI * 2, p = Vector3.TransformCoordinates(new Vector3(Math.cos(a) * d, 0, Math.sin(a) * d), world);
          const gap = p.y - H(p.x, p.z);
          assert.ok(gap > 0 && gap < 0.35, `${m.name} is ${gap.toFixed(3)} m off the floor`);
        }
      }
      vfx.update(0.1);
    }
    vfx.dispose();
  } finally { scene.dispose(); engine.dispose(); }
});

// User, 2026-12-28: the circle that opens before the witch stood in her body, and her ray had no circle to come out of (it was
// there, 1.45 m before her middle: inside her).
test('the circle of a cast stands clear before her, and the ray leaves from its middle', () => {
  const scene = new Scene(new NullEngine());
  const vfx = createBossSkillVfx({ scene, ground: () => 0, prepare: false });
  const upright = () => scene.meshes.filter(m => m.name.startsWith('v03-bs-seal-') && m.isEnabled(false) && Math.abs(m.rotation.x) > 1);
  const FINGERS = 4.55, at = new Vector3(3, 0, -2), yaw = 0.7, fx = Math.sin(yaw), fz = Math.cos(yaw);
  const ahead = m => (m.position.x - at.x) * fx + (m.position.z - at.z) * fz;
  vfx.elenaCastAura(at, true, yaw, { dur: 1 });
  assert.equal(upright().length, 0, 'a spell that is no ray leaves her body free');
  vfx.reset();
  vfx.elenaCastAura(at, true, yaw, { dur: 1, ray: true });
  assert.equal(upright().length, 1);
  const [cast] = upright();
  assert.ok(ahead(cast) > FINGERS, `${ahead(cast).toFixed(2)} m before her`);
  assert.ok(!scene.meshes.some(m => m.name.startsWith('v03-bs-column-') && m.isEnabled(false)), 'no wall of runes round her');
  assert.ok(cast.position.y - cast.scaling.x > 0.2, 'over the floor');
  const opened = cast.position.clone();
  vfx.reset();
  const hand = new Vector3(at.x + fx * 3.6, 3.4, at.z + fz * 3.6);
  vfx.elenaDeathRay(at.add(new Vector3(0, 1.65, 0)), yaw, true, { casterPos: at, length: 14, radius: 0.75, hand });
  const [mouth] = upright(), beam = scene.meshes.find(m => m.name.startsWith('v03-bs-beam-') && m.isEnabled(false));
  assert.ok(ahead(mouth) > FINGERS);
  assert.ok(Vector3.Distance(mouth.position, beam.position) < 0.1, 'out of the middle of the circle');
  assert.ok(Vector3.Distance(mouth.position, opened) < 1e-6, 'the same circle the cast opened');
  // It comes down to where a person stands: at 7 m its lower edge is under the top of her head.
  const y7 = beam.position.y - Math.tan(beam.rotation.x) * (7 - ahead(beam)) - 0.75;
  assert.ok(beam.rotation.x > 0 && y7 < 1.6, `lower edge ${y7.toFixed(2)} m over the floor at 7 m`);
  // A wall three metres before her: the circle keeps before the wall.
  vfx.reset();
  vfx.elenaDeathRay(at.add(new Vector3(0, 1.65, 0)), yaw, true, { casterPos: at, length: 3 });
  assert.ok(ahead(upright()[0]) < 3);
  // Met by a blade 8 m before her it ends there and goes by on both sides; no ring opens on the floor behind.
  vfx.reset();
  const stop = new Vector3(at.x + fx * 8, 1.33, at.z + fz * 8);
  vfx.elenaDeathRay(at.add(new Vector3(0, 1.65, 0)), yaw, true, { casterPos: at, length: 14, radius: 0.75, hand, stop });
  const short = scene.meshes.find(m => m.name.startsWith('v03-bs-beam-') && m.isEnabled(false)), length = short.material.getEffect ? short.material._floats.uLength : 0;
  const end = new Vector3(short.position.x + fx * Math.cos(short.rotation.x) * length, short.position.y - Math.sin(short.rotation.x) * length, short.position.z + fz * Math.cos(short.rotation.x) * length);
  assert.ok(Vector3.Distance(end, stop) < 0.12, `ends ${Vector3.Distance(end, stop).toFixed(2)} m from the blade`);
  assert.equal(scene.meshes.filter(m => m.name.startsWith('v03-bs-seal-') && m.isEnabled(false)).length, 2, 'the circle under her and the one it leaves');
  vfx.dispose();
});
// User, 2026-12-28: "이거 발사할 때 마법진 사라짐. 발사 도중에도 마법진 유지되어야 함".
test('the circle stands whole from the cast until the ray has burnt out, and is never seen edge-on', () => {
  const scene = new Scene(new NullEngine()), camera = new FreeCamera('eye', new Vector3(10, 3, 0), scene);
  camera.getViewMatrix(true);
  const vfx = createBossSkillVfx({ scene, ground: () => 0, prepare: false }), at = new Vector3(0, 0, 0);
  const shown = (kind) => scene.meshes.filter(m => m.name.startsWith(kind) && m.isEnabled(false));
  const upright = () => shown('v03-bs-seal-').filter(m => Math.abs(m.rotation.x) > 1), whole = m => { const p = m.material._floats.uProgress; return p >= 0.09 && p <= 0.74; };
  const run = (seconds, each = () => {}) => { for (let t = 0; t < seconds; t += 1 / 60) { vfx.update(1 / 60); each(t); } };
  // Cast straight ahead, seen from the side.
  vfx.elenaCastAura(at, true, 0, { dur: 1.45, ray: true });
  run(1.4);
  assert.equal(upright().length, 1); assert.ok(whole(upright()[0]), 'still whole as the ray leaves');
  const facing = m => { const x = 10 - m.position.x, z = 0 - m.position.z; return Math.abs(Math.sin(m.rotation.y) * x + Math.cos(m.rotation.y) * z) / Math.hypot(x, z); };
  assert.ok(facing(upright()[0]) > 0.5, 'half its width is seen: ' + facing(upright()[0]).toFixed(2));
  vfx.elenaDeathRay(new Vector3(0, 1.65, 0), 0, true, { casterPos: at, length: 14, radius: 0.75 });
  let burning = 0;
  run(1.2, () => { if (!shown('v03-bs-beam-').length) return; burning++; assert.equal(upright().length, 1); assert.ok(whole(upright()[0])); assert.ok(shown('v03-bs-seal-').some(m => Math.abs(m.rotation.x) < 1 && m.scaling.x === 4.4 && whole(m)), 'and the one under her'); assert.ok(facing(upright()[0]) > 0.5); });
  assert.ok(burning > 30);
  vfx.dispose();
});
test('the circle opens the way she casts, not the way she stood before she turned', () => {
  const src = readFileSync(new URL('../src/v03/elena-chapter-magic.js', import.meta.url), 'utf8');
  assert.match(src, /aimed\?Math\.atan2\(aimed\.x,aimed\.z\):owner\.actor\.rotation/);
  assert.match(src, /hand:owner\.phase===2\?owner\.nodes/);
});
