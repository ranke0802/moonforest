// The first road (user 2026-12-28: "마부가 정면만 보고 있음 늑대오는거 발견하고 늑대를 봐야함"): the coachman turns to the edge of the trees when something is there, then to the wolf from
// the moment it breaks out, and keeps his eyes on it until he is thrown. Told by the story itself, on his own model, with the trees and the firewood of the plains where they are: his joints
// stay within what a man's do, his arms out of his body, nothing leaps, and nothing of it is left on him afterwards.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {Matrix,NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {createStory} from '../src/v03/story.js';
import {createCastVisuals} from '../src/v03/cast-models.js';
import * as chapter1 from '../src/v03/data/chapter1.js';
import {createEyes,missed} from '../src/v03/eye-line.js';
import {HINGES,bonesOf} from '../src/v03/joint-settle.js';
import {mapNavigation,mapScenePlacements} from '../src/world.js';
import {setWorldCharacter} from '../src/world-limits.js';
import {localizeChapter,useLanguage} from '../src/v03/i18n.js';
import {memory,passTime,tick,useFrameClock} from './helpers/chapter2-fixture.js';
import {boxModels,standIn,wolfOf} from './helpers/wagon-road.js';
import {bareCast} from './helpers/cast-rig.js';
import {FLIP,createMeter,flips} from './helpers/joint-angles.js';
import {limbDepth} from './helpers/limb-depth.js';

const D=180/Math.PI,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),PLAINS={ready:true,mapId:'great-plains',character:'warrior-plains'};
// story.js SCENE: something at the trees, the wolf breaks out, it springs, he is thrown.
const TENSE=10.1,ATTACK=13,POUNCE=14.2,THROW=16.45;
async function road(t){
 boxModels(t);t.after(useFrameClock());const chance=Math.random;let seed=7;Math.random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};t.after(()=>{Math.random=chance;});setWorldCharacter('warrior-plains');
 const {document,window}=parseHTML('<html><body><main id="app"></main></body></html>'),engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;window.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
 const hero=new TransformNode('hero',scene),wolf=wolfOf(),camera={alpha:1.2,beta:1.1,radius:11,lowerRadiusLimit:4,upperRadiusLimit:30,minZ:.2,fov:.8};hero.position=new Vector3(-72,0,-24);
 const placements=mapScenePlacements('great-plains',true),records=placements.filter(p=>/^tree-|^firewood/.test(p.asset)).map(p=>({placement:p,root:{getAbsolutePosition:()=>({x:p.x,y:0,z:p.z}),isDisposed:()=>false,isEnabled:()=>false}}));
 const world={scene,camera,mapId:'great-plains',terrain:{heightAt:()=>0,place(){}},navigation:mapNavigation({plains:true,placements,gameplayV03:true}),villageRenderRecords:records,shadows:null,lighting:null};
 let clock=0,driver=null,at=null;const visuals=createCastVisuals({getWorld:()=>world,now:()=>clock,direct:bareCast});
 const createVisual=(s,key,o)=>{if(o.id!=='driver')return standIn(s,key,o);driver=visuals(s,key,o);const look=driver.look;driver.look=(point,...rest)=>{at=point&&{x:point.x,y:point.y,z:point.z};look(point,...rest);};return driver;};
 const api={world,battle:{encounters:[wolf],combat:{hp:100},get combatCount(){return 0;}},input:{setSuspended(){}},getPlayer:()=>hero,getController:()=>null,holdCombatMusic(){},playSound(){},actions:{dodge(){}},placeProps:async()=>true,setMapMarkers(){},toast(){}};
 const story=createStory({api,doc:document,content:chapter1,save:{journey:memory(),local:memory(),edition:'moonforest-0.4',touch(){}},createVisual});t.after(()=>{story.dispose();scene.dispose();engine.dispose();});
 let up=false;void story.prepareOpeningCast('great-plains').finally(()=>{up=true;});for(let i=0;i<4000&&!up;i++){passTime(5);await tick();}const root=await driver.ensureModel();assert.ok(root);
 const meshes=root.getChildMeshes(false),rows=bonesOf({skeletons:[meshes.find(mesh=>mesh.skeleton).skeleton]}),above=row=>{for(let node=row.node.parent;node;node=node.parent){const i=rows.findIndex(one=>one.node===node);if(i>=0)return i;}return -1;},[L,R]=HINGES['moonforest-coachman'];
 const meter=createMeter(rows.map(row=>({name:row.node.name,parent:above(row),bind:Array.from(Matrix.Compose(Vector3.One(),row.restQ,row.restP).m)})),{flexTo:{L,R}}),world16=i=>rows[i].node.getWorldMatrix().m,node=name=>rows.find(row=>row.node.name.endsWith('mixamorig:'+name)).node,heading=name=>{const m=node(name).getWorldMatrix().m;return Math.atan2(m[8],m[10]);};
 story.start({fresh:true});let now=0;
 return {story,wolf,root,node,heading,depth:limbDepth({meshes}),eyes:createEyes(rows.map(row=>row.node),'driver'),get at(){return at;},get now(){return now;},
  measure:()=>meter.measure(world16),turns:()=>meter.turns(world16),
  async frame(){now+=1/30;passTime(1000/30);clock+=1000/30;story.update(1/30,PLAINS);await tick();scene.onBeforeRenderObservable.notifyObservers(scene);root.computeWorldMatrix(true);for(const one of root.getDescendants(false))one.computeWorldMatrix?.(true);}};
}
test('he finds what is at the trees, then the wolf, and follows it to the horse; his joints, his arms and every frame of it are a man’s',async t=>{
 const g=await road(t),eye=new Vector3(),way=new Vector3();let was=null,first=null,edge=null,fastest=0,aside=0,twist=0,deepest=0,wrist=0,chest=null,starts=0;const off={edge:null,wolf:[]};
 for(let i=0;g.now<THROW-.1;i++){
  await g.frame();const now=g.now,a=g.measure(),turns=g.turns();
  if(was)for(const by of Object.values(flips(was,turns)))fastest=Math.max(fastest,by);was=turns;const turned=g.heading('Spine2')*D;if(chest!==null)starts=Math.max(starts,Math.abs(wrap((turned-chest)/D)*D));chest=turned;
  if(now<TENSE-.05){assert.equal(g.at,null,'the road before him at '+now.toFixed(1));if(now>9)first??=a.headYaw;continue;}if(now<TENSE+.05)continue;
  assert.ok(g.at,'he looks at something at '+now.toFixed(2));aside=Math.max(aside,Math.abs(a.headYaw));twist=Math.max(twist,Math.abs(wrap(g.heading('Spine2')-g.heading('Hips'))*D));
  for(const side of ['L','R']){wrist=Math.max(wrist,Math.abs(a[side+'.wristFlex']),Math.abs(a[side+'.wristSide']));assert.ok(a[side+'.elbow']>0&&a[side+'.elbow']<145);assert.ok(Math.abs(a[side+'.elbowSide'])<5);assert.ok(Math.abs(a[side+'.foreTwist'])<80);}
  if(i%5===0)deepest=Math.max(deepest,...Object.values(g.depth()));
  g.eyes.at(eye,true);g.eyes.way(way,true);const past=Math.abs(missed(eye,way,g.at)[1])*D;
  if(now<ATTACK-.05){edge??={...g.at};assert.deepEqual(g.at,edge,'one place');if(now>TENSE+1.4)off.edge=Math.max(off.edge??0,past);}
  else if(now>ATTACK+.05){const w=g.wolf.actor.position;assert.ok(Math.hypot(g.at.x-w.x,g.at.z-w.z)<.6,'the wolf itself '+now.toFixed(2));if(now>ATTACK+.7)off.wolf.push(past);}
 }
 const least=Math.hypot(edge.x-g.root.position.x,edge.z-g.root.position.z);assert.ok(least>10&&least<32,'at the edge of the trees: '+least.toFixed(1));
 t.diagnostic(`head to the chest ${aside.toFixed(0)}°, chest to the hips ${twist.toFixed(0)}°, wrists ${wrist.toFixed(0)}°, arms ${deepest.toFixed(1)} cm deep, joints ${fastest.toFixed(1)}° and shoulders ${starts.toFixed(1)}° in a frame, past the edge ${off.edge.toFixed(0)}°, past the wolf ${Math.max(...off.wolf).toFixed(0)}°`);
 assert.ok(aside>25&&aside<=60,'head '+aside);assert.ok(twist<=45,'trunk '+twist);assert.ok(wrist<=35,'wrists '+wrist);assert.ok(deepest<=2,'his arm in himself '+deepest);
 assert.ok(fastest<FLIP);assert.ok(starts<5,'his shoulders '+starts);assert.ok(off.edge<6,'at the trees '+off.edge);assert.ok(Math.max(...off.wolf)<16,'at the wolf '+Math.max(...off.wolf));
 // Off the bench: nobody to look at any more, his shoulders straight, and the way he lies is the fall's own.
 while(g.now<THROW+.2)await g.frame();assert.equal(g.at,null);assert.ok(Math.abs(wrap(g.heading('Spine2')-g.heading('Hips')))*D<14);
 while(g.now<23)await g.frame();assert.equal(g.story.sceneActive,false);assert.equal(g.at,null);assert.notEqual(g.story.inspect().driver,'thrown');
});
test('left in the middle of it, the man who stared goes with the scene: whoever comes next begins with the road before him',async t=>{
 const g=await road(t);while(g.now<POUNCE)await g.frame();assert.ok(g.at);g.story.stop();assert.equal(g.root.isDisposed(),true);await g.frame();assert.equal(g.story.sceneActive,false);
});
test('what she thinks as it stands over the horse: the wolf first, in five languages',async()=>{
 const words={ko:/늑대/,en:/wolf/i,ja:/狼/,zh:/狼/,vi:/sói/},driver={ko:/마부/,en:/driver/i,ja:/御者/,zh:/车夫/,vi:/đánh xe/};
 try{for(const id of Object.keys(words)){
  await useLanguage(id);const source={DIALOGUES:chapter1.DIALOGUES,QUESTS:chapter1.QUESTS},copy=structuredClone(source);localizeChapter(copy,source);const line=copy.DIALOGUES['ambush-scene'][4].text;assert.match(line,words[id],id+' '+line);assert.doesNotMatch(line,driver[id],id+' '+line);assert.match(line,/^[(（].*[)）]$/,id);
 }}finally{await useLanguage('ko');}
});
