// 0.3 languages: every locale covers every ui key and every story id, and the
// runtime lays translations over the Korean source without losing structure.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LANGUAGES,t,tr,setPack,useLanguage,language,cloneChapter,localizeChapter,speaker,readLanguage,writeLanguage,LANG_KEY} from '../src/v03/i18n.js';
import ko from '../src/v03/locales/ko.js';
import * as chapter1 from '../src/v03/data/chapter1.js';

const others=LANGUAGES.filter(row=>row.id!=='ko').map(row=>row.id);
for(const id of others)test(`locale ${id} is complete`,async()=>{
 const pack=(await import(`../src/v03/locales/${id}.js`)).default,missing=[];
 for(const key of Object.keys(ko.ui))if(!(key in pack.ui))missing.push('ui:'+key);
 for(const key of Object.keys(pack.ui))if(!(key in ko.ui))missing.push('unknown ui:'+key);
 for(const [dialogue,lines] of Object.entries(chapter1.DIALOGUES)){const out=pack.story.dialogues[dialogue];if(out?.length!==lines.length)missing.push(`dialogue:${dialogue} (${out?.length}/${lines.length})`);}
 for(const quest of chapter1.QUESTS){
  const out=pack.story.quests[quest.id];if(!out?.title)missing.push('quest:'+quest.id);
  for(const step of quest.steps){if(!out?.steps?.[step.id])missing.push(`step:${quest.id}/${step.id}`);if(step.arrival&&!out?.arrivals?.[step.id])missing.push(`arrival:${quest.id}/${step.id}`);}
 }
 for(const errand of chapter1.ERRANDS){const out=pack.story.errands?.[errand.id];if(!out?.title)missing.push('errand:'+errand.id);for(const step of errand.steps)if(!out?.steps?.[step.id])missing.push(`errand step:${errand.id}/${step.id}`);}
 for(const hint of chapter1.COMBAT_HINTS)for(const key of ['text','keys','touch'])if(!pack.story.hints[hint.id]?.[key])missing.push(`hint:${hint.id}.${key}`);
 for(const tip of chapter1.TIPS)for(const key of ['title','keys','touch','text'])if(!pack.story.tips[tip.id]?.[key])missing.push(`tip:${tip.id}.${key}`);
 const speakers=new Set(Object.values(chapter1.DIALOGUES).flat().map(line=>line.who).filter(Boolean));
 for(const name of speakers)if(!pack.story.speakers[name])missing.push('speaker:'+name);
 if(!pack.story.endNote)missing.push('endNote');
 assert.deepEqual(missing,[]);
});
test('Korean is the source: params, particles, fallbacks',()=>{
 setPack('ko',ko);
 assert.equal(t('confirm.overwrite',{slot:2}),'2번 기록을 지우고 새로 시작합니다. 되돌릴 수 없습니다.');
 assert.equal(t('prompt.talkQuest',{name:'여관 주인'}),'여관 주인과 이야기하기');assert.equal(t('prompt.talkQuest',{name:'마부'}),'마부와 이야기하기');
 assert.equal(t('no.such.key'),'no.such.key');assert.equal(tr('검 공격'),'검 공격');assert.equal(speaker('마부'),'마부 · 군타','the driver is shown with his role and name (2026-12-09)');assert.equal(speaker('대장장이'),'대장장이 · 가릭');
});
test('a language pack translates story, ui and shared-game text in place',async()=>{
 const pack=(await import('../src/v03/locales/en.js')).default;setPack('en',pack);
 const content=cloneChapter(chapter1),quests=content.QUESTS;
 localizeChapter(content,chapter1);
 assert.equal(content.QUESTS,quests,'same objects: the quest log keeps its references');
 assert.equal(content.QUESTS[0].title,'The Wolf and the Wagon');assert.equal(content.DIALOGUES['driver-idle'][0].who,'마부','speaker keys stay Korean (portraits)');
 assert.equal(speaker('마부'),'Driver · Gunta');assert.equal(t('prompt.talkQuest',{name:'Driver · Gunta'}),'Talk to Driver · Gunta');
 assert.equal(tr('검 공격'),'Sword');assert.equal(tr('회복 2/4'),'Healing 2/4');assert.equal(tr('처음 보는 문장'),'처음 보는 문장');
 assert.equal(content.ERRANDS[1].title,'One Potion');assert.equal(content.ERRANDS[1].steps[0].text,'Brew a healing potion');assert.equal(content.DIALOGUES['herbalist-errand'][1].effects[0],'give:moon-herb:2','effects survive translation');
 assert.equal(chapter1.QUESTS[0].title,'늑대와 마차','the Korean source is untouched');
 setPack('ko',ko);localizeChapter(content,chapter1);assert.equal(content.QUESTS[0].title,'늑대와 마차','switching back restores Korean');
});
test('the chosen language is stored and validated',async()=>{
 const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))};
 assert.equal(readLanguage(storage),null);assert.equal(writeLanguage(storage,'xx'),false);
 assert.equal(writeLanguage(storage,'ja'),true);assert.equal(store.get(LANG_KEY),'ja');assert.equal(readLanguage(storage),'ja');
 assert.equal(await useLanguage('vi'),'vi');assert.equal(language(),'vi');assert.equal(t('menu.new'),'Chơi mới');
 assert.equal(await useLanguage('nope'),'ko');assert.equal(t('menu.new'),'새로하기');
});

// U52 (2026-11-29): the paused meter was English in every language. A critical hit keeps the word
// "Critical" everywhere (user, 2026-11-29 18:14; U54 had localized it).
test('the paused meter comes in the player\'s language; a critical hit reads Critical',async()=>{
 const {createDamageNumbers}=await import('../src/damage-numbers.js');
 for(const lang of ['en','ja','vi','zh']){
  const pack=(await import(`../src/v03/locales/${lang}.js`)).default;
  for(const key of ['일시정지','실행 오류','치명타'])assert.ok(pack.legacy[key],lang+' '+key);
 }
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.doesNotMatch(main,/'Paused'/);assert.doesNotMatch(main,/criticalLabel/,'the damage numbers keep their own word, Critical');
 assert.equal(typeof createDamageNumbers,'function');
});

// 2026-12-23: two tables for the same words. The shared game's list had "몬트하임 마을" twice; the later one won without
// a word, and the map said "Monthaim Village" where the menus say "Mondheim Village".
test('a key stands once in a locale file, and a place has one name everywhere',async()=>{
 const doubled=(source)=>{
  // Keys of every object literal; strings, comments and regular expressions are stepped over.
  const stack=[],out=[];let i=0;
  const text=quote=>{let k=i+1;while(source[k]!==quote){if(source[k]==='\\')k++;k++;}const value=source.slice(i+1,k).replace(/\\(.)/g,'$1');i=k+1;return value;};
  const key=name=>{let k=i;while(/\s/.test(source[k]))k++;const own=stack.at(-1);if(source[k]!==':'||!own)return;if(own.has(name))out.push(name);own.add(name);};
  while(i<source.length){
   const c=source[i];
   if(c==='/'&&source[i+1]==='/'){while(i<source.length&&source[i]!=='\n')i++;}
   else if(c==='/'&&source[i-1]==='['){let k=i+1,set=false;while(source[k]!=='/'||set){if(source[k]==='\\')k++;else if(source[k]==='[')set=true;else if(source[k]===']')set=false;k++;}i=k+1;}
   else if(c==="'"||c==='"'||c==='`')key(text(c));
   else if(c==='{'){stack.push(new Set());i++;}
   else if(c==='['||c==='('){stack.push(null);i++;}
   else if(c==='}'||c===']'||c===')'){stack.pop();i++;}
   else if(/[A-Za-z_$]/.test(c)){const word=/^[\w$]+/.exec(source.slice(i,i+80))[0];i+=word.length;key(word);}
   else i++;
  }
  return out;
 };
 assert.deepEqual(doubled("export default {a:1,b:[{a:2}],'a':3}"),['a'],'the reader finds one');
 for(const {id} of LANGUAGES){
  assert.deepEqual(doubled(readFileSync(new URL(`../src/v03/locales/${id}.js`,import.meta.url),'utf8')),[],id);
  if(id==='ko')continue;
  const pack=(await import(`../src/v03/locales/${id}.js`)).default;
  for(const place of ['village','plains','v3','v4','v5'].map(end=>'place.warrior-'+end).filter(name=>ko.ui[name]))assert.equal(pack.legacy[ko.ui[place]],pack.ui[place],id+' '+place);
 }
 for(const id of ['en','vi'])assert.doesNotMatch(readFileSync(new URL(`../src/v03/locales/${id}.js`,import.meta.url),'utf8'),/Montheim|Monthaim|Halion/,id);
 const enPack=(await import('../src/v03/locales/en.js')).default;
 assert.equal(enPack.story.speakers['리카'],'Mercenary · Rika');
 assert.equal(enPack.story.speakers['나'],'Mercenary · Rika');
 assert.equal(enPack.story.speakers['요아힘'],'Swordsman · Joachim');
});
