// What of the old scenery still comes with a map that wears the new land (src/v03/look/sky-old.js): one light model of trees and rocks, no old tufts, nothing else changed; and with ?look=0 everything as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setupLook,setLook} from '../src/v03/look/options.js';
import {GONE,LIGHT,drawnByHand,landIsNew,lightManifest,stillPlaced} from '../src/v03/look/sky-old.js';
import {OLD} from '../src/v03/look/trees-place.js';
import {OLD_ROCKS} from '../src/v03/look/ground-stones-place.js';
import {hasVillageGeometry,villageLodSources} from '../src/village-lod.js';
const read=name=>JSON.parse(readFileSync(new URL('../public/assets/'+name+'.json',import.meta.url),'utf8')),store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const world=(mapId,more={})=>({edition:'moonforest-0.4',look:{},mapId,touchDevice:true,...more});
test('trees and rocks come once, light, for every distance; all else of the manifest is the same object',()=>{
 setupLook({store:store(),search:''});
 for(const map of ['great-plains','village','monster-forest'])for(const touchDevice of [true,false]){
  const plain=read(map),light=lightManifest(world(map,{touchDevice}),plain);assert.notEqual(light,plain);let few=0;
  for(const id in plain.assets){
   if(!(id in LIGHT)){assert.equal(light.assets[id],plain.assets[id],id);continue;}
   const levels=villageLodSources(light.assets[id],touchDevice,true),model=levels[0].model;assert.deepEqual(levels.map(l=>[l.level,l.model]),[[0,model],[1,model],[2,model]],id);
   assert.ok(!light.assets[id].highTextures&&!light.assets[id].mobileHighTextures,id+': no finer texture is laid over it');for(const key of ['height','category','bounds','geometryLod'])assert.equal(light.assets[id][key],plain.assets[id][key]);
   // one arrival is enough for all tiers
   assert.ok(hasVillageGeometry({levels,tiers:new Map([[2,{}]])},0));
   const before=new Set(villageLodSources(plain.assets[id],touchDevice,true).flatMap(l=>l.resources)),after=new Set(levels.flatMap(l=>l.resources));for(const file of after)assert.ok(before.has(file)||plain.assets[id].lods.some(l=>l.resources.includes(file)),id);
   assert.ok(after.size<=before.size,id+': no more files than before');few+=before.size-after.size;
  }
  assert.ok(few>8,map+': '+few+' files fewer');
 }
});
test('whatever the new trees and the new rocks stand for has its light model, and only that',()=>{
 const drawn=new Set([...Object.keys(OLD).filter(id=>!['fern','sapling','cherry'].includes(id)),...Object.keys(OLD_ROCKS)]);assert.deepEqual([...drawn].sort(),Object.keys(LIGHT).sort());for(const id of GONE)assert.ok(!drawn.has(id));
});
test('tufts of the old grass are gone from the map and from what the author placed, whose document stays whole',()=>{
 setupLook({store:store(),search:''});const rows=[{asset:'grass-tuft'},{asset:'bush'}],hand=[{assetId:'grass-tuft'},{assetId:'rail-fence'}];
 assert.deepEqual(stillPlaced(world('great-plains'),rows),[rows[1]]);assert.deepEqual(drawnByHand(world('village'),hand),[hand[1]]);assert.equal(hand.length,2);
});
test('as before: with ?look=0, in the cave, in other editions, without the look, and when it was switched off for good',()=>{
 const plain=read('great-plains'),rows=[{asset:'grass-tuft'}];const same=w=>{assert.equal(landIsNew(w),false);assert.equal(lightManifest(w,plain),plain);assert.equal(stillPlaced(w,rows),rows);assert.equal(drawnByHand(w,rows),rows);};
 setupLook({store:store(),search:'?look=0'});same(world('great-plains'));setupLook({store:store(),search:''});same(world('witch-cave'));same(world('great-plains',{edition:'moonforest-0.3'}));same(world('great-plains',{look:null}));setLook(false);same(world('great-plains'));setLook(true);assert.ok(landIsNew(world('great-plains')));
});

test('the unseen old models are asked for once each, and after everything that is seen',async()=>{
 const {NullEngine}=await import('@babylonjs/core/Engines/nullEngine.js'),{Scene}=await import('@babylonjs/core/scene.js'),{ArcRotateCamera}=await import('@babylonjs/core/Cameras/arcRotateCamera.js'),{Vector3}=await import('@babylonjs/core/Maths/math.vector.js'),{VillageDemandJob,villageDemand}=await import('../src/village-demand.js');
 const engine=new NullEngine(),scene=new Scene(engine),camera=new ArcRotateCamera('c',-Math.PI/2,1.4,6,new Vector3(0,1.3,0),scene);scene.activeCamera=camera;
 const world={camera,scene,mapId:'village'},row=(asset,z,radius,unseen)=>({placement:{asset},bounds:{center:new Vector3(0,1,z),radius},...(unseen?{unseen:true}:{})});
 // two trees right before her, one far off, and a house forty metres away
 const records=[row('tree-01-round-oak',3,3,true),row('tree-01-round-oak',9,3,true),row('house-01-cottage',40,5,false),row('tree-01-round-oak',46,3,true)];
 for(const list of [villageDemand(world,records),(()=>{const job=new VillageDemandJob(world,records,null,null);while(!job.step());return job.result;})()]){
  assert.deepEqual(list.filter(r=>r.id==='tree-01-round-oak').map(r=>r.level),[2],'one model for every distance');assert.equal(list[0].id,'house-01-cottage');assert.equal(list.at(-1).id,'tree-01-round-oak');}
 // the same without the mark: as ever, what stands before her first and finer
 const old=villageDemand(world,records.map(({unseen,...r})=>r));assert.equal(old[0].id,'tree-01-round-oak');assert.equal(old[0].level,0);scene.dispose();engine.dispose();
});
