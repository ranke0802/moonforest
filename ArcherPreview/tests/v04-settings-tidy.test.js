// 0.4 settings organization (settings-table.md, 2026-12-31):
// Developer/comparison controls live inside one collapsed "개발자" (Developer) section at the bottom,
// prototype readouts are hidden without breaking DOM IDs, player controls remain accessible,
// and the on-screen FPS meter defaults to OFF in 0.4 with localStorage + ?fps=1/0 override.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {setupSettingsPanel} from '../src/settings-panel.js';
import {mountLookSettings} from '../src/v03/look/look-settings.js';
import {setupLook,disposeLook,LOOK_IDS} from '../src/v03/look/options.js';
import {mountRemasterSettings} from '../src/v03/remaster-theme.js';
import {LIVE_FPS_KEY,readLiveFps,writeLiveFps,organizeDeveloperSettings} from '../src/v03/settings-tidy.js';
import {LANGUAGES,t,useLanguage} from '../src/v03/i18n.js';

const memory=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};

function buildSettingsDom(){
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const {window,document}=parseHTML(html);
 Object.defineProperty(window.HTMLSelectElement.prototype,'value',{configurable:true,get(){return [...this.options].find(o=>o.selected)?.value??this.options[0]?.value??'';},set(v){for(const o of this.options)o.selected=o.value===String(v);}});
 globalThis.window=window;globalThis.document=document;
 setupSettingsPanel();
 const dialog=document.getElementById('motion-speed-dialog'),host=dialog.querySelector('.settings-sections');
 const remaster={prefs:{enabled:true,time:'auto',bgOutlines:false},setTime(){},setEnabled(){},setBgOutlines(){},subscribe:()=>()=>{}};
 mountRemasterSettings({doc:document,host,remaster,t});
 setupLook({store:memory(),search:''});
 mountLookSettings({doc:document,host,language:()=>'ko'});
 // Simulate audio, accessibility, combat fx, scenery, credits, and return-to-title mounted by boot.js.
 const addSec=(id,cls,title)=>{const d=document.createElement('details');d.className='settings-section'+(cls?' '+cls:'');if(id)d.id=id;const s=document.createElement('summary');s.textContent=title;const b=document.createElement('div');b.className='settings-section-body';d.append(s,b);host.append(d);return d;};
 addSec('v03-audio-settings','mf-audio','소리');
 addSec('v03-accessibility-settings','mf-a11y','접근성');
 addSec('','v03-slowfx','전투 연출');
 const scenery=addSec('','','환경 오브젝트');const restore=document.createElement('button');restore.className='v03-restore-scenery';scenery.querySelector('.settings-section-body').append(restore);
 addSec('v03-audio-credits','','음악 · 효과음 크레딧');
 const leave=document.createElement('button');leave.className='v03-settings-leave';leave.textContent=t('settings.toTitle');host.append(leave);
 return {window,document,dialog,host};
}

test('live FPS preference defaults to OFF in 0.4, persists via storage, and respects ?fps=1/0',()=>{
 const store=memory();
 assert.equal(readLiveFps(store,''),false,'off by default');
 assert.equal(readLiveFps(store,'?fps=1'),true,'?fps=1 forces on');
 writeLiveFps(store,true);
 assert.equal(store.getItem(LIVE_FPS_KEY),'1');
 assert.equal(readLiveFps(store,''),true,'persisted on');
 assert.equal(readLiveFps(store,'?fps=0'),false,'?fps=0 forces off');
 writeLiveFps(store,false);
 assert.equal(readLiveFps(store,''),false,'persisted off');
});

test('organizeDeveloperSettings moves developer controls into one collapsed Developer section without removing functionality',async()=>{
 await useLanguage('ko');
 const {window,document,dialog,host}=buildSettingsDom();
 const toggles=[];
 const ui=organizeDeveloperSettings({doc:document,dialog,host,t,liveFps:false,onLiveFps:v=>toggles.push(v)});
 try{
  const dev=host.querySelector('#v04-developer-settings');
  assert.ok(dev,'developer details exists');
  assert.equal(dev.open,false,'developer section starts collapsed');
  assert.equal(dev.querySelector(':scope > summary').textContent,'개발자');

  // Top-level sections visible to players match the approved structure (no character-info, perf, speed, boss, v2-motion, monster-catalog, current-state).
  const topDetails=[...host.children].filter(el=>el.tagName==='DETAILS');
  const topSummaries=topDetails.map(el=>el.querySelector(':scope > summary').textContent);
  assert.deepEqual(topSummaries,['화면 · 카메라','화면 효과','소리','접근성','전투 연출','조작 안내','환경 오브젝트','음악 · 효과음 크레딧','개발자']);
  assert.equal(host.lastElementChild.className,'v03-settings-leave','return-to-title stays last');

  // Player controls kept in Display · Camera (including rescued backpedal toggle)
  const display=topDetails[0];
  assert.ok(display.querySelector('#quality-select'),'quality kept');
  assert.ok(display.querySelector('#frame-rate-select'),'fps cap kept');
  assert.ok(display.querySelector('.camera-tools'),'camera zoom buttons kept');
  assert.ok(display.querySelector('#camera-pitch-options'),'upward pitch limit kept');
  assert.ok(display.querySelector('#move-backpedal'),'backpedal kept in player display');

  // Developer display controls moved into Developer (still exist with original IDs)
  for(const sel of ['#character-select','#v03-remaster-time-select','#v03-remaster-mode-select','#v03-remaster-ink-select','#plains-view-distance-select','#open-character-style','#camera-zoom-options','#camera-follow-options','#frame-diagnostics-options','#common-speed-settings','#open-boss-patterns','#v2-motion-settings','#current-state-settings']){
   assert.ok(dev.querySelector(sel),sel+' moved inside Developer');
   assert.equal(display.querySelector(sel),null,sel+' no longer in player display');
  }

  // Visual effects keeps season, all on/off, outline strength; moves 16 individual toggles into Developer
  const look=host.querySelector('#v04-look-settings');
  assert.ok(look.querySelector('.mf-look-season'));
  assert.ok(look.querySelector('.mf-look-all'));
  assert.ok(look.querySelector('.mf-look-ink'));
  assert.equal(look.querySelectorAll('input[data-look]').length,0,'16 individual toggles moved out');
  assert.equal(dev.querySelectorAll('#v04-look-detail-settings input[data-look]').length,LOOK_IDS.length,'all 16 preserved inside Developer');

  // Prototype readouts are hidden while keeping DOM IDs alive
  assert.equal(dev.querySelector('#character-name').closest('h1').hidden,true);
  assert.equal(dev.querySelector('#build-tag').hidden,true);
  assert.equal(dev.querySelector('.scene-footer').hidden,true);
  assert.equal(dev.querySelector('#monster-motion-settings').hidden,true);

  // On-screen FPS toggle works inside Developer
  assert.equal(ui.fpsToggle.checked,false);
  ui.fpsToggle.checked=true;
  ui.fpsToggle.dispatchEvent(new window.Event('change'));
  assert.deepEqual(toggles,[true]);
 }finally{disposeLook();delete globalThis.window;delete globalThis.document;}
});

test('all 5 languages translate the new Developer and FPS settings keys',async()=>{
 const keys=['settings.developer','settings.developerDisplay','settings.developerLook','settings.liveFps','settings.liveFpsNote'];
 try{
  for(const {id} of LANGUAGES){
   await useLanguage(id);
   for(const key of keys){
    const val=t(key);
    assert.ok(val&&val!==key,id+' '+key);
    if(id!=='ko')assert.doesNotMatch(val,/[가-힣]/,id+' '+key+' stayed Korean: '+val);
   }
  }
 }finally{await useLanguage('ko');}
});

test('main.js defaults 0.4 live FPS meter OFF and wires Developer toggle while leaving 0.3 unchanged',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(main,/liveFpsVisible\s*=\s*versionRoute\.edition==='moonforest-0\.4'\?readLiveFps\(equipmentStorage,location\.search\):compactMeterEnabled/);
 assert.match(main,/liveFps:\{get:\(\)=>liveFpsVisible,set:setLiveFpsVisible\}/);
});
