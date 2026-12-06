import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createDestruction} from '../src/v03/destruction.js';
import {DESTRUCTIBLES} from '../src/v03/data/destructibles.js';

function village(t,prepare=()=>true,preferences){
 const target=DESTRUCTIBLES.find(row=>row.kind==='house');
 const {id,mapId,x,z}=target;
 const record={placement:{id},meshes:[{}],min:{x:x-3,y:0,z:z-3},max:{x:x+3,y:4,z:z+3}};
 const world={mapId,villagePrepared:{records:[record]}};
 const completed=new Set(),publishes=[],poses=[];
 const progress={has:(_,key)=>completed.has(key),destroy:(_,key)=>completed.add(key)};
 const destruction=createDestruction(world,{progress,preferences,visualFactory:()=>({prepare,update(){},dispose(){},collapse(r,d,dir,instant){
  poses.push({id:d.id,instant});return true;}}),publish:(_,ids)=>{publishes.push([...ids]);return true;}});
 destruction.enter();t.after(()=>destruction.dispose());
 return {record,world,id,target,completed,publishes,poses,destruction,feet:{x,y:0,z:z+4}};
}
const finish=()=>new Promise(resolve=>setImmediate(resolve));
const hit=(actionId,heavy=false)=>({actionId,contacts:[{window:{heavy}}]});
test('each swing hurts its designated building once; a slow prepare keeps the standing collision until the rubble can replace it',async t=>{
 let release;const f=village(t,()=>new Promise(r=>{release=r;}));await finish();
 for(let i=1;i<=7;i++){
  assert.equal(f.destruction.melee(f.record,hit(i),f.feet),false);
  assert.equal(f.destruction.melee(f.record,hit(i),f.feet),false);
 }
 assert.equal(f.completed.size,0);
 assert.equal(f.destruction.melee(f.record,hit(8),f.feet),true);
 assert.deepEqual([...f.completed],[f.id]);assert.deepEqual(f.publishes,[[]]);
 release(true);await finish();assert.deepEqual(f.publishes,[[],[f.id]]);assert.equal(f.poses[0].instant,false);
 f.destruction.enter();await finish();release(true);await finish();
 assert.equal(f.poses.at(-1).instant,true);
 f.completed.clear();f.destruction.enter();assert.deepEqual(f.publishes.at(-1),[]);
});
test('the radial impact counts a single action at the nearest face and respects range and intervening walls',async t=>{
 const f=village(t);await finish();
 const shock=(id,x)=>({...hit(id),radialAttack:{center:{...f.feet,x},radius:2.5,impacted:true}});
 f.destruction.impact(shock(1,99));
 f.world.navigation={segmentObstacles:()=>[{id:'other-wall',shape:'circle',radius:1,x:f.feet.x,z:f.feet.z-.5,height:2}]};
 f.destruction.impact(shock(2,f.feet.x));f.world.navigation=null;
 assert.equal(f.destruction.melee(f.record,hit(3),f.feet,true),true);
 assert.equal(f.completed.size,0);f.destruction.impact(shock(3,f.feet.x));assert.deepEqual([...f.completed],[f.id]);
 f.destruction.impact(shock(3,f.feet.x));
 f.destruction.impact(shock(4,f.feet.x));assert.deepEqual([...f.completed],[f.id]);assert.equal(f.poses.length,1);
});
test('a descending wave tests altitude at the prop face, while a wave high above it passes over',t=>{
 const f=village(t),out={};f.world.terrain={heightAt:()=>0};
 f.destruction.waveContact(f.feet.x,f.feet.z+4,0,-1,10,9,0,out);assert.equal(out.id,f.id);
 out.id=null;f.destruction.waveContact(f.feet.x,f.feet.z+4,0,-1,10,9,6,out);assert.equal(out.id,null);
});

test('finishing work from a previous map cannot open a passage in another visit',async t=>{
 let release;const f=village(t,()=>new Promise(r=>{release=r;}));await finish();
 for(let i=1;i<=3;i++)f.destruction.melee(f.record,hit(i,true),f.feet);
 f.destruction.leave();f.world.mapId='great-plains';f.destruction.enter();
 release(true);await finish();assert.deepEqual(f.publishes,[[],[]]);assert.equal(f.poses.length,0);
});

test('a launched monster can collapse the designated building through a component collider, and settled debris takes no further damage',async t=>{
 const f=village(t);await finish();
 const body=(id,strength)=>f.destruction.bodyImpact({obstacle:{id},position:f.feet,strength});
 assert.equal(body('unrelated-house',12),false);assert.equal(body(f.id,1),false);
 assert.equal(body(f.id+'-0',8),false);assert.equal(body(f.id+'-1',8),true);
 assert.deepEqual([...f.completed],[f.id]);assert.equal(body(f.id+'-rubble-0',12),false);
 assert.equal(f.poses.length,1);
});

test('only a damaging blade contact flashes at the struck surface, including a hit before collapse',async t=>{
 const f=village(t);await finish();
 const flashes=[],point={x:4,y:1,z:-26};
 f.world.v03={surfaceImpact:(p,heavy)=>flashes.push([p,heavy])};
 f.destruction.melee(f.record,hit(1),f.feet,false,point);
 f.destruction.melee(f.record,hit(1),f.feet,false,point);
 f.destruction.melee(f.record,hit(2,true),f.feet,false,point);
 f.destruction.melee(f.record,hit(3,true),f.feet,true,point);
 assert.deepEqual(flashes,[[point,false],[point,true]]);
 assert.equal(f.completed.size,0);
});

test('a heavy can reach a designated solid ahead only when it is the nearest blocker',async t=>{
 const f=village(t);await finish();
 const o={id:f.record.placement.id,x:0,z:2,radius:1,height:2};
 const wall={id:'unbreakable',x:0,z:.4,radius:.12,height:2};
 f.world.navigation={segmentObstacles:()=>[o]};
 Object.assign(f.record,{min:{x:-1,y:0,z:1},max:{x:1,y:2,z:3}});
 const feet={x:0,y:0,z:0},near=[f.record];
 assert.equal(f.destruction.forwardContact(near,feet,0).record,f.record);
 assert.equal(f.destruction.forwardContact(near,feet,Math.PI),null);
 f.world.navigation.segmentObstacles=()=>[o,wall];
 assert.equal(f.destruction.forwardContact(near,feet,0),null);
});

// 2026-12-02 (phone video): on the cave's drowned road every swing recoiled from stone. The cliff base had no
// movement collider of its own, so its render box (spanning the floor) stood in for a footprint.
test('a cave rock face or a wide render box without a collider never stops a swing in open floor; a small prop still does',async t=>{
 const record=(id,asset,kind,min,max)=>({placement:{id,asset,kind},meshes:[{}],root:{isEnabled:()=>true,isDisposed:()=>false},min,max});
 const cliff=record('cavern-68','cave-s01-solid-cliff-base','rock',{x:-12,y:-2,z:-12},{x:12,y:6,z:12});
 const hall=record('market-hall','market-stall-long','prop',{x:-6,y:0,z:-6},{x:6,y:3,z:6});
 const crate=record('crate-1','crate-barrel-01','prop',{x:-.3,y:0,z:.6},{x:.3,y:.8,z:1});
 const world={mapId:'witch-cave',authoredPlacements:{records:new Map([[1,cliff],[2,hall],[3,crate]])},navigation:{obstacles:[],segmentObstacles:()=>[]}};
 const destruction=createDestruction(world,{progress:{has:()=>false,destroy(){}},visualFactory:()=>({prepare:()=>true,update(){},dispose(){},collapse:()=>true}),publish:()=>true});
 destruction.enter();t.after(()=>destruction.dispose());await finish();
 const feet={x:0,y:0,z:0};
 assert.equal(destruction.forwardContact([cliff,hall],feet,0),null,'open floor inside the cliff and hall boxes');
 assert.equal(destruction.forwardContact([cliff,hall,crate],feet,0)?.record,crate,'the crate ahead still stops the swing');
 assert.equal(destruction.forwardContact([cliff,hall,crate],feet,Math.PI),null);
});

test('every scenery placement in the four shipping maps except terrain has an attackable kind and persistent identity',async()=>{
 const {mapScenePlacements}=await import('../src/world.js');
 const {prepareFixedLayouts}=await import('../src/fixed-layouts.js');
 const {placementKind,placementIndex,destructionMaps}=await import('../src/v03/placed-destruction.js');
 const {placedProgress,validPlacedProgress}=await import('../src/v03/placed-progress.js');
 await prepareFixedLayouts(['great-plains','village']);
 const values=new Map(),storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
 const first=placedProgress(storage),expected=[];
 for(const map of destructionMaps){
  const grid=placementIndex();
  for(const p of mapScenePlacements(map,true)){
   const r={placement:p,min:{x:p.x-1,y:0,z:p.z-1},max:{x:p.x+1,y:2,z:p.z+1}};
   if(p.asset==='village-plains-outskirts-ground'){assert.equal(placementKind(r),null);continue;}
   assert.ok(placementKind(r),p.id);
   const e={record:r};grid.add(e);
   assert.equal(grid.query(p.x-2,p.z-2,p.x+2,p.z+2,[]).filter(item=>item===e).length,1,p.id);
   assert.ok(first.destroy(map,p.id),map+' '+p.id);expected.push([map,p.id]);
  }
 }
 const reopened=placedProgress(storage);
 assert.ok(expected.every(([map,id])=>reopened.has(map,id)));
 for(const [key,value] of values)assert.ok(validPlacedProgress(key,value));
 assert.ok(values.size<expected.length/4);
 assert.equal(validPlacedProgress('v03-cleared-v1:village:n0:home-','1-9999999'),false);
 assert.equal(reopened.has('village','home-99999'),false);
});

test('the game starts with scenery damage off; a stored choice wins and the old key no longer decides',()=>{
 const world={mapId:'village',scene:null};
 const prefs=new Map([['scenery-destruction-enabled','1']]),preferences={getItem:k=>prefs.get(k)??null,setItem:(k,v)=>prefs.set(k,v)};
 const make=()=>createDestruction(world,{progress:{has:()=>false,destroy(){}},preferences,enabledByDefault:false,visualFactory:()=>({prepare:()=>true,update(){},dispose(){},collapse:()=>true}),publish:()=>true});
 assert.equal(make().enabled,false,'a device that stored the old default starts from the new one');
 const chosen=make();chosen.setEnabled(true);assert.equal(prefs.get('scenery-destruction-enabled-v2'),'1');
 assert.equal(make().enabled,true,'the player\'s own choice is kept');
 make().setEnabled(false);assert.equal(make().enabled,false);
 assert.match(readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),/createDestruction\(world,\{[^}]*enabledByDefault:false/,'the game passes the off default');
});

test('disabling scenery damage blocks every attack source and reloads the option independently of the slot',async t=>{
 const prefs=new Map(),storage={getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)};
 const first=village(t,undefined,storage);assert.ok(first.destruction.enabled);
 first.destruction.setEnabled(false);
 const f=village(t,undefined,storage);await finish();
 assert.equal(f.destruction.enabled,false);
 for(let i=0;i<12;i++){
  f.destruction.melee(f.record,hit(i,true),f.feet);
  f.destruction.waveHit(f.id,f.feet,i%2===0);
  f.destruction.bodyImpact({obstacle:{id:f.id},position:f.feet,strength:12});
  f.destruction.impact({...hit(i),radialAttack:{center:f.feet,radius:10,impacted:true}});
 }
 assert.equal(f.completed.size,0);
 f.destruction.setEnabled(true);
 for(let i=0;i<2;i++)f.destruction.melee(f.record,hit(i,true),f.feet);
 assert.equal(f.completed.size,0,'disabled attacks caused no hidden damage');
 f.destruction.melee(f.record,hit(3,true),f.feet);assert.ok(f.completed.has(f.id));
 f.destruction.setEnabled(false);f.destruction.enter();assert.ok(f.completed.has(f.id));
});
