// The things of a map as the lens meets them (src/v03/lens-things.js), read from the shipped models: every placement by its own triangles, the leaves of the gate as far open as asked, the trees of
// the new look by their stem and crown. For the tests of talks, gathered scenes and told sets.
import {readFileSync,existsSync} from 'node:fs';
import {readRuntimeGltf} from './read-runtime-gltf.js';
import {worldsOf} from './joint-angles.js';
import {TreeViewSurface} from '../../src/tree-view-surface.js';
import {surfaceThing} from '../../src/v03/lens-things.js';
import {settlementPlacements} from '../../src/v03/settlement-scenery.js';
import * as SETTLED from '../../src/v03/settlement-scenery.js';
import {GATE_LEAVES} from '../../src/v03/village-works.js';
import {GATE_OPEN} from '../../src/v03/village-gate.js';
import {villageHeight} from '../../src/village-terrain.js';

const ASSETS=new URL('../../public/assets/',import.meta.url),list=name=>{const url=new URL(name,ASSETS);return existsSync(url)?JSON.parse(readFileSync(url,'utf8')).assets:{};};
const READ={5120:['getInt8',1,127],5121:['getUint8',1,255],5122:['getInt16',2,32767],5123:['getUint16',2,65535],5125:['getUint32',4,1],5126:['getFloat32',4,1]};
const LAID=new Set(['flagstones']);
// The nearest level of a model in its own metres: positions and indices of all its parts together.
async function model(config,level){
 const url=new URL(config.lods[level].model,ASSETS),raw=JSON.parse(readFileSync(url,'utf8')),read=await readRuntimeGltf(url),g=read.gltf??read.json??read.document??raw,files=read.buffers??read.files;
 const bytes=i=>{const own=Array.isArray(files)?files[i]:files.get(g.buffers[i].uri);return own.data??own;};
 const accessor=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView],b=bytes(v.buffer),n={SCALAR:1,VEC3:3}[a.type],[get,size,full]=READ[a.componentType],stride=v.byteStride||size*n,data=new DataView(b.buffer,b.byteOffset,b.byteLength),out=new Float64Array(a.count*n);
  for(let k=0;k<a.count;k++)for(let c=0;c<n;c++)out[k*n+c]=data[get]((v.byteOffset||0)+(a.byteOffset||0)+k*stride+c*size,true)/(a.normalized?full:1);return out;};
 const nodes=g.nodes.map(n=>({t:n.translation??[0,0,0],r:n.rotation??[0,0,0,1],s:n.scale??[1,1,1],matrix:n.matrix,parent:-1,mesh:n.mesh}));g.nodes.forEach((n,i)=>{for(const c of n.children??[])nodes[c].parent=i;});
 const worlds=worldsOf(nodes),P=[],I=[];
 nodes.forEach((n,i)=>{if(n.mesh===undefined)return;const w=worlds[i];for(const p of g.meshes[n.mesh].primitives){const at=accessor(p.attributes.POSITION),from=P.length/3;for(let k=0;k<at.length;k+=3){const x=at[k],y=at[k+1],z=at[k+2];P.push(w[0]*x+w[4]*y+w[8]*z+w[12],w[1]*x+w[5]*y+w[9]*z+w[13],w[2]*x+w[6]*y+w[10]*z+w[14]);}for(const k of accessor(p.indices))I.push(from+k);}});
 const positions=Float32Array.from(P),indices=Uint32Array.from(I),low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];for(let i=0;i<positions.length;i++){low[i%3]=Math.min(low[i%3],positions[i]);high[i%3]=Math.max(high[i%3],positions[i]);}
 return {surface:new TreeViewSurface({getVerticesData:()=>positions,getIndices:()=>indices}),low,high,positions,indices};
}
// From the world to a model: the other way round of village-transform.js.
function put(p,config,ground,yaw=p.yaw??0){
 const s=config.height/config.bounds[1]*(p.scale??1),sx=p.length?p.length/config.bounds[0]:s,sz=p.depth?p.depth/config.bounds[2]:s,f=config.frontYawOffset??0,a=yaw,cf=Math.cos(f),sf=Math.sin(f),c=Math.cos(a),n=Math.sin(a);
 let low=ground(p.x,p.z);if(p.kind==='wall'||p.kind==='fence'){const h=(p.length??p.footprint?.[0]??2)*.5,dx=Math.cos(yaw)*h,dz=-Math.sin(yaw)*h;low=Math.min(low,ground(p.x+dx,p.z+dz),ground(p.x-dx,p.z-dz));}
 const up=p.topElevation!==undefined?p.topElevation-config.height*(p.scale??1):(p.elevation??low)-(p.kind==='rock'||p.kind==='shrub'?.045:.025)+(p.yOffset??0);
 // x' = p.x + (x cf + z sf) sx c + (-x sf + z cf) sz n; z' = p.z - (x cf + z sf) sx n + (-x sf + z cf) sz c.
 const to=(x,y,z)=>{const X=(x*cf+z*sf)*sx,Z=(-x*sf+z*cf)*sz;return [p.x+X*c+Z*n,up+y*s,p.z-X*n+Z*c];};
 const m=new Float64Array(16);m[15]=1;const col=(k,wx,wy,wz)=>{const X=(wx*c-wz*n)/sx,Z=(wx*n+wz*c)/sz;m[k]=X*cf-Z*sf;m[k+1]=wy/s;m[k+2]=X*sf+Z*cf;};
 col(0,1,0,0);col(4,0,1,0);col(8,0,0,1);const X=(-p.x*c+p.z*n)/sx,Z=(-p.x*n-p.z*c)/sz;m[12]=X*cf-Z*sf;m[13]=-up/s;m[14]=X*sf+Z*cf;return {m,to};
}
const LISTS={village:['village.json','village-works.json'],'great-plains':['great-plains.json','village.json'],'monster-forest':['monster-forest.json','village.json'],'witch-cave':['witch-cave.json']};
const models=new Map();
/** at: points; every placement within `reach` metres of one of them is read. skip(p): this one is not a thing. Returns things(x, z, reach) → list, and leaves(open 0..1): how far the gate stands open. */
export async function sceneryOf(map,base,at,{reach=16,ground=villageHeight,skip=()=>false,trees=true}={}){
 const config={...Object.assign({},...LISTS[map].map(list)),...(SETTLED.forestCampAssets??{}),...(SETTLED.villageWorksAssets??{}),...Object.assign({},...LISTS[map].map(list))},rows=settlementPlacements(map,base),leaf=new Map(GATE_LEAVES.map((row,i)=>[row.id,i])),all=[],doors=[];
 for(const p of rows){
  const c=config[p.asset];if(!c?.lods?.length||LAID.has(p.asset)||p.kind==='ground-detail'||p.kind==='ground'||skip(p)||!trees&&p.kind==='tree'||!at.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<reach+(p.kind==='building'||p.kind==='landmark'?4:0)))continue;
  const key=p.asset;if(!models.has(key))models.set(key,model(c,0).catch(()=>null));const made=await models.get(key);if(!made)continue;
  const thing=yaw=>{const {m,to}=put(p,c,ground,yaw),box={minX:Infinity,minY:Infinity,minZ:Infinity,maxX:-Infinity,maxY:-Infinity,maxZ:-Infinity};
   for(let i=0;i<8;i++){const q=to(i&1?made.high[0]:made.low[0],i&2?made.high[1]:made.low[1],i&4?made.high[2]:made.low[2]);box.minX=Math.min(box.minX,q[0]);box.maxX=Math.max(box.maxX,q[0]);box.minY=Math.min(box.minY,q[1]);box.maxY=Math.max(box.maxY,q[1]);box.minZ=Math.min(box.minZ,q[2]);box.maxZ=Math.max(box.maxZ,q[2]);}
   return Object.assign(surfaceThing(p.id,box,[{m,surface:made.surface}]),{asset:p.asset,kind:p.kind,placement:p,to,model:made});};
  if(leaf.has(p.id))doors[leaf.get(p.id)]=open=>thing((leaf.get(p.id)?Math.PI:0)+(leaf.get(p.id)?-1:1)*GATE_OPEN*open);else all.push(thing());
 }
 let shut=null,open=1;const set=v=>{open=v;shut=doors.map(make=>make(open));};set(1);
 return {all,get list(){return [...all,...shut];},leaves:set,things(x,z,r=9){return [...all,...shut].filter(o=>x>o.minX-r&&x<o.maxX+r&&z>o.minZ-r&&z<o.maxZ+r);}};
}
