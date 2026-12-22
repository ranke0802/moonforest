import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {JOURNAL_QUEST_IDS} from '../src/v03/chapter-progress.js';
import {PORTRAITS,portraitFor} from '../src/v03/portraits.js';
import {placeIndex,raidPlan,rowAt} from '../src/v03/party/chapter-stage.js';
import {createQuestLog} from '../src/v03/quests.js';

const LANGS=['ko','en','ja','zh','vi'];
test('chapter 2: ten quests in order, the same steps, lines and paintings in five languages',()=>{
 const ko=elenaJournal('ko');assert.deepEqual(ko.QUESTS.map(q=>q.id),[...JOURNAL_QUEST_IDS]);
 for(const lang of LANGS){
  const story=elenaJournal(lang);
  assert.deepEqual(story.QUESTS.map(q=>q.steps.map(s=>[s.id,s.type,s.map??null])),ko.QUESTS.map(q=>q.steps.map(s=>[s.id,s.type,s.map??null])),lang);
  for(const quest of story.QUESTS){assert.ok(quest.title,lang+quest.id);for(const step of quest.steps){
   assert.ok(step.text,`${lang} ${quest.id}/${step.id} objective`);
   for(const id of [step.scene,...Object.values(step.dialogues??{})].filter(Boolean)){
    const lines=story.DIALOGUES[id];assert.ok(lines?.length,`${lang} ${id}`);assert.equal(lines.length,ko.DIALOGUES[id].length,lang+' '+id);
    for(const line of lines){assert.ok(line.text?.trim(),`${lang} ${id} has an empty line`);if(line.illustration)assert.ok(existsSync(new URL(line.illustration)),line.illustration);}
   }
   for(const target of step.targets??[])assert.ok(story.NPCS.some(npc=>npc.id===target),`${quest.id}/${step.id} talks to ${target}`);
  }}
 }
});
test('who stands in the party follows the story; Joachim is there until the dart, both walk again after the end',()=>{
 const {PARTY,QUESTS}=elenaJournal('ko'),at=(q,s)=>{const quest=QUESTS.find(row=>row.id===q);return rowAt(PARTY,QUESTS,quest,quest.steps.find(row=>row.id===s));};
 assert.deepEqual(at('E21','chief').members,['elena']);assert.deepEqual(at('E21','gate').members,['elena','joachim']);
 assert.deepEqual(at('E26','raid').members,['elena','joachim']);assert.deepEqual(at('E26','dart').members,['elena']);
 for(const id of ['E27','E28','E29','E30'])for(const step of QUESTS.find(q=>q.id===id).steps)assert.deepEqual(at(id,step.id).members,['elena'],id+'/'+step.id);
 assert.equal(at('E28','lab').dark,true);
 for(const row of PARTY)assert.ok(row.at==='#end'||placeIndex(QUESTS,row.at)>=0,row.at+' exists');
 assert.deepEqual(PARTY.find(row=>row.at==='#end').members,['elena','joachim']);
});
test('raids: what already fell stays fallen, and every queue matches its count',()=>{
 for(const quest of elenaJournal('ko').QUESTS)for(const step of quest.steps)if(step.raid){assert.equal(step.raid.queue.length,step.count,quest.id+'/'+step.id);assert.equal(raidPlan(step,2).queue.length,step.count-2);assert.ok(step.raid.hp<=.6,'two fight here: a foe has half its strength');}
});
test('told scenes and places on the map advance only by their own events',()=>{
 const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},log=createQuestLog({quests:elenaJournal('ko').QUESTS,storage,key:'t'});log.reset();
 assert.equal(log.step().id,'arrive');assert.equal(log.notify({type:'scene',id:'meet'}).changed,false);assert.equal(log.notify({type:'scene',id:'arrive'}).stepDone,true);assert.equal(log.step().id,'chief');
});
test('the chapter speaks with faces of its own: the saint before her fall is not the witch',()=>{
 assert.ok(PORTRAITS.saint&&PORTRAITS.saint!==PORTRAITS.elena);assert.ok(portraitFor('요아힘'));assert.ok(portraitFor('할리안'));
 const faces=Object.values(elenaJournal('ko').DIALOGUES).flat().filter(line=>line.who==='엘레나'&&!line.illustration);
 assert.ok(faces.length>10&&faces.every(line=>line.face==='saint'),'every spoken line of hers without a painting shows the saint');
});
test('no line of the chapter shows or tells the assault: a broken emblem is all there is',()=>{
 const text=JSON.stringify(elenaJournal('ko').DIALOGUES)+JSON.stringify(elenaJournal('en').DIALOGUES);
 assert.doesNotMatch(text,/강간|성폭행|겁탈|rape|assault/i);
 assert.match(readFileSync(new URL('../src/v03/data/chapter2-lines.js',import.meta.url),'utf8'),/성표/);
});
