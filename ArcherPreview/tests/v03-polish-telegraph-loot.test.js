import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {NullEngine,Scene,ArcRotateCamera,Vector3,HemisphericLight,MeshBuilder,StandardMaterial} from '@babylonjs/core';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {TerrainHeightField} from '../src/terrain.js';
import {GoldLoot} from '../src/gold-loot.js';
import {createGoldLootView} from '../src/gold-loot-view.js';
import {createItemDropView} from '../src/item-drop-view.js';
import {createDropLooks} from '../src/v03/drop-looks.js';
import {createTownEconomy} from '../src/v03/town-economy.js';
import {createTownTreasure,PICKUP_RADIUS,MAGNET_RADIUS} from '../src/v03/town-treasure.js';
import {CHAPTER_POINTS} from '../src/chapter-quest-points.js';
import {NPCS} from '../src/v03/data/chapter1.js';
import {createDialogue} from '../src/v03/dialogue.js';
import {portraitFor} from '../src/v03/portraits.js';
import {
  SHAPE_CIRCLE,
  SHAPE_CONE,
  SHAPE_RECT,
  classifyFoeTelegraph,
  createAttackTelegraph,
  plainGround,
  pointInTelegraph,
  syncFoeTelegraphZone,
} from '../src/v03/attack-telegraph-fx.js';
import {WolfV02Telegraph} from '../src/wolf-v02-telegraph.js';
import {WolfV02RunRamLayer} from '../src/wolf-v02-run-ram.js';

const tick = () => new Promise(r => setTimeout(r, 0));

test('treasure chest prompt uses unified .v03-prompt structure with keycap, tier, and touch adaptation', () => {
  const {document} = parseHTML('<main></main>');
  const root = document.querySelector('main');
  const point = CHAPTER_POINTS.find(p => p.treasure && p.map === 'great-plains' && p.tier === 2);
  assert.ok(point);
  const world = {mapId: 'great-plains', v03: {playing: true}};
  const storage = {getItem: () => null, setItem() {}};
  const economy = createTownEconomy(new GoldLoot({storage}));
  const props = {
    stats: {modelFailures: 0},
    load: async () => true,
    update() {},
    animate() {},
    isReady: () => true,
    openChest() {},
    release() {},
    dispose() {},
  };
  let pos = {x: point.x, y: 0, z: point.z};
  const view = createTownTreasure({
    root, world, economy, props, player: () => pos, canInteract: () => true, sound() {},
    makeDrops: () => ({ready: () => true, sync() {}, clear() {}, dispose() {}}),
  });
  try {
    // Load and tick until prompt shows
    view.tick(0.3);
    return Promise.resolve().then(() => {
      view.tick(0.3);
      const btn = root.querySelector('.mf-treasure-prompt');
      assert.ok(btn, 'prompt button mounted');
      assert.ok(btn.classList.contains('v03-prompt'), 'inherits unified .v03-prompt class');
      assert.ok(btn.classList.contains('is-in'));
      assert.equal(btn.hidden, false);
      assert.equal(btn.dataset.tier, '2');
      assert.equal(btn.querySelector('.v03-prompt-key').textContent, 'E');
      assert.equal(btn.querySelector('.v03-prompt-key').hidden, false);
      assert.ok(btn.querySelector('.v03-prompt-name').textContent.includes('2'));
      assert.ok(btn.querySelector('.v03-prompt-action').textContent.length > 0);
      assert.equal(btn.querySelector('.v03-prompt-mark').textContent, '◆');

      // Touch input hides the PC keycap cleanly
      root.dataset.hudInput = 'touch';
      view.tick(0.3);
      assert.equal(btn.querySelector('.v03-prompt-key').hidden, true);
    });
  } finally {
    setTimeout(() => view.dispose(), 0);
  }
});

test('RPG attack telegraph classifies rect charge, cone cleave, and circle AOE/ranged, wraps terrain, hides legacy ring, and cleans up', async t => {
  const engine = new NullEngine(), scene = new Scene(engine);
  caveFogFallback(scene).getInternalTexture().isReady = true;
  const terrain = new TerrainHeightField({height: (x, z) => 0.4 + x * 0.05});
  let clockMs = 1000;
  const ringStub = () => ({isVisible: true});

  const wolfCharge = {
    active: true, kind: 'wolf', radius: 0.9, actor: {position: new Vector3(2, 0.5, 0), rotation: {y: 0.4}},
    ring: ringStub(),
    brain: {hp: 100, mode: 'idle', stagger: 0, serial: 1, lastDistance: 6, chargeWindup: {seconds: 0.55, pending: {elapsed: 0.275}}},
  };
  const bearSpin = {
    active: true, kind: 'bear', radius: 1.2, actor: {position: new Vector3(-2, 0.3, 1), rotation: {y: 0}},
    ring: ringStub(),
    motionSpec: () => ({kind: 'spin', impact: 0.5}),
    attackRange: () => 2.8,
    brain: {hp: 500, mode: 'attack', state: 'Skill_01', impacted: false, stagger: 0, serial: 2, time: 0.4, durations: {Skill_01: 1.6}},
  };
  const goblinSlash = {
    active: true, kind: 'goblin-warrior', radius: 0.4, actor: {position: new Vector3(0, 0.4, 3), rotation: {y: 1.1}},
    ring: ringStub(),
    attackRange: () => 1.8,
    brain: {hp: 90, mode: 'attack', state: 'Attack', impacted: false, stagger: 0, serial: 3, elapsed: 0.25, profile: {windup: 0.5, reach: 1.8}},
  };
  const shamanRanged = {
    active: true, kind: 'goblin-shaman', radius: 0.4, actor: {position: new Vector3(4, 0.6, 2), rotation: {y: 0}},
    aim: new Vector3(1, 0.45, 2), flying: true, profile: {missile: 'ember'},
    ring: ringStub(),
    brain: {hp: 80, mode: 'attack', impacted: true, stagger: 0, serial: 4},
  };

  const out = {};
  assert.equal(classifyFoeTelegraph(wolfCharge, out), true);
  assert.equal(out.shape, SHAPE_RECT);
  assert.ok(out.progress > 0.45 && out.progress < 0.55);

  assert.equal(classifyFoeTelegraph(bearSpin, out), true);
  assert.equal(out.shape, SHAPE_CIRCLE);
  assert.ok(out.radius >= 2.8);

  assert.equal(classifyFoeTelegraph(goblinSlash, out), true);
  assert.equal(out.shape, SHAPE_CONE);

  assert.equal(classifyFoeTelegraph(shamanRanged, out), true);
  assert.equal(out.shape, SHAPE_CIRCLE);
  assert.equal(out.cx, 1);

  const beforeMeshes = scene.meshes.length;
  const beforeMats = scene.materials.length;
  let list = [wolfCharge, bearSpin, goblinSlash, shamanRanged];
  const telegraph = createAttackTelegraph({
    scene,
    encounters: () => list,
    ground: (x, z) => terrain.heightAt(x, z),
    now: () => clockMs,
  });
  t.after(() => { telegraph.dispose(); scene.dispose(); engine.dispose(); });
  await telegraph.preparation;

  telegraph.update();
  assert.equal(telegraph.live, 4);
  assert.equal(telegraph.mesh.isEnabled(), true);
  assert.equal(wolfCharge.ring.isVisible, false, 'legacy single-line ring hidden while RPG telegraph renders');
  assert.equal(bearSpin.ring.isVisible, false);

  // Verify vertices conform to terrain height + 0.045
  const posData = telegraph.mesh.getVerticesData('position');
  for (let i = 0; i < 49; i++) {
    const x = posData[i * 3], y = posData[i * 3 + 1], z = posData[i * 3 + 2];
    assert.ok(Math.abs(y - (terrain.heightAt(x, z) + 0.045)) < 1e-4, 'vertex wraps terrain height');
  }

  // Impact flash triggers when a high-progress attack completes cleanly
  goblinSlash.brain.elapsed = 0.48;
  clockMs += 16;
  telegraph.update();
  goblinSlash.brain.impacted = true;
  clockMs += 16;
  telegraph.update();
  assert.ok(telegraph.inspect().slots.some(s => s.flashing), 'impact triggers brief flash fade');

  // Empty encounters & reset disables draw completely
  list = [];
  telegraph.reset();
  assert.equal(telegraph.live, 0);
  assert.equal(telegraph.mesh.isEnabled(), false);

  telegraph.dispose();
  assert.equal(scene.meshes.length, beforeMeshes);
  assert.equal(scene.materials.length, beforeMats);
});

test('item and gold drops spawn terrain-grounded contact shadows and release all resources cleanly', async t => {
  const engine = new NullEngine(), scene = new Scene(engine);
  const camera = new ArcRotateCamera('c', 0, 1, 10, Vector3.Zero(), scene);
  caveFogFallback(scene).getInternalTexture().isReady = true;
  new HemisphericLight('l', Vector3.Up(), scene);
  const terrain = new TerrainHeightField({height: () => 0.75});
  const world = {scene, camera, terrain, lighting: {direction: Vector3.Up(), shadowsActive: false, registerMeshes() {}}, prefetchResources: async () => {}};

  const beforeCount = () => [scene.meshes.length, scene.materials.length, scene.geometries.length, scene.transformNodes.length].join('/');
  const baseline = beforeCount();

  const looks = createDropLooks(scene);
  const view = createItemDropView(world, {baseUrl: new URL('https://test/assets/quest-props.json'), readManifest: async () => ({assets: {}}), loadContainer: async () => null, looks});
  await view.prepareEffects();
  const itemDrop = {id: 'chest:shadow1', mapId: 'great-plains', model: 'clue-satchel', rewards: {'wolf-pelt': 1}, origin: {x: 1, y: 0.75, z: 2}, position: {x: 2, y: 0.75, z: 2}, effectEnabled: false};
  for (let i = 0; i < 40; i++) view.sync([itemDrop], 0.05);

  const shadow = scene.getMeshByName('item-drop-shadow-chest:shadow1');
  assert.ok(shadow, 'contact shadow created for dropped item');
  assert.ok(Math.abs(shadow.position.y - 0.772) < 1e-4, 'shadow sits on terrain height + lift');
  assert.equal(shadow.isEnabled(), true);

  view.clear();
  view.dispose();
  await tick();
  assert.equal(beforeCount(), baseline, 'item drop shadow leaves zero leaked resources');

  // Gold contact shadow when contactShadow: true
  const prevDoc = globalThis.document;
  const {document} = parseHTML('<div id="g"></div>');
  globalThis.document = document;
  try {
    const gView = createGoldLootView(scene, document.getElementById('g'), {contactShadow: true, groundAt: (x, z) => terrain.heightAt(x, z)});
    await gView.prepare({frame: async () => {}});
    gView.sync([{id: 1, amount: 10, position: {x: 3, y: 0.79, z: 1}, age: 0.8}]);
    const gShadow = scene.getMeshByName('gold-drop-shadow-1');
    assert.ok(gShadow, 'gold contact shadow created');
    assert.ok(Math.abs(gShadow.position.y - 0.772) < 1e-4);
    gView.dispose();
  } finally {
    if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
  }
  await tick();
  assert.equal(beforeCount(), baseline, 'gold drop shadow leaves zero leaked resources');
  scene.dispose();
  engine.dispose();
});

test('item drops and gold coins magnetize smoothly within radius while respecting walls and out-of-range bounds', () => {
  // 1) GoldLoot magnet: pulls at 2.6m (< 3.2m), ignores 4.0m (> 3.2m) and blocked walls
  const gold = new GoldLoot();
  const near = gold.drop('goblin', {x: 2.6, y: 0, z: 0}, {canLand: () => false});
  const far = gold.drop('bear', {x: 4.5, y: 0, z: 0}, {canLand: () => false});
  gold.update(0.6, {x: 10, z: 0}); // age both past 0.6s while player is away
  assert.equal(gold.balance, 0);

  // Blocked by wall: does not move or collect
  const startX = near.position.x;
  gold.update(0.1, {x: 0, z: 0}, true, () => false);
  assert.equal(near.position.x, startX);

  // Open sight: pulls in over frames and collects; far drop stays untouched
  let collected = 0;
  for (let i = 0; i < 40; i++) collected += gold.update(0.05, {x: 0, z: 0}).length;
  assert.equal(collected, 1);
  assert.equal(gold.balance, 10);
  assert.equal(gold.drops.length, 1);
  assert.equal(gold.drops[0], far);
  assert.equal(far.position.x, 4.5);

  // 2) TownTreasure item drop magnet: pulls item at 2.9m (< MAGNET_RADIUS) while preserving saved drop position until collected
  const {document} = parseHTML('<main></main>');
  const root = document.querySelector('main');
  const values = new Map();
  const storage = {getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v)};
  const economy = createTownEconomy(new GoldLoot({storage}));
  const dropRow = {id: 'foe:mag:0', mapId: 'great-plains', model: 'clue-satchel', origin: {x: 2.9, y: 0, z: 0}, position: {x: 2.9, y: 0, z: 0}, rewards: {'wolf-pelt': 1}};
  const farRow = {id: 'foe:far:0', mapId: 'great-plains', model: 'clue-satchel', origin: {x: 6.0, y: 0, z: 0}, position: {x: 6.0, y: 0, z: 0}, rewards: {'wolf-bone': 1}};
  assert.ok(economy.scatter([dropRow, farRow]));
  assert.ok(MAGNET_RADIUS > PICKUP_RADIUS);

  let lastMagnets = null;
  const world = {mapId: 'great-plains', v03: {playing: true}};
  const treasure = createTownTreasure({
    root, world, economy, player: () => ({x: 0, y: 0, z: 0}), canInteract: () => true, sound() {},
    fieldChestsEnabled: false,
    props: {stats: {modelFailures: 0}, release() {}, dispose() {}},
    makeDrops: () => ({ready: () => true, sync(_d, _dt, m) { lastMagnets = m; }, clear() {}, dispose() {}}),
  });
  try {
    treasure.tick(0.05); // initializes drop visual on map entry
    treasure.tick(0.05); // settled drop begins magnetizing toward player
    assert.ok(lastMagnets?.has('foe:mag:0'), 'near drop begins magnetizing');
    assert.ok(lastMagnets.get('foe:mag:0').x < 2.9, 'magnet coordinates advance toward player');
    assert.equal(lastMagnets?.has('foe:far:0'), false, 'far drop stays stationary');
    assert.equal(economy.state.drops.find(d => d.id === 'foe:mag:0').position.x, 2.9, 'saved drop coordinates stay immutable mid-flight');

    for (let i = 0; i < 30; i++) treasure.tick(0.05);
    assert.equal(economy.state.bag['wolf-pelt'], 1, 'magnetized item is collected into bag');
    assert.equal(economy.state.bag['wolf-bone'], undefined, 'out-of-range item remains uncollected');
  } finally {
    treasure.dispose();
  }
});

test('village arrival prioritizes gate scout Jeffrey first and dialogue.warm() reveals portrait immediately with zero pop-in delay', async () => {
  const villageNpcs = NPCS.filter(n => n.map === 'village').map(n => n.id);
  assert.equal(villageNpcs[0], 'youth', 'Jeffrey at the village gate must load first before distant plaza NPCs');
  assert.equal(villageNpcs[1], 'innkeeper', 'Innkeeper (M01 step 2) loads second');

  const {document} = parseHTML('<!doctype html><html><body></body></html>');
  // Simulate a real browser HTMLImageElement.prototype.decode() so new view.Image() uses async decode
  let resolveDecode;
  const decodeCalls = [];
  const imgProto = Object.getPrototypeOf(document.createElement('img'));
  const prevDecode = Object.getOwnPropertyDescriptor(imgProto, 'decode');
  imgProto.decode = function fakeDecode() {
    decodeCalls.push(this.getAttribute('src') || this.src);
    return new Promise(r => { resolveDecode = r; });
  };

  const dlg = createDialogue({doc: document, portraitFor, later: fn => { fn(); return () => {}; }});
  try {
    const jeffreyArt = portraitFor('제프리');
    assert.ok(jeffreyArt);
    // Warm behind the arrival cover before dialogue starts
    const warmTask = dlg.warm([jeffreyArt]);
    assert.ok(warmTask, 'warm() returns a Promise when async decode is pending');
    assert.equal(decodeCalls.length, 1);
    assert.equal(decodeCalls[0], jeffreyArt);
    resolveDecode();
    await warmTask;

    // Subsequent warm() for already-decoded art does zero extra work
    assert.equal(dlg.warm([jeffreyArt]), null);

    // Opening dialogue now shows Jeffrey's portrait synchronously on frame 0 without hiding
    void dlg.play([{who: '제프리', text: '누나, 오랜만이에요!'}]);
    const img = document.querySelector('.v03-dialogue-portrait');
    assert.equal(img.hidden, false, 'pre-warmed portrait must be visible immediately on first dialogue frame');
    assert.equal(img.getAttribute('src'), jeffreyArt);
    assert.equal(decodeCalls.length, 1, 'no redundant second decode fetch on dialogue open');
  } finally {
    dlg.dispose();
    if (prevDecode) Object.defineProperty(imgProto, 'decode', prevDecode);
    else delete imgProto.decode;
  }
});

test('wolf-v02-clip-names stays in exact lockstep with wolf-v02-authored-clips and map-shader-cache expands to 64', async () => {
  const {WOLF_V02_ACTIVE_CLIP_NAMES} = await import('../src/wolf-v02-clip-names.js');
  const {WOLF_V02_ACTIVE_CLIPS} = await import('../src/wolf-v02-authored-clips.js');
  const {MAP_SHADER_CACHE_LIMIT} = await import('../src/map-shader-cache.js');
  const {ACTOR_SOURCE_CACHE_BUDGETS} = await import('../src/actor-source-cache.js');
  assert.deepEqual([...WOLF_V02_ACTIVE_CLIP_NAMES], WOLF_V02_ACTIVE_CLIPS.map(c => c.name));
  assert.equal(MAP_SHADER_CACHE_LIMIT, 128);
  assert.equal(ACTOR_SOURCE_CACHE_BUDGETS.touch, 64);
});

test('0.3 telegraph hit geometry matches cone/rect/circle, suppresses legacy rings, and keeps charge lane locked across serial transition', () => {
  // 1) Cone geometry: inside front cone hits; side/behind inside same circle radius misses
  const cone = {active: true, shape: SHAPE_CONE, cx: 0, cz: 0, yaw: 0, radius: 3.0, halfAngle: 0.98};
  assert.equal(pointInTelegraph(cone, 0, 2.5, 0.08), true, 'front inside cone must hit');
  assert.equal(pointInTelegraph(cone, 1.4, 2.0, 0.08), true, 'angled inside cone must hit');
  assert.equal(pointInTelegraph(cone, 2.0, 0, 0.08), false, 'flank outside cone (within circular radius) must miss');
  assert.equal(pointInTelegraph(cone, 0, -1.5, 0.08), false, 'behind foe outside cone must miss');
  assert.equal(pointInTelegraph(cone, 0, 3.4, 0.08), false, 'beyond cone reach must miss');

  // 2) Straight charge lane geometry: inside lane hits, sidestep outside width misses
  const rect = {active: true, shape: SHAPE_RECT, cx: 0, cz: 0, yaw: Math.PI / 2, width: 1.8, length: 6.0, startOffset: -0.2};
  assert.equal(pointInTelegraph(rect, 3.0, 0.5, 0.08), true, 'inside straight lane must hit');
  assert.equal(pointInTelegraph(rect, 3.0, 1.4, 0.08), false, 'sidestep outside straight lane must miss');
  assert.equal(pointInTelegraph(rect, -1.0, 0, 0.08), false, 'behind charge start must miss');

  // 3) Circle geometry
  const circle = {active: true, shape: SHAPE_CIRCLE, cx: 1, cz: 2, radius: 2.0};
  assert.equal(pointInTelegraph(circle, 2.5, 2.0, 0.08), true);
  assert.equal(pointInTelegraph(circle, 3.5, 2.0, 0.08), false);

  // 4) Charge windup (serial 10) -> gallop-ram charge (serial 11) keeps identical locked rect & lockKey,
  //    and miss-brake does not fall through to an extraneous cone
  const pending = {elapsed: 0.25};
  const wolf = {
    active: true, kind: 'wolf', regularWolfId: 'gray-wolf', radius: 0.65,
    actor: {position: new Vector3(1, 0, 2), rotation: {y: 0.5}},
    motionYaw: 0.5,
    v02Telegraph: {stage: 'windup', samples: 1, points: [{x: 1, z: 3, radius: 0.8}]},
    brain: {hp: 100, mode: 'idle', stagger: 0, serial: 10, lastDistance: 5.0, chargeWindup: {seconds: 0.55, pending}},
  };
  const z1 = syncFoeTelegraphZone(wolf);
  assert.ok(z1 && z1.active && z1.shape === SHAPE_RECT);
  const lockedSnapshot = {cx: z1.cx, cz: z1.cz, yaw: z1.yaw, width: z1.width, length: z1.length, lockKey: z1.lockKey};

  // Even if the wolf tries to rotate/drift mid-windup, the locked zone never moves
  wolf.actor.position.set(2.5, 0, 3.5);
  wolf.motionYaw = 1.9;
  pending.elapsed = 0.5;
  const z2 = syncFoeTelegraphZone(wolf);
  assert.equal(z2.cx, lockedSnapshot.cx);
  assert.equal(z2.cz, lockedSnapshot.cz);
  assert.equal(z2.yaw, lockedSnapshot.yaw);
  assert.equal(z2.length, lockedSnapshot.length);
  assert.equal(z2.lockKey, lockedSnapshot.lockKey);

  // Transition to momentumRam 'charge' (serial increments 10 -> 11): inherits the exact same locked lane
  wolf.brain.chargeWindup.pending = null;
  wolf.brain.mode = 'attack';
  wolf.brain.serial = 11;
  wolf.brain.ramStage = 'charge';
  wolf.brain.action = {id: 'lunge', momentumRam: true};
  const z3 = syncFoeTelegraphZone(wolf);
  assert.ok(z3 && z3.active && z3.shape === SHAPE_RECT);
  assert.equal(z3.cx, lockedSnapshot.cx);
  assert.equal(z3.cz, lockedSnapshot.cz);
  assert.equal(z3.yaw, lockedSnapshot.yaw);
  assert.equal(z3.length, lockedSnapshot.length);
  assert.equal(z3.lockKey, lockedSnapshot.lockKey);

  // Transition to miss-brake: must clear telegraph rather than emitting an unexpected cone
  wolf.brain.ramStage = 'miss-brake';
  const z4 = syncFoeTelegraphZone(wolf);
  assert.equal(z4, null);
  assert.equal(wolf.v03TelegraphZone.active, false);

  // 5) Legacy WolfV02Telegraph and WolfV02RunRamLayer never turn e.ring visible under gameplayV03
  const ring = {isVisible: true, position: {setAll() {}}, material: {alpha: 0, emissiveColor: {copyFrom() {}, set() {}}}, getVerticesData: () => new Float32Array(65 * 6), updateVerticesData() { throw new Error('must not upload legacy ring vertices in 0.3'); }};
  const clip = {fps: 30, rootTrack: [[0, 0, 0], [0, 0, 0]], yawTrack: [0, 0]};
  const profiles = new Map([['quick-bite', {clip, phases: [{id: 'quick-bite', kind: 'strike', start: 0.29, end: 0.4, samples: [{point: [0, 0, 1], radius: 0.6, time: 0.33}]}]}]]);
  const mockWolf = {
    active: true,
    world: {gameplayV03: true, terrain: null},
    ring,
    actor: {position: new Vector3(0, 0, 0), rotation: {y: 0}},
    motionYaw: 0,
    config: {scale: 1},
    player: {metadata: {playerDimensions: {moveRadius: 0.32}}},
    v02Ram: {authorized: false, proneValid: false, chaseProgress: 0, chaseCorrectionX: 0, chaseCorrectionZ: 0, current: {resolved: false, config: {kind: 'ram', contactStart: 0.28}}},
    brain: {hp: 100, mode: 'attack', stagger: 0, serial: 5, time: 0.15, ramStage: 'charge', action: {id: 'quick-bite', clipStart: 0}},
  };
  const v02Tele = new WolfV02Telegraph(mockWolf, profiles);
  v02Tele.update();
  assert.equal(ring.isVisible, false, 'WolfV02Telegraph must keep legacy ring hidden in 0.3');
  assert.equal(v02Tele.stage, 'windup', 'WolfV02Telegraph still populates stage/points for 0.3 cone sizing');
  assert.equal(v02Tele.samples, 1);

  ring.isVisible = true;
  mockWolf.brain.action = {id: 'lunge', momentumRam: true};
  const ramLayer = Object.create(WolfV02RunRamLayer.prototype);
  ramLayer.e = mockWolf;
  assert.equal(ramLayer.updateWarning(), true);
  assert.equal(ring.isVisible, false, 'WolfV02RunRamLayer must keep legacy ring hidden in 0.3');

  // 6) Tighter canine melee telegraph cone: fox/regular wolf use narrow 0.68 rad cone matching jaw reach
  const foxBite = {
    active: true, kind: 'wolf', regularWolfId: 'fox', radius: 0.45,
    actor: {position: new Vector3(0, 0, 0), rotation: {y: 0}},
    brain: {hp: 180, mode: 'attack', stagger: 0, serial: 20, time: 0.1, action: {id: 'quick-bite', clipStart: 0}},
  };
  const alphaBite = {
    active: true, kind: 'wolf', radius: 1.0,
    actor: {position: new Vector3(0, 0, 0), rotation: {y: 0}},
    brain: {hp: 500, mode: 'attack', stagger: 0, serial: 21, time: 0.1, action: {id: 'quick-bite', clipStart: 0}},
  };
  const foxZone = {}, alphaZone = {};
  assert.equal(classifyFoeTelegraph(foxBite, foxZone), true);
  assert.equal(classifyFoeTelegraph(alphaBite, alphaZone), true);
  assert.equal(foxZone.shape, SHAPE_CONE);
  assert.ok(foxZone.halfAngle <= 0.70, `regular canine bite cone stays tight (got ${foxZone.halfAngle})`);
  assert.ok(foxZone.radius < alphaZone.radius, `fox bite reach (${foxZone.radius}) stays tighter than alpha wolf (${alphaZone.radius})`);
});

test('0.3 differentiates fox & regular wolf combat personality while keeping 0.2 and pack encirclement intact', async () => {
  const {RegularWolfEncounter} = await import('../src/regular-wolf-encounter.js');
  const {regularWolfBalance, regularWolfSize} = await import('../src/regular-wolf-spec.js');
  const {WolfV02Brain, WOLF_V02_ACTIONS, WOLF_V02_GAIT, WOLF_V02_TACTICS} = await import('../src/wolf-v02-spec.js');
  const durations = {idle: 1, walk: 1, run: 1, hit: 0.5, death: 1.5, 'quick-bite': 0.8, lunge: 1.2, 'swipe-r': 0.9, 'swipe-l': 0.9, 'circle-watch': 1.2};

  const makeProfile = id => ({
    ...regularWolfSize(id),
    actions: Object.fromEntries(WOLF_V02_ACTIONS.map(a => [a.id, a])),
    gait: WOLF_V02_GAIT,
    tactics: WOLF_V02_TACTICS,
    ramReach: 2.6,
  });
  const makeBrain = (regularWolfId, gameplayV03) => {
    const stub = Object.create(RegularWolfEncounter.prototype);
    stub.regularWolfId = regularWolfId;
    stub.balance = regularWolfBalance(regularWolfId);
    stub.runtimeProfile = makeProfile(regularWolfId);
    stub.world = {gameplayV03, edition: gameplayV03 ? 'moonforest-0.4' : 'moonforest-0.2'};
    return stub.createBrain(durations);
  };

  // 0.3 fox: nimble 180 HP, quick flank window; 0.2 fox keeps original 300 HP untouched
  const fox03 = makeBrain('fox', true);
  const fox02 = makeBrain('fox', false);
  const gray03 = makeBrain('gray-wolf', true);
  assert.equal(fox03.hp, 180);
  assert.equal(fox03.maxHp, 180);
  assert.equal(fox03.v03NimbleCanine, true);
  assert.deepEqual(fox03.v03FlankWindow, [0.85, 0.45]);
  assert.equal(fox02.hp, 300, '0.2 fox HP remains untouched');
  assert.equal(fox02.v03FlankWindow, undefined, '0.2 fox flank timing remains untouched');
  assert.deepEqual(gray03.v03FlankWindow, [1.25, 0.55], '0.3 regular wolf uses crisper flank timing');

  // Pack wolf without attack permit maintains outer encirclement orbit instead of freezing
  const packWolf = new WolfV02Brain(durations, regularWolfBalance('gray-wolf'), () => 0.5, makeProfile('gray-wolf'));
  packWolf.attackPermit = false;
  packWolf.lastDistance = 4.2;
  packWolf.beginStalk();
  assert.equal(packWolf.behavior, 'flank', 'waiting pack wolf enters outer encirclement flank');
  assert.ok(packWolf.orbitTargetRadius >= 3.6 * packWolf.spatialScale, `waiting pack wolf circles outside combat ring (got ${packWolf.orbitTargetRadius})`);
});

// The ground warning covers much of the picture: a machine without a graphics chip gets the cheap painting of the same thing.
test('the cheap ground warning goes to software and the weakest chips, and takes the same shapes and times', async t => {
  const engineOf = renderer => ({getGlInfo: () => ({renderer}), getCaps: () => ({maxTextureSize: 8192})});
  assert.equal(plainGround(engineOf('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)')), true);
  assert.equal(plainGround(engineOf('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)')), true);
  assert.equal(plainGround(engineOf('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060)')), false);
  assert.equal(plainGround(engineOf('ANGLE')), false, 'a masked name keeps the full painting');
  const engine = new NullEngine(), scene = new Scene(engine);
  caveFogFallback(scene).getInternalTexture().isReady = true;
  const foe = {active: true, kind: 'bear', radius: 1.2, actor: {position: new Vector3(-2, 0.3, 1), rotation: {y: 0}},
    motionSpec: () => ({kind: 'spin', impact: 0.5}), attackRange: () => 2.8,
    brain: {hp: 500, mode: 'attack', state: 'Skill_01', impacted: false, stagger: 0, serial: 2, time: 0.4, durations: {Skill_01: 1.6}}};
  const [full, plain] = [false, true].map(plain => createAttackTelegraph({scene, encounters: () => [foe], ground: () => 0, now: () => 1000, plain}));
  t.after(() => { full.dispose(); plain.dispose(); scene.dispose(); engine.dispose(); });
  await Promise.all([full.preparation, plain.preparation]);
  full.update(); plain.update();
  assert.equal(full.plain, false); assert.equal(plain.plain, true);
  for (const kind of ['position', 'localUV', 'teleA']) assert.deepEqual(plain.mesh.getVerticesData(kind), full.mesh.getVerticesData(kind), kind);
  assert.notEqual(plain.mesh.material._shaderPath.fragmentSource, full.mesh.material._shaderPath.fragmentSource);
});
