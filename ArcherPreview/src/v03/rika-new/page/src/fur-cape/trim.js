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
// ---- the center crescent moon clasp (silver, at the front neck closing) and the separate 3D bunny brooch (white + soft pink, on Rika's right chest).
function makePieceBuilder(){
 const P=[],N=[],A=[],I=[];
 const put=(x,y,z,n,t)=>{P.push(x/1000,y/1000,z/1000);const l=Math.hypot(...n)||1;N.push(n[0]/l,n[1]/l,n[2]/l);A.push(t);return A.length-1;};
 const piece=(L,z0,z1,lean,tone=0)=>{
  let area=0;L.forEach((p,i)=>{const q=L[(i+1)%L.length];area+=p[0]*q[1]-q[0]*p[1];});
  if(area<0)L=[...L].reverse();
  const n=L.length,out=L.map((p,i)=>{const a=L[(i+n-1)%n],b=L[(i+1)%n],d1=[p[0]-a[0],p[1]-a[1]],d2=[b[0]-p[0],b[1]-p[1]],l1=Math.hypot(...d1)||1,l2=Math.hypot(...d2)||1,m=[d1[1]/l1+d2[1]/l2,-d1[0]/l1-d2[0]/l2],k=Math.hypot(...m)||1;return [m[0]/k,m[1]/k];});
  const face=L.map(p=>put(p[0],p[1],z1,[0,0,1],tone)),idx=L.map((_,i)=>i),cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  let guard=0;while(idx.length>3&&guard++<4000){for(let i=0;i<idx.length;i++){const a=idx[(i+idx.length-1)%idx.length],b=idx[i],c=idx[(i+1)%idx.length];if(cross(L[a],L[b],L[c])<=1e-9)continue;if(idx.some(k=>k!==a&&k!==b&&k!==c&&cross(L[a],L[b],L[k])>=0&&cross(L[b],L[c],L[k])>=0&&cross(L[c],L[a],L[k])>=0))continue;I.push(face[a],face[b],face[c]);idx.splice(i,1);break;}}
  if(idx.length===3)I.push(...idx.map(i=>face[i]));
  for(let i=0;i<n;i++){const j=(i+1)%n,p=L[i],q=L[j],m=[out[i][0]+out[j][0],out[i][1]+out[j][1],1.1],a=put(p[0],p[1],z1,m,tone),b=put(q[0],q[1],z1,m,tone),c=put(p[0]+out[i][0]*lean,p[1]+out[i][1]*lean,z0,m,tone),d=put(q[0]+out[j][0]*lean,q[1]+out[j][1]*lean,z0,m,tone);I.push(a,c,b,b,c,d);}
 };
 const oval=(cx,cy,rx,ry,seg,rot=0)=>{const L=[],ca=Math.cos(rot),sa=Math.sin(rot);for(let i=0;i<seg;i++){const a=i/seg*2*PI,ux=Math.cos(a)*rx,uy=Math.sin(a)*ry;L.push([cx+ux*ca-uy*sa,cy+ux*sa+uy*ca]);}return L;};
 const finish=()=>({n:A.length,P:Float32Array.from(P),N:Float32Array.from(N),A:Float32Array.from(A),I:Uint16Array.from(I)});
 return {piece,oval,put,finish};
}

/** Center neck crescent moon clasp (silver, tone=0; dark accent tone=0.5). Slim 2.2mm relief so ink never overlaps face. */
export function buildBrooch(){
 const {piece,oval,finish}=makePieceBuilder();
 // Subtle dark inner medallion backing behind the silver crescent
 piece(oval(0,1.0,10.5,9.8,18),0,.85,.6,.5);
 // Crisp upward-opening bright silver crescent moon clasp right below the fur collar (matching rika-design-0102.jpg)
 const moon=[],inner=[];
 const ro=15.8,ri=11.8,cy=4.5;
 for(let i=0;i<=26;i++){const a=(-165+i*(150/26))*PI/180;moon.push([Math.cos(a)*ro,Math.sin(a)*ro]);}
 for(let i=0;i<=22;i++){const a=(-18-i*(144/22))*PI/180;inner.push([Math.cos(a)*ri,cy+Math.sin(a)*ri]);}
 piece([...moon,...inner],.90,1.95,.65,0);
 // Small centered silver star/diamond stud nested inside the crescent opening
 piece([[0,6.2],[3.6,1.8],[0,-2.6],[-3.6,1.8]],.95,2.20,.5,0);
 return finish();
}

/**
 * 3D white & soft-pink bunny brooch pinned on Rika's right chest cape (viewer's left).
 * Slim 2.4mm enamel-pin relief so its silhouette outline stays strictly behind the front face.
 * Encoded into HARE_FS `mark` tones: 1.0 = white enamel/plush, 1.5 = soft pink inner ears/ribbon/cheeks, 2.0 = dark eyes/nose.
 */
export function buildBunnyPin(){
 const {piece,oval,finish}=makePieceBuilder();
 // Cute plump round bunny body (white)
 piece(oval(0,-12.2,10.0,9.0,20),0,1.45,.85,1.0);
 // Small rounded paws at the bottom sides (white)
 piece(oval(-6.6,-18.5,3.7,2.8,12,-.16),.1,1.60,.55,1.0);
 piece(oval(6.6,-18.5,3.7,2.8,12,.16),.1,1.60,.55,1.0);
 // Round cute bunny head (white, slightly prouder than body)
 piece(oval(0,1.2,11.4,9.8,22),.1,1.85,.90,1.0);
 // Tall slim upright bunny ears tilting gently outward in a V (white outer)
 piece(oval(-5.5,17.8,3.9,11.0,16,.18),.0,1.65,.65,1.0);
 piece(oval(5.5,17.8,3.9,11.0,16,-.18),.0,1.65,.65,1.0);
 // Soft-pink inner ears (tone 1.5, clearly readable on front of ears)
 piece(oval(-5.5,17.5,2.0,7.5,14,.18),1.68,2.00,.25,1.5);
 piece(oval(5.5,17.5,2.0,7.5,14,-.18),1.68,2.00,.25,1.5);
 // Soft-pink neck ribbon bow & rosy cheek blushes (tone 1.5)
 piece(oval(-4.3,-7.2,4.0,2.5,12,.22),1.50,2.05,.30,1.5);
 piece(oval(4.3,-7.2,4.0,2.5,12,-.22),1.50,2.05,.30,1.5);
 piece(oval(0,-7.2,2.2,1.9,10),1.65,2.15,.25,1.5);
 piece(oval(-6.2,-0.8,2.0,1.4,10),1.88,2.10,.15,1.5);
 piece(oval(6.2,-0.8,2.0,1.4,10),1.88,2.10,.15,1.5);
 // Crisp dark eyes and tiny bunny nose (tone 2.0)
 piece(oval(-3.9,2.2,1.50,1.75,10),1.92,2.30,.15,2.0);
 piece(oval(3.9,2.2,1.50,1.75,10),1.92,2.30,.15,2.0);
 piece(oval(0,-0.4,1.30,0.95,8),1.92,2.30,.15,2.0);
 return finish();
}
// ---- the chain: kept for API/shader compatibility, disabled in the short A-line design (rika-design-0102.jpg).
export const CHAIN=Object.freeze({points:11,sag:[.017,.026],wide:.0019});
export function buildChain(K=CHAIN){const n=K.points,I=[],side=new Float32Array(n*4),part=new Float32Array(n*4);for(let s=0;s<2;s++)for(let i=0;i<n;i++){const o=(s*n+i)*2;side[o]=-1;side[o+1]=1;part[o]=part[o+1]=i/(n-1);if(i)I.push(o-2,o-1,o,o-1,o+1,o);}return {n:n*4,side,part,I:Uint16Array.from(I),P:new Float32Array(n*12),T:new Float32Array(n*12),L:new Float32Array(n*4)};}
// ---- where all of it is now. sheet: the drawn cloth; pins: where the cloth is held (first the neck line, C places), yoke: the first row as it lies closed (C-2 places; it does not go with a half that opens)
export function createTrim({sheet,C,shut,F=FUR,H=HOOD,K=CHAIN}){// shut: the closed cape's first rows, kept with her chest (drapes.js)
 const {C2,R2,P:SP}=sheet,left=new Float64Array(3),hood=buildHood(H),brooch=buildBrooch(),bunny=buildBunnyPin(),chain=buildChain(K),nf=F.frames,ring=new Float32Array(nf*16),sway=new Float32Array(nf*4),lag=createLag(nf),seat=new Float32Array(16),bunnySeat=new Float32Array(16),stud=new Float64Array(3),swing=new Float64Array(6);let begun=false,front=.01;
 // No hood rim offset: white fur collar wraps evenly around front, sides and back of the neck (rika-design-0102.jpg).
 const back=new Float64Array(nf),col=i=>i/(nf-1)*(C-1),A=new Float64Array(3),B=new Float64Array(3),T=new Float64Array(3);
 const pick=(L,n,x,o)=>{const c=Math.max(0,Math.min(n-2,x|0)),f=x-c;for(let e=0;e<3;e++)o[e]=L[c*3+e]+(L[c*3+3+e]-L[c*3+e])*f;};
 const frame=(i,pins,yoke)=>{const Y=C-2,x=col(i),o=i*16,g=back[i];pick(pins,C,x,A);pick(yoke,Y,Math.max(0,Math.min(Y-1.001,x-1)),B);const x0=Math.max(0,x-.8),x1=Math.min(C-1.001,x+.8);let ax=0,ay=0,az=0;pick(pins,C,x1,T);ax=T[0];ay=T[1];az=T[2];pick(pins,C,x0,T);ax-=T[0];ay-=T[1];az-=T[2];
     let bx=B[0]-A[0],by=B[1]-A[1],bz=B[2]-A[2],l=1/(len(bx,by,bz)+1e-9);bx*=l;by*=l;bz*=l;l=ax*bx+ay*by+az*bz;ax-=bx*l;ay-=by*l;az-=bz*l;l=1/(len(ax,ay,az)+1e-9);ax*=l;ay*=l;az*=l;const nx=by*az-bz*ay,ny=bz*ax-bx*az,nz=bx*ay-by*ax,s=nx*(A[0]-pins[60])+ny+nz*(A[2]-pins[62])>=0?1:-1;
     const out=g*.020,up=g*.052,a1=g*.80,c1=Math.cos(a1),s1=Math.sin(a1);for(let e=0;e<3;e++){const b=e?e===1?by:bz:bx,n=(e?e===1?ny:nz:nx)*s;ring[o+e]=A[e]+b*out+n*up;ring[o+4+e]=e?e===1?ay:az:ax;ring[o+8+e]=b*c1+n*s1;ring[o+12+e]=n*c1-b*s1;}};
 const rise=new Float64Array(nf);let riseSettling=false,frontSettling=false;
 const lay=dt=>{riseSettling=false;const quick=begun&&dt>0?1-Math.exp(-dt/.030):1,slow=begun&&dt>0?1-Math.exp(-dt/.055):1;for(let i=0;i<nf;i++){const o=i*16,c=i/(nf-1)*(C2-1),fromFront=Math.min(i,nf-1-i),frontMask=smooth(2,6,fromFront);let best=0;const see=(P,p)=>{const x=P[p]-ring[o],y=P[p+1]-ring[o+1],z=P[p+2]-ring[o+2];T[0]=x*ring[o+4]+y*ring[o+5]+z*ring[o+6];T[1]=x*ring[o+8]+y*ring[o+9]+z*ring[o+10];T[2]=x*ring[o+12]+y*ring[o+13]+z*ring[o+14];};
   if(frontMask>.001)for(let k=Math.max(0,Math.ceil(c-1.6));k<=c+1.6&&k<C2;k++)for(let r=1;r<6;r++){see(SP,(r*C2+k)*3);const a=T[1],h=Math.min(.008,(T[2]+.001)*Math.min(1.2,.045/Math.max(.02,a)))*smooth(.012,.028,a)*(1-smooth(.070,.098,a))*frontMask;if(h>best)best=h;}const prev=rise[i];rise[i]+=(best-rise[i])*(best>rise[i]?quick:slow);if(Math.abs(rise[i]-prev)>5e-5||Math.abs(best-rise[i])>2e-4)riseSettling=true;ring[o+3]=rise[i];}
  lag.step(dt,ring,sway);};
 // its locks stand evenly along the ring as the closed cape has it
 const fur=(()=>{const a=Float64Array.from({length:C*3},(_,k)=>shut[k]),b=Float64Array.from({length:(C-2)*3},(_,k)=>shut[C*3+3+k]),long=[0];for(let i=0;i<nf;i++){frame(i,a,b);const o=i*16;if(i)long.push(long[i-1]+len(ring[o]-ring[o-16],ring[o+1]-ring[o-15],ring[o+2]-ring[o-14]));}return buildFur(F,long);})();
 return {fur,hood,brooch,bunny,chain,ring,sway,seat,bunnySeat,stud,rest(){begun=false;rise.fill(0);riseSettling=false;frontSettling=false;lag.rest();},
  isQuiet(){if(!begun||riseSettling||frontSettling)return false;for(let i=0;i<nf*4;i++)if(Math.abs(sway[i])>3e-4)return false;return true;},
  // chest: her chest, bind -> world (12 numbers from `ch` on); wind: {wx,wy,wz}
  update(dt,pins,yoke,closure,chest,ch,wind){
   void wind;
   {let l=1/len(chest[ch],chest[ch+1],chest[ch+2]);for(let e=0;e<3;e++)left[e]=chest[ch+e]*l;}
   for(let i=0;i<nf;i++)frame(i,pins,yoke);
   lay(dt);
   // 1. Center crescent moon clasp: right below the fur collar at the front neck closing (clear of the fur roll)
   {const p=closure;let ux=p[0]+p[3]-p[6]-p[9],uy=p[1]+p[4]-p[7]-p[10],uz=p[2]+p[5]-p[8]-p[11],l=1/len(ux,uy,uz);ux*=l;uy*=l;uz*=l;l=left[0]*ux+left[1]*uy+left[2]*uz;let x=left[0]-ux*l,y=left[1]-uy*l,z=left[2]-uz*l;l=1/len(x,y,z);x*=l;y*=l;z*=l;const nx=y*uz-z*uy,ny=z*ux-x*uz,nz=x*uy-y*ux;seat[0]=x;seat[1]=y;seat[2]=z;seat[3]=0;seat[4]=ux;seat[5]=uy;seat[6]=uz;seat[7]=0;seat[8]=nx;seat[9]=ny;seat[10]=nz;seat[11]=0;for(let e=0;e<3;e++)seat[12+e]=(p[e]+p[3+e]+p[6+e]+p[9+e])/4-(e?e===1?uy:uz:ux)*.006;{let far=.008;for(let r=1;r<6;r++)for(let c=0;c<6;c++)for(let k=0;k<2;k++){const o=(r*C2+(k?C2-1-c:c))*3,X=SP[o]-seat[12],Y=SP[o+1]-seat[13],Z=SP[o+2]-seat[14],a=X*x+Y*y+Z*z,b=X*ux+Y*uy+Z*uz;if(a*a+b*b<.00048)far=Math.max(far,X*nx+Y*ny+Z*nz);}const prevF=front,wantF=Math.min(.046,far)+.005;front+=(wantF-front)*(begun&&dt>0?1-Math.exp(-dt*18):1);frontSettling=Math.abs(front-prevF)>5e-5||Math.abs(wantF-front)>2e-4;seat[12]+=nx*front;seat[13]+=ny*front;seat[14]+=nz*front;}seat[15]=1;}
   // 2. Bunny brooch: pinned directly on the cloth surface of Rika's right chest (viewer's left), moving 1:1 with the cape cloth!
   {
    // Sheet column c ~ 7 (Rika's right chest front panel, viewer's left), row r ~ 6 (clear below the white fur collar)
    const rc=Math.min(R2-3,6),cc=7;
    const at=(r,c)=>(r*C2+c)*3;
    const pC=at(rc,cc),pU=at(rc-2,cc),pD=at(rc+2,cc),pL=at(rc,Math.max(0,cc-2)),pR=at(rc,Math.min(C2-1,cc+2));
    // Surface position averaged over a small 5-point cross for rock-steady attachment without jitter or sinking
    const px=(SP[pC]*2+SP[pU]+SP[pD]+SP[pL]+SP[pR])/6;
    const py=(SP[pC+1]*2+SP[pU+1]+SP[pD+1]+SP[pL+1]+SP[pR+1])/6;
    const pz=(SP[pC+2]*2+SP[pU+2]+SP[pD+2]+SP[pL+2]+SP[pR+2])/6;
    // Local up along cloth (toward neck)
    let uy=SP[pU+1]-SP[pD+1],ux=SP[pU]-SP[pD],uz=SP[pU+2]-SP[pD+2];
    let lu=1/(len(ux,uy,uz)+1e-9);ux*=lu;uy*=lu;uz*=lu;
    // Local horizontal along cloth (from Rika's outer right toward center chest = +left direction)
    let xx=SP[pL]-SP[pR],xy=SP[pL+1]-SP[pR+1],xz=SP[pL+2]-SP[pR+2];
    // Orthonormalize X against U
    const dotXU=xx*ux+xy*uy+xz*uz;xx-=ux*dotXU;xy-=uy*dotXU;xz-=uz*dotXU;
    let lx=1/(len(xx,xy,xz)+1e-9);xx*=lx;xy*=lx;xz*=lx;
    // Outward normal N = X x U; verify it faces away from chest center (+front/outward from seat)
    let nx=xy*uz-xz*uy,ny=xz*ux-xx*uz,nz=xx*uy-xy*ux;
    const fnDot=nx*seat[8]+ny*seat[9]+nz*seat[10];
    if(fnDot<0){nx=-nx;ny=-ny;nz=-nz;xx=-xx;xy=-xy;xz=-xz;}
    // Ensure bunny sits right-side-up and faces forward cleanly
    const ln=1/(len(nx,ny,nz)+1e-9);nx*=ln;ny*=ln;nz*=ln;
    // Re-orthogonalize X = U x N so handedness is exact
    xx=uy*nz-uz*ny;xy=uz*nx-ux*nz;xz=ux*ny-uy*nx;
    // If X points opposite to Rika's left (right-to-left on screen), keep mirror-symmetric pin upright
    bunnySeat[0]=xx;bunnySeat[1]=xy;bunnySeat[2]=xz;bunnySeat[3]=0;
    bunnySeat[4]=ux;bunnySeat[5]=uy;bunnySeat[6]=uz;bunnySeat[7]=0;
    bunnySeat[8]=nx;bunnySeat[9]=ny;bunnySeat[10]=nz;bunnySeat[11]=0;
    // Sit 4mm proud of the cloth surface so it never sinks or floats
    bunnySeat[12]=px+nx*.0040;bunnySeat[13]=py+ny*.0040;bunnySeat[14]=pz+nz*.0040;bunnySeat[15]=1;
   }
   begun=true;}};
}
