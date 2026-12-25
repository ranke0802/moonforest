import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {MeshoptDecoder} from 'meshoptimizer';
import {createRideCloth,readRideCloth} from '../src/v03/ride-cloth.js';
import {createRidingSaddle,setLeathers} from '../src/v03/riding-saddle.js';
import {readGlb} from '../scripts/cast-rig/hero-way.mjs';
import {strayFloor} from '../scripts/cast-rig/ride-skirt/floor-last.mjs';

await MeshoptDecoder.ready;
const file=readFileSync(new URL('../src/v03/models/ride-skirt.bin',import.meta.url)),data=readRideCloth(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
const glb=readGlb(readFileSync(new URL('../src/v03/models/apprentice-elena.glb',import.meta.url))),body=glb.gltf.meshes[0].primitives[1],P=glb.accessor(body.attributes.POSITION);
test('the file is the one for this very model: whoever packs apprentice-elena.glb anew lets the skirt fall again (scripts/cast-rig/ride-skirt)',()=>{
 assert.equal(data.total,P.length/3);assert.ok(data.count>4000);assert.ok(data.floor>300&&data.floor%3===0&&data.floor<glb.accessor(body.indices).length/4);assert.throws(()=>readRideCloth(new ArrayBuffer(20)));
 for(const seat of ['saddle','behind']){const {move,normal}=data.seats[seat];let far=0;for(let n=0;n<data.count;n++){const l=Math.hypot(normal[n*3],normal[n*3+1],normal[n*3+2]);assert.ok(l>120&&l<131);for(let k=0;k<3;k++)far=Math.max(far,Math.abs(move[n*3+k]*data.unit));}assert.ok(far>.3&&far<.75,seat+' '+far);}
 // Corners that share a place go to the same place, or the cloth would tear.
 for(const seat of ['saddle','behind']){const at=new Map(),{move}=data.seats[seat];for(let n=0;n<data.count;n++){const i=data.index[n]*3,key=[P[i],P[i+1],P[i+2]].map(v=>Math.round(v*20000)).join(),to=[move[n*3],move[n*3+1],move[n*3+2]].join();if(at.has(key))assert.equal(at.get(key),to);else at.set(key,to);}}
});
// On the horse the last triangles of the list are left out. A model packed anew with them elsewhere lost pieces of her sleeves in the saddle, and the floor of the skirt stood across the
// horse: 134 square centimetres of it instead of one (2026-12-26).
test('every body she is drawn with has the skirt’s own corners where the file has them, and the floor within it last: else scripts/cast-rig/ride-skirt/floor-last.mjs',()=>{
 const used=[...readFileSync(new URL('../src/v03/cast-direct.js',import.meta.url),'utf8').matchAll(/models\/(apprentice-elena[\w-]*\.glb)/g)].map(m=>m[1]);assert.ok(used.includes('apprentice-elena-sleeves.glb')&&used.length>2,used.join());
 for(const name of new Set(used)){const file=new URL('../src/v03/models/'+name,import.meta.url);assert.equal(strayFloor(file),0,name+': indices at the end that are not the floor');
  const other=readGlb(readFileSync(file)),Q=other.accessor(other.gltf.meshes[0].primitives[1].attributes.POSITION);assert.equal(Q.length,P.length,name);let far=0;for(const i of data.index)for(let k=0;k<3;k++)far=Math.max(far,Math.abs(Q[i*3+k]-P[i*3+k]));assert.ok(far<1e-4,name+' '+far);}
});
test('it is laid and taken up in the model’s own buffers, and written only when something changes',()=>{
 const total=data.total,writes=[],N=Float32Array.from({length:total*3},(_,i)=>i%3===1?1:0),buffer=id=>({type:5126,byteStride:12,byteOffset:0,getBuffer:()=>id});
 const sub={indexCount:90000},geometry={},hull={geometry,subMeshes:[{indexCount:90000}]};
 const mesh={geometry,subMeshes:[sub],getChildMeshes:()=>[hull],getTotalVertices:()=>total,getEngine:()=>({updateDynamicVertexBuffer:(id,d)=>writes.push([id,Float32Array.from(d)])}),getVertexBuffer:kind=>buffer(kind),getVerticesData:kind=>kind==='position'?Float32Array.from(P):N};
 assert.equal(createRideCloth({...mesh,getTotalVertices:()=>total-1},data),null);const ride=createRideCloth(mesh,data);
 ride.set(null);assert.equal(writes.length,0);ride.set('behind',1);assert.equal(writes.length,2);assert.equal(sub.indexCount,90000-data.floor);assert.equal(hull.subMeshes[0].indexCount,sub.indexCount);ride.set('behind',1);assert.equal(writes.length,2);
 const n=data.count>>1,i=data.index[n]*3;assert.ok(Math.abs(writes[0][1][i]-(P[i]+data.seats.behind.move[n*3]*data.unit))<1e-5);assert.ok(Math.abs(Math.hypot(...writes[1][1].subarray(i,i+3))-1)<1e-4);
 ride.set('behind',.5);ride.set('saddle',.5);assert.equal(writes.length,6);ride.set(null);assert.equal(ride.seat,null);assert.equal(sub.indexCount,90000);assert.deepEqual(writes.at(-2)[1],Float32Array.from(P));
});
test('the irons are hung shorter and put back; the saddle stays',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const saddle=createRidingSaddle(new TransformNode('h',scene)),was=Float32Array.from(saddle.getVerticesData('position'));
 setLeathers(saddle,.08,.03);const now=saddle.getVerticesData('position');let moved=0;for(let i=0;i<was.length;i+=3){const d=now[i+1]-was[i+1];if(d>1e-6){moved++;assert.ok(was[i+1]<-.03&&Math.abs(was[i])>.24);}if(was[i+1]<-.3)assert.ok(Math.abs(d-.08)<1e-6);}
 assert.ok(moved>20&&moved<was.length/6);setLeathers(saddle);assert.deepEqual(Float32Array.from(saddle.getVerticesData('position')),was);engine.dispose();
});
