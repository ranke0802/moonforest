// 2026-11-30 (user): a heavy may fill while another motion plays, but it fires only if the button is
// still down when that motion ends. Let go before, and the filled heavy is dropped; the next press
// starts fresh. 0.3 only (story.js sets controller.heldHeavyOnly); 0.2 keeps its buffered heavy.
import test from 'node:test';
import assert from 'node:assert/strict';
import {WarriorV2Controller} from '../src/warrior-v2.js';

const durations={idle:2,run:1,slash:1.5,attack:3,judgment:4.33,shieldPush:2.37,dodge:2.46};
function fixture(kind,heldHeavyOnly=true){
 let now=0;const c=new WarriorV2Controller({durations,holdNow:()=>now,staminaEnabled:false});c.heldHeavyOnly=heldHeavyOnly;if(kind)c.startAttack(kind);
 const step=ms=>{now+=ms;c.update(ms/1000,{x:0,y:0});};
 return {c,step,advance:ms=>{now+=ms;},press:()=>c.setAttackHeld(true),release:()=>c.setAttackHeld(false)};
}
const settle=f=>{for(let i=0;i<120&&f.c.action;i++)f.step(100);for(let i=0;i<10;i++)f.step(100);};

test('let go before the motion in front ends: the filled heavy is dropped, the next press is fresh',()=>{
 for(const kind of ['slash','attack','dodge'])for(const frames of [true,false]){
  const f=fixture(kind),c=f.c;f.press();
  if(frames){f.step(300);f.step(300);assert.equal(c.queuedAttack,'judgment','filled behind '+kind);}else f.advance(600);
  f.release();
  assert.equal(c.queuedAttack,null,`${kind}: released while ${kind} still plays`);
  settle(f);assert.equal(c.serial,1,`${kind}: no heavy after the motion`);assert.equal(c.action,null);
  // A new press is its own: a tap is a normal attack.
  f.press();f.step(50);f.release();f.step(16);
  assert.equal(c.serial,2);assert.notEqual(c.action?.state,'judgment',`${kind}: the tap after is a normal attack`);
 }
});

test('kept held until the motion ends: the heavy fires; with nothing in front, a filled hold fires as before',()=>{
 for(const kind of ['slash','attack','dodge']){
  const f=fixture(kind),c=f.c;f.press();f.step(300);f.step(300);assert.equal(c.queuedAttack,'judgment');
  for(let i=0;i<120&&c.serial<2;i++)f.step(100);
  assert.equal(c.action?.state,'judgment',kind);f.release();settle(f);assert.equal(c.serial,2,'one hold, one heavy');
 }
 const f=fixture(null),c=f.c;f.press();f.advance(700);f.release();f.step(16);
 assert.equal(c.action?.state,'judgment','nothing in front: a hold that filled before the release still fires');
});

test('0.2 keeps its buffered heavy (released before the motion ends still fires)',()=>{
 const f=fixture('slash',false),c=f.c;f.press();f.step(300);f.step(300);f.release();
 assert.equal(c.queuedAttack,'judgment');for(let i=0;i<120&&c.serial<2;i++)f.step(100);assert.equal(c.action?.state,'judgment');
});
