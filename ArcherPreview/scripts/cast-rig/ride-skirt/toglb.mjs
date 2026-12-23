// toglb.mjs IN.glb DIR OUT.glb : the finer skirt (DIR/f-*.bin) in place of the body's geometry
import {readFileSync,writeFileSync} from 'node:fs';const R='/home/claude/ranke0802/moonforest/ArcherPreview/';
const {MeshoptDecoder,MeshoptEncoder}=await import(R+'node_modules/meshoptimizer/index.js'),{readGlb,rewriteGlb}=await import(R+'scripts/cast-rig/hero-way.mjs');await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
const [from,dir,to]=process.argv.slice(2),glb=readGlb(readFileSync(from)),raw=glb.accessor,instead=new Map();glb.accessor=i=>instead.get(i)??raw(i);
const bin=(n,T)=>{const b=readFileSync(`${dir}/f-${n}.bin`);return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));},p=glb.gltf.meshes[0].primitives[1],a=p.attributes;
const pos=bin('P',Float32Array),n=pos.length/3,nw=raw(a.NORMAL).length/(raw(a.POSITION).length/3);const N3=bin('N',Int8Array),N=new Int8Array(n*nw);for(let i=0;i<n;i++)for(let k=0;k<3;k++)N[i*nw+k]=N3[i*3+k];
const uvT=raw(a.TEXCOORD_0).constructor,uv=bin('UV',Uint16Array);if(uvT!==Uint16Array)throw new Error('uv '+uvT.name);
for(const [k,v] of [['POSITION',pos],['NORMAL',N],['TEXCOORD_0',uv],['JOINTS_0',bin('J',Uint8Array)],['WEIGHTS_0',bin('W',Uint8Array)]])instead.set(a[k],v);
const geometry=new Map([['0/1',{indices:bin('I',Uint32Array),order:Uint32Array.from({length:n},(_,i)=>i),used:n}]]);
const out=rewriteGlb(glb,{geometry});writeFileSync(to,out);const b=readGlb(readFileSync(to)),q=b.gltf.meshes[0].primitives[1],P=b.accessor(q.attributes.POSITION);let off=0;for(let i=0;i<P.length;i++)off=Math.max(off,Math.abs(P[i]-pos[i]));
console.log('corners',P.length/3,'triangles',b.accessor(q.indices).length/3,'off',off,'bytes',readFileSync(from).length,'->',out.length);
