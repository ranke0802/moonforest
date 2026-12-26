// The faces that chapter 2 writes into its scenes (data/chapter2/act*.js: {e:{face}}, {j:{face}}) are on them while the line stands. Until 2026-12-25 the
// director kept two things under one name, `face`: the expression, and which way the head looks (for the lens). Whenever a shot was taken the angle was
// written over the expression, and a body asked for the face "0.42" shows its calm one.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createChapter2,play,useFrameClock} from './helpers/chapter2-fixture.js';
import {FACES} from '../src/v03/face-sheet.js';
import {Bone,FreeCamera,Mesh,NullEngine,PBRMaterial,Scene,Skeleton,TransformNode,Vector3} from '@babylonjs/core';
import {createCastLife} from '../src/v03/cast-life.js';
import {HERO_FACE,createHeroBlink} from '../src/v03/hero-blink.js';

test('every expression of chapter 2 is on the face while its line stands, through cuts and the wagon ride',async t=>{
 const warn=console.warn;console.warn=()=>{};const restore=useFrameClock();t.after(()=>{restore();console.warn=warn;});
 const probe=createChapter2(),steps=[];
 const has=id=>(probe.content.DIALOGUES[id]??[]).some(line=>line.cue?.e?.face||line.cue?.j?.face);
 for(const quest of probe.quests)for(const step of quest.steps)if(step.type==='scene'&&has(step.scene)&&(probe.content.DIALOGUES[step.scene][0].cue?.set))steps.push([quest.id+'/'+step.id,step.scene]);
 probe.dispose();assert.ok(steps.length>5,'scenes '+steps.length);
 let seen=0;const wrong=[],scenes=new Set();
 for(const [at,scene] of steps){
  const g=createChapter2({at}),shown={},frame=g.frame;
  g.frame=function(dt){for(const body of g.bodies.made)body.record??={living:{set(){},shut(){},face(name){shown[body.id==='joachim'?'j':'e']=name;}}};frame.call(this,dt);};
  let set=null;const want={e:'neutral',j:'neutral'};
  try{
   await play(g,g.step,{onLine(line){
    const now=g.director.inspect();if(!now.active){set=null;return;}
    if(now.set!==set){want.e=want.j='neutral';set=now.set;}
    for(const cue of [line?.cue?.before,line?.cue])for(const role of ['e','j'])if(cue?.[role]?.face)want[role]=cue[role].face;
    for(const role of ['e','j'])if(now.people.some(one=>one.role===role)&&shown[role]!==undefined){seen++;assert.ok(FACES[want[role]],want[role]);if(shown[role]!==want[role]){wrong.push(`${scene} "${line.text.slice(0,14)}" ${role}: ${shown[role]} for ${want[role]}`);if(want[role]!=='neutral')scenes.add(scene);}}
   }});
  }finally{g.dispose();}
 }
 t.diagnostic(`${steps.length} scenes, ${seen} faces looked at, ${wrong.length} wrong; expressions lost in ${scenes.size} scenes`);
 assert.deepEqual(wrong,[]);
});

// The people of the village and Rika (castfaces/, user 2026-12-25: "npc 클로즈업 퀄리티 너무 낮고 생활반응 없음"): what their sheets make is gone with them.
test('the six who had no mouth, and Rika: made, speaking with an expression, and let go four times, nothing stays',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new FreeCamera('c',new Vector3(0,1.5,2),scene);
 const root=new TransformNode('root',scene),skeleton=new Skeleton('b','b',scene),nodes=[];let up=root;for(const name of ['Hips','Spine2','Neck','Head']){const node=new TransformNode('mixamorig:'+name,scene);node.parent=up;node.position.y=.4;nodes.push(node);up=node;new Bone('mixamorig:'+name,skeleton);}
 const skin=new Mesh('skin',scene);skin.setVerticesData('position',[0,0,0]);skin.getTotalVertices=()=>3;skin.material=new PBRMaterial(HERO_FACE.material,scene);skin.skeleton=skeleton;
 const six=['trainee-boy','trainee-girl','herbalist','guard','vivian','elder'],count=()=>[scene.meshes.length,scene.materials.length,scene.textures.length,scene.geometries.length,scene.transformNodes.length,scene.onBeforeRenderObservable.observers.length,scene.onDisposeObservable.observers.length,skin.onDisposeObservable.observers.length];
 let first=null;
 for(let visit=0;visit<4;visit++){
  for(const key of six){const life=await createCastLife({scene,key,asset:{meshes:[skin],transformNodes:nodes},root});assert.ok(life?.lids?.vowels.length===3,key);life.face('worried');life.speak(.4);let open=0;for(let i=0;i<20;i++){life.update(1/60);if(life.lids.mesh.isVisible)open++;}assert.equal(open,20,key);life.dispose();}
  const hero=await createHeroBlink({scene,model:{meshes:[skin],transformNodes:nodes}});hero.speak(.3);for(let i=0;i<30;i++)hero.update(1/60,true);hero.dispose();
  for(let i=0;i<4;i++)await new Promise(resolve=>setTimeout(resolve,0));scene.onDisposeObservable.cleanLastNotifiedState?.();first??=count();assert.deepEqual(count(),first,'visit '+visit);
 }
 engine.dispose();
});
