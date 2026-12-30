// harder.mjs FILE.glb|FILE.ktx2 [OUT] : the same pictures, packed harder. The encoder packs its KTX2 pictures with zstd's 6th step; here every size of every picture is unpacked and packed with the 22nd. Not a point of a
// picture changes (checked: what comes out unpacks to the same bytes); the browser unpacks it as before. Node 22.15 or newer.
import fs from 'node:fs';import {constants as Z,zstdCompressSync,zstdDecompressSync} from 'node:zlib';
const hard=raw=>zstdCompressSync(raw,{pledgedSrcSize:raw.length,params:{[Z.ZSTD_c_compressionLevel]:22,[Z.ZSTD_c_windowLog]:Math.min(23,Math.max(10,Math.ceil(Math.log2(raw.length+1)))),[Z.ZSTD_c_contentSizeFlag]:1,[Z.ZSTD_c_checksumFlag]:0}});
export function harderKtx2(data){
 const v=new DataView(data.buffer,data.byteOffset,data.byteLength);if(v.getUint32(44,true)!==2)return data;const n=Math.max(1,v.getUint32(40,true)),rows=[];let head=1e12;
 for(let i=0;i<n;i++){const o=80+i*24,at=Number(v.getBigUint64(o,true)),size=Number(v.getBigUint64(o+8,true)),raw=zstdDecompressSync(data.subarray(at,at+size));if(raw.length!==Number(v.getBigUint64(o+16,true)))throw new Error('ktx2: a size that is not what it says');const was=data.subarray(at,at+size),now=hard(raw);if(!zstdDecompressSync(now).equals(raw))throw new Error('ktx2: not the same');rows.push({o,at,data:now.length<was.length?now:Buffer.from(was)});head=Math.min(head,at);}
 // the smallest picture first, as before, one right behind the other (packed ones need no even places)
 const out=[Buffer.from(data.subarray(0,head))];let at=head;for(const r of [...rows].sort((a,b)=>a.at-b.at)){out[0].writeBigUInt64LE(BigInt(at),r.o);out[0].writeBigUInt64LE(BigInt(r.data.length),r.o+8);out.push(r.data);at+=r.data.length;}
 return Buffer.concat(out);
}
// make: what is done to a picture (its bytes, which view), quiet.mjs has another
export function harderGlb(glb,make=harderKtx2){
 const jl=glb.readUInt32LE(12),g=JSON.parse(glb.subarray(20,20+jl).toString()),bin=glb.subarray(28+jl,28+jl+glb.readUInt32LE(20+jl)),pictures=new Set((g.images??[]).map(i=>i.bufferView)),parts=[];let at=0;
 const put=b=>{const pad=(4-at%4)%4;if(pad){parts.push(Buffer.alloc(pad));at+=pad;}const o=at;parts.push(b);at+=b.length;return o;};
 g.bufferViews.forEach((view,i)=>{const e=view.extensions?.EXT_meshopt_compression,own=e??view;if((own.buffer??0)!==0)throw new Error('glb: more than one block');const b=bin.subarray(own.byteOffset??0,(own.byteOffset??0)+own.byteLength),n=pictures.has(i)?make(b,i):b;own.byteOffset=put(n);own.byteLength=n.length;});
 g.buffers[0].byteLength=at;const pad=(4-at%4)%4;if(pad)parts.push(Buffer.alloc(pad));let text=Buffer.from(JSON.stringify(g));text=Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,32)]);const body=Buffer.concat(parts),head=Buffer.alloc(20),mid=Buffer.alloc(8);
 head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(28+text.length+body.length,8);head.writeUInt32LE(text.length,12);head.writeUInt32LE(0x4e4f534a,16);mid.writeUInt32LE(body.length,0);mid.writeUInt32LE(0x004e4942,4);return Buffer.concat([head,text,mid,body]);
}
if(process.argv[1]?.endsWith('harder.mjs')){const [,,from,to=from]=process.argv,data=fs.readFileSync(from),out=/\.glb$/.test(from)?harderGlb(data):harderKtx2(data);fs.writeFileSync(to,out);console.log(from.split('/').at(-1),data.length,'->',out.length);}
