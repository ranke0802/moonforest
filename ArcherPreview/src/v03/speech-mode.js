// Voice or dots for spoken lines (2026-12-02, user 17:37: "음성을 할지 도트음을 할지 설정에서 옵션으로 정할 수 있게").
// 'voice' (default): a line that has a recording in the chosen language is read aloud and its typing dots stay quiet;
// a line without one ticks as before. 'dots': nothing is read and no voice file is fetched. The prologue's narration
// (prologue-voice.js) is the first to ask; later recordings read speechMode() the same way.
//
// Lifetime: one module value for the page; the settings row is made with the settings dialog and goes with it, and
// keeps no listener here.
export const SPEECH_MODE_KEY='moonforest:speech-mode:v1';
export const SPEECH_MODES=Object.freeze(['voice','dots']);
let value=null,storage=null;
function read(){
 if(value)return value;
 try{storage??=globalThis.localStorage??null;const raw=storage?.getItem(SPEECH_MODE_KEY);value=SPEECH_MODES.includes(raw)?raw:'voice';}catch{value='voice';}
 return value;
}
// store: where the choice is kept (the page's localStorage by default).
export function setupSpeechMode({store=null}={}){if(store)storage=store;value=null;return read();}
export function speechMode(){return read();}
export function setSpeechMode(id){
 value=SPEECH_MODES.includes(id)?id:'voice';
 try{storage?.setItem(SPEECH_MODE_KEY,value);}catch{/* kept for this visit */}
 return value;
}
// One row and its note in the settings group "소리" (audio-mix.js mountAudioSettings makes the group; mount after it).
export function mountSpeechSettings({doc,host,t}){
 const body=host?.querySelector('#v03-audio-settings .settings-section-body');
 if(!body||body.querySelector('[data-speech-mode]'))return null;
 const make=(tag,className,text)=>{const node=doc.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
 const row=make('label','mf-a11y-row mf-speech-row'),select=make('select','quality-select'),note=make('small','mf-a11y-note',t('settings.speechNote'));select.setAttribute('data-speech-mode','');
 for(const [id,key] of [['voice','settings.speechVoice'],['dots','settings.speechDots']]){const option=make('option','',t(key));option.value=id;if(id===read())option.selected=true;select.append(option);}
 select.addEventListener('change',()=>{setSpeechMode(select.value);});
 row.append(make('span','',t('settings.speech')),select);body.append(row,note);
 return {element:row,dispose(){row.remove();note.remove();}};
}
