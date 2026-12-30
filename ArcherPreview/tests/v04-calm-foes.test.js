// What a calm foe puts off (src/calm-foes.js: its pose, its joints' matrices, where its feet stood, the look for the player) against everything done at once, as
// before: the same animals of the plains with the same dice are put through the same minute twice. What decides must be the same in every frame, and so must every
// number that a picture or a shadow could show, to the last bit; and whoever asks an animal nobody sees for a joint gets the place it has.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {FreeCamera,NullEngine,Quaternion,Scene,StandardMaterial,TransformNode,Vector3} from '@babylonjs/core';
import {GLTFFileLoader} from '@babylonjs/loaders/glTF/glTFFileLoader.js';
import '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import '@babylonjs/loaders/glTF/2.0/Extensions/index.js';
import '../src/still-pose-skip.js';
import '../src/world-matrix.js';
import {setAnimationCompaction} from '../src/animation-compaction.js';
import {createActorEncounterFactory} from '../src/actor-encounter-adapter.js';
import {BossBattle} from '../src/boss-battle.js';
import {createBossPreparation} from '../src/boss-preparation.js';
import {calmFoes,foesOn,setCalmFoes} from '../src/calm-foes.js';
import {setFast} from '../src/fast-switch.js';
import {setMonsterCombatLeashScale} from '../src/monster-territory.js';
import {isRegularWolf,regularWolfManifest} from '../src/regular-wolf-spec.js';
import {VillageNavigation} from '../src/village-navigation.js';
import {setWorldCharacter} from '../src/world-limits.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';

const HOMES=[['fox.r1',-9,-14],['gray-wolf.r1',12,-10],['wolf-3.r1',14,-13],['boar.r1',-16,12],['alpha-wolf.r8',16,16],['guardian-bear.standard',-2,30]];
const height=(x,z)=>.01*x-.01*z+.3*Math.sin(x*.07)*Math.cos(z*.05),number=x=>x+0;
async function minute(on,frames,watch){
 setCalmFoes(on);setMonsterCombatLeashScale(3);setWorldCharacter('warrior-plains');setAnimationCompaction(true);const random=Math.random;let seed=20261230;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const engine=new NullEngine({renderWidth:780,renderHeight:360,textureSize:512}),scene=new Scene(engine);Object.assign(engine.getCaps(),{maxVertexUniformVectors:256,maxVertexTextureImageUnits:16,textureFloat:true});scene.useRightHandedSystem=true;engine.getDeltaTime=()=>1000/60;
 const camera=new FreeCamera('camera',new Vector3(0,6,-16),scene);camera.fov=.8;camera.minZ=.1;const player=new TransformNode('player',scene),head=new TransformNode('head',scene);head.parent=player;head.position.y=1.6;
 const trees=[];for(let i=0;i<60;i++){const x=(Math.random()-.5)*70,z=(Math.random()-.5)*70;if(HOMES.every(h=>Math.hypot(h[1]-x,h[2]-z)>3.4))trees.push({id:'tree-'+i,x,z,radius:.45,height:4});}
 const world={scene,camera,release:'moonforest-0.2',edition:'moonforest-0.4',gameplayV03:true,mapId:'great-plains',terrain:{heightAt:height,place:p=>{p.y=height(p.x,p.z);}},navigation:new VillageNavigation(trees),
  shadows:{addShadowCaster(){},removeShadowCaster(){}},lighting:{registerMeshes(){},unregisterMeshes(){},shadowsActive:true,key:{direction:new Vector3(-.45,-.8,-.4).normalize()}}};
 const hits=[],battle=new BossBattle(world,()=>{},(at,amount,heavy,kind)=>hits.push(kind+':'+amount),seconds=>{hits.push('stagger '+seconds);return true;}),loaders=[],libraries=[];
 const factory=createActorEncounterFactory({world,battle,getPlayer:()=>player,libraryFactory(_scene,id){
  const library={loads:0,async load(){if(this.loads++)return;const base=new URL('../public/assets/',import.meta.url),manifest=isRegularWolf(id)?regularWolfManifest(id):id;this.config=JSON.parse(readFileSync(new URL(manifest+'.json',base)));const {gltf,files}=await readRuntimeGltf(new URL(this.config.model,base));
   for(const key of ['extensionsUsed','extensionsRequired'])gltf[key]=(gltf[key]??[]).filter(x=>x!=='EXT_meshopt_compression'&&x!=='KHR_texture_basisu');for(const b of gltf.buffers)if(b.uri)b.uri='data:application/octet-stream;base64,'+files.get(b.uri).data.toString('base64');
   const loader=new GLTFFileLoader();loader.skipMaterials=true;loaders.push(loader);this.container=await loader.loadAssetContainerAsync(scene,{json:gltf},'');for(const g of this.container.animationGroups)g.stop();const paint=new StandardMaterial(id,scene);for(const m of this.container.meshes)if(m.getTotalVertices())m.material=paint;}};
  libraries.push(library);return {library,owned:false};}});
 const lines=[];let seen=0,unseen=0,phases=new Set();
 try{
  const foes=[];for(const [id,x,z] of HOMES){const adapter=factory(id);await adapter.activate({position:new Vector3(x,height(x,z),z),rotationY:x,row:{territory:{x,z,radius:11,combatRadius:6.5,wanderRadius:3,returnRadius:1,reengageRadius:9}}},{preparation:createBossPreparation({incremental:false})});foes.push(adapter.encounter);}
  battle.farUpdateInterval=3;battle.enableAmbientUpdates();
  const blade=[[0,0,0],[0,0,0]],before=[[0,0,0],[0,0,0]],cut={id:'cut-0',damage:7,heavy:false},sample={actionId:0,elapsed:0,contacts:[{window:cut,blade,previous:before}]},strike={state:'attack',actionId:0},run={state:'run',actionId:null},turn=new Quaternion(),offset=new Vector3();
  for(let i=0;i<frames;i++){
   const t=i/60,part=Math.floor(i/300)%5,dt=i%11===0?1/30:1/60;let result=run,given=null;
   // Past them, among them, in a fight with whoever is next, away again, far off.
   if(part===2){const next=foes.filter(f=>f.brain.hp>0).sort((a,b)=>Vector3.DistanceSquared(a.actor.position,player.position)-Vector3.DistanceSquared(b.actor.position,player.position))[0].actor.position,dx=next.x-player.position.x,dz=next.z-player.position.z,d=Math.hypot(dx,dz)||1,yaw=Math.atan2(dx,dz)+(i%30/30-.5)*3;
    if(d>1.6){player.position.x+=dx/d*4.5*dt;player.position.z+=dz/d*4.5*dt;}
    for(let k=0;k<3;k++){before[0][k]=blade[0][k];before[1][k]=blade[1][k];}blade[0][0]=player.position.x+Math.sin(yaw)*.3;blade[0][1]=player.position.y+1;blade[0][2]=player.position.z+Math.cos(yaw)*.3;blade[1][0]=player.position.x+Math.sin(yaw)*1.7;blade[1][1]=player.position.y+.8;blade[1][2]=player.position.z+Math.cos(yaw)*1.7;
    sample.actionId=strike.actionId=Math.floor(i/30);sample.elapsed=i%30/60;cut.damage=sample.actionId%5===4?40:9;cut.heavy=sample.actionId%5===4;if(i%30<14){result=strike;given=sample;}}
   else if(part===4)player.position.set(60,0,-60);else player.position.set(Math.sin(t*.42)*(part===1?14:24),0,Math.cos(t*.42)*(part===1?14:24)+(part===3?6:0));
   player.position.y=height(player.position.x,player.position.z);player.computeWorldMatrix(true);battle.combat.hp=100;
   // Somebody of the story takes the wolf and lets it go again (story.js storyHold).
   const taken=foes[1];if(i%700===350)taken.storyHold=step=>{const a=taken.animator;a.transition('Wolf_Walk_R5',{clipTime:t%1,actionId:'told',blendDuration:.18});a.update(step);const r=a.root,q=r.rotationQuaternion;Quaternion.RotationYawPitchRollToRef(-Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z)),0,0,turn);(taken.carrier.rotationQuaternion??=Quaternion.Identity()).copyFrom(turn);
    offset.set(-r.position.x,0,-r.position.z);offset.rotateByQuaternionToRef(turn,offset);taken.carrier.position.copyFrom(offset);taken.actor.computeWorldMatrix(true);taken.carrier.computeWorldMatrix(true);a.ensurePoseCurrent();};
   if(i%700===420)taken.storyHold=null;
   const look=t*.9+Math.sin(t*.31)*2;camera.position.set(player.position.x-Math.sin(look)*5,player.position.y+2.4,player.position.z-Math.cos(look)*5);camera.setTarget(new Vector3(player.position.x,player.position.y+1.3,player.position.z));
   battle.update(dt,player);battle.poseAndContacts(player,result,given,null);for(const foe of battle.encounters)foe.updateRenderRange(camera.globalPosition);scene.render();
   const rules=[seed,battle.combat.hp,hits.length],shown=[];
   for(const foe of foes){
    const b=foe.brain,p=foe.actor.position;phases.add(foe.territoryState.phase);rules.push(p.x,p.y,p.z,foe.actor.rotation.y,b.hp,b.time,b.serial,b.stagger,b.wait??0,b.sightBlocked&&foe.territoryState.phase==='combat'?1:0,foe._ambientSleeping?1:0);for(const c of b.state+b.mode+b.behavior+foe.territoryState.phase)rules.push(c.charCodeAt(0));
    if(foe._ambientSleeping)continue;if(battle.ambientUpdates.hidden(foe)){unseen++;continue;}seen++;
    for(const n of foe.asset.transformNodes){const a=n._position,q=n._rotationQuaternion??n._rotation,s=n._scaling;shown.push(number(a._x),number(a._y),number(a._z),number(q._x),number(q._y),number(q._z),number(q._w??9),number(s._x),number(s._y),number(s._z));}
    for(const m of foe.asset.meshes)if(m.getTotalVertices())for(const x of m.computeWorldMatrix().m)shown.push(number(x));for(const s of foe.asset.skeletons)if(s._transformMatrices)for(const x of s._transformMatrices)shown.push(number(x));
   }
   // Every so often somebody wants to know where the heads are, also of those nobody sees. (Of the sleeping ones the pose is old by design, as ever.)
   if(i%13===0)for(const foe of foes)if(!foe._ambientSleeping){const at=(foe.nodes.head??foe.nodes['mixamorig:Head']).getAbsolutePosition();shown.push(number(at.x),number(at.y),number(at.z));}
   const digest=a=>createHash('sha1').update(new Uint8Array(Float64Array.from(a).buffer)).digest('hex').slice(0,12);lines.push(digest(rules)+' '+digest(shown)+' '+shown.length);watch?.(i,foes);
  }
 }finally{await factory.dispose();for(const l of libraries)l.container?.dispose();for(const l of loaders)l.dispose();scene.dispose();engine.dispose();Math.random=random;setCalmFoes(true);setMonsterCombatLeashScale(1);setWorldCharacter('warrior');}
 return {lines,hits,seen,unseen,phases};
}

test('five kinds of animals live the same minute whether their poses wait or not, and look the same to the last bit',async t=>{
 const frames=3000,before={...calmFoes},old=await minute(false,frames);assert.deepEqual({...calmFoes},before,'switched off, nothing is owed');
 const now=await minute(true,frames);let numbers=0;
 for(let i=0;i<frames;i++){assert.equal(now.lines[i],old.lines[i],'frame '+i);numbers+=+now.lines[i].split(' ')[2];}
 assert.deepEqual(now.hits,old.hits);for(const phase of ['ambient','watch','combat','return'])assert.ok(now.phases.has(phase),'they were also at: '+phase);
 assert.ok(now.hits.length>10&&now.seen>frames&&now.unseen>frames/3,`${now.hits.length} hits, seen ${now.seen}, unseen ${now.unseen}`);
 const done=Object.fromEntries(Object.keys(calmFoes).map(k=>[k,calmFoes[k]-before[k]]));assert.ok(done.owed>1500&&done.passed>2500&&done.feet>20&&done.asked>40,JSON.stringify(done)); // the minute really went through all of it
 t.diagnostic(`${numbers} numbers alike in ${frames} frames, ${now.hits.length} hits; ${JSON.stringify(done)}`);
});

test('it leans on the short way of the world matrices and is off without it',()=>{
 assert.equal(foesOn(),true);setFast('matrix',false);assert.equal(foesOn(),false);setFast('matrix',true);assert.equal(foesOn(),true);setCalmFoes(false);assert.equal(foesOn(),false);setCalmFoes(true);
});
