// The skirt is cloth (user 2026-12-30, with a film of her running: "엘레나 달리기할 때 치마가 너무 딱딱해보여. 골격 움직임은 유지하면서 치마 자체는 부드러운 천 느낌 살려줘"). Measured before: the hem moved in the same
// picture as the knee, neighbouring strips alike (0.91 to 0.98), 83 % of all of it a bell that opens, shuts and tips; it turned with the hips as one piece, and after a stop it crept home without a swing.
// Here the end of each strip's upper half and its hem have weight and a speed of their own. Where they belong is what skirt-legs.js works out (as cut, drawn in, over the legs); what they do on the way
// there is their own: a thigh pushes at once, the cloth falls back later, the hem after the knee; hips that turn or stop are followed late, and once past the mark. What the legs need stays the least it
// leans, and `over` the most it flies above that: no leg comes through, and nothing under it is seen.
//
// Worked out in the body's own frame, strip by strip: [out, round to her left, up] from where the strip hangs. A thing that keeps its place in the world moves there by `shift` when the body moves.
// Small steps of equal length, so that 60, 144 and uneven pictures a second show the same. No objects are made after createSkirtCloth().
export const SOFT=Object.freeze({
 // [end of the upper half, hem]. pull, round: how strongly it is called to its place, outward and round the body (1/s²); damp, slip: how its speed against the body dies outward and round it (a wide cloth
 // that falls has the air under it: slower than it slides aside), air: its speed against the air (1/s)
 pull:Object.freeze([46,70]),round:Object.freeze([40,46]),damp:Object.freeze([6.6,5.4]),slip:Object.freeze([5.4,4.4]),air:Object.freeze([1.3,1.4]),
 // the cloth beside it takes it along: by how fast it goes (1/s), and where they are more than `wide` times as far apart as they were cut, by `taut` of what is too much in a step
 along:Object.freeze([5,4]),wide:1.7,taut:.30,
 // the hem is a ring: what goes round her goes round together (1/s²), and nobody comes nearer to the next one than `near` of the way between them (it would turn inside out)
 // they go apart (a leg between them would come through the gap): no more than `open`. A strip that lies on a leg sticks to it (grip, 1/s).
 ring:Object.freeze([70,80]),near:.55,open:Object.freeze([1.12,1.2]),grip:Object.freeze([16,12]),
 // radians a second a leg lifts it at most: no leg is faster, but what the legs ask for leaps when another part of one comes to bear (20 degrees in 7 ms)
 rise:Object.freeze([15,17]),
 // radians the next strip may hang lower than one that lies on a leg
 drag:Object.freeze([.60,.80]),
 // what of the body's way, of its rise and fall and of its turning the cloth feels (the air goes a little with her)
 way:.46,bob:.5,turn:.72,
 // radians it may fly over what the legs need or where it hangs, before it is held back softly, and how fast that mark comes down again behind a leg (radians a second); how far round (radians about her middle) the knee and the hem may stay behind
 over:Object.freeze([.14,.20]),give:Object.freeze([.08,.10]),sink:Object.freeze([1.7,2.6]),behind:Object.freeze([.44,.74]),
 // the least (and softly so much less) and the most each half ever leans by itself (radians against straight down)
 least:Object.freeze([-.02,-.20]),soft:Object.freeze([.08,.20]),most:Object.freeze([1.30,1.36]),
 step:1/120,steps:6,longest:.10,
});
const N=8,TURN=2*Math.PI/N,SIN=Float64Array.from({length:N},(_,i)=>Math.sin(i*TURN)),COS=Float64Array.from({length:N},(_,i)=>Math.cos(i*TURN));

// at: how far out each strip hangs (metres); long: [upper, lower] lengths of each; cut: how far out the ends of both are as it was cut; top: how high over the frame's origin they hang.
export function createSkirtCloth({at,long,cut,top,spec=SOFT}){
 const q=[new Float64Array(N*3),new Float64Array(N*3)],u=[new Float64Array(N*3),new Float64Array(N*3)],shift=[new Float64Array(N*3),new Float64Array(N*3)],was=new Float64Array(N*3),low=[new Float64Array(N),new Float64Array(N)],mark=[new Float64Array(N),new Float64Array(N)],pace=new Float64Array(N*2),next=new Float64Array(N*3),aside=new Float64Array(N),apart=[new Float64Array(N),new Float64Array(N)],held=[new Float64Array(N),new Float64Array(N)],cap=[new Float64Array(N),new Float64Array(N)];
 // lean: [upper, lower] of each strip against straight down, outward; round: how far round her middle knee and hem are from where they belong; for the joints: twist: how far each half turns with that
 // about the upright, and, seen from there, how it leans outward (tilt) and in its own plane round her (side).
 const lean=[new Float64Array(N),new Float64Array(N)],side=[new Float64Array(N),new Float64Array(N)],tilt=[new Float64Array(N),new Float64Array(N)],twist=[new Float64Array(N),new Float64Array(N)],round=[new Float64Array(N),new Float64Array(N)],way=[new Float64Array(N*2),new Float64Array(N*2)];
 const m=new Float64Array(9);let steps=1,dt=1/120,seconds=1/60,live=false,taut=0;
 for(let i=0;i<N;i++)for(let h=0;h<2;h++){way[h][i*2]=SIN[i];way[h][i*2+1]=COS[i];const j=(i+1)%N,a=cut[h][i],b=cut[h][j];apart[h][i]=Math.sqrt(a*a+b*b-2*a*b*Math.cos(TURN));}
 // Exactly there, at rest: x, y: leans of both halves (radians against straight down).
 function set(i,x,y,share=1){
  const c=i*3,a=long[0][i],b=long[1][i],ko=a*Math.sin(x),kh=-a*Math.cos(x),K=q[0],H=q[1];
  K[c]+=(ko-K[c])*share;K[c+1]-=K[c+1]*share;K[c+2]+=(kh-K[c+2])*share;H[c]+=(ko+b*Math.sin(y)-H[c])*share;H[c+1]-=H[c+1]*share;H[c+2]+=(kh-b*Math.cos(y)-H[c+2])*share;
  for(let k=0;k<3;k++){u[0][c+k]*=1-share;u[1][c+k]*=1-share;}low[0][i]=x;low[1][i]=y;mark[0][i]+=(x-mark[0][i])*share;mark[1][i]+=(y-mark[1][i])*share;read(0,i);read(1,i);live=true;
 }
 function read(h,i){
  const c=i*3,Q=q[h],o=Q[c]-(h?q[0][c]:0),r=Q[c+1]-(h?q[0][c+1]:0),v=Q[c+2]-(h?q[0][c+2]:0),a=Math.atan2(Q[c+1],at[i]+Q[c]);
  round[h][i]=a;const w=h?(round[0][i]+a)*.5:a*.5,p=Math.sin(w),g=Math.cos(w),oo=o*g+r*p,rr=r*g-o*p;twist[h][i]=w;lean[h][i]=Math.atan2(o,-v);tilt[h][i]=Math.atan2(oo,-v);side[h][i]=Math.atan2(rr,Math.sqrt(oo*oo+v*v));
  const s=Math.sin(a),k=Math.cos(a);way[h][i*2]=SIN[i]*k+COS[i]*s;way[h][i*2+1]=COS[i]*k-SIN[i]*s;
 }
 // The body has moved: (x,y,z,w) turns the frame as it was into the frame as it is, (dx,dy,dz) is where the old origin lies in the new frame (metres of the model).
 function moved(time,x,y,z,w,dx,dy,dz){
  seconds=time;const t=Math.min(time,spec.longest);steps=Math.max(1,Math.min(spec.steps,Math.round(t/spec.step)));dt=t/steps;
  if(w<0){x=-x;y=-y;z=-z;}x*=spec.turn;y*=spec.turn;z*=spec.turn;w=Math.sqrt(Math.max(0,1-x*x-y*y-z*z));dx*=spec.way;dy*=spec.bob;dz*=spec.way;
  m[0]=1-2*(y*y+z*z);m[1]=2*(x*y-z*w);m[2]=2*(x*z+y*w);m[3]=2*(x*y+z*w);m[4]=1-2*(x*x+z*z);m[5]=2*(y*z-x*w);m[6]=2*(x*z-y*w);m[7]=2*(y*z+x*w);m[8]=1-2*(x*x+y*y);
  for(let h=0;h<2;h++){const Q=q[h],U=u[h],D=shift[h];for(let i=0;i<N;i++){
   const c=i*3,s=SIN[i],k=COS[i],o=at[i]+Q[c],r=Q[c+1],px=o*s+r*k,py=top+Q[c+2],pz=o*k-r*s,nx=m[0]*px+m[1]*py+m[2]*pz+dx,ny=m[3]*px+m[4]*py+m[5]*pz+dy,nz=m[6]*px+m[7]*py+m[8]*pz+dz;
   D[c]=nx*s+nz*k-at[i]-Q[c];D[c+1]=nx*k-nz*s-r;D[c+2]=ny-top-Q[c+2];
   const ux=U[c]*s+U[c+1]*k,uy=U[c+2],uz=U[c]*k-U[c+1]*s,vx=m[0]*ux+m[1]*uy+m[2]*uz,vz=m[6]*ux+m[7]*uy+m[8]*uz;U[c]=vx*s+vz*k;U[c+1]=vx*k-vz*s;U[c+2]=m[3]*ux+m[4]*uy+m[5]*uz;
  }}
 }
 // One half of all strips. h: 0 upper, 1 lower. hang: lean each is called to; need: the least it leans because of a leg (or less than `least`: no leg there); heavy: 1 dry, less when it is wet.
 function fall(h,hang,need,heavy=1){
  const top=cap[h];for(let i=0;i<N;i++){const e=Math.max(low[h][i],spec.least[h]-spec.soft[h])+spec.rise[h]*seconds;top[i]=e;if(need[i]>e)need[i]=e;}
  const Q=q[h],U=u[h],D=shift[h],K=q[0],L=long[h],lo=low[h],high=mark[h],gap=apart[h],pull=spec.pull[h],turn=spec.round[h],damp=spec.damp[h],slip=spec.slip[h],air=spec.air[h]*heavy,ring=spec.ring[h],along=spec.along[h],over=spec.over[h],give=spec.give[h],grip=spec.grip[h],on=held[h],open=TURN*(spec.open[h]-1),sink=spec.sink[h]*dt,behind=spec.behind[h],least=spec.least[h],soft=spec.soft[h],most=spec.most[h],per=1/seconds,part=1/steps;
  for(let n=1;n<=steps;n++){
   const f=n*part;
   for(let i=0;i<N;i++){const c=i*3;pace[i]=U[c]+D[c]*per;pace[N+i]=U[c+1]+D[c+1]*per;aside[i]=Q[c+1];}
   // where each would go by itself
   for(let i=0;i<N;i++){
    const c=i*3,l=(i+N-1)%N,r=(i+1)%N,bo=h?was[c]+(K[c]-was[c])*f:0,br=h?was[c+1]+(K[c+1]-was[c+1])*f:0,bh=h?was[c+2]+(K[c+2]-was[c+2])*f:0,g=hang[i];
    next[c]=Q[c]+(U[c]+((bo+L[i]*Math.sin(g)-Q[c])*pull+((pace[l]+pace[r])*.5-pace[i])*along-pace[i]*damp-U[c]*air)*dt)*dt+D[c]*part;
    next[c+1]=Q[c+1]+(U[c+1]+((br-Q[c+1])*turn+((aside[l]+aside[r])*.5-aside[i])*ring+((pace[N+l]+pace[N+r])*.5-pace[N+i])*along-pace[N+i]*(slip+grip*on[i])-U[c+1]*air)*dt)*dt+D[c+1]*part;
    next[c+2]=Q[c+2]+(U[c+2]+((bh-L[i]*Math.cos(g)-Q[c+2])*pull-(U[c+2]+D[c+2]*per)*damp)*dt)*dt+D[c+2]*part;
   }
   // cloth is only so wide: whoever is pushed out takes the one beside it along (outward only: round her it would be drawn past the next one)
   if(taut>0)for(let i=0;i<N;i++){
    const j=(i+1)%N,c=i*3,e=j*3,a=at[i]+next[c],b=at[j]+next[e],x=a*SIN[i]+next[c+1]*COS[i],z=a*COS[i]-next[c+1]*SIN[i],dx=b*SIN[j]+next[e+1]*COS[j]-x,dz=b*COS[j]-next[e+1]*SIN[j]-z,dy=next[e+2]-next[c+2],far=Math.sqrt(dx*dx+dy*dy+dz*dz),full=gap[i]*spec.wide;
    if(!(far>full))continue;const k=(far-full)/far*.5*taut,mx=dx*k,my=dy*k,mz=dz*k;
    next[c]+=mx*SIN[i]+mz*COS[i];next[c+2]+=my;next[e]-=mx*SIN[j]+mz*COS[j];next[e+2]-=my;
   }
   // nor does one go past the other
   for(let i=0;i<N;i++){aside[i]=Math.atan2(next[i*3+1],at[i]+next[i*3]);}
   for(let i=0;i<N;i++){const j=(i+1)%N,gone=aside[i]-aside[j],less=gone>TURN*(1-spec.near)?gone-TURN*(1-spec.near):-gone>open?gone+open:0;if(less===0)continue;const c=i*3,e=j*3,a=less*.5;next[c+1]-=a*(at[i]+next[c]);next[e+1]+=a*(at[j]+next[e]);aside[i]-=a;aside[j]+=a;}
   for(let i=0;i<N;i++){
    const c=i*3,bo=h?was[c]+(K[c]-was[c])*f:0,br=h?was[c+1]+(K[c+1]-was[c+1])*f:0,bh=h?was[c+2]+(K[c+2]-was[c+2])*f:0;
    // seen from where it hangs
    let no=next[c]-bo,nt=next[c+1]-br,nv=next[c+2]-bh;
    // no farther round her than `behind`: softly from half of it on
    const from=at[i]+bo+no,a=Math.atan2(br+nt,from),w=Math.abs(a),half=behind*.5;if(w>half){const e=half+half*(1-Math.exp(-(w-half)/half)),far=Math.sqrt(from*from+(br+nt)*(br+nt));nt=(a<0?-1:1)*far*Math.sin(e)-br;no=far*Math.cos(e)-at[i]-bo;}
    // as long as it was cut
    const size=L[i]/(Math.sqrt(no*no+nt*nt+nv*nv)||1e-9);no*=size;nt*=size;nv*=size;
    // over the leg, and not too far over it
    const flat=Math.sqrt(no*no+nv*nv),floor=Math.max(least-soft,lo[i]+(need[i]-lo[i])*f),b=Math.atan2(no,-nv),mark1=high[i]=Math.max(floor,hang[i],high[i]-sink),room=Math.max(0,Math.min(1,(most-mark1)/.9)),roof=mark1+over*room;let e=b;on[i]+=((floor>least&&b<floor+.03?1:0)-on[i])*Math.min(1,dt*30);if(b<floor)e=floor>least?floor:least-soft*(1-Math.exp(-(least-b)/soft));else if(b>roof)e=roof+give*room*(1-Math.exp(-(b-roof)/(give*room+1e-6)));if(e!==b){no=flat*Math.sin(e);nv=-flat*Math.cos(e);}
    no+=bo;nt+=br;nv+=bh;U[c]=(no-Q[c]-D[c]*part)/dt;U[c+1]=(nt-Q[c+1]-D[c+1]*part)/dt;U[c+2]=(nv-Q[c+2]-D[c+2]*part)/dt;Q[c]=no;Q[c+1]=nt;Q[c+2]=nv;
   }
  }
  for(let i=0;i<N;i++){lo[i]=Math.max(least-soft,need[i]);read(h,i);}
 }
 return {lean,side,tilt,twist,round,way,moved,set,get live(){return live;},sleep(){live=false;},
  // how much she is on her way (0..1): whoever kneels, sits or stands with a knee up has the cloth lie over her as it was laid out for that, wide enough
  stride(k){taut=spec.taut*k;},rest(){live=false;for(const list of [q[0],q[1],u[0],u[1],held[0],held[1]])list.fill(0);},
  // Once more, when all have gone their way round her: what a leg needs of half h where the strips are now. Whoever hangs lower than that is laid over it.
  over(h,need){const Q=q[h],K=q[0],most=spec.most[h];for(let i=0;i<N;i++){const e=Math.min(most+.2,need[i],cap[h][i]);low[h][i]=Math.max(spec.least[h]-spec.soft[h],e);if(!(e>lean[h][i]))continue;const c=i*3,bo=h?K[c]:0,bh=h?K[c+2]:0,no=Q[c]-bo,nv=Q[c+2]-bh,flat=Math.sqrt(no*no+nv*nv),so=flat*Math.sin(e)-no,sv=-flat*Math.cos(e)-nv;Q[c]+=so;Q[c+2]+=sv;if(!h){q[1][c]+=so;q[1][c+2]+=sv;}read(h,i);}},
  // hang, need: Float64Array of leans. The upper half first; then the lower one, from where the upper has gone.
  upper(hang,need,heavy){was.set(q[0]);fall(0,hang,need,heavy);},lower(hang,need,heavy){fall(1,hang,need,heavy);}};
}
