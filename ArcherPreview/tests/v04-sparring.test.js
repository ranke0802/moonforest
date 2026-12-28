// Baltan's sparring with the double (2026-12-22): the ring stands in front of his chair on the real village ground, the
// bout speaks the chosen language in every banner it can raise, and its HUD has a row in the layout list.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseHTML} from 'linkedom';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createDuelRival,RIVAL_DIFFICULTY_ORDER} from '../src/longsword-review/duel-rival.js';
import {createLeverController} from '../src/longsword-review/lever-controller.js';
import {createBladeBindPhysics} from '../src/longsword-review/blade-bind-physics.js';
import {GUARDS} from '../src/longsword-review/meisterhau-data.js';
import {createVillageDoppelganger} from '../src/v03/village-doppelganger.js';
import {RING,ringBeside} from '../src/v03/sparring-ring.js';
import {HUD_GROUPS} from '../src/hud-layout.js';
import {HUD_SELECTORS} from '../src/v03/hud-occupancy.js';
import {setPack} from '../src/v03/i18n.js';
import * as chapter1 from '../src/v03/data/chapter1.js';

const LANGS=['ko','en','ja','vi','zh'],pack=async id=>(await import(`../src/v03/locales/${id}.js`)).default;
const read=path=>fs.readFileSync(new URL('../src/'+path,import.meta.url),'utf8');
const RIVAL=read('longsword-review/duel-rival.js'),DOUBLE=read('v03/village-doppelganger.js');
const dice=seed=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};

test('the ring is across his view, on free ground of the village, with nobody at his chair',async()=>{
 globalThis.location??={search:'?character=warrior-v3'};
 const {VillageNavigation}=await import('../src/village-navigation.js'),{villageObstacles}=await import('../src/village-layout.js'),{TRAINING_OBSTACLES}=await import('../src/forest-layout.js');
 const nav=new VillageNavigation([...villageObstacles(),...TRAINING_OBSTACLES]),seat=chapter1.NPCS.find(npc=>npc.id==='foster-father');
 const {p,r}=ringBeside(seat,nav,{x:seat.x-1.2,z:seat.z+.6});
 for(const end of [p,r]){assert.ok(nav.free(end,.52),'free ground');assert.ok(Math.hypot(end.x-seat.x,end.z-seat.z)>3,'clear of his chair');}
 assert.ok(nav.segmentClear(p,r,.35),'nothing between the two');assert.ok(Math.abs(Math.hypot(p.x-r.x,p.z-r.z)-2*RING.half)<1e-9);
 const mid={x:(p.x+r.x)/2-seat.x,z:(p.z+r.z)/2-seat.z},ahead=mid.x*Math.sin(seat.yaw)+mid.z*Math.cos(seat.yaw);
 assert.ok(ahead>2.6,'in front of him: '+ahead);assert.ok(Math.hypot(p.x-seat.x+1.2,p.z-seat.z-.6)<=Math.hypot(r.x-seat.x+1.2,r.z-seat.z-.6),'the player takes the nearer end');
 assert.equal(ringBeside(seat,{free:()=>false}),null);assert.equal(ringBeside(null,nav),null);assert.ok(ringBeside(seat,null),'no map yet: the plain ring');
});

// The rival's own head against a player who holds every guard and cuts at random; blades swing on a plain circle.
function bouts(random,seen){
 const blade=()=>({guardWorld:new Vector3(),tipWorld:new Vector3(),prevGuardWorld:new Vector3(),prevTipWorld:new Vector3()});
 for(const difficulty of RIVAL_DIFFICULTY_ORDER){
  const rival=createDuelRival({maxHp:500}),player=createLeverController({}),bind=createBladeBindPhysics(),mine=blade(),theirs=blade(),at=new Vector3(0,0,0),ids=Object.keys(GUARDS);
  rival.setDifficulty(difficulty);rival.setAiMode('duel');rival.reset();rival.pos.set(0,0,1.7);seen.add(rival.stats.lastBanner);
  const put=(row,from,to,state)=>{row.prevGuardWorld.copyFrom(row.guardWorld);row.prevTipWorld.copyFrom(row.tipWorld);const dx=to.x-from.x,dz=to.z-from.z,d=Math.hypot(dx,dz)||1,swing=state.activeCut||state.tapActiveHit?Math.sin(state.phase*9+(state.tapClipTime??0)*20):.6;
   row.guardWorld.set(from.x+dx/d*.4,1.15,from.z+dz/d*.4);row.tipWorld.set(from.x+dx/d*1.35,1.1+swing*.5,from.z+dz/d*1.35);};
  for(let i=0;i<60*70;i++){
   if(random()<.05){player.clearStrikeCooldown?.();if(random()<.2)player.triggerThrust({});else player.triggerGuard(ids[Math.floor(random()*ids.length)],{keepHolding:true});}
   if(random()<.004)player.releaseToIdle();
   if(i%900===450&&rival.rivalLife.state==='alive')rival.rivalLife.state='thrown_down';if(i%900===460)rival.completeNeckExecution(bind);
   const mineNow=player.step(1/60,{inBind:bind.state.active}),state=rival.step(1/60,{playerPos:at,playerState:mineNow,bindState:bind.state});
   const gap=rival.pos.length();if(gap>1.9||gap<.7)rival.pos.scaleInPlace((1.1+random()*.5)/Math.max(gap,.01));
   put(mine,at,rival.pos,mineNow);put(theirs,rival.pos,at,state);
   rival.resolveExchange({playerCtrl:player,playerState:player.state,playerMetrics:mine,playerPos:at,rivalMetrics:theirs,bindPhysics:bind});seen.add(rival.stats.lastBanner);
   bind.update(1/60,{pGuard:mine.guardWorld,pTip:mine.tipWorld,rGuard:theirs.guardWorld,rTip:theirs.tipWorld,playerActive:player.state.active,rivalActive:rival.state.active,playerBreaking:false,rivalBreaking:false,playerPushing:random()<.3,rivalPushing:random()<.3,actorDist:rival.pos.length()});
   if(rival.playerLife.state!=='alive')rival.reset();
  }
 }
}
for(const lang of LANGS)test(`whatever happens in a bout is said in the chosen language (${lang})`,async t=>{
 setPack(lang,await pack(lang));t.after(()=>setPack('ko',null));
 const seen=new Set();bouts(dice(11),seen);
 assert.ok(seen.size>45,'banners raised: '+seen.size);
 for(const line of seen){assert.doesNotMatch(line,/spar\.|\{\w+\}|undefined|NaN/,line);if(lang!=='ko')assert.doesNotMatch(line,/[가-힣]/,line);}
});

test('every key the duel can ask for exists, and none of its words is left in the code',async()=>{
 const ui=(await pack('ko')).ui,keys=new Set();
 for(const text of [RIVAL,DOUBLE]){for(const [,key] of text.matchAll(/'(spar\.[\w.]+\w)'/g))keys.add(key);for(const [,id] of text.matchAll(/msg: '(\w+)'/g))keys.add('spar.move.'+id);}
 for(const id of Object.keys(GUARDS))keys.add('spar.guard.'+id);for(const id of ['side','blade'])keys.add('spar.guard.'+id);
 for(const id of ['rest','tap','wait'])keys.add('spar.role.'+id);for(const id of RIVAL_DIFFICULTY_ORDER){keys.add('spar.desc.'+id);keys.add('talk.doppelganger.'+id);}
 assert.deepEqual([...keys].filter(key=>!(key in ui)),[]);
 // What the locale files hold is what the duel uses.
 assert.deepEqual(Object.keys(ui).filter(key=>key.startsWith('spar.')&&!keys.has(key)),[]);
 const spoken=text=>text.split('\n').filter(line=>/[가-힣]/.test(line)&&!/^\s*\/\//.test(line)&&!/label: '/.test(line));
 assert.deepEqual(spoken(RIVAL),[]);assert.deepEqual(spoken(DOUBLE),[]);
});

test('the duel HUD: hidden until a bout, in the layout list, and the everyday HUD steps aside only while it runs',async t=>{
 setPack('en',await pack('en'));t.after(()=>setPack('ko',null));
 const {document}=parseHTML('<html><head></head><body><main id="app"></main></body></html>'),root=document.getElementById('app'),said=[];
 const double=createVillageDoppelganger({doc:document,root,getWorld:()=>({scene:{isDisposed:false},mapId:'plains'}),getPlayer:()=>({position:new Vector3(),rotation:{y:0}}),toast:line=>said.push(line)});
 const hud=root.querySelector('#v03-doppelganger-hud');assert.ok(hud.hidden);assert.equal(document.documentElement.dataset.v03Sparring,undefined);
 assert.equal(await double.start({}),false);assert.deepEqual(said,['Talk to Valtan in the village to spar with your double.']);assert.ok(hud.hidden);
 const row=HUD_GROUPS.find(group=>group.id==='sparring');assert.equal(root.querySelector(row.selector),hud);assert.ok(HUD_SELECTORS.includes(row.selector));
 const css=document.getElementById('v03-doppelganger-style').textContent;
 assert.match(css,/html\[data-v03-sparring\][^{]*#player-hud,#gold-balance,\.v03-quest,\.v03-tip,\.v03-hint,\.v03-banner[^{]*\{visibility:hidden/);
 assert.match(read('hud-layout.css'),/\.v03-dop-hud\[data-hud-edit-reveal\]/);
 double.dispose();assert.equal(root.querySelector('#v03-doppelganger-hud'),null);
});

test('Baltan speaks for the longsword before the first bout, in five languages, and looks on',async()=>{
 for(const lang of LANGS){const line=(await pack(lang)).ui['talk.doppelgangerSchool'];assert.ok(line?.length>20,lang);if(lang!=='ko')assert.doesNotMatch(line,/[가-힣]/);}
 const story=read('v03/story.js');
 assert.match(story,/if\(!sparringTold\)\{sparringTold=true;if\(!await dialogue\.play\(\[\{who:[^}]*text:t\('talk\.doppelgangerSchool'\)\}\]\)/);
 assert.match(story,/startDoppelgangerDuel\?\.\(\{difficulty:diff,origin:seat,watcher:\{x:seat\.x,z:seat\.z,yaw:member\.npc\.yaw\?\?0,watch:at=>member\.visual\.watch\?\.\(at\)\}\}\)/);
});

// The tip still told the player to turn on "중세 검술 모드", which is what the switch was called before 0.4.
test('the tip of a bout without the guards names the switch as Settings does',async()=>{
 for(const id of ['ko','en','ja','vi','zh']){
  const {ui}=(await import(`../src/v03/locales/${id}.js`)).default;
  assert.ok(ui['spar.toast.plainStart'].includes(ui['settings.swordsmanship']),id);
 }
});

// The wheel says 즈버크; nine of the banners said 즈바크, as if it were another guard.
test('a guard has one name in Korean, on the wheel and in every banner',async()=>{
 const {ui}=await pack('ko'),hub=Object.values(GUARDS).find(guard=>guard.id==='zwerch_right').short.split(' ').at(-1);
 for(const [key,text] of Object.entries(ui))for(const word of String(text).match(/즈.크/g)??[])assert.equal(word,hub,key+': '+text);
});

// The report of 2026-12-22: emoji stood out of the pixel lettering and the square frames of the rest of the game.
test('no emoji in what the bout says, in five languages',async()=>{
 for(const id of LANGS){
  const {ui}=await pack(id),keys=Object.keys(ui).filter(key=>key.startsWith('spar.')||key==='talk.menu.duel-doppelganger');assert.ok(keys.length>100);
  for(const key of keys){assert.doesNotMatch(String(ui[key]),/\p{Extended_Pictographic}/u,id+' '+key);assert.ok(String(ui[key]).trim(),id+' '+key);}
 }
});
