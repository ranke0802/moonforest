// Thins the fine net of a great rock (grow_rocks.py) to its degrees of fineness, each out of the one before, so that the outline stays. node thin_rocks.mjs in.bin out.bin triangles... (meshoptimizer, as everywhere in the build)
// in: uint32 corners, uint32 indices, float32 positions (3 a corner), float32 normals (3), uint32 indices. out: for every degree the same two numbers, positions and indices.
import {readFileSync,writeFileSync} from 'node:fs';
import {MeshoptSimplifier as S} from 'meshoptimizer';
await S.ready;const [,,from,to,...most]=process.argv,b=readFileSync(from),head=new Uint32Array(b.buffer,b.byteOffset,2),n=head[0],m=head[1];let at=b.byteOffset+8;
let p=new Float32Array(b.buffer.slice(at,at+n*12));at+=n*12;let q=new Float32Array(b.buffer.slice(at,at+n*12));at+=n*12;let i=new Uint32Array(b.buffer.slice(at,at+m*4));const out=[];
for(const count of most.map(Number)){
 // the slant of a face counts as much as its place: planes stay planes, edges stay where they are
 const [now,error]=S.simplifyWithUpdate(i,p,3,q,3,[.35,.35,.35],null,count*3,1,['Permissive']);i=i.slice(0,now);const seen=new Map(),P=[],Q=[],I=new Uint32Array(i.length);
 for(let k=0;k<i.length;k++){let v=seen.get(i[k]);if(v===undefined){v=P.length/3;seen.set(i[k],v);P.push(p[i[k]*3],p[i[k]*3+1],p[i[k]*3+2]);const l=Math.hypot(q[i[k]*3],q[i[k]*3+1],q[i[k]*3+2])||1;Q.push(q[i[k]*3]/l,q[i[k]*3+1]/l,q[i[k]*3+2]/l);}I[k]=v;}
 p=new Float32Array(P);q=new Float32Array(Q);i=I;out.push(new Uint8Array(new Uint32Array([p.length/3,i.length]).buffer),new Uint8Array(p.slice().buffer),new Uint8Array(i.slice().buffer));console.log(count,'->',i.length/3,'triangles,',p.length/3,'corners, off by',(error*S.getScale(p,3)*100).toFixed(0),'cm');
}
writeFileSync(to,Buffer.concat(out));
