import {Matrix,Vector3} from '@babylonjs/core';

// Sample the actual upper surface of a settled fragment in its placement frame.
// One inscribed rectangle per fragment keeps forks, roof gaps and the centre aisle open.
const N=11, stepHeight=.32;
export function* rubbleFootprint(world,descriptor,piece,rootY){
 const tree=descriptor.kind==='tree';
 if(descriptor.kind==='stone'||(tree&&piece.path!=='1'))return null;
 const rotation=Matrix.FromQuaternionToRef(piece.turn,Matrix.Identity()),point=Vector3.Zero();
 const surfaces=[];
 let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
 for(const mesh of piece.node.getChildMeshes()){
  const original=mesh.getVerticesData('position'),indices=mesh.getIndices();
  const positions=new Float32Array(original.length);
  for(let i=0;i<original.length;i+=3){
   if(i%1536===0)yield;
   // The fallen trunk is solid. Foliage and branches remain passable.
   if(tree&&original[i+1]>piece.max.y*.44){positions[i]=NaN;continue;}
   Vector3.FromArrayToRef(original,i,point);Vector3.TransformNormalToRef(point,rotation,point);
   point.scaleInPlace(piece.scale).addInPlace(piece.end);
   point.toArray(positions,i);
   minX=Math.min(minX,point.x);maxX=Math.max(maxX,point.x);
   minZ=Math.min(minZ,point.z);maxZ=Math.max(maxZ,point.z);
  }
  surfaces.push({positions,indices});
 }
 const sx=(maxX-minX)/N,sz=(maxZ-minZ)/N;
 if(!(sx>0&&sz>0))return null;
 const samples=new Float32Array(N*N).fill(-Infinity);
 for(const {positions:p,indices} of surfaces)for(let k=0;k<indices.length;k+=3){
  if(k%768===0)yield;
  const a=indices[k]*3,b=indices[k+1]*3,c=indices[k+2]*3;
  const ax=p[a],az=p[a+2],bx=p[b],bz=p[b+2],cx=p[c],cz=p[c+2];
  const ux=bx-ax,uz=bz-az,vx=cx-ax,vz=cz-az,det=ux*vz-uz*vx;
  if(!Number.isFinite(det)||Math.abs(det)<1e-8)continue;
  const x0=Math.max(0,Math.floor((Math.min(ax,bx,cx)-minX)/sx)),x1=Math.min(N-1,Math.floor((Math.max(ax,bx,cx)-minX)/sx));
  const z0=Math.max(0,Math.floor((Math.min(az,bz,cz)-minZ)/sz)),z1=Math.min(N-1,Math.floor((Math.max(az,bz,cz)-minZ)/sz));
  for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
   const dx=minX+(i+.5)*sx-ax,dz=minZ+(j+.5)*sz-az;
   const u=(dx*vz-dz*vx)/det,v=(ux*dz-uz*dx)/det;
   if(u<0||v<0||u+v>1)continue;
   const idx=j*N+i,y=rootY+p[a+1]+u*(p[b+1]-p[a+1])+v*(p[c+1]-p[a+1]);
   samples[idx]=Math.max(samples[idx],y);
  }
 }
 const sin=Math.sin(descriptor.yaw),cos=Math.cos(descriptor.yaw);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=minX+(i+.5)*sx,z=minZ+(j+.5)*sz;
  const wx=descriptor.x+cos*x+sin*z,wz=descriptor.z-sin*x+cos*z;
  if((tree?z<.8:Math.abs(x)<1.04)||samples[j*N+i]<world.terrain.heightAt(wx,wz)+stepHeight)samples[j*N+i]=-Infinity;
 }
 // Pick the widest contiguous patch with consistent support. A sloping pile
 // then has a useful top for jumping, while empty bounding-box corners stay free.
 let best=null,bestArea=0;
 for(let top=0;top<N-1;top++){
  const lo=new Float32Array(N).fill(Infinity),hi=new Float32Array(N).fill(-Infinity);
  for(let bottom=top;bottom<N;bottom++){
   for(let i=0;i<N;i++){const y=samples[bottom*N+i];lo[i]=Math.min(lo[i],y);hi[i]=Math.max(hi[i],y);}
   if(bottom===top)continue;
   for(let left=0;left<N-1;left++){
    let low=Infinity,high=-Infinity;
    for(let right=left;right<N;right++){
     low=Math.min(low,lo[right]);high=Math.max(high,hi[right]);
     if(!Number.isFinite(low)||high-low>.65)break;
     const width=(right-left)*sx,depth=(bottom-top)*sz,area=width*depth;
     if(width<.2||depth<.2||area<=bestArea)continue;
     bestArea=area;best={left,right,top,bottom,low,high};
    }
   }
  }
 }
 if(!best||bestArea<.12)return null;
 const lx=minX+(best.left+best.right+1)*.5*sx,lz=minZ+(best.top+best.bottom+1)*.5*sz;
 const x=descriptor.x+cos*lx+sin*lz,z=descriptor.z-sin*lx+cos*lz;
 const y=samples[Math.round((best.top+best.bottom)/2)*N+Math.round((best.left+best.right)/2)];
 const halfWidth=(best.right-best.left)*.5*sx,halfDepth=(best.bottom-best.top)*.5*sz;
 return {id:'rubble:'+descriptor.id+':'+piece.path,placementId:descriptor.id,source:'destruction-rubble',
  shape:'box',x,z,yaw:descriptor.yaw,halfWidth,halfDepth,radius:Math.hypot(halfWidth,halfDepth),height:y-world.terrain.heightAt(x,z)};
}
