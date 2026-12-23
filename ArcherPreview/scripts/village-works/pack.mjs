// node pack.mjs CLEAN_DIR : the cleaned buildings (clean.py) through the village's own asset path: three LODs by index simplification that
// keeps the vertices (as pack-village-lods.mjs), ETC1S KTX2 with mipmaps in three sizes, lossless Meshopt buffers, content-hash names,
// and one side list public/assets/village-works.json that village-streamed-environment.js adds to the village's.
// Needs sharp and ktx2-encoder (as scripts/wagon/pack.mjs does): run a copy beside them with GAME=<ArcherPreview>.
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';import {existsSync} from 'node:fs';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import sharp from 'sharp';import {encodeToKTX2} from 'ktx2-encoder';import {MeshoptSimplifier,MeshoptEncoder} from 'meshoptimizer';
const game=resolve(process.env.GAME??resolve(import.meta.dirname,'../..')),load=p=>import(pathToFileURL(resolve(game,p)).href);
const {compressMeshopt}=await load('scripts/meshopt-lossless.js'),{hash}=await load('scripts/resource-pack.js');
const assets=resolve(game,'public/assets'),content=resolve(assets,'content'),dir=resolve(process.argv[2]),only=process.argv.slice(3);
// [name, category, texture of LOD 0, triangles of LOD 0/1/2]
const PLAN={
 gatehouse:['성문','building',2048,[7600,3600,1500]],'gate-leaf':['성문 문짝','defense',1024,[700,420,120]],palisade:['통나무 목책','defense',1024,[1300,620,240]],spikes:['뾰족말뚝','defense',512,[900,420,150]],
 clinic:['치료소','building',2048,[7800,3600,1500]],ward:['병동','building',2048,[5600,2900,1200]],apothecary:['약 짓는 작업대','prop',1024,[4800,2200,800]],flagstones:['판석','ground',512,[420,260,120]],smithy:['대장간','building',2048,[8000,3800,1600]],
 training:['훈련장 막사','building',1024,[5600,2700,1100]],'training-dummy':['훈련용 허수아비','prop',512,[1500,700,300]],'bell-tower':['종탑','tower',1024,[4600,2300,1000]],
};
await Promise.all([MeshoptSimplifier.ready,MeshoptEncoder.ready]);await mkdir(content,{recursive:true});
const log=console.log,quiet=async f=>{console.log=()=>{};try{return await f();}finally{console.log=log;}};
function glb(d){const n=d.readUInt32LE(12),j=JSON.parse(d.subarray(20,20+n)),b=d.subarray(28+n),v=i=>{const w=j.bufferViews[i];return b.subarray(w.byteOffset,w.byteOffset+w.byteLength);},f=(i,T)=>{const s=v(j.accessors[i].bufferView);return new T(s.buffer.slice(s.byteOffset,s.byteOffset+s.byteLength));};return {P:f(0,Float32Array),N:f(1,Float32Array),U:f(2,Float32Array),I:f(3,Uint32Array),png:Buffer.from(v(j.images[0].bufferView))};}
function reduce({P,N,U,I},triangles){
 const n=P.length/3,A=new Float32Array(n*5);for(let i=0;i<n;i++){A.set(U.subarray(i*2,i*2+2),i*5);A.set(N.subarray(i*3,i*3+3),i*5+2);}
 let index=I;if(I.length/3>triangles)for(const error of [.004,.01,.02,.04,.08,.16]){[index]=MeshoptSimplifier.simplifyWithAttributes(I,P,3,A,5,[1.2,1.2,.35,.35,.35],null,triangles*3,error,['LockBorder'].slice(1));if(index.length/3<=triangles*1.04)break;}
 index=new Uint32Array(index);const [remap,count]=MeshoptEncoder.reorderMesh(index,true,true),pick=(s,w)=>{const o=new Float32Array(count*w);for(let i=0;i<n;i++)if(remap[i]!==0xffffffff)for(let k=0;k<w;k++)o[remap[i]*w+k]=s[i*w+k];return o;};
 return {P:pick(P,3),N:pick(N,3),U:pick(U,2),I:count<65536?new Uint16Array(index):index};
}
async function texture(png,size){
 const {data,info}=await sharp(png).resize(size,size,{kernel:'lanczos3'}).removeAlpha().raw().ensureAlpha().toBuffer({resolveWithObject:true});
 const ktx=Buffer.from(await quiet(()=>encodeToKTX2(new Uint8Array(data),{isUASTC:false,qualityLevel:200,compressionLevel:2,generateMipmap:true,isPerceptual:true,isSetKTX2SRGBTransferFunc:true,imageDecoder:async()=>({width:info.width,height:info.height,data:new Uint8Array(data)})})));
 return {name:hash(ktx)+'.ktx2',data:ktx,size};
}
async function model(name,m,t){
 const raw=[m.P,m.N,m.U,m.I].map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)),views=[];let at=0;const parts=[];for(const [i,b] of raw.entries()){views.push({buffer:0,byteOffset:at,byteLength:b.length,target:i<3?34962:34963});const pad=(4-b.length%4)%4;parts.push(b,Buffer.alloc(pad));at+=b.length+pad;}
 const lo=[9e9,9e9,9e9],hi=[-9e9,-9e9,-9e9];for(let i=0;i<m.P.length;i++){lo[i%3]=Math.min(lo[i%3],m.P[i]);hi[i%3]=Math.max(hi[i%3],m.P[i]);}
 const count=m.P.length/3,g={asset:{version:'2.0',generator:'MoonForest village-works'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:name+'_mesh0'}],materials:[{name,pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1}}],
  meshes:[{name,primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2},indices:3,material:0}]}],textures:[{sampler:0,extensions:{KHR_texture_basisu:{source:0}}}],images:[{mimeType:'image/ktx2',name:'base-color',uri:t.name}],samplers:[{magFilter:9729,minFilter:9987}],
  accessors:[{bufferView:0,componentType:5126,count,type:'VEC3',min:lo,max:hi},{bufferView:1,componentType:5126,count,type:'VEC3'},{bufferView:2,componentType:5126,count,type:'VEC2'},{bufferView:3,componentType:m.I instanceof Uint16Array?5123:5125,count:m.I.length,type:'SCALAR'}],
  bufferViews:views,buffers:[{uri:'raw.bin',byteLength:at}],extensionsUsed:['KHR_texture_basisu'],extensionsRequired:['KHR_texture_basisu']};
 const packed=await compressMeshopt(g,new Map([['raw.bin',{data:Buffer.concat(parts)}],[t.name,{data:t.data}]]));let bytes=0;
 for(const [file,{data}] of packed.files){bytes+=data.length;const to=resolve(content,file);if(!existsSync(to))await writeFile(to,data);}
 return {model:'./content/'+packed.model,resources:[...packed.files.keys()].map(f=>'./content/'+f),triangles:m.I.length/3,textureSize:t.size,normalMap:false,bytes};
}
const list=resolve(assets,'village-works.json'),out=existsSync(list)?JSON.parse(await readFile(list,'utf8')):{version:1,assets:{}};
for(const [id,[name,category,size,triangles]] of Object.entries(PLAN)){
 if(only.length&&!only.includes(id))continue;const src=glb(await readFile(resolve(dir,id+'.glb'))),tex=[];for(const k of [1,2,4])tex.push(await texture(src.png,size/k));
 const shapes=triangles.map(t=>reduce(src,t)),lods=[];for(let i=0;i<3;i++)lods.push({level:i,...await model(id+'_lod'+i,shapes[i],tex[i])});
 const mobileNear={level:0,...await model(id+'_lod0',shapes[0],tex[1])},lo=[9e9,9e9,9e9],hi=[-9e9,-9e9,-9e9];for(let i=0;i<shapes[0].P.length;i++){lo[i%3]=Math.min(lo[i%3],shapes[0].P[i]);hi[i%3]=Math.max(hi[i%3],shapes[0].P[i]);}
 const bounds=hi.map((v,i)=>+(v-lo[i]).toFixed(4));out.assets[id]={name,category,height:bounds[1],bounds,origin:'bottom-center',frontYawOffset:0,geometryLod:true,lods,mobileNear};
 log(id,lods.map(l=>`${l.triangles}t/${l.textureSize}px/${(l.bytes/1024).toFixed(0)}KB`).join('  '),'phone near',(mobileNear.bytes/1024).toFixed(0)+'KB',bounds.join('x'));
}
out.resources=[...new Set(Object.values(out.assets).flatMap(a=>[...a.lods,a.mobileNear].flatMap(l=>l.resources)))].sort();
await writeFile(list,JSON.stringify(out,null,1)+'\n');
// The list of sizes the loading bar counts with (prepare-download-bundles.mjs writes the same).
const sizes=resolve(assets,'resource-sizes.json'),known=JSON.parse(await readFile(sizes,'utf8'));for(const r of out.resources)known.files[r.split('/').pop()]=(await stat(resolve(assets,r))).size;
known.files=Object.fromEntries(Object.entries(known.files).sort(([a],[b])=>a<b?-1:1));await writeFile(sizes,JSON.stringify(known)+'\n');log('files',out.resources.length);
