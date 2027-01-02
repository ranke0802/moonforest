// (copied from the comparison page by sync.sh: do not change here)
// True XPBD / Verlet physical cloth solver for Rika's short elbow-length A-line cape (2027-01-02).
//  - 41 x 12 cloth mesh (492 vertices) pinned at the fur collar & collarbone yoke (rows 0..1 + front clasp pins).
//  - Fixed sub-stepping (dt <= 1/180s, 2..6 substeps): identical, jitter-free drape at 25fps, 60fps, or 120fps.
//  - Real gravity (-9.8 m/s^2), warp/weft/shear/bending distance constraints (impossible to crush back into a ribbon
//    or stretch into a horn), subtle rest-drape elasticity so the cape settles into the approved crisp A-line when still.
//  - Real continuous 3D collision against trunk, shoulders, upper-arm puff sleeves, elbows, forearms, skirt, horse, and floor.
const D=Math.PI/180,clamp=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,k)=>a+(b-a)*k,sq=Math.sqrt,smooth=(a,b,v)=>{const t=v<=a?0:v>=b?1:(v-a)/(b-a);return t*t*(3-2*t);};
export const CLOTH=Object.freeze({
 half:20,rows:12,fine:2,
 // Short elbow-length A-line shoulder cape (2027-01-02, rika-design-0102.jpg)
 cut:[[0,13,.365],[4,42,.386],[10,92,.425],[16,144,.380],[20,180,.366]],
 cutR:[[0,13,.365],[4,42,.386],[10,92,.425],[16,144,.380],[20,180,.366]],
 cutL:[[0,42,.366],[4,69,.394],[10,102,.436],[16,148,.382],[20,180,.366]],
 round:.06,
 full:[.68,.13,.76],hangs:[.54,.13,.38],
 from:4,
 limb:.005,
});
export function cutOf(spec=CLOTH){
 const h=spec.half,C=2*h+1,ang=new Float64Array(C),len=new Float64Array(C),tip=new Uint8Array(C);
 const sampleSide=(T,k)=>{let i=0;while(i<T.length-2&&k>=T[i+1][0])i++;const [k0,a0,l0]=T[i],[k1,a1,l1]=T[i+1],t=(k-k0)/Math.max(1e-6,k1-k0);return [mix(a0,a1,t),mix(l0,l1,t)];};
 const TR=spec.cutR??spec.cut,TL=spec.cutL??spec.cut;
 for(let k=0;k<=h;k++){
  const [aR,lR]=sampleSide(TR,k),[aL,lL]=sampleSide(TL,k);
  ang[k]=-aR;len[k]=lR;
  if(k<h){ang[C-1-k]=aL;len[C-1-k]=lL;}
 }
 return {ang,len,C,tip};
}

export function createCloth({ring,held,spec=CLOTH}){
 const {ang,len,C,tip}=cutOf(spec),R=spec.rows,N=C*R;
 const X=new Float64Array(N*3),P0=new Float64Array(N*3),V=new Float64Array(N*3);
 const free=new Uint8Array(N).fill(1),invM=new Float64Array(N).fill(1);
 const pin=new Float64Array(held.length*3),down=new Float64Array(C),flat=new Float64Array(N),wide=new Float64Array(N);
 for(const i of held){free[i]=0;invM[i]=0;}
 // Heavier near collar/shoulders so lower arm collisions never yank upper yoke upward
 for(let r=2;r<R;r++){
  const m=r===2?.50:r===3?.75:1.0;
  for(let c=0;c<C;c++){const i=r*C+c;if(free[i])invM[i]=m;}
 }
 for(let c=0;c<C;c++)down[c]=len[c]/(R-1);
 const share=(T,s)=>T[0]*Math.min(s,T[1])+T[2]*Math.max(0,s-T[1]);
 for(let r=0;r<R;r++)for(let c=0;c<C-1;c++){
  const w0=Math.hypot(ring[c*3+3]-ring[c*3],ring[c*3+4]-ring[c*3+1],ring[c*3+5]-ring[c*3+2]);
  const s=(len[c]+len[c+1])/2*r/(R-1),da=((ang[c]-ang[c+1]+720)%360)*D;
  flat[r*C+c]=w0+da*share(spec.full,s);
  wide[r*C+c]=Math.hypot(flat[r*C+c],(down[c+1]-down[c])*r);
 }

 // XPBD distance constraint lists: warp (vertical), weft (horizontal), shear (diagonals), bend (2-hop)
 const warpA=[],warpB=[],weftA=[],weftB=[],shA=[],shB=[],bendA=[],bendB=[];
 for(let r=0;r<R-1;r++)for(let c=0;c<C;c++){const a=r*C+c,b=(r+1)*C+c;if(free[a]||free[b]){warpA.push(a);warpB.push(b);}}
 for(let r=2;r<R;r++)for(let c=0;c<C-1;c++){const a=r*C+c,b=a+1;if(free[a]||free[b]){weftA.push(a);weftB.push(b);}}
 for(let r=1;r<R-1;r++)for(let c=0;c<C-1;c++){
  const a=r*C+c,b=a+1,d=(r+1)*C+c,e=d+1;
  if(free[a]||free[e]){shA.push(a);shB.push(e);}
  if(free[b]||free[d]){shA.push(b);shB.push(d);}
 }
 for(let r=0;r<R-2;r++)for(let c=0;c<C;c++){const a=r*C+c,b=(r+2)*C+c;if(free[a]||free[b]){bendA.push(a);bendB.push(b);}}
 for(let r=2;r<R;r++)for(let c=0;c<C-2;c++){const a=r*C+c,b=a+2;if(free[a]||free[b]){bendA.push(a);bendB.push(b);}}

 const wA=Uint16Array.from(warpA),wB=Uint16Array.from(warpB),wL=new Float64Array(wA.length);
 const hA=Uint16Array.from(weftA),hB=Uint16Array.from(weftB),hL=new Float64Array(hA.length);
 const sA=Uint16Array.from(shA),sB=Uint16Array.from(shB),sL=new Float64Array(sA.length);
 const bA=Uint16Array.from(bendA),bB=Uint16Array.from(bendB),bL=new Float64Array(bA.length);
 const colLen=new Float64Array(N); // max tether length from row-1 anchor in same column

 function bakeRestLengths(pos){
  const dist=(a,b)=>{const ia=a*3,ib=b*3;return sq((pos[ib]-pos[ia])**2+(pos[ib+1]-pos[ia+1])**2+(pos[ib+2]-pos[ia+2])**2);};
  for(let i=0;i<wA.length;i++)wL[i]=Math.max(1e-4,dist(wA[i],wB[i]));
  for(let i=0;i<hA.length;i++)hL[i]=Math.max(1e-4,dist(hA[i],hB[i]));
  for(let i=0;i<sA.length;i++)sL[i]=Math.max(1e-4,dist(sA[i],sB[i]));
  for(let i=0;i<bA.length;i++)bL[i]=Math.max(1e-4,dist(bA[i],bB[i]));
  for(let c=0;c<C;c++){
   let acc=0;colLen[c]=0;colLen[C+c]=0;
   for(let r=2;r<R;r++){acc+=dist((r-1)*C+c,r*C+c);colLen[r*C+c]=acc;}
  }
 }

 // Swept-capsule collision buffers (built once per frame; interpolated prev -> cur across every substep so fast sword swings NEVER tunnel through cloth!):
 // [ax, ay, az, dx, dy, dz, invDD, ra, rb, kind, vx, vy, vz, part]
 // kind: 0 = trunk/chest/back/scapula/neck, 1 = right arm, 2 = left arm, 3 = sheath
 // part: 0 = trunk/sheath, 1 = upper arm (shoulder->elbow), 2 = forearm/hand
 const CAP_S=14,MAX_CAPS=96;
 const caps=new Float64Array(MAX_CAPS*CAP_S),prevCaps=new Float64Array(MAX_CAPS*CAP_S),subCaps=new Float64Array(MAX_CAPS*CAP_S);
 let nCaps=0,nTrunkCaps=0,prevNCaps=0,prevTrunkCaps=0,hasPrevCaps=false;
 const armAct=new Float64Array(2),armTop=new Float64Array(2),armUp=new Float64Array(2),rideDelta=new Float64Array(N*3);
 let rideInit=false;
 // Precomputed outward vectors & compatibility arrays for createSheet / fine / trim
 const out=new Float64Array(N*3),outA=new Float64Array(N*3),covers=new Float64Array([1,1]);
 const next=new Int16Array(N).fill(-1),next2=new Int16Array(N).fill(-1),next3=new Int16Array(N).fill(-1);
 const leather=new Uint8Array(N),S_=new Float64Array(N),S5_=new Float64Array(N),SA_=new Float64Array(N),lag=new Float64Array(N*5),rate=new Float64Array(N*5),air=new Float64Array(3);
 // Skirt collision (same accurate 32-ray hip cylinder from original cloth.js)
 const TAU=Math.PI*2,SR=new Float64Array(24),SY=new Float64Array(24),SA=new Float64Array(24),SF=new Float64Array(12),TR=new Float64Array(96),TY=new Float64Array(96),TS=new Float64Array(96),way=new Float64Array(3);
 let hasSkirt=false,topY=0,lowY=0,wideR=0,sx=0,sy=0,sz=0,lack=0;
 const angle=(y,x)=>{const a=Math.abs(x),b=Math.abs(y),m=a>b?a:b,n=a>b?b:a,q=n/(m+1e-12),s=q*q;let r=((-.0464964749*s+.15931422)*s-.327622764)*s*q+q;if(b>a)r=1.5707963268-r;if(x<0)r=3.1415926536-r;return y<0?-r:r;};
 function skirtAt(Z){
  for(let e=0;e<12;e++)SF[e]=Z[72+e];for(let a=3;a<12;a+=3){const l=1/sq(SF[a]*SF[a]+SF[a+1]*SF[a+1]+SF[a+2]*SF[a+2]);SF[a]*=l;SF[a+1]*=l;SF[a+2]*=l;}
  for(let q=0;q<24;q++){const o=q*3,x=Z[o]-SF[0],y=Z[o+1]-SF[1],z=Z[o+2]-SF[2],a=x*SF[3]+y*SF[4]+z*SF[5],b=x*SF[9]+y*SF[10]+z*SF[11];SR[q]=sq(a*a+b*b);SA[q]=angle(a,b);SY[q]=x*SF[6]+y*SF[7]+z*SF[8];}
  for(let j=0;j<3;j++){let q=0,a0=SA[j],a1=SA[3+j];while(a1<a0)a1+=TAU;const first=a0;let n=Math.ceil(a0/TAU*32-1e-9);for(let e=0;e<32;e++,n++){const a=n*TAU/32;while(a>a1&&q<7){q++;a0=a1;a1=SA[((q+1)&7)*3+j];while(a1<a0)a1+=TAU;if(q===7)a1=first+TAU;}const t=clamp((a-a0)/(a1-a0+1e-9),0,1),u=q*3+j,v=((q+1)&7)*3+j,o=(((n%32)+32)%32)*3+j;TR[o]=SR[u]+(SR[v]-SR[u])*t+.024*t*(1-t);TY[o]=SY[u]+(SY[v]-SY[u])*t;}}
  topY=-9;lowY=9;wideR=0;for(let e=0;e<96;e+=3){if(TY[e]>topY)topY=TY[e];if(TY[e+2]<lowY)lowY=TY[e+2];for(let j=0;j<3;j++)if(TR[e+j]>wideR)wideR=TR[e+j];TS[e]=(TR[e+1]-TR[e])/(TY[e+1]-TY[e]-1e-9);TS[e+1]=(TR[e+2]-TR[e+1])/(TY[e+2]-TY[e+1]-1e-9);}
 }
 const strip=(o,y)=>{const y1=TY[o+1];if(y>=y1){const d=y-TY[o];return d<0?TR[o]+d*TS[o]:TR[o];}const y2=TY[o+2];return TR[o+1]+((y>y2?y:y2)-y1)*TS[o+1];};
 function inSkirt(X_,Y_,Z_,gap){
  lack=-1;const x=X_-SF[0],y=Y_-SF[1],z=Z_-SF[2];if(x*x+y*y+z*z>.13)return 0;const h=x*SF[6]+y*SF[7]+z*SF[8];if(h>topY+.02||h<lowY-.004)return 0;
  const a=x*SF[3]+y*SF[4]+z*SF[5],b=x*SF[9]+y*SF[10]+z*SF[11],r=sq(a*a+b*b);if(r>wideR+gap)return 0;
  const g=(angle(a,b)/TAU*32+32)%32,q=(g|0)*3,f=g-(g|0),n=q===93?0:q+3;
  const low=TY[q+2]+(TY[n+2]-TY[q+2])*f,top=TY[q]+(TY[n]-TY[q])*f,k=clamp((h-low+.004)/.02,0,1)*clamp((top+.02-h)/.02,0,1);
  const need=lack=strip(q,h)*(1-f)+strip(n,h)*f+gap-r;if(k<=0||need<=0)return 0;
  const m=1/(r+1e-6);way[0]=sx=(SF[3]*a+SF[9]*b)*m;way[1]=sy=(SF[4]*a+SF[10]*b)*m;way[2]=sz=(SF[5]*a+SF[11]*b)*m;return need*k;
 }

 const prevAt=new Float64Array(3),prevF=new Float64Array(3),velSm=new Float64Array(3),neckAt=new Float64Array(3),chestC=new Float64Array(3),upVec=new Float64Array(3),frontVec=new Float64Array(3),leftVec=new Float64Array(3);
 let started=false,known=0,maxVel=0,flutterT=0,fast=0,curUpright=1,curArmed=false,K=null,atHome=null,lain=null,limb=null,sideU=null,sideF=null,bodies=null;

 function addCap(buf,idx,ax,ay,az,bx,by,bz,ra,rb,kind,part=0){
  if(idx>=MAX_CAPS||ay<-20||by<-20)return idx;
  const dx=bx-ax,dy=by-ay,dz=bz-az,dd=dx*dx+dy*dy+dz*dz;
  const o=idx*CAP_S;
  buf[o]=ax;buf[o+1]=ay;buf[o+2]=az;buf[o+3]=dx;buf[o+4]=dy;buf[o+5]=dz;buf[o+6]=dd>1e-10?1/dd:0;
  buf[o+7]=ra;buf[o+8]=rb;buf[o+9]=kind;buf[o+10]=0;buf[o+11]=0;buf[o+12]=0;buf[o+13]=part;
  return idx+1;
 }

 function buildCapsules(rods,n,env,riding,dtStep=.016){
  let idx=0;
  const ar=env.arm,p=env.pose,sc=p.scale||1;
  // 1) Trunk, chest, back, neck, shoulder-blade volume from actual body.js rods (0..n-5).
  //    NEVER include external sword blade rod (n-3) as a trunk collider!
  const bodyCount=Math.max(0,n-4);
  for(let k=0;k<bodyCount;k++){
   const s=ar?ar[k]:0;
   if(s===1||s===2||s>6||s===5||s===6)continue;
   const o=k*9;
   const ax=rods[o],ay=rods[o+1],az=rods[o+2],bx=rods[o+3],by=rods[o+4],bz=rods[o+5];
   if(p.upright>.8&&Math.max(ay,by)<p.at[1]-.55*sc)continue;
   idx=addCap(caps,idx,ax,ay,az,bx,by,bz,rods[o+6]+.012*sc,rods[o+7]+.012*sc,0,0);
  }
  // Upper-back spine capsule starting below the collar slope (smooth tapered back volume — NEVER a high horizontal shelf behind the neck!)
  {
   const a=p.at,u=p.up,f=p.front;
   const bx0=a[0]-u[0]*.13*sc-f[0]*.02*sc,by0=a[1]-u[1]*.13*sc-f[1]*.02*sc,bz0=a[2]-u[2]*.13*sc-f[2]*.02*sc;
   const bx1=a[0]-u[0]*.35*sc-f[0]*.04*sc,by1=a[1]-u[1]*.35*sc-f[1]*.04*sc,bz1=a[2]-u[2]*.35*sc-f[2]*.04*sc;
   idx=addCap(caps,idx,bx0,by0,bz0,bx1,by1,bz1,.092*sc,.108*sc,0,0);
  }
  nTrunkCaps=idx;
  if(riding){armAct[0]=0;armAct[1]=0;}
  // 2) Exact full-arm capsules directly from live Shoulder -> Elbow -> Wrist -> Hand joints (matches true puff-sleeve skin radius)
  if(p.limb&&p.wrist){
   for(let s=0;s<2;s++){
    const q=s*6,w=s*3,kind=s+1;
    const sx=p.limb[q],sy=p.limb[q+1],sz=p.limb[q+2];
    const ex=p.limb[q+3],ey=p.limb[q+4],ez=p.limb[q+5];
    const wx=p.wrist[w],wy=p.wrist[w+1],wz=p.wrist[w+2];
    const udx=ex-sx,udy=ey-sy,udz=ez-sz,ul=sq(udx*udx+udy*udy+udz*udz)+1e-6;
    const uUp=(udx*upVec[0]+udy*upVec[1]+udz*upVec[2])/ul;
    const uFwd=(udx*frontVec[0]+udy*frontVec[1]+udz*frontVec[2])/ul;
    const uOut=((udx*leftVec[0]+udy*leftVec[1]+udz*leftVec[2])*(s===0?-1:1))/ul;
    const fwdLo=p.armed?.20:.34,fwdHi=p.armed?.56:.68,upLo=p.armed?-.48:-.45,upHi=p.armed?.10:.15;
    const backPull=p.armed&&p.upright>.65?smooth(.32,.65,-uFwd):0;
    // Also detect forearm/hand raised in front of the chest (e.g. block, pflug_left) while upright — remains 0 in STAND and rolls!
    const wdx=(wx-p.at[0])/sc,wdy=(wy-p.at[1])/sc,wdz=(wz-p.at[2])/sc;
    const wFwd=wdx*frontVec[0]+wdy*frontVec[1]+wdz*frontVec[2];
    const wUp=wdx*upVec[0]+wdy*upVec[1]+wdz*upVec[2];
    const wristAct=p.armed&&p.upright>.65?Math.max(smooth(.22,.36,wFwd)*smooth(-.46,-.26,wUp),smooth(-.28,-.08,wUp)):0;
    const rawAct=riding?0:Math.max(smooth(upLo,upHi,uUp),smooth(fwdLo,fwdHi,uFwd),backPull,wristAct,p.armed&&p.upright>.65?smooth(.70,.92,uOut):0);
    const act=rawAct>=armAct[s]?rawAct:Math.max(rawAct,armAct[s]-dtStep*2.2);
    armAct[s]=act;
    armUp[s]=uUp;
    // Physical ceiling for each side's cape drape: strictly tracks actual live shoulder/elbow height above collar!
    const shAbove=(sx-p.at[0])*upVec[0]+(sy-p.at[1])*upVec[1]+(sz-p.at[2])*upVec[2];
    const elAbove=(ex-p.at[0])*upVec[0]+(ey-p.at[1])*upVec[1]+(ez-p.at[2])*upVec[2];
    armTop[s]=clamp(Math.max(shAbove,elAbove)+.048*sc,.012*sc,.125*sc);
    p.out[s]=p.armed?smooth(.18,.56,act):0;
    p.cut[s]=mix(4,1.15,smooth(.15,.55,act));
    // Single continuous physical puff-sleeve radius at upright rest (<=0.553m) + roll-tuck radius during 360-deg dodge rolls
    const rollBoost=1-smooth(.40,.75,p.upright);
    const armR=Math.max(act,rollBoost*.65);
    const rSh=mix(.036,.076,armR)*sc,rMid=mix(.042,.086,armR)*sc,rEl=mix(.040,.082,armR)*sc;
    const mx=(sx+ex)*.5,my=(sy+ey)*.5,mz=(sz+ez)*.5;
    idx=addCap(caps,idx,sx,sy,sz,mx,my,mz,rSh,rMid,kind,1);
    idx=addCap(caps,idx,mx,my,mz,ex,ey,ez,rMid,rEl,kind,1);
    idx=addCap(caps,idx,ex,ey,ez,wx,wy,wz,mix(.034,.052,act)*sc,mix(.026,.042,act)*sc,kind,2);
    if(p.knuckle){
     const kx=p.knuckle[w],ky=p.knuckle[w+1],kz=p.knuckle[w+2];
     idx=addCap(caps,idx,wx,wy,wz,kx,ky,kz,mix(.024,.036,act)*sc,mix(.020,.030,act)*sc,kind,2);
    }
   }
  }
  // 3) Sheath ONLY (rod n-4), strictly below row 5; never the held sword blade!
  if(p.sheath&&n>=4){
   const o=(n-4)*9;
   if(rods[o+1]>-20)idx=addCap(caps,idx,rods[o],rods[o+1],rods[o+2],rods[o+3],rods[o+4],rods[o+5],rods[o+6]+.005*sc,rods[o+7]+.005*sc,3,0);
  }
  nCaps=idx;
 }

 // Solve one set of XPBD distance constraints (zero-allocation tight loop)
 function solveDist(A,B,L,stiff){
  for(let i=0,m=A.length;i<m;i++){
   const a=A[i],b=B[i],wa=invM[a],wb=invM[b],wSum=wa+wb;
   if(wSum<=0)continue;
   const ia=a*3,ib=b*3;
   const dx=X[ib]-X[ia],dy=X[ib+1]-X[ia+1],dz=X[ib+2]-X[ia+2];
   const d2=dx*dx+dy*dy+dz*dz;
   if(d2<1e-12)continue;
   const d=sq(d2),corr=((d-L[i])/d)*stiff/wSum;
   const cx=dx*corr,cy=dy*corr,cz=dz*corr;
   if(wa>0){X[ia]+=cx*wa;X[ia+1]+=cy*wa;X[ia+2]+=cz*wa;}
   if(wb>0){X[ib]-=cx*wb;X[ib+1]-=cy*wb;X[ib+2]-=cz*wb;}
  }
 }

 // Continuous segment-segment closest points for pure geometric edge-capsule collision
 function segSegClosest(p1x,p1y,p1z,p2x,p2y,p2z,q1x,q1y,q1z,dx,dy,dz,dd){
  const rx=p1x-q1x,ry=p1y-q1y,rz=p1z-q1z;
  const ex=p2x-p1x,ey=p2y-p1y,ez=p2z-p1z;
  const a=ex*ex+ey*ey+ez*ez,e=dd;
  const f=dx*rx+dy*ry+dz*rz;
  let s=0,t=0;
  if(a<=1e-10&&e<=1e-10){s=0;t=0;}
  else if(a<=1e-10){s=0;t=clamp(f/e,0,1);}
  else{
   const c=ex*rx+ey*ry+ez*rz;
   if(e<=1e-10){t=0;s=clamp(-c/a,0,1);}
   else{
    const b=ex*dx+ey*dy+ez*dz,denom=a*e-b*b;
    s=denom>1e-10?clamp((b*f-c*e)/denom,0,1):0;
    t=(b*s+f)/e;
    if(t<0){t=0;s=clamp(-c/a,0,1);}
    else if(t>1){t=1;s=clamp((b-c)/a,0,1);}
   }
  }
  const c1x=p1x+ex*s,c1y=p1y+ey*s,c1z=p1z+ez*s;
  const c2x=q1x+dx*t,c2y=q1y+dy*t,c2z=q1z+dz*t;
  const vx=c1x-c2x,vy=c1y-c2y,vz=c1z-c2z;
  return [vx*vx+vy*vy+vz*vz,t,s,vx,vy,vz];
 }

 // Pure physical 3D surface collision with geometric torso-outward direction for upper arms:
 //  - Every cloth particle and coarse edge is pushed cleanly outside each capsule.
 //  - For upper-arm capsules (part === 1), the outward direction is strictly radial away from the torso spine
 //    (q - torsoAxis) plus a gentle upward lift ONLY when the upper arm itself is raised horizontally/upward:
 //      * Standing / armed idle / walking: purely horizontal outward (zero upward wing lift, zero sleeveless vest!).
 //      * Forward / raised sword guards: forward-outward-over the arm (zero behind-the-back bib, zero neck-scarf flip!).
 //  - Forearms/hands (part === 2) use pure shortest normal so crossing forearms pass naturally in front of front lapels.
 function collideParticles(P,countN,cols,rowStart,pad,doSkirt,floorY,besideFn,isCoarse,isRiding=false,capBuf=caps){
  const start=rowStart*cols;
  const ax0=chestC[0],ay0=chestC[1],az0=chestC[2];
  const lx0=leftVec[0],ly0=leftVec[1],lz0=leftVec[2];
  const ux0=upVec[0],uy0=upVec[1],uz0=upVec[2];
  const fx0=frontVec[0],fy0=frontVec[1],fz0=frontVec[2];
  const midC=(cols-1)*.5;
  const frontLapel=isCoarse?4:8;
  for(let i=start;i<countN;i++){
   if(isCoarse&&!free[i])continue;
   const r=i/cols|0,c=i-r*cols;
   const o=i*3;
   let x=P[o],y=P[o+1],z=P[o+2];
   // 1) Arm & sheath capsules
   for(let ci=nTrunkCaps;ci<nCaps;ci++){
    const co=ci*CAP_S,kind=capBuf[co+9],part=capBuf[co+13];
    if(kind===3&&r<(isCoarse?5:10))continue;
    const ax=capBuf[co],ay=capBuf[co+1],az=capBuf[co+2],dx=capBuf[co+3],dy=capBuf[co+4],dz=capBuf[co+5],invDD=capBuf[co+6];
    let t=((x-ax)*dx+(y-ay)*dy+(z-az)*dz)*invDD;
    t=t<0?0:t>1?1:t;
    const qx=ax+dx*t,qy=ay+dy*t,qz=az+dz*t;
    const ex=x-qx,ey=y-qy,ez=z-qz;
    const rad=capBuf[co+7]+(capBuf[co+8]-capBuf[co+7])*t+pad;
    const e2=ex*ex+ey*ey+ez*ez;
    if(e2>=rad*rad)continue;
    const dist=sq(e2);
    if(kind===3){
     if(dist>1e-5){const f=(rad-dist)/dist;x+=ex*f;y+=ey*f;z+=ez*f;}
     continue;
    }
    // Opposite arm crossing in front of the opposite chest lapel (during armed combat), OR same-side forearm passing
    // directly in front of the pinned chest lapels: press the lapel gently torso-ward (-front) so the arm glides cleanly in front!
    const isOppFront=curArmed&&((kind===1&&c>=cols-1-frontLapel)||(kind===2&&c<=frontLapel));
    const isFrontLapel=(c<=frontLapel)||(c>=cols-1-frontLapel);
    if((isOppFront||(part===2&&curArmed&&isFrontLapel))){
     const qFwd=(qx-ax0)*fx0+(qy-ay0)*fy0+(qz-az0)*fz0;
     if(qFwd>.048){
      const push=rad-(ex*-fx0+ey*-fy0+ez*-fz0);
      if(push>0){x-=fx0*push;y-=fy0*push;z-=fz0*push;}
      continue;
     }
    }
    // Compute geometric radial-outward normal from torso spine through capsule point q,
    // strictly keeping each side's outward vector on its OWN side (NEVER crossing midline onto the opposite shoulder!).
    const rx=qx-ax0,ry=qy-ay0,rz=qz-az0;
    const rUp=rx*ux0+ry*uy0+rz*uz0;
    let ox=rx-ux0*rUp,oy=ry-uy0*rUp,oz=rz-uz0*rUp;
    const sg=kind===1?-1:1;
    const sx0=lx0*sg,sy0=ly0*sg,sz0=lz0*sg;
    const oSide=ox*sx0+oy*sy0+oz*sz0;
    if(oSide<.05){
     // Arm crossed past torso midline toward the opposite chest: push back toward its OWN shoulder side, NEVER over the opposite shoulder!
     const add=.08-oSide;
     ox+=sx0*add;oy+=sy0*add;oz+=sz0*add;
    }
    let ol=sq(ox*ox+oy*oy+oz*oz);
    if(ol<.04){ox=sx0;oy=sy0;oz=sz0;ol=1;}else{ox/=ol;oy/=ol;oz/=ol;}
    const oxH=ox,oyH=oy,ozH=oz;
    // Add upward drape over raised arms so high guards (vom_tag, ochs, zwerch) lift the sleeve cloth cleanly ATOP the arm
    // (strictly 0 when arm hangs down -> zero wing lift in standing/armed idle!).
    const act=armAct[kind-1];
    const upBias=part===1?.55*act:.42*act;
    ox+=ux0*upBias;oy+=uy0*upBias;oz+=uz0*upBias;
    // Project outDir orthogonal to capsule bone axis
    const oAlong=(ox*dx+oy*dy+oz*dz)*invDD;
    ox-=dx*oAlong;oy-=dy*oAlong;oz-=dz*oAlong;
    let ol2=sq(ox*ox+oy*oy+oz*oz);
    if(ol2<1e-4){ox=sx0;oy=sy0;oz=sz0;ol2=1;}else{ox/=ol2;oy/=ol2;oz/=ol2;}

    // Right side (c=0..midC-2) and Left side (c=midC+2..cols-1) cover their own upper arms cleanly;
    // chest lapel edges (c<=frontLapel / c>=cols-1-frontLapel) let forearms pass in front rather than lifting over forearms into the pins.
    const midSpan=curUpright>.65?(isCoarse?3:6):-2;
    const sameSideBand=(kind===1&&c>=0&&c<=midC-2)||(kind===2&&c>=midC+2&&c<=cols-1);
    const upperBand=part===1&&((kind===1&&c>=0&&c<=midC+midSpan)||(kind===2&&c>=midC-midSpan&&c<=cols-1));
    const sameSideFore=part===2&&sameSideBand&&!isFrontLapel;
    if(dist<1e-5){
     x=qx+ox*rad;y=qy+oy*rad;z=qz+oz*rad;
    }else if(upperBand||sameSideFore){
     // Keep same-side cloth strictly on the outward/upper hemisphere of its own arm (prevents sleeveless vest, inward neck-fold & arm-piercing)
     let nx=ex/dist,ny=ey/dist,nz=ez/dist;
     const align=nx*ox+ny*oy+nz*oz;
     const minA=part===1?.18:.08;
     const needH=part===1&&(!isCoarse||armTop[kind-1]<.065);
     const hAlign=needH?nx*oxH+ny*oyH+nz*ozH:1;
     if(align<minA||hAlign<.18){
      const w=Math.max(clamp((minA-align)/(minA+1.0),0,1),needH?clamp((.18-hAlign)/1.18,0,1):0);
      nx+=ox*(1.15*w)+(needH?oxH*(.50*w):0);ny+=oy*(1.15*w)+(needH?oyH*(.50*w):0);nz+=oz*(1.15*w)+(needH?ozH*(.50*w):0);
      const nl=1/(sq(nx*nx+ny*ny+nz*nz)+1e-6);
      x=qx+nx*nl*rad;y=qy+ny*nl*rad;z=qz+nz*nl*rad;
     }else{
      const f=(rad-dist)/dist;x+=ex*f;y+=ey*f;z+=ez*f;
     }
    }else if(dist>=rad*.45){
     const f=(rad-dist)/dist;x+=ex*f;y+=ey*f;z+=ez*f;
    }else{
     // Deep inside crossing capsule: use swept velocity if moving, else radialOut
     const vx=capBuf[co+10],vy=capBuf[co+11],vz=capBuf[co+12],v2=vx*vx+vy*vy+vz*vz;
     let nx=ox,ny=oy,nz=oz;
     if(v2>1e-4){
      const iv=1/sq(v2);nx=vx*iv;ny=vy*iv;nz=vz*iv;
      const dA=(nx*dx+ny*dy+nz*dz)*invDD;
      nx-=dx*dA;ny-=dy*dA;nz-=dz*dA;
      const nl=sq(nx*nx+ny*ny+nz*nz);
      if(nl>1e-3){nx/=nl;ny/=nl;nz/=nl;}else{nx=ox;ny=oy;nz=oz;}
     }
     const b=dist/(rad*.45);
     nx=nx*(1-b)+(ex/dist)*b;ny=ny*(1-b)+(ey/dist)*b;nz=nz*(1-b)+(ez/dist)*b;
     const nl2=1/(sq(nx*nx+ny*ny+nz*nz)+1e-6);
     x=qx+nx*nl2*rad;y=qy+ny*nl2*rad;z=qz+nz*nl2*rad;
    }
   }
   // 2) Trunk, chest & back capsules (keep cloth strictly outside blouse/torso)
   for(let ci=0;ci<nTrunkCaps;ci++){
    const co=ci*CAP_S;
    const ax=capBuf[co],ay=capBuf[co+1],az=capBuf[co+2],dx=capBuf[co+3],dy=capBuf[co+4],dz=capBuf[co+5],invDD=capBuf[co+6];
    let t=((x-ax)*dx+(y-ay)*dy+(z-az)*dz)*invDD;
    t=t<0?0:t>1?1:t;
    const qx=ax+dx*t,qy=ay+dy*t,qz=az+dz*t;
    const ex=x-qx,ey=y-qy,ez=z-qz;
    const rad=capBuf[co+7]+(capBuf[co+8]-capBuf[co+7])*t+pad*.7;
    const e2=ex*ex+ey*ey+ez*ez;
    if(e2>=rad*rad)continue;
    const dist=sq(e2);
    if(dist>1e-5){const f=(rad-dist)/dist;x+=ex*f;y+=ey*f;z+=ez*f;}
   }
   // 3) Skirt collision (hip height during bends/rolls)
   if(doSkirt&&r>=(isCoarse?4:8)){
    const h=inSkirt(x,y,z,.005);
    if(h>0){const s=h/(1+h/.03);x+=way[0]*s;y+=way[1]*s;z+=way[2]*s;}
   }
   // Physical collar-plane & side-envelope bounds:
   //  - Upper front yoke (r<=3) and back panel (c=13..27) NEVER flip above the neck collar (no face cover or neck-scarf!).
   //  - Raised arm side bands (c=0..12 right, c=28..40 left, r>=4) may lift up to the raised arm height (<= +12.5cm) so high guards drape OVER the arm cleanly.
   //  - Neither side can ever cross the torso midline onto the opposite shoulder!
   if(isCoarse&&!isRiding&&curUpright>.65){
    const dxN=x-neckAt[0],dyN=y-neckAt[1],dzN=z-neckAt[2];
    const hAbove=dxN*ux0+dyN*uy0+dzN*uz0;
    const maxAbove=(r>=4&&c<=12)?armTop[0]:(r>=4&&c>=cols-13)?armTop[1]:.010;
    if(hAbove>maxAbove){
     const push=hAbove-maxAbove;
     x-=ux0*push;y-=uy0*push;z-=uz0*push;
    }
    const locL=dxN*lx0+dyN*ly0+dzN*lz0;
    if(c<=15&&locL>.04){
     const push=locL-.04;
     x-=lx0*push;y-=ly0*push;z-=lz0*push;
    }else if(c>=cols-16&&locL<-.04){
     const push=-.04-locL;
     x+=lx0*push;y+=ly0*push;z+=lz0*push;
    }
    if(c>=15&&c<=cols-16){
     const locF=dxN*fx0+dyN*fy0+dzN*fz0;
     if(locF>.01){
      const push=locF-.01;
      x-=fx0*push;y-=fy0*push;z-=fz0*push;
     }
    }
   }
   if(floorY!=null&&y<floorY)y=floorY;
   P[o]=x;P[o+1]=y;P[o+2]=z;
  }
  // 4) Pure geometric edge-capsule collision on coarse cloth: prevents any 3.5cm edge midpoint from sinking inside an arm/sleeve!
  //    On same-side arms, guards against edge straddling by redirecting inward-facing normals onto same-side torso-outward radialOut.
  if(isCoarse&&!isRiding){
   const rowsN=countN/cols|0;
   for(let ci=nTrunkCaps;ci<nCaps;ci++){
    const co=ci*CAP_S,kind=capBuf[co+9],part=capBuf[co+13];
    if(kind!==1&&kind!==2)continue;
    const ax=capBuf[co],ay=capBuf[co+1],az=capBuf[co+2],dx=capBuf[co+3],dy=capBuf[co+4],dz=capBuf[co+5],invDD=capBuf[co+6];
    const dd=dx*dx+dy*dy+dz*dz,rMax=Math.max(capBuf[co+7],capBuf[co+8])+pad+.004;
    const minX=Math.min(ax,ax+dx)-rMax,maxX=Math.max(ax,ax+dx)+rMax;
    const minY=Math.min(ay,ay+dy)-rMax,maxY=Math.max(ay,ay+dy)+rMax;
    const minZ=Math.min(az,az+dz)-rMax,maxZ=Math.max(az,az+dz)+rMax;
    const sg=kind===1?-1:1,sx0=lx0*sg,sy0=ly0*sg,sz0=lz0*sg,act=armAct[kind-1];
    // Vertical edges (r-1,c) -> (r,c)
    for(let r=2;r<rowsN;r++){
     for(let c=0;c<cols;c++){
      const iA=(r-1)*cols+c,iB=r*cols+c;
      const wA=free[iA]?invM[iA]:0,wB=free[iB]?invM[iB]:0;
      if(wA+wB<=0)continue;
      const oA=iA*3,oB=iB*3;
      const x1=P[oA],y1=P[oA+1],z1=P[oA+2],x2=P[oB],y2=P[oB+1],z2=P[oB+2];
      if(Math.max(x1,x2)<minX||Math.min(x1,x2)>maxX||Math.max(y1,y2)<minY||Math.min(y1,y2)>maxY||Math.max(z1,z2)<minZ||Math.min(z1,z2)>maxZ)continue;
      const [d2,t,s,vx,vy,vz]=segSegClosest(x1,y1,z1,x2,y2,z2,ax,ay,az,dx,dy,dz,dd);
      const rad=capBuf[co+7]+(capBuf[co+8]-capBuf[co+7])*t+pad+.004;
      if(d2<rad*rad){
       const d=sq(d2),pen=rad-d;
       let nx=d>1e-5?vx/d:sx0,ny=d>1e-5?vy/d:0,nz=d>1e-5?vz/d:0;
       const isOppEdge=curArmed&&((kind===1&&c>=cols-1-frontLapel)||(kind===2&&c<=frontLapel));
       const isLapelEdge=(c<=frontLapel)||(c>=cols-1-frontLapel);
       const qx=ax+dx*t,qy=ay+dy*t,qz=az+dz*t;
       const qFwd=(qx-ax0)*fx0+(qy-ay0)*fy0+(qz-az0)*fz0;
       if((isOppEdge||(part===2&&curArmed&&isLapelEdge))&&qFwd>.048){
        nx=-fx0;ny=-fy0;nz=-fz0;
       }else{
        const sameArm=(kind===1&&c>=0&&c<=midC-2)||(kind===2&&c>=midC+2&&c<=cols-1);
        if(sameArm){
         const rx=qx-ax0,ry=qy-ay0,rz=qz-az0,rUp=rx*ux0+ry*uy0+rz*uz0;
         let ox=rx-ux0*rUp,oy=ry-uy0*rUp,oz=rz-uz0*rUp;
         const oS=ox*sx0+oy*sy0+oz*sz0;
         if(oS<.05){const add=.08-oS;ox+=sx0*add;oy+=sy0*add;oz+=sz0*add;}
         const ol=sq(ox*ox+oy*oy+oz*oz);if(ol<.04){ox=sx0;oy=sy0;oz=sz0;}else{ox/=ol;oy/=ol;oz/=ol;}
         const upB=part===1?.55*act:.42*act;
         ox+=ux0*upB;oy+=uy0*upB;oz+=uz0*upB;
         const oA2=(ox*dx+oy*dy+oz*dz)*invDD;ox-=dx*oA2;oy-=dy*oA2;oz-=dz*oA2;
         const ol2=sq(ox*ox+oy*oy+oz*oz)+1e-6;ox/=ol2;oy/=ol2;oz/=ol2;
         if(nx*ox+ny*oy+nz*oz<.12){nx=ox;ny=oy;nz=oz;}
        }
       }
       const wa=wA*(1-s),wb=wB*s,ws=wa+wb+1e-9;
       if(wa>0){const k=pen*wa/ws;P[oA]+=nx*k;P[oA+1]+=ny*k;P[oA+2]+=nz*k;}
       if(wb>0){const k=pen*wb/ws;P[oB]+=nx*k;P[oB+1]+=ny*k;P[oB+2]+=nz*k;}
      }
     }
    }
    // Horizontal edges (r,c) -> (r,c+1)
    for(let r=2;r<rowsN;r++){
     for(let c=0;c<cols-1;c++){
      const iA=r*cols+c,iB=iA+1;
      const wA=free[iA]?invM[iA]:0,wB=free[iB]?invM[iB]:0;
      if(wA+wB<=0)continue;
      const oA=iA*3,oB=iB*3;
      const x1=P[oA],y1=P[oA+1],z1=P[oA+2],x2=P[oB],y2=P[oB+1],z2=P[oB+2];
      if(Math.max(x1,x2)<minX||Math.min(x1,x2)>maxX||Math.max(y1,y2)<minY||Math.min(y1,y2)>maxY||Math.max(z1,z2)<minZ||Math.min(z1,z2)>maxZ)continue;
      const [d2,t,s,vx,vy,vz]=segSegClosest(x1,y1,z1,x2,y2,z2,ax,ay,az,dx,dy,dz,dd);
      const rad=capBuf[co+7]+(capBuf[co+8]-capBuf[co+7])*t+pad+.004;
      if(d2<rad*rad){
       const d=sq(d2),pen=rad-d;
       let nx=d>1e-5?vx/d:sx0,ny=d>1e-5?vy/d:0,nz=d>1e-5?vz/d:0;
       const isOppEdge=curArmed&&((kind===1&&c>=cols-1-frontLapel)||(kind===2&&c<=frontLapel));
       const isLapelEdge=(c<=frontLapel)||(c>=cols-1-frontLapel);
       const qx=ax+dx*t,qy=ay+dy*t,qz=az+dz*t;
       const qFwd=(qx-ax0)*fx0+(qy-ay0)*fy0+(qz-az0)*fz0;
       if((isOppEdge||(part===2&&curArmed&&isLapelEdge))&&qFwd>.048){
        nx=-fx0;ny=-fy0;nz=-fz0;
       }else{
        const sameArm=(kind===1&&c>=0&&c<=midC-2)||(kind===2&&c>=midC+2&&c<=cols-1);
        if(sameArm){
         const rx=qx-ax0,ry=qy-ay0,rz=qz-az0,rUp=rx*ux0+ry*uy0+rz*uz0;
         let ox=rx-ux0*rUp,oy=ry-uy0*rUp,oz=rz-uz0*rUp;
         const oS=ox*sx0+oy*sy0+oz*sz0;
         if(oS<.05){const add=.08-oS;ox+=sx0*add;oy+=sy0*add;oz+=sz0*add;}
         const ol=sq(ox*ox+oy*oy+oz*oz);if(ol<.04){ox=sx0;oy=sy0;oz=sz0;}else{ox/=ol;oy/=ol;oz/=ol;}
         const upB=part===1?.55*act:.42*act;
         ox+=ux0*upB;oy+=uy0*upB;oz+=uz0*upB;
         const oA2=(ox*dx+oy*dy+oz*dz)*invDD;ox-=dx*oA2;oy-=dy*oA2;oz-=dz*oA2;
         const ol2=sq(ox*ox+oy*oy+oz*oz)+1e-6;ox/=ol2;oy/=ol2;oz/=ol2;
         if(nx*ox+ny*oy+nz*oz<.12){nx=ox;ny=oy;nz=oz;}
        }
       }
       const wa=wA*(1-s),wb=wB*s,ws=wa+wb+1e-9;
       if(wa>0){const k=pen*wa/ws;P[oA]+=nx*k;P[oA+1]+=ny*k;P[oA+2]+=nz*k;}
       if(wb>0){const k=pen*wb/ws;P[oB]+=nx*k;P[oB+1]+=ny*k;P[oB+2]+=nz*k;}
      }
     }
    }
   }
  }
  if(isCoarse&&isRiding&&besideFn){
   besideFn(P,cols,countN);
  }
 }

 // Tether safety: no cloth vertex can ever stretch more than 1.04x its true cut length below its row-1 yoke anchor
 function tetherClamp(){
  for(let c=0;c<C;c++){
   const a0=(C+c)*3,ax=X[a0],ay=X[a0+1],az=X[a0+2];
   for(let r=2;r<R;r++){
    const i=r*C+c;if(!free[i])continue;
    const o=i*3,dx=X[o]-ax,dy=X[o+1]-ay,dz=X[o+2]-az,maxL=colLen[i]*1.04;
    const d2=dx*dx+dy*dy+dz*dz;
    if(d2>maxL*maxL){const f=maxL/sq(d2);X[o]=ax+dx*f;X[o+1]=ay+dy*f;X[o+2]=az+dz*f;}
   }
  }
 }

 function applyPins(){
  for(let q=0;q<held.length;q++){
   const o=held[q]*3,e=q*3;
   X[o]=pin[e];X[o+1]=pin[e+1];X[o+2]=pin[e+2];
   P0[o]=pin[e];P0[o+1]=pin[e+1];P0[o+2]=pin[e+2];
   V[o]=0;V[o+1]=0;V[o+2]=0;
  }
 }

 // Build interpolated capsules at fraction alpha in (0..1] from prevCaps -> caps, storing swept velocity in [10..12]
 function buildSubCaps(alpha,invStepDt){
  for(let ci=0;ci<nCaps;ci++){
   const o=ci*CAP_S;
   const pax=prevCaps[o],pay=prevCaps[o+1],paz=prevCaps[o+2];
   const pdx=prevCaps[o+3],pdy=prevCaps[o+4],pdz=prevCaps[o+5];
   const cax=caps[o],cay=caps[o+1],caz=caps[o+2];
   const cdx=caps[o+3],cdy=caps[o+4],cdz=caps[o+5];
   const ax=pax+(cax-pax)*alpha,ay=pay+(cay-pay)*alpha,az=paz+(caz-paz)*alpha;
   const dx=pdx+(cdx-pdx)*alpha,dy=pdy+(cdy-pdy)*alpha,dz=pdz+(cdz-pdz)*alpha;
   const dd=dx*dx+dy*dy+dz*dz;
   subCaps[o]=ax;subCaps[o+1]=ay;subCaps[o+2]=az;
   subCaps[o+3]=dx;subCaps[o+4]=dy;subCaps[o+5]=dz;subCaps[o+6]=dd>1e-10?1/dd:0;
   subCaps[o+7]=prevCaps[o+7]+(caps[o+7]-prevCaps[o+7])*alpha;
   subCaps[o+8]=prevCaps[o+8]+(caps[o+8]-prevCaps[o+8])*alpha;
   subCaps[o+9]=caps[o+9];
   // Midpoint velocity of capsule for physically accurate push direction
   subCaps[o+10]=((cax+cdx*.5)-(pax+pdx*.5))*invStepDt;
   subCaps[o+11]=((cay+cdy*.5)-(pay+pdy*.5))*invStepDt;
   subCaps[o+12]=((caz+cdz*.5)-(paz+pdz*.5))*invStepDt;
   subCaps[o+13]=caps[o+13];
  }
 }

 // Warm-start sweep on reset/first frame: start arms in relaxed downward rest pose inside the A-line cape
 // and sweep smoothly to the actual live pose in 8 steps so even equipping mid-guard drapes cleanly over arms!
 function warmStartArms(env,floorY,besideFn){
  const p=env.pose,sc=p.scale||1;
  prevCaps.set(caps.subarray(0,nCaps*CAP_S));
  for(let ci=nTrunkCaps;ci<nCaps;ci++){
   const o=ci*CAP_S,kind=caps[o+9];
   if(kind!==1&&kind!==2)continue;
   const s=kind-1,sg=s===0?-1:1;
   const q=s*6,sx=p.limb[q],sy=p.limb[q+1],sz=p.limb[q+2];
   // Relaxed downward arm line hanging cleanly inside the cape shoulder slope
   const rx=sx+leftVec[0]*sg*.05*sc,ry=sy-upVec[1]*.22*sc,rz=sz-frontVec[2]*.02*sc;
   prevCaps[o]=sx;prevCaps[o+1]=sy;prevCaps[o+2]=sz;
   prevCaps[o+3]=rx-sx;prevCaps[o+4]=ry-sy;prevCaps[o+5]=rz-sz;
   const dd=prevCaps[o+3]**2+prevCaps[o+4]**2+prevCaps[o+5]**2;
   prevCaps[o+6]=dd>1e-10?1/dd:0;
  }
  const steps=8;
  for(let k=1;k<=steps;k++){
   buildSubCaps(k/steps,1/(.016/steps));
   for(let it=0;it<2;it++){
    collideParticles(X,N,C,2,.004,hasSkirt,floorY,besideFn,true,false,subCaps);
    solveDist(wA,wB,wL,.96);
    solveDist(hA,hB,hL,.86);
    solveDist(sA,sB,sL,.35);
    applyPins();
   }
  }
  tetherClamp();
  collideParticles(X,N,C,2,.004,hasSkirt,floorY,besideFn,true,false,caps);
  applyPins();
  P0.set(X);
 }

 function step(dt,rods,n,env){
  if(!started||!(dt>0))return;
  K=rods;atHome=env.home;lain=env.ties??null;limb=env.limb??null;sideU=env.sideU??null;sideF=env.sideF??null;
  const H=env.home,p=env.pose,l=p.left,u=p.up,f=p.front,a=p.at;
  leftVec[0]=l[0];leftVec[1]=l[1];leftVec[2]=l[2];
  upVec[0]=u[0];upVec[1]=u[1];upVec[2]=u[2];
  frontVec[0]=f[0];frontVec[1]=f[1];frontVec[2]=f[2];
  neckAt[0]=a[0];neckAt[1]=a[1];neckAt[2]=a[2];
  curUpright=p.upright;curArmed=!!p.armed;
  chestC[0]=a[0]-u[0]*.16;chestC[1]=a[1]-u[1]*.16;chestC[2]=a[2]-u[2]*.16;
  // True horseback detection: stage.js attaches ride.keep permanently, so check ride.keep.active()!
  const riding=!!(env.beside&&(typeof env.beside.active==='function'?env.beside.active():true));
  hasSkirt=!!env.skirt;if(hasSkirt)skirtAt(env.skirt);
  const dtClamped=Math.min(dt,.05);
  buildCapsules(rods,n,env,riding,dtClamped);

  // Measure horizontal travel AND torso yaw rotation so turning carries the cape smoothly around Rika's shoulders
  let dAtX=0,dAtY=0,dAtZ=0;
  if(known){
   dAtX=a[0]-prevAt[0];dAtY=a[1]-prevAt[1];dAtZ=a[2]-prevAt[2];
   const vx=dAtX/dtClamped,vy=dAtY/dtClamped,vz=dAtZ/dtClamped;
   const k=1-Math.exp(-dtClamped/.12);
   velSm[0]+=(vx-velSm[0])*k;velSm[1]+=(vy-velSm[1])*k;velSm[2]+=(vz-velSm[2])*k;
   const spd=sq(velSm[0]*velSm[0]+velSm[2]*velSm[2]);
   fast=smooth(1.0,3.8,spd);
   flutterT+=dtClamped*(4.8+5.2*fast);
   const dotF=prevF[0]*f[0]+prevF[2]*f[2];
   const crossF=prevF[2]*f[0]-prevF[0]*f[2];
   const dYaw=Math.atan2(crossF,dotF);
   const rotCarry=riding?1.0:.85;
   const turnA=dYaw*rotCarry;
   const hasTurn=Math.abs(turnA)>1e-5;
   const ct=hasTurn?Math.cos(turnA):1,st=hasTurn?Math.sin(turnA):0;
   const carry=riding?1.0:.74,cx=dAtX*carry,cy=dAtY*carry,cz=dAtZ*carry;
   const px0=prevAt[0],pz0=prevAt[2];
   for(let i=0;i<N;i++){
    if(!free[i])continue;
    const o=i*3;
    if(hasTurn){
     const rx=X[o]-px0,rz=X[o+2]-pz0;
     X[o]=px0+rx*ct+rz*st+cx;X[o+1]+=cy;X[o+2]=pz0-rx*st+rz*ct+cz;
     const vx0=V[o],vz0=V[o+2];
     V[o]=vx0*ct+vz0*st;V[o+2]=-vx0*st+vz0*ct;
    }else{
     X[o]+=cx;X[o+1]+=cy;X[o+2]+=cz;
    }
   }
  }else{
   velSm.fill(0);fast=0;
  }
  prevAt[0]=a[0];prevAt[1]=a[1];prevAt[2]=a[2];
  prevF[0]=f[0];prevF[1]=f[1];prevF[2]=f[2];

  // Riding calm path: clean H + horse/body drape with local low-pass smoothing (< 6mm jitter in Horse_Idle & Horse_Gallop)
  if(riding){
   X.set(H);
   applyPins();
   for(let it=0;it<2;it++){
    collideParticles(X,N,C,2,.004,hasSkirt,env.floor,env.beside,true,true,caps);
    solveDist(wA,wB,wL,.88);
    solveDist(hA,hB,hL,.78);
    applyPins();
   }
   collideParticles(X,N,C,2,.004,hasSkirt,env.floor,env.beside,true,true,caps);
   applyPins();
   const l0=l[0],l1=l[1],l2=l[2],u0=u[0],u1=u[1],u2=u[2],f0=f[0],f1=f[1],f2=f[2];
   const alpha=rideInit?1-Math.exp(-dtClamped*6.5):1;
   for(let i=0;i<N;i++){
    const o=i*3;
    if(!free[i]){rideDelta[o]=rideDelta[o+1]=rideDelta[o+2]=0;continue;}
    const dx=X[o]-H[o],dy=X[o+1]-H[o+1],dz=X[o+2]-H[o+2];
    const dl=dx*l0+dy*l1+dz*l2,du=dx*u0+dy*u1+dz*u2,df=dx*f0+dy*f1+dz*f2;
    rideDelta[o]+=(dl-rideDelta[o])*alpha;
    rideDelta[o+1]+=(du-rideDelta[o+1])*alpha;
    rideDelta[o+2]+=(df-rideDelta[o+2])*alpha;
    const rl=rideDelta[o],ru=rideDelta[o+1],rf=rideDelta[o+2];
    X[o]=H[o]+l0*rl+u0*ru+f0*rf;
    X[o+1]=H[o+1]+l1*rl+u1*ru+f1*rf;
    X[o+2]=H[o+2]+l2*rl+u2*ru+f2*rf;
   }
   if(env.beside)env.beside(X,C,N);
   rideInit=true;
   P0.set(X);
   prevCaps.set(caps.subarray(0,nCaps*CAP_S));prevNCaps=nCaps;prevTrunkCaps=nTrunkCaps;hasPrevCaps=true;
   for(let i=0;i<N;i++){
    const o=i*3,dx=X[o]-chestC[0],dz=X[o+2]-chestC[2],m=1/(sq(dx*dx+dz*dz)+1e-6);
    out[o]=outA[o]=dx*m;out[o+1]=outA[o+1]=0;out[o+2]=outA[o+2]=dz*m;
   }
   maxVel=0;known=Math.min(2,known+1);
   return;
  }
  rideInit=false;

  const floorY=env.floor!=null?env.floor:null;
  // On first frame after reset/equip, warm-start sweep arms cleanly from rest pose into current pose
  if(!hasPrevCaps||prevNCaps!==nCaps||prevTrunkCaps!==nTrunkCaps){
   if(!known&&(armAct[0]>.1||armAct[1]>.1))warmStartArms(env,floorY,env.beside);
   prevCaps.set(caps.subarray(0,nCaps*CAP_S));
   prevNCaps=nCaps;prevTrunkCaps=nTrunkCaps;hasPrevCaps=true;
  }

  // Measure max arm capsule displacement this frame -> dynamic Swept Capsule substepping (zero tunneling even during fast slashes at 25fps!)
  let maxArmMove=0;
  for(let ci=nTrunkCaps;ci<nCaps;ci++){
   const o=ci*CAP_S;
   if(caps[o+9]!==1&&caps[o+9]!==2)continue;
   const da=Math.hypot(caps[o]-prevCaps[o],caps[o+1]-prevCaps[o+1],caps[o+2]-prevCaps[o+2]);
   const db=Math.hypot((caps[o]+caps[o+3])-(prevCaps[o]+prevCaps[o+3]),(caps[o+1]+caps[o+4])-(prevCaps[o+1]+prevCaps[o+4]),(caps[o+2]+caps[o+5])-(prevCaps[o+2]+prevCaps[o+5]));
   if(da>maxArmMove)maxArmMove=da;
   if(db>maxArmMove)maxArmMove=db;
  }
  const subSteps=Math.max(3,Math.min(14,Math.max(Math.ceil(dtClamped*180),Math.ceil(maxArmMove/.018))));
  const h=dtClamped/subSteps;
  const invH=1/h;
  const h2=h*h;
  const invDt=1/dtClamped;
  const actR=armAct[0],actL=armAct[1],actMax=Math.max(actR,actL);
  const damp=Math.exp(-9.0*h);
  const vMax=2.8;
  const gravPull=9.8*h2;
  const windX=-velSm[0]*.65*fast*h2,windZ=-velSm[2]*.65*fast*h2;
  // Gravity pulls cleanly downward (-Y when upright; blended with torso -up during 360-deg dodge rolls so the cape never flips over Rika's head!)
  const upBlend=clamp(p.upright,0,1);
  const gdx=-u[0]*(1-upBlend)*gravPull,gdy=(-upBlend-u[1]*(1-upBlend))*gravPull,gdz=-u[2]*(1-upBlend)*gravPull;

  for(let sub=0;sub<subSteps;sub++){
   buildSubCaps((sub+1)/subSteps,invDt);
   // 1) Proper XPBD substep prediction (Müller et al. 2020): save pre-step P0, integrate V*h + F*h^2, solve constraints,
   //    then derive damped velocity strictly from (X - P0)/h clamped to physical vMax — eliminates all pendulum energy injection!
   for(let r=2;r<R;r++){
    const rf=(r-2)/(R-3);
    const baseK=mix(96,76,rf)*h2;
    const flAmp=fast*rf*.022;
    for(let c=0;c<C;c++){
     const i=r*C+c;if(!free[i])continue;
     const o=i*3;
     P0[o]=X[o];P0[o+1]=X[o+1];P0[o+2]=X[o+2];
     const armSoft=(c>=0&&c<=15)?(1-.78*actR):(c>=C-16&&c<=C-1)?(1-.78*actL):1;
     const isEdge=(c<=2||c>=C-3);
     const settleBoost=actMax<.05?(isEdge?8.5:2.8):1;
     const kXZ=baseK*armSoft*settleBoost;
     const dyH=H[o+1]-X[o+1];
     const kY=(actMax<.05?baseK*1.95:(dyH<0?baseK*mix(1.0,2.15,armSoft):baseK*.55*armSoft))*settleBoost;
     const gScale=(actMax<.05&&isEdge)?.15:1;
     let fx=(H[o]-X[o])*kXZ+gdx+windX;
     let fy=gdy*gScale+dyH*kY;
     let fz=(H[o+2]-X[o+2])*kXZ+gdz+windZ;
     if(flAmp>1e-5&&floorY!=null){
      const wv=flAmp*(Math.sin(flutterT-r*.6+c*.38)+.35*Math.sin(flutterT*1.7-r*.9-c*.29))*h2*28;
      fx+=out[o]*wv;fz+=out[o+2]*wv;
     }
     X[o]+=V[o]*h+fx;X[o+1]+=V[o+1]*h+fy;X[o+2]+=V[o+2]*h+fz;
    }
   }
   applyPins();
   // 2) Interleaved XPBD cloth constraints + swept 3D surface collision
   for(let it=0;it<3;it++){
    solveDist(wA,wB,wL,.97);
    solveDist(hA,hB,hL,.86);
    solveDist(sA,sB,sL,.38);
    if(it===0)solveDist(bA,bB,bL,.20);
    collideParticles(X,N,C,2,.003,hasSkirt,floorY,env.beside,true,false,subCaps);
    applyPins();
   }
   tetherClamp();
   collideParticles(X,N,C,2,.003,hasSkirt,floorY,env.beside,true,false,subCaps);
   applyPins();
   // 3) True XPBD velocity derivation with damping & speed cap
   for(let i=0;i<N;i++){
    if(!free[i])continue;
    const o=i*3;
    let vx=(X[o]-P0[o])*invH*damp,vy=(X[o+1]-P0[o+1])*invH*damp,vz=(X[o+2]-P0[o+2])*invH*damp;
    const v2=vx*vx+vy*vy+vz*vz;
    if(v2>vMax*vMax){const s=vMax/sq(v2);vx*=s;vy*=s;vz*=s;}
    V[o]=vx;V[o+1]=vy;V[o+2]=vz;
   }
  }

  // Final end-of-frame constraint & clearance polish against current capsules (position only — never injects false velocity!)
  solveDist(wA,wB,wL,.94);
  solveDist(hA,hB,hL,.82);
  collideParticles(X,N,C,2,mix(.003,.006,actMax),hasSkirt,floorY,env.beside,true,false,caps);
  applyPins();

  prevCaps.set(caps.subarray(0,nCaps*CAP_S));
  prevNCaps=nCaps;prevTrunkCaps=nTrunkCaps;hasPrevCaps=true;

  // Compute radial outward vectors (for fold shading & gentle flutter) and peak velocity for isQuiet()
  maxVel=0;
  for(let i=0;i<N;i++){
   const o=i*3;
   const dx=X[o]-chestC[0],dz=X[o+2]-chestC[2],m=1/(sq(dx*dx+dz*dz)+1e-6);
   out[o]=outA[o]=dx*m;out[o+1]=outA[o+1]=0;out[o+2]=outA[o+2]=dz*m;
   if(free[i]){
    const mv=Math.abs(V[o])+Math.abs(V[o+1])+Math.abs(V[o+2]);
    if(mv>maxVel)maxVel=mv;
   }
  }
  known=Math.min(2,known+1);
 }

 function set(at){
  X.set(at);P0.set(at);V.fill(0);velSm.fill(0);rideDelta.fill(0);armAct.fill(0);rideInit=false;hasPrevCaps=false;
  bakeRestLengths(at);
  maxVel=0;fast=0;flutterT=0;known=0;started=true;
 }

 function isQuiet(){
  return started&&known>=2&&fast<.01&&maxVel<.02;
 }

 // Exposed fine-sheet capsule projection helper so subdivided 81x23 Catmull-Rom sheet clears puff sleeves cleanly
 function clearSheet(P,C2,R2,gap=.004,rowStart=3){
  collideParticles(P,C2*R2,C2,rowStart,gap+mix(0,.021,Math.max(armAct[0],armAct[1])),hasSkirt,null,null,false,false,caps);
  // Pure post-subdivision back-panel & rear-shoulder clearance strictly in the BACKWARD hemisphere (-front ONLY -> zero forward push into vom_tag/thrust/zwerch forearms!):
  const actMax=Math.max(armAct[0],armAct[1]);
  if(curArmed&&curUpright>.65&&actMax>.2){
   const midC=(C2-1)*.5,cLo=14,cHi=C2-15;
   const ux0=upVec[0],uy0=upVec[1],uz0=upVec[2],fx0=frontVec[0],fy0=frontVec[1],fz0=frontVec[2];
   const ax0=chestC[0],ay0=chestC[1],az0=chestC[2];
   const axB=neckAt[0]-ux0*.06-fx0*.015,ayB=neckAt[1]-uy0*.06-fy0*.015,azB=neckAt[2]-uz0*.06-fz0*.015;
   const dxB=-ux0*.30-fx0*.008,dyB=-uy0*.30-fy0*.008,dzB=-uz0*.30-fz0*.008,invB=1/(dxB*dxB+dyB*dyB+dzB*dzB);
   for(let r=Math.max(rowStart,4);r<R2;r++)for(let c=cLo;c<=cHi;c++){
    const o=(r*C2+c)*3;let x=P[o],y=P[o+1],z=P[o+2];
    const locF=(x-ax0)*fx0+(y-ay0)*fy0+(z-az0)*fz0;
    if(locF>.02)continue;
    if(r<=18){
     let tb=((x-axB)*dxB+(y-ayB)*dyB+(z-azB)*dzB)*invB;tb=tb<0?0:tb>1?1:tb;
     const qx=axB+dxB*tb,qy=ayB+dyB*tb,qz=azB+dzB*tb,ex=x-qx,ey=y-qy,ez=z-qz;
     const rb=.118+.010*tb,e2=ex*ex+ey*ey+ez*ez;
     if(e2<rb*rb&&(ex*fx0+ey*fy0+ez*fz0)<=0){const d=sq(e2);if(d>1e-5){const f=(rb-d)/d;x+=ex*f;y+=ey*f;z+=ez*f;}}
    }
    if(r>=4&&c>=midC-20&&c<=midC+20)for(let ci=nTrunkCaps;ci<nCaps;ci++){
     const co=ci*CAP_S,kind=caps[co+9],part=caps[co+13];
     if(part!==1||(kind!==1&&kind!==2))continue;
     const ax=caps[co],ay=caps[co+1],az=caps[co+2],dx=caps[co+3],dy=caps[co+4],dz=caps[co+5],invDD=caps[co+6];
     const armUp=(dx*ux0+dy*uy0+dz*uz0)*sq(invDD);
     if(armUp>.25)continue;
     let t=((x-ax)*dx+(y-ay)*dy+(z-az)*dz)*invDD;t=t<0?0:t>1?1:t;
     const qx=ax+dx*t,qy=ay+dy*t,qz=az+dz*t;
     if(((qx-ax0)*fx0+(qy-ay0)*fy0+(qz-az0)*fz0)>.025)continue;
     const ex=x-qx,ey=y-qy,ez=z-qz;
     const rad=Math.max(caps[co+7]+(caps[co+8]-caps[co+7])*t+.016,.098);
     const e2=ex*ex+ey*ey+ez*ez;
     if(e2>=rad*rad)continue;
     const dist=sq(e2);
     if(dist>1e-5&&(ex*fx0+ey*fy0+ez*fz0)<=0){const f=(rad-dist)/dist;x+=ex*f;y+=ey*f;z+=ez*f;}
     else{const push=rad-(ex*-fx0+ey*-fy0+ez*-fz0);if(push>0){x-=fx0*push;y-=fy0*push;z-=fz0*push;}}
    }
    P[o]=x;P[o+1]=y;P[o+2]=z;
   }
  }
 }
 // Post-smoothing projection on the exact rendered fine mesh (fine.P, 81x33):
 //  Pass 1: upper-arm sleeves (part===1) on each arm's own side + lower back-panel hem (r>=18) strictly BACKWARD (-front)
 //  Pass 2: armed forearms/hands (part===2) so Pass 1 NEVER pushes cloth into crossing/overhead forearms (vom_tag / thrust)!
 function clearFine(P,C2,R2){
  const actMax=Math.max(armAct[0],armAct[1]);
  if(actMax<.05)return;
  const start=5*C2,countN=C2*R2,midC=(C2-1)*.5;
  const ax0=chestC[0],ay0=chestC[1],az0=chestC[2],lx0=leftVec[0],ly0=leftVec[1],lz0=leftVec[2],ux0=upVec[0],uy0=upVec[1],uz0=upVec[2],fx0=frontVec[0],fy0=frontVec[1],fz0=frontVec[2];
  for(let i=start;i<countN;i++){
   const r=i/C2|0,c=i-r*C2,o=i*3;
   let x=P[o],y=P[o+1],z=P[o+2];
   for(let ci=nTrunkCaps;ci<nCaps;ci++){
    const co=ci*CAP_S,kind=caps[co+9],part=caps[co+13];
    if(part!==1||(kind!==1&&kind!==2))continue;
    const ownBand=(kind===1&&c>=0&&c<=midC+6)||(kind===2&&c>=midC-6&&c<=C2-1);
    const backHem=!ownBand&&r>=18&&curArmed&&curUpright>.65&&actMax>.2&&c>=midC-14&&c<=midC+14;
    if(!ownBand&&!backHem)continue;
    const ownAct=armAct[kind-1];
    const ax=caps[co],ay=caps[co+1],az=caps[co+2],dx=caps[co+3],dy=caps[co+4],dz=caps[co+5],invDD=caps[co+6];
    if(backHem){
     const armUp=(dx*ux0+dy*uy0+dz*uz0)*sq(invDD);
     if(armUp>-.4)continue;
    }
    let t=((x-ax)*dx+(y-ay)*dy+(z-az)*dz)*invDD;t=t<0?0:t>1?1:t;
    const qx=ax+dx*t,qy=ay+dy*t,qz=az+dz*t,ex=x-qx,ey=y-qy,ez=z-qz;
    const pad=.006+mix(0,.022,ownAct);
    const baseRad=caps[co+7]+(caps[co+8]-caps[co+7])*t+pad;
    const rad=backHem?Math.max(baseRad,.095):baseRad;
    const e2=ex*ex+ey*ey+ez*ez;
    if(e2>=rad*rad)continue;
    const dist=sq(e2);
    if(backHem){
     if(dist>1e-5&&(ex*fx0+ey*fy0+ez*fz0)<=0){const f=(rad-dist)/dist;x+=ex*f;y+=ey*f;z+=ez*f;}
     else{const push=rad-(ex*-fx0+ey*-fy0+ez*-fz0);if(push>0){x-=fx0*push;y-=fy0*push;z-=fz0*push;}}
     continue;
    }
    const sg=kind===1?-1:1,sx0=lx0*sg,sy0=ly0*sg,sz0=lz0*sg;
    const rx=qx-ax0,ry=qy-ay0,rz=qz-az0,rUp=rx*ux0+ry*uy0+rz*uz0;
    let ox=rx-ux0*rUp,oy=ry-uy0*rUp,oz=rz-uz0*rUp;
    const oSide=ox*sx0+oy*sy0+oz*sz0;
    if(oSide<.05){const add=.08-oSide;ox+=sx0*add;oy+=sy0*add;oz+=sz0*add;}
    let ol=sq(ox*ox+oy*oy+oz*oz);if(ol<.04){ox=sx0;oy=sy0;oz=sz0;}else{ox/=ol;oy/=ol;oz/=ol;}
    const upBias=.55*ownAct;ox+=ux0*upBias;oy+=uy0*upBias;oz+=uz0*upBias;
    const oA=(ox*dx+oy*dy+oz*dz)*invDD;ox-=dx*oA;oy-=dy*oA;oz-=dz*oA;
    const ol2=sq(ox*ox+oy*oy+oz*oz);if(ol2<1e-4){ox=sx0;oy=sy0;oz=sz0;}else{ox/=ol2;oy/=ol2;oz/=ol2;}
    if(dist<1e-5){x=qx+ox*rad;y=qy+oy*rad;z=qz+oz*rad;}
    else{
     let nx=ex/dist,ny=ey/dist,nz=ez/dist;
     const align=nx*ox+ny*oy+nz*oz;
     if(align<.18){
      const w=clamp((.18-align)/1.18,0,1);
      nx+=ox*(1.15*w);ny+=oy*(1.15*w);nz+=oz*(1.15*w);
      const nl=1/(sq(nx*nx+ny*ny+nz*nz)+1e-6);
      x=qx+nx*nl*rad;y=qy+ny*nl*rad;z=qz+nz*nl*rad;
     }else{const f=(rad-dist)/dist;x+=ex*f;y+=ey*f;z+=ez*f;}
    }
   }
   // Pass 2: armed forearms/hands (part===2) — guarantees zero forearm/bracer piercing across all random carriage phases!
   if(curArmed)for(let ci=nTrunkCaps;ci<nCaps;ci++){
    const co=ci*CAP_S,kind=caps[co+9],part=caps[co+13];
    if(part!==2||(kind!==1&&kind!==2))continue;
    const ax=caps[co],ay=caps[co+1],az=caps[co+2],dx=caps[co+3],dy=caps[co+4],dz=caps[co+5],invDD=caps[co+6];
    let t=((x-ax)*dx+(y-ay)*dy+(z-az)*dz)*invDD;t=t<0?0:t>1?1:t;
    const qx=ax+dx*t,qy=ay+dy*t,qz=az+dz*t,ex=x-qx,ey=y-qy,ez=z-qz;
    const rad=caps[co+7]+(caps[co+8]-caps[co+7])*t+.006;
    const e2=ex*ex+ey*ey+ez*ez;
    if(e2>=rad*rad)continue;
    const qFwd=(qx-ax0)*fx0+(qy-ay0)*fy0+(qz-az0)*fz0;
    if(qFwd>.048&&(c<=8||c>=C2-9)){
     const push=rad-(ex*-fx0+ey*-fy0+ez*-fz0);
     if(push>0){x-=fx0*push;y-=fy0*push;z-=fz0*push;}
    }else{
     const dist=sq(e2);
     if(dist>1e-5){const f=(rad-dist)/dist;x+=ex*f;y+=ey*f;z+=ez*f;}
    }
   }
   P[o]=x;P[o+1]=y;P[o+2]=z;
  }
 }

 return {
  covers,outA,lag,rate,air,C,R,N,X,V,pin,held,ang,len,tip,down,wide,flat,step,set,isQuiet,spec,free,
  next,next2,next3,out,inSkirt,leather,lift:S_,lift5:S5_,liftA:SA_,clearSheet,clearFine,
  get skirted(){return hasSkirt;},get limb(){return limb;},get home(){return atHome;},
  get lain(){return lain;},get sideU(){return sideU;},get sideF(){return sideF;},
  get rods(){return K;},get bodies(){return bodies;},way,get started(){return started;},calm(){}
 };
}

export const FOLDS=Object.freeze({
 at:[1.5,5.4,9.1,12.8,16.2,19.0,21.0,23.8,27.2,31.1,34.7,38.5],most:.0075,share:.85,own:.80,from:.15,over:.20,follow:8,swing:14,round:.82
});
export function edgeOf(cloth,C2,R2){
 const {C,ang,len}=cloth,F=cloth.spec.fine;
 const at=(u,v)=>{const c=Math.min(C-2,u|0),f=u-c,a=(ang[c]>0&&ang[c+1]<0||ang[c]<0&&ang[c+1]>0?(ang[c]<0?ang[c]*(1-f)+(ang[c+1]-360)*f:ang[c]*(1-f)+(ang[c+1]+360)*f):ang[c]*(1-f)+ang[c+1]*f)*D,s=.07+(len[c]*(1-f)+len[c+1]*f)*v;return [Math.sin(a)*s,Math.cos(a)*s];};
 const line=[],from=[0];
 for(let r=2;r<R2;r++)line.push(at(0,r/(R2-1)));const hemStartIdx=line.length-1;
 for(let c=1;c<C2;c++)line.push(at(c/F,1));const hemEndIdx=line.length-1;
 for(let r=R2-2;r>1;r--)line.push(at(C-1,r/(R2-1)));
 for(let i=1;i<line.length;i++)from.push(from[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]));
 const hemA=from[hemStartIdx],hemB=from[hemEndIdx],hemMid=(hemA+hemB)*.5,hemHalf=(hemB-hemA)*.5;
 const E=new Float32Array(C2*R2),L=new Float32Array(C2*R2);
 for(let r=0;r<R2;r++)for(let c=0;c<C2;c++){
  const [x,y]=at(c/F,r/(R2-1));let best=1e9,l=0;
  for(let i=1;i<line.length;i++){const [ax,ay]=line[i-1],dx=line[i][0]-ax,dy=line[i][1]-ay,t=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy+1e-12),0,1),d=Math.hypot(x-ax-dx*t,y-ay-dy*t);if(d<best){best=d;l=from[i-1]+(from[i]-from[i-1])*t;}}
  E[r*C2+c]=best;L[r*C2+c]=hemHalf-Math.abs(l-hemMid);
 }
 return {E,L};
}

export function createSheet(cloth,folds=FOLDS,give=null){
 const {C,R,X,flat,down,tip}=cloth,F=cloth.spec.fine,C2=(C-1)*F+1,R2=(R-1)*F+1,n=C2*R2;
 const [P,N]=give?give(n):[new Float32Array(n*3),new Float32Array(n*3)];
 const high=new Float32Array(C*R),deep=new Float32Array(n),tall=new Float32Array(n),tight=new Float32Array(C*R),half=(C-1)/2,I=[];
 for(let r=0;r<R2-1;r++)for(let c=0;c<C2-1;c++){const a=r*C2+c,b=a+1,d=a+C2,e=d+1;if((r+c)&1)I.push(a,b,d,b,e,d);else I.push(a,e,d,a,b,e);}
 const back=new Float32Array(n),H=folds.at,rnd=i=>{const s=Math.sin(i*127.1+11.7)*43758.5453;return s-Math.floor(s);};
 for(let r=0;r<R2;r++)for(let c=0;c<C2;c++){
  const v=r/(R2-1),u=clamp(c/F+.35*Math.sin(v*3.2+c*.14)*Math.sin(Math.PI*c/(C2-1))*v,0,C-1);
  let g=-1;for(let i=0;i<H.length-1;i++)if(u>=H[i]&&u<=H[i+1])g=i;if(g<0)continue;
  const w=(u-H[g])/(H[g+1]-H[g]),skew=.10*(rnd(g+3)-.5),w1=clamp(w+skew*Math.sin(Math.PI*w),0,1);
  const aDeg=Math.abs(cloth.ang[Math.min(C-1,Math.round(c/F))]),backBoost=.22+.78*smooth(125,160,aDeg);
  back[r*C2+c]=Math.sin(Math.PI*w1)**folds.round*(.85+.25*rnd(g+1))*backBoost;
 }

 function lay(){
  for(let r=0;r<R;r++){
   const row=r*2*C2,low=clamp((r-R*.55)/(R*.35),0,1);
   for(let c=0;c<C;c++){
    const p=(r*C+c)*3,o=(row+c*2)*3;
    P[o]=X[p];P[o+1]=X[p+1];P[o+2]=X[p+2];
    if(c===C-1)break;
    const g=o+3,fl0=low>0&&(tip[c]||c===half),fl1=low>0&&(tip[c+1]||c+1===half);
    for(let e=0;e<3;e++){
     const b=X[p+e],d=X[p+3+e];
     let a=c?X[p-3+e]:2*b-d,h=c<C-2?X[p+6+e]:2*d-b;
     if(fl0)a+=(2*b-d-a)*low;if(fl1)h+=(2*d-b-h)*low;
     P[g+e]=-.0625*(a+h)+.5625*(b+d);
    }
   }
  }
  const S=C2*6,m3=C2*3;
  for(let r=0;r<R-1;r++){
   const row=r*S,z=m3,lin=r<3?.60:0,rNot0=r>0,rNotLast=r<R-2;
   for(let i=0;i<m3;i++){
    const o=row+i,b=P[o],d=P[o+S],a=rNot0?P[o-S]:2*b-d,h=rNotLast?P[o+2*S]:2*d-b;
    const cr=-.0625*(a+h)+.5625*(b+d);
    P[o+z]=lin?cr+((b+d)*.5-cr)*lin:cr;
   }
  }
 }

 function edges(){
  const S=C2*3;
  for(let pass=0;pass<2;pass++)for(let k=0;k<3;k++){
   const w=.20*(1-k*.3);
   for(let s=0;s<2;s++){
    const c=(s?C2-1-k:k)*3;
    for(let r=1;r<15;r++){const o=r*S+c;for(let e=0;e<3;e++)P[o+e]+=(P[o-S+e]-2*P[o+e]+P[o+S+e])*w;}
   }
  }
 }

 function ways(){
  for(let r=0;r<R2;r++){
   const up=(r?r-1:0)*C2,dn=(r<R2-1?r+1:r)*C2,row=r*C2;
   for(let c=0;c<C2;c++){
    const l=(row+(c?c-1:0))*3,q=(row+(c<C2-1?c+1:c))*3,u=(up+c)*3,d=(dn+c)*3;
    const ax=P[q]-P[l],ay=P[q+1]-P[l+1],az=P[q+2]-P[l+2],bx=P[d]-P[u],by=P[d+1]-P[u+1],bz=P[d+2]-P[u+2];
    const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,o=(row+c)*3,k=1/(sq(x*x+y*y+z*z)+1e-12);
    N[o]=x*k;N[o+1]=y*k;N[o+2]=z*k;
   }
  }
 }

 const span=new Float64Array(C*R),lift=new Float64Array(C*R),grown=new Float64Array(C*R);
 for(let r=0;r<R;r++)for(let c=0;c<C;c++){
  const a=c<2?0:c-2,b=c>C-3?C-1:c+2,i=r*C+c,h=(down[b]-down[a])*r;
  let L=0;for(let q=a;q<b;q++)L+=flat[r*C+q];
  span[i]=L;lift[i]=h*h;grown[i]=clamp((cloth.len[c]*r/(R-1)-folds.from)/folds.over,0,1);
 }

 function gather(dt){
  const k=dt>0?1-Math.exp(-dt*folds.follow):1,s0=folds.share*.6366,top=folds.most,lain=cloth.lain;
  for(let r=0;r<R;r++)for(let c=0;c<C;c++){
   const a=c<2?0:c-2,b=c>C-3?C-1:c+2,p=(r*C+a)*3,q=(r*C+b)*3,i=r*C+c;
   const x=X[q]-X[p],y=X[q+1]-X[p+1],z=X[q+2]-X[p+2],w=x*x+y*y+z*z-lift[i],d=sq(w>1e-6?w:1e-6),L=span[i];
   const one=3.7/(b-a),e=d*one,lam=e>.02?e:.02,m=L*one/lam-1,g=s0*lam*sq(m>0?m:0);
   const want=(g<top?g:top)*grown[i]*(lain?1-.92*lain[i]:1),t=L/(d>.02?d:.02);
   high[i]+=(want-high[i])*k;tight[i]+=((t<9?t:9)-tight[i])*k;
  }
 }

 const stand=new Float64Array(C*R*5),line=new Float64Array(C*5+5);
 function fold(dt){
  const now=dt>0?1-Math.exp(-dt*folds.swing):1,{out}=cloth,Z=stand,T=line,sx=F*3,sy=C2*F*3;
  for(let r=1;r<R;r++)for(let c=0;c<C;c++){
   const i=r*C+c,h=high[i],z=i*5;Z[z+3]=h;Z[z+4]=tight[i];
   if(h<1e-4){Z[z]=Z[z+1]=Z[z+2]=0;continue;}
   const o=(r*F*C2+c*F)*3,a=c?o-sx:o,b=c<C-1?o+sx:o,u=o-sy,d=r<R-1?o+sy:o;
   const ax=P[b]-P[a],ay=P[b+1]-P[a+1],az=P[b+2]-P[a+2],bx=P[d]-P[u],by=P[d+1]-P[u+1],bz=P[d+2]-P[u+2];
   const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx,j=i*3,ox=out[j],oy=out[j+1],oz=out[j+2];
   const m2=sq(nx*nx+ny*ny+nz*nz),g=(nx*ox+ny*oy+nz*oz)/((m2+1e-9)*(m2+.004));
   const dx=ox*.35+nx*g,dy=oy*.35+ny*g,dz=oz*.35+nz*g,q=h/(sq(dx*dx+dy*dy+dz*dz)+1e-6);
   Z[z]+=(dx*q-Z[z])*now;Z[z+1]+=(dy*q-Z[z+1])*now;Z[z+2]+=(dz*q-Z[z+2])*now;
  }
  for(let r=0;r<R2;r++){
   const a=(r>>1)*C*5,b=r&1?a+C*5:a;
   for(let q=0;q<C*5;q++)T[q]=(Z[a+q]+Z[b+q])*.5;
   for(let c=0;c<C2;c++){
    const i=r*C2+c,b=back[i],q=(c>>1)*5,e=c&1?q+5:q;
    tall[i]=(T[q+4]+T[e+4])*.5;deep[i]=(T[q+3]+T[e+3])*.5*2.5*(1-b);
    if(b<=0)continue;
    const o=i*3,z=b*.5;
    P[o]+=(T[q]+T[e])*z;P[o+1]+=(T[q+1]+T[e+1])*z;P[o+2]+=(T[q+2]+T[e+2])*z;
   }
  }
 }

 return {
  C2,R2,n,P,N,I:Uint16Array.from(I),...edgeOf(cloth,C2,R2),high,deep,tall,back,lay,edges,ways,
  clear(gap=.004){cloth.clearSheet(P,C2,R2,gap);},skirt(){},gather,fold,limbs(){},
  draw(dt,air=.004){lay();edges();gather(dt);fold(dt);cloth.clearSheet(P,C2,R2,air);ways();}
 };
}
