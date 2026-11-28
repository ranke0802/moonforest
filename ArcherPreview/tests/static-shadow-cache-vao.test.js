import test from 'node:test';
import assert from 'node:assert/strict';
import {DirectionalLight,FreeCamera,MeshBuilder,NullEngine,Scene,ShadowGenerator,StandardMaterial,Vector3} from '@babylonjs/core';
import {isolateCachedVertexArrays} from '../src/static-shadow-cache.js';
import {prepareVillageInstancing} from '../src/village-instancing.js';
import {installVillageShadowFade} from '../src/village-shadow-fade.js';

// 0001 (2026-11-29): village meshes keep per-pass instance buffers, Babylon one
// VAO cache per mesh keyed by effect. The static shadow cache and the live
// shadow map share the effect. NullEngine has no VAOs; record what each draw binds.
function setup(t,{isolate}){
 const engine=new NullEngine(),caps=engine.getCaps();caps.instancedArrays=true;caps.vertexArrayObject=true;
 const io={bound:null,recorded:0,released:0};
 engine.recordVertexArrayObject=(buffers,index,effect,override)=>{io.recorded++;return {world0:override?.world0??buffers.world0,effect};};
 engine.bindVertexArrayObject=vao=>{io.bound=vao;};
 engine.releaseVertexArrayObject=()=>{io.released++;};
 const scene=new Scene(engine);new FreeCamera('eye',new Vector3(0,6,-14),scene);
 const light=new DirectionalLight('sun',new Vector3(-.4,-1,-.6),scene);light.position=new Vector3(8,20,12);
 const live=new ShadowGenerator(256,light);installVillageShadowFade(live);
 const key={},cache=new ShadowGenerator(256,light,undefined,key);light._shadowGenerators?.delete(key);cache._camera=null;
 installVillageShadowFade(cache);if(isolate)isolateCachedVertexArrays(cache);
 const tree=MeshBuilder.CreateBox('tree',{size:2},scene);tree.material=new StandardMaterial('bark',scene);
 prepareVillageInstancing([tree]);tree.isVisible=false;
 const moving=tree.createInstance('moving'),still=tree.createInstance('still');moving.position.x=-4;still.position.x=4;
 live.getShadowMap().renderList=[moving];cache.getShadowMap().renderList=[still];
 const draws=[],native=tree._processRendering;
 tree._processRendering=function(...args){
  const result=native.apply(this,args),pass=engine.currentRenderPassId;
  if(args[5])draws.push({pass,bound:io.bound?.world0,own:tree._userInstancedBuffersStorage.renderPasses?.[pass]?.world0,effect:io.bound?.effect});
  return result;
 };
 const frame=()=>{scene.render();cache.getShadowMap().render(false);};
 t.after(()=>engine.dispose());
 return {engine,scene,tree,live,cache,io,draws,frame,livePass:()=>live.getShadowMap().renderPassId,cachePass:()=>cache.getShadowMap().renderPassId};
}
const settle=async world=>{for(let i=0;i<20&&world.draws.length<4;i++){world.frame();await new Promise(r=>setTimeout(r,0));}};

test('native: each shadow pass can bind the other pass instance buffers through the shared VAO',async t=>{
 const world=setup(t,{isolate:false});await settle(world);
 world.draws.length=0;world.frame();world.frame();
 const cached=world.draws.filter(d=>d.pass===world.cachePass()),live=world.draws.filter(d=>d.pass===world.livePass());
 assert.ok(cached.length&&live.length,'both passes drew instances');
 assert.equal(cached[0].effect.key,live[0].effect.key,'the two passes share one shadow effect');
 // Whichever shadow pass recorded the VAO first, the other one draws with its
 // instance buffers (here the cached pass recorded first while the live effect compiled).
 const foreign=[...cached,...live].filter(d=>d.bound!==d.own);
 assert.ok(foreign.length>0,'no pass drew with another pass buffers');
 for(const d of foreign)assert.equal(d.bound,(d.pass===world.cachePass()?live:cached)[0].own);
});

test('isolated: every pass binds its own instance buffers, frame after frame',async t=>{
 const world=setup(t,{isolate:true});await settle(world);
 world.draws.length=0;for(let i=0;i<4;i++)world.frame();
 assert.ok(world.draws.length>=8);
 for(const d of world.draws)assert.equal(d.bound,d.own,`pass ${d.pass} bound another pass's buffer`);
 assert.notEqual(world.cachePass(),world.livePass());
});

test('isolated: an invalidation outside the cached pass drops the cached VAOs too',async t=>{
 const world=setup(t,{isolate:true});await settle(world);world.frame();
 const before=world.io.released;
 world.tree._invalidateInstanceVertexArrayObject();// e.g. geometry promoted by streaming
 world.draws.length=0;world.frame();
 assert.ok(world.io.released>before,'cached VAOs released');
 for(const d of world.draws)assert.equal(d.bound,d.own);
});

test('isolated: disposing the mesh releases the cached VAOs; the live dictionary is restored after each draw',async t=>{
 const world=setup(t,{isolate:true});await settle(world);world.frame();
 const storage=world.tree._userInstancedBuffersStorage,liveVaos=storage.vertexArrayObjects;
 world.cache.getShadowMap().render(false);
 assert.equal(storage.vertexArrayObjects,liveVaos,'live dictionary back in place');
 const before=world.io.released;world.tree.dispose();
 assert.ok(world.io.released>before);
});

test('isolated: meshes with the default shared instance storage are left alone',async t=>{
 const world=setup(t,{isolate:true});
 const plain=MeshBuilder.CreateBox('plain',{size:1},world.scene);plain.material=new StandardMaterial('p',world.scene);
 const copy=plain.createInstance('copy');world.cache.getShadowMap().renderList=[copy];
 await settle(world);for(let i=0;i<3;i++)world.frame();
 const storage=plain._userInstancedBuffersStorage;
 assert.equal(plain._instanceDataStorage.useMonoDataStorageRenderPass,true);
 // Not diverted: the cached pass recorded into the mesh's own (only) dictionary.
 assert.ok(storage&&Object.keys(storage.vertexArrayObjects).length>0);
});
