import {GRASP,L,arms,back,feet,foot,grasp,legs,limb,m,seated} from '../pose-parts.js';
import {wrists} from '../../joint-settle.js';
const both=(left,right)=>Object.freeze({...(left?{left:Object.freeze(left)}:{}),...(right?{right:Object.freeze(right)}:{})});
// On both knees, upright: the thighs under the hips, the shins behind.
const onKnees=()=>[...legs([-1,.20,.14],[-.10,-1,-.02]),...feet([-.22,-1,0])];
// Both knees down beside someone who lies there, bowed over him: party-poses.js kneelLow, less deep.
const beside=(low,mid,high,neck)=>[...back([1,low,0],[1,mid,0],[1,high,0],[1,neck,0]),...legs([-.5,1,.14],[-.12,-1,-.02]),...feet([-.32,-1,0])];
// The needle between thumb and forefinger of her right hand, the fingers down to his neck.
const NEEDLE=grasp({left:[-.55,1,-.2],right:[-.62,.72,-.34]},{left:[.3,0,-1],right:[.30,.62,.72]});
export const NEEDLE_TIE=NEEDLE.tie;
// He lies as he fell (party-poses.js lying), but for what is said here: his head turned to her, who kneels at his left.
const laid=(neck,head,left)=>[[m('Spine'),m('Spine1'),[1,.02,.02]],[m('Spine1'),m('Spine2'),[1,.03,.03]],[m('Spine2'),m('Neck'),neck],[m('Neck'),m('Head'),head],
 ...left,...limb('Right','arm',[-.86,-.05,-.55],[-.35,.62,.85]),...limb('Left','leg',[-1,-.03,.24],[-1,-.05,.05]),...limb('Right','leg',[-1,.2,-.2],[-1,-.22,.02]),foot('Left',[-.5,.9,.4]),foot('Right',[-.5,.9,-.4])];
const LIES={clip:'Idle_Stand',at:.2,lay:true,rest:'all',asleep:true};
export const ACT3_POSES=Object.freeze({
 // Side by side before the road (c2-promise): the arm between the two hangs at ease, its hand where the play has it (plays/act3-hands.js), fingers down, thumb ahead. The rest is their own standing.
 besideHim:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(limb('Right','arm',[-1,-.02,-.17],[-1,.14,-.05])),reach:'play',points:both(null,[-1,.10,-.26]),thumbs:both(null,[0,1,0])}),
 besideHer:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(limb('Left','arm',[-1,-.03,.20],[-1,.15,.02])),reach:'play',points:both([-1,.12,.34],null),thumbs:both([0,1,0],null)}),
 // Halian behind Joachim's back (c2-dart): the short pipe in his fist at his thigh; then the fist before his mouth, the forearm upright, the thumb's side to his face (plays/act3-dart.js).
 pipeLow:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(limb('Right','arm',[-1,.04,-.20],[-1,.22,-.02])),seconds:.8}),
 pipeUp:Object.freeze({clip:'Idle_Stand',rest:null,seconds:1.5,chains:L(limb('Right','arm',[-.80,.62,-.30],[.80,.34,.52])),reach:'play',points:both(null,[.86,.16,.48]),thumbs:both(null,[.10,-1,.12]),grip:Object.freeze({right:Object.freeze([1.05,1.25,.7])})}),
 // Joachim before the gate that night, when all is over: on his knees and upright, his back to the village (E30/run); eyes: how far they are shut.
 lastStand:Object.freeze({clip:'Idle_Stand',rest:'all',eyes:.6,bowed:.30,chains:L(back([1,.10,0],[1,.17,.02],[1,.22,.03],[1,.34,.04]),onKnees(),limb('Left','arm',[-1,.10,.24],[-1,.34,-.06]),limb('Right','arm',[-1,.06,-.26],[-1,.26,.06]))}),
 // He has turned to her and holds his left hand out (c2-reach): it sinks by itself.
 reachesBack:Object.freeze({sits:true,clip:'Idle_Stand',rest:'all',eyes:.25,chains:L(back([1,.16,.02],[1,.24,.05],[1,.28,.08],[1,.12,0]),onKnees(),limb('Left','arm',[-.22,.80,.62],[.04,.86,.50]),limb('Right','arm',[-1,.10,-.30],[-1,.34,.10])),reach:'play',points:both([.06,.86,.50],null),thumbs:both([.62,.36,-.70],null)}),
 // All strength gone: down over his own knees; from there he sinks onto his left side (plays/act3-reach.js turns the whole of him over), the hand on the earth toward her.
 givesWay:Object.freeze({sits:true,clip:'Idle_Stand',rest:'all',seconds:.85,eyes:1,chains:L(back([.62,1,.10],[.34,1,.14],[.10,1,.16],[.05,1,.34]),limb('Left','leg',[-.62,1,.16],[-.10,-1,-.06]),limb('Right','leg',[-.62,1,-.10],[-.10,-1,.02]),feet([-.22,-1,0]),limb('Left','arm',[-.10,1,.10],[.02,1,.02]),limb('Right','arm',[-.40,.80,.10],[-.10,.75,.80]))}),
 // She runs to him, one arm held out to him, the hand open (c2-reach); how near she comes and how fast is the play's (plays/act3-reach.js), and where the hand is.
 runsReaching:Object.freeze({clip:'Running',rest:null,chains:L(limb('Left','arm',[-.02,.84,.62],[.22,.90,.46])),reach:'play',points:both([.62,.74,.34],null),thumbs:both([.50,.10,-1],null)}),
 // Two steps short of him her legs give way: a hand's breadth between her fingers and his.
 fallsShort:Object.freeze({back:.42,clip:'Idle_Stand',rest:'all',seconds:.5,chains:L(back([1,.62,0],[1,.92,0],[1,1.05,0],[1,.30,0]),legs([-.62,.78,.12],[-.10,-1,-.02]),feet([-.3,-1,0]),limb('Right','arm',[-1,.30,-.16],[-1,.16,-.02]),limb('Left','arm',[-.86,1,.06],[-.66,1,-.04]))}),
 // He lies and looks at her; his left hand is hers to hold, and then is not held any more.
 lyingSees:Object.freeze({...LIES,eyes:.42,chains:L(laid([1,.10,.08],[1,.26,.40],limb('Left','arm',[-.97,-.16,.13],[-.98,.05,.02])))}),
 lyingHeld:Object.freeze({...LIES,eyes:.42,chains:L(laid([1,.10,.08],[1,.26,.40],limb('Left','arm',[-.80,-.10,.60],[-.62,.30,.70]))),reach:'play',points:both([.10,.35,1],null),thumbs:both([.2,-1,0],null)}),
 // Her right hand at his neck, what is stuck there between thumb and finger, the left one still on his breast.
 drawsNeedle:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(beside(1.55,2.2,2.4,.75),arms([-.82,.62,.12],[-.5,1,-.22])),reach:'play',points:NEEDLE.points,thumbs:NEEDLE.thumbs,grip:Object.freeze({right:GRASP})}),
 // Her right hand along his cheek, his left one in hers.
 holdsHim:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(beside(1.7,2.5,2.7,.75),limb('Left','arm',[-.90,.40,.16],[-.40,1,-.40]),limb('Right','arm',[-.80,.60,-.30],[-.45,1,-.10])),reach:'play',points:both([-.10,.80,-.60],[-.35,1,-.10]),thumbs:both([.35,.70,.62],[.62,-.40,.66])}),
});
