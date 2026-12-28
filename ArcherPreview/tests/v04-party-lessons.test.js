// Elena's lessons (user 2026-12-24: "엘레나 튜토리얼이 없는 상태임"): her light at the horse, her attack in the first fight, and after the
// first change of hands the way back to her and the blessing. party/party-lessons.js in the real chapter on stand-in bodies.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createChapter2,memory,play,useFrameClock} from './helpers/chapter2-fixture.js';
import {createPartyLessons,LESSON} from '../src/v03/party/party-lessons.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {CAST} from '../src/v03/party/party.js';
import {openChapterTrial} from '../src/v03/chapter-trial.js';
import {questKey} from '../src/v03/chapter-progress.js';
import {HUD_SELECTORS} from '../src/v03/hud-occupancy.js';

const quiet=t=>{const real=console.warn;console.warn=(...a)=>{if(!/unavailable|skipped/.test(String(a[0])))real(...a);};t.after(()=>{console.warn=real;});};
const start=(t,options)=>{quiet(t);const restore=useFrameClock(),g=createChapter2(options);t.after(()=>{g.dispose();restore();});g.shows=()=>{const node=g.document.querySelector('.v03-hint');return node.hidden?null:node.querySelector('.v03-hint-what').textContent;};g.how=()=>g.document.querySelector('.v03-hint-how').textContent;g.lesson=()=>g.story.lessons.inspect();return g;};
const row=(g,id)=>g.content.LESSONS.find(one=>one.id===id);

test('at the horse: the light is taught where the horse lies, and not again',async t=>{
 const g=start(t,{at:'E21/horse',touch:true}),at=g.step.at;g.hero.position.x=at.x+30;g.hero.position.z=at.z;await g.frames(20);
 assert.equal(g.lesson().now,'walk','from far off: how to get there');assert.equal(g.shows(),'말에게 다가가기');assert.equal(g.how(),'왼쪽 스틱');
 await g.frames(60*30);assert.equal(g.shows(),'말에게 다가가기','a minute of looking about: still said');
 g.hero.position.x=at.x;await g.frames(40);assert.equal(g.shows(),'말의 상처 치유하기');assert.equal(g.how(),'치유 버튼 짧게');
 g.hero.position.x=at.x+30;await g.frames(40);assert.equal(g.shows(),'말에게 다가가기','gone off again: the way back');g.hero.position.x=at.x;await g.frames(40);
 // It does not go away by itself: the step needs it.
 await g.frames(30*60);assert.equal(g.shows(),'말의 상처 치유하기');
 g.party.skillHeld(true);await g.frames(3);g.party.skillHeld(false);await g.frames(40);assert.equal(g.shows(),null);assert.deepEqual(g.lesson().known,['walk','heal']);
 assert.ok(await g.until(()=>g.key()!=='E21/horse',200));await g.frames(30);assert.equal(g.shows(),null);
});
test('the first fight: a quick light twice, the gathered one, the dodge; the last goblin stands until she has been shown',async t=>{
 const g=start(t,{at:'E22/gate'}),at=g.step.at;g.hero.position.x=at.x;g.hero.position.z=at.z-2;
 assert.ok(await g.until(()=>g.lesson().now==='bolt'),'with the first foe');assert.equal(g.shows(),'빛을 쏘기');assert.equal(g.how(),'J · 좌클릭 짧게');
 const foes=g.foes.made.map(foe=>foe.encounter);await g.until(()=>g.foes.made.length===3);const all=g.foes.made.map(foe=>foe.encounter);all[0].active=all[1].active=false;all[0].brain.hp=all[1].brain.hp=0;all[2].brain.hp=.01;g.battle.combat.hp=1;await g.frames(2);
 assert.ok(all[2].brain.hp>=all[2].brain.maxHp*LESSON.floor-1e-6,'one is left to practise on');assert.ok(g.battle.combat.hp>=g.battle.combat.maxHp*LESSON.safe);assert.ok(foes.length);
 const tap=async(hold)=>{g.party.attackHeld('test',true);await g.frames(Math.max(1,Math.round(hold*30)));g.party.attackHeld('test',false);await g.frames(45);};
 await tap(.05);assert.equal(g.lesson().now,'bolt','once is chance');await tap(.05);await g.frames(30);assert.equal(g.lesson().now,'lance');assert.equal(g.how(),'J · 좌클릭을 길게 눌렀다 놓기');
 await tap(.05);assert.equal(g.lesson().now,'lance','a tap is not it');await tap(CAST.hold+.5);const hero=g.hero.position,foe=all[2].actor.position;foe.x=hero.x+9;foe.z=hero.z;all[2].brain.hp=.01;await g.frames(40);assert.equal(g.lesson().now,null,'nobody near: nothing to dodge');assert.ok(all[2].brain.hp>.01,'but he is kept for it');
 foe.x=hero.x+2;await g.frames(4);assert.equal(g.lesson().now,'dodge');
 g.controller.state='dodge';await g.frames(2);g.controller.state='idle';await g.frames(40);assert.equal(g.shows(),null);assert.deepEqual(g.lesson().known.sort(),['bolt','dodge','lance']);
 // Reloaded in the same place: nothing is told twice.
 g.title();g.resume();await g.frames(60);assert.deepEqual(g.lesson().due,[]);assert.equal(g.shows(),null);
});
test('the first change of hands, back to her, the blessing for both; the goblins wait for it',async t=>{
 const g=start(t,{at:'E24/swap'});await g.until(()=>g.party.ready);await g.frames(5);assert.equal(g.shows(),'교대하기');assert.equal(g.how(),'Tab');
 g.press('Tab');assert.ok(await g.until(()=>g.key()==='E24/after'));assert.equal(g.party.active,'joachim');assert.ok(await play(g));assert.equal(g.key(),'E24/hold');
 const at=g.step.at;g.hero.position.x=at.x;g.hero.position.z=at.z-2;await g.until(()=>g.shows()!==null);assert.equal(g.shows(),'다시 엘레나로 교대');
 await g.frames(30*5);assert.equal(g.foes.made.length,0,'nobody comes while she is called back');
 g.press('Tab');assert.ok(await g.until(()=>g.lesson().now==='bless'));assert.equal(g.how(),'F 길게');assert.equal(g.party.active,'elena');assert.equal(g.foes.made.length,0);
 g.party.skillHeld(true);await g.frames(Math.round((CAST.skillHold+1.2)*30));g.party.skillHeld(false);await g.frames(30);
 assert.ok(g.party.inspect().blessed>80);assert.ok(['heal','back','bless'].slice(1).every(id=>g.lesson().known.includes(id)));assert.ok(await g.until(()=>g.foes.made.length>0),'and then they come');
});
test('nobody has to learn: untouched, every lesson goes by itself, the raid comes and the story goes on',async t=>{
 const g=start(t,{at:'E24/hold'});g.party.set({members:['elena','joachim'],active:'joachim'});const at=g.step.at;g.hero.position.x=at.x;g.hero.position.z=at.z-2;
 let waited=0;while(!g.foes.made.length&&waited<30*70){await g.frames(30);waited+=30;}assert.ok(g.foes.made.length>0,'they came after '+waited/30+' s');
 assert.ok(await play(g));for(const key of ['E26/raid','E28/camp']){const h=createChapter2({at:key});try{assert.ok(await play(h),key);}finally{h.dispose();}}
});
test('twice in vain is enough; what is known stays with the chapter’s record and a chapter begun anew teaches anew',()=>{
 const storage=memory(),said=[],hud={setHint:text=>said.push(text),setRing(){}},rows=[{id:'a',at:['Q/1','Q/2','Q/3'],until:'lance',fight:true,text:'A',keys:'',touch:''}],party={ready:true,active:'elena',deeds:{lance:0}},steps=['1','2','3'].map(id=>({id})),quest={id:'Q'};
 const make=fresh=>{const one=createPartyLessons({api:{battle:{}},hud,rows:()=>rows,party:()=>party});one.bind(storage,'story',fresh);return one;},go=(one,step,seconds=LESSON.seconds+3)=>{for(let i=0;i<seconds*10;i++)one.update(.1,quest,step,{ready:true,engaged:true});};
 let one=make(true);go(one,steps[0]);assert.equal(one.inspect().tries.a,1);go(one,steps[1]);assert.equal(one.inspect().tries.a,2);said.length=0;go(one,steps[2]);assert.deepEqual(said,[]);
 one=make(false);go(one,steps[2]);assert.deepEqual(said,[],'after a reload as well');one=make(true);go(one,steps[2],1);assert.deepEqual(said,['A']);
});
test('?chapter=2 takes over what the real record has learnt, but never these lessons',()=>{
 const raw=memory(),own='moonforest-0.4:slot1:';raw.setItem('moonforest-0.4:slots:v1',JSON.stringify({1:{slot:1,used:true,savedAt:5}}));raw.setItem(own+questKey(2)+':lessons',JSON.stringify({known:['heal','bless'],tries:{}}));raw.setItem(own+'v03-tips-v1','["stamina"]');
 for(const search of ['?chapter=2','?chapter=2&new=1']){openChapterTrial({raw,edition:'moonforest-0.4',search});const there=[];for(let i=0;i<raw.length;i++)if(raw.key(i).startsWith('moonforest-0.4-ch2:'))there.push(raw.key(i));assert.ok(there.some(key=>key.endsWith('v03-tips-v1')));assert.ok(!there.some(key=>key.endsWith(':lessons')),search);
  raw.setItem('moonforest-0.4-ch2:slot1:'+questKey(2)+':lessons','{"known":["heal"]}');}
});
test('five languages, short, on real steps, pointing at buttons that are there',()=>{
 for(const lang of ['ko','en','ja','zh','vi']){const {LESSONS,QUESTS}=elenaJournal(lang);
  for(const one of LESSONS){for(const key of ['text','keys','touch'])assert.ok(one[key]&&one[key].length<52,lang+' '+one.id+' '+key);for(const at of one.at){const [quest,step]=at.split('/');assert.ok(QUESTS.find(row=>row.id===quest)?.steps.some(row=>row.id===step),at);}
   assert.ok(one.id==='walk'||/^(ride|alight)$/.test(one.id)&&/'v03-ride-toggle'/.test(readFileSync(new URL('../src/v03/riding-controls.js',import.meta.url),'utf8'))||HUD_SELECTORS.some(selector=>one.target.startsWith(selector)),one.target);}}
 assert.ok(row({content:elenaJournal('ko')},'bless').holds);
});

test('the last goblin is not kept alive for a lesson that does not come: a few seconds, and it is left for a later fight',async t=>{
 const g=start(t,{at:'E22/gate'}),at=g.step.at;g.hero.position.x=at.x;g.hero.position.z=at.z-2;await g.until(()=>g.foes.made.length===3);const all=g.foes.made.map(foe=>foe.encounter),tap=async(hold)=>{g.party.attackHeld('test',true);await g.frames(Math.max(1,Math.round(hold*30)));g.party.attackHeld('test',false);await g.frames(45);};
 all[0].active=all[1].active=false;all[0].brain.hp=all[1].brain.hp=0;const far=()=>{const p=all[2].actor.position;p.x=g.hero.position.x+12;p.z=g.hero.position.z;};
 far();await g.until(()=>g.lesson().now==='bolt');await tap(.05);await tap(.05);await g.frames(30);far();await tap(CAST.hold+.5);far();await g.frames(30);assert.equal(g.lesson().now,null);
 all[2].brain.hp=.01;await g.frames(30*2);assert.ok(all[2].brain.hp>.01,'kept for a moment');far();await g.frames(Math.ceil(30*(LESSON.wait+1)));all[2].brain.hp=.01;await g.frames(4);assert.equal(all[2].brain.hp,.01,'and then he may fall');
 assert.ok(!g.lesson().known.includes('dodge'));assert.equal(g.lesson().tries.dodge??0,0,'it counts for nothing');
});
// Both stand at the foot of the screen: on the first ride "말 달리기" lay over "저, 어디를 잡아야 해요?" (seen in the game 2026-12-28).
test('on the horse a lesson and their talk never stand in one another: first what is shown, then what is said; at the wood the other way round',async t=>{
 const g=start(t,{at:'E23/ride',map:'great-plains'}),box=g.document.querySelector('.v04-chat');g.world.riding={active:false,phase:'on-foot',withhold(){},leave(){this.active=false;},stand(){},unstand(){}};await g.until(()=>g.party.ready);
 let both=0,said=0,shown=0;const frame=g.frame.bind(g);g.frame=dt=>{frame(dt);const words=box.classList.contains('is-in'),lesson=g.shows()!==null;if(words)said++;if(lesson)shown++;if(words&&lesson)both++;};
 const walk=async seconds=>{for(let i=0;i<seconds*30;i++){g.hero.position.x+=.12*(i%60<30?1:-1);await g.frames(1);}};
 await g.frames(60);assert.equal(g.lesson().now,'ride');g.world.riding.active=true;await walk(6);assert.equal(g.lesson().now,'run');assert.equal(said,0,'nobody talks over it');
 g.world.riding.running=true;await walk(3);assert.ok(g.lesson().known.includes('run'));await walk(12);assert.ok(said>60,'and then they talk');
 g.trip('monster-forest');await g.until(()=>g.key()==='E23/edge',60);said=shown=0;await g.frames(60);assert.ok(said>0);assert.equal(shown,0,'he says it first');
 assert.ok(await g.until(()=>g.lesson().now==='alight',600));assert.ok(g.story.teaching,'nobody attacks them on the horse');g.world.riding.active=false;await g.frames(20);assert.equal(g.shows(),null);assert.equal(both,0);
});
// Seen in play 2026-12-29: a record opened on the way to the forest had her alone on the horse and alone in the wood, though he spoke.
test('a record opened on the way to the forest has him beside her',async t=>{
 for(const [at,map] of [['E23/out','village'],['E23/ride','great-plains'],['E23/edge','monster-forest'],['E23/coal2','monster-forest']]){
  const g=start(t,{at,map});await g.until(()=>g.party.ready);await g.frames(20);assert.equal(g.party.inspect().ally?.id,'joachim',at+' on '+map);}
});
