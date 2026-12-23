import test from 'node:test';
import assert from 'node:assert/strict';
import {anewDone,openChapterTrial,trialChapter} from '../src/v03/chapter-trial.js';
import {createSaveSession,readSlotIndex,slotStorage} from '../src/v03/save-slots.js';
import {CHAPTER_KITS} from '../src/v03/data/chapter-kits.js';
import {createTownEconomy} from '../src/v03/town-economy.js';
import {recordedQuestIds} from '../src/v03/character-progression.js';
import {GoldLoot} from '../src/gold-loot.js';
import {chapterProgress,questKey} from '../src/v03/chapter-progress.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {QUESTS} from '../src/v03/data/chapter1.js';
import {parseHTML} from 'linkedom';
import {createChapterEnd} from '../src/v03/chapter-end.js';
import {LANGUAGES,useLanguage} from '../src/v03/i18n.js';

function memory(rows={}){
 const map=new Map(Object.entries(rows));
 return {get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:key=>map.has(key)?map.get(key):null,setItem(key,value){map.set(key,String(value));},removeItem(key){map.delete(key);},rows:()=>Object.fromEntries(map)};
}
const E='moonforest-0.4';
test('?chapter=2 opens the chapter in a space of its own: the real records stay byte for byte',()=>{
 const raw=memory({[E+':slots:v1']:JSON.stringify({2:{slot:2,used:true,chapter:1,title:'x',level:9,savedAt:5}}),[E+':slot2:v03-story-v1']:'{"quest":3}',[E+':slot2:moonforest-gold-ledger-v1']:'{"version":1,"balance":900}',[E+':slot2:v03-tips-v1']:'["move"]',other:'1'}),before=raw.rows();
 assert.equal(openChapterTrial({raw,edition:E,search:''}),null);assert.deepEqual(raw.rows(),before);
 for(const bad of ['?chapter=1','?chapter=3','?chapter=x'])assert.equal(trialChapter(bad),null,bad);
 const trial=openChapterTrial({raw,edition:E,search:'?noshell=1&chapter=2',now:()=>77});
 assert.deepEqual(trial,{chapter:2,edition:E+'-ch2',fresh:true});
 for(const [key,value] of Object.entries(before))assert.equal(raw.getItem(key),value,key+' untouched');
 const save=createSaveSession({local:raw,session:memory(),edition:trial.edition});
 assert.equal(save.bindTo(1),true);assert.equal(save.meta().chapter,2);assert.equal(save.meta().level,CHAPTER_KITS[2].level);
 assert.equal(save.journey.getItem('v03-tips-v1'),'["move"]','the hints already read come along');
 assert.equal(save.journey.getItem('moonforest-gold-ledger-v1'),null,'what Rika carries does not');
 const progress=chapterProgress(save.journey,{1:QUESTS,2:elenaJournal('ko').QUESTS});
 assert.equal(progress.id,2);assert.equal(progress.available(2),true);assert.equal(save.journey.getItem(questKey(2)),null,'from its first step');
 save.journey.setItem(questKey(2),'{"quest":4}');
 assert.equal(openChapterTrial({raw,edition:E,search:'?chapter=2'}).fresh,false);assert.equal(save.journey.getItem(questKey(2)),'{"quest":4}','a reload goes on');
});
// User 2026-12-24: "특정링크로 들어가면 기존 저장 관계없이 이어하기로 2장 처음부터 플레이 가능하게 해줘".
test('?chapter=2&new=1 begins the chapter again over whatever was played there, once',()=>{
 const raw=memory({[E+':slot1:v03-story-v1']:'{"quest":3}'});openChapterTrial({raw,edition:E,search:'?chapter=2'});
 const save=createSaveSession({local:raw,session:memory(),edition:E+'-ch2'});save.bindTo(1);save.journey.setItem(questKey(2),'{"quest":4}');raw.setItem(E+'-ch2:slot2:v03-story-v1','x');
 const again=openChapterTrial({raw,edition:E,search:'?chapter=2&new=1'});assert.equal(again.fresh,true);
 assert.equal(raw.getItem(E+'-ch2:slot2:v03-story-v1'),null);assert.equal(save.journey.getItem(questKey(2)),null,'from its first step');assert.equal(raw.getItem(E+':slot1:v03-story-v1'),'{"quest":3}','the real record stays');
 const win=href=>({location:{href},history:{state:null,replaceState(_s,_t,url){win.last=String(url);this.owner.location.href=String(url);}}}),game=win('https://x.y/moonforest-0.4.html?chapter=2&new=1&rev=a'),shell=win('https://x.y/moonforest-shell.html?chapter=2&new=1&game=g');
 game.history.owner=game;shell.history.owner=shell;game.parent=shell;anewDone(game);
 assert.equal(game.location.href,'https://x.y/moonforest-0.4.html?chapter=2&rev=a');assert.equal(shell.location.href,'https://x.y/moonforest-shell.html?chapter=2&game=g');
 save.journey.setItem(questKey(2),'{"quest":1}');assert.equal(openChapterTrial({raw,edition:E,search:new URL(game.location.href).search}).fresh,false,'a reload goes on');
});
test('a browser without a record gets one that starts the chapter',()=>{
 const raw=memory(),trial=openChapterTrial({raw,edition:E,search:'?chapter=2'});
 assert.equal(trial.fresh,true);assert.equal(readSlotIndex(raw,trial.edition)[0].used,true);assert.equal(readSlotIndex(raw,E)[0].used,false);
 assert.equal(JSON.parse(raw.getItem(E+'-ch2:slot1:v03-story-v1')).id,'#end');
});
test('the old journal chapter does not count as the new one told',()=>{
 const store=memory({'v03-chapters-v1':JSON.stringify({id:2,done:[1,2],places:{}}),'v03-story-chapter-2':'{"quest":2,"step":0}'}),sets={1:QUESTS,2:elenaJournal('ko').QUESTS};
 const progress=chapterProgress(store,sets);assert.equal(progress.id,2);assert.deepEqual([...progress.done],[1]);
 store.setItem(questKey(2),JSON.stringify({v:2,id:'#end',quest:10,step:0,count:0,done:[]}));assert.deepEqual([...chapterProgress(store,sets).done].sort(),[1,2]);
});
// User 2026-12-22: "2장 들어왔는데 1장에 리카가 가지고 있던 장비 모두 가지고 있어 … 1장이랑 2장 장비 분리해야해."
test('each chapter has a bag, gold, growth, place, horse and broken scenery of its own in one record',()=>{
 const raw=memory(),journey=slotStorage(raw,'e',1),wallet=new GoldLoot({storage:journey}),town=createTownEconomy(wallet,{}),LEDGER='moonforest-gold-ledger-v1';
 assert.equal(town.gainExperience(500),500);wallet.creditCumulative('q',90);
 journey.setItem('v03-destroyed-v1:village:gate','1');journey.setItem('v03:stable:horse','1');journey.setItem('v03-tips-v1','["move"]');
 const rika=raw.getItem('e:slot1:'+LEDGER),revision=journey.bindingRevision;assert.ok(rika);
 // Another reader of the same record moves it on (the chapter list does): everyone who holds this storage follows.
 slotStorage(raw,'e',1).setItem('v03-chapters-v1',JSON.stringify({id:2,done:[1]}));
 assert.equal(journey.chapter,2);assert.notEqual(journey.bindingRevision,revision,'what is kept in memory is read again');
 assert.deepEqual(journey.keysStartingWith('v03-destroyed-v1:'),[]);assert.equal(journey.getItem('v03:stable:horse'),null);assert.equal(journey.getItem('v03-tips-v1'),'["move"]','what the player knows stays');
 wallet.reload();town.reset({});const kit=CHAPTER_KITS[2];
 assert.equal(town.begin(kit),true);assert.equal(town.begin(kit),false,'once');
 assert.equal(town.progression.level,kit.level);assert.equal(town.gold,kit.gold);assert.deepEqual({...town.state.bag},{...kit.bag});assert.equal(town.state.equipped.armor,'leather-coat');
 assert.equal(raw.getItem('e:slot1:'+LEDGER),rika,'hers is untouched');assert.ok(raw.getItem('e:slot1:ch2:'+LEDGER));
 // Back in chapter 1 everything is as she left it.
 journey.setItem('v03-chapters-v1',JSON.stringify({id:1,done:[1]}));wallet.reload();town.reset({});
 assert.equal(wallet.balance,90);assert.equal(town.progression.totalXp,500);assert.deepEqual(journey.keysStartingWith('v03-destroyed-v1:'),['v03-destroyed-v1:village:gate']);assert.equal(journey.getItem('v03:stable:horse'),'1');
});
test('a chapter grows by its own story only',()=>{
 const end=JSON.stringify({v:2,id:'#end',quest:99,step:0,count:0,done:[]}),E2=elenaJournal('ko').QUESTS,store=memory({[questKey(1)]:end,[questKey(2)]:JSON.stringify({v:2,id:E2[2].id,quest:2,step:0,count:0,done:[]}),'v03-errands-v1':JSON.stringify({finished:['S01']})});
 assert.deepEqual(recordedQuestIds(store,{2:E2}),[E2[0].id,E2[1].id]);
 const one=recordedQuestIds(store,{1:QUESTS});assert.ok(one.includes('M01')&&one.includes('S01')&&!one.some(id=>id.startsWith('E')));
});

// The card at the end of a chapter said "level, gear and gold carry over" after the chapters had been given a bag each.
test('the end card says what the test above shows: each chapter keeps its own things',async()=>{
 const {document}=parseHTML('<html><body></body></html>'),said={ko:/장마다 따로/,en:/own level, gear and gold/,ja:/章ごとに別々/,vi:/riêng cho từng chương/,zh:/按章节分别/};
 try{
  for(const {id} of LANGUAGES)for(const chapter of [1,2]){
   await useLanguage(id);const card=createChapterEnd({doc:document,go(){},toTitle(){}});card.open(chapter);
   assert.match(document.querySelector('.v03-chapter-end-note').textContent,said[id],id+' '+chapter);card.close();assert.equal(document.querySelector('.v03-chapter-end'),null);
  }
 }finally{await useLanguage('ko');}
});
