// What the story asks ten times a second in calm play instead of in every picture (story.js ASKS, a trial: ?fast-asks=1): the same answers, a tenth of a second later at most, and in the very next
// picture when something has happened; what moves in the picture moves in every picture as before. Then chapter 1 whole, played twice through the real boot: the same quests, lines and purse.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {QUESTS,ERRANDS,NPCS,DIALOGUES,REUNIONS,TIPS,ROUTES,LESSONS} from '../src/v03/data/chapter1.js';
import {createStory} from '../src/v03/story.js';
import {setTypewriterEnabled} from '../src/v03/typewriter.js';
import {setPack} from '../src/v03/i18n.js';
import {fastOn,setFast} from '../src/fast-switch.js';
import ko from '../src/v03/locales/ko.js';

const memory=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};};
const dice=(seed=11)=>()=>(seed=(seed*16807)%2147483647)/2147483647;
const EVERY=.1,TALKS=(()=>{for(const q of QUESTS)for(const s of q.steps)if(q.id!=='M00'&&q.id!=='M01'&&s.type==='talk'&&(s.map??'village')==='village')return {quest:q.id,step:s.id};})();
function page(on,questId,stepId,map){
 setTypewriterEnabled(false);setPack('ko',ko);setFast('asks',on);
 const {document,window}=parseHTML('<html><body><main id="app"></main></body></html>'),journey=memory(),player={position:{x:0,y:0,z:0},rotation:{x:0,y:0,z:0}},people=[],marks=new Map();
 let clock=0;Object.defineProperty(window,'performance',{value:{now:()=>clock},configurable:true});
 const quest=QUESTS.findIndex(q=>q.id===questId),step=QUESTS[quest].steps.findIndex(s=>s.id===stepId);
 journey.setItem('v03-story-v1',JSON.stringify({v:2,id:questId,quest,step,count:0,done:[]}));journey.setItem('v03-greeted-v1',JSON.stringify(NPCS.map(n=>n.id)));
 // The way: straight ahead, as a list of points (the guide light follows it).
 const world={scene:{isDisposed:false},mapId:map,terrain:{heightAt:(x,z)=>.02*x+.01*z},navigation:{free:()=>true,path:(a,b)=>[{x:(a.x+b.x)/2,z:(a.z+b.z)/2},{x:b.x,z:b.z}]},camera:null};
 const api={world,battle:{encounters:[],combatCount:0,combat:{hp:500,maxHp:500}},input:{setSuspended(){}},getPlayer:()=>player,getController:()=>null,creditGold:(_s,n)=>n,addPotions:n=>n,grantArmor:()=>true,itemCount:()=>0,toast(){},rest(){}};
 const guide={at:null,show(x,y,z){this.at=[x,y,z];},hide(){this.at=null;},dispose(){}};
 const story=createStory({api,doc:document,save:{journey,touch:()=>true},content:{QUESTS,ERRANDS,NPCS,DIALOGUES,REUNIONS,TIPS,ROUTES,LESSONS},createMarkers:()=>({set(id,glyph,x,y,z){if(glyph)marks.set(id,[glyph,x,y,z]);else marks.delete(id);},update(){},clear(){marks.clear();},dispose(){}}),
  createVisual:(_scene,key,{id})=>{const v={id,key,home:null,position:null,disposed:false,place(x,y,z){this.position={x,y,z};this.home={x,z};},dispose(){this.disposed=true;}};people.push(v);return v;},createGuide:()=>guide});
 story.start();
 const pageState={ready:true,mapId:map,character:'x'};
 return {story,world,player,guide,marks,people,api,document,window,
  frame(dt){clock+=dt*1000;for(const v of people)if(v.home&&/farmer|smith|innkeeper/.test(v.id)){v.position.x=v.home.x+Math.sin(clock/1500)*2;v.position.z=v.home.z+Math.cos(clock/1500)*2;}story.update(dt,pageState);},
  look(){const s=story.inspect(),prompt=document.querySelector('.v03-prompt');return {near:s.near,quest:s.quest+'/'+s.step,goal:s.guide,prompt:prompt&&!prompt.hidden?prompt.getAttribute('aria-label')??'':'',tip:s.tip,dialogue:s.dialogue,marks:[...marks].map(([id,m])=>id+m[0]).sort().join(' '),light:guide.at?guide.at.join(' '):'',where:[...marks].filter(([id])=>/farmer|smith|innkeeper/.test(id)).map(([,m])=>m.slice(1).join(' ')).join('|')};}};
}
// One walk, the same steps of the same length and the same uneven pictures, once with every question in every picture and once by the tenth.
function walk({quest,step,map,speed,seconds,events=()=>{},seed=5}){
 const pages=[page(false,quest,step,map),page(true,quest,step,map)],rows=[[],[]],times=[],spots=NPCS.filter(n=>n.map===map&&!n.clue).map(n=>({x:n.x,z:n.z})).sort((a,b)=>a.x+a.z*.7-b.x-b.z*.7);
 const roll=dice(seed),had={...setFast.counts.asks};let t=0,at=0,x=spots[0].x-6,z=spots[0].z-6;
 while(t<seconds){
  const dt=.008+roll()*.03;t+=dt;times.push(t);const goal=spots[at%spots.length],dx=goal.x+1.2-x,dz=goal.z+.6-z,far=Math.hypot(dx,dz),go=Math.min(far,speed*dt);if(far<.3)at++;else{x+=dx/far*go;z+=dz/far*go;}
  for(const [i,p] of pages.entries()){setFast('asks',i===1);p.player.position.x=x;p.player.position.z=z;p.player.rotation.y=Math.atan2(dx,dz);events(p,times.length,t);p.frame(dt);rows[i].push(p.look());}
 }
 for(const p of pages)p.story.dispose();const n=setFast.counts.asks;
 return {off:rows[0],on:rows[1],times,rest:n.rest-had.rest,every:n.every-had.every-rows[0].length};
}
// Every answer of the second walk is one the first gave within the last tenth of a second (and the picture in which that tenth ran out).
function late({off,on,times},keys,within=EVERY){
 let most=0,changes=0;
 for(let i=0;i<on.length;i++)for(const key of keys){
  if(i&&off[i][key]!==off[i-1][key])changes++;
  if(on[i][key]===off[i][key])continue;let k=i;while(k>=0&&times[i]-times[k]<within+.045&&off[k][key]!==on[i][key])k--;
  assert.ok(k>=0&&off[k][key]===on[i][key],`${key} in picture ${i}: ${JSON.stringify(on[i][key])}, not ${JSON.stringify(off[i][key])} nor what it was within ${within} s`);most=Math.max(most,times[i]-times[k+1]);
 }
 return {most,changes};
}
for(const [name,o] of Object.entries({
 'the village on foot':{...TALKS,map:'village',speed:4.4,seconds:60},
 'the village at a gallop':{...TALKS,map:'village',speed:12,seconds:40,seed:8,least:1},
 'past Jeffrey at the gate, who calls to her':{quest:'M01',step:'jeffrey',map:'village',speed:6,seconds:30,seed:9,least:.2},
 'the plains on foot':{quest:'M03',step:'hunt',map:'great-plains',speed:5.2,seconds:60},
}))test('the same answers a tenth of a second later at most, and what moves is the same in every picture: '+name,()=>{
 const w=walk(o),{most,changes}=late(w,['near','quest','goal','prompt','dialogue','marks']);
 // Cards come one after the other, each with a clock of its own: the second is later by what the first was.
 late(w,['tip'],.4);
 assert.ok(changes>(o.map==='village'?12:1),'something was asked: '+changes);assert.ok(w.rest>w.every*(o.least??2.5),'at rest '+w.rest+' of '+(w.rest+w.every));assert.ok(most<=EVERY+1e-9,'late by '+most.toFixed(3)+' s');
 let same=0,all=0;for(let i=0;i<w.on.length;i++){if(w.on[i].goal!==w.off[i].goal)continue;all++;if(w.on[i].light===w.off[i].light)same++;}
 assert.ok(all>w.on.length*.9);assert.equal(same,all,'the guide light');for(let i=0;i<w.on.length;i++)if(w.on[i].marks===w.off[i].marks)assert.equal(w.on[i].where,w.off[i].where,'the mark over somebody who walks');
});
test('what happens is answered in the very next picture: a defeat, a fight, another map, a talk',()=>{
 for(const act of [p=>p.story.defeat({kind:'gray-wolf',actorDefinitionId:'gray-wolf.r1'}),p=>{p.api.battle.combatCount=1;},p=>{p.api.battle.combatCount=0;}]){
  const w=walk({quest:'M03',step:'hunt',map:'great-plains',speed:0,seconds:4,events:(p,n)=>{if(n===97)act(p);}});
  for(let i=0;i<w.on.length;i++)assert.deepEqual(w.on[i],w.off[i],'picture '+i);
 }
});
test('a key looks again first: E reaches who has come near since the last asking, with the switch on as with it off',()=>{
 for(const on of [false,true]){
  const p=page(on,TALKS.quest,TALKS.step,'village'),npc=NPCS.find(n=>n.map==='village'&&n.id==='smith');
  p.player.position.x=npc.x+4;p.player.position.z=npc.z;for(let i=0;i<30;i++)p.frame(1/60);assert.equal(p.look().near,null);
  // 1.4 m in pieces of under half a metre, all within a tenth of a second
  for(let i=1;i<=3;i++){p.player.position.x=npc.x+4-i*.45;p.frame(1/60);}p.player.position.x=npc.x+2.4;
  p.document.dispatchEvent(Object.assign(new p.window.Event('keydown',{bubbles:true,cancelable:true}),{code:'KeyE'}));p.frame(1/60);
  if(on)assert.equal(p.look().dialogue,true,'the talk is open');p.story.dispose();
 }
});
test('calm play asks once in six pictures; not in the first fight, not in the cave, not in a fight',()=>{
 const share=(quest,step,map,fight=false)=>{const p=page(true,quest,step,map),n=setFast.counts.asks;p.api.battle.combatCount=fight?1:0;for(let i=0;i<40;i++)p.frame(1/60);const every=n.every,rest=n.rest;for(let i=0;i<120;i++)p.frame(1/60);p.story.dispose();return (n.every-every)/(n.every-every+n.rest-rest);};
 assert.ok(share(TALKS.quest,TALKS.step,'village')<=.21,'the village '+share(TALKS.quest,TALKS.step,'village'));assert.ok(share('M03','hunt','great-plains')<=.21,'the plains');
 assert.equal(share('M00','fight','great-plains'),1);assert.equal(share('M08','saint','witch-cave'),1);assert.equal(share('M03','hunt','great-plains',true),1);
});
test('it is a trial: off, and only its own word turns it on',()=>{
 const n=setFast.counts.asks,p=page(false,TALKS.quest,TALKS.step,'village'),rests=()=>{const had=n.rest;for(let i=0;i<60;i++)p.frame(1/60);return n.rest-had;};
 assert.equal(fastOn('asks'),false);setFast('*',true);assert.equal(rests(),0);setFast('asks',true);assert.ok(rests()>30);setFast('*',false);assert.equal(rests(),0);setFast('*',true);assert.equal(rests(),0);p.story.dispose();
});
