import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {FreeCamera,NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {ADAPTIVE_LEVELS} from '../src/adaptive-performance.js';
import {useLanguage} from '../src/v03/i18n.js';
import {createRewardHud} from '../src/v03/reward-hud.js';
import {createRewardCelebration} from '../src/v03/reward-celebration.js';
import {createQuestPager} from '../src/v03/quest-pages.js';
import {WolfV02Brain} from '../src/wolf-v02-spec.js';
import {RegularBoarBrain} from '../src/regular-boar-brain.js';
import {regularWolfBalance} from '../src/regular-wolf-spec.js';
import {PlayerCombat} from '../src/player-combat.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {CHAPTER_MONSTER_MODELS} from '../src/v03/chapter-monster-models.js';
import {createChapterEnemyFactory} from '../src/v03/chapter-enemy-encounter.js';
import {acquireFoeWeapon,mountEnemyWeapon} from '../src/v03/foe-weapons.js';
import {createStory} from '../src/v03/story.js';
import {NPCS} from '../src/v03/data/chapter1.js';
import {VillageNavigation} from '../src/village-navigation.js';
import {warmMapNavigation,warmMapNavigationAsync,inspectMapNavigationCache} from '../src/map-navigation-cache.js';
import {linksOf} from '../src/navigation.js';

test('prologue reveal keyframes never expose top black gap and 0.3 diagnostics stays clear of quest card',()=>{
 const css=readFileSync(new URL('../src/v03/v03.css',import.meta.url),'utf8');
 for(const name of ['v03-reveal','v03-apple-reveal']){
  const m=css.match(new RegExp(`@keyframes ${name}\\{[^\\n]*100%\\{(?:opacity:1;)?transform:scale\\(([0-9.]+)\\) translate\\(0,([0-9.]+)%\\)\\}`));
  assert.ok(m,name+' end keyframe exists');
  const scale=Number(m[1]),ty=Number(m[2]);
  // With object-fit:cover + height:104%, top reserve is (scale*1.04 - 1)*50%; downward shift is ty*scale%.
  const topReserve=(scale*1.04-1)*50,shift=ty*scale;
  assert.ok(topReserve>shift+0.5,`${name}: topReserve ${topReserve.toFixed(2)}% must exceed shift ${shift.toFixed(2)}%`);
 }
 assert.match(css,/html\[data-edition="moonforest-0\.4"\] #app > #frame-diagnostics\{[^}]*bottom:/);
});

test('adaptive Lv 1-4 preserve mid/small object shadows and shadow distance covers 18m',()=>{
 for(let lv=1;lv<=4;lv++){
  assert.equal(ADAPTIVE_LEVELS[lv].shadowMajorOnly,false,`Lv ${lv} must not drop non-major object shadows`);
  assert.ok(ADAPTIVE_LEVELS[lv].shadowLimit===null||ADAPTIVE_LEVELS[lv].shadowLimit>=24,`Lv ${lv} shadowLimit should stay unlimited or >= 24`);
 }
 const policy=readFileSync(new URL('../src/village-shadow-policy.js',import.meta.url),'utf8');
 assert.match(policy,/distance<18\+\(retained\?2:0\)/);
 assert.match(policy,/const reach=important\?range:18,band=important\?8:5/);
});

test('special quest uses crimson accept/clear banners, 5 locales, and special quest pager count',async()=>{
 for(const lang of ['ko','en','ja','vi','zh']){
  const {default:pack}=await import(`../src/v03/locales/${lang}.js`);
  for(const key of ['special.kicker','special.accept','special.clear','special.accepted','hud.special','hud.specialCount']){
   assert.equal(typeof pack.ui[key],'string',`${lang} missing ${key}`);
  }
  assert.ok(pack.ui['hud.specialCount'].includes('{n}'),`${lang} hud.specialCount needs {n}`);
 }
 await useLanguage('ko');
 const {document}=parseHTML('<html><body><main></main></body></html>');
 const mount=document.querySelector('main');
 const hud=createRewardHud({doc:document,mount,icon:doc=>doc.createElement('i')});
 assert.equal(hud.showSpecial({kind:'accept',title:'우두머리 늑대',subtitle:'대평원의 우두머리 늑대 처치'}),true);
 assert.equal(hud.boss.dataset.tone,'crimson');
 assert.equal(hud.bossBand.dataset.tone,'crimson');
 assert.equal(hud.boss.querySelector('.v03-boss-title').textContent,'특수 퀘스트 수령');
 assert.equal(hud.boss.querySelector('.v03-boss-slots').hidden,true);
 assert.equal(hud.showSpecial({kind:'done',title:'우두머리 늑대',xp:220,gold:200,items:{'alpha-wolf-fang':1}}),true);
 assert.equal(hud.boss.dataset.tone,'crimson');
 assert.equal(hud.boss.querySelector('.v03-boss-title').textContent,'특수 퀘스트 완료');
 assert.equal(hud.boss.querySelector('.v03-boss-slots').hidden,false);
 assert.equal(hud.slots.filter(s=>!s.li.hidden).length,3);
 assert.equal(hud.showBoss({boss:'elena',xp:300,gold:300}),true);
 assert.equal(hud.boss.dataset.tone,undefined,'boss clear resets crimson tone');
 hud.dispose();

 const cues=[];
 const cel=createRewardCelebration({doc:document,mount,playCue:c=>cues.push(c),createFx:()=>null});
 assert.equal(cel.reward({special:{kind:'accept',title:'우두머리 늑대',subtitle:'대평원의 우두머리 늑대 처치'}}),true);
 cel.update(.1,{scene:null,player:null,mapId:'village',allowed:()=>true});
 assert.equal(cel.inspect().special!==null,true);
 assert.deepEqual(cues,[],'accept banner does not misfire boss:clear cue');
 cel.update(4.0,{scene:null,player:null,mapId:'village',allowed:()=>true});
 assert.equal(cel.inspect().special,null);
 assert.equal(cel.reward({special:{kind:'done',title:'우두머리 늑대'},xp:220,gold:200}),true);
 cel.update(.1,{scene:null,player:null,mapId:'village',allowed:()=>true});
 assert.equal(cel.inspect().special!==null,true);
 assert.deepEqual(cues,['boss:clear'],'clear banner plays victory cue');
 cel.dispose();

 const host=document.createElement('section'),mainPage=document.createElement('div');
 mount.append(host);
 const pager=createQuestPager({doc:document,host,mainPage});
 pager.set([{id:'M06',title:'우두머리 늑대',step:'대평원의 우두머리 늑대 처치',special:true}],null);
 const countNode=host.querySelector('.v03-quest-count');
 assert.equal(countNode.textContent,'특수 퀘스트 1');
 assert.equal(countNode.classList.contains('is-special-count'),true);
 pager.set([{id:'S01',title:'발자국',step:'확인',special:false},{id:'M06',title:'우두머리 늑대',step:'처치',special:true}],null);
 assert.equal(countNode.textContent,'선택 의뢰 1 · 특수 퀘스트 1');
 pager.set([{id:'S01',title:'발자국',step:'확인',special:false}],null);
 assert.equal(countNode.textContent,'선택 의뢰 1');
 assert.equal(countNode.classList.contains('is-special-count'),false);
 pager.dispose();
});

test('opening ambush uses planted stand stance for waiting wolf and hides upright hero inside tipped wagon',()=>{
 const src=readFileSync(new URL('../src/v03/story.js',import.meta.url),'utf8');
 assert.match(src,/if\(!\(v>\.05\)\)\{scene\.wolfGait='stand';scene\.wolfRate=1;return;\}/);
 assert.match(src,/scene\.wolfSpeed=0;scene\.wolfGait='stand';/);
 assert.match(src,/showPlayer\(scene\.rolled&&now>=SCENE\.rollAt\+\.05\);/);
});

test('territory-engaged wolf and boar never fall back to Rest_Lie inside expanded R6 combat radius (>28m)',()=>{
 const durations={Rest_Lie_R5:4,Alert_Lie_R5:1.8,Rise_From_Lie_R5:1.2,Circle_Watch_R5:3,Wolf_Walk_R5:1,Wolf_Run_R5:.6,Run_Dodge_Lunge_R5:2,Pin_Throat_Bite_R5:2,Hit_Cower_R5:.8,Knockback_Brace_R5:.9,Knockdown_Fall_R5:1.2,Get_Up_R5:1.2,Orbit_Left_R5:.9,Orbit_Right_R5:.9};
 const wolf=new WolfV02Brain(durations,regularWolfBalance('gray-wolf'),()=>.5);
 wolf.territoryEngaged=true;wolf.beginStalk();wolf.boutObserved=true;wolf.flankRemaining=0;wolf.behavior='position';
 for(let i=0;i<20;i++)wolf.update(1/30,30.5,true);
 assert.notEqual(wolf.behavior,'rest');
 assert.equal(wolf.mode,'move');
 assert.equal(wolf.state,'Wolf_Run_R5');

 const boar=new RegularBoarBrain(durations,regularWolfBalance('boar'),()=>.5);
 boar.territoryEngaged=true;boar.boarObserving=false;boar.boutObserved=true;boar.behavior='position';
 boar.update(1/30,30.5,true);
 assert.notEqual(boar.behavior,'rest');
});

async function readRig(scene,url){
 const raw=await fs.readFile(url),jsonLength=raw.readUInt32LE(12),doc=JSON.parse(raw.subarray(20,20+jsonLength));
 delete doc.textures;delete doc.images;delete doc.extensionsUsed;delete doc.extensionsRequired;
 for(const mat of doc.materials??[])if(mat.pbrMetallicRoughness)delete mat.pbrMetallicRoughness.baseColorTexture;
 const json=Buffer.from(JSON.stringify(doc)),padded=Math.ceil(json.length/4)*4;
 const bytes=Buffer.alloc(20+padded+raw.length-20-jsonLength,32);
 raw.copy(bytes,0,0,20);bytes.writeUInt32LE(bytes.length,8);bytes.writeUInt32LE(padded,12);
 json.copy(bytes,20);raw.copy(bytes,20+padded,20+jsonLength);
 return readBinaryMapContainer(scene,new Uint8Array(bytes),new URL('.',url).href,{fileName:url.pathname.split('/').pop()});
}

test('chapter enemies preserve post-animation watch gaze beyond 4m and enter combat stance promptly inside combatRadius',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 scene.useRightHandedSystem=true;
 caveFogFallback(scene).getInternalTexture().isReady=true;
 scene.activeCamera=new FreeCamera('c',new Vector3(0,2,5),scene);
 const player=new TransformNode('p',scene);
 const world={scene,mapId:'monster-forest',shadows:{addShadowCaster(){},removeShadowCaster(){}}};
 const battle={combat:new PlayerCombat(),encounters:[],bossChanged(){}};battle.combat.reset();
 const factory=createChapterEnemyFactory({world,battle,incremental:false,loadModel:readRig,mountWeapon:(s,o,k)=>mountEnemyWeapon(s,o,k,(sc,id)=>acquireFoeWeapon(sc,id,readRig))});
 t.after(()=>{factory.dispose();scene.dispose();engine.dispose();});
 player.position.set(20,0,0);
 const h=await factory.create({kind:'goblin-warrior',id:'gaze-1',x:0,z:0,yaw:0,player,home:{x:0,z:0,radius:13,combatRadius:7.2}});
 const e=h.encounter,head=e.nodes.Head,idle={state:'idle',actionId:null};
 for(let i=0;i<5;i++){e.update(1/30,player);e.poseAndContacts(player,idle,null,null);scene.render();}
 head.computeWorldMatrix(true);
 const ambientQ=head.absoluteRotationQuaternion.clone();
 // Watch ring at 9.2m (>4m broad-phase skip threshold)
 player.position.set(9,0,2);
 for(let i=0;i<30;i++){
  e.update(1/30,player);
  // Simulate Babylon late-animation overwrite before onAfterAnimationsObservable poseAndContacts
  head.rotationQuaternion.copyFrom(e.watchGaze.headOrig);
  e.poseAndContacts(player,idle,null,null);
  scene.render();
 }
 assert.equal(e.territoryState.phase,'watch');
 head.computeWorldMatrix(true);
 const watchQ=head.absoluteRotationQuaternion.clone();
 const deg=2*Math.acos(Math.min(1,Math.abs(Quaternion.Dot(ambientQ,watchQ))))*180/Math.PI;
 assert.ok(deg>20,`expected watch head turn >20 deg even after animation overwrite, got ${deg.toFixed(1)}`);
 // Enter combatRadius and verify prompt engagement & pursuit/attack stance
 player.position.set(4,0,3);
 for(let i=0;i<40;i++){e.update(1/30,player);e.poseAndContacts(player,idle,null,null);scene.render();}
 assert.equal(e.engaged,true);
 assert.equal(e.territoryState.phase,'combat');
 assert.ok(e.brain.mode==='move'||e.brain.mode==='attack',`expected combat mode move/attack, got ${e.brain.mode}`);
 h.dispose();
});

test('Halifa vs Valtan: facing preference picks the NPC in front over a slightly closer NPC behind, and elder roam avoids crowding',()=>{
 const elderSpec=NPCS.find(n=>n.id==='elder');
 assert.ok(elderSpec&&elderSpec.roam<=1.5,'elder roam stays compact near home');
 const {document}=parseHTML('<!doctype html><html lang="ko"><body><main id="app"><div id="v03-play"></div></main></body></html>');
 const mem=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
 const save={journey:mem(),slot:1,meta:()=>({}),commit(){},touch(){}};
 const player={position:new Vector3(5.0,0,-2.0),rotation:{y:0}};
 const firstPerson={active:false,heading:()=>0};
 const world={mapId:'village',scene:{},firstPerson,navigation:{free:()=>true},terrain:{heightAt:()=>0}};
 let freeChecks=new Map();
 const createVisual=(_scene,visual,{id})=>{
  const pos={x:0,z:0};
  return {root:null,settled:Promise.resolve(),get position(){return pos;},place(x,_y,z){pos.x=x;pos.z=z;},roam(opts){if(opts?.free)freeChecks.set(id,opts.free);},talk(){},dispose(){}};
 };
 const content={
  NPCS:[
   {id:'foster-father',name:'양아버지',visual:'sword-instructor',map:'village',x:6.3,z:-1.2,yaw:-1.38,roam:false,idle:'i',greet:'g'},
   {id:'elder',name:'할머니',visual:'elder',map:'village',x:4.2,z:-2.6,yaw:-1.9,roam:1.4,idle:'i',greet:'g'},
  ],
  QUESTS:[],ERRANDS:[],DIALOGUES:{i:[],g:[]},
 };
 const api={world,battle:{combatCount:0,encounters:[]},input:{setSuspended(){}},getPlayer:()=>player,getController:()=>null,forwardYaw:()=>0,resetStage(){},travel(){}};
 const story=createStory({api,doc:document,save,content,createVisual,createGuide:null,createMarkers:null});
 try{
  story.start();
  story.arrive('village');
  // Stand between Halifa (4.2, -2.6) and Valtan (6.3, -1.2), slightly closer to Valtan (1.17m) than Halifa (1.36m).
  player.position.set(5.35,0,-1.9);
  const towardHalifa=Math.atan2(4.2-5.35,-2.6-(-1.9));
  const towardValtan=Math.atan2(6.3-5.35,-1.2-(-1.9));
  // 1. Third-person facing Halifa -> selects Halifa despite Valtan being slightly closer behind.
  player.rotation.y=towardHalifa;
  story.update(1/30,{mapId:'village',ready:true});
  assert.equal(story.inspect().near,'elder','3P facing Halifa picks Halifa');
  // 2. Third-person facing Valtan -> selects Valtan.
  player.rotation.y=towardValtan;
  story.update(1/30,{mapId:'village',ready:true});
  assert.equal(story.inspect().near,'foster-father','3P facing Valtan picks Valtan');
  // 3. First-person camera looking at Halifa (even if body yaw points elsewhere) -> selects Halifa.
  firstPerson.active=true;firstPerson.heading=()=>towardHalifa;player.rotation.y=towardValtan;
  story.update(1/30,{mapId:'village',ready:true});
  assert.equal(story.inspect().near,'elder','1P camera looking at Halifa picks Halifa');
  // 4. Elder roam free() rejects points within 2m of Valtan.
  const elderFree=freeChecks.get('elder');
  assert.ok(typeof elderFree==='function');
  assert.equal(elderFree(6.0,-1.3),false,'elder roam refuses crowding Valtan');
  assert.equal(elderFree(3.6,-3.0),true,'elder roam allows open spot away from Valtan');
 }finally{story.dispose();}
});

test('warmMapNavigationAsync builds byte-identical route grids and caches cleanly when Worker is unavailable',async()=>{
 const engine=new NullEngine();
 try{
  const obstacles=[{id:'rock-1',x:2,z:1,radius:1.2,height:2},{id:'rock-2',x:-3,z:-2,radius:.9,height:2}];
  const syncNav=new VillageNavigation(obstacles);syncNav.fastRouteGrids=true;
  const asyncNav=new VillageNavigation(obstacles);asyncNav.fastRouteGrids=true;
  warmMapNavigation(engine,syncNav,'village',10,{radii:[.34,.7]});
  const engine2=new NullEngine();
  try{
   await warmMapNavigationAsync(engine2,asyncNav,'village',10,{radii:[.34,.7],character:'warrior-v3'});
   for(const r of [.34,.7]){
    const a=syncNav.grid(r,10),b=asyncNav.grid(r,10);
    assert.equal(a.length,b.length);
    assert.deepEqual(linksOf(a).mask,linksOf(b).mask,`edge mask identical for radius ${r}`);
    for(let i=0;i<a.length;i++)assert.equal(a[i].free,b[i].free);
   }
   const info=inspectMapNavigationCache(engine2);
   assert.equal(info.entries,1);
  }finally{engine2.dispose();}
 }finally{engine.dispose();}
});
