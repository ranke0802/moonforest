// Chapter 2 with the player doing something else in between (2026-12-23): off to another map by the region map, back to
// the title and on again, a window opened over a scene, in the saddle, fallen in a fight. After each the story stands as
// it did, everybody is where it has them, and something on the screen says where to go.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STREAM} from '../src/v03/data/chapter2/stream.js';
import {createChapter2,play,useFrameClock} from './helpers/chapter2-fixture.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {ArenaNavigation} from '../src/navigation.js';
import {MAP_PORTALS} from '../src/map-route.js';

const quiet=t=>{const real=console.warn;console.warn=(...a)=>{if(!/unavailable|skipped/.test(String(a[0])))real(...a);};t.after(()=>{console.warn=real;});};
const STEPS=elenaJournal('ko').QUESTS.flatMap(quest=>quest.steps.map(step=>({key:quest.id+'/'+step.id,step}))),MAPS=['village','great-plains','monster-forest','witch-cave'];
const stand=(g,x,z)=>{g.hero.position.x=x;g.hero.position.z=z;};
const begin=(t,options)=>{quiet(t);const restore=useFrameClock(),g=createChapter2(options);t.after(()=>{g.dispose();restore();});return g;};

test('back to the title on the same page and on again: the party stands there, and every step can still be finished',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);
 for(const {key} of STEPS){
  const g=createChapter2({at:key});
  try{
   await g.until(()=>g.story.dialogueOpen||g.director.waiting,40);await g.frames(3);if(g.key()!==key)continue;
   g.title();assert.equal(g.party.on,false);g.stage.sync('great-plains');assert.equal(g.party.on,false,key+': nobody of the chapter on the way to the title');
   g.resume();await g.frames(4);assert.equal(g.party.on,true,key);assert.deepEqual([...g.party.members],g.stage.row.members,key);
   assert.ok(await play(g),key+' cannot be finished after the title');
  }finally{g.dispose();}
 }
});
test('from another map, whatever the step asks for, the light and the minimap lead back; on its own map they show the spot',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);let led=0,spots=0;
 for(const {key,step} of STEPS)for(const map of MAPS){
  const g=createChapter2({at:key});
  try{
   if(step.carry)continue;g.trip(map);stand(g,-30,-60);await g.frames(6);
   if(g.key()!==key||g.story.dialogueOpen||g.director.active||g.director.covered)continue;
   const home=step.map??g.content.NPCS.find(npc=>npc.id===step.targets?.[0])?.map,guide=g.story.inspect().guide,at=key+' on '+map;
   if(home!==map){led++;assert.equal(guide,'exit:'+home,at);assert.equal(g.marks.some(mark=>mark.glyph==='>'),true,at+': an arrow on the minimap');}
   else if(step.at){spots++;assert.equal(guide,'spot:'+step.id,at);assert.deepEqual(g.marks.filter(mark=>mark.glyph==='*').map(({x,z})=>({x,z})),[{x:step.at.x,z:step.at.z}],at);}
  }finally{g.dispose();}
 }
 assert.ok(led>150&&spots>15,led+' '+spots);
});
test('he waits at his post until she comes: after a load, and after a trip in between, never at her side before',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);
 for(const [key,post] of [['E22/gate',[.6,58.5]],['E23/excuse',[-2.4,-.4]],['E24/night',[2.5,52.1]],['E27/moon',[2.5,52.1]]]){
  const g=createChapter2({at:key});
  try{
   stand(g,20,-20);await g.frames(20);let he=g.ally();assert.deepEqual([he.id,he.x,he.z],['joachim',...post],key);assert.ok(he.gap>9);
   assert.equal(g.party.swap(),false,key+': nobody changes hands across the village');
   g.trip('great-plains');await g.frames(20);assert.equal(g.party.ready,true);assert.equal(g.ally(),null,key+': he has not come along');assert.equal(g.party.body('joachim').shown,false);assert.equal(g.party.swap(),false);
   g.trip('village');stand(g,20,-20);await g.frames(20);he=g.ally();assert.deepEqual([he.x,he.z],post,key+': there again');
   assert.ok(await play(g),key);
  }finally{g.dispose();}
 }
 // Met once, he is beside her wherever she goes.
 const g=createChapter2({at:'E22/gate'});t.after(()=>g.dispose());stand(g,20,-20);await g.frames(10);stand(g,.6,52);await g.frames(4);g.trip('great-plains');await g.frames(10);assert.ok(g.ally().gap<3);
});
test('the evening of the soup: he is on the palisade, not at her elbow while she asks for his bowl',async t=>{
 const g=begin(t,{at:'E26/back'});await g.until(()=>g.party.ready);await play(g);await g.frames(40);
 assert.equal(g.key(),'E27/soup');assert.deepEqual([...g.party.members],['elena']);assert.equal(g.party.active,'elena');
 const post=g.story.castVisual('joachim').position;assert.ok(post.z>50);
 assert.ok(await play(g));assert.equal(g.key(),'E27/moon');await g.frames(4);assert.deepEqual([...g.party.members],['elena','joachim']);
 const he=g.ally();assert.ok(Math.hypot(he.x-post.x,he.z-post.z)<.1,'he has not moved');assert.equal(g.story.castVisual('joachim'),null,'and there is one of him');
});
test('Jeffrey stays where she told him to while the gate is fought for, and says nothing of a quiet palisade',async t=>{
 const g=begin(t,{at:'E22/alarm'});await play(g);await g.frames(30);assert.equal(g.key(),'E22/gate');
 const boy=g.story.member('youth');assert.ok(boy.visual.position.z<20);assert.equal(g.story.people.filter(row=>row.npc.id==='youth').length,1);
 for(const lang of ['ko','en','ja','zh','vi'])assert.ok(elenaJournal(lang).DIALOGUES[boy.npc.idle][0].text);
 const night=createChapter2({at:'E22/bell'});t.after(()=>night.dispose());await night.frames(5);
 for(const id of ['youth','innkeeper','foster-father','chief','smith','elder'])assert.equal(night.story.member(id),null,id+' is abed past ten');
 assert.ok(night.story.member('herbalist'),'the sickroom is up');
 const later=createChapter2({at:'E23/excuse'});t.after(()=>later.dispose());await later.frames(5);assert.ok(later.story.member('youth').visual.position.z>50,'back at his gate the next day');
});
test('whoever has fallen lies in the village, not on every map',async t=>{
 const g=begin(t,{at:'E30/run'});await g.frames(10);assert.equal(g.party.body('joachim').shown,true);
 g.trip('great-plains');await g.frames(20);assert.equal(g.party.ready,true);assert.equal(g.party.body('joachim').shown,false);
 g.trip('village');await g.frames(20);assert.equal(g.party.body('joachim').shown,true);assert.ok(await play(g));
});
test('the one behind recovers little by little, wholly after a fall and a night at the inn; the hour of the story stays',async t=>{
 const g=begin(t,{at:'E26/plan'});g.go('village');await g.until(()=>g.party.ready);await g.frames(30);
 const life=()=>g.document.querySelector('[data-member=elena] .life i').style.transform,share=()=>Number(/[\d.]+/.exec(life())[0]);
 g.battle.combat.hp=50;assert.equal(g.party.swap('joachim'),true);await g.frames(2);assert.equal(share(),.1);
 await g.frames(30*20);const rested=share();assert.ok(rested>.17&&rested<.25,'as fast as whoever is in front: '+rested);
 g.story.resetCombatTransient();await g.frames(2);assert.equal(share(),1,'up again after a fall, both of them');
 await g.frames(60);g.battle.combat.hp=100;assert.equal(g.party.swap('elena'),true);await g.frames(60);assert.equal(g.party.swap('joachim'),true);
 // The inn: its morning is not the story's.
 const hour=g.stage.row.hour;g.api.rest=()=>g.sky.setHour(7);const inn=g.story.castVisual('innkeeper').position;stand(g,inn.x,inn.z);await g.frames(3);g.click('.v03-prompt');
 // (The choices take a press only after a moment, on the real clock.)
 const slept=()=>g.sky.hours.some(row=>row.hour===7),until=performance.now()+5000;while(!slept()&&performance.now()<until){g.document.querySelectorAll('.v03-dialogue-choice')[1]?.dispatchEvent(new g.window.Event('click',{bubbles:true}));await g.frames(1);}
 assert.ok(slept());assert.equal(g.sky.hour,hour);
});
test('a window over a picture that waits for a key keeps its keys; the picture still waits after it',async t=>{
 const g=begin(t,{at:'E27/ring'});await g.until(()=>g.director.waiting);
 const bag=g.document.createElement('dialog');bag.setAttribute('open','');g.document.body.append(bag);
 for(const code of ['Enter','KeyE'])g.press(code);await g.frames(30);assert.equal(g.key(),'E27/ring');assert.equal(g.director.waiting,true);
 bag.remove();g.press('KeyE');assert.ok(await g.until(()=>g.key()!=='E27/ring',200));
 // The bag does not open over a told scene in the first place, as over a talk.
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.match(main,/const canOpen=\(\)=>!scene\.isDisposed&&ready[^\n]*story\?\.cutActive[^\n]*story\?\.dialogueOpen/);
});
test('a scene that opens in the saddle: the horse is sent off in the dark, not left standing between the two',async t=>{
 const g=begin(t,{at:'E25/rain'}),left=[];g.world.riding={active:true,phase:'mounted',leave(){left.push(g.director.covered);this.active=false;this.phase='on-foot';}};
 stand(g,g.step.at.x,g.step.at.z);assert.ok(await g.until(()=>g.director.active,200));assert.deepEqual(left,[true]);assert.ok(await play(g));
});
test('whoever sat up by a bed all night does not begin the next day in the saddle, and what the story has to say is said on foot',async t=>{
 const g=begin(t,{at:'E25/wake'}),left=[];g.world.riding={active:true,phase:'mounted',leave(){left.push(g.key());this.active=false;this.phase='on-foot';}};
 stand(g,g.step.at.x,g.step.at.z);await g.frames(2);g.world.riding.active=true;assert.ok(await play(g));assert.ok(await g.until(()=>g.stage.row?.at==='E25/boar',400));assert.equal(left.length,1,'the horse is gone');assert.equal(g.world.riding.active,false);
 const two=begin(t,{at:'E26/plan'}),off=[];two.world.riding={active:true,phase:'mounted',leave(){off.push(two.story.dialogueOpen);this.active=false;this.phase='on-foot';}};
 assert.ok(await play(two));assert.deepEqual(off,[false],'before the first line');
});
test('the wagon that has driven on leaves no unseen wall on the road',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);
 for(const [key,free] of [['E21/horse',false],['E25/herbs',true]]){
  const g=createChapter2({at:key});try{g.world.navigation=new ArenaNavigation([]);g.world.navigation.constrain=()=>{};await g.frames(6);assert.equal(g.world.navigation.free({x:-78.4,z:-29.4},.35,200),free,key);}finally{g.dispose();}
 }
});
test('Rika’s bout: out of the cave in the middle and back at its mouth, it begins again only at the altar',async t=>{
 const g=begin(t,{at:'E33/duel'}),bout=()=>g.stage.rival?.inspect().active===true;stand(g,29,-27);assert.ok(await g.until(bout,200));
 g.trip('monster-forest');await g.frames(20);assert.equal(g.stage.rival,null);
 const mouth=MAP_PORTALS['witch-cave'];g.trip('witch-cave');stand(g,mouth.x,mouth.z);await g.frames(120);assert.equal(bout(),false);assert.equal(g.key(),'E33/duel');assert.equal(g.story.inspect().guide,'spot:duel');
 assert.ok(await play(g));
});
test('the trip into the forest that could not begin is asked for again',async t=>{
 const g=begin(t,{at:'E31/door'});await play(g);assert.equal(g.key(),'E31/woods');let asked=0;const travel=g.api.travel;g.api.travel=async character=>++asked<3?false:travel(character);
 assert.ok(await g.until(()=>g.state.mapId==='monster-forest',900));assert.equal(asked,3);assert.ok(await play(g));
});
test('the night at the child’s bed begins in the evening they come back',async t=>{
 const g=begin(t,{at:'E25/wake'});await g.frames(6);assert.ok(g.sky.hour>=18&&g.sky.hour<22,'hour '+g.sky.hour);
});
test('on a touch screen an objective names the button, not the key, in five languages',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);
 for(const lang of ['ko','en','ja','zh','vi'])for(const [key,word] of [['E21/horse','touchF'],['E24/swap','touchTab']])for(const touch of [true,false]){
  const g=createChapter2({at:key,lang,touch});try{await g.frames(2);const shown=g.document.body.textContent,step=g.step.text;assert.equal(shown.includes(step),!touch,lang+key+touch);if(touch)assert.ok(shown.includes(step.replace(/(F|Tab)(?=[)）])/,g.content.WORDS[word].replaceAll(' ','\u00a0'))),lang+' '+key);}finally{g.dispose();}
 }
});
test('Baltan spars with whoever carries a sword: he has nothing to ask of the saint',async t=>{
 const g=begin(t,{at:'E26/plan'});g.go('village');g.api.startDoppelgangerDuel=async()=>true;await g.until(()=>g.party.ready);await g.frames(30);
 const at=g.story.castVisual('foster-father').position,open=async()=>{stand(g,at.x,at.z);await g.frames(3);g.click('.v03-prompt');await g.frames(2);const menu=g.document.querySelector('.v03-dialogue-choices')?.hidden===false;if(!menu)while(g.story.dialogueOpen){g.click('.v03-dialogue-next');await g.frames(1);}await g.frames(4);return menu;};
 assert.equal(await open(),false);assert.equal(g.party.swap('joachim'),true);await g.frames(5);assert.equal(await open(),true);
});
test('what is said on the way is said there: finished before the next scene on a walk, over with a run or a fight',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);
 for(const at of ['E25/herbs','E30/run','E33/duel']){
  const g=createChapter2({at});
  try{
   const box=g.document.querySelector('.v04-chat'),own=g.step.chat,lines=g.content.DIALOGUES[own].map(line=>line.text),heard=[];
   const frame=g.frame.bind(g);g.frame=dt=>{frame(dt);if(!box.classList.contains('is-in')||g.story.dialogueOpen)return;const text=box.querySelector('span').textContent;if(lines.includes(text)&&heard.at(-1)?.text!==text)heard.push({text,key:g.key(),stage:g.director.active});};
   // In the water of the ford: it begins with the first step into it, not before.
   if(at==='E25/herbs'){for(let i=0;i<90;i++){g.hero.position.x+=.1;await g.frames(1);}assert.equal(heard.length,0);stand(g,STREAM.ford.x-2,STREAM.ford.z);await g.frames(20);assert.equal(heard.length,1);}
   if(at==='E33/duel'){stand(g,29,-26);await g.until(()=>g.stage.rival?.inspect().active,300);await g.frames(20);g.battle.combat.hp=50;}
   // As long as the run to him takes: her second word is still being said when she gets there.
   if(at==='E30/run')await g.frames(100);
   for(let i=0;i<5;i++)await play(g);await g.frames(400);
   assert.ok(heard.length>0,at);assert.ok(heard.every(row=>!row.stage),at+': not over a later picture '+JSON.stringify(heard));
   if(at==='E25/herbs'){assert.deepEqual(heard.map(row=>row.text),lines,'every line');assert.ok(heard.every(row=>row.key==='E25/herbs'||row.key==='E25/rain'),JSON.stringify(heard));}
   else assert.ok(heard.every(row=>row.key===at),JSON.stringify(heard));
  }finally{g.dispose();}
 }
});
test('at the gate the screen says what she sees there: Joachim alone; not again once some of them are down',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);
 const g=createChapter2({at:'E22/gate'}),said=[];t.after(()=>g.dispose());g.story.flash=text=>said.push(text);
 stand(g,0,50);await g.until(()=>g.stage.raiding,300);assert.deepEqual(said,[g.content.WORDS.gate]);
 await g.until(()=>g.battle.encounters.length===3,100);const one=g.foes.made[0];one.encounter.brain.hp=0;one.encounter.active=false;g.story.defeat({kind:one.kind,family:'goblin',wave:1});one.encounter.corpseGone=true;
 g.title();g.resume();stand(g,0,50);await g.until(()=>g.stage.raiding,300);assert.equal(said.length,1);assert.ok(await play(g));
});
test('whoever was played is played again after the title; where the chapter asks for her, she is',async t=>{
 const g=begin(t,{at:'E24/hold'});await g.until(()=>!g.story.dialogueOpen&&!g.director.active&&g.party.ready,40);await g.frames(20);
 assert.equal(g.party.active,'elena');for(let i=0;i<40&&g.party.active==='elena';i++){g.press('Tab');await g.frames(15);}
 assert.equal(g.party.active,'joachim');g.title();g.resume();await g.frames(6);assert.equal(g.party.active,'joachim','the same hands after the title');
 g.title();const h=begin(t,{at:'E22/bell'});await h.frames(6);assert.equal(h.party.active,'elena');
});

// 2026-12-24, played on a phone: the goblins ran past him to her, who had not come out yet, and struck her from behind; and the red
// horse of chapter 1 came at her call on the very first road, where she sits on a hired wagon.
test('at the first fight they come when she is there; and there is no horse to call before he borrows one',async t=>{
 const g=begin(t,{at:'E22/gate'});await g.until(()=>g.party.ready);await g.frames(120);assert.ok(g.hero.position.z<46);assert.equal(g.stage.inspect().raid,null);
 stand(g,.4,48);await g.until(()=>g.stage.inspect().raid?.alive>0,90);assert.equal(g.stage.inspect().raid.alive,3);
 const story=elenaJournal('ko');assert.equal(story.HORSE,'E23/ride');const calls=[];
 for(const [at,away] of [['E21/horse',true],['E23/coal',true],['E23/horse',true],['E23/ride',false],['E24/hold',false],['E25/ride',false],['E28/forest',false]]){
  const one=begin(t,{at});one.world.riding={active:false,withhold:on=>calls.push(on)};await one.frames(4);assert.equal(calls.at(-1),away,at);
 }
});
test('a raid is looked at: the view comes round to where they come from, once, and leaves a hand on the camera alone',async t=>{
 const off=(camera,to)=>Math.abs(Math.atan2(Math.sin(to-camera.alpha),Math.cos(to-camera.alpha)));
 for(const [at,x,z] of [['E24/hold',-.4,60.2],['E26/raid',1,57]]){
  const g=begin(t,{at});await g.until(()=>g.party.ready);await g.until(()=>!g.story.dialogueOpen&&!g.director.active);stand(g,x,z);const camera=g.world.camera,from=g.step.raid.from,want=Math.atan2(-(from.z-z),-(from.x-x));
  await g.frames(75);assert.ok(off(camera,want)<.3,at+' '+camera.alpha.toFixed(2)+' for '+want.toFixed(2));
  camera.alpha+=1.5;const turned=camera.alpha;await g.frames(60);assert.equal(camera.alpha,turned,at+': the player looks elsewhere');
 }
});
// 2026-12-24, played on a phone: the goblins of the wood came at them on top of the shaman's own, and stood there the moment Halian had said none was left.
test('the shaman’s camp is his alone: the beasts of the wood stay out of it till they are home, his own are not touched',async t=>{
 const g=begin(t,{at:'E28/camp'});await g.until(()=>g.party.ready);stand(g,.6,47);
 const wild=(x,z,hp=50)=>({active:true,brain:{hp},actor:{position:{x,y:0,z},shown:true,setEnabled(on){this.shown=on;}}}),near=wild(4,-8),far=wild(4,40),dead=wild(2,2,0);
 g.battle.encounters.push(near,far,dead);await g.frames(3);
 assert.equal(typeof near.storyHold,'function');near.storyHold();assert.equal(near.actor.shown,false);assert.equal(far.storyHold,undefined,'on the road there they live');assert.equal(dead.storyHold,undefined,'whoever lies there lies on');
 stand(g,0,1);await g.until(()=>g.stage.inspect().raid?.alive>0,4500);await g.frames(20);
 assert.ok(g.foes.made.length>0&&g.foes.made.every(foe=>!foe.encounter.storyHold),'whom the step sends is there to be fought');
});
test('Vivian goes before her to the cave: the view comes round to her way once, nobody whistles for the horse, no beast is near',async t=>{
 const g=begin(t,{at:'E31/cave'});g.trip('monster-forest');/* where she was helped up: data/chapter2/stage-act4a.js bargain */stand(g,-1.6,-35.6);await g.until(()=>g.party.ready&&g.stage.leading,900);const v=g.story.castVisual('vivian');assert.ok(v,'she is there');
 const to=g.stage.toward;assert.ok(to&&to.x>1,'toward the cave, east of there: '+JSON.stringify(to));
 const wild={active:true,brain:{hp:50},actor:{position:{x:-14,y:0,z:-33},setEnabled(){}}};g.battle.encounters.push(wild);await g.frames(3);assert.equal(typeof wild.storyHold,'function');
 const step=g.step;assert.equal(step.lead.id,'vivian');assert.equal(g.content.ON_FOOT.includes(g.key()),true);assert.ok(await play(g));assert.equal(g.key(),'E32/lab');
});
test('his last fight: a blow that takes everything at once ends it as the story has it, never on the death screen; elsewhere he dies as ever',async t=>{
 const g=begin(t,{at:'E30/numb'}),combat=g.battle.combat;stand(g,0,57);await g.until(()=>g.stage.inspect().numb?.t>2,4500);assert.ok(g.stage.inspect().numb);
 combat.hp=0;assert.equal(g.story.interceptDeath(),true);assert.ok(combat.hp>0&&combat.invulnerable>3);combat.hp=0;assert.equal(g.story.interceptDeath(),true,'and again while he falls');
 assert.ok(await g.until(()=>g.key()==='E30/run',600));assert.equal(combat.hp,combat.maxHp);
 // He fell where she is to run to: she sets out from the inn all the same, and has the way before her.
 await g.frames(30);assert.equal(g.key(),'E30/run');assert.equal(g.party.active,'elena');const spot=g.step.at;assert.ok(Math.hypot(g.hero.position.x-spot.x,g.hero.position.z-spot.z)>20);
 const h=begin(t,{at:'E30/stand'});stand(h,0,57);await h.until(()=>h.stage.raiding,4500);h.battle.combat.hp=0;assert.equal(h.story.interceptDeath(),false);
});
test('what the story asks the stage for is handed over in the game as it is here (boot.js attach)',()=>{
 const names=text=>new Set([...text.matchAll(/(?:get )?([a-zA-Z]+)(?:\(\)\{|:)/g)].map(m=>m[1])),line=(file,own)=>{const text=readFileSync(new URL(file,import.meta.url),'utf8').split('\n').find(row=>row.includes('story.attach({'));assert.ok(text,file);return names(text.slice(text.indexOf('story.attach({')));};
 const game=line('../src/v03/boot.js'),here=line('./helpers/chapter2-fixture.js');for(const name of ['leading','toward','catchDeath','behind','gone','busy'])assert.ok(game.has(name)&&here.has(name),name);
});
