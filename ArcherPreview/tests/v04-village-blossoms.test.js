// The village seen from the plains and the plains seen from the village (0.4, user 2026-12-24): the new wall stands round the shell of
// houses, and the blossom road beyond the gate is the one of the plains.
import test from 'node:test';import assert from 'node:assert/strict';import {existsSync,readFileSync} from 'node:fs';
import {plainsPlacements,villagePlacements} from '../src/fixed-layouts.js';import {plainsGateAssets,settlementPlacements} from '../src/v03/settlement-scenery.js';
import {cherryPlaces} from '../src/v03/cherry-layout.js';import {greatPlainsHeight} from '../src/great-plains-terrain.js';import {plainsToVillage,villageToPlains,VILLAGE_PLAINS_BOUNDARY as boundary} from '../src/village-plains-boundary.js';
import {BLOSSOMS_AFTER,VILLAGE_BLOSSOMS,createVillageBlossoms} from '../src/v03/village-blossoms.js';import {PALISADE_RING,VILLAGE_WORKS} from '../src/v03/village-works.js';
import {VILLAGE_PLAINS_OUTSKIRTS_PLACEMENTS} from '../src/village-plains-outskirts.js';import {villageLodSources} from '../src/village-lod.js';
const json=name=>JSON.parse(readFileSync(new URL('../public/assets/'+name,import.meta.url),'utf8')),plains=settlementPlacements('great-plains',plainsPlacements());

test('every cherry beyond the portal stands in the village where it stands on the plains, and no other',()=>{
 const there=cherryPlaces(plains).map(p=>({...plainsToVillage(p),y:greatPlainsHeight(p.x,p.z),yaw:p.yaw-boundary.yaw,scale:p.scale})).filter(p=>p.z>75);
 assert.equal(there.length,VILLAGE_BLOSSOMS.length);for(const [i,p] of there.entries())for(const key of ['x','z','y','yaw','scale'])assert.ok(Math.abs(p[key]-VILLAGE_BLOSSOMS[i][key])<.002,`${i} ${key}`);
 assert.ok(VILLAGE_BLOSSOMS.every(p=>p.z>boundary.villagePortal.z),'beyond anybody\'s reach');
});
test('they come a moment after the village, at once for who walks north, and go with it',()=>{
 const calls=[],make=options=>{calls.push(options);return {disposed:false,dispose(){this.disposed=true;}};},one=createVillageBlossoms({world:{},scene:{},season:'green',make});
 one.update(.1,0);assert.equal(calls.length,0);for(let t=0;t<BLOSSOMS_AFTER;t+=.1)one.update(.1,0);assert.equal(calls.length,1);assert.equal(calls[0].season,'green');assert.equal(calls[0].shadows,false);assert.ok(Math.abs(calls[0].ground(0,110)-greatPlainsHeight(...Object.values(villageToPlains({x:0,z:110}))))<1e-9);
 const road=one.road;one.dispose();assert.ok(road.disposed);one.update(9,60);assert.equal(calls.length,1);
 const two=createVillageBlossoms({world:{},scene:{},make});two.update(.016,50);assert.equal(calls.length,2);
});
test('the other things of the plains near the village are today\'s: what the plains gave up is not shown either',()=>{
 const here=new Set(settlementPlacements('village',[...villagePlacements(),...VILLAGE_PLAINS_OUTSKIRTS_PLACEMENTS]).map(p=>p.sourcePlacementId).filter(Boolean)),there=new Map(plains.map(p=>[p.id,p]));
 assert.ok(here.size>40);for(const id of here)assert.ok(there.has(id),id);
 for(const p of VILLAGE_PLAINS_OUTSKIRTS_PLACEMENTS)if(here.has(p.sourcePlacementId)){const v=plainsToVillage(there.get(p.sourcePlacementId));assert.ok(Math.hypot(v.x-p.x,v.z-p.z)<.05,p.id);}
});
test('from the plains: the whole new ring round a shell that has lost its low walls, within the weight it had',()=>{
 const ring=plains.filter(p=>/^vista-v04-palisade-/.test(p.id));assert.equal(ring.length,PALISADE_RING.length);assert.ok(ring.every(p=>p.background&&!p.colliderRadius));
 for(const id of ['v04-gatehouse-north','v04-bell-tower'])assert.ok(plains.some(p=>p.id==='vista-'+id));assert.ok(VILLAGE_WORKS.length>ring.length);
 const old=json('great-plains.json').assets['village-approach'],shell=plainsGateAssets['village-approach'],section=plainsGateAssets['palisade-vista'],levels=villageLodSources(shell,false,true);
 assert.ok(shell.lods[0].triangles<old.lods[0].triangles-10000);assert.equal(new Set(levels.map(l=>l.model)).size,1);assert.ok(levels.every(l=>l.textureSize===2048));
 const total=shell.lods[0].triangles+ring.filter(p=>p.asset==='palisade-vista').length*section.lods[0].triangles;assert.ok(total<old.lods[0].triangles*1.1,'triangles '+total);
 const sizes=json('resource-sizes.json').files;for(const r of json('village-exterior-works.json').resources){assert.ok(existsSync(new URL('../public/assets/'+r,import.meta.url)),r);assert.ok(sizes[r.split('/').pop()]>0,r);}
});
