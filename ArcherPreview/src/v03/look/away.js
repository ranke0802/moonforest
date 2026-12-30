// What a told picture has put away while it is up (party/stage-director.js `hide`), for the ground (ground-cover.js): the dark earth at its foot goes with it, as with a tree that gives way to the eye (sky-veil.js, whose shape this has).
// Without it a dark hole lay in the bright meadow between the Witch of Grief and the wagon, where a stack of wood stands on other days (main and the photographer, 2026-12-31). Nothing is made or freed; nothing put away: as before.
const ROOM=6;
export const AWAY={list:Int16Array.from({length:ROOM},(_,i)=>i),count:0,share:new Float32Array(ROOM),spots:new Float32Array(ROOM*8),changed:0};
/** x, z: where it stands; reach: how far it reaches from there, in metres. */
export function goesAway(x,z,reach){if(AWAY.count===ROOM)return;const o=AWAY.count*8;AWAY.spots[o]=x;AWAY.spots[o+2]=z;AWAY.spots[o+3]=reach;AWAY.share[AWAY.count++]=0;AWAY.changed++;}
export function allBack(){if(AWAY.count){AWAY.count=0;AWAY.changed++;}}
