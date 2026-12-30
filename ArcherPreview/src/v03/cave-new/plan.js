// The witch's cave, laid out anew (30 Dec 2026). The one source of the new cave: rooms, ways, water, roof, pillars, lights, things and places. fields.js makes floor, walls and
// roof of it, rock.js the rock one sees, places.js what the rest of the game asks for.
// Metres, as in the game: x to the right (east), z toward the entrance (south on the small map), y height, yaw 0 looks to +z. The altar, everything told round it, and Halian's
// laboratory keep the coordinates they had in the old cave; all the rest is new. Pictures and reasons: Docs/0.4/CAVE-NEW.md.
export const FIXED=Object.freeze({altar:Object.freeze({x:29,z:-39.5,y:6}),arena:Object.freeze({x:29,z:-30,r:14,y:6}),lab:Object.freeze({x:-35,z:-18,y:3})});
const E=(id,x,z,rx,rz,h,roof,more={})=>Object.freeze({id,x,z,rx,rz,h,roof,...more});
// Rooms: ellipses. h: floor, roof: height of the vault over it (both absolute).
export const ROOMS=Object.freeze([
 E('mouth',37,46,7.5,6.8,14,22.5),
 E('balcony',24,21.2,11.5,7,12.5,30),
 E('pocket',-4,33,7,6,10.6,18.6),
 E('mana',-31.6,19.6,13.4,12.2,7.4,24),
 E('mana-nook',-41,15.4,7.4,6.6,7.6,17),
 E('mana-spring',-40.6,26.6,7,5.6,7.9,18),
 E('ledge',-3.6,21.8,4,2.7,10.2,26),
 E('lab',-35,-18,10.4,9.8,3,12.4),
 E('cell',-7.6,-32.6,5.4,4.5,2.5,8.0),
 E('hall',29,-30,19.6,19.4,6,26,{cut:-12.6}),
 E('hall-west',11.6,-37.5,5.4,5.2,6,19),
 E('hall-east',41.2,-41.4,5.2,5,6,17),
]);
// Ways: [x, z, floor, half width, roof].
export const WAYS=Object.freeze([
 {id:'throat',line:[[37,46,14,5,22.5],[33,37.6,13.6,3.5,21],[27.8,29.8,12.8,4.2,22.5],[25.8,22,12.5,6,30]]},
 {id:'roots',line:[[17,22.5,12.5,4.6,24],[8,28.6,11.7,3.4,19],[-4,33,10.6,4,18.6],[-13.5,30.6,9.3,3.4,17],[-22,25,7.9,4.4,20]]},
 {id:'lip',line:[[-25,17,7.4,3,21],[-17.4,14.6,5.3,3.5,22]]},
 {id:'mine',line:[[-36,11,7.4,4.8,18],[-40.5,2.5,5.7,3.4,13.4],[-37.8,-6,3.8,3.5,11.4],[-35,-14,3,5,12]]},
 {id:'drain',line:[[-30,-22,3,5,11.6],[-21.5,-27.6,2.8,3.4,10.4],[-12.4,-31.0,2.5,2.7,8.2]]},
 {id:'slit',line:[[-5.2,-30.2,2.5,2.8,8.0],[-3.2,-26.4,2.4,2.8,8.8],[-1.6,-19.5,2.1,3.4,10],[2.4,-9.5,1.6,3.6,15],[9.5,-1,1.2,4.4,27]]},
 {id:'shore',line:[[8.5,-.8,1.2,3.9,28],[20,-.4,1.2,4.2,30],[29,-.2,1.2,4.8,30],[40,-.2,1.2,4.2,30],[46.4,.4,1.4,3.5,28]]},
 {id:'stair',line:[[29,-1.6,1.2,7,30],[29,-12.4,6,6,28],[29,-17,6,8,26]]},
 {id:'back',line:[[33.4,20.8,12.5,3.8,29],[43.2,19,9.7,3.4,27],[50.2,11.6,6.4,3.3,25],[49.2,3.4,3.3,3.4,26],[43.4,-.2,1.2,3.8,28]]},
 {id:'crack',line:[[-3.8,29,10.6,2.7,17.8],[-3.6,22.6,10.2,2.7,22]]},
 {id:'dawn',line:[[43.4,-43,6,3.2,13.8],[50.2,-42.2,7,2.9,14.2],[54.8,-35,8.6,2.9,16],[56.6,-26.6,10.4,3.2,18.4]]},
].map(way=>Object.freeze({id:way.id,line:Object.freeze(way.line.map(Object.freeze))})));
// Air over water and steps: here nobody walks, but one sees through and the camera has room.
export const AIR=Object.freeze([E('lakehall',28.6,3,25.6,17,0,30),E('lakewest',-6,10,17,9.2,0,27),E('openslit',8,-6,8,8.5,0,27)]);
// The lake: [x, z, half width, half depth] of the ellipses it is made of.
export const LAKE=Object.freeze({level:0,shapes:Object.freeze([[-13.4,9.4,8.6,7.6],[-3,12,9,6.6],[8,10.2,11,5.2],[22,9.8,13,6.2],[34,9.8,11,5.4],[42.4,8.8,6,4.6]].map(Object.freeze))});
// The brook through the hall of the mana stones: [x, z, height of the water]; it falls into the lake.
export const BROOK=Object.freeze({width:2.4,depth:.24,line:Object.freeze([[-46.5,30.5,8.1],[-40.5,27.5,7.6],[-34,20.5,7.25],[-26.5,14.2,7.2],[-20.6,10.6,7.2]].map(Object.freeze)),fall:Object.freeze({x:-19.4,z:10,top:7.2,bottom:0})});
export const SPRING=Object.freeze({x:-46.8,z:30.8,top:17,bottom:8});
// The stepping rocks from the edge of the mana hall to the shore (jumps): x, z, half width, half depth, top.
export const STEPS=Object.freeze([[-12.6,13.4,2.1,1.8,5.0],[-8.4,12.2,2.1,1.8,4.35],[-3.4,10.8,2.8,2.3,3.7],[1.4,9,2.1,1.8,3.05],[4.9,6.6,2.1,1.8,2.4],[8,4.4,1.8,1.5,1.8]].map(Object.freeze));
// Holes in the roof and what the light through them falls on.
export const HOLES=Object.freeze([Object.freeze({id:'oculus',x:32.4,z:-34.6,r:4.6,to:Object.freeze({x:29,z:-39.5,y:6}),kind:'moon'}),Object.freeze({id:'root-hole',x:6,z:14,r:1.8,to:Object.freeze({x:3,z:10,y:0}),kind:'faint'}),
 // two cracks in the roof: over the first room, just before whoever comes in, and over the cliff where one looks down on the lake
 Object.freeze({id:'mouth-crack',x:35.6,z:41.4,r:1.15,to:Object.freeze({x:33.6,z:38.6,y:13.6}),kind:'faint'}),Object.freeze({id:'cliff-crack',x:19.4,z:25.2,r:1.3,to:Object.freeze({x:21.6,z:20.4,y:12.5}),kind:'faint'})]);
// Pillars that carry the vault; r: what one cannot walk through. In the witch's hall a ring outside the circle she fights in, behind it an aisle all the way round.
export const PILLARS=Object.freeze([
 ...[-2.05,-2.68,2.68,2.05,1.45,-1.45,.86,-.86].map((a,i)=>({id:'hall-pillar-'+(i+1),x:+(29+Math.sin(a)*16.2).toFixed(2),z:+(-30+Math.cos(a)*16.2).toFixed(2),r:1.4,room:'hall'})),
 {id:'mana-pillar-1',x:-41.2,z:20.8,r:1.4,room:'mana'},{id:'mana-pillar-2',x:-35.4,z:29.6,r:1.4,room:'mana'},{id:'mana-pillar-3',x:-24.6,z:26.8,r:1.3,room:'mana'},{id:'mana-pillar-4',x:-24.4,z:11.9,r:1.2,room:'mana'},
 {id:'shore-pillar-1',x:14.4,z:2.7,r:1.4,room:'shore'},{id:'shore-pillar-2',x:37.8,z:3,r:1.4,room:'shore'},
].map(Object.freeze));
// Where a door hangs the rock leaves a mouth just wide and high enough for it: middle, which way it looks (0: one walks through along z), half width, height, half depth.
export const FRAMES=Object.freeze([
 Object.freeze({id:'gate',x:37.6,z:20,yaw:1.715,half:3.2,top:4.28,deep:.85,hewn:Object.freeze({half:2.76,top:3.80,wide:.66,deep:1.04})}),// hewn: the stones the iron is set in (wood.js)
 Object.freeze({id:'breach',x:-3.6,z:26.5,yaw:0,half:2.55,top:3.45,deep:.9}),
]);
// The fall of rock that closes the dawn gap until the suppressor breaks: stones [x, z, height of the middle over the floor, half width, half height, half depth].
export const PLUG=Object.freeze([[46.9,-44.9,1.1,2.1,2.0,1.9],[47.1,-41.2,1.2,2.2,2.2,2.0],[46.5,-43.1,2.9,2.0,1.9,2.1],[47.5,-45.4,3.6,1.9,1.9,1.7],[47.3,-40.6,4.1,2.0,2.0,1.8],[47.2,-43.0,5.6,2.3,2.0,2.3],[47.4,-45.6,6.3,1.8,1.9,1.6],[47.3,-40.4,6.6,1.8,1.9,1.7],[47.0,-43.0,7.9,2.4,1.7,2.4]].map(Object.freeze));
// What closes a way, and what opens it.
export const DOORS=Object.freeze([
 Object.freeze({id:'gate',a:Object.freeze([36.9,15.2]),b:Object.freeze([38.3,24.8]),r:.45}),   // the bars of the back stair: the winch, or once M08 is done
 Object.freeze({id:'dawn',a:Object.freeze([46.4,-47]),b:Object.freeze([46.4,-38.4]),r:.8}),    // the rock before the dawn gap: once Vivian has broken the suppressor
 Object.freeze({id:'breach',a:Object.freeze([-7.4,26.4]),b:Object.freeze([.4,26.4]),r:.7}),    // the cracked wall: whoever breaks it
]);
// Mana stones that have grown across the way on: middle, which way the row runs (0: along x), half width, how high; out: the direction one goes on in; camps: whose fall makes them crumble (places.js CAMPS).
export const BARS=Object.freeze([
 Object.freeze({id:'mine',room:'mana',x:-40.3,z:2.9,yaw:.12,half:4.4,high:3.1,out:Object.freeze([-.12,-.99]),camps:Object.freeze(['black-bear','black-wolf'])}),
 Object.freeze({id:'lip',room:'mana',x:-21.36,z:16.19,yaw:-1.265,half:4.4,high:2.6,out:Object.freeze([.954,-.301]),camps:Object.freeze(['black-bear','black-wolf'])}),
 Object.freeze({id:'drain',room:'lab',x:-22.8,z:-26.8,yaw:-1.069,half:4.5,high:2.8,violet:true,out:Object.freeze([.877,-.481]),camps:Object.freeze(['ghoul-patrol'])}),
]);
// Where one sees out: a passage through the rock from inside to the open [x,y,z] to [x,y,z], half its width, half its height, how high its floor lies at the inner end (sill), and what lies before it. Nobody walks there (the portals stand before them), and the lens
// keeps the wall. out: which way the picture outside looks; sky: 'night' over the wood before the mouth, 'dawn' beyond the gap.
export const OUTLETS=Object.freeze([
 Object.freeze({id:'mouth',a:Object.freeze([39.4,15.7,48.2]),b:Object.freeze([46.2,17.2,59.6]),wide:3.5,high:3.5,sill:14.10,lean:.42,sky:'night'}),
 Object.freeze({id:'gap',a:Object.freeze([56.8,12.2,-27.6]),b:Object.freeze([61.4,14.6,-12.4]),wide:3.4,high:3.7,sill:10.42,lean:-.50,sky:'dawn'}),
]);
// Great blocks of the cave's own stone that came down long ago (litter.js): middle, which way the front looks (0: +z), half their width, half their depth, how high; seat: how far its front leans back (degrees).
// The second is the one the bear sleeps against (places.js CAMPS): its front is as steep as his back.
export const BOULDERS=Object.freeze([
 Object.freeze({x:-30.8,z:9.7,yaw:.75,wide:1.55,deep:1.05,high:1.10}),
 Object.freeze({x:-29.6,z:30.6,yaw:-2.93,wide:1.50,deep:1.05,high:1.50,seat:22}),
]);
/** Where one sits who leans on it: `out` metres before the front at the floor. */
export const before=(b,out)=>[b.x+Math.sin(b.yaw)*(b.deep+out),b.z+Math.cos(b.yaw)*(b.deep+out)];
// Columns that have broken: how high the stump stands, where the rest begins again under the roof; drum: the piece that lies beside it [x, z, turn, half its length, radius].
export const BROKEN=Object.freeze({'hall-pillar-7':Object.freeze({stump:3.4,rest:9.5}),'mana-pillar-2':Object.freeze({stump:1.75,rest:7.2,drum:Object.freeze([-37.95,29.7,.35,.95,.74])}),'shore-pillar-2':Object.freeze({stump:4.4,rest:13})});
// A low step of broken plates under what somebody has laid down there (places.js CLUES): middle, turn.
export const PLATES=Object.freeze([Object.freeze([-39.4,24.6,1.1]),Object.freeze([-34.2,-17.2,1.4])]);
// The great crystals (light.js lights them, gems.js grows them, paint.js mirrors them): x, z, turn, size, radius on the ground, violet.
export const STONES=Object.freeze([[-43.4,14.6,.3,3.2,2.3],[-45.2,24.2,.9,1.3,.8],[-20.6,21.4,2,1.1,.7],[-24.2,9.9,2.7,1.2,.7],[-18.4,17.6,.4,1,.6],[-36.4,8.6,1.2,.9,.6],[17.8,3.5,.6,.8,.5],[45.8,4.6,2,.8,.5],[-38,-25.6,1,.9,.6,true],[-26.4,-21.4,2,.7,.5,true]].map(Object.freeze));
