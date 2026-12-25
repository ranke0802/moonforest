// What Elena and Joachim do with their bodies in a told scene (0.4, chapter 2) and have no clip for: kneeling at a wound,
// sitting side by side, an arm held out, a head on a shoulder. Limb directions are set over an idle clip (bone-pose.js:
// [up, front, left] in the body's own frame; joints only bend, nothing stretches), the head then looks at someone, and
// the body is set down on what touches the ground.
//
// createActorPose(root, {nodes, height}) → apply(dt, {pose, look:{x,y,z}|null, yaw, ground}) once a frame after the clip
// is sampled. No allocation in apply(); one per actor and map visit, nothing to dispose.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createBonePose,createGroundContact} from '../bone-pose.js';
import {createJointLine} from '../../pose-matrices.js';
import {createJointSettle,wrists} from '../joint-settle.js';

const m=name=>'mixamorig:'+name;
const limb=(side,kind,first,second)=>kind==='arm'?[[m(side+'Arm'),m(side+'ForeArm'),first],[m(side+'ForeArm'),m(side+'Hand'),second]]:[[m(side+'UpLeg'),m(side+'Leg'),first],[m(side+'Leg'),m(side+'Foot'),second]];
const mirror=v=>[v[0],v[1],-v[2]];
const arms=(upper,lower)=>[...limb('Left','arm',upper,lower),...limb('Right','arm',mirror(upper),mirror(lower))];
const legs=(thigh,shin)=>[...limb('Left','leg',thigh,shin),...limb('Right','leg',mirror(thigh),mirror(shin))];
// Sitting on the ground: the thighs rise by `up` for every metre ahead, the shins go down again to where the heels touch
// (thigh and shin are as long as each other, .42 m on a body of 1.7; the hips' joint is .1 above the ground, the ankle .085).
export function sitLegs(up,out){const l=Math.hypot(up,1),knee=.105+.42*up/l,down=Math.max(-.2,Math.min(.98,(knee-.085)/.42)),ahead=Math.sqrt(1-down*down);return [[up,1,out],[-down,ahead,out*.1]];}
const seated=(up,out)=>{const [thigh,shin]=sitLegs(up,out);return legs(thigh,shin);};
const foot=(side,v)=>[m(side+'Foot'),m(side+'ToeBase'),v];
const feet=v=>[foot('Left',v),foot('Right',mirror(v))];
const back=(low,mid,high,neck)=>[[m('Spine'),m('Spine1'),low],[m('Spine1'),m('Spine2'),mid],[m('Spine2'),m('Neck'),high],[m('Neck'),m('Head'),neck]];
// On her heels: the legs Elena sits with in her long skirt. With her knees drawn up they came through it (its cloth hangs from the waist and
// goes no higher than level, skirt-legs.js); so it lies round her and covers them, as when she kneels.
const onHeels=()=>[...legs([-.46,1,.1],[-.11,-1,-.02]),...feet([-.3,-1,0])];
// Her hands in her lap, palms down, wrists straight: the right one on her skirt, the left on the back of it (until 2026-12-25 they lay palms up, one through the
// other). Measured on her: clear of the bag at her left hip, so that arm-room.js has nothing to turn away. bench: beside each other, on a lap that is level.
const onLap=(left,right)=>[...limb('Left','arm',...left),...limb('Right','arm',...right)],LAP=wrists([72,-8,0],[74,-24,2]);
const lap=()=>onLap([[-.93,.24,.16],[-.32,1,-.80]],[[-.94,.12,-.16],[-.72,1,.54]]),levelLap=()=>onLap([[-.93,.20,.12],[-.45,1,-.60]],[[-.93,.15,-.13],[-.55,1,.55]]);
// His hands on his own knees, palms down, the fingers over them (each forearm measured on him: the hand lies on the leather and goes no deeper than 6 mm).
const KNEES=wrists([62,20,0]);
const both=v=>Object.freeze({left:Object.freeze(v),right:Object.freeze(mirror(v))});
const L=(...rows)=>Object.freeze(rows.flat());

// rest: what carries the weight ('all': the lowest joint; 'seat': the hips; null: the clip's own feet). clip: what plays
// under it. still: no breathing sway of the clip's arms matters (the chains hold them).
export const POSES=Object.freeze({
 stand:Object.freeze({clip:'Idle_Stand',chains:null,rest:null}),
 // Holding a hurt arm.
 lean:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(back([1,.05,0],[1,.09,.02],[1,.1,.04],[1,.2,.03]),limb('Left','arm',[-1,.18,.2],[-.12,.95,-.5]),limb('Right','arm',[-.9,.42,-.12],[-.1,.7,.85]))}),
 // Down on her heels at his side, both hands busy at the arm he holds out.
 kneel:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.18,0],[1,.27,0],[1,.32,0],[1,.40,0]),legs([-.46,1,.14],[-.11,-1,-.02]),feet([-.3,-1,0]),arms([-.80,.62,.14],[-.30,1,-.26])),reach:'arm',points:Object.freeze({left:Object.freeze([-.42,1,-.2]),right:Object.freeze([-.3,1,.2])}),thumbs:Object.freeze({left:Object.freeze([.45,0,-1]),right:Object.freeze([.45,0,1])})}),
 // The same, her hands at the ribbon on his upper arm.
 kneelTie:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.22,0],[1,.32,0],[1,.36,0],[1,.30,0]),legs([-.46,1,.14],[-.11,-1,-.02]),feet([-.3,-1,0]),limb('Left','arm',[-1,.46,.29],[.05,1,-.3]),limb('Right','arm',[-1,1.36,.15],[.05,1,.3])),reach:'ribbon',points:Object.freeze({left:Object.freeze([-.13,1,-.52]),right:Object.freeze([.28,1,-.43])}),thumbs:Object.freeze({left:Object.freeze([1.09,.06,-.34]),right:Object.freeze([.62,-.21,-.23])}),grip:Object.freeze([.58,.67,.29])}),
 // Both knees down beside someone who lies there, bowed low over him: her knees stay clear of his side, her hands lie on his breast.
 kneelLow:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,1.9,0],[1,2.8,0],[1,3.0,0],[1,.75,0]),legs([-.5,1,.14],[-.12,-1,-.02]),feet([-.32,-1,0]),arms([-.82,.62,.12],[-.5,1,-.22])),reach:'chest',
  points:Object.freeze({left:Object.freeze([-.55,1,-.2]),right:Object.freeze([-.55,1,.2])}),thumbs:Object.freeze({left:Object.freeze([.3,0,-1]),right:Object.freeze([.3,0,1])})}),
 // On the ground, back against something, one arm given.
 sitGround:Object.freeze({sits:true,clip:'Idle_Stand',rest:'all',chains:L(back([1,-.12,0],[1,-.04,0],[1,.1,0],[1,.16,0]),seated(.72,.2),feet([-.18,1,.08]),limb('Left','arm',[-.5,.84,.34],[-.02,1,.02]),limb('Right','arm',[-.8,.55,-.28],[-.16,1,.14]))}),
 // Side by side on the ground, arms round the knees.
 sitKnees:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.06,0],[1,.14,0],[1,.18,0],[1,.16,0]),seated(1.15,.1),feet([-.18,1,.06]),arms([-.72,.72,.16],[-.2,1,-.62]))}),
 sitGroundB:Object.freeze({sits:true,clip:'Idle_Stand',rest:'all',chains:L(back([1,-.06,0],[1,.02,0],[1,.12,0],[1,.16,0]),seated(.8,.26),feet([-.18,1,.1]),limb('Left','arm',[-1,1.60,.18],[-.08,1,-.07]),limb('Right','arm',[-1,.55,-.70],[-.17,1,.12])),hands:KNEES}),
 // The wounded arm held out to her, who kneels before him.
 sitOffer:Object.freeze({sits:true,clip:'Idle_Stand',rest:'all',chains:L(back([1,-.08,0],[1,0,0],[1,.1,0],[1,.16,0]),limb('Left','leg',...sitLegs(.34,.06)),limb('Right','leg',...sitLegs(.86,.2).map(mirror)),feet([-.18,1,.08]),limb('Left','arm',[-.42,.9,.1],[.14,.98,-.1]),limb('Right','arm',[-.9,.12,-.4],[-.9,.42,.04]))}),
 // The same, a little nearer to her (she sits at his left, where the ribbon is).
 sitClose:Object.freeze({sits:true,clip:'Idle_Stand',rest:'all',chains:L(back([1,-.04,.08],[1,.04,.13],[1,.12,.1],[1,.16,.06]),limb('Left','leg',...sitLegs(.8,-.04)),limb('Right','leg',...sitLegs(.8,.26).map(mirror)),feet([-.18,1,.1]),limb('Left','arm',[-1,.94,.19],[-.30,1,-.11]),limb('Right','arm',[-1,.55,-.80],[-.21,1,.11])),hands:KNEES}),
 // On the tower's boards behind the rail: legs folded in front.
 // On her heels, the skirt over her knees, both hands in her lap.
 sitHeels:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.02,0],[1,.05,0],[1,.08,0],[1,.1,0]),onHeels(),lap()),hands:LAP}),
 sit:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.02,0],[1,.08,0],[1,.12,0],[1,.12,0]),onHeels(),lap()),hands:LAP}),
 sitB:Object.freeze({sits:true,clip:'Idle_Stand',rest:'all',chains:L(back([1,-.08,0],[1,0,0],[1,.1,0],[1,.14,0]),seated(.7,.26),feet([-.18,1,.1]),limb('Left','arm',[-1,.39,.67],[-.07,1,-.07]),limb('Right','arm',[-1,1.26,-.65],[-.29,1,.05])),hands:KNEES}),
 sitGive:Object.freeze({sits:true,clip:'Idle_Stand',rest:'all',chains:L(back([1,-.06,0],[1,.02,0],[1,.1,0],[1,.16,0]),seated(.7,.26),feet([-.18,1,.1]),limb('Left','arm',[-.66,.62,.5],[.02,.8,.72]),limb('Right','arm',[-.7,.72,-.24],[-.14,1,.1]))}),
 // On a bench, feet on the board (the wagon's): the thighs a little below level, so that her skirt lies over them; hands in her lap.
 bench:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.03,0],[1,.08,0],[1,.11,0],[1,.1,0]),legs([-.15,1,.07],[-1,.10,.02]),feet([-.18,1,.05]),levelLap()),hands:LAP}),
 // Asleep against her shoulder (she sits at his left).
 sleep:Object.freeze({sits:true,clip:'Idle_Stand',rest:'all',asleep:true,chains:L(back([1,.18,.28],[1,.32,.54],[1,.38,.68],[.85,.4,1]),seated(.6,.28),feet([-.18,1,.14]),limb('Left','arm',[-1,.85,.20],[-.22,1,-.07]),limb('Right','arm',[-1,.51,-.26],[-.18,1,-.06])),hands:KNEES}),
 // Her head tipped toward his, on her right.
 sitLean:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.02,-.05],[1,.08,-.1],[1,.1,-.15],[1,.1,-.4]),onHeels(),lap()),hands:LAP}),
 sleepWall:Object.freeze({sits:true,clip:'Idle_Stand',rest:'all',asleep:true,chains:L(back([1,-.14,0],[1,-.02,0],[1,.16,0],[.8,.62,.14]),seated(.55,.24),feet([-.18,1,.14]),limb('Left','arm',[-1,.82,.16],[.12,1,-.08]),limb('Right','arm',[-1,.96,-.65],[-.18,1,.07])),hands:KNEES}),
 // Showing a finger; giving an arm; tying at an arm; watching over the rail; ringing.
 show:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(limb('Right','arm',[-.62,.78,-.18],[.42,1,.2]))}),
 // Both hands held out to be looked over, palms up, elbows at his sides, before his belly and midway between the two of them; hers under them (stage-director.js palmOf).
 palms:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(arms([-.95,.09,.32],[-.08,1,-.54])),hands:wrists([-66,-6,0])}),
 check:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(back([1,.05,0],[1,.08,0],[1,.10,0],[1,.06,0]),arms([-.90,.0,.40],[-.2,1,-.2])),reach:'palm',points:both([.16,1,-.15]),thumbs:both([.95,0,.60])}),
 giveArm:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(limb('Left','arm',[-.62,.78,.2],[.02,1,-.06]))}),
 tieStand:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(back([1,.06,0],[1,.1,0],[1,.12,0],[1,.28,0]),limb('Left','arm',[-1,-.17,-.08],[.05,1,-.3]),limb('Right','arm',[-1,.48,-.78],[.05,1,.3])),reach:'ribbon',points:Object.freeze({left:Object.freeze([.08,1,.29]),right:Object.freeze([.11,1,.31])}),thumbs:Object.freeze({left:Object.freeze([.9,-.42,.39]),right:Object.freeze([.66,-.28,.3])}),grip:Object.freeze([.45,.52,.23])}),
 tie:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.05,-.05],[1,.1,-.1],[1,.14,-.12],[1,.22,-.14]),onHeels(),limb('Left','arm',[-1,-.02,.11],[.05,1,-.3]),limb('Right','arm',[-1,.85,-.67],[.05,1,.3])),reach:'ribbon',points:Object.freeze({left:Object.freeze([-.47,1,-.43]),right:Object.freeze([.63,1,.01])}),thumbs:Object.freeze({left:Object.freeze([.92,.38,.07]),right:Object.freeze([-.43,-.2,.47])}),grip:Object.freeze([.21,.24,.1])}),
 watch:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(limb('Right','arm',[-.86,.5,-.2],[-.2,1,.1]))}),
 // Both hands round the bell's rope, one over the other, thumbs up (user 2026-12-23: "성녀가 종을 잡고 있지 않음"): the palms face each other, the rope
 // goes through the fists (stage-director.js ropeOf sets the wrists beside it, grip closes the fingers: first joint, second, thumb).
 ring:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(back([1,.03,0],[1,.05,0],[1,.06,0],[1,.10,0]),limb('Left','arm',[-.60,.80,.28],[.80,.60,-.15]),limb('Right','arm',[-.85,.55,-.25],[.60,.80,.20])),reach:'rope',
  points:Object.freeze({left:Object.freeze([.16,1,-.10]),right:Object.freeze([.16,1,.10])}),thumbs:Object.freeze({left:Object.freeze([1,-.1,0]),right:Object.freeze([1,-.1,0])}),grip:Object.freeze([1.05,1.25,.7])}),
 hold:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(arms([-.8,.56,.14],[.02,1,-.56]))}),
 // The dart: a hand to the neck, the back giving way.
 hit:Object.freeze({seconds:.86,clip:'Idle_Stand',rest:null,chains:L(back([1,.2,.04],[1,.3,.06],[1,.32,.06],[.9,.5,.16]),limb('Right','arm',[-.17,.8,-.57],[.59,-.25,.77]),limb('Left','arm',[-1,.24,.3],[-.6,.9,.1])),reach:'nape',points:Object.freeze({right:Object.freeze([.71,-.66,.82])}),thumbs:Object.freeze({right:Object.freeze([-.32,-.32,.57])})}),
 // On his back where he fell, and on the stone bed (the whole body laid down: `lay`; story-poses.js LIE_CHAINS' frame).
 lying:Object.freeze({clip:'Idle_Stand',at:.2,lay:true,rest:'all',asleep:true,hands:wrists([10,4,0],[62,4,0]),chains:L([[m('Spine'),m('Spine1'),[1,.02,.02]],[m('Spine1'),m('Spine2'),[1,.03,.03]],[m('Spine2'),m('Neck'),[1,.05,.04]],[m('Neck'),m('Head'),[1,.1,.16]]],
  limb('Left','arm',[-.97,-.16,.13],[-.98,.05,.02]),limb('Right','arm',[-.86,-.05,-.55],[-.35,.62,.85]),limb('Left','leg',[-1,-.03,.24],[-1,-.05,.05]),limb('Right','leg',[-1,.2,-.2],[-1,-.22,.02]),[foot('Left',[-.5,.9,.4]),foot('Right',[-.5,.9,-.4])])}),
 // Awake on her back in the leaves, unable to move: legs together, one hand on her breast.
 lyingWake:Object.freeze({clip:'Idle_Stand',at:.2,lay:true,rest:'all',asleep:true,eyes:.3,chains:L([[m('Spine'),m('Spine1'),[1,.02,.01]],[m('Spine1'),m('Spine2'),[1,.03,.01]],[m('Spine2'),m('Neck'),[1,.05,.02]],[m('Neck'),m('Head'),[1,.1,.2]]],
  limb('Left','arm',[-.86,-.22,.46],[-.7,.02,.42]),limb('Right','arm',[-.88,-.1,-.42],[.12,.62,.86]),limb('Left','leg',[-1,.02,.05],[-1,-.04,.02]),limb('Right','leg',[-1,.1,-.04],[-1,-.14,.04]),[foot('Left',[-.5,.9,.2]),foot('Right',[-.5,.9,-.16])])}),
 // Down, one hand toward somebody.
 lyingReach:Object.freeze({clip:'Idle_Stand',at:.2,lay:true,rest:'all',asleep:true,chains:L([[m('Spine'),m('Spine1'),[1,.02,-.04]],[m('Spine1'),m('Spine2'),[1,.03,-.06]],[m('Spine2'),m('Neck'),[1,.05,-.08]],[m('Neck'),m('Head'),[1,.08,-.3]]],
  limb('Left','arm',[-.8,-.15,.75],[-.3,.4,-.4]),limb('Right','arm',[.35,.02,-1],[.55,.06,-1]),limb('Left','leg',[-1,.24,.2],[-1,-.26,.02]),limb('Right','leg',[-1,-.02,-.2],[-1,-.04,-.05]),[foot('Left',[-.5,.9,.4]),foot('Right',[-.5,.9,-.4])])}),
 // Her legs gave way: on her knees, one hand on the ground, the other still toward him.
 collapse:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.55,0],[1,.75,0],[1,.85,0],[1,.30,0]),legs([-.62,.78,.12],[-.10,-1,-.02]),feet([-.3,-1,0]),limb('Left','arm',[-1,.22,.16],[-1,.12,.02]),limb('Right','arm',[-.42,1,-.16],[-.05,1,.04]))}),
 fall:Object.freeze({clip:'falling_down',once:true,rest:null,chains:null}),
 walk:Object.freeze({clip:'Casual_Walk',rest:null,chains:null}),
});
// The joints the poses name, once each.
const CHAIN_JOINTS=[...new Set(Object.values(POSES).flatMap(pose=>(pose.chains??[]).flatMap(row=>[row[0],row[1]])))];
// chest: how much of a look aside the spine takes, so that neck and head turn no farther than 45 degrees on it (user 2026-12-25: in the rain her face looked
// over her shoulder and the roots of her plait stretched across her throat like a board).
const HEAD=Object.freeze({yaw:1.15,up:.55,down:.42,neck:.42,chest:.34});
const CONTACT=[['mixamorig:Hips',.105],['mixamorig:LeftLeg',.055],['mixamorig:RightLeg',.055],['mixamorig:LeftFoot',-1],['mixamorig:RightFoot',-1],['mixamorig:LeftToeBase',.02],['mixamorig:RightToeBase',.02],['mixamorig:LeftHand',.03],['mixamorig:RightHand',.03]];
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

// kept: the rig is brought up to date once per apply() and rebuilt only below the joints that turn (the same pose to the
// bit; false: the full walk up the skeleton for every joint, for comparison).
// bones: the joints with their bind pose (party-rig.js readRig): elbows, knees and wrists then bend as such joints do (joint-settle.js; hinge: HINGES).
export function createActorPose(root,{nodes=null,height=1.7,sole=.095,kept=true,bones=null,hinge=null}={}){
 const list=nodes??root.getDescendants(false),known=new Map();
 // Asked for every frame by the scenes (stage-director.js): each name is looked up once.
 const find=name=>{let node=known.get(name);if(node===undefined)known.set(name,node=list.find(one=>one.name===name||one.name.endsWith(' '+name)||one.name.endsWith('.'+name))??null);return node;};
 if(kept&&!createJointLine(root,list).whole)kept=false;
 const settle=bones?createJointSettle(bones,{hinge,kept}):null,waist=[find(m('Spine1')),find(m('Spine2'))];
 const neck=find('mixamorig:Neck'),head=find('mixamorig:Head'),front=find('headfront'),built=new Map(),contact=createGroundContact(root,CONTACT,{nodes:list,kept});
 const turn=new Quaternion(),world=new Quaternion(),up=new Quaternion(),side=new Vector3(),axis=new Vector3(0,1,0);
 // Which side of the root the body's left is on.
 const shoulders=[find('mixamorig:LeftArm'),find('mixamorig:RightArm')];let left=1;
 if(shoulders[0]&&shoulders[1]){const m4=root.computeWorldMatrix(true).m;for(const node of shoulders){let up=node;const line=[];while(up&&up!==root){line.unshift(up);up=up.parent;}for(const one of line)one.computeWorldMatrix(true);}const a=shoulders[0].absolutePosition,b=shoulders[1].absolutePosition;left=(a.x-b.x)*m4[0]+(a.y-b.y)*m4[1]+(a.z-b.z)*m4[2]<0?-1:1;}
 let now=null,was=null,blend=1,yaw=0,pitch=0,lift=0,facingNow=0;
 const chainsOf=pose=>{if(!pose?.chains)return null;let made=built.get(pose);if(!made)built.set(pose,made=createBonePose(root,pose.chains,{nodes:list,left,kept}));return made;};
 const rotate=(node,q)=>{if(!node?.parent||!node.rotationQuaternion)return;node.computeWorldMatrix(!kept);q.multiplyToRef(node.absoluteRotationQuaternion,world);node.parent.absoluteRotationQuaternion.conjugateToRef(up);up.multiplyToRef(world,node.rotationQuaternion);if(kept)node.markAsDirty();node.computeWorldMatrix(!kept);};
 // Both hands brought to where they belong (a forearm, a cheek): the arm's two joints, the elbow keeping its side.
 const arms=['Left','Right'].map(side=>({shoulder:find(m(side+'Arm')),elbow:find(m(side+'ForeArm')),hand:find(m(side+'Hand'))}));
 const upper=new Vector3(),lower=new Vector3(),want=new Vector3(),pole=new Vector3(),aim=new Vector3(),spot=new Vector3(),V=new Vector3();
 function bend({shoulder,elbow,hand},target,weight){
  if(!shoulder||!elbow||!hand)return;shoulder.computeWorldMatrix(!kept);elbow.computeWorldMatrix(!kept);hand.computeWorldMatrix(!kept);
  const S=shoulder.absolutePosition,E=elbow.absolutePosition,H=hand.absolutePosition;Vector3.LerpToRef(H,target,weight,spot);
  E.subtractToRef(S,upper);H.subtractToRef(E,lower);spot.subtractToRef(S,want);const a=upper.length(),b=lower.length(),d=Math.min(want.length(),(a+b)*.995);if(!(a>1e-4&&b>1e-4&&d>1e-4))return;want.normalize();
  const along=Vector3.Dot(upper,want);upper.subtractToRef(want.scaleToRef(along,V),pole);if(pole.lengthSquared()<1e-6)pole.set(0,-1,0);pole.normalize();
  const cos=clamp((a*a+d*d-b*b)/(2*a*d),-1,1),sin=Math.sqrt(1-cos*cos);want.scaleToRef(cos,aim);aim.addInPlace(pole.scaleToRef(sin,V));aim.normalize();upper.normalize();
  Quaternion.FromUnitVectorsToRef(upper,aim,turn);rotate(shoulder,turn);elbow.computeWorldMatrix(!kept);hand.computeWorldMatrix(!kept);
  elbow.absolutePosition.subtractToRef(hand.absolutePosition,lower);lower.scaleInPlace(-1);lower.normalize();S.addToRef(want.scaleToRef(d,V),spot);spot.subtractToRef(elbow.absolutePosition,aim);aim.normalize();
  Quaternion.FromUnitVectorsToRef(lower,aim,turn);rotate(elbow,turn);hand.computeWorldMatrix(!kept);
 }
 // Which way a hand that has come to its place points (a pose's `points`: [up, front, left] in the body's frame), and where
 // its thumb then lies (`thumbs`, the same frame): thumbs up the two palms face each other, thumbs inward they lie flat.
 const tips=['Left','Right'].map(side=>find(m(side+'HandMiddle1'))),roots=['Left','Right'].map(side=>find(m(side+'HandThumb1'))),flat=new Vector3(),along=new Vector3();
 function point(i,row,weight,thumb=null){
  const {hand}=arms[i],tip=tips[i];if(!hand||!tip)return;hand.computeWorldMatrix(!kept);tip.markAsDirty?.();tip.computeWorldMatrix(!kept);tip.absolutePosition.subtractToRef(hand.absolutePosition,flat);if(flat.lengthSquared()<1e-8)return;flat.normalize();
  const s=Math.sin(facingNow),c=Math.cos(facingNow);aim.set(s*row[1]+c*left*row[2],row[0],c*row[1]-s*left*row[2]);aim.normalize();Vector3.LerpToRef(flat,aim,weight,aim);aim.normalize();
  Quaternion.FromUnitVectorsToRef(flat,aim,turn);rotate(hand,turn);
  const root=thumb?roots[i]:null;if(!root)return;along.copyFrom(aim);root.markAsDirty?.();root.computeWorldMatrix(!kept);root.absolutePosition.subtractToRef(hand.absolutePosition,flat);
  if(!square(flat))return;aim.set(s*thumb[1]+c*left*thumb[2],thumb[0],c*thumb[1]-s*left*thumb[2]);if(!square(aim))return;
  Vector3.LerpToRef(flat,aim,weight,aim);if(!square(aim))return;Quaternion.FromUnitVectorsToRef(flat,aim,turn);rotate(hand,turn);
 }
 // The fingers closed round what goes through the hand (a pose's `grip`: radians for the first joint, the second and the thumb), about the hand's own width.
 const fingers=['L','R'].map(s=>['hand_f1'+s,'hand_f2'+s,'hand_th'+s].map(find)),across=new Vector3();
 function close(i,grip,weight){
  const {hand}=arms[i],tip=tips[i],root=roots[i];if(!hand||!tip||!root)return;
  hand.computeWorldMatrix(!kept);for(const node of [tip,root]){node.markAsDirty?.();node.computeWorldMatrix(!kept);}
  tip.absolutePosition.subtractToRef(hand.absolutePosition,along);along.normalize();root.absolutePosition.subtractToRef(hand.absolutePosition,flat);if(!square(flat))return;
  // flat: the thumb's side of the hand; across: where its palm looks. The fingers turn about the one, the thumb goes over them to the other.
  Vector3.CrossToRef(along,flat,across);across.scaleInPlace(i?-1:1);const [one,two,thumb]=fingers[i];Vector3.CrossToRef(flat,across.addInPlace(V.copyFrom(along).scaleInPlace(.4)),V);V.normalize();flat.scaleInPlace(i?1:-1);
  for(let k=0;k<2;k++){const node=k?two:one;if(!node)continue;node.markAsDirty?.();Quaternion.RotationAxisToRef(flat,grip[k]*weight,turn);rotate(node,turn);}
  if(thumb){thumb.markAsDirty?.();Quaternion.RotationAxisToRef(V,grip[2]*weight,turn);rotate(thumb,turn);}
 }
 // What of a direction is square to `along`, of length one; false when nothing is.
 function square(v){const d=v.x*along.x+v.y*along.y+v.z*along.z;v.x-=along.x*d;v.y-=along.y*d;v.z-=along.z*d;if(v.lengthSquared()<1e-8)return false;v.normalize();return true;}
 // Every joint any pose, the head's turn, the hands or the ground ask for.
 const line=kept?createJointLine(root,[neck,head,...arms.flatMap(arm=>[arm.shoulder,arm.elbow,arm.hand]),...waist,...contact.joints(),...CHAIN_JOINTS.map(find),...settle?.joints()??[]]):null;
 function turnHead(node,share){
  Quaternion.RotationAxisToRef(axis,yaw*(1-HEAD.chest)*share,turn);rotate(node,turn);
  const heading=facingNow+yaw;side.set(Math.cos(heading),0,-Math.sin(heading));Quaternion.RotationAxisToRef(side,pitch*share,turn);rotate(node,turn);
 }
 // How far the face is bowed, in radians (below 0: raised), by the mark in front of it; null on a rig without one.
 const ahead=new Vector3();
 function bowed(){
  if(!front||!head)return null;head.computeWorldMatrix(!kept);front.markAsDirty?.();front.computeWorldMatrix(!kept);front.absolutePosition.subtractToRef(head.absolutePosition,ahead);
  return ahead.lengthSquared()>1e-12?-Math.asin(clamp(ahead.normalize().y,-1,1)):null;
 }
 let held=0;const how={legs:false,hands:null,from:null,blend:1};
 return {
  bowed,settle,
  get head(){return head;},get neck(){return neck;},find,
  get pose(){return now;},get left(){return left;},
  // The next pose; at once (a cut) or over a moment.
  set(pose,{cut=false}={}){if(pose===now)return;was=cut?null:now;now=pose;blend=cut?1:0;if(cut){lift=NaN;settle?.reset();}},
  // look: a point in the world, or null (ahead). facing: the body's yaw. Returns how far the root must be raised above the
  // ground for the pose to rest on it (0 for a standing clip).
  apply(dt,{look=null,down=0,facing=0,seconds=.45,reach=null,bow=null,cut=false}={}){
   blend=Math.min(1,blend+dt/Math.max(.01,now?.seconds??seconds));const k=blend*blend*(3-2*blend);facingNow=facing;line?.freshen();
   // The chest goes part of the way with the look; the chains then lay the spine's bones on their lines without undoing that.
   if(!now?.asleep&&Math.abs(yaw)>.002)for(let i=0;i<2;i++){Quaternion.RotationAxisToRef(axis,yaw*HEAD.chest*.5,turn);rotate(waist[i],turn);}
   if(was&&blend<1)chainsOf(was)?.apply(now?.chains?1:1-k);else was=null;
   if(now)chainsOf(now)?.apply(k);
   // Soon all of it: a clip of its own hardly changes under it, and half a turn of an elbow is no turn.
   const posed=now?.chains?was&&!was.chains||!was&&blend<1?Math.min(1,blend*8):1:was?.chains?Math.min(1,(1-blend)*8):0;
   // The head: what the pose leaves it at, turned toward someone.
   let wantYaw=0,wantPitch=down;
   if(look&&head){head.computeWorldMatrix(!kept);const p=head.absolutePosition,dx=look.x-p.x,dz=look.z-p.z;wantYaw=clamp(wrap(Math.atan2(dx,dz)-facing),-HEAD.yaw,HEAD.yaw);wantPitch=clamp(-Math.atan2(look.y-(p.y+.05),Math.max(.15,Math.hypot(dx,dz))),-HEAD.up,HEAD.down);}
   if(now?.asleep){wantYaw=0;wantPitch=0;}
   const rate=1-Math.exp(-dt*5.2);yaw+=(wantYaw-yaw)*rate;pitch+=(wantPitch-pitch)*rate;
   if(Math.abs(yaw)>.002||Math.abs(pitch)>.002){turnHead(neck,HEAD.neck);turnHead(head,1-HEAD.neck);}
   // A face taken from near by is bowed no more than `bow` (stage-lens.js): the head comes up again by what is too much, the eyes stay down.
   {const now2=bow===null?null:bowed(),want=now2===null?0:Math.max(0,now2-bow);held=cut||dt===0?want:held+(want-held)*(1-Math.exp(-dt*7));if(held>.004&&now2!==null){const was=pitch;pitch=-held;const turned=yaw;yaw=0;facingNow=facing+turned;turnHead(neck,.35);turnHead(head,.65);pitch=was;yaw=turned;facingNow=facing;}}
   // The hands to their places, the collar bones with the arms that are raised for it, and the hands once more from there.
   if(reach){if(reach.left)bend(arms[0],reach.left,k);if(reach.right)bend(arms[1],reach.right,k);}
   settle?.collars(posed);
   if(reach&&settle){if(reach.left)bend(arms[0],reach.left,k);if(reach.right)bend(arms[1],reach.right,k);}
   if(now?.points&&reach){if(now.points.left)point(0,now.points.left,k,now.thumbs?.left);if(now.points.right)point(1,now.points.right,k,now.thumbs?.right);if(now.grip){close(0,now.grip,k);close(1,now.grip,k);}}
   if(settle){how.legs=!!(now?.rest||was?.rest);how.hands=now?.hands??null;how.from=was?.hands??null;how.blend=was?k:1;settle.apply(posed,how);}
   const need=now?.rest?contact.lift(sole*height/1.7):0;
   if(!Number.isFinite(lift))lift=need;else lift+=(need-lift)*(was||blend<1?1-Math.exp(-dt*9):1);
   return lift;
  },
  reset(){yaw=pitch=0;blend=1;was=null;lift=NaN;},
 };
}

// On his back: the body turned about its own side after its pose; its chest lies over the place it was given, its feet
// where the heading points. one: {x, y, z, yaw, height, raise}.
const flat=new Quaternion(),SIDE=new Vector3(1,0,0);
export function layBody(one,node){const reach=one.height*.7;Quaternion.RotationAxisToRef(SIDE,-Math.PI/2,flat);node.rotationQuaternion.multiplyToRef(flat,node.rotationQuaternion);node.position.x=one.x+Math.sin(one.yaw)*reach;node.position.z=one.z+Math.cos(one.yaw)*reach;node.position.y=one.y+(one.raise||0);node.computeWorldMatrix(true);}
