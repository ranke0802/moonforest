// MoonForest 0.4 — Mourning Elena 2P signature SFX slot map.
// Uses approved open-license audio.json cues as temporary placeholders until
// custom ElevenLabs assets are reviewed via HTML comparison and swapped in 1:1.
export const ELENA_2P_SFX = Object.freeze({
  // The turn (elena-turn-cut.js). On the game's own sounds until the generated set below is approved.
  turnHeart: Object.freeze([
    Object.freeze({ key: 'v04_heartbeat', rate: 0.9, volume: 0.85 }),
  ]),
  turnHeave: Object.freeze([
    Object.freeze({ key: 'grab_caught', rate: 0.46, volume: 0.5 }),
    Object.freeze({ key: 'land', rate: 0.4, volume: 0.34 }),
  ]),
  turnTear: Object.freeze([
    Object.freeze({ key: 'slash_heavy', rate: 0.46, volume: 0.4 }),
    Object.freeze({ key: 'v04_dark_bolt', rate: 0.6, volume: 0.4 }),
  ]),
  turnSlap: Object.freeze([
    Object.freeze({ key: 'land', rate: 0.72, volume: 0.62 }),
    Object.freeze({ key: 'foot_cave_1', rate: 0.6, volume: 0.6 }),
  ]),
  turnBone: Object.freeze([
    Object.freeze({ key: 'foot_cave_2', rate: 0.5, volume: 0.6 }),
    Object.freeze({ key: 'grab_caught', rate: 0.4, volume: 0.26 }),
  ]),
  turnRise: Object.freeze([
    Object.freeze({ key: 'portal_depart', rate: 0.5, volume: 0.5 }),
  ]),
  turnPrayer: Object.freeze([
    Object.freeze({ key: 'boss_appear', rate: 0.6, volume: 0.55 }),
    Object.freeze({ key: 'v04_heal_prayer', rate: 0.6, volume: 0.4 }),
  ]),
  domainOpen: Object.freeze([
    Object.freeze({ key: 'portal_arrive', rate: 0.74, volume: 0.82 }),
    Object.freeze({ key: 'land', rate: 0.58, volume: 0.52 }),
  ]),
  rayWarn: Object.freeze([
    Object.freeze({ key: 'boss_warning', rate: 1.18, volume: 0.48 }),
  ]),
  rayFire: Object.freeze([
    Object.freeze({ key: 'slash_heavy', rate: 1.32, volume: 0.42 }),
  ]),
  handsCast: Object.freeze([
    Object.freeze({ key: 'grab_caught', rate: 0.78, volume: 0.52 }),
  ]),
  // 0.4 rites (elena-rites.js), on the game's own sounds until the generated set is approved.
  pillar: Object.freeze([
    Object.freeze({ key: 'land', rate: 0.62, volume: 0.46 }),
    Object.freeze({ key: 'slash_heavy', rate: 0.72, volume: 0.24 }),
  ]),
  shards: Object.freeze([
    Object.freeze({ key: 'slash', rate: 1.42, volume: 0.36 }),
  ]),
  drain: Object.freeze([
    Object.freeze({ key: 'portal_depart', rate: 0.62, volume: 0.5 }),
  ]),
  swords: Object.freeze([
    Object.freeze({ key: 'boss_warning', rate: 0.62, volume: 0.5 }),
  ]),
  thrust: Object.freeze([
    Object.freeze({ key: 'slash_heavy', rate: 1.12, volume: 0.42 }),
  ]),
  wail: Object.freeze([
    Object.freeze({ key: 'boss_warning', rate: 0.56, volume: 0.56 }),
    Object.freeze({ key: 'land', rate: 0.5, volume: 0.36 }),
  ]),
  postureBreak: Object.freeze([
    Object.freeze({ key: 'parry', rate: 0.90, volume: 0.86 }),
    Object.freeze({ key: 'critical', rate: 0.92, volume: 0.68 }),
  ]),
  domainCrack: Object.freeze([
    Object.freeze({ key: 'charge_ready', rate: 0.72, volume: 0.62 }),
    Object.freeze({ key: 'parry', rate: 1.38, volume: 0.45 }),
  ]),
  domainShatter: Object.freeze([
    Object.freeze({ key: 'portal_depart', rate: 0.64, volume: 0.82 }),
    Object.freeze({ key: 'land', rate: 0.55, volume: 0.75 }),
  ]),
});

// The turn's own sounds (ElevenLabs, 2026-12-24). Not connected until the user has heard them (CLAUDE.md): with this constant
// false nothing here is registered, downloaded or played. true: boot.js adds TURN_SOUNDS to the game's audio with the rest of
// 0.4's sounds, and the turn's slots play TURN_SFX in place of the ones above.
export const ELENA_TURN_SOUNDS_ON = false;
export const TURN_SOUNDS = Object.freeze({
  v04_turn_heave: Object.freeze({ url: new URL('./audio/sfx/turn-heave.mp3', import.meta.url).href, volume: 0.6, priority: 3, cooldown: 0.2 }),
  v04_turn_tear: Object.freeze({ url: new URL('./audio/sfx/turn-tear.mp3', import.meta.url).href, volume: 0.6, priority: 3, cooldown: 0.12 }),
  v04_turn_slap: Object.freeze({ url: new URL('./audio/sfx/turn-slap.mp3', import.meta.url).href, volume: 0.7, priority: 3, cooldown: 0.1 }),
  v04_turn_bone: Object.freeze({ url: new URL('./audio/sfx/turn-bone.mp3', import.meta.url).href, volume: 0.6, priority: 3, cooldown: 1 }),
  v04_turn_rise: Object.freeze({ url: new URL('./audio/sfx/turn-rise.mp3', import.meta.url).href, volume: 0.6, priority: 3, cooldown: 1 }),
  v04_turn_choir: Object.freeze({ url: new URL('./audio/sfx/turn-choir.mp3', import.meta.url).href, volume: 0.6, priority: 3, cooldown: 1 }),
});
export const TURN_SFX = Object.freeze({
  turnHeave: Object.freeze([Object.freeze({ key: 'v04_turn_heave', rate: 0.86, volume: 0.62 })]),
  turnTear: Object.freeze([Object.freeze({ key: 'v04_turn_tear', rate: 0.92, volume: 0.7 })]),
  turnSlap: Object.freeze([Object.freeze({ key: 'v04_turn_slap', rate: 0.9, volume: 0.85 })]),
  turnBone: Object.freeze([Object.freeze({ key: 'v04_turn_bone', rate: 0.88, volume: 0.6 })]),
  turnRise: Object.freeze([Object.freeze({ key: 'v04_turn_rise', rate: 0.92, volume: 0.7 })]),
  turnPrayer: Object.freeze([Object.freeze({ key: 'v04_turn_choir', rate: 0.94, volume: 0.6 })]),
});

export function playElenaSfx(playSound, slot, { position = null, volumeScale = 1 } = {}) {
  if (typeof playSound !== 'function') return false;
  const layers = (ELENA_TURN_SOUNDS_ON ? TURN_SFX[slot] : null) ?? ELENA_2P_SFX[slot];
  if (!layers?.length) return false;
  const scale = Number.isFinite(volumeScale) && volumeScale > 0 ? volumeScale : 1;
  let played = false;
  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    const opts = { volume: layer.volume * scale, rate: layer.rate };
    if (position) opts.position = position;
    try {
      playSound(layer.key, opts);
      played = true;
    } catch { /* audio is optional */ }
  }
  return played;
}
