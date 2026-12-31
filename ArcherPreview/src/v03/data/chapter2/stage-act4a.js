// Where the told scenes of this act stand that used to be paintings (stage.js says what a set is).
// The heart of the cave, from its floor (y 6): right and ahead are the world's x and z from the middle of the stone, so `ahead` is toward the way in. The stone: 4 m by 1.6, its top 2.12 up;
// two rings of steps round it. Both lie with their heads to the right as one comes in, Joachim behind, Halian before him. Vivian stands at their feet, on the stone; she kneels at their heads.
// floor: the lens looks where it is told to, also below a standing man's chin (witch-cave-camera.js lowSubject; without it every low aim was lifted by half a metre and what lies there stood behind the words).
const STONE=Object.freeze({at:{x:29,z:-39.5},y:6,floor:true,yaw:0,out:0,side:-1,needs:'cave-15-resurrection-altar',clear:30,play:'act4a-cave'}),BESIDE=Object.freeze({j:[0,-.42,270,2.12],h:[0,.42,270,2.12],v:[-1.76,-.02,90,2.12]});
const CAVE_CAMS=Object.freeze({
 // From the way in: the stone and who lies on it, she before it, small. Nearer: the four of them.
 far:{eye:[1.55,8.9,3.45],aim:[.10,.6,1.18],drift:.03},/* from over the two, so that the one behind is seen as well (2026-12-30) */over:{eye:[.10,3.95,3.80],aim:[-.36,-.12,2.56],drift:.02},
 // The black pillar right of the stone (suppressor.js), Vivian before it.
 pillar:{eye:[2.9,6.3,1.62],aim:[8.1,1.3,1.42],drift:.02},
 vface:{eye:[7.0,4.35,1.45],aim:[6.75,2.75,1.35],drift:.02},
 // Her face over his; the same over Halian's, with her hand.
 sleeps:{eye:[-.86,-1.32,2.90],aim:[.62,-.38,2.60],fov:.5,drift:.02},brow:{eye:[-.45,1.85,3.00],aim:[.56,.34,2.50],fov:.54,drift:.02},
 // On the floor before the stone.
 wolf:{eye:[1.05,7.75,.98],aim:[.42,4.70,.62],drift:.02},risen:{eye:[-1.5,18.6,1.95],aim:[.34,6.2,1.16],fov:.42,drift:.02}});
export const ACT4A_SETS=Object.freeze({
 // c2-lab: the first days with the stone. things: the prayer book and the cup on its edge; figures: whom the play brings, and where [right, ahead, turn, size].
 lab:Object.freeze({...STONE,people:{...BESIDE,e:[.55,4.15,184]},pose:{j:'lying',h:'lying'},look:{e:'j',v:'e'},things:Object.freeze({up:2.125,book:[1.28,.56],turn:-.45,cup:[1.05,.66]}),brow:Object.freeze({back:.240,up:.156,side:.046}),beast:Object.freeze({back:.14,up:.13}),
  figures:Object.freeze({wolf:[-.35,5.25,118],risen:[[-2.25,10.9,174],[-3.35,12.9,168],[-.10,11.7,187],[2.05,10.3,184]]}),cams:{...CAVE_CAMS,
   things:{eye:[2.10,1.72,2.60],aim:[.98,.26,2.22],fov:.5,drift:.03}}}),
 // c2-halian: the living one.
 raised:Object.freeze({...STONE,people:{...BESIDE,e:[1.04,.38,270,2.12]},pose:{j:'lying',h:'lying',e:'atHead'},look:{e:'v',v:'h'},brow:Object.freeze({back:.225,up:.120,side:.046}),figures:Object.freeze({ghoul:[-1.42,5.5,8,.79]}),cams:{...CAVE_CAMS,
   gone:{eye:[-.70,9.10,1.45],aim:[.10,4.50,1.14],fov:.60,drift:.02},/* from before him: she who has called him stands beside him, not behind */hip:{eye:[-1.75,7.40,1.18],aim:[-1.12,5.55,1.02],fov:.58,drift:.02},
   // Vivian on the stone, looking down; the two of them on the floor, after it.
   v:{eye:[-.34,1.12,3.40],aim:[-1.76,-.02,3.52],drift:.02},vface:{eye:[1.10,4.85,1.46],aim:[2.45,4.35,1.42],drift:.02},eface:{eye:[.22,5.35,1.32],aim:[.62,3.95,1.30],drift:.02}}}),
 // c2-door (party/plays/act4a-door.js): the inn's guest wing, its door shut, her room over it. The frame: right and left as one looks at the house, metres from its wall, metres over the ground.
 // Nobody is in any of these pictures but, at the end, a hand of hers. needs: the house itself is there before the picture is; wait: whoever is played stands across the lane.
 door:Object.freeze({at:{x:-6.85,z:11.45},y:.12,yaw:Math.PI/2,side:-1,needs:'house-02-tall-home',wait:[3.4,9.5,180],people:{},clear:40,hide:['v03-pet-adventurer-dog','v03-pet-scarf-cat','v03-pet-courier-bird','v03-pet-map-mouse'],play:'act4a-door',cams:{
  front:{eye:[2.9,8.6,1.62],aim:[.35,0,2.62],drift:.02},place:{eye:[2.45,3.20,1.28],aim:[.62,.10,.70],drift:.03},
  floor:{eye:[.50,-2.00,3.74],aim:[-.01,-1.335,3.05],fov:.56,drift:.04},page:{eye:[-.36,-1.56,4.02],aim:[-.045,-1.875,3.845],fov:.34,drift:.03}}}),
 // c2-woods (party/plays/act4a-woods.js). She lies where she was left; Vivian comes from her left: first a voice and a light over the leaves, then the hem of a coat and a hand, and she goes down
 // on one knee. high, high2: seen from right above, her face the right way up and over the words, her length away into the leaves. stands: where the two are once she is on her feet.
 bargain:Object.freeze({at:{x:-1.6,z:-35.6},yaw:204*Math.PI/180,side:1,people:{e:[0,0,152],/* she is there from the first line on, behind the lens: her model is waited for */v:[-3.4,-13,20]},pose:{e:'lyingWake'},look:{e:'v',v:'e'},clear:30,play:'act4a-woods',stands:Object.freeze({e:[-.17,.17,-57],v:[-.94,.67,123]}),cams:{
  high:{eye:[.10,-1.05,4.3],aim:[.10,-.42,0],drift:.02},high2:{eye:[-.10,-.32,1.95],aim:[-.10,.06,.1],drift:.02},
  // Her face and her folded hands, from right above.
  pray:{eye:[-.09,.04,1.50],aim:[-.10,.17,.15],fov:.5,drift:.02},
  // Her face on the leaves, which turns into the lens as she hears the voice (from where it comes; the head turns about its own length, to her left and up); then the same from farther off, past the
  // coat and the hanging hand of somebody who has come.
  voice:{eye:[-.84,-.30,.80],aim:[-.21,.245,.10],fov:.38,drift:.02},hem:{eye:[-2.04,-.50,.62],aim:[-.48,.0,.42],drift:.02},
  // Vivian, as Elena sees her; and Elena, as she sees her.
  vface:{eye:[.28,-.22,.84],aim:[-.92,.66,1.00],drift:.02},eface:{eye:[-.96,.74,.88],aim:[-.02,.08,.62],drift:.02},
  // Over her shoulder to the one who asks; and the two of them from the side, small under the trees.
  over:{eye:[1.18,.02,1.10],aim:[-.60,.34,.78],drift:.02},far:{eye:[1.30,3.70,.95],aim:[-.42,.34,.50],drift:.02},
  hands:{eye:[.34,1.52,1.00],aim:[-.42,.36,.72],drift:.02},stand:{eye:[1.15,2.55,1.35],aim:[-.50,.40,.98],drift:.02}}}),
});
