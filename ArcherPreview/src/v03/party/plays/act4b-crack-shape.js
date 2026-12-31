// The air as it comes apart (chapter 2, c2-table): a long thin crack that runs away from a fingertip, three branches of it, the hair's breadth of light the finger had drawn before, and a few splinters. Corners and faces
// only, made once and always the same; how it opens is act4b-hall-glsl.js CRACK_VS. The frame is the hall's, metres; it is torn in a plane that faces whoever looks up the stairs.
const lerp=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k),off=(a,b)=>a.map((v,i)=>v-b[i]),long=v=>Math.hypot(...v);
/** What a corner of it belongs to (the whole part of its fourth number): 0 the light about it, 1 the crack itself, 2 the line the finger drew, 3 a splinter. */
export const CRACK=Object.freeze({halo:0,core:1,line:2,splinter:3});
/** way: points the finger has gone by, the last one where it is now. → {positions, normals (the way it runs; of a splinter: how far it flies), colors, indices, mouth: where it is widest}.
 *  colors: across -1..1 (a splinter: which corner), when it is reached 0..1, half its width in metres, what it is + how strong 0...9 */
export function crackShape(way){
 let seed=11;const chance=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
 const P=[],N=[],C=[],late=[],early=[],at=(p,n,c)=>{P.push(...p);N.push(...n);C.push(...c);return P.length/3-1;};
 // between two points it never goes straight: halved again and again, each time a little aside
 const jag=(points,times,much)=>{let row=points;for(let k=0;k<times;k++){const next=[row[0]];for(let i=1;i<row.length;i++){const a=row[i-1],b=row[i],d=off(b,a),l=long(d),aside=(chance()-.5)*2*much*l;next.push([(a[0]+b[0])/2-d[1]/l*aside,(a[1]+b[1])/2+d[0]/l*aside,(a[2]+b[2])/2+(chance()-.5)*.12*l],b);}row=next;much*=.80;}return row;};
 // a strip along points: from when it is reached to when its end is, how wide in the middle, how far its light goes
 const strip=(row,from,to,wide,shape,reach,root=0)=>{
  const run=[0];for(let i=1;i<row.length;i++)run.push(run[i-1]+long(off(row[i],row[i-1])));const all=run.at(-1),n=row.length,rows=[];
  for(let i=0;i<n;i++){const u=run[i]/all,t=off(row[Math.min(n-1,i+1)],row[Math.max(0,i-1)]),l=long(t)||1,w=wide*shape(u);rows.push({p:row[i],n:t.map(v=>v/l),a:from+(to-from)*u,l:w*(.45+.95*chance()),r:w*(.45+.95*chance()),s:Math.min(1,shape(u)*2.2)*(root?Math.min(1,Math.max(0,run[i]-root)/.022):1)});}
  const soft=rows.map((_,i)=>{const m=[0,0,0];for(let k=-3;k<=3;k++){const q=rows[Math.max(0,Math.min(n-1,i+k))].n;for(let j=0;j<3;j++)m[j]+=q[j]/(1+Math.abs(k));}const l=long(m)||1;return m.map(v=>v/l);});
  for(const [kind,list] of [[CRACK.halo,early],[CRACK.core,late]]){let last=null;for(const [i,q] of rows.entries()){const code=kind+Math.min(.9,.9*(kind?q.s:q.s*reach)),now=[[-1,q.l],[-1e-4,q.l],[1e-4,q.r],[1,q.r]].map(([s,w])=>at(q.p,kind?q.n:soft[i],[s,q.a,w,code]));if(last)for(let k=0;k<3;k+=2)list.push(last[k],last[k+1],now[k+1],last[k],now[k+1],now[k]);last=now;}}
  return rows;
 };
 // ---- the crack: a little below the finger, back along the way it came, and on and on upward, far beyond ----
 const tip=way.at(-1),top=way[0],on=(p,x,y,z=0)=>[p[0]+x,p[1]+y,p[2]+z],k1=on(top,.085,.235,-.01),k2=on(k1,-.090,.250,.01),k3=on(k2,.105,.215,.0),k4=on(k3,-.040,.225,.0);
 const main=jag([on(tip,.050,-.075),tip,lerp(tip,top,.5),top,lerp(top,k1,.5),k1,lerp(k1,k2,.5),k2,k3,k4],2,.26),swell=u=>Math.pow(Math.max(0,Math.sin(Math.PI*Math.pow(u*.985+.01,.72))),.85);
 const rows=strip(main,0,1,.0165,swell,1),near=p=>rows.reduce((a,b)=>long(off(b.p,p))<long(off(a.p,p))?b:a);
 for(const [from,points,wide] of [[lerp(tip,top,.92),[[-.055,.115],[-.150,.165],[-.185,.260]],.0085],[k1,[[.110,.075],[.165,.205],[.255,.260],[.262,.345]],.0095],[lerp(k2,k3,.45),[[-.100,.060],[-.135,.165]],.0070]]){
  const root=near(from),l=points.reduce((s,p,i)=>s+Math.hypot(p[0]-(i?points[i-1][0]:0),p[1]-(i?points[i-1][1]:0)),0);strip(jag([root.p,...points.map(([x,y])=>on(root.p,x,y))],2,.24),root.a,Math.min(1,root.a+l*.75),wide,u=>Math.pow(1-u,.70)*(.75+.25*Math.sin(u*9)),.75,.013);}
 // ---- what the finger drew ----
 {let last=null;way.forEach((p,i)=>{const t=off(way[Math.min(way.length-1,i+1)],way[Math.max(0,i-1)]),l=long(t)||1,now=[-1,1].map(s=>at(p,t.map(v=>v/l),[s,i/(way.length-1),0,CRACK.line+.9]));if(last)early.push(last[0],last[1],now[1],last[0],now[1],now[0]);last=now;});}
 // ---- splinters: out of its lips, each its own way ----
 for(let i=0;i<13;i++){const q=rows[Math.floor((.10+.80*(i+chance()*.6)/13)*rows.length)],s=i%2?1:-1,a=Math.atan2(q.n[0]*s,-q.n[1]*s)+(chance()-.5)*1.1,far=.035+.085*chance(),n=[Math.cos(a)*far,Math.sin(a)*far,-.01];for(let k=0;k<4;k++)at(q.p,n,[k,q.a,.018+.034*chance()*chance()+.012*(i%3),CRACK.splinter+.9]);const o=P.length/3-4;late.push(o,o+1,o+2,o+1,o+3,o+2);}
 return {positions:P,normals:N,colors:C,indices:[...early,...late],mouth:lerp(tip,top,.85)};
}
