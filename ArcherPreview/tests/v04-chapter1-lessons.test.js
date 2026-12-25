// Chapter 1 teaches by doing, as chapter 2 does (user 2026-12-25): what its small cards used to say is one line under him and the ring
// on the real button until it is done; not done it goes, and comes once more. The first fight keeps its own order. party/party-lessons.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {createStory} from '../src/v03/story.js';
import {createCombatFeel} from '../src/v03/combat-feel.js';
import * as chapter1 from '../src/v03/data/chapter1.js';
import {createPartyLessons,LESSON} from '../src/v03/party/party-lessons.js';
import {setTypewriterEnabled} from '../src/v03/typewriter.js';
import {LANGUAGES,cloneChapter,localizeChapter,setPack} from '../src/v03/i18n.js';
import {HUD_SELECTORS} from '../src/v03/hud-occupancy.js';
import {BASICS,questKey,tipsOf} from '../src/v03/chapter-progress.js';
import {createChapter2,useFrameClock} from './helpers/chapter2-fixture.js';
import ko from '../src/v03/locales/ko.js';

setTypewriterEnabled(false);
const {QUESTS,NPCS,LESSONS,TIPS,COMBAT_HINTS}=chapter1,KEY='v03-story-v1',KNOWN=KEY+':lessons',SEEN='v03-tips-v1';
const memory=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};};
const settle=async(n=3)=>{for(let i=0;i<n;i++)await new Promise(resolve=>setTimeout(resolve,0));};

// The real story of chapter 1 at a step, on stand-ins. seen: the cards an older record has read.
function play(at,{map='village',seen=null,journey=memory(),touch=false}={}){
 setPack('ko',ko);
 const {document,window}=parseHTML('<html><body><main id="app"><button id="attack-button"></button><button id="dodge-button"></button><button id="potion-button"></button><button id="v03-ls-wrestle" hidden></button><button class="v03-ride-toggle" hidden></button></main></body></html>');
 window.matchMedia=query=>({matches:touch&&query.includes('coarse'),addEventListener(){},removeEventListener(){}});
 for(const button of document.querySelectorAll('button'))button.getBoundingClientRect=()=>({left:10,top:10,width:50,height:50});
 const [questId,stepId]=at.split('/'),quest=QUESTS.findIndex(q=>q.id===questId),step=QUESTS[quest].steps.findIndex(s=>s.id===stepId);
 if(!journey.getItem(KEY)){journey.setItem(KEY,JSON.stringify({v:2,id:questId,quest,step,count:0,done:[]}));journey.setItem('v03-greeted-v1',JSON.stringify(NPCS.map(n=>n.id)));}
 if(seen)journey.setItem(SEEN,JSON.stringify(seen));
 const player={position:{x:0,z:0}},controller={state:'idle',sprinting:false,stamina:100,maxStamina:100},foe=(x,z)=>({active:true,brain:{hp:100,maxHp:100,mode:'idle'},actor:{position:{x,y:0,z}}});
 const world={scene:{isDisposed:false},mapId:map,terrain:{heightAt:()=>0},navigation:{obstacles:[],grids:new Map(),free:()=>true,path:()=>null},riding:{active:false},v03Longsword:{state:{mode:'idle',transition:null}}};
 const battle={encounters:[],combat:{hp:500,maxHp:500},get combatCount(){return this.encounters.length;}};
 const api={world,battle,input:{setSuspended(){}},getPlayer:()=>player,getController:()=>controller,creditGold:(_s,n)=>n,addPotions:n=>n,grantArmor:()=>true,toast(){},rest(){},canDrink:()=>g.bottles>0,combatStyle:()=>g.style};
 const feel=createCombatFeel({battle:()=>battle,controller:()=>controller,player:()=>player,onTip:when=>story.tip(when)});
 const story=createStory({api,doc:document,save:{journey,touch:()=>true},content:{...chapter1,PROPS:[]},combatFeel:feel,
  createVisual:(_scene,key,{id})=>({id,key,disposed:false,place(x,y,z){this.position={x,y,z};},dispose(){this.disposed=true;}}),createGuide:()=>({show(){},hide(){},dispose(){}})});
 const g={bottles:2,style:'longsword',document,world,battle,controller,player,journey,story,feel,foe,
  frames(n,dt=1/30){for(let i=0;i<n;i++)story.update(dt,{ready:true,mapId:world.mapId,character:'x'});},seconds(s){g.frames(Math.ceil(s*10),.1);},
  get says(){const node=document.querySelector('.v03-hint');return node.hidden?null:node.querySelector('.v03-hint-what').textContent;},get how(){return document.querySelector('.v03-hint-how').textContent;},
  get card(){const node=document.querySelector('.v03-tip');return node.hidden?null:node.querySelector('.v03-tip-title').textContent;},get ring(){return document.querySelector('.v03-ring').hidden===false;},
  get state(){return story.lessons.inspect();},stand(id){const at=story.castVisual(id).position;player.position={x:at.x,z:at.z};},
  fight(on){battle.encounters=on?[foe(player.position.x+2,player.position.z)]:[];}};
 // What chapter 1 leaves as cards is not looked at here.
 story.start();g.frames(2);return g;
}
const quiet=['quest-pages','guide','stamina','rest','boss'];

test('talk, sprint, the horse, a closer look: said where it is needed, over when it is done, never twice',async()=>{
 const g=play('M00/driver',{map:'great-plains',seen:quiet});
 try{
  g.stand('driver');g.frames(3);assert.equal(g.says,'말 걸기');assert.equal(g.how,'E');assert.equal(g.card,null,'and no card beside it');
  g.player.position={x:0,z:0};g.frames(3);assert.equal(g.says,null,'gone with him');g.stand('driver');g.frames(3);assert.equal(g.says,'말 걸기','back with him');
  g.document.querySelector('.v03-prompt').click();await settle();g.frames(2);assert.equal(g.says,null);assert.ok(g.state.known.includes('talk'));assert.ok(JSON.parse(g.journey.getItem(SEEN)).includes('talk'));
  assert.deepEqual(JSON.parse(g.journey.getItem(KNOWN)).known,['talk'],'kept with the chapter');
 }finally{g.story.dispose();}
 const road=play('M00/road',{map:'great-plains',seen:quiet});
 try{
  road.frames(3);assert.equal(road.says,'질주');assert.equal(road.how,'Shift 길게');
  road.controller.sprinting=true;road.frames(10);assert.equal(road.says,'질주','a third of a second is a dodge');road.frames(20);assert.equal(road.says,null);assert.ok(road.state.known.includes('sprint'));
  road.controller.sprinting=false;road.frames(60);assert.equal(road.says,null);
 }finally{road.story.dispose();}
 const hunt=play('M03/hunt',{map:'great-plains',seen:[...quiet,'sprint','talk']});
 try{
  hunt.frames(5);assert.equal(hunt.says,null,'no horse, no word of one');
  hunt.document.querySelector('.v03-ride-toggle').hidden=false;hunt.frames(5);assert.equal(hunt.says,'말 부르기');assert.equal(hunt.ring,true,'the ring is on its button');
  hunt.world.riding.active=true;hunt.frames(5);assert.equal(hunt.says,null);assert.ok(hunt.state.known.includes('ride'));
 }finally{hunt.story.dispose();}
 const trace=play('M07/trace',{map:'monster-forest',seen:[...quiet,'sprint','talk']});
 try{trace.stand('clue-cave');trace.frames(3);assert.equal(trace.says,'살펴보기');trace.document.querySelector('.v03-prompt').click();await settle();trace.frames(2);assert.equal(trace.says,null);assert.ok(trace.state.known.includes('clues'));}finally{trace.story.dispose();}
});
test('in a fight: the potion, the side a blow comes from, the ram, the heavy cut, the counter; each by its own deed',()=>{
 const g=play('M03/hunt',{map:'great-plains',seen:[...quiet,'sprint','talk']});
 try{
  g.fight(true);g.battle.encounters[0].actor.position.x=g.player.position.x+20;g.frames(5);assert.equal(g.says,null,'nobody near yet');
  g.fight(true);g.frames(5);assert.equal(g.says,'공격이 오는 쪽 막기');
  g.feel.note('block',g.battle.encounters[0],'GUARD');g.frames(3);assert.equal(g.says,'공격이 오는 쪽 막기','a blade merely held is not it');
  g.feel.note('block',g.battle.encounters[0],'PARRY');g.frames(3);assert.equal(g.says,null);
  const wrestle=g.document.getElementById('v03-ls-wrestle');wrestle.hidden=false;wrestle.classList.add('is-ready');g.frames(40);assert.equal(g.says,'붙어서 들이받기');assert.equal(g.how,'F');
  wrestle.classList.remove('is-ready');g.frames(10);assert.equal(g.says,'붙어서 들이받기','once said it stays');
  g.world.v03Longsword.state={mode:'lever_move',transition:{arcStyle:'wrestle_throw'}};g.frames(3);g.world.v03Longsword.state={mode:'idle',transition:null};g.frames(3);assert.equal(g.says,null);
  for(let i=0;i<6;i++)g.feel.note('enemy',g.battle.encounters[0],10,false);g.frames(40);assert.equal(g.says,'강공격으로 내려 베기');g.feel.note('enemy',g.battle.encounters[0],20,true);g.frames(3);assert.equal(g.says,null);
  g.feel.note('evade');g.frames(40);assert.equal(g.says,'피한 직후 베기');g.feel.note('evade');g.feel.note('enemy',g.battle.encounters[0],10,false);g.frames(3);assert.equal(g.says,null);
  g.battle.combat.hp=200;g.bottles=0;g.frames(40);assert.equal(g.says,null,'nothing to drink');g.bottles=1;g.frames(5);assert.equal(g.says,'물약 마시기');g.story.deed('potion');g.frames(3);assert.equal(g.says,null);
  assert.deepEqual(g.state.known.filter(id=>!['sprint','talk'].includes(id)).sort(),['counter','grapple','heavy-hunt','lines','potion']);
 }finally{g.story.dispose();}
 const shield=play('M03/hunt',{map:'great-plains',seen:[...quiet,'sprint','talk']});
 try{shield.style='shield';shield.fight(true);shield.frames(40);assert.equal(shield.says,null,'the red guards are the longsword’s');}finally{shield.story.dispose();}
});
test('not done, it goes by itself and comes once more at the next fight; nothing waits for it',()=>{
 const g=play('M03/hunt',{map:'great-plains',seen:[...quiet,'sprint','talk']});
 try{
  g.fight(true);g.frames(5);assert.equal(g.says,'공격이 오는 쪽 막기');g.seconds(LESSON.seconds+1);assert.equal(g.says,null);assert.equal(g.state.tries.lines,1);g.seconds(30);assert.equal(g.says,null,'not again in this fight');
  assert.equal(g.story.allows('move')&&g.story.allows('attack')&&g.story.allows('dodge'),true,'nothing is locked');assert.equal(g.story.teaching,false,'and nothing is held back for it');
  g.fight(false);g.frames(5);g.fight(true);g.frames(5);assert.equal(g.says,'공격이 오는 쪽 막기','once more');g.seconds(8);g.fight(false);g.frames(5);assert.equal(g.says,null);assert.equal(g.state.tries.lines,2,'read and not done counts, though the fight was short');
  g.fight(true);g.frames(60);assert.equal(g.says,null,'that was it');
 }finally{g.story.dispose();}
});
test('a record that has read the cards is not taught again; one begun anew is',()=>{
 const old=[...quiet,...TIPS.filter(tip=>tip.lesson).map(tip=>tip.id)],journey=memory(),g=play('M03/hunt',{map:'great-plains',seen:old,journey});
 try{g.battle.combat.hp=100;g.fight(true);g.seconds(20);assert.equal(g.says,null);assert.equal(g.card,null);
  g.story.stop();g.story.start({fresh:true});assert.deepEqual(g.state.known,[]);assert.equal(journey.getItem(SEEN),null);
  g.story.stop();g.story.start();assert.deepEqual(g.state.known,[],'and after a reload before the first one');
 }finally{g.story.dispose();}
});
test('one thing at a time: a card waits for the lesson, the lesson for a card',()=>{
 const g=play('M00/road',{map:'great-plains'});
 try{
  let cards=0;
  for(let i=0;i<900;i++){g.frames(1,.05);assert.ok(!(g.says&&g.card),'both at '+i);if(g.card)cards++;if(i===100)g.story.tip('effect:rest');}
  assert.ok(cards>0,'the card had its turn');assert.equal(g.state.tries.sprint,1,'and the lesson its own');
 }finally{g.story.dispose();}
});
test('the first fight is as it was: its order, its words, and no lesson of these before it is through',()=>{
 assert.deepEqual(COMBAT_HINTS.map(row=>row.id),['move','camera','dodge','attack','cut','parry','guard','push','heavy']);
 assert.deepEqual(COMBAT_HINTS.map(row=>row.text),['이동','시점 돌리기','돌진을 회피','가볍게 두 번 베기','자세를 잡고 내려 베기','물기를 받아치기','물기를 방어','방패 밀치기','강공격']);
 const g=play('M00/fight',{map:'great-plains'});
 try{g.battle.combat.hp=100;g.fight(true);g.frames(3);assert.equal(g.says,'이동');g.seconds(5);assert.equal(g.says,'이동');assert.equal(g.state.now,null);assert.equal(g.story.allows('attack'),false,'its locks as well');}finally{g.story.dispose();}
});
test('whoever begins with chapter 2 has the basics as cards: not over its silent steps, not beside a lesson; from chapter 1 on they are known',async()=>{
 const restore=useFrameClock(),open=at=>{const g=createChapter2({at});g.content.TIPS=tipsOf(chapter1,g.content);g.card=()=>{const node=g.document.querySelector('.v03-tip');return node.hidden?null:node.querySelector('.v03-tip-title').textContent;};g.says=()=>!g.document.querySelector('.v03-hint').hidden;g.seen=()=>JSON.parse(g.api.save.journey.getItem(SEEN)??'[]');return g;};
 try{
  assert.deepEqual(tipsOf(chapter1,{TIPS:[{id:'c2-relief'}]}).map(tip=>tip.id),['c2-relief',...TIPS.filter(tip=>BASICS.includes(tip.id)).map(tip=>tip.id)]);
  const still=open('E22/gate');
  try{await still.until(()=>still.party.ready);still.battle.combat.hp=100;still.controller.stamina=5;for(let i=0;i<60;i++){await still.frames(1);assert.equal(still.card(),null);}assert.ok(!still.seen().includes('potion')&&!still.seen().includes('stamina'),'not used up unseen');}finally{still.dispose();}
  const g=open('E24/hold');
  try{
   await g.until(()=>g.party.ready);g.party.set({members:['elena','joachim'],active:'joachim'});g.battle.combat.hp=100;const at=g.step.at;g.hero.position.x=at.x;g.hero.position.z=at.z-2;const cards=new Set();let taught=0;
   for(let i=0;i<30*80;i++){await g.frames(1);const card=g.card();if(card)cards.add(card);if(g.says())taught++;assert.ok(!(card&&g.says()),'both at '+i);}
   assert.ok(cards.has('물약'),[...cards].join());assert.ok(taught>0,'the lessons of the two as well');assert.ok(g.seen().includes('potion'));
  }finally{g.dispose();}
  const after=open(null);
  try{
   const journey=after.api.save.journey;journey.setItem(KEY,'{}');journey.setItem(SEEN,JSON.stringify(['potion','stamina','c2-relief']));after.story.stop();after.story.start({fresh:true,key:questKey(2)});assert.deepEqual(after.seen(),['potion','stamina'],'read in chapter 1; its own card comes anew');
   journey.removeItem(KEY);after.story.stop();after.story.start({fresh:true,key:questKey(2)});assert.deepEqual(after.seen(),[]);
  }finally{after.dispose();}
 }finally{restore();}
});
test('no string and no object a frame while a line stands',()=>{
 let hints=0,rings=0;const rows=[{id:'a',calm:true,until:'talk',text:'A',keys:'',touch:''}],deeds={talk:0},one=createPartyLessons({api:{world:{}},hud:{setHint(){hints++;},setRing(){rings++;},keepRing(){}},rows:()=>rows,alone:()=>true,own:{deeds:name=>deeds[name]}});
 one.bind(memory(),'story',false);const quest={id:'Q'},step={id:'1'},at={ready:true,engaged:false};for(let i=0;i<300;i++)one.update(1/60,quest,step,at);assert.equal(hints,1);assert.equal(rings,1);
 deeds.talk++;one.update(1/60,quest,step,at);assert.equal(hints,2);assert.deepEqual(one.inspect().known,['a']);
});
test('five languages, short, on real steps, the ring on buttons that are there; each stands for one card',async()=>{
 const wide=/[\u1100-\u11ff\u3000-\u30ff\u3130-\u318f\u3400-\u9fff\uac00-\ud7a3\uff00-\uffef]/u,units=text=>[...text].reduce((sum,ch)=>sum+(wide.test(ch)?1:ch===' '?.45:.6),0);
 try{for(const {id} of LANGUAGES){
  const pack=(await import(`../src/v03/locales/${id}.js`)).default;setPack(id,pack);const content=cloneChapter(chapter1);localizeChapter(content,chapter1);
  for(const row of content.LESSONS){for(const key of ['text','keys','touch']){assert.ok(row[key],id+' '+row.id+' '+key);if(id!=='ko')assert.doesNotMatch(row[key],/[가-힣]/,id+' '+row.id);}assert.ok(units(row.text)<=16&&units(row.touch)<=19,id+' '+row.id+' '+units(row.touch));}
 }}finally{setPack('ko',ko);}
 const riding=readFileSync(new URL('../src/v03/riding-controls.js',import.meta.url),'utf8');
 for(const row of LESSONS){
  for(const at of row.at??[]){const [quest,step]=at.split('/');assert.ok(QUESTS.find(q=>q.id===quest)?.steps.some(s=>s.id===step),at);}
  assert.ok(row.target==='.v03-ride-toggle'&&riding.includes("'v03-ride-toggle'")||HUD_SELECTORS.some(selector=>row.target.startsWith(selector))||/^#(attack|dodge|potion)-button$|^#v03-ls-wrestle$/.test(row.target),row.target);
  assert.ok(row.id==='ride'||TIPS.find(tip=>tip.id===row.id)?.lesson,row.id);
 }
 assert.deepEqual(TIPS.filter(tip=>!tip.lesson).map(tip=>tip.id),['quest-pages','guide','boss','stamina','rest'],'the cards that are left: what can only be told');
 assert.ok(TIPS.filter(tip=>tip.lesson).every(tip=>LESSONS.some(row=>row.id===tip.id)));
});
