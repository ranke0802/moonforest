// The night Joachim falls (user 2026-12-26: "1,2,3 전부 네 의견대로"): why he stands alone, what comes, and what Elena believes of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {ChapterEnemyBrain} from '../src/v03/chapter-enemy-brain.js';
import {enrage} from '../src/v03/defense-waves.js';
import {raidPlan} from '../src/v03/party/chapter-stage.js';
import {HORDE,hordeAt,createHordeLights} from '../src/v03/party/horde-lights.js';
import {createChapter2,useFrameClock} from './helpers/chapter2-fixture.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';

globalThis.OffscreenCanvas??=class{constructor(w,h){this.width=w;this.height=h;}getContext(){return {createRadialGradient:()=>({addColorStop(){}}),clearRect(){},fillRect(){}};}};
const content=elenaJournal('ko'),step=(q,s)=>content.QUESTS.find(row=>row.id===q).steps.find(row=>row.id===s),said=id=>content.DIALOGUES[id].map(line=>line.text).join('\n');
const profile={hp:415,damage:20,speed:2,range:1.6},durations={hit:.5,death:1,idle:1,walk:1};

test('only the foes of his last stand do not give way, and their torches come with them',()=>{
 for(const quest of content.QUESTS)for(const row of quest.steps){
  const last=quest.id==='E30'&&['stand','dart','numb'].includes(row.id);assert.equal(row.horde===true,last,quest.id+'/'+row.id);
  if(row.raid)assert.equal(raidPlan(row,0).fury===true,quest.id==='E30'&&row.id==='stand',quest.id+'/'+row.id);
 }
 assert.ok(step('E30','stand').raid.maxAlive<=5);
});
test('an ordinary cut hurts such a one and stops nothing; a heavy one throws it down',()=>{
 const plain=new ChapterEnemyBrain(profile,durations,'goblin-warrior'),angry=new ChapterEnemyBrain(profile,durations,'goblin-warrior'),enc={brain:angry};enrage(enc);
 for(const brain of [plain,angry])brain.change('attack','attack');
 plain.hit({damage:20});angry.hit({damage:20});assert.equal(plain.mode,'hit');assert.equal(angry.mode,'attack');assert.equal(angry.hp,angry.maxHp-20);
 assert.equal(enc.unshaken,true);angry.hit({damage:20,heavy:true});assert.equal(angry.mode,'down');
 angry.hit({damage:1e6});assert.equal(angry.mode,'dead');
});
test('the torches stay out on the road, never arrive, and leave nothing behind',()=>{
 const at={};for(let t=0;t<200;t+=.37)for(let i=0;i<HORDE.count;i++){hordeAt(i,t,at);assert.ok(at.z>=HORDE.near-1e-6&&at.z<=HORDE.far+1e-6&&at.shine>=0&&at.shine<=1);if(at.z<HORDE.near+.2||at.z>HORDE.far-.2)assert.ok(at.shine<.05);}
 const engine=new NullEngine(),scene=new Scene(engine);let heard=0;
 for(let i=0;i<4;i++){const lights=createHordeLights({scene,ground:()=>1,sound:()=>heard++});for(let n=0;n<200;n++)lights.update(.03);assert.ok(lights.strength===1);lights.dispose();lights.update(.03);}
 assert.ok(heard>0);assert.equal(scene.meshes.length,0);assert.equal(scene.materials.length,0);assert.equal(scene.textures.length,0);scene.dispose();engine.dispose();
});
test('what is said: the west fence that night, half a day in summer, and what she believes in winter',()=>{
 assert.match(said('c2-alarm-last'),/서쪽 울타리가 무너졌어요/);assert.match(said('c2-alarm-last'),/정문은 내가 간다/);
 assert.doesNotMatch(said('c2-fever'),/오늘 하루/);assert.match(said('c2-ask'),/봄에, 하루만 목책을/);
 const winter=said('c2-sleepless');assert.match(winter,/물어봤어야 했다/);assert.match(winter,/빛을 거두신 것만 같았다/);
 for(const id of ['c2-door','c2-woods'])assert.doesNotMatch(said(id),/병이 부딪치는 소리|빛을 거두신/,'not beside that night in '+id);
});
test('scouts met on the way to the camp are not counted for its shaman',async t=>{
 const restore=useFrameClock(),g=createChapter2({at:'E28/camp'});t.after(()=>{g.dispose();restore();});await g.frames(4);
 const before=g.story.log.snapshot().count;for(let i=0;i<2;i++)g.story.defeat({kind:'goblin-warrior',family:'goblin',id:'scout-'+i});assert.equal(g.story.log.snapshot().count,before);
 g.story.defeat({kind:'goblin-shaman',family:'goblin',id:'wave-1-1',wave:1});assert.equal(g.story.log.snapshot().count,before+1);
});
