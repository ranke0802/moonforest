import test from 'node:test';
import {PLAINS_MONSTER_GROUPS} from '../src/plains-monster-spawns.js';
import {createStory,GUIDE_LEAD} from '../src/v03/story.js';
import {NPCS,DIALOGUES,QUESTS} from '../src/v03/data/chapter1.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {createAttractPilot} from '../src/v03/attract-pilot.js';
import {t,setPack,localizeChapter,cloneChapter,tr} from '../src/v03/i18n.js';
import {createTitleScreen,slotSummary,formatPlayTime} from '../src/v03/title-screen.js';
import {createOpening,dreamSeconds,DREAM_BEATS,INTRO,FINAL_HOLD_MS} from '../src/v03/opening.js';
import {setupV03,AMBUSH,TITLE_FOE,OPENING_STAGE} from '../src/v03/boot.js';
import {createSaveSession,readIntent} from '../src/v03/save-slots.js';
import {setTypewriterEnabled} from '../src/v03/typewriter.js';
import {CHOICE_ARM_MS} from '../src/v03/dialogue.js';
import {skipWaits} from './helpers/skip-waits.js';
skipWaits();

// These flows assert whole lines and one key per line; typing is covered by
// tests/v03-typewriter.test.js.
setTypewriterEnabled(false);

const E='moonforest-0.4';
const instant=()=>Promise.resolve();
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function settle(times=12){for(let i=0;i<times;i++)await tick();}
// The innkeeper opens with a menu (2026-11-27): a pick counts once the choices have stood a quarter second.
const armed=()=>new Promise(resolve=>setTimeout(resolve,CHOICE_ARM_MS+20));
const menuShown=doc=>doc.querySelector('.v03-dialogue-choices')?.hidden===false;
async function pickEntry(doc,at){await armed();const entries=[...doc.querySelectorAll('.v03-dialogue-choice')];entries.at(at).click();await settle(4);}
// 새로하기 → a slot → chapter one; 불러오기 → a slot → a chapter (user, 2026-11-24 21:07). Where nothing is saved yet no slot is asked for (2026-12-30).
async function newGame(h,slot=1){h.click('[data-action="new"]');await settle();const place=`.v03-slot[data-slot="${slot}"]`;if(h.document.querySelector(place)){h.click(place);await settle();}h.click('[data-chapter="1"]');}
async function loadGame(h,slot,chapter=1){h.click('[data-action="load"]');await settle();h.click(`.v03-slot[data-slot="${slot}"]`);await settle();h.click(`[data-chapter="${chapter}"]`);}
function memory(seed={}){
 const map=new Map(Object.entries(seed));
 return {get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>{map.set(k,String(v));},removeItem:k=>{map.delete(k);},dump:()=>Object.fromEntries(map)};
}
function dom(){
 const {document,window}=parseHTML('<html><body><main id="app"><canvas id="viewport"></canvas><section id="loading"></section></main></body></html>');
 return {document,window,root:document.getElementById('app')};
}

test('attract pilot converts world steering to the camera frame used by the game',()=>{
 const calls=[],actions={attack:()=>calls.push('attack'),dodge:()=>calls.push('dodge'),guard:()=>calls.push('guard'),move:()=>calls.push('move')};
 const pilot=createAttractPilot({random:()=>.9});
 // Far target straight along +z. With alpha=-PI/2 the game's forward is +z.
 pilot.update(.016,{player:{x:0,z:0},target:{x:0,z:20},targetRadius:1,cameraAlpha:-Math.PI/2,actions});
 assert.ok(Math.abs(pilot.movement.y-1)<1e-9);assert.ok(Math.abs(pilot.movement.x)<1e-9);assert.equal(pilot.movement.run,true);assert.deepEqual(calls,['move']);
 // main.js: world = forward*y + right*x for any camera angle.
 for(const alpha of [0,.7,2.1,-1.3]){
  pilot.reset();pilot.update(.016,{player:{x:1,z:2},target:{x:-9,z:14},targetRadius:1,cameraAlpha:alpha,actions});
  const fx=-Math.cos(alpha),fz=-Math.sin(alpha),rx=-fz,rz=fx,wx=fx*pilot.movement.y+rx*pilot.movement.x,wz=fz*pilot.movement.y+rz*pilot.movement.x,len=Math.hypot(-10,12);
  assert.ok(Math.abs(wx-(-10/len))<1e-9&&Math.abs(wz-12/len)<1e-9);
 }
});
test('attract pilot attacks in range, defends against an attack and escapes a grab',()=>{
 const calls=[],actions={attack:()=>calls.push('attack'),dodge:()=>calls.push('dodge'),guard:()=>calls.push('guard'),move:()=>calls.push('move')};
 let roll=.2;const pilot=createAttractPilot({random:()=>roll});
 // Two metres from the edge it never swings at air: it steps in instead.
 const ring={player:{x:0,z:0},target:{x:0,z:3},targetRadius:1,cameraAlpha:0,actions};
 for(let i=0;i<80;i++)pilot.update(.016,ring);
 assert.equal(calls.includes('attack'),false,'no swing out of reach');assert.ok(pilot.movement.y!==0||pilot.movement.x!==0,'closing in');
 calls.length=0;pilot.reset();
 const near={player:{x:0,z:0},target:{x:0,z:2},targetRadius:1,cameraAlpha:0,actions};
 for(let i=0;i<80;i++)pilot.update(.016,near);
 assert.ok(calls.includes('attack'));
 // The swing commits: no movement while the blade is out.
 calls.length=0;pilot.reset();for(let i=0;i<70;i++){pilot.update(.016,near);if(calls.includes('attack'))break;}
 assert.equal(pilot.movement.x,0);assert.equal(pilot.movement.y,0);
 calls.length=0;pilot.reset();pilot.update(.016,{...near,targetAttacking:true});assert.deepEqual(calls,['dodge']);
 assert.ok(Math.hypot(pilot.movement.x,pilot.movement.y)>.9,'dodge has a direction');
 pilot.update(.016,{...near,targetAttacking:true});assert.deepEqual(calls.filter(name=>name!=='move'),['dodge'],'defence has a cooldown');
 roll=.95;calls.length=0;pilot.reset();pilot.update(.016,{...near,targetAttacking:true});assert.deepEqual(calls,['guard']);
 roll=.95;calls.length=0;pilot.reset();pilot.update(.016,{...near,targetAttacking:true,targetRam:true});assert.deepEqual(calls,['dodge'],'unblockable ram always sidesteps instead of guarding');
 calls.length=0;pilot.reset();for(let i=0;i<30;i++)pilot.update(.016,{...near,captured:true});
 assert.ok(calls.length>=2&&calls.every(name=>name==='attack'));
 calls.length=0;pilot.reset();pilot.update(.016,{player:{x:0,z:0},target:null,actions});assert.deepEqual(calls,[]);assert.equal(pilot.movement.x,0);
});
test('title screen: five menu entries, keyboard order, slot panel and confirm',async()=>{
 const {document}=dom(),actions=[];
 const title=createTitleScreen({doc:document,wait:instant,onAction:a=>actions.push(a)});
 assert.equal(title.visible,false);title.show();assert.equal(title.visible,true);
 const labels=[...title.element.querySelectorAll('.v03-menu-item')].map(b=>b.textContent);
 assert.deepEqual(labels,['새로하기','불러오기','갤러리','설정','끝내기']);
 // No entry is boxed until the menu is moved with the keys (arrows or W/S); the pointer takes it away again.
 const press=(key,code)=>{const event=new document.defaultView.Event('keydown',{bubbles:true,cancelable:true});event.key=key;event.code=code;title.element.dispatchEvent(event);return event.defaultPrevented;};
 assert.equal(title.element.classList.contains('is-keyed'),false);assert.equal(title.element.tabIndex,-1);
 assert.equal(press('Enter','Enter'),false);assert.equal(title.element.classList.contains('is-keyed'),false,'other keys do not mark the menu');
 assert.equal(press('s','KeyS'),true);assert.equal(title.element.classList.contains('is-keyed'),true,'W/S move the menu like the arrows');
 title.element.dispatchEvent(new document.defaultView.Event('pointermove',{bubbles:true}));assert.equal(title.element.classList.contains('is-keyed'),false);
 assert.equal(press('ArrowDown','ArrowDown'),true);assert.equal(title.element.classList.contains('is-keyed'),true);
 title.show();assert.equal(title.element.classList.contains('is-keyed'),false,'shown again: unmarked');
 title.setEnabled('load',false);assert.equal(title.element.querySelector('[data-action="load"]').disabled,true);
 title.element.querySelector('[data-action="load"]').dispatchEvent(new document.defaultView.Event('click',{bubbles:true}));
 title.element.querySelector('[data-action="new"]').dispatchEvent(new document.defaultView.Event('click',{bubbles:true}));
 assert.deepEqual(actions,['new']);
 const index=[{slot:1,used:true,chapter:1,title:'늑대와 마차',place:'대평원',level:2,playSeconds:3725},{slot:2,used:false},{slot:3,used:false}];
 const pick=title.chooseSlot({mode:'load',index,bootSlot:1});
 const slots=[...title.element.querySelectorAll('.v03-slot')];
 assert.equal(slots.length,3);assert.equal(slots[1].disabled,true);assert.match(slots[0].textContent,/늑대와 마차/);assert.match(slots[0].textContent,/1시간 2분/);
 // Menu clicks are ignored while a panel is open.
 title.element.querySelector('[data-action="gallery"]').dispatchEvent(new document.defaultView.Event('click',{bubbles:true}));assert.deepEqual(actions,['new']);
 slots[0].dispatchEvent(new document.defaultView.Event('click',{bubbles:true}));assert.equal(await pick,1);
 const cancelled=title.chooseSlot({mode:'new',index,bootSlot:1});title.closePanel();assert.equal(await cancelled,null);
 const yes=title.confirm({title:'t',message:'m'});title.element.querySelector('.v03-panel-accept').dispatchEvent(new document.defaultView.Event('click',{bubbles:true}));assert.equal(await yes,true);
 const no=title.confirm({title:'t',message:'m'});title.element.querySelector('.v03-panel-back').dispatchEvent(new document.defaultView.Event('click',{bubbles:true}));assert.equal(await no,false);
 assert.deepEqual(slotSummary({slot:2,used:false}),{title:'빈 기록',detail:'새로운 여정을 시작합니다'});assert.equal(formatPlayTime(59),'0분');
 title.dispose();assert.equal(document.querySelector('.v03-title'),null);
});
// Painted prologue (2026-11-18): slow cross-fades per beat, still skippable.
test('prologue lasts 30 to 40 seconds, shows the entrance and every beat and can be skipped',async()=>{
 assert.ok(dreamSeconds()>=30&&dreamSeconds()<=40,String(dreamSeconds()));
 const {document}=dom(),seen=[];
 const opening=createOpening({doc:document,wait:async()=>{const text=document.querySelector('.v03-opening-line').textContent;if(text&&seen.at(-1)!==text)seen.push(text);}});
 assert.equal(await opening.play(),'done');assert.deepEqual(seen,[...INTRO.lines.map(row=>t(row.key)),...DREAM_BEATS.map(beat=>t(beat.key))]);assert.equal(opening.active,true);
 await opening.release();assert.equal(opening.active,false);
 // A skip still shows the last words for FINAL_HOLD_MS (2026-11-28 user), then ends.
 let waits=0;const quick=createOpening({doc:document,wait:async()=>{if(++waits===3)document.querySelectorAll('.v03-opening-skip')[1].dispatchEvent(new document.defaultView.Event('click'));const text=document.querySelectorAll('.v03-opening-line')[1].textContent;if(text)seen.push(text);}});
 seen.length=0;assert.equal(await quick.play(),'skipped');assert.ok(waits<12+FINAL_HOLD_MS/100,String(waits));assert.equal(seen.at(-1),t(DREAM_BEATS.at(-1).key));
});

test('village quest markers sample only visible heads; talk range drops out immediately in combat',async t=>{
 const {document}=dom(),heights=[],pins=[],events=[],shown=new Map();
 let combatReads=0,fighting=false,groundLift=0;
 const battle={encounters:[],get combatCount(){combatReads++;return Number(fighting);}};
 const player={position:{x:45,z:45}},world={scene:{isDisposed:false},mapId:'village',terrain:{heightAt(x,z){heights.push({x,z});return x*.3+z*.2+groundLift;}}};
 const api={world,battle,input:{setSuspended(){}},getPlayer:()=>player,getController:()=>null,setMapMarkers:rows=>pins.push(rows)};
 const quest={id:'marker-qa',title:'Visit',steps:[{id:'speak',type:'talk',text:'Visit',targets:['elder']}]};
 const content={QUESTS:[quest],NPCS,DIALOGUES:{'inn-idle':[{text:'Welcome'}]}};
 const markers={
  set(id,glyph,x,y,z){events.push({id,glyph});if(glyph)shown.set(id,{glyph,x,y,z});else shown.delete(id);},
  update(){},clear(){shown.clear();},dispose(){}
 };
 const story=createStory({api,doc:document,save:{journey:memory(),touch(){}},content,createMarkers:()=>markers,
  createVisual:()=>({place(x,y,z){this.position={x,y,z};},dispose(){}})});
 t.after(()=>story.dispose());story.start();
 const frame=()=>story.update(1/60,{ready:true,mapId:'village',character:'warrior-v3'});
 frame();heights.length=0;events.length=0;combatReads=0;
 const count=60;
 for(let i=0;i<count;i++)frame();
 t.diagnostic('60 distant village frames: terrain height samples '+heights.length+', marker set calls '+events.length+', story combat-count reads '+combatReads);
 assert.equal(heights.length,count);assert.equal(events.length,count);assert.equal(combatReads,count,'the slow-motion system still checks combat each frame');
 assert.deepEqual([...shown.keys()],['elder']);assert.equal(pins.length,1);
 const elder=story.castVisual('elder');elder.position.x+=1;groundLift=2;frame();
 const at=elder.position;assert.deepEqual(shown.get('elder'),{glyph:'?',x:at.x,y:at.x*.3+at.z*.2+groundLift+2.55,z:at.z});
 const inn=story.castVisual('innkeeper');player.position={...inn.position};
 frame();assert.equal(story.near,true);fighting=true;frame();assert.equal(story.near,false);fighting=false;frame();assert.equal(story.near,true);
 document.querySelector('.v03-prompt').click();assert.equal(story.dialogueOpen,true);
 events.length=0;heights.length=0;frame();frame();
 assert.equal(shown.size,0);assert.deepEqual(events,[{id:'elder',glyph:null}]);assert.equal(heights.length,0);assert.deepEqual(pins.at(-1),[]);
 assert.equal(menuShown(document),true,'the innkeeper asks first');await pickEntry(document,-1);
 assert.equal(story.dialogueOpen,false);frame();assert.deepEqual([...shown.keys()],['elder']);assert.equal(pins.at(-1)[0].x,at.x);
});

// U11 (2026-11-29 player review): the minimap had no goal for a fight. Its spot, or for a hunt the
// nearest plains den (as the guide light picks), is marked '*'; the opening fight is beside the player.
test('a fight on this map is marked on the minimap where it is fought',t=>{
 const {document}=dom(),pins=[];
 const run=(mapId,step,position)=>{
  pins.length=0;const player={position};
  const api={world:{scene:{isDisposed:false},mapId,terrain:{heightAt:()=>0}},battle:{encounters:[],combatCount:0},input:{setSuspended(){}},getPlayer:()=>player,getController:()=>null,setMapMarkers:rows=>pins.push(rows)};
  const story=createStory({api,doc:document,save:{journey:memory(),touch(){}},content:{QUESTS:[{id:'goal-qa',title:'Goal',steps:[step]}],NPCS,DIALOGUES:{}},createMarkers:null,
   createVisual:()=>({place(x,y,z){this.position={x,y,z};},dispose(){}})});
  try{story.start();story.update(1/60,{ready:true,mapId,character:mapId==='village'?'warrior-v3':'warrior-plains'});return pins.at(-1)??[];}finally{story.dispose();}
 };
 assert.deepEqual(run('village',{id:'bear-qa',type:'defeat',kind:'bear',count:1,map:'village',at:{x:12,z:-7,radius:10}},{x:0,z:0}).filter(m=>m.glyph==='*'),[{x:12,z:-7,glyph:'*'}]);
 const from={x:0,z:0},den=PLAINS_MONSTER_GROUPS.map(g=>g.territory).filter(p=>(p.x-from.x)**2+(p.z-from.z)**2>=64).sort((a,b)=>((a.x-from.x)**2+(a.z-from.z)**2)-((b.x-from.x)**2+(b.z-from.z)**2))[0];
 const hunt=run('great-plains',{id:'hunt-qa',type:'defeat',map:'great-plains',count:2},from).filter(m=>m.glyph==='*');
 assert.deepEqual(hunt,[{x:den.x,z:den.z,glyph:'*'}]);
 assert.deepEqual(run('great-plains',{id:'fight',type:'defeat',count:1,map:'great-plains',at:{x:5,z:5,radius:120}},from).filter(m=>m.glyph==='*'),[],'not for the opening fight');
 assert.deepEqual(run('village',{id:'far-qa',type:'defeat',kind:'bear',count:1,map:'great-plains',at:{x:1,z:1,radius:5}},from).filter(m=>m.glyph==='*'),[],'a fight on another map shows the way out instead');
});

function harness({local=memory(),session=memory(),ready=true,inPlace=false,stopWorld=false,reloadProgress=false,travel=null,iphone=false,wait=instant}={}){
 const {document,window,root}=dom(),log=[];
 if(iphone)Object.defineProperty(document,'defaultView',{value:new Proxy(window,{get(target,key){return key==='navigator'?{userAgent:'iPhone',maxTouchPoints:5}:target[key];}})});
 let resolveSplash;window.__moonforestSplash={done:new Promise(r=>{resolveSplash=r;}),remove:()=>{log.push('splash-removed');resolveSplash();}};
 const save=createSaveSession({local,session,edition:E,now:()=>1000});
 const player={position:{x:0,z:0}},controller={captured:false,groggy:false,dead:false};
 const wolf={active:true,radius:1.8,actor:{position:{x:0,z:6}},brain:{hp:100,maxHp:900,mode:'idle'}};
 const battle={encounters:[],combat:{hp:120,maxHp:500},loading:false,livingCount:0,
  summon:async(_p,count,kind)=>{log.push(`summon:${kind}:${count}`);battle.encounters=Array.from({length:count},()=>({...wolf,brain:{...wolf.brain},ring:{enabled:true,isEnabled(){return this.enabled;},setEnabled(v){this.enabled=v;}}}));battle.livingCount=count;return true;},
  resetBattle:()=>{log.push('resetBattle');battle.encounters=[];battle.livingCount=0;}};
 const state={ready,failed:false,character:'warrior-plains',mapId:'great-plains'};
 const camera={alpha:1,beta:.9,radius:17,lowerRadiusLimit:4,upperRadiusLimit:30};
 const made=[],marks=[],guide={shown:null,hidden:0,show(x,y,z,time,moving){guide.shown={x,y,z,moving};},hide(){guide.shown=null;guide.hidden++;},dispose(){}};
 const createVisual=(_scene,key,{id})=>{const v={id,key,placed:null,disposed:false,place(x,y,z,yaw){v.placed={x,y,z,yaw};},dispose(){v.disposed=true;}};made.push(v);return v;};
 battle.combatCount=0;
 const api={root,save,world:{camera,scene:{isDisposed:false},navigation:{free:()=>true,path:(from,to)=>[{x:(from.x+to.x)/2,z:(from.z+to.z)/2+3},{x:to.x,z:to.z}]},terrain:{heightAt:()=>1.5}},battle,wait,random:()=>.5,createVisual,createGuide:()=>guide,createMarkers:null,setMapMarkers:list=>marks.push(list),placeProps:async props=>{log.push('props:'+props.map(p=>p.id).join(','));return true;},rest:()=>log.push('rest'),
  input:{setSuspended:v=>log.push('suspend:'+v)},actions:{attack:()=>log.push('attack'),dodge:()=>log.push('dodge'),guard:()=>log.push('guard'),move:()=>{}},
  toast:m=>log.push('toast:'+m),creditGold:(source,n)=>{log.push('gold:'+source+':'+n);return n;},getPlayer:()=>player,getController:()=>controller,getState:()=>state,
  resetStage:stage=>log.push('resetStage:'+(stage?`${stage.x},${stage.z}`:'spawn')),openSettings:()=>log.push('settings'),travel:travel?id=>travel(id,state,log):async id=>{log.push('travel:'+id);state.character=id;return true;},
  prepareWorld:()=>log.push('prepareWorld'),prefetchScore:key=>log.push('prefetch:'+key),startWorld:()=>log.push('startWorld'),exit:()=>log.push('exit'),wake:()=>{}};
 if(inPlace)api.restartProgress=()=>{log.push('restartProgress');return true;};
 if(stopWorld)api.stopWorld=()=>log.push('stopWorld');
 if(reloadProgress)api.reloadProgress=()=>{log.push('reloadProgress');return true;};
 const shell=setupV03(api);
 // This shell fixture has a camera stub and DOM only. Real GLB loading is
 // exercised separately against a Babylon scene.
 shell.story.prepareOpeningCast=async id=>shell.story.prepare(id);
 const click=selector=>document.querySelector(selector).dispatchEvent(new window.Event('click',{bubbles:true}));
 return {api,document,window,shell,log,state,battle,camera,save,local,session,click,finishSplash:()=>resolveSplash(),controller,player,made,marks,guide,
  reveal:async()=>{await settle();shell.update(.016);await settle();for(let i=0;i<90;i++)shell.update(.016);await settle();}};
}

test('chapters: a returning warrior finishes the original slot, is shown the way into Elena’s spring, plays its first steps and keeps both clears',async()=>{
 const local=memory(),session=memory(),seed=createSaveSession({local,session,edition:E,now:()=>50});
 const {QUESTS}=await import('../src/v03/data/chapter1.js');
 const {questKey,chapterProgress}=await import('../src/v03/chapter-progress.js');
 const {elenaJournal}=await import('../src/v03/data/chapter2.js');
 seed.commit({chapter:1,character:'warrior-v3',title:'남겨진 방',playSeconds:37});
 seed.journey.setItem(questKey(1),JSON.stringify({v:2,id:'M09',quest:QUESTS.findIndex(q=>q.id==='M09'),step:1,count:0,done:[]}));
 // A returning warrior who has met everyone (the reunions were heard on the way, 2026-11-27).
 seed.journey.setItem(questKey(1)+':greeted',JSON.stringify(NPCS.map(npc=>npc.id)));
 const h=harness({local,session,stopWorld:true,reloadProgress:true,travel:async(character,state)=>{
  state.character=character;state.mapId=({'warrior-v3':'village','warrior-v5':'witch-cave','warrior-plains':'great-plains'})[character];return true;
 }});
 const tick=()=>h.shell.update(.02);
 async function panel(){
  h.click('[data-action="load"]');await settle();h.click('[data-slot="1"]');await settle();
 }
 async function talk(id){
  const npc=NPCS.find(row=>row.id===id);Object.assign(h.player.position,{x:npc.x,z:npc.z});tick();
  assert.equal(h.shell.inspect().story.near,id);h.click('.v03-prompt');assert.equal(h.shell.story.dialogueOpen,true);
  if(menuShown(h.document))await pickEntry(h.document,0);
 }
 async function finishDialogue(){
  for(let i=0;i<22&&h.shell.story.dialogueOpen&&!menuShown(h.document);i++)h.click('.v03-dialogue-next');
  await settle();if(menuShown(h.document))await pickEntry(h.document,-1);
  assert.equal(h.shell.story.dialogueOpen,false);
 }
 async function back(){assert.equal(await h.shell.returnToTitle(),true);await settle();}
 try{
  h.finishSplash();await h.reveal();await panel();assert.equal(h.document.querySelector('[data-chapter="2"]').disabled,true);
  h.click('[data-chapter="1"]');await settle(40);tick();assert.equal(h.shell.story.log.quest().id,'M09');
  await talk('innkeeper');await finishDialogue();assert.equal(h.shell.story.log.quest().id,'M13');
  assert.equal(h.log.filter(e=>e.startsWith('gold:v03-quest-M09')).length,1);
  // 0.4 (user 2026-12-22): chapter 1 closes on the letter she writes that night, then the title stands with its chapters,
  // the new one lit; chapter 1 can be walked into again.
  // The letter opens behind a short dark, in real time (story.js inDark, 2026-12-25); its painting is up with its first line.
  // She goes to the inn for it (2026-12-26): it does not begin by itself.
  for(let i=0;i<150;i++)tick();assert.equal(h.shell.story.dialogueOpen,false);{const door=QUESTS.find(q=>q.id==='M13').steps[0].at;Object.assign(h.player.position,{x:door.x,z:door.z});}
  for(let i=0;i<400&&!h.shell.story.dialogueOpen;i++){tick();if(h.shell.director.covered)await new Promise(resolve=>setTimeout(resolve,20));}
  // 0.4 (2026-12-31): chapter 1 closes on the live 3D letter stage (set:'letter', alone:true) with no 2D painting.
  assert.equal(h.shell.director.active,true);assert.equal(h.shell.director.set,'letter');assert.equal(h.shell.director.alone,true);
  assert.equal(h.document.querySelector('.v03-dialogue-portrait').hidden,true);
  assert.match(h.document.querySelector('.v03-dialogue-text').textContent,/편지를 쓰는 날도/);await finishDialogue();await settle(60);
  assert.equal(h.shell.screen,'title');assert.match(h.document.querySelector('.v03-chapter-news').textContent,/2장 엘레나 해금/);
  assert.ok(h.document.querySelector('[data-chapter="2"]').classList.contains('is-new'));assert.match(h.document.querySelector('.v03-slot-face img').getAttribute('src'),/elena-saint/);
  assert.equal(h.document.querySelector('[data-chapter="1"]').disabled,false);assert.ok(h.document.querySelector('[data-replay="1"]'));
  // Back into chapter 1: nothing pops up, the quest panel keeps the way on, and the news still waits at the title.
  h.click('[data-chapter="1"]');await settle(40);for(let i=0;i<260;i++)tick();
  assert.equal(h.shell.screen,'play');assert.equal(h.document.querySelector('.v03-chapter-end'),null);assert.match(h.document.querySelector('.v03-quest-onward').textContent,/2장/);
  h.click('.v03-quest-onward');assert.match(h.document.querySelector('.v03-chapter-end-title').textContent,/엘레나의 봄/);
  h.document.querySelectorAll('.v03-chapter-end-actions button')[1].dispatchEvent(new h.document.defaultView.Event('click',{bubbles:true}));
  assert.equal(h.document.querySelector('.v03-chapter-end'),null);assert.equal(h.document.querySelector('.v03-quest-onward').hidden,false);
  await back();await panel();assert.ok(h.document.querySelector('.v03-chapter-news'));
  assert.equal(h.document.querySelector('[data-chapter="2"]').disabled,false);
  assert.equal(h.document.querySelector('[data-chapter="3"]'),null,'chapters that cannot be played are not listed');
  h.api.world.scene.addPendingData=null; // no models here: the wagon of the first scene never comes
  h.click('[data-chapter="2"]');await settle(40);tick();assert.equal(h.save.meta().chapter,2);
  // The spring opens with its prologue (2026-12-28), then on the wagon road (without the models, as here, in the plain window). Read through, it does not wait for its pictures.
  assert.equal(h.shell.story.log.quest().id,'E21');assert.equal(h.document.querySelector('.v03-quest-onward').hidden,true);
  assert.equal(h.shell.story.log.step().id,'prologue');assert.equal(h.document.querySelector('.v04-scene-skip')!==null,true);
  for(let i=0;i<400&&!h.shell.story.dialogueOpen;i++){tick();if(i%10===0)await new Promise(r=>setTimeout(r,10));}
  assert.match(h.document.querySelector('.v03-dialogue-text').textContent,/요아힘도 같이/);await finishDialogue();
  const said=()=>h.shell.story.dialogueOpen&&/몬트하임/.test(h.document.querySelector('.v03-dialogue-text').textContent);
  for(let i=0;i<800&&!said();i++){tick();if(i%10===0)await new Promise(r=>setTimeout(r,10));}
  assert.ok(said());await finishDialogue();
  // The lame horse waits for her light, wherever else she goes; then the driver speaks.
  assert.equal(h.shell.story.log.step().id,'horse');h.shell.story.chapterEvent({type:'swap',id:'horse'});assert.equal(h.shell.story.log.step().id,'horse');
  h.shell.story.chapterEvent({type:'tend',id:'horse'});assert.equal(h.shell.story.log.step().id,'thanks');
  for(let i=0;i<400&&!h.shell.story.dialogueOpen;i++)tick();await finishDialogue();
  // Dark before the story steps on, in real time: she is carried to the village (party/chapter-stage.js setOut).
  for(let i=0;i<60&&h.shell.story.log.step().id==='thanks';i++){await new Promise(resolve=>setTimeout(resolve,20));tick();}
  assert.equal(h.shell.story.log.step().id,'village');
  // The rest is told elsewhere (v04-chapter2.test.js); this record is taken to the last step.
  await back();h.save.journey.setItem(questKey(2),JSON.stringify({v:2,id:'E34',quest:13,step:5,count:0,done:[]}));
  await loadGame(h,1,2);await settle(40);await h.api.travel('warrior-v5');tick();
  // The last scene is played by the models since 2026-12-30: its play is fetched first, in real time, then the words open.
  for(let i=0;i<400&&!h.shell.story.dialogueOpen;i++)tick();for(let i=0;i<100&&!h.shell.story.dialogueOpen;i++){await new Promise(resolve=>setTimeout(resolve,20));tick();}
  assert.equal(h.shell.story.dialogueOpen,true);await finishDialogue();
  // Her last picture goes dark before the chapter is over (party/chapter-stage.js part).
  for(let i=0;i<60&&!h.shell.story.log.finished;i++){await new Promise(resolve=>setTimeout(resolve,20));tick();}
  assert.equal(h.shell.story.log.finished,true);
  const completed=h.save.journey.getItem(questKey(2));
  const status=()=>chapterProgress(h.save.journey,{1:QUESTS,2:elenaJournal('ko').QUESTS});
  assert.deepEqual([...status().done].sort(),[1,2]);assert.equal(status().available(3),false);
  await back();await panel();h.click('[data-replay="2"]');await settle(40);tick();assert.equal(h.shell.story.log.step().id,'prologue');
  assert.equal(h.save.journey.getItem(questKey(2)),completed);
  await back();await panel();h.click('[data-chapter="1"]');await settle(40);assert.equal(h.shell.story.log.finished,true);
  assert.equal(h.log.filter(e=>e.startsWith('gold:v03-quest-M09')).length,1);assert.equal(h.save.index()[1].used,false);
  // The second chapter has no wagon props. Replaying chapter one in the same
  // document must restore them before the camera's model gate is asked to run.
  await back();await loadGame(h,1,2);await settle(40);await back();
  const prepareCast=h.shell.story.prepareOpeningCast;
  let preparedWagon=false;
  h.shell.story.prepareOpeningCast=async(...args)=>{
   const before=h.log.length;await prepareCast(...args);
   preparedWagon=h.log.slice(before).includes('props:v03-opening-wagon');
  };
  await panel();h.click('[data-replay="1"]');await settle(40);assert.equal(h.shell.story.log.quest().id,'M00');assert.equal(preparedWagon,true);
  // Restore a player part way through a replay of a potion-paying chapter-one quest.
  await back();h.save.journey.setItem(questKey(1,true),JSON.stringify({quest:1,step:0,count:0,done:[]}));
  h.save.journey.setItem(questKey(1,true)+':greeted',JSON.stringify(['innkeeper']));
  let potions=0;h.api.addPotions=count=>{potions+=count;return count;};
  await loadGame(h,1,1);await settle(40);await h.api.travel('warrior-v3');tick();
  await talk('innkeeper');await finishDialogue();assert.equal(h.shell.story.log.quest().id,'M10');assert.equal(potions,0);
  assert.equal(JSON.parse(h.save.journey.getItem(questKey(1))).quest,QUESTS.length);
 }finally{h.shell.dispose();}
});
test('the actual title gallery ignores the attract fight and lists discoveries after an in-place return',async t=>{
 const h=harness({stopWorld:true});t.after(()=>h.shell.dispose());
 h.finishSplash();await h.reveal();
 const browse=async()=>{
  h.click('[data-action="gallery"]');await settle(30);
  return h.document.querySelector('.v03-gallery');
 };
 h.shell.defeat({kind:'wolf'});h.shell.combatEvent('enemy',h.battle.encounters[0],10);
 const empty=await browse();assert.equal(empty.querySelectorAll('li').length,0);
 h.click('.v03-panel-back');await settle();
 await newGame(h);await settle(40);
 assert.equal(h.shell.screen,'play');
 h.shell.defeat({kind:'hobgoblin-boss'});
 assert.equal(await h.shell.returnToTitle(),true);
 const filled=await browse();
 assert.equal(filled.querySelectorAll('[data-category=scenes] img').length,6);
 assert.equal(filled.querySelector('[data-category=bestiary] li').textContent,'홉 · 고블린');
 assert.equal(filled.querySelectorAll('[data-category=bestiary] li').length,1);
 h.click('.v03-panel-back');await settle();
});
test('chapters: all five localized journals have matching objectives, controls and CG, and an old terminal save opens its sequel',async()=>{
 const {chapterWords}=await import('../src/v03/chapter-select.js');
 const {elenaJournal}=await import('../src/v03/data/chapter2.js');
 const {CHAPTERS,chapterProgress,questKey}=await import('../src/v03/chapter-progress.js');
 const {QUESTS}=await import('../src/v03/data/chapter1.js');
 const sets={1:QUESTS,2:CHAPTERS[1].questIds};
 const storage=memory(),langNames=new Set();
 for(const lang of ['ko','en','ja','zh','vi']){
  const words=chapterWords(lang),episode=elenaJournal(lang);langNames.add(words.menu);
  assert.equal(words.chapters.length,7);assert.ok(words.again&&words.complete&&words.reset);
  assert.deepEqual(episode.QUESTS.map(q=>q.id),sets[2]);
  for(const quest of episode.QUESTS)for(const step of quest.steps){
   assert.ok(step.text);for(const line of [...Object.values(step.dialogues??{}),step.reading].filter(Boolean))assert.ok(episode.DIALOGUES[line].length);
  }
  for(const rows of Object.values(episode.DIALOGUES))for(const line of rows){
   assert.ok(line.text);if(line.illustration)assert.ok(readFileSync(new URL(line.illustration)).length);
   if(lang!=='ko')assert.doesNotMatch(line.text,/[가-힣]/u);
  }
 }
 assert.equal(langNames.size,5);
 storage.setItem(questKey(1),JSON.stringify({quest:10,step:1,done:[]}));
 assert.equal(chapterProgress(storage,sets).available(2),false);
 storage.setItem(questKey(1),JSON.stringify({v:2,id:'#end',quest:QUESTS.length,step:0,done:[],count:0}));
 const progress=chapterProgress(storage,sets);assert.equal(progress.available(2),true);assert.equal(progress.select(3),null);
});
test('iPhone starts the dream without priming the roaming population or decoding extra scores',async()=>{
 const h=harness({iphone:true});
 h.finishSplash();await h.reveal();
 assert.equal(h.log.includes('prepareWorld'),false);
 assert.deepEqual(h.log.filter(row=>row.startsWith('prefetch:')),[]);
 assert.equal(h.document.querySelector('.v03-opening-haze'),null);
 let releaseWolf;
 const pending=new Promise(r=>{releaseWolf=r;});
 const summon=h.battle.summon;
 h.battle.summon=async(...args)=>{await pending;return summon(...args);};
 // Keep the wolf pending through the ordinary new-game entry.
 const hold=h.shell.story.prepare.bind(h.shell.story);let preparations=0;
 h.shell.story.prepare=id=>{preparations++;return hold(id);};
 await newGame(h);
 for(let turn=0;turn<4;turn++)await Promise.resolve();
 assert.equal(h.shell.screen,'opening');assert.equal(preparations,0);
 releaseWolf();await settle(40);
 assert.equal(preparations,1);assert.equal(h.shell.screen,'play');
 assert.ok(h.log.includes(`summon:${AMBUSH.kind}:1`));
 h.shell.dispose();
});

for(const entry of ['title','new-intent']){
 test('an immediate skip waits for both the real cast gate and the first wolf via '+entry,async t=>{
  const local=memory(),session=memory();let endBeat;
  if(entry==='new-intent')createSaveSession({local,session,edition:E}).request(1,'new');
  const h=harness({local,session,wait:ms=>ms===100?new Promise(done=>{endBeat=done;}):instant()});t.after(()=>h.shell.dispose());
  let readyCast,readyWolf;
  const normalSummon=h.battle.summon;
  h.battle.summon=async(player,count,kind)=>{
   if(kind===AMBUSH.kind)await new Promise(done=>{readyWolf=done;});
   return normalSummon(player,count,kind);
  };
  h.shell.story.prepareOpeningCast=()=>new Promise(done=>{readyCast=done;});
  if(entry==='title'){h.finishSplash();await h.reveal();await newGame(h);}
  else{await settle();h.shell.update(.016);}
  await settle();
  // The skip still shows the last words for 2 s (100 ms steps), then the wait screen.
  h.click('.v03-opening-skip');for(let i=0;i<60&&h.document.querySelector('.v03-opening-preparation').hidden;i++){endBeat?.();await settle();}
  assert.equal(h.shell.screen,'opening');assert.equal(h.document.querySelector('.v03-opening-preparation').hidden,false);
  if(entry==='title')readyCast();else readyWolf();
  await settle();assert.equal(h.shell.screen,'opening');assert.equal(h.shell.story.started,false);
  if(entry==='title')readyWolf();else readyCast();
  await settle(40);assert.equal(h.shell.screen,'play');
  assert.equal(h.log.filter(x=>x==='summon:'+AMBUSH.kind+':1').length,1);
 });
}
test('the opening can retry a cast failure without summoning a second wolf',async t=>{
 const h=harness();t.after(()=>h.shell.dispose());let tries=0;
 h.shell.story.prepareOpeningCast=async()=>{if(++tries===1)throw new Error('simulated cast failure');};
 h.finishSplash();await h.reveal();await newGame(h);await settle(40);
 assert.equal(h.shell.screen,'opening');const panel=h.document.querySelector('.v03-opening-preparation');
 assert.equal(panel.hidden,false);const retry=panel.querySelector('button');assert.equal(retry.hidden,false);
 retry.click();await settle(40);
 assert.equal(h.shell.screen,'play');assert.equal(tries,2);
 assert.equal(h.log.filter(x=>x==='summon:'+AMBUSH.kind+':1').length,1);
});
test('leaving a stalled opening prevents a late asset completion from starting play',async t=>{
 const h=harness();t.after(()=>h.shell.dispose());let done,signal;
 h.shell.story.prepareOpeningCast=(_map,options)=>{signal=options.signal;return new Promise(resolve=>{done=resolve;});};
 h.finishSplash();await h.reveal();await newGame(h);await settle(40);
 h.document.querySelector('.v03-opening-preparation').lastElementChild.click();
 assert.equal(signal.aborted,true);done();await settle(40);
 assert.equal(h.shell.screen,'title');assert.equal(h.shell.story.started,false);
});

test('dream retains at most two pictures and removes image references on release, cancel and disposal',async()=>{
 const {document}=dom();const cuts=[];let peak=0;
 const urls=()=>[...document.querySelectorAll('.v03-opening-art[src]')].map(el=>el.getAttribute('src'));
 const opening=createOpening({doc:document,flat:true,onCut:cut=>cuts.push(cut),wait:async()=>{peak=Math.max(peak,new Set(urls()).size);}});
 for(let cycle=0;cycle<4;cycle++){
  assert.deepEqual(urls(),[]);await opening.play();await opening.release();assert.deepEqual(urls(),[]);
  opening.cover({art:true});assert.equal(urls().length,1);opening.cancel();
 }
 assert.equal(peak,2);assert.deepEqual(cuts.slice(0,7),['intro','warm','day','alarm','void','voice','wake']);
 opening.cover({art:true});opening.dispose();assert.deepEqual(urls(),[]);
});

test('a slow opening wagon and horse survive the handoff and are released on each map visit',async t=>{
 const {NullEngine,Scene,SceneLoader}=await import('@babylonjs/core');
 const engine=new NullEngine(),scene=new Scene(engine);const h=harness();
 const pending=[],imports=[];
 t.mock.method(SceneLoader,'ImportMeshAsync',(_filter,_url,file)=>new Promise(resolve=>{
  imports.push(file);pending.push(()=>resolve({meshes:[],skeletons:[],animationGroups:[],transformNodes:[]}));
 }));
 const story=h.shell.story;h.api.world.scene=scene;h.api.world.navigation.obstacles=[];
 const counts=()=>[scene.meshes.length,scene.materials.length,scene.textures.length,scene.geometries.length,scene.transformNodes.length,scene.onBeforeRenderObservable.observers.length,scene.onDisposeObservable.observers.length];
 const baseline=counts();
 try{
  for(let cycle=0;cycle<4;cycle++){
   story.prepare('great-plains');story.start({fresh:false});story.update(0,h.state);
   // The wagon's file asks for its decoders first (2026-12-23): one turn later than the horse.
   for(let i=0;i<20&&imports.length<2;i++)await new Promise(resolve=>setTimeout(resolve,0));
   assert.deepEqual(imports.splice(0).sort(),['covered-wagon-v3.glb','wagon-horse-rig.glb']);
   for(const finish of pending.splice(0))finish();await settle();
   assert.ok(scene.getTransformNodeByName('v03-story-wagon'));assert.ok(scene.getTransformNodeByName('v03-wagon-horse'));
   story.stop();await new Promise(resolve=>setTimeout(resolve,5));assert.deepEqual(counts(),baseline);
  }
 }finally{h.shell.dispose();scene.dispose();engine.dispose();}
});

test('first run: logo → title → attract battle → new game without reload → prologue → ambush → living world',async()=>{
 const h=harness();
 assert.equal(h.shell.screen,'boot');assert.equal(h.shell.blocksProgress,true);
 h.finishSplash();await settle();
 assert.equal(h.shell.screen,'title');assert.equal(h.document.documentElement.dataset.v03Screen,'title');assert.ok(h.log.includes('splash-removed'));
 // 불러오기 stays open on an empty device: it leads to restoring a file (2026-11-26).
 assert.equal(h.document.querySelector('[data-action="load"]').disabled,false);
 h.shell.update(.016);await settle();
 assert.ok(h.log.includes('suspend:true'));
 assert.ok(h.log.includes(`summon:${TITLE_FOE.kind}:${TITLE_FOE.count}`),'title wolf stages behind the loading veil so menu and scene reveal together');
 // The menu waits, behind the loading veil, until the scene, actors and streaming are ready.
 h.state.pending=3;for(let i=0;i<50;i++)h.shell.update(.016);assert.equal(h.document.querySelector('.v03-title').classList.contains('scene-ready'),false);
 h.click('[data-action="new"]');await settle();assert.equal(h.shell.screen,'title','menu clicks wait for the reveal');
 h.state.pending=0;for(let i=0;i<80;i++)h.shell.update(.016);
 assert.ok(h.document.querySelector('.v03-title').classList.contains('scene-ready'));
 assert.equal(h.document.querySelector('.v03-title').classList.contains('is-curtained'),false,'no black curtain behind the visible menu');
 await settle();
 assert.ok(h.log.includes(`summon:${TITLE_FOE.kind}:${TITLE_FOE.count}`),'alpha wolf is already ready when the menu reveals');
 for(let i=0;i<3;i++)h.shell.update(.016);
 assert.ok(h.battle.encounters.every(foe=>foe.ring.enabled===false),'U37: no attack-warning ring on the title picture');
 // Nothing is preselected (새로하기 is what the keys mark first), and 불러오기 on an empty
 // device only opens empty slots offering a restore: it can never continue anything.
 assert.equal(h.document.querySelector('.v03-menu-item.is-current,.v03-menu-item[aria-current]'),null);
 assert.equal(h.document.querySelector('.v03-menu .v03-menu-item').dataset.action,'new');
 {const before=JSON.stringify(h.save.index());h.click('[data-action="load"]');await settle();
  const slots=[...h.document.querySelectorAll('.v03-panel [data-slot]')];
  assert.equal(slots.length,3);assert.ok(slots.every(slot=>slot.disabled),'no empty slot can be continued');
  assert.equal(h.document.querySelectorAll('.v03-panel [data-transfer="restore"]').length,3);
  assert.equal(h.document.querySelectorAll('.v03-panel [data-transfer="export"]').length,0);
  assert.ok(h.document.querySelector('.v03-transfer-notice')?.textContent.length>0,'the empty list says why');
  h.click('.v03-panel-back');await settle();
  assert.equal(h.shell.screen,'title');assert.equal(JSON.stringify(h.save.index()),before);}
 assert.equal(h.shell.pilotMovement!==null,true);
 // The showcase cannot end: player topped up, foe floored, camera orbits.
 const alpha=h.camera.alpha;for(let i=0;i<120;i++)h.shell.update(.016);
 assert.equal(h.battle.combat.hp,500);assert.equal(h.battle.encounters[0].brain.hp,900*TITLE_FOE.hpFloor);assert.notEqual(h.camera.alpha,alpha);assert.ok(h.camera.radius<17);
 assert.equal(h.save.meta().used,false,'title writes nothing');
 await newGame(h);await settle(40);
 assert.equal(h.shell.screen,'play');assert.equal(h.shell.blocksProgress,false);assert.equal(h.shell.blocksGame,false);assert.equal(h.shell.pilotMovement,null);
 assert.ok(h.log.includes(`resetStage:${OPENING_STAGE.x},${OPENING_STAGE.z}`));assert.ok(h.log.includes(`summon:${AMBUSH.kind}:${AMBUSH.count}`));assert.ok(h.log.includes('suspend:false'));
 assert.deepEqual([h.camera.alpha,h.camera.beta,h.camera.radius],[1,.9,17],'title camera is restored before the stage reset');
 assert.equal(h.save.meta().used,true);assert.equal(h.save.meta().title,'늑대와 마차');assert.equal(h.document.querySelector('.v03-title').hidden,true);
 assert.ok(h.log.includes('props:v03-opening-wagon'),'story scenery is placed behind the prologue');
 h.battle.livingCount=0;for(let i=0;i<1000;i++)h.shell.update(.016);assert.ok(h.save.meta().playSeconds>=15);
 assert.equal(h.save.journey.getItem('v03-gallery-v1:scene:wagon'),'1','the visible wagon sequence is recorded');
 assert.equal(h.log.includes('startWorld'),false,'roaming monsters wait until the opening quest is done');
});
test('back to the title: only from play, and without the game\'s hooks the caller falls back to the reload',async()=>{
 const h=harness();h.finishSplash();await h.reveal();
 assert.equal(await h.shell.returnToTitle(),false,'not from the title itself');
 await newGame(h);await settle(40);assert.equal(h.shell.screen,'play');
 assert.equal(await h.shell.returnToTitle(),false,'a game without the stopWorld hook falls back to the reload');assert.equal(h.shell.screen,'play');
});
test('back to the title: with the game\'s hooks the same page shows the title again and the record goes on',async()=>{
 const h=harness({stopWorld:true});
 h.finishSplash();await h.reveal();await newGame(h);await settle(40);assert.equal(h.shell.screen,'play');
 h.battle.livingCount=0;for(let i=0;i<200;i++)h.shell.update(.016);
 const quest=h.shell.inspect().story.quest,made=h.made.length;assert.ok(quest);
 h.log.length=0;
 assert.equal(await h.shell.returnToTitle(),true);
 assert.equal(h.shell.screen,'title');assert.equal(h.document.documentElement.dataset.v03Screen,'title');
 assert.equal(h.document.querySelector('.v03-title').hidden,false);
 assert.ok(h.log.includes('stopWorld'));assert.ok(h.log.some(line=>line.startsWith('resetStage:')&&line!=='resetStage:spawn'),'the stage is cleared where the player stands');assert.ok(h.log.includes(`summon:${TITLE_FOE.kind}:${TITLE_FOE.count}`),'the title battle runs again');
 assert.equal(h.shell.inspect().story.started,false);assert.equal(h.shell.inspect().story.cast.length,0,'the cast is put away');
 assert.ok(h.made.filter(v=>v.disposed).length>0||made===0);
 assert.equal(h.shell.blocksProgress,true);assert.equal(h.document.querySelector('[data-action="load"]').disabled,false);
 await settle();for(let i=0;i<60;i++)h.shell.update(.016);assert.notEqual(h.shell.pilotMovement,null,'the showcase drives the player again');
 // Continue: the same record, on the same page.
 h.log.length=0;await loadGame(h,h.save.slot);await settle(40);
 assert.equal(h.shell.screen,'play');assert.equal(h.shell.inspect().story.started,true);assert.equal(h.shell.inspect().story.quest,quest,'the same quest goes on');
 assert.ok(h.log.some(line=>line.startsWith('resetStage:')&&line!=='resetStage:spawn'),'back where the player left, not at the map spawn');
 assert.ok(h.shell.inspect().story.cast.length>=0);assert.equal(h.shell.blocksProgress,false);
 // And back once more: it works every time, not only the first.
 assert.equal(await h.shell.returnToTitle(),true);assert.equal(h.shell.screen,'title');
});
test('title actions: settings, gallery, quit, and not-ready new game',async()=>{
 const h=harness({ready:false});h.finishSplash();await settle();h.shell.update(.016);
 assert.equal(h.shell.pilotMovement,null);assert.equal(h.log.some(x=>x.startsWith('summon')),false);
 h.click('[data-action="new"]');await settle();assert.equal(h.shell.screen,'title','nothing happens before the scene is ready');
 h.state.ready=true;await h.reveal();
 h.click('[data-action="settings"]');await settle();assert.equal(h.document.querySelectorAll('.v03-language').length,5,'five languages offered');
 assert.equal(h.document.querySelector('.v03-language.is-current')?.dataset.language,'ko');
 h.click('.v03-settings-game');await settle();assert.ok(h.log.includes('settings'));
 h.click('[data-action="gallery"]');await settle();assert.equal(h.document.querySelectorAll('.v03-gallery-row').length,3);h.click('.v03-panel-back');await settle();
 h.click('[data-action="quit"]');await settle();h.click('.v03-panel-accept');await settle();
 assert.ok(h.log.includes('exit'));assert.equal(h.shell.screen,'exit');assert.equal(h.shell.blocksGame,true);
});
test('loading another record on the same page: the slot is bound, the game reads it again, nothing reloads',async()=>{
 const local=memory(),session=memory();
 const seed=createSaveSession({local,session,edition:E,now:()=>10});seed.commit({title:'달빛 여관',chapter:1,character:'warrior-plains',place:'윈드몬 대평원',playSeconds:321});seed.journey.setItem('moonforest-gold-v1','77');
 const h=harness({local,session,reloadProgress:true,stopWorld:true});assert.equal(h.save.slot,2,'boots into the first empty slot');
 let replaced=null;h.window.location={href:'https://test.invalid/moonforest-0.4.html?character=warrior-plains',replace:url=>{replaced=url;}};
 h.finishSplash();await h.reveal();
 await loadGame(h,1);await settle(40);
 assert.equal(replaced,null,'no reload');assert.equal(readIntent(session,E),null,'no intent left for a next document');
 assert.equal(h.save.slot,1);assert.equal(h.save.journey.getItem('moonforest-gold-v1'),'77','the page now reads record 1');
 assert.ok(h.log.includes('reloadProgress'));assert.equal(h.shell.screen,'play');assert.equal(h.shell.inspect().story.started,true);
 assert.ok(h.shell.inspect().playSeconds>=321,'the record\'s own play time');
 // And the record that was bound before is untouched.
 assert.equal(createSaveSession({local,session:memory(),edition:E}).index()[1].used,false);
});
test('a record on another map keeps its own place while the page is still on the way there; a failed trip reloads',async()=>{
 const seedRecord=local=>{const seed=createSaveSession({local,session:memory(),edition:E,now:()=>10});seed.commit({title:'달빛 여관',chapter:1,character:'warrior-v3',place:'숲의 경계 마을',placeKey:'warrior-v3',playSeconds:50});};
 // The trip takes a while; a save happens in the middle of it (the tab is hidden).
 let finish;const local=memory(),session=memory();seedRecord(local);
 const h=harness({local,session,reloadProgress:true,travel:(id,state,log)=>new Promise(resolve=>{log.push('travel:'+id);finish=()=>{state.character=id;resolve(true);};})});
 h.finishSplash();await h.reveal();assert.equal(h.state.character,'warrior-plains');
 await loadGame(h,1);await settle(20);
 assert.ok(h.log.includes('travel:warrior-v3'));
 h.window.dispatchEvent(new h.window.Event('pagehide'));for(let i=0;i<1100;i++)h.shell.update(.016);
 assert.equal(h.save.meta().character,'warrior-v3','the record still says where it was saved, not where the page stands');assert.equal(h.save.meta().place,'숲의 경계 마을');
 finish();await settle(20);for(let i=0;i<1100;i++)h.shell.update(.016);
 assert.equal(h.save.meta().character,'warrior-v3');assert.equal(h.shell.screen,'play');
 // The trip fails: the record is opened on its own map in a clean document instead.
 const local2=memory(),session2=memory();seedRecord(local2);let replaced=null;
 const g=harness({local:local2,session:session2,reloadProgress:true,travel:async(id,state,log)=>{log.push('travel:'+id);return false;}});
 g.window.location={href:'https://test.invalid/moonforest-0.4.html?character=warrior-plains',replace:url=>{replaced=url;}};
 g.finishSplash();await g.reveal();await loadGame(g,1);await settle(40);
 assert.ok(replaced&&new URL(replaced).searchParams.get('character')==='warrior-v3','reloads on the record\'s map');
 assert.equal(g.save.meta().character,'warrior-v3');assert.deepEqual(readIntent(session2,E),{slot:1,mode:'load'});
});
test('existing saves: load another slot reloads with an intent; overwrite wipes first',async()=>{
 const local=memory(),session=memory();
 const seed=createSaveSession({local,session,edition:E,now:()=>10});seed.commit({title:'달빛 여관',chapter:1,character:'warrior-v3',place:'숲의 경계 마을'});seed.journey.setItem('moonforest-gold-v1','77');
 const h=harness({local,session});assert.equal(h.save.slot,2,'boots into the first empty slot');
 let replaced=null;h.window.location={href:'https://test.invalid/moonforest-0.4.html?release=moonforest-0.2&character=warrior-plains&arrival=portal',replace:url=>{replaced=url;}};
 h.finishSplash();await h.reveal();assert.equal(h.document.querySelector('[data-action="load"]').disabled,false);
 await loadGame(h,1);await settle();
 assert.match(replaced,/character=warrior-v3/);assert.doesNotMatch(replaced,/arrival/);
 const next=createSaveSession({local,session,edition:E});assert.deepEqual(next.intent,{slot:1,mode:'load'});assert.equal(next.slot,1);assert.equal(next.journey.getItem('moonforest-gold-v1'),'77');
 replaced=null;h.click('[data-action="new"]');await settle();h.click('.v03-slot[data-slot="1"]');await settle();
 assert.equal(replaced,null,'overwrite asks first');h.click('.v03-panel-accept');await settle();h.click('[data-chapter="1"]');await settle();
 assert.match(replaced,/moonforest-0\.4\.html/);assert.doesNotMatch(replaced,/character=/);
 const fresh=createSaveSession({local,session,edition:E});assert.deepEqual(fresh.intent,{slot:1,mode:'new'});assert.equal(fresh.meta().used,false);assert.equal(fresh.journey.getItem('moonforest-gold-v1'),null);
});
test('new game over a used slot restarts in place: no reload, the slot is wiped and rebound',async()=>{
 const local=memory(),session=memory();
 const seed=createSaveSession({local,session,edition:E,now:()=>10});seed.commit({title:'달빛 여관',chapter:1,character:'warrior-v3',place:'숲의 경계 마을'});seed.journey.setItem('moonforest-gold-v1','77');
 const h=harness({local,session,inPlace:true});assert.equal(h.save.slot,2);
 let replaced=null;h.window.location={href:'https://test.invalid/moonforest-0.4.html?release=moonforest-0.2&character=warrior-plains',replace:url=>{replaced=url;}};
 h.finishSplash();await h.reveal();
 h.click('[data-action="new"]');await settle();h.click('.v03-slot[data-slot="1"]');await settle();h.click('.v03-panel-accept');await settle();h.click('[data-chapter="1"]');await settle(20);
 assert.equal(replaced,null,'no page reload: the click that started the game keeps its sound');
 assert.ok(h.log.includes('restartProgress'));assert.equal(h.save.slot,1);assert.equal(h.save.journey.getItem('moonforest-gold-v1'),null,'the old record is gone');
 assert.ok(['opening','play'].includes(h.shell.screen));assert.equal(h.save.meta().used,true,'the slot is a save again once the game starts');
});
test('a document opened with an intent skips logo and title',async()=>{
 const local=memory(),session=memory();createSaveSession({local,session,edition:E}).request(1,'new');
 const h=harness({local,session,ready:false});
 assert.equal(h.shell.screen,'opening');assert.ok(h.log.includes('splash-removed'));assert.equal(h.document.querySelector('.v03-title').hidden,true);
 h.shell.update(.016);assert.equal(h.log.some(x=>x.startsWith('summon')),false);
 h.state.ready=true;await settle();h.shell.update(.016);await settle(40);
 assert.equal(h.shell.screen,'play');assert.ok(h.log.includes(`summon:${AMBUSH.kind}:${AMBUSH.count}`));assert.equal(h.save.meta().used,true);
 const local2=memory(),session2=memory();const s=createSaveSession({local:local2,session:session2,edition:E});s.commit({title:'x',character:'warrior-v3'});s.journey.setItem('v03-story-v1','{"quest":1,"step":0,"count":0,"done":[]}');s.request(1,'load');
 const r=harness({local:local2,session:session2});assert.equal(r.shell.screen,'resume');await settle();r.shell.update(.016);await settle();
 assert.equal(r.shell.screen,'play');assert.ok(r.log.includes('startWorld'));assert.equal(r.log.some(x=>x.startsWith('summon')),false);
});
// U33 (2026-11-29): the fixed boss bar (top centre) covered a long objective while the quest stood unfolded.
test('the quest folds while the fixed boss bar is up, and unfolds after it goes',async()=>{
 const local=memory(),session=memory();const s=createSaveSession({local,session,edition:E});s.commit({title:'x',character:'warrior-v3'});s.journey.setItem('v03-story-v1','{"quest":1,"step":0,"count":0,"done":[]}');s.request(1,'load');
 const h=harness({local,session});await settle();h.shell.update(.016);await settle();
 assert.equal(h.shell.screen,'play');const data=h.document.documentElement.dataset;
 for(let i=0;i<20;i++)h.shell.update(.016);assert.equal('v03Combat' in data,false,'no fight, no bar: unfolded');
 const bar=h.document.createElement('div');bar.className='boss-hud';bar.dataset.hud='fixed';h.document.getElementById('app').append(bar);
 for(let i=0;i<20;i++)h.shell.update(.016);assert.ok('v03Combat' in data,'the bar is up: the quest folds (checked five times a second)');
 bar.hidden=true;for(let i=0;i<160;i++)h.shell.update(.016);assert.equal('v03Combat' in data,false,'it unfolds after the calm once the bar is gone');
});

test('a map trip builds the next place\'s cast behind the loading picture',async()=>{
 // main.js reports ready only after the trip ends, so the story's frame update cannot
 // build the cast while the picture covers the stage; arrival() builds it (2026-11-23).
 const local=memory(),session=memory();const s=createSaveSession({local,session,edition:E});s.commit({title:'x',character:'warrior-plains'});s.journey.setItem('v03-story-v1','{"quest":1,"step":0,"count":0,"done":[]}');s.request(1,'load');
 const r=harness({local,session});await settle();r.shell.update(.016);await settle();r.shell.update(.016);
 assert.equal(r.shell.screen,'play');const before=r.made.length;
 r.state.ready=false;r.state.mapId='village';r.state.character='warrior-v3';r.shell.update(.016);
 assert.equal(r.made.length,before,'nothing is built from the frame update during the trip');
 assert.equal(await r.shell.arrival(50),true,'the cast settles behind the cover');
 const folk=r.made.slice(before);assert.deepEqual(folk.map(v=>v.id),NPCS.filter(npc=>npc.map==='village'&&!npc.near).map(npc=>npc.id));assert.ok(folk.every(v=>v.placed&&!v.disposed));
 r.state.ready=true;r.shell.update(.016);r.shell.update(.016);
 assert.equal(r.made.length,before+folk.length,'the first frame in play does not build it again');assert.ok(folk.every(v=>!v.disposed));
 assert.equal(r.document.querySelector('.v03-place-name').textContent,'몬트하임 마을','the place name still comes with the first frame');
 assert.equal(await r.shell.arrival(50),true,'a second call keeps the same cast');assert.equal(r.made.length,before+folk.length);
 // With frames to watch, the cover stays until a run of smooth frames (or the cap).
 let clock=0,calls=0;const step=()=>calls<10?100:16;r.window.requestAnimationFrame=callback=>{calls++;clock+=step();setImmediate(()=>callback(clock));return calls;};
 assert.equal(await r.shell.arrival(4000),true);assert.equal(calls,9+12,`nine slow frames, then a run of twelve smooth ones (${calls})`);
 calls=-1e9;const started=performance.now();assert.equal(await r.shell.arrival(60),true,'the cast is there, the cap ends the wait');assert.ok(performance.now()-started<1000);
 delete r.window.requestAnimationFrame;
});
test('a loading failure hands the screen back to the game error card',async()=>{
 const h=harness();h.finishSplash();await settle();h.shell.update(.016);await settle();
 h.state.failed=true;h.shell.update(.016);
 assert.equal(h.shell.screen,'failed');assert.equal(h.shell.blocksProgress,true);assert.equal(h.document.querySelector('.v03-title').hidden,true);assert.equal(h.shell.pilotMovement,null);assert.ok(h.log.includes('suspend:false'));
 h.window.dispatchEvent(new h.window.Event('pagehide'));assert.equal(h.save.meta().used,false,'a failed start never creates a save');
});
test('the loading cover never scrolls; only the error card may',()=>{
 // The drifting light layer is larger than the screen on purpose and scale:1 makes the cover its
 // containing block, so overflow:auto offered it as scroll on PC and phones (2026-11-23, user).
 const html=readFileSync(new URL('../moonforest-0.4.html',import.meta.url),'utf8'),rule=html.match(/#app>#loading\{[^}]*\}/)?.[0]??'';
 assert.match(rule,/overflow:hidden;overflow:clip/);assert.doesNotMatch(rule,/overflow:auto/);
 assert.match(html,/#app>#loading\.error\{overflow:auto\}/);assert.match(html,/#app>#loading\.error::after\{content:none\}/);
});
test('0.3 entry and runtime hooks are wired',()=>{
 const html=readFileSync(new URL('../moonforest-0.4.html',import.meta.url),'utf8'),main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(html,/<div id="v03-splash" aria-hidden="true"><span>HYProduct<\/span><\/div>/);assert.match(html,/<title>MoonForest 0\.4<\/title>/);
 assert.match(html,/moonforest-0\.4:intent:v1/);assert.match(html,/src="\/src\/main\.js"/);
 assert.ok(html.indexOf('moonforest-v03-splash"')<html.indexOf('moonforest-startup-guard'));
 for(const hook of ['world.v03?.defeat(event)','!versionRoute.edition&&!elenaReviewMode','world.v03?.update(dt);','world.v03?.pilotMovement??input.value()','!world.v03?.blocksGame','world.v03?.blocksProgress',"import('./v03/index.js')",'v03Save.journey'])assert.ok(main.includes(hook),hook);
 assert.equal(main.includes('chapterQuests?.action('),false);
});

test('quest log: defeat counts, multi-target talks in any order, reach, persistence',async()=>{
 const {createQuestLog}=await import('../src/v03/quests.js'),{QUESTS,DIALOGUES,NPCS}=await import('../src/v03/data/chapter1.js');
 const store=memory(),log=createQuestLog({quests:QUESTS,storage:store});log.reset();
 assert.equal(log.objective(),'늑대 처치 (0/1)');
 assert.equal(log.notify({type:'talk',npc:'driver'}).changed,false);
 assert.equal(log.notify({type:'defeat',kind:'gray-wolf'}).stepDone,true,'the first fight counts whatever was defeated');assert.equal(log.step().id,'wagon');
 const counted=createQuestLog({quests:[{id:'T',title:'t',steps:[{id:'a',text:'잡기',type:'defeat',kind:'wolf',count:3}]}],storage:memory()});counted.reset();
 assert.equal(counted.notify({type:'defeat',kind:'bear'}).changed,false);counted.notify({type:'defeat',kind:'wolf'});assert.equal(counted.objective(),'잡기 (1/3)');counted.notify({type:'defeat',kind:'wolf'});assert.equal(counted.notify({type:'defeat',kind:'wolf'}).questDone,'T');
 assert.equal(log.dialogueFor('driver'),'driver-wagon');assert.equal(log.dialogueFor('elder'),null);
 const again=createQuestLog({quests:QUESTS,storage:store});assert.equal(again.load(),true);assert.equal(again.step().id,'wagon');
 log.notify({type:'talk',npc:'driver'});assert.equal(log.dialogueFor('driver'),'driver-thanks');log.notify({type:'talk',npc:'driver'});assert.equal(log.notify({type:'reach',map:'great-plains'}).changed,false);
 assert.equal(log.notify({type:'reach',map:'village'}).questDone,'M00');assert.equal(log.quest().id,'M01');
 assert.equal(log.notify({type:'talk',npc:'innkeeper'}).changed,false,'Jeffrey at the gate first (2026-11-30)');
 assert.equal(log.notify({type:'talk',npc:'youth'}).stepDone,true);
 assert.equal(log.notify({type:'talk',npc:'innkeeper'}).questDone,'M01');
 // 2026-11-27 homecoming line: father → chief → father → Jeffrey (bear) → herbalist → chief → forest → Jeffrey → cave.
 assert.equal(log.notify({type:'talk',npc:'chief'}).changed,false,'the father first');assert.equal(log.notify({type:'talk',npc:'foster-father'}).questDone,'M10');
 assert.equal(log.notify({type:'talk',npc:'chief'}).stepDone,true);
 assert.equal(log.notify({type:'defeat',kind:'wolf',map:'village'}).changed,false,'M03 hunts only count on the plains');
 // 1127-chapter: two wolves and a fox (quota). A boar does not count, nor a third wolf.
 assert.equal(log.notify({type:'defeat',kind:'boar',map:'great-plains'}).changed,false,'a boar is not in the hunt');
 for(let i=0;i<3;i++)log.notify({type:'defeat',kind:'gray-wolf',map:'great-plains'});
 assert.equal(log.objective(),'늑대 2 · 여우 1 처치 (2/3)','the third wolf does not count');
 log.notify({type:'defeat',kind:'fox',map:'great-plains'});
 assert.equal(log.objective(),'촌장에게 보고');assert.equal(log.notify({type:'talk',npc:'chief'}).questDone,'M03');
 assert.equal(log.notify({type:'talk',npc:'youth'}).changed,false,'the father sends you to Jeffrey');assert.equal(log.notify({type:'talk',npc:'foster-father'}).stepDone,true);
 assert.equal(log.dialogueFor('youth'),'jeffrey-bear');assert.equal(log.notify({type:'talk',npc:'youth'}).stepDone,true);
 assert.equal(log.notify({type:'defeat',kind:'gray-wolf',map:'great-plains'}).changed,false,'only the bear counts for M04');
 assert.equal(log.notify({type:'defeat',kind:'bear',map:'great-plains'}).stepDone,true);assert.equal(log.notify({type:'talk',npc:'chief'}).changed,false,'the bear is reported to Jeffrey');
 assert.equal(log.notify({type:'talk',npc:'youth'}).questDone,'M04');
 assert.equal(log.notify({type:'talk',npc:'herbalist'}).stepDone,true);assert.equal(log.notify({type:'talk',npc:'chief'}).questDone,'M11');
 log.notify({type:'reach',map:'monster-forest'});for(let i=0;i<5;i++)log.notify({type:'defeat',kind:'goblin',map:'monster-forest'});
 // 2026-12-04: the poison and the sword are read from the bag (dropped by goblins), the armour with the cave trace.
 assert.equal(log.notify({type:'talk',npc:'clue-armor'}).changed,false,'the armour is not read in this step');
 assert.equal(log.notify({type:'talk',npc:'clue-poison'}).stepDone,false);
 assert.equal(log.objective(),'고블린 유류품 살피기 (1/2)');assert.equal(log.notify({type:'talk',npc:'clue-poison'}).changed,false,'no double count');
 assert.equal(log.notify({type:'talk',npc:'clue-sword'}).stepDone,true);
 assert.equal(log.notify({type:'defeat',kind:'goblin',map:'monster-forest'}).changed,false,'only the hobgoblin counts');assert.equal(log.notify({type:'defeat',kind:'hobgoblin-boss',map:'monster-forest'}).stepDone,true);
 assert.equal(log.notify({type:'talk',npc:'clue-cave'}).stepDone,false);assert.equal(log.notify({type:'talk',npc:'clue-armor'}).stepDone,true);assert.equal(log.notify({type:'talk',npc:'youth'}).questDone,'M07');
 assert.equal(log.quest().title,'마녀의 동굴로');assert.equal(log.notify({type:'reach',map:'witch-cave'}).questDone,'M12');
 assert.equal(log.notify({type:'defeat',kind:'elena',map:'witch-cave'}).questDone,'M08');
 // 0.4: the village meets her at the gate, then her father in his chair.
 assert.equal(log.quest().id,'M14');assert.equal(log.notify({type:'talk',npc:'chief'}).changed,false);assert.equal(log.notify({type:'scene',id:'home'}).stepDone,true);assert.equal(log.notify({type:'talk',npc:'foster-father'}).questDone,'M14');
 // 2026-11-30: the chief hears about Halian before the innkeeper closes the chapter.
 assert.equal(log.step().id,'chief');assert.equal(log.notify({type:'talk',npc:'innkeeper'}).stepDone??false,false,'the inn waits for the chief');assert.equal(log.notify({type:'talk',npc:'chief'}).stepDone,true);assert.equal(log.notify({type:'talk',npc:'innkeeper'}).questDone,'M09');
 assert.equal(log.finished,false,'the letter closes the chapter');assert.equal(log.notify({type:'scene',id:'letter'}).questDone,'M13');assert.equal(log.finished,true);assert.equal(log.objective(),'');
 // Data integrity: every referenced dialogue and NPC exists.
 const ids=new Set(NPCS.map(n=>n.id));
 for(const quest of QUESTS)for(const step of quest.steps)if(step.type==='talk')for(const target of step.targets){
  // A find read from the bag (2026-12-04): its line is the target's own dialogue, its item is in the catalog and some step drops it.
  if(step.items?.[target]){assert.ok(DIALOGUES[target]?.length,target);assert.ok(quest.steps.some(row=>row.drops?.some(drop=>drop.item===step.items[target])),step.items[target]+' drops');continue;}
  assert.ok(ids.has(target),target);assert.ok(DIALOGUES[step.dialogues[target]]?.length,step.dialogues[target]);}
 for(const npc of NPCS)assert.ok(npc.clue||DIALOGUES[npc.idle]?.length,npc.idle);
 for(const quest of QUESTS)for(const step of quest.steps){if(step.intro)assert.ok(DIALOGUES[step.intro]?.length,step.intro);if(step.summon)assert.ok(step.at&&step.map,step.id);}
 store.setItem('v03-story-v1','{"quest":99,"step":0,"done":[]}');assert.equal(createQuestLog({quests:QUESTS,storage:store}).load(),false);
});
test('first fight wolf: it stands while it waits, runs at its own pace and its root travel is cancelled (no walking on the spot)',async()=>{
 const {Vector3}=await import('@babylonjs/core/Maths/math.vector.js');
 const h=harness();h.finishSplash();await h.reveal();await newGame(h);await settle(40);h.battle.combat.hp=500;
 const hint=()=>h.document.querySelector('.v03-hint').textContent;
 for(let i=0;i<200&&!h.shell.story.sceneActive;i++)h.shell.update(.016);
 for(let i=0;i<3000&&h.shell.story.sceneActive;i++)h.shell.update(.016);h.shell.update(.016);
 assert.equal(h.shell.story.sceneActive,false);assert.match(hint(),/^이동/);
 const from={...h.player.position};h.player.position={...from,x:from.x+2};h.shell.update(.016);assert.match(hint(),/^시점 돌리기/);
 h.camera.alpha+=.5;h.shell.update(.016);assert.match(hint(),/^돌진을 회피/);
 // A wolf with an animator: every clip the story asks for, the time in it, and where its root is then.
 const foe=h.battle.encounters[0],plays=[];
 const rootAt={Circle_Watch_R5:[.44,.06],Wolf_Run_R5:[0,.02],Hit_Cower_R5:[.05,-.1]};
 foe.actor.rotation={y:0};foe.carrier={position:new Vector3(),rotationQuaternion:null,computeWorldMatrix(){}};
 foe.brain.gait={runSourceSpeed:2.18,runSourceStart:1/30,runSourceDuration:17/30};foe.brain.modelScale=1.35;
 foe.animator={durations:{Circle_Watch_R5:43.4,Wolf_Run_R5:.567,Wolf_Walk_R5:1.07,Hit_Cower_R5:1.27,Pin_Throat_Bite_R5:3.4},root:{position:new Vector3(),rotationQuaternion:{x:0,y:0,z:0,w:1}},
  transition(clip,{clipTime}){plays.push({clip,at:clipTime});const [x,z]=rootAt[clip]??[0,0];this.root.position.set(x,0,z);},update(){}};
 // The battle loop runs a held foe's story clip every frame (boss-battle.js); here the test does.
 const tick=()=>{h.shell.update(.016);foe.storyHold?.(.016);};
 // Turning on him and waiting: one standing frame of the prowl (all paws down), never its walk cycle.
 for(let i=0;i<20;i++)tick();
 assert.ok(plays.length>=20);assert.ok(plays.every(p=>p.clip==='Circle_Watch_R5'&&p.at===2),'stands: '+JSON.stringify(plays.at(-1)));
 assert.ok(Math.abs(foe.carrier.position.x+.44)<1e-6&&Math.abs(foe.carrier.position.z+.06)<1e-6,'the clip\'s root travel is cancelled, so it stands where the story put it');
 // The charge: the gallop, at the speed it covers (7 m/s over 2.94 m/s a cycle), in the gallop keys only.
 plays.length=0;let frames=0;while(!plays.some(p=>p.clip==='Wolf_Run_R5')&&frames++<200)tick();
 const before={x:foe.actor.position.x,z:foe.actor.position.z},at0=plays.at(-1).at;tick();
 const step=Math.hypot(foe.actor.position.x-before.x,foe.actor.position.z-before.z),run=plays.at(-1);
 assert.equal(run.clip,'Wolf_Run_R5');assert.ok(Math.abs(step-7*.016)<1e-6,'7 m/s: '+step);
 assert.ok(run.at>=1/30-1e-9&&run.at<=18/30+1e-9);
 {let turned=run.at-at0;if(turned<0)turned+=17/30;assert.ok(Math.abs(turned-.016*7/(2.18*1.35))<1e-6,'the clip turns as fast as the ground passes: '+turned);}
 // Cut while it waits: it flinches and gives ground, and does not strike back.
 frames=0;while(plays.at(-1).clip!=='Circle_Watch_R5'&&frames++<200)tick();
 const spot={x:foe.actor.position.x,z:foe.actor.position.z},far=Math.hypot(spot.x-h.player.position.x,spot.z-h.player.position.z);
 foe.brain.hp-=20;plays.length=0;for(let i=0;i<40;i++)tick();
 assert.ok(plays.slice(0,25).every(p=>p.clip==='Hit_Cower_R5'),'a flinch');assert.equal(plays.at(-1).clip,'Circle_Watch_R5','then it stands again');
 assert.ok(Math.hypot(foe.actor.position.x-h.player.position.x,foe.actor.position.z-h.player.position.z)>far+.25,'it gives ground');
 assert.ok(!plays.some(p=>p.clip==='Wolf_Walk_R5'),'no walk cycle anywhere in the drill');
});

test('story: the longsword lessons follow the dodge: two light cuts, a cut from guard to guard, a bite turned with the blade',async()=>{
 const h=harness();h.finishSplash();await h.reveal();await newGame(h);await settle(40);h.battle.combat.hp=500;
 const hint=()=>h.document.querySelector('.v03-hint').textContent,step=n=>{for(let i=0;i<n;i++)h.shell.update(.016);};
 const sword={state:{strikeId:4,transition:null},met:'none',asked:[],evaluateIncomingHit(hit){this.asked.push(hit.line);return {outcome:this.met,reason:'',damageScale:0,staminaDelta:0,point:null};}};
 h.api.world.v03Longsword=sword;step(1500);assert.equal(h.shell.story.sceneActive,false);
 const at={...h.player.position};h.player.position={...at,x:at.x+2};step(1);assert.match(hint(),/^시점 돌리기/);
 h.camera.alpha=(h.camera.alpha??0)+.5;step(1);assert.match(hint(),/^돌진을 회피/);
 let frames=0;while(!h.battle.encounters[0].storyTell&&frames++<300)step(1);
 h.controller.state='dodge';frames=0;while(/^돌진을 회피/.test(hint())&&frames++<300)step(1);h.controller.state='idle';
 assert.match(hint(),/^가볍게 두 번 베기/);
 {const w=h.battle.encounters[0].actor.position;h.player.position={...h.player.position,x:w.x+1.5,z:w.z};}
 // A cut made before the lesson does not count toward it.
 sword.state={strikeId:7,transition:{isStrike:true}};step(1);
 h.controller.state='attack';h.controller.attackIndex=2;step(1);h.controller.state='idle';h.controller.attackIndex=0;
 assert.match(hint(),/^자세를 잡고 내려 베기/);step(2);assert.match(hint(),/^자세를 잡고 내려 베기/,'the earlier cut is not taken for this one');
 sword.state={strikeId:8,transition:{isStrike:false}};step(1);assert.match(hint(),/^자세를 잡고/,'changing guard is not a cut');
 sword.state={strikeId:9,transition:{isStrike:true}};step(1);assert.match(hint(),/^물기를 받아치기/);
 // The bite is asked about as a straight blow; only a turned or stopped one passes the lesson.
 frames=0;while(!sword.asked.length&&frames++<500)step(1);assert.deepEqual(sword.asked.slice(0,1),['center']);step(5);assert.match(hint(),/^물기를 받아치기/,'a bite that lands does not pass it');
 sword.met='timing_parry';frames=0;while(/^물기를 받아치기/.test(hint())&&frames++<700)step(1);assert.ok(frames<700,'a turned bite passes it');
 assert.match(hint(),/늑대를 처치하세요/,'the shield lessons are passed over');h.shell.dispose();
});

test('story: first fight coaching, driver talk, village cast, rest effect and save title',async()=>{
 const h=harness();h.finishSplash();await h.reveal();await newGame(h);await settle(40);
 h.api.combatStyle=()=>'shield'; // a shield worn from the start (a replayed chapter 1): its own lessons
 h.battle.combat.hp=500;
 const hud=sel=>h.document.querySelector(sel),key=code=>h.document.dispatchEvent(Object.assign(new h.window.Event('keydown',{bubbles:true,cancelable:true}),{code}));
 h.shell.update(.016);
 assert.equal(hud('.v03-quest-title').textContent,'늑대와 마차');assert.equal(hud('.v03-quest-objective').textContent,'늑대 처치 (0/1)');
 assert.deepEqual(h.made.map(v=>v.id),['driver']);assert.ok(h.made[0].placed.y>=2.44-1e-9&&h.made[0].placed.y<=2.44+.0141,'the driver sits on the wagon bench, feet on the footboard (WAGON_SEAT, 2026-12-02), bouncing at most 1.4 cm while it rolls (2026-12-03)');
 // The ambush scene plays first: no control, the wolf is held, captions run.
 assert.equal(h.shell.story.sceneActive,true);assert.equal(h.shell.allows('move'),false);assert.equal(h.shell.allows('attack'),false);
 assert.equal(h.document.documentElement.dataset.v03Lock,'move camera attack dodge guard potion jump');
 h.shell.update(.016);assert.ok(h.shell.story.cameraFocus,'the first shot frames the wolf, not the player');
 assert.ok('v03Cinema' in h.document.documentElement.dataset,'U26: the play HUD steps back while the scene plays');
 // The plains, the dozing warrior and the driver come first; the driver's first word is when he stiffens
 // (10.1 s, 2026-12-03 shots). Without a model to hang a bubble on, his lines are captions here.
 for(let i=0;i<380;i++)h.shell.update(.016);assert.equal(hud('.v03-caption').hidden,true,'no line over the plains');
 for(let i=0;i<60;i++)h.shell.update(.016);assert.match(hud('.v03-caption-text').textContent,/저 언덕만 넘으면 몬트하임/,'said over the sleeping warrior; chapter 2 opens on the same words (2026-12-23)');
 for(let i=0;i<180;i++)h.shell.update(.016);assert.equal(hud('.v03-caption').hidden,true,'gone before the driver stiffens');
 for(let i=0;i<30;i++)h.shell.update(.016);assert.match(hud('.v03-caption-text').textContent,/응\?/);
 for(let i=0;i<190;i++)h.shell.update(.016);assert.match(hud('.v03-caption-text').textContent,/늑대다/,'the wolf breaks out (13 s)');
 for(let i=0;i<120;i++)h.shell.update(.016);assert.match(hud('.v03-caption-text').textContent,/으아악/,'its bite on the horse (14.75 s)');
 for(let i=0;i<500;i++)h.shell.update(.016);assert.equal(h.shell.story.sceneActive,false);assert.equal(hud('.v03-caption').hidden,true);
 assert.equal('v03Cinema' in h.document.documentElement.dataset,false,'and comes back when it ends');
 // Coaching runs in the order the user set (2026-11-20): move → camera →
 // dodge → two light cuts → guard stance (held) → shield shove → heavy attack (0.4: the cut comes first),
 // each allowing only its own action.
 assert.equal(h.shell.allows('move'),true);assert.equal(h.shell.allows('attack'),false);assert.equal(h.shell.allows('camera'),false);
 assert.equal(h.document.documentElement.dataset.v03Lock,'camera attack dodge guard potion jump');
 // 2026-12-08 (user video): the first line on screen is the movement lesson itself, with its keys
 // (it used to be "마부를 지켜라" over the keys for three seconds).
 assert.equal(hud('.v03-hint-how').hidden,false);
 assert.equal(hud('.v03-hint-what').textContent,'이동');assert.equal(hud('.v03-hint-how').textContent,'W A S D','what to do and how are two lines, never one joined string');
 h.controller.state='slash';h.shell.update(.016);assert.match(hud('.v03-hint').textContent,/^이동/,'attacking early does not skip the movement lesson');
 h.controller.state='idle';const from={...h.player.position};h.player.position={...from,x:from.x+1};h.shell.update(.016);assert.match(hud('.v03-hint').textContent,/^이동/,'a single step is not enough');
 // 2026-12-08 (user): two or three steps finish the movement lesson (1.8 m).
 h.player.position={...from,x:from.x+2};h.shell.update(.016);assert.match(hud('.v03-hint').textContent,/^시점 돌리기/);
 assert.equal(h.shell.allows('camera'),true);assert.equal(h.shell.allows('move'),false);
 for(let i=0;i<2600;i++)h.shell.update(.016);assert.match(hud('.v03-hint').textContent,/회피/,'an ignored lesson gives way only after a long wait');
 assert.equal(h.shell.allows('dodge'),true);assert.equal(h.shell.allows('attack'),false);

 // 2026-12-08 (user video): the wolf does what the lesson is about. It charges down a marked lane until one
 // charge is rolled through; a roll with no charge coming does not pass the lesson.
 const wolfAt=()=>h.battle.encounters[0].actor.position,gap=()=>Math.hypot(wolfAt().x-h.player.position.x,wolfAt().z-h.player.position.z);
 h.controller.state='slash';h.shell.update(.016);assert.match(hud('.v03-hint').textContent,/^돌진을 회피/,'only a dodge passes the dodge lesson');
 h.controller.state='dodge';h.shell.update(.016);assert.match(hud('.v03-hint').textContent,/^돌진을 회피/,'a roll before it charges is not the lesson');
 h.controller.state='idle';let frames=0,told=false;
 while(!h.battle.encounters[0].storyTell&&frames++<200)h.shell.update(.016);
 {const tell=h.battle.encounters[0].storyTell;assert.equal(tell?.shape,2,'the charge is announced as a lane on the ground');assert.ok(tell.length>=4.6);told=true;}
 const before={...wolfAt()};h.controller.state='dodge';frames=0;
 while(/^돌진을 회피/.test(hud('.v03-hint').textContent)&&frames++<300)h.shell.update(.016);
 assert.ok(told&&frames<300,'rolling through its charge passes the lesson');assert.ok(Math.hypot(wolfAt().x-before.x,wolfAt().z-before.z)>3,'it ran the lane');
 assert.match(hud('.v03-hint').textContent,/^가볍게 두 번 베기/);assert.equal(h.battle.encounters[0].storyTell,null,'no zone is left on the ground');
 // It comes into reach, stands and takes the blows: no zone, and it does not walk away.
 for(let i=0;i<200;i++)h.shell.update(.016);
 {const spot={...wolfAt()};for(let i=0;i<120;i++)h.shell.update(.016);assert.equal(h.battle.encounters[0].storyTell,null);assert.ok(Math.hypot(wolfAt().x-spot.x,wolfAt().z-spot.z)<.01,'it stands');}
 // The chain has to reach its third hit: one swing, or the held heavy attack, is not enough.
 h.controller.state='slash';h.controller.attackIndex=1;h.shell.update(.016);assert.match(hud('.v03-hint').textContent,/^가볍게 두 번 베기/,'one swing does not pass the combo lesson');
 h.controller.state='judgment';h.controller.attackIndex=0;h.shell.update(.016);assert.match(hud('.v03-hint').textContent,/^가볍게 두 번 베기/,'the held heavy attack does not pass the combo lesson');
 h.controller.state='attack';h.controller.attackIndex=2;h.shell.update(.016);assert.match(hud('.v03-hint').textContent,/^물기를 방어/,'two hits in a row pass it (the third hit is gone, user 2026-11-21)');
 assert.match(hud('.v03-hint').textContent,/^물기를 방어/);
 // It closes in and snaps; the lesson passes when a bite lands on the held shield, not by holding alone.
 h.controller.state='idle';h.controller.guarding=true;for(let i=0;i<10;i++)h.shell.update(.016);assert.match(hud('.v03-hint').textContent,/^물기를 방어/);
 frames=0;while(/^물기를 방어/.test(hud('.v03-hint').textContent)&&frames++<400)h.shell.update(.016);
 h.controller.guarding=false;assert.ok(frames<400,'a blocked bite passes it');assert.ok(gap()<2.4,'it came to him: '+gap());assert.match(hud('.v03-hint').textContent,/^방패 밀치기/);
 h.controller.state='shieldPush';h.controller.attackIndex=0;h.shell.update(.016);assert.match(hud('.v03-hint').textContent,/^강공격/);
 // 2026-12-08 (user): a tap in a hold lesson says to keep the button held, for a few seconds.
 h.controller.state='slash';h.controller.attackIndex=1;h.shell.update(.016);assert.match(hud('.v03-hint').textContent,/^꾹 누르고 있기/,'a normal attack does not pass the heavy attack lesson');
 h.controller.state='attack';h.controller.attackIndex=2;h.shell.update(.016);assert.match(hud('.v03-hint').textContent,/^꾹 누르고 있기/,'nor does the chain\'s second hit');
 h.controller.state='judgment';h.controller.attackIndex=0;h.shell.update(.016);h.controller.state='idle';
 // The lessons done: one line stays in the middle until the wolf is down.
 assert.equal(hud('.v03-hint').hidden,false);assert.equal(hud('.v03-hint-what').textContent,'늑대를 처치하세요');
 assert.equal(h.shell.allows('attack')&&h.shell.allows('potion'),true,'free fight after the lessons');assert.equal(h.document.documentElement.dataset.v03Lock,undefined);
 // What can only be told is a card; what he can do is a lesson that stays until it is done (data/chapter1.js LESSONS, 2026-12-25).
 assert.ok(!h.shell.inspect().story.tips.includes('guide'),'the guide light card waits for the light itself');
 // 2026-12-08: stamina is explained when it first runs low, not over the end of the lessons.
 h.shell.update(.016);assert.equal(hud('.v03-tip').hidden,true,'no card beside "finish the wolf"');
 h.controller.maxStamina=100;h.controller.stamina=20;h.shell.update(.016);assert.equal(hud('.v03-tip-title').textContent,'스태미나');h.controller.stamina=100;
 for(let i=0;i<500;i++)h.shell.update(.016);assert.equal(hud('.v03-tip').hidden,true);
 h.battle.combat.hp=200;h.shell.update(.016);h.shell.update(.016);
 assert.equal(hud('.v03-tip').hidden,true);assert.equal(hud('.v03-hint-what').textContent,'물약 마시기');assert.equal(hud('.v03-hint-how').textContent,'숫자 1~4');
 for(let i=0;i<500;i++)h.shell.update(.016);assert.equal(hud('.v03-hint-what').textContent,'물약 마시기','not on a clock of seconds: until he drinks');
 h.shell.story.deed('potion');h.battle.combat.hp=500;h.shell.update(.016);h.shell.update(.016);assert.equal(hud('.v03-hint-what').textContent,'늑대를 처치하세요');
 // No talking during combat; the title/prologue never count defeats.
 // No guide light in the opening fight (it starts with the driver's talk) nor in any fight (2026-11-19).
 h.battle.encounters=[{active:true,brain:{hp:300,maxHp:300,mode:'idle'},actor:{position:{x:2,z:14}}}];h.battle.combatCount=1;for(let i=0;i<200;i++)h.shell.update(.016);
 assert.equal(h.guide.shown,null,'the guide light stays hidden during the opening fight');
 {const d=h.shell.inspect().story.cast.find(c=>c.id==='driver');h.player.position={x:d.x,z:d.z};}h.battle.combatCount=2;h.shell.update(.016);assert.equal(hud('.v03-prompt').hidden,true);
 h.shell.defeat({kind:'wolf'});h.battle.encounters=[];h.battle.combatCount=0;h.battle.livingCount=0;h.shell.update(.016);
 // A calm lesson steps back while a fight is on and comes back after it (as the cards since 2026-11-27).
 for(let i=0;i<60;i++)h.shell.update(.016);assert.equal(hud('.v03-hint-what').textContent,'말 걸기');h.battle.combatCount=1;h.shell.update(.016);assert.equal(hud('.v03-hint').hidden,true,'the calm lesson yields to the fight');
 h.battle.combatCount=0;for(let i=0;i<500;i++)h.shell.update(.016); // the card of the guide light had the gap
 assert.equal(hud('.v03-hint').hidden,false);assert.equal(hud('.v03-hint-what').textContent,'말 걸기');assert.equal(hud('.v03-tip').hidden,true,'one at a time');
 assert.equal(hud('.v03-quest-objective').textContent,'마차 세우기');assert.equal(hud('.v03-prompt').getAttribute('aria-label'),'마부 · 군타와 이야기하기');assert.equal(hud('.v03-prompt-key').textContent,'E');assert.equal(hud('.v03-prompt-name').textContent,'마부 · 군타');assert.equal(hud('.v03-prompt-action').textContent,'이야기하기');assert.equal(hud('.v03-prompt-mark').hidden,true,'no ? or ! after the button: the mark over his head says it');
 assert.ok(h.shell.inspect().story.tips.includes('guide'),'the guide light appears after the fight, and its card with it');
 const potionKey=[];h.window.addEventListener('keydown',()=>potionKey.push('game'));
 key('KeyE');await settle();assert.deepEqual(potionKey,[],'E near an NPC talks and never reaches the potion key');assert.equal(h.shell.blocksGame,false,'the world keeps moving while talking');assert.equal(h.log.at(-1),'suspend:true','input is held instead');
 const portrait=hud('.v03-dialogue-portrait');assert.equal(portrait.hidden,true,'the camera is on him (talk-shots.js): no painting beside the words');assert.equal(hud('.v03-dialogue-who').textContent,'마부 · 군타');assert.ok(h.log.filter(x=>x==='suspend:true').length>=2);
 // E advances every line and closes the last one without reopening the talk.
 // Three lines; then the driver goes to the wagon and the warrior pushes it
 // up with him (E three times at the roof side); his thanks follow.
 const next=hud('.v03-dialogue-next');
 // The key is a small text hint on the name's line (2026-11-26), not a badge beside the button.
 assert.equal(next.previousElementSibling,null);assert.equal(hud('.v03-dialogue-hint').textContent,'E 다음');
 assert.equal(next.textContent,'다음');
 for(let i=0;i<3;i++){
  if(i===2){assert.equal(next.textContent,'닫기');assert.equal(hud('.v03-dialogue-hint').textContent,'E 닫기');}
  key('KeyE');await settle(2);
 }await settle();
 assert.equal(hud('.v03-dialogue').hidden,true);assert.equal(hud('.v03-quest-objective').textContent,'마차 세우기','the step completes when the wagon stands');
 const spot=h.shell.inspect().story.lift;assert.ok(spot,'the wagon waits for a push');
 key('KeyE');await settle();assert.equal(h.shell.inspect().story.lift.count,0,'pushing needs the warrior at the wagon');
 h.player.position={x:spot.x,z:spot.z};h.shell.update(.016);assert.match(hud('.v03-prompt').getAttribute('aria-label'),/마부를 기다리는 중/,'until the driver calls');
 assert.equal(hud('.v03-bubble-body').textContent,'자, 내가 구령을 넣을 테니 같이 밀자꾸나!');
 // The driver calls each heave first ("하나!"); E before his call does nothing.
 key('KeyE');await settle();assert.equal(h.shell.inspect().story.lift.count,0,'no push before the driver calls');
 for(let push=1;push<=3;push++){for(let i=0;i<130;i++)h.shell.update(.016);assert.match(hud('.v03-bubble-body').textContent,[/하나/,/둘/,/셋/][push-1],'his count is a bubble over his head');assert.equal(hud('.v03-caption').hidden,true);assert.match(hud('.v03-prompt').getAttribute('aria-label'),new RegExp(`밀기 \\(${push-1}/3\\)`));key('KeyE');await settle();for(let i=0;i<40;i++)h.shell.update(.016);await settle();}
 assert.equal(h.log.filter(x=>x==='guard').length,0,'a heave is a push now, not a shield shove');assert.equal(hud('.v03-bubble').hidden,true,'the count goes with the last heave');
 assert.equal(hud('.v03-dialogue').hidden,false,'the thanks start by themselves once it stands');
 for(let i=0;i<DIALOGUES['driver-thanks'].length;i++){key('KeyE');await settle(2);}await settle();
 assert.equal(hud('.v03-dialogue').hidden,true,'E closes the conversation');
 assert.equal(h.shell.blocksGame,false);assert.equal(hud('.v03-quest-objective').textContent,'몬트하임 마을로 이동');assert.equal(h.log.at(-1),'suspend:false');
 // Walking away: the light follows the navigation path toward the village gate, ahead of the player.
 h.player.position={x:-66,z:-24};for(let i=0;i<300;i++)h.shell.update(.016);
 assert.equal(h.shell.inspect().story.guide,'exit:village');assert.ok(Math.hypot(h.guide.shown.x+66,h.guide.shown.z+24)>4,'the light is ahead of the player');
 assert.equal(h.log.includes('startWorld'),false);
 h.state.mapId='village';h.state.character='warrior-v3';h.shell.update(.016);
 // The homecoming line plays on arrival; the road step ends when it closes (2026-11-27).
 h.shell.update(.016);assert.equal(hud('.v03-dialogue').hidden,false,'one line on arriving home');assert.equal(hud('.v03-quest-title').textContent,'늑대와 마차');
 key('KeyE');await settle();h.shell.update(.016);
 assert.equal(hud('.v03-quest-title').textContent,'달빛 여관');assert.ok(h.log.includes('startWorld'),'the world wakes after the opening quest');assert.equal(h.made[0].disposed,true);assert.deepEqual(h.made.slice(1).map(v=>v.id),NPCS.filter(npc=>npc.map==='village'&&!npc.near).map(npc=>npc.id));
 const youth=NPCS.find(npc=>npc.id==='youth'&&npc.map==='village'); // inside the new gate (2026-12-24)
 assert.deepEqual(h.marks.at(-1),[{x:youth.x,z:youth.z,glyph:'?'}],'Jeffrey at the gate carries the ? first (2026-11-30)');
 assert.equal(h.save.meta().title,'달빛 여관');
 // The quest's end is a guide card (not the banner in the middle): title, the quest, what comes next.
 h.shell.update(.016);assert.equal(hud('.v03-tip-title').textContent,'퀘스트 완료');assert.equal(hud('.v03-tip-lead').textContent,'늑대와 마차');assert.equal(hud('.v03-tip-text').textContent,'다음 · 달빛 여관');assert.doesNotMatch(hud('.v03-banner').textContent,/완료/);
 // Arriving in the village shows its name in the middle of the screen, once the line on arriving is over (2026-12-28: it waited behind the talk).
 await new Promise(r=>setTimeout(r,300));
 assert.equal(hud('.v03-place-name').textContent,'몬트하임 마을');assert.equal(hud('.v03-place').hidden,false);assert.ok(hud('.v03-place').classList.contains('is-shown'));
 // A light hello at the gate first: his reunion, then the pointer to the inn (2026-11-30).
 h.player.position={x:youth.x,z:youth.z};h.shell.update(.016);await settle();assert.equal(hud('.v03-dialogue').hidden,false,'he speaks first, nothing is pressed (2026-12-28)');
 for(let i=0;i<DIALOGUES['youth-greet'].length+DIALOGUES['jeffrey-gate'].length;i++){key('KeyE');await settle(2);}await settle();
 h.shell.update(.016);assert.equal(hud('.v03-dialogue').hidden,true);assert.equal(hud('.v03-quest-objective').textContent,'밀로나와 대화');
 assert.deepEqual(h.marks.at(-1),[{x:-3.4,z:10.6,glyph:'?'}],'then the innkeeper carries the ? on the minimap');
 h.player.position={x:-3.4,z:10.6};h.shell.update(.016);assert.equal(hud('.v03-prompt').getAttribute('aria-label'),'여관주인 · 밀로나와 이야기하기');assert.equal(hud('.v03-prompt-mark').hidden,true);assert.equal(h.document.documentElement.dataset.v03Cursor,'talk','the cursor offers a conversation');hud('.v03-prompt').dispatchEvent(new h.window.Event('click',{bubbles:true,cancelable:true}));await settle();
 // The first meeting: her reunion runs straight into the waiting quest line in one window, no menu
 // between (2026-11-30, user); the quest line does not rest by itself (2026-11-27).
 for(let i=0;i<DIALOGUES['inn-greet'].length;i++)key('Space');await settle();
 assert.equal(menuShown(h.document),false,'no menu between the hello and the quest talk');
 for(let i=0;i<DIALOGUES['inn-arrive'].length;i++)key('Space');await settle();
  assert.equal(h.log.includes('rest'),false,'talking does not rest');
  assert.equal(hud('.v03-dialogue').hidden,true,'the quest closes the conversation');
  h.shell.update(.016);key('KeyE');await settle();
  assert.equal(menuShown(h.document),true,'a new interaction offers the inn services');
  await armed();
  const restChoice=[...h.document.querySelectorAll('.v03-dialogue-choice')].find(button=>button.textContent==='숙박');
  assert.ok(restChoice);restChoice.click();await settle();
 assert.ok(h.log.includes('rest'));assert.ok(h.shell.inspect().story.tips.includes('rest'));assert.equal(hud('.v03-quest-title').textContent,'발탄');assert.equal(hud('.v03-quest-objective').textContent,'발탄과 대화');
 assert.ok(h.log.includes('gold:v03-quest-M00:30'),'M00 pays its gold reward once');assert.equal(h.log.filter(x=>x.startsWith('gold:v03-quest-M00')).length,1);
 // A later document resumes the same quest step.
 const again=harness({local:h.local,session:(()=>{const s=memory();createSaveSession({local:h.local,session:s,edition:E}).request(1,'load');return s;})()});
 again.state.mapId='village';again.shell.update(.016);await settle();again.shell.update(.016);
 assert.equal(again.document.querySelector('.v03-quest-title').textContent,'발탄');
});

test('guide track keeps a lead, waits for the player and survives a path rebuild',async()=>{
 const {createGuideTrack}=await import('../src/v03/guide-track.js'),track=createGuideTrack();
 assert.equal(track.update(.1,{x:0,z:0}),false);
 track.setPath([{x:0,z:0},{x:0,z:40}]);const player={x:0,z:0};
 for(let i=0;i<120;i++)track.update(1/60,player);
 assert.ok(Math.abs(track.position.z-5.5)<.2,'waits about five and a half metres ahead: '+track.position.z);
 player.z=10;for(let i=0;i<120;i++)track.update(1/60,player);assert.ok(Math.abs(track.position.z-15.5)<.3);
 // Rebuilding the path from the player's new position does not pull the light back.
 const before=track.position.z;track.setPath([{x:0,z:10},{x:0,z:40}]);assert.ok(Math.abs(track.position.z-before)<.01);
 player.z=38;let arrived=false;for(let i=0;i<240;i++)arrived=track.update(1/60,player,{stopShort:1.5});
 assert.equal(arrived,true);assert.ok(Math.abs(track.position.z-38.5)<.01);
 // A corner is followed along the path, not cut across.
 track.clear();track.setPath([{x:0,z:0},{x:0,z:5},{x:5,z:5}]);for(let i=0;i<300;i++)track.update(1/60,{x:0,z:4.6});
 assert.ok(Math.abs(track.position.z-5)<.01&&track.position.x>4.9);
});
test('the displayed guide leads a 14 m/s gallop through a turn and route rebuilds, then waits',ctx=>{
 const corner=24,goal={x:60,z:corner};
 for(const fps of [15,30,60]){
  const {document}=dom(),dt=1/fps,riding={active:false},player={position:{x:0,z:0}},battle={encounters:[],combatCount:0};
  let shown=null,travel=0,paths=0;
  const guide={show(x,y,z){shown={x,y,z};},hide(){shown=null;},dispose(){}};
  const world={scene:{isDisposed:false},mapId:'village',riding,terrain:{heightAt:(x,z)=>.02*x+.01*z},
   navigation:{free:()=>true,path(from,to){paths++;return from.z<corner?[{x:0,z:corner},to]:[to];}}};
  const api={world,battle,input:{setSuspended(){}},getPlayer:()=>player,getController:()=>null};
  const quest={id:'ride',title:'Ride',steps:[{id:'exit',type:'reach',map:'great-plains',text:'Exit'}]};
  const content={QUESTS:[quest],NPCS:[],ROUTES:{village:{'great-plains':goal}}};
  const story=createStory({api,doc:document,save:{journey:memory(),touch(){}},content,createGuide:()=>guide});
  ctx.after(()=>story.dispose());story.start();
  function frame(speed){
   travel+=speed*dt;player.position.z=Math.min(corner,travel);player.position.x=Math.max(0,travel-corner);
   story.update(dt,{ready:true,mapId:'village',character:'warrior-v3'});
  }
  const lead=()=>shown.x+shown.z-travel;
  for(let i=0;i<2*fps;i++)frame(0);
  for(let i=0;i<3*fps;i++)frame(3);
  // 2026-11-30: with no camera the way counts as ahead, so the light keeps its long lead.
  assert.ok(lead()>GUIDE_LEAD.far-2.2&&lead()<GUIDE_LEAD.far+1,'walking lead at '+fps+' FPS: '+lead());
  riding.active=true;const before=paths;
  for(let i=0;i<Math.round(2.4*fps);i++){
   const last=shown;frame(14);
   assert.ok(lead()>3&&lead()<GUIDE_LEAD.far+1.5,'visible lead during gallop at '+fps+' FPS: '+lead());
   assert.ok(Math.hypot(shown.x-last.x,shown.z-last.z)<20*dt,'the light jumps at a turn or route rebuild');
   assert.ok(shown.y>world.terrain.heightAt(shown.x,shown.z)+.7);
  }
  assert.ok(paths>=before+2,'the gallop crosses two navigation updates');
  for(let i=0;i<3*fps;i++)frame(0);
  assert.ok(lead()>GUIDE_LEAD.far-1.2&&lead()<GUIDE_LEAD.far+1,'the light waits within its usual lead: '+lead());
  riding.active=false;
  while(travel<goal.x+goal.z)frame(3);
  for(let i=0;i<2*fps;i++)frame(0);
  assert.ok(Math.hypot(shown.x-goal.x,shown.z-goal.z)<1,'the light waits at the quest destination');
  battle.combatCount=1;frame(0);assert.equal(shown,null);
 }
});
test('errands: a first greeting once, an errand offered after its main quest, the service event and the hand-in pay once',async()=>{
 const h=harness(),bag=new Map();let townEvent=null;
 Object.assign(h.api,{itemCount:id=>bag.get(id)??0,
  grantItem:(id,n)=>{bag.set(id,(bag.get(id)??0)+n);h.log.push(`grant:${id}:${n}`);return true;},
  spendItem:(id,n)=>{if((bag.get(id)??0)<n)return false;bag.set(id,bag.get(id)-n);h.log.push(`spend:${id}:${n}`);return true;},
  onTownEvent:fn=>{townEvent=fn;},addPotions:n=>{h.log.push('potions:'+n);return n;}});
 h.finishSplash();await h.reveal();await newGame(h);await settle(40);
 const story=h.shell.story,hud=sel=>h.document.querySelector(sel),key=code=>h.document.dispatchEvent(Object.assign(new h.window.Event('keydown',{bubbles:true,cancelable:true}),{code}));
 assert.equal(typeof townEvent,'function','the story listens to village services while it plays');
 // Up to the father's talk (M10) by events (the talks themselves are covered by the story test above).
 for(const event of [{type:'defeat',kind:'wolf'},{type:'talk',npc:'driver'},{type:'talk',npc:'driver'},{type:'reach',map:'village'},{type:'talk',npc:'youth'},{type:'talk',npc:'innkeeper'}])story.log.notify(event);
 h.state.mapId='village';h.state.character='warrior-v3';for(let i=0;i<3;i++)h.shell.update(.016);await settle();
 const talk=async(id,lines)=>{
  const member=h.shell.inspect().story.cast.find(row=>row.id===id);h.player.position={x:member.x,z:member.z};h.shell.update(.016);
  key('KeyE');await settle();const said=[];
  if(menuShown(h.document)){await armed();key('KeyE');await settle();}
  for(let i=0;i<lines;i++){said.push(hud('.v03-dialogue-text').textContent);key('KeyE');await settle(2);}
  await settle();if(menuShown(h.document)){await armed();key('Escape');await settle();}
  h.shell.update(.016);return said;
 };
 // Errand pages (2026-11-27): none and no count line until one is taken.
 const errandPage=()=>h.document.querySelector('.v03-quest-errand');
 assert.equal(errandPage(),null,'no errand before the father is seen');assert.equal(hud('.v03-quest-pager').hidden,true);
 // The first meeting with the father: his reunion, then the quest talk, in one window.
 const home=[...DIALOGUES['instructor-greet'],...DIALOGUES['instructor-call']];
 assert.deepEqual(await talk('foster-father',home.length),home.map(line=>line.text));
 assert.equal(hud('.v03-quest-title').textContent,'마을의 부탁');assert.equal(errandPage(),null,'no errand yet');
 // The minimap's mark nearest a villager (they stroll a little around their spot).
 const glyphAt=(run,id)=>{const npc=run.shell.inspect().story.cast.find(row=>row.id===id);let best=null,bestSq=9;for(const mark of run.marks.at(-1)){const sq=(mark.x-npc.x)**2+(mark.z-npc.z)**2;if(sq<bestSq){best=mark.glyph;bestSq=sq;}}return best;};
 assert.equal(glyphAt(h,'herbalist'),'+');assert.equal(glyphAt(h,'youth'),null,'Jeffrey’s errand waits for the bear');assert.equal(glyphAt(h,'chief'),'?','the main quest keeps its own mark');assert.equal(glyphAt(h,'smith'),null,'the smith’s errand waits for the bear');
 // The smith greets once (a reunion), then has his short line.
 assert.deepEqual(await talk('smith',DIALOGUES['smith-greet'].length),DIALOGUES['smith-greet'].map(line=>line.text));
 assert.deepEqual(await talk('smith',1),[DIALOGUES['smith-idle'][0].text]);
 // The herbalist greets first, then offers her errand and hands over the herbs for it.
 const offer=[...DIALOGUES['herbalist-greet'],...DIALOGUES['herbalist-errand']];
 assert.deepEqual(await talk('herbalist',offer.length),offer.map(line=>line.text));
 assert.ok(h.log.includes('grant:moon-herb:2'));assert.notEqual(errandPage(),null);assert.equal(hud('.v03-quest-pager').hidden,false);assert.equal(hud('.v03-quest-count').textContent,'선택 의뢰 1');
 assert.equal(h.shell.story.questPage,null,'taking an errand keeps the main page shown');
 assert.equal(hud('.v03-errand-title').textContent,'물약 한 병');assert.equal(hud('.v03-errand-step').textContent,'회복약 1병 조제');
 assert.equal(hud('.v03-quest-title').textContent,'마을의 부탁','the main line stays on top');
 townEvent({type:'town',action:'repair',item:'oathblade'});h.shell.update(.016);assert.equal(hud('.v03-errand-step').textContent,'회복약 1병 조제');
 townEvent({type:'town',action:'craft',item:'potion'});h.shell.update(.016);assert.equal(hud('.v03-errand-step').textContent,'제나에게 보고');
 assert.equal(glyphAt(h,'herbalist'),'!');
 assert.deepEqual(await talk('herbalist',3),DIALOGUES['herbalist-errand-done'].map(line=>line.text));
 assert.ok(h.log.includes('gold:v03-errand-S02:10'));assert.ok(h.log.includes('potions:1'));assert.equal(errandPage(),null);assert.equal(hud('.v03-quest-pager').hidden,true);
 assert.deepEqual(await talk('herbalist',1),[DIALOGUES['herbalist-idle'][0].text],'done errands are not offered again; her greeting came once');
 assert.equal(h.log.filter(row=>row.startsWith('gold:v03-errand-S02')).length,1);
 // A later document keeps the errand finished and the greetings given.
 const again=harness({local:h.local,session:(()=>{const s=memory();createSaveSession({local:h.local,session:s,edition:E}).request(1,'load');return s;})()});
 again.state.mapId='village';again.shell.update(.016);await settle();again.shell.update(.016);
 assert.equal(again.shell.story.log.quest().id,'M03');
 // Its cast and minimap marks come with the first frames on the map.
 for(let i=0;i<60&&!again.marks.at(-1)?.length;i++){again.shell.update(.016);await settle(2);}
 assert.equal(glyphAt(again,'herbalist'),null);assert.equal(glyphAt(again,'chief'),'?');
});
test('title: 새로하기 → slot (overwrite confirmed) → chapter wipes only once a chapter is chosen; 불러오기 → used slot → its chapters',async()=>{
 const {questKey}=await import('../src/v03/chapter-progress.js'),{QUESTS}=await import('../src/v03/data/chapter1.js');
 const local=memory(),session=memory(),seed=createSaveSession({local,session,edition:E,now:()=>10});
 seed.commit({title:'남겨진 방',chapter:1,character:'warrior-v3',place:'몬트하임 마을',playSeconds:90});seed.journey.setItem('moonforest-gold-v1','77');
 seed.journey.setItem(questKey(1),JSON.stringify({v:2,id:'#end',quest:QUESTS.length,step:0,count:0,done:[]}));// chapter one cleared: chapter two is open
 const h=harness({local,session,inPlace:true,reloadProgress:true,stopWorld:true});
 const q=selector=>h.document.querySelector(selector),all=selector=>[...h.document.querySelectorAll(selector)];
 const press=button=>button.dispatchEvent(new h.window.Event('click',{bubbles:true})),back=()=>press(all('.v03-panel-back').at(-1));
 const recordKept=()=>{const index=createSaveSession({local,session:memory(),edition:E}).index();return index[0].used===true;};
 h.finishSplash();await h.reveal();
 // With a record, 이어하기 comes first and names the record it continues (2026-11-26).
 assert.deepEqual(all('.v03-menu-item').slice(0,3).map(b=>b.textContent),['이어하기1장 · 남겨진 방 · 몬트하임 마을','새로하기','불러오기']);
 // 새로하기: any slot, empty or used.
 h.click('[data-action="new"]');await settle();
 assert.equal(q('.v03-panel-title').textContent,'새로하기');assert.deepEqual(all('.v03-slot').map(b=>b.disabled),[false,false,false]);
 // A used slot asks first; cancelling goes back and keeps the record.
 h.click('.v03-slot[data-slot="1"]');await settle();assert.match(q('.v03-panel-note').textContent,/1번 기록/);
 back();await settle();assert.equal(q('.v03-panel').hidden,true);assert.ok(recordKept());
 // Accepted, the chapter list is a new game's: either chapter from its first step (0.4), nothing to continue, replay or reset.
 h.click('[data-action="new"]');await settle();h.click('.v03-slot[data-slot="1"]');await settle();h.click('.v03-panel-accept');await settle();
 assert.equal(q('[data-chapter="1"]').disabled,false);assert.equal(q('[data-chapter="2"]').disabled,false);assert.equal(q('[data-chapter="1"] .v03-slot-detail').textContent,'새 모험','the old record’s clears do not carry over');
 assert.equal(q('[data-replay]'),null);assert.equal(q('[data-reset-slot]'),null);
 // Backing out of the chapter list still keeps the record.
 back();await settle();assert.equal(q('.v03-panel').hidden,true);assert.ok(recordKept());assert.equal(h.shell.screen,'title');
 // 불러오기: only used slots, then that record's chapters (its clears, replay, no start-over).
 h.click('[data-action="load"]');await settle();
 assert.equal(q('.v03-panel-title').textContent,'불러오기');assert.deepEqual(all('.v03-slot').map(b=>b.disabled),[false,true,true]);
 h.click('.v03-slot[data-slot="1"]');await settle();
 assert.equal(q('[data-chapter="2"]').disabled,false,'its own clears');assert.ok(q('[data-replay="1"]'));assert.equal(q('[data-reset-slot]'),null,'no start-over in the load path');
 back();await settle();assert.equal(h.shell.screen,'title');assert.ok(recordKept());
 // 새로하기 for real: the slot is wiped and the new game starts in place.
 h.click('[data-action="new"]');await settle();h.click('.v03-slot[data-slot="1"]');await settle();h.click('.v03-panel-accept');await settle();h.click('[data-chapter="1"]');await settle(20);
 assert.ok(h.log.includes('restartProgress'));assert.equal(h.save.slot,1);assert.equal(h.save.journey.getItem('moonforest-gold-v1'),null,'the old record is gone');
 assert.ok(['opening','play'].includes(h.shell.screen));
});
test('title: the two entries read in all five languages',async()=>{
 const {document}=dom();
 try{
  for(const id of ['ko','en','ja','vi','zh']){
   const pack=(await import(`../src/v03/locales/${id}.js`)).default;setPack(id,pack);
   const title=createTitleScreen({doc:document,wait:instant});
   const labels=[...title.element.querySelectorAll('.v03-menu-item')].map(b=>b.textContent);
   assert.deepEqual(labels.slice(0,2),[pack.ui['menu.new'],pack.ui['menu.load']],id);
   const pick=title.chooseSlot({mode:'new',index:[{slot:1,used:false},{slot:2,used:false},{slot:3,used:false}],bootSlot:1});
   assert.equal(title.element.querySelector('.v03-panel-title').textContent,pack.ui['menu.new']);title.closePanel();await pick;
   title.dispose();
  }
 }finally{setPack('ko',(await import('../src/v03/locales/ko.js')).default);}
});
test('title keeps world population, extra sounds, score prefetch and camera orbit quiet until reveal',async t=>{
 const h=harness();t.after(()=>h.shell.dispose());
 let soundsAdded=0;h.api.addSounds=()=>{soundsAdded++;};
 h.finishSplash();await settle();
 h.state.pending=2;
 h.shell.update(.016);await settle();
 h.shell.update(.016); // compose fight camera behind the veil once
 const alphaBefore=h.camera.alpha;
 for(let i=0;i<60;i++)h.shell.update(.016);
 assert.equal(h.log.includes('prepareWorld'),false,'roaming world waits until reveal');
 assert.deepEqual(h.log.filter(row=>row.startsWith('prefetch:')),[],'opening score prefetch waits until reveal');
 assert.equal(soundsAdded,0,'extra 0.3 sounds wait until reveal');
 assert.equal(h.camera.alpha,alphaBefore,'title camera stays steady while veiled');
 h.state.pending=0;await h.reveal();h.shell.update(.016);
 assert.equal(h.log.includes('prepareWorld'),true,'world priming starts after reveal');
 assert.ok(h.log.some(row=>row.startsWith('prefetch:')),'opening score prefetches after reveal');
 assert.equal(soundsAdded,1,'extra 0.3 sounds load once revealed');
 const alphaAfter=h.camera.alpha;for(let i=0;i<30;i++)h.shell.update(.016);
 assert.notEqual(h.camera.alpha,alphaAfter,'camera orbits once revealed (either way: it keeps the beast from before her, boot-attract.js)');
});

test('completed tutorial never replays on reload; mid-tutorial reload restarts at post-ambush move step with feeding wolf',async t=>{
 // Case 1: M00 already cleared (e.g. M10 Balten), standing on great-plains beside the wagon.
 {
  const local=memory(),session=memory();
  const s=createSaveSession({local,session,edition:E});
  s.commit({title:'발탄',titleKey:'M10',character:'warrior-plains'});
  s.journey.setItem('v03-story-v1',JSON.stringify({v:2,id:'M10',quest:2,step:0,count:0,done:[]}));
  s.request(1,'load');
  const h=harness({local,session});t.after(()=>h.shell.dispose());
  await settle();h.shell.update(.016);await settle();
  for(let i=0;i<5;i++)h.shell.update(.016);
  assert.equal(h.shell.screen,'play');
  assert.equal(h.shell.story.log.quest().id,'M10');
  assert.equal(h.shell.allows('attack'),true,'combat inputs stay unlocked after tutorial');
  assert.equal(h.shell.allows('dodge'),true);
  assert.equal(h.shell.allows('guard'),true);
  assert.equal(h.document.documentElement.dataset.v03Lock,undefined,'no tutorial lock attribute');
  assert.equal(h.shell.story.inspect().driver,'up','driver stays upright after tutorial');
  assert.equal(h.log.some(x=>x.startsWith('summon:')),false,'no ambush wolf resummoned after tutorial');
 }
 // Case 2: Quit mid-tutorial (M00/fight) -> reload resumes right after wagon ambush at step 0 ('이동') with wolf feeding on horse.
 {
  const local=memory(),session=memory();
  const s=createSaveSession({local,session,edition:E});
  s.commit({title:'늑대와 마차',titleKey:'M00',character:'warrior-plains'});
  s.journey.setItem('v03-story-v1',JSON.stringify({v:2,id:'M00',quest:0,step:0,count:0,done:[]}));
  s.request(1,'load');
  const h=harness({local,session});t.after(()=>h.shell.dispose());
  await settle();h.shell.update(.016);await settle(20);
  // First play frame builds the cast (driver) and places the feeding wolf; attach animator & visual overlay stubs so holdWolf() and layDriver() run in full.
  h.shell.update(.016);
  const driverVisual=h.shell.story.castVisual?.('driver');
  if(driverVisual){driverVisual.overlay=fn=>{driverVisual._overlay=fn;};driverVisual.hold=()=>{};}
  const wolf=h.battle.encounters[0];
  if(wolf){wolf.animator={durations:{Pin_Throat_Bite_R5:1,Circle_Watch_R5:1},transition(){},update(){}};}
  for(let i=0;i<5;i++)h.shell.update(.016);
  assert.equal(h.shell.screen,'play');
  assert.equal(h.shell.story.log.quest().id,'M00');
  assert.equal(h.shell.story.log.step().id,'fight');
  assert.equal(h.shell.story.sceneActive,false,'does not replay the wagon ride cutscene');
  assert.equal(h.shell.story.inspect().hint,0,'restarts at move step (index 0)');
  assert.equal(h.shell.allows('move'),true);
  assert.equal(h.shell.allows('dodge'),false,'move step locks later actions');
  assert.ok(h.log.includes(`summon:${AMBUSH.kind}:${AMBUSH.count}`),'ambush wolf is summoned behind resume cover');
  assert.ok(h.log.some(x=>x.startsWith('resetStage:')&&x!=='resetStage:spawn'),'warrior is placed at post-ambush guard spot');
  assert.equal(typeof h.battle.encounters[0]?.storyHold,'function','wolf is held feeding on the fallen horse');
  assert.equal(h.shell.story.inspect().driver,'down','driver lies thrown beside the overturned wagon');
 }
});

test('opening wagon ..zzZZ floats once slowly straight up with no sideways drift',()=>{
 const css=readFileSync(new URL('../src/v03/v03.css',import.meta.url),'utf8');
 const storySrc=readFileSync(new URL('../src/v03/story.js',import.meta.url),'utf8');
 assert.match(storySrc,/SNORES=Object\.freeze\(\[SCENE\.sleepShot\+\.35\]\),SNORE_SECONDS=2\.55/);
 assert.match(storySrc,/puffAtFace\(player,t\('scene\.snore0'\),\.16,SNORE_SECONDS,\{slow:true\}\)/);
 assert.match(css,/\.v03-puff\.is-slow\.is-on\{animation:v03-puff-slow var\(--v03-puff-seconds,2\.6s\) ease-in-out both\}/);
 assert.doesNotMatch(css,/@keyframes v03-puff-(?:up|slow)\{[^}]*\+\s*16px/,'no left-to-right drift');
});

test('village palisade gate: trying to walk past Jeffrey during M01/jeffrey automatically starts his greeting and advances to M01/inn',async t=>{
 const local=memory(),session=memory();
 const s=createSaveSession({local,session,edition:E});
 s.commit({title:'달빛 여관',titleKey:'M01',character:'warrior-v3'});
 s.journey.setItem('v03-story-v1',JSON.stringify({v:2,id:'M01',quest:QUESTS.findIndex(q=>q.id==='M01'),step:0,count:0,done:['M00']}));
 s.request(1,'load');
 const h=harness({local,session});t.after(()=>h.shell.dispose());
 h.state.mapId='village';h.state.character='warrior-v3';
 h.player.position={x:0.5,z:70};
 await settle();h.shell.update(.016);await settle(20);
 h.shell.update(.016);
 assert.equal(h.shell.story.log.quest().id,'M01');
 assert.equal(h.shell.story.log.step().id,'jeffrey');
 assert.equal(h.document.querySelector('.v03-dialogue').hidden,true,'does not fire at the far north entrance road');

 // In through the new north gate (doors at z 55.2), without pressing E: he stands inside of it since 2026-12-24 (x -2.4, z 51.5)
 // and calls to her as she comes to the doors, not once she has passed him (user 2026-12-28).
 const jeffrey=NPCS.find(npc=>npc.id==='youth'&&npc.map==='village');let called=NaN;
 for(let z=58;z>46&&Number.isNaN(called);z-=.25){h.player.position={x:1.2,z};h.shell.update(.016);await settle(2);if(!h.document.querySelector('.v03-dialogue').hidden)called=z;}
 assert.ok(called<=55.4&&called>jeffrey.z+2,'Jeffrey calls out by himself to who comes in, well before she is beside him: '+called);

 const key=code=>h.document.dispatchEvent(Object.assign(new h.window.Event('keydown',{bubbles:true,cancelable:true}),{code}));
 for(let i=0;i<DIALOGUES['youth-greet'].length+DIALOGUES['jeffrey-gate'].length;i++){key('KeyE');await settle(2);}await settle();
 h.shell.update(.016);
 assert.equal(h.document.querySelector('.v03-dialogue').hidden,true);
 assert.equal(h.shell.story.log.step().id,'inn','dialogue completes M01/jeffrey and advances to Milona');

 // Walking back through the gate after M01/jeffrey no longer auto-triggers
 h.player.position={x:1.2,z:53.0};
 h.shell.update(.016);await settle(2);
 assert.equal(h.document.querySelector('.v03-dialogue').hidden,true);
});

// Whoever has told chapter 1 finds Joachim and Elena on the title: the heroine is not dressed for it (rika-new/later.js, 2026-12-30), but always before a game in which she is seen, and behind something that covers her.
test('the heroine is dressed behind the dream, the picture of a record or the way back to the title, and the title of the two says that she is not needed',async()=>{
 const {tellEarlierChapters}=await import('../src/v03/chapter-trial.js'),{openNewGame}=await import('../src/v03/chapter-progress.js'),slowly=ms=>ms>=60000?new Promise(()=>{}):Promise.resolve(); // (needHero waits a minute at most)
 const records=(told=true)=>{const local=memory(),session=memory(),seed=createSaveSession({local,session,edition:E,now:()=>50});seed.commit({chapter:2,character:'warrior-plains',title:'x'});if(told)tellEarlierChapters(seed.journey,2);else openNewGame(seed.journey,2);return {local,session,seed};};
 const nobody=harness();assert.equal(nobody.shell.heroAway,false,'a first visit shows her');
 // The start is over (main.js startEnded: the rest of the map and the next screens' files come then) when the menu AND actors reveal together — never over a black curtain.
 const over=h=>{const at=[];h.api.startEnded=()=>at.push([h.shell.screen,h.shell.worldUnseen]);return at;},first=over(nobody);nobody.finishSplash();await nobody.reveal();assert.deepEqual(first,[['title',false]]);
 {const {local,session}=records(),h=harness({local,session,wait:ms=>ms>=6000?new Promise(()=>{}):Promise.resolve()}),at=over(h);let come;h.shell.party.prepare=()=>new Promise(go=>{come=go;});h.finishSplash();await settle();for(let i=0;i<15;i++){h.shell.update(.016);await settle(2);}assert.equal(h.document.querySelector('.v03-title').classList.contains('scene-ready'),false,'menu stays hidden behind loading veil while pair is loading');assert.equal(h.document.querySelector('.v03-title').classList.contains('is-curtained'),false,'never shows menu over black curtain');assert.equal(h.shell.worldUnseen,true,'world draw throttled behind loading veil while pair loads');assert.deepEqual(at,[]);for(let i=0;i<3;i++){come?.();await settle(6);}await h.reveal();assert.equal(h.document.querySelector('.v03-title').classList.contains('scene-ready'),true);assert.equal(h.document.querySelector('.v03-title').classList.contains('is-curtained'),false);assert.deepEqual(at[0],['title',false]);}
 // dressHero as main.js has it: there until she is dressed, the same for all who ask. seen: whether anything covered the picture when she was ready.
 const undressed=h=>{const at={asked:[],covered:[],trips:0};let job=null,done=true;at.again=()=>{at.asked.length=at.covered.length=0;job=null;done=false;at.trips=h.log.filter(l=>l.startsWith('travel:')).length;};at.again();
  h.api.dressHero=()=>{if(done)return undefined;at.asked.push(h.shell.screen);return job??=(async()=>{await settle(3);const layer=h.document.querySelector('.v03-opening');at.covered.push(!layer.hidden&&!layer.classList.contains('is-releasing'));at.travelled=h.log.filter(l=>l.startsWith('travel:')).length-at.trips;done=true;})();};return at;};
 const title=async({told=true,second=null}={})=>{const {local,session,seed}=records(told);if(second){seed.bindTo(1);seed.restartIn(2);seed.commit({chapter:1,title:'x',...second});seed.bindTo(1);}
  const h=harness({local,session,wait:slowly,inPlace:true,stopWorld:true,reloadProgress:true}),at=undressed(h);assert.equal(h.shell.heroAway,told,'behind the logo');h.finishSplash();await h.reveal();await settle(40);return {h,at};};
 // (no models here: the two cannot come, and the title falls back on her)
 const a=await title();assert.equal(a.at.asked[0],'title');a.at.again();
 await newGame(a.h,3);await settle(80);assert.equal(a.h.shell.screen,'play');assert.equal(a.at.asked[0],'opening','while the dream is told');assert.deepEqual(a.at.covered,[true]);assert.equal(a.h.shell.heroAway,false,'who plays is seen');
 // Back to the title and on with the record of chapter 1: play waits for her under its picture.
 assert.equal(await a.h.shell.returnToTitle(),true);await settle(20);a.at.again();await loadGame(a.h,3);await settle(60);assert.equal(a.h.shell.screen,'play');assert.equal(a.at.asked[0],'play');assert.deepEqual(a.at.covered,[true]);
 // A record of chapter 1 on another map: a trip keeps her as she is, so she is dressed before it.
 const b=await title({second:{character:'warrior-v3',place:'숲의 경계 마을',placeKey:'warrior-v3'}});b.at.again();await loadGame(b.h,2);await settle(60);
 assert.equal(b.h.state.character,'warrior-v3');assert.deepEqual(b.at.covered,[true]);assert.equal(b.at.travelled,0,'dressed before the trip');
 // A game begun in chapter 2 has told nothing: the title it comes back to is hers. The page had gone straight into the record, where nobody saw her.
 const {local,session,seed}=records(false);seed.request(1,'load');const c=harness({local,session,wait:slowly,inPlace:true,stopWorld:true,reloadProgress:true}),at=undressed(c);assert.equal(c.shell.heroAway,true,'straight into chapter 2');
 c.finishSplash();for(let i=0;i<6;i++){await settle(20);c.shell.update(.016);}assert.equal(c.shell.screen,'play');assert.equal(c.shell.heroAway,true,'the two are played');assert.deepEqual(at.asked,[],'nobody asked for her');
 assert.equal(await c.shell.returnToTitle(),true);assert.deepEqual(at.covered,[true]);assert.equal(c.shell.screen,'title');assert.equal(c.shell.heroAway,false);
 // Of chapter 1 a page that goes straight into the record shows her, and so does one that begins anew.
 const straight=(chapter,mode)=>{const {local,session}=chapter===2?records():{local:memory(),session:memory()},s=createSaveSession({local,session,edition:E});if(chapter===1)s.commit({chapter:1,character:'warrior-plains',title:'x'});s.request(1,mode);return harness({local,session}).shell.heroAway;};
 assert.equal(straight(2,'load'),true);assert.equal(straight(1,'load'),false);assert.equal(straight(2,'new'),false);
});
test('the menu follows the logo at once where the world has stood quiet behind it; what is still coming when the logo goes is waited for (2026-12-30)',async()=>{
 const pictures=async pending=>{const h=harness(),stands=()=>h.document.querySelector('.v03-title').classList.contains('scene-ready');h.state.pending=pending;for(let i=0;i<20;i++)h.shell.update(.016);h.finishSplash();await settle();h.state.pending=0;assert.equal(stands(),false);let n=0;while(!stands()&&n<60){h.shell.update(.016);n++;}h.shell.dispose();return n;};
 assert.ok(await pictures(0)<=2);const n=await pictures(1);assert.ok(n>=9&&n<=13,n+' pictures of a sixtieth');
});
