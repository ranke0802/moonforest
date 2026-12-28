import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {ArcRotateCamera,MeshBuilder,NullEngine,PBRMaterial,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import '@babylonjs/loaders/glTF/index.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {coverPreparation} from '../src/boss-preparation.js';
import {castSpec,createDirectCastWorld} from '../src/v03/cast-direct.js';
import {CAST_LIGHTER,castLighterFor,lightenCast} from '../src/v03/cast-lighter.js';
import {isRuntimeOutline} from '../src/character-outlines.js';
import {selectShadowLod} from '../src/shadow-lod.js';

// 2026-12-23: the two of chapter 2 were a third of the village's triangles: each is drawn as a body, its ink hull and its
// shadow. Lighter copies stand in for the shadow and from some metres on; a body out of sight is not drawn.
await MeshoptDecoder.ready;
MeshoptCompression._Default={decodeGltfBufferAsync:async(input,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,input,mode,filter);return out;},dispose(){}};
async function load(scene,url){
 const container=await readBinaryMapContainer(scene,readFileSync(fileURLToPath(url)),'',{skipMaterials:true,fileName:'cast.glb'}),extra=new Set();
 for(const mesh of container.meshes)if(mesh.getTotalVertices()>0){const who=/(elena|joachim)(?:-head2|-sleeves)?\.glb/.exec(String(url))?.[1],paint=new PBRMaterial(who?who+(/primitive0$/.test(mesh.name)?'-head':'-body'):'paint',scene);mesh.material=paint;extra.add(paint);}
 container.addAllToScene();const nodes=new Set([...container.meshes,...container.transformNodes]),meshes=container.meshes.slice();
 return {meshes,transformNodes:container.transformNodes,skeletons:container.skeletons,animationGroups:container.animationGroups,rootNodes:[...nodes].filter(node=>!nodes.has(node.parent)),own:m=>extra.add(m),
  dispose(){for(const g of container.animationGroups)g.dispose();for(const m of meshes)if(!m.isDisposed())m.dispose(false,false);container.dispose();for(const m of extra)m.dispose(false,false);extra.clear();}};
}
async function stage(id,flags){
 const engine=new NullEngine({renderWidth:844,renderHeight:390}),scene=new Scene(engine),camera=new ArcRotateCamera('c',0,1.2,8,new Vector3(0,1,0),scene);scene.activeCamera=camera;
 const world={scene,gameplayV03:true,...flags},spec=castSpec(id),direct=createDirectCastWorld(world,spec,{load,initializeDecoders:async()=>{}}),uncover=coverPreparation();
 const before={meshes:scene.meshes.length,geometries:scene.geometries.length},record=await direct.add('one',{position:[0,0,0]}),mid={meshes:scene.meshes.length,geometries:scene.geometries.length};
 const lighter=lightenCast(world,record,spec.height);await lighter.settled;uncover();
 const drawn=record.encounter.asset.meshes.filter(mesh=>mesh.getTotalVertices());
 return {engine,scene,camera,direct,record,lighter,before,mid,drawn,bodies:drawn.filter(mesh=>!isRuntimeOutline(mesh)),hulls:drawn.filter(isRuntimeOutline),end(){scene.dispose();engine.dispose();}};
}

// The models are still being worked on: nothing here knows how many triangles they have.
for(const id of ['apprentice-elena','joachim'])test(id+': whatever stands in for the model is the same body with fewer triangles',async()=>{
 const s=await stage(id,{touchDevice:true});assert.equal(s.hulls.length,s.bodies.length);
 s.camera.radius=3;s.camera.getViewMatrix(true);for(const mesh of s.drawn)assert.equal(mesh.getLOD(s.camera),mesh,'near: the model itself');
 s.camera.radius=CAST_LIGHTER.far+3;s.camera.getViewMatrix(true);
 const near=s.drawn.map(mesh=>[mesh,mesh.getLOD(s.camera)]);s.camera.radius=CAST_LIGHTER.distant+4;s.camera.getViewMatrix(true);const off=s.drawn.map(mesh=>[mesh,mesh.getLOD(s.camera)]);off.forEach(([mesh,other],i)=>assert.ok(other.getTotalIndices()<=near[i][1].getTotalIndices(),mesh.name));
 // User 2026-12-23: seven metres off, with a fifth of its triangles, her face was not hers any more.
 const face=s.drawn.filter(mesh=>/-head/.test(mesh.material?.name??'')&&!isRuntimeOutline(mesh));assert.equal(face.length,1,s.drawn.map(m=>m.name+'/'+m.material?.name).join(' '));for(const [mesh,other] of near)if(face.includes(mesh)||face.includes(mesh.parent))assert.equal(other,mesh,'the head stays whole');
 const swaps=[...near,...off,...s.bodies.map(mesh=>[mesh,selectShadowLod(mesh)])].filter(([mesh,other])=>other!==mesh);
 assert.equal(swaps.length,s.lighter.made);
 for(const [mesh,other] of swaps){
  assert.ok(other.getTotalIndices()<mesh.getTotalIndices()&&other.getTotalIndices()>0);assert.ok(other.isBlocked,'never drawn on its own');
  assert.equal(other.skeleton,mesh.skeleton);assert.equal(other.material,mesh.material);assert.equal(other.metadata,mesh.metadata);assert.equal(other.getWorldMatrix(),mesh.getWorldMatrix());
  assert.equal(other.getVertexBuffer('position').getBuffer(),mesh.getVertexBuffer('position').getBuffer(),'the same vertices');
 }
 // Body and hull change together, or the ink would not fit the body under it.
 for(const mesh of s.bodies){const hull=mesh.getChildMeshes(true).find(isRuntimeOutline);assert.equal(mesh.getLOD(s.camera)===mesh,hull.getLOD(s.camera)===hull);}
 // Everything made goes, before the model or with it.
 s.lighter.dispose();assert.deepEqual({meshes:s.scene.meshes.length,geometries:s.scene.geometries.length},s.mid);assert.equal(selectShadowLod(s.bodies[0]),s.bodies[0]);
 // User 2026-12-24: Elena's ribbon was tied, the copies went and came anew, and from seven metres on Joachim was a head and a sword:
 // the engine keeps a disposed level in the list and draws it. A body that lives on is whole at every distance, without copies and with new ones.
 const whole=()=>{for(const radius of [3,CAST_LIGHTER.far+3,CAST_LIGHTER.distant+4]){s.camera.radius=radius;s.camera.getViewMatrix(true);for(const mesh of s.drawn){const other=mesh.getLOD(s.camera);assert.ok(other&&!other.isDisposed()&&other.getTotalIndices()>0,mesh.name+' at '+radius+' m');}}
  for(const mesh of s.bodies)assert.ok(!selectShadowLod(mesh)?.isDisposed(),mesh.name+' in the shadow');};
 whole();const again=lightenCast({scene:s.scene,gameplayV03:true,touchDevice:true},s.record,castSpec(id).height);await again.settled;assert.equal(again.made,swaps.length);whole();again.dispose();whole();
 s.direct.remove();assert.equal(s.scene.meshes.length,s.before.meshes);s.end();
});
test('a dense body loses most of its triangles far off and in the shadow; one that is light already stays as it is',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine),camera=new ArcRotateCamera('c',0,1.2,12,new Vector3(0,.8,0),scene);scene.activeCamera=camera;
 const world={scene,gameplayV03:true,touchDevice:true},root=new TransformNode('body',scene),dense=MeshBuilder.CreateSphere('dense',{diameter:1.6,segments:60},scene),light=MeshBuilder.CreateSphere('light',{diameter:1.6,segments:8},scene);
 for(const mesh of [dense,light]){mesh.parent=root;mesh.position.y=.8;mesh.material=new PBRMaterial('p',scene);}
 const lighter=lightenCast(world,{encounter:{actor:root,asset:{meshes:[dense,light]}}},1.6);await lighter.settled;scene.incrementRenderId();root.computeWorldMatrix(true);
 assert.equal(lighter.made,3);assert.equal(light.getLOD(camera),light);assert.equal(selectShadowLod(light),light);
 const full=dense.getTotalIndices(),far=dense.getLOD(camera).getTotalIndices(),shadow=selectShadowLod(dense).getTotalIndices();
 assert.ok(far<full*.5&&shadow<far,`${full} ${far} ${shadow}`);lighter.dispose();scene.dispose();engine.dispose();
});

test('with the interior lines switched on, a model that gets them stays whole at every distance',async t=>{
 // Halian as he was (?residents=old): his new head is painted with its lines and gets none.
 globalThis.moonforestResidentHeads=false;t.after(()=>{delete globalThis.moonforestResidentHeads;});
 const {setInteriorInkEnabled}=await import('../src/character-interior-ink.js'),s=await stage('chief-son',{touchDevice:true});s.camera.radius=CAST_LIGHTER.far+3;s.camera.getViewMatrix(true);
 const far=()=>s.drawn.filter(mesh=>mesh.getLOD(s.camera)!==mesh).length,off=far();
 setInteriorInkEnabled(true);assert.equal(far(),0);setInteriorInkEnabled(false);assert.equal(far(),off);assert.equal(s.lighter.made>0,off>0);
 s.lighter.dispose();setInteriorInkEnabled(true);setInteriorInkEnabled(false);s.direct.remove();s.end();
});
test('a body behind the camera is not drawn; one whose foot alone could show is; a PC with a GPU keeps the model everywhere',async()=>{
 const s=await stage('joachim',{touchDevice:false,lighting:{lowShadow:false}});
 assert.equal(castLighterFor({gameplayV03:true,touchDevice:false,lighting:{lowShadow:false}}),false);assert.equal(castLighterFor({gameplayV03:true,lighting:{lowShadow:true}}),true);assert.equal(s.lighter.made,0);
 const root=s.record.encounter.actor,seen=()=>{s.scene.incrementRenderId();s.scene.updateTransformMatrix(true);return s.drawn.map(mesh=>mesh.isInFrustum(s.scene.frustumPlanes));},all=v=>assert.ok(seen().every(x=>x===v),`x ${root.position.x} z ${root.position.z}: ${v}`);
 for(const mesh of s.drawn)assert.equal(mesh.alwaysSelectAsActiveMesh,false);
 // the camera stands at +x and looks at the origin
 all(true);root.position.x=30;all(false);root.position.x=6.5;all(true);root.position.x=-20;all(true);
 root.position.set(0,0,60);all(false);root.position.set(0,2.4,0);all(true);
 s.lighter.dispose();s.direct.remove();s.end();
});
