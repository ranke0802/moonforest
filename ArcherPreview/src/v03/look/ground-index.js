// What worker L1 puts on the land. index.js reads this list: [{name, maps?:['great-plains',…], create(ctx) → {update(dt),dispose(),cost()}}]
import {aheadGround,createGround} from './ground-part.js';
import {siteMaps} from './ground-site.js';
export default [{name:'ground',maps:siteMaps,create:createGround,ahead:aheadGround}];
