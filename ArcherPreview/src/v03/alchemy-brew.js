// Herbalist cauldron alchemy: deduction recipes + stirring mini-game (2026-12-10).
// Pure deterministic logic so UI and Node unit tests share exact recipe matching,
// Mastermind-style essence clues, and stirring heat/progress simulation.

export const ALCHEMY_MIN_SLOTS = 2;
export const ALCHEMY_MAX_SLOTS = 3;

export const ALCHEMY_INGREDIENTS = Object.freeze({
 'moon-herb': Object.freeze({ essence: 'herb', color: '#7de3b0' }),
 'boar-meat': Object.freeze({ essence: 'vital', color: '#e6a868' }),
 'bear-meat': Object.freeze({ essence: 'vital', color: '#d87d56' }),
 'wolf-bone': Object.freeze({ essence: 'beast', color: '#d6d0c0' }),
 'wolf-fang': Object.freeze({ essence: 'beast', color: '#c4b89d' }),
 'boar-tusk': Object.freeze({ essence: 'beast', color: '#c8b08a' }),
 'rune-shard': Object.freeze({ essence: 'arcane', color: '#7cc2ff' }),
 'grave-dust': Object.freeze({ essence: 'shadow', color: '#a58cc7' }),
 'tainted-fang': Object.freeze({ essence: 'shadow', color: '#d96876' }),
});

export const ALCHEMY_INGREDIENT_IDS = Object.freeze(Object.keys(ALCHEMY_INGREDIENTS));

export const ALCHEMY_RECIPES = Object.freeze([
 Object.freeze({
  id: 'potion',
  output: 'potion',
  starter: true,
  gold: 2,
  inputs: Object.freeze(['moon-herb', 'moon-herb']),
  color: '#5ed69c',
  glow: '#b4ffda',
  hintKey: 'alchemy.hint.potion',
 }),
 Object.freeze({
  id: 'stamina-tonic',
  output: 'stamina-tonic',
  starter: true,
  gold: 4,
  inputs: Object.freeze(['moon-herb', 'boar-meat']),
  color: '#e6ae58',
  glow: '#ffe0a3',
  hintKey: 'alchemy.hint.staminaTonic',
 }),
 Object.freeze({
  id: 'bear-bile',
  output: 'bear-bile',
  starter: false,
  gold: 6,
  inputs: Object.freeze(['moon-herb', 'bear-meat', 'wolf-bone']),
  color: '#46c7b4',
  glow: '#9cf5e7',
  hintKey: 'alchemy.hint.bearBile',
 }),
 Object.freeze({
  id: 'moon-elixir',
  output: 'moon-elixir',
  starter: false,
  gold: 8,
  inputs: Object.freeze(['moon-herb', 'rune-shard', 'boar-meat']),
  color: '#f2cf68',
  glow: '#fff2ba',
  hintKey: 'alchemy.hint.moonElixir',
 }),
 Object.freeze({
  id: 'crimson-tonic',
  output: 'crimson-tonic',
  starter: false,
  gold: 7,
  inputs: Object.freeze(['moon-herb', 'tainted-fang', 'grave-dust']),
  color: '#d95868',
  glow: '#ffadb8',
  hintKey: 'alchemy.hint.crimsonTonic',
 }),
]);

export const DEFAULT_DISCOVERED_ALCHEMY = Object.freeze(
 ALCHEMY_RECIPES.filter(r => r.starter).map(r => r.id),
);

export const ALCHEMY_RECIPE_BY_ID = Object.freeze(
 Object.fromEntries(ALCHEMY_RECIPES.map(r => [r.id, r])),
);

export const STIR_RULES = Object.freeze({
 minHeat: 0.36,
 maxHeat: 0.78,
 durationSec: 8.5,
 fillRate: 0.34,
 coolRate: 0.24,
 overheatDrain: 0.04,
 tapImpulse: 0.17,
 angleToHeat: 0.115,
 maxAngleHeatPerStep: 0.28,
 perfectSweetRatio: 0.72,
});

export function countIngredients(list) {
 const counts = {};
 for (const id of list ?? []) {
  if (typeof id !== 'string' || !ALCHEMY_INGREDIENTS[id]) continue;
  counts[id] = (counts[id] ?? 0) + 1;
 }
 return counts;
}

export function normalizeDiscoveredAlchemy(list) {
 const set = new Set(DEFAULT_DISCOVERED_ALCHEMY);
 if (Array.isArray(list)) {
  for (const id of list) {
   if (typeof id === 'string' && ALCHEMY_RECIPE_BY_ID[id]) set.add(id);
  }
 }
 return ALCHEMY_RECIPES.map(r => r.id).filter(id => set.has(id));
}

function multisetIntersection(aCounts, bCounts) {
 let matched = 0;
 const missing = [];
 for (const [id, need] of Object.entries(bCounts)) {
  const have = aCounts[id] ?? 0;
  const hit = Math.min(have, need);
  matched += hit;
  for (let i = hit; i < need; i++) missing.push(id);
 }
 return { matched, missing };
}

function parseHex(hex) {
 const n = parseInt(hex.slice(1), 16);
 return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function blendIngredientColor(pickedIds) {
 const valid = (pickedIds ?? []).filter(id => ALCHEMY_INGREDIENTS[id]);
 if (!valid.length) return '#3a6e59';
 let r = 0, g = 0, b = 0;
 for (const id of valid) {
  const [cr, cg, cb] = parseHex(ALCHEMY_INGREDIENTS[id].color);
  r += cr; g += cg; b += cb;
 }
 const n = valid.length;
 const hex = v => Math.round(v / n).toString(16).padStart(2, '0');
 return '#' + hex(r) + hex(g) + hex(b);
}

/**
 * Evaluate 2..3 selected ingredients against all alchemy recipes.
 * Returns either { status: 'empty' | 'tooFew' | 'tooMany' | 'match' | 'clue', ... }.
 */
export function evaluateAlchemyMix(pickedIds, discoveredIds = DEFAULT_DISCOVERED_ALCHEMY) {
 const valid = (pickedIds ?? []).filter(id => ALCHEMY_INGREDIENTS[id]);
 if (!valid.length) return { status: 'empty', color: '#3a6e59' };
 if (valid.length < ALCHEMY_MIN_SLOTS) {
  return { status: 'tooFew', count: valid.length, min: ALCHEMY_MIN_SLOTS, color: blendIngredientColor(valid) };
 }
 if (valid.length > ALCHEMY_MAX_SLOTS) {
  return { status: 'tooMany', count: valid.length, max: ALCHEMY_MAX_SLOTS, color: blendIngredientColor(valid) };
 }
 const pickedCounts = countIngredients(valid);
 const discovered = new Set(normalizeDiscoveredAlchemy(discoveredIds));

 // Exact multiset match check first.
 for (const recipe of ALCHEMY_RECIPES) {
  if (recipe.inputs.length !== valid.length) continue;
  const recipeCounts = countIngredients(recipe.inputs);
  const { matched, missing } = multisetIntersection(pickedCounts, recipeCounts);
  if (matched === recipe.inputs.length && missing.length === 0) {
   return {
    status: 'match',
    recipe,
    inputs: recipeCounts,
    isNewDiscovery: !discovered.has(recipe.id),
    color: recipe.color,
    glow: recipe.glow,
   };
  }
 }

 // No exact match: find closest candidate for deduction clue (slightly favor undiscovered recipes on ties).
 let best = null;
 for (const recipe of ALCHEMY_RECIPES) {
  const recipeCounts = countIngredients(recipe.inputs);
  const { matched, missing } = multisetIntersection(pickedCounts, recipeCounts);
  const lengthPenalty = Math.abs(recipe.inputs.length - valid.length) * 0.35;
  const discoveryBonus = discovered.has(recipe.id) ? 0 : 0.25;
  const score = matched - lengthPenalty + discoveryBonus;
  if (!best || score > best.score) {
   best = { recipe, matched, missing, score };
  }
 }
 const missingEssences = [...new Set(best.missing.map(id => ALCHEMY_INGREDIENTS[id]?.essence).filter(Boolean))];
 const countHint = valid.length < best.recipe.inputs.length
  ? 'needMore'
  : valid.length > best.recipe.inputs.length
   ? 'tooMany'
   : 'sameCount';
 return {
  status: 'clue',
  matched: best.matched,
  countHint,
  candidateLength: best.recipe.inputs.length,
  missingEssence: missingEssences[0] ?? null,
  missingEssences,
  color: blendIngredientColor(valid),
 };
}

export function canAffordAlchemyRecipe(recipe, bag, gold) {
 if (!recipe) return { ok: false, reason: 'shop.noMaterial' };
 if (gold < recipe.gold) return { ok: false, reason: 'shop.noGold' };
 const need = countIngredients(recipe.inputs);
 for (const [id, count] of Object.entries(need)) {
  if ((bag?.[id] ?? 0) < count) return { ok: false, reason: 'shop.noMaterial' };
 }
 return { ok: true, reason: null, inputs: need };
}

export function createStirState(recipeId) {
 const recipe = ALCHEMY_RECIPE_BY_ID[recipeId] ?? ALCHEMY_RECIPES[0];
 return {
  recipeId: recipe.id,
  heat: 0.48,
  progress: 0,
  elapsed: 0,
  sweetTime: 0,
  overheatTime: 0,
  swirlAngle: 0,
  stirCount: 0,
  done: false,
  grade: null,
  outputCount: 0,
 };
}

export function stirZone(heat) {
 if (heat < STIR_RULES.minHeat) return 'cool';
 if (heat > STIR_RULES.maxHeat) return 'hot';
 return 'sweet';
}

export function pulseStir(state, impulse = STIR_RULES.tapImpulse) {
 if (!state || state.done) return state;
 const add = Number.isFinite(impulse) ? Math.max(0, Math.min(STIR_RULES.maxAngleHeatPerStep, impulse)) : 0;
 state.heat = Math.min(1, state.heat + add);
 state.swirlAngle = (state.swirlAngle + 0.65) % (Math.PI * 2);
 state.stirCount += 1;
 return state;
}

export function dragStirAngle(state, deltaRad) {
 if (!state || state.done || !Number.isFinite(deltaRad)) return state;
 const mag = Math.min(Math.abs(deltaRad), Math.PI);
 if (mag < 0.02) return state;
 const add = Math.min(STIR_RULES.maxAngleHeatPerStep, mag * STIR_RULES.angleToHeat);
 state.heat = Math.min(1, state.heat + add);
 state.swirlAngle = (state.swirlAngle + deltaRad) % (Math.PI * 2);
 state.stirCount += 1;
 return state;
}

export function gradeStir(state) {
 if (!state || state.progress < 1) return { grade: 'failed', outputCount: 0 };
 const ratio = state.elapsed > 0 ? state.sweetTime / state.elapsed : 0;
 if (ratio >= STIR_RULES.perfectSweetRatio && state.overheatTime <= 0.45) {
  return { grade: 'perfect', outputCount: 2 };
 }
 return { grade: 'success', outputCount: 1 };
}

// What the brew will be if the stirring goes on as it has: 'perfect' while a great success is still open.
export function gradeForecast(state) {
 if (!state) return 'perfect';
 const {perfectSweetRatio, durationSec, fillRate} = STIR_RULES, left = Math.max(0, 1 - state.progress) / fillRate;
 if (state.elapsed + left > durationSec) return 'failed';
 const ratio = (state.sweetTime + left) / Math.max(.001, state.elapsed + left);
 return ratio >= perfectSweetRatio && state.overheatTime <= .45 ? 'perfect' : 'success';
}

export function stepStir(state, dtSec) {
 if (!state || state.done || !Number.isFinite(dtSec) || dtSec <= 0) return state;
 const dt = Math.min(0.2, dtSec);
 state.elapsed += dt;
 state.heat = Math.max(0, state.heat - STIR_RULES.coolRate * dt);
 const zone = stirZone(state.heat);
 if (zone === 'sweet') {
  state.sweetTime += dt;
  state.progress = Math.min(1, state.progress + STIR_RULES.fillRate * dt);
  state.swirlAngle = (state.swirlAngle + dt * 2.4) % (Math.PI * 2);
 } else if (zone === 'hot') {
  state.overheatTime += dt;
  state.progress = Math.max(0, state.progress - STIR_RULES.overheatDrain * dt);
  state.swirlAngle = (state.swirlAngle + dt * 5.2) % (Math.PI * 2);
 } else {
  state.swirlAngle = (state.swirlAngle + dt * 0.7) % (Math.PI * 2);
 }
 if (state.progress >= 1 || state.elapsed >= STIR_RULES.durationSec) {
  state.done = true;
  const result = gradeStir(state);
  state.grade = result.grade;
  state.outputCount = result.outputCount;
 }
 return state;
}
