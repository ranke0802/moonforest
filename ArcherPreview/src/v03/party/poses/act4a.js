import {L,arms,back,feet,foot,grasp,legs,limb,m,seated} from '../pose-parts.js';
import {wrists} from '../../joint-settle.js';
// Vivian on one knee, as one comes down to somebody who cannot get up: the left foot stands, the forearm lies on that knee.
const ONE_KNEE=()=>[...limb('Left','leg',[.02,1,.20],[-1,.06,.02]),foot('Left',[-.42,1,.10]),...limb('Right','leg',[-1,.16,-.10],[.03,-1,.02]),foot('Right',[-1,-.85,0])];
const ON_KNEE=limb('Left','arm',[-.86,.50,.18],[-.30,1,-.30]);
// A pen between thumb and forefinger.
const PEN=grasp({left:[-.12,1,-.35],right:[-.12,1,.40]},{left:[.86,.15,-.55],right:[.86,.15,.55]});
export const ACT4A_POSES=Object.freeze({
 // ---- c2-door ----
 // At a table, the right forearm on it, a pen in the hand that has stopped (party/plays/act4a-door.js reach). Only the hand and the sleeve are seen.
 write:Object.freeze({clip:'Idle_Stand',at:.2,rest:null,chains:L(back([1,.14,0],[1,.22,0],[1,.27,0],[1,.36,0]),limb('Left','arm',[-1,.05,.16],[-1,.30,-.05]),limb('Right','arm',[-.80,.72,-.22],[-.16,1,.30])),reach:'play',...PEN}),
 // ---- c2-woods ----
 // On her back as in lyingWake, the head turned to where the voice comes from (her left).
 lyingHear:Object.freeze({clip:'Idle_Stand',at:.2,lay:true,rest:'all',asleep:true,eyes:.12,seconds:.9,chains:L([[m('Spine'),m('Spine1'),[1,.02,.01]],[m('Spine1'),m('Spine2'),[1,.03,.02]],[m('Spine2'),m('Neck'),[1,.06,.03]],[m('Neck'),m('Head'),[1,.16,.10]]],
  limb('Left','arm',[-.86,-.22,.46],[-.7,.02,.42]),limb('Right','arm',[-.88,-.1,-.42],[.12,.62,.86]),limb('Left','leg',[-1,.02,.05],[-1,-.04,.02]),limb('Right','leg',[-1,.1,-.04],[-1,-.14,.04]),[foot('Left',[-.5,.9,.2]),foot('Right',[-.5,.9,-.16])])}),
 // Up as far as her arms carry her: on her hip, the legs to her left, her weight on the right hand.
 halfUp:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.10,-.34],[1,.16,-.24],[1,.20,-.10],[1,.16,.10]),[...limb('Left','leg',[-.14,1,.26],[-.16,-.62,1]),...limb('Right','leg',[-.20,1,.22],[-.10,-.86,.66]),...feet([-.3,-1,.3])],limb('Right','arm',[-1,.10,-.34],[-1,.16,-.20]),limb('Left','arm',[-.92,.36,.14],[-.40,1,-.50]))}),
 // The same, her left hand in the one that is held out to her (party/plays/act4a-woods.js reach).
 takeHand:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:1.1,chains:L(back([1,.16,-.22],[1,.22,-.14],[1,.24,-.04],[1,.14,.06]),[...limb('Left','leg',[-.14,1,.26],[-.16,-.62,1]),...limb('Right','leg',[-.20,1,.22],[-.10,-.86,.66]),...feet([-.3,-1,.3])],limb('Right','arm',[-1,.10,-.34],[-1,.16,-.20]),limb('Left','arm',[-.50,1,.10],[.05,1,-.10])),reach:'play',points:Object.freeze({left:Object.freeze([-.06,1,-.12])}),thumbs:Object.freeze({left:Object.freeze([.35,.05,-1])})}),
 // On her feet by it, not yet straight.
 raised:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(back([1,.13,.03],[1,.19,.03],[1,.22,.02],[1,.34,0]),limb('Right','arm',[-1,.12,-.20],[-.90,.40,.05]),limb('Left','arm',[-.72,.70,.12],[-.08,1,-.10])),reach:'play',points:Object.freeze({left:Object.freeze([-.12,1,-.10])}),thumbs:Object.freeze({left:Object.freeze([.35,.05,-1])})}),
 // On one knee before her.
 vKnee:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.14,0],[1,.18,0],[1,.22,0],[1,.10,0]),ONE_KNEE(),ON_KNEE,limb('Right','arm',[-1,.16,-.24],[-.92,.44,.10])),hands:wrists([62,20,0],[20,4,0])}),
 // And her hand held out, the palm up.
 vOffer:Object.freeze({given:true,clip:'Idle_Stand',rest:'all',seconds:.9,chains:L(back([1,.18,0],[1,.24,0],[1,.27,0],[1,.10,0]),ONE_KNEE(),ON_KNEE,limb('Right','arm',[-.72,.80,-.10],[.02,1,.12])),hands:wrists([62,20,0],[-62,-4,0])}),
 // The same hand, both of them standing.
 vRaise:Object.freeze({given:true,clip:'Idle_Stand',rest:null,chains:L(back([1,.05,0],[1,.07,0],[1,.08,0],[1,.08,0]),limb('Right','arm',[-.86,.46,-.16],[-.12,1,.14])),hands:wrists([10,4,0],[-62,-4,0])}),
 // ---- c2-lab, c2-halian ----
 // On her heels on the stone at the head of who lies there, her hands in her lap; then the right one on his brow, or on the hair of the one who sleeps (party/plays/act4a-cave.js reach).
 atHead:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:.9,chains:L(back([1,.12,0],[1,.17,0],[1,.20,0],[1,.26,0]),legs([-.56,1,.12],[-.11,-1,-.02]),feet([-.3,-1,0]),arms([-.96,.26,.10],[-.34,1,-.40]))}),
 onBrow:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:1.1,chains:L(back([1,1.30,-.03],[1,1.85,-.03],[1,1.95,-.02],[1,.34,0]),legs([-.56,1,.12],[-.11,-1,-.02]),feet([-.3,-1,0]),limb('Left','arm',[-.96,.26,.10],[-.34,1,-.40]),limb('Right','arm',[-.62,.80,-.10],[-.34,1,.10])),reach:'play',points:Object.freeze({right:Object.freeze([-.22,1,.14])}),thumbs:Object.freeze({right:Object.freeze([.30,.10,1])})}),
 onHair:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:1.1,chains:L(back([1,1.25,-.02],[1,1.80,-.02],[1,1.90,-.02],[1,.34,0]),legs([-.56,1,.12],[-.11,-1,-.02]),feet([-.3,-1,0]),limb('Left','arm',[-.96,.26,.10],[-.34,1,-.40]),limb('Right','arm',[-.66,.76,-.12],[-.34,1,.10])),reach:'play',points:Object.freeze({right:Object.freeze([-.22,1,.14])}),thumbs:Object.freeze({right:Object.freeze([.30,.10,1])})}),
 // On her knees by the wolf, both hands on its shoulder; and away from it, on her heels still, an arm before her.
 onBeast:Object.freeze({clip:'Idle_Stand',rest:'all',chains:L(back([1,.62,0],[1,.86,0],[1,.92,0],[1,.55,0]),legs([-.50,1,.14],[-.12,-1,-.02]),feet([-.32,-1,0]),arms([-.74,.72,.12],[-.52,1,-.16])),reach:'play',points:Object.freeze({left:Object.freeze([-.50,1,-.16]),right:Object.freeze([-.50,1,.16])}),thumbs:Object.freeze({left:Object.freeze([.3,0,-1]),right:Object.freeze([.3,0,1])})}),
 shrinks:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:.55,chains:L(back([1,-.16,.06],[1,-.14,.05],[1,-.06,.03],[1,.06,0]),legs([-.42,1,.16],[-.11,-1,-.02]),feet([-.3,-1,0]),limb('Left','arm',[-1,-.30,.36],[-1,.10,.16]),limb('Right','arm',[-.86,.52,-.20],[.62,.80,.30])),hands:wrists([10,-20,0],[20,-24,0])}),
 // He has got up and does not hear her: a hand half out after him.
 calls:Object.freeze({clip:'Idle_Stand',rest:null,seconds:.8,chains:L(back([1,.05,0],[1,.08,0],[1,.09,0],[1,.10,0]),limb('Right','arm',[-.72,.70,-.14],[-.10,1,.06])),hands:wrists([10,4,0],[24,-6,0])}),
});
