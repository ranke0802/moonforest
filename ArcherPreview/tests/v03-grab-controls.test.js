import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WolfV02Grab} from '../src/wolf-v02-grab.js';
import {PlaygroundInput} from '../src/input.js';

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const part=(a,b)=>main.slice(main.indexOf(a),main.indexOf(b,main.indexOf(a)));
function fixture(){
 const world={gameplayV03:true,v03:{},scene:{}},player={},sounds=[];
 const controller={captured:false,jump:{},dodge(){throw Error('unexpected dodge');},requestJump(){throw Error('unexpected jump');},setAttackHeld(){throw Error('unexpected attack');}};
 const encounter={world,combat:{},active:true,playerAlive:true,player,brain:{combatClock:0,serial:1,ramPawBraced:true,requestRetreat(){}},v02Ram:{authorized:true,proneValid:true,cancel(){}}};
 const grab=new WolfV02Grab(encounter,{onControl(held){controller.captured=held;encounter.combat.grabOwner=held?encounter:null;}});
 assert.ok(grab.startMaul(player));
 const boss={active:true,playerHp:500,playerAlive:true,get canEscapeGrab(){return grab.canEscape;},escapeGrab(){return grab.escape();}};
 const input={suspended:false,value:()=>({x:0,y:0})},audio={play:key=>sounds.push(key)};
 const actions=Function('world','controller','boss','input','audio',
  'const ready=true,elenaReview=null,isV2=()=>true,attackSources=new Set(),attackPointerTypes=new Map();'+
  part('const allowed=','function startDefense(')+part('function startDefense(','function resetBeforeBoss(')+
  part('function consumeGrabPress(','function isHudAttackHeld(')+'return actions;')(world,controller,boss,input,audio);
 return {world,controller,encounter,grab,sounds,actions};
}
test('Space and J contribute to one maul escape; Shift, held key repeats and releases do not',t=>{
 const f=fixture();t.mock.method(f.actions,'cancelAttackInput',()=>{});
 const keyboard=Object.create(PlaygroundInput.prototype);
 keyboard.callbacks=f.actions;keyboard.keys=new Set();keyboard.suspended=false;
 const old=globalThis.document;globalThis.document={querySelector:()=>null};
 t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old;});
 const press=(code,repeat=false)=>keyboard.keyDown({type:'keydown',code,repeat,target:{tagName:'CANVAS'},preventDefault(){}});
 f.grab.noteMaulHit();f.grab.noteMaulHit();
 press('ShiftLeft');assert.equal(f.grab.tapCount,0);
 for(const [i,code] of ['Space','KeyJ','Space','KeyJ','Space'].entries()){
  f.encounter.brain.combatClock+=.20;
  keyboard.keys.delete(code);press(code);
  if(i<4){assert.equal(f.grab.tapCount,i+1);press(code,true);assert.equal(f.grab.tapCount,i+1);}
 }
 assert.equal(f.controller.captured,false);assert.deepEqual(f.sounds,['grab_escape']);
});
test('touch jump and attack buttons can alternate; the last tap is consumed without queuing a jump or swing',()=>{
 const f=fixture();f.grab.noteMaulHit();f.grab.noteMaulHit();
 assert.match(f.grab.escapePrompt,/점프.*공격/);
 for(let i=0;i<5;i++){
  f.encounter.brain.combatClock+=.22;
  if(i%2)f.actions.jump();
  else {f.actions.setAttackHeld(true,'button:1');f.actions.setAttackHeld(false,'button:1');}
 }
 assert.equal(f.controller.captured,false);assert.deepEqual(f.sounds,['grab_escape']);
});
