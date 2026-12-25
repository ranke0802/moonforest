import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {ArcRotateCamera,NullEngine,PBRMaterial,Scene,Vector3} from '@babylonjs/core';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import '@babylonjs/loaders/glTF/index.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {coverPreparation} from '../src/boss-preparation.js';
import {PROP_MODELS,loadPropModel,createModelItemVisual,createForgeModels} from '../src/v03/prop-models.js';
import {ACTOR_VISUALS} from '../src/v03/placeholder-actor.js';
import {createForgeBench} from '../src/v03/forge-bench.js';
import {createSceneryItems,SCENERY_ITEMS} from '../src/v03/scenery-items.js';

// 2026-12-02 (user): Tripo characters and Meshy smart-mesh items from the 2026-12-02 concept sheets,
// painted like the residents (no PBR), outline per model, KTX2 colour only, Meshopt geometry.
const glb=id=>{const bytes=readFileSync(PROP_MODELS[id].url);return {bytes,json:JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))};};
const BIN_START=bytes=>20+bytes.readUInt32LE(12)+8;
// Triangle budgets (CLAUDE.md: gear near the soldier's sword, 3,148; bench pieces and story props a few thousand).
const BUDGET={'halian-sword':3200,'halian-armor':3400,'joachim-shroud':5000,'inn-sign':1000,'watch-bell':1000,'watch-blanket':1200,moonwort:1000,'forge-anvil':4000,'forge-hammer':1200,'forge-leather-coat':5200,'forge-hunter-coat':5200,'forge-guard-armor':5200,
 'goddess-fork':4600,'goddess-statue':5000,'suppressor-whole':5000,'suppressor-broken':5000,'holy-emblem':2100};

test('shipped item models: KTX2 colour only, Meshopt geometry, triangle and texture budgets',()=>{
 assert.deepEqual(Object.keys(BUDGET).sort(),Object.keys(PROP_MODELS).sort());
 for(const id of Object.keys(PROP_MODELS)){
  const {bytes,json}=glb(id);
  assert.deepEqual(new Set(json.extensionsRequired),new Set(['KHR_texture_basisu','EXT_meshopt_compression']),id);
  assert.equal(json.images.length,1,id);assert.equal(json.images[0].mimeType,'image/ktx2',id);
  for(const material of json.materials){
   for(const unused of ['normalTexture','occlusionTexture','emissiveTexture'])assert.equal(material[unused],undefined,`${id} ${unused}`);
   assert.equal(material.pbrMetallicRoughness?.metallicRoughnessTexture,undefined,id);
  }
  let triangles=0;for(const mesh of json.meshes)for(const p of mesh.primitives)triangles+=json.accessors[p.indices].count/3;
  assert.ok(triangles<=BUDGET[id],`${id}: ${triangles} triangles`);
  const view=json.bufferViews[json.images[0].bufferView],at=BIN_START(bytes)+(view.byteOffset??0);
  assert.equal(bytes.toString('latin1',at+1,at+7),'KTX 20',id);
  const width=bytes.readUInt32LE(at+20),levels=bytes.readUInt32LE(at+40);
  // Inn sign: the user's original 2K paint is kept (2026-12-02, "원본 그대로").
  assert.ok(width<=(id==='inn-sign'?2048:1024),`${id}: ${width}`);assert.ok(levels>1,`${id}: mipmaps`);
  // Zstandard over UASTC, as every colour map here; 1 would be ETC1S (it blotches, CLAUDE.md).
  assert.equal(bytes.readUInt32LE(at+44),2,`${id}: UASTC`);
 }
});

async function decoders(){
 await MeshoptDecoder.ready;
 const saved=MeshoptCompression._Default;
 MeshoptCompression._Default={decodeGltfBufferAsync:async(input,count,stride,mode,filter)=>{
  const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,input,mode,filter);return out;
 },dispose(){}};
 return ()=>{MeshoptCompression._Default=saved;};
}
// The shipped binary decoded with the real Meshopt extension, in owned-model.js's shape. Only the
// KTX2 upload needs a GPU, so each mesh gets a blank PBR material for the painted look to replace.
let loads=0;
async function load(scene,url){
 loads++;
 const container=await readBinaryMapContainer(scene,readFileSync(fileURLToPath(url)),'',{skipMaterials:true,fileName:url.pathname.split('/').pop()});
 const extra=new Set();
 for(const mesh of container.meshes)if(mesh.getTotalVertices()>0){const paint=new PBRMaterial('headless paint',scene);mesh.material=paint;extra.add(paint);}
 container.addAllToScene();
 const nodes=new Set([...container.meshes,...container.transformNodes]),rootNodes=[...nodes].filter(node=>!nodes.has(node.parent));
 const meshes=container.meshes.slice();
 return {meshes,transformNodes:container.transformNodes,skeletons:container.skeletons,animationGroups:container.animationGroups,rootNodes,
  own:material=>extra.add(material),
  dispose(){for(const mesh of meshes)if(!mesh.isDisposed())mesh.dispose(false,false);container.dispose();for(const m of extra)m.dispose(false,false);extra.clear();}};
}
// The scene's PBR lookup table (scene.environmentBRDFTexture) is made once by the first PBR material
// in the scene and kept by the scene; it is not counted as a model's.
const counts=scene=>({meshes:scene.meshes.length,materials:scene.materials.length,textures:scene.textures.filter(x=>x!==scene.environmentBRDFTexture).length,geometries:scene.geometries.length,
 transformNodes:scene.transformNodes.length,disposeObservers:scene.onDisposeObservable.observers.length});

test('every item model loads painted (no PBR lighting), with its outline, and leaves nothing behind over four visits',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const restore=await decoders(),release=coverPreparation();t.after(()=>{release();restore();scene.dispose();engine.dispose();});
 for(const id of Object.keys(PROP_MODELS)){
  const asset=await loadPropModel(scene,id,{load});
  const drawn=asset.meshes.filter(m=>m.getTotalVertices()>0&&!m.metadata?.moonforestOutline);
  assert.ok(drawn.length>=1,id);
  for(const mesh of drawn){assert.equal(mesh.isPickable,false,id);assert.equal(mesh.receiveShadows,false,id);assert.equal(mesh.material.unlit,true,`${id} painted`);}
  const hulls=asset.meshes.filter(m=>m.metadata?.moonforestOutline);
  assert.equal(hulls.length>0,PROP_MODELS[id].outline!=null,`${id} outline`);
  asset.dispose();
 }
 // The same model four times: the scene's counts settle after the first visit (shared ink material).
 const steady=[];
 for(let visit=0;visit<4;visit++){const asset=await loadPropModel(scene,'halian-sword',{load});asset.dispose();steady.push(counts(scene));}
 for(const after of steady.slice(1))assert.deepEqual(after,steady[0]);
 assert.equal(scene.meshes.length,0);assert.equal(scene.geometries.length,0);
});

test('a story item shows its model, or the block when the model cannot load, and both dispose cleanly',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const restore=await decoders(),release=coverPreparation();t.after(()=>{release();restore();scene.dispose();engine.dispose();});
 for(const key of ['clue-sword','clue-armor','joachim-shroud'])assert.ok(PROP_MODELS[ACTOR_VISUALS[key].model],key);
 const spec=ACTOR_VISUALS['clue-sword'];let blocks=0;
 const block=()=>{blocks++;return {root:{parent:null,dispose(){}},meshes:[],dispose(){}};};
 const shown=createModelItemVisual(scene,'clue-sword','forest-sword',spec,block,{load});
 assert.ok(shown.settled instanceof Promise);await shown.settled;
 assert.equal(blocks,0);assert.ok(shown.meshes.length>0);assert.ok(shown.meshes.every(m=>m.parent===shown.root||m.parent?.parent===shown.root||m.metadata?.moonforestOutline));
 shown.place(1,2,3,.5);assert.equal(shown.root.position.y,2);
 shown.dispose();assert.equal(scene.meshes.length,0);
 const warn=t.mock.method(console,'warn',()=>{});
 const failed=createModelItemVisual(scene,'clue-sword','forest-sword',spec,block,{load:async()=>{throw new Error('offline');}});
 await failed.settled;assert.equal(blocks,1);assert.equal(warn.mock.callCount(),1);failed.dispose();
 // Disposed before the model arrived: the model is released on arrival, not attached.
 const early=createModelItemVisual(scene,'clue-sword','forest-sword',spec,block,{load});early.dispose();await early.settled;
 assert.equal(scene.meshes.length,0);assert.equal(scene.transformNodes.length,0);
});

test('the forge bench draws copies of the shop session models; the bench and the session each release their own',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const restore=await decoders(),release=coverPreparation();t.after(()=>{release();restore();scene.dispose();engine.dispose();});
 const camera=new ArcRotateCamera('play',.6,1.1,11,new Vector3(2,1,5),scene);
 const canvas={getBoundingClientRect:()=>({left:0,top:0,width:1280,height:720})};
 // Four shop sessions: after the first (scene-wide ink and look caches), nothing grows.
 const rounds=[];
 for(let round=0;round<4;round++){
 const session=createForgeModels(scene,{load}),core=await session.ready;
 // A sword's bench waits for the anvil and hammer only; an armour model loads when that piece is asked for.
 assert.deepEqual(Object.keys(core.armor),[]);assert.ok(session.settledFor('field-sword'));assert.equal(session.settledFor('leather-coat'),false);
 for(const itemId of ['leather-coat','hunter-coat','guard-armor'])assert.equal(await session.piece(itemId),core);
 const models=core;assert.ok(session.settledFor('guard-armor'));
 for(const mesh of [models.anvil,models.hammer,...Object.values(models.armor)]){assert.ok(mesh?.geometry);assert.equal(mesh.isEnabled(false),false,'templates are never drawn');}
 for(const itemId of ['leather-coat','hunter-coat','guard-armor']){
  const bench=createForgeBench({scene,camera,canvas,slot:'armor',itemId,models});
  assert.equal(scene.getMeshByName('v03-forge-anvil').geometry,models.anvil.geometry);
  // 2026-12-02 (browser check): the model stands on its foot; its face goes to the strike plane (y 0).
  {const copy=scene.getMeshByName('v03-forge-anvil'),top=models.anvil.getBoundingInfo().boundingBox.maximum.y;
   assert.ok(top>.5,'the shipped anvil stands above its origin: '+top);assert.ok(Math.abs(copy.position.y+top)<1e-6);}
  assert.equal(scene.getMeshByName('v03-forge-hammer').geometry,models.hammer.geometry);
  assert.equal(scene.getMeshByName('v03-forge-armor').geometry,models.armor[itemId].geometry,itemId);
  assert.equal(scene.getMeshByName('v03-forge-armor').material,models.armor[itemId].material);
  bench.dispose();
  assert.equal(models.anvil.geometry.isDisposed?.()??false,false,'the session keeps its geometry');assert.ok(scene.materials.includes(models.anvil.material));
 }
 // Without models (still loading or failed) the bench keeps its own drawn pieces.
 const plain=createForgeBench({scene,camera,canvas,slot:'armor',itemId:'leather-coat'});
 assert.notEqual(scene.getMeshByName('v03-forge-anvil').geometry,models.anvil.geometry);plain.dispose();
 session.dispose();rounds.push(counts(scene));
 }
 for(const after of rounds.slice(1))assert.deepEqual(after,rounds[0]);
 assert.equal(scene.meshes.length,0);assert.equal(scene.geometries.length,0);
});

test('the inn sign hangs on the guest wing in the village only and goes with the visit',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const restore=await decoders(),release=coverPreparation();t.after(()=>{release();restore();scene.dispose();engine.dispose();});
 assert.deepEqual(SCENERY_ITEMS.map(item=>item.id),['inn-sign','watch-bell','watch-blanket']);
 const plains=createSceneryItems(scene,'great-plains',{load});assert.equal(plains.settled,null);plains.dispose();
 const rounds=[];
 for(let visit=0;visit<4;visit++){
  const village=createSceneryItems(scene,'village',{heightAt:(x,z)=>x===-8.65&&z===11.45?4:0,load});
  await village.settled;assert.equal(village.count,3);
  const root=scene.getTransformNodeByName('v03-scenery-inn-sign');
  assert.equal(root.position.y,4+SCENERY_ITEMS[0].lift);
  const drawn=scene.meshes.filter(m=>m.getTotalVertices()>0&&!m.metadata?.moonforestOutline&&m.isDescendantOf(root));
  assert.ok(drawn.length>0&&drawn.every(m=>m.isWorldMatrixFrozen),'static: world matrices frozen');
  // The wall plate (the model's -x end) touches the guest wing's east wall.
  let west=Infinity;for(const m of drawn){m.refreshBoundingInfo();west=Math.min(west,m.getBoundingInfo().boundingBox.minimumWorld.x);}
  assert.ok(Math.abs(west-(-6.844))<.03,`plate at ${west}`);
  village.dispose();
  // Disposed while loading: nothing is attached afterwards.
  const quick=createSceneryItems(scene,'village',{load});quick.dispose();await quick.settled;
  rounds.push(counts(scene));
 }
 // After the first visit (scene-wide ink and look caches) nothing grows.
 for(const after of rounds.slice(1))assert.deepEqual(after,rounds[0]);
 assert.equal(scene.meshes.length,0);assert.equal(scene.geometries.length,0);
 assert.ok(loads>0);
});
