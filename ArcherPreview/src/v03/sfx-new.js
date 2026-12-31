// The recordings made with ElevenLabs on 30 and 31 December 2026 (audio/eleven; mp3 96 kbps mono, what goes round without a pause as said there),
// and the cues each one is heard in. Which of them play: sfx-source.js. The game's audio asks for this file with the first touch, before it fetches
// a single effect (game-audio.js recordings), so it is no part of what a first visit waits for.
// Each URL is written out whole: the bundler sees only a literal new URL('…', import.meta.url). A file under 4 KB would be put into the program
// text itself: none is that small.
import {SFX_SOURCE} from './sfx-source.js';
const one=Object.freeze;
// sound: {cue: recording}. A recording takes the place of the cue's old file and keeps the cue's volume (the files are as loud as the old ones);
// with a volume of its own it is a cue that had no file.
export const NEW_SOUNDS=one({
 forge_hit_meh:{v03_forge_hit_meh:{url:new URL('./audio/eleven/forge-hit-meh.mp3',import.meta.url).href}},
 forge_hit_fail:{v03_forge_hit_fail:{url:new URL('./audio/eleven/forge-hit-fail.mp3',import.meta.url).href}},
 forge_result_meh:{v03_forge_result_meh:{url:new URL('./audio/eleven/forge-result-meh.mp3',import.meta.url).href}},
 forge_result_fail:{v03_forge_result_fail:{url:new URL('./audio/eleven/forge-result-fail.mp3',import.meta.url).href}},
 forge_ambience:{v03_forge_ambience:{url:new URL('./audio/eleven/forge-ambience.wav',import.meta.url).href}},
 ride_gallop_start:{v03_ride_gallop_start:{url:new URL('./audio/eleven/ride-gallop-start.mp3',import.meta.url).href}},
 ride_ram_impact:{v03_ride_ram_impact:{url:new URL('./audio/eleven/ride-ram-impact.mp3',import.meta.url).href}},
 // The horse's own sounds are read by riding-audio.js; the gallop has the old one's loop points.
 horse_gallop:{horse_gallop:{url:new URL('./audio/eleven/horse-gallop.mp3',import.meta.url).href}},
 // Over the dull blow of a guard (cue 'block'): iron on wood. Below a parry.
 shield_block:{shield_block:{url:new URL('./audio/eleven/shield-block.mp3',import.meta.url).href,volume:.65,priority:3,cooldown:.08}},
 // Rika's guard is beaten aside (party-rival.js), over the parry of that same blow.
 guard_break:{guard_break:{url:new URL('./audio/eleven/guard-break.mp3',import.meta.url).href,volume:.85,priority:3,cooldown:.3}},
 // A companion's or a villager's blade: soft, under the player's own.
 sword_hit:{sword_hit_flesh:{url:new URL('./audio/eleven/sword-hit.mp3',import.meta.url).href,volume:1,priority:1,cooldown:.05}},
 // A great weight on stone: the end of Elena's fight, a door of the cave.
 boss_slam:{boss_slam:{url:new URL('./audio/eleven/boss-slam.mp3',import.meta.url).href,volume:.9,priority:3,cooldown:.3}},
});
// ?sfx=old, ?sfx=new: every sound at once, to compare. Anything else: the table's word.
export function wordOf(sound,search=globalThis.location?.search??''){const all=/[?&]sfx=(old|new)\b/.exec(search)?.[1];return all??SFX_SOURCE[sound]??'old';}
// What the game's audio wants: {cue: recording} of the sounds that play their new one.
export function recordings(search){return Object.assign({},...Object.entries(NEW_SOUNDS).map(([sound,cues])=>wordOf(sound,search)==='new'?cues:null));}
