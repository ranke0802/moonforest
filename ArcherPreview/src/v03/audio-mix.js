// Sound on and off by kind (2026-12-02, user: "설정에 소리 켜고 끔 추가해줘. 배경음 효과음등 구분해서").
// All sound, music, ambience and effects; each kind has its own gain in game-audio.js (bus), so a switch
// is one gain change, never per-frame work. The dialogue blips are effects (text-blip.js reads audible).
//
// Lifetime: one module state for the page; the settings group (mountAudioSettings) is made with the
// settings dialog and goes with it; listeners are removed by the returned dispose().
export const AUDIO_MIX_KEY='moonforest:audio-mix:v1';
export const AUDIO_KINDS=Object.freeze(['all','music','ambience','sfx']);
const DEFAULT=Object.freeze({all:true,music:true,ambience:true,sfx:true});
let value=null,storage=null;const listeners=new Set();

function normal(raw){const out={...DEFAULT};for(const kind of AUDIO_KINDS)if(typeof raw?.[kind]==='boolean')out[kind]=raw[kind];return Object.freeze(out);}
function read(){
 if(value)return value;
 try{storage??=globalThis.localStorage??null;value=normal(JSON.parse(storage?.getItem(AUDIO_MIX_KEY)??'null'));}catch{value=DEFAULT;}
 return value;
}
// store: where the choice is kept (the page's localStorage by default); apply(mix): the game's audio.
export function setupAudioMix({store=null,apply=null}={}){
 if(store)storage=store;value=null;const mix=read();
 if(apply){listeners.add(apply);try{apply(mix);}catch{/* sound is optional */}}
 return {get value(){return read();},dispose(){if(apply)listeners.delete(apply);}};
}
export function audioMix(){return read();}
// Whether a kind is heard now ('music', 'ambience', 'sfx'): its own switch and the all switch.
export function audible(kind){const mix=read();return mix.all&&mix[kind]!==false;}
export function setAudioMix(patch){
 value=normal({...read(),...patch});
 try{storage?.setItem(AUDIO_MIX_KEY,JSON.stringify(value));}catch{/* kept for this visit */}
 for(const fn of [...listeners])try{fn(value);}catch{/* one listener cannot stop the rest */}
 return value;
}

// The settings group "소리", built like the other groups (details.settings-section), after the display group.
export function mountAudioSettings({doc,host,t}){
 if(!host||host.querySelector('.mf-audio'))return null;
 const make=(tag,className,text)=>{const node=doc.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
 const section=make('details','settings-section mf-audio'),body=make('div','settings-section-body');section.id='v03-audio-settings';
 section.append(make('summary','',t('settings.sound')),body);
 const boxes={},labels={all:'settings.soundAll',music:'settings.soundMusic',ambience:'settings.soundAmbience',sfx:'settings.soundSfx'};
 for(const kind of AUDIO_KINDS){
  const row=make('label','v03-slowfx-row mf-a11y-row'),box=make('input');box.type='checkbox';box.dataset.audio=kind;
  box.addEventListener('change',()=>{setAudioMix({[kind]:box.checked});});
  row.append(box,make('span','',t(labels[kind])));body.append(row);boxes[kind]=box;
 }
 const paint=mix=>{for(const kind of AUDIO_KINDS){boxes[kind].checked=mix[kind];if(kind!=='all')boxes[kind].disabled=!mix.all;}};
 paint(read());listeners.add(paint);
 const display=host.querySelector('.settings-display-options')?.closest('.settings-section');
 if(display?.parentElement===host)display.after(section);else host.append(section);
 return {element:section,dispose(){listeners.delete(paint);section.remove();}};
}
