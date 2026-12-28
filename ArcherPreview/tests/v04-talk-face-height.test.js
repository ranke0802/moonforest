// Rika among those she talks with (user 2026-12-28, of the camera in her conversations: "다른 캐릭터들에 비해 너무 아래를 잡는거 같음"): how high somebody's eyes are in the picture of
// him, worked out from the lens of the talk (talk-shots.js) and the eyes of the shipped models as they stand. The lens is set by a height given for each; hers is story.js RIKA_FACE.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera,NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {readMapContainer} from '../src/map-container.js';
import {createCinematicPoseSampler} from '../src/cinematic-pose-sampler.js';
import {CAST_ENTRIES} from '../src/v03/cast-catalog.js';
import {CAST_MODELS,createCastVisuals} from '../src/v03/cast-models.js';
import {withResidentFaceRig} from '../src/v03/resident-face-models.js';
import {createEyes} from '../src/v03/eye-line.js';
import {TALK,createTalkShots} from '../src/v03/talk-shots.js';
import {bareCast} from './helpers/cast-rig.js';
import {createWarriorRig} from './helpers/warrior-rig.js';

const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url))),PEOPLE=['chief','youth','innkeeper','herbalist','smith','elder'],HERS=Number(/^const RIKA_FACE=([\d.]+);$/m.exec(readFileSync(new URL('../src/v03/story.js',import.meta.url),'utf8'))[1]);
async function model(scene,key){
 const id=CAST_MODELS[key],entry=withResidentFaceRig(CAST_ENTRIES.find(row=>row.assetId===id)??{assetId:id,runtime:{model:json(`../public/assets/npc-${id}.json`).assets[id].model.replace('./','assets/')}}),g=json('../public/'+entry.runtime.model);
 for(const b of g.buffers)b.uri='data:application/octet-stream;base64,'+readFileSync(new URL('../public/assets/content/'+b.uri,import.meta.url)).toString('base64');for(const m of g.meshes)for(const p of m.primitives)delete p.material;
 for(const name of ['extensionsRequired','extensionsUsed','images','materials','textures'])delete g[name];return readMapContainer(scene,g,'file:///',{skipMaterials:true});
}
// [{key, height: what the lens is told, eyes: metres over the ground}], and Rika's eyes.
async function measured(){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',.4,1.1,4,Vector3.Zero(),scene);let clock=0;const records=new Map(),out=[],at=new Vector3();
 const npc={async add(assetId,{instanceId,scale=1}){
  const key=PEOPLE.find(k=>CAST_MODELS[k]===assetId),asset=await model(scene,key),root=new TransformNode(key,scene),carrier=new TransformNode(key+' carrier',scene);root.rotationQuaternion=new Quaternion();root.scaling.setAll(scale);carrier.parent=root;for(const group of asset.animationGroups)group.stop();
  for(const node of [...asset.meshes,...asset.transformNodes])if(!node.parent)node.parent=carrier;for(const node of [root,carrier,...asset.meshes,...asset.transformNodes])node.computeWorldMatrix(true);
  const hips=asset.transformNodes.find(node=>node.name.endsWith('mixamorig:Hips')),encounter={actor:root,asset,config:{npc:{rootMotion:'in-place'}},npcCarrier:carrier,npcCarrierOrigin:carrier.position.clone(),npcMotionRoot:hips,npcMotionAnchor:Vector3.TransformCoordinates(hips.getAbsolutePosition(),root.getWorldMatrix().clone().invert())};
  records.set(instanceId,{ready:true,encounter,sampler:createCinematicPoseSampler(encounter),entry:{geometry:{clipDurations:Object.fromEntries(asset.animationGroups.map(g=>[g.name,(g.to-g.from)/60]))}}});
 },get:id=>records.get(id),remove(){},setTransform(){}};
 try{
  // Those with a head of their own (cast-direct.js newResidents) come from their own file, as in the game.
  const create=createCastVisuals({getWorld:()=>({scene}),loadRuntime:()=>npc,now:()=>clock,direct:bareCast});
  // All of them before the first picture: an engine that draws nothing never has the depth that the ink of a drawn one asks for, and the next one's preparation would wait for it in vain.
  const made=[];for(const key of PEOPLE){const v=create(scene,key);v.place(0,0,0,0);await v.settled;made.push([key,v]);}
  for(const [key,v] of made){for(let i=0;i<30;i++){clock+=33;scene.render();}assert.equal(v.eyes(at),true,key);out.push({key,height:v.height,eyes:at.y});}
  const rig=await createWarriorRig(scene);for(let i=0;i<30;i++)rig.animator.update(1/30);createEyes(rig.container.transformNodes,'warrior').at(at,true);return {people:out,hers:at.y};
 }finally{scene.dispose();engine.dispose();}
}
// Where in the picture, 0 at the foot and 100 at the top, eyes at `eyes` metres are, seen in his own shot or in hers.
function up(hero,height,eyes){
 const camera={radius:11,alpha:-1.2,beta:1,lowerRadiusLimit:4,upperRadiusLimit:22,upperBetaLimit:1.45,minZ:.2},player={position:{x:0,y:0,z:0},rotation:{y:0}};
 const shots=createTalkShots({api:{world:{camera,riding:{active:false},terrain:{heightAt:()=>0,place(){}},navigation:{segmentClear:()=>true,free:()=>true}},getPlayer:()=>player,forwardYaw:()=>0},heroHeight:()=>hero?height:HERS,heroTop:()=>1.7,reduced:()=>true});
 assert.equal(shots.begin({npc:{name:'x'},visual:{position:{x:0,y:0,z:1.6},height:hero?1.7:height}}),true);shots.line(hero?'나':'x',1,3);assert.equal(shots.shot,hero?'hero':'them');
 const f=shots.cameraFocus,r=camera.radius*Math.sin(camera.beta),e=new Vector3(f.x+Math.cos(camera.alpha)*r,f.y+camera.radius*Math.cos(camera.beta),f.z+Math.sin(camera.alpha)*r),ahead=new Vector3(f.x,f.y,f.z).subtract(e).normalize(),side=Vector3.Cross(Vector3.Up(),ahead).normalize(),top=Vector3.Cross(ahead,side),to=new Vector3(0,eyes,hero?.1:1.5).subtract(e);
 return 50+50*Vector3.Dot(to,top)/Vector3.Dot(to,ahead)/Math.tan(TALK.fov/2);
}
const seen=measured();
test('her face is as high in her pictures as those of the village are in theirs',async t=>{
 const {people,hers}=await seen,all=people.map(one=>up(false,one.height,one.eyes)),mean=all.reduce((a,b)=>a+b)/all.length,her=up(true,HERS,hers);
 t.diagnostic(people.map((one,i)=>`${one.key} ${all[i].toFixed(1)}`).join(', ')+`; mean ${mean.toFixed(1)}; Rika ${her.toFixed(1)}, reckoned as 1.70 ${up(true,1.7,hers).toFixed(1)}`);
 assert.ok(Math.max(...all)-Math.min(...all)<7,'the others are alike');assert.ok(mean-up(true,1.7,hers)>9,'reckoned as 1.70 she sat low');assert.ok(Math.abs(her-mean)<6,her+' for '+mean);
});
test('no higher than the highest and no lower than the lowest of them',async()=>{
 const {people,hers}=await seen,all=people.map(one=>up(false,one.height,one.eyes)),her=up(true,HERS,hers);assert.ok(her<=Math.max(...all)&&her>=Math.min(...all),`${her.toFixed(1)} of ${Math.min(...all).toFixed(1)} to ${Math.max(...all).toFixed(1)}`);
});
