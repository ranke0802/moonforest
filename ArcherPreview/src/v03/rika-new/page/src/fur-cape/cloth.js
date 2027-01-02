// (copied from the comparison page by sync.sh: do not change here)
// Local-space XPBD physical cloth solver for Rika's short elbow-length A-line cape (2027-01-02).
//  - 41 x 12 cloth mesh (492 vertices) pinned at the fur collar & collarbone yoke (rows 0..1 + front clasp pins).
//  - 100% rigid character-frame transport (carry=1, rotCarry=1) with bounded inertial drag: never lags behind torso,
//    never collapses onto one shoulder during 15fps sprinting/sharp turns, never balloons like seaweed.
//  - Local-space arm motion substepping (2..3 substeps, per-capsule AABB early-out, zero heap allocations):
//    ~15-25x faster on mobile than world-swept edge loops while keeping heavy wool drape from 15fps to 120fps.
//  - Single C1-continuous column outward-hemisphere field in coarse XPBD only (fine clearance never flips vertices
//    across capsules -> zero triangle tear spikes), collision velocity decoupling, and strict edge-length clamp.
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
 const X=new Float64Array(N*3),P0=new Float64Array(N*3),Ppre=new Float64Array(N*3),V=new Float64Array(N*3);
 const free=new Uint8Array(N).fill(1),invM=new Float64Array(N).fill(1);
 const pin=new Float64Array(held.length*3),down=new Float64Array(C),flat=new Float64Array(N),wide=new Float64Array(N);
 for(const i of held){free[i]=0;invM[i]=0;}
 for(let r=2;r<R;r++){
  const m=r===2?.45:r===3?.72:1.0;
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
 const colLen=new Float64Array(N);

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

 const colWeightCache=new Map();
 function getColWeights(cols){
  let w=colWeightCache.get(cols);
  if(w)return w;
  const wR=new Float32Array(cols),wL_=new Float32Array(cols),wBack=new Float32Array(cols),wFront=new Float32Array(cols);
  for(let c=0;c<cols;c++){
   const u=c/(cols-1);
   wR[c]=1-smooth(.28,.54,u);
   wL_[c]=smooth(.46,.72,u);
   wBack[c]=smooth(.26,.50,u)*(1-smooth(.50,.74,u));
   wFront[c]=1-smooth(.03,.10,Math.min(u,1-u));
  }
  w={wR,wL:wL_,wBack,wFront};
  colWeightCache.set(cols,w);
  return w;
 }

 // Capsule buffer with precomputed world AABB for fast O(1) early-out:
 // [0:ax, 1:ay, 2:az, 3:dx, 4:dy, 5:dz, 6:invDD, 7:ra, 8:rb, 9:kind, 10:part, 11:minX, 12:maxX, 13:minY, 14:maxY, 15:minZ, 16:maxZ, 17:rMax]
 const CAP_S=18,MAX_CAPS=96;
 const caps=new Float64Array(MAX_CAPS*CAP_S),prevCaps=new Float64Array(MAX_CAPS*CAP_S),subCaps=new Float64Array(MAX_CAPS*CAP_S);
 let nCaps=0,nTrunkCaps=0,prevNCaps=0,prevTrunkCaps=0,hasPrevCaps=false;
 const armAct=new Float64Array(2),armPhys=new Float64Array(2),armLift=new Float64Array(2),armTop=new Float64Array(2),armUp=new Float64Array(2),armFwd=new Float64Array(2),armWUp=new Float64Array(2),rideDelta=new Float64Array(N*3);
 let rideInit=false;
 const out=new Float64Array(N*3),outA=new Float64Array(N*3),covers=new Float64Array([1,1]);
 const next=new Int16Array(N).fill(-1),next2=new Int16Array(N).fill(-1),next3=new Int16Array(N).fill(-1);
 const leather=new Uint8Array(N),S_=new Float64Array(N),S5_=new Float64Array(N),SA_=new Float64Array(N),lag=new Float64Array(N*5),rate=new Float64Array(N*5),air=new Float64Array(3);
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
 let started=false,known=0,maxVel=0,maxSettleErr=0,flutterT=0,fast=0,curUpright=1,curArmed=false,curScale=1,K=null,nRods=0,atHome=null,lain=null,limb=null,sideU=null,sideF=null,bodies=null;

 function writeCapAABB(buf,o){
  const ax=buf[o],ay=buf[o+1],az=buf[o+2],bx=ax+buf[o+3],by=ay+buf[o+4],bz=az+buf[o+5];
  const rMax=Math.max(buf[o+7],buf[o+8]);
  buf[o+11]=Math.min(ax,bx)-rMax;buf[o+12]=Math.max(ax,bx)+rMax;
  buf[o+13]=Math.min(ay,by)-rMax;buf[o+14]=Math.max(ay,by)+rMax;
  buf[o+15]=Math.min(az,bz)-rMax;buf[o+16]=Math.max(az,bz)+rMax;
  buf[o+17]=rMax;
 }

 function addCap(buf,idx,ax,ay,az,bx,by,bz,ra,rb,kind,part=0){
  if(idx>=MAX_CAPS||ay<-20||by<-20)return idx;
  const dx=bx-ax,dy=by-ay,dz=bz-az,dd=dx*dx+dy*dy+dz*dz;
  const o=idx*CAP_S;
  buf[o]=ax;buf[o+1]=ay;buf[o+2]=az;buf[o+3]=dx;buf[o+4]=dy;buf[o+5]=dz;buf[o+6]=dd>1e-10?1/dd:0;
  buf[o+7]=ra;buf[o+8]=rb;buf[o+9]=kind;buf[o+10]=part;
  writeCapAABB(buf,o);
  return idx+1;
 }

 function buildCapsules(rods,n,env,riding,dtStep=.016){
  let idx=0;
  const ar=env.arm,p=env.pose,sc=p.scale||1;
  curScale=sc;
  const bodyCount=Math.max(0,n-4);
  for(let k=0;k<bodyCount;k++){
   const s=ar?ar[k]:0;
   if(s===1||s===2||s>6||s===5||s===6)continue;
   const o=k*9;
   const ax=rods[o],ay=rods[o+1],az=rods[o+2],bx=rods[o+3],by=rods[o+4],bz=rods[o+5];
   if(p.upright>.8&&Math.max(ay,by)<p.at[1]-.55*sc)continue;
   idx=addCap(caps,idx,ax,ay,az,bx,by,bz,rods[o+6]+.012*sc,rods[o+7]+.012*sc,0,0);
  }
  {
   const a=p.at,u=p.up,f=p.front;
   const bx0=a[0]-u[0]*.13*sc-f[0]*.02*sc,by0=a[1]-u[1]*.13*sc-f[1]*.02*sc,bz0=a[2]-u[2]*.13*sc-f[2]*.02*sc;
   const bx1=a[0]-u[0]*.35*sc-f[0]*.04*sc,by1=a[1]-u[1]*.35*sc-f[1]*.04*sc,bz1=a[2]-u[2]*.35*sc-f[2]*.04*sc;
   idx=addCap(caps,idx,bx0,by0,bz0,bx1,by1,bz1,.092*sc,.108*sc,0,0);
  }
  nTrunkCaps=idx;
  if(riding){armAct[0]=0;armAct[1]=0;armPhys[0]=0;armPhys[1]=0;armLift[0]=0;armLift[1]=0;}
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
    // Combat arm activity (drives p.out / p.cut only when armed)
    const fwdLo=p.armed?.24:.38,fwdHi=p.armed?.58:.70,upLo=p.armed?-.44:-.42,upHi=p.armed?.12:.18;
    const backPull=p.armed&&p.upright>.65?smooth(.34,.68,-uFwd):0;
    const wdx=(wx-p.at[0])/sc,wdy=(wy-p.at[1])/sc,wdz=(wz-p.at[2])/sc;
    const wFwd=wdx*frontVec[0]+wdy*frontVec[1]+wdz*frontVec[2];
    const wUp=wdx*upVec[0]+wdy*upVec[1]+wdz*upVec[2];
    const wristAct=p.armed&&p.upright>.65?Math.max(smooth(.24,.38,wFwd)*smooth(-.44,-.24,wUp),smooth(-.26,-.06,wUp)):0;
    const rawAct=riding?0:Math.max(smooth(upLo,upHi,uUp),smooth(fwdLo,fwdHi,uFwd),backPull,wristAct,p.armed&&p.upright>.65?smooth(.70,.92,uOut):0);
    const act=rawAct>=armAct[s]?rawAct:Math.max(rawAct,armAct[s]-dtStep*3.5);
    armAct[s]=act;
    // Physical sleeve activity: tracks combat poses + actual running/walking arm swing (strictly 0 when standing still,
    // and slim while running so sleeves clear without inflating cape flanks like wings!)
    const swingAct=(riding||fast<.04)?0:Math.max(smooth(.16,.50,Math.abs(uFwd))*.65,smooth(-.52,-.20,uUp)*.65,fast*.32);
    const combatPhys=(p.armed&&!riding&&p.upright>.65)?Math.max(smooth(.42,.56,uOut),smooth(.15,.24,wFwd)*smooth(-.34,-.18,wUp)):0;
    const rawPhys=Math.max(act,swingAct,combatPhys);
    armPhys[s]=rawPhys>=armPhys[s]?rawPhys:Math.max(rawPhys,armPhys[s]-dtStep*4.8);
    // Upward drape lift: engages when upper arm rises OR extends forward in combat (0 when arm hangs down -> zero wing lift!)
    const rawLift=riding?0:Math.max(smooth(-.38,.25,uUp),p.armed?smooth(.16,.62,uFwd)*.55*act:0);
    armLift[s]=rawLift>=armLift[s]?rawLift:Math.max(rawLift,armLift[s]-dtStep*3.5);
    armUp[s]=uUp;armFwd[s]=uFwd;armWUp[s]=wUp;
    const shAbove=(sx-p.at[0])*upVec[0]+(sy-p.at[1])*upVec[1]+(sz-p.at[2])*upVec[2];
    const elAbove=(ex-p.at[0])*upVec[0]+(ey-p.at[1])*upVec[1]+(ez-p.at[2])*upVec[2];
    armTop[s]=clamp(Math.max(shAbove,elAbove)+.058*sc,.010*sc,.160*sc);
    p.out[s]=p.armed?smooth(.18,.56,act):0;
    p.cut[s]=p.armed?mix(4,1.15,smooth(.15,.55,act)):4;
    const rollBoost=1-smooth(.40,.75,p.upright);
    const armedFloor=p.armed&&!riding&&Math.max(armAct[0],armAct[1])>.08?Math.max(armAct[0],armAct[1])*.35:0;
    const armR=Math.max(armPhys[s],rollBoost*.65,armedFloor);
    // Standing rest radii (0.036/0.042/0.040) match approved shoulder < waist < hem silhouette;
    // moving/running/combat radii smoothly expand to true puff-sleeve skin radius (0.072/0.082/0.078)!
    const rSh=mix(.036,.072,armR)*sc,rMid=mix(.042,.082,armR)*sc,rEl=mix(.040,.078,armR)*sc;
    const mx=(sx+ex)*.5,my=(sy+ey)*.5,mz=(sz+ez)*.5;
    idx=addCap(caps,idx,sx,sy,sz,mx,my,mz,rSh,rMid,kind,1);
    idx=addCap(caps,idx,mx,my,mz,ex,ey,ez,rMid,rEl,kind,1);
    idx=addCap(caps,idx,ex,ey,ez,wx,wy,wz,mix(.034,.050,armR)*sc,mix(.026,.040,armR)*sc,kind,2);
    if(p.knuckle){
     const kx=p.knuckle[w],ky=p.knuckle[w+1],kz=p.knuckle[w+2];
     // Extend hand capsule 1.45x toward fingertips (covers skinned glove tips along=2.39)
     const fx2=wx+(kx-wx)*1.45,fy2=wy+(ky-wy)*1.45,fz2=wz+(kz-wz)*1.45;
     idx=addCap(caps,idx,wx,wy,wz,fx2,fy2,fz2,mix(.026,.038,armR)*sc,mix(.022,.034,armR)*sc,kind,2);
    }
   }
  }
  if(p.sheath&&n>=4){
   const o=(n-4)*9;
   if(rods[o+1]>-20)idx=addCap(caps,idx,rods[o],rods[o+1],rods[o+2],rods[o+3],rods[o+4],rods[o+5],rods[o+6],rods[o+7],3,0);
  }
  nCaps=idx;
 }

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

 function clampCoarseEdges(passes=2){
  const wScale=Math.max(armPhys[0],armPhys[1])>.15?1.18:1.06;
  for(let p=0;p<passes;p++){
   for(let i=0,m=wA.length;i<m;i++){
    const a=wA[i],b=wB[i],wa=invM[a],wb=invM[b],wSum=wa+wb;
    if(wSum<=0)continue;
    const ia=a*3,ib=b*3,maxL=wL[i]*wScale;
    const dx=X[ib]-X[ia],dy=X[ib+1]-X[ia+1],dz=X[ib+2]-X[ia+2],d2=dx*dx+dy*dy+dz*dz;
    if(d2<=maxL*maxL)continue;
    const d=sq(d2),corr=((d-maxL)/d)/wSum;
    if(wa>0){X[ia]+=dx*corr*wa;X[ia+1]+=dy*corr*wa;X[ia+2]+=dz*corr*wa;}
    if(wb>0){X[ib]-=dx*corr*wb;X[ib+1]-=dy*corr*wb;X[ib+2]-=dz*corr*wb;}
   }
   for(let i=0,m=hA.length;i<m;i++){
    const a=hA[i],b=hB[i],wa=invM[a],wb=invM[b],wSum=wa+wb;
    if(wSum<=0)continue;
    const ia=a*3,ib=b*3,maxL=hL[i]*1.26;
    const dx=X[ib]-X[ia],dy=X[ib+1]-X[ia+1],dz=X[ib+2]-X[ia+2],d2=dx*dx+dy*dy+dz*dz;
    if(d2<=maxL*maxL)continue;
    const d=sq(d2),corr=((d-maxL)/d)/wSum;
    if(wa>0){X[ia]+=dx*corr*wa;X[ia+1]+=dy*corr*wa;X[ia+2]+=dz*corr*wa;}
    if(wb>0){X[ib]-=dx*corr*wb;X[ib+1]-=dy*corr*wb;X[ib+2]-=dz*corr*wb;}
   }
  }
 }

 // Fast AABB-culled particle-capsule collision:
 //  - Coarse XPBD (isCoarse=true): uses single C1-continuous preferred outward hemisphere to guide cloth cleanly OVER arms.
 //  - Fine post-subdivision (isCoarse=false): pure shortest-normal outward clearance (capped <= 3cm) so it NEVER splits
 //    adjacent fine vertices to opposite sides of a capsule (zero spikes!).
 function collideParticles(P,countN,cols,rowStart,pad,doSkirt,floorY,besideFn,isCoarse,isRiding=false,capBuf=caps){
  const start=rowStart*cols;
  const ax0=chestC[0],ay0=chestC[1],az0=chestC[2];
  const lx0=leftVec[0],ly0=leftVec[1],lz0=leftVec[2];
  const ux0=upVec[0],uy0=upVec[1],uz0=upVec[2];
  const fx0=frontVec[0],fy0=frontVec[1],fz0=frontVec[2];
  const {wR,wL,wBack,wFront}=getColWeights(cols);
  const bothDown=curUpright>.65&&armUp[0]<-.78&&armWUp[0]<-.36&&armUp[1]<-.83&&armWUp[1]<-.33;
  const sc=curScale||1;
  const padTrunk=pad*.7;

  for(let i=start;i<countN;i++){
   if(isCoarse&&!free[i])continue;
   const r=i/cols|0,c=i-r*cols,o=i*3;
   let x=P[o],y=P[o+1],z=P[o+2];

   const cWR=wR[c],cWL=wL[c],cWB=wBack[c],cWF=wFront[c];
   // 1) Arm & sheath capsules in two clean stages:
   //    Stage A: upper arms (part===1) & sheath (kind===3) with anti-tunneling upper-arm wrap on coarse mesh
   //    Stage B: forearms/hands (part===2) AFTER all upper arms so opposite upper-arm push NEVER pushes lapels back into crossing forearms!
   for(let stage=0;stage<2;stage++)for(let ci=nTrunkCaps;ci<nCaps;ci++){
    const co=ci*CAP_S;
    const kind=capBuf[co+9],part=capBuf[co+10];
    if(stage===0?part===2:part!==2)continue;
    const sIdx=kind-1;
    const wOwnSide=kind===1?cWR:kind===2?cWL:0;
    const actSide=(kind===1||kind===2)?armPhys[sIdx]:0;
    const allowEdge=(kind===1||kind===2)&&armUp[sIdx]>-.14;
    const isOwnUpper=stage===0&&isCoarse&&part===1&&(kind===1||kind===2)&&curUpright>.55&&r>=2&&wOwnSide>.24&&actSide>.14&&(allowEdge||(c>=1&&c<=cols-2));
    const aabbPad=isOwnUpper?pad+.22*sc:pad;
    if(x<capBuf[co+11]-aabbPad||x>capBuf[co+12]+aabbPad||y<capBuf[co+13]-aabbPad||y>capBuf[co+14]+aabbPad||z<capBuf[co+15]-aabbPad||z>capBuf[co+16]+aabbPad)continue;
    if(kind===3&&r<(isCoarse?8:16))continue;
    if(!isCoarse&&bothDown&&part===1&&r<=5)continue;
    const ax=capBuf[co],ay=capBuf[co+1],az=capBuf[co+2],dx=capBuf[co+3],dy=capBuf[co+4],dz=capBuf[co+5],invDD=capBuf[co+6];
    let t=((x-ax)*dx+(y-ay)*dy+(z-az)*dz)*invDD;
    const rawT=t;
    t=t<0?0:t>1?1:t;
    const qx=ax+dx*t,qy=ay+dy*t,qz=az+dz*t;
    const ex=x-qx,ey=y-qy,ez=z-qz;
    const rad=capBuf[co+7]+(capBuf[co+8]-capBuf[co+7])*t+pad;
    const e2=ex*ex+ey*ey+ez*ez;
    if(e2>=rad*rad){
     // Anti-tunneling guard: if a sleeve-covering coarse vertex slipped inward into the armpit (past the arm toward the torso),
     // smoothly restore it onto the upper/outer hemisphere of the arm so the upper arm NEVER pokes out into a sleeveless vest!
     if(!isOwnUpper||rawT<-.08||rawT>1.12)continue;
     const sg=sIdx===0?-1:1,sx0=lx0*sg,sy0=ly0*sg,sz0=lz0*sg;
     const rx=qx-ax0,ry=qy-ay0,rz=qz-az0,rUp=rx*ux0+ry*uy0+rz*uz0;
     let hx=rx-ux0*rUp,hy=ry-uy0*rUp,hz=rz-uz0*rUp;
     const hS=hx*sx0+hy*sy0+hz*sz0;
     if(hS<.06){const add=.09-hS;hx+=sx0*add;hy+=sy0*add;hz+=sz0*add;}
     let hl=sq(hx*hx+hy*hy+hz*hz);
     if(hl<.04){hx=sx0;hy=sy0;hz=sz0;}else{hx/=hl;hy/=hl;hz/=hl;}
     const lift=armLift[sIdx]*.68;
     const backArm=curArmed&&curUpright>.88?smooth(.24,.46,-armFwd[sIdx]):0;
     let ox=hx+ux0*lift-fx0*(backArm*1.45);
     let oy=hy+uy0*lift-fy0*(backArm*1.45);
     let oz=hz+uz0*lift-fz0*(backArm*1.45);
     const oAlong=(ox*dx+oy*dy+oz*dz)*invDD;
     ox-=dx*oAlong;oy-=dy*oAlong;oz-=dz*oAlong;
     let ol=sq(ox*ox+oy*oy+oz*oz);
     if(ol<1e-4){ox=backArm>.3?-fx0:sx0;oy=backArm>.3?-fy0:sy0;oz=backArm>.3?-fz0:sz0;}else{ox/=ol;oy/=ol;oz/=ol;}
     const projOut=ex*ox+ey*oy+ez*oz;
     if(projOut>=rad*.65)continue;
     const px=ex-ox*projOut,py=ey-oy*projOut,pz=ez-oz*projOut;
     const perp2=px*px+py*py+pz*pz;
     const trapR=rad+mix(.095,.18,backArm)*sc;
     if(perp2<trapR*trapR&&projOut>-.26*sc){
      const need=rad-projOut;
      const step=need*clamp((wOwnSide-.24)/.30,0,1);
      x+=ox*step;y+=oy*step;z+=oz*step;
     }
     continue;
    }
    const dist=sq(e2);
    if(kind===3){
     if(dist>1e-5){const f=(rad-dist)/dist;x+=ex*f;y+=ey*f;z+=ez*f;}
     continue;
    }

    const s=sIdx,sg=s===0?-1:1;
    const wOwn=wOwnSide;
    const wOpp=s===0?cWL:cWR;
    const qFwd=(qx-ax0)*fx0+(qy-ay0)*fy0+(qz-az0)*fz0;
    // Crossing opposite forearm OR front-lapel forearm passes cleanly IN FRONT of the lapel (-front push) on BOTH coarse & fine!
    const forePress=part===2&&curArmed&&qFwd>.024&&(cWF>.12||wOpp>.25);
    if(forePress){
     const push=rad-(ex*-fx0+ey*-fy0+ez*-fz0);
     if(push>0){
      const step=Math.min(push,rad*1.85);
      x-=fx0*step;y-=fy0*step;z-=fz0*step;
     }
     continue;
    }

    if(!isCoarse&&part===2){
     // On fine mesh forearms (not crossing front): pure local outward clearance
     if(dist>1e-5){
      const push=Math.min(rad-dist,.055*sc);
      const f=push/dist;x+=ex*f;y+=ey*f;z+=ez*f;
     }else{
      x+=lx0*sg*rad*.5;y+=ly0*sg*rad*.5;z+=lz0*sg*rad*.5;
     }
     continue;
    }

    // Single C1-continuous preferred hemisphere direction (shared by coarse XPBD & fine upper-arm clearance so r=6/r=7 NEVER split across arm bone!)
    const backArm=part===1&&curArmed&&curUpright>.88?smooth(.24,.46,-armFwd[sIdx]):0;
    const rearW=clamp(cWB+wOpp*(qFwd>.03?1:.65)+wOwn*backArm*1.35,0,1.4);
    const sideW=wOwn;

    const sx0=lx0*sg,sy0=ly0*sg,sz0=lz0*sg;
    const rx=qx-ax0,ry=qy-ay0,rz=qz-az0,rUp=rx*ux0+ry*uy0+rz*uz0;
    let hx=rx-ux0*rUp,hy=ry-uy0*rUp,hz=rz-uz0*rUp;
    const hS=hx*sx0+hy*sy0+hz*sz0;
    if(hS<.06){const add=.09-hS;hx+=sx0*add;hy+=sy0*add;hz+=sz0*add;}
    let hl=sq(hx*hx+hy*hy+hz*hz);
    if(hl<.04){hx=sx0;hy=sy0;hz=sz0;}else{hx/=hl;hy/=hl;hz/=hl;}

    const lift=part===1?armLift[s]*.68:armLift[s]*.35;
    let ox=hx*sideW-fx0*rearW+ux0*(lift*sideW);
    let oy=hy*sideW-fy0*rearW+uy0*(lift*sideW);
    let oz=hz*sideW-fz0*rearW+uz0*(lift*sideW);

    const oAlong=(ox*dx+oy*dy+oz*dz)*invDD;
    ox-=dx*oAlong;oy-=dy*oAlong;oz-=dz*oAlong;
    let ol=sq(ox*ox+oy*oy+oz*oz);
    if(ol<1e-4){ox=rearW>sideW?-fx0:sx0;oy=rearW>sideW?-fy0:sy0;oz=rearW>sideW?-fz0:sz0;}else{ox/=ol;oy/=ol;oz/=ol;}

    if(dist<1e-5){
     x=qx+ox*rad;y=qy+oy*rad;z=qz+oz*rad;
    }else{
     let nx=ex/dist,ny=ey/dist,nz=ez/dist;
     const align=nx*ox+ny*oy+nz*oz;
     const minA=part===1?mix(.12,.32,Math.max(sideW,cWB)):.05;
     if(align<minA&&(sideW>.15||cWB>.25||wOpp>.35)){
      const w=clamp((minA-align)/(minA+1.0),0,1);
      nx+=ox*(1.45*w);ny+=oy*(1.45*w);nz+=oz*(1.45*w);
      const nl=1/(sq(nx*nx+ny*ny+nz*nz)+1e-6);
      x=qx+nx*nl*rad;y=qy+ny*nl*rad;z=qz+nz*nl*rad;
     }else{
      const f=(rad-dist)/dist;x+=ex*f;y+=ey*f;z+=ez*f;
     }
    }
   }

   // 2) Trunk, chest & back capsules with fast AABB reject
   for(let ci=0;ci<nTrunkCaps;ci++){
    const co=ci*CAP_S;
    if(x<capBuf[co+11]-padTrunk||x>capBuf[co+12]+padTrunk||y<capBuf[co+13]-padTrunk||y>capBuf[co+14]+padTrunk||z<capBuf[co+15]-padTrunk||z>capBuf[co+16]+padTrunk)continue;
    const ax=capBuf[co],ay=capBuf[co+1],az=capBuf[co+2],dx=capBuf[co+3],dy=capBuf[co+4],dz=capBuf[co+5],invDD=capBuf[co+6];
    let t=((x-ax)*dx+(y-ay)*dy+(z-az)*dz)*invDD;
    t=t<0?0:t>1?1:t;
    const qx=ax+dx*t,qy=ay+dy*t,qz=az+dz*t;
    const ex=x-qx,ey=y-qy,ez=z-qz;
    const rad=capBuf[co+7]+(capBuf[co+8]-capBuf[co+7])*t+padTrunk;
    const e2=ex*ex+ey*ey+ez*ez;
    if(e2>=rad*rad)continue;
    const dist=sq(e2);
    if(dist>1e-5){const f=(rad-dist)/dist;x+=ex*f;y+=ey*f;z+=ez*f;}
   }

   // 3) Skirt collision
   if(doSkirt&&r>=(isCoarse?4:8)){
    const h=inSkirt(x,y,z,.005);
    if(h>0){const s=h/(1+h/.03);x+=way[0]*s;y+=way[1]*s;z+=way[2]*s;}
   }

   // 4) Smooth envelope guards (only on coarse XPBD)
   if(isCoarse&&!isRiding&&curUpright>.65){
    const dxN=x-neckAt[0],dyN=y-neckAt[1],dzN=z-neckAt[2];
    if(cWB>.35){
     const locF=dxN*fx0+dyN*fy0+dzN*fz0;
     const fMax=mix(.01,-.035,cWB*(curArmed&&r>=5?1:0))*sc;
     if(locF>fMax){const push=locF-fMax;x-=fx0*push;y-=fy0*push;z-=fz0*push;}
    }
    const hAbove=dxN*ux0+dyN*uy0+dzN*uz0;
    const rLift=smooth(1,2.4,r);
    const sideTop=r>=2?(cWR*armTop[0]+cWL*armTop[1])*rLift+(1-(cWR+cWL)*rLift)*.010*sc:.010*sc;
    const maxAbove=Math.max(.010*sc,sideTop);
    if(hAbove>maxAbove){const push=hAbove-maxAbove;x-=ux0*push;y-=uy0*push;z-=uz0*push;}
    const locL=dxN*lx0+dyN*ly0+dzN*lz0;
    if(cWR>.55&&locL>.035*sc){const push=locL-.035*sc;x-=lx0*push;y-=ly0*push;z-=lz0*push;}
    else if(cWL>.55&&locL<-.035*sc){const push=-.035*sc-locL;x+=lx0*push;y+=ly0*push;z+=lz0*push;}
   }
   if(floorY!=null&&y<floorY)y=floorY;
   P[o]=x;P[o+1]=y;P[o+2]=z;
  }

  if(isCoarse&&isRiding&&besideFn){
   besideFn(P,cols,countN);
  }
 }

 function tetherClamp(){
  const stretch=Math.max(armPhys[0],armPhys[1])>.15?1.12:1.03;
  for(let c=0;c<C;c++){
   const a0=(C+c)*3,ax=X[a0],ay=X[a0+1],az=X[a0+2];
   for(let r=2;r<R;r++){
    const i=r*C+c;if(!free[i])continue;
    const o=i*3,dx=X[o]-ax,dy=X[o+1]-ay,dz=X[o+2]-az,maxL=colLen[i]*stretch;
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

 function buildSubCaps(alpha){
  for(let ci=0;ci<nCaps;ci++){
   const o=ci*CAP_S;
   const pax=prevCaps[o],pay=prevCaps[o+1],paz=prevCaps[o+2];
   const pdx=prevCaps[o+3],pdy=prevCaps[o+4],pdz=prevCaps[o+5];
   const ax=pax+(caps[o]-pax)*alpha,ay=pay+(caps[o+1]-pay)*alpha,az=paz+(caps[o+2]-paz)*alpha;
   const dx=pdx+(caps[o+3]-pdx)*alpha,dy=pdy+(caps[o+4]-pdy)*alpha,dz=pdz+(caps[o+5]-pdz)*alpha;
   const dd=dx*dx+dy*dy+dz*dz;
   subCaps[o]=ax;subCaps[o+1]=ay;subCaps[o+2]=az;
   subCaps[o+3]=dx;subCaps[o+4]=dy;subCaps[o+5]=dz;subCaps[o+6]=dd>1e-10?1/dd:0;
   subCaps[o+7]=prevCaps[o+7]+(caps[o+7]-prevCaps[o+7])*alpha;
   subCaps[o+8]=prevCaps[o+8]+(caps[o+8]-prevCaps[o+8])*alpha;
   subCaps[o+9]=caps[o+9];subCaps[o+10]=caps[o+10];
   writeCapAABB(subCaps,o);
  }
 }

 function warmStartArms(env,floorY,besideFn){
  const p=env.pose,sc=p.scale||1;
  prevCaps.set(caps.subarray(0,nCaps*CAP_S));
  for(let ci=nTrunkCaps;ci<nCaps;ci++){
   const o=ci*CAP_S,kind=caps[o+9];
   if(kind!==1&&kind!==2)continue;
   const s=kind-1,sg=s===0?-1:1;
   const q=s*6,sx=p.limb[q],sy=p.limb[q+1],sz=p.limb[q+2];
   const rx=sx+leftVec[0]*sg*.05*sc,ry=sy-upVec[1]*.22*sc,rz=sz-frontVec[2]*.02*sc;
   prevCaps[o]=sx;prevCaps[o+1]=sy;prevCaps[o+2]=sz;
   prevCaps[o+3]=rx-sx;prevCaps[o+4]=ry-sy;prevCaps[o+5]=rz-sz;
   const dd=prevCaps[o+3]**2+prevCaps[o+4]**2+prevCaps[o+5]**2;
   prevCaps[o+6]=dd>1e-10?1/dd:0;
   writeCapAABB(prevCaps,o);
  }
  for(let k=1;k<=4;k++){
   buildSubCaps(k/4);
   collideParticles(X,N,C,2,.003,hasSkirt,floorY,besideFn,true,false,subCaps);
   solveDist(wA,wB,wL,.96);
   solveDist(hA,hB,hL,.90);
   solveDist(sA,sB,sL,.40);
   applyPins();
  }
  tetherClamp();
  collideParticles(X,N,C,2,.003,hasSkirt,floorY,besideFn,true,false,caps);
  clampCoarseEdges();
  applyPins();
  P0.set(X);
 }

 function step(dt,rods,n,env){
  if(!started||!(dt>0))return;
  K=rods;nRods=n;atHome=env.home;lain=env.ties??null;limb=env.limb??null;sideU=env.sideU??null;sideF=env.sideF??null;
  const H=env.home,p=env.pose,l=p.left,u=p.up,f=p.front,a=p.at;
  leftVec[0]=l[0];leftVec[1]=l[1];leftVec[2]=l[2];
  upVec[0]=u[0];upVec[1]=u[1];upVec[2]=u[2];
  frontVec[0]=f[0];frontVec[1]=f[1];frontVec[2]=f[2];
  neckAt[0]=a[0];neckAt[1]=a[1];neckAt[2]=a[2];
  curUpright=p.upright;curArmed=!!p.armed;
  const sc=p.scale||1;
  chestC[0]=a[0]-u[0]*.16*sc;chestC[1]=a[1]-u[1]*.16*sc;chestC[2]=a[2]-u[2]*.16*sc;
  const riding=!!(env.beside&&(typeof env.beside.active==='function'?env.beside.active():true));
  hasSkirt=!!env.skirt;if(hasSkirt)skirtAt(env.skirt);
  const dtClamped=Math.min(dt,.05);

  // Measure velocity & rigid-transport BEFORE buildCapsules so fast/armPhys reflect current movement immediately
  let dYaw=0,angVel=0;
  if(known){
   const dAtX=a[0]-prevAt[0],dAtY=a[1]-prevAt[1],dAtZ=a[2]-prevAt[2];
   const realDt=Math.max(dt,.004);
   const vx=clamp(dAtX/realDt,-7,7),vy=clamp(dAtY/realDt,-5,5),vz=clamp(dAtZ/realDt,-7,7);
   const k=1-Math.exp(-dtClamped/.10);
   velSm[0]+=(vx-velSm[0])*k;velSm[1]+=(vy-velSm[1])*k;velSm[2]+=(vz-velSm[2])*k;
   const spd=sq(velSm[0]*velSm[0]+velSm[2]*velSm[2]);
   fast=smooth(.4,3.4,spd);
   flutterT+=dtClamped*(4.5+4.2*fast);

   const pfLen=sq(prevF[0]*prevF[0]+prevF[2]*prevF[2])+1e-9;
   const cfLen=sq(f[0]*f[0]+f[2]*f[2])+1e-9;
   const pfx=prevF[0]/pfLen,pfz=prevF[2]/pfLen,cfx=f[0]/cfLen,cfz=f[2]/cfLen;
   dYaw=Math.atan2(pfz*cfx-pfx*cfz,pfx*cfx+pfz*cfz);
   angVel=clamp(dYaw/realDt,-5,5);
   const hasTurn=Math.abs(dYaw)>1e-5;
   const ct=hasTurn?Math.cos(dYaw):1,st=hasTurn?Math.sin(dYaw):0;
   const px0=prevAt[0],pz0=prevAt[2];
   for(let i=0;i<N;i++){
    if(!free[i])continue;
    const o=i*3;
    if(hasTurn){
     const rx=X[o]-px0,rz=X[o+2]-pz0;
     X[o]=px0+rx*ct+rz*st+dAtX;X[o+1]+=dAtY;X[o+2]=pz0-rx*st+rz*ct+dAtZ;
     const vx0=V[o],vz0=V[o+2];
     V[o]=vx0*ct+vz0*st;V[o+2]=-vx0*st+vz0*ct;
    }else{
     X[o]+=dAtX;X[o+1]+=dAtY;X[o+2]+=dAtZ;
    }
   }
   if(hasPrevCaps){
    for(let ci=0;ci<prevNCaps;ci++){
     const o=ci*CAP_S;
     if(hasTurn){
      const rx=prevCaps[o]-px0,rz=prevCaps[o+2]-pz0;
      prevCaps[o]=px0+rx*ct+rz*st+dAtX;prevCaps[o+1]+=dAtY;prevCaps[o+2]=pz0-rx*st+rz*ct+dAtZ;
      const dx0=prevCaps[o+3],dz0=prevCaps[o+5];
      prevCaps[o+3]=dx0*ct+dz0*st;prevCaps[o+5]=-dx0*st+dz0*ct;
     }else{
      prevCaps[o]+=dAtX;prevCaps[o+1]+=dAtY;prevCaps[o+2]+=dAtZ;
     }
     writeCapAABB(prevCaps,o);
    }
   }
  }else{
   velSm.fill(0);fast=0;
  }
  prevAt[0]=a[0];prevAt[1]=a[1];prevAt[2]=a[2];
  prevF[0]=f[0];prevF[1]=f[1];prevF[2]=f[2];

  buildCapsules(rods,n,env,riding,dtClamped);

  if(riding){
   X.set(H);
   applyPins();
   for(let it=0;it<2;it++){
    collideParticles(X,N,C,2,.003,hasSkirt,env.floor,env.beside,true,true,caps);
    solveDist(wA,wB,wL,.90);
    solveDist(hA,hB,hL,.84);
    applyPins();
   }
   collideParticles(X,N,C,2,.003,hasSkirt,env.floor,env.beside,true,true,caps);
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
  if(!hasPrevCaps||prevNCaps!==nCaps||prevTrunkCaps!==nTrunkCaps){
   if(!known&&(armPhys[0]>.1||armPhys[1]>.1))warmStartArms(env,floorY,env.beside);
   prevCaps.set(caps.subarray(0,nCaps*CAP_S));
   prevNCaps=nCaps;prevTrunkCaps=nTrunkCaps;hasPrevCaps=true;
  }

  // Local-space arm displacement -> 2..3 fast substeps!
  let localArmMove=0;
  for(let ci=nTrunkCaps;ci<nCaps;ci++){
   const o=ci*CAP_S;
   if(caps[o+9]!==1&&caps[o+9]!==2)continue;
   const da=Math.hypot(caps[o]-prevCaps[o],caps[o+1]-prevCaps[o+1],caps[o+2]-prevCaps[o+2]);
   const db=Math.hypot((caps[o]+caps[o+3])-(prevCaps[o]+prevCaps[o+3]),(caps[o+1]+caps[o+4])-(prevCaps[o+1]+prevCaps[o+4]),(caps[o+2]+caps[o+5])-(prevCaps[o+2]+prevCaps[o+5]));
   if(da>localArmMove)localArmMove=da;
   if(db>localArmMove)localArmMove=db;
  }
  const subSteps=clamp(Math.max(2,Math.ceil(dtClamped*60),Math.ceil(localArmMove/.065)),2,4);
  const h=dtClamped/subSteps;
  const invH=1/h;
  const h2=h*h;
  const physR=armPhys[0],physL=armPhys[1],physMax=Math.max(physR,physL);
  const {wR,wL:wL_,wBack}=getColWeights(C);

  const damp=Math.exp(-10.5*h);
  const vMax=1.8;
  const gravPull=9.8*h2;
  const upBlend=clamp(p.upright,0,1);
  const gdx=-u[0]*(1-upBlend)*gravPull,gdy=(-upBlend-u[1]*(1-upBlend))*gravPull,gdz=-u[2]*(1-upBlend)*gravPull;

  // Bounded rearward drag (concentrated toward lower back hem so front shoulders never peel off moving arms!)
  const vFwd=clamp(velSm[0]*f[0]+velSm[2]*f[2],-1.8,5.0);
  const vLeft=clamp(velSm[0]*l[0]+velSm[2]*l[2],-1.8,1.8);
  const dragF=-vFwd*.32*fast*h2;
  const dragL=-vLeft*.14*fast*h2;
  const dragX=f[0]*dragF+l[0]*dragL;
  const dragZ=f[2]*dragF+l[2]*dragL;
  const turnDrag=clamp(angVel,-4,4)*.12*h2;
  const isCalmStand=physMax<.05&&fast<.05;

  for(let sub=0;sub<subSteps;sub++){
   buildSubCaps((sub+1)/subSteps);
   for(let r=2;r<R;r++){
    const rf=(r-2)/(R-3);
    const baseK=mix(92,58,rf)*h2;
    const baseKY=mix(96,84,rf)*h2;
    const flAmp=fast*rf*rf*.36*h2;
    for(let c=0;c<C;c++){
     const i=r*C+c;if(!free[i])continue;
     const o=i*3;
     P0[o]=X[o];P0[o+1]=X[o+1];P0[o+2]=X[o+2];
     const sideAct=wR[c]*physR+wL_[c]*physL;
     const armSoft=1-.85*sideAct;
     const isEdge=(c<=2||c>=C-3);
     const settleBoost=isCalmStand?(isEdge?8.5:5.0):1;
     const sideHem=(wR[c]+wL_[c])*(1-wBack[c])*smooth(8,11,r);
     const backBoost=1+wBack[c]*1.25;
     const kXZ=baseK*armSoft*(isCalmStand?mix(settleBoost*backBoost,settleBoost*.55,sideHem):backBoost);
     const dyH=H[o+1]-X[o+1];
     const kY=(isCalmStand?baseKY*3.2:(dyH<0?baseKY*mix(1.4,2.8,armSoft)*backBoost:baseKY*mix(1.05,1.9,armSoft)))*settleBoost;
     const gScale=isCalmStand?.15:1;
     const dScale=rf*rf*(.35+.65*wBack[c]);
     let fx=(H[o]-X[o])*kXZ+gdx+dragX*dScale;
     let fy=gdy*gScale+dyH*kY;
     let fz=(H[o+2]-X[o+2])*kXZ+gdz+dragZ*dScale;
     if(Math.abs(turnDrag)>1e-7){
      const rx=X[o]-a[0],rz=X[o+2]-a[2];
      fx+=-rz*turnDrag*rf;fz+=rx*turnDrag*rf;
     }
     if(flAmp>1e-6&&floorY!=null){
      const wv=flAmp*(Math.sin(flutterT-r*.65+c*.34)+.3*Math.sin(flutterT*1.6-r*.9-c*.25));
      fx+=out[o]*wv;fz+=out[o+2]*wv;
     }
     X[o]+=V[o]*h+fx;X[o+1]+=V[o+1]*h+fy;X[o+2]+=V[o+2]*h+fz;
    }
   }
   applyPins();
   Ppre.set(X);

   // Fast 2-pass XPBD constraints + collision AFTER constraints so solveDist never pulls cloth back inside arms!
   solveDist(wA,wB,wL,.96);
   solveDist(hA,hB,hL,.85);
   solveDist(sA,sB,sL,.36);
   solveDist(bA,bB,bL,.18);
   collideParticles(X,N,C,2,.003,hasSkirt,floorY,env.beside,true,false,subCaps);
   solveDist(wA,wB,wL,.92);
   solveDist(hA,hB,hL,.82);
   tetherClamp();
   collideParticles(X,N,C,2,.003,hasSkirt,floorY,env.beside,true,false,subCaps);
   applyPins();

   for(let i=0;i<N;i++){
    if(!free[i])continue;
    const o=i*3;
    const dxFree=Ppre[o]-P0[o],dyFree=Ppre[o+1]-P0[o+1],dzFree=Ppre[o+2]-P0[o+2];
    const dxCorr=X[o]-Ppre[o],dyCorr=X[o+1]-Ppre[o+1],dzCorr=X[o+2]-Ppre[o+2];
    const corrKeep=isCalmStand?.70:.35;
    let vx=(dxFree+dxCorr*corrKeep)*invH*damp;
    let vy=(dyFree+dyCorr*corrKeep)*invH*damp;
    let vz=(dzFree+dzCorr*corrKeep)*invH*damp;
    const v2=vx*vx+vy*vy+vz*vz;
    if(v2>vMax*vMax){const s=vMax/sq(v2);vx*=s;vy*=s;vz*=s;}
    V[o]=vx;V[o+1]=vy;V[o+2]=vz;
   }
  }

  // Final end-of-frame collision & strict edge safety
  collideParticles(X,N,C,2,mix(.003,.006,physMax),hasSkirt,floorY,env.beside,true,false,caps);
  if(physMax>.14)clampCoarseEdges(2);
  tetherClamp();
  collideParticles(X,N,C,2,mix(.003,.005,physMax),hasSkirt,floorY,env.beside,true,false,caps);
  applyPins();

  prevCaps.set(caps.subarray(0,nCaps*CAP_S));
  prevNCaps=nCaps;prevTrunkCaps=nTrunkCaps;hasPrevCaps=true;

  maxVel=0;maxSettleErr=0;
  for(let i=0;i<N;i++){
   const o=i*3;
   const dx=X[o]-chestC[0],dz=X[o+2]-chestC[2],m=1/(sq(dx*dx+dz*dz)+1e-6);
   out[o]=outA[o]=dx*m;out[o+1]=outA[o+1]=0;out[o+2]=outA[o+2]=dz*m;
   if(free[i]){
    const mv=Math.abs(V[o])+Math.abs(V[o+1])+Math.abs(V[o+2]);
    if(mv>maxVel)maxVel=mv;
    if(i>=(R-1)*C){
     const dy=Math.abs(X[o+1]-H[o+1]);
     if(dy>maxSettleErr)maxSettleErr=dy;
    }
   }
  }
  known=Math.min(2,known+1);
 }

 function set(at){
  X.set(at);P0.set(at);Ppre.set(at);V.fill(0);velSm.fill(0);rideDelta.fill(0);armAct.fill(0);armPhys.fill(0);armLift.fill(0);rideInit=false;hasPrevCaps=false;
  bakeRestLengths(at);
  maxVel=0;maxSettleErr=0;fast=0;flutterT=0;known=0;started=true;
 }

 function isQuiet(){
  return started&&known>=2&&fast<.01&&maxVel<.02&&maxSettleErr<.015&&armPhys[0]<.02&&armPhys[1]<.02;
 }

 function clearSheet(P,C2,R2,gap=.003,rowStart=2){
  const actMax=Math.max(armAct[0],armAct[1]),physMax=Math.max(armPhys[0],armPhys[1]);
  const pad=gap+mix(0,.010,physMax)+mix(0,.028,actMax);
  collideParticles(P,C2*R2,C2,rowStart,pad,hasSkirt,null,null,false,false,caps);
  // Keep upper-back & rear-arm cloth behind shoulder blades during deep torso-twist combat swings (zero collar drift!)
  if(curArmed&&curUpright>.65&&actMax>.2){
   const sc=curScale||1,ux0=upVec[0],uy0=upVec[1],uz0=upVec[2],fx0=frontVec[0],fy0=frontVec[1],fz0=frontVec[2];
   const ax0=chestC[0],ay0=chestC[1],az0=chestC[2],midC=(C2-1)*.5;
   const axB=neckAt[0]-ux0*.03*sc-fx0*.010*sc,ayB=neckAt[1]-uy0*.03*sc-fy0*.010*sc,azB=neckAt[2]-uz0*.03*sc-fz0*.010*sc;
   const dxB=-ux0*.32*sc,dyB=-uy0*.32*sc,dzB=-uz0*.32*sc,invB=1/(dxB*dxB+dyB*dyB+dzB*dzB);
   const cLo=0,cHi=C2-1;
   for(let r=4;r<=Math.min(22,R2-1);r++)for(let c=cLo;c<=cHi;c++){
    const o=(r*C2+c)*3;let x=P[o],y=P[o+1],z=P[o+2];
    let tb=((x-axB)*dxB+(y-ayB)*dyB+(z-azB)*dzB)*invB;tb=tb<0?0:tb>1?1:tb;
    const qx=axB+dxB*tb,qy=ayB+dyB*tb,qz=azB+dzB*tb;
    let ex=x-qx,ey=y-qy,ez=z-qz;
    const eUp=ex*ux0+ey*uy0+ez*uz0;
    ex-=ux0*eUp;ey-=uy0*eUp;ez-=uz0*eUp;
    const rb=(.124+.010*tb)*sc,e2=ex*ex+ey*ey+ez*ez;
    if(e2<rb*rb){const d=sq(e2);if(d>1e-5){const f=(rb-d)/d;x+=ex*f;y+=ey*f;z+=ez*f;}}
    if((x-ax0)*fx0+(y-ay0)*fy0+(z-az0)*fz0<=.03&&r>=4)for(let ci=nTrunkCaps;ci<nCaps;ci++){
     const co=ci*CAP_S,kind=caps[co+9],part=caps[co+10];
     if(part!==1||(kind!==1&&kind!==2))continue;
     const ax=caps[co],ay=caps[co+1],az=caps[co+2],dx=caps[co+3],dy=caps[co+4],dz=caps[co+5],invDD=caps[co+6];
     let t=((x-ax)*dx+(y-ay)*dy+(z-az)*dz)*invDD;t=t<0?0:t>1?1:t;
     const qx2=ax+dx*t,qy2=ay+dy*t,qz2=az+dz*t;
     if((qx2-ax0)*fx0+(qy2-ay0)*fy0+(qz2-az0)*fz0>.03)continue;
     const ex2=x-qx2,ey2=y-qy2,ez2=z-qz2,rad=Math.max(caps[co+7]+(caps[co+8]-caps[co+7])*t+.032*sc,.112*sc),e22=ex2*ex2+ey2*ey2+ez2*ez2;
     if(e22>=rad*rad)continue;
     const d2=sq(e22);
     let bx=-fx0,by=-fy0,bz=-fz0;
     const bA=(bx*dx+by*dy+bz*dz)*invDD;bx-=dx*bA;by-=dy*bA;bz-=dz*bA;
     const bl=sq(bx*bx+by*by+bz*bz);if(bl>1e-4){bx/=bl;by/=bl;bz/=bl;}else{bx=-fx0;by=-fy0;bz=-fz0;}
     if(d2<1e-5){x=qx2+bx*rad;y=qy2+by*rad;z=qz2+bz*rad;}
     else{
      let nx=ex2/d2,ny=ey2/d2,nz=ez2/d2;const al=nx*bx+ny*by+nz*bz;
      if(al<.42){const w=clamp((.42-al)/1.42,0,1);nx+=bx*(1.5*w);ny+=by*(1.5*w);nz+=bz*(1.5*w);const nl=1/(sq(nx*nx+ny*ny+nz*nz)+1e-6);x=qx2+nx*nl*rad;y=qy2+ny*nl*rad;z=qz2+nz*nl*rad;}
      else{const f=(rad-d2)/d2;x+=ex2*f;y+=ey2*f;z+=ez2*f;}
     }
    }
    P[o]=x;P[o+1]=y;P[o+2]=z;
   }
  }
 }

 // Fast, spike-free post-subdivision clearance on rendered fine mesh (81x33):
 //  - Shortest-normal local clearance (never flips vertices across arms -> zero tear spikes!)
 //  - Strict 2-pass edge-length clamp + neck-tether safety
 function clearFine(P,C2,R2,Nout=null){
  const physMax=Math.max(armPhys[0],armPhys[1]);
  const sc=curScale||1;
  const countN=C2*R2;

  const actMax=Math.max(armAct[0],armAct[1]);
  if(physMax>=.05||fast>=.05){
   const pad=.005+mix(0,.008,physMax)+mix(0,.018,actMax);
   const startRow=actMax>.15?3:5;
   collideParticles(P,countN,C2,startRow,pad,false,null,null,false,false,caps);

   // Relax any fine-mesh stretch spikes FIRST, then polish arm clearance + hung blade clearance LAST!
   const clampFine=(maxH,maxV,passes)=>{
    const maxH2=maxH*maxH,maxV2=maxV*maxV;
    const r0=2;
    for(let pass=0;pass<passes;pass++){
     for(let r=r0;r<R2;r++){
      const row=r*C2;
      for(let c=0;c<C2-1;c++){
       const a=(row+c)*3,b=a+3;
       const dx=P[b]-P[a],dy=P[b+1]-P[a+1],dz=P[b+2]-P[a+2],d2=dx*dx+dy*dy+dz*dz;
       if(d2>maxH2){
        const d=sq(d2),f=(d-maxH)/d*.5;
        P[a]+=dx*f;P[a+1]+=dy*f;P[a+2]+=dz*f;
        P[b]-=dx*f;P[b+1]-=dy*f;P[b+2]-=dz*f;
       }
      }
     }
     for(let r=r0-1;r<R2-1;r++){
      const rowA=r*C2,rowB=(r+1)*C2,lockA=r<r0;
      for(let c=0;c<C2;c++){
       const a=(rowA+c)*3,b=(rowB+c)*3;
       const dx=P[b]-P[a],dy=P[b+1]-P[a+1],dz=P[b+2]-P[a+2],d2=dx*dx+dy*dy+dz*dz;
       if(d2>maxV2){
        const d=sq(d2),f=(d-maxV)/d;
        if(lockA){P[b]-=dx*f;P[b+1]-=dy*f;P[b+2]-=dz*f;}
        else{const h=f*.5;P[a]+=dx*h;P[a+1]+=dy*h;P[a+2]+=dz*h;P[b]-=dx*h;P[b+1]-=dy*h;P[b+2]-=dz*h;}
       }
      }
     }
    }
   };
   clampFine(.030*sc,.032*sc,2);
   collideParticles(P,countN,C2,startRow,pad*.96,false,null,null,false,false,caps);

   if(curArmed&&K&&nRods>=4){
    const bo=(nRods-3)*9,gx=K[bo],gy=K[bo+1],gz=K[bo+2];
    if(gy>-20){
     const px=K[bo+3]-gx,py=K[bo+4]-gy,pz=K[bo+5]-gz,pl=sq(px*px+py*py+pz*pz);
     if(pl>1e-4){
      const dx=-px/pl,dy=-py/pl,dz=-pz/pl;
      const dirF=dx*frontVec[0]+dy*frontVec[1]+dz*frontVec[2],dirU=dx*upVec[0]+dy*upVec[1]+dz*upVec[2];
      if(dirF<-.40&&dirU<-.30){
       const bax=gx-dx*.08,bay=gy-dy*.08,baz=gz-dz*.08,blen=1.15;
       const bdx=dx*blen,bdy=dy*blen,bdz=dz*blen,invBdd=1/(blen*blen),brad=.028*sc;
       for(let i=4*C2;i<countN;i++){
        const o=i*3,x=P[o],y=P[o+1],z=P[o+2];
        let bt=((x-bax)*bdx+(y-bay)*bdy+(z-baz)*bdz)*invBdd;bt=bt<0?0:bt>1?1:bt;
        const qx=bax+bdx*bt,qy=bay+bdy*bt,qz=baz+bdz*bt,ex=x-qx,ey=y-qy,ez=z-qz;
        const e2=ex*ex+ey*ey+ez*ez;
        if(e2<brad*brad){
         const d=sq(e2);
         if(d>1e-5){const f=(brad-d)/d;P[o]=x+ex*f;P[o+1]=y+ey*f;P[o+2]=z+ez*f;}
         else{P[o]=x+frontVec[0]*brad;P[o+1]=y+frontVec[1]*brad;P[o+2]=z+frontVec[2]*brad;}
        }
       }
      }
     }
    }
   }
   clampFine(.048*sc,.050*sc,1);
   // Final forearm-only polish (with 2-step upper-arm check so a forearm push never shoves cloth back into a puff sleeve!)
   if(curArmed&&actMax>.1){
    const {wR,wL,wFront}=getColWeights(C2);
    const fStart=Math.max(startRow,6);
    for(let i=fStart*C2;i<countN;i++){
     const r=i/C2|0,c=i-r*C2,o=i*3;
     let x=P[o],y=P[o+1],z=P[o+2],moved=false;
     const cWF=wFront[c],cWR=wR[c],cWL=wL[c];
     const fPad=pad*.85;
     for(let ci=nTrunkCaps;ci<nCaps;ci++){
      const co=ci*CAP_S;
      if(caps[co+10]!==2)continue;
      if(x<caps[co+11]-fPad||x>caps[co+12]+fPad||y<caps[co+13]-fPad||y>caps[co+14]+fPad||z<caps[co+15]-fPad||z>caps[co+16]+fPad)continue;
      const ax=caps[co],ay=caps[co+1],az=caps[co+2],dx=caps[co+3],dy=caps[co+4],dz=caps[co+5],invDD=caps[co+6];
      let t=((x-ax)*dx+(y-ay)*dy+(z-az)*dz)*invDD;t=t<0?0:t>1?1:t;
      const qx=ax+dx*t,qy=ay+dy*t,qz=az+dz*t,ex=x-qx,ey=y-qy,ez=z-qz;
      const rad=caps[co+7]+(caps[co+8]-caps[co+7])*t+fPad;
      const e2=ex*ex+ey*ey+ez*ez;
      if(e2>=rad*rad)continue;
      moved=true;
      const kind=caps[co+9],wOpp=kind===1?cWL:cWR;
      const qFwd=(qx-chestC[0])*frontVec[0]+(qy-chestC[1])*frontVec[1]+(qz-chestC[2])*frontVec[2];
      if(qFwd>.024&&(cWF>.12||wOpp>.25)){
       const push=rad-(ex*-frontVec[0]+ey*-frontVec[1]+ez*-frontVec[2]);
       if(push>0){const st=Math.min(push,rad*1.6);x-=frontVec[0]*st;y-=frontVec[1]*st;z-=frontVec[2]*st;}
      }else{
       const d=sq(e2);if(d>1e-5){const f=Math.min(rad-d,.045*sc)/d;x+=ex*f;y+=ey*f;z+=ez*f;}
      }
     }
     if(moved){
      // 2-step alternating upper-arm -> forearm clearance preserving -front press on lapels (zero tap-cut-2 L_EW & sleeve!)
      for(let it=0;it<2;it++){
       let pushedUp=false;
       for(let ci=nTrunkCaps;ci<nCaps;ci++){
        const co=ci*CAP_S;
        if(caps[co+10]!==1)continue;
        if(x<caps[co+11]-fPad||x>caps[co+12]+fPad||y<caps[co+13]-fPad||y>caps[co+14]+fPad||z<caps[co+15]-fPad||z>caps[co+16]+fPad)continue;
        const ax=caps[co],ay=caps[co+1],az=caps[co+2],dx=caps[co+3],dy=caps[co+4],dz=caps[co+5],invDD=caps[co+6];
        let t=((x-ax)*dx+(y-ay)*dy+(z-az)*dz)*invDD;t=t<0?0:t>1?1:t;
        const qx=ax+dx*t,qy=ay+dy*t,qz=az+dz*t,ex=x-qx,ey=y-qy,ez=z-qz;
        const rad=caps[co+7]+(caps[co+8]-caps[co+7])*t+fPad;
        const e2=ex*ex+ey*ey+ez*ez;
        if(e2<rad*rad){
         pushedUp=true;
         const sgU=caps[co+9]===1?-1:1,sxU=leftVec[0]*sgU,syU=leftVec[1]*sgU,szU=leftVec[2]*sgU;
         const d=sq(e2);
         if(d>1e-5){
          let nx=ex/d,ny=ey/d,nz=ez/d;
          // Guide front-edge vertices laterally outward around the elbow so they clear BOTH elbow sleeve & forward hand!
          if(cWF>.25&&nx*sxU+ny*syU+nz*szU<.25){
           nx+=sxU*1.2;ny+=syU*1.2;nz+=szU*1.2;
           const nl=1/(sq(nx*nx+ny*ny+nz*nz)+1e-6);
           x=qx+nx*nl*rad;y=qy+ny*nl*rad;z=qz+nz*nl*rad;
          }else{const f=(rad-d)/d;x+=ex*f;y+=ey*f;z+=ez*f;}
         }else{x=qx+sxU*rad;y=qy+syU*rad;z=qz+szU*rad;}
        }
       }
       if(!pushedUp)break;
       for(let ci=nTrunkCaps;ci<nCaps;ci++){
        const co=ci*CAP_S;
        if(caps[co+10]!==2)continue;
        if(x<caps[co+11]-fPad||x>caps[co+12]+fPad||y<caps[co+13]-fPad||y>caps[co+14]+fPad||z<caps[co+15]-fPad||z>caps[co+16]+fPad)continue;
        const ax=caps[co],ay=caps[co+1],az=caps[co+2],dx=caps[co+3],dy=caps[co+4],dz=caps[co+5],invDD=caps[co+6];
        let t=((x-ax)*dx+(y-ay)*dy+(z-az)*dz)*invDD;t=t<0?0:t>1?1:t;
        const qx=ax+dx*t,qy=ay+dy*t,qz=az+dz*t,ex=x-qx,ey=y-qy,ez=z-qz;
        const rad=caps[co+7]+(caps[co+8]-caps[co+7])*t+fPad;
        const e2=ex*ex+ey*ey+ez*ez;
        if(e2<rad*rad){
         const kind=caps[co+9],wOpp=kind===1?cWL:cWR;
         const qFwd=(qx-chestC[0])*frontVec[0]+(qy-chestC[1])*frontVec[1]+(qz-chestC[2])*frontVec[2];
         if(qFwd>.024&&cWF>.35&&(cWF>.45||wOpp>.35)){
          const push=rad-(ex*-frontVec[0]+ey*-frontVec[1]+ez*-frontVec[2]);
          if(push>0){const st=Math.min(push,rad*1.5);x-=frontVec[0]*st;y-=frontVec[1]*st;z-=frontVec[2]*st;}
         }else{
          const d=sq(e2);if(d>1e-5){const f=(rad-d)/d;x+=ex*f;y+=ey*f;z+=ez*f;}
         }
        }
       }
      }
      P[o]=x;P[o+1]=y;P[o+2]=z;
     }
    }
    clampFine(.048*sc,.050*sc,1);
   }
   const maxNeck=.49*sc,maxNeck2=maxNeck*maxNeck;
   const nx0=neckAt[0],ny0=neckAt[1],nz0=neckAt[2];
   for(let i=5*C2;i<countN;i++){
    const o=i*3,dx=P[o]-nx0,dy=P[o+1]-ny0,dz=P[o+2]-nz0,d2=dx*dx+dy*dy+dz*dz;
    if(d2>maxNeck2){const f=maxNeck/sq(d2);P[o]=nx0+dx*f;P[o+1]=ny0+dy*f;P[o+2]=nz0+dz*f;}
   }

   if(Nout){
    for(let r=4;r<R2;r++){
     const up=(r>0?r-1:0)*C2,dn=(r<R2-1?r+1:r)*C2,row=r*C2;
     for(let c=0;c<C2;c++){
      const l=(row+(c>0?c-1:0))*3,q=(row+(c<C2-1?c+1:c))*3,u=(up+c)*3,d=(dn+c)*3;
      const ax=P[q]-P[l],ay=P[q+1]-P[l+1],az=P[q+2]-P[l+2],bx=P[d]-P[u],by=P[d+1]-P[u+1],bz=P[d+2]-P[u+2];
      const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,o=(row+c)*3,k=1/(sq(x*x+y*y+z*z)+1e-12);
      Nout[o]=x*k;Nout[o+1]=y*k;Nout[o+2]=z*k;
     }
    }
   }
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
  clear(gap=.003){cloth.clearSheet(P,C2,R2,gap);},skirt(){},gather,fold,limbs(){},
  draw(dt,air=.003){lay();edges();gather(dt);fold(dt);cloth.clearSheet(P,C2,R2,air);ways();}
 };
}
