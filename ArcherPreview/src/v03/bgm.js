// 0.4's own map and battle music. Eight tracks the user made with ElevenLabs Music (paid plan) replace the manifest's
// music for the maps, combat and the two Elena phases; bosses other than Elena use the combat track. The prologue, the
// title, its download screen and the resume screen have a screen score (screenScore()): the prologue its own track, the
// others Prayer of the Fallen Saint (the saint's theme).
// 2026-12-22: the choice between this set and the earlier one ("이전 음악") is gone from 0.4. A choice saved before is
// not read any more, so everyone hears this set; its key (moonforest:bgm-set:v1) is left as it is, because the 0.3 page
// on the same address still offers the option and reads it.
//
// Files (src/v03/audio/bgm, 32 kHz stereo mp3, LAME V1 about 190 kbps; the game's AudioContext runs at 32 kHz): each is one
// loop cut on the track's own beat grid from the 30 s source, tail cross-faded into head, with 0.25 s of the same material
// before and after, and plays between loop[0] and loop[1] (audio-beds.js). 40.4 MB of wav became 4.1 MB.
// The prologue (60 s, 11.5 MB of wav → 1.45 MB, the same encoding) plays its first 8 s once (intro) and then
// repeats the 52 s after them; its tail is cross-faded into the bar before the loop start, so the wrap lands on the downbeat.
// They ship with the 0.3 bundle (literal new URL, as sfx-extra.js) and are fetched only when first played;
// assets/audio.json (shared with 0.1/0.2) is untouched. Volumes match the old tracks' loudness in the game.
//
// Lifetime: the definitions are frozen module constants; decoded buffers live in AudioBeds' cache (two per channel,
// 48 MiB), the same as the manifest's music.
export const V03_MUSIC=Object.freeze({
 v03_plains:Object.freeze({url:new URL('./audio/bgm/plains.mp3',import.meta.url).href,volume:0.184,loop:Object.freeze([0.25,27.678563]),decodedBytes:7160832,sampleRate:32000,channels:2}), // Dusk on the Plain (2026-12-02 18:07, replaces Fields Beyond the Ridge), four 6.86 s phrases = 27.43 s loop, 640008 bytes
 v03_village:Object.freeze({url:new URL('./audio/bgm/village.mp3',import.meta.url).href,volume:0.184,loop:Object.freeze([0.25,30.25]),decodedBytes:7824384,sampleRate:32000,channels:2}), // Lanterns Beyond the Gate, 30.00 s loop, 725976 bytes
 v03_forest:Object.freeze({url:new URL('./audio/bgm/forest.mp3',import.meta.url).href,volume:0.188,loop:Object.freeze([0.25,21.583813]),decodedBytes:5603328,sampleRate:32000,channels:2}), // Forest of Unease, 21.33 s loop, 461448 bytes
 v03_cave:Object.freeze({url:new URL('./audio/bgm/cave.mp3',import.meta.url).href,volume:0.288,loop:Object.freeze([0.25,21.08]),decodedBytes:5474304,sampleRate:32000,channels:2}), // Cave Of The Fallen Saint, 20.83 s loop, 506448 bytes
 v03_combat:Object.freeze({url:new URL('./audio/bgm/combat.mp3',import.meta.url).href,volume:0.343,loop:Object.freeze([0.25,25.964]),decodedBytes:6727680,sampleRate:32000,channels:2}), // Iron Oath March, 25.71 s loop, 649368 bytes
 v03_elena_saint:Object.freeze({url:new URL('./audio/bgm/elena-saint.mp3',import.meta.url).href,volume:0.316,loop:Object.freeze([0.25,25.36575]),decodedBytes:6571008,sampleRate:32000,channels:2}), // Prayer of the Fallen Saint, 25.12 s loop, 605160 bytes
 v03_elena_mourning:Object.freeze({url:new URL('./audio/bgm/elena-mourning.mp3',import.meta.url).href,volume:0.347,loop:Object.freeze([0.25,24.2495]),decodedBytes:6285312,sampleRate:32000,channels:2}), // Lament of the Fallen Saint, 24.00 s loop, 576648 bytes
 v03_prologue:Object.freeze({url:new URL('./audio/bgm/prologue.mp3',import.meta.url).href,volume:0.234,loop:Object.freeze([8,60]),intro:true,decodedBytes:15446016,sampleRate:32000,channels:2}), // Cathedral of Sleep, 8 s intro + 52 s loop
});
// The game's music key (or place) → the track that plays instead. Bosses other than Elena use the combat track.
export const V03_SCORE_MAP=Object.freeze({plains:'v03_plains',village:'v03_village',forest:'v03_forest',cave:'v03_cave',combat:'v03_combat',boss:'v03_combat',elena_saint:'v03_elena_saint',elena_mourning:'v03_elena_mourning'});
// Screens with a score of their own; every other screen plays the map's music.
export const V03_SCREEN_SCORE=Object.freeze({boot:'v03_elena_saint',title:'v03_elena_saint',resume:'v03_elena_saint',opening:'v03_prologue'});
export const screenScore=screen=>V03_SCREEN_SCORE[screen]??null;
// api: the game's audio (addMusic, setScoreMap). Registers the tracks and puts them in the manifest music's place.
export function setupBgm(api){
 try{api?.addMusic?.(V03_MUSIC);api?.setScoreMap?.(V03_SCORE_MAP);}catch{/* music is optional */}
}
