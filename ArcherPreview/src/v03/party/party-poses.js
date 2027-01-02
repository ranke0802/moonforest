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
import {aimFace,createEyes} from '../eye-line.js';

import {GRASP,L,PINCH,arms,back,feet,foot,grasp,legs,limb,m,mirror,seated,sitLegs} from './pose-parts.js';
import {SCENE_POSES} from './poses/index.js';
export {GRASP,PINCH,grasp,sitLegs};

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
// Both hands at the ribbon: fingers ahead and a little inward, thumbs up.
// TIES_UP: at the height of her own shoulder, as they both stand.
const TIES_UP=grasp({left:[.75,1,-.35],right:[.75,1,.35]},{left:[1,-.45,-.1],right:[1,-.45,.1]}),TIES=grasp({left:[.25,1,-.35],right:[.25,1,.35]},{left:[1,0,-.1],right:[1,0,.1]});

// rest: what carries the weight ('all': the lowest joint; 'seat': the hips; null: the clip's own feet). clip: what plays
// under it. given: an arm of his, or both hands, is what the other one's hands are at. still: no breathing sway of the clip's arms matters (the chains hold them).
const kept_=import.meta.env?.DEV||/[?&]qa\b/.test(globalThis.location?.search??'')?x=>x:Object.freeze;   // (the stage studio lays new poses in while the game runs: party/stage-studio.js)
export const POSES=kept_({
 stand:Object.freeze({clip:'Idle_Stand',chains:null,rest:null}),
 // Holding a hurt arm.
 lean:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(back([1,.05,0],[1,.09,.02],[1,.1,.04],[1,.2,.03]),limb('Left','arm',[-1,.18,.2],[-.12,.95,-.5]),limb('Right','arm',[-.9,.42,-.12],[-.1,.7,.85]))}),
 // Down on her heels at his side, both hands busy at the arm he holds out.
 kneel:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.18,0],[1,.27,0],[1,.32,0],[1,.40,0]),legs([-.46,1,.14],[-.11,-1,-.02]),feet([-.3,-1,0]),arms([-.80,.62,.14],[-.30,1,-.26])),reach:'arm',points:Object.freeze({left:Object.freeze([-.42,1,-.2]),right:Object.freeze([-.3,1,.2])}),thumbs:Object.freeze({left:Object.freeze([.45,0,-1]),right:Object.freeze([.45,0,1])})}),
 // Near enough for her knees to touch him, at his left side: she ties the ribbon on his upper arm (ribbon-tie.js), elbows bent and low, an end between thumb and forefinger of each hand.
 // Where they are and this were worked out together on both skins (user 2026-12-26: "손가락 관통함. 어깨 자세 불편해보임": both arms were straight out, raised by 64 to 75 degrees).
 kneelTie:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.18,0],[1,.27,0],[1,.29,0],[1,.27,0]),legs([-.46,1,.14],[-.11,-1,-.02]),feet([-.3,-1,0]),arms([-1,.25,.25],[.2,1,-.3])),reach:'ribbon',...TIES}),
 // Both knees down beside someone who lies there, bowed low over him: her knees stay clear of his side, her hands lie on his breast.
 kneelLow:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,1.9,0],[1,2.8,0],[1,3.0,0],[1,.75,0]),legs([-.5,1,.14],[-.12,-1,-.02]),feet([-.32,-1,0]),arms([-.82,.62,.12],[-.5,1,-.22])),reach:'chest',
  points:Object.freeze({left:Object.freeze([-.55,1,-.2]),right:Object.freeze([-.55,1,.2])}),thumbs:Object.freeze({left:Object.freeze([.3,0,-1]),right:Object.freeze([.3,0,1])})}),
 // On the ground, back against something, one arm given.
 sitGround:Object.freeze({sits:true,clip:'Idle_Stand',rest:'all',chains:L(back([1,-.12,0],[1,-.04,0],[1,.1,0],[1,.16,0]),seated(.72,.2),feet([-.18,1,.08]),limb('Left','arm',[-.5,.84,.34],[-.02,1,.02]),limb('Right','arm',[-.8,.55,-.28],[-.16,1,.14]))}),
 // Side by side on the ground, arms round the knees.
 sitKnees:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.06,0],[1,.14,0],[1,.18,0],[1,.16,0]),seated(1.15,.1),feet([-.18,1,.06]),arms([-.72,.72,.16],[-.2,1,-.62]))}),
 sitGroundB:Object.freeze({sits:true,clip:'Idle_Stand',rest:'all',chains:L(back([1,-.06,0],[1,.02,0],[1,.12,0],[1,.16,0]),seated(.8,.26),feet([-.18,1,.1]),limb('Left','arm',[-1,1.60,.18],[-.08,1,-.07]),limb('Right','arm',[-1,.55,-.70],[-.17,1,.12])),hands:KNEES}),
 // The wounded arm held out to her, who kneels before him.
 sitOffer:Object.freeze({given:true,sits:true,clip:'Idle_Stand',rest:'all',chains:L(back([1,-.08,0],[1,0,0],[1,.1,0],[1,.16,0]),limb('Left','leg',...sitLegs(.34,.06)),limb('Right','leg',...sitLegs(.86,.2).map(mirror)),feet([-.18,1,.08]),limb('Left','arm',[-.42,.9,.1],[.14,.98,-.1]),limb('Right','arm',[-.9,.12,-.4],[-.9,.42,.04]))}),
 // The arm left to her, at ease: the upper arm a little off his side, the hand on his thigh.
 sitTie:Object.freeze({sits:true,clip:'Idle_Stand',rest:'all',chains:L(back([1,-.04,.12],[1,.03,.19],[1,.10,.14],[1,.16,0]),limb('Left','leg',...sitLegs(.34,-.06)),limb('Right','leg',...sitLegs(.86,.2).map(mirror)),feet([-.18,1,.08]),limb('Left','arm',[-1,.60,.60],[-.14,1,-.40]),limb('Right','arm',[-.9,.12,-.4],[-.9,.42,.04]))}),
 // The same, a little nearer to her (she sits at his left, where the ribbon is).
 sitClose:Object.freeze({sits:true,clip:'Idle_Stand',rest:'all',chains:L(back([1,-.04,.08],[1,.04,.13],[1,.12,.1],[1,.16,.06]),limb('Left','leg',...sitLegs(.8,-.04)),limb('Right','leg',...sitLegs(.8,.26).map(mirror)),feet([-.18,1,.1]),limb('Left','arm',[-1,.94,.19],[-.30,1,-.11]),limb('Right','arm',[-1,.55,-.80],[-.21,1,.11])),hands:KNEES}),
 // The same on the tower, both knees up, his hand on the one beside her.
 sitTieUp:Object.freeze({sits:true,clip:'Idle_Stand',rest:'all',chains:L(back([1,-.08,.18],[1,0,.29],[1,.1,.22],[1,.14,0]),seated(.7,.26),feet([-.18,1,.1]),limb('Left','arm',[-1,.39,.66],[.06,1,-.18]),limb('Right','arm',[-1,1.26,-.65],[-.29,1,.05])),hands:wrists([62,20,0])}),
 // On the tower's boards behind the rail: legs folded in front.
 // On her heels, the skirt over her knees, both hands in her lap.
 sitHeels:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.02,0],[1,.05,0],[1,.08,0],[1,.1,0]),onHeels(),lap()),hands:LAP}),
 sit:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.02,0],[1,.08,0],[1,.12,0],[1,.12,0]),onHeels(),lap()),hands:LAP}),
 sitB:Object.freeze({sits:true,clip:'Idle_Stand',rest:'all',chains:L(back([1,-.08,0],[1,0,0],[1,.1,0],[1,.14,0]),seated(.7,.26),feet([-.18,1,.1]),limb('Left','arm',[-1,.39,.67],[-.07,1,-.07]),limb('Right','arm',[-1,1.26,-.65],[-.29,1,.05])),hands:KNEES}),
 sitGive:Object.freeze({given:true,sits:true,clip:'Idle_Stand',rest:'all',chains:L(back([1,-.06,0],[1,.02,0],[1,.1,0],[1,.16,0]),seated(.7,.26),feet([-.18,1,.1]),limb('Left','arm',[-.66,.62,.5],[.02,.8,.72]),limb('Right','arm',[-.7,.72,-.24],[-.14,1,.1]))}),
 // On a bench, feet on the board (the wagon's): the thighs a little below level, so that her skirt lies over them; hands in her lap.
 bench:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.03,0],[1,.08,0],[1,.11,0],[1,.1,0]),legs([-.15,1,.07],[-1,.10,.02]),feet([-.18,1,.05]),levelLap()),hands:LAP}),
 // Asleep against her shoulder (she sits at his left).
 sleep:Object.freeze({sits:true,clip:'Idle_Stand',rest:'all',asleep:true,chains:L(back([1,.18,.28],[1,.32,.54],[1,.38,.68],[.85,.4,1]),seated(.6,.28),feet([-.18,1,.14]),limb('Left','arm',[-1,.85,.20],[-.22,1,-.07]),limb('Right','arm',[-1,.51,-.26],[-.18,1,-.06])),hands:KNEES}),
 // Her head tipped toward his, on her right.
 // Somebody sleeps on her shoulder (act12.js sleepLean): she keeps still. at: the standing clip under her stands still too; with it her shoulder went 34 mm to and fro under his head, every two seconds.
 sitLean:Object.freeze({clip:'Idle_Stand',at:.2,rest:'all',chains:L(back([1,.02,-.03],[1,.05,-.05],[1,.07,-.05],[1,.08,-.08]),onHeels(),lap()),hands:LAP}),
 sleepWall:Object.freeze({sits:true,clip:'Idle_Stand',rest:'all',asleep:true,chains:L(back([1,-.14,0],[1,-.02,0],[1,.16,0],[.8,.62,.14]),seated(.55,.24),feet([-.18,1,.14]),limb('Left','arm',[-1,.82,.16],[.12,1,-.08]),limb('Right','arm',[-1,.96,-.65],[-.18,1,.07])),hands:KNEES}),
 // Showing a finger; giving an arm; tying at an arm; watching over the rail; ringing.
 show:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(limb('Right','arm',[-.62,.78,-.18],[.42,1,.2]))}),
 // Both hands held out to be looked over, palms up, elbows at his sides, before his belly and midway between the two of them; hers under them (stage-director.js palmOf).
 palms:Object.freeze({given:true,clip:'Idle_Stand',rest:null,chains:L(arms([-.95,.09,.32],[-.08,1,-.54])),hands:wrists([-66,-6,0])}),
 check:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(back([1,.05,0],[1,.08,0],[1,.10,0],[1,.06,0]),arms([-.90,.0,.40],[-.2,1,-.2])),reach:'palm',points:both([.16,1,-.15]),thumbs:both([.95,0,.60])}),
 // The arm left to her as it hangs, a little off his side.
 giveArm:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(limb('Left','arm',[-1,-.26,.50],[-4,1,-.05]))}),
 tieStand:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(back([1,.06,0],[1,.084,0],[1,.09,0],[1,.14,0]),arms([-1,.25,.25],[.2,1,-.3])),reach:'ribbon',shift:Object.freeze([.035,.055,.02]),...TIES_UP}),
 tie:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.18,0],[1,.25,0],[1,.27,0],[1,.26,0]),onHeels(),arms([-1,.25,.25],[.2,1,-.3])),reach:'ribbon',...TIES}),
 watch:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(limb('Right','arm',[-.86,.5,-.2],[-.2,1,.1]))}),
 // Both hands round the bell's rope, one over the other, thumbs up (user 2026-12-23: "성녀가 종을 잡고 있지 않음"): the palms face each other, the rope
 // goes through the fists (stage-director.js ropeOf sets the wrists beside it, grip closes the fingers: first joint, second, thumb).
 ring:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(back([1,.03,0],[1,.05,0],[1,.06,0],[1,.10,0]),limb('Left','arm',[-.55,.55,.55],[.30,.75,-.60]),limb('Right','arm',[-.70,.45,-.55],[.30,.75,.60])),reach:'rope',
  points:Object.freeze({left:Object.freeze([.12,1,-.60]),right:Object.freeze([.20,1,.60])}),thumbs:Object.freeze({left:Object.freeze([1,-.1,0]),right:Object.freeze([1,-.1,0])}),grip:Object.freeze([1.05,1.25,.7])}),
 hold:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(arms([-.8,.56,.14],[.02,1,-.56]))}),
 // The dart: a hand to the neck, the back giving way.
 hit:Object.freeze({seconds:.86,clip:'Idle_Stand',rest:null,chains:L(back([1,.2,.04],[1,.3,.06],[1,.32,.06],[.9,.5,.16]),limb('Right','arm',[-.17,.8,-.57],[.59,-.25,.77]),limb('Left','arm',[-1,.24,.3],[-.6,.9,.1])),reach:'nape',points:Object.freeze({right:Object.freeze([.71,-.66,.82])}),thumbs:Object.freeze({right:Object.freeze([-.32,-.32,.57])})}),
 // On his back where he fell, and on the stone bed (the whole body laid down: `lay`; story-poses.js LIE_CHAINS' frame).
 lying:Object.freeze({clip:'Idle_Stand',at:.2,lay:true,rest:'all',asleep:true,hands:wrists([10,4,0],[62,4,0]),chains:L([[m('Spine'),m('Spine1'),[1,.02,.02]],[m('Spine1'),m('Spine2'),[1,.03,.03]],[m('Spine2'),m('Neck'),[1,.05,.04]],[m('Neck'),m('Head'),[1,.1,.16]]],
  limb('Left','arm',[-.97,-.16,.13],[-.98,.05,.02]),limb('Right','arm',[-.86,-.05,-.55],[-.35,.62,.85]),limb('Left','leg',[-1,-.03,.24],[-1,-.05,.05]),limb('Right','leg',[-1,.2,-.2],[-1,-.22,.02]),[foot('Left',[-.5,.9,.4]),foot('Right',[-.5,.9,-.4])])}),
 // Ill in bed, one hand on his breast, his head sunk to one side; and awake, turned to who sits at his right; under a quilt that is laid to this shape (party/sickbed.js: arms and legs are where they were).
 abed:Object.freeze({clip:'Idle_Stand',at:.2,lay:true,rest:'all',asleep:true,seconds:1.2,chains:L([[m('Spine'),m('Spine1'),[1,.03,0]],[m('Spine1'),m('Spine2'),[1,.05,0]],[m('Spine2'),m('Neck'),[1,.10,0]],[m('Neck'),m('Head'),[1,.20,.22]]],
  limb('Left','arm',[-.95,.02,.24],[-.96,.06,-.04]),limb('Right','arm',[-.90,.06,-.38],[-.10,.40,.90]),limb('Left','leg',[-1,.04,.05],[-1,-.04,.01]),limb('Right','leg',[-1,.05,-.05],[-1,-.05,-.01]),[foot('Left',[-.5,.9,.12]),foot('Right',[-.5,.9,-.12])])}),
 abedWake:Object.freeze({clip:'Idle_Stand',at:.2,lay:true,rest:'all',asleep:true,eyes:0,seconds:1.2,chains:L([[m('Spine'),m('Spine1'),[1,.05,0]],[m('Spine1'),m('Spine2'),[1,.08,0]],[m('Spine2'),m('Neck'),[1,.16,-.04]],[m('Neck'),m('Head'),[1,.34,-.30]]],
  limb('Left','arm',[-.95,.02,.24],[-.96,.06,-.04]),limb('Right','arm',[-.90,.06,-.38],[-.10,.40,.90]),limb('Left','leg',[-1,.04,.05],[-1,-.04,.01]),limb('Right','leg',[-1,.05,-.05],[-1,-.05,-.01]),[foot('Left',[-.5,.9,.12]),foot('Right',[-.5,.9,-.12])])}),
 // On her knees beside a bed, upright, both hands laid on the breast of who lies there (stage-director.js chestOf).
 tendBed:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.46,0],[1,.64,0],[1,.70,0],[1,.40,0]),legs([-.62,1,.14],[-.11,-1,-.02]),feet([-.3,-1,0]),arms([-.72,.70,.12],[-.22,1,-.24])),reach:'chest',
  points:Object.freeze({left:Object.freeze([-.06,1,-.2]),right:Object.freeze([-.06,1,.2])}),thumbs:Object.freeze({left:Object.freeze([.3,0,-1]),right:Object.freeze([.3,0,1])})}),
 // The same when it is done: back on her heels, her hands in her lap.
 besideBed:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:.9,chains:L(back([1,.12,0],[1,.17,0],[1,.20,0],[1,.24,0]),legs([-.62,1,.14],[-.11,-1,-.02]),feet([-.3,-1,0]),arms([-.96,.26,.10],[-.34,1,-.40])),
  points:Object.freeze({left:Object.freeze([-.45,1,-.35]),right:Object.freeze([-.45,1,.35])})}),
 // Awake on her back in the leaves, unable to move: legs together, one hand on her breast.
 lyingWake:Object.freeze({clip:'Idle_Stand',at:.2,lay:true,rest:'all',asleep:true,eyes:.3,chains:L([[m('Spine'),m('Spine1'),[1,.02,.01]],[m('Spine1'),m('Spine2'),[1,.03,.01]],[m('Spine2'),m('Neck'),[1,.05,.02]],[m('Neck'),m('Head'),[1,.1,.2]]],
  limb('Left','arm',[-.86,-.22,.46],[-.7,.02,.42]),limb('Right','arm',[-.88,-.1,-.42],[.12,.62,.86]),limb('Left','leg',[-1,.02,.05],[-1,-.04,.02]),limb('Right','leg',[-1,.1,-.04],[-1,-.14,.04]),[foot('Left',[-.5,.9,.2]),foot('Right',[-.5,.9,-.16])])}),
 // Down, one hand toward somebody.
 lyingReach:Object.freeze({clip:'Idle_Stand',at:.2,lay:true,rest:'all',asleep:true,chains:L([[m('Spine'),m('Spine1'),[1,.02,-.04]],[m('Spine1'),m('Spine2'),[1,.03,-.06]],[m('Spine2'),m('Neck'),[1,.05,-.08]],[m('Neck'),m('Head'),[1,.08,-.3]]],
  limb('Left','arm',[-.8,-.15,.75],[-.3,.4,-.4]),limb('Right','arm',[.35,.02,-1],[.55,.06,-1]),limb('Left','leg',[-1,.24,.2],[-1,-.26,.02]),limb('Right','leg',[-1,-.02,-.2],[-1,-.04,-.05]),[foot('Left',[-.5,.9,.4]),foot('Right',[-.5,.9,-.4])])}),
 // Her legs gave way: on her knees, one hand on the ground, the other still toward him.
 collapse:Object.freeze({/* bent so far forward that her head goes back no farther */back:.42,clip:'Idle_Stand',rest:'all',chains:L(back([1,.55,0],[1,.75,0],[1,.85,0],[1,.30,0]),legs([-.62,.78,.12],[-.10,-1,-.02]),feet([-.3,-1,0]),limb('Left','arm',[-1,.22,.16],[-1,.12,.02]),limb('Right','arm',[-.42,1,-.16],[-.05,1,.04]))}),
 fall:Object.freeze({clip:'falling_down',once:true,rest:null,chains:null}),
 walk:Object.freeze({clip:'Casual_Walk',rest:null,chains:null}),
 ...SCENE_POSES,
});
// The joints the poses name, once each.
const CHAIN_JOINTS=[...new Set(Object.values(POSES).flatMap(pose=>(pose.chains??[]).flatMap(row=>[row[0],row[1]])))];
// chest: how much of a look aside the spine takes, so that neck and head turn no farther than 45 degrees on it (user 2026-12-25: in the rain her face looked
// over her shoulder and the roots of her plait stretched across her throat like a board).
// aside, back: how far neck and head turn and lean back on the chest they are on, whatever they look at.
// further, from: what lies beyond `from` the chest takes a larger share of (somebody right beside them); busy: how far a look goes while the hands are at something, whose shoulders are to stay.
const HEAD=Object.freeze({yaw:1.30,further:.35,from:1.0,busy:1.15,up:.80,down:.90,neck:.42,chest:.34,aside:.78,back:.80,nod:.80,nodStart:.18,spine1Down:.20,spine2Down:.24,neckDownMax:.14});
const CONTACT=[['mixamorig:Hips',.105],['mixamorig:LeftLeg',.055],['mixamorig:RightLeg',.055],['mixamorig:LeftFoot',-1],['mixamorig:RightFoot',-1],['mixamorig:LeftToeBase',.02],['mixamorig:RightToeBase',.02],['mixamorig:LeftHand',.03],['mixamorig:RightHand',.03]];
const chestOf=(yaw,busy)=>yaw*HEAD.chest+(busy?0:Math.sign(yaw)*Math.max(0,Math.abs(yaw)-HEAD.from)*HEAD.further);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

// kept: the rig is brought up to date once per apply() and rebuilt only below the joints that turn (the same pose to the
// bit; false: the full walk up the skeleton for every joint, for comparison).
// bones: the joints with their bind pose (party-rig.js readRig): elbows, knees and wrists then bend as such joints do (joint-settle.js; hinge: HINGES).
// eyes: where theirs are and which way the face looks (eye-line.js).
export function createActorPose(root,{nodes=null,height=1.7,sole=.095,kept=true,bones=null,hinge=null,eyes=null}={}){
 const list=nodes??root.getDescendants(false),known=new Map();
 // Asked for every frame by the scenes (stage-director.js): each name is looked up once.
 const find=name=>{let node=known.get(name);if(node===undefined)known.set(name,node=list.find(one=>one.name===name||one.name.endsWith(' '+name)||one.name.endsWith('.'+name))??null);return node;};
 if(kept&&!createJointLine(root,list).whole)kept=false;
 const settle=bones?createJointSettle(bones,{hinge,kept}):null,waist=[find(m('Spine1')),find(m('Spine2'))];
 const neck=find('mixamorig:Neck'),head=find('mixamorig:Head'),front=find('headfront'),sees=eyes??createEyes(list),built=new Map(),contact=createGroundContact(root,CONTACT,{nodes:list,kept});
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
 // A way a hand points, between the last pose's and this one's (keeps).
 const ways=[[0,0,0],[0,0,0],[0,0,0],[0,0,0]];
 function between(was,to,k,i){if(!was||!to)return to;const out=ways[i],a=Math.sqrt(was[0]*was[0]+was[1]*was[1]+was[2]*was[2])||1,b=Math.sqrt(to[0]*to[0]+to[1]*to[1]+to[2]*to[2])||1;for(let c=0;c<3;c++)out[c]=was[c]/a*(1-k)+to[c]/b*k;return out;}
 // What of a direction is square to `along`, of length one; false when nothing is.
 function square(v){const d=v.x*along.x+v.y*along.y+v.z*along.z;v.x-=along.x*d;v.y-=along.y*d;v.z-=along.z*d;if(v.lengthSquared()<1e-8)return false;v.normalize();return true;}
 // Every joint any pose, the head's turn, the hands or the ground ask for.
 const line=kept?createJointLine(root,[neck,head,...arms.flatMap(arm=>[arm.shoulder,arm.elbow,arm.hand]),...waist,...contact.joints(),...CHAIN_JOINTS.map(find),...settle?.joints()??[]]):null;
 function turnHead(aside,nod,heading,canSpine=false){
  let nPitch=nod*HEAD.neck,hPitch=nod*(1-HEAD.neck);
  if(nod>HEAD.nodStart&&canSpine&&(waist[0]||waist[1])){
   const blend=Math.min(1,(nod-HEAD.nodStart)/.16),fwdAlign=Math.max(.25,Math.cos(yaw));
   const s1=waist[0]?nod*HEAD.spine1Down*fwdAlign*blend:0,s2=waist[1]?nod*HEAD.spine2Down*fwdAlign*blend:0;
   side.set(Math.cos(facingNow),0,-Math.sin(facingNow));
   if(s1){Quaternion.RotationAxisToRef(side,s1,turn);rotate(waist[0],turn);if(kept)waist[1]?.markAsDirty();}
   if(s2){Quaternion.RotationAxisToRef(side,s2,turn);rotate(waist[1],turn);}
   if((s1||s2)&&kept){neck?.markAsDirty();head?.markAsDirty();for(const arm of arms){arm.shoulder?.markAsDirty();arm.elbow?.markAsDirty();arm.hand?.markAsDirty();}}
   const rem=Math.max(0,nod-s1-s2),baseN=rem*HEAD.neck,capN=Math.min(rem*.26,HEAD.neckDownMax);
   nPitch=baseN+(capN-baseN)*blend;
   hPitch=rem-nPitch;
  }
  Quaternion.RotationAxisToRef(axis,aside*HEAD.neck,turn);rotate(neck,turn);if(kept)head?.markAsDirty();Quaternion.RotationAxisToRef(axis,aside*(1-HEAD.neck),turn);rotate(head,turn);
  side.set(Math.cos(heading),0,-Math.sin(heading));Quaternion.RotationAxisToRef(side,nPitch,turn);rotate(neck,turn);if(kept)head?.markAsDirty();Quaternion.RotationAxisToRef(side,hPitch,turn);rotate(head,turn);
 }
 // To look somebody in the eyes: how the face stands in this pose, chest and all, and how it has to stand. met 0..1: how much of the turn is measured so; the rest (nobody to look
 // at, a head let down over what the hands do) comes on top of the pose, as it always did.
 // trunk: the look as the chest has it. Hands that are at something hang on the shoulders: with those it follows the way from the joint of the neck, on which they were fitted.
 let met=0,trunk=0;const seat=new Vector3(),nowWay=new Vector3(),aimed={yaw:0,nod:0},aims={eye:seat,way:nowWay,head:null,neck:null,to:null,yawShare:HEAD.neck,nodShare:HEAD.neck};
 // How far the face is bowed, in radians (below 0: raised), by the mark in front of it; null on a rig without one.
 const ahead=new Vector3();
 function bowed(){
  if(!front||!head)return null;head.computeWorldMatrix(!kept);front.markAsDirty?.();front.computeWorldMatrix(!kept);front.absolutePosition.subtractToRef(head.absolutePosition,ahead);
  return ahead.lengthSquared()>1e-12?-Math.asin(clamp(ahead.normalize().y,-1,1)):null;
 }
 let held=0;const how={legs:false,hands:null,from:null,blend:1};
 // The breath of somebody who lies: the chest comes up, and hips, shoulders, arms and head stay where they are (user 2026-12-30: "물침대인것처럼 누워있는 훈련병이 자꾸 위아래로 둥둥":
 // until then the whole of him went up and down). The spine bends at its two upper joints, up and back again; what hangs on it is turned back. Undone before the next pose is laid on.
 const chest={up:0,nodes:[waist[0],waist[1],neck,find(m('LeftShoulder')),find(m('RightShoulder'))],had:[0,1,2,3,4].map(()=>new Quaternion()),wrote:[0,1,2,3,4].map(()=>new Quaternion())};
 function exhale(){if(!chest.up)return;chest.up=0;chest.nodes.forEach((node,i)=>{if(node?.rotationQuaternion?.equals(chest.wrote[i])){node.rotationQuaternion.copyFrom(chest.had[i]);node.markAsDirty();}});}
 function inhale(rise){
  exhale();const [low,high,top]=chest.nodes;if(!(rise>1e-5)||!low?.rotationQuaternion||!high?.rotationQuaternion||!top)return;
  for(const node of chest.nodes)node?.computeWorldMatrix(true);const A=low.absolutePosition,B=high.absolutePosition,C=top.absolutePosition,a=Math.hypot(B.x-A.x,B.z-A.z),c=Math.hypot(C.x-B.x,C.z-B.z);if(a<.02||c<.02)return;
  chest.up=rise;chest.nodes.forEach((node,i)=>{if(node?.rotationQuaternion)chest.had[i].copyFrom(node.rotationQuaternion);});
  // About the line across him, the way that lifts what lies toward the head.
  side.set((B.z-A.z)/a,0,-(B.x-A.x)/a);side.scaleInPlace(-1);const first=Math.asin(Math.min(.3,rise/a)),back=Math.asin(Math.min(.3,rise/c));
  Quaternion.RotationAxisToRef(side,first,turn);rotate(low,turn);high.markAsDirty();Quaternion.RotationAxisToRef(side,-first-back,turn);rotate(high,turn);
  Quaternion.RotationAxisToRef(side,back,turn);for(let i=2;i<5;i++){const node=chest.nodes[i];if(!node?.rotationQuaternion)continue;node.markAsDirty();rotate(node,turn);}
  chest.nodes.forEach((node,i)=>{if(node?.rotationQuaternion)chest.wrote[i].copyFrom(node.rotationQuaternion);});
 }
 return {
  /** How far his chest is up with his breath, in metres: after apply(), as he lies there. */
  chest:inhale,
  bowed,settle,eyes:sees,
  get head(){return head;},get neck(){return neck;},find,
  get pose(){return now;},get left(){return left;},
  // The next pose; at once (a cut) or over a moment.
  set(pose,{cut=false}={}){if(pose===now)return;was=cut?null:now;now=pose;blend=cut?1:0;if(cut){lift=NaN;settle?.reset();}},
  // keeps (of a pose): its hands were led before and go on being led (reach on both sides): the way they hold comes over from the last pose, and nothing is let go of in between.
 // firm 0..1: how far the hands are at what they reach for, whatever the pose does under them (party-gather.js); false: they come with the pose.
  // look: a point in the world, or null (ahead). facing: the body's yaw. Returns how far the root must be raised above the
  // ground for the pose to rest on it (0 for a standing clip).
  apply(dt,{look=null,toward=null,down=0,facing=0,seconds=.45,reach=null,bow=null,cut=false,firm=false}={}){
   const busy=!!(now?.reach||now?.given);blend=Math.min(1,blend+dt/Math.max(.01,now?.seconds??seconds));const k=blend*blend*(3-2*blend),from=now?.keeps&&was?.reach&&reach&&blend<1?was:null,grasps=firm===false?from?1:k:+firm;facingNow=facing;exhale();line?.freshen();
   // The chest goes part of the way with the look; the chains then lay the spine's bones on their lines without undoing that.
   if(!now?.asleep&&Math.abs(trunk)>.002)for(let i=0;i<2;i++){Quaternion.RotationAxisToRef(axis,chestOf(trunk,busy)*.5,turn);rotate(waist[i],turn);}
   if(was&&blend<1)chainsOf(was)?.apply(now?.chains?1:1-k);else was=null;
   if(now)chainsOf(now)?.apply(k);
   // Soon all of it: a clip of its own hardly changes under it, and half a turn of an elbow is no turn.
   const posed=now?.chains?was&&!was.chains||!was&&blend<1?Math.min(1,blend*8):1:was?.chains?Math.min(1,(1-blend)*8):0;
   // The head: what the pose leaves it at, turned toward someone.
   let wantYaw=0,wantPitch=down;
   let wantTrunk=null,hasYaw=chestOf(trunk,busy),hasNod=0;const seeing=!!(look&&head&&neck&&sees&&!now?.asleep);
   if(head&&neck&&sees&&(seeing||met>0)){
    head.computeWorldMatrix(!kept);sees.at(seat);sees.way(nowWay);hasYaw=wrap(Math.atan2(nowWay.x,nowWay.z)-facing);hasNod=-Math.asin(clamp(nowWay.y,-1,1));
    if(seeing){aims.head=head.absolutePosition;aims.neck=neck.absolutePosition;aims.to=look;aimFace(aimed,aims);const most=busy?HEAD.busy:HEAD.yaw;wantYaw=clamp(wrap(aimed.yaw-facing),-most,most);wantPitch=clamp(aimed.nod,-HEAD.up,HEAD.down);if(busy){const p=head.absolutePosition;const to=toward??look;wantTrunk=now.trunk===false/* only neck and head: the hands were fitted from the shoulders as they are (act4b.js holdsHand) */?0:clamp(wrap(Math.atan2(to.x-p.x,to.z-p.z)-facing),-most,most);}}
   }
   if(now?.asleep){wantYaw=0;wantPitch=0;}
   const rate=1-Math.exp(-dt*5.2);yaw+=(wantYaw-yaw)*rate;pitch+=(wantPitch-pitch)*rate;trunk+=((wantTrunk??wantYaw)-trunk)*rate;met+=((seeing?1:0)-met)*rate;if(!seeing&&met<.004)met=0;
   {const aside=(yaw-chestOf(trunk,busy))*(1-met)+clamp(yaw-hasYaw,-HEAD.aside,HEAD.aside)*met,nod=pitch*(1-met)+clamp(pitch-hasNod,-(now?.back??HEAD.back),HEAD.nod)*met;const canSpine=!busy&&!now?.lay&&!now?.asleep&&now?.trunk!==false;if(neck&&head&&(Math.abs(aside)>.0007||Math.abs(nod)>.0007))turnHead(aside,nod,facing+yaw,canSpine);}
   // A face taken from near by is bowed no more than `bow` (stage-lens.js): the head comes up again by what is too much, the eyes stay down.
   {const now2=bow===null?null:bowed(),want=now2===null?0:Math.max(0,now2-bow);held=cut||dt===0?want:held+(want-held)*(1-Math.exp(-dt*7));if(held>.004&&now2!==null)turnHead(0,-held,facing+yaw);}
   // The hands to their places, the collar bones with the arms that are raised for it, and the hands once more from there.
   if(reach){if(reach.left)bend(arms[0],reach.left,grasps);if(reach.right)bend(arms[1],reach.right,grasps);}
   settle?.collars(posed);
   if(reach&&settle){if(reach.left)bend(arms[0],reach.left,grasps);if(reach.right)bend(arms[1],reach.right,grasps);}
   if(now?.points&&reach){if(now.points.left)point(0,between(from?.points?.left,now.points.left,k,0),grasps,between(from?.thumbs?.left,now.thumbs?.left,k,1));if(now.points.right)point(1,between(from?.points?.right,now.points.right,k,2),grasps,between(from?.thumbs?.right,now.thumbs?.right,k,3));if(now.grip){const g=now.grip,each=Array.isArray(g);if(reach.left&&(each||g.left))close(0,each?g:g.left,grasps);if(reach.right&&(each||g.right))close(1,each?g:g.right,grasps);}}
   if(settle){how.legs=!!(now?.rest||was?.rest);how.hands=now?.hands??null;how.from=was?.hands??null;how.blend=was?k:1;settle.apply(posed,how);}
   const need=now?.rest?contact.lift(sole*height/1.7):0;
   // sinks: a pose somebody falls into: the ground comes nearer with the pose, or the last ten centimetres are gone in one frame as it is done.
   const slow=1-Math.exp(-dt*9);if(!Number.isFinite(lift))lift=need;else lift+=(need-lift)*(was||blend<1?now?.sinks?slow+(1-slow)*k*k:slow:1);
   return lift;
  },
  reset(){yaw=pitch=met=trunk=0;blend=1;was=null;lift=NaN;},
 };
}

// On his back: the body turned about its own side after its pose; its chest lies over the place it was given, its feet
// where the heading points. one: {x, y, z, yaw, height, raise}.
const flat=new Quaternion(),SIDE=new Vector3(1,0,0);
export function layBody(one,node){const reach=one.height*.7;Quaternion.RotationAxisToRef(SIDE,-Math.PI/2,flat);node.rotationQuaternion.multiplyToRef(flat,node.rotationQuaternion);node.position.x=one.x+Math.sin(one.yaw)*reach;node.position.z=one.z+Math.cos(one.yaw)*reach;node.position.y=one.y+(one.raise||0);node.computeWorldMatrix(true);}
