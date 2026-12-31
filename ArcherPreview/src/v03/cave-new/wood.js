// What the forest and people left in the new cave, laid into the same skin as the rock (one drawing, one light): roots that hang through the roof over the way in, and the stumps of the
// balustrade on the cliff. Always the same ones. They stop nobody: a root hangs no lower than a head on a way unless it is thinner than a thumb there.
import {ROCK,noise,columnAt,rockAt} from './rock.js';
import {FRAMES,OUTLETS} from './plan.js';
// Roots: x, z, how far down, how thick at the roof, which way they lean.
export const ROOTS=Object.freeze([[33.6,41.5,5.6,.20,.4],[36.8,38.6,4.2,.14,1.7],[31.2,36.2,6.2,.24,2.6],[33.8,33.2,3.8,.12,.2],[29.2,31.4,6.4,.22,3.9],[31.0,28.6,5.0,.16,5.1],[26.6,26.6,7.4,.26,1.1],[29.6,23.4,8.8,.18,2.2],[21.6,25.6,7.8,.21,4.4],[18.8,17.4,9.6,.24,.9],[31.6,17.2,8.6,.19,5.6],[38.4,47.4,2.6,.13,.8],[39.9,48.7,2.9,.11,2.4],[41.0,49.2,2.3,.10,4.4],[39.2,49.4,2.7,.12,5.2],
 [13.6,27.4,4.6,.17,2.9],[10.2,26.0,5.4,.20,.9],[6.2,31.8,4.4,.15,2.2],[4.4,28.6,5.2,.22,4.7],[.6,32.4,3.6,.13,.2],[-1.4,29.8,5.0,.20,1.3],[-6.8,35.6,4.6,.18,3.3],[-8.6,31.2,3.8,.12,5.4],[-13.2,32.4,4.4,.17,2.9],[-15.8,29.0,3.6,.14,.6]].map(Object.freeze));
// Roots that creep down a wall: from where on the way, which way the wall is (0: +x, 1.57: +z), how high over the floor they come out.
export const CREEPERS=Object.freeze([[36.4,44.6,-.5,5.6],[35.4,42.4,2.9,6.2],[34.2,39.8,-.4,5.2],[33.4,38.2,2.7,6.0],[32.0,35.8,-.35,6.4],[31.0,34.0,2.6,5.4],[29.6,31.8,-.3,5.8],[28.2,29.8,2.7,6.6],[26.8,26.6,.2,7.0],[39.4,47.0,.4,4.6],[37.6,48.6,1.7,5.0],[20.6,24.6,1.4,5.4],[17.8,22.6,2.2,5.6],[15.2,24.6,1.2,4.8],[9.6,28.0,1.5,5.0],[5.4,30.2,1.4,4.6],[.4,31.6,1.6,4.2],[-4.8,35.4,1.5,4.4],[-9.4,31.8,-1.5,4.4],[-12.8,31.0,1.6,4.6],[-16.6,28.4,-1.6,4.8]].map(Object.freeze));
// Posts of the balustrade at the edge of the cliff: x, z, height, lean.
export const POSTS=Object.freeze([[15.6,16.9,1.0,.05],[17.0,16.4,1.02,-.03],[18.5,16.0,.62,.12],[20.0,15.7,.98,.02],[21.5,15.6,.34,.2],[27.2,15.4,.42,-.16],[28.7,15.5,1.0,.03],[30.2,15.8,.96,-.05],[31.6,16.2,.7,.1],[32.9,16.9,1.0,0]].map(Object.freeze));
// A hewn stone from one end to the other, `wide` across and `high`, its corners worn. Into the lists of the skin (P, N: points and slants, T: triangles by tile, V: how many points there are before).
const hewer=(P,N,T,V,tileOf)=>(ax,ay,az,bx,by,bz,wide,high,seed,worn=.04)=>{
  const dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l,r=i=>(noise(seed*1.9+i*2.7,seed*.7,i*1.3)-.5)*.05,w=wide/2,key=tileOf((ax+bx)/2,(az+bz)/2),idx=T.get(key)??T.set(key,[]).get(key);
  const ring=(x,y,z,k)=>[[-w,0],[-w,high-worn],[-w+worn,high],[w-worn,high],[w,high-worn],[w,0]].map(([o,h],i)=>[x+nx*o+r(i+k),y+h+(h?r(i+k+9):0),z+nz*o+r(i+k+19)]),A=ring(ax,ay,az,0),B=ring(bx,by,bz,6);
  const face=p=>{const [a,b,d]=p,u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const q=Math.hypot(...n)||1;n=n.map(k=>k/q);
   const mx=(ax+bx)/2,my=(ay+by)/2+high/2,mz=(az+bz)/2,out=(a[0]-mx)*n[0]+(a[1]-my)*n[1]+(a[2]-mz)*n[2]>0;if(!out)n=n.map(k=>-k);const o=V+P.length/3;for(const e of p){P.push(...e);N.push(...n);}for(let i=2;i<p.length;i++)out?idx.push(o,o+i,o+i-1):idx.push(o,o+i-1,o+i);};
  for(let i=0;i<5;i++)face([A[i],A[i+1],B[i+1],B[i]]);face(A);face(B);};
// The gate's iron is set in stone: single blocks with joints between them, long and short in turn, none as deep as its neighbour, so that the rock grows over the outer edge of some and others stand out of it
// (rock.js columnAt frame: its mouth lies a hand inside their outer edges). Two sills one behind the other, trodden by whoever goes through.
function gateStones(P,N,T,V,tileOf){
 const box=hewer(P,N,T,V,tileOf),c={};
 for(const f of FRAMES){if(!f.hewn)continue;const {half,top,wide,deep}=f.hewn,C=Math.cos(f.yaw),S=Math.sin(f.yaw),X=(u,v)=>f.x+u*C+v*S,Z=(u,v)=>f.z-u*S+v*C,y=Math.min(...[-half,0,half].map(u=>columnAt(X(u,0),Z(u,0),c).height)),q=(i,k)=>noise(i*3.1+k,k*2.3+5,i*1.7)-.5;
  for(const [n,v] of [-1,1].entries())for(const [i,[u0,u1]] of [[-half-.1,-.18+n*.5],[-.15+n*.5,half+.1]].entries())box(X(u0,v*deep*.5),y-.42+q(i+n*3,1)*.03,Z(u0,v*deep*.5),X(u1,v*deep*.5),y-.42+q(i+n*3,1)*.03,Z(u1,v*deep*.5),deep*.99,.45,3.3+i*2.7+n*5.1,.05);
  for(const side of [-1,1]){let h=y-.30;const courses=[1.02,.84,1.16];for(let i=0;i<4;i++){
    const last=i===3,tall=last?top-(h-y)+.01:courses[i]*(1+q(i,side*2)*.16),long=wide*((i+(side>0?1:0))%2?1.42:1.0),D=deep*(1+q(i,side*4+9)*.22),u=side*(half+long/2+q(i,side)*.05);
    box(X(u-long/2,0),h,Z(u-long/2,0),X(u+long/2,0),h,Z(u+long/2,0),D*2,tall-.028,20+i*3.7+side*7,.065);h+=tall;}}
  // three across, the middle one wedged in, a little lower and further out
  const whole=(half+wide)*2,parts=[.345,.30,.355];let u=-whole/2;for(let i=0;i<3;i++){const long=whole*parts[i],mid=i===1;box(X(u+.014,0),y+top-(mid?.05:0),Z(u+.014,0),X(u+long-.014,0),y+top-(mid?.05:0),Z(u+long-.014,0),deep*(mid?2.16:1.98),mid?.80:.66,40+i*5.1,.075);u+=long;}}
}
// Between the posts: the plinth they stand on, the rail where both its posts still stand, and what fell of it. Boxes with worn corners.
function railing(P,N,T,V,tileOf){
 const box=hewer(P,N,T,V,tileOf),c={},ground=(x,z)=>columnAt(x,z,c).height;
 for(let i=1;i<POSTS.length;i++){const [ax,az,ah]=POSTS[i-1],[bx,bz,bh]=POSTS[i],d=Math.hypot(bx-ax,bz-az);if(d>2.2)continue;const e=.1/d,x=t=>ax+(bx-ax)*t,z=t=>az+(bz-az)*t,seed=i*3.1;
  box(x(e),ground(ax,az)-.12,z(e),x(1-e),ground(bx,bz)-.12,z(1-e),.40,.26,seed);
  if(ah>.9&&bh>.9)box(x(-.06),ground(ax,az)+ah-.05,z(-.06),x(1.06),ground(bx,bz)+bh-.05,z(1.06),.30,.15,seed+1);
  else if(ah>.9)box(x(-.06),ground(ax,az)+ah-.05,z(-.06),x(.42),ground(bx,bz)+ah-.07,z(.42),.30,.15,seed+1);
  else if(bh>.9)box(x(.55),ground(ax,az)+bh-.07,z(.55),x(1.06),ground(bx,bz)+bh-.05,z(1.06),.30,.15,seed+1);
  if((ah>.9)!==(bh>.9)){const px=x(.5)+.5,pz=z(.5)+.85,y=ground(px,pz);box(px,y-.03,pz,px+.62,ground(px+.62,pz+.3)-.03,pz+.3,.28,.15,seed+2);}
 }
}
// A block as it broke off: from A to B, `S` the way it is wide, w its width, t its thickness. Boxy, its edges bevelled and chipped, corners gone, every side worn uneven, the ends split off at a slant.
// One skin round it with slants shared at the corners: the paint finds the edges by itself, and the beds it draws go round them (paint.js lays them on from three sides at one slope).
function brokenSlab(P,N,T,V,tileOf,A,B,S,w,t,seed){
 const D=B.map((v,i)=>v-A[i]),l=Math.hypot(...D)||1,d=D.map(v=>v/l),k=S[0]*d[0]+S[1]*d[1]+S[2]*d[2];let u=S.map((v,i)=>v-d[i]*k);const ul=Math.hypot(...u)||1;u=u.map(v=>v/ul);const q=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]];
 const inner=Math.max(5,Math.round(l/.55)),sides=18,key=tileOf((A[0]+B[0])/2,(A[2]+B[2])/2),idx=T.get(key)??T.set(key,[]).get(key),start=V+P.length/3,at=P.length,n=(x,y,z,f,o)=>noise(x*f+seed*1.7+o,y*f+o*2.3,z*f+seed*.9),box=v=>Math.sign(v)*Math.pow(Math.abs(v),.30);
 // rings from end to end: share of the length, how far past it, how wide. The ends broke off in lumps too: two rings more, each narrower, no flat lid
 const ring=[[0,-.20,.42],[0,-.09,.74]];for(let i=0;i<=inner;i++){const s=i/inner,end=Math.min(s,1-s)*l;ring.push([s,0,end<.34?.88+.12*Math.sqrt(end/.34):1]);}ring.push([1,.09,.74],[1,.20,.42]);const rings=ring.length-1;
 for(let i=0;i<=rings;i++){
  const [s,past,round]=ring[i],last=s===0||s===1;
  for(let j=0;j<sides;j++){
   const g=(j+.5)/sides*6.2832,X=box(Math.cos(g)),Y=box(Math.sin(g)),corner=Math.pow(Math.abs(X*Y),3),go=s*l+past*Math.min(w,t)+(last?(n(X*round,Y*round,s*3,.9,5)-.5)*w*.34+X*w*.10*Math.sin(seed*2.3+s*4)+(n(X*round,Y*round,s*5,2.3,8)-.5)*.16:0);
   let x=X*w/2*round,y=Y*t/2*round;const px=A[0]+d[0]*go+u[0]*x+q[0]*y,py=A[1]+d[1]*go+u[1]*x+q[1]*y,pz=A[2]+d[2]*go+u[2]*x+q[2]*y;
   // worn in lumps, chipped at the edges, here and there a corner gone
   const worn=.30*n(px,py,pz,.55,1)+.16*n(px,py,pz,1.5,3),chip=corner*(.14+1.05*Math.max(0,n(px,py,pz,.85,7)-.52)+.34*n(px,py,pz,2.4,9)),cut=1-(worn+chip)*.62;x*=cut;y*=1-(worn*1.15+chip*1.35)*.62;
   P.push(A[0]+d[0]*go+u[0]*x+q[0]*y,A[1]+d[1]*go+u[1]*x+q[1]*y,A[2]+d[2]*go+u[2]*x+q[2]*y);N.push(0,0,0);
  }
 }
 for(const [e,o] of [[-1,0],[1,rings]]){const m=[0,0,0];for(let j=0;j<sides;j++)for(let a=0;a<3;a++)m[a]+=P[at+(o*sides+j)*3+a]/sides;P.push(...m.map((v,a)=>v+d[a]*e*t*.05*(.4+noise(seed,o,3))));N.push(0,0,0);}
 // faces, turned outward (seen from the open the corners run clockwise), and the slant of every corner from the faces round it
 const tri=(a,b,c)=>{const A3=at+a*3,B3=at+b*3,C3=at+c*3,U=[P[B3]-P[A3],P[B3+1]-P[A3+1],P[B3+2]-P[A3+2]],W=[P[C3]-P[A3],P[C3+1]-P[A3+1],P[C3+2]-P[A3+2]],m=[U[1]*W[2]-U[2]*W[1],U[2]*W[0]-U[0]*W[2],U[0]*W[1]-U[1]*W[0]];for(const p of [A3,B3,C3])for(let o=0;o<3;o++)N[p+o]-=m[o];idx.push(start+a,start+b,start+c);};
 for(let i=0;i<rings;i++)for(let j=0;j<sides;j++){const h=(j+1)%sides,a=i*sides+j,b=i*sides+h,c=a+sides,e=b+sides;tri(a,b,c);tri(b,e,c);}
 const m0=(rings+1)*sides,m1=m0+1;for(let j=0;j<sides;j++){const h=(j+1)%sides;tri(m0,h,j);tri(m1,rings*sides+j,rings*sides+h);}
 // (which way round is outward depends on the frame: asked once, turned if need be)
 const probe=at+Math.floor(rings/2)*sides*3,mid=[0,1,2].map(o=>(A[o]+B[o])/2),out=(P[probe]-mid[0])*N[probe]+(P[probe+1]-mid[1])*N[probe+1]+(P[probe+2]-mid[2])*N[probe+2]>0;
 if(!out){const from=idx.length-(rings*sides*2+sides*2)*3;for(let i=from;i<idx.length;i+=3){const b=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=b;}for(let i=at;i<N.length;i++)N[i]=-N[i];}
 for(let i=at;i<N.length;i+=3){const L=Math.hypot(N[i],N[i+1],N[i+2])||1;N[i]/=L;N[i+1]/=L;N[i+2]/=L;}
}
// The ways out to the open. Not built: one long slab has come down and leans against the other side, the stump of its neighbour still stands, the lintel that lay on both has fallen with one end and hangs between them;
// a block has slid down the sill, and what broke off lies about.
const free_={};
function clefts(P,N,T,V,tileOf){
 for(const [n,o] of OUTLETS.entries()){
  const [ax,ay,az]=o.a,[bx,by,bz]=o.b,L=Math.hypot(bx-ax,bz-az),X=(bx-ax)/L,Z=(bz-az)/L,at=(s,h,v)=>[ax+Z*s+X*v,ay+h+(by-ay)*v/L,az-X*s+Z*v],w=o.wide,H=o.high,top=o.lean*w*.62,S=[X,.12,Z],push=(a,b,wide,thick)=>{// so far out that no lens ever stands behind it (walls.js lensBlocked keeps the wall): a slab before the lens hid half the first picture of the cave (2026-12-30)
   let far=0;for(;far<8;far+=.2){let free=false;for(let i=0;i<=6&&!free;i++)for(let j=-1;j<=1&&!free;j+=.5)for(const q of [-1,0,1]){const s=i/6,x=a[0]+(b[0]-a[0])*s+S[0]*j*wide*.56+X*(q*thick*.62+far),y=a[1]+(b[1]-a[1])*s+S[1]*j*wide*.56,z=a[2]+(b[2]-a[2])*s+S[2]*j*wide*.56+Z*(q*thick*.62+far);if(rockAt(columnAt(x,z,free_,true),y,true)>=.28){free=true;break;}}if(!free)break;}return far;},
   put=(a,b,wide,thick,seed)=>{const f=push(a,b,wide,thick),go=p=>[p[0]+X*f,p[1]+(by-ay)*f/L,p[2]+Z*f];brokenSlab(P,N,T,V,tileOf,go(a),go(b),S,wide,thick,seed+n*17);};
  const e=Math.sign(o.lean||1);// (which side the long one leans on)
  put(at(e*w*1.44,-H*1.00,3.0),at(e*w*.52,H*1.24,3.5),3.2,2.5,3);           // the long one: it still stands, leaning in over the way
  put(at(-e*w*1.20,-H*1.00,2.3),at(-e*w*1.06,H*.16,2.7),3.0,2.3,8);         // the stump of its neighbour
  put(at(-e*w*1.46,H*.26,2.9),at(e*w*.74,H*1.04,3.8),2.6,1.7,12);           // the lintel: one end has come down on the stump
  put(at(e*w*.40,-H*.70,1.5),at(e*w*1.00,-H*.52,2.6),1.7,1.05,15);          // a block that slid down the sill
  put(at(-e*w*.86,-H*.70,.7),at(-e*w*1.26,-H*.56,1.2),1.2,.75,19);
  for(let i=0;i<9;i++){const s=(noise(i*2.7,n*3+1,4)-.5)*w*1.9,v=1.2+2.6*noise(i*1.9,n+7,2),z=.28+.55*noise(i*3.3,n*2,6);put(at(s-z*.7,-H*.66+z*.12,v),at(s+z*.7,-H*.64+z*.2,v+z*.4),z*1.1,z*.62,30+i*4.1);}
 }
}
export function* addWood(skin){
 const P=[],N=[],T=new Map(),V=skin.positions.length/3,tx=Math.ceil((ROCK.x1-ROCK.x0)/ROCK.tile),c={},tileOf=(x,z)=>Math.floor((z-ROCK.z0)/ROCK.tile)*tx+Math.floor((x-ROCK.x0)/ROCK.tile);
 const tube=(line,sides,key)=>{const start=V+P.length/3,idx=T.get(key)??T.set(key,[]).get(key);
  for(let i=0;i<line.length;i++){const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz)||1,t=[dx/l,dy/l,dz/l],u=Math.abs(t[1])>.9?[1,0,0]:[0,1,0],s=[t[1]*u[2]-t[2]*u[1],t[2]*u[0]-t[0]*u[2],t[0]*u[1]-t[1]*u[0]],k=1/(Math.hypot(...s)||1),S=s.map(v=>v*k),Q=[t[1]*S[2]-t[2]*S[1],t[2]*S[0]-t[0]*S[2],t[0]*S[1]-t[1]*S[0]];
   for(let j=0;j<sides;j++){const g=j/sides*Math.PI*2,x=Math.cos(g),y=Math.sin(g),n=[S[0]*x+Q[0]*y,S[1]*x+Q[1]*y,S[2]*x+Q[2]*y],r=line[i][3]*(1+.22*Math.sin(g*2+i*.9));P.push(line[i][0]+n[0]*r,line[i][1]+n[1]*r,line[i][2]+n[2]*r);N.push(n[0],n[1],n[2]);}
   if(i)for(let j=0;j<sides;j++){const A=start+(i-1)*sides+j,B=start+(i-1)*sides+(j+1)%sides,C=A+sides,D=B+sides;idx.push(A,C,B,B,C,D);}}};
 const hanging=[];// how far each point of a hanging root is from the roof, and how long the whole (give-way.js)
 for(const [x,z,down,thick,lean] of ROOTS){
  const first=P.length;columnAt(x,z,c);let y=c.height+4.5;while(y<ROCK.y1-1&&rockAt(c,y)>0)y+=.25;const n=9,line=[],key=tileOf(x,z),free=Math.min(down,Math.max(1.4,y-c.height-3.1));
  for(let i=0;i<=n;i++){const t=i/n,s=t*free,w=Math.sin(s*.85+x)*.30*t+Math.sin(s*2.1+z)*.10*t;line.push([x+Math.cos(lean)*(s*.18+w)+Math.sin(lean*3)*w*.6,y+.7-s-.7*(i?1:0)*Math.min(1,t*3),z+Math.sin(lean)*(s*.18+w)+Math.cos(lean*2)*w*.6,Math.max(.014,thick*Math.pow(1-t,.8)*(1+.25*(noise(s*1.3,x,z)-.5)))]);}
  tube(line,6,key);
  // two or three side roots, thin
  for(let k=0;k<3;k++){const at=line[2+k*2],a=lean+1.4+k*2.2,own=[];for(let i=0;i<=5;i++){const t=i/5,s=t*(free*.34);own.push([at[0]+Math.cos(a)*(s*.8+.2*Math.sin(s*3)),at[1]-s*.75-.12*Math.sin(t*3),at[2]+Math.sin(a)*(s*.8),Math.max(.010,at[3]*.52*(1-t*.86))]);}tube(own,5,key);}
  let low=y;for(let i=first;i<P.length;i+=3)low=Math.min(low,P[i+1]);for(let i=first;i<P.length;i+=3)hanging.push(Math.max(0,y+.7-P[i+1]),y+.7-low);
 }
 // Old roots that came in through the roof and went down the wall, half sunk in it, feeling their way round every bulge; they fork, and their ends lie on the floor.
 {const f=(x,y,z)=>{columnAt(x,z,c);return rockAt(c,y);},rnd=(i,k)=>noise(i*2.13+.4,k*1.71,i*.77+k*3.1),up=(x,y,z)=>{const e=.22,g=[f(x+e,y,z)-f(x-e,y,z),f(x,y+e,z)-f(x,y-e,z),f(x,y,z+e)-f(x,y,z-e)],l=Math.hypot(...g)||1;return g.map(v=>v/l);};
  const creep=(x,y,z,dir,thick,steps,seed,forks)=>{const line=[];let d=dir;
   for(let i=0;i<=steps;i++){
    for(let k=0;k<3;k++){const n=up(x,y,z),off=f(x,y,z)-thick*.35;x-=n[0]*off*.8;y-=n[1]*off*.8;z-=n[2]*off*.8;}const n=up(x,y,z),t=i/steps,r=thick*Math.pow(1-t*.93,.75)*(1+.35*(noise(i*.7+seed,seed,3)-.5));line.push([x,y,z,Math.max(.012,r)]);
    if(forks>0&&i>2&&(i+Math.round(seed*3))%5===0){const turn=(rnd(seed+i,2)>.5?1:-1)*(.7+.5*rnd(seed,i)),q=[n[1]*d[2]-n[2]*d[1],n[2]*d[0]-n[0]*d[2],n[0]*d[1]-n[1]*d[0]];creep(x,y,z,d.map((v,k)=>v*Math.cos(turn)+q[k]*Math.sin(turn)),r*.62,Math.max(5,Math.round((steps-i)*.7)),seed+i*1.37,forks-1);forks-=.5;}
    // down, and a little to one side or the other, always along the stone
    const w=(noise(i*.33+seed*3,seed*1.7,1)-.5)*2.6,q=[n[1]*d[2]-n[2]*d[1],n[2]*d[0]-n[0]*d[2],n[0]*d[1]-n[1]*d[0]];let v=[d[0]*.55+q[0]*w*.5,d[1]*.55-.62+q[1]*w*.5,d[2]*.55+q[2]*w*.5];const a=v[0]*n[0]+v[1]*n[1]+v[2]*n[2];v=v.map((k,j)=>k-n[j]*a);const l=Math.hypot(...v)||1;d=v.map(k=>k/l);const go=.30;x+=d[0]*go;y+=d[1]*go;z+=d[2]*go;
   }
   if(line.every(p=>p.every(Number.isFinite)))tube(line,6,tileOf(line[0][0],line[0][2]));};
  for(const [i,[wx,wz,side,high]] of CREEPERS.entries()){columnAt(wx,wz,c);const y0=c.height+high,a=side,dx=Math.cos(a),dz=Math.sin(a);let x=wx,z=wz,t=0;while(t<14&&f(x,y0+t*.18,z)>.05){t+=.2;x+=dx*.2;z+=dz*.2;}if(t<1.2||t>=14)continue;creep(x,y0+t*.18,z,[-dx*.1,-1,-dz*.1],.13+.15*rnd(i,1),20+Math.round(9*rnd(i,3)),i*5.31+2,1.5);}}
 const wood={from:V,to:V+P.length/3};yield 0;
 for(const [x,z,h,lean] of POSTS){columnAt(x,z,c);const y=c.height,key=tileOf(x,z),R=h>.9?[[-.25,.17],[.03,.17],[.10,.13],[.16,.085],[.34,.125],[.55,.075],[.78,.115],[.84,.15],[.93,.17],[1,.15],[1.001,.001]]:[[-.25,.17],[.03,.17],[.10,.13],[.16,.085],[.34,.125],[h-.02,.09],[h,.05],[h+.03,.001]];
  tube(R.map(([t,r])=>[x+lean*t,y+Math.max(-.25,t*(h>.9?h:1)),z+lean*.4*t,r]),8,key);}
 railing(P,N,T,V,tileOf);gateStones(P,N,T,V,tileOf);const blocks={from:V+P.length/3,to:0};clefts(P,N,T,V,tileOf);blocks.to=V+P.length/3;
 const more=P.length/3,pos=new Float32Array(skin.positions.length+P.length),nor=new Float32Array(pos.length);pos.set(skin.positions);pos.set(P,skin.positions.length);nor.set(skin.normals);nor.set(N,skin.normals.length);
 let extra=0;for(const l of T.values())extra+=l.length;const out=new Uint32Array(skin.indices.length+extra),tiles=[];let o=0;
 for(const t of skin.tiles){const start=o;out.set(skin.indices.subarray(t.start,t.start+t.count),o);o+=t.count;const own=T.get(t.key);if(own){out.set(own,o);o+=own.length;T.delete(t.key);}tiles.push({start,count:o-start,key:t.key});}
 for(const [key,own] of T){tiles.push({start:o,count:own.length,key});out.set(own,o);o+=own.length;}
 return {...skin,positions:pos,normals:nor,indices:out,tiles,wood,blocks,more,gives:[...(skin.gives??[]),{from:V,data:Float32Array.from(hanging)}]};
}
