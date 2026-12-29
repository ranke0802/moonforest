// thin.mjs dir : one pass after another over one net. dir/spec.json: {vertices, attributes, weights, extent, passes:[{lock:file, target, error, prune}]}; dir/P.f4 A.f4 F.u4 → F.u4 in place, dir/log.json
import {createRequire} from 'node:module';import fs from 'node:fs';
const R=createRequire('/home/claude/work/tools/node_modules/x.js'),{MeshoptSimplifier:M}=await import(R.resolve('meshoptimizer/simplifier'));await M.ready;
const d=process.argv[2]+'/',s=JSON.parse(fs.readFileSync(d+'spec.json')),rd=(f,T)=>{const b=fs.readFileSync(d+f);return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
const P=rd('P.f4',Float32Array),A=rd('A.f4',Float32Array);let F=rd('F.u4',Uint32Array);const log=[];
for(const p of s.passes){const L=rd(p.lock,Uint8Array),n=F.length/3,[G,e]=M.simplifyWithAttributes(F,P,3,A,s.attributes,s.weights,L,Math.min(F.length,Math.max(0,p.target)*3),p.error,['ErrorAbsolute','Sparse',...(p.prune?['Prune']:[]),...(p.flags??[])]);F=Uint32Array.from(G);log.push({name:p.name,from:n,to:F.length/3,error:e});}
fs.writeFileSync(d+'F.u4',Buffer.from(F.buffer,F.byteOffset,F.byteLength));fs.writeFileSync(d+'log.json',JSON.stringify(log));
