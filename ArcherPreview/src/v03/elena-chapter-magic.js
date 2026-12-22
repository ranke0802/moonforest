import {Color3,Vector3,Vector4} from '@babylonjs/core';
import {ELENA_GROUND_FLASH_TIME,GroundSpellTelegraph,spellContains} from '../elena-ground-magic.js';
import {prepareBossShaders} from '../boss-shader-warmup.js';
import {CAVE_FOG_GLSL} from '../cave-fog-cover.js';
import {playerDimensions} from '../player-dimensions.js';
import {hitScale} from '../hit-scale.js';
import {shieldIntercepts} from '../player-strikes.js';
import {hitMarkMaterial} from './hit-marks.js';
import {acquireVfxAtlas,releaseVfxAtlas} from './vfx-atlas.js';
import {createMagicView} from './elena-magic-view.js';
import {createElenaRites} from './elena-rites.js';
import {playElenaSfx} from './elena-sfx.js';

const SINK=.64;
// spellContains destructures its options: the player probe is rewritten per test, the ray probe never changes.
const PLAYER_REACH={radius:0},ON_AXIS=Object.freeze({radius:0});
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const RITE_SPELLS=new Set(['pillars','shards','drain','swords','wail']);

// Unified 0.3 Style A Crimson-Red Cast-Time Telegraph Shader (matches attack-telegraph-fx.js wolf/bear concept):
// crisp crimson perimeter + subtle organic brush fill + real-time advancing cast-time wave + warm ivory-gold lock-on.
const ELENA_TELEGRAPH_VERTEX=`
 precision highp float;
 attribute vec3 position;
 uniform mat4 viewProjection;
 varying vec3 vWorld;
 void main(){
  vWorld = position;
  gl_Position = viewProjection * vec4(position, 1.0);
 }`;

const ELENA_TELEGRAPH_FRAGMENT=`
 precision highp float;
 uniform sampler2D uAtlas;
 uniform vec4 uState;  // x: prog [0..1], y: impactFlash [0..1], z: domainBoost [0..1], w: isRim [0|1]
 uniform vec4 uShape;  // x: kind (0 circle, 1 rect, 2 ring, 3 cluster), y: originX, z: originZ, w: span
 uniform vec4 uExtra;  // rect:(dirX,dirZ,halfW,0) | ring:(innerR,0,0,0) | cluster:(c1x,c1z,c2x,c2z)
 varying vec3 vWorld;
 ${CAVE_FOG_GLSL}

 void main(){
  if(caveFogHidesInk(vWorld)) discard;
  float prog = clamp(uState.x, 0.0, 1.0);
  float impactFlash = clamp(uState.y, 0.0, 1.0);
  float domainBoost = uState.z;
  float isRim = uState.w;

  // 0Hz monotonic warm ivory-gold snap-lock at 84%..100% + impact flash (same timing as wolf/bear telegraph)
  float lock = smoothstep(0.84, 0.94, prog);
  float hot = max(lock, impactFlash);

  vec3 midC = vec3(0.84, 0.22, 0.16);
  vec3 rimC = vec3(0.58, 0.11, 0.09);
  vec3 lockC = vec3(1.0, 0.92, 0.72);

  if(isRim > 0.5){
   vec3 edgeCol = mix(rimC, lockC, hot * 0.68);
   float rimA = clamp((mix(0.62, 0.88, prog) + hot * 0.12) * (1.0 + domainBoost * 0.14), 0.0, 0.94);
   gl_FragColor = vec4(edgeCol * rimA, rimA);
   return;
  }

  float kind = uShape.x;
  vec2 origin = uShape.yz;
  float span = max(0.05, uShape.w);
  float fillCoord = 0.0;
  float edgeDist = 1.0;

  if(kind < 0.5){
   // CIRCLE (Poison / Infernal Hands / Summon): expands radially outward from center to crimson outer border
   float d = length(vWorld.xz - origin);
   fillCoord = clamp(d / span, 0.0, 1.0);
   edgeDist = max(0.0, 1.0 - fillCoord);
  } else if(kind < 1.5){
   // CORRIDOR RECT (Death Ray / Mourning Charge): sweeps forward along corridor from Elena toward far end
   vec2 rel = vWorld.xz - origin;
   vec2 dir = uExtra.xy;
   float halfW = max(0.15, uExtra.z);
   float along = dot(rel, dir);
   float across = abs(rel.x * dir.y - rel.y * dir.x);
   fillCoord = clamp(along / span, 0.0, 1.0);
   float dSide = clamp((halfW - across) / halfW, 0.0, 1.0);
   float dEnd = min(fillCoord, 1.0 - fillCoord) * 2.0;
   edgeDist = min(dSide, dEnd);
  } else if(kind < 2.5){
   // RING (Ring of Loss): expands outward from inner safe rim to outer crimson border
   float innerR = uExtra.x;
   float d = length(vWorld.xz - origin);
   fillCoord = clamp((d - innerR) / max(0.05, span - innerR), 0.0, 1.0);
   edgeDist = min(fillCoord, 1.0 - fillCoord) * 2.0;
  } else {
   // CLUSTER / FALLBACK (up to 3 radial zones)
   float d = length(vWorld.xz - origin);
   d = min(d, length(vWorld.xz - uExtra.xy));
   d = min(d, length(vWorld.xz - uExtra.zw));
   fillCoord = clamp(d / span, 0.0, 1.0);
   edgeDist = max(0.0, 1.0 - fillCoord);
  }

  vec4 tex = texture2D(uAtlas, vWorld.xz * 0.22 - vec2(0.0, fillCoord * 0.14));
  float fillEdge = max(0.02, prog);
  float filled = 1.0 - smoothstep(fillEdge - 0.045, fillEdge + 0.018, fillCoord + (tex.r - 0.5) * 0.032);
  float wave = exp(-pow((fillCoord - fillEdge) / 0.036, 2.0)) * smoothstep(0.04, 0.14, prog);
  float softInner = (1.0 - smoothstep(0.0, 0.10, edgeDist + (tex.g - 0.5) * 0.02)) * 0.16;

  float baseA = mix(0.11, 0.15, domainBoost);
  float fillA = filled * (0.21 + 0.07 * prog) * (0.76 + 0.24 * tex.a) * (1.0 + domainBoost * 0.12);
  float waveA = wave * (0.34 + domainBoost * 0.08);

  vec3 fillCol = mix(midC, vec3(0.92, 0.44, 0.20), prog * 0.35);
  vec3 edgeCol = mix(rimC, lockC, hot * 0.65);
  vec3 waveCol = mix(vec3(0.96, 0.68, 0.34), lockC, 0.45 + 0.55 * hot);

  vec3 premul = fillCol * (baseA + fillA)
              + edgeCol * softInner
              + waveCol * waveA
              + lockC * impactFlash * 0.36;
  float outA = clamp(baseA + fillA + softInner * 0.85 + waveA * 0.65 + impactFlash * 0.28, 0.0, 0.72);
  gl_FragColor = vec4(premul, outA);
 }`;

function makeCrimsonTelegraphMaterial(scene,name,atlas,emissive){
  const mat=hitMarkMaterial(scene,name,ELENA_TELEGRAPH_VERTEX,ELENA_TELEGRAPH_FRAGMENT,['position'],['uState','uShape','uExtra'],['uAtlas']);
  mat.setTexture('uAtlas',atlas);
  mat.emissiveColor=emissive;
  return mat;
}

export class ChapterElenaMagic extends GroundSpellTelegraph {
  constructor(world,witch){
    super(world);
    const oldFill=this.material,oldRim=this.rimMaterial;
    this._atlas=acquireVfxAtlas(world.scene);
    this.material=makeCrimsonTelegraphMaterial(world.scene,'elena-crimson-telegraph-fill',this._atlas,new Color3(.84,.22,.16));
    this.rimMaterial=makeCrimsonTelegraphMaterial(world.scene,'elena-crimson-telegraph-rim',this._atlas,new Color3(.58,.11,.09));
    this.mesh.material=this.material;
    this.rim.material=this.rimMaterial;
    oldFill.dispose();oldRim.dispose();
    this._fillState=new Vector4(0,0,0,0);
    this._rimState=new Vector4(0,0,0,1);
    this._shapeVec=new Vector4(0,0,0,1);
    this._extraVec=new Vector4(0,1,1,0);
    this._syncUniforms(0,0,0);
    this.view=createMagicView(world.scene,witch);
    this.handles=[];this.visit=0;
    // 0.4: the spells that go on after the cast (pillars, shards, drain; swords, wail).
    this.rites=createElenaRites({scene:world.scene,witch,atlas:this._atlas,ground:(x,z)=>world.terrain?.heightAt?.(x,z)??0,clear:(a,b)=>world.navigation?.segmentClear?.(a,b,0,true)!==false,vfx:()=>world.v03?.bossSkillVfx?.ready?world.v03.bossSkillVfx:null,
      sound:(slot,position)=>{if(!this.quiet)playElenaSfx(world.v03?.playSound,slot,{position});}});
    this.landBlow=blow=>this.land(blow);this.riteBody={x:0,y:0,z:0,radius:.3,airborne:false};
    this.source=new Vector3();this.guard=new Vector3();this.probe=new Vector3();
    this.gripAt=new Vector3();this.below=0;
    this.handsActive=false;this.handsAge=0;this._castVfxSerial=-1;
  }
  _syncUniforms(prog,flash,domainBoost){
    this._fillState.set(prog,flash,domainBoost,0);
    this._rimState.set(prog,flash,domainBoost,1);
    this.material.setVector4('uState',this._fillState);
    this.material.setVector4('uShape',this._shapeVec);
    this.material.setVector4('uExtra',this._extraVec);
    this.rimMaterial.setVector4('uState',this._rimState);
    this.rimMaterial.setVector4('uShape',this._shapeVec);
    this.rimMaterial.setVector4('uExtra',this._extraVec);
  }
  async prepare(job){
    await super.prepare(job);
    if(this.lightReady)return;
    await prepareBossShaders({meshes:this.view.meshes},{preparation:job});
    job.check();
    await job.wait(this.rites.prepare(),'elena-rites');job.check();this.lightReady=true;
  }
  aim(serial,pattern,origin,target,options){
    const fresh=this.serial!==serial;
    const plan=super.aim(serial,pattern,origin,target,options);
    if(fresh&&plan?.shapes?.length){
      this.rayLength=null;
      // Unified crimson-red cast-time telegraph for ALL 1P Fallen Saint & 2P Mourning Witch patterns.
      this.material.emissiveColor.set(.84,.22,.16);
      this.rimMaterial.emissiveColor.set(.58,.11,.09);
      const s=plan.shapes[0];
      if(plan.shapes.length>1&&s.kind==='circle'){
        const s1=plan.shapes[1]??s,s2=plan.shapes[2]??s1;
        this._shapeVec.set(3,s.center.x,s.center.z,Math.max(.05,s.radius));
        this._extraVec.set(s1.center.x,s1.center.z,s2.center.x,s2.center.z);
      }else if(s.kind==='rect'){
        const ox=s.center.x-s.direction.x*s.halfLength,oz=s.center.z-s.direction.z*s.halfLength;
        this._shapeVec.set(1,ox,oz,Math.max(.1,s.halfLength*2));
        this._extraVec.set(s.direction.x,s.direction.z,Math.max(.15,s.halfWidth),0);
      }else if(s.kind==='ring'){
        this._shapeVec.set(2,s.center.x,s.center.z,Math.max(.1,s.outerRadius));
        this._extraVec.set(Math.max(0,s.innerRadius),0,0,0);
      }else if(s.kind==='circle'){
        this._shapeVec.set(0,s.center.x,s.center.z,Math.max(.05,s.radius));
        this._extraVec.set(0,0,0,0);
      }else{
        this._shapeVec.set(0,s.center.x,s.center.z,Math.max(.1,s.outerRadius??s.halfLength??2.5));
        this._extraVec.set(0,0,0,0);
      }
      this._syncUniforms(0,0,this.world?.elenaDomainActive===true?1:0);
    }
    return plan;
  }
  show(elapsed,impactTime,{flash=false}={}){
    if(this.disposed)return;
    const visible=!!this.plan&&this.plan.ground.fill.indices.length>0&&Number.isFinite(elapsed)&&Number.isFinite(impactTime)&&elapsed>=0&&(flash||elapsed<=impactTime+ELENA_GROUND_FLASH_TIME);
    this.mesh.setEnabled(visible);this.rim.setEnabled(visible);
    if(!visible)return;
    const prog=clamp(elapsed/Math.max(.001,impactTime),0,1);
    const active=flash||elapsed>=impactTime;
    const impactFlash=active?1:0;
    const domainBoost=this.world?.elenaDomainActive===true?1:0;
    this._syncUniforms(prog,impactFlash,domainBoost);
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
          // The circle under her stays through three shots of the repeated ray (one circle per shot lay four deep).
          casterPos:origin,spawnGround:!(owner.brain?.raysFired>1)||owner.brain.raysFired%3===1,length,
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
    if(RITE_SPELLS.has(spec.magic)){
      this.riteSpec=spec;this.quiet=owner.reviewMode;
      if(spec.magic==='drain'){this.drain(owner,player,spec,safe);return;}
      if(spec.magic==='wail')owner.combat.shake?.(.35);
      const yaw=Math.atan2(plan.direction.x,plan.direction.z);
      this.rites.begin(spec.magic,{origin:plan.origin,aimAt:shape.center,yaw,damage:spec.damage});
      // The first pillar stands where her cast marked the floor.
      if(spec.magic==='pillars'&&!safe&&action?.state!=='dodge'&&this.intersects(plan,player))owner.hitPlayer(spec.damage,null,{critical:false});
      return;
    }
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
        // Her own arms once her body has been cut for them; the drawn claws before that.
        this.limbs=this.world?.v03?.elenaLimbs??null;
        proVfx.witchInfernalHands(shape.center,Math.max(2.2,shape.radius*1.05),{claws:!this.limbs});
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
    const residents=this.world.chapterResidents,nobody=()=>{owner.brain.summonFailed=(owner.brain.summonFailed??0)+1;};
    if(!residents?.summonWitchDead){nobody();return;}
    const token=this.visit;
    const valid=()=>this.visit===token&&!this.disposed&&owner.active&&owner.brain.hp>0&&owner.playerAlive;
    owner.brain.summoned=true;
    Promise.resolve(residents.summonWitchDead(shape.center,shape.radius,valid,h=>{
      if(h?.encounter?.actor){h.encounter.actor.metadata={...h.encounter.actor.metadata,elenaDomainKeep:true};}
      this.handles.push(h);
    })).then(()=>{
      if(valid()&&!this.handles.length){owner.brain.summoned=false;nobody();}
    }).catch(error=>{
      if(valid()){owner.brain.summoned=this.handles.length>0;if(!this.handles.length)nobody();console.warn('[MoonForest] Elena summon',error);}
    });
  }
  // 뒤집힌 치유: whoever stands in the circle when it closes gives her what it takes from them.
  drain(owner,player,spec,safe){
    const at=this.plan.origin,vfx=this.world?.v03?.bossSkillVfx,inside=this.intersects(this.plan,player);
    if(vfx?.ready)vfx.riteDrain(at,spec.area,!safe&&inside?player.position:null,owner.phase===2);
    playElenaSfx(this.world?.v03?.playSound,'drain',{position:at});
    if(safe||!inside)return;
    const before=owner.playerHp;owner.hitPlayer(spec.damage,null,{critical:false});
    if(owner.playerHp<before&&owner.brain.hp>0){const brain=owner.brain,had=brain.hp;brain.hp=Math.min(brain.maxHp,brain.hp+Math.round(brain.maxHp*this.rites.rules.drain.heal));const got=Math.round(brain.hp-had);if(got>0){owner.onDamage?.(owner.healthBarPosition?.()??at,'+'+got,false,'heal');owner.onChange?.(owner);}}
  }
  // A rite's blow meets the player's own defence: a roll, a raised shield, the blade's guard and parry.
  land(blow){
    const {owner,player,action,shield}=this.riteContact;
    if(owner.externalHold>0||owner.dialoguePaused||!owner.playerAlive||owner.reviewMode||owner.storyHold||owner.combat.grabOwner)return 'none';
    if(action?.state==='dodge'&&action.actionId!=null){this.feedback(owner,player,'Dodge',false,'evade',0);return 'evade';}
    if(blow.guard){
      this.guard.copyFrom(player.position);this.guard.y+=playerDimensions(player).guardHeight;
      if(shieldIntercepts(blow.source,this.guard,shield)||action?.state==='shieldPush'&&action.actionId!=null){this.feedback(owner,player,'BLOCK',false,'block',0);return 'block';}
      const parry=owner.combat.trySwordParry?.(owner,{source:blow.source,grab:false,ignoresGuard:false,damage:blow.damage,heavy:false,push:0,line:null});
      if(parry?.outcome==='timing_parry'||parry?.outcome==='clash_parry'){this.feedback(owner,player,'PARRY',true,'block',.18);this.world?.v03?.playSound?.('parry',{volume:.7,rate:1.08,position:player.position});return 'parry';}
      if(parry?.outcome==='blade_block'){const kept=parry.damageScale??.25;try{owner.combat.onSwordBlock?.(owner,parry);}catch{/* feedback only */}if(kept>0)owner.hitPlayer(Math.max(1,Math.round(blow.damage*kept)),blow.source,{superArmor:true,push:.1});this.feedback(owner,player,'GUARD',false,'block',.16);return 'block';}
    }
    owner.hitPlayer(blow.damage,blow.kind==='wail'||blow.guard?blow.source:null,{critical:false,push:blow.kind==='wail'?.5:0});return 'hit';
  }
  feedback(owner,player,text,strong,kind,up){this.probe.copyFrom(player.position);this.probe.y+=playerDimensions(player).feedbackHeight+up;owner.onDamage?.(this.probe.clone(),text,strong,kind,0,false,null,owner);}
  releaseGrip(){
    if(!this.caught)return;
    const owner=this.owner,p=this.caught.position;
    p.y=this.world.terrain?.heightAt(p.x,p.z)??this.gripAt.y;
    this.caught=null;this.owner=null;
    if(owner.combat.grabOwner===owner){owner.combat.grabOwner=null;owner.onPlayerHit(0,{captured:false});}
  }
  advance(dt,owner,player){
    const v=this.view;
    // Broken out of her cast: what has not struck yet comes to nothing.
    if(owner.brain.stagger>.4||owner.brain.mode==='down')this.rites.cancel();
    this.rites.update(dt,player.position);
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
      if((this.breath=(this.breath??0)-dt)<=0){this.breath=.26;const c=this.cloud.shapes[0],pro=this.world?.v03?.bossSkillVfx;if(pro?.ready&&v.poison.age<this.cloudSpec.seconds-.8)pro.mireBreath(c.center,c.radius);}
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
      if(this.limbs){const hp=v.hands.position,out=t<.86?Math.min(1,t/.24):Math.max(0,1-(t-.86)/.34),grip=Math.max(0,Math.min(1,(t-.22)/.34));this.limbs.grasp(hp.x,hp.y,hp.z,Math.max(1.9,this.plan?.shapes?.[0]?.radius??2.2),out,grip*grip*(3-2*grip),t);}
      if(t>=(this.limbs?1.22:1.1)){this.handsActive=false;v.hands?.setEnabled(false);this.limbs?.hide();this.limbs=null;}
    }
    if(v.summon?.isEnabled()){
      v.summon.age+=dt;v.summon.rotation.y+=dt;v.summon.opacity=Math.min(1,Math.max(0,2.1-v.summon.age));
      if(v.summon.age>=2.1)v.summon.setEnabled(false);
    }
  }
  poisonContact(owner,action,player=owner.player,shield=null){
    if(this.rites.active&&player){
      const contact=this.riteContact??={owner:null,player:null,action:null,shield:null},body=this.riteBody,p=player.position,floor=this.world.terrain?.heightAt?.(p.x,p.z)??p.y;
      contact.owner=owner;contact.player=player;contact.action=action;contact.shield=shield;
      body.x=p.x;body.y=p.y;body.z=p.z;body.radius=playerDimensions(player).spellRadius*hitScale.playerHurt;body.airborne=action?.airborne===true||(player.metadata?.jumpHeight??0)>.32||p.y-floor>.45;
      this.rites.contacts(body,this.landBlow);
    }
    if(!this.poisonDue)return;
    this.poisonDue=false;
    if(action?.state!=='dodge'&&!owner.combat.grabOwner)owner.hitPlayer(this.cloudSpec.damage,null,{critical:false});
  }
  endFight(){
    // endFight runs before every summon too: her effects settle only when a fight of hers has shown some.
    this.visit++;this.releaseGrip();this.rites.clear();if(this._castVfxSerial>=0)this.world?.v03?.bossSkillVfx?.settle?.();this.cloud=null;this.cloudSpec=null;this.poisonDue=false;
    this.handsActive=false;this.handsAge=0;this._castVfxSerial=-1;this.limbs?.hide();this.limbs=null;
    for(const mesh of this.view.meshes)mesh.setEnabled(false);
    for(const handle of this.handles)handle.dispose();
    this.handles.length=0;
  }
  dispose(){if(this.disposed)return;this.endFight();this.rites.dispose();this.view.dispose();if(this._atlas){releaseVfxAtlas(this.world.scene);this._atlas=null;}super.dispose();}
}
