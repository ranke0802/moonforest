// Where the told scenes of this act stand that used to be paintings (stage.js says what a set is).
export const ACT4B_SETS=Object.freeze({
 // The hall of the one on the throne (c2-table): a place of its own over the cave, all of it and its lens in party/plays/act4b-hall.js. She on her knees at the foot of the stairs, Vivian on one beside her, he who
 // lies under the cloth behind them. free: no wall of the cave is in the way of the lens. wait: where whoever is played stands meanwhile, down in the cave.
 hall:Object.freeze({at:{x:29,z:-26},y:150,free:true,yaw:0,out:0,side:1,play:'act4b-hall',cam:'wide',people:{e:[0,0,0],v:[-1.28,.10,4]},pose:{e:'kneelHall',v:'vassal'},look:{e:'sky',v:'down'},
  /* where the play has no say (it did not load): Vivian as she speaks */cams:{vassal:{eye:[-.50,1.62,.90],aim:[-1.10,.12,.80]}}}),
 // The hill road between the cherry trees, a straight piece of it: in the winter after, and the spring that comes of it (c2-road). Her steps, her pace, the lens and the thaw are the play's. The wagon of a
 // year later, 48 m down the road, and whoever sits by it are not there yet (hide, clear).
 hillRoad:Object.freeze({at:{x:-31,z:-.7},yaw:.9179,side:1,play:'act4b-road',cam:'walk',clear:70,back:true,hide:Object.freeze(['v03-story-wagon','v03-wagon-horse','v04-rika-wagon']),people:{e:[-.95,-5.6,0]},look:{e:'play'}}),
 // The nights by the stone, that winter (c2-sleepless, party/plays/act4b-vigil.js): the frame and the places are those of `lab` (stage-act4a.js): from the floor of the cave, `ahead` toward the way in; the stone's top 2.12 up.
 // He on it, she on her heels at his head, Vivian at his feet; lamp: between him and her, on the stone.
 vigil:Object.freeze({at:{x:29,z:-39.5},y:6,yaw:0,out:0,side:-1,needs:'cave-15-resurrection-altar',clear:30,play:'act4b-vigil',lamp:Object.freeze([.70,.36,30,2.125]),people:{j:[0,-.42,270,2.12],e:[1,-.36,270,2.12],v:[-1.76,-.02,90,2.12]},pose:{j:'lying',e:'atHead'},look:{e:'j',v:'e'},cam:'all',cams:{
  // From where the snow comes in: the stone in it, the lamp, the two of them small (the first picture, without a word).
  above:{eye:[2.8,6.6,9.0],aim:[-.05,-.10,1.75],fov:.56,drift:.03},
  all:{eye:[.62,3.95,3.22],aim:[-.12,-.14,2.62],fov:.58,drift:.02},eface:{eye:[-.30,.66,2.96],aim:[.90,-.32,2.90],fov:.46,drift:.02},vface:{eye:[-.42,1.12,3.46],aim:[-1.74,-.02,3.46],fov:.50,drift:.02},
  // Past his face to hers; her hands and her face, from over his breast.
  sleeps:{eye:[-.86,-1.32,2.60],aim:[.62,-.38,2.62],fov:.5,drift:.02},empty:{eye:[-.32,-.10,3.10],aim:[.84,-.35,2.81],fov:.58,drift:.02}}}),
 // Out of the dark Vivian has laid him beside her (c2-fall, party/plays/act4b-held.js); the rest of the scene goes on here. The place and the frame of `altarFall` (stage.js). Rika is not in the first two pictures.
 laidBeside:Object.freeze({at:{x:29,z:-34.2},needs:'cave-15-resurrection-altar',floor:true,yaw:Math.PI,side:-1,play:'act4b-held',people:{e:[0,1.02,180],j:[.92,1.22,180,0],v:[2.02,.98,-92],r:[0,-30,0]},pose:{e:'takesHis',j:'handOpen'},look:{e:'j',v:'e'},cam:'brought',cams:{
  brought:{eye:[-2.45,-1.20,1.42],aim:[.86,.98,.58],fov:.50,drift:.02},held:{eye:[.40,-.42,1.36],aim:[.46,1.12,.08],fov:.50,drift:0},
  device:{eye:[-2.6,-.9,1.7],aim:[-8.7,4.4,1.55],drift:.03},rikaLow:{eye:[-4.0,.2,1.3],aim:[.5,.5,.5],drift:.02},
  // Her glance at the one who has got up again, what is left of the pillar behind her (the last line; until 2026-12-30 only Rika was in it).
  vface:{eye:[-3.20,.92,1.55],aim:[-4.42,1.86,1.36],fov:.50,drift:.02}}}),
 // The bed in the inner room, for the last time (c2-hand, party/plays/act4b-hand.js): she on her knees at his left, his left hand between both of hers, as at the gate (stage-act3.js farewell). lamp: at his head.
 // shots: [right, ahead, up], from and to: both; his hand in hers; over (her face above him); his.
 bedside:Object.freeze({at:{x:29,z:-39.52},y:8.12,needs:'cave-15-resurrection-altar',yaw:Math.PI,side:1,play:'act4b-hand',lamp:Object.freeze([-.78,.62,200,.005]),people:{j:[0,.45,90],e:[0,-.31,0]},pose:{e:'holdsHand',j:'heldAsleep'},look:{e:'j'},cam:'both',shots:Object.freeze({
  both:{eye:[[-1.02,1.86,.98],[-.92,1.70,.92]],aim:[[-.06,.06,.40],[-.06,.06,.40]],fov:.54,seconds:8},fingers:{eye:[[.58,.72,.66],[.50,.64,.60]],aim:[[.04,.17,.34],[.04,.17,.34]],fov:.34,seconds:6},
  over:{eye:[[-.74,.50,.80],[-.66,.44,.76]],aim:[[-.04,-.02,.62],[-.05,.00,.60]],fov:.48,seconds:4},his:{eye:[[.10,.56,1.00],[.02,.54,.86]],aim:[[-.38,.44,.18],[-.38,.44,.18]],fov:.42,seconds:7}})}),
});
