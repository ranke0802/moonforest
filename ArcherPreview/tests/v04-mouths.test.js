// How people move their mouths (user 2026-12-28: "엘레나 이외 캐릭터들 말할 때 입이 너무 작위적인데", "입모양은 d안으로 가자"): word by word, half open on the way to wide open, shut where a
// phrase ends and at m, b and p, smaller towards its end, in the tones of their own skin. Elena's drawings and her way of speaking stay as they are.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {NullEngine,Quaternion,Scene,TransformNode} from '@babylonjs/core';
import {elenaTrace} from './helpers/elena-mouth-trace.js';
import {PHRASE,phrasePlan,syllablesOf} from '../src/v03/speech-line.js';
import {CAST_FACES} from '../src/v03/cast-life.js';
import {HERO_FACE} from '../src/v03/hero-blink.js';
import {createFaceSheet} from '../src/v03/face-sheet.js';
import {BOW,createLiving,createSpeech} from '../src/v03/living-face.js';
import {speakingMs} from '../src/v03/typewriter.js';
import {DIALOGUES} from '../src/v03/data/chapter1.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';

const file=name=>readFileSync(new URL('../src/v03/'+name,import.meta.url)),LANGUAGES=['ko','en','ja','zh','vi'];
const steps=plan=>plan.mouths.map((mouth,i)=>({mouth,from:i?plan.ends[i-1]:0,till:plan.ends[i],start:plan.starts[i]})),at=(plan,t)=>steps(plan).find(s=>t<s.till)?.mouth??null;

test('Elena’s mouth, her head and her pictures are to the last bit what they were',()=>{
 // Taken on 2026-12-28 before the others got another way: seven lines in five languages, four faces, looked at and not, with their words and without.
 assert.equal(elenaTrace('elena').hash,'88dfa08d3639dac5054d554f4328b416ddb24b60e4077465ab60add9aecc95c5');
 assert.equal(elenaTrace('fallen-elena').hash,'420b194d53422ad1d17679157ca995c15d2c6125ee27900bb38bb01ac5f1ebcd');
 const own=name=>createHash('sha256').update(file(name)).digest('hex').slice(0,24);assert.equal(own('data/faces-elena.json'),'fd0fd242b5c69d5b0efdea9d');assert.equal(own('data/faces-fallen-elena.json'),'59b61315310cb0725f1774e5');
 assert.equal(own('models/apprentice-elena-faces.ktx2'),'ef1a1ec08378363407380c45');assert.equal(own('models/fallen-elena-faces.ktx2'),'ced91e45b6c3ce1d6b4f2f8d');
 // In chapter 2 the words go to the others' mouths, and not to hers.
 assert.match(file('party/party.js').toString(),/id==='elena'\?null:text/);
});
test('every line of both chapters, in every language: shut at its end, never wide open at once, wide open less than half of the time',()=>{
 for(const language of LANGUAGES){
  const said=[...Object.values(elenaJournal(language).DIALOGUES),...(language==='ko'?Object.values(DIALOGUES):[])].flat().map(line=>line.text).filter(Boolean);let seconds=0,wide=0,open=0,lines=0;assert.ok(said.length>400,language);
  for(const text of said){
   const length=speakingMs(text)/1000,plan=phrasePlan(text,length);if(!plan)continue;lines++;seconds+=length;const rows=steps(plan);assert.equal(plan.starts.length,plan.mouths.length);assert.equal(plan.ends.length,plan.mouths.length);assert.ok(Math.abs(plan.ends.at(-1)-length)<1e-4);
   rows.forEach((row,i)=>{
    const long=row.till-row.from,before=rows[i-1]?.mouth??null;assert.ok(long>0,language+' '+text);assert.ok(['A','E','O','e','o',null].includes(row.mouth));if(i)assert.notEqual(row.mouth,before,text);
    if(i&&i<rows.length-1)assert.ok(long>=.0335||length/syllablesOf(text).length<.12,language+' '+long+' '+text);
    // one second at most without the lips or the shape moving
    if(row.mouth)assert.ok(long<1,language+' '+long+' '+text);
    if(row.mouth)open+=long;if(row.mouth&&row.mouth===row.mouth.toUpperCase()){wide+=long;assert.ok(before!==null&&before===before.toLowerCase()||long<.12,'straight to '+row.mouth+': '+text);}
   });
   if(/[.!?。！？…,、，]$/.test(text))assert.equal(plan.mouths.at(-1),null,language+' '+text);
  }
  assert.ok(lines>400,language+' '+lines);assert.ok(wide/seconds<.46,language+' wide '+wide/seconds);assert.ok(open/seconds>.6&&open/seconds<.86,language+' open '+open/seconds);
 }
});
test('the lips meet at commas and full stops and before m, b and p, by letters, by kana and by hangul',()=>{
 const shutIn=(text,seconds)=>steps(phrasePlan(text,seconds)).filter(s=>s.mouth===null);
 for(const text of ['가자, 어서 가자.','Go on, then go.','行こう、早く行こう。','走吧，快走吧。','Đi đi, đi nhanh đi.']){const s=speakingMs(text)/1000;assert.ok(shutIn(text,s).filter(row=>row.till-row.from>.08).length>=2,text);}
 const met=text=>syllablesOf(text).rows.filter(row=>row.lips).length;assert.equal(met('나무 바다 파도'),3);assert.equal(met('나라 가다 하늘'),0);assert.ok(met('Remember a summer place')>=3);assert.equal(met('Go on and shine'),0);assert.equal(met('まぼろしのはな'),2);assert.equal(met('Mẹ bảo phải về'),3);
 for(const row of [['나무',2],['summer',2],['ごま',2]]){const plan=phrasePlan(row[0]+'다',.6);assert.ok(plan.mouths.slice(1,-1).includes(null),row[0]);}
 assert.equal(syllablesOf('밤에').rows[0].shut,true);assert.equal(syllablesOf('come home').rows.length,2);assert.equal(syllablesOf('The time').rows.length,2);
 assert.equal(phrasePlan('…',1),null);assert.equal(phrasePlan('가',0),null);
});
test('words are told apart in every language, and a phrase loses its breath towards its end',()=>{
 const words=text=>new Set(syllablesOf(text).rows.map(row=>row.word)).size;assert.equal(words('나는 집에 간다.'),3);assert.equal(words('I am going home.'),4);assert.equal(words('私は家に帰る。'),3);assert.ok(words('我们明天一起回家。')>=4);assert.equal(words('Tôi về nhà.'),3);
 const text='아가 아가 아가 아가 아가 아가 아가',plan=phrasePlan(text,2.2),half=2.2/2,open=(from,till)=>steps(plan).reduce((sum,s)=>sum+(s.mouth==='A'?Math.max(0,Math.min(till,s.till)-Math.max(from,s.from)):0),0);assert.ok(open(0,half)>open(half,2.2)*1.2,open(0,half)+' '+open(half,2.2));
 assert.equal(at(phrasePlan('버버 버버',.7),.01),'e','half open first');assert.ok(syllablesOf('가라!').phrases[0]===PHRASE.loud&&syllablesOf('가라…').phrases[0]===PHRASE.soft);
});
function speaker(id,data){const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const head=new TransformNode('mixamorig:Head',scene);return {engine,sheet:createFaceSheet({scene,nodes:[head],id,url:'data:,',data:{...data,joints:null},cut:id!=='joachim'})};}
test('everybody who speaks near has the half open mouths, and each sheet is spoken with what it has',async()=>{
 const faces=Object.entries(CAST_FACES).filter(([key])=>key!=='fallen-elena').flatMap(([key,spec])=>[[key,spec.data],...(spec.own?[[key+'-head',spec.own.data]]:[])]);faces.push(['rika',HERO_FACE.data],['joachim',async()=>({default:JSON.parse(file('data/faces-joachim.json'))})]);
 for(const [id,load] of faces){
  const data=(await load()).default,b=speaker(id,data),{sheet}=b;assert.equal(sheet.phrased,true,id);if(id!=='joachim')for(const half of 'eo')assert.ok(data.cells.mouth[half],id+' '+half);
  for(const face of ['neutral','angry','smile'])for(const mouth of ['A','E','O','e','o']){sheet.set(face);const shape=sheet.shape(mouth);assert.ok(data.cells.mouth[shape],id+' '+face+' '+mouth);if(id==='joachim'&&face==='angry')assert.ok(!['A','E'].includes(shape),'corners up in anger');}
  assert.equal(sheet.shape(null),null);
  // who smiles goes on smiling while he speaks
  if(data.cells.mouth.S){sheet.set('smile');assert.deepEqual(['A','E','O','e','o'].map(m=>sheet.shape(m)),['S','S','O','s','o'],id);sheet.set('neutral');assert.deepEqual(['A','E','O','e','o'].map(m=>sheet.shape(m)),['A','E','O','e','o'],id);}
  // a line through it: every mouth it is asked for is there, and it is shut afterwards
  sheet.set('neutral');const asked=[],say=sheet.say;sheet.say=(m,o)=>{asked.push(m);if(m)assert.ok(data.cells.mouth[m],id+' '+m);say(m,o);};const speech=createSpeech(()=>.5);speech.start(2.4,sheet,'그날 밤, 무엇을 보았나? 나는 못 봤네.');assert.equal(speech.phrased,true);let beats=0;while(speech.on){speech.step(1/30,sheet);if(speech.beat){beats++;speech.beat=0;}}
  assert.equal(asked.at(-1),null);assert.ok(new Set(asked).size>=4,id+' '+asked);assert.ok(beats>=2);for(let i=0;i<10;i++)sheet.step(1/30);assert.equal(sheet.mesh.isVisible,!!data.cells.base&&false,id);b.engine.dispose();
 }
 for(const id of ['elena','fallen-elena']){const b=speaker(id,JSON.parse(file(`data/faces-${id}.json`)));assert.equal(b.sheet.phrased,false);b.engine.dispose();}
});
test('a phrase begins with a small nod: two degrees at most, gently, gone again; looked at or not; Elena has none',()=>{
 for(const id of ['chief','elena'])for(const mark of [null,{x:0,y:1.55,z:3}]){
  const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const nodes=[],add=(name,parent,y)=>{const n=new TransformNode('mixamorig:'+name,scene);n.parent=parent;n.position.y=y;n.rotationQuaternion=new Quaternion();nodes.push(n);return n;},root=new TransformNode('root',scene);root.rotationQuaternion=new Quaternion();const head=add('Head',add('Neck',add('Spine2',add('Hips',root,.95),.3),.15),.08);
  let said=null;const sheet={id,phrased:id!=='elena',vowels:['A','E','O'],shape:m=>m,say(m){said=m;},show(){},step(){},dispose(){}},living=createLiving({scene,nodes,root,id,lids:sheet,random:()=>.5});living.set({look:false,breath:0});living.watch(mark);for(let i=0;i<240;i++)living.update(1/60);
  const still=head.absoluteRotationQuaternion.clone(),angle=()=>{head.computeWorldMatrix(true);return 2*Math.acos(Math.min(1,Math.abs(Quaternion.Dot(head.absoluteRotationQuaternion,still))))*180/Math.PI;};
  living.speak(3,null,'그날 밤, 무엇을 보았나.');let most=0,quick=0,was=angle();for(let i=0;i<300;i++){living.update(1/60);const now=angle();most=Math.max(most,now);quick=Math.max(quick,Math.abs(now-was));was=now;}
  if(id==='elena')assert.ok(most<.05,'Elena '+most);else{assert.ok(most>1&&most<=BOW*180/Math.PI+.05,'nod '+most);assert.ok(quick<1,'a frame '+quick);assert.ok(was<.15,'left '+was);}assert.equal(said,null);engine.dispose();
 }
});
// user 2026-12-28 of the first of these mouths: "군타 입모양 왜케 기괴하지". They were as wide as his smiling line, a tongue filled them and a red band ran through the half open ones. Measured in the
// pictures that the game loads (scripts/cast-rig/castfaces/mouth-measure.py), against the line of the shut mouth.
test('a mouth that speaks is narrower than the shut one, dark within, its teeth a thin row, its tongue low, nothing red',()=>{
 const measured=JSON.parse(readFileSync(new URL('./fixtures/mouth-measures.json',import.meta.url),'utf8')),names=[...Object.entries(CAST_FACES).filter(([id])=>id!=='fallen-elena').flatMap(([id,spec])=>[[id,spec.url],...(spec.own?[[id+'-head',spec.own.url]]:[])]),['rika',HERO_FACE.url]];assert.ok(names.length>=14);
 const WIDTH={A:[.55,.65],E:[.55,.65],e:[.55,.65],O:[.35,.4],o:[.33,.4],S:[.6,.75],s:[.6,.75],surprised:[.35,.42]};
 for(const [id,url] of names){
  const own=measured[id];assert.ok(own,id+': mouth-measure.py has not seen this sheet');
  assert.equal(own.sheet,createHash('sha256').update(readFileSync(new URL(url))).digest('hex').slice(0,16),id+': another picture than the measured one (mouth-measure.py)');
  for(const need of 'AEOeo')assert.ok(own.mouths[need],id+' '+need);
  for(const [mouth,m] of Object.entries(own.mouths)){
   const at=`${id} ${mouth} ${JSON.stringify(m)}`,half=['e','o','s'].includes(mouth);assert.ok(m.width>=WIDTH[mouth][0]&&m.width<=WIDTH[mouth][1],'width: '+at);
   assert.ok(m.teeth<=.2&&(!half||m.teeth===0),'teeth: '+at);assert.ok(m.tongue<=1/3&&(!half&&mouth!=='E'||m.tongue===0),'tongue: '+at);assert.ok(m.dark>=(half?.98:.74),'dark: '+at);assert.ok(m.red<=.29,'red: '+at);
   if(half)assert.ok(m.tall<=own.shut*.15,'half open: '+at);
  }
 }
});
test('no lower lip is cut off by a beard',()=>{
 const looks=readFileSync(new URL('../scripts/cast-rig/castfaces/softmouth.py',import.meta.url),'utf8');assert.match(looks,/np\.maximum\(a,cv2\.resize\(own,/);
});
