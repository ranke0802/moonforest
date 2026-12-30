// The lights of the new cave as a list of places, and what they give to a point of the stone. Nothing here is a lamp of the engine: the light is worked out once while the cave
// is made and lies in the skin of the rock (skin.js) and in the painted light map of the floor (cave-painted-light-runtime.js). Whoever paints the look hangs shafts, glows and motes
// on the same places: LIGHTS.
//  kind   shaft: a beam from `from` to `to`; stone: a glowing mana stone; candle, lantern: a flame; door: the sky at a way out; glow: the air of a room
//  color  linear 0..1        power  how strong at one metre       reach  metres after which it is gone
import {FIXED,HOLES} from './plan.js';
import {fields,at} from './fields.js';
const C=Object.freeze({moon:[.60,.74,1],night:[.30,.44,.86],mana:[.10,.74,.86],violet:[.56,.22,.95],flame:[1,.55,.20],dawn:[1,.56,.42]});
const light=(id,kind,x,y,z,color,power,reach,more={})=>Object.freeze({id,kind,x,y,z,color,power,reach,...more});
export const LANTERNS=Object.freeze([[34.8,31.2],[11.6,25.6],[-10.4,28.2],[-38.6,-2.6],[-18.4,-25],[2.2,-15.2],[21.4,-2.9],[36.6,-2.9],[44.6,15.8],[-3.4,-28.2],[-9.8,-36.8],[-24.4,29.6]].map(Object.freeze));
// Mana stones: x, z, yaw, size, radius of the body, violet.
export const STONES=Object.freeze([[-43.4,14.6,.3,3.2,2.3],[-45.2,24.2,.9,1.3,.8],[-20.6,21.4,2,1.1,.7],[-24.2,9.9,2.7,1.2,.7],[-18.4,17.6,.4,1,.6],[-36.4,8.6,1.2,.9,.6],[17.8,3.5,.6,.8,.5],[45.8,4.6,2,.8,.5],[-38,-25.6,1,.9,.6,true],[-26.4,-21.4,2,.7,.5,true]].map(Object.freeze));
let list=null;
export function lights(){
 if(list)return list;const g=fields(),h=(x,z)=>at(g.height,x,z),moon=HOLES[0],faint=HOLES[1];
 return list=Object.freeze([
  light('moon','shaft',29,10.6,-37,C.moon,21,36,{from:[moon.x,30,moon.z],to:[FIXED.altar.x,6,FIXED.altar.z],r:moon.r}),
  light('lake','shaft',4,3,11,C.night,9,26,{from:[faint.x,30,faint.z],to:[3,0,10],r:faint.r}),
  light('hall-air','glow',29,15,-28,C.night,9,30),
  light('lake-air','glow',24,14,4,C.night,7,32),
  light('mouth','door',40.6,17.5,49.6,C.night,13,17),
  light('dawn','door',57,13,-25.4,C.dawn,17,18),
  ...STONES.map(([x,z,,s,,violet],i)=>light('stone-'+i,'stone',x,h(x,z)+s*1.15,z,violet?C.violet:C.mana,violet?5.5:2.6*s*s+3.2,violet?12:8+s*5)),
  light('lab-air','glow',-35,7.4,-18,C.violet,5,16),
  light('cell','candle',-7,4,-33.2,C.flame,5.5,11),
  ...LANTERNS.map(([x,z],i)=>light('lantern-'+i,'lantern',x,h(x,z)+1.05,z,C.flame,4.2,9.5)),
 ]);
}
export const AMBIENT=Object.freeze([.030,.042,.080]);
/** 1 where nothing stands between two places, 0 behind stone; soft at the edge. Walls, floor and roof of the plan, without the relief. */
export function sees(ax,ay,az,bx,by,bz){
 const g=fields(),dx=bx-ax,dy=by-ay,dz=bz-az,n=Math.max(2,Math.min(26,Math.ceil(Math.sqrt(dx*dx+dy*dy+dz*dz)/1.1)));let open=1;
 for(let i=1;i<n;i++){const t=i/n,x=ax+dx*t,y=ay+dy*t,z=az+dz*t,room=.9-at(g.air,x,z);if(room<open){if(room<=0)return 0;open=room;}
  const floor=at(g.floor,x,z)<.2?at(g.height,x,z):at(g.low,x,z);if(y<floor-.3)return 0;}
 return open;
}
/** The light at a point that faces (nx,ny,nz), linear, added to out[0..2]; soft: how much reaches a face that looks away. */
export function lightAt(x,y,z,nx,ny,nz,out,soft=.34){
 out[0]=AMBIENT[0];out[1]=AMBIENT[1];out[2]=AMBIENT[2];const all=lights();
 for(let i=0;i<all.length;i++){
  const l=all[i],dx=l.x-x,dy=l.y-y,dz=l.z-z,q=dx*dx+dy*dy+dz*dz;if(q>l.reach*l.reach)continue;
  const d=Math.sqrt(q)||1e-3,face=Math.max(0,(dx*nx+dy*ny+dz*nz)/d*(1-soft)+soft);if(face<=0)continue;
  const end=1-d/l.reach,v=l.power*end*end/(3.2+q*.42)*face;if(v<.004)continue;
  const open=sees(x+nx*.7,y+ny*.7,z+nz*.7,l.x,l.y,l.z);if(open<=0)continue;
  out[0]+=l.color[0]*v*open;out[1]+=l.color[1]*v*open;out[2]+=l.color[2]*v*open;
 }
 // straight in the beam of the moon
 for(let i=0;i<2;i++){const l=all[i],t=(y-l.to[1])/(l.from[1]-l.to[1]);if(t<-.1||t>1.2)continue;const cx=l.to[0]+(l.from[0]-l.to[0])*t,cz=l.to[2]+(l.from[2]-l.to[2])*t,e=Math.sqrt((x-cx)**2+(z-cz)**2)/(l.r*.86);if(e>1.25)continue;const v=(1-Math.min(1,Math.max(0,(e-.55)/.7)))*(.3+.7*Math.max(0,ny))*(i?.5:.95);out[0]+=l.color[0]*v;out[1]+=l.color[1]*v;out[2]+=l.color[2]*v;}
 return out;
}
