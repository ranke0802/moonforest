// (copied from the comparison page by sync.sh: do not change here)
// One file a movement. Each gives {update(dt,s), rest()}; all run every frame in this order on the old Rika's pose already laid on the new one, before shoulders (girdle.js), arm limits and cloth.
// Each fades itself in and out by what `s` says (never a jump), and does nothing outside its own movement.
// s: {state:'idle|run|attack|slash|judgment|dodge|…', moving, sprinting, speed (m/s), back (walking backwards), strolls, airborne, jump (phase, vy, height, …), landed (s since landing), rollT (0..1 or null), rollWay {x,z} seen from her,
//     guard (name of the held guard or null), wasGuard, guardT (s since it changed), strikeT (s since a thrust or null), ring (sword held in both hands), attackT (0..1 of a tap cut or null), drawing 'draw'|'sheathe'|null, drawT 0..1, inSheath,
//     hilt {p,t} (the grip's place and its way to the point, model space, when drawn or being drawn), mouth {p,d} (sheath), holds [left,right], yaw}
import {createKit} from './kit.js';
import * as run from './run.js';
import * as roll from './roll.js';
import * as jump from './jump.js';
import * as draw from './draw.js';
import * as lead from './lead.js';
import * as guard from './guard.js';
import * as cut from './cut.js';
import * as stance from './stance.js';
const ALL={run,roll,jump,draw,lead,guard,cut,stance};
export function createMotions({rig,...more}){const kit=createKit(rig),list=Object.entries(ALL).map(([name,m])=>({name,...m.create({kit,rig,...more})}));return {kit,list,update(dt,s){kit.read();for(const m of list)if(m.off!==true)m.update(dt,s);},// before the next frame's borrowed pose: what a movement only showed elsewhere goes back
 leave(){for(let i=list.length;i--;)list[i].leave?.();}/* the last one first: what one found moved by another goes back there, and the other puts it back from there */,rest(){for(const m of list)m.rest?.();}};}
