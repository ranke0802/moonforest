import {installSolidFade} from './solid-fade.js';
import {installSolidScenery} from './solid-scenery.js';
import {installLateClear} from './late-clear.js';
import {installDepthOnly} from './shadow-depth-only.js';
import {groundManifestOf} from './ground-manifest.js';
import { ArcRotateCamera, Color3, Color4, DirectionalLight, DynamicTexture, HemisphericLight, MeshBuilder, Scene, ShadowGenerator, StandardMaterial, Vector3 } from '@babylonjs/core';
import { ArenaNavigation } from './navigation.js';
import { FOREST_OBSTACLES, TRAINING_OBSTACLES } from './forest-layout.js';
import { SceneLighting } from './scene-lighting.js';
import { TerrainHeightField } from './terrain.js';
import {installEffectSourceRelease} from './effect-source-release.js';
import { createTerrainGround } from './terrain-mesh.js';
import { ENEMY_ARENA_RADIUS, SCENERY_VIEW_DISTANCE, SKYLINE_VIEW_DISTANCE, FOG_START, FOG_END,setWorldCharacter,enemyWarmLimits } from './world-limits.js';
import { MovingSky, SKY_HORIZON, SKY_YAW_DAMP } from './sky.js';
import { createMountainBackdrop, FAR_BACKDROP_YAW_DAMP } from './mountain-backdrop.js';
import {configureOutdoorVista} from './outdoor-vista.js';
import { createVillageTerrain } from './village-terrain.js';
import { villageObstacles } from './village-layout-base.js';
import {villagePlacements,plainsPlacements} from './fixed-layouts.js';
import {isVillageBoundaryTree} from './village-plains-boundary.js';
import { VillageNavigation } from './village-navigation.js';
import { villageRenderRange } from './village-policy.js';

import {FOREST_PLACEMENTS,forestObstacles} from './monster-forest-layout.js';
import {createMonsterForestTerrain} from './monster-forest-terrain.js';
import {plainsObstacles} from './great-plains-layout-base.js';
import {lookOn} from './v03/look/options.js';
import {cherryObstacles,cherryPlaces} from './v03/cherry-layout.js';
import {plainsCliffObstacles} from './plains-cliff-collision.js';
import {VILLAGE_PLAINS_OUTSKIRTS_PLACEMENTS} from './village-plains-outskirts.js';
import {villageOutskirtsSkirtHeight,villageVistaSkirtHeight} from './village-outskirts-skirt.js';
import {createGreatPlainsTerrain,createGreatPlainsV03Terrain} from './great-plains-terrain.js';
import {configurePlainsDecor} from './great-plains-decor.js';
import {settlementPlacements,forestSettlementObstacles} from './v03/settlement-scenery.js';
import {gateDoorObstacles} from './v03/village-works.js';
import {CAVE_BREACH_OBSTACLE,createCaveBreachOccluder} from './v03/data/destructibles.js';
import {fitOutdoorRockBodies} from './scenery-rock-bodies.js';
import {retainMapEffect} from './map-shader-cache.js';
import {CAVE_PLACEMENTS,caveObstacles} from './cave-layout.js';
import {createWitchCaveTerrain} from './cave-terrain.js';
import {CaveNavigation} from './witch-cave-navigation.js';
import {CAVE_NEW} from './v03/cave-new/switch.js';
import {createCaveGround} from './v03/cave-new/view.js';
import {TRAINING} from './v03/cave-new/places.js';
import {configureCaveAtmosphere} from './witch-cave-atmosphere.js';
import {cachedMapTerrain} from './map-terrain-cache.js';
import {standInForShadows} from './shadow-stand-in.js';
import {warmMapNavigation,warmMapNavigationAsync} from './map-navigation-cache.js';
import {mapTerrainFactory} from './map-terrain-factory.js';
import {configureCaveFog} from './cave-fog-runtime.js';
import {CAMERA_LOWER_BETA,ARCHER_UPPER_BETA,WARRIOR_UPPER_BETA} from './camera-pitch.js';
import {installShadowReadyCache,shadowReadyCacheAllowed} from './shadow-ready-cache.js';
import {lowestGround,watchShadows} from './shadow-sight.js';
// The village and its prebuilt plains outskirts, one frozen list per page (the
// village layout is prepared before the village loads: fixed-layouts.js).
let villageLayout=null,villageLayoutSource=null;
function villageWithOutskirts(){
  const placements=villagePlacements();
  if(villageLayoutSource!==placements){villageLayoutSource=placements;villageLayout=Object.freeze([...placements,...VILLAGE_PLAINS_OUTSKIRTS_PLACEMENTS]);}
  return villageLayout;
}
// Placements a world map starts from (replaceWorldMap) and, for 0.3, the ones it
// draws after the settlement layout. The next-map prefetch reads the latter
// before the map is installed; both must come from this one place.
function mapPlacements(mapId){return mapId==='great-plains'?plainsPlacements():mapId==='witch-cave'?CAVE_PLACEMENTS:mapId==='monster-forest'?FOREST_PLACEMENTS:villageWithOutskirts();}
export function mapScenePlacements(mapId,gameplayV03=false){const base=mapPlacements(mapId);return gameplayV03?settlementPlacements(mapId,base):base;}
function installSettlementLayout(world){
  if(world.gameplayV03){
    world.placements=settlementPlacements(world.mapId,world.placements);
    world.terrain.destructibleWall=world.cave?createCaveBreachOccluder(world.terrain):null;
  }
}
const caveTrainingSpawn=CAVE_NEW?TRAINING:{x:-39,z:39};
// Cover the 240% desktop fog end from the playable rim plus the normal maximum
// camera radius. Only stretch the non-playable outer ring; add no triangles.
const PLAINS_GROUND_BORDER=310;
export const VILLAGE_FOG_COLOR=Object.freeze(new Color3(.29,.32,.25));
function outdoorFogColor({village,forest,plains,cave}){
  if(forest)return new Color3(.19,.23,.21);
  // Painted scenery keeps its authored hue; the outdoor floor and characters
  // still receive engine fog. Village air should meet its muted olive ground,
  // without replacing the sky's independently bound horizon colour.
  return village&&!plains&&!cave?VILLAGE_FOG_COLOR.clone():SKY_HORIZON.clone();
}
export function mapNavigation({cave,forest,plains,village,placements,gameplayV03=false}){
  const townBase=village&&!plains&&!forest&&!cave?(gameplayV03&&placements?placements.filter(p=>!p.villagePlainsOutskirts):villagePlacements()):[];
  const boundaryTrees=village&&!plains&&!forest&&!cave?townBase.filter(p=>isVillageBoundaryTree(p)&&Math.hypot(p.x,p.z)>=50&&p.z>=43&&Math.abs(p.x)<26).flatMap(p=>villageObstacles([{...p,x:0,z:0}]).map(o=>({...o,x:o.x+p.x,z:o.z+p.z}))):[];
  const obstacles=plains?[...plainsObstacles(gameplayV03&&placements?placements:plainsPlacements(),{fords:gameplayV03,wade:gameplayV03&&lookOn()}),...plainsCliffObstacles(),...(gameplayV03?cherryObstacles(cherryPlaces(placements??[])):[])]:cave?caveObstacles():forest?(gameplayV03&&placements?forestSettlementObstacles(placements):forestObstacles()):village?[...villageObstacles(townBase),...boundaryTrees]:FOREST_OBSTACLES;
  // 0.3 has no practice scarecrow (user, 2026-11-29), so no body to walk around either (Astra 0014).
  const training=gameplayV03?[]:TRAINING_OBSTACLES.map(o=>plains?{...o,x:-55,z:37}:cave?{...o,x:caveTrainingSpawn.x,z:caveTrainingSpawn.z}:o);
  if(gameplayV03&&placements&&!cave)fitOutdoorRockBodies(obstacles,placements);
  const Navigation=cave?CaveNavigation:village?VillageNavigation:ArenaNavigation;
  if(gameplayV03&&cave)obstacles.push(CAVE_BREACH_OBSTACLE);
  // The gate's doors are a body while they are shut (0.4, v03/village-gate.js); the route grids see them open.
  if(gameplayV03&&village&&!plains&&!forest&&!cave&&placements)obstacles.push(...gateDoorObstacles());
  const navigation=new Navigation([...obstacles,...training]);
  // 0.3 builds its route grids on the faster, byte-identical path (village-navigation.js).
  if(gameplayV03)navigation.fastRouteGrids=true;
  return navigation;
}

// The making of the world is one piece of the start: 0.2 s on the author's PC when he has just been here, 1.7 to 2.1 s on an address nobody had opened (2026-12-30), and nothing in the script explains the difference. These marks tell which of its
// parts it is (load trace, src/v03/load-trace.js).
const mark=name=>globalThis.__moonforestLoadMark?.('world:'+name);
export function createWorld(engine, {village=false,forest=false,cave=false,plains=false,gameplayV03=false,warrior=village||forest||cave||plains,touchDevice=matchMedia('(pointer:coarse)').matches,lowShadow=false,deferNavigationWarm=false}={}) {
  installEffectSourceRelease();
  village=village||forest||cave||plains;
  setWorldCharacter(plains?'warrior-plains':cave?'warrior-v5':forest?'warrior-v4':village?'warrior-v3':'archer');
  const scene = new Scene(engine);
  installSolidFade(scene);
  if(gameplayV03&&village)installSolidScenery(scene);
  if(gameplayV03)installLateClear(scene);
  // Input uses our joystick/camera router and analytic combat shapes, never mesh picking.
  scene.skipPointerMovePicking = scene.skipPointerDownPicking = scene.skipPointerUpPicking = true;
  // Babylon releases capture on any mouse button release, including during a
  // left-attack/right-orbit chord. Our input router owns pointer capture instead.
  scene.detachControl();
  scene.useRightHandedSystem = true;
  scene.clearColor = new Color4(SKY_HORIZON.r, SKY_HORIZON.g, SKY_HORIZON.b, 1);
  scene.fogMode = Scene.FOGMODE_LINEAR;
  const villagePolicy=village?villageRenderRange(touchDevice):null;
  scene.fogStart = villagePolicy?.fogStart??FOG_START; scene.fogEnd = villagePolicy?.fogEnd??FOG_END;
  scene.fogColor = outdoorFogColor({village,forest,plains,cave});
  scene.imageProcessingConfiguration.exposure = 1.15;
  scene.imageProcessingConfiguration.contrast = 1.08;
  if(forest)scene.imageProcessingConfiguration.exposure=1.08;
  const camera = new ArcRotateCamera('review-camera', Math.PI * .38, 1.18, 4.8, new Vector3(0, 1.02, 0), scene);
  camera.minZ = .05; camera.maxZ = SKYLINE_VIEW_DISTANCE;
  camera.lowerRadiusLimit = .8; camera.upperRadiusLimit = villagePolicy?.maxCameraRadius??14;
  camera.lowerBetaLimit = CAMERA_LOWER_BETA; camera.upperBetaLimit = warrior?WARRIOR_UPPER_BETA:ARCHER_UPPER_BETA;
  camera.fov = .65;
  // Input is routed explicitly: joystick/action pointers never enter the camera handler.
  camera.inputs.clear();
  const sky = new MovingSky(scene);
  // 0.3 edition: the broken, natural ridgeline (0.1/0.2 keep the original).
  const mountains = createMountainBackdrop(scene,{natural:!!globalThis.document?.documentElement?.dataset?.edition,touchDevice,cave});
  mark('sky');
  const ambient = new HemisphericLight('moon-sky', new Vector3(0, 1, .3), scene);
  ambient.intensity = 1.05;
  ambient.diffuse = new Color3(.85, .89, 1);
  ambient.groundColor = new Color3(.29, .3, .39);
  const key = new DirectionalLight('moon-key', new Vector3(-.4, -1, -.6), scene);
  key.position = new Vector3(5, 9, 6); key.intensity = 1.8;
  key.diffuse = new Color3(.95, .93, 1);
  const rim = new DirectionalLight('blue-rim', new Vector3(.5, -.3, .7), scene);
  rim.intensity = .6; rim.diffuse = new Color3(.4, .65, 1);
  const shadows = new ShadowGenerator((touchDevice || lowShadow) ? 1024 : 2048, key);
  shadows.usePercentageCloserFiltering = true;
  shadows.filteringQuality = (touchDevice || lowShadow) ? ShadowGenerator.QUALITY_LOW : ShadowGenerator.QUALITY_MEDIUM;
  shadows.bias = .0008; shadows.normalBias = .02;
  shadows.setDarkness(.35);
  if(gameplayV03)installDepthOnly(shadows);
  // 0.3: the per-caster readiness check is remembered between frames (shadow-ready-cache.js).
  if(gameplayV03&&shadowReadyCacheAllowed())installShadowReadyCache(shadows,{scene});
  const lighting=new SceneLighting(scene,{ambient,key,rim,shadows,touchDevice,lowShadow,village,gameplayV03});
  // What is prepared while the files come is prepared with its shadows, though nobody casts one yet.
  if(gameplayV03&&village)standInForShadows(shadows,scene);
  configureOutdoorVista({mountains,sky,lighting,camera},{village,plains,villageNotch:village&&!forest&&!cave&&!plains});
  mark('light');

  const terrain=village?cachedMapTerrain(engine,plains?(gameplayV03?createGreatPlainsV03Terrain:createGreatPlainsTerrain):cave?createWitchCaveTerrain:forest?createMonsterForestTerrain:createVillageTerrain):new TerrainHeightField();
  mark('heights');
  // Casters whose shadow cannot come into the picture are left out of the moving map (shadow-sight.js). The cave lies in storeys: there everybody is drawn.
  if(gameplayV03&&village&&!cave)watchShadows(shadows,lowestGround(lighting,(x,z)=>terrain.heightAt(x,z)));
  const ground = cave&&CAVE_NEW?createCaveGround(scene,terrain):createTerrainGround(scene,terrain,{borderExtension:plains?PLAINS_GROUND_BORDER:SCENERY_VIEW_DISTANCE,borderHeight:village&&!plains&&!forest&&!cave?(gameplayV03?villageVistaSkirtHeight:villageOutskirtsSkirtHeight):null});
  const material = new StandardMaterial('forest-floor-material', scene);
  material.diffuseColor = new Color3(.65, .68, .58);
  material.specularColor = new Color3(.03, .04, .05);
  // Both streamed maps replace this material before revealing the curtain.
  // Only the training arena needs the procedural fallback canvas and upload.
  if(!village){
  const texture = new DynamicTexture('floor-grid', { width: 1024, height: 1024 }, scene, false);
  const ctx = texture.getContext();
  ctx.fillStyle = '#304432'; ctx.fillRect(0, 0, 1024, 1024);
  let seed=7823;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<12000;i++){ctx.fillStyle=i%2?'rgba(93,110,64,.18)':'rgba(20,35,23,.2)';ctx.beginPath();ctx.ellipse(random()*1024,random()*1024,2+random()*9,1+random()*5,random()*Math.PI,0,Math.PI*2);ctx.fill();}
  const clearing=ctx.createRadialGradient(512,512,45,512,512,132);clearing.addColorStop(0,'#6a624d');clearing.addColorStop(.6,'#625e48');clearing.addColorStop(1,'rgba(83,89,59,0)');ctx.fillStyle=clearing;ctx.fillRect(350,350,324,324);
  for(let i=0;i<9000;i++){const x=random()*1024,z=random()*1024;ctx.fillStyle=i%2?'rgba(145,133,99,.18)':'rgba(15,24,20,.2)';ctx.fillRect(x,z,1+random()*2,1+random()*2);}
  texture.update(); texture.uScale = 1; texture.vScale = 1;
  material.diffuseTexture = texture;
  }
  ground.material = material; ground.receiveShadows = true;
  ground.isPickable=false;ground.freezeWorldMatrix();
  lighting.registerMeshes([ground]);
  mark('ground');

  const ringMaterial = new StandardMaterial('stage-ring-material', scene);
  ringMaterial.diffuseColor = new Color3(.25, .28, .38);
  ringMaterial.emissiveColor = new Color3(.07, .06, .12);
  ringMaterial.specularColor = Color3.Black();
  for (const diameter of village?[]:[5.8, 6.02]) {
    const ring = MeshBuilder.CreateTorus(`stage-ring-${diameter}`, { diameter, thickness: .012, tessellation: 128 }, scene);
    ring.position.y = .007; ring.material = ringMaterial;
    ring.isPickable=false;ring.freezeWorldMatrix();
  }

  const moteMaterial = new StandardMaterial('mote-light', scene);
  moteMaterial.emissiveColor = new Color3(.25, .5, .58); moteMaterial.disableLighting = true;
  const motes = [];
  let motesVisible;
  let moteSource;
  for (let i = 0; i < 28; i++) {
    const mote = i ? moteSource.createInstance(`mote-${i}`) : (moteSource=MeshBuilder.CreateSphere('mote-0',{diameter:.018,segments:3},scene));
    mote.scaling.setAll((.018+i%3*.007)/.018);
    mote.position.set(Math.sin(i * 13.7) * 8, .5 + (i % 7) * .34, Math.cos(i * 7.7) * 8);
    mote.material = moteMaterial; mote.isPickable = false;
    motes.push({ mesh: mote, y: mote.position.y, phase: i * .8 });
  }
  for(const mat of [ringMaterial,moteMaterial])mat.freeze();
  const mapId=plains?'great-plains':cave?'witch-cave':forest?'monster-forest':village?'village':'training';
  const world={ground,forest,cave,plains,mapId,sceneInputMode:'manual-game',environmentManifest:mapId==='training'?'village':mapId,groundManifest:groundManifestOf(mapId==='training'?'village':mapId),placements:plains?plainsPlacements():cave?CAVE_PLACEMENTS:forest?FOREST_PLACEMENTS:village?villageWithOutskirts():undefined,trainingSpawn:plains?{x:-55,z:37}:cave?caveTrainingSpawn:null,scene,camera,shadows,lighting,terrain,sky,mountains,village,villagePolicy,touchDevice,floorMaterial:material,
    setMotesVisible(visible){if(motesVisible===visible)return;motesVisible=visible;for(const mote of motes)mote.mesh.setEnabled(visible);},
    tick(time){if(!this.cave){const camAlpha=Number.isFinite(camera?.alpha)?camera.alpha:0;const skyYawOffset=this.gameplayV03?camAlpha*SKY_YAW_DAMP:0;const mountainYawOffset=FAR_BACKDROP_YAW_DAMP&&this.gameplayV03?camAlpha*FAR_BACKDROP_YAW_DAMP:0;sky.tick(time,skyYawOffset);if(mountains?.metadata?.paintedPanorama&&mountains.material?.setFloat)mountains.material.setFloat('uYawOffset',mountainYawOffset);if(motesVisible)for(const mote of motes)mote.mesh.position.y=mote.y+Math.sin(time*.3+mote.phase)*.12;}this.caveAtmosphere?.tick(time);this.plainsDecor?.tick(time);}};
  world.gameplayV03=gameplayV03;
  scene.metadata={...scene.metadata,gameplayV03:!!gameplayV03};
  installSettlementLayout(world);
  mark('props');
  world.navigation=mapNavigation(world);
  mark('ways');
  const characterName=plains?'warrior-plains':cave?'warrior-v5':forest?'warrior-v4':village?'warrior-v3':'archer';
  const navWarmOptions={radii:mapId==='great-plains'?[.34,.7,1.7]:[.34,.7],limits:enemyWarmLimits(),character:characterName,villageExitCorridor:mapId==='village'&&enemyWarmLimits().length>0};
  world.warmNavigation=(signal)=>warmMapNavigationAsync(engine,world.navigation,mapId,ENEMY_ARENA_RADIUS,{...navWarmOptions,signal});
  // Warm the route grids with the final collision footprints before play.
  if(!deferNavigationWarm)warmMapNavigation(engine,world.navigation,mapId,ENEMY_ARENA_RADIUS,navWarmOptions);
  world.setMotesVisible(!cave);configureCaveAtmosphere(world);configureCaveFog(world);configurePlainsDecor(world);return world;
}

// Called after the old streamed environment has drained and released its GPU
// resources. Keep the same scene, canvas, camera, player and terrain identity.
export function replaceWorldMap(world,character,{deferNavigationWarm=false}={}){
  if(!world.village||!['warrior-v3','warrior-plains','warrior-v4','warrior-v5'].includes(character))throw new Error('Unsupported map transition');
  const forest=character==='warrior-v4',cave=character==='warrior-v5',plains=character==='warrior-plains';setWorldCharacter(character);
  world.caveFog?.dispose();world.caveFog=null;
  retainMapEffect(world.floorMaterial.getEffect());
  world.releaseGround?.();world.ground.dispose();world.floorMaterial.dispose(true,true);
  // The left map's scenery is already released (map transition `release`) and frames are paused.
  world.lighting?.releaseRenderLists?.();if(world.gameplayV03)standInForShadows(world.shadows??world.lighting?.shadows,world.scene);
  Object.assign(world.terrain,cachedMapTerrain(world.scene.getEngine(),mapTerrainFactory(plains?'great-plains':cave?'witch-cave':forest?'monster-forest':'village',world.gameplayV03)));
  const mapId=plains?'great-plains':cave?'witch-cave':forest?'monster-forest':'village';
  Object.assign(world,{forest,cave,plains,mapId,environmentManifest:mapId,groundManifest:groundManifestOf(mapId),placements:mapPlacements(mapId),trainingSpawn:plains?{x:-55,z:37}:cave?caveTrainingSpawn:null,environment:null});
  installSettlementLayout(world);
  configureOutdoorVista(world,{village:true,plains,villageNotch:!forest&&!cave&&!plains});
  world.setMotesVisible(!cave);
  world.navigation=mapNavigation(world);
  const navWarmOptions={radii:mapId==='great-plains'?[.34,.7,1.7]:[.34,.7],limits:enemyWarmLimits(),character,villageExitCorridor:mapId==='village'&&enemyWarmLimits().length>0};
  world.warmNavigation=(signal)=>warmMapNavigationAsync(world.scene.getEngine(),world.navigation,mapId,ENEMY_ARENA_RADIUS,{...navWarmOptions,signal});
  if(!deferNavigationWarm)warmMapNavigation(world.scene.getEngine(),world.navigation,mapId,ENEMY_ARENA_RADIUS,navWarmOptions);
  world.ground=cave&&CAVE_NEW?createCaveGround(world.scene,world.terrain):createTerrainGround(world.scene,world.terrain,{borderExtension:plains?PLAINS_GROUND_BORDER:SCENERY_VIEW_DISTANCE,borderHeight:!plains&&!forest&&!cave?(world.gameplayV03?villageVistaSkirtHeight:villageOutskirtsSkirtHeight):null});
  world.floorMaterial=new StandardMaterial('forest-floor-material',world.scene);
  world.floorMaterial.specularColor=Color3.Black();world.ground.material=world.floorMaterial;
  world.ground.isPickable=false;world.ground.freezeWorldMatrix();world.lighting.registerMeshes([world.ground]);
  world.scene.fogColor=outdoorFogColor({village:true,forest,plains,cave});
  world.scene.imageProcessingConfiguration.exposure=forest?1.08:1.15;
  world.scene.fogStart=world.villagePolicy.fogStart;world.scene.fogEnd=world.villagePolicy.fogEnd;
  configureCaveAtmosphere(world);
  configureCaveFog(world);
  configurePlainsDecor(world);
  world.weather?.mapChanged();
  world.v03Remaster?.onMapChanged?.();
}
