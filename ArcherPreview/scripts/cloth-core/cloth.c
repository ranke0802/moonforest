// cloth.c : one step of the cape (src/v03/cape-cloth-sim.js, advance() and what it calls), line by line, for src/v03/cloth-core.js (2026-12-30).
// Built by build.sh into src/v03/cloth-core-wasm.js. Places are kept in 32 bits and worked on in 64, as Float32Array does in the script; every sum is
// written in the script's order, nothing is fused or rearranged: the cape comes out the same to the last bit (tests/v04-cloth-core.test.js).
// Whoever changes the solver in the script changes it here too: the test compares the two.
#include <wasm_simd128.h>
typedef float f32; typedef double f64; typedef int i32;
#define EXPORT(n) __attribute__((export_name(#n)))
#define IMPORT(n) __attribute__((import_module("env"),import_name(#n)))
IMPORT(sin) f64 js_sin(f64); IMPORT(cos) f64 js_cos(f64); IMPORT(exp) f64 js_exp(f64); IMPORT(pow) f64 js_pow(f64,f64); IMPORT(mod) f64 js_mod(f64,f64);
#define ABS __builtin_fabs
#define SQRT __builtin_sqrt
static inline f64 MAX(f64 a,f64 b){return __builtin_wasm_max_f64(a,b);}
static inline f64 MIN(f64 a,f64 b){return __builtin_wasm_min_f64(a,b);}
static inline f64 clamp(f64 v,f64 lo,f64 hi){return MAX(lo,MIN(hi,v));}
#define PI 3.141592653589793
#define INF __builtin_inf()
// plain-length.js (Math.hypot, step by step); for nothing, the endless and the nameless as Math.hypot answers.
static f64 length2(f64 x,f64 y){x=ABS(x);y=ABS(y);const f64 most=x>y?x:y;if(!(most>0&&most<INF))return x==INF||y==INF?INF:x!=x||y!=y?x+y:0;x/=most;y/=most;return SQRT(x*x+y*y)*most;}
static f64 length3(f64 x,f64 y,f64 z){
 x=ABS(x);y=ABS(y);z=ABS(z);const f64 most=x>y?(x>z?x:z):(y>z?y:z);if(!(most>0&&most<INF))return x==INF||y==INF||z==INF?INF:x!=x||y!=y||z!=z?x+y+z:0;
 x/=most;y/=most;z/=most;const f64 first=x*x,second=y*y,both=first+second,lost=both-first-second;return SQRT(both+(z*z-lost))*most;
}
// The numbers of one cape: rows*cols particles. Everything lies in the memory of this instance, which belongs to one cape (MAXP particles, MAXC columns).
#define MAXP 256
#define MAXC 24
#define MAXCAP 64
static i32 rows,cols;
static f32 pos[MAXP*3],prev[MAXP*3],vel[MAXP*3],normals[MAXP*3],pin[MAXC*3],prevPin[MAXC*3],collar[MAXC*3];
static f32 segDown[MAXP],cumDown[MAXP],segAcross[MAXP],segShearA[MAXP],segShearB[MAXP],segBendDown[MAXP],segBendAcross[MAXP],invMass[MAXC*4];
static f32 capsules[MAXCAP*7],guard[18];
// What the script hands over with every step, and what the cape remembers between two.
static f64 in[40],state[4];
enum{H,CAPS,HASFLOOR,FLOOR,HASGUARD,HASTOP,VVX,VVY,VVZ,BX,BY,BZ,SCALE,DAMPING,GRAVITY,DRAGN,DRAGT,FLUTTERAMP,FLUTTERFREQ,WINDSCALE,SHEAR,BEND,ACROSS,COLLAR,LIFT,ITER,WINDX,WINDZ,WINDSPEED,GUST,FLUTTERBOOST};
enum{CLOCK,PHASE1,PHASE2,SMOOTH};
EXPORT(where) void* where(i32 what){switch(what){case 0:return pos;case 1:return prev;case 2:return vel;case 3:return normals;case 4:return pin;case 5:return prevPin;case 6:return segDown;case 7:return cumDown;case 8:return segAcross;case 9:return segShearA;case 10:return segShearB;case 11:return segBendDown;case 12:return segBendAcross;case 13:return invMass;case 14:return capsules;case 15:return guard;case 16:return in;case 17:return state;}return 0;}
EXPORT(shape) i32 shape(i32 r,i32 c){if(r*c>MAXP||c>MAXC||r>MAXC*4)return 0;rows=r;cols=c;return MAXCAP;}

static inline void solve(i32 iA,i32 iB,f64 wA,f64 wB,f64 minLen,f64 maxLen,f64 stiffness){
 const f64 wSum=wA+wB;if(wSum<=1e-9)return;
 const i32 oA=iA*3,oB=iB*3;const f64 dx=(f64)pos[oB]-pos[oA],dy=(f64)pos[oB+1]-pos[oA+1],dz=(f64)pos[oB+2]-pos[oA+2],dd=dx*dx+dy*dy+dz*dz;
 if(dd<=1e-14||dd<maxLen*maxLen*(1-1e-12)&&dd>minLen*minLen*(1+1e-12))return;   // surely between the two: the root is not needed to see it
 const f64 d=SQRT(dd);f64 target;if(d>maxLen)target=maxLen;else if(d<minLen)target=minLen;else return;
 const f64 corr=((d-target)/d)*stiffness/wSum;
 if(wA>0){const f64 s=corr*wA;pos[oA]=(f32)(pos[oA]+dx*s);pos[oA+1]=(f32)(pos[oA+1]+dy*s);pos[oA+2]=(f32)(pos[oA+2]+dz*s);}
 if(wB>0){const f64 s=corr*wB;pos[oB]=(f32)(pos[oB]-dx*s);pos[oB+1]=(f32)(pos[oB+1]-dy*s);pos[oB+2]=(f32)(pos[oB+2]-dz*s);}
}
static void tethers(f64 scale,f64 maxSegMul,f64 maxLraMul,i32 rev,i32 clampHoriz){
 for(i32 r=1;r<rows;r++)for(i32 c=0;c<cols;c++){
  const i32 pO=c*3,o=(r*cols+c)*3;const f64 maxD=(f64)cumDown[r*cols+c]*scale*maxLraMul,dx=(f64)pos[o]-pos[pO],dy=(f64)pos[o+1]-pos[pO+1],dz=(f64)pos[o+2]-pos[pO+2],dd=dx*dx+dy*dy+dz*dz;
  if(dd>maxD*maxD){const f64 s=maxD/SQRT(dd);pos[o]=(f32)(pos[pO]+dx*s);pos[o+1]=(f32)(pos[pO+1]+dy*s);pos[o+2]=(f32)(pos[pO+2]+dz*s);}
 }
 for(i32 r=1;r<rows;r++)for(i32 c=0;c<cols;c++){
  const i32 uO=((r-1)*cols+c)*3,o=(r*cols+c)*3;const f64 maxL=(f64)segDown[(r-1)*cols+c]*scale*maxSegMul,dx=(f64)pos[o]-pos[uO],dy=(f64)pos[o+1]-pos[uO+1],dz=(f64)pos[o+2]-pos[uO+2],dd=dx*dx+dy*dy+dz*dz;
  if(dd>maxL*maxL){const f64 s=maxL/SQRT(dd);pos[o]=(f32)(pos[uO]+dx*s);pos[o+1]=(f32)(pos[uO+1]+dy*s);pos[o+2]=(f32)(pos[uO+2]+dz*s);}
 }
 if(!clampHoriz)return;
 for(i32 r=1;r<rows;r++)for(i32 step=0;step<cols-1;step++){
  const i32 c=rev?(cols-2-step):step,oA=(r*cols+c)*3,oB=(r*cols+c+1)*3;const f64 maxW=(f64)segAcross[r*(cols-1)+c]*scale*1.12,dx=(f64)pos[oB]-pos[oA],dy=(f64)pos[oB+1]-pos[oA+1],dz=(f64)pos[oB+2]-pos[oA+2],dd=dx*dx+dy*dy+dz*dz;
  if(dd>maxW*maxW){const f64 corr=0.5*(1-maxW/SQRT(dd));pos[oA]=(f32)(pos[oA]+dx*corr);pos[oA+1]=(f32)(pos[oA+1]+dy*corr);pos[oA+2]=(f32)(pos[oA+2]+dz*corr);pos[oB]=(f32)(pos[oB]-dx*corr);pos[oB+1]=(f32)(pos[oB+1]-dy*corr);pos[oB+2]=(f32)(pos[oB+2]-dz*corr);}
 }
}
// The room each collider takes up, four at a time: a particle outside of it (with a millimetre to spare, far more than 32 bits round off within 8 km) cannot be
// inside the collider, so the exact question below is only asked of those it may meet. Laid out once a step: the colliders stand still within it.
static f32 box[6][MAXCAP+4] __attribute__((aligned(16)));
static void rooms(i32 n){
 i32 i=0;for(;i<n;i++){const f32*b=capsules+i*7;const f64 rad=ABS((f64)b[6])+1e-3;for(i32 k=0;k<3;k++){const f64 p=b[k],q=b[k+3];box[k][i]=(f32)(MIN(p,q)-rad);box[k+3][i]=(f32)(MAX(p,q)+rad);}}
 for(;i&3;i++)for(i32 k=0;k<3;k++){box[k][i]=(f32)INF;box[k+3][i]=(f32)-INF;}
}
static inline i32 near(i32 at,v128_t x,v128_t y,v128_t z){
 return wasm_i32x4_bitmask(wasm_v128_and(wasm_v128_and(wasm_v128_and(wasm_f32x4_gt(x,wasm_v128_load(box[0]+at)),wasm_f32x4_lt(x,wasm_v128_load(box[3]+at))),wasm_v128_and(wasm_f32x4_gt(z,wasm_v128_load(box[2]+at)),wasm_f32x4_lt(z,wasm_v128_load(box[5]+at)))),wasm_v128_and(wasm_f32x4_gt(y,wasm_v128_load(box[1]+at)),wasm_f32x4_lt(y,wasm_v128_load(box[4]+at)))));
}
static void project(i32 capsuleCount,f64 scale){
 const i32 hasGuard=in[HASGUARD]!=0,hasTop=in[HASTOP]!=0,hasFloor=in[HASFLOOR]!=0;const f64 low=hasFloor?in[FLOOR]:0;
 const f64 gox=hasGuard?guard[0]:0,goy=hasGuard?guard[1]:0,goz=hasGuard?guard[2]:0,gfx=hasGuard?guard[3]:0,gfy=hasGuard?guard[4]:0,gfz=hasGuard?guard[5]:1,grx=hasGuard?guard[6]:1,gry=hasGuard?guard[7]:0,grz=hasGuard?guard[8]:0;
 const f64 hipsY=hasGuard?guard[9]:0,neckY=hasGuard?guard[10]:2,torsoHalfW=hasGuard?guard[11]:0.24,legHalfW=hasGuard?guard[12]:0.20,torsoBackZ=hasGuard?guard[13]:-0.08,legBackZ=hasGuard?guard[14]:-0.03;
 const f64 topX=hasTop?guard[15]:gox,topY=hasTop?guard[16]:goy+0.25,topZ=hasTop?guard[17]:goz,invSpanY=1/MAX(0.06,topY-goy);
 const i32 upright=!hasTop||(topY-goy)>0.08*scale;const f64 shY=pin[(cols>>1)*3+1],headTopY=neckY+0.65*scale,headHalfW=MAX(torsoHalfW,0.255*scale),headRampStart=neckY-0.02*scale,headRampInv=1/MAX(0.02,0.08*scale);
 for(i32 r=1;r<rows;r++)for(i32 c=0;c<cols;c++){
  const i32 o=(r*cols+c)*3;f64 x=pos[o],y=pos[o+1],z=pos[o+2];
  if(hasGuard&&y<=(upright?headTopY:neckY+0.08)){
   const f64 tSpine=hasTop?MAX(0,MIN(1,(y-goy)*invSpanY)):0,ox=gox+(topX-gox)*tSpine,oy=goy+(topY-goy)*tSpine,oz=goz+(topZ-goz)*tSpine,rx=x-ox,ry=y-oy,rz=z-oz,lat=rx*grx+ry*gry+rz*grz,fwd=rx*gfx+ry*gfy+rz*gfz;
   const i32 inHead=upright&&y>headRampStart,inTorso=y>=hipsY-0.14;f64 halfW,backLimit,curveAmt;
   if(inHead){const f64 headT=MAX(0,MIN(1,(y-headRampStart)*headRampInv));halfW=torsoHalfW+(headHalfW-torsoHalfW)*headT;backLimit=torsoBackZ-(0.092*scale)*headT;curveAmt=(0.048-0.024*headT)*scale;}
   else{halfW=inTorso?torsoHalfW:legHalfW;backLimit=inTorso?torsoBackZ:legBackZ;curveAmt=inTorso?0.048:0.036;}
   const f64 absLat=ABS(lat);
   if(absLat<halfW&&fwd>backLimit){const f64 edgeT=absLat/halfW,curved=backLimit+edgeT*edgeT*curveAmt;if(fwd>curved){const f64 push=curved-fwd;x+=gfx*push;y+=gfy*push;z+=gfz*push;}}
  }
  v128_t X=wasm_f32x4_splat((f32)x),Y=wasm_f32x4_splat((f32)y),Z=wasm_f32x4_splat((f32)z);
  for(i32 at=0;at<capsuleCount;at+=4)for(i32 may=near(at,X,Y,Z);may;){
   const i32 bit=__builtin_ctz(may),n=at+bit;may&=may-1;
   const f32*b=capsules+n*7;const f64 ax=b[0],ay=b[1],az=b[2],bx=b[3],by=b[4],bz=b[5],rad=b[6],abx=bx-ax,aby=by-ay,abz=bz-az,abLenSq=abx*abx+aby*aby+abz*abz;
   f64 t=0;if(abLenSq>1e-10){t=((x-ax)*abx+(y-ay)*aby+(z-az)*abz)/abLenSq;if(t<0)t=0;else if(t>1)t=1;}
   const f64 cx=ax+abx*t,cy=ay+aby*t,cz=az+abz*t,dx=x-cx,dy=y-cy,dz=z-cz,dSq=dx*dx+dy*dy+dz*dz;
   if(!(dSq<rad*rad))continue;
   if(dSq>1e-12){const f64 s=rad/SQRT(dSq);x=cx+dx*s;y=cy+dy*s;z=cz+dz*s;}else if(hasGuard){x=cx-gfx*rad;y=cy-gfy*rad;z=cz-gfz*rad;}else continue;
   // Pushed out of this one it stands elsewhere: the rest are asked again.
   X=wasm_f32x4_splat((f32)x);Y=wasm_f32x4_splat((f32)y);Z=wasm_f32x4_splat((f32)z);may=near(at,X,Y,Z)&~((2<<bit)-1);
  }
  if(hasGuard&&y>=hipsY-0.14&&y<=(upright?headTopY:neckY+0.05)){
   const f64 tSpine=hasTop?MAX(0,MIN(1,(y-goy)*invSpanY)):0,ox=gox+(topX-gox)*tSpine,oy=goy+(topY-goy)*tSpine,oz=goz+(topZ-goz)*tSpine,rx=x-ox,ry=y-oy,rz=z-oz,lat=rx*grx+ry*gry+rz*grz,fwd=rx*gfx+ry*gfy+rz*gfz;
   if(upright&&y>headRampStart){
    const f64 headT=MAX(0,MIN(1,(y-headRampStart)*headRampInv)),halfW=(torsoHalfW+(headHalfW-torsoHalfW)*headT)*0.96,limit=torsoBackZ+0.04*(1-headT)-(0.080*scale)*headT;
    if(ABS(lat)<halfW&&fwd>limit){const f64 push=limit-fwd;x+=gfx*push;y+=gfy*push;z+=gfz*push;}
   }else if(ABS(lat)<torsoHalfW*0.92&&fwd>torsoBackZ+0.04){const f64 push=(torsoBackZ+0.04)-fwd;x+=gfx*push;y+=gfy*push;z+=gfz*push;}
  }
  if(hasGuard&&upright){
   const f64 rearDist=-((x-topX)*gfx+(z-topZ)*gfz),baseRise=(r==1?-0.008:0.012)*scale,clearBack=0.26*scale,arcLift=rearDist>clearBack?MIN(0.24*scale,(rearDist-clearBack)*0.40):0,maxY=shY+baseRise+arcLift;
   if(y>maxY){const f64 excess=y-maxY;y=maxY;const f64 backPush=MIN(0.14*scale,excess*0.42);x-=gfx*backPush;z-=gfz*backPush;}
  }
  if(hasFloor&&y<low)y=low;
  pos[o]=(f32)x;pos[o+1]=(f32)y;pos[o+2]=(f32)z;
 }
}
EXPORT(faces) void faces(void){
 for(i32 r=0;r<rows;r++){
  const i32 rUp=r>0?r-1:0,rDn=r<rows-1?r+1:rows-1;
  for(i32 c=0;c<cols;c++){
   const i32 cL=c>0?c-1:0,cR=c<cols-1?c+1:cols-1,oL=(r*cols+cL)*3,oR=(r*cols+cR)*3,oU=(rUp*cols+c)*3,oD=(rDn*cols+c)*3,o=(r*cols+c)*3;
   const f64 ux=(f64)pos[oR]-pos[oL],uy=(f64)pos[oR+1]-pos[oL+1],uz=(f64)pos[oR+2]-pos[oL+2],vx=(f64)pos[oD]-pos[oU],vy=(f64)pos[oD+1]-pos[oU+1],vz=(f64)pos[oD+2]-pos[oU+2];
   const f64 nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,nLen=length3(nx,ny,nz);
   if(nLen>1e-8){normals[o]=(f32)(nx/nLen);normals[o+1]=(f32)(ny/nLen);normals[o+2]=(f32)(nz/nLen);}else{normals[o]=0;normals[o+1]=0;normals[o+2]=-1;}
  }
 }
}
EXPORT(advance) void advance(void){
 const f64 h=in[H],scale=in[SCALE];const i32 capsuleCount=(i32)in[CAPS],count=rows*cols;
 state[CLOCK]+=h;const f64 clock=state[CLOCK],invH=1/h,dampPow=js_pow(clamp(in[DAMPING],0.85,0.999),h*60);const i32 mid=(cols>>1)*3;
 for(i32 c=0;c<cols;c++){const i32 o=c*3;pos[o]=pin[o];pos[o+1]=pin[o+1];pos[o+2]=pin[o+2];prev[o]=pin[o];prev[o+1]=pin[o+1];prev[o+2]=pin[o+2];vel[o]=0;vel[o+1]=0;vel[o+2]=0;}
 const f64 shAx=(f64)pin[(cols-1)*3]-pin[0],shAz=(f64)pin[(cols-1)*3+2]-pin[2];f64 bnx=shAz,bnz=-shAx;const f64 bLen=length2(bnx,bnz);
 if(bLen>1e-5){bnx/=bLen;bnz/=bLen;}else{f64 fb=length3(in[BX],in[BY],in[BZ]);if(!(fb>0||fb<0))fb=1;bnx=in[BX]/fb;bnz=in[BZ]/fb;}
 f64 wLen=length2(in[WINDX],in[WINDZ]);if(!(wLen>0||wLen<0))wLen=1;
 const f64 wDirX=in[WINDX]/wLen,wDirZ=in[WINDZ]/wLen,wBase=MAX(0,in[WINDSPEED]*in[WINDSCALE]),vvx=in[VVX],vvy=in[VVY],vvz=in[VVZ];
 const f64 shVx=((f64)pin[mid]-prevPin[mid])*invH,shVy=((f64)pin[mid+1]-prevPin[mid+1])*invH,shVz=((f64)pin[mid+2]-prevPin[mid+2])*invH,shVyK=1-js_exp(-h*22);
 state[SMOOTH]+=(shVy-state[SMOOTH])*shVyK;const f64 smooth=state[SMOOTH],flow=length2(wDirX*wBase-vvx-shVx,wDirZ*wBase-vvz-shVz),fMul=in[FLUTTERFREQ];
 state[PHASE1]+=h*(3.4+flow*1.35)*fMul;state[PHASE2]+=h*(5.8+flow*2.15)*fMul;
 if(state[PHASE1]>1e5)state[PHASE1]=js_mod(state[PHASE1],PI*2);if(state[PHASE2]>1e5)state[PHASE2]=js_mod(state[PHASE2],PI*2);
 const f64 phase1=state[PHASE1],phase2=state[PHASE2];
 faces();rooms(capsuleCount);
 for(i32 c=0;c<cols;c++){const i32 o=c*3;const f64 d1=(f64)segDown[c]*scale;collar[o]=(f32)(pin[o]+bnx*(d1*0.28));collar[o+1]=(f32)(pin[o+1]-d1*0.94);collar[o+2]=(f32)(pin[o+2]+bnz*(d1*0.28));}
 const f64 grav=in[GRAVITY],dragN=in[DRAGN],dragT=in[DRAGT],flutterBase=in[FLUTTERAMP]*in[FLUTTERBOOST]*(0.52+MIN(1.8,flow*0.24)),liftK=in[LIFT]*MIN(1.2,flow*0.20),shY=pin[mid+1],halfCols=(cols-1)*0.5,rowStepScale=8/MAX(1,rows-1);
 const f64 fallSpeed=MAX(0,-smooth-1.45),fallBlend=clamp(fallSpeed/2.0,0,1),fallExtraGrav=MIN(14.5,fallSpeed*2.3),fallBackAccel=MIN(28.0,fallSpeed*4.2);
 for(i32 r=1;r<rows;r++){
  const f64 rowFrac=(f64)r/(rows-1),rNorm=r*rowStepScale,rw=js_sin(rowFrac*PI*0.82)*(0.65+0.55*rowFrac),tRow=clock-rNorm*0.048;
  const f64 gustMod=1+in[GUST]*(0.52*js_sin(tRow*1.25)+0.30*js_sin(tRow*2.55+0.9)+0.16*js_cos(tRow*0.58)),wMag=wBase*gustMod,airX=wDirX*wMag-vvx,airY=-vvy+smooth*0.52*fallBlend,airZ=wDirZ*wMag-vvz,rowFallBack=fallBackAccel*(0.45+0.55*rowFrac);
  for(i32 c=0;c<cols;c++){
   const i32 o=(r*cols+c)*3;const f64 x=pos[o],y=pos[o+1],z=pos[o+2],vx=(x-prev[o])*invH*dampPow,vy=(y-prev[o+1])*invH*dampPow,vz=(z-prev[o+2])*invH*dampPow;
   const f64 rvx=airX-vx,rvy=airY-vy,rvz=airZ-vz,nx=normals[o],ny=normals[o+1],nz=normals[o+2],vn=rvx*nx+rvy*ny+rvz*nz,absVn=ABS(vn),normalPush=vn*dragN*(0.36+0.64*(absVn/(2.8+absVn)));
   f64 ax=nx*normalPush+rvx*dragT,aeroY=ny*normalPush+rvy*dragT+liftK*rw*grav*0.25;
   const f64 aeroStart=fallSpeed>0?shY-0.18*scale:shY-0.14*scale,aeroEnd=fallSpeed>0?shY-0.01*scale:shY+0.02*scale;
   if(aeroY>0&&y>aeroStart){const f64 cap=clamp((aeroEnd-y)/MAX(0.02,aeroEnd-aeroStart),0,1);aeroY*=cap;}
   f64 vyCapped=vy;
   if(fallSpeed>0&&y>shY-0.12*scale&&vyCapped>shVy+0.9){const f64 upBlend=clamp((y-(shY-0.12*scale))/(0.16*scale),0,1),targetVy=shVy+0.9;vyCapped=vyCapped+(targetVy-vyCapped)*(0.55*upBlend);}
   else if(y>shY+0.05*scale&&vyCapped>shVy+2.2)vyCapped=shVy+2.2+(vyCapped-(shVy+2.2))*0.25;
   f64 ay=-(grav+fallExtraGrav)+aeroY,az=nz*normalPush+rvz*dragT;
   if(rowFallBack>0){ax+=bnx*rowFallBack;az+=bnz*rowFallBack;}
   const f64 colOff=(c-halfCols)*(2/MAX(1,halfCols)),w1=js_sin(phase1-rNorm*0.52+ABS(colOff)*0.34),w2=js_sin(phase2-rNorm*0.92+colOff*0.48),waveForce=(w1*0.80+w2*0.20)*flutterBase*rw;
   ax+=nx*waveForce;ay+=ny*waveForce*0.26;az+=nz*waveForce;
   if(r==1&&in[COLLAR]>0){const f64 cg=in[COLLAR]*36;ax+=(collar[c*3]-x)*cg;ay+=(collar[c*3+1]-y)*cg;az+=(collar[c*3+2]-z)*cg;}
   const f64 aSq=ax*ax+ay*ay+az*az;if(aSq>180*180){const f64 s=180/SQRT(aSq);ax*=s;ay*=s;az*=s;}
   prev[o]=(f32)x;prev[o+1]=(f32)y;prev[o+2]=(f32)z;
   pos[o]=(f32)(x+(vx+ax*h)*h);pos[o+1]=(f32)(y+(vyCapped+ay*h)*h);pos[o+2]=(f32)(z+(vz+az*h)*h);
  }
 }
 const i32 iters=(i32)in[ITER],meets=capsuleCount>0||in[HASFLOOR]!=0||in[HASGUARD]!=0;const f64 acrossK=clamp(in[ACROSS],0.1,1),shearK=clamp(in[SHEAR],0,0.9),bendK=clamp(in[BEND],0,0.6);
 for(i32 iter=0;iter<iters;iter++){
  for(i32 r=1;r<rows;r++){const f64 wU=invMass[r-1],wD=invMass[r];for(i32 c=0;c<cols;c++){const f64 L=(f64)segDown[(r-1)*cols+c]*scale;solve((r-1)*cols+c,r*cols+c,wU,wD,L*0.95,L*1.015,0.95);}}
  const i32 rev=(iter&1)==1;
  for(i32 r=1;r<rows;r++){const f64 w=invMass[r];for(i32 step=0;step<cols-1;step++){const i32 c=rev?(cols-2-step):step;const f64 W=(f64)segAcross[r*(cols-1)+c]*scale;solve(r*cols+c,r*cols+c+1,w,w,W*0.91,W*1.03,acrossK);}}
  if(shearK>1e-4)for(i32 r=1;r<rows;r++){
   const f64 wU=invMass[r-1],wD=invMass[r];
   for(i32 step=0;step<cols-1;step++){
    const i32 c=rev?(cols-2-step):step;const f64 dA=(f64)segShearA[(r-1)*(cols-1)+c]*scale,dB=(f64)segShearB[(r-1)*(cols-1)+c]*scale;
    if(rev){solve((r-1)*cols+c+1,r*cols+c,wU,wD,dB*0.90,dB*1.05,shearK);solve((r-1)*cols+c,r*cols+c+1,wU,wD,dA*0.90,dA*1.05,shearK);}
    else{solve((r-1)*cols+c,r*cols+c+1,wU,wD,dA*0.90,dA*1.05,shearK);solve((r-1)*cols+c+1,r*cols+c,wU,wD,dB*0.90,dB*1.05,shearK);}
   }
  }
  if(bendK>1e-4){
   for(i32 r=2;r<rows;r++){const f64 wU=invMass[r-2],wD=invMass[r];for(i32 c=0;c<cols;c++){const f64 B=(f64)segBendDown[(r-2)*cols+c]*scale;solve((r-2)*cols+c,r*cols+c,wU,wD,B*0.82,B*1.02,bendK);}}
   for(i32 r=1;r<rows;r++){
    const f64 w=invMass[r],rf=(f64)r/(rows-1),minBendMul=cols>=9?(0.72+0.19*rf):0.78,rowBendK=cols>=9?(bendK*(0.75+0.65*rf)):(bendK*0.8);
    for(i32 c=0;c<cols-2;c++){const f64 B=(f64)segBendAcross[r*(cols-2)+c]*scale;solve(r*cols+c,r*cols+c+2,w,w,B*minBendMul,B*1.03,rowBendK);}
   }
  }
  if(meets)project(capsuleCount,scale);
 }
 for(i32 k=0;k<3;k++){tethers(scale,1.025,1.02,(k&1)==1,1);if(meets)project(capsuleCount,scale);}
 tethers(scale,1.035,1.025,0,0);
 faces();
 const f64 maxRelStep=7.2*h,maxRelStepSq=maxRelStep*maxRelStep,sx=shVx*h,sy=shVy*h,sz=shVz*h;
 for(i32 i=cols;i<count;i++){
  const i32 o=i*3;const f64 rx=((f64)pos[o]-prev[o])-sx,ry=((f64)pos[o+1]-prev[o+1])-sy,rz=((f64)pos[o+2]-prev[o+2])-sz,rSq=rx*rx+ry*ry+rz*rz;
  if(rSq>maxRelStepSq){const f64 s=maxRelStep/SQRT(rSq);prev[o]=(f32)(pos[o]-(sx+rx*s));prev[o+1]=(f32)(pos[o+1]-(sy+ry*s));prev[o+2]=(f32)(pos[o+2]-(sz+rz*s));}
  vel[o]=(f32)(((f64)pos[o]-prev[o])*invH);vel[o+1]=(f32)(((f64)pos[o+1]-prev[o+1])*invH);vel[o+2]=(f32)(((f64)pos[o+2]-prev[o+2])*invH);
 }
}
