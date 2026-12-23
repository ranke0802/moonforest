// Places where the story could have stopped for good (audit, 2026-12-23). Every one of these was written first and failed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createChapter2,play,useFrameClock} from './helpers/chapter2-fixture.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';

const quiet=t=>{const real=console.warn;console.warn=(...a)=>{if(!/unavailable|skipped/.test(String(a[0])))real(...a);};t.after(()=>{console.warn=real;});};
const STEPS=elenaJournal('ko').QUESTS.flatMap(quest=>quest.steps.map(step=>({key:quest.id+'/'+step.id,step})));

// "Close the wound", three times in vain, and Tab with nobody there: after the key a line is spoken. Leaving for the title
// (or the map) in that line took the words away without a word to the one who waited for their end.
test('to the title after the key was pressed, at any moment of what follows: the step can still be finished',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);
 for(const {key,step} of STEPS)if(step.beat)for(const wait of [1,20,45,70,120]){
  const g=createChapter2({at:key});
  try{
   assert.ok(await g.until(()=>g.director.waiting,600),key);g.click('.v04-beat');await g.frames(wait);if(g.key()!==key)continue;
   g.title();await g.frames(3);g.resume();await g.frames(4);
   assert.ok(await play(g),`${key} after ${wait} frames`);
  }finally{g.dispose();}
 }
});
// His last fight and Rika's bout end in the dark, seconds after the last blow. The title in those seconds must not go dark
// by itself, and the story must not be moved on behind it.
test('to the title while a fight is going dark: the title stays light, the step waits and can be finished',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);
 for(const [key,over] of [['E30/numb',g=>g.stage.inspect().numb?.over],['E33/duel',g=>g.stage.rival?.inspect?.()&&g.boutOver?.()]])for(const wait of [2,30,55,80]){
  const g=createChapter2({at:key});
  try{
   const at=STEPS.find(row=>row.key===key).step.at;g.hero.position.x=at.x;g.hero.position.z=at.z-(key==='E30/numb'?2:0);
   if(key==='E33/duel'){let ended=false;await g.until(()=>g.stage.rival?.ready,900);const real=g.stage.rival.update.bind(g.stage.rival);g.stage.rival.update=(...a)=>{const end=real(...a);if(end)ended=true;return end;};g.boutOver=()=>ended;}
   assert.ok(await g.until(()=>over(g),4000),key+' comes to its end');await g.frames(wait);if(g.key()!==key)continue;
   g.title();let dark=0;for(let i=0;i<140;i++){await g.frames(1);if(g.director.covered)dark++;}
   assert.ok(dark<20,`${key} after ${wait} frames: the title went dark for ${dark} frames`);assert.equal(g.key(),key,`${key} after ${wait} frames: not moved on behind the title`);
   g.resume();await g.frames(4);assert.ok(await play(g),`${key} after ${wait} frames`);
  }finally{g.dispose();}
 }
});
