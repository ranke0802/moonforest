// Where the hero comes back after dying in a fight (src/combat-return.js, main.js resetBeforeCombat).
import test from 'node:test';
import assert from 'node:assert/strict';
import {combatReturnPoint} from '../src/combat-return.js';
import {setWorldCharacter,ARENA_RADIUS} from '../src/world-limits.js';

// A flat floor with one wall along x=5 (from z=-20 to z=20). Points past it are free but behind the wall.
const walled={
  free(p,radius){return Math.abs(p.x-5)>radius+.1;},
  segmentClear(a,b){return (a.x-5)*(b.x-5)>0;},
};
const limit=()=>100;

test('outside every ring, or with no foes, the hero returns to where they stood',()=>{
  assert.deepEqual(combatReturnPoint(walled,{x:-30,z:0},[{x:0,z:0,combatRadius:9,watchRadius:14}],.42,limit),{x:-30,z:0});
  assert.deepEqual(combatReturnPoint(walled,{x:1,z:2},[],.42,limit),{x:1,z:2});
});

test('inside a ring the hero moves out of it, never through a wall, and onto floor with room',()=>{
  const start={x:3,z:0},ring={x:0,z:0,combatRadius:9,watchRadius:14};
  const p=combatReturnPoint(walled,start,[ring],.42,limit);
  assert.ok(Math.hypot(p.x,p.z)>=ring.combatRadius+1.6,'outside the combat ring');
  assert.ok(p.x<5,'on the side of the wall where the hero stood');
  assert.ok(walled.free(p,.42+.6),'with room to spare');
});

test('with no reachable open floor outside the ring, the hero stays where they stood',()=>{
  const closed={free:()=>true,segmentClear:()=>false};
  assert.deepEqual(combatReturnPoint(closed,{x:2,z:1},[{x:0,z:0,combatRadius:9,watchRadius:14}],.42,limit),{x:2,z:1});
});

test("Elena's room: dying anywhere around her never returns the hero against the altar behind Joachim's coffin",async()=>{
  setWorldCharacter('warrior-v5');
  const {mapNavigation}=await import('../src/world.js');
  const nav=mapNavigation({cave:true,gameplayV03:true}),R=.42,L=ARENA_RADIUS;
  const elena={x:29,z:-25.5},altar={x:29,z:-39.5};
  let checked=0;
  for(const combatRadius of [9,10.5])for(let a=0;a<360;a+=10)for(const r of [2,5,8,10]){
    const start={x:elena.x+Math.sin(a*Math.PI/180)*r,z:elena.z+Math.cos(a*Math.PI/180)*r};
    if(!nav.free(start,R,L))continue;
    checked++;
    const p=combatReturnPoint(nav,start,[{...elena,combatRadius,watchRadius:combatRadius+5}],R,()=>L);
    const where=`start ${start.x.toFixed(1)},${start.z.toFixed(1)} -> ${p.x.toFixed(1)},${p.z.toFixed(1)}`;
    assert.ok(nav.free(p,R+.6,L),'room to spare: '+where);
    assert.ok(nav.segmentClear(start,p,R),'reachable in a straight line: '+where);
    assert.ok(Math.hypot(p.x-elena.x,p.z-elena.z)>=combatRadius+1.6,'outside her ring: '+where);
    if(Math.hypot(start.x-altar.x,start.z-altar.z)>8)assert.ok(Math.hypot(p.x-altar.x,p.z-altar.z)>=5.5,'not against the altar: '+where);
  }
  assert.ok(checked>100,'enough places checked: '+checked);
});
