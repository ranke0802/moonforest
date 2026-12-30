// Poses that one told scene of chapter 2 needs and no other (user 2026-12-30: the paintings between the scenes go, the models tell it). One file an act; the common ones are in party-poses.js.
import {ACT12_POSES} from './act12.js';
import {ACT3_POSES} from './act3.js';
import {ACT4A_POSES} from './act4a.js';
import {ACT4B_POSES} from './act4b.js';
export const SCENE_POSES=Object.freeze({...ACT12_POSES,...ACT3_POSES,...ACT4A_POSES,...ACT4B_POSES});
