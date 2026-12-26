import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {Color3,FreeCamera,MeshBuilder,NullEngine,PBRMaterial,Scene,StandardMaterial,TransformNode,Vector3} from '@babylonjs/core';
import {createV03Remaster,formatClock,mountRemasterSettings,resolveRemasterPreset,rollV03Weather,sampleDayPalette,sunDirectionForHour,V03_CLOCK_KEY,V03_DAY_SECONDS,V03_REMASTER_KEY} from '../src/v03/remaster-theme.js';
import {createV03NatureMeadow} from '../src/v03/nature-meadow.js';
import {createV03NatureWeather,RAIN_NEAR,RAIN_PLAY,rainIsNear} from '../src/v03/nature-weather.js';
import {applyVillageToon,VillageGroundShade} from '../src/village-toon.js';
import {VillageOutlines} from '../src/village-outlines.js';
import {createPlainsRiver} from '../src/plains-river.js';
import {plainsRenderRange} from '../src/plains-view-distance.js';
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
  let motesVisible=true;
  const world={scene,camera,sky,mountains,floorMaterial,terrain,mapId,cave,plains:mapId==='great-plains',forest:mapId==='monster-forest',gameplayV03:true,touchDevice,lighting:{direction:new Vector3(.3,.9,.25),shadowsActive:true},navigation:{free:()=>true},get motesVisible(){return motesVisible;},setMotesVisible(v){motesVisible=!!v;}};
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
  assert.equal(world.scene.metadata.v03Remaster.bgOutlines,false,'0.3 keeps heavy background scenery outlines OFF by default for cool mobile performance');
  assert.equal(world.motesVisible,false,'0.3 disables 28 legacy per-frame CPU motes while GPU nature particles are enabled');
  assert.equal(skyUniforms.skyNight.x,0);

  // Switching to monster-forest keeps deeper moonlit canopy & fireflies
  world.mapId='monster-forest';world.forest=true;world.plains=false;
  remaster.onMapChanged();
  assert.ok(skyUniforms.skyNight.x>=0.22,'monster-forest keeps dusk/moonlit canopy depth');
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
  remaster.setNature(false);
  assert.equal(world.motesVisible,true,'disabling 0.3 nature particles restores legacy outdoor motes');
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

  // Under fog weather: scene fog draws closer for atmospheric mist, while Bayer geometry clip stays at clear-weather range
  const {world:fogWorld}=makeWorld(tCtx,{mapId:'village'});
  const tree=MeshBuilder.CreateBox('fog-tree',{},fogWorld.scene),treeMat=new PBRMaterial('fog-tree-pbr',fogWorld.scene);tree.material=treeMat;
  applyVillageToon([tree],fogWorld.lighting);
  const treeToon=treeMat.pluginManager.getPlugin('MoonforestVillageToon');
  const fogRemaster=createV03Remaster({world:fogWorld,getWeather:()=>'fog'});
  tCtx.after(()=>fogRemaster.dispose());
  fogRemaster.apply();
  const fogBound=new Map();
  treeToon.hardBindForSubMesh({updateFloat4:(name,...vals)=>fogBound.set(name,vals),updateFloat2:(name,...vals)=>fogBound.set(name,vals)});
  assert.ok(fogWorld.scene.fogStart<55,'fog weather pulls atmospheric fogStart closer');
  assert.ok(fogBound.get('villageFarClip')[0]>=85,`Bayer clip stays at clear-weather distance to avoid checkerboard trees (got ${fogBound.get('villageFarClip')[0]})`);
  assert.ok(fogBound.get('villageRemasterFog')[3]>0.55,'atmospheric mist veil increases smoothly in fog weather');
});

test('0.3 skips monochrome scenery ink by default for cool mobile GPU and preserves graded loot ink',tCtx=>{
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
  assert.equal(outlines.isMonochromeSkipped(),true,'heavy monochrome scenery ink is off by default on 0.3');
  outlines.next=0;outlines.update(100);
  // Tree (monochrome) is skipped when disabled; graded chest stays eligible
  assert.equal(outlines.selectedMeshes.has(treeInst),false);
  remaster.setBgOutlines(true);
  assert.equal(outlines.isMonochromeSkipped(),false);
  remaster.setBgOutlines(false);
  assert.equal(outlines.isMonochromeSkipped(),true);
});

test('a ring of rain opens and fades where the drop fell, whoever walks on; the next one falls near the player',tCtx=>{
  const {world}=makeWorld(tCtx,{mapId:'great-plains',touchDevice:true}),remaster=createV03Remaster({world,getWeather:()=>'rain'}),weather=createV03NatureWeather(world,{ios:false});
  remaster.attachNature({meadow:null,weather});
  const at=()=>{const d=weather.rippleMesh._userThinInstanceBuffersStorage.data;return {seed:d.rippleSeed,y:d.rippleY};};
  const turn=(t,phase)=>Math.floor(t*1.35+phase);let before=null,last=0,moved=0,near=0;
  for(let k=0;k<240;k++){
    const t=5+k/60,x=k*.09;remaster.tick(t,1/60,{x,y:0,z:0});const {seed,y}=at(),n=y.length,now=Array.from(seed);
    for(let i=0;i<n;i++){const [wx,wz,phase]=[now[i*4],now[i*4+1],now[i*4+2]];
      if(before&&turn(t,phase)===turn(last,phase)){assert.equal(wx,before[i*4],'ring '+i+' slid along');assert.equal(wz,before[i*4+1]);}
      else{moved++;assert.ok(Math.hypot(wx-x,wz)<=8.51);if(Math.abs(y[i]-world.terrain.heightAt(wx,wz))<.02)near++;}}
    before=now;last=t;
  }
  assert.ok(moved>before.length/4*3,'they do fall anew');assert.equal(near,moved,'on the ground there');
  assert.doesNotMatch(weather.rippleMesh.material._shaderPath.vertexSource,/uCenter/);
  weather.dispose();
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
  assert.equal(mInfo.pendingChunks,false,'initial map entry pre-grows all visible meadow chunks synchronously with no pop-in');
  assert.ok(mInfo.forwardReach>=42&&mInfo.fullHeightAhead>=36,'meadow stays 100% full-grown deep into the forward camera view instead of visibly sprouting at 14-20m');
  // Verify grass instances actually extend far ahead in the camera look direction (+Z)
  {
    const buf=meadow.grassMesh._thinInstanceDataStorage.matrixData,n=meadow.grassMesh.thinInstanceCount;
    let maxAhead=0;
    for(let i=0;i<n;i++)maxAhead=Math.max(maxAhead,buf[i*16+14]-12);
    assert.ok(maxAhead>=30,`expected pre-grown grass >=30m ahead along view direction (got ${maxAhead.toFixed(1)}m)`);
  }
  assert.doesNotMatch(meadow.grassMesh.material._shaderPath.vertexSource,/uHasSoilMask|roadFade/,'grass shader must not discard meadow via ground alpha');
  assert.match(meadow.grassMesh.material._shaderPath.fragmentSource,/vMelt/,'grass fragment shader optically merges distant rim into ground color');
  assert.doesNotMatch(meadow.grassMesh.material._shaderPath.fragmentSource,/\bdiscard\s*;/,'opaque grass fragment shader must stay discard-free for hardware Early-Z');
  assert.doesNotMatch(meadow.flowerMesh.material._shaderPath.fragmentSource,/\bdiscard\s*;/,'opaque flower fragment shader must stay discard-free for hardware Early-Z');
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
  assert.ok(wSelect.innerHTML.includes('value="auto"'));
  assert.ok(wSelect.innerHTML.includes('value="rain"'));
  assert.equal(weather.value,'auto','0.3 weather defaults to dynamic auto mode');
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

test('0.3 dynamic day-night progression, random rain transitions, and minimap time/weather HUD chip',tCtx=>{
  const {document}=parseHTML('<aside id="dot-minimap" class="dot-minimap"><strong>윈드몬 대평원</strong><canvas width="96" height="96"></canvas></aside>');
  const minimapEl=document.querySelector('#dot-minimap');
  const {world,skyUniforms}=makeWorld(tCtx,{mapId:'great-plains',touchDevice:true});
  const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  // Deterministic RNG: initial weatherLeft=1.5h (45s), first roll 0.75 picks 'rain' for 3.2h (96s).
  const rolls=[0.0,0.75,1.0,0.4,0.5];
  let idx=0;
  const random=()=>rolls[idx++%rolls.length];
  const remaster=createV03Remaster({world,storage,getWeather:()=>'auto',chipHost:()=>minimapEl,random});
  const weatherFx=createV03NatureWeather(world,{ios:false});
  remaster.attachNature({weather:weatherFx});
  tCtx.after(()=>remaster.dispose());

  // Initial state: 09:00 clear morning shown on minimap chip
  const chip=minimapEl.querySelector('.v03-sky-chip');
  assert.ok(chip,'minimap time/weather chip mounts inside #dot-minimap');
  assert.equal(chip.querySelector('b').textContent,'09:00');
  assert.equal(chip.dataset.weather,'clear');
  assert.equal(chip.dataset.phase,'day');

  // After ~2 game hours (60s), random weather rolls into rain and smoothly ramps up rain intensity & 3D streaks
  const twoHoursSec=V03_DAY_SECONDS*(2/24);
  for(let s=0;s<twoHoursSec;s+=1){
    remaster.tick(s,1,{x:0,y:0,z:0},{playing:true});
  }
  const rainInfo=remaster.inspectClock();
  assert.equal(rainInfo.weather,'rain','auto weather rolled into random rain');
  assert.ok(rainInfo.rain>0.8,'rain intensity blended in smoothly');
  assert.equal(weatherFx.rainMesh.isEnabled(),true,'3D rain streaks enabled during random rain');
  assert.equal(chip.dataset.weather,'rain');
  assert.equal(chip.querySelector('b').textContent,formatClock(rainInfo.hour));

  // Advancing another 7 game hours smoothly moves into sunset (~18:00)
  const toSunsetSec=V03_DAY_SECONDS*(7/24);
  for(let s=0;s<toSunsetSec;s+=1){
    remaster.tick(twoHoursSec+s,1,{x:0,y:0,z:0},{playing:true});
  }
  const info=remaster.inspectClock();
  assert.ok(info.hour>=17.9&&info.hour<=18.2,`clock advanced smoothly to ~18:00 (got ${info.hour})`);
  assert.equal(info.phase,'dusk');
  assert.ok(skyUniforms.skyGlow.x>0.2,'sunset horizon glow rises smoothly as time passes');
  assert.equal(chip.querySelector('b').textContent,formatClock(info.hour));

  // Advancing another 4.5 hours reaches moonlit night (~22:30) with stars & moon
  const nineHoursSec=twoHoursSec+toSunsetSec;
  const nightSec=V03_DAY_SECONDS*(4.5/24);
  for(let s=0;s<nightSec;s+=1){
    remaster.tick(nineHoursSec+s,1,{x:0,y:0,z:0},{playing:true});
  }
  assert.equal(remaster.inspectClock().phase,'night');
  assert.ok(skyUniforms.skyNight.x>0.8,'night sky activates stars & moon naturally');
  const moonBefore=skyUniforms.moonDirection.x;
  remaster.tick(nineHoursSec+nightSec+0.05,0.05,{x:0,y:0,z:0},{playing:true});
  assert.notEqual(skyUniforms.moonDirection.x,moonBefore,'moonDirection glides smoothly per frame without 0.25s stepping');
  assert.ok(store.has(V03_CLOCK_KEY),'clock and weather state persisted');

  // Entering cave shows cave label on chip and hides outdoor rain
  world.mapId='witch-cave';world.cave=true;world.plains=false;
  remaster.onMapChanged();
  assert.equal(chip.dataset.weather,'cave');
  assert.equal(weatherFx.inspect().draws,0);

  // Resting at inn resets to 07:00 clear morning
  world.mapId='village';world.cave=false;
  remaster.onMapChanged();
  remaster.restUntilMorning();
  assert.equal(remaster.inspectClock().clock,'07:00');
  assert.equal(remaster.inspectClock().weather,'clear');
  assert.equal(sampleDayPalette(12,'great-plains').skyNight,0);
  assert.ok(['clear','cloudy','fog','rain'].includes(rollV03Weather('clear',12,()=>0.8).weather));

  remaster.dispose();
  assert.equal(minimapEl.querySelector('.v03-sky-chip'),null,'chip removed cleanly on dispose');
});

test('0.3 hotfix guards: mountain material unfreezes at most once (no 0.25s scene-wide scans) and meadow LRU evicts without full cache wipe',tCtx=>{
  const {world}=makeWorld(tCtx,{mapId:'great-plains',touchDevice:true});
  let unfreezeCalls=0;
  const origUnfreeze=world.mountains.material.unfreeze.bind(world.mountains.material);
  world.mountains.material.unfreeze=()=>{unfreezeCalls++;return origUnfreeze();};
  let clearMonoCalls=0;
  world.sceneryInk={next:999,clearMonochrome(){clearMonoCalls++;}};

  const remaster=createV03Remaster({world,getWeather:()=>'auto'});
  const meadow=createV03NatureMeadow(world,{ios:false});
  remaster.attachNature({meadow});
  tCtx.after(()=>remaster.dispose());

  // Subscribe AFTER initial setup: continuous 24h auto-clock progression must trigger
  // ZERO imageProcessingConfiguration.onUpdateParameters events (which previously marked
  // all 128 PBR materials dirty every 0.25s and caused 50-172ms hitches on iPhone/S23).
  let ipcUpdates=0;
  const ipcObs=world.scene.imageProcessingConfiguration.onUpdateParameters.add(()=>{ipcUpdates++;});
  tCtx.after(()=>world.scene.imageProcessingConfiguration.onUpdateParameters.remove(ipcObs));

  // Advance across the entire 24h day-night cycle including dusk/night/dawn (>1,400 ticks)
  remaster.setHour(16.0);
  for(let s=0;s<V03_DAY_SECONDS+20;s+=0.5){
    remaster.tick(s,0.5,{x:0,y:0,z:0},{playing:true});
  }
  assert.equal(ipcUpdates,0,'continuous day-night clock must never fire imageProcessingConfiguration.onUpdateParameters');
  assert.ok(unfreezeCalls<=1,'distant mountain material must unfreeze at most once across clock updates');
  assert.equal(clearMonoCalls,1,'sceneryInk.clearMonochrome must run only once on initial bgOutlines=false state, not every 0.25s tick');
  remaster.setBgOutlines(true);
  remaster.setBgOutlines(false);
  remaster.tick(V03_DAY_SECONDS+22,0.5,{x:0,y:0,z:0},{playing:true});
  assert.equal(clearMonoCalls,2,'sceneryInk.clearMonochrome runs only on outline mode transition, not every 0.25s tick');

  // Village open-vista fog pushes far back while mobile cull stays strictly bounded
  world.mapId='village';world.plains=false;world.cave=false;
  remaster.onMapChanged();
  const townRange=plainsRenderRange(world,true);
  assert.ok(townRange.fogStart>=95&&townRange.fogEnd>=160,'0.3 village clears close fog wall for open vista');
  remaster.tick(800,0.016,{x:0,y:0,z:72},{playing:true});
  const northRange=plainsRenderRange(world,true);
  assert.ok(world.villageVistaScale>=1.7,'north gate still expands vista scale for open horizon fog');
  assert.ok(northRange.fogStart>=130&&northRange.fogEnd>=220,'north gate opens full lookout horizon vista');
  assert.ok(northRange.cellCull<=105,'mobile north gate cellCull stays bounded to prevent 1.8M-tri spikes');
  assert.ok(northRange.meshCull<=115,'mobile north gate meshCull stays bounded to prevent 1.8M-tri spikes');

  // Great Plains & Monster Forest 0.3 open-horizon atmospheric haze
  world.mapId='great-plains';world.plains=true;world.plainsViewDistance=2.4;
  const plainsRange=plainsRenderRange(world,true);
  assert.ok(plainsRange.fogStart>=175&&plainsRange.fogEnd>=280,'0.3 plains pushes haze into smooth horizon gradient');
  world.mapId='monster-forest';world.plains=false;world.forest=true;
  const forestRange=plainsRenderRange(world,true);
  assert.ok(forestRange.fogStart>=85&&forestRange.fogEnd>=145,'0.3 forest opens clear forward sightline');
  world.mapId='great-plains';world.plains=true;world.forest=false;
  remaster.onMapChanged();
  for(let step=0;step<80;step++){
    const x=-55+(step%14)*8,z=-45+Math.floor(step/14)*16;
    remaster.tick(900+step*0.1,0.016,{x,y:0,z},{playing:true});
  }
  const mInfo=meadow.inspect();
  assert.ok(mInfo.cachedChunks>=100,'LRU eviction preserves hot chunks instead of wiping entire chunkCache');
  assert.ok(mInfo.grassCount>0,'meadow keeps active grass instances while moving');
});

test('0.3 far backdrop (mountains + sky) stays 3D world-locked during yaw orbit, tracks camera walking via infiniteDistance, and adds 0-DC sun/moon crepuscular rays while keeping 0.2 untouched', async tCtx => {
  const {ArcRotateCamera} = await import('@babylonjs/core');
  const {createMountainBackdrop, FAR_BACKDROP_YAW_DAMP} = await import('../src/mountain-backdrop.js');
  const {MovingSky} = await import('../src/sky.js');
  const engine = new NullEngine(), scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  tCtx.after(() => { scene.dispose(); engine.dispose(); });
  const cam = new ArcRotateCamera('cam', 1.0, 1.25, 14, new Vector3(0, 1, 0), scene);
  scene.activeCamera = cam;
  const mt = createMountainBackdrop(scene, {natural: true, touchDevice: true});
  const sky = new MovingSky(scene);

  // Far horizon yaw damping must be 0 so distant peaks/moon stay 100% locked in 3D world space when turning left/right
  assert.equal(FAR_BACKDROP_YAW_DAMP, 0, 'distant mountain & sky stay 3D world-locked without horizontal yaw sliding');

  // Verify shader uniforms exist and repeatU is an even 6
  const uvs = mt.getVerticesData('uv');
  const maxU = Math.max(...uvs.filter((_, i) => i % 2 === 0));
  assert.equal(Math.round(maxU), 6, 'distant mountain panorama uses calm even repeatU=6');
  assert.match(sky.material._shaderPath.fragmentSource, /uniform vec3 sunDirection/, 'sky FS binds sunDirection for daytime atmospheric glow');
  assert.doesNotMatch(sky.material._shaderPath.fragmentSource, /sin\(ang \* 8\.0/, 'moon/sky stays serene with zero radial pinwheel starburst spikes');

  // Verify sunDirectionForHour rises by day and sets at night
  assert.ok(sunDirectionForHour(12)[1] > 0.6, 'midday sun sits high in the sky for sunbeams');
  assert.ok(sunDirectionForHour(23)[1] < 0, 'nighttime sun drops below horizon so moonbeams take over');

  // Infinite-distance painted mountains must stay unfrozen so they track camera.globalPosition anywhere on the map
  assert.equal(mt.isWorldMatrixFrozen, false, 'infiniteDistance painted mountain backdrop must not freeze its world matrix');
  cam.target.set(-71, 1, -25);
  cam.getViewMatrix(true);
  scene.render();
  assert.ok(Math.abs(mt.getWorldMatrix().m[12] - cam.globalPosition.x) < 1e-3, 'painted mountains stay centered on camera when player walks away from origin');
  assert.ok(Math.abs(mt.getWorldMatrix().m[14] - cam.globalPosition.z) < 1e-3);

  // 0.2 tick(time) without yawOffset binds 0
  sky.tick(1.0);
  assert.equal(sky.material._floats.uYawOffset, 0);
});

test('0.3 outdoor rocks/trees/bushes match terrain color space, bind base grounding AO, sink cleanly on slopes, and keep 0.2/cave untouched', async tCtx => {
  const {createVillageTransform} = await import('../src/village-transform.js');
  const {selectVillageShadowCasters} = await import('../src/village-shadow-policy.js');
  const {world} = makeWorld(tCtx, {mapId: 'great-plains'});
  const rock = MeshBuilder.CreateBox('rock', {}, world.scene), rockMat = new PBRMaterial('rock-pbr', world.scene);
  rockMat.metadata = {outdoorRockTone: true, groundContactKind: 'rock'};
  rock.material = rockMat;
  const bush = MeshBuilder.CreateBox('bush', {}, world.scene), bushMat = new PBRMaterial('bush-pbr', world.scene);
  bushMat.metadata = {groundContactKind: 'plant'};
  bush.material = bushMat;
  applyVillageToon([rock, bush], world.lighting);
  const rockToon = rockMat.pluginManager.getPlugin('MoonforestVillageToon');
  const bushToon = bushMat.pluginManager.getPlugin('MoonforestVillageToon');
  const groundPlugin = new VillageGroundShade(world.floorMaterial, world.lighting);

  // Vertex shader computes local height above ground pivot only on PBR scenery, not StandardMaterial ground
  assert.match(rockToon.getCustomCode('vertex').CUSTOM_VERTEX_MAIN_END, /vVillageBaseH/);
  assert.equal(groundPlugin.getCustomCode('vertex'), null);

  const remaster = createV03Remaster({world});
  const weatherFx = createV03NatureWeather(world, {ios: false});
  remaster.attachNature({weather: weatherFx});
  tCtx.after(() => remaster.dispose());

  const bindOf = plugin => {
    const bound = new Map();
    plugin.hardBindForSubMesh({updateFloat4: (k, ...v) => bound.set(k, v), updateFloat2: (k, ...v) => bound.set(k, v)});
    return bound;
  };
  // Early night (~20:30) keeps twilight-night brightness; deep night (23:00) darkens significantly while activating 7.5m firefly radiance
  remaster.setHour(20.5);
  const gEarly = bindOf(groundPlugin);
  assert.ok(gEarly.get('villageRemasterSun')[0] > 0.48, 'early evening (20:30) retains atmospheric dusk-night ground brightness');

  remaster.setHour(23.0);
  remaster.tick(2.0, 0.016, {x: 12, y: 1.5, z: -8}, {playing: true});
  const rBind = bindOf(rockToon), bBind = bindOf(bushToon), gBind = bindOf(groundPlugin);
  assert.ok(gBind.get('villageRemasterSun')[0] < gEarly.get('villageRemasterSun')[0] * 0.65, `deep night (23:00) ground (${gBind.get('villageRemasterSun')[0]}) is clearly darker than 20:30 (${gEarly.get('villageRemasterSun')[0]})`);
  assert.ok(rBind.get('villageRemasterSun')[0] < gBind.get('villageRemasterSun')[0] * 0.45, `outdoor PBR deep-night red tint (${rBind.get('villageRemasterSun')[0]}) stays linear-converted below sRGB ground (${gBind.get('villageRemasterSun')[0]})`);
  assert.ok(rBind.get('villageGroundContact')[0] > 0.6 && rBind.get('villageGroundContact')[1] > 0.45, 'rock binds base grounding AO');
  assert.ok(rBind.get('villageGroundContact')[3] > 0.8, 'deep-night upper-contour moon lift strengthens silhouette readability at 23:00');
  assert.ok(bBind.get('villageGroundContact')[0] > 0.4 && bBind.get('villageGroundContact')[2] > 0.25, 'plant binds base ground-color bounce');
  assert.deepEqual(gBind.get('villageGroundContact'), [0, 0, 0, 0], 'ground itself never applies base contact AO');
  const ffRock = rBind.get('villageFireflyLight'), ffGround = gBind.get('villageFireflyLight');
  assert.ok(ffRock[3] > 0.7 && ffGround[3] > 0.7, '0-DC 7.5m firefly radiance binds around player at deep night');
  assert.equal(ffRock[0], 12);
  assert.equal(ffRock[2], -8);

  // Even during deep-night rain (23:30 rain), fireflies remain softly glowing alongside rain
  assert.ok(weatherFx.godrayMesh.isEnabled(), 'clear deep night enables 1-DC single 3D moonbeam onto terrain');
  assert.equal(weatherFx.godrayMesh.thinInstanceCount, 1, 'exactly one cohesive sun/moon light shaft');
  assert.doesNotMatch(weatherFx.godrayMesh.material._shaderPath.fragmentSource, /\bdiscard\s*;/, '3D light shaft stays discard-free');
  assert.match(weatherFx.godrayMesh.material._shaderPath.fragmentSource, /precision highp float;/, 'godrays FS precision matches VS for shared uTime uniform on ANGLE/D3D11');
  assert.doesNotMatch(weatherFx.godrayMesh.material._shaderPath.fragmentSource, /pow\(/, 'godrays FS avoids pow() on signed values');
  // Verify sky.mesh.rotation.y rotates the 3D shaft's uRayDir into exact world-space moon alignment
  const skyDummy = new TransformNode('sky-rot', world.scene);
  skyDummy.rotation.y = Math.PI * 0.5;
  skyDummy.computeWorldMatrix(true);
  world.sky.mesh = skyDummy;
  remaster.tick(2.1, 0.016, {x: 12, y: 1.5, z: -8}, {playing: true});
  const mSky = skyDummy.getWorldMatrix().m;
  const [mx, my, mz] = world.scene.metadata.v03Remaster.moonDir;
  const expDir = new Vector3(mx * mSky[0] + my * mSky[4] + mz * mSky[8], mx * mSky[1] + my * mSky[5] + mz * mSky[9], mx * mSky[2] + my * mSky[6] + mz * mSky[10]).normalize();
  const actualDir = weatherFx.godrayMesh.material._vectors3.uRayDir;
  assert.ok(Vector3.Dot(actualDir, expDir) > 0.999, '3D moonbeam shaft aligns with rotated world-space moon direction');
  skyDummy.dispose(); world.sky.mesh = null;
  assert.ok(weatherFx.glowMesh.thinInstanceCount >= 8 && weatherFx.glowMesh.thinInstanceCount <= 18, `firefly count stays sparse & atmospheric (got ${weatherFx.glowMesh.thinInstanceCount})`);
  remaster.setAutoWeather('rain', 2.0, {instant: true});
  remaster.tick(2.5, 0.016, {x: 12, y: 1.5, z: -8}, {playing: true});
  assert.equal(weatherFx.rainMesh.isEnabled(), true, 'rain streaks active in night rain');
  assert.equal(weatherFx.glowMesh.isEnabled(), true, 'fireflies remain softly glowing in night rain');
  assert.equal(weatherFx.godrayMesh.isEnabled(), false, 'heavy rain suppresses 3D sun/moon shafts');
  assert.ok(bindOf(groundPlugin).get('villageFireflyLight')[3] > 0.35, 'firefly ground glow stays readable during night rain');

  // Inside Montheim Village at night fireflies remain softly visible (2026-12-16 S23 review).
  world.mapId = 'village'; world.plains = false; world.cave = false;
  remaster.onMapChanged();
  remaster.setAutoWeather('clear', 2.0, {instant: true});
  remaster.tick(3.0, 0.016, {x: 4, y: 0, z: 6}, {playing: true});
  assert.equal(weatherFx.glowMesh.material._vectors4.uExclude.w, 0, 'village allows night fireflies without 41m town exclusion');
  assert.ok(bindOf(groundPlugin).get('villageFireflyLight')[3] > 0.5, 'soft firefly ground glow visible inside village at night');
  remaster.tick(3.1, 0.016, {x: 0, y: 0, z: 50}, {playing: true});
  assert.ok(bindOf(groundPlugin).get('villageFireflyLight')[3] > 0.5, 'firefly ground glow remains visible near outer trees');

  // Witch Cave keeps existing lighting curve & zero outdoor contact AO / firefly glow
  world.mapId = 'witch-cave'; world.cave = true; world.plains = false;
  remaster.onMapChanged();
  const caveBind = bindOf(rockToon);
  assert.deepEqual(caveBind.get('villageGroundContact'), [0, 0, 0, 0]);
  assert.deepEqual(caveBind.get('villageFireflyLight'), [0, 0, 0, 0]);
  assert.equal(caveBind.get('villageRockStyle')[0], 0);

  // Slope-sinking on 0.3 outdoor rocks vs 0.2 single-point height
  const slopedTerrain = {heightAt: (x, z) => x * 0.5};
  const v03World = {scene: world.scene, terrain: slopedTerrain, gameplayV03: true, cave: false};
  const v02World = {scene: world.scene, terrain: slopedTerrain, gameplayV03: false, cave: false};
  const rockCfg = {height: 2.2, bounds: [2, 1, 2]};
  const rockPlacement = {id: 'r1', kind: 'rock', x: 10, z: 0, yaw: 0, scale: 1};
  const t03 = createVillageTransform(v03World, rockPlacement, rockCfg);
  const t02 = createVillageTransform(v02World, rockPlacement, rockCfg);
  assert.ok(t03.root.position.y < t02.root.position.y - 0.15, '0.3 sinks rock on slope so downhill edge does not float');
  assert.ok(t03.root.position.y >= slopedTerrain.heightAt(10, 0) - 0.85, 'slope sink stays bounded by maxSink');
  t03.root.dispose(); t02.root.dispose();

  // includeRocks shadow budget prioritizes rocks only when enabled (0.3)
  const rec = (id, kind, x) => ({id, root: {isEnabled: () => true}, placement: {kind, x, z: 0}, min: {x: x - 1, z: -1}, max: {x: x + 1, z: 1}});
  const farRock = rec('rock-far', 'rock', 23);
  const picked02 = selectVillageShadowCasters([farRock], {x: 0, z: 0}, true);
  const picked03 = selectVillageShadowCasters([farRock], {x: 0, z: 0}, true, new Set(), null, {range: 26, limit: 36, majorOnly: false, includeRocks: true});
  assert.equal(picked02.includes(farRock), false, '0.2 keeps small non-major rock cutoff at 18m');
  assert.equal(picked03.includes(farRock), true, '0.3 includes nearby rocks in major shadow priority');
});

test('0.3 tutorial cutscene preserves weather fog across applyPlainsViewDistance, anchors weather to cutscene focus, and reloads slot clock', async tCtx => {
  const {applyPlainsViewDistance} = await import('../src/plains-view-distance.js');
  const {world} = makeWorld(tCtx, {mapId: 'great-plains', touchDevice: true});
  const clockData = new Map([[V03_CLOCK_KEY, JSON.stringify({hour: 22.5, weather: 'rain', left: 2.0})]]);
  const clockStorage = {getItem: k => clockData.get(k) ?? null, setItem: (k, v) => clockData.set(k, v)};
  const remaster = createV03Remaster({world, clockStorage, getWeather: () => 'fog'});
  world.v03Remaster = remaster;
  tCtx.after(() => remaster.dispose());
  const weatherCalls = [];
  remaster.attachNature({
    meadow: {syncState() {}, update() {}, onMapChanged() {}, bindGroundTexture() {}, setDensityScale() {}},
    weather: {syncState() {}, update(_s, _dt, pos) { weatherCalls.push({x: pos.x, y: pos.y, z: pos.z}); }, onMapChanged() {}},
  });

  // Fog weather must survive applyPlainsViewDistance (boot & adaptive scaling)
  applyPlainsViewDistance(world, 2.4);
  assert.ok(world.scene.fogStart <= 40, `fog weather fogStart preserved after applyPlainsViewDistance (got ${world.scene.fogStart})`);

  // Cutscene tick anchors weather effects to camera/cutscene focus rather than hidden warrior inside wagon
  remaster.tick(1.0, 0.016, {x: 0, y: 1, z: 0}, {playing: true, weatherPos: {x: 42, y: 12, z: -18}});
  assert.deepEqual(weatherCalls.at(-1), {x: 42, y: 12, z: -18});

  // Reloading clock after slot wipe resets to morning clear; loading saved slot restores night/rain
  assert.equal(remaster.inspectClock().hour, 22.5);
  clockData.clear();
  remaster.reloadClock();
  assert.equal(remaster.inspectClock().hour, 9);
  clockData.set(V03_CLOCK_KEY, JSON.stringify({hour: 18.0, weather: 'rain', left: 1.5}));
  remaster.reloadClock();
  assert.equal(remaster.inspectClock().hour, 18);
});

test('rain stands before the lens in a close picture and about her in play',t=>{
  const {world}=makeWorld(t);world.scene.useRightHandedSystem=true;world.camera=new FreeCamera('game',new Vector3(0,9,12),world.scene);
  const fx=createV03NatureWeather(world);t.after(()=>fx.dispose());
  const state={nature:true,rainIntensity:1,particleMode:'none',skipPollen:true};
  world.terrain={heightAt:()=>0};
  fx.syncState(state);
  const x={look(eye,at,fov){world.camera.position.copyFrom(eye);world.camera.fov=fov;world.camera.setTarget(at);world.camera.getViewMatrix(true);world.camera.computeWorldMatrix(true);fx.update(1,.016,new Vector3(0,0,0),state);},
    box:()=>fx.rainMesh.material._vectors3.uBoxSize,center:()=>fx.rainMesh.material._vectors3.uCenter};
  x.look(new Vector3(0,9,12),new Vector3(0,1,0),0.65);
  assert.equal(x.box().x,RAIN_PLAY.box.x);assert.ok(Math.abs(x.center().z)<0.01,'about her');
  x.look(new Vector3(0,1.4,2.6),new Vector3(0,1,0),0.65);
  assert.equal(x.box().x,RAIN_NEAR.box.x);
  assert.ok(x.center().z<-1,'on the far side of her, in the picture: '+x.center().z);
  assert.ok(rainIsNear(6.8,0.65,true)&&!rainIsNear(6.8,0.65,false),'no flicker at the border');
});
