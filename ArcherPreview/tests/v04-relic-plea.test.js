// Chapter 1, user 2026-12-26: why the relics of the cave are looked for, what each of them can say to Elena in the fight, the letter
// that waits until Rika goes to the inn, the cave's errand after the chief's confession, and the lighter goblins of chapter 1.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {createStory} from '../src/v03/story.js';
import {createErrandLog} from '../src/v03/errands.js';
import {createElenaPlea,gathering,PLEA} from '../src/v03/elena-plea.js';
import {RELIC_THOUGHT,CAVE_DUNGEON_CLUES} from '../src/v03/cave-dungeon.js';
import {ElenaBrain} from '../src/elena-spec.js';
import {CHAPTER_COMBAT} from '../src/v03/chapter-enemy-brain.js';
import {CHAPTER_ONE_HP,V03_MONSTER_HP_MULTIPLIER} from '../src/v03/monster-hp.js';
import {createChapterWildlife} from '../src/v03/chapter-wildlife.js';
import {tuneWaveFoe,wavePlan} from '../src/v03/defense-waves.js';
import {raidPlan} from '../src/v03/party/chapter-stage.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {QUESTS,ERRANDS,NPCS,DIALOGUES,REUNIONS,ROUTES} from '../src/v03/data/chapter1.js';
import {mapNavigation} from '../src/world.js';
import {villagePlacements} from '../src/fixed-layouts.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import {setPack} from '../src/v03/i18n.js';
import ko from '../src/v03/locales/ko.js';

setPack('ko',ko);
const memory=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};};
const settle=async(n=3)=>{for(let i=0;i<n;i++)await new Promise(resolve=>setTimeout(resolve,0));};
const DUNGEON='v03-cave-dungeon-v1',index=id=>QUESTS.findIndex(q=>q.id===id);
const LETTER=QUESTS[index('M13')].steps[0];

// ----- her brain -----
const durations=Object.fromEntries(['mage_soell_cast_2','mage_soell_cast_3','mage_soell_cast_4','mage_soell_cast_5','mage_soell_cast_6','mage_soell_cast_7'].map(name=>[name,3.4]));
function saint({mourning=false}={}){
 const brain=new ElenaBrain(mourning?{cast:3.4,cast_slam:3.4,cast_alternate:3.4}:durations,{chapterMagic:true,mourning}),resets=[];
 return {kind:'elena',phase:mourning?2:1,active:true,engaged:true,risesAgain:!mourning,brain,resets,spell:{reset(){resets.push(1);}},actor:{position:{x:29,y:0,z:-25.5}},animator:{transition(){},update(){}}};
}
// Casts until one of the named kind begins, and lets it gather a little.
function gather(foe,magic,seconds=.4){const b=foe.brain;b.distance=4;for(let i=0;i<20;i++){b.stagger=0;b.cast();if(b.spell.magic===magic)break;}assert.equal(b.spell.magic,magic);for(let t=0;t<seconds;t+=.05)b.update(.05,4,true);return b;}

test('the great spells only, while they are being gathered',()=>{
 const she=saint();gather(she,'ray');assert.equal(gathering(she),true);
 she.engaged=false;assert.equal(gathering(she),false,'she is not fighting');she.engaged=true;
 she.storyHold=()=>{};assert.equal(gathering(she),false,'a cut has her');she.storyHold=null;
 she.brain.impacted=true;assert.equal(gathering(she),false,'it is out');
 for(const small of ['pillars','shards','poison']){gather(she,small);assert.equal(gathering(she),false,small);}
 gather(she,'drain');assert.equal(gathering(she),true);
 const witch=saint({mourning:true});for(const great of ['ray','swords','wail']){gather(witch,great,1);assert.equal(gathering(witch),true,great);}
 for(const small of ['hands','poison']){gather(witch,small,1);assert.equal(gathering(witch),false,small);}
 witch.brain.start(witch.brain.walk,'move');assert.equal(gathering(witch),false);
});

test('a word breaks the spell, she stands 2.5 seconds, answers, and each relic is said once until the next attempt',()=>{
 const she=saint(),found=new Set(['prayer-book','alchemy-journal']),said=[],sounds=[];
 const api={battle:{playerHp:100,combat:{}},getPlayer:()=>({position:{x:0,y:0,z:0}}),playSound:key=>sounds.push(key)};
 const plea=createElenaPlea({api,relic:id=>found.has(id),line:(id,i)=>DIALOGUES[id][i].text,say:(member,text)=>said.push([member===null?null:member.who??'rika',text]),over:()=>({who:'elena'}),t:key=>ko.ui[key]});
 assert.equal(plea.call(),false,'nothing to break');
 gather(she,'ray');plea.update(.016,she);const shown=plea.prompt;
 assert.deepEqual([shown.key,shown.name,shown.action,shown.act],['F',ko.ui['caveDungeon.clue1Title'],'외치기','talk']);
 plea.update(.016,she);assert.equal(plea.prompt,shown,'one object while it is up');
 assert.equal(plea.call(),true);assert.equal(plea.prompt,null);assert.equal(plea.call(),false,'once');
 assert.equal(she.brain.mode,'idle');assert.equal(she.brain.stagger,PLEA.seconds);assert.equal(PLEA.seconds,2.5);assert.equal(she.resets.length,1);assert.ok(sounds.length>0);
 assert.deepEqual(said,[['rika',DIALOGUES['elena-plea-prayer-book'][0].text]]);
 let still=0;const hp=she.brain.hp;for(let i=0;i<80;i++){she.brain.update(.05,4,true);plea.update(.05,she);if(she.brain.stagger>0)still+=.05;if(i===10)she.brain.hit({damage:30});if(she.brain.mode==='attack')break;}
 assert.ok(still>2.3&&still<2.6,'still for '+still);assert.equal(she.brain.hp,hp-30,'open to the sword');assert.equal(she.brain.mode,'attack','and then she casts again');
 assert.deepEqual(said[1],['elena',DIALOGUES['elena-plea-prayer-book'][1].text]);
 // The chalice was not found: the journal is next, and then there is nothing left to say.
 gather(she,'ray');plea.update(.016,she);assert.equal(plea.prompt.name,ko.ui['caveDungeon.clue3Title']);plea.call();
 // A cut takes over before her answer: it is not said into it.
 plea.hush();assert.deepEqual(said.at(-1),[null,'']);const count=said.length;for(let i=0;i<60;i++)plea.update(.05,null);assert.equal(said.length,count);
 gather(she,'ray');plea.update(.016,she);assert.equal(plea.prompt,null);
 plea.reset();plea.update(.016,she);assert.equal(plea.prompt.name,ko.ui['caveDungeon.clue1Title'],'a new attempt has them again');
 // In her grip, or dead, there is no button.
 api.battle.combat.grabOwner=she;plea.update(.016,she);assert.equal(plea.prompt,null);api.battle.combat.grabOwner=null;api.battle.playerHp=0;plea.update(.016,she);assert.equal(plea.prompt,null);
 // The witch too.
 api.battle.playerHp=100;const witch=saint({mourning:true});gather(witch,'swords',1);plea.update(.016,witch);assert.equal(plea.call(),true);assert.equal(witch.brain.stagger,2.5);assert.notEqual(witch.brain.mode,'attack');
});

// ----- the story -----
function play(id,{map='village',player={x:0,y:0,z:0},clues=null,errands=null,step=0,scene={isDisposed:false},greeted=NPCS.map(n=>n.id)}={}){
 const {document,window}=parseHTML('<html><body><main id="app"><button id="attack-button"></button></main></body></html>'),journey=memory(),hero={position:player,rotation:{y:0}};
 journey.setItem('v03-story-v1',JSON.stringify({v:2,id,quest:index(id),step,count:0,done:[]}));journey.setItem('v03-greeted-v1',JSON.stringify(greeted));
 if(clues)journey.setItem(DUNGEON,JSON.stringify({v:2,clues}));if(errands)journey.setItem('v03-errands-v1',JSON.stringify(errands));
 const world={scene,ground:{},mapId:map,terrain:{heightAt:()=>0},navigation:{obstacles:[],free:()=>true,path:()=>null,segmentClear:()=>true}},held=[],hours=[],music=[];
 world.v03Remaster={hour:13,setHour(h){this.hour=h;hours.push(h);},holdHour(){}};
 const api={world,battle:{encounters:[],combatCount:0,playerHp:100,combat:{}},input:{setSuspended:on=>held.push(on)},getPlayer:()=>hero,getController:()=>null,creditGold:(_s,n)=>n,addPotions:n=>n,toast(){},rest(){},itemCount:()=>0,grantItem:()=>true,
  lendMusic:name=>{music.push(name);return true;},takeMusicBack:()=>{music.push(null);return true;}};
 const story=createStory({api,doc:document,save:{journey,touch:()=>true},content:{QUESTS,ERRANDS,NPCS,DIALOGUES,REUNIONS,ROUTES},
  createVisual:(_scene,key,{id:who})=>({id:who,place(x,y,z){this.position={x,y,z};},dispose(){}})});
 story.start();
 const frame=(n=1,dt=1/30)=>{for(let i=0;i<n;i++)story.update(dt,{ready:true,mapId:world.mapId,character:'x'});};frame();
 const text=()=>document.querySelector('.v03-dialogue-text')?.textContent??'';
 async function close(){const said=[];for(let i=0;i<40&&story.dialogueOpen;i++){if(text()!==said.at(-1))said.push(text());document.querySelector('.v03-dialogue-next').click();await settle(1);}await settle();return said;}
 const key=code=>{const e=new window.Event('keydown',{bubbles:true,cancelable:true});Object.defineProperty(e,'code',{value:code});document.dispatchEvent(e);return e.defaultPrevented;};
 return {story,frame,text,close,key,document,journey,hero,api,world,held,hours,music};
}

test('in the fight the button is F and the word is said; without a relic nothing is offered',async()=>{
 for(const clues of [['chalice'],[]]){
  const g=play('M08',{map:'witch-cave',player:{x:29,y:0,z:-5},clues});
  try{
   const she=saint();g.api.battle.encounters=[she];g.api.battle.combatCount=1;g.hero.position.z=-21;gather(she,'ray');g.frame(2);
   const prompt=g.document.querySelector('.v03-prompt');assert.equal(prompt.hidden,!clues.length);
   assert.equal(g.key('KeyE'),false,'E stays the potion');assert.equal(she.brain.mode,'attack');
   assert.equal(g.key('KeyF'),clues.length>0,'F is the guard unless the button is up');await settle();
   if(!clues.length){assert.equal(she.brain.stagger,0);continue;}
   assert.equal(prompt.querySelector('.v03-prompt-key').textContent,'F');assert.equal(she.brain.stagger,2.5);assert.equal(g.story.dialogueOpen,false,'the fight goes on');
   assert.ok([...g.document.querySelectorAll('*')].some(node=>node.textContent===DIALOGUES['elena-plea-chalice'][0].text),'over her head');
   g.frame(1);assert.equal(prompt.hidden,true);
   for(let i=0;i<50;i++)g.frame();assert.ok([...g.document.querySelectorAll('*')].some(node=>node.textContent===DIALOGUES['elena-plea-chalice'][1].text),'her answer');
   gather(she,'ray');g.frame(2);assert.equal(prompt.hidden,true,'said once');
   g.story.resetCombatTransient();g.frame(2);assert.equal(prompt.hidden,false,'and again in the next attempt');
  }finally{g.story.dispose();}
 }
});

test('the letter waits for her at the door of the inn, by day, with the roads open; the light leads there',async()=>{
 const nav=mapNavigation({village:true,plains:false,gameplayV03:true,placements:settlementPlacements('village',villagePlacements())}),host=NPCS.find(n=>n.id==='innkeeper');
 assert.ok(nav.free(LETTER.at,.45,80),'she can stand there');assert.ok(nav.segmentClear({x:0,z:LETTER.at.z},LETTER.at,.45));
 assert.ok(Math.hypot(host.x-LETTER.at.x,host.z-LETTER.at.z)>LETTER.at.radius+.4,'not where the innkeeper stands');
 const g=play('M13');
 try{
  g.frame(300);await settle();assert.equal(g.story.dialogueOpen,false);assert.equal(g.story.log.step().id,'letter');assert.deepEqual(g.hours,[],'no night before it');
  assert.equal(g.story.travelBlocked('warrior-plains'),false,'the roads are open');assert.match(g.document.querySelector('.v03-quest').textContent,/여관/);
  Object.assign(g.hero.position,{x:LETTER.at.x+.5,z:LETTER.at.z});g.frame(30);for(let i=0;i<80&&!g.story.dialogueOpen;i++){await new Promise(r=>setTimeout(r,25));g.frame();}
  assert.equal(g.text().length>0,true);assert.equal(g.hours.at(-1),22);assert.equal(g.music.at(-1),'v03_elena_saint');
  assert.equal((await g.close()).length>=DIALOGUES['home-letter'].length,true);g.frame(3);assert.equal(g.story.log.finished,true);
 }finally{g.story.dispose();}
});

test('a record opened in front of the inn: the letter is not a breath after it, but it comes; walking off and back begins it at once',async()=>{
 const at={x:LETTER.at.x,y:0,z:LETTER.at.z},stay=play('M13',{player:{...at}}),back=play('M13',{player:{...at}});
 const opened=async g=>{for(let i=0;i<60&&!g.story.dialogueOpen;i++){await new Promise(r=>setTimeout(r,20));}return g.story.dialogueOpen;};
 try{
  stay.frame(200);await settle(5);assert.equal(stay.story.dialogueOpen,false);stay.frame(60);assert.equal(await opened(stay),true,'she stays: it begins after '+LETTER.linger+' s');
  back.frame(30);back.hero.position.x=3;back.frame(5);back.hero.position.x=at.x;back.frame(20);assert.equal(await opened(back),true);
 }finally{stay.story.dispose();back.story.dispose();}
});

test('the cave awake is offered after the chief and Milona, and one taken earlier goes on',()=>{
 const main=done=>id=>index(id)<index(done)+1,log=createErrandLog({errands:ERRANDS,storage:memory()}),ready=done=>{const mine=createErrandLog({errands:ERRANDS.filter(e=>e.id==='W02'),storage:memory()});return mine.offerFor('foster-father',main(done))?.id??null;};
 assert.equal(ready('M14'),null);assert.equal(ready('M09'),'W02');assert.ok(log);
 const old=play('M09',{errands:{active:{W02:{step:0,count:2}},finished:[]}});
 try{assert.deepEqual(old.story.errands?.snapshot?.().active.W02??JSON.parse(old.journey.getItem('v03-errands-v1')).active.W02,{step:0,count:2});assert.match(old.document.querySelector('.v03-quest').textContent+old.document.body.textContent,/깨어난 동굴|심층/);}finally{old.story.dispose();}
});

// ----- the relics -----
test('she wonders about the relics once, before the first and after it, and neither is needed',async()=>{
 const {createCaveDungeon}=await import('../src/v03/cave-dungeon.js'),{NullEngine,Scene}=await import('@babylonjs/core');
 const engine=new NullEngine(),scene=new Scene(engine),store=memory(),thoughts=[];let ready=true,clear=true;
 const world={scene,mapId:'witch-cave',ground:{},terrain:{heightAt:()=>0},navigation:{segmentClear:()=>clear}},api={world,playSound(){}};
 const make=()=>{const d=createCaveDungeon({api,hud:{flash(){}},t:k=>k,storage:()=>store,doc:null,think:(id,at)=>{if(!ready)return false;thoughts.push([id,at?.id??null]);return true;}});d.bind(null);return d;};
 const go=(d,p,seconds,more={})=>{for(let t=0;t<seconds;t+=.1)d.update(.1,{mapId:'witch-cave',player:{y:0,...p},...more});};
 const [first]=CAVE_DUNGEON_CLUES,off=(m)=>({x:first.x-m,z:first.z});
 try{
  let d=make();go(d,off(RELIC_THOUGHT.near+4),5);assert.deepEqual(thoughts,[]);
  clear=false;go(d,off(10),2);assert.deepEqual(thoughts,[],'not through the rock');clear=true;
  ready=false;go(d,off(10),2);ready=true;assert.deepEqual(thoughts,[],'a fight goes before');
  go(d,off(10),1);assert.deepEqual(thoughts,[['cave-relic','prayer-book']]);go(d,off(8),5);assert.equal(thoughts.length,1);
  go(d,off(1),.2);assert.equal(d.inspectNear(),true);go(d,off(1),.3);assert.deepEqual(thoughts.slice(1),[['cave-relic-read',null]]);
  d.inspectNear();go(d,off(1),.5);assert.equal(thoughts.length,2,'the same one again: nothing');
  d.dispose();d=make();go(d,off(6),5);assert.equal(thoughts.length,2,'not again in the record');d.dispose();
  // After the fight there is nothing to wonder about any more; a record of before knows its relics.
  store.removeItem(DUNGEON);d=make();go(d,off(6),5,{cleared:true});go(d,off(6),5,{relics:false});assert.equal(thoughts.length,2);d.dispose();
  store.setItem(DUNGEON,JSON.stringify({v:2,clues:['chalice']}));d=make();assert.equal(d.hasClue('chalice'),true);go(d,off(6),5);assert.equal(thoughts.length,2);d.dispose();
 }finally{scene.dispose();engine.dispose();}
});
test('her thought is a line of hers, holds the pad while it is up and gives it back, and waits for a fight to end',async()=>{
 const {NullEngine,Scene}=await import('@babylonjs/core'),engine=new NullEngine(),scene=new Scene(engine),[first]=CAVE_DUNGEON_CLUES;
 const g=play('M03',{map:'witch-cave',scene,player:{x:first.x-6,y:0,z:first.z}});
 try{
  if(g.story.dialogueOpen)await g.close();g.api.battle.combatCount=1;g.frame(200);assert.equal(g.story.dialogueOpen,false,'not in a fight');
  g.api.battle.combatCount=0;g.held.length=0;for(let i=0;i<20&&!g.story.dialogueOpen;i++)g.frame();
  assert.equal(g.text(),DIALOGUES['cave-relic'][0].text);assert.deepEqual(g.held,[true]);
  assert.deepEqual(await g.close(),[DIALOGUES['cave-relic'][0].text]);assert.equal(g.held.at(-1),false);
  g.frame(200);assert.equal(g.story.dialogueOpen,false,'once');
 }finally{g.story.dispose();scene.dispose();engine.dispose();}
 for(const id of ['cave-relic','cave-relic-read'])assert.equal(DIALOGUES[id].length,1);
 for(const clue of CAVE_DUNGEON_CLUES)assert.deepEqual(DIALOGUES['elena-plea-'+clue.id].map(line=>line.who),['나','엘레나']);
 assert.deepEqual(PLEA.relics.map(row=>[row.id,row.title]),CAVE_DUNGEON_CLUES.map(clue=>[clue.id,clue.titleKey]));
});

// ----- health -----
test('chapter 1 meets lighter goblins in the forest and at the palisade; chapter 2 has them as they were',async()=>{
 const full=kind=>Math.round(CHAPTER_COMBAT[kind].hp*V03_MONSTER_HP_MULTIPLIER),want={'goblin-warrior':500,'goblin-archer':472};
 assert.deepEqual([full('goblin-warrior'),full('goblin-archer')],[830,784]);assert.deepEqual(Object.keys(CHAPTER_ONE_HP).sort(),Object.keys(want).sort());
 // The forest's camps, in either chapter.
 for(const later of [false,true]){
  const world={mapId:'monster-forest',scene:{isDisposed:false},v03:{laterChapter:later}},made=[],player={position:{x:0,y:0,z:15}};
  const camps=createChapterWildlife({world,battle:{},getPlayer:()=>player,onDefeat(){},makeEnemies:()=>({create:async({kind})=>{const hp=full(kind),encounter={active:true,actor:{position:{x:0,z:1}},brain:{hp,maxHp:hp}};made.push([kind,encounter]);return {encounter,dispose(){}};},dispose(){}})});
  for(let i=0;i<12;i++)await camps.update(.3);
  assert.ok(new Set(made.map(([kind])=>kind)).size>=2);
  for(const [kind,{brain}] of made){assert.equal(brain.maxHp,later?full(kind):want[kind]??full(kind),kind);assert.equal(brain.hp,brain.maxHp);}
  camps.dispose();
 }
 const tuned=(kind,plan)=>{const base=CHAPTER_COMBAT[kind],enc={world:{gameplayV03:true},profile:{...base},brain:{hp:base.hp,maxHp:base.hp}};tuneWaveFoe(enc,kind,plan);return enc.brain.maxHp;};
 const waves=ERRANDS.find(e=>e.id==='W01').steps[0],one=wavePlan(waves,1),last=wavePlan(waves,10);
 assert.deepEqual([tuned('goblin-warrior',one),tuned('goblin-archer',one),tuned('goblin-warrior',last)],[500,472,800]);assert.equal(tuned('hobgoblin-boss',last),1920,'the hobgoblin as before');
 // Every raid of chapter 2: base health times its own scale, no share of chapter 1.
 let raids=0;
 for(const quest of elenaJournal('ko').QUESTS)for(const step of quest.steps)if(step.raid?.queue){
  const plan=raidPlan(step,0);raids++;assert.equal(plan.kindHp,undefined,quest.id);
  for(const kind of ['goblin-warrior','goblin-archer'])assert.equal(tuned(kind,plan),Math.round(CHAPTER_COMBAT[kind].hp*(step.raid.hp??1)*V03_MONSTER_HP_MULTIPLIER),quest.id+'/'+step.id);
 }
 assert.ok(raids>=5);
});
