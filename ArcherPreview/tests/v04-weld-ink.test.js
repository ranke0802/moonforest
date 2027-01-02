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
import {CAST_LIGHTER,lightenCast} from '../src/v03/cast-lighter.js';
import {isRuntimeOutline} from '../src/character-outlines.js';
import {selectShadowLod} from '../src/shadow-lod.js';
import {setFast} from '../src/fast-switch.js';

await MeshoptDecoder.ready;
MeshoptCompression._Default={decodeGltfBufferAsync:async(input,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,input,mode,filter);return out;},dispose(){}};

async function load(scene,url){
 const container=await readBinaryMapContainer(scene,readFileSync(fileURLToPath(url)),'',{skipMaterials:true,fileName:'cast.glb'}),extra=new Set();
 for(const mesh of container.meshes)if(mesh.getTotalVertices()>0){const who=/(elena|joachim)(?:-head2|-sleeves)?\.glb/.exec(String(url))?.[1],paint=new PBRMaterial(who?who+(/primitive0$/.test(mesh.name)?'-head':'-body'):'paint',scene);mesh.material=paint;extra.add(paint);}
 container.addAllToScene();const nodes=new Set([...container.meshes,...container.transformNodes]),meshes=container.meshes.slice();
 return {meshes,transformNodes:container.transformNodes,skeletons:container.skeletons,animationGroups:container.animationGroups,rootNodes:[...nodes].filter(node=>!nodes.has(node.parent)),own:m=>extra.add(m),
  dispose(){for(const g of container.animationGroups)g.dispose();for(const m of meshes)if(!m.isDisposed())m.dispose(false,false);container.dispose();for(const m of extra)m.dispose(false,false);extra.clear();}};
}

test('Speed 4C: weldink welds UV seams on far/distant outline LODs while preserving body UVs and face 7m lock', async t => {
 const runOnce = async (weldInkOn) => {
  setFast('weldink', weldInkOn);
  const engine=new NullEngine({renderWidth:844,renderHeight:390}),scene=new Scene(engine),camera=new ArcRotateCamera('c',0,1.2,8,new Vector3(0,1,0),scene);scene.activeCamera=camera;
  const world={scene,gameplayV03:true,touchDevice:true},spec=castSpec('apprentice-elena'),direct=createDirectCastWorld(world,spec,{load,initializeDecoders:async()=>{}}),uncover=coverPreparation();
  const record=await direct.add('one',{position:[0,0,0]});
  const lighter=lightenCast(world,record,spec.height,{key:`weldink-test-${weldInkOn}`});await lighter.settled;uncover();
  const drawn=record.encounter.asset.meshes.filter(m=>m.getTotalVertices());
  const bodies=drawn.filter(m=>!isRuntimeOutline(m)),hulls=drawn.filter(isRuntimeOutline);
  const countAt = (r, list) => { camera.radius=r; camera.getViewMatrix(true); return list.reduce((s,m)=>s+m.getLOD(camera).getTotalIndices()/3,0); };
  const nonFaceHulls=hulls.filter(h=>!/-head/.test(h.parent?.material?.name??''));
  const farBody=countAt(CAST_LIGHTER.far+3,bodies),farBodyHull=countAt(CAST_LIGHTER.far+3,nonFaceHulls);
  const distBody=countAt(CAST_LIGHTER.distant+4,bodies),distHull=countAt(CAST_LIGHTER.distant+4,hulls);
  // Head outline must stay whole at 7m+3m.
  camera.radius=CAST_LIGHTER.far+3;camera.getViewMatrix(true);
  for(const m of bodies)if(/-head/.test(m.material?.name??'')){
   const h=m.getChildMeshes(true).find(isRuntimeOutline);
   assert.ok(m.getLOD(camera)===m);assert.ok(h.getLOD(camera)===h);
  }
  const joinedInk=lighter.joinedInk;
  lighter.dispose();direct.remove();scene.dispose();engine.dispose();
  return {farBody,farBodyHull,distBody,distHull,joinedInk};
 };
 t.after(()=>setFast('weldink',true));
 const off=await runOnce(false);
 const on=await runOnce(true);
 assert.equal(on.farBody,off.farBody,'body far LOD stays UV-preserving');
 assert.equal(on.distBody,off.distBody,'body distant LOD stays UV-preserving');
 assert.ok(on.farBodyHull<off.farBodyHull*0.85,`far non-face outline tris should drop >15%: ${off.farBodyHull} -> ${on.farBodyHull}`);
 assert.ok(on.distHull<off.distHull*0.40,`distant outline tris should drop >60%: ${off.distHull} -> ${on.distHull}`);
 assert.ok(on.joinedInk>=1,'one-ink still merges welded outline LOD tiers');
});

test('Speed 4C: lightenCast supports smallest override for 4,400-tri hero shield shadow stand-in (drawn:false)', async () => {
 const engine=new NullEngine(),scene=new Scene(engine);
 const root=new TransformNode('shield-root',scene);
 // 32 segments sphere = 4,624 tris (between 3000 and 6000, mimicking Bunnyguard_Shield 4,401 tris)
 const shield=MeshBuilder.CreateSphere('Bunnyguard_Shield',{diameter:0.75,segments:32},scene);
 shield.parent=root;shield.material=new PBRMaterial('shield',scene);
 const world={scene,gameplayV03:true,touchDevice:true};
 const defLighter=lightenCast(world,{encounter:{actor:root,asset:{meshes:[shield]}}},0.75,{key:'shield-def',cull:false,drawn:false});
 await defLighter.settled;
 assert.ok(selectShadowLod(shield)===shield,'default smallest=6000 skips 4,624-tri mesh');
 defLighter.dispose();

 const lowLighter=lightenCast(world,{encounter:{actor:root,asset:{meshes:[shield]}}},0.75,{key:'shield-3000',cull:false,drawn:false,smallest:3000});
 await lowLighter.settled;
 const standIn=selectShadowLod(shield);
 assert.ok(standIn!==shield,'smallest=3000 builds shadow stand-in for 4,624-tri shield');
 assert.ok(standIn.getTotalIndices()<shield.getTotalIndices()*0.4,`shield shadow should drop >60%: ${shield.getTotalIndices()/3} -> ${standIn.getTotalIndices()/3}`);
 lowLighter.dispose();scene.dispose();engine.dispose();
});
