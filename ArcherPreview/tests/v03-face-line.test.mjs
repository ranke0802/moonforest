// Lines of a face that go with the view (face-line.js): the jaw on the camera's side, one mesh, written only when something changed.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';import {Scene} from '@babylonjs/core/scene.js';import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';import {Vector3} from '@babylonjs/core/Maths/math.vector.js';import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {FACE_LINE,createFaceLine,lineArrays,lineStrength} from '../src/v03/face-line.js';
const spec=JSON.parse(readFileSync(new URL('../src/v03/data/face-line-joachim.json',import.meta.url)));
const [right,left]=spec.rows;
test('the jaw shows on the camera side only, not from the front, whole from 35 to 90 degrees',()=>{
 for(const [row,sign] of [[left,1],[right,-1]]){
  assert.equal(lineStrength(row,0,1),0);assert.equal(lineStrength(row,-60*sign,1),0);assert.equal(lineStrength(row,10*sign,1),0);
  const at20=lineStrength(row,20*sign,1);assert.ok(at20>.1&&at20<.6);for(const yaw of [35,45,70,90,110])assert.ok(lineStrength(row,yaw*sign,1)>.999);assert.equal(lineStrength(row,160*sign,1),0);
 }
 assert.equal(lineStrength(left,45,FACE_LINE.far+1),0);
});
test('it comes in without a jump',()=>{let last=0;for(let yaw=0;yaw<=180;yaw+=.5){const s=lineStrength(left,yaw,1);assert.ok(Math.abs(s-last)<.05);last=s;}});
test('a row may belong to the far side and be there from the front',()=>{const row={side:1,shows:'away',front:.3};assert.ok(Math.abs(lineStrength(row,0)-.3)<1e-9);assert.ok(lineStrength(row,-45)>.99);assert.equal(lineStrength(row,45),0);});
test('the ribbons: closed at both ends, within the head, small',()=>{
 const {positions,indices,spans}=lineArrays(spec.rows);assert.equal(spans.length,2);assert.ok(indices.length/3<700);assert.ok(positions.length===spec.rows.reduce((n,r)=>n+r.p.length,0));
 for(const row of spec.rows){assert.equal(row.a[1],0);assert.equal(row.a.at(-2),0);assert.ok(row.a.every(a=>a>=0&&a<=1));assert.ok(row.i.every(i=>i<row.a.length));}
});
test('one mesh; written when the view changes, not every frame; gone with dispose',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const camera=new FreeCamera('c',new Vector3(0,1.6,2),scene),head=new TransformNode('mixamorig:Head',scene),meshes=scene.meshes.length,materials=scene.materials.length;
 const line=createFaceLine({scene,head,spec:{...spec,center:[0,0,0]}});assert.equal(scene.meshes.length,meshes+1);
 let writes=0;const chip=line.mesh.getEngine(),lists=['color','uv'].map(kind=>line.mesh.getVertexBuffer(kind)?.getBuffer()),own=chip.updateDynamicVertexBuffer;chip.updateDynamicVertexBuffer=function(list,...a){if(lists.includes(list))writes++;return own.call(this,list,...a);};
 const look=(yaw)=>{camera.position.set(2*Math.sin(yaw*Math.PI/180),0,2*Math.cos(yaw*Math.PI/180));camera.computeWorldMatrix(true);line.update(camera);};
 look(0);assert.equal(line.mesh.isVisible,false);look(60);assert.equal(line.mesh.isVisible,true);assert.deepEqual(line.strengths,[0,1]);const before=writes;for(let k=0;k<20;k++)look(60);assert.equal(writes,before);look(-60);assert.deepEqual(line.strengths,[1,0]);
 line.dispose();assert.equal(scene.meshes.length,meshes);assert.equal(scene.materials.length,materials);assert.equal(scene.onBeforeCameraRenderObservable.hasObservers(),false);engine.dispose();
});
test('no line for a face without rows',()=>assert.equal(createFaceLine({scene:null,head:{},spec:{rows:[]}}),null));
