import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshBuilder, NullEngine, Scene, Vector3 } from '@babylonjs/core';
import { createTrainingTargets } from '../src/targets.js';

function fixture(onDamage) {
  const engine = new NullEngine(), scene = new Scene(engine), casters = new Set();
  scene.useRightHandedSystem = true;
  const shadows = { addShadowCaster(mesh) { casters.add(mesh); }, removeShadowCaster(mesh) { casters.delete(mesh); } };
  const training = createTrainingTargets(scene, shadows,onDamage);
  return { engine, scene, training, casters, close() { training.dispose(); scene.dispose(); engine.dispose(); } };
}

test('exactly one target uses horizontal metres, exact range boundaries and stable identity', () => {
  const f = fixture(), t = f.training;
  assert.equal(t.targets.length, 1);
  assert.equal(t.selectNearest(Vector3.Zero()).id, 'dummy-south');
  assert.equal(t.selectNearest(new Vector3(0, 100, 0)), t.targets[0]);
  assert.equal(t.selectNearest(Vector3.Zero(), 4.12), null);
  assert.equal(t.selectNearest(Vector3.Zero(), Math.sqrt(17)), t.targets[0]);
  assert.equal(t.selectNearest(new Vector3(-1, 0, -4), 0), t.targets[0]);
  assert.equal(t.selectNearest(new Vector3(0, 0, 100)), null);
  assert.equal(t.selectNearest(Vector3.Zero(), -1), null);
  assert.equal(t.selectNearest(new Vector3(NaN, 0, 0)), null);
  const target = t.targets[0], aimPoint = target.aimPoint;
  t.update(.016);
  assert.equal(t.targets[0], target); assert.equal(target.aimPoint, aimPoint);
  assert.ok(target.aimPoint.y > 1 && target.aimPoint.y < 1.2);
  f.close();
});

test('selection affects only the selected ground ring and clears invalid targets', () => {
  const f = fixture(), t = f.training;
  t.setSelected(t.targets[0]);
  for (const target of t.targets) assert.equal(f.scene.getMeshByName(`training-${target.id}-selection`).isVisible, true);
  assert.equal(t.setSelected({ id: t.targets[0].id }), null, 'Foreign lookalike objects are not owned targets');
  for (const target of t.targets) assert.equal(f.scene.getMeshByName(`training-${target.id}-selection`).isVisible, false);
  f.close();
});

test('a hit increments only the intended target, flashes and settles without moving its planted position', () => {
  const f = fixture(), t = f.training, target = t.targets[0];
  const planted = target.position.clone();
  const sway = f.scene.getTransformNodeByName(`training-${target.id}-sway`);
  const bullseye = f.scene.getMeshByName(`training-${target.id}-bullseye`);
  assert.equal(t.hit(target), true);
  assert.equal(target.hits, 1);
  assert.ok(bullseye.material.emissiveColor.r > .9);
  t.update(.04);
  assert.ok(Math.abs(sway.rotation.z) > .01);
  assert.ok(target.position.equals(planted));
  for (let i = 0; i < 100; i++) t.update(.02);
  assert.ok(sway.rotation.equals(Vector3.Zero()));
  assert.ok(Math.abs(bullseye.material.emissiveColor.r - .12) < 1e-8);
  assert.equal(t.hit(null), false);
  f.close();
});

test('dispose releases owned meshes/materials/shadow casters and preserves unrelated scene content', () => {
  const f = fixture();
  const unrelated = MeshBuilder.CreateBox('unrelated-character-placeholder', {}, f.scene);
  assert.ok(f.casters.size > 0);
  f.training.dispose(); f.training.dispose();
  assert.equal(f.casters.size, 0);
  assert.equal(f.scene.getMeshByName(unrelated.name), unrelated);
  assert.equal(f.scene.meshes.length, 1);
  assert.equal(f.training.selectNearest(Vector3.Zero()), null);
  assert.equal(f.training.hit(f.training.targets[0]), false);
  f.scene.dispose(); f.engine.dispose();
});

test('melee dummy: one floating damage event, target-only white flash, heavy knockback fully restores',()=>{
 const damage=[],f=fixture((...args)=>damage.push(args)),target=f.training.targets[0],p=target.aimPoint;
 const sample={actionId:1,window:{id:'heavy',damage:64,heavy:true},blade:[[p.x-1,1,p.z],[p.x+1,1,p.z]]};
 const contacts=[];f.training.melee(sample,id=>contacts.push(id));f.training.melee(sample,id=>contacts.push(id));
 assert.deepEqual(contacts,[1]);
 const shield={...sample,actionId:2,window:{id:'shield-push',damage:10,stun:1.5}};
 f.training.melee({...shield,blade:[[3,0,3],[4,0,4]]},id=>contacts.push(id));
 assert.deepEqual(contacts,[1]);
 assert.equal(damage.length,1);assert.equal(damage[0][1],64);assert.equal(damage[0][2],true);
 const sway=f.scene.getTransformNodeByName(`training-${target.id}-sway`),root=target.position.clone();
 const head=f.scene.getMeshByName(`training-${target.id}-head`),other=MeshBuilder.CreateBox('unrelated',{},f.scene);
 assert.equal(head.renderOverlay,true);assert.equal(Boolean(other.renderOverlay),false);
 for(let i=0;i<5;i++)f.training.update(.1);
 assert.ok(Math.abs(sway.position.z)>.25);assert.ok(target.position.equals(root));
 for(let i=0;i<15;i++)f.training.update(.1);
 assert.deepEqual(sway.position.asArray(),[0,.2,0]);assert.ok(sway.rotation.equals(Vector3.Zero()));assert.equal(head.renderOverlay,false);
 f.training.melee(shield,id=>contacts.push(id));assert.deepEqual(contacts,[1]);for(let i=0;i<14;i++)f.training.update(.1);
 assert.notEqual(sway.rotation.x,0);for(let i=0;i<3;i++)f.training.update(.1);assert.ok(sway.rotation.equals(Vector3.Zero()));
 f.close();
});

test('melee dummy: visible outstretched sleeves have collision, including their animated sway',()=>{
 const f=fixture(),target=f.training.targets[0],sway=f.scene.getTransformNodeByName(`training-${target.id}-sway`);
 sway.rotation.z=.4;sway.position.z=-.3;
 const p=Vector3.TransformCoordinates(new Vector3(.7,1.065,0),sway.computeWorldMatrix(true));
 f.training.melee({actionId:7,window:{id:'cut',damage:20},blade:[[p.x-.03,p.y,p.z],[p.x+.03,p.y,p.z]],bladeRadius:.045});
 assert.equal(target.hits,1);f.close();
});

test('dummy judgment contact emits three separate damage numbers and only the last is heavy',()=>{
 const damage=[],f=fixture((...args)=>damage.push(args)),target=f.training.targets[0],p=target.aimPoint;
 const window={id:'judgment',damage:64,heavy:true,burst:[20,20,24],interval:.055};
 const sample={actionId:12,window,blade:[[p.x-1,1,p.z],[p.x+1,1,p.z]],elapsed:0};
 assert.ok(f.training.melee(sample)>.11);
 for(const elapsed of [.02,.055,.08,.11,.2,.5])f.training.melee({...sample,elapsed});
 assert.equal(target.hits,3);assert.deepEqual(damage.map(d=>d[1]),[20,20,24]);assert.deepEqual(damage.map(d=>d[2]),[false,false,true]);
 assert.deepEqual(damage.map(d=>d[4]),[1,2,3]);f.close();
});

test('replacement model removes old dummy pieces and retains flash, sway and planted position',()=>{
 const f=fixture(),target=f.training.targets[0],planted=target.position.clone();
 f.training.applyModel({instantiateModelsToScene(name){return {rootNodes:[MeshBuilder.CreateBox(name('imported-scarecrow'),{},f.scene)]};}});
 assert.equal(f.scene.getMeshByName('training-dummy-south-head'),null);
 const imported=f.scene.getMeshByName('training-dummy-south-imported-scarecrow');
 const outline=imported.getChildMeshes(true).find(mesh=>mesh.metadata?.moonforestOutline);
 assert.ok(outline);assert.equal(outline.geometry,imported.geometry);
 assert.equal(f.casters.has(outline),false);assert.equal(outline.isPickable,false);
 assert.ok(imported);assert.equal(f.scene.getMeshByName('training-dummy-south-bullseye').isVisible,false);
 f.training.hit(target,{damage:64,heavy:true});assert.equal(imported.renderOverlay,true);
 f.training.update(.08);
 assert.equal(outline.renderOverlay,false,'outline reads its parent flash without another overlay pass');
 assert.deepEqual(outline.computeWorldMatrix(true).asArray(),imported.computeWorldMatrix(true).asArray());
 for(let i=0;i<20;i++)f.training.update(.1);
 assert.equal(imported.renderOverlay,false);assert.ok(target.position.equals(planted));
 const sway=f.scene.getTransformNodeByName('training-dummy-south-sway');assert.deepEqual(sway.position.asArray(),[0,.2,0]);
 f.training.dispose();assert.equal(outline.isDisposed(),true);
 f.close();
});

// 2026-11-29 (user): 0.3 has no practice scarecrow on any map; 0.2 keeps it.
test('0.3 builds no practice target, and the game calls still work with none',async()=>{
  const {NullEngine:Engine,Scene:S,Vector3:V}=await import('@babylonjs/core');
  const {createTrainingTargets:create,TRAINING_DEFINITIONS}=await import('../src/targets.js');
  const engine=new Engine(),scene=new S(engine);
  try{
    const none=create(scene,null,()=>{},null,{definitions:[]});
    assert.equal(none.targets.length,0);assert.equal(scene.meshes.length,0,'no scarecrow mesh');
    assert.equal(none.selectNearest(new V(0,0,0)),null);assert.equal(none.setSelected(null),null);
    none.relocate({x:3,z:4});none.update?.(.016);
    const legacy=create(scene,null,()=>{},null);
    assert.deepEqual(legacy.targets.map(t=>t.id),TRAINING_DEFINITIONS.map(d=>d.id),'0.2 keeps its scarecrow');
  }finally{engine.dispose();}
  const {readFileSync}=await import('node:fs'),main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.match(main,/createTrainingTargets\(world\.scene, world\.shadows,damageFeedback,world\.terrain,world\.gameplayV03\?\{definitions:\[\]\}:undefined\)/);
  assert.match(main,/if\(!world\.gameplayV03\)await loadVillageTrainingTarget\(world,training\);/);
});
