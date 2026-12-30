// The back of the horse as it is in this very picture: how high coat and saddle stand at a place, for what comes to lie on them (the hem of her cape behind the saddle, ride.js rest). It sank 14 cm into the horse's back
// where she sat still and 19 in the gallop, whose back goes up and down under the saddle by a hand's breadth (measured 2026-12-30).
// A net of places on the coat follows the horse's own joints as its skin does: each place is a mixture of three corners of the model, worked out once, told by joint (as wagon-horse.js has the place of the saddle).
// From it comes a chart, four centimetres a field, that stands still under the saddle: who asks for a height reads it there.
//
//  const back=createHorseBack();  back.of(horse root, saddle) → false when there is nothing to lie on;  once a picture: back.read();  back.high(x,z) → metres (-9: nothing there)
// Told in the saddle's own metres [to the near side (her left), up, toward the horse's head]. Lifetime: with whoever made it; it keeps hold of one horse at most (forget()). Nothing is made per picture.
import {WAGON_HORSE} from '../wagon-horse.js';

// The net on the coat; the chart under the saddle: where it begins, how wide a field, how many.
const NET=Object.freeze({x:-.34,dx:.085,nx:9,z:-.78,dz:.08,nz:14}),CHART=Object.freeze({x:-.40,dx:.04,nx:21,z:-.62,dz:.04,nz:22}),NONE=-9,MODEL=WAGON_HORSE.height/87;/* (metres of one unit of the model) */
// riding-saddle.js placeRidingSaddle(): the saddle's middle lies so far behind the place on the back that is at nothing in the model. EDGE: the saddle is taken so much wider all round: cloth goes over an edge, not through its corner
const BEHIND=.09,EDGE=.02;
// Beside what is there it falls away so steeply (metres a field).
const FALL=.07;
// Every triangle over the places of a net: found(which place, how high, its corners a b c, their shares u v w). P: corners times `scale`, `shift` farther ahead; none that lies below `low`; `wide`: as seen from so far beside it too
function over(P,tri,scale,shift,net,found,low=-1e9,wide=0){
 for(let t=0;t<tri.length;t+=3){const a=tri[t]*3,b=tri[t+1]*3,c=tri[t+2]*3,ya=P[a+1],yb=P[b+1],yc=P[c+1];if(ya<low&&yb<low&&yc<low)continue;const ax=P[a]*scale,az=P[a+2]*scale+shift,bx=P[b]*scale,bz=P[b+2]*scale+shift,cx=P[c]*scale,cz=P[c+2]*scale+shift;
  const i0=Math.max(0,Math.ceil((Math.min(ax,bx,cx)-wide-net.x)/net.dx)),i1=Math.min(net.nx-1,Math.floor((Math.max(ax,bx,cx)+wide-net.x)/net.dx));if(i0>i1)continue;const j0=Math.max(0,Math.ceil((Math.min(az,bz,cz)-wide-net.z)/net.dz)),j1=Math.min(net.nz-1,Math.floor((Math.max(az,bz,cz)+wide-net.z)/net.dz));if(j0>j1)continue;const d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-12)continue;
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)for(let e=wide?0:4;e<(wide?9:5);e++){const x=net.x+i*net.dx+wide*(e%3-1),z=net.z+j*net.dz+wide*((e/3|0)-1),u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d,w=1-u-v;if(u<-1e-9||v<-1e-9||w<-1e-9)continue;found(j*net.nx+i,(u*ya+v*yb+w*yc)*scale,a/3,b/3,c/3,u,v,w);}}
}
export function createHorseBack(){
 const {nx,nz}=NET,n=nx*nz,C=CHART,N=C.nx*C.nz,at=new Float64Array(n*3),top=new Float64Array(N),chart=new Float64Array(N);let horse=null,seat=null,chain=[],nodes=[],rows=null,from=null;
 // The net's own triangles, both ways across each field: the higher of the two is taken, so it is a cloth over the coat.
 const mesh=[];for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;mesh.push(a,b,c,b,d,c,a,b,d,a,d,c);}
 // what each place is made of: for each joint that has a share in it the place as that joint sees it, times its share
 function learn(coat){
  const P=coat.getVerticesData('position'),J=coat.getVerticesData('matricesIndices'),W=coat.getVerticesData('matricesWeights'),tri=coat.getIndices(),bones=coat.skeleton?.bones;if(!P||!J||!W||!tri||!bones)return false;
  const best=new Float64Array(n).fill(NONE),own=new Array(n).fill(null);over(P,tri,MODEL,BEHIND,NET,(k,y,a,b,c,u,v,w)=>{if(y>best[k]){best[k]=y;own[k]=[a,b,c,u,v,w];}},.85/MODEL);
  const used=new Map(),list=[],start=new Int32Array(n+1);for(let k=0;k<n;k++){start[k]=list.length;const o=own[k];if(!o)continue;const share=new Map();for(let e=0;e<3;e++){const c=o[e],f=o[e+3];for(let q=0;q<4;q++){const w=W[c*4+q]*f,j=J[c*4+q];if(!(w>1e-5))continue;const s=share.get(j)??share.set(j,[0,0,0,0]).get(j);s[0]+=P[c*3]*w;s[1]+=P[c*3+1]*w;s[2]+=P[c*3+2]*w;s[3]+=w;}}
   for(const [j,[x,y,z,w]] of share){if(!used.has(j))used.set(j,used.size);const m=bones[j].getAbsoluteInverseBindMatrix().m;list.push(used.get(j),x*m[0]+y*m[4]+z*m[8]+w*m[12],x*m[1]+y*m[5]+z*m[9]+w*m[13],x*m[2]+y*m[6]+z*m[10]+w*m[14],w);}}
  start[n]=list.length;nodes=[...used.keys()].map(j=>bones[j].getTransformNode?.()??null);if(!nodes.length||nodes.some(node=>!node))return false;
  // the joints and all they hang from, from the horse's root down
  const deep=node=>{let d=0;for(let u=node.parent;u;u=u.parent)d++;return d;},all=new Set();for(const node of nodes)for(let u=node;u;u=u.parent)all.add(u);chain=[...all].sort((a,b)=>deep(a)-deep(b));rows=Float64Array.from(list);from=start;return true;
 }
 return {
  // (the same horse as before: nothing is done)
  of(root,saddle){
   if(root===horse&&saddle===seat)return !!rows;horse=root;seat=saddle;rows=null;chain=[];nodes=[];const coat=root?.getChildMeshes?.(false,m=>m.name==='wagon_horse')[0];if(!coat||!saddle||!learn(coat)){rows=null;return false;}
   top.fill(NONE);const P=saddle.getVerticesData?.('position'),tri=saddle.getIndices?.();if(P&&tri)over(P,tri,1,0,C,(k,y)=>{if(y>top[k])top[k]=y;},-1e9,EDGE);return true;
  },
  forget(){horse=seat=rows=null;chain=[];nodes=[];},
  read(){
   if(!rows)return false;for(let i=0;i<chain.length;i++)chain[i].computeWorldMatrix(true);const m=seat.getWorldMatrix().m,ll=1/(m[0]*m[0]+m[1]*m[1]+m[2]*m[2]);
   for(let k=0;k<n;k++){const a=from[k],b=from[k+1],o=k*3;if(a===b){at[o+1]=NONE;continue;}let x=-m[12],y=-m[13],z=-m[14];for(let r=a;r<b;r+=5){const q=nodes[rows[r]].getWorldMatrix().m,u=rows[r+1],v=rows[r+2],w=rows[r+3],s=rows[r+4];x+=u*q[0]+v*q[4]+w*q[8]+s*q[12];y+=u*q[1]+v*q[5]+w*q[9]+s*q[13];z+=u*q[2]+v*q[6]+w*q[10]+s*q[14];}
    at[o]=(x*m[0]+y*m[1]+z*m[2])*ll;at[o+1]=(x*m[4]+y*m[5]+z*m[6])*ll;at[o+2]=(x*m[8]+y*m[9]+z*m[10])*ll;}
   // cloth goes straight over a dent (between belly and thigh there is a deep one)
   for(let i=0;i<nx;i++){let had=at[i*3+1];for(let k=nx+i;k<n-nx;k+=nx){const y=at[k*3+1],next=at[(k+nx)*3+1],l=(had+next)/2;if(y>NONE&&had>NONE&&next>NONE&&l>y)at[k*3+1]=l;had=y;}}
   // the chart: the net from above, and the saddle on it
   chart.set(top);for(let t=0;t<mesh.length;t+=3){const a=mesh[t]*3,b=mesh[t+1]*3,c=mesh[t+2]*3,ya=at[a+1],yb=at[b+1],yc=at[c+1];if(ya===NONE||yb===NONE||yc===NONE)continue;const ax=(at[a]-C.x)/C.dx,az=(at[a+2]-C.z)/C.dz,bx=(at[b]-C.x)/C.dx,bz=(at[b+2]-C.z)/C.dz,cx=(at[c]-C.x)/C.dx,cz=(at[c+2]-C.z)/C.dz,d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(d<1e-9&&d>-1e-9)continue;
    const i0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),i1=Math.min(C.nx-1,Math.floor(Math.max(ax,bx,cx))),j0=Math.max(0,Math.ceil(Math.min(az,bz,cz))),j1=Math.min(C.nz-1,Math.floor(Math.max(az,bz,cz))),e=1/d;
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const u=((bz-cz)*(i-cx)+(cx-bx)*(j-cz))*e,v=((cz-az)*(i-cx)+(ax-cx)*(j-cz))*e,w=1-u-v;if(u<-1e-6||v<-1e-6||w<-1e-6)continue;const y=u*ya+v*yb+w*yc,o=j*C.nx+i;if(y>chart[o])chart[o]=y;}}
   // beside what is there it falls away steeply
   for(let j=0;j<C.nz;j++){const o=j*C.nx;for(let i=1;i<C.nx;i++){const y=chart[o+i-1]-FALL;if(y>chart[o+i])chart[o+i]=y;}for(let i=C.nx-2;i>=0;i--){const y=chart[o+i+1]-FALL;if(y>chart[o+i])chart[o+i]=y;}}
   for(let j=C.nz-2;j>=0;j--)for(let i=0;i<C.nx;i++){const y=chart[(j+1)*C.nx+i]-FALL,o=j*C.nx+i;if(y>chart[o])chart[o]=y;}
   return true;
  },
  high(x,z){
   const u=(x-C.x)/C.dx,v=(z-C.z)/C.dz;if(!rows||!(u>=0&&v>=0&&u<C.nx-1&&v<C.nz-1))return NONE;const i=u|0,j=v|0,f=u-i,g=v-j,o=j*C.nx+i;
   return (chart[o]*(1-f)+chart[o+1]*f)*(1-g)+(chart[o+C.nx]*(1-f)+chart[o+C.nx+1]*f)*g;
  },
 };
}
