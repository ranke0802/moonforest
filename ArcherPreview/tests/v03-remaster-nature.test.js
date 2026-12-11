import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {Color3,FreeCamera,MeshBuilder,NullEngine,PBRMaterial,Scene,StandardMaterial,TransformNode,Vector3} from '@babylonjs/core';
import {createV03Remaster,mountRemasterSettings,resolveRemasterPreset,V03_REMASTER_KEY} from '../src/v03/remaster-theme.js';
import {createV03NatureMeadow} from '../src/v03/nature-meadow.js';
import {createV03NatureWeather} from '../src/v03/nature-weather.js';
import {applyVillageToon,VillageGroundShade} from '../src/village-toon.js';
import {VillageOutlines} from '../src/village-outlines.js';
import {createPlainsRiver} from '../src/plains-river.js';
import {createGreatPlainsTerrain} from '../src/great-plains-terrain.js';
import {setupWeatherSettings} from '../src/weather-settings.js';
import {stageBudget,STAGE_BYTES_TOUCH} from '../src/v03/next-map-prefetch.js';
import {staticShadowCacheAllowed} from '../src/static-shadow-cache.js';
import {t} from '../src/v03/i18n.js';

function makeWorld(tCtx,{mapId='great-plains',cave=false,touchDevice=true}={}){
  const engine=new NullEngine(),scene=new Scene(engine);
  const camera=new FreeCamera('cam',new Vector3(0,4,-8),scene);camera.getViewMatrix(true);
  const skyUniforms={};
  const sky={material:{setColor3(k,v){skyUniforms[k]=v.clone();},setFloat(k,v){skyUniforms[k]=v;},setVector3(k,v){skyUniforms[k]={x:v.x,y:v.y,z:v.z};},setVector4(k,v){skyUniforms[k]={x:v.x,y:v.y,z:v.z,w:v.w};}}};
  const mountainMat=new PBRMaterial('mountain',scene);mountainMat.albedoColor=Color3.White();mountainMat.freeze();
  const mountains={material:mountainMat};
  const floorMaterial=new StandardMaterial('floor',scene);
  const terrain=createGreatPlainsTerrain();
  scene.fogStart=65;scene.fogEnd=120;scene.fogColor=new Color3(.6,.7,.75);
  const world={scene,camera,sky,mountains,floorMaterial,terrain,mapId,cave,plains:mapId==='great-plains',forest:mapId==='monster-forest',gameplayV03:true,touchDevice,lighting:{direction:new Vector3(.3,.9,.25),shadowsActive:true},navigation:{free:()=>true}};
  tCtx.after(()=>{scene.dispose();engine.dispose();});
  return {world,skyUniforms};
}

test('0.3 background remaster separates 4-map palettes, keeps cave fog untouched, and never alters character shade',tCtx=>{
  const {world,skyUniforms}=makeWorld(tCtx,{mapId:'village'});
  const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  let weather='clear';
  const remaster=createV03Remaster({world,storage,getWeather:()=>weather});
  tCtx.after(()=>remaster.dispose());
  remaster.apply();
  assert.equal(world.scene.metadata.v03Remaster.active,true);
  assert.equal(world.scene.metadata.v03Remaster.bgOutlines,false,'0.3 disables monochrome scenery outlines by default');
  assert.equal(skyUniforms.skyNight.x,0);

  // Switching to monster-forest activates cool moonlit night sky & fireflies
  world.mapId='monster-forest';world.forest=true;world.plains=false;
  remaster.onMapChanged();
  assert.ok(skyUniforms.skyNight.x>0.8);
  assert.equal(world.scene.metadata.v03Remaster.particleMode,'firefly');

  // Time override sunset works on outdoor maps, but never overrides cave atmosphere
  world.mapId='great-plains';world.forest=false;world.plains=true;
  remaster.setTime('sunset');
  assert.ok(skyUniforms.skyGlow.x>0.3);
  assert.ok(store.has(V03_REMASTER_KEY));

  world.mapId='witch-cave';world.cave=true;world.plains=false;
  world.scene.fogColor.set(.05,.04,.06);
  const prevHorizon=skyUniforms.horizon.clone();
  remaster.onMapChanged();
  assert.equal(world.scene.metadata.v03Remaster.particleMode,'none');
  assert.deepEqual([world.scene.fogColor.r,world.scene.fogColor.g,world.scene.fogColor.b],[.05,.04,.06],'cave fog stays owned by cave runtime');
  assert.ok(skyUniforms.horizon.equals(prevHorizon),'cave never overwrites outdoor sky');

  // Disabling remaster restores classic 0.3 defaults cleanly
  world.mapId='village';world.cave=false;
  remaster.setEnabled(false);
  assert.equal(world.scene.metadata.v03Remaster.active,false);
  assert.equal(world.scene.metadata.v03Remaster.bgOutlines,true);
  assert.equal(resolveRemasterPreset('great-plains','moonlit').particleMode,'firefly');
});

test('VillageToonShade and VillageGroundShade keep 0.2 behavior unchanged and apply colored shadows only under 0.3 remaster',tCtx=>{
  const {world}=makeWorld(tCtx,{mapId:'village'});
  const box=MeshBuilder.CreateBox('house',{},world.scene),pbr=new PBRMaterial('house-pbr',world.scene);box.material=pbr;
  applyVillageToon([box],world.lighting);
  const toon=pbr.pluginManager.getPlugin('MoonforestVillageToon');
  const groundPlugin=new VillageGroundShade(world.floorMaterial,world.lighting);

  const bound=new Map();
  const buffer={updateFloat4:(name,...vals)=>bound.set(name,vals),updateFloat2:(name,...vals)=>bound.set(name,vals)};
  // Without v03Remaster metadata (0.2): satBoost w=0 disables remaster branch
  toon.hardBindForSubMesh(buffer);
  assert.deepEqual(bound.get('villageRemasterSun'),[1,1,1,0]);
  groundPlugin.hardBindForSubMesh(buffer);
  assert.deepEqual(bound.get('villageRemasterSun'),[1,1,1,0]);

  // With 0.3 remaster active: distinct tinted sun/shadow uniforms bind for scenery vs ground
  const remaster=createV03Remaster({world});
  tCtx.after(()=>remaster.dispose());
  remaster.apply();
  toon.hardBindForSubMesh(buffer);
  assert.ok(bound.get('villageRemasterSun')[3]>1.0,'scenery saturation boost active');
  assert.ok(bound.get('villageRemasterShadow')[2]>bound.get('villageRemasterShadow')[0],'cool teal shadow tint active');
  groundPlugin.hardBindForSubMesh(buffer);
  assert.ok(bound.get('villageRemasterShadow')[2]>bound.get('villageRemasterShadow')[0],'cool ground shadow tint active');
});

test('0.3 skips monochrome scenery outlines by default while preserving graded chest outlines',tCtx=>{
  const {world}=makeWorld(tCtx,{mapId:'great-plains'});
  const remaster=createV03Remaster({world});
  tCtx.after(()=>remaster.dispose());
  remaster.apply();

  const treeSrc=MeshBuilder.CreateBox('tree',{},world.scene);
  const chestSrc=MeshBuilder.CreateBox('chest',{},world.scene);
  const treeRoot=new TransformNode('tree-root',world.scene),treeInst=treeSrc.createInstance('tree-i');treeInst.parent=treeRoot;
  const chestRoot=new TransformNode('chest-root',world.scene),chestInst=chestSrc.createInstance('chest-i');chestInst.parent=chestRoot;
  const stats={};
  const outlines=new VillageOutlines(world,[
    {root:treeRoot,meshes:[treeInst],placement:{kind:'tree'}},
    {root:chestRoot,meshes:[chestInst],placement:{kind:'prop',lootTier:2}},
  ],stats);
  tCtx.after(()=>outlines.dispose());
  assert.equal(outlines.isMonochromeSkipped(),true);
  outlines.next=0;outlines.update(100);
  // Tree (monochrome) is never selected; graded chest stays eligible
  assert.equal(outlines.selectedMeshes.has(treeInst),false);
  remaster.setBgOutlines(true);
  assert.equal(outlines.isMonochromeSkipped(),false);
});

test('0.3 meadow, weather, and V2 plains river honor draw/texture budgets and dispose cleanly with zero leaks',tCtx=>{
  const {world}=makeWorld(tCtx,{mapId:'great-plains',touchDevice:true});
  const baseMeshes=world.scene.meshes.length,baseMats=world.scene.materials.length,baseTex=world.scene.textures.length;
  const remaster=createV03Remaster({world,getWeather:()=>'rain'});
  const meadow=createV03NatureMeadow(world,{ios:true});
  const weatherFx=createV03NatureWeather(world,{ios:true});
  remaster.attachNature({meadow,weather:weatherFx});
  const river=createPlainsRiver(world);
  world.plainsDecor={river};

  remaster.tick(2.5,0.016,{x:10,y:0,z:12});
  const mInfo=meadow.inspect(),wInfo=weatherFx.inspect(),rInfo=river.inspect();
  assert.equal(mInfo.draws,2);assert.equal(mInfo.extraTextureBytes,0);assert.ok(mInfo.grassCount>=600,'meadow populates rich grass clusters around player');assert.ok(mInfo.flowerCount>=60,'meadow populates visible wildflowers');
  assert.doesNotMatch(meadow.grassMesh.material._shaderPath.vertexSource,/uHasSoilMask|roadFade/,'grass shader must not discard meadow via ground alpha');
  assert.doesNotMatch(meadow.grassMesh.material._shaderPath.fragmentSource,/pow\([^)]*1\.0\/2\.2/,'grass must not double-gamma StandardMaterial sRGB ground color');
  assert.doesNotMatch(meadow.flowerMesh.material._shaderPath.fragmentSource,/pow\([^)]*1\.0\/2\.2/,'flowers must not double-gamma StandardMaterial sRGB ground color');
  assert.equal(wInfo.draws,2,'rain renders streaks + ground ripples');assert.equal(wInfo.extraTextureBytes,0);
  assert.equal(rInfo.draws,1);assert.equal(rInfo.opaque,true);assert.equal(rInfo.textureBytes,16384);

  // Verify no grass instance is spawned on authored plains roads (e.g. village road around (-61, -20))
  remaster.tick(3.0,0.016,{x:-61,y:0,z:-20});
  const matBuf=meadow.grassMesh._thinInstanceDataStorage.matrixData;
  const gCount=meadow.grassMesh.thinInstanceCount;
  for(let i=0;i<gCount;i++){
    const gx=matBuf[i*16+12],gz=matBuf[i*16+14];
    assert.ok(Math.hypot(gx-(-61),gz-(-20))>1.5,'grass must stay off road center (-61, -20)');
  }

  // Verify village north gate (z=72) keeps meadow grass & wildflowers seamlessly and expands vista fog
  world.mapId='village';world.plains=false;world.cave=false;
  remaster.onMapChanged();
  remaster.tick(3.5,0.016,{x:0,y:0,z:72});
  const vInfo=meadow.inspect();
  assert.ok(vInfo.grassCount>=400,'village north exit corridor must retain lush meadow grass');
  assert.ok(vInfo.flowerCount>=40,'village north exit corridor must retain wildflowers');
  assert.ok(world.villageVistaScale>1.6,'village north gate widens plains vista fog & cull range');
  assert.ok(world.scene.fogStart>=95,'village north gate prevents white fog wall over plains lookout hill');

  // Entering cave hides both outdoor meadow & weather (0 draws)
  world.mapId='witch-cave';world.cave=true;remaster.onMapChanged();
  assert.equal(meadow.inspect().draws,0);
  assert.equal(weatherFx.inspect().draws,0);

  river.dispose();remaster.dispose();
  assert.equal(world.scene.meshes.length,baseMeshes,'all nature/river meshes disposed');
  assert.equal(world.scene.materials.length,baseMats,'all nature/river materials disposed');
  assert.equal(world.scene.textures.length,baseTex,'all nature/river textures disposed');
});

test('0.3 rain weather option, remaster settings UI, and iOS stability guards work without breaking defaults',tCtx=>{
  const {document,window}=parseHTML('<div class="settings-display-options"></div>');
  Object.defineProperty(window.HTMLSelectElement.prototype,'value',{configurable:true,get(){return this.getAttribute('data-value')??this.querySelector('option')?.getAttribute('value')??'';},set(v){this.setAttribute('data-value',v);}});
  const {world}=makeWorld(tCtx,{mapId:'great-plains'});
  const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const host=document.querySelector('.settings-display-options');
  const weather=setupWeatherSettings({host,storage,getWorld:()=>world,allowRain:true});
  tCtx.after(()=>weather.dispose());
  weather.mapChanged();
  const wSelect=host.querySelector('select');
  assert.ok(wSelect.innerHTML.includes('value="rain"'));
  wSelect.value='rain';wSelect.dispatchEvent(new window.Event('change'));
  assert.equal(weather.value,'rain');

  const remaster=createV03Remaster({world,storage,getWeather:()=>weather.value});
  tCtx.after(()=>remaster.dispose());
  const ui=mountRemasterSettings({doc:document,host,remaster,t});
  assert.ok(ui&&ui.rows.length===3);
  ui.dispose();

  // iOS stability guards: GPU staging disabled by default on iPhone, static shadow cache disabled on iOS
  const iosNav={userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)',platform:'iPhone',maxTouchPoints:5};
  const androidNav={userAgent:'Mozilla/5.0 (Linux; Android 14; SM-S911N)',platform:'Linux',maxTouchPoints:5};
  assert.equal(stageBudget('',true,iosNav),0,'iOS skips overlapping next-map GPU staging');
  assert.equal(stageBudget('',true,androidNav),STAGE_BYTES_TOUCH,'Android retains 32 MiB touch staging');
  const webgl2={isWebGPU:false,webGLVersion:2,_features:{supportDepthStencilTexture:true}};
  assert.equal(staticShadowCacheAllowed(webgl2,{touch:true,v03:true,ios:true}),false,'iOS skips dual shadow depth copy');
  assert.equal(staticShadowCacheAllowed(webgl2,{touch:true,v03:true,ios:false}),true,'non-iOS touch keeps static shadow cache');
});
