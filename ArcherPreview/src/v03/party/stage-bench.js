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
export async function bench({canvas,map='witch-cave',fallen=true,height=()=>0}){
 coverPreparation();const engine=new Engine(canvas,true,{preserveDrawingBuffer:true,stencil:true}),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.clearColor=new Color4(.02,.018,.03,1);scene.metadata={};
 const camera=new ArcRotateCamera('c',-Math.PI/2,1.3,8,new Vector3(0,1,0),scene);camera.fov=.65;camera.minZ=.05;camera.maxZ=220;scene.activeCamera=camera;const light=new HemisphericLight('l',new Vector3(0,1,0),scene);light.intensity=1;light.groundColor=new Color3(.6,.6,.6);
 const world={scene,camera,mapId:map,cave:map==='witch-cave',terrain:{heightAt:height},shadows:null,lighting:null},bodies=new Map();let act=null;
 for(const [name,id,tall] of [['elena',fallen?'fallen-elena':'apprentice-elena',1.6],['joachim','joachim',1.8]]){const body=createPartyBody({world,id,height:tall});await body.load();bodies.set(name,body);}
 const make=createCastVisuals({getWorld:()=>world}),others=new Map(),KEY={halian:'chief-son',vivian:'vivian',chief:'chief',herbalist:'herbalist','guard-1':'guard','guard-2':'guard',innkeeper:'innkeeper','trainee-boy':'trainee-boy',smith:'smith',elder:'elder'};
 const member=id=>{if(!KEY[id])return null;if(!others.has(id)){const visual=make(scene,KEY[id],{id});visual.place(60,0,60,0);others.set(id,{npc:{id},visual});}return others.get(id);};
 // The foes of the cave, for a play that asks for one (S3: party/plays/act4a-cave.js).
 let wild=null;world.chapterResidents={async figure(kind,how){if(!wild){const [camp,foes,beasts]=await Promise.all([import('../chapter-wildlife.js'),import('../chapter-enemy-encounter.js'),import('../corrupted-beasts.js')]);wild=camp.createChapterWildlife({world,battle:{encounters:[]},getPlayer:()=>({position:new Vector3(),rotation:{y:0}}),onDefeat(){},makeEnemies:foes.createChapterEnemyFactory,makeBeasts:beasts.createCorruptedBeastFactory});}return wild.figure(kind,how);}};
 const sounds=[],api={world,input:{setSuspended(){}},getPlayer:()=>({position:new Vector3(),rotation:{y:0}}),forwardYaw:()=>0};
 const director=createStageDirector({doc:document,member,api,sound:name=>sounds.push(name),party:{on:true,active:'elena',body:name=>bodies.get(name)??null,stage:value=>{act=value;}}});
 const frame=(dt=1/30,draw=false)=>{director.update(dt);const f=director.cameraFocus;if(f){camera.target.set(f.x,f.y,f.z);camera.getViewMatrix(true);}act?.draw(dt,bodies);for(const body of bodies.values())body.live(dt);for(const one of others.values())one.visual.update?.(dt);if(draw)scene.render();else scene.onBeforeRenderObservable.notifyObservers(scene);/* villagers take their pose there: the lens of a near face and a hand in theirs are laid by it */};
 const rest=ms=>new Promise(done=>setTimeout(done,ms));
 return {director,scene,camera,engine,bodies,others,sounds,frame,member,
  // The set goes up as the story puts it up.
  async open(cue){let up=null;void director.open(cue).then(value=>{up=value;});for(let i=0;i<3000&&up===null;i++){frame(1/30,i%6===0);await rest(12);}for(const one of others.values())await one.visual.settled;for(let i=0;i<12;i++)frame();return up;},
  line(cue){director.line({cue});},
  /** So many seconds on; the last two frames are drawn. */
  run(seconds){const n=Math.max(1,Math.round(seconds*30));for(let i=0;i<n;i++)frame();scene.render();scene.render();return director.inspect();}};
}
