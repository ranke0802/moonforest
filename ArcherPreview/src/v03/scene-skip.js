// "Skip" for a scene that has been seen before (0.4, user 2026-12-23: the two wagon rides chapter 1 and chapter 2 begin
// with, and the one that mirrors them late in chapter 2). A scene is remembered once it was watched to its end, for the
// whole browser: any slot (the edition's preferences, save-slots.js). The first time there is no button.
// Look, place and key (Escape) are those of the skip in Elena's last fall (elena-cinema.js ending; one rule in
// v03.css). A talk has no such button (2026-11-30, user: skipping it lost the story): only what is opened here has.
// Cost: one button and one key listener for the game's life; storage is read when a scene opens.
import {editionStorage} from './save-slots.js';
import {holding,trustedInput} from './dialogue-hold.js';

export const SEEN_KEY='v04-scenes-seen-v1';
export function createSceneSkip({doc,save=null,label=()=>'',now=()=>doc.defaultView?.performance?.now?.()??Date.now(),trusted=trustedInput}){
 const store=save?.local&&save.edition?editionStorage(save.local,null,save.edition):null;
 const seen=()=>{try{const ids=JSON.parse(store?.getItem(SEEN_KEY)??'[]');return Array.isArray(ids)?ids:[];}catch{return [];}};
 const button=doc.createElement('button');button.type='button';button.className='v04-scene-skip';button.textContent=label();button.hidden=true;button.setAttribute('aria-keyshortcuts','Escape');doc.body?.append(button);
 let scene=null,shownAt=0,disposed=false;
 function hide(){button.hidden=true;if(doc.activeElement===button)button.blur?.();}
 function press(event){
  // The tap that skipped the dream before it (opening.js, the same corner) does not skip this too.
  if(!scene?.known||trusted(event)&&holding(shownAt,now()))return;
  const run=scene.run;scene=null;hide();run();
 }
 const click=event=>{event.preventDefault();event.stopPropagation();press(event);};
 // Before the talk's own keys (dialogue.js takes Enter, Space and E on the document).
 const keys=event=>{
  if(!scene?.known||event.repeat||event.code!=='Escape'&&!(event.target===button&&(event.code==='Enter'||event.code==='Space'))||doc.querySelector('dialog[open]'))return;
  event.preventDefault();event.stopImmediatePropagation();press(event);
 };
 button.addEventListener('click',click);const target=doc.defaultView?.addEventListener?doc.defaultView:doc;target.addEventListener('keydown',keys,true);
 return {
  element:button,seen:id=>seen().includes(id),/** Whether what was seen is kept anywhere at all. */get knows(){return !!store;},
  // Remembered as seen without a button of this kind (a cut that has its own: Elena's turn).
  mark(id){const ids=seen();if(ids.includes(id))return;try{store?.setItem(SEEN_KEY,JSON.stringify([...ids,id].slice(-32)));}catch{/* storage is full or off */}},
  // run: ends the scene in the state watching it leaves. first: also the first time (the prologue of chapter 2).
  open(id,run,first=false){if(disposed)return;scene={id,run,known:first||seen().includes(id)};if(!scene.known){hide();return;}shownAt=now();button.textContent=label();button.hidden=false;},
  // The scene is over. whole: it was watched to its end.
  close(whole=false){
   const id=scene?.id;scene=null;hide();if(!whole||!id)return;
   const ids=seen();if(ids.includes(id))return;try{store?.setItem(SEEN_KEY,JSON.stringify([...ids,id].slice(-32)));}catch{/* storage is full or off: no button next time either */}
  },
  dispose(){if(disposed)return;disposed=true;scene=null;target.removeEventListener('keydown',keys,true);button.remove();},
 };
}
