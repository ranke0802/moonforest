// Who is being played (0.4, chapter 2): the two companions' pictures with their health, and the saint's healing button.
// A tap on the other picture, or Tab, changes hands. Text and styles are written only when they change.
import {t} from '../i18n.js';
import {PORTRAITS} from '../portraits.js';

const FACE=Object.freeze({elena:'saint',joachim:'joachim',rika:'hero'});
const STYLE_ID='v03-party-style';
const CSS=`
.v03-party{position:fixed;z-index:25;right:max(16px,env(safe-area-inset-right));top:calc(50% - 74px);display:grid;gap:12px;pointer-events:none}
.v03-party[hidden],.v03-party-heal[hidden]{display:none!important}
html[data-v03-talk] .v03-party,html[data-v03-talk] .v03-party-heal,html[data-loading] .v03-party,html[data-loading] .v03-party-heal{visibility:hidden}
.v03-party button{all:unset;box-sizing:border-box;pointer-events:auto;cursor:pointer;position:relative;width:58px;height:58px;border-radius:50%;background:var(--mf-disc-face,#524937);border:2px solid var(--mf-disc-rim,#dfb481);opacity:.78;transition:transform .16s ease,opacity .16s ease;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.v03-party button:focus-visible{outline:2px solid #fff2ce;outline-offset:2px}
.v03-party button.is-active{opacity:1;transform:translateX(-10px) scale(1.12);border-color:#ffe7a6;cursor:default}
.v03-party button:active:not(.is-active){transform:scale(var(--mf-press-scale,.94))}
.v03-party button.is-down{filter:grayscale(1) brightness(.6)}
.v03-party .face{position:absolute;inset:0;border-radius:50%;overflow:hidden;background:radial-gradient(circle at 50% 35%,#7d7058,#3b3427)}
.v03-party .face img{position:absolute;left:50%;top:0;width:150%;transform:translateX(-50%);max-width:none;pointer-events:none;user-select:none;-webkit-user-drag:none}
.v03-party .life{position:absolute;left:8%;right:8%;bottom:-7px;height:6px;border-radius:4px;background:#1d1912;border:1px solid #0008;overflow:hidden}
.v03-party .life i{display:block;height:100%;width:100%;background:#8fd06a;transform-origin:left;transition:transform .2s ease}
.v03-party .life i.is-low{background:#e2673f}
.v03-party kbd{position:absolute;right:calc(100% + 6px);top:50%;transform:translateY(-50%);min-width:20px;height:20px;padding:0 5px;display:grid;place-items:center;font:11px/1 var(--v03-font,inherit);color:var(--mf-disc-ink,#ebd1aa);background:#241e14cc;border:1px solid #dfb48166;border-radius:4px}
.v03-party button.is-active kbd{display:none}
#app[data-hud-input=touch] .v03-party kbd,#app[data-hud-input=touch] .v03-party-heal .bless{position:absolute;inset:-5px;border-radius:50%;background:conic-gradient(#ffe28a calc(var(--bless,0)*1turn),#0000 0);-webkit-mask:radial-gradient(closest-side,#0000 calc(100% - 4px),#000 calc(100% - 3px));mask:radial-gradient(closest-side,#0000 calc(100% - 4px),#000 calc(100% - 3px));pointer-events:none}
.v03-party-heal.is-blessed{box-shadow:0 0 14px #ffd77acc}
.v03-party-heal.is-held{transform:scale(.92)}
.v03-party-heal kbd{display:none}
.v03-party button.is-new{animation:v03-party-new .9s ease-out 2}
@keyframes v03-party-new{50%{box-shadow:0 0 0 7px #ffe7a655}}
.v03-party-heal{all:unset;box-sizing:border-box;position:fixed;right:144px;bottom:calc(env(safe-area-inset-bottom) + 18px);width:44px;height:44px;border-radius:50%;z-index:27;display:grid;place-items:center;cursor:pointer;color:var(--mf-disc-ink,#ebd1aa);background:var(--mf-disc-face,#524937);border:2px solid var(--mf-disc-rim,#dfb481);touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.v03-party-heal svg{width:58%;height:58%;fill:currentColor;pointer-events:none}
.v03-party-heal .cool{position:absolute;inset:0;border-radius:50%;background:conic-gradient(#0009 calc(var(--left,0)*1turn),#0000 0);pointer-events:none}
.v03-party-heal kbd{position:absolute;left:calc(100% + 5px);top:50%;transform:translateY(-50%);min-width:20px;height:20px;display:grid;place-items:center;padding:0 4px;font:11px/1 var(--v03-font,inherit);background:#241e14cc;border:1px solid #dfb48166;border-radius:4px}
#app[data-hud-input=touch] .v03-party-heal{right:auto;bottom:auto;left:calc(80% - env(safe-area-inset-right)*.5);top:calc(64% - env(safe-area-inset-bottom)*.4);width:var(--hud-v1-small,60px);height:var(--hud-v1-small,60px);transform:translate(-50%,-50%)}
#app[data-hud-input=touch] .v03-party button{width:52px;height:52px}
@media (max-height:420px){.v03-party{top:calc(50% - 86px);gap:9px}.v03-party button{width:46px;height:46px}#app[data-hud-input=touch] .v03-party button{width:46px;height:46px}}
html:has(.v03-party:not([hidden])) .v03-tip{right:max(118px,env(safe-area-inset-right))}
@media (pointer:coarse){html:has(.v03-party:not([hidden])) .v03-tip{right:auto}}
@media (prefers-reduced-motion:reduce){.v03-party button,.v03-party .life i{transition:none}.v03-party button.is-new{animation:none}}
`;
const LEAF='M12 2c2.6 2.7 2.6 5.5 0 8.2C9.4 7.500 9.400 4.700 12 2Zm0 20c-2.600-2.700-2.600-5.500 0-8.200 2.600 2.700 2.600 5.500 0 8.200ZM2 12c2.700-2.600 5.500-2.600 8.200 0C7.500 14.600 4.700 14.600 2 12Zm20 0c-2.700 2.600-5.500 2.600-8.200 0 2.700-2.600 5.500-2.600 8.200 0Z';

// onSkill(held): the light's button goes down and up (a tap heals, a hold blesses).
export function createPartyHud({doc,host,onPick=()=>{},onSkill=()=>{}}){
 if(!doc.getElementById(STYLE_ID)){const style=doc.createElement('style');style.id=STYLE_ID;style.textContent=CSS;doc.head.append(style);}
 const root=doc.createElement('div');root.className='v03-party';root.hidden=true;
 const heal=doc.createElement('button');heal.type='button';heal.className='v03-party-heal';heal.hidden=true;
 heal.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${LEAF}"/></svg><span class="cool"></span><span class="bless"></span><kbd>F</kbd>`;
 const press=event=>{event.preventDefault();event.stopPropagation();try{heal.setPointerCapture?.(event.pointerId);}catch{/* a finger already gone */}heal.classList.add('is-held');onSkill(true);};heal.addEventListener('pointerdown',press);
 const let_go=event=>{if(!heal.classList.contains('is-held'))return;event.preventDefault();event.stopPropagation();heal.classList.remove('is-held');onSkill(false);};
 for(const kind of ['pointerup','pointercancel','lostpointercapture'])heal.addEventListener(kind,let_go);
 heal.addEventListener('contextmenu',event=>event.preventDefault());
 heal.addEventListener('click',event=>{event.stopPropagation();if(event.detail===0){onSkill(true);onSkill(false);}});
 host.append(root,heal);
 const rows=new Map();let active=null,left=-1,names='',blessed=0;
 function row(id){
  const button=doc.createElement('button');button.type='button';button.dataset.member=id;
  const face=doc.createElement('span'),img=doc.createElement('img'),life=doc.createElement('span'),fill=doc.createElement('i'),key=doc.createElement('kbd');
  face.className='face';img.alt='';img.decoding='async';img.src=PORTRAITS[FACE[id]]??'';face.append(img);life.className='life';life.append(fill);key.textContent='Tab';
  button.append(face,life,key);
  button.addEventListener('pointerdown',event=>{event.preventDefault();event.stopPropagation();onPick(id);});
  button.addEventListener('click',event=>{event.stopPropagation();if(event.detail===0)onPick(id);});
  root.append(button);return {button,fill,hp:-1};
 }
 return {
  element:root,
  set({members,active:who,shown,heals,fresh=null}){
   const list=shown?members:[];const key=list.join();
   if(key!==names){names=key;for(const [id,item] of rows)if(!list.includes(id)){item.button.remove();rows.delete(id);}for(const id of list)if(!rows.has(id))rows.set(id,row(id));active=null;}
   // One companion alone needs no pictures to choose from.
   const hide=list.length<2;if(root.hidden!==hide)root.hidden=hide;
   if(who!==active){active=who;for(const [id,item] of rows){item.button.classList.toggle('is-active',id===who);item.button.setAttribute('aria-pressed',String(id===who));item.button.setAttribute('aria-label',t('party.name.'+id)+(id===who?'':' · '+t('party.swap')));item.button.title=item.button.getAttribute('aria-label');}}
   if(fresh&&rows.has(fresh)){const button=rows.get(fresh).button;button.classList.remove('is-new');void button.offsetWidth;button.classList.add('is-new');}
   const noHeal=!shown||!heals;if(heal.hidden!==noHeal){heal.hidden=noHeal;heal.title=t('party.heal');heal.setAttribute('aria-label',t('party.heal'));}
  },
  life(id,ratio){const item=rows.get(id);if(!item)return;const v=Math.round(Math.max(0,Math.min(1,ratio))*200)/200;if(v===item.hp)return;item.hp=v;item.fill.style.transform=`scaleX(${v})`;item.fill.classList.toggle('is-low',v<.35);item.button.classList.toggle('is-down',v<=0);},
  cooldown(ratio){const v=Math.round(ratio*50)/50;if(v===left)return;left=v;heal.style.setProperty('--left',String(v));},
  // The blessing's time left, 0..1: a gold ring round the button.
  blessing(ratio){const v=Math.round(ratio*60)/60;if(v===blessed)return;blessed=v;heal.style.setProperty('--bless',String(v));heal.classList.toggle('is-blessed',v>0);},
  dispose(){root.remove();heal.remove();rows.clear();},
 };
}
