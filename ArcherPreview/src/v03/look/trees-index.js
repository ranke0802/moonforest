// What worker L2 puts on the land. index.js reads this list: [{name, maps?:['great-plains',…], create(ctx) → {update(dt),dispose(),cost()}, drop?}]
import {createAir,createTrees} from './trees-part.js';
import {aheadStock,dropStock} from './trees-keep.js';
const OUTDOORS=['great-plains','village','monster-forest'];
export default [{name:'trees',maps:OUTDOORS,create:createTrees,ahead:aheadStock,drop:dropStock},{name:'trees-motes',maps:OUTDOORS,create:createAir}];
