// (copied from the comparison page by sync.sh: do not change here)
// The drapes: how the cape comes to rest on her with her arms held in this way and in that, each worked out beforehand with the slow solver until it was still (lab/arms2.mjs): arms hanging, a hand on the hilt, the guards, some
// ways between them. In each of them the arm goes out through the opening in front (or hangs under the cloth) and the cloth lies over shoulder, upper arm and elbow, nothing through anything.
// From them the shape for this moment is mixed, each half of the cape by its own arm (wear.js), and every one of them is first CARRIED to where her arms are now: what lies on an upper arm goes with that upper arm, what lies on
// a forearm with that, what is on her shoulders with her chest; what hangs goes along with the last place above it that lies on something, and stays plumb. So the arm is under the cloth between two drapes too. No Babylon in here.
const smooth=(a,b,v)=>{const t=v<=a?0:v>=b?1:(v-a)/(b-a);return t*t*(3-2*t);};
export const FIRST=2;// the first row that is not held at her neck
// how thick arm and forearm are with sleeve and bracer (m), and how near the cloth must be to go all the way with them, from where on not at all; how much a row goes with her chest
export const CARRY=Object.freeze({thick:[.062,.046],on:.022,off:.095,chest:[1,1,1,.85,.6,.35,.15,.05,0,0,0,0]});
// what turns the way a into the way b by the shortest path (3 x 3, rows: where x, y, z go)
export function turnTo(a,b,o){const c=a[0]*b[0]+a[1]*b[1]+a[2]*b[2],x=a[1]*b[2]-a[2]*b[1],y=a[2]*b[0]-a[0]*b[2],z=a[0]*b[1]-a[1]*b[0],k=1/(1+(c>-.98?c:-.98));o[0]=c+x*x*k;o[1]=x*y*k+z;o[2]=x*z*k-y;o[3]=x*y*k-z;o[4]=c+y*y*k;o[5]=y*z*k+x;o[6]=x*z*k+y;o[7]=y*z*k-x;o[8]=c+z*z*k;return o;}
// arms: of each drape 24 numbers (right: shoulder, elbow, wrist, knuckles; left the same), chest: 9 (her chest's own left, up, ahead), all in her upright frame from the middle of the neck line; data: rows 2 to the hem, x y z
export function createDrapes({shapes,arms,chest,data},C,R){
 const n=shapes.length,M=C*(R-FIRST),X=new Float32Array(n*M*3),wu=new Float32Array(n*M),wf=new Float32Array(n*M),A=Float64Array.from(arms),B=Float64Array.from(chest),S={};X.set(data);shapes.forEach((name,i)=>{S[name]=X.subarray(i*M*3,(i+1)*M*3);});
 const half=Float64Array.from({length:C},(_,c)=>smooth(16,24,c)),wc=Float64Array.from({length:R},(_,r)=>CARRY.chest[r]);
 // which place lies on what
 const seg=(x,y,z,a,b,long)=>{const dx=(A[b]-A[a])*long,dy=(A[b+1]-A[a+1])*long,dz=(A[b+2]-A[a+2])*long,px=x-A[a],py=y-A[a+1],pz=z-A[a+2];let t=(px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz);t=t<0?0:t>1?1:t;return Math.hypot(px-dx*t,py-dy*t,pz-dz*t);};
 for(let k=0;k<n;k++)for(let r=FIRST;r<R;r++)for(let c=0;c<C;c++){const i=k*M+(r-FIRST)*C+c,o=i*3,g=k*24+(c*2<C?0:12),x=X[o],y=X[o+1],z=X[o+2],a=smooth(CARRY.off,CARRY.on,seg(x,y,z,g,g+3,1)-CARRY.thick[0]),b=smooth(CARRY.off,CARRY.on,seg(x,y,z,g+3,g+6,1.38)-CARRY.thick[1]),m=Math.max(a,b),q=m/(a*a+b*b+1e-9),mid=smooth(4,1,Math.abs(c-(C-1)/2)-0);wu[i]=a*a*q*(1-mid);wf[i]=b*b*q*(1-mid);}
 // and which side of it the cloth is on there: +1 the arm is under the cloth, -1 it is before it (a forearm that is out and comes back over her shoulder)
 const gu=new Float32Array(n*M),gf=new Float32Array(n*M);for(let k=0;k<n;k++)for(let r=FIRST;r<R;r++)for(let c=0;c<C;c++){const i=k*M+(r-FIRST)*C+c;if(!(wu[i]>0||wf[i]>0))continue;const o=i*3,a=(c?i-1:i)*3,b=(c<C-1?i+1:i)*3,u=(r>FIRST?i-C:i)*3,d=(r<R-1?i+C:i)*3,ax=X[b]-X[a],ay=X[b+1]-X[a+1],az=X[b+2]-X[a+2],bx=X[d]-X[u],by=X[d+1]-X[u+1],bz=X[d+2]-X[u+2],nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx,l=Math.hypot(nx,ny,nz)+1e-9,g=k*24+(c*2<C?0:12);
  const sign=(p,q,long)=>{const dx=(A[q]-A[p])*long,dy=(A[q+1]-A[p+1])*long,dz=(A[q+2]-A[p+2])*long,px=X[o]-A[p],py=X[o+1]-A[p+1],pz=X[o+2]-A[p+2];let t=(px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz);t=t<0?0:t>1?1:t;const ex=px-dx*t,ey=py-dy*t,ez=pz-dz*t,v=(ex*nx+ey*ny+ez*nz)/l/(Math.hypot(ex,ey,ez)+1e-9);return v>.2?1:v<-.2?-1:v*5;};gu[i]=wu[i]>0?sign(g,g+3,1)*wu[i]:0;gf[i]=wf[i]>0?sign(g+3,g+6,1.38)*wf[i]:0;}
 const Q=new Float64Array(9),U=new Float64Array(9),F=new Float64Array(9),tu=new Float64Array(3),tf=new Float64Array(3),d0=new Float64Array(3),d1=new Float64Array(3),sum=new Float64Array(C*R*3),tie=new Float64Array(C*R),sideU=new Float64Array(C*R),sideF=new Float64Array(C*R),at_=new Uint8Array(n),dir=(P,a,b,o)=>{const x=P[b]-P[a],y=P[b+1]-P[a+1],z=P[b+2]-P[a+2],l=1/(Math.sqrt(x*x+y*y+z*z)+1e-9);o[0]=x*l;o[1]=y*l;o[2]=z*l;return o;};
 return {S,half,tie,sideU,sideF,X,wu,wf,
  // right, left: how much of each drape that half takes; pose: wear.js (up, left, front, at; arm: 24 numbers, chest: 9, as above); pin: where the held places are; out: where every place of the net is at home now
  mix([right,left],pose,scale,held,pin,out){sum.fill(0);tie.fill(0);sideU.fill(0);sideF.fill(0);const N=pose.arm,Z=pose.chest;
   for(let k=0;k<n;k++){if(!(right[k]>0||left[k]>0))continue;
    // her chest: from how it stood there to how it stands now
    const b=k*9;for(let i=0;i<3;i++)for(let j=0;j<3;j++)Q[i*3+j]=B[b+i]*Z[j]+B[b+3+i]*Z[3+j]+B[b+6+i]*Z[6+j];
    for(let s=0;s<2;s++){const w0=s?left[k]:right[k];if(!(w0>0))continue;const g=k*24+s*12,h=s*12;turnTo(dir(A,g,g+3,d0),dir(N,h,h+3,d1),U);turnTo(dir(A,g+3,g+6,d0),dir(N,h+3,h+6,d1),F);for(let e=0;e<3;e++){tu[e]=N[h+e]-(A[g]*U[e]+A[g+1]*U[3+e]+A[g+2]*U[6+e]);tf[e]=N[h+3+e]-(A[g+3]*F[e]+A[g+4]*F[3+e]+A[g+5]*F[6+e]);}
     const c0=s?17:0,c1=s?C:C-17;for(let c=c0;c<c1;c++){const w=w0*(s?half[c]:1-half[c]);if(w<=0)continue;let a0=0,a1=0,a2=0;for(let r=FIRST;r<R;r++){const i=k*M+(r-FIRST)*C+c,o=i*3,x=X[o],y=X[o+1],z=X[o+2],q=wc[r],p=1-q;
       if(q>0){a0=a0*p+(x*Q[0]+y*Q[3]+z*Q[6]-x)*q;a1=a1*p+(x*Q[1]+y*Q[4]+z*Q[7]-y)*q;a2=a2*p+(x*Q[2]+y*Q[5]+z*Q[8]-z)*q;}
       const u=wu[i],f=wf[i],v=u+f;if(v>0){const m=1-v;a0=a0*m+(x*U[0]+y*U[3]+z*U[6]+tu[0]-x)*u+(x*F[0]+y*F[3]+z*F[6]+tf[0]-x)*f;a1=a1*m+(x*U[1]+y*U[4]+z*U[7]+tu[1]-y)*u+(x*F[1]+y*F[4]+z*F[7]+tf[1]-y)*f;a2=a2*m+(x*U[2]+y*U[5]+z*U[8]+tu[2]-z)*u+(x*F[2]+y*F[5]+z*F[8]+tf[2]-z)*f;}
       const j=(r*C+c)*3;sum[j]+=(x+a0)*w;sum[j+1]+=(y+a1)*w;sum[j+2]+=(z+a2)*w;if(v>0){const e=r*C+c;tie[e]+=v*w;sideU[e]+=gu[i]*w;sideF[e]+=gf[i]*w;}}}}}
   const {left:l,up:u,front:f,at}=pose,l0=l[0]*scale,l1=l[1]*scale,l2=l[2]*scale,u0=u[0]*scale,u1=u[1]*scale,u2=u[2]*scale,f0=f[0]*scale,f1=f[1]*scale,f2=f[2]*scale;for(let j=FIRST*C*3;j<C*R*3;j+=3){const x=sum[j],y=sum[j+1],z=sum[j+2];out[j]=at[0]+l0*x+u0*y+f0*z;out[j+1]=at[1]+l1*x+u1*y+f1*z;out[j+2]=at[2]+l2*x+u2*y+f2*z;}
   for(let q=0;q<held.length;q++){const o=held[q]*3,e=q*3;out[o]=pin[e];out[o+1]=pin[e+1];out[o+2]=pin[e+2];}
   // what lies on her does not stay behind: the first rows with her shoulders, the others as far as they lie on an arm
   for(let r=FIRST;r<R;r++)for(let c=0;c<C;c++){const i=r*C+c,q=r===2?1:r===3?.92:r===4?.7:0;if(tie[i]<q)tie[i]=q;}return out;}};
}
