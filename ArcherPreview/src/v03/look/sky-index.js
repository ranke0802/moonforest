// What worker L3 puts on the land: the beams of the sun. Light, air, shade, colour, blur and the governor are not parts of one map but of the look itself (index.js).
import {createBeams} from './sky-beams.js';
import {createCaveBeams} from './sky-cave-beams.js';
export default [{name:'sky-beams',maps:['great-plains','village','monster-forest'],create:createBeams},{name:'sky-cave-beams',maps:['witch-cave'],create:createCaveBeams}];
