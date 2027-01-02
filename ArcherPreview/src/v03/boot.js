// MoonForest 0.4 shell: logo → title (attract battle) → prologue → play.
// It owns no engine, scene, frame loop or timer loop: main.js calls update(dt)
// from the existing game frame, and every stage change goes through `api`.
import {createTitleScreen,CREDIT_LINKS} from './title-screen.js';
import {upgradeSelects} from './custom-picker.js';
import {createSaveTransfer} from './save-transfer.js';
import {createSaveStore} from './save-store.js';
import {createGreatAttackFx} from './great-attack-fx.js';
import {createStarfallAura} from './starfall-aura.js';
import {starfallGather} from './great-attack.js';
import {createRewardCelebration} from './reward-celebration.js';
import {playRewardCue} from './reward-cues.js';
import {createGallery} from './gallery.js';
import {createOpening} from './opening.js';
import {createAttractPilot,createSwordPilot} from './attract-pilot.js';
import {createTitleAttractController} from './boot-attract.js';
import {createStory} from './story.js';
import {createConfirmDialog} from './confirm-dialog.js';
import {createPlayerCombatLock} from './player-combat-lock.js';
import {createCombatFeel} from './combat-feel.js';
import {createHitMarks} from './hit-marks.js';
import {createSwordWave,nearestWaveTargetIndex} from './sword-wave.js';
import {swordWaveStats,WAVE_SWINGS} from './sword-wave-data.js';
import {createPostureTracker,SWORD_PARRY_CONFIG} from './sword-parry.js';
import {bladeAsWas,createBladeRules} from './blade-rules.js';
import {createFoeFlinch} from './foe-flinch.js';
import {createStrikeWhip} from './strike-whip.js';
import {SWORD_WAVE_LUNGE} from './strike-approach.js';
import {createSlowFx,mountSlowFxSettings} from './slow-fx.js';
import {createLoadingLore} from './loading-lore.js';
import {createQuestMarkers} from './quest-markers.js';
import {createCursors} from './cursors.js';
import {createOrientationGate,isIos} from './orientation-gate.js';
import {setupUiScale} from './ui-scale.js';
import {setupAudioMix,mountAudioSettings} from './audio-mix.js';
import {watchStaleBuild,newBuildOut,checkNewBuild,buildUpdateUrl,runningMainModule} from './stale-build.js';
import {setupBgm,screenScore as scoreOf} from './bgm.js';
import {createPrologueVoice} from './prologue-voice.js';
import {setupSpeechMode,mountSpeechSettings} from './speech-mode.js';
import {setupCameraTurn,mountCameraTurnSettings} from './camera-turn.js';
import {setupGuideLight,mountGuideLightSettings} from './guide-light-mode.js';
import {setupSwordsmanshipMode,mountSwordsmanshipSettings} from './swordsmanship-mode.js';
import {wantsNewRika} from './rika-new/flag.js';import {mountRikaLookSetting} from './rika-new/setting.js';
import {mountLegStyleSetting} from './leg-style.js';
import {createAttackCues,mountAttackTrailSettings} from './attack-cue-fx.js';
import {createAttackLines} from './attack-lines.js';
import {createThreatEdge} from './threat-edge.js';
import {createForesight} from './foresight-fx.js';
import {createBossSkillVfx} from './boss-skill-vfx.js';
import {setupAccessibility,disposeAccessibility,mountAccessibilitySettings} from './accessibility.js';
import {mountPlayerTextureSettings} from './player-texture-choice.js';
import {mountRemasterSettings} from './remaster-theme.js';
import {mountLookSettings} from './look/look-settings.js';
import {organizeDeveloperSettings} from './settings-tidy.js';
import {mountThermalSettings} from './thermal-guard.js';
import {simplifyPlainsDistance} from './plains-distance-choice.js';
import {createHudBlurDiagnostic} from './hud-blur-diagnostic.js';
import {createVitalityHud} from './vitality-hud.js';
import {createCombatTarget} from './combat-target.js';
import {createLightChain} from './light-chain.js';
import {createChainHud} from './chain-hud.js';
import {TOWN_ITEMS} from './town-items.js';
import {findSceneryHook} from '../scenery-strikes.js';
import {createActorVisual} from './placeholder-actor.js';
import {createCastVisuals} from './cast-models.js';
import {setupGameSelection} from '../game-selection.js';
import {createGuideWisp} from './guide-wisp.js';
import {parseDuelOptions,createDuelController,DUEL_STAGE} from './duel-mode.js';
import {parseCavePreview,createCavePreviewController} from './cave-preview.js';
import {playElenaSfx} from './elena-sfx.js';
import {createFunnelTelemetry} from './funnel-telemetry.js';
import {mapForCharacter} from '../map-route.js';
import {runBeforePageReload} from '../page-reload-hooks.js';
import * as chapter1 from './data/chapter1.js';

import {recordedQuestIds} from './character-progression.js';
import {LEGACY_TITLE_IDS} from './quest-migration.js';
import {CHAPTERS,chapterProgress,openNewGame,questKey,tipsOf} from './chapter-progress.js';
import {blankRecord,tellEarlierChapters} from './chapter-trial.js';
import {toldIn} from './rika-new/later.js';
import {createParty} from './party/party.js';
import {createChapterStage} from './party/chapter-stage.js';
import {createHordeLights} from './party/horde-lights.js';
import {createWatchTorches} from './party/watch-torches.js';
import {createPartyChat} from './party/party-chat.js';
import {createPartyRival} from './party/party-rival.js';
import {createElenaTurnPlay} from './party/elena-turn-play.js';
import {createStageDirector} from './party/stage-director.js';
import {STAGE_SETS} from './data/chapter2/stage.js';
import {createSpringFilm} from './party/spring-film.js';
import {createSickbed} from './party/sickbed.js';
import {createMilitia} from './militia/militia.js';
import {createTrainees} from './village-trainees.js';
import {fetchCast} from './cast-direct.js';
import {WOUND_KEY} from './militia/militia-wounds.js';
import {chapterWords} from './chapter-select.js';
import {mountControlsGuide} from './controls-guide.js';
import {CHAPTER_END_DELAY,chapterEndWords,chapterSoonWords,createChapterEnd} from './chapter-end.js';
import {PORTRAITS} from './portraits.js';
import {V03_SOUNDS} from './sfx-extra.js';
import {watchTranslations,translateLabels} from './live-translate.js';
import {createRunTrail} from './run-trail.js';
import {createLoadTrace} from './load-trace.js';
import {createDrawingProgress,drawStage} from './drawing-veil.js';
import {expectedPhaseMs,rememberPhaseMs} from '../phase-share.js';
import {coverPreparation} from '../boss-preparation.js';
import {setMonsterCombatLeashScale} from '../monster-territory.js';
import {setHitScale} from '../hit-scale.js';
import {LANGUAGES,readLanguage,writeLanguage,useLanguage,startLanguage,language,t,tr,cloneChapter,localizeChapter,translateTree,speaker} from './i18n.js';

// Map character → place. Saved records keep the Korean name as a fallback and
// the key (placeKey) for display in any language.
export const PLACE_NAMES=Object.freeze({'warrior-v3':'숲의 경계 마을','warrior-plains':'대평원','warrior-v4':'마물의 숲','warrior-v5':'마녀의 동굴'});
// Session flag: a language change reloads the page straight to the title.
export const SKIP_LOGO_KEY='moonforest-0.4:skip-logo';
export const TITLE_FOE=Object.freeze({kind:'wolf',count:1,hpFloor:.45});
export const TITLE_FOE_FADE_SECONDS=1.35;
// The first fight is one wolf: enough to learn every basic without pressure.
export const AMBUSH=Object.freeze({kind:'gray-wolf',count:1});
export const OPENING_STAGE=chapter1.OPENING_STAGE;
const TITLE_CAMERA=Object.freeze({radius:10.5,beta:1.24,orbit:.075});
// How far ahead along the orbit the title camera checks the crowns (radians).
const TITLE_LOOK_AHEAD=Object.freeze([0,.15,.3]);

// Real cast models are the default (reviewed 2026-11-18); ?cast=0 brings back the blocks.
const castPreview=()=>{try{return new URLSearchParams(globalThis.location?.search??'').get('cast')!=='0';}catch{return true;}};
export function setupV03(api){
 const {root,save,battle,input,actions}=api,doc=root.ownerDocument,view=doc.defaultView,html=doc.documentElement;
 // The title wolf and the ambush wolf live in the battle for the whole page;
 // roaming placement actors of the same model reuse that one source model.
 battle?.shareModelKinds?.(TITLE_FOE.kind,AMBUSH.kind);
 const wait=api.wait??(ms=>new Promise(resolve=>setTimeout(resolve,ms)));
 // Text size and reduced motion are on the root before the title is drawn (accessibility.js).
 const prefs=(()=>{try{return api.a11yStorage??view?.localStorage??null;}catch{return null;}})();
 setupAccessibility({doc,view,storage:prefs});
 // Sound on and off by kind (settings 'sound'): applied to the game's audio now and on every change.
 const audioMix=setupAudioMix({store:prefs,apply:mix=>api.setAudioMix?.(mix)});
 // The game's own map and battle music (bgm.js). Registered before the first map so the first bed asked for is already
 // one of them; files are fetched only when played.
 setupBgm(api);
 const hudBlur=createHudBlurDiagnostic({doc,view,storage:prefs,touchDevice:!!api.world?.touchDevice});
 // A run of frames each under 40 ms, or the deadline (a hidden page draws nothing: it waits out the time).
 async function smoothFrames(until,run=12,slowMs=40){
  const raf=view?.requestAnimationFrame?.bind(view);if(!raf||doc.hidden)return;
  let last=null,smooth=0;
  while(smooth<run&&performance.now()<until&&!state.disposed){
   const at=await new Promise(resolve=>{const timer=setTimeout(()=>resolve(null),slowMs*2);raf(time=>{clearTimeout(timer);resolve(time);});});
   if(at===null){last=null;smooth=0;continue;}
   smooth=last!==null&&at-last<=slowMs?smooth+1:last===null?smooth:0;last=at;
  }
 }
 const pilot=createAttractPilot({random:api.random});
 const swordPilot=createSwordPilot({random:api.random});
 // The pilot's per-frame input, rewritten each title frame; the positions are let go after the call.
 const pilotInput={player:null,target:null,targetRadius:1,targetAttacking:false,targetRam:false,cameraAlpha:0,captured:false,busy:false,actions:null};
 const appleTouch=isIos(view);
 if(appleTouch)html.dataset.v03Ios='1';
 const trail=createRunTrail({storage:(()=>{try{return view?.localStorage??null;}catch{return null;}})()});
 // Address -> menu, step by step (load-trace.js). Ends when the title's menu first appears.
 const loadTrace=createLoadTrace({view,doc,storage:(()=>{try{return view?.localStorage??null;}catch{return null;}})()});
 loadTrace.mark('v03:boot');
 const gallery=createGallery(save);
 // The dream's narration in the languages that have a recording (prologue-voice.js); the opening asks for each line.
 setupSpeechMode({store:prefs});setupCameraTurn({store:prefs});setupGuideLight({store:prefs});setupSwordsmanshipMode({store:prefs});
 const prologueVoice=createPrologueVoice({api});
 const opening=createOpening({doc,wait,flat:appleTouch,voice:prologueVoice,onCut:cut=>{
  trail.mark('opening:'+cut);
  if(!doc.hidden)gallery.scene(cut==='wake'?'intro':cut);
 }});
 // 0.3's layers (dialogue, prompts, quest, tips, title) live on <body>, outside
 // #app: no right-click menu or text selection there either (inputs excepted).
 const selection=setupGameSelection(doc.body);
 const cursors=createCursors(doc);
 // Phones play in landscape only, from the moment the language is chosen.
 const gate=createOrientationGate({doc});
 const uiScale=view?.addEventListener?setupUiScale({view,doc}):null;
 // Tekken-style health (recoverable part) for the player and monsters, in play only.
 const vitality=createVitalityHud({doc,battle});
 // A fight that has begun holds out to three alert radii (user, 2026-11-21; monster-territory.js).
 setMonsterCombatLeashScale(3);
 // Hits land a little more generously: monster hurt volumes, the player's blade and the player's own body, 15 % each (user, 2026-11-21).
 setHitScale({monsterHurt:1.15,playerStrike:1.15,playerHurt:1.15});
 // The foe being fought: what an attack or the guard turns to without a direction (combat-target.js).
 const combatTarget=createCombatTarget();
 const playerCombatLock=createPlayerCombatLock();
 // Hit stop, camera kick, dodge counter and the heavy-attack lesson (combat-feel.js, 1127-combat).
 const combatFeel=createCombatFeel({camera:()=>api.world?.camera??null,controller:()=>api.getController?.()??null,battle:()=>battle,player:()=>api.getPlayer?.()??null,
  onTip:when=>story.tip(when),onFlash:text=>story.flash(text,{now:true}),onImpact:(kind,foe)=>impactFlash(kind,foe),
  onTonePulse:spec=>api.world?.v03Remaster?.pulseTone?.(spec),sound:(cue,options)=>api.playSound?.(cue,options),text:key=>t(key),
  lessonsOpen:()=>story.started&&story.log?.quest?.()?.id!=='M00',
  isSignatureFoe:foe=>(!!duel&&foe?.kind===duel.boss)||(!!cavePreview&&foe?.kind==='elena'&&foe?.phase===2)||story.isSignatureFoe?.(foe)===true});
 const combatLocksTravel=()=>!!api.world?.villageDoppelganger?.active||(api.world?.gameplayV03 ? playerCombatLock.active(api.world.mapId,battle) : battle.combatCount>0);
 let returnQuestion=null;
 // The cape's spring (cape-spring.js): bound to the warrior of the current scene, rebuilt when either changes.
 // A model without the cloth grid, or a world without a scene (tests), leaves a stub so it is not tried every frame.
 // Until it has been judged on screen it runs on the development server and with ?cape=1 only (2026-11-20).
 let cape=null, greatAttackFx=null, greatAttackMap=null;
 let starfallAura=null,parryTrailAction=null; // The whole warrior glows while Starfall charges (starfall-aura.js).
 function resetGreatAttackFx(){greatAttackFx?.reset();starfallAura?.reset();greatAttackMap=null;hitMarks?.reset();hitMap=null;attackCues?.reset();foresight?.reset();threatEdge?.reset();attackLines.reset();bossSkillVfx?.reset();cueMap=null;swordWave?.reset();waveMap=null;parryTrailAction=null;}
 // Sword marks and the contact flash (hit-marks.js): scene-scoped, made when a scene first becomes
 // ready and checked again behind every map-loading cover (main.js calls prepareHitMarks next to
 // prepareGreatAttack), so both programs exist before the first blow. Every warrior has a heavy attack,
 // so unlike Starfall this does not wait for a skill. Emptied on map leave (resetGreatAttackFx),
 // released with the scene.
 let hitMarks=null,hitMap=null,attackCues=null,foresight=null,bossSkillVfx=null,cueMap=null;
 // Which way the next blow comes (attack-lines.js): the ring, the red stroke in the air and the screen edge read one threat.
 const attackLines=createAttackLines({encounters:()=>battle?.encounters??null,player:()=>api.getPlayer?.()?.position??null});
 let threatEdge=null;
 const hitFrom={x:0,y:0,z:0},hitScenes=new WeakSet(); // one attempt per scene, without keeping it
 function prepareHitMarks(){
  const scene=api.world?.scene;
  if(hitMarks&&(hitMarks.scene!==scene||scene?.isDisposed)){hitMarks.dispose();hitMarks=null;hitMap=null;}
  if(attackCues&&(attackCues.scene!==scene||scene?.isDisposed)){attackCues.dispose();attackCues=null;}
  if(foresight&&(foresight.scene!==scene||scene?.isDisposed)){foresight.dispose();foresight=null;}
  if(bossSkillVfx&&(bossSkillVfx.scene!==scene||scene?.isDisposed)){bossSkillVfx.dispose();bossSkillVfx=null;}
  // Play-only combat cues/marks/skill VFX never draw while veiled before menu reveal; defer until revealed or play.
  if(state.screen==='boot'||(state.screen==='title'&&!state.revealed))return;
  if(hitMarks||!scene?.getEngine||scene.isDisposed||hitScenes.has(scene))return;
  hitScenes.add(scene);
  try{
   // Monster attack cues (attack-cue-fx.js): made with the hit marks, behind the same cover, same lifetime.
   attackCues??=createAttackCues({scene,encounters:()=>battle?.encounters??null,sound:(cue,options)=>api.playSound?.(cue,options),flashPoint,onHowl:foe=>onEnemyHowl(foe)});
  }catch(error){console.warn('[MoonForest 0.4] attack cues unavailable',error);}
  try{
   // The way the coming blow will go, in red (foresight-fx.js): prepared behind the same cover (0 in-play shaders).
   foresight??=createForesight({scene,encounters:()=>battle?.encounters??null,ground:(x,z)=>api.world?.terrain?.heightAt?.(x,z)});
  }catch(error){console.warn('[MoonForest 0.4] foresight unavailable',error);}
  try{
   // Style A calligraphic boss/monster skill & steel-parry VFX (boss-skill-vfx.js): 6 programs pre-compiled behind cover.
   bossSkillVfx??=createBossSkillVfx({scene,ground:(x,z)=>api.world?.terrain?.heightAt?.(x,z)});
  }catch(error){console.warn('[MoonForest 0.4] boss skill vfx unavailable',error);}
  try{
   hitMarks=createHitMarks({scene,ground:(x,z)=>api.world?.terrain?.heightAt?.(x,z),
    clear:(from,to)=>api.world?.navigation?.segmentClear?.(from,to,0,true)??true,
    // the point tears up what lies there: grass, earth or snow in the light of the hour (where the landscape is not whole, and in the cave: ink)
    land:()=>{const c=api.world?.look?.look?.ctx;return c?.trodden&&c.options.lookOn()?{sun:c.sun.color,sky:c.sun.sky,season:c.season,snow:c.snow,bare:c.trodden}:null;}});
  }catch(error){console.warn('[MoonForest 0.4] hit marks unavailable',error);}
 }
 const SKILL_VFX_MAX_DIST_SQ=34*34;
 function skillVfxVisible(pos){
  if(!bossSkillVfx?.ready||state.screen!=='play'||story.sceneActive||!pos||!Number.isFinite(pos.x))return false;
  const eye=api.world?.camera?.globalPosition??api.world?.camera?.position;
  if(eye&&Number.isFinite(eye.x)){
   const dx=pos.x-eye.x,dy=(pos.y??0)-eye.y,dz=pos.z-eye.z;
   if(dx*dx+dy*dy+dz*dz>SKILL_VFX_MAX_DIST_SQ)return false;
  }
  return true;
 }
 function onEnemyHowl(foe){
  if(!foe?.actor?.position||foe.storyHold||foe.renderVisible===false||foe.fogVisible===false)return;
  if(foe.kind!=='wolf'||foe.regularWolfId)return;
  if(!skillVfxVisible(foe.actor.position))return;
  const head=foe.nodes?.head?.getAbsolutePosition?.()??null;
  bossSkillVfx.wolfHowlWave(foe.actor.position,head,1.0);
 }
 function onEnemySkillImpact(foe,event){
  if(!foe?.actor?.position||foe.storyHold||foe.renderVisible===false||foe.fogVisible===false)return;
  const pos=foe.actor.position;
  if(!skillVfxVisible(pos))return;
  const yaw=foe.actor.rotation?.y??0;
  const kind=foe.regularWolfId??foe.kind;
  const stateName=foe.brain?.state??'';
  const evName=event?.name??'';
  if(kind==='bear'){
   if(stateName==='Skill_01')bossSkillVfx.bearGroundSlam(pos);
   else if(event?.kind==='spin'||stateName==='Axe_Spin_Attack'||stateName==='Skill_03'||stateName==='Lunge_Spin_Kick'||stateName==='Weapon_Combo')bossSkillVfx.bearSpinCyclone(pos,yaw);
   else bossSkillVfx.bearFistShock(pos,yaw);
   return;
  }
  if(kind==='boar'){
   bossSkillVfx.boarChargeImpact(pos,yaw);
   return;
  }
  if(foe.kind==='wolf'){
   const scale=foe.regularWolfId?0.62:1.0;
   const isBite=event?.capture||event?.kind==='grab'||event?.phaseId==='maul'||stateName.includes('Pin')||evName.includes('Pin')||evName.includes('Bite');
   if(isBite)bossSkillVfx.wolfFangBite(pos,yaw,scale);
   else bossSkillVfx.wolfClawLunge(pos,yaw,scale);
   return;
  }
  if(kind==='hobgoblin-boss'){
   if(evName==='club-crush'||event?.heavy)bossSkillVfx.hobgoblinClubSlam(pos,yaw);
   else bossSkillVfx.hobgoblinSweep(pos,yaw);
   return;
  }
  if(kind==='ghoul-warrior'){
   bossSkillVfx.ghoulCleaverCurse(pos,yaw);
   return;
  }
  if(kind==='goblin-warrior'||kind==='zombie'){
   bossSkillVfx.goblinSlash(pos,yaw,{undead:kind==='zombie'});
  }
 }
 // Sword wave (sword-wave.js) and the strike whip (strike-whip.js), with the skill learned: scene-scoped,
 // made when the rank is set (town-services) and behind each map-loading cover (main.js), so the wave
 // program is ready before the first swing. Emptied on map leave (resetGreatAttackFx), released when the
 // skill is refunded, with the scene, or with boot. Hits come back through the foes' own callbacks:
 // combatEvent tells combat-feel which ones were the wave's.
 let swordWave=null,waveMap=null,strikeWhip=null;
 const waveLevel=()=>{const level=api.getController?.()?.swordWaveLevel;return Number.isInteger(level)&&level>0?level:0;};
 function prepareSwordWave(level=waveLevel()){
  const scene=api.world?.scene;
  if(swordWave&&(!(level>0)||swordWave.scene!==scene||scene?.isDisposed)){swordWave.dispose();swordWave=null;waveMap=null;}
  if(strikeWhip&&(!(level>0)||strikeWhip.scene!==scene||scene?.isDisposed)){strikeWhip.dispose();strikeWhip=null;}
  if(!(level>0)||!scene?.getEngine||scene.isDisposed)return;
  try{
   swordWave??=createSwordWave({scene,scenery:()=>api.world?.destruction,navigation:()=>api.world?.navigation,ground:(x,z)=>api.world?.terrain?.heightAt?.(x,z),
    clear:(from,to)=>api.world?.navigation?.segmentClear?.(from,to,0,true)??true,
    encounters:()=>battle?.encounters??null,lightHit:()=>battle?.combat?.lightHit??null,onAim:api.faceWaveTarget,
    onBurst:(x,y,z)=>{if(hitMarks?.flash('waveBurst',x,y,z))hitMap=api.world?.mapId??null;},
    onScar:(feet,heading,from,length,reveal)=>{const id=hitMarks?.mark(feet,heading,.45,from,length,reveal,false)??false;if(id)hitMap=api.world?.mapId??null;return id;},
    onScarTrim:(id,cut)=>hitMarks?.trim(id,cut)});
  }catch(error){console.warn('[MoonForest 0.4] sword wave unavailable',error);}
  if(!strikeWhip){try{strikeWhip=Object.assign(createStrikeWhip({scene}),{scene});}catch(error){console.warn('[MoonForest 0.4] strike whip unavailable',error);}}
 }
 function impactFlash(kind,foe){
  if(!hitMarks||state.screen!=='play')return;
  try{
   const p=api.getPlayer?.()?.position;
   if(p){hitFrom.x=p.x;hitFrom.y=p.y;hitFrom.z=p.z;}
   const at=swordWave?.contact;
   if(at?hitMarks.flash(kind,at.x,at.y,at.z):hitMarks.flashFoe(kind,foe,p?hitFrom:null))hitMap=api.world?.mapId??null;
  }catch(error){console.warn('[MoonForest 0.4] contact flash',error);}
 }
 function flashPoint(kind,x,y,z,way=true){
  if(!hitMarks||state.screen!=='play')return false;
  try{
   if(hitMarks.flash(kind,x,y,z,1,way)){hitMap=api.world?.mapId??null;return true;}
  }catch(error){console.warn('[MoonForest 0.4] point flash',error);}
  return false;
 }
  // A blow on the warrior (hit-marks.js 'hurt'/'guard'): at his chest, a third of a metre toward the foe.
 function bodyFlash(kind,foe){
  if(!hitMarks||state.screen!=='play')return;
  try{
   const p=api.getPlayer?.()?.position,f=foe?.actor?.position;if(!p)return;
   let dx=f?f.x-p.x:0,dz=f?f.z-p.z:0;const d=Math.hypot(dx,dz);if(d>1e-4){dx/=d;dz/=d;}else{dx=0;dz=0;}
   if(hitMarks.flash(kind,p.x+dx*.32,p.y+1.08,p.z+dz*.32))hitMap=api.world?.mapId??null;
  }catch(error){console.warn('[MoonForest 0.4] body flash',error);}
 }
 // Which way a turned weapon goes: to the side of the hand that holds it (a beast has none: the side her own blade points
 // to, or side after side), a little up and toward the foe. The line, the smear of the weapon and the sparks all take it.
 const turnedWay={x:0,y:0,z:0};let turnedSide=1;
 // beaten: her guard gave in, and it is her blade that goes: back at her and down.
 function turnAside(foe,blade=null,beaten=false){
  const player=api.getPlayer?.(),p=player?.position,f=foe?.actor?.position,yaw=player?.rotation?.y??0;
  let dx=f&&p?f.x-p.x:0,dz=f&&p?f.z-p.z:0;const d=Math.sqrt(dx*dx+dz*dz);
  if(d>1e-4){dx/=d;dz/=d;}else{dx=Math.sin(yaw);dz=Math.cos(yaw);}
  const hand=(foe?.nodes?.['Hand.R']??foe?.nodes?.['mixamorig:RightHand'])?.getAbsolutePosition?.();
  let lean=hand&&f?(hand.z-f.z)*dx-(hand.x-f.x)*dz:0;
  if(Math.abs(lean)<.10)lean=blade&&Number.isFinite(blade.x)&&Number.isFinite(blade.z)?blade.z*dx-blade.x*dz:0;
  turnedSide=Math.abs(lean)>.12?Math.sign(lean):-turnedSide;
  if(beaten){turnedWay.x=-dz*turnedSide*.66-dx*.40;turnedWay.y=-.64;turnedWay.z=dx*turnedSide*.66-dz*.40;}
  else{turnedWay.x=-dz*turnedSide*.84+dx*.27;turnedWay.y=.47;turnedWay.z=dx*turnedSide*.84+dz*.27;}
  return turnedWay;
 }
 // A foe's posture breaks: the fissure on its body for as long as it stands open, pieces of plate, dust to one side.
 const shardLook={toward:null,side:1,height:1.3,radius:.4,bone:false};
 function postureFissure(foe){
  if(state.screen!=='play'||!foe?.actor?.position)return;
  try{
   if(hitMarks?.rupture(foe))hitMap=api.world?.mapId??null;
   shardLook.toward=api.getPlayer?.()?.position??null;shardLook.side=turnedSide;shardLook.bone=/wolf|bear|boar|ghoul|zombie/i.test(foe.kind??'');
   shardLook.radius=Math.max(.28,Math.min(1.1,Number.isFinite(foe.radius)?foe.radius:.4));shardLook.height=Math.max(.8,Math.min(2.6,Number.isFinite(foe.height)?foe.height:/wolf|boar/i.test(foe.kind??'')?1.05:1.5));
   bossSkillVfx?.postureShards(foe.actor.position,shardLook);
  }catch(error){console.warn('[MoonForest 0.4] posture fissure',error);}
 }
 // Just guard / sword parry: at the blade's middle when sword-parrying or at the shield when blocking (0 new shaders).
 const shieldPoint={x:0,y:0,z:0};
 function justGuardFlash(foe,pointOverride=null,blade=null){
  if(state.screen!=='play')return false;
  try{
   if(pointOverride&&Number.isFinite(pointOverride.x)&&Number.isFinite(pointOverride.y)&&Number.isFinite(pointOverride.z)){
    shieldPoint.x=pointOverride.x;shieldPoint.y=pointOverride.y;shieldPoint.z=pointOverride.z;
   }else{
    const player=api.getPlayer?.(),p=player?.position,f=foe?.actor?.position;
    const shieldOff=offhand==null;
    const anchor=shieldOff
      ?(battle?.playerNodes?.Golden_Oathblade??battle?.playerNodes?.['mixamorig:RightHand']??null)
      :(battle?.playerNodes?.Bunnyguard_Shield??battle?.playerNodes?.['mixamorig:LeftHand']??null);
    const abs=anchor?.getAbsolutePosition?.();
    let dx=f&&p?f.x-p.x:0,dz=f&&p?f.z-p.z:0;const d=Math.hypot(dx,dz);
    if(d>1e-4){dx/=d;dz/=d;}else{const yaw=player?.rotation?.y??0;dx=Math.sin(yaw);dz=Math.cos(yaw);}
    if(abs&&Number.isFinite(abs.x)&&Number.isFinite(abs.y)&&Number.isFinite(abs.z)){
     shieldPoint.x=abs.x+dx*.18;shieldPoint.y=abs.y;shieldPoint.z=abs.z+dz*.18;
    }else if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)){
     shieldPoint.x=p.x+dx*.45;shieldPoint.y=p.y+1.12;shieldPoint.z=p.z+dz*.45;
    }else return false;
   }
   const way=turnAside(foe,blade);
   if(hitMarks&&hitMarks.flash('parry',shieldPoint.x,shieldPoint.y,shieldPoint.z,1,way)){
    hitMap=api.world?.mapId??null;
    return true;
   }
   return false;
  }catch(error){console.warn('[MoonForest 0.4] just guard flash',error);return false;}
 }
 function swordTrailTier(result,isLongsword=false){
  if(isLongsword){
   if(state.screen!=='play')return null;
   return combatFeel.parryCounterOpen?'ember':null;
  }
  const st=result?.state;
  const sword=st==='slash'||st==='attack'||st==='judgment';
  if(!sword){parryTrailAction=null;return null;}
  if(state.screen!=='play'){parryTrailAction=null;return st;}
  if(combatFeel.parryCounterOpen){
   if(result.actionId!=null)parryTrailAction=result.actionId;
   return 'ember';
  }
  if(parryTrailAction!==null&&result?.actionId===parryTrailAction)return 'ember';
  parryTrailAction=null;
  return st;
 }
 function prepareGreatAttack(rank){
  const scene=api.world?.scene;
  const cave=!!api.world?.cave;
  if(greatAttackFx&&(!rank||greatAttackFx.scene!==scene||greatAttackFx.cave!==cave||scene?.isDisposed)){
   greatAttackFx.dispose();greatAttackFx=null;
  }
  if(starfallAura&&(!rank||starfallAura.scene!==scene||starfallAura.cave!==cave||scene?.isDisposed)){starfallAura.dispose();starfallAura=null;}
  if(rank>0&&!greatAttackFx&&scene?.getEngine&&!scene.isDisposed){
   greatAttackFx=createGreatAttackFx({scene,root,cave,project:api.projectFeet,
    ground:(x,z)=>api.world.terrain?.heightAt(x,z)});
  }
  if(rank>0&&!starfallAura&&scene?.getEngine&&!scene.isDisposed)starfallAura=createStarfallAura({scene,cave});
  starfallAura?.bind(api.getPlayer?.()??null);
 }
 function greatAttackFrame(cast,blade){
  if(cast){
   prepareGreatAttack(cast.level);
   if(greatAttackMap!==api.world?.mapId)resetGreatAttackFx();
   greatAttackMap=api.world?.mapId;
  }
  // Below the gauge's first third the crouch is still an ordinary heavy: no light gathers yet.
  const shown=cast&&(!cast.charging||starfallGather(cast.chargeProgress)>0)?cast:null;
  greatAttackFx?.update(shown,blade,api.getPlayer?.()?.position);
  starfallAura?.update(shown);
 }
 // The Chain of Light (light-chain.js) in the shield slot: built for the map while it is worn in play
 // (its shader is prepared then: equipping it, or behind the loading picture of a map trip), released
 // on unequip, on leaving the map and on dispose. The shield button's HUD follows it (chain-hud.js).
 let lightChain=null,chainScene=null,chainCave=false,chainFailedScene=null,offhand=null;
 const chainHud=createChainHud(root);
 const chainWanted=()=>!state.disposed&&state.screen==='play'&&TOWN_ITEMS[offhand]?.chain===true;
 // No throw or aim in a cutscene, a dialogue or behind a gate (riding: main.js dismounts first).
 const chainCan=()=>state.screen==='play'&&!story.sceneActive&&!story.cutActive&&!story.dialogueOpen&&!gate.active&&!api.world?.riding?.active&&!api.world?.riding?.locksRider&&battle?.playerAlive!==false&&!api.getController?.()?.dead;
 function resetChainHold(){if(lightChain?.engaged)lightChain.reset();}
 function dropChain(){lightChain?.dispose();lightChain=null;chainScene=null;}
 function syncChain(){
  const scene=api.world?.scene,cave=!!api.world?.cave,wanted=chainWanted()&&!!scene?.getEngine&&!scene.isDisposed;
  if(lightChain&&(!wanted||chainScene!==scene||chainCave!==cave))dropChain();
  if(!wanted||lightChain||chainFailedScene===scene)return;
  try{
   lightChain=createLightChain({scene,cave,battle,getWorld:()=>api.world,getPlayer:()=>api.getPlayer?.()??null,getController:()=>api.getController?.()??null,
    getHand:()=>battle?.playerNodes?.['mixamorig:LeftHand']??null,getHead:()=>battle?.playerNodes?.['mixamorig:Head']??null,getCamera:()=>api.world?.camera??null,
    lockFoe:()=>combatTarget.chainFoe??combatTarget.foe,noteFoe:foe=>combatTarget.note('enemy',foe),
    findScenery:(world,origin,fx,fz,range,cosHalf)=>findSceneryHook(world,origin,fx,fz,{range,cosHalf}),
    constrainPlayer:api.constrainPlayer??null,playerRadius:()=>api.playerRadius?.()??.34,
    feel:(kind,at)=>{combatFeel.chain();if(at)flashPoint('chain',at.x,at.y,at.z);},sound:(cue,options)=>api.playSound?.(cue,options)});
   chainScene=scene;chainCave=cave;
   // A guard held when the chain went on is let go: the shield is no longer there.
   actions?.cancelShieldInput?.();lightChain.equip(true);
  }catch(error){chainFailedScene=scene;dropChain();console.warn('[MoonForest 0.4] light chain unavailable',error);}
 }
 const capeWanted=(()=>{try{return new URLSearchParams(view?.location?.search??'').get('cape')!=='0';}catch{return true;}})();
 let capeLoader=null;
 function clearCape(){
  if(cape&&api.world?.royalCape===cape)api.world.royalCape=null;
  cape?.dispose();cape=null;
 }
 function bindCape(){
  if(!capeWanted||wantsNewRika())return;// (the new Rika wears none of the old one's steel and purple)
  const root=api.getPlayer?.()??null,scene=api.world?.scene??null;
  if(cape&&cape.root===root&&cape.scene===scene)return;
  clearCape();if(!root||!scene)return;
  cape={root,scene,dispose(){},inspect:()=>null,takeCost:()=>0,setEnabled(){}};
  capeLoader??=import('./royal-cape-mesh.js').catch(error=>{capeLoader=null;console.warn('[MoonForest 0.4] royal cape unavailable',error);return null;});
  void capeLoader.then(mod=>{
   if(!mod||state.disposed||api.getPlayer?.()!==root||api.world?.scene!==scene)return;
   let made=null;try{made=(scene.onBeforeRenderTargetsRenderObservable||scene.onAfterAnimationsObservable)&&root.getDescendants?mod.createLiveRoyalCape({scene,root,getScale:()=>state.screen==='play'?story.timeScale:1,getWorld:()=>api.world,getController:()=>api.getController?.()??null,isFirstPerson:()=>!!api.world?.firstPerson?.active,shadows:api.world?.shadows??null,lighting:api.world?.lighting??null}):null;}catch(error){console.warn('[MoonForest 0.4] royal cape skipped',error);}
   if(made){clearCape();cape=made;if(api.world)api.world.royalCape=made;}
  });
 }
 // Game cursors start after the splash (and its language picker) is done.
 void Promise.resolve(view?.__moonforestSplash?.done).then(()=>{if(!state.disposed)cursors.enable();});
 // Language: chosen on the first launch (inline splash) or in Settings, kept
 // across editions in localStorage. Story text is laid over a copy of the
 // chapter data once the language pack has loaded; nothing player-facing
 // appears before that (title and play wait for langReady).
 const languageStore=api.languageStorage??view?.localStorage??null,source=api.content??chapter1,content=cloneChapter(source);
 let loadingLore=null;
 const sharedStory={...content};
 const questSets=Object.fromEntries(CHAPTERS.map(row=>[row.id,row.id===1?source.QUESTS:row.questIds]));
 const chapterContent=new Map();
 const chaptersFor=storage=>chapterProgress(storage,questSets);
 function setStoryChapter(id){
  const chapter=chapterContent.get(id);
  // What only the other chapter has does not stay behind (the empty dens, the silent first meetings) when the title leads to this one.
  for(const key of Object.keys(sharedStory))if(!(key in content)&&!(chapter&&key in chapter))delete sharedStory[key];
  if(chapter)Object.assign(sharedStory,content,chapter,{DIALOGUES:{...content.DIALOGUES,...chapter.DIALOGUES},TIPS:tipsOf(content,chapter)});
  else Object.assign(sharedStory,content);
 }
 // Level-up and quest-reward moments (reward-celebration.js): they wait for dialogue,
 // cutscenes, loading and open dialogs. allowed() is read only while one waits or plays.
 const rewards=createRewardCelebration({doc,playCue:cue=>playRewardCue(cue,api.playSound)});
 const partyFrame={playing:false,blocked:false,ready:false};
 const rewardFrame={scene:null,player:null,mapId:null,s:null,
  allowed(){const s=this.s;return state.screen==='play'&&!!s?.ready&&!s.failed&&!doc.hidden&&!story.sceneActive&&!story.cutActive&&!story.dialogueOpen&&!gate.active&&!opening.covering&&html.dataset.v03Window===undefined&&!doc.querySelector?.('dialog[open]');},
  // A level-up no longer waits for the quest banner or the quest card (2026-12-08, user): they step
  // back for its seconds (holdBanner, yieldTip) and come again after.
  bannerFree(){return story.levelCanTake();},
  onLevelBanner(seconds){story.holdBanner(seconds);story.yieldTip(seconds);}};
 const slowFx=createSlowFx((()=>{try{return view.localStorage;}catch{return null;}})());
 if(battle?.combat)battle.combat.isParryRiposte=()=>state.screen==='play'&&combatFeel.parryCounterOpen;
 const duelOpts=parseDuelOptions(view?.location?.search??'');
 const previewOpts=!duelOpts.enabled?parseCavePreview(view?.location?.search??''):{enabled:false};
 const funnel=createFunnelTelemetry({view,doc,mode:duelOpts.enabled?'duel':previewOpts.enabled?'preview':'story',lang:language()});
 funnel.mark('page_open');funnel.mark('js_ready');
 let duel=null,cavePreview=null;
 const handleBossPostureBreak=(foe,{fromJustGuard=false,towardFoe=true}={})=>{
  if(state.disposed||!foe)return;
  combatFeel.postureBreak(foe,{towardFoe:fromJustGuard?false:towardFoe});
  if(!fromJustGuard){
   justGuardFlash(foe);
   bossSkillVfx?.swordParrySparks(shieldPoint,{broken:true,way:turnedWay});
  }
  postureFissure(foe);
  const pos=foe.actor?.position??null;
  playElenaSfx(api.playSound,'postureBreak',{position:pos});
  cavePreview?.triggerDomainShockwave?.(pos,{strength:1.85,gold:true});
  story.triggerElenaDomainShockwave?.(pos,{strength:1.85,gold:true});
 };
 const flinch=createFoeFlinch(),blade=createBladeRules({flinch}),way={x:0,z:1};
 const awayFrom=foe=>{const p=api.getPlayer?.()?.position,a=foe?.actor?.position,dx=(a?.x??0)-(p?.x??0),dz=(a?.z??0)-(p?.z??0),d=Math.hypot(dx,dz);way.x=d>1e-4?dx/d:0;way.z=d>1e-4?dz/d:1;};
 // Turned aside: its weapon is thrown wide and it stands open.
 const throwOpen=foe=>{if(!battle?.combat?.blade)return;blade.open(foe);awayFrom(foe);flinch.thrown(foe,way.x,way.z);};
 const swordPosture=createPostureTracker();
 const handleSwordParry=(foe,parry)=>{
  const ctrl=api.getController?.();
  if(ctrl&&Number.isFinite(ctrl.stamina)&&parry?.staminaDelta>0){
   ctrl.stamina=Math.min(ctrl.maxStamina??100,ctrl.stamina+parry.staminaDelta);
  }
  const healed=vitality.claimPlayerRecoverable(1);
  if(healed>0)api.showHealNumber?.(healed);
  throwOpen(foe);const posture=swordPosture.recordParry(foe,state.playSeconds);
  const isElenaP2=foe?.kind==='elena'&&foe?.phase===2;
  const broken=Boolean(posture.broken||isElenaP2);
  if(foe?.brain&&Number.isFinite(foe.brain.stagger)){
   const minStag=broken?SWORD_PARRY_CONFIG.bossBreakStaggerSec:(posture.isBoss?SWORD_PARRY_CONFIG.bossStaggerSec:SWORD_PARRY_CONFIG.normalStaggerSec);
   foe.brain.stagger=Math.max(foe.brain.stagger,minStag);
  }
  if(broken){
   justGuardFlash(foe,parry?.point??null,parry?.way??null);
   bossSkillVfx?.swordParrySparks(parry?.point??shieldPoint,{clash:parry?.outcome==='clash_parry',broken:true,way:turnedWay});
   handleBossPostureBreak(foe,{fromJustGuard:true});
  }else{
   combatFeel.justGuard(foe);
   justGuardFlash(foe,parry?.point??null,parry?.way??null);
   bossSkillVfx?.swordParrySparks(parry?.point??shieldPoint,{clash:parry?.outcome==='clash_parry',broken:false,way:turnedWay});
  }
  try{api.playSound?.('v04_sword_parry',{position:parry?.point??foe?.actor?.position,rate:parry?.outcome==='clash_parry'?1.06:1});}catch{/* optional sfx */}
  duel?.noteCombat?.();
  funnel.mark('first_parry');
  return {...posture,broken};
 };
 const handleSwordBlock=(foe,block)=>{
  if(battle?.combat?.blade&&foe&&block?.outcome!=='guard_break'){blade.check(foe);awayFrom(foe);flinch.check(foe,way.x,way.z);}
  if(block?.reason==='veil')return; // light met it, not steel (party.js cover)
  const ctrl=api.getController?.();
  if(ctrl&&Number.isFinite(ctrl.stamina)&&block?.staminaDelta<0){
   ctrl.stamina=Math.max(0,ctrl.stamina+block.staminaDelta);
   ctrl.staminaSpent=true;
  }
  if(block?.point){
   const beaten=block.outcome==='guard_break',way=turnAside(foe,block.way??null,beaten);
   flashPoint(beaten?'guardBreak':'guard',block.point.x,block.point.y,block.point.z,way);
   bossSkillVfx?.swordParrySparks(block.point,{guardBreak:beaten,blockOnly:!beaten,way});
  }
  try{api.playSound?.('shield_block',{position:block?.point??foe?.actor?.position,volume:.62,rate:block?.outcome==='guard_break'?.78:.95});}catch{/* optional sfx */}
 };
 // What a cut, a parry and a guard do to a foe (blade-rules.js), and how it is seen on it (foe-flinch.js).
 if(battle?.combat){
  battle.combat.blade=bladeAsWas()?null:blade;battle.combat.onGuardCheck=foe=>{awayFrom(foe);flinch.check(foe,way.x,way.z);};
  battle.combat.onSwordParry=handleSwordParry;
  battle.combat.onSwordBlock=handleSwordBlock;
 }
 const handleJustGuard=foe=>{
  const ctrl=api.getController?.();
  if(ctrl?.action?.state==='shieldPush')ctrl.action.justGuarded=true;throwOpen(foe);
  const healed=vitality.claimPlayerRecoverable(1);
  if(healed>0)api.showHealNumber?.(healed);
  if(foe?.kind==='elena'&&foe?.phase===2){
   justGuardFlash(foe);
   bossSkillVfx?.swordParrySparks(shieldPoint,{broken:true,way:turnedWay});
   handleBossPostureBreak(foe,{fromJustGuard:true});
  }else{
   combatFeel.justGuard(foe);
   justGuardFlash(foe);
   bossSkillVfx?.swordParrySparks(shieldPoint,{broken:false,way:turnedWay});
  }
  duel?.noteCombat?.();
  funnel.mark('first_parry');
 };
 const story=createStory({api,doc,save,content:sharedStory,combatLocksTravel,createVisual:api.createVisual??(castPreview()?createCastVisuals({getWorld:()=>api.world}):createActorVisual),createGuide:api.createGuide===undefined?createGuideWisp:api.createGuide,createMarkers:api.createMarkers===undefined?createQuestMarkers:api.createMarkers,slowFx,combatFeel,flashPoint,
  // Quest talk/reward/save stages into the run trail, only while frame diagnostics are on (Astra #211).
  stageMark:stage=>{if(api.world?.frameDiagnostics?.enabled===true)trail.mark(stage);},onScene:gallery.scene,onReward:summary=>{rewards.reward(summary);if(summary?.boss==='elena')soonAfterBoss();},
  // Ember Parry: recover accumulated ember HP immediately, freeze/kick camera, flash golden counter burst and open riposte.
  onJustGuard:handleJustGuard});
 if(duelOpts.enabled){
  duel=createDuelController({doc,view,root,battle,combatFeel,api,boss:duelOpts.boss,storage:prefs});
  if(battle?.combat)battle.combat.onJustGuard=handleJustGuard;
 }else if(previewOpts.enabled){
  cavePreview=createCavePreviewController({doc,view,root,battle,combatFeel,api,mode:previewOpts.mode});
  if(battle?.combat)battle.combat.onJustGuard=handleJustGuard;
 }
 // Chapter 2 (0.4): the two companions, and what the chapter's steps ask of the stage (scenes, raids, the hour of the day).
 let stage2=null,militia=null,trainees=null;
 // Who was played last, kept with the record: an own small key, so older and newer saves read each other.
 const PLAYED='v04-played-v1',played={get(){try{return save?.journey?.getItem(PLAYED)??null;}catch{return null;}},set(id){try{save?.journey?.setItem(PLAYED,id);}catch{/* storage is full: Elena is played after the next reload */}}};
 const KILLS='v04-kills-v1',tally={get(){try{return save?.journey?.getItem(KILLS)??null;}catch{return null;}},set(text){try{save?.journey?.setItem(KILLS,text);}catch{/* storage is full: counted until the next reload */}}};
 const party=createParty({api,doc,root,played,tally,sound:(cue,options)=>api.playSound?.(cue,options),onEvent:event=>{stage2?.heard(event);militia?.heard(event);}});
 // The scenes' own sounds by name (data/chapter2/act*.js cues).
 const STAGE_SOUNDS={bell:['v03_watch_bell',{volume:1}],bellsoft:['v03_watch_bell',{volume:.45,rate:.97}],alarm:['v03_alarm_bell',{volume:.9}],dart:['v04_poison_dart'],heart:['v04_heartbeat'],shatter:['v04_emblem_shatter'],bargain:['v04_dark_bargain'],tear:['v04_turn_tear',{volume:.9,rate:.8}],orb:['v04_light_gather',{volume:.7,rate:1.25}],herb:['gold_pickup',{volume:.35,rate:1.35}],whinny:['v03_horse_whinny',{volume:.8}]};
 const stageSound=(cue,options)=>{if(cue==='suppressor'){story.suppressor?.burst?.({sound:part=>part==='gather'?api.playSound?.('v04_light_gather',{volume:.9,rate:.7}):api.playSound?.('v04_emblem_shatter',{volume:1,rate:.72})});return;}if(cue==='silence'){api.setQuiet?.(true,.8);return;}const row=STAGE_SOUNDS[cue];if(row)api.playSound?.(row[0],row[1]);else api.playSound?.(cue,options);};
 const sickbed=createSickbed({member:id=>story?.member?.(id)??null});
 // A page asked for with ?qa: its pictures of chapter 2 can be set up by hand (party/stage-lab.js: globalThis.moonforestStage).
 const QA_STAGE=/[?&]qa\b/.test(globalThis.location?.search??'');if(QA_STAGE)void import('./party/stage-lab.js').then(lab=>{globalThis.moonforestStage=lab.createStageLab({story:()=>story,director:()=>director,world:()=>api.world});});
 const director=createStageDirector({...(import.meta.env?.DEV||QA_STAGE?{sets:globalThis.moonforestStageSets??={...STAGE_SETS}}:{}),doc,api,party,member:id=>id==='rika'?stage2?.rival?.member??null:story.member(id),rehome:member=>story.rehome(member),others:()=>story.people,carriage:()=>story.carriage,sound:stageSound,sky:cue=>{if(cue.hour!=null&&!party.on){story.holdSceneHour?.(true);api.world?.v03Remaster?.setHour?.(cue.hour);}stage2?.cueSky(cue);},cot:sickbed,hidden:()=>opening.covering===true,makeFilm:()=>createSpringFilm({api,doc,hidden:()=>opening.covering===true,hours:hour=>{stage2?.cueSky?.({hour});api.world?.v03Remaster?.setHour?.(hour);}})});
 const partyChat=createPartyChat({doc,host:root,onSay:(who,text)=>story?.speaks?.(who,text)});
 stage2=createChapterStage({api,story,party,director,bed:sickbed,makeTorches:spots=>createWatchTorches({world:api.world,spots,ground:(x,z)=>api.world?.terrain?.heightAt?.(x,z)??0}),makeHorde:()=>createHordeLights({scene:api.world.scene,ground:(x,z)=>api.world?.terrain?.heightAt?.(x,z)??0,sound:(cue,options)=>api.playSound?.(cue,options)}),chat:partyChat,content:sharedStory,sound:stageSound,makeTurn:()=>createElenaTurnPlay({api,doc,t,party,line:(id,i)=>sharedStory.DIALOGUES?.[id]?.[i]?.text??'',tell:(who,text)=>story.tellCut?.(who,text),ground:(x,z)=>api.world?.terrain?.heightAt?.(x,z)??0}),makeRival:()=>createPartyRival({api,doc,host:root,incoming:foe=>party.incoming(foe),gathering:()=>!!party.gathering,name:speaker('리카'),sound:(cue,options)=>api.playSound?.(cue,options)})});
 // The village's own fighters (0.4, user 2026-12-24): both chapters. Wounds are kept per chapter, beside the chapter's record.
 militia=createMilitia({api,story,content:sharedStory,language,storage:()=>save.journey,chapterKey:()=>story.storeKey?story.storeKey+':militia':WOUND_KEY,ally:()=>party.companion,onKill:foe=>party.spared(foe),sound:(cue,options)=>api.playSound?.(cue,options)});
 trainees=createTrainees({api,story});
 // Whom her light is for besides the two of them: the step's own patient, else who is hurt round her (party.js whom).
 party.patients=list=>stage2.tended(list)??militia.tended(list);
 story.attach({away:(id,member)=>trainees.away(id,member),sore:member=>militia.sore(member),fighting:member=>militia.fighting(member),heed:member=>militia.heed(member),fresh:key=>{militia.fresh(key?key+':militia':WOUND_KEY);stage2.summer.fresh(key);},lines:id=>stage2.lines(id),get summer(){return stage2.summer;},stage:director,party,use:(npc,member)=>stage2.use(npc,member),part:(event,how)=>stage2.part(event,how),get leaving(){return stage2.leaving;},rested:()=>stage2.rested(),gone:npc=>stage2.gone(npc),get turn(){return stage2.turn;},get leading(){return stage2.leading;},get toward(){return stage2.toward;},catchDeath:()=>stage2.catchDeath(),get behind(){return stage2.behind;},get busy(){return stage2.busy;},get speaking(){return stage2.speaking;}});
 // The title is revealed only once its scene, characters and title wolf are drawn behind the loading veil:
 // never show the menu floating over a black screen. TITLE_STAGE_LIMIT bounds staging so a hung asset never traps loading.
 const REVEAL_QUIET=.15,REVEAL_LIMIT=1.0,TITLE_STAGE_LIMIT=8.0,PLACE_WAIT=5000;
 // Progress shown on the black title while it is drawn (drawing-veil.js).
 const drawing=createDrawingProgress({quiet:REVEAL_QUIET,limit:TITLE_STAGE_LIMIT,expectedStart:expectedPhaseMs('title:start',4000)/1000,expectedPending:expectedPhaseMs('title:pending',5000)/1000,glide:.35});
 const state={screen:'boot',revealed:false,prepareTime:0,worldReadyAt:0,stageDoneAt:0,quietTime:0,attract:false,attractFade:1,sceneShown:false,summoning:false,stagingTitle:false,stageUnseen:false,titleStageStarted:false,titleStageDone:false,titleStagePromise:null,busy:false,disposed:false,playSeconds:save.meta().playSeconds??0,sinceSave:0,ambush:false,worldStarted:false,failed:false,langReady:false};
 const UPDATE_CHECK_COOLDOWN_MS=60000;
 let lastUpdateCheck=0,updateChecking=false,pendingUpdateMain=null;
 // Each screen has its score: the title (and 'drawing the world') the saint's
 // theme with its demo fight silent, the prologue the quiet forest theme
 // (swapped 2026-11-19, user choice; its own track since 2026-12-02); play returns to the map's own music (bgm.js).
 // The black title covers the world until it is revealed: preparation behind it does not wait for frames
 // (boss-preparation.js coverPreparation; ?loadfast=0 keeps the frame pace). Let go at the reveal, on any
 // other screen, on failure and on dispose.
 let releaseTitleCover=(()=>{try{return new URLSearchParams(view?.location?.search??'').get('loadfast')==='0';}catch{return false;}})()?null:coverPreparation();
 const uncoverTitle=()=>{releaseTitleCover?.();releaseTitleCover=null;api.titleProbe?.('drop');};
 const screen=value=>{const before=state.screen==='title'||state.screen==='boot';state.screen=value;if(value==='play')api.startEnded?.();if(before!==(value==='title'||value==='boot'))api.dressAgain?.();if(value!=='boot'&&value!=='title')uncoverTitle();if(value==='play')prologueVoice.release();trail.mark(value);if(value==='title'){loadTrace.mark('title:screen');funnel.mark('title_seen');void checkTitleUpdate(false);}else if(value!=='boot')loadTrace.abandon();if(value==='play')funnel.mark('play_start');html.dataset.v03Screen=value;if(value!=='title')delete html.dataset.v03Veil;try{api.setScore?.(scoreOf(value));api.setSfxMuted?.(value==='boot'||value==='title'||value==='resume');}catch{}};
 const questTitle=id=>content.QUESTS?.find(quest=>quest.id===(LEGACY_TITLE_IDS[id]??id))?.title;
 // Records written before keys were saved carry Korean text only: map it back.
 const describe=meta=>{
  if(meta.chapter>1)return {title:chapterContent.get(meta.chapter)?.QUESTS.find(q=>q.id===meta.titleKey)?.title??chapterWords().chapters[meta.chapter-1],place:PLACE_NAMES[meta.character]?t('place.'+meta.character):undefined};
  const titleKey=meta.titleKey??(meta.title==='꿈'?'dream':source.QUESTS?.find(quest=>quest.title===meta.title)?.id);
  const placeKey=meta.placeKey||Object.keys(PLACE_NAMES).find(key=>PLACE_NAMES[key]===meta.place);
  // Records without a place name still know their map (character): named from it.
  const placeId=placeKey||(PLACE_NAMES[meta.character]?meta.character:null);
  // U36 (2026-11-29): a record started from the chapter list keeps the chapter's name in the language
  // of that day and no quest key; without a quest it reads as its chapter in today's language.
  return {title:titleKey==='dream'?t('meta.dream'):(titleKey&&questTitle(titleKey))||chapterWords().chapters[(meta.chapter||1)-1],place:placeId?t('place.'+placeId):undefined};
 };
 // "이어하기": the record this page has bound if it is used, else the last one saved.
 const continueSlot=()=>{const index=save.index();if(index[save.slot-1]?.used)return save.slot;return [...index].filter(meta=>meta.used).sort((a,b)=>(b.savedAt??0)-(a.savedAt??0))[0]?.slot??null;};
 const title=createTitleScreen({doc,wait,describe,continued:()=>{const slot=continueSlot();return slot?save.index()[slot-1]:null;},version:doc.documentElement?.dataset?.world?'MoonForest '+doc.documentElement.dataset.world:undefined,onAction:action=>{void handle(action).catch(report);}});
 // Slot export / restore on the slot screen. A slot restored into the one this
 // page is bound to is read again like another record when it is loaded.
 const transfer=save.local!==undefined?createSaveTransfer({doc,view,save,title,describe}):null,restoredHere=new Set();
 let quotaWarned=false;
 const notifyQuota=kind=>{if(kind==='quota'&&!quotaWarned&&!state.disposed){quotaWarned=true;api.toast?.(t('toast.storageFull'));}};
 const saveStore=save.local!==undefined?createSaveStore({raw:save.local,edition:save.edition,onStorageError:notifyQuota}):null;
 const unwatchStorageError=save.onStorageError?.(notifyQuota);
 // 2026-11-26: with restore available, 불러오기 stays open on an empty device (a
 // player who lost their storage looks for the restore there).
 const canLoad=()=>!!transfer||save.index().some(meta=>meta.used);
 // The first-launch picker lives in the splash, so the choice is read after it.
 // Direct duel/preview routes skip and remove the splash immediately, so they must not block on splash.picked on a fresh profile.
 let liveText=null;
 const skipSplashLang=!!(duel||cavePreview);
 const langReady=(skipSplashLang?useLanguage(readLanguage(languageStore)??'ko',{doc}).finally(()=>{try{view?.__moonforestSplash?.packReady?.();}catch{/* the splash is gone */}}):api.languageStorage?Promise.resolve(view?.__moonforestSplash?.picked??view?.__moonforestSplash?.done).then(()=>useLanguage(readLanguage(languageStore)??'ko',{doc})).finally(()=>{try{view?.__moonforestSplash?.packReady?.();}catch{/* the splash is gone */}}):startLanguage(view)).then(()=>{
  if(state.disposed)return;localizeChapter(content,source);title.relabel();transfer?.mount();mountLanguageSetting();gate.enable();translateTree(doc.getElementById('app'));translateTree(doc.getElementById('loading'));translateLabels(doc.getElementById('app'));liveText=watchTranslations(doc,{selectors:['#motion-speed-dialog','#minimap-travel-dialog','#hud-layout-dialog','#diagnostic-detail-dialog']});mountControlsGuide(doc,content);loadingLore??=createLoadingLore({stories:()=>story?.lore??null,doc,t});state.langReady=true;
 }).catch(error=>{console.warn('[MoonForest 0.4] language setup failed',error);state.langReady=true;});
 const splash=view?.__moonforestSplash;
 function report(error){console.error('[MoonForest 0.4]',error);api.toast?.(t('toast.failed'));state.busy=false;}
 const gameState=()=>api.getState();
 // update() keeps its state for the whole frame and hands it to story.update and rewardFrame (read again
 // by allowed() during rewards.update): it copies the fields here at the frame's start, so a later
 // gameState() in the same frame (metaPatch, enterPlay) cannot change what this frame reads. Every field
 // main.js getState() returns is copied (add new ones here too).
 const frameState={ready:false,failed:false,character:undefined,mapId:undefined,pending:undefined,missing:undefined};
 function copyFrameState(from){const s=frameState;s.ready=from.ready;s.failed=from.failed;s.character=from.character;s.mapId=from.mapId;s.pending=from.pending;s.missing=from.missing;return s;}

 // ----- attract battle (title background, boot-attract.js, R5) -----
 const attractCtrl=createTitleAttractController({
  api,battle,input,actions,pilot,pilotInput,state,
  titleFoe:TITLE_FOE,titleFoeFadeSeconds:TITLE_FOE_FADE_SECONDS,
  titleCamera:TITLE_CAMERA,titleLookAhead:TITLE_LOOK_AHEAD,
  swordPilot,lines:attackLines,party,wait,missing:()=>api.getState?.()?.missing??0,pair:()=>chapterOneTold(),curtain:on=>{state.curtained=on;title.setCurtain(on);if(!on){uncoverTitle();if(state.pair||!state.summoning)twoStand();}},
 });
 const {ensureSavedCamera,orbitTitleCamera,stopAttract,startAttract,driveAttract,focus:titleFocus}=attractCtrl;
 // Stage title hero/pair, longsword and wolf behind the progress-visible loading veil (or logo) so menu + scene appear together.
 function beginTitleStage(){
  if(state.titleStageStarted||state.revealed||state.disposed||duel||cavePreview||save.intent)return;
  state.titleStageStarted=true;state.titleStageDone=false;state.stageDoneAt=0;state.stagingTitle=true;state.stageUnseen=true;
  state.pairTitle=chapterOneTold();fetchPair();api.dressAgain?.();
  state.titleStagePromise=Promise.resolve(startAttract({behindVeil:true})).catch(error=>{console.warn('[MoonForest 0.4] title stage unavailable',error);}).finally(()=>{
   state.titleStageDone=true;state.stageUnseen=false;
   if(!state.stageDoneAt)state.stageDoneAt=performance.now();
  });
 }
 // Warm title-only assets in parallel during loadCharacter() as soon as the player actor exists.
 function warmTitleActors(){
  if(state.disposed||duel||cavePreview||save.intent||state.screen!=='boot'&&state.screen!=='title')return;
  if(chapterOneTold()){
   fetchPair();
   if(!state.pairPrimed){state.pairPrimed=true;party.set({members:['joachim','elena'],active:'joachim',swap:false,title:true});void party.prepare();}
  }
  if(swordPilot)void Promise.resolve(api.longsword?.()).catch(()=>{});
  if(battle?.wolfModels?.load)void battle.wolfModels.load().catch(()=>{});
  void import('../wolf-v02-authored-clips.js').catch(()=>{});
 }
 // Where the two stand on the title they are its picture: the start is over when they are there, not when the menu stands over the black (main.js startEnded: the rest of the map, what stands behind the lens and the next screens' files come then). Until
 // 2026-12-30 all of that was asked for in the moment in which the two were.
 function twoStand(){if(!state.startDue)return;state.startDue=false;loadTrace.after('title:two');api.startEnded?.();}
 // Whether others than she are seen when the page stands, so that the start need not dress her (main.js loadCharacter, rika-new/later.js): the two of chapter 2 on the title of whoever has told chapter 1, a record of chapter 2 that the page goes
 // straight into, that chapter being played.
 const heroAway=()=>!duel&&!cavePreview&&(state.screen==='play'?!!sharedStory.PARTY:state.screen==='resume'?chaptersFor(save.journey).id!==1:(state.screen==='boot'||state.screen==='title')&&chapterOneTold());
 // Now she is wanted: resolves when she can be seen, null if she can be already. A minute at most: her files may have to come first. hidden: something covers the whole picture, so her programs need not come one by one (coverPreparation).
 function needHero(hidden=false){
  const job=api.dressHero?.();if(!job)return null;const release=hidden?coverPreparation():null;
  return Promise.race([Promise.resolve(job).catch(error=>console.warn('[MoonForest 0.4] heroine',error)),wait(60000)]).finally(()=>release?.());
 }
 // Whether any record here has told chapter 1: the same mark that opens chapter 2 in the chapter list.
 function chapterOneTold(){return toldIn(save,questSets);}

 // ----- starting a game -----
 // While a record is being continued on another map (state.arriving) the page still stands on
 // the map it left: the record keeps its own place until the trip is over. (2026-11-21: a save
 // in that gap wrote the wrong map into the record.)
 function metaPatch(extra={}){
  const s=gameState(),here=state.arriving?{}:{character:s.character,place:PLACE_NAMES[s.character]??'',placeKey:PLACE_NAMES[s.character]?s.character:''};
  return {...here,playSeconds:state.playSeconds,level:api.playerLevel?.()??1,...extra};
 }
 function startWorld(){if(state.worldStarted)return;state.worldStarted=true;api.startWorld?.();}
 // Behind the title / resume screen the map's monster species load ahead of
 // play (nothing is placed until startWorld).
 function prepareWorld(){if(state.worldPrepared||state.worldStarted)return;state.worldPrepared=true;api.prepareWorld?.();}
 // Roaming monsters appear only after the opening quest: the first walk to
 // the village is safe.
 function maybeStartWorld(){if(!state.worldStarted&&story.started&&story.log.quest()?.id!=='M00')startWorld();}
 // ?bench (URL) or settings > performance diagnostics button: one fixed measurement.
 function startBench(mode='orbit'){
  if(state.disposed||state.benchActive||state.bench?.running)return Promise.resolve(null);
  state.bench?.dispose?.();
  state.bench={running:true,dispose(){}};state.benchActive=true;
  return import('./bench.js').then(({createBench})=>{
   if(state.disposed){state.benchActive=false;return null;}
   state.bench=createBench({doc,mode,travel:id=>api.travel(id),isReady:()=>api.getState?.().ready!==false,getWorld:()=>api.world,info:()=>({foes:(battle.encounters??[]).filter(foe=>foe.active).length}),onStateChange:active=>{state.benchActive=!!active;}});
   return state.bench.run();
  }).catch(error=>{state.benchActive=false;console.error('[bench]',error);return null;});
 }
 // Mid-tutorial resume (2026-12-11, user): if a record quit during M00/fight before defeating the ambush wolf,
 // resume from right after the wagon ambush (warrior at guard spot facing the wolf feeding on the fallen horse,
 // tutorial starting at step 0 '이동'), without replaying the wagon cutscene.
 async function stageTutorialResume(){
  if(state.disposed||state.screen!=='play')return;
  if(story.log.quest()?.id!=='M00'||story.log.step()?.id!=='fight')return;
  if(gameState().mapId!==OPENING_STAGE.map)return;
  const pose=story.ambushGuardPose?.();
  if(pose){
   api.resetStage?.({x:pose.x,z:pose.z,yaw:pose.yaw});
   const camera=api.world?.camera;
   if(camera&&Number.isFinite(pose.lookX)&&Number.isFinite(pose.lookZ))camera.alpha=Math.atan2(pose.z-pose.lookZ,pose.x-pose.lookX);
  }
  const hasWolf=battle.encounters?.some?.(foe=>foe.active&&foe.brain?.hp>0);
  if(!hasWolf&&typeof battle.summon==='function'){
   if(battle.summonPending)await battle.summonPending.catch(()=>{});
   if(!state.disposed&&state.screen==='play')await battle.summon(api.getPlayer(),AMBUSH.count,AMBUSH.kind).catch(error=>console.warn('[MoonForest 0.4] tutorial resume wolf',error));
  }
 }
 // ----- the end of a chapter: a card with the way on, and a button that stays (chapter-end.js) -----
 const LAST_WORD=8,over={id:null,wait:0,told:false,dark:false};let endCard=null;
 function goToChapter(id){
  const progress=chaptersFor(save.journey);if(!progress.available(id))return;
  save.touch(metaPatch());const destination=progress.select(id,{current:save.meta()});if(!destination){api.toast?.(t('toast.noStorage'));return;}
  save.touch({chapter:id,character:destination.character,place:destination.place??PLACE_NAMES[destination.character],placeKey:destination.character,titleKey:destination.titleKey??'',title:destination.title??chapterWords().chapters[id-1]});
  saveStore?.captureSlotBackup(save.slot);reloadInto(save.slot,'load',destination.character);
 }
 // The Witch of Grief has fallen: after the boss-clear banner, the story that waits behind this one. It opens when chapter 1 is told to its end.
 function soonAfterBoss(){
  const chapter=chaptersFor(save.journey),words=chapter.id===1?chapterSoonWords(1):null;
  if(words&&!chapter.available(words.next))rewards.unlock(words);
 }
 const openEnd=()=>{endCard??=createChapterEnd({doc,host:()=>doc.getElementById('app')??doc.body,go:goToChapter,walk:id=>{if(id===2&&gameState().mapId!=='village')void Promise.resolve(api.travel?.('warrior-v3')).catch(error=>console.warn('[MoonForest 0.4] village after the chapter',error));},toTitle:()=>{save.touch(metaPatch());saveStore?.captureSlotBackup(save.slot);void runBeforePageReload().finally(()=>view.location.reload());}});endCard.open(over.id);};
 // The story's last word has been said (now), or a record is read whose chapter is told already.
 // Chapter 1 closes on a painting: from there straight to the title with the chapters, the new one lit (user
 // 2026-12-22: "편지쓰는 원화로 1장이 마무리 되면서 타이틀 -> 2장 챕터 선택 창으로 넘어가게"). The last chapter there
 // is ends with a card. A told chapter that is walked in again only keeps the button in the quest panel.
 function chapterOver(id,now=false){
  over.id=id;over.wait=CHAPTER_END_DELAY;over.told=!now||id===null;
  if(id===null)story.setOnward(null);else story.setOnward(chapterEndWords(id).label,openEnd);
  if(now&&chapterEndWords(id).next){over.told=true;void toChapters();}
  // Chapter 2 ends on one word in the dark. It stays dark a while: no reward and no card over it (at the longest a few seconds, whatever happens).
  else if(now&&id!==null&&director){over.wait=LAST_WORD;over.dark=true;director.black(true);for(const at of [1800,4300])view?.setTimeout?.(()=>{if(over.dark)api.playSound?.('v04_heartbeat',{volume:.7});},at);view?.setTimeout?.(light,LAST_WORD*1000+1500);}
 }
 async function toChapters(){
  const slot=save.slot;save.touch(metaPatch());saveStore?.captureSlotBackup(slot);
  if(!await returnToTitle()){openEnd();return;}
  // A page that was opened straight into the game has not shown its title yet: the chapters wait for it (title frame).
  if(!state.disposed&&state.screen==='title'){if(state.revealed)await handle('load',slot);else state.chaptersDue=slot;}
 }
 function light(){if(!over.dark)return;over.dark=false;director?.black(false);}
 function chapterEndFrame(dt){
  if(over.told||over.id===null)return;
  if(state.screen!=='play'||state.arriving||story.sceneActive||story.cutActive||story.dialogueOpen||(battle.combatCount??0)>0||doc.querySelector('dialog[open]')){over.wait=Math.max(over.wait,CHAPTER_END_DELAY);return;}
  if((over.wait-=dt)<=0){over.told=true;openEnd();light();}
 }
 // The foes of the raid this visit begins with, made ready while the picture is up (defense-waves.js warm), or null.
 function warmFoes(area,up){const foes=stage2.foesToCome?.(area);return foes?.length?api.world.chapterResidents?.raid?.()?.warm?.(foes,{isCurrent:()=>up()&&!state.disposed})??null:null;}
 async function enterPlay({resume=false}={}){
  const chapter=chaptersFor(save.journey);
  const entry=CHAPTERS.find(row=>row.id===chapter.id);
  if(entry.load&&!chapterContent.has(entry.id)){
   try{const episode=await entry.load(language());if(state.disposed)return;chapterContent.set(entry.id,episode);}
   catch(error){if(!state.disposed){screen('title');title.show();title.setEnabled('load',true);state.sceneShown=false;await opening.release();}throw error;}
  }
  setStoryChapter(chapter.id);
  // Each chapter's people grow by their own story: only its quests count, on its own ledger (save-slots.js).
  api.beginChapter?.(chapter.id);
  // nobody is wet from another game, nor from another chapter's rain (look/wet-figures.js)
  api.world?.look?.begin?.();
  if(!chapter.replay)api.creditQuestExperience?.(recordedQuestIds(save.journey,{[chapter.id]:questSets[chapter.id]}),true,chapter.id===1?source:chapterContent.get(chapter.id));
  screen('play');input.setSuspended(false);api.wake?.();party.anew();story.start({fresh:!resume,key:questKey(chapter.id,chapter.replay),replay:chapter.replay,onComplete:()=>{chapter.markComplete();chapterOver(chapter.id,true);}});
  // A record whose chapter is already told to its end: the way on is offered again.
  chapterOver(story.log.finished?chapter.id:null);
  maybeStartWorld();
  // Chapter 2: the companions stand ready before the cover goes.
  // So does the place, as on a trip (arrival): its people, the wagon, the marks and the blossom road were built in the first seconds of play when a record
  // was opened on the map of the title (S23 record 2026-12-26: seven stops of 56 to 821 ms in three seconds).
  stage2.sync();api.world?.look?.syncOptions?.();let covered=true;const area=gameState().mapId,here=resume&&!state.arriving,place=here?[story.arrive?.(area),api.world?.chapterResidents?.enter?.(area),warmFoes(area,()=>covered)].filter(Boolean):[],release=place.length?coverPreparation():null;
  try{
   if(party.on&&!state.arriving)await Promise.race([party.prepare(),wait(20000)]);
   // Flush any non-colliding authored props deferred behind the title screen (e.g. story wagon) before play/cutscene begins.
   if(api.world?.authoredPlacements?.flushDeferred)await Promise.race([api.world.authoredPlacements.flushDeferred(),wait(PLACE_WAIT)]);
   // She, or whoever else is played: not before they can be seen. (A trip to the record's own map keeps her as she is, so she is dressed before it.)
   if(!party.on)await needHero(true);
   // (the record's own sword and shield were put on with the screen above: neither is seen to come)
   await api.wornReady?.();
   if(place.length)await Promise.race([Promise.allSettled(place),wait(PLACE_WAIT)]);
   // A chapter that begins with a picture of its own (chapter 2: spring-film.js): the loading picture goes when that stands, not before.
   const first=state.arriving?null:stage2.prologue?.();if(first)await Promise.race([first,wait(20000)]);
  }finally{covered=false;release?.();}
  if(resume&&!state.arriving)await stageTutorialResume();
  // Resuming directly on the cave map: restore Elena at her persisted phase (1 or 2) behind the cover (2026-12-04).
  if(!state.arriving&&gameState().mapId==='witch-cave'&&story.elenaResidentWanted?.()!==false&&typeof battle.activateResident==='function'){
   const phase=story.elenaRetryPhase?.()??1;
   const living=battle.encounters?.some?.(foe=>foe.kind==='elena'&&foe.active&&foe.phase===phase&&foe.brain?.hp>0);
   if(!living)await battle.activateResident(api.getPlayer(),{reset:true,phase}).catch(error=>console.warn('[MoonForest 0.4] elena resume',error));
  }
  // A reload straight into a record made the cave ready before any story was known: whoever waits there for chapter 1 goes again when this chapter has no need of her
  // (seen in play 2026-12-30: she woke in chapter 2's altar hall and killed the player before the last scene).
  else if(!state.arriving&&gameState().mapId==='witch-cave'&&story.elenaResidentWanted?.()===false&&battle.encounters?.some?.(foe=>foe.kind==='elena'&&foe.active))battle.resetBattle?.();
  if(!state.bench&&new URLSearchParams(view?.location?.search??'').has('bench')){
   const mode=new URLSearchParams(view?.location?.search??'').get('bench')==='roundtrip'?'roundtrip':'orbit';
   void startBench(mode);
  }
 }
 // The dream's black stage is released only once the opening scene runs
 // (2026-11-20, user: now and then the stage showed the warrior, the wagon
 // and the wolf standing about for a moment before the first shot). The scene
 // starts in the first play frame when the wolf and the driver are ready; if
 // they are not, the stage stays covered for up to five seconds.
 async function sceneUp(){for(let left=5000;left>0&&!state.disposed&&story.scenePending&&!story.sceneActive;left-=50)await wait(50);}
 const MAP_CHARACTERS=Object.freeze({'great-plains':'warrior-plains',village:'warrior-v3','monster-forest':'warrior-v4','witch-cave':'warrior-v5'});
 let openingAttempt=null;
 const OPENING_WAIT_STEPS=3;
 async function stageAmbush(dream){
  // A same-tab replay can arrive with chapter two's empty wagon list.
  setStoryChapter(1);
  const controller=new AbortController(),{signal}=controller;
  openingAttempt=controller;
  const cancelled=new Promise(resolve=>signal.addEventListener('abort',()=>resolve(false),{once:true}));
  const current=()=>!signal.aborted&&!state.disposed&&state.screen==='opening';
  let wolfJob=null,castJob=null;
  // The progress bar after the dream: wolf, cast, then the first scene frame (finishOpening).
  const ready={wolf:false,cast:false},report=()=>opening.progress?.((ready.wolf?1:0)+(ready.cast?1:0),OPENING_WAIT_STEPS);report();
  async function summonWolf(){
   // The title fight may still be unwinding after resetStage cancelled it.
   if(battle.summonPending)await battle.summonPending.catch(()=>{});
   if(!current())return;
   trail.mark('opening:ambush-load');
   if(!await battle.summon(api.getPlayer(),AMBUSH.count,AMBUSH.kind))throw new Error('Opening wolf unavailable');
  }
  async function prepareActors(){
   wolfJob??=summonWolf().then(()=>{ready.wolf=true;report();}).catch(error=>{wolfJob=null;throw error;});
   if(appleTouch)await wolfJob;
   if(!current())return;
   if(!castJob){
    trail.mark('opening:wagon-load');
    const map=gameState().mapId;
    // ?cast=0 explicitly selects block stand-ins for local development.
    castJob=Promise.resolve().then(()=>castPreview()?story.prepareOpeningCast(map,{signal}):story.prepare(map))
     .then(value=>{ready.cast=true;report();return value;}).catch(error=>{castJob=null;throw error;});
   }
   await Promise.all([wolfJob,castJob]);
  }
  function back(){
   if(!current())return;
   controller.abort();story.stop();battle.resetBattle();opening.cancel();
   state.ambush=false;state.busy=false;state.dream=null;state.sceneShown=false;
   screen('title');title.setEnabled('load',canLoad());title.show();
  }
  let staged=false;
  try{
   const art=Promise.resolve(dream);
   while(current()){
    let finished=false;
    const actors=prepareActors().then(()=>true,error=>{
     if(current()){console.warn('[MoonForest 0.4] opening preparation failed',error);trail.mark('opening:prepare-failed');}
     return false;
    }).finally(()=>{finished=true;});
    await Promise.race([art,cancelled]);
    if(!current())return false;
    if(!finished)opening.preparation({onBack:back});
    if(await Promise.race([actors,cancelled])){
     if(!current())return false;
     state.ambush=true;trail.mark('opening:cast-and-wolf-ready');staged=true;return true;
    }
    if(!current())return false;
    const retry=new Promise(resolve=>opening.preparation({failed:true,onRetry:resolve,onBack:back}));
    await Promise.race([retry,cancelled]);
   }
   return false;
  }finally{
   // A bar already up stays until the scene runs (release() takes it down).
   if(openingAttempt===controller){openingAttempt=null;opening.preparation(staged?{hold:true}:undefined);}
  }
 }
 async function finishOpening(dream){
  if(!await stageAmbush(dream))return;
  state.dream=null;save.touch(metaPatch({title:'늑대와 마차',titleKey:'M00'}));
  await enterPlay();await sceneUp();opening.progress?.(OPENING_WAIT_STEPS,OPENING_WAIT_STEPS);
  if(!state.disposed&&state.screen==='play')await opening.release();
  state.busy=false;
 }
 async function beginNewGame({replay=false}={}){
  gallery.reset();
  // Seamless path: the title already runs on the opening map.
  state.busy=true;await title.leave();
  stopAttract();
  // The title can be on another map (a record was resumed there): travel and let the opening run after the load.
  // Travel in place first: a page reload leaves fullscreen and drops the
  // landscape lock on phones. Reload only if the in-app trip fails.
  // The dream plays at once; when the title stood on another map, the trip to
  // the opening map loads underneath it (the dream layer covers everything).
  // Before 2026-11-19 the trip ran first behind a plain black screen (~10 s on
  // a phone when the last record was on the plains).
  const travelling=OPENING_STAGE.map&&gameState().mapId!==OPENING_STAGE.map
   ?Promise.resolve().then(()=>api.travel?.(MAP_CHARACTERS[OPENING_STAGE.map])).then(moved=>moved===true,error=>{console.warn('[MoonForest 0.4] opening travel failed',error);return false;})
   :null;
  screen('opening');if(!replay)state.playSeconds=0;save.commit(metaPatch({chapter:1,title:'꿈',titleKey:'dream'}));transfer?.saved();
  const dream=opening.play();
  if(travelling){
   const moved=await travelling;
   if(!moved||gameState().mapId!==OPENING_STAGE.map){reloadInto(save.slot,replay?'load':'new',replay?'warrior-plains':null);return;}
  }
  api.resetStage(OPENING_STAGE);title.hide();
  // She is dressed while the dream is told; enterPlay waits for it. (On a phone of Apple one thing after the other: their memory.)
  const dressed=needHero();if(appleTouch)await dressed;
  await finishOpening(dream);
 }
 async function continueHere(){
  const back=state.returnPose?.map===gameState().mapId?state.returnPose:undefined;state.returnPose=null;
  state.busy=true;await title.leave();stopAttract();api.resetStage(back);opening.cover({resuming:true});title.hide();
  const meta=save.meta(),s=gameState(),elsewhere=!!(meta.character&&meta.character!==s.character&&PLACE_NAMES[meta.character]);
  state.arriving=elsewhere;
  try{
   await enterPlay({resume:true});
   if(elsewhere){
    // If the trip does not get there, open the record on its own map in a clean document rather than play it on the wrong one.
    const moved=await Promise.resolve(api.travel(meta.character,{resume:true})).then(value=>value===true,error=>{console.warn('[MoonForest 0.4] could not travel to the record\'s map',error);return false;});
    if(!moved||gameState().character!==meta.character){if(reloadInto(save.slot,'load',meta.character))return;}
    await stageTutorialResume();
   }
  }finally{state.arriving=false;}
  state.busy=false;await opening.release();
 }
 function reloadInto(slot,mode,character,rev=null){
  if(!save.request(slot,mode)){api.toast?.(t('toast.noStorage'));return false;}
  const url=new URL(view.location.href);for(const key of ['arrival','from'])url.searchParams.delete(key);
  if(rev)url.searchParams.set('rev',rev);
  if(character&&PLACE_NAMES[character])url.searchParams.set('character',character);else url.searchParams.delete('character');
  void runBeforePageReload().finally(()=>view.location.replace(url.href));return true;
 }
 // The slot list; export and restore run from it and return to it.
 async function pickSlot(mode){
  for(;;){
   const empty=mode==='load'&&!save.index().some(meta=>meta.used);
   const picked=await title.chooseSlot({mode,index:save.index(),bootSlot:save.slot,transfer:!!transfer,notice:transfer?.notice()??(empty&&transfer?{tone:'info',text:t('transfer.noRecords')}:null)});
   if(!picked||typeof picked!=='object')return picked;
   const done=await transfer.run(picked);if(state.disposed||state.screen!=='title')return null;
   if(done?.restored===save.slot)restoredHere.add(done.restored);
   if(done?.deleted===save.slot)restoredHere.add(done.deleted);
   if(done?.deleted)saveStore?.clearSlotBackup(done.deleted);
   title.setEnabled('load',canLoad());
   {const nextSlot=continueSlot();title.setContinue(nextSlot?save.index()[nextSlot-1]:null);}
  }
 }
 // given: 불러오기 of a slot already chosen (the title after a chapter's end).
 async function handle(action,given=null){
  if(state.busy||state.screen!=='title'||!state.revealed)return;
  const ready=gameState().ready;
  // 2026-11-24 21:07 (user): 새로하기 → slot (overwrite confirmed) → chapter → a new game;
  // 불러오기 → slot → chapter → that record (its current chapter continues where it was).
  if(action==='new'){
   if(!ready){api.toast?.(t('toast.preparing'));return;}
   // Without any record there is nothing to choose between (author, 2026-12-31: "저장이 없으면 건너뛰기"): the chapters come at once and the record goes into the first place,
   // whichever this page is bound to (it may still be bound to the place of a record that was deleted since). A file is restored from 불러오기, which is open then too (canLoad).
   const slot=save.index().some(meta=>meta.used)?await pickSlot('new'):1;if(slot===null)return;
   const meta=save.index()[slot-1];
   if(meta.used){
    const ok=await title.confirm({title:t('confirm.overwriteTitle'),message:t('confirm.overwrite',{slot}),accept:t('confirm.overwriteAccept')});if(!ok)return;
   }
   // A new game may begin in either chapter (0.4). Nothing is wiped until one is
   // chosen, so backing out keeps the old record.
   // In the space of ?chapter=2 (chapter-trial.js) the chapters before it count as told for a new game too.
   const door=api.trialChapter??null,choice=await title.chooseChapter({progress:chaptersFor(blankRecord(door)),used:false});
   if(!choice)return;
   if(!gameState().ready){api.toast?.(t('toast.preparing'));return;}
   // In place (2026-11-19, user): wipe and bind the slot on this page so the
   // click that started the game keeps its sound; reload only as a fallback.
   // restoredHere: the record of the place this page is bound to was deleted or restored since; what it held is still in memory (gold, bag, growth).
   if(meta.used||slot!==save.slot||restoredHere.has(slot)){
    if(!api.restartProgress){if(meta.used&&!save.wipe(slot)){api.toast?.(t('toast.wipeFailed'));return;}saveStore?.clearSlotBackup(slot);reloadInto(slot,'new',null);return;}
    if(!save.restartIn(slot)){api.toast?.(t('toast.wipeFailed'));return;}
    saveStore?.clearSlotBackup(slot);restoredHere.delete(slot);
    api.restartProgress();
   }
   if(choice.id!==1){
    const next=choice.id,entry=CHAPTERS.find(row=>row.id===next);if(next===door)tellEarlierChapters(save.journey,next);else openNewGame(save.journey,next);api.reloadProgress?.();
    state.playSeconds=0;state.sinceSave=0;state.returnPose=null;state.ambush=false;if(state.worldStarted){api.stopWorld?.();state.worldStarted=false;}
    save.commit(metaPatch({chapter:next,title:chapterWords().chapters[next-1],titleKey:'',character:entry.entry,place:PLACE_NAMES[entry.entry],placeKey:entry.entry}));transfer?.saved();
    await continueHere();return;
   }
   await beginNewGame();
  }else if(action==='load'||action==='continue'){
   // 이어하기 = 불러오기 of that record with its current chapter, without the two pickers.
   const slot=action==='continue'?continueSlot():given??await pickSlot('load');if(slot===null)return;
   const meta=save.index()[slot-1];if(!meta?.used)return;
   const preview=chaptersFor(save.inspectSlot?.(slot)??save.journey);
   const choice=action==='continue'?{id:preview.id,replay:preview.replay}:await title.chooseChapter({progress:preview,used:true,reset:false,picture:id=>id===2?PORTRAITS.saint:null});
   if(!choice)return;
   if(!ready){api.toast?.(t('toast.preparing'));return;}
   // The chapter the record is on (unless replay or exitReplay was requested) continues where it was.
   const resume=choice.id===preview.id&&!choice.replay&&!choice.exitReplay,changed=slot!==save.slot||restoredHere.has(slot);
   if(changed){
    restoredHere.delete(slot);
    // In place when the game can read a record again on this page (user, 2026-11-21: no
    // reload, the loaded world stays); otherwise a clean document as before.
    if(resume&&!api.reloadProgress){reloadInto(slot,'load',meta.character);return;}
    if(!save.bindTo?.(slot)){
     if(resume){reloadInto(slot,'load',meta.character);return;}
     api.toast?.(t('toast.noStorage'));return;
    }
    if(api.reloadProgress){
     api.reloadProgress();
     state.playSeconds=save.meta().playSeconds??0;state.sinceSave=0;state.returnPose=null;state.ambush=false;
     if(state.worldStarted){api.stopWorld?.();state.worldStarted=false;}
    }
   }
   if(!resume){
    const destination=preview.select(choice.id,{again:choice.replay===true,current:save.meta()});
    if(!destination){api.toast?.(t('toast.noStorage'));return;}
    state.returnPose=null;
    save.touch({chapter:choice.id,character:destination.character,place:destination.place??PLACE_NAMES[destination.character],placeKey:destination.character,titleKey:destination.titleKey??'',title:destination.title??chapterWords().chapters[choice.id-1]});
    // Another chapter's people carry their own things: read the bag, gold and growth again.
    if(choice.id!==preview.id)api.reloadProgress?.();
   }
   if(changed&&!api.reloadProgress){reloadInto(slot,'load',save.meta().character);return;}
   // Chapter 1 from its beginning: again, or for the first time in a record that began in chapter 2 (its play time stays).
   if(choice.id===1&&(choice.replay||!resume&&!preview.started(1)&&!preview.done.has(1))){await beginNewGame({replay:true});return;}
   await continueHere();
  }else if(action==='gallery'){
   state.busy=true;
   try{
    const journal=chapterContent.get(2)??await CHAPTERS.find(chapter=>chapter.id===2).load(language());
    if(!state.disposed&&state.screen==='title')await title.showGallery({sections:gallery.sections(content,journal)});
   }finally{state.busy=false;}
  }else if(action==='settings'){
   const choice=await title.showSettings({languages:LANGUAGES,current:language()});
   if(choice?.game)api.openSettings();
   else if(choice?.language)changeLanguage(choice.language);
  }else if(action==='quit'){
   const ok=await title.confirm({title:t('confirm.quitTitle'),message:t('confirm.quit'),accept:t('confirm.quitAccept')});if(!ok)return;
   stopAttract();title.hide();screen('exit');api.exit?.();
  }
 }

 // ----- language change -----
 // From the title: reload straight to the title. During play: save, then
 // reload straight back into this record (no logo, no title).
 function changeLanguage(id){
  if(id===language()||!writeLanguage(languageStore,id))return false;
  if(state.screen==='play'){save.touch(metaPatch());saveStore?.captureSlotBackup(save.slot);if(reloadInto(save.slot,'load',gameState().character))return true;}
  try{view.sessionStorage?.setItem(SKIP_LOGO_KEY,'1');}catch{/* the logo plays again */}
  stopAttract();void runBeforePageReload().finally(()=>view.location.reload());return true;
 }
 // The game's own settings dialog (opened from the title or in play) gets a
 // language row at the top.
 function mountLanguageSetting(){
  const dialog=doc.getElementById('motion-speed-dialog');if(!dialog||dialog.querySelector('.v03-language-row'))return;
  const row=doc.createElement('label');row.className='v03-language-row';
  const name=doc.createElement('span');name.textContent=t('settings.language');
  const select=doc.createElement('select');select.id='v03-language-select';
  for(const row of LANGUAGES){const option=doc.createElement('option');option.value=row.id;option.lang=row.html;option.textContent=row.label;select.append(option);}
  select.value=language();select.addEventListener('change',()=>{if(!changeLanguage(select.value))select.value=language();});
  const note=doc.createElement('small');note.textContent=t('settings.languageNote');
  row.append(name,select,note);dialog.querySelector('header')?.after(row);
  tidySettings(dialog);
  upgradeSelects(dialog);
  const toggleBtn=doc.getElementById('motion-speed-toggle');
  if(toggleBtn&&!toggleBtn.dataset.v03PickerSync){toggleBtn.dataset.v03PickerSync='1';toggleBtn.addEventListener('click',()=>upgradeSelects(dialog));}
 }
 function tidySettings(dialog){
  const host=dialog.querySelector('.settings-sections');if(!host)return;
  simplifyPlainsDistance(dialog.querySelector('#plains-view-distance-select'),t);
  mountSlowFxSettings({doc,host,fx:slowFx,t});
  mountAccessibilitySettings({doc,host,t});
  mountAudioSettings({doc,host,t});mountSpeechSettings({doc,host,t});
  mountPlayerTextureSettings({doc,host,t,storage:prefs});
  if(api.world?.v03Remaster)mountRemasterSettings({doc,host,remaster:api.world.v03Remaster,t});
  mountLookSettings({doc,host,language});
  if(api.thermalGuard)mountThermalSettings({doc,host,guard:api.thermalGuard,t});
  mountCameraTurnSettings({doc,host,t});mountGuideLightSettings({doc,host,t});mountAttackTrailSettings({doc,host,t});
  mountSwordsmanshipSettings({doc,host,t});
  mountLegStyleSetting({doc,host,t,onChange:()=>api.refreshView?.()});
  hudBlur.mount({host:dialog.querySelector('#frame-diagnostics-options'),t});mountRikaLookSetting({host:dialog.querySelector('#frame-diagnostics-options'),t});
  loadTrace.mount({host:dialog.querySelector('#frame-diagnostics-options'),t,context:()=>api.loadTraceContext?.()??null,onRunBench:()=>{dialog.close?.();api.wake?.();return startBench('orbit');}});
  const credits=dialog.querySelector('#v03-audio-credits');
  if(credits){
   host.append(credits);
   const body=credits.querySelector('.settings-section-body');
   if(body&&!body.querySelector('.v03-license-links')){
    const more=doc.createElement('p');more.className='v03-license-links';
    const existing=new Set([...body.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')));
    for(const item of CREDIT_LINKS){
     if(existing.has(item.href))continue;
     if(more.childNodes.length)more.append(' · ');
     const link=doc.createElement('a');
     link.href=item.href;link.target='_blank';link.rel='noopener';
     if(item.lang)link.setAttribute('hreflang',item.lang);
     link.dataset.creditId=item.id;
     link.textContent=t(item.key);
     more.append(link);
    }
    if(more.childNodes.length)body.append(more);
   }
  }
  if(api.world?.destruction){
   const scenery=doc.createElement('details');scenery.className='settings-section';
   const title=doc.createElement('summary');title.textContent=t('settings.scenery');
   const body=doc.createElement('div');body.className='settings-section-body';
   const label=doc.createElement('label');label.className='mf-a11y-row';
   const toggle=doc.createElement('input');toggle.type='checkbox';toggle.checked=api.world.destruction.enabled;
   const text=doc.createElement('span');text.textContent=t('settings.sceneryEnabled');
   label.append(text,toggle);
   toggle.addEventListener('change',()=>api.world.destruction.setEnabled(toggle.checked));
   const restore=doc.createElement('button');
   restore.type='button';restore.dataset.ui='';restore.className='v03-restore-scenery';
   restore.textContent=t('settings.restoreScenery');
   const result=doc.createElement('small');result.setAttribute('role','status');
   restore.addEventListener('click',async()=>{
    if(state.screen!=='play'||state.busy)return;
    returnQuestion??=createConfirmDialog({doc,mount:root});
    if(!await returnQuestion.ask({title:t('settings.restoreScenery'),message:t('settings.restoreSceneryAsk')}))return;
    try{result.textContent=t(api.restoreScenery?.()?'settings.sceneryRestored':'toast.preparing');}
    catch(error){report(error);result.textContent=t('toast.failed');}
   });
   dialog.addEventListener('close',()=>{result.textContent='';});
   body.append(label,restore,result);scenery.append(title,body);host.append(scenery);
  }
  // Back to the title: saved first; a second tap within three seconds confirms.
  const leave=doc.createElement('button');leave.type='button';leave.className='v03-settings-leave';leave.dataset.ui='';leave.textContent=t('settings.toTitle');
  let armed=0;
  leave.addEventListener('click',()=>{
   if(state.screen!=='play')return;
   if(!armed){leave.textContent=t('settings.toTitleConfirm');leave.classList.add('is-armed');armed=view.setTimeout(()=>{armed=0;leave.textContent=t('settings.toTitle');leave.classList.remove('is-armed');},3000);return;}
   view.clearTimeout(armed);armed=0;leave.textContent=t('settings.toTitle');leave.classList.remove('is-armed');save.touch(metaPatch());saveStore?.captureSlotBackup(save.slot);
   // On this page when it can be done (the loaded world stays); the reload is the fallback.
   try{dialog.close?.();}catch{/* stays open: the reload below closes it */}
   void returnToTitle().then(done=>{
    if(done)return;
    try{view.sessionStorage?.setItem(SKIP_LOGO_KEY,'1');}catch{/* the logo plays again */}
    void runBeforePageReload().finally(()=>view.location.reload());
   });
  });
  host.append(leave);
  organizeDeveloperSettings({doc,dialog,host,t,liveFps:api.liveFps?.get?.()??false,onLiveFps:v=>api.liveFps?.set?.(v)});
 }
 // Back to the title without reloading the page (user, 2026-11-21: the reload ran the
 // whole loading again). The loaded world, models and textures stay; only the play is put
 // away: the story's cast and marks (story.stop), the roaming monsters (api.stopWorld) and
 // the fight and stage in hand (api.resetStage). The record was saved by the caller.
 // Resolves false when a part is missing or it fails: the caller reloads as before.
 async function returnToTitle(){
  if(state.busy||state.screen!=='play'||state.disposed)return false;
  stage2.leave();militia.leave();trainees.leave();stage2.guide?.reset();party.set(null);
  if(typeof story.stop!=='function'||typeof api.stopWorld!=='function'||typeof api.resetStage!=='function')return false;
  api.stopDoppelgangerDuel?.();
  resetGreatAttackFx();
  state.busy=true;
  try{
   opening.cover();
   // Where the player stood: the title's showcase fight wanders, continuing puts them back here.
   const at=api.getPlayer()?.position;state.returnPose=at&&Number.isFinite(at.x)&&Number.isFinite(at.z)?{x:at.x,z:at.z,map:gameState().mapId}:null;
   // What still waits to be shown belongs to this record: "the next story: Chapter 2", cut short on the way home, came up in the middle of chapter 2.
   rewards.clear();
   playerCombatLock.reset();story.stop();api.world?.look?.syncOptions?.();api.stopWorld();state.worldStarted=false;
   if(gameState().character!=='warrior-plains'&&typeof api.travel==='function'){
    const moved=await api.travel('warrior-plains');
    if(!moved||state.disposed)return false;
   }
   api.resetStage(gameState().mapId===state.returnPose?.map?(state.returnPose??undefined):undefined);
   if(!chapterOneTold())await needHero(true); // the title is hers: a game begun in chapter 2 comes back to it, and the page may have gone straight there
   state.ambush=false;state.sinceSave=0;state.trailScene=false;
   state.revealed=false;state.titleStageStarted=true;state.titleStageDone=false;state.stagingTitle=true;state.stageUnseen=false;
   title.setSceneReady(false);
   screen('title');title.setEnabled('load',canLoad());title.show();
   const staged=startAttract({behindVeil:true}).finally(()=>{state.titleStageDone=true;state.stagingTitle=false;});
   await Promise.race([staged,wait(4000)]);
   api.world?.look?.readFigures?.();
   state.stagingTitle=false;state.revealed=true;title.setSceneReady(true);
   await opening.release();
   return true;
  }catch(error){console.warn('[MoonForest 0.4] could not return to the title on this page',error);return false;}
  finally{state.busy=false;}
 }
 // ----- boot -----
 function showTitle(){
  if(state.disposed||state.screen!=='boot')return;
  if(!state.langReady){void langReady.then(showTitle);return;}
  // Since 2026-11-20 (user) the black title with its veil is the download
  // screen too: it shows at once and follows the loading card underneath
  // (that card stays for errors). World monsters and opening audio wait until
  // the title menu is actually revealed so they never compete with the reveal.
  screen('title');title.setEnabled('load',canLoad());title.show();watchDownload();
 }
 // Where Joachim and Elena stand on the title they come first: what the next screens will need waits for them (2026-12-25: the map's beasts,
 // the music and the prologue's voice were fetched at the same moment and the road stayed empty).
 // Rika's title too: at 20 Mbit a second her wolf came twenty seconds after the menu, behind six kinds of beasts nobody was to meet yet.
 const primeAfter=stage=>void Promise.race([stage,wait(20000)]).then(primeAfterReveal,primeAfterReveal);
 function primeAfterReveal(){
  if(state.disposed||state.screen!=='title')return;api.heroAhead?.();if(appleTouch)return;
  prepareWorld();try{void Promise.resolve(api.prefetchScore?.(scoreOf('opening'))).catch(()=>{});void prologueVoice.prepare();}catch{/* music is optional */}
 }
 // The loading card's progress (#loading-progress width, #loading-bytes
 // "1.2 / 5.4 MB") mirrored onto the title veil while the card is up.
 let downloadWatch=null,pairFetchWatch=null,glideTimer=0,pairAsked=false;
 // The title's two bodies (13 MB): asked for as soon as the game's own files are here, eight seconds before the menu on his phone, and not after it.
 function fetchPair(){if(pairAsked||appleTouch||!chapterOneTold())return;pairAsked=true;pairFetchWatch?.disconnect();pairFetchWatch=null;fetchCast(['joachim','apprentice-elena']);}
 // Before the logo hands over to the title, watch #loading-bytes so the two bodies start transferring as soon as the game's own transfer finishes.
 function watchBootPairFetch(){
  if(pairAsked||appleTouch||!chapterOneTold()||pairFetchWatch)return;
  const bytes=doc.getElementById('loading-bytes'),Watch=view?.MutationObserver;
  const sync=()=>{
   if(pairAsked||state.disposed){pairFetchWatch?.disconnect();pairFetchWatch=null;return;}
   const phase=bytes?.dataset?.phase;
   if(phase==='scene'||phase==='model'||(!html.dataset.loading&&!!bytes))fetchPair();
  };
  if(Watch){pairFetchWatch=new Watch(sync);if(bytes)pairFetchWatch.observe(bytes,{attributes:true,attributeFilter:['data-phase']});pairFetchWatch.observe(html,{attributes:true,attributeFilter:['data-loading']});}
  sync();
 }
 // Beside the percent: the megabytes while downloading, then what is being drawn (user, 2026-11-20).
 // Fed every frame while the title is black: one input object reused, the
 // stage's words looked up only when the stage changes (no per-frame strings).
 const drawInput={dt:0,ready:false,pending:0,summoning:false,quietTime:0,prepareTime:0},drawIdle=Object.freeze({});
 let stageKey='',stageWords='',lastBytes='';
 function showProgress(p){
  let text=p.remaining;
  if(typeof text!=='string'){const key=drawStage(p.ratio);if(key!==stageKey){stageKey=key;stageWords=[lastBytes,t('title.stage.'+key)].filter(Boolean).join(' · ');}text=stageWords;}
  title.setProgress(p.ratio,text);
 }
 function watchDownload(){
  const bar=doc.getElementById('loading-progress'),bytes=doc.getElementById('loading-bytes'),detail=doc.getElementById('loading-text'),Watch=view?.MutationObserver;
  const sync=()=>{
   if(!html.dataset.loading||state.screen!=='title'){downloadWatch?.disconnect();downloadWatch=null;drawing.download(null);return;}
   const value=(parseFloat(bar?.style?.width)||0)/100;
   const phase=bytes?.dataset?.phase;
   if(phase==='transfer')title.veil.setFirst(true);
   if(phase==='scene'||phase==='model')fetchPair();
   if(phase==='model'&&lastBytes!==bytes.textContent){lastBytes=bytes.textContent;stageKey='';}
   const status=phase==='model'?[bytes.textContent,detail?.textContent].filter(Boolean).join(' · '):bytes?.textContent;
   drawing.download(value,status||tr('용량 확인 중'));
   showProgress(drawing.update(drawIdle));
   // The card writes only when its value changes; while the shown value is still running up to it, come back (one timer).
   if(drawing.gliding&&!glideTimer)glideTimer=view.setTimeout(()=>{glideTimer=0;sync();},50);
  };
  if(!html.dataset.loading){
   lastBytes=bytes?.dataset?.phase==='model'?bytes.textContent:'';
   stageKey='';showProgress(drawing.update(drawIdle));return;
  }
  if(Watch){downloadWatch=new Watch(sync);for(const node of [bar,bytes,detail])if(node)downloadWatch.observe(node,{attributes:true,attributeFilter:['style','data-phase'],childList:true,characterData:true,subtree:true});downloadWatch.observe(html,{attributes:true,attributeFilter:['data-loading']});}
  sync();
 }
 // New game on a fresh document (2026-11-19, user): the dream needs only its
 // paintings, captions and score, so it starts as soon as the language is set
 // and the game downloads underneath. The loading card is hidden; a thin line
 // at the bottom follows its progress (#loading-progress width) and goes when
 // the card would have closed. Downloads stay in the resource cache as before.
 let earlyLine=null,earlyWatch=null;
 function endEarlyLine(){earlyWatch?.disconnect();earlyWatch=null;earlyLine?.remove();earlyLine=null;delete html.dataset.v03EarlyDream;}
 function audioAllowed(){
  try{const policy=view?.navigator?.getAutoplayPolicy?.('audiocontext');if(policy)return policy==='allowed';}catch{}
  try{const Ctor=view?.AudioContext??view?.webkitAudioContext;if(!Ctor)return true;const probe=new Ctor();const running=probe.state==='running';probe.close?.().catch?.(()=>{});return running;}catch{return false;}
 }
 let cancelTap=null;
 function tapToBegin(){
  return new Promise(resolve=>{
   const hint=doc.createElement('button');hint.type='button';hint.className='v03-tap-begin';hint.innerHTML='';const lead=doc.createElement('span');lead.className='v03-tap-lead';lead.textContent=t('opening.tapLead');const act=doc.createElement('span');act.className='v03-tap-act';act.textContent=t('opening.tapToBegin');hint.append(lead,act);hint.setAttribute('aria-label',t('opening.tapToBegin'));(doc.body??doc.documentElement).append(hint);
   const kinds=['pointerdown','keydown','touchend'];
   const finish=()=>{for(const kind of kinds)view.removeEventListener(kind,go,true);cancelTap=null;hint.remove();resolve();};
   const go=event=>{if(event.type==='keydown'&&event.repeat)return;api.unlockAudio?.();finish();};
   cancelTap=finish;
   for(const kind of kinds)view.addEventListener(kind,go,{capture:true});
  });
 }
 function startEarlyDream(){
  opening.cover({art:true});
  html.dataset.v03EarlyDream='1';
  const source=doc.getElementById('loading-progress'),Watch=view?.MutationObserver;
  earlyLine=doc.createElement('div');earlyLine.className='v03-download-line';earlyLine.setAttribute('aria-hidden','true');
  const fill=doc.createElement('i');earlyLine.append(fill);(doc.body??doc.documentElement).append(earlyLine);
  const bytes=doc.getElementById('loading-bytes'),caption=doc.createElement('span');
  earlyLine.append(caption);
  let last=-1;
  const sync=()=>{
   if(!html.dataset.loading){endEarlyLine();return;}
   const value=Math.max(0,Math.min(100,parseFloat(source?.style?.width)||0));
   const text=bytes?.textContent||tr('용량 확인 중');
   if(caption.textContent!==text)caption.textContent=text;
   if(value!==last){last=value;fill.style.transform=`scaleX(${value/100})`;}
  };
  if(Watch){earlyWatch=new Watch(sync);if(bytes)earlyWatch.observe(bytes,{childList:true,characterData:true,subtree:true});if(source)earlyWatch.observe(source,{attributes:true,attributeFilter:['style']});earlyWatch.observe(html,{attributes:true,attributeFilter:['data-loading']});}
  sync();
  // A reloaded page has had no tap yet: browsers keep its sound off (no music,
  // no typing blips) until one. Unless the browser already allows audio, the
  // dream waits on its cover for one tap (2026-11-19, user: prologue silent).
  // The first ready frame joins this promise even if the audio tap is pending.
  state.dream=langReady.then(async()=>{
   if(state.disposed||state.failed||state.screen!=='opening')return;
   if(audioAllowed())api.unlockAudio?.();else await tapToBegin();
   if(state.disposed||state.failed||state.screen!=='opening')return;
   return opening.play();
  });
 }
 if(duel){
  // Instant 1:1 boss duel (?mode=duel): skip splash, title and prologue entirely.
  splash?.remove?.();screen('duel');
 }else if(cavePreview){
  // Instant cave / 2P domain sandbox preview (?preview=cave | ?preview=elena2p).
  splash?.remove?.();screen('preview');
 }else if(save.intent){
  // A slot was chosen on a previous document: skip logo and title.
  splash?.remove?.();screen(save.intent.mode==='new'?'opening':'resume');
  // Between the loading card and the dream, never show the raw camera (it
  // can start inside a tree crown): keep the prologue cover up.
  if(save.intent.mode==='new')startEarlyDream();
 }else{
  // Logo -> title: the loading card under the black title stays black (v03.css).
  html.dataset.v03Veil='1';
  if(chapterOneTold())fetchPair();
  watchBootPairFetch();
  if(splash?.done)splash.done.then(()=>{splash.remove?.();showTitle();});else showTitle();
 }
 // A loading/frame failure owns the screen: its retry UI must be reachable.
 // The frame loop is paused in that state, so the loading card is watched too.
 function fail(){
  uncoverTitle();
  if(state.failed||state.disposed)return;
  state.failed=true;openingAttempt?.abort();cancelTap?.();endEarlyLine();stopAttract();title.hide();opening.cancel();splash?.remove?.();input?.setSuspended(false);screen('failed');
 }
 const loadingCard=doc.getElementById('loading'),Observer=view?.MutationObserver;
 const loadingWatch=loadingCard&&Observer?new Observer(()=>{if(loadingCard.classList.contains('error'))fail();}):null;
 loadingWatch?.observe(loadingCard,{attributes:true,attributeFilter:['class']});
 const onPageHide=()=>{trail.end();if(state.screen==='play'){save.touch(metaPatch());saveStore?.captureSlotBackup(save.slot);}};
 const VITALS_SECONDS=5;
 const onVisibility=()=>{const hidden=doc.hidden===true;trail.setHidden(hidden);if(hidden&&state.screen==='play'){save.touch(metaPatch());saveStore?.captureSlotBackup(save.slot);}if(!hidden&&state.screen==='title')void checkTitleUpdate(false);};
 doc.addEventListener?.('visibilitychange',onVisibility);
 view?.addEventListener?.('pagehide',onPageHide);
 // Non-blocking version check on the title screen: keeps the default 10-minute natural HTTP refresh,
 // while surfacing a manual "Apply update" button whenever a newer release is already live.
 async function checkTitleUpdate(force=false){
  if(state.disposed||updateChecking||pendingUpdateMain)return;
  const nowMs=Date.now();
  if(!force&&lastUpdateCheck&&nowMs-lastUpdateCheck<UPDATE_CHECK_COOLDOWN_MS)return;
  const main=runningMainModule(doc),href=view?.location?.href;
  if(!main||!href||typeof view?.fetch!=='function')return;
  updateChecking=true;lastUpdateCheck=nowMs;
  try{
   const latest=await checkNewBuild({fetch:view.fetch.bind(view),href,main});
   if(state.disposed||!latest)return;
   pendingUpdateMain=latest;
   title.setUpdateAvailable(true,()=>applyTitleUpdate());
  }finally{updateChecking=false;}
 }
 function applyTitleUpdate(){
  if(state.disposed||!pendingUpdateMain)return;
  try{view.sessionStorage?.setItem(SKIP_LOGO_KEY,'1');}catch{/* logo plays again */}
  const swUpdate=(()=>{try{const p=view.navigator?.serviceWorker?.getRegistration?.().then(reg=>reg?.update?.()).catch(()=>{});return p?Promise.race([p,wait(350)]):Promise.resolve();}catch{return Promise.resolve();}})();
  const nextHref=buildUpdateUrl(view?.location?.href,pendingUpdateMain);
  void Promise.allSettled([runBeforePageReload(),swUpdate]).finally(()=>{
   if(nextHref&&typeof view?.location?.replace==='function')view.location.replace(nextHref);
   else view?.location?.reload?.();
  });
 }
 // A release while this page is open: its next lazy import answers 404 (stale-build.js; 2026-12-02,
 // the shops did not open). Save and reload into the same record on the new release; when the
 // server still serves this release (no signal, say) only a toast, and the next failure asks again.
 const staleBuild=watchStaleBuild({view,recover:()=>void reloadForNewBuild()});
 async function reloadForNewBuild(){
  const main=runningMainModule(doc),latest=await checkNewBuild({fetch:view?.fetch?.bind(view),href:view?.location?.href,main});
  const fresh=!!latest||await newBuildOut({fetch:view?.fetch?.bind(view),href:view?.location?.href,main});
  if(state.disposed)return;
  if(!fresh){api.toast?.(t('toast.failed'));staleBuild.rearm();return;}
  api.toast?.(t('toast.newBuild'));
  if(state.screen==='play'){save.touch(metaPatch());saveStore?.captureSlotBackup(save.slot);if(reloadInto(save.slot,'load',gameState().character,Date.now().toString(36)))return;}
  try{view.sessionStorage?.setItem(SKIP_LOGO_KEY,'1');}catch{/* the logo plays again */}
  const nextHref=latest?buildUpdateUrl(view?.location?.href,latest):null;
  void runBeforePageReload().finally(()=>{
   if(nextHref&&typeof view?.location?.replace==='function')view.location.replace(nextHref);
   else view.location.reload();
  });
 }

 return {
  get screen(){return state.screen;},
  get party(){return party;},get chapterStage(){return stage2;},get director(){return director;},get partyChat(){return partyChat;},
  saveStore,
  // Back to the title on this page; false when it could not be done (the settings button then reloads).
  returnToTitle,
  // The run before this one (stage it last reached; ended=false and hidden=false: killed on screen).
  get previousRun(){return trail.previous;},
  // Written into the performance record's metadata (main.js), so two records can be told apart.
  recordMetadata(){return {...hudBlur.metadata(),...loadTrace.metadata(),dialogueOpen:story.inspectDialogueOpen?.()??null};},
  // Title/prologue/duel/preview never write chapter progress, quests or map position.
  get blocksProgress(){return !!duel||!!cavePreview||state.screen!=='play';},
  // A map trip waits here before it takes the loading picture away: the place's people load
  // their models and upload their textures behind it and not in the first seconds of play
  // (2026-11-21: five 2048 px textures, 55-88 ms each, one frame of 0.9 s on a laptop).
  async arrival(maxMs=7500){
   if(state.screen!=='play'||state.disposed)return false;
   const until=performance.now()+maxMs;
   // The story builds the cast here, not on its first frame: that frame only comes
   // after the trip (2026-11-23: the old wait here could never see the cast, so the
   // cover always stayed the full 4 s and the folk then loaded in play).
   const area=gameState().mapId;
   stage2.sync(area);
   const preparations=[party.on&&party.prepare(),story.arrive?.(area),militia.prepare(area),api.world.chapterResidents?.enter(area),area==='great-plains'&&api.world.plainsDecor?.ready].filter(Boolean);
   // The first raid of this visit: its foes' programs too. What is not done when the picture goes is left to the fight.
   let covered=true;const foes=warmFoes(area,()=>covered);if(foes)preparations.push(foes);
   const settled=preparations.length?Promise.allSettled(preparations):null;
   let done=!settled;
   if(settled){void settled.then(()=>{done=true;});await Promise.race([settled,wait(maxMs)]);}
   // Then, within the same cap, until the world draws smoothly: the first seconds
   // after a trip ran 85-120 ms a frame on the plains (phone, 2026-11-23), which
   // that full wait had been hiding by accident. The cover never stays longer than before.
   covered=false;
   if(done)await smoothFrames(until);
   return done;
  },
  // The prologue's black stage hides the world: main.js draws it only now and
  // then (uploads keep moving) so the ambush wolf's preparation and the
  // prologue's own animation get the frame time.
  prepareGreatAttack,greatAttackFrame,resetGreatAttackFx,prepareHitMarks,
  rebindPlayerAuras(){if(starfallAura)starfallAura.bind(api.getPlayer?.()??null);},
  get bossSkillVfx(){return bossSkillVfx;},
  // A blow is on its way and shown (foresight-fx.js).
  get warningUp(){return (foresight?.live??0)>0;},
  get elenaLimbs(){return story?.elenaLimbs??null;},
  emitSteelSparks(origin,opts){if(state.screen==='play')bossSkillVfx?.emitSteelSparks(origin,opts);},
  // The blow to answer next, or an empty line (attack-lines.js).
  get attackThreat(){return attackLines.threat;},
  get attackLineBook(){return attackLines.book;},
  swordParrySparks(origin,opts){if(state.screen==='play')bossSkillVfx?.swordParrySparks(origin,opts);},
  onEnemySkillImpact,
  onShamanLaunch(fromPos,toPos){if(skillVfxVisible(fromPos))bossSkillVfx.shamanPoisonLaunch(fromPos,toPos);},
  onShamanPoisonLand(pos,radius=1.6,dur=3.6){if(!skillVfxVisible(pos))return false;bossSkillVfx.poisonMireSkill(pos,radius,'shaman',{dur});return true;},
  onElenaDomainBurst(pos,yaw=0){if(bossSkillVfx?.ready&&pos)bossSkillVfx.witchDomainMirror(pos,yaw);},
  surfaceImpact(point,heavy,cracked,kind=cracked?'fracture':heavy?'heavy':'light',allowScene=false){
   if(state.screen!=='play'||(!allowScene&&story.sceneActive)||!point)return;
   const scale=arguments.length>5&&Number.isFinite(arguments[5])?arguments[5]:1;
   if(hitMarks?.flash(kind,point.x,point.y,point.z,scale))hitMap=api.world?.mapId??null;
  },
  // main.js, each warrior frame after the strike sample: the plain heavy's landing leaves a sword mark.
  strikeFrame(result,blade,feet,heading,attackBonus=0,strikeLift=0,facing=heading){
   if(state.screen!=='play'||story.sceneActive)return;
   if(hitMarks){hitMarks.cut(api.world?.v03Longsword?.visualTrailSample??null,feet);hitMarks.strike(result,blade,feet,heading);if(hitMarks.active)hitMap=api.world?.mapId??null;}
   // Hit marks use the blade's corrected bearing. The wave takes its own launch bearing from the living targets or the actor.
   const level=waveLevel();
   if(level>0&&(!swordWave||swordWave.scene!==api.world?.scene))prepareSwordWave(level);
   if(swordWave?.strike(result,blade,feet,facing,level,attackBonus,strikeLift))waveMap=api.world?.mapId??null;
  },
  // 0.3 Medieval Swordsmanship Mode: fires a directional sword wave tilted along the blade's sweep plane.
  longswordWaveFrame(spec,blade,feet,facing,strikeLift=0){
   if(state.screen!=='play'||story.sceneActive)return;
   const level=waveLevel();
   if(level>0&&(!swordWave||swordWave.scene!==api.world?.scene))prepareSwordWave(level);
   if(swordWave?.strikeCustom(spec,blade,feet,facing,level,strikeLift))waveMap=api.world?.mapId??null;
  },
  // The shield slot (town-services apply): the Chain of Light takes the shield button.
  setOffhand(id){offhand=id??null;syncChain();},
  get chainEquipped(){return !!lightChain?.equipped;},
  // main.js, the shield button with the chain worn. A tap (the button activated from the keyboard):
  // true when a throw began. press/release/cancel: the held button (F, the touch button); a press
  // held past CHAIN_RULES.holdSeconds aims, its release throws. drag: the finger on the button moved;
  // true when that turns the camera.
  castChain(){return chainCan()&&lightChain?.tap()===true;},
  chainPress(source){return chainCan()&&lightChain?.press(source)===true;},
  chainRelease(source){return lightChain?.release(source)===true;},
  chainCancel(source){return lightChain?.cancel(source)===true;},
  chainDrag(dx,dy){return chainCan()&&lightChain?.drag(dx,dy)===true;},
  get chainAiming(){return !!lightChain?.aiming;},
  // main.js, each simulated frame before the warrior's own step and before the foes move.
  chainFrame(dt){if(chainCan())lightChain?.update(dt);else resetChainHold();},
  resetChainHold,
  runningThrowPose(result,animator){lightChain?.runningThrowPose(result,animator);},
  leaveChainMap(){dropChain();},
  // The player's model is about to go (a map trip, a reload): the companions bound to it go first.
  leaveParty(){stage2.leave();militia.leave();trainees.leave();party.leave();},
  prepareChain(){syncChain();},
  // main.js, after the melee aim and before the strike sample: the whip and the elbow limit of the
  // light combo, with the sword wave learned (strike-whip.js).
  strikePose(result,player,animator,dt){
   if(!strikeWhip||strikeWhip.scene!==api.world?.scene)return false;
   return strikeWhip.apply(result,player,animator,state.screen==='play'&&!story.sceneActive&&waveLevel()>0,dt);
  },
  prepareSwordWave,
  waveAttackTarget(result,position){
   if(result.greatAttack||!WAVE_SWINGS[result.state]||state.screen!=='play'||story.sceneActive)return null;
   const rank=swordWaveStats(waveLevel()),list=battle?.encounters;
   return rank&&list?list[nearestWaveTargetIndex(list,position.x,position.z,rank.range)]??null:null;
  },
  // The black title before its reveal: nothing of the world is on screen (the frame guard does not sample it).
  get covered(){return state.screen==='boot'||state.screen==='title'&&!state.revealed;},
  // Scripted cutscenes, dialogue boxes and active benchmark sweeps carry non-representative costs; the frame guard pauses sampling.
  get staged(){return !!(story.sceneActive||story.cutActive||story.dialogueOpen||state.benchActive);},
  get benchActive(){return !!state.benchActive;},
  get stageHidden(){return (state.screen==='opening'||state.screen==='resume')&&opening.covering;},
  // The title's curtain is drawn and the two are not on the road yet: nobody sees the world, and drawing it took 4.3 of the 9.7 seconds of work they were
  // waiting for (profile 2026-12-26). main.js draws one frame of four then.
  get worldUnseen(){return state.screen==='title'&&(state.curtained===true&&!state.pair||state.stageUnseen===true&&!state.attract);},
  warmTitleActors,
  // The simulation is frozen while the prologue covers the stage.
  // Dialogue no longer stops the world (2026-11-20, user: the player and the NPC
  // froze mid-stride). Input is suspended while talking, so the player settles
  // into idle and the speaker keeps its talking motion.
  get blocksGame(){return state.screen==='opening'||state.screen==='exit'||gate.active;},
  // Called by the game when an enemy is defeated.
  defeat(event){if(state.screen==='play'){if(duel){if(duel.noteDefeat(event))funnel.mark('boss_clear',{boss:duelOpts.boss,rank:duel.summary?.rank});return;}if(cavePreview)return;if(['wolf','bear','elena','mourning-elena'].includes(event?.kind))funnel.mark('boss_clear',{boss:event.kind});gallery.encounter(event);story.defeat(event);}},
  // Items the quest makes this foe drop (town-treasure.js defeat, before defeat() counts it).
  questDrops(event){return state.screen==='play'&&!duel&&!cavePreview?story.questDrops(event):null;},
  // main.js, before the death screen and on its Restart button (Jeffrey's defense errand / duel mode / preview).
  interceptDeath(){return state.screen==='play'&&(api.world?.villageDoppelganger?.active?true:duel?duel.interceptDeath():cavePreview?cavePreview.interceptDeath():story.interceptDeath?.()===true);},
  restartAfterDeath(){return state.screen==='play'&&(duel?(void duel.start(),true):cavePreview?cavePreview.restartAfterDeath():story.restartAfterDeath?.()===true);},
  elenaRetryPhase(){return state.screen==='play'?story.elenaRetryPhase?.()??1:1;},
  elenaResidentWanted(){return story.elenaResidentWanted?.()??true;},
  // main.js: the bars over the field, the villagers' among them.
  healthBars:list=>state.screen==='play'?militia.bars(list):list,get militia(){return militia;},
  decorateFoeBar(element,foe){if(state.screen==='play'){
   if(!foe?.villager&&!element.hidden&&foe?.brain?.hp>0&&foe.renderVisible!==false&&foe.fogVisible!==false)gallery.encounter(foe);
   vitality.decorate(element,foe);
  }},
  // main.js: a hit landed (kind 'enemy': on that foe; 'player'/'block': by that foe), and which foe a starting action faces.
  combatEvent(kind,foe,damage,heavy=false){if(state.screen==='play'&&!story.sceneActive){
   if(!duel&&foe?.brain&&(kind==='enemy'||kind==='player'||kind==='block'))gallery.encounter(foe);
   // A sword wave's cut gets its own small stop and flash; a melee cut keeps the wave of that swing off the foe.
   if(kind==='enemy'&&party.raining)combatFeel.rain(foe,party.raining.last);
   else if(kind==='enemy'&&(swordWave?.striking||party.striking))combatFeel.wave(foe,!party.striking&&swordWave.firstStrike);
   else{combatFeel.note(kind,foe,damage,heavy);if(kind==='enemy')swordWave?.noteMelee(foe);}
   combatTarget.note(kind,foe);playerCombatLock.note(kind,foe,damage,api.world.mapId);
   if(kind==='player'||kind==='block')bodyFlash(kind==='block'?'guard':'hurt',foe);
   duel?.noteCombat?.();
  }},
  get combatLocksTravel(){return combatLocksTravel();},
  // main.js (map-travel storyGate): a road the story keeps shut for now, and the line that says so.
  travelBlocked(destination){return state.screen==='play'&&!state.disposed&&story.travelBlocked?.(destination)===true;},
  canVisitSanctuary(){return state.screen==='play'&&!state.disposed&&story.canVisitSanctuary?.()===true;},
  refuseTravel(destination){if(state.screen==='play'&&!state.disposed)story.refuseTravel?.(destination);},
  // main.js (map portal): true when the story leads from here to another place than the portal's own; go(character) is the trip.
  leaveFor(destination,go){return state.screen==='play'&&!state.disposed&&story.leaveFor?.(destination,go)===true;},
  // main.js (map trip): this is her first sight of the village (first-sight.js).
  firstSight(map){return state.screen==='play'&&!state.disposed&&story.firstSight?.(map)===true;},
  // main.js (constrainPlayerPosition): people and monsters stop the warrior's step (story.js blockBodies).
  blockBodies(position,previous,radius,monsters=true){return state.screen==='play'&&!state.disposed?story.blockBodies(position,previous,radius,monsters):0;},
  // main.js (map-travel returnGate): going straight back to the map just left asks first
  // (user, 2026-11-26). The player holds still while the question is up.
  async confirmReturn(destination,danger=false){
   if(state.screen!=='play'||state.disposed)return !danger;
   // Where the chapter itself leads into the cave (E31), nobody asks whether it is dangerous there (2026-12-24).
   const step=danger&&story.started&&sharedStory.PARTY?story.log?.step?.():null;if(step?.type==='reach'&&step.map===mapForCharacter(destination))return true;
   const key='place.'+destination,name=t(key);
   returnQuestion??=createConfirmDialog({doc,mount:root});
   input.setSuspended(true);
   try{return await returnQuestion.ask(danger?{title:t('travel.dangerTitle'),highlight:t('travel.dangerWord'),message:t('travel.dangerQuestion')}:{title:t('travel.returnTitle'),message:t('travel.returnConfirm',{place:name===key?destination:name}),accept:t('travel.returnAccept')});}
   finally{if(!state.disposed)input.setSuspended(false);}
  },
  aimTarget(position,nearest,starts=true,reachScale=1){return state.screen==='play'?combatTarget.aim(position,nearest,starts,reachScale):nearest;},
  get aimReach(){return state.screen==='play'?combatTarget.reach:0;},
  // main.js: how much of the player's pace on foot is theirs who walk now (party.js).
  // And in water it is slower: .85 walking, .75 running knee-deep (look/water-wade.js).
  get footPace(){if(state.screen!=='play'||state.disposed)return 1;const at=api.getPlayer?.()?.position;return party.footPace*(at?api.world?.wading?.pace(at.x,at.z)??1:1);},
  get chainFoe(){return state.screen==='play'?combatTarget.chainFoe:null;},
  story,
  get pilotMovement(){return state.attract?(api.world?.v03Longsword?swordPilot:pilot).movement:null;},
  // The page stands at the title, before play: the longsword in both hands, no shield (main.js, town-services.js).
  get titleFight(){return !duel&&!cavePreview&&(state.screen==='title'||state.screen==='boot');},
  // Tutorial gate for main.js actions; everything is allowed outside play and in duel mode.
  allows(kind){
   return !!duel||!!cavePreview||state.screen!=='play'||story.allows(kind);
  },
  // Cutscene camera target and short slow motion (read by main.js each frame).
  playSound(cue,options){api.playSound?.(cue,options);},
  onBossPostureBreak:handleBossPostureBreak,
  get previewCutActive(){return state.screen==='play'&&cavePreview?.cutActive===true;},
  get cameraFocus(){return state.screen==='play'?(cavePreview?.cameraFocus??story.cameraFocus):null;},
  get cameraFocusOffset(){if(state.screen==='title'||state.screen==='boot')return state.attract&&titleFocus.weight>0?titleFocus:null;return state.screen==='play'&&!story.sceneActive&&!story.cutActive&&!cavePreview?.cutActive?combatFeel.focusOffset:null;},
  cancelCameraFocusOffset(){combatFeel.cancelFocus();},
  get holdsPlayer(){return state.screen==='play'&&story.holdsPlayer===true;},
  beforeRender(){
   if(state.disposed)return;
   if(state.screen==='play'){
    story.syncFov?.();
    combatFeel.beforeRender();flinch.before();
    api.world?.caveSanctuary?.updateSightlineOcclusion?.(api.getPlayer?.()?.position??null);
    if(foresight){
     if(story.sceneActive||director.active){if(foresight.live)foresight.reset();}
     else foresight.update();
    }
   }else if(foresight?.live)foresight.reset();
  },
  afterRender(){flinch.after();combatFeel.afterRender();},
  get hitStopRemaining(){return state.screen==='play'?combatFeel.hitStopRemaining:0;},
  get timeScale(){return state.screen==='play'?story.timeScale*combatFeel.timeScale:1;},
  // main.js: added to the sword's attack (heavy attack, dodge counter).
  get strikeBonus(){return state.screen==='play'?combatFeel.strikeBonus:0;},
  get parryCounterOpen(){return state.screen==='play'&&combatFeel.parryCounterOpen;},
  resetCombatTransient(){combatFeel.reset();flinch.reset();api.world?.v03Remaster?.clearTonePulse?.();swordWave?.reset();hitMarks?.reset();foresight?.reset();attackCues?.reset();bossSkillVfx?.reset();resetGreatAttackFx();story.resetCombatTransient?.();delete html.dataset.v03ParryCounter;},
  swordTrailTier,
  // town-services defeat(): a heavy attack's finishing blow on this kind earns more experience (once).
  finishBonus(kind){return state.screen==='play'&&combatFeel.takeFinish(kind);},
  // With the sword wave the light combo glides forward between foes (strike-approach.js SWORD_WAVE_LUNGE).
  get lunge(){const lunge=state.screen==='play'?story.lunge:null;return lunge&&waveLevel()>0?SWORD_WAVE_LUNGE:lunge;},
  get questSpot(){return state.screen==='play'?story.questSpot:null;},
  // A den of the plains that the chapter being told keeps empty (data/chapter2.js PEACE).
  denAway:id=>sharedStory.PEACE?.dens?.includes(id)===true,
  // Chapter 2 or a later one is told (chapter-wildlife.js: whose goblins stand in the forest).
  get laterChapter(){return !!sharedStory.PARTY;},
  get heroAway(){return heroAway();},
  get playing(){return state.screen==='play';},
  // town-services.js announceLevel: true when the 0.3 level-up moment takes the event.
  celebrateLevel(event){return rewards.levelUp(event);},
  // town-treasure.js: what the boss's last fall put in the bag, for the boss-clear banner.
  bossLoot(gains){return state.screen==='play'&&rewards.bossLoot(gains);},
  update(dt){
   if(state.disposed)return;
   if(state.screen!=='play')cursors.set('ui');
   const s=copyFrameState(gameState());
   rewardFrame.scene=api.world?.scene??null;rewardFrame.player=api.getPlayer?.()??null;rewardFrame.mapId=s.mapId??null;rewardFrame.s=s;
   rewards.update(dt,rewardFrame);
   if(greatAttackFx?.active||starfallAura?.active){
    if(!s.ready||state.screen!=='play'||greatAttackMap!==s.mapId)resetGreatAttackFx();
    else{greatAttackFx?.tick();starfallAura?.tick();}
   }
   if(s.ready&&(hitMarks?hitMarks.scene!==api.world?.scene:!hitScenes.has(api.world?.scene)))prepareHitMarks();
   if(attackCues){
    if(!s.ready||state.screen!=='play'||story.sceneActive||director.active||(cueMap!==null&&cueMap!==s.mapId)){if(attackCues.live)attackCues.reset();if(foresight?.live)foresight.reset();if(threatEdge?.showing)threatEdge.reset();attackLines.reset();cueMap=s.mapId??null;}
    else{
     cueMap=s.mapId??null;attackCues.update();attackLines.update();
     threatEdge??=api.viewProjection?createThreatEdge({doc,host:api.root}):null;
     threatEdge?.update(battle?.encounters??null,api.viewProjection?.(),api.root);
    }
   }
   // Expire the preceding frame's hit stop before this frame can register a new wave hit.
   if(state.screen==='play'&&s.ready){combatFeel.update(dt);blade.step(dt);flinch.update(dt);}
   if(hitMarks?.active){
    if(!s.ready||state.screen!=='play'||hitMap!==s.mapId){hitMarks.reset();hitMap=null;}
    else hitMarks.tick(dt,Math.max(.15,story.timeScale*combatFeel.timeScale));
   }
   if(bossSkillVfx?.active){
    if(!s.ready||state.screen!=='play'&&!state.attract||(cueMap!==null&&cueMap!==s.mapId))bossSkillVfx.reset(); // at the title too: Elena's prayers (until 2026-12-26 they were taken off there every frame)
    else bossSkillVfx.update(dt*Math.max(.15,story.timeScale*combatFeel.timeScale));
   }
   const parryOn=state.screen==='play'&&combatFeel.parryCounterOpen;
   if(parryOn!==state.parryShown){state.parryShown=parryOn;if(parryOn)html.dataset.v03ParryCounter='';else delete html.dataset.v03ParryCounter;}
   if(swordWave?.active){
    if(!s.ready||state.screen!=='play'||story.sceneActive||waveMap!==s.mapId){swordWave.reset();waveMap=null;}
    // Game time, as the swing itself: hit stop and slow motion hold the wave too.
    else swordWave.update(dt*story.timeScale*combatFeel.timeScale);
   }
   // Run-trail vitals: one small write every VITALS_SECONDS (kept across a freeze or kill).
   state.vitalsIn=(state.vitalsIn??0)-dt;if(state.vitalsIn<=0){state.vitalsIn=VITALS_SECONDS;const vitals=api.vitals?.();if(vitals){vitals.screen=state.screen;trail.vitals(vitals);}}
   if(s.failed&&!state.failed){fail();return;}
   if(s.ready)bindCape();
   if(lightChain?chainScene!==api.world?.scene||!chainWanted():s.ready&&chainWanted())syncChain();
   if(lightChain?.engaged&&!chainCan())resetChainHold();
   chainHud.update(!!lightChain?.equipped,lightChain?.cooldownRatio??0,dt,!!lightChain?.aiming&&chainCan(),lightChain?.aimHook??'miss',lightChain?.aimScreenY);
   // 0.3's own effects (level-up, forge, horse) are fetched once the loading cover clears (after title reveal, or immediately in opening/resume/play).
   if(!state.soundsAdded&&s.ready&&!html.dataset.loading&&!(state.screen==='title'&&!state.revealed)){state.soundsAdded=true;try{api.addSounds?.(V03_SOUNDS);}catch(error){console.warn('[MoonForest 0.4] sounds unavailable',error);}}
   // The world stands and the logo is still going: begin staging title actors/wolf behind the logo so the menu + scene reveal together.
   if(state.screen==='boot'&&s.ready){
    state.quietTime=!(s.pending>0)?state.quietTime+dt:0;
    if(chapterOneTold()&&!state.pairPrimed){state.pairPrimed=true;fetchPair();party.set({members:['joachim','elena'],active:'joachim',swap:false,title:true});void party.prepare();if(swordPilot)void Promise.resolve(api.longsword?.()).catch(()=>{});}
    beginTitleStage();
    if(state.attract)try{driveAttract(dt);}catch(error){console.warn('[MoonForest 0.4] title battle stopped',error);stopAttract();}
   }
   if(state.screen==='title'){
    if(s.ready&&!state.sceneShown){state.sceneShown=true;api.dressAgain?.();state.worldReadyAt=performance.now();input.setSuspended(true);loadTrace.mark('title:world-ready');api.titleProbe?.('start');state.pairTitle=chapterOneTold();fetchPair();funnel.mark('map_ready');beginTitleStage();}
    if(state.attract&&s.ready)try{driveAttract(dt);}catch(error){console.warn('[MoonForest 0.4] title battle stopped',error);stopAttract();}
    if(state.sceneShown&&!state.revealed){
     state.prepareTime+=dt;
     const nowMs=performance.now(),wallElapsed=state.worldReadyAt>0?(nowMs-state.worldReadyAt)/1000:state.prepareTime;
     // Wait behind the progress-visible loading veil until BOTH background and title actors/wolf are staged,
     // composed in camera and rendered cleanly — never show the menu floating over a black screen.
     // TITLE_STAGE_LIMIT guarantees a hung network request can never trap the user on the loading screen.
     state.quietTime=!(s.pending>0)?state.quietTime+dt:0;
     if(state.titleStageDone&&!state.stageDoneAt)state.stageDoneAt=nowMs;
     const postStageElapsed=state.titleStageDone&&state.stageDoneAt>0?(nowMs-state.stageDoneAt)/1000:0;
     const framed=!state.attract||attractCtrl.stagedPictures>=2||postStageElapsed>=.4;
     const cloakReady=state.pair||api.cloakReady?.()!==false;
     const settled=state.quietTime>=REVEAL_QUIET||postStageElapsed>=REVEAL_LIMIT;
     const readyToReveal=(state.titleStageDone&&framed&&settled&&cloakReady)||wallElapsed>=TITLE_STAGE_LIMIT;
     if(readyToReveal){
      api.titleProbe?.('stop',state.pairTitle?'curtain':state.quietTime>=REVEAL_QUIET?'quiet':'limit');
      api.world?.look?.readFigures?.();
      state.stagingTitle=false;state.stageUnseen=false;title.setCurtain(false);uncoverTitle();
      state.revealed=true;title.setSceneReady(true);loadTrace.finish(api.loadTraceContext?.()??null);
      if(state.pairTitle)loadTrace.after('title:two');
      api.startEnded?.();
      if(state.chaptersDue){const slot=state.chaptersDue;state.chaptersDue=null;void handle('load',slot);}
      primeAfter(state.titleStagePromise??Promise.resolve());
      const took=drawing.measured;rememberPhaseMs('title:start',took.start*1000);rememberPhaseMs('title:pending',took.pending*1000);
     }
    }
    if(!state.revealed&&!(downloadWatch&&html.dataset.loading)){drawInput.dt=dt;drawInput.ready=state.sceneShown;drawInput.pending=s.pending??0;drawInput.summoning=!state.titleStageDone;drawInput.quietTime=state.quietTime;drawInput.prepareTime=state.prepareTime;showProgress(drawing.update(drawInput));}
    if(state.revealed&&!state.attract&&s.ready){ensureSavedCamera();try{orbitTitleCamera(dt,api.getPlayer());}catch{/* optional */}}
   }else if(state.screen==='opening'&&save.intent?.mode==='new'&&s.ready&&!state.busy&&state.langReady){
    // The opening is on the plains road; a document opened on another map goes there first.
    if(OPENING_STAGE.map&&s.mapId!==OPENING_STAGE.map&&!state.openingTravel){state.openingTravel=true;void Promise.resolve(api.travel?.('warrior-plains')).catch(report);return;}
    if(s.mapId!==OPENING_STAGE.map)return;
    state.busy=true;api.resetStage(OPENING_STAGE);
    void (async()=>{
     save.commit(metaPatch({chapter:1,title:'꿈',titleKey:'dream',playSeconds:0}));transfer?.saved();
     await finishOpening(state.dream);
    })().catch(error=>{report(error);if(!state.disposed&&state.screen==='opening'){screen('title');title.setEnabled('load',canLoad());title.show();void opening.cancel?.();}});
   }else if(state.screen==='duel'&&duel&&s.ready&&state.langReady&&!state.busy){
    if(DUEL_STAGE.map&&s.mapId!==DUEL_STAGE.map&&!state.duelTravel){state.duelTravel=true;void Promise.resolve(api.travel?.('warrior-plains')).catch(error=>{report(error);if(!state.disposed){screen('title');title.setEnabled('load',canLoad());title.show();}});return;}
    if(DUEL_STAGE.map&&s.mapId!==DUEL_STAGE.map)return;
    state.busy=true;
    void (async()=>{
     story.resetSlow?.();story.configureCombat?.();
     const started=await duel.start();
     if(!state.disposed){
      if(started){
       title.hide();input.setSuspended(false);screen('play');
       mountLanguageSetting();mountControlsGuide(doc,content);
      }else{
       report(new Error('Duel start failed'));
       screen('title');title.setEnabled('load',canLoad());title.show();
      }
     }
    })().catch(error=>{report(error);if(!state.disposed){screen('title');title.setEnabled('load',canLoad());title.show();}}).finally(()=>{state.busy=false;});
   }else if(state.screen==='preview'&&cavePreview&&s.ready&&state.langReady&&!state.busy){
    if(s.mapId!=='witch-cave'&&!state.previewTravel){state.previewTravel=true;void Promise.resolve(api.travel?.('warrior-v5')).catch(report);return;}
    if(s.mapId!=='witch-cave')return;
    state.busy=true;
    void (async()=>{
     story.resetSlow?.();story.configureCombat?.();
     const started=await cavePreview.start();
     if(!state.disposed){
      if(started){
       title.hide();input.setSuspended(false);screen('play');
       mountLanguageSetting();mountControlsGuide(doc,content);
      }else{
       screen('title');title.setEnabled('load',canLoad());title.show();
      }
     }
    })().catch(error=>{report(error);if(!state.disposed){screen('title');title.setEnabled('load',canLoad());title.show();}}).finally(()=>{state.busy=false;});
   }else if(state.screen==='resume'&&s.ready&&state.langReady&&!state.busy){
    if(!appleTouch)prepareWorld();
    state.busy=true;void enterPlay({resume:true}).catch(error=>{report(error);if(!state.disposed&&state.screen==='resume'){screen('title');title.setEnabled('load',canLoad());title.show();void opening.release?.();}}).finally(()=>{state.busy=false;});
   }else if(state.screen==='play'&&s.ready){
    if(battle.playerAlive===false)playerCombatLock.reset();
    if(duel){
     story.configureCombat?.();story.tickSlow?.(dt);
     duel.update(dt);
     combatTarget.update(dt,api.getController?.()?.state,api.getPlayer?.()?.position,s.mapId);
     vitality.update(dt);
     cursors.set(battle.combatCount>0?'combat':'play');
     return;
    }
    if(cavePreview){
     story.configureCombat?.();story.tickSlow?.(dt);
     cavePreview.update(dt);
     combatTarget.update(dt,api.getController?.()?.state,api.getPlayer?.()?.position,s.mapId);
     vitality.update(dt);
     cursors.set(battle.combatCount>0?'combat':'play');
     return;
    }
    state.playSeconds+=dt;state.sinceSave+=dt;story.update(dt,s);stage2.update(dt,s);
    chapterEndFrame(dt);
    partyFrame.playing=!story.sceneActive&&!story.cutActive;partyFrame.blocked=story.dialogueOpen||input.suspended===true||gate.active===true||!s.ready;partyFrame.talking=story.dialogueOpen||story.chatting;partyFrame.ready=s.ready&&!state.arriving;party.update(dt*story.timeScale*combatFeel.timeScale,partyFrame);
    militia.update(dt*story.timeScale*combatFeel.timeScale,s);trainees.update(dt*story.timeScale*combatFeel.timeScale,s);
    combatTarget.update(dt,api.getController()?.state,api.getPlayer()?.position,s.mapId);
    if(story.sceneActive!==state.trailScene){state.trailScene=story.sceneActive;state.wagonShown=false;trail.mark(state.trailScene?'play:opening-scene':'play');}
    if(story.sceneActive&&!state.wagonShown&&!opening.covering&&!doc.hidden){gallery.scene('wagon');state.wagonShown=true;}
    if(story.sceneActive)vitality.present();else vitality.update(dt,militia.friends);
    cursors.set(story.dialogueOpen||story.sceneActive?'ui':battle.combatCount>0?'combat':story.near?'talk':'play');
    maybeStartWorld();
    // Nobody of the chapter's two is there, and she is not dressed yet: whatever way led here, she comes (rika-new/later.js; null: she is).
    if(!party.on&&!state.busy&&!state.arriving)api.dressHero?.();
    if(state.sinceSave>=15){state.sinceSave=0;save.touch(metaPatch());}
   }
  },
  // QA helpers. main.js exposes this object on window only in development.
  debug:{
   skipFight(){battle.resetBattle();for(let i=0;i<AMBUSH.count;i++)story.defeat({kind:'wolf'});},
   // The cape's spring on or off (to compare), and its average cost per frame in microseconds.
   cape(on){cape?.setEnabled(on);return cape?.inspect()??null;},capeCost(){return cape?.takeCost()??0;},
   teleport(x,z,yaw=0){return api.resetStage({x,z,yaw});},
   travel(id){return api.travel(id);},
   // The boss-clear banner with a sample reward (to look at it without the fight).
   bossClear(){rewards.bossLoot({'rune-shard':1,'ritual-blade':1});rewards.unlock(chapterSoonWords(1));return rewards.reward({xp:300,gold:300,boss:'elena'});},
   // Height/walkability samples for laying out story spots: [[x,z],...] → [{x,z,h,free}]
   probe(points){const w=api.world;return points.map(([x,z])=>({x,z,h:+(w.terrain?.heightAt?.(x,z)??0).toFixed(2),free:w.navigation?.free?.({x,z},.6)??null}));},
   travel:id=>api.travel(id),
   castVisual:id=>story.castVisual?.(id)??null,
   foes:()=>(battle.encounters??[]).map(foe=>({kind:foe.summonKind??foe.kind,active:!!foe.active,hp:Math.round(foe.brain?.hp??0),x:+(foe.actor?.position.x??0).toFixed(1),z:+(foe.actor?.position.z??0).toFixed(1)})),
  },
  inspect:()=>({story:story.inspect(),combat:combatTarget.inspect(),feel:combatFeel.inspect(),chain:lightChain?.inspect()??null,duel:duel?.inspect()??null,funnel:funnel.inspect(),screen:state.screen,attract:state.attract,slot:save.slot,intent:save.intent,playSeconds:Math.floor(state.playSeconds),worldStarted:state.worldStarted}),
  dispose(){if(state.disposed)return;state.disposed=true;unwatchStorageError?.();stage2.dispose();militia.dispose();trainees.dispose();party.dispose();delete html.dataset.v03ParryCounter;uncoverTitle();threatEdge?.dispose();threatEdge=null;if(battle?.combat){battle.combat.isParryRiposte=null;if(battle.combat.onJustGuard===handleJustGuard)battle.combat.onJustGuard=null;if(battle.combat.onSwordParry===handleSwordParry)battle.combat.onSwordParry=null;if(battle.combat.onSwordBlock===handleSwordBlock)battle.combat.onSwordBlock=null;}duel?.dispose();duel=null;cavePreview?.dispose();cavePreview=null;dropChain();chainHud.dispose();combatFeel.dispose();hudBlur.dispose();loadTrace.dispose();disposeAccessibility();audioMix.dispose();staleBuild.dispose();greatAttackFx?.dispose();greatAttackFx=null;attackCues?.dispose();attackCues=null;foresight?.dispose();foresight=null;bossSkillVfx?.dispose();bossSkillVfx=null;hitMarks?.dispose();hitMarks=null;swordWave?.dispose();swordWave=null;strikeWhip?.dispose();strikeWhip=null;starfallAura?.dispose();starfallAura=null;openingAttempt?.abort();returnQuestion?.dispose();returnQuestion=null;cancelTap?.();endEarlyLine();clearCape();liveText?.dispose();liveText=null;loadingLore?.dispose();loadingLore=null;state.bench?.dispose();selection.dispose();stopAttract();loadingWatch?.disconnect();downloadWatch?.disconnect();pairFetchWatch?.disconnect();pairFetchWatch=null;view?.removeEventListener?.('pagehide',onPageHide);doc.removeEventListener?.('visibilitychange',onVisibility);story.dispose();rewards.dispose();cursors.dispose();gate.dispose();uiScale?.dispose();vitality.dispose();transfer?.dispose();title.dispose();opening.dispose();delete html.dataset.v03Screen;delete html.dataset.v03Veil;delete html.dataset.v03Ios;},
 };
}
