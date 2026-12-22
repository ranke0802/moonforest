// 0.3 combat HP scaling: every 0.3 monster and boss has this many times its base HP. 0.2, NPCs and the
// doppelganger are untouched. The one place to change it: field and boss foes (boss-encounter.js), tuned
// story foes (story.js) and defense waves (defense-waves.js) all read it.
// 2026-12-22 (user): 3 -> 2.
export const V03_MONSTER_HP_MULTIPLIER=2;
