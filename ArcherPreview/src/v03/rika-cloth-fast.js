// Toggle & counters for Item 2 Phase 1 (Rika dynamic cloth/straps/skirt/sheath-rest structural savings).
// Off: ?fast-rikacloth=0 (or ?fast=0).
import {fastSwitch} from '../fast-switch.js';

export const rikaClothStats={capeSkips:0,capeSteps:0,strapSkips:0,strapSteps:0,skirtSkips:0,skirtSteps:0,deadSkirtSkips:0};
let on=fastSwitch('rikacloth',value=>{on=value;},rikaClothStats);
export const rikaClothOn=()=>on;
