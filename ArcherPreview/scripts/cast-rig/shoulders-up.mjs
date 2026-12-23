// Elena's shoulders (user 2026-12-23: "성녀 어깨가 너무 푹 쳐져있는거 같음. 이쁜 선에서 적당히 조율해줘"): from the hood to the hem the cape was a
// straight cone, so she seemed to have none. Everything round the shoulder joint goes 2.0 cm up and 1.8 cm out as one soft bump, cape, hood,
// sleeve and dress together, so nothing comes through anything; hem, neck, face and the bones stay. The braid goes along as a whole.
// node scripts/cast-rig/shoulders-up.mjs <in.glb> <out.glb>   Once only: after hero-way (or on a master before it).
import {readFileSync,writeFileSync} from 'node:fs';
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';
import {readGlb,rewriteGlb} from './hero-way.mjs';
export const SHOULDERS=Object.freeze({up:.020,out:.018,side:[.05,.125],above:[1.285,1.375],below:[1.10,1.235],braid:.7});
const soft=([a,b],x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
export const shoulderShare=(x,y,s=SHOULDERS)=>soft(s.side,Math.abs(x))*(1-soft(s.above,y))*soft(s.below,y);
// The middle of the braid (her right, x below 0) at each height.
function braidLine(P){const N=40,sum=new Float64Array(N),n=new Float64Array(N);for(let i=0;i<P.length;i+=3){if(P[i+1]>1.36||P[i]>-.01)continue;const k=Math.min(N-1,Math.max(0,Math.floor((P[i+1]-1.06)/.0075)));sum[k]+=P[i];n[k]++;}
 return y=>{let a=0,b=0;const k=(y-1.06)/.0075;for(let j=0;j<N;j++){const g=Math.exp(-((j+.5-k)**2)/18);a+=g*sum[j];b+=g*n[j];}return a/b;};}
export function raise(position,normal,head,s=SHOULDERS){
 const P=Float32Array.from(position),N=Int8Array.from(normal),line=head?braidLine(position):null,w=normal.length/(position.length/3);
 const at=(x,y)=>{const share=head?(x<-.01?shoulderShare(line(y),y,s)*s.braid:0):shoulderShare(x,y,s);return [x+Math.sign(x)*s.out*share,y+s.up*share];};
 let moved=0;for(let i=0,k=0;i<P.length;i+=3,k+=w){const x=position[i],y=position[i+1],[X,Y]=at(x,y);if(X===x&&Y===y)continue;P[i]=X;P[i+1]=Y;moved++;
  const h=1e-4,dx=at(x+h,y),dy=at(x,y+h),a=(dx[0]-X)/h,b=(dy[0]-X)/h,c=(dx[1]-Y)/h,d=(dy[1]-Y)/h,det=a*d-b*c,nx=(d*normal[k]-c*normal[k+1])/det,ny=(-b*normal[k]+a*normal[k+1])/det,nz=normal[k+2],l=127/Math.hypot(nx,ny,nz);
  N[k]=Math.round(nx*l);N[k+1]=Math.round(ny*l);N[k+2]=Math.round(nz*l);}
 return {position:P,normal:N,moved};
}
if(process.argv[1]?.endsWith('shoulders-up.mjs')){
 const [from,to]=process.argv.slice(2);await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
 const glb=readGlb(readFileSync(from)),raw=glb.accessor,instead=new Map(),geometry=new Map();glb.accessor=i=>instead.get(i)??raw(i);
 glb.gltf.meshes.forEach((mesh,m)=>mesh.primitives.forEach((p,k)=>{const position=raw(p.attributes.POSITION),r=raise(position,raw(p.attributes.NORMAL),/head/.test(glb.gltf.materials[p.material].name)),count=position.length/3;
  instead.set(p.attributes.POSITION,r.position);instead.set(p.attributes.NORMAL,r.normal);geometry.set(m+'/'+k,{indices:raw(p.indices),order:Uint32Array.from({length:count},(_,i)=>i),used:count});console.log(glb.gltf.materials[p.material].name,r.moved,'of',count);}));
 const out=rewriteGlb(glb,{geometry});writeFileSync(to,out);console.log(out.length);
}
