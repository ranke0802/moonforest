// Where the forge bench makes sound (2026-11-27). Event names are fixed; each maps to
// a cue the game already plays, or to null until a candidate sound is approved. To
// connect an approved sound, add its cue to assets/audio.json and change one line here.
export const FORGE_SOUNDS=Object.freeze({
 // 2026-11-29: the approved candidates (v03/sfx-extra.js). The fire loops while the bench is up.
 'forge:ambience':Object.freeze(['v03_forge_ambience',{loop:true}]),
 'forge:ambience:end':Object.freeze(['v03_forge_ambience',{stopLoop:true}]),
 'forge:strike:perfect':Object.freeze(['v03_forge_hit_great',{volume:1}]),
 'forge:strike:success':Object.freeze(['v03_forge_hit_good',{volume:1}]),
 'forge:strike:near':Object.freeze(['v03_forge_hit_meh',{volume:1}]),
 'forge:strike:failed':Object.freeze(['v03_forge_hit_fail',{volume:1}]),
 'forge:result:perfect':Object.freeze(['v03_forge_result_great',{volume:1}]),
 'forge:result:success':Object.freeze(['v03_forge_result_good',{volume:1}]),
 'forge:result:near':Object.freeze(['v03_forge_result_meh',{volume:1}]),
 'forge:result:failed':Object.freeze(['v03_forge_result_fail',{volume:1}]),
});
// play(cue, options): the game's sound hook. Returns the cue played, or null.
export function forgeSound(play,event){
 const cue=FORGE_SOUNDS[event];
 if(!cue||typeof play!=='function')return null;
 try{play(cue[0],cue[1]);}catch{return null;}
 return cue[0];
}
