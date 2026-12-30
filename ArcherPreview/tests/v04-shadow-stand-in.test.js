// Whatever is prepared while the files of a map come is prepared with its shadows, though nobody casts one yet (src/shadow-stand-in.js, 2026-12-30): sixteen programs of the first load were built without, never seen, and built again with them at its end.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DirectionalLight,HemisphericLight,MeshBuilder,NullEngine,PBRMaterial,ArcRotateCamera,Scene,ShadowGenerator,Vector3} from '@babylonjs/core';
import '../src/babylon-side-effects.js';
import {SceneLighting} from '../src/scene-lighting.js';
import {STAND_IN,standInForShadows} from '../src/shadow-stand-in.js';

function world(standIn){
 const engine=new NullEngine({renderWidth:320,renderHeight:180,textureSize:64,deterministicLockstep:false,lockstepMaxSteps:1}),scene=new Scene(engine);scene.activeCamera=new ArcRotateCamera('c',1,1.2,6,Vector3.Zero(),scene);
 const ambient=new HemisphericLight('moon-sky',new Vector3(0,1,.3),scene),key=new DirectionalLight('moon-key',new Vector3(-.4,-1,-.6),scene),rim=new DirectionalLight('blue-rim',new Vector3(.5,-.3,.7),scene),shadows=new ShadowGenerator(256,key);shadows.usePercentageCloserFiltering=true;
 const lighting=new SceneLighting(scene,{ambient,key,rim,shadows,touchDevice:true,village:true,gameplayV03:true});lighting.setQuality('high');if(standIn)standInForShadows(shadows,scene);
 return {engine,scene,shadows,lighting,list:shadows.getShadowMap().renderList,end(){scene.dispose();engine.dispose();}};
}
const oak=w=>{const mesh=MeshBuilder.CreateSphere('oak',{segments:2},w.scene);mesh.material=new PBRMaterial('bark',w.scene);mesh.material.checkReadyOnEveryCall=true;mesh.material.allowShaderHotSwapping=false;mesh.receiveShadows=true;w.lighting.registerMeshes([mesh]);return mesh;},ask=mesh=>{mesh.material.isReadyForSubMesh(mesh,mesh.subMeshes[0],false);return mesh.subMeshes[0].effect;};

test('a tree asked for before anybody casts a shadow has the program it wears later',()=>{
 for(const standIn of [false,true]){
  const w=world(standIn),tree=oak(w),early=ask(tree);w.shadows.addShadowCaster(MeshBuilder.CreateSphere('somebody',{segments:2},w.scene));tree.material.markDirty();const worn=ask(tree);
  assert.match(String(worn.defines),/#define SHADOWS\b/);assert.equal(/#define SHADOWS\b/.test(String(early.defines)),standIn);assert.equal(early===worn,standIn,'one program instead of two');w.end();
 }
});
test('he is in nobody\'s way: once in the list, never among those who are drawn, given back after somebody has emptied it, and gone with the scene',()=>{
 const w=world(true),one=w.list[0];assert.equal(one.name,STAND_IN);assert.equal(one.isEnabled(),false);assert.equal(one.getTotalVertices(),0);assert.equal(standInForShadows(w.shadows,w.scene),one);assert.equal(w.list.length,1);
 const lists=w.lighting.shadowCasterLists();for(const name of ['all','statics','dynamics'])assert.equal(lists[name].length,0,name);
 const real=MeshBuilder.CreateBox('somebody',{size:1},w.scene);w.shadows.addShadowCaster(real);w.scene.render();assert.deepEqual([...w.lighting.shadowCasterLists().all].map(mesh=>mesh.name),['somebody']);
 w.list.length=0;standInForShadows(w.shadows,w.scene);assert.deepEqual(w.list.map(mesh=>mesh.name),[STAND_IN]);const n=w.scene.meshes.length;standInForShadows(w.shadows,w.scene);assert.equal(w.scene.meshes.length,n);
 w.end();assert.ok(one.isDisposed());assert.equal(standInForShadows(null,w.scene),null);
});
