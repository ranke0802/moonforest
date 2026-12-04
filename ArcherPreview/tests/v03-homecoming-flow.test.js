// 2026-11-27 homecoming line in play: reunions once per save, the forest clues that stand
// only while their step waits on them, and a camp boss felled before its step.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {QUESTS,ERRANDS,NPCS,DIALOGUES,REUNIONS} from '../src/v03/data/chapter1.js';
import {createStory} from '../src/v03/story.js';
import {setPack} from '../src/v03/i18n.js';
import ko from '../src/v03/locales/ko.js';

const memory=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};};
const settle=async(n=3)=>{for(let i=0;i<n;i++)await new Promise(resolve=>setTimeout(resolve,0));};
function play(questId,stepId,{map='village',greeted=null}={}){
 setPack('ko',ko);
 const {document}=parseHTML('<html><body><main id="app"></main></body></html>'),journey=memory(),player={position:{x:0,z:0}},made=[];
 const quest=QUESTS.findIndex(q=>q.id===questId),step=QUESTS[quest].steps.findIndex(s=>s.id===stepId);
 journey.setItem('v03-story-v1',JSON.stringify({v:2,id:questId,quest,step,count:0,done:[]}));
 if(greeted)journey.setItem('v03-greeted-v1',JSON.stringify(greeted));
 const world={scene:{isDisposed:false},mapId:map,terrain:{heightAt:()=>0},navigation:{free:()=>true,path:()=>null}};
 const bag=new Map(),itemCount=id=>bag.get(id)??0,grantItem=(id,n=1)=>{bag.set(id,itemCount(id)+n);return true;};
 const api={world,battle:{encounters:[],combatCount:0},input:{setSuspended(){}},getPlayer:()=>player,getController:()=>null,creditGold:(_s,n)=>n,addPotions:n=>n,toast(){},rest(){},itemCount,grantItem};
 const story=createStory({api,doc:document,save:{journey,touch:()=>true},content:{QUESTS,ERRANDS,NPCS,DIALOGUES,REUNIONS},
  createVisual:(_scene,key,{id})=>{const v={id,key,disposed:false,place(x,y,z){this.position={x,y,z};},dispose(){this.disposed=true;}};made.push(v);return v;}});
 story.start();
 const frame=()=>story.update(1/60,{ready:true,mapId:map,character:'x'});frame();
 const castIds=()=>story.inspect().cast.map(row=>row.id);
 async function talk(id){
  const at=story.castVisual(id).position;Object.assign(player.position,{x:at.x,z:at.z});frame();
  const label=document.querySelector('.v03-prompt')?.getAttribute('aria-label');
  document.querySelector('.v03-prompt').click();const said=[];
  for(let i=0;i<40&&story.dialogueOpen;i++){const text=document.querySelector('.v03-dialogue-text').textContent;if(text!==said.at(-1))said.push(text);document.querySelector('.v03-dialogue-next').click();await settle(1);}
  await settle();frame();return {said,label};
 }
 // A find comes into the bag: its line plays once the frame sees it; the lines are clicked through.
 async function pick(item){grantItem(item);const said=[];for(let i=0;i<60;i++){frame();await settle(1);if(story.dialogueOpen){const text=document.querySelector('.v03-dialogue-text').textContent;if(text!==said.at(-1))said.push(text);document.querySelector('.v03-dialogue-next').click();}else if(said.length)break;}await settle();frame();return said.filter((line,i)=>!said[i+1]?.startsWith(line)||said[i+1]===line);}
 return {story,frame,castIds,talk,pick,made,journey,player,bag};
}

test('the father: a reunion once before the quest talk, then plain talk',async()=>{
 const h=play('M10','father');
 try{
  const first=await h.talk('foster-father');
  assert.equal(first.said[0],DIALOGUES['instructor-greet'][0].text);
  assert.equal(first.said.length,DIALOGUES['instructor-greet'].length+DIALOGUES['instructor-call'].length);
  assert.equal(h.story.log.quest().id,'M03');
  const second=await h.talk('foster-father');
  assert.deepEqual(second.said,[DIALOGUES['instructor-idle'][0].text],'no second reunion');
  assert.deepEqual(JSON.parse(h.journey.getItem('v03-greeted-v1')),['foster-father']);
 }finally{h.story.dispose();}
});

test('Jeffrey is named, and his first meeting can come before or inside a quest talk',async()=>{
 const h=play('M04','ask');
 try{
  const {said,label}=await h.talk('youth');
  assert.equal(label,'제프리와 이야기하기');
  assert.equal(said.length,DIALOGUES['youth-greet'].length+DIALOGUES['jeffrey-bear'].length);
  assert.equal(h.story.log.step().id,'bear');
 }finally{h.story.dispose();}
});

test('the forest finds drop from their foes and are read from the bag; a hobgoblin felled early drops the armour then',async()=>{
 const h=play('M07','goblins',{map:'monster-forest'});
 try{
  assert.deepEqual(h.castIds(),[],'nothing stands to look at');
  // The hobgoblin falls during the camp fight (it is a goblin too): the first goblin kill and the early boss.
  assert.deepEqual(h.story.questDrops({kind:'hobgoblin-boss',family:'goblin'}),{'goblin-poison':1,'halian-armor':1});
  h.story.defeat({kind:'hobgoblin-boss',family:'goblin'});
  const drops=[];for(let i=0;i<4;i++){const e={kind:'goblin-warrior',family:'goblin'};drops.push(h.story.questDrops(e));h.story.defeat(e);}
  assert.deepEqual(drops,[null,null,null,{'halian-sword':1}]);
  h.frame();assert.equal(h.story.log.step().id,'clues');assert.deepEqual(h.castIds(),[]);
  assert.deepEqual(await h.pick('halian-sword'),DIALOGUES['clue-sword'].map(l=>l.text));
  assert.equal(h.story.log.objective(),'고블린이 떨어뜨린 물건 주워 살피기 (1/2)');
  // The armour comes into the bag before its step: read now, counted when the step comes.
  assert.deepEqual(await h.pick('halian-armor'),DIALOGUES['clue-armor'].map(l=>l.text));
  await h.pick('goblin-poison');
  // The hobgoblin already fell on this visit: the step passes at once, the armour counts, the cave trace stands.
  for(let i=0;i<30;i++){h.frame();await settle(1);}
  assert.equal(h.story.log.step().id,'trace');assert.equal(h.story.log.objective(),'홉고블린이 떨어뜨린 갑옷과 동굴 쪽 흔적 살피기 (1/2)');
  assert.deepEqual(h.castIds(),['clue-cave']);
  // 1127-chapter: Jeffrey has followed to the cave mouth for the report (NPCS during).
  await h.talk('clue-cave');assert.equal(h.story.log.step().id,'report');assert.deepEqual(h.castIds(),['youth']);
  assert.equal(JSON.parse(h.journey.getItem('v03-greeted-v1')??'[]').length,0,'clues are not people');
 }finally{h.story.dispose();}
});

test('outside the quest steps no foe drops a quest find; a record past the drops gets a missing find in hand',async()=>{
 const before=play('M04','bear',{map:'great-plains'});
 try{for(const kind of ['goblin','hobgoblin-boss','bear'])assert.equal(before.story.questDrops({kind,family:kind}),null);}finally{before.story.dispose();}
 // An older record already at the trace step, the hobgoblin long dead and no armour: it is handed over and read.
 const h=play('M07','trace',{map:'monster-forest'});
 try{
  for(let i=0;i<4;i++){h.frame();await settle(1);}
  assert.equal(h.bag.get('halian-armor'),1);
  for(let i=0;i<60&&!h.story.dialogueOpen;i++){h.frame();await settle(1);}
  assert.equal(h.story.dialogueOpen,true,'the armour is read');
 }finally{h.story.dispose();}
});

test('arriving home plays one line before the road step ends',async()=>{
 const h=play('M00','road',{map:'village',greeted:[]});
 try{
  assert.equal(h.story.dialogueOpen,true);assert.equal(h.story.log.quest().id,'M00','the step waits for the line');
 }finally{h.story.dispose();}
});
