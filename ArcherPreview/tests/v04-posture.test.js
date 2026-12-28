// User 2026-12-26: "제나의 자세가 뒤틀려있음. 모든 캐릭터 서있는 자세가 이상하고목이 꺾여있는데다 팔에 뼈나 관절도 없어보임", "제나가 안보이다가 아주 가까이 가야 나타남".
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {ArcRotateCamera,NullEngine,PBRMaterial,Quaternion,Scene,TransformNode,Vector3,VertexBuffer} from '@babylonjs/core';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import '@babylonjs/loaders/glTF/index.js';
import {readBinaryMapContainer,readMapContainer} from '../src/map-container.js';
import {withResidentFaceRig} from '../src/v03/resident-face-models.js';
import {CAST_ENTRIES} from '../src/v03/cast-catalog.js';
import {CAST_MODELS,createCastVisuals} from '../src/v03/cast-models.js';
import {DIRECT_CAST} from '../src/v03/cast-direct.js';
import {createCinematicPoseSampler} from '../src/cinematic-pose-sampler.js';
import {OWN,standWell} from '../src/v03/posture.js';
import {bonesOf} from '../src/v03/joint-settle.js';
import {skipWaits} from './helpers/skip-waits.js';
skipWaits();

const D=180/Math.PI,json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)));
async function resident(scene,key){
 const id=CAST_MODELS[key],entry=withResidentFaceRig(CAST_ENTRIES.find(row=>row.assetId===id)??{assetId:id,runtime:{model:json(`../public/assets/npc-${id}.json`).assets[id].model.replace('./','assets/')}}),g=json('../public/'+entry.runtime.model);
 for(const b of g.buffers)b.uri='data:application/octet-stream;base64,'+readFileSync(new URL('../public/assets/content/'+b.uri,import.meta.url)).toString('base64');for(const m of g.meshes)for(const p of m.primitives)delete p.material;
 for(const name of ['extensionsRequired','extensionsUsed','images','materials','textures'])delete g[name];return {id,asset:await readMapContainer(scene,g,'file:///',{skipMaterials:true})};
}
async function direct(scene,key){
 await MeshoptDecoder.ready;const saved=MeshoptCompression._Default;
 MeshoptCompression._Default={decodeGltfBufferAsync:async(input,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,input,mode,filter);return out;},dispose(){}};
 try{return {id:DIRECT_CAST[key].id,asset:await readBinaryMapContainer(scene,readFileSync(fileURLToPath(DIRECT_CAST[key].url)),'',{skipMaterials:true,fileName:'cast.glb'})};}finally{MeshoptCompression._Default=saved;}
}
function standing(scene,key,asset){
 const root=new TransformNode(key,scene);root.rotationQuaternion=Quaternion.RotationAxis(Vector3.Up(),.7);for(const group of asset.animationGroups)group.stop();
 for(const node of [...asset.meshes,...asset.transformNodes])if(!node.parent)node.parent=root;for(const node of [root,...asset.transformNodes])node.computeWorldMatrix(true);return root;
}
// What a body does at one moment, degrees and metres, in the frame of the way it stands: how far back and head lean, how far apart the feet are and how high.
function look(root,asset,rest){
 for(const node of asset.transformNodes)node.computeWorldMatrix(true);
 const away=Quaternion.Inverse(root.absoluteRotationQuaternion),node=name=>rest.get(name).node,at=name=>node(name).getAbsolutePosition().subtract(root.position).applyRotationQuaternion(away),lean=name=>{const u=Vector3.Up().applyRotationQuaternion(away.multiply(node(name).absoluteRotationQuaternion).multiply(Quaternion.Inverse(rest.get(name).restQ)));return Math.acos(Math.min(1,u.y))*D;};
 const bend=side=>{const a=at(side+'Arm'),e=at(side+'ForeArm'),h=at(side+'Hand');return Math.acos(Math.min(1,Vector3.Dot(e.subtract(a).normalize(),h.subtract(e).normalize())))*D;};
 return {back:lean('Spine2'),neck:lean('Neck'),head:lean('Head'),bend:Math.min(bend('Left'),bend('Right')),left:at('LeftFoot'),right:at('RightFoot'),shoulders:Math.abs(at('LeftArm').y-at('RightArm').y)};
}
const PEOPLE=['herbalist','elder','innkeeper','smith','youth','chief','driver','chief-son','guard','trainee-boy','trainee-girl'];
test('everybody of the village stands upright on both feet with bent elbows, while they wait and while they listen',async t=>{
 for(const key of PEOPLE){
  const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
  try{
   const {id,asset}=await (CAST_MODELS[key]?resident(scene,key):direct(scene,key)),root=standing(scene,key,asset),rest=new Map(bonesOf(asset).map(row=>[row.name,row])),idle=asset.animationGroups.some(g=>g.name==='Idle_Stand')?'Idle_Stand':'Idle_02';
   const through=(clips,each)=>{const sampler=createCinematicPoseSampler({actor:root,asset,config:{animations:{idle}}});for(const clip of clips){const group=asset.animationGroups.find(g=>g.name===clip);if(!group)continue;const long=(group.to-group.from)/(group.targetedAnimations[0].animation.framePerSecond||60);for(let k=0;k<24;k++){sampler.sample([{clipId:clip,time:long*k/24,weight:1}],0);each(look(root,asset,rest));}}};
   const worst=clips=>{const o={back:0,neck:0,head:0,bend:180,shoulders:0,wide:0};through(clips,v=>{for(const k of ['back','neck','head','shoulders'])o[k]=Math.max(o[k],v[k]);o.bend=Math.min(o.bend,v.bend);o.wide=Math.max(o.wide,Math.abs(v.left.x-v.right.x));});return o;};
   const calm=[idle,'Listening_Gesture'],own=asset.animationGroups.length,before=worst(calm),count=[scene.animationGroups.length,scene.transformNodes.length,scene.onBeforeRenderObservable.observers.length],did=standWell(asset,{id,root,tall:1.8}),after=worst(calm);
   assert.ok(did?.clips>=2,key);assert.equal(standWell(asset,{id,root}),null,key+': once');
   const kept=asset.animationGroups.filter(g=>g.name.endsWith(OWN)).length;assert.deepEqual([scene.animationGroups.length,scene.transformNodes.length,scene.onBeforeRenderObservable.observers.length],[count[0]+asset.animationGroups.length-own,count[1],count[2]],key+': nothing left behind');assert.equal(kept,key==='driver'?1:0);assert.equal(asset.animationGroups.length-own,{driver:2,'chief-son':2}[key]??0,key+': only the clips that are his own');
   // Nobody stands like a doll: the weight is on one leg, the arms are not each other's mirror.
   {const sampler=createCinematicPoseSampler({actor:root,asset,config:{animations:{idle}}});sampler.sample([{clipId:idle,time:0,weight:1}],0);look(root,asset,rest);const u=Vector3.Up().applyRotationQuaternion(Quaternion.Inverse(root.absoluteRotationQuaternion).multiply(rest.get('Hips').node.absoluteRotationQuaternion).multiply(Quaternion.Inverse(rest.get('Hips').restQ))),w=['Left','Right'].map(side=>rest.get(side+'Hand').node.getAbsolutePosition().subtract(root.position).applyRotationQuaternion(Quaternion.Inverse(root.absoluteRotationQuaternion)));w[1].x*=-1;assert.ok(Math.abs(Math.asin(u.x))*D>(key==='chief'?1.5:2.5),key+': hips level '+u.x);assert.ok(key==='chief'||w[0].subtract(w[1]).length()>.015,key+': one arm mirrors the other '+w[0].subtract(w[1]).length());}
   assert.ok(after.neck<18,`${key}: neck ${after.neck}`);assert.ok(after.head<17,`${key}: head ${after.head}`);assert.ok(after.back<({chief:17,elder:16}[key]??11),`${key}: back ${after.back}`);
   assert.ok(after.bend>8,`${key}: elbows ${after.bend}`);assert.ok(after.shoulders<.06,`${key}: shoulders ${after.shoulders}`);
   // The feet stand where they are through every clip.
   let first=null;through([...calm,'Talk_with_Hands_Open','Stand_and_Chat'],v=>{first??=v;for(const foot of ['left','right'])assert.ok(v[foot].subtract(first[foot]).length()<.012,`${key}: ${foot} foot slides ${v[foot].subtract(first[foot]).length()}`);});
   // From the side ear, shoulder and hip are one line (user 2026-12-26 of the herbalist: "목부터 자세가 엉망임"): the ear no more than 3 cm ahead of the shoulders.
   if(['herbalist','elder','innkeeper'].includes(key)){let ahead=-1;through([...calm,'Talk_with_Hands_Open'],()=>{const f=Vector3.Forward(true).applyRotationQuaternion(root.absoluteRotationQuaternion),head=rest.get('Head'),at=name=>Vector3.Dot(rest.get(name).node.getAbsolutePosition(),f),ear=new Vector3(0,.06,.005).applyRotationQuaternion(head.node.absoluteRotationQuaternion.multiply(Quaternion.Inverse(head.restQ)));ahead=Math.max(ahead,Vector3.Dot(ear,f)+at('Head')-(at('LeftArm')+at('RightArm'))/2);});t.diagnostic(`${key}: the ear ${(ahead*100).toFixed(1)} cm ahead of the shoulders`);assert.ok(ahead>-.03&&ahead<.03,`${key}: head ahead ${ahead}`);}
   const say=o=>`back ${o.back.toFixed(0)} neck ${o.neck.toFixed(0)} head ${o.head.toFixed(0)} elbow ${o.bend.toFixed(0)} feet ${(o.wide*100).toFixed(0)} cm`;t.diagnostic(`${key}: ${say(before)} -> ${say(after)}, ${did.ms.toFixed(0)} ms`);
  }finally{scene.dispose();engine.dispose();}
 }
});
test('Jena is drawn from far away: her lighter copies hold the weights her body has, after her jaw was given to her head',async()=>{
 // Her earlier model, which stays the fallback (?residents=old): the head of 2026-12-28 is drawn from its own file.
 const heads=globalThis.moonforestResidentHeads;globalThis.moonforestResidentHeads=false;
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',.4,1.1,9,Vector3.Zero(),scene);
 try{
  let record=null;const npc={async add(assetId){const {asset}=await resident(scene,'herbalist'),root=standing(scene,'herbalist',asset),mesh=asset.meshes.find(m=>m.getTotalVertices());mesh.material=new PBRMaterial('herbalist',scene);const encounter={actor:root,asset,config:{animations:{idle:'Idle_Stand'}}};
   record={ready:true,encounter,sampler:createCinematicPoseSampler(encounter),entry:{geometry:{clipDurations:Object.fromEntries(asset.animationGroups.map(g=>[g.name,(g.to-g.from)/60]))}}};},get:()=>record,remove(){},setTransform(){}};
  const world={scene,gameplayV03:true,touchDevice:true,shadows:null,lighting:null},visual=createCastVisuals({getWorld:()=>world,loadRuntime:()=>npc,now:()=>0})(scene,'herbalist');visual.place(0,0,0);await visual.settled;
  const mesh=record.encounter.asset.meshes.find(m=>m.getTotalVertices()>9000&&m.skeleton);let far=[];for(let i=0;i<200&&!(far=mesh.getLODLevels()).length;i++)await new Promise(resolve=>setTimeout(resolve,20));
  assert.ok(far.length>0,'a lighter copy');const weights=mesh.geometry.getVertexBuffer(VertexBuffer.MatricesWeightsKind);
  for(const {mesh:copy} of far)assert.equal(copy.geometry.getVertexBuffer(VertexBuffer.MatricesWeightsKind)._buffer,weights._buffer,copy.name);assert.ok(weights._buffer.getBuffer()!==null);
  visual.dispose();
 }finally{globalThis.moonforestResidentHeads=heads;scene.dispose();engine.dispose();}
});
test('the mouths of the chief, Halian and the coachman hang from their heads, lie on their skin and move while they speak',async()=>{
 const {createCastLife,CAST_FACES}=await import('../src/v03/cast-life.js');
 for(const key of ['chief','chief-son','driver']){
  const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',Math.PI/2,1.2,2,new Vector3(0,1.5,0),scene);
  try{
   const {asset}=await (CAST_MODELS[key]?resident(scene,key):direct(scene,key)),root=standing(scene,key,asset);for(const mesh of asset.meshes)if(mesh.getTotalVertices())mesh.material=new PBRMaterial(key+(mesh.getTotalVertices()<3000?'-face':''),scene);
   let calls=0;const life=await Promise.race([createCastLife({scene,key,asset,root,faces:{[key]:{...CAST_FACES[key],url:'data:,'}}}),new Promise(resolve=>setTimeout(()=>resolve(null),9000))]);assert.ok(life,key+': nobody waits for a picture that does not come');
   const mesh=life.lids.mesh,head=asset.transformNodes.find(node=>node.name.endsWith('Head'));assert.ok(mesh.parent===head&&mesh.skeleton===null,key);assert.equal(mesh.isVerticesDataPresent(VertexBuffer.MatricesWeightsKind),false);
   const update=mesh.updateVerticesData;mesh.updateVerticesData=function(kind,...rest){if(kind==='position')calls++;return update.call(this,kind,...rest);};
   const draw=()=>{for(const node of asset.transformNodes)node.computeWorldMatrix(true);for(const s of asset.skeletons)s.prepare(true);mesh.computeWorldMatrix(true);mesh.onBeforeRenderObservable.notifyObservers(mesh);};
   draw();draw();calls=0;draw();assert.equal(calls,0,key+': still, nothing is laid');head.rotationQuaternion=head.rotationQuaternion.multiply(Quaternion.RotationAxis(Vector3.Up(),.2));draw();assert.equal(calls,0,key+': it turns with the head, its places are written once (firm, face-sheet.js)');
   life.speak(3);const seen=new Set();for(let i=0;i<40;i++){life.update(1/60);life.lids.step(1/60);seen.add(mesh.isVisible?Math.max(...Array.from(mesh.getVerticesData('color')).filter((_,k)=>k%4===3)).toFixed(1):'0');}assert.ok(seen.has('1.0'),key+': '+[...seen]);life.dispose();
  }finally{scene.dispose();engine.dispose();}
 }
});
