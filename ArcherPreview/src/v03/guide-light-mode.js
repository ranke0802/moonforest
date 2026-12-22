// When the guide light (story.js updateGuide, guide-wisp.js) is there (0.4, red-team report 2026-12-22).
// 'always' (default; the user's rule of 2026-11-17: with a quest open the light never leaves), 'brief': it comes for a
// while after a map has loaded, when the goal changes and when the player has stood still for a time, and only while the
// goal is far or out of the view, then fades; 'off': no light. In a fight, a scene, a talk or a sparring there is none
// in any of them.
//
// Lifetime: one module value for the page; the settings row is made with the settings dialog and goes with it. The cue
// belongs to the story and keeps numbers and two keys, nothing of a map.
export const GUIDE_LIGHT_KEY='moonforest:guide-light:v1';
export const GUIDE_LIGHTS=Object.freeze(['always','brief','off']);
export const GUIDE_LIGHT_DEFAULT='always';
// seconds shown / seconds still before it comes again / metres that count as moving / a goal nearer than `far` metres
// that is in view needs no light / view: cosine to the camera's direction / fades, seconds.
export const GUIDE_BRIEF=Object.freeze({show:12,idle:20,still:.25,far:14,view:.35,fadeIn:.7,fadeOut:1.8});
let value=null,storage=null;
function read(){
 if(value)return value;
 try{storage??=globalThis.localStorage??null;const raw=storage?.getItem(GUIDE_LIGHT_KEY);value=GUIDE_LIGHTS.includes(raw)?raw:GUIDE_LIGHT_DEFAULT;}catch{value=GUIDE_LIGHT_DEFAULT;}
 return value;
}
export function setupGuideLight({store=null}={}){if(store)storage=store;value=null;return read();}
export function guideLight(){return read();}
export function setGuideLight(id){
 value=GUIDE_LIGHTS.includes(id)?id:GUIDE_LIGHT_DEFAULT;
 try{storage?.setItem(GUIDE_LIGHT_KEY,value);}catch{/* kept for this visit */}
 return value;
}
// How strong the light is now, 0 to 1. update() is called on every free frame, block() on the others.
export function createGuideCue(){
 let level=0,left=0,idle=0,x=NaN,z=NaN,map=null,key=null;
 return {
  get level(){return level;},
  // A fight, a scene, a talk: gone at once, the time it still had is kept for after.
  block(){level=0;idle=0;},
  // goal: the goal's key or null, distance: metres to it, facing: cosine between the view and the way to it.
  update(dt,mode,player,mapId,goal,distance,facing){
   if(mode==='off'){level=0;left=0;return 0;}
   let want=1;
   if(mode==='brief'){
    if(Math.hypot(player.x-x,player.z-z)<GUIDE_BRIEF.still)idle+=dt;else{x=player.x;z=player.z;idle=0;}
    if(mapId!==map||goal!==key&&goal!==null){map=mapId;key=goal;left=GUIDE_BRIEF.show;}
    if(idle>=GUIDE_BRIEF.idle){idle=0;left=GUIDE_BRIEF.show;}
    const needed=goal!==null&&(distance>GUIDE_BRIEF.far||facing<GUIDE_BRIEF.view);
    if(needed&&left>0)left-=dt;else want=0;
   }
   const step=dt/(want>level?GUIDE_BRIEF.fadeIn:GUIDE_BRIEF.fadeOut);
   level=want>level?Math.min(want,level+step):Math.max(want,level-step);
   return level;
  },
 };
}
// One row in the settings group with the display options, beside the camera turn.
export function mountGuideLightSettings({doc,host,t}){
 const display=host?.querySelector('.settings-display-options')??null;
 if(!display||display.querySelector('[data-guide-light]'))return null;
 const make=(tag,className,text)=>{const node=doc.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
 const row=make('label','mf-a11y-row mf-guide-light-row'),select=make('select','quality-select'),note=make('small','mf-a11y-note',t('settings.guideLightNote'));select.setAttribute('data-guide-light','');
 for(const [id,key] of [['always','settings.guideLightAlways'],['brief','settings.guideLightBrief'],['off','settings.guideLightOff']]){const option=make('option','',t(key));option.value=id;if(id===read())option.selected=true;select.append(option);}
 select.addEventListener('change',()=>{setGuideLight(select.value);});
 row.append(make('span','',t('settings.guideLight')),select);display.append(row,note);
 return {element:row,dispose(){row.remove();note.remove();}};
}
