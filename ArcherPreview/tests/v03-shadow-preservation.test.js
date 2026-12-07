import test from 'node:test';
import assert from 'node:assert/strict';
import {DirectionalLight,FreeCamera,HemisphericLight,MeshBuilder,NullEngine,PBRMaterial,Scene,ShadowGenerator,StandardMaterial,Vector3} from '@babylonjs/core';
import {ADAPTIVE_LEVELS} from '../src/adaptive-performance.js';
import {SceneLighting} from '../src/scene-lighting.js';
import {selectVillageShadowCasters,villageShadowTarget} from '../src/village-shadow-policy.js';
import {createActorContactShadows} from '../src/actor-contact-shadows.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {rasterizeBakedGroundShadow,createBakedGroundShadow} from '../src/baked-ground-shadow.js';
import {VillageGroundShade} from '../src/village-toon.js';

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

test('0.3 uses tighter 48m mobile / 64m desktop shadow frustums from Lv 0 and supports adaptive tightening',t=>{
  const mob03=makeLighting(t,{touch:true,gameplayV03:true});
  assert.equal(mob03.key.shadowFrustumSize,48);
  mob03.lighting.setAdaptiveShadowFrustum(40);
  assert.equal(mob03.key.shadowFrustumSize,40);
  mob03.lighting.setAdaptiveShadowFrustum(null);
  assert.equal(mob03.key.shadowFrustumSize,48);

  const pc03=makeLighting(t,{touch:false,gameplayV03:true});
  assert.equal(pc03.key.shadowFrustumSize,64);
  pc03.lighting.setAdaptiveShadowFrustum(44);
  assert.equal(pc03.key.shadowFrustumSize,44);

  const legacyMob=makeLighting(t,{touch:true,gameplayV03:false});
  assert.equal(legacyMob.key.shadowFrustumSize,64,'0.1/0.2 preserves 64m box');
});

test('outline shells (including merged "_Outline + 4" and Outline materials) are excluded and staticOnly drops dynamic casters',t=>{
  const {scene,shadows,lighting}=makeLighting(t,{touch:true,gameplayV03:true});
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

  // Enable shadowStaticOnly (Lv 6): non-static dynamic actors are dropped while static casters stay.
  lighting.shadowStaticOnly=true;
  scene.render();
  const staticOnlyList=shadows.getShadowMap().getCustomRenderList();
  assert.equal(staticOnlyList.includes(body),false,'dynamic body skipped in shadowStaticOnly mode');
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

test('actor contact shadows hide inside active live shadow range, ground far actors, and cover everyone in shadowStaticOnly',async t=>{
  const {scene,lighting}=makeLighting(t,{touch:true,gameplayV03:true});
  caveFogFallback(scene).getInternalTexture().isReady=true;
  const contact=createActorContactShadows(scene);
  t.after(()=>contact.dispose());
  await contact.prepare();

  const terrain={heightAt:()=>1.5};
  const nearPlayer={position:new Vector3(0,1.5,0),rotation:{y:0},isEnabled:()=>true};
  const nearFoe={active:true,corpseGone:false,kind:'wolf',actor:{position:new Vector3(5,1.5,0),rotation:{y:0}}};
  const farFoe={active:true,corpseGone:false,kind:'bear',actor:{position:new Vector3(30,1.5,0),rotation:{y:0}}};
  const farNpc=fn=>fn(26,1.5,0,0.56,0.56,0);

  // Lv 0: liveRange ~22m -> only farFoe + farNpc get contact shadows (0 double-shadow on nearPlayer/nearFoe)
  lighting.actorShadowRange=32;
  lighting.shadowStaticOnly=false;
  const countLv0=contact.update({player:nearPlayer,encounters:[nearFoe,farFoe],forEachNpc:farNpc,lighting,terrain});
  assert.equal(countLv0,2,'near player and near foe covered by live shadows; far actors grounded by contact shadows');

  // Lv 6 (shadowStaticOnly: true): ALL 4 actors get contact shadows!
  lighting.shadowStaticOnly=true;
  const countLv6=contact.update({player:nearPlayer,encounters:[nearFoe,farFoe],forEachNpc:farNpc,lighting,terrain});
  assert.equal(countLv6,4,'all actors grounded in Lv 6 static-only mode');

  // Dispose leaves 0 leaked meshes in pool
  contact.dispose();
  assert.equal(contact.inspect().poolSize,0);
  assert.equal(contact.inspect().disposed,true);
});

test('baked static ground shadow casts along exact sun vector, clears on destruction, and binds cleanly to VillageGroundShade',t=>{
  const {scene,lighting}=makeLighting(t,{touch:true,gameplayV03:true});
  // key.direction = (0.65, -1, -0.45) -> shadow casts toward (+x, -z)
  const records=[
    {placement:{kind:'building',asset:'house-a'},min:{x:-3,y:0,z:-3},max:{x:3,y:6,z:3}},
    {placement:{kind:'tree',asset:'oak-a'},min:{x:18,y:0,z:18},max:{x:22,y:8,z:22}},
    {placement:{kind:'ground-detail',asset:'grass-a'},min:{x:-20,y:0,z:-20},max:{x:-19,y:0.4,z:-19}},
  ];
  const baked=createBakedGroundShadow(scene,{records,terrainSize:160,sunDirection:lighting.direction,size:128});
  t.after(()=>baked.dispose());
  assert.equal(baked.shadowCount,2,'bakes building and tree, skips ground-detail');

  const sample=(wx,wz)=>{
    const px=Math.max(0,Math.min(127,Math.floor(((wx+80)/160)*128)));
    const py=Math.max(0,Math.min(127,Math.floor(((wz+80)/160)*128)));
    return baked.pixels[py*128+px];
  };
  assert.ok(sample(2,-1)<140,'cast shadow falls along sun direction (+x, -z)');
  assert.equal(sample(-12,12),255,'sunlit side behind house stays fully lit');
  assert.equal(sample(-20,-20),255,'ground-detail casts no baked shadow');

  // Building collapse clears its baked shadow footprint
  baked.clearRect(0,0,5,5);
  assert.equal(sample(0,0),255,'collapsed building footprint cleared to sunlit');

  // VillageGroundShade attaches cleanly and compiles without error in NullEngine
  const ground=MeshBuilder.CreateGround('floor',{width:160,height:160},scene);
  const mat=new StandardMaterial('floor-mat',scene);
  ground.material=mat;
  const shade=new VillageGroundShade(mat,lighting);
  shade.setBakedShadow(baked.texture,160,1);
  const samplers=[],active=[];
  shade.getSamplers(samplers);shade.getActiveTextures(active);
  assert.deepEqual(samplers,['villageBakedShadow']);
  assert.equal(active[0],baked.texture);
  scene.render();
  assert.ok(ADAPTIVE_LEVELS.every(l=>l.shadows===true));
});
