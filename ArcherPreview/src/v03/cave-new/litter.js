// What a cave drops and grows by itself, laid into the same skin as the rock (one drawing, one light): chips of slate and rounded stones at the foot of the walls, round the columns and on the scree, and
// strap ferns with small shoots where water stands. All of it lies outside the line people walk in (fields.js floor > 0, a little less for what is flat): no foot ever goes through a stone or a leaf.
// Stones wear the rock's own paint (skin.js: nothing marked), leaves a colour of their own, dark at the root and light at the tip (things.js does the same for what people left).
import {ROCK,noise,columnAt,rockAt,relief,layNets} from './rock.js';
import {fields,at,brookAt} from './fields.js';
import {PILLARS,BOULDERS} from './plan.js';
import {withParts} from './drip.js';
import {ROOTED,TIPS} from './paint.js';
export const LITTER=Object.freeze({stones:520,ferns:210});
const chance=seed=>{let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;let t=s^(s>>>15);t=Math.imul(t,0x2c1b3c6d);t^=t>>>12;return (t>>>0)/4294967296;};};
// How high the stone lies here, seen from above, a little over the height people walk at; null where there is rock over it or a drop.
const c={};
function ground(x,z){columnAt(x,z,c);const top=c.height+.55;if(rockAt(c,top)<.12)return null;let y=top;for(let i=0;i<30;i++){const d=rockAt(c,y);if(d<.012)return y;y-=Math.max(.018,d*.6);if(y<c.height-1.1)return null;}return y;}
function collector(skin){
 const P=[],N=[],K=[],T=new Map(),V=skin.positions.length/3,t=ROCK.tile,tx=Math.ceil((ROCK.x1-ROCK.x0)/t);
 return {P,N,K,T,list:(x,z)=>{const key=Math.floor((z-ROCK.z0)/t)*tx+Math.floor((x-ROCK.x0)/t);return T.get(key)??T.set(key,[]).get(key);},put:(x,y,z,nx,ny,nz,c)=>{P.push(x,y,z);N.push(nx,ny,nz);if(c)K.push(c[0],c[1],c[2]);return V+P.length/3-1;}};
}
// a face of any number of corners; the side it looks to is `n`
function face(o,q,n,idx,colours=null){const ids=q.map((p,i)=>o.put(p[0],p[1],p[2],n[0],n[1],n[2],colours?.[i])),[a,b,d]=q,m=[(b[1]-a[1])*(d[2]-a[2])-(b[2]-a[2])*(d[1]-a[1]),(b[2]-a[2])*(d[0]-a[0])-(b[0]-a[0])*(d[2]-a[2]),(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0])],out=m[0]*n[0]+m[1]*n[1]+m[2]*n[2]>0;for(let i=2;i<ids.length;i++)out?idx.push(ids[0],ids[i],ids[i-1]):idx.push(ids[0],ids[i-1],ids[i]);}
const cross=(a,b,d)=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(n[0],n[1],n[2])||1;return [n[0]/l,n[1]/l,n[2]/l];};
// a chip of slate: five to seven corners round, flat, split off at a slant
function chip(o,x,y,z,size,r){
 const n=5+Math.floor(r()*3),turn=r()*6.28,long=1+r()*.9,high=size*(.22+.42*r()),lean=(r()-.5)*.5,side=(r()-.5)*.5,A=Math.cos(turn),B=Math.sin(turn),top=[],low=[],idx=o.list(x,z);
 for(let i=0;i<n;i++){const a=i/n*6.283+(r()-.5)*.5,k=size*(.72+.5*r()),u=Math.cos(a)*k*long*.62,v=Math.sin(a)*k*.62,X=u*A+v*B,Z=-u*B+v*A,s=1.06+.16*r();top.push([x+X,y+high+X*lean+Z*side,z+Z]);low.push([x+X*s,y-.09,z+Z*s]);}
 const up=cross(top[0],top[Math.floor(n/3)],top[Math.floor(n*2/3)]);face(o,top,up[1]<0?up.map(q=>-q):up,idx);
 for(let i=0;i<n;i++){const j=(i+1)%n,q=[low[i],low[j],top[j],top[i]];let m=cross(q[0],q[1],q[2]);const cx=(q[0][0]+q[1][0])/2-x,cz=(q[0][2]+q[1][2])/2-z;if(m[0]*cx+m[2]*cz<0)m=m.map(k=>-k);face(o,q,m,idx);}
}
// a stone the water has rolled: twelve corners, no two alike
const g=(1+Math.sqrt(5))/2,ICO=[[-1,g,0],[1,g,0],[-1,-g,0],[1,-g,0],[0,-1,g],[0,1,g],[0,-1,-g],[0,1,-g],[g,0,-1],[g,0,1],[-g,0,-1],[-g,0,1]].map(p=>{const l=Math.hypot(...p);return p.map(v=>v/l);}),SIDES=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
function boulder(o,x,y,z,size,r){
 const turn=r()*6.28,A=Math.cos(turn),B=Math.sin(turn),wide=.8+.5*r(),flat=.52+.26*r(),idx=o.list(x,z),q=ICO.map(p=>{const k=size*(.78+.42*r()),X=p[0]*k*wide,Z=p[2]*k,Y=p[1]*k*flat;return [x+X*A+Z*B,y+size*flat*.42+Y,z-X*B+Z*A];}),mid=[x,y+size*flat*.42,z];
 const ids=q.map((p,i)=>{let n=[p[0]-mid[0],(p[1]-mid[1])*1.5,p[2]-mid[2]];const l=Math.hypot(...n)||1;return o.put(p[0],p[1],p[2],n[0]/l,n[1]/l,n[2]/l);});
 for(const [a,b,d] of SIDES){const m=cross(q[a],q[b],q[d]),out=m[0]*(q[a][0]-mid[0])+m[1]*(q[a][1]-mid[1])+m[2]*(q[a][2]-mid[2])>0;if(q[a][1]<y-.05&&q[b][1]<y-.05&&q[d][1]<y-.05)continue;out?idx.push(ids[a],ids[d],ids[b]):idx.push(ids[a],ids[b],ids[d]);}
}
// A great block that came down long ago (plan.js BOULDERS): grown like the rock itself, only finer - flat sides where it broke off, its beds and chips the wall's own - and half sunk in the floor.
function* greatBoulders(o){
 for(const [n,[x,z,size]] of BOULDERS.entries()){
  const foot=at(fields().height,x,z),a=size,b=size*1.02,c=size*.90,y=foot+b*.30,turn=n*1.9+.6,A=Math.cos(turn),B=Math.sin(turn),r=.35,wide=Math.hypot(a,c)*.92+r,box={x0:x-wide,x1:x+wide,y0:foot-.45,y1:y+b+r,z0:z-wide,z1:z+wide};
  const skin=yield* layNets(box,.21,(X,Z,line,ny,y0,step)=>{for(let j=0;j<ny;j++){const Y=y0+j*step,u=((X-x)*A-(Z-z)*B)/a,w=((X-x)*B+(Z-z)*A)/c,v=Math.max(0,Y-y)/b,round=Math.sqrt(u*u+v*v+w*w);let flat=0;
   for(let k=0;k<7;k++){const q=k*2.399+n*1.7,e=(k-1.6)*.17,h=Math.sqrt(1-e*e);flat=Math.max(flat,(u*Math.cos(q)*h+v*e+w*Math.sin(q)*h)/(.72+.070*((k*3+n)%4)));}
   // (under its waist it goes straight down into the floor: what broke off it lies round its foot)
   line[j]=Math.min(.4,(Math.max(round*.94,flat)-1)*Math.min(a,b,c)+.34*relief(X*2.1+n*3.1,Y*2.1,Z*2.1)-.09-.16*Math.max(0,1-(Y-foot)/.35));}},40);
  const P=skin.positions,N=skin.normals,idx=o.list(x,z),from=o.put(P[0],P[1],P[2],N[0],N[1],N[2]);for(let i=3;i<P.length;i+=3)o.put(P[i],P[i+1],P[i+2],N[i],N[i+1],N[i+2]);for(const i of skin.indices)idx.push(from+i);yield n;
 }
}
export function* addStones(skin){
 const o=collector(skin),r=chance(0x51a7e),f=fields();let laid=0,tries=0;yield* greatBoulders(o);
 const lay=(x,z,size,round)=>{const y=ground(x,z);if(y===null)return false;const e=ground(x+.18,z),w=ground(x,z+.18);if(e===null||w===null||Math.abs(e-y)>.15||Math.abs(w-y)>.15)return false;(round?boulder:chip)(o,x,y,z,size,r);laid++;return true;};
 // one large stone, its children beside it
 while(laid<LITTER.stones-90&&tries<9000){
  tries++;const x=ROCK.x0+2+r()*(ROCK.x1-ROCK.x0-4),z=ROCK.z0+2+r()*(ROCK.z1-ROCK.z0-4),d=at(f.floor,x,z);if(d<.02||d>1.15||at(f.lake,x,z)<.2)continue;if(noise(x*.21+4,3,z*.21)<.42)continue;
  const size=.09+.20*r()*r()+(d>.45?.10*r():0),round=noise(x*.09,8,z*.09)>.52;if(d<size*.55||!lay(x,z,size,round))continue;
  const many=Math.floor(r()*4.6);for(let i=0;i<many;i++){const a=r()*6.28,k=size*(1.1+1.7*r()),X=x+Math.cos(a)*k,Z=z+Math.sin(a)*k,s=size*(.22+.34*r());if(at(f.floor,X,Z)>s*.5)lay(X,Z,s,round&&r()>.4);}
  if(tries%40===0)yield 0;
 }
 // round the feet of the columns, inside what one cannot walk through
 for(const p of PILLARS)for(let i=0;i<5;i++){const a=r()*6.28,k=p.r*(.80+.16*r()),x=p.x+Math.cos(a)*k,z=p.z+Math.sin(a)*k;if(at(f.floor,x,z)<.3)lay(x,z,.07+.09*r(),false);}
 yield 0;return withParts(skin,o.P,o.N,o.T,'stones');
}
export function* addFerns(skin){
 const o=collector(skin),r=chance(0x2fe41),f=fields();let grown=0,tries=0;
 // one leaf: it rises, bends over and hangs; seen from both sides
 const leaf=(x,y,z,way,long,wide,rise,idx)=>{
  const A=Math.cos(way),B=Math.sin(way),steps=long>.2?3:2,rows=[];for(let i=0;i<=steps;i++){const s=i/steps,out=long*(.18*s+.82*s*s*.92),up=long*(rise*s*1.55-(rise*.95+.35)*s*s),w=wide*(i===0?.42:i===steps?.10:1.05-.35*s),t=.12*s;rows.push([[x+A*out-B*w,y+up+w*t,z+B*out+A*w],[x+A*out+B*w,y+up+w*t,z+B*out-A*w],s]);}
  const tone=.8+.45*r(),of=s=>ROOTED.map((v,k)=>(v+(TIPS[k]-v)*s)*tone);
  for(let i=0;i<steps;i++){const [a,b,s]=rows[i],[e,d,q]=rows[i+1];let n=cross(a,b,d);if(n[1]<0)n=n.map(k=>-k);const col=[of(s),of(s),of(q),of(q)];face(o,[a,b,d,e],n,idx,col);face(o,[a,b,d,e],n.map(k=>-k),idx,col.map(k=>k.map(v=>v*.62)));}
 };
 while(grown<LITTER.ferns&&tries<16000){
  tries++;const x=ROCK.x0+2+r()*(ROCK.x1-ROCK.x0-4),z=ROCK.z0+2+r()*(ROCK.z1-ROCK.z0-4),d=at(f.floor,x,z);if(d<.05||d>1.0)continue;
  const lake=at(f.lake,x,z),mouth=Math.hypot(x-41,z-50.5),gap=Math.hypot(x-57.6,z+24.6),brook=x>-50&&x<-16&&z>6&&z<34?brookAt(x,z)?.d??9:9,wet=Math.max(lake>.1&&lake<3?1:0,brook<3.2?1:0,mouth<8.5?.9:0,gap<6?.55:0,z>14&&z<38&&x<20&&x>-20?.32:0);if(r()>wet)continue;if(noise(x*.33+9,1,z*.33)<.44)continue;
  const y=ground(x,z);if(y===null)continue;const idx=o.list(x,z),big=.55+.75*r(),n=5+Math.floor(r()*4),turn=r()*6.28;
  for(let i=0;i<n;i++)leaf(x+(r()-.5)*.05,y-.02,z+(r()-.5)*.05,turn+i*2.399+(r()-.5)*.5,(.15+.17*r())*big,(.011+.010*r())*big*1.25,.55+.5*r(),idx);
  grown++;if(tries%40===0)yield 0;
 }
 yield 0;const out=withParts(skin,o.P,o.N,o.T,'ferns');out.ferns.tint=Float32Array.from(o.K);return out;
}
