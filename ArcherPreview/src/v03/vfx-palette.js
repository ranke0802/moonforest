// MoonForest 0.4 Unified Stylized VFX Palette — Approved Style A (Calligraphic Ink & Painterly Action)
// Shared across Group 1 (sword trail, hit marks, Starfall, sword wave, enemy cues & telegraphs)
// and prepared as the canonical source of truth for Group 2 (Elena / Boss magic) & Group 3 (movement / rewards).
// Rules: Hue-Shifted 3-stop luminous ramps (warm ivory core -> world midtone -> rich deep pigment),
// zero neon clashing, zero thick black magic-marker outlines, TONE_PULSE = 0.

export const VFX_PALETTE = Object.freeze({
  // Luminous incandescent cores (never flat pure-white clipping without warmth)
  coreWarm: Object.freeze([1.00, 0.98, 0.91]),
  coreCool: Object.freeze([0.96, 0.99, 1.00]),

  // Player Sword / Steel / Combo Tiers (Style A Calligraphic)
  slashMid: Object.freeze([0.62, 0.82, 0.96]),
  slashDeep: Object.freeze([0.12, 0.24, 0.54]),
  attackMid: Object.freeze([0.32, 0.72, 1.00]),
  attackDeep: Object.freeze([0.12, 0.24, 0.54]),
  judgmentMid: Object.freeze([1.00, 0.72, 0.22]),
  judgmentDeep: Object.freeze([0.68, 0.20, 0.06]),
  emberMid: Object.freeze([1.00, 0.42, 0.12]),
  emberDeep: Object.freeze([0.56, 0.10, 0.06]),

  // Defense / Parry / Starfall / Wave
  guardMid: Object.freeze([0.46, 0.84, 1.00]),
  guardDeep: Object.freeze([0.14, 0.24, 0.60]),
  parryMid: Object.freeze([1.00, 0.78, 0.26]),
  parryDeep: Object.freeze([0.54, 0.14, 0.06]),
  starfallMid: Object.freeze([1.00, 0.64, 0.18]),
  starfallDeep: Object.freeze([0.66, 0.14, 0.04]),
  sumiInk: Object.freeze([0.08, 0.10, 0.16]),

  // Enemy Cues & Harmonized Ground Telegraph (warm crimson-vermilion, cohesive border slightly deeper than fill)
  foeWarnMid: Object.freeze([0.98, 0.48, 0.16]),
  foeDangerMid: Object.freeze([0.96, 0.22, 0.15]),
  foeDeep: Object.freeze([0.42, 0.05, 0.06]),
  telegraphFill: Object.freeze([0.82, 0.28, 0.18]),
  telegraphRim: Object.freeze([0.60, 0.16, 0.11]),
  telegraphLock: Object.freeze([1.00, 0.92, 0.72]),

  // Group 2 Boss Themes (unified Style A ink-wash grammar — used by Boss/Skill review lab & future Stage 2 port)
  bossAlphaWolfMid: Object.freeze([0.86, 0.32, 0.16]),
  bossAlphaWolfDeep: Object.freeze([0.22, 0.06, 0.06]),
  bossBearMid: Object.freeze([0.84, 0.56, 0.24]),
  bossBearDeep: Object.freeze([0.26, 0.16, 0.09]),
  bossHobgoblinMid: Object.freeze([0.94, 0.36, 0.12]),
  bossHobgoblinDeep: Object.freeze([0.28, 0.08, 0.05]),
  bossGhoulMid: Object.freeze([0.42, 0.72, 0.44]),
  bossGhoulDeep: Object.freeze([0.10, 0.20, 0.14]),
  bossElenaMid: Object.freeze([0.58, 0.28, 0.78]),
  bossElenaDeep: Object.freeze([0.14, 0.05, 0.22]),
  bossElenaGold: Object.freeze([0.96, 0.76, 0.34]),

  // Group 3 Movement / Riding / Rewards
  dustPlains: Object.freeze([0.68, 0.60, 0.44]),
  dustCave: Object.freeze([0.34, 0.36, 0.44]),
  rewardGoldMid: Object.freeze([1.00, 0.78, 0.28]),
  rewardGoldDeep: Object.freeze([0.56, 0.24, 0.06]),
});

// Shared GLSL Hue-Shifted 3-stop luminous ramp (strictly WebGL1 + WebGL2 ES 3.00 safe, zero reserved words)
export const VFX_GLSL_HUE_RAMP = `
vec3 vfxHueRamp(float t, vec3 deepC, vec3 midC, vec3 coreC) {
  float a = smoothstep(0.0, 0.52, t);
  float b = smoothstep(0.46, 0.94, t);
  return mix(mix(deepC, midC, a), coreC, b);
}
`;
