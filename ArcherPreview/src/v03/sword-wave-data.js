import {JUDGMENT_STRIKE} from '../player-strike-timings.js';
import {TAP_BEATS,TAP_CUTS} from '../longsword-review/tap-cuts.js';
// Skill menu and combat share these ranks and the ordinary Judgment hit timings.
//
// Balance: the wave never hits a foe the same swing already cut in melee, so a foe in front of the
// warrior takes the melee blow only; the wave is for the foes behind it and beyond the blade. Its
// damage is a part of the blow that fired it (that swing's window damage with the sword's attack).
export const SWORD_WAVE_MAX=5;
// range: metres flown past the blade tip; damage: part of the firing blow; hits: foes one wave can cut.
export const SWORD_WAVE_LEVELS=Object.freeze([
 null,
 Object.freeze({range:6,damage:.6,hits:2,width:1}),
 Object.freeze({range:7,damage:.7,hits:3,width:1.15}),
 Object.freeze({range:8,damage:.8,hits:4,width:1.30}),
 Object.freeze({range:9,damage:.9,hits:5,width:1.45}),
 Object.freeze({range:10,damage:1,hits:6,width:1.60}),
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
 return {range:stats.range,damage:Math.round(stats.damage*100),hits:stats.hits,width:Math.round(stats.width*100)};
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
 // The blade descends once. Its three hits are separated in game time, even while a
 // contact has frozen the animation clock. Each wave uses only its share of damage.
 judgment:Object.freeze(JUDGMENT_STRIKE.burst.map((_,i)=>Object.freeze({
  window:JUDGMENT_STRIKE.id,at:JUDGMENT_STRIKE.from,roll:[-16,4,19][i]*deg,
  burstIndex:i,delay:i*JUDGMENT_STRIKE.interval,
 }))),
});
// 0.4: the same taps as cuts of the longsword (result.cut). As many waves with the same damage as ever, each as its hit bites, all along the one way the blade goes (the first of the second tap as narrow as
// the thrust it stands for).
export const WAVE_CUTS=Object.freeze(TAP_CUTS.map(cut=>Object.freeze(TAP_BEATS[cut.tap].strikes.map((s,i)=>Object.freeze({window:s.id,at:(TAP_BEATS[cut.tap].land+i*.045)*(cut.tap==='slash'?1.5:3),roll:cut.wave*deg,thrust:cut.tap==='attack'&&i===0})))));
export const wavesOf=result=>result?.cut?WAVE_CUTS[result.cut.index]:WAVE_SWINGS[result?.state];
// Flight: speed (m/s), the crescent's half span (m) for a cut and a thrust, the height it settles to
// above the ground, and the soonest a wave may start ahead of the feet.
export const WAVE_FLIGHT=Object.freeze({speed:18,span:1.0,thrustSpan:.55,cruise:.9,settle:.08,startMin:.8,startMax:2.8,burst:.14});
export const SWORD_WAVE_CAPACITY=6;
