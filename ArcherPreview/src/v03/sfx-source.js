// WHICH RECORDING A SOUND PLAYS, one word each (0.4, 31 December 2026). 'new': made with ElevenLabs on 30 and 31 December (sfx-new.js has the
// files, audio/eleven). 'old': the one it had before. Both files stay in the game; only the one that plays is ever fetched.
// To turn a sound back, change its word. In the address, for a comparison: ?sfx=old or ?sfx=new for all of them.
export const SFX_SOURCE=Object.freeze({
 // The author heard these himself and chose (31 December, 1:29). Of level up, the great and the good blow, the great and the good result he
 // kept the old ones, so they have no line here.
 forge_hit_meh:'new',
 forge_hit_fail:'new',
 forge_result_meh:'new',
 forge_result_fail:'new',
 forge_ambience:'new',
 ride_gallop_start:'new',
 ride_ram_impact:'new',
 horse_gallop:'new',
 // Cues the game has long asked for and had no file for: 'old' is silence.
 shield_block:'new',
 guard_break:'new',
 sword_hit:'new',
 boss_slam:'new',
});
