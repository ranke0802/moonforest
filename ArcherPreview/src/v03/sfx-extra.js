// 0.3's own sound effects (2026-11-29). The user approved these candidates on 2026-11-29 06:53
// (.cache/handoff/DECISIONS.md: level-up B, the forge's four strikes, four results and its fire,
// the horse's gallop start and ram). They ship with the 0.3 bundle (Vite hashes the files) and
// are added to the game's audio after the loading card closes (boot.js), so 0.1/0.2 and
// assets/audio.json stay as they are. Files: src/v03/audio/sfx (mp3 96 kbps mono; the forge's
// fire is a 22 kHz wav because an mp3 cannot loop without a gap).
// Quest completion keeps 'gold_pickup' until the lowered version of candidate A is approved.
// Each URL is written out whole: Vite bundles only literal new URL('…', import.meta.url) (Astra 0017:
// a joined string shipped as a path to nothing, 12 files missing from the release).
export const V03_SOUNDS=Object.freeze({
 v03_levelup:Object.freeze({url:new URL('./audio/sfx/levelup.mp3',import.meta.url).href,volume:.55,priority:3,cooldown:1.5}),
 v03_forge_hit_great:Object.freeze({url:new URL('./audio/sfx/forge-hit-great.mp3',import.meta.url).href,volume:.7,priority:3,cooldown:.1}),
 v03_forge_hit_good:Object.freeze({url:new URL('./audio/sfx/forge-hit-good.mp3',import.meta.url).href,volume:.65,priority:3,cooldown:.1}),
 v03_forge_hit_meh:Object.freeze({url:new URL('./audio/sfx/forge-hit-meh.mp3',import.meta.url).href,volume:.6,priority:3,cooldown:.1}),
 v03_forge_hit_fail:Object.freeze({url:new URL('./audio/sfx/forge-hit-fail.mp3',import.meta.url).href,volume:.6,priority:3,cooldown:.1}),
 v03_forge_result_great:Object.freeze({url:new URL('./audio/sfx/forge-result-great.mp3',import.meta.url).href,volume:.5,priority:3,cooldown:.5}),
 v03_forge_result_good:Object.freeze({url:new URL('./audio/sfx/forge-result-good.mp3',import.meta.url).href,volume:.5,priority:3,cooldown:.5}),
 v03_forge_result_meh:Object.freeze({url:new URL('./audio/sfx/forge-result-meh.mp3',import.meta.url).href,volume:.45,priority:3,cooldown:.5}),
 v03_forge_result_fail:Object.freeze({url:new URL('./audio/sfx/forge-result-fail.mp3',import.meta.url).href,volume:.45,priority:3,cooldown:.5}),
 v03_forge_ambience:Object.freeze({url:new URL('./audio/sfx/forge-ambience.wav',import.meta.url).href,volume:.22,priority:1}),
 v03_ride_gallop_start:Object.freeze({url:new URL('./audio/sfx/ride-gallop-start.mp3',import.meta.url).href,volume:.55,priority:2,cooldown:1}),
 // The wagon horse's scream under the wolf's bite in the opening (the riding horse's whinny, approved 2026-11-29).
 v03_horse_whinny:Object.freeze({url:new URL('./audio/horse/whinny.mp3',import.meta.url).href,volume:.8,priority:3,cooldown:1}),
 // The palisade's bell (0.4, chapter 2): made from sine partials by scripts, no recording and no generator. Once: all is well.
 v03_watch_bell:Object.freeze({url:new URL('./audio/sfx/watch-bell.mp3',import.meta.url).href,volume:.5,priority:3,cooldown:1}),
 v03_alarm_bell:Object.freeze({url:new URL('./audio/sfx/alarm-bell.mp3',import.meta.url).href,volume:.6,priority:3,cooldown:2}),
 v03_ride_ram_impact:Object.freeze({url:new URL('./audio/sfx/ride-ram-impact.mp3',import.meta.url).href,volume:.7,priority:3,cooldown:.15}),
});
