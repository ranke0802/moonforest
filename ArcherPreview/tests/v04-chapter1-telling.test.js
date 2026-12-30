// Chapter 1 told as chapter 2 is (0.4, user 2026-12-25): the end of a heavy quest is not announced, whoever the story sends her to
// speaks at once, she is seen hearing what she is told, she comes home early in the morning and writes at night, the talk has its
// own music and always gives it back, and out of the cave the story takes the road home itself. Played through the real boot with
// the page and the player of v03-playthrough.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {QUESTS,DIALOGUES,QUIET,NPCS,ERRANDS} from '../src/v03/data/chapter1.js';
import {createTalkShots} from '../src/v03/talk-shots.js';
import {GameAudio} from '../src/game-audio.js';
import {setupBgm} from '../src/v03/bgm.js';
import {useLanguage,localizeChapter,t} from '../src/v03/i18n.js';
import {MAP_PORTALS,mapPortals} from '../src/map-route.js';
globalThis.playthroughLibrary=true;
const {harness,createPlayer,seedSlot,settle}=await import('./v03-playthrough.test.js');

const index=id=>QUESTS.findIndex(quest=>quest.id===id),at=(id,step=0)=>({v:2,id,quest:index(id),step,count:0,done:[]}),step=(id,name)=>QUESTS[index(id)].steps.find(row=>row.id===name);
const real=ms=>new Promise(resolve=>setTimeout(resolve,ms));
// A record opened at a step; the game's clock, its music and its sounds are written down.
async function open(cursor,map='village',errands=null){
 const h=harness(seedSlot({cursor,map,greeted:NPCS.map(npc=>npc.id),errands})),p=createPlayer(h,{notes:[]}),log={hours:[],held:false,music:[],sounds:[]};
 h.world.v03Remaster={hour:13,setHour(hour){this.hour=hour;log.hours.push({hour,dark:h.shell.director?.covered===true,map:h.world.mapId});},holdHour(on){log.held=on;}};
 h.api.lendMusic=name=>{log.music.push(name);return true;};h.api.takeMusicBack=()=>{log.music.push(null);return true;};
 h.api.playSound=name=>{log.sounds.push(name);};h.api.startDoppelgangerDuel=()=>{};
 h.finishSplash();await h.reveal();h.click('[data-action="load"]');await settle();h.click('.v03-slot[data-slot="1"]');await settle();h.click('[data-chapter="1"]');await settle(40);h.update();
 assert.equal(h.shell.screen,'play');
 return {h,p,log,story:h.shell.story,done:()=>h.shell.dispose?.()};
}
// Up to somebody, and the button.
async function press(g,id){const who=g.story.castVisual(id).position;Object.assign(g.h.player.position,{x:who.x,z:who.z+1.5});g.p.frames(2);g.h.click('.v03-prompt');await settle(3);}
const caption=g=>g.h.document.querySelector('.v03-dialogue-text').textContent;
const next=async g=>{g.h.click('.v03-dialogue-next');await settle(2);};

test('P1: the end of a heavy quest is paid and not announced',async()=>{
 assert.deepEqual([...QUIET],['M14','M09','M13']);
 for(const [cursor,id,who,gold,quiet] of [[at('M09',1),'M09','innkeeper',100,true],[at('M10',0),'M10','foster-father',QUESTS[index('M10')].reward.gold??0,false]]){
  const g=await open(cursor),purse=g.h.wallet.balance;
  try{
   await press(g,who);await g.p.finish();/* the card comes when the name of the village has gone (4.3 s at most, 2026-12-31) */g.p.frames(300);
   assert.ok(g.h.economy.hasSettledQuest(id),id+' is settled');assert.equal(g.h.wallet.balance-purse,gold,id+' is paid');
   assert.equal(g.h.seen.has(t('hud.questDone')),!quiet,id+': the card');
   if(quiet)assert.equal([...g.h.seen.keys()].some(text=>text.includes(t('reward.gold',{n:gold}))),false,id+': no reward over it');
  }finally{g.done();}
 }
});

test('P2: a quest line waiting is said at once; the services come when he is spoken to again',async()=>{
 const g=await open(at('M14',1));
 try{
  await press(g,'foster-father');assert.equal(g.p.menuShown(),false,'no sparring menu before the reunion');assert.equal(caption(g),DIALOGUES['home-father'][0].text);
  await g.p.finish();assert.equal(g.p.log().quest().id,'M09');g.p.frames(4);
  await press(g,'foster-father');assert.equal(g.p.menuShown(),true,'the second time his services');
 }finally{g.done();}
});

test('P3: a line may ask for the shot of the one who listens; without room for it the one talked to is seen',async()=>{
 const make=clear=>{
  const camera={alpha:-1.2,beta:1.1,radius:9,lowerRadiusLimit:4,upperRadiusLimit:18,upperBetaLimit:1.5,minZ:.2},hero={position:{x:0,y:0,z:0},rotation:{y:0}};
  const shots=createTalkShots({api:{world:{camera,navigation:{segmentClear:clear,free:()=>true}},getPlayer:()=>hero},reduced:()=>true});
  return {shots,on:shots.begin({npc:{name:'촌장'},visual:{position:{x:0,y:0,z:1.6},height:1.7}})};
 };
 const {shots,on}=make(()=>true);assert.equal(on,true);
 shots.line('촌장',0,9);assert.equal(shots.shot,'two');shots.line('촌장',1,9);assert.equal(shots.shot,'them');
 shots.line('촌장',2,9,'hero');assert.equal(shots.shot,'hero','she hears it');shots.line('촌장',3,9,'two');assert.equal(shots.shot,'two');shots.line('촌장',4,9,'them');assert.equal(shots.shot,'them');shots.line('나',5,9);assert.equal(shots.shot,'hero');shots.end();
 // Her side is walled up (the eye by him that would see her): he stays in the picture, nothing is left hanging.
 const walled=make((a,b)=>!(b.z>1.2));if(walled.on){walled.shots.line('촌장',1,9,'hero');assert.equal(walled.shots.shot,'them');}
 // The table of the report, line by line, and the words of it untouched in every language.
 const want={'chief-ghoul':'9:hero 11:two 12:them','chief-report':'2:two 4:hero 5:them','jeffrey-truth':'3:hero 4:them','jeffrey-bear':'2:hero 3:them','instructor-joachim':'2:two 3:hero 4:them','instructor-call':'4:hero','herbalist-poison':'3:hero 4:them','chief-request':'3:hero 4:them','chief-halian':'6:two 7:them','inn-arrive':'2:hero 3:them','inn-ending':'4:hero 5:them','jeffrey-witch':'4:hero 5:them','driver-thanks':'2:two 3:hero'};
 for(const [id,row] of Object.entries(want))assert.equal(DIALOGUES[id].map((line,i)=>line.shot?i+':'+line.shot:null).filter(Boolean).join(' '),row,id);
 try{
  for(const lang of ['en','ja','vi','zh']){
   await useLanguage(lang);const source={DIALOGUES,QUESTS},copy=structuredClone(source);localizeChapter(copy,source);
   for(const id of Object.keys(want))assert.deepEqual(copy.DIALOGUES[id].map(line=>line.shot??null),DIALOGUES[id].map(line=>line.shot??null),lang+' '+id);
   assert.equal(copy.QUESTS[index('M14')].steps[0].hour,6.5);
  }
 }finally{await useLanguage('ko');}
 // In play: the chief tells of the look he had seen, and she is in the picture.
 const g=await open(at('M09',0));
 try{
  g.h.world.navigation.segmentClear=()=>true;await press(g,'chief');const seen=[];
  for(let i=0;i<DIALOGUES['chief-ghoul'].length;i++){seen.push(g.story.shots.shot);await next(g);}
  assert.deepEqual([seen[8],seen[9],seen[10],seen[11],seen[12]],['them','hero','them','two','them'],seen.join(' '));
 }finally{g.done();}
});

test('P6: home early in the morning, by whichever way; the clock stands until the village has met her',async()=>{
 // On foot from the plains, and out of the village and in again.
 const g=await open(at('M14',0),'great-plains');
 try{
  assert.deepEqual(g.log.hours,[],'not while she is on the road');await g.p.goTo('village');
  assert.equal(g.log.hours.at(-1).hour,6.5);assert.equal(g.log.held,true);const n=g.log.hours.length;g.p.frames(30);assert.equal(g.log.hours.length,n,'set once');
  await g.p.goTo('great-plains');assert.equal(g.log.held,false,'the plains have their own time');
  Object.assign(g.h.player.position,{x:0,z:0});await g.p.goTo('village');assert.ok(g.log.hours.length>n);assert.equal(g.log.held,true);
  Object.assign(g.h.player.position,step('M14','home').at);for(let i=0;i<60&&!g.story.dialogueOpen;i++){g.p.frames(10);await settle(2);}
  assert.equal(g.story.dialogueOpen,true);await g.p.finish();assert.equal(g.p.log().step().id,'father');assert.equal(g.log.held,false,'then it goes on');
 }finally{g.done();}
 // A record opened in the village: left for the title and gone on with, twice.
 const r=await open(at('M14',0));
 try{
  assert.equal(r.log.hours.at(-1).hour,6.5);r.p.frames(2);assert.equal(r.log.held,true);
  assert.equal(await r.h.shell.returnToTitle(),true);assert.equal(r.log.held,false);r.h.world.v03Remaster.hour=15;await settle();
  r.h.click('[data-action="load"]');await settle();r.h.click('.v03-slot[data-slot="1"]');await settle();r.h.click('[data-chapter="1"]');await settle(40);r.p.frames(3);
  assert.equal(r.h.world.mapId,'village');assert.equal(r.h.world.v03Remaster.hour,6.5,'and morning again');assert.equal(r.log.held,true);
 }finally{r.done();}
});

// 2026-12-26 (user): it no longer begins by itself after Milona's last word: Rika goes to the door of the inn for it.
const toInn=g=>{const door=step('M13','letter').at;Object.assign(g.h.player.position,{x:door.x,z:door.z});};
test('P6, P7: the letter is written at night, behind a dark, once she goes to the inn for it; left in it nothing opens over the title',async()=>{
 const g=await open(at('M09',1));
 try{
  await press(g,'innkeeper');assert.equal(g.log.music.at(-1),'v03_elena_saint');await g.p.finish();
  assert.equal(g.p.log().quest().id,'M13');g.p.frames(400);assert.deepEqual(g.log.music,['v03_elena_saint',null],'the village is heard until then');assert.deepEqual(g.log.hours,[]);assert.equal(g.story.dialogueOpen,false);assert.equal(g.h.shell.director.covered,false);
  toInn(g);g.p.frames(90);assert.equal(g.h.shell.director.covered,true);assert.equal(g.story.dialogueOpen,false);
  // To the title in the dark.
  assert.equal(await g.h.shell.returnToTitle(),true);assert.equal(g.log.music.at(-1),null,'given back');await real(520);await settle();
  assert.equal(g.story.dialogueOpen,false);assert.equal(g.h.shell.director.covered,false);assert.equal(g.p.log().quest().id,'M13','the letter waits');
  g.h.click('[data-action="load"]');await settle();g.h.click('.v03-slot[data-slot="1"]');await settle();g.h.click('[data-chapter="1"]');await settle(40);
  assert.deepEqual(g.log.hours,[],'a record opened before it: by day');
  g.h.player.position.x=4;g.p.frames(4);toInn(g);g.p.frames(90);for(let i=0;i<60&&!g.story.dialogueOpen;i++){await real(25);await settle(2);}
  assert.equal(g.story.dialogueOpen,true);assert.equal(caption(g),DIALOGUES['home-letter'][0].text);
  assert.deepEqual([g.log.hours.at(-1).hour,g.log.hours.at(-1).dark],[22,true],'the hour turns where nobody sees it');assert.equal(g.log.music.at(-1),'v03_elena_saint');
  await g.p.finish();await settle(20);assert.equal(g.p.log().finished,true);assert.equal(g.log.music.at(-1),null);assert.equal(g.log.held,false);
 }finally{g.done();}
});

test('P7: whatever ends the talk gives the music back: its last line, the title, another map',async()=>{
 const g=await open(at('M09',0));
 try{
  await press(g,'chief');assert.deepEqual(g.log.music,['v03_elena_saint']);await next(g);
  assert.equal(await g.h.shell.returnToTitle(),true);assert.deepEqual(g.log.music,['v03_elena_saint',null]);
  await settle();g.h.click('[data-action="load"]');await settle();g.h.click('.v03-slot[data-slot="1"]');await settle();g.h.click('[data-chapter="1"]');await settle(40);g.p.frames(3);
  await press(g,'chief');await g.p.finish();assert.deepEqual(g.log.music,['v03_elena_saint',null,'v03_elena_saint',null],'the next step is a walk: the village is heard');
  // A trip taken out of a talk (a rescue travel): given back as the place changes.
  await press(g,'innkeeper');assert.equal(g.log.music.at(-1),'v03_elena_saint');g.story.arrive('great-plains');assert.equal(g.log.music.at(-1),null);
 }finally{g.done();}
 // An ordinary talk asks for nothing.
 const o=await open(at('M14',1));try{await press(o,'foster-father');await o.p.finish();assert.deepEqual(o.log.music,[]);}finally{o.done();}
});

const node=()=>({gain:{value:1,cancelScheduledValues(){},setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v,when){this.value=v;this.when=when;},setTargetAtTime(v){this.value=v;}},connect(){},disconnect(){}});
async function village(){
 const ctx={state:'running',currentTime:0,destination:{},sources:[],createGain:node,createBufferSource(){const s={playbackRate:{value:1},connect(){},disconnect(){},start(...a){this.started=a;},stop(){}};this.sources.push(s);return s;},
  async decodeAudioData(){return {duration:70,length:70*32000,sampleRate:32000,numberOfChannels:2};},async resume(){},async suspend(){},async close(){this.state='closed';}};
 const audio=new GameAudio({contextFactory:()=>ctx,manifestUrl:new URL('https://example.test/assets/audio.json'),fetcher:async url=>String(url).endsWith('.json')?{ok:true,json:async()=>({sounds:{},music:Object.fromEntries(['boss','village','forest','cave','combat','elena_saint'].map(k=>[k,{url:k+'.mp3',volume:.3}])),ambience:{}})}:{ok:true,arrayBuffer:async()=>new ArrayBuffer(4)}});
 setupBgm({addMusic:e=>audio.addMusic(e),setScoreMap:m=>audio.setScoreMap(m)});await audio.unlock();await audio.loading;audio.setEnvironment('warrior-v3');assert.equal(await heard(audio,'v03_village'),'v03_village');return {audio,ctx};
}
const heard=async(audio,key)=>{for(let i=0;i<80&&audio.music?.key!==key;i++)await real(5);return audio.music?.key;};

test('P7: the village goes on from where it was, under a slow fade, and a screen that takes the music keeps it',async()=>{
 const {audio,ctx}=await village(),[lo,hi]=audio.beds.definitions.music.v03_village.loop;
 ctx.currentTime=41;assert.equal(audio.lendMusic('v03_elena_saint',2.2),true);assert.equal(await heard(audio,'v03_elena_saint'),'v03_elena_saint');
 assert.equal(audio.lendMusic('v03_elena_saint',2.2),true,'asked twice: the same loan');ctx.currentTime=95;
 assert.equal(audio.takeMusicBack(2.2),true);assert.equal(await heard(audio,'v03_village'),'v03_village');
 const from=ctx.sources.at(-1).started[1];assert.ok(Math.abs(from-(lo+41%(hi-lo)))<1e-6,'from '+from);assert.ok(Math.abs(audio.music.gain.gain.when-(95+2.2))<1e-6,'slowly');
 assert.equal(audio.takeMusicBack(),false,'once');
 // And again, from a voice that itself began in the middle.
 ctx.currentTime=100;audio.lendMusic('v03_elena_saint');await heard(audio,'v03_elena_saint');audio.takeMusicBack();await heard(audio,'v03_village');assert.ok(Math.abs(ctx.sources.at(-1).started[1]-(lo+46%(hi-lo)))<1e-6);
 // The title comes in while it is lent: its score is its own, and giving back takes nothing from it.
 audio.lendMusic('v03_elena_saint');audio.setScore('v03_prologue');assert.equal(audio.takeMusicBack(),false);assert.equal(audio.score,'v03_prologue');assert.equal(audio.lendMusic('v03_elena_saint'),false);audio.setScore(null);
 // A trip ends the loan by itself.
 audio.lendMusic('v03_elena_saint');audio.setEnvironment('warrior-plains');assert.equal(await heard(audio,'v03_plains'),'v03_plains');assert.equal(audio.takeMusicBack(),false);
 // Chapter 2's silence is not broken, and its own scores start as they always did.
 audio.setQuiet(true);assert.equal(audio.lendMusic('v03_elena_saint'),false);audio.setQuiet(false);audio.dispose?.();
});

test('P8: after a talk the view comes round to the way on, in chapter 1 too, and not in its first fight',async()=>{
 const g=await open(at('M14',1));
 try{
  // Her back to where the chief is, as she stands before her father.
  const at=g.story.castVisual('foster-father').position,chief=g.story.castVisual('chief').position,p={x:at.x,z:at.z+1.5},back=Math.atan2(chief.z-p.z,chief.x-p.x);
  await press(g,'foster-father');g.story.shots.end();g.h.camera.alpha=back;await g.p.finish();g.p.frames(150);
  const want=Math.atan2(-(chief.z-p.z),-(chief.x-p.x)),off=a=>Math.abs(Math.atan2(Math.sin(want-a),Math.cos(want-a)));
  assert.ok(off(back)>3&&off(g.h.camera.alpha)<.5,`off ${off(back).toFixed(2)} -> ${off(g.h.camera.alpha).toFixed(2)}`);
 }finally{g.done();}
 const f=await open(at('M00',0),'great-plains');
 try{f.h.battle.encounters=[];f.h.battle.combatCount=0;f.p.frames(5);const before=f.h.camera.alpha;f.p.frames(120);assert.equal(f.p.log().step().id,'fight');assert.equal(f.h.camera.alpha,before);}finally{f.done();}
 // Told to its end with nothing left to do, no step to look at: nothing breaks.
 const e=await open({v:2,id:'#end',quest:QUESTS.length,step:0,count:0,done:[]});try{e.p.frames(60);}finally{e.done();}
});

test('P12: a short dark between the testimony and the list of rewards; the bell with the news of the raid',async()=>{
 const last=QUESTS[index('M04')].steps.length-1,g=await open(at('M04',last));
 try{
  await press(g,'youth');for(let i=0;i<DIALOGUES['jeffrey-truth'].length;i++)await next(g);
  assert.equal(g.h.shell.director.covered,true);assert.equal(g.p.menuShown(),false);assert.equal(g.p.log().quest().id,'M04');
  for(let i=0;i<40&&!g.p.menuShown();i++){await real(25);await settle(2);}
  assert.equal(g.p.menuShown(),true);await real(260);assert.equal(g.h.shell.director.covered,false);await g.p.finish();assert.equal(g.p.log().quest().id,'M11');
 }finally{g.done();}
 // To the title in that dark: no list over the title, and nothing is paid.
 const left=await open(at('M04',last));
 try{
  await press(left,'youth');for(let i=0;i<DIALOGUES['jeffrey-truth'].length;i++)await next(left);
  assert.equal(await left.h.shell.returnToTitle(),true);await real(560);await settle(6);assert.equal(left.story.dialogueOpen,false);assert.equal(left.p.log().quest().id,'M04');assert.equal(left.h.economy.hasSettledQuest('M04'),false);
 }finally{left.done();}
 assert.deepEqual(DIALOGUES['jeffrey-waves-offer'].map(line=>line.cue?.sound??null),[null,'alarm',null]);
 const w=await open(at('M07',0),'village',{active:{},finished:ERRANDS.map(errand=>errand.id).filter(id=>id!=='W01')});
 try{await press(w,'youth');assert.equal(caption(w),DIALOGUES['jeffrey-waves-offer'][0].text);assert.equal(w.log.sounds.filter(name=>name==='v03_alarm_bell').length,0,'it rings as he hears them come');}finally{w.done();}
});

test('P14: out of the cave after Elena, in the dark, to the road before the gate; everybody else walks as before',async()=>{
 const home=step('M14','home'),g=await open(at('M14',0),'witch-cave');
 try{
  Object.assign(g.h.player.position,{x:0,z:0});g.p.frames(30);assert.equal(g.h.shell.inspect().story.guide,'exit:village');assert.equal(g.story.travelBlocked('warrior-v4'),false,'she may look about as long as she likes');
  const trips=[],go=async to=>{trips.push([to,g.h.shell.director.covered]);g.h.state.character=to;g.h.state.mapId=g.h.world.mapId='village';Object.assign(g.h.player.position,MAP_PORTALS['great-plains'].arrival);await g.story.arrive('village');g.p.frames(3);return true;};
  assert.equal(g.h.shell.leaveFor('warrior-plains',go),false,'only its own way out');
  assert.equal(g.h.shell.leaveFor('warrior-v4',go),true);assert.equal(g.h.shell.leaveFor('warrior-v4',go),true,'pressed twice');assert.deepEqual(trips,[]);
  await real(420);await settle(4);assert.deepEqual(trips,[['warrior-v3',true]]);assert.equal(g.h.shell.director.covered,false);
  assert.equal(g.h.world.v03Remaster.hour,6.5);g.p.frames(30);assert.equal(g.story.dialogueOpen,false,'not on top of her as the picture comes up');
  const way=Math.hypot(g.h.player.position.x-home.at.x,g.h.player.position.z-home.at.z)-home.at.radius;assert.ok(way>3&&way<9,'a few steps: '+way.toFixed(1));
  g.h.player.position.z-=way+.2;for(let i=0;i<30&&!g.story.dialogueOpen;i++){g.p.frames(4);await settle(2);}assert.equal(caption(g),DIALOGUES['home-again'][0].text);
 }finally{g.done();}
 // The title in the dark: no trip.
 const q=await open(at('M14',0),'witch-cave');
 try{const trips=[];assert.equal(q.h.shell.leaveFor('warrior-v4',async to=>trips.push(to)),true);assert.equal(await q.h.shell.returnToTitle(),true);await real(420);assert.deepEqual(trips,[]);assert.equal(q.h.shell.director.covered,false);assert.equal(q.h.shell.leaveFor('warrior-v4',async()=>{}),false);}finally{q.done();}
 // A later step in the cave, and a record that is in the forest or on the plains already.
 for(const [cursor,map,by] of [[at('M14',1),'witch-cave','warrior-v4'],[at('M08',0),'witch-cave','warrior-v4'],[at('M14',0),'monster-forest','warrior-plains'],[at('M14',0),'great-plains','warrior-v3']]){
  const o=await open(cursor,map);try{assert.equal(o.h.shell.leaveFor(by,async()=>{throw Error('no');}),false,map+' '+cursor.id);}finally{o.done();}
 }
 // The portal of the cave is the one named, and main.js asks before it takes the road.
 assert.equal(mapPortals('witch-cave')[0].destination,home.leave.by);
 assert.match(readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),/leaveFor\?\.\(portal\.destination,to=>mapTransition\.travel\(travelUrl\(location\.href,to\),\{minimap:true\}\)\)===true\)return;/);
});
