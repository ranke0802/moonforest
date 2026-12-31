// What stops a body, a lens and a line of sight in the new cave. All three ask the fields the rock was grown from (fields.js, rock.js): no baked data, nothing that could be old.
import {fields,at,distances,N,STEP,MIN} from './fields.js';
import {columnAt,rockAt} from './rock.js';
import {PILLARS,STONES} from './plan.js';
import {VESSELS,CAGE} from './things.js';
import {wallGrowths} from './gems.js';
let clear=null;
/** Metres a body's middle has to the edge of the floor (pillars, furniture and doors are obstacles of the navigation, places.js). */
export const clearanceGrid=()=>clear??=distances(k=>fields().floor[k]>=0);
export function adoptClearance(grid){if(clear||!(grid instanceof Float32Array)||grid.length!==N*N)return false;clear=grid;return true;}
export function floorClearance(x,z){
 const grid=clearanceGrid();
 const u=(x-MIN)/STEP,v=(z-MIN)/STEP;if(u<0||v<0||u>=N-1||v>=N-1)return -100;
 const i=u|0,j=v|0,a=u-i,b=v-j,k=j*N+i;return (grid[k]*(1-a)+grid[k+1]*a)*(1-b)+(grid[k+N]*(1-a)+grid[k+N+1]*a)*b-.02;
}
let witch=null;
export const witchClearanceGrid=()=>witch??=distances(k=>{const g=fields();if(g.floor[k]>=-.6)return true;const i=k%N,j=(k-i)/N,X=i*STEP+MIN,Z=j*STEP+MIN;if(Math.hypot(X-29,Z+30)>18.5)return true;return PILLARS.some(p=>p.room==='hall'&&Math.hypot(X-p.x,Z-p.z)<p.r+.9)||Math.hypot(X-29,Z+39.5)<3.6||Math.hypot(X-37.7,Z+38.6)<1.9;});
export function adoptWitchClearance(grid){if(witch||!(grid instanceof Float32Array)||grid.length!==N*N)return false;witch=grid;return true;}
/** The same for the great witch of the second half (her cloak and arms reach further than her body, and she fights in the hall only): the free circle of the plan, and what her hem may not touch. */
export function witchClearance(x,z){
 const grid=witchClearanceGrid();
 const u=(x-MIN)/STEP,v=(z-MIN)/STEP;if(!(u>=0&&v>=0&&u<N-1&&v<N-1))return -STEP;const i=u|0,j=v|0,a=u-i,b=v-j,k=j*N+i,d=(grid[k]*(1-a)+grid[k+1]*a)*(1-b)+(grid[k+N]*(1-a)+grid[k+N+1]*a)*b;return d-.35;
}
// ----- the lens. The last column asked is kept: a ray goes through each of them more than once.
const memo=new Map(),KEEP=4096;
function column(x,z){const key=Math.round(x*5)*8192+Math.round(z*5);let c=memo.get(key);if(!c){if(memo.size>KEEP)memo.clear();c=columnAt(Math.round(x*5)/5,Math.round(z*5)/5,{},true);memo.set(key,c);}return c;}
// What is shut just now (doors.js: the fall of rock before the dawn gap, mana stones across a way) stops the lens too: id -> (x,y,z,padding) => true inside it.
const shut=new Map();
export function setShut(id,test){if(test)shut.set(id,test);else shut.delete(id);}
// What stands free in a room and is no rock: the great mana stones, the glass vessels, the cage. Each as an upright body, as wide as what a person cannot walk through (places.js), a mana stone narrower toward its
// tip: a lens stays before it and never looks at anybody through it. foot is asked once.
const FREE=[...STONES.map(([x,z,,s,r])=>({x,z,r:r+.03,h:2.05*s,tip:.2})),...VESSELS.map(([x,z,r,h])=>({x,z,r:r*1.22,h:h+.75,tip:1})),{x:CAGE.x,z:CAGE.z,r:0,h:CAGE.h+.1,tip:1,yaw:CAGE.yaw,a:CAGE.w/2+.04,b:CAGE.d/2+.04}];
let buds=null;// (the small mana stones that grow out of the walls, as far as they reach into the room)
function freeStanding(x,y,z,padding){
 // (three balls a growth: its belly, its middle, the points of the long ones; all of them hang in the hall of the mana stones, nowhere else is any asked)
 buds??=wallGrowths().flatMap(w=>[[.55,.62],[1.25,.50],[1.85,.28]].map(([out,r])=>[w.x+w.up[0]*out*w.size,w.y+w.up[1]*out*w.size,w.z+w.up[2]*out*w.size,r*w.size]));
 if(x<-8&&z>-8&&z<39)for(let i=0;i<buds.length;i++){const b=buds[i],dx=x-b[0],dy=y-b[1],dz=z-b[2],r=b[3]+padding*.5;if(dx<r&&dx>-r&&dz<r&&dz>-r&&dx*dx+dy*dy+dz*dz<r*r)return true;}
 for(let i=0;i<FREE.length;i++){
  const o=FREE[i],dx=x-o.x,dz=z-o.z,R=(o.a?o.a+o.b:o.r)+padding;if(dx>R||dx<-R||dz>R||dz<-R)continue;o.foot??=at(fields().height,o.x,o.z);const up=(y-o.foot)/o.h;if(up>1||up<-.2)continue;
  if(o.a){const C=Math.cos(o.yaw),S=Math.sin(o.yaw);if(Math.abs(dx*C-dz*S)<o.a+padding&&Math.abs(dx*S+dz*C)<o.b+padding)return true;continue;}
  const r=(up<.62?o.r:o.r*(1+(o.tip-1)*(up-.62)/.38))+padding;if(dx*dx+dz*dz<r*r)return true;
 }
 return false;
}
/** Is a lens at this place in stone (or nearer to it than `padding`)? The relief only ever makes more room, so the line of the plan is asked. */
export function lensBlocked(x,y,z,padding=.3){if(shut.size)for(const test of shut.values())if(test(x,y,z,padding))return true;return Math.hypot(x,z)>70.5||rockAt(column(x,z),y,true)<padding||freeStanding(x,y,z,padding);}
export const roofOver=(x,z)=>{const g=fields();return at(g.roof,x,z);};
/** Does stone stand between two places at the height of eyes? For what only knows the ground plan (the old fog, the painted light). */
export function standsSolid(x,z,halfExtent=0){const g=fields();if(at(g.air,x,z)>.9-halfExtent)return true;return PILLARS.some(p=>Math.hypot(x-p.x,z-p.z)<p.r+halfExtent);}
