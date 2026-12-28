// 0.4 (main 2026-12-29): the witch is struck down, her fall is told to its end, and only then is M08 over and the way home (M14) open. Played through the real boot, story and
// quest log on the page of v03-playthrough.test.js; the fight is a stand-in, its cut (elena-fight.js) the real one. That a real blow sends this event: v04-elena-farewell.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {QUESTS} from '../src/v03/data/chapter1.js';
import {ELENA_FIGHT} from '../src/v03/elena-fight.js';
globalThis.playthroughLibrary=true;
const {harness,createPlayer,seedSlot,settle}=await import('./v03-playthrough.test.js');
const quest=QUESTS.findIndex(q=>q.id==='M08'),step=QUESTS[quest].steps.findIndex(s=>s.id==='saint');
const foe=(phase,x,z)=>({active:true,kind:'elena',phase,risesAgain:phase===1,brain:{hp:100,maxHp:100,mode:'idle',idle:'idle',durations:{}},death:{started:false},animator:{transition(){},update(){}},actor:{position:{x,y:0,z},rotation:{y:0}}});
async function open(phase){
 const h=harness(seedSlot({cursor:{v:2,id:'M08',quest,step,count:0,done:[]},map:'witch-cave'})),notes=[],p=createPlayer(h,{notes});
 h.finishSplash();await h.reveal();if(h.shell.screen!=='play')await h.load?.();await settle(40);
 h.battle.residentPhase=phase;h.battle.activateResident=async(_player,options={})=>{h.battle.residentPhase=options.phase??h.battle.residentPhase;h.battle.encounters=[foe(h.battle.residentPhase,options.home?.x??29,options.home?.z??-25.5)];return true;};h.battle.hide=()=>{for(const one of h.battle.encounters)one.active=false;h.battle.encounters=[];};
 return {h,p,notes,log:()=>h.shell.story.log};
}
for(const way of ['watched to its end','skipped'])test('the witch falls to a blow, her fall is '+way+': M08 is over after it, once, and the way home is open',async()=>{
 const {h,log}=await open(2);
 try{
  if(h.shell.screen!=='play'){h.click('[data-action="load"]');await settle();h.click('.v03-slot[data-slot="1"]');await settle();h.document.querySelector('[data-chapter="1"]')?.dispatchEvent(new h.document.defaultView.Event('click',{bubbles:true}));await settle(40);}
  assert.equal(h.shell.screen,'play');assert.equal(log().quest().id,'M08');
  const frame=async(seconds,talk=true)=>{for(let i=0;i<seconds*10;i++){if(talk)h.click('.v03-dialogue-next');h.update(.1);await settle(1);}};
  Object.assign(h.player.position,{x:30,z:-23});h.battle.encounters=[foe(2,29,-25.5)];await frame(2);
  const fight=()=>h.shell.story.elenaFight??null;void fight;
  // The blow: the battle tells of it at once (enemy-death.js), 33 ms later the story must still hold it.
  h.battle.encounters=[foe(2,29,-25.5)];h.battle.residentPhase=2;await frame(.5);h.battle.encounters[0].brain.hp=0;h.shell.defeat({kind:'elena',family:'elena',phase:2,position:{x:29,z:-25.5}});h.update(.1);await settle(1);
  assert.equal(log().quest().id,'M08','not over while she falls');await frame(ELENA_FIGHT.ending.clip+1);assert.equal(log().quest().id,'M08');
  if(way==='skipped'){const skip=h.document.querySelector('.v03-ending-skip');assert.ok(skip);skip.dispatchEvent(new h.document.defaultView.Event('click',{bubbles:true}));await frame(1);}
  else for(let i=0;i<180&&log().quest().id==='M08';i++)await frame(.5);
  assert.equal(log().quest().id,'M14','the way home');assert.equal(log().step().id,'home');assert.equal(log().isDone('M08'),true);
  const purse=h.wallet.balance;await frame(4);assert.equal(log().quest().id,'M14','counted once');assert.ok(h.wallet.balance-purse<=QUESTS[quest].reward.gold);
 }finally{h.shell.dispose?.();}
});
