import test from 'node:test';
import assert from 'node:assert/strict';
import {DirectionalLight,FreeCamera,MeshBuilder,NullEngine,Scene,ShadowGenerator,StandardMaterial,Vector3} from '@babylonjs/core';
import {releaseCachedRenderLists} from '../src/static-shadow-cache.js';
import {installVillageShadowFade} from '../src/village-shadow-fade.js';

// 0005 (2026-11-29): after village -> plains -> village -> plains a disposed
// village bush stayed in the static cache's _activeMeshes.data. The cache draws
// rarely, so whatever its renderer and its fade hook saw last outlived the map.
function setup(t){
 const engine=new NullEngine(),scene=new Scene(engine);engine.getCaps().instancedArrays=true;new FreeCamera('eye',new Vector3(0,6,-14),scene);
 const light=new DirectionalLight('sun',new Vector3(-.4,-1,-.6),scene);light.position=new Vector3(8,20,12);
 const key={},cache=new ShadowGenerator(256,light,undefined,key);light._shadowGenerators?.delete(key);cache._camera=null;installVillageShadowFade(cache);
 const map=cache.getShadowMap();
 t.after(()=>engine.dispose());
 return {engine,scene,map};
}
function bush(scene,name){const mesh=MeshBuilder.CreateBox(name,{size:1},scene);mesh.material=new StandardMaterial(name+'-m',scene);return mesh;}
const drawn=async(map,times=4)=>{for(let i=0;i<times;i++){map.render(false);await new Promise(r=>setTimeout(r,0));}};

test('a cached draw leaves no meshes in the renderer lists',async t=>{
 const {scene,map}=setup(t),meshes=[bush(scene,'a'),bush(scene,'b'),bush(scene,'c')];
 map.renderList=meshes;await drawn(map);
 const renderer=map._objectRenderer,group=renderer._renderingManager._renderingGroups[0];
 assert.ok(renderer._activeMeshes.data.includes(meshes[0]),'native lists keep the meshes after the draw');
 releaseCachedRenderLists(map);
 assert.equal(renderer._activeMeshes.length,0);assert.equal(renderer._activeMeshes.data.length,0);
 assert.equal(group._opaqueSubMeshes.data.length,0);
 // The next draw works as before.
 map.renderList=[meshes[1]];await drawn(map,1);
 assert.equal(renderer._activeMeshes.length,1);assert.equal(renderer._activeMeshes.data[0],meshes[1]);
 releaseCachedRenderLists(map);releaseCachedRenderLists({});releaseCachedRenderLists(null);
});

// Meshes are made and disposed in helpers: a loop variable left on the test's
// own stack would keep the last one alive and hide the result.
function visit(scene,map,prefix,count,release){
 const meshes=[];for(let i=0;i<count;i++)meshes.push(bush(scene,prefix+i));
 map.renderList=meshes;map.render(false);if(release)releaseCachedRenderLists(map);
 return meshes;
}
function leave(meshes){
 const refs=meshes.map(mesh=>new WeakRef(mesh));
 for(let i=0;i<meshes.length;i++){meshes[i].material.dispose();meshes[i].dispose();}
 meshes.length=0;return refs;
}
async function survivors(release,t){
 const {scene,map}=setup(t);
 // village (26 casters) -> plains (10): the cached draw of the plains is shorter.
 const village=leave(visit(scene,map,'village-',26,release));
 const plains=visit(scene,map,'plains-',10,release);
 for(let i=0;i<4;i++){await new Promise(r=>setTimeout(r,10));globalThis.gc();}
 assert.equal(plains.length,10);
 return village.filter(ref=>ref.deref()).length;
}

test('the previous map\'s casters are collected after a shorter cached draw',{skip:typeof globalThis.gc!=='function'&&'needs --expose-gc'},async t=>{
 assert.ok(await survivors(false,t)>0,'native lists keep the previous map (the 0005 report)');
 assert.equal(await survivors(true,t),0,'a disposed village mesh is still reachable');
});
