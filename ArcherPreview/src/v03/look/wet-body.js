// What a figure's own shape does with water, read off its net once (0.4, 2026-12-30; the author: "the way REAL CLOTH gets wet and dries", "let the rain fall lightly from the ends of the hair and from the upper body, along the cloth").
//
// For every corner of the net, in the pose it was built in:
//   rain   how much of the rain comes down on it: 1 what lies open above (hood, shoulders, crown), .4 an upright side in the open, 0 what lies under a cape, a brim, a chin
//   fold   0 the ridge of a fold, .5 flat, 1 the bottom of it
//   hem    1 where cloth ends or turns over (hems, sleeve ends, collar, the edge of a belt): double, it dries last
//   tuck   1 where no wind comes: armpit, under the cape, behind the apron
// and by letting water run downhill over the net, from corner to corner:
//   runs   up to thirteen ways that much water takes, from a shoulder down the arm, along a plait: a corner near one of them knows how far off it is, how far along, and which it is
//   ends   where water gathers and lets go: the tips of locks, the plait's end, hems, sleeve ends, finger tips. The lowest places of the net, those with the most water first.
// Numbers only: no engine, no figure; called by wet-figures.js in small pieces (a generator: each `yield` is a place to stop). The outcome lies with the geometry, one for all who share it.
// Everything is measured in metres on the figure (unit), up is y.
const {min,max,abs,sqrt,floor,ceil,cos,sin,atan2,PI}=Math,clamp=v=>v<0?0:v>1?1:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};

export const BODY=Object.freeze({
 cell:.024,                 // metres: how fine one looks for what lies in front of a place
 weld:.0006,                // corners nearer than this are one (a net is cut along the seams of its picture)
 rain:[[0,0,.34],[.38,.785,.11],[.38,2.356,.11],[.38,3.927,.11],[.38,5.498,.11],[.80,0,.055],[.80,1.571,.055],[.80,3.142,.055],[.80,4.712,.055]],   // from where rain comes: how slanting, from which side (radians), its share
 wind:6,                    // from so many sides the wind
 hem:.034,back:.95,         // metres a hem is wide; how far a border draws back when the shape is smoothed, in sides of its triangles
 near:.016,                 // metres from a run up to which a corner knows of it
 // runs and ends for each part of him: [head, trunk, below the belt, right arm, left arm]; metres between two ends; the shortest run
 runs:[4,3,4,1,1],ends:[9,7,10,3,3],apart:[.035,.08,.10,.05,.05],long:.14,
 // metres a drop has to fall free, at least; what faces up so much stops it; how many of the ends of each part must be such free ones, if there are so many
 air:.12,lands:.62,free:[7,5,8,3,3],good:.30,push:[.25,.42],   // ... and with what push away from him (metres a second) a drop is tried that would otherwise fall less than that far
});
/**
 * parts: [{p, n, i, arm?, head?}] positions, normals, indices of the nets that hang on the same joints; arm, head: Uint8Array, 1 where a corner goes with an arm or a hand, with the head
 * unit: metres a unit; floor: the soles in units. Returns {mask:[Uint8Array(4n)], run:[Uint8Array(4n)], ends:[{part,corner,height,land,push,water,zone,run}], runs:[{length,end,zone}]}; land: metres up to what a drop falls on, 0 the ground.
 */
export function* readBody({parts,unit=1,floor:low=0,tall=1.7,fur=false,rules=BODY}){
 let total=0;for(const q of parts)total+=q.p.length/3;const U=unit;
 // ---- one corner for each place
 const id=new Int32Array(total),table=new Int32Array(1<<Math.max(12,Math.ceil(Math.log2(total*2.2)))).fill(-1),cut=table.length-1,cells=new Int32Array(total*3),P=new Float32Array(total*3),N=new Float32Array(total*3),arm=new Uint8Array(total),first=new Int32Array(total);let m=0,at=0;
 for(const q of parts){const {p,n}=q,c=p.length/3;for(let v=0;v<c;v++){if((v&4095)===4095)yield;
   const x=p[v*3]*U,y=(p[v*3+1]-low)*U,z=p[v*3+2]*U,a=Math.round(x/rules.weld),b=Math.round(y/rules.weld),d=Math.round(z/rules.weld);let h=(Math.imul(a,73856093)^Math.imul(b,19349663)^Math.imul(d,83492791))&cut,k=table[h];
   while(k>=0&&(cells[k*3]!==a||cells[k*3+1]!==b||cells[k*3+2]!==d)){h=h+1&cut;k=table[h];}
   if(k<0){k=m++;table[h]=k;cells[k*3]=a;cells[k*3+1]=b;cells[k*3+2]=d;P[k*3]=x;P[k*3+1]=y;P[k*3+2]=z;first[k]=at+v;arm[k]=q.arm?.[v]??0;}
   N[k*3]+=n[v*3];N[k*3+1]+=n[v*3+1];N[k*3+2]+=n[v*3+2];id[at+v]=k;}at+=c;yield;}
 for(let k=0;k<m;k++){const l=1/(sqrt(N[k*3]**2+N[k*3+1]**2+N[k*3+2]**2)||1);N[k*3]*=l;N[k*3+1]*=l;N[k*3+2]*=l;}
 const L=(a,b)=>{const x=P[a*3]-P[b*3],y=P[a*3+1]-P[b*3+1],z=P[a*3+2]-P[b*3+2];return sqrt(x*x+y*y+z*z);};
 // ---- who is beside whom (each inner edge twice, a border once)
 const from=new Int32Array(m+1);at=0;for(const q of parts){const {i}=q;for(let t=0;t<i.length;t+=3){const a=id[at+i[t]],b=id[at+i[t+1]],c=id[at+i[t+2]];if(a===b||b===c||a===c)continue;from[a+1]+=2;from[b+1]+=2;from[c+1]+=2;}at+=q.p.length/3;}
 for(let k=0;k<m;k++)from[k+1]+=from[k];const beside=new Int32Array(from[m]),fill=from.slice(0,m);at=0;
 for(const q of parts){const {i}=q;for(let t=0;t<i.length;t+=3){if(t%12288===0)yield;const a=id[at+i[t]],b=id[at+i[t+1]],c=id[at+i[t+2]];if(a===b||b===c||a===c)continue;beside[fill[a]++]=b;beside[fill[a]++]=c;beside[fill[b]++]=c;beside[fill[b]++]=a;beside[fill[c]++]=a;beside[fill[c]++]=b;}at+=q.p.length/3;}yield;
 // ---- folds: how deep a place lies below the smoothed shape round it
 let A=P.slice(0,m*3),B=new Float32Array(m*3);for(let r=0;r<7;r++){for(let k=0;k<m;k++){if((k&4095)===4095)yield;const s=from[k],e=from[k+1],o=k*3;if(e===s){B[o]=A[o];B[o+1]=A[o+1];B[o+2]=A[o+2];continue;}let x=0,y=0,z=0;for(let j=s;j<e;j++){const q=beside[j]*3;x+=A[q];y+=A[q+1];z+=A[q+2];}const w=1/(e-s);B[o]=x*w;B[o+1]=y*w;B[o+2]=z*w;}const t=A;A=B;B=t;yield;}
 const fold=new Float32Array(m);for(let k=0;k<m;k++){const o=k*3;fold[k]=.5+.5*max(-1,min(1,((A[o]-P[o])*N[o]+(A[o+1]-P[o+1])*N[o+1]+(A[o+2]-P[o+2])*N[o+2]+.0014)/.0062));}
 // ---- hems: where the cloth ends, or turns over so that its two sides look away from each other, or where the smoothed shape has drawn back from its border
 const far=new Float32Array(m).fill(1);
 for(let k=0;k<m;k++){const s=from[k],e=from[k+1];if(e===s)continue;let x=0,y=0,z=0,own=0;for(let j=s;j<e;j++){const o=beside[j]*3;x+=N[o];y+=N[o+1];z+=N[o+2];let new_=1;for(let g=s;g<j;g++)if(beside[g]===beside[j]){new_=0;break;}own+=new_;}const spread=sqrt(x*x+y*y+z*z)/(e-s);const o=k*3,back=sqrt((A[o]-P[o])**2+(A[o+1]-P[o+1])**2+(A[o+2]-P[o+2])**2);let edge=0;for(let j=s;j<e;j++)edge+=L(k,beside[j]);edge/=e-s;if(own>(e-s)/2||spread<.52||back>.0035&&back>rules.back*edge)far[k]=0;}yield;
 for(let r=0;r<5;r++){for(let k=0;k<m;k++){let v=far[k];if(v===0)continue;for(let j=from[k];j<from[k+1];j++){const f=far[beside[j]];if(f<rules.hem){const w=f+L(k,beside[j]);if(w<v)v=w;}}far[k]=v;}if(r&1)yield;}
 // ---- what lies in front: from each side the nearest is written into a coarse picture, and who lies behind it is covered. Arms are held out in this pose; hanging, they cover nothing but themselves.
 const G=Math.ceil(2.6/rules.cell),depth=[new Float32Array(G*G),new Float32Array(G*G)],where=new Int32Array(m),deep=new Float32Array(m);
 const seen=function*(dx,dy,dz,least,each){
  let ax=dy>.99?1:-dz,az=dy>.99?0:dx,l=1/sqrt(ax*ax+az*az);ax*=l;az*=l;const bx=dy*az,by=dz*ax-dx*az,bz=-dy*ax;depth[0].fill(-9);depth[1].fill(-9);
  for(let k=0;k<m;k++){if((k&8191)===8191)yield;const o=k*3,x=P[o],y=P[o+1]-.8,z=P[o+2],u=(x*ax+z*az)/rules.cell+G/2|0,v=(x*bx+y*by+z*bz)/rules.cell+G/2|0,t=x*dx+y*dy+z*dz,c=(v<0?0:v>=G?G-1:v)*G+(u<0?0:u>=G?G-1:u),D=depth[arm[k]];where[k]=c;deep[k]=t;if(t>D[c])D[c]=t;}
  yield;for(let k=0;k<m;k++){if((k&8191)===8191)yield;const o=k*3,q=N[o]*dx+N[o+1]*dy+N[o+2]*dz;if(q<least)continue;const c=max(q,.16),slack=.022+rules.cell*min(4,sqrt(max(0,1-c*c))/c);if(deep[k]>=depth[arm[k]][where[k]]-slack)each(k,max(0,q));}};
 const rain=new Float32Array(m),open=new Float32Array(m);
 for(const [slant,side,share] of rules.rain){const s=sin(slant);yield* seen(s*sin(side),cos(slant),s*cos(side),-.12,(k,q)=>{rain[k]+=share*(.3+.7*q);});yield;}
 for(let i=0;i<rules.wind;i++){const a=(i+.5)/rules.wind*Math.PI*2;yield* seen(sin(a),0,cos(a),.05,(k,q)=>{open[k]+=q;});yield;}
 for(let k=0;k<m;k++){rain[k]=clamp((rain[k]/.93)**.75)*(arm[k]?.8:1);open[k]=clamp(open[k]/(rules.wind*.30)*.8+.35*max(0,N[k*3+1])*rain[k]);}
 // a single corner says little: twice the mean with those beside it
 for(let r=0;r<2;r++){for(const F of [rain,open]){for(let k=0;k<m;k++){const s=from[k],e=from[k+1];if(e===s)continue;let v=0;for(let j=s;j<e;j++)v+=F[beside[j]];B[k]=(F[k]+v/(e-s))*.5;}for(let k=0;k<m;k++)F[k]=B[k];}yield;}
 // ---- downhill. An arm hangs: on it, down is away from the shoulder
 const shoulder=[0,0],outer=[0,0];for(let k=0;k<m;k++)if(arm[k]){const s=P[k*3]>0?1:0,x=abs(P[k*3]);if(!shoulder[s]||x<shoulder[s])shoulder[s]=x;if(x>outer[s])outer[s]=x;}
 let armY=[0,0],armN=[0,0];for(let k=0;k<m;k++)if(arm[k]){const s=P[k*3]>0?1:0;if(abs(P[k*3])<shoulder[s]+.06){armY[s]+=P[k*3+1];armN[s]++;}}armY=armY.map((v,s)=>armN[s]?v/armN[s]:0);
 const H=new Float32Array(m);for(let k=0;k<m;k++){const o=k*3;if(arm[k]){const s=P[o]>0?1:0,x=abs(P[o])-shoulder[s],y=P[o+1]-armY[s];H[k]=armY[s]-sqrt(x*x+min(0,y)**2)+.12*min(0,-abs(P[o+2]))*0;}else H[k]=P[o+1];}
 const next=new Int32Array(m).fill(-1);for(let k=0;k<m;k++){let best=0,to=-1;const look=(u,l)=>{const d=(H[k]-H[u])/l;if(d<=.02)return;const v=d*(.55+.9*fold[u]);if(v>best){best=v;to=u;}};for(let j=from[k];j<from[k+1];j++)look(beside[j],L(k,beside[j])+1e-6);
  if(to<0)for(let j=from[k];j<from[k+1];j++){const u=beside[j];for(let g=from[u];g<from[u+1];g++)if(beside[g]!==k)look(beside[g],L(k,beside[g])+1e-6);}next[k]=to;}yield;
 // the water of all who lie above, highest first
 const steps=2600,row=new Int32Array(steps+1),place=k=>max(0,min(steps-1,floor((tall*1.05-H[k])/(tall*1.1)*steps)));for(let k=0;k<m;k++)row[place(k)+1]++;for(let r=0;r<steps;r++)row[r+1]+=row[r];const order=new Int32Array(m);for(let k=0;k<m;k++)order[row[place(k)]++]=k;
 const water=new Float32Array(m);for(let k=0;k<m;k++)water[k]=rain[k]*rain[k]+.02;for(let r=0;r<m;r++){const k=order[r],to=next[k];if(to>=0&&place(to)>=place(k))water[to]+=water[k];}yield;
 // ---- ends: the lowest places with the most water, not two beside each other, and nothing on the ground
 const pools=[],zone=k=>arm[k]?P[k*3]>0?4:3:P[k*3+1]>.80*tall?0:P[k*3+1]>.50*tall?1:2,face=k=>P[k*3+1]>.80*tall&&P[k*3+1]<.95*tall&&abs(P[k*3])<.045*tall/1.6&&N[k*3+2]>.1;
 for(let k=0;k<m;k++)if(next[k]<0&&from[k+1]>from[k]&&P[k*3+1]>.10*tall&&water[k]>.6&&!face(k))pools.push(k);pools.sort((a,b)=>water[b]-water[a]);
 // from below: what a drop would fall on
 yield* seen(0,-1,0,-2,()=>{});const under=new Map();for(let k=0;k<m;k++){const c=where[k];let l=under.get(c);if(l===undefined)under.set(c,l=[]);if(N[k*3+1]>rules.lands)l.push(P[k*3+1]);}
 // how far he reaches out at each height on each side, his arms left out (they hang otherwise when he stands): what a drop meets that has been given a small push away from him, as from hair that lies on a cape
 const HIGH=ceil(tall*1.12/.02)+1,SIDES=48,out=new Float32Array(HIGH*SIDES),place3=k=>sqrt(P[k*3]*P[k*3]+P[k*3+2]*P[k*3+2]),side=k=>floor((atan2(P[k*3+2],P[k*3])/(2*PI)+1)*SIDES)%SIDES;let wide=0;
 for(let k=0;k<m;k++){if((k&8191)===8191)yield;if(arm[k])continue;const r=place3(k),c=max(0,min(HIGH-1,floor(P[k*3+1]/.02)))*SIDES+side(k);if(r>out[c])out[c]=r;if(r>wide)wide=r;}
 const down=(k,push)=>{// height at which a drop from there comes to rest: 0 the ground
  const y0=P[k*3+1];if(push===0){let land=0;for(const h of under.get(where[k])??[])if(h<y0-.02&&h>land)land=h;return land;}
  const r0=place3(k)+.012,c=side(k);for(let t=.02;t<.7;t+=.01){const y=y0-4.9*t*t;if(y<=0)break;if(out[min(HIGH-1,floor(y/.02))*SIDES+c]>r0+push*t+.012)return y;}return 0;};
 const way={land:0,push:0},fallOf=k=>{way.push=0;way.land=arm[k]?0:down(k,0);if(wide<.55*tall&&!arm[k])for(const push of rules.push){if(P[k*3+1]-way.land>=rules.good)break;const land=down(k,push);if(land<way.land-.04){way.land=land;way.push=push;}}return P[k*3+1]-way.land;};
 const ends=[],parts_=[];{let o=0;for(const q of parts){parts_.push(o);o+=q.p.length/3;}}
 const whose=v=>{let p=parts_.length-1;while(parts_[p]>v)p--;return p;};
 // first those from which a drop falls free, then a few where water only runs on to the next cloth
 const many=[0,0,0,0,0];for(let round=0;round<2;round++)for(const k of pools){const g=zone(k);if(many[g]>=(round?rules.ends[g]:rules.free[g])||ends.some(e=>L(e.k,k)<rules.apart[g]))continue;if(fallOf(k)<rules.air&&round===0)continue;many[g]++;const p=whose(first[k]);ends.push({k,part:p,corner:first[k]-parts_[p],height:P[k*3+1],land:way.land,push:way.push,water:water[k],zone:g,run:-1});}
 // ---- runs: up from an end along the stream with the most water
 const up=new Int32Array(m).fill(-1);for(let k=0;k<m;k++){const t=next[k];if(t>=0&&(up[t]<0||water[k]>water[up[t]]))up[t]=k;}
 const touch=(a,b)=>{for(let j=from[a];j<from[a+1];j++)if(beside[j]===b)return true;return false;};
 const near=new Float32Array(m).fill(1),taken=new Uint8Array(m),along=new Float32Array(m),which=new Uint8Array(m),runs=[];
 const had=[0,0,0,0,0];for(const e of ends){if(had[e.zone]>=rules.runs[e.zone]||taken[e.k])continue;const way=[e.k];let k=e.k,l=0;while(up[k]>=0&&l<1.15){l+=L(k,up[k]);k=up[k];if(taken[k])break;while(way.length>1&&touch(way[way.length-2],k))way.pop();way.push(k);}if(l<rules.long)continue;had[e.zone]++;const n=runs.length;runs.push({length:l,end:ends.indexOf(e),zone:e.zone,high:H[way[way.length-1]],low:H[e.k]});e.run=n;let done=0;for(let i=way.length-1;i>=0;i--){const k=way[i];if(i<way.length-1)done+=L(k,way[i+1]);near[k]=0;along[k]=done;which[k]=n;}for(const k of way){taken[k]=1;for(let j=from[k];j<from[k+1];j++)taken[beside[j]]=1;}}
 for(let r=0;r<3;r++)for(let k=0;k<m;k++){if(near[k]===0)continue;for(let j=from[k];j<from[k+1];j++){const u=beside[j];if(near[u]>=rules.near)continue;const d=near[u]+L(k,u);if(d<near[k]){near[k]=d;which[k]=which[u];along[k]=along[u]+max(-.02,min(.02,H[u]-H[k]));}}}yield;
 // ---- back to the corners of each net
 const mask=[],run=[];at=0;for(const q of parts){const n=q.p.length/3,a=new Uint8Array(n*4),b=new Uint8Array(n*4);for(let v=0;v<n;v++){const k=id[at+v],o=v*4;a[o]=rain[k]*255+.5;a[o+1]=fold[k]*255+.5;a[o+2]=clamp(1-far[k]/rules.hem)*255+.5;a[o+3]=(1-open[k])*250+.5;b[o]=clamp(near[k]/rules.near)*255+.5;b[o+1]=clamp(along[k]/1.275)*255+.5;b[o+2]=which[k]*20;b[o+3]=near[k]<1?0:255;}mask.push(a);run.push(b);at+=n;}
 return {mask,run,runs,ends:ends.map(({k,...e})=>e),places:m,mouth:mouthOf({parts,unit:U,floor:low,tall,fur})};
}
/** The same at one go, for tests and tools. */
export function readBodyNow(o){const g=readBody(o);for(;;){const r=g.next();if(r.done)return r.value;}}
/** Where his breath leaves him: on a person two fingers below the tip of the nose, on an animal the tip of the muzzle. parts: [{p, head}] nets, head: Uint8Array, 1 where a corner goes with his head. Back: {part, corner} or null. */
export function mouthOf({parts,unit:U,floor:low,tall,fur=false}){
 let tip=null,far=-Infinity;const each=fn=>parts.forEach((q,part)=>{if(q.head)for(let v=0;v<q.head.length;v++)if(q.head[v]===1)fn(q.p[v*3]*U,(q.p[v*3+1]-low)*U,q.p[v*3+2]*U,part,v);});
 each((x,y,z,part,corner)=>{if(abs(x)<.028*tall&&z>far&&(fur||y>.80*tall&&y<.883*tall)){far=z;tip={part,corner,y,z};}});if(!tip||fur)return tip&&{part:tip.part,corner:tip.corner};
 // (higher up it is the hair over his forehead that stands out farthest)
 let best=null,least=Infinity;const at=tip.y-.013*tall;each((x,y,z,part,corner)=>{const d=abs(y-at)+.6*abs(x)+.5*abs(tip.z-z);if(z>tip.z-.05*tall&&d<least){least=d;best={part,corner};}});return best;
}
