// Dripstone: what hangs from the roof and what grows against it from the ground. The skin of the rock (rock.js) is laid on a lattice and cannot make a point thinner than a man, so these
// are laid by hand into the same skin: cones of a few rings, their roots inside the stone. None hangs lower than the lens of the game may go over a way, none stands on the floor.
import {ROCK,noise,columnAt,rockAt} from './rock.js';
import {fields,at} from './fields.js';
import {HOLES,PILLARS} from './plan.js';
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
  const free=low-foot-(c.floor<.6?DRIP.over:4.2);if(free>.5){const l=Math.min(DRIP.longest,free,(.45+b*b*b*6.4)*(.7+group*.8)),r=.10+l*(.07+.045*d);if(l>.75&&inside(X,Z,low+.22+l*.05,r*2))list.push({x:X,z:Z,y:low,l,r,up:false,k:n});}
  // under some of them the drops have built one from below, never where one walks
  if(c.floor>.55&&c.air<-.35&&b>.45&&low-foot>3){let u=mid,e=.5;while(u>-3&&rockAt(c,u)>0)u-=e;let lo=u,hi=u+e;for(let i=0;i<6;i++){const m=(lo+hi)/2;rockAt(c,m)>0?hi=m:lo=m;}const l=Math.min(2.8,.4+d*d*2.5),r=.14+l*.12;if(hi+l>.35&&inside(X,Z,hi-.25-l*.05,r*1.9))list.push({x:X,z:Z,y:hi,l,r,up:true,k:n});}
 }
 return list;
}
/** Lays them into a skin that rock.js has grown: more positions, normals, indices, in the same tiles. */
export function* addDrips(skin){
 const list=yield* placeDrips(),SIDES=6,RINGS=[[-.5,2.3],[.05,1.5],[.17,1.24],[.215,1.0],[.42,.90],[.47,.71],[.70,.56],[.745,.40],[.91,.24]]/* each time a lip hangs over the next piece */,T=ROCK.tile,tx=Math.ceil((ROCK.x1-ROCK.x0)/T);
 const own=(RINGS.length*SIDES)+1,tris=((RINGS.length-1)*2+1)*SIDES,V=skin.positions.length/3,pos=new Float32Array(skin.positions.length+list.length*own*3),nor=new Float32Array(pos.length),give=new Float32Array(list.length*own*2)/* (give-way.js) */,tile=new Map();
 pos.set(skin.positions);nor.set(skin.normals);let v=V;
 for(const d of list){
  const s=d.up?1:-1,start=v,key=Math.floor((d.z-ROCK.z0)/T)*tx+Math.floor((d.x-ROCK.x0)/T),lx=(noise(d.x*3.1,2,d.z*2.7)-.5)*.16,lz=(noise(d.x*2.3,5,d.z*3.3)-.5)*.16,idx=[];
  for(const [t,w] of RINGS)for(let i=0;i<SIDES;i++){const a=i/SIDES*Math.PI*2+d.k,bump=1+.34*(noise(Math.cos(a)*1.1+d.k*.7,t*2.6+d.k,Math.sin(a)*1.1)-.5)+(t<.3?.10*Math.sin(a*3+d.k):0),r=d.r*w*bump*(d.up?1.15:1);pos[v*3]=d.x+Math.cos(a)*r+lx*d.l*Math.max(0,t);pos[v*3+1]=d.y+s*(t<0?-.45-d.l*.06:t*d.l);pos[v*3+2]=d.z+Math.sin(a)*r+lz*d.l*Math.max(0,t);const ny=(t<.12?-s*-.75:s*.16);const k=1/Math.sqrt(1+ny*ny);nor[v*3]=Math.cos(a)*k;nor[v*3+1]=ny*k;nor[v*3+2]=Math.sin(a)*k;v++;}
  pos[v*3]=d.x+lx*d.l;pos[v*3+1]=d.y+s*d.l;pos[v*3+2]=d.z+lz*d.l;nor[v*3+1]=s;v++;
  for(let r=0;r<RINGS.length-1;r++)for(let i=0;i<SIDES;i++){const a=start+r*SIDES+i,b=start+r*SIDES+(i+1)%SIDES,c=a+SIDES,e=b+SIDES;if(d.up)idx.push(a,b,c,b,e,c);else idx.push(a,c,b,b,c,e);}
  {const root=.45+d.l*.06,long=d.l+root;for(let k=start;k<v;k++){give[(k-V)*2]=Math.max(0,(d.up?pos[k*3+1]-d.y:d.y-pos[k*3+1])+root);give[(k-V)*2+1]=d.up?-long:long;}}
  const last=start+(RINGS.length-1)*SIDES,tip=v-1;for(let i=0;i<SIDES;i++){const a=last+i,b=last+(i+1)%SIDES;if(d.up)idx.push(a,b,tip);else idx.push(a,tip,b);}
  (tile.get(key)??tile.set(key,[]).get(key)).push(idx);
 }
 yield 0;
 // each tile's triangles stay together
 const out=new Uint32Array(skin.indices.length+list.length*tris*3),tiles=[];let o=0;const keyOf=t=>{const p=skin.indices[t.start]*3;return Math.max(0,Math.min(Math.ceil((ROCK.z1-ROCK.z0)/T)-1,Math.floor((skin.positions[p+2]-ROCK.z0)/T)))*tx+Math.max(0,Math.min(tx-1,Math.floor((skin.positions[p]-ROCK.x0)/T)));};
 for(const t of skin.tiles){const start=o;out.set(skin.indices.subarray(t.start,t.start+t.count),o);o+=t.count;const key=t.key??keyOf(t),more=tile.get(key);if(more){for(const idx of more){out.set(idx,o);o+=idx.length;}tile.delete(key);}tiles.push({start,count:o-start,key});}
 for(const [key,more] of tile){const start=o;for(const idx of more){out.set(idx,o);o+=idx.length;}tiles.push({start,count:o-start,key});}
 return {...skin,positions:pos,normals:nor,indices:out,tiles,drips:list.length,gives:[...(skin.gives??[]),{from:V,data:give}]};
}
// ----- the columns that carry the vault: stone that dripped together from above and below. A thick foot, lobe over lobe with a ragged lower edge, flutes that run down, a crown that spreads into the roof;
// one here and there has broken, and what is left of it stands and hangs. What one cannot walk through is round them (places.js obstacles), so up to a man's height they keep to it.
const BROKEN=new Map([['hall-pillar-7',[3.6,9.5]],['mana-pillar-2',[2.4,7.2]],['shore-pillar-2',[4.6,13]]]),AROUND=18;
export function* addColumns(skin){
 const P=[],N=[],T=new Map(),V=skin.positions.length/3,t=ROCK.tile,tx=Math.ceil((ROCK.x1-ROCK.x0)/t),c={};
 for(const [n,p] of PILLARS.entries()){
  columnAt(p.x,p.z,c);const foot=c.height;let y=foot+5;while(y<ROCK.y1-.6&&rockAt(c,y)>0)y+=.2;const roof=y,H=roof-foot,seed=n*7.31+3,own=[],idx=T.get(Math.floor((p.z-ROCK.z0)/t)*tx+Math.floor((p.x-ROCK.x0)/t))??T.set(Math.floor((p.z-ROCK.z0)/t)*tx+Math.floor((p.x-ROCK.x0)/t),[]).get(Math.floor((p.z-ROCK.z0)/t)*tx+Math.floor((p.x-ROCK.x0)/t)),fall=BROKEN.get(p.id);
  // lobes: where each begins, from below
  const lips=[0],deep=[];while(lips.at(-1)<H+2){const q=noise(seed*1.3,lips.length*1.71,2);deep.push({k:Math.max(.08,noise(seed,lips.length*2.3,9)*1.9-.40),a:noise(seed*.7,lips.length*1.1,4)*12.6,all:noise(seed,lips.length*3.1,6)>.60});lips.push(lips.at(-1)+.22+2.1*q*q*q+.40*q);}deep.push({k:0,a:0,all:true});
  // it stands aslant, as the drops fell: from a man's height on it wanders, up to more than a metre under the roof
  const la=noise(seed,1.5,8)*12.6,far=.35+1.05*noise(seed,4.4,8),shift=h=>far*smooth(1.8,H*.75,h)*(h/H);
  const radius=(h,a)=>{
   const A=Math.cos(a),B=Math.sin(a),ragged=h+.55*(noise(A*1.6+seed,h*.35,B*1.6)-.5)+.22*(noise(A*4+seed,h*.9,B*4)-.5);let i=0;while(i<lips.length-2&&lips[i+1]<ragged)i++;const s=(ragged-lips[i])/(lips[i+1]-lips[i]);// 0 at the lower lip of a lobe, 1 where the next hangs over it
   const base=.62+.60*Math.exp(-h*.62)+.12*Math.exp(-h*2.6)+1.75*Math.exp(-(H-h)*.40)+.26*(noise(seed,h*.16,5)-.5);
   const lobe=deep[i],side=lobe.all?1:Math.max(0,Math.cos(a-lobe.a)*.75+.25);
   return p.r/1.4*(base+(.30*(1-s)*(1-s)+.07*(1-s))*lobe.k*side*(h<.4?h/.4:1))*(1+.15*(noise(A*2.3+seed,h*.13,B*2.3)-.5)*2+.085*(noise(A*6.5,h*.10+seed,B*6.5)-.5)*2);};
  const pipe=(from,to,ends)=>{
   const rings=Math.max(4,Math.round((to-from)/.33)),start=V+P.length/3;
   for(let r=0;r<=rings;r++){const h=from+(to-from)*r/rings;for(let i=0;i<AROUND;i++){const a=i/AROUND*Math.PI*2+h*.05,jag=ends&&((ends>0&&r===rings)||(ends<0&&r===0))?(noise(Math.cos(a)*2+seed,3,Math.sin(a)*2)-.5)*1.1*ends:0,H1=h+jag,R=radius(H1,a),e=.12,da=.18,dr=(radius(H1+e,a)-radius(H1-e,a))/(2*e),ds=(radius(H1,a+da)-radius(H1,a-da))/(2*da*Math.max(.2,R)),ca=Math.cos(a),sa=Math.sin(a);let nx=ca+sa*ds,ny=-dr,nz=sa-ca*ds;const l=Math.hypot(nx,ny,nz);{const o=shift(H1);P.push(p.x+Math.cos(la)*o+ca*R,foot+H1,p.z+Math.sin(la)*o+sa*R);}N.push(nx/l,ny/l,nz/l);}
    if(r)for(let i=0;i<AROUND;i++){const A=start+(r-1)*AROUND+i,B=start+(r-1)*AROUND+(i+1)%AROUND,C=A+AROUND,D=B+AROUND;idx.push(A,B,C,B,D,C);}}
   // where it broke: rough, a little hollow
   if(ends){const ring=start+(ends>0?rings:0)*AROUND,m=V+P.length/3;for(let i=0;i<AROUND;i++){const o=(ring-V+i)*3;P.push(P[o],P[o+1],P[o+2]);N.push(0,ends,0);}{const hh=ends>0?to-.35:from+.35,o=shift(hh);P.push(p.x+Math.cos(la)*o+.1,foot+hh,p.z+Math.sin(la)*o-.08);}N.push(0,ends,0);for(let i=0;i<AROUND;i++){const A=m+i,B=m+(i+1)%AROUND;ends>0?idx.push(A,B,m+AROUND):idx.push(B,A,m+AROUND);}}
  };
  if(fall){pipe(-.5,fall[0],1);pipe(Math.min(H-1.5,fall[1]),H+.9,-1);}else pipe(-.5,H+.9,0);
  yield n;
 }
 return withParts(skin,P,N,T,'columns');
}
/** More triangles, tile by tile, into a skin that is already there. */
export function withParts(skin,P,N,T,name){
 const pos=new Float32Array(skin.positions.length+P.length),nor=new Float32Array(pos.length);pos.set(skin.positions);pos.set(P,skin.positions.length);nor.set(skin.normals);nor.set(N,skin.normals.length);
 let extra=0;for(const l of T.values())extra+=l.length;const out=new Uint32Array(skin.indices.length+extra),tiles=[],left=new Map(T);let o=0;
 for(const t of skin.tiles){const start=o;out.set(skin.indices.subarray(t.start,t.start+t.count),o);o+=t.count;const own=left.get(t.key);if(own){out.set(own,o);o+=own.length;left.delete(t.key);}tiles.push({start,count:o-start,key:t.key});}
 for(const [key,own] of left){tiles.push({start:o,count:own.length,key});out.set(own,o);o+=own.length;}
 return {...skin,positions:pos,normals:nor,indices:out,tiles,[name]:{from:skin.positions.length/3,to:pos.length/3}};
}
