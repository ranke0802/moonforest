import test from 'node:test';
import assert from 'node:assert/strict';
import {CaveNavigation} from '../src/witch-cave-navigation.js';
import {createAuthoredPlacementNavigation} from '../src/authored-placement-navigation.js';
import {CAVE_GATE,createCaveGate} from '../src/v03/cave-gate.js';
import {PROP_VISUALS} from '../src/v03/placeholder-actor.js';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';

const store=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),m};};
const CAVE_LIMIT=74;// map-route.js CAVE_RADIUS
const len=path=>path.reduce((sum,p,i)=>i?sum+Math.hypot(p.x-path[i-1].x,p.z-path[i-1].z):0,0);

function fixture(t){
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});
 const base=new CaveNavigation([]),world={scene,ground:{},navigation:base,terrain:{heightAt:()=>0},villagePrepared:{assets:new Map()}};
 const guides=[],sounds=[],journey=store();
 const gate=createCaveGate({api:{world,playSound:id=>sounds.push(id)},hud:{guide:text=>guides.push(text)},t:key=>key,storage:()=>journey});
 return {scene,world,base,gate,guides,sounds,journey};
}

test('the west bars shut the west route at its bend; the winch inside opens them for good',t=>{
 const {scene,world,base,gate,guides,sounds,journey}=fixture(t);gate.bind('slot-1');
 const meshes=scene.meshes.length;
 const outside={x:CAVE_GATE.x+.55,z:CAVE_GATE.z+1.5},inside={x:CAVE_GATE.x+.55,z:CAVE_GATE.z-1.5};
 assert.equal(base.segmentClear(outside,inside,.4),true,'the corridor is open without the gate');
 gate.update(1/60,{mapId:'witch-cave',player:{x:-42,z:43}});
 assert.notEqual(world.navigation,base,'the gate wraps the map navigation');
 assert.equal(world.navigation.segmentClear(outside,inside,.4),false,'the bars block the corridor');
 assert.ok(scene.meshes.length>meshes,'stand-ins drawn while the cave models are not loaded');
 // The way from the entrance to the refuge now goes round by the east.
 const shut=world.navigation.path({x:-42,z:43},{x:-30,z:19},.4,CAVE_LIMIT),open=base.path({x:-42,z:43},{x:-30,z:19},.4,CAVE_LIMIT);
 assert.ok(open?.length&&len(open)<32,'west route length '+len(open));
 assert.ok(!shut?.length||len(shut)>len(open)+15,'shut: '+(shut?.length?len(shut):'no path'));
 // From outside the bars: told once that they open from within; no prompt.
 gate.update(1/60,{mapId:'witch-cave',player:outside});gate.update(1/60,{mapId:'witch-cave',player:outside});
 assert.deepEqual(guides,['caveGate.locked']);assert.equal(gate.near,false);assert.equal(gate.turn(),false);
 // At the winch on the refuge side: E turns it.
 gate.update(1/60,{mapId:'witch-cave',player:{x:CAVE_GATE.winch.x+1.2,z:CAVE_GATE.winch.z}});
 assert.equal(gate.near,true);assert.equal(gate.prompt.act,'push');
 assert.equal(gate.turn(),true);assert.equal(journey.getItem('slot-1:cave-gate'),'1');assert.ok(sounds.includes('block'));
 for(let i=0;i<120;i++)gate.update(1/60,{mapId:'witch-cave',player:inside});
 assert.equal(world.navigation.segmentClear(outside,inside,.4),true,'open bars let the warrior through');
 assert.equal(gate.near,false,'nothing more to turn');
 // Leaving the cave lets go of everything; a later visit finds it open from the save.
 gate.update(1/60,{mapId:'monster-forest',player:null});
 assert.equal(world.navigation,base);assert.equal(scene.meshes.length,meshes,'nothing left in the scene');
 const again=createCaveGate({api:{world},hud:{},t:k=>k,storage:()=>journey});again.bind('slot-1');
 again.update(1/60,{mapId:'witch-cave',player:outside});
 assert.equal(world.navigation.segmentClear(outside,inside,.4),true);again.dispose();
 assert.equal(scene.meshes.length,meshes);
});

test('a cleared cave keeps the gate open; a new game shuts it again',t=>{
 const {world,base,gate,journey}=fixture(t);journey.setItem('slot-2:cave-gate','1');
 gate.bind('slot-2',true);assert.equal(journey.getItem('slot-2:cave-gate'),null);
 const outside={x:CAVE_GATE.x+.55,z:CAVE_GATE.z+1.5},inside={x:CAVE_GATE.x+.55,z:CAVE_GATE.z-1.5};
 gate.update(1/60,{mapId:'witch-cave',player:null,cleared:true});
 assert.equal(world.navigation.segmentClear(outside,inside,.4),true);
 gate.dispose();assert.equal(world.navigation,base);
 assert.ok(PROP_VISUALS['cave-gate-leaf']&&PROP_VISUALS['cave-winch'],'stand-ins are registered');
});

test('opening the gate after an external navigation wrap (e.g. destruction) leaves no invisible closed bar collider',t=>{
 const {world,gate}=fixture(t);gate.bind('slot-3');
 const outside={x:CAVE_GATE.x+.55,z:CAVE_GATE.z+1.5},inside={x:CAVE_GATE.x+.55,z:CAVE_GATE.z-1.5};
 gate.update(1/60,{mapId:'witch-cave',player:{x:-42,z:43}});
 assert.equal(world.navigation.segmentClear(outside,inside,.4),false,'bars shut before destruction');
 // Simulate destruction-world wrapping world.navigation while the gate bars are closed.
 world.navigation=createAuthoredPlacementNavigation(world.navigation,[],'destruction-1',{force:true});
 assert.equal(world.navigation.segmentClear(outside,inside,.4),false,'bars stay shut across external wrap');
 gate.update(1/60,{mapId:'witch-cave',player:{x:CAVE_GATE.winch.x+1.2,z:CAVE_GATE.winch.z}});
 assert.equal(gate.turn(),true);
 for(let i=0;i<120;i++)gate.update(1/60,{mapId:'witch-cave',player:inside});
 assert.equal(world.navigation.obstacles.some(o=>o.id==='v03-cave-gate-bars'),false,'closed bar collider removed');
 assert.equal(world.navigation.obstacles.some(o=>o.id==='v03-cave-gate-leaf-open-e'),true,'east open leaf collider registered');
 assert.equal(world.navigation.segmentClear(outside,inside,.4),true,'corridor passes freely after opening');
 gate.dispose();
});
