// Chapter 2 walked from the wagon to the hand, by the real story, party, stage and raids on stand-in bodies
// (helpers/chapter2-fixture.js): every step has a way forward, from its own save too, and every picture has everybody in it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createChapter2,play,useFrameClock} from './helpers/chapter2-fixture.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {SOLO} from '../src/v03/party/stage-lens.js';
import {rowAt} from '../src/v03/party/chapter-stage.js';

// The models the story asks of the page itself (the wagon, a sign, a bell) are not there: nobody needs to hear of each.
const quiet=t=>{const real=console.warn;console.warn=(...a)=>{if(!/unavailable|skipped/.test(String(a[0])))real(...a);};t.after(()=>{console.warn=real;});};
const ROLE={e:'elena',j:'joachim',h:'halian',c:'chief',r:'rika'};
// The picture behind a line: the set its scene has asked for so far, everybody of that set on stage, in the right body.
function pictures(g){
 let id=null,want=null;const came=new Set();
 return (line,index,name)=>{
  if(!line){id=name;want=g.step.beat.cue?.set??want;}
  else{const lines=g.content.DIALOGUES[name];if(name!==id){id=name;want=null;}came.clear();for(let i=0;i<=index;i++)for(const cue of [lines[i].cue?.before,lines[i].cue]){/* (before: the picture that stands before the line without a word; it is still there as the line is said) */if(cue?.set&&cue.set!==want)came.clear();want=cue?.set??(cue?.black?null:want);/* whom a line sets down there (her hand at the table, c2-door) */for(const role of Object.keys(ROLE))if(cue?.[role]?.at)came.add(role);}}
  const at=g.key()+' '+(line?.text??name),now=g.director.inspect();
  if(!want){assert.ok(!line?.cue?.black||g.director.night,at+' is told in the dark');return;}
  assert.equal(now.active,true,at+': the picture is up');assert.equal(now.set,want,at);assert.deepEqual(now.late,[],at);
  assert.deepEqual(now.people.map(one=>one.role).filter(role=>role!=='n'&&role!=='v').sort(),[...new Set([...Object.keys(STAGE_SETS[want].people),...came])].filter(role=>role!=='n'&&role!=='v').sort(),at+': everybody the set names or a line sets down, nobody else');
  if(STAGE_SETS[want].people.n)assert.ok(now.people.some(one=>one.role==='n'),at+': Jena too');
  const row=rowAt(g.content.PARTY,g.quests,g.quest,g.step);
  for(const role of Object.keys(STAGE_SETS[want].people)){
   const one=g.director.person(role);
   if(one.body){assert.equal(one.body.ready,true,at+' '+role);assert.equal(one.body,g.party.body(ROLE[role]),at+': the body the party has now');assert.equal(one.body.id,role==='j'?'joachim':row.dark?'fallen-elena':'apprentice-elena',at+': in the form of that hour');
    // A shot of one face: whoever would stand before it, or large and askew beside it, steps out (stage-lens.js).
    if(!SOLO[now.cam]||SOLO[now.cam]===role)assert.equal(one.body.shown,true,at+' '+role+' is seen');}
   else assert.notEqual(one.npc.visual.disposed,true,at+' '+role);
  }
 };
}
test('from the first step to the last: every step ends by what it asks for, and nobody is missing from a picture',async t=>{
 quiet(t);const restore=useFrameClock(),g=createChapter2();t.after(()=>{g.dispose();restore();});
 const walked=[],onLine=pictures(g);
 for(let i=0;i<200&&g.step;i++){const key=g.key();assert.ok(await play(g,g.step,{onLine}),key+' has no way forward');walked.push(key);}
 assert.deepEqual(walked,g.quests.flatMap(quest=>quest.steps.map(step=>quest.id+'/'+step.id)));
 assert.equal(g.story.log.finished,true);assert.deepEqual(g.errors,[]);
 // The spring stays open: both of them, as they were.
 await g.frames(60);assert.equal(g.director.active,false);assert.equal(g.party.ready,true);assert.deepEqual([...g.party.members],['elena','joachim']);assert.equal(g.party.body('elena').id,'apprentice-elena');assert.equal(g.api.input.suspended,false,'the player can walk');
 assert.ok(g.bodies.made.filter(body=>!body.disposed).length===2,'no body of an earlier build is left over');
});
test('a save at any step goes on from there',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);
 for(const quest of elenaJournal('ko').QUESTS)for(const step of quest.steps){
  const key=quest.id+'/'+step.id,g=createChapter2({at:key});
  try{assert.equal(g.key(),key);assert.ok(await play(g,g.step,{onLine:pictures(g)}),key+' cannot be finished from its own save');}finally{g.dispose();}
 }
});
test('foes whose models do not come at first are sent for again: the count can always be reached',async t=>{
 quiet(t);const restore=useFrameClock(),g=createChapter2({at:'E22/gate'});t.after(()=>{g.dispose();restore();});g.foes.fail=4;
 assert.ok(await play(g));assert.equal(g.foes.fail,0);assert.equal(g.key(),'E22/wound');
});
test('the light of the day does not jump before the player’s eyes',async t=>{
 quiet(t);const restore=useFrameClock(),g=createChapter2();t.after(()=>{g.dispose();restore();});
 let hour=null,step=null,arrived=0;const jumps=[];
 const set=g.sky.setHour;g.sky.setHour=h=>{const gap=hour===null?0:Math.abs(h-hour);/* a painting over the picture hides it as well */const painted=!!g.document.querySelector('.v03-dialogue-portrait.is-journal.is-in');/* days that go by before one's eyes are meant to be seen (set `runs`) */if(!STAGE_SETS[g.director.inspect().set]?.runs&&gap>=.4&&!g.director.covered&&!g.director.night&&!arrived&&!painted)jumps.push(`${g.key()} ${hour} → ${h}`);hour=h;set(h);};
 const go=g.go;g.go=map=>{arrived=1;go(map);};
 while(g.step){step=g.step;arrived=0;if(!await play(g,step))break;}
 assert.equal(g.story.log.finished,true);assert.deepEqual(jumps,[]);
});
// Found 2026-12-23: the wagon's two scenes open without a breath (wait 0), in the first frame on their map. The chapter stage
// saw the new map only after that and put the picture away: the first line was read in the dark, the road from above never came.
test('a scene that opens in the first frame on its map shows its picture first, for as long as it is held',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);
 for(const [from,key,set] of [[null,'E21/wagon','ride'],['E32/road','E32/road','hillRoad'],['E32/sleepless','E32/road','hillRoad']]){
  const g=createChapter2({at:from});if(g.key()!==key)assert.ok(await play(g));assert.equal(g.key(),key);
  const hold=g.content.DIALOGUES[g.step.scene][0].cue.hold;assert.ok(hold>3);let seen=0;
  assert.ok(await g.until(()=>{if(g.director.active&&!g.director.covered)seen++;return g.story.dialogueOpen;}),key);
  assert.equal(g.director.set,set,`${key} from ${from??'the start'}: the picture is up as the first line is said`);assert.equal(g.director.covered,false);assert.ok(seen/30>hold-.5,`${key}: held ${seen/30} s of ${hold}`);g.dispose();
 }
});
