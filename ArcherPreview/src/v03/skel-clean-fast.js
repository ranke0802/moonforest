import {fastSwitch} from '../fast-switch.js';

// Speed Deploy #1 (2027-01-02): Eliminate dead skeletons & unbounded animatable leaks (?fast-skelclean=0 to disable).
//  1. Detach hidden legacy warrior skeletons (90b + 135b = 225 dead bones) from scene.skeletons while New Rika is worn.
//  2. Strip unused DEF-Cloth.* animation targets (~2,025 dead animatables) from legacy warrior clips once New Rika is active.
//  3. Cap monster retainBindings inactive zero-weight clips (prevents +174 x 16 = +2,784 bear animatable leak in long play).
//  4. Detach out-of-render-range / hidden monster skeletons from scene.skeletons and prune their inactive animatables,
//     re-attaching instantaneously on visibility/reveal/summon.
export const skelCleanStats = {
  detachedHeroSkels: 0,
  detachedFoeSkels: 0,
  strippedTargets: 0,
  evictedRetained: 0,
};

let on = fastSwitch('skelclean', value => { on = value; }, skelCleanStats);
export const skelCleanOn = () => on;
export function setSkelClean(value) { on = !!value; }
