import {createRequire} from 'node:module';import fs from 'node:fs';
const R='/home/claude/ranke0802/moonforest/ArcherPreview/';const require=createRequire(R+'package.json');
const {MeshoptDecoder:D,MeshoptSimplifier:M}=await import(require.resolve('meshoptimizer'));await D.ready;await M.ready;M.useExperimentalFeatures=true;
const b=fs.readFileSync(R+'src/v03/models/cherry.glb'),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(28+n);
const view=i=>{const v=g.bufferViews[i],e=v.extensions?.EXT_meshopt_compression;const o=new Uint8Array(v.byteLength);D.decodeGltfBuffer(o,e.count,e.byteStride,bin.subarray(e.byteOffset??0,(e.byteOffset??0)+e.byteLength),e.mode,e.filter);return o;};
const acc=i=>{const a=g.accessors[i],o=view(a.bufferView),c={SCALAR:1,VEC3:3}[a.type],T={5123:Uint16Array,5126:Float32Array}[a.componentType];return new T(o.buffer.slice(a.byteOffset??0,(a.byteOffset??0)+a.count*c*T.BYTES_PER_ELEMENT));};
const p=g.meshes[2].primitives[0],V=acc(p.attributes.POSITION),I=acc(p.indices);
// weld by place
const key=new Map(),W=[],map=[];for(let i=0;i<V.length/3;i++){const k=[0,1,2].map(j=>Math.round(V[i*3+j]*500)).join();let q=key.get(k);if(q===undefined){q=W.length/3;key.set(k,q);W.push(V[i*3],V[i*3+1],V[i*3+2]);}map.push(q);}
const idx=new Uint32Array([...I].map(i=>map[i])),pos=new Float32Array(W);console.log('far',idx.length/3,'tris',pos.length/3,'welded');
const hull=(P,ix,dir)=>{const N=160,grid=new Uint8Array(N*N);const l=Math.hypot(...dir),d=dir.map(x=>x/l);let r=[d[2],0,-d[0]];const rl=Math.hypot(...r);r=r.map(x=>x/rl);const u=[d[1]*r[2]-d[2]*r[1],d[2]*r[0]-d[0]*r[2],d[0]*r[1]-d[1]*r[0]];
 const S=[];for(let i=0;i<P.length;i+=3)S.push([(P[i]*r[0]+P[i+1]*r[1]+P[i+2]*r[2]+4.5)/9*N,(P[i]*u[0]+P[i+1]*u[1]+P[i+2]*u[2]+7)/9*N]);
 for(let i=0;i<ix.length;i+=3){const [a,b,c]=[S[ix[i]],S[ix[i+1]],S[ix[i+2]]],e=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(Math.abs(e)<1e-9)continue;for(let y=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));y<=Math.min(N-1,Math.max(a[1],b[1],c[1]));y++)for(let x=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));x<=Math.min(N-1,Math.max(a[0],b[0],c[0]));x++){const w0=((b[0]-x)*(c[1]-y)-(b[1]-y)*(c[0]-x))/e,w1=((c[0]-x)*(a[1]-y)-(c[1]-y)*(a[0]-x))/e;if(w0>=-.02&&w1>=-.02&&w0+w1<=1.02)grid[y*N+x]=1;}}return grid;};
const dirs=[[.65,-1,-.45],[-.5,-1,.6],[.9,-.6,.1],[0,-1,.05]],full=dirs.map(d=>hull(pos,idx,d));
for(const want of [600,420,300]){let best=null;for(const mode of ['plain','sloppy']){const [r,err]=mode==='plain'?M.simplify(idx,pos,3,want*3,.5,['Permissive','Prune'].filter(()=>true)):M.simplifySloppy(idx,pos,3,null,want*3,.5);
 const io=dirs.map((d,i)=>{const h=hull(pos,r,d);let a=0,o=0;for(let k=0;k<h.length;k++){a+=h[k]&full[i][k];o+=h[k]|full[i][k];}return +(a/o).toFixed(3);});console.log(want,mode,r.length/3,'err',err.toFixed(3),'iou',io.join(' '));const s=Math.min(...io);if(!best||s>best.s)best={s,r};}
 if(want===+process.argv[2]){const used=new Map(),P=[],J=[];for(const i of best.r){let q=used.get(i);if(q===undefined){q=P.length/3;used.set(i,q);P.push(...[0,1,2].map(j=>Math.round(pos[i*3+j]*100)));}J.push(q);}fs.writeFileSync('/tmp/ch/shade.json',JSON.stringify({p:P,i:J}));console.log('written',J.length/3,P.length/3,fs.statSync('/tmp/ch/shade.json').size);}}
