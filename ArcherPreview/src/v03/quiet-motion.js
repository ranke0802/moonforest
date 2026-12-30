import {fastOn} from '../fast-switch.js';

// Endless movements of the page in small steps (quiet-motion.css says why and how much), and the rim of the health bar that beats while little is left.
// The rim is dark for .3 s, bright for .6 s, dark for .6 s and so on, as the animation in v03.css drew it, but turned by a timer: nothing runs in between.
// Lifetime: the timer runs only while the bar says "low"; lowBeat(bar,false) or the bar's end stops it. Off: ?fast-steps=0 (or ?fast=0).
export const LOW_FIRST_MS=300,LOW_HALF_MS=600;
const on=fastOn('steps'),beats=new WeakMap();

/** In the page's root: whether the endless movements keep to every refresh of the screen, as before. */
export function markQuietMotion(root=globalThis.document?.documentElement){if(root&&!on)root.dataset.mfSmooth='';}

export function lowBeat(bar,low,{timers=globalThis,edition=globalThis.document?.documentElement?.dataset?.edition}={}){
 const beat=beats.get(bar);
 if(!low||!on||edition!=='moonforest-0.4'){
  if(beat){timers.clearTimeout(beat.timer);beats.delete(bar);bar.removeAttribute('data-beat');}
  return;
 }
 if(beat)return;
 const own={timer:null};beats.set(bar,own);
 const turn=()=>{if(bar.hasAttribute('data-beat'))bar.removeAttribute('data-beat');else bar.setAttribute('data-beat','');own.timer=timers.setTimeout(turn,LOW_HALF_MS);};
 own.timer=timers.setTimeout(turn,LOW_FIRST_MS);
}
