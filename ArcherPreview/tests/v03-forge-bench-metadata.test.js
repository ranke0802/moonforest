import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,Mesh,MeshBuilder,NullEngine,Scene,StandardMaterial,Vector3} from '@babylonjs/core';
import {readFileSync} from 'node:fs';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {readMapContainer} from '../src/map-container.js';
import {createForgeBench} from '../src/v03/forge-bench.js';

// 2026-11-27 browser playtest: the worn sword's copy had metadata null, and the character
// outline/paint bind hooks read mesh.metadata.characterStyleGroup, so the first frame threw
// and the bench fell back to 2D. The copies carry their own copy of the source metadata.
test('the forge bench copies of the worn piece and its ink shell keep the style metadata',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 try{
  const camera=new ArcRotateCamera('play',.6,1.1,11,new Vector3(2,1,5),scene);
  const sword=MeshBuilder.CreateBox('Golden_Oathblade',{height:1.2,width:.1,depth:.03},scene);sword.material=new StandardMaterial('sword',scene);
  sword.metadata={characterStyleGroup:'player'};
  const ink=MeshBuilder.CreateBox('Golden_Oathblade_ink',{height:1.22,width:.12,depth:.05},scene);ink.parent=sword;ink.material=new StandardMaterial('ink',scene);
  ink.metadata={moonforestOutline:true,characterStyleGroup:'player',characterInkNormalSign:-1};
  const canvas={getBoundingClientRect:()=>({left:0,top:0,width:1280,height:720})};
  const bench=createForgeBench({scene,camera,canvas,piece:{mesh:sword},slot:'sword'});
  try{
   const surface=scene.getMeshByName('v03-forge-piece-surface'),copy=scene.getMeshByName('v03-forge-piece-ink');
   assert.ok(surface&&copy,'both copies exist');
   assert.equal(surface.metadata?.characterStyleGroup,'player');
   assert.equal(copy.metadata?.characterStyleGroup,'player');
   assert.equal(copy.metadata?.characterInkNormalSign,-1);
   assert.notEqual(copy.metadata,ink.metadata,'its own object, so writes on the copy never reach the worn piece');
  }finally{bench?.dispose?.();}
 }finally{engine.dispose();}
});

// 2026-11-30 (user): the hammer came from the smith's side, across the anvil; it and the left hand on
// the grip are the player's own, so both come from the eye's side of the strike point. A sword that is
// not worn is its real shape (equipment.js forgePiece), owned and disposed by the bench.
test('the hammer arm and the left hand come from the player side; an owned piece goes with the bench',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 try{
  const camera=new ArcRotateCamera('play',.6,1.1,11,new Vector3(2,1,5),scene);
  const blade=MeshBuilder.CreateBox('blade-source',{height:1.2,width:.1,depth:.03},scene),geometry=blade.geometry.copy('forge-piece');blade.dispose();
  const material=new StandardMaterial('forge-piece',scene);let disposed=0;
  const piece={geometry,material,sideOrientation:null,metadata:{characterStyleGroup:'player'},ink:null,dispose(){disposed++;geometry.dispose();material.dispose();}};
  const canvas={getBoundingClientRect:()=>({left:0,top:0,width:1280,height:720})};
  const bench=createForgeBench({scene,camera,canvas,piece,slot:'sword'});
  try{
   assert.equal(scene.getMeshByName('v03-forge-piece-surface').geometry,geometry,'the real shape, not the block');
   assert.deepEqual(bench.placeholders.includes('forge-blade'),false);
   bench.layout({x:640,y:360},canvas.getBoundingClientRect());try{bench.draw(0);}catch{/* NullEngine: the rig is placed before drawing */}
   const eye=camera.position,distance=name=>Vector3.Distance(eye,scene.getTransformNodeByName(name)?.getAbsolutePosition()??scene.getMeshByName(name).getAbsolutePosition());
   const strike=scene.getMeshByName('v03-forge-flash').getAbsolutePosition();
   assert.ok(distance('v03-forge-arm')<Vector3.Distance(eye,strike),'the elbow is nearer the eye than the strike point');
   assert.equal(scene.getMeshByName('v03-forge-hammer').parent.name,'v03-forge-swing');

  }finally{bench.dispose();}
  assert.equal(disposed,1,'the bench disposes the piece it owned');assert.equal(geometry.isDisposed(),true);
 }finally{engine.dispose();}
});

test('the forge fits both hands from the shipped warrior and releases its own meshes',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>engine.dispose());
 const camera=new ArcRotateCamera('play',.6,1.1,9,Vector3.Zero(),scene);
 const base=new URL('../public/assets/',import.meta.url),cfg=JSON.parse(readFileSync(new URL('warrior-v3-mobile4k.json',base)));
 const {gltf,files}=await readRuntimeGltf(new URL(cfg.model,base));
 for(const b of gltf.buffers)if(b.uri)b.uri='data:application/octet-stream;base64,'+files.get(b.uri).data.toString('base64');
 delete gltf.extensionsRequired;delete gltf.extensionsUsed;
 const actor=await readMapContainer(scene,gltf,'',{skipMaterials:true});actor.addAllToScene();
 const bench=createForgeBench({scene,camera,canvas:{},slot:'armor',itemId:'guard-armor',warriorMeshes:actor.meshes});
 for(const side of ['left','right']){
  const arm=scene.getMeshByName('v03-forge-'+side+'-forearm');assert.ok(arm?.getTotalVertices()>100);
  assert.ok(arm.getVerticesData('uv'));assert.equal(arm.skeleton,null);
  assert.equal(arm.parent.name,side==='right'?'v03-forge-swing':'v03-forge-bench');
  const grip=side==='right'?new Vector3(-.41,0,0):null,box=arm.getBoundingInfo().boundingBox;
  assert.ok(box.extendSize.length()>.1&&box.extendSize.length()<.65,'real forearm bounds: '+box.extendSize.length());
  if(grip)assert.ok(Vector3.Distance(grip,box.center)<.4);
  assert.ok(arm.getChildMeshes().some(m=>m.metadata.moonforestOutline));
 }
 assert.ok(scene.getMeshByName('v03-forge-guard-armor'));
 bench.dispose();assert.ok(actor.meshes.some(m=>m.skeleton&&!m.isDisposed()));
});
