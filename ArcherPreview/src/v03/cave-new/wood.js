// What the forest and people left in the new cave, laid into the same skin as the rock (one drawing, one light): roots that hang through the roof over the way in, and the stumps of the
// balustrade on the cliff. Always the same ones. They stop nobody: a root hangs no lower than a head on a way unless it is thinner than a thumb there.
import {ROCK,noise,columnAt,rockAt} from './rock.js';
// Roots: x, z, how far down, how thick at the roof, which way they lean.
export const ROOTS=Object.freeze([[33.6,41.5,5.6,.20,.4],[36.8,38.6,4.2,.14,1.7],[31.2,36.2,6.2,.24,2.6],[33.8,33.2,3.8,.12,.2],[29.2,31.4,6.4,.22,3.9],[31.0,28.6,5.0,.16,5.1],[26.6,26.6,7.4,.26,1.1],[29.6,23.4,8.8,.18,2.2],[21.6,25.6,7.8,.21,4.4],[18.8,17.4,9.6,.24,.9],[31.6,17.2,8.6,.19,5.6],
 [13.6,27.4,4.6,.17,2.9],[10.2,26.0,5.4,.20,.9],[6.2,31.8,4.4,.15,2.2],[4.4,28.6,5.2,.22,4.7],[.6,32.4,3.6,.13,.2],[-1.4,29.8,5.0,.20,1.3],[-6.8,35.6,4.6,.18,3.3],[-8.6,31.2,3.8,.12,5.4],[-13.2,32.4,4.4,.17,2.9],[-15.8,29.0,3.6,.14,.6]].map(Object.freeze));
// Posts of the balustrade at the edge of the cliff: x, z, height, lean.
export const POSTS=Object.freeze([[15.6,16.9,1.0,.05],[17.0,16.4,1.02,-.03],[18.5,16.0,.62,.12],[20.0,15.7,.98,.02],[21.5,15.6,.34,.2],[27.2,15.4,.42,-.16],[28.7,15.5,1.0,.03],[30.2,15.8,.96,-.05],[31.6,16.2,.7,.1],[32.9,16.9,1.0,0]].map(Object.freeze));
// Between the posts: the plinth they stand on, the rail where both its posts still stand, and what fell of it. Boxes with worn corners.
function railing(P,N,T,V,tileOf){
 const c={},ground=(x,z)=>columnAt(x,z,c).height,box=(ax,ay,az,bx,by,bz,wide,high,seed)=>{
  const dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l,r=i=>(noise(seed*1.9+i*2.7,seed*.7,i*1.3)-.5)*.05,w=wide/2,key=tileOf((ax+bx)/2,(az+bz)/2),idx=T.get(key)??T.set(key,[]).get(key);
  const ring=(x,y,z,k)=>[[-w,0],[-w,high-.04],[-w+.04,high],[w-.04,high],[w,high-.04],[w,0]].map(([o,h],i)=>[x+nx*o+r(i+k),y+h+(h?r(i+k+9):0),z+nz*o+r(i+k+19)]),A=ring(ax,ay,az,0),B=ring(bx,by,bz,6);
  const face=p=>{const [a,b,d]=p,u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const q=Math.hypot(...n)||1;n=n.map(k=>k/q);
   const mx=(ax+bx)/2,my=(ay+by)/2+high/2,mz=(az+bz)/2,out=(a[0]-mx)*n[0]+(a[1]-my)*n[1]+(a[2]-mz)*n[2]>0;if(!out)n=n.map(k=>-k);const o=V+P.length/3;for(const e of p){P.push(...e);N.push(...n);}for(let i=2;i<p.length;i++)out?idx.push(o,o+i,o+i-1):idx.push(o,o+i-1,o+i);};
  for(let i=0;i<5;i++)face([A[i],A[i+1],B[i+1],B[i]]);face(A);face(B);};
 for(let i=1;i<POSTS.length;i++){const [ax,az,ah]=POSTS[i-1],[bx,bz,bh]=POSTS[i],d=Math.hypot(bx-ax,bz-az);if(d>2.2)continue;const e=.1/d,x=t=>ax+(bx-ax)*t,z=t=>az+(bz-az)*t,seed=i*3.1;
  box(x(e),ground(ax,az)-.12,z(e),x(1-e),ground(bx,bz)-.12,z(1-e),.40,.26,seed);
  if(ah>.9&&bh>.9)box(x(-.06),ground(ax,az)+ah-.05,z(-.06),x(1.06),ground(bx,bz)+bh-.05,z(1.06),.30,.15,seed+1);
  else if(ah>.9)box(x(-.06),ground(ax,az)+ah-.05,z(-.06),x(.42),ground(bx,bz)+ah-.07,z(.42),.30,.15,seed+1);
  else if(bh>.9)box(x(.55),ground(ax,az)+bh-.07,z(.55),x(1.06),ground(bx,bz)+bh-.05,z(1.06),.30,.15,seed+1);
  if((ah>.9)!==(bh>.9)){const px=x(.5)+.5,pz=z(.5)+.85,y=ground(px,pz);box(px,y-.03,pz,px+.62,ground(px+.62,pz+.3)-.03,pz+.3,.28,.15,seed+2);}
 }
}
export function* addWood(skin){
 const P=[],N=[],T=new Map(),V=skin.positions.length/3,tx=Math.ceil((ROCK.x1-ROCK.x0)/ROCK.tile),c={},tileOf=(x,z)=>Math.floor((z-ROCK.z0)/ROCK.tile)*tx+Math.floor((x-ROCK.x0)/ROCK.tile);
 const tube=(line,sides,key)=>{const start=V+P.length/3,idx=T.get(key)??T.set(key,[]).get(key);
  for(let i=0;i<line.length;i++){const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz)||1,t=[dx/l,dy/l,dz/l],u=Math.abs(t[1])>.9?[1,0,0]:[0,1,0],s=[t[1]*u[2]-t[2]*u[1],t[2]*u[0]-t[0]*u[2],t[0]*u[1]-t[1]*u[0]],k=1/(Math.hypot(...s)||1),S=s.map(v=>v*k),Q=[t[1]*S[2]-t[2]*S[1],t[2]*S[0]-t[0]*S[2],t[0]*S[1]-t[1]*S[0]];
   for(let j=0;j<sides;j++){const g=j/sides*Math.PI*2,x=Math.cos(g),y=Math.sin(g),n=[S[0]*x+Q[0]*y,S[1]*x+Q[1]*y,S[2]*x+Q[2]*y],r=line[i][3]*(1+.22*Math.sin(g*2+i*.9));P.push(line[i][0]+n[0]*r,line[i][1]+n[1]*r,line[i][2]+n[2]*r);N.push(n[0],n[1],n[2]);}
   if(i)for(let j=0;j<sides;j++){const A=start+(i-1)*sides+j,B=start+(i-1)*sides+(j+1)%sides,C=A+sides,D=B+sides;idx.push(A,B,C,B,D,C);}}};
 for(const [x,z,down,thick,lean] of ROOTS){
  columnAt(x,z,c);let y=c.height+4.5;while(y<ROCK.y1-1&&rockAt(c,y)>0)y+=.25;const n=9,line=[],key=tileOf(x,z),free=Math.min(down,Math.max(1.4,y-c.height-3.1));
  for(let i=0;i<=n;i++){const t=i/n,s=t*free,w=Math.sin(s*.85+x)*.30*t+Math.sin(s*2.1+z)*.10*t;line.push([x+Math.cos(lean)*(s*.18+w)+Math.sin(lean*3)*w*.6,y+.7-s-.7*(i?1:0)*Math.min(1,t*3),z+Math.sin(lean)*(s*.18+w)+Math.cos(lean*2)*w*.6,Math.max(.014,thick*Math.pow(1-t,.8)*(1+.25*(noise(s*1.3,x,z)-.5)))]);}
  tube(line,6,key);
  // two or three side roots, thin
  for(let k=0;k<3;k++){const at=line[2+k*2],a=lean+1.4+k*2.2,own=[];for(let i=0;i<=5;i++){const t=i/5,s=t*(free*.34);own.push([at[0]+Math.cos(a)*(s*.8+.2*Math.sin(s*3)),at[1]-s*.75-.12*Math.sin(t*3),at[2]+Math.sin(a)*(s*.8),Math.max(.010,at[3]*.52*(1-t*.86))]);}tube(own,5,key);}
 }
 const wood={from:V,to:V+P.length/3};yield 0;
 for(const [x,z,h,lean] of POSTS){columnAt(x,z,c);const y=c.height,key=tileOf(x,z),R=h>.9?[[-.25,.17],[.03,.17],[.10,.13],[.16,.085],[.34,.125],[.55,.075],[.78,.115],[.84,.15],[.93,.17],[1,.15],[1.001,.001]]:[[-.25,.17],[.03,.17],[.10,.13],[.16,.085],[.34,.125],[h-.02,.09],[h,.05],[h+.03,.001]];
  tube(R.map(([t,r])=>[x+lean*t,y+Math.max(-.25,t*(h>.9?h:1)),z+lean*.4*t,r]),8,key);}
 railing(P,N,T,V,tileOf);
 const more=P.length/3,pos=new Float32Array(skin.positions.length+P.length),nor=new Float32Array(pos.length);pos.set(skin.positions);pos.set(P,skin.positions.length);nor.set(skin.normals);nor.set(N,skin.normals.length);
 let extra=0;for(const l of T.values())extra+=l.length;const out=new Uint32Array(skin.indices.length+extra),tiles=[];let o=0;
 for(const t of skin.tiles){const start=o;out.set(skin.indices.subarray(t.start,t.start+t.count),o);o+=t.count;const own=T.get(t.key);if(own){out.set(own,o);o+=own.length;T.delete(t.key);}tiles.push({start,count:o-start,key:t.key});}
 for(const [key,own] of T){tiles.push({start:o,count:own.length,key});out.set(own,o);o+=own.length;}
 return {...skin,positions:pos,normals:nor,indices:out,tiles,wood,more};
}
