// All meshes are laid out alike in the memory (src/same-shape.js): whatever is done to them in whatever order, and nothing reads another value than before.
import test from 'node:test';
import assert from 'node:assert/strict';
import v8 from 'node:v8';
import {Mesh,MeshBuilder,NullEngine,Scene,StandardMaterial,Vector3} from '@babylonjs/core';
import '@babylonjs/core/Rendering/outlineRenderer.js';
import '@babylonjs/core/Rendering/boundingBoxRenderer.js';
import '@babylonjs/core/Engines/AbstractEngine/abstractEngine.query.js';
import {BIN,LATER_ON_A_MESH,LATER_ON_AN_INSTANCE,ROW,sameShape} from '../src/same-shape.js';
v8.setFlagsFromString('--allow-natives-syntax');const alike=new Function('a','b','return %HaveSameMap(a,b)'),fast=new Function('a','return %HasFastProperties(a)');
const shapes=list=>{const kinds=[];for(const one of list)if(!kinds.some(kind=>alike(kind,one)))kinds.push(one);return kinds.length;};
const place=t=>{const engine=new NullEngine();engine.getCaps().instancedArrays=true;const scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});return scene;};

test('meshes that were given their properties in different orders have one layout, and so have their instances',t=>{
 assert.equal(sameShape,true);const scene=place(t),paint=new StandardMaterial('paint',scene),made=[],copies=[];
 const ways=[mesh=>{mesh.renderOutline=true;},mesh=>{mesh.registerInstancedBuffer('shade',1);},mesh=>{mesh.showBoundingBox=false;},mesh=>{mesh.occlusionType=1;},mesh=>{mesh.setPivotPoint(new Vector3(1,0,0));},mesh=>{mesh.edgesShareWithInstances=false;},
  mesh=>{mesh.thinInstanceSetBuffer?.('matrix',new Float32Array(16),16);},mesh=>{mesh._delayInfo=['position'];},mesh=>{mesh[BIN]={};},mesh=>{mesh[ROW]={};},mesh=>{mesh.renderOverlay=true;}];
 for(let i=0;i<60;i++){
  const mesh=i%7===0?new Mesh('empty'+i,scene):MeshBuilder.CreateBox('box'+i,{size:1},scene);mesh.material=paint;let k=i*37%ways.length;
  for(let n=0;n<4;n++){k=(k+1+i%5)%ways.length;if(mesh.geometry||k>5)ways[k](mesh);}
  made.push(mesh);if(mesh.geometry&&i%3===0){const one=mesh.createInstance('one'+i);if(i%2)one.registerInstancedBuffer?.('x',1);one._villageLodOwned=i%4===0;one._villageLod=mesh;one._villageLodUntil=i;one._currentLOD=mesh;copies.push(one);}
  if(i%5===0)made.push(mesh.clone('copy'+i));
 }
 assert.equal(shapes(made),1,`${shapes(made)} layouts of ${made.length} meshes`);assert.equal(shapes(copies),1,`${shapes(copies)} layouts of ${copies.length} instances`);assert.ok(made.every(fast)&&copies.every(fast));
});
test('what is there from the start reads as it did when it was not there, and taking a mesh out and in again wipes nothing',t=>{
 const scene=place(t),mesh=MeshBuilder.CreateBox('box',{size:1},scene),empty=new Mesh('empty',scene),one=mesh.createInstance('one');
 for(const name of LATER_ON_A_MESH)assert.equal(empty[name],undefined,String(name));for(const name of LATER_ON_AN_INSTANCE)assert.equal(one[name],undefined,String(name));
 assert.equal(!!empty.renderOutline,false);assert.equal(!!empty.showBoundingBox,false);assert.equal(empty.subMeshes?.length,undefined);assert.equal(empty.getTotalVertices(),0);
 mesh.registerInstancedBuffer('shade',1);mesh.instancedBuffers.shade=.5;one.instancedBuffers.shade=.25;mesh[ROW]='row';one._villageLodOwned=true;const parts=mesh.subMeshes;
 scene.removeMesh(mesh);scene.addMesh(mesh);scene.removeMesh(one);scene.addMesh(one);assert.equal(mesh.instancedBuffers.shade,.5);assert.equal(one.instancedBuffers.shade,.25);assert.equal(mesh[ROW],'row');assert.equal(one._villageLodOwned,true);assert.equal(mesh.subMeshes,parts);
 const copy=mesh.clone('copy');assert.equal(copy.subMeshes.length,1);assert.notEqual(copy.subMeshes,parts);assert.equal(copy[ROW],undefined,'a copy has no row of its own yet');assert.equal(copy.geometry,mesh.geometry);
});
