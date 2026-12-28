import test from 'node:test';
import assert from 'node:assert/strict';
import {Bone,FreeCamera,Matrix,MeshBuilder,NullEngine,Quaternion,Scene,Skeleton,TransformNode,Vector3} from '@babylonjs/core';
import {Stage} from '@babylonjs/core/sceneComponent.js';
import {poseSkips,setStillPoseSkip} from '../src/still-pose-skip.js';

// A chain of joints linked to transform nodes, as a glb gives them, and a mesh that wears it.
function rig(t,count=12){
 const engine=new NullEngine(),scene=new Scene(engine);new FreeCamera('camera',new Vector3(0,0,-9),scene);
 const skeleton=new Skeleton('rig','rig',scene),nodes=[];
 for(let i=0;i<count;i++){
  const node=new TransformNode('n'+i,scene);node.position.set(.1*i,.2,.03*i);node.rotationQuaternion=Quaternion.RotationYawPitchRoll(.1*i,.05,.02*i);node.scaling.set(1,1+.01*i,1);if(i)node.parent=nodes[i-1];
  const bone=new Bone('b'+i,skeleton,i?skeleton.bones[i-1]:null,Matrix.Translation(.1*i,.2,0));bone.linkTransformNode(node);nodes.push(node);
 }
 const mesh=MeshBuilder.CreateBox('body',{},scene);mesh.skeleton=skeleton;mesh.alwaysSelectAsActiveMesh=true;
 t.after(()=>{setStillPoseSkip(true);scene.dispose();engine.dispose();});
 return {scene,skeleton,nodes,mesh,palette:()=>Array.from(skeleton.getTransformMatrices(mesh)),
  frame(){const skipped=poseSkips.skipped;scene.incrementRenderId();skeleton.prepare();return poseSkips.skipped-skipped;},
  // What Babylon makes of the joints as they are now.
  whole(){setStillPoseSkip(false);skeleton.prepare(true);setStillPoseSkip(true);return Array.from(skeleton.getTransformMatrices(mesh));}};
}

test('joints that stand still keep their palette, and any moved number makes a new one',t=>{
 const r=rig(t);assert.equal(r.frame(),0);assert.equal(r.frame(),1);assert.equal(r.frame(),1);
 const moves=[n=>{n.position.x+=1e-12;},n=>{n.rotationQuaternion.w-=.001;},n=>{n.scaling.y+=.5;},n=>{n.position=new Vector3(1,2,3);},n=>{n.rotationQuaternion=null;n.rotation.set(.1,.2,.3);},n=>{n.rotation.z=.4;}];
 for(const [k,move] of moves.entries())for(const at of [0,5,11]){
  move(r.nodes[at]);assert.equal(r.frame(),0,'move '+k+' at '+at);const seen=r.palette();assert.deepEqual(seen,r.whole());
  r.frame();assert.equal(r.frame(),1);assert.deepEqual(r.palette(),seen);
 }
});

test('a joint set directly, a new joint, another joint behind it and a new palette are answered at once',t=>{
 const r=rig(t);r.frame();r.frame();
 r.skeleton.bones[3].setPosition(new Vector3(4,4,4));assert.equal(r.frame(),0,'the skeleton carries a mark');assert.deepEqual(r.palette(),r.whole());r.frame();
 const node=new TransformNode('other',r.scene);node.position.set(9,9,9);r.skeleton.bones[4].linkTransformNode(node);assert.equal(r.frame(),0);assert.deepEqual(r.palette(),r.whole());r.frame();
 const more=new Bone('more',r.skeleton,r.skeleton.bones[2],Matrix.Identity());more.linkTransformNode(new TransformNode('more',r.scene));assert.equal(r.frame(),0);assert.deepEqual(r.palette(),r.whole());r.frame();
 let heard=0;r.skeleton.onBeforeComputeObservable.add(()=>{heard++;});r.nodes[1].position.x+=1;r.frame();assert.ok(heard>0);r.frame();
});

test('what the chip lost is sent again',t=>{
 const r=rig(t);r.frame();r.frame();assert.equal(r.frame(),1);
 // Two textures, before and after a restored context: the same Babylon texture with another store beneath it.
 r.skeleton._transformMatrixTexture={getInternalTexture:()=>({_hardwareTexture:{}}),update(){this.sent=(this.sent??0)+1;},dispose(){},getSize:()=>({width:0,height:0})};
 r.skeleton.useTextureToStoreBoneMatrices=true;assert.equal(r.frame(),0);
 setStillPoseSkip(true);
});

test('a second pass of the same frame asks nothing',t=>{
 const r=rig(t);r.frame();const asked=poseSkips.asked;r.skeleton.prepare();r.skeleton.prepare();assert.equal(poseSkips.asked,asked);
});

test('a stage is walked in order: empty, nested, left early, thrown out of, and grown on the way',()=>{
 const stage=Stage.Create(),seen=[];for(const step of stage)seen.push(step);assert.deepEqual(seen,[]);
 const owner={};for(const n of [3,1,2])stage.registerStep(n,owner,()=>n);
 const walk=()=>{const out=[];for(const step of stage)out.push(step.index);return out;};
 assert.deepEqual(walk(),[1,2,3]);
 const pairs=[];for(const a of stage)for(const b of stage)pairs.push(a.index*10+b.index);assert.deepEqual(pairs,[11,12,13,21,22,23,31,32,33]);
 for(const step of stage)if(step.index===2)break;assert.deepEqual(walk(),[1,2,3]);
 assert.throws(()=>{for(const step of stage)throw new Error('x'+step.index);},/x1/);assert.deepEqual(walk(),[1,2,3]);
 let grown=0;for(const step of stage){if(step.index===3&&!grown++)stage.registerStep(4,owner,()=>4);if(step.index===4)grown=9;}assert.equal(grown,9);
 stage.clear();assert.deepEqual(walk(),[]);assert.deepEqual([...stage],[]);
});
