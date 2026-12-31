// Floor, walls, roof and water of the new cave at any point, out of plan.js, and the same on a half metre grid (the grid of the cave's old distance field: 321 x 321 from -80).
// Everything else - the ground one walks on, the rock one sees, walls for bodies, camera and sight - reads these, so none of them can disagree. No engine here: the workers load it.
//   floor   metres to the edge of the floor, negative on it          height  the floor there (blended where rooms and ways meet)
//   air     metres to the wall, negative in the open                 roof    the lowest the roof may hang
//   lake    metres to the shore, negative over the water             low     the ground where nobody walks: bed of the lake, scree beside the steps
import {ROOMS,WAYS,AIR,LAKE,BROOK} from './plan.js';
export const N=321,STEP=.5,MIN=-80;
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const long=(a,b)=>Math.sqrt(a*a+b*b);
const ellipse=(s,x,z)=>{const dx=x-s.x,dz=z-s.z,k=long(dx*s.irx,dz*s.irz),m=long(dx,dz);return m<1e-6?-s.minr:m*(1-1/k);};
export const SEGMENTS=WAYS.flatMap(way=>way.line.slice(1).map((b,i)=>({way:way.id,a:way.line[i],b})));
const SHAPES=[...ROOMS.map(r=>({id:r.id,room:{...r,irx:1/r.rx,irz:1/r.rz,minr:Math.min(r.rx,r.rz)},h:r.h,roof:r.roof,big:r.rx})),...SEGMENTS.map(s=>({id:s.way,a:s.a,b:s.b,dx:s.b[0]-s.a[0],dz:s.b[1]-s.a[1],il2:1/((s.b[0]-s.a[0])**2+(s.b[1]-s.a[1])**2),big:4}))];
const AIR_FAST=AIR.map(r=>({...r,irx:1/r.rx,irz:1/r.rz,minr:Math.min(r.rx,r.rz)}));
const LAKE_FAST=LAKE.shapes.map(([cx,cz,rx,rz])=>({cx,cz,irx:1/rx,irz:1/rz,minr:Math.min(rx,rz)}));
// Rough edges, quieter where a told picture or a bench needs a sure place.
const rough=(x,z)=>.42*Math.sin(x*.61+Math.sin(z*.23)*1.4)+.30*Math.cos(z*.79+x*.17)+.16*Math.sin(x*1.7+z*1.3);
const calm=(x,z)=>.35+.65*smooth(17,21,long(x-29,z+30));
const dist=new Float64Array(SHAPES.length),plain=new Float64Array(SHAPES.length),levels=new Float64Array(SHAPES.length),vaults=new Float64Array(SHAPES.length),airs=new Float64Array(AIR.length);
/** Everything about one place, written into `out` (one object, used again). */
export function placeAt(x,z,out={}){
 let d=Infinity,flat=Infinity,best=0;
 for(let i=0;i<SHAPES.length;i++){
  const s=SHAPES[i];let e;
  if(s.room){e=ellipse(s.room,x,z);levels[i]=s.h;vaults[i]=s.roof;plain[i]=e;if(s.room.cut!==undefined)e=Math.max(e,z-s.room.cut);}
  else{const {a,b}=s,raw=((x-a[0])*s.dx+(z-a[1])*s.dz)*s.il2,t=raw<0?0:raw>1?1:raw;e=long(x-a[0]-s.dx*t,z-a[1]-s.dz*t)-(a[3]+(b[3]-a[3])*t);levels[i]=a[2]+(b[2]-a[2])*t;vaults[i]=a[4]+(b[4]-a[4])*t;plain[i]=e;}
  dist[i]=e;if(e<d){d=e;best=i;}if(plain[i]<flat)flat=plain[i];
 }
 let h=0,w=0;for(let i=0;i<SHAPES.length;i++){const q=(dist[i]-d)*(1/1.1);if(q>14)continue;const k=Math.exp(-q);h+=levels[i]*k;w+=k;}
 const edge=rough(x,z)*calm(x,z),floor=d+edge;let air=floor-.9,over=flat;const wide=rough(x*.7,z*.7)*1.6;
 for(let i=0;i<AIR_FAST.length;i++){const e=ellipse(AIR_FAST[i],x,z);airs[i]=e;if(e+wide<air)air=e+wide;if(e<over)over=e;}
 // Halls: the vault comes down toward their walls. Where a low way enters a high room the roof rises over a few metres.
 let r=0,v=0;const vault=(e,y,big)=>{const q=(e-over)*(1/1.6);if(q>14)return;const k=Math.exp(-q)*(big>5?1.6:1);r+=(y-(big>9?Math.max(0,(e+6)*(1/6))*3.2:0))*k;v+=k;};
 for(let i=0;i<SHAPES.length;i++)vault(plain[i],vaults[i],SHAPES[i].big);for(let i=0;i<AIR_FAST.length;i++)vault(airs[i],AIR_FAST[i].roof,AIR_FAST[i].rx);
 out.floor=floor;out.height=h/w;out.at=SHAPES[best].id;out.air=air;out.roof=r/v+.35*Math.sin(x*.4)*Math.cos(z*.33);
 let lake=Infinity;for(let i=0;i<LAKE_FAST.length;i++){const L=LAKE_FAST[i],dx=x-L.cx,dz=z-L.cz,k=long(dx*L.irx,dz*L.irz),m=long(dx,dz),e=m<1e-6?-L.minr:m*(1-1/k);if(e<lake)lake=e;}
 out.lake=lake+rough(x*.8,z*.8);
 return out;
}
/** The brook: metres from its middle line and the height of its water, or null away from it. */
export function brookAt(x,z){
 let best=null,d=Infinity;const line=BROOK.line;
 for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz))),e=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);if(e<d){d=e;best={d,level:a[2]+(b[2]-a[2])*t,i:i-1,t};}}
 return best&&best.d<4?best:null;
}
// The ground off the floor: the bed of the lake, a bank up from it, and beside the steps scree that lies lower than they do. Against a wall the floor simply runs on.
export function lowAt(p){
 if(p.lake<0)return Math.max(-2.6,-.35+p.lake*.55);
 const beside=smooth(.5,1.8,p.floor)*smooth(-.2,-1.4,p.air),scree=p.height+(Math.min(p.height*.5-.2,p.height-.8)-p.height)*beside;
 return Math.min(scree-.02,.12+p.lake*.95);
}
let made=null;
/** The grids, some rows at a time (place is index j*N+i, x=i*STEP+MIN, z=j*STEP+MIN). Deep in the rock, where nothing asks for more than "rock", a block of four metres takes one answer. */
export function* growFields(){
 if(made)return made;
 const K=N*N,g={floor:new Float32Array(K),height:new Float32Array(K),air:new Float32Array(K),roof:new Float32Array(K),lake:new Float32Array(K),low:new Float32Array(K)},p={};
 const put=(k,p)=>{g.floor[k]=p.floor;g.height[k]=p.height;g.air[k]=p.air;g.roof[k]=p.roof;g.lake[k]=p.lake;g.low[k]=lowAt(p);};
 for(let J=0;J<N;J+=8){
  for(let I=0;I<N;I+=8){
   const j1=Math.min(N,J+8),i1=Math.min(N,I+8);placeAt((I+3.5)*STEP+MIN,(J+3.5)*STEP+MIN,p);
   if(p.air>12){for(let j=J;j<j1;j++)for(let i=I;i<i1;i++)put(j*N+i,p);continue;}
   for(let j=J;j<j1;j++)for(let i=I;i<i1;i++){placeAt(i*STEP+MIN,j*STEP+MIN,p);put(j*N+i,p);}
  }
  yield J;
 }
 return made??=g;
}
export function fields(){if(!made){const run=growFields();let r=run.next();while(!r.done)r=run.next();made=r.value;}return made;}
export const fieldsReady=()=>!!made;
/** Grids another thread has worked out (ready.js): taken once, before anybody asked here. */
export function adoptFields(g){if(made)return false;const K=N*N;if(!g||!['floor','height','air','roof','lake','low'].every(k=>g[k] instanceof Float32Array&&g[k].length===K))throw new Error('cave fields: not whole');made=g;return true;}
/** Between the points of one grid. */
export function at(grid,x,z){
 let u=(x-MIN)/STEP,v=(z-MIN)/STEP;u=u<0?0:u>N-1.001?N-1.001:u;v=v<0?0:v>N-1.001?N-1.001:v;
 const i=u|0,j=v|0,a=u-i,b=v-j,k=j*N+i;return (grid[k]*(1-a)+grid[k+1]*a)*(1-b)+(grid[k+N]*(1-a)+grid[k+N+1]*a)*b;
}
/** Exact distances on the grid: metres from every point to the nearest one that is `solid` (Felzenszwalb), less a third of a cell. */
export function distances(solid){
 const K=N*N,sq=new Float64Array(K),row=new Float64Array(N),res=new Float64Array(N),site=new Int32Array(N),edge=new Float64Array(N+1),run=()=>{let k=0;site[0]=0;edge[0]=-Infinity;edge[1]=Infinity;for(let q=1;q<N;q++){let s;do{s=((row[q]+q*q)-(row[site[k]]+site[k]**2))/(2*(q-site[k]));if(s<=edge[k])k--;else break;}while(k>=0);site[++k]=q;edge[k]=s;edge[k+1]=Infinity;}k=0;for(let q=0;q<N;q++){while(edge[k+1]<q)k++;res[q]=(q-site[k])**2+row[site[k]];}};
 for(let j=0;j<N;j++){for(let i=0;i<N;i++)row[i]=solid(j*N+i)?0:1e12;run();for(let i=0;i<N;i++)sq[j*N+i]=res[i];}
 const out=new Float32Array(K);for(let i=0;i<N;i++){for(let j=0;j<N;j++)row[j]=sq[j*N+i];run();for(let j=0;j<N;j++)out[j*N+i]=Math.max(0,Math.sqrt(res[j])*STEP-STEP*.35);}
 return out;
}
