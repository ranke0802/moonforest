// Two arms on one hilt (user 2026-12-25: "각 장면에서 손이 정상적인 각도로 꺾여있지 않은지 검수해주고 동작의 관절, 뼈, 근육 움직임 자연스럽게 해줘").
// longsword-biomechanics.js says where the sword is, and that stays. This says how two human arms hold it there. Measured before (every guard to
// every other, 2,982 frames): more than 40 degrees of turn wrung into one elbow in 85% of them, elbows turning over within a thirtieth of a second in
// 20%. Between a shoulder and a hilt an arm still has these ways to give, and they are looked for together:
//   swing     the elbow about the line from the shoulder to the wrist
//   round     the hand about the hilt (the fist closes where it closed, on another side of the grip)
//   slant     how far the hilt lies across the palm, from the hammer grip to the handshake
//   ahead,lift  the collar bone, forward and up
// Each frame begins where the last one ended, carried along by the chest and the hilt, and goes downhill on what it costs a body: the wrist's bend, the
// forearm's turn from the elbow's hinge, the upper arm's turn in the shoulder, an arm in the chest, the head or the other arm, a high elbow, a sudden
// move. So nothing turns over. Plain numbers, no objects made per frame; joint-settle.js then lays the bones.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {HOMES,ROUTES,ROUTE_PHASES} from './sword-arm-routes.js';
import {tapGone} from './tap-cuts.js';
const D=Math.PI/180,{abs,max,min,sqrt,sin,cos,atan2,asin,hypot}=Math;
const clamp=(v,lo,hi)=>v<lo?lo:v>hi?hi:v;
// [middle, easy, hard]: degrees from the middle. Wrist: back of the hand +, little finger's side +. Forearm: palm down +. Shoulder: turned out +.
const FLEX=[-3,18,44],SIDE=[4,14,25],TURN=[0,40,74],SHOULDER=[-18,50,85];
const WRIST=42,EASY=48*D,MORE=14*D,EASY_COS=cos(EASY);
const STEP=[.16,.16,.09,.06,.06],MOST=.17;// at most: a round of the search; a frame's way to where the arm ought to be (radians)
function bowl(v,m){const a=abs(v-m[0]),e=a/(m[2]*.5);let c=.09*e*e;if(a>m[1]){const o=(a-m[1])/(m[2]-m[1]);c+=.6*o*o;}if(a>m[2]){const o=(a-m[2])/8;c+=o*o+.6*o;}return c;}
// side: 1 left, -1 right. hand: {along, thumb} unit vectors in the hand joint's own space; grip: the hilt's middle there; out: how far the hilt leans
// out of the palm's plane; rest: the thumb's angle from the side the elbow folds to in the bind pose (joint-settle.js arms).
export function createSwordArm({side,hand,grip,out=-3.5*D,rest=0}){
 const f=[hand.along.x,hand.along.y,hand.along.z],l=[hand.thumb.x,hand.thumb.y,hand.thumb.z],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 {const k=dot(f,l);for(let i=0;i<3;i++)l[i]-=k*f[i];const r=hypot(...l);for(let i=0;i<3;i++)l[i]/=r;}
 const n=[side*(f[1]*l[2]-f[2]*l[1]),side*(f[2]*l[0]-f[0]*l[2]),side*(f[0]*l[1]-f[1]*l[0])],so=sin(out),co=cos(out),bind=rest*side/D,aslant=(side>0?62:50)*D,slide=side>0?0:.018;// the left one may cup the pommel
 let aim=0,weigh=false,lastRoad=NaN,fixed=null,g0=0,g1=0,g2=0,g3=0,have=false,moving=false,Px=0,Py=0,Pz=0,tx=0,ty=0,tz=0,size=1,Cx=0,Cy=0,Cz=0,rx=0,ry=0,rz=0,rl=1,Fx=0,Fy=0,Fz=0,Ux=0,Uy=0,Uz=0,Lx=0,Ly=0,Lz=0,L1=1,L2=1,most=2,body=null,other=null;
 let ex0=0,ey0=0,ez0=0,gx0=0,gy0=0,gz0=0,px0=0,py0=0,pz0=0,strict=false;
 const X=new Float64Array(5),last=new Float64Array(5),off=new Float64Array(5),from=new Float64Array(5),kept=new Float64Array(9);// kept: elbow's side, hand, hilt, in the chest's frame
 const s={side,f,l,n,get held(){return have;},cost:0,flex:0,aside:0,turn:0,wrung:0,shoulder:0,hit:0,x:last,S:new Float64Array(3),E:new Float64Array(3),W:new Float64Array(3),hf:new Float64Array(3),hl:new Float64Array(3),tip:new Float64Array(3),set,solve,refine,forget(){have=false;},
  // how far the hand is bent from the forearm, whichever way (radians)
  bent(){const x=s.W[0]-s.E[0],y=s.W[1]-s.E[1],z=s.W[2]-s.E[2];return Math.acos(clamp((x*s.hf[0]+y*s.hf[1]+z*s.hf[2])/(hypot(x,y,z)||1),-1,1));},
  // the hand round the grip by so much from where goRound(null) was asked, all else as it was
  goRound(by){if(by===null)g3=X[1];else{X[1]=g3+by;look(true);}return s;},
  // where the hilt's middle is in the hand (the sword may be made larger)
  seat(at){const g=[at.x,at.y,at.z];g0=dot(g,f);g1=dot(g,l);g2=dot(g,n);},
  // for the offline search (scripts, tests): whether solve() says what it costs; the cost of one stance, counted from hanging elbows; and where it is in the chest's frame
  strictly(on){strict=on;},weighed(on){weigh=on;},probe(swing,round,slant,ahead,lift){weigh=true;moving=false;px0=Lx*side*.4-Ux;py0=Ly*side*.4-Uy;pz0=Lz*side*.4-Uz;square(Px-Cx,Py-Cy,Pz-Cz);X[0]=swing;X[1]=round;X[2]=slant;X[3]=ahead;X[4]=lift;return look(true);},kept};
 function look(done){
  const swing=X[0],round=X[1],slant=X[2],cr=cos(round),sr=sin(round),ex=ex0*cr+gx0*sr,ey=ey0*cr+gy0*sr,ez=ez0*cr+gz0*sr,cs=cos(slant),ss=sin(slant);
  const gx=side*(ey*tz-ez*ty),gy=side*(ez*tx-ex*tz),gz=side*(ex*ty-ey*tx),ax=tx*co-gx*so,ay=ty*co-gy*so,az=tz*co-gz*so,nx=gx*co+tx*so,ny=gy*co+ty*so,nz=gz*co+tz*so;
  const hfx=ax*ss+ex*cs,hfy=ay*ss+ey*cs,hfz=az*ss+ez*cs,hlx=ax*cs-ex*ss,hly=ay*cs-ey*ss,hlz=az*cs-ez*ss;
  // (aslant, the hilt still crosses the middle of the palm, and the forefinger stays clear of the crossguard)
  const h1=g1+slide*ss,h0=g0+h1*ss/max(.4,cs),Wx=Px-(hfx*h0+hlx*h1+nx*g2)*size,Wy=Py-(hfy*h0+hly*h1+ny*g2)*size,Wz=Pz-(hfz*h0+hlz*h1+nz*g2)*size;
  // the shoulder, by its collar bone
  let sx=rx+(Fx*X[3]+Ux*X[4])*rl,sy=ry+(Fy*X[3]+Uy*X[4])*rl,sz=rz+(Fz*X[3]+Uz*X[4])*rl,k=rl/sqrt(sx*sx+sy*sy+sz*sz);sx=Cx+sx*k;sy=Cy+sy*k;sz=Cz+sz*k;
  let hx=Wx-sx,hy=Wy-sy,hz=Wz-sz;const d=sqrt(hx*hx+hy*hy+hz*hz)||1e-6;hx/=d;hy/=d;hz/=d;const dd=clamp(d,abs(L1-L2)+.02,most);
  let c=0;if(d>most){const w=(d-most)/.008;c+=w*w+w;}
  k=px0*hx+py0*hy+pz0*hz;let qx=px0-hx*k,qy=py0-hy*k,qz=pz0-hz*k;k=1/(sqrt(qx*qx+qy*qy+qz*qz)||1e-6);qx*=k;qy*=k;qz*=k;
  const cw=cos(swing),sw=sin(swing),ox=qx*cw+(hy*qz-hz*qy)*sw,oy=qy*cw+(hz*qx-hx*qz)*sw,oz=qz*cw+(hx*qy-hy*qx)*sw;
  const ca=clamp((L1*L1+dd*dd-L2*L2)/(2*L1*dd),-1,1),sa=sqrt(1-ca*ca),ux=hx*ca+ox*sa,uy=hy*ca+oy*sa,uz=hz*ca+oz*sa,Ex=sx+ux*L1,Ey=sy+uy*L1,Ez=sz+uz*L1;
  let fx=Wx-Ex,fy=Wy-Ey,fz=Wz-Ez;k=1/sqrt(fx*fx+fy*fy+fz*fz);fx*=k;fy*=k;fz*=k;const cb=clamp(ux*fx+uy*fy+uz*fz,-1,1),sb=max(.05,sqrt(1-cb*cb));
  if(done){
   s.short=d-most;s.S[0]=sx;s.S[1]=sy;s.S[2]=sz;s.E[0]=Ex;s.E[1]=Ey;s.E[2]=Ez;s.W[0]=Wx;s.W[1]=Wy;s.W[2]=Wz;s.hf[0]=hfx;s.hf[1]=hfy;s.hf[2]=hfz;s.hl[0]=hlx;s.hl[1]=hly;s.hl[2]=hlz;
   keep(0,ox,oy,oz);keep(3,ex,ey,ez);keep(6,tx,ty,tz);last.set(X);if(!weigh)return 0;
  }
  // From here on what it costs, for the search only. The wrist.
  const ff=fx*hfx+fy*hfy+fz*hfz,flex=atan2(fx*nx+fy*ny+fz*nz,ff)/D,aside=asin(clamp(fx*hlx+fy*hly+fz*hlz,-1,1))/D;c+=bowl(flex,FLEX)*(side>0?3:2.4)+bowl(aside,SIDE)*1.4;
  // (both bends together: past WRIST the hand no longer looks as if it held anything)
  {const bend=Math.acos(clamp(ff,-1,1))/D,o=max(0,bend-(side>0?WRIST-6:WRIST)),far=max(0,bend-WRIST-20);c+=o*o*(side>0?.15:.06)+far*far*.35;}
  // the forearm: where the thumb is, the hand straightened onto it, from the side the elbow folds to; what its skin is wrung by counts from the bind pose
  const bx=(fx*cb-ux)/sb,by=(fy*cb-uy)/sb,bz=(fz*cb-uz)/sb;let vx=hfy*fz-hfz*fy,vy=hfz*fx-hfx*fz,vz=hfx*fy-hfy*fx,mx=vy*hlz-vz*hly,my=vz*hlx-vx*hlz,mz=vx*hly-vy*hlx;k=1/(1+max(-.95,ff));
  const lx=hlx+mx+(vy*mz-vz*my)*k,ly=hly+my+(vz*mx-vx*mz)*k,lz=hlz+mz+(vx*my-vy*mx)*k,turn=atan2((by*lz-bz*ly)*fx+(bz*lx-bx*lz)*fy+(bx*ly-by*lx)*fz,bx*lx+by*ly+bz*lz)*side/D;
  let wrung=turn-bind;wrung-=360*Math.round(wrung/360);c+=bowl(turn,TURN)+bowl(wrung,TURN);
  // the upper arm in the shoulder: from hanging with the elbow's crease ahead, carried by the shortest way to a point ahead, down and out, and on from there
  const Ax=Fx*.703-Ux*.644+Lx*side*.302,Ay=Fy*.703-Uy*.644+Ly*side*.302,Az=Fz*.703-Uz*.644+Lz*side*.302,Bx=Fx*.713+Ux*.698-Lx*side*.17,By=Fy*.713+Uy*.698-Ly*side*.17,Bz=Fz*.713+Uz*.698-Lz*side*.17;
  vx=Ay*uz-Az*uy;vy=Az*ux-Ax*uz;vz=Ax*uy-Ay*ux;mx=vy*Bz-vz*By;my=vz*Bx-vx*Bz;mz=vx*By-vy*Bx;k=1/(1+max(-.95,Ax*ux+Ay*uy+Az*uz));
  const ix=Bx+mx+(vy*mz-vz*my)*k,iy=By+my+(vz*mx-vx*mz)*k,iz=Bz+mz+(vx*my-vy*mx)*k,jx=(fx-ux*cb)/sb,jy=(fy-uy*cb)/sb,jz=(fz-uz*cb)/sb;
  const shoulder=-atan2((iy*jz-iz*jy)*ux+(iz*jx-ix*jz)*uy+(ix*jy-iy*jx)*uz,ix*jx+iy*jy+iz*jz)*side/D;c+=bowl(shoulder,SHOULDER)*clamp((sb-.1)*4,0,1);
  // a low elbow; the collar bone up with a raised arm, else at ease
  const rise=ux*Ux+uy*Uy+uz*Uz,high=rise*L1-max(0,(Wx-sx)*Ux+(Wy-sy)*Uy+(Wz-sz)*Uz);if(high>-.04)c+=(high+.04)*(high+.04)*22;
  const up=clamp((rise+.5)*.2,0,.28),most4=rise<-.5?.05:.05+(rise+.5)*.34,over=max(0,abs(X[3])-.24)+max(0,X[4]-most4,-.06-X[4]);c+=(X[3]-.05)*(X[3]-.05)*14+(X[4]-up)*(X[4]-up)*40+over*over*900+over*4;
  // (strict: how far the worst of them is beyond what a body bears without strain, on top of it: wrist 35 degrees, aside 20, forearm 80, elbow 145)
  if(strict){const o=max(Math.acos(clamp(ff,-1,1))/D/35,abs(aside)/20,abs(turn)/80,Math.acos(cb)/D/145)-1.1;if(o>0)c+=o*o*150;}
  c+=(slant-.2)*(slant-.2)*2.6;if(slant<0)c+=slant*slant*160;else if(slant>aslant)c+=(slant-aslant)*(slant-aslant)*160;
  if(body){
   // Not through the chest and the head, and not before the eyes. In one piece and in plain numbers: this runs a hundred times a frame.
   let hit=0,veil=0;// (an upper arm hides a face from the side too: it keeps half as far again)
   for(let j=0;j<6;j++){
    const b=j===0?.5:0,a=j>1?min(1,(j-1)*.3):0,x=Ex+(sx-Ex)*b+(Wx-Ex)*a,y=Ey+(sy-Ey)*b+(Wy-Ey)*a,z=Ez+(sz-Ez)*b+(Wz-Ez)*a;
    for(let i=j===0?14:0;i<21;i+=7){
     const wx=x-body[i],wy=y-body[i+1],wz=z-body[i+2],vx=body[i+3],vy=body[i+4],vz=body[i+5],t=clamp(wx*vx+wy*vy+wz*vz,0,1)*body[i+6],r=i===0?body[21]+body[24]*(1-a*.35):i===7?body[22]+body[24]*.75:body[23]*(j<2?1.65:1),px=wx-vx*t,py=wy-vy*t,pz=wz-vz*t,d=px*px+py*py+pz*pz;
     if(d<r*r){const h=1-sqrt(d)/r;if(i<14){if(h>hit)hit=h;}else if(h>veil)veil=h;}
    }
   }
   if(hit)c+=hit*hit*900+hit*140;if(veil)c+=veil*veil*60+veil*10;if(done)s.hit=hit;
   // nor through the other arm: its forearm, its upper arm
   if(other){
    const ax=(Wx-Ex)*.8,ay=(Wy-Ey)*.8,az=(Wz-Ez)*.8,a=ax*ax+ay*ay+az*az,apart=body[25];
    for(let i=0;i<12;i+=6){
     const vx=other[i+3]-other[i],vy=other[i+4]-other[i+1],vz=other[i+5]-other[i+2],wx=Ex-other[i],wy=Ey-other[i+1],wz=Ez-other[i+2],b=ax*vx+ay*vy+az*vz,e=vx*vx+vy*vy+vz*vz,f1=ax*wx+ay*wy+az*wz,g3=vx*wx+vy*wy+vz*wz,q=a*e-b*b;
     let m=q>1e-9?clamp((b*g3-e*f1)/q,0,1):0;const t=clamp((b*m+g3)/(e||1),0,1);m=clamp((b*t-f1)/(a||1),0,1);const px=wx+ax*m-vx*t,py=wy+ay*m-vy*t,pz=wz+az*m-vz*t,d=px*px+py*py+pz*pz;if(d<apart*apart){const w=1-sqrt(d)/apart;c+=w*w*14+w*2;}
    }
   }
  }
  if(moving){const a=X[0]-from[0],b=X[1]-from[1],m=abs(a)+abs(b);c+=(a*a+b*b)*.55+(m>.4?(m-.4)*(m-.4)*60:0)+(slant-from[2])*(slant-from[2])*4+((X[3]-from[3])*(X[3]-from[3])+(X[4]-from[4])*(X[4]-from[4]))*30;}
  if(done){s.cost=c;s.flex=flex;s.aside=aside;s.turn=turn;s.wrung=wrung;s.shoulder=shoulder;}
  return c;
 }
 function keep(i,x,y,z){kept[i]=x*Fx+y*Fy+z*Fz;kept[i+1]=x*Ux+y*Uy+z*Uz;kept[i+2]=x*Lx+y*Ly+z*Lz;}
 // One round: each way in turn to the bottom of the bowl through three looks.
 function go(c0,share){
  for(let i=0;i<5;i++){
   if(i===2&&fixed!==null)continue;
   const h=STEP[i]*share,v=X[i];X[i]=v+h;const a=look(false);X[i]=v-h;const b=look(false),bow=a+b-2*c0,m=bow>1e-9?clamp(.5*(b-a)/bow,-1.6,1.6):a<b?1:-1;X[i]=v+h*m;const c=look(false);
   if(c<=c0&&c<=a&&c<=b)c0=c;else if(a<c0&&a<=b){X[i]=v+h;c0=a;}else if(b<c0){X[i]=v-h;c0=b;}else X[i]=v;
  }
  return c0;
 }
 function square(x,y,z){let k=x*tx+y*ty+z*tz;x-=tx*k;y-=ty*k;z-=tz*k;k=sqrt(x*x+y*y+z*z);if(k<1e-4)return square(ty,tz,tx);ex0=x/k;ey0=y/k;ez0=z/k;gx0=ty*ez0-tz*ey0;gy0=tz*ex0-tx*ez0;gz0=tx*ey0-ty*ex0;}
 // at: the hilt's middle in this hand; t: along it to the point; collar, way: the collar bone's joint and from it to the shoulder at ease; F, U, L: the
 // chest's ahead, up and left; l1, l2, far: the two bones and how long the arm may be; bodies: bodyOf()'s numbers; arm: the other one, its forearm's two ends and its upper arm's.
 function set(at,t,scale,collar,way,F,U,L,l1,l2,far,bodies,arm){
  Px=at.x;Py=at.y;Pz=at.z;tx=s.tip[0]=t.x;ty=s.tip[1]=t.y;tz=s.tip[2]=t.z;size=scale;Cx=collar.x;Cy=collar.y;Cz=collar.z;rx=way.x;ry=way.y;rz=way.z;rl=sqrt(rx*rx+ry*ry+rz*rz);Fx=F.x;Fy=F.y;Fz=F.z;Ux=U.x;Uy=U.y;Uz=U.z;Lx=L.x;Ly=L.y;Lz=L.z;L1=l1;L2=l2;most=far;body=bodies;other=arm;
 }
 // What the arm did a frame ago, told from the way it is meant to go now (p0, e0): how far its elbow and its hand are round from there.
 function since(out){
  let x=kept[0]*Fx+kept[1]*Ux+kept[2]*Lx,y=kept[0]*Fy+kept[1]*Uy+kept[2]*Ly,z=kept[0]*Fz+kept[1]*Uz+kept[2]*Lz,hx=s.W[0]-s.S[0],hy=s.W[1]-s.S[1],hz=s.W[2]-s.S[2],k=1/(hypot(hx,hy,hz)||1);hx*=k;hy*=k;hz*=k;
  k=px0*hx+py0*hy+pz0*hz;const qx=px0-hx*k,qy=py0-hy*k,qz=pz0-hz*k;out[0]=atan2(x*(hy*qz-hz*qy)+y*(hz*qx-hx*qz)+z*(hx*qy-hy*qx),x*qx+y*qy+z*qz);
  x=kept[3]*Fx+kept[4]*Ux+kept[5]*Lx;y=kept[3]*Fy+kept[4]*Uy+kept[5]*Ly;z=kept[3]*Fz+kept[4]*Uz+kept[5]*Lz;const ax=kept[6]*Fx+kept[7]*Ux+kept[8]*Lx,ay=kept[6]*Fy+kept[7]*Uy+kept[8]*Ly,az=kept[6]*Fz+kept[7]*Uz+kept[8]*Lz;
  const vx=ay*tz-az*ty,vy=az*tx-ax*tz,vz=ax*ty-ay*tx,mx=vy*z-vz*y,my=vz*x-vx*z,mz=vx*y-vy*x,w=1/(1+max(-.95,ax*tx+ay*ty+az*tz)),ex=x+mx+(vy*mz-vz*my)*w,ey=y+my+(vz*mx-vx*mz)*w,ez=z+mz+(vx*my-vy*mx)*w;
  out[1]=atan2(ex*gx0+ey*gy0+ez*gz0,ex*ex0+ey*ey0+ez*ez0);out[2]=last[2];out[3]=last[3];out[4]=last[4];
 }
 // hint: swordHint()'s numbers, i: which arm's (0 right, 1 left); road: a number that is another one when the sword sets out on another way. The arm goes
 // as the hint says; where it was elsewhere when the road changed, the difference is let go of over the next frames, so that nothing jumps.
 function solve(hint,i,road){
  const a=i*6,b=12+i*3;px0=hint[a]*Fx+hint[a+1]*Ux+hint[a+2]*Lx;py0=hint[a]*Fy+hint[a+1]*Uy+hint[a+2]*Ly;pz0=hint[a]*Fz+hint[a+1]*Uz+hint[a+2]*Lz;
  square(hint[a+3]*Fx+hint[a+4]*Ux+hint[a+5]*Lx,hint[a+3]*Fy+hint[a+4]*Uy+hint[a+5]*Ly,hint[a+3]*Fz+hint[a+4]*Uz+hint[a+5]*Lz);
  if(!have){off.fill(0);have=true;}
  else if(road!==lastRoad){since(off);for(let k=2;k<5;k++)off[k]-=hint[b+k-2];}
  else for(let k=0;k<5;k++){const v=off[k],step=min(abs(v)*.17+.002,.21);off[k]=abs(v)<=step?0:v>0?v-step:v+step;}
  lastRoad=road;moving=false;X[0]=off[0];X[1]=off[1];for(let k=2;k<5;k++)X[k]=hint[b+k-2]+off[k];look(true);
  // A wrist bent by more than EASY (forearm to hand, whichever way) gives: the hand goes farther round the grip, by what brings the bend under EASY+MORE.
  for(let k=0;k<3;k++){
   let fx=s.W[0]-s.E[0],fy=s.W[1]-s.E[1],fz=s.W[2]-s.E[2],q=1/(hypot(fx,fy,fz)||1);fx*=q;fy*=q;fz*=q;const ff=fx*s.hf[0]+fy*s.hf[1]+fz*s.hf[2];if(ff>EASY_COS)break;
   if(!k){const bend=Math.acos(max(-1,ff));aim=EASY+MORE*(1-Math.exp((EASY-bend)/MORE));}
   const cr=cos(X[1]),sr=sin(X[1]),cs=cos(X[2]),A=cs*(fx*(ex0*cr+gx0*sr)+fy*(ey0*cr+gy0*sr)+fz*(ez0*cr+gz0*sr)),B=cs*(fx*(gx0*cr-ex0*sr)+fy*(gy0*cr-ey0*sr)+fz*(gz0*cr-ez0*sr)),r=hypot(A,B),to=atan2(B,A),C=cos(aim)-(ff-A);if(r<.26)break;// (the grip nearly along the forearm: turning about it is no help)
   const short=C>=r?0:Math.acos(max(-1,C/r)),step=(to>0?max(0,to-short):min(0,to+short))*clamp((r-.25)*3,0,1);if(abs(step)<.003)break;X[1]+=step;look(true);
  }
  // Out of reach by a little: the shoulder goes after it.
  for(let k=0;k<4&&s.short>-.0005;k++){const x=s.W[0]-s.S[0],y=s.W[1]-s.S[1],z=s.W[2]-s.S[2],m=(s.short+.002)*1.25/(rl*hypot(x,y,z));X[3]+=(x*Fx+y*Fy+z*Fz)*m;X[4]+=(x*Ux+y*Uy+z*Uz)*m;look(true);}
  return s;
 }
 // Offline (scripts/bake-sword-arms.mjs): from the hint downhill on the cost, not far from the frame before. seat: the hilt lies in the hand at this slant.
 function refine(hint,i,rounds=4,seat=null){
  fixed=seat;weigh=true;
  const a=i*6,b=12+i*3;px0=hint[a]*Fx+hint[a+1]*Ux+hint[a+2]*Lx;py0=hint[a]*Fy+hint[a+1]*Uy+hint[a+2]*Ly;pz0=hint[a]*Fz+hint[a+1]*Uz+hint[a+2]*Lz;
  square(hint[a+3]*Fx+hint[a+4]*Ux+hint[a+5]*Lx,hint[a+3]*Fy+hint[a+4]*Uy+hint[a+5]*Ly,hint[a+3]*Fz+hint[a+4]*Uz+hint[a+5]*Lz);
  moving=have;if(have)since(from);X[0]=X[1]=0;for(let k=2;k<5;k++)X[k]=hint[b+k-2];if(seat!==null)X[2]=seat;let c=look(false);for(let k=0;k<rounds;k++)c=go(c,k?.5:1);look(true);have=true;return s;
 }
 s.seat(grip);return s;
}
// What an arm keeps out of, 26 numbers: chest, head and the way before the eyes, each {from x,y,z, axis over its length squared, length squared}, then how
// thick they are, how thick an arm is at the elbow, and how far two arms stay apart.
export function bodyOf(out,i,a,b){const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,q=x*x+y*y+z*z||1;out[i]=a.x;out[i+1]=a.y;out[i+2]=a.z;out[i+3]=x/q;out[i+4]=y/q;out[i+5]=z/q;out[i+6]=q;}
// Who holds a hilt right now, by the right hand's joint: which way the blade goes and where the grips are, in that hand's own space (joint units), for a
// body that wears this pose (v03/party/party-rig.js). {right, left: whether that hand is on it, along, at: [right, left]}; fixed: it keeps one
// slant in every hand (scripts/record-party-strokes.mjs: a recording is played with the blade fast in the right one)
export const HILTS=new WeakMap();
// The hint for this moment of the sword, eighteen numbers: which way the right elbow, the right hand, the left elbow and the left hand point; then for the
// right and for the left how the hilt lies in the hand and how the collar bone goes, ahead and up. A moment is 22 letters: two an angle, one a number.
const LETTERS='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',read=new Map(),MOMENT=22;
const digit=(text,i)=>LETTERS.indexOf(text[i]),angle=(text,i)=>(digit(text,i)*64+digit(text,i+1))/4096;
function told(text){
 let row=read.get(text);if(row)return row;const n=text.length/MOMENT;row=new Float32Array(n*18);
 for(let m=0;m<n;m++){const at=m*MOMENT;for(let i=0;i<4;i++){const az=angle(text,at+i*4)*2*Math.PI,el=(angle(text,at+i*4+2)-.5)*Math.PI,k=m*18+i*3;row[k]=cos(az)*cos(el);row[k+1]=sin(az)*cos(el);row[k+2]=sin(el);}for(let i=0;i<6;i++)row[m*18+12+i]=i%3?digit(text,at+16+i)*.01-.27:digit(text,at+16+i)*D;}
 read.set(text,row);return row;
}
// Which way it goes: by name, looked up once.
const named=new Map(),TAPS=['*tap','*tap low','*tap first','*tap first low'];// (tap-cuts.js)
function routeOf(from,to,transition,run=false){
 const arc=transition?.arcStyle??'',blow=arc==='wide_deflect'?transition.blowDown?1:transition.blowBack?transition.blowSide<0?2:3:transition.blowSide<0?4:5:arc==='thrust'?6:arc==='wrestle_throw'?7:arc==='execute_neck'?8:arc==='spin_cleave'?9:arc==='tap'?11+(transition.low?1:0)+(transition.first?2:0):transition?.answers&&transition.kind?10:0;
 let rows=named.get(from);if(!rows)named.set(from,rows=new Map());let ways=rows.get(to);if(!ways)rows.set(to,ways=[]);
 // (a run carries the hilt otherwise: where it has a way of its own, that)
 if(run&&(blow===0||blow>=9)){const own=ways[20]??=ROUTES['run '+from+'>'+to]??'';if(own)return own;}
 return ways[blow]??=ROUTES[blow>=11&&ROUTES[from+'>'+to+TAPS[blow-11]]?from+'>'+to+TAPS[blow-11]:blow>=11&&ROUTES[from+'>'+to+'*tap']?from+'>'+to+'*tap':blow===10&&ROUTES[from+'>'+to+'*answer']?from+'>'+to+'*answer':blow===9&&ROUTES[from+'>'+to+'*spin']?from+'>'+to+'*spin':blow===0||blow>=9?from+'>'+to:blow===6?from+'*thrust':blow===7?'*wrestle_throw':blow===8?'*execute_neck':from+'*wide_deflect '+['down','backleft','backright','left','right'][blow-1]]??'';
}
// How the chest goes with the arms in each guard: turned to the left, bent ahead, leaning to the right (degrees; found with the arms' ways).
const CHEST={zwerch_hub:[-22,13,3],ochs_right:[-18,2,7],zwerch_right:[-21,19,-5],pflug_right:[-20,20,0],alber:[-22,21,-7],pflug_left:[21,19,1],zwerch_left:[20,5,16],ochs_left:[20,16,-17],vom_tag:[17,18,16]};
// A guard that rests elsewhere than its cuts begin and end (Alber: meisterhau-data.js `rest`): its chest there (HOMES are its arms there), and its arms before it has sunk so far or where another
// blade holds it back.
const RESTS={alber:[2,22,6]};
export const ABOVE=Object.freeze({alber:'0DP5ozrYqfqUBUKG3Wicoj'});
// rest: 0..1, how much of the sword's place is that one. (After a blow the chest is there before the sword: a shorter arm than hers, Joachim's, keeps its hand on the hilt.)
export function chestHint(state,out,rest=0){
 const to=CHEST[state.currentGuard]??CHEST.zwerch_hub,moving=state.mode==='lever_move'||state.mode==='lever_deflect',from=moving?CHEST[state.fromGuard]??to:to,p=clamp(state.phase,0,1),u=moving?p*p*(3-2*p):1,at=!(rest>0)?null:RESTS[state.currentGuard]?state.currentGuard:RESTS[state.fromGuard]?state.fromGuard:null,lead=state.transition?.isStrike&&at===state.currentGuard?2-rest:1;
 for(let i=0;i<3;i++){let v=from[i]+(to[i]-from[i])*u;if(at)v+=(RESTS[at][i]-CHEST[at][i])*rest*lead;out[i]+=(v*D-out[i])*.2;}return out;
}
// A direction on its way from one to the other by the shortest turn (three numbers from i on).
function between(a,b,i,s,out){
 const x=a[i],y=a[i+1],z=a[i+2],u=b[i],v=b[i+1],w=b[i+2],turn=Math.acos(clamp((x*u+y*v+z*w)/((hypot(x,y,z)*hypot(u,v,w))||1),-1,1)),k=sin(turn),p=k>.02?sin((1-s)*turn)/k:1-s,q=k>.02?sin(s*turn)/k:s;out[i]=x*p+u*q;out[i+1]=y*p+v*q;out[i+2]=z*p+w*q;
}
const TAP_LATE=.32;// (longsword-biomechanics.js tapPath: until there the sword comes from where it was)
const RUNS=Object.fromEntries(Object.keys(HOMES).map(id=>[id,HOMES['run '+id]??null]));
// Another number for every other road: a hold after a move, a move broken off for another.
export const swordRoad=state=>(state.pivotSeq??0)*2+(state.mode==='lever_move'||state.mode==='lever_deflect'?1:0);
// run: the legs run under the guard and the chest leans with them. rest: as in chestHint.
export function swordHint(state,out,run=false,rest=1){
 const moving=state.mode==='lever_move'||state.mode==='lever_deflect',to=told((run?RUNS[state.currentGuard]:null)??HOMES[state.currentGuard]??HOMES.zwerch_hub);if(!moving){out.set(to);const above=rest<1?ABOVE[state.currentGuard]:null;if(above){const at=told(above);for(let i=0;i<18;i++)out[i]+=(at[i]-out[i])*(1-rest);}return out;}
 const p=clamp(state.phase,0,1),home=state.transition?.home,own=home&&home!==state.fromGuard&&ROUTES[state.fromGuard+'>'+state.toGuard+TAPS[state.transition.low?3:2]],route=own||routeOf(home??state.fromGuard,state.toGuard,state.transition,run),last=ROUTE_PHASES.length-1;
 if(!route){const from=told(HOMES[state.fromGuard]??HOMES.zwerch_hub),u=p*p*(3-2*p);for(let i=0;i<18;i++)out[i]=from[i]+(to[i]-from[i])*u;return out;}
 const row=told(route);let k=0;while(k<last-1&&p>ROUTE_PHASES[k+1])k++;const u=clamp((p-ROUTE_PHASES[k])/(ROUTE_PHASES[k+1]-ROUTE_PHASES[k]),0,1);
 for(let i=0;i<18;i++)out[i]=row[k*18+i]+(row[k*18+18+i]-row[k*18+i])*u;
 // (a cut of the normal attack out of another guard than its own: from the arms of that one)
 if(home&&home!==state.fromGuard&&!own&&p<TAP_LATE){const from=told(HOMES[state.fromGuard]??HOMES[home]),s=tapGone(p,TAP_LATE);for(let i=0;i<12;i+=3)between(from,out,i,s,out);for(let i=12;i<18;i++)out[i]=from[i]+(out[i]-from[i])*s;}
 return out;
}

// A fist round the hilt (its half 11 mm, a gloved finger's 11 mm): how far each finger's three joints fold from the bind pose, index to little finger, then
// the thumb across from them (its root: folded, brought over; then its two joints). Degrees, for a hilt square to the forearm and
// four steps aslant (right 11.5 each, left 12). The fingers' ends lie 0 to 4 mm off the hilt's face, and none in the crossguard.
export const FISTS=Object.freeze({
 right:[
  [81,7,67,87,10,72,82,12,55,59,4,42,-34,43,23,56],
  [67,16,65,82,15,70,86,6,57,67,4,34,-30,43,7,54],
  [53,22,54,76,19,70,87,4,57,74,4,26,-29,44,1,45],
  [39,30,33,66,24,71,87,4,57,79,4,19,-28,44,0,21],
  [83,31,73,52,29,72,85,4,59,83,4,14,-27,41,0,0]],
 left:[
  [47,63,57,72,45,68,62,45,64,36,33,46,-21,8,22,0],
  [26,64,60,66,50,63,65,46,61,51,29,48,-23,-6,24,3],
  [8,45,72,58,55,60,68,45,59,62,27,45,-25,-18,30,3],
  [3,5,57,44,59,59,68,47,55,72,23,41,-30,-28,40,0],
  [-2,2,1,27,53,70,66,50,52,80,20,36,-32,-36,45,0]],
});
const NAMES=['Index','Middle','Ring','Pinky'];
// bones: joint-settle.js rows; name: Left or Right; along, thumb, palm: the hand's own directions in the bind pose's space.
export function createFist(bones,name,along,palm){
 const row=n=>bones.find(b=>b.name===n),hand=row(name+'Hand'),table=FISTS[name.toLowerCase()],parts=[],turn=new Quaternion(),half=new Quaternion();if(!hand?.restQ)return null;
 const add=(joint,up,axis,k,over=-1)=>{const back=joint.restQ.clone().conjugateInPlace();parts.push({node:joint.node,k,over,rest:up.restQ.clone().conjugateInPlace().multiply(joint.restQ).normalize(),axis:axis.applyRotationQuaternion(back),across:palm.applyRotationQuaternion(back),q:new Quaternion(),was:new Quaternion()});};
 const way=(a,b)=>b.restP.subtract(a.restP).normalize();
 for(let i=0;i<5;i++){const f=NAMES[i]??'Thumb',j=[1,2,3].map(k=>row(name+'Hand'+f+k));if(j.some(x=>!x?.restQ))return null;const axis=Vector3.Cross(way(j[0],j[1]),palm).normalize();
  for(let k=0;k<3;k++)add(j[k],k?j[k-1]:hand,axis,i<4?i*3+k:k?13+k:12,i===4&&k===0?13:-1);}
 let slant=NaN;
 return {
  parts,
  // slant in radians. weight: how much of it over what the clip has.
  close(aslant,weight){
   if(!(abs(aslant-slant)<.017)){slant=aslant;const at=clamp(slant/D/(name==='Left'?12:11.5),0,3.999),i=Math.floor(at),u=at-i,a=table[i],b=table[i+1];
    for(const p of parts){Quaternion.RotationAxisToRef(p.axis,(a[p.k]+(b[p.k]-a[p.k])*u)*D,turn);if(p.over>=0){Quaternion.RotationAxisToRef(p.across,(a[p.over]+(b[p.over]-a[p.over])*u)*D,half);half.multiplyToRef(turn,turn);}p.rest.multiplyToRef(turn,p.q);p.q.normalize();}
   }
   if(weight>=.9999)for(let i=0;i<parts.length;i++){const p=parts[i],node=p.node,q=node.rotationQuaternion;p.was.copyFrom(q);q.copyFrom(p.q);node.markAsDirty();}
   else for(let i=0;i<parts.length;i++){const p=parts[i],q=p.node.rotationQuaternion;p.was.copyFrom(q);Quaternion.SlerpToRef(p.was,p.q,weight,q);p.node.markAsDirty();}
  },
  open(){for(let i=0;i<parts.length;i++){const p=parts[i];p.node.rotationQuaternion.copyFrom(p.was);p.node.markAsDirty();}},
 };
}
