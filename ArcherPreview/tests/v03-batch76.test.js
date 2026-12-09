import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { upgradeSelect, upgradeSelects } from '../src/v03/custom-picker.js';
import { createTitleScreen } from '../src/v03/title-screen.js';
import { createDialogue } from '../src/v03/dialogue.js';
import { createCharacterMenu } from '../src/v03/character-menu.js';
import { createPotionHud } from '../src/v03/potion-hud.js';

test('custom-picker upgrades <=3 options to inline segmented toggle and 4+ to custom dropdown while syncing native select', () => {
  const { document } = parseHTML('<div id="host"><select id="q" aria-label="화질"><option value="high">고화질</option><option value="balanced">균형</option><option value="battery">절전</option></select><select id="lang" aria-label="언어"><option value="ko">한국어</option><option value="en">English</option><option value="ja">日本語</option><option value="vi">Tiếng Việt</option><option value="zh">中文</option></select></div>');
  const host = document.getElementById('host');
  const q = document.getElementById('q');
  const lang = document.getElementById('lang');
  const changes = [];
  q.addEventListener('change', () => changes.push('q:' + q.value));
  lang.addEventListener('change', () => changes.push('lang:' + lang.value));

  const upgraded = upgradeSelects(host);
  assert.equal(upgraded.length, 2);
  assert.equal(upgraded[0].kind, 'segmented');
  assert.equal(upgraded[1].kind, 'dropdown');

  // Click segmented option
  const segBtns = host.querySelectorAll('.mf-seg-btn');
  assert.equal(segBtns.length, 3);
  segBtns[2].click();
  assert.equal(q.value, 'battery');
  assert.equal(segBtns[2].getAttribute('aria-pressed'), 'true');

  // Open dropdown and select English
  const trigger = host.querySelector('.mf-picker-trigger');
  const menu = host.querySelector('.mf-picker-menu');
  assert.equal(menu.hidden, true);
  trigger.click();
  assert.equal(menu.hidden, false);
  menu.querySelectorAll('.mf-picker-item')[1].click();
  assert.equal(lang.value, 'en');
  assert.equal(menu.hidden, true);
  assert.equal(trigger.textContent, 'English');
  assert.deepEqual(changes, ['q:battery', 'lang:en']);

  for (const h of upgraded) h.dispose();
  assert.equal(host.querySelector('.mf-seg-group'), null);
  assert.equal(host.querySelector('.mf-picker-wrap'), null);
});

test('title-screen traps Tab inside open panel and focuses cancel button first in confirm dialogs', async t => {
  const { document, window } = parseHTML('<html><body></body></html>');
  let active = null;
  Object.defineProperty(document, 'activeElement', { get: () => active, configurable: true });
  const origCreate = document.createElement.bind(document);
  document.createElement = tag => {
    const el = origCreate(tag);
    el.focus = () => { active = el; };
    return el;
  };
  const title = createTitleScreen({ doc: document, mount: document.body, wait: () => Promise.resolve() });
  t.after(() => { title.hide(); title.dispose?.(); });
  title.show();
  title.setSceneReady(true);
  const p = title.confirm({ title: '덮어쓰기', message: '계속할까요?' });
  const no = document.querySelector('.v03-panel-back');
  const yes = document.querySelector('.v03-panel-accept');
  assert.equal(active?.className, 'v03-panel-back', 'confirm focuses cancel button first');
  // Tab wraps from last button (no) back to first button (yes) inside the modal panel.
  document.dispatchEvent(Object.assign(new window.Event('keydown', { bubbles: true, cancelable: true }), { key: 'Tab' }));
  assert.equal(active?.className, 'v03-panel-accept');
  no.click();
  assert.equal(await p, false);
});

test('dialogue.choose moves real focus to the active choice when keyed', async t => {
  const { document, window } = parseHTML('<html><body></body></html>');
  const focused = [];
  const origCreate = document.createElement.bind(document);
  document.createElement = tag => {
    const el = origCreate(tag);
    el.focus = () => focused.push(el);
    return el;
  };
  const dlg = createDialogue({ doc: document, mount: document.body, coarse: () => false, later: fn => { fn(); return () => {}; } });
  t.after(() => dlg.dispose());
  const pick = dlg.choose([{ id: 'a', label: '대화' }, { id: 'b', label: '닫기' }], { who: '발탄' });
  const btns = document.querySelectorAll('.v03-dialogue-choice');
  assert.equal(focused.at(-1)?.textContent, '대화');
  document.dispatchEvent(Object.assign(new window.Event('keydown', { bubbles: true, cancelable: true }), { code: 'ArrowRight' }));
  assert.equal(focused.at(-1)?.textContent, '닫기');
  dlg.cancel();
  await pick;
});

test('character-menu shows semantic delta classes, quality border, +level badge, next passive rank and disabled reason', () => {
  const { document, window } = parseHTML('<html><body><main></main></body></html>');
  const root = document.querySelector('main');
  window.ResizeObserver = class { observe() {} disconnect() {} };
  window.requestAnimationFrame = () => 1;
  window.cancelAnimationFrame = () => {};
  const rows = [
    { id: 'field-sword', tradeId: 'field-sword', type: 'Gear', slot: 'sword', stat: 'attack', name: '야전 검', quantity: 1, value: 7, delta: 0, level: 0, worn: true, quality: 'sharp', note: '80/90' },
    { id: 'wolf-blade', tradeId: 'wolf-blade', type: 'Gear', slot: 'sword', stat: 'attack', name: '늑대 검', quantity: 1, value: 15, delta: 8, level: 3, worn: false, quality: 'legendary', note: '90/90' },
  ];
  const menu = createCharacterMenu({
    root,
    onPause() {},
    subject: () => null,
    read: () => ({
      tradeBag: rows,
      gold: 5,
      touch: false,
      allows: () => true,
      progression: { level: 2, cap: 20, xp: 10, nextXp: 100, points: 0, spent: 0, skills: { weaponCare: 1, swordWave: 0 } },
    }),
    learnSkill: () => true,
    refundSkills: () => true,
    equipItem: () => true,
  });
  const dialog = root.querySelector('dialog');
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; dialog.dispatchEvent(new window.Event('close')); };

  // Status tab: quality border + level badge + semantic up delta + touch swap button
  menu.show('Status');
  const swordSlot = dialog.querySelector('[data-gear-slot="sword"]');
  assert.equal(swordSlot.dataset.quality, 'sharp');
  swordSlot.click();
  const choice = dialog.querySelector('.mf-gear-choices button');
  assert.equal(choice.dataset.quality, 'legendary');
  assert.equal(choice.querySelector('.mf-gear-lv')?.textContent, '+3');
  choice.click();
  assert.ok(dialog.querySelector('.mf-gear-spec-body p.is-up'));

  // Inventory tab: sorter upgraded to inline segmented toggle
  menu.show('Inventory');
  assert.ok(dialog.querySelector('.mf-seg-group'));

  // Skills tab: passive shows next-level preview & disabled reason when 0 points
  menu.show('Skills');
  assert.ok(dialog.querySelector('.mf-skill-next'));
  assert.ok(dialog.querySelector('.mf-skill-reason'));

  menu.dispose();
});

test('potion-hud disables empty (0 qty) slots in picker and moonforest-0.3.html updates canvas aria-label', ctx => {
  ctx.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const { document, window } = parseHTML('<main><button id="potion-button"><b id="potion-count"></b></button></main>');
  const root = document.querySelector('main'), btn = document.getElementById('potion-button');
  const state = { quickSlots: ['potion', 'stamina-tonic', null, null], selectedQuickSlot: 0, bag: { potion: 2, 'stamina-tonic': 0 } };
  const hud = createPotionHud({ root, button: btn, read: () => state, canDrink: () => true, use: () => {}, canOpen: () => true, select: () => true });
  hud.update(true, true);
  btn.dispatchEvent(Object.assign(new window.Event('pointerdown', { cancelable: true }), { pointerId: 1, pointerType: 'touch', button: 0, clientX: 20, clientY: 20 }));
  ctx.mock.timers.tick(450);
  const choices = root.querySelectorAll('.mf-potion-choices [data-potion-choice]');
  assert.equal(choices.length, 2);
  assert.equal(choices[0].disabled, false);
  assert.equal(choices[1].disabled, true);
  assert.equal(choices[1].hasAttribute('data-empty'), true);
  hud.dispose();

  const html = readFileSync(new URL('../moonforest-0.3.html', import.meta.url), 'utf8');
  assert.match(html, /aria-label="MoonForest 0\.3 전사 3D 게임 화면/);
  assert.equal(html.includes('궁수 3D 검수 화면'), false);
});
