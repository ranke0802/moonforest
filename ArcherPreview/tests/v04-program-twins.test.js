import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {NullEngine,Scene,FreeCamera,Vector3,HemisphericLight,MeshBuilder,PBRMaterial,StandardMaterial} from '@babylonjs/core';
import {WORD,withoutTwins} from '../src/program-twins.js';

// The engine writes whether a mesh counts its corners with 16 or 32 bits into its material's program; only its WebGPU shaders read it (2026-12-30).
const SHADERS=new URL('../node_modules/@babylonjs/core/Shaders/',import.meta.url);
function dressed(Material){
 const engine=new NullEngine(),scene=new Scene(engine);new FreeCamera('c',new Vector3(0,0,-5),scene);new HemisphericLight('l',new Vector3(0,1,0),scene);
 const material=new Material('m',scene),small=MeshBuilder.CreateSphere('small',{segments:4},scene),large=MeshBuilder.CreateGround('large',{subdivisions:4},scene);small.material=large.material=material;
 large.geometry.getIndexBuffer().is32Bits=true; // the engine without graphics keeps no size of its own
 assert.ok(!small.geometry.getIndexBuffer().is32Bits);
 const ask=()=>{material.markDirty?.(true);for(const mesh of [small,large]){mesh.subMeshes[0]._drawWrappers.length=0;material.isReadyForSubMesh(mesh,mesh.subMeshes[0],false);}return [small,large].map(mesh=>mesh.subMeshes[0].effect);};
 return {engine,scene,ask,close:()=>{scene.dispose();engine.dispose();}};
}

for(const [name,Material] of [['PBR',PBRMaterial],['standard',StandardMaterial]])test(`${name}: one material on a small and a large mesh is one program; with the switch off it is two that differ by that word alone`,()=>{
 try{
  const d=dressed(Material),[a,b]=d.ask();assert.ok(a);assert.equal(a,b);assert.ok(!a.defines.includes(WORD));d.close();
  withoutTwins(false);const e=dressed(Material),[c,f]=e.ask();assert.notEqual(c,f,'as the engine does it');const lines=text=>text.split('\n').filter(line=>line.trim());
  assert.deepEqual(lines(f.defines).filter(line=>!lines(c.defines).includes(line)),['#define '+WORD]);assert.deepEqual(lines(c.defines).filter(line=>!lines(f.defines).includes(line)),[]);
  assert.deepEqual(lines(a.defines),lines(c.defines),'and the one that is left is the engine\'s own, word for word');e.close();
 }finally{withoutTwins(true);}
});

test('a material that fetches its corners itself keeps the word',()=>{
 const d=dressed(PBRMaterial);d.ask();const defines=d.scene.getMeshByName('large').subMeshes[0].materialDefines;
 assert.ok(!defines.toString().includes(WORD));defines.USE_VERTEX_PULLING=true;assert.ok(defines.toString().includes('#define '+WORD+'\n'));defines.USE_VERTEX_PULLING=false;d.close();
});

test('no WebGL shader of the engine or of the game reads it (after a change of the engine this has to be looked at again)',()=>{
 const read=(url,seen=0)=>{for(const entry of readdirSync(url,{withFileTypes:true})){const at=new URL(entry.name+(entry.isDirectory()?'/':''),url);if(entry.isDirectory())seen=read(at,seen);else if(entry.name.endsWith('.js')){assert.ok(!readFileSync(at,'utf8').includes(WORD),entry.name);seen++;}}return seen;};
 assert.ok(read(SHADERS)>200);
 for(const entry of readdirSync(new URL('../src/',import.meta.url)))if(entry.endsWith('.js')&&entry!=='program-twins.js')assert.ok(!readFileSync(new URL('../src/'+entry,import.meta.url),'utf8').includes(WORD),entry);
});
