// Rika's finished head (0.4, user 2026-12-28: her face is to stand beside Elena's).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Mesh,NullEngine,Scene,VertexBuffer,VertexData} from '@babylonjs/core';
import {HERO_HEAD,dressHeroHead,layHeroHead,readHeroHead} from '../src/v03/hero-head.js';

const file=()=>{const b=readFileSync(new URL(HERO_HEAD.shape));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);};
const NAMES=['Warrior_Hair','Warrior_Face','Warrior_Ear.L','Warrior_Ear.R','Warrior_Neck'];
function body(t,names=[...NAMES,...NAMES.map(n=>n+'_Outline')]){
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});
 const meshes=names.map(name=>{const mesh=new Mesh(name,scene),d=new VertexData();d.positions=[0,0,0,1,0,0,0,1,0];d.normals=[0,0,1,0,0,1,0,0,1];d.indices=[0,1,2];d.uvs=d.uvs2=d.uvs4=[0,0,1,0,0,1];d.matricesIndices=new Array(12).fill(0);d.matricesWeights=[1,0,0,0,1,0,0,0,1,0,0,0];d.applyToMesh(mesh);return mesh;});
 return {scene,meshes};
}

test('the file: every corner has a direction, four bones that add up to one, a place in her head; the hull is the same shape inside out',()=>{
 const parts=readHeroHead(file());assert.deepEqual(parts.map(p=>p.name),[...NAMES,...NAMES.map(n=>n+'_Outline')]);
 for(const p of parts){
  const n=p.positions.length/3;assert.ok(p.indices.every(i=>i<n),p.name);
  for(let i=0;i<n;i++){const w=p.weights[i*4]+p.weights[i*4+1]+p.weights[i*4+2]+p.weights[i*4+3];assert.ok(Math.abs(w-1)<1e-6,p.name+' weight '+w);assert.ok(p.positions[i*3+1]>.77&&p.positions[i*3+1]<1,p.name+' height');}
 }
 const hair=parts[0],hull=parts[5];assert.ok(hair.indices.length/3>12547&&hair.indices.length/3<36000,'triangles '+hair.indices.length/3);
 assert.equal(hull.indices.length,hair.indices.length);assert.equal(hull.indices[1],hair.indices[2]);
 let most=0;for(let i=0;i<hair.positions.length;i+=3)most=Math.max(most,Math.hypot(hair.positions[i]-hull.positions[i],hair.positions[i+1]-hull.positions[i+1],hair.positions[i+2]-hull.positions[i+2]));assert.ok(most>.00025&&most<.0004,'line '+most);
 // Her face looks out of the front sheet: nothing of it beyond the picture.
 assert.equal(parts[1].kind,'uv4');assert.ok(parts[1].uv.every(v=>v>=0&&v<=1));
});

test('laid over the loaded body: the same meshes, only the picture coordinate each needs; a body without her head is left alone',t=>{
 const parts=readHeroHead(file()),a=body(t);assert.equal(layHeroHead(a,parts),true);
 for(const part of parts){const mesh=a.meshes.find(m=>m.name===part.name);assert.equal(mesh.getTotalIndices(),part.indices.length);assert.equal(mesh.isVerticesDataPresent(VertexBuffer.UV4Kind),part.kind==='uv4');assert.equal(mesh.isVerticesDataPresent(VertexBuffer.UV2Kind),false);assert.ok(mesh.isVerticesDataPresent(VertexBuffer.MatricesWeightsKind));}
 const b=body(t,['Warrior_Face']);assert.equal(layHeroHead(b,parts),false);assert.equal(b.meshes[0].getTotalIndices(),3,'nothing half done');
});

test('not to be had: she keeps the head she came with',async t=>{
 const warn=console.warn;console.warn=()=>{};t.after(()=>{console.warn=warn;});
 const a=body(t),old={coordinatesIndex:3,gammaSpace:false,dispose(){this.gone=true;}},material={name:HERO_HEAD.material,albedoTexture:old};
 assert.equal(await dressHeroHead({scene:a.scene,container:{...a,materials:[],textures:[]}}),false);
 assert.equal(await dressHeroHead({scene:a.scene,container:{...a,materials:[material],textures:[old]},spec:{...HERO_HEAD,wait:.2},fetchBuffer:()=>Promise.reject(new Error('offline'))}),false);
 assert.equal(material.albedoTexture,old);assert.equal(old.gone,undefined);assert.ok(a.meshes.every(m=>m.getTotalIndices()===3));
});
