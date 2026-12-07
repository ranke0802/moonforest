import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {FreeCamera,NullEngine,Scene,TransformNode,Vector3,VertexBuffer} from '@babylonjs/core';
import {createSwordTrail,resolveSwordTrailTier,SWORD_TRAIL_COLORS,SWORD_TRAIL_TIERS} from '../src/sword-trail.js';
import {createEffectWorld} from '../src/effect-world.js';
import {createShaderBirthWatch} from '../src/shader-birth-watch.js';
import {setupV03} from '../src/v03/boot.js';
import {createTitleScreen,CREDIT_LINKS} from '../src/v03/title-screen.js';
import {createSaveSession} from '../src/v03/save-slots.js';
import {LANGUAGES,t,useLanguage} from '../src/v03/i18n.js';
import {setTypewriterEnabled} from '../src/v03/typewriter.js';

setTypewriterEnabled(false);

const CONTACT={previous:[[0,1,0],[0,0,0]],blade:[[1,1,0],[1,0,0]],window:{id:'cut'}};
const SAMPLE={contacts:[CONTACT]};
const approx=(a,b,eps=1e-3)=>assert.ok(Math.abs(a-b)<=eps,`${a} != ${b}`);
const round3=arr=>Array.from(arr).map(n=>Number(n.toFixed(2)));
const EXPECTED_CREDIT_PATHS=[
 './audio-credits.html',
 './AUDIO_CREDITS.txt',
 './THIRD_PARTY_LICENSES.txt',
 './NOTICE.txt',
 './v03/horse-audio-r1/AUDIO_CREDITS.txt',
];

function memory(){
 const map=new Map();
 return {get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
}

test('sword trail 4-tier color, opacity, lifetime and 5-arg backwards compatibility with zero new shaders',t=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 t.after(()=>{scene.dispose();engine.dispose();});
 const compiles=t.mock.method(engine,'createShaderProgram');
 const watch=createShaderBirthWatch(()=>engine);
 t.after(()=>watch.pause());
 const trail=createSwordTrail(scene,{prepare:false});
 const baseMaterials=scene.materials.length,baseMeshes=scene.meshes.length;
 const baseCompiles=compiles.mock.callCount();
 watch.beginFrame();watch.endFrame();

 // 1) Tier 1: slash (5-arg call) -> exact weapon color, opacity 0.35, life 0.16s
 watch.beginFrame();
 trail.update(SAMPLE,'slash',1.0,'original',0);
 let colors=trail.mesh.getVerticesData(VertexBuffer.ColorKind);
 assert.equal(trail.inspect().tier,'slash');
 assert.deepEqual(round3(colors.slice(0,3)),SWORD_TRAIL_COLORS.original);
 approx(colors[15],SWORD_TRAIL_TIERS.slash.opacity); // vertex j=3 (current tip) peak alpha
 trail.update(null,'idle',1.15,'original',0);
 assert.equal(trail.inspect().activeSegments,1,'tier 1 alive before 0.16s');
 trail.update(null,'idle',1.17,'original',0);
 assert.equal(trail.inspect().activeSegments,0,'tier 1 expired after 0.16s');
 assert.equal(trail.inspect().visible,false);

 // 2) Tier 2: attack (5-arg call) -> blue-white highlight blended, opacity 0.52, life 0.18s
 trail.update(SAMPLE,'attack',2.0,'original',0);
 colors=trail.mesh.getVerticesData(VertexBuffer.ColorKind);
 assert.equal(trail.inspect().tier,'attack');
 assert.ok(colors[2]>colors[1]&&colors[1]>colors[0],'blue-white highlight raises blue > green > red');
 assert.ok(colors[2]>SWORD_TRAIL_COLORS.original[2],'brighter blue highlight than base weapon');
 approx(colors[15],SWORD_TRAIL_TIERS.attack.opacity);
 trail.update(null,'idle',2.17,'original',0);
 assert.equal(trail.inspect().activeSegments,1,'tier 2 alive before 0.18s');
 trail.update(null,'idle',2.19,'original',0);
 assert.equal(trail.inspect().activeSegments,0,'tier 2 expired after 0.18s');

 // 3) Tier 3: judgment (5-arg call) -> golden afterglow [1.0, 0.84, 0.42], opacity 0.74, life 0.22s
 trail.update(SAMPLE,'judgment',3.0,'original',0);
 colors=trail.mesh.getVerticesData(VertexBuffer.ColorKind);
 assert.equal(trail.inspect().tier,'judgment');
 assert.deepEqual(round3(colors.slice(0,3)),[1,0.84,0.42]);
 approx(colors[15],SWORD_TRAIL_TIERS.judgment.opacity);
 trail.update(null,'idle',3.21,'original',0);
 assert.equal(trail.inspect().activeSegments,1,'tier 3 alive before 0.22s');
 trail.update(null,'idle',3.23,'original',0);
 assert.equal(trail.inspect().activeSegments,0,'tier 3 expired after 0.22s');

 // 4) Tier 4: Ember Parry counter (explicit tier 'ember' / 'parry' / 4) -> [1.0, 0.56, 0.20], opacity 0.90, life 0.25s
 assert.equal(resolveSwordTrailTier('slash','ember'),'ember');
 assert.equal(resolveSwordTrailTier('slash','parry'),'ember');
 assert.equal(resolveSwordTrailTier('slash',4),'ember');
 trail.update(SAMPLE,'slash',4.0,'original',0,'ember');
 colors=trail.mesh.getVerticesData(VertexBuffer.ColorKind);
 assert.equal(trail.inspect().tier,'ember');
 assert.deepEqual(round3(colors.slice(0,3)),[1,0.56,0.2]);
 approx(colors[15],SWORD_TRAIL_TIERS.ember.opacity);
 trail.update(null,'idle',4.24,'original',0,'ember');
 assert.equal(trail.inspect().activeSegments,1,'tier 4 alive before 0.25s');
 trail.update(null,'idle',4.26,'original',0,'ember');
 assert.equal(trail.inspect().activeSegments,0,'tier 4 expired after 0.25s');

 // Mixed segments preserve their own color/life when another tier follows
 trail.clear();
 trail.update(SAMPLE,'slash',5.0,'original',0);
 trail.update(SAMPLE,'slash',5.02,'original',0,'ember');
 colors=trail.mesh.getVerticesData(VertexBuffer.ColorKind);
 assert.deepEqual(round3(colors.slice(0,3)),SWORD_TRAIL_COLORS.original,'earlier slash segment keeps weapon color');
 assert.deepEqual(round3(colors.slice(16,19)),[1,0.56,0.2],'later ember segment keeps ember color');
 trail.update(null,'idle',5.17,'original',0);
 assert.equal(trail.inspect().activeSegments,1,'slash expired while ember segment lives on');
 trail.update(null,'idle',5.28,'original',0);
 assert.equal(trail.inspect().activeSegments,0);
 watch.endFrame();

 assert.equal(compiles.mock.callCount(),baseCompiles,'0 new shader program compilations');
 assert.equal(watch.frameAttempts,0,'0 shader birth attempts');
 assert.equal(scene.materials.length,baseMaterials,'reuses single ShaderMaterial');
 assert.equal(scene.meshes.length,baseMeshes,'reuses single trail mesh');
 trail.dispose();
});

test('boot.js wires Ember Parry trail latching and golden Just Guard ring with 0 new shaders',async t=>{
 const mainSource=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.ok(mainSource.includes('swordTrail?.update(sample,combatResult.state,elapsed,equipmentChoices.sword,strikeLift,world.v03?.swordTrailTier?.(combatResult)??null)'));

 const engine=new NullEngine(),scene=new Scene(engine);
 scene.activeCamera=new FreeCamera('cam',new Vector3(0,3,-8),scene);
 t.after(()=>{scene.dispose();engine.dispose();});
 const effectWorld=createEffectWorld(scene,{prepare:async()=>{}});
 await effectWorld.warm();
 t.after(()=>effectWorld.dispose());

 const {document,window}=parseHTML('<html><body><main id="app"><canvas id="viewport"></canvas></main></body></html>');
 const local=memory(),session=memory(),save=createSaveSession({local,session,edition:'moonforest-0.3',now:()=>100});
 const player=new TransformNode('player',scene);player.position.set(2,0,3);
 const shield=new TransformNode('Bunnyguard_Shield',scene);shield.parent=player;shield.position.set(0.35,1.1,0.4);
 shield.computeWorldMatrix(true);
 const foe={kind:'wolf',active:true,actor:{position:{x:2,y:0,z:5}},brain:{hp:100,maxHp:100,mode:'idle',serial:1}};
 const battle={encounters:[foe],combat:{hp:80,maxHp:100},combatCount:1,livingCount:1,playerNodes:{Bunnyguard_Shield:shield},summon:async()=>true,resetBattle(){}};
 const state={ready:true,failed:false,character:'warrior-plains',mapId:'great-plains'};
 const world={scene,camera:scene.activeCamera,effectWorld,terrain:{heightAt:()=>0},navigation:{free:()=>true,path:()=>[],segmentClear:()=>true}};
 window.location={href:'https://test.invalid/moonforest-0.3.html?mode=duel',search:'?mode=duel'};
 const shell=setupV03({
  root:document.getElementById('app'),save,battle,world,languageStorage:memory(),
  getState:()=>state,getPlayer:()=>player,getController:()=>({state:'slash',action:{id:77}}),
  wait:async()=>{},input:{setSuspended(){}},actions:{move(){},attack(){},dodge(){},guard(){}},
  createVisual:()=>({place(){},dispose(){}}),createGuide:null,createMarkers:null,
  placeProps:async()=>true,resetStage(){},startWorld(){},stopWorld(){},
 });
 t.after(()=>shell.dispose());

 // Enter duel play mode and prepare hitMarks once before measuring shader births
 for(let i=0;i<10;i++){await new Promise(r=>setImmediate(r));shell.update(1/60);}
 assert.equal(shell.screen,'play');
 shell.prepareHitMarks();
 const flashMesh=scene.getMeshByName('v03-contact-flash');
 assert.ok(flashMesh,'hitMarks pooled flash mesh prepared');

 const shaderCalls=t.mock.method(engine,'createShaderProgram');
 const materialsBefore=scene.materials.length,meshesBefore=scene.meshes.length;
 const burstCalls=[];
 const realBurst=effectWorld.burst.bind(effectWorld);
 effectWorld.burst=pos=>{burstCalls.push({x:pos.x,y:pos.y,z:pos.z});return realBurst(pos);};

 assert.equal(shell.parryCounterOpen,false);
 assert.equal(shell.swordTrailTier({state:'slash',actionId:1}),'slash');
 assert.equal(shell.swordTrailTier({state:'attack',actionId:2}),'attack');
 assert.equal(shell.swordTrailTier({state:'judgment',actionId:3}),'judgment');

 // Trigger Just Guard!
 assert.equal(typeof battle.combat.onJustGuard,'function');
 battle.combat.onJustGuard(foe);
 assert.equal(shell.parryCounterOpen,true,'just guard opens Ember Parry counter window');
 assert.equal(flashMesh.isEnabled(false),true,'pre-warmed pooled flash ring activates');
 assert.equal(flashMesh.thinInstanceCount,2,'starfall + heavy golden ring instances');
 assert.equal(burstCalls.length,1,'warmed effectWorld pooled burst also triggers at shield');
 assert.ok(burstCalls[0].z>player.position.z,'ring spawns in front of the shield toward foe');
 assert.equal(shaderCalls.mock.callCount(),0,'0 new shader compilations on just guard');
 assert.equal(scene.materials.length,materialsBefore,'0 new materials on just guard');
 assert.equal(scene.meshes.length,meshesBefore,'0 new meshes on just guard');

 // Sword trail stays tier 4 ('ember') through the entire latched riposte swing even after hit consumes parryCounterOpen
 assert.equal(shell.swordTrailTier({state:'slash',actionId:77}),'ember');
 shell.combatEvent('enemy',foe,40,false);
 assert.equal(shell.parryCounterOpen,false,'hit consumed the riposte window');
 assert.equal(shell.swordTrailTier({state:'slash',actionId:77}),'ember','same riposte swing keeps ember trail through follow-through');
 assert.equal(shell.swordTrailTier({state:'idle',actionId:null}),null);
 assert.equal(shell.swordTrailTier({state:'slash',actionId:78}),'slash','next swing returns to normal tier 1');

 // Also verify normal play without effectWorld (or with unwarmed effectWorld): 0 new shaders, pooled ring still fires
 const unwarmed=createEffectWorld(scene,{prepare:async()=>{}});
 t.after(()=>unwarmed.dispose());
 world.effectWorld=unwarmed;
 const shadersBeforeUnwarmed=shaderCalls.mock.callCount();
 const matsBeforeUnwarmed=scene.materials.length;
 battle.combat.onJustGuard(foe);
 assert.equal(unwarmed.inspect().ready,false,'unwarmed effectWorld is never lazily compiled mid-combat');
 assert.equal(unwarmed.inspect().active,false);
 assert.equal(flashMesh.isEnabled(false),true,'pooled contact-flash ring still activates');
 assert.equal(shaderCalls.mock.callCount(),shadersBeforeUnwarmed,'0 new shaders');
 assert.equal(scene.materials.length,matsBeforeUnwarmed,'0 new materials');
});

test('credits & license files exist in public/ and are reachable from title footer, settings panel and in-game settings in all 5 languages',async ctx=>{
 for(const href of EXPECTED_CREDIT_PATHS){
  const rel=href.replace(/^\.\//,'');
  assert.equal(existsSync(new URL('../public/'+rel,import.meta.url)),true,`public/${rel} must exist`);
 }
 assert.deepEqual(CREDIT_LINKS.map(row=>row.href).sort(),[...EXPECTED_CREDIT_PATHS].sort());

 // 1) Title screen: strictly keeps 5 menu entries, footer opens credits modal, settings shows all 5 links
 const {document,window}=parseHTML('<html><body></body></html>');
 await useLanguage('ko');
 const title=createTitleScreen({doc:document,wait:async()=>{}});
 ctx.after(()=>{title.dispose();return useLanguage('ko');});
 title.show();
 assert.equal(title.element.querySelectorAll('.v03-menu-item').length,5,'five title menu entries preserved');
 const footButton=title.element.querySelector('.v03-foot-credits');
 assert.ok(footButton,'footer credits button exists outside .v03-menu');
 assert.equal(footButton.closest('.v03-menu'),null);
 assert.equal(footButton.textContent,t('credits.title'));

 // Footer click opens credits modal with all 5 one-click links
 footButton.dispatchEvent(new window.Event('click',{bubbles:true}));
 const modalLinks=[...title.element.querySelectorAll('.v03-panel a.v03-credit-link')];
 assert.deepEqual(modalLinks.map(a=>a.getAttribute('href')).sort(),[...EXPECTED_CREDIT_PATHS].sort());
 for(const a of modalLinks){assert.equal(a.target,'_blank');assert.equal(a.rel,'noopener');}
 title.closePanel();

 // Settings panel also exposes all 5 one-click links while keeping language buttons & game settings intact
 const settingsPromise=title.showSettings({languages:LANGUAGES,current:'ko'});
 const settingsLinks=[...title.element.querySelectorAll('.v03-panel a.v03-credit-link')];
 assert.deepEqual(settingsLinks.map(a=>a.getAttribute('href')).sort(),[...EXPECTED_CREDIT_PATHS].sort());
 for(const a of settingsLinks){assert.equal(a.target,'_blank');assert.equal(a.rel,'noopener');}
 assert.equal(title.element.querySelectorAll('.v03-language').length,5);
 assert.ok(title.element.querySelector('.v03-settings-game'));
 title.closePanel();
 assert.equal(await settingsPromise,null);

 // 2) All 5 locales define every credits.* key without Korean leaks, and relabel() updates footer
 const keys=['credits.title','credits.note','credits.audioPage','credits.audioText','credits.horseAudio','credits.licenses','credits.notice'];
 for(const {id} of LANGUAGES){
  await useLanguage(id);
  title.relabel();
  assert.equal(footButton.textContent,t('credits.title'));
  for(const key of keys){
   const value=t(key);
   assert.ok(value&&value!==key,`${id}:${key} defined`);
   if(id!=='ko')assert.doesNotMatch(value,/[가-힣]/,`${id}:${key} has no Korean leak`);
  }
 }
 await useLanguage('ko');

 // 3) In-game settings dialog (#v03-audio-credits) receives all 5 links via boot.js tidySettings
 const htmlSource=readFileSync(new URL('../moonforest-0.3.html',import.meta.url),'utf8');
 const {document:gameDoc,window:gameWin}=parseHTML(htmlSource);
 Object.defineProperty(gameWin.HTMLSelectElement.prototype,'value',{configurable:true,get(){return this.querySelector('option[selected]')?.getAttribute('value')??this.querySelector('option')?.getAttribute('value')??'';},set(value){for(const o of this.querySelectorAll('option'))o.toggleAttribute('selected',o.getAttribute('value')===String(value));}});
 const dlg=gameDoc.getElementById('motion-speed-dialog');
 const sections=gameDoc.createElement('div');sections.className='settings-sections';dlg.append(sections);
 const local=memory(),session=memory(),save=createSaveSession({local,session,edition:'moonforest-0.3',now:()=>100});
 const shell=setupV03({
  root:gameDoc.getElementById('app'),save,languageStorage:memory(),
  battle:{encounters:[],combat:{hp:100,maxHp:100},combatCount:0,livingCount:0,summon:async()=>true,resetBattle(){}},
  world:{camera:{alpha:1,beta:1,radius:14},scene:{isDisposed:false},terrain:{heightAt:()=>0},navigation:{free:()=>true,path:()=>[]}},
  getState:()=>({ready:true,character:'warrior-plains',mapId:'great-plains'}),
  getPlayer:()=>({position:{x:0,z:0}}),getController:()=>({}),wait:async()=>{},
  input:{setSuspended(){}},actions:{move(){},attack(){},dodge(){},guard(){}},
  createVisual:()=>({place(){},dispose(){}}),createGuide:null,createMarkers:null,
  placeProps:async()=>true,resetStage(){},startWorld(){},stopWorld(){},
 });
 ctx.after(()=>shell.dispose());
 for(let i=0;i<6;i++)await new Promise(r=>setImmediate(r));
 const inGameHrefs=[...dlg.querySelectorAll('#v03-audio-credits a[href]')].map(a=>a.getAttribute('href'));
 for(const href of EXPECTED_CREDIT_PATHS)assert.ok(inGameHrefs.includes(href),`in-game #v03-audio-credits includes ${href}`);
 assert.equal(inGameHrefs.filter(h=>h==='./AUDIO_CREDITS.txt').length,1,'existing links are not duplicated');
});
