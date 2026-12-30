// (also for her sheath: one mesh without a skeleton)
// pack.mjs RIKA.glb OUT.glb ['{"quality":2,"rdo":1,"head":2048,"body":2048}'] : the new Rika as the game has its people (0.4: apprentice-elena-sleeves.glb): meshopt, KTX2 (UASTC, all smaller pictures, zstd).
// Every corner stays where it is, to the last bit; no triangle goes, nothing is painted. What changes is how it is written down: corners in the order a graphics card likes, directions and picture
// places in whole numbers (a twentieth of a degree, a thirtieth of a point), weights in 255 parts that add up, and round the islands of a picture the paint goes on until it meets the next island's
// (between them it was black: from the play camera, which sees the third or fourth smaller picture, every seam of her clothes had a dark thread).
// "draft":true : the pictures stay png (no encoder, 150 MB instead of 570): to look at her at once. Never what is given to the game.
import {readFileSync,writeFileSync} from 'node:fs';import {take,pixels,ktx2,unpack} from './packs.mjs';
const {MeshoptEncoder:E}=await take('meshoptimizer');await E.ready;
const [,,from,to,raw='{}']=process.argv,o={quality:2,rdo:1,head:2048,body:2048,...JSON.parse(raw)},file=readFileSync(from),size=file.readUInt32LE(12),g=JSON.parse(file.toString('utf8',20,20+size)),bin=file.subarray(28+size);
const KIND={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},WIDE={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
function read(i){const a=g.accessors[i],v=g.bufferViews[a.bufferView],T=KIND[a.componentType],n=WIDE[a.type]*a.count,at=(v.byteOffset??0)+(a.byteOffset??0);if(v.byteStride&&v.byteStride!==WIDE[a.type]*T.BYTES_PER_ELEMENT)throw new Error('interleaved');return new T(bin.buffer.slice(bin.byteOffset+at,bin.byteOffset+at+n*T.BYTES_PER_ELEMENT));}
// ----- the new file, put together by hand: two buffers, the packed one and the length of the unpacked one (EXT_meshopt_compression)
const out={asset:{version:'2.0',generator:'moonforest rika-new/pack.mjs'},extensionsUsed:['EXT_meshopt_compression',...o.draft?[]:['KHR_texture_basisu']],extensionsRequired:['EXT_meshopt_compression',...o.draft?[]:['KHR_texture_basisu']],scene:0,scenes:g.scenes,nodes:g.nodes,skins:(g.skins??[]).map(s=>({...s})),meshes:[],materials:[],textures:[],images:[],samplers:g.samplers,accessors:[],bufferViews:[],animations:[]},parts=[];let at=0,plain=0;
const put=bytes=>{const b=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength),start=at;parts.push(b);at+=b.length;const rest=(4-at%4)%4;if(rest){parts.push(Buffer.alloc(rest));at+=rest;}return [start,b.length];};
const asBytes=a=>new Uint8Array(a.buffer,a.byteOffset,a.byteLength);
function packed(bytes,count,stride,mode,filter=null,target){const code=E.encodeGltfBuffer(bytes,count,stride,mode,0),[byteOffset,byteLength]=put(code);out.bufferViews.push({buffer:1,byteOffset:plain,byteLength:count*stride,...(mode==='ATTRIBUTES'?{byteStride:stride}:{}),...(target?{target}:{}),extensions:{EXT_meshopt_compression:{buffer:0,byteOffset,byteLength,byteStride:stride,count,mode,...(filter?{filter}:{})}}});plain+=count*stride;plain+=(4-plain%4)%4;return out.bufferViews.length-1;}
const accessor=(bufferView,componentType,type,count,more={})=>{out.accessors.push({bufferView,componentType,type,count,...more});return out.accessors.length-1;};
const bounds=(a,k)=>{const min=Array(k).fill(Infinity),max=Array(k).fill(-Infinity);for(let i=0;i<a.length;i++){const c=i%k;if(a[i]<min[c])min[c]=a[i];if(a[i]>max[c])max[c]=a[i];}return {min,max};};
const table=[];
function part(p){
 const name=g.materials[p.material].name.replace(/_/g,'-'),P=read(p.attributes.POSITION),N=read(p.attributes.NORMAL),U=read(p.attributes.TEXCOORD_0),held=p.attributes.JOINTS_0!==undefined,J=held?read(p.attributes.JOINTS_0):null,W=held?read(p.attributes.WEIGHTS_0):null,I=Uint32Array.from(read(p.indices)),n=P.length/3;
 // the same triangles in another order (map: old corner -> new)
 const [map,count]=E.reorderMesh(I,true,true);if(count!==n)console.log(name,'corners nobody uses:',n-count);if(count>=65536)throw new Error('too many corners for 16 bits');
 const move=(a,k,T,put_)=>{const q=new T(count*k);for(let i=0;i<n;i++){const to=map[i];if(to===0xffffffff)continue;for(let c=0;c<k;c++)q[to*k+c]=put_?put_(a[i*k+c],i,c):a[i*k+c];}return q;};
 const pos=move(P,3,Float32Array),uv=move(U,2,Uint16Array,v=>{if(v<-1e-6||v>1+1e-6)throw new Error('a picture place outside: '+v);return Math.round(Math.min(1,Math.max(0,v))*65535);}),j8=new Uint8Array(count*4),w8=new Uint8Array(count*4),dir=new Float32Array(count*4);
 for(let i=0;i<n;i++){const t=map[i]*4;if(map[i]===0xffffffff)continue;let sum=0,most=0,all=0;if(held)for(let k=0;k<4;k++)all+=W[i*4+k];
  if(held)for(let k=0;k<4;k++){const w=Math.round(W[i*4+k]/all*255);w8[t+k]=w;j8[t+k]=w?J[i*4+k]:0;sum+=w;if(w>w8[t+most])most=k;}if(held)w8[t+most]+=255-sum;
  const x=N[i*3],y=N[i*3+1],z=N[i*3+2],l=Math.hypot(x,y,z)||1;dir[t]=x/l;dir[t+1]=y/l;dir[t+2]=z/l;dir[t+3]=0;}
 const oct=E.encodeFilterOct(dir,count,8,12),index=Uint16Array.from(I),V=34962;
 const attributes={POSITION:accessor(packed(asBytes(pos),count,12,'ATTRIBUTES',null,V),5126,'VEC3',count,bounds(pos,3)),NORMAL:accessor(packed(oct,count,8,'ATTRIBUTES','OCTAHEDRAL',V),5122,'VEC3',count,{normalized:true}),TEXCOORD_0:accessor(packed(asBytes(uv),count,4,'ATTRIBUTES',null,V),5123,'VEC2',count,{normalized:true}),...(held?{JOINTS_0:accessor(packed(j8,count,4,'ATTRIBUTES',null,V),5121,'VEC4',count),WEIGHTS_0:accessor(packed(w8,count,4,'ATTRIBUTES',null,V),5121,'VEC4',count,{normalized:true})}:{})};
 const indices=accessor(packed(asBytes(index),index.length,2,'TRIANGLES',null,34963),5123,'SCALAR',index.length);
 table.push([name,'triangles',I.length/3,'corners',count,Object.fromEntries(Object.entries({...attributes,indices}).map(([k,a])=>[k,out.bufferViews[out.accessors[a].bufferView].extensions.EXT_meshopt_compression.byteLength]))]);
 return {name,primitive:{attributes,indices,material:p.material,mode:4},uv:move(U,2,Float32Array),I}; // (I speaks of the corners in their new order)
}
// Which points of a picture belong to an island: under a triangle, and one point round about (what smoothing between points reads). The rest takes the paint of the nearest of them.
export function fill(picture,uv,indices){
 const {data,width:w,height:h}=picture,own=new Uint8Array(w*h),done=new Uint8Array(w*h);
 for(let t=0;t<indices.length;t+=3){
  const [a,b,c]=[0,1,2].map(k=>[uv[indices[t+k]*2]*w-.5,uv[indices[t+k]*2+1]*h-.5]),x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))-1),x1=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],c[0]))+1),y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))-1),y1=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],c[1]))+1),area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),s=area<0?-1:1;
  const edge=[[a,b],[b,c],[c,a]].map(([p,q])=>{const dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy)||1;return [p[0],p[1],dx*s/l,dy*s/l];});
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){let inside=true;for(const [px,py,dx,dy] of edge)if(dx*(y-py)-dy*(x-px)<-1.2){inside=false;break;}if(inside)own[y*w+x]=1;}
 }
 let ring=[],covered=0;for(let i=0;i<own.length;i++)if(own[i]){done[i]=1;covered++;}
 for(let i=0;i<own.length;i++)if(own[i]){const x=i%w,y=(i/w)|0;if(x&&!own[i-1]||x<w-1&&!own[i+1]||y&&!own[i-w]||y<h-1&&!own[i+w])ring.push(i);}
 // outwards ring by ring, the four next points first and the slanting ones after, so that the reach is round
 while(ring.length){const next=[];for(const slant of [false,true])for(const i of ring){const x=i%w,y=(i/w)|0;for(const [dx,dy] of slant?[[1,1],[1,-1],[-1,1],[-1,-1]]:[[1,0],[-1,0],[0,1],[0,-1]]){const u=x+dx,v=y+dy;if(u<0||v<0||u>=w||v>=h)continue;const k=v*w+u;if(done[k])continue;done[k]=1;for(let c=0;c<4;c++)data[k*4+c]=data[i*4+c];next.push(k);}}ring=next;}
 return covered/own.length;
}
const made=g.meshes[0].primitives.map(part);if(g.meshes.length!==1)throw new Error('more than one mesh');out.meshes=[{name:g.meshes[0].name,primitives:made.map(m=>m.primitive)}];
const pictures=[];
for(const [k,m] of g.materials.entries()){
 const own=made.find(q=>q.primitive.material===k),tex=g.textures[m.pbrMetallicRoughness.baseColorTexture.index],img=g.images[tex.source??tex.extensions?.EXT_texture_webp?.source],v=g.bufferViews[img.bufferView],own2=/head|body/.test(m.name),p=await pixels(bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength),{size:null}),edge=!own2?p.width:/head/.test(m.name)?o.head:o.body;/* (corset and sheath: a picture of their own, long and low, as large as it is) */
 const covered=fill(p,own.uv,own.I);let q=p;if(edge!==p.width){const {sharp}=await import('./packs.mjs'),r=await sharp(Buffer.from(p.data),{raw:{width:p.width,height:p.height,channels:4}}).resize(edge,edge,{fit:'fill',kernel:'lanczos3'}).raw().toBuffer({resolveWithObject:true});q={data:new Uint8Array(r.data),width:edge,height:edge};}
 if(o.draft){const {sharp}=await import('./packs.mjs'),png=await sharp(Buffer.from(q.data),{raw:{width:q.width,height:q.height,channels:4}}).removeAlpha().png({compressionLevel:4}).toBuffer();out.images.push({mimeType:'image/png',name:own.name,at:new Uint8Array(png)});out.textures.push({sampler:0,source:out.images.length-1});out.materials.push({name:own.name,doubleSided:!!m.doubleSided,pbrMetallicRoughness:{metallicFactor:0,baseColorTexture:{index:out.textures.length-1}}});pictures.push([own.name,q.width+'x'+q.height,'png',png.length,'of it painted',+covered.toFixed(3)]);continue;}
 const code=await ktx2(q.data,q.width,q.height,o),u=await unpack(code);let s=0,most=0;for(let i=0;i<q.data.length;i++){if(i%4===3)continue;const d=Math.abs(q.data[i]-u.data[i]);s+=d*d;if(d>most)most=d;}
 out.images.push({mimeType:'image/ktx2',name:own.name,at:code});out.textures.push({sampler:0,extensions:{KHR_texture_basisu:{source:out.images.length-1}}});out.materials.push({name:own.name,doubleSided:!!m.doubleSided,pbrMetallicRoughness:{metallicFactor:0,baseColorTexture:{index:out.textures.length-1}}});
 pictures.push([own.name,q.width+'x'+q.height,'bytes',code.length,'of it painted',+covered.toFixed(3),'PSNR',+(10*Math.log10(65025/(s/(q.data.length*3/4)))).toFixed(2),'dB, most',most]);
}
// ----- bones and clip as they are
const free=(a,type)=>{const [byteOffset,byteLength]=put(asBytes(a));out.bufferViews.push({buffer:0,byteOffset,byteLength});return out.bufferViews.length-1;};
if(out.skins.length){const s=out.skins[0],m=read(s.inverseBindMatrices);s.inverseBindMatrices=accessor(free(m),5126,'MAT4',m.length/16);}
const seen=new Map(),same=i=>{if(!seen.has(i)){const a=g.accessors[i],d=read(i);seen.set(i,accessor(free(d),a.componentType,a.type,a.count,a.min?{min:a.min,max:a.max}:{}));}return seen.get(i);};
for(const a of g.animations??[])out.animations.push({name:a.name,channels:a.channels,samplers:a.samplers.map(s=>({...s,input:same(s.input),output:same(s.output)}))});
for(const im of out.images){const [byteOffset,byteLength]=put(im.at);delete im.at;out.bufferViews.push({buffer:0,byteOffset,byteLength});im.bufferView=out.bufferViews.length-1;}
out.buffers=[{byteLength:at},{byteLength:plain,extensions:{EXT_meshopt_compression:{fallback:true}}}];
let text=Buffer.from(JSON.stringify(out));if(text.length%4)text=Buffer.concat([text,Buffer.alloc(4-text.length%4,32)]);const body=Buffer.concat(parts),head=Buffer.alloc(20),mid=Buffer.alloc(8);
head.writeUInt32LE(0x46546C67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(28+text.length+body.length,8);head.writeUInt32LE(text.length,12);head.writeUInt32LE(0x4E4F534A,16);mid.writeUInt32LE(body.length,0);mid.writeUInt32LE(0x004E4942,4);
writeFileSync(to,Buffer.concat([head,text,mid,body]));for(const row of [...table,...pictures])console.log(...row);console.log(to,28+text.length+body.length,'bytes');
