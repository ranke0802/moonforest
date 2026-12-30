// The rock about a barred way stays (user 2026-12-28: "동굴 잠겨있는 길인데 가까이 다가가면 돌이 사라져서 갈 수 있을것처럼 보임"). The arch
// the west gate hangs in was hidden whole as soon as the warrior stood in its box, which is mostly the way through it.
import './helpers/november-cave.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine,TransformNode,Vector3} from '@babylonjs/core';
import {GLTFFileLoader} from '@babylonjs/loaders/glTF/glTFFileLoader.js';
import '@babylonjs/loaders/glTF/index.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {createWorld} from '../src/world.js';
import {createVillageTransform} from '../src/village-transform.js';
import {CAVE_PLACEMENTS,CAVE_ROUTES} from '../src/witch-cave-layout.js';
import {caveReadableCamera,caveCameraRockBlocked,prepareCaveCameraField} from '../src/witch-cave-camera.js';
import {prepareTreeOcclusion,TreeOcclusion} from '../src/tree-occlusion.js';
import {WARRIOR_DIMENSIONS as SIZE} from '../src/player-dimensions.js';
import {CAVE_GATE} from '../src/v03/cave-gate.js';
import {createV03CaveSanctuary} from '../src/v03/cave-sanctuary.js';
import {CAVE_GATE_ROCK,givesWay} from '../src/village-streamed-environment.js';

await prepareCaveCameraField();
const base=new URL('../public/assets/',import.meta.url),manifest=JSON.parse(readFileSync(new URL('witch-cave.json',base)));
const engine=new NullEngine(),world=createWorld(engine,{cave:true,gameplayV03:true,touchDevice:true}),{scene,terrain}=world,sources=new Map();
test.after(()=>engine.dispose());
async function stand(placement){
 const config=manifest.assets[placement.asset];
 if(!sources.has(placement.asset)){
  const {gltf,files}=await readRuntimeGltf(new URL(config.lods[0].model,base));for(const b of gltf.buffers)if(b.uri)b.uri='data:application/octet-stream;base64,'+Buffer.from(files.get(b.uri).data).toString('base64');
  const loader=new GLTFFileLoader();loader.skipMaterials=true;sources.set(placement.asset,await loader.loadAssetContainerAsync(scene,{json:gltf},''));
 }
 const {root,facing}=createVillageTransform({scene,terrain,cave:true},placement,config);
 for(const node of sources.get(placement.asset).instantiateModelsToScene(name=>name,false,{doNotInstantiate:true}).rootNodes)node.parent=facing;
 const meshes=root.getChildMeshes().filter(m=>m.getTotalVertices()),min=new Vector3(Infinity,Infinity,Infinity),max=min.negate();
 for(const mesh of meshes){mesh.computeWorldMatrix(true);const box=mesh.getBoundingInfo().boundingBox;min.minimizeInPlace(box.minimumWorld);max.maximizeInPlace(box.maximumWorld);}
 prepareTreeOcclusion(meshes);return {root,placement,min,max,meshes};
}
// The eye the solid camera of the cave gives to one who stands at x,z.
const EYE=new Vector3(),AT=new Vector3();
function look(x,z,alpha,beta,far){
 const y=terrain.heightAt(x,z),at={x,y:y+SIZE.stableFocusHeight,z},view=caveReadableCamera(terrain,at,alpha,beta,far,{bodyScale:SIZE.ratio});
 EYE.copyFromFloats(x+Math.cos(alpha)*Math.sin(view.beta)*view.radius,at.y+Math.cos(view.beta)*view.radius,z+Math.sin(alpha)*Math.sin(view.beta)*view.radius);AT.copyFromFloats(x,y,z);return view;
}
test('before the barred gate no way of looking takes the arch about it away',async()=>{
 const arch=CAVE_PLACEMENTS.find(p=>p.id==='cavern-88');assert.equal(arch.asset,'cave-04-natural-arch');assert.ok(Math.hypot(arch.x-CAVE_GATE.x,arch.z-CAVE_GATE.z)<1,'the gate hangs in it');
 const record=await stand(arch),trees=new TreeOcclusion([record.root],{crownCoverage:0,viewCoverage:0});world.villagePrepared={records:[record],assets:new Map()};
 const sanctuary=createV03CaveSanctuary(world,{ios:false}),camera=world.camera;let views=0;
 for(let x=-36.6;x<=-33.4;x+=.4)for(const z of [32.7,33.4,34.2,35.2,30.8])for(let a=0;a<16;a++)for(const beta of [.95,1.18]){
  if(caveCameraRockBlocked(x,terrain.heightAt(x,z)+1,z,.25))continue;
  const view=look(x,z,a*Math.PI/8,beta,6);if(view.radius<1)continue;views++;
  trees.checkTargets(EYE,AT,SIZE);assert.equal(trees.trees[0].target,1,`thinned out at ${x.toFixed(1)}, ${z}, ${a}`);
  camera.setTarget(new Vector3(x,AT.y+SIZE.stableFocusHeight,z));camera.alpha=a*Math.PI/8;camera.beta=view.beta;camera.radius=view.radius;camera.computeWorldMatrix();camera.getViewMatrix(true);
  sanctuary.updateSightlineOcclusion(AT);assert.equal(record.root.isEnabled(),true,`gone at ${x.toFixed(1)}, ${z}, ${a}`);
 }
 assert.ok(views>400,'views: '+views);sanctuary.dispose();
 assert.ok(CAVE_GATE_ROCK.has(arch.id));assert.equal(givesWay({cave:true,gameplayV03:true},arch,manifest.assets[arch.asset]),false,'nor in a staged shot');
 assert.equal(givesWay({cave:true,gameplayV03:true},{...arch,id:'cavern-1'},manifest.assets[arch.asset]),true);
});
test('along every way of the cave its own rock is not in the way of the eye: nothing has to be taken off for her to be seen',async()=>{
 const rocks=[];for(const p of CAVE_PLACEMENTS)if(/^cave-(0[1-6]|s0[13])-/.test(p.asset))rocks.push(await stand(p));
 const trees=new TreeOcclusion(rocks.map(r=>r.root),{crownCoverage:0,viewCoverage:0});let views=0,off=0;
 for(const route of CAVE_ROUTES)for(let i=1;i<route.length;i++)for(let k=0;k<4;k++){
  const x=route[i-1][0]+(route[i][0]-route[i-1][0])*k/4,z=route[i-1][1]+(route[i][1]-route[i-1][1])*k/4;
  for(let a=0;a<12;a++){const view=look(x,z,a*Math.PI/6,1.1,6);if(view.radius<1)continue;views++;trees.checkTargets(EYE,AT,SIZE);if(trees.trees.some(t=>t.target<1))off++;}
 }
 assert.ok(views>700,'views: '+views);assert.ok(off<=views*.01,`${off} of ${views}`);console.log('rock between the eye and her:',off,'of',views,'rocks',rocks.length);
});
