import {fastSwitch} from '../fast-switch.js';

// Item 5 (Phase B, 2027-01-01): lossless draw-call & GPU state-change consolidation for 0.4.
// Controls:
//  - Program-coherent opaque sorting & non-fading exterior outline batching in draw-lane.js
//  - Merging Rika's battle-face head outline into her single one-ink draw while jaw is at rest
//  - Skipping zero-pixel occluded brooch/chain ink draws beyond close() range in fur-cape/ink.js
//  - Contiguous material-grouped background outline pass in village-outlines.js + solid-fade.js
// Off: ?fast-drawmerge=0 (or ?fast=0).
export const drawMergeCounts = {
  opaqueProgSorts: 0,
  clearInkSorts: 0,
  rikaHeadMerged: 0,
  capeInkSkipped: 0,
  villageBatches: 0,
  villageBindsSaved: 0,
};

let on = fastSwitch('drawmerge', value => { on = value; }, drawMergeCounts);
export const drawMergeOn = () => on;
export function setDrawMerge(value) { on = !!value; }
