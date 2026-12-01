import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

// Stable across LOD, load order and placement transforms. These are the leaves of
// the house and tower fracture plans, followed by the two stages of a felled tree.
const paths=['0000','0001','001','010','0110','0111','1000','1001','101','110','1110','1111','00','01','10','11'];
export const TREE_DOWN=1,TREE_CLEAR=3;
export function pieceBit(path){const index=paths.indexOf(path);return index<0?0:1<<index;}
export const isStructure=kind=>kind==='house'||kind==='tower'||kind==='tree';

// Build a coarse column map once per painted model, during budgeted preparation.
// Sampling edges as well as triangle interiors preserves thin upright wall faces.
const N=8;
export function* supportColumns(piece,fallen){
 const vertices=[],rotation=Matrix.FromQuaternionToRef(fallen?piece.turn:identity,Matrix.Identity());
 const v=new Vector3();
 let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
 for(const mesh of piece.node.getChildMeshes()){
  const src=mesh.getVerticesData('position'),pos=new Float32Array(src.length);
  for(let i=0;i<src.length;i+=3){
   if(i%1536===0)yield;
   Vector3.FromArrayToRef(src,i,v);Vector3.TransformNormalToRef(v,rotation,v);if(fallen)v.scaleInPlace(piece.scale);
   v.toArray(pos,i);x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);z0=Math.min(z0,v.z);z1=Math.max(z1,v.z);
  }
  vertices.push([pos,mesh.getIndices()]);
 }
 const dx=Math.max(.02,(x1-x0)/N),dz=Math.max(.02,(z1-z0)/N);
 const low=new Float32Array(N*N).fill(Infinity),high=new Float32Array(N*N).fill(-Infinity);
 function mark(i,j,y){const k=j*N+i;low[k]=Math.min(low[k],y);high[k]=Math.max(high[k],y);}
 function cell(n){return Math.max(0,Math.min(N-1,Math.floor(n)));}
 for(const [p,indices] of vertices)for(let i=0;i<indices.length;i+=3){
  if(i%288===0)yield;
  const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
  const ax=(p[a]-x0)/dx,az=(p[a+2]-z0)/dz,bx=(p[b]-x0)/dx,bz=(p[b+2]-z0)/dz,cx=(p[c]-x0)/dx,cz=(p[c+2]-z0)/dz;
  const det=(bx-ax)*(cz-az)-(bz-az)*(cx-ax);
  for(let z=cell(Math.min(az,bz,cz));z<=cell(Math.max(az,bz,cz));z++)for(let x=cell(Math.min(ax,bx,cx));x<=cell(Math.max(ax,bx,cx));x++){
   const u=((x+.5-ax)*(cz-az)-(z+.5-az)*(cx-ax))/det,v=((bx-ax)*(z+.5-az)-(bz-az)*(x+.5-ax))/det;
   if(Math.abs(det)>1e-7&&u>=0&&v>=0&&u+v<=1)mark(x,z,p[a+1]+u*(p[b+1]-p[a+1])+v*(p[c+1]-p[a+1]));
  }
  for(let e=0;e<3;e++){
   const start=indices[i+e]*3,end=indices[i+(e+1)%3]*3;
   const sx=p[start],sz=p[start+2],vx=p[end]-sx,vz=p[end+2]-sz;
   const steps=Math.max(1,Math.ceil(Math.max(Math.abs(vx)/dx,Math.abs(vz)/dz)*2));
   for(let j=0;j<=steps;j++){const t=j/steps;mark(cell((sx+t*vx-x0)/dx),cell((sz+t*vz-z0)/dz),p[start+1]+t*(p[end+1]-p[start+1]));}
  }
 }
 return {dx,dz,x0,z0,low,high};
}
const identity=Quaternion.Identity();

export function structureBlocks(state,terrain){
 const boxes=[],m=state.root.getWorldMatrix().m,wx=Math.hypot(m[0],m[2]),wz=Math.hypot(m[8],m[10]),yaw=Math.atan2(-m[2],m[0]);
 const tree=state.descriptor.kind==='tree';
 for(const p of state.pieces){
  const fallen=tree||!!(state.mask&pieceBit(p.path));
  if(tree&&(state.mask===TREE_CLEAR||p.path!=='1'))continue;
  const cols=fallen?p.fallenColumns:p.standingColumns;if(!cols)continue;
  const anchor=fallen?p.end:p.pivot, {dx,dz,x0,z0,low,high}=cols;
  // Merge occupied runs; a broad slab usually needs one to eight boxes, not a collider per triangle.
  const rows=[];
  for(let j=0;j<N;j++){
   let run=null;
   for(let i=0;i<N;i++){
    const lx=anchor.x+x0+(i+.5)*dx,lz=anchor.z+z0+(j+.5)*dz;
    const x=m[12]+m[0]*lx+m[8]*lz,z=m[14]+m[2]*lx+m[10]*lz;
    const ground=terrain.heightAt(x,z),base=m[13]+m[5]*anchor.y;
    const top=base+m[5]*high[j*N+i]-ground,bottom=base+m[5]*low[j*N+i]-ground;
    if(!Number.isFinite(top)||top<.27||bottom>1.55){run=null;continue;}
    if(!run){run={i,j,last:i,end:j,top};rows.push(run);}else{run.last=i;run.top=Math.max(run.top,top);}
   }
  }
  const merged=[];
  for(const row of rows){const previous=merged.find(r=>r.i===row.i&&r.last===row.last&&r.end+1===row.j&&Math.abs(r.top-row.top)<.5);if(previous){previous.end=row.j;previous.top=Math.max(previous.top,row.top);}else merged.push(row);}
  for(const r of merged){
   const lx=anchor.x+x0+(r.i+r.last+1)*dx/2,lz=anchor.z+z0+(r.j+r.end+1)*dz/2;
   const halfWidth=wx*dx*(r.last-r.i+1)/2,halfDepth=wz*dz*(r.end-r.j+1)/2;
   boxes.push({id:'fragment:'+state.descriptor.id+':'+p.path+':'+r.j+':'+r.i,structureId:state.descriptor.id,standing:!fallen,
    source:'destruction-rubble',shape:'box',x:m[12]+m[0]*lx+m[8]*lz,z:m[14]+m[2]*lx+m[10]*lz,yaw,halfWidth,halfDepth,radius:Math.hypot(halfWidth,halfDepth),height:r.top});
  }
 }
 return boxes;
}

export function hitSections(state,point,radius){
 const local=new Vector3();
 Vector3.TransformCoordinatesFromFloatsToRef(point.x,point.y,point.z,state.root.getWorldMatrix().clone().invert(),local);
 const m=state.root.getWorldMatrix().m,sx=Math.hypot(m[0],m[2]),sy=Math.abs(m[5]),sz=Math.hypot(m[8],m[10]);
 let hit=0,nearest=0,distance=Infinity,supports=0,lost=0,all=0;
 for(const p of state.pieces){
  const bit=pieceBit(p.path);all|=bit;if(p.path[0]==='0')supports++;
  if(state.mask&bit)continue;
  const dx=Math.max(0,p.pivot.x+p.min.x-local.x,local.x-p.pivot.x-p.max.x)*sx;
  const dy=Math.max(0,p.pivot.y+p.min.y-local.y,local.y-p.pivot.y-p.max.y)*sy;
  const dz=Math.max(0,p.pivot.z+p.min.z-local.z,local.z-p.pivot.z-p.max.z)*sz;
  const d=dx*dx+dy*dy+dz*dz;
  if(d<distance){nearest=bit;distance=d;}
  if(radius>0&&d<=radius*radius)hit|=bit;
 }
 if(distance<=Math.max(.65,radius)**2)hit|=nearest;
 let mask=state.mask|hit;
 for(const p of state.pieces)if(p.path[0]==='0'&&(pieceBit(p.path)&mask))lost++;
 const complete=supports>0&&lost>=Math.ceil(supports*.6);
 return {mask:complete?all:mask,complete};
}
