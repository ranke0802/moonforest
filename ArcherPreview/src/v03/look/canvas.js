// The one thing the start of the game asks the new look of the land for before anything else is loaded (main.js): shall the canvas be made for it?
// Kept apart from game.js, which brings all the parts of the look with it and is fetched beside the start instead of in it.
import {setupLook,lookOn} from './options.js';
import {wearWet} from './wet-shade.js';
import {installDone,straightWanted} from './sky-done.js';
// Before the engine is made: reads the switches, and says whether the last pass will carry the smoothing of edges, so that the canvas is made without its own (one resolve a frame, as before).
export function lookCanvas({edition,storage=null}={}){
 if(edition!=='moonforest-0.4')return false;setupLook({store:storage});const wanted=lookOn()&&typeof globalThis.WebGL2RenderingContext==='function';
 // before the first figure is loaded: his paint can get wet (wet-shade.js)
 wearWet(wanted);return wanted;
}
// Whether the canvas smooths its own edges. Without the new look always. With it: yes, when everything is drawn straight onto the canvas and every program finishes its own colour (sky-done.js, ?fast-last=1), because a phone's chip resolves
// a canvas's samples inside its tiles; no for the last pass as it is, and no on the iPhone and the iPad, whose browsers keep those samples in memory: there the land has a picture of its own (sky-straight.js).
// Yes as well for the last pass over a copy of the canvas (sky-joined.js, ?fast-samples=1), for the same reason, and with the same exception.
export const isApplePhone=(nav=globalThis.navigator)=>!!nav&&(/iPad|iPhone|iPod/.test(nav.userAgent??'')||(nav.platform==='MacIntel'&&nav.maxTouchPoints>1));
// A trial until a phone has said that it is quicker. (Reads the address itself: the lab's page has no fast-switch.js. With ?fast-last=1 there is no last pass at all.)
export const joinedWanted=(search=globalThis.location?.search??'')=>{try{const said=new URLSearchParams(search);return said.get('fast')!=='0'&&said.get('fast-samples')==='1'&&said.get('fast-last')!=='1';}catch{return false;}};
export const canvasSmooths=(look,{nav=globalThis.navigator,straight=straightWanted(),joined=joinedWanted()}={})=>!look||(straight||joined)&&!isApplePhone(nav);
// Right after the engine is made, before its first program: from then on every program carries the finishing.
export const finishInPrograms=(engine,look,{straight=straightWanted()}={})=>look&&straight?installDone(engine):null;
