// What worker L4 puts on the land. index.js reads this list: [{name, maps?:['great-plains',…], create(ctx) → {update(dt),dispose(),cost()}}]
import {createWater} from './water-part.js';
import {createCaveWater} from './water-cave.js';
export default [{name:'water',maps:['great-plains','village','monster-forest'],create:createWater},{name:'water-cave',maps:['witch-cave'],create:createCaveWater}];
