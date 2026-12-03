import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {blockBodies,NPC_BODY_RADIUS} from '../src/v03/body-block.js';

// 2026-12-03 (user): "플레이어가 모든 npc 몬스터 관통해서 지나가지 않도록 해줘."
const walk=(from,step,bodies,frames)=>{const at={...from},before={x:0,z:0};let closest=Infinity;for(let i=0;i<frames;i++){before.x=at.x;before.z=at.z;at.x+=step.x;at.z+=step.z;blockBodies(at,before,bodies,bodies.length/3);for(let b=0;b<bodies.length;b+=3)closest=Math.min(closest,Math.hypot(at.x-bodies[b],at.z-bodies[b+1])-bodies[b+2]);}return {at,closest};};

test('a walk straight at a body stops on its edge and a walk past its shoulder slides round',()=>{
 const body=[0,0,.32+NPC_BODY_RADIUS];
 const straight=walk({x:-3,z:0},{x:.1,z:0},body,80);
 assert.ok(Math.abs(Math.hypot(straight.at.x,straight.at.z)-body[2])<1e-6,'held on the edge');assert.ok(straight.at.x<0,'never through');
 const shoulder=walk({x:-3,z:.2},{x:.1,z:0},body,120);
 assert.ok(shoulder.at.x>2,'slid round and went on');assert.ok(shoulder.closest>-1e-6,'without entering the body');
});

test('inside a body already he can leave or turn but not go deeper',()=>{
 const body=[0,0,1],at={x:.5,z:0},before={x:.5,z:0};
 at.x=.3;assert.equal(blockBodies(at,before,body,1),1);assert.ok(Math.abs(Math.hypot(at.x,at.z)-.5)<1e-9,'no deeper');
 before.x=at.x;before.z=at.z;at.x=.9;assert.equal(blockBodies(at,before,body,1),0);assert.equal(at.x,.9,'out is free');
 const turn={x:.5*Math.cos(.3),z:.5*Math.sin(.3)},from={x:.5,z:0};assert.equal(blockBodies(turn,from,body,1),0,'sideways at the same depth is free');
});

test('two bodies side by side leave no way between them and the list is not written to',()=>{
 const bodies=[0,.55,.62,0,-.55,.62],copy=[...bodies];
 const through=walk({x:-3,z:0},{x:.08,z:0},bodies,200);
 assert.ok(through.at.x<0,'the gap is narrower than the warrior');assert.deepEqual(bodies,copy);
 assert.equal(blockBodies({x:5,z:5},{x:5,z:5},bodies,0),0);
});

test('the game solves bodies before the map solids; clues, the fallen driver, held story foes and a gallop charge are left out',()=>{
 const story=readFileSync(new URL('../src/v03/story.js',import.meta.url),'utf8'),main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),riding=readFileSync(new URL('../src/v03/riding-horse.js',import.meta.url),'utf8');
 assert.match(main,/if\(world\.gameplayV03\)world\.v03\?\.blockBodies\?\.\(actor\.position,previous,[^\n]+\n[^\n]*jumpSurfaces\?\.constrain/);
 assert.match(story,/if\(!started\|\|disposed\|\|scene\.active\|\|lift\.holding\|\|elenaFight\.cutActive\)return 0;/);
 assert.match(story,/if\(member\.npc\.clue===true\|\|member===fallen\.member\)continue;/);
 assert.match(story,/if\(monsters&&!api\.world\.riding\?\.galloping\)/);
 assert.match(story,/if\(!at\|\|!foe\.brain\|\|foe\.storyHold\|\|!isEnemySolid\(foe\)\)continue;/);
 assert.match(riding,/get galloping\(\)\{return gallopRemaining>0;\}/);
});
