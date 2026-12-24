// "직함 · 이름" for the heroes as for everybody else, and a captain who is not replaced (user 2026-12-24).
import test from 'node:test';
import assert from 'node:assert/strict';
import {speaker,setCalled,useLanguage} from '../src/v03/i18n.js';
import {createQuestLog} from '../src/v03/quests.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {DIALOGUES} from '../src/v03/data/chapter1.js';
import {portraitFor} from '../src/v03/portraits.js';

const LANGS=['ko','en','ja','zh','vi'];
const store=()=>{const rows=new Map();return {getItem:key=>rows.get(key)??null,setItem:(key,value)=>rows.set(key,value),removeItem:key=>rows.delete(key)};};
test('every language gives the heroes a title, and keeps the bare name where there is none',async()=>{
 for(const lang of LANGS){
  await useLanguage(lang);setCalled(null);
  for(const name of ['나','리카','요아힘','할리안','촌장','마부'])assert.match(speaker(name),/^\S.* · \S/,lang+' '+name);
  assert.equal(speaker('나'),speaker('리카'));assert.doesNotMatch(speaker('엘레나'),/·/,'the witch of chapter 1 has no office');
 }
 await useLanguage('ko');
 assert.deepEqual(['나','요아힘','할리안'].map(speaker),['중급 용병 · 리카','중급 검사 · 요아힘','수비대장 · 할리안']);
});
test('Elena is the apprentice saint until she gives herself away, also after a reload, and again in the last spring',async()=>{
 await useLanguage('ko');const {QUESTS,CALLED}=elenaJournal('ko');
 for(const [at,name] of [['E21','견습성녀 · 엘레나'],['E26','견습성녀 · 엘레나'],['E31','견습성녀 · 엘레나'],['E32','엘레나'],['E34','엘레나'],['#end','견습성녀 · 엘레나']]){
  const storage=store();storage.setItem('k',JSON.stringify({v:2,id:at,quest:at==='#end'?QUESTS.length:QUESTS.findIndex(quest=>quest.id===at),step:0,count:0,done:[]}));
  const log=createQuestLog({quests:QUESTS,storage,key:'k'});log.load();setCalled(who=>CALLED(who,log));assert.equal(speaker('엘레나'),name,at);assert.equal(speaker('요아힘'),at==='E21'?'중급 검사 · 요아힘':'요아힘');assert.equal(speaker('할리안'),'수비대장 · 할리안');
 }
 setCalled(null);assert.ok(portraitFor('엘레나')&&portraitFor('요아힘'),'the picture goes by the speaker’s own key');
});
// "할리안은 촌장이 요아힘을 마을 수비대장으로 내정했다는걸 알고 그 전에 요아힘에게 마비침을 쏜거야": nobody is named captain, and he has heard it.
test('the chief tells Joachim alone what he means to do; Halian knows before the day comes',()=>{
 for(const lang of LANGS){
  const {DIALOGUES:told,QUESTS}=elenaJournal(lang),lines=told['c2-captain'];assert.equal(lines.filter(line=>line.who==='할리안').length,0,'he has not accepted anything');
  assert.deepEqual(lines.map(line=>line.who),['촌장','촌장','요아힘','촌장','엘레나']);assert.equal(told['c2-your-back'].at(-1).who,'할리안');
  assert.deepEqual(QUESTS.find(quest=>quest.id==='E26').steps.map(step=>step.id),['plan','raid','captain','back'],'records keep their place');
 }
 const text=JSON.stringify(elenaJournal('ko').DIALOGUES);assert.equal(text.match(/수비대장/g).length,1,'only the chief’s plan speaks of it');assert.doesNotMatch(text,/대장님|대장이 되/);
 for(const name of ['aside'])assert.ok(STAGE_SETS.council.cams[name]);
 assert.doesNotMatch(JSON.stringify(DIALOGUES),/수비대장이었지|지휘를 그 아이에게 맡겼/);
});
