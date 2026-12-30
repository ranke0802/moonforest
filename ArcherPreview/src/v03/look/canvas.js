// The one thing the start of the game asks the new look of the land for before anything else is loaded (main.js): shall the canvas be made for it?
// Kept apart from game.js, which brings all the parts of the look with it and is fetched beside the start instead of in it.
import {setupLook,lookOn} from './options.js';
import {wearWet} from './wet-shade.js';
// Before the engine is made: reads the switches, and says whether the last pass will carry the smoothing of edges, so that the canvas is made without its own (one resolve a frame, as before).
export function lookCanvas({edition,storage=null}={}){
 if(edition!=='moonforest-0.4')return false;setupLook({store:storage});const wanted=lookOn()&&typeof globalThis.WebGL2RenderingContext==='function';
 // before the first figure is loaded: his paint can get wet (wet-shade.js)
 wearWet(wanted);return wanted;
}
