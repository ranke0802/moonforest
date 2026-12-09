import {townItemIcon} from './town-item-art.js';
import {itemName} from './town-items.js';
import {t} from './i18n.js';
import {releaseFocusAfterPointer} from './hud-focus.js';

// Touch uses on release. A hold (450 ms) opens the choice strip and disarms that release, including on
// devices that subsequently synthesize a click. The strip is a row of the registered potions above
// the button (so a mobile thumb never covers it; below only when there is no room above), chosen with
// one tap like the status window's gear (status-equipment.js), not a modal (2026-12-02 / 2026-12-09, user).
// The game keeps running: the strip is a quick choice, like the slots themselves.
// Layout is read once when it opens (the button's box and the strip's width), never in the frame.
export function createPotionHud({root,button,read,canDrink,use,canOpen,select,onPause,onLayout}){
 const doc=root.ownerDocument,win=doc.defaultView;
 const make=(tag,cls)=>{const el=doc.createElement(tag);if(cls)el.className=cls;return el;};
 const bar=make('div','mf-potion-bar'),choices=make('div','mf-potion-choices');
 const mobileArt=make('i','mf-potion-current'),count=button.querySelector('#potion-count');
 bar.setAttribute('role','group');choices.setAttribute('role','group');choices.hidden=true;root.append(choices);
 button.after(bar);button.append(mobileArt);
 let active=false,lastState=null,lastMask=-1,lastUnlocked=null,press=null,timer=null,ignoreClickUntil=0;
 const listeners=[];
 function listen(node,event,handler,capture=false){node.addEventListener(event,handler,capture);listeners.push(()=>node.removeEventListener(event,handler,capture));}
 function cancelPress(){win.clearTimeout(timer);timer=null;press=null;}
 function closeChoices(){if(choices.hidden)return;choices.hidden=true;choices.replaceChildren();button.setAttribute('aria-expanded','false');}
 function clear(){cancelPress();closeChoices();}
 const slotLabel=(slot,id)=>t('potion.slot',{n:slot+1})+' · '+(id?itemName(id):t('potion.empty'));
 function renderSlot(slot,id,amount){
  const number=make('kbd');number.textContent=String(slot+1);
  if(!id)return [number];
  const qty=make('small');qty.textContent=String(amount);
  return [number,townItemIcon(doc,id),qty];
 }
 const slotButtons=read().quickSlots.map((_,i)=>{
  const el=make('button');el.type='button';el.addEventListener('click',()=>{if(active&&canOpen())use(i);});listeners.push(releaseFocusAfterPointer(el));bar.append(el);return el;
 });
 function update(playing,unlocked){
  if(active!==playing){active=playing;root.toggleAttribute('data-potion-slots',playing);lastState=null;if(!playing)clear();onLayout?.();}
  if(!playing)return;
  const state=read();let mask=0;
  if(unlocked)for(let i=0;i<slotButtons.length;i++)if(canDrink(i))mask|=1<<i;
  if(state===lastState&&mask===lastMask&&unlocked===lastUnlocked)return;
  if(!unlocked)clear();
  lastState=state;lastMask=mask;lastUnlocked=unlocked;
  bar.setAttribute('aria-label',t('potion.slots'));
  for(const [i,el] of slotButtons.entries()){
   const id=state.quickSlots[i],amount=state.bag[id]??0,label=slotLabel(i,id)+(id?' · '+t('shop.inBag',{n:amount}):'');
   el.replaceChildren(...renderSlot(i,id,amount));el.title=label;el.setAttribute('aria-label',label);el.disabled=!(mask&(1<<i));
  }
  const selected=state.selectedQuickSlot,id=state.quickSlots[selected],amount=state.bag[id]??0;
  mobileArt.replaceChildren(...(id&&id!=='potion'?[townItemIcon(doc,id)]:[]));mobileArt.hidden=!id||id==='potion';
  if(count)count.textContent=String(amount);
  button.disabled=!unlocked||!id;
  button.title=slotLabel(selected,id)+' · '+t('shop.inBag',{n:amount})+' · '+t('potion.gesture');
  button.setAttribute('aria-label',button.title);button.setAttribute('aria-haspopup','true');
 }
 function showPicker(){
  if(!press)return;
  cancelPress();
  if(!active||button.disabled||!canOpen())return;
  const state=read();choices.replaceChildren();
  choices.setAttribute('aria-label',t('potion.choose'));
  state.quickSlots.forEach((id,slot)=>{
   if(!id)return;
   const qtyCount=state.bag[id]??0;
   const row=make('button'),qty=make('small');row.type='button';qty.textContent=String(qtyCount);
   row.setAttribute('aria-pressed',String(slot===state.selectedQuickSlot));row.dataset.potionChoice=String(slot);
   if(qtyCount<=0){row.dataset.empty='';row.disabled=true;}
   row.title=slotLabel(slot,id)+' ×'+qtyCount;row.setAttribute('aria-label',row.title);
   row.append(townItemIcon(doc,id),qty);
   row.addEventListener('click',()=>{if(!row.disabled&&select(slot)){closeChoices();lastState=null;update(active,lastUnlocked);}});
   choices.append(row);
  });
  if(!choices.childElementCount)return;
  // Above the button, centred on it, inside the window so a mobile thumb never covers it; below only when there is no room above.
  choices.hidden=false;button.setAttribute('aria-expanded','true');
  const box=button.getBoundingClientRect(),width=choices.offsetWidth,height=choices.offsetHeight,margin=12,gap=8;
  const viewWidth=win.innerWidth||root.clientWidth||0,viewHeight=win.innerHeight||root.clientHeight||0;
  const left=Math.max(margin,Math.min(Math.max(margin,viewWidth-margin-width),box.left+box.width/2-width/2));
  const above=box.top-gap-height,below=box.bottom+gap;
  const placeAbove=above>=margin||below+height>viewHeight-margin;
  const top=placeAbove?Math.max(margin,above):below;
  choices.dataset.placement=placeAbove?'above':'below';
  choices.style.left=Math.round(left)+'px';choices.style.top=Math.round(top)+'px';
 }
 // A tap anywhere else, Escape or a resize closes the strip (a choice closes it too).
 listen(doc,'pointerdown',e=>{if(!choices.hidden&&!choices.contains(e.target)&&!button.contains(e.target))closeChoices();},true);
 listen(doc,'keydown',e=>{if(e.key==='Escape'&&!choices.hidden){e.preventDefault();closeChoices();button.focus?.();}});
 listen(win,'resize',closeChoices);
 listen(button,'pointerdown',e=>{
  if(!active||button.disabled||press||e.button!==0||!canOpen())return;
  e.preventDefault();ignoreClickUntil=Date.now()+700;press={id:e.pointerId,x:e.clientX,y:e.clientY};
  try{button.setPointerCapture(e.pointerId);}catch{}
  timer=win.setTimeout(showPicker,450);
 });
 listen(button,'pointermove',e=>{if(press?.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>14)cancelPress();});
 listen(button,'pointerup',e=>{
  ignoreClickUntil=Date.now()+700;
  if(!press||e.pointerId!==press.id)return;
  e.preventDefault();cancelPress();if(active&&!button.disabled&&canOpen())use();
 });
 for(const event of ['lostpointercapture','pointercancel'])listen(button,event,e=>{if(press?.id===e.pointerId)cancelPress();});
 listen(button,'keydown',e=>{if(e.key==='Enter'||e.key===' ')ignoreClickUntil=0;});
 listen(button,'click',e=>{if(active&&e.detail===0&&!e.pointerType&&Date.now()>=ignoreClickUntil&&!button.disabled&&canOpen())use();});
 listen(button,'contextmenu',e=>e.preventDefault());
 listen(win,'blur',clear);listen(win,'pagehide',clear);
 listen(doc,'visibilitychange',()=>{if(doc.hidden)clear();});
 return {get open(){return !choices.hidden;},update,clear,dispose(){
  clear();for(const stop of listeners)stop();bar.remove();mobileArt.remove();choices.remove();root.removeAttribute('data-potion-slots');button.removeAttribute('aria-haspopup');button.removeAttribute('aria-expanded');
 }};
}
