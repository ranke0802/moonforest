// 2026-12-08 user: the goblin shaman needs a poison (or fire) skill with a real effect.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {poisonPools,POISON} from '../src/v03/poison-pool.js';

test('a landed spell leaves a pool that poisons the warrior standing in it, then goes; three slots at most',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);let frame=0;scene.getFrameId=()=>frame++;
 const pools=poisonPools(scene).retain();assert.equal(poisonPools(scene),pools,'one set per scene');
 const owner={active:true,brain:{hp:10},ticks:[],poisonPlayer(d){this.ticks.push(d);}};
 const player={position:{x:.5,y:0,z:0}};
 const slot=pools.spawn(owner,0,0,0);assert.equal(slot.disc.isVisible,true);
 for(let t=0;t<2;t+=.1)pools.update(.1,player);
 assert.equal(owner.ticks.length,4,'twice a second');assert.ok(owner.ticks.every(d=>d===POISON.damage));
 player.position.x=3;for(let t=0;t<1;t+=.1)pools.update(.1,player);assert.equal(owner.ticks.length,4,'outside: nothing');
 for(let t=0;t<1;t+=.1)pools.update(.1,player);assert.equal(slot.disc.isVisible,false,'gone after its time');assert.equal(slot.owner,null);
 for(let i=0;i<5;i++)pools.spawn(owner,i,0,0);assert.equal(pools.slots.filter(s=>s.owner).length,3);
 pools.release(owner);assert.equal(pools.slots.filter(s=>s.disc.isVisible).length,0,'a dying shaman takes its pools');
 const same=scene.getFrameId;scene.getFrameId=()=>7;pools.spawn(owner,0,0,0);player.position.x=0;
 for(let i=0;i<20;i++)pools.update(.1,player);assert.ok(owner.ticks.length<=5,'one update per frame whoever calls');scene.getFrameId=same;
 const meshes=scene.meshes.length;assert.ok(meshes>=3);
 const second=poisonPools(scene).retain();assert.equal(second,pools);pools.unuse();assert.equal(scene.meshes.length,meshes,'still held');
 second.unuse();assert.equal(scene.meshes.length,0,'the last shaman frees it');assert.notEqual(poisonPools(scene),pools,'a fresh set after');
 scene.dispose();
 engine.dispose();
});

test('the shaman launches the poison, ticks it on the warrior and releases it on death and hide',()=>{
 const source=readFileSync(new URL('../src/v03/chapter-enemy-encounter.js',import.meta.url),'utf8');
 assert.match(source,/this\.poison\?\.spawn\(this,this\.aim\.x,this\.aim\.y,this\.aim\.z\)/);
 assert.match(source,/if\(!b\.hp\)\{this\.cancelShot\(\);this\.poison\?\.release\(this\);/);
 assert.match(source,/if\(enc\.poison\)\{enc\.poison\.release\(enc\);enc\.poison\.unuse\(\);enc\.poison=null;\}/,'a freed shaman lets go of the set');
 assert.match(source,/hide\(\)\{this\.restoreWatchGaze\(\);this\.cancelShot\(\);this\.poison\?\.release\(this\);super\.hide\(\);\}/);
 assert.match(source,/if\(!arrow\)\{this\.poison=poisonPools\(scene\)\.retain\(\);this\.poison\.warm\(\);\}/,'the pool shaders are asked for behind the loading cover');
});
