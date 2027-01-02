import {devControlsHidden,devToolsWanted} from './v03/dev-controls.js';
import {combatReturnPoint} from './combat-return.js';
import {createTitleProbe} from './v03/title-probe.js';
import {skelCleanOn} from './v03/skel-clean-fast.js';
import {careForClips} from './v03/joint-care.js';import {careOnce,clipKey,keptClips} from './v03/kept-clips.js';
import {seatShield} from './v03/shield-seat.js';
import {createJudgedShield} from './v03/shield-judge.js';
import {DUEL_ARENA_RADIUS,DUEL_STAGE,parseDuelOptions} from './v03/duel-mode.js';
import {parseCavePreview} from './v03/cave-preview.js';
import {strikeLungeStep,applyStrikeTravel,strikeAimRange,STARFALL_REACH_SCALE} from './v03/strike-approach.js';
import {createFoeLift} from './v03/camera-foe-lift.js';
import {createLowerFraming} from './camera-framing.js';
import './ready-check-skip.js'; // an unmarked material is not asked again before every draw (?readyskip=0)
import {installIncludesOnce} from './shader-includes.js';
import './program-twins.js'; // two programs that differ by a word nobody reads are one (?fast-twins=0)
import './plugin-names.js'; // a program's text does not depend on what was made first (?fast-names=0)
import './draw-lane.js'; // a draw that is like the last one sends only what differs (?fast-lane=0)
import {dialogOpen,setText} from './dom-write.js';import './still-pose-skip.js'; // a skeleton whose joints stand where they stood keeps its palette (?posekeep=0)
import './bone-tex-subimage.js'; // RawTexture / bone matrix textures update in place via gl.texSubImage2D (?fast-bonetex=0)
import './same-shape.js'; // all meshes are laid out alike in the memory (?fast-shape=0)
import './whole-numbers.js'; // a marked node keeps a small whole number: no new box in the memory for each reading of it (?fast-numbers=0)
import './resting-clips.js'; // clips that are paused are not visited on every frame (?fast-rest=0)
import './world-matrix.js'; // where a joint stands: the engine's numbers by a shorter way, and not again when nothing changed (?fast-matrix=0)
import {PlayerMeleeAim,meleeNeckPoint,meleeApproachPoint} from './player-melee-aim.js';
import './styles.css';
import './dot-minimap.css';
import {DotMinimap} from './dot-minimap.js';
import {setupMinimapTravel,applyMinimapArrivalPose} from './minimap-travel.js';
import {MapResumeStore,readMapResume} from './map-resume.js';
import {uiTestRoute,uiTestSelectionUrl,uiTestStorage} from './ui-test-route.js';
import {releaseRoute,releaseSelectionUrl,releaseSelectionValue,isMoonforestRelease} from './release-route.js';
import {releaseStorage} from './release-storage.js';
import {editionStorage,createSaveSession,memoryStorage} from './v03/save-slots.js';
import {anewDone,openChapterTrial} from './v03/chapter-trial.js';
import {CHAPTER_KITS} from './v03/data/chapter-kits.js';
import {authoredMapResources,loadAuthoredMap,preloadAuthoredMap} from './authored-map-loader.js';import {initializeVillageMeshopt,requireOwnMeshopt} from './village-meshopt.js';import {initializeVillageKtx2,requireOwnKtx2} from './village-ktx2.js';
import {authoringCharacter,setupAuthoringNavigation} from './authoring-navigation.js';
import {setupAuthoredInteractions} from './authored-interactions.js';
import './ui-test.css';
import './chapter-quest.css';
import './mobile-viewport.css';
import './mobile-ui.css';
import './game-selection.css';
import './cave-story.css';
import './commercial-ui.css';
import './hud-layout.css';
import './hud-raster-v1.css';
import {setupCommercialUi} from './commercial-ui.js';
import {setupHudLayout,POTION_SLOTS_HUD_SELECTOR} from './hud-layout.js';
import {setupGameSelection} from './game-selection.js';
import {setupDeveloperToolSettings,createDeveloperToolSessions} from './tool-visibility-settings.js';
import { Engine, SceneLoader, SharpenPostProcess, TransformNode, Vector3, VertexBuffer } from '@babylonjs/core';
import './gltf-loader-minimal.js';
import './serial-player-textures.js';
import {selectPlayerTextureProfile,playerTextureCapabilities} from './player-texture-profile.js';
import {selectV03PlayerTextures} from './v03/player-texture-choice.js';
import {followTurn,cameraTurn} from './v03/camera-turn.js';
import {setupPlayerTextureSettings} from './player-texture-settings.js';
import {setupBuildingTextureSettings} from './building-texture-settings.js';
import {setFrameWorkContext,frameWorkSnapshot} from './frame-work-coordinator.js';
import {prepareModelShaders} from './boss-shader-warmup.js';
import {createBossPreparation,coverPreparation,preparationCovered,onCover} from './boss-preparation.js';import {installProgramQueue,laterProgram,programQueueFor,withoutWaiting} from './program-queue.js';import {createProgramLists} from './program-lists.js';import {runningMainModule} from './v03/stale-build.js';import {SHIPPED_PROGRAMS} from './generated/shipped-programs.js';import {fastOn,setFast} from './fast-switch.js';import {groundManifestOf} from './ground-manifest.js';import {coveredMapPreparations} from './map-shader-cache.js';
import {inspectPreparedEffects} from './prepared-effect-lifetime.js';
import {setupEffectReviewSettings} from './effect-review-settings.js';
import './preparation-review-settings.css';
import {createMapDeparture} from './map-departure.js';
import {createMapTransition,carryPortalPose} from './map-transition.js';
import {firstSight} from './v03/first-sight.js';
import {captureVillagePlainsHandoff} from './village-plains-handoff.js';
import {updatePlainsBoundaryAtmosphere} from './plains-boundary-atmosphere.js';
import {travelWaypoint} from './map-waypoints.js';
import {applyPlayerDetail} from './player-detail.js';import {mergePlayerMeshes} from './player-mesh-merge.js';import {createRefreshMeter,calibrationMs,createSpreadCalibration} from './display-refresh.js';import {installFramePace,paceSmoothOn} from './frame-pace.js';import {createTouchLag} from './touch-lag.js';import {installQuietGL} from './quiet-gl.js';import {createCoveredWorld} from './covered-world.js';import {createDeviceCondition,calibrationDue} from './device-condition.js';import {simplifierReady,simplifyEnabled,simplifyOwnMesh} from './mesh-simplify.js';
import {CaveCameraGuard,cavePlayerMarkerClear} from './witch-cave-camera.js';
import {OutdoorCameraGuard} from './outdoor-camera-guard.js';
import {pictureTest,waitForSceneReady} from './scene-ready.js';
import {MAP_PORTALS,worldSpawn,mapForCharacter,isWorldCharacter,travelUrl} from './map-route.js';
import {createMapPortal,travelWaiting,consumeTravel,villageTravelLimit,clampVillageExit,safeRoadArrival,VILLAGE_EXIT_LIMIT} from './map-travel.js';
import { createWorld,replaceWorldMap } from './world.js';
import {prepareFixedLayouts,fixedLayoutsForCharacter,fixedLayoutStats} from './fixed-layouts.js';
import {loadTrackedContainer} from './map-container.js';
import {recentResourceDownloadStats,ResourceDownloads,seenFor} from './resource-downloads.js';import {aheadStats,endAhead,keepStartPrograms,startPrograms} from './files-ahead.js';import {manifestReadStats,readMapManifest} from './map-manifests.js';import {createLaterFiles} from './later-files.js';
import { PlaygroundInput } from './input.js';
import { CharacterController, STATE_LABELS, normalizeAttackSpeed } from './controller.js';
import { CharacterAnimator } from './animation.js';
import { WarriorV2Controller, V2_LABELS, V2_SHIELD_GUARD_REGEN_SCALE } from './warrior-v2.js';
import {CameraFollow,setupCameraFollowControls} from './camera-follow.js';
import {CameraZoom,setupCameraZoomControls} from './camera-zoom.js';
import {CameraPitch,setupCameraPitchControls,upwardFocusLift} from './camera-pitch.js';
import { ARENA_RADIUS, VILLAGE_MAP, setEnemyTravelRule } from './world-limits.js';
import { fullscreenOwnerDocument,setupFullscreen } from './fullscreen.js';
import { observePageZoom, observeViewportSize } from './viewport-resize.js';
import { createTrainingTargets } from './targets.js';
import { createProjectiles } from './projectiles.js';
import { POTION } from './healing-potion.js';
import { equipmentStyles, WarriorEquipment, readEquipmentChoices, saveEquipmentChoices } from './equipment.js';
import { equipmentStats, equipmentLabel } from './equipment-stats.js';
import { initializeResourceCache, migrateCachedGlb } from './resource-cache.js';
import {createLoadingView} from './loading-view.js';
import {createContextRecovery,createContextRecoveryNotice} from './context-recovery.js';
import {villageContextRestoreError} from './village-instancing.js';
import {prepareStartupResources,beginPlayerFiles,beginStartupResources,warmStartupLists,prepareMapResources} from './startup-resources.js';
import {createMapResourceInspector} from './map-resource-inspector.js';
import {inspectContentRuntimeBudget} from './content-runtime-budget.js';
import './map-resource-inspector.css';
import { BossBattle } from './boss-battle.js';
import {releaseNpcInteriorInkResources,setupInteriorInkSettings} from './character-interior-ink.js';
import {setInkScreenFade} from './character-ink-shaders.js';
import {setupInkTone,onInkTone} from './ink-tone.js';
import { BossSelection, bossSelectionHelp, summonSelectedBoss } from './boss-selection.js';
import {MonsterSelection,MONSTER_NAMES,monsterSelectionHelp,summonSelectedMonster} from './monster-selection.js';
import { loadVillage } from './village-environment.js';
import { VILLAGE_SPAWN } from './village-layout-base.js';
import { GOBLIN_MOTIONS } from './goblin-spec.js';
import { BOSS_ACTIVE_MOTIONS } from './boss-spec.js';
import {createSceneryStrikes} from './scenery-strikes.js';
import { PlayerStrikeSampler, strikeAimYaw, PLAYER_STRIKES, setPlayerGuardLift } from './player-strikes.js';
import {createJumpPose} from './v03/jump-pose.js';
import {createPlayerGaze} from './v03/player-gaze.js';
import {createWarriorScabbard} from './v03/warrior-scabbard.js';
import {createBackpedalPose,isBackpedalInput} from './v03/backpedal-pose.js';
import {swordsmanshipMode,onSwordsmanshipModeChange} from './v03/swordsmanship-mode.js';
import {wantsNewRika} from './v03/rika-new/flag.js';
import {nativeRikaCounts,nativeRikaOn} from './v03/native-rika-fast.js';
import {dressLater,othersFirst} from './v03/rika-new/later.js';
import {besideFight} from './v03/title-camera.js';
import {blowsOf} from './v03/strike-power.js';
import {personState} from './v03/party-gear.js';
import {createFootDust} from './v03/foot-dust.js';
import {JumpSurfaces} from './v03/jump-surfaces.js';
import {createSwordTrail,setupSwordTrailSettings} from './sword-trail.js';
import {createSwordTrailV03} from './v03/sword-trail-v03.js';
import {readLens} from './crown-share.js';
import {configurePlayerSize,playerDimensions,WARRIOR_DIMENSIONS} from './player-dimensions.js';
import { createDamageNumbers } from './damage-numbers.js';
import { BossHealthBars } from './boss-health-bar.js';
import { PlayerHealthBar } from './player-health-bar.js';
import { setupSettingsPanel } from './settings-panel.js';
import { readLiveFps, writeLiveFps } from './v03/settings-tidy.js';
import {setupMovementSpeedSettings} from './movement-speed-settings.js';
import {setupWeatherSettings} from './weather-settings.js';
import {createV03Remaster} from './v03/remaster-theme.js';
import {canvasSmooths,finishInPrograms,lookCanvas} from './v03/look/canvas.js';
import {lookOn} from './v03/look/options.js';
import {createV03NatureMeadow} from './v03/nature-meadow.js';
import {createV03NatureWeather} from './v03/nature-weather.js';
import {createRainSound} from './v03/rain-sound.js';
import {createV03CaveSanctuary} from './v03/cave-sanctuary.js';
import {createV03CavePlatforms} from './v03/cave-platforms.js';
import {setupSummonPanel} from './summon-panel.js';
import {setupBossPatternPanel} from './boss-pattern-settings.js';
import {setupCharacterStylePanel} from './character-style-settings.js';
import {applyCharacterSurfaceStyle,setInteriorLinesEnabled,setSceneCharacterStyles} from './character-style.js';
import { applyHitFlash, PLAYER_STAGGER } from './hit-feedback.js';
import {StaminaFailureFeedback,applyPlayerFlash} from './stamina-feedback.js';
import {StaminaNoticeAnchor} from './stamina-notice-anchor.js';
import {setupWolfMaulNotice} from './wolf-maul-notice.js';
import {ShieldHoldSources,bindShieldHoldButton} from './shield-hold-input.js';
import { dodgeDirection, dodgeDistanceAt } from './dodge.js';
import { constrainDodge } from './dodge-collision.js';
import { AdaptivePerformance,resumeAdaptiveLevel } from './adaptive-performance.js';
import {createAdaptiveShadowWarmup} from './adaptive-shadow-warmup.js';
import {createNextMapPrefetch} from './v03/next-map-prefetch.js';
import {inspectActorSourceCache,setActorSourceCacheBudget} from './actor-source-cache.js';
import { setupMotionSpeedControls } from './motion-speed-controls.js';
import { setupDeathScreen } from './death-screen.js';
import { FrameLoop } from './frame-loop.js';
import {createCombatTrail} from './v03/combat-trail.js';
import {MeleeMissWatch} from './melee-miss-watch.js';
import {createShaderBirthWatch} from './shader-birth-watch.js';
import {createFirstPersonView} from './v03/first-person-view.js';
import {createFrameDiagnostics,mapStreamSnapshot} from './frame-diagnostics.js';
import {readRendererInfo,classifyGpuTier,isConstrainedDesktopGpu,isIntegratedDesktopGpu,showSoftwareRendererNotice} from './renderer-diagnostics.js';
import {SceneDiagnostics} from './scene-diagnostics.js';
import {LoadDiagnostics,readDiagnosticMemory} from './load-diagnostics.js';
import {estimateTextureMemory,textureMemoryTotals,createTextureMemoryMeter,compactPerformanceText,releaseRetainedUrlTextureBuffer} from './texture-memory.js';import {setTextureTier,setEditionPngReplacements,MONSTER_2K_TEXTURES} from './texture-replacements.js';import {createActorMaterialFreeze} from './v03/actor-material-freeze.js';import {castsPlayerShadow} from './v03/actor-shadow-casters.js';
import {smithTextureTier} from './v03/smith-texture.js';
import {inspectMapDecodeCache} from './map-decode-cache.js';
import {inspectKtxWorkerPool} from './ktx-worker-supervisor.js';
import {inspectMeshoptWorkerPool} from './meshopt-worker-supervisor.js';
import {inspectMapTerrainCache} from './map-terrain-cache.js';
import {inspectMapNavigationCache} from './map-navigation-cache.js';
import { renderPixelRatio,touchRatioLimit, RenderActivity } from './render-policy.js';
import {setupFrameRateControl,FRAME_RATE_KEY} from './frame-rate-settings.js';
import {enableSplitTextureUpload,splitTextureUploadStats,splitUploadPreference,villageArrivalUpload} from './split-texture-upload.js';
import {animationCompaction,setAnimationCompaction} from './animation-compaction.js';
import {tickGcCanary,gcCanarySnapshot,observerKinds} from './gc-canary.js';
import {createLongTaskLog} from './long-task-log.js';
import {setupRenderScaleControl,renderResolutionSnapshot} from './render-scale-settings.js';
import {setupPlainsViewDistanceControl,applyPlainsViewDistance,applyAdaptiveRange,plainsRenderRange} from './plains-view-distance.js';
import { ScreenProjection } from './screen-projection.js';
import { GameAudio } from './game-audio.js';
import { ActionAudio } from './action-audio.js';
import { GoldLoot, CHAPTER_ONE_COIN_DROPS } from './gold-loot.js';
import { createGoldLootView } from './gold-loot-view.js';
import { createActorContactShadows } from './actor-contact-shadows.js';
import { attachCharacterOutlines,setFarOutlinesEnabled } from './character-outlines.js';
import {setupQualityRestoreSettings,qualityRestoreConfigFor,QUALITY_RESTORE_V03_MOBILE_DEFAULTS} from './quality-restore-settings.js';
import {createThermalGuard} from './v03/thermal-guard.js';
import {runBeforePageReload} from './page-reload-hooks.js';
import {DodgeSprintGesture} from './dodge-sprint-input.js';
// Shared-game text in the 0.3 player's language (identity in Korean / 0.2).
import {t,tr,startLanguage,translateTree} from './v03/i18n.js';
import {trackRenderTargetHealth,inspectSceneRenderTarget,inspectVillageInk,contextHealth} from './render-target-diagnostics.js';
import {createAudioLiveness} from './audio-liveness.js';
import {suspendTextBlip,lendSoundContext,settleTextBlip} from './v03/text-blip.js';
import {figureHeight,lightenCast} from './v03/cast-lighter.js';
import {createHeroNet,heroNetOff,heroNetWanted} from './v03/hero-net.js';
import hudLandscapeV03 from './v03/data/hud-landscape.json' with {type:'json'};
// 0.3 only (its splash defines __moonforestSplash): load the language before the loading card.
if(globalThis.__moonforestSplash)void startLanguage();

globalThis.__moonforestStartup?.entered();
const gameSelection=setupGameSelection(document.getElementById('app'));
if(import.meta.hot)import.meta.hot.dispose(()=>gameSelection.dispose());
setupSettingsPanel();
setupSummonPanel({openButton:!devControlsHidden()});
const elements=new Map();
const $ = selector => {if(!elements.has(selector))elements.set(selector,document.querySelector(selector));return elements.get(selector);};
const text=(selector,value)=>{const node=$(selector);setText(node,tr(value));};
// How long the picture of a start or an arrival waits for the new land (v03/look) at most, in milliseconds. It was 8000: on a first visit, with everything still to be fetched, the title came up with bare trunks on a bare green
// ground (seen by the author, 2026-12-30).
const LAND_WAIT=45000;
const canvas = $('#viewport');
const audio=new GameAudio(),actionAudio=new ActionAudio(audio);
// 0.4: what the menu does not need stays off the line until the first map's files are here (?fast-later=0: everything at once, as before).
// First the sounds and the pictures of the buttons (all hidden behind the loading card), after the menu the loading pictures of the other maps (later-files.js).
const LATER=releaseRoute(location.href).edition==='moonforest-0.4'&&fastOn('later'); // (versionRoute is made further down)
let laterFiles=null,firstFilesIn=!LATER;
if(LATER){audio.holdEffects(true);document.documentElement.dataset.laterArt='';}
// One file into the store, on a line of its own: the scenery that still streams in is not queued behind it.
let laterLine=null;
async function fetchLater(path){
  const base=new URL(`${import.meta.env.BASE_URL}assets/`,location.href);
  laterLine??=new ResourceDownloads((await readMapManifest(new URL('resource-index.json',base))).files,base,{adaptiveCacheKeys:true,verifiedTtlMs:seenFor({gameplayV03:true,edition:versionRoute.edition})});
  await laterLine.prepare([path]);
}
function noteFirstFiles(){if(firstFilesIn)return;firstFilesIn=true;if(!(versionRoute.edition==='moonforest-0.4'&&fastOn('load')&&world?.firstPicture))audio.holdEffects(false);delete document.documentElement.dataset.laterArt;}
// What stands behind the lens at the title (first-picture.js; ?fast-behind=0): its files come as soon as nothing else on the line is waited for, it is built when the menu stands. Not for a visit that goes straight into play or shows a map for a look.
const titleAhead=()=>{
  if(versionRoute.edition!=='moonforest-0.4'||!fastOn('behind')||character!=='warrior-plains'||uiTestEnabled||cinematicAuthoringPreview||cavePreviewOpts.enabled)return false;
  if(v03Save?.intent)return false; // straight into a record (the word in sessionStorage is gone by now: save-slots.js createSaveSession takes it)
  const q=new URLSearchParams(location.search);return !['mode','preview','bench','arrival','elenaReview','dev','villageOverview','villageHorizon'].some(name=>q.has(name));
};
let behindIn=null;
function bringBehind(paths){behindIn=Promise.all(paths.map(path=>laterFiles?.add(path)));for(const path of paths)laterFiles?.hurry(path);}
// What else can wait for the menu asks for this.
let tellMenu=null,menuJob=null;
const menuStands=()=>menuJob??=new Promise(resolve=>{tellMenu=resolve;});
function buildBehind(){const stream=world?.villageStreaming;if(stream?.back)void Promise.resolve(behindIn).then(()=>stream.letGo());}
// The way net round the placed props: nobody searches a way before the menu stands (authored-placement-navigation.js GridsToCome). A little of it in every picture from then on.
async function restOfWays(){for(const ground=world?.ground;;){await new Promise(resolve=>setTimeout(resolve,16));if(!world?.ground||world.ground!==ground)return;if(!(world.destructionNavigation?.base(world.navigation)??world.navigation)?.grids?.some?.(2))return;}}
audio.bindUnlock(document);
const loading = $('#loading');
const loadingView=createLoadingView();
$('#retry-load').addEventListener('click', retryLoading);
// The hit/death test buttons exist only in development on 0.3 (v03/dev-controls.js).
const buttons = ['#run-button', '#attack-button', '#hit-button', '#death-button', '#guard-button', '#dodge-button', '#jump-button'].map($).filter(Boolean);
const validCharacters = ['archer', 'warrior', 'warrior-v2', 'warrior-v3', 'warrior-plains', 'warrior-v4', 'warrior-v5'];
const versionRoute=releaseRoute(location.href),releaseEnabled=versionRoute.enabled;
// The dots of the talks sound in the game's own engine: one stream to the loudspeaker instead of two (text-blip.js; ?fast-dots=0).
if(versionRoute.edition==='moonforest-0.4')lendSoundContext(()=>audio.context);
// Which recording a sound plays (v03/sfx-source.js, one word each): asked for with the first touch, before an effect is fetched.
if(versionRoute.edition==='moonforest-0.4')audio.recordings=()=>import('./v03/sfx-new.js').then(file=>file.recordings());
// Load trace (0.3, v03/load-trace.js): the page's first script defines the mark; other pages have none.
const loadMark=name=>globalThis.__moonforestLoadMark?.(name);
loadMark('main:ready');
const splitUploadOverride=splitUploadPreference(location.search); // before the route rewrites the address
const fullAnimationKeys=/[?&]animkeys=full(?:&|$)/.test(location.search); // comparison switch: keep every exported key
const longTaskLog=versionRoute.edition?createLongTaskLog():null;
const cinematicAuthoringPreview=releaseEnabled&&new URLSearchParams(location.search).get('cinematicPreview')==='1';
const uiRoute=uiTestRoute(versionRoute.url),uiTestEnabled=uiRoute.enabled;
if(uiRoute.url.href!==location.href)history.replaceState(null,'',uiRoute.url);
// 0.3: while a loading card covers the screen, preparation does not wait for frames (boss-preparation.js
// coverPreparation) and a slow frame is not drawn back to back. ?loadfast=0 turns both off.
const loadFast=!!versionRoute.edition&&new URLSearchParams(location.search).get('loadfast')!=='0';
if(versionRoute.edition)loadingView.enableEstimate(); // 0.3: the model stage moves the bar too (phase-share.js)
// 0.3 (user, 2026-11-21): monsters may use the road out of the village, the strip the player walks
// (map-travel.js), instead of stopping at the village circle.
// 0.3: regular monsters load their 2048 level (texture-replacements.js). Deployed-build check 2026-11-23:
// pixel-identical at play distance, max 14/255 with the wolf filling the screen. The 4096 originals are not
// published with 0.3 (scripts/edition-deployment.mjs), so there is no switch back to them.
const useMonster2k=!!versionRoute.edition;
// 0.3: keep the player's outline shells (41k+ verts) and tiny sub-parts out of the shadow pass
// by default (v03/actor-shadow-casters.js). Pass ?actorshadow=full to restore legacy full-mesh casting.
const leanPlayerShadows=!!versionRoute.edition&&new URLSearchParams(location.search).get('actorshadow')!=='full';
if(versionRoute.edition)setEnemyTravelRule({
  // VILLAGE_MAP and not world.mapId: the route grids are built while a map loads, before the world says where it is.
  limit:(position,normal)=>VILLAGE_MAP?villageTravelLimit(position,normal+.5)-.5:normal,
  clamp:(position,previous)=>{if(VILLAGE_MAP)clampVillageExit(position,previous);},
  outside:(point,limit)=>VILLAGE_MAP&&limit>ARENA_RADIUS&&Math.hypot(point.x,point.z)>ARENA_RADIUS&&villageTravelLimit(point,0)===0,
  warmLimits:()=>VILLAGE_MAP?[VILLAGE_EXIT_LIMIT-.5]:[],
});
if(releaseEnabled){document.title=versionRoute.label;document.documentElement.dataset.release=versionRoute.release;}
if(versionRoute.edition)document.documentElement.dataset.edition=versionRoute.edition;if(simplifyEnabled())void simplifierReady();
{const query=new URLSearchParams(location.search);if(import.meta.env.DEV||query.has('dev')||query.has('qa'))document.documentElement.dataset.dev='';}
let character = uiRoute.character;
const cavePreviewOpts=versionRoute.edition?parseCavePreview(location.search):{enabled:false};
if(cavePreviewOpts.enabled)character=cavePreviewOpts.character;
// 0.3 title backdrop stays fixed on the Great Plains wolf showcase (2026-12-09, user):
// reopening the page after playing in another map starts the title on warrior-plains
// unless an explicit load/new slot intent or review/duel/preview/dev route targets another map.
if(versionRoute.edition&&!uiTestEnabled&&!cinematicAuthoringPreview&&!cavePreviewOpts.enabled&&character!=='warrior-plains'){
  const q=new URLSearchParams(location.search);
  let hasIntent=false;
  try{hasIntent=!!window.sessionStorage?.getItem(`${versionRoute.edition}:intent:v1`);}catch{}
  if(!hasIntent&&!q.has('mode')&&!q.has('preview')&&!q.has('bench')&&!q.has('arrival')&&!q.has('elenaReview')&&!q.has('dev')&&!q.has('qa')){
    character='warrior-plains';
    const fixed=new URL(location.href);fixed.searchParams.set('character','warrior-plains');
    if(fixed.href!==location.href)history.replaceState(null,'',fixed);
  }
}
// The starting region's prebuilt layout downloads while the engine starts (createWorld awaits it).
const startupLayouts=prepareFixedLayouts(fixedLayoutsForCharacter(character));startupLayouts.catch(()=>{});
let uiTest=null;
let commercialUi, hudLayout, developerTools, characterMenu, characterMenuOpening=false;
// Explicit review URLs use the same map, camera, rig and input system as play.
let elenaReviewMode=new URLSearchParams(location.search).get('elenaReview');
let elenaReview=null;
const bossSelection=new BossSelection();
const monsterSelection=new MonsterSelection();
if (!validCharacters.includes(character)) character = 'archer';
const isWarrior = () => character !== 'archer';
// isWorldCharacter builds its list on every call; character changes only on a map load, so its answer is kept per value.
let worldCharacterOf=null,worldCharacterIs=false;
const isVillage = () => {if(worldCharacterOf!==character){worldCharacterIs=isWorldCharacter(character);worldCharacterOf=character;}return worldCharacterIs;};
const isV2 = () => character === 'warrior-v2' || isVillage();
const isForest=()=>character==='warrior-v4';
const isPlains=()=>character==='warrior-plains';
const isCave=()=>character==='warrior-v5';
let resumePose=null,travelResume=false;
// 0.3 and later: whoever comes to the village without a place of his own there stands on the road before its gate. A page that was loaded
// anew on the way (a new release while playing, v03/boot.js reloadInto) has lost the road's address: he stood in the middle of the plaza (user 2026-12-28).
const mapSpawn=()=>resumePose??worldSpawn(character,location.search,world?.gameplayV03?MAP_PORTALS['great-plains'].arrival:VILLAGE_SPAWN);
let mapPortal;
let chapterQuests;
// The 0.3 title/prologue must not record quest actions or progress.
const questLive=()=>world?.v03?.blocksProgress?null:chapterQuests;
let mapDeparture;
let mapTransition;
const movementLimit=(position=actor.position)=>world?.mapId==='village'?villageTravelLimit(position,ARENA_RADIUS):ARENA_RADIUS;
const plainsReviewEnabled=(import.meta.env.DEV||import.meta.env.MODE==='plains-review')&&new URLSearchParams(location.search).get('plainsReview')==='1';
const villageHorizon=import.meta.env.DEV&&new URLSearchParams(location.search).get('villageHorizon')==='1';
const villageOverview=import.meta.env.DEV&&!villageHorizon&&new URLSearchParams(location.search).get('villageOverview')==='1';
const villageReviewEnabled=import.meta.env.DEV&&isVillage()&&new URLSearchParams(location.search).get('villageReview')==='1';
const villageForceMobile=villageReviewEnabled&&new URLSearchParams(location.search).get('villageMobile')==='1';
let villageReview;
const treeLens={};
let programs=null,programsBegun=null,loadBegun=false,restAsked=false; // what this place needs of shader programs (program-lists.js); whether the first load has its cover
const PRIME_WAIT_MS=120,PRIME_MS=900,PROGRAM_SLICE_MS=30; // (the texts of a start take the script that long at a time: nothing moves yet, and every pause waits behind the start's long tasks)
let heroShade=null; // her lighter copy for the sun's map (v03/cast-lighter.js)
let heroNet=null; // her shorter lists of triangles while she is small in the picture (v03/hero-net.js)
let heroGearNet=null; // carried sword & shield sub-pixel LOD lists for new Rika (?fast-gearlod=0)
let playerFiles=null; // her own files, on the line before there is a world (startup-resources.js beginPlayerFiles)
let earlyStart=null,cameraBefore=null; // the first load's plan and download, begun before it (startup-resources.js), and the way back to where the camera stood then
let engine, world, actor, controller, animator, container, config, input, reviewFocus, cameraZoom, cameraPitch, cameraPitchControls, cameraFollow;
let ready = false, loadingAsset = false, maxInfluences = 0, statusTime = 0, elapsed = 0;
const lungeState={id:null,done:0,span:0,foe:null,reach:0};
// 0.3 combat target (src/v03/combat-target.js): whether the running strike was aimed by a held direction, and the guard's last state.
let strikeByInput=false,guardFaced=false;
// The map's monster species are ready before the loading cover lifts (capped,
// so a slow network still reaches the game; packs then finish in play).
// The loading cover lifts only after the world has really been drawn: game
// frames run behind it until every visible mesh is ready (capped). Lifting it
// on the first frame showed the bare sky colour for 0.1-0.3 s on every arrival.
const PROGRAM_COVER_MS=9000;
// How the shader programs came (program-queue.js: atOnce is what a seen frame had to wait for), for the records.
const programReport=()=>programs?{programs:{queue:{...programQueueFor(engine)?.stats},list:{...programs.stats}},laterFiles:laterFiles?{...laterFiles.stats}:null}:{};
// (Whoever carries a number for each of his copies is drawn the instanced way though he has none, like the ground: the engine is told, else it asks for a program here that nobody draws with. Seen on a cold graphics chip, 2026-12-30.)
const drawable=mesh=>mesh.isVisible&&mesh.getTotalVertices()>0&&mesh.isEnabled()&&(!mesh._masterMesh||location.search.includes('fast-coverready=0')),activePass=sc=>sc?.activeCamera?.outputRenderTarget?.renderPassId??sc?.activeCamera?.renderPassId??sc?.getEngine?.()?.currentRenderPassId,alreadyDrawn=mesh=>{const pass=activePass(mesh.getScene?.());return mesh.subMeshes?.length>0&&mesh.subMeshes.every(sub=>(sub._getDrawWrapper?.(pass,false)??sub._drawWrapper)?.effect?.isReady?.()===true);},meshUsesInstances=(mesh,sub)=>{const rendering=sub?.getRenderingMesh?.()??mesh,owner=rendering?.sourceMesh??rendering,caps=owner?.getScene?.()?.getEngine?.()?.getCaps?.();if(!caps?.instancedArrays||mesh._internalAbstractMeshDataInfo?._actAsRegularMesh)return false;const batch=owner._getInstancesRenderList?.(sub?._id??0,false);return !!(batch?.hardwareInstancedRendering?.[sub?._id??0]||mesh.isAnInstance||rendering?.hasThinInstances||owner.hasThinInstances||mesh.instances?.length||owner.instances?.length||owner._userInstancedBuffersStorage);};
// Check mesh, submesh materials, shadows and LODs with the exact hardware-instancing flag.
// Babylon 9.31's Mesh.prototype.isReady calls lod.mesh.isReady(hardwareInstancedRendering) (dropping the 2nd arg forceInstanceSupport),
// which compiles non-instanced shaders onto instanced LODs and swaps live drawn effects during loading and post-reveal askRestOfMap().
function drawnReady(mesh,forceInstances=null,seen=null){
 if(!mesh.isReady(false))return false;
 const source=mesh.isAnInstance?(mesh.sourceMesh??mesh):mesh,sc=source.getScene?.();if(!sc||source.isDisposed?.())return true;
 if(seen&&(seen.has(mesh)||seen.has(source)))return true;
 const subs=source.subMeshes;if(!subs?.length)return true;
 const useInst=forceInstances!==null?forceInstances:meshUsesInstances(mesh,subs[0]);
 const eng=sc.getEngine(),savedPass=eng.currentRenderPassId,camPass=activePass(sc);
 try{
  if(camPass!==undefined)eng.currentRenderPassId=camPass;
  source.computeWorldMatrix?.();
  const mat=source.material??sc.defaultMaterial;
  if(mat){
   if(mat._storeEffectOnSubMeshes){
    for(const sub of subs){
     const effMat=sub.getMaterial?.();
     if(effMat&&!(effMat._storeEffectOnSubMeshes?effMat.isReadyForSubMesh(source,sub,useInst):effMat.isReady(source,useInst)))return false;
    }
   }else if(!mat.isReady(source,useInst))return false;
  }
  for(const light of source.lightSources??[]){
   const gens=light.getShadowGenerators?.();if(!gens)continue;
   for(const gen of gens.values()){
    const sm=gen?.getShadowMap?.();if(!sm||(sm.renderList&&sm.renderList.indexOf(source)===-1))continue;
    for(const pid of sm.renderPassIds??[savedPass]){
     eng.currentRenderPassId=pid;
     for(const sub of subs){
      const smMat=sub.getMaterial?.();
      if(!gen.isReady(sub,useInst,smMat?.needAlphaBlendingForMesh?.(source)??false))return false;
     }
    }
   }
  }
  if(camPass!==undefined)eng.currentRenderPassId=camPass;
  const lods=source._internalMeshDataInfo?._LODLevels;
  if(lods?.length){
   const nextSeen=seen??new Set();nextSeen.add(mesh);nextSeen.add(source);
   for(const lod of lods){
    const lm=lod?.mesh;
    if(lm&&lm!==source&&lm!==mesh&&!nextSeen.has(lm)&&!alreadyDrawn(lm)&&!drawnReady(lm,useInst||meshUsesInstances(lm,lm.subMeshes?.[0]),nextSeen))return false;
   }
  }
  return true;
 }finally{eng.currentRenderPassId=savedPass;}
}
// Not ready only because of programs nobody sees before the menu (program-queue.js), in whatever pass, the picture's or a shadow map's: no reason to stay.
const onlyLater=mesh=>{let late=false;for(const sub of (mesh.sourceMesh??mesh).subMeshes??[])for(const wrapper of sub._drawWrappers??[]){const effect=wrapper?.effect;if(!effect||effect.isReady?.())continue;if(!laterProgram(effect))return false;late=true;}return late;};
// What stands behind the title's camera. Until 2026-12-30 the first load asked for its programs one after the other and stayed for each, at the very end (12 of them, and none was drawn with before the menu). Now they are asked for when the menu
// stands, one thing at a time, so that whoever turns round in play finds them built as before. Skip meshes already drawn with a ready effect and preserve instancing on LOD meshes so live visible props never swap shaders.
async function askRestOfMap(){
 const sc=world?.scene,map=world?.mapId,rest=ms=>new Promise(resolve=>setTimeout(resolve,ms));await rest(1200);
 if(world?.scene!==sc||world?.mapId!==map||!sc||sc.isDisposed)return;
 const instancedLods=new Set();
 for(let i=0;i<sc.meshes.length;i++){
  const m=sc.meshes[i];
  if(!m.isDisposed?.()&&meshUsesInstances(m,m.subMeshes?.[0])){
   for(const lod of m._internalMeshDataInfo?._LODLevels??[])if(lod?.mesh)instancedLods.add(lod.mesh);
  }
 }
 for(let i=0,from=performance.now();world?.scene===sc&&world?.mapId===map&&!sc.isDisposed&&i<sc.meshes.length;i++){
  const mesh=sc.meshes[i];try{if(!mesh.isDisposed()&&drawable(mesh)&&!alreadyDrawn(mesh)&&!drawnReady(mesh,instancedLods.has(mesh)?true:null)){await rest(50);from=performance.now();}}catch{/* it says so itself when it is drawn */}
  if(performance.now()-from>3){await rest(16);from=performance.now();}
 }
}
// Behind the cover of the first load: until `job` is through nobody sees a picture, so none is drawn (?loadfast=0: as ever). The start waits for the land with a world that is ready and was drawn all the while, 30 to 60 times a second: in Node, as a phone
// has it, that took 2.8 s of the 3.6 s the script worked there, and the land, which is made by the same thread, came that much later (2026-12-30).
async function withoutPictures(job){const draw=world?.coveredDraw;if(!draw||!job)return job;draw.waits=(draw.waits|0)+1;try{return await job;}finally{draw.waits--;}}
async function settleWorldBehindCover(maxMs=2500,travel=false){
 const sc=world?.scene;if(!sc||sc.isDisposed)return;const start=performance.now();let rendered=0,seen=0,clean=0;
 // 0.3 map travel: keep the arrival picture up (up to 3 s, opt-out via ?arrivaltextures=0)
 // while visible in-budget 2048 scenery textures finish promoting behind the cover instead of
 // bursting 100-255 ms uploads into the first 11 s of play (2026-12-08 iPhone village record).
 const waitTextures=travel&&!!world?.gameplayV03&&new URLSearchParams(location.search).get('arrivaltextures')!=='0';
 const limitMs=waitTextures?Math.min(maxMs,1200):maxMs;
 const minFrames=!travel&&world?.gameplayV03?2:6,minClean=!travel&&world?.gameplayV03?2:3;
 const o=sc.onAfterRenderObservable.add(()=>{rendered++;});
 // Programs the world waits for are part of it (program-queue.js): the engine used to stand still for them here, the cover now stays for them.
 // That time is not the world's: what the next picture asks for has its full wait again.
 let built=0,at=start;const building=()=>(engine?programQueueFor(engine)?.wanted:0)>0&&performance.now()-start<PROGRAM_COVER_MS;
 try{while(performance.now()-start-built<limitMs||building()){
  await new Promise(resolve=>{const t=setTimeout(resolve,60);requestAnimationFrame(()=>{clearTimeout(t);resolve();});});
  if(sc.isDisposed)return;
  // Something in the picture waits for a program: drawing it again and asking every mesh would tell the same, and takes the time the queue needs.
  const now=performance.now(),busy=building();if(busy)built+=now-at;at=now;if(busy){clean=0;seen=rendered;continue;}
  if(rendered===seen){try{sc.render();}catch{return;}}seen=rendered;
  // The first load stays for what is in the title's picture, a journey for all of the map: one may turn round at once.
  const shown=travel||!world?.gameplayV03?null:pictureTest(sc);
  let pending=false;for(const mesh of sc.meshes){if(!drawable(mesh)||shown&&!shown(mesh))continue;if(!withoutWaiting(engine,()=>drawnReady(mesh))&&!onlyLater(mesh)){pending=true;break;}}
  if(!pending&&waitTextures){
   const env=world?.environment;
   if((env?.highTexturePending??0)>0||env?.highTextureArrivalSettling===true)pending=true;
  }
  clean=pending?0:clean+1;if(rendered>=minFrames&&clean>=minClean)break;
 }}finally{sc.onAfterRenderObservable.remove(o);}
 if(engine)await programQueueFor(engine)?.rest();
 // Map travel only (not the first load): still behind the arrival picture.
 if(travel)await warmAdaptiveShadowsBehindCover();
}
async function preloadMapMonsters(){try{const runtime=world?.authoredMonsters??await world?.authoredMonstersTask?.catch?.(()=>null);if(!runtime?.preload)return;let timer;await Promise.race([runtime.active&&runtime.prepareForLoading?runtime.prepareForLoading({deadlineMs:20000}):runtime.preload(),new Promise(resolve=>{timer=setTimeout(resolve,22000);})]);clearTimeout(timer);}catch(error){console.error('[몬스터 준비]',error);}}
let boss, combatResult, swordNode, shieldNode, judgedShield=null, damageNumbers, frameLoop, swordTrail,meleeAim,meleeAimDt=1/60;
const meleeTargetPoint=new Vector3();
// 0.3: a foe between the camera and the hero lifts the camera a little (U06, v03/camera-foe-lift.js).
const foeLift=createFoeLift(),foeLiftFocus=new Vector3();
// 0.3: keep the warrior framed in the lower half of the screen across zoom levels (camera-framing.js).
const lowerFraming=createLowerFraming(),lowerFramingOptions={active:false,snap:false,focusHeight:1.35,headHeight:1.60,bodyScale:1,scene:null,close:0};
function syncLowerFraming(dt,snap=false){
  const cam=world?.camera;if(!cam)return;
  const active=!!(world.gameplayV03&&world.v03?.playing&&!world.v03.blocksGame&&!world.v03.cameraFocus&&!world.v03.story?.sceneActive&&!world.v03.story?.cutActive&&!world.firstPerson?.active&&!elenaReview&&!(isVillage()&&villageOverview)&&!world.toolLease?.active&&actor&&!actor.isDisposed());
  const opts=lowerFramingOptions;
  opts.active=active;opts.snap=snap;opts.scene=world.scene;opts.close=cameraFollow?.close??0;
  if(active){
    // raised: 0 on the ground, 1 in the saddle, between them while the two of chapter 2 get on or off.
    const dims=playerDimensions(actor),raised=world.riding?.raised??0;
    const lift=cameraPitch?upwardFocusLift(cam,cameraPitch.warrior,dims.ratio):0;
    const ground=dims.stableFocusHeight+lift;
    opts.focusHeight=raised?ground+(Math.max(dims.stableFocusHeight,Math.min(2.6*dims.ratio,cam.target.y-actor.position.y))-ground)*raised:ground;
    opts.headHeight=raised?dims.height+(2.45*dims.ratio-dims.height)*raised:dims.height;
    opts.bodyScale=dims.ratio;
  }
  lowerFraming.update(cam,opts,dt);
}
const staminaFeedback=new StaminaFailureFeedback();
const staminaNoticeAnchor=new StaminaNoticeAnchor($('#toast'));
const wolfMaulNotice=setupWolfMaulNotice($('#app'));
let buttonSnapshot=[],nextButtonSnapshot=[],lastDisplayedSpeed=NaN;
let simulateFrame=false,healthSnapshot,bossHealthBars,playerHealthBar,playerHead;
let screenProjection;
let reconcilePlayback=()=>{};
// 0.3, first load of a page: one row a second from the start of loading to the title's world being ready
// (title-probe.js; the title probe takes over there). Extra columns: which screen covers the game, whether
// the logo layer is still up, the drawing size and the frames the covered load held back.
let loadPhaseProbe=null,loadPhaseProbeStarted=false,loadPhaseHeld=0;
// Load trace: where streamed scenery and placed objects spent their time (counts and sums kept by their loaders).
function sceneryLoadStats(){
  const stats=world?.environment,placed=world?.authoredPlacements?.stats;if(!stats&&!placed)return null;
  return {streamSteps:stats?.streamSteps??null,streamLoad:stats?.streamLoad??null,loadedLods:stats?.loadedLods??null,coveredStarts:stats?.geometryCoveredStarts??null,coveredPreparations:coveredMapPreparations(),placedSteps:placed?.tierSteps??null,placedLoads:placed?.sourceLoads??null};
}
function startLoadPhaseProbe(){
  if(loadPhaseProbeStarted||!versionRoute.edition||!globalThis.__moonforestLoadMark||!world?.scene)return;loadPhaseProbeStarted=true;loadPhaseHeld=world.coveredDraw?.held|0;
  loadPhaseProbe=createTitleProbe({scene:world.scene,engine,maxRows:150,note:'One row a second while the first load runs, from load:begin to title:world-ready. Times in ms; work and render are means over all frames of the row, drawn is how many of them drew the scene.',
    extraFields:['screen','logoUp','renderWidth','renderHeight','heldFrames'],
    extra:()=>{const held=world.coveredDraw?.held|0,since=held-loadPhaseHeld;loadPhaseHeld=held;return [document.documentElement.dataset.v03Screen??null,document.getElementById('v03-splash')?1:0,engine.getRenderWidth(),engine.getRenderHeight(),since];}});
}
let contextRecovery;
let frameFailure=null;
function assertFrameHealthy(){
  if(loadingView.moduleFailure)throw loadingView.moduleFailure;
  if(frameLoop?.failed===true||frameFailure)throw new Error('게임 실행 오류: '+(frameFailure?.message??'화면 준비 중 실행이 중단되었습니다.'));
}
const touchDevice=villageForceMobile||matchMedia('(pointer: coarse)').matches;
// 0.3 on PC plays on while another window covers the browser (2026-12-08, user: the game and
// its music stopped). Phones and tablets still pause when the app is put away (heat, battery).
const playsHidden=()=>!!versionRoute.edition&&!touchDevice;
let windowBlurred=typeof document.hasFocus==='function'?!document.hasFocus():false;
const renderActivity=new RenderActivity(touchDevice);
let gpuTier='unknown';
// Touch devices and 0.3 desktops: hold the frame cap by trading shadow frequency,
// actor shadow range and view distance when frames fall behind.
const ADAPTIVE_LEVEL_KEY=touchDevice?'moonforest-adaptive-level-v2':'moonforest-adaptive-level-desktop-v1';
let adaptiveStoredLevel=0;try{adaptiveStoredLevel=Number(globalThis.localStorage?.getItem(ADAPTIVE_LEVEL_KEY))||0;}catch{/* storage optional */}
const adaptivePerMap=new URLSearchParams(location.search).get('guardmap')!=='0';
const adaptivePerformance=new AdaptivePerformance({enabled:!!versionRoute.edition,level:resumeAdaptiveLevel(adaptiveStoredLevel),perMap:adaptivePerMap});
const warmAdaptiveShadows=createAdaptiveShadowWarmup();
// 0.3, map travel: the frame guard's no-shadow programs are made while the arrival picture still covers
// the screen (adaptive-shadow-warmup.js, covered). Bounded: the job's own 1.5 s limit, 2 s here.
async function warmAdaptiveShadowsBehindCover(){
 if(!world?.gameplayV03||!world.scene?.shadowsEnabled||!adaptivePerformance?.enabled)return;
 const release=coverPreparation();let timer;
 try{await Promise.race([Promise.resolve(warmAdaptiveShadows(world,true,{covered:true})),new Promise(resolve=>{timer=setTimeout(resolve,2000);})]);}
 catch{/* optional: the guard still prepares them in play */}
 finally{clearTimeout(timer);release();}
}
function effectivePlainsView(value){const cap=adaptivePerformance.settings.viewCap;return cap?Math.min(value,cap):value;}
function desktopFrameGuardActive(){
  return !touchDevice&&!!versionRoute.edition&&(isConstrainedDesktopGpu(gpuTier,touchDevice)||adaptivePerformance.level>=1);
}
function effectiveQualityRestore(){
  if(desktopFrameGuardActive()&&!qualityRestore.hasSaved)return QUALITY_RESTORE_V03_MOBILE_DEFAULTS;
  return qualityRestore.value;
}
function applyAdaptiveShadows(){
  if(!world)return;
  const guard=adaptivePerformance.settings,lighting=world.lighting;
  const thermal=thermalGuard?.profile??null;
  world.thermalProfile=thermal;
  const guardDetail=guard.detailRange??0,thermalDetail=thermal?.detailCullCap??0;
  world.detailCullRange=guardDetail>0&&thermalDetail>0?Math.min(guardDetail,thermalDetail):(thermalDetail>0?thermalDetail:guardDetail);
  const restore=effectiveQualityRestore();
  setFarOutlinesEnabled(restore.farOutlines);
  if(!lighting)return;
  const baseActorRange=restore.farActorShadows&&!guard.forceActorShadowRange?Infinity:guard.actorShadowRange??32;
  lighting.actorShadowRange=thermal?.actorShadowRange>0?Math.min(baseActorRange,thermal.actorShadowRange):baseActorRange;
  lighting.setAdaptiveShadowFrustum?.(guard.shadowFrustum);
  const tightShadowGuard=world.touchDevice||lighting.lowShadow||adaptivePerformance.level>=1;
  lighting.setShadowLodEnabled?.(world.gameplayV03&&tightShadowGuard);
  if(world.gameplayV03&&world.villageVisibility?.setShadowBudget){
    const frustum=lighting.key?.shadowFrustumSize??lighting.baseShadowFrustum??56;
    // 0.3 shadow budgets: cave walls already carry baked moonlit shading, so cap cave casters
    // tightly around the hero & nearby arches; mobile and low-FPS/constrained PCs cap Lv 0+ at
    // 24 crisp local casters (22 m radius) while healthy discrete PCs (Lv 0) keep 56 / 32 m.
    const baseRange=world.cave?(tightShadowGuard?18:24):(tightShadowGuard?22:32);
    const baseLimit=world.cave?(tightShadowGuard?12:24):(tightShadowGuard?24:56);
    const range=guard.shadowFrustum?Math.min(baseRange,Math.max(16,Math.round(frustum*.46))):baseRange;
    const limit=guard.shadowLimit?Math.min(baseLimit,guard.shadowLimit):baseLimit;
    world.villageVisibility.setShadowBudget({range,limit,majorOnly:guard.shadowMajorOnly===true});
  }
  const map=lighting.shadows?.getShadowMap?.();
  if(map){
    if(thermalResting&&!(boss?.combatCount>0)&&!world.v03?.story?.cutActive)map.refreshRate=4;
    else if(thermal?.shadowRefresh>1)map.refreshRate=thermal.shadowRefresh;
    else map.refreshRate=restore.steadyShadows?1:guard.shadowRefresh??1;
  }
  lighting.setSceneShadows(!!lighting.shadowsActive&&guard.shadows);
}
function applyAdaptivePerformance(){try{globalThis.localStorage?.setItem(ADAPTIVE_LEVEL_KEY,String(adaptivePerformance.level));}catch{/* storage optional */}applyRenderQuality();if(world){applyPlainsViewDistance(world,effectivePlainsView(plainsViewDistanceControl.value));applyAdaptiveRange(world,adaptivePerformance.settings.rangeScale);world.detailCullRange=adaptivePerformance.settings.detailRange??0;}applyAdaptiveShadows();}
let rollDirection={x:0,z:1},breakfallSeen=0;
const strikeSampler=new PlayerStrikeSampler();
// 0.3 jump (v03/jump-pose.js): the lift node's pose layer for the loaded player, and a scratch anchor.
let jumpPose=null,jumpSurfaces=null,footDust=null,playerGaze=null,heroLife=null,createHeroLife=null,heroLifeAsked=false,warriorScabbard=null,backpedalPose=null,lastMoveDistance=0,lastMoveLocalFwd=0,lastMoveLocalRight=0,wasDodgeRoll=false,postRollFaceTime=0,nativeRikaAnimSkipped=false;const jumpBefore=new Vector3();
// render() scratch: positions before a move (read by the constraint calls only) and the run step.
const recoilBefore=new Vector3(),rollBefore=new Vector3(),moveBefore=new Vector3(),moveForward=new Vector3(),moveRight=new Vector3(),moveDirection=new Vector3(),moveStep=new Vector3();
const frameMovement={x:0,y:0,run:false,alive:true,backpedal:false,worldX:0,worldZ:0};const NO_DIRECTION=Object.freeze({x:0,z:0});
// The shadows on the ground of the lowest quality: the story's cast, the companions of chapter 2 and the double in the ring.
function forEachStandingShadow(fn){world?.v03?.story?.forEachCastShadow?.(fn);world?.v03?.party?.forEachShadow?.(fn);const double=world?.villageDoppelganger?.position;if(double)fn(double.x,double.y,double.z,.56,.56,0);}
const backpedalPoseContext={dt:0,active:false,movedDist:0,floorY:0,bodyScale:1,mode:'backpedal',localFwd:0,localRight:0};
const actorShadowState={player:null,playerVisible:true,horse:null,encounters:null,forEachNpc:null,sceneryRecords:null,lighting:null,terrain:null};
// Existing action sounds (no new audio): the push, the roll, the landing; the plunge drop swings.
const jumpEffects={
  onTakeoff(){audio.play('jump',{position:actor.position,volume:.5});},
  onDouble(){audio.play('roll',{position:actor.position,volume:.6});},
  onPlunge(){audio.play('slash_heavy',{position:actor.position});},
  onLand(view,plunged,strength){audio.play('land',{position:actor.position,volume:plunged?1:.3+.35*strength});},
};
let equipment, equipmentStorage;
try { equipmentStorage = localStorage; } catch { /* Private browsing can disable storage. */ }
const v03RawStorage=equipmentStorage;
equipmentStorage=releaseStorage(equipmentStorage,versionRoute.release);
// 0.3 keeps its own preferences; progress lives in a save slot (journeyStorage).
if(versionRoute.edition)equipmentStorage=editionStorage(v03RawStorage,equipmentStorage,versionRoute.edition);
let thermalResting=false;
// How quick the phone itself is, asked every ten seconds, a piece in each of eight pictures (?fast-gauge=0: all in one).
const heatGauge=versionRoute.edition==='moonforest-0.4'&&touchDevice&&fastOn('gauge')?createSpreadCalibration():null;
const thermalGuard=versionRoute.edition
  ?createThermalGuard({gauge:()=>heatGauge?heatGauge.ask():calibrationMs(),touchDevice,storage:equipmentStorage,getCpuPressure:()=>deviceCondition.sample().cpuPressure,onChange:()=>applyAdaptivePerformance()})
  :null;
const buildingTextures=versionRoute.edition
  ?setupBuildingTextureSettings({host:$('.settings-display-options'),storage:equipmentStorage,fixed:'standard'}):null;
if(import.meta.hot)import.meta.hot.dispose(()=>buildingTextures?.dispose());
const movementSpeedSettings=setupMovementSpeedSettings({host:$('#common-speed-settings .settings-section-body'),storage:equipmentStorage,onChange:value=>controller?.setMovementSpeed?.(value)});
const swordTrailSettings=setupSwordTrailSettings({host:$('.settings-display-options'),storage:equipmentStorage,onChange:value=>{swordTrail?.setEnabled(value);renderActivity.wake();frameLoop?.invalidate();}});
setInkScreenFade(!!versionRoute.edition);
if(versionRoute.edition==='moonforest-0.4'){setupInkTone();onInkTone(()=>{renderActivity.wake();frameLoop?.invalidate();});}
const interiorInkSettings=setupInteriorInkSettings({...(versionRoute.edition?{key:'moonforest-interior-ink-v3'}:null),host:$('.settings-display-options'),storage:equipmentStorage,onToggle:setInteriorLinesEnabled,onChange:()=>{renderActivity.wake();frameLoop?.invalidate();}});
const qualityRestore=setupQualityRestoreSettings({...qualityRestoreConfigFor({edition:versionRoute.edition,touchDevice}),host:$('.settings-display-options'),storage:equipmentStorage,onChange:value=>{setFarOutlinesEnabled(value.farOutlines);applyAdaptiveShadows();renderActivity.wake();frameLoop?.invalidate();}});setFarOutlinesEnabled(effectiveQualityRestore().farOutlines);
if(import.meta.hot)import.meta.hot.dispose(()=>swordTrailSettings.dispose());
const weatherSettings=setupWeatherSettings({host:$('.settings-display-options'),storage:equipmentStorage,getWorld:()=>world,allowRain:!!versionRoute.edition,allowSnow:versionRoute.edition==='moonforest-0.4'&&lookOn(),onChange:()=>{renderActivity.wake();frameLoop?.invalidate();}});
const frameRateControl=setupFrameRateControl({select:$('#frame-rate-select'),storage:equipmentStorage,activity:renderActivity,onChange:fps=>{if(engine)engine.maxFPS=fps;}});
if(import.meta.hot)import.meta.hot.dispose(()=>frameRateControl.dispose());
const plainsViewDistanceControl=setupPlainsViewDistanceControl({select:$('#plains-view-distance-select'),storage:equipmentStorage,onChange:value=>{if(world)applyPlainsViewDistance(world,effectivePlainsView(value));renderActivity.wake();frameLoop?.invalidate();}});
if(import.meta.hot)import.meta.hot.dispose(()=>plainsViewDistanceControl.dispose());
const bossPatternPanel=setupBossPatternPanel({storage:equipmentStorage,release:versionRoute.release,onChange:value=>boss?.setAttackSettings(value)});
const characterStylePanel=setupCharacterStylePanel({storage:equipmentStorage,onChange:value=>{if(world)setSceneCharacterStyles(world.scene,value);renderActivity.wake();frameLoop?.invalidate();}});
let travelStorage;
try { travelStorage=sessionStorage; } catch { /* Travel also works without state storage. */ }
const combatTrail = versionRoute.edition && !cinematicAuthoringPreview
  ? createCombatTrail({local: v03RawStorage, session: travelStorage,build:buildChunks})
  : null;
function gameplayTrail() {
  return world?.v03?.playing && !world.toolLease?.active ? combatTrail : null;
}
// ?chapter=2 opens that chapter in a save space of its own (v03/chapter-trial.js).
const v03Trial=versionRoute.edition&&!cavePreviewOpts.enabled?openChapterTrial({raw:v03RawStorage,edition:versionRoute.edition,search:location.search}):null;
if(v03Trial)anewDone(window);
// ?preview=… keeps its record in memory: it used to boot into the first empty slot and leave gold and gear there (2026-12-22).
const v03Save=!versionRoute.edition?null:cavePreviewOpts.enabled?createSaveSession({local:memoryStorage(),session:memoryStorage(),edition:versionRoute.edition+'-preview'})
  :createSaveSession({local:v03RawStorage,session:travelStorage,edition:v03Trial?.edition??versionRoute.edition});
travelStorage=releaseStorage(travelStorage,versionRoute.release,{inherit:false});
let equipmentChoices = readEquipmentChoices(equipmentStorage);
const journeyStorage=uiTestEnabled?uiTestStorage(equipmentStorage):v03Save?v03Save.journey:equipmentStorage;
if(uiTestEnabled)travelStorage=uiTestStorage(travelStorage);
let goldLootView, townServices;
const goldLoot=new GoldLoot({storage:journeyStorage,coinDrops:versionRoute.edition?CHAPTER_ONE_COIN_DROPS:undefined,onPickup:amount=>townServices?.collectGold(amount),onBalance:value=>text('#gold-balance',`${value.toLocaleString()} G`)});
const minimap=new DotMinimap($('#dot-minimap'), {translucent:()=>!!versionRoute.edition&&$('#app').dataset.hudInput==='touch'});
let minimapTravel;
const resumeStore=new MapResumeStore(journeyStorage);
function saveMapPosition(force=false){if(elenaReview||villageReviewEnabled||plainsReviewEnabled||!world||!actor||world.v03?.blocksProgress)return;
  // save() refuses before its 2 s interval without side effects: skip building its arguments every frame.
  const now=performance.now();if(!force&&now<resumeStore.next)return;
  resumeStore.save({character,world,actor,camera:world.firstPerson?.cameraForSave??world.camera,ready:ready&&!loadingAsset&&(!mapTransition?.busy||force),alive:!controller?.dead&&boss?.playerAlive!==false,radius:playerDimensions(actor).moveRadius},now,{force});}
function restoreMapCamera(){if(!resumePose)return;actor.rotation.y=resumePose.yaw;const c=resumePose.camera;if(c){world.camera.alpha=c.alpha;world.camera.beta=Math.max(world.camera.lowerBetaLimit??.01,Math.min(world.camera.upperBetaLimit??3.13,c.beta));world.camera.radius=c.radius;cameraZoom.apply();}syncCameraFocus(0,{snap:true});resumePose=null;}
// 0.3 quest armor (leather, from M04) adds flat defense on top of the shield.
const V03_ARMOR_KEY='moonforest-v03-armor-v1',V03_ARMOR_DEFENSE={leather:2};
// equipmentStats(choices).attackBonus depends only on the sword choice (frozen style tables): kept per choice.
let swordBonusChoice,swordBonus=null;
function equippedSwordBonus(){if(swordBonus===null||swordBonusChoice!==equipmentChoices.sword){swordBonusChoice=equipmentChoices.sword;swordBonus=equipmentStats(equipmentChoices).attackBonus;}return swordBonus;}
function playerDefense(){if(townServices)return townServices.economy.defense;let bonus=0;try{bonus=V03_ARMOR_DEFENSE[journeyStorage?.getItem(V03_ARMOR_KEY)]??0;}catch{/* storage optional */}return equipmentStats(equipmentChoices).defense+bonus;}
function showMinimap(){minimap.setWorld(world).catch(error=>{console.warn('[Minimap]',error);minimap.hide();});}
window.addEventListener('pagehide',()=>saveMapPosition(true));
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveMapPosition(true);});
for (const slot of ['sword', 'shield']) {
  const select = $(`#${slot}-select`);
  for (const style of equipmentStyles(slot)) select.add(new Option(equipmentLabel(slot,style), style.id));
  select.value = equipmentChoices[slot];
  select.addEventListener('change', () => {
    if (!ready || !equipment) return;
    if(townServices&&world?.v03?.playing){select.value=townServices.equippedFinishes[slot];toast('가방에서 가진 장비를 착용하세요.');return;}
    equipmentChoices[slot] = equipment.select(slot, select.value);
    if(boss)boss.combat.defense=playerDefense();
    audio.play('equip');
    saveEquipmentChoices(equipmentStorage, equipmentChoices);
    $('#equipment-status').textContent = `${equipmentLabel(slot,equipmentStyles(slot).find(style => style.id === select.value))} 적용`;
  });
}
let training, projectiles, shotTarget = null, shotActionId = null, hiddenArrowForAction = null, arrowNode, arrowMesh;
const attackSources = new Set();
const attackPointerTypes = new Map();
const shieldInput=new ShieldHoldSources({
  onBegin:()=>{
    if(controller?.setShieldHeld?.(true)===false)return false;
    if(controller?.shieldPending||controller?.guarding){strikeSampler.reset();boss?.playerReaction.cancelRecoil();}
    return true;
  },
  onEnd:()=>{
    const pending=controller?.shieldPending;
    if(controller?.setShieldHeld?.(false)&&pending&&controller.action?.state==='shieldPush'&&!controller.guarding)questLive()?.action('shieldPush');
  },
  onCancel:()=>controller?.cancelShieldInput?.(),
});
let toastTimer;
let qualityMode = 'high';
try { qualityMode = equipmentStorage?.getItem('archer-render-quality') || 'high'; } catch { /* Storage may be unavailable in private browsing. */ }
if (!['high', 'balanced', 'battery'].includes(qualityMode)) qualityMode = 'high';
let renderViewportKey='';
const renderScaleControl=setupRenderScaleControl({host:$('.settings-display-options'),storage:equipmentStorage,touchDevice,onChange:()=>applyRenderQuality()});
if(import.meta.hot)import.meta.hot.dispose(()=>renderScaleControl.dispose());
const renderResolution=()=>renderResolutionSnapshot({engine,canvas,deviceRatio:window.devicePixelRatio,quality:qualityMode,touchDevice,percent:renderScaleControl.value});
const loadDiagnostics=new LoadDiagnostics();
if(versionRoute.edition){
  const stopWatching=loadingView.watchModuleFailures(window,()=>!ready||loadingAsset||mapTransition?.busy,()=>loadDiagnostics.snapshot()?.phase??'engine-initialization');
  if(import.meta.hot)import.meta.hot.dispose(stopWatching);
}
const sceneDiagnostics=new SceneDiagnostics({uploadContext:()=>({map:world?.mapId??null,covered:document.documentElement.dataset.loading!==undefined})});
const mapResourceInspector=createMapResourceInspector({getWorld:()=>world,getLoad:()=>loadDiagnostics.snapshot()});
if(import.meta.hot)import.meta.hot.dispose(()=>mapResourceInspector.dispose());
let playerTextureSelection=null;
// 0.3 has its own 2K/4K row (v03/player-texture-choice.js): the 0.2 PC list stays in 0.2.
const playerTextureSettings=setupPlayerTextureSettings({host:$('.settings-display-options'),storage:equipmentStorage,release:versionRoute.edition?null:versionRoute.release,compressedSize:versionRoute.edition?4096:8192,onApply:async()=>{
  const selectedWorld=world,selectedCharacter=character,position=actor?.position.clone(),rotation=actor?.rotation.clone(),camera=world?.camera;
  const view=camera?{alpha:camera.alpha,beta:camera.beta,radius:camera.radius,target:camera.target.clone()}:null;
  $('#motion-speed-dialog').close();await retryLoading();
  if(ready&&world===selectedWorld&&character===selectedCharacter&&position&&rotation){actor.position.copyFrom(position);actor.rotation.copyFrom(rotation);if(view){camera.setTarget(view.target);camera.alpha=view.alpha;camera.beta=view.beta;camera.radius=view.radius;camera.getViewMatrix(true);}frameLoop?.invalidate();}
}});
const originalTextureRetry=document.createElement('button');originalTextureRetry.type='button';originalTextureRetry.textContent='8K 원본으로 다시 불러오기';originalTextureRetry.hidden=true;
$('#retry-load').after(originalTextureRetry);
originalTextureRetry.addEventListener('click',()=>{originalTextureRetry.hidden=true;playerTextureSettings.restoreOriginal();void retryLoading();});
let effectReviewGeneration=0;
const effectReviewSettings=setupEffectReviewSettings({host:$('.settings-display-options'),release:versionRoute.release,onMode:value=>world?.effectWorld?.setMode(value),onPreview:async value=>{
  if(!world||!ready||loadingAsset||mapTransition?.busy)throw new Error('지역 로딩이 끝난 뒤 사용해 주세요.');
  const selectedWorld=world,generation=world.toolGeneration,ticket=effectReviewGeneration;
  const {createEffectWorld}=await import('./effect-world.js');
  if(selectedWorld!==world||generation!==world.toolGeneration||ticket!==effectReviewGeneration||loadingAsset||!ready)return;
  if(!world.effectWorld){world.effectWorld=createEffectWorld(world.scene);const effectWorld=world.effectWorld;world.scene.onDisposeObservable.addOnce(()=>effectWorld.dispose());}
  await world.effectWorld.warm();if(selectedWorld!==world||generation!==world.toolGeneration||ticket!==effectReviewGeneration||loadingAsset||!ready)return;
  world.effectWorld.setMode(value);const yaw=actor.rotation.y-(config?.forwardYaw??0),point=new Vector3(actor.position.x+Math.sin(yaw)*3,actor.position.y,actor.position.z+Math.cos(yaw)*3);world.terrain.place(point);
  world.effectWorld.burst(point);$('#motion-speed-dialog').close();renderActivity.wake();frameLoop?.invalidate();
}});
if(import.meta.hot)import.meta.hot.dispose(()=>{effectReviewGeneration++;playerTextureSettings.dispose();effectReviewSettings.dispose();});
// Copy only scalar work state so old delay events cannot change as streaming
// and candidate selection advance. No extra scene traversal is needed.
function viewpointSample(){
  return {
    position:actor?[Math.round(actor.position.x*10)/10,Math.round(actor.position.z*10)/10]:null,
    camera:world?[world.camera.alpha,world.camera.beta,world.camera.radius].map(n=>Math.round(n*100)/100):null
  };
}
function ridingAndViewSample(){
  if(!versionRoute.edition)return {};
  return {
    riding:world?.riding?.inspect?.()??null,
    ...world?.pageZoom?.snapshot(),
    orbitZoom:cameraZoom&&world?.camera?.radius>0?cameraZoom.referenceRadius/world.camera.radius:null,
    dialogueOpen:world?.v03?.story?.dialogueOpen??null
  };
}
const mapWorkDiagnostics=()=>({
  ...ridingAndViewSample(),
  renderResolution:renderResolution(),
  playerTextures:playerTextureSelection,
  preparationBudget:world?.scene?frameWorkSnapshot(world.scene):null,
  // Which step of a streamed scenery load takes the main thread, and the browser's own long tasks (0.3 diagnostics).
  ...mapStreamSnapshot(world),longTasks:longTaskLog?.snapshot()??null,
  // true while the loading picture still covers the stage (frames already run behind it to settle the map)
  covered:document.documentElement.dataset.loading!==undefined,
  preparedShaders:engine?inspectPreparedEffects(engine):null,
  reviewEffects:world?.effectWorld?.inspect()??null,
  activeMeshCandidates:world?.environment?.activeMeshCandidates?{...world.environment.activeMeshCandidates}:null,
  geometryWork:world?.environment?{
    completeSkips:world.environment.geometryCompleteSkips??null,
    demandEvaluations:world.environment.demandEvaluations??null,
    demandCacheHits:world.environment.demandCacheHits??null,
    recordsTotal:world.environment.demandRecordsTotal??null,
    recordsChecked:world.environment.demandRecordsChecked??null,
  }:null,
  textureWork:world?.environment?{
    asset:world.environment.highTexturePendingAsset??null,
    stage:world.environment.highTextureStage??null,
    lastPromoteMs:world.environment.highTextureLastPromoteMs??null,
  }:null,
});
// The screen's refreshes a second. The pacer (frame-pace.js, 0.4) knows them; without it a loop of its own counts them.
let framePace=null,touchLag=null;
const PACED=versionRoute.edition==='moonforest-0.4'&&fastOn('pace');
const refreshMeter=PACED?{get hz(){return framePace?.hz??null;}}:createRefreshMeter(window);
// The rate the heat guard holds a hot phone at: 45, never less (thermal-guard.js), and under a finger too. Until 2026-12-30 every movement of a finger took
// the hold off: in the author's record of 12-28 the "30" of then ran at 40 to 60 and the phone never cooled while he played. ?fast-guard=0: as it was.
const HOLD_STEADY=versionRoute.edition==='moonforest-0.4'&&fastOn('guard');
const heldCap=()=>HOLD_STEADY?thermalGuard?.profile.activeFpsCap??null:null;
// In 0.4 the on-screen FPS/memory meter starts OFF (settings-table.md #19); toggle inside Developer settings or ?fps=1.
// 0.3 keeps its existing behavior (?fps=0 hides). Diagnostics sampling stays active regardless of meter visibility.
const compactMeterEnabled = !!versionRoute.edition&&new URLSearchParams(location.search).get('fps')!=='0';
let liveFpsVisible = versionRoute.edition==='moonforest-0.4'?readLiveFps(equipmentStorage,location.search):compactMeterEnabled;
function setLiveFpsVisible(on){
  liveFpsVisible=!!on;
  if(versionRoute.edition==='moonforest-0.4')writeLiveFps(equipmentStorage,liveFpsVisible);
  const el=$('#live-fps');if(!el)return;
  el.hidden=!liveFpsVisible;
  if(liveFpsVisible&&engine){
    const fps=Math.round(engine.getFps());
    text('#live-fps',compactPerformanceText(fps,refreshMeter.hz,sampleTextureMemory(engine)));
  }
}
if(versionRoute.edition&&!liveFpsVisible){const el=$('#live-fps');if(el)el.hidden=true;}
const sampleTextureMemory = createTextureMemoryMeter();
// Once a second while a long recording runs: what the scene holds, a fixed CPU
// reference, the browser refresh rate and the monster cost of the last frame.
let probePlayerBindings=null,probeCount=0;const deviceCondition=createDeviceCondition();
// Which build made a record: the content-hashed names of the game's own chunks
// (main, v03, locale). Read once per record from what the page loaded.
function buildChunks(){try{const names=new Set();for(const entry of performance.getEntriesByType('resource')){const name=entry.name.split('/').pop().split('?')[0];if(/^(main|v03|index|boot)[-.\w]*\.js$/.test(name))names.add(name);}return [...names].slice(0,8);}catch{return null;}}
function recordingProbe(){
  const scene=world?.scene,counts=animator?.bindingCounts,previous=probePlayerBindings,memory=performance.memory,profile=boss?.profile,gpuTextures=compactMeterEnabled ? sampleTextureMemory(engine) : textureMemoryTotals(engine);
  probePlayerBindings=counts?{...counts}:null;
  return {...ridingAndViewSample(),...(compactMeterEnabled?viewpointSample():{}),map:world?.mapId??null,hz:refreshMeter.hz,calibrationMs:calibrationDue(probeCount++)?calibrationMs():null,...deviceCondition.sample(),targetFps:engine?.maxFPS??null,
    meshes:scene?.meshes.length??null,activeMeshes:scene?.getActiveMeshes().length??null,skeletons:scene?.skeletons.length??null,animationGroups:scene?.animationGroups.length??null,animatables:scene?._activeAnimatables?.length??null,
    jsHeapMB:memory?Math.round(memory.usedJSHeapSize/1048576):null,gcFinalized:tickGcCanary().finalized,materials:scene?.materials.length??null,textures:scene?.textures.length??null,disposeObservers:scene?.onDisposeObservable.observers.length??null,foes:boss?.encounters?.filter(foe=>foe.active).length??null,...(versionRoute.edition&&world?.chapterResidents?{camps:world.chapterResidents.inspect?.()??null}:{}),engaged:profile?.engaged??null,nearFoes:profile?.near??null,farFoes:profile?.far??null,maxFoe:profile?.maxKind?`${profile.maxKind}:${profile.maxState}`:null,
    playerClipStarts:counts&&previous?counts.created-previous.created:null,playerClipReuses:counts&&previous?counts.reused-previous.reused:null,
    // Engine-held textures (all maps, retained species included) and the frame guard's level, each second (2026-11-23).
    engineTextures:gpuTextures?.count??null,textureMB:gpuTextures?.megabytes??null,...(compactMeterEnabled?{texturePeakMiB:gpuTextures?.peakMiB??null}:{}),uncompressedTextureMB:gpuTextures?.uncompressedMegabytes??null,retainedTextureSourceMB:gpuTextures?.retainedSourceMegabytes??null,adaptiveLevel:adaptivePerformance.level,frozenActorMaterials:world?.actorMaterialFreeze?world.actorMaterialFreeze.frozenNow:null,materialThaws:world?.actorMaterialFreeze?world.actorMaterialFreeze.thaws:null,
    // Whether the loading picture still covers the stage at this second: frames behind it are counted too (2026-11-23).
    covered:document.documentElement.dataset.loading!==undefined,
    // From the finger to the picture, the touches of this second (touch-lag.js).
    ...(typeof touchLag==='object'&&touchLag?{touch:touchLag.take()}:{})};
}
const shaderBirths=createShaderBirthWatch(()=>engine,undefined,()=>world?.scene);
const meleeMissWatch=new MeleeMissWatch();
const frameDiagnostics=createFrameDiagnostics({autoRecord:!!versionRoute.edition&&versionRoute.url.searchParams.get('perf')==='record',probe:recordingProbe,cameraYaw:()=>world?.camera?.alpha,storage:equipmentStorage,loads:loadDiagnostics,
  contentRuntime:()=>inspectContentRuntimeBudget({world,battle:boss,audio,playerTextureProfile:playerTextureSelection,decodeCache:inspectMapDecodeCache(engine)}),
  onEnabled:enabled=>{sceneDiagnostics.setEnabled(enabled,world?.scene);if(!enabled)meleeMissWatch.reset();},
  onDrawCpuEnabled:enabled=>sceneDiagnostics.setDrawCpuEnabled(enabled),
  onContinuousDraw:enabled=>sceneDiagnostics.setContinuous(enabled),
  onCollecting:active=>{sceneDiagnostics.setActive(active);if(!active)shaderBirths.pause();},
  onMapChanged:()=>{sceneDiagnostics.resetGpu('map');meleeMissWatch.flush();},
  onReset:()=>{shaderBirths.pause();sceneDiagnostics.resetGpu('reset');meleeMissWatch.reset();},
  renderMetrics:()=>sceneDiagnostics.sample(),
  zoom:()=>cameraZoom?.snapshot()??null,
  memory:()=>readDiagnosticMemory(performance,{textureSample:compactMeterEnabled?sampleTextureMemory(engine):null,highTextureBytes:world?.environment?.highTextureBytes,highTextureBudget:world?.environment?.highTextureBudget,textures:world?.scene.textures.length,meshes:world?.scene.meshes.length,geometries:world?.scene.geometries.length}),
  metadata:()=>({...programReport(),...mapWorkDiagnostics(),gpuTier,desktopFrameGuardActive:desktopFrameGuardActive(),shadowLodActive:world?.lighting?.shadowLodEnabled===true,adaptive:adaptivePerformance.inspect(),thermal:thermalGuard?.inspect?.()??null,nextMapPrefetch:world?.nextMapPrefetch?.inspect()??null,actorSourceCache:world?.scene?inspectActorSourceCache(world.scene):null,fixedLayouts:structuredClone(fixedLayoutStats),resourceDownloadVisits:recentResourceDownloadStats(),manifestReads:{...manifestReadStats},speeds:{...movementSpeedSettings.value,attack:attackSpeed},splitUpload:splitTextureUploadStats(world?.scene?.getEngine?.()),animationCompaction:{...animationCompaction,ms:Math.round(animationCompaction.ms)},previousRun:world?.v03?.previousRun??null,...world?.v03?.recordMetadata?.(),...(combatTrail?{previousCombat:combatTrail.previous,currentCombat:combatTrail.current}:{}),meleeMisses:meleeMissWatch.snapshot(),textureMemory:estimateTextureMemory(world?.scene?.getEngine?.()),...(versionRoute.edition?{renderTarget:inspectSceneRenderTarget(world?.scene?.getEngine?.(),world?.scene?.activeCamera),villageInk:inspectVillageInk(world)}:{}),gcCanary:gcCanarySnapshot(world?.scene?.getEngine?.()),sceneResources:world?.scene?{meshes:world.scene.meshes?.length??null,skeletons:world.scene.skeletons?.length??null,animationGroups:world.scene.animationGroups?.length??null,sdkActiveAnimatablesIncludingPaused:world.scene._activeAnimatables?.length??null,materials:world.scene.materials?.length??null,textures:world.scene.textures?.length??null,geometries:world.scene.geometries?.length??null,transformNodes:world.scene.transformNodes?.length??null,disposeObserverKinds:observerKinds(world.scene.onDisposeObservable),sceneObservers:{beforeRender:world.scene.onBeforeRenderObservable?.observers?.length??null,afterRender:world.scene.onAfterRenderObservable?.observers?.length??null,dispose:world.scene.onDisposeObservable?.observers?.length??null}}:null,summonPreparation:boss?.lastSummon??null,animationBindings:{player:animator?.inspectBindingCache?.()??null,enemies:(boss?.encounters??[]).map(enemy=>({kind:enemy.kind,active:enemy.active,state:enemy.brain?.state??null,bindings:enemy.animator?.inspectBindingCache?.()??null}))},playerResources:{hp:boss?.playerHp??null,maxHp:boss?.playerMaxHp??null,stamina:controller?.stamina??null,maxStamina:controller?.maxStamina??null},plainsViewDistance:world?{selected:plainsViewDistanceControl.value,applied:world.mapId==='great-plains',range:plainsRenderRange(world)}:null,questProps:chapterQuests?.propDiagnostics?.()??null,playerSize:actor?playerDimensions(actor):null,mapTransition:mapTransition?.inspect?.()??null,viewportResize:world?.viewportResize?.snapshot?.()??null,goldLootPreparation:goldLootView?.inspect?.()??null,lastFrameError:frameFailure,playback:{ready,loading:loadingAsset,running:frameLoop?.running,failed:!!(frameLoop?.failed||frameLoop?.loadingFailed),frames:frameLoop?.frames},character,quality:qualityMode,touchDevice,userAgent:navigator.userAgent,bundle:document.querySelector('script[type="module"][src]')?.getAttribute('src'),build:buildChunks(),renderSize:engine?[engine.getRenderWidth(),engine.getRenderHeight()]:null,mapDecodeCache:inspectMapDecodeCache(engine),ktxWorker:inspectKtxWorkerPool(),meshoptWorker:inspectMeshoptWorkerPool(),skyLoad:world?.sky?.lastLoad??null,screenReady:world?.scene?.metadata?.screenReady??null,mapTerrainCache:inspectMapTerrainCache(engine),mapNavigationCache:inspectMapNavigationCache(engine),caveMaterials:world?.caveAtmosphere?.inspect()??null,cameraGuard:world?.caveCamera?.inspect()??null,resourceDownloads:world?.resourceDownloadStats??null,textureStreaming:world?.environment?Object.fromEntries(Object.entries(world.environment).filter(([key])=>key.startsWith('highTexture'))):null}),
  context:()=>({...mapWorkDiagnostics(),activity:[combatResult?.moving?'이동':null,input?.cameraPointers.size?'회전/시점 조작':null,world?.environment?.geometryPending?'모델 준비':null,world?.environment?.highTexturePending?'텍스처 준비':null].filter(Boolean).join(' · ')||'플레이',
    ...viewpointSample(),
    cameraZoom:cameraZoom?.snapshot()??null,
    viewportResize:world?.viewportResize?.snapshot?.()??null,cameraFollow:cameraFollow?.snapshot()??null,cameraGuard:world?.caveCamera?.inspect()??null,
    geometryPending:world?.environment?.geometryPending??0,texturePending:world?.environment?.highTexturePending??0,
    recentShaderEffects:shaderBirths.recentEffects(),
    character,slowFoe:boss?.profile?.maxMs>=8?{kind:boss.profile.maxKind,from:boss.profile.maxFrom,state:boss.profile.maxState,ms:Math.round(boss.profile.maxMs),navMs:Math.round(boss.profile.maxNavMs??0),animatablesAdded:boss.profile.maxAnimatables??0,woke:boss.profile.maxWoke===true,far:boss.profile.maxFar===true,modeFrom:boss.profile.maxModeFrom??'',mode:boss.profile.maxMode??''}:null,bosses:boss?.encounters.filter(b=>b.active&&!b.corpseGone).map(b=>({kind:b.kind,phase:b.phase??null,state:b.brain?.state,hp:b.brain?.hp}))??[],
    renderSize:engine?[engine.getRenderWidth(),engine.getRenderHeight()]:null,targetFps:engine?.maxFPS??null})});
loadingView.setDiagnostics(()=>frameDiagnostics.snapshot());
const attackSpeedStorageKey=()=>isV2()?'warrior-v2-attack-speed-base-1.8':'archer-attack-speed';
function readAttackSpeed(){
  try{return normalizeAttackSpeed(Number(equipmentStorage?.getItem(attackSpeedStorageKey())??1));}
  catch{return 1;}
}
let attackSpeed=readAttackSpeed();
function applyAttackSpeed(value) {
  attackSpeed = normalizeAttackSpeed(value);
  controller?.setAttackSpeed(attackSpeed);
  $('#attack-speed').value = String(attackSpeed);
  $('#attack-speed-value').textContent = `${attackSpeed.toFixed(1)}×`;
  $('#attack-speed').setAttribute('aria-valuetext', `${attackSpeed.toFixed(1)}배`);
}
applyAttackSpeed(attackSpeed);
const motionSpeedControls=setupMotionSpeedControls({storage:equipmentStorage,getController:()=>isV2()?controller:null,beforeOpen:()=>{cancelAttackInput();input?.reset();}});
const preCombatPose={valid:false,mapId:null,x:0,y:0,z:0,yaw:0,timer:0};
const deathScreen=setupDeathScreen({beforeOpen:()=>{staminaNoticeAnchor.reset();staminaFeedback.reset(controller);applyPlayerFlash(container?.meshes,boss?.playerReaction,staminaFeedback);cancelAttackInput();input?.reset();audio.stopAll();audio.play('death');},onRestart:()=>{if(world.v03?.restartAfterDeath?.()){audio.setEnvironment(character);world.storyboardEvents?.emit('restart');return;}if(resetBeforeCombat()){world.storyboardEvents?.emit('restart');return;}world.authoredMonsters?.leaveMap();resetBeforeBoss();world.storyboardEvents?.emit('restart');}});

function resizeScreenProjection(){
  if(!screenProjection)return;
  screenProjection.resize(canvas.clientWidth,canvas.clientHeight);
  staminaNoticeAnchor.setOffset(canvas.offsetLeft,canvas.offsetTop);
  // CSS env() resolves the phone's notch insets here, once per viewport change.
  // Damage/HUD layout consumes these numbers without frame-by-frame DOM reads.
  const style=getComputedStyle($('#app'));
  screenProjection.safeInsets=Object.fromEntries(['top','right','bottom','left'].map(side=>[side,Math.max(0,parseFloat(style.getPropertyValue(`--safe-inset-${side}`))||0)]));
}

const STAMINA_NOTICE_SHOWN=Object.freeze({visible:true}),STAMINA_NOTICE_HIDDEN=Object.freeze({visible:false});
function updateStaminaNotice(){staminaNoticeAnchor.update(screenProjection,actor,ready&&!loadingAsset&&!mapTransition?.busy&&isV2()&&!controller?.dead&&boss?.playerHp>0?STAMINA_NOTICE_SHOWN:STAMINA_NOTICE_HIDDEN);}

// Phones draw below the screen's own pixel density and the browser stretches
// the picture: a light sharpen pass (last in the chain, after the NPC ink)
// keeps outlines and edges crisp. It carries the MSAA when it is the first
// pass, so antialiasing is unchanged. Desktops at native density skip it.
let phoneSharpen=null,phoneSharpenCamera=null,coveredFrames=0,unseenDt=0;
const lookSample={target:1000/60,spent:-1,active:false};
function syncPhoneSharpen(){
  const camera=world?.camera;if(!engine||!camera||camera.isDisposed?.())return;
  // The last pass of the new look sharpens and smooths in one (v03/look/sky-final.js).
  if(world.look?.final){const nav=globalThis.navigator,ios=!!nav&&(/iPad|iPhone|iPod/.test(nav.userAgent??'')||(nav.platform==='MacIntel'&&nav.maxTouchPoints>1));world.look.samples=Math.min(ios?2:4,adaptivePerformance.settings.msaaSamples??4);return;}
  // 0.3 mobile skips the offscreen MSAA sharpen post-process by default (?sharpen=1 opts in):
  // avoiding the extra 2x/4x MSAA FBO resolve saves mobile tile-GPU bandwidth & VRAM and
  // re-enables hardware VillageOcclusion queries behind village buildings and walls.
  const native=globalThis.devicePixelRatio||1,css=Math.max(1,canvas.clientWidth||1),render=engine.getRenderWidth()/css,forced=new URLSearchParams(location.search).get('sharpen'),want=forced==='1'?true:forced==='0'?false:(!world?.gameplayV03&&touchDevice&&render<native*.95);
  if(phoneSharpen&&(!want||phoneSharpenCamera!==camera)){try{phoneSharpen.dispose(phoneSharpenCamera);}catch{}phoneSharpen=null;phoneSharpenCamera=null;if(world)world.phoneSharpen=null;}
  if(!want)return;
  const nav=globalThis.navigator,iosDevice=!!nav&&(/iPad|iPhone|iPod/.test(nav.userAgent??'')||(nav.platform==='MacIntel'&&nav.maxTouchPoints>1));
  const targetSamples=Math.min(iosDevice?2:4,adaptivePerformance.settings.msaaSamples??4,engine.getCaps().maxMSAASamples||1);
  if(phoneSharpen){if(phoneSharpen.samples!==targetSamples)phoneSharpen.samples=targetSamples;if(world)world.phoneSharpen=phoneSharpen;return;}
  try{phoneSharpen=new SharpenPostProcess('phone-sharpen',1,camera,undefined,engine);phoneSharpen.edgeAmount=.32;phoneSharpen.colorAmount=1;phoneSharpen.samples=targetSamples;phoneSharpenCamera=camera;if(world)world.phoneSharpen=phoneSharpen;}
  catch(error){console.warn('[render] sharpen unavailable',error);phoneSharpen=null;phoneSharpenCamera=null;if(world)world.phoneSharpen=null;}
}
// A phone draws the game at one and a half times its CSS pixels, half of what its screen has: right for running, but a face that fills a
// third of the picture was stretched to twice its size (user 2026-12-25: "npc 클로즈업 퀄리티 너무 낮고"). While the camera stands before somebody
// the picture has NEAR_RATIO; the change falls on the cut to the shot. Not on a phone that has slowed or is hot. Off with ?nearpicture=0.
const NEAR_RATIO=2.25,nearAllowed=touchDevice&&versionRoute.edition&&!/[?&]nearpicture=0(?:&|$)/.test(location.search);let nearPicture=false,nearHold=0;
function syncNearPicture(dt){
  if(!nearAllowed)return;
  const thermal=thermalGuard?.profile,want=ready&&!!world?.v03?.story?.nearPicture&&qualityMode!=='battery'&&adaptivePerformance.level<=3&&!(thermal?.stage>=2);
  nearHold=want?.7:Math.max(0,nearHold-dt);const on=nearHold>0;if(on===nearPicture)return;nearPicture=on;applyRenderQuality();
}
function applyRenderQuality() {
  if (!engine) return;
  const scaleOpts=versionRoute.edition?{gpuTier,adaptiveLevel:adaptivePerformance.level}:null;
  let ratio = renderPixelRatio(window.devicePixelRatio, qualityMode, touchDevice,renderScaleControl.value,scaleOpts)*adaptivePerformance.settings.scale;
  const thermal=thermalGuard?.profile??null;
  if(touchDevice&&thermal){
    const floor=thermal.label==='cool-lock'||renderScaleControl.value<100?.75:renderPixelRatio(window.devicePixelRatio,qualityMode,touchDevice,100,scaleOpts);
    ratio=Math.max(floor,Math.min(touchRatioLimit(thermal,renderScaleControl.value),ratio*thermal.renderScaleMul));
  }
  if(nearPicture)ratio=Math.max(ratio,Math.min(window.devicePixelRatio||1,NEAR_RATIO));
  const viewportKey=`${canvas.clientWidth}:${canvas.clientHeight}:${ratio}`;
  const renderW=engine.getRenderWidth?.(),renderH=engine.getRenderHeight?.();
  const sizeMismatch=Number.isFinite(renderW)&&Number.isFinite(renderH)&&canvas.clientWidth>0&&canvas.clientHeight>0&&(Math.abs(renderW-Math.round(canvas.clientWidth*ratio))>2||Math.abs(renderH-Math.round(canvas.clientHeight*ratio))>2);
  // Babylon divides CSS dimensions by this value. HiDPI requires its reciprocal.
  // setHardwareScalingLevel already resizes. Map arrival reapplies lighting,
  // but an unchanged canvas/scale must not reallocate its backing buffer.
  if(viewportKey!==renderViewportKey||sizeMismatch){
    if(engine.getHardwareScalingLevel()!==1/ratio)engine.setHardwareScalingLevel(1/ratio);
    else engine.resize();
    renderViewportKey=viewportKey;
  }
  resizeScreenProjection();
  renderActivity.wake();
  engine.maxFPS=renderActivity.limit({quality:qualityMode,thermalRest:!!thermal?.idleRest,restFps:thermal?.idleFpsCap??60,activeCap:thermal?.activeFpsCap??null});
  world?.lighting.setQuality(qualityMode);applyAdaptiveShadows();syncPhoneSharpen();world?.look?.power(qualityMode,thermal?.stage??0);
  $('#quality-select').value = qualityMode;
  if(!document.hidden)frameLoop?.invalidate();
}

function toast(message, {stamina=false}={}) {
  staminaNoticeAnchor?.reset();
  $('#toast').classList.toggle('stamina-notice',stamina);
  $('#toast').textContent = tr(message); $('#toast').hidden = false;
  if(stamina)staminaNoticeAnchor?.show();
  // During a talk it is not on the picture (v03.css); a notice that nobody could read stands again when the talk is over
  // (2026-12-25: "말을 얻었습니다" lay across the chief's chest while he spoke).
  let unread=false;const done=()=>{
    const seen=document.documentElement?.dataset;if(seen&&(seen.v03Talk!==undefined||seen.v03Window!==undefined||seen.v04Stage!==undefined||seen.v03Cinema!==undefined)){unread=true;toastTimer=setTimeout(done,300);return;}
    if(unread){unread=false;toastTimer=setTimeout(done,3000);return;}
    staminaNoticeAnchor?.reset();$('#toast').hidden = true;
  };
  clearTimeout(toastTimer); toastTimer = setTimeout(done, 4000);
}
function updateSummonControls(encounter=boss) {
  const selection=bossSelection.current(),disabled=!ready||!isV2()||!!encounter?.loading;
  $('#boss-kind').value=selection.kind;
  $('#boss-kind').disabled=disabled;
  $('#boss-count').value=String(selection.count);
  $('#boss-count').disabled=disabled;
  $('#summon-boss').disabled=disabled;
  if($('#open-summon')){$('#open-summon').disabled=disabled;$('#open-summon').hidden=!isV2();}
  text('#boss-selection-help',bossSelectionHelp(selection));
  const present=encounter?.encounters.some(enemy=>(enemy.summonKind??enemy.kind)===(selection.phase?'elena':selection.kind)&&(!selection.phase||enemy.phase===selection.phase));
  text('#summon-boss',encounter?.loading?'불러오는 중…':present?'보스 다시 소환':'보스 소환');
  if($('#monster-kind'))updateMonsterSummonControls(encounter,disabled);
}
function updateMonsterSummonControls(encounter=boss,disabled=!ready||!isV2()||!!encounter?.loading){
  const selection=monsterSelection.current(),present=encounter?.encounters.some(enemy=>(enemy.summonKind??enemy.kind)===selection.kind);
  $('#monster-kind').value=selection.kind;$('#monster-kind').disabled=disabled;
  $('#goblin-count').value=String(selection.count);$('#goblin-count').disabled=disabled;$('#summon-goblin').disabled=disabled;
  text('#summon-goblin',encounter?.loading?'불러오는 중…':MONSTER_NAMES[selection.kind]+(present?' 다시 소환':' 소환'));
  text('#monster-selection-help',monsterSelectionHelp(selection));
}

function leaveElenaReview() {
  elenaReviewMode=null;
  if(!elenaReview)return;
  elenaReview.reviewMode=false;
  elenaReview.reviewMovement={x:0,z:0,run:false};
  elenaReview=null;
  text('#attack-label','검 공격');
  text('#attack-hint','짧게 일반 · 길게 심판 · J');
  $('#attack-button').title='짧게 누르면 일반 공격 · 0.45초 길게 누르면 심판의 검';
}

const hudRasterState={guarding:false,blocked:false}; // reused: update() reads it at once
function updateButtons() {
  const hudRaster=world?.hudRaster;if(hudRaster){hudRasterState.guarding=!!controller?.guarding;hudRasterState.blocked=!ready||loadingAsset||!!mapTransition?.busy||!!frameLoop?.failed;hudRaster.update(hudRasterState);}
  wolfMaulNotice.update(boss?.playerAlive?boss.grab:null);
  const dead = controller?.dead || false;
  const rejected=controller?.staminaRejectSerial??0, liveTown=world?.v03?.playing?townServices:null;
  const potionCount=liveTown?liveTown.remaining:boss?.potions.remaining??3,canDrink=liveTown?liveTown.canDrink():boss?.canUsePotion;
  townServices?.updatePotionHud(!!liveTown,ready&&!dead&&!boss?.loading&&!!boss?.playerAlive&&!input?.suspended&&!controller?.captured&&!controller?.groggy&&allowed('potion'));
  if(staminaFeedback.observe(controller)){if(world?.v03?.playing&&world.v03.story?.guide)world.v03.story.guide(t('guide.stamina'));else toast('스테미나가 부족합니다.',{stamina:true});audio.play('ui_error');applyPlayerFlash(container?.meshes,boss?.playerReaction,staminaFeedback);}
  const current=nextButtonSnapshot;
  current[0]=character;
  current[1]=ready;
  current[2]=dead;
  current[3]=controller?.captured;
  current[4]=controller?.groggy;
  current[5]=controller?.runToggled;
  current[6]=controller?.guardToggled;
  current[7]=controller?.shieldHeld;
  current[8]=controller?.guarding;
  current[9]=boss?.active;
  current[10]=boss?.playerAlive;
  current[11]=boss?.loading;
  current[12]=canDrink;
  current[13]=boss?.canEscapeGrab;
  current[14]=potionCount;
  current[15]=!!liveTown;
  current[16]=boss?.potions.pulsesLeft;
  current[17]=rejected;
  current[18]=noShieldArm();
  current[19]=!!world?.v03?.chainEquipped;
  current[20]=!!world?.riding?.active;
  let i=0;
  while(i<current.length&&current[i]===buttonSnapshot[i])i++;
  if(i===current.length&&current.length===buttonSnapshot.length)return;
  nextButtonSnapshot=buttonSnapshot;buttonSnapshot=current;
  $('#run-button').setAttribute('aria-pressed', String(controller?.runToggled || false));
  if($('#death-button')){
  $('#death-label').textContent = dead ? '부활' : '사망';
  $('#death-key').textContent = dead ? 'R' : 'K';
  $('#death-button').classList.toggle('dead', dead);
  }
  if(!world?.riding?.active)$('#guard-button').setAttribute('aria-pressed',String(isV2()?!!controller?.guarding:!!controller?.guardToggled));
  if(world?.gameplayV03&&isV2()){
    const noOffhand=noShieldArm()&&!world.v03?.chainEquipped&&!world.riding?.active;
    $('#guard-button').hidden=noOffhand;
  }
  for (const button of buttons) button.disabled = !ready || controller?.captured || controller?.groggy || (dead && button.id !== 'death-button') || (boss?.active && !boss.playerAlive);
  if(ready&&isV2()&&!dead&&boss?.canEscapeGrab){
    if(world?.gameplayV03){$('#attack-button').disabled=false;$('#jump-button').disabled=false;}
    else $('#dodge-button').disabled=false;
  }
  updateSummonControls();
  $('#summon-goblin').disabled=$('#goblin-count').disabled=$('#summon-boss').disabled;
  $('#boss-controls').hidden = !isV2();
  $('#potion-button').hidden=!isV2();
  if(!liveTown){
    $('#potion-button').disabled=!ready||!canDrink||controller?.captured||controller?.groggy;
    $('#potion-count').textContent=String(potionCount);
    $('#potion-button').setAttribute('aria-label',`회복 물약, 남은 횟수 ${boss?.potions.remaining??3}회${boss?.potions.active?', 회복 중':''}`);
  }
  $('#potion-status').textContent=boss?.potions.active?`회복 ${4-boss.potions.pulsesLeft}/4`:'1';
  $('#potion-button').classList.toggle('healing',!!boss?.potions.active);
}
// 0.3 tutorial gate: a step can allow only some actions (move, camera,
// attack, dodge, guard, potion). Always true outside the tutorial and in 0.2.
// Movement while the tutorial locks it: a zero intent (render uses frameMovement in its place before adding fields).
const NO_MOVEMENT=Object.freeze({x:0,y:0,run:false});
const allowed=kind=>(kind==='camera'||!world?.riding?.locksRider)&&world?.v03?.allows?.(kind)!==false;
// No shield to raise: none is worn, or Joachim fights (chapter 2: both hands on the sword, whatever lies in his shield slot).
function noShieldArm(){return world?.v03?.party?.on===true||!!townServices?.shieldSlotEmpty;}
const actions = {
  move() { if(ready&&isV2())controller.requestMovement(); },
  guard() {
    if(!ready||!allowed('guard')||(boss?.active&&!boss.playerAlive))return;
    if(world?.riding?.active){world.riding.dismount();return;}
    // 0.3 Chain of Light worn in the shield slot: the button throws it (no guard, no push).
    if(world?.v03?.chainEquipped){world.v03.castChain();updateButtons();return;}
    if(world?.gameplayV03&&noShieldArm())return;
    if(isV2())startDefense('shieldPush');else controller.toggleGuard?.();
    updateButtons();
  },
  setShieldHeld(held,source='keyboard',pointerType){
    if(world?.v03?.party?.casting&&!world.riding?.active){world.v03.party.skillHeld(held);return held;}
    if(!isV2()){if(held)actions.guard();return false;}
    if(held&&(!ready||!allowed('guard')||controller.dead||controller.captured||controller.groggy||boss?.playerHp<=0))return false;
    if(held&&world?.riding?.active){world.riding.dismount();return true;}
    // The Chain of Light: the press is held (a tap throws on release, a hold aims with a crosshair);
    // a guard already held when it went on still gets its release.
    if(world?.v03?.chainEquipped&&!shieldInput.sources.size)return held?world.v03.chainPress(source)===true:(world.v03.chainRelease(source),false);
    // Without a shield there is nothing under F: the sword's own button guards (user 2026-12-28).
    if(held&&world?.gameplayV03&&noShieldArm())return false;
    return shieldInput.setHeld(source,held,pointerType);
  },
  cancelShieldInput(source){world?.v03?.chainCancel?.(source);return shieldInput.cancel(source);},
  // The finger holding the shield button moved: while the chain aims it turns the camera like a drag.
  shieldDrag(dx,dy,source){if(world?.v03?.chainDrag?.(dx,dy,source))input?.drag(dx,dy,false);},
  isHudShieldHeld(pointerType){return shieldInput.hasTouchHud(pointerType);},
  dodge() {
    if(!ready||!isV2()||!allowed('dodge')||(boss?.active&&!boss.playerAlive))return;
    if(world?.riding?.active)return; // mounted: the held press is the horse's run (setDodgeHeld)
    startDefense('dodge');
  },
  setDodgeHeld(held,source='keyboard',pointerType){
    if(!held){world?.riding?.setRunHeld?.(false);return input?.dodgeSprintGesture?.end(source);}
    if(!ready||!isV2()||!allowed('dodge')||controller.dead||boss.playerHp<=0||controller.groggy)return false;
    if(controller.captured){if(!world.gameplayV03)actions.dodge();return false;}
    if(world?.riding?.active){world.riding.setRunHeld(true);return true;}
    // In 0.3 Swordsmanship Mode during a blade Bind/Clash, pressing Shift escapes IMMEDIATELY (0ms) with a Dodge Roll!
    if(world?.v03Longsword?.eligible&&world.v03Longsword.isInClashOrBind){
      actions.dodge();
      return false;
    }
    return input?.dodgeSprintGesture?.begin(source,{pointerType});
  },
  cancelDodgeInput(source){world?.riding?.setRunHeld?.(false);return input?.dodgeSprintGesture?.cancel(source);},
  // 0.3: Space jumps, Shift is the dodge/sprint press (input.js). 0.2 keeps Space for the dodge.
  jumpKeys(){return !!controller?.jump;},
  jump(){
    if(!ready||!isV2()||!controller?.jump||(boss?.active&&!boss.playerAlive)||boss?.playerHp<=0)return false;
    if(world?.riding?.active||elenaReview||world.v03?.blocksGame||world.v03?.story?.dialogueOpen||world.v03?.story?.sceneActive)return false;
    if(consumeGrabPress())return true;
    if(!allowed('jump'))return false;
    const direction=dodgeDirection(world.v03?.pilotMovement??input.value(),world.camera.alpha,actor.rotation.y);
    return controller.requestJump(direction);
  },
  isHudDodgeHeld(pointerType){return input?.dodgeSprintGesture?.hasTouchHud(pointerType)??false;},
  potionSlotsEnabled(){return !!world?.v03?.playing&&!!townServices;},
  potion(slot) {
    if(!ready||!isV2()||!allowed('potion')||controller.dead||controller.captured||controller.groggy)return;
    const carried=versionRoute.edition;
    if(carried&&(!actions.potionSlotsEnabled()||input.suspended||document.hidden||document.querySelector('dialog[open]')))return;
    if(!carried&&slot!==undefined&&slot!==0)return;
    const belt=carried?townServices.economy.state:null;
    const kind=belt?belt.quickSlots[slot??belt.selectedQuickSlot]:'potion';
    const used=carried?townServices.drink(slot):boss.usePotion();
    if(used){
      audio.play('potion_drink');world?.v03?.story?.deed?.('potion');
      if(kind==='potion'){questLive()?.action('potion');audio.play('heal_start',{volume:.65});}
    }else audio.play('ui_error');
    updateButtons();
  },
  attack() { if(consumeGrabPress())return; if (world?.riding?.active) {world.riding.startGallop();return;} if (ready && allowed('attack') && (!boss?.active || boss.playerAlive)) {if(elenaReview)elenaReview.requestReviewCast();else if(world?.gameplayV03&&world.warriorScabbard?.needsAttackDraw?.({airborne:!!controller?.airborne})&&world.warriorScabbard.beginAttackDraw({held:false}))return;else controller.attack();} },
  setAttackHeld(held, source = 'keyboard') { setAttackHeld(source, held); },
  cancelAttackInput(source) { cancelAttackInput(source); },
  isHudAttackHeld(pointerType) { return isHudAttackHeld(pointerType); },
  hit() { if (ready && !isWarrior()) { attackSources.clear();attackPointerTypes.clear(); controller.hit(); } },
  death() { if (!ready || isWarrior() || controller.dead) return; attackSources.clear(); controller.die(); input.reset(); updateButtons(); },
  revive() { if (!ready || !controller.dead) return; controller.revive();audio.setEnvironment(character);audio.play('revive'); input.reset(); updateButtons(); toast('다시 움직일 수 있습니다.'); },
  // Accept direction intent during locks; the controller still prevents displacement.
  canMove() { return ready && !controller.dead && (!boss?.active || boss.playerAlive); },
  canTurn() { return allowed('camera'); },
  // 0.3: past the closest zoom the view moves into the warrior's eyes, and back.
  zoomStep(factor) { return world?.firstPerson?.zoom(factor) ?? false; },
};

function startDefense(kind){
  const directionInput=world.v03?.pilotMovement??input.value();
  const wasInBind=kind==='dodge'&&!!(world?.villageDoppelganger?.inBind||world?.v03Longsword?.isInClashOrBind);
  if(kind==='dodge'){
    world?.v03Longsword?.cancelForDodge?.();
    if(controller.captured){if(world.gameplayV03||!boss.escapeGrab())return;audio.play('grab_escape');}
  }
  world?.warriorScabbard?.cancelAttackDraw?.();
  if(!controller[kind]())return;
  if(kind==='dodge')world?.villageDoppelganger?.onPlayerDodge?.();
  questLive()?.action(kind);
  if(!controller.held){attackSources.clear();attackPointerTypes.clear();}strikeSampler.reset();boss?.playerReaction.cancelRecoil();
  if(kind==='dodge'){
    const moveMag=Math.hypot(directionInput?.x||0,directionInput?.y||0);
    const dopPos=world?.villageDoppelganger?.active?world.villageDoppelganger.position:null;
    if(moveMag<=0.08&&dopPos&&(wasInBind||Vector3.Distance(actor.position,dopPos)<1.65)){
      // Escaping close quarters / blade bind with no stick input rolls cleanly BACKWARD away from the rival!
      const ax=actor.position.x-dopPos.x,az=actor.position.z-dopPos.z,ad=Math.hypot(ax,az);
      rollDirection=ad>1e-4?{x:ax/ad,z:az/ad}:{x:-Math.sin(actor.rotation.y),z:-Math.cos(actor.rotation.y)};
    }else{
      rollDirection=dodgeDirection(directionInput,world.camera.alpha,actor.rotation.y);
    }
    actor.rotation.y=Math.atan2(rollDirection.x,rollDirection.z);
  }
}

function resetBeforeCombat(){
  if(!world?.gameplayV03||!world.v03?.playing||!preCombatPose.valid||preCombatPose.mapId!==world.mapId)return false;
  const log=world.v03.story?.log;
  if(log?.quest?.()?.id==='M00'&&log?.step?.()?.id==='fight')return false;
  let rx=preCombatPose.x,rz=preCombatPose.z;
  const radius=playerDimensions(actor).moveRadius;
  let hasElena=false;
  for(const foe of boss.encounters??[]){
    if(!foe.active||foe.corpseGone)continue;
    if(foe.kind==='elena'){hasElena=true;continue;}
    if(!foe.resetTerritoryToHome?.())foe.resetToHome?.();
  }
  // The return point sits outside every living foe's combat ring so the fight does not restart on frame 0,
  // on open floor reachable in a straight line from where the hero stood (combat-return.js; 2026-12-06: the
  // old straight push away from Elena put the hero against the altar behind Joachim's coffin).
  const rings=[];
  for(const foe of boss.encounters??[]){
    if(!foe.active||foe.corpseGone||!(foe.brain?.hp>0))continue;
    const t=foe.territory?.inspect?.()??foe.home;
    const cx=t?.x??foe.actor?.position?.x,cz=t?.z??foe.actor?.position?.z;
    const combatR=t?.combatRadius??(foe.kind==='elena'?(foe.phase===2?10.5:9):0),watchR=t?.radius??(combatR+5);
    if(!Number.isFinite(cx)||!Number.isFinite(cz)||!(combatR>0))continue;
    rings.push({x:cx,z:cz,combatRadius:combatR,watchRadius:watchR});
  }
  ({x:rx,z:rz}=combatReturnPoint(world.navigation,{x:rx,z:rz},rings,radius,movementLimit));
  goldLoot.clearDrops();goldLootView.clear();
  audio.stopAll();actionAudio.reset();audio.play('revive');audio.setEnvironment(character);
  boss.combat.reset();boss.potions.reset();boss.lastHit=null;
  controller.releaseCapture();controller.staggerRemaining=0;controller.hitPose=null;
  controller.resetStamina?.();controller.cancelAttack?.();
  world.v03?.resetCombatTransient?.();world.poisonPools?.clear?.();
  staminaNoticeAnchor.reset();staminaFeedback.reset(controller);
  input.reset();attackSources.clear();attackPointerTypes.clear();strikeSampler.reset();combatResult=null;shotActionId=null;
  posedYaw=NaN;actor.rotationQuaternion=null;actor.rotation.set(0,preCombatPose.yaw,0);
  actor.position.set(rx,0,rz);world.terrain?.place?.(actor.position);
  syncCaveFog(true);world.lighting?.follow?.(actor.position,true);
  animator.transition('idle',{clipTime:0,loop:true,blendDuration:.001});animator.update(.2);
  applyHitFlash(container.meshes,0);resetCamera();updateButtons();canvas.focus({preventScroll:true});
  boss.onChange?.(boss);
  if(isCave()&&world.v03?.elenaResidentWanted?.()!==false&&(hasElena||world.v03?.elenaRetryPhase?.()===2)){
    boss.activateResident(actor,{reset:true,phase:world.v03?.elenaRetryPhase?.()??1}).then(()=>prepareElenaReview()).catch(error=>{console.error('[Elena resident]',error);toast('엘레나를 불러오지 못했습니다.');});
  }
  return true;
}

function resetBeforeBoss(){
  goldLoot.clearDrops();goldLootView.clear();
  audio.stopAll();actionAudio.reset();audio.play('revive');
  boss.resetBattle();audio.setEnvironment(character);controller.releaseCapture();controller.staggerRemaining=0;controller.hitPose=null;
  controller.resetStamina?.();
  world.v03?.resetCombatTransient?.();world.poisonPools?.clear?.();
  staminaNoticeAnchor.reset();staminaFeedback.reset(controller);
  input.reset();attackSources.clear();strikeSampler.reset();combatResult=null;shotActionId=null;
  posedYaw=NaN;actor.rotationQuaternion=null;actor.rotation.set(0,config.forwardYaw||0,0);actor.position.setAll(0);
  if(isVillage()){actor.position.set(mapSpawn().x,0,mapSpawn().z);world.terrain.place(actor.position);}
  syncCaveFog(true);
  animator.transition('idle',{clipTime:0,loop:true,blendDuration:.001});animator.update(.2);
  applyHitFlash(container.meshes,0);resetCamera();updateButtons();canvas.focus({preventScroll:true});
  // 0.3 M08: after Elena has turned, a restart brings back the witch, not the saint (elena-fight.js).
  if(isCave()&&world.v03?.elenaResidentWanted?.()!==false)boss.activateResident(actor,{reset:true,phase:world.v03?.elenaRetryPhase?.()??1}).then(()=>prepareElenaReview()).catch(error=>{console.error('[Elena resident]',error);toast('엘레나를 불러오지 못했습니다.');});
}

// Consume the press even while the bite still needs more taps. Releasing the
// final press must not also queue a sword swing or a jump.
function consumeGrabPress(){
  if(!ready||!world?.gameplayV03||!controller?.captured)return false;
  if((!input.suspended||world.v03?.pilotMovement)&&boss?.canEscapeGrab&&boss.escapeGrab())audio.play('grab_escape');
  return true;
}

function setAttackHeld(source, held, pointerType) {
  // 0.4 chapter 2: the saint casts light instead (v03/party/party.js).
  if(world?.v03?.party?.casting&&!world.riding?.active&&!(held&&boss?.canEscapeGrab)){world.v03.party.attackHeld(source,held);return;}
  // The left click belongs to the ring of guards; the J key takes its stances from the movement keys (v03-longsword-runtime.js).
  if(source.startsWith('mouse:')&&world?.v03Longsword?.eligible)return;
  if(source==='keyboard'&&!elenaReview&&!world?.riding?.active&&!boss?.canEscapeGrab&&(!held||ready&&allowed('attack'))&&world?.v03Longsword?.keyAttack(held))return;
  if(held&&world?.v03Longsword?.eligible&&world?.villageDoppelganger?.active&&world.villageDoppelganger.tryExecute?.())return;
  if(held&&consumeGrabPress())return;
  if(held&&world?.riding?.active){world.riding.startGallop();return;}
  if(elenaReview){if(held&&ready)elenaReview.requestReviewCast();return;}
  const scabbard=world?.warriorScabbard;
  if (held) {
    if (!ready || !allowed('attack') || controller.dead || (boss?.active && !boss.playerAlive)) return;
    if (world?.gameplayV03 && scabbard?.needsAttackDraw?.({ airborne: !!controller?.airborne })) {
      if (scabbard.beginAttackDraw({ held: true })) {
        attackSources.add(source);
        if (source.startsWith('button:')) attackPointerTypes.set(source, pointerType ?? 'unknown');
        return;
      }
    }
    if (controller.setAttackHeld(true) === false) return;
    attackSources.add(source);
    if(source.startsWith('button:'))attackPointerTypes.set(source,pointerType??'unknown');
  } else {
    attackPointerTypes.delete(source);
    if(attackSources.delete(source)){
      if(scabbard?.isAttackDrawing?.())scabbard.setAttackDrawHeld(attackSources.size > 0);
      else controller?.setAttackHeld(attackSources.size > 0);
    }
  }
}

function isHudAttackHeld(pointerType) {
  let touch=false,mouse=false;
  for(const source of attackSources)if(source.startsWith('button:')){
    if(attackPointerTypes.get(source)==='mouse')mouse=true;else touch=true;
  }
  return touch&&(!!pointerType||!mouse);
}

let shownGreatAttack=null;
function clearGreatAttack(){
  if(shownGreatAttack){shownGreatAttack=null;world?.v03?.greatAttackFrame?.(null,null);}
  world?.v03?.story?.cancelGreatAttackFocus?.();
}
function interruptGreatAttack(){
  if(!shownGreatAttack&&!controller?.action?.greatAttack)return;
  if(controller?.action?.greatAttack)controller.cancelAttack();
  clearGreatAttack();
}

function cancelAttackInput(source,{preserveCompletedCharge=false}={}) {
  if(!source)world?.riding?.stopGallop?.();
  if(source){attackPointerTypes.delete(source);if(!attackSources.delete(source)||attackSources.size)return;}
  else {attackSources.clear();attackPointerTypes.clear();}
  world?.warriorScabbard?.cancelAttackDraw?.();
  // A lost HUD capture used to retain a completed, buffered ordinary heavy.
  // Starfall needs an actual release, including when queued behind another action.
  if(source&&preserveCompletedCharge&&!controller?.greatAttackLevel){
    controller?.syncHeldCharge?.();
    if(controller?.queuedAttack==='judgment'){controller.setAttackHeld(false);return;}
  }else interruptGreatAttack();
  if(controller?.cancelAttackInput)controller.cancelAttackInput();
  else controller?.setAttackHeld(false);
}

function faceHeading(heading, dt, rate = 18) {
  posedYaw=NaN;
  const delta = Math.atan2(Math.sin(heading - actor.rotation.y), Math.cos(heading - actor.rotation.y));
  actor.rotation.y += delta * (1 - Math.exp(-rate * dt));
}

let posedYaw=NaN,poseOffset=0;
function faceStrike(bearing,state){
  poseOffset=strikeAimYaw(state,combatResult?.cut);
  posedYaw=actor.rotation.y=bearing+poseOffset;
}
function waveFacing(){
  return actor.rotation.y-(config.forwardYaw||0)-(actor.rotation.y===posedYaw?poseOffset:0);
}
function strikeHeading(state){
  return actor.rotation.y-(config.forwardYaw||0)-strikeAimYaw(state,combatResult?.cut);
}

function shootAtTarget() {
  actor.computeWorldMatrix(true);
  arrowNode?.computeWorldMatrix(true);
  const origin = arrowNode ? arrowNode.getAbsolutePosition().clone() : actor.position.add(new Vector3(0, 1.35, 0));
  const destination = shotTarget?.aimPoint.clone() || origin.add(new Vector3(Math.sin(actor.rotation.y), 0, Math.cos(actor.rotation.y)).scale(12));
  projectiles.fire(origin, destination, shotTarget);audio.play('bow_release',{position:origin});
}

// 0.3 stage reset: same state clearing as resetBeforeBoss, without its sound,
// and optionally at an authored stage point when that point is walkable.
function v03ResetStage(stage){
  damageNumbers?.clear();
  world?.v03?.resetGreatAttackFx?.();
  world.riding?.leave();
  goldLoot.clearDrops();goldLootView.clear();actionAudio.reset();
  boss.resetBattle();controller.releaseCapture();controller.staggerRemaining=0;controller.hitPose=null;controller.resetStamina?.();controller.cancelAttack?.();
  staminaNoticeAnchor.reset();staminaFeedback.reset(controller);
  input.reset();attackSources.clear();attackPointerTypes.clear();strikeSampler.reset();combatResult=null;shotActionId=null;
  // A story stage always wins over any remembered position. If the exact spot
  // is blocked, the nearest free spot beside it is used (never the map spawn).
  if(stage)resumePose=null;
  // Without one, the place kept in the record: the title was reached over a fresh page, which had read and let go of it already, and
  // whoever went on stood at the map's entrance (user 2026-12-28: "왜 마을 한 가운데서 시작함?").
  else if(world.gameplayV03)resumePose??=readMapResume(journeyStorage,character,world,{radius:WARRIOR_DIMENSIONS.moveRadius,portalArrival:false});
  const radius=playerDimensions(actor).moveRadius,onMap=!!stage&&Number.isFinite(stage.x)&&Number.isFinite(stage.z)&&(!stage.map||stage.map===world.mapId);
  const near=onMap&&world.navigation?.free?.(stage,radius,movementLimit(stage))!==true?world.navigation?.findFree?.(stage,radius,movementLimit(stage)):null;
  if(near){stage={...stage,x:near.x,z:near.z};}
  const spawn=mapSpawn(),staged=onMap;
  const yaw=staged&&Number.isFinite(stage.yaw)?stage.yaw:null;
  posedYaw=NaN;actor.rotationQuaternion=null;actor.rotation.set(0,(config.forwardYaw||0)+(yaw??0),0);
  actor.position.set(staged?stage.x:spawn.x,0,staged?stage.z:spawn.z);world.terrain.place(actor.position);
  animator.transition('idle',{clipTime:0,loop:true,blendDuration:.001});animator.update(.2);
  applyHitFlash(container.meshes,0);resetCamera();
  // Start behind the warrior, looking where they face.
  if(yaw!==null){world.camera.alpha=-Math.PI/2-yaw;world.camera.beta=1.2;syncCameraFocus(0,{snap:true});}
  else if(resumePose&&world.gameplayV03)restoreMapCamera();
  else if(!staged&&isVillage()&&world.gameplayV03){applyMinimapArrivalPose(actor,world.camera,input.panOffset,{destination:character,position:spawn});world.camera.beta=1.25;syncCameraFocus(0,{snap:true});}
  syncCaveFog(true);world.lighting.follow(actor.position,true);updateButtons();
  preCombatPose.valid=false;
  // 0.3 stage reset during play on the cave map: resetBattle() hid Elena above, so restore her at the active phase (2026-12-04).
  if(isCave()&&world.v03?.playing&&world.v03?.elenaResidentWanted?.()!==false)void boss.activateResident(actor,{reset:true,phase:world.v03?.elenaRetryPhase?.()??1}).catch(error=>console.warn('[Elena resident]',error));
  return staged;
}

// What the plan of a world map is made from: the same for the early beginning and for the load itself (loadCharacter chooses her pictures in the same words).
const playerProfile=()=>versionRoute.edition?selectV03PlayerTextures(character,engine.getCaps(),undefined,{storage:v03RawStorage,legacyStorage:equipmentStorage,search:location.search})
  :selectPlayerTextureProfile(character,engine.getCaps(),undefined,{release:versionRoute.release,desktopPreference:playerTextureSettings.value,desktopCompressedSize:versionRoute.edition?4096:8192});
const playerManifestUrl=profile=>new URL(`${import.meta.env.BASE_URL}assets/${profile.manifest}.json`, location.href);
// The new Rika: the pictures of the old skin, which nobody sees under her, are not asked for (v03/rika-new/old-skin.js), nor is it seen where Elena and Joachim are played.
const unseenAway=()=>isV2()&&versionRoute.edition&&wantsNewRika()?{player:own=>import('./v03/rika-new/old-skin.js').then(skin=>{void skin.bonesAhead();return skin.spare(own);},()=>own)}:null;
// Her own files on the line before anybody asks for her (v03/rika-new/files.js).
const openHerFiles=()=>import('./v03/rika-new/files.js').then(files=>files.openRikaFiles()).catch(()=>{});
// What the placed props of the map are made of, for the first download.
const placedFiles=async()=>versionRoute.edition==='moonforest-0.4'&&fastOn('overlap')?authoredMapResources(world,{storage:journeyStorage}):[];
// 0.4: the first map is built while its files are still coming (?fast-overlap=0: first everything is fetched, then it is built).
const overlapStart=()=>versionRoute.edition==='moonforest-0.4'&&fastOn('overlap')&&isVillage()&&!villageReviewEnabled;
const firstPlanKey=()=>fastOn('earlytitle')?[character,Math.round(mapSpawn().x),Math.round(mapSpawn().z),Math.round(world.camera.alpha*4),Math.round(world.camera.beta*4),Math.round(world.camera.radius/2),twoOnTitle?1:0].join():[character,mapSpawn().x,mapSpawn().z,...world.camera.getViewMatrix().m,...world.camera.getProjectionMatrix().m].join();
// setTarget reads the angles from where the camera stood: placed twice it looks elsewhere, and the plan would be another one. The load goes back first.
function holdCamera(){const c=world.camera,angles=[c.alpha,c.beta,c.radius],target=c.target.clone(),stood=c.position.clone();return()=>{c.setTarget(target,false,true,true);[c.alpha,c.beta,c.radius]=angles;c.position.copyFrom(stood);};}
// 0.4: the plan is made for the view the load ends with (?fast-firstview=0: as before). Until 2026-12-30 it looked from 13 m beside her past the road,
// because setTarget turned the camera, and what really stands before her came one model after the other behind the title's curtain (1.1 s).
const FIRST_VIEW=versionRoute.edition==='moonforest-0.4'&&fastOn('firstview');
// Joachim and Elena stand on the title of whoever has told chapter 1. Their picture is not taken from behind the hero, as the first one of Rika's title is: while the curtain is still closed the lens goes to where the fight is seen from the side
// (boot-attract.js compose), 120 degrees further round. It stands there from the first plan on, so that what is fetched, built and waited for is what that picture shows, and only what lies behind it comes later (first-picture.js). Until 2026-12-30 the
// plan was made for the other view, and things came into the picture after the curtain had opened.
let twoOnTitle=false;
const turnToTwo=(camera,yaw)=>{if(twoOnTitle&&world.firstPicture&&Number.isFinite(yaw))camera.alpha=besideFight(yaw);};
function placeFirstCamera(arrival=null){
  resetCamera();
  if(!isVillage()||villageOverview)return;
  const at=mapSpawn(),c=world.camera;c.setTarget(new Vector3(at.x,world.terrain.heightAt(at.x,at.z)+WARRIOR_DIMENSIONS.stableFocusHeight,at.z),false,FIRST_VIEW,FIRST_VIEW);
  if(FIRST_VIEW){
    const kept=resumePose?.camera;let yaw=resumePose?.yaw;
    if(kept){c.alpha=kept.alpha;c.beta=Math.max(c.lowerBetaLimit??.01,Math.min(c.upperBetaLimit??3.13,kept.beta));c.radius=kept.radius;cameraZoom?.apply();}
    else if(isV2()&&!arrival&&!resumePose&&!villageHorizon){c.beta=1.25;yaw=applyMinimapArrivalPose({rotation:{y:0}},c,null,{destination:character,position:at});}
    turnToTwo(c,yaw);
  }
  c.getViewMatrix();c.getProjectionMatrix();
}
function resetCamera() {
  if (!world) return;
  world.camera.alpha = Math.PI * .38; world.camera.beta = isVillage() ? .88 : isWarrior() ? 1.35 : 1.18;
  world.camera.radius = isVillage() ? (innerWidth < 600 ? 13 : 17) : innerWidth < 600 ? 6.5 : 4.8;
  if(isVillage()&&villageOverview){world.camera.upperRadiusLimit=155;world.camera.radius=133;world.camera.beta=.62;world.camera.alpha=Math.PI*.38;world.camera.setTarget(new Vector3(0,0,0),false,false,true);}
  if(isVillage()&&villageHorizon){world.camera.radius=18;world.camera.beta=1.3;}
  if(!villageOverview)cameraZoom?.apply();
  cameraPitch?.setWarrior(isWarrior());cameraPitchControls?.sync();
  frameDiagnostics.refresh();
  input.panOffset = { x: 0, y: 0, z: 0 };
  syncCameraFocus(0,{snap:true});
}

async function loadCharacter() {
  if (loadingAsset||loadingView.moduleFailure) return;
  world?.firstPerson?.exit();
  world?.v03?.leaveParty?.();
  world?.v03?.resetGreatAttackFx?.();
  effectReviewGeneration++;world?.effectWorld?.clear();world?.sceneryStrikes?.leave();world?.destruction?.leave();setFrameWorkContext(world?.scene,{active:false,frameId:engine?.frameId,generation:world?.toolGeneration});
  originalTextureRetry.hidden=true;
  mapResourceInspector.begin();
  world.storyboardEvents?.leaveMap();world.toolRecovery=null;world.toolGeneration=(world.toolGeneration??0)+1;world.toolLease?.cancel('reload',{restore:false});world.developmentEditor?.leaveMap();world.developmentCinema?.leaveMap();world.authoredDataLifetime?.abort();world.authoredPlacements?.leaveMap();
  world.chapterResidents?.leave();world.riding?.leave();
  world.developmentActors?.leaveMap();world.authoredMonsters?.leaveMap();world.developmentActorEditor?.leaveMap();world.npcWorld?.leaveMap();
  frameFailure=null;if(frameLoop){frameLoop.failed=false;frameLoop.loadingFailed=false;}
  loadDiagnostics.begin(isCave()?'마녀의 동굴':isPlains()?'대평원':isForest()?'마물의 숲':isVillage()?'마을':'캐릭터');loadMark('load:begin');startLoadPhaseProbe();
  loadingAsset = true; ready = false;staminaNoticeAnchor.reset();staminaFeedback.reset(controller);audio.stopAll();actionAudio.reset();updateButtons();
  boss?.combat?.passiveRecovery?.reset();
  const arrival=consumeTravel(travelStorage,character);
  resumePose=readMapResume(journeyStorage,character,world,{radius:WARRIOR_DIMENSIONS.moveRadius,portalArrival:!!arrival});
  world.caveFog?.update(mapSpawn(),elapsed,{force:true});
  let modelBytes=null,bodyAhead=null;
  const loadingGeneration=loadingView.begin(character);if(world.villageStreaming)world.villageStreaming.active=false;
  boss?.hide();combatResult=null;strikeSampler.reset();preCombatPose.valid=false;
  goldLoot.clearDrops();goldLootView?.clear();$('#gold-balance').hidden=!isV2();
  $('#equipment-panel').hidden = !isWarrior();
  $('#sword-select').disabled = true; $('#shield-select').disabled = true;
  $('#equipment-status').textContent = '';
  $('#character-select').disabled = true;
  input?.reset(); cancelAttackInput();
  $('#attack-button').classList.remove('is-charging');
  training.setSelected(null); projectiles.clear();
  const releaseLoadCover=loadFast?coverPreparation():null;
  // 0.3 loading card: while the loading screen fully hides the half-built world, skip drawing it
  // altogether so asset loading and shader compilation own the main thread and GPU queue.
  // Kept on world like frameWorkState; render() and loadPhaseProbe read held.
  if(loadFast){world.coveredDraw??={held:0};}
  loadBegun=true;
  try {
    await initializeResourceCache({waitForController:versionRoute.edition!=='moonforest-0.4'});loadMark('load:cache-ready');
    if(villageReview)await villageReview.startLoad();
    const caps=engine.getCaps();
    // Retain the exact gate inputs even if selection fails before downloads.
    playerTextureSelection={status:'selecting',capabilities:playerTextureCapabilities(caps)};
    const selectedProfile=versionRoute.edition?selectV03PlayerTextures(character,caps,undefined,{storage:v03RawStorage,legacyStorage:equipmentStorage,search:location.search})
      :selectPlayerTextureProfile(character,caps,undefined,{release:versionRoute.release,desktopPreference:playerTextureSettings.value,desktopCompressedSize:versionRoute.edition?4096:8192});
    playerTextureSelection={status:'selected',...selectedProfile};
    playerTextureSettings.sync(selectedProfile);
    const manifestUrl = playerManifestUrl(selectedProfile);
    // her own files are on their way from here on at the latest (v03/rika-new/)
    const oldSkin=unseenAway()?await import('./v03/rika-new/old-skin.js').catch(()=>null):null;let bare=null;if(oldSkin&&!world.v03?.heroAway)void openHerFiles();
    cameraBefore?.();cameraBefore=null;placeFirstCamera(arrival);
    loadDiagnostics.phase('download');loadMark('load:download');
    const begun=earlyStart;earlyStart=null;
    // files: the plan while its files are coming, whole: the end of that. The card speaks of the download as long as it lasts, then of the part that is reached by then.
    let files=null,whole=null,cardStep=null;const card=step=>{if(whole)cardStep=step;else step();};
    if(isVillage()&&!villageReviewEnabled){
      const fetchFirst=begun?begun.take:(url,...rest)=>prepareStartupResources(world,url,...rest),bytes=s=>{loadingView.download(s,loadingGeneration);loadDiagnostics.download(s);},stream=s=>loadingView.stream(s);
      if(overlapStart()){
        let tell;const told=new Promise(resolve=>{tell=resolve;}),job=fetchFirst(manifestUrl,bytes,stream,{playerFiles,placedFiles,onModelPlan:plan=>{modelBytes=plan;},onPlan:plan=>tell(plan),...oldSkin?unseenAway():null});
        const plan=await Promise.race([told,job.then(player=>({player}))]);config=plan.player;
        if(plan.ready){files=plan;whole=job.then(()=>{whole=null;noteFirstFiles();loadMark('load:files');loadDiagnostics.phase('model');loadingView.preparing(undefined,loadingGeneration);if(modelBytes)loadingView.modelBytes(modelBytes,loadingGeneration);cardStep?.();cardStep=null;});whole.catch(()=>{});}
      }else config=await fetchFirst(manifestUrl,bytes,stream,versionRoute.edition?{onModelPlan:plan=>{modelBytes=plan;},...oldSkin?unseenAway():null}:undefined);
    }
    else {const response=await fetch(manifestUrl,{cache:'no-cache'});if(!response.ok)throw new Error('캐릭터 설정 파일을 불러오지 못했습니다.');config=await response.json();}
    if(!whole)noteFirstFiles();if(files?.later.length)laterFiles?.addAll(files.later);if(config.gear?.length)laterFiles?.addAll(config.gear); // (shield and standard sword: v03/rika-new/old-skin.js)
    loadMark('load:model');if(!whole){loadDiagnostics.phase('model');loadingView.preparing(undefined,loadingGeneration);}card(()=>loadingView.stage('map',0,.2,loadingGeneration));
    const modelReady=resources=>{
      modelBytes.finish(resources);
      loadingView.modelBytes(modelBytes,loadingGeneration);
    };
    if(modelBytes)loadingView.modelBytes(modelBytes,loadingGeneration);
    // Her body is read in as soon as its files are here, beside the map that is being built; it joins the scene where it always did.
    const modelUrl = new URL(config.model, manifestUrl), rootUrl = new URL('.', modelUrl).href;
    const readBody=async()=>{if(oldSkin&&modelUrl.pathname.endsWith('.gltf'))bare=await oldSkin.bareModel(modelUrl).catch(()=>null);
      return loadTrackedContainer(world.scene, () => SceneLoader.LoadAssetContainerAsync(rootUrl, bare?.text ?? modelUrl.pathname.split('/').pop() + modelUrl.search, world.scene, null, modelUrl.pathname.endsWith('.gltf') ? '.gltf' : '.glb'));};
    // Whatever is read ahead is read after our own decoders are named (found by C, 2026-12-30: Babylon fetched its own from another house and chapter 2 did not start).
    const decodersNamed=files?files.ready('decoders').then(()=>Promise.all([initializeVillageMeshopt(),initializeVillageKtx2()])):null;decodersNamed?.catch(()=>{});
    if(world.firstPicture&&boss?.wolfModels?.load){
      void (decodersNamed??Promise.all([initializeVillageMeshopt(),initializeVillageKtx2()])).then(()=>{void boss.wolfModels.load().catch(()=>{});}).catch(()=>{});
      void import('./wolf-v02-authored-clips.js').catch(()=>{});
    }
    if(files&&!config.legacyCacheMap){bodyAhead=Promise.all([files.ready('player'),decodersNamed]).then(readBody);bodyAhead.catch(()=>{});}
    const loadSky=()=>world.sky.load(new URL(`${import.meta.env.BASE_URL}assets/sky.json`, location.href)),skyReady=world.cave?Promise.resolve():files?files.ready('sky').then(loadSky):loadSky();
    if(files)skyReady.catch(()=>{});// said again where it is waited for; a broken download is told by the map before
    if(isCave()&&world.v03?.elenaResidentWanted?.()!==false){
      const bootCavePhase=world.v03?.elenaRetryPhase?.()??1;
      void (files?Promise.all([files.ready('guests'),decodersNamed]):Promise.resolve()).then(()=>(bootCavePhase===2?boss.mourningModels:boss.elenaModels).load()).catch(()=>{});
    }
    if(isVillage()){
      world.preloadAuthoredMap?.();
      await loadVillage(world,modelBytes||files?{...(modelBytes?{onInitialModelReady:modelReady}:{}),...(files?{files}:{})}:undefined);loadMark('load:map-ready');card(()=>loadingView.stage('world',.2,.4,loadingGeneration));
      await world.loadAuthoredMap?.();loadMark('load:authored-map');
      if(world.firstPicture&&world.authoredPlacements?.flushDeferred)void menuStands().then(()=>world.authoredPlacements?.flushDeferred?.());
      // 0.4: the new land is made from here on, while the figure is still loading; the first picture waits for it below (v03/look).
      world.look?.arrive();
      world.destruction?.enter({after:world.firstPicture?menuStands():null});loadMark('load:world-entered');
      if(world.firstPicture&&fastOn('earlytitle'))world.v03?.warmTitleActors?.();
      // 0.3 has no practice scarecrow (user, 2026-11-29): its model is not loaded either.
      if(!world.gameplayV03){const {loadVillageTrainingTarget}=await import('./village-training.js');await loadVillageTrainingTarget(world,training);}
    }
    else {const {loadTrainingGround}=await import('./environment.js');await loadTrainingGround(world,training);}
    await migrateCachedGlb(config, manifestUrl);loadMark('load:cache-migrated');
    // Her clips with the joints put right, as they were written down the last time (v03/kept-clips.js).
    const heroClips=isV2()&&versionRoute.edition==='moonforest-0.4'?keptClips().read(clipKey('warrior-v3',config.model)):null;
    world.dressHero=null;world.newRika?.dispose();world.newRika=null;nativeRikaAnimSkipped=false;judgedShield=null;meleeAim?.reset();meleeAim=null;jumpPose?.dispose();jumpPose=null;playerGaze?.reset();playerGaze=null;heroLife?.dispose();heroLife=world.heroLife=null;warriorScabbard?.dispose();warriorScabbard=world.warriorScabbard=null;backpedalPose?.dispose();backpedalPose=null;jumpSurfaces?.reset();jumpSurfaces=world.playerJumpSurfaces=null;footDust?.dispose();footDust=null;setPlayerGuardLift(0);swordTrail?.clear();if (animator) animator.dispose();
    equipment?.dispose(); equipment = null;
    heroShade?.dispose();heroShade=null;heroNet?.dispose(true);heroNet=null;heroGearNet?.dispose(true);heroGearNet=null;
    if (container) { for (const mesh of container.meshes) world.shadows.removeShadowCaster(mesh, false); container.dispose(); }
    boss?.combat?.v02Impact?.reset();
    if (actor) actor.dispose();
    if(files){await files.ready('player');await whole;}
    loadMark('load:player-file');loadingView.stage('player',.4,.45,loadingGeneration);
    container = await (bodyAhead??readBody());bodyAhead=null;
    const heroWritten=heroClips?await heroClips:null;
    container.addAllToScene();loadMark('load:player-ready');
    if(modelBytes)modelReady(config.resources);
    // 0.4: Rika's head finished (v03/hero-head.js), before anything joins, thins or copies its meshes.
    if(isV2()&&versionRoute.edition==='moonforest-0.4'&&!bare){const owned=container,{dressHeroHead}=await import('./v03/hero-head.js');await dressHeroHead({scene:world.scene,container:owned});}
    // 0.3: join rigid shield parts and same-material baked outlines (35 → ~19 player draws). ?mergeplayer=0 turns it off.
    // Before anything copies or joins the shield's meshes: the board off her arm (v03/shield-seat.js).
    if(isV2()&&versionRoute.edition)seatShield(container);
    if (isWarrior()&&versionRoute.edition) mergePlayerMeshes(container,{keep:['Bunnyguard_Shield','Golden_Oathblade'],enabled:new URLSearchParams(location.search).get('mergeplayer')!=='0'});
    if (isWarrior()) equipment = new WarriorEquipment(container, equipmentChoices, {later:bare?oldSkin.gearPictures({scene:world.scene,container,config,base:manifestUrl}):null});
    // 0.3: the player's baked inverted-hull outlines keep half their triangles (shape-only meshes).
    if (isWarrior()&&simplifyEnabled()&&!bare){const owned=container;void simplifierReady().then(ok=>{if(!ok||container!==owned)return;for(const mesh of owned.meshes)if(/_Outline\b|_Outline \+/.test(mesh.name)&&!mesh.isDisposed())simplifyOwnMesh(mesh,{ratio:.5,error:.01});});}
    for (const group of container.animationGroups) group.stop();
    actor = new TransformNode('player-world-transform', world.scene);
    if(isVillage()){actor.position.set(mapSpawn().x,0,mapSpawn().z);world.terrain.place(actor.position);}
    syncCaveFog(true);
    // World movement is separate from exported root motion, including the authored death fall.
    let playerModelParent=actor;
    if(versionRoute.release==='moonforest-0.2'&&isV2()){
      // The ground anchor stays terrain-owned. A single identity carrier lets
      // an accepted wolf ram lift the complete model without altering its rig.
      const carrier=new TransformNode('player-v02-impact-carrier',world.scene);
      carrier.parent=actor;actor.metadata={...actor.metadata,moonforestV02ImpactCarrier:carrier};
      playerModelParent=carrier;
    }
    if(world.gameplayV03){
      // 0.3 jump: height and somersault below the ground anchor (v03/jump-pose.js). Disposed with the actor.
      const jumpLift=new TransformNode('player-jump-lift',world.scene);
      jumpLift.parent=playerModelParent;playerModelParent=jumpLift;
      actor.metadata={...actor.metadata,jumpLift};
    }
    if(world.gameplayV03){
      const saddle=new TransformNode('rider-saddle-offset',world.scene);
      saddle.parent=playerModelParent;playerModelParent=saddle;
      actor.metadata={...actor.metadata,saddleOffset:saddle};
    }
    for (const node of new Set([...container.meshes, ...container.transformNodes])) if (!node.parent) node.parent = playerModelParent;
    const dimensions=configurePlayerSize(actor,config,{warrior:isV2()});
    cameraPitch.setBodyScale(dimensions.ratio);
    posedYaw=NaN;actor.rotation.y = config.forwardYaw || 0;
    maxInfluences = 0;
    for (const mesh of container.meshes) {
      if (!mesh.getTotalVertices()) continue;
      if(isV2())mesh.metadata={...mesh.metadata,moonforestPlayerFlash:true};
      mesh.isPickable = false;
      if (mesh.skeleton) {
        const extra = mesh.isVerticesDataPresent(VertexBuffer.MatricesWeightsExtraKind);
        if (extra) mesh.numBoneInfluencers = 8;
        maxInfluences = Math.max(maxInfluences, mesh.numBoneInfluencers);
        mesh.skeleton.useTextureToStoreBoneMatrices = true;
        // The shader keeps JOINTS_1 / WEIGHTS_1. Never truncate weights to make a device faster.
        mesh.computeBonesUsingShaders = true;
        mesh.alwaysSelectAsActiveMesh = true;
      }
      if(!leanPlayerShadows||castsPlayerShadow(mesh))world.shadows.addShadowCaster(mesh, false);
    }
    world.lighting.registerMeshes(container.meshes);
    applyPlayerDetail(container,world.camera,{v03Sharpen:!!world.gameplayV03});
    // 0.4: her body and hair are 58,000 triangles in the sun's map too, more than a third of all in it. There the copy the villagers have is enough: a
    // sixth of one point of a phone's map (v03/cast-lighter.js). Made beside the game; nothing waits for it. ?fast-heroshade=0
    // Even with new Rika (oldSkin=true), her carried sword (Golden_Oathblade, 9,818 tris) still comes from container and casts a full-poly shadow unless included here.
    if(versionRoute.edition==='moonforest-0.4'&&fastOn('heroshade')){const cast=container.meshes.filter(m=>(!oldSkin||!m.skeleton)&&castsPlayerShadow(m));const h=cast.length?figureHeight(actor,cast):0;if(h>0)heroShade=lightenCast(world,{encounter:{asset:{meshes:cast},actor}},h,{key:'hero-'+(oldSkin?'gear-':'')+config.model,cull:false,drawn:false,smallest:fastOn('weldink')?3000:undefined});}
    applyCharacterSurfaceStyle(container,'player');
    if (isWarrior()) attachCharacterOutlines(container, 'warrior');
    equipment?.veil?.();
    // 0.4, a trial (?heronet=1): fewer of her triangles while she is small in the picture. Nothing waits for it. She is whole wherever the game or a told scene brings the camera to her.
    world.heroNear=()=>!lowerFramingOptions.active||!!world?.v03?.story?.dialogueOpen;
    if(versionRoute.edition==='moonforest-0.4'&&heroNetWanted()&&!oldSkin)heroNet=createHeroNet({scene:world.scene,root:actor,meshes:container.meshes,height:dimensions.height,key:'hero-'+config.model,closed:world.heroNear});
    if(versionRoute.edition==='moonforest-0.4'&&!heroNetOff()&&fastOn('gearlod')&&oldSkin){const gear=container.meshes.filter(m=>!m.skeleton&&m.getTotalVertices?.()>0);if(gear.length)heroGearNet=createHeroNet({scene:world.scene,root:actor,meshes:gear,height:dimensions.height,key:'hero-gear-'+config.model,closed:world.heroNear,care:{shade:.15,line:.15,ink:1},errors:[.001,.002,.003],after:0});}
    if (config.expectedMaxBoneInfluences && maxInfluences < config.expectedMaxBoneInfluences) throw new Error('모델의 스키닝 가중치가 설정과 일치하지 않습니다. 내보낸 파일을 확인해야 합니다.');
    // 0.3: every player clip keeps its bindings, created during loading, so a clip change never allocates (S23: 14 ms spikes).
    // 0.4: elbows, wrists and shoulders of her clips, once, before anything is bound to their keys (v03/joint-care.js).
    if(isV2()&&versionRoute.edition)try{const care={id:'warrior-v3',scene:world.scene,keep:/^Left/};if(heroClips)careOnce(container,care,{key:clipKey('warrior-v3',config.model),written:heroWritten});else careForClips(container,care);}catch(error){console.warn('[joint care]',error);}
    animator = new CharacterAnimator(container.animationGroups, config.animations,{bindingCacheSize:isV2()?(versionRoute.edition?Object.keys(config.animations).length:4):0,prewarmBindings:isV2()&&!!versionRoute.edition&&!world.firstPicture});
    if(isV2()&&!!versionRoute.edition&&world.firstPicture){const ownedAnimator=animator;void menuStands().then(()=>{if(animator===ownedAnimator&&!world.scene?.isDisposed)ownedAnimator.prewarmBindings();});}
    const speeds=isV2()?Object.fromEntries(Object.entries(config.speeds??{}).map(([key,value])=>[key,value*dimensions.ratio])):config.speeds;
    const ControllerClass = isV2() ? WarriorV2Controller : isWarrior() ? (await import('./native-warrior.js')).NativeWarriorController : CharacterController;
    controller = new ControllerClass({ durations: animator.durations, speeds, ...(isV2()?{holdNow:()=>performance.now(),shieldGuardRegenScale:world.gameplayV03?V2_SHIELD_GUARD_REGEN_SCALE:0,shieldGuardMoveEnabled:!!world.gameplayV03}:{}) });
    townServices?.economy.resetWeaponAction();
    movementSpeedSettings.apply(controller);
    applyAttackSpeed(readAttackSpeed());
    if(isV2())motionSpeedControls.apply(controller);
    motionSpeedControls.setVisible(isV2());
    arrowNode = container.transformNodes.find(node => node.name === 'arrow');
    arrowMesh = container.meshes.find(mesh => mesh.name === 'Azure_Arrow');
    reviewFocus = isWarrior() ? container.transformNodes.find(node => node.name === 'mixamorig:Hips') : null;
    playerHead = container.transformNodes.find(node => node.name === 'mixamorig:Head');
    shieldNode = container.transformNodes.find(node=>node.name==='Bunnyguard_Shield') || container.meshes.find(node=>node.name==='Bunnyguard_Shield');
    swordNode = container.transformNodes.find(node => node.name === 'Golden_Oathblade') || container.meshes.find(node => node.name === 'Golden_Oathblade');
    judgedShield=isV2()&&versionRoute.edition?createJudgedShield({nodes:container.transformNodes,board:shieldNode,animator,stance:()=>warriorScabbard}):null;
    boss.playerNodes=Object.fromEntries(container.transformNodes.map(node=>[node.name,node]));
    if(isV2())meleeAim=new PlayerMeleeAim(container);
    // 0.3: the controller jumps; the pose layer lives as long as this player (released above on reload).
    if(isV2()&&world.gameplayV03){
      playerGaze=createPlayerGaze({actor,nodes:container.transformNodes,forwardYaw:()=>config?.forwardYaw??0});
      backpedalPose=createBackpedalPose({actor,nodes:container.transformNodes});
      warriorScabbard=world.warriorScabbard=createWarriorScabbard({
        scene:world.scene,actor,nodes:container.transformNodes,sword:swordNode,shield:shieldNode,
        lighting:world.lighting,shadows:world.shadows,
        initialMode:world.v03?.playing&&!(boss?.combatCount>0)?'noncombat':'combat',bare:!!bare&&world.v03?.heroAway!==true,
      });
    }
    if(isV2()&&world.gameplayV03&&actor.metadata?.jumpLift){
      controller.enableJump();
      jumpSurfaces=world.playerJumpSurfaces=new JumpSurfaces();
      jumpPose=createJumpPose({scene:world.scene,actor,lift:actor.metadata.jumpLift,nodes:container.transformNodes,animator,sword:swordNode,mapId:()=>world?.mapId});
      jumpPose.adoptClips(container.animationGroups);jumpPose.adoptClips();
      footDust=createFootDust(actor);
      // Hook for Blender jump clips (src/v03/warrior-jump-clips.js): deferred past menu reveal on firstPicture.
      world.adoptJumpClips=groups=>jumpPose?.adoptClips(groups)??[];
      const jumpOwner=container;
      const loadJumpClips=async()=>{try{const {prepareWarriorJumpClips}=await import('./v03/warrior-jump-clips.js');const {groups}=await prepareWarriorJumpClips(jumpOwner,versionRoute.edition==='moonforest-0.4'?{file:config.model}:undefined);if(container===jumpOwner)jumpPose?.adoptClips(Object.values(groups));}catch(error){console.warn('[jump clips]',error);}};
      if(world.firstPicture)void menuStands().then(loadJumpClips);else await loadJumpClips();
    }
    attackSources.clear();attackPointerTypes.clear(); shotTarget = null; shotActionId = null; hiddenArrowForAction = null;
    projectiles.clear();
    animator.transition('idle', { clipTime: 0, loop: true });
    // Loading can finish while iOS has paused RAF. Sample the actual idle now,
    // rather than revealing the exported bind pose until a simulation tick.
    animator.update(0);
    // ?rika=new: another body over this one, which goes on doing all the work (v03/rika-new/). Not to be had, she is as she was. (Chapter 2 plays others.)
    const body=container,wears=isV2()&&world.gameplayV03&&wantsNewRika();
    if(wears)(actor.metadata??={}).rikaNewPending=true;
    const wear=async()=>{let made=null;try{
      const {playNewRika}=await import('./v03/rika-new/frame.js');made=await playNewRika({world,actor,container,sword:swordNode,shield:shieldNode,get:{result:()=>combatResult,controller:()=>controller,scabbard:()=>warriorScabbard,longsword:()=>world.v03Longsword,moved:()=>lastMoveDistance,roll:()=>rollDirection,dt:()=>meleeAimDt,gaze:()=>playerGaze,animator:()=>animator,other:()=>!!world.v03?.party?.on,fight:()=>boss?.combatCount>0||!!world.villageDoppelganger?.active,scene:()=>!!(world.v03?.story?.sceneActive||world.v03?.story?.dialogueOpen)}});
      // (with her scenes, or not at all: half of her would stop the load)
      if(made){const {attachScenes}=await import('./v03/rika-new/stage.js');if(container===body){attachScenes({world,actor,container,played:made});world.newRika=made;if(skelCleanOn())animator?.stripTargets?.(/^DEF-Cloth\./);if(actor.metadata)actor.metadata.rikaNewPending=false;world.v03?.rebindPlayerAuras?.();return;}}
      made?.dispose();
      if(actor.metadata?.rikaNewPending)actor.metadata.rikaNewPending=false;
      world.v03?.rebindPlayerAuras?.();
    }catch(error){made?.dispose();if(actor.metadata?.rikaNewPending)actor.metadata.rikaNewPending=false;world.v03?.rebindPlayerAuras?.();console.warn('[new Rika]',error);}};
    // without a new body her old skin's pictures, without a sheath of hers the paint of the game's own; her cape, and the sword and shield of the record: nobody sees her put them on
    townServices?.putOn?.();
    const finish=()=>Promise.all([world.newRika?.rika?.cloak?.hung,equipment?.whole?.(),bare&&!world.newRika?oldSkin.clothe({scene:world.scene,container:body,source:bare}):null,bare&&!world.newRika?.rika?.sheath?warriorScabbard?.paint?.():null]);
    const paintHer=own=>{const generation=world.toolGeneration;return prepareModelShaders(world.newRika?{meshes:world.newRika.drawn}:body,{...own,includeInstanceVariants:!(versionRoute.edition==='moonforest-0.4'&&fastOn('load')),preparation:createBossPreparation({label:'player',scene:world.scene,isCurrent:()=>container===body&&world.toolGeneration===generation&&!world.scene.isDisposed}),shadows:world.shadows});};
    // Others are seen first (boot.js heroAway): she is put on when somebody needs her (v03/rika-new/later.js; boot.js needHero, boot-attract.js). A trip to another map keeps her as she is: only the land changes.
    if(wears&&world.v03?.heroAway===true)world.dressHero=dressLater({world,body,isCurrent:()=>container===body&&!world.scene.isDisposed,wear,finish,paint:()=>paintHer()});
    else{if(wears)await wear();await Promise.race([finish(),new Promise(resolve=>setTimeout(resolve,8000))]);}
    if(files?.soon.length)bringBehind(files.soon);
    $('#sword-select').disabled = !equipment; $('#shield-select').disabled = !equipment;
    $('#build-tag').textContent = isCave()?'CAVERN / 05':isPlains()?'PLAINS / 06':isForest()?'FOREST / 04':isVillage() ? 'VILLAGE / 03' : config.version || 'ARCHER / 01';
    $('#character-select').value = releaseSelectionValue(releaseEnabled,character,uiTestEnabled,world?.release);
    $('#character-name').textContent = isCave()?'Violet Vanguard v5':isPlains()?'Violet Vanguard · 대평원':isForest()?'Violet Vanguard v4':isVillage() ? 'Violet Vanguard v3' : isV2() ? 'Violet Vanguard v2' : isWarrior() ? 'Violet Vanguard' : 'Azure Elf';
    $('#character-subtitle').textContent = isCave()?'마녀의 동굴':isPlains()?'대평원':isForest()?'마물의 숲':isVillage() ? (world.environment.mode==='village-fixture'?`개발 배치 검수 · 실제 모델 ${world.environment.sourceAssets} / 25 · 빈 부지는 윤곽 표시`:'숲의 경계 마을') : isWarrior() ? '보랏빛 선봉의 전사' : '푸른 숲의 궁수';
    $('#character-eyebrow').textContent = isWarrior() ? 'THE VIOLET VANGUARD' : 'THE MOONLIT RANGER';
    $('.character-caption').textContent = isV2() ? '한손 베기 1타 ↔ 베고 찌르기 2타 · 길게: 심판 3타' : isWarrior() ? '이동하면 달리기 · J 또는 공격 버튼으로 찌르기·베기' : '가까운 허수아비를 자동으로 조준합니다.';
    $('.action-controls').hidden = false;
    $('.action-controls').dataset.character = isV2()?'warrior-v2':character;
    $('#run-button').hidden = isWarrior();
    if($('.secondary-actions')){$('.secondary-actions').hidden = isWarrior();
    $('#hit-button').hidden = isWarrior(); $('#death-button').hidden = isWarrior();}
    $('.keyboard-hint strong').textContent = tr(isWarrior() ? '달리기 이동' : '이동');
    $('.keyboard-hint small').textContent = tr(isV2() ? (world.gameplayV03?'J 공격 · 길게 심판 · F 짧게 밀치기 / 길게 방어 · Space 점프 · Shift 짧게 회피 / 길게 질주':'J 공격 · 길게 심판 · F 짧게 밀치기 / 길게 방어 · Space 짧게 회피 / 길게 질주') : isWarrior() ? 'J 공격 · 공격 후 이동 재개' : 'Shift 달리기 · J 공격');
    $('#attack-label').textContent = isWarrior() ? '검 공격' : '활 공격';
    $('#attack-hint').textContent = isV2() ? '짧게 일반 · 길게 심판 · J' : isWarrior() ? '길게 눌러 연속 검술 · J' : '길게 눌러 연사 · J';
    $('#attack-button').title = isV2() ? '짧게 누르면 일반 공격 · 0.45초 길게 누르면 심판의 검' : '길게 누르면 연속 공격';
    $('#attack-icon').setAttribute('d', isWarrior() ? 'M9 35 31 13 35 5 27 9 5 31m3-6 11 11m-10-5-5 5' : 'M12 5c21 7 21 27 0 34M12 5l11 17-11 17M5 22h34m-6-5 6 5-6 5');
    $('#guard-button').hidden = !isV2();
    $('#dodge-button').hidden = !isV2();
    $('#dodge-button').title=tr(world.gameplayV03?'짧게 누르고 떼면 회피 · 0.2초 이상 누르는 동안 질주 · Shift':'짧게 누르고 떼면 회피 · 0.2초 이상 누르는 동안 질주 · Space');
    if($('#jump-button')){$('#jump-button').hidden=!(isV2()&&world.gameplayV03);$('#jump-button').title=tr('점프 · 공중에서 한 번 더 누르면 이단 점프(습득 시) · Space');$('#jump-button').setAttribute('aria-label',tr('점프'));}
    $('#dodge-button').setAttribute('aria-label','회피, 길게 누르면 질주');
    $('#guard-button span').textContent = '방패 밀치기';
    $('#guard-button').title='짧게 누르고 떼면 방패 밀치기 · 0.2초 이상 누르는 동안 방어 · 스태미나 초당 5 · F';
    $('#guard-button').setAttribute('aria-label','방패 밀치기, 길게 누르면 방어 태세');
    canvas.setAttribute('aria-label', tr(isWarrior() ? '전사 3D 화면. WASD 달리기 이동. 좌클릭 또는 J: 짧게 일반 공격, 길게 강공격. 우클릭 드래그 회전, 휠 확대 축소.' : '궁수 3D 검수 화면. WASD 이동, J 공격, H 피격, K 쓰러짐, R 부활.'));
    if(isVillage()&&arrival){boss.combat.hp=Math.min(boss.playerMaxHp,arrival.hp);boss.potions.remaining=arrival.potions;}
    resetCamera();
    // First entry faces the warrior; an explicit portal arrival or saved
    // camera keeps its own orientation, preserving map continuity/resume.
    if(isV2()&&!arrival&&!resumePose&&!villageOverview&&!villageHorizon&&!elenaReviewMode){world.camera.alpha=Math.PI/2+actor.rotation.y-(config.forwardYaw||0);world.camera.beta=1.25;if(isVillage()&&world.gameplayV03)applyMinimapArrivalPose(actor,world.camera,input.panOffset,{destination:character,position:mapSpawn()});syncCameraFocus(0,{snap:true});}
    restoreMapCamera();turnToTwo(world.camera,actor.rotation.y); updateButtons();
    if(world.firstPicture)world.v03?.warmTitleActors?.();
    if(world.pendingNavigationWarm){await world.pendingNavigationWarm;world.pendingNavigationWarm=null;}
    await skyReady.catch(error=>console.warn('[sky]',error));loadMark('load:player-set-up');
    // 0.3: after M08 Vivian has taken Elena; she no longer waits in the cave (elena-fight.js).
    if(isCave()&&world.v03?.elenaResidentWanted?.()!==false){const phase=world.v03?.elenaRetryPhase?.()??1;await boss.activateResident(actor,{reset:true,phase});}
    await prepareElenaReview();world.authoredPlacements?.update(0,actor);
    loadDiagnostics.phase('screen');loadMark('load:screen');loadingView.stage('shaders',.45,.8,loadingGeneration);
    if(!world.dressHero)await paintHer({onProgress:(done,total)=>loadingView.stageProgress(done/total,loadingGeneration)});
    loadMark('load:player-shaders');loadingView.stage('effects',.8,1,loadingGeneration);
    // Keep the loading artwork through shader readiness and the first correctly
    // configured character/UI frame. Do not expose the legacy default scene.
    assertFrameHealthy();applyAdaptiveShadows();updatePlainsBoundaryAtmosphere(world,actor.position,true);syncCaveFog(true);world.scene.render();const monstersPrep=preloadMapMonsters();
    // Coins, things that drop, the soft shadow under feet: nobody sees them before the menu, so nobody waits for them if the list of this start's programs says so (program-queue.js; without one as before).
    const early=programQueueFor(engine)?.light===true,effects=withoutWaiting(engine,()=>Promise.all([chapterQuests?.prepareEffects?.(),world.actorContactShadows?.prepare?.(),...(world.firstPicture?[]:[world.goldLootView?.prepare?.(),townServices?.prepareDrops?.()])]));
    if(world.firstPicture)void menuStands().then(()=>Promise.all([world.goldLootView?.prepare?.(),townServices?.prepareDrops?.()]).catch(error=>console.warn('[start] late effects',error)));
    if(early)effects.catch(error=>console.warn('[start] effects',error));else await effects;loadMark('load:effects-ready');await monstersPrep;loadMark('load:monsters-ready');await waitForSceneReady(world.scene,{onProgress:progress=>{assertFrameHealthy();loadingView.preparing(progress,loadingGeneration);}});
    loadMark('load:scene-ready');
    assertFrameHealthy();applyRenderQuality();world.scene.render();ready=true;audio.setEnvironment(character);updateButtons();render(0);const land=withoutPictures(world.look?.settled(LAND_WAIT));
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    assertFrameHealthy();
    loadDiagnostics.finish();loadMark('load:first-frames');
    mapResourceInspector.captureReady();
    if(world.villageStreaming)world.villageStreaming.active=true;await land;loadMark('load:land');await settleWorldBehindCover();assertFrameHealthy();
    world.v03Remaster?.apply?.({instantWeather:true});world.look?.syncOptions?.();applyRenderQuality();render(0);
    loadMark('load:complete');endAhead();
    loadingView.reveal(loadingGeneration);showMinimap();
    if(typeof programQueueFor==='function')programQueueFor(engine)?.trickle?.();
    if (!motionSpeedControls.isOpen()) canvas.focus({ preventScroll: true });
    frameLoop?.invalidate();
  } catch (error) {
    originalTextureRetry.hidden=!playerTextureSettings.noteFailure(playerTextureSelection,error);
    loadDiagnostics.finish(error.message);
    ready=false;loadingAsset=false;if(frameLoop){frameLoop.loadingFailed=true;frameLoop.setPaused(true);}audio.setSuspended(true);
    console.error('[Archer asset load]', error);
    const timedOut=error.name==='TimeoutError'||/시간.*초과/.test(error.message);
    world.cancelResourceDownloads?.();
    loadingView.fail(frameFailure?'게임 실행이 중단되었습니다':timedOut?'불러오기 시간이 초과되었습니다':'캐릭터를 불러오지 못했습니다',frameFailure?'다시 불러오기를 눌러 주세요. '+frameFailure.message:timedOut?'준비 작업의 응답이 없어 중단했습니다. 아래 버튼으로 다시 시도해 주세요.':'아래 오류 내용과 진단 복사 버튼으로 기록을 전달할 수 있습니다.',{error:frameFailure??error,phase:loadDiagnostics.snapshot()?.failedPhase??'startup'});
    equipment?.dispose(); equipment = null;
    heroShade?.dispose();heroShade=null;heroNet?.dispose(true);heroNet=null;heroGearNet?.dispose(true);heroGearNet=null;if (container) container.dispose(); container = null;
    bodyAhead?.then(late=>late?.dispose(),()=>{}); // read in for a load that has failed since
    updateButtons();
  } finally { world.firstPicture=false;noteFirstFiles();if(!ready||!versionRoute.edition)audio.holdEffects(false);releaseLoadCover?.();if(preparationCovered())programQueueFor(engine)?.flush();loadingAsset = false; $('#character-select').disabled = false;if(ready){world.storyboardEvents?.emit('map-enter',{mapId:world.mapId});if(!world.storyboardOpening&&!world.storyboardGameStarted){world.storyboardGameStarted=true;world.storyboardEvents?.emit('game-start',{mapId:world.mapId});}mapTransition?.recover();reconcilePlayback();world.developmentCinema?.notifyReady();world.developmentEditor?.notifyReady?.();world.authoringNavigation?.notifyReady();} }
}

async function retryLoading(){
  if(loadingView.retryPageIfRequired(location))return;
  if(loadingAsset||mapTransition?.busy)return;
  // 0.3 on: the story, the party and the HUD had been stopped with the game, and loading the hero alone left him in an empty dark map
  // with no quest (seen 2026-12-24). The page begins anew; the record is saved.
  if(frameFailure&&versionRoute.edition){void runBeforePageReload().finally(()=>location.reload());return;}
  if(mapTransition?.failed&&!frameFailure)await mapTransition.retry();
  else await loadCharacter();
}

let domainBarrierToastAt=-Infinity;
function notifyDomainBarrierIfBlocked(prevBlockedAt){
  const arena=world?.navigation?.domainArena;
  if(!world?.elenaDomainActive||!arena||arena.lastBlockedAt===prevBlockedAt)return;
  const now=performance.now();
  if(now-domainBarrierToastAt<2600)return;
  domainBarrierToastAt=now;
  toast(t('toast.domainBarrier'));
}
function constrainPlayerPosition(previous){
  const radius=playerDimensions(actor).moveRadius;
  const limit=movementLimit(previous);
  const prevBlockedAt=world.navigation?.domainArena?.lastBlockedAt;
  // 0.3: people and living monsters are bodies (src/v03/body-block.js); the map's solids are solved after them.
  if(world.gameplayV03)world.v03?.blockBodies?.(actor.position,previous,world.riding?.active?Math.max(.64,radius):radius);
  if(world.riding?.active||!jumpSurfaces?.constrain(world,actor.position,previous,controller?.jump,radius,limit))
    world.navigation.constrain(actor.position,previous,world.riding?.active?Math.max(.64,radius):radius,limit);
  notifyDomainBarrierIfBlocked(prevBlockedAt);
  if(world.mapId==='village')clampVillageExit(actor.position,previous);
}

async function prepareElenaReview(){
  elenaReview=null;
  if(!isCave()||!['saint','witch','battle'].includes(elenaReviewMode))return;
  if(elenaReviewMode==='witch'){boss.residentPhase=2;await boss.activateResident(actor);}
  const resident=boss.encounters.find(e=>e.kind==='elena');if(!resident)return;
  actor.position.set(29,0,-21.5);world.terrain.place(actor.position);actor.rotation.y=Math.PI;
  if(elenaReviewMode!=='battle'){elenaReview=resident;resident.reviewMode=true;resident.reviewMovement={x:0,z:0};}
  world.camera.alpha=Math.PI/2;world.camera.beta=1.25;world.camera.radius=8.5;
  world.camera.setTarget(resident.actor.position.add(new Vector3(0,resident.reviewFocusHeight??1.1,0)));
  toast(elenaReview?'엘레나 검수 · WASD/스틱 이동 · 좌클릭/J/공격 버튼으로 마법 · 카메라 회전 가능':'엘레나 2단계 전투 검수 · 성녀를 쓰러뜨리면 광폭화합니다');
}

function updateHealthBars() {
  // 0.3 story shots (the ambush) show no health bars.
  bossBarOptions.playerPosition=actor?.position;
  bossHealthBars.update(world.scene,world.v03?.story?.sceneActive||world.scene?.metadata?.toldScene?EMPTY_LIST:world.v03?.healthBars?.(boss.encounters)??boss.encounters,screenProjection,bossBarOptions);
  let nearGiant=ready&&isV2()&&world.cave&&boss.playerHp>0;
  if(nearGiant){nearGiant=false;const list=boss.encounters;for(let i=0;i<list.length;i++){const enemy=list[i];if(enemy.active&&enemy.phase===2&&enemy.brain.hp>0&&enemy.renderVisible!==false&&enemy.fogVisible!==false&&Vector3.DistanceSquared(actor.position,enemy.actor.position)<=6.5*6.5){nearGiant=true;break;}}}
  const markerClear=nearGiant&&cavePlayerMarkerClear(world.terrain,world.camera.globalPosition,actor.position);
  const state=playerBarState,marker=playerBarMarker;
  state.visible=ready&&isV2();state.actor=actor;state.head=playerHead;state.hp=boss.playerHp;state.maxHp=boss.playerMaxHp;state.stamina=controller?.stamina??100;state.maxStamina=controller?.maxStamina??100;
  marker.enabled=nearGiant&&!world.firstPerson?.active&&!world.v03?.staged;marker.clearToPlayer=markerClear;marker.groundY=actor?world.terrain.heightAt(actor.position.x,actor.position.z):0;
  playerHealthBar.update(world.scene,state,screenProjection);
  state.actor=state.head=null; // the bars only read the nodes during update
}
// Reused every frame: both bars read them during update and keep only plain values.
const EMPTY_LIST=Object.freeze([]),bossBarOptions={playerPosition:null};
const playerBarMarker={enabled:false,clearToPlayer:false,groundY:0},playerBarState={visible:false,actor:null,head:null,hp:0,maxHp:0,stamina:100,maxStamina:100,marker:playerBarMarker};

const caveFogOptions={force:false,encounters:EMPTY_LIST};
function syncCaveFog(force=false){if(actor&&!actor.isDisposed()&&world.caveFog){caveFogOptions.force=force;caveFogOptions.encounters=boss?.encounters??EMPTY_LIST;world.caveFog.update(actor,elapsed,caveFogOptions);caveFogOptions.encounters=EMPTY_LIST;}}
// render() scratch, reused every frame (the ready branch): each receiver reads (destructures) it during the call and keeps nothing.
// 0.4: under a painting that fills the screen the world goes on but is not drawn (covered-world.js, ?fast-cover=0).
const coveredWorld=versionRoute.edition==='moonforest-0.4'?createCoveredWorld({canvas,redraw:draw=>{if(!ready||!world?.scene)return;try{world.v03?.beforeRender?.();draw();}finally{world.v03?.afterRender?.();}}}):null;
const renderLimitState={busy:false,quality:null,thermalRest:false,overlayOpen:false,restFps:60,activeCap:null};
const thermalSampleState={active:false,told:false,workMs:undefined,adaptiveLevel:0,domainActive:false};
const chainRunTransition={clipTime:0,loop:true,blendDuration:.12};
const playerAudioState={character:'',position:null,duration:1,clipTime:0,strideScale:1,mounted:false};
const ATTACK_STATES=new Set(['attack','moveAttack','slash','judgment','shieldPush']);
const WARRIOR_LABELS=Object.freeze({ idle:'대기', run:'달리기', attack:'찌르기·베기' });
let attackChargeShown;
// The gold path test reads world at call time, as the per-frame arrow did.
function goldPathClear(a,b){return !world.navigation||world.navigation.segmentClear(a,b,0,true);}
// The archer's target label is rebuilt only when the name or the hit count changes.
let archerLabelName,archerLabelHits,archerLabelText=null;
function archerTargetLabel(target){
  if(archerLabelText===null||target.name!==archerLabelName||target.hits!==archerLabelHits){archerLabelName=target.name;archerLabelHits=target.hits;archerLabelText=`${target.name} · 명중 ${target.hits}`;}
  return archerLabelText;
}

// 0.3 first person only in free play on foot outside the cave; anything that frames
// the camera itself (cutscene, dialogue, riding, menu, map change, death) returns to third person.
function firstPersonAllowed(){
  const v=world?.v03;
  return !!(ready&&isV2()&&v?.playing&&!v.party?.on&&!v.blocksGame&&!v.cameraFocus&&!v.story?.sceneActive&&!v.story?.scenePending&&!v.story?.dialogueOpen&&
    !world.riding?.blocksFirstPerson&&!controller?.dead&&!controller?.captured&&!characterMenu?.open&&!characterMenuOpening&&
    !loadingAsset&&!mapTransition?.busy&&!world.toolLease?.active&&!elenaReview&&!villageOverview&&!boss?.grab?.active);
}
// The follow options ride on cameraFollow like panTarget (no per-frame objects); follow() reads them at once.
function syncCameraFocus(dt,options){
  if(!actor||actor.isDisposed()||!cameraPitch)return;
  const eye=world.firstPerson?.update(dt);
  if(eye){cameraPitch.follow(eye,dt,cameraFollow.eyeFollow??={snap:true,exact:true});world.firstPerson.limitPitch();return;}
  // 0.3 cutscenes may frame another point (a snarling wolf, the driver).
  const scripted=world.v03?.cameraFocus??null;
  const target=cameraFollow.panTarget??=new Vector3();
  if(isVillage()&&villageOverview)target.setAll(0);
  else if(scripted)target.set(scripted.x,scripted.y,scripted.z);
  else if(elenaReview){target.copyFrom(elenaReview.actor.position);target.y+=elenaReview.reviewFocusHeight??1.45;}
  else{
    const enemy=(!world.v03Longsword?.active&&cameraFollow.settings.followMotion)?boss?.nearestTarget(actor.position):null;
    target.copyFrom(cameraFollow.focus(actor,playerHead,enemy?.actor.position,world.camera.radius,world.riding?.active));
    world.riding?.easeFocus?.(target,playerHead,world.camera.radius,cameraFollow.stableFocusHeight,cameraFollow.lowered);
    // 0.3 cave lake jumping: keep camera horizon steady when feet cross deep water gaps
    // (actor.position.y drops to lakebed while jump.height holds the true world foot altitude).
    if(world.gameplayV03&&world.cavePlatforms?.active&&controller?.jump?.flying&&controller.jump.height>1.8){
      const airTargetY=actor.position.y+controller.jump.height-.9+(cameraFollow.stableFocusHeight??1.45);
      if(airTargetY>target.y)target.y=airTargetY;
    }
    // 0.3 jump: a smoothed share of the height and the landing kick, never the raw bob.
    if(jumpPose)target.y+=jumpPose.cameraOffset(cameraFollow.settings.followMotion);
  }
  const focusBias=!scripted&&!elenaReview&&world.gameplayV03?world.v03?.cameraFocusOffset:null;
  let focusActive=false;
  if(focusBias&&focusBias.weight>0){
    if(input?.cameraPointers?.size>0||input?.mousePointer!=null)world.v03.cancelCameraFocusOffset?.();
    else{
      focusActive=true;
      const w=focusBias.weight;
      target.x+=(focusBias.x-target.x)*w;
      target.y+=(focusBias.y-target.y)*w;
      target.z+=(focusBias.z-target.z)*w;
    }
  }
  const pan=input?.panOffset;
  if(pan){target.x+=pan.x;target.y+=pan.y;target.z+=pan.z;}
  // Keep signature finish focus tracking on real time so hit-stop/slow-mo never stalls and snaps the camera.
  const focusDt=focusActive&&Number.isFinite(options?.realDt)&&options.realDt>0?options.realDt:dt;
  const pitchFollow=cameraFollow.pitchFollow??={snap:false,exact:false};pitchFollow.snap=options?.snap||scripted?.snap===true;pitchFollow.exact=!!scripted;
  cameraPitch.follow(target,focusDt,pitchFollow);
  const caveCamera=world.caveCamera;
  if(caveCamera){const caveFollow=cameraFollow.caveFollow??={stable:false,exact:false,snap:false};caveFollow.stable=!cameraFollow.settings.followMotion;caveFollow.exact=!!scripted;caveFollow.snap=scripted?.snap===true;caveCamera.follow(target,focusDt,caveFollow);}
  const outdoorCamera=world.outdoorCamera;
  if(outdoorCamera){const outdoorFollow=cameraFollow.outdoorFollow??={exact:false,bodyScale:1};outdoorFollow.exact=!!scripted;outdoorFollow.bodyScale=playerDimensions(actor).ratio;outdoorCamera.follow(target,focusDt,outdoorFollow);}
}

function render(dt) {
  if(contextRecovery?.blocked)return;
  if(mapDeparture?.departing)return;
  // Kept on world like nextMapPrefetch; begin() destructures it.
  const frameWork=world.frameWorkState??={active:false,frameId:0,generation:0};frameWork.active=ready&&!loadingAsset&&!mapTransition?.busy;frameWork.frameId=engine.frameId;frameWork.generation=world.toolGeneration??0;
  setFrameWorkContext(world.scene,frameWork);
  world.v03?.update(dt);
  world.riding?.updateAvailability();
  // The buttons are taken away while somebody talks; what lives around them goes on all the same (user 2026-12-28: the cat stopped with the talk).
  if(world.chapterResidents&&!mapTransition?.busy){const story=world.v03?.story,away=story?.sceneActive||(document.hidden&&!playsHidden())||!boss?.playerAlive;world.chapterResidents.update(dt,world.v03?.playing,away||input?.suspended&&story?.chatting!==true,!away);}
  if(world.v03&&(shownGreatAttack||controller?.action?.greatAttack)&&(!world.v03.playing||world.v03.story?.sceneActive||world.v03.story?.dialogueOpen||world.v03.blocksGame))interruptGreatAttack();
  // 0.3 slow motion (short, story-driven): the rest of the frame runs scaled.
  const realDt=dt;
  dt*=world.v03?.timeScale??1;
  world.storyboardOpening?.update();
  world.storyboardEvents?.update();
  if(world.storyboardDeathPlayback){const events=world.storyboardEvents?.inspect();if(!events||!events.active&&!events.queued){world.storyboardDeathPlayback=false;deathScreen.show();return;}}
  if(world.storyboardExitPending){const events=world.storyboardEvents?.inspect();if(!events||!events.active&&!events.queued){world.storyboardExitPending=false;world.showGameExit?.();return;}}
  // The live storyboard exists only with a saved opening or the tools: test it first (the checks are reads, inspect() builds an object).
  if(world.developmentStoryboardLive&&(ready||world.toolLease?.active)&&!loadingAsset&&!mapTransition?.busy&&!world.storyboardOpening?.blocksStoryboard&&!world.storyboardEvents?.inspect().active)world.developmentStoryboardLive?.update();
  if(ready&&!loadingAsset&&!mapTransition?.busy&&world.authoringReadyGeneration!==(world.toolGeneration??0)){
    world.authoringReadyGeneration=world.toolGeneration??0;world.developmentEditor?.notifyReady?.();world.developmentCinema?.notifyReady();world.authoringNavigation?.notifyReady();void world.restoreNpcActors?.();
  }
  if(world.toolLease?.active){
    world.lowerFraming?.reset?.(world.camera,world.scene);
    world.plainsDecor?.updateLeaves(0,null,false);world.sceneryStrikes?.clear();
    simulateFrame=false;boss?.combat?.passiveRecovery?.reset();world.toolLease.update(dt);
    if(!world.toolLease?.active)return;
    world.camera.update();world.camera.getViewMatrix();world.camera.getProjectionMatrix();
    const toolFocus=world.camera.getTarget();
    world.villageVisibility?.update(world.camera.globalPosition,toolFocus,dt);world.treeOcclusion?.update(world.camera.globalPosition,toolFocus,dt,playerDimensions(actor));
    world.lighting.follow(toolFocus);world.scene.render(false);return;
  }
  if(cinematicAuthoringPreview){
    world.lowerFraming?.reset?.(world.camera,world.scene);
    world.plainsDecor?.updateLeaves(0,null,false);world.sceneryStrikes?.clear();
    simulateFrame=false;boss?.combat?.passiveRecovery?.reset();const focus=world.camera.getTarget();
    world.villageVisibility?.update(world.camera.globalPosition,focus,dt);world.treeOcclusion?.update(world.camera.globalPosition,focus,dt,playerDimensions(actor));world.lighting.follow(focus);world.scene.render(false);return;
  }
  simulateFrame=dt>0&&!world.storyboardOpening?.blocksGame&&!world.storyboardExitPending&&!world.v03?.blocksGame;
  if(!simulateFrame){world.plainsDecor?.updateLeaves(0,null,false);world.sceneryStrikes?.clear();}
  if(!simulateFrame||!ready||loadingAsset||mapTransition?.busy)boss?.combat?.passiveRecovery?.reset();
  if(!simulateFrame&&world.v03?.stageHidden&&(coveredFrames=(coveredFrames+1)%12)!==0)return;
  // Behind the title's curtain: one frame of four, with the time of the others.
  if(world.v03?.worldUnseen){unseenDt+=dt;if((coveredFrames=(coveredFrames+1)%4)!==0)return;dt=Math.min(.1,unseenDt);unseenDt=0;}else unseenDt=0;
  if(world.coveredDraw&&loadingAsset&&(!ready||world.coveredDraw.waits>0)){world.coveredDraw.held=(world.coveredDraw.held|0)+1;return;}
  if(!simulateFrame){syncCameraFocus(0);if(!world.v03?.blocksGame){world.v03Remaster?.apply?.();world.look?.update?.(0);}world.caveCamera?.beginFrame();world.outdoorCamera?.beginFrame();if(typeof syncLowerFraming==='function')syncLowerFraming(0,true);syncCaveFog();world.scene.render(!(world.caveCamera?.applied||world.outdoorCamera?.applied));screenProjection.beginFrame();updateStaminaNotice();updateHealthBars();goldLootView.project(screenProjection);world.outdoorCamera?.endFrame();world.caveCamera?.endFrame();return;}
  const framePreludeStart=frameDiagnostics.mark();
  elapsed += dt;
  world.tick(elapsed);
  let remasterMeadowPos=actor?.position,remasterWeatherPos=null;
  const scriptedFocus=world.v03?.cameraFocus;
  if(scriptedFocus&&Number.isFinite(scriptedFocus.x)&&Number.isFinite(scriptedFocus.z)){
    const focusPos=world._cutsceneMeadowPos??=(new Vector3());
    focusPos.set(scriptedFocus.x,Number.isFinite(scriptedFocus.y)?scriptedFocus.y:0,scriptedFocus.z);
    remasterMeadowPos=focusPos;
    const wPos=world._cutsceneWeatherPos??=(new Vector3());
    const eye=world.camera?.globalPosition;
    const dx=eye?focusPos.x-eye.x:0,dy=eye?focusPos.y-eye.y:0,dz=eye?focusPos.z-eye.z:0;
    const dist=Math.hypot(dx,dy,dz);
    if(eye&&dist>14){const k=10/dist;wPos.set(eye.x+dx*k,eye.y+dy*k-3,eye.z+dz*k);}
    else wPos.copyFrom(focusPos);
    remasterWeatherPos=wPos;
  }
  const remasterTickOpts=world._remasterTickOpts??={playing:true,realDt:0,weatherPos:null};
  remasterTickOpts.playing=world.v03?.playing!==false;
  remasterTickOpts.realDt=realDt;
  remasterTickOpts.weatherPos=remasterWeatherPos;
  world.v03Remaster?.tick(elapsed,dt,remasterMeadowPos,remasterTickOpts);
  world.look?.update(dt);
  if(world.dayCycle&&world.v03?.playing!==false)world.dayCycle.update(dt);
  world.effectWorld?.update(dt);
  if(world.sceneryStrikes){
    if(world.v03?.playing&&ready&&!loadingAsset&&!mapTransition?.busy&&!world.v03.story?.sceneActive){
      world.sceneryStrikes.update(dt,actor.position,boss);world.destruction?.update(dt);
    }
    else world.sceneryStrikes.clear();
  }
  training.update(dt);
  if(!isWarrior())projectiles.update(dt);
  if (ready) {
    if(isV2()){
      const beforeRecoil=recoilBefore.copyFrom(actor.position);
      const recoiled=boss.playerReaction.update(dt,actor);
      if(world.v03?.titleFight){boss.playerReaction.flashRemaining=0;staminaFeedback.reset(controller);applyHitFlash(container.meshes,0);}
      else{staminaFeedback.advance(dt);applyPlayerFlash(container.meshes,boss.playerReaction,staminaFeedback);}
      if(recoiled)constrainPlayerPosition(beforeRecoil);
      boss.combat.v02Impact?.advance(dt,actor,constrainPlayerPosition);
    }
    const askedMovement=world.v03?.pilotMovement??(allowed('move')?input.value():NO_MOVEMENT),rawMovement=world.v03?.party?.on?world.v03.party.steer(askedMovement,NO_MOVEMENT):askedMovement;
    if(elenaReview){
      const length=Math.hypot(rawMovement.x,rawMovement.y),direction=length>.08?dodgeDirection(rawMovement,world.camera.alpha,elenaReview.actor.rotation.y):NO_DIRECTION;
      // Written in place: prepareElenaReview gives the review its own object and elena-encounter.js only reads it.
      const review=elenaReview.reviewMovement;review.x=direction.x*Math.min(1,length);review.z=direction.z*Math.min(1,length);review.run=rawMovement.run||controller.runToggled;
    }
    // The frame adds fields to its movement. A zero intent (locked or halted) uses one reused object instead of a
    // fresh one; worldX/worldZ are read only by the jump, which sets them below first. Stick input keeps its own object.
    const halted=elenaReview||(boss?.active&&!boss.playerAlive),movement=halted||rawMovement===NO_MOVEMENT?frameMovement:rawMovement;
    if(movement===frameMovement){movement.x=0;movement.y=0;movement.run=halted?undefined:false;}
    if(world.riding?.active&&allowed('move')&&!input.suspended)world.riding.steerGallop(movement,world.camera.alpha,dt);
    if(boss?.active&&!boss.playerAlive)cancelAttackInput();
    input.dodgeSprintGesture?.advance(dt);
    movement.alive=!controller.dead&&boss.playerHp>0;
    movement.backpedal=!!(world.gameplayV03&&isV2()&&!world.riding?.active&&!world.v03?.pilotMovement&&!elenaReview&&!controller.sprintHeld&&cameraFollow.settings.backpedal&&isBackpedalInput(movement.x,movement.y));
    movement.backpedalPeaceful=!(boss?.combatCount>0||world.villageDoppelganger?.active||world.v03?.party?.active==='elena');
    // 0.3 jump: the stick in world axes (the same mapping as the run below), for air steering.
    if(controller.jump){const a=world.camera.alpha,mx=movement.x||0,my=movement.y||0;movement.worldX=-Math.cos(a)*my+Math.sin(a)*mx;movement.worldZ=-Math.sin(a)*my-Math.cos(a)*mx;}
    // 0.3 shield guard locomotion: project camera-relative input onto actor forward/right just like swordsmanship stance.
    if(world.gameplayV03&&isV2()&&(controller.guarding||controller.shieldPending)){
      const a=world.camera.alpha,mx=movement.x||0,my=movement.y||0;
      const cfX=-Math.cos(a),cfZ=-Math.sin(a),crX=-cfZ,crZ=cfX;
      const wdX=cfX*my+crX*mx,wdZ=cfZ*my+crZ*mx;
      const yaw=actor.rotation.y-(config.forwardYaw||0);
      const afX=Math.sin(yaw),afZ=Math.cos(yaw),arX=-afZ,arZ=afX;
      movement.guardLocalFwd=wdX*afX+wdZ*afZ;
      movement.guardLocalRight=wdX*arX+wdZ*arZ;
    }else{movement.guardLocalFwd=undefined;movement.guardLocalRight=undefined;}
    // 0.3 Chain of Light: before the warrior's own step, so a chain flight's height shows this frame.
    world.v03?.chainFrame?.(dt);
    // 0.3 Medieval Swordsmanship Mode (when ON + shield unequipped) + Village Doppelganger Duel:
    const lsActive=world.v03Longsword?.stepBeforeAnim?.(dt,movement)===true;
    const playerControllerStart=frameDiagnostics.mark();
    const result = controller.update(dt, lsActive ? NO_MOVEMENT : movement);
    // 0.4: the normal attack with the longsword is four cuts from guard to guard (longsword-review/tap-cuts.js): she stands under them, no clip of a swing plays.
    const lsTap=world.v03Longsword?.tapBeforeAnim?.(dt,result,controller.durations)===true;
    if(world.v03&&shownGreatAttack&&result.greatAttack!==shownGreatAttack)clearGreatAttack();
    frameDiagnostics.measure('playerControllerMs',playerControllerStart);
    // 0.3: a chain flight's high fall lands in a roll in its travel direction (warrior-v2.js startBreakfall).
    if(controller.breakfallSerial!==undefined&&controller.breakfallSerial!==breakfallSeen){
      breakfallSeen=controller.breakfallSerial;
      if(result.rollFrom!=null){rollDirection={x:controller.breakfallX,z:controller.breakfallZ};actor.rotation.y=Math.atan2(rollDirection.x,rollDirection.z);}
    }
    if(isV2()&&result.rollFrom!=null){
      const beforeRoll=rollBefore.copyFrom(actor.position);
      const distance=(dodgeDistanceAt(result.rollTo,config.dodge)-dodgeDistanceAt(result.rollFrom,config.dodge))*playerDimensions(actor).ratio;
      actor.position.x+=rollDirection.x*distance;actor.position.z+=rollDirection.z*distance;
      const prevBlockedAt=world.navigation?.domainArena?.lastBlockedAt;
      constrainDodge(actor.position,beforeRoll,world.navigation,boss.encounters,movementLimit(beforeRoll),playerDimensions(actor));
      notifyDomainBarrierIfBlocked(prevBlockedAt);
      // 0.3: a roll does not pass through people either (monsters keep constrainDodge's own clearance); solids once more after it.
      if(world.gameplayV03&&world.v03?.blockBodies?.(actor.position,beforeRoll,playerDimensions(actor).rollRadius,false)>0)world.navigation.constrain(actor.position,beforeRoll,playerDimensions(actor).moveRadius,movementLimit(beforeRoll));
      if(world.mapId==='village')clampVillageExit(actor.position,beforeRoll);
    }
    if(isV2()){
      $('#attack-button').classList.toggle('is-charging',result.chargeProgress>0);
      // This line is the only writer of --charge-progress: compare the number, format only on a change.
      const progress=result.chargeProgress||0;
      if(progress!==attackChargeShown){attackChargeShown=progress;$('#attack-button').style.setProperty('--charge-progress',String(progress));}
      if(!world.gameplayV03||elenaReview){
        text('#attack-label',elenaReview?'마법 시전':result.chargeProgress>0?'심판 준비':'검 공격');
        if(elenaReview)text('#attack-hint',elenaReview.phase===2?'5가지 패턴 순환 · J':'7가지 마법 모션 순환 · J');
      }
    }
    combatResult=result;
    questLive()?.strike(result,actor.position);
    const thermal=thermalGuard?.profile??null;
    const overlayOpen=!!world.v03?.story?.dialogueOpen||!world.v03?.playing||!!$('#motion-speed-dialog')?.open||!!townServices?.isOpen?.()||!!deathScreen?.isOpen?.();
    const busy=!!elenaReview||result.moving||result.state!=='idle'||result.chargeProgress>0||attackSources.size>0||input.cameraPointers.size>0||boss.combatCount>0||boss.loading||!!world.v03?.story?.cutActive||(paceSmoothOn()&&!!world.v03?.benchActive);
    renderLimitState.busy=busy;renderLimitState.quality=qualityMode;
    renderLimitState.thermalRest=!!thermal?.idleRest;
    renderLimitState.overlayOpen=overlayOpen;
    renderLimitState.restFps=thermal?.idleFpsCap??60;
    renderLimitState.activeCap=thermal?.activeFpsCap??null;if(framePace){framePace.stage=thermal?.stage??0;framePace.lean=thermal?.lean??0;}
    const frameLimit=renderActivity.limit(renderLimitState);
    if(engine.maxFPS!==frameLimit)engine.maxFPS=frameLimit;
    const nextRest=!!thermal?.idleRest&&renderActivity.resting(renderLimitState);
    if(nextRest!==thermalResting){thermalResting=nextRest;applyAdaptiveShadows();}
    const playerAnimationStart=frameDiagnostics.mark();
    world.chapterResidents?.pets?.restore();heroLife?.restore();world.v03Longsword?.restore?.();jumpPose?.restore();meleeAim?.restore();backpedalPose?.restore();warriorScabbard?.restore();playerGaze?.restore();meleeAimDt=dt;
    // 0.3 jump: a Blender jump clip (or the plunge's fallback clip) when one covers this frame.
    const jumpShown=jumpPose?.animation(result)??null;
    if(lsActive){
      const lsSprintClip=world.v03Longsword.useLowerWalkClip;
      animator.transition(lsSprintClip?'run':'idle',{loop:true,timeScale:lsSprintClip?world.v03Longsword.lowerWalkTimeScale:0.7,blendDuration:0.12});
    }else if(lsTap){
      animator.transition('idle',{loop:true,timeScale:0.7,blendDuration:0.12});
    }else if(!jumpShown&&result.state==='chainThrow'&&result.moving){
      chainRunTransition.clipTime=result.runClipTime;animator.transition('run',chainRunTransition);
    }else animator.transition(jumpShown?jumpShown.state:result.state==='chainThrow'?'shieldPush':result.state, jumpShown??result);
    const animDt=result.captured||result.staggered||result.hitStopped?0:dt;
    nativeRikaAnimSkipped=!lsActive&&!lsTap&&!jumpShown&&!(boss?.combatCount>0)&&!world.villageDoppelganger?.active&&!!world.newRika?.isNativePose?.(result,controller,warriorScabbard,world.v03Longsword);
    world.newRika?.noteAnimSkipped?.(nativeRikaAnimSkipped);
    if(nativeRikaAnimSkipped){animator.update(animDt,{skipWrite:true});nativeRikaCounts.animSkips++;}
    else animator.update(animDt);
    world.villageDoppelganger?.updateBeforeAnim?.(dt);
    frameDiagnostics.measure('playerAnimationMs',playerAnimationStart);
    const attacking = !result.captured&&!result.staggered&&ATTACK_STATES.has(result.state);
    if (attacking && !result.greatAttack?.charging && result.actionId !== shotActionId) {
      shotActionId = result.actionId;
      shotTarget = isWarrior() ? null : training.selectNearest(actor.position);
      hiddenArrowForAction = null;
      // 0.3: without a direction the strike turns to the foe being fought (the one hit or hitting), a chain to the foe of its first swing.
      const reachScale=result.greatAttack?STARFALL_REACH_SCALE:1;
      const waveTarget=world.v03?.waveAttackTarget?.(result,actor.position);
      const nearest=waveTarget??(isV2()?boss.nearestTarget(actor.position):null);
      const target=waveTarget??(nearest&&world.v03?.aimTarget?world.v03.aimTarget(actor.position,nearest,true,reachScale):nearest);
      strikeByInput=isV2()&&!movement.backpedal&&Math.hypot(movement.x||0,movement.y||0)>.08;
      if(waveTarget){
        const p=waveTarget.actor.position;
        faceStrike(Math.atan2(p.x-actor.position.x,p.z-actor.position.z)+(config.forwardYaw||0),result.state);
      }else if(strikeByInput){
        const d=dodgeDirection(movement,world.camera.alpha,actor.rotation.y);
        faceStrike(Math.atan2(d.x,d.z),result.state);
      }else if(target){
        const reach=strikeAimRange(target,world.v03?.aimReach,reachScale),distance=Vector3.Distance(actor.position,target.actor.position);
        if(result.greatAttack?distance<=reach:distance<reach){
          const point=result.greatAttack?target.actor.position:versionRoute.edition?meleeApproachPoint(target,meleeTargetPoint):meleeNeckPoint(target,meleeTargetPoint)??target.actor.position;
          faceStrike(Math.atan2(point.x-actor.position.x,point.z-actor.position.z),result.state);
        }
      }
      meleeAim?.begin(result,actor,target,!!versionRoute.edition);
    }
    // 0.3: the guard raised without a direction turns to that foe too (once, as it goes up).
    if(isV2()&&world.v03?.aimTarget){
      const guard=!!result.guarding&&!result.captured&&!result.staggered;
      if(guard&&!guardFaced&&Math.hypot(movement.x||0,movement.y||0)<=.08){
        const foe=world.v03.aimTarget(actor.position,boss.nearestTarget(actor.position),false);
        if(foe?.actor&&Vector3.Distance(actor.position,foe.actor.position)<Math.max(foe.meleeAimDistance??4,world.v03.aimReach??0))actor.rotation.y=Math.atan2(foe.actor.position.x-actor.position.x,foe.actor.position.z-actor.position.z);
      }
      guardFaced=guard;
    }
    // 0.3 light combo: the warrior steps into each swing (profile from the edition),
    // eased over the opening of the clip, stopping short of the locked foe.
    const lunge=world.v03?.lunge?.[result.state];
    if(isV2()&&lunge&&attacking&&result.actionId!=null&&!result.hitStopped&&!result.airborne){
      const target=world.v03.chainFoe;
      const step=strikeLungeStep(lungeState,actor,result,lunge,target,null,strikeByInput,playerDimensions(actor).ratio,controller.durations?.[result.state]||1,dt,true,world.v03.aimReach);
      if(result.cut)world.v03Longsword?.goesAhead?.(lungeState.left);
      if(step>1e-4){
        const yaw=strikeHeading(result.state);
        applyStrikeTravel(actor,result,yaw,step,world,boss.encounters,movementLimit(actor.position),playerDimensions(actor),world.mapId==='village'?clampVillageExit:null);
      }
    }
    const selectedTarget = controller.dead ? null : attacking ? shotTarget : isWarrior() ? null : training.selectNearest(actor.position);
    training.setSelected(selectedTarget);
    let sprintRequested=0,sprintActual=0;
    // Air travel clears solids only where the feet clear their actual top.
    if(result.airborne&&result.jump&&(result.jump.dx||result.jump.dz)){
      jumpBefore.copyFrom(actor.position);actor.position.x+=result.jump.dx;actor.position.z+=result.jump.dz;constrainPlayerPosition(jumpBefore);
      controller.jump.commitTravel(Math.hypot(result.jump.dx,result.jump.dz),Math.hypot(actor.position.x-jumpBefore.x,actor.position.z-jumpBefore.z));
    }
    if (result.moving) {
      const isGuardLocomotion=!!result.guardMove;
      // 0.3 camera turn 'follow' (settings): turn the view first so movement & actor heading stay aligned to screen forward in the same frame.
      // During shield-guard footwork (non-sprint), keep camera stable like swordsmanship stance so A/D strafes cleanly without spinning the camera.
      if(world.gameplayV03&&(!isGuardLocomotion||result.guardSprint)&&!input.cameraPointers?.size&&input.mousePointer==null&&!world.v03?.cameraFocus)followTurn(world.camera,movement.x,movement.y,result.movementDt??dt);
      // Module scratch vectors, the same arithmetic as clone/new/scale/add (moveStep holds one term at a time).
      const beforeMove=moveBefore.copyFrom(actor.position);
      const alpha = world.camera.alpha;
      const forward = moveForward.set(-Math.cos(alpha), 0, -Math.sin(alpha));
      const right = moveRight.set(-forward.z, 0, forward.x);
      const followAlign=!isGuardLocomotion&&world.gameplayV03&&cameraTurn()==='follow'&&!world.riding?.active&&!world.firstPerson?.active&&!world.v03?.pilotMovement&&!input.cameraPointers?.size&&input.mousePointer==null&&!world.v03?.cameraFocus;
      const direction = followAlign
        ? ((result.backpedaling || movement.y < -0.25) ? forward.scaleToRef(-1, moveDirection) : moveDirection.copyFrom(forward))
        : forward.scaleToRef(movement.y,moveDirection).addInPlace(right.scaleToRef(movement.x,moveStep)).normalize();
      const travelSpeed=world.riding?.active?world.riding.travelSpeed(result.speed):result.speed*(world.v03?.footPace??1);
      actor.position.addInPlace(direction.scaleToRef(travelSpeed * (result.movementDt??dt),moveStep));
      constrainPlayerPosition(beforeMove);
      const movedX=actor.position.x-beforeMove.x,movedZ=actor.position.z-beforeMove.z;
      sprintRequested=travelSpeed*(result.movementDt??dt);sprintActual=Math.hypot(movedX,movedZ);
      if(isGuardLocomotion){
        if(result.guardSprint){
          faceHeading(Math.atan2(direction.x,direction.z)+(config.forwardYaw||0),dt,12);
        }
        if(sprintActual>1e-5){
          const yaw=actor.rotation.y-(config.forwardYaw||0);
          const afX=Math.sin(yaw),afZ=Math.cos(yaw),arX=-afZ,arZ=afX;
          lastMoveLocalFwd=(movedX*afX+movedZ*afZ)/sprintActual;
          lastMoveLocalRight=(movedX*arX+movedZ*arZ)/sprintActual;
        }
      }else{
        const faceX=result.backpedaling?-direction.x:direction.x,faceZ=result.backpedaling?-direction.z:direction.z;
        if ((!attacking || !shotTarget)&&!world.v03?.chainAiming&&result.state!=='chainThrow') faceHeading(Math.atan2(faceX, faceZ) + (config.forwardYaw || 0), dt, followAlign ? 28 : 18);
        if(!result.backpedaling&&!followAlign)postRollFaceTime=0;
      }
    }
    if(result.state==='dodge'){wasDodgeRoll=true;postRollFaceTime=0;}
    else if(wasDodgeRoll){
      wasDodgeRoll=false;
      if(world.gameplayV03&&!controller.dead&&!result.captured&&!result.staggered&&!result.knockedDown&&!world.riding?.active&&!world.v03?.cameraFocus)postRollFaceTime=.28;
    }
    if(postRollFaceTime>0){
      postRollFaceTime=Math.max(0,postRollFaceTime-dt);
      if(lsActive||attacking||controller.dead||result.captured||result.staggered||result.knockedDown||world.riding?.active||world.v03?.cameraFocus||world.firstPerson?.active)postRollFaceTime=0;
      else if(!result.moving){
        const camA=world.camera.alpha;
        faceHeading(Math.atan2(-Math.cos(camA),-Math.sin(camA))+(config.forwardYaw||0),dt,24);
      }
    }
    controller.commitSprintMovement?.(sprintRequested,sprintActual);
    // Authored jump/roll poses remain local to the actor. Only its ground anchor
    // follows terrain; a boss holding or throwing the actor owns its altitude.
    if(!result.captured&&!boss.grab.active&&!world.v03?.holdsPlayer){
      if(jumpSurfaces&&controller.jump&&!world.riding?.active){
        if(jumpSurfaces.place(world,actor.position,controller.jump,dt)){
          result.jump=controller.jump.publish(dt);result.airborne=controller.jump.airborne;
        }
        if(world.gameplayV03&&world.cavePlatforms?.active){
          if(world.cavePlatforms.checkWaterRescue(dt,actor.position,controller.jump,jumpSurfaces,()=>audio.play('land',{volume:.55,rate:1.35}))){
            result.jump=controller.jump.publish(dt);result.airborne=controller.jump.airborne;
            toast('월광이 안전한 석판으로 되돌렸습니다');
          }
        }
      }else{if(jumpSurfaces?.navigation)jumpSurfaces.reset();world.terrain.place(actor.position);}
    }else if(jumpSurfaces?.supportSolid)jumpSurfaces.reset();
    if(jumpPose){
      jumpPose.face(controller.jump,dt,attacking||!!result.guarding);
      jumpPose.update(result,dt,jumpEffects);setPlayerGuardLift(jumpPose.strikeLift());
    }
    const moveSpeed=dt>0?sprintActual/dt:0;
    lastMoveDistance=sprintActual;
    world.riding?.afterMove(result,moveSpeed,dt);
    if(footDust){
      const grounded=isWarrior()&&!world.riding?.active&&!result.airborne&&!controller.airborne&&!result.captured&&!controller.dead&&!world.v03?.holdsPlayer;
      const dustStrength=!grounded?0:result.state==='dodge'?.88:moveSpeed>2.4?Math.min(.92,controller.sprinting?.62+(moveSpeed-4.5)/9:.26+(moveSpeed-2.4)/8):0;
      footDust.update(dt,dustStrength,{cave:isCave()});
    }
    if (attacking && shotTarget && !isWarrior()) {
      const aim = shotTarget.aimPoint;
      faceHeading(Math.atan2(aim.x - actor.position.x, aim.z - actor.position.z) - (config.attackYaw?.[result.state] || 0), dt);
    }
    // A strike, shield or roll retains its combat heading, including its chain target.
    if(world.firstPerson?.active&&!world.riding?.active&&!attacking&&!result.guarding&&!result.groggy&&!result.staggered&&!result.captured&&result.rollFrom==null)
      actor.rotation.y=world.firstPerson.heading()+(config.forwardYaw||0);
    for (let i = 0, events = result.events || EMPTY_LIST; i < events.length; i++) { const event = events[i]; if (event.type === 'release') {
      shootAtTarget(); hiddenArrowForAction = event.actionId;
    } else if (event.type === 'strike' && shotTarget && Vector3.Distance(actor.position, shotTarget.position) <= 1.65) {
      training.hit(shotTarget);
    } }
    if (arrowMesh) arrowMesh.visibility = attacking && hiddenArrowForAction === result.actionId ? 0 : 1;
    const actionAudioStart=frameDiagnostics.mark();
    const audioState=playerAudioState;audioState.character=character;audioState.position=actor.position;audioState.duration=animator.durations[result.state];audioState.clipTime=animator.active.get(result.state)?.clipTime;audioState.strideScale=playerDimensions(actor).ratio;audioState.mounted=world.riding?.active;
    actionAudio.player(result,dt,audioState);
    frameDiagnostics.measure('actionAudioMs',actionAudioStart);
    world.developmentActors?.beforeBattle(dt,actor);world.authoredMonsters?.beforeBattle(dt,actor);
    frameDiagnostics.measure('framePreludeMs',framePreludeStart);
    if(boss)gameplayTrail()?.sample(dt,world.mapId,boss.encounters,boss.playerHp);
    if(boss)boss.profile=frameDiagnostics.collecting?(boss.profile??{}):null;const bossUpdateStart=frameDiagnostics.mark();boss?.update(dt,actor);frameDiagnostics.measure('bossUpdateMs',bossUpdateStart);if(boss?.profile){const p=boss.profile;frameDiagnostics.set('bossNearMs',p.nearMs);frameDiagnostics.set('bossFarMs',p.farMs);frameDiagnostics.set('bossSeparationMs',p.separationMs);frameDiagnostics.set('bossPostMs',p.postMs);frameDiagnostics.set('bossMaxOneMs',p.maxMs);frameDiagnostics.set('navGridMs',p.navGridMs);frameDiagnostics.set('navPathMs',p.navPathMs);}actionAudio.boss(boss,dt);
    world.developmentActors?.afterBattle(actor);world.authoredMonsters?.afterBattle(actor);
    boss?.combat?.recover?.(dt,actor,boss.onDamage,!controller.dead&&boss.playerHp>0);
    townServices?.tick(dt);
    const collected=goldLoot.update(dt,actor.position,isV2()&&!controller.dead&&boss.playerAlive&&!controller.captured,goldPathClear);
    if(collected.length){const amount=collected.reduce((sum,drop)=>sum+drop.amount,0);damageNumbers.show(actor.position.add(new Vector3(0,playerDimensions(actor).goldHeight,0)),`+${amount} G`,false,'gold');audio.play('gold_pickup');}
    goldLootView.sync(goldLoot.drops);
    // worldUpdateMs stays the whole block; the four parts name where a long one went
    // (S23 2026-11-25: 226 ms and 98 ms frames here, part unknown). Marks are null when not recording.
    const cameraSyncOptions=cameraFollow.syncOptions??={realDt:0};cameraSyncOptions.realDt=realDt;
    const worldUpdateStart=frameDiagnostics.mark();syncCameraFocus(dt,cameraSyncOptions);
    {const lift=!!(world.v03?.playing&&actor&&boss&&!world.v03.cameraFocus&&!world.firstPerson?.active&&!mapTransition?.busy);
     if(lift){foeLiftFocus.copyFrom(actor.position);foeLiftFocus.y+=playerDimensions(actor).chestHeight;}
     foeLift.update(world.camera,foeLiftFocus,boss?.encounters,dt,lift);}
    world.caveCamera?.beginFrame();
    world.outdoorCamera?.beginFrame();
    syncLowerFraming(realDt,false);
    if(isVillage()){world.camera.getViewMatrix();world.camera.getProjectionMatrix();}
    updatePlainsBoundaryAtmosphere(world,actor.position);world.lighting.follow(actor.position);
    frameDiagnostics.measure('worldCameraMs',worldUpdateStart);
    const worldRangeStart=frameDiagnostics.mark();
    for(let i=0,list=boss.encounters;i<list.length;i++)list[i].updateRenderRange(world.camera.globalPosition);
    syncCaveFog();
    frameDiagnostics.measure('worldRangeMs',worldRangeStart);
    const worldOcclusionStart=frameDiagnostics.mark();
    world.treeOcclusion?.update(world.camera.globalPosition, actor.position, dt,playerDimensions(actor),world.v03?.director?.active===true,world.v03?readLens(world.camera,engine.getAspectRatio(world.camera),treeLens):null);
    frameDiagnostics.measure('worldOcclusionMs',worldOcclusionStart);
    const worldVisibilityStart=frameDiagnostics.mark();
    world.villageVisibility?.update(world.camera.globalPosition, actor.position, dt);world.meadow?.update(world.camera.globalPosition,dt);
    frameDiagnostics.measure('worldVisibilityMs',worldVisibilityStart);
    frameDiagnostics.measure('worldUpdateMs',worldUpdateStart);
    const hudUpdateStart=frameDiagnostics.mark();
    if(!world.gameplayV03){
      text('#state-label', result.captured?boss.grab.label:result.groggy?'그로기 · 행동 불가':result.staggered?'피격 · 경직':result.guarding?'방어 태세':result.chargeProgress>0?'심판 준비':isV2() ? V2_LABELS[result.state] : isWarrior() ? WARRIOR_LABELS[result.state] : STATE_LABELS[result.state]);
      if(lastDisplayedSpeed!==result.speed){lastDisplayedSpeed=result.speed;text('#speed-label', `${result.speed.toFixed(2)} m/s`);}
      text('#target-label', isV2() ? '검·방패 장착 · 검술 3종 / 방패 밀치기' : isWarrior() ? '검·방패 장착 · 달리기 / 찌르기·베기' : selectedTarget ? archerTargetLabel(selectedTarget) : controller.dead ? '부활하면 전투를 재개합니다' : '허수아비 가까이 이동하세요');
    }
    updateButtons();mapPortal?.update(dt);minimap.update(actor,elapsed);saveMapPosition();uiTest?.update(elapsed);world.authoredInteractions?.update(elapsed);
    if(world.gameplayV03&&world.v03?.playing&&!world.v03.story?.sceneActive&&boss&&!boss.combatCount&&!controller.dead&&boss.playerAlive&&!controller.captured){
      preCombatPose.timer+=dt;
      if(preCombatPose.timer>=.25||!preCombatPose.valid||preCombatPose.mapId!==world.mapId){
        if(!world.navigation||world.navigation.free(actor.position,playerDimensions(actor).moveRadius,movementLimit(actor.position))){
          preCombatPose.valid=true;preCombatPose.mapId=world.mapId;preCombatPose.x=actor.position.x;preCombatPose.y=actor.position.y;preCombatPose.z=actor.position.z;preCombatPose.yaw=actor.rotation.y;preCombatPose.timer=0;
        }
      }
    }
    frameDiagnostics.measure('hudUpdateMs',hudUpdateStart);
  }
  statusTime += dt;
  if (statusTime > .5) { settleTextBlip();const fps=Math.round(engine.getFps());if(versionRoute.edition&&!liveFpsVisible)$('#live-fps').hidden=true;else{if(versionRoute.edition)$('#live-fps').hidden=false;text('#live-fps',versionRoute.edition?compactPerformanceText(fps,refreshMeter.hz,sampleTextureMemory(engine)):refreshMeter.hz?`${fps} FPS · ${refreshMeter.hz}Hz`:`${fps} FPS`);}setText($('#render-status'),`${fps} FPS · ${engine.getRenderWidth()}×${engine.getRenderHeight()} · 최대 ${engine.maxFPS} FPS · ${ready ? 'LIVE' : 'LOADING'}`); statusTime = 0; }
  const sceneCallStart=frameDiagnostics.mark();
  if(world.plainsDecor && versionRoute.edition){
    const exploring=simulateFrame&&ready&&!loadingAsset&&!mapTransition?.busy&&world.v03?.playing&&!world.v03.story?.sceneActive&&boss?.playerAlive&&!boss.combatCount;
    world.plainsDecor.updateLeaves(dt,actor?.position,exploring);
  }
  if(world.actorContactShadows){
    actorShadowState.player=actor;actorShadowState.playerVisible=actor?.isEnabled?.()!==false;actorShadowState.horse=world.riding;actorShadowState.encounters=boss?.encounters;actorShadowState.forEachNpc=forEachStandingShadow;actorShadowState.sceneryRecords=world.villageVisibility?.records??null;actorShadowState.lighting=world.lighting;actorShadowState.terrain=world.terrain;
    world.actorContactShadows.update(actorShadowState);
  }
  syncNearPicture(dt);if(typeof input==='object')input?.showStick?.();
  try{world.v03?.beforeRender?.();const turn=!(world.caveCamera?.applied||world.outdoorCamera?.applied);if(typeof coveredWorld==='object'&&coveredWorld)coveredWorld.render(world.scene,turn);else world.scene.render(turn);}finally{world.v03?.afterRender?.();}
  frameDiagnostics.measure('sceneCallMs',sceneCallStart);
  const projectedHudStart=frameDiagnostics.mark();
  screenProjection.beginFrame();
  updateStaminaNotice();
  damageNumbers?.update(dt,screenProjection);
  goldLootView.project(screenProjection);
  updateHealthBars();
  world.outdoorCamera?.endFrame();
  world.caveCamera?.endFrame();
  frameDiagnostics.measure('hudUpdateMs',projectedHudStart);
}

function travelCombatCount(){
  return world?.gameplayV03&&world.v03?.playing ? Number(world.v03.combatLocksTravel) : boss.combatCount;
}

function bindMapPortal(disarmRoadDestination=null,cameFrom=null){
  mapPortal?.dispose();
  // The portal reads its state at once on every update (map-travel.js); one object per portal, refilled.
  const portalState={position:null,loading:false,dead:false,captured:false,healing:false,enemies:0,hp:0,potions:0};
  mapPortal=createMapPortal(world,{button:$('#map-travel'),persistTravel:false,disarmRoadDestination,roadDepth:world.gameplayV03?2:0,
    caveGate:world.gameplayV03?{confirm:()=>world.v03?.confirmReturn?.('warrior-v5',true)??false}:null,
    storyGate:world.gameplayV03?{blocks:portal=>world.v03?.travelBlocked?.(portal.destination)===true,refuse:portal=>world.v03?.refuseTravel?.(portal.destination)}:null,
    returnGate:cameFrom&&world.gameplayV03?{destination:cameFrom,seconds:3,confirm:portal=>world.v03?.playing&&world.v03.confirmReturn?world.v03.confirmReturn(portal.destination):true}:null,
    getState:()=>{const s=portalState;s.position=actor?.position;s.loading=!ready||loadingAsset||mapTransition?.busy||boss.loading;s.dead=controller?.dead||boss.playerHp<=0;s.captured=controller?.captured||controller?.groggy;s.healing=boss.potions.active;s.enemies=travelCombatCount();s.hp=boss.playerHp;s.potions=boss.potions.remaining;return s;},
    // Out of the cave after Elena the story takes the road home itself (v03/story.js leaveFor): she stands before the village's gate, looking in.
    onTravel:(url,portal)=>{world.firstPerson?.exit();if(world.v03?.leaveFor?.(portal.destination,to=>mapTransition.travel(travelUrl(location.href,to),{minimap:true}))===true)return;const boundary=portal.roadPassage?captureVillagePlainsHandoff(character,portal.destination,actor,world.camera,input.panOffset):null;mapTransition.travel(url,{boundary,playerTravelFrom:character});}});
}

function travelFromMinimap(href){
  const waypoint=travelWaypoint(href);
  if(waypoint&&character===waypoint.character&&world.mapId===waypoint.map){
    if(!ready||loadingAsset||mapTransition?.busy||mapTransition?.failed||controller.dead||controller.captured||controller.groggy||boss.playerHp<=0||boss.loading||boss.potions.active||travelCombatCount()>0){toast('현재는 이동할 수 없습니다.');return false;}
    const radius=playerDimensions(actor).moveRadius;
    if(!world.navigation.free(waypoint.position,world.riding?.active?Math.max(.64,radius):radius,movementLimit(waypoint.position))){toast('이동할 위치를 사용할 수 없습니다.');return false;}
    world.firstPerson?.exit();input.reset();cancelAttackInput();boss.combat?.passiveRecovery?.reset();
    actor.position.set(waypoint.position.x,0,waypoint.position.z);world.terrain.place(actor.position);
    applyMinimapArrivalPose(actor,world.camera,input.panOffset,{destination:character,position:waypoint.position,waypoint});
    syncCameraFocus(0,{snap:true});syncCaveFog(true);world.lighting.follow(actor.position,true);saveMapPosition(true);return true;
  }
  return mapTransition.travel(href,{minimap:true,playerTravelFrom:character});
}

try {
  if (!Engine.isSupported()) throw new Error('이 브라우저에서 WebGL을 사용할 수 없습니다.');
  // Who smooths the edges, the canvas or a picture of the new look's own (v03/look/canvas.js canvasSmooths, ?fast-last=1): never both.
  // 0.4: an opaque canvas. Every pixel of it is opaque anyway and the page behind it is black, so the picture is the same, and the browser may hand it to the
  // screen as it is instead of blending it over the page (?fast-opaque=0). ?desync=1, off by default, for a comparison on the phone: a canvas that does not
  // wait for the rest of the page (`desynchronized`), which may show a touch a few milliseconds sooner and may tear.
  // The look itself (v03/look/game.js with all its parts) comes beside the start, not in it.
  const newLook=lookCanvas({edition:versionRoute.edition,storage:equipmentStorage}),lookGame=newLook?import('./v03/look/game.js'):null;lookGame?.catch(()=>{});
  engine = new Engine(canvas, canvasSmooths(newLook), { alpha: !(versionRoute.edition==='moonforest-0.4'&&fastOn('opaque')), desynchronized: new URLSearchParams(location.search).get('desync')==='1', preserveDrawingBuffer: false, stencil: true, powerPreference: touchDevice ? 'default' : 'high-performance', loseContextOnDispose: true });
  // Tone and noise at the end of every program instead of a pass over the whole picture (v03/look/sky-done.js): before the first program is made.
  finishInPrograms(engine,newLook);
  if(PACED)framePace=installFramePace(engine);
  // From the finger to the picture: written down in a performance record (touch-lag.js).
  if(PACED)touchLag=createTouchLag({gl:()=>engine?._gl??null,pace:framePace});
  // 0.4: graphics calls that say what is so already are left out (quiet-gl.js, ?fast-calls=0).
  if(versionRoute.edition==='moonforest-0.4')installQuietGL(engine);
  // 0.4: the includes of a shader are unfolded once, not for every program (shader-includes.js, ?fast-includes=0).
  if(versionRoute.edition==='moonforest-0.4')installIncludesOnce(engine);
  trackRenderTargetHealth(engine);
  // 0.4: nothing that is read ahead can fetch a decoder from another house: whoever is too early waits until ours are named.
  if(versionRoute.edition==='moonforest-0.4'){requireOwnMeshopt();requireOwnKtx2();}
  // Who is seen first: the page goes straight into a record, or Joachim and Elena stand on the title (v03/rika-new/later.js). Either needs other programs than the title of a newcomer, and so a list of its own (scripts/start-programs/run.mjs TWO).
  const straight=!!v03Save?.intent,two=twoOnTitle=!straight&&othersFirst(v03Save)&&!cavePreviewOpts.enabled&&!new URLSearchParams(location.search).has('mode');
  // 0.4: shader programs are built without the script standing still, and those this device needed here the last time are built ahead,
  // behind the covers (program-queue.js, program-lists.js; ?fast-programs=0 is the engine's own way).
  if(versionRoute.edition==='moonforest-0.4'){
    // Until the first load has its own cover the splash is in front of everything.
    const queue=installProgramQueue(engine,{covered:()=>!loadBegun||preparationCovered()||document.documentElement.dataset.loading!==undefined});
    // The build has written a list for this kind of device (scripts/start-programs/run.mjs): the page holds it ready.
    const ours=place=>SHIPPED_PROGRAMS[place+(touchDevice?'@touch':'@desktop')]??(place==='start:two'?ours('start'):undefined);
    programs=createProgramLists({queue,trusted:place=>!!ours(place),shipped:async place=>{const file=ours(place)??SHIPPED_PROGRAMS[place];return file?startPrograms(file):null;},kept:place=>{if(ours(place))keepStartPrograms(ours(place));},carry:new URLSearchParams(location.search).get('programlist')==='1',release:runningMainModule(document)});
    onCover(()=>{queue.flush();if(!programs.stats.place?.startsWith('start'))void programs.settle();});programsBegun=programs.begin(straight?'start:'+character:two?'start:two':'start',{slice:PROGRAM_SLICE_MS}).catch(()=>0);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)void programs.settle();});
  }
  // What had been built when a load mark was taken (load-trace.js SAMPLE_FIELDS). Marks only, never per frame.
  if(globalThis.__moonforestLoadMark)globalThis.__moonforestLoadSample=()=>[Object.keys(engine?._compiledEffects??{}).length,inspectKtxWorkerPool()?.counts?.completed??0,inspectMeshoptWorkerPool()?.counts?.completed??0,world?.scene?.meshes?.length??0,world?.scene?.textures?.length??0];
  loadMark('engine:created');
  // The lists the first load reads, and the resource worker, are asked for while the engine and the world are being made.
  if(versionRoute.edition==='moonforest-0.4'&&fastOn('start')&&isVillage()&&!villageReviewEnabled){void initializeResourceCache({waitForController:false});const map=mapForCharacter(character);void warmStartupLists(playerManifestUrl(playerProfile()),{village:map,ground:groundManifestOf(map)});
    if(overlapStart())playerFiles=beginPlayerFiles(playerManifestUrl(playerProfile()),{edition:versionRoute.edition,...unseenAway()});
    // her own files, while the title is still up; when others stand on it, behind the menu (heroAhead)
    if(unseenAway()&&!two)void openHerFiles();}
  const updateGraphicsDevice=()=>{
    if(versionRoute.edition){
      const smith=versionRoute.edition==='moonforest-0.4'?smithTextureTier(engine.getCaps()):{};
      setTextureTier({...(useMonster2k?MONSTER_2K_TEXTURES:{}),...smith});
      setEditionPngReplacements(useMonster2k);
    }
    const info=readRendererInfo(engine);
    gpuTier=classifyGpuTier(info,engine.getCaps?.());
    if(versionRoute.edition&&isIntegratedDesktopGpu(gpuTier,touchDevice)){
      let savedFps=null;try{savedFps=equipmentStorage?.getItem(FRAME_RATE_KEY);}catch{}
      if(!savedFps){
        const fps=renderActivity.setTargetFps(60);
        if($('#frame-rate-select'))$('#frame-rate-select').value=String(fps);
      }
    }
    if(versionRoute.edition&&isConstrainedDesktopGpu(gpuTier,touchDevice)){
      adaptivePerformance.setMinLevel(2);
    }
    frameDiagnostics.setGraphicsDevice(info);
    if(info.mode==='software'&&!cinematicAuthoringPreview){
      const splash=window.__moonforestSplash;
      void Promise.allSettled(splash?[splash.done,startLanguage()]:[]).then(()=>{
        if(!engine.isDisposed && readRendererInfo(engine).mode==='software' && !$('#loading')?.classList.contains('error'))
          showSoftwareRendererNotice(info,{doc:document,view:window,onChange:()=>reconcilePlayback()});
      }).catch(error=>console.warn('[renderer notice]',error));
    }
  };
  updateGraphicsDevice();
  engine.onContextRestoredObservable.add(updateGraphicsDevice);
  if(combatTrail)engine.onContextLostObservable.add(()=>gameplayTrail()?.fault(world.mapId,'webgl-context-lost',boss?.playerHp));
  engine.maxFPS=renderActivity.limit();
  setAnimationCompaction(!!versionRoute.edition&&!fullAnimationKeys);
  if(!versionRoute.edition)setActorSourceCacheBudget(0);// 0.2 keeps releasing actor sources
  if(versionRoute.edition&&splitUploadOverride===true){
    enableSplitTextureUpload(engine,{bytesPerFrame:()=>loadingAsset?16<<20:touchDevice?1<<20:4<<20});
  }else if(versionRoute.edition==='moonforest-0.4'&&touchDevice&&splitUploadOverride===null){
    enableSplitTextureUpload(engine,{
      accept:(data,internal)=>villageArrivalUpload(world?.mapId,document.documentElement.dataset.loading!==undefined,data,internal),
      idleBytes:1<<20
    });
  }
  // The Studio controls live outside the preview iframe. Moving focus to
  // those controls blurs its window even while the document stays visible.
  // Actual hidden/modal suspension is still owned by syncPlayback below.
  engine.renderEvenInBackground=cinematicAuthoringPreview||playsHidden();
  applyRenderQuality();
  loadMark('start:asked');await startupLayouts;loadMark('start:layouts');
  // While the script makes the world (about a second on the phone) the graphics process would have nothing to do: of the programs known from the last
  // time as many as fit are handed over first. The list is a small file of the device's own store; a tenth of a second is all it is waited for.
  if(programsBegun){let late;await Promise.race([programsBegun,new Promise(go=>{late=setTimeout(go,PRIME_WAIT_MS);})]);clearTimeout(late);const pq=programQueueFor(engine);if(pq){const fenceLoad=fastOn('load')&&pq.stats.mode==='fence';pq.prime(fenceLoad?200:PRIME_MS,fenceLoad?5:24);}loadMark('start:programs');}
  world = createWorld(engine,{village:isVillage(),forest:isForest(),cave:isCave(),plains:isPlains(),warrior:isWarrior(),touchDevice,lowShadow:!!versionRoute.edition&&isConstrainedDesktopGpu(gpuTier,touchDevice),gameplayV03:!!versionRoute.edition,deferNavigationWarm:!!versionRoute.edition&&isVillage()});
  if(versionRoute.edition&&isVillage())world.pendingNavigationWarm=world.warmNavigation?.().catch(()=>null);
  loadMark('start:world');programQueueFor(engine)?.watch(world.scene);
  if(LATER){
    // Quiet: the menu, or a talk. Never in play, on the road, or in a page nobody sees.
    laterFiles=createLaterFiles({fetchFile:fetchLater,quiet:()=>!document.hidden&&!loadingAsset&&!mapTransition?.busy&&(world.v03?.screen==='title'||world.v03?.story?.dialogueOpen===true)});
    world.scene.onDisposeObservable.addOnce(()=>{laterFiles?.dispose();laterFiles=null;laterLine?.cancel();laterLine=null;});
  }
  world.release=versionRoute.release;world.edition=versionRoute.edition??null;if(world.edition==='moonforest-0.4')(world.scene.metadata??={}).moonforestDrawMerge=true;world.lowerFraming=lowerFraming;
  world.duelArena=world.gameplayV03&&parseDuelOptions(location.search).enabled?{x:DUEL_STAGE.x,z:DUEL_STAGE.z,radius:DUEL_ARENA_RADIUS}:null;
  world.buildingTextureSettings=buildingTextures;
  setFrameWorkContext(world.scene,{active:false,frameId:engine.frameId,generation:world.toolGeneration??0});
  world.weather=weatherSettings;weatherSettings.mapChanged();world.dayCycle?.mapChanged();
  if(world.gameplayV03){
    const nav=globalThis.navigator,iosDevice=!!nav&&(/iPad|iPhone|iPod/.test(nav.userAgent??'')||(nav.platform==='MacIntel'&&nav.maxTouchPoints>1));
    const remaster=createV03Remaster({world,storage:equipmentStorage,clockStorage:journeyStorage,getWeather:()=>weatherSettings.value,chipHost:()=>$('#dot-minimap'),sound:createRainSound({audio:()=>audio}),onChange:()=>{renderActivity.wake();frameLoop?.invalidate();}});
    world.v03Remaster=remaster;
    const caveSanctuary=createV03CaveSanctuary(world,{ios:iosDevice});
    world.caveSanctuary=caveSanctuary;
    const cavePlatforms=createV03CavePlatforms(world,{ios:iosDevice});
    world.cavePlatforms=cavePlatforms;
    remaster.attachNature({meadow:createV03NatureMeadow(world,{ios:iosDevice}),weather:createV03NatureWeather(world,{ios:iosDevice}),caveSanctuary,cavePlatforms});
    world.scene.onDisposeObservable.addOnce(()=>{remaster.dispose();world.caveSanctuary=null;world.cavePlatforms=null;});
    try{world.look=(await lookGame)?.installLook({world,engine,touch:touchDevice,foes:()=>boss?.encounters??null,tall:()=>playerDimensions(actor)?.height??1.6,focus:()=>{const told=world.v03?.cameraFocus;return told&&Number.isFinite(told.x)?told:actor?.position??null;},onChange:()=>{renderActivity.wake();frameLoop?.invalidate();}})??null;}catch(error){console.warn('[MoonForest look] left out',error);world.look=null;}
  }
  world.frameDiagnostics=frameDiagnostics;loadMark('start:look');
  // 0.3: freeze drawn character materials (v03/actor-material-freeze.js); on trial with ?matfreeze=1.
  if(versionRoute.edition&&new URLSearchParams(location.search).get('matfreeze')==='1')world.actorMaterialFreeze=createActorMaterialFreeze(world.scene);
  if(new URLSearchParams(location.search).get('posetrace')==='1')void import('./pose-trace.js').then(({installPoseTrace})=>installPoseTrace({scene:world.scene,getEncounters:()=>boss?.encounters,getPlayer:()=>actor,getShield:()=>shieldNode})).catch(error=>console.warn('[pose trace]',error));
  if(releaseEnabled){
    world.preloadAuthoredMap=()=>{
      if(world.gameplayV03&&!world.duelArena)void preloadAuthoredMap(world.mapId,{storage:journeyStorage});
    };
    world.loadAuthoredMap=async()=>{
      if(world.duelArena)return null;
      const mapId=world.mapId;
      try{const result=await loadAuthoredMap(world,{storage:journeyStorage,onCommit:()=>minimap.invalidate(world)});world.authoredMapError=null;return result;}
      catch(error){if(error.name!=='AbortError'&&mapId===world.mapId){world.authoredMapError=error.message;console.error('[Authored map]',error);toast('배치를 적용하지 못했습니다: '+error.message);}return null;}
    };
    world.acquireToolLease=async options=>{
      const {acquireGameToolLease}=await import('./game-tool-lease.js');
      return acquireGameToolLease({world,root:$('#app'),canvas,input,audio,
        getState:()=>({ready,loading:loadingAsset||!!mapTransition?.busy,dead:(controller?.dead||boss?.playerHp<=0)&&!(world.storyboardDeathPlayback&&String(options.owner??'').startsWith('cinematic-')),hidden:document.hidden,settings:!!document.querySelector('dialog[open]'),failed:frameLoop?.failed===true||mapTransition?.failed===true}),
        setReady:value=>{ready=value;updateButtons();},resetInput:()=>{input?.reset();cancelAttackInput();},reconcile:()=>reconcilePlayback()},options);
    };
  }
  adaptivePerformance.enter(world.mapId);
  applyPlainsViewDistance(world,effectivePlainsView(plainsViewDistanceControl.value));applyAdaptiveRange(world,adaptivePerformance.settings.rangeScale,true);
  const caveStoryState={position:null,loading:false,dead:false,combat:false,busy:false}; // refilled per call, read at once
  let caveStoryInspectionReady=false;
  const ensureCaveStoryInspection=()=>{
    if(caveStoryInspectionReady||!world.cave||world.gameplayV03)return;
    caveStoryInspectionReady=true;
    void import('./cave-story-inspection.js').then(({setupCaveStoryInspection})=>{
      if(world.scene.isDisposed)return;
      setupCaveStoryInspection({world,getState:()=>{const s=caveStoryState;s.position=actor?.position;s.loading=!ready||loadingAsset||mapTransition?.busy;s.dead=controller?.dead||boss?.playerHp<=0;s.combat=(boss?.combatCount??0)>0;s.busy=controller?.captured||controller?.groggy;return s;},onOpen:()=>{input?.reset();cancelAttackInput();}});
    }).catch(error=>{caveStoryInspectionReady=false;console.warn('[Cave story inspection]',error);});
  };
  if(world.cave)ensureCaveStoryInspection();
  world.caveCamera=new CaveCameraGuard(world);
  world.outdoorCamera=new OutdoorCameraGuard(world);
  setSceneCharacterStyles(world.scene,characterStylePanel.settings.value);
  cameraZoom=new CameraZoom(world.camera,{referenceRadius:isVillage()?17:4.8,storage:equipmentStorage,key:`moonforest-camera-zoom-${isVillage()?'world':'training'}-v1`,
    // 0.3 field zoom limits. Personal ranges carry forward.
    ...(versionRoute.edition?{minZoom:1.3,defaultsVersion:4}:{})});
  cameraPitch=new CameraPitch(world.camera,{warrior:isWarrior(),storage:equipmentStorage});
  world.firstPerson?.dispose();
  world.firstPerson=world.gameplayV03?createFirstPersonView({camera:world.camera,zoom:cameraZoom,storage:equipmentStorage,
    getHead:()=>playerHead,getActor:()=>actor,getAction:()=>combatResult,getMeshes:()=>world.newRika?.drawn??container?.meshes??[],allowed:firstPersonAllowed}):null;
  if(world.firstPerson){
    const mode=world.firstPerson,label=document.createElement('label'),toggle=document.createElement('input');
    toggle.type='checkbox';toggle.checked=mode.enabled;toggle.addEventListener('change',()=>mode.setEnabled(toggle.checked));
    label.append(toggle,' ',tr('최대 확대에서 1인칭으로 전환'));$('#camera-zoom-options').append(label);
    world.scene.onDisposeObservable.addOnce(()=>{label.remove();mode.dispose();});
  }
  cameraFollow=new CameraFollow({storage:equipmentStorage});
  const cameraSettingChanged=()=>{syncCameraFocus(0,{snap:true});frameDiagnostics.refresh();renderActivity.wake();frameLoop?.invalidate();};
  $('#map-polygon-estimate')?.addEventListener('click',async event=>{
    const button=event.currentTarget,status=$('#map-polygon-status'),map=world.mapId;button.disabled=true;status.textContent='맵 배치를 집계하는 중…';
    try{const [{ASSET_CATALOG},{estimateMapPolygons}]=await Promise.all([import('./asset-catalog.js'),import('./map-polygon-estimate.js')]);if(world.mapId!==map){status.textContent='맵이 바뀌었습니다. 다시 집계해 주세요.';return;}const value=estimateMapPolygons(world,ASSET_CATALOG);status.textContent=`맵 전체 배치 예상치 ${value.estimatedTotal?.toLocaleString()??'—'} 삼각형 · 모든 배치를 근거리 LOD로 가정합니다. 화면 밖·미로딩 포함, 배우·효과·외곽선·그림자 제외. 배치 ${value.placements}개 · 집계 불가 ${value.unknown}개. 실제 상주 자원은 ‘이번 로딩 리소스 보기’에서 확인하세요.`;}
    catch(error){status.textContent='맵 집계 실패: '+error.message;}finally{button.disabled=false;}
  });
  setupCameraZoomControls(cameraZoom,{onChange:cameraSettingChanged});cameraPitchControls=setupCameraPitchControls(cameraPitch,{onChange:cameraSettingChanged});
  setupCameraFollowControls(cameraFollow,{onChange:cameraSettingChanged});
  world.villageOverview=isVillage()&&villageOverview;
  if(world.villageOverview){world.scene.fogStart=200;world.scene.fogEnd=260;world.camera.maxZ=500;}
  if(villageReviewEnabled){const {createVillageReview}=await import('./village-review.js');villageReview=createVillageReview(world,{forcedMobile:villageForceMobile});}
  world.lighting.setQuality(qualityMode);applyAdaptiveShadows();
  screenProjection=new ScreenProjection(world.scene);
  resizeScreenProjection();
  // 2026-11-29 user: hit numbers float up over what was hit and overlap, as they always did. The 0.3
  // side-by-side lanes and the HUD keep-out (11-27) pinned them in a row at the top edge; both are off.
  // A critical hit reads "Critical" in every language (user, 2026-11-29 18:14).
  damageNumbers=createDamageNumbers(world.scene,$('#damage-numbers'),{visibleAt:p=>world.caveFog?.allowsPoint(p)??true,near:!!versionRoute.edition,burstStep:versionRoute.edition?8:24});
  goldLootView=world.goldLootView=createGoldLootView(world.scene,$('#loot-labels'),{visibleAt:p=>world.caveFog?.allowsPoint(p)??true,contactShadow:true,groundAt:(x,z)=>world.terrain?.heightAt?.(x,z)});
  if(world.gameplayV03){world.actorContactShadows=createActorContactShadows(world.scene);world.scene.onDisposeObservable.addOnce(()=>{world.actorContactShadows?.dispose();world.actorContactShadows=null;});}
  if(world.gameplayV03){world.sceneryStrikes=createSceneryStrikes(world,audio);if(versionRoute.edition==='moonforest-0.4')void menuStands().then(()=>world.sceneryStrikes?.warm?.());else world.sceneryStrikes.warm?.();}
  // Named parameters instead of a rest array per hit: the receivers take at most these eight (position, damage,
  // heavy, kind, burst index, critical, owner, source) and fill the missing ones from their defaults as before.
  const damageFeedback=(position,damage,heavy,kind,burstIndex,critical,owner,source)=>{
    const target=owner??source;
    if(world.v03?.playing&&townServices&&(kind==='block'||kind==='player')&&(townServices.defenseHit?townServices.defenseHit(kind==='block'):townServices.economy.wearDefense(kind==='block')))boss.combat.defense=townServices.economy.defense;
    gameplayTrail()?.hit(world.mapId,kind,target,boss?.playerHp,frameDiagnostics.enabled&&kind==='enemy'?{damage,weapon:townServices?.weaponMark()??null}:null);
    if(frameDiagnostics.enabled&&kind==='enemy')meleeMissWatch.noteHit(combatResult?.actionId);
    if(kind==='block'&&source)world.firstPerson?.block(source.lastHit==='저스트 가드');
    world?.v03?.combatEvent?.(kind,target,damage,heavy===true);if(kind==='player'||kind==='block')world.newRika?.meets(kind);
    if(!world.v03||(world.v03.playing&&!world.v03.story.sceneActive))damageNumbers.show(position,damage,heavy,kind,burstIndex,critical,owner,source);
    if(!isWarrior()&&kind==='enemy')audio.play('arrow_hit',{position});
    else actionAudio.damage(position,damage,heavy,kind,burstIndex,critical,owner,source);
  };
  bossHealthBars=new BossHealthBars($('#boss-hud'),{showNumbers:!versionRoute.edition,underFeet:!!versionRoute.edition,yieldToPlayer:!!versionRoute.edition});
  playerHealthBar=new PlayerHealthBar($('#player-health'));
  boss=new BossBattle(world,encounter=>{
    // The same test as joining the six values with '|' (null/undefined read as ''), without the array and string
    // on every battle update. healthSnapshot keeps the last values (primitives only).
    const loading=encounter.loading??'',active=encounter.active??'',count=encounter.encounters.length??'',living=encounter.livingCount??'',hp=encounter.playerHp??'',hit=encounter.lastHit??'',last=healthSnapshot;
    if(last&&(last.loading===loading||last.loading!==last.loading&&loading!==loading)&&(last.active===active||last.active!==last.active&&active!==active)&&(last.count===count||last.count!==last.count&&count!==count)&&(last.living===living||last.living!==last.living&&living!==living)&&(last.hp===hp||last.hp!==last.hp&&hp!==hp)&&last.hit===hit)return;
    if(last){last.loading=loading;last.active=active;last.count=count;last.living=living;last.hp=hp;last.hit=hit;}else healthSnapshot={loading,active,count,living,hp,hit};
    updateSummonControls(encounter);
    if(!$('#monster-kind'))$('#summon-goblin').textContent=encounter.loading?'불러오는 중…':encounter.encounters.some(e=>e.kind==='goblin')?'고블린 다시 소환':'고블린 소환';
    $('#player-combat-status').hidden=!encounter.active;
    if(!encounter.active){bossHealthBars.update(world.scene,[]);return;}
    $('#combat-feedback').textContent=encounter.lastHit||'방패 밀치기 시전 중 블록';
    if(encounter.playerHp<=0){world.v03?.resetChainHold?.();world.developmentStoryboardLive?.update();if(!world.storyboardDeathPlayback&&!deathScreen.isOpen()&&!world.v03?.interceptDeath?.()){const events=world.storyboardEvents?.inspect();const count=!events?.active&&!events?.queued?world.storyboardEvents?.emit('death',{mapId:world.mapId})??0:0;if(count){world.storyboardDeathPlayback=true;input?.reset();cancelAttackInput();}else deathScreen.show();}}
  },damageFeedback,(duration,options={})=>{
    if('captured' in options){
      if(options.captured){world.riding?.playerCaptured?.();if(shownGreatAttack)clearGreatAttack();actions.cancelDodgeInput();actions.cancelShieldInput();controller.capture();audio.play('grab_caught');}else controller.releaseCapture();
      attackSources.clear();attackPointerTypes.clear();strikeSampler.reset();return true;
    }
    const reacted=options.knockdown?controller.knockdown(options):controller.hit(duration,options);
    if(reacted!==false){if(shownGreatAttack)clearGreatAttack();if(!controller.held){attackSources.clear();attackPointerTypes.clear();}strikeSampler.reset();}
    applyPlayerFlash(container.meshes,boss.playerReaction,staminaFeedback);
    return reacted;
  },{onDefeat:event=>{const defeatStart=frameDiagnostics.mark();try{townServices?.defeat(event);world.v03?.defeat(event);}catch(error){console.error('[MoonForest 0.4]',error);}frameDiagnostics.measure('defeatMs',defeatStart);try{sceneDiagnostics.requestDrawCpuCapture('enemy-defeat');frameDiagnostics.captureEvent('enemy-defeat');}catch{/* Diagnostics must not alter rewards or combat. */}if(chapterQuests)chapterQuests.defeat(event);else goldLoot.drop(event.kind,event.position,{canLand:(from,to)=>!world.navigation||world.navigation.free(to,.08)&&world.navigation.segmentClear(from,to,.05),heightAt:(x,z)=>world.terrain.heightAt(x,z)});world.developmentStoryboardLive?.defeat(event);},onDiagnosticEvent:event=>frameDiagnostics.bossEvent(event)});
  sceneDiagnostics.setEnabled(frameDiagnostics.enabled,world.scene);
  boss.setAttackSettings(bossPatternPanel.settings.value);
  if(world.gameplayV03){
    boss.combat.onBladeContact=actionId=>{if(world.v03?.playing)townServices?.weaponHit(actionId);};
    boss.combat.trySwordParry=(foe,opts)=>world.v03?.party?.cover?.(foe,opts)??world.v03Longsword?.evaluateIncomingHit?.({foe,...opts})??null;
  }
  boss.combat.defense=playerDefense();
  try{swordTrail=(world.gameplayV03?createSwordTrailV03:createSwordTrail)(world.scene,{enabled:swordTrailSettings.enabled,onError:error=>console.warn('[검격 잔상]',error)});}catch(error){console.warn('[검격 잔상]',error);}
  world.scene.onAfterAnimationsObservable.add(()=>{
    if(!simulateFrame)return;
    if(!ready||!isWarrior()||!combatResult){swordTrail?.clear();return;}
    const meleeAimStart=frameDiagnostics.mark();
    const lsNowActive=!!world.v03Longsword?.holds;
    // In the air or during 0.3 Swordsmanship stance, yield meleeAim & jumpPose cleanly.
    if(combatResult.airborne||lsNowActive)meleeAim?.restore();else meleeAim?.apply(combatResult,actor,meleeAimDt);
    if(!lsNowActive)jumpPose?.apply(combatResult);
    if(combatResult.moving&&combatResult.state==='chainThrow')world.v03?.runningThrowPose?.(combatResult,animator);
    // 0.3 sword wave: the light combo's whip and elbow limit, before the blade is sampled.
    if(!lsNowActive)world.v03?.strikePose?.(combatResult,actor,animator,meleeAimDt);
    if(backpedalPose){
      const canProceduralFeet=!lsNowActive&&!combatResult.airborne&&!world.riding?.active&&!world.firstPerson?.active&&!combatResult.captured&&!combatResult.staggered&&!combatResult.knockedDown&&!controller?.dead;
      const guardWalkActive=!!(combatResult.guardMove&&combatResult.moving&&canProceduralFeet);
      const bpActive=guardWalkActive||!!(combatResult.backpedaling&&combatResult.moving&&canProceduralFeet);
      const bpCtx=backpedalPoseContext;
      bpCtx.dt=meleeAimDt;bpCtx.active=bpActive;bpCtx.movedDist=lastMoveDistance;bpCtx.floorY=actor.position.y;bpCtx.bodyScale=playerDimensions(actor).ratio;
      bpCtx.mode=guardWalkActive?(combatResult.guardSprint?'guard_sprint':(combatResult.guardStrafe?'guard_strafe':'guard_walk')):'backpedal';
      bpCtx.localFwd=guardWalkActive?lastMoveLocalFwd:0;
      bpCtx.localRight=guardWalkActive?lastMoveLocalRight:0;
      backpedalPose.apply(bpCtx);
    }
    if(warriorScabbard){
      const inCombat=(boss?.combatCount??0)>0||!!world.villageDoppelganger?.active;
      const isTitleAttract=!!(world.v03&&!world.v03.playing&&inCombat);
      let skipOldBodyIk=nativeRikaAnimSkipped&&!inCombat&&!isTitleAttract&&!lsNowActive&&!world.riding?.active&&(world.riding?.phase??'on-foot')==='on-foot'&&!world.v03?.story?.sceneActive&&!world.v03?.holdsPlayer&&!world.chapterResidents?.pets?.busy&&!world.firstPerson?.active&&!combatResult.airborne&&!combatResult.captured&&!combatResult.staggered&&!combatResult.groggy&&!combatResult.guarding&&!(combatResult.chargeProgress>0)&&!controller?.dead;
      if(nativeRikaAnimSkipped&&!skipOldBodyIk){
        // Mid-frame aggro/scene transition after animator.update({skipWrite:true}): materialize old bones immediately.
        animator.update(0);nativeRikaAnimSkipped=false;world.newRika?.noteAnimSkipped?.(false);
      }
      if(skipOldBodyIk)nativeRikaCounts.scabbardIkSkips++;
      warriorScabbard.update({
        dt:meleeAimDt,
        state:combatResult.state,
        moving:!!combatResult.moving,
        sprinting:!!controller?.sprinting,
        inCombat,
        charging:(combatResult.chargeProgress??0)>0,
        guarding:!!combatResult.guarding,raised:lsNowActive?world.v03Longsword.raised:null,
        dialogueOpen:!!(world.v03?.story?.dialogueOpen||townServices?.isOpen?.()),
        ridingPhase:world.riding?.phase??'on-foot',
        sceneActive:!!world.v03?.story?.sceneActive,
        holdsPlayer:!!world.v03?.holdsPlayer,
        firstPerson:!!world.firstPerson?.active,
        dead:!!controller?.dead,
        captured:!!combatResult.captured,
        staggered:!!combatResult.staggered,
        groggy:!!combatResult.groggy,
        airborne:!!combatResult.airborne,
        isTitleAttract,
        weaponProfile:equipment?.slots?.sword?.profile??'',
        weaponId:townServices?.equippedSwordId??'',
        unseen:world.v03?.party?.unseen===true,
        skipBodyIk:skipOldBodyIk,
      });
      const pendingAttack=warriorScabbard.consumeReadyAttackDraw?.();
      if(pendingAttack&&ready&&allowed('attack')&&!controller?.dead&&(!boss?.active||boss.playerAlive)&&!controller?.captured&&!controller?.staggered&&!controller?.groggy&&!world.riding?.active&&!world.v03?.story?.dialogueOpen&&!townServices?.isOpen?.()){
        if(!world.v03Longsword?.consumeAttackDraw?.(pendingAttack)){
          if(pendingAttack==='hold'&&attackSources.size>0)controller.setAttackHeld(true);
          else controller.attack();
        }
      }
    }
    if(playerGaze){
      const petting=world.chapterResidents?.pets?.busy===true,canGaze=!!(!petting&&world.gameplayV03&&world.v03?.playing&&!lsNowActive&&!world.firstPerson?.active&&!world.riding?.active&&!world.v03.story?.sceneActive&&!world.v03.holdsPlayer&&!combatResult.airborne&&!combatResult.captured&&!combatResult.staggered&&!combatResult.groggy&&!combatResult.guarding&&!ATTACK_STATES.has(combatResult.state)&&!controller?.dead);
      playerGaze.apply(meleeAimDt,canGaze);
      // At ease with the blade in its sheath she lives as the others do (v03/hero-life.js). Made at the first such moment, out of her own standing pose.
      // When New Rika is worn, her own living-face owns breathing/blinking/glancing (hero-blink.js delegates to rikaNew.face()).
      const talk=!!world.v03?.story?.dialogueOpen,atEase=canGaze&&warriorScabbard?.mode==='noncombat'&&!warriorScabbard.transitioning&&combatResult.state==='idle'&&!combatResult.moving&&!(boss?.combatCount>0)&&!world.villageDoppelganger?.active&&!world.v03.party?.on;
      if(nativeRikaOn()&&world.newRika?.rika?.worn){
        if(atEase)nativeRikaCounts.heroLifeSkips++;
      }else{
        // Fetched when it is first wanted: not a part of the first download.
        if(atEase&&!createHeroLife&&!heroLifeAsked){heroLifeAsked=true;import('./v03/hero-life.js').then(made=>{createHeroLife=made.createHeroLife;},error=>{console.warn('[MoonForest 0.4] hero life',error);setTimeout(()=>{heroLifeAsked=false;},3e4);});}
        if(atEase&&createHeroLife&&!heroLife&&container)heroLife=world.heroLife=createHeroLife({scene:world.scene,actor,nodes:container.transformNodes,forwardYaw:()=>config?.forwardYaw??0});
        heroLife?.update(meleeAimDt,{quiet:atEase,looks:!talk,talk});
      }
      if(petting)world.chapterResidents.pets.pose(meleeAimDt);
    }
    frameDiagnostics.measure('playerMeleeAimMs',meleeAimStart);
    const attackBonus=(world.v03?.playing&&townServices)?townServices.attackPower+(world.v03.strikeBonus??0):equippedSwordBonus();
    const strikeLift=jumpPose?.strikeLift()??0;
    const lsSample=world.v03Longsword?.applyAfterAnim?.(attackBonus,playerDimensions(actor))??null;
    const lsTrail=world.v03Longsword?.visualTrailSample??null;
    let sample=strikeSampler.sample(combatResult,swordNode,judgedShield??shieldNode,isV2(),actor.rotation.y,attackBonus,playerDimensions(actor),strikeLift);
    if(lsSample)sample=lsSample;
    world.villageDoppelganger?.resolveAfterAnim?.(meleeAimDt,combatResult,sample);
    if(lsTrail){
      const lsTier=world.v03?.swordTrailTier?.(combatResult,true)==='ember'?'ember':(lsTrail.powerTier>=3?'judgment':lsTrail.powerTier===2?'attack':'slash');
      try{swordTrail?.update(lsTrail,'longsword',elapsed,equipmentChoices.sword,strikeLift,lsTier);}catch(error){swordTrail?.setEnabled(false);console.warn('[검격 잔상]',error);}
    }else{
      try{swordTrail?.update(sample,combatResult.state,elapsed,equipmentChoices.sword,strikeLift,world.v03?.swordTrailTier?.(combatResult)??null);}catch(error){swordTrail?.setEnabled(false);console.warn('[검격 잔상]',error);}
    }
    const contactsStart=frameDiagnostics.mark();
    if(sample?.contacts.length && !combatResult.greatAttack && world.sceneryStrikes && world.v03?.playing && !world.v03.story?.sceneActive &&
       !loadingAsset && !mapTransition?.busy && boss.playerAlive && !controller.captured && !controller.staggerRemaining){
      const surface=world.sceneryStrikes.hit(sample,combatResult.state,actor.position,!boss.combatCount,!!combatResult.greatAttack,
        combatResult.airborne?undefined:waveFacing());
      if(surface)boss.combat.onBladeContact?.(sample.actionId);
      if(surface==='stone'&&controller.deflectSword(sample.actionId)){
        if(frameDiagnostics.enabled)meleeMissWatch.noteDeflect(sample.actionId);
        sample=null;strikeSampler.reset();swordTrail?.clear();
      }else if(surface)controller.pauseOnImpact(.025);
    }
    // 0.3 plunge: its landing frame carries the area hit (as the Starfall cast below).
    jumpPose?.strikeFrame(sample,combatResult,controller.jump,attackBonus);
    const cast=combatResult.greatAttack;
    if(cast){
      if(sample&&cast.center&&controller.action?.greatAttack===cast&&boss.playerAlive){
        cast.sample(combatResult.clipTime,sample,PLAYER_STRIKES.judgment[0],attackBonus,actor.position,world,strikeHeading(combatResult.state));
        shownGreatAttack=cast;world.v03?.greatAttackFrame?.(cast,sample.blade);
      }else{sample=null;if(shownGreatAttack)clearGreatAttack();}
    }
    if(sample?.radialAttack&&sample.contacts.length&&world.v03?.playing&&!world.v03.story?.sceneActive&&
      !loadingAsset&&!mapTransition?.busy&&boss.playerAlive&&!controller.captured&&!controller.staggerRemaining){
      world.destruction?.impact(sample);
    }
    // 0.3 hit feel: the plain heavy's landing leaves a sword mark; the blade is kept for contact flashes.
    world.v03?.strikeFrame?.(combatResult,sample?.blade??null,actor.position,strikeHeading(combatResult.state),attackBonus,strikeLift,waveFacing());
    world.v03?.longswordWaveFrame?.(lsSample?.wave??null,lsSample?.blade??null,actor.position,actor.rotation.y,strikeLift);
    if(frameDiagnostics.enabled&&isV2())meleeMissWatch.observe(world.mapId,actor,combatResult,sample,boss.encounters,world.navigation,meleeAim,strikeByInput);
    const bossStop=isV2()?boss.poseAndContacts(actor,combatResult,sample,world.v03?.chainEquipped?null:judgedShield??shieldNode):0;
    frameDiagnostics.measure('contactsMs',contactsStart);
    const targetStop=!controller.captured&&!controller.staggerRemaining&&(!cast||controller.action?.greatAttack===cast)?training.melee(sample,boss.combat.onBladeContact,world.navigation):0;
    const rawStop=Math.max(bossStop||0,targetStop||0);
    const v03Stop=world.gameplayV03?(world.v03?.hitStopRemaining??0):0;
    const extraStop=world.gameplayV03?Math.max(0,rawStop-v03Stop):rawStop;
    if(isV2()&&extraStop>0)controller.pauseOnImpact(extraStop);
  });
  training = createTrainingTargets(world.scene, world.shadows,damageFeedback,world.terrain,world.gameplayV03?{definitions:[]}:undefined);
  world.trainingTargets=training;
  training.relocate(world.trainingSpawn);
  projectiles = createProjectiles(world.scene, target => training.hit(target));
  actions.knobWithPicture=versionRoute.edition==='moonforest-0.4'&&fastOn('knob');
  input = new PlaygroundInput(canvas, world.camera, actions);
  if(cinematicAuthoringPreview)input.setSuspended(true);
  input.dodgeSprintGesture=new DodgeSprintGesture({onDodge:()=>actions.dodge(),onSprint:(held,seconds)=>controller?.setSprintHeld?.(held,seconds)});
  const wakeRendering=event=>{renderActivity.wake();engine.maxFPS=renderActivity.limit({quality:qualityMode,activeCap:typeof heldCap==='function'?heldCap():null});if(typeof framePace==='object'&&(event?.type==='pointerdown'||event?.type==='keydown'&&!event.repeat))framePace?.hurry();if(frameLoop&&!frameLoop.running)reconcilePlayback();frameLoop?.recover();};
  for(const event of ['pointerdown','keydown','wheel'])document.addEventListener(event,wakeRendering,{capture:true,passive:true});
  document.addEventListener('pointermove',event=>{if(event.buttons)wakeRendering(event);},{capture:true,passive:true});
  // Letting go starts the dodge and the light cut: drawn at the next refresh like a touch.
  for(const event of ['pointerup','keyup'])document.addEventListener(event,()=>framePace?.hurry(),{capture:true,passive:true});
  const diagnosticFullscreen=$('#diagnostic-fullscreen'),primaryFullscreen=$('#fullscreen-button');
  const toggleFullscreen=()=>primaryFullscreen?.click();
  diagnosticFullscreen?.addEventListener('click',toggleFullscreen);
  const stopFullscreen=setupFullscreen(primaryFullscreen,toast,{
    owner:world.gameplayV03?fullscreenOwnerDocument(document):document,
    labels:world.gameplayV03?active=>({name:tr('전체화면'),title:t(active?'hud.tip.exitFullscreen':'hud.tip.fullscreen')}):undefined,
    onSync:button=>{if(diagnosticFullscreen){diagnosticFullscreen.textContent=button.textContent;diagnosticFullscreen.setAttribute('aria-label',button.getAttribute('aria-label'));diagnosticFullscreen.setAttribute('aria-pressed',button.getAttribute('aria-pressed'));}},
  });
  const releaseFullscreen=()=>{stopFullscreen();diagnosticFullscreen?.removeEventListener('click',toggleFullscreen);window.removeEventListener('pagehide',leaveFullscreenPage);};
  const leaveFullscreenPage=event=>{if(!event.persisted)releaseFullscreen();};
  window.addEventListener('pagehide',leaveFullscreenPage);
  world.scene.onDisposeObservable.addOnce(releaseFullscreen);
  mapDeparture=createMapDeparture({
    prepare:href=>{world.villageDoppelganger?.stop?.({silent:true});world.v03Longsword?.reset?.();world.v03?.resetGreatAttackFx?.();world.v03?.leaveChainMap?.();townServices?.clear();characterMenu?.close();world.firstPerson?.exit();world.storyboardEvents?.leaveMap();world.toolRecovery=null;world.toolGeneration=(world.toolGeneration??0)+1;world.toolLease?.cancel('map-departure',{restore:false});world.developmentEditor?.leaveMap();world.developmentCinema?.leaveMap();world.developmentActorEditor?.leaveMap();world.npcWorld?.leaveMap();ready=false;loadingView.begin(new URL(href,location.href).searchParams.get('character'));input.reset();cancelAttackInput();frameLoop?.setPaused(true);frameDiagnostics.suspend();audio.stopAll();world.nextMapPrefetch?.cancel();world.cancelResourceDownloads?.();},
    release:()=>{staminaNoticeAnchor.dispose();input.dispose();audio.dispose();engine.dispose();},
    navigate:url=>{void runBeforePageReload().finally(()=>location.replace(url));},
    onError:error=>{console.error('[Map departure]',error);loading.classList.add('error');$('#loading-title').textContent='맵 이동을 완료하지 못했습니다';$('#loading-text').textContent='연결을 확인한 후 새로고침해 주세요.';},
  });
  let mapLoadingGeneration;
  mapTransition=createMapTransition({
    prepare:(href,context)=>{
      world.playerJumpSurfaces?.reset();controller?.jump?.reset();
      // 0.3: a road crossed with the next map staged keeps the last frame up and brings the
      // loading screen on only if the change runs long (v03/next-map-prefetch.js quietFor).
      const quiet=world.nextMapPrefetch?.quietFor?.(new URL(href,location.href).searchParams.get('character'),context)??0;
      world.v03?.story?.cancelRaidWarning?.();
      world.villageDoppelganger?.stop?.({silent:true});world.v03Longsword?.reset?.();
      world.v03?.resetGreatAttackFx?.();world.v03?.leaveChainMap?.();townServices?.clear();world.firstPerson?.exit();world.storyboardEvents?.leaveMap();world.toolRecovery=null;world.toolGeneration=(world.toolGeneration??0)+1;world.toolLease?.cancel('map-change',{restore:false});world.developmentEditor?.leaveMap();world.developmentCinema?.leaveMap();world.authoredDataLifetime?.abort();world.authoredPlacements?.leaveMap();
      world.chapterResidents?.leave();
      if(context?.playerTravelFrom&&world.v03?.playing&&!world.v03.story?.sceneActive){
        world.riding?.beginTravel(mapForCharacter(new URL(href,location.href).searchParams.get('character')));
      }else world.riding?.leave();
      world.developmentActors?.leaveMap();
      if(world.authoredMonsters)world.authoredMonsters.leaveMap(typeof mapForCharacter==='function'?mapForCharacter(new URL(href,location.href).searchParams.get('character')):null);
      world.developmentActorEditor?.leaveMap();world.npcWorld?.leaveMap();
      if(!travelResume)saveMapPosition(true);resumePose=null;hudLayout?.close();minimapTravel?.close();if(!quiet)minimap.hide();chapterQuests?.releaseMap();
      leaveElenaReview();
      frameDiagnostics.mapChanged();mapResourceInspector.begin();effectReviewGeneration++;world.effectWorld?.clear();world.sceneryStrikes?.leave();world.destruction?.leave();setFrameWorkContext(world.scene,{active:false,frameId:engine.frameId,generation:world.toolGeneration??0});loadDiagnostics.begin('지역 이동');
      ready=false;loadingAsset=true;staminaNoticeAnchor.reset();staminaFeedback.reset(controller);mapLoadingGeneration=loadingView.begin(new URL(href,location.href).searchParams.get('character'),quiet?{deferMs:quiet,onShow:()=>world.nextMapPrefetch?.screenShown?.()}:undefined);updateButtons();if(!quiet)input.reset();cancelAttackInput();
      boss.combat?.passiveRecovery?.reset();
      frameLoop?.setPaused(true);frameDiagnostics.suspend();if(!quiet){audio.stopAll();audio.play('portal_depart');}actionAudio.reset();
      boss.hide();releaseNpcInteriorInkResources(world.scene);applyPlayerFlash(container?.meshes,boss?.playerReaction,staminaFeedback);for(const enemy of boss.allPooled)enemy.routeState={};
      goldLoot.clearDrops();goldLootView.clear();projectiles.clear();training.setSelected(null);
      combatResult=null;meleeAim?.reset();world?.warriorScabbard?.resetPeaceful({combat:!!(world.v03&&!world.v03.playing)});playerGaze?.reset();lungeState.id=null;lungeState.foe=null;strikeSampler.reset();swordTrail?.clear();mapPortal?.dispose();mapPortal=null;
      world.nextMapPrefetch?.travel(new URL(href,location.href).searchParams.get('character'));world.cancelResourceDownloads?.();
      prepareFixedLayouts(fixedLayoutsForCharacter(new URL(href,location.href).searchParams.get('character'))).catch(()=>{});
    },
    release:async()=>{world.look?.leave();await boss.trimDormantModels();await world.releaseEnvironment?.();world.releaseResourceDownloads?.();},
    load:async (href,context)=>{
      const releaseTravelCover=typeof loadFast!=='undefined'&&loadFast&&typeof coverPreparation==='function'?coverPreparation():null;
      try{
      const url=new URL(href),destination=url.searchParams.get('character'),sourceCharacter=character,waypoint=travelWaypoint(url),loadingGeneration=mapLoadingGeneration;
      url.searchParams.delete('elenaReview');
      url.searchParams.delete('waypoint');
      await prepareFixedLayouts(fixedLayoutsForCharacter(destination));
      const deferNav=Boolean(world.gameplayV03);replaceWorldMap(world,destination,{deferNavigationWarm:deferNav});if(typeof programs==='object'){void programs?.settle();void programs?.begin('map:'+world.mapId);}const navWarm=deferNav?world.warmNavigation?.().catch(()=>null):null;if(world.cave)ensureCaveStoryInspection();if(adaptivePerformance.enter(world.mapId))applyRenderQuality();applyPlainsViewDistance(world,effectivePlainsView(plainsViewDistanceControl.value));applyAdaptiveRange(world,adaptivePerformance.settings.rangeScale,true);applyAdaptiveShadows();character=destination;history.replaceState(null,'',url);
      const handoff=context?.boundary?.to===destination?context.boundary:null;
      if(travelResume){travelResume=false;resumePose=readMapResume(journeyStorage,destination,world,{radius:WARRIOR_DIMENSIONS.moveRadius,portalArrival:false});}
      const spawn=handoff?.position??waypoint?.position??mapSpawn(),left={x:actor.position.x,z:actor.position.z};actor.position.set(spawn.x,0,spawn.z);world.terrain.place(actor.position);preCombatPose.valid=false;
      syncCaveFog(true);
      world.v03?.prepareGreatAttack?.(controller.greatAttackLevel);world.v03?.prepareHitMarks?.();world.v03?.prepareChain?.();world.v03?.prepareSwordWave?.(controller.swordWaveLevel);
      if(handoff){actor.rotation.y=handoff.yaw;world.camera.alpha=handoff.alpha;if(handoff.pan&&input.panOffset)Object.assign(input.panOffset,handoff.pan);}
      if(context?.minimap)applyMinimapArrivalPose(actor,world.camera,input.panOffset,{destination,position:spawn,waypoint});
      else carryPortalPose(actor,world.camera,input.panOffset,{from:handoff?.from??sourceCharacter,to:destination,place:left});
      if(world.v03?.firstSight?.(world.mapId)===true)firstSight(actor,world.camera,input.panOffset,{forwardYaw:config.forwardYaw||0});
      controller.cancelAttack();controller.staggerRemaining=0;controller.hitPose=null;
      animator.transition('idle',{clipTime:0,loop:true,blendDuration:.001});animator.update(.2);
      cameraPitch.follow(cameraFollow.focus(actor,playerHead).add(new Vector3(input.panOffset.x,input.panOffset.y,input.panOffset.z)),0,{snap:true});
      world.camera.getViewMatrix();world.camera.getProjectionMatrix();training.relocate(world.trainingSpawn);
      const skyReady=world.cave?Promise.resolve():world.sky.load(new URL(`${import.meta.env.BASE_URL}assets/sky.json`,location.href));
      loadDiagnostics.phase('download');
      await prepareMapResources(world,new URL(`${import.meta.env.BASE_URL}assets/`,location.href),s=>{loadingView.download(s,loadingGeneration);loadDiagnostics.download(s);},s=>loadingView.stream(s),typeof placedFiles==='function'?{placedFiles}:undefined);
      loadDiagnostics.phase('model');loadingView.preparing(undefined,loadingGeneration);
      const caveElenaWanted=isCave()&&world.v03?.elenaResidentWanted?.()!==false;
      const caveElenaPhase=caveElenaWanted?(world.v03?.elenaRetryPhase?.()??1):1;
      if(caveElenaWanted)void (caveElenaPhase===2?boss?.mourningModels:boss?.elenaModels)?.load?.()?.catch?.(()=>{});
      world.preloadAuthoredMap?.();await loadVillage(world);applyAdaptiveShadows();
      await world.loadAuthoredMap?.();world.look?.arrive();
      world.destruction?.enter();
      if(handoff){const safe=safeRoadArrival(world,actor.position,playerDimensions(actor).moveRadius,movementLimit);actor.position.x=safe.x;actor.position.z=safe.z;world.terrain.place(actor.position);syncCameraFocus(0,{snap:true});}
      world.environment.legacyTrainingModel='scarecrow';updatePlainsBoundaryAtmosphere(world,actor.position,true);world.lighting.follow(actor.position,true);
      $('#build-tag').textContent=isCave()?'CAVERN / 05':isPlains()?'PLAINS / 06':isForest()?'FOREST / 04':'VILLAGE / 03';
      $('#character-name').textContent=isCave()?'Violet Vanguard v5':isPlains()?'Violet Vanguard · 대평원':isForest()?'Violet Vanguard v4':'Violet Vanguard v3';
      $('#character-subtitle').textContent=isCave()?'마녀의 동굴':isPlains()?'대평원':isForest()?'마물의 숲':'숲의 경계 마을';
      $('#character-select').value=releaseSelectionValue(releaseEnabled,character,uiTestEnabled,world?.release);bindMapPortal(handoff?.from??null,context?.playerTravelFrom);
      if(caveElenaWanted){await boss.activateResident(actor,{reset:true,phase:caveElenaPhase});}
      await prepareElenaReview();world.authoredPlacements?.update(0,actor);
      await Promise.all([skyReady,navWarm]);
      assertFrameHealthy();loadDiagnostics.phase('screen');syncCaveFog(true);world.scene.render();await Promise.all([chapterQuests?.prepareEffects?.(),world.goldLootView?.prepare?.(),world.actorContactShadows?.prepare?.(),townServices?.prepareDrops?.(),preloadMapMonsters()]);await waitForSceneReady(world.scene,{onProgress:progress=>{assertFrameHealthy();loadingView.preparing(progress,loadingGeneration);}});assertFrameHealthy();world.scene.render();
      }finally{releaseTravelCover?.();}
    },
    finish:async()=>{
      assertFrameHealthy();
      loadingAsset=false;ready=true;audio.setEnvironment(character);if(!world.nextMapPrefetch?.quietActive)audio.play('portal_arrive');updateButtons();
      world.storyboardEvents?.emit('map-enter',{mapId:world.mapId});
      await new Promise(resolve=>{let done=false;const end=()=>{if(done)return;done=true;clearTimeout(timer);resolve();};const timer=setTimeout(end,120);requestAnimationFrame(()=>requestAnimationFrame(end));});
      assertFrameHealthy();
      applyRenderQuality();loadDiagnostics.finish();mapResourceInspector.captureReady();
      const modalOpen=townServices?.open||characterMenu?.open||hudLayout?.isOpen()||minimapTravel?.isOpen()||uiTest?.isOpen()||motionSpeedControls.isOpen()||$('#help-dialog').open||$('#summon-dialog').open||$('#boss-pattern-dialog').open||$('#character-style-dialog').open||$('#diagnostic-detail-dialog').open;
      const keepHidden=typeof playsHidden==='function'&&playsHidden(),hiddenPause=document.hidden&&!keepHidden,paused=hiddenPause||modalOpen||deathScreen.isOpen()||contextRecovery?.blocked===true;
      frameLoop.setPaused(paused);frameLoop.setBackground?.(!paused&&document.hidden);frameLoop.setUnfocused?.(!paused&&!document.hidden&&keepHidden&&typeof windowBlurred==='boolean'&&windowBlurred);
      audio.setSuspended(hiddenPause||modalOpen||contextRecovery?.blocked===true);
      world.villageStreaming.active=true;
      // 0.3: the arrival picture still covers the screen here, so the place's people, pets and camps are prepared on the
      // covered rule (8 ms slices, no frame waits). Until 2026-12-05 the cover was released when the map's own load
      // ended, and this stretch ran on the in-play rule (1.5 ms a frame): what did not fit in its 4 s was made in play.
      {const releaseArrivalCover=world.v03?coverPreparation():null;try{await Promise.all([world.v03?.arrival?.(),world.look?.settled(LAND_WAIT)]);await settleWorldBehindCover(2500,true);}finally{releaseArrivalCover?.();}}
      assertFrameHealthy();
      if(await world.riding?.finishTravel(position=>{
        const safe=safeRoadArrival(world,position,Math.max(.64,playerDimensions(actor).moveRadius),movementLimit);
        return {...safe,y:world.terrain.heightAt(safe.x,safe.z)};
      }))syncCameraFocus(0,{snap:true});
      loadingView.reveal(mapLoadingGeneration);showMinimap();world.nextMapPrefetch?.arrived(loadingView.shown);
      if(typeof programQueueFor==='function')programQueueFor(engine)?.trickle?.();
      if(!document.hidden)canvas.focus({preventScroll:true});world.developmentCinema?.notifyReady();world.developmentEditor?.notifyReady?.();world.authoringNavigation?.notifyReady();
    },
    onError:error=>{travelResume=false;loadingAsset=false;ready=false;frameLoop?.setPaused(true);audio.setSuspended(true);world.nextMapPrefetch?.cancel();world.cancelResourceDownloads?.();loadDiagnostics.finish(error.message);console.error('[Map transition]',error);const timedOut=error.name==='TimeoutError'||/시간.*초과/.test(error.message);loadingView.fail(timedOut?'맵 이동 시간이 초과되었습니다':'맵 이동을 완료하지 못했습니다',frameFailure?'게임 실행 오류: '+frameFailure.message:timedOut?'준비 작업의 응답이 없어 이동을 중단했습니다. 아래 버튼으로 다시 시도해 주세요.':'아래 오류 내용과 진단 복사 버튼으로 기록을 전달할 수 있습니다.',{retryLabel:frameFailure?'다시 불러오기':'맵 이동 다시 시도',error:frameFailure??error,phase:loadDiagnostics.snapshot()?.failedPhase??'map-transition'});},
  });
  minimapTravel=setupMinimapTravel({element:$('#dot-minimap'),root:$('#app'),
    getState:()=>({character,ready:ready&&!loadingAsset&&!mapTransition?.busy,loading:boss.loading,busy:mapTransition?.failed||frameLoop?.failed||frameLoop?.loadingFailed,staged:!!world.v03?.staged,edition:!!world.gameplayV03,travelBlocked:dest=>world.v03?.travelBlocked?.(dest)===true,canSanctuary:()=>!world.gameplayV03||world.v03?.canVisitSanctuary?.()===true,dead:controller?.dead||boss.playerHp<=0,captured:controller?.captured||controller?.groggy,healing:boss.potions.active,enemies:travelCombatCount()}),
    onTravel:url=>travelFromMinimap(url),resetInput:()=>{input.reset();cancelAttackInput();},onPauseChange:()=>reconcilePlayback()});
  world.scene.onDisposeObservable.addOnce(()=>minimapTravel?.dispose());
  bindMapPortal();
  frameLoop=new FrameLoop(engine,dt=>{
    world.audioLiveness?.pulse?.();
    world.loadProbe?.frame(frameLoop.workMs??0);loadPhaseProbe?.frame(frameLoop.workMs??0);
    // Resize/context callbacks can request an isolated frame while the gameplay loop is paused.
    if(characterMenuOpening||characterMenu?.open)return;
    const firstCollectedFrame=frameDiagnostics.beginFrame((ready||!!world.toolLease?.active)&&!loadingAsset&&frameLoop.running,engine.maxFPS);
    if(frameDiagnostics.collecting)shaderBirths.beginFrame(firstCollectedFrame);
    if(typeof touchLag==='object'&&touchLag){touchLag.follow(frameDiagnostics.collecting);touchLag.begins();}
    const sampleSeen=ready&&!loadingAsset&&!mapTransition?.busy&&frameLoop.running&&!document.hidden&&!frameLoop.background&&(!windowBlurred||touchDevice)&&!world.v03?.covered,sampleActive=sampleSeen&&!world.v03?.staged;
    if(adaptivePerformance.sample(frameLoop.intervalMs||dt*1000,{active:sampleActive&&!world.elenaDomainActive,skipSample:sceneDiagnostics.wasDrawCpuSampled(world.scene?.getFrameId?.())||world.look?.resting===true,targetMs:1000/Math.min(engine.maxFPS||60,60),workMs:frameLoop.workMs??undefined}))applyAdaptivePerformance();
    if(world.look&&!world.look.resting){lookSample.target=1000/Math.min(engine.maxFPS||60,60);lookSample.spent=frameLoop.workMs??-1;lookSample.active=sampleActive;world.look.sample(frameLoop.intervalMs||dt*1000,lookSample);}
    if(thermalGuard){
      thermalSampleState.active=sampleActive;thermalSampleState.told=sampleSeen&&!sampleActive;
      thermalSampleState.workMs=frameLoop.workMs??undefined;
      thermalSampleState.adaptiveLevel=adaptivePerformance.level;
      thermalSampleState.domainActive=!!world.elenaDomainActive;
      thermalSampleState.displayCapSlots=adaptivePerformance.cap;
      heatGauge?.step();
      if(thermalGuard.sample(frameLoop.intervalMs||dt*1000,thermalSampleState))applyAdaptivePerformance();
    }
    if(adaptivePerformance.enabled&&world.gameplayV03)warmAdaptiveShadows(world,ready&&!loadingAsset&&!mapTransition?.busy&&frameLoop.running&&!document.hidden&&world.v03?.playing&&adaptivePerformance.settings.emergency&&adaptivePerformance.settings.shadows&&!boss.combatCount&&(thermalGuard?.stage??0)<2);
    // 0.3: files of the map behind the nearest road, fetched on approach. Owned by this world
    // (v03/next-map-prefetch.js); travel cancels it beside its own downloads.
    if(world.gameplayV03)(world.nextMapPrefetch??=createNextMapPrefetch({world,base:new URL(`${import.meta.env.BASE_URL}assets/`,location.href)})).update(dt,actor?.position,!ready||loadingAsset||!!mapTransition?.busy||!frameLoop.running||!world.v03?.playing||!!world.resourceDownloadStats?.waitStage);
    try{render(dt);}catch(error){
      gameplayTrail()?.fault(world.mapId,'frame-error',boss?.playerHp,error?.message);
      world.toolLease?.cancel('error',{restore:false});
      frameFailure={name:error.name??'Error',message:String(error.message??error).slice(0,240),stack:String(error.stack??'').slice(0,4000),at:new Date().toISOString()};ready=false;
      loadDiagnostics.finish(frameFailure.message);
      frameLoop.failed=true;frameLoop.setPaused(true);input.reset();cancelAttackInput();audio.setSuspended(true);updateButtons();
      console.error('[Game frame]',error);loadingView.fail('게임 실행이 중단되었습니다','다시 불러오기를 눌러 주세요. '+frameFailure.message,{error,phase:'frame'});
    }finally{
      world.outdoorCamera?.endFrame();
      world.caveCamera?.endFrame();
      if(frameDiagnostics.collecting){
        shaderBirths.endFrame();
        frameDiagnostics.set('shaderCompileAttempts',shaderBirths.frameAttempts);
        frameDiagnostics.set('shaderCompileAttemptsBetweenFrames',shaderBirths.betweenAttempts);
      }
      if(typeof touchLag==='object')touchLag?.sent();
      frameDiagnostics.endFrame();
    }
  });
  const syncPlayback=()=>{
    if(mapDeparture?.departing||mapTransition?.busy)return;
    const summonOpen=$('#summon-dialog').open,optionDialogOpen=summonOpen||hudLayout?.isOpen()||uiTest?.isOpen()||world.authoredInteractions?.isOpen()||motionSpeedControls.isOpen()||$('#help-dialog').open||$('#boss-pattern-dialog').open||$('#character-style-dialog').open||$('#diagnostic-detail-dialog').open||$('#software-renderer-notice')?.open,otherSettings=townServices?.open||characterMenuOpening||characterMenu?.open||hudLayout?.isOpen()||minimapTravel?.isOpen()||(optionDialogOpen&&!summonOpen),settingsOpen=summonOpen||otherSettings,keepHidden=typeof playsHidden==='function'&&playsHidden(),hiddenPause=document.hidden&&!keepHidden,paused=hiddenPause||settingsOpen||deathScreen.isOpen()||!!world.gameExited||frameLoop.failed===true||mapTransition?.failed===true||frameLoop.loadingFailed===true||contextRecovery?.blocked===true;
    world.toolLease?.setPaused(paused);
    if(paused)world.firstPerson?.exit();
    if(paused){input.reset();cancelAttackInput();world.hudRaster?.clear();boss?.combat?.passiveRecovery?.reset();}frameLoop.setPaused(paused);frameLoop.setBackground?.(!paused&&document.hidden);frameLoop.setUnfocused?.(!paused&&!document.hidden&&keepHidden&&typeof windowBlurred==='boolean'&&windowBlurred);
    if(paused){if((!characterMenuOpening&&!characterMenu?.open)||frameLoop.failed)text('#live-fps',frameLoop.failed?'실행 오류':'일시정지');frameDiagnostics.suspend({preserveBossBaseline:summonOpen&&!otherSettings&&!document.hidden&&!deathScreen.isOpen()&&frameLoop.failed!==true});}
    audio.setSuspended(hiddenPause||optionDialogOpen||!!world.gameExited||frameLoop.failed===true||mapTransition?.failed===true||frameLoop.loadingFailed===true||contextRecovery?.blocked===true||!!(world.toolLease?.active&&!world.toolLease.audioEnabled));
    world.developmentCinema?.notifyReady();world.developmentEditor?.notifyReady?.();world.authoringNavigation?.notifyReady();world.developmentToolSettings?.refresh();
  };
  const dialogObserver=new MutationObserver(syncPlayback);
  reconcilePlayback=syncPlayback;
  world.wakeToolPlayback=()=>{syncPlayback();wakeRendering();};
  for(const selector of ['#motion-speed-dialog','#help-dialog','#death-dialog','#summon-dialog','#boss-pattern-dialog','#character-style-dialog','#diagnostic-detail-dialog']){
    dialogObserver.observe($(selector),{attributes:true,attributeFilter:['open']});
    // Closing button handlers run before this bubble handler, keeping iOS
    // audio resume directly inside the user's tap, not only a later observer.
    $(selector).addEventListener('click',syncPlayback);
  }
  // Run after the pause bubble handler so reset buttons also retain their final
  // preview frame; combat remains frozen during both settings dialogs.
  for(const selector of ['#motion-speed-dialog','#character-style-dialog'])for(const event of ['click','change','input'])$(selector).addEventListener(event,()=>{if(!mapDeparture?.departing&&!mapTransition?.busy)frameLoop.invalidate();});
  document.addEventListener('visibilitychange',()=>{syncPlayback();if(!document.hidden)frameLoop.restart();});
  window.addEventListener('pagehide',()=>{combatTrail?.flush();staminaNoticeAnchor.reset();frameLoop.setPaused(true);frameLoop.setBackground?.(false);frameLoop.setUnfocused?.(false);frameDiagnostics.suspend();audio.setSuspended(true);});
  // 0.3: sound only while the page paints (audio-liveness.js; iPhone kept playing after the app was closed).
  if(versionRoute.edition&&!world.audioLiveness){audio.enableLiveGuard();world.audioLiveness=createAudioLiveness({playsHidden,onStarve:()=>{audio.setStarved(true);suspendTextBlip();},onRevive:()=>audio.setStarved(false),onBeat:()=>audio.beat()});}
  const restorePlayback=()=>{syncPlayback();frameLoop.restart();frameDiagnostics.suspend({preserveBossBaseline:$('#summon-dialog').open&&!minimapTravel?.isOpen()&&!document.hidden&&!motionSpeedControls.isOpen()&&!$('#help-dialog').open&&!$('#boss-pattern-dialog').open&&!$('#character-style-dialog').open&&!$('#diagnostic-detail-dialog').open&&!deathScreen.isOpen()&&frameLoop.failed!==true});};
  window.addEventListener('pageshow',()=>{windowBlurred=typeof document.hasFocus==='function'?!document.hasFocus():false;restorePlayback();});
  window.addEventListener('focus',()=>{windowBlurred=false;restorePlayback();});
  window.addEventListener('blur',()=>{windowBlurred=true;syncPlayback();});
  if(versionRoute.release==='moonforest-0.2'||world.gameplayV03){
    const notice=createContextRecoveryNotice(document,world.gameplayV03?{translate:t}:undefined);let inputWasSuspended=false;
    contextRecovery=createContextRecovery(engine,{
      restoreReady:world.gameplayV03?()=>!engine._contextWasLost&&!engine._gl?.isContextLost?.()&&villageContextRestoreError(world.scene)===null:null,
      onLost:()=>{inputWasSuspended=input.suspended===true;input.setSuspended(true);cancelAttackInput();frameDiagnostics.suspend();notice.show();syncPlayback();},
      onRestored:()=>{const toolRecovery=world.toolRecovery;world.toolRecovery=null;const toolRestored=toolRecovery?.recover()===true;if(!toolRestored)input.setSuspended((!toolRecovery&&inputWasSuspended)||cinematicAuthoringPreview||!!world.gameExited);notice.hide();if(world?.mapId)minimap.invalidate(world,{all:true}).catch(error=>console.warn('[Minimap]',error));restorePlayback();},
      onTimeout:()=>{input.setSuspended(true);syncPlayback();notice.fail();},
    });
    world.scene.onDisposeObservable.addOnce(()=>{contextRecovery.dispose();notice.dispose();});
  }else engine.onContextRestoredObservable.add(()=>{if(world.toolRecovery){world.toolRecovery.recover();world.toolRecovery=null;}if(world?.mapId)minimap.invalidate(world,{all:true}).catch(error=>console.warn('[Minimap]',error));restorePlayback();});
  syncPlayback();
  if(versionRoute.edition){
    const pageZoom=world.pageZoom=observePageZoom(window);
    world.scene.onDisposeObservable.addOnce(pageZoom.dispose);
  }
  const viewportResize=world.viewportResize=observeViewportSize(canvas, () => {
    if(mapDeparture?.departing||mapTransition?.busy)return;
    applyRenderQuality();
    // Fullscreen can suspend the browser's render callback while Babylon's
    // backing buffer is reallocated. Re-register only the already-running loop.
    frameLoop?.restart?.();
    sceneDiagnostics.requestDrawCpuCapture('viewport-commit');
  },window,{onPending:()=>{if(!mapDeparture?.departing&&!mapTransition?.busy)input.reset();},onLayout:()=>{if(!mapDeparture?.departing&&!mapTransition?.busy)resizeScreenProjection();}});
  world.requestDrawCpuCapture=reason=>sceneDiagnostics.requestDrawCpuCapture(reason);
  // Frame recorder sections other systems may fill (e.g. ambientWakes: actors restored from an off-screen pause this frame).
  world.setFrameDiagnostic=(name,value)=>frameDiagnostics.set(name,value);
  if(combatTrail)world.noteCombatDefeat=(foe,completed)=>gameplayTrail()?.defeat(world.mapId,foe,boss?.playerHp,completed);
  world.requestDeathDiagnostic=reason=>{try{sceneDiagnostics.requestDrawCpuCapture(reason);frameDiagnostics.captureEvent(reason);}catch{/* Optional diagnostic only. */}};
  world.scene.onDisposeObservable.addOnce(viewportResize);
  $('#quality-select').addEventListener('change', event => {
    qualityMode = event.target.value;
    try { equipmentStorage?.setItem('archer-render-quality', qualityMode); } catch { /* Keep the current session choice. */ }
    applyRenderQuality();
  });
  $('#run-button').addEventListener('click', () => { controller?.toggleRun?.(); updateButtons(); });
  const shieldButtonBinding=bindShieldHoldButton($('#guard-button'),{setHeld:actions.setShieldHeld,cancel:actions.cancelShieldInput,tap:actions.guard,drag:versionRoute.edition?actions.shieldDrag:null});
  world.scene.onDisposeObservable.addOnce(()=>shieldButtonBinding.dispose());
  if(!versionRoute.edition){
    const button=$('#potion-button'),action=actions.potion;let lastPress=-Infinity;
    button.addEventListener('pointerdown',event=>{
      if(event.button!==0||button.disabled)return;
      event.preventDefault();lastPress=performance.now();action();
    });
    button.addEventListener('click',event=>{if(event.detail===0&&performance.now()-lastPress>350)action();});
  }
  {
    const button=$('#dodge-button');let lastPress=-Infinity;
    button.addEventListener('pointerdown',event=>{
      if(event.button!==0||button.disabled)return;
      event.preventDefault();lastPress=performance.now();
      if(actions.setDodgeHeld(true,'button:'+event.pointerId,event.pointerType)!==false)try{button.setPointerCapture(event.pointerId);}catch{}
    });
    button.addEventListener('pointerup',event=>{event.preventDefault();lastPress=performance.now();actions.setDodgeHeld(false,'button:'+event.pointerId);if(button.hasPointerCapture?.(event.pointerId))button.releasePointerCapture(event.pointerId);});
    for(const name of ['pointercancel','lostpointercapture'])button.addEventListener(name,event=>actions.cancelDodgeInput('button:'+event.pointerId));
    button.addEventListener('click',event=>{if(event.detail===0&&performance.now()-lastPress>350)actions.dodge();});
  }
  // 0.3 touch jump button (moonforest-0.4.html), beside the dodge button: a press jumps at once.
  if($('#jump-button')){
    const button=$('#jump-button');let lastPress=-Infinity;
    button.addEventListener('pointerdown',event=>{if(event.button!==0||button.disabled)return;event.preventDefault();lastPress=performance.now();actions.jump();});
    button.addEventListener('click',event=>{if(event.detail===0&&performance.now()-lastPress>350)actions.jump();});
  }
  $('#boss-kind').addEventListener('change',()=>{bossSelection.choose($('#boss-kind').value);updateSummonControls();});
  $('#boss-count').addEventListener('change',()=>{bossSelection.setCount($('#boss-count').value);updateSummonControls();});
  $('#monster-kind')?.addEventListener('change',()=>{monsterSelection.choose($('#monster-kind').value);updateSummonControls();});
  $('#goblin-count').addEventListener('change',()=>{if($('#monster-kind'))monsterSelection.setCount($('#goblin-count').value);updateSummonControls();});
  for(const [selector,count,kind] of [['#summon-boss','#boss-count','bear'],['#summon-goblin','#goblin-count','goblin']])$(selector).addEventListener('click',async()=>{
    if(!ready||!isV2()||boss.loading)return;
    try{
      input.reset();attackSources.clear();controller.cancelAttack();controller.staggerRemaining=0;leaveElenaReview();
      const selection=kind==='bear'?bossSelection.current():$('#monster-kind')?monsterSelection.current():null;
      const summoned=await (selection?(kind==='bear'?summonSelectedBoss:summonSelectedMonster)(boss,actor,selection):boss.summon(actor,$(count).value,kind));
      if(!summoned)return;
      $('#summon-dialog').close();
      actionAudio.reset();
      if(!selection?.phase)for(const enemy of boss.encounters.filter(e=>(e.summonKind??e.kind)===(selection?.kind??kind)))audio.play(kind==='bear'?'boss_appear':'goblin_appear',{position:enemy.actor.position,volume:kind==='bear'?1:.45});
      world.camera.radius=Math.max(world.camera.radius,innerWidth<600?11:8);canvas.focus({preventScroll:true});
    }
    catch(error){console.error('[Boss load]',error);toast('보스를 불러오지 못했습니다. 연결을 확인한 뒤 다시 소환해 주세요.');audio.play('ui_error');}
    updateButtons();
  });
  for(const motion of BOSS_ACTIVE_MOTIONS){const li=document.createElement('li');li.textContent=`${motion.label} · ${motion.name}`;$('#boss-motion-list').append(li);}
  for(const motion of GOBLIN_MOTIONS){const li=document.createElement('li');li.textContent=`${motion.label} · ${motion.name}`;$('#goblin-motion-list').append(li);}
  $('#character-select').value = releaseSelectionValue(releaseEnabled,character,uiTestEnabled,world?.release);
  $('#character-select').addEventListener('change', event => {
    if (loadingAsset) return;
    if(isMoonforestRelease(event.target.value)||releaseEnabled){
      if(event.target.value===versionRoute.release&&releaseEnabled)return;
      let url=releaseSelectionUrl(location.href,event.target.value);
      if(event.target.value==='ui-test')url=uiTestSelectionUrl(url,event.target.value);
      mapDeparture.leave(url.href);return;
    }
    if(event.target.value==='ui-test'||uiTestEnabled){
      if(event.target.value==='ui-test'&&uiTestEnabled)return;
      mapDeparture.leave(uiTestSelectionUrl(location.href,event.target.value).href);return;
    }
    const next=validCharacters.includes(event.target.value) ? event.target.value : 'archer';
    const url = new URL(location.href); url.searchParams.set('character', next);
    if(next!==character&&isWorldCharacter(character)&&isWorldCharacter(next)){url.searchParams.set('arrival','portal');mapTransition.travel(url.href,{playerTravelFrom:character});return;}
    if(mapForCharacter(next)!==mapForCharacter(character)){mapDeparture.leave(url.href);return;}
    character=next;history.replaceState(null, '', url);
    loadCharacter();
  });
  $('#attack-speed').addEventListener('input', event => {
    applyAttackSpeed(Number(event.target.value));
    try { equipmentStorage?.setItem(attackSpeedStorageKey(), String(attackSpeed)); } catch { /* Keep the session choice. */ }
  });
  $('#reset-attack-speed').addEventListener('click', () => {
    applyAttackSpeed(1);
    try { equipmentStorage?.setItem(attackSpeedStorageKey(), '1'); } catch { /* Keep the session choice. */ }
  });
  const attackButton = $('#attack-button');
  let lastPointerAttack = -Infinity;
  attackButton.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !ready) return;
    event.preventDefault(); lastPointerAttack = performance.now();
    if (!document.pointerLockElement) try { attackButton.setPointerCapture(event.pointerId); } catch {}
    setAttackHeld(`button:${event.pointerId}`, true,event.pointerType);
  });
  attackButton.addEventListener('pointerup', event => setAttackHeld(`button:${event.pointerId}`, false));
  attackButton.addEventListener('pointercancel', event => cancelAttackInput(`button:${event.pointerId}`));
  attackButton.addEventListener('lostpointercapture', event => cancelAttackInput(`button:${event.pointerId}`,{preserveCompletedCharge:true}));
  attackButton.addEventListener('click', event => { if (event.detail === 0 && performance.now() - lastPointerAttack > 350) actions.attack(); });
  const releaseAttack = () => cancelAttackInput();
  window.addEventListener('blur', releaseAttack);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAttack(); });
  $('#hit-button')?.addEventListener('click', actions.hit);
  $('#death-button')?.addEventListener('click', () => controller?.dead ? actions.revive() : actions.death());
  for (const mode of ['orbit', 'pan']) $(`#${mode}-mode`).addEventListener('click', () => {
    input.cameraMode = mode;
    for (const candidate of ['orbit', 'pan']) { $(`#${candidate}-mode`).classList.toggle('selected', mode === candidate); $(`#${candidate}-mode`).setAttribute('aria-pressed', String(mode === candidate)); }
  });
  $('#zoom-in').addEventListener('click', () => {input.zoom(.85);frameDiagnostics.refresh();frameLoop?.invalidate();});
  $('#zoom-out').addEventListener('click', () => {input.zoom(1.18);frameDiagnostics.refresh();frameLoop?.invalidate();});
  $('#reset-camera').addEventListener('click', resetCamera);
  $('#help-toggle').addEventListener('click', () => { releaseAttack(); input.reset(); $('#help-dialog').showModal(); });
  $('#close-help').addEventListener('click', () => $('#help-dialog').close());
  $('#help-dialog').addEventListener('click', e => { if (e.target === $('#help-dialog')) { const r = e.target.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close(); } });
  document.addEventListener('click',event=>{
    const button=event.target.closest?.('button');
    if(!button||button.disabled||button.closest('.action-controls')||['summon-boss','summon-goblin','death-restart'].includes(button.id))return;
    audio.play(/close|back/.test(button.id)?'ui_back':/help|toggle/.test(button.id)?'ui_open':'ui_click');
  });
  if(plainsReviewEnabled){const {setupPlainsReview}=await import('./plains-review-controls.js');setupPlainsReview({world,getState:()=>({ready:ready&&!loadingAsset&&!mapTransition?.busy,character,x:actor?.position.x,z:actor?.position.z,hp:boss?.playerHp,motion:controller?.state,actionId:controller?.action?.id,charge:controller?.chargeProgress,queued:controller?.queuedAttack}),moveTo:(x,z)=>{input.reset();actor.position.set(x,0,z);world.terrain.place(actor.position);syncCameraFocus(0,{snap:true});},travel:id=>mapTransition.travel(travelUrl(location.href,id))});}
  // Read-only diagnostics make integration QA reproducible without exposing mutable scene objects.
  window.archerPreview = Object.freeze({ inspect: () => ({ ready, character, environment:world.environment, navigation:world.navigation.inspect(), targets:training.targets.map(t=>({id:t.id,position:t.position.asArray(),hits:t.hits})), boss:boss.inspect(), audio:audio.inspect(), renderFrames:frameLoop.frames, equipment: equipment?.inspect() || null, guardToggled: controller?.guardToggled, state: controller?.state, dead: controller?.dead, runToggled: controller?.runToggled, position: actor ? { x: actor.position.x, y: actor.position.y, z: actor.position.z } : null, maxBoneInfluences: maxInfluences, animations: config?.animations, joystickActive: input.joystickPointer !== null, cameraPointerCount: input.cameraPointers.size, camera: { alpha: world.camera.alpha, beta: world.camera.beta, radius: world.camera.radius }, panOffset: { ...input.panOffset } }) });
  // 0.3 runs its own story/quest runtime (src/v03/story.js) instead of the 0.2 chapter quests.
  if(isWorldCharacter(character)&&!versionRoute.edition&&!elenaReviewMode&&new URLSearchParams(location.search).get('legacyUiTest')!=='1'){
    // Refilled per call (every frame on 0.2 maps); chapter-quest.js reads the fields at once (position: the player's vector).
    const {setupChapterQuests}=await import('./chapter-quest.js');
    const chapterQuestState={ready:false,character:'',map:null,position:null,dead:false,combat:false,busy:false};
    chapterQuests=setupChapterQuests({root:$('#app'),world,storage:journeyStorage,getWalletState:()=>goldLoot.saveState,onChestOpened:({tier,position})=>{audio.play('gold_pickup',{position,volume:.95+(tier-1)*.1,rate:.85+(tier-1)*.1});if(tier>=4)audio.play('charge_ready',{position,volume:.28,rate:1.05+(tier-4)*.12});},onInteract:({id,kind,mapId})=>world.storyboardEvents?.emit(kind==='npc'?'npc-interact':'object-interact',{targetId:id,mapId}),openEquipment:()=>{const section=$('.character-info')?.closest('details');if(section)section.open=true;$('#motion-speed-toggle').click();},creditGold:total=>goldLoot.creditCumulative('chapter-one',total),getState:()=>{const s=chapterQuestState;s.ready=ready&&!loadingAsset&&!mapTransition?.busy&&!world.v03?.blocksProgress;s.character=character;s.map=world.mapId;s.position=actor?.position;s.dead=controller?.dead||boss.playerHp<=0;s.combat=boss.combatCount>0;s.busy=controller?.captured||controller?.groggy;return s;},resetInput:()=>{input.reset();cancelAttackInput();},onPauseChange:()=>reconcilePlayback(),heal:amount=>{if(!ready||loadingAsset||boss.playerHp<=0||boss.potions.active)return 0;const gained=Math.min(amount,boss.playerMaxHp-boss.playerHp);if(gained>0){boss.combat.hp+=gained;updateHealthBars();boss.onChange(boss);}return gained;}});uiTest=chapterQuests;
  }else if(uiTestEnabled){
    const {setupUiTest}=await import('./ui-test.js');
    uiTest=setupUiTest({root:$('#app'),storage:journeyStorage,
      getState:()=>({ready:ready&&!loadingAsset&&!mapTransition?.busy,character}),
      resetInput:()=>{input.reset();cancelAttackInput();},onPauseChange:()=>reconcilePlayback(),
      openSettings:()=>$('#motion-speed-toggle').click(),
      heal:amount=>{
        if(!ready||loadingAsset||mapTransition?.busy||controller.dead||controller.captured||controller.groggy||boss.playerHp<=0||boss.potions.active)return 0;
        const gained=Math.min(amount,boss.playerMaxHp-boss.playerHp);if(gained<=0)return 0;
        boss.combat.hp+=gained;updateHealthBars();boss.onChange(boss);audio.play('heal_start',{volume:.65});return gained;
      },
      prepareHealing:()=>{
        if(!ready||loadingAsset||mapTransition?.busy||boss.combatCount>0||controller.dead||boss.playerHp<=1||boss.potions.active)return false;
        boss.combat.hp=Math.max(1,boss.playerHp-120);updateHealthBars();boss.onChange(boss);return true;
      },
    });
    if(import.meta.hot)import.meta.hot.dispose(()=>uiTest.dispose());
  }
  if(isWorldCharacter(character)&&!cinematicAuthoringPreview){
    // Asked every 0.15 s and read at once (authored-interactions.js): one refilled state, and no list while there is no live NPC.
    const interactionState={ready:false,position:null,dead:false,combat:false,busy:false,hidden:false};
    world.authoredInteractions=setupAuthoredInteractions({root:$('#app'),world,getState:()=>{const s=interactionState;s.ready=ready&&!loadingAsset&&!mapTransition?.busy;s.position=actor?.position;s.dead=controller?.dead||boss.playerHp<=0;s.combat=boss.combatCount>0;s.busy=controller?.captured||controller?.groggy;s.hidden=document.hidden;return s;},getLiveNpc:()=>{const list=boss.encounters??EMPTY_LIST;let found=null;for(let i=0;i<list.length;i++){const e=list[i];if(e.type==='npc'||e.category==='npc'||e.config?.npc)(found??=[]).push(e);}return found??EMPTY_LIST;},resetInput:()=>{input.reset();cancelAttackInput();},onPauseChange:()=>reconcilePlayback(),onInteract:({id,kind,mapId})=>world.storyboardEvents?.emit(kind==='npc'?'npc-interact':'object-interact',{targetId:id,mapId})});
    world.scene.onDisposeObservable.addOnce(()=>world.authoredInteractions?.dispose());
  }
  if(isWorldCharacter(character)){
    commercialUi=setupCommercialUi({root:$('#app'),onDiagnostics:()=>$('#diagnostic-expand')?.click()});
    if(world.release==='moonforest-0.2'){
      const {setupHudRasterV1}=await import('./hud-raster-v1.js');
      world.hudRaster=setupHudRasterV1({root:$('#app'),touchDevice,onLayoutChange:()=>hudLayout?.refresh(),keys:versionRoute.edition?{dodge:['ShiftLeft','ShiftRight']}:null});
      world.scene.onDisposeObservable.addOnce(()=>world.hudRaster?.dispose());
      if(import.meta.hot)import.meta.hot.dispose(()=>world.hudRaster?.dispose());
    }
    hudLayout=setupHudLayout({root:$('#app'),storage:equipmentStorage,getReady:()=>ready&&!loadingAsset&&!mapTransition?.busy&&!frameLoop?.failed&&!controller?.dead,resetInput:()=>{input?.reset();cancelAttackInput();},onPauseChange:()=>reconcilePlayback(),onClose:message=>{world.v03Longsword?.invalidateAnchor?.();toast(message);},
      // 0.3: its own quest panel, and a reviewed landscape layout (portrait keeps the authored default).
      ...(versionRoute.edition?{selectors:{quest:'.v03-quest',potion:POTION_SLOTS_HUD_SELECTOR},orientationDefaults:{landscape:hudLandscapeV03},readableText:true,
        ridingPlace:()=>world?.v03?.party?.casting?'heal':null}:{})});
    if(import.meta.hot)import.meta.hot.dispose(()=>{hudLayout?.dispose();commercialUi?.dispose();});
  }
  if(releaseEnabled&&new URLSearchParams(location.search).get('actorLab')==='1'){
    import('./developer-actors.js').then(({setupDeveloperActors})=>{
      if(world.scene.isDisposed)return;
      world.developmentActors=setupDeveloperActors({root:$('#app'),world,battle:boss,getPlayer:()=>actor,travel:id=>mapTransition.travel(travelUrl(location.href,id)),
        getState:()=>({ready:ready&&!loadingAsset&&!mapTransition?.busy,dead:controller?.dead||boss.playerHp<=0,paused:document.hidden||!!document.querySelector('dialog[open]')}),
        interactNpc:(id,position,range=3)=>{
          const limit=Number.isFinite(range)?Math.max(0,Math.min(3,range)):3;
          if(!actor||!ready||loadingAsset||mapTransition?.busy||document.hidden||document.querySelector('dialog[open]')||Math.hypot(actor.position.x-position.x,actor.position.z-position.z)>limit||!world.navigation.segmentClear(actor.position,position,.05))return false;
          return chapterQuests?.talk(id)??false;
        },resetInput:()=>{input.reset();cancelAttackInput();},notify:toast});
    }).catch(error=>{console.error('[Actor lab]',error);toast('배우 실험 도구를 불러오지 못했습니다.');});
  }
  let placementEditorTask=null;
  const getPlacementEditor=async(canOpen=()=>true,{autoEnter=false}={})=>{
    if(!canOpen())throw new Error('오브젝트 편집 설정이 꺼졌습니다.');
    if(world.developmentEditor)return world.developmentEditor;
    // Cache only the module: each caller must retain its own settings generation.
    placementEditorTask??=import('./developer-editor.js').catch(error=>{placementEditorTask=null;throw error;});
    const {setupDeveloperEditor}=await placementEditorTask;
    if(world.scene.isDisposed)throw new Error('맵을 다시 열어 주세요.');
    if(!canOpen())throw new Error('오브젝트 편집 설정이 꺼졌습니다.');
    return world.developmentEditor??=setupDeveloperEditor({root:$('#app'),world,getPlayer:()=>actor,getLiveActors:()=>[...(boss?.encounters??[]).filter(e=>e.active!==false).map(e=>e.actor),...(world.npcWorld?.list()??[]).map(row=>world.npcWorld.get(row.id)?.encounter.actor),...(world.trainingTargets?.editableEncounters?.()??[]).map(e=>e.actor)],getState:()=>({ready:ready&&!loadingAsset&&!mapTransition?.busy&&!document.hidden&&!document.querySelector('dialog[open]')}),storage:journeyStorage,onCommit:()=>minimap.invalidate(world),canApply:()=>world.navigation.free(actor.position,playerDimensions(actor).moveRadius),autoEnter});
  };
  const toolState=()=>({ready:ready&&!loadingAsset&&!mapTransition?.busy,loading:loadingAsset||mapTransition?.busy,dead:controller?.dead||boss.playerHp<=0,hidden:document.hidden,settings:!!document.querySelector('dialog[open]'),failed:frameLoop?.failed===true||mapTransition?.failed===true||frameLoop?.loadingFailed===true});
  // The NPC world asks every frame and reads the fields at once: the same values in one refilled object.
  const npcToolState={ready:false,loading:false,dead:false,hidden:false,settings:false,failed:false};
  const npcWorldState=()=>{const s=npcToolState;s.ready=ready&&!loadingAsset&&!mapTransition?.busy;s.loading=loadingAsset||mapTransition?.busy;s.dead=controller?.dead||boss.playerHp<=0;s.hidden=document.hidden;s.settings=!!document.querySelector('dialog[open]');s.failed=frameLoop?.failed===true||mapTransition?.failed===true||frameLoop?.loadingFailed===true;return s;};
  let npcWorldTask=null,actorEditorTask=null,gameCinematicsTask=null;
  const getNpcWorld=async()=>{
    if(world.npcWorld)return world.npcWorld;
    npcWorldTask??=Promise.all([import('./npc-world.js'),import('./npc-library.js'),import('./asset-catalog.js')]).then(async([{createNpcWorld},{hydrateNpcLibrary},{ASSET_CATALOG}])=>{
      await hydrateNpcLibrary({refresh:true});if(world.scene.isDisposed)throw new Error('맵을 다시 열어 주세요.');
      const runtime=createNpcWorld({world,catalog:ASSET_CATALOG,getState:npcWorldState,storage:journeyStorage,onError:error=>{if(error.name!=='AbortError'){console.error('[NPC]',error);toast(error.message);}}});world.npcWorld=runtime;world.scene.onDisposeObservable.addOnce(()=>runtime.dispose());return runtime;
    }).catch(error=>{npcWorldTask=null;throw error;});return npcWorldTask;
  };
  let authoredMonsterTask=null;
  // active:false prepares (title / resume screen: species preloaded) without
  // placing monsters; startWorld activates the same runtime.
  const getAuthoredMonsters=async({active=true}={})=>{
    if(world.authoredMonsters){if(active)world.authoredMonsters.activate?.();return world.authoredMonsters;}
    authoredMonsterTask??=Promise.all([
      import('./authored-monster-runtime.js'),
      versionRoute.release==='moonforest-0.2'?import('./plains-monster-spawns.js'):null,
    ]).then(([{createAuthoredMonsterRuntime},defaults])=>{
      if(world.scene.isDisposed)throw new Error('맵을 다시 열어 주세요.');
      // Refilled on every call (before and after the battle each frame); the runtime reads it at once.
      const authoredMonsterState={ready:false,dead:false,paused:false};
      const runtime=createAuthoredMonsterRuntime({world,battle:boss,active,getPlayer:()=>actor,getFocus:()=>world.v03?.questSpot??null,barred:id=>world.v03?.denAway?.(id)===true,storage:journeyStorage,defaultDocument:defaults?.PLAINS_MONSTER_SPAWNS,defaultRevision:defaults?.PLAINS_MONSTER_SPAWNS_REVISION,getState:()=>{const s=authoredMonsterState;s.ready=ready&&!loadingAsset&&!mapTransition?.busy;s.dead=controller?.dead||boss.playerHp<=0;s.paused=(document.hidden&&!playsHidden())||dialogOpen()||!!world.toolLease?.active||!!world.storyboardOpening?.blocksGame;return s;},onDefeat:(event,row)=>{if(row.rewardEnabled)townServices?.defeat(event);if(chapterQuests)chapterQuests.defeat(event,{rewardEnabled:row.rewardEnabled,dropAssetId:row.drop.assetId,dropEffectEnabled:row.drop.effectEnabled});else if(row.rewardEnabled)goldLoot.drop(event.kind,event.position);world.developmentStoryboardLive?.defeat(event);try{world.v03?.defeat(event);}catch(error){console.error('[MoonForest 0.4]',error);}},onError:error=>console.error('[몬스터 배치]',error)});
      world.authoredMonsters=runtime;world.scene.onDisposeObservable.addOnce(()=>runtime.dispose());return runtime;
    }).catch(error=>{authoredMonsterTask=null;throw error;});world.authoredMonstersTask=authoredMonsterTask;return authoredMonsterTask.then(runtime=>{if(active)runtime.activate?.();return runtime;});
  };
  // 0.3 starts the living world itself, after the title and the first fight.
  try{if(!versionRoute.edition&&releaseEnabled&&!uiTestEnabled&&new URLSearchParams(location.search).get('cinematicPreview')!=='1'&&(versionRoute.release==='moonforest-0.2'||journeyStorage?.getItem('moonforest-monster-spawns-v1')))void getAuthoredMonsters().catch(error=>console.error('[몬스터 배치]',error));}catch(error){console.error('[몬스터 배치]',error);}
  const getActorEditor=async(canOpen=()=>true)=>{
    if(!canOpen())throw new Error('배우 편집 설정이 꺼졌습니다.');
    if(world.developmentActorEditor)return world.developmentActorEditor;
    actorEditorTask??=Promise.all([import('./actor-editor.js'),getNpcWorld()]).catch(error=>{actorEditorTask=null;throw error;});
    const [{setupActorEditor},npcWorld]=await actorEditorTask;
    if(world.scene.isDisposed)throw new Error('맵을 다시 열어 주세요.');if(!canOpen())throw new Error('배우 편집 설정이 꺼졌습니다.');
    return world.developmentActorEditor??=setupActorEditor({root:$('#app'),world,battle:boss,npcWorld,getMonsterRuntime:getAuthoredMonsters,getPlayer:()=>actor,getState:toolState,storage:journeyStorage,notify:toast});
  };
  world.restoreNpcActors=async()=>{
    if(!releaseEnabled||new URLSearchParams(location.search).get('cinematicPreview')==='1')return;
    try{const raw=journeyStorage?.getItem('moonforest-0.1:npc-world:v1');if(!raw||!JSON.parse(raw).maps?.[world.mapId]?.length)return;const mapId=world.mapId,generation=world.toolGeneration,runtime=await getNpcWorld();if(world.mapId===mapId&&world.toolGeneration===generation&&toolState().ready)await runtime.ensureMap();}catch(error){if(error.name!=='AbortError'){console.error('[NPC restore]',error);toast('저장한 NPC를 열지 못했습니다. '+error.message);}}
  };
  const cinematicToolState=()=>({ready:ready&&!loadingAsset&&!mapTransition?.busy,loading:loadingAsset||mapTransition?.busy,dead:(controller?.dead||boss.playerHp<=0)&&!world.storyboardDeathPlayback,hidden:document.hidden,settings:!!document.querySelector('dialog[open]'),failed:frameLoop?.failed===true||mapTransition?.failed===true||frameLoop?.loadingFailed===true});
  const getGameCinematics=async(canOpen=()=>true)=>{
    if(!canOpen())throw new Error('컷씬 도구 설정이 꺼졌습니다.');
    if(world.developmentCinema)return world.developmentCinema;
    gameCinematicsTask??=import('./cinematic-game.js').catch(error=>{gameCinematicsTask=null;throw error;});
    const {setupGameCinematics}=await gameCinematicsTask;
    if(world.scene.isDisposed)throw new Error('맵을 다시 열어 주세요.');if(!canOpen())throw new Error('컷씬 도구 설정이 꺼졌습니다.');
    return world.developmentCinema??=setupGameCinematics({root:$('#app'),world,battle:boss,getPlayer:()=>actor,storage:journeyStorage,preview:new URLSearchParams(location.search).get('cinematicPreview')==='1',travel:id=>mapTransition.travel(travelUrl(location.href,authoringCharacter(id))),getState:cinematicToolState});
  };
  const eventParams=new URLSearchParams(location.search);
  // Asked every frame while no event plays: the toolState() conditions as one chain of reads (no state object),
  // the dialog query and the storyboard tool's snapshot last. Every term is a plain read, so the order does not matter.
  const storyboardCanStart=()=>{
    if(!(ready&&!loadingAsset&&!mapTransition?.busy)||document.hidden||frameLoop?.failed===true||mapTransition?.failed===true||frameLoop?.loadingFailed===true)return false;
    if((controller?.dead||boss.playerHp<=0)&&!world.storyboardDeathPlayback)return false;
    if(world.toolLease?.active||world.storyboardOpening?.blocksGame||world.developmentStoryboardEditor?.isVisible?.()||document.querySelector('dialog[open]'))return false;
    const linear=world.developmentStoryboardLive?.inspect?.();return !linear||linear.status!=='preparing'&&linear.status!=='scene';
  };
  const storyboardAllowed=releaseEnabled&&!uiTestEnabled&&!['cinematicPreview','cinematic','developer','actorLab','elenaReview','plainsReview','villageReview'].some(key=>eventParams.has(key));
  const ensureStoryboardEvents=async()=>{
    if(world.storyboardEvents||!storyboardAllowed)return world.storyboardEvents;
    const {createStoryboardEvents}=await import('./storyboard-events.js');
    if(world.scene.isDisposed||world.storyboardEvents)return world.storyboardEvents;
    world.storyboardEvents=createStoryboardEvents({storage:journeyStorage,getMap:()=>world.mapId,getCinema:()=>getGameCinematics(),recordQuest:(key,event,story)=>{if(!chapterQuests)throw Error('퀘스트 시스템이 준비되지 않았습니다.');return chapterQuests.event(key,1,event.once?('story-event:'+story.id+':'+event.id):undefined);},onError:error=>{console.error('[스토리 이벤트]',error);toast(error.message);},canStart:storyboardCanStart});
    world.scene.onDisposeObservable.addOnce(()=>world.storyboardEvents?.dispose());
    return world.storyboardEvents;
  };
  let savedStoryboardDraft=null;
  if(storyboardAllowed){try{savedStoryboardDraft=journeyStorage?.getItem('moonforest-storyboard-draft-v1')||null;}catch{savedStoryboardDraft=null;}}
  if(savedStoryboardDraft){
    const [{validateStoryboard},events]=await Promise.all([import('./storyboard-document.js'),ensureStoryboardEvents()]);
    try{const checked=validateStoryboard(savedStoryboardDraft);if(checked?.valid)events?.configure(checked.document);}catch{}
  }
  const toolSessions=createDeveloperToolSessions({getEnabled:id=>developerTools?.enabled(id)===true,getTools:()=>[world.developmentEditor,world.developmentActorEditor,world.developmentCinema,world.developmentStoryboardEditor]});
  world.scene.onDisposeObservable.addOnce(()=>toolSessions.dispose());
  if(import.meta.hot)import.meta.hot.dispose(()=>toolSessions.dispose());
  if(savedStoryboardDraft){
    const {readStoryboardOpening,setupStoryboardOpening}=await import('./storyboard-opening.js');
    const openingStory=readStoryboardOpening(journeyStorage);
    if(openingStory){
      const {setupStoryboardLive}=await import('./storyboard-live.js');
      const live=world.developmentStoryboardLive=setupStoryboardLive({root:$('#app'),storage:journeyStorage,world,battle:boss,getPlayer:()=>actor,getQuests:()=>chapterQuests?.inspect(),getCinema:()=>getGameCinematics(),onEdit:()=>world.developmentStoryboardEditor?.show()});
      world.storyboardOpening=setupStoryboardOpening({root:$('#app'),document:openingStory,live,world,input,isReady:()=>{const state=toolState();return state.ready&&!state.hidden&&!state.settings&&!state.failed;},isFailed:()=>toolState().failed,travel:id=>mapTransition.travel(travelUrl(location.href,authoringCharacter(id))),wake:()=>wakeRendering(),onStart:()=>{world.storyboardGameStarted=true;world.storyboardEvents?.emit('game-start',{mapId:world.mapId});}});
      world.scene.onDisposeObservable.addOnce(()=>{world.storyboardOpening?.dispose();live.dispose();});
    }
  }
  if(releaseEnabled&&new URLSearchParams(location.search).get('cinematicPreview')==='1'){
    getGameCinematics().then(api=>api.notifyReady()).catch(error=>{console.error('[Cinematic player]',error);toast('컷씬 도구를 불러오지 못했습니다.');});
  }
  if(releaseEnabled&&new URLSearchParams(location.search).get('cinematicPreview')!=='1'){
    const settingsDialog=$('#motion-speed-dialog');
    const exitButton=document.createElement('button'),exitScreen=document.createElement('section'),exitStyle=document.createElement('style');
    exitButton.type='button';exitButton.textContent=tr('게임 종료');exitButton.dataset.ui='';settingsDialog.querySelector('.settings-sections').append(exitButton);
    exitScreen.dataset.toolUi='';exitScreen.hidden=true;exitScreen.className='story-game-exit';exitScreen.innerHTML='<div><h1></h1><p></p><button type="button" data-game-restart></button></div>';
    // Written when shown, in the language chosen by then (legacy table); 0.3 dresses it in v03.css.
    const paintExit=()=>{exitScreen.querySelector('h1').textContent=tr('게임을 종료했습니다');exitScreen.querySelector('p').textContent=tr('다시 시작하면 게임을 다시 불러옵니다.');exitScreen.querySelector('button').textContent=tr('다시 시작');};paintExit();
    exitStyle.textContent='.story-game-exit[hidden]{display:none!important}.story-game-exit{position:fixed;inset:0;z-index:1200;background:#101c16;color:#f5edd7;display:grid;place-items:center;text-align:center;font:16px var(--v03-font,system-ui)}.story-game-exit button{min-height:48px;padding:12px 24px;border:1px solid #b9a36e;border-radius:5px;background:#263e2e;color:#fff4d6;font:inherit}';$('#app').append(exitStyle,exitScreen);
    world.showGameExit=()=>{world.gameExited=true;paintExit();exitScreen.hidden=false;input.reset();input.setSuspended(true);audio.stopAll();frameLoop.setPaused(true);exitScreen.querySelector('button').focus?.();};
    exitScreen.querySelector('button').addEventListener('click',()=>location.reload());
    exitButton.addEventListener('click',()=>{if(!ready||loadingAsset||mapTransition?.busy||controller?.dead||boss.playerHp<=0||world.toolLease?.active){toast('플레이 중에 다시 시도해 주세요.');return;}settingsDialog.close();input.reset();input.setSuspended(true);const count=world.storyboardEvents?.emit('game-exit',{mapId:world.mapId})??0;if(count){world.storyboardExitPending=true;wakeRendering();}else world.showGameExit();});
    world.scene.onDisposeObservable.addOnce(()=>{exitButton.remove();exitScreen.remove();exitStyle.remove();delete world.showGameExit;});
    developerTools=world.developmentToolSettings=setupDeveloperToolSettings({host:settingsDialog.querySelector('.settings-sections'),dialog:settingsDialog,storage:equipmentStorage,inGame:true,onDisable:id=>toolSessions.close(id),mounts:{
      nearby:async({host,isCurrent})=>{
        const [{setupNearbyEditor},{listEditableActorHandles}]=await Promise.all([import('./nearby-editor.js'),import('./live-actor-handles.js')]);if(!isCurrent()||world.scene.isDisposed)return;
        const control=setupNearbyEditor({root:$('#app'),world,getPlayer:()=>actor,getState:toolState,
          getActors:()=>[...listEditableActorHandles(world,boss),...(world.npcWorld?.list()??[]).map(row=>({...row,name:row.label,root:world.npcWorld.get(row.id)?.encounter.actor,kind:'actor',source:'npc-authored'}))],
          onAddActor:()=>toolSessions.open('nearby',isCurrent,async current=>{const editor=await getActorEditor(current);if(!current())return false;return editor.enter({isCurrent:current});}),
          onEdit:async(id,row)=>{
            const mapId=world.mapId,generation=world.toolGeneration;
            return toolSessions.open('nearby',isCurrent,async current=>{
              const canOpen=()=>current()&&developerTools?.enabled('nearby')===true&&!world.scene.isDisposed&&world.mapId===mapId&&world.toolGeneration===generation&&ready&&!loadingAsset&&!mapTransition?.busy&&!document.hidden&&!document.querySelector('dialog[open]')&&!controller?.dead&&boss.playerHp>0;
              const editor=await(row?.kind==='actor'?getActorEditor(canOpen):getPlacementEditor(canOpen));
              if(!canOpen())throw new Error('지역이 준비된 뒤 가까운 대상을 다시 골라 주세요.');
              try{if(await editor.enter({selection:id,isCurrent:()=>current()&&developerTools?.enabled('nearby')===true&&world.mapId===mapId&&world.toolGeneration===generation})===false)throw new Error('게임을 준비한 뒤 대상을 다시 골라 주세요.');}catch(error){toast(error.message);throw error;}
            });
          }});
        world.nearbyEditor=control;return {show:control.show,update:control.update,dispose(){control.dispose();if(world.nearbyEditor===control)world.nearbyEditor=null;}};
      },
      authoring:async({host,isCurrent})=>{
        const {setupDeveloperTools}=await import('./developer-tools.js');
        if(!isCurrent()||world.scene.isDisposed)return;
        const openStoryboard=async()=>{
          if(!world.developmentStoryboardEditor){
            const [{setupStoryboardEditor},{setupStoryboardLive}]=await Promise.all([import('./storyboard-editor.js'),import('./storyboard-live.js'),ensureStoryboardEvents()]);
            if(!isCurrent()||world.scene.isDisposed)return false;
            const live=world.developmentStoryboardLive??=setupStoryboardLive({root:$('#app'),storage:journeyStorage,world,battle:boss,getPlayer:()=>actor,getQuests:()=>chapterQuests?.inspect(),getCinema:()=>getGameCinematics(isCurrent),onEdit:()=>world.developmentStoryboardEditor?.show()});
            world.developmentStoryboardEditor=setupStoryboardEditor({root:$('#app'),storage:journeyStorage,getMap:()=>world.mapId,getPosition:()=>actor?.position,studioUrl:new URL('./cinematic-studio.html',location.href).href,onMapEditor:async()=>{const editor=await getPlacementEditor(isCurrent);return editor.enter({isCurrent});},onStart:(document,options)=>live.start(document,options),onStop:()=>live.stop(),onDocumentChange:document=>world.storyboardEvents?.configure(document),getTargets:(mapId,trigger)=>mapId!==world.mapId?[]:trigger==='npc-interact'?(world.npcWorld?.list?.()??[]).map(row=>({id:row.id,name:row.label??'NPC'})):(world.placementOverlay?.instances??[]).filter(row=>row.interaction).map(row=>({id:row.instanceId,name:world.authoredPlacements?.records?.get(row.instanceId)?.entry?.catalog?.name??'오브젝트'}))});
          }
          world.developmentStoryboardEditor.show();return true;
        };
        const tools=setupDeveloperTools({root:$('#app'),managed:true,getState:toolState,studioUrl:new URL('./cinematic-studio.html',location.href).href,
          onStoryboard:()=>toolSessions.open('authoring',isCurrent,openStoryboard),
          onProps:()=>toolSessions.open('authoring',isCurrent,async current=>{const editor=await getPlacementEditor(current);if(!current())return false;return editor.enter({isCurrent:current});}),
          onActors:options=>toolSessions.open('authoring',isCurrent,async current=>{const editor=await getActorEditor(current);if(!current())return false;return editor.enter({...options,isCurrent:current});}),
          onCinema:()=>toolSessions.open('authoring',isCurrent,async current=>{const api=await getGameCinematics(current);if(!current())return false;api.show();})});
        const control=setupAuthoringNavigation({root:$('#app'),host:tools.navigationHost,href:location.href,mapId:world.mapId,getState:()=>({ready:(ready||!!world.toolLease?.active)&&!loadingAsset,mapId:world.mapId}),onMapChange:async id=>{if(!isCurrent()||id===world.mapId)return;await mapTransition.travel(travelUrl(location.href,authoringCharacter(id)));world.developmentEditor?.notifyReady?.();world.developmentCinema?.notifyReady();world.authoringNavigation?.notifyReady();}});
        const lab=document.createElement('a'),url=new URL(location.href);for(const key of ['developer','actorLab','cinematic','cinematicPreview'])url.searchParams.delete(key);url.searchParams.set('actorLab','1');lab.href=url.href;lab.textContent='배우 실험';tools.navigationHost.append(lab);
        world.authoringNavigation=control;return {show:tools.show,notifyReady:control.notifyReady,dispose(){world.developmentStoryboardEditor?.dispose();world.developmentStoryboardEditor=null;if(!world.storyboardOpening){world.developmentStoryboardLive?.dispose();world.developmentStoryboardLive=null;}tools.dispose();control.dispose();lab.remove();if(world.authoringNavigation===control)world.authoringNavigation=null;}};
      },
    }});
    world.scene.onDisposeObservable.addOnce(()=>developerTools?.dispose());
    if(import.meta.hot)import.meta.hot.dispose(()=>developerTools?.dispose());
    // An old editor URL must not override an explicitly disabled setting.
    const authoringEnabled=()=>developerTools?.enabled('authoring')===true;
    if(authoringEnabled()&&new URLSearchParams(location.search).get('developer')==='1'){
      void toolSessions.open('authoring',authoringEnabled,async current=>{const editor=await getPlacementEditor(current,{autoEnter:true});if(current())editor.notifyReady?.();}).catch(error=>{if(authoringEnabled())toast(error.message);});
    }else if(authoringEnabled()&&new URLSearchParams(location.search).get('cinematic')==='1'){
      void toolSessions.open('authoring',authoringEnabled,async current=>{const api=await getGameCinematics(current);if(current())api.show();}).catch(error=>{if(authoringEnabled())toast(error.message);});
    }
  }
  if(versionRoute.edition){
    const needGameplayV03=Boolean(world.gameplayV03);
    // 0.4: the first load's plan and download begin here, while the script below is still on its way (?fast-start=0: only when the load begins).
    // Not for somebody on the road: where he comes out is known only when the load reads his travel.
    if(versionRoute.edition==='moonforest-0.4'&&fastOn('start')&&isVillage()&&!villageReviewEnabled&&!travelWaiting(travelStorage))try{
      resumePose=readMapResume(journeyStorage,character,world,{radius:WARRIOR_DIMENSIONS.moveRadius,portalArrival:false});
      world.firstPicture=titleAhead();world.caveFog?.update(mapSpawn(),elapsed,{force:true});cameraBefore=holdCamera();placeFirstCamera();
      earlyStart=beginStartupResources(world,playerManifestUrl(playerProfile()),{key:firstPlanKey,overlap:overlapStart(),playerFiles,placedFiles,...unseenAway(),onEnd:error=>loadMark('start:'+(error?'early-failed':'early-done'))});loadMark('start:early');
    }catch(error){earlyStart?.drop();earlyStart=null;console.warn('[early start]',error);}
    // 0.4: the land's own pictures and its dearest program beside the map's files, not after them (v03/look/index.js ahead(); ?fast-ahead=0: when the map stands, as before). Quality and shadows are set by here: they are in the program's text.
    if(versionRoute.edition==='moonforest-0.4'&&fastOn('ahead')&&isVillage()){world.look?.ahead();loadMark('land:ahead');}
    const [
      {setupV03,setupHudTooltips},
      destructionMod,
      heavyImpactMod,
      fallingContactMod,
      townServicesMod,
      chapterResidentsMod,
      ridingHorseMod,
    ]=await Promise.all([
      import('./v03/index.js'),
      import('./v03/destruction.js'),
      import('./v03/heavy-impact.js'),
      import('./v03/falling-scenery-hit.js'),
      import('./v03/town-services.js'),
      needGameplayV03?import('./v03/chapter-resident-visits.js'):null,
      needGameplayV03?import('./v03/riding-horse.js'):null,
    ]);
    {
      const {createDestruction}=destructionMod,{heavyImpacts}=heavyImpactMod,{createFallingContact}=fallingContactMod,{setupTownServices}=townServicesMod;
      world.heavyImpacts=heavyImpacts;
      world.onHeavyBodyContact=(position,speed)=>{
        world.v03?.surfaceImpact?.(position,true);
        audio.play('v03_ride_ram_impact',{position,volume:Math.min(.8,speed/16)});
      };
      world.destruction=createDestruction(world,{storage:journeyStorage,preferences:equipmentStorage,enabledByDefault:false,onNavigationChanged:()=>minimap.invalidate(world),
        onFallingContact:createFallingContact(()=>actor,()=>boss,()=>!!world.v03?.playing&&!world.v03.story?.sceneActive&&!world.v03.story?.dialogueOpen&&!loadingAsset&&!mapTransition?.busy)});
      world.scene.onDisposeObservable.addOnce(()=>world.destruction.dispose());
      townServices=setupTownServices({world,root:$('#app'),getWarriorMeshes:()=>world.newRika?.drawn??container?.meshes??[],wallet:goldLoot,player:()=>actor?.position,battle:()=>boss,controls:()=>controller,appearance:()=>equipment,
        usePotion:actions.potion,canOpenPotionPicker:()=>actions.potionSlotsEnabled()&&ready&&!input.suspended&&!document.hidden&&!document.querySelector('dialog[open]')&&allowed('potion')&&!controller.dead&&!controller.captured&&!controller.groggy,onPotionLayout:()=>hudLayout?.refresh(),
        legacy:()=>v03Save.meta().used&&journeyStorage.chapter===1?{...equipmentChoices,armor:journeyStorage.getItem(V03_ARMOR_KEY)}:{},
        canInteract:()=>!!world.v03?.playing&&!world.v03.blocksGame&&!world.v03.story?.sceneActive&&!world.v03.story?.dialogueOpen&&!loadingAsset&&!mapTransition?.busy&&boss.playerAlive&&!boss.combatCount&&!controller?.captured&&!controller?.groggy&&!document.querySelector('dialog[open]'),
        onPause:()=>reconcilePlayback(),notify:message=>toast(message),sound:(cue,options)=>options?.loop?audio.loop(cue,options):options?.stopLoop?audio.stopLoop(cue):audio.play(cue,options),onLevelUp:event=>world.v03?.celebrateLevel?.(event)===true});
      world.scene.onDisposeObservable.addOnce(()=>{townServices?.dispose();townServices=null;});
    }
    if(needGameplayV03){
      const {createChapterResidentVisits}=chapterResidentsMod,{createRidingHorse}=ridingHorseMod;
      world.chapterResidents=createChapterResidentVisits({world,battle:boss,getPlayer:()=>actor,
        // The animals that are fond of whoever is played, and a hand on them (v03/pet-meeting.js).
        storage:versionRoute.edition?journeyStorage:null,petHands:{getPlayer:()=>actor,battle:boss,playerModel:()=>container,getController:()=>controller,forwardYaw:()=>config?.forwardYaw??0,move:()=>allowed('move')?input.value():null,
          bag:()=>townServices?.economy?.state.bag??null,spend:id=>townServices?.economy?.spend(id)===true,weapon:()=>!world.v03?.party?.on&&NON_SWORDSMANSHIP_TROPHIES.has(equipment?.slots?.sword?.profile??'')?equipment.slots.sword.mesh??null:null},
        playSound:(cue,options)=>{try{audio.play(cue,options);}catch{/* sound is optional */}},onDefeat:event=>{
        townServices?.defeat(event);world.v03?.defeat(event);
        if(event.purse!==false)goldLoot.drop(event.kind,event.position,{canLand:(_from,to)=>world.navigation.free(to,.09),heightAt:(x,z)=>world.terrain.heightAt(x,z)});
      }});
      world.scene.onDisposeObservable.addOnce(()=>world.chapterResidents.dispose());
      world.riding=createRidingHorse({world,audio,root:$('#app'),storage:v03Save.journey,player:()=>actor,diagnostics:frameDiagnostics,
        partner:()=>world.v03?.party?.mountCrew?.()??null,
        battle:()=>boss,canRam:()=>!!(world.v03?.playing&&!world.v03.story?.sceneActive&&boss.playerAlive&&!mapTransition?.busy),
        forwardYaw:()=>config?.forwardYaw??0,tell:text=>{if(world.v03?.playing&&world.v03.story?.flash)world.v03.story.flash(text);else toast(text);},
        guide:text=>{if(world.v03?.playing&&world.v03.story?.guide)world.v03.story.guide(text,{seconds:text.includes('\n')?5:2.8});else toast(text);},riderAlive:()=>!controller?.dead&&boss.playerHp>0,
        ridingAllowed:(onArrival=false)=>!!(ready&&!loadingAsset&&world.v03?.playing&&(onArrival||
          !mapTransition?.busy&&!world.v03.blocksGame&&!world.v03.story?.sceneActive&&!input.suspended&&!controller?.captured&&!controller?.groggy))});
      boss.combat.onPlayerDamaged=world.riding.playerDamaged;
      world.hudRaster?.refresh();
      world.scene.onDisposeObservable.addOnce(()=>world.riding.dispose());
    }
    const NON_SWORDSMANSHIP_TROPHIES=new Set(['trophy:goblin-archer-bow','trophy:goblin-shaman-staff','trophy:hobgoblin-club']);
    const isSwordsmanshipEligible=()=>{
      // The title's fight is the longsword's whatever the record wears or the settings say (boot-attract.js).
      const title=world.v03?.titleFight===true;
      if(!world.gameplayV03||!title&&(!world.v03?.playing||!swordsmanshipMode()))return false;
      // With a shield the held attack still takes a stance (combatStyle 'shield'); the Chain of Light keeps its own rules.
      if(!townServices||world.v03?.chainEquipped||world.v03?.party?.casting)return false;
      if(!title&&NON_SWORDSMANSHIP_TROPHIES.has(equipment?.slots?.sword?.profile??''))return false;
      if(!ready||loadingAsset||mapTransition?.busy||world.riding?.active||world.v03.story?.sceneActive||world.v03.story?.dialogueOpen)return false;
      if(!title&&(townServices?.open||characterMenu?.open||dialogOpen()))return false;
      if(!controller||controller.dead||controller.airborne||controller.captured||controller.groggy||(boss?.active&&!boss.playerAlive))return false;
      return true;
    };
    // How the played character strikes with what is worn now (the status window's damage rows; isSwordsmanshipEligible without its moment-to-moment part).
    // light: whether the blow is Elena's; asked for the one of the two who is not played as well (the status window).
    const strikeStyle=(light=!!world.v03?.party?.casting)=>light?'light':!swordsmanshipMode()||world.v03?.chainEquipped||NON_SWORDSMANSHIP_TROPHIES.has(equipment?.slots?.sword?.profile??'')?'plain':townServices?.shieldSlotEmpty?'longsword':'shield';
    let longswordTask=null,doppelgangerTask=null;
    const ensureV03Longsword=async()=>{
      if(world.v03Longsword||!world.gameplayV03||world.scene.isDisposed)return world.v03Longsword??null;
      longswordTask??=import('./v03/v03-longsword-runtime.js').then(({createV03LongswordRuntime})=>{
        if(world.scene.isDisposed)return null;
        world.v03Longsword=createV03LongswordRuntime({
          doc:document,root:$('#app'),canvas,
          getWorld:()=>world,getPlayer:()=>actor,getAnimator:()=>animator,getController:()=>controller,
          getCamera:()=>world.camera,getBattle:()=>boss,getScabbard:()=>warriorScabbard,
          getMoveInput:()=>world.v03?.pilotMovement??input?.value?.(),getBaseRunSpeed:()=>controller?.speeds?.run??4.4371,
          isEligible:isSwordsmanshipEligible,getDoppelganger:()=>world.villageDoppelganger,
          getSprintHeld:()=>!!(input?.dodgeSprintGesture?.sprinting||controller?.sprintHeld),
          getThreat:()=>world.v03?.attackThreat??null,
          getStrikeTarget:()=>{const near=actor?boss?.nearestTarget(actor.position)??null:null;return near&&world.v03?.aimTarget?world.v03.aimTarget(actor.position,near,false):near;},
          // Elena's light and shards come at head and chest (user 2026-12-28: "옥스로 막도록 해줘. 공격 자체도 상반신 공격이기도 하고").
          getRestGuard:()=>boss?.encounters?.some(foe=>foe.kind==='elena'&&foe.active&&foe.brain?.hp>0)?'ochs_left':null,getStyle:()=>world.v03?.party?.on||world.v03?.titleFight||townServices?.shieldSlotEmpty?'longsword':'shield',
          onTapAttack:()=>actions.attack(),onDodgeRoll:()=>actions.dodge(),
          constrainPlayer:prev=>constrainPlayerPosition(prev),
          playSound:(cue,opts)=>{try{audio.play(cue,opts);}catch{}},
          showDamageNumber:(pos,dmg,heavy,kind)=>{if(world.v03?.titleFight)return;try{damageNumbers?.show?.(pos,dmg,heavy,kind);}catch{}},
          toast,
        });
        hudLayout?.rebind?.();
        return world.v03Longsword;
      }).catch(err=>{longswordTask=null;console.warn('[Swordsmanship]',err);return null;});
      return longswordTask;
    };
    const ensureVillageDoppelganger=async()=>{
      if(world.villageDoppelganger||!world.gameplayV03||world.scene.isDisposed)return world.villageDoppelganger??null;
      doppelgangerTask??=import('./v03/village-doppelganger.js').then(({createVillageDoppelganger})=>{
        if(world.scene.isDisposed)return null;
        return world.villageDoppelganger=createVillageDoppelganger({
          doc:document,root:$('#app'),
          getWorld:()=>world,getPlayer:()=>actor,getController:()=>controller,getBattle:()=>boss,
          getLongsword:()=>world.v03Longsword,constrainPlayer:prev=>constrainPlayerPosition(prev),
          playSound:(cue,opts)=>{try{audio.play(cue,opts);}catch{}},
          showDamageNumber:(pos,dmg,heavy,kind)=>{try{damageNumbers?.show?.(pos,dmg,heavy,kind);}catch{}},
          flashPoint:(kind,pos,scale=1)=>{try{if(pos)world.v03?.surfaceImpact?.(pos,kind==='heavy',false,kind,true,scale);}catch{}},
          toast,onHudChange:()=>hudLayout?.refresh?.(),swordTrails:()=>swordTrailSettings.enabled,
        });
      }).catch(err=>{doppelgangerTask=null;console.warn('[Doppelganger]',err);return null;});
      return doppelgangerTask;
    };
    const unsubSwordsmanship=onSwordsmanshipModeChange(enabled=>{
      if(enabled&&world.gameplayV03)void ensureV03Longsword();
      else world.v03Longsword?.reset?.();
      updateButtons();
    });
    if(world.gameplayV03&&swordsmanshipMode())void ensureV03Longsword();
    world.scene.onDisposeObservable.addOnce(()=>{
      unsubSwordsmanship();
      world.villageDoppelganger?.dispose?.();world.villageDoppelganger=null;
      world.v03Longsword?.dispose?.();world.v03Longsword=null;
    });
    // getState() refills one object (boot.js reads each call at once; its frame state is its own copy).
    const v03State={ready:false,failed:false,character:'',mapId:null,pending:0,missing:0};
    const v03HealPoint=new Vector3();
    world.v03=setupV03({root:$('#app'),save:v03Save,trialChapter:v03Trial?.chapter??null,world,input,actions,battle:boss,toast,thermalGuard,liveFps:{get:()=>liveFpsVisible,set:setLiveFpsVisible},
      // How the warrior fights now: the longsword's guards, sword and shield, or plain swings (guards turned off).
      // The title's fight: the longsword is there and in her hands (no shield), or the record's own things again.
      longsword:()=>ensureV03Longsword(),dressAgain:()=>townServices?.apply?.(),wornReady:()=>equipment?.whole?.(),dressHero:()=>world.dressHero?.(),heroAhead:()=>{if(world.dressHero)void openHerFiles();},
      refreshView:()=>{renderActivity.wake();frameLoop?.invalidate();},
      cloakReady:()=>!world.newRika?.rika?.cloak||world.newRika.rika.cloak.ready===true,
      combatStyle:()=>world.v03?.party?.style??(townServices?.shieldSlotEmpty?(swordsmanshipMode()?'longsword':'plain'):'shield'),
      shieldWorn:()=>!world.v03?.party?.on&&!!townServices?.shieldWorn,
      // Chapter 2 (v03/party): the player's model to hide and to copy, what a blow is worth, how far one may go.
      playerModel:()=>container,attackPower:()=>townServices?.attackPower??0,movementLimit,cancelAttack:()=>{cancelAttackInput();world.v03Longsword?.reset?.();},
      viewProjection:()=>world.scene?.getTransformMatrix?.()?.m??null,
      swordTrails:()=>swordTrailSettings.enabled,
      startDoppelgangerDuel:async opts=>{
        if(swordsmanshipMode())await ensureV03Longsword();
        const dop=await ensureVillageDoppelganger();
        return dop?dop.start(opts):false;
      },
      stopDoppelgangerDuel:()=>world.villageDoppelganger?.stop?.({silent:true}),
      forwardYaw:()=>config?.forwardYaw??0,
      // at: over somebody else's head ({x,y,z}, chapter 2); without it over the player's.
      showHealNumber:(amount,at=null)=>{if(world.v03?.titleFight||!actor||!(amount>0)||!damageNumbers)return;if(at)v03HealPoint.set(at.x,at.y,at.z);else{v03HealPoint.copyFrom(actor.position);v03HealPoint.y+=playerDimensions(actor).feedbackHeight;}damageNumbers.show(v03HealPoint,`+${amount}`,false,'heal');},
      projectFeet:point=>screenProjection?.transform?screenProjection.project(point):null,
      offerMount:()=>world.riding?.offer(),ownsMount:()=>world.riding?.owned??null,
      // U48: trees between the camera and the one being talked to fade like those before the hero.
      heroEyes:out=>playerGaze?.eyes?.(out)===true,
      viewPartner:(point,height,eyes=null)=>{if(point)world.treeOcclusion?.setPartner?.(point.x,point.z);else world.treeOcclusion?.clearPartner?.();playerGaze?.setTarget(point,height,eyes);},
      faceWaveTarget:(yaw,id)=>{
        if(actor&&combatResult?.actionId===id&&!combatResult.captured&&!combatResult.staggered&&!combatResult.greatAttack)
          faceStrike(yaw+(config.forwardYaw||0),combatResult.state);
      },
      getPlayer:()=>actor,getController:()=>controller,openTownShop:(id,view)=>townServices?.openShop(id,view),
      // The Chain of Light moves the warrior through the same checks as walking (v03/light-chain.js).
      constrainPlayer:previous=>constrainPlayerPosition(previous),playerRadius:()=>playerDimensions(actor).moveRadius,
      getState:()=>{const s=v03State;s.ready=ready&&!loadingAsset&&!mapTransition?.busy;s.failed=frameLoop?.failed===true||frameLoop?.loadingFailed===true||mapTransition?.failed===true;s.character=character;s.mapId=world.mapId;
        // Only block the title reveal veil on pending geometry; progressive high-res texture
        // upgrades stream seamlessly after the base textures are already crisp on screen.
        // The title opens when nothing is still coming: neither models nor (0.4) programs that something in the picture waits for.
        s.missing=programQueueFor(engine)?.wanted??0;s.pending=(world.environment?.geometryPending??0)+s.missing;return s;},
      // Load trace (v03/load-trace.js): what the first load used, read when the menu appears or the file is asked for.
      // The black title's own measurements (v03/title-probe.js): first title of a page only, while the load trace still runs.
      titleProbe:(action,reason)=>{
        if(action==='start'){loadPhaseProbe?.stop('title');if(!world.loadProbe&&globalThis.__moonforestLoadMark)world.loadProbe=createTitleProbe({scene:world.scene,engine,sync:new URLSearchParams(location.search).get('titleprobe')==='1',pending:()=>[world.environment?.geometryPending??0,world.environment?.highTexturePending??0]});}
        else if(action==='stop')world.loadProbe?.stop(reason);
        else{world.loadProbe?.stop();world.loadProbe=null;loadPhaseProbe?.stop('left');loadPhaseProbe=null;}
      },
      // The menu stands, or play has begun: what was needed until here is the list of the start, the rest is this map's.
      startEnded:()=>{tellMenu?.();laterFiles?.open();buildBehind();audio.holdEffects(false);if(programs?.stats.place?.startsWith('start'))programs.menu();if(!restAsked){restAsked=true;void restOfWays();void askRestOfMap();}if(programs?.stats.place?.startsWith('start'))setTimeout(()=>{if(!programs.stats.place?.startsWith('start'))return;void programs.settle();void programs.begin('map:'+world.mapId);},3000);},
      loadTraceContext:()=>({...programReport(),titleProbe:world.loadProbe?.report()??null,loadProbe:loadPhaseProbe?.report()??null,scenery:sceneryLoadStats(),load:loadDiagnostics.snapshot(),downloads:recentResourceDownloadStats(),ahead:{...aheadStats},manifestReads:{...manifestReadStats},graphics:engine?readRendererInfo(engine):null,gpuTier,
        webgl:engine?.webGLVersion??null,parallelShaderCompile:!!engine?.getCaps?.().parallelShaderCompile,antialias:engine?.getCreationOptions?.().antialias??null,
        playerTextures:playerTextureSelection,renderResolution:renderResolution(),longTasks:longTaskLog?.snapshot()??null,preparedShaders:engine?inspectPreparedEffects(engine):null,
        compiledShaders:Object.keys(engine?._compiledEffects??{}).length,textureMemory:estimateTextureMemory(engine),ktxWorker:inspectKtxWorkerPool(),meshoptWorker:inspectMeshoptWorkerPool(),
        adaptiveLevel:adaptivePerformance.level,build:[...document.querySelectorAll('script[src]')].map(node=>node.getAttribute('src').split('/').pop()).slice(0,6)}),
      // Run-trail vitals (boot.js, every 5 s): small numbers only.
      vitals:()=>{const health=contextHealth(world.scene?.getEngine?.());return {map:world.mapId??null,frames:frameLoop?.frames??0,gapMs:Math.round(frameLoop?.intervalMs??0),level:adaptivePerformance.level,lost:health?.lost??null,restored:health?.restored??null,meshes:world.scene?.meshes.length??0,textures:world.scene?.textures.length??0,audio:audio.context?.state??null,starves:world.audioLiveness?.inspect().starves??null};},
      restoreScenery:()=>{
        if(!ready||loadingAsset||mapTransition?.busy||!world.destruction)return false;
        world.destruction.restoreAll();
        if(actor&&world.navigation){
          const p=actor.position,limit=movementLimit(p),bodyRadius=playerDimensions(actor).moveRadius;
          const radius=world.riding?.active?Math.max(.64,bodyRadius):bodyRadius;
          if(!world.navigation.free(p,radius,limit)){
            const safe=world.navigation.findFree(p,radius,limit);
            p.set(safe.x,world.terrain.heightAt(safe.x,safe.z),safe.z);
          }
        }
        return true;
      },
      resetStage:v03ResetStage,openSettings:()=>$('#motion-speed-toggle').click(),
      // resume: continuing a record that was saved on another map. The player arrives where the
      // record left them, not at the road's end, and the place stood on now is not written into that record.
      travel:(id,options)=>{travelResume=options?.resume===true;return mapTransition.travel(travelUrl(location.href,id));},
      startWorld:()=>{void getAuthoredMonsters().catch(error=>console.error('[몬스터 배치]',error));},
      // The reverse: the roaming monsters leave (back to the title on the same page). A runtime still loading is stopped once it arrives.
      stopWorld:()=>{world.firstPerson?.exit();if(world.authoredMonsters)world.authoredMonsters.deactivate?.();else void world.authoredMonstersTask?.then(runtime=>runtime.deactivate?.(),()=>{});},
      setScore:(key,fade)=>audio?.setScore?.(key,fade),lendMusic:(key,fade)=>audio?.lendMusic?.(key,fade),takeMusicBack:fade=>audio?.takeMusicBack?.(fade),setQuiet:(on,fade)=>audio?.setQuiet?.(on,fade),holdCombatMusic:on=>audio?.holdCombat?.(on),
      takeMusic:options=>audio?.takeMusic?.(options),enterMusic:(key,options)=>audio?.enterMusic?.(key,options),giveMusicBack:now=>audio?.giveMusicBack?.(now),
      prefetchScore:key=>audio?.prefetchScore?.(key),
      setSfxMuted:value=>audio?.setSfxMuted?.(value),
      setAudioMix:mix=>audio?.setMix?.(mix),
      addMusic:entries=>audio?.addMusic?.(entries),setScoreMap:map=>audio?.setScoreMap?.(map),
      decodeClip:url=>audio?.decodeClip?.(url)??Promise.resolve(null),playClip:(buffer,options)=>audio?.playClip?.(buffer,options)??null,
      prepareWorld:()=>{void getAuthoredMonsters({active:false}).then(runtime=>runtime.preload?.()).catch(error=>console.error('[몬스터 배치]',error));},
      // Adds story scenery through the map's placement runtime (streaming,
      // collision and outlines included). Already-present ids are skipped.
      placeProps:async props=>{
        const runtime=world.authoredPlacements;if(!runtime||runtime.disposed||runtime.mapId!==world.mapId||!runtime.applied)return false;
        const have=new Set(runtime.document.instances.map(instance=>instance.instanceId)),extra=[];
        for(const prop of props){
          if(have.has(prop.id))continue;
          const entry=runtime.catalog?.entries?.find(row=>row.assetId===prop.asset);if(!entry)continue;
          const half=(prop.yaw??0)/2;
          extra.push({instanceId:prop.id,assetId:prop.asset,assetVersion:entry.version??entry.contentHash,transform:{position:[prop.x,world.terrain.heightAt(prop.x,prop.z),prop.z],rotation:[0,Math.sin(half),0,Math.cos(half)],scale:prop.scale??1},attachment:{surface:'ground',normal:[0,1,0],offset:0,supportId:'terrain'},collision:prop.collision??'solid'});
        }
        if(!extra.length)return true;
        await runtime.apply({...runtime.document,revision:runtime.document.revision+1,instances:[...runtime.document.instances,...extra]});return true;
      },
      rest:()=>{if(!ready||!boss||boss.playerHp<=0)return false;boss.combat.hp=boss.playerMaxHp;boss.potions.reset?.();townServices?.rest();controller?.resetStamina?.();updateHealthBars();boss.onChange(boss);saveMapPosition(true);world.dayCycle?.restUntilMorning();world.v03Remaster?.restUntilMorning();return true;},
      setMapMarkers:list=>minimap.setMarkers(list),
      playerLevel:()=>townServices?.economy.progression.level??1,
      ...(townServices?{settleQuest:(quest,step)=>townServices.settleQuest(quest,step),hasSettledQuest:id=>townServices.economy.hasSettledQuest(id)}:{}),
      // The bag, gold, growth and horse the people of this chapter set out with, once (v03/data/chapter-kits.js).
      beginChapter:id=>{const kit=CHAPTER_KITS[id];if(!kit)return;townServices?.begin(kit);if(kit.horse)world.riding?.grant?.();},
      creditQuestExperience:(ids,quiet,chapter)=>townServices?.creditQuestExperience(ids,quiet,chapter)??0,
      creditGold:(source,amount)=>goldLoot.creditCumulative(source,amount),
      addPotions:count=>{if(townServices)return townServices.addPotions(count);if(!boss)return 0;const before=boss.potions.remaining;boss.potions.remaining=Math.min(POTION.uses,before+count);updateButtons();return boss.potions.remaining-before;},
      // Errands (v03/errands.js): bag items, village service events.
      grantItem:(id,count)=>{if(!townServices?.economy.grant(id,count))return false;townServices.apply();return true;},
      noticeReward:text=>townServices?.noticeReward(text)===true,
      spendItem:(id,count)=>!!townServices?.economy.spend(id,count),itemCount:id=>townServices?.economy.state.bag[id]??0,
      // Where a find of the story lies on this map ({x,z}), or null; itemLying: whether it does.
      lyingItem:id=>townServices?.economy.state.drops.find(drop=>drop.mapId===world.mapId&&drop.rewards[id]>0)?.position??null,itemLying(id){return this.lyingItem(id)!==null;},canDrink:()=>townServices?.canDrink()===true,
      // Jeffrey's defense errand: a lost stage puts the gear wear back as it was at the talk.
      gearCondition:()=>townServices?.economy.wearSnapshot()??null,restoreGearCondition:snapshot=>{if(townServices?.economy.restoreWear(snapshot))townServices.apply();},
      onTownEvent:fn=>{if(townServices)townServices.economy.onEvent=fn;},
      grantArmor:id=>{if(townServices)return townServices.grantArmor(id);if(!V03_ARMOR_DEFENSE[id])return false;try{if(journeyStorage?.getItem(V03_ARMOR_KEY)===id)return false;journeyStorage?.setItem(V03_ARMOR_KEY,id);}catch{return false;}if(boss)boss.combat.defense=playerDefense();audio.play('equip');return true;},
      playSound:(cue,options)=>{try{audio.play(cue,options);}catch{/* sound is optional */}},
      hush:seconds=>{try{audio.hush(seconds);}catch{/* sound is optional */}},
      // 0.3's own effects (v03/sfx-extra.js), added once the loading card has closed (boot.js).
      addSounds:entries=>audio.addSounds(entries),
      // Starts sound without a tap where the browser already allows it (a reloaded new game).
      // A new game in place (0.3): the slot storage was wiped and rebound; drop what memory still holds from the old record.
      // Another record was bound to this page (save.bindTo): read again what is kept in memory from the record.
      reloadProgress:()=>{world.destruction?.enter();goldLoot.reload();world.riding?.reload();townServices?.reset(true);resumeStore.last='';resumePose=readMapResume(journeyStorage,character,world,{radius:WARRIOR_DIMENSIONS.moveRadius,portalArrival:false});if(boss){boss.combat.defense=playerDefense();boss.potions.reset?.();boss.combat.hp=boss.playerMaxHp;}controller?.resetStamina?.();world.authoredMonsters?.reloadSaved?.();world.v03Remaster?.reloadClock?.();updateHealthBars?.();return true;},
      restartProgress:()=>{world.destruction?.enter();goldLoot.reload();world.riding?.reload();townServices?.reset(false);resumePose=null;resumeStore.last='';if(boss){boss.combat.defense=playerDefense();boss.potions.reset?.();boss.combat.hp=boss.playerMaxHp;}controller?.resetStamina?.();world.v03Remaster?.reloadClock?.();updateHealthBars?.();return true;},
      unlockAudio:()=>{try{return audio.unlock();}catch{return null;}},
      exit:()=>world.showGameExit?.(),wake:()=>wakeRendering()});
    world.scene.onDisposeObservable.addOnce(()=>{interruptGreatAttack();world.v03?.dispose();});
    {
      const root=$('#app'),scene=world.scene,launch=document.createElement('button');
      launch.type='button';launch.dataset.chapter='bag';launch.id='character-menu-toggle';
      launch.setAttribute('aria-label',tr('가방'));launch.setAttribute('aria-keyshortcuts','I');launch.setAttribute('aria-haspopup','dialog');
      const statusLaunch=document.createElement('button');
      statusLaunch.type='button';statusLaunch.dataset.chapter='status';statusLaunch.id='character-status-toggle';
      statusLaunch.setAttribute('aria-label',t('char.tab.Status'));statusLaunch.setAttribute('aria-keyshortcuts','C');
      statusLaunch.setAttribute('aria-haspopup','dialog');statusLaunch.title=t('hud.tip.status');
      root.querySelector('.top-actions').append(statusLaunch,launch);commercialUi?.refresh();world.hudRaster?.refresh();
      const hudTooltips=setupHudTooltips(root);
      const canOpen=()=>!scene.isDisposed&&ready&&world.v03?.playing&&!world.v03.blocksGame&&!world.v03.story?.sceneActive&&!world.v03.story?.cutActive&&!world.v03.story?.scenePending&&!world.v03.story?.dialogueOpen&&
        !loadingAsset&&!mapTransition?.busy&&!frameLoop.failed&&!world.gameExited&&!contextRecovery?.blocked&&!world.toolLease?.active&&!controller?.dead&&!controller?.captured&&!document.hidden&&!document.querySelector('dialog[open]');
      let menuModules;
      const loadMenu=()=>menuModules??=Promise.all([import('./v03/character-menu.js'),import('./v03/character-menu.css')]).catch(error=>{
        menuModules=null;throw error;
      });
      const warmMenu=()=>{void loadMenu().catch(()=>{});};
      for(const action of [launch,statusLaunch]){
        for(const event of ['pointerenter','pointerdown','focus'])action.addEventListener(event,warmMenu,{once:true});
      }
      const open=async page=>{
        if(characterMenuOpening||!canOpen())return;
        // The portrait draws the real head; leave first person before it opens.
        world.firstPerson?.exit();
        const startingMap=world.mapId,startingActor=actor,startingGeneration=world.toolGeneration;
        characterMenuOpening=true;root.dataset.characterMenuOpening='';reconcilePlayback();
        try{
          const [{createCharacterMenu}]=await loadMenu();
          if(!canOpen()||!launch.isConnected||startingMap!==world.mapId||actor!==startingActor||startingGeneration!==world.toolGeneration)return;
          characterMenu??=createCharacterMenu({root,mount:()=>world.riding?.wardrobe,onPause:()=>{input.reset();cancelAttackInput();reconcilePlayback();},
            // Chapter 2: whoever is played stands where the warrior would (party.js); the portrait is of that body.
            subject:who=>{const party=world.v03?.party,figure=party?.on?party.figure?.(who??undefined):null;
              if(actor&&figure)return {camera:world.camera,scene,actor,royalCape:null,standingIdle:null,ridingEquipment:null,canvasRect:canvas.getBoundingClientRect(),...figure};
              const worn=world.newRika?.figure?.(world.riding?.riderEquipment?{idle:animator?.clips.idle,gear:world.riding.riderEquipment}:null);if(actor&&worn)return {camera:world.camera,scene,actor,royalCape:null,standingIdle:null,ridingEquipment:null,canvasRect:canvas.getBoundingClientRect(),...worn};
              return actor&&({camera:world.camera,scene,actor,
              meshes:world.royalCape?.portraitMeshes?[...(container?.meshes??[]),...world.royalCape.portraitMeshes]:container?.meshes,
              royalCape:world.royalCape??null,height:playerDimensions(actor).height,
              standingIdle:world.riding?.riderEquipment?animator?.clips.idle:null,ridingEquipment:world.riding?.riderEquipment,canvasRect:canvas.getBoundingClientRect()});},
            read:who=>{
              const stats=equipmentStats(equipmentChoices),defense=playerDefense();
              const base={name:world.v03?.playing?({elena:'엘레나',joachim:'요아힘'})[world.v03.party?.active]??'리카':null,equipment:townServices?.equippedFinishes??{...equipmentChoices},tradeBag:townServices?.bag(),attackBonus:townServices?.attackPower??stats.attackBonus,blows:townServices?blowsOf({style:strikeStyle(),attack:townServices.attackPower}):null,rearCritical:!world.v03?.party?.casting,defense,armorDefense:townServices?.armorDefense??defense-stats.defense,
                // The skills page teaches the blade alone unless a shield is worn (character-menu-data.js combatSkills).
                shield:townServices?!noShieldArm():undefined,progression:townServices?.economy.progression,quickSlots:townServices?.economy.state.quickSlots,
                canUseSlot:slot=>allowed('potion')&&!controller.captured&&!controller.groggy&&townServices?.canDrink(slot),
                hp:boss.playerHp,maxHp:boss.playerMaxHp,stamina:controller.stamina,maxStamina:controller.maxStamina,
                gold:goldLoot.balance,potions:townServices?.remaining??boss.potions.remaining,canUsePotion:allowed('potion')&&!controller.captured&&!controller.groggy&&(townServices?townServices.canDrink():boss.canUsePotion),
                touch:root.dataset.hudInput==='touch',allows:allowed,wardrobe:null,cloakHung:()=>world.newRika?.rika?.cloak?.hung??Promise.resolve()};
              // Two people, two pages (party-gear.js).
              return townServices&&world.v03?.party?.on?personState(base,{party:world.v03.party,who,worth:townServices.worth,blowsFor:light=>blowsOf({style:strikeStyle(light),attack:townServices.attackPower})}):base;
            },
            equip:(slot,id)=>{const select=$('#'+slot+'-select');select.value=id;select.dispatchEvent(new Event('change'));},
            equipItem:id=>{const ok=townServices?.equip(id);if(ok){if(swordsmanshipMode()&&townServices?.shieldSlotEmpty)void ensureV03Longsword();updateButtons();}return ok;},
            unequipItem:slot=>{const ok=townServices?.unequip(slot);if(ok){if(swordsmanshipMode()&&townServices?.shieldSlotEmpty)void ensureV03Longsword();updateButtons();}return ok;},
            registerItem:(id,slot)=>townServices?.register(id,slot),unregisterItem:slot=>townServices?.unregister(slot),usePotion:actions.potion,
            learnSkill:id=>{
              if(!townServices?.economy.learnSkill(id))return false;
              townServices.apply();return true;
            },
            refundSkills:()=>{
              if(!townServices?.economy.refundSkills())return false;
              townServices.apply();return true;
            },
          });
          characterMenu.show(page);
        }catch(error){console.error('[Character menu]',error);toast('캐릭터 메뉴를 열지 못했습니다.');}
        finally{characterMenuOpening=false;delete root.dataset.characterMenuOpening;if(!scene.isDisposed)reconcilePlayback();}
      };
      launch.addEventListener('click',()=>open('Inventory'));
      statusLaunch.addEventListener('click',()=>open('Status'));
      const hotkeys={KeyI:'Inventory',KeyC:'Status',KeyU:'Skills'};
      const shortcut=event=>{
        if(event.repeat||event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||event.target?.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName))return;
        if(hotkeys[event.code]&&canOpen()){event.preventDefault();void open(hotkeys[event.code]);}
      };
      window.addEventListener('keydown',shortcut);
      const dispose=()=>{window.removeEventListener('keydown',shortcut);hudTooltips.dispose();statusLaunch.remove();launch.remove();characterMenu?.dispose();characterMenu=null;};
      scene.onDisposeObservable.addOnce(dispose);
      if(import.meta.hot)import.meta.hot.dispose(dispose);
    }
    hudLayout?.rebind?.();
    // 0.3 layered (recoverable) health on monster bars.
    bossHealthBars.decorate=(element,foe)=>world.v03?.decorateFoeBar?.(element,foe);
    // Development-only handle for QA from the console; never present in a build.
    // The same handle on a build when the address carries ?qa (inspection only).
    if(import.meta.env.DEV||new URLSearchParams(location.search).has('qa')){window.moonforestV03=world.v03;window.moonforestQA={fast:setFast,get programs(){return programReport();},get dayCycle(){return world.dayCycle;},get meadow(){return world.meadow;},get world(){return world;},get engine(){return engine;},get battle(){return boss;},get player(){return actor;},get preparedShaders(){return inspectPreparedEffects(engine);}};}
    if(import.meta.hot)import.meta.hot.dispose(()=>world.v03?.dispose());
  }
  loadCharacter();
} catch (error) {
  const say=()=>loadingView.fail('3D 화면을 시작하지 못했습니다',engine?'진단을 복사해 전달한 뒤 페이지를 새로고침해 주세요.':'3D 그래픽(WebGL)이 필요합니다. 브라우저 설정에서 하드웨어 가속을 켜거나, 최신 Chrome, Edge, Safari로 열어 주세요.',{error,phase:'engine-initialization',retry:false});
  say();console.error(error);
  // The language pack is still on its way here, and nothing after this line would translate the card (user 2026-12-29).
  if(globalThis.__moonforestSplash)void startLanguage().then(()=>{say();translateTree(document.getElementById('loading'));});
}
