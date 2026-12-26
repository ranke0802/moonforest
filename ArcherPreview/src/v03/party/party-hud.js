// Who is being played (0.4, chapter 2): the two companions' pictures with their health, and the saint's healing button.
// A tap on the other picture, or Tab, changes hands. Text and styles are written only when they change.
import {t} from '../i18n.js';
import {personTitle} from '../party-gear.js';
import {PORTRAITS} from '../portraits.js';

const FACE=Object.freeze({elena:'saint',joachim:'joachim',rika:'hero'});
const STYLE_ID='v03-party-style';
const CSS=`
/* Below the minimap, however low the window is (its box: hud-raster-v1.css); in the middle of the edge where there is room. */
.v03-party{--map-end:calc(env(safe-area-inset-top) + 124px + clamp(96px,calc(11vw / var(--v03-ui,1)),140px));position:fixed;z-index:25;right:max(26px,env(safe-area-inset-right));top:max(calc(50% - 80px),var(--map-end));display:grid;gap:22px;pointer-events:none}
.v03-party[hidden],.v03-party-heal[hidden]{display:none!important}
html[data-v03-talk] .v03-party,html[data-v03-talk] .v03-party-heal,html[data-loading] .v03-party,html[data-loading] .v03-party-heal{visibility:hidden}
.v03-party button{all:unset;box-sizing:border-box;pointer-events:auto;cursor:pointer;position:relative;width:58px;height:58px;border-radius:50%;background:var(--mf-disc-face,#524937);border:2px solid var(--mf-disc-rim,#dfb481);opacity:.64;transition:transform .16s ease,opacity .16s ease;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.v03-party button:focus-visible{outline:2px solid #fff2ce;outline-offset:2px}
.v03-party button.is-active{opacity:.88;transform:translateX(-10px) scale(1.12);border-color:#ffe7a6;cursor:default}
.v03-party button:active:not(.is-active){transform:scale(var(--mf-press-scale,.94))}
.v03-party button.is-mended .face{animation:v03-party-mend 1.1s ease-out}
.v03-party button.is-mended .life{animation:v03-party-mend-bar 1.1s ease-out}
@keyframes v03-party-mend{0%{box-shadow:0 0 0 0 #8dffa0}18%{box-shadow:0 0 0 5px #8dffa0cc,0 0 18px 6px #8dffa099}100%{box-shadow:0 0 0 12px #8dffa000}}
@keyframes v03-party-mend-bar{0%,55%{filter:brightness(1.7)}100%{filter:none}}
@media (prefers-reduced-motion:reduce){.v03-party button.is-mended .face,.v03-party button.is-mended .life{animation:none}}
.v03-party button.is-down{filter:grayscale(1) brightness(.6)}
.v03-party .face{position:absolute;inset:0;border-radius:50%;overflow:hidden;background:radial-gradient(circle at 50% 35%,#7d7058,#3b3427)}
.v03-party .face img{position:absolute;left:50%;top:0;width:150%;transform:translateX(-50%);max-width:none;pointer-events:none;user-select:none;-webkit-user-drag:none}
/* Hands cannot change again yet: the same shade as on her light's button, running out round the picture. */
.v03-party .cool{position:absolute;inset:0;border-radius:50%;background:conic-gradient(#000a calc(var(--wait,0)*1turn),#0000 0);pointer-events:none}
.v03-party .cool[hidden],.v03-party button:is(.is-active,.is-gone,.is-called) .cool{display:none}
.v03-party .life{position:absolute;left:8%;right:8%;bottom:-7px;height:6px;border-radius:4px;background:#1d1912;border:1px solid #0008;overflow:hidden}
.v03-party .life i{display:block;height:100%;width:100%;background:#8fd06a;transform-origin:left;transition:transform .2s ease}
.v03-party .life i.is-low{background:#e2673f}
/* Under the health, a thinner line: the breath (stamina) of each (user 2026-12-23). */
.v03-party .wind{position:absolute;left:14%;right:14%;bottom:-13px;height:4px;border-radius:3px;background:#1d1912;border:1px solid #0008;overflow:hidden}
.v03-party .wind i{display:block;height:100%;width:100%;background:#e9c65a;transform-origin:left;transition:transform .12s linear}
.v03-party .wind i.is-low{background:#b98a3a}
/* A blessing on them: one small sign at the right of the picture, its time running out round it. */
.v03-party .buff{position:absolute;right:-10px;top:-6px;width:19px;height:19px;border-radius:50%;display:grid;place-items:center;color:#3a2a10;background:radial-gradient(circle at 50% 40%,#ffeeb4,#e3b14e);box-shadow:0 0 0 1px #2a1f10,0 0 8px #ffd77a88;pointer-events:none}
.v03-party .buff[hidden]{display:none}
.v03-party .buff svg{width:62%;height:62%;fill:currentColor}
.v03-party .buff::after{content:"";position:absolute;inset:-3px;border-radius:50%;background:conic-gradient(#ffe28a calc(var(--bless,0)*1turn),#0008 0);-webkit-mask:radial-gradient(closest-side,#0000 calc(100% - 2.5px),#000 calc(100% - 1.5px));mask:radial-gradient(closest-side,#0000 calc(100% - 2.5px),#000 calc(100% - 1.5px))}
.v03-party.is-fading .buff{animation:v03-party-fade 1s ease-in-out infinite}
@keyframes v03-party-fade{50%{opacity:.35}}
.v03-party kbd{position:absolute;right:calc(100% + 6px);top:50%;transform:translateY(-50%);min-width:20px;height:20px;padding:0 5px;display:grid;place-items:center;font:calc(13px * var(--hud-text,1))/1 var(--v03-font,inherit);color:var(--mf-disc-ink,#ebd1aa);background:#241e14cc;border:1px solid #dfb48166;border-radius:4px}
.v03-party button.is-active kbd{display:none}
#app[data-hud-input=touch] .v03-party kbd{display:none}
.v03-party-heal .bless{position:absolute;inset:-5px;border-radius:50%;background:conic-gradient(#ffe28a calc(var(--bless,0)*1turn),#0000 0);-webkit-mask:radial-gradient(closest-side,#0000 calc(100% - 4px),#000 calc(100% - 3px));mask:radial-gradient(closest-side,#0000 calc(100% - 4px),#000 calc(100% - 3px));pointer-events:none}
.v03-party-heal.is-blessed{box-shadow:0 0 12px #ffd77a55}
.v03-party-heal.is-held{transform:scale(.92)}
#app[data-hud-input=touch] .v03-party-heal kbd{display:none}
/* One who is gone: the picture without light. One who can be called: it glows. */
.v03-party button.is-gone{cursor:default;opacity:.62}
.v03-party button.is-gone .face img{filter:grayscale(1) brightness(.5)}
.v03-party button.is-gone :is(.life,.wind,.buff){visibility:hidden}
.v03-party button.is-shut kbd{display:none}
.v03-party button.is-called{opacity:1;border-color:#d9b8ff;animation:v03-party-call 1.1s ease-in-out infinite}
@keyframes v03-party-call{50%{box-shadow:0 0 22px 6px #c9a0ffcc;transform:scale(1.14)}}
.v03-party button.is-new{animation:v03-party-new .9s ease-out 2}
@keyframes v03-party-new{50%{box-shadow:0 0 0 7px #ffe7a655}}
.v03-party-heal{all:unset;box-sizing:border-box;position:fixed;right:144px;bottom:calc(env(safe-area-inset-bottom) + 18px);width:40px;height:40px;border-radius:50%;z-index:27;display:grid;place-items:center;cursor:pointer;color:var(--mf-disc-ink,#ebd1aa);touch-action:manipulation;-webkit-tap-highlight-color:transparent}
/* As clear as every other button (user 2026-12-23), blessed or not: only the ring of the time left keeps its full light. */
.v03-party-heal::before{content:"";position:absolute;inset:0;box-sizing:border-box;border-radius:50%;background:var(--mf-disc-face,#524937);border:2px solid var(--mf-disc-rim,#dfb481);opacity:var(--mf-touch-art,.58);transition:opacity .12s ease;pointer-events:none}
.v03-party-heal:is(.is-held,:active)::before{opacity:var(--mf-touch-art-press,.84)}
.v03-party-heal svg{position:relative;width:58%;height:58%;fill:currentColor;opacity:.86;pointer-events:none}
.v03-party-heal .cool{position:absolute;inset:0;border-radius:50%;background:conic-gradient(#0009 calc(var(--left,0)*1turn),#0000 0);pointer-events:none}
.v03-party-heal kbd{position:absolute;left:calc(100% + 5px);top:50%;transform:translateY(-50%);min-width:20px;height:20px;display:grid;place-items:center;padding:0 4px;font:calc(13px * var(--hud-text,1))/1 var(--v03-font,inherit);background:#241e14cc;border:1px solid #dfb48166;border-radius:4px}
#app[data-hud-input=touch] .v03-party-heal{right:auto;bottom:auto;left:calc(80% - env(safe-area-inset-right)*.5);top:calc(64% - env(safe-area-inset-bottom)*.4);width:var(--hud-v1-small,60px);height:var(--hud-v1-small,60px);transform:translate(-50%,-50%)}
/* On a phone: beside the minimap, side by side, clear of the potion and the map (user's screen, 2026-12-22). */
#app[data-hud-input=touch] .v03-party{display:flex;gap:16px;right:calc(env(safe-area-inset-right) + 126px);top:calc(env(safe-area-inset-top) + 88px)}
#app[data-hud-input=touch] .v03-party button.is-active{transform:scale(1.1)}
#app[data-hud-input=touch] .v03-party button{width:48px;height:48px}
@media (max-height:540px){.v03-party{--map-end:calc(env(safe-area-inset-top) + 184px);gap:20px}.v03-party button{width:46px;height:46px}#app[data-hud-input=touch] .v03-party button{width:44px;height:44px}}
/* Elena throws light: her attack button shows it instead of the sword. In the saddle it is the horse's charge, for her as for everyone. */
#app[data-party=light]:not([data-v03-riding=mounted]) #attack-button>.hud-v1-sprite{visibility:hidden}
#app[data-party=light]:not([data-v03-riding=mounted]) #attack-button::before,#app[data-party=light]:not([data-v03-riding=mounted]) #attack-button::after{content:""!important;position:absolute;pointer-events:none;box-sizing:border-box;left:0;top:0;width:100%;height:100%}
#app[data-party=light]:not([data-v03-riding=mounted]) #attack-button::before{border-radius:50%;background:var(--mf-disc-face,#524937);border:2px solid var(--mf-disc-rim,#dfb481);opacity:var(--mf-touch-art,.62)}
#app[data-party=light]:not([data-v03-riding=mounted]) #attack-button::after{background:#fff1c4;opacity:.92;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 1.5c.9 6 3.6 8.7 9.6 9.6v1.8c-6 .9-8.7 3.6-9.6 9.6-.9-6-3.6-8.7-9.6-9.6v-1.8c6-.9 8.7-3.6 9.6-9.6Z'/%3E%3Ccircle cx='19.2' cy='4.8' r='1.5'/%3E%3Ccircle cx='4.6' cy='19' r='1.2'/%3E%3C/svg%3E") center/52% no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 1.5c.9 6 3.6 8.7 9.6 9.6v1.8c-6 .9-8.7 3.6-9.6 9.6-.9-6-3.6-8.7-9.6-9.6v-1.8c6-.9 8.7-3.6 9.6-9.6Z'/%3E%3Ccircle cx='19.2' cy='4.8' r='1.5'/%3E%3Ccircle cx='4.6' cy='19' r='1.2'/%3E%3C/svg%3E") center/52% no-repeat}
#app[data-party=light]:not([data-v03-riding=mounted]) #attack-button:is([data-hud-sprite-state=press],[data-hud-sprite-state=held])::before{opacity:.95;border-color:#ffe7a6}
#app[data-hud-input=pc][data-party=light]:not([data-v03-riding=mounted]) #attack-button::before,#app[data-hud-input=pc][data-party=light]:not([data-v03-riding=mounted]) #attack-button::after{width:40px;height:40px}
html:has(.v03-party:not([hidden])) .v03-tip{right:max(118px,env(safe-area-inset-right))}
@media (pointer:coarse){html:has(.v03-party:not([hidden])) .v03-tip{right:auto}}
@media (prefers-reduced-motion:reduce){.v03-party button,.v03-party .life i,.v03-party .wind i{transition:none}.v03-party button.is-new,.v03-party button.is-called,.v03-party.is-fading .buff{animation:none}}
`;
// Two strokes going up: breath that comes back faster.
const RISE='M12 2.500 20 10.500H15.200V13.500H8.800V10.500H4ZM8.800 15.500H15.200V18H8.800ZM8.800 20H15.200V21.500H8.800Z';
// The plain healing cross every player knows (user, 2026-12-24).
const CROSS='M9.7 2.5h4.6a1.3 1.3 0 0 1 1.3 1.3v4.6h4.6a1.3 1.3 0 0 1 1.3 1.3v4.6a1.3 1.3 0 0 1-1.3 1.3h-4.6v4.6a1.3 1.3 0 0 1-1.3 1.3H9.7a1.3 1.3 0 0 1-1.3-1.3v-4.6H3.8a1.3 1.3 0 0 1-1.3-1.3V9.7a1.3 1.3 0 0 1 1.3-1.3h4.6V3.8a1.3 1.3 0 0 1 1.3-1.3Z';

// onSkill(held): the light's button goes down and up (a tap heals, a hold blesses).
export function createPartyHud({doc,host,onPick=()=>{},onSkill=()=>{}}){
 if(!doc.getElementById(STYLE_ID)){const style=doc.createElement('style');style.id=STYLE_ID;style.textContent=CSS;doc.head.append(style);}
 const root=doc.createElement('div');root.className='v03-party';root.hidden=true;
 const heal=doc.createElement('button');heal.type='button';heal.className='v03-party-heal';heal.hidden=true;
 heal.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${CROSS}"/></svg><span class="cool"></span><span class="bless"></span><kbd>F</kbd>`;
 const press=event=>{event.preventDefault();event.stopPropagation();try{heal.setPointerCapture?.(event.pointerId);}catch{/* a finger already gone */}heal.classList.add('is-held');onSkill(true);};heal.addEventListener('pointerdown',press);
 const let_go=event=>{if(!heal.classList.contains('is-held'))return;event.preventDefault();event.stopPropagation();heal.classList.remove('is-held');onSkill(false);};
 for(const kind of ['pointerup','pointercancel','lostpointercapture'])heal.addEventListener(kind,let_go);
 heal.addEventListener('contextmenu',event=>event.preventDefault());
 heal.addEventListener('click',event=>{event.stopPropagation();if(event.detail===0){onSkill(true);onSkill(false);}});
 host.append(root,heal);
 const rows=new Map();let active=null,left=-1,names='',blessed=0,waits=0;const last={members:null,who:null,shown:null,heals:null,ghost:null,call:null,swap:null};
 function row(id){
  const button=doc.createElement('button');button.type='button';button.dataset.member=id;
  const face=doc.createElement('span'),img=doc.createElement('img'),life=doc.createElement('span'),fill=doc.createElement('i'),wind=doc.createElement('span'),air=doc.createElement('i'),buff=doc.createElement('span'),key=doc.createElement('kbd'),cool=doc.createElement('span');
  face.className='face';img.alt='';img.decoding='async';img.src=PORTRAITS[FACE[id]]??'';face.append(img);life.className='life';life.append(fill);wind.className='wind';wind.append(air);buff.className='buff';buff.hidden=blessed<=0;buff.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${RISE}"/></svg>`;buff.title=t('party.blessed');key.textContent='Tab';cool.className='cool';cool.hidden=waits<=0;
  button.append(face,cool,life,wind,buff,key);
  button.addEventListener('pointerdown',event=>{event.preventDefault();event.stopPropagation();onPick(id);});
  button.addEventListener('click',event=>{event.stopPropagation();if(event.detail===0)onPick(id);});
  root.append(button);return {button,fill,air,buff,cool,hp:-1,wind:-1};
 }
 return {
  element:root,
  set({members,active:who,shown,heals,fresh=null,ghost=null,call=null,swap=true}){
   // Asked every frame: nothing new, nothing to do (a new roster is a new list).
   if(!fresh&&members===last.members&&who===last.who&&shown===last.shown&&heals===last.heals&&ghost===last.ghost&&call===last.call&&swap===last.swap)return;
   last.members=members;last.who=who;last.shown=shown;last.heals=heals;last.ghost=ghost;last.call=call;last.swap=swap;
   // The pictures stay built while the game waits (the HUD editor shows and moves them then).
   const list=[...members,...[ghost,call].filter(id=>id&&!members.includes(id))];const key=list.join();
   if(key!==names){names=key;for(const [id,item] of rows)if(!list.includes(id)){item.button.remove();rows.delete(id);}for(const id of list)if(!rows.has(id))rows.set(id,row(id));active=null;}
   // One companion alone needs no pictures to choose from.
   const hide=!shown||list.length<2;if(root.hidden!==hide)root.hidden=hide;
   if(who!==active){active=who;for(const [id,item] of rows){item.button.classList.toggle('is-active',id===who);item.button.setAttribute('aria-pressed',String(id===who));}}
   for(const [id,item] of rows){const mode=id===ghost?'gone':id===call?'called':!swap?'shut':'';if(item.mode!==mode){item.mode=mode;for(const name of ['gone','called','shut'])item.button.classList.toggle('is-'+name,mode===name);}
    // What they are called goes with the story (i18n.js speaker).
    const label=(personTitle(id)??id)+(mode||id===who?'':' · '+t('party.swap'));if(item.label!==label){item.label=label;item.button.setAttribute('aria-label',label);item.button.title=label;}}
   if(fresh&&rows.has(fresh)){const button=rows.get(fresh).button;button.classList.remove('is-new');void button.offsetWidth;button.classList.add('is-new');}
   const noHeal=!shown||!heals;if(heal.hidden!==noHeal){heal.hidden=noHeal;heal.title=t('party.heal');heal.setAttribute('aria-label',t('party.heal'));}
  },
  life(id,ratio){const item=rows.get(id);if(!item)return;const v=Math.round(Math.max(0,Math.min(1,ratio))*200)/200;if(v===item.hp)return;item.hp=v;item.fill.style.transform=`scaleX(${v})`;item.fill.classList.toggle('is-low',v<.35);item.button.classList.toggle('is-down',v<=0);},
  // Her light has reached this one: the picture and its bar say so.
  mended(id){const button=rows.get(id)?.button;if(!button)return;button.classList.remove('is-mended');void button.offsetWidth;button.classList.add('is-mended');},
  // Stamina of each, 0..1.
  breath(id,ratio){const item=rows.get(id);if(!item)return;const v=Math.round(Math.max(0,Math.min(1,ratio))*50)/50;if(v===item.wind)return;item.wind=v;item.air.style.transform=`scaleX(${v})`;item.air.classList.toggle('is-low',v<.25);},
  // Until hands may change again, 0..1.
  waiting(ratio){const v=ratio>0?Math.max(.02,Math.round(ratio*50)/50):0;if(v===waits)return;if((v>0)!==(waits>0))for(const item of rows.values())item.cool.hidden=!(v>0);waits=v;root.style.setProperty('--wait',String(v));},
  cooldown(ratio){const v=Math.round(ratio*50)/50;if(v===left)return;left=v;heal.style.setProperty('--left',String(v));},
  // The blessing's time left, 0..1: a gold ring round the button, and a small sign with the same ring on every picture. It blinks at the end.
  blessing(ratio){const v=ratio>0?Math.max(1/90,Math.round(ratio*90)/90):0;if(v===blessed)return;if((v>0)!==(blessed>0)){for(const item of rows.values())item.buff.hidden=!(v>0);heal.classList.toggle('is-blessed',v>0);}
   blessed=v;heal.style.setProperty('--bless',String(v));root.style.setProperty('--bless',String(v));root.classList.toggle('is-fading',v>0&&v<.09);},
  dispose(){root.remove();heal.remove();rows.clear();},
 };
}
