// (copied from the comparison page by sync.sh: do not change here)
// Her hands round a hilt. The sword stays where the game has it (hits and trail go by it); hand and arm go the last centimetres to it, and the fingers close as a real hand closes round a grip of
// that thickness at that slant: solved beforehand on her own skin (grasp-table.js), touched up here against the hilt's true outline. No search, nothing of the past but how far a hand has closed.
//  1. the hilt is read once from the sword's own shape: guard, pommel, outline along the grip;
//  2. from where the forearm comes: how the grip slants in the palm (the wrist goes along as far as it likes to, the slant takes the rest) and how far the hand rolls round it;
//  3. the wrist goes where that palm lies on the grip, two bones after it, the elbow on its side;
//  4. fingers and thumb from the table; each bone then gives or closes by what the true outline differs there from the round grip of the table.
// Runs last, when hand and sword are where they will be drawn. A left hand that rests on the hilt in its sheath is noticed by itself (thumb to the pommel then).
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {TABLE} from './grasp-table.js';
const D=Math.PI/180,clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
// lengths in millimetres on her, angles in degrees
export const GRASP=Object.freeze({
 lean:15,             // the slant a hand likes
 side:[-19,3,20],     // the wrist sideways: to the thumb, at ease, to the little finger
 share:.5,            // of a turn between forearm and grip the wrist first takes so much
 flex:[-20,8,26],     // the wrist to the palm, at ease, to the back
 guard:9,pommel:4,    // air between index finger and guard, between the hand's edge and the pommel
 lap:6,rim:3,         // where both hands want the same place: so far they may overlap, so far the left one's edge may touch the pommel
 give:.6,             // so much less deep than the table's round grips (their deepest corner lies 1.1 in)
 near:[60,170],turn:[55,120],late:[.10,.32],// a hand so far from its place (and turned so far from it) is still on its way: open, and led there no more; after so many seconds it is there
 rests:[22,48],       // a hand that nobody told to hold, but whose palm lies so near to the grip, rests on it
 follow:22,           // how fast a hand is taken along (1/s)
 close:.11,open:.09,  // seconds from open to closed, and back
 quick:690,           // degrees a second: a joint of a closed finger turns no faster, however the sword is thrown about
 on:[34,8,2,46,22, 38,0,0,50,24, 40,2,-2,52,25, 38,6,-8,50,25, 12,-22,8,10,14]});// an open hand on its way to a grip
// hands that hold nothing, by the same 25 angles: hanging at rest (curled more towards the little finger, thumb beside the index finger), and a loose fist
export const HAND=Object.freeze({relaxed:[15,-12.5,2.5,25,12,21,-1,0,31,15,26,10,-3,35,17,30,15,-16,35,17,12,-11,-31,10,14],
 fist:[60,-3,7,90,44,71,0,1,95,48,74,3,-4,94,48,73,8,-11,88,46,34.6,-12.5,-11.4,25.8,49.4]});
const N=TABLE.size,A0=TABLE.lean[0],DA=TABLE.lean[1]-A0,COLS=TABLE.lean.length,A1=TABLE.lean[COLS-1],RS=TABLE.radii,MID=TABLE.mid,WR=TABLE.wrist,FING=['Index','Middle','Ring','Pinky'],F64=n=>new Float64Array(n);

// ---- the hilt: rows along the sword's own y, each the outline seen from the axis as mean radius and four harmonics (cos, sin); own units
const hilts=new WeakMap();
export function readHilt(sword){
 const key=sword?.geometry??sword;if(!key)return null;let h=hilts.get(key);if(h!==undefined)return h;h=null;
 const P=sword.getVerticesData?.('position'),I=sword.getIndices?.();
 if(P&&I){const step=.01,y0=.40,K=24,rows=[];
  for(let j=0;j<80;j++){const y=y0+j*step+1e-5,R=F64(K),o={y,most:0,k:F64(9)};let any=false;
   for(let t=0;t<I.length;t+=3){const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3,ya=P[a+1]-y,yb=P[b+1]-y,yc=P[c+1]-y;if((ya>0)===(yb>0)&&(yb>0)===(yc>0))continue;const s=[];
    for(const [u,v,p,q] of [[ya,yb,a,b],[yb,yc,b,c],[yc,ya,c,a]])if((u>0)!==(v>0)){const k=u/(u-v);s.push(P[p]+(P[q]-P[p])*k,P[p+2]+(P[q+2]-P[p+2])*k);}
    if(s.length<4)continue;any=true;const dx=s[2]-s[0],dz=s[3]-s[1];
    for(let i=0;i<K;i++){const ca=Math.cos(i*2*Math.PI/K),sa=Math.sin(i*2*Math.PI/K),d=ca*dz-sa*dx;if(Math.abs(d)<1e-12)continue;const l=(s[0]*dz-s[1]*dx)/d,m=(s[0]*sa-s[1]*ca)/d;if(m>=-1e-6&&m<=1+1e-6&&l>R[i])R[i]=l;}}
   if(!any){if(rows.length>20)break;rows.push(null);continue;}
   for(let i=0;i<K;i++){o.most=Math.max(o.most,R[i]);o.k[0]+=R[i]/K;for(let n=1;n<5;n++){const w=n*i*2*Math.PI/K;o.k[2*n-1]+=2*R[i]*Math.cos(w)/K;o.k[2*n]+=2*R[i]*Math.sin(w)/K;}}rows.push(o);}
  // the guard is the widest there is; under it the grip begins, and ends where it swells to the pommel
  let g=0;rows.forEach((o,j)=>{if(o&&o.y<.70&&o.most>(rows[g]?.most??0))g=j;});let s=g;while(s<rows.length&&rows[s]&&rows[s].most>.036)s++;
  const mids=rows.slice(s,s+26).filter(Boolean).map(o=>o.k[0]).sort((p,q)=>p-q),mid=mids[mids.length>>1];let e=s+12;while(e<rows.length&&rows[e]&&rows[e].most<mid*1.42)e++;
  if(mids.length>8&&e-s>10)h={from:rows[s].y-step*.5,to:(rows[e]?.y??rows[e-1].y)-step*.5,y0:rows[s].y,step,
   // a ring on the grip lifts a finger whose middle is a few millimetres beside it
   rows:rows.slice(s,e).map((o,j,L)=>{let k=o.k,r=o.k[0];for(const q of [L[j-1],L[j+1]])if(q&&q.k[0]-.0028>r){r=q.k[0]-.0028;k=q.k;}const m=Float64Array.from(k);m[0]=r;return m;}).map((m,j,L)=>{const p=L[j-1]??m,q=L[j+1]??m;return m.map((v,x)=>.15*p[x]+.7*v+.15*q[x]);})};}
 hilts.set(key,h);return h;}
const ROW=F64(9),rowAt=(h,y)=>{const L=h.rows,x=clamp((y-h.y0)/h.step,0,L.length-1.001),i=x|0,k=x-i,p=L[i],q=L[i+1];for(let j=0;j<9;j++)ROW[j]=p[j]+(q[j]-p[j])*k;return ROW;},thickAt=(h,y)=>{const L=h.rows,x=clamp((y-h.y0)/h.step,0,L.length-1.001),i=x|0;return L[i][0]+(L[i+1][0]-L[i][0])*(x-i);};
// how far the hilt goes out at height y in the direction (c, s)
const outAt=(h,y,c,s)=>{const k=rowAt(h,y),c2=c*c-s*s,s2=2*c*s,c3=c2*c-s2*s,s3=s2*c+c2*s;return k[0]+k[1]*c+k[2]*s+k[3]*c2+k[4]*s2+k[5]*c3+k[6]*s3+k[7]*(c2*c2-s2*s2)+k[8]*2*c2*s2;};

// ---- the table: value number j at a slant and a radius
const at={i:0,k:0,m:0,q:0},spot=(lean,r)=>{const x=clamp((lean-A0)/DA,0,COLS-1.0001);at.i=x|0;at.k=x-at.i;at.m=r<RS[1]?0:1;at.q=clamp((r-RS[at.m])/(RS[at.m+1]-RS[at.m]),-.4,1.3);};
const two=(T,n,j)=>{const a=(at.m*COLS+at.i)*n+j,b=a+COLS*n,k=at.k,p=T[a]+(T[a+n]-T[a])*k;return p+(T[b]+(T[b+n]-T[b])*k-p)*at.q;},val=j=>two(TABLE.base,N,j),flat=(T,j)=>{const a=at.i*N+j;return T[a]+(T[a+N]-T[a])*at.k;},lineAt=T=>T[at.i]+(T[at.i+1]-T[at.i])*at.k;

// ---- the touch-up. All in the left hand's bind axes, millimetres from the wrist (the right hand is its mirror).
// F: how the hilt lies there: x, z its own cross ways, g the way to the thumb's side, c a point of its axis; y, mm: that point along the sword, a millimetre in own units; way: +1 thumb to the guard
const frame=()=>({x:F64(3),g:F64(3),z:F64(3),c:F64(3),cx:0,cz:0,y:0,mm:1,way:1,u:0,w:0});
function lie(F,lean,tilt,psi,g_){const sa=Math.sin(lean*D),ca=Math.cos(lean*D),ct=Math.cos(tilt),st=Math.sin(tilt),g=F.g,X=F.x,Z=F.z,sg=g_*F.way;g[0]=sa*ct;g[1]=ca*ct;g[2]=st;const n=Math.sqrt(1-st*st)||1e-6,ex=-g[0]*st/n,ey=-g[1]*st/n,ez=n,fx=g[1]*ez-g[2]*ey,fy=g[2]*ex-g[0]*ez,fz=g[0]*ey-g[1]*ex,c=Math.cos(psi),s=Math.sin(psi);
 X[0]=c*ex+s*fx;X[1]=c*ey+s*fy;X[2]=c*ez+s*fz;Z[0]=sg*(g[1]*X[2]-g[2]*X[1]);Z[1]=sg*(g[2]*X[0]-g[0]*X[2]);Z[2]=sg*(g[0]*X[1]-g[1]*X[0]);}
// air between a point and the hilt; h null: a round grip of radius r
const point=(F,h,r,x,y,z)=>{const X=F.x,Z=F.z,g=F.g,u=X[0]*x+X[1]*y+X[2]*z+F.cx,w=Z[0]*x+Z[1]*y+Z[2]*z+F.cz,n=Math.sqrt(u*u+w*w)||1e-6;F.u=u/n;F.w=w/n;return n-(h?outAt(h,F.y-F.way*(g[0]*x+g[1]*y+g[2]*z)*F.mm,u/n,w/n)/F.mm:r);};
// a finger's bones move in one plane. Three places on each bone, the flesh under them; how far each joint goes, how far it is let from the table
const PLACE=[[.42,.62,.84],[.22,.52,.80],[.18,.46,.72]],FLESH=[[9.5,8.9,8.1],[7.7,7.55,6.55],[6.4,7.05,6.0]],MOST=[[-9,88],[3,109],[-4,72]],LEASH=[14,20,28],near={gap:0,slope:0,i:0},STIFF=[1.6,.8,.22];let CALM=36;
const along=(o,k,beta)=>{const c=Math.cos(beta),s=Math.sin(beta),p=o.L[k]*c-o.Z[k]*s,q=o.L[k]*s+o.Z[k]*c,v=o.v,A=o.D,B=o.N;o.p=p;o.q=q;v[0]=p*A[0]+q*B[0];v[1]=p*A[1]+q*B[1];v[2]=p*A[2]+q*B[2];};
// only: look again at the place that was nearest, no more
function bone(o,F,h,r,k,x,y,z,only){const v=o.v,A=o.D,B=o.N,T=PLACE[k],f=FLESH[k];let best=1e9;
 for(let i=only?near.i:0,e=only?i+1:3;i<e;i++){const t=T[i],g=point(F,h,r,x+t*v[0],y+t*v[1],z+t*v[2])-f[i]*o.size;if(g<best){best=g;near.i=i;const a=t*o.p,b=t*o.q,dx=a*B[0]-b*A[0],dy=a*B[1]-b*A[1],dz=a*B[2]-b*A[2];near.slope=F.u*(F.x[0]*dx+F.x[1]*dy+F.x[2]*dz)+F.w*(F.z[0]*dx+F.z[1]*dy+F.z[2]*dz);}}near.gap=best;}
// (a tenth of a millimetre is not worth ten degrees where a bone lies along the grip: CALM, millimetres per radian, squared; less for the short bones)
// W: only note the gaps there; else close each joint until its bone has the gap it should have (o.want). o.at: where the bones are afterwards
function touch(o,F,h,r,X,j,W,to){const cs=Math.cos(X[j+1]*D),ss=Math.sin(X[j+1]*D),ce=Math.cos(X[j+2]*D),se=Math.sin(X[j+2]*D),c=F.c,Q=o.at;for(let i=0;i<3;i++){o.D[i]=cs*o.d[i]-ss*o.b[i];o.N[i]=ce*o.n[i]+se*(cs*o.b[i]+ss*o.d[i]);}
 let x=o.J[0]-c[0],y=o.J[1]-c[1],z=o.J[2]-c[2],beta=0;
 for(let k=0;k<3;k++){const J=k?j+2+k:j;let b=X[J];along(o,k,(beta+b)*D);
  if(W){bone(o,F,h,r,k,x,y,z,false);W[to+k]=near.gap;}
  else{const b0=b,calm=CALM*STIFF[k],lo=Math.max(MOST[k][0],b-LEASH[k]),hi=Math.min(MOST[k][1],b+LEASH[k]);for(let n=0;n<2;n++){bone(o,F,h,r,k,x,y,z,n>0);const miss=near.gap-o.want[k],q=near.slope;if(q>-1||miss<.04&&miss>-.04)break;b=clamp(b-(miss*q+calm*(b-b0)*D)/(q*q+calm)/D,lo,hi);along(o,k,(beta+b)*D);}X[J]=b;}
  beta+=b;x+=o.v[0];y+=o.v[1];z+=o.v[2];Q[k*3]=x+c[0];Q[k*3+1]=y+c[1];Q[k*3+2]=z+c[2];}}
const palmGap=(F,h,r)=>{let m=1e9;const P=TABLE.palm,c=F.c;for(let i=0;i<P.length;i+=3){const g=point(F,h,r,P[i]-c[0],P[i+1]-c[1],P[i+2]-c[2]);if(g<m)m=g;}return m;};
// the thumb: its first bone (with the glove's edge) and its last against the grip, its last on the backs of index and middle finger
const ROOT=[[.16,12.2],[.45,11.4],[.85,8.4]],TIP=[[.30,8.45],[.55,8.2],[.80,6.1]],q0=F64(4),q1=F64(4),q2=F64(4),tb=F64(3),hit=F64(6);
const turned=(q,v,o)=>{const x=v[0],y=v[1],z=v[2],a=2*(q[1]*z-q[2]*y),b=2*(q[2]*x-q[0]*z),c=2*(q[0]*y-q[1]*x);o[0]=x+q[3]*a+q[1]*c-q[2]*b;o[1]=y+q[3]*b+q[2]*a-q[0]*c;o[2]=z+q[3]*c+q[0]*b-q[1]*a;};
const times=(p,q,o)=>{const a=p[3]*q[0]+p[0]*q[3]+p[1]*q[2]-p[2]*q[1],b=p[3]*q[1]-p[0]*q[2]+p[1]*q[3]+p[2]*q[0],c=p[3]*q[2]+p[0]*q[1]-p[1]*q[0]+p[2]*q[3],d=p[3]*q[3]-p[0]*q[0]-p[1]*q[1]-p[2]*q[2];o[0]=a;o[1]=b;o[2]=c;o[3]=d;};
const spun=(x,y,z,rad,o)=>{const s=Math.sin(rad/2);o[0]=x*s;o[1]=y*s;o[2]=z*s;o[3]=Math.cos(rad/2);};
function thumbAt(o,X){const l=Math.sqrt(X[20]*X[20]+X[21]*X[21]+X[22]*X[22])||1e-9,p=o.p,b=o.b;spun(X[20]/l,X[21]/l,X[22]/l,l*D,q0);turned(q0,b,o.h);turned(q0,o.v[0],tb);for(let i=0;i<3;i++)p[i]=o.J[i]+tb[i];spun(b[0],b[1],b[2],X[23]*D,q1);times(q0,q1,q2);turned(q2,o.v[1],tb);for(let i=0;i<3;i++)p[3+i]=p[i]+tb[i];spun(b[0],b[1],b[2],X[24]*D,q1);times(q2,q1,q2);turned(q2,o.v[2],tb);for(let i=0;i<3;i++)p[6+i]=p[3+i]+tb[i];}
// (both leave in `hit` where on the thumb it was nearest, and the way off from there)
const onGrip=(o,F,h,r,L,i)=>{let m=1e9;const p=o.p,c=F.c,X=F.x,Z=F.z;for(let n=0;n<3;n++){const t=L[n][0],x=p[i]+(p[i+3]-p[i])*t,y=p[i+1]+(p[i+4]-p[i+1])*t,z=p[i+2]+(p[i+5]-p[i+2])*t,g=point(F,h,r,x-c[0],y-c[1],z-c[2])-L[n][1];if(g<m){m=g;hit[0]=x;hit[1]=y;hit[2]=z;hit[3]=X[0]*F.u+Z[0]*F.w;hit[4]=X[1]*F.u+Z[1]*F.w;hit[5]=X[2]*F.u+Z[2]*F.w;}}return m;};
const onFingers=(o,rows)=>{let m=1e9;const p=o.p;for(let f=0;f<2;f++){const q=rows[f].t.at,z=rows[f].t.size;for(let k=0;k<2;k++){const a=k*3,x=q[a+3]-q[a],y=q[a+4]-q[a+1],w=q[a+5]-q[a+2],l=x*x+y*y+w*w,r0=(k?6.1:7)*z,r1=(k?5:6.2)*z;for(let n=0;n<3;n++){const t=TIP[n][0],u=p[3]+(p[6]-p[3])*t-q[a],v=p[4]+(p[7]-p[4])*t-q[a+1],s=p[5]+(p[8]-p[5])*t-q[a+2],c=clamp((u*x+v*y+s*w)/l,0,1),e=u-c*x,d=v-c*y,i=s-c*w,L=Math.sqrt(e*e+d*d+i*i)||1e-6,g=L-r0-(r1-r0)*c-TIP[n][1];if(g<m){m=g;hit[0]=u+q[a];hit[1]=v+q[a+1];hit[2]=s+q[a+2];hit[3]=e/L;hit[4]=d/L;hit[5]=i/L;}}}}return m;};
// The thumb's root lies off the grip as in the table; its end comes down on the fingers or on the grip, whichever is first, and goes into neither. The least turn of the whole thumb about its root
// (three ways) and of its knuckle that does so: up to three lines of four numbers, damped like the fingers
const TA=F64(12),TR=F64(3),TS=F64(4),TN=F64(4),TY=F64(3),TM=F64(9),FAR=[14*D,16*D];
const tell=(o,k,f)=>{const a=k*4,J=o.J,p=o.p,h=o.h,gx=hit[3],gy=hit[4],gz=hit[5];let x=hit[0]-J[0],y=hit[1]-J[1],z=hit[2]-J[2];TA[a]=y*gz-z*gy;TA[a+1]=z*gx-x*gz;TA[a+2]=x*gy-y*gx;x=hit[0]-p[0];y=hit[1]-p[1];z=hit[2]-p[2];TA[a+3]=h[0]*(y*gz-z*gy)+h[1]*(z*gx-x*gz)+h[2]*(x*gy-y*gx);TR[k]=f;};
function touchThumb(o,F,h,X,rows){const w=o.want,S=TS,N=TN,M=TM,Y=TY;S[0]=S[1]=S[2]=S[3]=0;
 for(let n=0;n<2;n++){thumbAt(o,X);let k=0;tell(o,k++,onGrip(o,F,h,0,ROOT,0)-w[0]);
  const a=onGrip(o,F,h,0,TIP,3)-w[2];tell(o,k,a);const b=onFingers(o,rows)-w[1];if(a<0||a<=b)k++;if(b<0||b<a)tell(o,k++,b);
  // (J J' + damping) y = J s - f, then s = J' y
  for(let i=0;i<k;i++){const p=i*4;Y[i]=TA[p]*S[0]+TA[p+1]*S[1]+TA[p+2]*S[2]+TA[p+3]*S[3]-TR[i];for(let j=0;j<k;j++){const q=j*4;M[i*3+j]=TA[p]*TA[q]+TA[p+1]*TA[q+1]+TA[p+2]*TA[q+2]+TA[p+3]*TA[q+3]+(i===j?CALM:0);}}
  for(let i=0;i<k;i++)for(let j=i+1;j<k;j++){const q=M[j*3+i]/M[i*3+i];for(let l=i;l<k;l++)M[j*3+l]-=q*M[i*3+l];Y[j]-=q*Y[i];}
  for(let i=k-1;i>=0;i--){let v=Y[i];for(let j=i+1;j<k;j++)v-=M[i*3+j]*Y[j];Y[i]=v/M[i*3+i];}
  for(let j=0;j<4;j++){let v=0;for(let i=0;i<k;i++)v+=TA[i*4+j]*Y[i];N[j]=v;}
  const l=Math.sqrt(N[0]*N[0]+N[1]*N[1]+N[2]*N[2]),c=l>FAR[0]?FAR[0]/l:1;N[0]*=c;N[1]*=c;N[2]*=c;N[3]=clamp(N[3],Math.max(-FAR[1],S[3]+(-4-X[23])*D),Math.min(FAR[1],S[3]+(58-X[23])*D));
  const x=N[0]-S[0],y=N[1]-S[1],z=N[2]-S[2],m=Math.sqrt(x*x+y*y+z*z);if(m>1e-7){spun(x/m,y/m,z/m,m,q1);times(q1,q0,q2);const v=Math.sqrt(q2[0]*q2[0]+q2[1]*q2[1]+q2[2]*q2[2])||1e-9,t=2*Math.atan2(v,q2[3])/D/v;X[20]=q2[0]*t;X[21]=q2[1]*t;X[22]=q2[2]*t;}
  X[23]+=(N[3]-S[3])/D;for(let j=0;j<4;j++)S[j]=N[j];}}

const mir=(v,g)=>new Vector3(v.x*g,v.y,v.z),off=(v,m)=>v.subtract(m.scale(Vector3.Dot(v,m))).normalize(),num=v=>Float64Array.of(v.x,v.y,v.z),NEED=['Index4','Pinky4','Middle4','Ring4','Thumb3'];
// the fingers of one hand (s: Left or Right) from the rig's bind pose, or null: some hands have other bones
function bonesOfHand(rig,s){const g=s==='Right'?-1:1,J=n=>rig.joint(n),inv=q=>Quaternion.Inverse(q),H=J(s+'Hand');if(!H?.restP||NEED.some(n=>!J(s+'Hand'+n)?.restP))return null;
  const w0=mir(H.restP,g),place=n=>mir(J(s+'Hand'+n).restP,g).subtractInPlace(w0).scaleInPlace(1000),toPad=new Vector3(0,0,1);
  // each finger's own ways, as a left hand has them: d along, b across (its hinge), n to the pad; its bones along and towards the pad
  const rows=FING.map((f,x)=>{const p=[1,2,3,4].map(k=>place(f+k)),d=p[3].subtract(p[0]).normalize(),n=off(toPad,d),b=Vector3.Cross(d,n),e=[0,1,2].map(k=>p[k+1].subtract(p[k]));
   return {f,j:[1,2,3].map(k=>J(s+'Hand'+f+k)),d,n,b,y:p[0].y+e[0].y*.7,t:{J:num(p[0]),d:num(d),n:num(n),b:num(b),L:e.map(v=>Vector3.Dot(v,d)),Z:e.map(v=>Vector3.Dot(v,n)),size:TABLE.size4[x],D:F64(3),N:F64(3),v:F64(3),p:0,q:0,at:F64(9),want:F64(3)}};});
  {const p=[1,2,3,4].map(k=>place(J(s+'HandThumb'+k)?'Thumb'+k:'Thumb3')),d=p[3].subtract(p[1]).normalize(),e=Vector3.Cross(d,toPad).normalize(),n=off(toPad.scale(Math.cos(TABLE.pad*D)).add(e.scale(Math.sin(TABLE.pad*D))),d),b=Vector3.Cross(d,n);
   rows.push({f:'Thumb',j:[1,2,3].map(k=>J(s+'HandThumb'+k)),d,n,b,y:0,t:{J:num(p[0]),v:[0,1,2].map(k=>num(p[k+1].subtract(p[k]))),b:num(b),h:F64(3),p:F64(9),want:F64(3)}});}
  for(const r of rows)r.rest=r.j.map(j=>({node:j.node,pre:inv(rig.joints[j.parent].restQ),post:j.restQ.clone()}));
  return rows;}
const ua=new Quaternion(),ub=new Quaternion(),uc=new Quaternion(),about=(v,deg,out)=>{const h=deg*D*.5,k=Math.sin(h);out.copyFromFloats(v.x*k,v.y*k,v.z*k,Math.cos(h));},vx=new Vector3();
// the turn of joint k of finger f for the 25 angles X, as its node has it
function turnOf(rows,g,X,f,k,out){const o=rows[f],j=f*5,y=o.rest[k];if(f<4){if(!k){about(o.n,X[j+1],ua);about(o.d,X[j+2],ub);ua.multiplyToRef(ub,uc);about(o.b,X[j],ub);uc.multiplyToRef(ub,ua);}else about(o.b,X[j+2+k],ua);}else if(!k){const l=Math.hypot(X[20],X[21],X[22])||1e-6;vx.copyFromFloats(X[20]/l,X[21]/l,X[22]/l);about(vx,l,ua);}else about(o.b,X[22+k],ua);
 if(g<0){ua.y=-ua.y;ua.z=-ua.z;}y.pre.multiplyToRef(ua,ub);ub.multiplyToRef(y.post,out);return out.normalize();}
// 25 angles as turns of a hand's fifteen joints: Map(node -> quaternion), or null
export function handTurns(rig,side,angles){const rows=bonesOfHand(rig,side);if(!rows)return null;const m=new Map();rows.forEach((o,f)=>o.rest.forEach((y,k)=>m.set(y.node,turnOf(rows,side==='Right'?-1:1,angles,f,k,new Quaternion()))));return m;}

export function createGrasp({rig,spec=GRASP}){
 const V=()=>new Vector3(),Q=()=>new Quaternion(),J=n=>rig.joint(n),inv=q=>Quaternion.Inverse(q);
 const line=n=>{const l=[];for(let x=n;x?.computeWorldMatrix;x=x.parent)l.unshift(x);return l;};
 const sides=['Left','Right'].map((s,i)=>{const g=i?-1:1,A=J(s+'Arm'),F=J(s+'ForeArm'),H=J(s+'Hand'),rows=bonesOfHand(rig,s);if(!A?.restP||!F?.restP||!rows)return null;
  return {i,g,s,A,F,H,rows,line:line(A.node.parent),unrest:inv(H.restQ),
   w:0,u:0,t:0,way:1,lean:spec.lean,roll:0,bend:0,at:0,down:36,y:0,mm:1,ca:1,c2:0,s2:0,short:0,info:{},S:V(),E:V(),W:V(),q0:Q(),qa:Q(),qf:Q(),qh:Q(),D0:Q(),D1:Q(),P:V(),W1:V(),E1:V(),m:V(),X:F64(N),Y:F64(25),held:false,fr:frame()};});
 // the two arms hang from the same back: its joints once
 const back=(()=>{const [l,r]=sides;if(!l||!r)return [];let n=0;while(n<l.line.length&&l.line[n]===r.line[n])n++;const c=l.line.slice(0,n);l.line=l.line.slice(n);r.line=r.line.slice(n);return c;})();
 // what the touch-up measures on the table's own round grips: so it should be on a real one
 const one=sides.find(Boolean),WANT=F64(RS.length*COLS*16);if(one){const F=frame(),X=F64(N),t=one.rows[4].t;for(let m=0;m<RS.length;m++)for(let i=0;i<COLS;i++){const w=(m*COLS+i)*16;for(let j=0;j<N;j++)X[j]=TABLE.base[(m*COLS+i)*N+j];lie(F,TABLE.lean[i],X[27]*D,0,1);F.c[0]=X[25]-WR[0];F.c[1]=MID-WR[1];F.c[2]=X[26]-WR[2];for(let f=0;f<4;f++)touch(one.rows[f].t,F,null,RS[m],X,f*5,WANT,w+f*3);WANT[w+12]=palmGap(F,null,RS[m]);thumbAt(t,X);WANT[w+13]=onGrip(t,F,null,RS[m],ROOT,0);WANT[w+14]=onFingers(t,one.rows);WANT[w+15]=Math.min(-.2,onGrip(t,F,null,RS[m],TIP,3));}}
 const want=j=>two(WANT,16,j)+spec.give;
 const a=V(),b=V(),c=V(),d=V(),e=V(),o=V(),ax=V(),xs=V(),ys=V(),zs=V(),fo=V(),nx=V(),m0=V(),x3=V(),g1=V(),e1=V(),q=Q(),r=Q(),t=Q(),u=Q(),M=new Matrix(),dot=Vector3.Dot;
 const basis=(f,v,out)=>{Vector3.CrossToRef(f,v,x3);Matrix.FromXYZAxesToRef(f,v,x3,M);Quaternion.FromRotationMatrixToRef(M,out);};
 const put=(j,up,world)=>{Quaternion.InverseToRef(up,q);q.multiplyToRef(world,j.node.rotationQuaternion);j.node.rotationQuaternion.normalize();j.node.markAsDirty();};
 const lead=(from,to,world)=>{Quaternion.FromUnitVectorsToRef(from,to,t);t.multiplyToRef(world,r);world.copyFrom(r).normalize();};
 // two bones to a wrist, the elbow on the side it was: E1
 const reach=(s,W,La,Lf)=>{W.subtractToRef(s.S,a);const l=a.length();a.scaleInPlace(1/l);const far=clamp(l,Math.abs(La-Lf)*1.02+1e-3,(La+Lf)*.9995);s.E.subtractToRef(s.S,b);const n=dot(b,a);b.x-=a.x*n;b.y-=a.y*n;b.z-=a.z*n;if(b.lengthSquared()<1e-8)b.copyFromFloats(0,-1,0);b.normalize();const k=clamp((La*La+far*far-Lf*Lf)/(2*La*far),-1,1),p=k*La,v=Math.sqrt(1-k*k)*La;s.E1.copyFromFloats(s.S.x+a.x*p+b.x*v,s.S.y+a.y*p+b.y*v,s.S.z+a.z*p+b.z*v);s.short=Math.max(0,l-(La+Lf)*.9995);};
 const soft=(x,L)=>{const f=.62*L,y=Math.abs(x);return y<=f?x:Math.sign(x)*(f+(L-f)*(1-Math.exp(-(y-f)/(L-f+1e-6))));};
 // how the grip slants in the palm and how the hand stands round it for a forearm along `fo`; W1: the wrist then. last: the hand's own turn D1 and the palm's touch-up too
 function choose(s,h,ks,k,other,last,arm){
  const G=spec,cos=clamp(dot(ax,fo),-1,1),sin=Math.sqrt(1-cos*cos),mm=k/1000/ks,room=(h.to-h.from)/mm;let roll=0;
  // fingers away from the forearm, thumb where it points: that says on which side of the grip the palm is. The borrowed hand says how far it rolls from there, as far as the wrist lets it
  if(sin>.02){Vector3.CrossToRef(fo,ax,nx);nx.scaleInPlace(s.g/sin);Vector3.CrossToRef(nx,s.m,d);roll=Math.atan2(dot(d,ax),dot(nx,s.m));roll*=1-smooth(95*D,178*D,Math.abs(roll));Vector3.CrossToRef(ax,nx,d);
   const to=dot(d,fo)>0?1:-1,sn=Math.max(sin,1e-3),hi=Math.asin(clamp(Math.sin(G.flex[2]*D)/sn,-1,1)),lo=Math.asin(clamp(Math.sin(G.flex[0]*D)/sn,-1,1)),mid=Math.asin(clamp(Math.sin(G.flex[1]*D)/sn,-1,1)),v=roll*to;roll=(mid+(v>mid?soft(v-mid,Math.max(.02,hi-mid)):soft(v-mid,Math.max(.02,mid-lo))))*to;}
  else{nx.copyFrom(s.m);Vector3.CrossToRef(ax,nx,d);}
  const cr=Math.cos(roll),sr=Math.sin(roll),mx=nx.x*cr+d.x*sr,my=nx.y*cr+d.y*sr,mz=nx.z*cr+d.z*sr;
  // seen in the palm: how far the forearm comes from the thumb's side of square to the grip; wrist and slant share it
  const mu=Math.atan2(cos,sin*cr)/D,x=mu-G.lean-G.side[1],L=x>0?G.side[2]-G.side[1]:G.side[1]-G.side[0],lean=clamp(mu-G.side[1]-L*Math.tanh(G.share*x/L),A0,A1);s.lean=lean;s.roll=roll/D;s.bend=mu-lean;const ca=Math.cos(lean*D),sa=Math.sin(lean*D);
  // where on the grip: under the guard; before the pommel, and never one hand in the other; a resting hand where it lies
  spot(lean,11);const up=lineAt(TABLE.up),down=lineAt(TABLE.down);s.down=down;let p;
  if(s.rests)p=clamp(s.rests,(s.way>0?up:down)+3,Math.max(up+3,room-(s.way>0?down:up)-2));else if(s.i)p=G.guard+up+5*smooth(38,58,lean);else{p=room-G.pommel-down;if(other){const least=other.at+other.down+up-G.lap;if(p<least)p=Math.min(least,room-down+G.rim);}}
  const y=h.from+p*mm,R=rowAt(h,y),R1=R[1],R2=R[2],flatE=Math.min(1.6,Math.hypot(R[3],R[4])/mm/TABLE.flat),chi=Math.atan2(R[4],R[3])*.5,rm=R[0]/mm,slope=s.way*(thickAt(h,y-28*mm)-thickAt(h,y+28*mm))/(56*mm);
  // which way the flat side lies in this hand
  const psi=Math.atan2((xs.x*(ax.y*mz-ax.z*my)+xs.y*(ax.z*mx-ax.x*mz)+xs.z*(ax.x*my-ax.y*mx))*s.g,xs.x*mx+xs.y*my+xs.z*mz),pm=psi+chi*s.g*s.way,c2=s.c2=Math.cos(2*pm)*flatE,s2=s.s2=Math.sin(2*pm)*flatE,X=s.X;
  spot(lean,rm);for(let j=25;j<28;j++)X[j]=val(j)+flat(TABLE.c,j)*c2+flat(TABLE.s,j)*s2;const tilt=X[27]*D+Math.atan(slope),ct=Math.cos(tilt),st=Math.sin(tilt);
  if(last){const F=s.fr;F.way=s.way;lie(F,lean,tilt,psi,s.g);F.c[0]=X[25]-WR[0];F.c[1]=MID-WR[1];F.c[2]=X[26]-WR[2];F.cx=R1/mm;F.cz=R2/mm;F.y=y;F.mm=mm;if(api.touch){const w=want(12),z=F.c[2];for(let n=0;n<2;n++)F.c[2]=clamp(F.c[2]+w-palmGap(F,h,0),z-3.5,z+3.5);X[26]=F.c[2]+WR[2];}}
  // the hand's bind axes in the world: grip on grip (g1), palm's way out on m (e1), and what stands on both; so W1 without any matrix
  const vx=X[25]-WR[0],vy=MID-WR[1],vz=X[26]-WR[2],i=vx*sa*ct+vy*ca*ct+vz*st,j=(-vx*sa*ct*st-vy*ca*ct*st)/ct+vz*ct,n=(vx*ca-vy*sa)*s.g,f=k/1000,nx3=ax.y*mz-ax.z*my,ny3=ax.z*mx-ax.x*mz,nz3=ax.x*my-ax.y*mx;// (n: along g1 x e1 of this hand)
  s.P.copyFromFloats(o.x+(ys.x*y+xs.x*R1+zs.x*R2)*ks,o.y+(ys.y*y+xs.y*R1+zs.y*R2)*ks,o.z+(ys.z*y+xs.z*R1+zs.z*R2)*ks);s.W1.copyFromFloats(s.P.x-(ax.x*i+mx*j+nx3*n)*f,s.P.y-(ax.y*i+my*j+ny3*n)*f,s.P.z-(ax.z*i+mz*j+nz3*n)*f);s.at=p;s.y=y;s.mm=mm;s.ca=ca;
  if(last){g1.copyFromFloats(sa*ct*s.g,ca*ct,st);e1.copyFromFloats(-g1.x*st/ct,-g1.y*st/ct,ct);basis(g1,e1,q);b.copyFromFloats(mx,my,mz);basis(ax,b,u);Quaternion.InverseToRef(q,q);u.multiplyToRef(q,s.D1);s.D1.normalize();}
  // an arm that does not reach that far: the hand takes the grip nearer to her, if there is grip
  if(arm){s.W1.subtractToRef(s.S,c);const l=c.lengthSquared(),lm=arm*arm*.996;if(l>lm){const b1=dot(c,ys),q3=b1*b1-l+lm,by=clamp(q3>0?(b1>0?-b1+Math.sqrt(q3):-b1-Math.sqrt(q3)):-b1,Math.min(0,(up+3-p)*mm*ks),Math.max(0,(room-down-p)*mm*ks));s.at=p+by/ks/mm;s.y=h.from+s.at*mm;s.W1.x+=ys.x*by;s.W1.y+=ys.y*by;s.W1.z+=ys.z*by;if(last)s.fr.y=s.y;}}
 }
 const mix=(s,p,q)=>{const X=s.X;for(let j=p;j<q;j++)X[j]=val(j)+flat(TABLE.c,j)*s.c2+flat(TABLE.s,j)*s.s2;};
 function fingers(s,h){const X=s.X,mm=s.mm;
  for(let f=0;f<4;f++){const o=s.rows[f],T=o.t;spot(s.lean,thickAt(h,s.y-s.way*(o.y+WR[1]-MID)/s.ca*mm)/mm);mix(s,f*5,f*5+5);if(api.touch){for(let i=0;i<3;i++)T.want[i]=want(f*3+i);touch(T,s.fr,h,0,X,f*5,null,0);}}
  spot(s.lean,thickAt(h,s.y-s.way*22/s.ca*mm)/mm);mix(s,20,25);if(api.touch){const T=s.rows[4].t;T.want[0]=want(13);T.want[1]=want(14)-spec.give*.5;T.want[2]=want(15);touchThumb(T,s.fr,h,X,s.rows);}}
 // w: how much of the pose (the rest is what the finger had)
 function lay(s,X,w){for(let f=0;f<5;f++)for(let k=0;k<3;k++){const y=s.rows[f].rest[k],n=y.node.rotationQuaternion;turnOf(s.rows,s.g,X,f,k,q);if(w<.999){Quaternion.SlerpToRef(n,q,w,n);n.normalize();}else n.copyFrom(q);y.node.markAsDirty();}}
 const lay2=(sword)=>{sword.computeWorldMatrix(true);const m=sword.getWorldMatrix().m;ys.copyFromFloats(m[4],m[5],m[6]);const ks=ys.length();ys.scaleInPlace(1/ks);xs.copyFromFloats(m[0]/ks,m[1]/ks,m[2]/ks);zs.copyFromFloats(m[8]/ks,m[9]/ks,m[10]/ks);o.copyFromFloats(m[12],m[13],m[14]);return ks;};
 // shoulder, elbow and wrist of an arm where they are now
 function read(s){for(const x of s.line)x.computeWorldMatrix(true);const up=s.A.node.parent,m=up.getWorldMatrix(),n=m.m,k=Math.hypot(n[0],n[1],n[2]);s.q0.copyFrom(up.absoluteRotationQuaternion);Vector3.TransformCoordinatesToRef(s.A.node.position,m,s.S);s.q0.multiplyToRef(s.A.node.rotationQuaternion,s.qa);a.copyFrom(s.F.node.position).scaleInPlace(k).rotateByQuaternionToRef(s.qa,b);s.S.addToRef(b,s.E);s.La=b.length();s.qa.multiplyToRef(s.F.node.rotationQuaternion,s.qf);a.copyFrom(s.H.node.position).scaleInPlace(k).rotateByQuaternionToRef(s.qf,b);s.E.addToRef(b,s.W);s.Lf=b.length();s.qf.multiplyToRef(s.H.node.rotationQuaternion,s.qh);s.qh.multiplyToRef(s.unrest,s.D0);}
 const palmOut=s=>{// the palm's way out as it is now, square to the grip
  c.copyFromFloats(0,0,1).rotateByQuaternionToRef(s.D0,c);const n=dot(c,ax);s.m.copyFromFloats(c.x-ax.x*n,c.y-ax.y*n,c.z-ax.z*n);if(s.m.lengthSquared()<1e-6)s.m.copyFromFloats(ax.y,ax.z,ax.x);s.m.normalize();};
 // a palm that lies on the grip though nobody told it to: 0..1; `rests`: where along it
 const palmAt=V(),resting=(s,h,ks,k)=>{palmAt.copyFromFloats(72*s.g,-4,24).scaleInPlace(k/1000).rotateByQuaternionToRef(s.D0,palmAt);palmAt.addInPlace(s.W).subtractInPlace(o);const y=dot(palmAt,ys),f=Math.sqrt(Math.max(0,palmAt.lengthSquared()-y*y))/k*1000,p=(y/ks-h.from)/(k/1000/ks),room=(h.to-h.from)/(k/1000/ks);if(f>spec.rests[1]||p<-10||p>room+10)return 0;s.rests=clamp(p,1,room);return (1-smooth(spec.rests[0],spec.rests[1],f))*smooth(-10,8,p)*(1-smooth(room-8,room+10,p));};
 const api={sides,spec,touch:true,rest(){for(const s of sides)if(s){s.w=s.u=s.t=s.at=s.rests=0;s.way=1;s.held=false;}},get calm(){return Math.sqrt(CALM);},set calm(v){CALM=v*v;},
  // where the sword would have to be moved for the grip to lie in hand i as that hand is now: for a sword that follows the hand (sword-hold.js). Nothing is turned or written.
  offer(i,sword,scale,out){const s=sides[i],h=s&&sword&&readHilt(sword);if(!h)return null;const ks=lay2(sword),k=scale;for(const x of back)x.computeWorldMatrix(true);read(s);ys.scaleToRef(-1,ax);const way=s.way,rests=s.rests;s.way=1;s.rests=0;palmOut(s);s.W.subtractToRef(s.E,fo);fo.normalize();choose(s,h,ks,k,null,true,0);s.way=way;s.rests=rests;return s.W.subtractToRef(s.W1,out);},
  // holds: how far each hand is meant to be on the hilt, 0..1
  update(dt,sword,holds,scale=1){
   const h=sword&&readHilt(sword);if(!h)return;const go=dt>0,k=scale,ks=lay2(sword);let first=null;for(const x of back)x.computeWorldMatrix(true);
   // the right hand first: the left one finds what is left of the grip
   for(let n=1;n>=0;n--){const s=sides[n];if(!s)continue;let hold=clamp(+holds[n]||0,0,1),told=hold>.5;if(!told&&n&&!(s.u>0)&&!(s.w>.002)){s.w=s.u=s.t=0;s.rests=0;continue;}
    read(s);
    if(told){s.rests=0;s.way=1;}else if(!n){const was=s.rests;s.rests=0;const l=resting(s,h,ks,k);if(l>0){hold=l;if(!was||s.w<.05){c.copyFromFloats(0,1,0).rotateByQuaternionToRef(s.D0,c);s.way=dot(c,ys)>0?-1:1;}}else s.rests=was;}
    if(!(hold>0)&&!(s.u>0)&&!(s.w>.002)){s.w=s.u=s.t=0;s.rests=0;continue;}s.t=told?s.t+dt:0;ys.scaleToRef(-s.way,ax);palmOut(s);
    // first forearm and hand as one bone to the palm's place on the grip; then hand and forearm ask each other, half way each time, or they chase one another
    const La=s.La,Lf=s.Lf,y=(h.from+(s.at||(n?48:140))*k/1000/ks)*ks;e.copyFromFloats(o.x+ys.x*y,o.y+ys.y*y,o.z+ys.z*y);reach(s,e,La,Lf+.078*k);e.subtractToRef(s.E1,fo);fo.normalize();
    for(let p=0;p<3;p++){choose(s,h,ks,k,first,p===2,La+Lf);reach(s,s.W1,La,Lf);if(p<2){s.W1.subtractToRef(s.E1,e);e.normalize();const v=p?.6:.75;fo.scaleInPlace(1-v);fo.x+=e.x*v;fo.y+=e.y*v;fo.z+=e.z*v;fo.normalize();}}
    // is the hand there yet?
    Quaternion.InverseToRef(s.D0,q);s.D1.multiplyToRef(q,t);const turn=2*Math.acos(Math.min(1,Math.abs(t.w)))/D,away=Vector3.Distance(s.W,s.W1)/k*1000,there=told?Math.max((1-smooth(spec.near[0],spec.near[1],away))*(1-smooth(spec.turn[0],spec.turn[1],turn)),smooth(spec.late[0],spec.late[1],s.t)):hold;
    s.w=go?s.w+(there-s.w)*(1-Math.exp(-dt*spec.follow)):there;if(there>.999&&s.w>.985)s.w=1;s.u=clamp(s.u+(hold>.5&&s.w>.55?dt/spec.close:-dt/spec.open),told?.45:0,1);
    const f=s.info;f.away=away;f.turn=turn;f.lean=s.lean;f.side=s.bend;f.roll=s.roll;f.at=s.at;f.short=s.short;f.way=s.way;
    if(s.w>.002){const w=s.w;if(w<1){Quaternion.SlerpToRef(s.D0,s.D1,w,u);Vector3.LerpToRef(s.W,s.W1,w,c);s.W1.copyFrom(c);reach(s,s.W1,La,Lf);}else u.copyFrom(s.D1);
     // upper arm and forearm after it; the forearm takes half of what the hand turns more about it
     s.E.subtractToRef(s.S,a);a.normalize();s.E1.subtractToRef(s.S,b);b.normalize();lead(a,b,s.qa);s.W.subtractToRef(s.E,a);a.normalize();s.W1.subtractToRef(s.E1,b);b.normalize();Quaternion.FromUnitVectorsToRef(a,b,t);t.multiplyToRef(s.qf,r);s.qf.copyFrom(r);
     t.multiplyToRef(s.D0,r);Quaternion.InverseToRef(r,q);u.multiplyToRef(q,r);let by=2*Math.atan2(r.x*b.x+r.y*b.y+r.z*b.z,r.w);if(by>Math.PI)by-=2*Math.PI;else if(by<-Math.PI)by+=2*Math.PI;about(b,by*.5/D,t);t.multiplyToRef(s.qf,r);s.qf.copyFrom(r).normalize();f.twist=by/D;
     u.multiplyToRef(s.H.restQ,s.qh);put(s.A,s.q0,s.qa);put(s.F,s.qa,s.qf);put(s.H,s.qf,s.qh);
    }// (the joints in the skin of shoulder and elbow follow afterwards: girdle.helpers())
    first=s;
    // the fingers: first open, then round it
    if(s.u>0){const v=s.u;if(v<.999)lay(s,spec.on,v<.45?smooth(0,.45,v):1);if(v>.45){fingers(s,h);const X=s.X,Y=s.Y;if(s.held&&go&&spec.quick){const most=spec.quick*dt;for(let j=0;j<25;j++){const q=j%5===1||j%5===2||j===20?most*.5:most;Y[j]+=clamp(X[j]-Y[j],-q,q);}}else for(let j=0;j<25;j++)Y[j]=X[j];s.held=v>=.999&&s.w>.99;lay(s,Y,v>=.999?1:smooth(.45,1,v));}else s.held=false;}else s.held=false;
   }
  }};
 return api;
}
