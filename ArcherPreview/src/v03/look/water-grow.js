// What lies and grows at the water: round stones in groups, reeds in beds, sedge that hangs over the edge, lilies where it is still (0.4, 2026-12-30). Own shapes by formula, numbers only (no engine): the tests read it.
// Every piece has a reason: stones where the stream is narrow, bends or springs; reeds and lilies where it is wide and slow; and between them stretches with nothing.
//
// One list of corners for all of it: place (3 floats), root (x, z of the plant's foot, how far this corner bends 0..1, how far it stands above the water at its foot), normal (3 signed bytes), paint (rgb, bytes, sRGB; a: how much light goes through it).
import {atOnce,hash,wander} from './water-shape.js';
import {PLAINS_CLEARINGS,PLAINS_RIVER_FORDS,PLAINS_ROUTES} from '../../great-plains-layout-base.js';
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,TAU=Math.PI*2;
export const STRIDE=36;
export class Heap{
 constructor(corners=1<<14,triangles=1<<15){this.f=new Float32Array(corners*9);this.b=new Uint8Array(this.f.buffer);this.s=new Int8Array(this.f.buffer);this.i=new Uint32Array(triangles*3);this.n=0;this.t=0;}
 room(corners,triangles){
  if((this.n+corners)*9>this.f.length){const f=new Float32Array(Math.max(this.f.length*2,(this.n+corners)*9));f.set(this.f);this.f=f;this.b=new Uint8Array(f.buffer);this.s=new Int8Array(f.buffer);}
  if((this.t+triangles)*3>this.i.length){const i=new Uint32Array(Math.max(this.i.length*2,(this.t+triangles)*3));i.set(this.i);this.i=i;}
 }
 corner(x,y,z,rx,rz,bend,high,nx,ny,nz,r,g,b,through){const o=this.n*9,q=o*4;this.f[o]=x;this.f[o+1]=y;this.f[o+2]=z;this.f[o+3]=rx;this.f[o+4]=rz;this.f[o+5]=bend;this.f[o+6]=high;const l=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;this.s[q+28]=nx/l*127;this.s[q+29]=ny/l*127;this.s[q+30]=nz/l*127;this.s[q+31]=0;this.b[q+32]=clamp(r)*255;this.b[q+33]=clamp(g)*255;this.b[q+34]=clamp(b)*255;this.b[q+35]=clamp(through)*255;return this.n++;}
 face(a,b,c){const o=this.t*3;this.i[o]=a;this.i[o+1]=b;this.i[o+2]=c;this.t++;}
}
// ---- a round stone out of an icosahedron, its corners pushed about; worn smooth, flat below.
const ICO=(()=>{const p=(1+Math.sqrt(5))/2,v=[[-1,p,0],[1,p,0],[-1,-p,0],[1,-p,0],[0,-1,p],[0,1,p],[0,-1,-p],[0,1,-p],[p,0,-1],[p,0,1],[-p,0,-1],[-p,0,1]].map(q=>{const l=Math.hypot(...q);return q.map(x=>x/l);}),f=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
 const next=({v,f})=>{const V=v.slice(),F=[],mid=new Map(),at=(a,b)=>{const k=a<b?a*4096+b:b*4096+a;if(!mid.has(k)){const q=V[a].map((x,i)=>x+V[b][i]),l=Math.hypot(...q);mid.set(k,V.push(q.map(x=>x/l))-1);}return mid.get(k);};for(const [a,b,c] of f){const x=at(a,b),y=at(b,c),z=at(c,a);F.push([a,x,z],[b,y,x],[c,z,y],[x,y,z]);}return {v:V,f:F};};
 const zero={v,f},one=next(zero),two=next(one);return [zero,one,two];})();
const STONE=[[.52,.50,.46],[.44,.45,.45],[.58,.54,.46],[.40,.42,.40],[.50,.46,.42]];
export function stone(heap,{x,y,z,r,tall=.62,seed=1,level=0,moss=0,fine=1,down=0}){
 const {v,f}=ICO[fine],a=hash(seed)*TAU,c=Math.cos(a),s=Math.sin(a),long=1+hash(seed+1)*.42,h=k=>hash(seed*31+k),paint=STONE[Math.floor(h(3)*STONE.length)%STONE.length],light=.90+h(4)*.22,p=new Float32Array(v.length*3);heap.room(v.length,f.length);
 // blows from many sides make it a broken stone, long rolling has rounded its edges a little
 // what is below its middle goes down to the bed it lies on, flat underneath
 const foot=Math.max(.30*tall,down/r),cuts=[];for(let k=0;k<9;k++){const q=h(10+k)*TAU,u=h(20+k)*1.7-.75,w=Math.sqrt(Math.max(0,1-u*u));cuts.push([Math.cos(q)*w,u,Math.sin(q)*w,.60+h(30+k)*.30]);}
 v.forEach((q,i)=>{let m=1.12;for(const [cx,cy,cz,d] of cuts){const e=q[0]*cx+q[1]*cy+q[2]*cz;if(e>.05)m=Math.min(m,m*.18+(d/e)*.82);}m=Math.min(1.12,m)*(1+.07*(hash(seed*7+i)-.5));let X=q[0]*m*long,Y=q[1]*m*tall,Z=q[2]*m;if(Y<0)Y=Math.max(Y/(.30*tall),-1)*foot;p[i*3]=(X*c-Z*s)*r;p[i*3+1]=Y*r;p[i*3+2]=(X*s+Z*c)*r;});
 const n=new Float32Array(v.length*3);for(const [i,j,k] of f){const ux=p[j*3]-p[i*3],uy=p[j*3+1]-p[i*3+1],uz=p[j*3+2]-p[i*3+2],wx=p[k*3]-p[i*3],wy=p[k*3+1]-p[i*3+1],wz=p[k*3+2]-p[i*3+2],a1=uy*wz-uz*wy,b1=uz*wx-ux*wz,c1=ux*wy-uy*wx;for(const q of [i,j,k]){n[q*3]+=a1;n[q*3+1]+=b1;n[q*3+2]+=c1;}}
 const from=heap.n;for(let i=0;i<v.length;i++){const k=light*(.80+.20*clamp((p[i*3+1]/r/tall+.3)/1.3));heap.corner(x+p[i*3],y+p[i*3+1],z+p[i*3+2],x,z,-.02-moss*.9,y+p[i*3+1]-level,n[i*3],n[i*3+1],n[i*3+2],paint[0]*k,paint[1]*k,paint[2]*k,0);}
 for(const [a2,b2,c2] of f)heap.face(from+a2,from+b2,from+c2);
}
// ---- a blade: a narrow band that leaves its foot upright and leans over. steps: how many bends it has.
export function blade(heap,{x,y,z,rx=x,rz=z,high,wide,lean,turn,steps=4,level,foot,tip,through=.6,droop=1}){
 heap.room(steps*2+1,steps*2-1);const c=Math.cos(turn),s=Math.sin(turn),px=-s,pz=c,from=heap.n;
 for(let k=0;k<=steps;k++){
  const t=k/steps,out=lean*Math.pow(t,1.9),up=high*(t-.16*droop*lean/Math.max(.05,high)*t*t*t),w=wide*.5*(k===steps?0:t<.12?.75:1-Math.pow(t,3)*.55),X=x+c*out,Y=y+up,Z=z+s*out,slope=lean*1.9*Math.pow(t,.9)/Math.max(.05,high),nx=-c*.0+c*.55,ny=.55+slope*.4,nz=s*.55,m=Math.pow(t,.8),r=foot[0]+(tip[0]-foot[0])*m,g=foot[1]+(tip[1]-foot[1])*m,b=foot[2]+(tip[2]-foot[2])*m,shade=.62+.38*Math.min(1,t*2.2);
  if(k===steps)heap.corner(X,Y,Z,rx,rz,t*t,Y-level,nx,ny,nz,r,g,b,through);
  else{heap.corner(X-px*w,Y,Z-pz*w,rx,rz,t*t,Y-level,nx-px*.5,ny,nz-pz*.5,r*shade,g*shade,b*shade,through*t);heap.corner(X+px*w,Y,Z+pz*w,rx,rz,t*t,Y-level,nx+px*.5,ny,nz+pz*.5,r*shade,g*shade,b*shade,through*t);}
 }
 for(let k=0;k<steps;k++){const a=from+k*2;if(k===steps-1)heap.face(a,a+1,a+2);else{heap.face(a,a+1,a+3);heap.face(a,a+3,a+2);}}
}
// The brown head of a reed mace on its stalk.
function mace(heap,{x,y,z,high,level,lean,turn,seed}){
 const c=Math.cos(turn),s=Math.sin(turn);blade(heap,{x,y,z,high:high,wide:.009,lean,turn,steps:3,level,foot:[.40,.44,.22],tip:[.55,.52,.30],through:.1});
 heap.room(14,18);const from=heap.n,t0=.80,t1=.955,r=.013+hash(seed)*.004;
 for(const [t,q] of [[t0,.7],[t0+.02,1],[t1,.85]])for(let k=0;k<4;k++){const a=k*Math.PI/2+.4,out=lean*Math.pow(t,1.9);heap.corner(x+c*out+Math.cos(a)*r*q,y+high*t,z+s*out+Math.sin(a)*r*q,x,z,t*t,y+high*t-level,Math.cos(a),.2,Math.sin(a),.36,.235,.14,0);}
 for(let j=0;j<2;j++)for(let k=0;k<4;k++){const a=from+j*4+k,b=from+j*4+(k+1)%4;heap.face(a,b,b+4);heap.face(a,b+4,a+4);}
}
// (Which blade is a dry one the shader decides, by the season: water-bank.js.)
const REED=[[.30,.37,.17],[.60,.66,.32]],SEDGE=[[.22,.31,.12],[.52,.62,.25]];
export function reedClump(heap,{x,y,z,level,stems,wide,high,seed},steps=4){
 const h=k=>hash(seed*97+k),[foot,tip]=REED;
 for(let k=0;k<stems;k++){
  const a=h(k*7)*TAU,d=Math.sqrt(h(k*7+1))*wide,X=x+Math.cos(a)*d,Z=z+Math.sin(a)*d,tall=high*(.62+.46*h(k*7+2))*(1-.25*d/wide),v=.90+.2*h(k*7+4),turn=a+(h(k*7+5)-.5)*2.2;
  if(k%9===4&&tall>.75){mace(heap,{x:X,y,z:Z,high:tall*1.06,level,lean:.05+.10*h(k*7+6),turn,seed:seed*13+k});continue;}
  blade(heap,{x:X,y,z:Z,high:tall,wide:.015+.012*h(k*11),lean:tall*(.10+.30*h(k*7+6)),turn,steps,level,foot:foot.map(q=>q*v),tip:tip.map(q=>q*v),through:.65});
 }
}
export function sedge(heap,{x,y,z,level,blades,high,seed},steps=3){
 const h=k=>hash(seed*61+k),[foot,tip]=SEDGE;for(let k=0;k<blades;k++){const a=k/blades*TAU+h(k)*1.1,v=.88+.24*h(k+80),tall=high*(.7+.5*h(k+120));blade(heap,{x:x+Math.cos(a)*.03,y:y-.02,z:z+Math.sin(a)*.03,rx:x,rz:z,high:tall,wide:.007+.005*h(k+160),lean:tall*(.45+.65*h(k+200)),turn:a,steps,level,foot:foot.map(q=>q*v),tip:tip.map(q=>q*v),through:.6,droop:1.6});}
}
// ---- lilies: a round leaf with a notch, its rim a little raised, flat on the water; here and there a white flower.
function lily(heap,{x,z,level,r,seed}){
 const n=12,cut=hash(seed)*TAU,tone=.88+.24*hash(seed+1),red=hash(seed+2)<.22?.5:0,from=heap.n;heap.room(n+2,n);
 heap.corner(x,level+.006,z,x,z,0,.006,0,1,0,(.34+red*.12)*tone,.46*tone,.20*tone,.25);
 for(let k=0;k<=n;k++){const a=cut+.16+k/n*(TAU-.32),q=r*(1+.05*Math.sin(k*2.3+seed)),up=.004+.004*hash(seed*5+k%n);heap.corner(x+Math.cos(a)*q,level+up,z+Math.sin(a)*q,x,z,0,up,Math.cos(a)*.35,1,Math.sin(a)*.35,(.42+red*.30)*tone,(.53-red*.14)*tone,(.25-red*.02)*tone,.35);}
 for(let k=0;k<n;k++)heap.face(from,from+1+k,from+2+k);
}
function bloom(heap,{x,z,level,r,seed}){
 for(let ring=0;ring<2;ring++)for(let k=0;k<7-ring*2;k++){const a=k/(7-ring*2)*TAU+ring*.45+hash(seed),up=.010+ring*.012,q=r*(1-ring*.32),c=Math.cos(a),s=Math.sin(a),from=heap.n;heap.room(4,2);
  heap.corner(x+c*q*.12,level+up,z+s*q*.12,x,z,0,up,0,1,0,.93,.84,.50,.4);heap.corner(x+c*q*.6-s*q*.24,level+up+q*.34,z+s*q*.6+c*q*.24,x,z,0,up,-c*.4,1,-s*.4,.95,.93,.90,.6);heap.corner(x+c*q*.6+s*q*.24,level+up+q*.34,z+s*q*.6-c*q*.24,x,z,0,up,-c*.4,1,-s*.4,.95,.93,.90,.6);heap.corner(x+c*q,level+up+q*.52,z+s*q,x,z,0,up,-c*.5,1,-s*.5,.97,.86,.88,.6);
  heap.face(from,from+1,from+3);heap.face(from,from+3,from+2);}
}

/** How far below its middle the lowest ground under a stone lies (its outline looked at from eight sides), and two centimetres more. */
const downTo=(heightAt,x,y,z,r)=>{let low=heightAt(x,z);for(let k=0;k<8;k++){const a=k*Math.PI/4;for(const q of [.6,1.2])low=Math.min(low,heightAt(x+Math.cos(a)*r*q,z+Math.sin(a)*r*q));}return y-low+.02;};
/** Where legs go a stone shows no more than this over its ground: one steps over it, nobody walks through it (these stones stop nobody). */
export const STEP=.10;
const sunk=(y,y0,r,tall)=>Math.min(y,y0+STEP-.01-r*tall*1.07);
/** Metres to whatever must stay free beside the stream (roads, clearings, fords, the map's own rocks), 9 and more counting as 9. The same as plainsRoadDistance, but only what lies near this stream is asked. */
export function awayFromRoads(run,rocks=[]){
 const rows=run.rows,near=[],add=(x,z,r)=>{const far=(r+9)*(r+9);for(let i=0;i<rows.length;i+=12){const dx=rows[i].x-x,dz=rows[i].z-z;if(dx*dx+dz*dz<far){near.push(x,z,r);return;}}};
 for(const road of PLAINS_ROUTES)for(const [x,z] of road.samples)add(x,z,road.width*.5);for(const c of PLAINS_CLEARINGS)add(c.x,c.z,c.r);for(const f of PLAINS_RIVER_FORDS)add(f.x,f.z,f.halfWidth-1);for(const o of rocks)add(o.x,o.z,o.r);
 return (x,z)=>{let d=9;for(let i=0;i<near.length;i+=3){const dx=near[i]-x,dz=near[i+1]-z;d=Math.min(d,Math.sqrt(dx*dx+dz*dz)-near[i+2]);}return d;};
}
/** What lies in and at the stream. Decided before anything is built, because the water must know its stones (foam, flow). avoid(x,z): metres to whatever must stay free (roads, fords, rocks). */
export function planBank(run,heightAt,{avoid=()=>9,seed=7,free=1.86}={}){
 const rows=run.rows,stones=[],reeds=[],tufts=[],pads=[],at=s=>rows[clamp(Math.round((s-rows[0].s)/(rows[1].s-rows[0].s)),0,rows.length-1)],s0=rows[0].s,s1=rows.at(-1).s;
 const put=(row,side,r)=>({x:row.x-row.tz*r*side,z:row.z+row.tx*r*side}),h=k=>hash(seed*1009+k);
 const width=row=>row.shore[0]+row.shore[1],mean=rows.reduce((a,r)=>a+width(r),0)/rows.length;
 // Farther from the middle than this the stones lie deep in the bank and show a step at most; inside it they stand as they like, and what is higher than a step is a body (bodiesOf, brook-stones.js)
 const legs=(x,z,r)=>{let near=1e9;for(const q of rows){const dx=q.x-x,dz=q.z-z,d=dx*dx+dz*dz;if(d<near)near=d;}return Math.sqrt(near)+r>free;};
 // --- stones, in groups of one big, a few middling and a scatter of small ones downstream of it
 let g=0;for(let s=s0+9+h(1)*5;s<s1-6;s+=11+h(g*5+2)*13){
  g++;const row=at(s),narrow=width(row)<mean*1.04,side=h(g*5+3)<.5?-1:1,shore=row.shore[side<0?0:1],big=.24+h(g*5+4)*(narrow?.20:.10),reach=Math.max(.2,Math.min(free-big*1.1,shore-(narrow?.35+h(g*9)*1.5:.15+h(g*9)*.5))),p=put(row,side,reach);
  if(avoid(p.x,p.z)<1.4)continue;
  const lay=(x,z,r,rise,k)=>{const y0=heightAt(x,z),wet=row.y-y0,tall=.56+hash(seed*17+g*41+k)*.24;if(avoid(x,z)<.35+r)return;let y=Math.max(y0+r*tall*.18,Math.min(row.y+rise-r*tall,y0+r*tall*.95));if(legs(x,z,r))y=sunk(y,y0,r,tall);for(const o of stones)if(Math.hypot(o.x-x,o.z-z)<(o.r+r)*.78)return;stones.push({x,y,z,r,tall,level:row.y,seed:seed*300+g*50+k,moss:clamp((h(g*77+k)-.45)*1.7),wet,down:downTo(heightAt,x,y,z,r)});};
  lay(p.x,p.z,big,.07+h(g*5+6)*.10,0);const few=2+Math.floor(h(g*5+7)*3),many=4+Math.floor(h(g*5+8)*7);
  for(let k=1;k<=few;k++){const a=h(g*31+k)*TAU,d=big*(1.35+h(g*37+k)*1.6);lay(p.x+Math.cos(a)*d+row.tx*big*.8,p.z+Math.sin(a)*d+row.tz*big*.8,.09+h(g*43+k)*.10,.02+h(g*47+k)*.05,k);}
  for(let k=0;k<many;k++){const a=h(g*53+k)*TAU,d=big*(1.2+Math.sqrt(h(g*59+k))*4.2);lay(p.x+Math.cos(a)*d+row.tx*big*1.4,p.z+Math.sin(a)*d+row.tz*big*1.4,.035+h(g*61+k)*.05,-.01+h(g*67+k)*.03,10+k);}
 }
 // --- where it springs: the water comes out between stones
 // --- by hand, not in a row: one great stone behind, a second leaning to it, and what broke off them in front
 {const row=rows[2],lie=[[-.50,1.15,.74,1.05],[.82,.95,.52,1.1],[-1.36,.66,.44,.75],[1.44,.38,.36,.70],[.15,.42,.27,.72],[-2.35,.15,.34,.62],[2.20,-.25,.27,.66],[-1.15,.02,.19,.70],[1.22,-.18,.15,.62],[.55,-.45,.11,.6],[-.35,-.62,.09,.6],[-1.7,-.55,.12,.6],[1.75,-.75,.10,.6],[.1,1.9,.60,.7],[-1.38,1.9,.42,.7]];
  lie.forEach(([r,back,size,tall],k)=>{const x=row.x-row.tz*r-row.tx*back,z=row.z+row.tx*r-row.tz*back,y0=heightAt(x,z);let y=Math.max(y0+size*tall*(size>.4?.42:.22),Math.min(y0+size*tall*.95,row.y-size*tall*.2));if(legs(x,z,size))y=sunk(y,y0,size,tall);stones.push({x,y,z,r:size,tall,level:row.y,seed:9000+k*7,moss:size>.3?.8:.35,wet:row.y-y0,down:downTo(heightAt,x,y,z,size)});});}
 // --- reeds, in beds: where it is wide, on the inner side of a bend; dense at the far end, where the stream leaves the land one can walk
 let b=0;for(let s=s0+4+h(3)*5;s<s1;s+=8+h(700+b)*11){
  b++;const row=at(s),wide=width(row)>mean*.97,last=s>s1-10;if(!wide&&!last&&h(720+b)<.35)continue;const before=at(s-3),after=at(s+3),bend=before.tx*after.tz-before.tz*after.tx,side=last?(b%2?1:-1):Math.abs(bend)>.08?(bend>0?1:-1):(h(730+b)<.5?-1:1),shore=row.shore[side<0?0:1],long=1.6+h(740+b)*2.8,clumps=7+Math.floor(long*4.2),tall=.95+.45*h(745+b);
  for(let k=0;k<clumps;k++){
   const u=(k+.5)/clumps*2-1+(h(760+b*13+k)-.5)*.35,q=at(s+u*long),deepest=.95*(1-u*u)+.12,p=put(q,side,q.shore[side<0?0:1]+.16-h(800+b*13+k)*deepest),y=heightAt(p.x,p.z),deep=q.y-y;if(deep<-.10||deep>.36||avoid(p.x,p.z)<.55)continue;
   const middle=1-u*u;reeds.push({x:p.x,y:y-.03,z:p.z,level:q.y,stems:7+Math.floor((6+9*h(900+b*13+k))*(.4+.6*middle)),wide:.10+.10*h(940+b*13+k),high:tall*(.55+.45*middle)*(.82+.30*h(980+b*13+k)),seed:b*97+k});
  }
  // in the shelter of the bed, and only in still water: lilies
  if(wide&&h(1100+b)<.8){const n=7+Math.floor(h(1110+b)*11);for(let k=0;k<n;k++){const q=at(s+long*.4+(h(1120+b*17+k)-.35)*3.4),p=put(q,side,q.shore[side<0?0:1]-.55-Math.pow(h(1200+b*17+k),1.4)*1.25);if(q.y-heightAt(p.x,p.z)<.07||avoid(p.x,p.z)<.6)continue;const r=.07+h(1300+b*17+k)*.085;if(pads.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<(o.r+r)*.94)||stones.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<o.r+r))continue;pads.push({x:p.x,z:p.z,r,level:q.y,seed:b*131+k,bloom:h(1400+b*17+k)<.18});}}
 }
 // --- where it leaves the land one can walk it runs into a wood of reeds, bank to bank
 for(let k=0;k<74;k++){const q=at(s1-.3-Math.pow(h(4000+k),1.25)*6.5),w=h(4100+k)*2-1,r=w*(q.shore[w<0?0:1]+.35),p=put(q,1,r);if(avoid(p.x,p.z)<.4)continue;reeds.push({x:p.x,y:heightAt(p.x,p.z)-.03,z:p.z,level:q.y,stems:11+Math.floor(h(4200+k)*7),wide:.16+.10*h(4300+k),high:1.25+.55*h(4400+k),seed:7000+k});}
 // --- sedge at the edge, in runs
 for(let s=s0+1,k=0;s<s1;s+=.34,k++)for(const side of [-1,1]){const run_=wander(s+(side<0?700:0),11,6);if(run_<-.05)continue;if(h(2000+k*2+(side>0?1:0))>.42+run_*.6)continue;const q=at(s+(h(2600+k)-.5)*.3),p=put(q,side,q.shore[side<0?0:1]+.02+h(3000+k*2+(side>0?1:0))*.34),y=heightAt(p.x,p.z);if(y-q.y>.24||y<q.y-.10||avoid(p.x,p.z)<.5||stones.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<o.r))continue;tufts.push({x:p.x,y,z:p.z,level:q.y,blades:11+Math.floor(h(3300+k)*7),high:.30+.30*h(3600+k)*(.6+run_),seed:k*2+(side>0?1:0)});}
 return {stones,reeds,tufts,pads};
}
/** Of these stones, what one has to walk round: [x, z, radius] for each that is higher than a step over its ground. */
export function bodiesOf(plan,heightAt){
 const out=[];for(const o of plan.stones){const heap=new Heap(200,400);stone(heap,{...o,fine:1});let top=-1e9,far=0;for(let i=0;i<heap.n;i++){const x=heap.f[i*9]-o.x,y=heap.f[i*9+1],z=heap.f[i*9+2]-o.z;top=Math.max(top,y);if(y>heightAt(o.x,o.z)+STEP)far=Math.max(far,Math.sqrt(x*x+z*z));}if(top-heightAt(o.x,o.z)>STEP+.05)out.push([+o.x.toFixed(2),+o.z.toFixed(2),+Math.max(.08,far*.9).toFixed(2)]);}
 return out;
}
/** Beside a thread of water over open ground (points: [x,z,half width]): stones it has washed out, bigger where it comes from; grass that likes it wet; a little reed where it stands. */
export function planThread(points,heightAt,{seed=5}={}){
 const stones=[],reeds=[],tufts=[],h=k=>hash(seed*733+k);let n=0;
 for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),tx=dx/l,tz=dz/l;
  for(let d=0;d<l;d+=.16){n++;const t=d/l,w=a[2]+(b[2]-a[2])*t,group=wander(n*.16,23,1.7),side=h(n*3)<.5?-1:1,source=i<2?1:0;
   if(h(n*3+1)<.10+.34*Math.max(0,group)+source*.30){const r=(source?.09+.22*h(n*5)*h(n*7):.022+.075*h(n*5)*h(n*7)),q=w*(.75+.9*h(n*11))+r*.7,x=a[0]+dx*t-tz*q*side,z=a[1]+dz*t+tx*q*side,y0=heightAt(x,z),tall=.55+.3*h(n*13),y=sunk(y0+r*.12,y0,r,tall);if(!stones.some(o=>Math.hypot(o.x-x,o.z-z)<(o.r+r)*.85))stones.push({x,y,z,r,tall,level:y0-.004,seed:seed*4000+n,moss:source?.7:.35*h(n*17),wet:0,down:downTo(heightAt,x,y,z,r)});}
   if(group<-.15&&h(n*3+2)<.20){const q=w*1.2+.10+.30*h(n*19),x=a[0]+dx*t-tz*q*side,z=a[1]+dz*t+tx*q*side,y=heightAt(x,z);tufts.push({x,y,z,level:y-.05,blades:9+Math.floor(h(n*23)*6),high:.15+.17*h(n*29),seed:seed*90+n});}
   if(i>=points.length-3&&h(n*31)<.5){const q=w*(.75+.5*h(n*37)),x=a[0]+dx*t-tz*q*side,z=a[1]+dz*t+tx*q*side,y=heightAt(x,z);(h(n*41)<.35?reeds.push({x,y:y-.03,z,level:y,stems:6+Math.floor(h(n*43)*7),wide:.10,high:.55+.45*h(n*47),seed:n}):tufts.push({x,y,z,level:y-.05,blades:12,high:.24+.18*h(n*53),seed:n*7}));}
  }}
 return {stones,reeds,tufts,pads:[]};
}
/** light: for the phone, every blade a bend less and every stone a step coarser. All of it as one body of triangles, in the order in which it lies along z, so that only the stretch in view need be drawn. marks: at each metre of z, how many indices lie before it. */
export const growBank=(plan,how)=>atOnce(bankSteps(plan,how));
export function* bankSteps(plan,{cell=4,light=false}={}){
 const heap=new Heap(),all=[...plan.stones.map(p=>[p.z,()=>stone(heap,{...p,fine:p.r>(light?.34:.2)?2:p.r>(light?.13:.085)?1:0})]),...plan.reeds.map(p=>[p.z,()=>reedClump(heap,p,light?3:4)]),...plan.tufts.map(p=>[p.z,()=>sedge(heap,p,light?2:3)]),...plan.pads.map(p=>[p.z,()=>{lily(heap,p);if(p.bloom)bloom(heap,{...p,r:.045});}])].sort((a,b)=>a[0]-b[0]);
 const z0=Math.floor((all[0]?.[0]??0)/cell)*cell,z1=all.at(-1)?.[0]??0,marks=new Uint32Array(Math.ceil((z1-z0)/cell)+2);let k=0;
 for(const [z,make] of all){const c=Math.floor((z-z0)/cell);while(k<=c)marks[k++]=heap.t*3;make();yield;}
 while(k<marks.length)marks[k++]=heap.t*3;
 return {corners:heap.f.slice(0,heap.n*9),count:heap.n,indices:heap.i.slice(0,heap.t*3),triangles:heap.t,marks,z0,cell};
}
