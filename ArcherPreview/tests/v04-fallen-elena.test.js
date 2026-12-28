// The Fallen Saint in her robe (0.4, user 2026-12-25): one model for chapter 1's boss and chapter 2's cast, the old one only when it is asked for, 0.3 as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera,FreeCamera,NullEngine,PBRMaterial,Scene,TransformNode,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {BossBattle} from '../src/boss-battle.js';
import {instantiateBossModel} from '../src/boss-models.js';
import {CaveNavigation} from '../src/witch-cave-navigation.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {caveObstacles} from '../src/witch-cave-layout.js';
import {createWitchCaveTerrain} from '../src/witch-cave-terrain.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {setWorldCharacter} from '../src/world-limits.js';
import {ELENA_ACTIVE_CLIPS,ELENA_SPELLS} from '../src/elena-spec.js';
import {DIRECT_CAST,FALLEN_LOOK,PAINTED_LOOK,castSpec} from '../src/v03/cast-direct.js';
import {FACES} from '../src/v03/face-sheet.js';
import {ELENA_FIGHT,createElenaFight} from '../src/v03/elena-fight.js';
import {FALLEN_ELENA,newFallen} from '../src/v03/fallen-elena.js';
import {fallenSource} from '../src/v03/fallen-boss.js';
import {PARTY} from '../src/v03/party/party.js';
import {decoders} from './helpers/cast-rig.js';
import {elenaFixture} from './helpers/elena-fixture.js';
import {parseHTML} from 'linkedom';
import * as chapter1 from '../src/v03/data/chapter1.js';

const json=url=>{const b=readFileSync(url);return JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));};
const doc=json(FALLEN_ELENA.url),clips=new Set(doc.animations.map(a=>a.name));

test('everywhere in 0.4 she wears the robe; 0.3 and ?fallen=old keep the one before her',async t=>{
 const scene={isDisposed:false,metadata:{},onDisposeObservable:{addOnce(){},remove(){}}},battle=edition=>new BossBattle({scene,edition,gameplayV03:true},()=>{},()=>{});
 assert.equal(newFallen(),true);
 const own=await battle('moonforest-0.4').elenaModels.options.source();
 assert.equal(own.url.href,FALLEN_ELENA.url.href,'the boss of chapter 1');assert.equal(own.config.dress,'fallen');
 assert.equal(await battle('moonforest-0.3').elenaModels.options.source(),null,'0.3 reads public/assets/elena.json');
 assert.equal(battle('moonforest-0.4').mourningModels.options.source,undefined,'the witch is as she was');
 const cast=castSpec(PARTY.elena.dark);assert.equal(cast.url.href,FALLEN_ELENA.url.href,'whoever is played after her fall in chapter 2');assert.equal(cast.look,FALLEN_LOOK);{const {brightness,ink,...rest}=FALLEN_LOOK,{brightness:was,ink:brown,...same}=PAINTED_LOOK;assert.deepEqual(rest,same,'the look the apprentice has, only darker: white hair and pale skin');assert.ok(brightness<was);
  // Her line: seen on the violet robe (user 2026-12-25: "타락한 성녀 엘리나 외곽선은?") and as wide as the apprentice's (2026-12-28: "테두리가 엘레나랑 너무 차이남").
  assert.deepEqual([...ink],[...brown],'her line is the apprentice\'s (2026-12-28)');assert.ok(!('lineMost' in rest));}assert.equal(cast.faces,FALLEN_ELENA.faces);
 assert.ok(Math.abs(cast.height*cast.size-PARTY.elena.height)<1e-9,'as tall as she is as the apprentice');
 globalThis.moonforestNewFallen=false;t.after(()=>{delete globalThis.moonforestNewFallen;});
 assert.equal(castSpec('fallen-elena'),DIRECT_CAST['fallen-elena']);assert.equal(DIRECT_CAST['fallen-elena'].file,'elena.json');assert.equal(await fallenSource(),null);
 assert.equal(castSpec('apprentice-elena'),DIRECT_CAST['apprentice-elena'],'nobody else changes');
});

test('the shipped model: one body, one picture, her own face sheet, every clip the fight and the told scenes ask for',async()=>{
 assert.deepEqual(new Set(doc.extensionsRequired),new Set(['KHR_texture_basisu','EXT_meshopt_compression']));
 assert.equal(doc.skins.length,1);assert.equal(doc.images.length,1);assert.deepEqual(doc.materials.map(m=>m.name),['fallen-elena']);
 const joints=doc.skins[0].joints.map(i=>doc.nodes[i].name.replace('mixamorig:',''));for(const name of ['Head','headfront','cloth_cross','cloth_bag','cloth_hood','arm_u0L','arm_u0R'])assert.ok(joints.includes(name),name);
 const part=doc.meshes[0].primitives[0];assert.ok(doc.accessors[part.indices].count/3<=50000);
 const {config}=await fallenSource();for(const [name,clip] of Object.entries(config.animations))assert.ok(clips.has(clip),name+': '+clip);
 for(const name of ELENA_ACTIVE_CLIPS)assert.ok(config.animations[name],name);
 for(const name of [FALLEN_ELENA.poses.kneel.clip,FALLEN_ELENA.poses.down])assert.ok(config.animations[name],name);
 for(const row of config.catalog){assert.equal(row.rootTrack.length,row.frames);assert.equal(row.groundTrack.length,row.frames);assert.ok(row.groundTrack.every(v=>Math.abs(v)<.16),row.name+' stands on the floor');}
 const idle=config.catalog.find(row=>row.name==='Elena_Idle');assert.ok(idle.groundTrack.every(v=>v===idle.groundTrack[0]),'a resident nobody sees may wait in her idle');
 const own=doc.animations.find(a=>a.name===FALLEN_ELENA.poses.kneel.clip),length=Math.max(...own.samplers.map(s=>doc.accessors[s.input].max[0]));assert.ok(length>FALLEN_ELENA.poses.kneel.time);
 const {cells}=(await FALLEN_ELENA.faces.data()).default;for(const face of ['sad','pain','cry'])for(const [place,name] of Object.entries(FACES[face]))assert.ok(cells[place][name],face+' '+place);
 for(const name of ['closed','half','low'])assert.ok(cells.eyes[name],name);for(const name of ['A','I','U','E','O'])assert.ok(cells.mouth[name],name);
});

// The real body on an engine without a GPU: summoned, moved, felled, let go with the cave.
async function cave(t){
 setWorldCharacter('warrior-v5');const restore=await decoders(),engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.useConstantAnimationDeltaTime=true;caveFogFallback(scene).getInternalTexture().isReady=true;
 const camera=new FreeCamera('review',new Vector3(29,9,-18),scene);camera.setTarget(new Vector3(29,7,-27));
 const world={scene,camera,edition:'moonforest-0.4',mapId:'witch-cave',cave:true,gameplayV03:true,terrain:createWitchCaveTerrain(),navigation:new CaveNavigation(caveObstacles()),shadows:{addShadowCaster(){},removeShadowCaster(){}}};
 const {config}=await fallenSource();
 const container=await readBinaryMapContainer(scene,readFileSync(FALLEN_ELENA.url),'',{skipMaterials:true,fileName:'fallen-elena.glb'});for(const group of container.animationGroups)group.stop();
 const paint=new PBRMaterial('fallen-elena',scene);for(const mesh of container.meshes)if(mesh.getTotalVertices())mesh.material=paint;
 const elenaModels={config,container,async load(){},async instantiate(){return {config,asset:instantiateBossModel(container)};},release:()=>true};
 const battle=new BossBattle(world,()=>{},()=>{},()=>true,{elenaModels}),player=new TransformNode('player',scene);player.position.set(29,6,-22);
 t.after(()=>{setWorldCharacter('warrior');battle.hide();container.dispose();scene.dispose();engine.dispose();if(typeof restore==='function')restore();});
 return {scene,world,battle,player,camera};
}
const observers=scene=>scene.onBeforeRenderObservable.observers.filter(row=>!row._willBeUnregistered).length;
const count=scene=>({meshes:scene.meshes.length,nodes:scene.transformNodes.length,skeletons:scene.skeletons.length,clips:scene.animationGroups.length,textures:scene.textures.length,geometries:scene.geometries.length,materials:scene.materials.length,beforeRender:observers(scene)});

test('as the boss she has the cast\'s look, a living face and cloth, and four visits of the cave leave nothing behind',async t=>{
 const {scene,battle,player}=await cave(t),seen=[];
 for(let visit=0;visit<4;visit++){
  assert.equal(await battle.activateResident(player,{reset:true}),true);const saint=battle.encounters.find(foe=>foe.kind==='elena');
  assert.equal(saint.config.dress,'fallen');assert.ok(saint.life?.living);assert.ok(saint.life.cloth?.anatomy,'arms that move as arms');assert.ok(saint.life.cloth.leash,'the bag on its strap');assert.ok(saint.life.cloth.seat,'the plait on the cape');
  const body=saint.asset.meshes.find(mesh=>mesh.getTotalVertices()&&!mesh.metadata?.moonforestOutline);
  assert.equal(body.metadata.npcLook.painted,true);assert.equal(body.metadata.npcLook.brightness,FALLEN_LOOK.brightness);assert.equal(body.metadata.elenaInlineFlash,true,'the flash of a blow and the veins of her turn');
  assert.ok(saint.asset.meshes.some(mesh=>mesh.metadata?.moonforestOutline),'an ink line');
  for(let i=0;i<20;i++){battle.update(1/30,player);scene.render();}
  for(const node of saint.asset.transformNodes)assert.ok(Number.isFinite(node.position.x+(node.rotationQuaternion?.x??0)),node.name);
  saint.life.speak(.5);saint.brain.hp=0;for(let i=0;i<20;i++){battle.update(1/30,player);scene.render();}
  battle.hide();battle.releaseCaveBossModels();assert.equal(battle.elenaPool.length,0);assert.equal(saint.life,null);scene.render();seen.push(count(scene));
 }
 for(let i=1;i<4;i++)assert.deepEqual(seen[i],seen[0],'after visit '+(i+1));
});

test('her turn begins on her knees, her last fall ends lying: in poses that keep the robe closed',async t=>{
 assert.deepEqual(ELENA_FIGHT.turn.kneel,{clip:'Stand_Up9',time:1.16},'the one before her kneels as she did');
 const {battle,player}=await cave(t);await battle.activateResident(player,{reset:true});const saint=battle.encounters[0];
 assert.deepEqual(saint.config.poses.kneel,FALLEN_ELENA.poses.kneel);assert.ok(saint.brain.durations[saint.config.poses.down]>0);
 const {clip,time}=saint.config.poses.kneel,group=saint.asset.animationGroups.find(g=>g.name===clip);for(const other of saint.asset.animationGroups)other.stop();group.start(false,1,group.from,group.to,false);group.goToFrame(group.from+time*60);group.pause();
 for(const node of saint.poseNodes)node.computeWorldMatrix(true);const at=name=>saint.nodes['mixamorig:'+name].getAbsolutePosition(),apart=Vector3.Distance(at('LeftLeg'),at('RightLeg'));assert.ok(apart<.45,'her knees are together: '+apart);
});

// User 2026-12-28, watching the film: on her knees her bag shook, up to 7 cm three times a second, while nothing else of her moved.
test('on her knees she is still and so is the bag at her hip',async t=>{
 const {battle,player}=await cave(t);await battle.activateResident(player,{reset:true});const saint=battle.encounters[0];
 const {clip,time}=saint.config.poses.kneel,group=saint.asset.animationGroups.find(g=>g.name===clip);for(const other of saint.asset.animationGroups)other.stop();group.start(false,1,group.from,group.to,false);group.goToFrame(group.from+time*60);group.pause();
 const cloth=saint.life.cloth,bag=saint.asset.transformNodes.find(node=>node.name==='cloth_bag'),hips=saint.nodes['mixamorig:Hips'],low=new Vector3(1e9,1e9,1e9),high=new Vector3(-1e9,-1e9,-1e9);cloth.rest();
 for(let i=0;i<360;i++){cloth.update(1/60);if(i<180)continue;bag.computeWorldMatrix(true);const at=Vector3.TransformCoordinates(new Vector3(0,-.2,0),bag.getWorldMatrix()).subtractInPlace(hips.getAbsolutePosition());low.minimizeInPlace(at);high.maximizeInPlace(at);}
 assert.ok(high.subtract(low).length()<.004,'the bag moves '+(high.subtract(low).length()*100).toFixed(1)+' cm by itself');assert.ok(Vector3.Distance(low,Vector3.Zero())<.6,'and hangs at her hip');
});

// The fight as it is told, with her body in it and the real witch after her: every spell, struck down and up again, the turn, the end.
test('every spell, a fall and a rise, the turn into the witch and the end of the fight, all with this body',async t=>{
 const f=await elenaFixture(t),{battle,player,world,scene}=f,{config}=await fallenSource();await decoders();
 const container=await readBinaryMapContainer(scene,readFileSync(FALLEN_ELENA.url),'',{skipMaterials:true,fileName:'fallen-elena.glb'});for(const group of container.animationGroups)group.stop();
 const paint=new PBRMaterial('fallen-elena',scene);for(const mesh of container.meshes)if(mesh.getTotalVertices())mesh.material=paint;t.after(()=>container.dispose());
 Object.assign(f.elenaModels,{config,container,async instantiate(){return {config,asset:instantiateBossModel(container)};}});
 const camera=world.camera=new ArcRotateCamera('told',1,1.2,6,new Vector3(29,7,-25),scene);scene.activeCamera=camera;player.position.set(29,6,-22);
 const {document}=parseHTML('<html><body></body></html>'),told=[],step=chapter1.QUESTS.find(q=>q.id==='M08').steps[0];
 await battle.activateResident(player);await battle.preloadMourning();
 const fight=createElenaFight({api:{battle,world,input:{setSuspended(){}},playSound(){},takeMusic(){},enterMusic(){},giveMusicBack(){}},doc:document,line:(id,i)=>id+i,say(){},ground:(x,z)=>world.terrain.heightAt(x,z),introduced:()=>true,turnSeen:()=>false,onCutEnd:kind=>told.push(kind),makeVivian:()=>({root:null,place(){},dispose(){},settled:Promise.resolve(true)})});
 fight.prepare('witch-cave');t.after(()=>fight.dispose());
 const tick=async()=>{fight.update(1/30,{mapId:'witch-cave',step,player});battle.update(1/30,player);scene._animate(0);for(let i=0;i<40;i++)await Promise.resolve();};
 await tick();const saint=battle.encounters.find(foe=>foe.phase===1),whole=()=>{for(const node of saint.asset.transformNodes)assert.ok(Number.isFinite(node.position.x+(node.rotationQuaternion?.x??0)),saint.brain.state+': '+node.name);};
 assert.equal(saint.config.dress,'fallen');assert.ok(saint.life?.cloth?.anatomy);
 for(const {name} of ELENA_SPELLS){saint.brain.start(name,'attack');const n=Math.ceil(saint.brain.durations[name]*30)+2;let seen=0;for(let i=0;i<n;i++){await tick();if(saint.brain.state===name)seen++;whole();}assert.ok(seen>n*.6,name+' plays to its end: '+seen+' of '+n);}
 saint.brain.start('Knock_Down','down');let up=false;for(let i=0;i<220&&!(up&&saint.brain.state!=='Stand_Up9');i++){await tick();whole();up||=saint.brain.state==='Stand_Up9';}assert.ok(up,'down, and up again');
 // the turn: she kneels in the pose made for this body, then the witch stands there
 saint.brain.hp=0;let knelt=false,pained=false;for(let i=0;i<1400;i++){await tick();const {cut}=fight.parts();if(!cut.active&&i>5)break;whole();const kneel=saint.asset.animationGroups.find(g=>g.name===FALLEN_ELENA.poses.kneel.clip);knelt||=kneel?.isStarted===true||saint.animator?.current===FALLEN_ELENA.poses.kneel.clip;pained||=saint.storyFace==='pain';}
 assert.ok(knelt,'on her knees, robe closed');assert.ok(pained,'her face with it');assert.deepEqual(told,['turn']);assert.equal(fight.stage,2);assert.equal(saint.actor.isEnabled(),false);
 // the end: the witch falls, and it is the saint in her robe who lies there
 const witch=battle.encounters.find(foe=>foe.phase===2&&foe.active);assert.ok(witch);witch.brain.hp=0;let lay=false;for(let i=0;i<2600;i++){await tick();lay||=saint.actor.isEnabled()&&fight.cutActive;if(told.includes('fall'))break;if(i>900)document.querySelector('.v03-ending-skip')?.click();}
 assert.deepEqual(told,['turn','fall']);assert.equal(fight.cutActive,false);assert.ok(lay,'she is there in the last picture');
});
