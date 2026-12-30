// Villagers, what somebody wears and the marks over heads are not drawn while no part of them is in the picture (src/v03/cast-lighter.js, ?fast-people=0). 2026-12-30.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {ArcRotateCamera,DirectionalLight,MeshBuilder,NullEngine,PBRMaterial,Scene,ShadowGenerator,TransformNode,Vector3} from '@babylonjs/core';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import '@babylonjs/loaders/glTF/index.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {coverPreparation} from '../src/boss-preparation.js';
import {castSpec,createDirectCastWorld} from '../src/v03/cast-direct.js';
import {CAST_LIGHTER,cullBody,goesWithFigure,lightenCast} from '../src/v03/cast-lighter.js';
import {setFast} from '../src/fast-switch.js';

await MeshoptDecoder.ready;
MeshoptCompression._Default={decodeGltfBufferAsync:async(input,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,input,mode,filter);return out;},dispose(){}};
async function load(scene,url){
 const container=await readBinaryMapContainer(scene,readFileSync(fileURLToPath(url)),'',{skipMaterials:true,fileName:'cast.glb'}),extra=new Set();
 for(const mesh of container.meshes)if(mesh.getTotalVertices()>0){const paint=new PBRMaterial(/primitive0$/.test(mesh.name)?'joachim-head':'joachim-body',scene);mesh.material=paint;extra.add(paint);}
 container.addAllToScene();const nodes=new Set([...container.meshes,...container.transformNodes]),meshes=container.meshes.slice();
 return {meshes,transformNodes:container.transformNodes,skeletons:container.skeletons,animationGroups:container.animationGroups,rootNodes:[...nodes].filter(node=>!nodes.has(node.parent)),own:m=>extra.add(m),
  dispose(){for(const g of container.animationGroups)g.dispose();for(const m of meshes)if(!m.isDisposed())m.dispose(false,false);container.dispose();for(const m of extra)m.dispose(false,false);extra.clear();}};
}
// A real figure of the story, chosen the way the villagers are now, with a sheath at his hip and a sun that throws his shadow.
async function stage(){
 const engine=new NullEngine({renderWidth:844,renderHeight:390}),scene=new Scene(engine),camera=new ArcRotateCamera('c',Math.PI/2,1.2,8,new Vector3(0,1,0),scene);scene.activeCamera=camera;scene.useRightHandedSystem=true;
 const world={scene,gameplayV03:true,touchDevice:true},spec=castSpec('joachim'),direct=createDirectCastWorld(world,spec,{load,initializeDecoders:async()=>{}}),uncover=coverPreparation(),record=await direct.add('one',{position:[0,0,0]});
 record.encounter.actor.setEnabled(true);const lighter=lightenCast(world,record,spec.height,{cull:'villager'});await lighter.settled;uncover();
 const drawn=record.encounter.asset.meshes.filter(mesh=>mesh.getTotalVertices()),hip=record.encounter.asset.transformNodes.find(node=>/Hips$/.test(node.name)),sheath=MeshBuilder.CreateBox('sheath',{size:.1},scene);sheath.parent=hip;sheath.material=new PBRMaterial('sheath',scene);goesWithFigure(sheath);
 const light=new DirectionalLight('sun',new Vector3(.5,-1,.2),scene),shadows=new ShadowGenerator(256,light);for(const mesh of drawn)if(mesh.skeleton)shadows.addShadowCaster(mesh,false);
 const seen=mesh=>scene.getActiveMeshes().data.slice(0,scene.getActiveMeshes().length).includes(mesh),frames=n=>{for(let i=0;i<n;i++)scene.render();};
 return {engine,scene,camera,record,root:record.encounter.actor,drawn,sheath,shadows,height:spec.height,seen,frames,all:()=>[...drawn,sheath].map(seen),end(){setFast('people',true);lighter.dispose?.();scene.dispose();engine.dispose();}};
}
const only=(list,value)=>assert.deepEqual([...new Set(list)],[value]);

test('out of the picture he and what he wears are not drawn, his shadow is, with the bones of this very picture',async()=>{
 const s=await stage();try{
  only(s.all(),false);s.frames(1);only(s.all(),true);
  // The camera goes past him: he stands some fourteen metres behind it.
  s.camera.target.set(0,1,-22);s.frames(40);only(s.all(),false);
  const cast=[],map=s.shadows.getShadowMap();map.refreshRate=1;s.shadows._renderSubMeshForShadowMap=part=>cast.push(part.getMesh());   // whom Babylon draws into the map of the sun
  const bone=s.record.encounter.asset.transformNodes.find(node=>/RightArm$/.test(node.name)),bones=s.drawn.find(mesh=>mesh.skeleton);
  const matrices=on=>{setFast('people',on);cast.length=0;bone.rotationQuaternion=null;bone.rotation.set(.3,.2,-1.1);s.frames(2);const m=Float32Array.from(bones.skeleton.getTransformMatrices(bones));bone.rotation.set(0,0,0);s.frames(1);return {m,cast:new Set(cast).size};};
  const now=matrices(true);only(s.all(),false);const before=matrices(false);only(s.all(),true);
  assert.ok(now.cast>0,'he throws his shadow');assert.equal(now.cast,before.cast);assert.deepEqual(now.m,before.m,'in the same pose');
 }finally{s.end();}
});
test('a camera that jumps to him has him in its first picture',async()=>{
 const s=await stage();try{
  s.frames(40);for(let i=0;i<6;i++){s.camera.target.set(0,1,-22);s.frames(3);only(s.all(),false);s.camera.target.set(0,1,0);s.frames(1);only(s.all(),true);}
  // He himself is put somewhere else (the story does it): the same.
  s.root.position.set(60,0,0);s.frames(1);only(s.all(),false);s.root.position.set(0,0,0);s.frames(1);only(s.all(),true);
 }finally{s.end();}
});
test('at the edge of the picture: while a single corner of him is inside he is drawn, whatever he does',async()=>{
 const s=await stage();try{
  s.frames(40);// Whoever plays a clip that travels (a roll, a leap) has his hips held over his place (cinematic-pose-sampler.js, rootMotion 'in-place').
  const rootNodes=s.root.getChildren(),hip=s.record.encounter.asset.transformNodes.find(node=>/Hips$/.test(node.name)),hold=()=>{for(const node of rootNodes){node.position.x=0;node.position.z=0;}s.root.computeWorldMatrix(true);let line=[];for(let n=hip;n;n=n.parent)line.unshift(n);for(const n of line)n.computeWorldMatrix(true);const at=Vector3.TransformCoordinates(hip.getAbsolutePosition(),s.root.getWorldMatrix().clone().invert());for(const node of rootNodes){node.position.x-=at.x;node.position.z-=at.z;}};
  const planes=()=>s.scene.frustumPlanes,groups=s.record.encounter.asset.animationGroups,bodies=s.drawn.filter(mesh=>mesh.skeleton);let inside=0,outside=0,seed=30;const random=()=>(seed=(seed*16807)%2147483647)/2147483647,p=new Vector3();
  for(let k=0;k<160;k++){
   const group=groups[k%groups.length];group.start(true);group.goToFrame(group.from+(group.to-group.from)*random());
   // The edge of the picture goes through him or close by.
   s.root.rotationQuaternion=null;s.root.rotation.y=random()*6.28;s.camera.radius=3+random()*9;s.camera.alpha=random()*6.28;s.camera.beta=.9+random()*.5;const side=(random()-.5)*2*s.camera.radius*1.6;s.camera.target.set(Math.sin(s.camera.alpha)*side,1+(random()-.5)*2,-Math.cos(s.camera.alpha)*side);group.pause();hold();s.frames(1);
   let any=false;for(const mesh of bodies){const at=mesh.getPositionData(true),world=mesh.getWorldMatrix();for(let i=0;i<at.length&&!any;i+=3*7){Vector3.TransformCoordinatesFromFloatsToRef(at[i],at[i+1],at[i+2],world,p);any=planes().every(plane=>plane.dotCoordinate(p)>=0);}}
   group.stop();if(any){inside++;only(s.all(),true);}else outside++;
  }
  assert.ok(inside>40&&outside>20,`${inside} pictures with him, ${outside} without`);
 }finally{s.end();}
});
test('one who has just come is drawn at first wherever he stands; with ?fast-people=0 always; one of chapter 2 as before',()=>{
 const planes=[{normal:{_x:1,_y:0,_z:0},d:0}],root={computeWorldMatrix(){},getAbsolutePosition:()=>new Vector3(-9,0,0)},mesh=()=>({getTotalVertices:()=>3,alwaysSelectAsActiveMesh:true}),villager=mesh(),other=mesh();
 cullBody([villager],root,1.7,true);let greeted=0;while(villager.isInFrustum(planes))greeted++;assert.ok(greeted>=8&&greeted<60,'greeted '+greeted);
 try{setFast('people',false);assert.equal(villager.isInFrustum(planes),true);setFast('people',true);assert.equal(villager.isInFrustum(planes),false);}finally{setFast('people',true);}
 cullBody([other],root,1.7);assert.equal(other.isInFrustum(planes),false);root.getAbsolutePosition=()=>new Vector3(-1.7*CAST_LIGHTER.reach+.01,0,0);assert.equal(other.isInFrustum(planes),true);
});
test('a sheath laid on the ground is nobody\'s: drawn always, and goes with him again once he wears it',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine),root=new TransformNode('he',scene),hip=new TransformNode('hip',scene),ground=new TransformNode('ground',scene),sheath=MeshBuilder.CreateBox('sheath',{size:.1},scene);hip.parent=root;sheath.parent=hip;goesWithFigure(sheath);
 const planes=[{normal:{_x:1,_y:0,_z:0},d:0}];assert.equal(sheath.isInFrustum(planes),true,'nobody known yet');cullBody([],root,1.7);root.position.x=-9;root.computeWorldMatrix(true);assert.equal(sheath.isInFrustum(planes),false);
 sheath.parent=ground;assert.equal(sheath.isInFrustum(planes),true);sheath.parent=hip;assert.equal(sheath.isInFrustum(planes),false);root.position.x=1;root.computeWorldMatrix(true);assert.equal(sheath.isInFrustum(planes),true);scene.dispose();engine.dispose();
});
