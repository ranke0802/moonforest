import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {isLowMeleeTarget,meleeApproachPoint} from '../player-melee-aim.js';
import {constrainDodge} from '../dodge-collision.js';
import {canStrike} from '../foe-seen.js';
import {GREAT_ATTACK_BASE_RADIUS,GREAT_ATTACK_IMPACT,GREAT_ATTACK_POSE} from './great-attack.js';
import {playerDimensions} from '../player-dimensions.js';
import {strikeAimYaw} from '../player-strikes.js';
import {TAP_BEATS} from '../longsword-review/tap-cuts.js';

export const STRIKE_LUNGE=Object.freeze({slash:{distance:.55,until:.35},attack:{distance:.7,until:.35},judgment:{distance:.9,until:.3,reach:3,stop:GREAT_ATTACK_BASE_RADIUS}});
export const STARFALL_REACH_SCALE=1.5;
// Sword wave (sword-wave.js): with the skill and no foe within the lunge's reach, each normal swing
// glides forward instead, inside the authored clip's airborne beats, where both feet are off the
// ground or on their toes (warrior-v3: Right_Hand_Sword_Slash .45-.92 s; Thrust_Slash's leap
// .32-.62 s and its follow-cut hop 1.42-1.95 s), so no flat planted foot slides. Segments are
// [from, to, share] in clip seconds; each is eased in and out (smoothstep). A foe within the
// lunge's reach (GLIDE_NEAR past it) keeps the lunge exactly as before: one step, never both.
export const GLIDE_NEAR=.6;
export const SWORD_WAVE_GLIDE=Object.freeze({
  slash:Object.freeze({distance:.75,segments:Object.freeze([Object.freeze([.46,.86,1])])}),
  attack:Object.freeze({distance:.85,segments:Object.freeze([Object.freeze([.33,.62,.45]),Object.freeze([1.43,1.93,.55])])}),
});
export const SWORD_WAVE_LUNGE=Object.freeze({
  slash:Object.freeze({...STRIKE_LUNGE.slash,glide:SWORD_WAVE_GLIDE.slash}),
  attack:Object.freeze({...STRIKE_LUNGE.attack,glide:SWORD_WAVE_GLIDE.attack}),
  judgment:STRIKE_LUNGE.judgment,
});
// How much of a glide is done at this clip time (0..1).
export function glideFraction(segments,clipTime){
  let done=0;
  for(let i=0;i<segments.length;i++){
    const segment=segments[i],x=Math.min(1,Math.max(0,(clipTime-segment[0])/(segment[1]-segment[0])));
    done+=segment[2]*x*x*(3-2*x);
  }
  return done;
}
const point=new Vector3();
const previousFeet=new Vector3();
// Tracked reach already reflects the range used to select the chain foe.
export const strikeAimRange=(foe,trackedReach=0,reachScale=1)=>Math.max((foe?.meleeAimDistance??4)*reachScale,trackedReach);

function greatAttackStep(cast,player,foe,manual,profile,ratio,clipTime,aimReach){
  if(cast.charging||cast.impacted)return 0;
  const feet=player.position;
  if(cast.dashTime===undefined){
    cast.dashTime=0;cast.dashDistance=0;
    cast.dashLimit=strikeAimRange(foe,aimReach,STARFALL_REACH_SCALE);
    cast.target=!manual&&canStrike(foe)&&Vector3.Distance(feet,foe.actor.position)<=cast.dashLimit?foe:null;
    // Large bosses keep their physical body clearance when the warrior lands.
    cast.standoff=Math.max(profile.stop,(cast.target?.radius??0)+playerDimensions(player).standingClearance);
  }
  const t=Math.min(1,Math.max(0,(clipTime-GREAT_ATTACK_POSE)/(GREAT_ATTACK_IMPACT-GREAT_ATTACK_POSE)));
  const prior=cast.dashTime;
  if(t<=prior)return 0;
  cast.dashTime=t;
  const easedStep=(1-prior)**2-(1-t)**2;
  if(!canStrike(cast.target)){
    cast.target=null;
    const step=Math.min(cast.dashLimit-cast.dashDistance,profile.distance*ratio*easedStep);
    cast.dashDistance+=step;
    return step;
  }
  const to=cast.target.actor.position,dx=to.x-feet.x,dz=to.z-feet.z,gap=Math.hypot(dx,dz);
  if(gap>.001)player.rotation.y=Math.atan2(dx,dz);
  // Keep the authored easing for a stationary target. Unspent travel can
  // follow a moving foe up to the original range and the peak dash speed.
  const follow=Math.max(0,gap-cast.standoff)*easedStep/(1-prior)**2;
  const step=Math.min(cast.dashLimit-cast.dashDistance,2*cast.dashLimit*(t-prior),follow);
  cast.dashDistance+=step;
  return step;
}

// Ground travel follows the attack's locked target. The caller sweeps each
// step against terrain, walls and every solid actor, including bystanders.
export function strikeLungeStep(state,player,action,profile,foe,nearest,manual,ratio,duration,dt,fitted=true,aimReach=0){
  if(action.greatAttack)return greatAttackStep(action.greatAttack,player,foe,manual,profile,ratio,action.clipTime??0,aimReach);
  // A cut of the longsword goes with a passing step: as far as ever, there as the blade arrives (tap-cuts.js `step`).
  const beat=action.cut?TAP_BEATS[action.state]?.step:null;
  const end=duration*profile.until;
  const phase=beat?Math.min(1,Math.max(0,((action.clipTime??0)/duration-beat[0])/(beat[1]-beat[0]))):Math.min(1,(action.clipTime??0)/end);
  if(fitted&&state.id===action.actionId&&state.finished)return 0;
  const track=fitted?(manual?null:foe):foe??(profile.reach?nearest:null);
  const live=canStrike(track),p=player.position;
  const root=live?track.actor.position:null;
  const goal=live&&fitted?meleeApproachPoint(track,point):root;
  const rootGap=root?(fitted?Math.hypot(root.x-p.x,root.z-p.z):Vector3.Distance(p,root)):Infinity;
  const gap=fitted&&goal?Math.min(rootGap,Math.hypot(goal.x-p.x,goal.z-p.z)):rootGap;
  const stop=profile.stop??(fitted&&isLowMeleeTarget(track)?1:1.3);
  if(state.id!==action.actionId){
    state.id=action.actionId;state.done=0;state.reach=(profile.reach??0)*ratio;
    state.foe=state.reach&&live&&rootGap<state.reach+(profile.stop??1.3)?track:null;
    state.glide=profile.glide&&!(live&&rootGap<=stop+profile.distance*ratio+GLIDE_NEAR)?profile.glide:null;
    state.span=state.foe?Math.max(0,gap-stop):(state.glide?state.glide.distance:profile.distance)*ratio;
  }
  if(state.foe&&state.foe===track&&live)state.span=Math.min(state.reach,Math.max(state.span,state.done+gap-stop));
  const glide=state.glide&&!beat?glideFraction(state.glide.segments,action.clipTime??0):-1;
  const want=state.span*(beat?phase*phase*(3-2*phase):glide>=0?glide:1-(1-phase)**2);
  // A remote nearest foe can still be recorded in chainFoe. Only turn for a
  // reachable melee assist; otherwise forward travel and the next wave keep the facing.
  if(phase<1&&!manual&&foe&&goal&&(!fitted||rootGap<=strikeAimRange(foe,aimReach))){
    const turn=Math.atan2(goal.x-p.x,goal.z-p.z)+strikeAimYaw(action.state,action.cut)-player.rotation.y;
    player.rotation.y+=Math.max(-4*dt,Math.min(4*dt,Math.atan2(Math.sin(turn),Math.cos(turn))));
  }
  const step=want-state.done;state.done=want;state.finished=glide>=0?glide>=1-1e-9:phase===1;
  if(fitted){
    const go=Math.max(0,Math.min(step,gap-stop));state.left=Math.max(0,Math.min(state.span-want,gap-stop-go));
    return go;
  }
  return nearest?.actor?Math.max(0,Math.min(step,Vector3.Distance(p,nearest.actor.position)-stop)):step;
}

export function applyStrikeTravel(player,action,heading,step,world,encounters,limit,dimensions,clampExit){
  if(step<=1e-4)return;
  const feet=player.position;
  const ground=action.greatAttack&&world.terrain?.heightAt?world.terrain:null;
  const portions=ground?Math.ceil(step/dimensions.moveRadius):1;
  const dx=Math.sin(heading)*step/portions,dz=Math.cos(heading)*step/portions;
  for(let i=0;i<portions;i++){
    previousFeet.copyFrom(feet);
    feet.x+=dx;feet.z+=dz;
    constrainDodge(feet,previousFeet,world.navigation,encounters,limit,dimensions);
    clampExit?.(feet,previousFeet);
    if(ground){
      const height=ground.heightAt(feet.x,feet.z);
      if(Math.abs(height-feet.y)>dimensions.moveRadius+Math.hypot(feet.x-previousFeet.x,feet.z-previousFeet.z)){
        feet.copyFrom(previousFeet);break;
      }
      feet.y=height;
    }
  }
}
