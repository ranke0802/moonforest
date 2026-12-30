// No tree in anybody's way on the plains (user 2026-12-23: "언덕길 한가운데 나무가 박혀있음"): cherries and every other tree.
import test from 'node:test';
import assert from 'node:assert/strict';
import {CHERRY,ROAD_ROOM,cherryObstacles,cherryPlaces,plainsRoadGap} from '../src/v03/cherry-layout.js';
import {PLAINS_LOOKOUT,PLAINS_ROUTES} from '../src/great-plains-layout-base.js';
import {greatPlainsHeight} from '../src/great-plains-terrain.js';
import {plainsPlacements} from '../src/fixed-layouts.js';
import {TREE_ROAD_ROOM,settlementPlacements} from '../src/v03/settlement-scenery.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {NPCS,PROPS,QUESTS} from '../src/v03/data/chapter1.js';

const PLACES=settlementPlacements('great-plains',plainsPlacements()),CHERRIES=cherryPlaces(PLACES),flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// The line between two samples counts, not the samples alone.
const edge=(route,x,z)=>{let best=Infinity;for(let i=1;i<route.samples.length;i++){const [ax,az]=route.samples[i-1],[bx,bz]=route.samples[i],vx=bx-ax,vz=bz-az,k=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/(vx*vx+vz*vz||1)));best=Math.min(best,Math.hypot(ax+vx*k-x,az+vz*k-z));}return best-route.width/2;};

test('every cherry leaves every road, and the whole way up the hill, free by a horse and its rider',()=>{
 for(const tree of CHERRIES){
  for(const route of PLAINS_ROUTES)assert.ok(edge(route,tree.x,tree.z)-CHERRY.trunk*tree.scale>=ROAD_ROOM-.06,`${tree.id} on ${route.id}: ${edge(route,tree.x,tree.z).toFixed(2)}`);
  const L=PLAINS_LOOKOUT;if(tree.x>L.rampStartX&&tree.x<L.rampTopX)assert.ok(Math.abs(tree.z-L.z)>=L.rampHalfWidth+ROAD_ROOM,`${tree.id} on the ramp`);
 }
 assert.ok(plainsRoadGap(-49.8,-19.5)<0,'where the one stood that the user met');
});
test('they were moved, not dropped, and stand on level ground, apart from one another',()=>{
 assert.ok(CHERRIES.length>=22,'trees: '+CHERRIES.length);assert.equal(new Set(CHERRIES.map(tree=>tree.id)).size,CHERRIES.length);
 const road=PLAINS_ROUTES.find(route=>route.id==='village-road');
 for(const [i,tree] of CHERRIES.entries()){
  assert.ok(edge(road,tree.x,tree.z)<9.5,tree.id+' still lines the road');
  for(let k=0;k<8;k++)assert.ok(Math.abs(greatPlainsHeight(tree.x+Math.cos(k*.785)*.5,tree.z+Math.sin(k*.785)*.5)-greatPlainsHeight(tree.x,tree.z))<=.31,tree.id+' on a slope');
  for(const other of CHERRIES.slice(i+1))assert.ok(flat(tree,other)>=3.3,`${tree.id} and ${other.id}: ${flat(tree,other).toFixed(1)}`);
 }
});
test('no other tree of the plains stands in a road either',()=>{
 let seen=0;for(const p of PLACES){if(p.kind!=='tree'||p.decorative||!p.colliderRadius)continue;seen++;for(const route of PLAINS_ROUTES)assert.ok(edge(route,p.x,p.z)-p.colliderRadius>=TREE_ROAD_ROOM-.06,`${p.id} on ${route.id}: ${(edge(route,p.x,p.z)-p.colliderRadius).toFixed(2)}`);}
 assert.ok(seen>100);assert.equal(PLACES.filter(p=>p.kind==='tree').length,plainsPlacements().filter(p=>p.kind==='tree').length+1,'none is gone; one has come: the oak by the stream (E25)');assert.equal(PLACES.filter(p=>p.id==='v04-stream-oak').length,1);
});
test('nobody of either chapter, no quest and no told scene has a cherry where it stands',()=>{
 const J=elenaJournal('ko'),spots=[...J.NPCS,...NPCS].filter(row=>row.map==='great-plains').concat([...J.PROPS,...PROPS].filter(row=>row.map==='great-plains').map(row=>({...row,room:4.2})));
 for(const quest of [...J.QUESTS,...QUESTS])for(const step of quest.steps)if(step.map==='great-plains'&&step.at)spots.push({id:quest.id+'/'+step.id,...step.at});
 for(const row of J.PARTY)if(row.from&&['E21/wagon','E32/road'].includes(row.at))spots.push({id:row.at,...row.from});
 spots.push({id:'tree',...STAGE_SETS.tree.at});assert.ok(spots.length>12);
 for(const spot of spots)for(const tree of CHERRIES)assert.ok(flat(spot,tree)>=(spot.room??2),`${tree.id} at ${spot.id}: ${flat(spot,tree).toFixed(1)}`);
 for(const goal of J.QUESTS.find(quest=>quest.id==='E28').steps[0].lead.ways['great-plains'].to)for(const tree of cherryObstacles(CHERRIES))assert.ok(flat(goal,tree)-tree.radius>1.5);
});
