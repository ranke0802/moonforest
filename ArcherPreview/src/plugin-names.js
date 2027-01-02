// A program's text is the same on every visit (2026-12-30).
//
// Babylon 9.31 writes into the text of every material's program which of the material's changes was added last, by a number, and gives those numbers in the order in which the first of each kind is made (materialPluginManager.js,
// "#define MATERIALPLUGIN_n"). Who is first depends on which file arrives first. So the same program had another text on another visit: the browser's own store of built programs did not know it again, nor did the lists (program-lists.js), and
// it was built anew, 40 to 60 ms each on a phone.
//
// Here every kind has its number before anything is made. A kind that is not on the list gets the next free number, as the engine does it (tests/v04-plugin-names.test.js wants all of the game's own on it).
// New kinds go to the END: a number that moves costs every visitor one building of what wears it. ?fast-names=0 (or ?fast=0): the engine's own way.
import {MaterialPluginManager} from '@babylonjs/core/Materials/materialPluginManager.js';
import {fastOn} from './fast-switch.js';

export const PLUGIN_NAMES=Object.freeze([
 // the engine's
 'DetailMapConfiguration','PBRClearCoatConfiguration','PBRIridescenceConfiguration','PBRAnisotropicConfiguration','PBRBRDFConfiguration','PBRSheenConfiguration','PBRSubSurfaceConfiguration',
 // the game's
 'MoonforestTreeCoverage','MoonforestNpcToonBands','MoonforestPaintedModelShade','MoonforestElenaPaint','MoonforestCaveFogShade','MoonforestPlayerDetail','MoonforestCavePaintLightShade','MoonforestCharacterSurfaceStyle',
 'MoonforestAuthoredCharacterInk','MoonforestOutskirtsGroundColorInput','MoonforestCaveSurfaceShade','MoonforestFarTreeLight','MoonforestEquipmentPalette','MoonforestVillageGroundDetail','MoonforestVillageToonShade',
 'MoonforestVillageGroundShade','MoonforestHorseCoat','MoonforestInkShadowPaint','MoonforestCaveFloorPaint','MoonforestArmOver','LookWaterPaint','LookWaterShine','MoonforestWetFigure','MoonforestLookGround','MoonforestRikaStockings','MoonforestRikaShirtClean',
]);
/** Gives each name its number, unless it has one. No number is ever given twice. */
export function namePlugins(manager=MaterialPluginManager,names=PLUGIN_NAMES){
 const known=manager._MaterialPluginClassToMainDefine;if(!known||!Number.isInteger(manager._MaterialPluginCounter))return 0;
 let n=0;for(const name of names)if(!known[name]){known[name]='MATERIALPLUGIN_'+ ++manager._MaterialPluginCounter;n++;}
 return n;
}
if(fastOn('names'))namePlugins();
