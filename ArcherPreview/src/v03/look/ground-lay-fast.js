// Toggle & counters for Item 4 (ground-part #5 lay() frustum hysteresis + redundant upload skip).
// Off: ?fast-groundlay=0 (or ?fast=0).
import {fastSwitch} from '../../fast-switch.js';

export const groundLayStats={
 grassSkips:0,
 grassRuns:0,
 bloomSkips:0,
 bloomRuns:0,
 stoneSkips:0,
 stoneRuns:0,
 texSkips:0,
 texUploads:0,
 stoneBufSkips:0,
};

let on=fastSwitch('groundlay',value=>{on=value;},groundLayStats);
export const groundLayOn=()=>on;
