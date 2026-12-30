// (copied from the comparison page by sync.sh: do not change here)
// How the cape lies on her at this moment: one sheet, closed at the brooch. Only the strip on shoulder and upper arm is carried by her; from where the cloth leaves her it hangs plumb, by its weight.
// Everything is made from few falls worked out beforehand with her arms hanging (base: without the sheath, with it, with a hand on the hilt). What an arm does to its half of the cape is reckoned, not stored:
//  - an arm that hangs, hand at her side, is under the cape: the fall as it is;
//  - an arm that goes out goes out through the opening in front: the front edge slips behind elbow and forearm and hangs down there;
//  - an arm that is raised comes out from under the front edge: that crosses the upper arm (at `cross` of its length: the steeper the arm the nearer to the shoulder: wool slides), the cloth between there and the shoulder lies over the
//    arm and falls plumb on its outer side.
// All of it is a smooth answer to how she stands now, so nothing can jump, and nothing trembles when she stands still. No Babylon in here; nothing is made anew from picture to picture.
const SIDE=globalThis.process?.env?.SIDE==="1";const D=Math.PI/180,smooth=(a,b,v)=>{const t=v<=a?0:v>=b?1:(v-a)/(b-a);return t*t*(3-2*t);},mix=(a,b,k)=>a+(b-a)*k,sq=Math.sqrt;
// her own axes: upright she carries the cape by its weight, round the plumb line; rolling, round her own spine. M: the chest's way from its bind pose (12 numbers from k on)
export function axesOf(M,k,l,u,f){const n=(q,out)=>{const x=M[k+q],y=M[k+q+1],z=M[k+q+2],g=1/Math.sqrt(x*x+y*y+z*z);out[0]=x*g;out[1]=y*g;out[2]=z*g;};n(3,u);n(6,f);const up=smooth(.25,.65,u[1]);u[0]*=1-up;u[1]=u[1]*(1-up)+up;u[2]*=1-up;let g=1/Math.sqrt(u[0]*u[0]+u[1]*u[1]+u[2]*u[2]);u[0]*=g;u[1]*=g;u[2]*=g;g=f[0]*u[0]+f[1]*u[1]+f[2]*u[2];f[0]-=u[0]*g;f[1]-=u[1]*g;f[2]-=u[2]*g;
 g=1/Math.sqrt(f[0]*f[0]+f[1]*f[1]+f[2]*f[2]);f[0]*=g;f[1]*=g;f[2]*=g;l[0]=u[1]*f[2]-u[2]*f[1];l[1]=u[2]*f[0]-u[0]*f[2];l[2]=u[0]*f[1]-u[1]*f[0];return up;}
// both arms (right, left: shoulder, elbow, wrist, knuckles) from the middle of the neck line, and her chest's own three ways, all in her upright frame (metres of the model)
export function armsOf(W,arms,M,k,pose,scale){const {left:l,up:u,front:f,at,arm,chest}=pose,m=1/scale;for(let s=0;s<2;s++)for(let q=0;q<4;q++){const o=arms[s][q],e=(s*4+q)*3,x=(W[o]-at[0])*m,y=(W[o+1]-at[1])*m,z=(W[o+2]-at[2])*m;arm[e]=x*l[0]+y*l[1]+z*l[2];arm[e+1]=x*u[0]+y*u[1]+z*u[2];arm[e+2]=x*f[0]+y*f[1]+z*f[2];}
 for(let a=0;a<3;a++){const x=M[k+a*3],y=M[k+a*3+1],z=M[k+a*3+2],g=1/Math.sqrt(x*x+y*y+z*z);chest[a*3]=(x*l[0]+y*l[1]+z*l[2])*g;chest[a*3+1]=(x*u[0]+y*u[1]+z*u[2])*g;chest[a*3+2]=(x*f[0]+y*f[1]+z*f[2])*g;}}
export const HANG=Object.freeze({
 first:2,// the first row that is not held at her neck
 grid:.045,steps:18,// the falls are read every so many metres from there on
 arm:.088,// how far the cloth's middle stays off the bones of a raised arm (sleeve and all)
 stay:[.082,.062],// how near the cloth may come to the bones of upper arm and forearm when it lies there
 elbow:.085,// and outside of an elbow that hangs
 beside:.085,// no nearer to the middle than this does the front edge cross an arm that is held across
 on:7,off:6,// so many columns lie on a raised upper arm; over so many more the fall comes back to that of her back
 out:[.09,.17],raised:[-.27,-.16],// how far ahead of the shoulder line a hand is, or how high (m from the neck), when it is out of the cape
 quick:[9,2.2],// how quickly the edge gives way to an arm that goes out, how slowly it falls shut again (1/s)
 slip:[.040,2.0,.30],// what lies on an arm slips back along it by so much (m) at so many m/s of the elbow, and comes back in so many seconds
});
export function createHang(names,base,C,R,down,spec=HANG){
 const I=n=>names.indexOf(n),chest=I('Spine2')*12,arms=['Right','Left'].map(s=>[I(s+'Arm')*12+9,I(s+'ForeArm')*12+9,I(s+'Hand')*12+9,I(s+'HandMiddle1')*12+9]),h=(C-1)/2,F=spec.first,K=spec.steps,V=base.length,n1=h+1;
 // ---- the falls: base[v][side][column from the front edge][step], outwards, up, ahead; from the last row on straight down
 const G=new Float64Array(V*2*n1*K*3),az=new Float64Array(V*2*n1);for(let v=0;v<V;v++)for(let s=0;s<2;s++)for(let d=0;d<=h;d++){const c=s?C-1-d:d,sg=s?1:-1,P=[];for(let r=F;r<R;r++){const o=((r-F)*C+c)*3,S=base[v].shape;P.push([S[o]*sg,S[o+1],S[o+2]]);}const L=[0];for(let i=1;i<P.length;i++)L.push(L[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1],P[i][2]-P[i-1][2]));
  for(let k=0;k<K;k++){const g=k*spec.grid,o=(((v*2+s)*n1+d)*K+k)*3;let i=1;while(i<P.length-1&&L[i]<g)i++;const t=(g-L[i-1])/(L[i]-L[i-1]+1e-9),a=P[i-1],b=P[i];if(t<=1)for(let e=0;e<3;e++)G[o+e]=a[e]+(b[e]-a[e])*t;else{const x=g-L[L.length-1];G[o]=b[0];G[o+1]=b[1]-x;G[o+2]=b[2];}}
  const o=(((v*2+s)*n1+d)*K+7)*3;az[(v*2+s)*n1+d]=Math.atan2(G[o],G[o+2])/D;}
 for(let i=0;i<az.length;i++)if(i%n1){if(az[i]<az[i-1]+.5)az[i]=az[i-1]+.5;}
 // which column of a fall stands at this angle from the front
 const column=(v,s,a)=>{const o=(v*2+s)*n1;let d=0;while(d<h-1&&az[o+d+1]<a)d++;const t=(a-az[o+d])/(az[o+d+1]-az[o+d]);return d+(t<0?0:t>1?1:t);};
 const u=new Float64Array(3),l=new Float64Array(3),f=new Float64Array(3),o_=new Float64Array(3),pose={up:u,left:l,front:f,at:o_,upright:1,share:[null,null],high:new Float64Array(2),out:new Float64Array(2),lift:new Float64Array(2),follow:new Float64Array(2),limb:new Float64Array(12),wrist:new Float64Array(6),arm:new Float64Array(24),chest:new Float64Array(9),slip:new Float64Array(2),shut:1,sheath:true,hilt:0};
 let known=false;const elbow=new Float64Array(6),was=new Float64Array(2),out=new Float64Array(2);
 const tie=new Float64Array(C*R),sideU=new Float64Array(C*R),sideF=new Float64Array(C*R),Q=new Float64Array(9),B0=base.map(b=>Float64Array.from(b.chest)),HA=base[V-1].arms;// (the last fall: her left hand on the hilt)
 const Y=new Float64Array((K+2)*3),Z=new Float64Array((K+2)*3),T=new Float64Array(K+2),way=new Float64Array(8*3),wl=new Float64Array(8);
 const at3=new Float64Array(3),off=(bx,by,bz,dx,dy,dz,rr,rise)=>{const x=at3[0]-bx,y=at3[1]-by,z=at3[2]-bz;let t=(x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz+1e-9);t=t<0?0:t>1?1:t;const a=x-dx*t,b=y-dy*t,c=z-dz*t,e2=a*a+b*b+c*c;if(e2>=rr*rr)return;const h=1/(sq(at3[0]*at3[0]+at3[2]*at3[2])+1e-6),v=rise/(sq(e2)+1e-3);let n0=at3[0]*h*(1-rise)+a*v,n1=b*v,n2=at3[2]*h*(1-rise)+c*v;const n=1/(sq(n0*n0+n1*n1+n2*n2)+1e-6);n0*=n;n1*=n;n2*=n;const w=a*n0+b*n1+c*n2,l=sq(w*w-e2+rr*rr)-w;at3[0]+=n0*l;at3[1]+=n1*l;at3[2]+=n2*l;};
 return {pose,tie,sideU,sideF,rest(){known=false;},
  // W: joints in the world (12 numbers each), M: bind -> world, neck: middle of the neck line; sheath: is one at her side?
  read(dt,W,M,neck,sheath=true,scale=1){pose.upright=axesOf(M,chest,l,u,f);o_[0]=neck[0];o_[1]=neck[1];o_[2]=neck[2];armsOf(W,arms,M,chest,pose,scale);pose.sheath=sheath;const first=!known||!(dt>0),A=pose.arm;
   for(let s=0;s<2;s++){const a=arms[s];for(let e=0;e<3;e++){pose.limb[s*6+e]=W[a[0]+e];pose.limb[s*6+3+e]=W[a[1]+e];pose.wrist[s*3+e]=W[a[2]+e];}
    const g=s*12,low=s&&sheath?.08:.07*(1-smooth(-.40,-.30,A[g+7]))/* (her left hand rests on the hilt: it is under the edge there) */,to=Math.max(smooth(spec.out[0]+low,spec.out[1]+low,A[g+8]),smooth(spec.raised[0],spec.raised[1],A[g+7])),q=to>out[s]?spec.quick[0]:spec.quick[1];out[s]=first?to:out[s]+(to-out[s])*(1-Math.exp(-dt*q));pose.out[s]=out[s];
    const ux=A[g+3]-A[g],uy=A[g+4]-A[g+1],uz=A[g+5]-A[g+2],m=1/sq(ux*ux+uy*uy+uz*uz+1e-9);pose.high[s]=smooth(66,98,Math.acos(Math.max(-1,Math.min(1,-uy*m)))/D);
    if(!first){const v=sq((A[g+3]-elbow[s*3])**2+(A[g+4]-elbow[s*3+1])**2+(A[g+5]-elbow[s*3+2])**2)/dt,to=spec.slip[0]*Math.min(1,v/spec.slip[1]);pose.slip[s]+=(to-pose.slip[s])*(1-Math.exp(-dt/(to>pose.slip[s]?spec.slip[2]*.3:spec.slip[2])));}else pose.slip[s]=0;
    elbow[s*3]=A[g+3];elbow[s*3+1]=A[g+4];elbow[s*3+2]=A[g+5];const high=pose.arm[g+4];pose.follow[s]=first?1:Math.max(0,Math.min(1,.5+(high-was[s])/dt/.5));was[s]=high;}
   {let q=0;for(let e=3;e<9;e++){const d=A[12+e]-HA[12+e];q+=d*d;}pose.hilt=sheath?1:0;}
   known=true;pose.shut=1-smooth(.05,.45,Math.max(out[0],out[1]));return pose;},
  // out: where every place of the net is at home now (world); pin: where the held places are
  mix(_,p,scale,held,pin,H){const A=p.arm,Zc=p.chest;tie.fill(0);sideU.fill(0);sideF.fill(0);
   for(let s=0;s<2;s++){const sg=s?1:-1,g=s*12,vA=s&&p.sheath?1:0,vB=2,/* (her right half: the fall over a hanging arm; the left one as it lies over the sheath) */hb=s?p.hilt*(1-p.out[s]):0,ax=A[g]*sg,ay=A[g+1],az_=A[g+2],ex=A[g+3]*sg-ax,ey=A[g+4]-ay,ez=A[g+5]-az_,len=sq(ex*ex+ey*ey+ez*ez)+1e-9,uy=ey/len,elev=Math.asin(uy<-1?-1:uy>1?1:uy)/D,rise=smooth(-62,-34,elev)*p.out[s];
    // where the front edge crosses the upper arm, and which way is over it and outside of it there
    let t=elev<-35?.50:elev<0?mix(.50,.42,(elev+35)/35):elev<45?mix(.42,.25,elev/45):mix(.25,.15,(elev-45)/45);
    // (an arm that crosses before her chest: the edge stays beside her neck, it does not come before her chin)
    if(ex<0){const q=Math.max(.06,(ax-spec.beside)/(-ex+.02));t=t*q/Math.pow(t**4+q**4,.25);}t=Math.max(.05,t-p.slip[s]/len);
    let hx=ex,hz=ez;const hl=sq(hx*hx+hz*hz)+1e-6;hx/=hl;hz/=hl;let nx=hz,nz=-hx;/* outwards of an arm that points ahead, behind one that points sideways */const ux=ex/len,uz=ez/len;let px=-ux*uy,py=1-uy*uy,pz=-uz*uy;const pl=1/(sq(px*px+py*py+pz*pz)+1e-6);px*=pl;py*=pl;pz*=pl;
    // the elbow that hangs: outside of the forearm
    let fx=A[g+6]*sg-ax-ex,fz=A[g+8]-az_-ez;const fl=sq(fx*fx+fz*fz)+.03;fx/=fl;fz/=fl;const wx=ax+ex+(fz*spec.elbow),wz=az_+ez-(fx*spec.elbow)+0,aHang=Math.max(8,Math.min(112,Math.atan2(wx,wz)/D)),aA=Math.max(50,Math.min(135,Math.atan2(ax+nx*spec.arm,az_+nz*spec.arm)/D)),aX=Math.max(8,Math.min(125,Math.atan2(ax+ex*t+nx*spec.arm,az_+ez*t+nz*spec.arm)/D));
    const slim=.8*p.out[s]*(1-smooth(.17,.25,sq((ax+ex)**2+(az_+ez)**2)));const v0=vA,qHang=column(v0,s,aHang)*p.out[s],qA=column(v0,s,aA),qX=Math.min(qA,column(v0,s,aX)),on=3+Math.min(spec.on-3,t*len/.028);/* (a short piece of arm carries few columns: no bundle) */
    // her chest, from how it stood there to how it stands now
    const b=B0[hb>.5?vB:v0];for(let i=0;i<3;i++)for(let j=0;j<3;j++)Q[i*3+j]=b[i]*Zc[j]+b[3+i]*Zc[3+j]+b[6+i]*Zc[6+j];
    const last=s?h:h-1;for(let d=0;d<=last;d++){const c=s?C-1-d:d,dn=down[c],qh=qHang+(h-qHang)*d/h,qr=d<on?mix(qX,qA,d/on):mix(qA,h,(d-on)/(h-on)),q=mix(qh,qr,rise),w=rise*(1-smooth(on+1,on+spec.off,d));
     // the fall there: from its own place at the neck over to the column that hangs where this one hangs now
     for(let k=0;k<K;k++){const e=smooth(0,4,k),x=d+(q-d)*e,i=Math.min(h-1,x|0),m=x-i,o=k*3,o0=(((v0*2+s)*n1+i)*K+k)*3,o1=o0+K*3;let X=G[o0]+(G[o1]-G[o0])*m,Y_=G[o0+1]+(G[o1+1]-G[o0+1])*m,Z_=G[o0+2]+(G[o1+2]-G[o0+2])*m;
      if(hb>0){const p0=(((vB*2+s)*n1+i)*K+k)*3,p1=p0+K*3;X+=(G[p0]+(G[p1]-G[p0])*m-X)*hb;Y_+=(G[p0+1]+(G[p1+1]-G[p0+1])*m-Y_)*hb;Z_+=(G[p0+2]+(G[p1+2]-G[p0+2])*m-Z_)*hb;}
      const cq=1-smooth(1,8,k);if(cq>0){const x_=X*sg,a=x_*Q[0]+Y_*Q[3]+Z_*Q[6],b_=x_*Q[1]+Y_*Q[4]+Z_*Q[7],c_=x_*Q[2]+Y_*Q[5]+Z_*Q[8];X+=(a*sg-X)*cq;Y_+=(b_-Y_)*cq;Z_+=(c_-Z_)*cq;}Y[o]=X;Y[o+1]=Y_;Y[o+2]=Z_;}
     // (where no arm is under the cloth it falls straight from her shoulder, it does not stand out over nothing)
     if(slim>0){const o3=9,r3=sq(Y[o3]*Y[o3]+Y[o3+2]*Y[o3+2]);for(let k=4;k<K;k++){const o=k*3,rk=sq(Y[o]*Y[o]+Y[o+2]*Y[o+2]);if(rk>r3){const m=(r3+(rk-r3)*(1-slim))/rk;Y[o]*=m;Y[o+2]*=m;}}}
     let free=.10;// from where on (m from the first row) it hangs
     if(w>0){// over the arm: from the neck up along its inner side, over it, down on its outer side
      const tau=d<on?t*(1-d/on):0,r=spec.arm,cx=ax+ex*tau,rise_=ey*tau,cy=ay+(rise_>.02?.02+(rise_-.02)*.25:rise_),cz=az_+ez*tau;/* (up a raised arm it does not climb: it slides down to her shoulder) */way[0]=Y[0];way[1]=Y[1];way[2]=Y[2];
      const turn=(i,n_,p_)=>{way[i]=cx+nx*r*n_+px*r*p_;way[i+1]=cy+py*r*p_;way[i+2]=cz+nz*r*n_+pz*r*p_;};turn(3,-.90,.45);turn(6,-.40,.92);turn(9,.42,.91);turn(12,.92,.42);turn(15,1.10,-.12);
      // it does not climb to her jaw
      for(let e=4;e<=13;e+=3)if(way[e]>.035)way[e]=.035+(way[e]-.035)*.35;
      // an arm that stands up leaves no room between it and her neck: there the edge lies before the root of the arm and goes round it on its outer side
      {const m=smooth(.35,.75,py);if(m<1){const qx=ax*.55,qy=ay-.075,qz=az_+.095,ox=ax+.055+nx*.03,oy=ay-.055,oz=az_+.075;for(let e=0;e<3;e++){const q=e===0?qx:e===1?qy:qz,o=e===0?ox:e===1?oy:oz;way[3+e]=mix(q,way[3+e],m);way[6+e]=mix((q+o)*.5,way[6+e],m);way[9+e]=mix(o,way[9+e],m);}}}
      way[18]=way[15]+nx*.05;way[19]=cy-.81;way[20]=way[17]+nz*.05;
      wl[0]=0;for(let i=1;i<7;i++)wl[i]=wl[i-1]+sq((way[i*3]-way[i*3-3])**2+(way[i*3+1]-way[i*3-2])**2+(way[i*3+2]-way[i*3-1])**2);free=mix(free,wl[5],w);let i=1;for(let k=0;k<K;k++){const z=k*spec.grid;while(i<6&&wl[i]<z)i++;const m=(z-wl[i-1])/(wl[i]-wl[i-1]+1e-9),a=(i-1)*3,o=k*3;Y[o]+=(way[a]+(way[a+3]-way[a])*m-Y[o])*w;Y[o+1]+=(way[a+1]+(way[a+4]-way[a+1])*m-Y[o+1])*w;Y[o+2]+=(way[a+2]+(way[a+5]-way[a+2])*m-Y[o+2])*w;}}
     // without corners, and as long as it is cut
     for(let pass=0,all=w>0?4:2;pass<all;pass++){let a=Y[0],b_=Y[1],c_=Y[2];for(let k=1;k<K-1;k++){const o=k*3,x=Y[o],y=Y[o+1],z=Y[o+2];Y[o]=x*.5+(a+Y[o+3])*.25;Y[o+1]=y*.5+(b_+Y[o+4])*.25;Y[o+2]=z*.5+(c_+Y[o+5])*.25;a=x;b_=y;c_=z;}}
     // off the arm itself: straight away from it (a hanging one lies under the fall already)
     if(p.out[s]>.02)for(let g2=0;g2<2;g2++){const bx=g2?ax+ex:ax,by=g2?ay+ey:ay,bz=g2?az_+ez:az_,dx=g2?A[g+6]*sg-bx:ex,dy=g2?A[g+7]-by:ey,dz=g2?A[g+8]-bz:ez,dd=1/(dx*dx+dy*dy+dz*dz+1e-9),rr=spec.stay[g2]*p.out[s];for(let k=1;k<K;k++){const o=k*3,x=Y[o]-bx,y=Y[o+1]-by,z=Y[o+2]-bz;let t=(x*dx+y*dy+z*dz)*dd;t=t<0?0:t>1?1:t;const x1=x-dx*t,y1=y-dy*t,z1=z-dz*t,e2=x1*x1+y1*y1+z1*z1;if(e2<rr*rr){const m=rr/(sq(e2)+1e-6)-1;Y[o]+=x1*m;Y[o+1]+=y1*m;Y[o+2]+=z1*m;}}}
     T[0]=0;for(let k=1;k<K;k++){const o=k*3;T[k]=T[k-1]+sq((Y[o]-Y[o-3])**2+(Y[o+1]-Y[o-2])**2+(Y[o+2]-Y[o-1])**2);}
     const half=d===h?1:1;let i=1;for(let r=F;r<R;r++){const z=(r-F)*dn,e=r*C+c,j=e*3;while(i<K-1&&T[i]<z)i++;const m=(z-T[i-1])/(T[i]-T[i-1]+1e-9),a=(i-1)*3,X3=Y[a]+(Y[a+3]-Y[a])*m,Y3=Y[a+1]+(Y[a+4]-Y[a+1])*m,Z3=Y[a+2]+(Y[a+5]-Y[a+2])*m;at3[0]=X3;at3[1]=Y3;at3[2]=Z3;if(p.out[s]>.02){off(ax,ay,az_,ex,ey,ez,spec.stay[0]*p.out[s],rise);off(ax+ex,ay+ey,az_+ez,A[g+6]*sg-ax-ex,A[g+7]-ay-ey,A[g+8]-az_-ez,spec.stay[1]*p.out[s],rise);}const x=at3[0]*sg*scale,y=at3[1]*scale,q_=at3[2]*scale;
      H[j]=o_[0]+l[0]*x+u[0]*y+f[0]*q_;H[j+1]=o_[1]+l[1]*x+u[1]*y+f[1]*q_;H[j+2]=o_[2]+l[2]*x+u[2]*y+f[2]*q_;
      tie[e]=1-smooth(free-.02,free+.08,z);if(SIDE&&w>0)sideU[e]=w*half;}}}
   for(let q=0;q<held.length;q++){const o=held[q]*3,e=q*3;H[o]=pin[e];H[o+1]=pin[e+1];H[o+2]=pin[e+2];}return H;}};
}
