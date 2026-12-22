// What chapter 2 and the 0.4 fights bring in leaves nothing behind: each is made and let go four times, as four map
// visits do, and the scene holds the same number of everything after every round (CLAUDE.md, 만들고 지우기 확인).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {ArcRotateCamera,DynamicTexture,NullEngine,RawTexture,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {readBinaryMapContainer} from '../src/map-container.js';
import {createAttackLineMarks} from '../src/v03/attack-line-fx.js';
import {createBossSkillVfx} from '../src/v03/boss-skill-vfx.js';
import {createCherryRoad} from '../src/v03/cherry-trees.js';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createElenaRites} from '../src/v03/elena-rites.js';
import {createOmen} from '../src/v03/omen.js';
import {createParty} from '../src/v03/party/party.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {createPartyFencer} from '../src/v03/party/party-fencer.js';
import {createPartyMagic} from '../src/v03/party/party-magic.js';
import {createPartyRival} from '../src/v03/party/party-rival.js';
import {readStrokes} from '../src/v03/party/party-strokes.js';
import {bareCast,decoders} from './helpers/cast-rig.js';
import {createWarriorRig,loadWarriorContainer,warriorConfig} from './helpers/warrior-rig.js';

const strokes=()=>readStrokes(JSON.parse(readFileSync(new URL('../src/v03/data/party-strokes.json',import.meta.url),'utf8')));
function stage(t){
 const engine=new NullEngine({renderWidth:640,renderHeight:360}),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',-Math.PI/2,1.3,8,new Vector3(0,1,0),scene);
 t.mock.method(DynamicTexture.prototype,'getContext',()=>null);t.after(()=>{scene.dispose();engine.dispose();});
 return {engine,scene};
}
const observers=line=>line?.observers.filter(row=>!row._willBeUnregistered).length??0;
const count=scene=>({meshes:scene.meshes.length,nodes:scene.transformNodes.length,materials:scene.materials.length,textures:scene.textures.length,geometries:scene.geometries.length,skeletons:scene.skeletons.length,clips:scene.animationGroups.length,particles:scene.particleSystems.length,
 beforeRender:observers(scene.onBeforeRenderObservable),afterRender:observers(scene.onAfterRenderObservable),onDispose:observers(scene.onDisposeObservable),newMesh:observers(scene.onNewMeshAddedObservable),camera:observers(scene.onBeforeCameraRenderObservable)});
// The first round may fill caches meant to stay (the shared brush picture, the outline's one material); the next three add nothing.
async function rounds(scene,once,name){
 const seen=[];for(let i=0;i<4;i++){await once(i);await new Promise(resolve=>setTimeout(resolve,0));scene.onBeforeRenderObservable.notifyObservers(scene);/* Babylon lets go of a drawn mesh's list on the next frame */seen.push(count(scene));}
 for(let i=1;i<4;i++)assert.deepEqual(seen[i],seen[0],`${name}: after visit ${i+1}`);return seen[0];
}

test('light, warnings, omen and rites: made and let go four times',async t=>{
 const {scene}=stage(t),foe={active:true,brain:{hp:9},attackLine:{line:'high_left',serial:1,full:1},tellState:{windup:true,remaining:.4},actor:{position:new Vector3(0,0,3)}};
 await rounds(scene,async()=>{const magic=createPartyMagic({scene,prepare:async()=>{}});await magic.preparation;magic.cast({from:{x:0,y:1,z:0},target:foe});magic.ring({});for(let i=0;i<30;i++){magic.update(1/60);scene.render();}magic.dispose();},'party magic');
 await rounds(scene,async()=>{const marks=createAttackLineMarks({scene});for(let i=0;i<10;i++){marks.update(1/60,[foe],{x:0,z:0},null);scene.render();}marks.dispose();},'attack lines');
 await rounds(scene,async()=>{const omen=createOmen({scene,figureUrl:null});omen.crows({x:0,z:0,toward:{x:5,z:5}});const head=new TransformNode('head',scene);omen.taint(head,[Vector3.Zero(),Vector3.Up()]);for(let i=0;i<20;i++){omen.update(1/60);scene.render();}omen.dispose();head.dispose();},'omen');
 const atlas=RawTexture.CreateRGBATexture(new Uint8Array(4),1,1,scene);
 await rounds(scene,async()=>{const rites=createElenaRites({scene,witch:true,atlas});rites.update(1/60,{x:0,z:2});for(const kind of ['pillars','shards','swords','wail'])rites.begin(kind,{origin:{x:0,y:0,z:0},aimAt:{x:0,z:2},yaw:0});for(let i=0;i<90;i++){rites.update(1/30,{x:0,z:2});scene.render();}rites.dispose();},'rites');
 await rounds(scene,async()=>{const vfx=createBossSkillVfx({scene,prepare:false});vfx.dispose();},'skill effects');
});

test('the blossom road: four visits of the plains',async t=>{
 const {scene}=stage(t);await decoders();const casters=new Set(),world={terrain:{heightAt:()=>0},shadows:{addShadowCaster:mesh=>casters.add(mesh),removeShadowCaster:mesh=>casters.delete(mesh)}};
 const load=async(target,url)=>{const container=await readBinaryMapContainer(target,readFileSync(url),'',{skipMaterials:true,fileName:'cherry.glb'});container.addAllToScene();const meshes=container.meshes.slice(),made=[];
  for(const mesh of meshes)if(mesh.getTotalVertices()){const {StandardMaterial}=await import('@babylonjs/core');mesh.material=new StandardMaterial(mesh.name,target);made.push(mesh.material);}
  return {meshes,transformNodes:container.transformNodes,skeletons:[],animationGroups:[],own:material=>made.push(material),dispose(){for(const material of new Set(made))material.dispose();container.dispose();for(const mesh of meshes)if(!mesh.isDisposed())mesh.dispose();}};};
 const places=Array.from({length:6},(_,i)=>({id:'t'+i,x:i%2?4:-4,z:i*6,yaw:i,scale:1}));
 await rounds(scene,async()=>{const road=createCherryRoad({world,scene,places,season:'bloom',random:()=>.4,load});await road.settled;for(let i=0;i<20;i++){road.update(.05);scene.render();}assert.ok(road.inspect().near>0);road.dispose();assert.equal(casters.size,0);},'cherry road');
});

test('the two of the party, his fencing and the rival: four map visits',async t=>{
 const {scene}=stage(t),hero=await createWarriorRig(scene,'hero'),{document}=parseHTML('<html><head></head><body><main id="app"></main></body></html>'),root=document.getElementById('app');
 const casters=new Set(),world={scene,mapId:'village',camera:scene.activeCamera,terrain:{heightAt:()=>0},navigation:{segmentClear:()=>true,constrain(){},findFree:p=>p},shadows:{isReady:()=>true,addShadowCaster:mesh=>casters.add(mesh),removeShadowCaster:mesh=>casters.delete(mesh)}};
 const foe={active:true,radius:.45,world:{},brain:{hp:1e9,mode:'idle',hit:()=>true},actor:{position:new Vector3(0,0,3),rotation:new Vector3()}};
 const battle={encounters:[foe],combatCount:1,combat:{hp:90,maxHp:100},playerMaxHp:100,playerAlive:true,playerHp:90},controller={state:'idle',stamina:100,maxStamina:100,spendStamina:()=>true};
 const api={world,battle,getPlayer:()=>hero.root,getController:()=>controller,playerModel:()=>hero.container,forwardYaw:()=>0,attackPower:()=>20};
 const fencer=options=>createPartyFencer({...options,load:async()=>loadWarriorContainer(scene),fetchJson:async()=>warriorConfig()});
 const party=createParty({api,doc:document,root,bodies:options=>createPartyBody({...options,makeWorld:(target,spec)=>createDirectCastWorld(target,spec,bareCast)}),fencer,strokes:async()=>strokes(),sword:()=>null});
 // Everything is made before the first frame of a visit: the preparation shares each frame's budget and nobody draws the next.
 const {setAnimationCompaction}=await import('../src/animation-compaction.js');setAnimationCompaction(true);t.after(()=>setAnimationCompaction(false));
 const visit=async()=>{party.set({members:['elena','joachim'],active:'elena'});assert.equal(await party.prepare(),true);for(let i=0;i<40;i++){hero.animator.update(1/60);party.update(1/60,{playing:true,blocked:false,ready:true});scene.onBeforeRenderObservable.notifyObservers(scene);}assert.equal(party.inspect().fencing,true);party.leave();party.set(null);assert.equal(casters.size,0);};
 await rounds(scene,visit,'party');
 const rivalWorld={...world};
 await rounds(scene,async()=>{const rival=createPartyRival({api:{...api,world:rivalWorld},doc:document,host:root,makeFencer:options=>createPartyFencer({...options,world:null,visible:false,load:async()=>loadWarriorContainer(scene),fetchJson:async()=>warriorConfig()})});assert.equal(await rival.load(),true);rival.place(0,3);rival.begin();for(let i=0;i<10;i++){rival.update(1/60,true);scene.onBeforeRenderObservable.notifyObservers(scene);}rival.end();rival.dispose();},'rival');
 assert.equal(document.querySelectorAll('.v04-rival').length,0);party.dispose();assert.equal(document.querySelectorAll('.v03-party,.v03-party-heal').length,0);
});
