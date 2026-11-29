// 2026-11-29 (user-approved draft): Elena's fight in beats — talk, saint, a short cut, witch, fall.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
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

test('0.3 phase two: from 30 % a charge is followed by the ring of loss, outside the rotation',()=>{
 const witch=new ElenaBrain({},{mourning:true});witch.v03Phases=true;
 witch.moveKind='charge';witch.finishReposition();assert.equal(witch.spell.pattern,MOURNING_SPELLS[0].pattern,'above 30 % the rotation goes on');
 const turn=witch.nextSpell;witch.hp=witch.maxHp*.3;witch.moveKind='charge';witch.finishReposition();
 assert.equal(witch.spell.pattern,'ring');assert.equal(witch.nextSpell,turn,'the combo does not skip the rotation');
 witch.moveKind='walk';witch.finishReposition();assert.equal(witch.spell.pattern,MOURNING_SPELLS[turn%MOURNING_SPELLS.length].pattern);
 const plain=new ElenaBrain({},{mourning:true});plain.hp=plain.maxHp*.2;plain.moveKind='charge';plain.finishReposition();assert.equal(plain.spell.pattern,MOURNING_SPELLS[0].pattern,'0.2: no combo');
});

function rig(){
 const {document}=parseHTML('<html><body></body></html>');
 const foe=(phase,hp)=>({kind:'elena',phase,active:true,engaged:false,risesAgain:phase===1,onTransform:phase===1?()=>{}:undefined,
  brain:{hp,maxHp:hp,idle:'idle'},actor:{position:{x:29,y:0,z:-25.5}},animator:{clips:[],transition(c){this.clips.push(c);},update(){}}});
 const battle={encounters:[],combat:{invulnerable:0},residentPhase:1,combatCount:0};
 const camera={radius:6,target:{x:20,y:1,z:-20}},suspended=[],said=[],stages=[],played=[];let intro=false;
 const api={battle,world:{camera},input:{setSuspended:on=>suspended.push(on)}};
 const fight=createElenaFight({api,doc:document,line:(id,i)=>`${id}:${i}`,say:(m,text)=>said.push([text,m.visual.height]),onStage:s=>stages.push(s),playLines:id=>played.push(id),introduced:()=>intro});
 const step=chapter1.QUESTS.find(q=>q.id==='M08').steps[0];
 const frame=(dt=.1,map='witch-cave',s=step)=>fight.update(dt,{mapId:map,step:s});
 return {document,foe,battle,camera,suspended,said,stages,played,fight,step,frame,setIntro:v=>{intro=v;}};
}

test('M08 data: the talk at her altar, two objectives, five-language lines',()=>{
 const step=chapter1.QUESTS.find(q=>q.id==='M08').steps[0];
 assert.equal(step.intro,'elena-start');assert.deepEqual(step.at,{x:29,z:-25.5,radius:11});assert.equal(step.fight.length,2);
 assert.equal(chapter1.DIALOGUES['elena-start'].length,4);for(const id of ['elena-half','elena-turn'])assert.equal(chapter1.DIALOGUES[id].length,1);assert.equal(chapter1.DIALOGUES['elena-end'].length,2);
});

test('stages, the half line, the turn cut and the fall',()=>{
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
 assert.ok(r.camera.radius>6);
 // The witch stands (BossBattle swapped them): held in her prayer until the cut ends.
 const witch=r.foe(2,1800);r.battle.encounters.splice(0,1,witch);r.battle.residentPhase=2;
 r.frame();assert.equal(typeof witch.storyHold,'function');witch.storyHold(.1);assert.deepEqual(witch.animator.clips,['idle']);
 for(let i=0;i<8;i++)r.frame();
 assert.equal(veil.classList.contains('is-on'),false,'the veil lifts on her');assert.deepEqual(r.said.at(-1),['elena-turn:0',4.5]);
 for(let i=0;i<25&&r.fight.cutActive;i++)r.frame();
 assert.equal(r.fight.cutActive,false);assert.equal(witch.storyHold,null,'her own AI again');assert.equal(r.camera.radius,6,'camera back');
 assert.deepEqual(r.suspended,[true,false]);assert.equal(r.document.querySelector('.v03-turn-veil'),null,'veil removed');
 assert.equal(r.fight.stage,2);assert.equal(r.fight.stepText(r.step),r.step.fight[1]);assert.equal(r.fight.retryPhase(),2,'a restart brings the witch back');
 // Her fall: the last two lines once, a moment after.
 witch.brain.hp=0;for(let i=0;i<20;i++)r.frame();assert.deepEqual(r.played,['elena-end']);
 // Leaving the cave lets go of everything.
 r.frame(.1,'monster-forest');assert.equal(r.fight.stage,0);assert.equal(r.fight.retryPhase(),1);
});

test('the cut ends at its cap when the witch never comes; nothing outside M08 or the cave',()=>{
 const r=rig(),saint=r.foe(1,1200);r.battle.encounters.push(saint);r.setIntro(true);r.frame();
 saint.brain.hp=0;r.frame();assert.equal(r.fight.cutActive,true);for(let i=0;i<100&&r.fight.cutActive;i++)r.frame();
 assert.equal(r.fight.cutActive,false);assert.deepEqual(r.suspended,[true,false]);assert.equal(r.camera.radius,6);
 const other=rig(),s2=other.foe(1,1200);other.battle.encounters.push(s2);
 other.frame(.1,'witch-cave',{id:'report',type:'talk'});assert.equal(s2.brain.v03Phases,undefined,'not her fight step');
 other.frame(.1,'village');assert.equal(other.fight.stage,0);
});
