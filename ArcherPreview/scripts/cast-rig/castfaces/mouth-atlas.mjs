// mouth-atlas.mjs old.ktx2 new.png rects.json out.ktx2 : a sheet whose mouths are drawn anew (softmouth.py), packed. Everything that is not a mouth keeps its very blocks (4 by 4 points, 16 bytes
// each) of the old picture, in every smaller picture too as far as no mouth reaches in: packed once more, eyes and lids would lose a little each time, and Vivian's face at rest lies on her sheet.
import {execFileSync} from 'node:child_process';import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';import {zstdCompressSync,zstdDecompressSync} from 'node:zlib';import {fileURLToPath} from 'node:url';import path from 'node:path';
const [,,from,png,list,to]=process.argv,tool=path.join(process.env.PACK||path.dirname(fileURLToPath(import.meta.url))+'/..','face-atlas.mjs');
export function read(file){
 const b=readFileSync(file),count=b.readUInt32LE(40),levels=[];if(b.readUInt32LE(44)!==2)throw new Error('not zstd: '+file);
 for(let i=0;i<count;i++){const at=80+i*24,offset=Number(b.readBigUInt64LE(at)),size=Number(b.readBigUInt64LE(at+8));levels.push({offset,bytes:zstdDecompressSync(b.subarray(offset,offset+size))});}
 return {b,width:b.readUInt32LE(20),height:b.readUInt32LE(24),levels};
}
const temp=to+'.fresh';execFileSync(process.execPath,[tool,png,temp],{stdio:'ignore',cwd:path.dirname(tool)});
const old=read(from),next=read(temp),{rects}=JSON.parse(readFileSync(list));unlinkSync(temp);if(old.width!==next.width)throw new Error('another width');
let kept=0,all=0;const across=(size,l)=>Math.max(1,Math.ceil(Math.max(1,size>>l)/4));
next.levels.forEach((level,l)=>{
 const was=old.levels[l];if(!was)return;const w=across(next.width,l),h=across(next.height,l),oh=across(old.height,l),span=4<<l,near=l?6<<l:0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const x0=x*span-near,y0=y*span-near,x1=(x+1)*span+near,y1=(y+1)*span+near,own=y<oh&&y1<=old.height&&!rects.some(([a,b,c,d])=>x0<a+c&&x1>a&&y0<b+d&&y1>b);
  if(!l)all++;if(own){was.bytes.copy(level.bytes,(y*w+x)*16,(y*w+x)*16,(y*w+x)*16+16);if(!l)kept++;}
 }
});
const first=Math.min(...next.levels.map(l=>l.offset)),head=Buffer.from(next.b.subarray(0,first)),parts=[head];let at=first;
for(let i=next.levels.length-1;i>=0;i--){const packed=zstdCompressSync(next.levels[i].bytes,{params:{100:19}});head.writeBigUInt64LE(BigInt(at),80+i*24);head.writeBigUInt64LE(BigInt(packed.length),88+i*24);head.writeBigUInt64LE(BigInt(next.levels[i].bytes.length),96+i*24);parts.push(packed);at+=packed.length;}
writeFileSync(to,Buffer.concat(parts));console.log(path.basename(to),next.width+'x'+next.height,at,'bytes,',kept,'of',all,'blocks as they were');
