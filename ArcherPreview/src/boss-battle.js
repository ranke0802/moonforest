import {RegularWolfEncounter} from './regular-wolf-encounter.js';
import {REGULAR_WOLF_VARIANTS,isRegularWolf,regularWolfSize,regularWolfManifest} from './regular-wolf-spec.js';
import {bearEncounterSize} from './bear-size.js';
import {WolfEncounter} from './wolf-encounter.js';
import {WolfV02Encounter} from './wolf-v02-encounter.js';
import {WOLF_BALANCE} from './wolf-spec.js';
import { Vector3 } from '@babylonjs/core';
import {tr} from './v03/i18n.js';
import { BossEncounter } from './boss-encounter.js';
import { BossModelLibrary } from './boss-models.js';
import { PlayerCombat } from './player-combat.js';
import { GoblinEncounter } from './goblin-encounter.js';
import { ElenaEncounter } from './elena-encounter.js';
import { MourningElenaEncounter } from './mourning-elena-encounter.js';
import { ELENA_HOME, ELENA_SIZE, MOURNING_SIZE } from './elena-spec.js';
import { isEnemySolid } from './enemy-collision.js';
import {canStrike,putAway} from './foe-seen.js';
import { ENEMY_ARENA_RADIUS, enemyLimitAt, clampEnemyTravel } from './world-limits.js';
import { createBossPreparation } from './boss-preparation.js';
import { ArenaNavigation, navigationWork } from './navigation.js';
import { VillageNavigation } from './village-navigation.js';
import { CaveNavigation } from './witch-cave-navigation.js';
import { MourningCaveNavigation } from './mourning-cave-navigation.js';
import { TerrainHeightField } from './terrain.js';
import {MAX_SUMMON_PER_KIND,normalizeSummonCount} from './summon-limits.js';
import {EnemySeparationWorkspace,separateEnemies} from './enemy-separation.js';
import {trimDormantEncounterPools,releaseDormantEncounter} from './dormant-encounter-pool.js';
import {encounterInCombat} from './combat-readability.js';
import {AmbientMonsterUpdates} from './ambient-monster-updates.js';

function stableMapCollision(navigation,terrain){
  const type=navigation?.constructor;
  if((type!==ArenaNavigation&&type!==VillageNavigation&&type!==CaveNavigation&&type!==MourningCaveNavigation)||terrain?.constructor!==TerrainHeightField)return false;
  const move=type===ArenaNavigation?ArenaNavigation.prototype.move:VillageNavigation.prototype.move;
  const free=type===ArenaNavigation?ArenaNavigation.prototype.free:type===VillageNavigation?VillageNavigation.prototype.free:CaveNavigation.prototype.free;
  const findFree=type===MourningCaveNavigation?MourningCaveNavigation.prototype.findFree:ArenaNavigation.prototype.findFree;
  return navigation.constrain===ArenaNavigation.prototype.constrain&&navigation.move===move&&navigation.free===free&&navigation.findFree===findFree&&terrain.place===TerrainHeightField.prototype.place&&terrain.heightAt===TerrainHeightField.prototype.heightAt&&!terrain.surfaceHeight;
}

export const MAX_BOSSES = MAX_SUMMON_PER_KIND;
export const normalizeBossCount=normalizeSummonCount;
export function bossSpawnPositions(player, value, {radius=.7,separationRadius=.8}={}) {
  const count = normalizeBossCount(value), center = player.position.clone();
  center.y = 0;
  if(count>5||radius>.7){
    const spacing=Math.max(2,2*separationRadius+.3),positions=[];
    let ring=Math.max(4,radius+1.2);
    while(positions.length<count){
      const capacity=Math.max(1,Math.floor(Math.PI/Math.asin(Math.min(1,spacing/(2*ring))))),remaining=Math.min(capacity,count-positions.length);
      const offset=positions.length?Math.PI/capacity:0;
      for(let i=0;i<remaining;i++){
        const yaw=player.rotation.y+2*Math.PI*i/remaining+offset;
        const position=center.add(new Vector3(Math.sin(yaw)*ring,0,Math.cos(yaw)*ring));
        const distance=Math.hypot(position.x,position.z),limit=Math.max(0,ENEMY_ARENA_RADIUS-radius);
        if(distance>limit){position.x*=limit/distance;position.z*=limit/distance;}
        positions.push(position);
      }
      ring+=spacing;
    }
    return positions;
  }
  const limit = ENEMY_ARENA_RADIUS-(count===1?2.8:4), distance = Math.hypot(center.x, center.z);
  if (distance > limit) { center.x *= limit / distance; center.z *= limit / distance; }
  return Array.from({ length: count }, (_, index) => {
    const yaw = player.rotation.y + (count === 1 ? 0 : -1.1 + 2.2 * index / (count - 1));
    const position = center.add(new Vector3(Math.sin(yaw), 0, Math.cos(yaw)).scale(count === 1 ? 2.8 : 4));
    const radius = Math.hypot(position.x, position.z);
    if (radius > ENEMY_ARENA_RADIUS) { position.x *= ENEMY_ARENA_RADIUS / radius; position.z *= ENEMY_ARENA_RADIUS / radius; }
    return position;
  });
}

export function separateBosses(encounters,grabOwner,workspace){return separateEnemies(encounters,grabOwner,workspace);}

const CHECKED_RATE=.05; // v03/blade-rules.js BLADE.check
const FAR_UPDATE_DISTANCE=45;
// update()'s tests as module functions (no closure per frame).
const engagedSaint=b=>b.kind==='elena'&&b.phase===1&&b.engaged,manualElena=b=>b.kind==='elena'&&b.manualSummon;
const activeTravelModes=new Set(['attack','move','evade','approach','chase','retreat','ramRecover','down','recover','hit']);
export class BossBattle {
  constructor(world, onChange, onDamage = () => {}, onPlayerHit = () => {}, { models, goblinModels, wolfModels, regularWolfModels={}, elenaModels, mourningModels, onDefeat=()=>{},onDiagnosticEvent=()=>{} } = {}) {
    this.world = world; this.onChange = onChange; this.onDamage = onDamage; this.onPlayerHit = onPlayerHit;
    this.onDefeat=onDefeat;this.onDiagnosticEvent=onDiagnosticEvent;
    this.models = models ?? new BossModelLibrary(world.scene);
    this.wolfModels=wolfModels??new BossModelLibrary(world.scene,'alpha-wolf');this.wolfPool=[];
    this.regularWolves=Object.fromEntries(Object.keys(REGULAR_WOLF_VARIANTS).map(id=>[id,{models:regularWolfModels[id]??new BossModelLibrary(world.scene,regularWolfManifest(id)),pool:[]}]));
    this.goblinModels=goblinModels??new BossModelLibrary(world.scene,'hooded-goblin');this.goblinPool=[];
    this.elenaModels=elenaModels??new BossModelLibrary(world.scene,'elena',{source:()=>world.edition==='moonforest-0.4'?import('./v03/fallen-boss.js').then(own=>own.fallenSource()):null});this.elenaPool=[];this.residentRevision=0;
    this.mourningModels=mourningModels??new BossModelLibrary(world.scene,'mourning-elena');this.mourningPool=[];this.residentPhase=1;this.residentHome=ELENA_HOME;
    this.combat = new PlayerCombat(); this.pool = []; this.encounters = [];this.frameEncounters=[];this.separationWorkspace=new EnemySeparationWorkspace();this.frameSeparation=new EnemySeparationWorkspace();
    if(world.gameplayV03)this.combat.impactOpponents=()=>this.encounters;
    this.active = false; this.loading = false; this.revision = 0; this.actionVersion = 0;this.motionToken={generation:0};
    this.noGrab = { active: false, label: '' };
  }
  get playerHp() { return this.combat.hp; }
  get playerMaxHp() { return this.combat.maxHp; }
  get playerAlive() { return !this.active || this.playerHp > 0; }
  get playerReaction() { return this.combat.reaction; }
  get potions() { return this.combat.potions; }
  get grab() { return this.combat.grabOwner?.grab ?? this.noGrab; }
  get canEscapeGrab() { return this.playerAlive && Boolean(this.grab.canEscape); }
  escapeGrab() {
    const owner=this.combat.grabOwner;
    if(!this.canEscapeGrab||!owner?.grab.escape())return false;
    owner.pendingEvents=[];
    this.actionVersion++;
    this.lastHit=this.world?.gameplayV03?'잡기 탈출':'잡기 탈출 · 회피';this.onChange(this);
    return true;
  }
  get playerNodes() { return this.combat.nodes; }
  set playerNodes(nodes) { this.combat.nodes = nodes; }
  get livingCount() { let count=0; for(let i=0,list=this.encounters;i<list.length;i++)if(list[i].brain.hp>0)count++; return count; }
  get combatCount(){let count=0;for(const enemy of this.encounters)if(enemy.active&&enemy.brain.hp>0&&encounterInCombat(enemy))count++;return count;}
  get allPooled(){return [...this.pool,...this.wolfPool,...Object.values(this.regularWolves).flatMap(entry=>entry.pool),...this.goblinPool,...this.elenaPool,...this.mourningPool,...(this.developmentPool??[])];}
  setAttackSettings(value){this.attackSettings=value;for(const enemy of this.allPooled)this.applyAttackSettings(enemy);}
  applyAttackSettings(enemy){const kind=enemy.kind==='elena'?(enemy.phase===2?'mourning-elena':'elena'):enemy.kind;enemy.brain?.configureAttacks?.(this.attackSettings?.[kind]??{});}
  residentForPhase(phase){
    const pool=phase===2?this.mourningPool:this.elenaPool,models=phase===2?this.mourningModels:this.elenaModels;
    if(!pool[0]){
      const Encounter=phase===2?MourningElenaEncounter:ElenaEncounter;
      const resident=new Encounter(this.world,b=>this.bossChanged(b),this.onDamage,(...args)=>this.playerHit(...args),{combat:this.combat,loadAsset:options=>models.instantiate(options),onDefeat:this.onDefeat,onPreparationStage:stage=>this.onDiagnosticEvent({type:'stage',stage})});
      resident.id=phase===2?'mourning-elena':'elena';resident.number=1;pool.push(resident);
    }
    pool[0].manualSummon=false;
    if(phase===1)pool[0].onTransform=()=>this.transformResident(this.currentPlayer);
    return pool[0];
  }
  residentPreparation(revision=this.residentRevision,{incremental=true,allowAnyMap=false}={}){
    const scene=this.world.scene,map=this.world.mapId;
    return createBossPreparation({label:'resident',incremental,...this.preparationOptions,isCurrent:()=>revision===this.residentRevision&&(allowAnyMap||this.world.cave)&&this.world.scene===scene&&this.world.mapId===map&&!scene.isDisposed});
  }
  async activateResident(player,{reset=false,phase:resetPhase=1,home=ELENA_HOME}={}){
    if(!this.world.cave)return false;
    if(reset){this.residentPhase=resetPhase===2?2:1;this.residentHome={x:home.x,z:home.z};this.residentError=null;this.mourningNeedsReset=true;}
    if(this.residentPending){
      const revision=this.residentPendingRevision,phase=this.residentPendingPhase,result=await this.residentPending;
      return revision===this.residentRevision&&phase===this.residentPhase?result:this.activateResident(player,{reset,phase:resetPhase,home});
    }
    this.currentPlayer=player;
    const request=this.residentRevision,phase=this.residentPhase,models=phase===2?this.mourningModels:this.elenaModels,pool=phase===2?this.mourningPool:this.elenaPool;
    // Phase one also has a dense skinned mesh. Do not run its first outline/
    // vertex preparation synchronously while the game or loading UI is live.
    const preparation=this.residentPreparation(request,{incremental:true});this.residentPendingPreparation=preparation;
    this.residentPendingRevision=request;
    this.residentPendingPhase=phase;
    const pending=(async()=>{
      let completed=false;
      this.onDiagnosticEvent({type:'begin',label:phase===2?'비탄의 마녀':'타락한 성녀',trigger:reset?'선택 소환':'거처/변신',mode:pool[0]?.asset?'reuse':models.container?'cached-model':'cold'});
      try{
      await preparation.wait(models.load());
      this.onDiagnosticEvent({type:'stage',stage:'model'});
      if(request!==this.residentRevision||!this.world.cave)return false;
      const wasManual=pool[0]?.manualSummon===true,resident=this.residentForPhase(phase);
      if(!resident.assetPrepared||!resident.brain||reset||wasManual||(phase===2&&this.mourningNeedsReset)){
        const position=new Vector3(this.residentHome.x,0,this.residentHome.z);
        await resident.summon(player,{position,rotationY:0,preparation});
        this.applyAttackSettings(resident);
        this.residentHome={x:resident.home.x,z:resident.home.z};
        if(phase===2)this.mourningNeedsReset=false;
      }else{
        resident.active=true;resident.actor.setEnabled(!resident.corpseGone);resident.setShadowCasting?.(!resident.corpseGone);resident.routeState={};resident.engaged=false;
        resident.animator.transition(resident.brain.state,{clipTime:resident.brain.time,actionId:resident.brain.serial});
        if(resident.phase===2)resident.animator.sample(0);else resident.animator.update(.2);
      }
      if(request!==this.residentRevision||!this.world.cave){resident.hide();return false;}
      for(const old of this.encounters)if(old.kind==='elena'&&old!==resident)old.hide();
      this.encounters=this.encounters.filter(b=>b.kind!=='elena'||b===resident);
      if(!this.encounters.includes(resident))this.encounters.push(resident);
      this.active=true;this.onChange(this);completed=true;this.onDiagnosticEvent({type:'ready',preparationStats:preparation.stats});return true;
      }catch(error){if(error.name==='AbortError')return false;completed=true;this.onDiagnosticEvent({type:'error',error:String(error.message??error).slice(0,160),preparationStats:preparation.stats});throw error;}
      finally{if(!completed)this.onDiagnosticEvent({type:'cancel',reason:'지역/요청 변경',preparationStats:preparation.stats});}
    })();
    this.residentPending=pending;
    try{return await pending;}finally{if(this.residentPending===pending){this.residentPending=null;this.residentPendingPreparation=null;}}
  }
  transformResident(player){
    if(this.residentPhase===2||!this.world.cave)return this.residentPending;
    this.residentPhase=2;this.lastHit='타락한 성녀가 비탄의 마녀로 변합니다';this.onChange(this);
    return this.activateResident(player).catch(error=>{this.residentError=String(error.message??error);this.lastHit='광폭화 모델을 불러오지 못했습니다. 연결을 확인해 주세요.';this.onChange(this);console.error('[Elena transformation]',error);return false;});
  }
  preloadMourning({modelsOnly=false}={}){
    if(this.mourningWarmRequested)return this.mourningWarmPending??Promise.resolve(this.mourningWarmStatus==='prepared');this.mourningWarmRequested=true;
    const preparation=this.residentPreparation(this.residentRevision,{allowAnyMap:modelsOnly}),jobId=this.mourningWarmSerial=(this.mourningWarmSerial??0)+1,job={jobId,status:'loading',preparation};this.mourningWarmJob=job;this.mourningWarmStatus='loading';
    this.onDiagnosticEvent({type:'prefetch-start',label:'광폭화 모델',jobId});
    const pending=preparation.wait(this.mourningModels.load()).then(async()=>{
      preparation.check();
      if(!modelsOnly&&typeof this.mourningModels.instantiate==='function'){
        job.status='preparing';this.mourningWarmStatus='preparing';job.resident=this.residentForPhase(2);
        await job.resident.prepareHidden({preparation});
      }
      job.status='prepared';this.mourningWarmStatus='prepared';return true;
    }).catch(error=>{
      if(error.name==='AbortError'){job.status='cancelled';this.mourningWarmStatus='cancelled';return false;}
      job.status='error';this.mourningWarmStatus='error';job.error=this.residentError=String(error.message??error);console.warn('[Elena preload]',error);return false;
    }).finally(()=>{
      const stats=preparation.stats,preparationStats={yields:stats.yields,slices:stats.slices,maxSliceMs:stats.maxSliceMs,steps:stats.steps.map(({name,ms})=>({name,ms}))};
      this.onDiagnosticEvent({type:'prefetch-end',label:'광폭화 모델',jobId,status:job.status,preparationStats,...(job.error?{error:job.error}:{})});
      job.resident=null;job.preparation=null;
      if(this.mourningWarmJob===job)this.mourningWarmJob=null;
      if(this.mourningWarmPending===pending)this.mourningWarmPending=null;
    });
    this.mourningWarmPending=pending;return pending;
  }
  async summonResident(player,phase=1){
    if(!this.world.cave)return this.summon(player,1,phase===2?'mourning-elena':'elena');
    if(this.loading||this.residentPending)return false;
    this.loading=true;this.onChange(this);
    try{
      const radius=phase===2?MOURNING_SIZE.radius:ELENA_SIZE.radius,position=bossSpawnPositions(player,1)[0];
      const occupied=[{x:player.position.x,z:player.position.z,radius:.8},...this.encounters.filter(b=>b.kind!=='elena'&&b.brain.hp>0).map(b=>({x:b.actor.position.x,z:b.actor.position.z,radius:b.radius}))];
      if(this.world.navigation){const safe=this.world.navigation.findFree(position,radius,ENEMY_ARENA_RADIUS,occupied);position.x=safe.x;position.z=safe.z;}
      // The same two pooled actors serve the selector and the resident fight.
      // Resetting one boss never resets player resources or other enemies.
      for(const old of [...this.elenaPool,...this.mourningPool]){old.reviewMode=false;old.hide();}
      const active=await this.activateResident(player,{reset:true,phase,home:position});
      if(active){const resident=this.encounters.find(b=>b.kind==='elena');resident.actor.rotation.y=Math.atan2(player.position.x-resident.actor.position.x,player.position.z-resident.actor.position.z);this.lastHit=resident.displayName+' 소환';this.actionVersion++;}
      return active;
    }finally{this.loading=false;this.onChange(this);}
  }
  get canUsePotion() { return this.active && !this.loading && !this.grab.active && this.potions.canUse(this.playerHp, this.playerMaxHp); }
  usePotion() {
    if (!this.canUsePotion) return false;
    this.potions.use(this.playerHp, this.playerMaxHp);
    this.lastHit = '물약 사용 · 1초마다 40씩 4회 회복'; this.onChange(this); return true;
  }
  bossChanged(boss) {
    if (boss.lastHit && boss.lastHit !== boss.lastReportedHit) {
      boss.lastReportedHit = boss.lastHit;
      this.lastHit = this.encounters.length > 1 ? `${tr(boss.displayName??(boss.kind==='goblin'?'고블린':'곰'))} ${boss.number??boss.id} · ${boss.lastHit}` : boss.lastHit;
    }
    if (!this.updating && !this.loading) this.onChange(this);
  }
  playerHit(duration, options) {
    const reacted = this.onPlayerHit(duration, options);
    if (reacted !== false) {
      this.actionVersion++;
      for (const boss of this.allPooled) boss.gate.reset();
    }
    return reacted;
  }
  manualElena(encounter,{reset=false}={}){
    if(reset||!encounter.manualSummon)encounter.summonGeneration=(encounter.summonGeneration??0)+1;
    encounter.manualSummon=true;
    if(encounter.phase===1)encounter.onTransform=()=>this.transformSummonedElena(encounter);
  }
  transformSummonedElena(source){
    const generation=source.summonGeneration,revision=this.residentRevision,scene=this.world.scene,map=this.world.mapId;
    const current=()=>revision===this.residentRevision&&scene===this.world.scene&&map===this.world.mapId&&!scene.isDisposed&&source.manualSummon&&source.active&&source.summonGeneration===generation&&source.brain?.hp<=0;
    const job=async()=>{
      if(!current())return false;
      // A foreground summon owns the shared actor setup budget until complete.
      if(this.summonPending)await this.summonPending.catch(()=>{});
      if(!current())return false;
      let index=this.mourningPool.findIndex(enemy=>!enemy.active||enemy.corpseGone);
      if(index<0)index=this.mourningPool.length;
      if(index>=MAX_BOSSES){(this.blockedManualTransforms??=new Map()).set(source,generation);return false;}
      const preparation=createBossPreparation({label:'elena-transform',...this.preparationOptions,incremental:true,isCurrent:current});
      this.manualTransformPreparation=preparation;this.loading=true;this.onChange(this);
      let target;
      try{
        await preparation.wait(this.mourningModels.load());
        target=this.manualEncounter('mourning-elena',index);
        target.hide();
        this.manualElena(target,{reset:true});
        await target.prepareHidden({preparation});
        const player=this.currentPlayer,position=source.actor.position.clone();
        if(!player)return false;
        const occupied=this.spawnOccupants(player,this.encounters.filter(enemy=>enemy!==source&&enemy!==target));
        const navigation=target.movementNavigation??this.world.navigation;
        if(navigation){const safe=await navigation.findFree(position,target.radius,ENEMY_ARENA_RADIUS,occupied,preparation);position.x=safe.x;position.z=safe.z;}
        await target.summon(player,{position,rotationY:source.actor.rotation.y,occupied,preparation,reuseAnimator:this.canReuseAnimator(target)});
        preparation.check();this.applyAttackSettings(target);
        source.hide();this.encounters=this.encounters.filter(enemy=>enemy!==source&&enemy!==target);this.encounters.push(target);
        this.active=true;this.actionVersion++;this.lastHit='타락한 성녀가 비탄의 마녀로 변합니다';return true;
      }catch(error){target?.hide();if(error.name!=='AbortError'){this.residentError=String(error.message??error);source.manualTransformError=this.residentError;this.lastHit='비탄의 마녀를 불러오지 못했습니다.';}return false;}
      finally{if(this.manualTransformPreparation===preparation)this.manualTransformPreparation=null;this.loading=false;this.onChange(this);}
    };
    const pending=(this.manualTransformPending??Promise.resolve()).catch(()=>{}).then(job);
    this.manualTransformPending=pending;
    pending.finally(()=>{if(this.manualTransformPending===pending)this.manualTransformPending=null;});
    return pending;
  }
  resumeManualTransforms(){
    const blocked=this.blockedManualTransforms;
    if(!blocked?.size||this.loading||this.manualTransformPending)return;
    if(this.mourningPool.length>=MAX_BOSSES&&!this.mourningPool.some(enemy=>!enemy.active||enemy.corpseGone))return;
    for(const [source,generation]of blocked){
      blocked.delete(source);
      if(!source.manualSummon||!source.active||source.summonGeneration!==generation||source.brain?.hp>0)continue;
      this.transformSummonedElena(source);break;
    }
  }
  manualEncounter(kind,index){
    const regular=isRegularWolf(kind)?this.regularWolves[kind]:null;
    const phase=kind==='mourning-elena'?2:kind==='elena'?1:null;
    const models=regular?regular.models:phase===2?this.mourningModels:phase===1?this.elenaModels:kind==='wolf'?this.wolfModels:kind==='goblin'?this.goblinModels:this.models;
    const pool=regular?regular.pool:phase===2?this.mourningPool:phase===1?this.elenaPool:kind==='wolf'?this.wolfPool:kind==='goblin'?this.goblinPool:this.pool;
    if(!pool[index]){
      const Encounter=regular?RegularWolfEncounter:phase===2?MourningElenaEncounter:phase===1?ElenaEncounter:kind==='wolf'?(this.world.release==='moonforest-0.2'?WolfV02Encounter:WolfEncounter):kind==='goblin'?GoblinEncounter:BossEncounter;
      const enemy=new Encounter(this.world,b=>this.bossChanged(b),this.onDamage,(duration,options)=>this.playerHit(duration,options),{combat:this.combat,loadAsset:options=>models.instantiate(options),onDefeat:this.onDefeat,...(regular?{regularWolfId:kind}:{})});
      enemy.number=index+1;enemy.id=kind==='bear'?index+1:kind==='goblin'?`g${index+1}`:`${kind}-${index+1}`;pool.push(enemy);
    }
    return pool[index];
  }
  spawnOccupants(player,encounters){
    return [{x:player.position.x,z:player.position.z,radius:.8},...encounters.filter(b=>b.active&&b.brain?.hp>0).map(b=>({x:b.actor.position.x,z:b.actor.position.z,radius:b.radius}))];
  }
  canReuseAnimator(enemy){return Boolean(enemy.animator&&(typeof enemy.animator.resetForReuse==='function'||typeof enemy.animator.reset==='function'));}
  // origin ({x,z}, optional): where the group appears instead of around the player.
  summon(player,value=1,kind='bear',{origin=null}={}){
    if(this.loading)return Promise.resolve(false);
    const pending=this.summonGroup(player,value,kind,origin);this.summonPending=pending;
    const finished=()=>{if(this.summonPending===pending)this.summonPending=null;};pending.then(finished,finished);return pending;
  }
  async summonGroup(player, value = 1, kind='bear', summonOrigin=null) {
    if (this.loading) return false;
    if(!['bear','goblin','wolf','elena','mourning-elena'].includes(kind)&&!(this.world.release==='moonforest-0.2'&&isRegularWolf(kind)))throw new RangeError('Unknown summon kind: '+kind);
    const regular=isRegularWolf(kind)?this.regularWolves[kind]:null;
    const phase=kind==='mourning-elena'?2:kind==='elena'?1:null;
    // Map residents placed by the population (developmentActor) are not part
    // of a manual summon: replacing them would orphan a visible, frozen actor.
    const matches=b=>!b.developmentActor&&(phase?b.kind==='elena'&&b.phase===phase:(b.summonKind??b.kind)===kind);
    const others=this.encounters.filter(b=>!matches(b));
    const request = ++this.revision, count = normalizeBossCount(value);
    const models=regular?regular.models:phase===2?this.mourningModels:phase===1?this.elenaModels:kind==='wolf'?this.wolfModels:kind==='goblin'?this.goblinModels:this.models,pool=regular?regular.pool:phase===2?this.mourningPool:phase===1?this.elenaPool:kind==='wolf'?this.wolfPool:kind==='goblin'?this.goblinPool:this.pool,radius=regular?regularWolfSize(kind).radius:phase===2?MOURNING_SIZE.radius:phase===1?ELENA_SIZE.radius:kind==='wolf'?WOLF_BALANCE.radius:kind==='goblin'?.34:bearEncounterSize(this.world)?.radius??.7;
    const scene=this.world.scene,map=this.world.mapId;
    const preparation=createBossPreparation({label:'summon-group',...this.preparationOptions,incremental:true,isCurrent:()=>request===this.revision&&this.world.scene===scene&&this.world.mapId===map&&!scene?.isDisposed});
    const started=performance.now(),timings={kind,count,map,mode:pool.slice(0,count).length===count&&pool.slice(0,count).every(e=>e.assetPrepared)?'reuse':models.container?'cached-model':'cold',status:'preparing',loadMs:0,placementMs:0,prepareMs:0,activationMs:0};this.lastSummon=timings;
    this.summonPreparation=preparation;
    this.loading = true; this.onChange(this);
    this.currentPlayer=player;
    try {
      let mark=performance.now();
      await preparation.wait(models.load());
      timings.loadMs=performance.now()-mark;
      if (request !== this.revision) return false;
      for(const old of pool)old.hide();
      if(phase)for(const old of others)if(old.kind==='elena')this.manualElena(old);
      if(!others.some(b=>b.brain.hp>0))this.combat.reset();
      mark=performance.now();
      const plan=async(origin=null)=>{
        const positions=origin?Array.from({length:count},()=>new Vector3(origin.x,0,origin.z)):bossSpawnPositions(player,count,{radius,separationRadius:regular?regularWolfSize(kind).separationRadius:phase===2?MOURNING_SIZE.separationRadius:phase===1?ELENA_SIZE.separationRadius:kind==='wolf'?WOLF_BALANCE.separationRadius:kind==='goblin'?.42:bearEncounterSize(this.world)?.separationRadius??.8});
        const occupied=this.spawnOccupants(player,others),placements=[];
        for(let index=0;index<count;index++){
          const enemy=this.manualEncounter(kind,index),position=positions[index],navigation=enemy.movementNavigation??this.world.navigation;
          if(navigation){await preparation.pause();const safe=await (enemy.findSummonPosition?enemy.findSummonPosition(position,radius,enemyLimitAt(position),occupied,preparation):navigation.findFree(position,radius,enemyLimitAt(position),occupied,preparation));preparation.check();position.x=safe.x;position.z=safe.z;}
          placements.push([...occupied]);occupied.push({x:position.x,z:position.z,radius});
        }
        return {positions,placements};
      };
      let planned;
      try{planned=await plan(summonOrigin);timings.placementAttempts=1;}
      catch(error){
        preparation.check();
        const packingOrigin=phase===2&&this.world.cave?pool[0]?.movementNavigation?.spawnPackingOrigin?.():null;
        if(!packingOrigin)throw error;
        // Nearest-to-player greedy slots can fragment a small room. Retry the
        // complete hidden plan once in a stable boundary order, keeping the
        // same certified cells, actor radii and occupied-player clearance.
        planned=await plan(packingOrigin);timings.placementAttempts=2;
      }
      const {positions,placements}=planned;
      timings.placementMs=performance.now()-mark;mark=performance.now();
      for (let index = 0; index < count; index++) {
        const boss = pool[index];
        if(phase)this.manualElena(boss,{reset:true});
        if(!boss.assetPrepared)await preparation.pause();
        await boss.prepareHidden({preparation});
      }
      timings.prepareMs=performance.now()-mark;mark=performance.now();
      // Keep every requested actor hidden through all frame-yielding work. Once
      // the whole group is ready, summon only joins already-completed promises,
      // so activation and encounter publication finish in the same task.
      for (let index = 0; index < count; index++) {
        const boss = pool[index], position = positions[index];
        await boss.summon(player, { position, rotationY: Math.atan2(player.position.x - position.x, player.position.z - position.z),occupied:placements[index],preparation,reuseAnimator:this.canReuseAnimator(boss),activate:false });
        this.applyAttackSettings(boss);
        if (request !== this.revision) { boss.hide(); return false; }
        boss.brain.wait += index * .17;
        boss.lastReportedHit = null;
        await preparation.pause();
      }
      preparation.check();
      for(const boss of pool.slice(0,count)){boss.active=true;boss.actor.setEnabled(true);boss.ring.setEnabled(true);boss.setShadowCasting?.(true);}
      this.encounters = [...others,...pool.slice(0,count)];
      this.active = true; this.lastHit = null; this.actionVersion++;
      timings.activationMs=performance.now()-mark;timings.status='ready';
      return true;
    } catch (error) {timings.status=error.name==='AbortError'?'cancelled':'error';timings.error=String(error.message??error);if(request===this.revision){for(const enemy of pool)enemy.hide();this.encounters=others;this.active=others.some(e=>e.active);}if(error.name==='AbortError')return false;throw error; }
    finally {timings.totalMs=performance.now()-started;timings.preparation={yields:preparation.stats.yields,blocks:preparation.stats.blocks,placementBlocks:preparation.stats.placementBlocks??0,maxSliceMs:preparation.stats.maxSliceMs,frameWaitMs:preparation.stats.frameWaitMs??null,coalescedPauses:preparation.stats.coalescedPauses??null,stepCount:preparation.stats.steps.length,steps:preparation.stats.steps.slice(0,512).map(s=>({...s}))};if(this.summonPreparation===preparation)this.summonPreparation=null;this.loading = false; this.onChange(this); }
  }
  // Kinds whose source model this battle keeps for the page (0.3: the title
  // fight and the story ambush, set by v03/boot.js). Placement actors of the
  // same model borrow this library (actor-encounter-adapter.js) instead of
  // opening a second source container of the same file (2026-11-23).
  shareModelKinds(...kinds){this.sharedModelKinds??=new Set();for(const kind of kinds)if(kind==='wolf'||isRegularWolf(kind))this.sharedModelKinds.add(kind);}
  sharedModelLibrary(manifest){
    const kinds=this.sharedModelKinds;if(!kinds?.size)return null;
    if(kinds.has('wolf')&&this.wolfModels?.manifest===manifest)return this.wolfModels;
    for(const kind of kinds){const models=this.regularWolves[kind]?.models;if(models?.manifest===manifest)return models;}
    return null;
  }
  hide() {
    this.developmentLifecycle?.();
    this.residentRevision++;
    this.residentPendingPreparation?.cancel();this.mourningWarmJob?.preparation?.cancel();this.mourningWarmJob=null;this.mourningWarmStatus=null;
    this.summonPreparation?.cancel();
    this.manualTransformPreparation?.cancel();
    this.blockedManualTransforms?.clear();
    this.mourningWarmRequested=false;
    this.revision++; this.active = false; this.updating = true;
    for (const boss of this.allPooled) boss.hide();
    this.encounters = []; this.residentPhase = 1; if(this.world.attackTurn)this.world.attackTurn.holder=null; this.potions.cancel(); this.playerReaction.reset();this.combat.v02Impact?.reset();
    this.updating = false; this.lastHit = null; this.onChange(this);
  }
  resetBattle() { this.hide(); this.combat.reset(); this.onChange(this); }
  // 0.3: leaving the witch's cave frees both Elena phases (2026-12-08, iPhone 14 Pro
  // 15-minute run: back in the village after the cave, textures 130 -> 243 MiB and
  // 18 fps; her two 4K textures and two 16384x5 morph stores, ~49 MiB, stayed for
  // the rest of the session). Runs in the map change's release step, while
  // world.cave still names the map being left. Re-entering reloads her from the
  // resource cache (residentForPhase makes a fresh encounter). Every pooled clone
  // goes first, since clones share the source's materials and textures; a phase
  // with anything active, loading or still preparing is kept whole.
  // The alpha wolf stays: in 0.3 the title and the ambush borrow its library
  // (shareModelKinds), and nothing counts those borrowed clones.
  releaseCaveBossModels(){
    if(!this.world.gameplayV03||!this.world.cave)return null;
    if(this.loading||this.residentPending||this.manualTransformPending||this.mourningWarmPending||this.mourningWarmJob)return null;
    const result={encounters:0,libraries:0,kept:[]};
    for(const [name,pool,models] of [['elena',this.elenaPool,this.elenaModels],['mourning-elena',this.mourningPool,this.mourningModels]]){
      if(pool.some(enemy=>enemy.active||enemy.loading||enemy.hiddenPreparationPending)){result.kept.push(name);continue;}
      while(pool.length){
        const enemy=pool.at(-1);
        if(enemy.asset||enemy.assetAcquisition){if(!releaseDormantEncounter(enemy,models.container))break;}
        pool.pop();result.encounters++;
      }
      if(pool.length){result.kept.push(name);continue;}
      if(models.release())result.libraries++;
    }
    this.caveRelease=result;return result;
  }
  releaseIdleV03Models(){
    if(!this.world.gameplayV03||this.world.plains)return null;
    if(this.loading||this.residentPending||this.manualTransformPending||this.mourningWarmPending||this.mourningWarmJob)return null;
    const pool=this.wolfPool,models=this.wolfModels;
    if(!pool||!models||!models.container||(models.borrowedCount??0)>0)return null;
    if(pool.some(enemy=>enemy.active||enemy.loading||enemy.hiddenPreparationPending))return null;
    let encounters=0;
    while(pool.length){
      const enemy=pool.at(-1);
      if(enemy.asset||enemy.assetAcquisition){if(!releaseDormantEncounter(enemy,models.container))break;}
      pool.pop();encounters++;
    }
    if(pool.length)return {encounters,libraries:0};
    return {encounters,libraries:models.release()?1:0};
  }
  async trimDormantModels(){
    if(this.world.gameplayV03){this.releaseCaveBossModels();this.releaseIdleV03Models();return;}
    if(this.world.release!=='moonforest-0.2'||this.loading||this.residentPending||this.manualTransformPending||this.mourningWarmPending||this.mourningWarmJob)return;
    const revision=this.revision,scene=this.world.scene,map=this.world.mapId;
    const current=()=>revision===this.revision&&scene===this.world.scene&&map===this.world.mapId&&!scene.isDisposed&&!this.loading&&!this.residentPending&&!this.manualTransformPending&&!this.mourningWarmPending&&!this.mourningWarmJob;
    const groups=[{pool:this.pool,models:this.models},{pool:this.wolfPool,models:this.wolfModels},...Object.values(this.regularWolves),{pool:this.goblinPool,models:this.goblinModels},{pool:this.elenaPool,models:this.elenaModels},{pool:this.mourningPool,models:this.mourningModels}];
    const preparation=createBossPreparation({label:'trim-dormant',incremental:true,isCurrent:current});
    try{this.poolTrim=await trimDormantEncounterPools(groups,{current,pause:()=>preparation.pause()});}
    catch(error){if(error.name!=='AbortError')throw error;}
  }
  nearestTarget(position) {
    let target = null, nearest = Infinity;
    for (const boss of this.encounters) {
      if (!canStrike(boss) || (boss.kind==='elena'&&!boss.engaged)) continue;
      const distance = Vector3.DistanceSquared(position, boss.actor.position);
      if (distance < nearest) { nearest = distance; target = boss; }
    }
    return target;
  }
  enableAmbientUpdates(){
    if(this.ambientUpdates)return;
    this.ambientUpdates=new AmbientMonsterUpdates(this.world);
    this.world.scene.onBeforeRenderObservable.add(()=>this.ambientUpdates.beforeDraw(this));
  }
  update(dt, player) {
    // Inactive (no foes on this map): the recorder must not read the last
    // active frame's cost as this frame's (2026-11-23: village seconds showed
    // the plains' near/far timings and foe counts).
    if (!this.active) {const p=this.profile;if(p){p.nearMs=p.farMs=p.separationMs=p.postMs=p.maxMs=0;p.near=p.far=p.engaged=0;p.maxKind=p.maxState=p.maxFrom='';p.navGridMs=p.navPathMs=0;}return;}
    this.currentPlayer=player;
    if(this.ambientUpdates){this.ambientUpdates.hasSleepers=false;this.ambientUpdates.view.prepare(this.world);}
    this.resumeManualTransforms();
    this.combat.update(dt, player, this.onDamage);
    this.updating = true;
    const updateToken=this.motionToken,generation=++updateToken.generation;
    // Optional far-actor update rate (an edition sets farUpdateInterval>1):
    // a living foe that is neither drawn (outside the render range) nor near
    // the player thinks and animates every Nth frame with the summed time.
    // Nothing visible changes; the AI sees the same elapsed seconds.
    const interval=this.farUpdateInterval>1?Math.floor(this.farUpdateInterval):1,frame=this.farUpdateFrame=(this.farUpdateFrame??0)+1;let slot=0;
    // Optional cost breakdown for the frame recorder (set by the diagnostics;
    // off it costs one branch per foe). Near = drawn or close, far = skipped-rate.
    const profile=this.profile,clock=profile?performance.now.bind(performance):null;
    if(profile){profile.nearMs=profile.farMs=profile.separationMs=profile.postMs=profile.maxMs=0;profile.near=profile.far=profile.engaged=0;profile.maxKind='';profile.maxState='';profile.maxFrom='';navigationWork.gridMs=navigationWork.pathMs=0;}
    for (const boss of this.encounters){
      let step=dt;slot++;
      // A story shot owns this actor (position, facing and clip): its own AI
      // must not also turn/move/re-clip it, or the two alternate frame by frame.
      if(boss.storyHold&&boss.active){if(boss.poseOwed===true)boss.payPose();if(boss.impactFlight){this.world.heavyImpacts.cancel(boss);boss.v14Air?.reset();}boss._ambientSleeping=false;boss._ambientPending=0;try{boss.storyHold(step);}catch(error){boss.storyHold=null;console.warn('[story hold]',error);}continue;}
      // An outside hold (BossEncounter.holdExternally: 0.3's Chain of Light) runs on the frame's own time.
      const held=boss.externalHold>0;if(held)boss.stepExternalHold(dt);
      const managed=!!(this.ambientUpdates&&boss.territoryState?.enabled&&boss.ambientUpdatePeriod);
      const keepCombatRate=this.ambientUpdates&&(boss.engaged===true||boss.territoryState?.phase==='watch'||boss.territoryState?.phase==='disengage'||activeTravelModes.has(boss.brain?.mode));
      const far=boss._far=!managed&&!keepCombatRate&&interval>1&&boss.active&&boss.renderVisible===false&&boss.brain?.hp>0&&!boss.grab?.active&&boss.actor&&(boss.actor.position.x-player.position.x)**2+(boss.actor.position.z-player.position.z)**2>FAR_UPDATE_DISTANCE**2;
      boss._unseen=false;
      if(managed){
        step=this.ambientUpdates.step(boss,player,dt,slot);
        if(step===null){boss._farSkipped=true;continue;}
      }
      if(far){
        boss._farDt=(boss._farDt??0)+dt;
        if((frame+slot)%interval){boss._farSkipped=true;continue;}
        step=Math.min(.1,boss._farDt);
      }
      boss._farDt=0;boss._farSkipped=false;
      const began=profile?clock():0,stateBefore=profile?boss.brain?.state:null;
      // What the slowest foe of the frame did (recorder only): path work, animations started, a wake from the off-screen pause.
      const navBefore=profile?navigationWork.gridMs+navigationWork.pathMs:0,animatablesBefore=profile?this.world.scene?._activeAnimatables?.length??0:0,wokeBefore=profile?!!boss._ambientWake:false,modeBefore=profile?boss.brain?.mode??'':'';
      boss._battleUpdateToken=updateToken;boss._ambientLogicalOnly=!!(managed&&boss._ambientSleeping);
      // prey (0.4, v03/militia/militia-prey.js): somebody of the village this foe has turned to, a stand-in with the player's fields.
      // Its blow met a guard: it checks for a moment and goes on (v03/blade-rules.js).
      if(boss.checked>0){boss.checked=Math.max(0,boss.checked-step);step*=CHECKED_RATE;}
      try{boss.update(step, boss.prey??player);}finally{boss._battleUpdateToken=null;boss._ambientLogicalOnly=false;boss._ambientWake=false;}
      if(held)boss.pinExternalHold();
      if(profile){const spent=clock()-began;if(far||boss._ambientSleeping){profile.farMs+=spent;profile.far++;}else{profile.nearMs+=spent;profile.near++;}if(boss.brain?.mode==='attack'||boss.brain?.mode==='chase'||boss.engaged)profile.engaged++;if(spent>profile.maxMs){profile.maxMs=spent;profile.maxKind=boss.summonKind??boss.kind??'';profile.maxFrom=stateBefore??'';profile.maxState=boss.brain?.state??'';profile.maxNavMs=navigationWork.gridMs+navigationWork.pathMs-navBefore;profile.maxAnimatables=(this.world.scene?._activeAnimatables?.length??0)-animatablesBefore;profile.maxWoke=wokeBefore;profile.maxFar=!!far;profile.maxModeFrom=modeBefore;profile.maxMode=boss.brain?.mode??'';}}
    }
    if(this.world.prefetchResources&&this.encounters.some(engagedSaint))this.preloadMourning({modelsOnly:this.encounters.some(manualElena)});
    const running=this.frameEncounters;while(running.length)running.pop(); // pop keeps the capacity (length=0 drops it)
    for(const boss of this.encounters)if(boss.active&&!boss.corpseGone&&!putAway(boss)){(boss.separationFrom??=new Vector3()).copyFrom(boss.actor.position);running.push(boss);}
    const separationBegan=profile?clock():0;
    // 0.3 keeps separationWorkspace (inspect) idle as before; its frames reuse frameSeparation instead of a new workspace each.
    if(running.length>1)separateBosses(running,this.combat.grabOwner,this.world.release==='moonforest-0.2'?this.separationWorkspace:this.frameSeparation);
    const postBegan=profile?clock():0;if(profile)profile.separationMs=postBegan-separationBegan;
    for(const boss of running){
      if(boss._farSkipped)continue;
      const position=boss.actor.position,navigation=boss.movementNavigation??this.world.navigation,terrain=this.world.terrain,proof=boss._reconciledMotion;
      // The normal map navigator and height field are deterministic for an
      // unchanged pose. Unknown implementations, stale tokens, subclass
      // movement and separation all keep the original second reconciliation.
      const unchanged=proof?.token===updateToken&&proof.generation===generation&&proof.actor===boss.actor&&proof.scene===this.world.scene&&proof.mapId===this.world.mapId&&proof.navigation===navigation&&proof.obstacles===navigation?.obstacles&&proof.cells===navigation?.cells&&proof.terrain===terrain&&proof.heights===terrain?.heights&&proof.size===terrain?.size&&proof.subdivisions===terrain?.subdivisions&&proof.radius===boss.radius&&position.x===proof.x&&position.y===proof.y&&position.z===proof.z&&position.x===boss.separationFrom.x&&position.y===boss.separationFrom.y&&position.z===boss.separationFrom.z&&stableMapCollision(navigation,terrain);
      if(!unchanged){navigation?.constrain(position,boss.separationFrom,boss.radius,enemyLimitAt(boss.separationFrom??position),boss.impactFlight?.over);if(boss.separationFrom)clampEnemyTravel(position,boss.separationFrom);terrain?.place(position);}
      boss.warningRing.update(position,boss.attackRange(boss.motionSpec(boss.brain.state)));
      if(proof){proof.token=proof.actor=proof.scene=proof.navigation=proof.obstacles=proof.cells=proof.terrain=proof.heights=null;}
    }
    if(profile){profile.postMs=clock()-postBegan;profile.navGridMs=navigationWork.gridMs;profile.navPathMs=navigationWork.pathMs;}
    this.updating = false; this.onChange(this);
  }
  poseAndContacts(player, result, sample, shield) {
    if (!this.active) return 0;
    let hitStop = 0, ran = false;
    const version = this.actionVersion;
    for (const boss of this.encounters) {
      // Far, undrawn foes (see update) have no contact with the player.
      if(!boss.active||boss.corpseGone||boss._far||(boss._ambientSleeping&&boss.ambientUpdatePeriod(player)>0))continue;
      // Put away for a told picture (v03/party/chapter-stage.js hush): not drawn, not thinking. All seventeen of the plains took their whole pose
      // here through every talk of chapter 2, 2 to 3 ms a frame on the S23 (record 2026-12-28), against .5 to 1 in ordinary play.
      if(putAway(boss)){ran=true;continue;}
      ran = true;
      const canceled = version !== this.actionVersion || this.grab.active;
      // A mauling owner needs the real frozen knockdown pose for its own bite
      // contact. Captured input never supplies a player weapon sample.
      const maulOwner=boss===this.combat.grabOwner&&boss.grab.maulHolding;
      boss._batchedPlayerAnchor = true;
      try {
        hitStop = Math.max(hitStop, boss.poseAndContacts(player, canceled&&!maulOwner ? { state: 'idle', actionId: null } : result, canceled ? null : sample, shield) || 0);
      } finally {
        boss._batchedPlayerAnchor = false;
      }
    }
    if (ran && !this.combat.grabOwner && !this.world.v03?.holdsPlayer) {
      if (!this.world.playerJumpSurfaces?.anchor(this.world, player.position)) this.world.terrain?.place(player.position);
      player.computeWorldMatrix(true);
    }
    return hitStop;
  }
  inspect() {
    return { active: this.active, loading: this.loading, count: this.encounters.length, living: this.livingCount,
      separation:this.separationWorkspace.inspect(),
      dormantPoolTrim:this.poolTrim??null,caveBossRelease:this.caveRelease??null,
      playerHp: this.playerHp, potions: this.potions.remaining, capturedBy: this.combat.grabOwner?.id ?? null,
      pooledModels: this.allPooled.length, modelLoads: this.models.loads,wolfModelLoads:this.wolfModels.loads,wolfCount:this.encounters.filter(b=>b.kind==='wolf'&&!b.summonKind).length,regularWolves:Object.fromEntries(Object.entries(this.regularWolves).map(([id,entry])=>[id,{count:this.encounters.filter(b=>b.summonKind===id).length,pooled:entry.pool.length,modelLoads:entry.models.loads}])), goblinModelLoads:this.goblinModels.loads,elenaModelLoads:this.elenaModels.loads,mourningModelLoads:this.mourningModels.loads,residentPhase:this.residentPhase,residentError:this.residentError??null,
      summonLimitPerKind:MAX_BOSSES,lastSummon:this.lastSummon??null,elenaCount:this.encounters.filter(b=>b.kind==='elena'&&b.phase===1).length,mourningCount:this.encounters.filter(b=>b.kind==='elena'&&b.phase===2).length,
      bearCount:this.encounters.filter(b=>b.kind==='bear').length,goblinCount:this.encounters.filter(b=>b.kind==='goblin').length,bosses: this.encounters.map(boss => boss.inspect()) };
  }
}
