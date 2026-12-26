import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {NullEngine,Scene,PBRMaterial} from '@babylonjs/core';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import '@babylonjs/loaders/glTF/index.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {VIVIAN_CAST} from '../src/v03/cast-catalog.js';
import {createVivianVisual} from '../src/v03/vivian-visual.js';
import {coverPreparation} from '../src/boss-preparation.js';

test('shipped Vivian: 1.65 m, bound skeleton and three playable clips, NPC hull and visit cleanup',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine),world={scene};
 const release=coverPreparation();t.after(()=>{release();scene.dispose();engine.dispose();});
 const bytes=await readFile(VIVIAN_CAST.url),doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
 assert.deepEqual(new Set(doc.extensionsRequired),new Set(['KHR_texture_basisu','EXT_meshopt_compression']));
 const pos=doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION];
 assert.ok(Math.abs(pos.max[1]-pos.min[1]-VIVIAN_CAST.height)<1e-5);
 const init=async()=>{
  await MeshoptDecoder.ready;
  MeshoptCompression._Default={decodeGltfBufferAsync:async(input,count,stride,mode,filter)=>{
   const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,input,mode,filter);return out;
  }};
 };
 const load=async()=>{
  // Decode the release binary with the real Meshopt extension. Only the texture upload needs a GPU.
  const asset=await readBinaryMapContainer(scene,bytes,'',{skipMaterials:true,fileName:'vivian.glb'});
  const body=asset.meshes.find(m=>m.skeleton&&m.getTotalVertices()>0);
  assert.ok(body);const paint=new PBRMaterial('headless atlas',scene);body.material=paint;
  const extra=new Set([paint]);asset.own=m=>extra.add(m);
  asset.addAllToScene();
  const nodes=new Set([...asset.meshes,...asset.transformNodes]);
  const roots=[...nodes].filter(n=>!nodes.has(n.parent));
  const dispose=asset.dispose.bind(asset);
  asset.dispose=()=>{dispose();for(const m of extra)m.dispose(false,false);};
  return {meshes:asset.meshes,animationGroups:asset.animationGroups,rootNodes:roots,own:asset.own,dispose:asset.dispose};
 };
 for(let visit=0;visit<2;visit++){
  const v=createVivianVisual(world,{load,initializeDecoders:init});await v.settled;
  const body=scene.meshes.find(m=>m.skeleton&&!m.metadata?.moonforestOutline);
  const hull=scene.meshes.find(m=>m.metadata?.moonforestOutline);
  assert.equal(body.metadata.npcLook.outlinePixels,.4);assert.equal(body.metadata.npcLook.plain,true,'her paint as it was made, no line inside her face (user 2026-12-26)');assert.equal(body.metadata.npcLook.interiorStrength,0);
  assert.equal(hull.skeleton,body.skeleton);assert.equal(hull.metadata.outlinePixels,.4);
  assert.equal(v.root.isEnabled(),false);assert.equal(body.isEnabled(),false);
  v.place(3,0,4,.4);v.show(true);
  // The idle is left started and paused by the preparation: shown with it as the first clip, it must run.
  assert.equal(scene.animationGroups.find(g=>g.name==='Idle_4')?.isPlaying,true,'idle as the first clip');
  for(const name of ['Walking','Hand_on_Hip_Gesture','Idle_4']){
   v.play(name);assert.equal(scene.animationGroups.find(g=>g.name===name)?.isPlaying,true,name);
  }
  v.dispose();assert.equal(scene.meshes.length,0);assert.equal(scene.animationGroups.length,0);assert.equal(scene.skeletons.length,0);
 }
});
