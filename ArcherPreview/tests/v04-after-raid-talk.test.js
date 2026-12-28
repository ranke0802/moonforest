// User, 2026-12-28: "마을 방어전 후 제프리에게 대화 걸리지 않음. 한참 지나서야 대화됨." The villagers of the line kept their places for sixteen
// seconds after a stage, and nobody of the line could be spoken to. The real story, errand and militia; the raid itself and the bodies are stand-ins.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {createStory} from '../src/v03/story.js';
import {setTypewriterEnabled} from '../src/v03/typewriter.js';
import {CALLS,GATE,RACK} from '../src/v03/data/militia.js';
import {WEAPONS} from '../src/v03/militia/militia-arms.js';
import {createMilitia} from '../src/v03/militia/militia.js';
import * as chapter1 from '../src/v03/data/chapter1.js';
setTypewriterEnabled(false);
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>{m.set(k,String(v));},removeItem:k=>{m.delete(k);}};},rest=async()=>{for(let i=0;i<6;i++)await new Promise(resolve=>setImmediate(resolve));};
const FRAME=1/30;

function village(t,{hurt=[]}={}){
 const {document,window}=parseHTML('<!doctype html><html><body><main id="app"></main></body></html>'),player={position:{x:0,y:0,z:47},rotation:{y:0}};
 const battle={encounters:[],playerHp:100,playerMaxHp:100,get combatCount(){return raid.fighting?3:0;}};
 const raid={disposed:false,fighting:false,begun:0,get left(){return this.fighting?3:0;},get done(){return this.begun===2;},get running(){return this.begun===1;},begin(){this.begun=1;return true;},go(){this.fighting=true;return true;},end(){this.begun=0;},stop(){this.begun=0;this.fighting=false;}};
 // A body as cast-models.js has it, as far as the militia and the story ask: it stands, walks straight on, is driven, or has a layer over its clip.
 const createVisual=(_scene,key)=>{const at={x:0,z:0};let driven=null,walk=null;return {key,height:1.75,yaw:0,talks:false,place(x,y,z,yaw){at.x=x;at.z=z;this.yaw=yaw??0;walk=null;},get position(){return driven??at;},
  drive(d){if(driven===d)return;if(!d&&driven){at.x=driven.x;at.z=driven.z;}driven=d??null;walk=null;},get driven(){return !!driven;},layer(fn){this.fn=fn;},get layered(){return !!this.fn;},slow(){},roam(){},stand(){},people(){},
  walkTo(x,z,{speed=1}={}){walk={x,z,speed};},get walking(){return !!walk;},talk(on){this.talks=on;},step(dt){if(!walk||driven)return;const dx=walk.x-at.x,dz=walk.z-at.z,d=Math.hypot(dx,dz),k=Math.min(1,walk.speed*dt/(d||1));at.x+=dx*k;at.z+=dz*k;if(k===1)walk=null;},dispose(){}};};
 const world={scene:{isDisposed:false,getTransformNodeByName:()=>null},mapId:'village',terrain:{heightAt:()=>0},navigation:{free:()=>true},v03Remaster:{hour:12},chapterResidents:{raid:()=>raid,gate:null}};
 const api={world,battle,input:{setSuspended(){}},getPlayer:()=>player,getController:()=>null,setMapMarkers(){},random:()=>.5,attackPower:()=>20},save={journey:memory(),touch(){}};
 const story=createStory({api,doc:document,save,createVisual,content:{...chapter1,QUESTS:[{id:'Q',title:'Q',steps:[{id:'x',type:'talk',text:'x',targets:['nobody']}]}],ERRANDS:chapter1.ERRANDS.filter(row=>row.id==='W01').map(row=>({...row,after:undefined}))}});
 const weapons=new Map(Object.entries(WEAPONS).map(([id,spec])=>[id,{id,spec,where:RACK.slots.includes(id)?'rack':null,put(name){this.where=name;},step(){}}])),arms={ready:Promise.resolve(true),weapons,get:id=>weapons.get(id),store(id){weapons.get(id).where='rack';},rope:null,dispose(){}};
 const militia=createMilitia({api,story,content:chapter1,storage:()=>save.journey,random:()=>.5,makeArms:()=>arms,drill:()=>Promise.resolve({strokes:{clips:{}}})});
 story.attach({fighting:member=>militia.fighting(member),heed:member=>militia.heed?.(member),sore:member=>militia.sore(member),fresh(){}});
 t.after(()=>{militia.dispose();story.dispose();});story.start();
 for(const id of hurt)militia.wounds.hurt(id);
 const g={story,militia,raid,player,document,member:id=>story.people.find(one=>one.npc.id===id),get near(){return story.inspect().near;},
  // The arms want a scene that can make things, the story's scenery is not wanted here.
  async arm(){world.scene.getUniqueId=()=>1;await militia.prepare('village');delete world.scene.getUniqueId;},
  frame(){story.update(FRAME,{ready:true,mapId:'village',character:'warrior-v3'});militia.update(FRAME,{ready:true,mapId:'village'});for(const one of story.people)one.visual.step?.(FRAME);},
  async run(seconds){for(let i=0;i<Math.round(seconds/FRAME);i++)g.frame();await rest();},
  // Up to somebody, a step before him, looking at him.
  goTo(id){const p=g.member(id).visual.position;player.position.x=p.x;player.position.z=p.z-1.3;player.rotation.y=0;},
  async speak(){document.querySelector('.v03-prompt').dispatchEvent(new window.Event('click',{bubbles:true}));await rest();assert.ok(story.dialogueOpen,'a talk is open');for(let i=0;i<40&&story.dialogueOpen;i++){document.querySelector('.v03-dialogue-next').dispatchEvent(new window.Event('click',{bubbles:true}));await rest();}await rest();},
  // The stage is held: the last raider falls.
  async win(){raid.fighting=false;raid.begun=2;g.frame();await rest();}};
 return g;
}
// Seconds from now until the button is there for him, and Infinity.
async function wait(g,id,most=20){for(let left=0;left<=most;left+=.1){g.goTo(id);await g.run(.1);if(g.near===id)return left;}return Infinity;}

test('he can be spoken to as soon as a stage is over, on every one of the ten; so can everybody who came to the line',async t=>{
 const g=village(t);await g.arm();await g.run(.3);
 g.goTo('youth');await g.run(.1);assert.equal(g.near,'youth');await g.speak();assert.equal(g.story.waves.phase,'fight');
 for(let stage=1;stage<=10;stage++){
  await g.run(9);assert.deepEqual(g.militia.line.map(f=>f.id).sort(),[...CALLS.W01.who].sort(),'stage '+stage+': all of them hold the line');
  assert.ok(g.member('youth').visual.position.z>GATE.z,'he is before the gate');g.goTo('youth');await g.run(.1);assert.equal(g.near,null,'in the fight nobody is spoken to');
  await g.win();
  for(const id of CALLS.W01.who){const seconds=await wait(g,id);assert.ok(seconds<.3,`stage ${stage}, ${id}: ${seconds} s`);}
  g.goTo('youth');await g.run(.1);await g.speak();
  if(stage===10)break;
  // The thanks, then the word that sends the next ones: at once, he has not gone away meanwhile.
  assert.equal(g.story.waves.phase,null);const from={...g.member('youth').visual.position},again=await wait(g,'youth');assert.ok(again<.3,'stage '+stage+': again after '+again+' s');
  assert.ok(Math.hypot(g.member('youth').visual.position.x-from.x,g.member('youth').visual.position.z-from.z)<.4,'he stays where she speaks to him');
  await g.speak();assert.equal(g.story.waves.phase,'fight','stage '+(stage+1));
 }
});
test('he who went down in it answers at the gate too, and does not leave for his cot before the last stage is told',async t=>{
 const g=village(t);await g.arm();await g.run(.3);g.goTo('youth');await g.run(.1);await g.speak();await g.run(9);
 const f=g.militia.line.find(row=>row.id==='youth');f.hp=0;f.mode='down';await g.win();assert.ok(g.militia.hurt('youth'));
 const at=await wait(g,'youth');assert.ok(at<.3,at+' s');await g.speak();await g.run(30);
 const p=g.member('youth').visual.position;assert.ok(Math.hypot(p.x+2.4,p.z-51.5)<.7,'at his post inside the gate: '+p.x.toFixed(1)+', '+p.z.toFixed(1));
 assert.ok(await wait(g,'youth')<.3);await g.speak();assert.equal(g.story.waves.phase,'fight');
});
test('six stand together after it: the button is for him the errand waits on, not for whoever is a hand nearer',async t=>{
 const g=village(t);await g.arm();await g.run(.3);g.goTo('youth');await g.run(.1);await g.speak();await g.run(9);await g.win();await g.run(.2);
 const youth=g.member('youth').visual.position,guard=g.militia.line.find(row=>row.id==='guard-2');guard.x=youth.x+.7;guard.z=youth.z-.1;
 g.player.position.x=youth.x+.3;g.player.position.z=youth.z-1.4;g.player.rotation.y=0;g.frame();assert.equal(g.near,'youth');
});
