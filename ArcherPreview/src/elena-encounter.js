import {Vector3} from '@babylonjs/core';
import {BossEncounter} from './boss-encounter.js';
import {DEATH_RAY_INTERVAL,ElenaBrain,ELENA_HOME,ELENA_SIZE,ELENA_SPELLS,MOURNING_MOVEMENT,MOURNING_SIZE,MOURNING_SIZE_SCALE,MOURNING_WALK_RATE,spellImpact} from './elena-spec.js';
import {createElenaContact} from './elena-style.js';
import {GroundSpellTelegraph,spellContains} from './elena-ground-magic.js';
import {shieldIntercepts} from './player-strikes.js';
import {applyHitFlash} from './hit-feedback.js';
import {hitScale} from './hit-scale.js';
import {ENEMY_ARENA_RADIUS} from './world-limits.js';
import {chooseElenaReposition} from './elena-reposition.js';
import {MourningLocomotion} from './mourning-locomotion.js';
import {chargeTouchesPlayer} from './elena-charge.js';
import {refreshPoseMatrices} from './pose-matrices.js';
import {playerDimensions} from './player-dimensions.js';
import {prepareBossShaders} from './boss-shader-warmup.js';
import {hasLineOfSight} from './combat-runtime-core.js';

export class ElenaEncounter extends BossEncounter {
  constructor(...args){super(...args);this.kind='elena';this.phase=1;this.home=ELENA_HOME;this.displayName='타락한 성녀 · 엘레나';this.radius=ELENA_SIZE.radius;this.stopDistance=ELENA_SIZE.stopDistance;this.separationRadius=ELENA_SIZE.separationRadius;this.sizeScale=ELENA_SIZE.scale;this.reviewFocusHeight=ELENA_SIZE.reviewFocusHeight;this.healthAnchor=new Vector3();this.engaged=false;this.motionRootTravel=false;}
  createBrain(durations){return new ElenaBrain(durations,{chapterMagic:this.world.edition==='moonforest-0.4'});}
  // 0.4's Fallen Saint in her robe (v03/fallen-boss.js): the cast's look, cloth and living face on this body. Everybody else is as before.
  // How she moves in the fight (0.4, v03/elena-motion.js): looks only. 0.3 never asks for that file.
  async prepareAssetAsync(preparation){await super.prepareAssetAsync?.(preparation);if(this.world.edition==='moonforest-0.4')this.motionKit??=await preparation.wait(import('./v03/elena-motion.js'),'elena-motion');if(this.phase===1&&this.config?.dress==='fallen'){this.dress=await preparation.wait(import('./v03/fallen-boss.js'),'elena-dress');this.outlineProfile=this.dress.outlineProfile;}}
  preparePaint(){if(this.phase===1&&this.dress)this.dress.paint(this.asset);else super.preparePaint();}
  async finishPaint(preparation){if(this.phase===1&&this.dress){await preparation.step('elena-dress',()=>this.dress.finish(this.asset,this.actor,this.config.scale));await preparation.step('elena-stance',()=>this.dress.stand?.(this.asset));}}
  async prepareAuxiliary(preparation){
    if(this.phase===1&&this.dress&&!this.life)await preparation.wait(this.lifeComing??=this.dress.enliven(this).then(life=>{this.life=life;this.lifeComing=null;}),'elena-life');
    if(!this.spell&&this.world.edition==='moonforest-0.4'){
      const {ChapterElenaMagic}=await preparation.wait(import('./v03/elena-chapter-magic.js'),'elena-magic');
      preparation.check();
      await preparation.step('elena-magic-meshes',()=>{this.spell=new ChapterElenaMagic(this.world,this.phase===2);});
    }
    this.spell??=new GroundSpellTelegraph(this.world);await this.spell.prepare(preparation);
    if(!this.contact)await preparation.step('contact-resources',()=>{this.contact=createElenaContact(this.world);this.contact.mesh.metadata={...this.contact.mesh.metadata,moonforestWarmMaterial:true};});
    if(!this.contact.prepared){await prepareBossShaders({meshes:[this.contact.mesh]},{preparation});preparation.check();this.contact.prepared=true;}
  }
  async summon(...args){if(this.loading)return;this.spell?.endFight?.();this.magicStopped=false;this.residentPoseDeferred=false;this.residentPosePrepared=false;await super.summon(...args);this.setActing();this.home={x:this.actor.position.x,z:this.actor.position.z};this.repositionTarget=null;this.locomotion?.reset();this.transformRequested=false;this.contact??=createElenaContact(this.world);if(this.phase===1)this.contact.mesh.scaling.set(ELENA_SIZE.contactScale,1,ELENA_SIZE.contactScale);this.spell??=new GroundSpellTelegraph(this.world);this.spell.reset();const ground=this.config.catalog?.find(c=>c.name===this.brain.idle)?.groundTrack;this.residentIdleGround=ground?.length&&ground.every(v=>v===ground[0])?ground[0]:null;}
  setActing(){
    const kit=this.motionKit;if(!kit||!this.carrier||!this.animator){this.acting=null;return;}
    if(!kit.elenaMotionOn()||this.phase===1&&!this.dress){this.acting?.reset();this.acting=null;return;}
    if(this.acting?.carrier!==this.carrier){this.acting=this.phase===2?kit.createWitchActing(this):kit.createSaintActing(this,{spellImpact});this.acting.carrier=this.carrier;}
    this.acting.reset();
  }
  healthBarPosition(){return this.healthAnchor.copyFrom(this.actor.position).addInPlaceFromFloats(0,ELENA_SIZE.bodyHeight+.3,0);}
  hide(){this.spell?.endFight?.();this.magicStopped=true;this.residentPoseDeferred=false;this.residentPosePrepared=false;this.brain?.cancelCast();if(this.phase===2)this.brain?.cancelMovement();super.hide();this.contact?.hide();this.spell?.reset();this.engaged=false;this.repositionTarget=null;this.chargeOrigin=null;this.locomotion?.reset();}
  updateRenderRange(camera){super.updateRenderRange(camera);if(this.renderVisible!==false&&this.fogVisible!==false)this.prepareVisiblePose();this.contact?.update(this.actor,this.active&&!this.corpseGone&&this.renderVisible!==false,this.death.opacity);}
  canDeferResidentPose(){
    // Only a settled, single-weight phase-one idle can be sampled absolutely.
    // Keep every moving/fighting/hit/death/review path and phase-two cloth live.
    const a=this.animator,b=this.brain,entry=a?.active?.get(b?.idle);
    return this.phase===1&&this.world.cave&&this.active&&!this.corpseGone&&!this.reviewMode&&!this.engaged&&b?.hp>0&&b.mode==='idle'&&b.state===b.idle&&!b.flash&&!b.stagger&&!this.transformRequested
      &&(this.renderVisible===false||this.fogVisible===false)&&Math.hypot(this.actor.position.x-this.home.x,this.actor.position.z-this.home.z)<=.12
      &&!this.pendingEvents.length&&!this.spell?.plan&&Number.isFinite(this.residentIdleGround)&&a.current===b.idle&&a.active.size===1&&entry?.weight===1&&entry.target===1&&entry.loop===true;
  }
  prepareVisiblePose({align=true}={}){
    if(!this.residentPoseDeferred||!this.active||this.corpseGone)return false;
    this.residentPoseDeferred=false;
    const a=this.animator,entry=a.active.get(this.residentPoseState),duration=a.durations[this.residentPoseState];
    entry.clipTime=duration>0?this.residentPoseTime%duration:0;
    // This path requires exactly one weight-1 idle. Direct sampling commits it
    // now; weighted goToFrame would wait for Babylon's late-animation binding.
    entry.group.goToFrame(entry.group.from+(duration>0?entry.clipTime/duration:0)*(entry.group.to-entry.group.from),false);
    if(align){super.alignPose();this.residentPosePrepared=true;}
    this.actor.markAsDirty();this.actor.computeWorldMatrix();this.carrier.markAsDirty();this.carrier.computeWorldMatrix();
    refreshPoseMatrices(this.poseNodes);return true;
  }
  alignPose(){if(this.residentPosePrepared){this.residentPosePrepared=false;return;}super.alignPose();}
  motionSpec(name){return this.brain?.mode==='attack'?this.brain.spell:ELENA_SPELLS.find(s=>s.name===name);}
  attackRange(spec){return spec?.range??1.35;}
  attackDamage(event){return event.damage;}
  get chargeDamage(){return this.brain?.chapterMagic?120:MOURNING_MOVEMENT.chargeDamage;}
  isHeavyAttack(){return false;}
  contactSeparation(){
    // Keep the real body contact reachable during a charge; the ordinary
    // 65 cm comfort gap otherwise pushes the boss away before it can hit.
    return this.phase===2&&this.brain.repositioning&&this.brain.moveKind==='charge'&&this.brain.time>=MOURNING_MOVEMENT.chargeWarning?this.radius+.3:super.contactSeparation();
  }
  movementPlan(player,result){
    if(this.phase===2){this.locomotion??=new MourningLocomotion();return this.locomotion.plan(this,player,result);}
    if(!this.brain.repositioning){this.repositionTarget=null;this.chargeOrigin=null;return super.movementPlan(player);}
    if(this.repositionSerial!==this.brain.serial||!this.repositionTarget){
      this.repositionSerial=this.brain.serial;this.routeState={};
      const options={phase:this.phase,turn:this.brain.nextSpell,radius:this.radius,navigation:this.movementNavigation,terrain:this.world.terrain,home:this.home};
      this.chargeOrigin=null;
      this.repositionTarget=chooseElenaReposition(this.actor.position,player.position,options);
    }
    const target=this.repositionTarget;
    if(!target||Math.hypot(target.x-this.actor.position.x,target.z-this.actor.position.z)<.16){
      this.brain.finishReposition();result.speed=0;return {target:this.actor.position,stopDistance:0,direct:true};
    }
    return {target,stopDistance:.12,direct:true};
  }
  poseAndContacts(player,result,sample,shield){
    if(this.renderVisible===false&&!this.engaged)return 0;
    if(this.residentPoseDeferred&&this.canDeferResidentPose()&&!sample){
      // Preserve the original idle's constant ground smoothing while omitting
      // bone/contact work. The current rig has a constant audited idle track.
      const level=this.residentIdleGround;
      this.groundHeight=level>this.groundHeight?level:this.groundHeight+(level-this.groundHeight)*(1-Math.exp(-18*this.dt));
      return 0;
    }
    this.prepareVisiblePose({align:false});
    const fire=this.pendingEvents.some(e=>e.kind==='ground'),serial=this.brain.serial;this.pendingEvents=this.pendingEvents.filter(e=>e.kind!=='ground');
    const stop=super.poseAndContacts(player,result,sample,shield);
    if(this.brain.hp<=0&&!this.magicStopped){this.magicStopped=true;this.spell?.endFight?.();}
    if(this.storyHold)return stop;
    if(this.active&&!this.corpseGone&&this.brain.hp>0&&this.playerAlive)this.spell?.poisonContact?.(this,result,player,shield);
    if(!this.spell||!this.active||this.corpseGone||this.brain.hp<=0||(!this.playerAlive&&!this.reviewMode)||this.brain.stagger||serial!==this.brain.serial){this.spell?.reset();return stop;}
    if(!this.reviewMode&&this.phase===2&&this.brain.repositioning&&this.brain.moveKind==='charge'&&this.chargeOrigin&&this.repositionTarget){
      const length=Math.hypot(this.repositionTarget.x-this.chargeOrigin.x,this.repositionTarget.z-this.chargeOrigin.z);
      this.spell.aim('charge:'+this.brain.serial,'corridor',this.chargeOrigin,this.repositionTarget,{range:Math.hypot(length+this.radius,this.radius),bossRadius:.1,halfWidth:this.radius,scale:MOURNING_SIZE_SCALE});
      this.spell.show(Math.min(this.brain.time,MOURNING_MOVEMENT.chargeWarning),MOURNING_MOVEMENT.chargeWarning,{flash:this.brain.time>=MOURNING_MOVEMENT.chargeWarning});
      if(this.brain.time>=MOURNING_MOVEMENT.chargeWarning){
        const clear=hasLineOfSight(this.world,this.actor.position,player.position);
        if(!this.chargeResolved&&clear&&chargeTouchesPlayer(this.spell.plan,this.chargePrevious??this.chargeOrigin,this.actor.position,player.position,{reach:this.radius,playerRadius:playerDimensions(player).spellRadius*hitScale.playerHurt})){
          // Consume the one contact even on dodge/block/invulnerability, so an
          // avoided charge cannot hit again when that protection ends.
          this.chargeResolved=true;
          const from=this.actor.position.add(new Vector3(0,1,0));
          this.receiveBossHit({damage:this.chargeDamage,bodyContact:true,shieldContact:shieldIntercepts(from,player.position.add(new Vector3(0,playerDimensions(player).guardHeight,0)),shield),action:result,source:this.chargeOrigin});
          // 0.3 from 30 %: the charge that struck ends there and the ring of loss follows at once
          // (Astra 0024: she ran on about 1.7 m first). ringDue is never set in 0.2.
          if(this.brain.ringDue&&this.brain.repositioning&&this.locomotion?.finish){this.locomotion.finish(this,result);return stop;}
        }
        this.chargePrevious?.copyFrom(this.actor.position);
      }
      return stop;
    }
    if(this.brain.mode!=='attack'){this.spell.reset();return stop;}
    const spec=this.brain.spell,origin=this.slamAdvance?.serial===this.brain.serial?this.slamAdvance.target:this.actor.position,aim=spec.self?origin:this.reviewMode?origin.add(new Vector3(Math.sin(this.actor.rotation.y)*6,0,Math.cos(this.actor.rotation.y)*6)):player.position;
    const multiRay=spec.magic==='ray'&&(spec.shots??1)>1;
    if(multiRay&&this.brain.impacted&&!fire){this.spell.reset();return stop;}
    const shotIndex=multiRay?Math.max(0,(this.brain.raysFired??0)-(fire?1:0)):0;
    const aimSerial=multiRay?`${this.brain.serial}:${shotIndex}`:this.brain.serial;
    if(!this.spell.plan||this.spell.serial!==aimSerial){
      if(multiRay&&shotIndex>0&&!this.reviewMode){
        const dx=aim.x-origin.x,dz=aim.z-origin.z;
        if(dx*dx+dz*dz>.0025){this.actor.rotation.y=Math.atan2(dx,dz);this.acting?.keep?.();}
      }
      this.spell.aim(aimSerial,spec.pattern,origin,aim,{range:spec.range,bossRadius:spec.magic==='ray'?Math.min(this.radius*.55,.85):this.radius+.3,
        scale:this.phase===2?MOURNING_SIZE_SCALE:1,halfWidth:spec.halfWidth,halfAngle:spec.halfAngle,targetRadius:spec.area,magic:spec.magic});
    }
    const warnDuration=multiRay&&shotIndex>0?DEATH_RAY_INTERVAL:this.brain.castWarningDuration;
    const warnElapsed=multiRay&&shotIndex>0?Math.max(0,this.brain.castWarningElapsed-(this.brain.castWarningDuration+(shotIndex-1)*DEATH_RAY_INTERVAL)):this.brain.castWarningElapsed;
    this.spell.show(warnElapsed,warnDuration,{flash:fire});
    if(spec.magic){
      if(fire)this.spell.pulse(this,player,result,shield,spec);
      return stop;
    }
    if(fire&&!this.spell.fired){
      this.spell.fired=true;
      const clear=hasLineOfSight(this.world,this.spell.plan.origin,player.position);
      if(!this.reviewMode&&clear&&spellContains(this.spell.plan,player.position,{radius:playerDimensions(player).spellRadius*hitScale.playerHurt})){
        // The enlarged witch's hand can pass above or behind a nearby player.
        // Her floor spell approaches from the boss, at the player's guard height.
        const source=this.phase===2?origin.add(new Vector3(0,playerDimensions(player).guardHeight,0)):this.nodes['mixamorig:RightHand'].getAbsolutePosition();
        this.receiveBossHit({damage:spec.damage,bodyContact:true,shieldContact:shieldIntercepts(source,player.position.add(new Vector3(0,playerDimensions(player).guardHeight,0)),shield),action:result,source});
      }
    }
    return stop;
  }
  update(dt,player){
    if(!this.active||this.corpseGone)return;
    this.residentPosePrepared=false;
    const dialoguePaused=this.dialoguePaused;
    if(this.spell?.advance){
      if(this.brain.hp>0&&this.playerAlive&&!dialoguePaused){this.magicStopped=false;this.spell.advance(dt,this,player);}
      else if(!dialoguePaused&&!this.magicStopped){this.magicStopped=true;this.spell.endFight();}
    }
    if(this.reviewMode){this.prepareVisiblePose({align:false});this.updateReview(dt,player);return;}
    if(this.brain.hp<=0||this.brain.stagger||dialoguePaused)this.spell?.reset();
    // Separate enter/leave distances so motion along the detection edge cannot
    // alternate returning home and attacking on adjacent frames.
    const slack=this.phase===2&&this.engaged?1.5:0;
    const p=this.actor.position,nearHome=Math.hypot(player.position.x-this.home.x,player.position.z-this.home.z)<(this.phase===2?MOURNING_SIZE.homeDetectionRange:12)+slack,detection=(this.phase===2?MOURNING_SIZE.engagementRange:8)+slack;
    this.engaged=this.brain.hp>0&&nearHome&&Vector3.DistanceSquared(p,player.position)<detection*detection;
    if(!this.canDeferResidentPose())this.prepareVisiblePose({align:false});
    if(this.engaged||['dead','down','recover'].includes(this.brain.mode)){super.update(dt,player);this.ring.isVisible=false;return;}
    // A resident must not run a whole-map path search or start boss music while
    // the player explores elsewhere. Return to the dwelling without teleporting.
    if(this.phase===2){this.brain.cancelMovement();this.locomotion?.cancel(this);this.repositionTarget=null;this.chargeOrigin=null;}
    this.dt=dt;this.player=player;this.pendingEvents=[];this.brain.flash=Math.max(0,this.brain.flash-dt);this.brain.stagger=Math.max(0,this.brain.stagger-dt);
    const dx=this.home.x-p.x,dz=this.home.z-p.z,distance=Math.hypot(dx,dz),walking=distance>.12;
    const state=walking?this.brain.walk:this.brain.idle;if(this.brain.state!==state)this.brain.start(state,walking?'move':'idle');
    this.brain.time+=dt;this.lastRoot=null;this.lastSerial=null;
    if(walking){
      const before=p.clone(),target=this.home;
      const waypoint=this.movementNavigation?.steer(p,target,this.radius,this.routeState??={},dt)??target;
      const x=waypoint.x-p.x,z=waypoint.z-p.z,d=Math.hypot(x,z),step=Math.min((this.phase===2?MOURNING_MOVEMENT.walkSpeed:1.1)*dt,d);
      if(d>.001){p.x+=x/d*step;p.z+=z/d*step;this.actor.rotation.y=Math.atan2(x,z);}
      this.movementNavigation?.constrain(p,before,this.radius,ENEMY_ARENA_RADIUS);this.world.terrain?.place(p);
    }
    if(this.phase===2)this.animator.gaitRate=MOURNING_MOVEMENT.walkSpeed/((this.config.motion?.baseWalkSpeed??.3368)*MOURNING_SIZE_SCALE);
    if(this.canDeferResidentPose()){this.residentPoseDeferred=true;this.residentPoseState=state;this.residentPoseTime=this.brain.time;}
    else{const options={clipTime:this.brain.time,actionId:this.brain.serial,loop:true,staggerRemaining:this.brain.stagger};this.animator.transition(this.acting?.show(options)??state,options);this.animator.update(dt);}
    this.ring.isVisible=false;applyHitFlash(this.asset.meshes,this.brain.flash,this.brain.flashDuration);
    this.spell?.reset();
  }
  updateDeath(dt){
    if(this.phase!==1||!this.onTransform){super.updateDeath(dt);return;}
    // Phase one does not grant a kill/reward. Keep its authored fall visible
    // until the next phase is ready; failed downloads never remove both actors.
    // transformDelay: 0.3's turn cut (v03/elena-fight.js) lets the reaching arms play first.
    if(!this.transformRequested&&this.brain.time>=(this.transformDelay??1.25)){this.transformRequested=true;this.onTransform(this);}
  }
  requestReviewCast(){if(this.reviewMode&&this.brain.hp>0&&this.brain.mode!=='attack'){this.brain.cast();return true;}return false;}
  updateReview(dt,player){
    this.dt=dt;this.player=player;this.engaged=false;
    const casting=this.brain.mode==='attack';
    const result=this.brain.update(dt,0,true,{manual:true});this.pendingEvents=result.events;
    const movement=this.reviewMovement??{x:0,z:0},length=Math.hypot(movement.x,movement.z),moving=!casting&&this.brain.mode!=='attack'&&length>.08;
    if(!casting&&this.brain.mode!=='attack'){
      const state=moving?this.brain.walk:this.brain.idle;if(this.brain.state!==state)this.brain.start(state,moving?'move':'idle');
      if(moving){const before=this.actor.position.clone(),speed=(this.phase===2?.673:1.1)*(movement.run?1.5:1);this.actor.position.x+=movement.x*speed*dt;this.actor.position.z+=movement.z*speed*dt;this.actor.rotation.y=Math.atan2(movement.x,movement.z);this.movementNavigation?.constrain(this.actor.position,before,this.radius,ENEMY_ARENA_RADIUS);this.world.terrain?.place(this.actor.position);}
    }
    this.animator.gaitRate=this.phase===2?(movement.run?3/MOURNING_SIZE_SCALE:MOURNING_WALK_RATE):(movement.run?3:2);
    const options={clipTime:this.brain.time,castVariant:this.brain.spell?.motion,actionId:this.brain.serial,loop:moving,staggerRemaining:this.brain.stagger};this.animator.transition(this.acting?.show(options)??this.brain.state,options);this.animator.update(dt);this.ring.isVisible=false;
  }
  // Phase one falls only to rise as the mourning witch (MourningElenaEncounter, phase 2): its fall is not the fight's end.
  get risesAgain(){return this.phase===1;}
  inspect(){return {...super.inspect(),phase:this.phase,name:this.displayName,pattern:this.brain?.spell?.pattern,movement:this.brain?.repositioning?this.brain.moveKind:null,locomotion:this.locomotion?.inspect(),chargeDamage:this.chargeDamage,chargeResolved:!!this.chargeResolved,castRate:this.brain?.attackPlaybackRate,sizeScale:this.sizeScale??1,bodyHeight:this.phase===2?MOURNING_SIZE.bodyHeight:ELENA_SIZE.bodyHeight,collisionRadius:this.radius,review:!!this.reviewMode,animation:this.animator.inspect?.()};}
}
