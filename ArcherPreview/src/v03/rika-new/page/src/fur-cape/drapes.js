// (copied from the comparison page by sync.sh: do not change here)
// The drapes: how the cape hangs in the few ways she can wear it, worked out beforehand with the slow solver until it was still (lab/drape.mjs, nothing pierced). From them the shape for this moment is mixed, each half of the
// cape by its own arm: under the cape, resting on the hilt, half open, open and behind the arm. The upper rows are kept with her chest, what hangs below them as it hangs from there (plumb, whichever way she leans).
// No Babylon in here.
export const TOP=4;// the last row that is kept with the chest
export function createDrapes({shapes,data},C,R){
 const N=C*R*3,raw=Int16Array.from(data),S={};shapes.forEach((n,i)=>{const a=S[n]=new Float64Array(N);for(let k=0;k<N;k++)a[k]=raw[i*N+k]/10000;});
 // which half a column belongs to: 0 right … 1 left
 const half=Float64Array.from({length:C},(_,c)=>{const t=Math.max(0,Math.min(1,(c-16)/8));return t*t*(3-2*t);}),keys=[[0,null],[.40,S.half],[.72,S.wide],[1,S.open]],w=new Float64Array(5),names=[S.shut,S.hilt,S.half,S.wide,S.open],L=new Float64Array(5),Q=new Float64Array(5);
 const shares=(k,h,o)=>{o.fill(0);let i=0;while(i<2&&k>keys[i+1][0])i++;const t=Math.max(0,Math.min(1,(k-keys[i][0])/(keys[i+1][0]-keys[i][0])));if(i===0){o[0]=(1-t)*(1-h);o[1]=(1-t)*h;}else o[1+i]=1-t;o[2+i]+=t;};
 return {S,
  // right, left: how far each half is open; hilt: how much the left hand rests on the hilt; M: chest bind -> world (12 numbers from `at` on); pose: wear.js; out: where every place of the net is at home now
  mix(right,left,hilt,M,at,pose,scale,out){shares(right,0,Q);shares(left,hilt,L);const {left:l,up:u,front:f}=pose;
   for(let c=0;c<C;c++){const g=half[c];for(let k=0;k<5;k++)w[k]=Q[k]*(1-g)+L[k]*g;const t=(TOP*C+c)*3;
    for(let r=0;r<R;r++){const o=(r*C+c)*3;let x=0,y=0,z=0;for(let k=0;k<5;k++){const v=w[k];if(v===0)continue;const s=names[k];x+=s[o]*v;y+=s[o+1]*v;z+=s[o+2]*v;}
     if(r<=TOP){out[o]=x*M[at]+y*M[at+3]+z*M[at+6]+M[at+9];out[o+1]=x*M[at+1]+y*M[at+4]+z*M[at+7]+M[at+10];out[o+2]=x*M[at+2]+y*M[at+5]+z*M[at+8]+M[at+11];}
     else{out[o]=out[t]+(l[0]*x+u[0]*y+f[0]*z)*scale;out[o+1]=out[t+1]+(l[1]*x+u[1]*y+f[1]*z)*scale;out[o+2]=out[t+2]+(l[2]*x+u[2]*y+f[2]*z)*scale;}}}return out;}};
}
