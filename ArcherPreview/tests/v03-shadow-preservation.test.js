import test from 'node:test';
import assert from 'node:assert/strict';
import {DirectionalLight,FreeCamera,HemisphericLight,MeshBuilder,NullEngine,PBRMaterial,Scene,ShadowGenerator,StandardMaterial,TransformNode,Vector3} from '@babylonjs/core';
import {ADAPTIVE_LEVELS} from '../src/adaptive-performance.js';
import {SceneLighting} from '../src/scene-lighting.js';
import {selectVillageShadowCasters,villageShadowTarget} from '../src/village-shadow-policy.js';
import {createActorContactShadows} from '../src/actor-contact-shadows.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {VillageGroundShade} from '../src/village-toon.js';
import {createQuestMarkers} from '../src/v03/quest-markers.js';
import {createGuideWisp} from '../src/v03/guide-wisp.js';
import {DotMinimap} from '../src/dot-minimap.js';

function makeLighting(t,{touch=true,gameplayV03=true}={}){
  const engine=new NullEngine({renderWidth:640,renderHeight:360}),scene=new Scene(engine);
  scene.useRightHandedSystem=true;
  t.after(()=>engine.dispose());
  const camera=new FreeCamera('cam',new Vector3(0,4,-12),scene);camera.setTarget(Vector3.Zero());
  const ambient=new HemisphericLight('sky',Vector3.Up(),scene);
  const key=new DirectionalLight('sun',new Vector3(.65,-1,-.45),scene);
  const rim=new DirectionalLight('rim',Vector3.Down(),scene);
  const shadows=new ShadowGenerator(touch?1024:2048,key);
  shadows.usePercentageCloserFiltering=true;
  const lighting=new SceneLighting(scene,{ambient,key,rim,shadows,touchDevice:touch,village:true,gameplayV03});
  lighting.setQuality('high');
  return {engine,scene,camera,key,shadows,lighting};
}

test('0.3 uses 56m mobile / 64m desktop shadow frustums from Lv 0 and supports adaptive tightening',t=>{
  const mob03=makeLighting(t,{touch:true,gameplayV03:true});
  assert.equal(mob03.key.shadowFrustumSize,56);
  mob03.lighting.setAdaptiveShadowFrustum(48);
  assert.equal(mob03.key.shadowFrustumSize,48);
  mob03.lighting.setAdaptiveShadowFrustum(null);
  assert.equal(mob03.key.shadowFrustumSize,56);

  const pc03=makeLighting(t,{touch:false,gameplayV03:true});
  assert.equal(pc03.key.shadowFrustumSize,64);
  pc03.lighting.setAdaptiveShadowFrustum(48);
  assert.equal(pc03.key.shadowFrustumSize,48);

  const legacyMob=makeLighting(t,{touch:true,gameplayV03:false});
  assert.equal(legacyMob.key.shadowFrustumSize,64,'0.1/0.2 preserves 64m box');
});

test('outline shells (including merged "_Outline + 4" and Outline materials) are excluded from shadow passes',t=>{
  const {scene,shadows}=makeLighting(t,{touch:true,gameplayV03:true});
  const body=MeshBuilder.CreateBox('Warrior_Body',{},scene);
  const mergedOutline=MeshBuilder.CreateBox('Warrior_Ear.L_Outline + 4',{},scene);
  const matOutline=MeshBuilder.CreateBox('SomePart',{},scene);
  matOutline.material=new PBRMaterial('Outline_Clean_Anime',scene);
  shadows.addShadowCaster(body,false);
  shadows.addShadowCaster(mergedOutline,false);
  shadows.addShadowCaster(matOutline,false);
  const list=shadows.getShadowMap().getCustomRenderList();
  assert.equal(list.includes(body),true);
  assert.equal(list.includes(mergedOutline),false,'merged outline shell excluded from shadow pass');
  assert.equal(list.includes(matOutline),false,'Outline material mesh excluded from shadow pass');
});

test('selectVillageShadowCasters respects adaptive budget range, limit and majorOnly filter',()=>{
  const rec=(id,kind,x)=>({root:{isEnabled:()=>true},placement:{id,kind,asset:id},min:{x:x-.5,z:-.5},max:{x:x+.5,z:.5}});
  const records=[rec('house1','building',6),rec('tree1','tree',8),rec('fence1','fence',4),rec('bush1','shrub',5),rec('tree2','tree',25)];
  const full=selectVillageShadowCasters(records,{x:0,z:0},true);
  assert.equal(full.length,5);

  const majorOnly=selectVillageShadowCasters(records,{x:0,z:0},true,new Set(),null,{range:20,limit:10,majorOnly:true});
  assert.deepEqual(majorOnly.map(r=>r.placement.id).sort(),['house1','tree1'],'minor props and out-of-range tree dropped');
  assert.equal(villageShadowTarget(records[4],{x:0,z:0},true,{range:20}),0,'fade target matches tightened budget range');
});

test('ThinInstance contact shadows stay off when real-time shadows are active and batch actors, horse, NPCs & landmarks into 1 draw call on Lv 6',async t=>{
  const {engine,scene,lighting}=makeLighting(t,{touch:true,gameplayV03:true});
  caveFogFallback(scene).getInternalTexture().isReady=true;
  const contact=createActorContactShadows(scene);
  t.after(()=>contact.dispose());
  await contact.prepare();

  const terrain={heightAt:()=>1.5};
  const player={position:new Vector3(0,1.5,0),rotation:{y:0},isEnabled:()=>true};
  const horseRoot=new TransformNode('v03-wagon-horse',scene);
  horseRoot.position.set(1,1.5,2);
  const horse={active:true,root:horseRoot};
  const nearFoe={active:true,corpseGone:false,kind:'wolf',actor:{position:new Vector3(5,1.5,0),rotation:{y:0}}};
  const farFoe={active:true,corpseGone:false,kind:'bear',actor:{position:new Vector3(30,1.5,0),rotation:{y:0}}};
  const npc=fn=>fn(8,1.5,0,0.56,0.56,0);
  const sceneryRecords=[
    {placement:{kind:'building'},min:{x:6,z:6},max:{x:12,z:12}},
    {placement:{kind:'tree'},min:{x:-10,z:-8},max:{x:-6,z:-4}},
    {placement:{kind:'ground-detail'},min:{x:2,z:2},max:{x:3,z:3}},
  ];

  // Lv 0-5 (real-time shadows ON): contact shadows stay completely off (0 draw calls, no blur over real shadows).
  lighting.setSceneShadows(true);
  const countLive=contact.update({player,horse,encounters:[nearFoe,farFoe],forEachNpc:npc,sceneryRecords,lighting,terrain});
  assert.equal(countLive,0,'contact shadows stay off while real-time shadows are active');
  assert.equal(contact.inspect().drawCalls,0);

  // Lv 6 (real-time shadows OFF): horse (with rider) + 2 foes + 1 NPC + 2 landmarks = 6 instances in 1 draw call!
  lighting.setSceneShadows(false);
  const countLv6=contact.update({player,horse,encounters:[nearFoe,farFoe],forEachNpc:npc,sceneryRecords,lighting,terrain});
  assert.equal(countLv6,6,'horse, foes, NPC, and nearby major landmarks grounded together');
  assert.equal(contact.inspect().drawCalls,1,'all contact shadows share a single ThinInstance draw call');

  // Context restore re-uploads ThinInstance buffer cleanly without throwing
  engine.onContextRestoredObservable.notifyObservers(engine);
  assert.equal(contact.inspect().activeCount,6);

  // Returning to Lv 5 hides the ThinInstance batch again
  lighting.setSceneShadows(true);
  assert.equal(contact.update({player,horse,encounters:[nearFoe,farFoe],forEachNpc:npc,sceneryRecords,lighting,terrain}),0);
  assert.equal(contact.inspect().drawCalls,0);

  contact.dispose();
  assert.equal(contact.inspect().activeCount,0);
  assert.equal(contact.inspect().disposed,true);
});

test('VillageGroundShade stays clean without baked ground shadow blobs and adaptive levels preserve MSAA/shadow tiers',t=>{
  const {scene,lighting}=makeLighting(t,{touch:true,gameplayV03:true});
  const ground=MeshBuilder.CreateGround('floor',{width:160,height:160},scene);
  const mat=new StandardMaterial('floor-mat',scene);
  ground.material=mat;
  const shade=new VillageGroundShade(mat,lighting);
  assert.equal(shade.getClassName(),'MoonforestVillageGroundShade');
  assert.doesNotMatch(shade.getCustomCode('fragment').CUSTOM_FRAGMENT_BEFORE_FOG,/villageBakedShadow/);
  scene.render();
  assert.equal(ADAPTIVE_LEVELS.at(-1).shadows,false);
  assert.equal(ADAPTIVE_LEVELS.at(-1).contactShadows,true);
  assert.equal(ADAPTIVE_LEVELS.at(-1).msaaSamples,2);
  assert.equal(ADAPTIVE_LEVELS[0].msaaSamples,4);
});

test('WebGL context restore redraws quest markers and guide wisp and clears all minimap offscreen caches',t=>{
  const {engine,scene}=makeLighting(t,{touch:true,gameplayV03:true});
  engine.createCanvas=(width,height)=>({width,height,getContext:()=>({
    createRadialGradient:()=>({addColorStop(){}}),clearRect(){},fillRect(){},
  })});
  // Quest markers: verify unfreeze -> redraw -> freeze on context restore
  const markers=createQuestMarkers(scene);
  t.after(()=>markers.dispose());
  markers.set('youth','?',0,2,0);
  const markerMesh=scene.getMeshByName('v03-marker-youth');
  assert.ok(markerMesh?.material?.diffuseTexture);
  let markerUpdates=0;
  const origMarkerUpdate=markerMesh.material.diffuseTexture.update.bind(markerMesh.material.diffuseTexture);
  markerMesh.material.diffuseTexture.update=(...args)=>{markerUpdates++;return origMarkerUpdate(...args);};

  // Guide wisp: verify glow DynamicTexture redraw on context restore
  const wisp=createGuideWisp(scene);
  t.after(()=>wisp.dispose());
  const wispMesh=scene.getMeshByName('v03-guide-core');
  assert.ok(wispMesh?.material?.emissiveTexture);
  let wispUpdates=0;
  const origWispUpdate=wispMesh.material.emissiveTexture.update.bind(wispMesh.material.emissiveTexture);
  wispMesh.material.emissiveTexture.update=(...args)=>{wispUpdates++;return origWispUpdate(...args);};

  engine.onContextRestoredObservable.notifyObservers(engine);
  assert.equal(markerUpdates,1,'quest marker DynamicTexture redrawn on context restore');
  assert.equal(markerMesh.material.isFrozen,true,'quest marker material refrozen after redraw');
  assert.equal(wispUpdates,1,'guide wisp DynamicTexture redrawn on context restore');

  // DotMinimap: invalidate({all:true}) clears every map's cached offscreen 2D canvas
  const minimap=new DotMinimap(null);
  minimap.cache.set('village',{});
  minimap.cache.set('great-plains',{});
  minimap.cacheRevisions.set('village',1);
  minimap.cacheRevisions.set('great-plains',1);
  void minimap.invalidate({mapId:'village'},{all:true});
  assert.equal(minimap.cache.size,0,'all offscreen map canvases invalidated after GPU reset');
  assert.equal(minimap.cacheRevisions.size,0);
});
