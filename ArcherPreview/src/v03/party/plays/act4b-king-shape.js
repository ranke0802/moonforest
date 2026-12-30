// The one on the throne (chapter 2, c2-table), as a dark figure against the moon: horns, collar, mantle and throne round a seated body (act4b-king-body.js). There is no model of him yet; the
// author draws him anew. Nothing of the engine in here. His own frame: x to his left, y up from the floor under the throne, z ahead of him; a man's size (act4b-hall-shape.js THRONE.size makes him tall).
import {THRONE,edgeY} from './act4b-hall-shape.js';
const sub=(a,b)=>a.map((v,k)=>v-b[k]),norm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function spline(pts,t){const n=pts.length-1,v=Math.min(n-1e-9,Math.max(0,t*n)),k=Math.floor(v),f=v-k,g=i=>pts[Math.max(0,Math.min(n,i))];return pts[0].map((_,q)=>{const a=g(k-1)[q],b=g(k)[q],c=g(k+1)[q],d=g(k+2)[q];return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)));});}
export function builder(P=[],I=[]){
 const at=(x,y,z)=>{P.push(x,y,z);return P.length/3-1;},quad=(a,b,c,d)=>I.push(a,b,c,a,c,d);
 return {P,I,at,quad,
  // Along a line of points, as thick as `radii` say; ridges: rings of a horn.
  tube(pts,radii,{steps=14,round=7,ridges=0}={}){let ref=null,last=null;for(let i=0;i<=steps;i++){const t=i/steps,c=spline(pts,t),d=norm(sub(spline(pts,Math.min(1,t+.01)),spline(pts,Math.max(0,t-.01))));ref??=Math.abs(d[1])<.9?[0,1,0]:[1,0,0];const x=norm(cross(ref,d)),y=cross(d,x);ref=y;const r=spline(radii.map(v=>[v]),t)[0]*(1+(ridges?.14*Math.abs(Math.sin(t*ridges*Math.PI)):0)),row=[];for(let a=0;a<round;a++){const q=a/round*Math.PI*2;row.push(at(...[0,1,2].map(k=>c[k]+(x[k]*Math.cos(q)+y[k]*Math.sin(q))*Math.max(.0008,r))));}if(last)for(let a=0;a<round;a++){const b=(a+1)%round;quad(last[a],last[b],row[b],row[a]);}last=row;}},
  // Rows of points; both of its sides are drawn.
  sheet(rows){let last=null;for(const row of rows){const now=row.map(p=>at(...p));if(last)for(let i=0;i+1<now.length;i++)quad(last[i],last[i+1],now[i+1],now[i]);last=now;}},
  box(x0,x1,y0,y1,z0,z1){const v=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];for(const f of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]])quad(...f.map(k=>at(...v[k])));},
  // An outline (its right half, from the foot up to the middle) as a plate with a raised middle.
  plate(half,z,thick,puff=.05){const out=[...half,...half.slice(0,-1).reverse().map(([x,y])=>[-x,y])],side=(zz,flip)=>{let last=null;for(const [x,y] of half){const deep=zz+(flip?-puff:puff)*(x>.02?1:0),row=[at(-x,y,zz),at(-x*.55,y,deep),at(x*.55,y,deep),at(x,y,zz)];if(last)for(let i=0;i<3;i++)flip?quad(last[i],row[i],row[i+1],last[i+1]):quad(last[i],last[i+1],row[i+1],row[i]);last=row;}};side(z+thick/2,false);side(z-thick/2,true);
   for(let i=0;i<out.length;i++){const a=out[i],b=out[(i+1)%out.length];quad(at(a[0],a[1],z+thick/2),at(a[0],a[1],z-thick/2),at(b[0],b[1],z-thick/2),at(b[0],b[1],z+thick/2));}}};
}
export function normalsOf(P,I){const N=new Float32Array(P.length);for(let i=0;i<I.length;i+=3){const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;for(const k of [a,b,c]){N[k]+=x;N[k+1]+=y;N[k+2]+=z;}}for(let i=0;i<N.length;i+=3){const l=Math.hypot(N[i],N[i+1],N[i+2])||1;N[i]/=l;N[i+1]/=l;N[i+2]/=l;}return N;}
// Where his joints are as he sits (act4b-king-body.js was taken in this pose).
export const JOINTS=Object.freeze({head:Object.freeze([.0534,1.1295,-.0196]),neck:Object.freeze([.0521,1.0616,-.0427]),left:Object.freeze([.2533,.9919,-.0585]),right:Object.freeze([-.1584,1.0516,-.0397]),elbow:Object.freeze([-.2635,.8899,.0492]),wrist:Object.freeze([-.2882,.8850,.2962])});
// What each corner belongs to: 0 he himself, 1 horns, 2 cloth, 3 the train on the steps (0 at its hem .. 1 at the throne: `fold`), 4 the throne.
export const KIND=Object.freeze({body:0,horn:1,cloth:2,train:3,throne:4});
/** body: {positions, indices} → {positions, normals, indices, kinds} of all of him that does not move. */
export function kingShape(body){
 const {P,I,tube,sheet,box}=builder([...body.positions],[...body.indices]),mirror=f=>{f(1);f(-1);},H=JOINTS.head,N=JOINTS.neck,kinds=[],as=kind=>{while(kinds.length<P.length/3)kinds.push(kind);};as(KIND.body);
 // horns, out of the temples, the tips in again
 mirror(s=>tube([[H[0]+s*.070,H[1]+.150,.040],[H[0]+s*.165,H[1]+.185,.010],[H[0]+s*.245,H[1]+.290,-.030],[H[0]+s*.250,H[1]+.430,-.030],[H[0]+s*.170,H[1]+.560,.010]],[.040,.038,.031,.020,.002],{steps:20,round:8,ridges:10}));as(KIND.horn);
 // the collar, high behind his head, a corner out to each side
 {const rows=[];for(let i=0;i<=7;i++){const t=i/7,row=[];for(let k=0;k<=18;k++){const s=k/18*2-1,a=s*2.05,q=Math.abs(s),low=[Math.sin(a)*.150,N[1]+.020-.055*q*q,-Math.cos(a)*.105-.010],peak=Math.exp(-((q-.66)**2)/.030),high=[Math.sin(a)*(.270+.120*peak),N[1]+.200+.170*peak-.16*Math.max(0,q-.76)/.24,-Math.cos(a)*.200-.055+.05*q],e=t*t*(3-2*t)*.5+t*.5;row.push([N[0]+low[0]+(high[0]-low[0])*e,low[1]+(high[1]-low[1])*t,low[2]+(high[2]-low[2])*e]);}rows.push(row);}sheet(rows);}
 // shoulders
 mirror(s=>{const c=s>0?JOINTS.left:JOINTS.right;for(const [lift,wide,size] of [[.05,.25,.118],[-.02,.20,.098]]){const rows=[];for(let i=0;i<=7;i++){const t=i/7,row=[];for(let k=0;k<=8;k++){const a=k/8*Math.PI,r=size*Math.sin(Math.PI*(.16+.80*(1-t)))+.004;row.push([c[0]+s*(-.060+wide*t),c[1]+lift+.050*t*t-.015*t+Math.sin(a)*r*.62,c[2]-Math.cos(a)*r*1.05]);}rows.push(row);}sheet(rows);}});
 // the mantle, from shoulder to shoulder round his back, wide over the arms of the throne, down to the floor and out over it
 const fold=(s,t)=>Math.sin(s*17+t*1.7)*.026+Math.sin(s*31-t*2.3)*.013,half=[[.235,1.075,.01],[.420,1.010,.01],[.590,.900,.05],[.700,.730,.10],[.780,.470,.16],[.900,.200,.24],[1.160,.022,.36]],deep=[.150,.200,.250,.290,.330,.370,.420].map(v=>[v]);
 {const rows=[];for(let i=0;i<=16;i++){const t=i/16,[w,y,f]=spline(half,t),[d]=spline(deep,t),row=[];for(let k=0;k<=44;k++){const s=k/44*2-1,a=s*2.02,g=1+fold(s,t)*(.5+2.4*t),q=Math.max(0,Math.abs(s)-.66)/.34;row.push([.045*(1-t)+Math.sin(a)*w*g*(1+.02*q),y-(t>.97?0:.03*q*(1-t)),f-Math.cos(a)*d*g-.02+.34*q*q*t]);}rows.push(row);}sheet(rows);}
 // his robe: from the belt over his knees to the floor, in long folds
 {const rows=[],line=[[.62,.150,.205],[.625,.235,.235],[.605,.345,.275],[.560,.425,.310],[.440,.468,.330],[.250,.505,.355],[.060,.560,.400]];
  for(let i=0;i<=18;i++){const t=i/18,[y,z,w]=spline(line,t),row=[];for(let k=0;k<=32;k++){const s=k/32*2-1,knee=Math.exp(-((Math.abs(s)-.56)**2)/.055)*Math.max(0,1-t*1.1),gap=Math.exp(-(s*s)/.05)*Math.min(1,t*2.6)*(1-t*.6),f=(Math.sin(s*15+t*1.1)*.5+.5)*.030*Math.max(0,t-.32)*1.6+Math.sin(s*29-t*2)*.007*t;row.push([.012+s*w*(1+.04*Math.sin(t*5+s*2)),y+.075*knee-.055*gap,z+.045*knee-.085*gap+f-.05*Math.max(0,Math.abs(s)-.8)*5*t]);}rows.push(row);}sheet(rows);}
 as(KIND.cloth);
 // its train: before the throne, over the edge of the deck and down the steps
 const S=THRONE.size,down=z=>(edgeY(THRONE.z-z*S)-THRONE.y)/S;
 {const rows=[],n=26;for(let i=0;i<=n;i++){const t=i/n,z=.30+3.7*t,w=.80+.55*Math.sin(Math.min(1,t*1.25)*Math.PI*.62)-(t>.8?.42*((t-.8)/.2)**2:0),mid=.16*Math.sin(t*2.6),row=[];
   for(let k=0;k<=52;k++){const s=k/52*2-1,edge=1-Math.abs(s),wave=Math.sin(s*(12.5-3.5*t)+Math.sin(t*4)*.5),f=(1-Math.sqrt(Math.abs(wave)))*.120+Math.sin(s*29-t*2)*.007,zz=z-(t>.72?.55*(s*s)*(t-.72)/.28:0)+.05*Math.sin(s*13)*t;row.push([mid+s*w,down(zz)+.014+f*Math.min(1,edge*7)*(1-.5*t),zz]);}rows.push(row);}sheet(rows);}
 as(KIND.train);
 // ---- the throne: a low back with points, and two great horns that hold the moon ----
 {const rows=[];for(let i=0;i<=10;i++){const t=i/10,row=[];for(let k=0;k<=24;k++){const s=k/24*2-1,q=Math.abs(s),point=Math.max(0,1-Math.abs((q*3.2)%1-.5)*2.6),top=.92+.20*q+.16*point*(1-.35*q),w=.50+.05*Math.sin(t*3);row.push([s*w,top*t,-.40-.10*(1-q*q)+.03*Math.sin(t*3)]);}rows.push(row);}sheet(rows);}
 mirror(s=>{tube([[s*.50,.50,-.42],[s*.74,.84,-.46],[s*1.00,1.27,-.50],[s*1.12,1.78,-.48],[s*1.00,2.26,-.42],[s*.68,2.62,-.34]],[.090,.105,.092,.070,.044,.003],{steps:28,round:9,ridges:12});
  tube([[s*.96,1.18,-.48],[s*1.20,1.33,-.52],[s*1.35,1.58,-.50]],[.050,.038,.002],{steps:9,round:7});tube([[s*1.10,1.66,-.48],[s*1.31,1.88,-.50],[s*1.37,2.14,-.46]],[.040,.028,.002],{steps:9,round:7});
  // its arms: a beam that curls down at its end, on a leg like a claw
  tube([[s*.47,.80,-.40],[s*.46,.79,-.05],[s*.46,.785,.30],[s*.465,.765,.48],[s*.47,.690,.55],[s*.47,.620,.50],[s*.47,.625,.44]],[.050,.052,.056,.058,.048,.032,.010],{steps:22,round:8});
  tube([[s*.46,.76,.30],[s*.485,.52,.36],[s*.46,.26,.30],[s*.50,.06,.40],[s*.52,.02,.52]],[.040,.050,.036,.046,.012],{steps:16,round:7});});
 box(-.50,.50,0,.46,-.36,.27);box(-.66,.66,0,.07,-.46,.62);
 as(KIND.throne);return {positions:new Float32Array(P),normals:normalsOf(P,I),indices:I,kinds};
}
