// Poses the 0.3 opening needs and the models have no clip for (2026-11-20):
// the driver thrown from the bench and lying on the ground, and both men
// pushing the wagon back onto its wheels. Directions are [up, front, left] in
// the body's own frame (bone-pose.js); joints only bend, by amounts a body
// can do, so skin and clothes are not pulled out of shape.
import {createBonePose,createGroundContact,createClipFade} from './bone-pose.js';

// Lying on the back (the body's front faces the sky, so a negative front
// points into the ground: limbs slope down from the joints to rest on it).
// Retuned for the coachman's own rig (2026-12-02, measured on coachman.glb posed outside the game: the
// old values, set for the blacksmith sheet, buried his right foot 7-11 cm and held both hands 6-9 cm off
// the ground). His right arm no longer has to hang by his side (the apron skinned to that hand went
// with the old model): the elbow lies out from the body and the hand rests on his belly. The legs lie
// a little apart, the left turned out.
// The second direction is the same body stirring in pain (2026-11-20, user:
// he must not lie dead still): the chest lifts, the head rolls over to the
// other side, the hand comes off the ground a little, the knee draws up. The
// story moves slowly between the two.
export const LIE_CHAINS=Object.freeze([
 ['mixamorig:Spine','mixamorig:Spine1',[1,.02,.04]],['mixamorig:Spine1','mixamorig:Spine2',[1,.03,.07],[1,.07,.03]],['mixamorig:Spine2','mixamorig:Neck',[1,.04,.09],[1,.11,.02]],
 // the head rolled to its left, resting
 ['mixamorig:Neck','mixamorig:Head',[1,.06,.28],[1,.13,-.1]],['mixamorig:Head','mixamorig:HeadTop_End',[1,.02,.42],[1,.1,-.18]],
 // left arm flung out, elbow bent, hand up by the head
 ['mixamorig:LeftArm','mixamorig:LeftForeArm',[-.2,-.3,1],[-.34,-.2,1]],['mixamorig:LeftForeArm','mixamorig:LeftHand',[.8,-.06,.6],[.56,.14,.8]],
 // right elbow out from the body, the hand on his belly (stirring: it moves up toward the chest)
 ['mixamorig:RightArm','mixamorig:RightForeArm',[-.62,-.3,-.78],[-.66,-.22,-.7]],['mixamorig:RightForeArm','mixamorig:RightHand',[-.1,.42,1],[.2,.5,1]],
 // left leg out and turned, right knee a little up and out
 ['mixamorig:LeftUpLeg','mixamorig:LeftLeg',[-1,-.06,.42]],['mixamorig:LeftLeg','mixamorig:LeftFoot',[-1,-.06,-.12]],
 ['mixamorig:RightUpLeg','mixamorig:RightLeg',[-1,.3,-.4],[-1,.48,-.3]],['mixamorig:RightLeg','mixamorig:RightFoot',[-1,-.24,.2],[-.9,-.4,.16]],
]);

// In the air off the bench (2026-12-02): arms thrown up and wide, the back arched, one knee drawn up.
// It comes in over the seated clip as he leaves the bench and gives way to the lying pose as he lands.
export const FLAIL_CHAINS=Object.freeze([
 ['mixamorig:Spine','mixamorig:Spine1',[1,-.1,0]],['mixamorig:Spine1','mixamorig:Spine2',[1,-.16,0]],['mixamorig:Spine2','mixamorig:Neck',[1,-.1,0]],['mixamorig:Neck','mixamorig:Head',[1,.25,.1]],
 ['mixamorig:LeftArm','mixamorig:LeftForeArm',[.45,.2,1]],['mixamorig:LeftForeArm','mixamorig:LeftHand',[1,.35,.35]],
 ['mixamorig:RightArm','mixamorig:RightForeArm',[.3,.35,-1]],['mixamorig:RightForeArm','mixamorig:RightHand',[.9,.5,-.2]],
 ['mixamorig:LeftUpLeg','mixamorig:LeftLeg',[-1,.45,.3]],['mixamorig:LeftLeg','mixamorig:LeftFoot',[-1,-.35,.1]],
 ['mixamorig:RightUpLeg','mixamorig:RightLeg',[-.7,.85,-.3]],['mixamorig:RightLeg','mixamorig:RightFoot',[-.8,-.6,0]],
]);

// Sitting up on the ground (2026-12-02): legs out in front, a little bent (hips and heels both stay
// on the ground on the way up from lying), the right hand planted beside him, the head bowed into the
// left hand. The second direction lowers that hand to his knee and lifts the head: the story holds him
// there a moment before he gets up.
export const SIT_UP_CHAINS=Object.freeze([
 ['mixamorig:Spine','mixamorig:Spine1',[1,.1,0]],['mixamorig:Spine1','mixamorig:Spine2',[1,.22,0]],['mixamorig:Spine2','mixamorig:Neck',[1,.3,0]],
 ['mixamorig:Neck','mixamorig:Head',[1,.45,.06],[1,.2,0]],['mixamorig:Head','mixamorig:HeadTop_End',[1,.4,.1],[1,.12,0]],
 ['mixamorig:LeftArm','mixamorig:LeftForeArm',[-.25,1,.3],[-.8,.6,.2]],['mixamorig:LeftForeArm','mixamorig:LeftHand',[1,.05,-.45],[-.3,1,-.1]],
 ['mixamorig:RightArm','mixamorig:RightForeArm',[-1,-.28,-.42]],['mixamorig:RightForeArm','mixamorig:RightHand',[-1,-.02,-.12]],
 ['mixamorig:LeftUpLeg','mixamorig:LeftLeg',[.34,1,.22]],['mixamorig:LeftLeg','mixamorig:LeftFoot',[-.36,1,0]],
 ['mixamorig:RightUpLeg','mixamorig:RightLeg',[.2,1,-.3]],['mixamorig:RightLeg','mixamorig:RightFoot',[-.22,1,.06]],
]);

// Getting up: his feet drawn under him in a low squat, the left hand pushing on that knee, his weight
// a little to his left. (A half kneel was tried first: between sitting and kneeling the leg has to pass
// through straight, which stood him up and sat him down again; seen in the game, 2026-12-02.)
export const SQUAT_CHAINS=Object.freeze([
 ['mixamorig:Spine','mixamorig:Spine1',[1,.42,.04]],['mixamorig:Spine1','mixamorig:Spine2',[1,.48,.05]],['mixamorig:Spine2','mixamorig:Neck',[1,.42,.04]],['mixamorig:Neck','mixamorig:Head',[1,.12,0]],
 ['mixamorig:LeftArm','mixamorig:LeftForeArm',[-.7,.7,.2]],['mixamorig:LeftForeArm','mixamorig:LeftHand',[-.75,.6,-.2]],
 ['mixamorig:RightArm','mixamorig:RightForeArm',[-1,.25,-.28]],['mixamorig:RightForeArm','mixamorig:RightHand',[-.9,.42,.02]],
 ['mixamorig:LeftUpLeg','mixamorig:LeftLeg',[-.22,1,.2]],['mixamorig:LeftLeg','mixamorig:LeftFoot',[-1,-.3,0]],
 ['mixamorig:RightUpLeg','mixamorig:RightLeg',[-.42,1,-.16]],['mixamorig:RightLeg','mixamorig:RightFoot',[-1,-.5,0]],
]);

// The rise, one pose leading into the next: each row carries the direction it starts from and the one
// it ends at, and the story moves `blend` between them. (Two poses faded against each other by weight
// over-turn every child joint: the thigh's turn carries the shin, which then turns again. Seen in the
// game: his shins dug 36 degrees into the ground half way up.)
const firstOf=row=>row[2],lastOf=row=>row[3]??row[2];
function leading(from,to,start,end){
 const rows=[],seen=new Set();
 for(const row of from){if(!Array.isArray(row))continue;const next=to.find(other=>Array.isArray(other)&&other[0]===row[0]&&other[1]===row[1]);rows.push([row[0],row[1],start(row),next?end(next):start(row)]);seen.add(row[0]+'>'+row[1]);}
 for(const row of to)if(Array.isArray(row)&&!seen.has(row[0]+'>'+row[1]))rows.push([row[0],row[1],end(row),end(row)]);
 return Object.freeze(rows);
}
export const RISE_SIT_CHAINS=leading(LIE_CHAINS,SIT_UP_CHAINS,firstOf,firstOf);   // lying -> sitting up, hand at his head
export const RISE_HAND_CHAINS=leading(SIT_UP_CHAINS,SIT_UP_CHAINS,firstOf,lastOf); // the hand comes down to his knee
export const RISE_FEET_CHAINS=leading(SIT_UP_CHAINS,SQUAT_CHAINS,lastOf,firstOf);  // sitting -> feet under him

// What a posed body may rest on, parents before children: [joint, its radius at model scale 1];
// a foot is marked -1 (bone-pose.js createGroundContact: the heel lying down, the sole standing).
export const BODY_CONTACT=Object.freeze([
 ['mixamorig:Hips',.13],['mixamorig:Spine2',.14],['mixamorig:Head',.1],
 ['mixamorig:LeftLeg',.07],['mixamorig:LeftFoot',-1],['mixamorig:LeftToeBase',.04],
 ['mixamorig:RightLeg',.07],['mixamorig:RightFoot',-1],['mixamorig:RightToeBase',.04],
 ['mixamorig:LeftForeArm',.05],['mixamorig:LeftHand',.045],['mixamorig:RightForeArm',.05],['mixamorig:RightHand',.045],
]);

// Pushing: the trunk leans into it and both arms reach for the wagon. The
// second direction is for hands high over the head (the roof edge when the
// wagon is half way up); blend moves between the two.
export const PUSH_CHAINS=Object.freeze([
 ['mixamorig:Spine','mixamorig:Spine1',[1,.3,0],[1,.12,0]],['mixamorig:Spine1','mixamorig:Spine2',[1,.4,0],[1,.16,0]],['mixamorig:Spine2','mixamorig:Neck',[1,.45,0],[1,.18,0]],
 ['mixamorig:Neck','mixamorig:Head',[1,.25,0],[1,-.05,0]],['mixamorig:Head','mixamorig:HeadTop_End',[1,.02,0],[1,-.3,0]],
 ['mixamorig:LeftArm','mixamorig:LeftForeArm',[-.45,1,.24],[.6,.85,.2]],['mixamorig:LeftForeArm','mixamorig:LeftHand',[-.1,1,-.12],[.95,.45,-.06]],
 ['mixamorig:RightArm','mixamorig:RightForeArm',[-.45,1,-.24],[.6,.85,-.2]],['mixamorig:RightForeArm','mixamorig:RightHand',[-.1,1,.12],[.95,.45,.06]],
]);
// The driver pushes with his left arm and shoulder; his right arm stays low
// (the apron follows that hand, see LIE_CHAINS).
export const PUSH_CHAINS_LEFT=Object.freeze([
 ...PUSH_CHAINS.slice(0,7),
 ['mixamorig:RightArm','mixamorig:RightForeArm',[-1,.22,-.2]],['mixamorig:RightForeArm','mixamorig:RightHand',[-.85,.5,-.02]],
]);
// The stance: one leg forward and bent, the other back and straight. The
// second direction is the mirrored stance, so blend steps from one foot to
// the other between heaves.
export const STEP_CHAINS=Object.freeze([
 ['mixamorig:LeftUpLeg','mixamorig:LeftLeg',[-.8,.6,.08],[-1,-.4,.08]],['mixamorig:LeftLeg','mixamorig:LeftFoot',[-1,-.12,0],[-.9,-.45,0]],
 ['mixamorig:RightUpLeg','mixamorig:RightLeg',[-1,-.4,-.08],[-.8,.6,-.08]],['mixamorig:RightLeg','mixamorig:RightFoot',[-.9,-.45,0],[-1,-.12,0]],
]);

// Half way up from the ground: knees bent under him, trunk leaning forward,
// hands down toward the knees (between sitting and standing).
export const CROUCH_CHAINS=Object.freeze([
 ['mixamorig:Spine','mixamorig:Spine1',[1,.4,0]],['mixamorig:Spine1','mixamorig:Spine2',[1,.45,0]],['mixamorig:Spine2','mixamorig:Neck',[1,.4,0]],
 ['mixamorig:Neck','mixamorig:Head',[1,.15,0]],
 ['mixamorig:LeftArm','mixamorig:LeftForeArm',[-.85,.45,.22]],['mixamorig:LeftForeArm','mixamorig:LeftHand',[-.75,.6,-.08]],
 ['mixamorig:RightArm','mixamorig:RightForeArm',[-1,.3,-.2]],['mixamorig:RightForeArm','mixamorig:RightHand',[-.9,.4,0]],
 ['mixamorig:LeftUpLeg','mixamorig:LeftLeg',[-.3,1,.14]],['mixamorig:LeftLeg','mixamorig:LeftFoot',[-1,-.4,0]],
 ['mixamorig:RightUpLeg','mixamorig:RightLeg',[-.3,1,-.14]],['mixamorig:RightLeg','mixamorig:RightFoot',[-1,-.4,0]],
]);

export function createLiePose(root,options){return createBonePose(root,LIE_CHAINS,options);}
export function createCrouchPose(root,options){return createBonePose(root,CROUCH_CHAINS,options);}
export function createFlailPose(root,options){return createBonePose(root,FLAIL_CHAINS,options);}
export function createSitUpPose(root,options){return createBonePose(root,SIT_UP_CHAINS,options);}
export function createSquatPose(root,options){return createBonePose(root,SQUAT_CHAINS,options);}
// The rise's poses, applied in this order every frame (sitUp over the lying pose, then hand, then feet:
// a different order leaves the limbs twisted differently about their own length), and fade, which hands
// the posed joints back to the playing clip as he straightens up.
export function createRisePoses(root,options){
 return {sitUp:createBonePose(root,RISE_SIT_CHAINS,options),hand:createBonePose(root,RISE_HAND_CHAINS,options),feet:createBonePose(root,RISE_FEET_CHAINS,options),
  fade:createClipFade(root,RISE_FEET_CHAINS.map(row=>row[0]),options)};
}
export function createBodyContact(root,options){return createGroundContact(root,BODY_CONTACT,options);}
// apply(weight, high, step): high 0 hands at chest height .. 1 over the head;
// step 0 left foot forward .. 1 right foot forward.
export function createPushPose(root,{leftOnly=false,...options}={}){
 const arms=createBonePose(root,leftOnly?PUSH_CHAINS_LEFT:PUSH_CHAINS,options),legs=createBonePose(root,STEP_CHAINS,options);
 return {
  get ready(){return arms.ready&&legs.ready;},
  feetAbove:()=>legs.feetAbove(),
  apply(weight,high=0,step=0){legs.apply(weight,step);arms.apply(weight,high);},
 };
}
