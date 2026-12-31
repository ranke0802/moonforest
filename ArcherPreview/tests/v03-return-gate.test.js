import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,Vector3} from '@babylonjs/core';
import {parseHTML} from 'linkedom';
import {VillageNavigation} from '../src/village-navigation.js';
import {villageObstacles} from '../src/village-layout.js';
import {readFileSync} from 'node:fs';
import {exitRoadX,createMapPortal,roadDepth,roadPortalContains} from '../src/map-travel.js';
import {mapPortals,MAP_PORTALS,FOREST_CAVE_PORTAL,CAVE_SPAWN} from '../src/map-route.js';
import {villageToPlains,plainsToVillage} from '../src/village-plains-boundary.js';
import {forestToPlains,plainsToForest} from '../src/plains-forest-boundary.js';
import {ROUTES} from '../src/v03/data/chapter1.js';
import {createConfirmDialog} from '../src/v03/confirm-dialog.js';
import {useLanguage,t} from '../src/v03/i18n.js';

// 2026-11-26, user: "맵 이동 직후 3초 이내에 다시 이전 맵으로 돌아가려고 하면
// xxx 지역으로 다시 이동하시겠습니까? 확인 모달 하나 띄워줘."
function village(t,{gate=true,answers=[],loading=()=>false,roadDepth=0,storyGate=null}={}){
 const engine=new NullEngine(),scene=new Scene(engine),world={mapId:'village',scene,navigation:new VillageNavigation(villageObstacles())};
 const {document}=parseHTML('<button id="travel"></button>'),previousDocument=globalThis.document,previousLocation=globalThis.location;
 globalThis.document=document;globalThis.location={href:'https://gate.test/game/?character=warrior-v3'};
 // The arrival from the plains: on the exit road, three metres inside the return strip (z 73..78).
 const actor={position:new Vector3(exitRoadX(70),0,70)},asked=[],trips=[],pending=[];
 const portal=createMapPortal(world,{button:document.querySelector('button'),persistTravel:false,disarmRoadDestination:'warrior-plains',roadDepth,storyGate,
  returnGate:gate?{destination:'warrior-plains',seconds:3,confirm:to=>{asked.push(to.destination);return answers.length?answers.shift():new Promise(resolve=>pending.push(resolve));}}:null,
  getState:()=>({position:actor.position,hp:500,potions:3,loading:loading()}),onTravel:url=>trips.push(new URL(url).searchParams.get('character'))});
 t.after(()=>{portal.dispose();scene.dispose();engine.dispose();globalThis.document=previousDocument;globalThis.location=previousLocation;});
 const walkTo=(z,dt=.1)=>{const step=z>actor.position.z?.3:-.3;while(Math.abs(z-actor.position.z)>1e-9){actor.position.z=Math.abs(z-actor.position.z)<Math.abs(step)?z:actor.position.z+step;actor.position.x=exitRoadX(actor.position.z);portal.update(dt);}};
 const wait=seconds=>{for(let i=0;i<Math.round(seconds*10);i++)portal.update(.1);};
 return {portal,actor,asked,trips,pending,walkTo,wait,settle:()=>new Promise(resolve=>setImmediate(resolve))};
}

test('turning straight back within three seconds asks once and travels only on yes',async t=>{
 const g=village(t);
 g.walkTo(74.5);
 assert.deepEqual(g.asked,['warrior-plains']);assert.deepEqual(g.trips,[]);
 // Still deciding: more walking in the strip neither asks again nor travels.
 g.walkTo(76);assert.equal(g.asked.length,1);assert.deepEqual(g.trips,[]);
 g.pending[0](true);await g.settle();
 assert.deepEqual(g.trips,['warrior-plains']);
});

test('a refusal keeps the player here; pushing on asks again, and after three seconds the road is open',async t=>{
 const g=village(t);
 g.walkTo(73.3,.05);assert.equal(g.asked.length,1);
 g.pending[0](false);await g.settle();
 assert.deepEqual(g.trips,[]);
 // Standing still or stepping back does not ask again.
 g.portal.update(.05);g.walkTo(73,.05);assert.equal(g.asked.length,1);
 // 0.3 m further out than the most inward point since the refusal: asked again (still inside 3 s).
 g.walkTo(73.6,.05);assert.equal(g.asked.length,2);
 g.pending[1](false);await g.settle();assert.deepEqual(g.trips,[]);
 g.wait(3);
 g.walkTo(74.5);assert.equal(g.asked.length,2,'no question after three seconds');
 assert.deepEqual(g.trips,['warrior-plains']);
});

test('after three seconds of play the return needs no question',async t=>{
 const waited=village(t);
 waited.wait(3.1);waited.walkTo(74.5);
 assert.deepEqual(waited.asked,[]);assert.deepEqual(waited.trips,['warrior-plains']);
});

test('the three seconds do not run while the map is still loading',async t=>{
 let loading=true;const covered=village(t,{loading:()=>loading});
 covered.wait(5);loading=false;covered.walkTo(74.5);
 assert.equal(covered.asked.length,1,'time under the loading cover does not count');
});

test('0.2 has no gate: the road travels at once',async t=>{
 const plain=village(t,{gate:false});
 plain.walkTo(74.5);assert.deepEqual(plain.asked,[]);assert.deepEqual(plain.trips,['warrior-plains']);
});

test('a rejected answer means no',async t=>{
 const failing=village(t,{answers:[Promise.reject(new Error('closed'))]});
 failing.walkTo(74.5);await failing.settle();await failing.settle();
 assert.equal(failing.asked.length,1);assert.deepEqual(failing.trips,[]);
});

test('a road to another place than the one just left is never asked',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine),{document}=parseHTML('<button></button>'),previousDocument=globalThis.document,previousLocation=globalThis.location;
 globalThis.document=document;globalThis.location={href:'https://gate.test/game/?character=warrior-v3'};
 t.after(()=>{scene.dispose();engine.dispose();globalThis.document=previousDocument;globalThis.location=previousLocation;});
 const actor={position:new Vector3(exitRoadX(70),0,70)},asked=[],trips=[];
 const other=createMapPortal({mapId:'village',scene,navigation:new VillageNavigation(villageObstacles())},{button:document.querySelector('button'),persistTravel:false,
  returnGate:{destination:'warrior-v4',seconds:3,confirm:()=>{asked.push(1);return true;}},
  getState:()=>({position:actor.position,hp:500,potions:3}),onTravel:url=>trips.push(new URL(url).searchParams.get('character'))});
 for(let z=70.3;z<=74.5;z+=.3){actor.position.z=z;actor.position.x=exitRoadX(z);other.update(.1);}
 assert.deepEqual(asked,[]);assert.deepEqual(trips,['warrior-plains']);other.dispose();
});

test('the question names the place in five languages, starts on the refusal and resolves true only for the accept button',async()=>{
 for(const [lang,place,word] of [['ko','윈드몬 대평원','다시 이동하시겠습니까'],['en','Windmourn Plains','Go back to'],['ja','','戻りますか'],['vi','','Quay lại'],['zh','','返回']]){
  await useLanguage(lang);
  const name=t('place.warrior-plains'),message=t('travel.returnConfirm',{place:name});
  assert.notEqual(name,'place.warrior-plains');assert.ok(message.includes(name)&&message.includes(word),lang+': '+message);
  if(place)assert.equal(name,place);
  for(const key of ['travel.returnTitle','travel.returnAccept'])assert.notEqual(t(key),key);
 }
 await useLanguage('ko');
 const {document,window}=parseHTML('<html lang="ko"><body><main id="app"></main></body></html>');
 const dialogs=createConfirmDialog({doc:document,mount:document.getElementById('app')}),dialog=document.querySelector('dialog.v03-confirm');
 let focused=null;
 dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new window.Event('close'));};
 for(const button of dialog.querySelectorAll('button'))button.focus=()=>{focused=button;};
 const ask=()=>dialogs.ask({title:t('travel.returnTitle'),message:t('travel.returnConfirm',{place:t('place.warrior-plains')}),accept:t('travel.returnAccept')});
 const first=ask();
 assert.equal(dialog.open,true);assert.equal(dialogs.open,true);
 assert.equal(dialog.querySelector('p').textContent,'윈드몬 대평원 지역으로 다시 이동하시겠습니까?');
 const [yes,no]=dialog.querySelectorAll('button');
 assert.equal(yes.textContent,'이동');assert.equal(no.textContent,t('confirm.cancel'));assert.equal(focused,no);
 assert.equal(await ask(),false,'a second question while one is open is refused');
 yes.click();assert.equal(await first,true);assert.equal(dialog.open,false);assert.equal(dialogs.open,false);
 const second=ask();no.click();assert.equal(await second,false);
 const third=ask();dialog.close();assert.equal(await third,false,'Escape or closing the dialog means no');
 const fourth=ask();
 dialog.dispatchEvent(Object.assign(new window.Event('keydown',{bubbles:true}),{code:'KeyA'}));assert.equal(focused,yes);
 dialog.dispatchEvent(Object.assign(new window.Event('keydown',{bubbles:true}),{code:'ArrowRight'}));assert.equal(focused,no);
 dialogs.dispose();assert.equal(await fourth,false);assert.equal(document.querySelector('dialog.v03-confirm'),null);
});

// 2026-11-29 (checklist U20, user: "입구 경계가 예민함"): in 0.3 a road takes the player away only
// after two metres into its strip toward the destination; 0.2 keeps the strip's edge.
test('0.3 needs two metres into the road strip before the road takes the player away',async t=>{
 const g=village(t,{gate:false,roadDepth:2});
 g.wait(4);
 g.walkTo(74.8);assert.deepEqual(g.trips,[],'a step or two past the entrance stays in the village');
 g.walkTo(72);g.walkTo(74.8);assert.deepEqual(g.trips,[],'back and forth near the edge stays');
 g.walkTo(75.4);assert.deepEqual(g.trips,['warrior-plains'],'walking on down the road leaves');
});
test('0.2 keeps the strip edge',async t=>{
 const g=village(t,{gate:false});
 g.wait(4);g.walkTo(73.3);assert.deepEqual(g.trips,['warrior-plains']);
});

test('cave entry warns once per approach, exit only asks for a quick return',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 const {document}=parseHTML('<button></button>'),doc=globalThis.document,loc=globalThis.location;
 globalThis.document=document;globalThis.location={href:'https://gate.test/field?character=warrior-v4'};
 t.after(()=>{engine.dispose();globalThis.document=doc;globalThis.location=loc;});
 for(const [mapId,from,elapsed,expected] of [['monster-forest',null,5,'danger'],['witch-cave','warrior-v4',.5,'return'],['witch-cave','warrior-v4',3.1,null]]){
  const entering=mapId==='monster-forest',door=entering?FOREST_CAVE_PORTAL:MAP_PORTALS['witch-cave'],away=entering?{x:door.x,z:door.z+6}:{x:CAVE_SPAWN.x,z:CAVE_SPAWN.z},pos={...away},asked=[],trips=[];
  let accept=false;
  const button=document.querySelector('button'),portal=createMapPortal({scene,mapId,camera:{globalPosition:Vector3.Zero()},terrain:{heightAt:()=>0}},
   {button,getState:()=>({position:pos}),persistTravel:false,caveGate:{confirm:()=>{asked.push('danger');return accept;}},
    returnGate:from?{destination:from,seconds:3,confirm:()=>{asked.push('return');return accept;}}:null,
    onTravel:url=>trips.push(new URL(url).searchParams.get('character'))});
  try{
   portal.update(elapsed);pos.x=door.x;pos.z=door.z;portal.update(.01);await Promise.resolve();
   assert.equal(button.hidden,true);assert.deepEqual(asked,expected?[expected]:[]);
   if(expected){portal.update(.01);assert.equal(trips.length,0);assert.equal(asked.length,1);
    pos.x=away.x;pos.z=away.z;portal.update(.01);accept=true;pos.x=door.x;pos.z=door.z;portal.update(.01);await Promise.resolve();}
   assert.deepEqual(trips,[entering?'warrior-v5':'warrior-v4']);
  }finally{portal.dispose();}
 }
});

// 2026-12-02 (user): after the prologue the forest road answers with the hero's line ("아버지가 기다리고
// 계시겠다…") and stays shut; it is the same road gate, here tried on the village exit road.
test('a road the story keeps shut refuses once per approach and opens when the story does',async t=>{
 let shut=true;const refused=[];
 const g=village(t,{gate:false,storyGate:{blocks:to=>shut&&to.destination==='warrior-plains',refuse:to=>refused.push(to.destination)}});
 g.walkTo(76);assert.deepEqual(refused,['warrior-plains']);assert.deepEqual(g.trips,[]);
 g.walkTo(77.4);assert.equal(refused.length,1,'pushing on does not repeat the line');assert.deepEqual(g.trips,[]);
 g.walkTo(66);g.walkTo(76);assert.equal(refused.length,2,'a new approach says it again');assert.deepEqual(g.trips,[]);
 shut=false;g.walkTo(66);g.walkTo(76);assert.equal(refused.length,2);assert.deepEqual(g.trips,['warrior-plains']);
});

// 2026-12-15 (user): reciprocal 0.3 road triggers must keep >=2 m hysteresis so crossing from
// great-plains into village lands strictly clear of village's return trigger (and vice versa).
test('0.3 reciprocal road triggers keep >=2 m hysteresis with zero overlap and never bounce on arrival',()=>{
 const vPortal=mapPortals('village').find(p=>p.destination==='warrior-plains');
 const gpToV=mapPortals('great-plains').find(p=>p.destination==='warrior-v3');
 const fPortal=mapPortals('monster-forest').find(p=>p.destination==='warrior-plains');
 const gpToF=mapPortals('great-plains').find(p=>p.destination==='warrior-v4');

 // Cross great-plains -> village right at its 0.3 roadDepth=2 trigger (z_v = 73.0).
 const gpToVTrigger=villageToPlains({x:exitRoadX(72.95),z:72.95});
 assert.equal(roadPortalContains('great-plains',gpToV,gpToVTrigger),true);
 assert.ok(roadDepth('great-plains',gpToV,gpToVTrigger)>=2,'plains -> village fires at z_v <= 73.0');
 const arrivedVillage=plainsToVillage(gpToVTrigger);
 assert.ok(roadDepth('village',vPortal,arrivedVillage)<=0,'arriving in village lands >=2 m clear of return trigger (z >= 75.0)');
 assert.equal(roadPortalContains('village',vPortal,arrivedVillage),false,'arriving in village lands outside the return strip');

 // Cross village -> great-plains right at its 0.3 roadDepth=2 trigger (z_v = 75.05).
 const vToGpTrigger={x:exitRoadX(75.05),z:75.05};
 assert.equal(roadPortalContains('village',vPortal,vToGpTrigger),true);
 assert.ok(roadDepth('village',vPortal,vToGpTrigger)>=2,'village -> plains fires at z_v >= 75.0');
 const arrivedPlainsFromV=villageToPlains(vToGpTrigger);
 assert.ok(roadDepth('great-plains',gpToV,arrivedPlainsFromV)<=0,'arriving on plains lands >=2 m clear of village trigger');

 // Same hysteresis check on great-plains <-> monster-forest.
 const gpToFTrigger=forestToPlains({x:0,z:47.45});
 assert.equal(roadPortalContains('great-plains',gpToF,gpToFTrigger),true);
 assert.ok(roadDepth('great-plains',gpToF,gpToFTrigger)>=2,'plains -> forest fires at z_f <= 47.5');
 const arrivedForest=plainsToForest(gpToFTrigger);
 assert.ok(roadDepth('monster-forest',fPortal,arrivedForest)<=0,'arriving in forest lands >=2.5 m clear of return trigger');
 assert.equal(roadPortalContains('monster-forest',fPortal,arrivedForest),false);

 const fToGpTrigger={x:0,z:50.05};
 assert.ok(roadDepth('monster-forest',fPortal,fToGpTrigger)>=2);
 const arrivedPlainsFromF=forestToPlains(fToGpTrigger);
 assert.ok(roadDepth('great-plains',gpToF,arrivedPlainsFromF)<=0,'arriving on plains from forest lands >=2.5 m clear of forest trigger');
});

// 2026-12-15 (user): guide light exit targets sit well past the 0.3 map-transition trigger so
// the light keeps beckoning past the crossing point instead of waiting behind it.
test('all four 0.3 road exit ROUTES lie at least 8 m past their roadDepth=2 map-transition line',()=>{
 const checks=[
  ['great-plains','village','warrior-v3'],
  ['village','great-plains','warrior-plains'],
  ['great-plains','monster-forest','warrior-v4'],
  ['monster-forest','great-plains','warrior-plains'],
 ];
 for(const [map,toMap,dest] of checks){
  const portal=mapPortals(map).find(p=>p.destination===dest);
  const target=ROUTES[map][toMap];
  const depth=roadDepth(map,portal,target);
  assert.ok(depth>=10,`${map}->${toMap} guide target roadDepth=${depth.toFixed(2)} must be >= 10 (>=8 m past depth=2 trigger)`);
 }
});

// 2026-12-15 (user): yellow stamina bar sits cleanly below HP on its own row (not crushed at 2px into HP border).
test('0.3 vitality HUD places yellow stamina bar cleanly on row 2 above experience bar on row 3',()=>{
 const css=readFileSync(new URL('../src/v03/v03.css',import.meta.url),'utf8');
 assert.match(css,/html\[data-v03-vital\] #app #player-hud #player-stamina\{[^}]*grid-row:2;[^}]*height:4px!important/);
 assert.match(css,/html\[data-v03-vital\] #app #player-hud #player-experience\{[^}]*grid-row:3;/);
});
