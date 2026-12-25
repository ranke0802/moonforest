// User 2026-12-25: "병목부분 최적화해줘 지금 전체 적으로 느림", "품질도 중요해". A villager's joints are only marked after the clip is sampled and built when they
// are asked for, no longer all of them every time (three quarters of the village's matrices were thrown away). The same village is lived
// through twice, the old way and the new: every joint, every bone of the picture must be the same number in every frame.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera,Matrix,NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {readMapContainer} from '../src/map-container.js';
import {withResidentFaceRig} from '../src/v03/resident-face-models.js';
import {CAST_ENTRIES} from '../src/v03/cast-catalog.js';
import {CAST_MODELS,createCastVisuals} from '../src/v03/cast-models.js';
import {createCinematicPoseSampler} from '../src/cinematic-pose-sampler.js';

const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)));
async function body(scene,key){
 const id=CAST_MODELS[key],entry=withResidentFaceRig(CAST_ENTRIES.find(row=>row.assetId===id)??{assetId:id,runtime:{model:json(`../public/assets/npc-${id}.json`).assets[id].model.replace('./','assets/')}}),g=json('../public/'+entry.runtime.model);
 for(const b of g.buffers)b.uri='data:application/octet-stream;base64,'+readFileSync(new URL('../public/assets/content/'+b.uri,import.meta.url)).toString('base64');for(const m of g.meshes)for(const p of m.primitives)delete p.material;
 for(const name of ['extensionsRequired','extensionsUsed','images','materials','textures'])delete g[name];return readMapContainer(scene,g,'file:///',{skipMaterials:true});
}
async function live(keys,all){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',.4,1.1,9,Vector3.Zero(),scene);
 let seed=11,clock=0,built=0;const random=Math.random,compose=Matrix.ComposeToRef;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);Matrix.ComposeToRef=(...args)=>{built++;return compose.apply(Matrix,args);};
 try{
  const records=new Map(),npc={
   async add(assetId,{instanceId}){
    const key=keys.find(k=>CAST_MODELS[k]===assetId),asset=await body(scene,key),root=new TransformNode(key,scene),carrier=new TransformNode(key+' carrier',scene);root.rotationQuaternion=new Quaternion();carrier.parent=root;for(const group of asset.animationGroups)group.stop();
    for(const node of [...asset.meshes,...asset.transformNodes])if(!node.parent)node.parent=carrier;for(const node of [root,carrier,...asset.meshes,...asset.transformNodes])node.computeWorldMatrix(true);
    const hips=asset.transformNodes.find(node=>node.name.endsWith('mixamorig:Hips')),anchor=Vector3.TransformCoordinates(hips.getAbsolutePosition(),root.getWorldMatrix().clone().invert());
    const encounter={actor:root,asset,config:{npc:{rootMotion:'in-place'}},npcCarrier:carrier,npcCarrierOrigin:carrier.position.clone(),npcMotionRoot:hips,npcMotionAnchor:anchor},own=createCinematicPoseSampler(encounter);
    records.set(instanceId,{ready:true,encounter,sampler:all?{...own,sample:(list,time,palette)=>own.sample(list,time,palette,true)}:own,entry:{geometry:{clipDurations:Object.fromEntries(asset.animationGroups.map(g=>[g.name,(g.to-g.from)/60]))}}});
   },
   get:id=>records.get(id),remove(){},setTransform(){},
  };
  const create=createCastVisuals({getWorld:()=>({scene}),loadRuntime:()=>npc,now:()=>clock}),people=[];
  for(const [i,key] of keys.entries()){const v=create(scene,key);v.place(i*2-4,0,(i%2)*2,i);await v.settled;people.push(v);}
  const player={x:0,y:0,z:-3};for(const v of people)v.roam({radius:3,free:()=>true,heightAt:()=>0,player:()=>player});
  const seen=[];let frames=0;
  for(let k=0;k<900;k++){
   clock+=[16,17,33,21][k%4];
   // She walks in among them, speaks to one after another, and goes.
   player.x=Math.sin(k*.01)*5;player.z=-3+Math.sin(k*.013)*4;
   if(k%150===40)people[(k/150|0)%people.length].talk(true,()=>player);if(k%150===120)people[(k/150|0)%people.length].talk(false);
   if(k===300)people[1].walkTo(2,3,{heightAt:()=>0});if(k===500)people[2].gesture('Listening_Gesture');
   if(k===600)people[3].drive({x:3,y:0,z:2,yaw:1,speed:3.4});if(k===700)people[3].drive(null);
   scene.render();frames++;
   if(k%3)continue;
   // The whole picture: where every joint is and every bone's matrix, as numbers.
   const row=[];for(const record of records.values()){for(const node of record.encounter.asset.transformNodes){const q=node.rotationQuaternion;if(q)row.push(q.x,q.y,q.z,q.w);row.push(node.position.x,node.position.y,node.position.z);}for(const s of record.encounter.asset.skeletons){s.prepare(true);row.push(...s.getTransformMatrices(null));}}
   seen.push(Float64Array.from(row));
   if(k%30===0){const kept=built;for(const record of records.values())for(const node of [...record.encounter.asset.transformNodes,...record.encounter.asset.meshes]){const is=node.getWorldMatrix().clone();assert.ok(is.equals(node.computeWorldMatrix(true)),`frame ${k}: ${node.name} is behind`);}built=kept;}
  }
  return {seen,built:built/frames};
 }finally{Math.random=random;Matrix.ComposeToRef=compose;scene.dispose();engine.dispose();}
}
test('the village lives the same day to the last bit with a share of the matrices',async t=>{
 const keys=['chief','smith','innkeeper','youth','herbalist'].filter(key=>CAST_MODELS[key]);assert.ok(keys.length>=4);
 const old=await live(keys,true),now=await live(keys,false);assert.equal(old.seen.length,now.seen.length);
 let numbers=0;old.seen.forEach((a,k)=>{const b=now.seen[k];assert.equal(a.length,b.length);for(let i=0;i<a.length;i++)if(a[i]!==b[i])assert.fail(`picture ${k}, number ${i}: ${a[i]} ${b[i]}`);numbers+=a.length;});
 let moved=0;for(let i=0;i<now.seen[0].length;i++)if(now.seen[0][i]!==now.seen.at(-1)[i])moved++;assert.ok(moved>500,'they moved');
 t.diagnostic(`${keys.length} people, ${numbers} numbers alike; matrices a frame ${Math.round(old.built)} -> ${Math.round(now.built)}`);assert.ok(now.built<old.built*.8);
});
