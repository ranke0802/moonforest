// MoonForest 0.4 — Mourning Elena 2P signature SFX slot map.
// Uses approved open-license audio.json cues as temporary placeholders until
// custom ElevenLabs assets are reviewed via HTML comparison and swapped in 1:1.
export const ELENA_2P_SFX = Object.freeze({
  turnGather: Object.freeze([
    Object.freeze({ key: 'portal_depart', rate: 0.78, volume: 0.62 }),
  ]),
  turnPulse: Object.freeze([
    Object.freeze({ key: 'boss_warning', rate: 0.74, volume: 0.44 }),
  ]),
  turnReveal: Object.freeze([
    Object.freeze({ key: 'boss_appear', rate: 0.86, volume: 0.78 }),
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

export function playElenaSfx(playSound, slot, { position = null, volumeScale = 1 } = {}) {
  if (typeof playSound !== 'function') return false;
  const layers = ELENA_2P_SFX[slot];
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
