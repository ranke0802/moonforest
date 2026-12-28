// How fast the horse's feet carry it (2026-11-30, user: "the horse's legs do not match the ground
// it covers"). The ground speed of each travelling clip at playback rate 1, measured on
// wagon-horse-rig.glb: the hooves' backward speed while they are on the ground (the lowest 8% of
// each hoof's height over the cycle, sampled at 240 steps). Walk 29.5 model units/s (1.10 s cycle),
// gallop 250.6 units/s (0.60 s cycle); the model is 87 units tall and the game draws it 2.05 m
// tall (wagon-horse.js WAGON_HORSE.height). A clip played at speed/stride keeps the hooves still on
// the ground.
const MODEL_HEIGHT=87,UNITS_PER_SECOND=Object.freeze({Horse_Walk:29.5,Horse_Gallop:250.6});
export const HORSE_HEIGHT=2.05;
export const HORSE_STRIDE=Object.freeze(Object.fromEntries(Object.entries(UNITS_PER_SECOND).map(([clip,units])=>[clip,units*HORSE_HEIGHT/MODEL_HEIGHT])));
// Rates outside these look wrong in another way (a sprinting walk, a slow-motion gallop): there the
// feet slide a little instead.
const LIMITS=Object.freeze({Horse_Walk:[.35,2.4],Horse_Gallop:[.45,2.6]});
import {EASED,stepRate} from './step-rate.js';
// Above this a ridden horse gallops (a walk would need more than about 2.3x).
export const HORSE_WALK_MAX=1.6;
export function horseRate(clip,speed){
 const stride=HORSE_STRIDE[clip];if(!stride||!(speed>0))return 1;
 const [low,high]=LIMITS[clip];return Math.max(low,Math.min(high,clip==='Horse_Gallop'?stepRate(speed/stride,EASED.gallop):speed/stride));
}
