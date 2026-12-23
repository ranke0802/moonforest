import {MeshoptDecoder} from '/home/claude/ranke0802/moonforest/ArcherPreview/node_modules/meshoptimizer/meshopt_decoder.mjs';
import fs from 'fs';import path from 'path';
const [,,src,out]=process.argv;await MeshoptDecoder.ready;let j,bufs;
if(src.endsWith('.glb')){const b=fs.readFileSync(src),n=b.readUInt32LE(12);j=JSON.parse(b.subarray(20,20+n));bufs=j.buffers.map((x,i)=>i===0?b.subarray(28+n):null);}
else{j=JSON.parse(fs.readFileSync(src));bufs=j.buffers.map(x=>x.uri?fs.readFileSync(path.join(path.dirname(src),x.uri)):null);}
const parts=[];let off=0;
for(const v of j.bufferViews){const e=v.extensions?.EXT_meshopt_compression;let data;
 if(e){data=new Uint8Array(e.count*e.byteStride);MeshoptDecoder.decodeGltfBuffer(data,e.count,e.byteStride,new Uint8Array(bufs[e.buffer].subarray(e.byteOffset??0,(e.byteOffset??0)+e.byteLength)),e.mode,e.filter);}
 else data=bufs[v.buffer].subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);
 while(off%4){parts.push(Buffer.alloc(1));off++;}delete v.extensions;v.buffer=0;v.byteOffset=off;v.byteLength=data.length;parts.push(Buffer.from(data));off+=data.length;}
while(off%4){parts.push(Buffer.alloc(1));off++;}
j.buffers=[{byteLength:off}];delete j.textures;delete j.images;delete j.samplers;j.materials=j.materials?.map(m=>({name:m.name}));
j.extensionsUsed=(j.extensionsUsed??[]).filter(x=>x==='KHR_mesh_quantization');j.extensionsRequired=[...j.extensionsUsed];
let s=JSON.stringify(j);while(Buffer.byteLength(s)%4)s+=' ';const jb=Buffer.from(s),h=Buffer.alloc(20);h.writeUInt32LE(0x46546c67,0);h.writeUInt32LE(2,4);h.writeUInt32LE(28+jb.length+off,8);h.writeUInt32LE(jb.length,12);h.writeUInt32LE(0x4e4f534a,16);
const h2=Buffer.alloc(8);h2.writeUInt32LE(off,0);h2.writeUInt32LE(0x004e4942,4);fs.writeFileSync(out,Buffer.concat([h,jb,h2,...parts]));
