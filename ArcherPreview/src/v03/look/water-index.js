// What worker L4 puts on the land. index.js reads this list: [{name, maps?:['great-plains',…], create(ctx) → {update(dt),dispose(),cost()}}]
import {createWater} from './water-part.js';
import {createCaveWater} from './water-cave.js';
import {createTraces} from './trace-part.js';
export default [{name:'water',maps:['great-plains','village','monster-forest'],create:createWater},{name:'water-cave',maps:['witch-cave'],create:createCaveWater},
 // who treads where (footprints): after the water, which tells how deep one stands
 {name:'traces',maps:['great-plains','village','monster-forest'],create:createTraces}];
