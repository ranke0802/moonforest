// A listener on a mesh or a material that only looks, or only gives numbers to the program at hand: it moves nothing, changes no other mesh, material or
// light. The short way for draws (draw-lane.js) then need not look through everything again after it. Unmarked listeners are taken for strangers.
export const QUIET=Symbol('changes nothing but its own draw');
export const quietly=listener=>{listener[QUIET]=true;return listener;};
