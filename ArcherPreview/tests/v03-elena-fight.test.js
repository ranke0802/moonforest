// 2026-11-29 (user-approved draft): Elena's fight in beats — talk, saint, a short cut, witch, fall.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {readFileSync} from 'node:fs';
import {NullEngine,Scene} from '@babylonjs/core';
import {ElenaBrain,ELENA_SPELLS,MOURNING_SPELLS} from '../src/elena-spec.js';
import {createElenaFight,ELENA_FIGHT} from '../src/v03/elena-fight.js';
import * as chapter1 from '../src/v03/data/chapter1.js';

test('0.3 phase one: each spell once in order, then a shuffled bag with no repeat; quicker from half health',()=>{
 const brain=new ElenaBrain({});brain.v03Phases=true;let r=0;brain.random=()=>(r=(r*7+3)%10)/10;
 const names=[];for(let i=0;i<ELENA_SPELLS.length;i++)names.push(brain.cast().name);
 assert.deepEqual(names,ELENA_SPELLS.map(s=>s.name),'the first round shows each in order');
 const drawn=[];for(let i=0;i<ELENA_SPELLS.length*3;i++)drawn.push(brain.cast().name);
 for(let i=0;i<3;i++)assert.equal(new Set(drawn.slice(i*7,i*7+7)).size,7,'each bag holds every spell once');
 assert.notEqual(drawn[0],names.at(-1));for(let i=1;i<drawn.length;i++)assert.notEqual(drawn[i],drawn[i-1],'never the same spell twice in a row');
 brain.reposition();const calm=brain.repositionRemaining;brain.finishReposition();assert.equal(brain.wait,.4);
 brain.hp=brain.maxHp*.5;brain.reposition();assert.ok(Math.abs(brain.repositionRemaining-calm*.75)<1e-9||brain.repositionRemaining<calm,'a quarter shorter');brain.finishReposition();assert.equal(brain.wait,.25);
 const plain=new ElenaBrain({});const order=[];for(let i=0;i<ELENA_SPELLS.length+2;i++)order.push(plain.cast().name);
 assert.deepEqual(order.slice(7),[ELENA_SPELLS[0].name,ELENA_SPELLS[1].name],'0.2 keeps its rotation');
});

test('0.3 phase two: from 30 % a charge is followed by the ring of loss, also when the charge is cut short',()=>{
 const witch=new ElenaBrain({},{mourning:true});witch.v03Phases=true;
 const charge=()=>{witch.movementTurn=3;witch.reposition();assert.equal(witch.moveKind,'charge');};
 charge();witch.finishReposition();assert.equal(witch.spell.pattern,MOURNING_SPELLS[0].pattern,'above 30 % the rotation goes on');
 const turn=witch.nextSpell;witch.hp=witch.maxHp*.3;charge();witch.finishReposition();
 assert.equal(witch.spell.pattern,'ring');assert.equal(witch.nextSpell,turn,'the combo does not skip the rotation');
 witch.movementTurn=0;witch.reposition();witch.finishReposition();assert.equal(witch.spell.pattern,MOURNING_SPELLS[turn%MOURNING_SPELLS.length].pattern,'after a walk: the rotation');
 // Astra 0023: the charge hit (a parry stops her); the next thing she does is the ring, not another move.
 charge();witch.parry();witch.stagger=0;witch.update(.1,3,true);assert.equal(witch.mode,'attack');assert.equal(witch.spell.pattern,'ring');
 const plain=new ElenaBrain({},{mourning:true});plain.hp=plain.maxHp*.2;plain.movementTurn=3;plain.reposition();plain.finishReposition();assert.equal(plain.spell.pattern,MOURNING_SPELLS[0].pattern,'0.2: no combo');
});

function rig(){
 const {document}=parseHTML('<html><body></body></html>');
 const foe=(phase,hp)=>({kind:'elena',phase,active:true,engaged:false,risesAgain:phase===1,onTransform:phase===1?()=>{}:undefined,
  brain:{hp,maxHp:hp,idle:'idle'},actor:{position:{x:29,y:0,z:-25.5}},animator:{clips:[],transition(c){this.clips.push(c);},update(){}}});
 const calls=[],hidden=[],ended=[];let closeTalk=null;
 const battle={encounters:[],combat:{invulnerable:0},residentPhase:1,combatCount:0,
  activateResident(player,options){calls.push(options);const saint=foe(1,1200);saint.actor.position={x:options.home.x,y:0,z:options.home.z};saint.brain.durations={Knock_Down:2};this.encounters.splice(0,this.encounters.length,saint);this.residentPhase=1;return Promise.resolve(true);},
  hide(){hidden.push(this.encounters.length);for(const f of this.encounters)f.active=false;this.encounters.length=0;}};
 const camera={radius:6,upperRadiusLimit:6,alpha:0,beta:1.2,target:{x:20,y:1,z:-20}},suspended=[],said=[],stages=[],played=[];let intro=false;
 const engine=new NullEngine(),scene=new Scene(engine);
 const api={battle,world:{camera,scene},input:{setSuspended:on=>suspended.push(on)}};
 const fight=createElenaFight({api,doc:document,line:(id,i)=>`${id}:${i}`,say:(m,text)=>said.push([text,m.visual.height]),onStage:s=>stages.push(s),onCutEnd:kind=>ended.push(kind),playScene:id=>{played.push(id);return new Promise(resolve=>{closeTalk=resolve;});},introduced:()=>intro});
 const step=chapter1.QUESTS.find(q=>q.id==='M08').steps[0];
 const player={position:{x:29,y:0,z:-20}};
 const frame=(dt=.1,map='witch-cave',s=step)=>fight.update(dt,{mapId:map,step:s,player});
 const tick=async(n,dt=.1)=>{for(let i=0;i<n;i++){frame(dt);for(let k=0;k<4;k++)await Promise.resolve();}};
 return {document,foe,battle,camera,suspended,said,stages,played,fight,step,frame,tick,scene,engine,calls,hidden,ended,close:()=>{closeTalk?.();closeTalk=null;},setIntro:v=>{intro=v;}};
}

test('M08 data: the talk at her altar, two objectives, five-language lines',()=>{
 const step=chapter1.QUESTS.find(q=>q.id==='M08').steps[0];
 assert.equal(step.intro,'elena-start');assert.deepEqual(step.at,{x:29,z:-25.5,radius:11});assert.equal(step.fight.length,2);
 for(const [id,n] of [['elena-start',6],['elena-half',1],['elena-turn',1],['elena-fall',4],['elena-vivian',3],['elena-shroud',3],['elena-gone',1]])assert.equal(chapter1.DIALOGUES[id].length,n,id);
 assert.equal(chapter1.DIALOGUES['elena-end'],undefined,'she is not killed: Vivian takes her (CAVE-DUNGEON-BRIEF)');
 assert.ok(chapter1.DIALOGUES['elena-vivian'].some(l=>l.who==='비비앙')&&chapter1.DIALOGUES['inn-ending'].some(l=>/비비앙/.test(l.text)),'the inn hears who took her');
 // Astra 0024: M08 is done only after her fall plays (a save right after the blow skipped it); a charge that strikes ends there.
 const story=readFileSync(new URL('../src/v03/story.js',import.meta.url),'utf8'),encounter=readFileSync(new URL('../src/elena-encounter.js',import.meta.url),'utf8');
 assert.match(story,/if\(event\.kind==='elena'&&event\.phase===2&&elenaFight\.holdsDefeat\(step\)\)\{heldDefeat=row;return;\}/);
 assert.match(story,/const row=heldDefeat;heldDefeat=null;hud\.holdBanner\(1\.6\);emit\(row\);/);
 assert.match(encounter,/if\(this\.brain\.ringDue&&this\.brain\.repositioning&&this\.locomotion\?\.finish\)\{this\.locomotion\.finish\(this,result\);return stop;\}/);
});

test('stages, the half line, the turn cut and her fall with Vivian',async()=>{
 const r=rig(),saint=r.foe(1,1200);r.battle.encounters.push(saint);
 r.frame();assert.equal(r.fight.stage,0);assert.equal(r.fight.stepText(r.step),null,'facing her: the step text');
 assert.equal(saint.brain.v03Phases,true,'the 0.3 beats are on for her brain');
 r.setIntro(true);r.frame();assert.equal(r.fight.stage,1);assert.equal(r.fight.stepText(r.step),r.step.fight[0]);assert.deepEqual(r.stages,[1]);
 saint.brain.hp=600;r.frame();r.frame();assert.deepEqual(r.said,[['elena-half:0',1.7]],'once, over her head');
 // She falls: the cut holds the hero, pulls the camera back, veils the swap.
 saint.brain.hp=0;r.frame();
 assert.equal(r.fight.cutActive,true);assert.deepEqual(r.suspended,[true]);assert.ok(r.battle.combat.invulnerable>0);assert.ok(r.fight.cameraFocus);
 for(let i=0;i<11;i++)r.frame();
 const veil=r.document.querySelector('.v03-turn-veil');assert.ok(veil?.classList.contains('is-on'),'dark over the swap');
 assert.ok(r.camera.radius>6,'pulled back past the default zoom limit (Astra 0023)');assert.ok(r.camera.upperRadiusLimit>6);
 // The witch stands (BossBattle swapped them): held in her prayer until the cut ends.
 const witch=r.foe(2,1800);r.battle.encounters.splice(0,1,witch);r.battle.residentPhase=2;
 r.frame();assert.equal(typeof witch.storyHold,'function');witch.storyHold(.1);assert.deepEqual(witch.animator.clips,['idle']);
 for(let i=0;i<8;i++)r.frame();
 assert.equal(veil.classList.contains('is-on'),false,'the veil lifts on her');assert.deepEqual(r.said.at(-1),['elena-turn:0',4.5]);
 for(let i=0;i<25&&r.fight.cutActive;i++)r.frame();
 assert.equal(r.fight.cutActive,false);assert.equal(witch.storyHold,null,'her own AI again');assert.equal(r.camera.radius,6,'camera back');
 assert.deepEqual(r.suspended,[true,false]);assert.equal(r.document.querySelector('.v03-turn-veil'),null,'veil removed');
 assert.equal(r.fight.stage,2);assert.equal(r.fight.stepText(r.step),r.step.fight[1]);assert.equal(r.fight.retryPhase(),2,'a restart brings the witch back');
 // Her fall (Vivian's intervention): the saint again where the witch fell, the talk, the rift and Vivian,
 // the shroud, the vanishing; then everything handed back.
 witch.actor.position={x:31,y:0,z:-24};witch.brain.hp=0;await r.tick(1);
 assert.equal(r.fight.cutActive,true);assert.deepEqual(r.suspended.slice(2),[true]);
 assert.equal(r.fight.holdsDefeat(r.step),true,'M08 waits for her fall to play');
 await r.tick(23);assert.ok(r.document.querySelector('.v03-turn-veil').classList.contains('is-on'));
 assert.deepEqual(r.calls,[],'the saint is asked for only once the veil is dark');
 await r.tick(5);assert.deepEqual(r.calls,[{reset:true,phase:1,home:{x:31,z:-24}}]);
 await r.tick(6);const fallen=r.battle.encounters[0];
 assert.equal(typeof fallen.storyHold,'function');fallen.storyHold(.1);assert.equal(fallen.animator.clips.at(-1),'Knock_Down');
 assert.deepEqual(r.played,['elena-fall']);await r.tick(5);assert.deepEqual(r.played,['elena-fall'],'the talk holds the scene');assert.ok(r.camera.beta<1.2,'looks down on the bodies');
 r.close();await r.tick(2);const named=()=>r.scene.transformNodes.map(n=>n.name);
 assert.ok(named().includes('v03-actor-elena-fall-rift')&&named().includes('v03-actor-elena-fall-vivian'),named().join());
 await r.tick(7);assert.deepEqual(r.played,['elena-fall','elena-vivian']);
 r.close();await r.tick(6);assert.ok(named().includes('v03-actor-elena-fall-joachim-shroud'));assert.deepEqual(r.played.at(-1),'elena-shroud');
 // Astra 0026: all that comes after her stands beyond her as seen from the camera (alpha 0: the camera is on +x).
 const node=name=>r.scene.transformNodes.find(n=>n.name===name);
 for(const key of ['rift','vivian','joachim-shroud'])assert.ok(node('v03-actor-elena-fall-'+key).position.x<31,key+' beyond her');
 r.close();await r.tick(16);assert.deepEqual(r.hidden,[1],'the saint goes with Vivian');assert.equal(named().filter(n=>n.startsWith('v03-actor-elena-fall')).length,0,'blocks disposed');
 assert.deepEqual(r.played,['elena-fall','elena-vivian','elena-shroud','elena-gone']);
 r.close(); await r.tick(2);assert.equal(r.fight.cutActive,false);assert.deepEqual(r.suspended.slice(2),[true,false]);
 assert.equal(r.camera.radius,6);assert.equal(r.camera.upperRadiusLimit,6,'the zoom limit is back');assert.equal(r.camera.beta,1.2,'the pitch is back');assert.equal(r.document.querySelector('.v03-turn-veil'),null);
 assert.equal(r.fight.holdsDefeat(r.step),false);assert.deepEqual(r.ended,['turn','fall']);
 assert.equal(r.fight.residentWanted(false),false,'she does not come back to the altar');assert.equal(r.fight.residentWanted(true),false);
 // Leaving the cave lets go of everything; a later visit asks the quest log (M08 done: not wanted).
 r.frame(.1,'monster-forest');assert.equal(r.fight.stage,0);assert.equal(r.fight.retryPhase(),1);assert.equal(r.fight.residentWanted(false),true);
 r.scene.dispose();r.engine.dispose();
});

test('the cut ends at its cap when the witch never comes; nothing outside M08 or the cave',()=>{
 const r=rig(),saint=r.foe(1,1200);r.battle.encounters.push(saint);r.setIntro(true);r.frame();
 saint.brain.hp=0;r.frame();assert.equal(r.fight.cutActive,true);for(let i=0;i<100&&r.fight.cutActive;i++)r.frame();
 assert.equal(r.fight.cutActive,false);assert.deepEqual(r.suspended,[true,false]);assert.equal(r.camera.radius,6);
 const other=rig(),s2=other.foe(1,1200);other.battle.encounters.push(s2);
 other.frame(.1,'witch-cave',{id:'report',type:'talk'});assert.equal(s2.brain.v03Phases,undefined,'not her fight step');
 other.frame(.1,'village');assert.equal(other.fight.stage,0);
});

test('her fall cut short (a stop, a map change) counts nothing; a late saint still lies down (Astra 0026)',async()=>{
 const r=rig(),witch=r.foe(2,1800);r.battle.encounters.push(witch);r.battle.residentPhase=2;r.setIntro(true);
 r.frame();assert.equal(r.fight.stage,2);
 // Slow load: the saint comes only after the old 4 s cap.
 let release;r.battle.activateResident=function(player,options){r.calls.push(options);return new Promise(res=>{release=()=>{const saint=r.foe(1,1200);saint.brain.durations={Knock_Down:2};this.encounters.splice(0,this.encounters.length,saint);res(true);};});};
 witch.brain.hp=0;await r.tick(30);assert.equal(r.calls.length,1);
 await r.tick(50);assert.deepEqual(r.played,[],'still waiting under the veil at 5 s');
 release();await r.tick(8);assert.deepEqual(r.played,['elena-fall']);const saint=r.battle.encounters[0];assert.equal(typeof saint.storyHold,'function');
 r.fight.reset();assert.equal(r.fight.cutActive,false);assert.deepEqual(r.ended,[],'a reset is not her fall playing out');
 assert.equal(r.camera.radius,6);assert.equal(r.camera.beta,1.2);assert.equal(saint.storyHold,null);
 r.scene.dispose();r.engine.dispose();
});
