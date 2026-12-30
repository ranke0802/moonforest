import { Vector3 } from '@babylonjs/core';
import { boostSwordStrike } from './equipment-stats.js';
import {LEGACY_PLAYER_DIMENSIONS} from './player-dimensions.js';
import {hitScale} from './hit-scale.js';
import {JUDGMENT_STRIKE} from './player-strike-timings.js';
import {TAP_BEATS} from './longsword-review/tap-cuts.js';
// Thrust_Slash's two authored passes are centered left of the actor's forward
// axis. Aim the whole action once; keep the source pose and real blade intact.
export const PLAYER_STRIKE_AIM_YAW={attack:25*Math.PI/180};
// (a cut of the longsword goes through the middle: tap-cuts.js)
export const strikeAimYaw=(state,cut=null)=>cut?0:PLAYER_STRIKE_AIM_YAW[state]??0;
export const PLAYER_STRIKES={
  attack:[{id:'thrust',from:.55,to:1.02,damage:18,interruptsBoss:false},{id:'follow-cut',from:1.08,to:1.65,damage:20,interruptsBoss:false,halfWidth:.3}],
  slash:[{id:'cut',from:.38,to:.80,damage:20,interruptsBoss:false,halfWidth:.3}],
  // Only the descending blade deals the heavy hit. Landing/recovery are inactive.
  judgment:[JUDGMENT_STRIKE],
  shieldPush:[{id:'shield-push',from:1.10,to:1.15,damage:10,stun:1.5}],
};
// 0.4: the same two taps as cuts of the longsword (result.cut: tap-cuts.js). What they do is told above; when the blade is where the foe is, there (both hits of the second
// one lie in the one passage of the blade). In the clock of the old clips, which still counts the length of a tap.
const CLIP={slash:1.5,attack:3};
export const TAP_STRIKES=Object.freeze(Object.fromEntries(Object.entries(TAP_BEATS).map(([tap,beat])=>[tap,Object.freeze(beat.strikes.map((s,i)=>Object.freeze({id:s.id,from:s.from*CLIP[tap],to:s.to*CLIP[tap],damage:PLAYER_STRIKES[tap][i].damage,interruptsBoss:PLAYER_STRIKES[tap][i].interruptsBoss,halfWidth:.3})))])));
export const strikesOf=result=>result?.cut?TAP_STRIKES[result.state]:PLAYER_STRIKES[result?.state];
// 0.3 jump: how far the player's model is lifted above its feet (v03/jump-pose.js). The shield is
// judged as if on the ground, so an air guard blocks what the same guard blocks standing.
// 0.2 never sets it (0).
let guardLift=0;
export function setPlayerGuardLift(value){guardLift=Number.isFinite(value)&&value>0?value:0;}
export function playerGuardLift(){return guardLift;}
const liftedFrom=new Vector3(),liftedTo=new Vector3();
/** Clip-time sweeps are clipped to the strike window, including slow frames at 2x. */
export class PlayerStrikeSampler{
  reset(){this.last=null;}
  // lift (0.3 jump): metres the model is above its feet; the blade is judged that much lower,
  // so a slash in the air meets the foes it would meet on the ground. The trail adds it back.
  sample(result,sword,shield,multiHit=true,heading=0,attackBonus=0,dimensions=LEGACY_PLAYER_DIMENSIONS,lift=0){
    // A pressed/held shield only blocks. The outgoing push belongs to a
    // released short tap, even if a slow frame crosses its strike window.
    if(result.actionId==null||result.staggered||result.state==='dodge'||result.shieldPending||result.guarding){this.reset();return null;}
    const node=result.state==='shieldPush'?shield:sword;
    if(!node){this.reset();return null;}
    node.computeWorldMatrix(true);
    const local=result.state==='shieldPush'?[[-.66,0,.192],[.66,0,.192]]:[[-.002,.405,0],[-.002,-.951,0]];
    if(result.state==='slash')local[1]=local[0].map((v,i)=>v+(local[1][i]-v)*1.1);
    // hit-scale.js: the blade reaches further from the grip, the shield's edge is wider.
    const reach=hitScale.playerStrike;
    if(reach!==1){if(result.state==='shieldPush'){local[0][0]*=reach;local[1][0]*=reach;}else local[1]=local[0].map((v,i)=>v+(local[1][i]-v)*reach);}
    const blade=local.map(p=>Vector3.TransformCoordinates(Vector3.FromArray(p),node.getWorldMatrix()).asArray());
    if(lift>0)for(const point of blade)point[1]-=lift;
    const last=this.last?.actionId===result.actionId?this.last:null,from=last?.time??result.clipTime;
    const strikes=!multiHit&&result.state==='attack'?[{id:'thrust-cut',from:.55,to:1.65,damage:18,interruptsBoss:false}]:strikesOf(result);
    const windows=(strikes?.filter(w=>result.clipTime>=w.from&&from<=w.to)||[])
      .map(w=>result.state==='shieldPush'?w:boostSwordStrike(w,attackBonus));
    const at=time=>last&&result.clipTime>from?blade.map((p,k)=>p.map((v,j)=>last.blade[k][j]+(v-last.blade[k][j])*Math.max(0,Math.min(1,(time-from)/(result.clipTime-from))))):blade;
    this.last={actionId:result.actionId,time:result.clipTime,blade};
    const contacts=windows.map(window=>({window,blade:at(Math.min(result.clipTime,window.to)),previous:at(Math.max(from,window.from)),
      lateral:window.halfWidth?{axis:[Math.cos(heading),0,-Math.sin(heading)],halfWidth:window.halfWidth*dimensions.ratio*reach}:null}));
    return {actionId:result.actionId,elapsed:result.actionElapsed??result.clipTime,blade,previous:null,...contacts[0],contacts,
      // A 1 cm contact margin keeps near-edge hits consistent with the V6 grip.
      bladeRadius:(result.state==='shieldPush'?dimensions.shieldStrikeRadius*1.2:dimensions.bladeRadius)*reach};
  }
}

// OBB intersection in the shield's real mesh coordinates; +Z is the visible face.
export function segmentBoxHit(a,b,min,max){
  let lo=0,hi=1;
  for(let k=0;k<3;k++){
    const d=b[k]-a[k];if(Math.abs(d)<1e-9){if(a[k]<min[k]||a[k]>max[k])return false;continue;}
    let x=(min[k]-a[k])/d,y=(max[k]-a[k])/d;if(x>y)[x,y]=[y,x];lo=Math.max(lo,x);hi=Math.min(hi,y);if(lo>hi)return false;
  }return true;
}
export function shieldIntercepts(from,to,shield){
  if(!shield)return false;shield.computeWorldMatrix(true);
  if(guardLift>0){liftedFrom.copyFrom(from);liftedFrom.y+=guardLift;liftedTo.copyFrom(to);liftedTo.y+=guardLift;from=liftedFrom;to=liftedTo;}
  const inverse=shield.getWorldMatrix().clone().invert(),a=Vector3.TransformCoordinates(from,inverse).asArray(),b=Vector3.TransformCoordinates(to,inverse).asArray();
  // Rear contacts do not count as a block, and the shield must actually lie in the path.
  if(a[2]<.10||b[2]>a[2])return false;
  return segmentBoxHit(a,b,[-.69,-1.04,-.03],[.69,1.04,.42]);
}
