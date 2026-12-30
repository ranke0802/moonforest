// The witch's cave this page has, for everybody who asks where something is in it: the new one (v03/cave-new/places.js), or with ?cave=old the one of November (witch-cave-layout.js).
// witch-cave-layout.js itself stays as it is, letter for letter: what was baked from it (collision, sight, camera, the witch's room) is checked against its very text.
import * as november from './witch-cave-layout.js';
import {laboratoryLegacySource as novemberLegacy} from './cave-laboratory-geometry.js';
import {CAVE_NEW,newer} from './v03/cave-new/switch.js';
import * as anew from './v03/cave-new/places.js';
import {placeAt} from './v03/cave-new/fields.js';
export const CAVE_ENTRY=newer(november.CAVE_ENTRY,anew.ENTRY);
export const CAVE_BOSS=newer(november.CAVE_BOSS,anew.BOSS);
export const CAVE_STORY_ZONES=newer(november.CAVE_STORY_ZONES,anew.ZONES);
export const CAVE_ROOMS=newer(november.CAVE_ROOMS,anew.MAP_ROOMS);
export const CAVE_ROUTES=newer(november.CAVE_ROUTES,anew.MAP_WAYS);
export const CAVE_WAYFINDING_LANTERNS=newer(november.CAVE_WAYFINDING_LANTERNS,Object.freeze([]));
export const CAVE_SEGMENTS=CAVE_NEW?CAVE_ROUTES.flatMap(points=>points.slice(1).map((b,i)=>({a:points[i],b}))):november.CAVE_SEGMENTS;
export const CAVE_STATIONS=newer(november.CAVE_STATIONS,Object.freeze([]));
export const CAVE_POOLS=newer(november.CAVE_POOLS,anew.POOLS);
export const CAVE_RAMPS=newer(november.CAVE_RAMPS,Object.freeze([]));
export const CAVE_WATERFALLS=newer(november.CAVE_WATERFALLS,anew.FALLS);
export const CAVE_PLACEMENTS=newer(november.CAVE_PLACEMENTS,anew.PLACEMENTS);
export const caveObstacles=newer(november.caveObstacles,anew.obstacles);
export const caveRoofHeight=newer(november.caveRoofHeight,(x,z)=>placeAt(x,z).roof);
export const caveSurface=newer(november.caveSurface,(x,z)=>{const p=placeAt(x,z);return {distance:p.floor,height:p.height};});
export const caveFlowRows=newer(november.caveFlowRows,p=>p.rows.map(row=>[...row]));
/** Rocks of the old laboratory that its one great model has taken the place of; the new cave has none of them. */
export const laboratoryLegacySource=newer(novemberLegacy,()=>false);
export {CAVE_RIM,CAVE_LOW_VAULTS,CAVE_SUPPLEMENT_IDS,CAVE_ASSET_IDS,CAVE_SPILLWAY_PROFILE,caveWaterWeight,caveSpillwayPoint} from './witch-cave-layout.js';
