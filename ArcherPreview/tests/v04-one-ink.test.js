// Skinned character outline consolidation & UV-seam vertex welding (src/v03/one-ink.js):
// bit-exact vertex/normal/bone preservation, draw-call reduction (multi-part + ARM_INK), LOD tier parity,
// dynamic fallback on visibility/style/LOD/material changes, and clean zero-leak disposal.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {ArcRotateCamera,Bone,Color3,Matrix,MeshBuilder,NullEngine,PBRMaterial,Scene,Skeleton,TransformNode,Vector3,VertexBuffer} from '@babylonjs/core';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import '@babylonjs/loaders/glTF/index.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {coverPreparation} from '../src/boss-preparation.js';
import {castSpec,createDirectCastWorld} from '../src/v03/cast-direct.js';
import {CAST_LIGHTER,lightenCast} from '../src/v03/cast-lighter.js';
import {attachCharacterOutlines,isRuntimeOutline,outlineMaterial} from '../src/character-outlines.js';
import {joinInks,oneInkCounts,oneInkOn,setOneInk} from '../src/v03/one-ink.js';
import {VillageActiveCandidates} from '../src/village-active-candidates.js';

await MeshoptDecoder.ready;
MeshoptCompression._Default={decodeGltfBufferAsync:async(input,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,input,mode,filter);return out;},dispose(){}};

async function load(scene,url){
 const container=await readBinaryMapContainer(scene,readFileSync(fileURLToPath(url)),'',{skipMaterials:true,fileName:'cast.glb'}),extra=new Set();
 for(const mesh of container.meshes)if(mesh.getTotalVertices()>0){const who=/(elena|joachim)(?:-head2|-sleeves)?\.glb/.exec(String(url))?.[1],paint=new PBRMaterial(who?who+(/primitive0$/.test(mesh.name)?'-head':'-body'):'paint',scene);mesh.material=paint;extra.add(paint);}
 container.addAllToScene();const nodes=new Set([...container.meshes,...container.transformNodes]),meshes=container.meshes.slice();
 return {meshes,transformNodes:container.transformNodes,skeletons:container.skeletons,animationGroups:container.animationGroups,rootNodes:[...nodes].filter(node=>!nodes.has(node.parent)),own:m=>extra.add(m),
  dispose(){for(const g of container.animationGroups)g.dispose();for(const m of meshes)if(!m.isDisposed())m.dispose(false,false);container.dispose();for(const m of extra)m.dispose(false,false);extra.clear();}};
}

const KINDS=['position','normal','matricesIndices','matricesWeights'];
const F=new Float32Array(1);
const raw=(mesh,kind)=>{
 const v=mesh.geometry.getVertexBuffer(kind),d=v.getData(),b=d instanceof ArrayBuffer?new Uint8Array(d):ArrayBuffer.isView(d)?new Uint8Array(d.buffer,d.byteOffset,d.byteLength):new Uint8Array(Float32Array.from(d).buffer);
 const view=new DataView(b.buffer,b.byteOffset,b.byteLength),wide={5120:1,5121:1,5123:2,5126:4}[v.type],read={5120:o=>view.getInt8(o),5121:o=>view.getUint8(o),5123:o=>view.getUint16(o,true),5126:o=>view.getFloat32(o,true)}[v.type],most=v.normalized?{5120:127,5121:255,5123:65535}[v.type]:1;
 return i=>Array.from({length:v.getSize()},(_,k)=>{F[0]=Math.max(v.normalized?-1:-Infinity,read(v.byteOffset+i*v.byteStride+k*wide)/most);return F[0];}).join(' ');
};

for(const id of ['apprentice-elena','joachim'])test(id+': merges multi-part skinned outlines bit-for-bit, welds UV seams, matches LOD tiers, and cleans up with zero leaks',async()=>{
 const engine=new NullEngine({renderWidth:844,renderHeight:390}),scene=new Scene(engine);
 const camera=new ArcRotateCamera('c',0,1.2,3,new Vector3(0,1,0),scene);scene.activeCamera=camera;
 const candidates=new VillageActiveCandidates(scene,{holdLod:true});
 const world={scene,gameplayV03:true,touchDevice:true},spec=castSpec(id);
 const direct=createDirectCastWorld(world,spec,{load,initializeDecoders:async()=>{}}),uncover=coverPreparation();
 const record=await direct.add('one',{position:[0,0,0]});uncover();
 const hulls=record.encounter.asset.meshes.filter(mesh=>isRuntimeOutline(mesh)&&mesh.getTotalVertices()>0);
 assert.ok(hulls.length>=2,`${id} should have multiple outline hulls`);

 const before={meshes:scene.meshes.length,geometries:scene.geometries.length,groups:oneInkCounts.groups};
 const lighter=lightenCast(world,record,spec.height);await lighter.settled;
 // Elena shares the same inkGap across head & body -> 1 merged draw call; Joachim uses distinct headGap (.002) vs body (.012) -> preserves 2 separate UV-seam-welded groups without losing per-part inkGap fidelity.
 const expectedGroups=id==='joachim'?2:1;
 assert.equal(lighter.joinedInk,expectedGroups,`${id} OneInk group count`);
 assert.equal(oneInkCounts.groups,before.groups+expectedGroups);

 const pick=(radius)=>{
  camera.radius=radius;camera.getViewMatrix(true);scene._renderId++;
  return hulls.map(h=>scene.customLODSelector(h,camera));
 };

 // Near (LOD0): merged mesh(es) with exact triangle & attribute preservation and welded UV seams.
 const near=pick(3);
 const mergedList=near.filter(m=>m?.metadata?.oneInkMesh===true);
 assert.equal(mergedList.length,expectedGroups,'exact OneInk draw count at LOD0');
 assert.equal(near.filter(m=>m===null).length,hulls.length-expectedGroups,'merged sibling parts return null');
 const merged=mergedList[0];
 assert.ok(merged.isBlocked,'never drawn on its own');
 assert.equal(merged.skeleton,hulls[0].skeleton);
 assert.equal(merged.getWorldMatrix(),hulls[0].getWorldMatrix());

 if(expectedGroups===1){
  const mine=merged.getIndices(),own=KINDS.map(kind=>raw(merged,kind));
  let at=0;
  for(const h of hulls){
   const list=h.getIndices(),from=KINDS.map(kind=>raw(h,kind));
   for(let i=0;i<list.length;i++,at++){
    for(let k=0;k<KINDS.length;k++){
     if(own[k](mine[at])!==from[k](list[i]))assert.fail(`${id} ${h.name} ${KINDS[k]} corner ${i}`);
    }
   }
  }
  assert.equal(at,mine.length);
 }
 const totalOrigVerts=hulls.reduce((s,h)=>s+h.getTotalVertices(),0);
 const totalMergedVerts=mergedList.reduce((s,m)=>s+m.getTotalVertices(),0);
 assert.ok(totalMergedVerts<totalOrigVerts,`UV seams welded (${totalOrigVerts} -> ${totalMergedVerts})`);

 // Far & distant tiers pick lighter merged index buffers sharing the exact same GPU vertex buffer.
 const far=pick(CAST_LIGHTER.far+3);
 const mergedFar=far.filter(m=>m?.metadata?.oneInkMesh===true);
 assert.equal(mergedFar.length,expectedGroups,'far tier uses merged lighter indices');
 assert.ok(mergedFar.reduce((s,m)=>s+m.getTotalIndices(),0)<mergedList.reduce((s,m)=>s+m.getTotalIndices(),0),'far tier has fewer triangles');
 assert.equal(mergedFar[0].getVertexBuffer('position').getBuffer(),mergedList[0].getVertexBuffer('position').getBuffer(),'far tier shares deduplicated vertex buffer');

 const distant=pick(CAST_LIGHTER.distant+4);
 const mergedDist=distant.filter(m=>m?.metadata?.oneInkMesh===true);
 assert.equal(mergedDist.length,expectedGroups,'distant tier uses merged coarsest indices');
 assert.ok(mergedDist.reduce((s,m)=>s+m.getTotalIndices(),0)<mergedFar.reduce((s,m)=>s+m.getTotalIndices(),0),'distant tier has fewest triangles');

 // Dynamic fallbacks: hiding a part, different visibility, different tint, or disabling ?fast-oneink falls back cleanly.
 const [a,b]=hulls;
 const fallsBack=label=>{const r=pick(3);assert.ok(!r.includes(merged),label);};
 const mergesAgain=label=>{const r=pick(3);assert.ok(r.includes(merged),label);};

 if(expectedGroups===1){
  b.isVisible=false;fallsBack('hidden sibling');b.isVisible=true;mergesAgain('restored sibling');
  a.visibility=.5;fallsBack('mismatched visibility');b.visibility=.5;mergesAgain('matched fade');a.visibility=b.visibility=1;mergesAgain('full opacity');
  const oldTint=b.metadata.outlineTint;b.metadata.outlineTint=new Color3(1,0,0);fallsBack('tint mismatch');b.metadata.outlineTint=oldTint;mergesAgain('tint restored');
 }
 setOneInk(false);assert.equal(oneInkOn(),false);fallsBack('fast-oneink=0');setOneInk(true);mergesAgain('fast-oneink=1');

 // Clean disposal leaves zero leaked meshes/geometries/counters and detaches metadata.
 lighter.dispose();
 assert.deepEqual({meshes:scene.meshes.length,geometries:scene.geometries.length,groups:oneInkCounts.groups},before);
 assert.ok(hulls.every(h=>h.metadata.oneInk===undefined));
 candidates.dispose();direct.remove();scene.dispose();engine.dispose();
});

test('ARM_INK compatibility merges arm-bearing and non-arm parts (Rika pattern) with armAt = -1 on non-arm vertices',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 const camera=new ArcRotateCamera('c',0,1.2,4,Vector3.Zero(),scene);scene.activeCamera=camera;
 const skel=new Skeleton('sk','sk',scene);new Bone('root',skel,null,Matrix.Identity());
 const makePart=(name,offsetX,withArm)=>{
  const body=MeshBuilder.CreateBox(name,{size:.5},scene);
  body.skeleton=skel;body.computeBonesUsingShaders=true;body.numBoneInfluencers=4;
  const n=body.getTotalVertices(),idx=new Float32Array(n*4),w=new Float32Array(n*4);
  for(let i=0;i<n;i++)w[i*4]=1;
  body.setVerticesData('matricesIndices',idx,false,4);
  body.setVerticesData('matricesWeights',w,false,4);
  body.bakeTransformIntoVertices(Matrix.Translation(offsetX,0,0));
  const armMore={key:'arm',attributes:['armAt'],uniforms:[],head:'',first:'',main:'',bind(){}};
  if(withArm){
   body.setVerticesBuffer(new VertexBuffer(engine,new Float32Array(n).fill(2.5),'armAt',false,false,1));
   body.metadata={armOver:{over:new Float32Array(8)},inkMore:armMore,fullInk:true};
  }else{
   body.metadata={fullInk:true};
  }
  const [shell]=attachCharacterOutlines({meshes:[body]},'elena');
  shell.material=outlineMaterial(scene,'painted-hero',withArm?armMore:null);
  if(withArm)shell.metadata.armOver=body.metadata.armOver;
  shell.metadata.characterStyleGroup='npc';shell.metadata.outlinePixels=.6;
  return {body,shell};
 };
 const p0=makePart('body0',-1,false),p1=makePart('arm1',0,true),p2=makePart('skirt2',1,false);
 const joined=joinInks(scene,[p0.shell,p1.shell,p2.shell]);
 assert.equal(joined.made.length,1,'all 3 shells merge into 1 OneInk group with ARM_INK');
 scene._renderId++;
 const m0=p0.shell.metadata.oneInk.standFor(p0.shell,camera);
 const m1=p1.shell.metadata.oneInk.standFor(p1.shell,camera);
 const m2=p2.shell.metadata.oneInk.standFor(p2.shell,camera);
 assert.ok(m0&&m0.metadata.oneInkMesh===true);
 assert.equal(m1,null);assert.equal(m2,null);
 assert.equal(m0.material,p1.shell.material,'merged mesh wears ARM_INK material');
 assert.equal(m0.metadata.armOver,p1.shell.metadata.armOver);
 const armData=m0.getVerticesData('armAt');
 assert.ok(armData.some(v=>v===2.5),'arm vertices keep exact armAt = 2.5');
 assert.ok(armData.some(v=>v===-1),'non-arm vertices receive armAt = -1.0 (armPull = 0)');
 joined.dispose();scene.dispose();engine.dispose();
});

test('single-part high-UV-seam skinned shell welds duplicate vertices while low-seam single shell stays untouched',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 const skel=new Skeleton('pet','pet',scene);new Bone('root',skel,null,Matrix.Identity());
 // Duplicate a cube's vertices 2x (simulating heavy UV seams with identical pos/normal/bones).
 const body=MeshBuilder.CreateBox('dog',{size:.5},scene);
 const pos=body.getVerticesData('position'),nrm=body.getVerticesData('normal'),idx=body.getIndices();
 const n=pos.length/3,pos2=new Float32Array(pos.length*2),nrm2=new Float32Array(nrm.length*2);
 pos2.set(pos,0);pos2.set(pos,pos.length);nrm2.set(nrm,0);nrm2.set(nrm,nrm.length);
 const idx2=Uint16Array.from([...idx,...idx.map(i=>i+n)]);
 body.setVerticesData('position',pos2,false);body.setVerticesData('normal',nrm2,false);body.setIndices(idx2);
 const bi=new Float32Array(n*2*4),bw=new Float32Array(n*2*4);for(let i=0;i<n*2;i++)bw[i*4]=1;
 body.setVerticesData('matricesIndices',bi,false,4);body.setVerticesData('matricesWeights',bw,false,4);
 body.skeleton=skel;body.computeBonesUsingShaders=true;body.numBoneInfluencers=4;body.metadata={fullInk:true};
 const [shell]=attachCharacterOutlines({meshes:[body]},'wolf');
 const joined=joinInks(scene,[shell]);
 assert.equal(joined.made.length,1,'high-seam single shell gets UV-seam welded');
 assert.equal(joined.made[0].vertsBefore,n*2);
 assert.equal(joined.made[0].vertsAfter,n,'50% duplicate seam vertices welded cleanly');
 joined.dispose();scene.dispose();engine.dispose();
});

test('OneInk yields when hero-net narrows a part subMesh index range and resumes at LOD0',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 const camera=new ArcRotateCamera('c',0,1.2,4,Vector3.Zero(),scene);scene.activeCamera=camera;
 const skel=new Skeleton('sk','sk',scene);new Bone('root',skel,null,Matrix.Identity());
 const makePart=(name,offsetX)=>{
  const body=MeshBuilder.CreateBox(name,{size:.5},scene);
  body.skeleton=skel;body.computeBonesUsingShaders=true;body.numBoneInfluencers=4;
  const n=body.getTotalVertices(),idx=new Float32Array(n*4),w=new Float32Array(n*4);
  for(let i=0;i<n;i++)w[i*4]=1;
  body.setVerticesData('matricesIndices',idx,false,4);
  body.setVerticesData('matricesWeights',w,false,4);
  body.bakeTransformIntoVertices(Matrix.Translation(offsetX,0,0));
  body.metadata={fullInk:true};
  const [shell]=attachCharacterOutlines({meshes:[body]},'elena');
  shell.material=outlineMaterial(scene,'painted-hero',null);
  shell.metadata.characterStyleGroup='player';shell.metadata.outlinePixels=.6;
  return {body,shell};
 };
 const p0=makePart('head0',0),p1=makePart('body1',1);
 const joined=joinInks(scene,[p0.shell,p1.shell]);
 assert.equal(joined.made.length,1);
 const fullCount=p0.shell.subMeshes[0].indexCount;
 scene._renderId++;
 assert.ok(p0.shell.metadata.oneInk.standFor(p0.shell,camera)?.metadata?.oneInkMesh===true,'merged at full LOD0');
 // Simulate hero-net narrowing subMesh to a reduced index range
 p0.shell.subMeshes[0].indexStart=fullCount;
 p0.shell.subMeshes[0].indexCount=Math.floor(fullCount/2);
 scene._renderId++;
 assert.equal(p0.shell.metadata.oneInk.standFor(p0.shell,camera),undefined,'yields so hero-net reduced outline draws');
 // Restore LOD0 (close-up / talk / character window)
 p0.shell.subMeshes[0].indexStart=0;
 p0.shell.subMeshes[0].indexCount=fullCount;
 scene._renderId++;
 assert.ok(p0.shell.metadata.oneInk.standFor(p0.shell,camera)?.metadata?.oneInkMesh===true,'resumes merged OneInk at LOD0');
 joined.dispose();scene.dispose();engine.dispose();
});
