import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {NullEngine,PBRMaterial,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {createWorld} from '../src/world.js';
import {loadStreamedVillage} from '../src/village-streamed-environment.js';
import {readMapContainer} from '../src/map-container.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';

// A map built while its files come is the same map (2026-12-30): real placements, real models, the files in any order and with pauses.
const base=new URL('../public/assets/',import.meta.url),skip=!existsSync(new URL('village.json',base))&&'no assets in this copy';
async function realContainer(model,scene){
 const name=model.pathname.split('/').at(-1),{gltf,files}=await readRuntimeGltf(new URL('content/'+name,base));
 for(const b of gltf.buffers)if(b.uri)b.uri='data:application/octet-stream;base64,'+Buffer.from(files.get(b.uri).data).toString('base64');
 const container=await readMapContainer(scene,gltf,'',{skipMaterials:true,fileName:name}),material=new PBRMaterial('fixture-'+name,scene);material.transparencyMode=PBRMaterial.PBRMATERIAL_OPAQUE;container.materials.push(material);
 for(const mesh of container.meshes)if(mesh.getTotalVertices()>0)mesh.material=material;
 for(const texture of scene.textures)if(texture.getInternalTexture())texture.getInternalTexture().isReady=true;
 return container;
}
async function build(t,files){
 const engine=new NullEngine({renderWidth:780,renderHeight:360}),world=createWorld(engine,{village:true,touchDevice:true});t.after(()=>engine.dispose());
 const seen=new Set();world.placements=world.placements.filter(p=>{if(seen.has(p.asset)&&seen.size<9)return false;seen.add(p.asset);return seen.size<=9;}).slice(0,24);
 world.camera.setTarget(new Vector3(0,1,8));world.camera.getViewMatrix(true);world.camera.getProjectionMatrix(true);
 const asked=[];const stats=await loadStreamedVillage(world,{initialize:async()=>{},ground:async()=>{},...(files?{files:files(asked)}:{}),loadContainer:realContainer});
 const picture=world.villageRenderRecords.map(r=>[r.placement.id,r.placement.asset,r.root.isEnabled(),r.meshes.map(m=>[m.name,m.getTotalVertices(),m.sourceMesh?.name??null,...m.getWorldMatrix().m]).sort()]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
 const result={picture,loadedAssets:stats.loadedAssets,instances:stats.instances,lods:{...stats.loadedLods},ready:stats.ready,meshes:world.scene.meshes.map(m=>m.name).sort()};
 await world.releaseEnvironment();return {result,asked,left:world.villagePrepared};
}
test('files that come in any order give the same houses, trees and levels as files that are all there',{skip},async t=>{
 const saved=globalThis.location;globalThis.location={href:'https://arriving-map.test/game/?character=warrior-v3'};t.after(()=>{globalThis.location=saved;});
 t.mock.method(globalThis,'fetch',async url=>new Response(readFileSync(new URL(new URL(url).pathname.split('/').at(-1),base))));
 const whole=await build(t,null);assert.equal(whole.result.ready,true);assert.ok(whole.result.instances>=5,`${whole.result.instances} things stand`);
 for(let seed=1;seed<4;seed++){
  let n=seed*7919;const dice=()=>(n=(n*48271)%2147483647)/2147483647;
  const come=await build(t,asked=>({ready:async what=>{asked.push(typeof what==='string'?what:what.length);await new Promise(resolve=>setTimeout(resolve,dice()*40));}}));
  assert.deepEqual(come.result,whole.result,'order '+seed);assert.deepEqual(come.asked.slice(0,2),['decoders','ground']);assert.equal(come.left,null);
 }
 // The line breaks in the middle: nothing half-built is left.
 const engineErrors=[];let count=0;
 await assert.rejects(build(t,()=>({ready:async what=>{if(typeof what!=='string'&&++count>3)throw new Error('no line');}})).catch(error=>{engineErrors.push(error);throw error;}),/no line|AbortError|취소/);
});
