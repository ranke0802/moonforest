import test from 'node:test';import assert from 'node:assert/strict';import {Vector3} from '@babylonjs/core';
import {createAuthoredMonsterRuntime} from '../src/authored-monster-runtime.js';import {emptyMonsterSpawns} from '../src/monster-spawn-document.js';
const tick=()=>new Promise(r=>setImmediate(r)),row=(id,extra={})=>({id,definitionId:'hooded-goblin.standard',groupId:'pack',spawnMode:'start',respawn:true,rewardEnabled:true,x:id==='a'?5:8,z:0,yaw:0,delaySeconds:5,randomRadius:2,drop:{assetId:'',effectEnabled:false},...extra});
test('game runtime stages a group, honors rewards, persists permanent kills, and releases old maps',async()=>{
 const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},world={mapId:'village',terrain:{heightAt:()=>0},navigation:{free:()=>true}},battle={encounters:[]},player={position:new Vector3(0,0,0)},state={ready:true,dead:false,paused:false},defeats=[];let instance,callbacks,serial=0;
 const Factory=options=>{callbacks=options;const factory=()=>{};factory.dispose=()=>{};return factory;};
 class Population{constructor(options){this.options=options;this.entries=[];instance=this;}setPaused(){}update(){}diagnostics(){return {entries:this.entries.length};}async spawn(_id,context){const record={state:'active',flags:{death:false},spawnContext:context,gone:false};const encounter={active:true,actor:{position:context.position},radius:.34};record.adapter={id:'mock-'+(++serial),encounter,reveal(){battle.encounters.push(encounter);return true;},snapshot:()=>({corpseGone:record.gone})};this.entries.push(record);return record;}observe(){for(const r of this.entries)if(r.kill&&!r.flags.death){r.flags.death=true;this.options.onDeath(r);}}recycle(record){record.state='dormant';battle.encounters=battle.encounters.filter(x=>x!==record.adapter.encounter);}leaveMap(){for(const r of this.entries)this.recycle(r);this.entries=[];}dispose(){this.leaveMap();}}
 const runtime=createAuthoredMonsterRuntime({world,battle,getPlayer:()=>player,getState:()=>state,storage,Factory,Population,onDefeat:(event,config)=>defeats.push([event.actorId,config.rewardEnabled])});const doc=emptyMonsterSpawns();doc.maps.village=[row('a',{respawn:false,rewardEnabled:false}),row('b',{respawn:false})];runtime.replace(doc);runtime.beforeBattle(0,player);await tick();assert.equal(battle.encounters.length,2);callbacks.onDefeat({actorId:instance.entries[0].adapter.id});assert.deepEqual(defeats[0],[instance.entries[0].adapter.id,false]);instance.entries[0].kill=true;instance.entries[0].gone=true;runtime.afterBattle(player);assert.equal(JSON.parse(memory.get('moonforest-monster-spawn-deaths-v1')).village[0],'a');instance.entries[1].kill=true;instance.entries[1].gone=true;runtime.afterBattle(player);assert.equal(runtime.inspect().groups[0].state,'complete');runtime.leaveMap();runtime.beforeBattle(0,player);await tick();assert.equal(battle.encounters.length,0);runtime.dispose();
});

test('0.3 releases off-map held species on map departure and title return, while keeping same-map species warm',async()=>{
 const world={mapId:'great-plains',gameplayV03:true,terrain:{heightAt:()=>0},navigation:{free:()=>true}},battle={encounters:[]},player={position:new Vector3(0,0,0)},state={ready:true,dead:false,paused:false};
 const held=new Map(),released=[];
 const Factory=()=>{const f=()=>{};f.retain=def=>{const id=def.actorDefinitionId;held.set(id,(held.get(id)??0)+1);return {ready:Promise.resolve(),release(){released.push(id);held.delete(id);}};};f.dispose=()=>{};return f;};
 class EmptyPop{setPaused(){}update(){}observe(){}recycle(){}leaveMap(){}dispose(){}diagnostics(){return {entries:0};}}
 const doc=emptyMonsterSpawns();
 doc.maps['great-plains']=[row('w1',{definitionId:'alpha-wolf.r8',groupId:'g1'}),row('b1',{definitionId:'guardian-bear.standard',groupId:'g2'})];
 const runtime=createAuthoredMonsterRuntime({world,battle,getPlayer:()=>player,getState:()=>state,storage:{getItem:()=>null,setItem(){}},defaultDocument:doc,defaultRevision:'r-test',Factory,Population:EmptyPop});
 await runtime.preload();
 assert.deepEqual([...held.keys()].sort(),['alpha-wolf.r8','guardian-bear.standard']);
 runtime.leaveMap('great-plains');
 assert.equal(held.size,2);assert.equal(released.length,0);
 runtime.leaveMap('village');
 assert.equal(held.size,0);assert.deepEqual(released.sort(),['alpha-wolf.r8','guardian-bear.standard']);
 world.mapId='great-plains';await runtime.preload();
 assert.equal(held.size,2);
 runtime.deactivate();
 assert.equal(held.size,0);
 runtime.dispose();
});

test('a den the story keeps empty is neither fetched nor filled, and fills once the story lets it (chapter 2: no bear on the plains)',async()=>{
 const world={mapId:'great-plains',gameplayV03:true,terrain:{heightAt:()=>0},navigation:{free:()=>true}},battle={encounters:[]},player={position:new Vector3(0,0,0)},state={ready:true,dead:false,paused:false},held=[],spawned=[];let away=new Set(['g2']);
 const Factory=()=>{const f=()=>{};f.retain=def=>{held.push(def.actorDefinitionId);return {ready:Promise.resolve(),release(){}};};f.dispose=()=>{};return f;};
 class Pop{constructor(){this.entries=[];}setPaused(){}update(){}observe(){}recycle(){}leaveMap(){}dispose(){}diagnostics(){return {entries:0};}async spawn(id,context){spawned.push(context.row.groupId);const record={state:'active',flags:{death:false},spawnContext:context,definition:{actorDefinitionId:id},adapter:{encounter:{active:true,actor:{position:new Vector3(0,0,0),setEnabled(){}},brain:{hp:1}}}};this.entries.push(record);return record;}}
 const doc=emptyMonsterSpawns();doc.maps['great-plains']=[row('w1',{definitionId:'alpha-wolf.r8',groupId:'g1'}),row('b1',{definitionId:'guardian-bear.standard',groupId:'g2'})];
 const runtime=createAuthoredMonsterRuntime({world,battle,getPlayer:()=>player,getState:()=>state,storage:{getItem:()=>null,setItem(){}},defaultDocument:doc,defaultRevision:'r-test',barred:id=>away.has(id),Factory,Population:Pop});
 await runtime.preload();assert.deepEqual(held,['alpha-wolf.r8']);
 const play=async n=>{for(let i=0;i<n;i++){runtime.beforeBattle(.5,player,'great-plains');runtime.afterBattle?.(.5,player,'great-plains');await tick();await tick();}};
 await play(20);assert.deepEqual([...new Set(spawned)],['g1']);
 away=new Set();await play(20);assert.ok(spawned.includes('g2'));runtime.dispose();
});
