// 2026-12-08 user: the guide light led by the shortest line; it should keep to the roads first.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {VillageNavigation} from '../src/village-navigation.js';
import {guideRoadWeight,GUIDE_ROAD} from '../src/v03/guide-roads.js';

test('a weighted route bends to the road where a straight line would cross the fields',()=>{
 const nav=new VillageNavigation([]);
 const road=(x,z)=>Math.abs(z)<1.2?1:GUIDE_ROAD.offRoad;
 const from={x:-20,z:9},to={x:20,z:9};
 assert.equal(nav.path(from,to,.35).length,1,'the plain search goes straight');
 const way=nav.pathPreferring(from,to,.35,road);
 assert.ok(way.length>3);assert.ok(Math.min(...way.map(p=>Math.abs(p.z)))<1.2,'it goes by the road');
 assert.equal(nav.pathPreferring({x:0,z:0},{x:3,z:0},.35,road).length,1,'near points: straight');
});

test('each outdoor map weighs its own roads; the story asks for the road way when it can',()=>{
 for(const map of ['village','great-plains','monster-forest']){const w=guideRoadWeight(map);assert.equal(typeof w,'function',map);assert.ok(w(500,500)<=GUIDE_ROAD.offRoad&&w(500,500)>=1);}
 assert.equal(guideRoadWeight('witch-cave'),null);
 assert.equal(guideRoadWeight('great-plains')(-5,25),1,'on the royal road');
 const story=readFileSync(new URL('../src/v03/story.js',import.meta.url),'utf8');
 assert.match(story,/roads=nav\?\.pathPreferring\?guideRoadWeight\(api\.world\.mapId\):null/);
});
