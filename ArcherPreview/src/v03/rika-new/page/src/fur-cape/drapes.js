// (copied from the comparison page by sync.sh: do not change here)
// The drapes: how the cape comes to rest on her with her arms held in this way and in that, each worked out beforehand with the slow solver until it was still (lab/arms.mjs): arms hanging, a hand on the hilt, the guards, some
// ways between them. From them the shape for this moment is mixed, each half of the cape by its own arm (wear.js). The upper rows are kept with her chest, shoulders and upper arms, what hangs below them as it hangs from there (plumb, whichever way
// she leans). No Babylon in here.
export const TOP=4;// the last row that shoulders and arms carry
export function createDrapes({shapes,data},C,R){
 const N=C*R*3,n=shapes.length,all=new Float32Array(n*N),S={};for(let k=0;k<n*N;k++)all[k]=data[k]/10000;shapes.forEach((name,i)=>{S[name]=all.subarray(i*N,i*N+N);});
 // which half a column belongs to: 0 right … 1 left
 const half=Float64Array.from({length:C},(_,c)=>{const t=Math.max(0,Math.min(1,(c-16)/8));return t*t*(3-2*t);}),used=new Uint8Array(n),wr=new Float64Array(n),wl=new Float64Array(n),row=new Float64Array(C*3);
 return {S,half,
  // right, left: how much of each drape that half takes; M: chest bind -> world (12 numbers from `at` on); pose: wear.js; out: where every place of the net is at home now; base(r): puts row r (to the fourth) where shoulders and arms carry it by themselves; the falls are what the cloth differs from that
  mix([right,left],M,at,pose,scale,out,base){let m=0;for(let k=0;k<n;k++)if(right[k]>0||left[k]>0){used[m]=k;wr[m]=right[k];wl[m++]=left[k];}const {left:l,up:u,front:f}=pose,l0=l[0]*scale,l1=l[1]*scale,l2=l[2]*scale,u0=u[0]*scale,u1=u[1]*scale,u2=u[2]*scale,f0=f[0]*scale,f1=f[1]*scale,f2=f[2]*scale,T=TOP*C*3;
   for(let r=0;r<R;r++){row.fill(0);for(let q=0;q<m;q++){const o=used[q]*N+r*C*3,a=wr[q],b=wl[q]-a;for(let c=0;c<C;c++){const w=a+b*half[c];if(w===0)continue;const i=c*3,j=o+i;row[i]+=all[j]*w;row[i+1]+=all[j+1]*w;row[i+2]+=all[j+2]*w;}}
    const o=r*C*3;if(r<=TOP){base(r);for(let i=0;i<C*3;i+=3){const x=row[i],y=row[i+1],z=row[i+2];out[o+i]+=x*M[at]+y*M[at+3]+z*M[at+6];out[o+i+1]+=x*M[at+1]+y*M[at+4]+z*M[at+7];out[o+i+2]+=x*M[at+2]+y*M[at+5]+z*M[at+8];}}
    else for(let i=0;i<C*3;i+=3){const x=row[i],y=row[i+1],z=row[i+2];out[o+i]=out[T+i]+l0*x+u0*y+f0*z;out[o+i+1]=out[T+i+1]+l1*x+u1*y+f1*z;out[o+i+2]=out[T+i+2]+l2*x+u2*y+f2*z;}}return out;}};
}
