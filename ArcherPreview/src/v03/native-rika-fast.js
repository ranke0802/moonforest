import {fastSwitch} from '../fast-switch.js';

// Item 2 Stage 2 (2027-01-01): Native New Rika fast path (?fast-nativerika=0 to disable).
// Eliminates redundant hidden old 90-bone warrior work when New Rika's native moves.json clips
// (ease / walk) own 100% of her body pose with sword sheathed:
//  - skips 437-channel old-warrior bone writes while keeping animator clipTime/weights synced
//  - skips hidden old-warrior scabbard arm IK & old heroLife layers
//  - skips 60-bone puppet.copy, 60-bone readPose(from), 60-bone retarget.apply, 30-limb puppet.settle
//  - skips 60-bone puppet.give on native frames and 30 finger computeWorldMatrix calls always
// Instant 0-frame fallback to the full retarget path on combat, draw, sprint, dodge, jump,
// shield, riding, first-person, petting, party swap, or Chapter 2 cutscenes.
export const nativeRikaCounts = {
  animSkips: 0,
  scabbardIkSkips: 0,
  heroLifeSkips: 0,
  puppetCopySkips: 0,
  leadSkips: 0,
  retargetSkips: 0,
  giveNativeSkips: 0,
  giveFingerSkips: 0,
};
let on = fastSwitch('nativerika', value => { on = value; }, nativeRikaCounts);
export const nativeRikaOn = () => on;
export function setNativeRika(value) { on = !!value; }
export function resetNativeRikaCounts() {
  for (const k in nativeRikaCounts) nativeRikaCounts[k] = 0;
}
