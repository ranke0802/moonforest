// (copied from the comparison page by sync.sh: do not change here)
// What the new cape knows of her body, as fit.js has written it down (assets/fur-cape.json): the bodies the cloth lies on and hangs before, and the places where it is held, each carried by her joints.
// No Babylon in here: the lab runs the same file. `joints`: the names of those that count; W: their places in the world, M: the way from the bind pose there, 12 numbers for each (x y z t rows).
const smooth=(a,b,v)=>{const t=v<=a?0:v>=b?1:(v-a)/(b-a);return t*t*(3-2*t);};
export function createBody({rods,skirt,hold,joints,yoke=null}){
 const n=rods.length,ja=new Uint8Array(n),jb=new Uint8Array(n),A=new Float64Array(n*3),B=new Float64Array(n*3),ra=new Float64Array(n),rb=new Float64Array(n),slip=new Float64Array(n),arm=new Uint8Array(n+4),D=new Float64Array(n*3),out=new Float64Array((n+4)*4),kind=[],tipRod=[],tipAt=[];
 rods.forEach((r,i)=>{kind.push(r[0]);ja[i]=r[1];A.set(r.slice(2,5),i*3);jb[i]=r[5];B.set(r.slice(6,9),i*3);ra[i]=r[0]==='arm'?Math.min(r[9],.056):r[0]==='fore'?Math.min(r[9],.038):r[9];rb[i]=r[0]==='elbow'?Math.min(r[10],.042):r[0]==='arm'?Math.min(r[10],.044):r[10];slip[i]=r[11];arm[i]=r[0]==='foot'?6:/^(fore|hand|fingers|thumb)$/.test(r[0])?6+r[12]:/L\d?$/.test(joints[r[1]])&&r[12]===1?2:r[12];if(r[14]){D.set(r[14],i*3);out[i*4+3]=/^(trap|cap)$/.test(r[0])?.75:.35;}for(const t of r[13]){tipRod.push(i);tipAt.push(t);}});
 const m=hold.carry.length,from=new Uint16Array(m+1),jn=[],wt=[],P=new Float64Array(m*3);hold.carry.forEach(([p,j,w],i)=>{P.set(p,i*3);jn.push(...j);wt.push(...w);from[i+1]=jn.length;});const J=Uint8Array.from(jn),Wt=Float64Array.from(wt),bound=[...new Set(jn)];
 const S0=skirt?.strips.map(s=>({ja:s[0],a:s.slice(1,4),jb:s[4],b:s.slice(5,8),c:s.slice(8,11)}));
 const put=(W,j,x,y,z,O,o)=>{O[o]=x*W[j]+y*W[j+3]+z*W[j+6]+W[j+9];O[o+1]=x*W[j+1]+y*W[j+4]+z*W[j+7]+W[j+10];O[o+2]=x*W[j+2]+y*W[j+5]+z*W[j+8]+W[j+11];};
 const C=hold.ring.length,fixed=hold.held.length,v=new Float64Array(3),sides=[0,1].map(()=>({from:new Float64Array(3),to:new Float64Array(3),was:new Float64Array(3),is:new Float64Array(3),axis:new Float64Array(3),turn:0,near:0})),rest=yoke?Float64Array.from(yoke.p):null,holds=yoke?Float64Array.from(yoke.hold):null,armRods=[1,2].map(s=>rods.map((r,i)=>/^(cap|round|arm|elbow)$/.test(r[0])&&(r[12]===s||r[12]===3&&/^Right/.test(joints[r[1]])===(s===1))?i:-1).filter(i=>i>=0));
 const one=(i,M,out,q)=>{const x=P[i*3],y=P[i*3+1],z=P[i*3+2];let a=0,b=0,c=0;for(let e=from[i];e<from[i+1];e++){const o=J[e]*12,g=Wt[e];a+=g*(x*M[o]+y*M[o+3]+z*M[o+6]+M[o+9]);b+=g*(x*M[o+1]+y*M[o+4]+z*M[o+7]+M[o+10]);c+=g*(x*M[o+2]+y*M[o+5]+z*M[o+8]+M[o+11]);}out[q]=a;out[q+1]=b;out[q+2]=c;};
 arm[n]=arm[n+2]=arm[n+3]=5;// the sheath and its two straps (the caller's first, third and fourth rod): an open cape hangs on the inner side of them
 return {joints,count:n,kind,arm,/* the pieces of her two arms from the shoulder to the finger tips: 1 right, 2 left; from the elbow on 3 right, 4 left */limb:Uint8Array.from({length:n+4},(_,i)=>{const r=rods[i];if(!r)return 0;const low=/^(fore|hand|fingers|thumb)$/.test(r[0]),up=/^(cap|round|arm|elbow)$/.test(r[0])||r[0]==='fill'&&(r[12]===1||r[12]===2);if(!low&&!up)return 0;const s=r[0]==='fill'?r[12]:/^Right/.test(joints[r[5]])?1:2;return low?s+2:s;}),// of the arms: which are looked at (forearm, hand, fingers, thumb: are they under the cape or before it?)
  reach:rods.map((r,i)=>/^(elbow|fore|hand|fingers|thumb)$/.test(r[0])?i:-1).filter(i=>i>=0),bare:new Uint8Array(n+4),
  held:hold.held,ridge:hold.ridge-1,ring:Float64Array.from(hold.ring.flat()),hasSkirt:!!skirt,
  // the joints that also need M
  bound,
  // the thin pieces looked at between the net's places; one more: the pommel (rod n+1, the caller's)
  tips:{n:tipRod.length+1,rod:Uint8Array.from([...tipRod,n+1]),at:Float64Array.from([...tipAt,1]),on:new Uint8Array(tipRod.length+1)},
  // out: for the pieces of her trunk which way is out of her there, and from how far against it (cosine) the cloth has got on the wrong side of one
  out,
  // K: 9 numbers for each rod (two ends, two thicknesses, how much it holds the cloth); S: 3 x 3 for each strip of the skirt, then the hips' middle and three axes
  place(W,scale,K,S){for(let i=0,k=0,o=0;i<n;i++,k+=9,o+=3){put(W,ja[i]*12,A[o],A[o+1],A[o+2],K,k);put(W,jb[i]*12,B[o],B[o+1],B[o+2],K,k+3);K[k+6]=ra[i]*scale;K[k+7]=rb[i]*scale;K[k+8]=slip[i];
    const q=i*4;if(out[q+3]){const j=ja[i]*12,x=D[o],y=D[o+1],z=D[o+2],a=x*W[j]+y*W[j+3]+z*W[j+6],b=x*W[j+1]+y*W[j+4]+z*W[j+7],c=x*W[j+2]+y*W[j+5]+z*W[j+8],l=1/(Math.sqrt(a*a+b*b+c*c)+1e-9);out[q]=a*l;out[q+1]=b*l;out[q+2]=c*l;}}
   if(S0){for(let q=0;q<8;q++){const t=S0[q],o=q*9;put(W,t.ja*12,t.a[0],t.a[1],t.a[2],S,o);put(W,t.jb*12,t.b[0],t.b[1],t.b[2],S,o+3);put(W,t.jb*12,t.c[0],t.c[1],t.c[2],S,o+6);}
    const h=skirt.hips*12,c=skirt.middle,x=skirt.axes;put(W,h,c[0],c[1],c[2],S,72);for(let a=0;a<3;a++)for(let e=0;e<3;e++)S[75+a*3+e]=x[a][0]*W[h+e]+x[a][1]*W[h+3+e]+x[a][2]*W[h+6+e];}
   return n;},
  // Her shoulders and upper arms carry the cape's upper part: row r of the net (C places at H, r=0 first) where it lies by itself. A place on the arm goes with its whole swing from hanging, one on the chest with none of it, those
  // between with a part of it, round the shoulder joint: so the cloth keeps its way off her and lies over shoulder and arm however she holds it (the falls say how it differs from that). W: joints in the world, K: the bodies
  base(W,M,K,scale,H,r){const m=yoke.chest*12;if(r===0)for(let s=0;s<2;s++){const g=sides[s],j=yoke.joints[s],w=yoke.ways[s],a=yoke.arms[s][0]*12+9,e=yoke.arms[s][1]*12+9;for(let i=0;i<3;i++){g.from[i]=j[0]*M[m+i]+j[1]*M[m+3+i]+j[2]*M[m+6+i]+M[m+9+i];g.to[i]=W[a+i];g.was[i]=w[0]*M[m+i]+w[1]*M[m+3+i]+w[2]*M[m+6+i];g.is[i]=W[e+i]-W[a+i];}
    const x=g.was,y=g.is,n=v=>{const l=1/Math.sqrt(v[0]*v[0]+v[1]*v[1]+v[2]*v[2]);v[0]*=l;v[1]*=l;v[2]*=l;};n(x);n(y);const c=x[0]*y[0]+x[1]*y[1]+x[2]*y[2],A=g.axis;A[0]=x[1]*y[2]-x[2]*y[1];A[1]=x[2]*y[0]-x[0]*y[2];A[2]=x[0]*y[1]-x[1]*y[0];const l=Math.sqrt(A[0]*A[0]+A[1]*A[1]+A[2]*A[2]),t=Math.atan2(l,c);/* along an arm that stands steeper than a hundred degrees it slides back down */g.turn=t<1.75?t:1.75+(t-1.75)*.5;g.near=smooth(.8,1.5,t);if(l>1e-6){A[0]/=l;A[1]/=l;A[2]/=l;}else{A[0]=1;A[1]=A[2]=0;g.turn=0;}}
   for(let c=0;c<C;c++){const i=r*C+c,o=i*3,k=holds[i],x=rest[o],y=rest[o+1],z=rest[o+2],X=x*M[m]+y*M[m+3]+z*M[m+6]+M[m+9],Y=x*M[m+1]+y*M[m+4]+z*M[m+7]+M[m+10],Z=x*M[m+2]+y*M[m+5]+z*M[m+8]+M[m+11];if(k<=0){H[o]=X;H[o+1]=Y;H[o+2]=Z;continue;}
    const g=sides[c*2<C?0:1],u=yoke.go[i],A=g.axis,F=g.from,T=g.to,t=g.turn*u,co=Math.cos(t),si=Math.sin(t),along=u<.4?u*2.5:1,a0=X-F[0],b0=Y-F[1],d0=Z-F[2],h=(A[0]*a0+A[1]*b0+A[2]*d0)*(1-co);let a=F[0]+(T[0]-F[0])*along+a0*co+(A[1]*d0-A[2]*b0)*si+A[0]*h,b=F[1]+(T[1]-F[1])*along+b0*co+(A[2]*a0-A[0]*d0)*si+A[1]*h,d=F[2]+(T[2]-F[2])*along+d0*co+(A[0]*b0-A[1]*a0)*si+A[2]*h;
    // off the arm: two fingers' breadth, for the sleeve
    if(u>.02){const L=c*2<C?armRods[0]:armRods[1];let least=9,qx=0,qy=0,qz=0;for(let n=0;n<L.length;n++){const o=L[n]*9,dx=K[o+3]-K[o],dy=K[o+4]-K[o+1],dz=K[o+5]-K[o+2],px=a-K[o],py=b-K[o+1],pz=d-K[o+2];let s=(px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz+1e-12);s=s<0?0:s>1?1:s;const ex=px-dx*s,ey=py-dy*s,ez=pz-dz*s,l=Math.sqrt(ex*ex+ey*ey+ez*ez)+1e-9,r=K[o+6]+(K[o+7]-K[o+6])*s+.018*scale;if(l<r){const f=(r-l)/l;a+=ex*f;b+=ey*f;d+=ez*f;least=0;}else if(l-r<least){least=l-r;qx=ex/l;qy=ey/l;qz=ez/l;}}
     // and on a raised one it lies, there is no air between
     const far=(least-.012*scale)*g.near*u;if(far>0){a-=qx*far;b-=qy*far;d-=qz*far;}}
    H[o]=X+(a-X)*k;H[o+1]=Y+(b-Y)*k;H[o+2]=Z+(d-Z)*k;}},rest,holds,
  // the middle of the neck line in THIS picture (hold.middle: the place from which the falls are told, whatever the line itself does)
  neck(M,o){if(hold.middle!=null){one(hold.middle,M,o,0);return o;}o[0]=o[1]=o[2]=0;for(let i=0;i<C;i++){one(i,M,v,0);for(let e=0;e<3;e++)o[e]+=v[e]/C;}return o;},
  // right, left: how far that arm is lifted out of the thrown-back cape (0 … 1): then the yoke lies on the ridge of the shoulder; aim: where the rows after it lie then; shut: the yoke as it lies closed
  pins(M,out,right,left,aim,shut=null){const w=C-2;for(let i=0;i<fixed;i++){one(i,M,out,i*3);if(i>=C&&i<C+w){if(shut){const o=i*3,q=o-C*3;shut[q]=out[o];shut[q+1]=out[o+1];shut[q+2]=out[o+2];}const g=i-C<w/2?right:left;if(g>.002){one(fixed+i-C,M,v,0);const o=i*3;out[o]+=(v[0]-out[o])*g;out[o+1]+=(v[1]-out[o+1])*g;out[o+2]+=(v[2]-out[o+2])*g;}}}
   if(hold.middle!=null)even(out,shut,w);for(let i=0;i<w;i++)if((i<w/2?right:left)>.002)for(let r=1;r<hold.ridge;r++)one(fixed+w*r+i,M,aim,(w*(r-1)+i)*3);return out;}};
 // Collar and yoke lie round her neck evenly, a little higher behind, however chest and shoulders lean: most of a slant to one side is taken out of them, and half of what they are lower or higher behind than that (upwards and downwards only;
 // in front, where the brooch closes them, they stay with her chest). On the ground, rolling, nothing of it.
 function even(o,shut,w){const mid=C>>1,a=(C-1-LEVEL.side)*3,b=LEVEL.side*3,e=(C-1)*3,m=mid*3,vx=o[a]-o[b],vy=o[a+1]-o[b+1],vz=o[a+2]-o[b+2],fx=(o[0]+o[e])*.5,fy=(o[1]+o[e+1])*.5,fz=(o[2]+o[e+2])*.5,ux=o[m]-fx,uy=o[m+1]-fy,uz=o[m+2]-fz,h=Math.sqrt(vx*vx+vz*vz)+1e-6,g=Math.sqrt(ux*ux+uz*uz)+1e-6,k1=LEVEL.roll*smooth(.6,.9,h/Math.sqrt(h*h+vy*vy))*vy/h,k2=LEVEL.back*smooth(.6,.9,g/Math.sqrt(g*g+uy*uy))*(LEVEL.high-uy/g),cx=(o[a]+o[b])*.5,cz=(o[a+2]+o[b+2])*.5;
  for(let i=0;i<C+w;i++){const q=i*3,s=((o[q]-cx)*vx+(o[q+2]-cz)*vz)/h,t=((o[q]-fx)*ux+(o[q+2]-fz)*uz)/g;let by=(t>0?t*k2:0)-s*k1*smooth(-.02,.4,t/g);if(shut&&i>=C)shut[q-C*3+1]=o[q+1]+by;/* (for the fur: which way it lies) */if(i>=C&&by<0)by*=LEVEL.down;/* (the yoke lies on her shoulders: it is not pressed into them) */o[q+1]+=by;}}
}
export const LEVEL=Object.freeze({side:9,roll:.65,back:.5,high:.18,down:.2});
