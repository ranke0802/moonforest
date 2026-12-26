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
 // The palisade's bells (0.4, chapter 2). One stroke, all is well: made from sine partials by scripts. The alarm: approved 2026-12-23.
 v03_watch_bell:Object.freeze({url:new URL('./audio/sfx/watch-bell.mp3',import.meta.url).href,volume:.5,priority:3,cooldown:1}),
 v03_alarm_bell:Object.freeze({url:new URL('./audio/sfx/alarm-bell.mp3',import.meta.url).href,volume:.5,priority:3,cooldown:2}),
 // The doors of the village's north gate (0.4, village-gate.js; ElevenLabs, 2026-12-24, variant A, not yet heard by the user): the creak while they
 // move, the blow when they meet, and their opening after the fight.
 v04_gate_creak:Object.freeze({url:new URL('./audio/sfx/gate-creak.mp3',import.meta.url).href,volume:.42,priority:3,cooldown:.6}),
 v04_gate_slam:Object.freeze({url:new URL('./audio/sfx/gate-slam.mp3',import.meta.url).href,volume:.55,priority:3,cooldown:.4}),
 v04_gate_open:Object.freeze({url:new URL('./audio/sfx/gate-open.mp3',import.meta.url).href,volume:.45,priority:3,cooldown:.6}),
 // 0.4 (approved 2026-12-23, "어두운 분위기 효과음 묶음"): Elena's light and what it turns into, the longsword, the warning of a coming blow,
 // and four moments of chapter 2. Loudness is set against the cue each one took the place of.
 // cooldown under .07 s: the rays of the gathered light (party/party-volley.js) are these too, close upon one another.
 v04_light_bolt:Object.freeze({url:new URL('./audio/sfx/light-bolt.mp3',import.meta.url).href,volume:0.32,priority:2,cooldown:0.05}),
 v04_light_burst:Object.freeze({url:new URL('./audio/sfx/light-burst.mp3',import.meta.url).href,volume:0.34,priority:2,cooldown:0.08}),
 v04_light_gather:Object.freeze({url:new URL('./audio/sfx/light-gather.mp3',import.meta.url).href,volume:0.26,priority:2,cooldown:0.4}),
 v04_light_lance:Object.freeze({url:new URL('./audio/sfx/light-lance.mp3',import.meta.url).href,volume:0.42,priority:3,cooldown:0.2}),
 v04_dark_bolt:Object.freeze({url:new URL('./audio/sfx/dark-bolt.mp3',import.meta.url).href,volume:0.34,priority:2,cooldown:0.05}),
 v04_heal_prayer:Object.freeze({url:new URL('./audio/sfx/heal-prayer.mp3',import.meta.url).href,volume:0.3,priority:3,cooldown:0.5}),
 v04_party_swap:Object.freeze({url:new URL('./audio/sfx/party-swap.mp3',import.meta.url).href,volume:0.4,priority:2,cooldown:0.2}),
 v04_sword_swing:Object.freeze({url:new URL('./audio/sfx/longsword-swing.mp3',import.meta.url).href,volume:0.56,priority:2,cooldown:0.055}),
 v04_sword_heavy:Object.freeze({url:new URL('./audio/sfx/longsword-heavy.mp3',import.meta.url).href,volume:0.68,priority:2,cooldown:0.055}),
 v04_sword_parry:Object.freeze({url:new URL('./audio/sfx/sword-parry.mp3',import.meta.url).href,volume:0.32,priority:3,cooldown:0.08}),
 v04_line_warning:Object.freeze({url:new URL('./audio/sfx/line-warning.mp3',import.meta.url).href,volume:0.6,priority:2,cooldown:0.055}),
 v04_poison_dart:Object.freeze({url:new URL('./audio/sfx/poison-dart.mp3',import.meta.url).href,volume:0.5,priority:3,cooldown:0.5}),
 v04_emblem_shatter:Object.freeze({url:new URL('./audio/sfx/emblem-shatter.mp3',import.meta.url).href,volume:0.6,priority:3,cooldown:1}),
 v04_dark_bargain:Object.freeze({url:new URL('./audio/sfx/dark-bargain.mp3',import.meta.url).href,volume:0.4,priority:3,cooldown:1}),
 v04_heartbeat:Object.freeze({url:new URL('./audio/sfx/heartbeat.mp3',import.meta.url).href,volume:0.55,priority:3,cooldown:1}),
 // Elena's turn (approved 2026-12-24, elena-turn-cut.js): the flesh, the skin that tears, a hand on the stone, her back, the choir. Made with ElevenLabs.
 v04_turn_heave:Object.freeze({url:new URL('./audio/sfx/turn-heave.mp3',import.meta.url).href,volume:0.7,priority:3,cooldown:0.2}),
 v04_turn_tear:Object.freeze({url:new URL('./audio/sfx/turn-tear.mp3',import.meta.url).href,volume:0.7,priority:3,cooldown:0.12}),
 v04_turn_slap:Object.freeze({url:new URL('./audio/sfx/turn-slap.mp3',import.meta.url).href,volume:0.8,priority:3,cooldown:0.1}),
 v04_turn_bone:Object.freeze({url:new URL('./audio/sfx/turn-bone.mp3',import.meta.url).href,volume:0.7,priority:3,cooldown:1}),
 v04_turn_rise:Object.freeze({url:new URL('./audio/sfx/turn-rise.mp3',import.meta.url).href,volume:0.7,priority:3,cooldown:1}),
 v04_turn_choir:Object.freeze({url:new URL('./audio/sfx/turn-choir.mp3',import.meta.url).href,volume:0.7,priority:3,cooldown:1}),
 v03_ride_ram_impact:Object.freeze({url:new URL('./audio/sfx/ride-ram-impact.mp3',import.meta.url).href,volume:.7,priority:3,cooldown:.15}),
});
