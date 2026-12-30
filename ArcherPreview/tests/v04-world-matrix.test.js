// The short way to a node's world matrix (src/world-matrix.js) against Babylon's own: twin trees are put through the same life (moves, turns, marks, asks with and
// without force, new parents, uneven sizes, frozen and thawed, billboards, pivots, new frames), and every answer must be the same number, to the last bit (only 0 and -0 count as
// one, as in every comparison of the game's code).
import test from 'node:test';
import assert from 'node:assert/strict';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
const ENGINE=TransformNode.prototype.computeWorldMatrix,ENGINES_MARK=TransformNode.prototype.markAsDirty;
const {setFastWorldMatrix,worldMatrices}=await import('../src/world-matrix.js');
const {Mesh}=await import('@babylonjs/core/Meshes/mesh.js');
const {NullEngine}=await import('@babylonjs/core/Engines/nullEngine.js');
const {Scene}=await import('@babylonjs/core/scene.js');
const {FreeCamera}=await import('@babylonjs/core/Cameras/freeCamera.js');
const {Matrix,Quaternion,Vector3}=await import('@babylonjs/core/Maths/math.vector.js');

const dice=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function twin(count,random){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new FreeCamera('c',new Vector3(3,2,-7),scene);
 const nodes=[];for(let i=0;i<count;i++){const node=random()<.25?new Mesh('m'+i,scene):new TransformNode('n'+i,scene);if(i&&random()<.95)node.parent=nodes[Math.max(0,i-1-Math.floor(random()*3))];if(random()<.8)node.rotationQuaternion=new Quaternion();nodes.push(node);}
 return {engine,scene,nodes};
}
// One thing that happens to a tree; the dice are thrown before, so both twins get the same.
function happen(tree,kind,i,j,r){
 const node=tree.nodes[i];
 switch(kind){
  case 0:node.position.set(r[0]*4-2,r[1],r[2]*4-2);break;
  case 1:if(node.rotationQuaternion)node.rotationQuaternion.copyFromFloats(r[0]-.5,r[1]-.5,r[2]-.5,r[3]).normalize();else node.rotation.set(r[0]*6-3,r[1]*6-3,r[2]);break;
  case 2:node.position.copyFrom(node.position);node.markAsDirty();break;                     // marked, nothing new
  case 3:return node.computeWorldMatrix(true);
  case 4:return node.computeWorldMatrix();
  case 5:tree.scene.incrementRenderId();break;
  case 6:if(r[0]<.5)node.scaling.set(1+r[1]*.2,1,1);else node.scaling.setAll(r[1]<.5?1:1.1);break;
  case 7:{const parent=tree.nodes[j];if(j<i)node.parent=r[0]<.1?null:parent;break;}
  case 8:return node.getAbsolutePosition();
  case 9:node.getWorldMatrix().isIdentity();break;                                            // the engine remembers an identity
  case 10:node.position._x+=r[0]<.5?0:.01;break;                                              // written past the marks, as the poses do
  case 11:if(r[0]<.2)node.freezeWorldMatrix();else node.unfreezeWorldMatrix();break;
  case 12:if(r[0]<.1)node.billboardMode=node.billboardMode?0:7;break;
  case 13:if(r[0]<.1)node.setPivotPoint(new Vector3(r[1],0,r[2]));break;
  case 14:return node.absoluteRotationQuaternion;
  case 15:node.position.setAll(0);node.scaling.setAll(1);if(node.rotationQuaternion)node.rotationQuaternion.copyFromFloats(0,0,0,1);else node.rotation.setAll(0);break;
  case 16:node.scalingDeterminant=r[0]<.2?-1:1;node.markAsDirty();break;
  case 17:node.setEnabled(r[0]<.8);break;
 }
}
const numbers=value=>value?.m?[...value.m]:value?[value.x,value.y,value.z,value.w??0]:[];
// "No drawing has this node yet": the engine writes MAX_VALUE, whole-numbers.js -1 (the number a node starts with).
const undrawn=node=>node._currentRenderId===Number.MAX_VALUE||node._currentRenderId===-1;
const state=node=>[...node._worldMatrix.m,...node._localMatrix.m,node._absolutePosition.x,node._absolutePosition.y,node._absolutePosition.z,node._nonUniformScaling?1:0,node._worldMatrix.determinant(),node.isSynchronized()?1:0,node._isDirty?1:0,undrawn(node)?1:0];
function live(seed,steps,forced){
 const a=twin(60,dice(seed)),b=twin(60,dice(seed)),random=dice(seed+1);let compared=0,returned=0;const {computeWorldMatrix:FAST,markAsDirty:FAST_MARK}=TransformNode.prototype;
 const old=f=>{Object.assign(TransformNode.prototype,{computeWorldMatrix:ENGINE,markAsDirty:ENGINES_MARK});try{return f();}finally{Object.assign(TransformNode.prototype,{computeWorldMatrix:FAST,markAsDirty:FAST_MARK});}};
 try{
  for(let k=0;k<steps;k++){
   const kind=random()<forced?3:Math.floor(random()*18),i=Math.floor(random()*60),j=Math.floor(random()*60),r=[random(),random(),random(),random()];
   const x=numbers(old(()=>happen(a,kind,i,j,r))),y=numbers(happen(b,kind,i,j,r));returned+=x.length;
   for(let n=0;n<x.length;n++)if(x[n]!==y[n])assert.fail(`step ${k} kind ${kind}: ${x[n]} is ${y[n]}`);
   if(k%7===0)for(let n=0;n<60;n++){const p=a.nodes[n],q=b.nodes[n];if(p._isDirty!==q._isDirty||undrawn(p)!==undrawn(q))assert.fail(`step ${k}, node ${n}: not marked alike`);compared+=2;}
   // Now and then the whole tree is asked, as a drawn frame does.
   if(k%25===0){old(()=>{for(const node of a.nodes)node.computeWorldMatrix();});for(const node of b.nodes)node.computeWorldMatrix();
    for(let n=0;n<60;n++){const p=state(a.nodes[n]),q=state(b.nodes[n]);for(let m=0;m<p.length;m++){compared++;if(p[m]!==q[m])assert.fail(`step ${k}, node ${n}, number ${m}: ${p[m]} is ${q[m]}`);}}}
  }
 }finally{a.scene.dispose();a.engine.dispose();b.scene.dispose();b.engine.dispose();}
 return {compared,returned};
}
test('every world matrix is the engine\'s to the last bit, through a long life of a tree',t=>{
 worldMatrices.made=worldMatrices.kept=worldMatrices.engine=0;let compared=0,returned=0;
 for(let seed=1;seed<=40;seed++){const r=live(seed*97,2500,seed%2?.3:0);compared+=r.compared;returned+=r.returned;}
 t.diagnostic(`${compared+returned} numbers alike; made ${worldMatrices.made}, kept ${worldMatrices.kept}, by the engine's way ${worldMatrices.engine}`);
 assert.ok(worldMatrices.kept>worldMatrices.made*.2,'some were kept');assert.ok(worldMatrices.made>10000);assert.ok(worldMatrices.engine>100);
});
test('whoever listens to a node is told at every step, as before',()=>{
 const {engine,scene,nodes}=twin(6,dice(5));let told=0;nodes[2].onAfterWorldMatrixUpdateObservable.add(()=>told++);
 nodes[2].computeWorldMatrix(true);nodes[2].computeWorldMatrix(true);nodes[2].computeWorldMatrix(true);assert.equal(told,3);scene.dispose();engine.dispose();
});
test('a matrix somebody wrote over is made anew when it is asked for with force',()=>{
 const {engine,scene,nodes}=twin(4,dice(9)),node=nodes[1];node.position.set(1,2,3);const right=[...node.computeWorldMatrix(true).m];node.computeWorldMatrix(true);
 node.getWorldMatrix().copyFrom(Matrix.Translation(9,9,9));assert.deepEqual([...node.computeWorldMatrix(true).m],right);scene.dispose();engine.dispose();
});
test('switched off, the engine does it all',()=>{
 setFastWorldMatrix(false);const before=worldMatrices.made+worldMatrices.kept,{engine,scene,nodes}=twin(5,dice(3));for(const node of nodes)node.computeWorldMatrix(true);
 assert.equal(worldMatrices.made+worldMatrices.kept,before);setFastWorldMatrix(true);scene.dispose();engine.dispose();
});
