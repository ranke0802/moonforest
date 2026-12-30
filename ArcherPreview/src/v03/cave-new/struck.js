// What answers when a blade, or the chain of light, meets the stone of the new cave. The old cave was put together from placed rocks, and each of them had a record that could be struck
// (scenery-strikes.js): sparks, chips, a clang, and the sword springs back. Here the rock is one skin grown from the fields, so the fields are asked where it is; pillars and what stands free in the rooms
// (mana stones, boulders, the drums of fallen columns, vessels, the cage) by the bodies one cannot walk through (places.js). The ground is not asked here: whoever needs it has the terrain.
import {at,fields} from './fields.js';
import {columnAt,rockAt} from './rock.js';
import {floorClearance} from './walls.js';
import {PILLARS} from './plan.js';
import {obstacles} from './places.js';
const c={},GROUND=.22,/* so near to the ground it is the ground */OPEN=.32;// a wall may hang over the floor, but a sword does not spring back from it where one can still walk (as in the old cave, 2026-12-04)
let free=null;const standing=()=>free??=obstacles().filter(o=>/^cavern-new-(?:boulder|drum|stone|vessel|cage|stool|table)/.test(o.id)).map(o=>({...o,foot:at(fields().height,o.x,o.z)}));
function beside(o,x,z){// metres from the side of a body, negative in it
 const dx=x-o.x,dz=z-o.z;if(o.shape!=='box')return Math.sqrt(dx*dx+dz*dz)-o.radius;
 const C=Math.cos(o.yaw??0),S=Math.sin(o.yaw??0),u=Math.abs(dx*C-dz*S)-o.halfWidth,v=Math.abs(dx*S+dz*C)-o.halfDepth;return u>0||v>0?Math.sqrt(Math.max(0,u)**2+Math.max(0,v)**2):Math.max(u,v);
}
/** Metres to stone round a place (about; negative inside), of what one could strike there. walls: rock that hangs over open floor is left out. */
export function stoneAt(x,y,z,walls=false){
 columnAt(x,z,c);if(c.floor<.3&&y-c.ground<GROUND)return y<c.ground-.3?-.1:.6;
 let d=walls&&floorClearance(x,z)>OPEN?9:rockAt(c,y);
 for(let i=0;i<PILLARS.length;i++){const p=PILLARS[i],dx=x-p.x,dz=z-p.z,near=p.r+3;if(dx>near||dx<-near||dz>near||dz<-near)continue;d=Math.min(d,Math.sqrt(dx*dx+dz*dz)-p.r*(.70+.34*Math.exp(-Math.max(0,y-c.height)*.75))-.06);}
 const list=standing();for(let i=0;i<list.length;i++){const o=list[i],up=y-o.foot;if(up<o.height&&up>-.3)d=Math.min(d,beside(o,x,z)+.04);}
 return d;
}
/** Along a line from (ax,ay,az) by (dx,dy,dz), t from t0 to t1: where stone begins, or Infinity. */
function begins(ax,ay,az,dx,dy,dz,t0,t1,walls){
 let t=t0,last=t0;
 for(let n=0;n<160;n++){
  const d=stoneAt(ax+dx*t,ay+dy*t,az+dz*t,walls);
  if(d<=.01){let a=last,b=t;for(let i=0;i<6&&b>a;i++){const m=(a+b)/2;if(stoneAt(ax+dx*m,ay+dy*m,az+dz*m,walls)<=.01)b=m;else a=m;}return b;}
  if(t>=t1)return Infinity;last=t;t=Math.min(t1,t+Math.max(.07,Math.min(1.4,d*.6)));
 }
 return Infinity;
}
/** The one record there is: struck, it is stone. */
export const ROCK_RECORD=Object.freeze({placement:Object.freeze({id:'cave-new-rock',asset:'cave-new-rock',kind:'rock'}),meshes:Object.freeze([])});
export const struckRock=Object.freeze({
 record:ROCK_RECORD,
 /** A blade in its window ({blade:[hilt,tip],previous}, as scenery-strikes.js bladeContact has them): the place where it goes into stone, or null. */
 blade(contacts,out){
  for(const {blade,previous=blade} of contacts){
   let far=0;for(let e=0;e<2;e++)far=Math.max(far,(blade[e][0]-previous[e][0])**2+(blade[e][1]-previous[e][1])**2+(blade[e][2]-previous[e][2])**2);
   const steps=Math.max(1,Math.min(6,Math.ceil(Math.sqrt(far)/.16)));
   for(let s=0;s<=steps;s++){
    const k=s/steps,ax=previous[0][0]+(blade[0][0]-previous[0][0])*k,ay=previous[0][1]+(blade[0][1]-previous[0][1])*k,az=previous[0][2]+(blade[0][2]-previous[0][2])*k;
    let dx=previous[1][0]+(blade[1][0]-previous[1][0])*k-ax,dy=previous[1][1]+(blade[1][1]-previous[1][1])*k-ay,dz=previous[1][2]+(blade[1][2]-previous[1][2])*k-az;const long=Math.sqrt(dx*dx+dy*dy+dz*dz);if(long<1e-5)continue;dx/=long;dy/=long;dz/=long;
    let t=begins(ax,ay,az,dx,dy,dz,0,long,true);if(t===Infinity)continue;
    t=Math.min(t,begins(ax,ay,az,dx,dy,dz,0,t,false));out.x=ax+dx*t;out.y=ay+dy*t;out.z=az+dz*t;return out;// (the sparks fly where it goes in, also when that is a bulge over the floor)
   }
  }
  return null;
 },
 /** The first stone along a ray (the chain of light and its crosshair), or Infinity. */
 cast:(ox,oy,oz,dx,dy,dz,tMin,tMax)=>begins(ox,oy,oz,dx,dy,dz,tMin,tMax,false),
});
