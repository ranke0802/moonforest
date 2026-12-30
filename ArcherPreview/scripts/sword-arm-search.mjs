// Offline: the best way two arms can go through a run of sword frames without a joint ever jumping (dynamic programming over every elbow and every side of
// the grip, 15 degrees apart). Used by bake-sword-arms.mjs and record-party-strokes.mjs; the game only reads what they write.
const N=24,M=24,S=N*M,TURN=2*Math.PI;
export const COLLARS=[[.05,.05],[.05,.25],[.2,.08],[-.08,.3]],SLANTS=[0,.38,.76,1.02];
// What every stance of this arm costs at this moment (longsword-review/sword-arms.js solver, just set to it), and where it is in the chest's own frame.
// clear(wrist): how far it is from where the game lets no wrist be (metres): nearer, the hand would be turned about the grip there.
export function survey(solver,{slants=SLANTS,free=false,clear=null}={}){
 const cost=new Float32Array(S),vec=new Float32Array(S*6),par=new Float32Array(S*3);
 for(let i=0;i<N;i++)for(let j=0;j<M;j++){const o=i*M+j;let least=1e9;for(const slant of slants)for(const [ahead,lift] of COLLARS){let c=solver.probe(i*TURN/N,j*TURN/M,slant,ahead,lift);if(clear&&c<least){const near=.006-clear(solver.W);if(near>0)c+=8+near*near*2e5;}if(c<least){least=c;for(let q=0;q<6;q++)vec[o*6+q]=solver.kept[q];par[o*3]=slant;par[o*3+1]=ahead;par[o*3+2]=lift;}}cost[o]=free?0:Math.min(least,200);}
 solver.forget();return {cost,vec,par};
}
// A stance this moment ought to be near (a guard that is held): home: its six numbers.
export function drawn(row,home,weight){for(let s=0;s<S;s++){let d=2;for(let q=0;q<6;q++)d-=row.vec[s*6+q]*home[q];row.cost[s]+=weight*d;}}
// step: how many frames of a sixtieth lie between two rows; a row's stiff: how much more than elsewhere a leap costs there. Returns a row a moment: {v: elbow and hand, p: slant and collar bone, c: cost}.
export function bestWay(rows,step=1){
 const n=rows.length,back=[];let now=Float32Array.from(rows[0].cost);
 for(let t=1;t<n;t++){
  const p=rows[t-1].vec,v=rows[t].vec,leap=90*step*(rows[t].stiff??1),next=new Float32Array(S),from=new Int16Array(S),live=[];let least=1e9;for(let a=0;a<S;a++)least=Math.min(least,now[a]);for(let a=0;a<S;a++)if(now[a]<least+500)live.push(a);// (at 60 a way that pays once to be well off for the rest was lost: the elbow under the hilt before the point goes behind the head)
  for(let s=0;s<S;s++){let best=1e9,at=0;const o=s*6;for(const a of live){const e=a*6,d1=1-(v[o]*p[e]+v[o+1]*p[e+1]+v[o+2]*p[e+2]),d2=1-(v[o+3]*p[e+3]+v[o+4]*p[e+4]+v[o+5]*p[e+5]),u=d1/step/step,x=d2/step/step,c=now[a]+(d1+d2)*4+(u>.02?(u-.02)*leap:0)+(x>.02?(x-.02)*leap:0);if(c<best){best=c;at=a;}}next[s]=best+rows[t].cost[s];from[s]=at;}
  back.push(from);now=next;
 }
 let s=0;for(let i=1;i<S;i++)if(now[i]<now[s])s=i;const way=new Array(n);way[n-1]=s;for(let t=n-1;t>0;t--)way[t-1]=s=back[t-1][s];
 return way.map((s,t)=>({v:[...rows[t].vec.subarray(s*6,s*6+6)],p:[...rows[t].par.subarray(s*3,s*3+3)],c:rows[t].cost[s]}));
}
// Both arms of a guard that is only held, by what a body bears without strain (wrist 35 degrees, aside 20, forearm 80, elbow 150: the worst of them, smoothly), the shoulders low, nothing in
// the body's way, the leading hand's knuckles near the edge. The solver just set to that moment. Returns what survey() says of one stance, as {vec, par}.
const six=x=>{const q=x*x*x;return q*q;},DEG=180/Math.PI,LOW=[[.05,.05],[.14,0],[-.05,.06],[.12,.09]],FAR=[.16,.10];
export function atRest(solver,edge){
 const right=solver.side<0,most=right?.86:1.05,slants=[.2,.45,.65,.8,1].filter(x=>x<=most),line=(p,q)=>[q[0]-p[0],q[1]-p[1],q[2]-p[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],size=a=>Math.hypot(a[0],a[1],a[2]);
 const worth=x=>{
  const c=solver.probe(...x);if(solver.short>-.0005)return 1e6;const E=line(solver.S,solver.E),F=line(solver.E,solver.W),fold=Math.acos(Math.max(-1,Math.min(1,dot(E,F)/size(E)/size(F))))*DEG;
  const strain=(six(solver.bent()*DEG/35)+six(solver.aside/20)+six(solver.turn/80)+six(fold/150))**(1/6),h=solver.hf,t=solver.tip,k=dot(h,t),e=[0,1,2].map(j=>h[j]-k*t[j]),off=Math.acos(Math.max(-1,Math.min(1,dot(e,[edge.x,edge.y,edge.z])/(size(e)||1))))*DEG,far=Math.max(0,off-(right?55:110))/30;
  return strain*100+Math.max(0,c-60)*.22+far*far*7+(E[1]>-.02?(E[1]+.02)*400:0);
 };
 const seeds=[];for(let a=0;a<30;a++)for(let b=0;b<30;b++)for(const slant of slants)for(const collar of LOW){const x=[a*TURN/30,b*TURN/30,slant,...collar],c=worth(x);if(c<1e5)seeds.push([c,x]);}
 let best=null;for(const [c0,x0] of seeds.sort((a,b)=>a[0]-b[0]).slice(0,6)){let c=c0,x=x0,h=[.12,.12,.12,.06,.05];
  for(let n=0;n<26;n++){let moved=false;for(let j=0;j<5;j++)for(const d of [-1,1]){const y=[...x];y[j]+=d*h[j];if(y[2]<0||y[2]>most||y[3]<-.10||y[3]>FAR[0]||y[4]<-.05||y[4]>FAR[1])continue;const v=worth(y);if(v<c-1e-6){c=v;x=y;moved=true;}}if(!moved)h=h.map(v=>v*.5);}if(!best||c<best.c)best={c,x};}
 worth(best.x);const vec=Array.from(solver.kept.slice(0,6));solver.forget();return {vec,par:best.x.slice(2),c:best.c};
}
// A moment of both arms as sword-arm-routes.js keeps it, 22 letters, and back (as sword-arms.js told() reads it): right elbow, right hand, left elbow, left hand as directions, then for each
// arm the hilt's slant in the hand and the collar bone ahead and up.
const LETTERS='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function readMoment(text){
 const digit=i=>LETTERS.indexOf(text[i]),turn=i=>(digit(i)*64+digit(i+1))/4096,v=[];
 for(let i=0;i<4;i++){const az=turn(i*4)*TURN,el=(turn(i*4+2)-.5)*Math.PI;v.push(Math.cos(az)*Math.cos(el),Math.sin(az)*Math.cos(el),Math.sin(el));}
 for(let i=0;i<6;i++)v.push(i%3?digit(16+i)*.01-.27:digit(16+i)/DEG);return v;
}
export function writeMoment(v){
 const angle=x=>{const n=Math.round((x%1+1)%1*4096)%4096;return LETTERS[n>>6]+LETTERS[n&63];},digit=x=>LETTERS[Math.max(0,Math.min(63,Math.round(x)))];let s='';
 for(let i=0;i<4;i++){const x=v[i*3],y=v[i*3+1],z=v[i*3+2],l=Math.hypot(x,y,z);s+=angle(Math.atan2(y,x)/TURN)+angle(Math.min(.9998,Math.asin(Math.max(-1,Math.min(1,z/l)))/Math.PI+.5));}
 for(let i=0;i<6;i++)s+=digit(i%3?(v[12+i]+.27)*100:v[12+i]*DEG);return s;
}
