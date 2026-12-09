import {EDITOR_CAVE_COLLISION_DATA as data} from '../editor-cave-collision-data.js';
import {computeRemainingCaveField} from './cave-debris-core.js';

export function remainingCaveField(input){
 return computeRemainingCaveField(input,data);
}
