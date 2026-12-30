// (copied from the comparison page by sync.sh: do not change here)
// What the new cape knows of her body, as fit.js has written it down (assets/fur-cape.json): the bodies the cloth lies on and hangs before, and the places where it is held, each carried by her joints.
// No Babylon in here: the lab runs the same file. `joints`: the names of those that count; W: their places in the world, M: the way from the bind pose there, 12 numbers for each (x y z t rows).
export function createBody({rods,skirt,hold,joints}){
 const n=rods.length,ja=new Uint8Array(n),jb=new Uint8Array(n),A=new Float64Array(n*3),B=new Float64Array(n*3),ra=new Float64Array(n),rb=new Float64Array(n),slip=new Float64Array(n),arm=new Uint8Array(n+4),D=new Float64Array(n*3),out=new Float64Array((n+4)*4),kind=[],tipRod=[],tipAt=[];
 rods.forEach((r,i)=>{kind.push(r[0]);ja[i]=r[1];A.set(r.slice(2,5),i*3);jb[i]=r[5];B.set(r.slice(6,9),i*3);ra[i]=r[9];rb[i]=r[10];slip[i]=r[11];arm[i]=r[0]==='foot'?6:r[12];if(r[14]){D.set(r[14],i*3);out[i*4+3]=/^(trap|cap)$/.test(r[0])?.75:.35;}for(const t of r[13]){tipRod.push(i);tipAt.push(t);}});
 const m=hold.carry.length,from=new Uint16Array(m+1),jn=[],wt=[],P=new Float64Array(m*3);hold.carry.forEach(([p,j,w],i)=>{P.set(p,i*3);jn.push(...j);wt.push(...w);from[i+1]=jn.length;});const J=Uint8Array.from(jn),Wt=Float64Array.from(wt),bound=[...new Set(jn)];
 const S0=skirt?.strips.map(s=>({ja:s[0],a:s.slice(1,4),jb:s[4],b:s.slice(5,8),c:s.slice(8,11)}));
 const put=(W,j,x,y,z,O,o)=>{O[o]=x*W[j]+y*W[j+3]+z*W[j+6]+W[j+9];O[o+1]=x*W[j+1]+y*W[j+4]+z*W[j+7]+W[j+10];O[o+2]=x*W[j+2]+y*W[j+5]+z*W[j+8]+W[j+11];};
 const C=hold.ring.length,fixed=hold.held.length,v=new Float64Array(3);
 const one=(i,M,out,q)=>{const x=P[i*3],y=P[i*3+1],z=P[i*3+2];let a=0,b=0,c=0;for(let e=from[i];e<from[i+1];e++){const o=J[e]*12,g=Wt[e];a+=g*(x*M[o]+y*M[o+3]+z*M[o+6]+M[o+9]);b+=g*(x*M[o+1]+y*M[o+4]+z*M[o+7]+M[o+10]);c+=g*(x*M[o+2]+y*M[o+5]+z*M[o+8]+M[o+11]);}out[q]=a;out[q+1]=b;out[q+2]=c;};
 arm[n]=arm[n+2]=arm[n+3]=5;// the sheath and its two straps (the caller's first, third and fourth rod): an open cape hangs on the inner side of them
 return {joints,count:n,kind,arm,// of the arms: which are looked at (forearm, hand, fingers, thumb: are they under the cape or before it?)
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
  // the middle of the neck line in THIS picture
  neck(M,o){o[0]=o[1]=o[2]=0;for(let i=0;i<C;i++){one(i,M,v,0);for(let e=0;e<3;e++)o[e]+=v[e]/C;}return o;},
  // right, left: how far that arm is lifted out of the thrown-back cape (0 … 1): then the yoke lies on the ridge of the shoulder; aim: where the rows after it lie then; shut: the yoke as it lies closed
  pins(M,out,right,left,aim,shut=null){const w=C-2;for(let i=0;i<fixed;i++){one(i,M,out,i*3);if(i>=C&&i<C+w){if(shut){const o=i*3,q=o-C*3;shut[q]=out[o];shut[q+1]=out[o+1];shut[q+2]=out[o+2];}const g=i-C<w/2?right:left;if(g>.002){one(fixed+i-C,M,v,0);const o=i*3;out[o]+=(v[0]-out[o])*g;out[o+1]+=(v[1]-out[o+1])*g;out[o+2]+=(v[2]-out[o+2])*g;}}}
   for(let i=0;i<w;i++)if((i<w/2?right:left)>.002)for(let r=1;r<hold.ridge;r++)one(fixed+w*r+i,M,aim,(w*(r-1)+i)*3);return out;}};
}
