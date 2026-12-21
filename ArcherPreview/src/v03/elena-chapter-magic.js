import {Vector3} from '@babylonjs/core';
import {GroundSpellTelegraph,spellContains} from '../elena-ground-magic.js';
import {prepareBossShaders} from '../boss-shader-warmup.js';
import {playerDimensions} from '../player-dimensions.js';
import {hitScale} from '../hit-scale.js';
import {shieldIntercepts} from '../player-strikes.js';
import {createMagicView} from './elena-magic-view.js';
import {playElenaSfx} from './elena-sfx.js';

const SINK=.64;
// spellContains destructures its options: the player probe is rewritten per test, the ray probe never changes.
const PLAYER_REACH={radius:0},ON_AXIS=Object.freeze({radius:0});
export class ChapterElenaMagic extends GroundSpellTelegraph {
  constructor(world,witch){
    super(world);
    this.view=createMagicView(world.scene,witch);
    this.handles=[];this.visit=0;
    this.source=new Vector3();this.guard=new Vector3();this.probe=new Vector3();
    this.gripAt=new Vector3();this.below=0;
    this.handsActive=false;this.handsAge=0;this._castVfxSerial=-1;
  }
  async prepare(job){
    await super.prepare(job);
    if(this.lightReady)return;
    await prepareBossShaders({meshes:this.view.meshes},{preparation:job});
    job.check();this.lightReady=true;
  }
  aim(serial,pattern,origin,target,options){
    const fresh=this.serial!==serial;
    const plan=super.aim(serial,pattern,origin,target,options);
    if(fresh){
      this.rayLength=null;
      const poison=options.magic==='poison',hands=options.magic==='hands';
      const onMirror=this.world?.elenaDomainActive===true;
      this.material.emissiveColor.set(poison?.26:hands?.62:onMirror?.74:.61,poison?.65:onMirror?.12:.04,poison?.08:hands?.28:onMirror?.96:.82);
      this.rimMaterial.emissiveColor.set(poison?.65:1,poison?.98:onMirror?.44:.24,poison?.2:hands?.58:1);
    }
    return plan;
  }
  area(mesh,shape,ground){
    mesh.position.set(shape.center.x,ground,shape.center.z);
    mesh.scaling.set(shape.radius,1,shape.radius);mesh.age=0;mesh.opacity=1;mesh.setEnabled(true);
  }
  intersects(plan,player){
    PLAYER_REACH.radius=playerDimensions(player).spellRadius*hitScale.playerHurt;
    return spellContains(plan,player.position,PLAYER_REACH);
  }
  pulse(owner,player,action,shield,spec){
    const plan=this.plan,shape=plan.shapes[0];
    if(!plan.ground.fill.indices.length)return;
    const safe=owner.reviewMode||!owner.playerAlive||owner.storyHold;
    if(spec.magic==='ray'){
      const {origin,direction}=plan;
      const beam=this.view.ray;
      // Stop the column at the end of the supported corridor, including a cave wall.
      if(this.rayLength===null){
        this.rayLength=0;
        for(let d=plan.bossRadius+.1;d<=plan.range;d+=.25){
          this.probe.set(origin.x+direction.x*d,origin.y,origin.z+direction.z*d);
          if(!spellContains(plan,this.probe,ON_AXIS))break;
          this.rayLength=d;
        }
      }
      const length=this.rayLength;
      if(!length)return;
      const yaw=Math.atan2(direction.x,direction.z);
      beam.position.set(origin.x,origin.y+(owner.phase===2?1.65:.98),origin.z);
      beam.rotation.y=yaw;
      const proVfx=this.world?.v03?.bossSkillVfx;
      if(proVfx?.ready){
        beam.setEnabled(false);
        proVfx.elenaDeathRay(beam.position,yaw,owner.phase===2,{
          casterPos:origin,spawnGround:true,length,
          radius:Math.max(owner.phase===2?.44:.30,shape.halfWidth*.92),
        });
      }else{
        beam.scaling.set(shape.halfWidth*2.8,1,length);beam.age=0;beam.opacity=1;beam.setEnabled(true);
      }
      if(!safe&&owner.phase===2)playElenaSfx(this.world?.v03?.playSound,'rayFire',{position:beam.position});
      if(!safe&&this.intersects(plan,player)){
        this.source.copyFrom(beam.position);
        this.guard.copyFrom(player.position);this.guard.y+=playerDimensions(player).guardHeight;
        owner.receiveBossHit({damage:spec.damage,bodyContact:true,shieldContact:shieldIntercepts(this.source,this.guard,shield),action,source:this.source});
      }
      return;
    }
    const ground=this.world.terrain?.heightAt(shape.center.x,shape.center.z)??shape.center.y;
    const proVfx=this.world?.v03?.bossSkillVfx;
    if(spec.magic==='poison'){
      if(proVfx?.ready){
        this.view.poison.age=0;this.view.poison.setEnabled(false);
        proVfx.poisonMireSkill(shape.center,Math.max(2.0,shape.radius*1.08),'elena',{dur:spec.seconds});
      }else{
        this.area(this.view.poison,shape,ground);
      }
      this.cloud=plan;this.cloudSpec=spec;this.nextTick=1;return;
    }
    if(spec.magic==='hands'){
      this.handsActive=true;this.handsAge=0;
      if(proVfx?.ready){
        this.view.hands.position.set(shape.center.x,ground,shape.center.z);
        this.view.hands.setEnabled(false);
        proVfx.witchInfernalHands(shape.center,Math.max(2.2,shape.radius*1.05));
      }else{
        this.area(this.view.hands,shape,ground);this.view.hands.scaling.y=.05;
      }
      if(!safe)playElenaSfx(this.world?.v03?.playSound,'handsCast',{position:this.view.hands.position});
      if(!safe&&!owner.externalHold&&!owner.combat.grabOwner&&action?.state!=='dodge'&&this.intersects(plan,player)){
        this.caught=player;this.owner=owner;this.gripAt.copyFrom(player.position);this.below=0;
        owner.combat.grabOwner=owner;owner.onPlayerHit(0,{captured:true});
      }
      return;
    }
    if(proVfx?.ready){
      this.view.summon?.setEnabled(false);
      proVfx.witchSummonRift(shape.center);
    }else{
      this.area(this.view.summon,shape,ground);
    }
    if(safe||owner.brain.summoned)return;
    const residents=this.world.chapterResidents;
    if(!residents?.summonWitchDead)return;
    const token=this.visit;
    const valid=()=>this.visit===token&&!this.disposed&&owner.active&&owner.brain.hp>0&&owner.playerAlive;
    owner.brain.summoned=true;
    Promise.resolve(residents.summonWitchDead(shape.center,shape.radius,valid,h=>{
      if(h?.encounter?.actor){h.encounter.actor.metadata={...h.encounter.actor.metadata,elenaDomainKeep:true};}
      this.handles.push(h);
    })).then(()=>{
      if(valid()&&!this.handles.length)owner.brain.summoned=false;
    }).catch(error=>{
      if(valid()){owner.brain.summoned=this.handles.length>0;console.warn('[MoonForest] Elena summon',error);}
    });
  }
  releaseGrip(){
    if(!this.caught)return;
    const owner=this.owner,p=this.caught.position;
    p.y=this.world.terrain?.heightAt(p.x,p.z)??this.gripAt.y;
    this.caught=null;this.owner=null;
    if(owner.combat.grabOwner===owner){owner.combat.grabOwner=null;owner.onPlayerHit(0,{captured:false});}
  }
  advance(dt,owner,player){
    const v=this.view;
    this.poisonDue=false;
    if(v.castAura){
      const brain=owner?.brain,casting=brain?.mode==='attack'&&!brain.impacted&&owner.active&&brain.hp>0&&!owner.storyHold;
      const proVfx=this.world?.v03?.bossSkillVfx;
      if(casting&&owner.actor?.position){
        const p=owner.actor.position,dur=Math.max(.2,brain.castWarningDuration||1),prog=Math.max(0,Math.min(1,(brain.castWarningElapsed||0)/dur));
        if(proVfx?.ready){
          if(v.castAura.isEnabled())v.castAura.setEnabled(false);
          if(this._castVfxSerial!==brain.serial){
            this._castVfxSerial=brain.serial;
            proVfx.elenaCastAura(p,owner.phase===2,owner.actor.rotation?.y??0,{dur:Math.max(.9,dur+.25)});
          }
        }else{
          const scale=owner.phase===2?1.85:1.05;
          v.castAura.position.set(p.x,p.y??0,p.z);
          v.castAura.rotation.y=(v.castAura.rotation.y||0)+dt*(1.8+2.6*prog);
          v.castAura.scaling.set(scale*(.85+.3*prog),scale*(.9+.2*prog),scale*(.85+.3*prog));
          v.castAura.age+=dt;v.castAura.opacity=Math.min(1,.28+.72*prog);
          if(!v.castAura.isEnabled())v.castAura.setEnabled(true);
        }
      }else if(v.castAura.isEnabled()){
        v.castAura.opacity=Math.max(0,v.castAura.opacity-dt*4.5);
        v.castAura.age+=dt;
        if(v.castAura.opacity<=.01)v.castAura.setEnabled(false);
      }
    }
    if(v.ray.isEnabled()){
      v.ray.age+=dt;v.ray.opacity=Math.max(0,1-v.ray.age/.36);
      if(v.ray.age>=.36)v.ray.setEnabled(false);
    }
    if(this.cloud){
      v.poison.age+=dt;
      const end=this.cloudSpec.seconds;
      if(v.poison.age+.000001>=this.nextTick&&this.nextTick<=end){
        this.nextTick++;this.poisonDue=!owner.reviewMode&&this.intersects(this.cloud,player);
      }
      v.poison.opacity=Math.min(1,Math.max(.12,(end-v.poison.age)*2));
      if(v.poison.age+.000001>=end){this.cloud=null;v.poison.setEnabled(false);}
    }
    if(this.handsActive||v.hands?.isEnabled()){
      const t=this.handsActive?(this.handsAge+=dt):(v.hands.age+=dt);
      if(v.hands?.isEnabled())v.hands.scaling.y=Math.min(1,.05+t*7)*Math.min(1,Math.max(.01,(1.1-t)*3));
      if(this.caught){
        const p=this.caught.position;this.below=Math.min(1,t/SINK);
        p.y=this.gripAt.y-1.15*this.below*this.below;
        if(t>=SINK){
          this.releaseGrip();
          owner.hitPlayer(owner.playerHp+Math.max(0,owner.combat.defense??0),null,{critical:false,grabImpact:true,knockdown:true,landed:true});
        }
      }
      if(t>=1.1){this.handsActive=false;v.hands?.setEnabled(false);}
    }
    if(v.summon?.isEnabled()){
      v.summon.age+=dt;v.summon.rotation.y+=dt;v.summon.opacity=Math.min(1,Math.max(0,2.1-v.summon.age));
      if(v.summon.age>=2.1)v.summon.setEnabled(false);
    }
  }
  poisonContact(owner,action){
    if(!this.poisonDue)return;
    this.poisonDue=false;
    if(action?.state!=='dodge'&&!owner.combat.grabOwner)owner.hitPlayer(this.cloudSpec.damage,null,{critical:false});
  }
  endFight(){
    this.visit++;this.releaseGrip();this.cloud=null;this.cloudSpec=null;this.poisonDue=false;
    this.handsActive=false;this.handsAge=0;this._castVfxSerial=-1;
    for(const mesh of this.view.meshes)mesh.setEnabled(false);
    for(const handle of this.handles)handle.dispose();
    this.handles.length=0;
  }
  dispose(){if(this.disposed)return;this.endFight();this.view.dispose();super.dispose();}
}
