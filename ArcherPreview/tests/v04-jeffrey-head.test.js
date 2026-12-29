// Jeffrey's head fits his body (user 2026-12-28, twice: "제프리 머리크기가 이상할정도로 작음"): from chin to hair it was a sixth of his height, Joachim's is more than two elevenths; it was made larger, then a little less ("제프리는 조금만 줄여줘").
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera,NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {readMapContainer} from '../src/map-container.js';
import {createCinematicPoseSampler} from '../src/cinematic-pose-sampler.js';
import {CAST_ENTRIES} from '../src/v03/cast-catalog.js';
import {CAST_MODELS,HEADS,createCastVisuals,growHead} from '../src/v03/cast-models.js';
import {withResidentFaceRig} from '../src/v03/resident-face-models.js';
import {bareCast} from './helpers/cast-rig.js';

const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url))),PEOPLE=['youth'];
async function model(scene,key){
 const id=CAST_MODELS[key],entry=withResidentFaceRig(CAST_ENTRIES.find(row=>row.assetId===id)??{assetId:id,runtime:{model:json(`../public/assets/npc-${id}.json`).assets[id].model.replace('./','assets/')}}),g=json('../public/'+entry.runtime.model);
 for(const b of g.buffers)b.uri='data:application/octet-stream;base64,'+readFileSync(new URL('../public/assets/content/'+b.uri,import.meta.url)).toString('base64');for(const m of g.meshes)for(const p of m.primitives)delete p.material;
 for(const name of ['extensionsRequired','extensionsUsed','images','materials','textures'])delete g[name];return readMapContainer(scene,g,'file:///',{skipMaterials:true});
}
test('his head is a little smaller than Joachim\'s and stays so through every clip',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',.4,1.1,4,Vector3.Zero(),scene);let clock=0;const records=new Map();
 const npc={async add(assetId,{instanceId,scale=1}){
  const key=PEOPLE.find(k=>CAST_MODELS[k]===assetId),asset=await model(scene,key),root=new TransformNode(key,scene),carrier=new TransformNode(key+' carrier',scene);root.rotationQuaternion=new Quaternion();root.scaling.setAll(scale);carrier.parent=root;for(const group of asset.animationGroups)group.stop();
  for(const node of [...asset.meshes,...asset.transformNodes])if(!node.parent)node.parent=carrier;for(const node of [root,carrier,...asset.meshes,...asset.transformNodes])node.computeWorldMatrix(true);
  const hips=asset.transformNodes.find(node=>node.name.endsWith('mixamorig:Hips')),encounter={actor:root,asset,config:{npc:{rootMotion:'in-place'}},npcCarrier:carrier,npcCarrierOrigin:carrier.position.clone(),npcMotionRoot:hips,npcMotionAnchor:Vector3.TransformCoordinates(hips.getAbsolutePosition(),root.getWorldMatrix().clone().invert())};
  records.set(instanceId,{ready:true,encounter,sampler:createCinematicPoseSampler(encounter),entry:{geometry:{clipDurations:Object.fromEntries(asset.animationGroups.map(g=>[g.name,(g.to-g.from)/60]))}}});
 },get:id=>records.get(id),remove(){},setTransform(){}};
 try{
  const visual=createCastVisuals({getWorld:()=>({scene}),loadRuntime:()=>npc,now:()=>clock,direct:bareCast})(scene,'youth');visual.place(0,0,0,0);await visual.settled;
  const record=[...records.values()][0],{asset,actor}=record.encounter,joint=name=>asset.transformNodes.find(node=>node.name.endsWith('mixamorig:'+name)),body=actor.scaling.y,size=name=>joint(name).absoluteScaling.y/body;
  const skin=asset.meshes.filter(mesh=>mesh.skeleton&&mesh.getTotalVertices()).sort((a,b)=>b.getTotalVertices()-a.getTotalVertices())[0],unit=joint('Spine2').absoluteScaling.y/body;
  for(const clip of Object.keys(record.entry.geometry.clipDurations))for(const time of [0,.4,1.1]){
   record.sampler.sample([{clipId:clip,time,weight:1}],0);for(const node of asset.transformNodes)node.computeWorldMatrix(true);
   assert.ok(Math.abs(size('Head')/unit-HEADS.youth.head)<1e-3,clip+': '+size('Head')/unit);assert.ok(Math.abs(size('Neck')/unit-HEADS.youth.neck)<1e-3);assert.ok(Math.abs(size('LeftArm')/unit-1)<1e-3,'nothing else grew');
  }
  // Chin to hair over his height. (1.455 m: his chin as it stood, 2 cm under the joint of his head.)
  record.sampler.sample([{clipId:'Idle_Stand',time:0,weight:1}],0);for(const node of asset.transformNodes)node.computeWorldMatrix(true);skin.skeleton.prepare(true);skin.computeWorldMatrix(true);
  const p=skin.getPositionData(true,true),world=skin.getWorldMatrix(),q=new Vector3();let top=0;for(let i=0;i<p.length;i+=3){Vector3.TransformCoordinatesFromFloatsToRef(p[i],p[i+1],p[i+2],world,q);if(q.y>top)top=q.y;}
  const chin=joint('Head').getAbsolutePosition().y-.022*HEADS.youth.head,share=(top-chin)/top;assert.ok(share>.168&&share<.18,'chin to hair over height: '+share.toFixed(3));
 }finally{scene.dispose();engine.dispose();}
});
test('a body without a row, or without the joints, is left alone',()=>{
 assert.equal(growHead([],HEADS.youth),false);assert.equal(growHead([{name:'mixamorig:Head'},{name:'mixamorig:Neck'}],undefined),false);assert.deepEqual(Object.keys(HEADS),['youth','guard','trainee-boy','trainee-girl']);
});
