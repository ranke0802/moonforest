// What chapter 2 and the 0.4 fights bring in leaves nothing behind: each is made and let go four times, as four map
// visits do, and the scene holds the same number of everything after every round (CLAUDE.md, 만들고 지우기 확인).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Bone,Mesh,PBRMaterial,RawTexture,Skeleton,StandardMaterial,TransformNode,Vector3} from '@babylonjs/core';
import {readBinaryMapContainer} from '../src/map-container.js';
import {createForesight} from '../src/v03/foresight-fx.js';
import {createBossSkillVfx} from '../src/v03/boss-skill-vfx.js';
import {createCherryRoad} from '../src/v03/cherry-trees.js';
import {createElenaRites} from '../src/v03/elena-rites.js';
import {createOmen} from '../src/v03/omen.js';
import {createPartyMagic} from '../src/v03/party/party-magic.js';
import {createPartyRival} from '../src/v03/party/party-rival.js';
import {createFootRing} from '../src/v03/party/foot-ring.js';
import {createStageDirector} from '../src/v03/party/stage-director.js';
import {createSuppressor} from '../src/v03/suppressor.js';
import {CAST_FACES,createCastLife} from '../src/v03/cast-life.js';
import {HERO_FACE,createHeroBlink} from '../src/v03/hero-blink.js';
import {decoders} from './helpers/cast-rig.js';
import {bareStage,partyStage} from './helpers/party-stage.js';
import {skipWaits} from './helpers/skip-waits.js';
skipWaits();

const observers=line=>line?.observers.filter(row=>!row._willBeUnregistered).length??0;
const count=scene=>({meshes:scene.meshes.length,nodes:scene.transformNodes.length,materials:scene.materials.length,textures:scene.textures.length,geometries:scene.geometries.length,skeletons:scene.skeletons.length,clips:scene.animationGroups.length,particles:scene.particleSystems.length,
 beforeRender:observers(scene.onBeforeRenderObservable),afterRender:observers(scene.onAfterRenderObservable),onDispose:observers(scene.onDisposeObservable),newMesh:observers(scene.onNewMeshAddedObservable),camera:observers(scene.onBeforeCameraRenderObservable)});
// The first round may fill caches meant to stay (the shared brush picture, the outline's one material); the next three add nothing.
async function rounds(scene,once,name){
 const seen=[];for(let i=0;i<4;i++){await once(i);await new Promise(resolve=>setTimeout(resolve,0));scene.onBeforeRenderObservable.notifyObservers(scene);/* Babylon lets go of a drawn mesh's list on the next frame */seen.push(count(scene));}
 for(let i=1;i<4;i++)assert.deepEqual(seen[i],seen[0],`${name}: after visit ${i+1}`);return seen[0];
}

test('light, warnings, omen and rites: made and let go four times',async t=>{
 const {scene}=bareStage(t),foe={active:true,brain:{hp:9},attackLine:{line:'high_left',serial:1,full:1},tellState:{windup:true,remaining:.4},actor:{position:new Vector3(0,0,3)}};
 await rounds(scene,async()=>{const magic=createPartyMagic({scene,prepare:async()=>{}});await magic.preparation;magic.cast({from:{x:0,y:1,z:0},target:foe});magic.ring({});magic.send({x:0,y:1.2,z:0},{x:2,y:.4,z:1});for(let i=0;i<30;i++){magic.update(1/60);scene.render();}magic.dispose();},'party magic');
 const striker={active:true,kind:'goblin-warrior',radius:.4,actor:{position:new Vector3(0,0,3),rotation:{y:0}},attackRange:()=>1.8,brain:{hp:9,mode:'attack',state:'Attack',impacted:false,stagger:0,serial:3,elapsed:.2,profile:{windup:.5,reach:1.8}}};
 await rounds(scene,async()=>{const fore=createForesight({scene,encounters:()=>[striker],ground:()=>0});await fore.preparation;for(let i=0;i<10;i++){fore.update();scene.render();}assert.equal(fore.live,1);fore.dispose();},'the way of a blow');
 await rounds(scene,async()=>{const omen=createOmen({scene,figureUrl:null});omen.crows({x:0,z:0,toward:{x:5,z:5}});const head=new TransformNode('head',scene);omen.taint(head,[Vector3.Zero(),Vector3.Up()]);for(let i=0;i<20;i++){omen.update(1/60);scene.render();}omen.dispose();head.dispose();},'omen');
 const atlas=RawTexture.CreateRGBATexture(new Uint8Array(4),1,1,scene);
 await rounds(scene,async()=>{const rites=createElenaRites({scene,witch:true,atlas});rites.update(1/60,{x:0,z:2});for(const kind of ['pillars','shards','swords','wail'])rites.begin(kind,{origin:{x:0,y:0,z:0},aimAt:{x:0,z:2},yaw:0});for(let i=0;i<90;i++){rites.update(1/30,{x:0,z:2});scene.render();}rites.dispose();},'rites');
 await rounds(scene,async()=>{const vfx=createBossSkillVfx({scene,prepare:false});vfx.blessing({x:0,y:0,z:0},{kind:'heal',size:1.2,column:false});vfx.mended({x:0,y:0,z:0},{radius:.2,height:1.15});vfx.dispose();},'skill effects');
});

test('the blossom road: four visits of the plains',async t=>{
 const {scene}=bareStage(t);await decoders();const casters=new Set(),world={terrain:{heightAt:()=>0},shadows:{addShadowCaster:mesh=>casters.add(mesh),removeShadowCaster:mesh=>casters.delete(mesh)}};
 const load=async(target,url)=>{const container=await readBinaryMapContainer(target,readFileSync(url),'',{skipMaterials:true,fileName:'cherry.glb'});container.addAllToScene();const meshes=container.meshes.slice(),made=[];
  for(const mesh of meshes)if(mesh.getTotalVertices()){mesh.material=new StandardMaterial(mesh.name,target);made.push(mesh.material);}
  return {meshes,transformNodes:container.transformNodes,skeletons:[],animationGroups:[],own:material=>made.push(material),dispose(){for(const material of new Set(made))material.dispose();container.dispose();for(const mesh of meshes)if(!mesh.isDisposed())mesh.dispose();}};};
 const places=Array.from({length:6},(_,i)=>({id:'t'+i,x:i%2?4:-4,z:i*6,yaw:i,scale:1}));
 await rounds(scene,async()=>{const road=createCherryRoad({world,scene,places,season:'bloom',random:()=>.4,load});await road.settled;for(let i=0;i<20;i++){road.update(.05);scene.render();}assert.ok(road.inspect().near>0);road.dispose();assert.equal(casters.size,0);},'cherry road');
});

test('the mana suppressor and the ring under the rival: four visits of the cave, broken in each',async t=>{
 const {scene}=bareStage(t);await decoders();const nav={obstacles:[]},world={scene,mapId:'witch-cave',ground:{},terrain:{heightAt:()=>0},navigation:nav};
 const load=async(target,id)=>{const container=await readBinaryMapContainer(target,readFileSync(new URL(`../src/v03/models/props/${id}.glb`,import.meta.url)),'',{skipMaterials:true,fileName:id+'.glb'});container.addAllToScene();const made=[];
  for(const mesh of container.meshes)if(mesh.getTotalVertices()){mesh.material=new StandardMaterial(mesh.name,target);made.push(mesh.material);}
  return {meshes:container.meshes.slice(),rootNodes:container.rootNodes.slice(),dispose(){for(const material of made)material.dispose();container.dispose();for(const mesh of container.meshes)if(!mesh.isDisposed())mesh.dispose();}};};
 const stone=createSuppressor({api:{world},load}),input={mapId:'witch-cave',soon:true,broken:false,hidden:false};
 await rounds(scene,async()=>{
  world.ground={};input.mapId='witch-cave';stone.update(1/60,input);stone.update(1/60,input);for(let i=0;i<60&&stone.inspect().loaded.length<2;i++){await new Promise(resolve=>setTimeout(resolve,10));stone.update(1/60,input);}
  assert.equal(stone.inspect().loaded.length,2);assert.equal(stone.burst(),true);for(let i=0;i<240;i++){stone.update(1/60,input);if(i%20===0)scene.render();}assert.equal(stone.state,'broken');input.mapId='village';stone.update(1/60,input);assert.equal(stone.inspect(),null);
 },'suppressor');
 await rounds(scene,async()=>{const ring=createFootRing(scene);await ring.prepare();for(let i=0;i<20;i++){ring.step(true,{x:0,z:0},0,i/60);scene.render();}ring.dispose();},'foot ring');
});

test('the living faces of the whole cast: four visits of the village, everybody blinks and speaks in each',async t=>{
 const {scene}=bareStage(t),keys=Object.keys(CAST_FACES);scene.activeCamera.radius=2;
 // One body for all of them stays; what a visit makes is their life.
 const root=new TransformNode('root',scene),skeleton=new Skeleton('b','b',scene),nodes=[];let up=root;for(const name of ['Hips','Spine2','Neck','Head']){const node=new TransformNode('mixamorig:'+name,scene);node.parent=up;node.position.y=.4;nodes.push(node);up=node;new Bone('mixamorig:'+name,skeleton);}
 const skin=new Mesh('skin',scene);skin.setVerticesData('position',[0,0,0]);skin.getTotalVertices=()=>3;skin.material=new PBRMaterial('x-face',scene);skin.skeleton=skeleton;
 await rounds(scene,async()=>{
  const lives=[];for(const key of keys)lives.push(await createCastLife({scene,key,asset:{meshes:[skin],transformNodes:nodes},root}));assert.equal(lives.filter(life=>life?.lids).length,keys.length);
  let blinked=0;for(const life of lives){life.speak(.5);life.blink();for(let i=0;i<40;i++){life.update(1/60);if(life.state.stage>=0)blinked++;}}assert.ok(blinked>=keys.length*3);scene.render();for(const life of lives)life.dispose();
 },'living faces');
});

test('Rika’s lids go with her body: four maps, each with a body of its own',async t=>{
 const {scene}=bareStage(t);
 await rounds(scene,async()=>{
  const head=new TransformNode('mixamorig:Head',scene),skeleton=new Skeleton('b','b',scene);new Bone('mixamorig:Head',skeleton);new Bone('mixamorig:Neck',skeleton);
  const skin=new Mesh('Warrior_Face',scene);skin.setVerticesData('position',[0,0,0]);skin.getTotalVertices=()=>3;skin.material=new PBRMaterial(HERO_FACE.material,scene);skin.skeleton=skeleton;
  const blink=await createHeroBlink({scene,model:{meshes:[skin],transformNodes:[head]}});blink.update(.1,true,true);for(let i=0;i<60;i++)blink.update(1/60,true,true);assert.equal(blink.stage,2);scene.render();
  // The map goes and takes the body; nobody tells the lids.
  const paint=skin.material;skin.dispose();paint.dispose();skeleton.dispose();head.dispose();assert.equal(blink.sheet,null);blink.update(1/60,true);
 },'hero lids');
});

test('the two of the party, his fencing and the rival: four map visits',async t=>{
 const {scene,document,root,casters,world,api,party,frame,loadFencer}=await partyStage(t);
 const visit=async()=>{party.set({members:['elena','joachim'],active:'elena'});assert.equal(await party.prepare(),true);for(let i=0;i<40;i++)frame();assert.equal(party.inspect().fencing,true);party.leave();party.set(null);assert.equal(casters.size,0);};
 await rounds(scene,visit,'party');
 await rounds(scene,async()=>{const rival=createPartyRival({api:{...api,world:{...world}},doc:document,host:root,makeFencer:options=>loadFencer({...options,world:null,visible:false})});assert.equal(await rival.load(),true);rival.place(0,3);rival.begin();for(let i=0;i<10;i++){rival.update(1/60,true);scene.onBeforeRenderObservable.notifyObservers(scene);}rival.end();rival.dispose();},'rival');
 assert.equal(document.querySelectorAll('.v04-rival').length,0);party.dispose();assert.equal(document.querySelectorAll('.v03-party,.v03-party-heal').length,0);
});

test('a told scene of the two: opened and left four times, neither scene nor page grows',async t=>{
 const {scene,document,api,party,frame}=await partyStage(t);api.input={suspended:false,setSuspended(on){this.suspended=on;}};api.movementLimit=()=>undefined;api.battle.encounters=[];api.battle.combatCount=0;
 party.set({members:['elena','joachim'],active:'elena'});assert.equal(await party.prepare(),true);frame();const director=createStageDirector({doc:document,api,party}),page=[];
 await rounds(scene,async()=>{
  assert.ok(await director.open({set:'ward2',cam:'two',e:{pose:'kneel',look:'arm'},j:{pose:'sitOffer',look:'e'}}));assert.equal(party.staged,true);
  for(let i=0;i<30;i++){director.update(1/60);frame({playing:false,blocked:false,ready:true});}
  director.leave();assert.equal(party.staged,false);for(let i=0;i<5;i++)frame();page.push(document.querySelectorAll('*').length);
 },'told scene');
 assert.deepEqual(page,page.map(()=>page[0]));director.dispose();party.dispose();
});
