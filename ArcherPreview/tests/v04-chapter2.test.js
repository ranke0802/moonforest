import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {existsSync} from 'node:fs';
import {LINES,elenaJournal} from '../src/v03/data/chapter2.js';
import {JOURNAL_QUEST_IDS} from '../src/v03/chapter-progress.js';
import {PORTRAITS,portraitFor} from '../src/v03/portraits.js';
import {placeIndex,raidPlan,rowAt} from '../src/v03/party/chapter-stage.js';
import {createQuestLog} from '../src/v03/quests.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {POSES} from '../src/v03/party/party-poses.js';
import {OBJECTIVES,TIP_TEXT,TITLES,WORDS} from '../src/v03/data/chapter2/text.js';

// Every step with its place in the story: who is in the party, who lives in the streets just then, the cues of its scene.
const ROLES={e:'elena',j:'joachim',h:'halian',c:'chief',r:'rika',n:'herbalist',g:'sick-boy',v:'vivian',a:'guard-1',b:'guard-2',i:'innkeeper',m:'trainee-boy',y:'youth',s:'smith'};
function* steps(){
 const story=elenaJournal('ko');for(const quest of story.QUESTS)for(const step of quest.steps){
  const key=quest.id+'/'+step.id,row=rowAt(story.PARTY,story.QUESTS,quest,step),here=story.NPCS.filter(npc=>npc.map===step.map&&(!npc.during||npc.during.includes(key))&&!npc.absent?.includes(key));
  yield {story,quest,step,key,row,here,lines:linesOf(step).flatMap(id=>story.DIALOGUES[id]),cues:[...(step.beat?.cue?[step.beat.cue]:[]),...(story.DIALOGUES[step.scene]??[]).map(line=>line.cue)].filter(Boolean)};
 }
}
const LANGS=['ko','en','ja','zh','vi'];
const linesOf=step=>[step.scene,step.chat,step.beat?.say,...Object.values(step.dialogues??{})].filter(Boolean);
test('chapter 2: fourteen quests in order, the same steps, lines and paintings in five languages',()=>{
 const ko=elenaJournal('ko');assert.deepEqual(ko.QUESTS.map(q=>q.id),[...JOURNAL_QUEST_IDS]);assert.equal(ko.QUESTS.length,14);
 for(const lang of LANGS){
  const story=elenaJournal(lang);
  assert.deepEqual(story.QUESTS.map(q=>q.steps.map(s=>[s.id,s.type,s.map??null])),ko.QUESTS.map(q=>q.steps.map(s=>[s.id,s.type,s.map??null])),lang);
  for(const quest of story.QUESTS){assert.ok(quest.title,lang+quest.id);for(const step of quest.steps){
   assert.ok(step.text,`${lang} ${quest.id}/${step.id} objective`);if(step.beat)assert.ok(story.WORDS[step.beat.word],`${lang} ${step.id} button`);
   for(const id of linesOf(step)){
    const lines=story.DIALOGUES[id];assert.ok(lines?.length,`${lang} ${id}`);assert.equal(lines.length,ko.DIALOGUES[id].length,lang+' '+id);
    for(const line of lines){assert.ok(line.text?.trim(),`${lang} ${id} has an empty line`);if(line.illustration)assert.ok(existsSync(new URL(line.illustration)),line.illustration);}
   }
   for(const target of step.targets??[])assert.ok(story.NPCS.some(npc=>npc.id===target),`${quest.id}/${step.id} talks to ${target}`);
  }}
 }
});
// The shots a play has a lens of its own for: what its file names (party/plays/*.js).
const shotsOf=play=>[...readFileSync(new URL('../src/v03/party/plays/'+play+'.js',import.meta.url),'utf8').matchAll(/['"`]([a-zA-Z][\w-]*)['"`]|(\w+)\s*:/g)].map(m=>m[1]??m[2]);
test('every cue stands: its set, its people, its poses, its camera',()=>{
 const sets=new Set(Object.keys(STAGE_SETS)),cams=new Set(['two','wide','e','j','h','r','ej','hands','jback','back','back2','moonwide','high','high2','n']),looks=new Set([...Object.keys(ROLES),'arm','hand','out','down','driver','sky',/* where the play says */'play']);
 // The wagon's own shots (stage-director.js rideShot).
 const ride=new Set(['plains','lap','within','bed','bed2','bed3','driver','driver2','trees','pass','limp','stop','over','over2','eface','far','near']);
 // (before: the picture that stands before a line without a word, dialogue.js; what it puts up is still there as the line is said)
 const story=elenaJournal('ko'),cues=[];for(const [id,lines] of Object.entries(story.DIALOGUES)){let set=null;for(const line of lines)for(const cue of [line.cue?.before,line.cue])if(cue){set=cue.set??set;cues.push([id,cue,set]);}}
 for(const quest of story.QUESTS)for(const step of quest.steps)if(step.beat)cues.push([step.id,step.beat.cue,step.beat.cue.set]);
 assert.ok(cues.length>60);
 for(const [id,cue,set] of cues){
  if(cue.set)assert.ok(sets.has(cue.set),id+' set '+cue.set);
  for(const cam of [cue.cam,cue.then])if(cam)assert.ok(STAGE_SETS[set]?.film?.includes(cam)||STAGE_SETS[set]?.ride?ride.has(cam)||STAGE_SETS[set].film?.includes(cam):cams.has(cam)||STAGE_SETS[set]?.cams?.[cam]||STAGE_SETS[set]?.play&&shotsOf(STAGE_SETS[set].play).includes(cam),id+' cam '+cam);
  for(const role of Object.keys(ROLES))if(cue[role]){if(cue[role].pose)assert.ok(POSES[cue[role].pose],id+' pose '+cue[role].pose);if(cue[role].look)assert.ok(looks.has(cue[role].look),id+' look '+cue[role].look);assert.ok(!set||STAGE_SETS[set].people[role]||cue[role].at,`${id}: ${role} stands in ${set}`);}
 }
});
test('who stands in the party follows the story: he is met at the gate, they change hands from E24, and after that evening nobody answers',()=>{
 const {PARTY,QUESTS}=elenaJournal('ko'),at=(q,s)=>{const quest=QUESTS.find(row=>row.id===q);return rowAt(PARTY,QUESTS,quest,quest.steps.find(row=>row.id===s));};
 assert.deepEqual(at('E21','horse').members,['elena']);assert.deepEqual(at('E22','gate').members,['elena','joachim']);assert.equal(at('E22','gate').swap,false,'she cannot be him before he trusts her');
 assert.notEqual(at('E24','swap').swap,false);assert.deepEqual(at('E27','moon').members,['elena','joachim']);
 assert.deepEqual(at('E30','stand').members,['joachim']);assert.equal(at('E30','numb').call,'elena');
 for(const [q,s] of [['E30','run'],['E30','silence'],['E31','woods'],['E32','dark'],['E33','rika'],['E34','relief']]){const row=at(q,s);assert.deepEqual(row.members,['elena'],q+'/'+s);assert.equal(row.ghost,'joachim',q+'/'+s);}
 assert.equal(at('E32','lab').dark,true);
 for(const row of PARTY)assert.ok(row.at==='#end'||placeIndex(QUESTS,row.at)>=0,row.at+' exists');
 assert.deepEqual(PARTY.find(row=>row.at==='#end').members,['elena','joachim']);
});
test('raids: what already fell stays fallen, and every queue matches its count',()=>{
 for(const quest of elenaJournal('ko').QUESTS)for(const step of quest.steps)if(step.raid&&step.type==='defeat'){assert.equal(step.raid.queue.length,step.count,quest.id+'/'+step.id);assert.equal(raidPlan(step,2).queue.length,step.count-2);assert.ok(Math.hypot(step.raid.from.x,step.raid.from.z)<120);}
});
test('told scenes, her light, the change of hands and the bell advance only by their own events',()=>{
 const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},log=createQuestLog({quests:elenaJournal('ko').QUESTS,storage,key:'t'});log.reset();
 assert.equal(log.step().id,'prologue');assert.equal(log.notify({type:'scene',id:'prologue'}).stepDone,true);assert.equal(log.step().id,'wagon');assert.equal(log.notify({type:'scene',id:'meet'}).changed,false);assert.equal(log.notify({type:'scene',id:'wagon'}).stepDone,true);
 assert.equal(log.step().id,'horse');assert.equal(log.notify({type:'swap',id:'horse'}).changed,false);assert.equal(log.notify({type:'tend',id:'horse'}).stepDone,true);assert.equal(log.step().id,'thanks');
});
test('a walk through the village needs three of the four, in any order',()=>{
 const quests=elenaJournal('ko').QUESTS.filter(q=>q.id==='E29'),log=createQuestLog({quests,key:'t'});
 for(const npc of ['youth','smith'])assert.equal(log.notify({type:'talk',npc}).stepDone,false);assert.match(log.objective(),/2\/3/);
 // Valtan is always one of them (red team 2026-12-24): what he says there is needed later.
 assert.equal(log.notify({type:'talk',npc:'elder'}).stepDone,false);assert.equal(log.notify({type:'talk',npc:'foster-father'}).stepDone,true);
});
test('the village is careful with the Saint, and speaks otherwise to him',()=>{
 const {DIALOGUES,FAMILIAR,QUESTS}=elenaJournal('ko');assert.ok(placeIndex(QUESTS,FAMILIAR)>0);
 for(const id of ['chief','inn','valtan','elder','smith','herbalist','youth','halian'])for(const key of ['c2-idle-'+id,'c2-idle-'+id+'~2','c2-idle-'+id+'@joachim','c2-idle-'+id+'@joachim~2'])assert.ok(DIALOGUES[key]?.length,key);
 for(const id of ['chief','inn','valtan','elder','smith','herbalist','youth','halian'])assert.match(DIALOGUES['c2-idle-'+id].map(l=>l.text).join(' '),/성녀님/,id+' addresses her');
});
test('the chapter speaks with faces of its own: the saint before her fall is not the witch',()=>{
 assert.ok(PORTRAITS.saint&&PORTRAITS.saint!==PORTRAITS.elena);assert.ok(portraitFor('요아힘'));assert.ok(portraitFor('할리안'));
 const {DIALOGUES,QUESTS}=elenaJournal('ko'),spring=QUESTS.filter(q=>Number(q.id.slice(1))<=30).flatMap(q=>q.steps.flatMap(linesOf));
 const faces=spring.flatMap(id=>DIALOGUES[id]).filter(line=>line.who==='엘레나'&&!line.illustration);
 assert.ok(faces.length>40&&faces.every(line=>line.face==='saint'),'every spoken line of hers without a painting shows the saint');
});
test('no line of the chapter shows or tells the assault, and she is told it was not her fault',()=>{
 const text=JSON.stringify(elenaJournal('ko').DIALOGUES)+JSON.stringify(elenaJournal('en').DIALOGUES);
 assert.doesNotMatch(text,/강간|성폭행|겁탈|순결|더럽|rape|assault|purity|defile/i);
 assert.match(JSON.stringify(elenaJournal('ko').DIALOGUES['c2-door']),/성표.*내 잘못이 아니다/s);
});
test('the last key of the chapter is the first one she was taught',()=>{
 const {QUESTS}=elenaJournal('ko'),first=QUESTS.find(q=>q.id==='E24').steps.find(s=>s.type==='swap'),last=QUESTS.at(-1).steps.at(-2);
 assert.equal(first.id,'swap');assert.equal(last.type,'swap');assert.ok(last.beat.codes.includes('Tab'));assert.equal(last.beat.vain,undefined);
});
test('everybody a set names is in the story at that step: in the party (or the one who fell), or living in that street',()=>{
 let sets=0;
 for(const {step,quest,key,row,here,cues} of steps())for(const cue of cues)if(cue.set){
  sets++;
  for(const role of Object.keys(STAGE_SETS[cue.set].people)){
   const id=ROLES[role];
   if(role==='e'||role==='j')assert.ok(row.members.includes(id)||row.ghost===id,`${key} ${cue.set}: ${id} has a body`);
   else if(role==='r')assert.ok(quest.steps.some(one=>one.type==='duel'&&one.map===step.map),`${key}: Rika comes with the bout of that quest`);
   else assert.ok(here.some(npc=>npc.id===id),`${key} ${cue.set}: ${id} is in the village then`);
  }
 }
 assert.ok(sets>20,'sets '+sets);
});
test('who speaks: in the picture or a voice from beside it, never the one who has fallen, and the saint’s face only until the cave',()=>{
 // Said from outside the picture: Jeffrey from the tower, Jena from her door, Vivian; the one on the throne (his shape is the play's); the driver from his bench; Rika over the one on the floor.
 const AWAY=new Set(['제프리','약초사','비비앙','드라카리']),STAGED={엘레나:'e',요아힘:'j',할리안:'h',촌장:'c',리카:'r','꼬마 훈련병':'g','여관 주인':'i',보초병:'a'};let fallen=false;
 for(const {key,step,row,lines,story} of steps()){
  let set=null;for(const line of story.DIALOGUES[step.scene]??[]){
   if(line.cue?.black)set=null;set=line.cue?.set??line.cue?.before?.set??set;if(!line.who||!set||line.illustration)continue;
   /* by: which of the two guards */const role=line.who==='리카'&&set==='altarFall'?null:line.cue?.by??STAGED[line.who];assert.ok(role?STAGE_SETS[set].people[role]:AWAY.has(line.who)||line.who==='리카'||line.who==='마부'&&STAGE_SETS[set].ride,`${key}: ${line.who} speaks in ${set}`);
  }
  for(const line of lines){
   // One line is his after the fall: the last of the chapter, in the dark.
   if(fallen&&line.who==='요아힘')assert.ok(key==='E34/hand'&&line===lines.at(-1),`${key}: ${line.text}`);
   if(line.face)assert.ok(!row.dark,`${key}: ${line.text} shows the saint`);if(line.who==='엘레나'&&!line.illustration)assert.equal(!!line.face,!row.dark,`${key}: ${line.text}`);
   /* the boy and the guards are seen themselves: a told scene shows no portraits */assert.ok(!line.who||['꼬마 훈련병','보초병'].includes(line.who)||portraitFor(line.who),line.who+' has a portrait');
  }
  if(key==='E30/farewell')fallen=true;
 }
 assert.ok(fallen);
});
test('nobody stands in the street with a summer day’s talk while he lies at the gate, or after it',()=>{
 const story=elenaJournal('ko'),after=placeIndex(story.QUESTS,'E30/stand');
 for(const {key} of steps())if(placeIndex(story.QUESTS,key)>=after){
  const street=story.NPCS.filter(npc=>npc.map==='village'&&(!npc.during||npc.during.includes(key))&&!npc.absent?.includes(key));
  // Halian, and in the last picture of that evening Jeffrey, far beyond the torches: he is only seen, nobody can speak to him.
  const seen=street.filter(npc=>npc.id==='youth'&&['E30/silence','E30/rage'].includes(key)&&!npc.idle);
  assert.deepEqual(street.filter(npc=>npc.id!=='halian'&&!seen.includes(npc)).map(npc=>npc.id),[],key);assert.ok(street.length-seen.length<=1,key);
 }
 // Whoever a talk step names is there to be spoken to.
 for(const {step,key} of steps())if(step.type==='talk')for(const target of step.targets){const npc=story.NPCS.find(row=>row.id===target&&(!row.during||row.during.includes(key))&&!row.absent?.includes(key));assert.ok(npc,`${key}: ${target}`);if(step.map)assert.equal(npc.map,step.map,key);}
});
test('no step can end without a way on: kills that can be counted, a place to reach, a key to press, something said',()=>{
 for(const {step,key,story,row} of steps()){
  if(step.type==='scene')assert.ok(step.map&&story.DIALOGUES[step.scene]?.length,key);
  if(step.type==='defeat'){assert.ok(step.raid&&step.at&&step.raid.maxAlive>0,key);if(step.kind)assert.equal(step.kind,'goblin',key+': the raids’ foes count as the goblin family');}
  if(step.type==='talk')assert.ok((step.need??step.targets.length)<=step.targets.length,key);
  if(step.type==='tend'&&!step.beat)assert.ok(step.at&&row.members.includes('elena'),key);
  if(step.type==='swap'&&!step.beat)assert.ok(row.members.length===2&&row.swap!==false,key);
  if(step.beat){assert.ok(step.beat.codes.length>1&&story.WORDS[step.beat.word],key);assert.ok(STAGE_SETS[step.beat.cue.set],key);}
  if(step.chat)assert.ok(story.DIALOGUES[step.chat],key);
  for(const id of step.says??[])assert.ok(story.DIALOGUES[id]?.length,key+': '+id);
  if(step.bout)assert.ok(step.bout.longest>0&&step.bout.rises>0&&(step.says?.length??0)>=step.bout.rises,key+': an end in time, a line for every time she gets up');
  assert.ok(['scene','defeat','talk','tend','swap','use','numb','duel','turn','reach'].includes(step.type),key);
 }
});
test('five languages in every row: none empty, none in another’s letters',()=>{
 const HANGUL=/[가-힣]/,KANA=/[\u3040-\u30ff]/,HAN=/[\u4e00-\u9fff]/;
 const check=(id,texts)=>{assert.equal(texts.length,5,id);for(const text of texts)assert.ok(typeof text==='string'&&text.trim(),id);const [ko,en,ja,zh,vi]=texts;assert.doesNotMatch(en+ja+zh+vi,HANGUL,id);assert.doesNotMatch(ko+en+zh+vi,KANA,id);assert.doesNotMatch(ko+en+vi,HAN,id);assert.doesNotMatch(texts.join(''),/\ufffd/,id);};
 for(const [id,rows] of Object.entries(LINES))for(const row of rows)if(Array.isArray(row))check(id,row.slice(2));
 for(const table of [TITLES,OBJECTIVES,WORDS])for(const [id,texts] of Object.entries(table))check(id,texts);
 for(const [id,rows] of Object.entries(TIP_TEXT))for(const texts of rows)check(id,texts);
});
test('no grizzly is on the plains in chapter 2: every den of one stays empty (user 2026-12-23)',async()=>{
 const {PLAINS_MONSTER_GROUPS}=await import('../src/plains-monster-spawns.js'),bears=PLAINS_MONSTER_GROUPS.filter(group=>group.members.some(([id])=>id.startsWith('guardian-bear'))).map(group=>group.id);
 assert.ok(bears.length>=2);assert.deepEqual([...elenaJournal('ko').PEACE.dens].sort(),bears.sort());
 const one=await import('../src/v03/data/chapter1.js');assert.equal(one.PEACE,undefined,'chapter 1 keeps its bear');
});
// User 2026-12-25: nobody knows the goddess's true name, neither Elena nor any believer, until Drakari says it.
test('the true name of the goddess is first heard in the throne room',()=>{
 for(const [lang,name] of [['ko','마하칼리'],['en','Mahakali'],['ja','マハーカーリー'],['zh','摩诃迦梨'],['vi','Mahakali']]){
  const {DIALOGUES}=elenaJournal(lang),told=Object.entries(DIALOGUES).filter(([,lines])=>lines.some(line=>line.text?.includes(name))).map(([id])=>id);
  assert.deepEqual(told,['c2-table'],lang);assert.ok(DIALOGUES['c2-table'].find(line=>line.text.includes(name)).who,'said by somebody, not told');
 }
});
