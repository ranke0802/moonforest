// The palisade in summer (user 2026-12-26; party/summer-watch.js, data/chapter2/summer.js): up to three nights before the hobgoblin, asked for by
// nobody. In the real chapter on stand-in bodies; and what the two count is what they did.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createChapter2,play,useFrameClock} from './helpers/chapter2-fixture.js';
import {bareStage} from './helpers/party-stage.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {SUMMER,countLines,koImyeon,koIyo,summerCount} from '../src/v03/data/chapter2/summer.js';
import {ACT2} from '../src/v03/data/chapter2/act2.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {TORCH,createWatchTorches} from '../src/v03/party/watch-torches.js';
import {mapNavigation} from '../src/world.js';
import {villagePlacements} from '../src/fixed-layouts.js';
import {setWorldCharacter} from '../src/world-limits.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import {GATE_DOOR_ID} from '../src/v03/village-works.js';

// The glow is painted on a canvas, which there is none of here.
globalThis.OffscreenCanvas??=class{constructor(width,height){this.width=width;this.height=height;}getContext(){return null;}};
const quiet=t=>{const real=console.warn;console.warn=(...a)=>{if(!/unavailable|skipped/.test(String(a[0])))real(...a);};t.after(()=>{console.warn=real;});};
const clocked=new WeakSet();
const begin=(t,options)=>{if(!clocked.has(t)){clocked.add(t);quiet(t);t.after(useFrameClock());}const g=createChapter2({at:'E26/plan',...options});t.after(()=>g.dispose());if(!g.step.map)g.go('village');
 g.stand=(at)=>{g.hero.position.x=at.x;g.hero.position.z=at.z;};g.watch=()=>g.stage.summer.inspect();g.aside=()=>{const node=g.document.querySelector('.v03-quest-aside');return node.hidden?null:node.textContent;};
 g.objective=()=>g.document.querySelector('.v03-quest-objective').textContent;g.prompted=()=>{const node=g.document.querySelector('.v03-prompt');return node.hidden?null:node.querySelector('.v03-prompt-action').textContent;};
 // What is said now, line after line, until nobody talks.
 g.read=async()=>{const said=[];let last=null;await g.until(()=>g.story.dialogueOpen,400);for(let i=0;i<200&&g.story.dialogueOpen;i++){const text=g.document.querySelector('.v03-dialogue-text').textContent;if(text!==last){last=text;said.push(text);}await g.until(()=>!g.director.covered||g.director.night,400);g.click('.v03-dialogue-next');await g.frames(1);}return said;};
 g.dusk=async()=>{g.stand(SUMMER.spot);await g.until(()=>g.party.ready&&g.prompted()!==null,200);assert.equal(g.prompted(),g.content.SUMMER.words.watch);g.click('.v03-prompt');const said=g.watch().nights===0?await g.read():[];await g.until(()=>!g.director.active&&!g.director.covered&&!g.stage.summer.turning,400);await g.frames(3);return said;};
 g.light=async n=>{for(let i=0;i<n;i++){g.stand(SUMMER.torches[i]);await g.frames(3);assert.equal(g.prompted(),g.content.SUMMER.words.light);g.click('.v03-prompt');await g.frames(2);}};
 return g;};

const FIRST=['횃불을 켜면 그걸 보고 옵니다. 놔두면 한꺼번에 몰려오고요.','조금씩 불러서 막는 거네요.'];
test('by day, before she speaks to the chief: one line under the objective and a place inside the gate; nothing else asks for it',async t=>{
 const g=begin(t);await g.until(()=>g.party.ready);await g.frames(5);assert.equal(g.aside(),'선택 · 해가 지면 목책에 서기');assert.equal(g.objective(),'촌장과 상의하기');assert.equal(g.prompted(),null);
 assert.deepEqual(g.story.log.quest().steps.map(step=>step.id),['plan','raid','captain','back'],'no step of its own: old records count them');
 // Never once: the chapter goes on as it did, and the offer is gone.
 assert.ok(await play(g));assert.equal(g.key(),'E26/raid');await g.frames(5);assert.equal(g.aside(),null);g.stand(SUMMER.spot);await g.frames(5);assert.equal(g.prompted(),null);
 const before=begin(t,{at:'E25/wake'});await before.frames(5);assert.equal(before.aside(),null);
});
test('the first night: his, two torches, five of them, what they really did, and the next day at the same step',async t=>{
 const g=begin(t);await g.until(()=>g.party.ready);assert.equal(g.party.active,'elena');
 const said=await g.dusk();assert.deepEqual(said,FIRST);
 assert.equal(g.key(),'E26/plan');assert.equal(g.stage.row.hour,21);assert.equal(g.sky.hour,21);assert.equal(g.party.active,'joachim','it begins with him');assert.equal(g.ally().id,'elena');assert.ok(g.ally().gap<4);assert.ok(g.hero.position.z>56,'outside');
 // The village is in bed, Halian too, and nobody can be spoken to who would lead the story on.
 for(const npc of g.content.NPCS)if(npc.map==='village')assert.equal(g.story.member(npc.id),null,npc.id);
 assert.equal(g.objective(),'문 밖의 횃불 켜기 · 켠 만큼 옵니다');assert.equal(g.aside(),null);g.stand(SUMMER.stand);await g.frames(3);assert.equal(g.prompted(),null,'nothing is lit: nobody would come');
 await g.frames(30);assert.equal(g.foes.made.length,0);await g.light(2);assert.match(g.objective(),/횃불을 더 켜거나 문 앞에 서기 \(2\/3\)/);assert.ok(g.sounds.includes('v04_light_burst'));
 g.stand(SUMMER.stand);await g.frames(3);assert.equal(g.prompted(),'여기 서기');g.press('KeyE');await g.until(()=>g.foes.made.length===4,300);await g.frames(20);
 assert.equal(g.foes.made.length,4,'four at a time');assert.equal(g.watch().night.all,5);const foe=g.foes.made[0].encounter;assert.equal(foe.brain.maxHp,Math.round(foe.profile.hp*.5));assert.match(g.objective(),/\(0\/5\)/);
 assert.equal(g.stage.raiding,false,'no raid of the quest');assert.equal(g.lessonNow?.()??g.story.lessons.inspect().now,'his-cut');
 // The kills are taken from party.kills, whoever counts them.
 Object.defineProperty(g.party,'kills',{configurable:true,get:()=>({joachim:3,elena:2})});
 for(let i=0;i<200&&g.watch().night?.phase==='fight';i++){await g.frames(10);g.foes.fell();}
 assert.equal(g.story.log.snapshot().count,0,'none of them counts for the quest');
 assert.deepEqual(await g.read(),['셋. 엘레나는요?','둘이요.','끈이 풀렸습니다.','이리 와요. 다시 묶어 줄게요.']);
 assert.ok(await g.until(()=>!g.watch().night&&!g.director.covered&&!g.stage.summer.turning,400));await g.frames(5);
 assert.equal(g.key(),'E26/plan');assert.equal(g.stage.row.hour,14.5);assert.equal(g.sky.hour,14.5);assert.ok(g.hero.position.z<50);assert.equal(g.watch().nights,1);assert.equal(g.battle.combat.hp,500);assert.equal(g.api.input.suspended,false);
 assert.ok(await g.until(()=>g.story.member('chief')&&g.story.member('halian'),200),'up again');assert.equal(g.aside(),'선택 · 해가 지면 목책에 서기');assert.ok(await play(g),'and the story goes on');assert.equal(g.key(),'E26/raid');
});
test('three nights and no more; the second begins with whoever was played; kept with the record, gone from a chapter begun anew',async t=>{
 const g=begin(t);await g.until(()=>g.party.ready);const heard=[];
 for(let n=1;n<=3;n++){
  if(n===2&&g.party.active!=='elena'){await g.frames(140);assert.ok(g.party.swap('elena'));await g.frames(140);}
  heard.push(...await g.dusk());assert.equal(g.party.active,n===1?'joachim':'elena','night '+n);await g.light(1);g.stand(SUMMER.stand);await g.frames(3);g.click('.v03-prompt');
  Object.defineProperty(g.party,'kills',{configurable:true,get:()=>({joachim:2,elena:n===3?1:0})});
  for(let i=0;i<200&&g.watch().night?.phase==='fight';i++){await g.frames(10);g.foes.fell();}heard.push(...await g.read());
  // The second night ends without a word: she ties the ribbon.
  let tied=false;for(let i=0;i<400&&g.watch().night;i++){tied||=g.director.active&&g.director.set==='gateTie'&&!g.director.covered;assert.equal(tied&&g.story.dialogueOpen,false);await g.frames(1);}assert.equal(tied,n===2,'night '+n);
  assert.ok(await g.until(()=>!g.watch().night&&!g.director.covered&&!g.stage.summer.turning,400));await g.frames(3);assert.equal(g.watch().nights,n);
 }
 assert.deepEqual(heard,[...FIRST,'둘. 엘레나는요?','하나도 못 맞혔어요.','끈이 풀렸습니다.','이리 와요. 다시 묶어 줄게요.','둘. 엘레나는요?','하나도 못 맞혔어요.','둘. 엘레나는요?','하나요.','오늘도 다 무사합니다.','네. 이제 들어가요.']);
 assert.equal(g.aside(),null);g.stand(SUMMER.spot);await g.frames(5);assert.equal(g.prompted(),null,'the summer is over');
 g.title();g.resume();await g.until(()=>g.party.ready);await g.frames(5);assert.equal(g.aside(),null,'still over after a reload');
 g.stage.summer.fresh(g.story.storeKey);g.story.refresh();assert.notEqual(g.aside(),null);
});
test('whoever falls does not die: he calls it a night, nothing is lost and the night is not counted',async t=>{
 const g=begin(t);await g.until(()=>g.party.ready);assert.equal(g.stage.catchDeath(),false,'by day it is as ever');await g.dusk();await g.light(3);g.stand(SUMMER.stand);await g.frames(3);g.click('.v03-prompt');await g.until(()=>g.foes.made.length>2,300);
 g.battle.combat.hp=0;assert.equal(g.stage.catchDeath(),true);assert.ok(g.battle.combat.hp>0);assert.equal(g.stage.catchDeath(),true,'and once only');
 assert.deepEqual(await g.read(),['오늘은 여기까지 하죠. 다들 무사합니다.']);assert.ok(await g.until(()=>!g.watch().night&&!g.director.covered&&!g.stage.summer.turning,400));await g.frames(5);
 assert.equal(g.watch().nights,0);assert.equal(g.battle.combat.hp,500);assert.equal(g.foes.made.every(foe=>foe.disposed),true,'none of them is left');assert.equal(g.key(),'E26/plan');assert.equal(g.stage.row.hour,14.5);assert.notEqual(g.aside(),null,'it may be tried again');
 assert.deepEqual(await g.dusk(),FIRST);
});
test('left in the middle, for another map or the title: nothing of the night stays, and it begins anew',async t=>{
 for(const how of ['trip','title','walk']){
  const g=begin(t);await g.until(()=>g.party.ready);await g.dusk();await g.light(2);g.stand(SUMMER.stand);await g.frames(3);g.click('.v03-prompt');await g.until(()=>g.foes.made.length>2,300);
  if(how==='trip'){g.trip('great-plains');await g.frames(20);g.trip('village');}else if(how==='walk'){g.go('great-plains');await g.frames(20);assert.equal(g.stage.row.hour,14.5);g.go('village');}else{g.title();await g.frames(3);g.resume();}
  await g.until(()=>g.party.ready);await g.frames(20);assert.equal(g.watch().night,null,how);assert.equal(g.stage.row.hour,14.5,how);assert.equal(g.sky.hour,14.5,how);assert.equal(g.battle.encounters.length,0,how);assert.equal(g.watch().nights,0,how);
  assert.equal(g.director.covered,false,how);assert.equal(g.api.input.suspended,false,how);assert.equal(g.aside(),'선택 · 해가 지면 목책에 서기',how);assert.equal((await g.dusk()).length,2,how);
 }
});
test('his sword is shown to whoever has not seen it: on the first night, or at the full moon; and that fight begins with him',async t=>{
 const g=begin(t,{at:'E26/raid'});await g.until(()=>g.party.ready);await g.frames(5);assert.equal(g.party.active,'joachim');g.stand({x:0,z:55});await g.until(()=>g.foes.made.length>0,400);
 const blade=g.world.v03Longsword={state:{mode:'idle',strikeId:0,transition:null},isGuardingBlade:false},now=()=>g.story.lessons.inspect().now;assert.ok(await g.until(()=>now()==='his-cut',200));
 for(let i=0;i<2;i++){g.controller.state='attack';await g.frames(2);g.controller.state='idle';await g.frames(2);}for(const foe of g.foes.made){foe.encounter.actor.position.x=g.hero.position.x+2;foe.encounter.actor.position.z=g.hero.position.z;}
 assert.ok(await g.until(()=>now()==='his-guard',200));blade.isGuardingBlade=true;await g.frames(3);blade.isGuardingBlade=false;assert.ok(await g.until(()=>now()==='his-dodge',200));g.controller.state='dodge';await g.frames(2);g.controller.state='idle';await g.frames(40);
 for(const id of ['his-cut','his-guard','his-dodge'])assert.ok(g.story.lessons.inspect().known.includes(id),id);
 // Tab is hers and his as ever, and she is not called back before anybody has come.
 assert.ok(!g.content.LESSONS.find(row=>row.id==='back').at.includes('E26/raid'));
});
test('the two count what they did, in five languages, and as it was written where nobody counted',()=>{
 const rows=ACT2['c2-count'],texts=list=>list.filter(Array.isArray).map(row=>row.slice(2));
 assert.deepEqual(countLines(rows,null),rows);assert.deepEqual(countLines(rows,{joachim:0,elena:0}),rows);assert.deepEqual(countLines(rows,{joachim:4,elena:3}),rows,'four and three are the words it had');
 assert.deepEqual(['하나','둘','셋','넷','다섯','여섯','일곱','여덟'].map(koIyo),['하나요','둘이요','셋이요','넷이요','다섯이요','여섯이요','일곱이요','여덟이요']);assert.equal(koImyeon('하나'),'하나면');assert.equal(koImyeon('둘'),'둘이면');
 const none=texts(countLines(rows,{joachim:7,elena:0}));assert.equal(none[0][0],'일곱. 성녀님은요?');assert.equal(none[1][0],'하나도 못 맞혔어요. 눈을 감고 쐈거든요.');assert.equal(none.length,texts(rows).length-1);assert.deepEqual(none.slice(2),texts(rows).slice(3),'his word about it goes, the rest stays');
 assert.equal(texts(countLines(rows,{joachim:0,elena:7}))[0][0],'저는 하나도요. 성녀님은요?');assert.equal(texts(countLines(rows,{joachim:5,elena:2}))[1][0],'둘이요. …반은 눈 감고 쐈어요.');
 assert.equal(texts(summerCount(1,{joachim:0,elena:3}))[0][0],'저는 하나도요. 엘레나는요?');for(const n of [1,2,3]){assert.equal(texts(summerCount(n,{joachim:2,elena:5}))[1][0],'다섯이요.');assert.equal(texts(summerCount(n,{joachim:2,elena:0}))[1][0],'하나도 못 맞혔어요.');}
 for(let j=0;j<=8;j++)for(let e=0;e<=8;e++)for(const list of [countLines(rows,{joachim:j,elena:e}),...[1,2,3].map(n=>summerCount(n,{joachim:j,elena:e},7))])for(const row of texts(list)){assert.equal(row.length,5);row.forEach((text,i)=>{assert.ok(text&&!/undefined|NaN|\{/.test(text),text);if(i)assert.doesNotMatch(text,/[가-힣]/);});}
 for(const [i,lang] of ['ko','en','ja','zh','vi'].entries()){const c=elenaJournal(lang);assert.equal(c.COUNTED['c2-count']({joachim:2,elena:5})[0].text,texts(countLines(rows,{joachim:2,elena:5}))[0][i]);assert.equal(c.COUNTED['c2-count'](null).length,c.DIALOGUES['c2-count'].length);for(const word of Object.values(c.SUMMER.words))assert.ok(word);}
});
test('E24: what they say is what party.kills has',async t=>{
 const g=begin(t,{at:'E24/count'});Object.defineProperty(g.party,'kills',{configurable:true,get:()=>({joachim:2,elena:5})});assert.deepEqual((await g.read()).slice(0,3),['둘. 성녀님은요?','다섯이요. …반은 눈 감고 쐈어요.','눈 감고 다섯이면 대단한 겁니다.']);
});
test('the summer is over in the first line of the council, and no longer at the child’s bed',()=>{
 const last=ACT2['c2-wake'].at(-1),first=ACT2['c2-plan'][0];assert.ok(Array.isArray(last)&&last[0]==='엘레나');assert.equal(first[0],'');assert.equal(first[2],'여름 내내 요아힘은 끈이 풀렸다며 나를 찾아왔다. 들판의 풀이 마르기 시작할 무렵, 촌장님이 우리를 불렀다.');
});
test('the torches and the place before the gate can be reached and stood at; the posts are walked round, and the gate still knows its doors',t=>{
 const {scene}=bareStage(t);setWorldCharacter('warrior-v3');const nav=mapNavigation({village:true,gameplayV03:true,placements:settlementPlacements('village',villagePlacements())}),world={scene,navigation:nav,mapId:'village'};
 for(const [name,at] of Object.entries({spot:SUMMER.spot,stand:SUMMER.stand,start:SUMMER.start,mate:SUMMER.mate,morning:SUMMER.morning,mateMorning:SUMMER.mateMorning}))assert.ok(nav.free(at,.35,90),name);
 const torches=createWatchTorches({world,spots:SUMMER.torches});assert.notEqual(world.navigation,nav);assert.ok(world.navigation.obstacles.some(row=>row.id===GATE_DOOR_ID));
 for(const at of SUMMER.torches){assert.equal(world.navigation.free(at,.34,90),false,'a post is there');assert.ok(world.navigation.path(SUMMER.stand,{x:at.x,z:at.z-1},.34,90).length);
  // Nobody of the picture they talk in stands in one.
  for(const set of [STAGE_SETS.gateNight,STAGE_SETS.gateTie])assert.ok(Math.hypot(at.x-set.at.x,at.z-set.at.z)>2.2);}
 assert.ok(world.navigation.path(SUMMER.from,SUMMER.at,.7,90).length,'and they come in between them');
 torches.light(1);torches.light(1);assert.equal(torches.lit,1);for(let i=0;i<5;i++){torches.update(1/30);scene.render();}torches.dispose();assert.equal(world.navigation,nav);assert.ok(TORCH.body<.3);
});
test('four nights leave nothing behind in the scene',async t=>{
 const {scene}=bareStage(t),world={scene,navigation:null},count=()=>[scene.meshes.length,scene.materials.length,scene.textures.length,scene.geometries.length,scene.onDisposeObservable.observers.length,scene.getEngine().onContextRestoredObservable.observers.filter(row=>!row._willBeUnregistered).length];let first=null;
 for(let i=0;i<4;i++){const torches=createWatchTorches({world,spots:SUMMER.torches});torches.light(i%3);for(let k=0;k<10;k++){torches.update(1/30);scene.render();}torches.dispose();await new Promise(resolve=>setTimeout(resolve,0));first??=count();assert.deepEqual(count(),first,'after night '+(i+1));}
});
test('no gold for a night here, experience as ever: the foes carry the mark, and the game reads it',()=>{
 const read=path=>readFileSync(new URL('../src/'+path,import.meta.url),'utf8');assert.match(read('main.js'),/townServices\?\.defeat\(event\);world\.v03\?\.defeat\(event\);\s*if\(event\.purse!==false\)goldLoot\.drop/);
 const boot=read('v03/boot.js');for(const wire of ['makeTorches:','lines:id=>stage2.lines(id)','get summer(){return stage2.summer;}','stage2.summer.fresh(key)'])assert.ok(boot.includes(wire),wire);
});
test('no name stands twice in what the story gives away: the second had taken the place of the first (tell, 2026-12-28)',()=>{
 const source=readFileSync(new URL('../src/v03/story.js',import.meta.url),'utf8'),from=source.lastIndexOf('\n return {'),body=source.slice(from),names=[];assert.ok(from>0);
 for(const m of body.matchAll(/^  (?:async )?(?:get )?([A-Za-z_$][\w$]*)(?=[(,:])/gm))names.push(m[1]);
 assert.ok(names.length>30,'names: '+names.length);assert.deepEqual(names.filter((name,i)=>names.indexOf(name)!==i),[]);
});
