// The rock of the new cave: walls, roof, cliffs, pillars, the stepping rocks and the bed of the lake as ONE skin without a seam, grown from the same fields as the floor (fields.js).
// A field says for every point how far it is to stone (positive in the open); where it is zero the skin is laid (surface nets on a lattice of CELL metres, one z-slice after another,
// so only two slices are ever held). Stone only ever steps BACK from the line the plan drew: whoever stays inside that line - feet, camera, a told picture - never meets it.
// No engine, no page: runs in a worker, on the page in slices (growRock yields), or in Node, and gives the same bytes from the same seed everywhere.
import {PILLARS,STEPS,HOLES,FRAMES,PLUG,OUTLETS} from './plan.js';
import {fields,at,distances,brookAt,N,STEP,MIN} from './fields.js';
const STAIR_AT=Object.freeze({z0:-1.1,z1:-12.7,x0:21.9,x1:36.2});// under the moonlight stair (stair.js) the stone lies half a metre deeper, or it would come up through the steps
export const ROCK=Object.freeze({seed:30122026,cell:.62,x0:-56,x1:67,y0:-3.1,y1:33.5,z0:-56,z1:60,most:2.3,tile:14});
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);},clamp=(v,a,b)=>v<a?a:v>b?b:v;
const least=(a,b,k)=>{const h=k-Math.abs(a-b);return h>0?Math.min(a,b)-h*h/(4*k):Math.min(a,b);},most=(a,b,k)=>-least(-a,-b,k);
// ----- noise: random numbers on a lattice of 32 that repeats, smoothly joined
const L=32,LM=L-1,table=new Float32Array(L*L*L);{let s=ROCK.seed>>>0;for(let i=0;i<table.length;i++){s=(Math.imul(s,1664525)+1013904223)>>>0;let t=s^(s>>>15);t=Math.imul(t,0x2c1b3c6d);t^=t>>>12;table[i]=(t>>>0)/4294967296;}}
export function noise(x,y,z){
 const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);let a=x-i,b=y-j,c=z-k;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);
 const i0=i&LM,i1=(i+1)&LM,j0=(j&LM)*L,j1=((j+1)&LM)*L,k0=(k&LM)*L*L,k1=((k+1)&LM)*L*L,t=table;
 const p=t[k0+j0+i0],q=t[k0+j0+i1],r=t[k0+j1+i0],s=t[k0+j1+i1],P=t[k1+j0+i0],Q=t[k1+j0+i1],R=t[k1+j1+i0],S=t[k1+j1+i1];
 const u=p+(q-p)*a,v=r+(s-r)*a,U=P+(Q-P)*a,V=R+(S-R)*a,w=u+(v-u)*b,W=U+(V-U)*b;return w+(W-w)*c;
}
const fold=(x,y,z)=>1-Math.abs(2*noise(x,y,z)-1);// 1 along a net of cracks, 0 on the lumps between them
// How far the stone steps back here, 0..1: great bays, ribs that run down the wall as water made them, boulders with cracks between them, and here and there a shelf.
export function relief(x,y,z){
 const warp=noise(x*.12+5,y*.09,z*.12)*2.8,bay=noise(x*.105+warp*.25,y*.07+3,z*.105),broken=smooth(.40,.58,noise(x*.062+31,y*.05,z*.062)*.7+noise(x*.17,y*.13+8,z*.17)*.3);
 let worn=0,cut=0;
 if(broken<1){
  const rib=noise(x*.34+warp*.7,y*.055+9,z*.34),lump=fold(x*.235+warp*.45,y*.19+warp*.2,z*.235+11),chip=fold(x*.57+3,y*.5+warp,z*.57);
  const course=y*.31+noise(x*.05,1,z*.05)*4.5,part=course-Math.floor(course),shelf=smooth(0,.4,part)*(1-smooth(.55,1,part))*smooth(.45,.75,noise(x*.09+20,y*.05,z*.09));
  worn=bay*.58+rib*.34+lump*lump*.34+chip*chip*.12-shelf*.26-.17;
 }
 if(broken>0){
  // broken along its beds and joints: every block stands back as far as it likes, its face at its own slant; the beds dip as the painted ones do (paint.js)
  const Y=(y+x*.12-z*.075+noise(x*.045,3.3,z*.045)*2.4)*.66+noise(x*.3,y*.2,z*.3)*.35,j=Math.floor(Y),f=Y-j,r=table[(j*131+77)&32767],C=.866,S=.5,u=(x*C+z*S)*(.13+.20*r)+r*9.7+warp*.16,v=(z*C-x*S)*(.13+.20*r)+r*5.3-warp*.16,iu=Math.floor(u),iv=Math.floor(v),k=((iu*73856093)^(iv*19349663)^(j*83492791))>>>0;
  const h=table[k%32749],h1=table[(k*7+13)%32749],h2=table[(k*11+29)%32749],fu=u-iu,fv=v-iv,gap=Math.min(f,1-f)*1.5,joint=Math.min(gap,fu,1-fu,fv,1-fv);
  cut=bay*.52+h*.44+(fu-.5)*(h1-.5)*.9+(fv-.5)*(h2-.5)*.9+(.5-f)*.20-.12+(joint<.05?(.05-joint)*2.4:0);
 }
 return clamp(worn*(1-broken)+cut*broken,0,1);
}
// ----- what the field needs besides fields.js: how thick the stone is behind a wall (a thin wall must not be eaten through)
let extra=null;
function depths(){
 if(extra)return extra;const g=fields(),K=N*N,out=distances(k=>g.air[k]<0),mid=new Float32Array(K),deep=new Float32Array(K),W=8;
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){let m=0;for(let q=Math.max(0,i-W);q<=Math.min(N-1,i+W);q++)if(out[j*N+q]>m)m=out[j*N+q];mid[j*N+i]=m;}
 for(let i=0;i<N;i++)for(let j=0;j<N;j++){let m=0;for(let q=Math.max(0,j-W);q<=Math.min(N-1,j+W);q++)if(mid[q*N+i]>m)m=mid[q*N+i];deep[j*N+i]=Math.min(ROCK.most,m*.5);}
 // soft, or a step in the depth would be a step in the wall
 for(let j=2;j<N-2;j++)for(let i=2;i<N-2;i++){let s=0;for(let v=-2;v<=2;v++)for(let u=-2;u<=2;u++)s+=deep[(j+v)*N+i+u];mid[j*N+i]=s/25;}
 return extra={back:mid};
}
/** Wall-thickness grid already computed in the worker, handed over so the main thread never recomputes it on first camera frame. */
export const backDepths=()=>depths().back;
export function adoptDepths(back){if(extra||!(back instanceof Float32Array)||back.length!==N*N)return false;extra={back};return true;}
/** The ground one stands on, with the bed of the brook in it. */
export function groundAt(x,z,height=at(fields().height,x,z)){
 if(x>-49&&x<-17&&z>7&&z<34){const b=brookAt(x,z);if(b&&b.d<2.6){const level=Math.min(b.level,height-.07),bed=level-.22;return height+(Math.min(bed,height)-height)*(1-smooth(.75,2.1,b.d+.25*Math.sin(x*1.3)*Math.cos(z*1.1)));}}
 return height;
}
export const brookLevel=(x,z,height)=>{const b=brookAt(x,z);return b?Math.min(b.level,height-.07):null;};
// ----- one upright line of the field, and a point of it
const FRAME_WIDE=2.6;// how far the stone beside a door reaches
const STEP_BOX=STEPS.reduce((b,s)=>[Math.min(b[0],s[0]-s[2]*2.4),Math.max(b[1],s[0]+s[2]*2.4),Math.min(b[2],s[1]-s[3]*2.4),Math.max(b[3],s[1]+s[3]*2.4)],[1e9,-1e9,1e9,-1e9]);
const FRAME_TRIG=FRAMES.map(f=>({f,C:Math.cos(f.yaw),S:Math.sin(f.yaw)}));
/** plain: only what a lens or a body asks for (rockAt with plain), without the relief's own numbers. */
export function columnAt(x,z,c={},plain=false){
 const g=fields();c.x=x;c.z=z;c.air=at(g.air,x,z);c.floor=at(g.floor,x,z);c.height=at(g.height,x,z);c.roof=at(g.roof,x,z);c.low=at(g.low,x,z);c.lake=at(g.lake,x,z);c.back=at(depths().back,x,z);c.thin=1-smooth(.35,.95,c.back);if(plain)c.back=0;
 c.ground=c.floor<1.5?groundAt(x,z,c.height):c.height;c.foot=c.height+(Math.max(c.low,0)-c.height)*smooth(.6,2.4,c.floor);
 c.sag=c.rise=0;
 // the roof sags in broad bosses where nobody walks under it, or where it is very high
 {const high=clamp((c.roof-c.foot-10)/12,0,1);if(high>0)c.sag=high*2.6*smooth(.48,.86,noise(x*.17,7.3,z*.17));if(!plain)c.rise=1.7*noise(x*.23+9,2.2,z*.23)+.5*noise(x*.7,4.1,z*.7);}
 c.pillars=0;if(plain)for(let i=0;i<PILLARS.length;i++){const p=PILLARS[i],dx=x-p.x,dz=z-p.z,d=dx*dx+dz*dz;if(d<49)(c.near??=[])[c.pillars++]={p,d:Math.sqrt(d)};}
 c.step=null;if(x>STEP_BOX[0]&&x<STEP_BOX[1]&&z>STEP_BOX[2]&&z<STEP_BOX[3])for(let i=0;i<STEPS.length;i++){const s=STEPS[i],dx=Math.abs(x-s[0])/s[2],dz=Math.abs(z-s[1])/s[3];if(dx<2.4&&dz<2.4){const dx2=dx*dx,dz2=dz*dz,k=Math.sqrt(Math.sqrt(dx2*dx2+dz2*dz2));if(!c.step||k<c.step.k)c.step={s,k};}}
 c.frame=null;for(let i=0;i<FRAME_TRIG.length;i++){const ft=FRAME_TRIG[i],f=ft.f,dx=x-f.x,dz=z-f.z;if(dx>10.5||dx<-10.5||dz>10.5||dz<-10.5)continue;const u=dx*ft.C-dz*ft.S,v=dx*ft.S+dz*ft.C;if(Math.abs(v)<4.5&&Math.abs(u)<9)c.frame={f,u,v};}
 c.hole=1e3;for(let i=0;i<HOLES.length;i++){const h=HOLES[i],dx=x-h.x,dz=z-h.z,e=Math.sqrt(dx*dx+dz*dz)-h.r;if(e<c.hole)c.hole=e;}
 return c;
}
/** Metres to stone (about): positive in the open, negative in the rock. plain: without the relief, which only ever makes more room; ways: but with the two passages to the open. */
export function rockAt(c,y,plain=false,ways=false){
 const {x,z}=c;let wall=-c.air+clamp((y-c.foot-1.5)*.3,0,1.1);
 // (a thin ridge between two rooms ends ragged, high here and low there, not cut off)
 if(c.thin>.01&&wall>-2)wall+=c.thin*(plain?-.62:(noise(x*.52,y*.38,z*.52)-.5)*1.25+(noise(x*1.3,y*1.1,z*1.3)-.5)*.5);
 if(!plain&&wall<1.2&&wall>-c.back-1.2)wall+=c.back*relief(x,y,z);
 let up=c.roof-y-c.sag+c.rise;
 if(c.hole<3){const n=plain?0:(noise(x*.5,y*.4,z*.5)-.5)*1.5;up=most(up,-c.hole+n,1.2);}
 let d=least(wall,up,3.4);
 // the floor and what it falls off to: a cliff leans out toward its foot, into the lake or the scree
 let floor=y-c.ground+(plain?0:.05-.13*smooth(-.95,-.3,c.floor)+(z<STAIR_AT.z0&&z>STAIR_AT.z1&&x>STAIR_AT.x0&&x<STAIR_AT.x1?.52*smooth(-.45,-1.05,c.floor)*smooth(0,.7,Math.min(STAIR_AT.z0-z,z-STAIR_AT.z1)):0));// the rim of the floor is stone, a hand above what one walks on: it hides where the ground mesh ends
 if(c.floor>-1.2){
  const drop=c.height-c.low;
  if(drop>.05){const deep=Math.max(0,c.height-y),side=c.floor-.75-Math.min(1.5,deep*.16)-(plain?0:Math.min(1,deep*.7)*.95*relief(x+31,y*1.2,z+17));floor=least(y-c.low-(plain?.35:.35*noise(x*.6,3,z*.6))+1.6*smooth(.2,-.7,c.floor)/* the scree beside a way does not lie on it */,most(floor,side,.45),1.1);}
  else if(!plain)floor-=smooth(-.3,1,c.floor)*.30*noise(x*.9,5,z*.9);
 }
 d=least(d,floor,1.5);
 // a door's mouth: stone at both its sides and over it, as thick as the door needs, no further than the way is wide
 if(c.frame){
  const {f,u,v}=c.frame,up=y-c.height,n=plain?0:clamp(.62*noise(x*.55+3,y*.48,z*.55)+.38*fold(x*.9,y*.8+5,z*.9)-.05,0,1),half=plain&&f.hewn?f.hewn.half:f.half,high=plain&&f.hewn?f.hewn.top:f.top,beside=Math.abs(u)-half,mouth=least(-beside+(f.hewn?.42*n-.16:.14*n),high-up-(f.hewn?.12:.55)*smooth(.35,1,Math.abs(u)/half)+(f.hewn?.40*n-.14:.16*n),f.hewn?.34:1.2);
  // below a man's height it keeps to its line (places.js obstacles), above it bulges and hangs over as any rock does
  const out=.45+.95*smooth(1.7,4.4,up)+.4*smooth(.2,2.2,beside)*smooth(1.7,3.2,up),slab=Math.abs(v)-f.deep-out*(1-n),end=beside-FRAME_WIDE+(plain?0:.7*n);d=least(d,most(most(mouth,slab,.6),end,.8),.7);
 }
 for(let i=0;i<c.pillars;i++){const {p,d:away}=c.near[i],up=Math.max(0,y-c.height),down=Math.max(0,c.roof-y),r=p.r*(.70+.34*Math.exp(-up*.75)+1.15*Math.exp(-down*.26))+(plain?.08+.62*smooth(2.4,8,up):0),turn=Math.atan2(z-p.z,x-p.x),e=away-r+(plain?0:.30*fold(turn*1.27+p.x,y*.07,p.z)+.34*relief(x*1.5+p.x,y*.9,z*1.5));d=least(d,e,1.1);}
 // the passages to the open: only what one sees knows of them, a lens keeps the wall (ways: whoever asks for the light in them may ask plainly too)
 if((!plain||ways)&&(z>45||x>53))for(const o of OUTLETS){const [ax,ay,az]=o.a,[bx,by,bz]=o.b,X=bx-ax,Y=by-ay,Z=bz-az,t=clamp(((x-ax)*X+(z-az)*Z)/(X*X+Z*Z),0,1.4),dx=x-ax-X*t,dz=z-az-Z*t,q=Math.hypot(dx,dz);if(q>7)continue;
  // a breach where a wall came down: s: across, h: up from its middle; steep on the side where the stump stands, aslant on the other, its roof falls from the one to the other. Its floor goes on from the room's, a hand
  // higher (that hides where the ground's mesh ends), and climbs a little to the open. What fell lies in it (wood.js clefts)
  const L=Math.hypot(X,Z),e=Math.sign(o.lean),s=(dx*Z-dz*X)/L*e,h=y-ay-Y*t,k=1+.20*t,w=o.wide*k,H=o.high*k,full=(h+H*.62)/(H*1.72),worn=plain?.45:relief(x*1.3+7,y*1.3,z*1.3),side=Math.min(w*(1.18-.42*full)-s,w*(1.10-.10*full)+s,H*1.16-h+s*.24)+1.15*worn-.42,low=y-o.sill-(by-ay)*.62*t+.05*s-.22*(plain?.5:noise(x*.8,4,z*.8))+(plain?0:.16*relief(x*1.9,y*2,z*1.9));d=most(d,least(side,low,.5),.7);}
 if(c.step){const {s,k}=c.step,m=Math.min(s[2],s[3]),deep=Math.max(0,s[4]-y),e=(k-1)*m-Math.min(1.1,deep*.2)+(plain?0:.38*smooth(.1,.9,deep)*relief(x*1.4,y*1.3,z*1.4+9));d=least(d,most(e,y-s[4],.12),.5);}
 return d;
}
// ----- the skin
/** Lays a skin where a field is zero. box: {x0,x1,y0,y1,z0,z1}; line(x,z,out,ny,y0,cell): fills one upright line of the lattice, positive in the open. Yields after every slice. */
export function* layNets(box,cell,line,T=ROCK.tile){
 const {x0,y0,z0}=box,nx=Math.ceil((box.x1-x0)/cell)+1,ny=Math.ceil((box.y1-y0)/cell)+1,nz=Math.ceil((box.z1-z0)/cell)+1,S=nx*ny,up=new Float32Array(ny);
 let F=new Float32Array(S),G=new Float32Array(S),I=new Int32Array(S).fill(-1),J=new Int32Array(S).fill(-1);
 const pos=[],tx=Math.ceil((box.x1-x0)/T),tz=Math.ceil((box.z1-z0)/T),tiles=Array.from({length:tx*tz},()=>[]);
 const slice=(z,out)=>{for(let i=0;i<nx;i++){line(x0+i*cell,z,up,ny,y0,cell);for(let j=0;j<ny;j++)out[j*nx+i]=up[j];}};
 const quad=(a,b,c2,d,flip)=>{const cx=(pos[a*3]+pos[c2*3])*.5,cz=(pos[a*3+2]+pos[c2*3+2])*.5,list=tiles[clamp(Math.floor((cz-z0)/T),0,tz-1)*tx+clamp(Math.floor((cx-x0)/T),0,tx-1)];
  // cut along the shorter way across: fewer thin triangles on the ledges
  const sq=(p,q)=>(pos[p*3]-pos[q*3])**2+(pos[p*3+1]-pos[q*3+1])**2+(pos[p*3+2]-pos[q*3+2])**2,other=sq(b,d)<sq(a,c2);
  // (seen from the open the corners run clockwise, as the engine's right-handed scenes want it)
  if(flip){if(other)list.push(a,d,b,b,d,c2);else list.push(a,c2,b,a,d,c2);}else if(other)list.push(a,b,d,b,c2,d);else list.push(a,b,c2,a,c2,d);};
 slice(z0,F);
 for(let k=0;k<nz-1;k++){
  slice(z0+(k+1)*cell,G);J.fill(-1);
  for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
   const o=j*nx+i,a=F[o],b=F[o+1],c1=F[o+nx],d=F[o+nx+1],e=G[o],f=G[o+1],g=G[o+nx],h=G[o+nx+1];
   const s=(a>0?1:0)+(b>0?1:0)+(c1>0?1:0)+(d>0?1:0)+(e>0?1:0)+(f>0?1:0)+(g>0?1:0)+(h>0?1:0);if(s===0||s===8)continue;
   let X=0,Y=0,Z=0,n=0;const cut=(u,v,ux,uy,uz,vx,vy,vz)=>{if((u>0)===(v>0))return;const t=u/(u-v);X+=ux+(vx-ux)*t;Y+=uy+(vy-uy)*t;Z+=uz+(vz-uz)*t;n++;};
   cut(a,b,0,0,0,1,0,0);cut(c1,d,0,1,0,1,1,0);cut(e,f,0,0,1,1,0,1);cut(g,h,0,1,1,1,1,1);
   cut(a,c1,0,0,0,0,1,0);cut(b,d,1,0,0,1,1,0);cut(e,g,0,0,1,0,1,1);cut(f,h,1,0,1,1,1,1);
   cut(a,e,0,0,0,0,0,1);cut(b,f,1,0,0,1,0,1);cut(c1,g,0,1,0,0,1,1);cut(d,h,1,1,0,1,1,1);
   J[o]=pos.length/3;pos.push(x0+(i+X/n)*cell,y0+(j+Y/n)*cell,z0+(k+Z/n)*cell);
  }
  // a face across every edge of the lattice that goes from stone to air
  // edges along z at (i,j): the four cells round it are in slice k
  for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const o=j*nx+i,p=F[o]>0,q=G[o]>0;if(p===q)continue;const A=J[o],B=J[o-1],C=J[o-1-nx],D=J[o-nx];if((A|B|C|D)<0)continue;quad(A,B,C,D,q);}
  // edges along x and y at height of slice k: two cells in slice k-1 (I), two in slice k (J)
  if(k>0)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
   const o=j*nx+i,p=F[o]>0;
   if(j>0){const q=F[o+1]>0;if(p!==q){const A=J[o],B=J[o-nx],C=I[o-nx],D=I[o];if((A|B|C|D)>=0)quad(A,B,C,D,q);}}
   if(i>0){const q=F[o+nx]>0;if(p!==q){const A=J[o],B=I[o],C=I[o-1],D=J[o-1];if((A|B|C|D)>=0)quad(A,B,C,D,q);}}
  }
  let t=F;F=G;G=t;t=I;I=J;J=t;yield k/nz;
 }
 const positions=Float32Array.from(pos),count=positions.length/3,normals=new Float32Array(count*3);let total=0;for(const t of tiles)total+=t.length;
 const indices=new Uint32Array(total),parts=[];let start=0;tiles.forEach((t,key)=>{if(!t.length)return;indices.set(t,start);parts.push({start,count:t.length,key});start+=t.length;});
 yield 1;
 for(let i=0;i<total;i+=3){const a=indices[i]*3,b=indices[i+1]*3,d=indices[i+2]*3,ux=positions[b]-positions[a],uy=positions[b+1]-positions[a+1],uz=positions[b+2]-positions[a+2],vx=positions[d]-positions[a],vy=positions[d+1]-positions[a+1],vz=positions[d+2]-positions[a+2],n0=uz*vy-uy*vz,n1=ux*vz-uz*vx,n2=uy*vx-ux*vy;for(const o of [a,b,d]){normals[o]+=n0;normals[o+1]+=n1;normals[o+2]+=n2;}}
 for(let i=0;i<count*3;i+=3){const l=Math.sqrt(normals[i]**2+normals[i+1]**2+normals[i+2]**2)||1;normals[i]/=l;normals[i+1]/=l;normals[i+2]/=l;}
 return {positions,normals,indices,tiles:parts,cell};
}
/** Grows the rock of the cave. */
export function* growRock({cell=ROCK.cell}={}){
 const c={},g=fields();depths();
 return yield* layNets(ROCK,cell,(x,z,out,ny,y0,step)=>{
  if(at(g.air,x,z)>ROCK.most+1.6&&!(z>45&&x>34&&x<52)&&!(x>53&&z>-32&&z<-4)){out.fill(-1);return;}
  columnAt(x,z,c);
  const inOutlet=z>45||x>53,yLow=Math.min(c.ground,c.low)-2.2,yHigh=c.hole<3.5?1e9:c.roof-c.sag+c.rise+2.8;
  for(let j=0;j<ny;j++){const y=y0+j*step;out[j]=!inOutlet&&(y<yLow||y>yHigh)?-2:rockAt(c,y);}
 });
}
/** The stones that close the dawn gap: each a skin of its own, so that each can fall. {x,y,z: its middle, b: half its height, foot: the floor under it, ...skin} */
export function* growPlug(){
 const g=fields(),out=[];
 for(let i=0;i<PLUG.length;i++){
  const [x,z,up,a,b,c]=PLUG[i],foot=at(g.height,x,z),y=foot+up,m=Math.min(a,b,c),r=.5,box={x0:x-a-r,x1:x+a+r,y0:y-b-r,y1:y+b+r,z0:z-c-r,z1:z+c+r};
  const skin=yield* layNets(box,.42,(X,Z,line,ny,y0,step)=>{for(let j=0;j<ny;j++){const Y=y0+j*step,dx=(X-x)/a,dy=(Y-y)/b,dz=(Z-z)/c,k=Math.sqrt(dx*dx+dy*dy+dz*dz);
   // flat sides: a stone that broke off, not a ball
   let flat=0;for(let n=0;n<5;n++){const q=n*2.399+i*1.7,e=(n-2)*.42,h=Math.sqrt(1-e*e);flat=Math.max(flat,(dx*Math.cos(q)*h+dy*e+dz*Math.sin(q)*h)/(.80+.07*((n*3+i)%4)));}
   line[j]=Math.min(.45,(Math.max(k,flat)-1)*m+.42*relief(X*1.7+i*3.1,Y*1.7,Z*1.7)-.10);}},20);
  out.push({x,y,z,b,foot,...skin});
 }
 return out;
}
export function growRockNow(options){const run=growRock(options);let r=run.next();while(!r.done)r=run.next();return r.value;}
