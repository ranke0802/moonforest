// Allocation audit (2026-12-02): per-frame objects that are now reused must give the same results as
// the code they replaced. Each check compares with the old expression or a copy of the old function.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {NullEngine,Scene} from '@babylonjs/core';
import {createVitality,createVitalBar,VITALITY} from '../src/v03/vitality.js';
import {createVitalityHud} from '../src/v03/vitality-hud.js';
import {ridingLabels} from '../src/v03/riding-locale.js';
import {setPack,tr,t} from '../src/v03/i18n.js';
import {createTownEconomy} from '../src/v03/town-economy.js';
import {TOWN_ITEMS} from '../src/v03/town-items.js';
import {GoldLoot} from '../src/gold-loot.js';
import {createCastVisuals} from '../src/v03/cast-models.js';
import {createStory} from '../src/v03/story.js';
import {QUESTS,NPCS,DIALOGUES,ERRANDS,ROUTES} from '../src/v03/data/chapter1.js';
import ko from '../src/v03/locales/ko.js';
import en from '../src/v03/locales/en.js';
import ja from '../src/v03/locales/ja.js';
import vi from '../src/v03/locales/vi.js';
import zh from '../src/v03/locales/zh.js';

const memory=()=>{const values=new Map();return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};};

test('vitality: view() rewrites one object with the same fractions; bar text is the old scaleX string',()=>{
 const life=createVitality(VITALITY.foe);life.step(0,500,500);life.step(1/60,320,500);
 const a=life.view(),copy={...a};
 assert.equal(life.view(),a,'one object per vitality');
 const max=500,hp=320,top=Math.min(max,hp+life.recoverable);
 assert.deepEqual(copy,{hp:hp/max,recoverable:top/max,trail:Math.max(top,Math.min(max,500))/max});
 const {document}=parseHTML('<main></main>'),bar=createVitalBar(document),[trail,recover,fill]=bar.element.children;
 for(const value of [0,1,.5,.3333,-0,-0.0004,1.2,-.25,.9996,.12345,NaN]){
  bar.draw({hp:value,recoverable:value,trail:value});
  const old=`scaleX(${Math.round(value*1000)/1000})`;
  for(const node of [fill,recover,trail])if(!Number.isNaN(value))assert.equal(node.style.transform,old,String(value));
 }
});

test('vitality hud: healing back writes whole points into the real hp as before',()=>{
 const {document}=parseHTML('<div id="player-hud"></div>');
 const foe={active:true,brain:{hp:500,maxHp:500}},battle={combat:{hp:1000,maxHp:1000},encounters:[foe]};
 const hud=createVitalityHud({doc:document,battle});hud.update(1/60);
 battle.combat.hp=600;foe.brain.hp=300;hud.update(1/60);
 for(let i=0;i<600;i++)hud.update(1/60);
 assert.ok(Number.isInteger(battle.combat.hp)&&Number.isInteger(foe.brain.hp));
 assert.equal(battle.combat.hp,760,'40% of the 400 lost comes back');
 assert.equal(foe.brain.hp,360,'30% of the 200 lost comes back');
});

test('riding labels: the cached pointer query stays live and follows a replaced matchMedia',()=>{
 const list={matches:false},view={matchMedia:()=>list},doc={defaultView:view,documentElement:{dataset:{lang:'en'}}};
 const keys=ridingLabels(doc);
 list.matches=true;const touch=ridingLabels(doc);
 assert.notEqual(keys,touch);assert.equal(touch,ridingLabels({defaultView:{matchMedia:()=>({matches:true})},documentElement:{dataset:{lang:'en'}}}));
 view.matchMedia=()=>({matches:false});
 assert.equal(ridingLabels(doc),keys,'a new matchMedia is asked again');
 assert.equal(ridingLabels(doc,{touch:true}),touch);
 assert.equal(ridingLabels({defaultView:null,documentElement:{lang:'ko'}}),ridingLabels({documentElement:{lang:'ko'}}));
});

test('tr(): the same text as the old pattern loop in every language',()=>{
 // The function before 2026-12-02, kept here as the reference.
 const old=(pack,text)=>{
  if(typeof text!=='string'||!text)return text;
  const table=pack.legacy??{};
  if(table[text]!==undefined)return table[text];
  const trimmed=text.trim();
  if(trimmed!==text&&table[trimmed]!==undefined)return text.replace(trimmed,table[trimmed]);
  for(const [pattern,out] of pack.legacyPatterns??[])if(pattern.test(text))return text.replace(pattern,out);
  return text;
 };
 const samples=['대기','검·방패 장착 · 검술 3종 / 방패 밀치기','검 공격','  검 공격 ','60 FPS · 기본','기본 · 80%','화면 준비하는 중 (3/9)','불러오는 중 (1.5/20.2MB)','불러오는 중 마을','회복 2/4','회복 물약, 남은 횟수 3회, 회복 중','toString','',null,'없는 문장'];
 for(const [id,pack] of [['en',en],['ja',ja],['vi',vi],['zh',zh]]){
  setPack(id,pack);
  for(const text of samples)assert.equal(tr(text),old(pack,text),id+' '+text);
  assert.equal(t('prompt.talkIdle',{name:'X'}),typeof pack.ui['prompt.talkIdle']==='function'?pack.ui['prompt.talkIdle']({name:'X'}):pack.ui['prompt.talkIdle'].replace('{name}','X'));
 }
 setPack('ko',ko);
 for(const text of samples)assert.equal(tr(text),text);
});

test('economy defense: shield then armor, as the old slot loop',()=>{
 const economy=createTownEconomy(new GoldLoot({storage:memory()})),state=economy.state;
 const old=()=>{let total=state.progression.skills.guardTraining;for(const slot of ['shield','armor']){const id=state.equipped[slot],w=state.condition[id];if(w?.hp)total+=TOWN_ITEMS[id].defense+w.bonus;}return total;};
 assert.equal(economy.defense,old());
 const shield=state.equipped.shield,armor=state.equipped.armor;
 for(const [s,a] of [[shield,armor],[null,armor],[shield,null],[null,null]]){
  state.equipped.shield=s;state.equipped.armor=a;
  if(s&&state.condition[s])state.condition[s].bonus=2;
  assert.equal(economy.defense,old(),s+' '+a);
  if(s&&state.condition[s]){const hp=state.condition[s].hp;state.condition[s].hp=0;assert.equal(economy.defense,old(),'broken shield');state.condition[s].hp=hp;}
 }
});

test('cast actor: position is one object per actor that follows the pose; a stroll stops for the player',async t=>{
 // The bare scene of this test carries her earlier model (?residents=old); the new head is loaded from its own file.
 globalThis.moonforestResidentHeads=false;t.after(()=>{delete globalThis.moonforestResidentHeads;});
 const observers=[];let clock=0;
 const scene={isDisposed:false,onBeforeRenderObservable:{add(fn){observers.push(fn);return fn;},remove(fn){observers.splice(observers.indexOf(fn),1);}}};
 const records=new Map(),samples=[];
 const npc={async add(assetId,{instanceId}){
  const root={position:{x:0,y:0,z:0,copyFromFloats(x,y,z){this.x=x;this.y=y;this.z=z;}},rotationQuaternion:{y:0,w:1,copyFromFloats(x,y,z,w){this.y=y;this.w=w;}},computeWorldMatrix(){}};
  records.set(instanceId,{ready:true,entry:{geometry:{clipDurations:{Idle_Stand:9,Casual_Walk:4.2,Talk_with_Hands_Open:4,Stand_and_Chat:5,Agree_Gesture:13,Listening_Gesture:9}}},
   sampler:{sample(list){samples.push(list.map(row=>`${row.clipId}@${row.weight.toFixed(3)}`).join('+'));}},encounter:{actor:root,asset:{transformNodes:[]}}});
 },get:id=>records.get(id),remove(){},setTransform(){}};
 const visuals=createCastVisuals({getWorld:()=>({scene}),loadRuntime:()=>npc,now:()=>clock});
 const step=(seconds,dt=.05)=>{for(let s=0;s<seconds;s+=dt){clock+=dt*1000;for(const fn of observers.slice())fn();}};
 const v=visuals(scene,'elder',{id:'elder'});
 v.place(0,0,0,0);for(let i=0;i<3;i++)await new Promise(resolve=>setTimeout(resolve,0));
 const at=v.position;assert.equal(v.position,at,'one object per actor');assert.deepEqual({...at},{x:0,z:0});
 v.place(3,0,-2,0);assert.deepEqual({...v.position},{x:3,z:-2});
 const player={x:5,y:0,z:-2};
 v.roam({radius:2,free:()=>true,heightAt:()=>0,player:()=>player});
 step(20);const a={...v.position};step(5);const b={...v.position};
 assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<1e-6,'stands still while the player is near');
 v.gesture('Agree_Gesture');step(.4);
 assert.ok(samples.some(row=>row.includes('+')),'a fade samples two clips');
 assert.ok(samples.every(row=>/^(\w+@\d\.\d{3})(\+\w+@\d\.\d{3})?$/.test(row)));
 v.dispose();
});

test('story: the talk prompt is rebuilt when the person or the language changes, and comes back after another prompt',()=>{
 const engine=new NullEngine(),bscene=new Scene(engine);
 try{
  setPack('ko',ko);
  const {document}=parseHTML('<html><body><main id="app"></main></body></html>'),journey=memory();
  journey.setItem('v03-story-v1',JSON.stringify({v:2,id:'M01',quest:QUESTS.findIndex(row=>row.id==='M01'),step:0,count:0,done:[]}));
  const player={position:{x:4.0,z:-1.5}},shown=[];
  const world={scene:bscene,mapId:'village',terrain:{heightAt:()=>0},navigation:{free:()=>true,path:(a,b)=>[{x:b.x,z:b.z}]}};
  const api={world,battle:{encounters:[],combatCount:0},input:{setSuspended(){}},getPlayer:()=>player,getController:()=>null,creditGold:(_s,n)=>n,addPotions:n=>n,toast(){},itemCount:()=>0};
  const story=createStory({api,doc:document,save:{journey,touch:()=>true},content:{QUESTS,NPCS,DIALOGUES,ERRANDS,ROUTES},
   createVisual:()=>({place(x,y,z){this.position={x,y,z};},dispose(){}}),createGuide:()=>({show(x,y,z){shown.push(x,z);},hide(){},dispose(){}})});
  story.start();
  const frame=(n=2)=>{for(let i=0;i<n;i++)story.update(1/60,{ready:true,mapId:'village',character:'warrior-v3'});};
  const prompt=()=>{const node=document.querySelector('.v03-prompt');return node.hidden?null:node.querySelector('.v03-prompt-name').textContent+'|'+node.querySelector('.v03-prompt-action').textContent+'|'+node.getAttribute('aria-label');};
  frame(4);
  const elder=NPCS.find(npc=>npc.id==='elder');
  // Shown by her name (할리파, 2026-12-08): ko.story.speakers maps the speaker key.
  const koName=ko.story?.speakers?.[elder.name]??elder.name;assert.equal(prompt(),`${koName}|${t('prompt.actionIdle')}|${t('prompt.talkIdle',{name:koName})}`);
  assert.equal(story.inspect().guide,'npc:youth','the light leads to Jeffrey');
  setPack('en',en);frame();
  assert.equal(prompt(),`${en.story?.speakers?.[elder.name]??elder.name}|${t('prompt.actionIdle')}|${t('prompt.talkIdle',{name:en.story?.speakers?.[elder.name]??elder.name})}`,'a new language rebuilds it');
  setPack('ko',ko);
  player.position.x=40;frame();assert.equal(prompt(),null,'out of reach');
  player.position.x=4.0;frame();assert.match(prompt(),new RegExp('^'+koName+'\\|'),'back in reach');
  const smith=NPCS.find(npc=>npc.id==='smith');player.position.x=smith.x+.3;player.position.z=smith.z;frame();
  assert.match(prompt(),new RegExp('^'+(ko.story?.speakers?.[smith.name]??smith.name)+'\\|'),'another person');
  story.dispose?.();
 }finally{setPack('ko',ko);bscene.dispose();engine.dispose();}
});
