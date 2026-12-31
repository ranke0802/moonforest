// 0.4 settings organization (notes/settings-table.md, 2026-12-31):
// Moves developer/comparison controls into one collapsed "개발자" (Developer) section at the bottom,
// hides prototype-only readouts without breaking DOM IDs or handlers, keeps all controls functional,
// and manages the on-screen FPS/memory meter preference (off by default in 0.4).
export const LIVE_FPS_KEY='moonforest:v04:live-fps:v1';

export function readLiveFps(storage=null,search=globalThis.location?.search??''){
 try{
  const q=new URLSearchParams(search).get('fps');
  if(q==='1')return true;
  if(q==='0')return false;
 }catch{/* ignore invalid search */}
 try{return storage?.getItem?.(LIVE_FPS_KEY)==='1';}catch{return false;}
}

export function writeLiveFps(storage,on){
 try{
  if(on)storage?.setItem?.(LIVE_FPS_KEY,'1');
  else storage?.removeItem?.(LIVE_FPS_KEY);
 }catch{/* ignore storage failure */}
}

const sectionOf=(host,selector)=>host?.querySelector(selector)?.closest('.settings-section')??null;

export function organizeDeveloperSettings({doc,dialog,host,t,liveFps=false,onLiveFps=null}){
 if(!doc||!dialog||!host||host.querySelector('#v04-developer-settings'))return null;
 const make=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};

 const dev=make('details','settings-section v04-developer-settings');dev.id='v04-developer-settings';dev.open=false;
 const devSummary=make('summary','',t('settings.developer'));
 const devBody=make('div','settings-section-body');
 dev.append(devSummary,devBody);

 // 19. On-screen FPS & memory meter toggle (off by default in 0.4; stored in localStorage).
 const fpsRow=make('label','v03-slowfx-row mf-a11y-row v04-live-fps-row');
 const fpsBox=make('input');fpsBox.id='v04-live-fps-toggle';fpsBox.type='checkbox';fpsBox.checked=!!liveFps;
 fpsBox.addEventListener('change',()=>onLiveFps?.(fpsBox.checked));
 fpsRow.append(fpsBox,make('span','',t('settings.liveFps')));
 const fpsNote=make('small','mf-a11y-note',t('settings.liveFpsNote'));
 devBody.append(fpsRow,fpsNote);

 // 1 & 2. Character/map switcher -> Developer (collapsed); hide prototype Vanguard readout (IDs preserved).
 const charSection=sectionOf(host,'.character-info');
 if(charSection){
  const info=charSection.querySelector('.character-info');
  if(info){
   for(const sel of ['.eyebrow','h1','.status-pill','.target-status','.character-caption']){
    const el=info.querySelector(sel);if(el)el.hidden=true;
   }
  }
  charSection.open=false;
  devBody.append(charSection);
 }

 // 3, 4 & 5. Display · Camera: keep player controls (including #camera-zoom-options
 // with min/max zoom rows & first-person toggle) and rescue backpedal from #camera-follow-options;
 // move remaster/time-of-day/plains-distance/character-style/head-follow into Developer.
 const displaySection=sectionOf(host,'.settings-display-options');
 const devDisplay=make('details','settings-section');devDisplay.id='v04-developer-display';devDisplay.open=false;
 const devDisplayBody=make('div','settings-section-body');
 devDisplay.append(make('summary','',t('settings.developerDisplay')),devDisplayBody);
 if(displaySection){
  const displayBody=displaySection.querySelector('.settings-section-body');
  const followBox=displaySection.querySelector('#camera-follow-options');
  const backpedalInput=followBox?.querySelector('#move-backpedal');
  const backpedalRow=backpedalInput?.closest('.camera-zoom-row');
  if(backpedalRow&&displayBody){
   const backpedalNote=backpedalRow.nextElementSibling?.tagName==='SMALL'?backpedalRow.nextElementSibling:null;
   const keepBackpedal=make('div','camera-zoom-options');keepBackpedal.id='camera-backpedal-options';
   keepBackpedal.append(backpedalRow);if(backpedalNote)keepBackpedal.append(backpedalNote);
   followBox.before(keepBackpedal);
  }
  const plainsBox=displaySection.querySelector('#plains-view-distance-select')?.closest('.camera-zoom-options')??null;
  for(const node of [
   displaySection.querySelector('.v03-remaster-time-row'),
   displaySection.querySelector('.v03-remaster-mode-row'),
   displaySection.querySelector('.v03-remaster-ink-row'),
   plainsBox,
   displaySection.querySelector('#open-character-style'),
   followBox,
  ])if(node)devDisplayBody.append(node);
 }
 if(devDisplayBody.childNodes.length)devBody.append(devDisplay);

 // 6 & 7. Visual effects: keep season, all on/off, outline strength; move 16 individual toggles into Developer.
 const lookSection=host.querySelector('#v04-look-settings');
 if(lookSection){
  const lookDetail=make('details','settings-section');lookDetail.id='v04-look-detail-settings';lookDetail.open=false;
  const lookDetailBody=make('div','settings-section-body');
  lookDetail.append(make('summary','',t('settings.developerLook')),lookDetailBody);
  const toggles=[...lookSection.querySelectorAll('input[data-look]')];
  for(const input of toggles){
   const row=input.closest('label');if(!row)continue;
   const note=row.nextElementSibling?.tagName==='SMALL'?row.nextElementSibling:null;
   lookDetailBody.append(row);if(note)lookDetailBody.append(note);
  }
  if(lookDetailBody.childNodes.length)devBody.append(lookDetail);
 }

 // 9 & 10. Performance diagnostics (includes HUD blur, Rika look, load trace, bench) -> Developer.
 const perfSection=sectionOf(host,'#frame-diagnostics-options');
 if(perfSection){perfSection.open=false;devBody.append(perfSection);}

 // 11, 12, 13. Common speed, boss patterns, warrior v2 motion speeds -> Developer.
 for(const sec of [
  host.querySelector('#common-speed-settings'),
  sectionOf(host,'#open-boss-patterns'),
  host.querySelector('#v2-motion-settings'),
 ])if(sec){sec.open=false;devBody.append(sec);}

 // 14. Monster motion catalog -> hide prototype list (keep DOM nodes intact).
 const catalogSection=host.querySelector('#monster-motion-settings');
 if(catalogSection){catalogSection.open=false;catalogSection.hidden=true;devBody.append(catalogSection);}

 // 15. Controls section: keep for player, simplify title to "조작 안내" (localized).
 const controlsSection=sectionOf(host,'#help-toggle');
 if(controlsSection){
  const summary=controlsSection.querySelector(':scope > summary');
  if(summary)summary.textContent=t('settings.controls');
 }

 // 16 & 17. Current state: hide prototype tags/footer, keep update/build panel inside Developer.
 const stateSection=host.querySelector('#current-state-settings');
 if(stateSection){
  for(const sel of ['#build-tag','.scene-footer','#player-combat-status']){
   const el=stateSection.querySelector(sel);if(el)el.hidden=true;
  }
  const summary=stateSection.querySelector(':scope > summary');
  if(summary)summary.textContent=t('settings.version');
  stateSection.open=false;
  devBody.append(stateSection);
 }

 // Authoring developer tools section (if mounted by main.js) -> Developer.
 const devToolsSection=host.querySelector('#developer-tools-settings');
 if(devToolsSection){devToolsSection.open=false;devBody.append(devToolsSection);}

 // Order top-level sections cleanly:
 // Display · Camera, Visual effects, Audio, Accessibility, Combat FX, Controls, Scenery, Credits, Developer, [Return to title].
 const scenerySection=[...host.children].find(el=>el.matches?.('details.settings-section')&&el.querySelector('.v03-restore-scenery'))??null;
 const leaveButton=host.querySelector(':scope > .v03-settings-leave');
 const ordered=[
  displaySection,
  lookSection,
  host.querySelector('#v03-audio-settings'),
  host.querySelector('#v03-accessibility-settings'),
  host.querySelector('.v03-slowfx'),
  controlsSection,
  scenerySection,
  host.querySelector('#v03-audio-credits'),
  dev,
 ].filter(Boolean);
 for(const sec of ordered)host.append(sec);
 if(leaveButton)host.append(leaveButton);

 return {
  element:dev,
  fpsToggle:fpsBox,
  syncLiveFps(on){fpsBox.checked=!!on;},
 };
}
