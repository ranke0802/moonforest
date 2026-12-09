import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const assets=resolve(root,'public/assets');
const content=resolve(assets,'content');
const manifest='npc-v03-resident-face-rig-r2.json';
const roles=['blacksmith','elder-woman','farmer','herbalist','merchant','vigilante','youth'];
// r2 (2026-12-09, user: the innkeeper's, the grandmother's and the herbalist's chins stretch, necks
// grow and faces shrink as they move). On these three the auto-rig bound the jaw, the chin, the
// lower face and the hanging locks to the shoulder bones, and no vertex at all to the neck bone,
// while every clip holds the head 18-23 degrees and the neck 26-31 degrees away from the bind
// pose. Their whole head is rebound to the head bone (headField below). The other four rigs keep
// the r1 cheek correction byte for byte.
const HEAD_ROLES=new Set(['elder-woman','farmer','herbalist']);
// Where the head ends: the field is 1 on the skull and 0 on the chest, and nearly all of its fall
// happens across the neck, the narrow bridge between them. Above HIGH a vertex is all head (measured
// on the three: chins .6-.8), below LOW it keeps its authored weights (collars < .25).
const FIELD_LOW=.28,FIELD_HIGH=.58,SKULL_ABOVE=.03,CHEST_BELOW=-.13;
const json=path=>JSON.parse(readFileSync(path,'utf8'));
const hash=buf=>createHash('sha256').update(buf).digest('hex');
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const variants={version:2,complete:true,assets:{}},models={},tags={};

// How much of the head each vertex belongs to, from the shape of the mesh alone: the harmonic
// function that is 1 on the vertices the rig already gave wholly to the head above the mouth and 0
// below the collar bones (cotangent Laplacian over the position-welded surface, conjugate
// gradient). A lock or a chin that hangs from the head has nowhere else to drain to, so it reads
// as head; a braid that also rests on the chest fades along its length.
export function headField(position,index,headWeight,headY){
 const count=position.length/3,key=new Map(),weld=new Int32Array(count),first=[];
 for(let i=0;i<count;i++){
  const k=Math.round(position[i*3]*1e4)+','+Math.round(position[i*3+1]*1e4)+','+Math.round(position[i*3+2]*1e4);
  let w=key.get(k);if(w===undefined){w=first.length;key.set(k,w);first.push(i);}weld[i]=w;
 }
 const n=first.length,edges=new Map(),diagonal=new Float64Array(n);
 const add=(a,b,w)=>{const k=a<b?a*n+b:b*n+a;edges.set(k,(edges.get(k)??0)+w);diagonal[a]+=w;diagonal[b]+=w;};
 const P=i=>{const v=first[i]*3;return [position[v],position[v+1],position[v+2]];};
 for(let t=0;t<index.length;t+=3){
  const tri=[weld[index[t]],weld[index[t+1]],weld[index[t+2]]];
  if(tri[0]===tri[1]||tri[1]===tri[2]||tri[0]===tri[2])continue;
  for(let c=0;c<3;c++){
   const a=tri[(c+1)%3],b=tri[(c+2)%3],pc=P(tri[c]),pa=P(a),pb=P(b);
   const u=[pa[0]-pc[0],pa[1]-pc[1],pa[2]-pc[2]],v=[pb[0]-pc[0],pb[1]-pc[1],pb[2]-pc[2]];
   const cross=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);
   add(a,b,Math.max(.05,Math.min(10,(u[0]*v[0]+u[1]*v[1]+u[2]*v[2])/(cross+1e-12)))*.5);
  }
 }
 const least=new Float64Array(n).fill(1);
 for(let i=0;i<count;i++)least[weld[i]]=Math.min(least[weld[i]],headWeight[i]);
 const fixed=new Uint8Array(n),h=new Float64Array(n);
 for(let i=0;i<n;i++){
  const y=position[first[i]*3+1]-headY;
  if(least[i]>=.999&&y>SKULL_ABOVE){fixed[i]=1;h[i]=1;}else if(y<CHEST_BELOW)fixed[i]=1;
 }
 const from=[],to=[],weight=[];
 for(const [k,w] of edges){const a=Math.floor(k/n),b=k%n;from.push(a,b);to.push(b,a);weight.push(w,w);}
 // L h = 0 on the free vertices: A x = b with A = L(free,free), b = sum of the fixed neighbours.
 const b=new Float64Array(n),apply=(x,out)=>{
  for(let i=0;i<n;i++)out[i]=fixed[i]?0:diagonal[i]*x[i];
  for(let e=0;e<from.length;e++){const i=from[e],j=to[e];if(!fixed[i]&&!fixed[j])out[i]-=weight[e]*x[j];}
 };
 for(let e=0;e<from.length;e++){const i=from[e],j=to[e];if(!fixed[i]&&fixed[j])b[i]+=weight[e]*h[j];}
 const x=new Float64Array(n),r=Float64Array.from(b),z=new Float64Array(n),p=new Float64Array(n),q=new Float64Array(n);
 const dot=(a,c)=>{let s=0;for(let i=0;i<n;i++)if(!fixed[i])s+=a[i]*c[i];return s;};
 for(let i=0;i<n;i++)if(!fixed[i]){z[i]=r[i]/diagonal[i];p[i]=z[i];}
 let rz=dot(r,z);const stop=1e-22*Math.max(1e-30,dot(b,b));
 for(let step=0;step<20000&&dot(r,r)>stop;step++){
  apply(p,q);const alpha=rz/dot(p,q);
  for(let i=0;i<n;i++)if(!fixed[i]){x[i]+=alpha*p[i];r[i]-=alpha*q[i];z[i]=r[i]/diagonal[i];}
  const next=dot(r,z),beta=next/rz;rz=next;
  for(let i=0;i<n;i++)if(!fixed[i])p[i]=z[i]+beta*p[i];
 }
 const field=new Float32Array(count);
 for(let i=0;i<count;i++)field[i]=fixed[weld[i]]?h[weld[i]]:Math.max(0,Math.min(1,x[weld[i]]));
 return field;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
for(const role of roles) {
 const id='moonforest-tripo-'+role;
 const row=json(resolve(assets,'npc-'+id+'.json')).assets[id];
 const g=json(resolve(assets,row.model));
 const primitive=g.meshes[0].primitives[0];
 const skin=g.skins[0],names=skin.joints.map(i=>g.nodes[i].name);
 const head=names.indexOf('mixamorig:Head');
 const unwanted=new Set(names.flatMap((name,i)=>/^mixamorig:(LeftShoulder|RightShoulder|Spine\d*)$/.test(name)?[i]:[]));
 const buffers=new Map();
 const accessor=index=>{
  const a=g.accessors[index],v=g.bufferViews[a.bufferView],uri=g.buffers[v.buffer].uri;
  if(!buffers.has(uri))buffers.set(uri,readFileSync(resolve(content,uri)));
  const buf=buffers.get(uri),width={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[a.type],type=a.componentType,bytes=type===5123?2:4;
  if(type!==5123&&type!==5125&&type!==5126)throw Error('Unsupported accessor type '+type+' in '+id);
  return {count:a.count,at(i,j){const offset=(v.byteOffset??0)+(a.byteOffset??0)+(v.byteStride??width*bytes)*i+j*bytes;return type===5123?buf.readUInt16LE(offset):type===5125?buf.readUInt32LE(offset):buf.readFloatLE(offset);}};
 };
 const ib=accessor(skin.inverseBindMatrices);
 const pos=[0,1,2].map(axis=>-[0,1,2].reduce((sum,i)=>sum+ib.at(head,axis*4+i)*ib.at(head,12+i),0));
 const attr=primitive.attributes,position=accessor(attr.POSITION),joints=accessor(attr.JOINTS_0),weights=accessor(attr.WEIGHTS_0);
 const rows=[];
 const whole=HEAD_ROLES.has(role);
 if(whole){
  if(g.accessors[attr.JOINTS_0].componentType!==5123)throw Error('Expected 16-bit joints in '+id);
  const count=position.count,flat=new Float32Array(count*3),authored=new Float32Array(count);
  for(let i=0;i<count;i++){
   for(let j=0;j<3;j++)flat[i*3+j]=position.at(i,j);
   for(let j=0;j<4;j++)if(joints.at(i,j)===head)authored[i]+=weights.at(i,j);
  }
  const tri=accessor(primitive.indices),index=new Uint32Array(tri.count);
  for(let i=0;i<tri.count;i++)index[i]=tri.at(i,0);
  const field=headField(flat,index,authored,pos[1]);
  for(let i=0;i<count;i++){
   // Only ever toward the head: a vertex the rig already gave more to the head keeps it.
   const want=Math.max(authored[i],smooth((field[i]-FIELD_LOW)/(FIELD_HIGH-FIELD_LOW)));
   if(want-authored[i]<.0005)continue;
   const bones=[0,1,2,3].map(j=>joints.at(i,j)),wp=bones.map((_,j)=>weights.at(i,j));
   let slot=bones.findIndex((bone,j)=>bone===head&&wp[j]>0);
   if(slot<0){slot=wp.indexOf(Math.min(...wp));bones[slot]=head;wp[slot]=0;}
   const rest=wp.reduce((sum,w,j)=>j===slot?sum:sum+w,0),keep=rest>1e-6?(1-want)/rest:0;
   for(let j=0;j<4;j++)wp[j]=j===slot?(rest>1e-6?want:1):wp[j]*keep;
   rows.push({i,wp,bones,removed:want-authored[i]});
  }
 }else for(let i=0;i<position.count;i++){
  const y=position.at(i,1)-pos[1],z=position.at(i,2)-pos[2],x=Math.abs(position.at(i,0)-pos[0]);
  const strength=smooth((y-.005)/.024)*smooth((z-.017)/.032)*smooth((.112-x)/.025);
  if(!strength)continue;
  const bones=[0,1,2,3].map(j=>joints.at(i,j)),wp=bones.map((_,j)=>weights.at(i,j));
  const slot=bones.indexOf(head);
  if(slot<0||wp[slot]<.5)continue;
  let removed=0;
  for(let j=0;j<4;j++)if(unwanted.has(bones[j])){const w=wp[j]*strength;wp[j]-=w;removed+=w;}
  if(removed<.0005)continue;
  wp[slot]+=removed;
  rows.push({i,wp,removed});
 }
 if(!rows.length)throw Error('No face corrections for '+id);
 const indices=Buffer.alloc(rows.length*2),values=Buffer.alloc(rows.length*16),bound=Buffer.alloc(whole?rows.length*8:0);
 rows.forEach(({i,wp,bones},n)=>{
  indices.writeUInt16LE(i,n*2);wp.forEach((v,j)=>values.writeFloatLE(v,n*16+j*4));
  if(whole)bones.forEach((bone,j)=>bound.writeUInt16LE(bone,n*8+j*2));
 });
 const padding=Buffer.alloc((4-indices.length%4)%4);
 const bytes=Buffer.concat([indices,padding,values,bound]),uri=hash(bytes)+'.bin';
 writeFileSync(resolve(content,uri),bytes);
 const b=g.buffers.length,v=g.bufferViews.length;
 g.buffers.push({uri,byteLength:bytes.length});
 g.bufferViews.push({buffer:b,byteOffset:0,byteLength:indices.length},{buffer:b,byteOffset:indices.length+padding.length,byteLength:values.length});
 g.accessors[attr.WEIGHTS_0].sparse={count:rows.length,indices:{bufferView:v,componentType:5123},values:{bufferView:v+1}};
 if(whole){
  // The chin and the locks had no head slot at all: the joints are overridden on the same rows.
  g.bufferViews.push({buffer:b,byteOffset:indices.length+padding.length+values.length,byteLength:bound.length});
  g.accessors[attr.JOINTS_0].sparse={count:rows.length,indices:{bufferView:v,componentType:5123},values:{bufferView:v+2}};
 }
 const model=Buffer.from(JSON.stringify(g)),digest=hash(model);
 writeFileSync(resolve(content,digest+'.gltf'),model);
 models[id]=digest;tags[id]=whole?'-face-r2':'-face-r1';
 variants.assets[id]={...row,model:'./content/'+digest+'.gltf',resources:[...row.resources,'./content/'+uri]};
 console.log(role,whole?'whole head':'cheeks',rows.length,'vertices',bytes.length,'new buffer bytes',Math.max(...rows.map(r=>r.removed)).toFixed(3),'max corrected weight');
}
writeFileSync(resolve(assets,manifest),JSON.stringify(variants,null,2)+'\n');
writeFileSync(resolve(root,'src/v03/resident-face-models.js'),
 "// Generated by repair-v03-resident-faces.mjs. All original meshes, textures and clips are reused.\n"+
 'const models = '+JSON.stringify(models,null,2)+';\n'+
 '// r1: cheeks freed from the shoulders. r2: the whole head, chin and hanging locks on the head bone.\n'+
 'const tags = '+JSON.stringify(tags,null,2)+';\n'+
 `export function withResidentFaceRig(entry) {
 const sha=models[entry.assetId];
 if(!sha)return entry;
 const manifest='assets/${manifest}';
 return {...entry,contentHash:sha,version:entry.version+tags[entry.assetId],runtime:{...entry.runtime,
  manifest,model:'assets/content/'+sha+'.gltf',sources:[{manifest,assetKey:entry.assetId}]}};
}
`);
}
