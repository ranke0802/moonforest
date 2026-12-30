import {createRidingHorse} from '../src/v03/riding-horse.js';
import {releaseSelectionValue} from '../src/release-route.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {NullEngine,Scene,ArcRotateCamera,TransformNode,Vector3,Matrix} from '@babylonjs/core';
import {portalHeadingTurn,mapPortals,mapForCharacter,worldSpawn,travelUrl,MAP_PORTALS,FOREST_CAVE_PORTAL,CAVE_SPAWN} from '../src/map-route.js';
import {carryPortalPose,createMapTransition} from '../src/map-transition.js';
import {CameraPitch} from '../src/camera-pitch.js';
import {CameraFollow} from '../src/camera-follow.js';
import {LoadDiagnostics} from '../src/load-diagnostics.js';
import {applyPlainsViewDistance} from '../src/plains-view-distance.js';
import {setupMinimapTravel} from '../src/minimap-travel.js';
import {travelWaypoint} from '../src/map-waypoints.js';
import {applyMinimapArrivalPose} from '../src/minimap-travel.js';
import {exitRoadX,safeRoadArrival} from '../src/map-travel.js';
import {captureVillagePlainsHandoff} from '../src/village-plains-handoff.js';
import {villageToPlains,plainsToVillage} from '../src/village-plains-boundary.js';
import {createMapPortal} from '../src/map-travel.js';
import {forestToPlains,plainsToForest} from '../src/plains-forest-boundary.js';
import {setWorldCharacter} from '../src/world-limits.js';
import {CAVE_NEW} from '../src/v03/cave-new/switch.js';

// The two caves have their mouths in different places. Which of them the page has is asked; what it must then be is written out for both.
// turn: how far one turns on the way from the wood into it (45 degrees one way, 42 the other).
const MOUTH=CAVE_NEW?{spawn:{x:37,z:45.6},door:{x:40.6,z:49.6},turn:Math.atan2(3.6,4),stone:{x:29,z:-14}}:{spawn:{x:-42,z:43},door:{x:-46,z:47},turn:-Math.PI/4,stone:{x:39,z:-19}};

const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8').replaceAll('\r\n','\n'),noop=()=>{};
const near=(a,b,epsilon=1e-10)=>assert.ok(Math.abs(a-b)<epsilon,`${a} != ${b}`);
const angleNear=(a,b)=>near(Math.atan2(Math.sin(a-b),Math.cos(a-b)),0);
function between(start,end){const a=source.indexOf(start),b=source.indexOf(end,a);assert.ok(a>=0&&b>a,`main callback not found: ${start}`);return source.slice(a,b).replaceAll('import.meta.env.BASE_URL',"'/'");}
const mapSource=between('mapTransition=createMapTransition({','\n  bindMapPortal();');
const leaveSource=between('function leaveElenaReview()','\nfunction updateButtons()');
const reviewSource=between('async function prepareElenaReview()','\nfunction updateHealthBars()');
const minimapSource=between('function travelFromMinimap(href)','\ntry {');
const portalSource=between('function travelCombatCount(','\nfunction travelFromMinimap(');
const pair=['warrior-v4','warrior-v5'];

function corridors(from,to){
 const departure=mapPortals(mapForCharacter(from)).find(p=>p.destination===to),returning=mapPortals(mapForCharacter(to)).find(p=>p.destination===from);
 return {departure,returning,outward:new Vector3(departure.x-returning.arrival.x,0,departure.z-returning.arrival.z).normalize(),inward:new Vector3(departure.arrival.x-returning.x,0,departure.arrival.z-returning.z).normalize()};
}

test('actual forest and cave portal corridors require opposite turns, of 45 degrees (42 in the new cave)',()=>{
 assert.deepEqual({x:FOREST_CAVE_PORTAL.x,z:FOREST_CAVE_PORTAL.z},{x:28,z:-41});
 assert.deepEqual(MAP_PORTALS['witch-cave'].arrival,{x:28,z:-38});assert.deepEqual({x:CAVE_SPAWN.x,z:CAVE_SPAWN.z},MOUTH.spawn);
 assert.deepEqual({x:MAP_PORTALS['witch-cave'].x,z:MAP_PORTALS['witch-cave'].z},MOUTH.door);
 for(const [from,to,expected]of [[...pair,MOUTH.turn],[...pair.toReversed(),-MOUTH.turn]]){
  const {outward,inward}=corridors(from,to),turn=portalHeadingTurn(from,to);near(turn,expected);
  const rotated=Vector3.TransformNormal(outward,Matrix.RotationY(turn));assert.ok(rotated.equalsWithEpsilon(inward,1e-7));
 }
});

test('routed pose rotates actor, camera and world pan together and repeated cave trips do not drift',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),actor=new TransformNode('player',scene),camera=new ArcRotateCamera('camera',0,.91,17,Vector3.Zero(),scene);
 try{
  for(const [from,to]of [pair,pair.toReversed()])for(const yaw of [-7,-Math.PI,-.7,0,.6,Math.PI,12])for(const orbit of [-9,-2.4,0,.8,4.7,10]){
   const pan={x:1.25,y:.43,z:-2.75},turn=portalHeadingTurn(from,to),expectedPan=Vector3.TransformNormal(new Vector3(pan.x,pan.y,pan.z),Matrix.RotationY(turn));
   actor.rotation.y=yaw;camera.alpha=orbit;camera.beta=.91;camera.radius=17;
   carryPortalPose(actor,camera,pan,{from,to});
   near(actor.rotation.y,yaw+turn);near(camera.alpha,orbit-turn);angleNear(camera.alpha+actor.rotation.y,orbit+yaw);
   near(pan.x,expectedPan.x,1e-6);near(pan.z,expectedPan.z,1e-6);assert.equal(pan.y,.43);assert.equal(camera.beta,.91);assert.equal(camera.radius,17);
   camera.getViewMatrix(true);assert.ok(camera.position.asArray().every(Number.isFinite));
  }
  actor.rotation.y=1.24;camera.alpha=-2.78;const pan={x:.7,y:.2,z:-1.3};
  for(let trip=0;trip<40;trip++){carryPortalPose(actor,camera,pan,{from:pair[0],to:pair[1]});carryPortalPose(actor,camera,pan,{from:pair[1],to:pair[0]});}
  near(actor.rotation.y,1.24);near(camera.alpha,-2.78);near(pan.x,.7);near(pan.z,-1.3);assert.equal(pan.y,.2);
 }finally{engine.dispose();}
});

test('village now connects through plains; legacy callers and disconnected selections keep their pose',()=>{
 for(const [from,to]of [['warrior-v3','warrior-plains'],['warrior-plains','warrior-v3']]){const {outward,inward}=corridors(from,to);assert.ok(Vector3.TransformNormal(outward,Matrix.RotationY(portalHeadingTurn(from,to))).equalsWithEpsilon(inward,1e-7));}
 for(const [from,to]of [['warrior-v3','warrior-v4'],['warrior-v4','warrior-v3']])near(portalHeadingTurn(from,to),0);
 for(const [from,to]of [['warrior-v3','warrior-v5'],['warrior-v5','warrior-v3'],['warrior-v5','warrior-v5'],['archer','warrior-v5']]){
  assert.equal(portalHeadingTurn(from,to),0);const actor={rotation:{y:1.2}},camera={alpha:-2,beta:1.1,radius:13},pan={x:2,y:.3,z:-4};
  carryPortalPose(actor,camera,pan,{from,to});assert.equal(actor.rotation.y,1.2);assert.deepEqual(camera,{alpha:-2,beta:1.1,radius:13});assert.deepEqual(pan,{x:2,y:.3,z:-4});
 }
 const actor={rotation:{y:1.2}},camera={alpha:-2,beta:1.1,radius:13},pan={x:2,y:.3,z:-4};
 carryPortalPose(actor,camera,pan);assert.equal(actor.rotation.y,1.2+Math.PI);assert.equal(camera.alpha,-2+Math.PI);assert.deepEqual(pan,{x:-2,y:.3,z:4});
});

test('normal travel URLs remove Elena review presets without changing the direct review URL',()=>{
 for(const mode of ['saint','witch','battle']){
  const original=`https://example.test/?character=warrior-v5&rev=kept&elenaReview=${mode}`;
  const onward=new URL(travelUrl(original,'warrior-v4'));
  assert.equal(onward.searchParams.has('elenaReview'),false);assert.equal(onward.searchParams.get('rev'),'kept');assert.equal(onward.searchParams.get('from'),'warrior-v5');
  assert.equal(new URL(original).searchParams.get('elenaReview'),mode);
 }
});

// Production map callbacks + production leave/review functions run together.
// Asset loading, sky and audio are injected boundaries; pose uses real Babylon
// transforms, orbit camera, CameraFollow, CameraPitch and real route data.
function mainFixture(t,{character='warrior-v4',reviewMode='battle',withPortals=false}={}){
 const previousCharacter=new URLSearchParams(globalThis.location?.search).get('character');
 setWorldCharacter(character);
 t.after(()=>setWorldCharacter(previousCharacter));
 const dom=parseHTML(readFileSync(new URL('../index.html',import.meta.url),'utf8')),doc=dom.document;doc.hidden=false;
 for(const id of ['diagnostic-detail-dialog','motion-speed-dialog','help-dialog','summon-dialog','boss-pattern-dialog','character-style-dialog'])if(!doc.getElementById(id)){const dialog=doc.createElement('dialog');dialog.id=id;doc.body.append(dialog);}
 doc.fullscreenElement=doc.documentElement;let fullscreenExits=0;doc.exitFullscreen=()=>{fullscreenExits++;};
 const engine=new NullEngine(),scene=new Scene(engine),actor=new TransformNode('player',scene),residentActor=new TransformNode('elena',scene),camera=new ArcRotateCamera('camera',-.8,1.07,17,Vector3.Zero(),scene);t.after(()=>engine.dispose());
 const initialMap=mapForCharacter(character),world={scene,camera,mapId:initialMap,cave:initialMap==='witch-cave',environment:{},villageStreaming:{active:true},trainingSpawn:Vector3.Zero(),terrain:{place:position=>{position.y=2;},heightAt:()=>2},navigation:{free:()=>true},sky:{load:async()=>{}},lighting:{follow:noop},releaseEnvironment:async()=>{}};
 const cameraPitch=new CameraPitch(camera,{warrior:true}),cameraFollow=new CameraFollow(),pan={x:.9,y:.3,z:-1.7},location={href:`https://example.test/?character=${character}&elenaReview=${reviewMode}`,search:`?character=${character}&elenaReview=${reviewMode}`};
 const history={replaceState(_state,_title,url){location.href=String(url);location.search=new URL(location.href).search;}},modelFaults=[];
 if(withPortals){
  const oldDocument=globalThis.document,oldLocation=globalThis.location;
  globalThis.document=doc;globalThis.location=location;
  t.after(()=>{globalThis.document=oldDocument;globalThis.location=oldLocation;});
 }
 const resident={kind:'elena',actor:residentActor,reviewMode:true,reviewMovement:{x:1,z:1,run:true}},boss={allPooled:[resident],encounters:[resident],playerHp:317,potions:{remaining:1},combat:{passiveRecovery:{reset:noop}},combatCount:0,trimDormantModels:async()=>{},hide(){boss.hides++;},hides:0,activateResident:async()=>{boss.activations++;},activations:0};
 const equipment=Object.freeze({sword:'existing-sword',shield:'existing-shield'}),orientation={type:'landscape-primary'},calls=[];
 const boundary={releaseSelectionValue,releaseEnabled:false,setupMinimapTravel,travelWaypoint,applyMinimapArrivalPose,safeRoadArrival,hudLayout:null,updatePlainsBoundaryAtmosphere:noop,staminaFeedback:{reset:noop},applyPlayerFlash:noop,container:{meshes:[]},chapterQuests:null,saveMapPosition:noop,showMinimap:noop,minimap:{hide:noop},initialCharacter:character,initialReviewMode:reviewMode,Vector3,actor,world,cameraPitch,cameraFollow,boss,equipment,orientation,worldSpawn,mapForCharacter,carryPortalPose,applyPlainsViewDistance,plainsViewDistanceControl:{value:1.2},
  mapResourceInspector:{begin:noop,captureReady:noop},engine,setFrameWorkContext:noop,releaseNpcInteriorInkResources:noop,lungeState:{},
  prepareFixedLayouts:async()=>{},fixedLayoutsForCharacter:()=>[],effectivePlainsView:n=>n,applyAdaptiveRange:noop,adaptivePerformance:{settings:{},enter:noop},ensureCaveStoryInspection:noop,applyAdaptiveShadows:noop,
  settleWorldBehindCover:async()=>{},coverPreparation:()=>noop,preloadMapMonsters:async()=>{},townServices:null,characterMenu:null,contextRecovery:null,meleeAim:null,playerGaze:null,swordTrail:null,
  staminaNoticeAnchor:{reset:noop,dispose:noop,setOffset:noop},
  createMapTransition:options=>createMapTransition({...options,frame:async()=>{}}),replaceWorldMap:(w,destination)=>{setWorldCharacter(destination);w.mapId=mapForCharacter(destination);w.cave=w.mapId==='witch-cave';w.environment={};},
  document:doc,location,history,$:selector=>doc.querySelector(selector),text:(selector,value)=>{doc.querySelector(selector).textContent=value;},toast:message=>calls.push(message),input:{panOffset:pan,reset:noop},
  frameDiagnostics:{mapChanged:noop,suspend:noop},loadDiagnostics:new LoadDiagnostics(),loadingView:{begin:noop,download:noop,stream:noop,preparing:noop,reveal:noop,fail:noop},
  frameLoop:{setPaused:noop},audio:{stopAll:noop,play:noop,setEnvironment:noop,setSuspended:noop},actionAudio:{reset:noop},updateButtons:noop,cancelAttackInput:noop,
  goldLoot:{clearDrops:noop},goldLootView:{clear:noop},projectiles:{clear:noop},strikeSampler:{reset:noop},preCombatPose:{valid:false,mapId:null,x:0,y:0,z:0,yaw:0,timer:0},training:{setSelected:noop,relocate:noop},controller:{cancelAttack:noop},animator:{transition:noop,update:noop},
  prepareMapResources:async()=>{},loadVillage:async()=>{if(modelFaults.length)throw modelFaults.shift();},waitForSceneReady:async()=>{},createMapPortal:withPortals?createMapPortal:noop,captureVillagePlainsHandoff,syncCaveFog:noop,syncCameraFocus:noop,playerDimensions:()=>({moveRadius:.4}),movementLimit:()=>74,assertFrameHealthy:noop,applyRenderQuality:noop,
  motionSpeedControls:{isOpen:()=>false},deathScreen:{isOpen:()=>false},requestAnimationFrame:callback=>callback(),canvas:{focus:noop},console,
 };
 const runtime=Function(...Object.keys(boundary),`
  let resumePose=null,travelResume=false,effectReviewGeneration=0;let character=initialCharacter,elenaReviewMode=initialReviewMode,elenaReview=boss.encounters[0],mapTransition,mapLoadingGeneration,minimapTravel,mapPortal=null,ready=true,loadingAsset=false,combatResult=null,frameFailure=null,playerHead=null;
  const uiTest=null,uiTestEnabled=false;const mapSpawn=()=>worldSpawn(character,location.search,{x:0,z:0});
  const isCave=()=>character==='warrior-v5',isForest=()=>character==='warrior-v4',isPlains=()=>character==='warrior-plains';
  ${portalSource}
  ${leaveSource}\n${reviewSource}\n${minimapSource}\n${mapSource}
  bindMapPortal();
  return {get transition(){return mapTransition;},get portal(){return mapPortal;},prepareElenaReview,travelFromMinimap,snapshot(){return {character,elenaReviewMode,reviewActive:!!elenaReview,ready,loadingAsset,equipment,orientation};}};
 `)(...Object.values(boundary));
 return {runtime,dom,doc,actor,camera,pan,world,boss,resident,location,calls,equipment,orientation,controller:boundary.controller,failNextModel(){modelFaults.push(Object.assign(Error('맵 모델 준비 시간이 초과되었습니다.'),{name:'TimeoutError',code:'MAP_MODEL_TIMEOUT',timeoutMs:45000}));},get fullscreenExits(){return fullscreenExits;}};
}

for(const entry of ['portal','minimap'])test(`retrying ${entry} travel still asks before returning to the original map`,async t=>{
 const f=mainFixture(t,{character:'warrior-plains',reviewMode:null,withPortals:true}),asked=[];
 f.world.gameplayV03=true;
 f.world.v03={playing:true,combatLocksTravel:false,confirmReturn:destination=>{asked.push(destination);return false;}};
 f.failNextModel();
 if(entry==='minimap'){
  assert.equal(await f.runtime.travelFromMinimap(travelUrl(f.location.href,'warrior-v3')),false);
 }else{
  Object.assign(f.actor.position,villageToPlains({x:exitRoadX(75),z:75}));
  f.runtime.portal.update(.1);
  await new Promise(resolve=>setImmediate(resolve));
 }
 assert.equal(f.runtime.transition.inspect().lastFailure?.code,'MAP_MODEL_TIMEOUT');
 assert.equal(f.runtime.snapshot().character,'warrior-v3');
 assert.equal(await f.runtime.transition.retry(),true);
 f.actor.position.set(exitRoadX(76),0,76);
 f.runtime.portal.update(.1);
 assert.deepEqual(asked,['warrior-plains']);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.runtime.snapshot().character,'warrior-v3');
});

test('manual retry after a model timeout keeps the already-carried camera and player pose instead of rotating twice',async t=>{
 for(const from of ['warrior-v4','warrior-v5']){
  const f=mainFixture(t,{character:from}),destination=from==='warrior-v4'?'warrior-v5':'warrior-v4',turn=portalHeadingTurn(from,destination),yaw=f.actor.rotation.y,alpha=f.camera.alpha;
  f.failNextModel();const target=travelUrl(f.location.href,destination);assert.equal(await f.runtime.transition.travel(target),false);
  const after={yaw:f.actor.rotation.y,alpha:f.camera.alpha,beta:f.camera.beta,radius:f.camera.radius,pan:{...f.pan},position:f.actor.position.clone()};
  near(after.yaw,yaw+turn);near(after.alpha,alpha-turn);assert.equal(f.runtime.snapshot().ready,false);
  assert.equal(await f.runtime.transition.retry(),true);near(f.actor.rotation.y,after.yaw);near(f.camera.alpha,after.alpha);assert.equal(f.camera.beta,after.beta);assert.equal(f.camera.radius,after.radius);assert.deepEqual(f.pan,after.pan);assert.ok(f.actor.position.equalsWithEpsilon(after.position,1e-7));
  assert.equal(f.runtime.snapshot().character,destination);assert.equal(f.runtime.snapshot().ready,true);assert.equal(f.boss.playerHp,317);assert.equal(f.boss.potions.remaining,1);assert.strictEqual(f.runtime.snapshot().equipment,f.equipment);assert.equal(f.fullscreenExits,0);assert.equal(f.runtime.transition.failed,false);
 }
});

test('actual main forest/cave round trips use source direction and keep rear view, health, equipment and fullscreen',async t=>{
 const f=mainFixture(t),{outward,inward}=corridors('warrior-v4','warrior-v5');
 f.actor.rotation.y=Math.atan2(outward.x,outward.z);f.camera.alpha=-Math.PI/2-f.actor.rotation.y+.2;
 const yaw=f.actor.rotation.y,alpha=f.camera.alpha,relation=alpha+yaw,pan={...f.pan},fullscreen=f.doc.fullscreenElement;
 for(let cycle=0;cycle<8;cycle++)for(const destination of ['warrior-v5','warrior-v4']){
  const from=f.runtime.snapshot().character,previousYaw=f.actor.rotation.y,previousAlpha=f.camera.alpha;
  const url=new URL(travelUrl(f.location.href,destination));url.searchParams.set('elenaReview','witch'); // also reject stale manually composed travel URLs
  assert.equal(await f.runtime.transition.travel(url.href),true);
  const expected=destination==='warrior-v5'?MOUTH.turn:-MOUTH.turn;
  near(f.actor.rotation.y,previousYaw+expected);near(f.camera.alpha,previousAlpha-expected);angleNear(f.actor.rotation.y+f.camera.alpha,relation);
  const destinationSpawn=worldSpawn(destination,new URL(f.location.href).search);near(f.actor.position.x,destinationSpawn.x);near(f.actor.position.z,destinationSpawn.z);
  if(destination==='warrior-v5')angleNear(f.actor.rotation.y,Math.atan2(inward.x,inward.z));
  assert.equal(f.runtime.snapshot().elenaReviewMode,null);assert.equal(f.runtime.snapshot().reviewActive,false);assert.equal(f.resident.reviewMode,false);assert.deepEqual(f.resident.reviewMovement,{x:0,z:0,run:false});
  assert.equal(new URL(f.location.href).searchParams.has('elenaReview'),false);assert.equal(f.calls.length,0,'normal travel must not activate a review staging preset');
  assert.equal(f.camera.beta,1.07);assert.equal(f.camera.radius,17);assert.equal(f.pan.y,.3);assert.equal(f.boss.playerHp,317);assert.equal(f.boss.potions.remaining,1);assert.strictEqual(f.runtime.snapshot().equipment,f.equipment);
  assert.strictEqual(f.doc.fullscreenElement,fullscreen);assert.equal(f.fullscreenExits,0);assert.equal(f.orientation.type,'landscape-primary');
 }
 near(f.actor.rotation.y,yaw);near(f.camera.alpha,alpha);near(f.pan.x,pan.x);near(f.pan.z,pan.z);assert.equal(f.boss.activations,8,'one resident activation per cave arrival');
});

test('direct cave review remains available, but leaving it disables staging before ordinary return',async t=>{
 const f=mainFixture(t,{character:'warrior-v5',reviewMode:'battle'});
 await f.runtime.prepareElenaReview();assert.equal(f.actor.position.x,29);assert.equal(f.actor.position.z,-21.5);assert.equal(f.calls.length,1);assert.equal(new URL(f.location.href).searchParams.get('elenaReview'),'battle');
 f.calls.length=0;const outgoing=travelUrl(f.location.href,'warrior-v4');assert.equal(await f.runtime.transition.travel(outgoing),true);
 assert.equal(f.runtime.snapshot().elenaReviewMode,null);assert.equal(f.calls.length,0);
 const yaw=f.actor.rotation.y,alpha=f.camera.alpha;assert.equal(await f.runtime.transition.travel(travelUrl(f.location.href,'warrior-v5')),true);
 near(f.actor.rotation.y,yaw+MOUTH.turn);near(f.camera.alpha,alpha-MOUTH.turn);assert.equal(f.actor.position.x,CAVE_SPAWN.x);assert.equal(f.actor.position.z,CAVE_SPAWN.z);assert.equal(f.calls.length,0);
});

test('actual main disconnected map selection does not apply a fabricated portal half turn',async t=>{
 const f=mainFixture(t,{character:'warrior-v3',reviewMode:null});f.actor.rotation.y=.72;f.camera.alpha=-2.13;
 assert.equal(await f.runtime.transition.travel('https://example.test/?character=warrior-v5&arrival=portal&elenaReview=battle'),true);
 near(f.actor.rotation.y,.72);near(f.camera.alpha,-2.13);assert.equal(f.runtime.snapshot().elenaReviewMode,null);assert.equal(f.calls.length,0);
});

test('actual main road handoff preserves transformed position and pose across retries and repeated round trips',async t=>{
 const f=mainFixture(t,{character:'warrior-v3',reviewMode:null});f.actor.position.set(.75,0,75.4);f.actor.rotation.y=.7;f.camera.alpha=-1.3;const initial=f.actor.position.clone(),yaw=f.actor.rotation.y,alpha=f.camera.alpha,pan={...f.pan};
 for(let trip=0;trip<6;trip++)for(const [from,to,transform] of [['warrior-v3','warrior-plains',villageToPlains],['warrior-plains','warrior-v3',plainsToVillage]]){
  const before=f.actor.position.clone(),expected=transform(before),snapshot=captureVillagePlainsHandoff(from,to,f.actor,f.camera,f.pan);assert.ok(snapshot);
  if(trip===0&&from==='warrior-v3')f.failNextModel();const target=travelUrl(f.location.href,to),first=await f.runtime.transition.travel(target,{boundary:snapshot});
  if(!first){const failed={x:f.actor.position.x,z:f.actor.position.z,yaw:f.actor.rotation.y,alpha:f.camera.alpha};assert.equal(await f.runtime.transition.retry(),true);near(f.actor.position.x,failed.x);near(f.actor.position.z,failed.z);near(f.actor.rotation.y,failed.yaw);near(f.camera.alpha,failed.alpha);}
  near(f.actor.position.x,expected.x);near(f.actor.position.z,expected.z);
 }
 near(f.actor.position.x,initial.x);near(f.actor.position.z,initial.z);near(f.actor.rotation.y,yaw);near(f.camera.alpha,alpha);near(f.pan.x,pan.x);near(f.pan.z,pan.z);
});

test('actual road and minimap travel carry the mount through retries, park it in the cave and resume outside',async t=>{
 const f=mainFixture(t,{character:'warrior-v3',reviewMode:null}),oldDocument=globalThis.document,oldLocation=globalThis.location;globalThis.document=f.doc;globalThis.location=f.location;
 const root=f.doc.getElementById('app'),lift=new TransformNode('rider-offset',f.world.scene);lift.parent=f.actor;f.actor.metadata={saddleOffset:lift};
 let loads=0,releases=0;const places=[];
 f.world.v03={playing:true,story:{sceneActive:false}};
 const ride=f.world.riding=createRidingHorse({root,world:f.world,storage:{getItem:()=> '1'},player:()=>f.actor,
  ridingAllowed:arrival=>f.world.v03.playing&&!f.world.v03.story.sceneActive&&f.runtime.snapshot().ready&&(arrival||!f.runtime.transition.busy),
  tell:noop,forwardYaw:()=>0,pose:()=>({ready:true,hips:lift,apply:noop}),makeHorse:()=>{loads++;return {
   ready:Promise.resolve(true),saddleContactToRef:()=>false,place:(x,z)=>places.push({x,z}),speed:noop,play:noop,dispose(){releases++;},
  };}});
 const mount=root.querySelector('.v03-ride-toggle');ride.updateAvailability();await mount.onclick();
 for(let frame=0;frame<250&&!ride.active;frame++)ride.afterMove({state:'idle'},0,1/30);
 assert.ok(ride.startGallop());
 f.actor.position.set(.75,0,75.4);f.actor.rotation.y=.7;f.camera.alpha=-1.3;const expected=villageToPlains(f.actor.position),requests=[];
 const transition={busy:false,travel(url,context){const promise=f.runtime.transition.travel(url,context);requests.push({url,context,promise});return promise;}};
 const create=new Function('world','actor','boss','controller','input','mapTransition','captureVillagePlainsHandoff','createMapPortal','$',`let character='warrior-v3',mapPortal=null,ready=true,loadingAsset=false;${portalSource};bindMapPortal();return mapPortal;`);
 const portal=create(f.world,f.actor,{loading:false,playerHp:317,potions:{active:false,remaining:1},combatCount:0},{}, {panOffset:f.pan},transition,captureVillagePlainsHandoff,createMapPortal,selector=>f.doc.querySelector(selector));
 try{
  f.failNextModel();portal.update();assert.equal(requests.length,1);assert.equal(await requests[0].promise,false);
  assert.equal(ride.active,false);assert.equal(ride.startGallop(),false);assert.equal(loads,1);assert.equal(releases,0);
  assert.equal(await f.runtime.transition.retry(),true);assert.ok(ride.active);assert.equal(ride.inspect().galloping,undefined);
  near(f.actor.position.x,expected.x);near(f.actor.position.z,expected.z);assert.equal(requests[0].context.boundary.from,'warrior-v3');
  const travel=to=>f.runtime.travelFromMinimap(travelUrl(f.location.href,to));
  // Force a small horse-only obstruction at the minimap arrival and a changed ground height.
  const blocked=worldSpawn('warrior-v4','?arrival=portal&from=warrior-plains');
  f.world.navigation.free=(p,r)=>r<.64||Math.hypot(p.x-blocked.x,p.z-blocked.z)>.4;
  f.world.terrain.heightAt=()=>3.5;
  assert.equal(await travel('warrior-v4'),true);assert.ok(ride.active);assert.equal(loads,1);assert.equal(releases,0);
  assert.ok(f.world.navigation.free(f.actor.position,.64));assert.equal(f.actor.position.y,3.5);
  assert.deepEqual(places.at(-1),{x:f.actor.position.x,z:f.actor.position.z});
  assert.equal(await travel('warrior-v5'),true);assert.equal(ride.active,false);assert.equal(releases,1);
  assert.equal(await travel('warrior-v4'),true);assert.ok(ride.active);assert.equal(loads,2);
  await mount.onclick();assert.equal(await travel('warrior-v3'),true);assert.equal(ride.active,false);assert.equal(loads,2);
 }finally{portal.dispose();ride.dispose();globalThis.document=oldDocument;globalThis.location=oldLocation;}
});

test('actual forest road trigger uses main handoff and retry preserves exact pose without a second rotation',async t=>{
 const f=mainFixture(t,{character:'warrior-v4',reviewMode:null}),oldDocument=globalThis.document,oldLocation=globalThis.location;globalThis.document=f.doc;globalThis.location=f.location;
 f.actor.position.set(.4,0,50.4);f.actor.rotation.y=.9;f.camera.alpha=-1.6;const expected=forestToPlains(f.actor.position),requests=[];f.failNextModel();
 const transition={busy:false,travel(url,context){const promise=f.runtime.transition.travel(url,context);requests.push({url,context,promise});return promise;}};
 const create=new Function('world','actor','boss','controller','input','mapTransition','captureVillagePlainsHandoff','createMapPortal','$',`let character='warrior-v4',mapPortal=null,ready=true,loadingAsset=false;${portalSource};bindMapPortal();return mapPortal;`);
 const portal=create(f.world,f.actor,{loading:false,playerHp:317,potions:{active:false,remaining:1},combatCount:0},{},{panOffset:f.pan},transition,captureVillagePlainsHandoff,createMapPortal,selector=>f.doc.querySelector(selector));
 try{
  portal.update();assert.equal(requests.length,1);assert.equal(await requests[0].promise,false);const after={x:f.actor.position.x,z:f.actor.position.z,yaw:f.actor.rotation.y,alpha:f.camera.alpha,pan:{...f.pan}};
  assert.equal(await f.runtime.transition.retry(),true);near(f.actor.position.x,expected.x);near(f.actor.position.z,expected.z);near(f.actor.position.x,after.x);near(f.actor.position.z,after.z);near(f.actor.rotation.y,after.yaw);near(f.camera.alpha,after.alpha);assert.deepEqual(f.pan,after.pan);
  for(let i=0;i<5;i++)for(const [from,to,transform]of [['warrior-plains','warrior-v4',plainsToForest],['warrior-v4','warrior-plains',forestToPlains]]){
   const target=transform(f.actor.position),handoff=captureVillagePlainsHandoff(from,to,f.actor,f.camera,f.pan);assert.equal(await f.runtime.transition.travel(travelUrl(f.location.href,to),{boundary:handoff}),true);near(f.actor.position.x,target.x);near(f.actor.position.z,target.z);
  }
 }finally{portal.dispose();globalThis.document=oldDocument;globalThis.location=oldLocation;}
});

test('actual minimap sanctuary callback moves in the existing cave without hiding or reviving the resident',async t=>{
 const f=mainFixture(t,{character:'warrior-v5',reviewMode:null});f.boss.playerHp=117;f.boss.residentState={alive:false,phase:2};f.actor.position.set(-10,2,5);
 const url='https://example.test/?character=warrior-v5&arrival=portal&waypoint=elena-sanctuary';assert.equal(f.runtime.travelFromMinimap(url),true);
 near(f.actor.position.x,MOUTH.stone.x);near(f.actor.position.z,MOUTH.stone.z);assert.equal(f.boss.hides,0);assert.equal(f.boss.activations,0);assert.equal(f.boss.playerHp,117);assert.deepEqual(f.boss.residentState,{alive:false,phase:2});
 f.controller.dead=true;f.actor.position.x=0;assert.equal(f.runtime.travelFromMinimap(url),false);near(f.actor.position.x,0);f.controller.dead=false;
 f.world.navigation.free=()=>false;assert.equal(f.runtime.travelFromMinimap(url),false);near(f.actor.position.x,0);assert.equal(f.boss.hides,0);
});

test('actual minimap sanctuary from another map uses normal cave transition once and consumes the waypoint',async t=>{
 const f=mainFixture(t,{character:'warrior-v3',reviewMode:null});const url='https://example.test/?character=warrior-v5&arrival=portal&waypoint=elena-sanctuary';
 assert.equal(await f.runtime.travelFromMinimap(url),true);near(f.actor.position.x,MOUTH.stone.x);near(f.actor.position.z,MOUTH.stone.z);assert.equal(f.boss.activations,1);assert.equal(new URL(f.location.href).searchParams.has('waypoint'),false);
});
