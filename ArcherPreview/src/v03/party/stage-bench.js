// Development only (nothing of the game imports it): one set of chapter 2 by itself, the real director, bodies, paint and play, without a map, a story or the rest of the game. A picture in seconds where the whole game
// needs minutes. Opened by /home/claude/story/s4/mini/bench.mjs; may be deleted when chapter 2 is staged.
import '../../babylon-side-effects.js';
import '../../gltf-loader-minimal.js';
import {Engine} from '@babylonjs/core/Engines/engine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera.js';
import {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight.js';
import {Color3,Color4} from '@babylonjs/core/Maths/math.color.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {coverPreparation} from '../../boss-preparation.js';
import {createCastVisuals} from '../cast-models.js';
import {createPartyBody} from './party-body.js';
import {createStageDirector} from './stage-director.js';
import {STAGE_SETS} from '../data/chapter2/stage.js';
import {wantsNewRika} from '../rika-new/flag.js';
// The cave's own models round a place (things {x,z,r}: metres), on its floor as one dark sheet, in the blue of the night: for the picture of a place.
async function furnish(world,light,{x,z,r=9}){
 const {scene}=world,[{createWitchCaveTerrain},{CAVE_PLACEMENTS},{loadOwnedModel},{initializeVillageMeshopt},{initializeVillageKtx2},{Mesh},{VertexData},{StandardMaterial},{TransformNode}]=await Promise.all([import('../../witch-cave-terrain.js'),import('../../witch-cave-layout.js'),import('../owned-model.js'),import('../../village-meshopt.js'),import('../../village-ktx2.js'),import('@babylonjs/core/Meshes/mesh.js'),import('@babylonjs/core/Meshes/mesh.vertexData.js'),import('@babylonjs/core/Materials/standardMaterial.js'),import('@babylonjs/core/Meshes/transformNode.js')]);
 await Promise.all([initializeVillageMeshopt(),initializeVillageKtx2()]);const terrain=createWitchCaveTerrain();world.terrain.heightAt=(a,b)=>terrain.heightAt(a,b);light.intensity=.62;light.diffuse=new Color3(.60,.70,1);light.groundColor=new Color3(.16,.17,.26);
 const base=new URL('/assets/',location.href),{assets}=await (await fetch(new URL('witch-cave.json',base))).json();
 for(const p of CAVE_PLACEMENTS){
  const c=assets[p.asset];if(!c?.lods||Math.hypot(p.x-x,p.z-z)>r||p.kind==='ground-detail')continue;const made=await loadOwnedModel(scene,new URL(c.lods[0].model,base)),root=new TransformNode('bench-'+p.id,scene),s=c.height/c.bounds[1]*(p.scale??1);
  for(const n of made.rootNodes)n.parent=root;root.scaling.set(p.length?p.length/c.bounds[0]:s,s,p.depth?p.depth/c.bounds[2]:s);root.rotation.y=(p.yaw??0)+(c.frontYawOffset??0);root.position.set(p.x,(p.topElevation!==undefined?p.topElevation-c.height*(p.scale??1):(p.elevation??terrain.heightAt(p.x,p.z)))+(p.yOffset??0)-.025,p.z);
 }
 const n=60,P=[],I=[],N=[];for(let i=0;i<=n;i++)for(let k=0;k<=n;k++){const a=x-r-6+(2*r+12)*k/n,b=z-r-6+(2*r+12)*i/n;P.push(a,terrain.heightAt(a,b),b);if(i<n&&k<n){const o=i*(n+1)+k;I.push(o,o+n+1,o+1,o+1,o+n+1,o+n+2);}}
 VertexData.ComputeNormals(P,I,N);const floor=new Mesh('bench-floor',scene),d=new VertexData();d.positions=P;d.indices=I;d.normals=N.map((v,i)=>i%3===1?Math.abs(v):v);d.applyToMesh(floor);const stone=new StandardMaterial('bench-floor',scene);stone.diffuseColor=new Color3(.26,.27,.36);stone.specularColor=new Color3(0,0,0);stone.backFaceCulling=false;floor.material=stone;
}
// The same of the village: its houses, trees and walls round a place on its own ground, by day.
async function town(world,light,{x,z,r=9}){
 const {scene}=world,[{settlementPlacements},{default:layout},{villageHeight},{loadOwnedModel},{initializeVillageMeshopt},{initializeVillageKtx2},{Mesh},{VertexData},{StandardMaterial},{TransformNode}]=await Promise.all([import('../settlement-scenery.js'),import('../../generated/village-placements.js'),import('../../village-terrain.js'),import('../owned-model.js'),import('../../village-meshopt.js'),import('../../village-ktx2.js'),import('@babylonjs/core/Meshes/mesh.js'),import('@babylonjs/core/Meshes/mesh.vertexData.js'),import('@babylonjs/core/Materials/standardMaterial.js'),import('@babylonjs/core/Meshes/transformNode.js')]);
 await Promise.all([initializeVillageMeshopt(),initializeVillageKtx2()]);world.terrain.heightAt=(a,b)=>villageHeight(a,b);light.intensity=1.25;light.diffuse=new Color3(1,.96,.88);light.groundColor=new Color3(.62,.60,.56);scene.clearColor=new Color4(.55,.70,.86,1);
 const base=new URL('/assets/',location.href),list=async name=>(await (await fetch(new URL(name,base))).json()).assets,assets={...await list('village.json'),...await list('village-works.json')},models=new Map();
 for(const p of settlementPlacements('village',layout.placements??layout)){
  const c=assets[p.asset];if(!c?.lods||Math.hypot(p.x-x,p.z-z)>r)continue;const made=await loadOwnedModel(scene,new URL(c.lods[0].model,base)).catch(()=>null);if(!made)continue;models.set(p.id,made);const root=new TransformNode('bench-'+p.id,scene),s=c.height/c.bounds[1]*(p.scale??1);
  for(const mesh of made.meshes)if(mesh.material){mesh.material.metallic=0;mesh.material.roughness=1;mesh.material.environmentIntensity=0;}
  for(const n of made.rootNodes)n.parent=root;root.scaling.set(p.length?p.length/c.bounds[0]:s,s,p.depth?p.depth/c.bounds[2]:s);root.rotation.y=(p.yaw??0)+(c.frontYawOffset??0);root.position.set(p.x,(p.elevation??villageHeight(p.x,p.z))+(p.yOffset??0)-.025,p.z);
 }
 const n=60,P=[],I=[],N=[];for(let i=0;i<=n;i++)for(let k=0;k<=n;k++){const a=x-r-6+(2*r+12)*k/n,b=z-r-6+(2*r+12)*i/n;P.push(a,villageHeight(a,b),b);if(i<n&&k<n){const o=i*(n+1)+k;I.push(o,o+n+1,o+1,o+1,o+n+1,o+n+2);}}
 VertexData.ComputeNormals(P,I,N);const floor=new Mesh('bench-floor',scene),d=new VertexData();d.positions=P;d.indices=I;d.normals=N.map((v,i)=>i%3===1?Math.abs(v):v);d.applyToMesh(floor);const earth=new StandardMaterial('bench-floor',scene);earth.diffuseColor=new Color3(.50,.44,.30);earth.specularColor=new Color3(0,0,0);earth.backFaceCulling=false;floor.material=earth;
}
// His sword as the game gives it to him (party-sword.js): the warrior's own skeleton, unseen, carries the original. bare: her sheath came without its picture; slim: the new Rika's own hangs on the same node (the first map of a visit).
async function hisSword(world,body,{bare=false,slim=false}={}){
 const {scene}=world,[{LoadAssetContainerAsync},{TransformNode},{StandardMaterial},{configurePlayerSize},{createWarriorScabbard},{createPartySword},{initializeVillageMeshopt},{initializeVillageKtx2}]=await Promise.all([import('@babylonjs/core/Loading/sceneLoader.js'),import('@babylonjs/core/Meshes/transformNode.js'),import('@babylonjs/core/Materials/standardMaterial.js'),import('../../player-dimensions.js'),import('../warrior-scabbard.js'),import('./party-sword.js'),import('../../village-meshopt.js'),import('../../village-ktx2.js')]);
 await Promise.all([initializeVillageMeshopt(),initializeVillageKtx2()]);const base=new URL('/assets/',location.href),config=await (await fetch(new URL('warrior-v3-mobile2k.json',base))).json(),model=await LoadAssetContainerAsync(new URL(config.model,base).href,scene,{pluginOptions:{gltf:{skipMaterials:true}}});
 model.addAllToScene();for(const g of model.animationGroups)g.stop();const actor=new TransformNode('bench-warrior',scene),nodes=[...model.transformNodes,...model.meshes];for(const n of new Set(nodes))if(!n.parent)n.parent=actor;configurePlayerSize(actor,config,{warrior:true});actor.position.set(0,-40,0);
 const sword=nodes.find(n=>n.name==='Golden_Oathblade'),steel=new StandardMaterial('bench-steel',scene);steel.diffuseColor=new Color3(.62,.66,.72);for(const m of [sword,...sword.getChildMeshes()])if(m.getTotalVertices?.())m.material=steel;for(const m of model.meshes)if(m.skeleton)m.isVisible=false;
 const scabbard=createWarriorScabbard({scene,actor,nodes,sword,initialMode:'noncombat',bare});await scabbard.ready;let hers=null;if(slim&&wantsNewRika()){const {createSlimSheath}=await import('../rika-new/sheath.js');hers=await createSlimSheath({scene});hers?.hang(scabbard.scabbardAnchor);hers?.size();}
 actor.computeWorldMatrix(true);const make=()=>createPartySword({scene,actor,scabbard,body,heroAsset:model,heroScale:actor.absoluteScaling.x});
 return {scabbard,hers,own:make(),again(){this.own?.dispose();this.own=make();}};
}
export async function bench({canvas,map='witch-cave',fallen=true,height=()=>0,rika=false,cams=null,things=null,sword=null}){
 coverPreparation();const engine=new Engine(canvas,true,{preserveDrawingBuffer:true,stencil:true}),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.clearColor=new Color4(.02,.018,.03,1);scene.metadata={};
 const camera=new ArcRotateCamera('c',-Math.PI/2,1.3,8,new Vector3(0,1,0),scene);camera.fov=.65;camera.minZ=.05;camera.maxZ=220;scene.activeCamera=camera;const light=new HemisphericLight('l',new Vector3(0,1,0),scene);light.intensity=1;light.groundColor=new Color3(.6,.6,.6);
 const world={scene,camera,mapId:map,cave:map==='witch-cave',terrain:{heightAt:height},shadows:null,lighting:null},bodies=new Map();let act=null;
 for(const [name,id,tall] of [['elena',fallen?'fallen-elena':'apprentice-elena',1.6],['joachim','joachim',1.8]]){const body=createPartyBody({world,id,height:tall});await body.load();bodies.set(name,body);}
 if(things)await (map==='village'?town:furnish)(world,light,things);
 const his=sword?await hisSword(world,bodies.get('joachim'),sword):null;
 const make=createCastVisuals({getWorld:()=>world}),others=new Map(),KEY={halian:'chief-son',vivian:'vivian',chief:'chief',herbalist:'herbalist','guard-1':'guard','guard-2':'guard',innkeeper:'innkeeper','trainee-boy':'trainee-boy',smith:'smith',elder:'elder'};
 let rival=null;const member=id=>{if(id==='rika')return rival?.member??null;if(!KEY[id])return null;if(!others.has(id)){const visual=make(scene,KEY[id],{id});visual.place(60,0,60,0);others.set(id,{npc:{id},visual});}return others.get(id);};
 // The foes of the cave, for a play that asks for one (S3: party/plays/act4a-cave.js).
 let wild=null;world.chapterResidents={async figure(kind,how){if(!wild){const [camp,foes,beasts]=await Promise.all([import('../chapter-wildlife.js'),import('../chapter-enemy-encounter.js'),import('../corrupted-beasts.js')]);wild=camp.createChapterWildlife({world,battle:{encounters:[]},getPlayer:()=>({position:new Vector3(),rotation:{y:0}}),onDefeat(){},makeEnemies:foes.createChapterEnemyFactory,makeBeasts:beasts.createCorruptedBeastFactory});}return wild.figure(kind,how);}};
 const sounds=[],api={world,input:{setSuspended(){}},getPlayer:()=>({position:new Vector3(),rotation:{y:0}}),forwardYaw:()=>0};
 // Rika with her sword (chapter 2, E33): the game's own rival, never let at anybody.
 if(rika){const {createPartyRival}=await import('./party-rival.js');rival=createPartyRival({api,doc:document,host:document.body});rival.place(60,0,0);await rival.load();}
 // cams: {set: {name: {eye,aim,fov}}}: lenses to be tried beside those of the set.
 const sets={...STAGE_SETS};for(const id in cams??{})sets[id]={...sets[id],cams:{...sets[id].cams,...cams[id]}};
 const director=createStageDirector({doc:document,sets,member,api,sound:name=>sounds.push(name),party:{on:true,active:'elena',body:name=>bodies.get(name)??null,stage:value=>{act=value;}}});
 const frame=(dt=1/30,draw=false)=>{director.update(dt);const f=director.cameraFocus;if(f){camera.target.set(f.x,f.y,f.z);camera.getViewMatrix(true);}if(his?.own&&act){const laid=act.laid?.('joachim');his.own.show(!!act.holds?.('joachim')&&!act.lying?.('joachim'));if(laid)his.own.lay(laid);else his.own.put('hip');}act?.draw(dt,bodies);for(const body of bodies.values())body.live(dt);for(const one of others.values())one.visual.update?.(dt);rival?.update(dt,false);if(draw)scene.render();else scene.onBeforeRenderObservable.notifyObservers(scene);/* villagers take their pose there: the lens of a near face and a hand in theirs are laid by it */};
 // As in the game what a play lays over a clip (his arm at the hip) comes after the clips of that very picture.
 let drawing=false;scene.onBeforeRenderObservable.add(()=>{if(drawing)act?.draw(0,bodies);});const picture=()=>{drawing=true;scene.render();drawing=false;};
 const rest=ms=>new Promise(done=>setTimeout(done,ms));
 return {director,scene,camera,engine,bodies,others,sounds,frame,member,rival,his,
  // The set goes up as the story puts it up.
  async open(cue){let up=null;void director.open(cue).then(value=>{up=value;});for(let i=0;i<3000&&up===null;i++){frame(1/30,i%6===0);await rest(12);}for(const one of others.values())await one.visual.settled;for(let i=0;i<12;i++)frame();return up;},
  line(cue){director.line({cue});},
  /** So many seconds on; the last two frames are drawn. */
  run(seconds){const n=Math.max(1,Math.round(seconds*30));for(let i=0;i<n;i++)frame();picture();picture();return director.inspect();}};
}
