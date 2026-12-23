// How a villager's own body fights (0.4, 2026-12-24). It is the very actor who stands in the village (cast-models.js): this lays a
// pose of its own over the clip that plays there (visual.layer) and gives the body back afterwards. No second body.
//
//  - With arms in hand: the companion's recorded cuts and guard (data/party-strokes.json, party-strokes.js) carried over to this
//    skeleton (party-rig.js) from the skeleton they were recorded on (data/militia-rig.json), which stands there as numbers only.
//    On the move the legs are the walk's or the run's, the rest is the guard.
//  - Ringing, reaching for the rack, reeling, down on a knee, and the hurt side held while a wound heals: limb directions
//    (party-poses.js createActorPose).
// One per villager and map visit; allocation only when it is made and when a pose is new.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createPoseMemory,createRetarget,readPose,readRig} from '../party/party-rig.js';
import {createActorPose} from '../party/party-poses.js';
import {readStrokes} from '../party/party-strokes.js';
import {seatOf} from './militia-arms.js';

const m=name=>'mixamorig:'+name,FADE=.2,LOWER=/^(Hips|(Left|Right)(UpLeg|Leg|Foot|ToeBase))$/;
const RIG_URL=new URL('../data/militia-rig.json',import.meta.url),STROKES_URL=new URL('../data/party-strokes.json',import.meta.url);

// The recorded skeleton as party-rig.js reads one: joints with their bind pose over bare numbers.
export function numbersRig(data){
 const joints=[],byName=new Map();
 for(const [name,parent,above,...v] of data.joints){
  const node={name,rotationQuaternion:new Quaternion(v[10],v[11],v[12],v[13]),position:new Vector3(v[0],v[1],v[2])};
  byName.set(name,joints.length);joints.push({node,name,parent,above,scale:above,offset:node.position.clone(),restQ:new Quaternion(v[3],v[4],v[5],v[6]),restP:new Vector3(v[7],v[8],v[9]),q:new Quaternion(),p:new Vector3(),out:new Quaternion(),outP:new Vector3(),pair:-1,carry:null});
 }
 return {joints,byName,joint:name=>joints[byName.get(name)]??null,blade:Vector3.FromArray(data.blade),palm:Vector3.FromArray(data.palm)};
}
let loaded=null;
const getJson=url=>fetch(url).then(response=>{if(!response.ok)throw new Error('militia '+response.status);return response.json();});
// Both files once for the page: {rig, strokes}. Shared by all: a pose is written and carried over in one go.
export function loadDrill({json=getJson}={}){return loaded??=Promise.all([json(RIG_URL),json(STROKES_URL)]).then(([rig,strokes])=>({rig:numbersRig(rig),strokes:readStrokes(strokes)})).catch(error=>{loaded=null;throw error;});}

const limb=(side,part,first,second)=>part==='arm'?[[m(side+'Arm'),m(side+'ForeArm'),first],[m(side+'ForeArm'),m(side+'Hand'),second]]:[[m(side+'UpLeg'),m(side+'Leg'),first],[m(side+'Leg'),m(side+'Foot'),second]];
const palm=(side,v)=>[m(side+'Hand'),m(side+'HandMiddle1'),v];
const back=(a,b,c,d)=>[[m('Spine'),m('Spine1'),a],[m('Spine1'),m('Spine2'),b],[m('Spine2'),m('Neck'),c],[m('Neck'),m('Head'),d]];
const foot=(side,v)=>[m(side+'Foot'),m(side+'ToeBase'),v];
// [up, ahead, to the left]
export const BODY_POSES=Object.freeze({
 // The rope pulled down, and let up again.
 pull:{rest:null,chains:[...back([1,.16,0],[1,.20,0],[1,.20,0],[1,.05,0]),...limb('Right','arm',[-.55,.80,-.06],[.55,.95,.18]),...limb('Left','arm',[-.75,.70,-.02],[.10,1,-.20])]},
 reachUp:{rest:null,chains:[...back([1,.03,0],[1,.0,0],[1,-.02,0],[1,-.18,0]),...limb('Right','arm',[.45,.95,.02],[1,.55,.10]),...limb('Left','arm',[-.05,1,-.02],[.9,.75,-.10])]},
 // A hand to the shaft in the rack.
 take:{rest:null,chains:[...back([1,.10,0],[1,.14,0],[1,.14,0],[1,.10,0]),...limb('Right','arm',[-.50,.90,-.05],[.05,1,.12]),...limb('Left','arm',[-.90,.40,.12],[-.4,.9,-.1])]},
 // To the hilt behind the right shoulder.
 behind:{rest:null,chains:[...limb('Right','arm',[.70,.35,-.62],[.35,-.80,.35]),...limb('Left','arm',[-.95,.20,.20],[-.6,.7,-.2])]},
 // A blow taken.
 reel:{rest:null,chains:[...back([1,-.10,.06],[1,-.16,.10],[1,-.14,.12],[1,.24,.05]),...limb('Left','leg',[-1,.36,.12],[-1,-.22,.02]),...limb('Right','leg',[-1,-.16,-.12],[-1,-.42,-.02])]},
 // Down on the left knee, the right hand on what stands beside him, the left at his side.
 down:{rest:'all',chains:[...back([1,.22,.03],[1,.32,.05],[1,.34,.06],[1,.42,.02]),...limb('Left','leg',[-.99,.12,.14],[.09,-1,-.02]),foot('Left',[-.86,-.50,0]),...limb('Right','leg',[.13,1,-.24],[-1,-.04,-.02]),foot('Right',[-.25,1,-.10]),
  ...limb('Right','arm',[-.55,.75,-.35],[.35,.90,-.10]),...limb('Left','arm',[-.92,.10,.42],[-.30,.75,-.72])],reach:'staff',points:{right:[.05,.70,-.72]},thumbs:{right:[1,0,.1]}},
 // Hurt, on his feet: a little bent over the side he holds.
 hurt:{rest:null,chains:[...back([1,.06,.05],[1,.10,.09],[1,.09,.08],[1,.04,-.02]),...limb('Left','arm',[-.92,-.06,.44],[-.34,.42,-.92]),palm('Left',[-.12,-.05,-1])]},
 // The same on a bench or a cot's edge.
 hurtSit:{rest:'all',chains:[...back([1,.06,.04],[1,.14,.07],[1,.16,.06],[1,.16,-.02]),...limb('Left','leg',[-.12,1,.16],[-1,.08,.02]),...limb('Right','leg',[-.12,1,-.16],[-1,.02,-.02]),...limb('Left','arm',[-.92,-.02,.42],[-.34,.42,-.92]),palm('Left',[-.12,-.05,-1]),...limb('Right','arm',[-.86,.48,-.14],[-.45,1,.10])]},
});
const ease=u=>u*u*(3-2*u);
export function createMilitiaBody({drill,root,asset,height=1.75}){
 const rig=readRig(asset),source=drill.rig,strokes=drill.strokes,hipS=source.joint('Hips').restP.y||1,hipT=rig.joint('Hips')?.restP?.y||1;
 const retarget=createRetarget(source,rig,{fit:hipS/hipT}),nodes=rig.joints.map(joint=>joint.node),actor=createActorPose(root,{nodes,height});
 const lower=rig.joints.filter(joint=>LOWER.test(joint.name)),legs=lower.map(()=>new Quaternion()),hips=rig.joint('Hips'),hipsAt=new Vector3();
 const hand=rig.joint('RightHand'),chest=rig.joint('Spine2'),ahead=Math.sign((rig.joint('LeftToeBase')?.restP?.z??1)-(rig.joint('LeftFoot')?.restP?.z??0))||1,left=Math.sign((rig.joint('LeftArm')?.restP?.x??1)-(rig.joint('RightArm')?.restP?.x??-1))||1;
 let mode='',fade=0,moving=0,raise=0,clock=Math.random()*3,known=false,last=createPoseMemory(rig),from=createPoseMemory(rig);const HANDS={hands:true},loops=['Right','Left'].map(side=>['Index1','Index3','Middle1','Middle3','Ring1','Ring3'].map(name=>source.joint(side+'Hand'+name)).filter(Boolean)),fists=[new Vector3(),new Vector3()],along=new Vector3();
 // The left fist on the same shaft as the right one: in some cuts the swordsman's was beside it, or off the hilt for a moment.
 function onShaft(){
  for(let i=0;i<2;i++){fists[i].setAll(0);for(const joint of loops[i])fists[i].addInPlace(joint.p);fists[i].scaleInPlace(1/loops[i].length);}
  source.blade.rotateByQuaternionToRef(source.joint('RightHand').q,along);const dx=fists[0].x-fists[1].x,dy=fists[0].y-fists[1].y,dz=fists[0].z-fists[1].z,s=Math.max(.11,Math.min(.20,dx*along.x+dy*along.y+dz*along.z)),p=source.joint('LeftHand').p,x=dx-along.x*s,y=dy-along.y*s,z=dz-along.z*s,k=Math.max(0,Math.min(1,(.42-Math.hypot(x,y,z))/.14));
  p.x+=x*k;p.y+=y*k;p.z+=z*k;
 }
 // The space of a joint in metres of the model.
 const inside=(joint,v)=>v.applyRotationQuaternionInPlace(joint.restQ.clone().conjugateInPlace());
 const unit=joint=>1/(joint.scale||1);
 // Which way the hilt runs through this fist, and where it lies in it, carried over with the hand itself.
 const carried=hand.carry?hand.carry.clone().conjugateInPlace():Quaternion.Identity(),blade=source.blade.clone().applyRotationQuaternionInPlace(carried).normalize(),palm=source.palm.clone().scaleInPlace(hipT/hipS).applyRotationQuaternionInPlace(carried),knuckles=new Vector3(0,1,0).applyRotationQuaternionInPlace(carried);
 const seats={
  hand:spec=>({node:hand.node,...seatOf(spec,blade,knuckles,palm,unit(hand))}),
  // Slung across the back: the grip over the right shoulder, the point toward the left hip.
  back:(spec,depth=.17)=>{const down=!!spec.down,a=inside(chest,new Vector3(left*(down?.52:-.42),down?-.85:.9,0)),e=inside(chest,new Vector3(left*.85,.52,0)),long=spec.reach+.2,mid=new Vector3(left*(down?-.13:.02),down?.20:-.12,-depth*ahead);return {node:chest.node,...seatOf(spec,a,e,inside(chest,mid),unit(chest)),long};},
 };
 return {
  root,rig,seats,left,
  // A weapon that stands beside him: grip and direction in the space of his root.
  stand:(spec,grip,axis,size)=>({...seatOf(spec,axis,new Vector3(1,0,0),grip,1/size)}),
  get raise(){return raise;},get mode(){return mode;},
  // Nothing of it is left on the body.
  get done(){return mode===''&&fade<=0;},
  // Drawn over the clip that has just been sampled. what: {pose, stroke, at, arms, speed, yaw, reach}: a pose of BODY_POSES, else a
  // recorded cut at its second, else (arms) the guard. Returns true while the body is this one's own.
  draw(what,dt){
   clock+=dt;const next=what.pose?what.pose:what.stroke||what.arms?'arms':'';
   if(next!==mode){if(known){const was=from;from=last;last=was;fade=FADE;}if(what.pose||BODY_POSES[mode])actor.set(what.pose?BODY_POSES[what.pose]:null);mode=next;}
   raise=0;
   if(what.pose)raise=actor.apply(dt,{facing:what.yaw,seconds:what.pose==='reel'?.12:.24,reach:what.reach??null});
   else if(next){
    const run=what.speed>.25&&!what.stroke;moving+=((run?1:0)-moving)*Math.min(1,dt*9);const step=moving>.01;
    if(step){for(let i=0;i<lower.length;i++)legs[i].copyFrom(lower[i].node.rotationQuaternion);hipsAt.copyFrom(hips.node.position);}
    if(what.stroke)what.stroke.write(source,Math.min(what.at,what.stroke.seconds));else strokes.guard(source,clock);
    readPose(source);onShaft();retarget.apply(1,HANDS);
    if(step){const k=ease(Math.min(1,moving));for(let i=0;i<lower.length;i++){const q=lower[i].node.rotationQuaternion;Quaternion.SlerpToRef(q,legs[i],k,q);lower[i].node.markAsDirty();}Vector3.LerpToRef(hips.node.position,hipsAt,k,hips.node.position);}
   }else moving=0;
   if(fade>0){fade=Math.max(0,fade-dt);from.blend(ease(fade/FADE));}
   last.store();known=true;if(raise)root.position.y+=raise;
   return mode!=='';
  },
  // The body was drawn without this for a while: nothing of an old pose is blended in.
  forget(){known=false;fade=0;mode='';moving=0;},
 };
}
