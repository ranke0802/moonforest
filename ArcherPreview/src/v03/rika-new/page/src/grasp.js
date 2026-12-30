// (copied from the comparison page by sync.sh: do not change here)
// Her hands round a hilt. The sword stays where the game has it (hits and trail go by it); hand and arm go the last centimetres to it, and the fingers close as a real hand closes round a grip of
// that thickness at that slant: solved beforehand on her own skin (grasp-table.js), touched up here against the hilt's true outline. No search, nothing of the past but how far a hand has closed.
//  1. the hilt is read once from the sword's own shape: guard, pommel, outline along the grip;
//  2. from where the forearm comes: how the grip slants in the palm (the wrist goes along as far as it likes to, the slant takes the rest) and how far the hand rolls round it;
//  3. the wrist goes where that palm lies on the grip, two bones after it, the elbow on its side: a hinge, so the upper arm turns about itself until the forearm folds the way it folds; and where the
//     forearm would have to twist more than a forearm can, the elbow swings round the line from shoulder to wrist, as far as it has to and no farther (ELBOW);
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
 give:.68,            // so much less deep than the table's round grips (their deepest corner lies 1.1 in)
 near:[60,170],turn:[55,120],late:[.10,.32],// a hand so far from its place (and turned so far from it) is still on its way: open, and led there no more; after so many seconds it is there
 rests:[22,48],       // a hand that nobody told to hold, but whose palm lies so near to the grip, rests on it
 follow:22,           // how fast a hand is taken along (1/s)
 close:.11,open:.09,  // seconds from open to closed, and back
 round:[900,2300,35,32],// degrees a second: the palm goes with the sword and turns round the hilt no faster than the first (or a forearm that only sweeps past the grip's line would throw it to the other side); up to the second
 tilt:1000,           // where the wrist would bend over the third, so much faster for each degree; and the slant's own speed
 turns:2000,          // and on its way to the hilt it turns no faster than this
 roll:1300,            // and the forearm about itself no faster than this against the upper arm
 quick:690,           // degrees a second: a joint of a closed finger turns no faster, however the sword is thrown about
 still:[1,8,25],       // while hand and hilt move against each other by less than the first (mm or degrees) the fingers stay as they lie: up to the second a second, no more from the third on
 glide:[7,.7,2.4,22], // and go to a new answer in three soft steps of so much (1/s): the first at rest, by the second faster for each mm or degree a second between hand and hilt; in a cut by the third, less the fourth
 // the elbow
 twist:78,            // the forearm turns no farther than this from where the thumb looks to the side the elbow folds to; from there on the elbow swings
 swing:[62,10,.32],   // but not farther than the first, looked for in steps of the second, and only where each degree of it brings at least so many
 ease:[15,520],       // the swing goes to where it should be like a damped spring (1/s), and never faster than the second (degrees a second)
 calm:[540,800],      // whatever the pose before says, the elbow goes round that line no faster than the first and, for each metre a second of the wrist, the second (degrees a second): a jerk of one picture is none of an arm's
 loose:[8,900],       // the upper arm may lie so many degrees beside its hinge (less seen the straighter the arm) while it turns after it, no faster than the second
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
const PLACE=[[.42,.62,.84],[.22,.52,.80],[.18,.46,.72]],FLESH=[[9.5,8.9,8.1],[7.7,7.55,6.55],[6.4,7.05,6.0]],MOST=[[-9,88],[3,109],[-4,72]],LEASH=[14,20,28],STIFF=[1.6,.8,.22];let CALM=36,FINE=.002;// (FINE: a second step is not worth it under so many radians: hardly anything at rest, where every start is seen; more in a cut)
const along=(o,k,beta)=>{const c=Math.cos(beta),s=Math.sin(beta),p=o.L[k]*c-o.Z[k]*s,q=o.L[k]*s+o.Z[k]*c,v=o.v,A=o.D,B=o.N;o.p=p;o.q=q;v[0]=p*A[0]+q*B[0];v[1]=p*A[1]+q*B[1];v[2]=p*A[2]+q*B[2];};
const GAP=F64(3),SLO=F64(3),WAY=F64(3);
function bone(o,F,h,r,k,x,y,z){const v=o.v,A=o.D,B=o.N,T=PLACE[k],f=FLESH[k];let best=1e9;
 for(let i=0;i<3;i++){const t=T[i],g=GAP[i]=point(F,h,r,x+t*v[0],y+t*v[1],z+t*v[2])-f[i]*o.size,a=t*o.p,b=t*o.q,dx=a*B[0]-b*A[0],dy=a*B[1]-b*A[1],dz=a*B[2]-b*A[2];SLO[i]=-F.u*(F.x[0]*dx+F.x[1]*dy+F.x[2]*dz)-F.w*(F.z[0]*dx+F.z[1]*dy+F.z[2]*dz);if(g<best)best=g;}return best;}
// how far the joint still closes (radians): until the FIRST of its bone's three places is as near to the grip as it should be. Where two would come at once both have a say, or the joint would jump
// from the one's answer to the other's while the hand lies still; and a place that hardly comes nearer when the bone turns (near the joint) has little to say: half a millimetre there would be ten degrees
const HOLD=F64(3);
function closes(want,calm,back){let first=1e9,n=0,d=0;for(let i=0;i<3;i++){const m=GAP[i]-want,s=SLO[i],q=s>.5?s:.5,h=HOLD[i]=s<7?smooth(1,7,s):1,t=WAY[i]=(m>0?m/q:m*q/(q*q+calm))+.3*(1-h);if(t<first)first=t;}
 for(let i=0;i<3;i++){const h=HOLD[i],q=SLO[i],l=(WAY[i]-first)/.05,e=1/(1+l*l),w=e*e;n+=w;if(h>0)d+=w*h*((GAP[i]-want)*q-calm*back)/(q*q+calm);}return d/n;}
// (a tenth of a millimetre is not worth ten degrees where a bone lies along the grip: CALM, millimetres per radian, squared; less for the short bones)
// W: only note the gaps there; else close each joint until its bone has the gap it should have (o.want). o.at: where the bones are afterwards
function touch(o,F,h,r,X,j,W,to){const cs=Math.cos(X[j+1]*D),ss=Math.sin(X[j+1]*D),ce=Math.cos(X[j+2]*D),se=Math.sin(X[j+2]*D),c=F.c,Q=o.at;for(let i=0;i<3;i++){o.D[i]=cs*o.d[i]-ss*o.b[i];o.N[i]=ce*o.n[i]+se*(cs*o.b[i]+ss*o.d[i]);}
 let x=o.J[0]-c[0],y=o.J[1]-c[1],z=o.J[2]-c[2],beta=0;
 for(let k=0;k<3;k++){const J=k?j+2+k:j;let b=X[J];along(o,k,(beta+b)*D);
  if(W)W[to+k]=bone(o,F,h,r,k,x,y,z);
  else{const b0=b,calm=CALM*STIFF[k],lo=Math.max(MOST[k][0],b-LEASH[k]),hi=Math.min(MOST[k][1],b+LEASH[k]);for(let n=0;n<2;n++){bone(o,F,h,r,k,x,y,z);const v=closes(o.want[k],calm,(b-b0)*D);if(v<FINE*.25&&v>-FINE*.25)break;b=clamp(b+v/D,lo,hi);along(o,k,(beta+b)*D);if(v<FINE&&v>-FINE)break;}X[J]=b;}
  beta+=b;x+=o.v[0];y+=o.v[1];z+=o.v[2];Q[k*3]=x+c[0];Q[k*3+1]=y+c[1];Q[k*3+2]=z+c[2];}}
const palmGap=(F,h,r)=>{let m=1e9;const P=TABLE.palm,c=F.c;for(let i=0;i<P.length;i+=3){const g=point(F,h,r,P[i]-c[0],P[i+1]-c[1],P[i+2]-c[2]);if(g<m)m=g;}return m;};
// the thumb: its first bone (with the glove's edge) and its last against the grip, its last on the backs of index and middle finger
const ROOT=[[.16,12.2],[.45,11.4],[.85,8.4]],TIP=[[.30,8.45],[.55,8.2],[.80,6.1]],q0=F64(4),q1=F64(4),q2=F64(4),tb=F64(3),hit=F64(6);
const turned=(q,v,o)=>{const x=v[0],y=v[1],z=v[2],a=2*(q[1]*z-q[2]*y),b=2*(q[2]*x-q[0]*z),c=2*(q[0]*y-q[1]*x);o[0]=x+q[3]*a+q[1]*c-q[2]*b;o[1]=y+q[3]*b+q[2]*a-q[0]*c;o[2]=z+q[3]*c+q[0]*b-q[1]*a;};
const times=(p,q,o)=>{const a=p[3]*q[0]+p[0]*q[3]+p[1]*q[2]-p[2]*q[1],b=p[3]*q[1]-p[0]*q[2]+p[1]*q[3]+p[2]*q[0],c=p[3]*q[2]+p[0]*q[1]-p[1]*q[0]+p[2]*q[3],d=p[3]*q[3]-p[0]*q[0]-p[1]*q[1]-p[2]*q[2];o[0]=a;o[1]=b;o[2]=c;o[3]=d;};
const spun=(x,y,z,rad,o)=>{const s=Math.sin(rad/2);o[0]=x*s;o[1]=y*s;o[2]=z*s;o[3]=Math.cos(rad/2);};
function thumbAt(o,X){const l=Math.sqrt(X[20]*X[20]+X[21]*X[21]+X[22]*X[22])||1e-9,p=o.p,b=o.b;spun(X[20]/l,X[21]/l,X[22]/l,l*D,q0);turned(q0,b,o.h);turned(q0,o.v[0],tb);for(let i=0;i<3;i++)p[i]=o.J[i]+tb[i];spun(b[0],b[1],b[2],X[23]*D,q1);times(q0,q1,q2);turned(q2,o.v[1],tb);for(let i=0;i<3;i++)p[3+i]=p[i]+tb[i];spun(b[0],b[1],b[2],X[24]*D,q1);times(q2,q1,q2);turned(q2,o.v[2],tb);for(let i=0;i<3;i++)p[6+i]=p[3+i]+tb[i];}
// (both leave in `hit` where on the thumb it is nearest, and the way off from there. Of places that are about as near as one another each has its share: one place alone would make the thumb jump when
// the next one comes nearest)
const CAND=F64(12*7),shared=n=>{let m=1e9,s=0,g=0;for(let i=0;i<n;i++)if(CAND[i*7]<m)m=CAND[i*7];for(let j=0;j<6;j++)hit[j]=0;for(let i=0;i<n;i++){const a=i*7,l=(CAND[a]-m)/.6;if(l>6)continue;const e=1/(1+l*l),w=e*e;s+=w;g+=w*CAND[a];for(let j=0;j<6;j++)hit[j]+=w*CAND[a+1+j];}for(let j=0;j<6;j++)hit[j]/=s;return g/s;};
const cand=(i,g,x,y,z,a,b,c)=>{i*=7;CAND[i]=g;CAND[i+1]=x;CAND[i+2]=y;CAND[i+3]=z;CAND[i+4]=a;CAND[i+5]=b;CAND[i+6]=c;};
const onGrip=(o,F,h,r,L,i)=>{const p=o.p,c=F.c,X=F.x,Z=F.z;for(let n=0;n<3;n++){const t=L[n][0],x=p[i]+(p[i+3]-p[i])*t,y=p[i+1]+(p[i+4]-p[i+1])*t,z=p[i+2]+(p[i+5]-p[i+2])*t,g=point(F,h,r,x-c[0],y-c[1],z-c[2])-L[n][1];cand(n,g,x,y,z,X[0]*F.u+Z[0]*F.w,X[1]*F.u+Z[1]*F.w,X[2]*F.u+Z[2]*F.w);}return shared(3);};
const onFingers=(o,rows)=>{let j=0;const p=o.p;for(let f=0;f<2;f++){const q=rows[f].t.at,z=rows[f].t.size;for(let k=0;k<2;k++){const a=k*3,x=q[a+3]-q[a],y=q[a+4]-q[a+1],w=q[a+5]-q[a+2],l=x*x+y*y+w*w,r0=(k?6.1:7)*z,r1=(k?5:6.2)*z;for(let n=0;n<3;n++){const t=TIP[n][0],u=p[3]+(p[6]-p[3])*t-q[a],v=p[4]+(p[7]-p[4])*t-q[a+1],s=p[5]+(p[8]-p[5])*t-q[a+2],c=clamp((u*x+v*y+s*w)/l,0,1),e=u-c*x,d=v-c*y,i=s-c*w,L=Math.sqrt(e*e+d*d+i*i)||1e-6;cand(j++,L-r0-(r1-r0)*c-TIP[n][1],u+q[a],v+q[a+1],s+q[a+2],e/L,d/L,i/L);}}}return shared(j);};
// The thumb's root lies off the grip as in the table; its end comes down on the fingers or on the grip, whichever is first, and goes into neither. The least turn of the whole thumb about its root
// (three ways) and of its knuckle that does so: three lines of four numbers, damped like the fingers
const TA=F64(12),TR=F64(3),TS=F64(4),TN=F64(4),TY=F64(3),TM=F64(9),TW=F64(3),FAR=[14*D,16*D];
const tell=(o,k,f)=>{const a=k*4,J=o.J,p=o.p,h=o.h,gx=hit[3],gy=hit[4],gz=hit[5];let x=hit[0]-J[0],y=hit[1]-J[1],z=hit[2]-J[2];TA[a]=y*gz-z*gy;TA[a+1]=z*gx-x*gz;TA[a+2]=x*gy-y*gx;x=hit[0]-p[0];y=hit[1]-p[1];z=hit[2]-p[2];TA[a+3]=h[0]*(y*gz-z*gy)+h[1]*(z*gx-x*gz)+h[2]*(x*gy-y*gx);TR[k]=f;};
function touchThumb(o,F,h,X,rows){const w=o.want,S=TS,N=TN,M=TM,Y=TY;S[0]=S[1]=S[2]=S[3]=0;
 for(let n=0;n<2;n++){thumbAt(o,X);const k=3;tell(o,0,onGrip(o,F,h,0,ROOT,0)-w[0]);
  const a=onGrip(o,F,h,0,TIP,3)-w[2];tell(o,1,a);const b=onFingers(o,rows)-w[1];tell(o,2,b);
  // it comes down on what it reaches first (as far as the other is not much later: 1.2 mm), and goes into neither: what is near (2.5 mm) stops it
  if(a>0)TR[1]=a*(1-smooth(0,1.2,a-b));if(b>0)TR[2]=b*(1-smooth(0,1.2,b-a));TW[0]=1;TW[1]=a<0?1:1-smooth(0,2.5,a-(b>0?b:0));TW[2]=b<0?1:1-smooth(0,2.5,b-(a>0?a:0));
  // (J J' + damping) y = J s - f, then s = J' y
  for(let i=0;i<k;i++){const p=i*4;Y[i]=TA[p]*S[0]+TA[p+1]*S[1]+TA[p+2]*S[2]+TA[p+3]*S[3]-TR[i];for(let j=0;j<k;j++){const q=j*4;M[i*3+j]=TA[p]*TA[q]+TA[p+1]*TA[q+1]+TA[p+2]*TA[q+2]+TA[p+3]*TA[q+3]+(i===j?CALM/Math.max(TW[i],1e-4):0);}}
  for(let i=0;i<k;i++)for(let j=i+1;j<k;j++){const q=M[j*3+i]/M[i*3+i];for(let l=i;l<k;l++)M[j*3+l]-=q*M[i*3+l];Y[j]-=q*Y[i];}
  for(let i=k-1;i>=0;i--){let v=Y[i];for(let j=i+1;j<k;j++)v-=M[i*3+j]*Y[j];Y[i]=v/M[i*3+i];}
  for(let j=0;j<4;j++){let v=0;for(let i=0;i<k;i++)v+=TA[i*4+j]*Y[i];N[j]=v;}
  const l=Math.sqrt(N[0]*N[0]+N[1]*N[1]+N[2]*N[2]),c=l>FAR[0]?FAR[0]/l:1;N[0]*=c;N[1]*=c;N[2]*=c;N[3]=clamp(N[3],Math.max(-FAR[1],S[3]+(-4-X[23])*D),Math.min(FAR[1],S[3]+(58-X[23])*D));
  const x=N[0]-S[0],y=N[1]-S[1],z=N[2]-S[2],m=Math.sqrt(x*x+y*y+z*z);if(m>1e-7){spun(x/m,y/m,z/m,m,q1);times(q1,q0,q2);const v=Math.sqrt(q2[0]*q2[0]+q2[1]*q2[1]+q2[2]*q2[2])||1e-9,t=2*Math.atan2(v,q2[3])/D/v;X[20]=q2[0]*t;X[21]=q2[1]*t;X[22]=q2[2]*t;}
  X[23]+=(N[3]-S[3])/D;if(!n&&m<FINE*1.5&&N[3]-S[3]<FINE*2&&N[3]-S[3]>-FINE*2)break;for(let j=0;j<4;j++)S[j]=N[j];}}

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

// the most by which two lies of a grip in a hand differ (degrees and millimetres; the second is a turn)
const apart=(p,a,b,c,d,e,f)=>{let t=b-p[1];if(t>180)t-=360;else if(t<-180)t+=360;return Math.max(Math.abs(a-p[0]),Math.abs(t),Math.abs(c-p[2]),Math.abs(d-p[3]),Math.abs(e-p[4]),Math.abs(f-p[5]));};
// which way a forearm folds in the bind pose, left and right (arm-limits.js has the same)
const AHEAD=[[.19,.16,.97],[-.20,.16,.97]];
export function createGrasp({rig,spec=GRASP,hinge=null}){
 const V=()=>new Vector3(),Q=()=>new Quaternion(),J=n=>rig.joint(n),inv=q=>Quaternion.Inverse(q);
 const line=n=>{const l=[];for(let x=n;x?.computeWorldMatrix;x=x.parent)l.unshift(x);return l;};
 const sides=['Left','Right'].map((s,i)=>{const g=i?-1:1,A=J(s+'Arm'),F=J(s+'ForeArm'),H=J(s+'Hand'),rows=bonesOfHand(rig,s);if(!A?.restP||!F?.restP||!rows)return null;
  // its own ways in the bind pose: along the upper arm, to where it folds, the hinge's axis; along the forearm, and the thumb's side of the hand
  const flat=(v,n)=>v.subtract(n.scale(Vector3.Dot(v,n))).normalize(),I1=J(s+'HandIndex1'),K1=J(s+'HandPinky1'),up0=F.restP.subtract(A.restP).normalize(),fo0=H.restP.subtract(F.restP).normalize(),to0=flat(new Vector3(...(hinge??AHEAD)[i]),up0),bar0=Vector3.Cross(to0,up0).normalize(),thumb0=flat(I1.restP.subtract(K1.restP),fo0),own=new Quaternion();
  const front0=flat(to0,fo0),own2=new Quaternion(),M0=new Matrix();Matrix.FromXYZAxesToRef(up0,bar0,Vector3.Cross(up0,bar0),M0);Quaternion.FromRotationMatrixToRef(M0,own);Matrix.FromXYZAxesToRef(fo0,front0,Vector3.Cross(fo0,front0),M0);Quaternion.FromRotationMatrixToRef(M0,own2);
  const rest0=Math.atan2(Vector3.Dot(Vector3.Cross(front0,thumb0),fo0),Vector3.Dot(front0,thumb0))/D*g;// the thumb stands so far beside the fold when nothing is twisted
  return {i,g,s,A,F,H,rows,line:line(A.node.parent),unrest:inv(H.restQ),
   w:0,u:0,t:0,way:1,lean:spec.lean,roll:0,bend:0,at:0,down:36,y:0,mm:1,ca:1,c2:0,s2:0,short:0,info:{},S:V(),E:V(),W:V(),q0:Q(),qa:Q(),qf:Q(),qh:Q(),D0:Q(),D1:Q(),P:V(),W1:V(),E1:V(),m:V(),X:F64(N),Y:F64(25),held:false,fr:frame(),Z0:F64(25),Z1:F64(25),Z2:F64(25),key:F64(6),now:F64(6),psi:0,rush:0,lies:false,steady:false,lag:false,was:false,ul:Q(),ml:V(),al:V(),mr:V(),m1:V(),dt:0,ll:0,tau:0,way0:null,
   fold:inv(own).multiply(A.restQ).normalize(),fold2:inv(own2).multiply(F.restQ).normalize(),rest0,carry:Vector3.Dot(fo0,bar0),fo0,thumb0,to:to0.applyRotationQuaternion(inv(A.restQ)),up:up0.applyRotationQuaternion(inv(A.restQ)),swing:0,used:0,want:0,rush2:0,asked:0,al2:V(),th2:V(),bl:V(),sl:V(),wl:V(),ha:V(),hu:V(),slack:0};});
 // the two arms hang from the same back: its joints once
 const back=(()=>{const [l,r]=sides;if(!l||!r)return [];let n=0;while(n<l.line.length&&l.line[n]===r.line[n])n++;const c=l.line.slice(0,n);l.line=l.line.slice(n);r.line=r.line.slice(n);return c;})();
 // what the touch-up measures on the table's own round grips: so it should be on a real one
 const one=sides.find(Boolean),WANT=F64(RS.length*COLS*16);if(one){const F=frame(),X=F64(N),t=one.rows[4].t;for(let m=0;m<RS.length;m++)for(let i=0;i<COLS;i++){const w=(m*COLS+i)*16;for(let j=0;j<N;j++)X[j]=TABLE.base[(m*COLS+i)*N+j];lie(F,TABLE.lean[i],X[27]*D,0,1);F.c[0]=X[25]-WR[0];F.c[1]=MID-WR[1];F.c[2]=X[26]-WR[2];for(let f=0;f<4;f++)touch(one.rows[f].t,F,null,RS[m],X,f*5,WANT,w+f*3);WANT[w+12]=palmGap(F,null,RS[m]);thumbAt(t,X);WANT[w+13]=onGrip(t,F,null,RS[m],ROOT,0);WANT[w+14]=onFingers(t,one.rows);WANT[w+15]=Math.min(-.2,onGrip(t,F,null,RS[m],TIP,3));}}
 const want=j=>two(WANT,16,j)+spec.give;
 const a=V(),b=V(),c=V(),d=V(),e=V(),o=V(),ax=V(),xs=V(),ys=V(),zs=V(),fo=V(),nx=V(),m0=V(),x3=V(),g1=V(),e1=V(),q=Q(),r=Q(),t=Q(),u=Q(),u2=Q(),M=new Matrix(),dot=Vector3.Dot;
 const basis=(f,v,out)=>{Vector3.CrossToRef(f,v,x3);Matrix.FromXYZAxesToRef(f,v,x3,M);Quaternion.FromRotationMatrixToRef(M,out);};
 const put=(j,up,world)=>{Quaternion.InverseToRef(up,q);q.multiplyToRef(world,j.node.rotationQuaternion);j.node.rotationQuaternion.normalize();j.node.markAsDirty();};
 const lead=(from,to,world)=>{Quaternion.FromUnitVectorsToRef(from,to,t);t.multiplyToRef(world,r);world.copyFrom(r).normalize();};
 // two bones to a wrist, the elbow on the side it was: E1
 // (the elbow's own side: an arm that is nearly straight does not say it, but its upper arm does: opposite to where it folds)
 const side=(s,to)=>{s.E.subtractToRef(s.S,b);const n=dot(b,to);b.x-=to.x*n;b.y-=to.y*n;b.z-=to.z*n;const out=b.length();if(out>1e-6)b.scaleInPlace(1/out);const w=smooth(.02,.09,out/(s.La+s.Lf));
  if(w<1){s.to.rotateByQuaternionToRef(s.qa,e1);const m=dot(e1,to);e1.x-=to.x*m;e1.y-=to.y*m;e1.z-=to.z*m;const l=e1.length();if(l>1e-4){const h=(1-w)/l;b.scaleInPlace(w);b.x-=e1.x*h;b.y-=e1.y*h;b.z-=e1.z*h;}if(b.lengthSquared()<1e-8)b.copyFromFloats(-e1.x,-e1.y,-e1.z);b.normalize();}};
 const reach=(s,W,La,Lf,swing=s.used)=>{W.subtractToRef(s.S,a);const l=a.length();a.scaleInPlace(1/l);const far=clamp(l,Math.abs(La-Lf)*1.02+1e-3,(La+Lf)*.9995);side(s,a);
  const r=swing*D,cs=Math.cos(r),sn=Math.sin(r),bx=b.x*cs+(a.y*b.z-a.z*b.y)*sn,by=b.y*cs+(a.z*b.x-a.x*b.z)*sn,bz=b.z*cs+(a.x*b.y-a.y*b.x)*sn,k=clamp((La*La+far*far-Lf*Lf)/(2*La*far),-1,1),p=k*La,v=Math.sqrt(1-k*k)*La;b.copyFromFloats(bx,by,bz);s.E1.copyFromFloats(s.S.x+a.x*p+bx*v,s.S.y+a.y*p+by*v,s.S.z+a.z*p+bz*v);s.short=Math.max(0,l-(La+Lf)*.9995);};
 // ---- the arm as a chain with a hinge: for a wrist at W1 and the elbow swung by so much, how far the forearm is twisted between the way it folds and the hand (degrees, palm down +): along a and beside it (b)
 // all of it lies in one plane; the hinge's axis stands on that plane but for the angle an arm carries its forearm at
 const bar=V(),fw=V(),uw=V(),b0=V(),b2=V();
 const tri={k:0,v:0,m:0,n:0,s:0};
 function open(s,W,La,Lf){W.subtractToRef(s.S,a);const l=a.length();a.scaleInPlace(1/l);const far=clamp(l,Math.abs(La-Lf)*1.02+1e-3,(La+Lf)*.9995);side(s,a);b0.copyFrom(b);const k=clamp((La*La+far*far-Lf*Lf)/(2*La*far),-1,1),v=Math.sqrt(1-k*k);tri.k=k;tri.v=v;tri.m=(far-k*La)/Lf;tri.n=v*La/Lf;
  const c=tri.k*tri.m-tri.v*tri.n,sb=tri.v*tri.m+tri.k*tri.n,q=s.carry*c*sb/(sb*sb+.03);tri.s=clamp(q,-.5,.5);
  s.fo0.rotateByQuaternionToRef(s.D1,s.al2);s.thumb0.rotateByQuaternionToRef(s.D1,s.th2);}
 function plane(swing){const r=swing*D,c=Math.cos(r),n=Math.sin(r),nx=a.y*b0.z-a.z*b0.y,ny=a.z*b0.x-a.x*b0.z,nz=a.x*b0.y-a.y*b0.x,g=Math.sqrt(1-tri.s*tri.s);b2.copyFromFloats(b0.x*c+nx*n,b0.y*c+ny*n,b0.z*c+nz*n);
  const N0=a.y*b2.z-a.z*b2.y,N1=a.z*b2.x-a.x*b2.z,N2=a.x*b2.y-a.y*b2.x,{k,v,m,n:w,s:h}=tri;uw.copyFromFloats(a.x*k+b2.x*v,a.y*k+b2.y*v,a.z*k+b2.z*v);fw.copyFromFloats(a.x*m-b2.x*w,a.y*m-b2.y*w,a.z*m-b2.z*w);
  bar.copyFromFloats((a.x*v-b2.x*k)*h+N0*g,(a.y*v-b2.y*k)*h+N1*g,(a.z*v-b2.z*k)*h+N2*g);}
 function twisted(s,swing){plane(swing);const f=fw,q=bar,A=s.al2,L=s.th2,X=f.y*q.z-f.z*q.y,Y=f.z*q.x-f.x*q.z,Z=f.x*q.y-f.y*q.x,k=A.x*f.x+A.y*f.y+A.z*f.z,wx=A.y*f.z-A.z*f.y,wy=A.z*f.x-A.x*f.z,wz=A.x*f.y-A.y*f.x,cx=wy*L.z-wz*L.y,cy=wz*L.x-wx*L.z,cz=wx*L.y-wy*L.x,j=1/Math.max(.02,1+k),lx=L.x+cx+(wy*cz-wz*cy)*j,ly=L.y+cy+(wz*cx-wx*cz)*j,lz=L.z+cz+(wx*cy-wy*cx)*j;
  return Math.atan2(f.x*(Y*lz-Z*ly)+f.y*(Z*lx-X*lz)+f.z*(X*ly-Y*lx),X*lx+Y*ly+Z*lz)/D*s.g;}
 // a step of the way to where the elbow should be; then no faster than it may from where it was drawn last (taken along by her shoulder)
 function swings(s,dt){const [w,top]=spec.ease,E=s.swing-s.want,v=(s.rush2+w*E)*dt,x=Math.exp(-w*dt),far=top*dt;let next=s.want+(E+v)*x;s.rush2=(s.rush2-w*v)*x;if(next-s.swing>far||next-s.swing<-far){next=s.swing+(next>s.swing?far:-far);s.rush2=(next-s.swing)/dt;}s.swing=next;
  // (both seen along the arm's line of last time, or a small difference between two lines would add up)
  s.sl.rotateByQuaternionToRef(s.q0,a);side(s,a);s.bl.rotateByQuaternionToRef(s.q0,c);
  const nx=a.y*b.z-a.z*b.y,ny=a.z*b.x-a.x*b.z,nz=a.x*b.y-a.y*b.x,was=Math.atan2(c.x*nx+c.y*ny+c.z*nz,c.x*b.x+c.y*b.y+c.z*b.z)/D,l=(s.wl.rotateByQuaternionToRef(s.q0,d),d.addInPlace(s.S),Vector3.Distance(d,s.W)),most=spec.calm[0]*dt+spec.calm[1]*l;
  let go=s.swing-was;while(go>180)go-=360;while(go<-180)go+=360;s.used=go>most?was+most:go<-most?was-most:s.swing;}
 // how far the upper arm still lies beside its hinge (degrees about itself): from where it lay it turns after the hinge, and is never farther from it than an elbow gives
 function slacks(s,dt){s.hu.rotateByQuaternionToRef(s.q0,c);s.ha.rotateByQuaternionToRef(s.q0,d);if(dot(c,uw)<-.9)return 0;Quaternion.FromUnitVectorsToRef(c,uw,t);d.rotateByQuaternionToRef(t,c);
  const nx=uw.y*bar.z-uw.z*bar.y,ny=uw.z*bar.x-uw.x*bar.z,nz=uw.x*bar.y-uw.y*bar.x,off=Math.atan2(c.x*nx+c.y*ny+c.z*nz,c.x*bar.x+c.y*bar.y+c.z*bar.z)/D,bent=Math.sqrt(Math.max(0,1-(tri.k*tri.m-tri.v*tri.n)**2)),g=Math.sin(spec.loose[0]*D)/Math.max(bent,1e-3),room=g>=1?180:Math.asin(g)/D,step=spec.loose[1]*dt;
  return s.slack=clamp(off>step?off-step:off<-step?off+step:0,-room,room);}
 // how far the elbow should swing: not at all while the forearm can do it; else to the side where the twist gets less, until it fits
 function wanted(s){const [most,step,pays]=spec.swing,T=spec.twist,beyond=t=>t>T?t-T:t<-T?-T-t:0,t0=twisted(s,0),x0=beyond(t0);s.info.twist=t0;if(!(x0>0))return 0;
  const up=beyond(twisted(s,step)),down=beyond(twisted(s,-step));let way=up<down?1:-1;if(s.used*way<-4&&x0>62)way=-way;// half way round both sides are as good: it stays on the one it is on
  let x=x0,at=0,p=way>0?up:down;for(;;){const gain=x-p;if(!(p>0)){const a=twisted(s,(at+step)*way),e=t0>0?T-a:a+T;return (at+step*x/(x+Math.max(0,e)))*way;}if(gain<pays*step)return at*way;at+=step;x=p;if(at>=most)return most*way;p=beyond(twisted(s,(at+step)*way));}}

 const soft=(x,L)=>{const f=.62*L,y=Math.abs(x);return y<=f?x:Math.sign(x)*(f+(L-f)*(1-Math.exp(-(y-f)/(L-f+1e-6))));};
 // how the grip slants in the palm and how the hand stands round it for a forearm along `fo`; W1: the wrist then. last: the hand's own turn D1 and the palm's touch-up too
 function choose(s,h,ks,k,other,last,arm){
  const G=spec,cos=clamp(dot(ax,fo),-1,1),sin=Math.sqrt(1-cos*cos),mm=k/1000/ks,room=(h.to-h.from)/mm;let roll=0;
  // fingers away from the forearm, thumb where it points: that says on which side of the grip the palm is. The borrowed hand says how far it rolls from there, as far as the wrist lets it
  if(sin>.02){Vector3.CrossToRef(fo,ax,nx);nx.scaleInPlace(s.g/sin);Vector3.CrossToRef(nx,s.m,d);roll=Math.atan2(dot(d,ax),dot(nx,s.m));roll*=1-smooth(95*D,178*D,Math.abs(roll));Vector3.CrossToRef(ax,nx,d);
   const to=dot(d,fo)>0?1:-1,sn=Math.max(sin,1e-3),hi=Math.asin(clamp(Math.sin(G.flex[2]*D)/sn,-1,1)),lo=Math.asin(clamp(Math.sin(G.flex[0]*D)/sn,-1,1)),mid=Math.asin(clamp(Math.sin(G.flex[1]*D)/sn,-1,1)),v=roll*to;roll=(mid+(v>mid?soft(v-mid,Math.max(.02,hi-mid)):soft(v-mid,Math.max(.02,mid-lo))))*to;}
  else{nx.copyFrom(s.m);Vector3.CrossToRef(ax,nx,d);}
  let cr=Math.cos(roll);const sr=Math.sin(roll);let mx=nx.x*cr+d.x*sr,my=nx.y*cr+d.y*sr,mz=nx.z*cr+d.z*sr;
  // from where it was last time (taken along by her back and the sword) only so far round the hilt
  if(s.steady){const r=s.mr,c=mx*r.x+my*r.y+mz*r.z,q=ax.x*(r.y*mz-r.z*my)+ax.y*(r.z*mx-r.x*mz)+ax.z*(r.x*my-r.y*mx),v=Math.atan2(q,c),was=r.x*nx.x+r.y*nx.y+r.z*nx.z,bent=Math.acos(clamp(cos*Math.sin(s.ll*D)+sin*Math.cos(s.ll*D)*was,-1,1))/D,most=clamp(G.round[0]+(bent-G.round[2])*G.round[3],G.round[0],G.round[1])*s.dt*D;if(v>most||v<-most){const w=v>0?most:-most,cw=Math.cos(w),sw=Math.sin(w),x=ax.y*r.z-ax.z*r.y,y=ax.z*r.x-ax.x*r.z,z=ax.x*r.y-ax.y*r.x;mx=r.x*cw+x*sw;my=r.y*cw+y*sw;mz=r.z*cw+z*sw;cr=mx*nx.x+my*nx.y+mz*nx.z;roll=Math.atan2(mx*d.x+my*d.y+mz*d.z,cr);}}
  // seen in the palm: how far the forearm comes from the thumb's side of square to the grip; wrist and slant share it
  const mu=Math.atan2(cos,sin*cr)/D,x=mu-G.lean-G.side[1],L=x>0?G.side[2]-G.side[1]:G.side[1]-G.side[0];let lean=clamp(mu-G.side[1]-L*Math.tanh(G.share*x/L),A0,A1);if(s.steady){const most=G.tilt*s.dt;lean=clamp(lean,s.ll-most,s.ll+most);}s.lean=lean;s.roll=roll/D;s.bend=mu-lean;const ca=Math.cos(lean*D),sa=Math.sin(lean*D);if(last)s.m1.copyFromFloats(mx,my,mz);
  // where on the grip: under the guard; before the pommel, and never one hand in the other; a resting hand where it lies
  spot(lean,11);const up=lineAt(TABLE.up),down=lineAt(TABLE.down);s.down=down;let p;
  if(s.rests)p=clamp(s.rests,(s.way>0?up:down)+3,Math.max(up+3,room-(s.way>0?down:up)-2));else if(s.i)p=G.guard+up+5*smooth(38,58,lean);else{p=room-G.pommel-down;if(other){const least=other.at+other.down+up-G.lap;if(p<least)p=Math.min(least,room-down+G.rim);}}
  const y=h.from+p*mm,R=rowAt(h,y),R1=R[1],R2=R[2],flatE=Math.min(1.6,Math.hypot(R[3],R[4])/mm/TABLE.flat),chi=Math.atan2(R[4],R[3])*.5,rm=R[0]/mm,slope=s.way*(thickAt(h,y-28*mm)-thickAt(h,y+28*mm))/(56*mm);
  // which way the flat side lies in this hand
  const psi=s.psi=Math.atan2((xs.x*(ax.y*mz-ax.z*my)+xs.y*(ax.z*mx-ax.x*mz)+xs.z*(ax.x*my-ax.y*mx))*s.g,xs.x*mx+xs.y*my+xs.z*mz),pm=psi+chi*s.g*s.way,c2=s.c2=Math.cos(2*pm)*flatE,s2=s.s2=Math.sin(2*pm)*flatE,X=s.X;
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
 const api={sides,spec,touch:true,rest(){for(const s of sides)if(s){s.w=s.u=s.t=s.at=s.rests=s.swing=s.used=s.want=s.rush2=0;s.way=1;s.held=s.steady=s.lag=s.was=s.lies=false;}},get calm(){return Math.sqrt(CALM);},set calm(v){CALM=v*v;},
  // where the sword would have to be moved for the grip to lie in hand i as that hand is now: for a sword that follows the hand (sword-hold.js). Nothing is turned or written.
  offer(i,sword,scale,out){const s=sides[i],h=s&&sword&&readHilt(sword);if(!h)return null;const ks=lay2(sword),k=scale;for(const x of back)x.computeWorldMatrix(true);read(s);ys.scaleToRef(-1,ax);const way=s.way,rests=s.rests,steady=s.steady;s.way=1;s.rests=0;s.steady=false;palmOut(s);s.W.subtractToRef(s.E,fo);fo.normalize();choose(s,h,ks,k,null,true,0);s.way=way;s.rests=rests;s.steady=steady;return s.W.subtractToRef(s.W1,out);},
  // holds: how far each hand is meant to be on the hilt, 0..1
  update(dt,sword,holds,scale=1){
   const h=sword&&readHilt(sword);if(!h)return;const go=dt>0,k=scale,ks=lay2(sword);let first=null;for(const x of back)x.computeWorldMatrix(true);
   // the right hand first: the left one finds what is left of the grip
   for(let n=1;n>=0;n--){const s=sides[n];if(!s)continue;let hold=clamp(+holds[n]||0,0,1),told=hold>.5;if(!told&&n&&!(s.u>0)&&!(s.w>.002)){s.w=s.u=s.t=0;s.rests=0;continue;}
    read(s);
    if(told){s.rests=0;s.way=1;}else if(!n){const was=s.rests;s.rests=0;const l=resting(s,h,ks,k);if(l>0){hold=l;if(!was||s.w<.05){c.copyFromFloats(0,1,0).rotateByQuaternionToRef(s.D0,c);s.way=dot(c,ys)>0?-1:1;}}else s.rests=was;}
    if(!(hold>0)&&!(s.u>0)&&!(s.w>.002)){s.w=s.u=s.t=0;s.rests=0;continue;}s.t=told?s.t+dt:0;ys.scaleToRef(-s.way,ax);palmOut(s);
    // the palm's way out as it was, taken along: first by her back, then by the way the grip has turned
    s.dt=go?dt:0;if(s.steady){s.al.rotateByQuaternionToRef(s.q0,a);s.ml.rotateByQuaternionToRef(s.q0,b);const n=dot(a,ax);if(n<-.94||s.way!==s.way0||!(s.w>.5))s.steady=false;else{Quaternion.FromUnitVectorsToRef(a,ax,t);b.rotateByQuaternionToRef(t,s.mr);const v=dot(s.mr,ax);s.mr.x-=ax.x*v;s.mr.y-=ax.y*v;s.mr.z-=ax.z*v;s.mr.normalize();}}
    // first forearm and hand as one bone to the palm's place on the grip; then hand and forearm ask each other, half way each time, or they chase one another
    const La=s.La,Lf=s.Lf,y=(h.from+(s.at||(n?48:140))*k/1000/ks)*ks;e.copyFromFloats(o.x+ys.x*y,o.y+ys.y*y,o.z+ys.z*y);if(!s.steady||!go){if(go)s.used=s.swing=s.rush2=s.want=0;}else swings(s,dt);reach(s,e,La,Lf+.078*k);e.subtractToRef(s.E1,fo);fo.normalize();
    for(let p=0;p<3;p++){choose(s,h,ks,k,first,p===2,La+Lf);reach(s,s.W1,La,Lf);if(p<2){s.W1.subtractToRef(s.E1,e);e.normalize();const v=p?.6:.75;fo.scaleInPlace(1-v);fo.x+=e.x*v;fo.y+=e.y*v;fo.z+=e.z*v;fo.normalize();}}
    Quaternion.InverseToRef(s.q0,q);ax.rotateByQuaternionToRef(q,s.al);s.m1.rotateByQuaternionToRef(q,s.ml);s.ll=s.lean;s.way0=s.way;const was=s.steady;s.steady=true;
    // where the elbow should be for this hand (it goes there from the next picture on; at once where nothing was before)
    open(s,s.W1,La,Lf);s.want=wanted(s);if(!was&&!(s.w>.5)){s.swing=s.used=s.want;s.rush2=0;}s.info.swing=s.used;s.info.want=s.want;plane(s.used);a.rotateByQuaternionToRef(Quaternion.InverseToRef(s.q0,q),s.sl);b2.rotateByQuaternionToRef(q,s.bl);s.W.subtractToRef(s.S,c);c.rotateByQuaternionToRef(q,s.wl);
    // is the hand there yet?
    Quaternion.InverseToRef(s.D0,q);s.D1.multiplyToRef(q,t);const turn=2*Math.acos(Math.min(1,Math.abs(t.w)))/D,away=Vector3.Distance(s.W,s.W1)/k*1000,there=told?Math.max((1-smooth(spec.near[0],spec.near[1],away))*(1-smooth(spec.turn[0],spec.turn[1],turn)),smooth(spec.late[0],spec.late[1],s.t)):hold;
    s.w=go?s.w+(there-s.w)*(1-Math.exp(-dt*spec.follow)):there;if(there>.999&&s.w>.985&&!s.lag)s.w=1;s.u=clamp(s.u+(hold>.5&&s.w>.55?dt/spec.close:-dt/spec.open),told?.45:0,1);
    const f=s.info;f.away=away;f.turn=turn;f.lean=s.lean;f.side=s.bend;f.roll=s.roll;f.at=s.at;f.short=s.short;f.way=s.way;
    if(s.w>.002){const w=s.w;if(w<1){Quaternion.SlerpToRef(s.D0,s.D1,w,u);Vector3.LerpToRef(s.W,s.W1,w,c);s.W1.copyFrom(c);
      // on its way it turns no faster than a hand
      if(go){if(s.was)s.q0.multiplyToRef(s.ul,q);else q.copyFrom(s.D0);const n=2*Math.acos(Math.min(1,Math.abs(q.x*u.x+q.y*u.y+q.z*u.z+q.w*u.w)))/D,most=spec.turns*dt;s.lag=n>most;if(s.lag){Quaternion.SlerpToRef(q,u,most/n,r);u.copyFrom(r).normalize();}}}else{u.copyFrom(s.D1);s.lag=false;}
     Quaternion.InverseToRef(s.q0,q);q.multiplyToRef(u,s.ul);s.was=true;
     // upper arm and forearm after it: the hinge's axis and the arm's own line say how the upper arm lies; the forearm takes half of what the hand turns more about it
     s.D1.copyFrom(u);open(s,s.W1,La,Lf);const turned=twisted(s,s.used*w);c.copyFrom(bar);if(was){const f=slacks(s,go?s.dt:0);about(uw,f,t);bar.rotateByQuaternionToRef(t,c);}Quaternion.InverseToRef(s.q0,q);c.rotateByQuaternionToRef(q,s.ha);uw.rotateByQuaternionToRef(q,s.hu);basis(uw,c,q);q.multiplyToRef(s.fold,s.qa);s.qa.normalize();
     Vector3.CrossToRef(fw,bar,c);c.normalize();basis(fw,c,q);q.multiplyToRef(s.fold2,s.qf);s.qf.normalize();u.multiplyToRef(s.H.restQ,s.qh);
     // (the same turn can be said two ways: it stays on the one it was on until the other is clearly nearer, and goes there as fast as a forearm can)
     let ask=turned-s.rest0;while(ask>180)ask-=360;while(ask<-180)ask+=360;if(was){while(ask-s.asked>180)ask-=360;while(ask-s.asked<-180)ask+=360;if(ask>235)ask-=360;else if(ask<-235)ask+=360;}s.asked=ask;
     let tau=clamp(ask*.5,-75,75);if(was){const most=spec.roll*s.dt;tau=clamp(tau,s.tau-most,s.tau+most);}s.tau=tau;about(fw,tau*s.g,t);t.multiplyToRef(s.qf,r);s.qf.copyFrom(r).normalize();f.tau=tau;
     put(s.A,s.q0,s.qa);put(s.F,s.qa,s.qf);put(s.H,s.qf,s.qh);
    }// (the joints in the skin of shoulder and elbow follow afterwards: girdle.helpers())
    else{s.was=s.lag=false;}first=s;
    // the fingers: first open, then round it
    if(s.u>0){const v=s.u;if(v<.999)lay(s,spec.on,v<.45?smooth(0,.45,v):1);if(v>.45){const X=s.X,Y=s.Y,K=s.key,L=s.now,F=s.fr,A=s.Z0,B=s.Z1,C=s.Z2,G=spec.still,lies=s.lies&&go;
      // how the grip lies in the hand now (slant, turn, place on it, place in the palm: degrees and millimetres) against how it lay when the fingers were last told, and how fast that goes
      const k0=s.lean,k1=s.psi/D,k2=F.y/F.mm,k3=F.c[0],k4=F.c[2],k5=F.way*500;
      if(go)s.rush=Math.max(apart(L,k0,k1,k2,k3,k4,k5)/dt,s.rush*Math.exp(-10*dt));L[0]=k0;L[1]=k1;L[2]=k2;L[3]=k3;L[4]=k4;L[5]=k5;
      if(!lies||s.rush>=G[2]||apart(K,k0,k1,k2,k3,k4,k5)>G[0]*(1-smooth(G[1],G[2],s.rush))){FINE=s.rush>40?.02:.002;fingers(s,h);K.set(L);}
      if(lies){const V=spec.glide,r=s.rush,k=1-Math.exp(-Math.max(V[0]+V[1]*r,V[2]*r-V[3])*dt),q=spec.quick*dt,limit=s.held&&q>0;for(let j=0;j<25;j++){let x=A[j]+=(X[j]-A[j])*k;x=B[j]+=(x-B[j])*k;x=C[j]+=(x-C[j])*k;if(limit){const m=j%5===1||j%5===2||j===20?q*.5:q,d=x-Y[j];Y[j]+=d>m?m:d<-m?-m:d;}else Y[j]=x;}}
      else for(let j=0;j<25;j++)Y[j]=A[j]=B[j]=C[j]=X[j];s.lies=true;
      s.held=v>=.999&&s.w>.99;lay(s,Y,v>=.999?1:smooth(.45,1,v));}else s.held=s.lies=false;}else s.held=s.lies=false;
   }
  }};
 return api;
}
