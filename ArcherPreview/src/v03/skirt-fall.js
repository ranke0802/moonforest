// The skirt while she gets on and off the horse (user 2026-12-26: "엘레나 치마 말 탔을때 예전에 잘 만들어놨는데 왜 다시 말 뚫고 들어감?", "자연스럽게 치마 말려올라가며 허벅지
// 보여도 됨"). On her feet the strips of skirt-legs.js have it, in the saddle it lies as it was once let fall there (ride-skirt.bin). In between the one shape was drawn over
// into the other in straight lines, and halfway the horse's croup and her knees came out through the cloth. Here, for that second and a half only, it really falls: a coarse
// cloth of COLUMNS by ROWS knots hangs from her waist, is as long as it was cut, slides over the horse (data/horse-round.js), the saddle, her own legs and whoever sits before
// her, and is drawn to where the fine skirt lies in the saddle as she comes to sit. The fine skirt's corners each keep their place in that net and how far they lie off it.
//
// Everything is worked out in the saddle's own metres; the horse stands still meanwhile. Nothing is allocated per frame; it costs nothing before and after.
import {HORSE_ROUND} from './data/horse-round.js';

export const FALL=Object.freeze({
 columns:40,rows:12,top:.965,hem:.296,middle:Object.freeze([-.0032,-.0161]),
 rate:110,most:4,rounds:3,fastest:.045,weight:9.8,keeps:.965,rubs:.35,
 // metres kept between the net and what it lies on (the cloth has two layers, the inner one a finger's breadth in)
 off:.032,thigh:.092,knee:.074,ankle:.060,
 // how a second one's back, hips and thighs are: thick from their joints
 back:.17,lap:.115,
 // the leathers and the irons at the saddle's sides (riding-saddle.js), which its outline leaves out: from, to, thickness; the cloth stays outside them
 irons:Object.freeze([[.29,-.07,.055,.413,-.255,.150,.035,.045],[.415,-.30,.166,.415,-.375,.166,.080,.080]]),
});
const clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};

let round=null;
// The horse's outline as numbers: how far out it is on ring i, side k.
function outline(){
 if(round)return round;const text=globalThis.atob?globalThis.atob(HORSE_ROUND.data):'',n=HORSE_ROUND.rings*HORSE_ROUND.sides,out=new Float32Array(n);for(let i=0;i<n;i++)out[i]=text.charCodeAt(i)*HORSE_ROUND.unit;return round=out;
}
/** Into `way`: which way is out of the horse for a point, and [3] how deep it stands in it (metres; below nothing: outside). A number handed back would be a new one on the heap each time. */
export function inHorse(x,y,z,way){
 const {y:mid,z:first,step,rings,sides}=HORSE_ROUND,R=outline(),f=(z-first)/step;if(!(f>=0)||f>=rings-1){way[3]=-1;return;}
 const i=f|0,u=f-i,dy=y-mid,r=Math.sqrt(x*x+dy*dy);if(r<1e-6){way[0]=way[2]=0;way[1]=1;way[3]=.3;return;}
 const turn=(Math.atan2(x,dy)/(2*Math.PI)+.5)*sides,k0=turn|0,v=turn-k0,k=k0%sides,l=(k+1)%sides,a=R[i*sides+k],b=R[i*sides+l],c=R[(i+1)*sides+k],d=R[(i+1)*sides+l],ring=a+(b-a)*v,next=c+(d-c)*v,far=ring+(next-ring)*u;
 // where a ring is hollow (between the legs) nothing holds the cloth
 if(!(far>.06)){way[3]=-1;return;}
 way[0]=x/r;way[1]=dy/r;way[2]=0;way[3]=far-r;
}

// mesh: the body; data: readRideCloth(). hang, turned: its corners and normals as cut (Float32, xyz); normals are written as `N` is made (full: how long one is there).
// legs: per rod of hers its two ends as she stands (bind) [x,y,z,x,y,z]: which side of a leg each knot belongs to is known from there, so cloth that the horse
// presses against a leg is never let through to the other side of it.
export function createSkirtFall(mesh,data,{hang,turned,legs=[]}){
 const S=FALL,M=S.columns,R=S.rows,K=M*R,joints=mesh.getVerticesData('matricesIndices'),weights=mesh.getVerticesData('matricesWeights'),bones=mesh.skeleton?.bones;if(!joints||!weights||!bones)return null;
 const plain=bones.map(bone=>bone.name.replace('mixamorig:','')),hips=plain.indexOf('Hips');if(hips<0)return null;
 const tri=mesh.getIndices(),shown=new Uint8Array(data.total);for(let i=0;i<tri.length-data.floor;i++)shown[tri[i]]=1;
 // Corners that are cloth of the skirt; what hangs on it (a bag) and what is seen by nobody go on as before.
 const soft=plain.map(name=>/^(cloth_sk|Hips|Spine|cloth_tie)/.test(name)),cloth=[],rest=[];for(let n=0;n<data.count;n++){const i=data.index[n];let own=0;for(let k=0;k<4;k++)if(soft[joints[i*4+k]])own+=weights[i*4+k];(own>.7&&shown[i]?cloth:rest).push(n);}
 const P=(i,k)=>hang[i*3+k],round1=i=>{const a=Math.atan2(P(i,0)-S.middle[0],P(i,2)-S.middle[1])/(2*Math.PI)*M;return (a+M)%M;},down=i=>(S.top-P(i,1))/(S.top-S.hem)*(R-1);
 // Mesh by mesh of the net, so that one is worked out once for all its corners (write).
 {const key=new Int32Array(data.count);for(const n of cloth){const i=data.index[n];key[n]=Math.floor(down(i))*M+Math.floor(round1(i));}cloth.sort((m,n)=>key[m]-key[n]||m-n);}
 // ---- the net: as she stands, and as it lies in each seat ----
 const stand=new Float32Array(K*3),lies={},near=new Uint32Array(K);
 {
  const seats=Object.keys(data.seats),moves=seats.map(seat=>data.seats[seat].move),sum=new Float64Array(K*(2+3*seats.length)),row=2+3*seats.length;
  for(const n of cloth){const i=data.index[n],a=round1(i),b=down(i),r=Math.hypot(P(i,0)-S.middle[0],P(i,2)-S.middle[1]);
   for(let j=Math.max(0,Math.ceil(b-1.3));j<=Math.min(R-1,Math.floor(b+1.3));j++)for(let k=Math.ceil(a-1.6);k<=Math.floor(a+1.6);k++){const v=1-Math.abs(j-b)/1.4,u=1-Math.abs(k-a)/1.7,w=v*v*u*u*(.15+r*r*8),at=(j*M+(k+M)%M)*row;sum[at]+=w;sum[at+1]+=w*r;for(let s=0;s<seats.length;s++){const m=moves[s];for(let c=0;c<3;c++)sum[at+2+s*3+c]+=w*m[n*3+c]*data.unit;}}}
  for(const seat of seats)lies[seat]=new Float32Array(K*3);
  for(let j=0;j<R;j++)for(let k=0;k<M;k++){let at=(j*M+k)*row;for(let far=1;!(sum[at]>1e-6)&&far<M/2;far++)for(const o of [far,-far]){const q=(j*M+(k+o+M)%M)*row;if(sum[q]>1e-6){at=q;break;}}
   const w=sum[at]||1,r=sum[at+1]/w,a=k/M*2*Math.PI,q=(j*M+k)*3;stand[q]=S.middle[0]+Math.sin(a)*r;stand[q+1]=S.top-(S.top-S.hem)*j/(R-1);stand[q+2]=S.middle[1]+Math.cos(a)*r;seats.forEach((seat,s)=>{for(let c=0;c<3;c++)lies[seat][q+c]=stand[q+c]+sum[at+2+s*3+c]/w;});}
  const best=new Float64Array(K).fill(9);for(const n of cloth){const i=data.index[n],k=Math.round(round1(i))%M,j=clamp(Math.round(down(i)),0,R-1),q=j*M+k,d=Math.hypot(P(i,0)-stand[q*3],P(i,1)-stand[q*3+1],P(i,2)-stand[q*3+2]);if(d<best[q]){best[q]=d;near[q]=i;}}
  for(let q=0;q<K;q++)if(best[q]>8)near[q]=near[(q+M-1)%K];
 }
 // Which way the net faces at each knot (outward), into n.
 function faces(X,n){
  for(let j=0;j<R;j++)for(let k=0;k<M;k++){const q=(j*M+k)*3,l=(j*M+(k+1)%M)*3,m=(j*M+(k+M-1)%M)*3,u=(Math.max(0,j-1)*M+k)*3,d=(Math.min(R-1,j+1)*M+k)*3,ax=X[l]-X[m],ay=X[l+1]-X[m+1],az=X[l+2]-X[m+2],bx=X[u]-X[d],by=X[u+1]-X[d+1],bz=X[u+2]-X[d+2];
   let x=by*az-bz*ay,y=bz*ax-bx*az,z=bx*ay-by*ax;x=-x;y=-y;z=-z;const f=Math.sqrt(x*x+y*y+z*z)||1;n[q]=x/f;n[q+1]=y/f;n[q+2]=z/f;}
 }
 // Each corner: its mesh of the net (four knots with their shares), how far off it, what the seats have beyond that, and its own normal seen from there.
 const count=cloth.length,cell=new Uint16Array(count*4),share=new Float32Array(count*4),place=new Uint32Array(count),off=new Float32Array(count),beyond={},lean=new Float32Array(count*3),standN=new Float32Array(K*3);faces(stand,standN);
 {
  const mixed=(X,n,o)=>{let x=0,y=0,z=0;for(let q=n*4;q<n*4+4;q++){const at=cell[q]*3,w=share[q];x+=X[at]*w;y+=X[at+1]*w;z+=X[at+2]*w;}o[0]=x;o[1]=y;o[2]=z;},B=new Float64Array(3),F=new Float64Array(3);
  const lay=(n,a,b)=>{a=(a+M)%M;const k=Math.floor(a)%M,j=clamp(Math.floor(b),0,R-2),u=a-Math.floor(a),v=clamp(b-j,-.6,1.4);const e=n*4,q=j*M+k,o=j*M+(k+1)%M;cell[e]=q;cell[e+1]=o;cell[e+2]=q+M;cell[e+3]=o+M;share[e]=(1-u)*(1-v);share[e+1]=u*(1-v);share[e+2]=(1-u)*v;share[e+3]=u*v;return q;};
  for(const seat in lies)beyond[seat]=new Float32Array(count*3);const liesN={};for(const seat in lies)faces(lies[seat],liesN[seat]=new Float32Array(K*3));
  for(let n=0;n<count;n++){
   const s=cloth[n],i=place[n]=data.index[s];let a=round1(i),b=down(i);
   const px=P(i,0),py=P(i,1),pz=P(i,2);
   for(let pass=0;pass<4;pass++){
    const q=lay(n,a,b);mixed(stand,n,B);mixed(standN,n,F);const f=Math.sqrt(F[0]*F[0]+F[1]*F[1]+F[2]*F[2])||1,nx=F[0]/f,ny=F[1]/f,nz=F[2]/f,x=px-B[0],y=py-B[1],z=pz-B[2],h=x*nx+y*ny+z*nz;off[n]=h/f;if(pass===3)break;
    const A=q*3,C=(q-q%M+(q%M+1)%M)*3,D=A+M*3,sx=stand[C]-stand[A],sy=stand[C+1]-stand[A+1],sz=stand[C+2]-stand[A+2],tx=stand[D]-stand[A],ty=stand[D+1]-stand[A+1],tz=stand[D+2]-stand[A+2],u=x-h*nx,v=y-h*ny,w=z-h*nz;
    a+=clamp((u*sx+v*sy+w*sz)/(sx*sx+sy*sy+sz*sz),-1,1)*.8;b=clamp(b+clamp((u*tx+v*ty+w*tz)/(tx*tx+ty*ty+tz*tz),-1,1)*.8,-.6,R-.6);
   }
   for(const seat in lies){const m=data.seats[seat].move;mixed(lies[seat],n,B);mixed(liesN[seat],n,F);for(let c=0;c<3;c++)beyond[seat][n*3+c]=P(i,c)+m[s*3+c]*data.unit-B[c]-F[c]*off[n];}
   // the normal in the frame of its first knot: out, along the round, down
   frameOf(stand,standN,cell[n*4]);for(let c=0;c<3;c++)lean[n*3+c]=turned[i*3]*Q[c*3]+turned[i*3+1]*Q[c*3+1]+turned[i*3+2]*Q[c*3+2];
  }
 }
 var Q;function frameOf(X,n,q){Q??=new Float32Array(9);const l=(q-q%M)+(q%M+1)%M,o=q*3;Q[0]=n[o];Q[1]=n[o+1];Q[2]=n[o+2];let x=X[l*3]-X[o],y=X[l*3+1]-X[o+1],z=X[l*3+2]-X[o+2],d=x*Q[0]+y*Q[1]+z*Q[2];x-=d*Q[0];y-=d*Q[1];z-=d*Q[2];d=Math.sqrt(x*x+y*y+z*z)||1;Q[3]=x/d;Q[4]=y/d;Q[5]=z/d;Q[6]=Q[1]*Q[5]-Q[2]*Q[4];Q[7]=Q[2]*Q[3]-Q[0]*Q[5];Q[8]=Q[0]*Q[4]-Q[1]*Q[3];}
 const at=Uint16Array.from(cell,v=>v*3);
 // ---- the threads: [one end, other end, at least, at most] ----
 const ends=[],spans={};for(const seat in lies)spans[seat]=[];
 const thread=(a,b,least,loose)=>{const long=X=>Math.hypot(X[a*3]-X[b*3],X[a*3+1]-X[b*3+1],X[a*3+2]-X[b*3+2]),cut=long(stand);ends.push(a,b);for(const seat in lies)spans[seat].push(cut*least,Math.max(cut,long(lies[seat]))*loose);};
 for(let j=0;j<R;j++)for(let k=0;k<M;k++){const q=j*M+k,r=j*M+(k+1)%M;if(j>1)thread(q,r,.30,1.02);if(j>1)thread(q,q-M,.80,1.0);if(j>2)thread(q,q-2*M,.78,1.0);if(j>1){thread(q,(j-1)*M+(k+1)%M,.35,1.03);thread(r,q-M,.35,1.03);}}
 const E=Uint16Array.from(ends,v=>v*3);for(const seat in spans)spans[seat]=Float32Array.from(spans[seat]);
 // Which way each knot lies from each of her rods, as she stands.
 const sides=legs.map(([ax,ay,az,bx,by,bz])=>{const o=new Float32Array(K*3),dx=bx-ax,dy=by-ay,dz=bz-az,l=dx*dx+dy*dy+dz*dz||1;for(let q=0;q<K*3;q+=3){const t=((stand[q]-ax)*dx+(stand[q+1]-ay)*dy+(stand[q+2]-az)*dz)/l,x=stand[q]-ax-dx*t,y=stand[q+1]-ay-dy*t,z=stand[q+2]-az-dz*t,f=Math.hypot(x,y,z)||1;o[q]=x/f;o[q+1]=y/f;o[q+2]=z/f;}return o;}),turns=new Float32Array(16*9);
 // ---- the fall ----
 const X=new Float32Array(K*3),was=new Float32Array(K*3),from=new Float32Array(K*3),goal=new Float32Array(K*3),pin=new Float32Array(K*3),Y=new Float32Array(K*3),YN=new Float32Array(K*3),XN=new Float32Array(K*3),way=new Float64Array(4),toSaddle=new Float32Array(12),toBody=new Float32Array(12);
 const rods=new Float32Array(16*8);let rodCount=0,ironed=0,before=0,live=false,seat=null;
 const through=(m,p,q,o,r)=>{const x=p[q],y=p[q+1],z=p[q+2];o[r]=x*m[0]+y*m[3]+z*m[6]+m[9];o[r+1]=x*m[1]+y*m[4]+z*m[7]+m[10];o[r+2]=x*m[2]+y*m[5]+z*m[8]+m[11];};
 // a then b (Babylon's row matrices), three columns of them
 const join=(a,b,o)=>{for(let r=0;r<4;r++)for(let c=0;c<3;c++)o[r*3+c]=a[r*4]*b[c]+a[r*4+1]*b[4+c]+a[r*4+2]*b[8+c]+(r===3?b[12+c]:0);};
 const turnBack=(m,o)=>{const [a,b,c,d,e,f,g,h,i]=m,A=e*i-f*h,B=f*g-d*i,C=d*h-e*g,det=1/(a*A+b*B+c*C);o[0]=A*det;o[1]=(c*h-b*i)*det;o[2]=(b*f-c*e)*det;o[3]=B*det;o[4]=(a*i-c*g)*det;o[5]=(c*d-a*f)*det;o[6]=C*det;o[7]=(b*g-a*h)*det;o[8]=(a*e-b*d)*det;for(let k=0;k<3;k++)o[9+k]=-(m[9]*o[k]+m[10]*o[3+k]+m[11]*o[6+k]);};
 // free: it rubs. many, slim: only so many of the rods, and thinner (her knees still rise while the seat lays the cloth over them).
 function pushOut(q,free,many=0,slim=1){
  let x=X[q],y=X[q+1],z=X[q+2],hit=false;
  for(let n=0,l=many||rodCount;n<l;n++){if(n===ironed&&x<.2&&x>-.2&&n+S.irons.length*2===l)break;const o=n*8,ax=rods[o],ay=rods[o+1],az=rods[o+2],bx=rods[o+3]-ax,by=rods[o+4]-ay,bz=rods[o+5]-az,long=bx*bx+by*by+bz*bz,along=((x-ax)*bx+(y-ay)*by+(z-az)*bz)/(long||1),t=along<0?0:along>1?1:along,dx=x-ax-bx*t,dy=y-ay-by*t,dz=z-az-bz*t,r=(rods[o+6]+(rods[o+7]-rods[o+6])*t)*slim,dd=dx*dx+dy*dy+dz*dz;
   if(dd<r*r&&dd>1e-12){const d=Math.sqrt(dd);
    let nx=dx/d,ny=dy/d,nz=dz/d;
    if(n>=ironed){const on=nx*(ax>0?1:-1);if(on<.35){nx+=(ax>0?1:-1)*(.35-on)*1.4;const f=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);nx*=f;ny*=f;nz*=f;}}
    else if(n<sides.length){const S=sides[n],m=n*9,ux=S[q],uy=S[q+1],uz=S[q+2];let wx=ux*turns[m]+uy*turns[m+3]+uz*turns[m+6],wy=ux*turns[m+1]+uy*turns[m+4]+uz*turns[m+7],wz=ux*turns[m+2]+uy*turns[m+5]+uz*turns[m+8];const on=wx*nx+wy*ny+wz*nz;
     if(on<.2){const k=.2-on;nx+=wx*k*1.4;ny+=wy*k*1.4;nz+=wz*k*1.4;const f=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);nx*=f;ny*=f;nz*=f;if(on<-.6){nx=wx;ny=wy;nz=wz;}}}
    x=ax+bx*t+nx*r;y=ay+by*t+ny*r;z=az+bz*t+nz*r;hit=true;}}
  if(!many){inHorse(x,y,z,way);const deep=way[3]+S.off;if(deep>0){x+=way[0]*deep;y+=way[1]*deep;hit=true;}}
  if(hit&&free){was[q]+=(x-was[q])*S.rubs*.5;was[q+2]+=(z-was[q+2])*S.rubs*.5;}
  X[q]=x;X[q+1]=y;X[q+2]=z;return hit;
 }
 // from: where the net is as the strips have it (a corner of the skin beside each knot), or lying in the seat.
 function begin(name,lying,skin,invSaddle){
  seat=name;live=true;before=0;
  if(lying)for(let q=0;q<K;q++)through(toSaddle,lies[seat],q*3,X,q*3);
  else for(let q=0;q<K;q++){const i=near[q],o=[0,0,0];let x=0,y=0,z=0;for(let k=0;k<4;k++){const w=weights[i*4+k];if(!w)continue;const b=joints[i*4+k]*16,px=stand[q*3],py=stand[q*3+1],pz=stand[q*3+2];x+=w*(px*skin[b]+py*skin[b+4]+pz*skin[b+8]+skin[b+12]);y+=w*(px*skin[b+1]+py*skin[b+5]+pz*skin[b+9]+skin[b+13]);z+=w*(px*skin[b+2]+py*skin[b+6]+pz*skin[b+10]+skin[b+14]);}
   const m=invSaddle;X[q*3]=x*m[0]+y*m[4]+z*m[8]+m[12];X[q*3+1]=x*m[1]+y*m[5]+z*m[9]+m[13];X[q*3+2]=x*m[2]+y*m[6]+z*m[10]+m[14];}
  was.set(X);
 }
 return {
  net:X,rows:R,columns:M,stand,lies,corners:count,get live(){return live;},stop(){live=false;},
  // The net as the strips have the cloth in this frame; from the next on it falls.
  take({name,body,invSaddle,skin}){join(body,invSaddle,toSaddle);turnBack(toSaddle,toBody);begin(name,false,skin(),invSaddle);},
  // One frame. body: her hips' skin matrix in the world; invSaddle: the world in the saddle's metres; skin(): all her joints' (only as it begins on the ground);
  // rodsOf: fills capsules in the world [ax,ay,az,bx,by,bz,ra,rb]*8 and says how many; lain 0..1: how far the seat has it; hung 0..1: how far it hangs as cut.
  update(dt,{name,body,invSaddle,skin,capsules,used,legTurns,lain=0,hung=0,lying=false}){
   join(body,invSaddle,toSaddle);turnBack(toSaddle,toBody);
   if(!live||seat!==name)begin(name,lying,lying?null:skin(),invSaddle);
   const m=invSaddle;rodCount=used;for(let n=0;n<used;n++){const o=n*8;for(let e=0;e<2;e++){const x=capsules[o+e*3],y=capsules[o+e*3+1],z=capsules[o+e*3+2];rods[o+e*3]=x*m[0]+y*m[4]+z*m[8]+m[12];rods[o+e*3+1]=x*m[1]+y*m[5]+z*m[9]+m[13];rods[o+e*3+2]=x*m[2]+y*m[6]+z*m[10]+m[14];}rods[o+6]=capsules[o+6];rods[o+7]=capsules[o+7];}
   ironed=rodCount;for(let n=0;n<S.irons.length*2;n++){const row=S.irons[n>>1],side=n&1?-1:1,o=rodCount++*8;for(let c=0;c<8;c++)rods[o+c]=row[c];rods[o]*=side;rods[o+3]*=side;}
   // her legs' turns, bind to saddle
   for(let n=0;n<sides.length;n++)for(let r=0;r<3;r++){const o=n*9+r*3,x=legTurns[o],y=legTurns[o+1],z=legTurns[o+2];let a=x*m[0]+y*m[4]+z*m[8],b=x*m[1]+y*m[5]+z*m[9],c=x*m[2]+y*m[6]+z*m[10];turns[o]=a;turns[o+1]=b;turns[o+2]=c;}
   const lie=lies[seat],span=spans[seat];for(let q=0;q<2*M;q++)through(toSaddle,stand,q*3,pin,q*3);if(lain>0)for(let q=2*M;q<K;q++)through(toSaddle,lie,q*3,goal,q*3);else if(hung>0)for(let q=2*M;q<K;q++)through(toSaddle,stand,q*3,goal,q*3);
   if(lain>0)for(let q=0;q<2*M;q++){through(toSaddle,lie,q*3,goal,q*3);for(let c=0;c<3;c++)pin[q*3+c]+=(goal[q*3+c]-pin[q*3+c])*lain;}
   const steps=clamp(Math.round(dt*S.rate),1,S.most),h=Math.min(dt,.05)/steps,fall=S.weight*h*h,keeps=Math.pow(S.keeps,h*120)*(before>0?h/before:1),fastest=S.fastest*h*120;before=h;
   const held=2*M*3,threads=E.length;
   for(let s=0;s<steps;s++){
    from.set(X);
    for(let q=0;q<2*M*3;q++){const by=(pin[q]-X[q])/(steps-s);X[q]+=by;was[q]=X[q];}
    for(let q=2*M*3;q<K*3;q+=3){const x=X[q],y=X[q+1],z=X[q+2];X[q]+=clamp((x-was[q])*keeps,-fastest,fastest);X[q+1]+=clamp((y-was[q+1])*keeps,-fastest,fastest)-fall;X[q+2]+=clamp((z-was[q+2])*keeps,-fastest,fastest);was[q]=x;was[q+1]=y;was[q+2]=z;}
    const pull=Math.max(lain,hung);if(pull>0){const k=pull*pull*Math.sqrt(pull);for(let q=2*M*3;q<K*3;q++)X[q]+=(goal[q]-X[q])*k;}
    for(let r=0;r<S.rounds;r++){
     for(let n=0;n<threads;n+=2){const e=n,a=E[n],b=E[n+1],x=X[b]-X[a],y=X[b+1]-X[a+1],z=X[b+2]-X[a+2],ll=x*x+y*y+z*z,least=span[e],most=span[e+1];let k=0;if(ll>most*most)k=1-most/Math.sqrt(ll);else if(ll<least*least){const l=Math.sqrt(ll)||1e-6;k=.3*(1-least/l);}else continue;const fa=a<held?0:b<held?1:.5,fb=b<held?0:a<held?1:.5;X[a]+=x*k*fa;X[a+1]+=y*k*fa;X[a+2]+=z*k*fa;X[b]-=x*k*fb;X[b+1]-=y*k*fb;X[b+2]-=z*k*fb;}
     if(lain<.98&&r!==1)for(let q=2*M*3;q<K*3;q+=3)pushOut(q,r>1);
    }
    // where it is all but down, the seat has the last word
    if(lain>.5){const k=(2*lain-1)**2;for(let q=2*M*3;q<K*3;q++)X[q]+=(goal[q]-X[q])*k;if(k<.98)for(let q=2*M*3;q<K*3;q+=3)pushOut(q,false,sides.length,lying?1-.35*k*k:1-.2*k);}
    // no corner flies: what a push or a pull would throw across goes there over a few steps
    for(let q=2*M*3;q<K*3;q+=3){const x=X[q]-from[q],y=X[q+1]-from[q+1],z=X[q+2]-from[q+2],l=Math.sqrt(x*x+y*y+z*z);if(l>fastest&&lain<.98){const k=fastest/l;X[q]=from[q]+x*k;X[q+1]=from[q+1]+y*k;X[q+2]=from[q+2]+z*k;}}
   }
   return steps;
  },
  // The fine skirt over the net, into the body's own corners. w: how much of what the seat has beyond the net.
  write(places,normals,wide,full,w){
   faces(X,XN);for(let q=0;q<K*3;q+=3){through(toBody,X,q,Y,q);const x=XN[q],y=XN[q+1],z=XN[q+2],m=toBody;let a=x*m[0]+y*m[3]+z*m[6],b=x*m[1]+y*m[4]+z*m[7],c=x*m[2]+y*m[5]+z*m[8];const l=1/(Math.sqrt(a*a+b*b+c*c)||1);YN[q]=a*l;YN[q+1]=b*l;YN[q+2]=c*l;}
   const more=beyond[seat],lieN=data.seats[seat].normal,u=1-w,k=w/127;let last=-1,q0=0,q1=0,q2=0,q3=0,q4=0,q5=0,q6=0,q7=0,q8=0;
   for(let n=0;n<count;n++){
    const i=place[n],e=n*4,a=at[e],b=at[e+1],c=at[e+2],d=at[e+3],p=share[e],q=share[e+1],r=share[e+2],t=share[e+3],h=off[n],o=i*3,m=n*3,hp=h*p,hq=h*q,hr=h*r,ht=h*t;
    places[o]=Y[a]*p+Y[b]*q+Y[c]*r+Y[d]*t+YN[a]*hp+YN[b]*hq+YN[c]*hr+YN[d]*ht;
    places[o+1]=Y[a+1]*p+Y[b+1]*q+Y[c+1]*r+Y[d+1]*t+YN[a+1]*hp+YN[b+1]*hq+YN[c+1]*hr+YN[d+1]*ht;
    places[o+2]=Y[a+2]*p+Y[b+2]*q+Y[c+2]*r+Y[d+2]*t+YN[a+2]*hp+YN[b+2]*hq+YN[c+2]*hr+YN[d+2]*ht;
    if(a!==last){last=a;frameOf(Y,YN,cell[e]);q0=Q[0];q1=Q[1];q2=Q[2];q3=Q[3];q4=Q[4];q5=Q[5];q6=Q[6];q7=Q[7];q8=Q[8];}
    const lx=lean[m],ly=lean[m+1],lz=lean[m+2],j=i*wide;let x=lx*q0+ly*q3+lz*q6,y=lx*q1+ly*q4+lz*q7,z=lx*q2+ly*q5+lz*q8;
    if(w>0){const s=cloth[n]*3;places[o]+=more[m]*w;places[o+1]+=more[m+1]*w;places[o+2]+=more[m+2]*w;x=x*u+lieN[s]*k;y=y*u+lieN[s+1]*k;z=z*u+lieN[s+2]*k;const g=1/(Math.sqrt(x*x+y*y+z*z)||1);x*=g;y*=g;z*=g;}
    normals[j]=x*full;normals[j+1]=y*full;normals[j+2]=z*full;
   }
   const move=data.seats[seat].move;{const by=data.unit*w,index=data.index;for(let n=0;n<rest.length;n++){const s=rest[n]*3,o=index[rest[n]]*3;places[o]=hang[o]+move[s]*by;places[o+1]=hang[o+1]+move[s+1]*by;places[o+2]=hang[o+2]+move[s+2]*by;}}
  },
 };
}
