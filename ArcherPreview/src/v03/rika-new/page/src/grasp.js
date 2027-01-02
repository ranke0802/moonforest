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
import {HELD,LAID,TABLE} from './grasp-table.js';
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
 quick:690,           // degrees a second: a joint of a closed finger turns no faster, however the sword is thrown about
 still:[1,8,25],       // while hand and hilt move against each other by less than the first (mm or degrees) the fingers stay as they lie: up to the second a second, no more from the third on
 glide:[7,.7,2.4,22], // and go to a new answer in three soft steps of so much (1/s): the first at rest, by the second faster for each mm or degree a second between hand and hilt; in a cut by the third, less the fourth
 // the elbow
 room:[.004,12,120],   // an elbow stands no deeper in her than so many metres; looked for in steps of so many degrees, no farther than so many
 twist:78,            // the forearm turns no farther than this from where the thumb looks to the side the elbow folds to; from there on the elbow swings
 swing:[62,10,.32],   // but not farther than the first, looked for in steps of the second, and only where each degree of it brings at least so many
 // Two values say how an arm lies between its shoulder and its hand, and each is ONE value over time, held against the chest: where the elbow stands on its circle round the line shoulder-wrist, and how far
 // the forearm is turned about itself. Whatever the pose before says, they go on from where they were drawn last.
 elbow:[52,680,13500],// where the elbow should be: so fast (1/s), never faster than the second (degrees a second), up to speed no faster than the third (degrees a second, a second)
 quiet:[16,130,900],   // in a guard held for longer than a second nothing makes it hurry
 fore:[52,680,13500], // the same for the forearm's own turn
 laid:[.013],         // a way laid beforehand is asked so many seconds ahead (an elbow comes that much later)
 slack:[7,24,.14],    // an arm that is bent by less than the first (degrees) hardly says to which side it folds: the elbow goes there as slowly as the third says (a share); from the second on as fast as it can
 bends:[35,20,86],    // (the third: how far a forearm turns at all) no wrist bends farther than the first, nor sideways farther than the second (degrees), whatever the hilt does: for a picture or two the hilt then lies aslant in the fist, its place in the palm stays
 leap:[8,1900,30],    // a hand on nothing goes no faster than so many metres and turns no faster than so many degrees a second against her chest: what the pose before leaps beyond that is left behind and made good at the third (1/s)
 trip:[.11,2.4,.15,.28,.05,1500],// a hand that takes the hilt from farther off than the first (m), or lets go of it, goes round her in an arc: so many metres a second in the mean, between so many seconds and so many; what speed it had dies away in the fifth (s); its elbow goes with it, no faster than the last (degrees a second)
 enter:.09,           // a guard called with the sword in its sheath: as soon as the blade is out the right arm goes over to how it will be held, in so many seconds
 free:[88,1500],      // and it is turned about its forearm no farther than the first (degrees), no faster than the second (degrees a second)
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
// what is on, told as motions/cut.js tells its ways apart (N: what the page says of her now): for update()'s last word
export function onWay(N,o={}){const thrust=N?.ring&&N.strikeT!=null&&N.strikeT<=N.guardT&&N.strikeT<.86;o.key=!N?.ring||!N.guard?null:N.tap?N.tapFrom?N.tapFrom+'>'+N.guard+' tap':null:thrust?'thrust '+N.guard:N.wasGuard?N.wasGuard+'>'+N.guard:null;o.time=thrust?N.strikeT:N.guardT??9;o.raised=N?.ring?N.raised??1:0;o.bare=!!N&&!N.inSheath&&!N.drawing;o.tube=!!N?.tube||!!N?.inSheath;o.guard=N?.ring?N.guard:null;o.N=N;return o;}
// ---- her trunk with blouse, breasts, corset and skirt: a ring every 3 cm from 13 above the chest joint down to 41 under it (bind pose, mm): half width, its middle ahead of the joint, half depth, how square
const RINGS=[[100,4,72,2],[115,18,92,2.5],[118,30,105,3.5],[118,37,111,4],[120,41,111,4],[117,41,111,4],[106,43,104,3.5],[102,37,88,2.2],[106,37,88,2.2],[119,29,93,2.2],[130,17,106,2.2],[134,14,110,2.3],[152,11,113,2.3],[159,9,118,2.3],[164,9,122,2.3],[167,9,125,2.3],[174,9,129,2.3],[177,9,130,2.3],[171,8,131,2.3]];
// see(): where it is now; at(point, thickness): how deep a round thing of that radius is in it (metres), out: the way out. Down to the breasts it goes with the chest, corset and skirt with the hips
export function createTrunk({rig}){const C=rig.joint('Spine2'),H=rig.joint('Hips');if(!C?.restQ||!H?.restQ)return null;const low=H.restP.y-C.restP.y,V=()=>new Vector3(),v=V(),parts=[C,H].map(j=>({n:j.node,un:Quaternion.Inverse(j.restQ),q:new Quaternion(),i:new Quaternion(),o:V()})),out=V();let k=1;
 return {out,put(C1,P1,C2,P2,scale){k=scale;[[C1,P1],[C2,P2]].forEach(([q,o],i)=>{const p=parts[i];p.q.copyFrom(q);Quaternion.InverseToRef(p.q,p.i);p.o.copyFrom(o);});},see(scale=1){k=scale;for(const p of parts){p.n.absoluteRotationQuaternion.multiplyToRef(p.un,p.q);Quaternion.InverseToRef(p.q,p.i);p.o.copyFrom(p.n.getAbsolutePosition());}},
  at(x,w){let most=0;const ik=1/k;for(let i=0;i<2;i++){const p=parts[i];x.subtractToRef(p.o,v);v.rotateByQuaternionToRef(p.i,v);v.scaleInPlace(ik);const y=v.y+(i?low:0);if(y>.145||y<-.42||(i?y>-.055:y<-.13))continue;const f=clamp((.13-y)/.03,0,17.999),j=f|0,u=f-j,A=RINGS[j],B=RINGS[j+1],a=(A[0]+(B[0]-A[0])*u)*.001+w,m=(A[1]+(B[1]-A[1])*u)*.001,b=(A[2]+(B[2]-A[2])*u)*.001+w,e=A[3]+(B[3]-A[3])*u,z=v.z-m,ax=v.x<0?-v.x:v.x,az=z<0?-z:z;if(ax>=a||az>=b)continue;const X=ax/a,Z=az/b;let n,gx,gz;if(e===2){n=Math.sqrt(X*X+Z*Z);if(n>=1)continue;gx=(v.x<0?-X:X)/a;gz=(z<0?-Z:Z)/b;}else{const Xe=Math.pow(X,e),Ze=Math.pow(Z,e),sum=Xe+Ze;if(sum>=1)continue;n=Math.pow(sum,1/e);gx=(v.x<0?-1:1)*(X>0?Xe/X:0)/a;gz=(z<0?-1:1)*(Z>1e-6?Ze/Z:Math.pow(1e-6,e-1))/b;}
    const d=n>.05?(1/n-1)*Math.hypot(v.x,z):Math.min(a,b);if(d*k<=most)continue;most=d*k;const l=Math.hypot(gx,gz)||1;out.copyFromFloats(gx/l,0,gz/l).rotateByQuaternionToRef(p.q,out);}return most;}};}
// which way a forearm folds in the bind pose, left and right (arm-limits.js has the same)
const AHEAD=[[.19,.16,.97],[-.20,.16,.97]];
export function createGrasp({rig,spec=GRASP,hinge=null}){
 const V=()=>new Vector3(),Q=()=>new Quaternion(),J=n=>rig.joint(n),inv=q=>Quaternion.Inverse(q);
 const line=n=>{const l=[];for(let x=n;x?.computeWorldMatrix;x=x.parent)l.unshift(x);return l;};
 const sides=['Left','Right'].map((s,i)=>{const g=i?-1:1,A=J(s+'Arm'),F=J(s+'ForeArm'),H=J(s+'Hand'),rows=bonesOfHand(rig,s);if(!A?.restP||!F?.restP||!rows)return null;
  // its own ways in the bind pose: along the upper arm, to where it folds, the hinge's axis; along the forearm, and the thumb's side of the hand
  const flat=(v,n)=>v.subtract(n.scale(Vector3.Dot(v,n))).normalize(),I1=J(s+'HandIndex1'),K1=J(s+'HandPinky1'),up0=F.restP.subtract(A.restP).normalize(),fo0=H.restP.subtract(F.restP).normalize(),to0=flat(new Vector3(...(hinge??AHEAD)[i]),up0),bar0=Vector3.Cross(to0,up0).normalize(),thumb0=flat(I1.restP.subtract(K1.restP),fo0),own=new Quaternion();
  const ha0=H.restP&&J(s+'HandMiddle1')?.restP?J(s+'HandMiddle1').restP.subtract(H.restP).normalize():fo0.clone(),ht0=flat(I1.restP.subtract(K1.restP),ha0),hp0=Vector3.Cross(ha0,ht0).scaleInPlace(g).normalize();
  const front0=flat(to0,fo0),own2=new Quaternion(),M0=new Matrix();Matrix.FromXYZAxesToRef(up0,bar0,Vector3.Cross(up0,bar0),M0);Quaternion.FromRotationMatrixToRef(M0,own);Matrix.FromXYZAxesToRef(fo0,front0,Vector3.Cross(fo0,front0),M0);Quaternion.FromRotationMatrixToRef(M0,own2);
  const rest0=Math.atan2(Vector3.Dot(Vector3.Cross(front0,thumb0),fo0),Vector3.Dot(front0,thumb0))/D*g;// the thumb stands so far beside the fold when nothing is twisted
  return {i,g,s,A,F,H,rows,line:line(A.node.parent),unrest:inv(H.restQ),
   w:0,u:0,t:0,way:1,lean:spec.lean,roll:0,bend:0,at:0,down:36,y:0,mm:1,ca:1,c2:0,s2:0,short:0,info:{},S:V(),E:V(),W:V(),q0:Q(),qa:Q(),qf:Q(),qh:Q(),D0:Q(),D1:Q(),P:V(),W1:V(),E1:V(),m:V(),X:F64(N),Y:F64(25),held:false,fr:frame(),Z0:F64(25),Z1:F64(25),Z2:F64(25),key:F64(6),now:F64(6),psi:0,rush:0,lies:false,steady:false,lag:false,was:false,ul:Q(),ml:V(),al:V(),mr:V(),m1:V(),dt:0,ll:0,tau:0,way0:null,
   fold:inv(own).multiply(A.restQ).normalize(),fold2:inv(own2).multiply(F.restQ).normalize(),rest0,carry:Vector3.Dot(fo0,bar0),fo0,thumb0,ha0,ht0,hp0,to:to0.applyRotationQuaternion(inv(A.restQ)),up:up0.applyRotationQuaternion(inv(A.restQ)),used:0,want:0,asked:0,al2:V(),th2:V(),
   seen:false,pole:V(),along:V(),ps:V(),as:V(),step:0,vs:{v:0},vt:{v:0},room:0,told0:false,trip:{on:false,t:0,T:.2,W:V(),v:V(),R:Q(),R1:Q(),f:0,o:0,k:0,home:false},home:{on:!i,t:0,W:new Vector3(.248,-.288,.037),R:new Quaternion(-.2835,-.0747,-.0692,.9536).normalize(),f:-5},lr:Q(),loose:false,wrung:false,turned:0,lw:V(),lv:V(),lf:0,gw:0,gs:0,gd:0,ge:0,gp:0,gt:0,fast:0,wi:V(),di:Q(),wo:V(),wv:V(),ro:V(),rv:V(),left:false};});
 // the two arms hang from the same back: its joints once
 const back=(()=>{const [l,r]=sides;if(!l||!r)return [];let n=0;while(n<l.line.length&&l.line[n]===r.line[n])n++;const c=l.line.slice(0,n);l.line=l.line.slice(n);r.line=r.line.slice(n);return c;})();
 const chest=J('Spine2'),unchest=chest?.restQ?inv(chest.restQ):new Quaternion(),turnC=new Quaternion(),OUT=[Math.sin(35*D),-Math.cos(35*D)];
 // what the touch-up measures on the table's own round grips: so it should be on a real one
 const one=sides.find(Boolean),WANT=F64(RS.length*COLS*16);if(one){const F=frame(),X=F64(N),t=one.rows[4].t;for(let m=0;m<RS.length;m++)for(let i=0;i<COLS;i++){const w=(m*COLS+i)*16;for(let j=0;j<N;j++)X[j]=TABLE.base[(m*COLS+i)*N+j];lie(F,TABLE.lean[i],X[27]*D,0,1);F.c[0]=X[25]-WR[0];F.c[1]=MID-WR[1];F.c[2]=X[26]-WR[2];for(let f=0;f<4;f++)touch(one.rows[f].t,F,null,RS[m],X,f*5,WANT,w+f*3);WANT[w+12]=palmGap(F,null,RS[m]);thumbAt(t,X);WANT[w+13]=onGrip(t,F,null,RS[m],ROOT,0);WANT[w+14]=onFingers(t,one.rows);WANT[w+15]=Math.min(-.2,onGrip(t,F,null,RS[m],TIP,3));}}
 const want=j=>two(WANT,16,j)+spec.give;
 const a=V(),b=V(),c=V(),d=V(),e=V(),o=V(),ax=V(),xs=V(),ys=V(),zs=V(),fo=V(),nx=V(),m0=V(),x3=V(),g1=V(),e1=V(),keepV=V(),q=Q(),r=Q(),t=Q(),u=Q(),u2=Q(),u3=Q(),q3=Q(),M=new Matrix(),dot=Vector3.Dot;
 const basis=(f,v,out)=>{Vector3.CrossToRef(f,v,x3);Matrix.FromXYZAxesToRef(f,v,x3,M);Quaternion.FromRotationMatrixToRef(M,out);};
 const put=(j,up,world)=>{Quaternion.InverseToRef(up,q);q.multiplyToRef(world,j.node.rotationQuaternion);j.node.rotationQuaternion.normalize();j.node.markAsDirty();};
 const lead=(from,to,world)=>{Quaternion.FromUnitVectorsToRef(from,to,t);t.multiplyToRef(world,r);world.copyFrom(r).normalize();};
 // ---- where the elbow stands on its circle round the line from shoulder to wrist (`to`, a unit vector)
 const wrap=v=>v-360*Math.round(v/360),line1=V(),unit=v=>{const l=v.length();if(l>1e-9)v.scaleInPlace(1/l);return l;},
  // a side of the line `from`, taken along to the line `to` by the least turn between the two
  over=(v,from,to,out)=>{const n=dot(v,to)/Math.max(.02,1+dot(from,to));out.copyFromFloats(v.x-(from.x+to.x)*n,v.y-(from.y+to.y)*n,v.z-(from.z+to.z)*n);const m=dot(out,to);out.x-=to.x*m;out.y-=to.y*m;out.z-=to.z*m;return unit(out);},
  round=(v,to,deg)=>{const r=deg*D,cs=Math.cos(r),sn=Math.sin(r);v.copyFromFloats(v.x*cs+(to.y*v.z-to.z*v.y)*sn,v.y*cs+(to.z*v.x-to.x*v.z)*sn,v.z*cs+(to.x*v.y-to.y*v.x)*sn);},
  beside=(v,w,to)=>Math.atan2((v.y*w.z-v.z*w.y)*to.x+(v.z*w.x-v.x*w.z)*to.y+(v.x*w.y-v.y*w.x)*to.z,dot(v,w))/D;
 // where the pose before has it -> b. An arm that is nearly straight does not say it with its elbow (seen from the line of another wrist it would be anywhere): there it is told from its own line, and by the
 // upper arm itself: opposite to where it folds
 const side=(s,to)=>{s.E.subtractToRef(s.S,b);c.copyFrom(b);let n=dot(b,to);b.x-=to.x*n;b.y-=to.y*n;b.z-=to.z*n;const out=unit(b)/(s.La+s.Lf),own=1-smooth(.09,.17,out);let w=smooth(.02,.09,out);
  if(own>0){s.W.subtractToRef(s.S,line1);unit(line1);n=dot(c,line1);c.x-=line1.x*n;c.y-=line1.y*n;c.z-=line1.z*n;const o2=unit(c)/(s.La+s.Lf);w=smooth(.02,.09,o2);if(o2>1e-4){over(c,line1,to,d);b.scaleInPlace(1-own);b.x+=d.x*own;b.y+=d.y*own;b.z+=d.z*own;if(unit(b)<1e-6)b.copyFrom(d);}}
  if(w<1){s.to.rotateByQuaternionToRef(s.qa,e1);const m=dot(e1,to);e1.x-=to.x*m;e1.y-=to.y*m;e1.z-=to.z*m;const l=e1.length();if(l>1e-4){const h=(1-w)/l;b.scaleInPlace(w);b.x-=e1.x*h;b.y-=e1.y*h;b.z-=e1.z*h;}if(b.lengthSquared()<1e-8)b.copyFromFloats(-e1.x,-e1.y,-e1.z);unit(b);}};
 // where it is drawn -> b: where it stood in the last picture, taken along by her chest and by the line, and the step of this one
 const stands=(s,to)=>{if(over(s.ps,s.as,to,b)<1e-6)side(s,to);if(s.step)round(b,to,s.step);};
 // two bones to a wrist: E1
 const reach=(s,W,La,Lf)=>{W.subtractToRef(s.S,a);const l=unit(a),far=clamp(l,Math.abs(La-Lf)*1.02+1e-3,(La+Lf)*.9995);stands(s,a);
  const k=clamp((La*La+far*far-Lf*Lf)/(2*La*far),-1,1),p=k*La,v=Math.sqrt(1-k*k)*La;s.E1.copyFromFloats(s.S.x+a.x*p+b.x*v,s.S.y+a.y*p+b.y*v,s.S.z+a.z*p+b.z*v);s.short=Math.max(0,l-(La+Lf)*.9995);};
 // One value over time: a step (degrees) towards what is `by` away. As fast as it likes, but never over the top; up to speed in a few pictures, down from it at once
 const goes=(o,by,dt,[w,top,up],hold=1)=>{if(!(dt>0)){o.v=0;return by;}let v=clamp(by*hold*(1-Math.exp(-dt*w))/dt,-top,top);const was=o.v*v>0?o.v:0,m=up*dt;if(Math.abs(v)>Math.abs(was)+m)v=Math.sign(v)*(Math.abs(was)+m);o.v=v;return v*dt;};
 // The middle of where an elbow can stand: behind her while the arm hangs, a little outwards, taken along as the arm goes up. Opposite to it, inside and above, it never stands and never passes
 const mid=(s,to)=>{Quaternion.InverseToRef(turnC,q);to.rotateByQuaternionToRef(q,d);const n=Math.max(.02,1-d.y),m=(d.x*OUT[0]*s.g+d.z*OUT[1])/n;c.copyFromFloats(OUT[0]*s.g-d.x*m,-(d.y-1)*m,OUT[1]-d.z*m).rotateByQuaternionToRef(turnC,c);const h=dot(c,to);c.x-=to.x*h;c.y-=to.y*h;c.z-=to.z*h;unit(c);};
 // ---- the ways laid beforehand (tools/arm-bake.mjs): from guard to guard, thrusts, the four cuts. Where the sword turns by half a circle in three pictures an arm that only follows is late: elbow, palm and
 // forearm set out before it. For each arm, thirty times a second, a byte each: how far the elbow swings until the next (quarters of a degree), where it stands (from the middle of where one can stand), how the
 // palm lies round the hilt (from the blade's flat side) and how far the forearm is turned
 const ways=new Map(),wayOf=key=>{let w=ways.get(key);if(w===undefined){const text=LAID?.[key];w=null;if(text){const b=atob(text);w=new Float32Array(b.length);for(let n=0;n<b.length;n++){const v=(b.charCodeAt(n)<<24)>>24,k=n&3,was=n<8?0:w[n-8];w[n]=!k?was+v/4:n<8||k===3?v*180/128:was+((v*180/128-was+900)%360)-180;}}ways.set(key,w);}return w;};
 // HELD: the best both arms can do in each held guard (elbow, palm, forearm; left, right). It holds once the way to it is over, and at once where a guard is called with the sword in its sheath.
 // A palm is told from the blade's flat side, and a blade with two edges may be held half turned: which of the two is seen when a way begins, by how both hands lie then
 let source=null,flip=0,drawn=9;const palmNow=s=>{if(s.steady&&s.w>.5)return s.psi/D;ys.scaleToRef(-1,ax);palmOut(s);const m=s.m;return Math.atan2((xs.x*(ax.y*m.z-ax.z*m.y)+xs.y*(ax.z*m.x-ax.x*m.z)+xs.z*(ax.x*m.y-ax.y*m.x))*s.g,xs.x*m.x+xs.y*m.y+xs.z*m.z)/D;},
  turnsTo=(id,l,r)=>{if(source===id)return;source=id;let same=0,half=0;sides.forEach((s,i)=>{if(!s)return;const p=i?r:l,n=palmNow(s),w=s.steady&&s.w>.5?1:.4;same+=w*Math.abs(wrap(p-n));half+=w*Math.abs(wrap(p+180-n));});flip=half<same?180:0;},turnsAs=(what,id,l,r)=>{if(what.half==null)turnsTo(id,l,r);else{source=id;flip=what.half;}};/* (sword-hold.js knows; without it the hands decide) */
 // what: {key,time,guard} of the movement that is on
 function guided(what,dt){for(const s of sides)if(s){s.gw=0;s.gd=0;}drawn=what?.tube?0:drawn+dt;const tagOf=k=>k.includes('vom_tag')?rig.trunk?.hung?'hung '+k:rig.trunk?.over?'over '+k:k:k,w=what?.key?wayOf(tagOf(what.key)):null,n=w?w.length/8:0,end=(n-1)/30;
  if(!w||!(what.time<end)){const h=what?.guard&&(w||!what.key||what.time>.72)?api.held[tagOf(what.guard)]:null;/* (a way that is not laid: as the pose before has it, until it is over) */if(!h){source=null;return;}turnsAs(what,'held '+what.guard,h[1],h[4]);sides.forEach((s,i)=>{if(s){i*=3;s.gw=i&&!what.key?smooth(0,spec.enter,drawn):1;s.gs=0;s.ge=h[i];s.gp=h[i+1]+flip;s.gt=h[i+2];}});return;}
  const line=(t,j)=>{const f=clamp(t*30,0,n-1.0001),i=f|0,u=f-i,at=r=>w[clamp(r,0,n-1)*8+j],p=at(i-1),q=at(i),r=at(i+1),v=at(i+2);return q+.5*((r-p)*u+(2*p-5*q+4*r-v)*u*u+(3*q-p-3*r+v)*u*u*u);},t=what.time+spec.laid[0];turnsAs(what,what.key,line(what.time,2),line(what.time,6));
  sides.forEach((s,i)=>{if(s){i*=4;s.gw=1;s.gs=line(t,i)-line(t-dt,i);s.ge=line(what.time,i+1);s.gp=line(what.time,i+2);s.gd=Math.abs(s.gp-line(what.time-dt,i+2));s.gp+=flip;s.gt=line(t,i+3);}});}
 // how far it is from where it is drawn to where it should be: the short way, but never over the top on the inside
 function elbowTo(s,to,want){side(s,to);if(want)round(b,to,want);m0.copyFrom(b);s.step=0;stands(s,to);let by=beside(b,m0,to);if(by>95||by<-95){mid(s,to);const p=beside(c,b,to),t=beside(c,m0,to);if(Math.abs(t-p)>180&&Math.abs(t-p)<265)by=t-p;}return by;}
 // ---- the arm as a chain with a hinge: for a wrist at W1 and the elbow swung by so much, how far the forearm is twisted between the way it folds and the hand (degrees, palm down +): along a and beside it (b)
 // all of it lies in one plane; the hinge's axis stands on that plane but for the angle an arm carries its forearm at
 const bar=V(),fw=V(),uw=V(),b0=V(),b2=V(),b1=V();
 const tri={k:0,v:0,m:0,n:0,s:0};
 // drawn: from where the elbow is drawn; else from where the pose before has it
 function open(s,W,La,Lf,drawn){W.subtractToRef(s.S,a);const l=unit(a),far=clamp(l,Math.abs(La-Lf)*1.02+1e-3,(La+Lf)*.9995);if(drawn)stands(s,a);else side(s,a);b0.copyFrom(b);const k=clamp((La*La+far*far-Lf*Lf)/(2*La*far),-1,1),v=Math.sqrt(1-k*k);tri.k=k;tri.v=v;tri.m=(far-k*La)/Lf;tri.n=v*La/Lf;
  const c=tri.k*tri.m-tri.v*tri.n,sb=tri.v*tri.m+tri.k*tri.n,q=s.carry*c*sb/(sb*sb+.03);tri.s=clamp(q,-.5,.5);
  s.fo0.rotateByQuaternionToRef(s.D1,s.al2);s.thumb0.rotateByQuaternionToRef(s.D1,s.th2);}
 function plane(swing){const r=swing*D,c=Math.cos(r),n=Math.sin(r),nx=a.y*b0.z-a.z*b0.y,ny=a.z*b0.x-a.x*b0.z,nz=a.x*b0.y-a.y*b0.x,g=Math.sqrt(1-tri.s*tri.s);b2.copyFromFloats(b0.x*c+nx*n,b0.y*c+ny*n,b0.z*c+nz*n);
  const N0=a.y*b2.z-a.z*b2.y,N1=a.z*b2.x-a.x*b2.z,N2=a.x*b2.y-a.y*b2.x,{k,v,m,n:w,s:h}=tri;uw.copyFromFloats(a.x*k+b2.x*v,a.y*k+b2.y*v,a.z*k+b2.z*v);fw.copyFromFloats(a.x*m-b2.x*w,a.y*m-b2.y*w,a.z*m-b2.z*w);
  bar.copyFromFloats((a.x*v-b2.x*k)*h+N0*g,(a.y*v-b2.y*k)*h+N1*g,(a.z*v-b2.z*k)*h+N2*g);}
 function twisted(s,swing){plane(swing);const f=fw,q=bar,A=s.al2,L=s.th2,X=f.y*q.z-f.z*q.y,Y=f.z*q.x-f.x*q.z,Z=f.x*q.y-f.y*q.x,k=A.x*f.x+A.y*f.y+A.z*f.z,wx=A.y*f.z-A.z*f.y,wy=A.z*f.x-A.x*f.z,wz=A.x*f.y-A.y*f.x,cx=wy*L.z-wz*L.y,cy=wz*L.x-wx*L.z,cz=wx*L.y-wy*L.x,j=1/Math.max(.02,1+k),lx=L.x+cx+(wy*cz-wz*cy)*j,ly=L.y+cy+(wz*cx-wx*cz)*j,lz=L.z+cz+(wx*cy-wy*cx)*j;
  return Math.atan2(f.x*(Y*lz-Z*ly)+f.y*(Z*lx-X*lz)+f.z*(X*ly-Y*lx),X*lx+Y*ly+Z*lz)/D*s.g;}
 // how far the elbow should swing: not at all while the forearm can do it; else to the side where the twist gets less, until it fits
 function wanted(s){const [most,step,pays]=spec.swing,T=spec.twist,beyond=t=>t>T?t-T:t<-T?-T-t:0,t0=twisted(s,0),x0=beyond(t0);s.info.twist=t0;if(!(x0>0))return 0;
  const up=beyond(twisted(s,step)),down=beyond(twisted(s,-step));let way=up<down?1:-1;if(s.used*way<-4&&x0>62)way=-way;// half way round both sides are as good: it stays on the one it is on
  let x=x0,at=0,p=way>0?up:down;for(;;){const gain=x-p;if(!(p>0)){const a=twisted(s,(at+step)*way),e=t0>0?T-a:a+T;return (at+step*x/(x+Math.max(0,e)))*way;}if(gain<pays*step*(at<s.want*way-1?.65:1))return at*way;/* (where it stands already it stays for less: or it goes to and fro with her breath) */at+=step;x=p;if(at>=most)return most*way;p=beyond(twisted(s,(at+step)*way));}}

 // and then out of her: as far as upper arm, elbow and forearm need to be clear of her trunk with all she wears, to the nearer side (open() has been asked from the pose before). Not up and inside
 const COST=F64(64),trunk=createTrunk({rig}),k1=V(),k2=V(),inside=(s,at)=>{plane(at);uw.scaleToRef(s.La,k1);k1.addInPlace(s.S);Vector3.LerpToRef(s.S,k1,.70,k2);let m=Math.max(trunk.at(k1,.044),trunk.at(k2,.040)-.008);for(const f of [.35,.70]){fw.scaleToRef(s.Lf*f,k2);k2.addInPlace(k1);m=Math.max(m,trunk.at(k2,.040-.008*f));}return m;};
 const costAt=(s,at0,x,free)=>{const d=Math.max(0,inside(s,at0+x)-free)*1000/s.k,t=Math.max(0,Math.abs(twisted(s,at0+x))-spec.twist),o=x-s.room;return d*d/60+t*t/110+x*x/2600+o*o/5200;};
 function clear(s){if(!trunk||!spec.room)return 0;const [free,step,most]=spec.room,at0=s.want*(s.w>.002?s.w:1),d0=inside(s,at0);if(!(d0>free)&&!(s.w>.5&&s.room))return 0;
  if(s.w>.5&&!s.trip.on){mid(s,a);const from=beside(c,b0,a)+at0;let lo=1e9,x0=0,was=0,up=0,dn=0;const all=COST;let n=0,k=0;for(let x=-most;x<=most;x+=step){const p=from+x,q=Math.abs(p-360*Math.round(p/360)),v=q>145?1e6:costAt(s,at0,x,free);all[n]=v;if(v<lo){lo=v;x0=x;k=n;}n++;}if(k>0&&k<n-1&&all[k-1]<1e5&&all[k+1]<1e5){was=all[k];up=all[k+1];dn=all[k-1];const h=up+dn-2*was;if(h>1e-6)x0+=step*clamp((dn-up)/(2*h),-.5,.5);}/* (it stays where it is until another place is clearly better: or it would go to and fro in a held guard) */const q0=from+s.room,q1=Math.abs(q0-360*Math.round(q0/360)),has=q1>150?1e6:costAt(s,at0,s.room,free);if(has<(quiet?lo*2+8:lo+Math.max(1.5,lo*.3)))return s.room;return Math.abs(x0)<1?0:x0;}
  if(!(d0>free))return 0;mid(s,a);const from=beside(c,b0,a)+at0;let best=0,cost=1e9;
  for(const g of [1,-1]){let was=d0,low=d0,at=0;for(let x=step;x<=most;x+=step){const place=from+g*x,p=Math.abs(place-360*Math.round(place/360));if(p>145)break;const v=inside(s,at0+g*x);if(v<=free){at=x-step+step*(was-free)/(was-v);low=0;break;}if(v<low-.003){low=v;at=x;}was=v;}
   const z=at*(s.room*g>4?.7:1)+low*9000;if(z<cost){cost=z;best=g*at;}}return best;}
 // a hand that holds nothing yet goes round her, not through her
 const round3=V(),shoved=(s,w)=>{const free=1-smooth(.5,.95,w);if(!trunk||!spec.room||!(free>0))return;for(let n=0;n<2;n++)for(const f of [0,1]){round3.copyFromFloats(72*s.g*f,-4*f,24*f).scaleInPlace(s.k/1000).rotateByQuaternionToRef(u,round3);round3.addInPlace(s.W1);const d=trunk.at(round3,.034)-spec.room[0]*1.5;if(d>0){trunk.out.scaleToRef(d*free,k1);s.W1.addInPlace(k1);}}};

 const soft=(x,L)=>{const f=.62*L,y=Math.abs(x);return y<=f?x:Math.sign(x)*(f+(L-f)*(1-Math.exp(-(y-f)/(L-f+1e-6))));};
 // how the grip slants in the palm and how the hand stands round it for a forearm along `fo`; W1: the wrist then. last: the hand's own turn D1 and the palm's touch-up too
 function choose(s,h,ks,k,other,last,arm){
  const G=spec,cos=clamp(dot(ax,fo),-1,1),sin=Math.sqrt(1-cos*cos),mm=k/1000/ks,room=(h.to-h.from)/mm;let roll=0;
  // fingers away from the forearm, thumb where it points: that says on which side of the grip the palm is. The borrowed hand says how far it rolls from there, as far as the wrist lets it
  if(sin>.02){Vector3.CrossToRef(fo,ax,nx);nx.scaleInPlace(s.g/sin);Vector3.CrossToRef(nx,s.m,d);roll=Math.atan2(dot(d,ax),dot(nx,s.m));roll*=1-smooth(95*D,178*D,Math.abs(roll));Vector3.CrossToRef(ax,nx,d);
   const to=dot(d,fo)>0?1:-1,sn=Math.max(sin,1e-3),hi=Math.asin(clamp(Math.sin(G.flex[2]*D)/sn,-1,1)),lo=Math.asin(clamp(Math.sin(G.flex[0]*D)/sn,-1,1)),mid=Math.asin(clamp(Math.sin(G.flex[1]*D)/sn,-1,1)),v=roll*to;roll=(mid+(v>mid?soft(v-mid,Math.max(.02,hi-mid)):soft(v-mid,Math.max(.02,mid-lo))))*to;}
  else{nx.copyFrom(s.m);Vector3.CrossToRef(ax,nx,d);}
  // or as it is laid beforehand
  if(s.gw>0){const v=-s.g*s.gp*D,cv=Math.cos(v),sv=Math.sin(v),x=xs.x*cv+(ax.y*xs.z-ax.z*xs.y)*sv,y=xs.y*cv+(ax.z*xs.x-ax.x*xs.z)*sv,z=xs.z*cv+(ax.x*xs.y-ax.y*xs.x)*sv;let by=Math.atan2(x*d.x+y*d.y+z*d.z,x*nx.x+y*nx.y+z*nx.z)-roll;by-=2*Math.PI*Math.round(by/(2*Math.PI));roll+=by*s.gw;}
  let cr=Math.cos(roll);const sr=Math.sin(roll);let mx=nx.x*cr+d.x*sr,my=nx.y*cr+d.y*sr,mz=nx.z*cr+d.z*sr;
  // from where it was last time (taken along by her back and the sword) only so far round the hilt
  if(s.steady){const r=s.mr,c=mx*r.x+my*r.y+mz*r.z,q=ax.x*(r.y*mz-r.z*my)+ax.y*(r.z*mx-r.x*mz)+ax.z*(r.x*my-r.y*mx),v=Math.atan2(q,c),was=r.x*nx.x+r.y*nx.y+r.z*nx.z,bent=Math.acos(clamp(cos*Math.sin(s.ll*D)+sin*Math.cos(s.ll*D)*was,-1,1))/D,most=clamp(G.round[0]+(bent-G.round[2])*G.round[3],G.round[0],G.round[1])*s.dt*D+s.gd*1.2*s.gw*D;/* (and as fast as the way goes that is laid for it) */if(v>most||v<-most){const w=v>0?most:-most,cw=Math.cos(w),sw=Math.sin(w),x=ax.y*r.z-ax.z*r.y,y=ax.z*r.x-ax.x*r.z,z=ax.x*r.y-ax.y*r.x;mx=r.x*cw+x*sw;my=r.y*cw+y*sw;mz=r.z*cw+z*sw;cr=mx*nx.x+my*nx.y+mz*nx.z;roll=Math.atan2(mx*d.x+my*d.y+mz*d.z,cr);}}
  // seen in the palm: how far the forearm comes from the thumb's side of square to the grip; wrist and slant share it
  const mu=Math.atan2(cos,sin*cr)/D,x=mu-G.lean-G.side[1],L=x>0?G.side[2]-G.side[1]:G.side[1]-G.side[0];let lean=clamp(mu-G.side[1]-L*Math.tanh(G.share*x/L),A0,A1);if(s.steady){const most=G.tilt*s.dt;lean=clamp(lean,s.ll-most-90*s.gw,s.ll+most+90*s.gw);}s.lean=lean;s.roll=roll/D;s.bend=mu-lean;const ca=Math.cos(lean*D),sa=Math.sin(lean*D);if(last)s.m1.copyFromFloats(mx,my,mz);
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
  if(arm){s.W1.subtractToRef(s.S,c);const l=c.lengthSquared(),lm=arm*arm*.981;/* (straighter than sixteen degrees an elbow goes nine times as far as the hand: it jerked as she breathed) */if(l>lm){const b1=dot(c,ys),q3=b1*b1-l+lm,by=clamp(q3>0?(b1>0?-b1+Math.sqrt(q3):-b1-Math.sqrt(q3)):-b1,Math.min(0,(up+3-p)*mm*ks),Math.max(0,(room-down-p)*mm*ks));s.at=p+by/ks/mm;s.y=h.from+s.at*mm;s.W1.x+=ys.x*by;s.W1.y+=ys.y*by;s.W1.z+=ys.z*by;if(last)s.fr.y=s.y;}}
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
 // What the pose before leaps in one picture (a hand that was at the sheath and is at the shoulder) is left behind and made good softly: place and turn of the hand, against her chest. A hand on the hilt goes with the hilt
 const fades=(x,v,k,dt)=>{const E=Math.exp(-k*dt);for(const n of ['x','y','z']){const m=(v[n]+k*x[n])*dt;v[n]=(v[n]-k*m)*E;x[n]=(x[n]+m)*E;}};
 function leaps(s,dt){const [far,turn,back]=spec.leap;Quaternion.InverseToRef(turnC,q);s.W.subtractToRef(s.S,c);c.rotateByQuaternionToRef(q,c);q.multiplyToRef(s.D0,r);
  if(s.seen&&dt>0){c.subtractToRef(s.wi,d);const l=d.length(),most=far*dt*s.k;if(l>most){s.wo.subtractInPlace(d.scaleInPlace(1-most/l));s.left=true;}
   Quaternion.InverseToRef(s.di,t);r.multiplyToRef(t,u2);if(u2.w<0)u2.scaleInPlace(-1);const n=Math.sqrt(u2.x*u2.x+u2.y*u2.y+u2.z*u2.z),w=2*Math.atan2(n,u2.w)/D,m=turn*dt;if(w>m&&n>1e-6){/* (turns are put one after the other, not added up: what is left behind may be half a turn, and added up the hand sprang by a hundred degrees when a guard was called out of the sheath) */const z=s.ro.length();if(z>1e-6){s.ro.scaleToRef(1/z,d);about(d,z/D,t);}else t.copyFromFloats(0,0,0,1);d.copyFromFloats(u2.x/n,u2.y/n,u2.z/n);about(d,m-w,q3);t.multiplyToRef(q3,u3);if(u3.w<0)u3.scaleInPlace(-1);const l=Math.sqrt(u3.x*u3.x+u3.y*u3.y+u3.z*u3.z);if(l<1e-7)s.ro.setAll(0);else{const v=2*Math.atan2(l,u3.w)/l;s.ro.copyFromFloats(u3.x*v,u3.y*v,u3.z*v);}s.left=true;}
   if(s.left){fades(s.wo,s.wv,back,dt);fades(s.ro,s.rv,back,dt);if(s.wo.lengthSquared()<1e-8&&s.ro.lengthSquared()<1e-6){s.left=false;s.wo.setAll(0);s.ro.setAll(0);s.wv.setAll(0);s.rv.setAll(0);}}}
  else{s.wo.setAll(0);s.ro.setAll(0);s.wv.setAll(0);s.rv.setAll(0);s.left=false;}
  s.wi.copyFrom(c);s.di.copyFrom(r);
  if(s.left){c.addInPlace(s.wo).rotateByQuaternionToRef(turnC,c);s.S.addToRef(c,s.W);const z=s.ro.length();if(z>1e-6){s.ro.scaleToRef(1/z,d);about(d,z/D,t);t.multiplyToRef(r,u2);turnC.multiplyToRef(u2,s.D0);s.D0.normalize();}}}
 const palmOut=s=>{// the palm's way out as it is now, square to the grip
  c.copyFromFloats(0,0,1).rotateByQuaternionToRef(s.D0,c);const n=dot(c,ax);s.m.copyFromFloats(c.x-ax.x*n,c.y-ax.y*n,c.z-ax.z*n);if(s.m.lengthSquared()<1e-6)s.m.copyFromFloats(ax.y,ax.z,ax.x);s.m.normalize();};
 // a palm that lies on the grip though nobody told it to: 0..1; `rests`: where along it
 const palmAt=V(),resting=(s,h,ks,k)=>{palmAt.copyFromFloats(72*s.g,-4,24).scaleInPlace(k/1000).rotateByQuaternionToRef(s.D0,palmAt);palmAt.addInPlace(s.W).subtractInPlace(o);const y=dot(palmAt,ys),f=Math.sqrt(Math.max(0,palmAt.lengthSquared()-y*y))/k*1000,p=(y/ks-h.from)/(k/1000/ks),room=(h.to-h.from)/(k/1000/ks);if(f>spec.rests[1]||p<-10||p>room+10)return 0;s.rests=clamp(p,1,room);return (1-smooth(spec.rests[0],spec.rests[1],f))*smooth(-10,8,p)*(1-smooth(room-8,room+10,p));};
 // this picture's step of the elbow, for a line `to`: towards where it should be; not where an arm is so straight that its elbow says nothing
 const steps=(s,to,want,dt)=>{s.E.subtractToRef(s.S,c);s.W.subtractToRef(s.E,d);unit(c);unit(d);const bent=Math.acos(clamp(dot(c,d),-1,1))/D,by=elbowTo(s,to,want),hold=Math.max(spec.slack[2],smooth(spec.slack[0],spec.slack[1],bent),smooth(68,80,Math.abs(s.asked)))*(.25+.75*smooth(1.5,8,Math.abs(by)));/* (the last few degrees slowly: a held elbow lies still while she breathes) */
  // (how fast the arm's line itself goes, and went just now: where it leaps, the middle it is told from leaps too, and only the swing laid for it counts)
  s.fast=Math.max(Math.acos(clamp(dot(s.as,to),-1,1))/D/(dt*60||1),s.fast*Math.exp(-dt*22));
  if(!(s.gw>0&&dt>0))return goes(s.vs,by,dt,quiet&&s.w>.98?spec.quiet:spec.elbow,hold);
  const [w,top]=spec.elbow,k=1-Math.exp(-dt*w);mid(s,to);let off=s.ge-beside(c,b,to)-s.gs;off-=360*Math.round(off/360);const most=Math.max(quiet?spec.quiet[1]:top,Math.abs(s.gs)/dt*1.1+200),v=clamp((s.gs*s.gw+(by*hold*(1-s.gw)+off*(1-smooth(5,14,s.fast))*s.gw)*k)/dt,-most,most);s.vs.v=v;return v*dt;};
 // A wrist past its limit is brought back to it: the hand turned the least that does it, round its palm if that lies on the hilt (then the wrist goes a little, and is asked again)
 const bendsBack=(s,La,Lf,held)=>{const G=spec.bends,sa=Math.sin(G[0]*D),ca=Math.cos(G[0]*D);
  for(let n=0;n<(held?5:1);n++){open(s,s.W1,La,Lf,true);plane(0);Quaternion.InverseToRef(s.D1,q);fw.rotateByQuaternionToRef(q,d);const x=dot(d,s.ha0),y=dot(d,s.ht0),z=dot(d,s.hp0),m=Math.sin(G[1]*D);if(x>=ca-1e-4&&y<=m+1e-3&&y>=-m-1e-3){
    // (and no forearm on the hilt is wrung farther than it goes: for a picture or two the hilt then lies aslant in the fist, as above)
    if(!held)return;const T=twisted(s,0),L=G[2];let to=T>150||T<-150?(s.asked<0?-L:L):clamp(T,-L,L);/* (and from the one end of its turn to the other it goes back through the middle, as fast as a hand) */if(s.seen&&s.dt>0&&s.was){const m=spec.turns*1.2*s.dt;to=clamp(to,s.asked-m,s.asked+m);}const by=wrap(to-T);if(by<.1&&by>-.1)return;s.P.subtractToRef(s.W1,c);about(fw,by*s.g,t);t.multiplyToRef(s.D1,r);s.D1.copyFrom(r).normalize();u.copyFrom(s.D1);c.rotateByQuaternionToRef(t,c);s.P.subtractToRef(c,s.W1);continue;}
   const ty=clamp(y,-m,m),room=Math.sqrt(Math.max(0,sa*sa-ty*ty)),tz=x<=0?Math.sign(z||1)*room:clamp(z,-room,room),tx=Math.sqrt(Math.max(0,1-ty*ty-tz*tz));e1.copyFromFloats(s.ha0.x*tx+s.ht0.x*ty+s.hp0.x*tz,s.ha0.y*tx+s.ht0.y*ty+s.hp0.y*tz,s.ha0.z*tx+s.ht0.z*ty+s.hp0.z*tz).rotateByQuaternionToRef(s.D1,e1);
   if(held){s.P.subtractToRef(s.W1,c);c.rotateByQuaternionToRef(q,c);}Quaternion.FromUnitVectorsToRef(e1,fw,t);t.multiplyToRef(s.D1,r);s.D1.copyFrom(r).normalize();u.copyFrom(s.D1);if(held){c.rotateByQuaternionToRef(s.D1,c);s.P.subtractToRef(c,s.W1);}}};
 // ---- on its way: from where hand and elbow were drawn last (seen from her chest: trip.W, D, f; f: the elbow's place from the middle of where one can stand) to where they should be NOW, in an arc round her trunk
 const AX=.03,ring=(v,o)=>{o.copyFromFloats(Math.atan2(v.x,v.z-AX),v.y,Math.hypot(v.x,v.z-AX));return o;},t1=V(),t2=V(),t3=V(),qa1=Q(),chestAt=V();
 const seenFrom=(x,out)=>{x.subtractToRef(chestAt,out);Quaternion.InverseToRef(turnC,qa1);return out.rotateByQuaternionToRef(qa1,out);};
 function sets(s,to,free=0){const T=s.trip,[far,mean,lo,hi]=spec.trip;seenFrom(to,t1);ring(t1,t2);ring(s.lw,t3);const l=Math.hypot((t2.x-t3.x)*(t2.z+t3.z)/2,t2.y-t3.y,t2.z-t3.z)/s.k;T.home=false;if(l<far&&free<2)return false;T.on=true;T.t=0;T.k=0;T.T=free?clamp(l/mean*1.4,free>1?.22:.28,.36):clamp(l/mean,lo,hi);/* (home it has time) */T.W.copyFrom(s.lw);T.v.copyFrom(s.lv);T.R.copyFrom(s.lr);T.f=s.lf;T.o=0;return true;}
 // W1 and u are where the hand should be; they become where it is now
 function trips(s,dt){const T=s.trip;T.t+=dt;const x=clamp(T.t/T.T,0,1),k=T.k=x*x*x*(10-15*x+6*x*x),tau=spec.trip[4],m=tau*(1-Math.exp(-T.t/tau));t3.copyFromFloats(T.W.x+T.v.x*m,T.W.y+T.v.y*m,T.W.z+T.v.z*m);ring(t3,t1);seenFrom(s.W1,t3);ring(t3,t2);
  const an=t1.x+(t2.x-t1.x)*k,ra=t1.z+(t2.z-t1.z)*k;t3.copyFromFloats(Math.sin(an)*ra,t1.y+(t2.y-t1.y)*k,Math.cos(an)*ra+AX).rotateByQuaternionToRef(turnC,t3);t3.addToRef(chestAt,s.W1);s.W1.subtractToRef(s.S,t3);{const l=t3.length(),L=(s.La+s.Lf)*.965;const N=(s.La+s.Lf)*(.31+.14*Math.sin(Math.PI*x));if(l>L||l<N&&l>1e-4){t3.scaleInPlace((l>L?L:N)/l);s.S.addToRef(t3,s.W1);}}if(x>=1)T.on=false;return k;}
 const armAt=(s,La,Lf,f)=>{s.W1.subtractToRef(s.S,a);unit(a);mid(s,a);round(c,a,f);s.as.copyFrom(a);s.ps.copyFrom(c);s.step=0;open(s,s.W1,La,Lf,true);},foreFrame=o=>{plane(0);Vector3.CrossToRef(fw,bar,c);c.normalize();basis(fw,c,o);return o;};
 // what hand and forearm are to each other where the hand should be
 const ends=(s,La,Lf,to)=>{armAt(s,La,Lf,to);foreFrame(qa1);Quaternion.InverseToRef(qa1,qa1);qa1.multiplyToRef(u,s.trip.R1);s.trip.R1.normalize();};
 // where the elbow should be at the end of it (from the middle), and from that where it stands now: clear of her
 function rounds(s,La,Lf,to,k,dt){const T=s.trip,w0=s.want;s.W1.subtractToRef(s.S,a);unit(a);let f=T.f+(to-T.f)*k;const lay=x=>armAt(s,La,Lf,x);lay(f);s.want=0;s.room=T.o;const w=s.w,most=spec.trip[5]*dt;s.w=1;const o=clear(s)-T.o;s.w=w;s.want=w0;T.o+=clamp(o,-most*.7,most*.7);f=clamp(f+T.o,s.lf-most,s.lf+most);lay(f);foreFrame(qa1);Quaternion.SlerpToRef(T.R,T.R1,k,r);qa1.multiplyToRef(r,u);u.normalize();}
 // The arm to the wrist at W1, the hand turned as `u` (from its bind pose): the elbow where it stands now, the upper arm with it (an elbow is a hinge), the forearm half of what the hand turns more about it
 function settle(s,dt,w){const La=s.La,Lf=s.Lf,go=dt>0;if(w<.95)shoved(s,w);s.D1.copyFrom(u);s.W1.subtractToRef(s.S,a);unit(a);
  if(!s.seen||!go){if(!(w>0)){side(s,a);s.as.copyFrom(a);s.ps.copyFrom(b);s.step=0;}}else if(!(w>.002))s.step=steps(s,a,s.want+s.room,dt);
  bendsBack(s,La,Lf,w>.98);s.W1.subtractToRef(s.S,a);unit(a);
  open(s,s.W1,La,Lf,true);const turned=twisted(s,0),was=s.seen;Quaternion.InverseToRef(turnC,q);a.rotateByQuaternionToRef(q,s.along);b0.rotateByQuaternionToRef(q,s.pole);
  basis(uw,bar,q);q.multiplyToRef(s.fold,s.qa);s.qa.normalize();Vector3.CrossToRef(fw,bar,c);c.normalize();basis(fw,c,q);q.multiplyToRef(s.fold2,s.qf);s.qf.normalize();
  // (the same turn can be said two ways, T or T less a whole turn: it stays on the one it was on until the other is clearly nearer to what a forearm does, thumb 80 degrees to either side of the fold)
  let T=turned;if(was){while(T-s.asked>180)T-=360;while(T-s.asked<-180)T+=360;if(w>.002){if(T>205)T-=360;else if(T<-205)T+=360;}}
  if(!(w>.002)){let to=clamp(T,Math.max(-spec.free[0],s.rest0-79),Math.min(spec.free[0],s.rest0+79));if(was&&go){const m=spec.free[1]*dt;to=clamp(to,s.asked-m,s.asked+m);}if(to!==T){about(fw,(to-T)*s.g,t);t.multiplyToRef(u,r);u.copyFrom(r).normalize();T=to;}
   // (where its elbow should be for the next picture)
   m0.copyFrom(b0);open(s,s.W1,La,Lf,false);s.used=beside(b0,m0,a);s.want=wanted(s);s.room=clear(s);open(s,s.W1,La,Lf,true);plane(0);}
  else if((s.trip.k>0||s.loose||w<.98)&&was&&go){/* (also a hand that is only just coming to the hilt: what its forearm was held to while it held nothing must not fall away in one picture: 103 degrees when a guard was called out of the sheath, 84 in every draw) */const room=spec.free[0]+92*smooth(.6,1,w),m=(s.trip.k>0||s.loose?2400:1400+1000*smooth(.3,.7,w))*dt;let to=clamp(T,-room,room);if(room<179)to=clamp(to,s.asked-m,s.asked+m);if(to!==T){about(fw,(to-T)*s.g,t);t.multiplyToRef(u,r);u.copyFrom(r).normalize();T=to;}}
  s.asked=T;const ask=T-s.rest0,to=clamp(ask*.5,-75,75);if(!was||!go)s.tau=to;else s.tau+=goes(s.vt,to+(s.gt-to)*s.gw-s.tau,dt,spec.fore);
  about(fw,s.tau*s.g,t);t.multiplyToRef(s.qf,r);s.qf.copyFrom(r).normalize();s.info.tau=s.tau;s.info.ask=ask;
  seenFrom(s.W1,t1);if(was&&go){t1.subtractToRef(s.lw,s.lv);s.lv.scaleInPlace(1/dt);const l=s.lv.length();if(l>1.5)s.lv.scaleInPlace(1.5/l);}else s.lv.setAll(0);s.lw.copyFrom(t1);foreFrame(q);Quaternion.InverseToRef(q,q);q.multiplyToRef(u,s.lr);s.lr.normalize();s.W1.subtractToRef(s.S,a);unit(a);stands(s,a);b1.copyFrom(b);mid(s,a);s.lf=beside(c,b1,a);if(go&&!(w>0)&&!s.trip.on&&bare&&s.lv.lengthSquared()<.02){if((s.home.t+=dt)>.25){s.home.on=true;s.home.W.copyFrom(s.lw);s.home.R.copyFrom(s.lr);s.home.f=s.lf;}}else s.home.t=0;
  u.multiplyToRef(s.H.restQ,s.qh);put(s.A,s.q0,s.qa);put(s.F,s.qa,s.qf);put(s.H,s.qf,s.qh);s.seen=true;}
 let raised=1,lets=false,bare=false,quiet=false;
 const api={sides,spec,touch:true,held:HELD??{},rest(){raised=1;lets=false;for(const s of sides)if(s){s.w=s.u=s.t=s.at=s.rests=s.used=s.want=s.room=s.step=s.tau=0;s.left=false;s.told0=s.trip.on=s.trip.home=s.wrung=false;s.trip.k=0;s.vs.v=s.vt.v=0;s.way=1;s.held=s.steady=s.lag=s.was=s.lies=s.seen=false;}},get calm(){return Math.sqrt(CALM);},set calm(v){CALM=v*v;},
  // where the sword would have to be moved for the grip to lie in hand i as that hand is now: for a sword that follows the hand (sword-hold.js). Nothing is turned or written.
  offer(i,sword,scale,out){const s=sides[i],h=s&&sword&&readHilt(sword);if(!h)return null;const ks=lay2(sword),k=scale;for(const x of back)x.computeWorldMatrix(true);read(s);ys.scaleToRef(-1,ax);const way=s.way,rests=s.rests,steady=s.steady;s.way=1;s.rests=0;s.steady=false;palmOut(s);s.W.subtractToRef(s.E,fo);fo.normalize();choose(s,h,ks,k,null,true,0);s.way=way;s.rests=rests;s.steady=steady;return s.W.subtractToRef(s.W1,out);},
  // The very last word, after whatever laid a hand elsewhere since update() (her palm on the scabbard: sheath-rest.js): no wrist bends farther and no forearm is turned farther than they go. Only the hand is turned
  last(scale=1,dt=0){for(const s of sides){if(!s||!s.seen)continue;read(s);s.k=scale;const La=s.La,Lf=s.Lf,G=spec.bends;s.D1.copyFrom(s.D0);let moved=false;for(let n=0;n<2;n++){s.W.subtractToRef(s.E,fw);fw.scaleInPlace(1/(fw.length()||1));Quaternion.InverseToRef(s.D1,q);fw.rotateByQuaternionToRef(q,d);const x=dot(d,s.ha0),y=dot(d,s.ht0),z=dot(d,s.hp0),m=Math.sin(G[1]*D),ca=Math.cos(G[0]*D),sa=Math.sin(G[0]*D);
     if(!(x>=ca-2e-3&&y<=m+4e-3&&y>=-m-4e-3)){const ty=clamp(y,-m,m),room=Math.sqrt(Math.max(0,sa*sa-ty*ty)),tz=x<=0?Math.sign(z||1)*room:clamp(z,-room,room),tx=Math.sqrt(Math.max(0,1-ty*ty-tz*tz));e1.copyFromFloats(s.ha0.x*tx+s.ht0.x*ty+s.hp0.x*tz,s.ha0.y*tx+s.ht0.y*ty+s.hp0.y*tz,s.ha0.z*tx+s.ht0.z*ty+s.hp0.z*tz).rotateByQuaternionToRef(s.D1,e1);Quaternion.FromUnitVectorsToRef(e1,fw,t);t.multiplyToRef(s.D1,r);s.D1.copyFrom(r).normalize();moved=true;}
     keepV.copyFrom(fw);open(s,s.W,La,Lf,false);const T=twisted(s,0),L=G[2]+3,mt=spec.turns*1.2*dt;let to=T>150||T<-150?(s.turned<0?-L:L):clamp(T,-L,L);if(n===0&&dt>0&&(s.wrung||to!==T))to=clamp(to,s.turned-mt,s.turned+mt);const by=wrap(to-T);if(n===0){s.wrung=by>1||by<-1;s.turned=to;}if(by<-.5||by>.5){about(keepV,by*s.g,t);t.multiplyToRef(s.D1,r);s.D1.copyFrom(r).normalize();moved=true;}else break;}
    if(moved){s.D1.multiplyToRef(s.H.restQ,s.qh);put(s.H,s.qf,s.qh);}
    // where somebody else has laid it: from there it goes on
    seenFrom(s.W,t1);if(Vector3.DistanceSquared(t1,s.lw)>4e-6*scale*scale){s.lw.copyFrom(t1);open(s,s.W,La,Lf,false);b1.copyFrom(b0);foreFrame(q);Quaternion.InverseToRef(q,q);q.multiplyToRef(s.D1,s.lr);s.lr.normalize();s.asked=twisted(s,0);Quaternion.InverseToRef(turnC,q);a.rotateByQuaternionToRef(q,s.along);b1.rotateByQuaternionToRef(q,s.pole);mid(s,a);s.lf=beside(c,b1,a);}}},
  // holds: how far each hand is meant to be on the hilt, 0..1. Every arm goes through here, also one whose hand holds nothing. what: {key,time}, the cut, thrust or change of guard that is on
  update(dt,sword,holds,scale=1,what=null){
   // (a guard is let go of: the game still leads both hands down with the sword, through her; her left hand goes home then, the right one takes the sword down)
   bare=!!what?.bare;quiet=!!what&&what.raised>.99&&what.time>1;if(what&&dt>0){const v=what.raised??1;if(v>raised+1e-4||v>.995)lets=false;else if(v<raised-1e-4)lets=true;raised=v;}
   const h=sword&&readHilt(sword),go=dt>0,k=scale,ks=h?lay2(sword):1;let first=null;for(const x of back)x.computeWorldMatrix(true);
   if(chest){chest.node.absoluteRotationQuaternion.multiplyToRef(unchest,turnC);chestAt.copyFrom(chest.node.getAbsolutePosition());trunk?.see(k);}guided(h?what:null,dt);
   // the right hand first: the left one finds what is left of the grip
   for(let n=1;n>=0;n--){const s=sides[n];if(!s)continue;let hold=h&&(n||!lets&&!(what?.tube&&what.guard))?clamp(+holds[n]||0,0,1):0,told=hold>.5;read(s);s.k=k;leaps(s,dt);
    // where the elbow and the line of this arm were drawn last, taken along by her chest
    if(s.seen){s.pole.rotateByQuaternionToRef(turnC,s.ps);s.along.rotateByQuaternionToRef(turnC,s.as);}
    const nothing=()=>{s.gw=0;s.w=s.u=s.t=0;s.rests=0;s.was=s.lag=s.held=s.lies=false;s.W1.copyFrom(s.W);u.copyFrom(s.D0);settle(s,dt,0);};
    if(!h||!told&&n&&!(s.u>0)&&!(s.w>.002)&&!s.trip.on){nothing();s.told0=told;s.trip.on=false;continue;}
    if(told&&!n&&what?.N)what.N.palm=0;/* (it lets go of the scabbard) */
    if(told){s.rests=0;s.way=1;}else if(!n&&!lets&&!s.trip.home){const was=s.rests;s.rests=0;const l=resting(s,h,ks,k);if(l>0){hold=l;if(!was||s.w<.05){c.copyFromFloats(0,1,0).rotateByQuaternionToRef(s.D0,c);s.way=dot(c,ys)>0?-1:1;}}else s.rests=was;}
    if(go&&s.seen&&!n&&!told&&s.told0&&!(hold>0)&&(s.w>.5||s.trip.on)){const h=!n&&lets&&s.home.on;if(h){s.home.W.rotateByQuaternionToRef(turnC,c);c.addInPlace(chestAt);}if(!sets(s,h?c:s.W,1))s.trip.on=false;else s.trip.home=h;}
    s.loose=!told&&!(hold>0);
    if(!(hold>0)&&!(s.u>0)&&!(s.w>.002)&&!s.trip.on){nothing();s.told0=told;continue;}s.t=told?s.t+dt:0;ys.scaleToRef(-s.way,ax);palmOut(s);
    // the palm's way out as it was, taken along: first by her back, then by the way the grip has turned
    s.dt=go?dt:0;s.gw*=told?(s.trip.on?1:s.w):0;if(s.steady){s.al.rotateByQuaternionToRef(s.q0,a);s.ml.rotateByQuaternionToRef(s.q0,b);const n=dot(a,ax);if(n<-.94||s.way!==s.way0||!(s.w>.5))s.steady=false;else{Quaternion.FromUnitVectorsToRef(a,ax,t);b.rotateByQuaternionToRef(t,s.mr);const v=dot(s.mr,ax);s.mr.x-=ax.x*v;s.mr.y-=ax.y*v;s.mr.z-=ax.z*v;s.mr.normalize();}}
    // first forearm and hand as one bone to the palm's place on the grip; then hand and forearm ask each other, half way each time, or they chase one another
    const La=s.La,Lf=s.Lf,y=(h.from+(s.at||(n?48:140))*k/1000/ks)*ks,fresh=!s.seen||!go;e.copyFromFloats(o.x+ys.x*y,o.y+ys.y*y,o.z+ys.z*y);if(!s.steady&&s.w<.05)s.want=0;
    e.subtractToRef(s.S,a);unit(a);if(fresh){if(s.gw>.5){mid(s,a);round(c,a,s.ge);b.copyFrom(c);}else{side(s,a);if(s.want)round(b,a,s.want);}s.as.copyFrom(a);s.ps.copyFrom(b);}s.step=0;
    for(let turns=fresh?2:1;turns>0;turns--){reach(s,e,La,Lf+.078*k);e.subtractToRef(s.E1,fo);fo.normalize();
     // (the elbow's step belongs to the line to the wrist: as soon as that is known)
     for(let p=0;p<4;p++){choose(s,h,ks,k,first,p===3,La+Lf);if(p===1&&!fresh){s.W1.subtractToRef(s.S,a);unit(a);s.step=steps(s,a,s.want*s.w+s.room,dt);}reach(s,s.W1,La,Lf);if(p<3){s.W1.subtractToRef(s.E1,e1);e1.normalize();const v=p?.6:.75;fo.scaleInPlace(1-v);fo.x+=e1.x*v;fo.y+=e1.y*v;fo.z+=e1.z*v;fo.normalize();}}
     // how far the elbow should be from where the pose before has it, for this hand (it goes there from the next picture on; at once where nothing was before)
     open(s,s.W1,La,Lf,true);m0.copyFrom(b0);open(s,s.W1,La,Lf,false);s.used=beside(b0,m0,a);s.want=wanted(s);s.room=clear(s);if(turns>1&&!(s.gw>.5)){s.as.copyFrom(a);s.ps.copyFrom(b0);round(s.ps,a,s.want+s.room);}}
    Quaternion.InverseToRef(s.q0,q);ax.rotateByQuaternionToRef(q,s.al);s.m1.rotateByQuaternionToRef(q,s.ml);s.ll=s.lean;s.way0=s.way;s.steady=true;s.info.swing=s.used;s.info.want=s.want;
    // is the hand there yet?
    Quaternion.InverseToRef(s.D0,q);s.D1.multiplyToRef(q,t);const turn=2*Math.acos(Math.min(1,Math.abs(t.w)))/D,away=Vector3.Distance(s.W,s.W1)/k*1000,there=told?Math.max((1-smooth(spec.near[0],spec.near[1],away))*(1-smooth(spec.turn[0],spec.turn[1],turn)),smooth(spec.late[0],spec.late[1],s.t)):hold;
    s.w=go?s.w+(there-s.w)*(1-Math.exp(-dt*spec.follow)):there;if(there>.999&&s.w>.985&&!s.lag)s.w=1;s.u=clamp(s.u+(hold>.5&&s.w>.55?dt/spec.close:-dt/spec.open),told?.45:0,1);
    const f=s.info;f.away=away;f.turn=turn;f.lean=s.lean;f.side=s.bend;f.roll=s.roll;f.at=s.at;f.short=s.short;f.way=s.way;
    if(go&&s.seen&&told&&!s.told0&&!n){if(!sets(s,s.W1))s.trip.on=false;}s.told0=told;
    if(s.trip.on){let to;if(told){s.W1.subtractToRef(s.S,a);unit(a);if(s.gw>.5)to=s.ge;else{side(s,a);b1.copyFrom(b);mid(s,a);to=beside(c,b1,a)+s.want+s.room;}u.copyFrom(s.D1);}
     else if(s.trip.home){const H=s.home;H.W.rotateByQuaternionToRef(turnC,s.W1);s.W1.addInPlace(chestAt);to=H.f;}
     else{s.W1.copyFrom(s.W);s.D1.copyFrom(s.D0);u.copyFrom(s.D0);open(s,s.W1,La,Lf,false);b1.copyFrom(b0);const w=s.w;s.w=1;s.want=wanted(s);s.room=clear(s);s.w=w;mid(s,a);to=beside(c,b1,a)+s.want+s.room;}
     to=wrap(to);if(s.trip.home)s.trip.R1.copyFrom(s.home.R);else ends(s,La,Lf,to);const v=trips(s,dt);s.w=told?v:1-v;shoved(s,s.w);rounds(s,La,Lf,to,v,dt);s.lag=false;Quaternion.InverseToRef(s.q0,q);q.multiplyToRef(u,s.ul);s.was=true;settle(s,dt,clamp(s.w,.0021,.94));if(!s.trip.on){s.trip.k=0;s.w=told?1:0;if(s.trip.home)sets(s,s.W,2);}first=s;}
    else if(s.w>.002){const w=s.w;if(w<1){Quaternion.SlerpToRef(s.D0,s.D1,w,u);Vector3.LerpToRef(s.W,s.W1,w,c);s.W1.copyFrom(c);
      // on its way it turns no faster than a hand
      if(go){if(s.was)s.q0.multiplyToRef(s.ul,q);else q.copyFrom(s.D0);const n=2*Math.acos(Math.min(1,Math.abs(q.x*u.x+q.y*u.y+q.z*u.z+q.w*u.w)))/D,most=spec.turns*dt;s.lag=n>most;if(s.lag){Quaternion.SlerpToRef(q,u,most/n,r);u.copyFrom(r).normalize();}}}else{u.copyFrom(s.D1);s.lag=false;}
     Quaternion.InverseToRef(s.q0,q);q.multiplyToRef(u,s.ul);s.was=true;settle(s,dt,w);
    }else{s.was=s.lag=false;s.W1.copyFrom(s.W);u.copyFrom(s.D0);settle(s,dt,0);}first=s;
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
