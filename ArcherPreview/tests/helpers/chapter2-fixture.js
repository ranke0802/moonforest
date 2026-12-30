// Chapter 2 without a picture: the real story, party, stage director, talk over the play, raids and the bout of E33, on
// stand-in bodies (a skeleton of plain nodes with the joints the poses turn), foes and villagers. Nothing is drawn.
// Frames are stepped by hand, and the game's own waits (fades, beats) run on the same clock (useFrameClock).
import {parseHTML} from 'linkedom';
import {NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {createStory} from '../../src/v03/story.js';
import {setTypewriterEnabled} from '../../src/v03/typewriter.js';
import {elenaJournal} from '../../src/v03/data/chapter2.js';
import {DIRECT_CAST} from '../../src/v03/cast-direct.js';
import {createParty} from '../../src/v03/party/party.js';
import {createStageDirector} from '../../src/v03/party/stage-director.js';
import {createChapterStage} from '../../src/v03/party/chapter-stage.js';
import {createPartyChat} from '../../src/v03/party/party-chat.js';
import {createPartyRival} from '../../src/v03/party/party-rival.js';
import {createWaveRaid} from '../../src/v03/defense-waves.js';
import {questKey} from '../../src/v03/chapter-progress.js';
import {CHAPTER_COMBAT} from '../../src/v03/chapter-enemy-brain.js';

const MAPS={'warrior-v3':'village','warrior-plains':'great-plains','warrior-v4':'monster-forest','warrior-v5':'witch-cave'};
export const CHARACTER=Object.freeze(Object.fromEntries(Object.entries(MAPS).map(([character,map])=>[map,character])));
export const tick=()=>new Promise(resolve=>setImmediate(resolve));
export const memory=()=>{const rows=new Map();return {get length(){return rows.size;},key:i=>[...rows.keys()][i]??null,getItem:k=>rows.get(k)??null,setItem:(k,v)=>{rows.set(k,String(v));},removeItem:k=>{rows.delete(k);}};};
// setTimeout on the frames' clock: what waits 300 ms comes nine frames later, however fast the test runs.
let clock=0,rows=[],serial=0;
export function useFrameClock(){
 const real={set:globalThis.setTimeout,clear:globalThis.clearTimeout};
 globalThis.setTimeout=(fn,ms=0,...rest)=>{const row={id:++serial,at:clock+Math.max(0,ms),fn,rest,unref(){return row;},ref(){return row;}};rows.push(row);return row;};
 globalThis.clearTimeout=row=>{rows=rows.filter(one=>one!==row);};
 return ()=>{globalThis.setTimeout=real.set;globalThis.clearTimeout=real.clear;rows=[];};
}
export function passTime(ms){clock+=ms;for(;;){let next=null;for(const row of rows)if(row.at<=clock&&(!next||row.at<next.at))next=row;if(!next)return;rows.splice(rows.indexOf(next),1);next.fn(...next.rest);}}

// ----- a body: joints by name under a root, in roughly human places -----
const JOINTS=[['Hips',null,0,.95,0],['Spine','Hips',0,.1,0],['Spine1','Spine',0,.12,0],['Spine2','Spine1',0,.12,0],['Neck','Spine2',0,.16,0],['Head','Neck',0,.1,0],
 ...['Left','Right'].flatMap(side=>{const s=side==='Left'?1:-1;return [[side+'Shoulder','Spine2',s*.06,.1,0],[side+'Arm',side+'Shoulder',s*.1,0,0],[side+'ForeArm',side+'Arm',s*.02,-.27,0],[side+'Hand',side+'ForeArm',s*.01,-.24,.02],
  [side+'UpLeg','Hips',s*.09,-.05,0],[side+'Leg',side+'UpLeg',0,-.42,.01],[side+'Foot',side+'Leg',0,-.4,-.01],[side+'ToeBase',side+'Foot',0,-.07,.13]];})];
// load(id): when it resolves the body stands there; when it rejects the model did not come.
export function createBodies(scene,{load=async()=>{}}={}){
 const made=[];
 function makeBody({id,height}){
  const own=DIRECT_CAST[id];if(!own)throw new Error('party body: '+id);
  let root=null,joints=[],disposed=false,shown=false,job=null,clip=null;const place={x:0,y:0,z:0};let yaw=0;
  const body={id,spec:own,height,place,get ready(){return !!root&&!disposed;},get root(){return root;},get rig(){return {joints};},get shown(){return shown;},get disposed(){return disposed;},get clip(){return clip;},get clipTime(){return 0;},get mode(){return 'clip';},
   load(){return job??=(async()=>{await load(id);if(disposed)throw Object.assign(new Error('gone'),{name:'AbortError'});
    root=new TransformNode('body-'+id,scene);root.rotationQuaternion=new Quaternion();const byName=new Map();
    for(const [name,up,x,y,z] of JOINTS){const node=new TransformNode('mixamorig:'+name,scene);node.position=new Vector3(x,y,z);node.rotationQuaternion=new Quaternion();node.parent=up?byName.get(up):root;byName.set(name,node);}
    joints=[...byName].map(([name,node])=>({name,node}));})();},
   show(on){shown=on;},at(x,y,z,heading=yaw){place.x=x;place.y=y;place.z=z;yaw=heading;},length:()=>2,
   play(name){clip=name;return true;},follow(){},stroke(){},pose(){if(!root||disposed)return;root.position.set(place.x,place.y,place.z);Quaternion.RotationAxisToRef(Vector3.UpReadOnly,yaw,root.rotationQuaternion);root.computeWorldMatrix(true);},
   seat:()=>null,dispose(){if(disposed)return;disposed=true;for(const {node} of joints)node.dispose();root?.dispose();}};
  made.push(body);return body;
 }
 return {made,makeBody};
}
const magicStub=()=>({reset(){},tap(){},charge(){},drop(){},dispose(){},ring:()=>({}),burst:()=>({}),cast:()=>({}),gather:()=>({x:0,y:0,z:0}),release(){},update(){},inspect:()=>null});

// ----- the foes of the raids (as tests/v03-playthrough.test.js has them) -----
function createFoes(battle){
 const made=[];let report=null;
 return {made,fail:0,module:{createChapterEnemyFactory({onDefeat}){report=onDefeat;return {
  async create({kind,id,x,z,isCurrent}){await null;if(battle.foes.fail>0){battle.foes.fail--;throw new Error('offline');}if(!isCurrent())throw Object.assign(new Error('cancelled'),{name:'AbortError'});
   const profile={hp:100,...CHAPTER_COMBAT[kind]},encounter={active:true,kind,profile,brain:{hp:profile.hp,maxHp:profile.hp,engaged:false,returning:false},actor:{position:new Vector3(x,0,z)},spawn:{x,z},corpseGone:false};
   const handle={id,kind,disposed:false,encounter,dispose(){handle.disposed=true;const i=battle.encounters.indexOf(encounter);if(i>=0)battle.encounters.splice(i,1);}};
   battle.encounters.push(encounter);made.push(handle);return handle;},dispose(){}};}},
  // Everybody who stands falls.
  fell(){let n=0;for(const row of made)if(!row.disposed&&row.encounter.brain.hp>0){row.encounter.brain.hp=0;row.encounter.active=false;report({id:row.id,kind:row.kind,position:row.encounter.actor.position});row.encounter.corpseGone=true;n++;}return n;}};
}

export function createChapter2({lang='ko',at=null,local=null,ownWagon=false,records=null,load,member=null,warn=false,touch=false,makeTurn=null,beasts=true,fencer=async()=>({pose(){},trail(){},cloth(){},dispose(){}})}={}){
 setTypewriterEnabled(false);
 const {document,window}=parseHTML('<html><body><main id="app"></main></body></html>'),root=document.getElementById('app'),engine=new NullEngine(),scene=new Scene(engine);
 window.matchMedia=query=>({matches:touch&&query.includes('coarse'),addEventListener(){},removeEventListener(){}});
 const content=elenaJournal(lang),bodies=createBodies(scene,{load}),journey=memory(),sky={hours:[],hour:null,setHour(h){sky.hour=h;sky.hours.push({hour:h,covered:director?.covered===true,active:director?.active===true});},setAutoWeather(){}};
 const hero=new TransformNode('hero',scene);hero.position=new Vector3(0,0,0);
 const camera={alpha:1,beta:1,radius:12,lowerRadiusLimit:4,upperRadiusLimit:30,minZ:.2};
 const battle={encounters:[],combat:{hp:500,maxHp:500,invulnerable:0},playerMaxHp:500,get playerHp(){return this.combat.hp;},playerAlive:true,active:false,get combatCount(){return this.encounters.filter(foe=>foe.active).length;},onChange(){},resetBattle(){}};
 const controller={state:'idle',dead:false,captured:false,groggy:false,airborne:false,staggerRemaining:0,stamina:100,maxStamina:100,spendStamina:()=>true};
 const state={ready:true,failed:false,mapId:'great-plains',character:'warrior-plains'};
 // records: the wagons the map itself has placed (story.js hidePlacedWagon). ownWagon: the story's real one rolls (story.js carriage).
 const world={camera,scene,mapId:state.mapId,...records&&{authoredPlacements:{records}},cave:false,terrain:{heightAt:()=>0,place(){}},navigation:{obstacles:[],grids:new Map(),free:()=>true,findFree:p=>({x:p.x,z:p.z}),constrain(){},path:(from,to)=>[{x:to.x,z:to.z}]},v03Remaster:sky,chapterResidents:null};
 const foes=battle.foes=createFoes(battle);let raid=null,shell=null,director=null;const errors=[],sounds=[],marks=[];
 world.chapterResidents={raid:()=>raid??=createWaveRaid({world,battle,getPlayer:()=>hero,onDefeat:event=>story.defeat(event),loadEnemies:async()=>foes.module,loadBeasts:async()=>beasts?{createCorruptedBeastFactory:foes.module.createChapterEnemyFactory}:null,loadWild:async()=>({createWildBeastFactory:foes.module.createChapterEnemyFactory}),onError:(...a)=>errors.push(a)})};
 // local: the browser's own storage, for what no record holds (scene-skip.js).
 const api={root,save:{journey,touch(){},...local&&{local,edition:'moonforest-0.4'}},world,battle,input:{suspended:false,setSuspended(on){this.suspended=on;}},actions:{},toast(){},setMapMarkers(rows){marks.splice(0,marks.length,...rows);},placeProps:async()=>true,getPlayer:()=>hero,getController:()=>controller,getState:()=>state,playerModel:()=>({}),forwardYaw:()=>0,attackPower:()=>10,playerRadius:()=>.35,
  playSound(name){sounds.push(name);},settleQuest:()=>true,hasSettledQuest:()=>false,creditGold:()=>0,setScore(){},setQuiet(){},holdCombatMusic(){},cancelAttack(){},showHealNumber(){},
  travel:async character=>{go(MAPS[character]);return true;}};
 // Villagers: a place, and a model that settles (member: their own stand-in).
 const createVisual=(_scene,key,{id})=>{const v={id,key,position:null,disposed:false,height:1.75,settled:Promise.resolve(),place(x,y,z,yaw){v.position={x,y,z,yaw};},roam(){},talk(){},dispose(){v.disposed=true;},...member?.(id)};return v;};
 // The guide light: what it leads to is read off story.inspect().guide.
 const createGuide=()=>({visible:false,show(){this.visible=true;},hide(){this.visible=false;},dispose(){}});
 const story=createStory({api,doc:document,save:api.save,content,createVisual,createGuide,createMarkers:()=>({set(){},update(){},clear(){},dispose(){}})});
 let stage=null;const chat=createPartyChat({doc:document,host:root});
 let last=null;const played={get:()=>last,set:id=>{last=id;}};
 const party=createParty({api,doc:document,root,bodies:bodies.makeBody,magic:magicStub,strokes:async()=>null,sword:()=>null,fencer:async()=>null,played,onEvent:event=>stage?.heard(event)});
 // The wagon of the first road (story.js carriage), without its models: a point that rolls to its place.
 const wagon=content.PROPS.find(prop=>prop.asset==='covered-wagon'),carriage={at:{x:0,y:0,z:0,yaw:wagon.yaw,along:0},seat:{feet:[0,.94,1.34]},bed:1.01,back:1.05,on:false,rides:0,settled:async()=>{},
  get ready(){return world.mapId===wagon.map&&!!story.member('driver');},get driver(){return story.member('driver');},edge:()=>({x:-88,z:-12}),
  begin(from){this.on=true;this.rides++;this.roll(from,0,0);return true;},roll(along){const at=this.at;at.along=along;at.x=wagon.x-Math.sin(wagon.yaw)*along;at.z=wagon.z-Math.cos(wagon.yaw)*along;return at;},end(){this.on=false;}};
 director=createStageDirector({doc:document,api,party,carriage:()=>ownWagon?story.carriage:carriage,member:id=>id==='rika'?stage?.rival?.member??null:story.member(id),rehome:one=>story.rehome(one),others:()=>story.people,sound:name=>sounds.push('stage:'+name),sky:cue=>stage?.cueSky(cue)});
 stage=createChapterStage({api,story,party,director,chat,content,sound:name=>sounds.push(name),makeRival:()=>createPartyRival({api,doc:document,host:root,makeFencer:fencer,random:()=>.5}),...(makeTurn?{makeTurn:()=>makeTurn({api,party})}:{})});
 party.patients=list=>stage.tended(list);
 story.attach({fresh:key=>stage.summer.fresh(key),lines:id=>stage.lines(id),get summer(){return stage.summer;},stage:director,party,use:(npc,member)=>stage.use(npc,member),part:(event,how)=>stage.part(event,how),get leaving(){return stage.leaving;},rested:()=>stage.rested(),gone:npc=>stage.gone(npc),get turn(){return stage.turn;},get leading(){return stage.leading;},get toward(){return stage.toward;},catchDeath:()=>stage.catchDeath(),get behind(){return stage.behind;},get busy(){return stage.busy;},get speaking(){return stage.speaking;}});
 function go(map){state.mapId=world.mapId=map;state.character=CHARACTER[map];world.cave=map==='witch-cave';if(raid){raid.dispose();raid=null;}battle.encounters.length=0;}
 const quests=content.QUESTS;
 shell={document,window,scene,engine,content,story,party,director,stage,chat,battle,controller,hero,state,world,api,foes,bodies,sky,sounds,errors,marks,go,quests,
  get wagon(){return ownWagon?story.carriage:carriage;},
  get step(){return story.log.step();},get quest(){return story.log.quest();},key(){return this.quest?this.quest.id+'/'+this.step.id:'#end';},
  // One frame of the game, as boot.js runs it (story, chapter stage, party), and whatever was waiting.
  frame(dt=1/30){passTime(dt*1000);story.update(dt,state);stage.update(dt,state);party.update(dt,{playing:!story.sceneActive,blocked:story.dialogueOpen||api.input.suspended===true,ready:state.ready});raid?.update(dt);scene.onBeforeRenderObservable.notifyObservers(scene);},
  async frames(n,dt){for(let i=0;i<n;i++){this.frame(dt);await tick();}},
  async until(done,most=1500){for(let i=0;i<most;i++){if(done())return true;this.frame();await tick();}return !!done();},
  // A trip as the game makes it: the party and the stage leave with the model, the place's people come up behind the cover.
  trip(map){stage.leave();party.leave();go(map);stage.sync(map);void party.prepare();void story.arrive(map);},
  // Back to the title on this page and on with the record, as boot.js does it (no frame of the play in between).
  title(){stage.leave();party.set(null);story.stop();},
  resume(){story.start({fresh:false,key:questKey(2)});stage.sync();void party.prepare();},
  // Where the one who is not played stands, and how far from the one who is.
  ally(){const at=party.inspect().ally;return at&&{...at,gap:Math.hypot(at.x-hero.position.x,at.z-hero.position.z)};},
  click(selector){document.querySelector(selector)?.dispatchEvent(new window.Event('click',{bubbles:true,cancelable:true}));},
  press(code){document.dispatchEvent(Object.assign(new window.Event('keydown',{bubbles:true,cancelable:true}),{code}));},
  dispose(){try{stage.dispose();party.dispose();story.dispose();}finally{scene.dispose();engine.dispose();}}};
 if(at){const [q,s]=at.split('/'),quest=quests.findIndex(row=>row.id===q);journey.setItem(questKey(2),JSON.stringify({v:2,id:q,quest,at:s,step:quests[quest].steps.findIndex(row=>row.id===s),count:0,done:[]}));}
 // Before the story runs the record's place is taken, as after a load.
 const first=at?quests.find(row=>row.id===at.split('/')[0]).steps.find(row=>row.id===at.split('/')[1]):quests[0].steps[0];
 if(first.map&&(first.type!=='reach'||first.at))go(first.map);
 story.start({fresh:!at,key:questKey(2)});stage.sync();
 return shell;
}

// ----- a player: does what the step asks, with the game's own keys and buttons -----
// onLine(line, index, id): each line as it stands on screen, the picture behind it settled (a promise is waited for). Returns whether the step is over.
export async function play(g,step=g.step,{onLine=null}={}){
 const over=()=>g.step!==step,DIALOGUES=g.content.DIALOGUES;
 async function read(id){
  const lines=DIALOGUES[id];let index=-1,last=null;
  for(let i=0;i<400&&g.story.dialogueOpen;i++){
   /* a picture without a word before the line */await g.until(()=>!g.document.querySelector('.v03-dialogue').classList.contains('is-away'),300);
   if(g.document.querySelector('.v03-dialogue-choices')?.hidden===false){await g.frames(12);g.click('.v03-dialogue-choice');await g.frames(2);continue;}
   const text=g.document.querySelector('.v03-dialogue-text').textContent;if(text!==last||lines[index+1]?.text===text){last=text;index++;}
   /* out of the dark into a picture: until it is up */const next=lines[index]?.cue?.set;await g.until(()=>next&&g.content.PARTY?!g.director.covered&&g.director.set===next:!g.director.covered||g.director.night,400);const read=onLine?.(lines[index],index,id);/* who reads slowly is waited for, and only one clock runs */if(read?.then)await read;g.click('.v03-dialogue-next');await g.frames(1);
  }
 }
 const stand=at=>{g.hero.position.x=at.x;g.hero.position.z=at.z;};
 if(step.map&&step.map!==g.state.mapId&&!step.carry&&(step.type!=='reach'||step.at))g.go(step.map);
 if(step.type==='scene'){if(step.at){stand(step.at);await g.until(()=>g.story.dialogueOpen||over(),90);if(!g.story.dialogueOpen&&!over())stand(step.at); /* set down first, behind the fade */}await g.until(()=>g.story.dialogueOpen||over());await read(step.scene);await g.until(over,200);}
 else if(step.type==='reach'){await g.frames(2); /* set down where the step begins first (E30, the run) */if(step.at)stand({x:step.at.x,z:step.at.z+3});else g.go(step.map);await g.until(over,200);}
 else if(step.type==='talk')for(const id of step.targets){
  if(over())break;if(g.story.log.snapshot().done.includes(id))continue;const npc=g.content.NPCS.find(row=>row.id===id);if(npc.map!==g.state.mapId)g.go(npc.map);
  await g.until(()=>!g.director.active&&!g.director.covered&&g.story.castVisual(id));const at=g.story.castVisual(id)?.position;if(!at)return false;
  stand(at);await g.frames(3);g.click('.v03-prompt');await g.frames(1);const told=step.dialogues[id];/* a talk with a set of its own opens as a scene does, behind the dark */if(told&&g.content.DIALOGUES[told]?.[0]?.cue?.set)await g.until(()=>g.story.dialogueOpen||over());if(told)await read(told);await g.until(()=>over()||g.story.log.snapshot().done.includes(id),300);
 }
 else if(step.type==='defeat'){stand({x:step.at.x,z:step.at.z-2});for(let i=0;i<200&&!over();i++){if(i===20)stand({x:step.at.x,z:step.at.z-2});await g.frames(15);g.foes.fell();}}
 // Nothing is pressed: his body calls by itself.
 else if(step.type==='numb'){stand({x:step.at.x,z:step.at.z-2});await g.until(over,1800);}
 // Told by the boss of chapter 1 (makeTurn); here it is not on hand, and the story goes on.
 else if(step.type==='turn'){await g.until(over,900);}
 // Nor is the bout fought: it ends in its own time.
 else if(step.type==='duel'){if(step.at)stand(step.at);await g.until(over,6000);}
 else if(step.beat){await g.until(()=>g.director.waiting||over());onLine?.(null,-1,step.id);g.click('.v04-beat');await g.until(over,400);}
 else if(step.type==='tend'){for(let i=0;i<60&&!over();i++){await g.frames(15);if(step.at)stand(step.at); /* a step may set her down first, behind the fade */g.party.heal();}}
 else if(step.type==='swap')for(let i=0;i<60&&!over();i++){await g.frames(15);g.press('Tab');}
 return over();
}
