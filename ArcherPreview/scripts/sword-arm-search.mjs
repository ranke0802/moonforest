// Offline: the best way two arms can go through a run of sword frames without a joint ever jumping (dynamic programming over every elbow and every side of
// the grip, 15 degrees apart). Used by bake-sword-arms.mjs and record-party-strokes.mjs; the game only reads what they write.
const N=24,M=24,S=N*M,TURN=2*Math.PI;
export const COLLARS=[[.05,.05],[.05,.25],[.2,.08],[-.08,.3]],SLANTS=[0,.38,.76,1.02];
// What every stance of this arm costs at this moment (longsword-review/sword-arms.js solver, just set to it), and where it is in the chest's own frame.
export function survey(solver,{slants=SLANTS,free=false}={}){
 const cost=new Float32Array(S),vec=new Float32Array(S*6),par=new Float32Array(S*3);
 for(let i=0;i<N;i++)for(let j=0;j<M;j++){const o=i*M+j;let least=1e9;for(const slant of slants)for(const [ahead,lift] of COLLARS){const c=solver.probe(i*TURN/N,j*TURN/M,slant,ahead,lift);if(c<least){least=c;for(let q=0;q<6;q++)vec[o*6+q]=solver.kept[q];par[o*3]=slant;par[o*3+1]=ahead;par[o*3+2]=lift;}}cost[o]=free?0:Math.min(least,200);}
 solver.forget();return {cost,vec,par};
}
// A stance this moment ought to be near (a guard that is held): home: its six numbers.
export function drawn(row,home,weight){for(let s=0;s<S;s++){let d=2;for(let q=0;q<6;q++)d-=row.vec[s*6+q]*home[q];row.cost[s]+=weight*d;}}
// step: how many frames of a sixtieth lie between two rows. Returns a row a moment: {v: elbow and hand, p: slant and collar bone, c: cost}.
export function bestWay(rows,step=1){
 const n=rows.length,back=[];let now=Float32Array.from(rows[0].cost);
 for(let t=1;t<n;t++){
  const p=rows[t-1].vec,v=rows[t].vec,next=new Float32Array(S),from=new Int16Array(S),live=[];let least=1e9;for(let a=0;a<S;a++)least=Math.min(least,now[a]);for(let a=0;a<S;a++)if(now[a]<least+500)live.push(a);// (at 60 a way that pays once to be well off for the rest was lost: the elbow under the hilt before the point goes behind the head)
  for(let s=0;s<S;s++){let best=1e9,at=0;const o=s*6;for(const a of live){const e=a*6,d1=1-(v[o]*p[e]+v[o+1]*p[e+1]+v[o+2]*p[e+2]),d2=1-(v[o+3]*p[e+3]+v[o+4]*p[e+4]+v[o+5]*p[e+5]),u=d1/step/step,x=d2/step/step,c=now[a]+(d1+d2)*4+(u>.02?(u-.02)*90*step:0)+(x>.02?(x-.02)*90*step:0);if(c<best){best=c;at=a;}}next[s]=best+rows[t].cost[s];from[s]=at;}
  back.push(from);now=next;
 }
 let s=0;for(let i=1;i<S;i++)if(now[i]<now[s])s=i;const way=new Array(n);way[n-1]=s;for(let t=n-1;t>0;t--)way[t-1]=s=back[t-1][s];
 return way.map((s,t)=>({v:[...rows[t].vec.subarray(s*6,s*6+6)],p:[...rows[t].par.subarray(s*3,s*3+3)],c:rows[t].cost[s]}));
}
