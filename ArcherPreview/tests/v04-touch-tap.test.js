// User, 2026-12-28, from his phone: "튜토리얼 안끝난다. 공격 버튼 터치 두 번해도 클리어가 안됨". In his recording the thumb stays 0.15 to 0.2 s
// for a tap and lands beside the middle of the button: every tap opened the stance, and the lesson counted only the second hit of a chain.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {createV03LongswordRuntime} from '../src/v03/v03-longsword-runtime.js';
import {createCoachDrillController} from '../src/v03/story-coach-drill.js';
import {COMBAT_HINTS} from '../src/v03/data/chapter1.js';

const MIDDLE={x:742,y:302};
function hud(type='touch'){
 const {document,Event}=parseHTML(`<html><body><div id="app" data-hud-input="touch"><div class="action-controls"><button id="attack-button" type="button"></button></div></div></body></html>`);
 const button=document.getElementById('attack-button');button.getBoundingClientRect=()=>({left:700,top:260,width:84,height:84,right:784,bottom:344});
 let taps=0;
 const runtime=createV03LongswordRuntime({doc:document,root:document.getElementById('app'),canvas:null,getWorld:()=>null,getPlayer:()=>null,getAnimator:()=>null,getController:()=>null,getCamera:()=>null,getBattle:()=>({combatCount:1}),getScabbard:()=>null,getMoveInput:()=>({x:0,y:0}),isEligible:()=>true,getDoppelganger:()=>null,onTapAttack:()=>{taps++;}});
 const run=s=>{for(let i=0;i<Math.round(s*60);i++)runtime.lever.step(1/60);};run(.1);
 const send=(name,x,y)=>button.dispatchEvent(Object.assign(new Event(name,{bubbles:true,cancelable:true}),{pointerId:5,pointerType:type,button:0,clientX:x,clientY:y}));
 return {runtime,run,send,get taps(){return taps;},get guard(){return runtime.state.currentGuard;},get up(){return !!runtime.state.active;}};
}
test('a thumb that rests a fifth of a second beside the middle and trembles is a tap: it cuts, and no stance opens',()=>{
 for(const [dx,dy] of [[0,0],[0,-26],[22,12],[-24,8]]){
  const h=hud(),x=MIDDLE.x+dx,y=MIDDLE.y+dy;
  for(let tap=1;tap<=3;tap++){
   h.send('pointerdown',x,y);h.run(.07);h.send('pointermove',x+1.5,y-2);h.run(.07);h.send('pointermove',x+3,y+2);h.run(.06);
   assert.equal(h.up,false,`stance at ${dx},${dy}`);h.send('pointerup',x+3,y+2);
   assert.equal(h.taps,tap,`tap ${tap} at ${dx},${dy}`);h.run(.5);
  }
  assert.equal(h.runtime.state.transition?.isStrike??false,false,'no cut from guard to guard came of it');h.runtime.dispose();
 }
});
test('pushed, it is a stance at once; held still, a quarter of a second later',()=>{
 const push=hud();push.send('pointerdown',MIDDLE.x+6,MIDDLE.y-6);push.run(.03);push.send('pointermove',MIDDLE.x+6,MIDDLE.y-40);push.run(.12);
 assert.equal(push.up,true);assert.equal(push.guard,'vom_tag');push.send('pointermove',MIDDLE.x+4,MIDDLE.y+44);push.run(.7);assert.equal(push.guard,'alber','up, then down: the lesson after this one');
 push.send('pointerup',MIDDLE.x+4,MIDDLE.y+44);assert.equal(push.taps,0);push.runtime.dispose();
 const hold=hud();hold.send('pointerdown',MIDDLE.x,MIDDLE.y);hold.run(.2);assert.equal(hold.up,false);hold.run(.12);assert.equal(hold.up,true);hold.send('pointerup',MIDDLE.x,MIDDLE.y);assert.equal(hold.taps,0);hold.runtime.dispose();
});
test('a mouse is read as before: 0.14 s',()=>{
 const h=hud('mouse');h.send('pointerdown',MIDDLE.x,MIDDLE.y);h.run(.1);h.send('pointerup',MIDDLE.x,MIDDLE.y);assert.equal(h.taps,1);h.run(.6);
 h.send('pointerdown',MIDDLE.x,MIDDLE.y);h.run(.18);assert.equal(h.up,true);h.send('pointerup',MIDDLE.x,MIDDLE.y);assert.equal(h.taps,1);h.runtime.dispose();
});

function lesson(){
 const at=COMBAT_HINTS.findIndex(row=>row.id==='attack'),controller={state:'idle',attackIndex:0,action:null},sword={state:{strikeId:3,active:false,transition:{isStrike:true}}};
 const coachState={index:at,moved:0,lastX:null,lastZ:null,alpha:0,shown:0,held:0,nudge:0,nudgeFrom:null,evaded:false,blocked:false};
 const quests={quest:()=>({id:'M00'}),step:()=>({id:'fight'})};
 const drill=createCoachDrillController({api:{world:{mapId:'great-plains',camera:{alpha:0},v03Longsword:sword},battle:{encounters:[],combat:{}},getPlayer:()=>({position:{x:0,y:0,z:0}}),getController:()=>controller,playSound(){}},doc:{documentElement:{dataset:{}}},hud:{setHint(){},setRing(){}},getLog:()=>quests,scene:{active:false},tips:{showing:null},coachState,hintSeconds:40,touch:true,getStarted:()=>true,getContent:()=>({COMBAT_HINTS}),heightAt:()=>0,wolfRunSpeed:()=>6,wolfGait(){},holdWolf(){},releaseWolf(){},feedWolf(){},t:k=>k,flashPoint(){},isCameraControlled:()=>false,reduced:()=>true});
 let id=0;const frames=n=>{for(let i=0;i<n;i++)drill.coach(1/60);};
 return {frames,sword,get at(){return COMBAT_HINTS[coachState.index].id;},swing(kind,index){controller.action={id:++id,state:kind};controller.state=kind;controller.attackIndex=index;sword.state.strikeId++;frames(20);controller.action=null;controller.state='idle';controller.attackIndex=0;frames(1);}};
}
test('the lesson of the two light cuts: any two pass it, however long lies between them',()=>{
 const l=lesson();l.frames(30);assert.equal(l.at,'attack');
 l.swing('slash',1);assert.equal(l.at,'attack','one is not two');l.frames(240);l.swing('slash',1);assert.equal(l.at,'cut','the first of a new chain counts as well');
 l.frames(60);assert.equal(l.at,'cut');l.swing('slash',1);assert.equal(l.at,'cut','and a tap is not the cut from guard to guard, though the line of an old one is still written there');
 const g=lesson();g.frames(5);g.sword.state={strikeId:9,active:true,transition:{isStrike:true}};g.frames(5);assert.equal(g.at,'attack');g.swing('slash',1);assert.equal(g.at,'cut','a cut out of a stance is a blow too');
});
