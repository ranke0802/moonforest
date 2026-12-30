// Where the told scenes of this act stand that used to be paintings (stage.js says what a set is).
import {APOTHECARY,SMITHY} from '../../village-works.js';
const deg=v=>v*Math.PI/180;
export const ACT3_SETS=Object.freeze({
 // The smithy on the day of the walk (E29, c2-day-smith: a talk that is told on the stage, story.js), in the smithy's own frame: [to its left as one looks out of it, out of its open front], metres. He stands before his anvil while he
 // talks to them; then he has turned to it and works (plays/act3-forge.js), and what Joachim says is not for him. iron: where the glowing bar lies on the anvil and how high its face is. No foot near [-.5, 2.3]: a hammer leans there.
 forge:Object.freeze({at:{x:SMITHY.x,z:SMITHY.z},yaw:SMITHY.yaw,out:SMITHY.yaw,side:-1,needs:'smithy',clear:9,play:'act3-forge',iron:Object.freeze([-.62,1.745,1.046,0]),people:{s:[-1.10,2.85,61],j:[1.10,3.95,-116],e:[2.33,4.16,-110]},look:{s:'j',j:'s',e:'s'},cams:{
  wide:{eye:[.35,9.10,1.95],aim:[.50,3.00,1.08],fov:.60,drift:.03},s:{eye:[.42,4.35,1.50],aim:[-1.06,2.88,1.32],fov:.56,drift:.02},/* from over the anvil: the two of them as he sees them */us:{eye:[-.40,1.70,1.68],aim:[1.52,4.02,1.30],fov:.60,drift:.02},
  work:{eye:[.95,3.36,1.60],aim:[-.88,2.20,1.20],fov:.80,drift:.02},e:{eye:[1.12,4.72,1.44],aim:[2.30,4.17,1.28],fov:.56,drift:.02},/* him, and behind his shoulder the one who is not to hear it */j:{eye:[2.46,4.24,1.64],aim:[1.02,3.94,1.46],fov:.56,drift:.02},
  both:{eye:[2.10,7.00,1.58],aim:[1.35,3.90,1.16],fov:.64,drift:.03}}}),
 // The evening before the full moon (c2-water), where she could not get the water right half a year ago (stage.js kettle: the same place, the pot over its fire beside her). evening: from the yard, the lamp of the stall and
 // the sky over its roof. pair: the two of them near.
 potEve:Object.freeze({at:{x:-4.92,z:-2.36},yaw:APOTHECARY.yaw,side:1,play:'act3-eve',people:{e:[-.52,0,46],n:[.50,.05,-66]},look:{e:'n',n:'e'},cams:{
  evening:{eye:[-.75,4.7,1.12],aim:[-.02,0,1.62],moon:[187,21],drift:.03},pair:{eye:[-.02,2.60,1.62],aim:[.02,0,1.18],drift:.03},/* her face as she says for whom she waits: the lens of `kettle` */e:{eye:[.06,1.22,1.50],aim:[-.58,-.05,1.32],drift:.02}}}),
 // The last evening (c2-promise): outside the gate, the road down to the plains, the cherries beside it bare. gateway: the two of them before the road, the gate behind the lens (until 2026-12-30 from inside the gatehouse, its
 // timber over a third of the picture). boughs: with a long lens, over their shoulders into the bare trees. hands: from behind, at the height of the two hands between them (plays/act3-hands.js).
 road:Object.freeze({at:{x:-.3,z:61.2},clear:12,yaw:deg(0),out:deg(0),side:1,/* where his sword is while the lens is at their hands: behind it, by the gate */sword:[-1.3,-8.6,90],play:'act3-hands',people:{e:[.33,0,0],j:[-.33,0,0]},pose:{e:'besideHim',j:'besideHer'},look:{e:'out',j:'out'},cams:{
  gateway:{eye:[.15,-4.3,1.55],aim:[.0,2,1.35],drift:.02},boughs:{eye:[-.15,-6.6,.95],aim:[.05,12,3.55],fov:.36,drift:.01},hands:{eye:[.02,-.92,.86],aim:[.02,.10,.80],drift:.02},
  e:{eye:[-.30,1.42,1.52],aim:[.29,0,1.40],drift:.02},j:{eye:[.34,1.46,1.62],aim:[-.29,0,1.56],drift:.02},palms:{eye:[.05,1.05,.96],aim:[.02,-1,.70],drift:.03},
  // Both faces, from the road; and hers as she looks down it, he whole beside her (from `e` his head was cut off by the edge).
  both:{eye:[.16,2.20,1.52],aim:[.02,0,1.40],drift:.02},her:{eye:[.98,1.42,1.50],aim:[.10,0,1.42],drift:.02}}}),
 // He asks, and looks out at the road again; two steps behind him, at his right shoulder, Halian (c2-dart, plays/act3-dart.js). behind: from before Joachim, past his face at the edge to the one he trusts his back
 // to. j: his face, and behind his shoulder that one. struck: nearer, as it strikes: his face, his hand on its way to his neck, and the pipe behind him going down again.
 dart:Object.freeze({at:{x:-.3,z:61},yaw:deg(0),out:deg(-14),side:1,play:'act3-dart',people:{j:[0,1.4,0],h:[-.45,-.45,14]},pose:{h:'pipeLow'},look:{j:'out',h:'j'},cams:{
  behind:{eye:[-.81,2.93,1.53],aim:[-.03,.03,1.47],fov:.42,drift:.01},j:{eye:[-.42,2.74,1.60],aim:[-.12,1.40,1.47],drift:.02},struck:{eye:[-.32,3.02,1.52],aim:[-.10,1.40,1.42],fov:.52,drift:.03}}}),
 // She runs to him (c2-reach, plays/act3-reach.js): he on his knees where he fell (fallen), turned to the village; hand: close behind his hand; apart: from the side, both of them and what lies between.
 reach:Object.freeze({at:{x:.6,z:59.2},yaw:deg(0),out:deg(0),side:1,clear:40,play:'act3-reach',sword:[.62,.95,-64],people:{j:[0,.5,180],e:[-.26,-9,0]},pose:{j:'reachesBack',e:'runsReaching'},look:{j:'e',e:'j'},cams:{
  hand:{eye:[-.80,3.0,.50],aim:[-.02,-1.94,1.11],drift:0},apart:{eye:[-5.6,-.9,.92],aim:[0,-1.05,.70],drift:.02}}}),
 // The same place a while later, as `fallen` has them: she over him, seen from the road, the open gate behind her (c2-reach, plays/act3-torches.js).
 torches:Object.freeze({at:{x:.6,z:59.2},yaw:deg(0),side:1,clear:40,play:'act3-torches',sword:[.62,.95,-64],people:{j:[0,.5,90],e:[-.12,-.28,0]},pose:{e:'kneelLow',j:'lying'},look:{e:'j'},cams:{
  coming:{eye:[-1.15,5.0,.62],aim:[-.62,-1.2,.76],fov:.50,drift:.02}}}),
 // Farewell, where he fell (c2-farewell, plays/act3-farewell.js), line by line another place, none of them that of the beats before and after it (fallen: near, over). his: his face, from over his own breast. eface: her
 // face, over him, from the front and a little under her eyes (stage-lens.js: the rule for a face that is near). needle: his neck, and up to her eyes with what she has drawn from it. cheek: his face from her side, her hand on it. lets: his hand, and hers. above: the two of them in her light.
 farewell:Object.freeze({at:{x:.6,z:59.2},yaw:deg(0),side:1,clear:40,play:'act3-farewell',sword:[.62,.95,-64],people:{j:[0,.5,90],e:[-.12,-.28,0]},pose:{e:'kneelLow',j:'lyingSees'},look:{e:'j'},cams:{
  his:{eye:[.16,.52,1.15],aim:[-.40,.48,.18],fov:.46,drift:.02},eface:{eye:[-.44,1.14,.52],aim:[-.13,.06,.66],fov:.52,drift:.02},needle:{eye:[-.98,.78,.36],aim:[-.24,.62,.19],drift:0},
  cheek:{eye:[.02,.86,.74],aim:[-.36,.45,.19],fov:.44,drift:.02},lets:{eye:[1.16,.16,.36],aim:[.10,.20,.17],fov:.44,drift:.01},/* from his head's side, both of them whole: from behind her, her head lay over a quarter of his face */above:{eye:[-1.05,-.36,2.50],aim:[.10,.16,.14],fov:.74,drift:.02}}}),
});
