// The village asks, and the two go out (user 2026-12-26: "그냥 시간이 지나가는 날들이 있는데 그렇게 소모하지말고 … 마을사람들의 요청을 받아 평원 짐승이나 마물
// 퇴치를 도우러 나간다는 방향으로"): the edge of the forest (E23), the boars and the wolves of the plains (E25). And whoever is spoken to gets an answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createChapter2,play,useFrameClock} from './helpers/chapter2-fixture.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {IDLE} from '../src/v03/data/chapter2/text.js';
import {createQuestLog,readCursor} from '../src/v03/quests.js';
import {createWildBeastFactory} from '../src/v03/wild-beasts.js';

const quiet=t=>{const real=console.warn;console.warn=(...a)=>{if(!/unavailable|skipped/.test(String(a[0])))real(...a);};t.after(()=>{console.warn=real;});};
const begin=(t,options)=>{quiet(t);const restore=useFrameClock(),g=createChapter2(options);t.after(()=>{g.dispose();restore();});return g;};
const stand=(g,at)=>{g.hero.position.x=at.x;g.hero.position.z=at.z;};
const PLACE={'warrior-v3':'village','warrior-plains':'great-plains','warrior-v4':'monster-forest','warrior-v5':'witch-cave'};
// A trip as the game makes it, with its cover; which maps she saw.
const trips=g=>{const seen=[];g.api.travel=character=>new Promise(resolve=>{g.state.ready=false;setTimeout(()=>{seen.push(PLACE[character]);g.go(PLACE[character]);g.stage.sync(g.state.mapId);void g.story.arrive(g.state.mapId);g.state.ready=true;resolve(true);},900);});return seen;};
const heard=g=>{const rows=[],box=g.document.querySelector('.v04-chat'),frame=g.frame.bind(g);g.frame=dt=>{frame(dt);const text=box.classList.contains('is-in')?box.querySelector('span').textContent:null;if(text&&rows.at(-1)?.text!==text)rows.push({text,map:g.state.mapId,dark:g.director.night});};return rows;};
const lines=(g,id)=>g.content.DIALOGUES[id].map(line=>line.text);

test('the days are not counted any more: the steps of E23 and E25, in their order',()=>{
 const story=elenaJournal('ko'),steps=id=>story.QUESTS.find(q=>q.id===id).steps.map(s=>s.id).join(' ');
 assert.equal(steps('E23'),'excuse coal out horse ride edge coal2 well valtan');assert.equal(steps('E25'),'fever ride stream herbs rain back wake boar field cart road salt');
 assert.equal(story.DIALOGUES['c2-excuse'].length,5);assert.doesNotMatch(JSON.stringify(story.DIALOGUES),/닷새째|열흘째|종이에 베였/);
 // The stream is far enough for the horse (until 2026-12-30 it was a hill near by), and it is about to rain (user 2026-12-26).
 const said=story.DIALOGUES['c2-fever'].map(l=>l.text).join(' ');assert.match(said,/냇가.*걸어가긴 좀 먼데.*비가 올 것 같아요.*말을 타고 가면 금방/);assert.doesNotMatch(JSON.stringify(story.QUESTS.find(q=>q.id==='E25'))+said,/언덕/);assert.doesNotMatch(said,/한밤중/);
 assert.equal(story.PARTY.find(row=>row.at==='E25/fever').weather,'cloudy');
 assert.equal(story.PARTY.find(row=>row.at==='E23/excuse').swap,false);
 assert.equal(story.PARTY.find(row=>row.at==='E25/boar').hour,9.5,'by day');
});
// User 2026-12-28: "대장장이에게 부탁받고 바로 마물의 숲으로 이동함. 이런거 없애줘. 플레이어가 이동할 수 있게 해주고": nobody is carried there or back.
test('the forest and back on their own feet and their horse: no trip the story makes, no dark, and the talk of the way',async t=>{
 const g=begin(t,{at:'E23/coal'}),seen=trips(g),rows=heard(g);g.world.riding={active:false,phase:'on-foot',withhold(on){this.withheld=on;},leave(){this.active=false;},stand(){},unstand(){}};
 assert.ok(await play(g));assert.equal(g.key(),'E23/out');await g.frames(150);assert.equal(g.stage.leaving,false);assert.equal(g.director.night,false);assert.equal(g.director.covered,false,'light again');assert.equal(g.state.mapId,'village','she is where she spoke with him');assert.equal(g.api.input.suspended,false);assert.equal(g.world.riding.withheld,true,'no horse yet');
 const walk=async(seconds,step=.12)=>{for(let i=0;i<seconds*30;i++){g.hero.position.x+=step*(i%60<30?1:-1);await g.frames(1);}};
 await walk(22);assert.deepEqual(rows.map(row=>row.text),lines(g,'c2-coal-out'));rows.length=0;
 g.trip('great-plains');stand(g,{x:-87,z:-32.7});assert.ok(await g.until(()=>g.key()==='E23/horse',60));assert.ok(await play(g));assert.equal(g.key(),'E23/ride');await g.frames(30);assert.equal(g.world.riding.withheld,false,'and now there is one');assert.equal(g.party.swap(),false,'nobody changes hands before E24');
 // Said in the saddle only.
 await walk(4);assert.deepEqual(rows,[]);g.world.riding.active=true;await walk(75);assert.deepEqual(rows.map(row=>row.text),lines(g,'c2-ride'));rows.length=0;
 g.trip('monster-forest');await g.frames(20);assert.equal(g.key(),'E23/edge');assert.equal(g.stage.raiding,false,'a few steps first');assert.ok(await g.until(()=>rows.length===2,400));assert.deepEqual(rows.map(row=>row.text),lines(g,'c2-edge-down'));await g.until(()=>!g.chat.active,300);rows.length=0;
 g.world.riding.active=false;assert.ok(await play(g));assert.equal(g.key(),'E23/coal2');await g.frames(420);assert.equal(g.state.mapId,'monster-forest','nobody takes them home');assert.deepEqual(rows.map(row=>row.text),lines(g,'c2-coal-walk'));rows.length=0;
 g.world.riding.active=true;await walk(12);assert.deepEqual(rows,[],'not under the trees of the wood');g.trip('great-plains');await walk(48);assert.deepEqual(rows.map(row=>row.text),lines(g,'c2-coal-home'));assert.match(rows.map(row=>row.text).join(),/꽃길.*생각해 본 적이/);assert.ok(rows.every(row=>!row.dark));
 g.trip('village');g.world.riding.active=false;assert.deepEqual(seen,[],'the story has made no trip');
 assert.ok(await play(g));assert.equal(g.key(),'E23/well');assert.ok(await g.until(()=>g.story.dialogueOpen,400),'the evening at the sickroom begins by itself');assert.equal(g.sky.hour,18.2);assert.ok(await play(g));assert.equal(g.key(),'E23/valtan');
});
test('a record in the middle of it goes on where it was left: nothing carries it off',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);
 for(const [at,from] of [['E23/out','village'],['E23/horse','great-plains'],['E23/ride','great-plains'],['E23/ride','village'],['E23/edge','village'],['E23/edge','great-plains'],['E23/coal2','monster-forest'],['E23/coal2','village']]){
  const g=createChapter2({at});try{g.go(from);const seen=trips(g);g.stage.sync();if(at!=='E23/horse')await g.frames(200);assert.deepEqual(seen,[],at+' '+from);assert.equal(g.stage.leaving,false);assert.equal(g.state.mapId,from,at+' '+from);assert.ok(await play(g),at+' '+from);}finally{g.dispose();}
 }
});
// What the story still does by itself (docs of the change: 2026-12-28): the wagon that brings her, the night of the leaves, the spring a year later and back.
test('only where time or the story leaps is she taken to another place',()=>{
 const story=elenaJournal('ko'),taken=story.QUESTS.flatMap(q=>q.steps.filter(s=>s.carry).map(s=>q.id+'/'+s.id));assert.deepEqual(taken,['E21/village','E31/woods','E32/road','E33/rika']);
 // Set down elsewhere on the same map (from): only as another part of the day, or somebody else, begins.
 const rows=story.PARTY,late=[];for(let i=1;i<rows.length;i++)if(rows[i].from&&rows[i].hour!==rows[i-1].hour)late.push(rows[i].at);
 /* the wagon has the prologue's own place: for a record that opens there */assert.deepEqual(rows.filter(row=>row.from&&row.at!=='E21/wagon').map(row=>row.at).slice(1),late);assert.ok(!rows.find(row=>row.at==='E22/gate').from,'she runs to the gate');
});
test('the plains: only the beasts the story sends count, the light leads to them, and Jeffrey runs up as they come home',async t=>{
 // Beasts at rest in their own ground are no fight (boss-battle.js): the light leads on past them.
 const g=begin(t,{at:'E25/boar'});Object.defineProperty(g.battle,'combatCount',{get:()=>0});await g.until(()=>g.party.ready);assert.ok(await play(g));assert.equal(g.key(),'E25/field');
 let home=0;for(const [quest,step,count,chat,next] of [['E25','field',2,'c2-field-walk','cart'],['E25','road',4,null,'salt']]){
  assert.equal(g.key(),quest+'/'+step);const rows=heard(g);g.trip('great-plains');stand(g,{x:-87,z:-32});
  const wild={active:true,kind:'wolf',summonKind:'gray-wolf',brain:{hp:90},actor:{position:{x:-80,y:0,z:-30},setEnabled(){}}};g.battle.encounters.push(wild);
  assert.ok(await g.until(()=>g.stage.raiding,300),'they are out there before she is near');await g.until(()=>g.foes.made.filter(foe=>!foe.disposed).length>0,60);await g.frames(30);
  const mine=g.battle.encounters.filter(foe=>foe.raider);assert.equal(mine.length,count,step);assert.equal(typeof wild.storyHold,'function','nothing else comes');assert.equal(g.story.inspect().guide,'foe');
  for(const foe of mine)assert.ok(Math.hypot(foe.actor.position.x+87,foe.actor.position.z+32)>24,'and not on top of her');
  g.story.defeat({kind:'gray-wolf'});assert.equal(g.story.log.snapshot().count,0,'one that lives there is not counted');
  for(let i=0;i<12&&g.step.id===step;i++){g.foes.fell();await g.frames(12);}assert.equal(g.step.id,next);
  await g.frames(500);if(chat)assert.deepEqual(rows.map(row=>row.text),lines(g,chat));
  g.trip('village');stand(g,{x:.35,z:70});await g.frames(20);assert.equal(g.story.dialogueOpen,true,'he comes at once');
  const boy=g.story.castVisual('youth').position;assert.ok(Math.hypot(boy.x-g.hero.position.x,boy.z-g.hero.position.z)<2.2,'to her');assert.ok(await play(g));home++;
 }
 assert.equal(home,2);assert.equal(g.key(),'E26/plan');assert.ok(await g.until(()=>g.stage.row?.at==='E26/plan',400));
});
test('taken off the field by something else while others live on: whoever is left is sent for again',async t=>{
 for(const at of ['E25/road','E23/edge','E32/dark']){
  const g=begin(t,{at});await g.until(()=>g.party.ready);const step=g.step;stand(g,{x:step.at.x,z:step.at.z});assert.ok(await g.until(()=>g.stage.raiding,300),at);await g.frames(20);
  for(const foe of g.foes.made)foe.encounter.active=false;g.battle.encounters.length=0;g.battle.encounters.push({active:true,brain:{hp:90},actor:{position:{x:0,y:0,z:200},setEnabled(){}}});
  const before=g.foes.made.length;assert.ok(await g.until(()=>g.foes.made.length>before,400),at);assert.ok(await play(g),at);
 }
});
test('an older record keeps its place: Valtan stays Valtan; a new one names its step',()=>{
 const quests=elenaJournal('ko').QUESTS,index=quests.findIndex(q=>q.id==='E23'),read=row=>{const cursor=readCursor(row,quests);return quests[cursor.quest].steps[cursor.step].id;};
 assert.equal(read({v:2,id:'E23',quest:index,step:0,count:0,done:[]}),'excuse');assert.equal(read({v:2,id:'E23',quest:index,step:1,count:0,done:[]}),'valtan');
 assert.equal(readCursor({v:2,id:'E23',quest:index,step:1,count:0,done:[]},quests.map(q=>q.id)).step,1,'bare ids are read as before');
 const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},log=createQuestLog({quests,storage,key:'t'});storage.setItem('t',JSON.stringify({v:2,id:'E23',quest:index,at:'coal',step:1,count:0,done:[]}));
 log.load();assert.equal(log.step().id,'coal');log.notify({type:'talk',npc:'smith'});assert.equal(JSON.parse(store.get('t')).at,'out');
 // One written in the forest before its way there was walked (2026-12-28) stays in the forest.
 storage.setItem('t',JSON.stringify({v:2,id:'E23',quest:index,at:'edge',step:2,count:0,done:[]}));log.load();assert.equal(log.step().id,'edge');
 for(let i=0;i<2;i++)log.notify({type:'defeat',kind:'goblin-warrior',family:'goblin',map:'monster-forest'});const again=createQuestLog({quests,storage,key:'t'});assert.ok(again.load());assert.equal(again.step().id,'edge');assert.equal(again.snapshot().count,2);
 // E25 grew at its end, and since 2026-12-30 before the herbs (the stream): older numbers are read as they were written.
 const e25=quests.findIndex(q=>q.id==='E25');for(const [i,id] of ['fever','ride','herbs','rain','back','wake'].entries())assert.equal(read({v:2,id:'E25',quest:e25,step:i,count:0,done:[]}),id);
});
test('whoever is spoken to in the street is answered, by the one who is played; only Halian behind him in the last fight is not',()=>{
 for(const [id,rows] of Object.entries(IDLE)){
  if(/-menu/.test(id)||id==='c2-idle-halian-watch'||id.startsWith('c2-idle-sore'))continue;
  assert.equal(rows.length,2,id);assert.equal(rows[1][0],id.includes('@joachim')?'요아힘':'엘레나',id);assert.notEqual(rows[0][0],rows[1][0],id);
 }
 assert.equal(IDLE['c2-idle-halian-watch'].length,1);
});
test('her answer is heard in the game, and to somebody who is hurt as well',async t=>{
 const g=begin(t,{at:'E26/plan'});g.go('village');await g.until(()=>g.party.ready);await g.frames(20);
 const talk=async id=>{const at=g.story.castVisual(id).position;stand(g,at);await g.frames(3);g.click('.v03-prompt');await g.frames(2);const said=[];for(let i=0;i<8&&g.story.dialogueOpen;i++){said.push(g.document.querySelector('.v03-dialogue-text').textContent);g.click('.v03-dialogue-next');await g.frames(2);}await g.frames(10);return said;};
 assert.deepEqual(await talk('elder'),lines(g,'c2-idle-elder'));assert.equal(g.party.swap('joachim'),true);await g.frames(30);assert.deepEqual(await talk('elder'),lines(g,'c2-idle-elder@joachim'));
 g.story.attach({...g.told,summer:g.stage.summer,stage:g.director,party:g.party,sore:()=>[{who:'할머니',text:'아야'}]});assert.deepEqual(await talk('elder'),['아야',...lines(g,'c2-idle-sore@joachim')]);
});
test('the beasts the story sends are the plains’ own, out of the factory that holds their model',async()=>{
 const asked=[],fell=[],guest=(id,context,report)=>{asked.push(id);const adapter={id:'a'+asked.length,encounter:{},async prepareVisible(){},async activate(value){adapter.value=value;},dispose(){adapter.gone=true;}};adapter.report=report;made.push(adapter);return adapter;},made=[];
 const world={mapId:'great-plains',terrain:{heightAt:()=>3},authoredMonsters:{guest}},factory=createWildBeastFactory({world,battle:{},onDefeat:event=>fell.push(event),makeFactory:()=>assert.fail('no second library')});
 const row={id:'wave-1-1',x:-50,z:-30,yaw:1,home:{x:-50,z:-30,radius:15},player:{},isCurrent:()=>true},boar=await factory.create({...row,kind:'wild-boar'});await factory.create({...row,id:'wave-1-2',kind:'wild-wolf'});
 assert.deepEqual(asked,['boar.r1','gray-wolf.r1']);assert.equal(made[0].value.position.y,3);assert.equal(made[0].value.row.territory.radius,15);
 made[0].report({actorId:'a1',kind:'boar'});assert.deepEqual(fell,[{actorId:'a1',kind:'boar',id:'wave-1-1'}]);boar.dispose();assert.equal(made[0].gone,true);made[0].report({actorId:'a1',kind:'boar'});assert.equal(fell.length,1);
});
