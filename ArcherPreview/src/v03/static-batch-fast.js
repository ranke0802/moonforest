import {fastSwitch} from '../fast-switch.js';

// Structural Reform 4 (2027-01-02): Rika/cape CPU pipeline optimization & empty __root__
// static batch cleanup (?fast-staticbatch=0 or ?fast=0 to disable).
let on = fastSwitch('staticbatch', value => { on = value; });
export const staticBatchOn = () => on;
export function setStaticBatch(value) { on = !!value; }
export const staticBatchStats = {
  emptyRootsSkipped: 0,
  materialEpochSkips: 0,
  effectEpochSkips: 0,
};
