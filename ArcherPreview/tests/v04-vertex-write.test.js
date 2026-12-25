// 2026-12-25 ("병목부분 최적화해줘", "품질도 중요해"): a cape, a trail or a rein wrote its vertices with Mesh.updateVerticesData, which throws the vertex array object
// away and marks the material's switches, for every frame. writeVertices puts the same numbers into the same buffer and nothing else.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Mesh,NullEngine,Scene,StandardMaterial,VertexData} from '@babylonjs/core';
import {setDirectVertexWrite,writeVertices} from '../src/vertex-write.js';

function plate(updatable=true){
 const engine=new NullEngine(),scene=new Scene(engine),mesh=new Mesh('plate',scene),data=new VertexData();data.positions=[0,0,0,1,0,0,0,1,0];data.indices=[0,1,2];data.normals=[0,0,1,0,0,1,0,0,1];data.applyToMesh(mesh,updatable);mesh.material=new StandardMaterial('m',scene);
 let marked=0,dropped=0;const mark=mesh._markSubMeshesAsAttributesDirty.bind(mesh),drop=mesh.geometry._disposeVertexArrayObjects.bind(mesh.geometry);mesh._markSubMeshesAsAttributesDirty=()=>{marked++;mark();};mesh.geometry._disposeVertexArrayObjects=()=>{dropped++;drop();};
 return {engine,scene,mesh,get marked(){return marked;},get dropped(){return dropped;}};
}
test('the same numbers arrive in the same buffer, and nothing about the mesh is marked or thrown away',()=>{
 const a=plate(),before=a.mesh.getVertexBuffer('position').getBuffer(),next=new Float32Array([1,2,3,4,5,6,7,8,9]);
 assert.equal(writeVertices(a.mesh,'position',next),true);assert.deepEqual([...a.mesh.getVerticesData('position')],[...next]);assert.equal(a.mesh.getVertexBuffer('position').getBuffer(),before);assert.equal(a.marked,0);assert.equal(a.dropped,0);
 next[0]=42;writeVertices(a.mesh,'position',next);assert.equal(a.mesh.getVerticesData('position')[0],42);
 a.mesh.updateVerticesData('position',next,false);assert.equal(a.marked,1,'the long way does mark: this is what is saved');if(a.mesh.geometry._vertexArrayObjects)assert.equal(a.dropped,1);a.engine.dispose();
});
test('a buffer that is not updatable, is missing or has another length goes the long way; so does everything with the switch off',()=>{
 const fixed=plate(false),next=new Float32Array(9);assert.equal(writeVertices(fixed.mesh,'position',next),false);
 const a=plate();assert.equal(writeVertices(a.mesh,'position',new Float32Array(18)),false);assert.doesNotThrow(()=>writeVertices(a.mesh,'color',new Float32Array(12)));
 setDirectVertexWrite(false);assert.equal(writeVertices(a.mesh,'normal',next),false);setDirectVertexWrite(true);assert.equal(writeVertices(a.mesh,'normal',next),true);
 const said=[];writeVertices({updateVerticesData:(...o)=>said.push(o)},'position',next);assert.deepEqual(said,[['position',next,false,false]],'a stand-in without a geometry');fixed.engine.dispose();a.engine.dispose();
});
test('what moves its vertices every frame uses it',()=>{
 for(const file of ['v03/royal-cape-mesh.js','v03/foresight-fx.js','v03/attack-cue-fx.js','v03/sword-trail-v03.js','v03/wagon-reins.js','v03/riding-reins.js'])assert.match(readFileSync(new URL('../src/'+file,import.meta.url),'utf8'),/writeVertices\(/,file);
});
