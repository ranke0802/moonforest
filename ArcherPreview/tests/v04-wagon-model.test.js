// The wagon both chapters begin in (user 2026-12-23: the inside of the wagon and its joints looked crude, and it is the
// game's first picture). Built by scripts/wagon: what the story counts on, read from the shipped file itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {MeshoptDecoder} from 'meshoptimizer';
import {WAGON_MODEL,WAGON_SEAT,WAGON_SHAFTS,WAGON_WHEELS} from '../src/v03/wagon-model.js';
import {WAGON_TIP} from '../src/v03/wagon-rig.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';

const url=new URL('../src/v03/models/covered-wagon-v3.glb',import.meta.url),file=readFileSync(url),size=file.readUInt32LE(12),doc=JSON.parse(file.toString('utf8',20,20+size)),bin=file.subarray(28+size);
await MeshoptDecoder.ready;
const views=doc.bufferViews.map(view=>{const e=view.extensions?.EXT_meshopt_compression;if(!e)return bin.subarray(view.byteOffset??0,(view.byteOffset??0)+view.byteLength);const out=new Uint8Array(e.count*e.byteStride);MeshoptDecoder.decodeGltfBuffer(out,e.count,e.byteStride,bin.subarray(e.byteOffset??0,(e.byteOffset??0)+e.byteLength),e.mode,e.filter);return out;});
const KIND={5120:[Int8Array,1,127],5121:[Uint8Array,1,255],5122:[Int16Array,2,32767],5123:[Uint16Array,2,65535],5125:[Uint32Array,4,1],5126:[Float32Array,4,1]},WIDTH={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
function read(index){const a=doc.accessors[index],[Type,bytes,top]=KIND[a.componentType],n=WIDTH[a.type],view=views[a.bufferView],stride=doc.bufferViews[a.bufferView].byteStride??bytes*n,data=new DataView(view.buffer,view.byteOffset,view.byteLength),out=new Float64Array(a.count*n);
 for(let i=0;i<a.count;i++)for(let k=0;k<n;k++){const at=(a.byteOffset??0)+i*stride+k*bytes,v=Type===Float32Array?data.getFloat32(at,true):Type===Uint32Array?data.getUint32(at,true):Type===Uint16Array?data.getUint16(at,true):Type===Int16Array?data.getInt16(at,true):Type===Uint8Array?data.getUint8(at):data.getInt8(at);out[i*n+k]=a.normalized?v/top:v;}return out;}
// In the root's frame of wagon-model.js: x to the wagon's left, y up, z ahead (the file's front is its -x).
assert.equal(WAGON_MODEL.turn,Math.PI/2);
const parts=new Map(doc.nodes.map(node=>{const p=doc.meshes[node.mesh].primitives;assert.equal(p.length,1);const at=node.translation??[0,0,0],raw=read(p[0].attributes.POSITION),points=new Float64Array(raw.length);for(let i=0;i<raw.length;i+=3){points[i]=raw[i+2]+at[2];points[i+1]=raw[i+1]+at[1];points[i+2]=-(raw[i]+at[0]);}
 return [node.name,{points,indices:Array.from(read(p[0].indices)),color:read(p[0].attributes.COLOR_0),uv:read(p[0].attributes.TEXCOORD_0),attributes:p[0].attributes}];}));
const body=parts.get('covered_wagon');
// Every upward or forward face of the body: its height (or depth) and the width it spans, gathered by plane.
function planes(axis,test){const rows=new Map(),{points:p,indices:f}=body;for(let t=0;t<f.length;t+=3){const [a,b,c]=[f[t]*3,f[t+1]*3,f[t+2]*3],u=[0,1,2].map(k=>p[b+k]-p[a+k]),v=[0,1,2].map(k=>p[c+k]-p[a+k]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);if(!(l>1e-7)||n[axis]/l<.999)continue;const mid=[0,1,2].map(k=>(p[a+k]+p[b+k]+p[c+k])/3);if(!test(mid))continue;const key=((p[a+axis]+p[b+axis]+p[c+axis])/3).toFixed(2),row=rows.get(key)??{area:0,low:Infinity,high:-Infinity};row.area+=l/2;for(const q of [a,b,c]){row.low=Math.min(row.low,p[q]);row.high=Math.max(row.high,p[q]);}rows.set(key,row);}return rows;}
const widest=rows=>[...rows].sort((a,b)=>b[1].area-a[1].area)[0];

test('one painted sheet, one material, four meshes and a budget the phones can carry',()=>{
 assert.deepEqual([...parts.keys()].sort(),['covered_wagon',WAGON_SHAFTS.mesh,...WAGON_WHEELS].sort());
 assert.equal(doc.materials.length,1);assert.ok(!doc.materials[0].doubleSided);assert.equal(doc.images.length,1);assert.equal(doc.images[0].mimeType,'image/ktx2');
 const image=views[doc.images[0].bufferView],head=new DataView(image.buffer,image.byteOffset,image.byteLength);assert.deepEqual([head.getUint32(20,true),head.getUint32(24,true),head.getUint32(40,true)],[2048,2048,12],'2048 with all its smaller pictures');
 const triangles=[...parts.values()].reduce((sum,part)=>sum+part.indices.length/3,0);assert.ok(triangles>6000&&triangles<=10600,triangles+' triangles');assert.ok(statSync(url).size<2.4e6);
 for(const part of parts.values()){for(const v of part.points)assert.ok(Number.isFinite(v));assert.equal(part.color.length,part.points.length,'light without alpha');}
});

test('every part is closed and turned outward: no torn edge, no face seen from behind',()=>{
 for(const [name,{points,indices}] of parts){
  const weld=new Map(),id=i=>{const key=[0,1,2].map(k=>Math.round(points[i*3+k]*1e5)).join();let n=weld.get(key);if(n===undefined)weld.set(key,n=weld.size);return n;},edges=new Map(),parent=[],find=a=>{while(parent[a]!==a)a=parent[a]=parent[parent[a]];return a;};
  const faces=[];for(let t=0;t<indices.length;t+=3)faces.push([id(indices[t]),id(indices[t+1]),id(indices[t+2])]);for(let i=0;i<weld.size;i++)parent.push(i);
  for(const [a,b,c] of faces){parent[find(b)]=find(a);parent[find(c)]=find(a);for(const [u,v] of [[a,b],[b,c],[c,a]]){const key=u<v?u+'/'+v:v+'/'+u;edges.set(key,(edges.get(key)??0)+(u<v?1:-1));}}
  assert.equal([...edges.values()].filter(n=>n!==0).length,0,name+': an edge with a face on one side only, or two faces that disagree');
  const volume=new Map();faces.forEach((face,t)=>{const [a,b,c]=[0,1,2].map(k=>indices[t*3+k]*3),x=k=>points[a+k],y=k=>points[b+k],z=k=>points[c+k];const v=x(0)*(y(1)*z(2)-y(2)*z(1))-x(1)*(y(0)*z(2)-y(2)*z(0))+x(2)*(y(0)*z(1)-y(1)*z(0)),root=find(face[0]);volume.set(root,(volume.get(root)??0)+v/6);});
  for(const v of volume.values())assert.ok(v>0,name+': a part turned inside out');
 }
});

test('the bed, the bench and the footboard lie where the story sets people down',()=>{
 const bed=widest(planes(1,m=>m[1]>.95&&m[1]<1.06&&Math.abs(m[0])<.7&&m[2]<1&&m[2]>-2.4));assert.equal(bed[0],'1.01','BED (story.js)');
 const bench=widest(planes(1,m=>m[1]>1.25&&m[1]<1.5&&m[2]>1.13&&m[2]<1.62));assert.equal(bench[0],'1.36');
 // Two sit on it: Elena and, beside her, the driver (stage.js `wagon`), each with a third of a metre to either side.
 const she=STAGE_SETS.wagon?.people?.e?.[0]??-.31,he=STAGE_SETS.wagon?.ride?.aside??.29;assert.ok(bench[1].low<she-.33&&bench[1].high>he+.33,`the bench from ${bench[1].low.toFixed(2)} to ${bench[1].high.toFixed(2)}`);
 const foot=widest(planes(1,m=>m[1]>.85&&m[1]<.98&&m[2]>1.2&&m[2]<1.95));assert.equal(foot[0],'0.92');assert.ok(Math.abs(foot[0]-WAGON_SEAT.feet[1])<.03);
 // His back is at the front wall, and nothing stands out of it between the two of them and the canopy.
 const {points:p}=body;for(let i=0;i<p.length;i+=3)if(p[i+2]>1.131&&Math.abs(p[i])<.62&&p[i+1]>1.365&&p[i+1]<2.4)assert.fail(`something at ${[p[i],p[i+1],p[i+2]].map(v=>v.toFixed(2))} where they sit`);
});

test('room for who sleeps in it, for the cameras before her and for the reins over the footboard',()=>{
 const {points:p}=body,clear=(name,[x0,x1],[y0,y1],[z0,z1])=>{for(let i=0;i<p.length;i+=3)if(p[i]>x0&&p[i]<x1&&p[i+1]>y0&&p[i+1]<y1&&p[i+2]>z0&&p[i+2]<z1)assert.fail(`${name}: ${[p[i],p[i+1],p[i+2]].map(v=>v.toFixed(2))}`);};
 clear('the sleeper (SEAT_BACK 1.05: her legs reach ahead)',[-.45,.45],[1.03,2.1],[-1.28,.02]);
 clear('the camera before her (story.js shots 1 and 5)',[-.1,.6],[1.6,2.35],[-.1,.52]);
 clear('the reins, from the horse to his hands',[-.5,.5],[1.05,2.4],[1.63,2.6]);
});

test('the shafts: on their hinge, past the horse without touching it, under the footboard',()=>{
 const S=WAGON_SHAFTS,{points:p}=parts.get(S.mesh);let tip=-Infinity,inner=Infinity;
 for(let i=0;i<p.length;i+=3){if(p[i+2]>tip)tip=p[i+2];if(p[i+2]>2.3)inner=Math.min(inner,Math.abs(p[i]));if(p[i+2]>1.13&&p[i+2]<1.97&&Math.abs(p[i])<.82)assert.ok(p[i+1]<.89,'under the boards');}
 assert.ok(Math.abs(tip-(S.hinge[2]+S.reach))<.02,'their tips '+tip.toFixed(3));assert.ok(inner>.36,'the gap for the horse '+inner.toFixed(3));
 let low=Infinity;for(let i=0;i<p.length;i+=3)if(p[i+2]>4)low=Math.min(low,p[i+1]);assert.ok(Math.abs(low-(S.hinge[1]+S.rise))<.05);
});

test('tipped over it lies on a wheel and the canopy: the angle of the rig is the model\'s own',()=>{
 for(const side of [-1,1]){
  let best=null;for(let angle=1.7;angle<2.3;angle+=.002){const s=Math.sin(angle),c=Math.cos(angle);let wheel=Infinity,rest=Infinity;for(const [name,{points:p}] of parts){if(name===WAGON_SHAFTS.mesh)continue;for(let i=0;i<p.length;i+=3){const y=p[i+1]*c-p[i]*side*s;if(WAGON_WHEELS.includes(name))wheel=Math.min(wheel,y);else if(p[i+1]>1.9)rest=Math.min(rest,y);}}const gap=Math.abs(wheel-rest);if(!best||gap<best.gap)best={gap,angle};}
  // To its left (the opening) nothing else is in the way; on the right the cask and the lamp are nearer the ground than a hand.
  assert.ok(Math.abs(best.angle-WAGON_TIP.angle)<.03,`side ${side}: ${best.angle.toFixed(3)}`);
 }
});
