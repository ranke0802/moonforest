// 0.4 settings organization (settings-table.md, 2026-12-31):
// Developer/comparison controls live inside one collapsed "개발자" (Developer) section at the bottom,
// prototype readouts are hidden without breaking DOM IDs, player controls remain accessible,
// and the on-screen FPS meter defaults to OFF in 0.4 with localStorage + ?fps=1/0 override.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {setupSettingsPanel} from '../src/settings-panel.js';
import {CameraZoom,setupCameraZoomControls} from '../src/camera-zoom.js';
import {mountLookSettings} from '../src/v03/look/look-settings.js';
import {setupLook,disposeLook,LOOK_IDS} from '../src/v03/look/options.js';
import {mountRemasterSettings} from '../src/v03/remaster-theme.js';
import {LIVE_FPS_KEY,readLiveFps,writeLiveFps,organizeDeveloperSettings} from '../src/v03/settings-tidy.js';
import {LANGUAGES,t,useLanguage} from '../src/v03/i18n.js';

const memory=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};

function buildSettingsDom(page='../index.html'){
 const html=readFileSync(new URL(page,import.meta.url),'utf8');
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

  // Player controls kept in Display · Camera (including camera zoom min/max rows and rescued backpedal toggle)
  const display=topDetails[0];
  assert.ok(display.querySelector('#quality-select'),'quality kept');
  assert.ok(display.querySelector('#frame-rate-select'),'fps cap kept');
  assert.ok(display.querySelector('.camera-tools'),'camera zoom buttons kept');
  assert.ok(display.querySelector('#camera-zoom-options'),'camera zoom min/max options kept in player display');
  assert.ok(display.querySelector('#camera-pitch-options'),'upward pitch limit kept');
  assert.ok(display.querySelector('#move-backpedal'),'backpedal kept in player display');

  // Developer display controls moved into Developer (still exist with original IDs)
  for(const sel of ['#character-select','#v03-remaster-time-select','#v03-remaster-mode-select','#v03-remaster-ink-select','#plains-view-distance-select','#open-character-style','#camera-follow-options','#frame-diagnostics-options','#common-speed-settings','#open-boss-patterns','#v2-motion-settings','#current-state-settings']){
   assert.ok(dev.querySelector(sel),sel+' moved inside Developer');
   assert.equal(display.querySelector(sel),null,sel+' no longer in player display');
  }
  assert.equal(dev.querySelector('#camera-zoom-options'),null,'camera zoom options must not live inside Developer');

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

test('moonforest-0.4.html keeps camera min/max zoom rows outside Developer in Display · Camera, applies edits immediately, and persists them',async()=>{
 await useLanguage('ko');
 const {window,document,dialog,host}=buildSettingsDom('../moonforest-0.4.html');
 try{
  // Simulate main.js appending the first-person toggle into #camera-zoom-options before tidySettings runs.
  const fpLabel=document.createElement('label');
  const fpBox=document.createElement('input');fpBox.id='test-first-person-toggle';fpBox.type='checkbox';
  fpLabel.append(fpBox,' 최대 확대에서 1인칭으로 전환');
  document.getElementById('camera-zoom-options').append(fpLabel);

  organizeDeveloperSettings({doc:document,dialog,host,t,liveFps:false,onLiveFps(){}});
  const dev=host.querySelector('#v04-developer-settings');
  const display=host.querySelector('.settings-display-options').closest('.settings-section');
  const zoomBox=display.querySelector('#camera-zoom-options');
  assert.ok(zoomBox,'#camera-zoom-options stays inside Display · Camera');
  assert.equal(zoomBox.closest('#v04-developer-settings'),null,'#camera-zoom-options is outside Developer');
  assert.equal(dev.querySelector('#camera-zoom-options'),null,'Developer does not contain #camera-zoom-options');
  assert.equal(zoomBox.hidden,false,'#camera-zoom-options is not hidden');

  // Original camera slot: right after .camera-tools inside Display · Camera body
  const bodyChildren=[...display.querySelector('.settings-section-body').children];
  const toolsIdx=bodyChildren.indexOf(display.querySelector('.camera-tools'));
  const zoomIdx=bodyChildren.indexOf(zoomBox);
  assert.ok(toolsIdx>=0&&zoomIdx===toolsIdx+1,`#camera-zoom-options stays directly after .camera-tools (${toolsIdx} -> ${zoomIdx})`);

  // Both .camera-zoom-row rows and all four min/max controls + first-person toggle are visible outside Developer
  const rows=[...zoomBox.querySelectorAll('.camera-zoom-row')];
  assert.equal(rows.length,2,'both camera-zoom-row lines exist');
  for(const row of rows){
   assert.equal(row.hidden,false);
   assert.equal(row.closest('#v04-developer-settings'),null);
  }
  for(const id of ['camera-min-enabled','camera-min-zoom','camera-max-enabled','camera-max-zoom','apply-camera-zoom','reset-camera-zoom','camera-zoom-status','test-first-person-toggle']){
   const el=document.getElementById(id);
   assert.ok(el,id+' exists');
   assert.equal(el.closest('.settings-section'),display,id+' belongs to Display · Camera');
   assert.equal(el.closest('#v04-developer-settings'),null,id+' is outside Developer');
   assert.equal(el.hidden,false,id+' is visible');
  }

  // Live apply + persistence across reload (editing number directly, toggling limits, and reopening)
  const store=memory();
  const camera={radius:10,minZ:.05,lowerRadiusLimit:null,upperRadiusLimit:null};
  const zoomOpts={referenceRadius:17,storage:store,key:'moonforest-camera-zoom-world-v1',minZoom:1.3,defaultsVersion:4};
  const zoom=new CameraZoom(camera,zoomOpts);
  let changes=0;
  setupCameraZoomControls(zoom,{doc:document,onChange:()=>changes++});

  const minOn=document.getElementById('camera-min-enabled');
  const maxOn=document.getElementById('camera-max-enabled');
  const minIn=document.getElementById('camera-min-zoom');
  const maxIn=document.getElementById('camera-max-zoom');
  assert.equal(minIn.value,'1.3');
  assert.equal(maxIn.value,'10');

  // Change min/max values directly (change event applies immediately without requiring extra clicks)
  minIn.value='0.8';
  minIn.dispatchEvent(new window.Event('change'));
  assert.equal(zoom.settings.minZoom,0.8);
  assert.ok(Math.abs(camera.upperRadiusLimit-17/0.8)<1e-10,'upperRadiusLimit applied immediately');
  maxIn.value='6';
  maxIn.dispatchEvent(new window.Event('change'));
  assert.equal(zoom.settings.maxZoom,6);
  assert.ok(Math.abs(camera.lowerRadiusLimit-17/6)<1e-10,'lowerRadiusLimit applied immediately');
  assert.equal(changes,2);

  // Toggle max limit off -> immediate release + saved
  maxOn.checked=false;
  maxOn.dispatchEvent(new window.Event('change'));
  assert.equal(camera.lowerRadiusLimit,null,'max limit released immediately');
  assert.equal(maxIn.disabled,true);
  assert.equal(changes,3);

  // Simulate page reload: fresh CameraZoom + fresh DOM controls restore exact persisted values
  const reloadedCam={radius:10,minZ:.05,lowerRadiusLimit:null,upperRadiusLimit:null};
  const reloadedZoom=new CameraZoom(reloadedCam,zoomOpts);
  assert.equal(reloadedZoom.settings.minEnabled,true);
  assert.equal(reloadedZoom.settings.maxEnabled,false);
  assert.equal(reloadedZoom.settings.minZoom,0.8);
  assert.equal(reloadedZoom.settings.maxZoom,6);
  assert.ok(Math.abs(reloadedCam.upperRadiusLimit-17/0.8)<1e-10,'restored min limit persists');
  assert.equal(reloadedCam.lowerRadiusLimit,null,'restored max-disabled persists');
 }finally{disposeLook();delete globalThis.window;delete globalThis.document;}
});
