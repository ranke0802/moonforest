// User, 2026-12-28: "갑자기 엘레나의 봄 설명에서 엘레나 초상화가뜸. 2장 플레이에서도 뜸. 없애줘." The notice of the next story had her face in a moon; cut short by the way
// home it waited, also across the title, and came up again in the middle of chapter 2. No notice of the play has a face now, and none goes from one record into the next.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {QUESTS} from '../src/v03/data/chapter1.js';
import {createRewardHud} from '../src/v03/reward-hud.js';
globalThis.playthroughLibrary=true;
const {harness,createPlayer,seedSlot,settle}=await import('./v03-playthrough.test.js');
const told={v:2,id:'#end',quest:QUESTS.length,step:0,count:0,done:[]};
const press=async(h,selector,times=12)=>{const button=h.document.querySelector(selector);assert.ok(button,selector+' is there');h.click(selector);await settle(times);};
const notice=h=>{const box=h.document.querySelector('.v03-boss');return box&&!box.hidden?box:null;};

test('the notice of the next story does not wait over the title for chapter 2, and shows no face where it belongs',{timeout:120000},async()=>{
 const seeded=seedSlot({cursor:told,map:'village'}),h=harness(seeded),notes=[],p=createPlayer(h,{notes});
 try{
  h.finishSplash();await h.reveal();await press(h,'[data-action="load"]');await press(h,'.v03-slot[data-slot="1"]');await press(h,'[data-chapter="1"]',40);p.frames(30);assert.equal(h.shell.screen,'play');
  h.shell.debug.bossClear();let seen=null;for(let i=0;i<900&&!(seen=notice(h))?.dataset.tone;i++)p.frames(2);
  assert.equal(seen?.dataset.tone,'moon','the next story is announced');assert.match(seen.textContent,/엘레나의 봄/);assert.equal(seen.querySelector('img'),null,'without a face');p.frames(20);
  // She goes to the title in the middle of it, and into chapter 2 on the same page.
  assert.equal(await h.shell.returnToTitle(),true);await settle();await press(h,'[data-action="load"]');await press(h,'.v03-slot[data-slot="1"]');await press(h,'[data-chapter="2"]',40);
  assert.equal(h.shell.screen,'play');assert.equal(h.save.meta().chapter,2);
  for(let i=0;i<120;i++){p.frames(6);await new Promise(resolve=>setTimeout(resolve,4));if(h.shell.story.dialogueOpen)await p.finish();const now=notice(h);assert.ok(!now||now.dataset.tone!=='moon','chapter 2 is announced in chapter 2');}
 }finally{h.shell.dispose?.();}
});
test('no notice of the play carries a picture of somebody: level, reward, special errand, boss, next story',()=>{
 const {document}=parseHTML('<html><body></body></html>'),hud=createRewardHud({doc:document,icon:doc=>doc.createElement('i')});
 hud.showLevel({level:3,points:1});hud.showReward({gold:5,xp:3});hud.showSpecial({kind:'accept',title:'x',subtitle:'y'});hud.showBoss({gold:1,items:{potion:1}});hud.showUnlock({kicker:'a',title:'b',name:'c',hint:'d',picture:'face.webp'});
 assert.equal(hud.root.querySelectorAll('img').length,0);assert.doesNotMatch(hud.root.innerHTML,/face/);hud.dispose();
 const css=readFileSync(new URL('../src/v03/reward-fx.css',import.meta.url),'utf8');assert.doesNotMatch(css,/v03-boss-face/);
});
