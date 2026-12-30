// The ground of the witch's cave this page has: the new one's (v03/cave-new), or with ?cave=old November's (witch-cave-terrain.js, untouched, see cave-layout.js).
import * as november from './witch-cave-terrain.js';
import {newer} from './v03/cave-new/switch.js';
import {createNewCaveTerrain,caveGroundHeight} from './v03/cave-new/terrain.js';
import {floorClearance} from './v03/cave-new/walls.js';
export const createWitchCaveTerrain=newer(november.createWitchCaveTerrain,createNewCaveTerrain);
export const witchCaveHeight=newer(november.witchCaveHeight,caveGroundHeight);
/** Metres from the middle of a body to where the floor ends. */
export const caveClearance=newer(november.caveClearance,floorClearance);
