import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,Mesh,MeshBuilder,NullEngine,Scene,StandardMaterial,Vector3,VertexBuffer} from '@babylonjs/core';
import {readFileSync} from 'node:fs';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {readMapContainer} from '../src/map-container.js';
import {createForgeBench,FORGE_VIEW} from '../src/v03/forge-bench.js';
import {firstPersonArm} from '../src/v03/first-person-arms.js';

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
  const grip=side==='right'?new Vector3(-(FORGE_VIEW.arm+.03),0,0):null,box=arm.getBoundingInfo().boundingBox;
  assert.ok(box.extendSize.length()>.1&&box.extendSize.length()<.65,'real forearm bounds: '+box.extendSize.length());
  if(grip)assert.ok(Vector3.Distance(grip,box.center)<.4);
  assert.ok(arm.getChildMeshes().some(m=>m.metadata.moonforestOutline));
 }
 assert.ok(scene.getMeshByName('v03-forge-guard-armor'));
 bench.dispose();assert.ok(actor.meshes.some(m=>m.skeleton&&!m.isDisposed()));
});

// 2026-12-02 (deployed build, browser check): once the body had an instanced draw it carried world0..3
// instance buffers with no CPU copy; cutting the forearm read them (null[i]) and threw, so every bench
// fell back to 2D, and each failed open left its anvil, piece and heat copies in the scene. The starfall
// aura's shell ('v03-starfall-aura:Warrior_Body_…') is not the body either.
test('the bench cuts the forearms past instance buffers and an aura shell, and a failed bench leaves nothing',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;t.after(()=>engine.dispose());
 const camera=new ArcRotateCamera('play',.6,1.1,9,Vector3.Zero(),scene),canvas={getBoundingClientRect:()=>({left:0,top:0,width:1280,height:720})};
 const base=new URL('../public/assets/',import.meta.url),cfg=JSON.parse(readFileSync(new URL('warrior-v3-mobile4k.json',base)));
 const {gltf,files}=await readRuntimeGltf(new URL(cfg.model,base));
 for(const b of gltf.buffers)if(b.uri)b.uri='data:application/octet-stream;base64,'+files.get(b.uri).data.toString('base64');
 delete gltf.extensionsRequired;delete gltf.extensionsUsed;
 const actor=await readMapContainer(scene,gltf,'',{skipMaterials:true});actor.addAllToScene();
 const body=actor.meshes.find(m=>/^Warrior_Body/.test(m.name)&&m.skeleton&&!/outline/i.test(m.name));assert.ok(body);
 // As the game had it: instance matrices registered on the body, read back as null.
 for(let i=0;i<4;i++)body.setVerticesBuffer(new VertexBuffer(engine,new Float32Array(16),'world'+i,false,false,16,true,0,4));
 const read=body.getVerticesData.bind(body);body.getVerticesData=(kind,...rest)=>/^world\d$/.test(kind)?null:read(kind,...rest);
 const aura=body.clone('v03-starfall-aura:'+body.name,null,true);aura.skeleton=body.skeleton;aura.material=new StandardMaterial('aura glow',scene);
 const arm=firstPersonArm(actor.meshes,null,null,'Left');
 assert.ok(arm.parts.length>0,'the forearm is cut');assert.ok(arm.parts.every(p=>p.source!==aura),'not from the aura shell');
 for(const {mesh} of arm.parts){assert.ok(!mesh.getVertexBuffer('world0'),'no instance buffer on the cut');mesh.dispose();}
 const bench=createForgeBench({scene,camera,canvas,slot:'sword',warriorMeshes:actor.meshes});
 assert.ok(scene.getMeshByName('v03-forge-left-forearm')&&scene.getMeshByName('v03-forge-right-forearm'));bench.dispose();
 // A bench that throws halfway (here: a body whose data cannot be read) leaves the scene as it was.
 const broken={name:'Warrior_Body_broken',skeleton:body.skeleton,metadata:{},getVerticesData(){throw new Error('unreadable');}};
 const count=()=>[scene.meshes.length,scene.transformNodes.length,scene.materials.filter(m=>m.name.startsWith('v03-forge-')).length];
 const before=count();
 assert.throws(()=>createForgeBench({scene,camera,canvas,slot:'sword',warriorMeshes:[broken]}),/unreadable/);
 assert.deepEqual(count(),before);
});

// 2026-12-02 (user: the hands were too big for the sword): the bench keeps the warrior's own proportions,
// measured in the game: elbow to grip 0.306, field sword 0.74 (2.4×), shield 0.70 (2.3×).
test('the bench sizes the hands and the pieces in the game proportions',()=>{
 assert.ok(Math.abs(FORGE_VIEW.arm-.306)<.01);
 assert.ok(Math.abs(FORGE_VIEW.length.sword/FORGE_VIEW.arm-.74/.306)<.1,'sword to forearm');
 assert.ok(Math.abs(FORGE_VIEW.length.shield/FORGE_VIEW.arm-.70/.306)<.1,'shield to forearm');
});
