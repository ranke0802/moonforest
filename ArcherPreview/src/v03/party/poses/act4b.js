import {L,arms,back,feet,foot,legs,limb,m} from '../pose-parts.js';
import {wrists} from '../../joint-settle.js';
const both=v=>Object.freeze({left:Object.freeze(v),right:Object.freeze([v[0],v[1],-v[2]])});
// On both knees on bare stone, the skirt over them.
const KNEES=()=>[...legs([-.62,1,.14],[-.11,-1,-.02]),...feet([-.3,-1,0])];
// The ball lies in the bowl of her two hands, raised under her chin, elbows down: the play says where (act4b-hall.js reach).
const ROUND_IT={reach:'play',points:both([.62,.78,-.34]),thumbs:both([.72,-.50,.48]),grip:Object.freeze([.34,.46,.22])},RAISED=()=>arms([-1,.16,.14],[.80,.42,-.44]);
// Vivian's arms before her king: the left hand on the knee that is up, the right one on her breast.
const VOW=[limb('Left','arm',[-.86,.60,.12],[-.62,.92,-.14]),limb('Right','arm',[-1,.12,-.30],[.02,.62,.98])];
// On their backs on the floor of the cave, side by side (party-poses.js lying, lyingReach), the arm between the two as said here.
const spine=(low,mid,neck,head)=>[[m('Spine'),m('Spine1'),low],[m('Spine1'),m('Spine2'),mid],[m('Spine2'),m('Neck'),neck],[m('Neck'),m('Head'),head]],LAID=Object.freeze({clip:'Idle_Stand',at:.2,lay:true,rest:'all',asleep:true});
export const ACT4B_POSES=Object.freeze({
 // ---- the floor by the altar (c2-fall, party/plays/act4b-held.js) ----
 // His left hand open beside him, the back of it on the stone; and hers laid into it, her face to him, her eyes hardly open.
 handOpen:Object.freeze({...LAID,hands:wrists(null,[62,4,0]),chains:L(spine([1,.02,.02],[1,.03,.03],[1,.05,.04],[1,.1,.16]),limb('Left','arm',[-.97,-.18,.16],[-.55,-.06,.83]),limb('Right','arm',[-.86,-.05,-.55],[-.35,.62,.85]),limb('Left','leg',[-1,-.03,.24],[-1,-.05,.05]),limb('Right','leg',[-1,.2,-.2],[-1,-.22,.02]),[foot('Left',[-.5,.9,.4]),foot('Right',[-.5,.9,-.4])]),
  reach:'play',points:Object.freeze({left:Object.freeze([0,.70,.72])}),thumbs:Object.freeze({left:Object.freeze([0,-.72,.70])})}),
 takesHis:Object.freeze({...LAID,eyes:.40,breath:.2,chains:L(spine([1,.02,-.04],[1,.03,-.06],[1,.05,-.08],[1,.08,-.3]),limb('Left','arm',[-.8,-.15,.75],[-.3,.4,-.4]),limb('Right','arm',[.10,-.12,-.94],[-.90,.06,-.40]),limb('Left','leg',[-1,.24,.2],[-1,-.26,.02]),limb('Right','leg',[-1,-.02,-.2],[-1,-.04,-.05]),[foot('Left',[-.5,.9,.4]),foot('Right',[-.5,.9,-.4])]),
  reach:'play',points:Object.freeze({right:Object.freeze([-.0565,.5862,-.8082])}),thumbs:Object.freeze({right:Object.freeze([-.3895,.7456,.5407])}),grip:Object.freeze({right:Object.freeze([-.631,.201,-.375])})}),
 // As she fell (c2-fall, the lines before): on her back, her head toward the stone he lies on, her arm stretched out over it to him; her eyes are open.
 fallenReach:Object.freeze({...LAID,eyes:.12,chains:L(spine([1,.02,-.03],[1,.03,-.05],[1,.06,.06],[1,.16,.20]),limb('Left','arm',[.72,.16,.72],[.97,.22,.20]),limb('Right','arm',[-.86,-.10,-.62],[-.30,.52,.42]),limb('Left','leg',[-1,.24,.2],[-1,-.26,.02]),limb('Right','leg',[-1,-.02,-.2],[-1,-.04,-.05]),[foot('Left',[-.5,.9,.4]),foot('Right',[-.5,.9,-.4])])}),
 // ---- the bed in the castle (c2-hand, party/plays/act4b-hand.js) ----
 // As at the gate (c2-farewell): his elbow on the stone, the forearm up, his hand between both of hers, palm on palm and palm on back. Worked out on both skins in the running director (no hand deeper in the other than 3 mm, her wrists bent by 32 degrees; trunk: her chest does not turn with her look, or both shoulders leave the place this was fitted from).
 heldAsleep:Object.freeze({...LAID,chains:L(spine([1,.02,.02],[1,.03,.03],[1,.10,.08],[1,.26,.40]),limb('Left','arm',[-.92,-.18,.20],[.30,.90,.16]),limb('Right','arm',[-.86,-.05,-.55],[-.35,.62,.85]),limb('Left','leg',[-1,-.03,.24],[-1,-.05,.05]),limb('Right','leg',[-1,.2,-.2],[-1,-.22,.02]),[foot('Left',[-.5,.9,.4]),foot('Right',[-.5,.9,-.4])]),hands:wrists([55,6,0],[62,4,0])}),
 holdsHand:Object.freeze({clip:'Idle_Stand',rest:'all',trunk:false,breath:.2,chains:L(back([1,.96,0],[1,1.34,0],[1,1.50,0],[1,.70,0]),legs([-.5,1,.14],[-.12,-1,-.02]),feet([-.32,-1,0]),arms([-.86,.42,.26],[-.30,1,-.36])),reach:'play',/* (her left thumb was in his finger as it bends: 9 mm) */points:Object.freeze({left:Object.freeze([-.1121,.9972,-.0388]),right:Object.freeze([-.8154,1.0792,.0858])}),thumbs:Object.freeze({left:Object.freeze([.6933,.5184,-.4218]),right:Object.freeze([1.482,.2696,.2983])}),
  grip:Object.freeze({left:Object.freeze([-.4235,-.0992,-.4722]),right:Object.freeze([-.0908,-.5748,-.0778])})}),
 // ---- by the stone at night (c2-sleepless, party/plays/act4b-vigil.js) ----
 // On her heels as before (act4a.js atHead), her two hands open before her, and nothing in them.
 emptyHands:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:1.2,chains:L(back([1,.16,0],[1,.24,0],[1,.28,0],[1,.30,0]),legs([-.56,1,.12],[-.11,-1,-.02]),feet([-.3,-1,0]),RAISED()),...ROUND_IT}),

 // ---- the hall (c2-table) ----
 // Upright, her hands in her lap: she looks up at him.
 kneelHall:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:.9,chains:L(back([1,.07,0],[1,.09,0],[1,.08,0],[1,.04,0]),KNEES(),arms([-.96,.26,.10],[-.34,1,-.40])),points:both([-.45,1,-.35])}),
 // The same with what he has given her in both hands, before her breast.
 holdOrb:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:.8,chains:L(back([1,.08,0],[1,.12,0],[1,.16,0],[1,.16,0]),KNEES(),RAISED()),...ROUND_IT}),
 // Bowed over it, and she cannot get her head up again.
 bowOrb:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:1.1,back:.42,chains:L(back([1,.50,0],[1,.78,0],[1,.98,0],[1,1.15,0]),KNEES(),RAISED()),...ROUND_IT}),
 // Vivian before her king: on one knee, the head bowed, a hand on her breast, the other on the knee that is up; and lower, as he dismisses them.
 vassal:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:.9,chains:L(back([1,.22,0],[1,.32,0],[1,.40,0],[1,.80,0]),limb('Left','leg',[.02,1,.16],[-1,-.04,-.02]),limb('Right','leg',[-1,.10,-.10],[-.10,-1,0]),[foot('Left',[-.22,1,.04]),foot('Right',[-.30,-1,0])],
  ...VOW)}),
 vassalLow:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:.9,chains:L(back([1,.46,0],[1,.70,0],[1,.85,0],[1,1.30,0]),limb('Left','leg',[.02,1,.16],[-1,-.04,-.02]),limb('Right','leg',[-1,.10,-.10],[-.10,-1,0]),[foot('Left',[-.22,1,.04]),foot('Right',[-.30,-1,0])],
  ...VOW)}),
});
