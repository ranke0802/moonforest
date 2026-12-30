// The moonlight stair as a stair: thirty steps of 16 cm hewn into the ramp that leads from the shore up to the sanctuary, trodden hollow in the middle, their edges broken here and there, between
// two rows of low stones. One walks on the ramp (the height field of terrain.js, unchanged): every step lies half a riser over and under it, so a foot is never more than 8 cm off.
// It is part of the drawn floor (terrain.js floorMesh: same material, same shadows); the floor's own cells are left out here. No engine: sums only, always the same.
import {noise} from './rock.js';
import {fields,at} from './fields.js';
export const STAIR=Object.freeze({x0:21.875,x1:36.25,z0:-.625,z1:-13.125,foot:1.2,top:6,steps:30,riser:.16,middle:29});
/** Is the middle of a cell of the floor under the stair? */
export const underStair=(x,z)=>x>STAIR.x0&&x<STAIR.x1&&z<STAIR.z0&&z>STAIR.z1;
// The floor's rim beside the ramp: how far out from the middle it ends, on one side.
function rim(side,z){const g=fields().floor;let d=4;while(d<7.2&&at(g,STAIR.middle+side*d,z)<.02)d+=.05;return d;}
export function stairMesh(terrain){
 const P=[],N=[],I=[],S=[],{x0,x1,z0,z1,foot,steps,riser,middle}=STAIR,g=fields().floor,COLS=24,w=(x1-x0)/COLS;
 const put=(x,y,z,nx,ny,nz,s)=>{P.push(x,y,z);N.push(nx,ny,nz);S.push(s);return P.length/3-1;},quad=(a,b,c,d)=>I.push(a,b,c,a,c,d);// corners counter-clockwise as seen from outside, turned below
 // where the ramp has climbed to the middle of each riser, in every column
 const lines=[];
 for(let j=0;j<=COLS;j++){const x=x0+j*w,cross=[z0];let z=z0;for(let k=1;k<=steps;k++){const level=foot+riser*(k-.5);while(z>z1+.02&&terrain.heightAt(x,z)<level)z-=.02;cross.push(z);}cross.push(z1);lines.push(cross);}
 const edge=(k,x)=>{const u=Math.max(0,Math.min(COLS-1e-6,(x-x0)/w)),j=u|0;return lines[j][k]+(lines[j+1][k]-lines[j][k])*(u-j);};
 // One row of slabs a step, each cut and laid by hand: a little before or behind its neighbour, a little higher or lower, its edge worn, here and there a corner gone; dark joints between them.
 const dice=(k,i,n)=>noise(k*3.17+i*1.93+.5,n*2.71+.3,k*1.37-i*2.11)-.5,wornAt=x=>.034*Math.exp(-(((x-middle)/2.3)**2)),seen=(x,z)=>at(g,x,z)<.5,rows=[];
 for(let k=0;k<=steps;k++){
  if(!k){rows.push([{a:x0,b:x1,go:0,up:0,tilt:0}]);continue;}
  const row=[];let x=x0-(dice(k,99,1)+.5)*1.1,i=0;while(x<x1){const b=x+1.02+(dice(k,i,2)+.5)*1.15;row.push({a:Math.max(x0,x),b:Math.min(x1,b),go:dice(k,i,3)*.085,up:dice(k,i,4)*.030,tilt:dice(k,i,5)*.020,sunk:dice(k,i,6)>.34?.035:0});x=b;i++;}
  rows.push(row.filter(q=>q.b-q.a>.05));
 }
 // the front of step k at x: where its riser stands, how high its tread lies, how much of its edge is broken away
 const front=(k,x,q)=>{if(!k)return {z:z0,y:terrain.heightAt(x,z0),chip:0};const last=k===steps,m=(q.a+q.b)/2,out=Math.min(x-q.a,q.b-x),chip=(Math.max(0,noise(x*1.35+k*5.3,2.5,k*1.9)-.68)*.5+Math.max(0,.10-out)*(dice(k,Math.round(q.a*3),7)>.12?.9:.12));
  return {z:edge(k,x)+q.go+(noise(x*2.3,k*2.3,9)-.5)*.03-chip*.5,y:foot+riser*k-(last?.4:1)*(wornAt(x)+q.sunk)+(last?0:q.up+q.tilt*(x-m)),chip};};
 const heightOf=(k,x)=>{const row=rows[k],q=row.find(o=>x>=o.a&&x<=o.b)??row[0];return k?front(k,x,q).y:terrain.heightAt(x,edge(1,x));};
 for(let k=0;k<=steps;k++)rows[k].forEach((q,i)=>{
  const n=Math.max(1,Math.round((q.b-q.a)/(k?.52:.9))),gap=k?.012:0,A=q.a+gap,B=q.b-gap,last=k===steps,cols=Array.from({length:n+1},(_,c)=>A+(B-A)*c/n);
  // dark between two slabs
  if(k&&i<rows[k].length-1){const a=q.b-.016,b=q.b+.016,p=front(k,q.b,q);if(seen(q.b,p.z)){const y=p.y-.012,back=last?z1:edge(k+1,q.b)-.05;quad(put(a,y,p.z-.03,0,1,0,.30),put(b,y,p.z-.03,0,1,0,.30),put(b,y,back,0,1,0,.30),put(a,y,back,0,1,0,.30));const low=heightOf(k-1,q.b);quad(put(a,low,p.z-.03,0,0,1,.30),put(b,low,p.z-.03,0,0,1,.30),put(b,y,p.z-.03,0,0,1,.30),put(a,y,p.z-.03,0,0,1,.30));}}
  for(let c=0;c<n;c++){
   const ax=cols[c],bx=cols[c+1],p=front(k,ax,q),r=front(k,bx,q),uz=k===steps?z1:edge(k+1,ax),vz=k===steps?z1:edge(k+1,bx);if(!seen(ax,p.z)&&!seen(bx,r.z)&&!seen(ax,uz)&&!seen(bx,vz))continue;
   const e=k?.026:0,pb=e+p.chip,qb=e+r.chip;
   if(k){
    const below=heightOf(k-1,ax)-.02,under=heightOf(k-1,bx)-.02;
    quad(put(ax,below,p.z,0,0,1,.44),put(bx,under,r.z,0,0,1,.44),put(bx,r.y-qb,r.z,0,.08,1,.86),put(ax,p.y-pb,p.z,0,.08,1,.86));
    quad(put(ax,p.y-pb,p.z,0,.62,.78,1.15),put(bx,r.y-qb,r.z,0,.62,.78,1.15),put(bx,r.y,r.z-qb*1.3,0,.86,.5,1.15),put(ax,p.y,p.z-pb*1.3,0,.86,.5,1.15));
    // the ends of the slab, where the next one lies deeper or further back
    for(const [x,o,s] of c===0&&c===n-1?[[ax,p,-1],[bx,r,1]]:c===0?[[ax,p,-1]]:c===n-1?[[bx,r,1]]:[]){const t=s<0?pb:qb;quad(put(x,o.y-.12,o.z,s,0,0,.5),put(x,o.y-.12,o.z-.5,s,0,0,.5),put(x,o.y,o.z-.5,s,0,0,.8),put(x,o.y,o.z-t*1.3,s,0,0,.9));}
   }
   // the tread, darker where the next step stands on it
   const back=Math.min(.13,Math.max(.02,(p.z-uz)*.35)),f0=p.z-pb*1.3,f1=r.z-qb*1.3,m0=Math.min(f0,uz+back),m1=Math.min(f1,vz+back),hide=last?0:.09;
   quad(put(ax,p.y,f0,0,1,0,1),put(bx,r.y,f1,0,1,0,1),put(bx,k?r.y:terrain.heightAt(bx,m1),m1,0,1,0,last?1:.92),put(ax,k?p.y:terrain.heightAt(ax,m0),m0,0,1,0,last?1:.92));
   quad(put(ax,k?p.y:terrain.heightAt(ax,m0),m0,0,1,0,last?1:.92),put(bx,k?r.y:terrain.heightAt(bx,m1),m1,0,1,0,last?1:.92),put(bx,k?r.y:terrain.heightAt(bx,vz),vz-hide,0,1,0,last?1:.44),put(ax,k?p.y:terrain.heightAt(ax,uz),uz-hide,0,1,0,last?1:.44));
  }
 });
 // the stones along both sides: low, each a little otherwise, a few broken down
 const stone=(side,za,zb,wide,high,seed)=>{
  const r=i=>noise(seed*1.7+i*3.3,seed*.9,i*2.1)-.5,X=z=>middle+side*(rim(side,z)+.10),A={x:X(za)+r(1)*.05,y:terrain.heightAt(X(za)-side*.35,za)},B={x:X(zb)+r(2)*.05,y:terrain.heightAt(X(zb)-side*.35,zb)},c=.045;
  // across from the inner to the outer side: height over the ramp, how far out
  const cut=[[-.45,0],[high-c,0],[high,c],[high,wide-c],[high-c,wide],[-.75,wide]],ring=(p,z,i)=>cut.map(([y,o],n)=>[p.x+side*(o+r(10+n+i)*.03),p.y+y+(y>0?r(20+n+i)*.05:0),z+r(30+n+i)*.03]);
  const f=ring(A,za,0),h=ring(B,zb,7),face=(pts,shade)=>{const [a,b,d]=pts,U=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],V=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];let n=[U[1]*V[2]-U[2]*V[1],U[2]*V[0]-U[0]*V[2],U[0]*V[1]-U[1]*V[0]];const l=Math.hypot(...n)||1;n=n.map(q=>q/l);const o=pts.map((p,i)=>put(p[0],p[1],p[2],n[0],n[1],n[2],shade[i]??1));for(let i=2;i<o.length;i++)I.push(o[0],o[i-1],o[i]);};
  for(let i=0;i<cut.length-1;i++){const s=[i===0?.45:1,i===0?.45:1,1,1],pts=side<0?[f[i],h[i],h[i+1],f[i+1]]:[h[i],f[i],f[i+1],h[i+1]];face(pts,s);}
  const cap=[...f],end=[...h].reverse();face(side<0?cap:cap.slice().reverse(),[.5,1,1,1,1,.5]);face(side<0?end:end.slice().reverse(),[.5,1,1,1,1,.5]);
 };
 for(const side of [-1,1]){
  let z=-1.15,n=side<0?3:41;stone(side,z+.36,z-.30,.60,.66,n);z-=.38;
  while(z>-12.1){n++;const long=Math.min(z+12.2,1.02+.42*noise(n*2.9,1.5,3)),broken=noise(n*4.7,2.2,8)>.68;if(long>.3)stone(side,z,z-long,.40,broken?.13:.30+.05*(noise(n*1.3,4,4)-.5),n);z-=long+.05;}
  stone(side,-12.24,-12.90,.60,.60,n+5);
 }
 // the engine wants the corners the other way round (rock.js layNets): clockwise from the open
 for(let i=0;i<I.length;i+=3){const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;if(nx*N[a]+ny*N[a+1]+nz*N[a+2]>0){const t=I[i+1];I[i+1]=I[i+2];I[i+2]=t;}}
 return {positions:P,normals:N,indices:I,shade:S};
}
