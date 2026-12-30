// The free edge of the gate's leaves (src/v03/gate-leaf.js, 2026-12-30): it lay on the darkest, plainest wood of the leaf's picture and stood in the gateway as two black slabs. The picture is read here as the
// game reads it (Babylon's own transcoder), the model as it is shipped, in every level.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
import {AssetContainer,Mesh,NullEngine,PBRMaterial,VertexData} from '@babylonjs/core';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {createWorld} from '../src/world.js';import {loadStreamedVillage} from '../src/village-streamed-environment.js';
import {GATE_LEAF_ASSET,gateLeafEdge} from '../src/v03/gate-leaf.js';import {VILLAGE_WORKS} from '../src/v03/village-works.js';

const ASSETS=new URL('../public/assets/',import.meta.url),leaf=JSON.parse(readFileSync(new URL('village-works.json',ASSETS),'utf8')).assets[GATE_LEAF_ASSET],levels=[...leaf.lods,leaf.mobileNear];
const need=createRequire(import.meta.url),code=need.resolve('@babylonjs/core/assets/Basis/basis_transcoder.js');
let basis=null;const transcoder=()=>basis??=(async()=>{const make=new Function('require','__dirname','__filename',readFileSync(code,'utf8')+'\nreturn typeof BASIS!=="undefined"?BASIS:Module;')(need,code.replace(/[^/\\]+$/,''),code),made=await make({wasmBinary:readFileSync(code.replace(/\.js$/,'.wasm'))});made.initializeBasis();return made;})();
async function picture(file){
 const own=await transcoder(),k=new own.KTX2File(new Uint8Array(readFileSync(file)));assert.ok(k.startTranscoding());const w=k.getWidth(),h=k.getHeight(),data=new Uint8Array(k.getImageTranscodedSizeInBytes(0,0,0,13));assert.ok(k.transcodeImage(data,0,0,0,13,0,-1,-1));k.close();k.delete();
 return (u,v)=>{const x=Math.min(w-1,Math.max(0,Math.floor(u*w))),y=Math.min(h-1,Math.max(0,Math.floor(v*h))),i=(y*w+x)*4;return [data[i],data[i+1],data[i+2]];};
}
const TYPE={5123:Uint16Array,5125:Uint32Array,5126:Float32Array},WIDTH={SCALAR:1,VEC2:2,VEC3:3};
async function model(level){
 const url=new URL(level.model,ASSETS),{gltf,buffers}=await (async()=>{const read=await readRuntimeGltf(url);return {gltf:read.gltf??read.json,buffers:read.buffers??read.files};})(),part=gltf.meshes[0].primitives[0];
 const read=i=>{const a=gltf.accessors[i],v=gltf.bufferViews[a.bufferView],own=Array.isArray(buffers)?buffers[v.buffer]:buffers.get(gltf.buffers[v.buffer].uri),b=own.data??own,T=TYPE[a.componentType],n=a.count*WIDTH[a.type];assert.ok(!v.byteStride||v.byteStride===T.BYTES_PER_ELEMENT*WIDTH[a.type]);const from=b.byteOffset+(v.byteOffset??0)+(a.byteOffset??0);return new T(b.buffer.slice(from,from+n*T.BYTES_PER_ELEMENT));};
 return {positions:read(part.attributes.POSITION),normals:read(part.attributes.NORMAL),uvs:read(part.attributes.TEXCOORD_0),indices:read(part.indices),at:await picture(new URL(gltf.images[0].uri,url))};
}
const light=c=>c[0]*.2126+c[1]*.7152+c[2]*.0722;
// Every triangle: its place, its size, which way it looks, and what of the picture lies on it (with these coordinates).
function faces({positions:P,indices:I,at},uvs){
 const out=[];
 for(let i=0;i<I.length;i+=3){
  const v=[I[i],I[i+1],I[i+2]],p=v.map(k=>[P[k*3],P[k*3+1],P[k*3+2]]),t=v.map(k=>[uvs[k*2],uvs[k*2+1]]),e=p[1].map((q,c)=>q-p[0][c]),f=p[2].map((q,c)=>q-p[0][c]),n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],l=Math.hypot(...n)||1e-9,seen=[];
  for(let a=0;a<=16;a++)for(let b=0;a+b<=16;b++){const g=[a/16,b/16,1-(a+b)/16];seen.push(at(g[0]*t[0][0]+g[1]*t[1][0]+g[2]*t[2][0],g[0]*t[0][1]+g[1]*t[1][1]+g[2]*t[2][1]));}
  const L=seen.map(light),mean=L.reduce((s,x)=>s+x,0)/L.length;
  out.push({v,p,t,area:l/2,way:n.map(q=>q/l),mean,spread:Math.sqrt(L.reduce((s,x)=>s+(x-mean)**2,0)/L.length),wood:Math.min(...seen.map(c=>c[0]-c[2]))});
 }
 return out;
}
// The narrow sides of the leaf, as high as the door: the free edge, and the one at the hinge.
const tall=f=>Math.max(...f.p.map(q=>q[1]))-Math.min(...f.p.map(q=>q[1]))>3.5,isEdge=f=>Math.abs(f.way[0])>.7&&f.p.every(q=>q[0]>2.31)&&tall(f),atHinge=f=>Math.abs(f.way[0])>.7&&f.p.every(q=>q[0]<.05)&&tall(f);

test('no triangle of the gate\'s leaves lies on black, and their free edge shows bare boards, in every level of the model',async()=>{
 for(const level of levels){
  const m=await model(level),name=level.model.slice(10,18)+' '+level.triangles,before=faces(m,m.uvs).filter(isEdge),next=gateLeafEdge(m.positions,m.indices,m.uvs),after=faces(m,next),sides=after.filter(isEdge);
  // What was wrong with them: a third darker than the boards of the door, and as good as without grain.
  assert.ok(before.length>=6&&before.reduce((s,f)=>s+f.area,0)>1.6,name+' the edge is found');assert.ok(before.reduce((s,f)=>s+f.area*f.mean,0)/before.reduce((s,f)=>s+f.area,0)<61,name+' as it came');
  for(const f of after)assert.ok(f.mean>40,`${name} nothing on black ${f.mean.toFixed(0)}`);
  assert.equal(sides.length,before.length);
  for(const f of sides){
   assert.ok(f.mean>85&&f.mean<115,`${name} light ${f.mean.toFixed(0)}`);assert.ok(f.spread>4,`${name} grain ${f.spread.toFixed(1)}`);assert.ok(f.wood>=20,`${name} wood, no iron ${f.wood}`);
   // The boards keep the size they have on the rest of the leaf (about 125 points of the large picture to a metre), along the grain.
   const y=f.p.map(q=>q[1]),i=y.indexOf(Math.max(...y)),k=y.indexOf(Math.min(...y)),points=Math.abs(f.t[i][0]-f.t[k][0])*1024/(y[i]-y[k]);assert.ok(points>95&&points<135,`${name} ${points.toFixed(0)} points to a metre`);
  }
 }
});

test('nothing else of the leaf moves, the model\'s own numbers are left alone, and another model is not touched',async()=>{
 const m=await model(levels[0]),kept=m.uvs.slice(),next=gateLeafEdge(m.positions,m.indices,m.uvs);assert.deepEqual(m.uvs,kept);assert.equal(next.length,kept.length);
 const mine=new Set();for(let i=0;i<next.length;i+=2)if(next[i]!==kept[i]||next[i+1]!==kept[i+1])mine.add(i/2);assert.ok(mine.size>=14&&mine.size<40,String(mine.size));
 for(const i of mine)assert.ok(m.positions[i*3]>2.31,'only at the free edge '+m.positions[i*3]);
 for(const f of faces(m,next))if(!isEdge(f)&&tall(f)&&Math.abs(f.way[2])>.7)assert.ok(!f.v.some(i=>mine.has(i)),'the front and the back are as they were');
 // The side at the hinge is seen through the gap beside the post, from outside: light wood was two bright lines there.
 const hinge=faces(m,next).filter(atHinge);assert.ok(hinge.length>=3);for(const f of hinge)assert.ok(!f.v.some(i=>mine.has(i))&&f.mean<70,'dark at the hinge '+f.mean.toFixed(0));
 assert.equal(gateLeafEdge(Float32Array.of(0,0,0,1,0,0,0,1,0),[0,1,2],Float32Array.of(0,0,1,0,0,1)),null);
});

test('the village dresses the leaves of both gates when their model comes',async t=>{
 const was=globalThis.location;globalThis.location={href:'https://gate-leaf.test/moonforest-0.4.html'};t.after(()=>{globalThis.location=was;});
 t.mock.method(globalThis,'fetch',async url=>new Response(readFileSync(new URL(new URL(url).pathname.split('/').at(-1),ASSETS))));
 const engine=new NullEngine({renderWidth:844,renderHeight:390});t.after(()=>engine.dispose());engine.createCanvas=(width,height)=>({width,height,getContext:()=>({fillRect(){},strokeRect(){},fillText(){}})});
 const world=createWorld(engine,{village:true,touchDevice:false,gameplayV03:true});world.edition='moonforest-0.4';world.placements=VILLAGE_WORKS.filter(p=>p.asset===GATE_LEAF_ASSET);assert.equal(world.placements.length,4);
 const read=new Map();for(const level of levels)read.set(level.model.split('/').at(-1),await model(level));const asked=[];
 const loadContainer=async(url,scene)=>{
  const file=url.pathname.split('/').at(-1),m=read.get(file);asked.push(file);const container=new AssetContainer(scene),mesh=new Mesh('leaf-'+file.slice(0,6),scene),data=new VertexData();data.positions=m.positions.slice();data.normals=m.normals.slice();data.uvs=m.uvs.slice();data.indices=Array.from(m.indices);data.applyToMesh(mesh);
  mesh.material=new PBRMaterial('leaf',scene);mesh.material.transparencyMode=PBRMaterial.PBRMATERIAL_OPAQUE;container.meshes.push(mesh);container.materials.push(mesh.material);container.removeAllFromScene();return container;
 };
 await loadStreamedVillage(world,{initialize:async()=>{},ground:async()=>{},loadContainer});assert.ok(asked.length>0);
 const asset=world.villagePrepared.assets.get(GATE_LEAF_ASSET),meshes=[...asset.baseMeshes,...[...asset.tiers.values()].flatMap(tier=>tier.meshes)];assert.ok(meshes.length>=asked.length);
 for(const mesh of meshes){const m=[...read.values()].find(one=>one.positions.length===mesh.getVerticesData('position').length&&one.indices.length===mesh.getIndices().length);assert.ok(m);assert.deepEqual([...mesh.getVerticesData('uv')],[...gateLeafEdge(m.positions,m.indices,m.uvs)]);}
 assert.equal(world.villagePrepared.records.filter(r=>r.meshes.length).length,4,'both gates');await world.releaseEnvironment();
});
