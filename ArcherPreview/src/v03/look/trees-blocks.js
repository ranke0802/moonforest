// Which bunches of leaves and which patches of wood are sent to the chip together (2026-12-30). Used when the trees are baked (trees-stock.js, scripts/look-trees/bake.mjs), not while one plays.
//
// A tree is sent in blocks: LEAF_BLOCK bunches or WOOD_BLOCK patches in one piece (trees-glsl.js). In the order in which they grew a block of a great oak reached through half its crown, and whoever stood by it had all of it in every picture:
// at the stream 35,000 triangles of wood of which not one was to be seen. Here those that lie together are put together, and every block gets the ball in which it lies, so that a tree that is half in the picture is sent by halves
// (trees-draw.js within()). What belongs apart stays apart: stem and thick limbs, limbs, twigs (they are left out one after the other farther off), leaves and winter's sprays. Inside such a part the order says nothing.
import {CARD,PATCH,POINT} from './trees-grow.js';
import {LEAF_BLOCK,WOOD_BLOCK} from './trees-glsl.js';

/** Puts ids[from..to) into groups of block that lie together: parted along the longest side again and again, always between two groups. at: x, y, z of each. */
export function knit(ids,from,to,block,at){
 if(to-from<=block)return;const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
 for(let i=from;i<to;i++)for(let k=0;k<3;k++){const v=at[ids[i]*3+k];if(v<low[k])low[k]=v;if(v>high[k])high[k]=v;}
 let k=0;for(let j=1;j<3;j++)if(high[j]-low[j]>high[k]-low[k])k=j;const half=from+block*Math.max(1,Math.round((to-from)/block/2));
 const part=Array.from(ids.subarray(from,to)).sort((a,b)=>at[a*3+k]-at[b*3+k]||a-b);ids.set(part,from);knit(ids,from,half,block,at);knit(ids,half,to,block,at);
}
/** The smallest ball (nearly) round points that have a reach of their own: x, y, z, radius. */
function ball(points){
 const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];for(const p of points)for(let k=0;k<3;k++){low[k]=Math.min(low[k],p[k]-p[3]);high[k]=Math.max(high[k],p[k]+p[3]);}
 const at=low.map((v,k)=>(v+high[k])/2);let r=0;for(const p of points)r=Math.max(r,Math.hypot(p[0]-at[0],p[1]-at[1],p[2]-at[2])+p[3]);return [...at,r];
}
// data: n things of each numbers; block of them go together; place(i): where one is; reach(i): the points one takes up. Gives them in the new order, and the balls in whole centimetres (the radius rounded up).
function gather(data,each,block,place,reach){
 const n=data.length/each,ids=Int32Array.from({length:n},(_,i)=>i),at=new Float64Array(n*3);for(let i=0;i<n;i++)at.set(place(i),i*3);knit(ids,0,n,block,at);
 // As they grew, as far as the blocks let them (what grew one after the other is alike, and the file stays small). The block that is not full stays the last.
 const groups=[];for(let k=0;k<n;k+=block)groups.push(ids.slice(k,Math.min(n,k+block)).sort());const rest=n%block?[groups.pop()]:[];groups.sort((a,b)=>a[0]-b[0]);let to=0;for(const g of [...groups,...rest]){ids.set(g,to);to+=g.length;}
 const out=new data.constructor(data.length),balls=[];ids.forEach((from,to)=>out.set(data.subarray(from*each,(from+1)*each),to*each));
 for(let k=0;k<n;k+=block){const [x,y,z,r]=ball(Array.from(ids.subarray(k,Math.min(n,k+block))).flatMap(reach));balls.push(Math.round(x*100),Math.round(y*100),Math.round(z*100),Math.ceil(r*100)+1);}
 return {out,balls};
}
/** How far a bunch of leaves and a spray of winter hang about their place, in their own half size (trees-glsl.js: q, right and up; a spray stands on its root). */
export const HANGS=Object.freeze({leaf:1.85,twig:2.4});
/** cards, twigs, wood ([all, stem and limbs, stem and thick limbs], each the first part of the one before) in the new order, and balls: {leaf, twig, wood}. */
export function inBlocks({cards,twigs,wood}){
 const bunches=(list,hangs)=>list?.length?gather(list,CARD,LEAF_BLOCK,i=>list.subarray(i*CARD,i*CARD+3),i=>[[list[i*CARD],list[i*CARD+1],list[i*CARD+2],list[i*CARD+3]*hangs]]):{out:list,balls:[]},leaf=bunches(cards,HANGS.leaf),twig=bunches(twigs,HANGS.twig);
 const all=wood[0],cuts=[0,...wood.slice().reverse().map(l=>l.length)],out=new all.constructor(all.length),balls=[];
 for(let q=1;q<cuts.length;q++){
  const from=cuts[q-1],part=all.subarray(from,cuts[q]);if(!part.length)continue;if(from/PATCH%WOOD_BLOCK)throw new Error('trees-blocks: a part of the wood does not begin with a block of its own');
  const corners=i=>{const list=[];for(let o=i*PATCH;o<(i+1)*PATCH;o+=POINT)list.push([part[o],part[o+1],part[o+2],0]);return list;},middle=i=>{const m=[0,0,0],list=corners(i);for(const p of list)for(let k=0;k<3;k++)m[k]+=p[k]/list.length;return m;};
  const g=gather(part,PATCH,WOOD_BLOCK,middle,corners);out.set(g.out,from);balls.push(...g.balls);
 }
 return {cards:leaf.out,twigs:twig.out,wood:wood.map(list=>out.subarray(0,list.length)),balls:{leaf:leaf.balls,twig:twig.balls,wood:balls}};
}
