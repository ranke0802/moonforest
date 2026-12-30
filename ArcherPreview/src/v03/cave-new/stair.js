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
 const P=[],N=[],I=[],S=[],{x0,x1,z0,z1,foot,steps,riser,middle}=STAIR,g=fields().floor,COLS=30,w=(x1-x0)/COLS;
 const put=(x,y,z,nx,ny,nz,s)=>{P.push(x,y,z);N.push(nx,ny,nz);S.push(s);return P.length/3-1;},quad=(a,b,c,d)=>I.push(a,b,c,a,c,d);// corners counter-clockwise as seen from outside, turned below
 // where the ramp has climbed to the middle of each riser, in every column
 const lines=[];
 for(let j=0;j<=COLS;j++){
  const x=x0+j*w,cross=[z0];let z=z0;for(let k=1;k<=steps;k++){const level=foot+riser*(k-.5);while(z>z1+.02&&terrain.heightAt(x,z)<level)z-=.02;cross.push(z);}cross.push(z1);
  const worn=.032*Math.exp(-(((x-middle)/2.3)**2));
  lines.push({x,rim:at(g,x,-6),row:cross.map((c,k)=>{
   if(k===0||k>steps)return {z:c,y:k===0?terrain.heightAt(x,c):foot+riser*steps,chip:0};
   const chip=Math.max(0,noise(x*1.15+k*5.3,2.5,k*1.9)-.66)*.42,shift=(noise(x*.9,k*3.7,4.2)-.5)*.10+(noise(x*3.1,k*2.3,9)-.5)*.035;
   return {z:c+shift-chip*.55,y:foot+riser*k-worn*(k<steps?1:.4)+(noise(x*1.6,k*1.3,7)-.5)*.018,chip};})});
 }
 const seen=(x,z)=>at(g,x,z)<.5;
 for(let j=0;j<COLS;j++){
  const a=lines[j],b=lines[j+1];
  for(let k=0;k<=steps;k++){
   const p=a.row[k],q=b.row[k],u=a.row[k+1],v=b.row[k+1];if(!seen(a.x,p.z)&&!seen(b.x,q.z)&&!seen(a.x,u.z)&&!seen(b.x,v.z))continue;
   const e=k?.028:0,pb=e+p.chip,qb=e+q.chip;
   if(k){
    const below=a.row[k-1].y,under=b.row[k-1].y;
    quad(put(a.x,below,p.z,0,0,1,.50),put(b.x,under,q.z,0,0,1,.50),put(b.x,q.y-qb,q.z,0,.08,1,.92),put(a.x,p.y-pb,p.z,0,.08,1,.92));
    quad(put(a.x,p.y-pb,p.z,0,.62,.78,1.12),put(b.x,q.y-qb,q.z,0,.62,.78,1.12),put(b.x,q.y,q.z-qb*1.3,0,.86,.5,1.12),put(a.x,p.y,p.z-pb*1.3,0,.86,.5,1.12));
   }
   // the tread, darker where the next step stands on it
   const back=Math.min(.13,Math.max(.02,(p.z-u.z)*.35)),f0=p.z-pb*1.3,f1=q.z-qb*1.3,m0=Math.min(f0,u.z+back),m1=Math.min(f1,v.z+back),last=k===steps;
   const c0=put(a.x,p.y,f0,0,1,0,1),c1=put(b.x,q.y,f1,0,1,0,1),d0=put(a.x,p.y,m0,0,1,0,last?1:.92),d1=put(b.x,q.y,m1,0,1,0,last?1:.92);quad(c0,c1,d1,d0);
   const e0=put(a.x,p.y,u.z-.05*(last?0:1),0,1,0,last?1:.46),e1=put(b.x,q.y,v.z-.05*(last?0:1),0,1,0,last?1:.46);quad(d0,d1,e1,e0);
  }
 }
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
