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
} from '../src/v03/attack-telegraph-fx.js';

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
  assert.equal(MAP_SHADER_CACHE_LIMIT, 64);
  assert.equal(ACTOR_SOURCE_CACHE_BUDGETS.touch, 64);
});
