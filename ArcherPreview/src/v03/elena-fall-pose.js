// The fallen saint's hand (2026-12-02, user: the fall's talk was one stiff body seen from above).
// She lies on her back at the end of her Knock_Down clip, arms spread. Over that clip pose:
//  · her head tips toward the hero;
//  · reaching (0..1): her left hand, the one on the rift's side, lifts off the ground and her head
//    turns up after it ("Joachim... Joachim...");
//  · pleading (0..1): the arm straight up, her head off the ground ("help me, Vivian").
// Directions are [up, front, left] in her root's frame (bone-pose.js): on her back her head lies
// toward -front, so up is the cave's up and left is her own left. elena-fight.js turns her root so
// that left is toward the rift. The arm's first directions are where the clip leaves it (read from the
// model in the running game), so reaching 0 changes only her head.
// Two poses, the second starting where the first ends, both at full weight: faded against each other
// by weight they would over-turn the forearm (story-poses.js, the coachman's rise).
// Lifetime: made when she is laid down under the veil, dropped when the cut ends (elena-fight.js
// end()); it holds her nodes only. Nothing is allocated per frame.
import {createBonePose} from './bone-pose.js';
const M='mixamorig:';
export const SAINT_REACH_CHAINS=Object.freeze([
 [M+'Neck',M+'Head',[.3,-1,-.25],[.35,-1,.15]],[M+'Head',M+'HeadTop_End',[.35,-1,-.45],[.4,-1,.2]],
 [M+'LeftArm',M+'LeftForeArm',[-.1,-.23,1],[.6,-.35,.75]],[M+'LeftForeArm',M+'LeftHand',[-.2,-.5,1],[.9,-.3,.35]],
]);
export const SAINT_PLEA_CHAINS=Object.freeze([
 [M+'Neck',M+'Head',[.35,-1,.15],[.5,-1,.1]],[M+'Head',M+'HeadTop_End',[.4,-1,.2],[.55,-1,.1]],
 [M+'LeftArm',M+'LeftForeArm',[.6,-.35,.75],[1,-.2,.4]],[M+'LeftForeArm',M+'LeftHand',[.9,-.3,.35],[1,-.3,.05]],
]);
// tremble: how far the reaching hand shakes (share of the reach), at `rate` radians a second.
export const SAINT_FALL_POSE=Object.freeze({tremble:.05,rate:9});
const clamp01=v=>v<0?0:v>1?1:v;
// rest: where the clip she lies in leaves that arm, when it is another than Knock_Down's: {bone: direction}.
export function createSaintFallPose(root,{nodes=null,rest=null}={}){
 const chains=rest?SAINT_REACH_CHAINS.map(([from,to,first,last])=>[from,to,rest[from.slice(M.length)]??first,last]):SAINT_REACH_CHAINS;
 const list=nodes??root.getDescendants(false),reach=createBonePose(root,chains,{nodes:list}),plea=createBonePose(root,SAINT_PLEA_CHAINS,{nodes:list});
 return {
  get ready(){return reach.ready&&plea.ready;},
  // After her clip is sampled, every frame she is held down. time: seconds, for the tremble.
  apply(reaching,pleading,time){
   const T=SAINT_FALL_POSE.tremble,r=clamp01(reaching),p=clamp01(pleading),shake=T*Math.sin(time*SAINT_FALL_POSE.rate)*Math.min(1,r*3);
   reach.apply(1,clamp01(r*(1-T)+shake*(1-p)+T*p));
   if(p>0)plea.apply(1,clamp01(p*r*(1-T*.5)+shake*p*.5));
  },
 };
}
