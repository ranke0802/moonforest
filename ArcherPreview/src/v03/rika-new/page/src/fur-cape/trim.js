// (copied from the comparison page by sync.sh: do not change here)
// What is sewn to the new cape: the light fur along the neck edge and the hood's rim, the hood lying on her back, the silver hare on the moon that closes it, and its chain. Only shapes and places in here, no Babylon:
// the lab draws from the same. Everything hangs on the drawn sheet (cloth.js, createSheet): its first rows lie on her shirt, so fur, hood and brooch go with her shoulders and cannot come off them.
import {FUR,buildFur,createLag} from './fur.js';
export {FUR,buildFur};
const PI=Math.PI,rnd=i=>{const s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s);},smooth=(a,b,v)=>{const t=v<=a?0:v>=b?1:(v-a)/(b-a);return t*t*(3-2*t);},mix=(a,b,k)=>a+(b-a)*k,len=(x,y,z)=>Math.sqrt(x*x+y*y+z*z);
// ---- the hood lying down: a soft pouch over the first rows of the back, in the shape the closed cape has there; it goes with her chest and is lifted where the cape beneath it stands farther out.
export const HOOD=Object.freeze({from:21,to:59,step:2,
 // along it from the neck edge: inside, rim, over the back, lower end: row of the sheet, how far off it (m)
 way:[[0,.002],[.45,.010],[.95,.032],[1.25,.052],[1.95,.068],[2.9,.069],[3.8,.055],[4.6,.030],[5.0,.003]],folds:[.24,.16]});
export function buildHood(H=HOOD){const C=(H.to-H.from)/H.step+1,R=H.way.length,n=C*R,at=new Uint16Array(n*2),part=new Float32Array(n),off=new Float32Array(n),I=[],E=new Float32Array(n),deep=new Float32Array(n);
 for(let r=0;r<R;r++)for(let c=0;c<C;c++){const i=r*C+c,x=c/(C-1)*2-1,w=Math.pow(Math.max(0,1-Math.pow(Math.abs(x),2.6)),.62),[row,h]=H.way[r],v=r/(R-1),q=Math.max(0,row*(.60+.40*w));at[i*2]=H.from+c*H.step;at[i*2+1]=Math.floor(q);part[i]=q-Math.floor(q);
   // two soft folds, bowed like the pouch itself
   const f=v>.2?H.folds[0]*Math.cos((v*2.1+.45*x*x)*PI*2)+H.folds[1]*Math.cos(x*PI*2.5+v*2):0,s=smooth(.15,.45,v)*smooth(1,.8,v);off[i]=c===0||c===C-1?-.007:h*w*(1+f*s)+.0035;deep[i]=Math.max(0,-f*s)*.5;E[i]=r<=3?0:1;}
 for(let r=0;r<R-1;r++)for(let c=0;c<C-1;c++){const a=r*C+c,b=a+1,d=a+C,e=d+1;I.push(a,b,d,b,e,d);}
 return {C,R,n,at,part,off,deep,in:E,base:new Float32Array(n*3),I:Uint16Array.from(I),P:new Float32Array(n*3),N:new Float32Array(n*3)};}
// ---- the brooch: a hare sitting on a crescent moon. Own drawing, millimetres, she looks at it from ahead (x to the right of whoever looks). Two steps of light come from the slanted rims, the lines are engraved.
const HARE=[[-7.2,-6.4],[-8.6,-4.6],[-8.4,-2.2],[-6.9,.2],[-4.4,1.7],[-1.7,2.2],[.2,2.6],[.9,3.6],[.6,5.2],[-.9,8.4],[-1.5,11.2],[-.7,12.4],[.5,11.6],[1.7,8.8],[2.2,6.6],[2.7,9.4],[3.6,12.4],[4.8,13.0],[5.4,11.6],[5.1,8.6],[4.3,5.6],[5.6,4.6],[6.9,3.0],[7.1,1.7],[6.0,.9],[4.3,.7],[3.7,-.7],[3.9,-2.6],[4.6,-4.6],[5.9,-5.6],[5.7,-6.6],[3.2,-6.8],[1.4,-6.2],[.2,-6.6]];
const LINES=[[[-6.6,-5.4],[-5.6,-3.0],[-3.4,-1.8],[-1.2,-2.4],[-.4,-4.4]],[[1.0,-5.6],[1.6,-3.6],[1.5,-1.6]],[[-.4,10.4],[.4,8.4],[1.1,6.4]],[[4.4,11.2],[4.0,8.8],[3.5,6.6]]],EYE=[4.7,3.1];
export function buildBrooch(){const P=[],N=[],A=[],I=[],put=(x,y,z,n,t)=>{P.push(x/1000,y/1000,z/1000);const l=Math.hypot(...n);N.push(...n.map(v=>v/l));A.push(t);return A.length-1;};
 // a flat piece with a slanted rim: outline (counterclockwise), height of its face, how far the rim leans out
 const piece=(L,z0,z1,lean,tone=0)=>{let area=0;L.forEach((p,i)=>{const q=L[(i+1)%L.length];area+=p[0]*q[1]-q[0]*p[1];});if(area<0)L=[...L].reverse();const n=L.length,out=L.map((p,i)=>{const a=L[(i+n-1)%n],b=L[(i+1)%n],d1=[p[0]-a[0],p[1]-a[1]],d2=[b[0]-p[0],b[1]-p[1]],l1=Math.hypot(...d1),l2=Math.hypot(...d2),m=[d1[1]/l1+d2[1]/l2,-d1[0]/l1-d2[0]/l2],k=Math.hypot(...m)||1;return [m[0]/k,m[1]/k];});
  // the face: ears cut
  const face=L.map(p=>put(p[0],p[1],z1,[0,0,1],tone)),idx=L.map((_,i)=>i),cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);let guard=0;while(idx.length>3&&guard++<4000){for(let i=0;i<idx.length;i++){const a=idx[(i+idx.length-1)%idx.length],b=idx[i],c=idx[(i+1)%idx.length];if(cross(L[a],L[b],L[c])<=1e-9)continue;if(idx.some(k=>k!==a&&k!==b&&k!==c&&cross(L[a],L[b],L[k])>=0&&cross(L[b],L[c],L[k])>=0&&cross(L[c],L[a],L[k])>=0))continue;I.push(face[a],face[b],face[c]);idx.splice(i,1);break;}}if(idx.length===3)I.push(...idx.map(i=>face[i]));
  for(let i=0;i<n;i++){const j=(i+1)%n,p=L[i],q=L[j],m=[out[i][0]+out[j][0],out[i][1]+out[j][1],1.1],a=put(p[0],p[1],z1,m,tone),b=put(q[0],q[1],z1,m,tone),c=put(p[0]+out[i][0]*lean,p[1]+out[i][1]*lean,z0,m,tone),d=put(q[0]+out[j][0]*lean,q[1]+out[j][1]*lean,z0,m,tone);I.push(a,c,b,b,c,d);}};
 // the moon: open above on the right, the hare sits in its bend
 const moon=[];const ro=17.6,ri=14.4,cx=2.6,cy=3.4;for(let i=0;i<=26;i++){const a=(78+i*(274/26))*PI/180;moon.push([Math.cos(a)*ro,Math.sin(a)*ro]);}const inner=[];for(let i=0;i<=22;i++){const a=(80+i*(268/22))*PI/180;inner.push([cx+Math.cos(a)*ri,cy+Math.sin(a)*ri]);}piece([...moon,...inner.reverse()],0,2.2,.9);
 piece(HARE.map(([x,y])=>[x*1.0+.2,y*1.0-1.2]),.4,3.6,.9);
 for(const l of LINES)for(let i=1;i<l.length;i++){const [x0,y0]=l[i-1],[x1,y1]=l[i],d=Math.hypot(x1-x0,y1-y0),nx=-(y1-y0)/d*.34,ny=(x1-x0)/d*.34,z=3.68,a=put(x0+.2+nx,y0-1.2+ny,z,[0,0,1],1),b=put(x0+.2-nx,y0-1.2-ny,z,[0,0,1],1),c=put(x1+.2+nx,y1-1.2+ny,z,[0,0,1],1),e=put(x1+.2-nx,y1-1.2-ny,z,[0,0,1],1);I.push(a,b,c,c,b,e);}
 {const [x,y]=EYE,k=[];for(let i=0;i<7;i++)k.push(put(x+.2+Math.cos(i/7*2*PI)*.62,y-1.2+Math.sin(i/7*2*PI)*.72,3.7,[0,0,1],1));for(let i=1;i<6;i++)I.push(k[0],k[i],k[i+1]);}
 // a star in the open side of the moon
 {const s=[];for(let i=0;i<8;i++){const r=i%2?1.0:2.9,a=i/8*2*PI+PI/2;s.push([10.4+Math.cos(a)*r,10.6+Math.sin(a)*r]);}piece(s,.2,1.8,.4);}
 return {n:A.length,P:Float32Array.from(P),N:Float32Array.from(N),A:Float32Array.from(A),I:Uint16Array.from(I)};}
// ---- the chain: two fine strands from the brooch to a stud under the fur on her left. Each is a ribbon that is turned to the eye when it is drawn (side -1 or 1); along: metres, for its links.
export const CHAIN=Object.freeze({points:11,sag:[.017,.026],wide:.0019});
export function buildChain(K=CHAIN){const n=K.points,I=[],side=new Float32Array(n*4),part=new Float32Array(n*4);for(let s=0;s<2;s++)for(let i=0;i<n;i++){const o=(s*n+i)*2;side[o]=-1;side[o+1]=1;part[o]=part[o+1]=i/(n-1);if(i)I.push(o-2,o-1,o,o-1,o+1,o);}return {n:n*4,side,part,I:Uint16Array.from(I),P:new Float32Array(n*12),T:new Float32Array(n*12),L:new Float32Array(n*4)};}
// ---- where all of it is now. sheet: the drawn cloth; pins: where the cloth is held (first the neck line, C places), yoke: the first row as it lies closed (C-2 places; it does not go with a half that opens)
export function createTrim({sheet,C,shut,F=FUR,H=HOOD,K=CHAIN}){// shut: the closed cape's first rows, kept with her chest (drapes.js)
 const {C2,P:SP}=sheet,left=new Float64Array(3),hood=buildHood(H),brooch=buildBrooch(),chain=buildChain(K),nf=F.frames,ring=new Float32Array(nf*16),sway=new Float32Array(nf*4),lag=createLag(nf),seat=new Float32Array(16),stud=new Float64Array(3),swing=new Float64Array(6),swas=new Float64Array(3),sspeed=new Float64Array(3);let begun=false,front=.01;
 // the hood's own shape: over the closed cape's back
 {const {n,at,part,off,base}=hood,net=(r,c,e)=>shut[(r*C+c)*3+e],p=(r,c)=>{const a=Math.min(3,r|0),f=r-a;return [0,1,2].map(e=>net(a,c,e)*(1-f)+net(a+1,c,e)*f);};for(let i=0;i<n;i++){const c=Math.max(1,Math.min(C-2,at[i*2]/2|0)),r=(at[i*2+1]+part[i])/2,q=p(r,c),u=p(Math.max(0,r-.6),c),d=p(r+.6,c),a=p(r,c-1),b=p(r,c+1),x=[0,1,2].map(e=>b[e]-a[e]),y=[0,1,2].map(e=>d[e]-u[e]),m=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]],l=Math.hypot(...m),s=m[2]>0?-1:1;for(let e=0;e<3;e++)base[i*3+e]=q[e]+m[e]/l*off[i]*s;}}
 // how far back the cape stands behind her shoulders, in a small chart of 18 by 11 places
 const MX=18,MY=11,CELL=.025,chart=new Float32Array(MX*MY);
 // how far the ring stands off the neck line behind, where it is the hood's rim
 const back=Float64Array.from({length:nf},(_,i)=>{const x=(i/(nf-1)*(C2-1)-H.from)/(H.to-H.from)*2-1;return Math.abs(x)>=1?0:Math.pow(1-Math.pow(Math.abs(x),2.6),.62);}),col=i=>i/(nf-1)*(C-1),A=new Float64Array(3),B=new Float64Array(3),T=new Float64Array(3);
 const pick=(L,n,x,o)=>{const c=Math.max(0,Math.min(n-2,x|0)),f=x-c;for(let e=0;e<3;e++)o[e]=L[c*3+e]+(L[c*3+3+e]-L[c*3+e])*f;};
 const frame=(i,pins,yoke)=>{const Y=C-2,x=col(i),o=i*16,g=back[i];pick(pins,C,x,A);pick(yoke,Y,Math.max(0,Math.min(Y-1.001,x-1)),B);const x0=Math.max(0,x-.8),x1=Math.min(C-1.001,x+.8);let ax=0,ay=0,az=0;pick(pins,C,x1,T);ax=T[0];ay=T[1];az=T[2];pick(pins,C,x0,T);ax-=T[0];ay-=T[1];az-=T[2];
     let bx=B[0]-A[0],by=B[1]-A[1],bz=B[2]-A[2],l=1/(len(bx,by,bz)+1e-9);bx*=l;by*=l;bz*=l;l=ax*bx+ay*by+az*bz;ax-=bx*l;ay-=by*l;az-=bz*l;l=1/(len(ax,ay,az)+1e-9);ax*=l;ay*=l;az*=l;const nx=by*az-bz*ay,ny=bz*ax-bx*az,nz=bx*ay-by*ax,s=nx*(A[0]-pins[60])+ny+nz*(A[2]-pins[62])>=0?1:-1;
     // behind, on the hood's rim, the fur falls over the hood's back
     const out=g*.050,up=g*.050,a1=g*.98,c1=Math.cos(a1),s1=Math.sin(a1);for(let e=0;e<3;e++){const b=e?e===1?by:bz:bx,n=(e?e===1?ny:nz:nx)*s;ring[o+e]=A[e]+b*out+n*up;ring[o+4+e]=e?e===1?ay:az:ax;ring[o+8+e]=b*c1+n*s1;ring[o+12+e]=n*c1-b*s1;}};
 // The fur lies on what is there: where an arm lifts the cloth, the roll's outer half goes up with it (4th number of the frame's first line); where the cape pushes the hood outwards, the whole roll does. All of it fades in
 // and out with the way from the roll and in a few hundredths of a second, so that nothing in it can jump; then the locks, which come a moment later.
 const rise=new Float64Array(nf),bump=new Float64Array(nf+2),lay=dt=>{const {C:hc,P:HP}=hood,quick=begun&&dt>0?1-Math.exp(-dt/.030):1,slow=begun&&dt>0?1-Math.exp(-dt/.070):1;for(let i=0;i<nf;i++){const o=i*16,c=i/(nf-1)*(C2-1),x=(c-H.from)/H.step;let best=0,out=0;const see=(P,p)=>{const x=P[p]-ring[o],y=P[p+1]-ring[o+1],z=P[p+2]-ring[o+2];T[0]=x*ring[o+4]+y*ring[o+5]+z*ring[o+6];T[1]=x*ring[o+8]+y*ring[o+9]+z*ring[o+10];T[2]=x*ring[o+12]+y*ring[o+13]+z*ring[o+14];};
   if(x<2||x>hc-3)for(let k=Math.max(0,Math.ceil(c-1.6));k<=c+1.6&&k<C2;k++)for(let r=1;r<6;r++){see(SP,(r*C2+k)*3);const a=T[1],h=Math.min(.03,(T[2]+.001)*Math.min(1.4,.055/Math.max(.02,a)))*smooth(.010,.026,a)*(1-smooth(.070,.098,a));if(h>best)best=h;}rise[i]+=(best-rise[i])*(best>rise[i]?quick:slow);ring[o+3]=rise[i];
   if(x>-1.5&&x<hc+.5)for(let k=Math.max(0,Math.ceil(x-2.6));k<=x+2.6&&k<hc;k++)for(let r=2;r<5;r++){see(HP,(r*hc+k)*3);const h=(T[2]-.014)*(1-smooth(.014,.032,Math.abs(T[0])))*smooth(-.004,.008,T[1])*(1-smooth(.052,.078,T[1]));if(h>out)out=h;}out=Math.min(.036,out);bump[i+1]+=(out-bump[i+1])*(out>bump[i+1]?quick:slow);}
  for(let i=0;i<nf;i++){const o=i*16,h=(bump[i]+2*bump[i+1]+bump[i+2])/4;if(h>0)for(let e=0;e<3;e++)ring[o+e]+=ring[o+12+e]*h;}lag.step(dt,ring,sway);};
 // its locks stand evenly along the ring as the closed cape has it
 const fur=(()=>{const a=Float64Array.from({length:C*3},(_,k)=>shut[k]),b=Float64Array.from({length:(C-2)*3},(_,k)=>shut[C*3+3+k]),long=[0];for(let i=0;i<nf;i++){frame(i,a,b);const o=i*16;if(i)long.push(long[i-1]+len(ring[o]-ring[o-16],ring[o+1]-ring[o-15],ring[o+2]-ring[o-14]));}return buildFur(F,long);})();
 return {fur,hood,brooch,chain,ring,sway,seat,stud,rest(){begun=false;lag.rest();},
  // chest: her chest, bind -> world (12 numbers from `ch` on); wind: {wx,wy,wz}
  update(dt,pins,yoke,closure,chest,ch,wind){
   {let l=1/len(chest[ch],chest[ch+1],chest[ch+2]);for(let e=0;e<3;e++)left[e]=chest[ch+e]*l;}
   // the small spring of the chain, worked out for the time that has passed
   const W1=14,Z1=.42*W1,D1=W1*Math.sqrt(1-.42*.42),E1=Math.exp(-Z1*dt),C1=Math.cos(D1*dt),S1=Math.sin(D1*dt)/D1;
   for(let i=0;i<nf;i++)frame(i,pins,yoke);
   // the hood: with her chest, and never under the cape
   {const {C:n,R,base,off,P,N}=hood,g=1/len(chest[ch],chest[ch+1],chest[ch+2]),lx=left[0],ly=left[1],lz=left[2],ux=chest[ch+3]*g,uy=chest[ch+4]*g,uz=chest[ch+5]*g,bx=-chest[ch+6]*g,by=-chest[ch+7]*g,bz=-chest[ch+8]*g,ox=pins[60],oy=pins[61],oz=pins[62];
    chart.fill(-1);for(let i=C2,end=C2*11;i<end;i++){const o=i*3,x=SP[o]-ox,y=SP[o+1]-oy,z=SP[o+2]-oz,a=(x*lx+y*ly+z*lz)/CELL+(MX-1)/2,b=2-(x*ux+y*uy+z*uz)/CELL,d=x*bx+y*by+z*bz,p=Math.floor(a),q=Math.floor(b);if(p<0||q<0||p>MX-2||q>MY-2)continue;const k=q*MX+p;if(d>chart[k])chart[k]=d;if(d>chart[k+1])chart[k+1]=d;if(d>chart[k+MX])chart[k+MX]=d;if(d>chart[k+MX+1])chart[k+MX+1]=d;}
    for(let i=0;i<hood.n;i++){const d=i*3,x=base[d],y=base[d+1],z=base[d+2],w=Math.max(0,off[i])*4;P[d]=x*chest[ch]+y*chest[ch+3]+z*chest[ch+6]+chest[ch+9]+sway[48]*w;P[d+1]=x*chest[ch+1]+y*chest[ch+4]+z*chest[ch+7]+chest[ch+10]+sway[49]*w;P[d+2]=x*chest[ch+2]+y*chest[ch+5]+z*chest[ch+8]+chest[ch+11]+sway[50]*w;
     const X=P[d]-ox,Y=P[d+1]-oy,Z=P[d+2]-oz,a=(X*lx+Y*ly+Z*lz)/CELL+(MX-1)/2,b=2-(X*ux+Y*uy+Z*uz)/CELL,p=Math.max(0,Math.min(MX-2,Math.floor(a))),q=Math.max(0,Math.min(MY-2,Math.floor(b))),f=Math.max(0,Math.min(1,a-p)),h=Math.max(0,Math.min(1,b-q)),k=q*MX+p,far=(chart[k]*(1-f)+chart[k+1]*f)*(1-h)+(chart[k+MX]*(1-f)+chart[k+MX+1]*f)*h,need=far+(i<n||i%n===0||i%n===n-1?-.007:.007)-(X*bx+Y*by+Z*bz);if(need>0){P[d]+=bx*need;P[d+1]+=by*need;P[d+2]+=bz*need;}}
    for(let r=0;r<R;r++)for(let c=0;c<n;c++){const l=(r*n+(c?c-1:0))*3,q=(r*n+(c<n-1?c+1:c))*3,u=((r?r-1:0)*n+c)*3,d=((r<R-1?r+1:r)*n+c)*3,ax=P[q]-P[l],ay=P[q+1]-P[l+1],az=P[q+2]-P[l+2],bx=P[d]-P[u],by=P[d+1]-P[u+1],bz=P[d+2]-P[u+2],x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,k=1/(len(x,y,z)+1e-12),o=(r*n+c)*3;N[o]=x*k;N[o+1]=y*k;N[o+2]=z*k;}}
   lay(dt);
   // the brooch: over the two places where the front edges are held; x: her left, y: up along the closing, z: off her
   {const p=closure;let ux=p[0]+p[3]-p[6]-p[9],uy=p[1]+p[4]-p[7]-p[10],uz=p[2]+p[5]-p[8]-p[11],l=1/len(ux,uy,uz);ux*=l;uy*=l;uz*=l;l=left[0]*ux+left[1]*uy+left[2]*uz;let x=left[0]-ux*l,y=left[1]-uy*l,z=left[2]-uz*l;l=1/len(x,y,z);x*=l;y*=l;z*=l;const nx=y*uz-z*uy,ny=z*ux-x*uz,nz=x*uy-y*ux;seat.set([x,y,z,0,ux,uy,uz,0,nx,ny,nz,0]);for(let e=0;e<3;e++)seat[12+e]=(p[e]+p[3+e]+p[6+e]+p[9+e])/4+(e?e===1?uy:uz:ux)*.002;{let far=.006;for(let r=1;r<7;r++)for(let c=0;c<7;c++)for(let k=0;k<2;k++){const o=(r*C2+(k?C2-1-c:c))*3,X=SP[o]-seat[12],Y=SP[o+1]-seat[13],Z=SP[o+2]-seat[14],a=X*x+Y*y+Z*z,b=X*ux+Y*uy+Z*uz;if(a*a+b*b<.00042)far=Math.max(far,X*nx+Y*ny+Z*nz);}front+=(Math.min(.045,far)+.0025-front)*(begun&&dt>0?1-Math.exp(-dt*18):1);seat[12]+=nx*front;seat[13]+=ny*front;seat[14]+=nz*front;}seat[15]=1;
    // the chain hangs from its rim to a stud under the fur on her left
    const o=(C-4)*3,m=(C-5)*3;for(let e=0;e<3;e++)stud[e]=yoke[o+e]*.75+yoke[m+e]*.25+(e?e===1?ny:nz:nx)*(.010+front*.55);const a=[0,1,2].map(e=>seat[12+e]+seat[e]*.0165+seat[4+e]*.001);
    const M=[0,1,2].map(e=>(a[e]+stud[e])/2);if(!begun||!(dt>0)){for(let e=0;e<3;e++){swas[e]=M[e];sspeed[e]=0;swing[e]=swing[3+e]=0;}}else for(let e=0;e<3;e++){const s1=(M[e]-swas[e])/dt,d=swing[e],u=swing[3+e]-(s1-sspeed[e])*.5;swas[e]=M[e];sspeed[e]=s1;swing[3+e]=E1*(u*(C1-Z1*S1)-d*W1*W1*S1);swing[e]=Math.max(-.016,Math.min(.016,E1*(d*(C1+Z1*S1)+u*S1)));}
    const {points:n,sag}=K;for(let s=0;s<2;s++)for(let i=0;i<n;i++){const t=i/(n-1),q=4*t*(1-t),w=(s*n+i)*6;for(let e=0;e<3;e++){const y=a[e]+(stud[e]-a[e])*t+q*(swing[e]*(s?1:.8)-(e===1?sag[s]:0)+(e?e===1?ny:nz:nx)*.004);chain.P[w+e]=chain.P[w+3+e]=y;}}
    for(let i=1;i<n-1;i++){let need=0;for(let s=0;s<2;s++){const w=(s*n+i)*6;for(let r=2;r<10;r+=2)for(let c=C2-9;c<C2;c+=1){const o=(r*C2+c)*3,X=SP[o]-chain.P[w],Y=SP[o+1]-chain.P[w+1],Z=SP[o+2]-chain.P[w+2],a=X*seat[0]+Y*seat[1]+Z*seat[2],b=X*seat[4]+Y*seat[5]+Z*seat[6];if(a*a+b*b<.0004)need=Math.max(need,X*nx+Y*ny+Z*nz+.004);}}if(need>0)for(let s=0;s<2;s++)for(let k=0;k<2;k++){const w=(s*n+i)*6+k*3;chain.P[w]+=nx*need;chain.P[w+1]+=ny*need;chain.P[w+2]+=nz*need;}}
    for(let s=0;s<2;s++)for(let i=0;i<n;i++){const w=(s*n+i)*6,u=(s*n+Math.max(0,i-1))*6,d=(s*n+Math.min(n-1,i+1))*6;let l=0;for(let e=0;e<3;e++){const y=chain.P[d+e]-chain.P[u+e];chain.T[w+e]=y;l+=y*y;}l=1/(Math.sqrt(l)+1e-9);for(let e=0;e<3;e++)chain.T[w+3+e]=chain.T[w+e]*=l;const k=(s*n+i)*2;chain.L[k]=chain.L[k+1]=i?chain.L[k-2]+len(chain.P[w]-chain.P[w-6],chain.P[w+1]-chain.P[w-5],chain.P[w+2]-chain.P[w-4]):0;}}
   begun=true;}};
}
