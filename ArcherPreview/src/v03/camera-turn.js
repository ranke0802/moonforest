// Camera turn (2026-12-03, user): 'fixed' (default, as before) keeps the camera where the player left it;
// 'follow' swings it round with the way the warrior runs, so moving left turns the view left and the
// camera ends up behind him. Only the sideways part of the move turns it (running straight on or back
// does not), and not while a finger or the mouse is turning the camera itself.
//
// Lifetime: one module value for the page; the settings row is made with the settings dialog and goes
// with it. Nothing is kept per frame (followTurn writes camera.alpha only).
export const CAMERA_TURN_KEY='moonforest:camera-turn:v1';
export const CAMERA_TURNS=Object.freeze(['fixed','follow']);
// Radians per second at a full sideways stick; backing up turns slower for controlled stepping.
export const FOLLOW_TURN=Object.freeze({rate:2.65,back:.45,dead:.12});
let value=null,storage=null;
function read(){
 if(value)return value;
 try{storage??=globalThis.localStorage??null;const raw=storage?.getItem(CAMERA_TURN_KEY);value=CAMERA_TURNS.includes(raw)?raw:'fixed';}catch{value='fixed';}
 return value;
}
export function setupCameraTurn({store=null}={}){if(store)storage=store;value=null;return read();}
export function cameraTurn(){return read();}
export function setCameraTurn(id){
 value=CAMERA_TURNS.includes(id)?id:'fixed';
 try{storage?.setItem(CAMERA_TURN_KEY,value);}catch{/* kept for this visit */}
 return value;
}
// main.js, after the warrior's step: x, y is the move input (stick or keys, -1..1, y forward).
export function followTurn(camera,x,y,dt){
 if(read()!=='follow'||!camera||!(dt>0)||Math.abs(x)<FOLLOW_TURN.dead)return false;
 const scale=y<-.3?FOLLOW_TURN.back:1;
 camera.alpha+=x*FOLLOW_TURN.rate*scale*Math.min(dt,.1);
 return true;
}
// One row in the settings group with the display options (like the player texture row).
export function mountCameraTurnSettings({doc,host,t}){
 const display=host?.querySelector('.settings-display-options')??null;
 if(!display||display.querySelector('[data-camera-turn]'))return null;
 const make=(tag,className,text)=>{const node=doc.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
 const row=make('label','mf-a11y-row mf-camera-turn-row'),select=make('select','quality-select'),note=make('small','mf-a11y-note',t('settings.cameraTurnNote'));select.setAttribute('data-camera-turn','');
 for(const [id,key] of [['fixed','settings.cameraTurnFixed'],['follow','settings.cameraTurnFollow']]){const option=make('option','',t(key));option.value=id;if(id===read())option.selected=true;select.append(option);}
 select.addEventListener('change',()=>{setCameraTurn(select.value);});
 row.append(make('span','',t('settings.cameraTurn')),select);display.append(row,note);
 return {element:row,dispose(){row.remove();note.remove();}};
}
