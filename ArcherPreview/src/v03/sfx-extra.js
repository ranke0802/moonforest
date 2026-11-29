// 0.3's own sound effects (2026-11-29). The user approved these candidates on 2026-11-29 06:53
// (.cache/handoff/DECISIONS.md: level-up B, the forge's four strikes, four results and its fire,
// the horse's gallop start and ram). They ship with the 0.3 bundle (Vite hashes the files) and
// are added to the game's audio after the loading card closes (boot.js), so 0.1/0.2 and
// assets/audio.json stay as they are. Files: src/v03/audio/sfx (mp3 96 kbps mono; the forge's
// fire is a 22 kHz wav because an mp3 cannot loop without a gap).
// Quest completion keeps 'gold_pickup' until the lowered version of candidate A is approved.
const at=name=>new URL('./audio/sfx/'+name,import.meta.url).href;
export const V03_SOUNDS=Object.freeze({
 v03_levelup:Object.freeze({url:at('levelup.mp3'),volume:.55,priority:3,cooldown:1.5}),
 v03_forge_hit_great:Object.freeze({url:at('forge-hit-great.mp3'),volume:.7,priority:3,cooldown:.1}),
 v03_forge_hit_good:Object.freeze({url:at('forge-hit-good.mp3'),volume:.65,priority:3,cooldown:.1}),
 v03_forge_hit_meh:Object.freeze({url:at('forge-hit-meh.mp3'),volume:.6,priority:3,cooldown:.1}),
 v03_forge_hit_fail:Object.freeze({url:at('forge-hit-fail.mp3'),volume:.6,priority:3,cooldown:.1}),
 v03_forge_result_great:Object.freeze({url:at('forge-result-great.mp3'),volume:.5,priority:3,cooldown:.5}),
 v03_forge_result_good:Object.freeze({url:at('forge-result-good.mp3'),volume:.5,priority:3,cooldown:.5}),
 v03_forge_result_meh:Object.freeze({url:at('forge-result-meh.mp3'),volume:.45,priority:3,cooldown:.5}),
 v03_forge_result_fail:Object.freeze({url:at('forge-result-fail.mp3'),volume:.45,priority:3,cooldown:.5}),
 v03_forge_ambience:Object.freeze({url:at('forge-ambience.wav'),volume:.22,priority:1}),
 v03_ride_gallop_start:Object.freeze({url:at('ride-gallop-start.mp3'),volume:.55,priority:2,cooldown:1}),
 v03_ride_ram_impact:Object.freeze({url:at('ride-ram-impact.mp3'),volume:.7,priority:3,cooldown:.15}),
});
