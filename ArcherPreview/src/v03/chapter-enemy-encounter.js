import {Color3, Matrix, MeshBuilder, Quaternion, Vector3, VertexBuffer} from '@babylonjs/core';
import {CharacterAnimator} from '../animation.js';
import {BossEncounter} from '../boss-encounter.js';
import {readBinaryMapContainer} from '../map-container.js';
import {instantiateBossModel} from '../boss-models.js';
import {enableEnemyFade} from '../enemy-death.js';
import {attachCharacterOutlinesAsync} from '../character-outlines.js';
import {createBossPreparation,bossPreparationCancelled} from '../boss-preparation.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {playerDimensions} from '../player-dimensions.js';
import {shieldIntercepts} from '../player-strikes.js';
import {initializeVillageMeshopt} from '../village-meshopt.js';
import {initializeVillageKtx2} from '../village-ktx2.js';
import {CHAPTER_MONSTER_MODELS} from './chapter-monster-models.js';
import {ChapterEnemyBrain,CHAPTER_COMBAT} from './chapter-enemy-brain.js';
import {mountEnemyWeapon} from './foe-weapons.js';
import {prepareSwordPrograms} from './sword-programs.js';
import {POISON,poisonPools} from './poison-pool.js';
import {xzDistance,angleDelta,computeFacingDot,sampleBoneCapsules,hasLineOfSight,createSightProbe,stepWatchConfirm} from '../combat-runtime-core.js';

const distance=xzDistance,sight=hasLineOfSight;
const noop=()=>{};
const UP=new Vector3(0,1,0),clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const WATCH_CONFIRM_SECONDS=.85;
// Off with ?animcache=0 for A/B comparison; chapter rigs have 5 complete 22-track TRS clips.
const CHAPTER_BINDING_CACHE=(()=>{try{return new URLSearchParams(globalThis.location?.search??'').get('animcache')!=='0';}catch{return true;}})();
// Hurt capsules: bone pair and radius as a share of the model height. The arrow tilt axis (rotate() normalizes it: a unit axis stays unchanged).
const HURT_PAIRS=[['Hips','Chest',.19],['Chest','Head',.16],['Thigh.L','Foot.L',.105],['Thigh.R','Foot.R',.105]];
const ARROW_TILT_AXIS=new Vector3(1,0,0);

async function loadChapterModel(scene,url,signal){
  if(typeof __MOONFOREST_PACKED_ARCHER__!=='undefined'&&__MOONFOREST_PACKED_ARCHER__&&url===CHAPTER_MONSTER_MODELS['goblin-archer'].url){
    await Promise.all([initializeVillageMeshopt(),initializeVillageKtx2()]);
  }else await initializeVillageKtx2();
  const response=await fetch(url,{signal,cache:'force-cache'});
  if(!response.ok)throw new Error('몬스터 모델을 열 수 없습니다. '+response.status);
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(signal.aborted)throw bossPreparationCancelled();
  return readBinaryMapContainer(scene,bytes,new URL('.',url).href,{signal,fileName:url.pathname.split('/').pop()});
}

// Keep only the palette weights and rest positions for the sole landmarks. After the
// frame renders, the same skin matrices that drew the body also place its HP bar.
const soleSamples=new WeakMap();
function readSoleSamples(body,vertices){
  const cached=soleSamples.get(body.geometry);if(cached)return cached;
  const positions=body.getVerticesData(VertexBuffer.PositionKind),joints=body.getVerticesData(VertexBuffer.MatricesIndicesKind),weights=body.getVerticesData(VertexBuffer.MatricesWeightsKind);
  if(!positions||!joints||!weights||vertices.some(i=>i>=body.getTotalVertices()))return null;
  const samples=vertices.map(index=>{
    const influences=[];
    for(let i=index*4;i<index*4+4;i++)if(weights[i]>0)influences.push({offset:joints[i]*16,weight:weights[i]});
    return {rest:Vector3.FromArray(positions,index*3),influences};
  });
  soleSamples.set(body.geometry,samples);return samples;
}
function makeSoleSampler(body,vertices){
  if(!body?.skeleton)return null;
  const samples=readSoleSamples(body,vertices);if(!samples)return null;
  const points=samples.map(()=>new Vector3()),skin=Matrix.Zero(),weighted=Matrix.Zero();
  return ()=>{
    const palette=body.skeleton.getTransformMatrices(body),world=body.getWorldMatrix();
    for(let i=0;i<samples.length;i++){
      const {rest,influences}=samples[i];skin.reset();
      for(const {offset,weight} of influences){
        Matrix.FromFloat32ArrayToRefScaled(palette,offset,weight,weighted);
        skin.addToSelf(weighted);
      }
      Vector3.TransformCoordinatesToRef(rest,skin,points[i]);
      Vector3.TransformCoordinatesToRef(points[i],world,points[i]);
    }
    return points;
  };
}

class ChapterEncounter extends BossEncounter {
  createBrain(durations){
    const brain=new ChapterEnemyBrain(this.profile,durations,this.kind);
    let hash=0;for(let i=0;i<(this.id?.length??0);i++)hash=(hash*31+this.id.charCodeAt(i))|0;
    brain.flankDir=(hash&1)?-1:1;
    brain.flankTimer=1.8+(Math.abs(hash)%14)*.15;
    return brain;
  }
  createAnimator(){return new CharacterAnimator(this.asset.animationGroups,this.config.animations,{bindingCacheSize:CHAPTER_BINDING_CACHE?Object.keys(this.config.animations).length:0});}
  alignPose(){
    // Fitted clips already include floor compensation at the hip. Re-apply watch neck/head
    // gaze after Babylon's animation pass so blending/late bindings never overwrite it.
    if(this.brain&&!this.brain.engaged&&!this.brain.returning&&this.brain.hp>0&&!this.brain.stagger&&this.brain.mode!=='down'&&this.brain.mode!=='recover')this.applyWatchGazePose();
  }
  motionSpec(){return this.brain.move;}
  attackRange(spec){return this.profile.reach*(spec?.reach??1);}
  attackDamage(event){return event?.damage??this.profile.damage;}
  isHeavyAttack(event){return event?.heavy??!!this.profile.heavy;}
  // One plan per foe, rewritten each call: BossEncounter.update reads it at once and keeps none of it.
  movementPlan(player,result){
    const plan=this.chapterMotion??={target:null,stopDistance:0,direct:undefined};
    if(this.brain.move?.step&&result.speed>0){
      // Commit the lunge to the facing chosen at wind-up; a sidestep can evade it.
      const target=this.lungeTarget??=new Vector3();
      target.copyFrom(this.actor.position);target.x+=Math.sin(this.actor.rotation.y);target.z+=Math.cos(this.actor.rotation.y);
      plan.target=target;plan.stopDistance=0;plan.direct=true;return plan;
    }
    if(this.brain.returning){plan.target=this.spawn;plan.stopDistance=.10;plan.direct=undefined;return plan;}
    if(result?.retreat){
      const away=this.retreatTarget??=new Vector3(),p=this.actor.position;
      let dx=p.x-player.position.x,dz=p.z-player.position.z,len=Math.hypot(dx,dz);
      if(len<1e-4){dx=-Math.sin(this.actor.rotation.y);dz=-Math.cos(this.actor.rotation.y);len=1;}
      away.set(p.x+dx/len*4.2,p.y,p.z+dz/len*4.2);
      plan.target=away;plan.stopDistance=.15;plan.direct=undefined;return plan;
    }
    if(result?.strafe){
      const flank=this.flankTarget??=new Vector3(),p=this.actor.position;
      const dx=player.position.x-p.x,dz=player.position.z-p.z,len=Math.hypot(dx,dz)||1;
      const rx=dx/len,rz=dz/len,tx=-rz*result.strafe,tz=rx*result.strafe;
      const radial=Math.max(-1,Math.min(1,len-(this.profile.reach+1.65)));
      flank.set(p.x+tx*2.2+rx*radial*.8,p.y,p.z+tz*2.2+rz*radial*.8);
      plan.target=flank;plan.stopDistance=.05;plan.direct=undefined;return plan;
    }
    plan.target=player.position;plan.stopDistance=this.brain.hasSight?this.profile.reach*.86:.15;plan.direct=undefined;return plan;
  }
  skillHurtCapsule(){return null;}
  // One capsule set per foe, rewritten in place each call (each end copied before the next bone is read).
  // Every reader (melee gate, hit-marks, sword-wave, player-melee-aim) uses it within its own call.
  hurtCapsules(){
    return sampleBoneCapsules(this.nodes,HURT_PAIRS,this.model.height,this.chapterHurtState??={});
  }
  damageNumberPosition(){this.damageAnchor.copyFrom(this.nodes.Chest.getAbsolutePosition());this.damageAnchor.y+=.24;return this.damageAnchor;}
  // 0.3 hit numbers start just over the chest (U53); its own bones, not the mixamorig ones.
  damageNumberNear(){this.nearAnchor??=new Vector3();this.nearAnchor.copyFrom(this.nodes.Chest.getAbsolutePosition());this.nearAnchor.y+=.1;return this.nearAnchor;}
  healthBarPosition(){this.healthAnchor.copyFrom(this.actor.position);this.healthAnchor.y+=this.model.height+.12;return this.healthAnchor;}
  // One slot per foe: poseAndContacts reads it within the same event.
  attackContactPoints(){const out=this.handContact??=[null];out[0]=this.nodes['Hand.R'].getAbsolutePosition();return out;}
  attackBodyContact(event){
    const target=this.player.position, p=this.actor.position;
    return computeFacingDot(p,this.actor.rotation.y,target)>(event?.facing??.50)&&Math.abs(target.y-p.y)<this.model.height*.72;
  }
  async prepareAuxiliary(job){
    if(this.model.soleVertices&&!this.healthFootprint){
      const body=this.asset.meshes.find(mesh=>mesh.name===this.kind+'-body');
      this.healthFootprint=makeSoleSampler(body,this.model.soleVertices);
    }
    if(!this.weapon&&this.kind!=='zombie'){
      this.weapon=this.mountWeapon(this.world.scene,this.asset,this.kind);
      if(!await job.wait(this.weapon.ready,'chapter-weapon'))throw new Error('몬스터 무기를 손에 부착하지 못했습니다. '+this.kind);
      this.weaponTipNode=this.weapon.tip??null;
      const held=this.asset.transformNodes.flatMap(node=>node.name==='Hand.R'||node.name==='Hand.L'?node.getChildMeshes(false):[]).filter(mesh=>mesh.name===this.kind+'-held-weapon');
      if(held.length){
        this.world.lighting?.registerMeshes(held);
        for(const mesh of held)mesh.metadata={...mesh.metadata,moonforestAlphaWarm:true};
        const equipment={meshes:held};
        await attachCharacterOutlinesAsync(equipment,this.outlineProfile,job);
        enableEnemyFade(equipment);
        await prepareModelShaders(equipment,{preparation:job,shadows:this.world.shadows,keepPrograms:this.keepPreparedPrograms,instanceProgramOwner:this.instanceProgramOwner});
        this.asset.meshes.push(...held);
        for(const mesh of held)this.deathVisibility.push([mesh,mesh.visibility]);
      }
    }
    if(!this.profile.missile||this.bolt)return;
    const arrow=this.profile.missile==='arrow',scene=this.world.scene;
    this.bolt=arrow?MeshBuilder.CreateCylinder('goblin-arrow',{height:.78,diameterTop:.008,diameterBottom:.028,tessellation:6},scene):
      MeshBuilder.CreateSphere('shaman-ember',{diameter:.28,segments:8},scene);
    this.bolt.isPickable=false;this.bolt.isVisible=false;this.bolt.material=this.ring.material;
    // The shaman's spell is poison now (2026-12-08): a green-violet glob that leaves a pool (poison-pool.js).
    this.bolt.material.emissiveColor=arrow?new Color3(1,.76,.34):new Color3(.45,.98,.28);
    // The battle's post-separation reconciliation updates every warning ring
    // at the actor's feet. Ranged attacks indicate the locked destination.
    const update=this.warningRing.update;
    this.warningRing.update=()=>update(this.aim,arrow?.42:1.05);
    await prepareModelShaders({meshes:[this.bolt]},{preparation:job,keepPrograms:this.keepPreparedPrograms});
    // The pool's two shaders are requested here, behind the loading cover, and not awaited
    // (a disc that is not yet visible never reports ready to the shader warm-up).
    if(!arrow){this.poison=poisonPools(scene).retain();this.poison.warm();}
  }
  ambientUpdatePeriod(player){
    const b=this.brain,p=player?.position,a=this.actor?.position;
    if(!p||!a||!b||!b.hp||b.engaged||b.returning||b.stagger||this.flying||b.mode!=='idle')return 0;
    return (a.x-p.x)**2+(a.z-p.z)**2>144&&(this.home.x-p.x)**2+(this.home.z-p.z)**2>(this.home.radius+1)**2?1:0;
  }
  update(dt,player){
    if(!this.active||this.corpseGone)return;
    if(this.riseRemaining>0){
      this.dt=dt;this.player=player;this.pendingEvents.length=0;
      this.riseRemaining=Math.max(0,this.riseRemaining-dt);
      this.carrier.position.y=-this.model.height*(this.riseRemaining/.85)**2;
      return;
    }
    const b=this.brain, p=this.actor.position, toHome=distance(this.home,player.position),toPlayer=distance(p,player.position);
    this.restoreWatchGaze();
    if(b.move?.guard){
      const yaw=this.actor.rotation.y;
      b.guardFacing=(player.position.x-p.x)*Math.sin(yaw)+(player.position.z-p.z)*Math.cos(yaw)>=toPlayer*.4;
    }
    const dialoguePaused=this.dialoguePaused;
    if(b.hp>0){
      if(b.engaged&&toHome>this.home.radius){b.engaged=false;b.returning=true;this.watchConfirm=0;}
      if(b.returning&&distance(p,this.spawn)<.2)b.returning=false;
      this.sightProbe??=createSightProbe({interval:.1,moveThreshold:.55});
      const target=player.position;
      const inWatchZone=toHome<=this.home.radius||toPlayer<=this.home.radius;
      const movingOrFighting=b.engaged||b.returning||b.stagger||b.mode!=='idle';
      b.hasSight=this.sightProbe.sample(dt,{world:this.world,actorPos:p,targetPos:target,inWatchZone,dynamic:movingOrFighting});
      if(!b.engaged&&!b.returning){
        if(dialoguePaused){
          this.watchConfirm=0;
        }else{
          const withinCombat=Math.min(toHome,toPlayer)<=this.home.combatRadius;
          const confirmTime=this.id?.startsWith?.('wave-')?0:WATCH_CONFIRM_SECONDS;
          const step=stepWatchConfirm(this.watchConfirm,dt,{hasSight:b.hasSight,withinCombat,confirmSeconds:confirmTime});
          this.watchConfirm=step.timer;
          if(step.confirmed){
            b.engaged=true;
            // Transition straight into combat readiness once confirmed inside combatRadius.
            b.wait=Math.min(b.wait??.35,.15);
            if(this.watchGaze)this.watchGaze.yaw=this.watchGaze.pitch=0;
          }
        }
      }else this.watchConfirm=0;
      this.territoryState.phase=b.engaged?'combat':b.returning?'return':(inWatchZone&&b.hasSight?'watch':'ambient');
    }else this.territoryState.phase='ambient';
    this.engaged=this.territoryState.engaged=b.engaged;
    if(!b.engaged&&!b.returning&&b.hp>0&&!b.stagger&&b.mode!=='down'&&b.mode!=='recover'){
      this.pendingEvents.length=0;this.dt=dt;this.player=player;
      const watching=this.territoryState.phase==='watch';
      if(watching){
        // Keep the body planted in alert stance unless the player circles far behind;
        // neck and head smoothly track the player's movement (2026-12-04).
        const wantYaw=Math.atan2(player.position.x-p.x,player.position.z-p.z);
        const diff=angleDelta(wantYaw,this.actor.rotation.y);
        if(Math.abs(diff)>1.15){
          this.actor.rotation.y+=Math.sign(diff)*Math.min(Math.abs(diff)-1.05,1.35*Math.max(0,dt));
        }
      }
      b.update(dt,toPlayer,false);
      // CharacterAnimator.transition destructures its options: one object per foe.
      if(this.renderVisible!==false&&!this._ambientLogicalOnly){
        const motion=this.idleMotion??={clipTime:0,actionId:null,loop:true};
        motion.clipTime=b.time;motion.actionId=b.serial;
        this.animator.transition(b.state,motion);
        this.animator.update(this._ambientWake?Math.max(.2,dt):dt);
        this.applyWatchGaze(dt,player,watching);
      }
      this.ring.isVisible=false;this.cancelShot();return;
    }
    const serial=b.serial;
    super.update(dt,player);
    if(!this.bolt||this.corpseGone)return;
    if(!b.hp){this.cancelShot();this.poison?.release(this);this.ring.isVisible=false;return;}
    if(dialoguePaused){this.cancelShot();this.pendingEvents.length=0;this.ring.isVisible=false;return;}
    this.poison?.update(dt,player);
    if(b.mode==='attack'&&b.serial!==serial)this.aim.copyFrom(player.position);
    for(const event of this.pendingEvents)if(event.kind===this.profile.missile&&!this.flying)this.launch();
    this.pendingEvents.length=0;
    if(this.flying)this.advanceShot(dt,player);
    // 0.3 and 0.4 show the way of the blow instead (foresight-fx.js); the old circle doubled it.
    this.ring.isVisible=!this.world.gameplayV03&&(!!this.flying||(b.mode==='attack'&&!b.impacted&&!b.stagger));
    if(this.ring.isVisible)this.warningRing.update();
  }
  restoreWatchGaze(){
    const g=this.watchGaze;if(!g||!g.applied)return;
    if(g.neck?.rotationQuaternion&&(!g.neckApplied||g.neck.rotationQuaternion.equalsWithEpsilon(g.neckApplied,1e-6)))g.neck.rotationQuaternion.copyFrom(g.neckOrig);
    if(g.head?.rotationQuaternion&&(!g.headApplied||g.head.rotationQuaternion.equalsWithEpsilon(g.headApplied,1e-6)))g.head.rotationQuaternion.copyFrom(g.headOrig);
    g.applied=false;
  }
  applyWatchGaze(dt,player,watching){
    const neck=this.nodes?.Neck,head=this.nodes?.Head;
    if(!head?.rotationQuaternion||!head.parent)return;
    const g=this.watchGaze??={neck,head,neckOrig:Quaternion.Identity(),headOrig:Quaternion.Identity(),neckApplied:Quaternion.Identity(),headApplied:Quaternion.Identity(),yaw:0,pitch:0,applied:false,
      delta:Quaternion.Identity(),world:Quaternion.Identity(),parent:Quaternion.Identity(),desired:Quaternion.Identity(),local:Quaternion.Identity(),right:new Vector3()};
    let wantYaw=0,wantPitch=0;
    if(watching&&player?.position){
      this.actor.computeWorldMatrix(true);head.computeWorldMatrix(true);
      const p=head.getAbsolutePosition(),tp=player.position;
      const dx=tp.x-p.x,dz=tp.z-p.z,horiz=Math.hypot(dx,dz);
      if(horiz>.05){
        wantYaw=clamp(angleDelta(Math.atan2(dx,dz),this.actor.rotation.y),-.96,.96);
        wantPitch=clamp(Math.atan2(tp.y+playerDimensions(player).bodyAimHeight-p.y,horiz),-.26,.26);
      }
    }
    const blend=1-Math.exp(-Math.max(0,dt)*6.5);
    g.yaw+=(wantYaw-g.yaw)*blend;g.pitch+=(wantPitch-g.pitch)*blend;
    if(Math.abs(g.yaw)<.005&&Math.abs(g.pitch)<.005){g.yaw=g.pitch=0;return;}
    this.applyWatchGazePose();
  }
  applyWatchGazePose(){
    const g=this.watchGaze;
    if(!g||(Math.abs(g.yaw)<.005&&Math.abs(g.pitch)<.005))return;
    const neck=g.neck,head=g.head;
    if(!head?.rotationQuaternion||!head.parent)return;
    if(g.applied)this.restoreWatchGaze();
    if(neck?.rotationQuaternion)g.neckOrig.copyFrom(neck.rotationQuaternion);
    g.headOrig.copyFrom(head.rotationQuaternion);
    const rotate=(node,axis,rad)=>{
      if(!node?.rotationQuaternion||!node.parent||Math.abs(rad)<1e-6)return;
      node.computeWorldMatrix(true);g.world.copyFrom(node.absoluteRotationQuaternion);
      Quaternion.RotationAxisToRef(axis,rad,g.delta);g.delta.multiplyToRef(g.world,g.desired);
      node.parent.computeWorldMatrix(true);g.parent.copyFrom(node.parent.absoluteRotationQuaternion).conjugateInPlace();
      g.parent.multiplyToRef(g.desired,g.local);node.rotationQuaternion.copyFrom(g.local).normalize();
      node.markAsDirty();
    };
    const faceYaw=this.actor.rotation.y+g.yaw;
    g.right.set(Math.cos(faceYaw),0,-Math.sin(faceYaw));
    if(neck?.rotationQuaternion){
      rotate(neck,UP,g.yaw*.38);rotate(neck,g.right,-g.pitch*.38);
      neck.computeWorldMatrix(true);
      g.neckApplied.copyFrom(neck.rotationQuaternion);
    }
    rotate(head,UP,g.yaw*(neck?.rotationQuaternion?.62:1));
    rotate(head,g.right,-g.pitch*(neck?.rotationQuaternion?.62:1));
    head.computeWorldMatrix(true);
    g.headApplied.copyFrom(head.rotationQuaternion);
    g.applied=true;
  }
  resetToHome(){
    const b=this.brain;if(!this.active||this.corpseGone||!b||b.hp<=0)return false;
    this.restoreWatchGaze();
    this.cancelShot();this.ring.isVisible=false;this.pendingEvents.length=0;this.gate.reset();
    b.hp=b.maxHp;b.engaged=false;b.returning=false;b.stagger=0;b.flash=0;b.heavyPoiseHits=0;b.downHold=0;b.change('idle','idle');
    this.watchConfirm=0;this.engaged=false;
    this.territoryState.engaged=false;this.territoryState.phase='ambient';
    this.knockVelocity?.setAll?.(0);this.knockTurn=null;this.bossReaction?.reset?.();
    if(this.actor){
      this.actor.position.copyFrom(this.spawn);
      this.world.terrain?.place?.(this.actor.position);
      if(Number.isFinite(this.spawnYaw))this.actor.rotation.y=this.spawnYaw;
      this.actor.computeWorldMatrix(true);
    }
    if(this.watchGaze)this.watchGaze.yaw=this.watchGaze.pitch=0;
    return true;
  }
  hide(){this.restoreWatchGaze();this.cancelShot();this.poison?.release(this);super.hide();}
  // A tick of the shaman's poison pool: a little damage, no flinch, no shove, no invulnerable window.
  poisonPlayer(damage){
    if(this.externalHold>0||this.dialoguePaused||!this.playerAlive||!this.player)return;
    const before=this.playerHp;this.playerHp=Math.max(0,before-damage);
    if(this.playerHp<before)this.combat.onPlayerDamaged?.({dot:true});
    // Twice a second at most: a fresh point, as hitPlayer gives (the number may keep it).
    this.onDamage(this.player.position.add(new Vector3(0,playerDimensions(this.player).feedbackHeight,0)),`−${damage}`,false,'player',0,false,null,this);this.onChange(this);
  }
  cancelShot(){
    if(this.bolt)this.bolt.isVisible=false;
    this.flying=false;this.shotHit=false;
  }
  launch(){
    this.origin.copyFrom(this.actor.position);this.origin.y+=this.model.height*.73;
    this.endpoint.copyFrom(this.aim);
    if(this.profile.missile==='arrow')this.endpoint.y+=playerDimensions(this.player).bodyAimHeight;
    else this.endpoint.y+=.08;
    if(!sight(this.world,this.origin,this.endpoint))return;
    this.bolt.position.copyFrom(this.origin);this.bolt.isVisible=true;this.flying=true;this.shotTime=0;
    this.flightSeconds=Math.max(.12,Vector3.Distance(this.origin,this.endpoint)/this.profile.velocity);
    if(this.profile.missile==='arrow'){
      this.bolt.lookAt(this.endpoint);
      this.bolt.rotate(ARROW_TILT_AXIS,Math.PI/2);
    }else{
      this.world?.v03?.onShamanLaunch?.(this.origin,this.endpoint);
    }
  }
  advanceShot(dt,player){
    const old=this.previousShot.copyFrom(this.bolt.position);
    this.shotTime+=dt;const t=Math.min(1,this.shotTime/this.flightSeconds);
    Vector3.LerpToRef(this.origin,this.endpoint,t,this.bolt.position);
    const pos=this.bolt.position,arrow=this.profile.missile==='arrow';
    if(arrow)pos.y+=.32*t*(1-t);
    else{
      pos.y+=2.8*t*(1-t);
      const pulse=.88+.22*Math.sin(this.shotTime*18);
      this.bolt.scaling.setAll(pulse);
    }
    if(!sight(this.world,old,pos)){this.cancelShot();return;}
    this.shotAim.copyFrom(player.position);this.shotAim.y+=playerDimensions(player).bodyAimHeight;
    if(arrow){
      const dx=pos.x-old.x,dy=pos.y-old.y,dz=pos.z-old.z,len=dx*dx+dy*dy+dz*dz;
      const k=len?Math.min(1,Math.max(0,((this.shotAim.x-old.x)*dx+(this.shotAim.y-old.y)*dy+(this.shotAim.z-old.z)*dz)/len)):0;
      this.shotHit=Math.hypot(old.x+dx*k-this.shotAim.x,old.z+dz*k-this.shotAim.z)<.37&&Math.abs(old.y+dy*k-this.shotAim.y)<.57;
    }else if(t===1){
      this.shotHit=distance(pos,player.position)<=1.05&&Math.abs(pos.y-player.position.y)<1.15;
      const slot=this.poison?.spawn(this,this.aim.x,this.aim.y,this.aim.z);
      if(slot&&this.world?.v03?.onShamanPoisonLand?.(this.aim,POISON.radius*1.2,POISON.seconds)===true)this.poison?.hideSlotVisual?.(slot);
    }
    if(t===1||this.shotHit){this.bolt.isVisible=false;this.flying=false;}
  }
  poseAndContacts(player,action,sample,shield){
    // Dormant, distant actors have no possible blade/actor contact. The
    // parent's render, navigation and culling continue to own their transforms.
    if(!this.brain.engaged&&!this.brain.returning&&distance(this.actor.position,player.position)>4&&
       !this.gate.pending.length&&!sample?.radialAttack?.contains(this.actor.position,this.world.navigation)){
      // Preserve post-animation neck/head watch gaze across the full outer watch ring (4-13 m).
      if(this.territoryState?.phase==='watch'||(this.watchGaze&&(Math.abs(this.watchGaze.yaw)>=.005||Math.abs(this.watchGaze.pitch)>=.005)))this.alignPose();
      return 0;
    }
    const stop=super.poseAndContacts(player,action,sample,shield);
    if(this.shotHit){
      this.shotHit=false;
      if(this.prey)this.prey.shotBy(this);
      else if(this.brain.hp>0&&sight(this.world,this.origin,player.position))this.receiveBossHit({
        source:this.origin,damage:this.profile.damage,push:this.profile.push,action,bodyContact:true,shieldContact:shieldIntercepts(this.origin,this.shotAim,shield)
      });
    }
    return stop;
  }
}

// Camp foes spawn when the player comes within 25 m, in play. Their kinds are
// warmed behind the loading cover instead (warm, 2026-11-27: the S23 20-minute
// record built goblin/ghoul/zombie programs 22 times in play, up to 129 ms each).
// keepPrograms: in-play foes also hand their programs to the 96-slot keep. A warm
// foe always does: a disposed foe's programs go one frame later (DrawWrapper ->
// onEndFrameObservable -> Effect.dispose), and the old "they survive anyway" was a
// Node test that rendered no frame. Record 2026-11-30 (PC cave): the zombie warmed
// behind the cover built its 4 body programs again in play, 8-9 ms each.
export function createChapterEnemyFactory({world,battle,onDefeat=noop,loadModel=loadChapterModel,mountWeapon=mountEnemyWeapon,incremental=true,keepPrograms=false}){
  const scene=world.scene, sources=new Map(), handles=new Set(), held=new Map();let retired=false,next=0;
  function acquire(kind){
    let entry=sources.get(kind);
    if(!entry){
      entry={users:0,demand:0,source:null,controller:new AbortController(),materials:new Set()};
      sources.set(kind,entry);
      entry.ready=Promise.resolve().then(()=>loadModel(scene,CHAPTER_MONSTER_MODELS[kind].url,entry.controller.signal)).then(source=>{
        if(!entry.demand||retired||scene.isDisposed){source.dispose();throw bossPreparationCancelled();}
        for(const group of source.animationGroups)group.stop();
        entry.source=source;return source;
      });
    }
    entry.demand++;entry.users++;return entry;
  }
  function release(kind,entry){
    if(--entry.users)return;
    entry.controller.abort();
    if(sources.get(kind)===entry)sources.delete(kind);
    for(const material of entry.materials)material.dispose(false,false);
    entry.materials.clear();entry.source?.dispose();
  }
  // Holds a kind's source model for the visit: foes that leave and come back
  // (39 m / 25 m) are clones again, not a new download and decode.
  function hold(kind){
    if(retired)return;
    if(held.has(kind))return held.get(kind);
    const entry=acquire(kind);let released=false;
    const drop=()=>{if(released)return;released=true;held.delete(kind);
      if(--entry.demand===0){if(sources.get(kind)===entry)sources.delete(kind);entry.controller.abort();}
      release(kind,entry);};
    held.set(kind,drop);
    entry.ready.catch(drop);
    return drop;
  }
  // Behind the loading cover: one hidden foe per kind runs the whole spawn
  // preparation (paint, outline, fade, instance and shadow variants, weapon,
  // missile) and is freed again; its programs stay (keepPrograms).
  async function warm(kinds,{isCurrent=()=>true}={}){
    const done=[];
    for(const kind of new Set(kinds)){
      if(retired||!isCurrent()||scene.isDisposed)break;
      if(!CHAPTER_MONSTER_MODELS[kind]||!CHAPTER_COMBAT[kind])continue;
      const drop=hold(kind);
      const handle=await create({kind,id:'chapter-warm-'+kind,x:0,z:0,isCurrent,warmOnly:true}).catch(error=>{if(error?.name!=='AbortError')console.warn('[MoonForest] chapter warm '+kind,error);return null;});
      if(handle){
        // The same weapon without shadows, solid and fading, alone and as one of several: the frame guard may take the shadows away in the middle of the
        // fight, and then all of these were made in one frame (S23 record 2026-12-26, 425 ms).
        const held=handle.encounter.asset?.meshes?.filter(mesh=>mesh.name===kind+'-held-weapon')??[],was=held.map(mesh=>mesh.visibility);
        try{for(const value of [.5,1]){for(const mesh of held)mesh.visibility=value;await prepareSwordPrograms(held,{current:()=>!retired&&isCurrent()});}}
        catch{/* they are made when they are needed */}
        finally{held.forEach((mesh,i)=>{if(!mesh.isDisposed?.())mesh.visibility=was[i];});}
        handle.dispose();done.push(kind);
      }
      else drop?.();
    }
    return done;
  }
  async function create({kind,id='chapter-foe-'+(++next),x,z,yaw=0,home={},player,isCurrent=()=>true,warmOnly=false,emerge=false,onKill=onDefeat}){
    if(retired||!isCurrent()||scene.isDisposed)throw bossPreparationCancelled();
    const model=CHAPTER_MONSTER_MODELS[kind],profile=CHAPTER_COMBAT[kind];
    if(!model||!profile)throw new Error('Unknown chapter enemy '+kind);
    const entry=acquire(kind);let disposed=false,delivered=false,prepared=false,owned=null;
    const valid=()=>!disposed&&!retired&&world.scene===scene&&!scene.isDisposed&&isCurrent();
    const preparation=createBossPreparation({label:'chapter-foe',scene,isCurrent:valid,incremental});
    const enc=new ChapterEncounter(world,b=>battle.bossChanged?.(b),battle.onDamage??noop,(...args)=>battle.playerHit?.(...args),{
      combat:battle.combat,
      loadAsset:async()=>{
        // Settle asset acquisition on cancellation even if the source loader
        // never responds. Disposing the encounter can then release the source.
        const source=await preparation.wait(entry.ready,'chapter-foe-source');
        // A source load settles in its last texture's KTX completion task: clone in a task of its own (boss-models.js).
        if(preparation.incremental)await preparation.nextFrame();
        if(warmOnly&&kind==='goblin-archer'&&world.mapId==='monster-forest')enc.instanceProgramOwner=source.meshes.find(mesh=>mesh.getTotalVertices?.()>0);
        await preparation.step('chapter-foe-clone',()=>{owned=instantiateBossModel(source);});preparation.check();
        const catalog=Object.keys(model.clips).map(name=>({name,fps:1,rootTrack:[[0,0,0]]}));
        return {asset:owned,config:{scale:model.scale??1,catalog,animations:model.clips}};
      },
      onDefeat:event=>{if(valid()&&!delivered){delivered=true;onKill({...event,id,kind});}}
    });
    Object.assign(enc,{id,kind,outlineProfile:'chapter-foe',developmentActor:true,minorEnemy:!profile.boss,displayName:profile.name,
      model,profile,mountWeapon,keepPreparedPrograms:keepPrograms||warmOnly,radius:model.height*.205,separationRadius:model.height*.25,
      spawn:new Vector3(x,0,z),spawnYaw:yaw,home:{x:home.x??x,z:home.z??z,radius:home.radius??13,combatRadius:home.combatRadius??7.2},
      territoryState:{enabled:true,engaged:false,phase:'ambient'},watchConfirm:0,sightProbe:createSightProbe({interval:.1,moveThreshold:.55}),healthAnchor:new Vector3(),aim:new Vector3(x,0,z),
      origin:new Vector3(),endpoint:new Vector3(),previousShot:new Vector3(),shotAim:new Vector3()});
    function free(){
      enc.instanceProgramOwner=null;
      enc.weapon?.dispose();enc.bolt?.dispose();
      if(enc.poison){enc.poison.release(enc);enc.poison.unuse();enc.poison=null;}
      enc.animator?.dispose();enc.ring?.material?.dispose();enc.ring?.dispose();
      const asset=owned??enc.asset;
      for(const mesh of asset?.meshes??[])if(mesh.material?.metadata?.moonforestMonsterToon)entry.materials.add(mesh.material);
      enc.actor?.dispose(false,false);
      for(const group of asset?.animationGroups??[])group.dispose();
      for(const node of [...(asset?.meshes??[]),...(asset?.transformNodes??[])])if(!node.isDisposed())node.dispose();
      for(const skeleton of asset?.skeletons??[])skeleton.dispose();
      release(kind,entry);
    }
    const handle={encounter:enc,dispose(){
      if(disposed)return;disposed=true;preparation.cancel();handles.delete(handle);
      const at=battle.encounters.indexOf(enc);if(at>=0)battle.encounters.splice(at,1);
      const pool=battle.developmentPool,index=pool?.indexOf(enc)??-1;if(index>=0)pool.splice(index,1);
      battle.active=battle.encounters.some(b=>b.active);
      if(enc.active)enc.hide();
      if(--entry.demand===0){if(sources.get(kind)===entry)sources.delete(kind);entry.controller.abort();}
      if(prepared)free();
    }};
    handles.add(handle);
    try{
      if(warmOnly){await enc.prepareHidden({preparation});preparation.check();return handle;}
      await enc.summon(player,{position:enc.spawn,rotationY:yaw,preparation,reuseAnimator:true});
      preparation.check();
      if(emerge){enc.riseRemaining=.85;enc.carrier.position.y=-enc.model.height;}
      battle.encounters.push(enc);(battle.developmentPool??=[]).push(enc);battle.active=true;
      return handle;
    }catch(error){handle.dispose();throw error;}
    finally{
      prepared=true;
      if(disposed){
        // A cancellation may wake the caller before Babylon finishes adopting
        // a clone. Wait for those continuations before releasing its source.
        const pending=[enc.hiddenPreparationPending,enc.assetAcquisition].filter(Boolean);
        if(pending.length)await Promise.allSettled(pending);
        free();
      }
    }
  }
  const observer=scene.onDisposeObservable.addOnce(()=>dispose());
  function dispose(){if(retired)return;retired=true;scene.onDisposeObservable.remove(observer);for(const handle of [...handles])handle.dispose();for(const free of [...held.values()])free();}
  return {create,warm,hold,dispose};
}
