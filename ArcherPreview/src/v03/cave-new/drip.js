// Dripstone: what hangs from the roof and what grows against it from the ground. The skin of the rock (rock.js) is laid on a lattice and cannot make a point thinner than a man, so these
// are laid by hand into the same skin: cones of a few rings, their roots inside the stone. None hangs lower than the lens of the game may go over a way, none stands on the floor.
import {ROCK,noise,columnAt,rockAt} from './rock.js';
import {fields,at} from './fields.js';
import {HOLES} from './plan.js';
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export const DRIP=Object.freeze({spacing:1.35,over:7.2,longest:6.2});
// All round its root there is stone at this height: no root shows beside a slope.
const ask={};const inside=(x,z,y,r)=>{for(let i=0;i<5;i++){const a=i*1.2566;columnAt(x+Math.cos(a)*r,z+Math.sin(a)*r,ask);if(rockAt(ask,y)>-.02)return false;}return true;};
/** Where each one is: {x,z,y root,length,r,up}. Always the same ones. */
export function* placeDrips(){
 const g=fields(),list=[],c={};let s=ROCK.seed^0x51f15e;const rnd=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return ((s^(s>>>13))>>>0)/4294967296;};let n=0;
 for(let z=ROCK.z0;z<ROCK.z1;z+=DRIP.spacing)for(let x=ROCK.x0;x<ROCK.x1;x+=DRIP.spacing){
  const X=x+(rnd()-.5)*1.1,Z=z+(rnd()-.5)*1.1,a=rnd(),b=rnd(),d=rnd();if(++n%400===0)yield n;
  const air=at(g.air,X,Z);if(air>.6)continue;if(HOLES.some(h=>Math.hypot(X-h.x,Z-h.z)<h.r+1.2))continue;
  // they stand together in groups, thickest along the walls
  const group=noise(X*.16+3,1.7,Z*.16),want=smooth(.46,.76,group)*.62+smooth(-3.2,-.6,air)*.14;if(a>want)continue;
  columnAt(X,Z,c);const foot=c.floor<.4?c.height:Math.max(c.low,0),mid=Math.min(foot+4.5,(foot+c.roof)/2);if(rockAt(c,mid)<.7)continue;
  let y=mid,step=.5;while(y<ROCK.y1&&rockAt(c,y)>0)y+=step;if(y>=ROCK.y1-.6)continue;let low=y-step,high=y;for(let i=0;i<6;i++){const m=(low+high)/2;rockAt(c,m)>0?low=m:high=m;}
  const free=low-foot-(c.floor<.6?DRIP.over:4.2);if(free>.5){const l=Math.min(DRIP.longest,free,(.45+b*b*b*6.4)*(.7+group*.8)),r=.10+l*(.07+.045*d);if(l>.45&&inside(X,Z,low+.22+l*.05,r*2))list.push({x:X,z:Z,y:low,l,r,up:false,k:n});}
  // under some of them the drops have built one from below, never where one walks
  if(c.floor>.55&&c.air<-.35&&b>.45&&low-foot>3){let u=mid,e=.5;while(u>-3&&rockAt(c,u)>0)u-=e;let lo=u,hi=u+e;for(let i=0;i<6;i++){const m=(lo+hi)/2;rockAt(c,m)>0?hi=m:lo=m;}const l=Math.min(2.8,.4+d*d*2.5),r=.14+l*.12;if(hi+l>.35&&inside(X,Z,hi-.25-l*.05,r*1.9))list.push({x:X,z:Z,y:hi,l,r,up:true,k:n});}
 }
 return list;
}
/** Lays them into a skin that rock.js has grown: more positions, normals, indices, in the same tiles. */
export function* addDrips(skin){
 const list=yield* placeDrips(),SIDES=7,RINGS=[[-.5,2.3],[.05,1.5],[.20,1.05],[.45,.80],[.72,.52],[.90,.27]],T=ROCK.tile,tx=Math.ceil((ROCK.x1-ROCK.x0)/T);
 const own=(RINGS.length*SIDES)+1,tris=((RINGS.length-1)*2+1)*SIDES,V=skin.positions.length/3,pos=new Float32Array(skin.positions.length+list.length*own*3),nor=new Float32Array(pos.length),tile=new Map();
 pos.set(skin.positions);nor.set(skin.normals);let v=V;
 for(const d of list){
  const s=d.up?1:-1,start=v,key=Math.floor((d.z-ROCK.z0)/T)*tx+Math.floor((d.x-ROCK.x0)/T),lx=(noise(d.x*3.1,2,d.z*2.7)-.5)*.16,lz=(noise(d.x*2.3,5,d.z*3.3)-.5)*.16,idx=[];
  for(const [t,w] of RINGS)for(let i=0;i<SIDES;i++){const a=i/SIDES*Math.PI*2+d.k,bump=1+.34*(noise(Math.cos(a)*1.1+d.k*.7,t*2.6+d.k,Math.sin(a)*1.1)-.5)+(t<.3?.10*Math.sin(a*3+d.k):0),r=d.r*w*bump*(d.up?1.15:1);pos[v*3]=d.x+Math.cos(a)*r+lx*d.l*Math.max(0,t);pos[v*3+1]=d.y+s*(t<0?-.45-d.l*.06:t*d.l);pos[v*3+2]=d.z+Math.sin(a)*r+lz*d.l*Math.max(0,t);const ny=(t<.12?-s*-.75:s*.16);const k=1/Math.sqrt(1+ny*ny);nor[v*3]=Math.cos(a)*k;nor[v*3+1]=ny*k;nor[v*3+2]=Math.sin(a)*k;v++;}
  pos[v*3]=d.x+lx*d.l;pos[v*3+1]=d.y+s*d.l;pos[v*3+2]=d.z+lz*d.l;nor[v*3+1]=s;v++;
  for(let r=0;r<RINGS.length-1;r++)for(let i=0;i<SIDES;i++){const a=start+r*SIDES+i,b=start+r*SIDES+(i+1)%SIDES,c=a+SIDES,e=b+SIDES;if(d.up)idx.push(a,b,c,b,e,c);else idx.push(a,c,b,b,c,e);}
  const last=start+(RINGS.length-1)*SIDES,tip=v-1;for(let i=0;i<SIDES;i++){const a=last+i,b=last+(i+1)%SIDES;if(d.up)idx.push(a,b,tip);else idx.push(a,tip,b);}
  (tile.get(key)??tile.set(key,[]).get(key)).push(idx);
 }
 yield 0;
 // each tile's triangles stay together
 const out=new Uint32Array(skin.indices.length+list.length*tris*3),tiles=[];let o=0;const keyOf=t=>{const p=skin.indices[t.start]*3;return Math.max(0,Math.min(Math.ceil((ROCK.z1-ROCK.z0)/T)-1,Math.floor((skin.positions[p+2]-ROCK.z0)/T)))*tx+Math.max(0,Math.min(tx-1,Math.floor((skin.positions[p]-ROCK.x0)/T)));};
 for(const t of skin.tiles){const start=o;out.set(skin.indices.subarray(t.start,t.start+t.count),o);o+=t.count;const key=t.key??keyOf(t),more=tile.get(key);if(more){for(const idx of more){out.set(idx,o);o+=idx.length;}tile.delete(key);}tiles.push({start,count:o-start,key});}
 for(const [key,more] of tile){const start=o;for(const idx of more){out.set(idx,o);o+=idx.length;}tiles.push({start,count:o-start,key});}
 return {...skin,positions:pos,normals:nor,indices:out,tiles,drips:list.length};
}
