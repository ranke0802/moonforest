// The shield button while the Chain of Light is worn (light-chain.js): a chain glyph over the button
// picture, its name in the labels, and the cooldown as a veil that shrinks (transform only). The
// labels the button had are put back when the chain is taken off. DOM is written only on change;
// the labels are checked twice a second (a character reload rewrites them in main.js).
// Aiming (a held press): a small crosshair at the screen centre, gold when the chain can take what
// it is on (a foe or a hook), pale when it would miss. It is `hidden` whenever no aim is held, so it
// costs no layer or animation then. The PC key hint names the chain's keys while it is worn.
import {t} from './i18n.js';
import {CHAIN_RULES} from './data/light-chain.js';

const SVG='http://www.w3.org/2000/svg';
const STEPS=48;
export function createChainHud(root){
 const doc=root?.ownerDocument,button=root?.querySelector?.('#guard-button');
 if(!doc||!button)return {update(){},sync(){},dispose(){},inspect:()=>null};
 const aim=doc.createElement('i');aim.className='v03-chain-aim';aim.setAttribute('aria-hidden','true');aim.hidden=true;
 for(const part of ['n','e','s','w','c']){const b=doc.createElement('b');b.className='v03-chain-aim-'+part;aim.append(b);}
 root.append(aim);
 let aimShown=false,aimHook='',aimY=null;
 const hint=()=>root.querySelector?.('.keyboard-hint small')??null;
 let hintPrior=null,hintNode=null;
 const badge=doc.createElement('i'),veil=doc.createElement('b'),svg=doc.createElementNS(SVG,'svg');
 badge.className='v03-chain-badge';badge.setAttribute('aria-hidden','true');badge.hidden=true;
 veil.className='v03-chain-cool';veil.hidden=true;
 svg.setAttribute('viewBox','0 0 32 32');
 for(const [x,cx] of [[3,10.5],[14,21.5]]){
  const link=doc.createElementNS(SVG,'rect');
  link.setAttribute('x',String(x));link.setAttribute('y','11');link.setAttribute('width','15');link.setAttribute('height','10');link.setAttribute('rx','5');
  link.setAttribute('transform',`rotate(-45 ${cx} 16)`);svg.append(link);
 }
 badge.append(svg,veil);button.append(badge);
 let on=false,shownStep=-1,prior=null,clock=0,expected=null;
 const label=()=>{const children=button.children;for(let i=0;i<children.length;i++){const child=children[i];if(child.tagName==='SPAN')return child;}return null;};
 function labels(){
  const name=t('item.light-chain');
  return {span:name,title:t('chain.buttonTitle',{seconds:CHAIN_RULES.cooldown}),aria:t('chain.buttonAria',{name}),hint:t('chain.keyHint')};
 }
 function riding(){return root.dataset?.v03Riding==='mounted';}
 function apply(){
  if(!on||riding())return;
  expected??=labels();
  const span=label();if(span&&span.textContent!==expected.span)span.textContent=expected.span;
  if(button.title!==expected.title)button.title=expected.title;
  if(button.getAttribute('aria-label')!==expected.aria)button.setAttribute('aria-label',expected.aria);
  const small=hint();
  if(small){
   if(small!==hintNode){hintNode=small;hintPrior=small.textContent;}
   if(small.textContent!==expected.hint){if(small.textContent!==hintPrior&&small.textContent!==expected.hint)hintPrior=small.textContent;small.textContent=expected.hint;}
  }
 }
 function showAim(on,hook){
  on=!!on;
  if(on!==aimShown){aimShown=on;aim.hidden=!on;}
  const value=on?(hook==='foe'||hook==='hook'?hook:'miss'):'';
  if(value!==aimHook){aimHook=value;if(value)aim.dataset.hook=value;else delete aim.dataset.hook;}
 }
 function set(value){
  value=!!value;if(value===on)return;on=value;
  if(on){
   prior={span:label()?.textContent??null,title:button.title,aria:button.getAttribute('aria-label')};
   expected=null;root.dataset.v03Offhand='chain';badge.hidden=false;apply();
  }else{
   delete root.dataset.v03Offhand;delete button.dataset.v03ChainCool;button.style.removeProperty('--chain-cool');badge.hidden=true;veil.hidden=true;shownStep=-1;showAim(false);
   if(prior&&!riding()){
    const span=label();if(span&&prior.span!==null)span.textContent=prior.span;
    button.title=prior.title;if(prior.aria===null)button.removeAttribute('aria-label');else button.setAttribute('aria-label',prior.aria);
   }
   if(hintNode&&hintPrior!==null&&hintNode.isConnected!==false)hintNode.textContent=hintPrior;
   prior=null;expected=null;hintNode=null;hintPrior=null;
  }
 }
 return {
  // equipped: the chain is worn; ratio: the cooldown left (1 just thrown .. 0 ready); aiming: a held
  // press shows the crosshair; hook: what it is on ('foe', 'hook' or 'miss').
  update(equipped,ratio=0,dt=0,aiming=false,hook='miss',screenY=CHAIN_RULES.aimScreenY){
   if(aiming&&screenY!==aimY){aimY=screenY;aim.style.top=(screenY*100)+'%';}
   set(equipped);showAim(on&&aiming,hook);if(!on)return;
   const step=ratio>0?Math.max(1,Math.ceil(Math.min(1,ratio)*STEPS)):0;
   if(step!==shownStep){
    shownStep=step;
    if(step){const frac=(step/STEPS).toFixed(4);veil.hidden=false;veil.style.transform=`scaleY(${frac})`;button.dataset.v03ChainCool='1';button.style.setProperty('--chain-cool',frac);}
    else{veil.hidden=true;delete button.dataset.v03ChainCool;button.style.removeProperty('--chain-cool');}
   }
   if((clock+=dt)>=.5){clock=0;apply();}
  },
  // A language change or a reload of the buttons: write the labels again.
  sync(){expected=null;apply();},
  inspect:()=>({on,step:shownStep,veil:!veil.hidden,label:label()?.textContent??null,aria:button.getAttribute('aria-label'),aim:aimShown,hook:aimHook||null,hint:hint()?.textContent??null}),
  dispose(){set(false);badge.remove();aim.remove();},
 };
}
