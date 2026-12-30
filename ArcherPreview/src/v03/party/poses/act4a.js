import {L,arms,back,feet,foot,grasp,legs,limb,m,seated} from '../pose-parts.js';
import {wrists} from '../../joint-settle.js';
// Vivian on one knee, as one comes down to somebody who cannot get up: the left foot stands, the forearm lies on that knee.
const ONE_KNEE=()=>[...limb('Left','leg',[.02,1,.20],[-1,.06,.02]),foot('Left',[-.42,1,.10]),...limb('Right','leg',[-1,.16,-.10],[.03,-1,.02]),foot('Right',[-1,-.85,0])];
const ON_KNEE=limb('Left','arm',[-.86,.50,.18],[-.30,1,-.30]);
// A pen between thumb and forefinger.
const PEN=grasp({left:[-.12,1,-.35],right:[-.12,1,.40]},{left:[.86,.15,-.55],right:[.86,.15,.55]});
// Her fingers along the hand they lie in, not through it.
const FLAT=Object.freeze({left:Object.freeze([-.26,-.34,.05])});
export const ACT4A_POSES=Object.freeze({
 // ---- c2-door ----
 // At a table, the right forearm on it, a pen in the hand that has stopped (party/plays/act4a-door.js reach). Only the hand and the sleeve are seen.
 write:Object.freeze({clip:'Idle_Stand',at:.2,rest:null,chains:L(back([1,.14,0],[1,.22,0],[1,.27,0],[1,.36,0]),limb('Left','arm',[-1,.05,.16],[-1,.30,-.05]),limb('Right','arm',[-.80,.72,-.22],[-.16,1,.30])),reach:'play',...PEN}),
 // ---- c2-woods ----
 // On her back as in lyingWake, the head turned to where the voice comes from (her left).
 lyingHear:Object.freeze({clip:'Idle_Stand',at:.2,lay:true,rest:'all',asleep:true,eyes:.12,seconds:.9,chains:L([[m('Spine'),m('Spine1'),[1,.02,.01]],[m('Spine1'),m('Spine2'),[1,.03,.02]],[m('Spine2'),m('Neck'),[1,.06,.03]],[m('Neck'),m('Head'),[1,.16,.10]]],
  limb('Left','arm',[-.86,-.22,.46],[-.7,.02,.42]),limb('Right','arm',[-.88,-.1,-.42],[.12,.62,.86]),limb('Left','leg',[-1,.02,.05],[-1,-.04,.02]),limb('Right','leg',[-1,.1,-.04],[-1,-.14,.04]),[foot('Left',[-.5,.9,.2]),foot('Right',[-.5,.9,-.16])])}),
 // The same, her left hand on what is left of the emblem, under her chin (party/plays/act4a-woods.js reach). Whoever lies has the front of the body up: points and thumbs are
 // [out of the ground, toward the feet, left].
 lyingPray:Object.freeze({clip:'Idle_Stand',at:.2,lay:true,rest:'all',asleep:true,eyes:.18,seconds:.9,chains:L([[m('Spine'),m('Spine1'),[1,.02,0]],[m('Spine1'),m('Spine2'),[1,.03,0]],[m('Spine2'),m('Neck'),[1,.07,0]],[m('Neck'),m('Head'),[1,.20,.04]]],
  limb('Left','arm',[-.86,.22,.46],[.40,.55,-.73]),limb('Right','arm',[-.88,-.1,-.42],[.12,.62,.86]),limb('Left','leg',[-1,.02,.05],[-1,-.04,.02]),limb('Right','leg',[-1,.1,-.04],[-1,-.14,.04]),[foot('Left',[-.5,.9,.2]),foot('Right',[-.5,.9,-.16])]),reach:'play',
  points:Object.freeze({left:Object.freeze([-.06,-.36,-1])}),thumbs:Object.freeze({left:Object.freeze([.10,-1,.35])}),grip:Object.freeze({left:Object.freeze([.20,.24,.10])})}),
 // Up as far as her arms carry her: on her hip, the legs to her left, her weight on the right hand.
 halfUp:Object.freeze({/* her face comes up to whom she looks at no farther than a lens at its own height bears */back:.34,clip:'Idle_Stand',rest:'all',chains:L(back([1,.10,-.34],[1,.16,-.24],[1,.20,-.10],[1,.16,.10]),[...limb('Left','leg',[-.14,1,.26],[-.16,-.62,1]),...limb('Right','leg',[-.20,1,.22],[-.10,-.86,.66]),...feet([-.3,-1,.3])],limb('Right','arm',[-1,.10,-.34],[-1,.16,-.20]),limb('Left','arm',[-.92,.36,.14],[-.40,1,-.50]))}),
 // The same, her left hand in the one that is held out to her (party/plays/act4a-woods.js reach).
 takeHand:Object.freeze({back:.42,clip:'Idle_Stand',rest:'all',seconds:1.1,chains:L(back([1,.28,-.14],[1,.36,-.08],[1,.38,-.02],[1,.10,.05]),[...limb('Left','leg',[-.14,1,.26],[-.16,-.62,1]),...limb('Right','leg',[-.20,1,.22],[-.10,-.86,.66]),...feet([-.3,-1,.3])],limb('Right','arm',[-1,.10,-.34],[-1,.16,-.20]),limb('Left','arm',[-.45,1,-.12],[.05,1,.30])),reach:'play',points:Object.freeze({left:Object.freeze([-.06,1,-.12])}),thumbs:Object.freeze({left:Object.freeze([.35,.05,-1])}),grip:FLAT}),
 // Drawn up by it: both feet under her, the knees still deep, a hand on her own knee, the weight on the other one's arm.
 drawn:Object.freeze({back:.42,clip:'Idle_Stand',rest:'all',seconds:1,chains:L(back([1,.66,.05],[1,.86,.05],[1,.90,.03],[1,.66,0]),limb('Left','leg',[-.58,.84,.12],[-.82,-.57,.02]),limb('Right','leg',[-.70,.70,-.14],[-.76,-.65,-.02]),[foot('Left',[-.36,1,.10]),foot('Right',[-.36,1,-.10])],limb('Right','arm',[-.86,.48,-.16],[-.62,.78,.16]),limb('Left','arm',[-.80,.80,.30],[.26,1,.30])),reach:'play',points:Object.freeze({left:Object.freeze([.04,1,-.12])}),thumbs:Object.freeze({left:Object.freeze([.35,.05,-1])}),grip:FLAT}),
 // On her feet by it, not yet straight.
 raised:Object.freeze({keeps:true,sinks:true,clip:'Idle_Stand',rest:'all',seconds:1.5,chains:L(back([1,.22,.03],[1,.30,.03],[1,.34,.02],[1,.42,0]),limb('Left','leg',[-1,.24,.06],[-1,-.20,.02]),limb('Right','leg',[-1,.16,-.07],[-1,-.24,-.02]),[foot('Left',[-.36,1,.10]),foot('Right',[-.36,1,-.10])],limb('Right','arm',[-1,.20,-.20],[-.88,.44,.05]),limb('Left','arm',[-1,.20,-.20],[-.08,1,.30])),reach:'play',points:Object.freeze({left:Object.freeze([-.12,1,-.10])}),thumbs:Object.freeze({left:Object.freeze([.35,.05,-1])}),grip:FLAT}),
 // On one knee before her. tall: how high the head is then, of the whole height (stage-director.js, for whom no body says it).
 vKnee:Object.freeze({tall:.67,clip:'Idle_Stand',rest:'all',chains:L(back([1,.14,0],[1,.18,0],[1,.22,0],[1,.10,0]),ONE_KNEE(),ON_KNEE,limb('Right','arm',[-1,.16,-.24],[-.92,.44,.10])),hands:wrists([62,20,0],[20,4,0])}),
 // And her hand held out, the palm up.
 vOffer:Object.freeze({tall:.67,given:true,clip:'Idle_Stand',rest:'all',seconds:.9,chains:L(back([1,.18,0],[1,.24,0],[1,.27,0],[1,.10,0]),ONE_KNEE(),ON_KNEE,limb('Right','arm',[-.72,.80,.02],[.02,1,-.40])),hands:wrists([62,20,0],[-62,-4,10])}),
 // The same hand, drawing her up: she is on her feet herself, bent to her, the other hand ready under her arm.
 vDraw:Object.freeze({tall:.86,given:true,clip:'Idle_Stand',rest:'all',seconds:1,chains:L(back([1,.30,0],[1,.40,0],[1,.44,0],[1,.22,0]),limb('Left','leg',[-.90,.44,.10],[-.96,-.28,.02]),limb('Right','leg',[-.96,.20,-.10],[-.88,-.48,-.02]),[foot('Left',[-.40,1,.12]),foot('Right',[-.40,1,-.12])],limb('Right','arm',[-.84,.56,-.02],[-.34,1,-.40]),limb('Left','arm',[-.90,.40,.18],[-.52,1,-.22])),hands:wrists([40,4,0],[-62,-4,10])}),
 // The same hand, both of them standing.
 vRaise:Object.freeze({given:true,sinks:true,clip:'Idle_Stand',rest:'all',seconds:1.5,chains:L(back([1,.05,0],[1,.07,0],[1,.08,0],[1,.08,0]),/* legs and the other arm too: what a pose does not name stays in the last one until the blend is over, and then goes in one frame */limb('Left','leg',[-1,.10,.07],[-1,-.08,.02]),limb('Right','leg',[-1,.02,-.07],[-1,-.12,-.02]),[foot('Left',[-.36,1,.14]),foot('Right',[-.36,1,-.14])],limb('Left','arm',[-1,.06,.17],[-1,.30,-.04]),limb('Right','arm',[-.86,.46,-.04],[-.12,1,-.38])),hands:wrists([30,4,0],[-62,-4,10])}),
 // ---- c2-lab, c2-halian ----
 // Halian on the stone, before he is called: laid out on his back, both arms down beside him, the hands on the stone, palms down. (In the common `lying`, made for the one who fell in the snow and for his breastplate, the right hand hung in the
 // air over his belly, open.) It is his version of `lying` (stage-villager.js poseOf): whoever asks who of the scene lies finds the name they know.
 'lying/halian':Object.freeze({clip:'Idle_Stand',at:.2,lay:true,rest:'all',asleep:true,hands:wrists([4,2,74],[4,2,74]),chains:L([[m('Spine'),m('Spine1'),[1,.02,.01]],[m('Spine1'),m('Spine2'),[1,.03,.01]],[m('Spine2'),m('Neck'),[1,.05,.01]],[m('Neck'),m('Head'),[1,.1,.02]]],
  limb('Left','arm',[-.95,-.22,.24],[-.985,-.04,.08]),limb('Right','arm',[-.95,-.22,-.24],[-.985,-.04,-.08]),limb('Left','leg',[-1,-.03,.10],[-1,-.05,.02]),limb('Right','leg',[-1,-.03,-.10],[-1,-.05,-.02]),[foot('Left',[-.5,.9,.3]),foot('Right',[-.5,.9,-.3])])}),
 // On her heels on the stone at the head of who lies there, her hands in her lap; then the right one on his brow, or on the hair of the one who sleeps (party/plays/act4a-cave.js reach).
 atHead:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:.9,chains:L(back([1,.12,0],[1,.17,0],[1,.20,0],[1,.26,0]),legs([-.56,1,.12],[-.11,-1,-.02]),feet([-.3,-1,0]),arms([-.96,.26,.10],[-.34,1,-.40]))}),
 onBrow:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:1.1,chains:L(back([1,2.05,-.03],[1,2.95,-.03],[1,3.15,-.02],[1,1.80,0]),legs([-.56,1,.12],[-.11,-1,-.02]),feet([-.3,-1,0]),limb('Left','arm',[-.96,.26,.10],[-.34,1,-.40]),limb('Right','arm',[-.62,.80,-.10],[-.34,1,.10])),reach:'play',points:Object.freeze({right:Object.freeze([-.04,.72,.70])}),thumbs:Object.freeze({right:Object.freeze([.05,-1,.9])}),grip:Object.freeze({right:Object.freeze([-.30,-.42,.05])})}),
 onHair:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:1.1,chains:L(back([1,1.70,-.02],[1,2.40,-.02],[1,2.55,-.02],[1,1.55,0]),legs([-.56,1,.12],[-.11,-1,-.02]),feet([-.3,-1,0]),limb('Left','arm',[-.96,.26,.10],[-.34,1,-.40]),limb('Right','arm',[-.66,.76,-.12],[-.34,1,.10])),reach:'play',points:Object.freeze({right:Object.freeze([-.04,.72,.70])}),thumbs:Object.freeze({right:Object.freeze([.05,-1,.9])}),grip:Object.freeze({right:Object.freeze([-.30,-.42,.05])})}),
 // On her knees by the wolf, both hands on its shoulder; and away from it, on her heels still, an arm before her.
 onBeast:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.62,0],[1,.86,0],[1,.92,0],[1,.70,0]),legs([-.50,1,.14],[-.12,-1,-.02]),feet([-.32,-1,0]),arms([-.74,.72,.12],[-.52,1,-.16])),reach:'play',points:Object.freeze({left:Object.freeze([-.50,1,-.16]),right:Object.freeze([-.50,1,.16])}),thumbs:Object.freeze({left:Object.freeze([.3,0,-1]),right:Object.freeze([.3,0,1])})}),
 shrinks:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:.55,chains:L(back([1,-.16,.06],[1,-.14,.05],[1,-.06,.03],[1,.06,0]),legs([-.42,1,.16],[-.11,-1,-.02]),feet([-.3,-1,0]),limb('Left','arm',[-1,-.30,.36],[-1,.10,.16]),limb('Right','arm',[-.86,.52,-.20],[.62,.80,.30])),hands:wrists([10,-20,0],[20,-24,0])}),
 // He has got up and does not hear her: a hand half out after him.
 calls:Object.freeze({clip:'Idle_Stand',rest:null,seconds:.8,chains:L(back([1,.05,0],[1,.08,0],[1,.09,0],[1,.10,0]),limb('Right','arm',[-.72,.70,-.14],[-.10,1,.06])),hands:wrists([10,4,0],[24,-6,0])}),
});
