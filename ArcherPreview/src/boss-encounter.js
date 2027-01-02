import {trackFirstPersonFoe} from './first-person-surface.js';
import {tellBrainDt} from './v03/attack-tells.js';
import {SHAPE_RECT,pointInTelegraph,syncFoeTelegraphZone} from './v03/attack-telegraph-fx.js';
import {initializeVillageKtx2} from './village-ktx2.js';
import {loadTrackedContainer} from './map-container.js';
import {readMapManifest} from './map-manifests.js';
import { Color3, Matrix, SceneLoader, StandardMaterial, TransformNode, Vector3, VertexBuffer } from '@babylonjs/core';
import { CharacterAnimator } from './animation.js';
import { attachCharacterOutlines, attachCharacterOutlinesAsync, isRuntimeOutline, wearEnemyFadeInk } from './character-outlines.js';
import { applyMonsterToon } from './monster-toon.js';
import { applyElenaStyle } from './elena-style.js';
import { skelCleanOn, skelCleanStats } from './v03/skel-clean-fast.js';
import { figureHeight, lightenCast } from './v03/cast-lighter.js';
import { fastOn } from './fast-switch.js';
import {applyMourningElenaLook} from './mourning-elena-look.js';
import {bendAtTheJoint} from './mourning-elbows.js';
import {installMourningHairGuides} from './mourning-hair-guides.js';
import {prepareNpcInteriorInk} from './character-interior-ink.js';
import {prepareActorCameraCullingAsync} from './mourning-camera-culling.js';
import { BossBrain, BOSS_BY_NAME, BOSS_DAMAGE, BOSS_GROUNDED_HIT_RANGE, BOSS_HEAVY_ATTACKS, bossAttackRange } from './boss-spec.js';
import { MeleeContactGate } from './melee-collision.js';
import { applyHitFlash, PARRY_FLASH_TINT, PlayerHitReaction, PLAYER_STAGGER, PLAYER_BLOCK_GROGGY } from './hit-feedback.js';

import { shieldIntercepts } from './player-strikes.js';
import { rearDamage, facingYaw } from './combat-damage.js';
import { BossGrab } from './boss-grab.js';
import { PlayerCombat } from './player-combat.js';
import {playerDimensions,playerHurtBonus,playerHurtRadius} from './player-dimensions.js';
import { orderPoseNodes, refreshPoseMatrices, refreshPoseBranch } from './pose-matrices.js';
import { OwedCarrier, calmFoes, foesOn, markPose } from './calm-foes.js';
import { isEnemySolid, dodgeSeparation } from './enemy-collision.js';
import {canStrike} from './foe-seen.js';
import { armoredDamage } from './equipment-stats.js';
import { EnemyDeath,enableEnemyFade } from './enemy-death.js';
import { createTerrainRing } from './terrain-mesh.js';
import { prepareBossShaders } from './boss-shader-warmup.js';
import { createBossPreparation,bossPreparationCancelled } from './boss-preparation.js';
import { ARENA_RADIUS, ENEMY_ARENA_RADIUS, withinRenderRange, enemyLimitAt, clampEnemyTravel } from './world-limits.js';
import { bearEncounterSize,bearApproachDistances } from './bear-size.js';
import { sampleBoneCapsules } from './combat-runtime-core.js';
import {BearCombatContact} from './bear-combat-contact.js';
import {BearLocomotion} from './bear-locomotion.js';
import {V03_MONSTER_HP_MULTIPLIER} from './v03/monster-hp.js';
const EMPTY_CONTACTS=Object.freeze({hits:Object.freeze([]),hitStop:0});
// 0.3 first-boss bear balance: grab spin-throw (Skill_02) = 50 and no bear blow exceeds 59
// (including rear crits) so early players learn dodge/block/parry instead of getting one-shot.
// 0.2 keeps BOSS_DAMAGE untouched.
export {V03_MONSTER_HP_MULTIPLIER};
// Identifies a boss currently committing a telegraphed red heavy/signature pattern:
// heavy strikes still shove the boss back 2.2-3.2m for tactile impact, without cancelling the signature pattern.
export function isBossSuperArmorHeavy(encounter){
  const b=encounter?.brain;
  if(!b||!(b.hp>0)||b.stagger>0||b.mode==='down'||b.mode==='recover')return false;
  if(encounter.kind==='bear')return b.mode==='attack'&&BOSS_HEAVY_ATTACKS.has(b.state);
  if(encounter.kind==='wolf'||encounter.kind==='wolf-v02'||b.actions){
    return b.mode==='attack'&&(b.actionId==='lunge'||b.actionId==='pin'||b.action?.momentumRam===true);
  }
  if(encounter.kind==='elena'){
    return b.mode==='attack'||(b.repositioning&&b.moveKind==='charge');
  }
  if(b.profile?.boss&&b.mode==='attack'){
    return !!(b.move?.hits?.some(h=>h.heavy)||b.profile.heavy);
  }
  return false;
}
export const V03_BEAR_MAX_DAMAGE=59;
export const V03_BEAR_DAMAGE=Object.freeze({
  Right_Jab_from_Guard:26,
  Left_Hook_from_Guard:32,
  Shield_Push_Left:32,
  Left_Uppercut_from_Guard:36,
  Rising_Flying_Kick:42,
  Flying_Fist_Kick:45,
  Lunge_Spin_Kick:45,
  Axe_Spin_Attack:48,
  Skill_03:48,
  Skill_02:50,
  Skill_01:54,
  Weapon_Combo:54,
});
const BOSS_HURT_PAIRS=[['mixamorig:Hips','mixamorig:Spine2',.48],['mixamorig:Neck','mixamorig:Head',.35],['mixamorig:LeftArm','mixamorig:LeftForeArm',.23],['mixamorig:LeftForeArm','mixamorig:LeftHand',.23],['mixamorig:RightArm','mixamorig:RightForeArm',.23],['mixamorig:RightForeArm','mixamorig:RightHand',.23],['mixamorig:LeftUpLeg','mixamorig:LeftLeg',.27],['mixamorig:LeftLeg','mixamorig:LeftFoot',.22],['mixamorig:RightUpLeg','mixamorig:RightLeg',.27],['mixamorig:RightLeg','mixamorig:RightFoot',.22]];
const capPosition=p=>{
  const limit=enemyLimitAt(p),distance=Math.hypot(p.x,p.z);
  if(distance>limit){p.x*=limit/distance;p.z*=limit/distance;}
};
const isDowned=mode=>mode==='down'||mode==='recover',isMoving=mode=>mode==='move'||mode==='approach';
const clipNamed=(catalog,name)=>{for(let i=0;i<catalog.length;i++)if(catalog[i].name===name)return catalog[i];};
// Written into out (the caller's buffer that is not this.lastRoot).
function rootSample(config,name,time,out){
  const c=clipNamed(config.catalog,name),f=Math.min(c.rootTrack.length-1,Math.max(0,time*c.fps));
  const i=Math.floor(f),j=Math.min(i+1,c.rootTrack.length-1),t=f-i,a=c.rootTrack[i],b=c.rootTrack[j];
  for(let k=0;k<a.length;k++){const v=a[k];out[k]=v+(b[k]-v)*t;}
  out.length=a.length;return out;
}

// Farther than any blade, leap or area of the player reaches within one action (calm-foes.js).
const OUT_OF_REACH=16;

export class BossEncounter {
  constructor(world,onChange,onDamage=()=>{},onPlayerHit=()=>{},{combat,loadAsset,onDefeat=()=>{},onPreparationStage=()=>{}}={}){
    this.kind='bear';this.displayName='그리즐리 베어';this.radius=.7;this.stopDistance=1.65;this.separationRadius=.8;
    this.combat=combat??new PlayerCombat();this.ownsCombat=!combat;this.loadAsset=loadAsset;
    this.death=new EnemyDeath();this.onDefeat=onDefeat;this.onPreparationStage=onPreparationStage;
    this.world=world;this.onChange=onChange;this.onDamage=onDamage;this.active=false;this.loading=false;this.gate=new MeleeContactGate();
    this.hitCount=0;this.heavyCount=0;
    this.pendingEvents=[];this.lastRoot=null;this.knockVelocity=new Vector3();this.knockTurn=null;
    this.bossReaction=new PlayerHitReaction();this.onPlayerHit=onPlayerHit;
    this.damageAnchor=new Vector3();
    this.grab=new BossGrab(captured=>{
      if(captured)this.combat.grabOwner=this;
      else if(this.combat.grabOwner===this)this.combat.grabOwner=null;
      this.playerReaction.cancelRecoil();this.gate.reset();this.onPlayerHit(0,{captured});
    },critical=>{
      // Hand off the landing to the authored knockdown clip instead of rotating
      // the whole captured actor upright during BossGrab's generic recovery.
      this.grab.reset();
      const v03Bear=this.world?.gameplayV03===true&&this.kind==='bear';
      this.hitPlayer(v03Bear?V03_BEAR_DAMAGE.Skill_02:BOSS_DAMAGE.Skill_02,this.actor.position,{superArmor:true,critical:v03Bear?false:critical,grabImpact:true,knockdown:true,landed:true});
    },{heightAt:world.terrain?(x,z)=>world.terrain.heightAt(x,z):undefined,
      constrainLanding:(to,from)=>world.navigation?.constrain(to,from,playerDimensions(this.player).moveRadius,ENEMY_ARENA_RADIUS)});
  }
  async prepareHidden({preparation=createBossPreparation({label:'boss-hidden',incremental:false,isCurrent:()=>!this.world.scene.isDisposed}),onStage}={}){
    const observers=this.preparationObservers??=new Set();if(onStage){observers.add(onStage);if(this.preparationStage)onStage(this.preparationStage);}
    try{
      while(!this.assetPrepared){
        preparation.check();let pending=this.hiddenPreparationPending;
        if(!pending){
          pending=this.prepareHiddenWork(preparation);this.hiddenPreparationPending=pending;
          const finished=()=>{if(this.hiddenPreparationPending===pending)this.hiddenPreparationPending=null;};pending.then(finished,finished);
        }
        try{await preparation.wait(pending);}catch(error){
          // A foreground request may join a cancelled map's old job. It can
          // resume committed, hidden steps under its own current scene token.
          if(error.name!=='AbortError')throw error;preparation.check();
        }
      }
      preparation.check();return this.asset;
    }finally{if(onStage)observers.delete(onStage);}
  }
  preparationPhase(stage){this.preparationStage=stage;for(const observer of this.preparationObservers??[])observer(stage);}
  async prepareHiddenWork(preparation){
    if(!this.asset){
      if(!this.assetAcquisition){
      const scene=this.world.scene;
      const acquiring=(async()=>{
      if(this.loadAsset){
        const loaded=await this.loadAsset({preparation});this.config=loaded.config;this.asset=loaded.asset;
        // These are synchronous library CPU intervals, not the surrounding
        // model/network wait or GPU completion time. Retain values only.
        for(const step of loaded.modelTimings?.steps?.slice(0,8)??[])
          if(Number.isFinite(step.ms)&&step.ms>=0)preparation.stats.steps.push({name:String(step.name).slice(0,100),ms:step.ms});
      }
      else{
        const url=new URL(`${import.meta.env.BASE_URL}assets/guardian-bear.json`,location.href);
        this.config=await readMapManifest(url);const model=new URL(this.config.model,url);
        await initializeVillageKtx2();// the bear takes a KTX2 colour texture: our own decoder, never Babylon's external default
        this.asset=await loadTrackedContainer(this.world.scene,()=>SceneLoader.LoadAssetContainerAsync(new URL('.',model).href,model.pathname.split('/').pop(),this.world.scene,null,'.gltf'));this.asset.addAllToScene();
      }
      // Adopt/disable in the same microtask, even if a completed model load
      // belongs to a map that was just cancelled. It never gets a first draw.
      for(const group of this.asset.animationGroups)group.stop();
      if(scene.isDisposed||scene!==this.world.scene){for(const mesh of this.asset.meshes)mesh.setEnabled(false);throw bossPreparationCancelled();}
      this.actor=new TransformNode('guardian-bear-world',this.world.scene);this.actor.setEnabled(false);
      this.carrier=new OwedCarrier('guardian-bear-root-offset',this.world.scene,this);this.carrier.parent=this.actor;
      for(const node of new Set([...this.asset.meshes,...this.asset.transformNodes]))if(!node.parent)node.parent=this.carrier;
      if(this.kind==='bear'&&(this.bearSize=bearEncounterSize(this.world))){
        // Keep the shared manifest/template and every source bone/clip intact.
        this.config={...this.config,scale:this.bearSize.scale};this.sizeScale=this.bearSize.sizeScale;
        for(const key of ['radius','stopDistance','separationRadius'])this[key]*=this.sizeScale;
        this.renderRangePadding=this.bearSize.renderRangePadding;this.reviewFocusHeight=this.bearSize.reviewFocusHeight;
      }
      if(this.kind==='goblin'&&this.modelScale>1)this.config={...this.config,scale:this.config.scale*this.modelScale};
      this.actor.scaling.setAll(this.config.scale);this.assetPreparationStep=0;
      return this.asset;
      })();
      this.assetAcquisition=acquiring;acquiring.catch(()=>{if(this.assetAcquisition===acquiring)this.assetAcquisition=null;});
      }
      await preparation.wait(this.assetAcquisition,'asset');
    }
    preparation.check();this.preparationPhase('model');
    if(this.assetPreparationStep<1){await this.prepareAssetAsync(preparation);preparation.check();await preparation.step('skin-flags',()=>{
      this.prepareAsset();for(const mesh of this.asset.meshes){if(!mesh.getTotalVertices())continue;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;
        if(this.world.gameplayV03)trackFirstPersonFoe(mesh,this.actor);
        if(mesh.skeleton){if(mesh.isVerticesDataPresent(VertexBuffer.MatricesWeightsExtraKind))mesh.numBoneInfluencers=8;mesh.skeleton.useTextureToStoreBoneMatrices=true;}
        mesh.overlayColor=Color3.White();mesh.overlayAlpha=0;
      }
    });this.assetPreparationStep=1;}
    if(this.assetPreparationStep<2){
      // The witch's elbows and knees (mourning-elbows.js) in a step of their own: preparePaint finds them done.
      if(this.kind==='elena'&&this.phase===2)await preparation.step('paint-joints',()=>bendAtTheJoint(this.asset.meshes));
      await preparation.step('paint-materials',()=>{this.preparePaint();this.world.lighting?.registerMeshes(this.asset.meshes);});this.assetPreparationStep=2;
    }
    if(this.assetPreparationStep<3){
      const profile=this.outlineProfile??this.kind;
      if(preparation.incremental)await attachCharacterOutlinesAsync(this.asset,profile,preparation);
      else attachCharacterOutlines(this.asset,profile);
      await this.finishPaint(preparation);
      await prepareActorCameraCullingAsync(this.asset,preparation);
      this.assetPreparationStep=3;
    }
    if(this.assetPreparationStep<4){
      await preparation.step('pose-fade-setup',()=>{
        enableEnemyFade(this.asset);
        this.deathVisibility=this.asset.meshes.map(mesh=>[mesh,mesh.visibility]);this.nodes=Object.fromEntries(this.asset.transformNodes.map(node=>[node.name,node]));this.poseNodes=orderPoseNodes(this.asset.transformNodes);
      });
      await preparation.step('warning-ring-setup',()=>{
        if(!this.warningRing){
          this.warningRing=createTerrainRing(this.world.scene,this.warningTerrain?.()??this.world.terrain);this.ring=this.warningRing.mesh;this.ring.isVisible=false;this.ring.setEnabled(false);
          this.ring.material=new StandardMaterial('boss-warning-gold',this.world.scene);this.ring.material.emissiveColor=new Color3(.9,.32,.05);this.ring.material.disableLighting=true;this.ring.isPickable=false;
          if(this.kind!=='elena')this.ring.metadata={...this.ring.metadata,moonforestWarmMaterial:true};
        }
      });
      if(this.kind==='bear'&&this.bearSize){
        await preparation.step('bear-contact-setup',()=>{
          this.bearCombatContact??=new BearCombatContact(this);
          this.bearLocomotion??=new BearLocomotion(this);
        });
      }
      this.assetPreparationStep=4;
    }
    // The stable morph-slot contract is configured above. Initialize the real
    // idle pose before compiling; do not warm an artificial all-zero morph rig.
    if(this.assetPreparationStep<5){
      if(preparation.incremental&&typeof this.prepareAnimatorAsync==='function'){
        const next=await this.prepareAnimatorAsync(preparation);
        if(this.animator&&this.animator!==next)this.animator.dispose();
        this.animator=next;
      }else{
        await preparation.step('animator',()=>{this.animator?.dispose();this.animator=this.prepareAnimator();});
      }
      this.assetPreparationStep=5;
    }
    if(this.assetPreparationStep<6){
      this.preparationPhase('screen');await prepareBossShaders(this.asset,{preparation,shadows:this.world.shadows,keepPrograms:this.keepPreparedPrograms,instanceProgramOwner:this.instanceProgramOwner});
      if(this.kind!=='elena')await prepareBossShaders({meshes:[this.ring]},{preparation,keepPrograms:this.keepPreparedPrograms});
      preparation.check();this.assetPreparationStep=6;
    }
    await this.prepareAuxiliary(preparation);if(this.kind==='elena'&&this.phase===2)await prepareNpcInteriorInk(this.asset,preparation);preparation.check();
    this.assetPrepared=true;this.preparationStats=preparation.stats;this.preparationPhase('model');
    if(!this.lighter&&this.world?.gameplayV03&&this.kind!=='elena'&&fastOn('foelod')){
      const bodies=(this.asset?.meshes??[]).filter(m=>m.getTotalVertices?.()&&!isRuntimeOutline(m));
      // Speed 8A (?fast-foescale=0): bind-pose local Y span * world matrix scale avoids posed-bounds jump/attack
      // inflation (which caused wolves to miss far 7m LOD and cache-miss across every individual monster!).
      let h=0;
      if(bodies.length){
        if(fastOn('foescale')){
          this.actor.computeWorldMatrix(true);
          let low=Infinity,high=-Infinity;
          for(const m of bodies){const p=m.getVerticesData?.(VertexBuffer.PositionKind);if(!p)continue;for(let i=1;i<p.length;i+=3){if(p[i]<low)low=p[i];if(p[i]>high)high=p[i];}}
          const ws=Math.cbrt(Math.abs(bodies[0].computeWorldMatrix(true).determinant()));
          if(high>low&&ws>0)h=(high-low)*ws;
        }
        if(!(h>.15))h=figureHeight(this.actor,bodies);
      }
      if(h>.15){
        const tag=bodies.map(m=>`${m.name}:${m.getTotalIndices()}`).join(',');
        const bucket=fastOn('foescale')?Math.round(h*10)*10:Math.round(h*100);
        const key=`foe:${this.config?.model??this.variant??this.kind}:${this.phase??0}:${bucket}:${tag}`;
        this.lighter=lightenCast(this.world,{encounter:{asset:this.asset,actor:this.actor}},h,{key,cull:false});
      }
    }
    if(!this.active)this.setSkeletonSceneActive(false);
    return this.asset;
  }
  preparePaint(){
    if(this.kind==='elena'&&this.phase===2){bendAtTheJoint(this.asset.meshes);applyMourningElenaLook(this.asset,this.actor,this.config);return;}
    applyMonsterToon(this.asset);if(this.kind==='elena')applyElenaStyle(this.asset,{v03Sharpen:!!this.world?.gameplayV03});
  }
  prepareAnimator(){const animator=this.createAnimator();if(this.kind==='elena'&&this.phase===2)installMourningHairGuides(animator);return animator;}
  async summon(player,{position,rotationY,preparation,reuseAnimator=false,activate=true}={}){
    this.bearLocomotion?.reset();
    this.bearCombatContact?.reset();
    if(this.loading)return;this.loading=true;this.onChange(this);
    this.grab.reset();
    try{
      await this.prepareHidden({preparation,onStage:this.assetPrepared?undefined:this.onPreparationStage});
      preparation?.check();
      const animatorStart=performance.now();
      if(reuseAnimator&&this.animator){
        const reset=this.animator.resetForReuse??this.animator.reset;
        if(typeof reset!=='function')throw new Error('Prepared actor animator cannot reset for reuse');
        reset.call(this.animator);
      }else{this.animator?.dispose();this.animator=this.prepareAnimator();}
      preparation?.stats.steps.push({name:'summon-animator',ms:Math.max(0,performance.now()-animatorStart)});
      this.brain=this.createBrain(this.animator.durations);
      // What the story had put away is this foe's no longer (foe-seen.js).
      if(this.storyHold?.away)this.storyHold=null;
      if(this.world?.gameplayV03===true&&this.category!=='npc'&&this.kind!=='npc'&&Number.isFinite(this.brain?.maxHp)&&this.brain.maxHp>0){
        this.brain.hp=this.brain.maxHp=Math.round(this.brain.maxHp*V03_MONSTER_HP_MULTIPLIER);
      }
      this.hitCount=0;this.heavyCount=0;this.gate.reset();
      this.death.reset({holdPose:this.hasAuthoredLamentDeath,clipSeconds:this.animator.deathDuration??this.animator.durations.dead});
      this.deathShadowsRemoved=false;
        for(const [mesh,visibility] of this.deathVisibility){mesh.visibility=visibility;wearEnemyFadeInk(mesh,false);}
        if(activate)this.setShadowCasting(true);
      if(this.ownsCombat)this.combat.reset();
      this._flashTint=null;this.bossReaction.reset();applyHitFlash(this.asset.meshes,0);
      this.lighter?.entire(false);this._lighterNear=false;this.lighter?.near(false);
        this.actor.setEnabled(activate);this.setSkeletonSceneActive(activate);this.actor.position.copyFrom(position??player.position.add(new Vector3(Math.sin(player.rotation.y)*2.8,0,Math.cos(player.rotation.y)*2.8)));
        this.ring.setEnabled(activate);
      capPosition(this.actor.position);this.actor.rotation.y=rotationY??player.rotation.y+Math.PI;
      this.world.terrain?.place(this.actor.position);
        this.active=activate;this.fogVisible=true;this.lastHit=null;this.groundHeight=.075;this.lastSerial=null;this.lastRoot=null;this.defenseFeedbackKey=null;this.knockVelocity.setAll(0);this.knockTurn=null;
      this.routeState={};this.dodgeContactClearance=false;
      this.animator.transition(this.brain.state,{clipTime:0,actionId:this.brain.serial});this.animator.update(.2);
    }catch(error){this.active=false;this.actor?.setEnabled(false);throw error;}
    finally{this.loading=false;this.onChange(this);}
  }
  hide(){if(this.impactFlight)this.world.heavyImpacts.cancel(this);this.lastLaunchAction=null;this.externalHold=0;this.bearLocomotion?.reset();this.bearCombatContact?.reset();this.grab.reset();if(this.ownsCombat){this.potions.cancel();this.playerReaction.reset();}this.active=false;this.bossReaction.reset();this.knockTurn=null;if(!this.retainAnimatorForPool)this.animator?.dispose();else this.animator?.pruneInactiveBindings?.(2);this.actor?.setEnabled(false);this.setSkeletonSceneActive(false);this.setShadowCasting(false);if(this.ring)this.ring.isVisible=false;this.v03LockedCharge=null;if(this.v03TelegraphZone)this.v03TelegraphZone.active=false;this.pendingEvents=[];this.gate.reset();this.onChange(this);}
  setSkeletonSceneActive(on){
    const scene=this.world?.scene;if(!scene||scene.isDisposed)return;
    const skels=this.asset?.skeletons;if(!skels?.length)return;
    const detached=this._detachedSkeletons??=new Set();
    if(on||!skelCleanOn()){
      if(!detached.size)return;
      for(const sk of detached){if(!sk.isDisposed?.()&&!scene.skeletons.includes(sk))scene.skeletons.push(sk);skelCleanStats.detachedFoeSkels=Math.max(0,skelCleanStats.detachedFoeSkels-1);}
      detached.clear();
      return;
    }
    for(const sk of skels){
      if(detached.has(sk)||sk.isDisposed?.())continue;
      const idx=scene.skeletons.indexOf(sk);
      if(idx>=0){scene.skeletons.splice(idx,1);detached.add(sk);skelCleanStats.detachedFoeSkels++;}
    }
  }
  setShadowCasting(enabled){
    enabled=enabled&&this.renderVisible!==false&&!(this.death.started&&this.death.opacity<1);
    // Retain pooled geometry for a warm return, but do not keep retired phases
    // in the shadow renderer's readiness/caster traversal.
    for(const mesh of this.asset?.meshes??[]){
      if(!mesh.getTotalVertices?.()||isRuntimeOutline(mesh))continue;
      if(enabled)this.world.shadows.addShadowCaster(mesh,false);
      else this.world.shadows.removeShadowCaster?.(mesh,false);
    }
  }
  resetBattle(){
    this.hide();this.playerHp=this.playerMaxHp;this.playerInvulnerable=0;this.potions.reset();
    this.pendingEvents=[];this.knockVelocity.setAll(0);this.lastHit=null;this.hitCount=0;this.heavyCount=0;
    this.onChange(this);
  }
  get playerAlive(){return !this.active||this.playerHp>0;}
  get corpseGone(){return this.death.finished;}
  get hasAuthoredLamentDeath(){return this.kind==='elena'&&this.phase===2&&this.config?.animations?.dead==='Chimera_Death_Lament_5p2s';}
  updateRenderRange(camera){
    if(!this.active||this.corpseGone)return;
    // Posed skinned bounds intentionally bypass normal frustum tests. Explicit
    // range rejection skips their draws/shadows while AI and contacts continue.
    const visible=withinRenderRange(camera,this.actor.position,this.renderRangePadding??3);
    if(visible===this.renderVisible)return;
    this.renderVisible=visible;
    for(const mesh of this.asset.meshes)if(mesh.getTotalVertices())mesh.isVisible=visible;
    // Distance rejection already hides this actor in every pass. Retire that
    // membership too, without tying visible offscreen shadows to camera culling.
    this.setShadowCasting(visible);
    this.setSkeletonSceneActive(visible);
    if(!visible)this.animator?.pruneInactiveBindings?.(1);
  }
  updateDeath(dt){
    if(this.corpseGone)return;
    if(this.death.advance(dt)){
      this.grab.reset();this.gate.reset();
      this.world?.noteCombatDefeat?.(this,false);
      this.onDefeat({kind:this.kind,position:this.actor.position.clone(),...(this.phase?{phase:this.phase}:{})});
      this.world?.noteCombatDefeat?.(this,true);
      this.world?.lookClear?.(this.actor.position.x,this.actor.position.z,this.kind==='bear'||this.kind==='elena'?1.9:1.25,this.death.duration,8);   // 0.4: what lies in the new meadow is not grown through (v03/look/ground-clear.js)
      if(this.death.holdPose){this.pendingEvents=[];this.bossReaction.reset();this.knockVelocity.setAll(0);}
    }
    // Visibility is per mesh, so living enemies sharing this material do not fade.
    // During the witch's 5.2 s death animation and hold the opacity is exactly
    // one: avoid repeated SDK property writes and calculate the eased fade once.
    const opacity=this.death.opacity;
    for(let i=0;i<this.deathVisibility.length;i++){const pair=this.deathVisibility[i],mesh=pair[0],next=pair[1]*opacity;if(mesh.visibility!==next)mesh.visibility=next;}
    if(opacity<1&&!this.deathShadowsRemoved){
      // Request the opt-in probe before the first transparent draw. It neither
      // modifies the fade nor delays the animation when diagnostics are off.
      try{this.world.requestDeathDiagnostic?.('enemy-fade');}catch{/* Diagnostics never alter death timing. */}
      for(const [mesh] of this.deathVisibility){this.world.shadows.removeShadowCaster?.(mesh,false);wearEnemyFadeInk(mesh,true);}
      this.lighter?.entire(true);
      this.deathShadowsRemoved=true;
    }
    if(this.corpseGone){
      this.actor.setEnabled(false);this.setSkeletonSceneActive(false);this.ring.isVisible=false;this.pendingEvents=[];if(!this.retainAnimatorForPool)this.animator.dispose();else this.animator?.pruneInactiveBindings?.(2);this.onChange(this);
    }
  }
  createBrain(durations){return new BossBrain(durations,Math.random,{distanceScale:this.kind==='bear'&&this.bearSize?1:this.bearSize?.sizeScale??1});}
  createAnimator(){return new CharacterAnimator(this.asset.animationGroups,this.config.animations,{bindingCacheSize:['bear','goblin'].includes(this.kind)?2:0});}
  async prepareAssetAsync(){}
  async finishPaint(){}
  prepareAsset(){}
  async prepareAuxiliary(){}
  // Actor movement may need a larger environment envelope than its combat body.
  // Player sight, weapon contact and dodge collisions still use world navigation.
  get movementNavigation(){return this.world.navigation;}
  // One plan per encounter, rewritten each call: update() reads it at once; wolf, elena and monster-territory return it unchanged.
  movementPlan(player){const reach=this.kind==='bear'&&this.bearSize?bearApproachDistances(this.bearSize,playerDimensions(player).moveRadius):null,plan=this.bossPlan??={target:null,stopDistance:0};plan.target=player.position;plan.stopDistance=reach?(this.brain.mode==='approach'?reach.grab:reach.normal):this.stopDistance;return plan;}
  contactSeparation(){const dimensions=playerDimensions(this.player);return this.dodgeContactClearance?dodgeSeparation(this,dimensions):this.radius+(this.kind==='bear'&&this.bearSize?dimensions.moveRadius:dimensions.standingClearance);}
  motionSpec(name){return BOSS_BY_NAME[name];}
  attackRange(spec){return bossAttackRange(spec)*(this.bearSize?.attackRangeScale??1);}
  attackDamage(event){
    if(this.world?.gameplayV03===true&&this.kind==='bear'){
      const v03=V03_BEAR_DAMAGE[event?.name];
      if(v03!=null)return Math.min(V03_BEAR_MAX_DAMAGE,v03);
    }
    const base=BOSS_DAMAGE[event.name];return this.damageScale&&base?Math.round(base*this.damageScale):base;
  }
  isHeavyAttack(event){return BOSS_HEAVY_ATTACKS.has(event.name);}
  attackContactPoints(aim){return ['RightHand','LeftHand','RightFoot','LeftFoot'].map(n=>this.nodes[`mixamorig:${n}`].getAbsolutePosition()).sort((a,b)=>Vector3.DistanceSquared(a,aim)-Vector3.DistanceSquared(b,aim));}
  attackBodyContact(event){return this.kind==='bear'&&this.bearSize?this.bearCombatContact?.contact(event,this.player)===true:true;}
  applyMotionRoot(root){
    if(this.kind==='bear'&&this.bearSize&&this.brain.mode==='evade'&&this.brain.state==='Backflip'){if(this.motionRootTravel!==false)this.bearLocomotion?.backflip();return;}
    const holdBearWindup=this.world.gameplayV03&&this.kind==='bear'&&this.brain.mode==='attack'&&!this.brain.impacted&&this.v03TelegraphZone?.active&&this.v03TelegraphZone.shape!==SHAPE_RECT;
    if(!holdBearWindup&&this.motionRootTravel!==false&&this.lastSerial===this.brain.serial&&this.lastRoot&&(this.brain.mode==='attack'||this.brain.mode==='evade')&&!this.brain.stagger){
      const x=(root[0]-this.lastRoot[0])*this.config.scale,z=(root[2]-this.lastRoot[2])*this.config.scale,yaw=this.actor.rotation.y;
      this.actor.position.x+=x*Math.cos(yaw)+z*Math.sin(yaw);this.actor.position.z+=z*Math.cos(yaw)-x*Math.sin(yaw);
    }
  }
  hurtCapsules(){
    return sampleBoneCapsules(this.nodes,BOSS_HURT_PAIRS,this.config.scale,this.bossHurtState??={});
  }
  damageNumberPosition(){
    // Anchor to the posed torso, not the head at the end of a fall/spin. The
    // same enemy owns the short-lived label through knockback and recovery.
    const hips=this.nodes['mixamorig:Hips'].getAbsolutePosition(),chest=this.nodes['mixamorig:Spine2']?.getAbsolutePosition()??hips;
    this.damageAnchor.copyFrom(hips).addInPlace(chest).scaleInPlace(.5);
    this.damageAnchor.y=Math.max(hips.y,chest.y)+.45*(this.sizeScale??1);
    return this.damageAnchor;
  }
  // 0.3 hit numbers (U53): over the upper torso rather than well above it (large foes scale the gap).
  // Built on damageNumberPosition(), which each foe kind fits to its own skeleton: reading the
  // mixamorig bones here threw for a chapter goblin (Hips/Chest/Head) and froze the game on the
  // first hit (Astra 0022, public 3ec232dd). Same height as before for mixamorig foes.
  damageNumberNear(){
    this.nearAnchor??=new Vector3();this.nearAnchor.copyFrom(this.damageNumberPosition());
    this.nearAnchor.y-=.30*(this.sizeScale??1);
    return this.nearAnchor;
  }
  skillHurtCapsule(){
    if(this.kind==='goblin'||this.brain.mode!=='attack')return null;
    // Spell/airborne poses keep a compact, reachable body core. This is a real
    // contact volume: weapon window, sweep, line of sight and dedup still apply.
    const p=this.actor.position,r=Math.min(.48,this.radius),h=Math.min(1.55,(this.sizeScale??1)*1.2);
    const volume=this.skillHurtVolume??={points:[[0,0,0],[0,0,0]],radius:r};
    volume.points[0][0]=volume.points[1][0]=p.x;volume.points[0][2]=volume.points[1][2]=p.z;
    volume.points[0][1]=p.y+r;volume.points[1][1]=p.y+h;volume.radius=r;return volume;
  }
  // External hold: one hook every encounter kind honours (0.3's Chain of Light binds and pulls with
  // it, v03/light-chain.js; nothing sets it in 0.2). While held the foe stays where the holder puts
  // it, its brain waits in its own stagger (each brain leaves that by itself when the hold ends),
  // its attack in progress is cancelled the way a shield block cancels it (brain.parry), and it
  // deals no damage. The hold counts itself down (BossBattle.update) and ends on hide().
  holdExternally(seconds){
    if(!this.active||this.corpseGone||!(this.brain?.hp>0)||!(seconds>0)||this.grab?.active||!this.actor)return false;
    if(!(this.externalHold>0)){
      if(this.impactFlight){this.world.heavyImpacts.cancel(this);this.v14Air?.reset();}
      this.brain.parry?.();
      this.knockVelocity?.setAll(0);this.knockTurn=null;this.pendingEvents=[];
      (this.externalAnchor??=new Vector3()).copyFrom(this.actor.position);
    }
    this.externalHold=Math.max(this.externalHold||0,seconds);this.keepBrainHeld();
    return true;
  }
  get externallyHeld(){return this.externalHold>0;}
  keepBrainHeld(){
    const b=this.brain;if(!b||!(b.hp>0)||b.mode==='down'||b.mode==='recover'||b.mode==='dead')return;
    if(!(b.stagger>=this.externalHold))b.stagger=this.externalHold;
  }
  stepExternalHold(dt){
    if(!(this.externalHold>0))return;
    if(!this.active||this.corpseGone||!(this.brain?.hp>0)){this.releaseExternalHold();return;}
    this.externalHold=Math.max(0,this.externalHold-(dt>0?dt:0));
    if(this.externalHold>0)this.keepBrainHeld();
  }
  // Ends now. Whatever stagger the brain has left (at most one frame after a natural end) runs out on its own.
  releaseExternalHold(){this.externalHold=0;}
  // After the foe's own update: back where the holder keeps it.
  pinExternalHold(){
    if(!(this.externalHold>0)||!this.externalAnchor||!this.actor)return;
    const p=this.actor.position;p.x=this.externalAnchor.x;p.z=this.externalAnchor.z;this.world.terrain?.place(p);
  }
  // The holder moves the foe toward (x,z) through the map's navigation: never into a tree, rock or
  // wall. Returns the distance it moved.
  moveExternally(x,z){
    if(!(this.externalHold>0)||!this.externalAnchor||!this.actor)return 0;
    const from=this.externalAnchor,to=this.externalTarget??=new Vector3(),fx=from.x,fz=from.z,navigation=this.movementNavigation??this.world.navigation;
    to.set(x,from.y,z);
    if(navigation){navigation.constrain(to,from,this.radius,enemyLimitAt(from));clampEnemyTravel(to,from);}else capPosition(to);
    from.x=to.x;from.z=to.z;this.world.terrain?.place(from);
    this.actor.position.copyFrom(from);
    return Math.hypot(from.x-fx,from.z-fz);
  }
  get playerHp(){return this.combat.hp;} set playerHp(value){this.combat.hp=value;}
  get playerMaxHp(){return this.combat.maxHp;} set playerMaxHp(value){this.combat.maxHp=value;}
  get playerInvulnerable(){return this.combat.invulnerable;} set playerInvulnerable(value){this.combat.invulnerable=value;}
  get playerReaction(){return this.combat.reaction;}
  get potions(){return this.combat.potions;}
  get playerNodes(){return this.combat.nodes;} set playerNodes(value){this.combat.nodes=value;}
  get dialoguePaused(){const s=this.world?.v03?.story;return this.world?.gameplayV03===true&&(s?.dialogueOpen===true||s?.caveDungeon?.modalOpen===true);}
  get canUsePotion(){return this.active&&!this.loading&&!this.grab.active&&!this.combat.grabOwner&&this.potions.canUse(this.playerHp,this.playerMaxHp);}
  usePotion(){
    if(!this.canUsePotion)return false;
    this.potions.use(this.playerHp,this.playerMaxHp);this.lastHit='물약 사용 · 1초마다 40씩 4회 회복';this.onChange(this);return true;
  }
  update(dt,player){
    if(!this.active||this.corpseGone)return;
    this.bearCombatContact?.restore();
    if(this.brain.hp<=0){this.updateDeath(dt);if(this.corpseGone)return;}
    this.dt=dt;this.player=player;
    if(this.payPose===undefined)this.calm=this.atPeace!==undefined&&foesOn()&&this.atPeace(); // a wolf has found it out already (wolf-v02-encounter.js)
    // Per-encounter scratch (beforeMove, direction, travel, motion options, root samples): read only within this frame's calls.
    const beforeMove=(this.updateFrom??=new Vector3()).copyFrom(this.actor.position),navigation=this.movementNavigation;
    if(this.ownsCombat)this.combat.update(dt,player,this.onDamage);
    const direction=player.position.subtractToRef(this.actor.position,this.updateDirection??=new Vector3());direction.y=0;const distance=direction.length();
    // Whoever is at peace does not ask whether the way to the player is free (calm-foes.js).
    const blocked=this.calm!==true&&this.world.navigation&&(this.motionRootTravel!==false||this.brain.mode!=='attack')&&!this.world.navigation.segmentClear(this.actor.position,player.position,0,true);
    const dialoguePaused=this.dialoguePaused;
    const available=!dialoguePaused&&(!this.combat.grabOwner||this.combat.grabOwner===this);
    const bearReach=this.kind==='bear'&&this.bearSize?bearApproachDistances(this.bearSize,playerDimensions(player).moveRadius):null;
    // Adapt the unchanged native AI gates to the current bear + real player
    // capsules; the previous 4.5m metre offsets cannot survive a size change.
    const brainDistance=bearReach?distance+(this.brain.mode==='approach'?1.9-bearReach.grabTrigger:2.65-bearReach.normalTrigger):distance;
    // 0.3 attack tells (v03/attack-tells.js): a quick attack's wind-up is stretched to a readable floor.
    const brainDt=this.world.edition==='moonforest-0.4'?tellBrainDt(this,dt):dt;
    // 0.3: one attacker at a time (2026-12-08, user: two or more foes struck at once). The turn belongs
    // to the foe whose attack is under way; the others wait. A brain that can hold a step outside its
    // reach (permit, the chapter foes) keeps closing in to that ring; the others stop advancing.
    // Whoever has turned to a villager waits for a turn of that villager's own (player.attackTurn), never for the player's.
    const turn=this.world.gameplayV03&&this.kind!=='elena'?(player.attackTurn??(this.world.attackTurn??={holder:null})):null,holder=turn?.holder;
    const holderWindup=!!(holder?.brain?.chargeWindup?.pending||holder?.brain?.boarPreparation);
    const holderTooFar=!!(holder?.actor?.position&&player?.position&&Vector3.DistanceSquared(holder.actor.position,player.position)>324);
    const turnFree=!dialoguePaused&&(!turn||!holder||holder===this||!holder.active||holder.corpseGone||!(holder.brain?.hp>0)||holderTooFar||(holder.brain.mode!=='attack'&&!holderWindup));
    if(turn&&((dialoguePaused&&holder===this)||(turnFree&&holder&&holder!==this)))turn.holder=null;
    if(turn){
      if('permit' in this.brain)this.brain.permit=turnFree;
      else if(this.brain.actions)this.brain.attackPermit=turnFree;
    }
    const ownWindup=!!(this.brain.chargeWindup?.pending||this.brain.boarPreparation);
    const gated=turn&&!('permit' in this.brain)&&!this.brain.actions&&!turnFree&&this.brain.mode!=='attack'&&!ownWindup;
    const result=this.brain.update(brainDt,blocked?Math.max(3.8,distance):brainDistance,this.playerAlive&&available&&!gated&&(!this.grab.active||this.grab.holding));this.pendingEvents=result.events;
    if(dialoguePaused){this.pendingEvents.length=0;this.v02Telegraph?.reset?.();this.v02Ram?.reset?.();this.v02RamPhase=null;}
    if(turn&&turnFree&&(this.brain.mode==='attack'||this.brain.chargeWindup?.pending||this.brain.boarPreparation))turn.holder=this;
    // Travel keeps pace with the slowed clock, so a stretched lunge reaches as far as the authored one.
    if(brainDt<dt&&result.speed>0)result.speed*=brainDt/dt;
    const motion=this.movementPlan(player,result,distance),target=motion.target;
    const canTravel=result.speed>0&&this.brain.hp>0&&!(isDowned(this.brain.mode)||this.brain.mode==='dead')&&!this.combat.grabOwner;
    const waypoint=canTravel&&!motion.direct?navigation?.steer(this.actor.position,target,this.radius,this.routeState??={},dt):null;
    const travel=(this.travelVector??=new Vector3()).set((waypoint??target).x-this.actor.position.x,0,(waypoint??target).z-this.actor.position.z);
    const travelDistance=Math.hypot(target.x-this.actor.position.x,target.z-this.actor.position.z);
    if(this.brain.mode==='evade')this.showDefense('evade');
    const prepLocked=this.world.gameplayV03&&!!(this.brain.chargeWindup?.pending||this.brain.boarPreparation)&&this.lastSerial===this.brain.serial;
    if(!this.knockTurn&&!prepLocked&&(this.brain.mode==='idle'||isMoving(this.brain.mode)||this.lastSerial!==this.brain.serial)){
      if(!this.grab.active&&!isDowned(this.brain.mode)&&!(this.brain.hp<=0&&this.death.holdPose)&&distance>.01){const facing=isMoving(this.brain.mode)?travel:direction;this.actor.rotation.y=Math.atan2(facing.x,facing.z);}
    }
    if(this.knockTurn){
      const turn=this.knockTurn;turn.elapsed=Math.min(.15,turn.elapsed+Math.max(0,dt));
      const t=turn.elapsed/.15;this.actor.rotation.y=turn.start+turn.delta*t*t*(3-2*t);
      if(t>=1)this.knockTurn=null;
    }
    const holdBearWalk=this.world.gameplayV03&&this.kind==='bear'&&this.brain.mode==='attack'&&!this.brain.impacted&&this.v03TelegraphZone?.active&&this.v03TelegraphZone.shape!==SHAPE_RECT;
    if(!holdBearWalk&&!this.impactFlight&&result.speed&&travelDistance>motion.stopDistance&&travel.lengthSquared()>.0001)this.actor.position.addInPlace(travel.normalize().scaleInPlace(Math.min(result.speed*dt,travelDistance-motion.stopDistance)));
    if(!this._ambientLogicalOnly){
      // Every transition() destructures its options (wolf-v02 spreads them): none keeps this object.
      const options=this.motionOptions??={clipTime:0,castVariant:undefined,actionId:null,staggerRemaining:0,loop:false,blendDuration:.16};
      let animTime=this.brain.time;
      if(this.kind==='elena'&&this.phase===2&&this.brain.mode==='attack'&&(this.brain.spell?.shots??1)>1){
        const dur=this.brain.durations?.[this.brain.state]||3;
        if(animTime>dur-.15){const span=.8;animTime=1.1+((animTime-(dur-.15))%span);}
      }
      options.clipTime=animTime;options.castVariant=this.brain.spell?.motion;options.actionId=this.brain.serial;options.staggerRemaining=this.brain.stagger;options.loop=isMoving(this.brain.mode);options.blendDuration=isDowned(this.brain.mode)?.10:.16;
      // Elena of 0.4 (v03/elena-motion.js): another clip or another moment of it may stand for the brain's own.
      this.playPose(this.acting?this.acting.show(options):this.brain.state,options,this._ambientWake?Math.max(dt,.2):dt);
    }
    // Two buffers: lastRoot (read by applyMotionRoot) is never the one written.
    const root=rootSample(this.config,this.brain.state,this.brain.time,this.lastRoot===this.rootSampleA?(this.rootSampleB??=[]):(this.rootSampleA??=[]));
    if(!this.impactFlight||this.impactFlight.native)this.applyMotionRoot(root);
    if(this.impactFlight)this.world.heavyImpacts.update(this,dt);
    this.lastRoot=root;this.lastSerial=this.brain.serial;
    // Shield pushes and large enemies can be staggered without entering the
    // down state. Apply their bounded recoil through the same navigation guard.
    if(this.knockVelocity.lengthSquared()>1e-6){const k=this.knockVelocity;this.actor.position.addInPlaceFromFloats(k.x*dt,k.y*dt,k.z*dt);}
    this.bossReaction.update(dt,this.actor);
    this.knockVelocity.scaleInPlace(Math.exp(-6*dt));
    if(navigation){navigation.constrain(this.actor.position,beforeMove,this.radius,enemyLimitAt(beforeMove),this.impactFlight?.over);clampEnemyTravel(this.actor.position,beforeMove);}else capPosition(this.actor.position);
    this.world.terrain?.place(this.actor.position);
    if(this.kind==='bear'&&this.bearSize)this.bearLocomotion?.synchronize(beforeMove);
    // Only the battle-owned update may certify this exact post-collision pose.
    // Subclasses can still move after super.update; the battle checks the
    // complete snapshot again after every encounter and separation have run.
    if(this._battleUpdateToken){
      const p=this.actor.position,proof=this._reconciledMotion??={};
      proof.token=this._battleUpdateToken;proof.generation=this._battleUpdateToken.generation;proof.actor=this.actor;proof.scene=this.world.scene;proof.mapId=this.world.mapId;proof.navigation=navigation;proof.obstacles=navigation?.obstacles;proof.cells=navigation?.cells;proof.terrain=this.world.terrain;proof.heights=this.world.terrain?.heights;proof.size=this.world.terrain?.size;proof.subdivisions=this.world.terrain?.subdivisions;proof.radius=this.radius;proof.x=p.x;proof.y=p.y;proof.z=p.z;
    }
    const spec=this.motionSpec(this.brain.state);
    // 0.3 and 0.4 show the way of the blow instead (v03/foresight-fx.js); the old circle doubled it.
    this.ring.isVisible=!dialoguePaused&&!this.world.gameplayV03&&this.kind!=='elena'&&this.brain.mode==='attack'&&!this.brain.impacted&&!this.brain.stagger;
    this.warningRing.update(this.actor.position,this.attackRange(spec)+playerHurtBonus(this.player));
    if(this.world.gameplayV03){
      if(this.ring)this.ring.isVisible=false;
      syncFoeTelegraphZone(this);
      if(dialoguePaused&&this.v03TelegraphZone)this.v03TelegraphZone.active=false;
    }
    this._syncHitFlash();
    this.onChange(this);
  }
  _syncHitFlash(){
    if(this.world?.v03?.titleFight){
      if(this.brain)this.brain.flash=0;
      this._flashTint=null;
      applyHitFlash(this.asset?.meshes,0);
      this.syncLighterFlash();
      return;
    }
    if(this.brain&&!(this.brain.flash>0))this._flashTint=null;
    applyHitFlash(this.asset?.meshes,this.brain?.flash??0,this.brain?.flashDuration||.45,this._flashTint);
    this.syncLighterFlash();
  }
  syncLighterFlash(){
    const flashing=!!(this.brain&&this.brain.flash>0);
    if(flashing!==this._lighterNear){this._lighterNear=flashing;this.lighter?.near(flashing);}
  }
  triggerFlash(duration=.45,{parry=false}={}){
    if(!this.brain)return;
    if(this.world?.v03?.titleFight){this._syncHitFlash();return;}
    this.brain.flash=Math.max(0,duration);
    if(duration>0)this.brain.flashDuration=duration;
    this._flashTint=duration>0&&parry&&this.world?.gameplayV03?PARRY_FLASH_TINT:null;
    this._syncHitFlash();
  }
  tickFlash(dt){
    if(!this.brain||!(this.brain.flash>0))return;
    this.brain.flash=Math.max(0,this.brain.flash-dt);
    if(this.brain.flash<=0)this._flashTint=null;
    this._syncHitFlash();
  }
  alignPose(){
    // Keep source skeletal animation untouched. Separate planar root travel from the
    // encounter's position so clip transitions/loop boundaries never teleport the boss.
    // Refresh the imported hip branch in parent order instead of forcing its
    // external actor/carrier again at each ancestor.
    this.carrier.position.setAll(0);this.actor.computeWorldMatrix(true);
    this.carrier.markAsDirty();this.carrier.computeWorldMatrix();
    const hip=this.nodes['mixamorig:Hips'];refreshPoseBranch(hip,this.carrier);
    // invertToRef reads every source element before writing: the same values as clone().invert().
    const relative=Vector3.TransformCoordinatesToRef(hip.getAbsolutePosition(),this.actor.getWorldMatrix().invertToRef(this.alignInverse??=new Matrix()),this.alignRelative??=new Vector3());
    const shown=this.storyHold?null:this.acting?.state,clip=clipNamed(this.config.catalog,shown??this.brain.state),ground=clip.groundTrack,clock=shown?this.acting.time:this.brain.time;
    const sampleTime=isMoving(this.brain.mode)&&clip.duration>0?clock%clip.duration:clock;
    const f=Math.min((ground?.length||1)-1,sampleTime*(clip.fps??30)),i=Math.floor(f);
    const level=ground?ground[i]+(ground[Math.min(i+1,ground.length-1)]-ground[i])*(f-i):.075;
    // dt is set by update(); a story hold or a pose pass can align a fresh actor before its first update
    // (2026-11-23: a goblin summoned into the wagon lesson got NaN height and vanished).
    const settle=this.dt>0?1-Math.exp(-18*this.dt):0;
    this.groundHeight=level>this.groundHeight?level:this.groundHeight+(level-this.groundHeight)*settle;
    const pinned=1-(this.acting?.hips?.()??0);
    this.carrier.position.set(-relative.x*pinned,this.groundHeight,-relative.z*pinned);this.carrier.computeWorldMatrix(true);
  }
  prepareContactPose(player,result){
    this.player=player;
    this.bearCombatContact?.restore();
    const poseCurrent=this.alignPose()===true;
    // Refresh once after both root corrections, before contacts consume the pose.
    // contactPoseDirection is this encounter's own vector, read by poseAndContacts in the same call.
    const d=player.position.subtractToRef(this.actor.position,this.contactDirection??=new Vector3());d.y=0;const distance=d.length();
    // Retain the narrower clearance until this pair has separated naturally.
    // Otherwise the first upright frame would push the enemy out of the gap
    // the player just rolled through.
    if(result.state==='dodge'||result.rollFrom!=null)this.dodgeContactClearance=true;
    else if(distance>=this.radius+playerDimensions(player).standingClearance)this.dodgeContactClearance=false;
    const separation=this.contactSeparation();
    let separated=false;
    if(result.state!=='dodge'&&result.rollFrom==null&&!this.grab.active&&distance<separation&&distance>.001&&isEnemySolid(this)){const previous=(this.contactFrom??=new Vector3()).copyFrom(this.actor.position),push=(separation-distance)/distance;this.actor.position.subtractFromFloatsToRef(d.x*push,d.y*push,d.z*push,this.actor.position);this.movementNavigation?.constrain(this.actor.position,previous,this.radius,enemyLimitAt(previous));clampEnemyTravel(this.actor.position,previous);this.world.terrain?.place(this.actor.position);this.actor.computeWorldMatrix();separated=true;}
    // Wolf alignment already refreshes its imported root and every edited
    // support/attention branch. Repeat only when separation moved that pose.
    // Other aligners retain the existing full refresh unless they certify it.
    if(!poseCurrent||separated){
      this.poseNodes??=orderPoseNodes(Object.values(this.nodes));
      if(this.animator?.ensurePoseCurrent)this.animator.ensurePoseCurrent();else if(foesOn())markPose(this.poseNodes);else refreshPoseMatrices(this.poseNodes);
    }
    this.contactPoseDirection=d;return distance;
  }
  // The clip at its present moment. A wolf at peace may leave the joints as they are until somebody asks (calm-foes.js).
  playPose(state,options,dt){
    const animator=this.animator,later=this.calm===true&&this.payPose!==undefined&&this.atPeace();
    if(later)animator.later=true;
    animator.transition(state,options);animator.update(dt);
    if(later){animator.later=false;if(animator.late)this.owePose();}
  }
  // At peace and out of everybody's reach: nothing can be touched, pushed or struck. What the pass leaves behind for later is left as ever.
  passBy(player,result,sample){
    calmFoes.passed++;this.player=player;this.playerMeleePoseReady=false;
    const d=player.position.subtractToRef(this.actor.position,this.contactDirection??=new Vector3());d.y=0;
    if(result.state==='dodge'||result.rollFrom!=null)this.dodgeContactClearance=true;
    else if(d.length()>=this.radius+playerDimensions(player).standingClearance)this.dodgeContactClearance=false;
    const gate=this.gate;
    if(sample&&canStrike(this)&&this.playerAlive){if(gate.actionId!==sample.actionId){gate.reset();gate.actionId=sample.actionId;}const contacts=sample.contacts;gate.previous=(contacts?.length?contacts[contacts.length-1].blade:undefined)??sample.blade??null;}
    else gate.previous=null;
    // Nobody can see it (ambient-monster-updates.js): the pose waits. Else it is laid once, here.
    if(this._unseen===true&&this.payPose!==undefined)this.owePose();
    else if(this.alignPose()!==true)markPose(this.poseNodes??=orderPoseNodes(Object.values(this.nodes)));
    return 0;
  }
  poseAndContacts(player,result,sample,shield){
    if(!this.active||this.corpseGone)return;
    if(this.calm===true&&foesOn()&&!this.pendingEvents.length&&!sample?.radialAttack&&this.atPeace()&&(player.position.x-this.actor.position.x)**2+(player.position.z-this.actor.position.z)**2>OUT_OF_REACH**2)return this.passBy(player,result,sample);
    // Its blow goes to the villager it has turned to, not to the player; the player's own blade still finds it below.
    if(this.prey&&this.pendingEvents.length){this.prey.struckBy(this,this.pendingEvents);this.pendingEvents.length=0;}
    let hitStop=0;
    const distance=this.prepareContactPose(player,result);
    if(this.kind==='bear'&&this.bearCombatContact){this.bearCombatContact.applyPose(player);this.bearCombatContact.sample();}
    const d=this.contactPoseDirection;
    // Whoever cannot be seen cannot be struck.
    if(sample&&!canStrike(this))sample=null;
    const needsSight=(sample&&this.playerAlive&&this.brain.hp>0)||this.pendingEvents.length>0;
    const clearSight=!needsSight||!this.world.navigation||this.world.navigation.segmentClear(player.position,this.actor.position,0,true);
    if(sample&&clearSight&&!this.grab.active&&this.playerAlive&&this.brain.hp>0){
      const area=sample.radialAttack;
      const capsules=area?null:this.hurtCapsules(),skillCore=area?null:this.skillHurtCapsule();
      let contactCapsules=capsules;
      if(skillCore){const list=this.skillContactCapsules??=[];for(let i=0;i<capsules.length;i++)list[i]=capsules[i];list[capsules.length]=skillCore;list.length=capsules.length+1;contactCapsules=list;}
      const grounded=isDowned(this.brain.mode);
      const areaTargetRadius=this.radius>.75?this.radius-.75:0;
      const areaContact=area&&sample.contacts.length>0?area.contains(this.actor.position,this.world.navigation,areaTargetRadius):undefined;
      // Downed/recovering bosses are always vulnerable within melee range, even
      // when an upright sword swing passes above the lying skeleton. The gate
      // still enforces strike windows, per-swing deduplication and burst timing.
      const rangeContact=grounded&&distance<=(this.bearSize?.groundHitRange??BOSS_GROUNDED_HIT_RANGE);
      let contacts;
      const judgmentBreak=this.world.v03?.playing&&result.state==='judgment'&&this.brain.defense==='block';
      if(this.brain.defense&&!judgmentBreak){
        // A contacting shield push breaks both block and evade states.
        // Other contacts still consume their swing without delayed damage.
        for(let i=0;i<this.gate.pending.length;i++)this.gate.pending[i]=undefined;
        this.gate.pending.length=0;
        const all=sample.contacts,len=all?all.length:1,breaking=this.breakingContacts??=[];
        let breakingCount=0;
        for(let i=0;i<len;i++){
          const contact=all?all[i]:sample;
          const win=contact.window!==undefined?contact.window:sample.window;
          if(win?.id==='shield-push'){breaking[breakingCount++]=contact;continue;}
          const blade=contact.blade!==undefined?contact.blade:sample.blade;
          const prev=contact.previous!==undefined?contact.previous:sample.previous;
          const lateral=contact.lateral!==undefined?contact.lateral:(sample.lateral??null);
          if(this.gate.checkContact(sample.actionId,win,blade,prev,sample.capsule,sample.radius,contactCapsules,sample.bladeRadius??0,false,areaContact,lateral)){
            if(this.showDefense(this.brain.defense,sample.actionId)&&this.brain.defense==='block'){
              this.combat.onBladeContact?.(sample.actionId);this.playerBlocked();
            }
          }
        }
        for(let i=breakingCount;i<breaking.length;i++)breaking[i]=undefined;
        breaking.length=breakingCount;
        contacts=breakingCount?this.gate.collect(sample,contactCapsules,rangeContact,areaContact,breaking):EMPTY_CONTACTS;
      }else contacts=this.gate.collect(sample,contactCapsules,rangeContact,areaContact);
      for(let hi=0;hi<contacts.hits.length;hi++){
        const contact=contacts.hits[hi];
        const hit={...contact,...rearDamage(contact.damage,player.position,this.actor.position,facingYaw(this.nodes,this.actor.rotation?.y||0)-(this.acting?.offset??0))};
        // A released shield push should trigger the same fall response as a
        // heavy strike without changing its damage, hit feedback or input.
        const shieldPush=hit.id==='shield-push';
        // 0.3 Ember Parry: the first sword strike after a just guard lands as a guaranteed critical riposte.
        let parryRiposte=false;
        if(!shieldPush&&!hit.critical&&this.combat.isParryRiposte?.()){
          hit.critical=true;hit.damage=Math.round(hit.damage*1.3);parryRiposte=true;
        }
        const breakGuard=judgmentBreak&&hit.id==='jump-cut'&&this.brain.defense==='block';
        if(breakGuard)hit.ignoreDefense=true;
        // Optional light-combo reaction (an edition sets combat.lightHit): normal
        // hits make smaller foes flinch and slide back a little.
        const blade=shieldPush?null:this.combat.blade??null,light=this.combat.lightHit,flinch=!blade&&!!light&&!hit.heavy&&!shieldPush&&!this.unshaken&&!light.skip?.includes(this.kind);
        const wasMourningArmored=this.kind==='elena'&&this.phase===2&&this.brain.chapterMagic&&!(this.brain.stagger>0)&&(this.brain.mode==='attack'||(this.brain.repositioning&&this.brain.moveKind==='charge'));
        const v03Heavy=Boolean(this.world?.gameplayV03===true&&hit.heavy&&!shieldPush);
        const bossRedPattern=!blade&&v03Heavy&&isBossSuperArmorHeavy(this);
        // Chapter 2 (party-blow.js): what a blow of the two does to a foe is their own rule.
        const hands=shieldPush||blade?null:this.combat.hands??null;
        const hitPayload=shieldPush
          ?{...hit,heavy:true,ignoreDefense:true}
          // 0.4: what a cut does goes by the guard it started from and by whether the foe stands open after a parry. A blow without a guard: the held one.
          :blade
            ?blade.take(this,hit,{roof:hit.roof??!!hit.heavy})
          :hands
            ?hands.take(this,hit,{heavy:!!hit.heavy,keep:bossRedPattern,fall:!!hit.heavy&&!hit.noKnockdown})
          :flinch
            ?{...hit,interruptsBoss:true}
            :bossRedPattern
              ?{...hit,keepPattern:true}
              :hit;
        if(!this.brain.hit(hitPayload))continue;
        const postureBroken=wasMourningArmored&&this.brain.hp>0&&this.brain.stagger>=1;
        if(breakGuard||postureBroken){
          const head=this.nodes['mixamorig:Head']??this.nodes.Head;
          const at=head?.getAbsolutePosition()??this.damageNumberPosition();
          this.onDamage(at.add(new Vector3(0,postureBroken?.35:.3,0)),'BREAK',postureBroken,'guard-break');
        }
        if(!shieldPush)this.combat.onBladeContact?.(sample.actionId);
        if(flinch&&this.brain.hp>0&&this.brain.mode!=='down'&&!this.brain.unflinching){const away=this.actor.position.subtract(player.position);away.y=0;if(away.lengthSquared()>1e-8){away.normalize();if(hands)hands.shove(this,away.x,away.z);else this.knockVelocity.copyFrom(away.scale(light.push));}}
        if(this.brain.hp>0&&!bossRedPattern)this.animator?.reactToHit?.();
        hitStop=Math.max(hitStop,contacts.hitStop);this.hitCount++;
        if(postureBroken){
          this.triggerFlash(.55,{parry:true});
          try{this.world?.v03?.onBossPostureBreak?.(this,{fromJustGuard:false});}catch(error){console.warn('[posture break]',error);}
        }else{
          this._flashTint=parryRiposte&&this.world?.gameplayV03?PARRY_FLASH_TINT:null;
          this._syncHitFlash();
        }
        const mourningPoise=!v03Heavy&&this.kind==='elena'&&this.phase===2&&this.brain.chapterMagic&&!this.brain.stagger&&this.brain.mode!=='down';
        if(blade){
          const away=this.actor.position.subtract(player.position);away.y=0;if(away.lengthSquared()<1e-8)away.set(Math.sin(player.rotation?.y??0),0,Math.cos(player.rotation?.y??0));away.normalize();
          if(hit.heavy)this.heavyCount++;if(!grounded)blade.shove(this,away.x,away.z);
          if(!grounded&&this.brain.mode==='down'){const target=Math.atan2(-away.x,-away.z),start=this.actor.rotation.y;this.knockTurn={start,delta:Math.atan2(Math.sin(target-start),Math.cos(target-start)),elapsed:0};}
          if(this.brain.hp>0&&(blade.verdict==='back'||blade.verdict==='fall'))this.animator?.reactToKnockback?.();
        }else if((hit.heavy||shieldPush)&&!mourningPoise){
          this.heavyCount++;const away=this.actor.position.subtract(player.position);away.y=0;
          if(away.lengthSquared()<1e-8)away.set(Math.sin(player.rotation?.y??0),0,Math.cos(player.rotation?.y??0));
          away.normalize();
          if(hands){if(!grounded)hands.shove(this,away.x,away.z,true);}
          else if(this.world.heavyImpacts){
            const impactOpts=v03Heavy?{forceHeavyPush:true,noLift:bossRedPattern||this.kind==='elena'||!!hit.noKnockdown}:null;
            if(!grounded)this.world.heavyImpacts.begin(this,away,sample.actionId,shieldPush,null,impactOpts);
          }else this.knockVelocity.copyFrom(away.scale(v03Heavy?11:8));
          // These authored knockdown clips fall toward local -Z; face the source
          // so the falling body and the already existing outward impulse agree.
          if(!grounded&&!bossRedPattern&&(this.brain.mode==='down'||(this.kind==='elena'&&this.phase===2&&this.brain.hp>0))){
            const target=Math.atan2(-away.x,-away.z),start=this.actor.rotation.y;
            this.knockTurn={start,delta:Math.atan2(Math.sin(target-start),Math.cos(target-start)),elapsed:0};
          }
          if(this.brain.hp>0&&!bossRedPattern)this.animator?.reactToKnockback?.();
        }else if(hit.heavy||shieldPush){
          this.heavyCount++;
        }
        this.lastHit=blade?({none:'검 명중 · 공격 유지',stagger:'폼탁 베기 · 경직',back:'패링 뒤 반격 · 넉백',fall:'패링 뒤 폼탁 · 넘어짐'})[blade.verdict]:grounded?'다운·기상 중 추가 타격':postureBroken?'방패 강타 · 마녀 자세 붕괴!':bossRedPattern?'강공격 명중 · 보스 넉백(패턴 유지)':mourningPoise?'강공격 명중 · 보스 기술 유지':hit.heavy?'강공격 명중 · 넉백':shieldPush?'방패 명중 · 넉백':this.brain.stagger?'검 명중 · 경직':'검 명중 · 보스 기술 유지';
        this.onDamage(this.damageNumberPosition(),hit.damage,hit.heavy,'enemy',hit.burstIndex,hit.critical,this);this.onChange(this);
      }
    }else this.gate.previous=null;
    for(const event of this.pendingEvents){
      if(this.grab.active||this.brain.stagger||this.brain.hp<=0||['down','recover'].includes(this.brain.mode))continue;
      if(event.disabled)continue;
      if(this.world?.gameplayV03===true&&this.world.v03?.onEnemySkillImpact){
        const vfxKey=`${this.brain.serial}:${event.pass??event.phaseId??event.kind??0}`;
        if(this._v03SkillVfxKey!==vfxKey){
          this._v03SkillVfxKey=vfxKey;
          this.world.v03.onEnemySkillImpact(this,event);
        }
      }
      // 0.3: ground telegraph (cone/rect/circle) is the single source of truth for melee/charge hit detection.
      // Standing inside the shown cone/circle/lane hits reliably (with normal guard/dodge); outside never hits.
      const v03Zone=this.world.gameplayV03&&this.kind!=='elena'&&event.kind!=='grab'&&!event.capture&&this.v02RamPhase?.config.kind!=='maul'&&this.v03TelegraphZone?.active?this.v03TelegraphZone:null;
      if(v03Zone){
        if(clearSight&&pointInTelegraph(v03Zone,player.position.x,player.position.z,.08)){
          const aim=player.position.add(new Vector3(0,playerDimensions(player).bodyAimHeight,0));
          const limbs=this.attackContactPoints(aim);
          let bodyContact=true;
          if(this.v02RamPhase?.config.kind==='ram'){
            const reach=(this.radius??.7)+playerHurtRadius(player)+.65;
            const nearRam=Math.hypot(player.position.x-this.actor.position.x,player.position.z-this.actor.position.z)<=reach;
            bodyContact=this.attackBodyContact(event,aim,limbs)||nearRam;
            if(!bodyContact)continue;
          }
          const originAim=this.actor.position.add(new Vector3(0,Math.min(1.1,playerDimensions(player).bodyAimHeight),0));
          const shieldContact=(this.kind==='bear'&&this.bearSize?this.bearCombatContact.shieldContact(event,shield):false)||shieldIntercepts(limbs[0],aim,shield)||shieldIntercepts(originAim,aim,shield);
          this.receiveBossHit({event,damage:this.attackDamage(event),grab:false,heavy:this.isHeavyAttack(event),bodyContact,shieldContact,action:result});
        }
        continue;
      }
      if(clearSight&&distance<=this.attackRange(event)+playerHurtBonus(player)){
        const facing=distance<.01?1:(d.x*Math.sin(this.actor.rotation.y)+d.z*Math.cos(this.actor.rotation.y))/distance;
        if(this.bearCombatContact||event.kind==='spin'||event.kind==='grab'||facing>.2){
          const aim=player.position.add(new Vector3(0,playerDimensions(player).bodyAimHeight,0));
          const limbs=this.attackContactPoints(aim);
          const bodyContact=this.attackBodyContact(event,aim,limbs),shieldContact=this.kind==='bear'&&this.bearSize?this.bearCombatContact.shieldContact(event,shield):shieldIntercepts(limbs[0],aim,shield);
          this.receiveBossHit({event,damage:this.attackDamage(event),grab:event.kind==='grab',heavy:this.isHeavyAttack(event),bodyContact,shieldContact,action:result});
        }
      }
    }
    // An empty array of this encounter's own; a fresh one if anything pushed into it (wolf-v02 does).
    this.pendingEvents=this.noPendingEvents?.length===0?this.noPendingEvents:(this.noPendingEvents=[]);
    const beforeGrab=(this.grabFrom??=new Vector3()).copyFrom(player.position),grab=this.grabContext??={boss:null,nodes:null,serial:null,state:null,clipTime:0,duration:0,interrupted:false};
    // Every grab update (boss, wolf, wolf-v02) destructures it; it holds only this encounter's own nodes.
    grab.boss=this.actor;grab.nodes=this.nodes;grab.serial=this.brain.serial;grab.state=this.brain.state;grab.clipTime=this.brain.time;
    grab.duration=this.brain.durations[this.brain.state];grab.interrupted=this.brain.stagger>0||this.brain.hp<=0;
    this.grab.update(this.dt,grab);
    const movedPlayer=!player.position.equals(beforeGrab);
    if(movedPlayer)this.world.navigation?.constrain(player.position,beforeGrab,playerDimensions(player).moveRadius,ARENA_RADIUS);
    // 0.3 opening: the warrior lies in the wagon bed, off the ground (story holdsPlayer).
    if((!this._batchedPlayerAnchor||movedPlayer)&&!this.combat.grabOwner&&!this.world.v03?.holdsPlayer){
      if(!this.world.playerJumpSurfaces?.anchor(this.world,player.position))this.world.terrain?.place(player.position);
      player.computeWorldMatrix(true);
    }
    return hitStop;
  }
  showDefense(kind,actionId){
    const key=kind==='evade'?`evade:${this.brain.serial}`:`block:${this.brain.serial}:${actionId}`;
    if(this.defenseFeedbackKey===key)return false;
    this.defenseFeedbackKey=key;this.lastHit=kind==='evade'?'보스 회피':'보스 BLOCK';
    const head=this.nodes['mixamorig:Head']??this.nodes.Head;
    this.onDamage(head?.getAbsolutePosition()??this.damageNumberPosition(),kind==='evade'?'Dodge':'BLOCK',false,kind);
    this.onChange(this);
    return true;
  }
  playerBlocked(){
    this.gate.pending=[];
    this.playerReaction.start(this.player.position.subtract(this.actor.position),{flashDuration:this.world?.v03?.titleFight?0:.45});
    if(this.world?.v03?.titleFight)this.playerReaction.flashRemaining=0;
    const duration=this.kind==='goblin'?.5:PLAYER_BLOCK_GROGGY;
    this.onPlayerHit(duration,{force:true,reason:'blocked'});
    this.lastHit=`전사 공격 BLOCK · ${duration}초 그로기`;
  }
  receiveBossHit({event,damage,grab=false,heavy=false,bodyContact=false,shieldContact=false,ignoresGuard=false,action,source=this.actor?.position,push=event?.push}){
    // A held foe (holdExternally) or an open 0.3 dialogue deals no damage: a blow or a missile already on its way lands on nothing.
    if(this.externalHold>0||this.dialoguePaused)return false;
    if(this.grab.active||(this.combat.grabOwner&&this.combat.grabOwner!==this)||!this.playerAlive||(!bodyContact&&!shieldContact))return false;
    // A grab checks range at its cast frame. Neither a dodge nor a shield can
    // block it; moving outside the capture radius is the way to escape.
    if(grab){
      if(!bodyContact)return false;
      const {critical}=rearDamage(damage,source,this.player.position,facingYaw(this.playerNodes,this.player.rotation?.y||0));
      if(this.grab.start(this.player,this.playerNodes,this.brain.serial,critical)){this.lastHit='다리 잡힘 · 조작 불가';this.onChange(this);return true;}
      return false;
    }
    if(action?.state==='dodge'&&action.actionId!=null){
      this.onDamage(this.player.position.add(new Vector3(0,playerDimensions(this.player).feedbackHeight,0)),'Dodge',false,'evade');return false;
    }
    // Block throughout the shield-push cast, including its wind-up and recovery,
    // and the same contact rules apply while the shield is pressed or held.
    // Contact is still required; distant attacks cannot trigger a parry.
    const casting=action?.state==='shieldPush'&&action.actionId!=null;
    // The shield may cross a body hit while the sword is drawn back. A
    // charging warrior takes that hit, including a knockdown, through armor.
    this.guardMet=false;
    if((shieldContact&&!(action?.greatAttack?.charging&&bodyContact))||casting){
      this.guardMet=true;
      const wasMourningArmored=this.kind==='elena'&&this.phase===2&&this.brain.chapterMagic&&!(this.brain.stagger>0)&&(this.brain.mode==='attack'||(this.brain.repositioning&&this.brain.moveKind==='charge'));
      const justAt=this.combat.justGuard,justNow=!!(justAt&&casting&&Number.isFinite(action?.actionElapsed)&&action.actionElapsed<=justAt.window),guarded=!!this.combat.blade&&!justNow;
      // 0.4: a shield that is only held up checks the blow and the foe goes on with it; one raised at the right moment is a parry.
      if(guarded){this.combat.blade.check(this);this.combat.onGuardCheck?.(this);}else this.brain.parry();this.lastHit=guarded?'방패 방어':'블록 · 보스 1초 경직';
      // Optional just guard (an edition sets combat.justGuard): a shield raised
      // just before contact staggers the attacker longer and is reported once.
      const just=this.combat.justGuard,elapsed=action?.actionElapsed;
      const isJust=!!(just&&casting&&Number.isFinite(elapsed)&&elapsed<=just.window);
      if(isJust){
        if(Number.isFinite(this.brain.stagger))this.brain.stagger=Math.max(this.brain.stagger,just.stagger??0);
        this.lastHit='저스트 가드';try{this.combat.onJustGuard?.(this);}catch(error){console.warn('[just guard]',error);}
      }else if(!guarded&&wasMourningArmored&&this.brain.hp>0){
        try{this.world?.v03?.onBossPostureBreak?.(this,{fromJustGuard:false,towardFoe:false});}catch(error){console.warn('[posture break]',error);}
      }
      if(this.actor&&!guarded)this.bossReaction.start(this.actor.position.subtract(this.player.position),{flashDuration:.45,recoil:false});
      this._flashTint=(isJust||wasMourningArmored)&&this.world?.gameplayV03?PARRY_FLASH_TINT:null;
      this._syncHitFlash();
      this.onDamage(this.player.position.add(new Vector3(0,playerDimensions(this.player).feedbackHeight,0)),'BLOCK',false,'block',0,false,null,this);this.onChange(this);
    }else{
      const swordParry=this.combat.trySwordParry?.(this,{source,grab,ignoresGuard,damage,heavy,push,line:this.attackLine?.line??null});
      this.guardMet=swordParry?.outcome==='timing_parry'||swordParry?.outcome==='clash_parry'||swordParry?.outcome==='blade_block';
      if(swordParry&&(swordParry.outcome==='timing_parry'||swordParry.outcome==='clash_parry')){
        this.brain.parry();
        let posture=null;
        try{posture=this.combat.onSwordParry?.(this,swordParry)??null;}catch(error){console.warn('[sword parry]',error);}
        const isClash=swordParry.outcome==='clash_parry';
        this.lastHit=posture?.broken?'패링 · 자세 붕괴!':(isClash?'맞베기 패링!':'검 패링!');
        if(this.actor){
          const away=this.actor.position.subtract(this.player.position);away.y=0;
          this.bossReaction.start(away,{flashDuration:.48,recoil:true,distance:posture?.broken?.85:.58});
          if(away.lengthSquared()>1e-8)this.knockVelocity.copyFrom(away.normalize().scale(posture?.broken?7.2:5.2));
        }
        this._flashTint=this.world?.gameplayV03?PARRY_FLASH_TINT:null;
        this._syncHitFlash();
        const label=posture?.broken?'BREAK!':(isClash?'CLASH!':'PARRY');
        this.onDamage(this.player.position.add(new Vector3(0,playerDimensions(this.player).feedbackHeight+.18,0)),label,true,'block',0,false,null,this);
        this.onChange(this);
      }else if(swordParry&&swordParry.outcome==='blade_block'){
        try{this.combat.onSwordBlock?.(this,swordParry);}catch(error){console.warn('[sword block]',error);}
        const kept=swordParry.damageScale??.25,mitigated=kept>0?Math.max(1,Math.round(damage*kept)):0;
        if(mitigated)this.hitPlayer(mitigated,source,{superArmor:true,knockdown:false,push:Math.min(push||0,.24),guarded:true});
        this.lastHit=`검 방어 · −${mitigated}`;
        this.onDamage(this.player.position.add(new Vector3(0,playerDimensions(this.player).feedbackHeight+.16,0)),'GUARD',false,'block',0,false,null,this);
        this.onChange(this);
      }else{
        if(swordParry&&swordParry.outcome==='guard_break'){
          try{this.combat.onSwordBlock?.(this,swordParry);}catch(error){console.warn('[sword guard break]',error);}
          this.onDamage(this.player.position.add(new Vector3(0,playerDimensions(this.player).feedbackHeight+.28,0)),'BREAK',true,'guard-break');
        }
        this.hitPlayer(damage,source,{superArmor:action?.state==='judgment'&&action.actionId!=null,knockdown:heavy,push});
      }
    }
    return true;
  }
  hitPlayer(damage,source,{superArmor=false,critical:fixedCritical,grabImpact=false,knockdown=false,landed=false,push=0,guarded=false}={}){
    if(this.externalHold>0||this.dialoguePaused)return;
    if((this.playerInvulnerable&&!grabImpact)||!this.playerAlive)return;
    const critical=fixedCritical??(source?rearDamage(damage,source,this.player.position,facingYaw(this.playerNodes,this.player.rotation?.y||0)).critical:false);
    let rawDamage=damage*(critical?1.3:1);
    if(this.world?.gameplayV03===true&&this.kind==='bear')rawDamage=Math.min(V03_BEAR_MAX_DAMAGE,rawDamage);
    damage=armoredDamage(rawDamage,this.combat.defense);
    // 0.3 (2026-12-08, user): a hit in the saddle throws the rider; the horse goes down (riding-horse.js).
    if(!knockdown&&!grabImpact&&this.world?.riding?.mounted===true)knockdown=true;
    const previousHp=this.playerHp;
    this.playerHp=Math.max(0,previousHp-damage);this.playerInvulnerable=PLAYER_STAGGER;
    if(this.playerHp<previousHp)this.combat.onPlayerDamaged?.();
    if(this.playerHp<=0)this.world?.lookClear?.(this.player.position.x,this.player.position.z,1.7,12);
    // push (metres, 0.3 chapter foes): a longer shove than the 28 cm flinch.
    this.playerReaction.start(source?this.player.position.subtract(source):new Vector3(0,0,-1),{recoil:!landed&&(!superArmor||knockdown),...(push>.28?{distance:push}:{})});
    // Caught on the blade: the blade shows it (onSwordBlock). A body white all over reads as a hit (user 2026-12-28: "그냥 맞는거 처럼 보임").
    // Never flash the hero's body white during the title attract showcase.
    if(guarded||this.world?.v03?.titleFight)this.playerReaction.flashRemaining=0;
    if(knockdown)this.onPlayerHit(PLAYER_STAGGER,{knockdown:true,landed});
    else if(!grabImpact)this.onPlayerHit(PLAYER_STAGGER);
    this.lastHit=this.playerHp?`전사 피격 · −${damage}`:'전투 종료 · 보스를 다시 소환하세요';
    this.onDamage(this.player.position.add(new Vector3(0,playerDimensions(this.player).feedbackHeight,0)),`−${damage}`,false,'player',0,critical,null,this);this.onChange(this);
  }
  inspect(){return {id:this.id,kind:this.kind,active:this.active,state:this.brain?.state,label:this.brain?.label,hp:this.brain?.hp,playerHp:this.playerHp,hits:this.hitCount,knockbacks:this.heavyCount,position:this.actor?.position.asArray(),clips:this.asset?.animationGroups.length,visited:[...(this.brain?.visited||[])]};}
}

