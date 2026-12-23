// exterior.mjs CLEAN_DIR : the village as the great plains see it, with the new wall (0.4, user 2026-12-24).
// The accepted shell (great-plains.json village-approach: every house in one mesh, one picture) keeps its houses, ground and picture;
// only the faces of the old low walls and of the watchtower that is gone are taken out. The palisade stands there instead as
// instances of one section, 'palisade-vista': the village's own section cut down further, with its smallest picture.
// Writes public/assets/village-exterior-works.json. Run where pack.mjs runs (it needs meshoptimizer only).
import {readFile,writeFile,stat} from 'node:fs/promises';import {existsSync} from 'node:fs';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer';
const game=resolve(process.env.GAME),load=path=>import(pathToFileURL(resolve(game,path)));
const {compressMeshopt}=await load('scripts/meshopt-lossless.js'),{VILLAGE_PLACEMENTS}=await load('src/village-layout.js'),{PALISADE_RING}=await load('src/v03/village-works.js');
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready,MeshoptSimplifier.ready]);
const assets=resolve(game,'public/assets'),content=resolve(assets,'content'),json=async p=>JSON.parse(await readFile(resolve(assets,p),'utf8'));
const plains=await json('great-plains.json'),mobile=await json('v03-mobile-village-exterior.json'),works=await json('village-works.json'),shell=plains.assets['village-approach'];
const compact=({P,N,U},keep)=>{
 const index=new Uint32Array(keep),[remap,count]=MeshoptEncoder.reorderMesh(index,true,true),pick=(s,w)=>{const o=new Float32Array(count*w);for(let i=0;i<P.length/3;i++)if(remap[i]!==0xffffffff)for(let k=0;k<w;k++)o[remap[i]*w+k]=s[i*w+k];return o;};
 return {P:pick(P,3),N:pick(N,3),U:pick(U,2),I:count<65536?new Uint16Array(index):index};
};
async function model(name,m,picture,textureSize,doubleSided){
 const raw=[m.P,m.N,m.U,m.I].map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)),views=[],parts=[];let at=0;for(const [i,b] of raw.entries()){views.push({buffer:0,byteOffset:at,byteLength:b.length,target:i<3?34962:34963});const pad=(4-b.length%4)%4;parts.push(b,Buffer.alloc(pad));at+=b.length+pad;}
 const lo=[9e9,9e9,9e9],hi=[-9e9,-9e9,-9e9];for(let i=0;i<m.P.length;i++){lo[i%3]=Math.min(lo[i%3],m.P[i]);hi[i%3]=Math.max(hi[i%3],m.P[i]);}
 const count=m.P.length/3,g={asset:{version:'2.0',generator:'MoonForest village-works'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:name+'_mesh0'}],materials:[{name,...(doubleSided?{doubleSided}:null),pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1}}],
  meshes:[{name,primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2},indices:3,material:0}]}],textures:[{sampler:0,extensions:{KHR_texture_basisu:{source:0}}}],images:[{mimeType:'image/ktx2',name:'base-color',uri:picture}],samplers:[{magFilter:9729,minFilter:9987}],
  accessors:[{bufferView:0,componentType:5126,count,type:'VEC3',min:lo,max:hi},{bufferView:1,componentType:5126,count,type:'VEC3'},{bufferView:2,componentType:5126,count,type:'VEC2'},{bufferView:3,componentType:m.I instanceof Uint16Array?5123:5125,count:m.I.length,type:'SCALAR'}],
  bufferViews:views,buffers:[{uri:'raw.bin',byteLength:at}],extensionsUsed:['KHR_texture_basisu'],extensionsRequired:['KHR_texture_basisu']};
 const packed=await compressMeshopt(g,new Map([['raw.bin',{data:Buffer.concat(parts)}],[picture,{data:await readFile(resolve(content,picture))}]]));let bytes=0;
 for(const [file,{data}] of packed.files){bytes+=data.length;const to=resolve(content,file);if(!existsSync(to))await writeFile(to,data);}
 return {model:'./content/'+packed.model,resources:[...packed.files.keys()].map(f=>'./content/'+f),triangles:m.I.length/3,textureSize,normalMap:false,bytes};
}
const same=level=>({lods:[0,1,2].map(i=>({level:i,...level})),mobileNear:{level:0,...level}});

// ----- the shell without its walls -----
const file=resolve(assets,shell.lods[0].model),g=JSON.parse(await readFile(file,'utf8')),bin=await readFile(resolve(content,g.buffers[0].uri));
const view=i=>{const e=g.bufferViews[i].extensions.EXT_meshopt_compression,o=new Uint8Array(e.count*e.byteStride);MeshoptDecoder.decodeGltfBuffer(o,e.count,e.byteStride,bin.subarray(e.byteOffset,e.byteOffset+e.byteLength),e.mode,e.filter);return o.buffer;};
const all={P:new Float32Array(view(0)),N:new Float32Array(view(1)),U:new Float32Array(view(2))},I=new Uint32Array(view(3));
const walls=VILLAGE_PLACEMENTS.filter(p=>p.kind==='wall').map(p=>{const h=(p.length??4)/2,c=Math.cos(p.yaw)*h,s=-Math.sin(p.yaw)*h;return [p.x-c,p.z-s,2*c,2*s];}),tower=VILLAGE_PLACEMENTS.find(p=>p.id==='watchtower-27');
const REACH=.62,TALL=3.5,TOWER=2.5,FLOOR=.22,NEEDLE=14; // one stray face of the shell stands 23 m high
const mark=new Uint8Array(all.P.length/3);for(let i=0;i<mark.length;i++){
 const x=all.P[i*3],y=all.P[i*3+1],z=all.P[i*3+2];if(Math.abs(x-tower.x)<TOWER&&Math.abs(z-tower.z)<TOWER){mark[i]=2;continue;}
 if(y<TALL&&walls.some(([ax,az,dx,dz])=>{const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));return Math.hypot(x-ax-dx*t,z-az-dz*t)<REACH;}))mark[i]=1;
}
const keep=[];for(let i=0;i<I.length;i+=3){const t=[I[i],I[i+1],I[i+2]];if(t.every(v=>mark[v])&&t.some(v=>all.P[v*3+1]>FLOOR)||t.some(v=>all.P[v*3+1]>NEEDLE))continue;keep.push(...t);}
const picture=mobile.level.resources.find(r=>r.endsWith('.ktx2')).split('/').pop();
const {approvedVillageExterior,...plain}=shell,out={version:1,assets:{'village-approach':{...plain,approvedVillageExterior:{revision:approvedVillageExterior.revision,assetId:approvedVillageExterior.assetId},...same(await model('village-approach-works',compact(all,keep),picture,mobile.level.textureSize,true))}}};
console.log('shell',I.length/3,'->',keep.length/3);

// ----- one section for the ring -----
const far=works.assets.palisade.lods[2],d=await readFile(resolve(process.argv[2],'palisade.glb')),n=d.readUInt32LE(12),j=JSON.parse(d.subarray(20,20+n)),b=d.subarray(28+n),buf=(i,T)=>{const w=j.bufferViews[j.accessors[i].bufferView],s=b.subarray(w.byteOffset,w.byteOffset+w.byteLength);return new T(s.buffer.slice(s.byteOffset,s.byteOffset+s.byteLength));};
const src={P:buf(0,Float32Array),N:buf(1,Float32Array),U:buf(2,Float32Array)},all3=buf(3,Uint32Array);
const target=Number(process.env.SECTION??360)*3,[cut,error]=MeshoptSimplifier.simplifySloppy(all3,src.P,3,null,target,.2);
const {lods,mobileNear,...section}=works.assets.palisade,ktx=far.resources.find(r=>r.endsWith('.ktx2')).split('/').pop();
out.assets['palisade-vista']={...section,category:'background',...same(await model('palisade-vista',compact(src,cut),ktx,far.textureSize,false))};
console.log('section',all3.length/3,'->',cut.length/3,'error',error.toFixed(3),'ring',PALISADE_RING.length,'sections');
out.resources=[...new Set(Object.values(out.assets).flatMap(a=>a.lods.flatMap(l=>l.resources)))].sort();
await writeFile(resolve(assets,'village-exterior-works.json'),JSON.stringify(out,null,1)+'\n');
const sizes=resolve(assets,'resource-sizes.json'),known=JSON.parse(await readFile(sizes,'utf8'));for(const r of out.resources)known.files[r.split('/').pop()]=(await stat(resolve(assets,r))).size;
known.files=Object.fromEntries(Object.entries(known.files).sort(([a],[b])=>a<b?-1:1));await writeFile(sizes,JSON.stringify(known)+'\n');
for(const [id,a] of Object.entries(out.assets))console.log(id,a.lods[0].triangles,a.lods[0].textureSize,(a.lods[0].bytes/1024).toFixed(0)+'KB');
