// Title screen options synchronization & reveal gate tests (2027-01-02):
// Ensures saved graphics/season/time/weather/outlines/stockings/cloak options are applied
// before the title screen uncovers (never flashing default daylight/season/cape first),
// live changes while on the title screen apply immediately, and a stalled cloak loader
// never traps the title screen behind the curtain.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {setupV03} from '../src/v03/boot.js';
import {createSaveSession} from '../src/v03/save-slots.js';
import {writeLanguage} from '../src/v03/i18n.js';
import {setTypewriterEnabled} from '../src/v03/typewriter.js';
import {GoldLoot} from '../src/gold-loot.js';
import {createV03Remaster, V03_REMASTER_KEY} from '../src/v03/remaster-theme.js';

const edition = 'moonforest-0.4';
const turn = () => new Promise(r => setImmediate(r));
const noop = () => {};

function memory() {
 const data = new Map();
 return {
  get length() { return data.size; },
  key: i => Array.from(data.keys())[i],
  getItem: k => data.get(k) ?? null,
  setItem: (k, v) => data.set(k, String(v)),
  removeItem: k => data.delete(k),
 };
}

test('title screen waits for equipped cloak before reveal, reveals promptly once ready, and never traps if cloak never resolves', async t => {
 const runCase = async ({cloakReadyValue, maxTicks}) => {
  const {document} = parseHTML('<html><body><main id="app"><canvas id="viewport"></canvas></main></body></html>');
  const local = memory(), session = memory(), lang = memory();
  writeLanguage(lang, 'ko');
  const save = createSaveSession({edition, local, session, now: () => 120});
  const wallet = new GoldLoot({storage: save.journey});
  const state = {ready: true, character: 'warrior-plains', mapId: 'great-plains'};
  const player = {position: {x: 0, z: 0}};
  const battle = {encounters: [], combat: {maxHp: 500, hp: 500}, combatCount: 0, livingCount: 0, summon: async () => true, resetBattle: noop};
  setTypewriterEnabled(false);
  let cloakReady = cloakReadyValue;
  let refreshed = 0;
  let now = 1000;
  const origNow = performance.now;
  performance.now = () => now;
  t.after(() => { performance.now = origNow; });
  const shell = setupV03({
   root: document.getElementById('app'),
   languageStorage: lang,
   save,
   battle,
   world: {camera: {alpha: 1, beta: 1, radius: 14}, scene: {isDisposed: false}, terrain: {heightAt: () => 0}, navigation: {free: () => true, path: () => []}},
   getState: () => state,
   getPlayer: () => player,
   getController: () => ({}),
   wait: async () => {},
   input: {setSuspended: noop},
   actions: {move: noop, attack: noop, dodge: noop, guard: noop},
   createVisual: () => ({place: noop, dispose: noop}),
   createGuide: null,
   createMarkers: null,
   placeProps: async () => true,
   resetStage: noop,
   startWorld: noop,
   stopWorld: noop,
   reloadProgress: () => { wallet.reload(); return true; },
   restartProgress: () => { wallet.reload(); return true; },
   travel: async () => true,
   cloakReady: () => cloakReady,
   refreshView: () => { refreshed++; },
  });
  shell.story.prepareOpeningCast = async map => shell.story.prepare(map);
  t.after(() => shell.dispose());
  for (let i = 0; i < maxTicks; i++) {
   await turn();
   now += 250;
   shell.update(0.25);
  }
  return {shell, setCloakReady: v => { cloakReady = v; }, advance: async (dtSec = 0.25) => { now += dtSec * 1000; shell.update(dtSec); await turn(); }, getRefreshed: () => refreshed, document};
 };

 // Case A: Cloak not ready -> stays veiled (curtained) until cloakReady becomes true
 const a = await runCase({cloakReadyValue: false, maxTicks: 8});
 assert.equal(a.shell.screen, 'title');
 assert.equal(a.document.querySelector('.v03-title')?.classList.contains('scene-ready'), false, 'title must stay veiled while cloak is still loading');
 a.setCloakReady(true);
 for (let i = 0; i < 8; i++) await a.advance(0.25);
 assert.equal(a.document.querySelector('.v03-title')?.classList.contains('scene-ready'), true, 'title reveals once cloak is ready');

 // Case B: Stalled cloak (never resolves) -> TITLE_STAGE_LIMIT fallback releases veil so user is never trapped
 const b = await runCase({cloakReadyValue: false, maxTicks: 45});
 assert.equal(b.document.querySelector('.v03-title')?.classList.contains('scene-ready'), true, 'stalled cloak loader must fall back cleanly instead of trapping title');
});

test('remaster theme applies saved time/weather/outlines immediately on map arrival and syncs look on live option changes', () => {
 const storage = memory();
 storage.setItem(V03_REMASTER_KEY, JSON.stringify({enabled: true, time: 'moonlit', bgOutlines: true, bgOutlinesV3: true}));
 let syncCalls = 0;
 let weatherCalls = 0;
 const world = {
  mapId: 'great-plains',
  scene: {
   isDisposed: false,
   meshes: [],
   materials: [],
   getGlowLayerByName: () => null,
   onBeforeRenderObservable: {add: () => ({}), remove: noop},
  },
  look: {syncOptions: () => { syncCalls++; }},
  weather: {mapChanged: () => { weatherCalls++; }},
 };
 const remaster = createV03Remaster({world, storage});
 assert.equal(remaster.prefs.time, 'moonlit', 'saved moonlit time preference restored before first frame');
 assert.equal(remaster.prefs.bgOutlines, true, 'saved bgOutlines preference restored before first frame');
 remaster.onMapChanged();
 assert.equal(remaster.hour >= 20 || remaster.hour <= 5, true, 'moonlit preset sets night hour immediately on map arrival');

 const beforeSync = syncCalls;
 remaster.setTime('sunset');
 assert.ok(syncCalls > beforeSync, 'live setTime immediately syncs world.look');
 const afterTime = syncCalls;
 remaster.setBgOutlines(false);
 assert.ok(syncCalls > afterTime, 'live setBgOutlines immediately syncs world.look');
 const afterOutlines = syncCalls;
 remaster.onWeatherChanged();
 assert.ok(syncCalls > afterOutlines, 'live onWeatherChanged immediately syncs world.look');
 remaster.setEnabled(false);
 assert.ok(weatherCalls >= 1, 'setEnabled refreshes weather state');
 remaster.dispose();
});

test('look/game.js, trees-draw.js, and main.js wire instant option sync and saved cloak/stocking refresh on title', () => {
 const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
 const lookGameSrc = readFileSync(new URL('../src/v03/look/game.js', import.meta.url), 'utf8');
 const treesDrawSrc = readFileSync(new URL('../src/v03/look/trees-draw.js', import.meta.url), 'utf8');
 const bootSrc = readFileSync(new URL('../src/v03/boot.js', import.meta.url), 'utf8');
 assert.match(lookGameSrc, /syncOptions\(\)/, 'look/game.js exposes syncOptions()');
 assert.match(lookGameSrc, /world\.v03Remaster\?\.apply\?\.\(\{instantWeather:true\}\)/, 'look/game.js snaps remaster weather immediately on arrive/option change');
 assert.match(treesDrawSrc, /snapSeason\(/, 'trees-draw.js supports snapSeason() instant season switch without blending from default');
 assert.match(bootSrc, /cloakReady/, 'boot.js gates title reveal on equipped cloak readiness');
 assert.match(mainSrc, /refreshView/, 'main.js passes live refreshView hook for title option updates');
});
