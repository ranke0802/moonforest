import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshBuilder,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {GLTFFileLoader} from '@babylonjs/loaders/glTF/glTFFileLoader.js';
import '@babylonjs/loaders/glTF/index.js';
import {JumpSurfaces} from '../src/v03/jump-surfaces.js';
import {WarriorJump} from '../src/v03/warrior-jump.js';
import {VillageNavigation} from '../src/village-navigation.js';
import {cellKey} from '../src/village-visibility.js';
import {forestObstacles,FOREST_PLACEMENTS} from '../src/monster-forest-layout.js';
import {createVillageTransform} from '../src/village-environment.js';
import {instantiateStaticMap} from '../src/static-map-instances.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';

const dt=1/60,assets=new URL('../public/assets/',import.meta.url);
function bounds(record){
 record.min=new Vector3(Infinity,Infinity,Infinity);record.max=new Vector3(-Infinity,-Infinity,-Infinity);
 for(const mesh of record.meshes){
  mesh.computeWorldMatrix(true);
  const box=mesh.getBoundingInfo().boundingBox;record.min.minimizeInPlace(box.minimumWorld);record.max.maximizeInPlace(box.maximumWorld);
 }
 return record;
}
function fixture(t){
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>engine.dispose());
 const terrain={heightAt:()=>0,place(p){p.y=this.heightAt(p.x,p.z);return p;}};
 return {world:{mapId:'monster-forest',scene,terrain,villageVisibility:{cells:new Map()}},surface:new JumpSurfaces(),jump:new WarriorJump()};
}
function install(world,records,obstacles){
 const cells=world.villageVisibility.cells;cells.clear();
 for(const r of records){const k=cellKey(r.placement.x,r.placement.z);if(!cells.has(k))cells.set(k,{records:[]});cells.get(k).records.push(bounds(r));}
 world.navigation=new VillageNavigation(obstacles);
}
function box(world,id,x,height,kind='prop'){
 const mesh=MeshBuilder.CreateBox(id,{width:2,height,depth:2},world.scene);mesh.position.set(x,height/2,0);
 const record={placement:{id,x,z:0,kind,asset:id},meshes:[mesh],root:mesh};
 return {record,solid:{id,x,z:0,shape:'box',halfWidth:1,halfDepth:1,radius:1.42,yaw:0,height:9}};
}
function horizontal(f,p,to){
 const before=p.clone();p.x=to;
 if(!f.surface.constrain(f.world,p,before,f.jump,.29,100))f.world.navigation.constrain(p,before,.29,100);
}
function tick(f,p){
 if(f.jump.flying&&f.jump.fly(dt))f.jump.land();
 f.surface.place(f.world,p,f.jump,dt);
 return p.y+Math.max(0,f.jump.height);
}

test('lands on a real fractional-height prop, jumps again from it, walks/falls off, and crosses above it',t=>{
 const f=fixture(t),b=box(f.world,'crate',0,.72);install(f.world,[b.record],[b.solid]);
 const p=new Vector3(-1.42,0,0);
 f.jump.takeoff(0);for(let i=0;i<22;i++)tick(f,p);
 for(let i=0;i<16;i++){horizontal(f,p,p.x+.07);tick(f,p);}
 while(f.jump.flying)tick(f,p);
 assert.ok(p.x>-.95);assert.ok(Math.abs(p.y-.72)<.001);assert.equal(f.jump.landingSerial,1);
 f.jump.takeoff(0);let peak=p.y;
 for(let i=0;i<60;i++)peak=Math.max(peak,tick(f,p));
 assert.ok(Math.abs(peak-1.82)<.005);assert.ok(Math.abs(p.y-.72)<.001);
 while(p.x<1.2){horizontal(f,p,p.x+.09);tick(f,p);}
 assert.equal(f.jump.flying,true);assert.ok(p.y+f.jump.height>.5);
 while(f.jump.flying)tick(f,p);assert.equal(p.y,0);
 // A fast flat crossing touches neither the top nor an invisible full-height wall.
 p.set(-1.4,0,0);f.jump.takeoff(0);for(let i=0;i<20;i++)tick(f,p);
 for(let i=0;i<12;i++){horizontal(f,p,p.x+.25);tick(f,p);}
 assert.ok(p.x>1.3);assert.ok(f.jump.flying);
});

test('high face blocks, destroyed and released map surfaces cannot hold the player',t=>{
 const f=fixture(t),b=box(f.world,'wall',0,5,'wall'),p=new Vector3(-1.31,0,0);
 install(f.world,[b.record],[b.solid]);f.jump.takeoff(0);
 for(let i=0;i<32;i++){tick(f,p);horizontal(f,p,p.x+.13);}
 assert.ok(p.x<=-1.285);
 const c=box(f.world,'chest',3,.75);install(f.world,[c.record],[c.solid]);p.set(3,0,0);
 f.jump.carry(1,0,-1,0);f.jump.uncarry();for(let i=0;i<32;i++)tick(f,p);
 assert.equal(p.y,.75);assert.equal(f.surface.support,c.record);
 c.record.destructionHidden=true;f.world.navigation=new VillageNavigation([]);tick(f,p);
 assert.equal(f.jump.flying,true);assert.equal(f.surface.support,null);
 for(let i=0;i<60;i++)tick(f,p);assert.equal(p.y,0);
 f.surface.reset();assert.equal(f.surface.navigation,null);assert.equal(f.surface.over.size,0);
});
test('a settled rubble top supports the feet and republishing a removed blocker starts a fall',t=>{
 const f=fixture(t),rubble={id:'rubble:home:1',source:'destruction-rubble',shape:'box',halfWidth:1,halfDepth:.8,x:0,z:0,yaw:.4,radius:1.28,height:.8};
 install(f.world,[],[rubble]);const p=new Vector3(0,0,0);
 f.jump.carry(1.3);f.jump.uncarry();for(let i=0;i<90;i++)tick(f,p);
 assert.equal(p.y,.8);assert.equal(f.surface.supportSolid,rubble);
 // Encounters re-place the player's anchor during hit resolution.
 p.y=0;assert.ok(f.surface.anchor(f.world,p));assert.equal(p.y,.8);
 f.world.navigation=new VillageNavigation([]);tick(f,p);assert.ok(f.jump.flying);
 assert.equal(f.surface.anchor(f.world,p),false);
});
test('a long air step cannot skip a narrow high crest',t=>{
 const f=fixture(t),b=box(f.world,'rock',0,3,'rock');b.record.meshes[0].scaling.x=.25;
 b.solid.halfWidth=.25;install(f.world,[b.record],[b.solid]);
 const p=new Vector3(-1,0,0);f.jump.carry(1.4);f.jump.uncarry();horizontal(f,p,1);
 assert.ok(p.x<-.5);
});
test('surface contact reads a shipped instanced forest rock and its real footprint',async t=>{
 const f=fixture(t),{world,surface,jump}=f;
 const p=FOREST_PLACEMENTS.find(r=>r.id==='forest-rock-01-mossy-boulder-71');
 const config=JSON.parse(readFileSync(new URL('monster-forest.json',assets))).assets[p.asset];
 const lod=config.lods.find(l=>l.level===2);
 const {gltf,files}=await readRuntimeGltf(new URL(lod.model,assets));
 for(const b of gltf.buffers)if(b.uri)b.uri='data:application/octet-stream;base64,'+Buffer.from(files.get(b.uri).data).toString('base64');
 const loader=new GLTFFileLoader();loader.skipMaterials=true;const container=await loader.loadAssetContainerAsync(world.scene,{json:gltf},'');
 const {root,facing}=createVillageTransform(world,p,config),instance=instantiateStaticMap(container,name=>name+'-jump');
 for(const n of instance.rootNodes)n.parent=facing;
 const row={root,placement:p,meshes:root.getChildMeshes().filter(m=>m.getTotalVertices())};
 const solid=forestObstacles().find(s=>s.id===p.id);install(world,[row],[solid]);
 const top=surface.top(world,row,p.x,p.z);
 assert.ok(top>.1&&Number.isFinite(top));assert.equal(surface.walkable,true);
 assert.ok(Math.abs(solid.height-top)>.1);
 t.diagnostic('forest-rock-01-mossy-boulder-71 centre top '+top.toFixed(3)+' m; navigation height '+solid.height+' m');
 assert.equal(surface.top(world,row,row.max.x+.01,p.z),-Infinity);
 const feet=new Vector3(p.x,0,p.z);jump.carry(top+.65,0,-1,0);jump.uncarry();
 for(let i=0;i<90;i++)tick(f,feet);assert.ok(Math.abs(feet.y-top)<.001);
 // Actual takeoff just outside the west collider: clear the flank, release the
 // stick over the crown, then land from a double jump without a position warp.
 surface.reset();jump.reset();feet.set(row.min.x-.7,0,p.z);jump.takeoff(0);
 let furthest=feet.x;
 for(let i=0;i<150;i++){
  if(i===17)jump.startDouble(1,0,4);
  if(jump.flying&&jump.fly(dt))jump.land();
  if(jump.flying&&feet.x<p.x)horizontal(f,feet,Math.min(p.x,feet.x+dt*4));
  surface.place(world,feet,jump,dt);furthest=Math.max(furthest,feet.x);
 }
 assert.ok(Math.abs(feet.x-p.x)<.01,'stopped at '+furthest+' m before the '+p.x+' m crown');
 assert.ok(Math.abs(feet.y-top)<.001,'landed at '+feet.y+' m');
 root.dispose();container.dispose();
});

test('releasing a map drops the last touched placement and its collider',{skip:!globalThis.gc&&'run with --expose-gc'},async t=>{
 const f=fixture(t),p=new Vector3(0,0,0);
 const refs=(()=>{
  const b=box(f.world,'crate',0,.7);
  install(f.world,[b.record],[b.solid]);f.jump.carry(1);f.jump.uncarry();
  for(let i=0;i<60;i++)tick(f,p);assert.equal(f.surface.support,b.record);
  const refs=[new WeakRef(b.record),new WeakRef(b.solid),new WeakRef(f.world.navigation)];
  f.surface.reset();install(f.world,[],[]);b.record.root.dispose();return refs;
 })();
 for(let i=0;i<4;i++){await new Promise(r=>setImmediate(r));globalThis.gc();}
 assert.ok(refs.every(ref=>ref.deref()===undefined));
});
