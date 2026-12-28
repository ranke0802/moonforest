// The village as it is drawn, as bare triangles (nearest level of each model), for tests that ask what is over somebody's head and how near a wall he is.
// The colliders are simpler than the models: a post, an eave or a low branch is only here.
import {readFileSync} from 'node:fs';
import {readRuntimeGltf} from './read-runtime-gltf.js';
import {worldsOf} from './joint-angles.js';
import {villageHeight} from '../../src/village-terrain.js';

const ASSETS=new URL('../../public/assets/',import.meta.url),list=name=>JSON.parse(readFileSync(new URL(name,ASSETS),'utf8')).assets;
const READ={5120:['getInt8',1,127],5121:['getUint8',1,255],5122:['getInt16',2,32767],5123:['getUint16',2,65535],5125:['getUint32',4,1],5126:['getFloat32',4,1]};
// The scene is right-handed (world.js): a model's own axes are the world's.
async function triangles(config){
 const gltf=JSON.parse(readFileSync(new URL(config.lods[0].model,ASSETS),'utf8')),read=await readRuntimeGltf(new URL(config.lods[0].model,ASSETS)),g=read.gltf??read.json??read.document??gltf,files=read.buffers??read.files;
 const bytes=i=>{const own=Array.isArray(files)?files[i]:files.get(g.buffers[i].uri);return own.data??own;};
 const accessor=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView],b=bytes(v.buffer),n={SCALAR:1,VEC3:3}[a.type],[get,size,full]=READ[a.componentType],stride=v.byteStride||size*n,data=new DataView(b.buffer,b.byteOffset,b.byteLength),out=new Float64Array(a.count*n);
  for(let k=0;k<a.count;k++)for(let c=0;c<n;c++)out[k*n+c]=data[get]((v.byteOffset||0)+(a.byteOffset||0)+k*stride+c*size,true)/(a.normalized?full:1);return out;};
 const nodes=g.nodes.map(n=>({t:n.translation??[0,0,0],r:n.rotation??[0,0,0,1],s:n.scale??[1,1,1],matrix:n.matrix,parent:-1,mesh:n.mesh}));g.nodes.forEach((n,i)=>{for(const c of n.children??[])nodes[c].parent=i;});
 const worlds=worldsOf(nodes),out=[];
 nodes.forEach((n,i)=>{if(n.mesh===undefined)return;const w=worlds[i];for(const p of g.meshes[n.mesh].primitives){const P=accessor(p.attributes.POSITION);for(const k of accessor(p.indices)){const x=P[k*3],y=P[k*3+1],z=P[k*3+2];out.push(w[0]*x+w[4]*y+w[8]*z+w[12],w[1]*x+w[5]*y+w[9]*z+w[13],w[2]*x+w[6]*y+w[10]*z+w[14]);}}});
 return Float64Array.from(out);
}
// As village-transform.js puts them up.
function place(p,config,t){
 let ground=villageHeight(p.x,p.z);if(p.kind==='wall'||p.kind==='fence'){const h=(p.length??p.footprint?.[0]??2)*.5,dx=Math.cos(p.yaw)*h,dz=-Math.sin(p.yaw)*h;ground=Math.min(ground,villageHeight(p.x+dx,p.z+dz),villageHeight(p.x-dx,p.z-dz));}
 const s=config.height/config.bounds[1]*p.scale,sx=p.length?p.length/config.bounds[0]:s,sz=p.depth?p.depth/config.bounds[2]:s,f=config.frontYawOffset??0,cf=Math.cos(f),sf=Math.sin(f),c=Math.cos(p.yaw),n=Math.sin(p.yaw),up=(p.elevation??ground)-(p.kind==='rock'||p.kind==='shrub'?.045:.025)+(p.yOffset??0),out=new Float64Array(t.length);
 for(let i=0;i<t.length;i+=3){const x=(t[i]*cf+t[i+2]*sf)*sx,z=(-t[i]*sf+t[i+2]*cf)*sz;out[i]=p.x+x*c+z*n;out[i+1]=up+t[i+1]*s;out[i+2]=p.z-x*n+z*c;}
 return out;
}
// How far a triangle, cut to the heights y0..y1, is from the upright line through (x,z).
function distance(t,x,z,y0,y1){
 let P=[[t[0],t[1],t[2]],[t[3],t[4],t[5]],[t[6],t[7],t[8]]];
 for(const [y,s] of [[y0,1],[y1,-1]]){const Q=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],da=(a[1]-y)*s,db=(b[1]-y)*s;if(da>=0)Q.push(a);if(da>=0!==db>=0){const k=da/(da-db);Q.push([a[0]+(b[0]-a[0])*k,y,a[2]+(b[2]-a[2])*k]);}}P=Q;if(!P.length)return Infinity;}
 let best=Infinity,inside=P.length>2,sign=0;
 for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],vx=b[0]-a[0],vz=b[2]-a[2],l=vx*vx+vz*vz,k=l?Math.max(0,Math.min(1,((x-a[0])*vx+(z-a[2])*vz)/l)):0;best=Math.min(best,Math.hypot(a[0]+vx*k-x,a[2]+vz*k-z));const c=vx*(z-a[2])-vz*(x-a[0]);if(Math.abs(c)<1e-12||sign&&Math.sign(c)!==sign)inside=false;else sign=Math.sign(c);}
 return inside?0:best;
}
// near: points; every placement within `reach` metres of one of them is read. Ground covers (flagstones, beds of herbs) are walked on.
export async function villageGeometry(placements,near,reach=9){
 const config={...list('village.json'),...list('village-works.json')},models=new Map(),cells=new Map(),all=[],owner=[];
 for(const p of placements){
  if(!config[p.asset]||p.asset==='flagstones'||p.asset==='garden-bed'||!near.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<reach))continue;
  if(!models.has(p.asset))models.set(p.asset,await triangles(config[p.asset]));const t=place(p,config[p.asset],models.get(p.asset));
  for(let i=0;i<t.length;i+=9){const n=all.length;all.push(t.subarray(i,i+9));owner.push(p.id);
   for(let a=Math.floor(Math.min(t[i],t[i+3],t[i+6]));a<=Math.floor(Math.max(t[i],t[i+3],t[i+6]));a++)for(let b=Math.floor(Math.min(t[i+2],t[i+5],t[i+8]));b<=Math.floor(Math.max(t[i+2],t[i+5],t[i+8]));b++){const key=a+','+b;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(n);}}
 }
 return {
  // The nearest solid thing between y0 and y1 metres over the ground: {d, id}.
  clearance(x,z,y0=.12,y1=1.95,far=1.2){
   const g=villageHeight(x,z);let d=far,id=null;for(let a=Math.floor(x-far);a<=Math.floor(x+far);a++)for(let b=Math.floor(z-far);b<=Math.floor(z+far);b++)for(const n of cells.get(a+','+b)??[]){const k=distance(all[n],x,z,g+y0,g+y1);if(k<d){d=k;id=owner[n];}}return {d,id};},
  // What a line from `up` metres over the ground meets first: {d, id}, or null within far metres.
  hit(x,up,z,dx,dy,dz,far=9){
   const oy=villageHeight(x,z)+up,seen=new Set();let best=far,id=null;
   for(let k=0;k<=far;k+=.25)for(const n of cells.get(Math.floor(x+dx*k)+','+Math.floor(z+dz*k))??[]){
    if(seen.has(n))continue;seen.add(n);const t=all[n],ax=t[3]-t[0],ay=t[4]-t[1],az=t[5]-t[2],bx=t[6]-t[0],by=t[7]-t[1],bz=t[8]-t[2],px=dy*bz-dz*by,py=dz*bx-dx*bz,pz=dx*by-dy*bx,det=ax*px+ay*py+az*pz;if(Math.abs(det)<1e-12)continue;
    const sx=x-t[0],sy=oy-t[1],sz=z-t[2],u=(sx*px+sy*py+sz*pz)/det;if(u<0||u>1)continue;const qx=sy*az-sz*ay,qy=sz*ax-sx*az,qz=sx*ay-sy*ax,v=(dx*qx+dy*qy+dz*qz)/det;if(v<0||u+v>1)continue;
    const d=(bx*qx+by*qy+bz*qz)/det;if(d>.001&&d<best){best=d;id=owner[n];}
   }
   return id?{d:best,id}:null;
  },
 };
}
