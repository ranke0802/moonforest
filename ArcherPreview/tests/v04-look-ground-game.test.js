// The new ground in the game itself (0.4, 2026-12-30): what really stands on a map (moved by the author's hand, left out by a duel), nothing grown through carts, beds and floors, the old ground and meadow neither fetched nor
// made, and both of them back when the new land cannot come about.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,StandardMaterial} from '@babylonjs/core';
import {readFileSync} from 'node:fs';
import {standsOf} from '../src/v03/look/ground-places.js';
import {askSite,createSite,feetOf} from '../src/v03/look/ground-site.js';
import {disposeLook,setLook,setupLook} from '../src/v03/look/options.js';
import {applyVillageGround} from '../src/village-ground.js';
import {createV03NatureMeadow} from '../src/v03/nature-meadow.js';
import {mapTerrainFactory} from '../src/map-terrain-factory.js';
import {onVillageFloor,CLINIC} from '../src/v03/village-works.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import village from '../src/generated/village-placements.js';
import plains from '../src/generated/great-plains-placements.js';

const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
test('what the author has moved stands where he put it, what he took away is gone, a duel keeps its own few things',()=>{
 const own=JSON.parse(readFileSync(new URL('../public/authored/maps/great-plains.r220.json',import.meta.url))),rows=standsOf({mapId:'great-plains',placements:plains,placementOverlay:own}),by=new Map(rows.map(p=>[p.id,p]));
 assert.equal(new Set(rows.map(p=>p.id)).size,rows.length,'nothing twice');for(const id of own.removedBaseIds)assert.ok(!by.has(id));
 for(const row of own.instances){const p=by.get(row.instanceId);assert.ok(p,row.instanceId);assert.equal(p.x,row.transform.position[0]);assert.equal(p.z,row.transform.position[2]);assert.equal(p.asset,row.assetId);assert.ok(Math.abs(p.footY-row.transform.position[1]-row.attachment.offset)<1e-6);assert.ok(Math.abs(Math.cos(p.yaw/2)-row.transform.rotation[3])<1e-6||Math.abs(Math.cos(p.yaw/2)+row.transform.rotation[3])<1e-6);}
 const still=standsOf({mapId:'great-plains',placements:plains});assert.ok(still.length>plains.length,'the cherries stand there too');assert.equal(still.find(p=>p.id==='outcrop-stone-109').footY,undefined);
 const duel=standsOf({mapId:'village',placements:village,duelArena:{x:0,z:0,radius:48}});assert.ok(duel.length<village.length&&duel.every(p=>Math.hypot(p.x,p.z)<=48));
});
test('nothing grows through a cart, a bed of herbs, a stall or a floor of the village',()=>{
 const list=settlementPlacements('village',village),site=createSite({id:'village',terrain:mapTerrainFactory('village',true)(),placements:standsOf({mapId:'village',placements:list})}),seen=new Set(),q={};
 for(const p of list){
  if(!['handcart','covered-wagon','garden-bed','market-stall','crate-barrel-cluster'].includes(p.asset)||Math.abs(p.x)>78||Math.abs(p.z)>78)continue;seen.add(p.asset);const boxes=[];feetOf(p,[],boxes);assert.ok(boxes.length,p.id+' stands on nothing');
  for(const [x,z,w,d,c,s] of boxes)for(const u of [-.8,0,.8])for(const v of [-.8,0,.8]){const X=x+u*w*c+v*d*s,Z=z-u*w*s+v*d*c;assert.ok(askSite(site,X,Z,q).foot<.05,`${p.id}: grass at ${X.toFixed(1)}, ${Z.toFixed(1)}`);}
 }
 assert.equal(seen.size,5);let floors=0;for(let x=-20;x<20;x+=.5)for(let z=-15;z<25;z+=.5)if(onVillageFloor(x-.35,z)&&onVillageFloor(x+.35,z)&&onVillageFloor(x,z-.35)&&onVillageFloor(x,z+.35)){floors++;assert.ok(askSite(site,x,z,q).grow<.2||q.foot<.05,'grass on a floor');}assert.ok(floors>200);assert.ok(onVillageFloor(CLINIC.x,CLINIC.z));
});
test('where the new land is worn the picture of the old ground is not fetched; it comes when it is asked for after all',async()=>{
 setupLook({store:store(),search:''});const engine=new NullEngine(),scene=new Scene(engine),asked=[],was=globalThis.fetch,place=globalThis.location;globalThis.location={href:'https://example.test/'};globalThis.fetch=async url=>{asked.push(String(url));throw new Error('offline');};
 let told=0;const world={edition:'moonforest-0.4',mapId:'village',look:{},scene,terrain:{size:160},floorMaterial:new StandardMaterial('floor',scene),groundManifest:'village-ground',v03Remaster:{onGroundReady:()=>told++}};
 try{
  await applyVillageGround(world);assert.deepEqual(asked,[]);assert.equal(told,1,'the hour colours the land all the same');assert.equal(world.floorMaterial.diffuseTexture,null);assert.equal(world.groundProfile.gpuBytes,0);assert.equal(typeof world.oldGround,'function');
  await assert.rejects(world.oldGround());assert.ok(asked.some(u=>u.includes('village-ground.json')),'now it is asked for');assert.equal(world.oldGround,null);
  await applyVillageGround(world);world.releaseGround();assert.equal(world.oldGround,null,'gone with the map');assert.equal(world.releaseGround,null);
  asked.length=0;for(const other of [{...world,edition:'moonforest-0.3'},{...world,look:null},{...world,mapId:'witch-cave'}])await assert.rejects(applyVillageGround(other));assert.equal(new Set(asked).size>0,true);
  setLook(false);asked.length=0;await assert.rejects(applyVillageGround(world));assert.ok(asked.length,'?look=0: the land as it was');
 }finally{globalThis.fetch=was;globalThis.location=place;disposeLook();scene.dispose();engine.dispose();}
});
test('the old meadow is not made while the new one stands, and wakes when the look could not be put on or its ground did not come',()=>{
 setupLook({store:store(),search:''});const engine=new NullEngine(),scene=new Scene(engine);Object.defineProperty(engine,'webGLVersion',{value:2});const world={edition:'moonforest-0.4',mapId:'great-plains',scene,terrain:mapTerrainFactory('great-plains',true)(),touchDevice:true,camera:null,lighting:null,floorMaterial:null},count=()=>scene.meshes.length+scene.materials.length;
 try{
  const before=count(),one=createV03NatureMeadow(world);world.look={};one.syncState({nature:true});one.setDensityScale(.8);one.update(1,.016,{x:0,y:0,z:0},{});one.onMapChanged();one.bindGroundTexture();assert.equal(count(),before);assert.equal(one.inspect().draws,0);
  world.oldMeadow();assert.ok(count()>before);assert.equal(one.inspect().enabled,true,'it knows what it was told while it slept');one.dispose();assert.equal(world.oldMeadow,null);assert.equal(count(),before);
  const two=createV03NatureMeadow(world);world.look=null;two.update(1,.016,{x:0,y:0,z:0},{});assert.ok(count()>before);two.dispose();
  const three=createV03NatureMeadow({...world,edition:'moonforest-0.3'});assert.ok(count()>before,'0.3 has its meadow from the start');three.dispose();
 }finally{disposeLook();scene.dispose();engine.dispose();}
});
