// User, 2026-12-28: "리카가 발탄과 대화할 때 뒤에 있는 꼬마가 검술 수련 하다 말고 멈춤. 고양이도 멈춤. 그냥 자연스럽게 하던 행동 하게 해줘."
// The village goes on while two talk; nobody walks between them or before the lens (talk-room.js). Real story, map, walk and animals; the bodies are stand-ins.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {parseHTML} from 'linkedom';
import {QUESTS,ERRANDS,NPCS,DIALOGUES,REUNIONS,TIPS,ROUTES} from '../src/v03/data/chapter1.js';
import {createStory} from '../src/v03/story.js';import {createCastVisuals} from '../src/v03/cast-models.js';import {createVillagePets,VILLAGE_PETS} from '../src/v03/village-pets.js';import {createChapterResidentVisits} from '../src/v03/chapter-resident-visits.js';import {createTalkRoom} from '../src/v03/talk-room.js';
import {mapNavigation} from '../src/world.js';import {villagePlacements} from '../src/fixed-layouts.js';import {setWorldCharacter} from '../src/world-limits.js';import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import {setTypewriterEnabled} from '../src/v03/typewriter.js';import {setPack} from '../src/v03/i18n.js';import ko from '../src/v03/locales/ko.js';
setWorldCharacter('warrior-v3');setTypewriterEnabled(false);setPack('ko',ko);
const nav=mapNavigation({village:true,gameplayV03:true,placements:settlementPlacements('village',villagePlacements())}),flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),FRAME=1/30;
const settle=async(n=4)=>{for(let i=0;i<n;i++)await new Promise(resolve=>setTimeout(resolve,0));},memory=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};};
const beside=(p,a,b)=>{const vx=b.x-a.x,vz=b.z-a.z,k=Math.max(0,Math.min(1,((p.x-a.x)*vx+(p.z-a.z)*vz)/(vx*vx+vz*vz||1)));return Math.hypot(a.x+vx*k-p.x,a.z+vz*k-p.z);};
const talkStep=id=>{for(const q of QUESTS){const i=q.steps.findIndex(s=>s.type==='talk'&&s.targets.length===1&&s.targets[0]===id&&(!s.map||s.map==='village')&&!s.gather);if(i>=0)return {quest:QUESTS.indexOf(q),id:q.id,step:i};}return null;};
const WALKERS=new Set(['innkeeper','chief','herbalist','elder']);
let seed=11;const random=()=>(seed=(seed*16807)%2147483647)/2147483647;

async function village(t,id){
 globalThis.moonforestResidentHeads=false;const chance=Math.random;Math.random=random;t.after(()=>{delete globalThis.moonforestResidentHeads;Math.random=chance;});
 const {document,window}=parseHTML('<html><body><main id="app"></main></body></html>'),journey=memory(),player={position:{x:0,y:0,z:30},rotation:{y:0}},from=talkStep(id);let clock=0;
 journey.setItem('v03-story-v1',JSON.stringify({v:2,id:from.id,quest:from.quest,step:from.step,count:0,done:[]}));journey.setItem('v03-greeted-v1',JSON.stringify(NPCS.map(n=>n.id)));
 const observers=[],scene={isDisposed:false,metadata:{v03Remaster:{rainIntensity:0}},onBeforeRenderObservable:{add(fn){observers.push(fn);return fn;},remove(){}}},camera={alpha:-1.2,beta:1.1,radius:7,lowerRadiusLimit:3,upperRadiusLimit:20,upperBetaLimit:1.5,minZ:.1,position:{x:0,y:3,z:0},get globalPosition(){return this.position;}};
 const world={scene,mapId:'village',terrain:{heightAt:()=>0},navigation:nav,camera,v03:null},input={suspended:false,setSuspended(on){this.suspended=!!on;}};
 const records=new Map(),node=()=>({position:{copyFromFloats(){}},rotationQuaternion:{copyFromFloats(){}},computeWorldMatrix(){}});
 const npcs={async add(_id,{instanceId}){records.set(instanceId,{ready:true,entry:{geometry:{clipDurations:{Idle_Stand:9,Casual_Walk:4.2,Listening_Gesture:3}}},encounter:{actor:node(),asset:{transformNodes:[],meshes:[]}},sampler:{sample(){}}});},get:key=>records.get(key),setTransform(){},remove(){},setPosition(){}};
 const real=createCastVisuals({getWorld:()=>world,loadRuntime:()=>npcs,now:()=>clock}),visuals=new Map(),create=(s,key,options)=>{
  const v=WALKERS.has(options.id)?real(s,key,options):{key,position:null,walking:false,place(x,_y,z,yaw){this.position={x,z};this.yaw=yaw;},stand(){},talk(on){this.talks=on;},people(){},roam(){},walkTo(){},dispose(){}};visuals.set(options.id,v);return v;};
 const api={world,battle:{encounters:[],combatCount:0},input,getPlayer:()=>player,getController:()=>null,creditGold:(_s,n)=>n,addPotions:n=>n,grantArmor:()=>true,toast(){},rest(){},setMapMarkers(){}};
 const story=createStory({api,doc:document,save:{journey,touch:()=>true},content:{QUESTS,ERRANDS,NPCS,DIALOGUES,REUNIONS,TIPS,ROUTES},createGuide:()=>({show(){},hide(){},dispose(){}}),createMarkers:()=>({set(){},clear(){},update(){},dispose(){}}),createVisual:create});
 world.v03={story,playing:true};story.start();
 const animals=new Map(VILLAGE_PETS.map(p=>[p.id,{walks:0,last:null}])),visits=createChapterResidentVisits({world,getPlayer:()=>player,battle:api.battle,loadVillage:async()=>({createVillagePets:w=>createVillagePets(w,{models:Object.fromEntries(VILLAGE_PETS.map(p=>[p.id,p.id])),view:{prepare(){},hidden:()=>false},
  load:async(_s,_u,name)=>({pose(x,_y,z,yaw,walking){const one=animals.get(name);one.last={x,z,yaw,walking};if(walking)one.walks++;},dispose(){}})})})});
 t.after(()=>{visits.dispose();story.dispose();});
 const g={story,world,input,player,camera,document,animals,visuals,visits,told:false,async run(seconds,check=null){
  for(let i=0;i<Math.round(seconds/FRAME);i++){
   clock+=FRAME*1000;story.update(FRAME,{ready:true,mapId:'village',character:'warrior-v3'});for(const fn of [...observers])fn();
   // The line of main.js that this is about.
   const away=!!story.sceneActive;visits.update(FRAME,true,away||g.input.suspended&&story.chatting!==true,!away);check?.();if(i%30===0)await settle(1);
  }},
  async speak(){const p=visuals.get(id).position;Object.assign(player.position,{x:p.x+1.1,z:p.z-1.2});await g.run(.2);assert.equal(story.inspect().near,id);document.querySelector('.v03-prompt').click();await settle();assert.ok(story.dialogueOpen);}};
 // Past all four of the animals once: they come as she comes near.
 Object.assign(player.position,{x:0,z:5});await g.run(6);return g;
}

test('the line of main.js asks for what these tests ask for',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.match(main,/away\|\|input\?\.suspended&&story\?\.chatting!==true,!away\)/);assert.doesNotMatch(main,/sceneActive\|\|input\?\.suspended/);
});
for(const id of ['foster-father','chief'])test(`she speaks with ${id}: the animals and the people of the village go on, and nobody comes between the two or before the lens`,async t=>{
 const g=await village(t,id);await g.run(20);
 // The animals are about her place: they are drawn and move there.
 for(const one of g.animals.values()){assert.ok(one.last);one.walks=0;}
 await g.speak();const film=g.story.nearPicture,him=g.visuals.get(id).position,at={x:him.x,z:him.z},her={x:g.player.position.x,z:g.player.position.z};assert.ok(film,'the talk has its own picture');
 const focus=g.story.cameraFocus,camera=g.camera,eye={x:focus.x+Math.cos(camera.alpha)*Math.sin(camera.beta)*camera.radius,z:focus.z+Math.sin(camera.alpha)*Math.sin(camera.beta)*camera.radius};
 const started=new Map(),everybody=()=>[...[...g.animals].map(([name,one])=>[name,one.last,.36]),...[...g.visuals].filter(([name])=>WALKERS.has(name)&&name!==id).map(([name,v])=>[name,v.position,.55])];
 for(const [name,p,room] of everybody())started.set(name,Math.min(room,beside(p,her,at),beside(p,eye,at)));
 let moved=new Map();await g.run(240,()=>{for(const [name,p] of everybody()){const was=moved.get(name)??{x:p.x,z:p.z,way:0};was.way+=Math.hypot(p.x-was.x,p.z-was.z);was.x=p.x;was.z=p.z;moved.set(name,was);
  assert.ok(beside(p,her,at)>=started.get(name)-.03,name+' between them');assert.ok(beside(p,eye,at)>=started.get(name)-.03,name+' before the lens');}});
 assert.ok(g.story.dialogueOpen);const near=[...g.animals.values()].filter(one=>flat(one.last,her)<20);assert.ok(near.length>=2);for(const one of near)assert.ok(one.walks>60,'an animal goes on: '+one.walks);
 const people=[...moved].filter(([name,row])=>WALKERS.has(name)&&row.way>1);assert.ok(people.length>=2,'people go on: '+people.length);assert.ok(flat(g.visuals.get(id).position,at)<.01,'he stays with her');
});
test('nobody else looks round at her while she speaks with one of them; before and after they do',async t=>{
 const g=await village(t,'chief');await g.speak();const room=createTalkRoom();assert.equal(room.on,false);
 // The innkeeper, set down two metres from her: she has her own things to do.
 const inn=g.visuals.get('innkeeper'),spot={x:g.player.position.x+2.2,z:g.player.position.z-.6},toHer=()=>Math.abs(Math.atan2(Math.sin(inn.yaw-Math.atan2(g.player.position.x-inn.position.x,g.player.position.z-inn.position.z)),Math.cos(inn.yaw-Math.atan2(g.player.position.x-inn.position.x,g.player.position.z-inn.position.z))));
 inn.place(spot.x,0,spot.z,Math.atan2(spot.x-g.player.position.x,spot.z-g.player.position.z));await g.run(1.5);assert.ok(toHer()>2,'her back is still turned');
 for(let i=0;i<60&&g.story.dialogueOpen;i++){g.document.querySelector('.v03-dialogue-next').click();await settle(1);}assert.equal(g.story.chatting,false);
 inn.place(spot.x,0,spot.z,Math.atan2(spot.x-g.player.position.x,spot.z-g.player.position.z));await g.run(4);assert.ok(toHer()<.9,'now she looks: '+toHer().toFixed(2));
});
test('under a told picture the animals stay where they are, awake; what else lives here waits',async t=>{
 const g=await village(t,'chief');await g.run(12);g.input.suspended=true;Object.defineProperty(g.story,'chatting',{value:false});await g.run(.3);for(const one of g.animals.values())one.walks=0;const was=[...g.animals.values()].map(one=>({...one.last}));await g.run(20);
 [...g.animals.values()].forEach((one,i)=>{assert.equal(one.walks,0);assert.equal(one.last.walking,false,'it does not walk on the spot');assert.ok(flat(one.last,was[i])<.02);});
});
test('the room: the lines of a picture, circles along them, nothing made anew',()=>{
 const room=createTalkRoom(),film={me:{x:0,z:0},partner:{x:0,z:1.6},them:{x:.5,z:-.3},her:{x:.5,z:1.9},both:{x:3,z:.8},over:null,at:undefined,guest:null},list=[];
 room.set({x:0,z:0},{x:0,z:1.6},film,null);assert.ok(room.on&&room.crosses(0,.8)&&room.crosses(2.4,.8)&&!room.crosses(-1,.8)&&!room.crosses(4,.8));
 const n=room.circles(list,2);assert.ok(n>8&&n<=22);assert.equal(list.length,n*3);assert.ok(list.slice(6).every(Number.isFinite));
 room.set({x:0,z:0},null,null,{x:0,z:-5});assert.ok(room.crosses(0,-3)&&!room.crosses(2,-3));room.clear();assert.ok(!room.on&&!room.crosses(0,0)&&room.circles(list,4)===4);
});
