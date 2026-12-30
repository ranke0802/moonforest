// "Skip" on the three wagon scenes (scene-skip.js): only once a scene was watched to its end, in any record of this browser,
// and what it leaves is what watching leaves.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {createSceneSkip,SEEN_KEY} from '../src/v03/scene-skip.js';
import {createStory} from '../src/v03/story.js';
import {createStageDirector} from '../src/v03/party/stage-director.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import * as chapter1 from '../src/v03/data/chapter1.js';
import {HUD_GROUPS} from '../src/hud-layout.js';
import {createChapter2,memory,passTime,play,tick,useFrameClock} from './helpers/chapter2-fixture.js';
import {boxModels,standIn,wolfOf} from './helpers/wagon-road.js';

const EDITION='moonforest-0.4',quiet=t=>{const real=console.warn;console.warn=(...a)=>{if(!/unavailable|skipped/.test(String(a[0])))real(...a);};t.after(()=>{console.warn=real;});};
const key=(document,window,code,target=document)=>window.dispatchEvent(Object.assign(new window.Event('keydown',{bubbles:true,cancelable:true}),{code}));

test('the button is there from the second time on, for every slot, and survives a browser without storage',()=>{
 const {document,window}=parseHTML('<html><body></body></html>'),local=memory(),runs=[];
 const make=save=>createSceneSkip({doc:document,save,label:()=>'건너뛰기'});
 let skip=make({local,edition:EDITION});
 skip.open('ride',()=>runs.push(1));assert.equal(skip.element.hidden,true,'the first time there is nothing to press');
 key(document,window,'Escape');assert.deepEqual(runs,[]);
 skip.close(false);assert.equal(skip.seen('ride'),false,'left in the middle: not seen');
 skip.open('ride',()=>{});skip.close(true);skip.dispose();
 assert.deepEqual([...Array(local.length)].map((_,i)=>local.key(i)),[EDITION+':pref:'+SEEN_KEY],'one key of the edition, no slot in it');
 // Another record, another visit.
 skip=make({local,edition:EDITION});skip.open('other',()=>{});assert.equal(skip.element.hidden,true);
 skip.open('ride',()=>runs.push(2));assert.equal(skip.element.hidden,false);assert.equal(skip.element.textContent,'건너뛰기');assert.equal(skip.element.getAttribute('aria-keyshortcuts'),'Escape');
 skip.element.dispatchEvent(new window.Event('click',{bubbles:true,cancelable:true}));skip.element.dispatchEvent(new window.Event('click',{bubbles:true,cancelable:true}));
 assert.deepEqual(runs,[2],'once');assert.equal(skip.element.hidden,true);
 skip.open('ride',()=>runs.push(3));key(document,window,'Enter');assert.deepEqual(runs,[2],'the talk keeps its own keys');key(document,window,'Escape');assert.deepEqual(runs,[2,3]);skip.dispose();assert.equal(document.querySelector('.v04-scene-skip'),null);
 // A window over the picture keeps its keys.
 const dialog=document.createElement('dialog');dialog.setAttribute('open','');document.body.append(dialog);skip=make({local,edition:EDITION});skip.open('ride',()=>runs.push(4));key(document,window,'Escape');assert.deepEqual(runs,[2,3]);skip.dispose();
 for(const save of [null,{},{local:{getItem(){throw new Error('off');},setItem(){throw new Error('full');}},edition:EDITION}]){skip=make(save);skip.open('ride',()=>{});assert.equal(skip.element.hidden,true);assert.doesNotThrow(()=>skip.close(true));skip.dispose();}
});
test('a tap that comes with the scene (the dream’s own skip stood in the same corner) does nothing yet',()=>{
 const {document,window}=parseHTML('<html><body></body></html>'),local=memory();local.setItem(EDITION+':pref:'+SEEN_KEY,'["ride"]');let at=0,runs=0;
 const skip=createSceneSkip({doc:document,save:{local,edition:EDITION},now:()=>at,trusted:()=>true});skip.open('ride',()=>runs++);
 const tap=()=>skip.element.dispatchEvent(new window.Event('click',{bubbles:true,cancelable:true}));tap();assert.equal(runs,0);at=700;tap();assert.equal(runs,1);skip.dispose();
});
test('it is in the HUD layout list, and looks like the skip the game already has',()=>{
 assert.ok(HUD_GROUPS.some(row=>row.id==='sceneSkip'&&row.selector==='.v04-scene-skip'));
 assert.match(readFileSync(new URL('../src/v03/v03.css',import.meta.url),'utf8'),/\.v03-ending-skip,\.v04-scene-skip\{position:fixed/);
 for(const lang of ['ko','en','ja','vi','zh'])assert.match(readFileSync(new URL(`../src/v03/locales/${lang}.js`,import.meta.url),'utf8'),/'opening\.skip':'[^']+'/);
});

// ----- the opening of chapter 1 -----
const PLAINS={ready:true,mapId:'great-plains',character:'warrior-plains'};
async function opening(t,local){
 const {document,window}=parseHTML('<html><body><main id="app"></main></body></html>'),engine=new NullEngine(),scene=new Scene(engine);window.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
 const hero=new TransformNode('hero',scene);hero.position=new Vector3(-72,0,-24);hero.rotation=new Vector3(0,0,0);
 const wolf=wolfOf(),cues=[],sounds=[],camera={alpha:1.2,beta:1.1,radius:11,lowerRadiusLimit:4,upperRadiusLimit:30,minZ:.2,fov:.8};
 const world={scene,camera,mapId:'great-plains',terrain:{heightAt:()=>0,place(){}},navigation:{obstacles:[],free:()=>true,findFree:p=>p}};
 const input={suspended:false,setSuspended(on){this.suspended=on;}},battle={encounters:[wolf],combat:{hp:100},get combatCount(){return 0;}};
 const api={world,battle,input,getPlayer:()=>hero,getController:()=>null,holdCombatMusic:on=>cues.push(on),playSound:name=>sounds.push(name),actions:{dodge(){}},placeProps:async()=>true,setMapMarkers(){},toast(){}};
 const journey=memory(),story=createStory({api,doc:document,content:chapter1,save:{journey,local,edition:EDITION,touch(){}},createVisual:standIn});
 const director=createStageDirector({doc:document,api,party:{active:null,stage(){},body:()=>null}});story.attach({stage:director});
 const g={document,window,story,director,scene,hero,wolf,camera,input,cues,sounds,world,
  async frames(n){for(let i=0;i<n;i++){passTime(1000/30);story.update(1/30,PLAINS);await tick();}},
  button:()=>document.querySelector('.v04-scene-skip'),
  skip(){g.button().dispatchEvent(new window.Event('click',{bubbles:true,cancelable:true}));},
  dispose(){director.dispose();story.dispose();scene.dispose();engine.dispose();}};
 // The wagon and the horse are there before the wolf is (story.js prepareOpeningCast, behind the prologue).
 await story.prepareOpeningCast('great-plains');story.start({fresh:true});await g.frames(1);
 assert.equal(story.sceneActive,true);return g;
}
const near=(a,b,by,what)=>assert.ok(Math.abs(a-b)<=by,`${what}: ${a} for ${b}`),turn=(a,b,by,what)=>near(Math.atan2(Math.sin(a-b),Math.cos(a-b)),0,by,what);
function left(g){
 const wagon=g.scene.getTransformNodeByName('v03-story-wagon')??g.scene.getNodeByName('v03-story-wagon'),horse=g.scene.meshes.find(mesh=>mesh.name==='imported horse'),driver=g.story.member('driver'),box=horse.parent??horse;
 wagon.computeWorldMatrix(true);box.computeWorldMatrix(true);
 return {hero:g.hero.position.clone(),heroYaw:g.hero.rotation.y,heroOn:g.hero.isEnabled(),wolf:g.wolf.actor.position.clone(),wolfYaw:g.wolf.actor.rotation.y,wolfHeld:!!g.wolf.storyHold,
  wagon:wagon.getAbsolutePosition().clone(),wagonTurn:wagon.rotationQuaternion?.clone()??null,horse:box.getAbsolutePosition().clone(),driver:{x:driver.x,z:driver.z,state:g.story.inspect().driver,held:driver.visual.holding,over:!!driver.visual.over},
  camera:{alpha:g.camera.alpha,beta:g.camera.beta,radius:g.camera.radius,upper:g.camera.upperRadiusLimit},suspended:g.input.suspended,active:g.story.sceneActive,focus:g.story.cameraFocus??null,quest:g.story.inspect().quest,step:g.story.inspect().step,
  music:g.cues.at(-1),cinema:'v03Cinema' in g.document.documentElement.dataset,covered:g.director.covered,caption:g.document.querySelector('.v03-caption')?.hidden!==false};
}
test('chapter 1: skipped at any shot, the fight begins exactly where watching the ambush leaves it',async t=>{
 quiet(t);boxModels(t);const restore=useFrameClock();t.after(restore);const local=memory();
 const first=await opening(t,local);assert.equal(first.button().hidden,true,'the first time');
 await first.frames(Math.ceil(21.7*30));assert.equal(first.story.sceneActive,false);await first.frames(45);const seen=left(first);first.dispose();
 assert.equal(seen.suspended,false);assert.equal(seen.music,true);assert.equal(seen.step,'fight');
 for(const at of [.4,4,7.5,11.5,14,16.6,17.2,19]){
  const g=await opening(t,local);assert.equal(g.button().hidden,false,'seen before');await g.frames(Math.round(at*30));g.skip();
  let dark=false;for(let i=0;i<30&&g.story.sceneActive;i++){await g.frames(1);dark||=g.director.covered;}
  assert.equal(g.story.sceneActive,false,at+' s');assert.equal(dark,true,'it goes dark over the jump');assert.equal(g.button().hidden,true);
  await g.frames(45);const now=left(g),says=what=>`skipped at ${at} s, ${what}`;
  for(const axis of ['x','y','z']){near(now.hero[axis],seen.hero[axis],.02,says('warrior '+axis));near(now.wolf[axis],seen.wolf[axis],.04,says('wolf '+axis));near(now.wagon[axis],seen.wagon[axis],.01,says('wagon '+axis));near(now.horse[axis],seen.horse[axis],.01,says('horse '+axis));}
  turn(now.heroYaw,seen.heroYaw,.02,says('warrior’s turn'));turn(now.wolfYaw,seen.wolfYaw,.05,says('wolf’s turn'));turn(now.camera.alpha,seen.camera.alpha,.03,says('camera'));near(now.camera.beta,seen.camera.beta,1e-6,says('beta'));near(now.camera.radius,seen.camera.radius,1e-6,says('radius'));
  if(seen.wagonTurn)near(Math.abs(now.wagonTurn.x*seen.wagonTurn.x+now.wagonTurn.y*seen.wagonTurn.y+now.wagonTurn.z*seen.wagonTurn.z+now.wagonTurn.w*seen.wagonTurn.w),1,1e-4,says('wagon on its side'));
  for(const field of ['heroOn','wolfHeld','driver','suspended','active','focus','quest','step','music','cinema','covered','caption'])assert.deepEqual(now[field],seen[field],says(field));
  assert.equal(now.camera.upper,seen.camera.upper);g.dispose();
 }
});
test('chapter 1: to the title in the middle of the ambush, or while the skip goes dark: nothing is left over, and it does not count as seen',async t=>{
 quiet(t);boxModels(t);const restore=useFrameClock();t.after(restore);const local=memory();
 const g=await opening(t,local);await g.frames(200);g.story.stop();assert.equal(g.story.sceneActive,false);await g.frames(5);assert.equal(local.length,0);g.dispose();
 local.setItem(EDITION+':pref:'+SEEN_KEY,'["ambush-scene"]');
 const h=await opening(t,local);await h.frames(60);h.skip();h.story.stop();assert.equal(h.button().hidden,true);const at=h.hero.position.clone();
 for(let i=0;i<30;i++){passTime(1000/30);await tick();}assert.equal(h.story.sceneActive,false);assert.deepEqual(h.hero.position.asArray(),at.asArray(),'the jump that was on its way does not come after the title');assert.equal(h.director.covered,false);h.dispose();
});

// ----- the wagon scenes of chapter 2 -----
const RIDES=[['E21/wagon','c2-wagon'],['E32/road','c2-road']];
const stage=g=>({key:g.key(),at:[g.hero.position.x,g.hero.position.z].map(v=>+v.toFixed(2)),map:g.state.mapId,hour:g.sky.hour,active:g.director.active,covered:g.director.covered,suspended:g.api.input.suspended,members:[...g.party.members],camera:{alpha:+g.world.camera.alpha.toFixed(3),beta:+g.world.camera.beta.toFixed(3),radius:g.world.camera.radius,upper:g.world.camera.upperRadiusLimit},talk:g.story.dialogueOpen,wagon:g.wagon?.on??false});
test('chapter 2: the steps that may be skipped are its prologue, from the first time on, the wagon’s two and the way through the stream, in the data',()=>{
 const steps=elenaJournal('ko').QUESTS.flatMap(quest=>quest.steps.filter(step=>step.skip).map(step=>[quest.id+'/'+step.id,step.scene,step.first===true]));
 assert.deepEqual(steps,[['E21/prologue','c2-prologue',true],['E21/wagon','c2-wagon',false],['E25/stream','c2-stream',false],['E32/road','c2-road',false]]);   // (the stream: she walks into it, tests/v04-stream-quest)
});
for(const [at,line] of RIDES)test(`chapter 2 ${line}: skipped while it opens, at its first line or its fourth, the story stands where reading it leaves it`,async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);const local=memory(),button=g=>g.document.querySelector('.v04-scene-skip');
 const settle=async g=>{await g.until(()=>g.key()!==at,300);await g.frames(40);return stage(g);};
 const first=createChapter2({at,local});assert.ok(await first.until(()=>first.story.dialogueOpen));assert.equal(button(first).hidden,true);assert.ok(await play(first,first.step));const seen=await settle(first);first.dispose();
 assert.deepEqual(JSON.parse(local.getItem(EDITION+':pref:'+SEEN_KEY)),[line]);
 for(const when of ['dark','picture',0,3]){
  const g=createChapter2({at,local});
  if(when==='dark')await g.until(()=>!button(g).hidden);
  else if(when==='picture'){await g.until(()=>g.director.active);await g.frames(20);assert.equal(g.story.dialogueOpen,false);}
  else{await g.until(()=>g.story.dialogueOpen);for(let i=0;i<when;i++){g.click('.v03-dialogue-next');await g.frames(12);}}
  assert.equal(button(g).hidden,false,when+': it is there');g.click('.v04-scene-skip');assert.equal(button(g).hidden,true);
  assert.deepEqual(await settle(g),seen,'skipped at '+when);assert.deepEqual(g.errors,[]);
  // And on: the next step can be finished.
  assert.ok(await play(g),when+': the next step');g.dispose();
 }
});
test('a scene that was left at the title has not been seen; its button goes with it',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);const local=memory(),g=createChapter2({local,at:'E21/wagon'});
 await g.until(()=>g.story.dialogueOpen);g.title();await g.frames(3);assert.equal(local.length,0);g.resume();assert.ok(await play(g));assert.equal(local.length,1);g.dispose();
 const h=createChapter2({local,at:'E21/wagon'});await h.until(()=>h.story.dialogueOpen);assert.equal(h.document.querySelector('.v04-scene-skip').hidden,false);h.title();assert.equal(h.document.querySelector('.v04-scene-skip').hidden,true);h.dispose();
});
