// Where everything of the game stands in the new cave: what witch-cave-layout.js, map-route.js, the chests, camps, relics, bars, stepping rocks, the awake cave and the told scenes ask for.
// The three questions the author has not answered (30 Dec 2026) are one word each: CHOICES.
import {BOULDERS,BROKEN,before,PILLARS,STEPS,ROOMS,WAYS,DOORS,FRAMES,HOLES,LAKE,BROOK,SPRING,FIXED} from './plan.js';
import {LANTERNS,STONES} from './light.js';
import {groundAt} from './rock.js';
import {placeAt} from './fields.js';
import {VESSELS,CAGE,STOOL,TABLE,WINCH} from './things.js';
export const CHOICES=Object.freeze({
 endsAtDawn:true,        // chapter 1 leaves the cave by the dawn gap beside the altar; false: back through the mouth
 roomsLock:'first',      // the hall of the mana stones and the laboratory let one on when they are quiet: 'first' only until M08 is done, 'always', or 'never'
 length:230,             // metres of the first way; a shorter one would leave out the root way (plan.js WAYS)
});
const F=Object.freeze,around=(x,z)=>groundAt(x,z,placeAt(x,z).height);
// ----- what stands there: [id, asset, x, z, yaw, scale, radius of its body (0: nobody bumps into it), more]
const A={crates:'crate-barrel-cluster',wood:'firewood',cart:'handcart',brace:'cave-08-timber-brace',gate:'cave-09-iron-gate-leaf',sluice:'cave-11-sluice-shutter',lantern:'cave-13-votive-lantern',slab:'cave-14-hidden-pressure-stone',altar:'cave-15-resurrection-altar',arm:'cave-16-soul-collector-arm',emblem:'cave-17-faded-sacred-emblem',bench:'cave-18-alchemy-workbench',shelf:'cave-19-apothecary-shelf',cot:'cave-20-modest-cot',boulder:'rock-01-mossy-boulder',crag:'rock-02-jagged-outcrop',mites:'cave-05-stalagmites'};
const H=Math.PI/2,T=[
 ['mouth-crates','crates',31.4,48.6,.3,.8,.7],['mouth-wood','wood',32.6,51,1.1,.7,.5],['mouth-cart','cart',33.4,42.6,2.3,.8,.9],
 ['brace-1','brace',-39.4,5.6,.35,1.5,0,{posts:true}],['brace-2','brace',-39.6,-1.6,-.4,1.5,0,{posts:true}],
 ['lab-bench','bench',-43.2,-17,H,.95,1.1,{storyZone:'laboratory'}],['lab-shelf','shelf',-42.4,-22.6,H,.92,1.1,{storyZone:'laboratory'}],['lab-bench-2','bench',-28.6,-11.6,.7,.7,.9,{storyZone:'laboratory'}],
 ['cage-1','gate',-26.6,-14.6,1.4,.9,.5],['cage-2','gate',-26,-18,1.5,.9,.5],['lab-crates','crates',-42,-12.6,.2,.8,.6],['lab-cart','cart',-33.4,-26.6,1.3,.85,.8],
 ['sluice','sluice',-20.4,-30.6,.45,1.2,0],
 // her room: the bed along the wall, the shelf at its foot, a table by the door, everything within three steps
 ['cot','cot',-8.6,-35.5,H,.60,.95,{storyZone:'refuge'}],['cell-shelf','shelf',-5.0,-35.3,-.42,.55,.55,{storyZone:'refuge'}],['cell-emblem','emblem',-11.9,-33.2,1.25,.34,0,{storyZone:'refuge'}],['cell-table','bench',-10.6,-29.3,-.25+Math.PI,.50,.72,{storyZone:'refuge'}],['cell-crates','crates',-3.4,-33.6,.9,.62,.5,{storyZone:'refuge'}],
 // the sanctuary, as it stands today: told pictures are composed there
 ['altar','altar',29,-39.5,0,1.25,3.2,{elevation:6,storyZone:'resurrection'}],['arm-1','arm',24.7,-39.3,0,1,.55,{elevation:6,colliderOffsetX:-.74,storyZone:'resurrection'}],['arm-2','arm',33.3,-39.3,Math.PI,1,.55,{elevation:6,colliderOffsetX:-.74,storyZone:'resurrection'}],['altar-emblem','emblem',29,-43.1,0,1,0,{topElevation:11.5}],
 ...LANTERNS.map(([x,z],i)=>['lantern-'+(i+1),'lantern',x,z,(i*1.3)%6.28,.9,.36,{wayfinding:true}]),
];
export const PLACEMENTS=F(T.map(([id,asset,x,z,yaw,scale,r,more={}])=>{const {posts,...rest}=more;return F({id:'cavern-new-'+id,asset:A[asset],x,z,scale,yaw,kind:asset==='boulder'||asset==='crag'||asset==='mites'?'rock':'prop',...(r?{colliderRadius:r}:{}),...(posts?{posts:true}:{}),...('elevation' in rest||'topElevation' in rest?{}:{elevation:+(around(x,z)-(asset==='boulder'||asset==='crag'?.18:.02)).toFixed(3)}),...rest});}));
/** Bodies nobody walks through: furniture, pillars, mana stones. */
export function obstacles(){
 const list=PLACEMENTS.filter(p=>p.colliderRadius).map(p=>({id:p.id,x:p.x+Math.cos(p.yaw)*(p.colliderOffsetX??0)*p.scale,z:p.z-Math.sin(p.yaw)*(p.colliderOffsetX??0)*p.scale,radius:p.colliderRadius,height:2}));
 for(const p of PLACEMENTS)if(p.posts)for(const side of [-1,1]){const o=side*1.22*p.scale;list.push({id:p.id+'-brace'+side,x:p.x+Math.cos(p.yaw)*o,z:p.z-Math.sin(p.yaw)*o,radius:.18*p.scale,height:2.46*p.scale});}
 for(const p of PILLARS)list.push({id:'cavern-new-'+p.id,x:p.x,z:p.z,radius:p.r+.2/* a hand of room: the lens needs it when she leans on one */,height:18});
 // the stone beside a door's mouth stands on the floor too
 for(const f of FRAMES)for(const side of [-1,1]){const o=side*(f.half+1.35);list.push({id:'cavern-new-frame-'+f.id+(side>0?'-r':'-l'),shape:'box',x:f.x+Math.cos(f.yaw)*o,z:f.z-Math.sin(f.yaw)*o,yaw:f.yaw,halfWidth:1.3,halfDepth:f.deep+.45,radius:Math.hypot(1.3,f.deep+.45),height:f.top+2});}
 VESSELS.forEach(([x,z,r,h],i)=>list.push({id:'cavern-new-vessel-'+(i+1),x,z,radius:r*1.22+.02,height:h+.4}));list.push({id:'cavern-new-table',shape:'box',x:TABLE.x,z:TABLE.z,yaw:TABLE.yaw,halfWidth:TABLE.w/2,halfDepth:TABLE.d/2,radius:Math.hypot(TABLE.w,TABLE.d)/2,height:TABLE.h});BOULDERS.forEach((b,i)=>list.push({id:'cavern-new-boulder-'+(i+1),shape:'box',x:b.x,z:b.z,yaw:b.yaw,halfWidth:b.wide*.92,halfDepth:b.deep*(b.seat?.83:.90)/* (a front that leans back is less deep at the height of a body) */,radius:Math.hypot(b.wide,b.deep)*.92,height:b.high}));
 for(const id in BROKEN){const d=BROKEN[id].drum;if(d)list.push({id:'cavern-new-drum-'+id,shape:'box',x:d[0],z:d[1],yaw:d[2],halfWidth:d[3]+.10,halfDepth:d[4]+.04,radius:Math.hypot(d[3]+.10,d[4]+.04),height:d[4]*1.7});}
 list.push({id:'cavern-new-stool',x:STOOL.x,z:STOOL.z,radius:STOOL.r+.03,height:STOOL.h});list.push({id:'cavern-new-cage',shape:'box',x:CAGE.x,z:CAGE.z,yaw:CAGE.yaw,halfWidth:CAGE.w/2+.05,halfDepth:CAGE.d/2+.05,radius:Math.hypot(CAGE.w,CAGE.d)/2+.08,height:CAGE.h});
 STONES.forEach(([x,z,,s,r],i)=>list.push({id:'cavern-new-stone-'+(i+1),x,z,radius:r,height:2*s}));
 return list;
}
// ----- the way in, the ways out
export const ENTRY=F({x:37,z:45.6});
export const PORTAL=F({x:40.6,z:49.6,radius:3});
// (out: which way one walks through it, by the last piece of its way: map-route.js turns her by it, so that she stands in the wood with the cave behind her)
export const DAWN_EXIT=F({x:57,z:-26.4,radius:2.5,out:(line=>Math.atan2(line.at(-1)[0]-line.at(-2)[0],line.at(-1)[1]-line.at(-2)[1]))(WAYS.find(w=>w.id==='dawn').line)});
export const WAYPOINT=F({x:29,z:-14});// the head of the stair: 11.5 m from where the saint stands. (It lay 8.1 m from her: a hand more than she notices one at.)
export const TRAINING=F({x:35,z:43});
// ----- the small map draws rooms as circles and ways as ribbons: [x, z, floor, half width]
export const MAP_ROOMS=F(ROOMS.flatMap(r=>{const s=Math.min(r.rx,r.rz),n=Math.max(1,Math.round((Math.max(r.rx,r.rz)-s)/2)+1),out=[];for(let i=0;i<n;i++){const t=n>1?i/(n-1)*2-1:0,d=(Math.max(r.rx,r.rz)-s)*t;out.push(F({x:r.x+(r.rx>r.rz?d:0),z:r.z+(r.rz>r.rx?d:0),r:s,height:r.h}));}return out;}));
export const MAP_WAYS=F(WAYS.map(w=>F(w.line.map(([x,z,h,r])=>F([x,z,h,r])))));
export const BOSS=F({x:FIXED.arena.x,z:FIXED.arena.z,r:FIXED.arena.r,height:FIXED.arena.y});
export const ZONES=F({refuge:F({x:-7.6,z:-32.6,r:5,height:2.5}),laboratory:F({x:-35,z:-18,r:9,height:3}),resurrection:F({x:29,z:-39.5,height:6,altarScale:1.25})});
// The lake as pools (ellipses) for the painted water, and the falls: rows of [x, y, z, width] down a face.
export const POOLS=F(LAKE.shapes.map(([x,z,rx,rz])=>F({x,z,rx,rz,height:LAKE.level})));
export const FALLS=F([
 F({id:'brook',x:BROOK.fall.x,z:BROOK.fall.z,yaw:Math.atan2(-(-1),2.2),top:BROOK.fall.top,bottom:LAKE.level,rows:F([[-46.2,8.02,30.35,1.7],[-43.4,7.8,29,2.0],[-40.5,7.6,27.5,2.2],[-37.2,7.42,24,2.3],[-34,7.25,20.5,2.4],[-30.2,7.2,17.3,2.4],[-26.5,7.2,14.2,2.3],[-23.2,7.19,12.3,2.2],[-20.9,7.16,10.9,2.2],[-19.6,6.7,10.2,2.2],[-18.9,5.2,9.85,2.3],[-18.5,2.6,9.65,2.5],[-18.3,.02,9.5,2.7]].map(F))}),
 F({id:'spring',x:SPRING.x,z:SPRING.z,yaw:.9,top:SPRING.top,bottom:8,rows:F([[-48.2,16.6,31.6,.9],[-47.7,15.6,31.3,1.1],[-47.3,12,31.05,1.2],[-46.9,8.01,30.8,1.4]].map(F))}),
]);
// ----- story and play
// (yaw: its outer side looks to the cliff)
export const GATE=F({x:37.6,z:20,yaw:1.715-Math.PI,halfWidth:2.8,winch:F({...WINCH,/* it stands in the cave's own skin (things.js) */grown:true})});
export const BREACH=F({x:-3.6,z:26.5,yaw:0,width:5.6,depth:1.5,scale:.74});
export const CLUES=F({/* it lies on the table by her bed (things.js TABLE), the lantern beside it: no stone slab here */'prayer-book':F({x:TABLE.x,z:TABLE.z,yaw:TABLE.yaw,lantern:F([.40,-.05]),lift:TABLE.h,small:.40}),chalice:F({x:-39.4,z:24.6,yaw:1.1,lantern:F([-1.1,-.4])}),'alchemy-journal':F({x:-34.2,z:-17.2,yaw:1.4,lantern:F([.45,-1.15])})});
export const CHESTS=F([['entry-cache',30.8,43.4,1,1.9],['guard-stores',-6.6,37,2,2.8],['water-cache',-4.4,21.6,2,2.2],['laboratory-cache',-36.4,-25,3,.2618],['lower-stores',5.4,-3.4,3,.5],['sanctum-cache',46.3,-33,4,-1.8326],['reliquary',8.8,-38.4,5,1.35]].map(F));
// (x, z and how each is at home: chapter-wildlife.js camp). The bear sleeps sitting against the great block by the wall of the hall, his face to the crystal. He is three metres tall in this game (bear-size.js): his back lies on the block (two centimetres, measured on his own points at seven moments of his breath), and the ring he needs around him to be let in at all (.896 m) is free.
const DEN=before(BOULDERS[1],.725);
export const CAMPS=F({'drowned-road':F([-4.6,33.6]),/* aside: whoever comes in sees the hall first, not them */'black-bear':F([+DEN[0].toFixed(3),+DEN[1].toFixed(3),F({yaw:BOULDERS[1].yaw,sleeps:true,near:6,home:.05/* his back is to lie on the stone again */})]),'ghoul-patrol':F([-34.6,-20]),'bridge-sentry':F([14.4,-.6]),'black-wolf':F([-30.4,13.2,F({stroll:3.6})])});
export const SMALL_SUPPRESSOR=F({x:43,z:42.6,yaw:-1.05});
export const DEPTHS=F({cliff:F({x:24.4,z:20.6,near:7}),refuge:F({x:-4,z:33,near:6.5}),lab:F({x:-35,z:-18,near:8.5}),hall:F({x:-32,z:19.8,near:8.5}),plaza:F({x:27,z:-.4,near:8}),altar:F({x:29,z:-28,near:11})});
export const DEPTH_WAYS=F([['refuge','hall','lab','altar'],['cliff','plaza','altar'],['refuge','hall','plaza','altar'],['refuge','hall','lab','plaza','altar']].map(F));
export const HIDDEN_VIVIAN=F({x:-35.4,z:-22.4});
// The stepping rocks: what one stands on is a box inside the rock (rock.js STEPS), and the lane one may jump along.
export const PLATFORMS=F(STEPS.map((s,i)=>F({x:s[0],z:s[1],width:+(s[2]*1.68).toFixed(2),depth:+(s[3]*1.68).toFixed(2),yaw:0,topY:s[4]})));
export const PLATFORM_LANE=F([[-16.8,14.5],...STEPS.map(s=>[s[0],s[1]]),[10.6,1]].map(F));
export const SHRINE=F({x:-3.4,z:10.8,topY:3.7});
// Where whoever falls into the lake stands again if nothing better is known: the shore.
export const PLATFORM_SHORE=F({x:12.4,y:1.2,z:-1.2});
// ----- light and air of the old modules, at the new places
const beam=h=>({low:[h.to.x,h.to.y-.4,h.to.z],high:[h.x,31.5,h.z],below:h.r*2.1,above:h.r*1.75});
// (and the light that comes in slantwise where one sees out: the moon through the mouth, the first sun through the gap; warm: gold instead of blue)
export const SHAFT_ENDS=F([...HOLES.map(beam),{low:[36.0,13.6,43.8],high:[45.6,21.4,58.6],below:5.4,above:4.8},{low:[55.8,10.0,-30.2],high:[61.3,17.4,-12.6],below:5.2,above:4.4,warm:1}].map(F));
// The same as cones [middle x y z, width above and below, length, lean about x and z], where the new look is off.
export const SHAFT_CONES=F(HOLES.map(h=>{const b=beam(h),d=[0,1,2].map(i=>b.high[i]-b.low[i]),l=Math.hypot(...d);return F([(b.low[0]+b.high[0])/2,(b.low[1]+b.high[1])/2,(b.low[2]+b.high[2])/2,b.above,b.below,l,Math.atan2(d[2],d[1]),-Math.atan2(d[0],Math.hypot(d[1],d[2]))]);}));
export const MIST=F([[-13,.35,9.5,9,.55],[-3,.32,11.5,10,.6],[8,.34,10,9.5,.6],[20,.32,9.8,11,.62],[32,.35,9.8,10,.6],[41,.4,8.6,7,.55],[-17.6,.5,9.4,4.5,.8],...STEPS.map(s=>[s[0],.05,s[1],Math.max(s[2],s[3])*2.1,-.34])].map(F));
// Glowing mushrooms where water stands near stone: x, z, size, violet.
export const FUNGI=F([[42.4,46.6,1.7,false],[31.2,40.6,1.7,false],[13.4,24.4,1.8,false],[2.2,34.2,1.9,false],[-10.6,36.2,1.8,false],[-14.8,28.2,1.7,false],[-46.4,20.4,2,false],[-33.4,32.4,1.9,false],[-41.6,.2,1.8,true],[-44.6,-12.2,1.9,true],[-31.2,-27.6,1.8,true],[-13.4,-28,1.7,true],[1.8,-20.6,1.8,false],[5.4,-12.6,1.8,false],[47.8,-2.6,1.8,false],[53.2,8.8,1.7,false]].map(F));
export {DOORS};
