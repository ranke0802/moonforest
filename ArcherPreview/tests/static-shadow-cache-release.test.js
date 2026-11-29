import test from 'node:test';
import assert from 'node:assert/strict';
import {DirectionalLight,FreeCamera,MeshBuilder,NullEngine,Scene,ShadowGenerator,StandardMaterial,Vector3} from '@babylonjs/core';
import {readFileSync} from 'node:fs';
import {releaseCachedRenderLists} from '../src/static-shadow-cache.js';
import {SceneLighting} from '../src/scene-lighting.js';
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

// 0007 (2026-11-29): the live shadow pass draws every frame, but its arrays keep
// the casters of the left map's busiest frame past the current length.
function liveSetup(t){
 const engine=new NullEngine(),scene=new Scene(engine);new FreeCamera('eye',new Vector3(0,6,-14),scene);
 const light=new DirectionalLight('sun',new Vector3(-.4,-1,-.6),scene);light.position=new Vector3(8,20,12);
 const live=new ShadowGenerator(256,light);t.after(()=>engine.dispose());
 return {scene,map:live.getShadowMap(),live};
}
// Counted in the renderer's own arrays (the owner Astra found), not by WeakRef:
// in Node a WeakRef made in the same job can keep its target past a GC.
function disposedInLists(map){
 const renderer=map._objectRenderer,lists=[renderer._activeMeshes];
 for(const group of renderer._renderingManager._renderingGroups)if(group)lists.push(group._opaqueSubMeshes,group._alphaTestSubMeshes,group._transparentSubMeshes,group._depthOnlySubMeshes);
 let count=0;for(const list of lists)for(const item of list.data)if(item&&(item.isDisposed?.()||item.getMesh?.().isDisposed?.()))count++;
 return count;
}
function liveRun(release,t){
 const {scene,map,live}=liveSetup(t);
 const lighting={shadows:live,staticShadows:{released:0,releaseLists(){this.released++;}}};
 leave(visit(scene,map,'village-',26,false));
 // Map replaced: the transition releases the left map, then the new map draws.
 if(release){SceneLighting.prototype.releaseRenderLists.call(lighting);assert.equal(lighting.staticShadows.released,1);}
 visit(scene,map,'plains-',10,false);visit(scene,map,'plains-again-',10,false);
 assert.equal(map._objectRenderer._activeMeshes.length,10,'the arriving map still draws its casters');
 return disposedInLists(map);
}
test('replacing the map releases the live shadow pass\'s previous casters',t=>{
 assert.ok(liveRun(false,t)>0,'native live lists keep the left map (the 0007 report)');
 assert.equal(liveRun(true,t),0,'a disposed village mesh is still in the live pass lists');
});
test('replaceWorldMap releases the render lists once, after the old ground goes',()=>{
 const source=readFileSync(new URL('../src/world.js',import.meta.url),'utf8');
 const body=source.slice(source.indexOf('export function replaceWorldMap'),source.indexOf('world.ground=createTerrainGround',source.indexOf('export function replaceWorldMap')));
 assert.ok(body.indexOf('world.ground.dispose()')<body.indexOf('world.lighting?.releaseRenderLists?.()'),'release after the left ground is disposed');
});
