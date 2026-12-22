import test from 'node:test';
import assert from 'node:assert/strict';
import {openChapterTrial,trialChapter} from '../src/v03/chapter-trial.js';
import {createSaveSession,readSlotIndex} from '../src/v03/save-slots.js';
import {chapterProgress,questKey} from '../src/v03/chapter-progress.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {QUESTS} from '../src/v03/data/chapter1.js';

function memory(rows={}){
 const map=new Map(Object.entries(rows));
 return {get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:key=>map.has(key)?map.get(key):null,setItem(key,value){map.set(key,String(value));},removeItem(key){map.delete(key);},rows:()=>Object.fromEntries(map)};
}
const E='moonforest-0.4';
test('?chapter=2 opens the chapter in a space of its own: the real records stay byte for byte',()=>{
 const raw=memory({[E+':slots:v1']:JSON.stringify({2:{slot:2,used:true,chapter:1,title:'x',level:9,savedAt:5}}),[E+':slot2:v03-story-v1']:'{"quest":3}',[E+':slot2:v03-town']:'{"bag":{"wolf-hide":4}}',other:'1'}),before=raw.rows();
 assert.equal(openChapterTrial({raw,edition:E,search:''}),null);assert.deepEqual(raw.rows(),before);
 for(const bad of ['?chapter=1','?chapter=3','?chapter=x'])assert.equal(trialChapter(bad),null,bad);
 const trial=openChapterTrial({raw,edition:E,search:'?noshell=1&chapter=2',now:()=>77});
 assert.deepEqual(trial,{chapter:2,edition:E+'-ch2',fresh:true});
 for(const [key,value] of Object.entries(before))assert.equal(raw.getItem(key),value,key+' untouched');
 const save=createSaveSession({local:raw,session:memory(),edition:trial.edition});
 assert.equal(save.bindTo(1),true);assert.equal(save.meta().chapter,2);assert.equal(save.meta().level,9);
 assert.equal(save.journey.getItem('v03-town'),'{"bag":{"wolf-hide":4}}','what she carries comes along');
 const progress=chapterProgress(save.journey,{1:QUESTS,2:elenaJournal('ko').QUESTS});
 assert.equal(progress.id,2);assert.equal(progress.available(2),true);assert.equal(save.journey.getItem(questKey(2)),null,'from its first step');
 save.journey.setItem(questKey(2),'{"quest":4}');
 assert.equal(openChapterTrial({raw,edition:E,search:'?chapter=2'}).fresh,false);assert.equal(save.journey.getItem(questKey(2)),'{"quest":4}','a reload goes on');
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
