import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {JOURNAL_QUEST_IDS} from '../src/v03/chapter-progress.js';
import {PORTRAITS,portraitFor} from '../src/v03/portraits.js';
import {placeIndex,raidPlan,rowAt} from '../src/v03/party/chapter-stage.js';
import {createQuestLog} from '../src/v03/quests.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {POSES} from '../src/v03/party/party-poses.js';

const LANGS=['ko','en','ja','zh','vi'];
const linesOf=step=>[step.scene,step.chat,step.beat?.say,...Object.values(step.dialogues??{})].filter(Boolean);
test('chapter 2: fourteen quests in order, the same steps, lines and paintings in five languages',()=>{
 const ko=elenaJournal('ko');assert.deepEqual(ko.QUESTS.map(q=>q.id),[...JOURNAL_QUEST_IDS]);assert.equal(ko.QUESTS.length,14);
 for(const lang of LANGS){
  const story=elenaJournal(lang);
  assert.deepEqual(story.QUESTS.map(q=>q.steps.map(s=>[s.id,s.type,s.map??null])),ko.QUESTS.map(q=>q.steps.map(s=>[s.id,s.type,s.map??null])),lang);
  for(const quest of story.QUESTS){assert.ok(quest.title,lang+quest.id);for(const step of quest.steps){
   assert.ok(step.text,`${lang} ${quest.id}/${step.id} objective`);if(step.beat)assert.ok(story.WORDS[step.beat.word],`${lang} ${step.id} button`);
   for(const id of linesOf(step)){
    const lines=story.DIALOGUES[id];assert.ok(lines?.length,`${lang} ${id}`);assert.equal(lines.length,ko.DIALOGUES[id].length,lang+' '+id);
    for(const line of lines){assert.ok(line.text?.trim(),`${lang} ${id} has an empty line`);if(line.illustration)assert.ok(existsSync(new URL(line.illustration)),line.illustration);}
   }
   for(const target of step.targets??[])assert.ok(story.NPCS.some(npc=>npc.id===target),`${quest.id}/${step.id} talks to ${target}`);
  }}
 }
});
test('every cue stands: its set, its people, its poses, its camera',()=>{
 const sets=new Set(Object.keys(STAGE_SETS)),cams=new Set(['two','wide','e','j','h','r','ej','hands','jback','back','back2','moonwide','high','high2']),looks=new Set(['e','j','h','c','r','arm','out','down']);
 const story=elenaJournal('ko'),cues=[];for(const [id,lines] of Object.entries(story.DIALOGUES)){let set=null;for(const line of lines)if(line.cue){set=line.cue.set??set;cues.push([id,line.cue,set]);}}
 for(const quest of story.QUESTS)for(const step of quest.steps)if(step.beat)cues.push([step.id,step.beat.cue,step.beat.cue.set]);
 assert.ok(cues.length>60);
 for(const [id,cue,set] of cues){
  if(cue.set)assert.ok(sets.has(cue.set),id+' set '+cue.set);
  if(cue.cam)assert.ok(cams.has(cue.cam)||STAGE_SETS[set]?.cams?.[cue.cam],id+' cam '+cue.cam);
  for(const role of ['e','j','h','c','r'])if(cue[role]){if(cue[role].pose)assert.ok(POSES[cue[role].pose],id+' pose '+cue[role].pose);if(cue[role].look)assert.ok(looks.has(cue[role].look),id+' look '+cue[role].look);assert.ok(!set||STAGE_SETS[set].people[role],`${id}: ${role} stands in ${set}`);}
 }
});
test('who stands in the party follows the story: he is met at the gate, they change hands from E24, and after that evening nobody answers',()=>{
 const {PARTY,QUESTS}=elenaJournal('ko'),at=(q,s)=>{const quest=QUESTS.find(row=>row.id===q);return rowAt(PARTY,QUESTS,quest,quest.steps.find(row=>row.id===s));};
 assert.deepEqual(at('E21','horse').members,['elena']);assert.deepEqual(at('E22','gate').members,['elena','joachim']);assert.equal(at('E22','gate').swap,false,'she cannot be him before he trusts her');
 assert.notEqual(at('E24','swap').swap,false);assert.deepEqual(at('E27','moon').members,['elena','joachim']);
 assert.deepEqual(at('E30','stand').members,['joachim']);assert.equal(at('E30','numb').call,'elena');
 for(const [q,s] of [['E30','run'],['E30','silence'],['E31','woods'],['E32','dark'],['E33','rika'],['E34','relief']]){const row=at(q,s);assert.deepEqual(row.members,['elena'],q+'/'+s);assert.equal(row.ghost,'joachim',q+'/'+s);}
 assert.equal(at('E32','lab').dark,true);
 for(const row of PARTY)assert.ok(row.at==='#end'||placeIndex(QUESTS,row.at)>=0,row.at+' exists');
 assert.deepEqual(PARTY.find(row=>row.at==='#end').members,['elena','joachim']);
});
test('raids: what already fell stays fallen, and every queue matches its count',()=>{
 for(const quest of elenaJournal('ko').QUESTS)for(const step of quest.steps)if(step.raid&&step.type==='defeat'){assert.equal(step.raid.queue.length,step.count,quest.id+'/'+step.id);assert.equal(raidPlan(step,2).queue.length,step.count-2);assert.ok(Math.hypot(step.raid.from.x,step.raid.from.z)<120);}
});
test('told scenes, her light, the change of hands and the bell advance only by their own events',()=>{
 const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},log=createQuestLog({quests:elenaJournal('ko').QUESTS,storage,key:'t'});log.reset();
 assert.equal(log.step().id,'wagon');assert.equal(log.notify({type:'scene',id:'meet'}).changed,false);assert.equal(log.notify({type:'scene',id:'wagon'}).stepDone,true);
 assert.equal(log.step().id,'horse');assert.equal(log.notify({type:'swap',id:'horse'}).changed,false);assert.equal(log.notify({type:'tend',id:'horse'}).stepDone,true);assert.equal(log.step().id,'thanks');
});
test('a walk through the village needs three of the four, in any order',()=>{
 const quests=elenaJournal('ko').QUESTS.filter(q=>q.id==='E29'),log=createQuestLog({quests,key:'t'});
 for(const npc of ['youth','smith'])assert.equal(log.notify({type:'talk',npc}).stepDone,false);assert.match(log.objective(),/2\/3/);assert.equal(log.notify({type:'talk',npc:'elder'}).stepDone,true);
});
test('the village is careful with the Saint, and speaks otherwise to him',()=>{
 const {DIALOGUES,FAMILIAR,QUESTS}=elenaJournal('ko');assert.ok(placeIndex(QUESTS,FAMILIAR)>0);
 for(const id of ['chief','inn','valtan','elder','smith','herbalist','youth','halian'])for(const key of ['c2-idle-'+id,'c2-idle-'+id+'~2','c2-idle-'+id+'@joachim','c2-idle-'+id+'@joachim~2'])assert.ok(DIALOGUES[key]?.length,key);
 for(const id of ['chief','inn','valtan','elder','smith','herbalist','youth','halian'])assert.match(DIALOGUES['c2-idle-'+id].map(l=>l.text).join(' '),/성녀님/,id+' addresses her');
});
test('the chapter speaks with faces of its own: the saint before her fall is not the witch',()=>{
 assert.ok(PORTRAITS.saint&&PORTRAITS.saint!==PORTRAITS.elena);assert.ok(portraitFor('요아힘'));assert.ok(portraitFor('할리안'));
 const {DIALOGUES,QUESTS}=elenaJournal('ko'),spring=QUESTS.filter(q=>Number(q.id.slice(1))<=30).flatMap(q=>q.steps.flatMap(linesOf));
 const faces=spring.flatMap(id=>DIALOGUES[id]).filter(line=>line.who==='엘레나'&&!line.illustration);
 assert.ok(faces.length>40&&faces.every(line=>line.face==='saint'),'every spoken line of hers without a painting shows the saint');
});
test('no line of the chapter shows or tells the assault, and she is told it was not her fault',()=>{
 const text=JSON.stringify(elenaJournal('ko').DIALOGUES)+JSON.stringify(elenaJournal('en').DIALOGUES);
 assert.doesNotMatch(text,/강간|성폭행|겁탈|순결|더럽|rape|assault|purity|defile/i);
 assert.match(JSON.stringify(elenaJournal('ko').DIALOGUES['c2-door']),/성표.*내 잘못이 아니다/s);
});
test('the last key of the chapter is the first one she was taught',()=>{
 const {QUESTS}=elenaJournal('ko'),first=QUESTS.find(q=>q.id==='E24').steps.find(s=>s.type==='swap'),last=QUESTS.at(-1).steps.at(-2);
 assert.equal(first.id,'swap');assert.equal(last.type,'swap');assert.ok(last.beat.codes.includes('Tab'));assert.equal(last.beat.vain,undefined);
});
