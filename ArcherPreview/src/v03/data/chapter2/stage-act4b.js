// Where the told scenes of this act stand that used to be paintings (stage.js says what a set is).
export const ACT4B_SETS=Object.freeze({
 // The hall of the one on the throne (c2-table): a place of its own over the cave, all of it and its lens in party/plays/act4b-hall.js. She on her knees at the foot of the stairs, Vivian on one beside her, he who
 // lies under the cloth behind them. free: no wall of the cave is in the way of the lens. wait: where whoever is played stands meanwhile, down in the cave.
 hall:Object.freeze({at:{x:29,z:-26},y:150,free:true,yaw:0,out:0,side:1,play:'act4b-hall',cam:'wide',people:{e:[0,0,0],v:[-1.28,.10,4]},pose:{e:'kneelHall',v:'vassal'},look:{e:'sky',v:'down'},
  /* where the play has no say (it did not load): Vivian as she speaks */cams:{vassal:{eye:[-.50,1.62,.90],aim:[-1.10,.12,.80]}}}),
 // The hill road between the cherry trees, a straight piece of it: in the winter after, and the spring that comes of it (c2-road). Her steps, her pace, the lens and the thaw are the play's. The wagon of a
 // year later, 48 m down the road, and whoever sits by it are not there yet (hide, clear).
 hillRoad:Object.freeze({at:{x:-31,z:-.7},yaw:.9179,side:1,play:'act4b-road',cam:'walk',clear:70,hide:Object.freeze(['v03-story-wagon','v03-wagon-horse']),people:{e:[-.95,-5.6,0]},look:{e:'play'}}),
});
