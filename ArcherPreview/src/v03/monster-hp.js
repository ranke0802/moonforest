// 0.3 combat HP scaling: every 0.3 monster and boss has this many times its base HP. 0.2, NPCs and the
// doppelganger are untouched. The one place to change it: field and boss foes (boss-encounter.js), tuned
// story foes (story.js) and defense waves (defense-waves.js) all read it.
// 2026-12-22 (user): 3 -> 2.
export const V03_MONSTER_HP_MULTIPLIER=2;
// Chapter 1's own goblins (user 2026-12-26: 830 was too long a fight): the warrior 830 -> 500, the archer 784 -> 472, as shares of
// their base (chapter-enemy-brain.js). Only the forest's camps (chapter-wildlife.js) and Jeffrey's waves (defense-waves.js wavePlan)
// take them. Chapter 2's raids are balanced on the base itself (data/chapter2.js raid hp) and stay as they are.
export const CHAPTER_ONE_HP=Object.freeze({'goblin-warrior':250/415,'goblin-archer':236/392});
