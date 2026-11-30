// Sword wave (검기, 2026-11-30 user request): a skill-tree passive learned with skill points like
// Starfall. Once learned, every normal swing from the first sends a crescent of light along the
// strike heading at its contact moment. Pure data (no Babylon): read by the skill menu, the effect
// (sword-wave.js) and the tests.
//
// Balance: the wave never hits a foe the same swing already cut in melee, so a foe in front of the
// warrior takes the melee blow only; the wave is for the foes behind it and beyond the blade. Its
// damage is a part of the blow that fired it (that swing's window damage with the sword's attack).
export const SWORD_WAVE_MAX=5;
// range: metres flown past the blade tip; damage: part of the firing blow; hits: foes one wave can cut.
export const SWORD_WAVE_LEVELS=Object.freeze([
 null,
 Object.freeze({range:6,damage:.40,hits:2}),
 Object.freeze({range:7,damage:.45,hits:3}),
 Object.freeze({range:8,damage:.50,hits:4}),
 Object.freeze({range:9,damage:.55,hits:5}),
 Object.freeze({range:10,damage:.60,hits:6}),
]);
export function swordWaveLevel(level){
 const n=Math.trunc(Number(level));
 return Number.isFinite(n)?Math.max(0,Math.min(SWORD_WAVE_MAX,n)):0;
}
export function swordWaveStats(level){return SWORD_WAVE_LEVELS[swordWaveLevel(level)];}
// Values for the skill page text (t('char.skillText.swordWave',...)): the next rank is shown before
// the first point is spent, like the other passives.
export function swordWaveText(rank){
 const stats=SWORD_WAVE_LEVELS[Math.max(1,swordWaveLevel(rank))];
 return {range:stats.range,damage:Math.round(stats.damage*100),hits:stats.hits};
}
export const waveDamage=(blow,level)=>{
 const stats=swordWaveStats(level);
 return stats&&blow>0?Math.max(1,Math.round(blow*stats.damage)):0;
};

// The swings of the V2 light combo, read from the authored clips (tests/v03-sword-wave-motion.test.js
// measures them again from warrior-v3): `at` is the clip time the blade tip crosses the strike line
// (a cut) or reaches its furthest point (the thrust); `roll` is the angle of the sweep across that
// line, in radians, from the warrior's left toward up, so the crescent lies the way the blade moved.
// Right_Hand_Sword_Slash rises from right to left (about 24 deg); Thrust_Slash's thrust goes straight
// out (a narrow upright crescent) and its follow-cut rises from left to right (about -20 deg).
const deg=Math.PI/180;
export const WAVE_SWINGS=Object.freeze({
 slash:Object.freeze([Object.freeze({window:'cut',at:.60,roll:24*deg,thrust:false})]),
 attack:Object.freeze([
  Object.freeze({window:'thrust',at:.90,roll:90*deg,thrust:true}),
  Object.freeze({window:'follow-cut',at:1.56,roll:-20*deg,thrust:false}),
 ]),
});
// Flight: speed (m/s), the crescent's half span (m) for a cut and a thrust, the height it settles to
// above the ground, and the soonest a wave may start ahead of the feet.
export const WAVE_FLIGHT=Object.freeze({speed:18,span:1.0,thrustSpan:.55,cruise:.9,settle:.08,startMin:.8,startMax:2.8,burst:.14});
export const SWORD_WAVE_CAPACITY=6;
