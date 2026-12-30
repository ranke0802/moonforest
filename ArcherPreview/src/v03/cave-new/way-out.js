// The way out of the new cave, for whoever shows it (data/chapter1.js ROUTES: the light that leads): the mouth, or the dawn gap once it lies open and she stands on its side of the lake.
// doors.js says so every frame of a visit. One object that answers anew each time it is asked.
import {PORTAL,DAWN_EXIT} from './places.js';
let dawn=false;
export function dawnIs(open,player=null){if(!open)dawn=false;else if(player)dawn=player.x>4&&player.z<(dawn?4:-2);}
export const WAY_OUT=Object.freeze({get x(){return dawn?DAWN_EXIT.x:PORTAL.x;},get z(){return dawn?DAWN_EXIT.z:PORTAL.z;}});
