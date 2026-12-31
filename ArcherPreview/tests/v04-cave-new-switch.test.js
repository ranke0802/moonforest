// The day the new cave takes the old one's place (src/v03/cave-new/switch.js): which cave a page has, records that were written in the other one, and the ground of the new one asked for while the forest is still played.
import test from 'node:test';
import assert from 'node:assert/strict';
const asks=async(word,search,n)=>{globalThis.MOONFOREST_CAVE=word;globalThis.location={search,href:'http://x.test/'+search,origin:'http://x.test'};return (await import('../src/v03/cave-new/switch.js?ask='+n)).CAVE_NEW;};
const byItself=await asks(undefined,'',0),answers=[await asks(undefined,'?cave=new',1),await asks(undefined,'?cave=old',2),await asks('new','',3),await asks('old','?cave=new',4),await asks(undefined,'?cave=blue',5)];
globalThis.MOONFOREST_CAVE='new';delete globalThis.location;
const {NullEngine,Scene}=await import('@babylonjs/core');
const {MAP_RESUME_KEY,MapResumeStore,readMapResume}=await import('../src/map-resume.js');
const {warmNextMapTerrain}=await import('../src/v03/next-map-prefetch.js');
const {workerKnows}=await import('../src/v03/cave-new/switch.js');
const {cachedMapTerrain,mapTerrainCached}=await import('../src/map-terrain-cache.js');
const {mapTerrainFactory,terrainMessage}=await import('../src/map-terrain-factory.js');
const {createNewCaveTerrain}=await import('../src/v03/cave-new/terrain.js');
const november=await import('../src/witch-cave-terrain.js');
const {createCaveGate}=await import('../src/v03/cave-gate.js');
const {CaveNavigation}=await import('../src/witch-cave-navigation.js');
const {CAVE_SPAWN,FOREST_CAVE_PORTAL,mapPortals,portalHeadingTurn}=await import('../src/map-route.js');
const {carryPortalPose}=await import('../src/map-transition.js');
const {caveObstacles}=await import('../src/cave-layout.js');

test('a page can ask for either cave; asking for neither, or for nonsense, gives the one it has by itself',()=>{assert.deepEqual(answers,[true,false,true,false,byItself]);});

const land=createNewCaveTerrain(),world={mapId:'witch-cave',terrain:land,navigation:new CaveNavigation(caveObstacles())},camera={alpha:1,beta:1.2,radius:6};
const record=place=>({getItem:key=>key===MAP_RESUME_KEY?JSON.stringify({version:1,maps:{'warrior-v5':{yaw:.5,camera,...place}}}):null}),read=place=>readMapResume(record(place),'warrior-v5',world);
test('a record from the old cave: the same place in her hall and in the laboratory, which are alike; from anywhere else one begins at the mouth',()=>{
 for(const [x,z] of [[29,-27.4],[24.5,-33],[-35,-15]]){const at=read({x,z});assert.ok(at,`${x},${z}`);assert.ok(Math.hypot(at.x-x,at.z-z)<=3);assert.equal(at.yaw,.5);}
 // the old mouth, the old shrine's lake, the old crossing; and a place that by chance is floor in the new cave as well, but another room
 for(const [x,z] of [[-42,43],[-30,19],[7,27],[35,9],[-29,20]])assert.equal(read({x,z}),null,`${x},${z}`);
});
test('what is written in the new cave says so and is read again where it was; other maps say nothing',()=>{
 let text=null;const storage={getItem:()=>text,setItem:(_key,value)=>{text=value;}},store=new MapResumeStore(storage),actor={position:{x:-29,z:20},rotation:{y:1}};
 assert.equal(store.save({character:'warrior-v5',world,actor,camera},0),true);assert.equal(JSON.parse(text).maps['warrior-v5'].cave,'new');const at=readMapResume(storage,'warrior-v5',world);assert.deepEqual([at.x,at.z],[-29,20]);
 const forest={mapId:'monster-forest',terrain:{heightAt:()=>0},navigation:{free:()=>true}};assert.equal(store.save({character:'warrior-v4',world:forest,actor,camera},9000),true);const maps=JSON.parse(text).maps;assert.equal('cave' in maps['warrior-v4'],false);assert.equal(maps['warrior-v5'].cave,'new');
});
test('by whichever door she leaves the cave, she stands in the wood with the cave behind her',()=>{
 const [mouth,gap]=mapPortals('witch-cave'),behind=Math.atan2(gap.arrival.x-FOREST_CAVE_PORTAL.x,gap.arrival.z-FOREST_CAVE_PORTAL.z),near=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))<1e-9;
 for(const [door,walks] of [[mouth,Math.atan2(mouth.x-CAVE_SPAWN.x,mouth.z-CAVE_SPAWN.z)],[gap,Math.atan2(56.6-54.8,-26.6+35)]]){
  const actor={rotation:{y:walks}},camera={alpha:1},pan={x:0,y:0,z:0};carryPortalPose(actor,camera,pan,{from:'warrior-v5',to:'warrior-v4',place:{x:door.x-.8,z:door.z-1.1}});
  assert.ok(near(actor.rotation.y,behind),`${door.x},${door.z}: ${actor.rotation.y}`);assert.ok(near(camera.alpha+actor.rotation.y,1+walks),'the lens turns with her');}
 assert.equal(portalHeadingTurn('warrior-v5','warrior-v4'),portalHeadingTurn('warrior-v5','warrior-v4',mouth),'nobody says where: the mouth');
});
test('the bars of the back stair ask for their own winch, also in a record that had opened the gate of the old cave',()=>{
 const kept=new Map([['v03-cave-gate-v1','1'],['r1:cave-gate','1']]),storage=()=>({getItem:key=>kept.get(key)??null,setItem:(key,value)=>kept.set(key,value),removeItem:key=>kept.delete(key)}),gate=createCaveGate({api:{},hud:{},t:key=>key,storage});
 gate.bind(null);assert.equal(gate.open,false);gate.bind('r1');assert.equal(gate.open,false);kept.set('r1:cave-gate:new','1');gate.bind('r1');assert.equal(gate.open,true);gate.bind('r1',true);assert.equal(gate.open,false);assert.equal(kept.get('r1:cave-gate'),'1','the old one is left as it was');gate.dispose();
});
test('the ground of the new cave is never asked of the terrain worker, which would answer with the old one; it is ready when she arrives',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});const factory=mapTerrainFactory('witch-cave',true);assert.equal(factory,createNewCaveTerrain);let asked=0;
 const done=await warmNextMapTerrain({scene,gameplayV03:true},'witch-cave',{createWorker:()=>{asked++;throw new Error('asked');}});
 assert.equal(done,true);assert.equal(asked,0);assert.equal(mapTerrainCached(engine,factory),true);
 const ground=cachedMapTerrain(engine,factory),old=november.createWitchCaveTerrain();let apart=0;for(const [x,z] of [[37,43],[24,21],[-4,33],[-31,17],[-37,-4],[29,-27],[20,-.4]]){assert.ok(Math.abs(ground.heightAt(x,z)-land.heightAt(x,z))<1e-6);if(Math.abs(ground.heightAt(x,z)-old.heightAt(x,z))>1)apart++;}
 assert.ok(apart>=5,'the two grounds lie apart at '+apart+' of 7 places');
 // nor may it be asked for November's cave by a page that has it only because its address says so, once pages have the new one by themselves: it would answer with the new ground
 assert.deepEqual([[false,false],[false,true],[true,false],[true,true]].map(([page,itself])=>workerKnows('witch-cave',page,itself)),[true,false,false,false]);for(const map of ['village','great-plains','monster-forest'])assert.equal(workerKnows(map,false,true),true);
 // the others are asked of it as before
 let other=0;const plain=await warmNextMapTerrain({scene,gameplayV03:true},'monster-forest',{createWorker:()=>{other++;const worker={postMessage(){queueMicrotask(()=>worker.onmessage({data:terrainMessage('monster-forest',true)}));},terminate(){}};return worker;}});assert.equal(plain,true);assert.equal(other,1);
});
