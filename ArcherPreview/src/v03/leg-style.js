// Player-facing Rika leg appearance setting: 'stockings' (default) or 'bare'.
// Kept outside src/v03/rika-new/ so turning ?rika=old keeps all rika-new code unloaded.
export const LEG_STYLES=Object.freeze(['stockings','bare']);
export const LEG_STYLE_KEY='moonforest:rika-legs:v1';
const listeners=new Set();
let chosen=null;

const store=()=>{try{return (globalThis.window??globalThis).localStorage??null;}catch{return null;}};

/** Active leg style: ?legs=stockings|bare, else saved preference, else 'stockings'. */
export function legStyleChoice(){
 if(chosen===null){
  let said=null;
  try{said=new URLSearchParams((globalThis.window??globalThis).location?.search??'').get('legs');}catch{/* ignore */}
  if(!LEG_STYLES.includes(said))try{said=store()?.getItem(LEG_STYLE_KEY)??null;}catch{/* ignore */}
  chosen=LEG_STYLES.includes(said)?said:'stockings';
 }
 return chosen;
}

/** Updates all active Rika bodies immediately and persists to localStorage. */
export function chooseLegStyle(id){
 if(!LEG_STYLES.includes(id))return false;
 chosen=id;
 try{store()?.setItem(LEG_STYLE_KEY,id);}catch{/* ignore */}
 for(const fn of listeners)try{fn(id);}catch{/* ignore */}
 return true;
}

/** Tests only: re-read from URL/localStorage on next query. */
export function forgetLegStyle(){chosen=null;}

/** Registers a live Rika stockings callback; returns an unsubscribe function. */
export function registerLegStyleListener(fn){
 listeners.add(fn);
 return ()=>listeners.delete(fn);
}

/**
 * Mounts the player-facing "다리: 스타킹 / 맨다리" setting outside the Developer section
 * (in Display / Camera section) so changing it updates immediately and persists.
 */
export function mountLegStyleSetting({doc,host,t,onChange=null}){
 if(!doc||!host||host.querySelector('#v04-rika-legs-options'))return null;
 const displayBody=host.querySelector('.settings-display-options')?.closest('.settings-section')?.querySelector('.settings-section-body')??host;
 const box=doc.createElement('div');
 box.id='v04-rika-legs-options';
 box.className='camera-zoom-options';
 const row=doc.createElement('label');
 row.className='camera-zoom-row';
 const label=doc.createElement('span');
 label.textContent=t('settings.rikaLegs');
 const select=doc.createElement('select');
 select.id='v04-rika-legs-select';
 const cur=legStyleChoice();
 for(const [value,key] of [['stockings','settings.rikaLegsStockings'],['bare','settings.rikaLegsBare']]){
  const opt=doc.createElement('option');
  opt.value=value;
  opt.textContent=t(key);
  if(value===cur)opt.selected=true;
  select.append(opt);
 }
 try{select.value=cur;}catch{/* linkedom select.value is read-only */}
 select.addEventListener('change',()=>{
  const next=select.value||select.options?.[select.selectedIndex]?.value;
  if(!chooseLegStyle(next)){try{select.value=legStyleChoice();}catch{/* ignore */}}
  onChange?.(legStyleChoice());
 });
 row.append(label,select);
 box.append(row);
 const anchor=displayBody.querySelector('#camera-zoom-options')??displayBody.querySelector('.settings-display-options');
 if(anchor)anchor.after(box);else displayBody.append(box);
 return {element:box,select,dispose(){box.remove();}};
}
