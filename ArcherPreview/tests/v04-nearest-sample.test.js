// How far the nearest road, stream or clearing is (src/nearest-sample.js, 2026-12-30): the same number to the last bit as measuring every sample, on every point the maps ask for and in between, in a small part of the time.
import test from 'node:test';
import assert from 'node:assert/strict';
import {nearestEdge} from '../src/nearest-sample.js';
import {FOREST_CLEARINGS,FOREST_ROUTES,forestRoadDistance} from '../src/monster-forest-layout.js';
import {PLAINS_CLEARINGS,PLAINS_ROUTES,PLAINS_STREAM,plainsRoadDistance,plainsStreamDistance} from '../src/great-plains-layout-base.js';
import {cherryPlaces} from '../src/v03/cherry-layout.js';
import plains from '../src/generated/great-plains-placements.js';

// The way it was until that day.
const every=(ways,rounds=[])=>(x,z)=>{let best=Infinity;for(const way of ways)for(const [px,pz] of way.samples)best=Math.min(best,Math.hypot(x-px,z-pz)-way.width*.5);for(const c of rounds)best=Math.min(best,Math.hypot(x-c.x,z-c.z)-c.r);return best;};
const MAPS=[['the forest\'s ways',forestRoadDistance,every(FOREST_ROUTES,FOREST_CLEARINGS),160,160],['the plains\' roads',plainsRoadDistance,every(PLAINS_ROUTES,PLAINS_CLEARINGS),288,216],['the stream',plainsStreamDistance,every([{width:0,samples:PLAINS_STREAM}]),288,216]];
let seed=20261230;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};

test('the same number to the last bit at every point of the height tables, on the samples themselves and anywhere between',()=>{
 for(const [name,now,was,size,n] of MAPS){
  const ask=(x,z)=>{const a=now(x,z),b=was(x,z);if(!Object.is(a,b))assert.fail(`${name} at ${x}, ${z}: ${a}, was ${b}`);};
  for(let row=0;row<=n;row+=2)for(let col=0;col<=n;col++)ask(col*size/n-size/2,size/2-row*size/n);for(let i=0;i<9000;i++)ask((random()-.5)*size*1.2,(random()-.5)*size*1.2);
  for(const way of name==='the stream'?[{samples:PLAINS_STREAM}]:name.includes('plains')?PLAINS_ROUTES:FOREST_ROUTES)for(const [x,z] of way.samples){ask(x,z);ask(x+1.4,z);ask(x,z-2.4);ask(x+random()*1e-9,z);}
 }
});

test('two samples just as near, one beside the other along an axis, nothing at all: nothing is passed over that could be the nearest',()=>{
 for(let k=0;k<4000;k++){
  const width=[0,1.7,2.8,4.8,.1][k%5],samples=Array.from({length:7},()=>[Math.round(random()*40)/10-2,Math.round(random()*40)/10-2]),rounds=k%3?[]:[{x:.3,z:-.7,r:.1}],ways=[{width,samples},{width:width+.3,samples:samples.map(([x,z])=>[z,x])}],x=Math.round(random()*60)/10-3,z=k%2?0:Math.round(random()*60)/10-3;
  assert.ok(Object.is(nearestEdge(ways,rounds)(x,z),every(ways,rounds)(x,z)));
 }
 assert.equal(nearestEdge([])(1,2),Infinity);
});

test('most samples are not measured at all',()=>{
 const own=Math.hypot;let asked=0,ways=0;for(const way of PLAINS_ROUTES)ways+=way.samples.length;Math.hypot=(...a)=>{asked++;return own(...a);};
 try{for(let i=0;i<2000;i++)plainsRoadDistance((random()-.5)*200,(random()-.5)*200);}finally{Math.hypot=own;}assert.ok(asked/2000<ways/5,`${asked/2000} of ${ways} samples a question`);
});

test('the cherry trees of one list of things are worked out once; a list that was changed is another one',()=>{
 const list=plains.map(row=>({...row})),first=cherryPlaces(list);assert.ok(first.length>15);assert.equal(cherryPlaces(list),first);assert.deepEqual(cherryPlaces(list.slice()),first);assert.ok(Object.isFrozen(first)&&first.every(Object.isFrozen),'shared, so nobody may change it');
 // something is laid where one of them stands
 const tree=first[3],moved=list.find(row=>Math.hypot(row.x-tree.x,row.z-tree.z)>20);moved.x=tree.x;moved.z=tree.z;const then=cherryPlaces(list);assert.notEqual(then,first);assert.equal(then.some(p=>Math.hypot(p.x-tree.x,p.z-tree.z)<1),false);
});
