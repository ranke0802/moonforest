import {fastSwitch} from '../fast-switch.js';

// Item 6 (2027-01-01): Single-world cleanup for 0.4's new look (?fast-singleworld=0 to disable).
// Stops old hidden scenery (landUnder & backdropReplaced) and hidden old-warrior auras from
// consuming scene meshes, TreeOcclusion BVHs, shadow-caster slots, VillageOutlines budget,
// ActiveMeshBoard work, and dead aura shell clones while keeping ?look=0, runtime look toggling,
// rock shadows, jump surfaces, sword strikes, Chain of Light hooks, and destruction intact.
let on = fastSwitch('singleworld', value => { on = value; });
export const singleWorldOn = () => on;
export function setSingleWorld(value) { on = !!value; }
export const singleWorldCounts = {
  backdropMeshSkipped: 0,
  occlusionSkipped: 0,
  outlinesSkipped: 0,
  shadowsSkipped: 0,
  boardLayerZero: 0,
  auraDeferred: 0,
  auraRebound: 0,
};
export function resetSingleWorldCounts() {
  for (const k in singleWorldCounts) singleWorldCounts[k] = 0;
}
