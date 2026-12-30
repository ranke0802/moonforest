// How strong the drawn line round every figure is (user 2026-12-30: "외곽선이 너무 튀는데 외곽선 톤을 내가 조절할 수 있게", "진하기를 조절하고 싶음"): the player's own choice, one number for
// all passes that draw ink: the hull (character-outlines.js), the authored hull of 0.3's Rika (character-style.js), the lines inside a figure (character-interior-ink.js), the new cape's line.
// 1: as it was drawn before; 0: none. Below 1 the ink lies thinner on what is behind it (blended), it does not change its colour. One stored key; nothing in a frame reads storage.
export const INK_TONE_KEY='moonforest:ink-tone:v1';
export const INK_TONE_DEFAULT=.75;
const listeners=new Set();let strength=1,storage=null,read=false;
const held=value=>Math.max(0,Math.min(1,Math.round(value*100)/100));
export function setupInkTone({store=null,fallback=INK_TONE_DEFAULT}={}){
 read=true;storage=store;try{storage??=globalThis.localStorage??null;}catch{storage=null;}
 strength=held(fallback);
 try{const raw=JSON.parse(storage?.getItem(INK_TONE_KEY)??'null');if(Number.isFinite(raw?.strength))strength=held(raw.strength);}catch{/* unreadable: as it comes */}
 for(const fn of listeners)fn(strength);return strength;
}
export const inkStrength=()=>strength;
export function setInkStrength(value){
 if(!Number.isFinite(value))return strength;strength=held(value);
 try{storage?.setItem(INK_TONE_KEY,JSON.stringify({strength}));}catch{/* kept for this visit */}
 for(const fn of listeners)fn(strength);return strength;
}
export function onInkTone(fn){listeners.add(fn);return ()=>listeners.delete(fn);}
export const inkToneReady=()=>read;
