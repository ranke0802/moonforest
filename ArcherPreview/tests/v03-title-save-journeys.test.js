import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {setTimeout as delay} from 'node:timers/promises';
import {setupV03} from '../src/v03/boot.js';
import {CHAPTERS,questKey} from '../src/v03/chapter-progress.js';
import {chapterWords} from '../src/v03/chapter-select.js';
import {LANGUAGES,useLanguage,t,writeLanguage} from '../src/v03/i18n.js';
import {createSaveSession,slotStorage,writeSlotMeta} from '../src/v03/save-slots.js';
import {QUESTS} from '../src/v03/data/chapter1.js';
import {setTypewriterEnabled} from '../src/v03/typewriter.js';
import {GoldLoot,GOLD_LEDGER_KEY} from '../src/gold-loot.js';

const edition='moonforest-0.4';
const oldWallet=slot=>JSON.stringify({version:1,balance:slot*300,credits:{},town:{bag:{'bronze-blade':1,potion:slot+1},equipped:{sword:'bronze-blade'}}});
const turn=()=>new Promise(resolve=>setImmediate(resolve));
const noop=()=>{};
function memory(){
  const data=new Map();
  return {get length(){return data.size;},key:i=>Array.from(data.keys())[i],getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k),snapshot:()=>Object.fromEntries(data)};
}
function html(){
  return parseHTML('<html><body><main id="app"><canvas id="viewport"></canvas></main></body></html>');
}
function saved(local,slot,{cleared=false,chapter=1,quest=1,character='warrior-v3'}={}){
  writeSlotMeta(local,edition,slot,{chapter,character,playSeconds:480+slot,savedAt:27,createdAt:11});
  const progress=slotStorage(local,edition,slot);
  progress.setItem(GOLD_LEDGER_KEY,oldWallet(slot));
  progress.setItem(questKey(1),JSON.stringify({quest:cleared?QUESTS.length:quest,step:0,count:0,done:[]}));
  if(chapter===2){
    progress.setItem('v03-chapters-v1',JSON.stringify({id:2,done:[1]}));
    progress.setItem(questKey(2),JSON.stringify({quest,step:0,count:0,done:[]}));
  }
}
async function game(context,local,language='ko'){
  const {document,window}=html(),session=memory(),languageStore=memory();
  writeLanguage(languageStore,language);
  const save=createSaveSession({edition,local,session,now:()=>120});
  const wallet=new GoldLoot({storage:save.journey});
  const state={ready:true,character:'warrior-plains',mapId:'great-plains'}, calls=[];
  const player={position:{x:0,z:0}};
  const battle={encounters:[],combat:{maxHp:500,hp:500},combatCount:0,livingCount:0,
    summon:async()=>true,resetBattle:noop};
  setTypewriterEnabled(false);
  const shell=setupV03({root:document.getElementById('app'),languageStorage:languageStore,save,battle,
    world:{camera:{alpha:1,beta:1,radius:14},scene:{isDisposed:false},terrain:{heightAt:()=>0},navigation:{free:()=>true,path:()=>[]}},
    getState:()=>state,getPlayer:()=>player,getController:()=>({}),wait:async()=>{},
    input:{setSuspended:noop},actions:{move:noop,attack:noop,dodge:noop,guard:noop},
    createVisual:()=>({place:noop,dispose:noop}),createGuide:null,createMarkers:null,
    placeProps:async()=>true,resetStage:noop,startWorld:noop,stopWorld:noop,
    reloadProgress:()=>{wallet.reload();calls.push(['reload',save.slot]);return true;},
    restartProgress:()=>{wallet.reload();calls.push(['restart',save.slot]);return true;},
    travel:async character=>{state.character=character;state.mapId=({'warrior-v3':'village','warrior-v5':'witch-cave','warrior-plains':'great-plains'})[character];return true;}});
  // Slot journeys have no Babylon scene. The opening model gate has its own integration tests.
  shell.story.prepareOpeningCast=async map=>shell.story.prepare(map);
  context.after(()=>shell.dispose());
  for(let i=0;i<5;i++){await turn();shell.update(.4);}
  await turn();
  assert.equal(shell.screen,'title');
  const find=selector=>document.querySelector(selector);
  const click=async selector=>{
    const button=find(selector);assert.ok(button,'expected button '+selector);
    assert.equal(button.disabled,false,'button must be usable '+selector);
    button.dispatchEvent(new window.Event('click',{bubbles:true}));await turn();
  };
  const escape=async()=>{
    const event=new window.Event('keydown',{bubbles:true,cancelable:true});event.key='Escape';
    document.dispatchEvent(event);await turn();
  };
  const playing=async()=>{
    for(let i=0;i<150&&shell.screen!=='play';i++)await delay(4);
    assert.equal(shell.screen,'play');
  };
  return {shell,find,click,escape,save,session,state,calls,playing,wallet};
}

for(const {id} of LANGUAGES){
  test('title, slot, overwrite and chapter pickers use the chosen '+id+' language',async context=>{
    await useLanguage(id);
    const local=memory();saved(local,1);
    const h=await game(context,local,id);
    for(const action of ['new','load','gallery','settings','quit']){
      const button=h.find('[data-action="'+action+'"]');
      assert.equal(button.textContent,t('menu.'+action),action+' should describe its actual action');
    }
    await h.click('[data-action="new"]');
    assert.equal(h.find('.v03-panel-title').textContent,t('menu.new'));
    await h.click('[data-slot="1"]');
    assert.equal(h.find('.v03-panel-title').textContent,t('confirm.overwriteTitle'));
    assert.equal(h.find('.v03-panel-accept').textContent,t('confirm.overwriteAccept'));
    await h.click('.v03-panel-accept');
    const words=chapterWords(id);
    assert.match(h.find('[data-chapter="1"]').textContent,new RegExp(words.chapters[0]));
    assert.equal(h.find('[data-chapter="3"]'),null,'a chapter that cannot be played yet is not offered');
    await h.escape();
    if(h.find('[data-slot="1"]'))await h.escape();
    await h.click('[data-action="load"]');
    assert.equal(h.find('.v03-panel-title').textContent,t('menu.load'));
    await h.click('[data-slot="1"]');
    assert.ok(h.find('[data-chapter="2"]').textContent.includes(words.locked));
  });
}

for(const {id} of LANGUAGES)test('a first visit is asked for a chapter, not for one of three empty places, and is told which comes first: '+id,async context=>{
  await useLanguage(id);
  const local=memory(), h=await game(context,local,id), boot=h.save.slot, words=chapterWords(id);
  await h.click('[data-action="new"]');
  // Until 2026-12-30 an entirely empty device had to show the slot picker first. With one record it still does (below).
  assert.equal(h.find('[data-slot]'),null,'nothing is saved: there is nothing to choose between');
  assert.equal(h.find('.v03-panel-title').textContent,words.menu);
  assert.equal(h.find('[data-chapter="1"]').disabled,false);
  assert.equal(h.find('[data-chapter="2"]').disabled,false,'a new game may begin in either chapter (0.4)');
  assert.equal(h.find('[data-chapter="1"] .v03-slot-detail').textContent,words.newSlot);
  assert.equal(h.find('[data-chapter="2"] .v03-slot-detail').textContent,words.after[2],'but the first is told first');
  assert.ok(h.save.index().every(meta=>!meta.used),'previewing a chapter creates no save');
  await h.escape();
  assert.equal(h.shell.screen,'title');assert.ok(h.save.index().every(meta=>!meta.used),'and backing out leaves nothing');
  await h.click('[data-action="new"]');await h.click('[data-chapter="1"]');await h.playing();
  assert.equal(boot,1);assert.equal(h.save.slot,1);
  assert.deepEqual(h.save.index().map(meta=>meta.used),[true,false,false],'the record goes into the first place');
  assert.equal(h.shell.story.log.quest().id,'M00');
});

// Author, 2026-12-31: "저장이 없으면 건너뛰기". The page may still be bound to the place of a record that was played on it and deleted since.
for(const held of [1,2,3])test('no record is left: the chapters come at once and the new record goes into the first place, with nothing of the one deleted from place '+held,async context=>{
  await useLanguage('ko');
  const local=memory();saved(local,held,{quest:3});
  const h=await game(context,local);
  await h.click('[data-action="load"]');await h.click('[data-slot="'+held+'"]');await h.click('[data-chapter="1"]');await h.playing();await turn();
  assert.equal(h.save.slot,held);assert.equal(h.wallet.balance,held*300);
  for(let i=0;i<100&&!await h.shell.returnToTitle();i++)await delay(4);
  assert.equal(h.shell.screen,'title');
  // Back on the title with a record: the places first, as ever, and Escape leads back to the menu.
  await h.click('[data-action="new"]');assert.ok(h.find('[data-slot="'+held+'"]'),'one record is here: the places are shown');
  await h.escape();assert.equal(h.find('.v03-panel').hidden,true);assert.equal(h.shell.screen,'title');
  await h.click('[data-action="load"]');await h.click('[data-transfer="delete"][data-transfer-slot="'+held+'"]');await h.click('.v03-panel-accept');
  assert.ok(h.save.index().every(meta=>!meta.used));
  await h.escape();await h.click('[data-action="new"]');
  assert.equal(h.find('[data-slot]'),null,'nothing is saved any more');assert.ok(h.find('[data-chapter="1"]'));
  // The panel's own way back does the same as Escape: the menu, nothing begun.
  await h.click('.v03-panel .v03-panel-back');
  assert.equal(h.find('.v03-panel').hidden,true);assert.equal(h.shell.screen,'title');assert.ok(h.save.index().every(meta=>!meta.used));
  await h.click('[data-action="new"]');await h.click('[data-chapter="1"]');await h.playing();
  assert.equal(h.save.slot,1);assert.deepEqual(h.save.index().map(meta=>meta.used),[true,false,false]);
  assert.equal(h.wallet.balance,0,'the gold of the deleted record is not carried into the new one');
  assert.equal(h.shell.story.log.quest().id,'M00');
});

test('with one record the places are shown as ever, and an empty one can be taken without touching it',async context=>{
  const local=memory();saved(local,1,{quest:3});
  const h=await game(context,local), neighbour=h.save.index()[0];
  await h.click('[data-action="new"]');
  assert.deepEqual([1,2,3].map(slot=>h.find('[data-slot="'+slot+'"]').disabled),[false,false,false]);
  await h.click('[data-slot="3"]');await h.click('[data-chapter="1"]');await h.playing();
  assert.equal(h.save.slot,3);
  assert.deepEqual(h.save.index().map(meta=>meta.used),[true,false,true]);
  assert.deepEqual(h.save.index()[0],neighbour);
  assert.equal(h.shell.story.log.quest().id,'M00');
});

test('rejecting overwrite and cancelling after accepting both leave every old slot byte-for-byte intact',async context=>{
  const local=memory();saved(local,1,{cleared:true});saved(local,2);
  const h=await game(context,local), before=local.snapshot();
  await h.click('[data-action="new"]');await h.click('[data-slot="1"]');
  assert.ok(h.find('.v03-panel-accept'),'overwrite is confirmed before choosing the new chapter');
  await h.click('.is-confirm .v03-panel-back');
  assert.deepEqual(local.snapshot(),before);assert.equal(h.save.slot,3);
  // Either returning to title or stepping back one level is safe.
  if(!h.find('[data-slot="1"]'))await h.click('[data-action="new"]');
  await h.click('[data-slot="1"]');await h.click('.v03-panel-accept');
  assert.ok(h.find('[data-chapter="1"]'));
  await h.escape();
  assert.deepEqual(local.snapshot(),before);assert.equal(h.save.slot,3);
  assert.deepEqual(h.session.snapshot(),{});assert.deepEqual(h.calls,[]);
});

test('confirmed overwrite starts fresh in precisely the selected slot, preserving the neighbouring save',async context=>{
  const local=memory();saved(local,1,{quest:3});saved(local,2);
  const h=await game(context,local), neighbour=h.save.index()[1];
  await h.click('[data-action="new"]');await h.click('[data-slot="1"]');await h.click('.v03-panel-accept');
  assert.equal(h.save.inspectSlot(1).getItem(GOLD_LEDGER_KEY),oldWallet(1));
  await h.click('[data-chapter="1"]');await h.playing();
  assert.equal(h.save.slot,1);assert.equal(h.shell.story.log.quest().id,'M00');
  assert.equal(h.save.journey.getItem(GOLD_LEDGER_KEY),null);assert.equal(h.wallet.balance,0);
  assert.deepEqual(h.save.index()[1],neighbour);
  assert.equal(h.save.inspectSlot(2).getItem(GOLD_LEDGER_KEY),oldWallet(2));
  assert.equal(h.save.index()[2].used,false);
});

test('load previews the selected slot, can cancel, and opens the actual second-chapter journal in its saved region',async context=>{
  const local=memory();saved(local,1,{quest:2});saved(local,2,{cleared:true,chapter:2,quest:1,character:'warrior-v5'});
  const h=await game(context,local), before=local.snapshot();
  await h.click('[data-action="load"]');
  assert.equal(h.find('[data-slot="3"]').disabled,true);
  await h.click('[data-slot="1"]');
  const second=h.find('[data-chapter="2"]');
  assert.ok(second,'load must show the selected slot’s chapter picker before binding');
  assert.equal(second.disabled,true);
  await h.escape();assert.deepEqual(local.snapshot(),before);assert.equal(h.save.slot,3);
  if(!h.find('[data-slot="2"]'))await h.click('[data-action="load"]');
  await h.click('[data-slot="2"]');
  assert.equal(h.find('[data-chapter="2"]').disabled,false);
  for(const row of CHAPTERS.filter(row=>!row.entry))assert.equal(h.find('[data-chapter="'+row.id+'"]'),null);
  assert.equal(h.save.slot,3);assert.deepEqual(local.snapshot(),before);
  await h.click('[data-chapter="2"]');await h.playing();await turn();
  assert.equal(h.save.slot,2);assert.equal(h.save.meta().chapter,2);
  assert.equal(h.shell.story.log.quest().id,'E22');
  assert.equal(h.state.mapId,'witch-cave');assert.deepEqual(h.calls,[['reload',2]]);
  // Chapter 2's people have a bag of their own (0.4, user 2026-12-22); what chapter 1 left in this record stays there.
  assert.equal(h.save.journey.getItem(GOLD_LEDGER_KEY),null);assert.equal(h.wallet.balance,0);
  assert.equal(Object.entries(local.snapshot()).find(([key])=>key.endsWith('slot2:'+GOLD_LEDGER_KEY))?.[1],oldWallet(2));
  assert.equal(h.save.inspectSlot(1).getItem(GOLD_LEDGER_KEY),oldWallet(1));
});

// U36 (2026-11-29 player review): a record begun from the chapter list in English kept "The Warrior"
// (no quest key) in its slot after the player switched to Korean.
test('a slot without a quest key reads as its chapter in the current language',async context=>{
  await useLanguage('ko');
  const local=memory();saved(local,1);
  writeSlotMeta(local,edition,1,{chapter:1,character:'warrior-v3',title:chapterWords('en').chapters[0],titleKey:'',playSeconds:481,savedAt:27,createdAt:11});
  const h=await game(context,local,'ko');
  await h.click('[data-action="load"]');
  const title=h.find('[data-slot="1"] .v03-slot-title').textContent;
  assert.ok(title.includes(chapterWords('ko').chapters[0]),title);
  assert.ok(!title.includes(chapterWords('en').chapters[0]),title);
});
