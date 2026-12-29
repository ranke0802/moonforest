import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {armoredDamage} from '../equipment-stats.js';
import {applyHitFlash} from '../hit-feedback.js';
import {canStrike} from '../foe-seen.js';

// Called only while a heavy fragment is visibly travelling. The same collapse
// can hit several actors, and each actor takes damage only once from that collapse.
export function createFallingContact(getPlayer,getBattle,canHit){
 const inverse=Matrix.Identity(),local=Vector3.Zero(),probe=Vector3.Zero(),impact=Vector3.Zero();
 const event={id:'falling-scenery',damage:0,heavy:true,stun:.22,interruptsBoss:true};
 let scaleX=1,scaleZ=1;
  function touches(p,tree,wood,position,height,radius,lift=0){
   const sx=scaleX*radius,sz=scaleZ*radius;
   for(let i=0;i<4;i++){
    probe.set(position.x,position.y+lift+height*(.10+.26*i),position.z);
    Vector3.TransformCoordinatesToRef(probe,inverse,local);

    if(tree){
     if(local.y>=0&&local.y<p.max.y*.78&&Math.abs(local.x)<wood+sx&&Math.abs(local.z)<wood+sz)return true;
    }else if(local.x>=p.min.x-sx&&local.x<=p.max.x+sx&&local.y>=p.min.y-.08&&local.y<=p.max.y+.08&&local.z>=p.min.z-sz&&local.z<=p.max.z+sz)return true;
   }
   return false;
  }
 return (state,p)=>{
  if(!canHit()||!state.hazard)return;
  const battle=getBattle(),player=getPlayer();if(!battle||!player)return;
  const tree=state.descriptor.kind==='tree';
  const matrix=p.node.computeWorldMatrix(true);matrix.invertToRef(inverse);
  scaleX=Math.hypot(inverse.m[0],inverse.m[4],inverse.m[8]);scaleZ=Math.hypot(inverse.m[2],inverse.m[6],inverse.m[10]);
  // A canopy is much wider than its trunk. Only the solid wood can strike.
  const wood=Math.min(.4,Math.max(.12,p.max.y*.05));
  event.damage=tree?24:38;
  if(!state.hazard.has(player)&&battle.combat.hp>0&&touches(p,tree,wood,player.position,1.6,.26,player.metadata?.jumpLift?.position.y*(player.scaling?.y??1)||0)){
   state.hazard.add(player);
   if(!battle.combat.invulnerable){
    const damage=armoredDamage(event.damage,battle.combat.defense);
    battle.combat.hp=Math.max(0,battle.combat.hp-damage);battle.combat.onPlayerDamaged?.();
    battle.playerHit(.22);impact.copyFrom(player.position);impact.y+=1.32;
    battle.onDamage(impact,'−'+damage,false,'player',0,false);battle.onChange(battle);
   }
  }
  for(const e of battle.encounters){
   if(!canStrike(e)||typeof e.brain.hit!=='function'||e.type==='npc'||e.category==='npc'||e.config?.npc||state.hazard.has(e))continue;
   if(!touches(p,tree,wood,e.actor.position,e.config?.height??1.3,.32))continue;
   state.hazard.add(e);
   if(!e.brain.hit(event))continue;
   e.animator?.reactToHit?.();applyHitFlash(e.asset?.meshes,e.brain.flash,e.brain.flashDuration);
   e.onDamage?.(e.damageNumberPosition?.()??e.actor.position,event.damage,false,'enemy',0,false,e);
   e.onChange?.(e);
  }
 };
}
