import test from 'node:test';
import assert from 'node:assert/strict';
import {VillageNavigation,ROUTE_GRID_RADII} from '../src/village-navigation.js';
import {plainsObstacles} from '../src/great-plains-layout.js';
import {plainsCliffObstacles} from '../src/plains-cliff-collision.js';
import {createAuthoredPlacementNavigation} from '../src/authored-placement-runtime.js';
import {gridEdges,linksOf} from '../src/navigation.js';

// An authored overlay must arrive with the map's route grids already decided,
// and they must be exactly the grids a full rebuild would produce.
test('an authored overlay derives the same plains route grids as a full rebuild, without rebuilding the map',t=>{
 const limit=105.5,base=new VillageNavigation([...plainsObstacles(),...plainsCliffObstacles()]);
 for(const radius of ROUTE_GRID_RADII)base.grid(radius,limit);
 const removedId=base.obstacles.find(obstacle=>Math.hypot(obstacle.x,obstacle.z)<60&&obstacle.radius>.4).id;
 const added=[
  {id:'test-wagon',shape:'box',x:-52,z:30,halfWidth:2.4,halfDepth:1.1,yaw:.6,radius:Math.hypot(2.4,1.1),height:2.4},
  {id:'test-post',x:14,z:-9,radius:.9,height:2},
  {id:'test-edge',x:limit-1,z:0,radius:1.4,height:2},
 ];
 const started=performance.now(),derived=createAuthoredPlacementNavigation(base,added,1,{removedIds:[removedId]}),deriveMs=performance.now()-started;
 assert.deepEqual([...derived.grids.keys()],[...base.grids.keys()],'every warmed size is carried over');
 const control=createAuthoredPlacementNavigation(base,added,1,{removedIds:[removedId]});control.grids=new Map();
 let changed=0;const rebuildStarted=performance.now();
 for(const radius of ROUTE_GRID_RADII){
  const key=`${radius}:${limit}`,want=control.grid(radius,limit),got=derived.grids.get(key),before=base.grids.get(key);
  assert.equal(got.length,want.length);
  for(let i=0;i<want.length;i++){
   const a=got[i],b=want[i],edges=gridEdges(got,i),wanted=gridEdges(want,i);
   if(a.x!==b.x||a.z!==b.z||a.free!==b.free||edges.length!==wanted.length||edges.some((edge,k)=>edge[0]!==wanted[k][0]||edge[1]!==wanted[k][1]))assert.fail(`radius ${radius} node ${i} (${b.x},${b.z}) differs from a full rebuild`);
   if(a.free!==before[i].free||edges.length!==gridEdges(before,i).length)changed++;
  }
  assert.equal(derived.grid(radius,limit),got,'the navigator serves the derived grid, it does not build another');
 }
 const rebuildMs=performance.now()-rebuildStarted;
 assert.ok(changed>0,'the overlay really changes cells');
 assert.ok(derived.path({x:-60,z:30},{x:-44,z:30},.5,limit).length>0,'routes still resolve around the new solid');
 t.diagnostic(JSON.stringify({deriveMs:Math.round(deriveMs),fullRebuildMs:Math.round(rebuildMs),changedCells:changed}));
 assert.ok(deriveMs<rebuildMs/4,'deriving is far cheaper than rebuilding');
});

// At the start of a visit nobody searches a way before the menu stands: there the grids come when they are asked for, or a little in every picture (2026-12-30).
test('the grids that come when they are asked for are the same, in one go, in pieces, and when the base\'s own come after the overlay',()=>{
 const limit=105.5,made=()=>new VillageNavigation([...plainsObstacles(),...plainsCliffObstacles()]),base=made();for(const radius of ROUTE_GRID_RADII)base.grid(radius,limit);
 const added=[{id:'test-wagon',shape:'box',x:-52,z:30,halfWidth:2.4,halfDepth:1.1,yaw:.6,radius:Math.hypot(2.4,1.1),height:2.4},{id:'test-post',x:14,z:-9,radius:.9,height:2}],removedIds=[base.obstacles.find(obstacle=>Math.hypot(obstacle.x,obstacle.z)<60&&obstacle.radius>.4).id];
 const now=createAuthoredPlacementNavigation(base,added,1,{removedIds}),key=radius=>`${radius}:${limit}`,later=()=>createAuthoredPlacementNavigation(base,added,1,{removedIds,later:true}),mask=nodes=>[...linksOf(nodes).mask],free=nodes=>nodes.map(node=>node.free);
 const same=(grids,why)=>{for(const radius of ROUTE_GRID_RADII){const a=now.grids.get(key(radius)),b=grids.get(key(radius));assert.deepEqual(free(b),free(a),why);assert.deepEqual(mask(b),mask(a),why);}};
 const asked=later();assert.equal(asked.grids.begun.size+asked.grids.tried.size,0,'nothing is worked out for the menu');const first=asked.grid(.34,limit);assert.deepEqual(mask(first),mask(now.grids.get(key(.34))));assert.equal(asked.grids.tried.size,1,'one is asked for, one is made');assert.equal(asked.grid(.34,limit),first);
 const from={x:-60,z:30},to={x:-44,z:30};assert.deepEqual(asked.path(from,to,.34,limit),now.path(from,to,.34,limit));same(asked.grids,'one after the other');
 const slow=later();let clock=0,turns=0;while(slow.grids.some(1,()=>clock+=.25)){turns++;assert.ok(turns<1e5);if(turns===20)slow.grid(.7,limit);}assert.ok(turns>40,'in many small turns: '+turns);same(slow.grids,'in pieces, one of them asked for in between');assert.equal(slow.grids.some(1),false);
 assert.deepEqual([...later().grids.keys()],[...now.grids.keys()],'whoever goes through them has them all');assert.equal(later().grids.size,3);
 // the base's grids come from a worker, and may be later than the overlay
 const young=made(),over=createAuthoredPlacementNavigation(young,added,1,{removedIds,later:true});assert.equal(over.grids.some(5),false);for(const [name,nodes] of base.grids)young.grids.set(name,nodes);same(over.grids,'the base was late');
 // a size the base has none of is built as ever
 const odd=later(),want=createAuthoredPlacementNavigation(base,added,1,{removedIds});assert.deepEqual(mask(odd.grid(.34,60)),mask(want.grid(.34,60)));
});
