// quiet.mjs FILE.glb [OUT] : a tenth less to fetch, and nothing that is ever drawn changes. Between the islands of a picture the paint goes on (pack.mjs fill()), half of a body's picture is such ground. What lies farther from
// every island than any look reaches (REACH points of the size that is looked at; the graphics card reads eight at most beside a slanting one) becomes one and the same block of four by four points: it packs to nothing.
// Blocks with paint in them and all within REACH stay bit for bit, in every size of the picture. After harder.mjs or before it (every size is packed anew, zstd's 22nd step). Node 22.15 or newer.
import fs from 'node:fs';import {constants as Z,zstdCompressSync,zstdDecompressSync} from 'node:zlib';import {MeshoptDecoder} from 'meshoptimizer';import {readGlb} from '../hero-way.mjs';import {harderGlb} from './harder.mjs';
export const REACH=24;
// the points of a picture (wide x high) that lie under a triangle or one beside it
function islands(uv,indices,w,h){const own=new Uint8Array(w*h),most=uv.some(v=>v>1.5)?65535:1;for(let t=0;t<indices.length;t+=3){const [a,b,c]=[0,1,2].map(k=>[uv[indices[t+k]*2]/most*w-.5,uv[indices[t+k]*2+1]/most*h-.5]),x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))-1),x1=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],c[0]))+1),y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))-1),y1=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],c[1]))+1),area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),s=area<0?-1:1,edge=[[a,b],[b,c],[c,a]].map(([p,q])=>{const dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy)||1;return [p[0],p[1],dx*s/l,dy*s/l];});
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){let inside=true;for(const [px,py,dx,dy] of edge)if(dx*(y-py)-dy*(x-px)<-1.2){inside=false;break;}if(inside)own[y*w+x]=1;}}return own;}
const half=(m,w,h)=>{const W=Math.max(1,w>>1),H=Math.max(1,h>>1),o=new Uint8Array(W*H);for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(m[y*w+x])o[Math.min(H-1,y>>1)*W+Math.min(W-1,x>>1)]=1;return [o,W,H];};
// which blocks of four by four are far from all of it (round the picture's edges too: it may be read across them)
function far(m,w,h){const bw=Math.ceil(w/4),bh=Math.ceil(h/4),R=REACH,W=w+2*R,sum=new Uint32Array((W+1)*(h+2*R+1));for(let y=0;y<h+2*R;y++){let row=0;const v=((y-R)%h+h)%h;for(let x=0;x<W;x++){row+=m[v*w+((x-R)%w+w)%w];sum[(y+1)*(W+1)+x+1]=sum[y*(W+1)+x+1]+row;}}
 const out=new Uint8Array(bw*bh);for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){const x0=x*4,y0=y*4,x1=Math.min(W,x0+4+2*R),y1=Math.min(h+2*R,y0+4+2*R);if(!(sum[y1*(W+1)+x1]-sum[y0*(W+1)+x1]-sum[y1*(W+1)+x0]+sum[y0*(W+1)+x0]))out[y*bw+x]=1;}return out;}
export function quietKtx2(data,uv,indices){
 const v=new DataView(data.buffer,data.byteOffset,data.byteLength);if(v.getUint32(44,true)!==2||data[v.getUint32(48,true)+12]!==166)return data;let w=v.getUint32(20,true),h=v.getUint32(24,true),m=islands(uv,indices,w,h);const n=Math.max(1,v.getUint32(40,true)),rows=[];let head=1e12,changed=0,all=0;
 for(let i=0;i<n;i++){const o=80+i*24,at=Number(v.getBigUint64(o,true)),raw=Buffer.from(zstdDecompressSync(data.subarray(at,at+Number(v.getBigUint64(o+8,true)))));if(i<6&&raw.length===Math.ceil(w/4)*Math.ceil(h/4)*16){const f=far(m,w,h),first=f.indexOf(1);if(first>=0){const one=Buffer.from(raw.subarray(first*16,first*16+16));for(let b=0;b<f.length;b++)if(f[b]){one.copy(raw,b*16);if(!i)changed++;}}if(!i)all=f.length;}
  rows.push({o,at,data:zstdCompressSync(raw,{pledgedSrcSize:raw.length,params:{[Z.ZSTD_c_compressionLevel]:22,[Z.ZSTD_c_windowLog]:Math.min(23,Math.max(10,Math.ceil(Math.log2(raw.length+1)))),[Z.ZSTD_c_contentSizeFlag]:1,[Z.ZSTD_c_checksumFlag]:0}})});head=Math.min(head,at);[m,w,h]=half(m,w,h);}
 const out=[Buffer.from(data.subarray(0,head))];let at=head;for(const r of [...rows].sort((a,b)=>a.at-b.at)){out[0].writeBigUInt64LE(BigInt(at),r.o);out[0].writeBigUInt64LE(BigInt(r.data.length),r.o+8);out.push(r.data);at+=r.data.length;}
 console.log('  far from all paint:',(changed/all*100).toFixed(1)+' % of the blocks,',data.length,'->',at);return Buffer.concat(out);
}
export async function quietGlb(glb){
 await MeshoptDecoder.ready;const D=readGlb(glb),g=D.gltf,of=new Map();for(const p of g.meshes.flatMap(m=>m.primitives)){const t=g.textures[g.materials[p.material].pbrMetallicRoughness.baseColorTexture.index];of.set(g.images[t.extensions?.KHR_texture_basisu?.source??t.source].bufferView,p);}
 return harderGlb(glb,(b,view)=>{const p=of.get(view);return p?quietKtx2(b,D.accessor(p.attributes.TEXCOORD_0),D.accessor(p.indices)):b;});
}
if(process.argv[1]?.endsWith('quiet.mjs')){const [,,from,to=from]=process.argv,data=fs.readFileSync(from),out=await quietGlb(data);fs.writeFileSync(to,out);console.log(from.split('/').at(-1),data.length,'->',out.length);}
