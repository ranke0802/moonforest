// (copied from the comparison page by sync.sh: do not change here)
// Pure rest A-line reference pose for the short elbow-length fur cape (2027-01-02, rika-design-0102.jpg).
// No scripted arm-angle overrides or forced back-sweeps: hang.js only supplies Rika's upright frame, joint positions,
// and the clean standing A-line rest target H; real cloth physics (XPBD constraints + gravity + body/arm capsules in cloth.js)
// governs all draping, fluttering, and arm interaction naturally.
const D=Math.PI/180,smooth=(a,b,v)=>{const t=v<=a?0:v>=b?1:(v-a)/(b-a);return t*t*(3-2*t);},mix=(a,b,k)=>a+(b-a)*k,sq=Math.sqrt,clamp=(v,a,b)=>v<a?a:v>b?b:v;
export function axesOf(M,k,l,u,f){const n=(q,out)=>{const x=M[k+q],y=M[k+q+1],z=M[k+q+2],g=1/Math.sqrt(x*x+y*y+z*z);out[0]=x*g;out[1]=y*g;out[2]=z*g;};n(3,u);n(6,f);const up=smooth(.25,.65,u[1]);u[0]*=1-up;u[1]=u[1]*(1-up)+up;u[2]*=1-up;let g=1/Math.sqrt(u[0]*u[0]+u[1]*u[1]+u[2]*u[2]);u[0]*=g;u[1]*=g;u[2]*=g;g=f[0]*u[0]+f[1]*u[1]+f[2]*u[2];f[0]-=u[0]*g;f[1]-=u[1]*g;f[2]-=u[2]*g;
 g=1/Math.sqrt(f[0]*f[0]+f[1]*f[1]+f[2]*f[2]);f[0]*=g;f[1]*=g;f[2]*=g;l[0]=u[1]*f[2]-u[2]*f[1];l[1]=u[2]*f[0]-u[0]*f[2];l[2]=u[0]*f[1]-u[1]*f[0];return up;}
export function armsOf(W,arms,M,k,pose,scale){const {left:l,up:u,front:f,at,arm,chest}=pose,m=1/scale;for(let s=0;s<2;s++)for(let q=0;q<4;q++){const o=arms[s][q],e=(s*4+q)*3,x=(W[o]-at[0])*m,y=(W[o+1]-at[1])*m,z=(W[o+2]-at[2])*m;arm[e]=x*l[0]+y*l[1]+z*l[2];arm[e+1]=x*u[0]+y*u[1]+z*u[2];arm[e+2]=x*f[0]+y*f[1]+z*f[2];}
 for(let a=0;a<3;a++){const x=M[k+a*3],y=M[k+a*3+1],z=M[k+a*3+2],g=1/Math.sqrt(x*x+y*y+z*z);chest[a*3]=(x*l[0]+y*l[1]+z*l[2])*g;chest[a*3+1]=(x*u[0]+y*u[1]+z*u[2])*g;chest[a*3+2]=(x*f[0]+y*f[1]+z*f[2])*g;}}
export const HANG=Object.freeze({
 first:2,
 grid:.045,steps:18,
 rise:.04,
 tall:.36,
});
export function createHang(names,base,C,R,down,spec=HANG){
 const I=n=>names.indexOf(n),chest=I('Spine2')*12,arms=['Right','Left'].map(s=>[I(s+'Arm')*12+9,I(s+'ForeArm')*12+9,I(s+'Hand')*12+9,I(s+'HandMiddle1')*12+9]),h=(C-1)/2,F=spec.first,K=spec.steps,V=base.length,n1=h+1;
 // Approved short elbow-length A-line cape rest geometry (2027-01-02, rika-design-0102.jpg):
 //  - Snug along the shoulder slope below the white fur collar (no shoulder puffing)
 //  - Straight, monotonically widening A-line triangle down to the widest point at the flat horizontal hem
 //  - Asymmetric front opening (wider on Rika's right, opening smoothly toward her left from the center moon clasp)
 //  - Gentle vertical pleats centered on the back panel
 const HEM_Y=-.354;
 const aLineRadius=(drop,d,s,v)=>{
  const t=clamp((drop-.040)/.314,0,1);
  // Straight A-line cone snug at shoulders (<=0.39m) and monotonically widening outside both elbows (<=0.555m)
  let r=drop<=.040?mix(.092,.104,clamp(drop/.040,0,1)):mix(.104,.204,t);
  const sideArm=smooth(3,7,d)*(1-smooth(13,18,d));
  if(s===0){
   r+=sideArm*.028*smooth(.22,.88,t);
  }else{
   r+=sideArm*(v>=1?.022:.008)*smooth(.20,.88,t);
  }
  return r;
 };
 const G=new Float64Array(V*2*n1*K*3),hem=new Float64Array(V*2*n1),arcTot=new Float64Array(V*2*n1);
 for(let v=0;v<V;v++)for(let s=0;s<2;s++)for(let d=0;d<=h;d++){
  const c=s?C-1-d:d,sg=s?1:-1,P=[];
  const frontDeg=s===0?13:42;
  const colT=d/h;
  const baseDeg=mix(frontDeg,180,Math.pow(colT,.96));
  const leftElbowPre=s===1&&v>=1?smooth(3,7,d)*(1-smooth(12,16,d))*.014:0;
  const hemY=HEM_Y-smooth(15,20,d)*.004-leftElbowPre;
  for(let r=F;r<R;r++){
   const o=((r-F)*C+c)*3,S=base[v].shape;
   const ox=S[o]*sg,oy=S[o+1],oz=S[o+2];
   const rf=(r-F)/(R-1-F);
   const startY=r===F?Math.min(-.016,oy):P[0][1];
   const targetY=mix(startY,hemY,rf);
   const drop=Math.max(0,-targetY);
   const coneR=aLineRadius(drop,d,s,v);
   const openBlend=smooth(0,.34,rf);
   const bakeDeg=Math.atan2(Math.max(0,ox),oz)/D;
   const deg=mix(bakeDeg,baseDeg,openBlend);
   const rad=deg*D;
   const zScale=mix(.74,.80,smooth(.04,.34,drop));
   const xScale=mix(.92,1.02,smooth(.04,.34,drop));
   let tx=Math.sin(rad)*coneR*xScale;
   let tz=Math.cos(rad)*coneR*zScale;
   if(tz>0&&drop<.22){
    const bustClear=.032*smooth(.02,.10,drop)*(1-smooth(.16,.26,drop))*smooth(70,10,deg);
    tz+=bustClear;
   }
   if(d>=13&&rf>.20){
    const backW=smooth(13,17,d)*smooth(.20,.92,rf);
    const wave=(Math.cos((d-h)*.78)*.0105+Math.cos((d-h)*1.55)*.0035)*backW;
    tz-=wave;
   }
   const blend=smooth(0,.20,rf);
   P.push([mix(Math.min(ox,coneR),tx,blend),targetY,mix(oz,tz,blend)]);
  }
  hem[(v*2+s)*n1+d]=P[P.length-1][1];
  const L=[0];for(let i=1;i<P.length;i++)L.push(L[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1],P[i][2]-P[i-1][2]));
  arcTot[(v*2+s)*n1+d]=L[L.length-1];
  const pLast=P[P.length-1],pPrev=P[P.length-2];
  const td=Math.hypot(pLast[0]-pPrev[0],pLast[1]-pPrev[1],pLast[2]-pPrev[2])+1e-9;
  const txE=(pLast[0]-pPrev[0])/td,tyE=(pLast[1]-pPrev[1])/td,tzE=(pLast[2]-pPrev[2])/td;
  for(let k=0;k<K;k++){const g=k*spec.grid,o=(((v*2+s)*n1+d)*K+k)*3;let i=1;while(i<P.length-1&&L[i]<g)i++;const t=(g-L[i-1])/(L[i]-L[i-1]+1e-9),a=P[i-1],b=P[i];if(t<=1)for(let e=0;e<3;e++)G[o+e]=a[e]+(b[e]-a[e])*t;else{const x=g-L[L.length-1];G[o]=b[0]+txE*x;G[o+1]=b[1]+tyE*x;G[o+2]=b[2]+tzE*x;}}
 }
 const CQ=new Float64Array(K);for(let k=0;k<K;k++)CQ[k]=1-smooth(1,8,k);
 const WD=new Float64Array(n1);for(let d=0;d<=h;d++)WD[d]=smooth(3,9,d)*(1-smooth(13,18,d));
 const G2=new Float64Array(V*2*n1*K*3),G2_CUM=new Float64Array(V*2*n1*K);
 {const tmp=new Float64Array(K*3);
  for(let v=0;v<V;v++)for(let s=0;s<2;s++)for(let d=0;d<=h;d++){
   const base0=((v*2+s)*n1+d)*K*3;tmp.set(G.subarray(base0,base0+K*3));
   for(let pass=0;pass<2;pass++){let a=tmp[0],b_=tmp[1],c_=tmp[2];for(let k=1;k<K-1;k++){const o=k*3,x=tmp[o],y=tmp[o+1],z=tmp[o+2];tmp[o]=x*.5+(a+tmp[o+3])*.25;tmp[o+1]=y*.5+(b_+tmp[o+4])*.25;tmp[o+2]=z*.5+(c_+tmp[o+5])*.25;a=x;b_=y;c_=z;}}
   G2.set(tmp,base0);
   const cum0=((v*2+s)*n1+d)*K;G2_CUM[cum0+10]=0;
   for(let k=11;k<K;k++){const o=k*3;G2_CUM[cum0+k]=G2_CUM[cum0+k-1]+sq((tmp[o]-tmp[o-3])**2+(tmp[o+1]-tmp[o-2])**2+(tmp[o+2]-tmp[o-1])**2);}
  }
 }
 const u=new Float64Array(3),l=new Float64Array(3),f=new Float64Array(3),o_=new Float64Array(3);
 const pose={up:u,left:l,front:f,at:o_,upright:1,share:[null,null],high:new Float64Array(2),out:new Float64Array(2),cut:new Float64Array([4,4]),follow:new Float64Array([1,1]),press:new Float64Array([1,1]),limb:new Float64Array(12),wrist:new Float64Array(6),knuckle:new Float64Array(6),arm:new Float64Array(24),chest:new Float64Array(9),shut:1,sheath:true,hilt:0,scale:1,armed:false};
 const tie=new Float64Array(C*R),own=new Float64Array(C*R),sideU=new Float64Array(C*R),sideF=new Float64Array(C*R),Q=new Float64Array(9),B0=base.map(b=>Float64Array.from(b.chest)),A0=base.map(b=>Float64Array.from(b.arms));
 tie.own=own;
 const Y=new Float64Array((K+2)*3),T=new Float64Array(K+2);
 return {pose,tie,sideU,sideF,rest(){},
  read(dt,W,M,neck,sheath=true,scale=1,armed=false){
   void dt;
   pose.upright=axesOf(M,chest,l,u,f);
   o_[0]=neck[0];o_[1]=neck[1];o_[2]=neck[2];
   pose.scale=scale;pose.sheath=sheath;pose.hilt=sheath?1:0;pose.armed=!!armed;
   armsOf(W,arms,M,chest,pose,scale);
   for(let s=0;s<2;s++){
    const a=arms[s];
    for(let e=0;e<3;e++){
     pose.limb[s*6+e]=W[a[0]+e];
     pose.limb[s*6+3+e]=W[a[1]+e];
     pose.wrist[s*3+e]=W[a[2]+e];
     pose.knuckle[s*3+e]=W[a[3]+e];
    }
    pose.out[s]=0;pose.high[s]=0;pose.press[s]=1;pose.cut[s]=4;
   }
   pose.shut=1;
   return pose;
  },
  mix(_,p,scale,held,pin,H){
   const A=p.arm,Zc=p.chest;tie.fill(0);own.fill(0);
   for(let s=0;s<2;s++){
    const sg=s?1:-1,g=s*12,v0=s&&p.sheath?1:0,vB=2,hb=s?p.hilt:1,o0=(v0*2+s)*n1,oB=(vB*2+s)*n1;
    const b=B0[hb>.5?vB:v0],a0=A0[hb>.5?vB:v0];
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)Q[i*3+j]=b[i]*Zc[j]+b[3+i]*Zc[3+j]+b[6+i]*Zc[6+j];
    const ax=A[g]*sg,ay=A[g+1],az_=A[g+2];
    let mx,my,mz;{const x=a0[g],y=a0[g+1],z=a0[g+2];mx=ax-(x*Q[0]+y*Q[3]+z*Q[6])*sg;my=ay-(x*Q[1]+y*Q[4]+z*Q[7]);mz=az_-(x*Q[2]+y*Q[5]+z*Q[8]);const m=sq(mx*mx+my*my+mz*mz)+1e-9,k=m/(1+m/spec.rise)/m;mx*=k;my=clamp(my*k,-.018,.010);mz*=k;}
    const last=s?h:h-1,Q0=Q[0],Q1=Q[1],Q2=Q[2],Q3=Q[3],Q4=Q[4],Q5=Q[5],Q6=Q[6],Q7=Q[7],Q8=Q[8],l0=l[0],l1=l[1],l2=l[2],u0=u[0],u1=u[1],u2=u[2],f0=f[0],f1=f[1],f2=f[2],ox=o_[0],oy=o_[1],oz=o_[2],sgScale=sg*scale;
    const oSrcBase=hb>.5?oB:o0;
    for(let d=0;d<=last;d++){
     const c=s?C-1-d:d,oSrc=oSrcBase+d,base0=oSrc*K*3,cum0=oSrc*K,dnS=arcTot[oSrc]/(R-1-F),wd=WD[d],mxw=mx*wd,myw=my*wd,mzw=mz*wd;
     for(let k=0;k<8;k++){const o=k*3,o1=base0+o,X0=G[o1],Y0=G[o1+1],Z0=G[o1+2],cq=CQ[k],x_=X0*sg;
      Y[o]=X0+((x_*Q0+Y0*Q3+Z0*Q6)*sg+mxw-X0)*cq;Y[o+1]=Y0+(x_*Q1+Y0*Q4+Z0*Q7+myw-Y0)*cq;Y[o+2]=Z0+(x_*Q2+Y0*Q5+Z0*Q8+mzw-Z0)*cq;}
     for(let k=8;k<12;k++){const o=k*3,o1=base0+o;Y[o]=G[o1];Y[o+1]=G[o1+1];Y[o+2]=G[o1+2];}
     {let a=Y[0],b_=Y[1],c_=Y[2];for(let k=1;k<=10;k++){const o=k*3,x=Y[o],y=Y[o+1],z=Y[o+2];Y[o]=x*.5+(a+Y[o+3])*.25;Y[o+1]=y*.5+(b_+Y[o+4])*.25;Y[o+2]=z*.5+(c_+Y[o+5])*.25;a=x;b_=y;c_=z;}}
     {let a=Y[0],b_=Y[1],c_=Y[2];for(let k=1;k<=9;k++){const o=k*3,x=Y[o],y=Y[o+1],z=Y[o+2];Y[o]=x*.5+(a+Y[o+3])*.25;Y[o+1]=y*.5+(b_+Y[o+4])*.25;Y[o+2]=z*.5+(c_+Y[o+5])*.25;a=x;b_=y;c_=z;}}
     for(let o=30;o<K*3;o++)Y[o]=G2[base0+o];
     T[0]=0;for(let k=1;k<=10;k++){const o=k*3,dx=Y[o]-Y[o-3],dy=Y[o+1]-Y[o-2],dz=Y[o+2]-Y[o-1];T[k]=T[k-1]+sq(dx*dx+dy*dy+dz*dz);}
     const t10=T[10];for(let k=11;k<K;k++)T[k]=t10+G2_CUM[cum0+k];
     let hk=K-1;while(hk>1&&Y[hk*3+1]<hem[oSrc])hk--;
     const yA=Y[hk*3+1],yB=hk<K-1?Y[(hk+1)*3+1]:yA-1e-6;
     const fracH=hk<K-1?clamp((yA-hem[oSrc])/(yA-yB+1e-9),0,1):0;
     const hemArc=T[hk]+(hk<K-1?(T[hk+1]-T[hk])*fracH:0);
     const stepArc=hemArc>1e-4?hemArc/(R-1-F):dnS;
     let i=1;for(let r=F;r<R;r++){const z=(r-F)*stepArc,e=r*C+c,j=e*3;while(i<K-1&&T[i]<z)i++;const m=(z-T[i-1])/(T[i]-T[i-1]+1e-9),a=(i-1)*3,x=(Y[a]+(Y[a+3]-Y[a])*m)*sgScale,y=(Y[a+1]+(Y[a+4]-Y[a+1])*m)*scale,q_=(Y[a+2]+(Y[a+5]-Y[a+2])*m)*scale;
      H[j]=ox+l0*x+u0*y+f0*q_;H[j+1]=oy+l1*x+u1*y+f1*q_;H[j+2]=oz+l2*x+u2*y+f2*q_;tie[e]=1-smooth(.08,.18,z);}
    }
   }
   for(let q=0;q<held.length;q++){const o=held[q]*3,e=q*3;H[o]=pin[e];H[o+1]=pin[e+1];H[o+2]=pin[e+2];}
   return H;
  }};
}
