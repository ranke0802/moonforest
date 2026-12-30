import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,TransformNode,MeshBuilder} from '@babylonjs/core';
import {mapNavigation,mapScenePlacements} from '../src/world.js';
import {createAuthoredPlacementNavigation} from '../src/authored-placement-runtime.js';
import {CaveFogOfWar,caveFogRootEnabled} from '../src/cave-fog-of-war.js';
import {witchCaveHeight} from '../src/cave-terrain.js';
import {caveCameraBlocked} from '../src/witch-cave-camera.js';
import {setWorldCharacter} from '../src/world-limits.js';
import {linksOf} from '../src/navigation.js';
import {CAVE_NEW} from '../src/v03/cave-new/switch.js';
import {applyDestroyed} from '../src/v03/destruction-world.js';
import {DESTRUCTIBLES,CAVE_BREACH,createCaveBreachOccluder,getDestructible} from '../src/v03/data/destructibles.js';

function visit(mapId,v03=true){
 const cave=mapId==='witch-cave',forest=mapId==='monster-forest',plains=mapId==='great-plains';
 setWorldCharacter(cave?'warrior-v5':forest?'warrior-v4':plains?'warrior-plains':'warrior-v3');
 const world={ground:{},cave,forest,plains,village:true,gameplayV03:v03,mapId,placements:mapScenePlacements(mapId,v03),terrain:{heightAt:witchCaveHeight}};
 if(v03&&cave)world.terrain.destructibleWall=createCaveBreachOccluder(world.terrain);
 world.navigation=mapNavigation(world);
 return world;
}

test('all designated real release targets own solids, retain other solids and restore on a slot change',()=>{
 for(const target of DESTRUCTIBLES){
  const world=visit(target.mapId),base=world.navigation;
  const placement=world.placements.find(p=>p.id===target.id);
  assert.ok(placement,target.id);
  const before=base.obstacles.find(o=>o.id===target.id||o.id===target.id+'-0');
  assert.ok(before,target.id);
  assert.equal(base.free(before,.34,135),false);
  base.grid(.34,52);
  assert.ok(applyDestroyed(world,[target.id,'invalid']));
  assert.equal(world.navigation.free(before,.34,135),true,target.id);
  assert.deepEqual(world.navigation.obstacles,base.obstacles.filter(o=>o!==before));
  const control=new base.constructor(base.obstacles.filter(o=>o!==before));
  for(const radius of [.34,.7]){
   const reference=control.grid(radius,52),actual=world.navigation.grid(radius,52);
   assert.deepEqual(actual.map(n=>n.free),reference.map(n=>n.free),target.id);
   assert.deepEqual(linksOf(actual).mask,linksOf(reference).mask,target.id);
  }
  const revision=world.placementRevision;
  assert.equal(applyDestroyed(world,[target.id]),false);
  assert.equal(world.placementRevision,revision);
  assert.ok(applyDestroyed(world,[]));
  assert.equal(world.navigation.free(before,.34,135),false);
  assert.equal(world.navigation.grids,base.grids);
 }
 for(const map of ['village','monster-forest','witch-cave']){
  const world=visit(map,false),nav=world.navigation;
  assert.equal(applyDestroyed(world,DESTRUCTIBLES.map(t=>t.id)),false);
  assert.equal(world.navigation,nav);
  assert.ok(!world.placements.some(p=>p.id===CAVE_BREACH.id));
 }
 assert.equal(getDestructible('village','home-18'),null); // quest inn
});

test('both sides of the cave crosscut are walkable, the closed face detours, and the breach opens vision and passage',()=>{
 const world=visit('witch-cave'),wall=CAVE_BREACH,{x,z,yaw}=wall;
 const fog=new CaveFogOfWar({isOpaque:(x,z)=>!!world.terrain.destructibleWall?.covers(x,z,.2)});
 world.caveFog={fog};
 const ground=world.terrain.heightAt(x,z),cameraBlocked=()=>caveCameraBlocked(world.terrain,x,ground+1.4,z,.1);
 const at=d=>({x:x+Math.sin(yaw)*d,z:z+Math.cos(yaw)*d});
 const a=at(-4),b=at(4);
 assert.ok(cameraBlocked());assert.ok(fog.opaque.some(v=>v));
 for(const radius of [.34,.7]){
  assert.ok(world.navigation.free(a,radius));assert.ok(world.navigation.free(b,radius));
  assert.equal(world.navigation.segmentClear(a,b,radius),false);
  // November's wall shut a short cut: one can walk round it. In the new cave a ledge over the lake lies behind it, and nothing else leads there.
  const route=world.navigation.path(a,b,radius,CAVE_NEW?74:55);
  assert.equal(route.length>1,!CAVE_NEW,'closed face: a walking detour in the old cave, none in the new');
  assert.ok(Math.hypot(world.navigation.move(a,b,radius).x-b.x,world.navigation.move(a,b,radius).z-b.z)>1);
 }
 const samples=fog.stats.opaqueSamples;
 applyDestroyed(world,[wall.id]);
 assert.equal(cameraBlocked(),false);assert.ok(!fog.opaque.some(v=>v));
 assert.ok(fog.stats.opaqueSamples-samples<=121);
 for(const radius of [.34,.7]){
  for(const [from,to] of [[a,b],[b,a]]){
   assert.ok(world.navigation.segmentClear(from,to,radius));
   const moved=world.navigation.move(from,to,radius);
   assert.ok(Math.hypot(moved.x-to.x,moved.z-to.z)<.001);
   assert.equal(world.navigation.path(from,to,radius,55).length,1);
  }
 }
 applyDestroyed(world,[]);assert.ok(cameraBlocked());assert.ok(fog.opaque.some(v=>v));
 fog.dispose();
});

test('late native LOD meshes stay hidden, shadows release and authored republication preserves the current save',t=>{
 const world=visit('village'),base=world.navigation,engine=new NullEngine(),scene=new Scene(engine);
 t.after(()=>engine.dispose());
 const placement=world.placements.find(p=>p.id==='home-03'),root=new TransformNode('house',scene),mesh=MeshBuilder.CreateBox('LOD1',{},scene);
 mesh.parent=root;
 const record={root,placement,meshes:[mesh],shadowCaster:true,cellActive:true};
 const cast=new Set([mesh]);
 world.villageVisibility={cast,castRecords:new Set([record]),shadowFade:{active:new Set([record]),desired:new Set([record])}};
 world.shadows={removeShadowCaster(m){cast.delete(m);}};
 // A save can arrive before its native render records.
 assert.ok(applyDestroyed(world,[placement.id]));
 world.villagePrepared={records:[record]};
 assert.ok(applyDestroyed(world,[placement.id]));
 assert.equal(mesh.isEnabled(),false);assert.equal(cast.size,0);
 const later=MeshBuilder.CreateBox('LOD0',{},scene);later.parent=root;
 root.setEnabled(caveFogRootEnabled(record));assert.equal(later.isEnabled(),false);
 const overlay=createAuthoredPlacementNavigation(base,[{id:'other-edit',radius:1,x:6,z:-40,height:2}],11);
 world.navigation=world.destructionNavigation.publish(world,overlay);
 assert.equal(world.navigation.obstacles.some(o=>o.id==='home-03-0'),false);
 assert.equal(world.destructionNavigation.base(world.navigation),overlay);
 assert.ok(applyDestroyed(world,[]));assert.ok(later.isEnabled());
 assert.ok(world.navigation.obstacles.some(o=>o.id==='other-edit'));
 assert.ok(world.navigation.obstacles.some(o=>o.id==='home-03-0'));
});

test('two successive breaks, a save with only the second break, and a fresh visit use the correct route grids',()=>{
 const world=visit('village'),base=world.navigation;
 const [house,oak]=DESTRUCTIBLES.filter(t=>t.mapId===world.mapId);
 const limit=47.5,radius=.7;
 base.grid(radius,limit);
 applyDestroyed(world,[house.id]);
 applyDestroyed(world,[house.id,oak.id]);
 const check=(targets)=>{
  const removed=new Set(targets.map(t=>t===house?house.id+'-0':oak.id));
  const expected=new base.constructor(base.obstacles.filter(o=>!removed.has(o.id)));
  const nodes=world.navigation.grid(radius,limit),reference=expected.grid(radius,limit);
  assert.deepEqual(linksOf(nodes).mask,linksOf(reference).mask);
  assert.deepEqual(nodes.map(n=>n.free),reference.map(n=>n.free));
 };
 check([house,oak]);
 applyDestroyed(world,[oak.id]);check([oak]);
 world.ground={};world.navigation=base;
 assert.equal(applyDestroyed(world,[]),false);check([]);
});


test('cave wall hits chip the contact point while preserving the original camera, sight and walking surfaces, including old saves',{skip:CAVE_NEW&&'the new cave has no placed walls: its one rock is struck in tests/v04-cave-new.test.js'},async t=>{
 const world=visit('witch-cave'),base=world.navigation,flashes=[];
 const {createDestruction}=await import('../src/v03/destruction.js');
 const {caveRockFace}=await import('../src/v03/placed-destruction.js');
 const face=world.placements.find(p=>p.rockShoulder);
 const rock=world.placements.find(p=>p.asset==='rock-01-mossy-boulder'&&!p.dressingRole);
 assert.ok(face&&rock);
 assert.ok(caveRockFace(face));
 assert.equal(caveRockFace(rock),false);
 assert.equal(caveRockFace(world.placements.find(p=>p.id===CAVE_BREACH.id)),false);
 function record(placement){
  const {x,z}=face;
  return {placement,meshes:[{}],min:{x:x-2,y:0,z:z-2},max:{x:x+2,y:5,z:z+2},
   root:{isEnabled:()=>true,isDisposed:()=>false,setEnabled:()=>assert.fail('shell visibility changed')}};
 }
 const native=record(face),proxy=record({id:'edited-wall',asset:'rock-02-jagged-outcrop',kind:'rock'});
 proxy.instance={instanceId:proxy.placement.id,sourceInstanceId:face.id,assetId:proxy.placement.asset};
 world.villagePrepared={records:[native]};
 world.authoredPlacements={records:new Map([[proxy.placement.id,proxy]])};
 const stale=new Set([face.id,proxy.placement.id]);
 world.v03={surfaceImpact:(point,heavy,cracked,kind)=>flashes.push({point,kind})};
 const runtime=createDestruction(world,{progress:{has:()=>false,placed:{has:(_,id)=>stale.has(id),
  destroy:()=>assert.fail('wall destruction persisted')}},visualFactory:()=>({dispose(){}})});
 t.after(()=>runtime.dispose());
 const at={x:face.x,y:1,z:face.z},sample={actionId:1,contacts:[{window:{heavy:true}}]};
 const blocked=()=>caveCameraBlocked(world.terrain,at.x,at.y,at.z,.1);
 const before=blocked(),occluder=world.terrain.destructibleWall;
 runtime.enter();
 runtime.melee(native,sample,at,false,at);
 runtime.melee(native,sample,at,false,at);
 runtime.waveHit(proxy.placement.id,at,true);
 assert.equal(runtime.bodyImpact({obstacle:{id:face.id},position:at,strength:14,wave:'storm'}),false);
 runtime.impact({...sample,actionId:2,radialAttack:{center:at,radius:2,impacted:true}});
 assert.ok(flashes.length>=4);
 assert.ok(flashes.every(f=>f.kind==='rockChip'&&f.point.x===at.x&&f.point.z===at.z));
 assert.equal(flashes.filter(f=>f.point.y===1).length,3,'same melee action emits only one chip burst');
 assert.equal(world.navigation,base);assert.equal(world.terrain.destructibleWall,occluder);
 assert.equal(blocked(),before);assert.equal(world.placementRevision,undefined);
 assert.ok(!native.destructionHidden&&!proxy.destructionHidden);
});
