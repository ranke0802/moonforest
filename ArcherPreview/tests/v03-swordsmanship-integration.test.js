import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { GoldLoot } from '../src/gold-loot.js';
import { createTownEconomy, normalizeTown } from '../src/v03/town-economy.js';
import { TOWN_ITEMS } from '../src/v03/town-items.js';
import {
  setupSwordsmanshipMode,
  swordsmanshipMode,
  setSwordsmanshipMode,
  onSwordsmanshipModeChange,
  mountSwordsmanshipSettings,
  SWORDSMANSHIP_MODE_KEY,
} from '../src/v03/swordsmanship-mode.js';
import { combatSwordScaleFor, SWORD_COMBAT_LENGTH_SCALE } from '../src/v03/warrior-scabbard.js';
import { SERVICE_MENUS, STORY_SERVICES, baltanMenu, doppelgangerDifficultyMenu } from '../src/v03/service-menu.js';
import { createLeverController, LEVER_CONFIG } from '../src/longsword-review/lever-controller.js';
import { classifyTransition } from '../src/longsword-review/meisterhau-data.js';
import { computeLongswordWaveRoll } from '../src/v03/v03-longsword-runtime.js';
import { createSwordWave } from '../src/v03/sword-wave.js';
import { caveFogFallback } from '../src/cave-fog-binding.js';
import { FreeCamera, NullEngine, Scene, Vector3 } from '@babylonjs/core';

const memStore = () => {
  const map = new Map();
  return { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
};

test('the longsword guards are on until turned off; the switch persists, notifies and mounts in settings', () => {
  assert.equal(setupSwordsmanshipMode({ store: memStore() }), true, 'a new player starts with them (0.4)');
  const store = memStore();
  store.setItem(SWORDSMANSHIP_MODE_KEY, '0');
  assert.equal(setupSwordsmanshipMode({ store }), false, 'a player who turned them off keeps them off');
  assert.equal(swordsmanshipMode(), false);

  const seen = [];
  const off = onSwordsmanshipModeChange(v => seen.push(v));
  const { document } = parseHTML('<div class="settings-sections"><details id="v03-slow-fx-settings"><div class="settings-section-body"></div></details></div>');
  const host = document.querySelector('.settings-sections');
  const mounted = mountSwordsmanshipSettings({ doc: document, host, t: k => k });
  assert.ok(mounted);
  const checkbox = host.querySelector('#v03-swordsmanship-mode-toggle');
  assert.equal(checkbox.checked, false);

  checkbox.checked = true;
  checkbox.dispatchEvent(new document.defaultView.Event('change'));
  assert.equal(swordsmanshipMode(), true);
  assert.equal(store.getItem(SWORDSMANSHIP_MODE_KEY), '1');
  assert.deepEqual(seen, [true]);

  assert.equal(setSwordsmanshipMode(false), false);
  assert.equal(checkbox.checked, false);
  assert.deepEqual(seen, [true, false]);

  off();
  mounted.dispose();
  assert.equal(setupSwordsmanshipMode({ store: memStore() }), true);
});

test('all swords are 1.15x combat length EXCEPT Alpha Fangblade and non-sword trophies', () => {
  assert.equal(SWORD_COMBAT_LENGTH_SCALE, 1.15);
  assert.equal(combatSwordScaleFor('alpha-fang', 'alpha-fang-blade'), 1.0);
  assert.equal(combatSwordScaleFor('alpha-fang', ''), 1.0);
  assert.equal(combatSwordScaleFor('', 'alpha-fang-blade'), 1.0);
  assert.equal(combatSwordScaleFor('trophy:goblin-archer-bow', 'field-bow'), 1.0);
  assert.equal(combatSwordScaleFor('trophy:goblin-shaman-staff', 'crooked-staff'), 1.0);
  assert.equal(combatSwordScaleFor('trophy:hobgoblin-club', 'spiked-club'), 1.0);

  const expectedLengthened = [
    'field-sword', 'oathblade', 'violet-blade', 'bronze-blade', 'wolf-blade',
    'goblin-cleaver', 'hunter-knife', 'ritual-blade', 'war-blade', 'rust-blade',
    'ghoul-blade', 'raider-dagger', 'cave-claw', 'cave-fang',
  ];
  for (const id of expectedLengthened) {
    const item = TOWN_ITEMS[id];
    assert.ok(item, `item exists: ${id}`);
    assert.equal(combatSwordScaleFor(item.profile, id), 1.15, `${id} should be 1.15x`);
  }
});

test('a new game carries the longsword alone; a shield is a choice that stays, and older records put theirs away once', () => {
  const store = memStore();
  const town = createTownEconomy(new GoldLoot({ storage: store }));
  assert.equal(town.state.equipped.sword, 'field-sword');
  assert.equal(TOWN_ITEMS['field-sword'].finish, 'basic-longsword', 'the starter is a plain two-handed longsword');
  assert.ok(TOWN_ITEMS['moon-longsword'].attack > TOWN_ITEMS['field-sword'].attack, 'better ones are made or found');
  assert.equal(town.state.equipped.shield, null);
  assert.equal(town.state.bag['field-shield'], undefined, 'no shield is carried either');
  assert.equal(town.unequip('sword'), false, 'sword cannot be unequipped');

  // A record from before 0.4: the shield it wore goes into the bag; the chain of light is not a shield.
  const old = { bag: { 'field-sword': 1, 'field-shield': 1, 'oak-shield': 1 }, equipped: { sword: 'field-sword', shield: 'oak-shield' } };
  const moved = normalizeTown(old);
  assert.equal(moved.equipped.shield, null);
  assert.equal(moved.bag['oak-shield'], 1);
  assert.equal(normalizeTown({ bag: { 'light-chain': 1 }, equipped: { shield: 'light-chain' } }).equipped.shield, 'light-chain');

  // Put on after that, it stays across reloads.
  assert.equal(normalizeTown({ ...moved, equipped: { ...moved.equipped, shield: 'oak-shield' } }).equipped.shield, 'oak-shield');
});

test('Baltan menu exposes Village Doppelganger sparring with 5 difficulties without altering existing SERVICE_MENUS', () => {
  assert.deepEqual(SERVICE_MENUS, { smith: ['shop', 'forge'], herbalist: ['shop', 'brew'], innkeeper: ['rest'] });
  assert.deepEqual([...STORY_SERVICES], ['rest']);
  const menu = baltanMenu(false);
  assert.deepEqual(menu.map(o => o.id), ['talk', 'duel-doppelganger', 'leave']);
  const diffs = doppelgangerDifficultyMenu();
  assert.deepEqual(diffs.map(o => o.id), ['novice', 'beginner', 'intermediate', 'advanced', 'master', 'leave']);
});

test('dodge roll preserves and smoothly restores the previous swordsmanship guard without triggering an attack', () => {
  const lever = createLeverController();
  lever.triggerGuard('ochs_left', { keepHolding: true });
  for (let i = 0; i < 12; i++) lever.step(0.05);
  assert.equal(lever.state.active, true);
  assert.equal(lever.state.currentGuard, 'ochs_left');

  const prevGuard = lever.state.currentGuard;
  lever.cancelForDodge();
  assert.equal(lever.state.active, false);

  // Restore while holding pointer -> keeps exact guard indefinitely without launching a strike
  lever.restoreGuardAfterDodge(prevGuard, { keepPressed: true, nx: -0.7, ny: 0.7 });
  assert.equal(lever.state.active, true);
  assert.equal(lever.state.currentGuard, 'ochs_left');
  assert.equal(lever.state.activeCut, false);
  for (let i = 0; i < 10; i++) lever.step(0.05);
  assert.equal(lever.state.mode, 'lever_hold');
  assert.equal(lever.state.currentGuard, 'ochs_left');

  // Restore after tap roll (not held) -> blends back into pflug_right and holds for 0.6s stance grace
  lever.cancelForDodge();
  lever.restoreGuardAfterDodge('pflug_right', { keepPressed: false });
  for (let i = 0; i < 6; i++) lever.step(0.05);
  assert.equal(lever.state.active, true);
  assert.equal(lever.state.currentGuard, 'pflug_right');
  assert.equal(lever.state.mode, 'lever_hold');
  assert.ok(lever.state.stanceGraceRemain > 0.3 && lever.state.stanceGraceRemain <= 0.6);
});

test('swordsmanship attack cooldown is 0.20s across strikes and stance release grace is 0.60s', () => {
  assert.equal(LEVER_CONFIG.strikeCooldownSec, 0.20);
  assert.equal(LEVER_CONFIG.thrustCooldownSec, 0.20);
  assert.equal(LEVER_CONFIG.stanceReleaseGraceSec, 0.6);

  // Every major strike transition reports 0.20s cooldown
  const samples = [
    ['vom_tag', 'alber'],
    ['ochs_left', 'pflug_right'],
    ['ochs_left', 'ochs_right'],
    ['zwerch_left', 'zwerch_right'],
    ['alber', 'vom_tag'],
    ['ochs_right', 'pflug_right'],
  ];
  for (const [a, b] of samples) {
    const tr = classifyTransition(a, b);
    assert.equal(tr.isStrike, true, `${a}->${b} is strike`);
    assert.equal(tr.cooldownSec, 0.20, `${a}->${b} cooldownSec === 0.20`);
  }

  // Releasing lever keeps stance active for ~0.60s then exits cleanly
  const lever = createLeverController();
  lever.triggerGuard('ochs_left', { keepHolding: false });
  for (let i = 0; i < 6; i++) lever.step(0.05); // 0.30s elapsed (enter 0.14s + 0.16s grace)
  assert.equal(lever.state.active, true);
  for (let i = 0; i < 12; i++) lever.step(0.05); // +0.60s -> grace expired, exited
  assert.equal(lever.state.active, false);
});

test('longsword sword-wave matches swing plane roll across vertical, horizontal, diagonal cuts and thrust, and fires only when learned', async t => {
  const deg = Math.PI / 180;
  // Horizontal Zwerch (9 -> 3): ~0 deg
  assert.ok(Math.abs(computeLongswordWaveRoll({ x: -0.4, y: 1.2, z: 1.0 }, { x: 0.4, y: 1.2, z: 1.0 }, 0, 'zwerch_left', 'zwerch_right', false)) < 1e-6);
  // Vertical Scheitelhau (12 -> 6): ~±90 deg
  assert.ok(Math.abs(Math.abs(computeLongswordWaveRoll({ x: 0, y: 0.4, z: 1.0 }, { x: 0, y: 1.6, z: 1.0 }, 0, 'vom_tag', 'alber', false)) - 90 * deg) < 1e-6);
  // Diagonal Zornhau (11 -> 5, top-left +X,+Y to bottom-right -X,-Y): crisp +45 deg even if instantaneous tip tangent flattens
  assert.ok(Math.abs(computeLongswordWaveRoll({ x: -0.5, y: 1.15, z: 1.0 }, { x: 0.5, y: 1.25, z: 1.0 }, 0, 'ochs_left', 'pflug_right', false) - 45 * deg) < 1e-6);
  // Opposite Diagonal Zornhau (1 -> 7, top-right -X,+Y to bottom-left +X,-Y): crisp -45 deg
  assert.ok(Math.abs(computeLongswordWaveRoll({ x: 0.5, y: 1.15, z: 1.0 }, { x: -0.5, y: 1.25, z: 1.0 }, 0, 'ochs_right', 'pflug_left', false) - (-45 * deg)) < 1e-6);
  // Steep diagonal (12 -> 5): ~+67.5 deg (0.707 rounded pad coords -> 67.50 deg)
  assert.ok(Math.abs(computeLongswordWaveRoll(null, null, 0, 'vom_tag', 'pflug_right', false) - 67.5 * deg) < 1e-3);
  // Fallback to 3D blade tip sweep when from/to guard are identical
  assert.ok(Math.abs(computeLongswordWaveRoll({ x: -0.5, y: 0.6, z: 1.0 }, { x: 0.5, y: 1.6, z: 1.0 }, 0, 'zwerch_hub', 'zwerch_hub', false) - 45 * deg) < 1e-6);
  // Thrust: upright 90 deg
  assert.ok(Math.abs(computeLongswordWaveRoll(null, null, 0, 'pflug_right', 'pflug_right', true) - 90 * deg) < 1e-6);

  // Real SwordWave launch via strikeCustom: 0 when unlearned (level 0), 1 tilted wave when learned (level 2)
  const engine = new NullEngine();
  Object.assign(engine.getCaps(), { instancedArrays: true });
  const scene = new Scene(engine);
  const cam = new FreeCamera('c', new Vector3(0, 4, -6), scene);
  cam.setTarget(new Vector3(0, 1, 4));
  caveFogFallback(scene).getInternalTexture().isReady = true;
  const wave = createSwordWave({ scene, ground: () => 0, clear: () => true, encounters: () => [] });
  t.after(() => { wave.dispose(); scene.dispose(); engine.dispose(); });
  await wave.preparation;

  const feet = { x: 0, y: 0, z: 0 };
  const blade = [[0, 1.1, 0.4], [0, 1.1, 1.3]];
  // Level 0 -> unlearned -> fires nothing
  assert.equal(wave.strikeCustom({ actionId: 900001, windowId: 'zornhau', fire: true, damage: 24, heavy: false, roll: 45 * deg, thrust: false }, blade, feet, 0.3, 0, 0), 0);
  assert.equal(wave.waves().length, 0);

  // Level 2 -> fires tilted diagonal crescent along heading 0.3
  assert.equal(wave.strikeCustom({ actionId: 900002, windowId: 'zornhau', fire: true, damage: 24, heavy: false, roll: 45 * deg, thrust: false }, blade, feet, 0.3, 2, 0), 1);
  const active = wave.waves();
  assert.equal(active.length, 1);
  assert.ok(Math.abs(active[0].heading - 0.3) < 1e-6);
  assert.ok(Math.abs(active[0].roll - 45 * deg) < 1e-6);
  assert.equal(active[0].thrust, false);
  assert.ok(active[0].damage > 0);
});
