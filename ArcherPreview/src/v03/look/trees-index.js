// What worker L2 puts on the land. index.js reads this list: [{name, maps?:['great-plains',…], create(ctx) → {update(dt),dispose(),cost()}}]
import {createAir,createTrees} from './trees-part.js';
const OUTDOORS=['great-plains','village','monster-forest'];
export default [{name:'trees',maps:OUTDOORS,create:createTrees},{name:'trees-motes',maps:OUTDOORS,create:createAir}];
