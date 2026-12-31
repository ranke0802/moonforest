// The lights of the new cave as a list of places, and what they give to a point of the stone. Nothing here is a lamp of the engine: the light is worked out once while the cave
// is made and lies in the skin of the rock (skin.js) and in the painted light map of the floor (cave-painted-light-runtime.js). Whoever paints the look hangs shafts, glows and motes
// on the same places: LIGHTS.
//  kind   shaft: a beam from `from` to `to`; stone: a glowing mana stone; candle, lantern: a flame; door: the sky at a way out; glow: the air of a room
//  color  linear 0..1        power  how strong at one metre       reach  metres after which it is gone
import {FIXED,HOLES,STONES} from './plan.js';
import {fields,at} from './fields.js';
import {wallGrowths} from './gems.js';
const C=Object.freeze({moon:[.72,.82,1],night:[.46,.56,.84],air:[.50,.58,.78],mana:[.16,.76,.84],violet:[.60,.28,.95],flame:[1,.58,.24],dawn:[1,.62,.44]});
const light=(id,kind,x,y,z,color,power,reach,more={})=>Object.freeze({id,kind,x,y,z,color,power,reach,...more});
export const LANTERNS=Object.freeze([[33.2,33.6],[11.6,25.6],[-10.4,28.2],[-38.6,-2.6],[-18.4,-25],[2.2,-15.2],[21.4,-2.9],[36.6,-2.9],[44.6,15.8],[-3.6,-27.4,.55],[-11.2,-34.2,.42],[-24.4,29.6],[41.6,16.7,1.5]].map(Object.freeze));
// Mana stones: x, z, yaw, size, radius of the body, violet.
export {STONES};
let list=null,grid=null;
const GMIN=-64,GCELL=8,GN=18;
function lightGrid(all){
 if(grid)return grid;
 grid=Array.from({length:GN*GN},()=>[]);
 for(let i=0;i<all.length;i++){
  const l=all[i],r=l.reach,x0=Math.max(0,Math.floor((l.x-r-GMIN)/GCELL)),x1=Math.min(GN-1,Math.floor((l.x+r-GMIN)/GCELL)),z0=Math.max(0,Math.floor((l.z-r-GMIN)/GCELL)),z1=Math.min(GN-1,Math.floor((l.z+r-GMIN)/GCELL));
  for(let j=z0;j<=z1;j++)for(let u=x0;u<=x1;u++)grid[j*GN+u].push(l);
 }
 return grid;
}
export function lights(){
 if(list)return list;const g=fields(),h=(x,z)=>at(g.height,x,z),moon=HOLES[0],faint=HOLES[1];
 grid=null;
 return list=Object.freeze([
  light('moon','shaft',29,10.6,-37,C.moon,24,34,{from:[moon.x,30,moon.z],to:[FIXED.altar.x,6,FIXED.altar.z],r:moon.r}),
  light('lake','shaft',4,3,11,C.night,9,20,{from:[faint.x,30,faint.z],to:[3,0,10],r:faint.r}),
  // the two cracks in the roof (plan.js HOLES): a thin ray each, a bright patch where it meets the floor
  ...HOLES.slice(2).map(o=>light(o.id,'shaft',o.to.x+(o.x-o.to.x)*.16,o.to.y+2.6,o.to.z+(o.z-o.to.z)*.16,C.moon,4.6,13,{from:[o.x,30,o.z],to:[o.to.x,o.to.y,o.to.z],r:o.r,bright:1.5})),
  light('hall-air','glow',29,15,-28,C.air,6.2,31),
  light('lake-air','glow',24,14,4,C.air,4.6,33),
  light('mouth','door',41.0,18.4,50.4,C.night,15.5,18),
  light('dawn','door',57.3,14.7,-24.0,C.dawn,15.5,19),
  // the open sky itself, out in the two passages: it falls on the inner sides of the slabs (near by only: nothing is asked for what stands between)
  light('mouth-sky','door',44.2,18.0,56.2,C.night,15,9.5,{near:true}),light('dawn-sky','door',59.9,14.9,-17.0,C.dawn,14,9.5,{near:true}),
  // and what the lit ground of the passages throws back on the undersides and flanks of the blocks
  light('mouth-sill','glow',42.4,15.0,53.4,[.40,.50,.62],3.4,6.5,{near:true}),light('dawn-sill','glow',58.7,11.9,-21.0,[1,.60,.42],2.6,6.5,{near:true}),
  light('mouth-floor','glow',39.2,14.8,47.4,[.36,.48,.50],1.6,6,{near:true}),light('dawn-floor','glow',56.2,10.9,-28.6,[1,.64,.44],1.7,6,{near:true}),
  // behind the gate: one wants to go through
  light('gate-air','glow',43.8,12.4,18.2,[1,.60,.30],15,14),light('gate-foot','lantern',41.3,12.9,19.6,[1,.60,.30],5.0,6.5),light('gate-deep','glow',47.6,11.6,14.4,[1,.56,.26],17,12),light('gate-spill','lantern',37.2,13.6,20.1,[1,.62,.32],4.2,7.5),
  ...STONES.map(([x,z,,s,,violet],i)=>light('stone-'+i,'stone',x,h(x,z)+s*1.15,z,violet?C.violet:C.mana,violet?9:4.2*s*s+5.0,violet?13:9+s*5)),
  // the small growths on the walls light the stone they sit in
  ...wallGrowths().filter(w=>w.size>.38).map((w,i)=>light('growth-'+i,'stone',w.x+w.up[0]*.5*w.size,w.y+w.up[1]*.5*w.size,w.z+w.up[2]*.5*w.size,C.mana,1.5+2.4*w.size,2.6+2.2*w.size)),
  light('mana-air','glow',-33,12.5,18,[.30,.62,.66],4.2,22),light('spring-air','glow',-34.6,11.2,26.6,[.26,.60,.66],6.0,11),
  light('lab-air','glow',-35,7.4,-18,C.violet,4.2,16),
  light('cell','candle',-6.1,3.75,-34.8,C.flame,1.9,8),
  ...LANTERNS.map(([x,z,soft=1],i)=>light('lantern-'+i,'lantern',x,h(x,z)+1.05,z,C.flame,5.6*soft,10.5)),
 ]);
}
export const AMBIENT=Object.freeze([.0330,.0370,.0490]);
/** 1 where nothing stands between two places, 0 behind stone; soft at the edge. Walls, floor and roof of the plan, without the relief. */
export function sees(ax,ay,az,bx,by,bz){
 const g=fields(),dx=bx-ax,dy=by-ay,dz=bz-az,far=Math.sqrt(dx*dx+dy*dy+dz*dz),n=Math.max(2,Math.min(26,Math.ceil(far/1.1)));let open=1,niche=true;
 for(let i=1;i<n;i++){
  const t=i/n,x=ax+dx*t,y=ay+dy*t,z=az+dz*t,room=.9-at(g.air,x,z);
  // (the stone stands back from the plan's line, up to two metres: from the depth of such a niche the way leads out into the open first)
  if(niche){if(room<=.45&&t*far<5.5)continue;niche=false;}
  if(room<open){if(room<=0)return 0;open=room;}
  const floor=at(g.floor,x,z)<.2?at(g.height,x,z):at(g.low,x,z);if(y<floor-.3)return 0;}
 return open;
}
/** The light at a point that faces (nx,ny,nz), linear, in out[0..2]; soft: how much reaches a face that looks away. out[3..5]: where it comes from, as long as it is one-sided (0..1). */
export function lightAt(x,y,z,nx,ny,nz,out,soft=.34){
 out[0]=AMBIENT[0];out[1]=AMBIENT[1];out[2]=AMBIENT[2];let wx=0,wy=0,wz=0,sum=AMBIENT[2];const all=lights(),gx=Math.floor((x-GMIN)/GCELL),gz=Math.floor((z-GMIN)/GCELL),near=gx>=0&&gx<GN&&gz>=0&&gz<GN?lightGrid(all)[gz*GN+gx]:all;
 for(let i=0;i<near.length;i++){
  const l=near[i],dx=l.x-x,dy=l.y-y,dz=l.z-z,q=dx*dx+dy*dy+dz*dz;if(q>l.reach*l.reach)continue;
  const d=Math.sqrt(q)||1e-3,face=Math.max(0,(dx*nx+dy*ny+dz*nz)/d*(1-soft)+soft);if(face<=0)continue;
  const end=1-d/l.reach,v=l.power*end*end/(3.2+q*.42)*face;if(v<.004)continue;
  const open=l.near?1:sees(x+nx*.7,y+ny*.7,z+nz*.7,l.x,l.y,l.z);if(open<=0)continue;
  out[0]+=l.color[0]*v*open;out[1]+=l.color[1]*v*open;out[2]+=l.color[2]*v*open;const k=v*open*Math.max(l.color[0],l.color[1],l.color[2]),glow=l.kind==='glow'?.35:1;wx+=dx/d*k*glow;wy+=dy/d*k*glow;wz+=dz/d*k*glow;sum+=k;
 }
 // straight in the beam of the moon
 for(let i=0;i<HOLES.length;i++){const l=all[i],t=(y-l.to[1])/(l.from[1]-l.to[1]);if(t<-.1||t>1.2)continue;const cx=l.to[0]+(l.from[0]-l.to[0])*t,cz=l.to[2]+(l.from[2]-l.to[2])*t,e=Math.sqrt((x-cx)**2+(z-cz)**2)/(l.r*.86);if(e>1.25)continue;const v=(1-Math.min(1,Math.max(0,(e-.55)/.7)))*(.3+.7*Math.max(0,ny))*(l.bright??(i?.5:.95));out[0]+=l.color[0]*v;out[1]+=l.color[1]*v;out[2]+=l.color[2]*v;const ax=l.from[0]-l.to[0],ay=l.from[1]-l.to[1],az=l.from[2]-l.to[2],al=Math.hypot(ax,ay,az);wx+=ax/al*v;wy+=ay/al*v;wz+=az/al*v;sum+=v;}
 out[3]=wx/sum;out[4]=wy/sum;out[5]=wz/sum;return out;
}
