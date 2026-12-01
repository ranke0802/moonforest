import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera, Color3, NullEngine, Ray, Scene, StandardMaterial, Vector3} from '@babylonjs/core';
import {GLTFFileLoader} from '@babylonjs/loaders/glTF/glTFFileLoader.js';
import '@babylonjs/loaders/glTF/index.js';
import {VILLAGE_PLACEMENTS} from '../src/village-layout.js';
import {FOREST_PLACEMENTS} from '../src/monster-forest-layout.js';
import {createVillageTransform} from '../src/village-environment.js';
import {instantiateStaticMap} from '../src/static-map-instances.js';
import {CAVE_BREACH_PLACEMENT,DESTRUCTIBLES} from '../src/v03/data/destructibles.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {VillageOutlines} from '../src/village-outlines.js';
import {createDestruction} from '../src/v03/destruction.js';
import {createFallingContact} from '../src/v03/falling-scenery-hit.js';
import {Matrix} from '@babylonjs/core';
import {createRubbleDust} from '../src/v03/jump-pose.js';
import {createDestructionVisual} from '../src/v03/destruction-visual.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {applyDestroyed} from '../src/v03/destruction-world.js';
import {mapNavigation,mapScenePlacements} from '../src/world.js';
import {setWorldCharacter} from '../src/world-limits.js';
import {linksOf} from '../src/navigation.js';

const assets=new URL('../public/assets/',import.meta.url);
const placements=[...mapScenePlacements('great-plains',true),...settlementPlacements('village',VILLAGE_PLACEMENTS),
  ...settlementPlacements('monster-forest',FOREST_PLACEMENTS),CAVE_BREACH_PLACEMENT];
const rounded=value=>Math.round(value*1000);
const signature=(p,u,v)=>[p.x,p.y,p.z,u,v].map(rounded).join(',');

async function fixture(t,d) {
  const engine=new NullEngine(), scene=new Scene(engine);
  t.after(()=>engine.dispose());
  const world={mapId:d.mapId,scene,terrain:{heightAt:(x,z)=>.01*x-.015*z}};
  world.camera=scene.activeCamera=new ArcRotateCamera('camera',0,.8,14,new Vector3(d.x,1,d.z),scene);
  const placement=placements.find(p=>p.id===d.id);
  assert.ok(placement,'actual release placement '+d.id);
  const config=JSON.parse(readFileSync(new URL(d.mapId+'.json',assets))).assets[placement.asset];
  const lod=config.lods.find(l=>l.level===2);
  const {gltf,files}=await readRuntimeGltf(new URL(lod.model,assets));
  for (const b of gltf.buffers) if (b.uri) b.uri='data:application/octet-stream;base64,'+Buffer.from(files.get(b.uri).data).toString('base64');
  const loader=new GLTFFileLoader(); loader.skipMaterials=true;
  const container=await loader.loadAssetContainerAsync(scene,{json:gltf},'');
  const sources=container.meshes.filter(m=>m.getTotalVertices());
  const paint=new StandardMaterial('paint',scene); paint.diffuseColor=new Color3(.48,.35,.19);
  for (const m of sources) m.material=paint;
  const {root,facing}=createVillageTransform(world,placement,config);
  const instance=instantiateStaticMap(container,name=>name+'-test');
  for (const n of instance.rootNodes) n.parent=facing;
  const record={root,placement,meshes:root.getChildMeshes().filter(m=>m.getTotalVertices()>0)};
  t.after(()=>{root.dispose();container.dispose();});
  return {world,record,paint};
}
function vertices(mesh, matrix, callback) {
  const p=mesh.getVerticesData('position'),uv=mesh.getVerticesData('uv'),point=Vector3.Zero();
  for (let i=0;i<p.length/3;i++) {
    Vector3.FromArrayToRef(p,i*3,point); Vector3.TransformCoordinatesToRef(point,matrix,point);
    callback(point,uv[i*2],uv[i*2+1],i);
  }
}

for (const d of DESTRUCTIBLES) test(d.kind+' cuts the shipped textured surface, settles on the ground, restores and releases only owned resources',async t=>{
  const {world,record,paint}=await fixture(t,d), {scene}=world;
  // Save restore may suppress the original before its LOD finishes installing.
  record.root.setEnabled(false);
  const landings=[];
  world.destruction={landDust:(x,y,z,strength,width,height)=>landings.push({x,y,z,width,height})};
  const visual=createDestructionVisual(world);
  t.after(()=>visual.dispose());
  const before=[scene.meshes.length,scene.geometries.length,scene.materials.length,scene.textures.length,scene.transformNodes.length];
  assert.equal(await visual.prepare({...record,meshes:[]},d),false);
  const promise=visual.prepare(record,d); assert.equal(visual.prepare(record,d),promise);
  assert.equal(await promise,true);
  const owner=scene.getTransformNodeByName('wreck-'+d.id), pieces=owner.getChildTransformNodes(true), meshes=owner.getChildMeshes();
  assert.equal(pieces.length,({cart:4,fence:3,house:12,tree:2,stone:3,boulder:5,'cave-wall':6})[d.kind]);
  assert.ok(meshes.every(m=>!m.isEnabled()&&m.material===paint&&m.hasVertexAlpha===false));
  const readyCounts=[scene.meshes.length,scene.geometries.length,scene.materials.length,Object.keys(scene.getEngine()._compiledEffects).length];
  const sourcePoints=new Set(),surface=new Set(), witness=[];
  for (const m of record.meshes) vertices(m,m.computeWorldMatrix(true),(p,u,v)=>sourcePoints.add(signature(p,u,v)));
  assert.equal(visual.collapse(record,d,{x:-1,z:.1}),true);
  let heightBefore=-Infinity,heightAfter=-Infinity, cutVertices=0;
  for (const m of meshes) {
    const colors=m.getVerticesData('color');
    vertices(m,m.computeWorldMatrix(true),(p,u,v,i)=>{
      if (colors[i*4]<.99) cutVertices++; else surface.add(signature(p,u,v));
      heightBefore=Math.max(heightBefore,p.y);
    });
  }
  assert.ok(cutVertices>10,'cut faces close the interior');
  let originals=0; for (const s of sourcePoints) if(surface.has(s)) originals++;
  assert.ok(originals/sourcePoints.size>.98,'actual painted vertices and UVs survive the placement rotation and glTF handedness');
  visual.update(.26);
  assert.ok(pieces.some(p=>Math.abs(p.rotationQuaternion.w-1)>.00001));
  assert.equal(landings.length,0,'dust waits for a surface to touch down');
  for(let tick=0;tick<120;tick++)visual.update(1/60);
  const expectedLandings=d.kind==='house'?3:0;
  assert.equal(landings.length,expectedLandings);
  if(d.kind==='house')assert.ok(landings.every(p=>p.width>0&&p.height>0));
  for(const p of landings)assert.equal(p.y,world.terrain.heightAt(p.x,p.z));
  const inv=owner.computeWorldMatrix(true).clone().invert();
  const blockers=visual.getBlockers(record);
  assert.ok(['stone','fence','cart'].includes(d.kind)?blockers.length===0:blockers.length>0);
  const cave=d.mapId==='witch-cave',forest=d.mapId==='monster-forest',plains=d.mapId==='great-plains';
  setWorldCharacter(cave?'warrior-v5':forest?'warrior-v4':plains?'warrior-plains':'warrior-v3');
  Object.assign(world,{ground:{},gameplayV03:true,village:true,cave,forest,plains,placements:mapScenePlacements(d.mapId,true)});
  const originalNavigation=world.navigation=mapNavigation(world);
  originalNavigation.grid(.34,52);
  // Restoring a save can open the route before the far LOD and rubble are ready.
  assert.ok(applyDestroyed(world,[d.id]));
  const footprints=new Map([[d.id,blockers]]);
  assert.equal(applyDestroyed(world,[d.id],footprints),!!blockers.length);
  assert.equal(applyDestroyed(world,[d.id],footprints),false);
  for(const blocker of blockers){
    const r=owner.getChildren().find(node=>node.name.endsWith('-'+blocker.id.split(':').at(-1)));
    const top=world.terrain.heightAt(blocker.x,blocker.z)+blocker.height;
    const ray=new Ray(new Vector3(blocker.x,top+8,blocker.z),Vector3.Down(),16);
    const surfaces=r.getChildMeshes().map(mesh=>{mesh.computeWorldMatrix(true);return ray.intersectsMesh(mesh).pickedPoint?.y??-Infinity;});
    assert.ok(Math.abs(top-Math.max(...surfaces))<.15,'box centre supports a real rendered surface');
    assert.ok(world.navigation.obstacles.includes(blocker));
    assert.equal(world.navigation.free(blocker,.34,65),false);
  }
  const control=new originalNavigation.constructor(world.navigation.obstacles);
  const actual=world.navigation.grid(.34,52),reference=control.grid(.34,52);
  assert.deepEqual(actual.map(n=>n.free),reference.map(n=>n.free));
  assert.deepEqual(linksOf(actual).mask,linksOf(reference).mask);
  if(d.kind==='cave-wall'){
    const along=t=>({x:d.x+Math.sin(d.yaw)*t,z:d.z+Math.cos(d.yaw)*t});
    assert.ok(world.navigation.segmentClear(along(-4),along(4),.7),'rubble leaves the crosscut open');
  }
  applyDestroyed(world,[]);
  assert.ok(!world.navigation.obstacles.some(o=>o.source==='destruction-rubble'));
  for (const m of meshes) {
    const local=m.computeWorldMatrix(true).multiply(inv);
    const min={x:Infinity,h:Infinity}, max={x:-Infinity};
    vertices(m,local,p=>{min.x=Math.min(min.x,p.x);max.x=Math.max(max.x,p.x);});
    vertices(m,m.getWorldMatrix(),p=>{heightAfter=Math.max(heightAfter,p.y);min.h=Math.min(min.h,p.y-world.terrain.heightAt(p.x,p.z));});
    if (d.kind==='house'||d.kind==='cave-wall') assert.ok(min.x>1.049||max.x< -1.049,'2m walkable aisle');
    if (d.kind!=='tree') assert.ok(min.h<.055&&min.h>-.22,'debris rests against the sloping ground; clearance '+min.h);
    witness.push([...m.getWorldMatrix().m]);
  }
  if (['house','tree','cave-wall'].includes(d.kind)) assert.ok(heightAfter<heightBefore-.55,'standing silhouette is gone');
  record.fogVisible=false; visual.update(0); assert.equal(owner.isEnabled(),false);
  record.fogVisible=true; visual.update(0); assert.equal(owner.isEnabled(),true);
  assert.deepEqual([scene.meshes.length,scene.geometries.length,scene.materials.length,Object.keys(scene.getEngine()._compiledEffects).length],readyCounts);
  assert.equal(visual.collapse(record,d,{x:0,z:-1},true),true);
  visual.dispose();
  assert.deepEqual([scene.meshes.length,scene.geometries.length,scene.materials.length,scene.textures.length,scene.transformNodes.length],before);
  const restore=createDestructionVisual(world);
  assert.equal(await restore.prepare(record,d),true);
  assert.equal(record.root.isEnabled(),false);
  assert.equal(restore.collapse(record,d,{x:0,z:1},true),true);
  restore.update(2);assert.equal(landings.length,expectedLandings,'restoring never replays impact dust');
  const again=scene.getTransformNodeByName('wreck-'+d.id).getChildMeshes();
  again.forEach((m,i)=>assert.deepEqual([...m.computeWorldMatrix(true).m],witness[i]));
  restore.dispose();
});

test('map disposal during preparation cancels the owned work and leaves no partly built wreck',async t=>{
  const d=DESTRUCTIBLES[0],{world,record}=await fixture(t,d);
  const visual=createDestructionVisual(world), before=world.scene.meshes.length;
  const pending=visual.prepare(record,d);visual.dispose();
  assert.equal(await pending,false);
  assert.equal(world.scene.getTransformNodeByName('wreck-'+d.id),null);
  assert.equal(world.scene.meshes.length,before);
});

test('nearby placed rubble retains painted geometry, survives camera turns and streams back at its placement',async t=>{
 const d=DESTRUCTIBLES.find(t=>t.kind==='tree');
 const {world,record,paint}=await fixture(t,d);
 const {placedRubble}=await import('../src/v03/placed-rubble.js');
 const fx=placedRubble(world);t.after(()=>fx.dispose());
 let ready;
 const installed=new Promise(resolve=>{ready=resolve;});
 const list=[];
 for(let i=0;i<12;i++){
  const id='other-oak-'+i;
  const r={...record,placement:{...record.placement,id},cellActive:false};
  const desc={...d,id,placed:true};list.push([r,desc]);
  fx.show(r,desc,null,true,i===11?ready:undefined);
 }
 const tick=setInterval(()=>fx.update(.02),10);
 try{await installed;}finally{clearInterval(tick);}
 const root=id=>world.scene.getTransformNodeByName('fallen-'+id);
 const geometry=root(list[0][1].id).getChildMeshes()[0].geometry;
 for(const [,p] of list){
  const pieces=root(p.id).getChildMeshes();
  assert.ok(pieces.every(m=>m.isEnabled()&&m.material===paint&&m.getVerticesData('uv').length>0));
  assert.equal(pieces[0].geometry,geometry);
  const center=pieces[0].computeWorldMatrix(true).getTranslation();
  assert.ok(Math.hypot(center.x-d.x,center.z-d.z)<15,'position matches the tree');
 }
 world.camera.alpha+=Math.PI;fx.update(.3);
 assert.ok(list.every(([,p])=>root(p.id)?.isEnabled()));
 world.camera.target.x+=100;fx.update(.3);
 assert.equal(root(list[0][1].id),null);
 world.camera.target.x-=100;for(let i=0;i<12;i++)fx.update(.3);
 assert.ok(list.every(([,p])=>root(p.id)?.isEnabled()));
 fx.dispose();assert.equal(root(list[0][1].id),null);
});

test('the actual fractured boulder and its streamed copy draw scenery silhouette ink only while visible',async t=>{
 const d=DESTRUCTIBLES.find(row=>row.kind==='boulder');
 const {world,record}=await fixture(t,d),{scene}=world;
 world.gameplayV03=true;world.touchDevice=true;
 // NullEngine has no GPU upload for the single-texel inactive cave sampler.
 caveFogFallback(scene).getInternalTexture().isReady=true;
 const stats={},ink=world.sceneryInk=new VillageOutlines(world,[],stats);
 const visual=createDestructionVisual(world);
 t.after(()=>{visual.dispose();ink.dispose();});
 record.root.setEnabled(false);
 const placed={...d,placed:true};
 assert.ok(await visual.prepare(record,placed));
 const draw=()=>{ink.next=0;const before=stats.outlineDraws??0;scene.render();return (stats.outlineDraws??0)-before;};
 assert.equal(draw(),0,'unbroken or cached templates never draw');
 assert.ok(visual.collapse(record,placed,{x:1,z:0},true));
 assert.ok(draw()>0,'painted boulder pieces submit a second silhouette pass');
 const template=scene.getTransformNodeByName('wreck-'+d.id);template.setEnabled(false);
 const copy=visual.copyPrepared(record,record,placed,null,true);
 assert.ok(draw()>0,'a streamed copy gets its own visible silhouette');
 copy.root.setEnabled(false);assert.equal(draw(),0);
 copy.root.setEnabled(true);assert.ok(draw()>0);
 copy.root.dispose();visual.release(record);
 assert.equal(ink.rubbleRecords.size,0);assert.equal(ink.rubbleMeshes.size,0);
 assert.equal(ink.entries.length,0);assert.equal(draw(),0);
});

for(const kind of ['house','tree'])test('attacks, passage and slot restoration on the shipped '+kind,async t=>{
 const d=DESTRUCTIBLES.find(p=>p.kind===kind),{world,record}=await fixture(t,d);
 const original=record.root.getHierarchyBoundingVectors(true);
 Object.assign(record,original);
 setWorldCharacter('warrior-v3');
 Object.assign(world,{gameplayV03:true,village:true,ground:{},placements:[record.placement],villagePrepared:{records:[record]}});
 world.navigation=mapNavigation(world);
 const saved=new Map(),storage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k),keysStartingWith:prefix=>[...saved.keys()].filter(k=>k.startsWith(prefix))};
 const shadows=new Set();world.shadows={addShadowCaster:m=>shadows.add(m),removeShadowCaster:m=>shadows.delete(m)};world.touchDevice=true;
 const game=world.destruction=createDestruction(world,{storage});game.enter();
 const mask=()=>Number(storage.getItem('v03-fragments-v1:village:'+d.id)??0);
 const root=()=>world.scene.getTransformNodeByName('fallen-'+d.id);
 async function until(check,msg){
  const deadline=Date.now()+15000;
  while(!check()&&Date.now()<deadline){game.update(.1);await new Promise(r=>setTimeout(r,8));}
  assert.ok(check(),msg);
 }
 try{
  let top=Vector3.Zero();top.y=-Infinity;
  for(const m of record.meshes)vertices(m,m.computeWorldMatrix(true),v=>{if(v.y>top.y)top=v.clone();});
  game.waveHit(d.id,top,true);
  await until(()=>mask()>0,'actual impact creates a saved mask');
  assert.ok(record.destructionHidden);
  const first=mask(),blocks=()=>world.navigation.obstacles.filter(o=>o.structureId===d.id);
  if(kind==='house'){
   assert.equal((first&(first-1)),0,'only the hit roof panel falls');
   assert.ok(blocks().some(o=>o.standing),'other walls keep collision');
   for(let i=0;i<40;i++)game.update(.05);
   game.enter();await until(()=>root()?.isEnabled(),'partial house reloads');
   assert.equal(mask(),first);
   for(const path of ['0000','0001','001','010','0110','0111']){
    const wall=root().getChildren().find(p=>p.name.endsWith('-'+path));
    const mesh=wall?.getChildMeshes()[0];if(!mesh)continue;
    mesh.computeWorldMatrix(true);game.waveHit(d.id,mesh.getBoundingInfo().boundingBox.centerWorld,true);
    if(!blocks().some(o=>o.standing))break;
   }
   assert.ok(blocks().length>0&&!blocks().some(o=>o.standing),'support loss collapses remaining walls and roof');
   for(let i=0;i<40;i++)game.update(.05);
   for(const radius of [.3,.5]){
    assert.ok(blocks().some(o=>!world.navigation.free(o,radius,70)),'solid rubble for actors');
    const middle=t=>({x:d.x+Math.sin(d.yaw)*t,z:d.z+Math.cos(d.yaw)*t});
    assert.ok(world.navigation.segmentClear(middle(-1),middle(1),radius),'passage between slabs');
   }
  }else{
   for(let i=0;i<40;i++)game.update(.05);
   const trunk=blocks().find(o=>o.id.startsWith('trunk:'));assert.ok(trunk);
   game.waveHit(d.id,{x:trunk.x+15,y:0,z:trunk.z+15},true);assert.equal(mask(),1);
   const sections=root().getChildMeshes().filter(m=>m.metadata?.treeSection);
   assert.equal(new Set(sections.map(m=>m.metadata.treeSection)).size,3,'three real sections of the fallen tree');
   const pointOn=m=>Vector3.TransformCoordinates(Vector3.FromArray(m.getVerticesData('position')),m.computeWorldMatrix(true));
   const before=sections.map(pointOn),geometries=sections.map(m=>m.geometry);
   const meshCount=root().getChildMeshes().length;
   game.waveHit(d.id,{x:trunk.x,y:world.terrain.heightAt(trunk.x,trunk.z)+.25,z:trunk.z},false);
   assert.equal(mask(),3);assert.equal(blocks().length,0);
   assert.equal(root().getChildMeshes().length,meshCount,'no substitute mesh appears on the second strike');
   sections.forEach((m,i)=>assert.ok(Vector3.Distance(before[i],pointOn(m))<.001,'first split frame matches the fallen pose'));
   for(let i=0;i<12;i++)game.update(.05);
   const settled=sections.map(pointOn);
   const lower=sections.findIndex(m=>m.metadata.treeSection==='10');
   const middle=sections.findIndex(m=>m.metadata.treeSection==='110');
   const direction=new Vector3(Math.sin(trunk.yaw),0,Math.cos(trunk.yaw));
   const separation=points=>Vector3.Dot(points[middle].subtract(points[lower]),direction);
   assert.ok(separation(settled)-separation(before)>1,'the lower joint opens by a full actor width');
   sections.forEach((m,i)=>{
    assert.ok(m.isEnabled()&&m.geometry===geometries[i]&&m.material,'the same painted trunk, branches and crown stay visible');
    assert.ok(Vector3.Distance(settled[i],before[i])>.1,'the section separates from its old position');
    assert.ok(m.scaling.equals(Vector3.One()),'full-sized pieces');
   });
   game.enter();await until(()=>root()?.isEnabled(),'cleared tree reloads');assert.equal(blocks().length,0);
   const restored=root().getChildMeshes().filter(m=>m.metadata?.treeSection);
   assert.equal(restored.length,settled.length);
   restored.forEach((m,i)=>assert.ok(Vector3.Distance(pointOn(m),settled[i])<.001,'old slot restores the same settled pieces'));
  }
  game.update(.3);assert.ok(shadows.size>0&&shadows.size<=24,'nearby rubble casts within the touch budget');
  game.restoreAll();assert.equal(mask(),0);assert.ok(!record.destructionHidden);assert.equal(shadows.size,0);
 }finally{game.dispose();}
});

test('a falling log and a wall strike each overlapping actor once per collapse',()=>{
 const pos=new Vector3(),player={position:pos},foe={active:true,actor:{position:pos},brain:{hp:100,hit(e){this.hp-=e.damage;return true;}}};
 const far={...foe,actor:{position:new Vector3(5,0,0)}};
 for(const [kind,power] of [['tree',24],['house',38]]){
  foe.brain.hp=100;const battle={combat:{hp:100,defense:0},playerHit(){},onDamage(){},onChange(){},encounters:[foe,far]};
  const hit=createFallingContact(()=>player,()=>battle,()=>true);
  const state={descriptor:{kind},hazard:new Set()},piece={node:{computeWorldMatrix:()=>Matrix.Identity()},min:new Vector3(-.5,-1,-.5),max:new Vector3(.5,3,.5)};
  hit(state,piece);hit(state,piece);
  assert.equal(battle.combat.hp,100-power);assert.equal(foe.brain.hp,100-power);assert.equal(state.hazard.has(far),false);
 }
});

test('three shared dust slots linger after building impacts and release on disposal',async t=>{
 const {world}=await fixture(t,DESTRUCTIBLES[0]);
 caveFogFallback(world.scene).getInternalTexture().isReady=true;
 const slots=createRubbleDust(world.scene);
 try{
  const meshes=world.scene.meshes.filter(m=>m.name==='v03-rubble-dust');
  assert.equal(meshes.length,3);assert.equal(new Set(meshes.map(m=>m.geometry)).size,1);
  for(let i=0;i<100&&!meshes.some(m=>m.isEnabled());i++){
   slots.land(0,0,0,1,9,6);await new Promise(r=>setTimeout(r,5));
  }
  const cloud=meshes.find(m=>m.isEnabled());assert.ok(cloud);
  assert.ok(cloud.scaling.x*2>=9);
  for(let i=0;i<45;i++)slots.update(.1);
  assert.ok(cloud.isEnabled());slots.update(.1);slots.update(.1);assert.equal(cloud.isEnabled(),false);
  slots.land(1,0,0,1,0,0);for(let i=0;i<9;i++)slots.update(.1);
  assert.ok(meshes.every(m=>!m.isEnabled()));
 }finally{slots.dispose();}
});
