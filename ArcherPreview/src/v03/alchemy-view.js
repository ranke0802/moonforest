// Herbalist cauldron UI: deduction mixing, grimoire book, and circular/tap stirring mini-game (2026-12-10).
import {
 ALCHEMY_INGREDIENTS,
 ALCHEMY_INGREDIENT_IDS,
 ALCHEMY_MAX_SLOTS,
 ALCHEMY_MIN_SLOTS,
 ALCHEMY_RECIPES,
 ALCHEMY_RECIPE_BY_ID,
 STIR_RULES,
 blendIngredientColor,
 canAffordAlchemyRecipe,
 countIngredients,
 createStirState,
 dragStirAngle,
 evaluateAlchemyMix,
 pulseStir,
 stepStir,
 stirZone,
} from './alchemy-brew.js';
import {itemName, itemNote} from './town-items.js';
import {townItemIcon} from './town-item-art.js';
import {t} from './i18n.js';
import {reducedMotion} from './accessibility.js';

export function mountAlchemyView({dialog, doc, win, economy, header, onBack, onChange, sound = null}) {
 const el = (tag, text, cls) => {
  const node = doc.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
 };
 const lang = () => doc.documentElement.lang || 'ko';
 const price = n => n.toLocaleString(lang()) + ' G';

 let picked = [];
 let sideTab = 'ingredients'; // 'ingredients' | 'book'
 let phase = 'mix'; // 'mix' | 'stir' | 'result'
 let clueText = '';
 let clueTone = 'info'; // 'info' | 'match' | 'clue' | 'warn'
 let stir = null;
 let activeRecipe = null;
 let lastResult = null;
 let rafId = 0;
 let lastFrameMs = 0;
 let dragPointerId = null;
 let dragLastAngle = 0;

 // References refreshed on render
 let potEl = null;
 let liquidEl = null;
 let swirlEl = null;
 let heatFillEl = null;
 let heatMarkerEl = null;
 let progFillEl = null;
 let timerEl = null;
 let zoneLabelEl = null;

 const stopLoop = () => {
  if (rafId) {
   win.cancelAnimationFrame(rafId);
   rafId = 0;
  }
  dragPointerId = null;
 };

 const bagCount = id => economy.state.bag[id] ?? 0;
 const pickedCount = id => picked.filter(k => k === id).length;
 const discoveredList = () => economy.state.alchemyDiscovered ?? [];

 function buildClueMessage(evalResult) {
  if (evalResult.status === 'match') {
   const r = evalResult.recipe;
   if (evalResult.isNewDiscovery) {
    return {tone: 'match', text: t('alchemy.unknownResonance', {cost: price(r.gold)})};
   }
   return {tone: 'match', text: t('alchemy.readyToStir', {name: itemName(r.output), cost: price(r.gold)})};
  }
  if (evalResult.status === 'clue') {
   const parts = [t('alchemy.clueMatched', {n: evalResult.matched})];
   if (evalResult.countHint === 'needMore') parts.push(t('alchemy.clueNeedMore'));
   else if (evalResult.countHint === 'tooMany') parts.push(t('alchemy.clueTooMany'));
   if (evalResult.missingEssence) parts.push(t('alchemy.clueEssence', {essence: t('alchemy.essence.' + evalResult.missingEssence)}));
   return {tone: 'clue', text: parts.join(' · ')};
  }
  if (evalResult.status === 'tooFew') {
   return {tone: 'info', text: t('alchemy.pickMore', {min: ALCHEMY_MIN_SLOTS, max: ALCHEMY_MAX_SLOTS})};
  }
  return {tone: 'info', text: t('alchemy.intro')};
 }

 function addIngredient(id) {
  if (phase !== 'mix' || picked.length >= ALCHEMY_MAX_SLOTS) return;
  if (bagCount(id) <= pickedCount(id)) return;
  picked.push(id);
  const res = evaluateAlchemyMix(picked, discoveredList());
  if (res.status === 'match') {
   const msg = buildClueMessage(res);
   clueTone = msg.tone;
   clueText = msg.text;
  } else {
   clueTone = 'info';
   clueText = picked.length < ALCHEMY_MIN_SLOTS
    ? t('alchemy.pickMore', {min: ALCHEMY_MIN_SLOTS, max: ALCHEMY_MAX_SLOTS})
    : t('alchemy.readyToTest');
  }
  render();
 }

 function removeSlot(index) {
  if (phase !== 'mix' || index < 0 || index >= picked.length) return;
  picked.splice(index, 1);
  clueTone = 'info';
  clueText = picked.length ? t('alchemy.pickMore', {min: ALCHEMY_MIN_SLOTS, max: ALCHEMY_MAX_SLOTS}) : t('alchemy.intro');
  render();
 }

 function clearSlots() {
  if (phase !== 'mix') return;
  picked = [];
  clueTone = 'info';
  clueText = t('alchemy.intro');
  render();
 }

 function loadFromBook(recipeId) {
  const recipe = ALCHEMY_RECIPE_BY_ID[recipeId];
  if (!recipe) return;
  const afford = canAffordAlchemyRecipe(recipe, economy.state.bag, economy.gold);
  picked = [...recipe.inputs];
  phase = 'mix';
  lastResult = null;
  if (!afford.ok) {
   clueTone = 'warn';
   clueText = t(afford.reason);
  } else {
   const msg = buildClueMessage(evaluateAlchemyMix(picked, discoveredList()));
   clueTone = msg.tone;
   clueText = msg.text;
  }
  render();
 }

 function testMix() {
  if (phase !== 'mix') return;
  const res = evaluateAlchemyMix(picked, discoveredList());
  const msg = buildClueMessage(res);
  clueTone = msg.tone;
  clueText = msg.text;
  if (res.status === 'match') {
   sound?.('gold_pickup', {volume: 0.45});
  } else {
   sound?.('ui_error', {volume: 0.45});
  }
  render();
 }

 function startStir(recipe) {
  const afford = canAffordAlchemyRecipe(recipe, economy.state.bag, economy.gold);
  if (!afford.ok) {
   clueTone = 'warn';
   clueText = t(afford.reason);
   sound?.('ui_error', {volume: 0.5});
   render();
   return;
  }
  stopLoop();
  activeRecipe = recipe;
  stir = createStirState(recipe.id);
  phase = 'stir';
  lastResult = null;
  lastFrameMs = win.performance?.now?.() ?? Date.now();
  sound?.('equip', {volume: 0.45});
  render();
  rafId = win.requestAnimationFrame(tickStir);
 }

 function finishStir() {
  stopLoop();
  const s = stir;
  const recipe = activeRecipe;
  if (!s || !recipe) {
   phase = 'mix';
   render();
   return;
  }
  if (s.grade === 'failed' || s.outputCount <= 0) {
   lastResult = {grade: 'failed', recipe, count: 0, discovered: false};
   phase = 'result';
   sound?.('ui_error', {volume: 0.65});
   render();
   return;
  }
  const committed = economy.brewAlchemy(recipe.id, s.outputCount);
  if (!committed) {
   lastResult = {grade: 'failed', recipe, count: 0, discovered: false};
   phase = 'result';
   sound?.('ui_error', {volume: 0.65});
   render();
   return;
  }
  lastResult = {grade: s.grade, recipe, count: committed.count, discovered: committed.discovered};
  phase = 'result';
  onChange?.();
  sound?.(s.grade === 'perfect' ? 'gold_pickup' : 'equip', {volume: 0.75});
  render();
 }

 function syncStirVisuals() {
  const s = stir;
  if (!s) return;
  const zone = stirZone(s.heat);
  if (potEl) potEl.dataset.zone = zone;
  if (swirlEl && !reducedMotion()) {
   swirlEl.style.transform = `rotate(${(s.swirlAngle * 180 / Math.PI).toFixed(1)}deg)`;
  }
  const heatPct = Math.round(s.heat * 100);
  if (heatFillEl) heatFillEl.style.width = heatPct + '%';
  if (heatMarkerEl) heatMarkerEl.style.left = heatPct + '%';
  if (progFillEl) progFillEl.style.width = Math.round(s.progress * 100) + '%';
  if (timerEl) {
   const remain = Math.max(0, STIR_RULES.durationSec - s.elapsed);
   timerEl.textContent = t('alchemy.timeLeft', {s: remain.toFixed(1)});
  }
  if (zoneLabelEl) {
   zoneLabelEl.dataset.zone = zone;
   zoneLabelEl.textContent = t('alchemy.zone.' + zone);
  }
 }

 function tickStir(now) {
  rafId = 0;
  if (phase !== 'stir' || !stir) return;
  const dt = Math.max(0, Math.min(0.1, (now - lastFrameMs) / 1000));
  lastFrameMs = now;
  stepStir(stir, dt);
  syncStirVisuals();
  if (stir.done) {
   finishStir();
   return;
  }
  rafId = win.requestAnimationFrame(tickStir);
 }

 function doPulseStir() {
  if (phase !== 'stir' || !stir || stir.done) return;
  pulseStir(stir);
  syncStirVisuals();
 }

 function potAngle(event) {
  if (!potEl) return 0;
  const rect = potEl.getBoundingClientRect?.();
  if (!rect?.width) return 0;
  return Math.atan2(event.clientY - (rect.top + rect.height / 2), event.clientX - (rect.left + rect.width / 2));
 }

 function onPotPointerDown(event) {
  if (phase !== 'stir' || !stir || stir.done) return;
  dragPointerId = event.pointerId ?? 1;
  dragLastAngle = potAngle(event);
  try { potEl.setPointerCapture?.(dragPointerId); } catch {}
  pulseStir(stir, STIR_RULES.tapImpulse * 0.55);
  syncStirVisuals();
 }

 function onPotPointerMove(event) {
  if (phase !== 'stir' || !stir || stir.done || dragPointerId === null) return;
  if (event.pointerId !== undefined && event.pointerId !== dragPointerId) return;
  const angle = potAngle(event);
  let delta = angle - dragLastAngle;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  dragLastAngle = angle;
  dragStirAngle(stir, delta);
  syncStirVisuals();
 }

 function onPotPointerUp(event) {
  if (dragPointerId === null) return;
  if (event.pointerId !== undefined && event.pointerId !== dragPointerId) return;
  dragPointerId = null;
 }

 function onKeyDown(event) {
  if (phase !== 'stir') return;
  if (event.code === 'Space' || event.code === 'Enter') {
   if (event.target?.closest?.('button') && !event.target.classList.contains('mf-alchemy-stir-btn')) return;
   event.preventDefault();
   doPulseStir();
  }
 }
 dialog.addEventListener('keydown', onKeyDown);

 function renderCauldronVisual(color) {
  const pot = el('div', null, 'mf-alchemy-pot');
  pot.dataset.phase = phase;
  pot.style.setProperty('--pot-color', color);
  if (phase === 'stir') {
   pot.setAttribute('role', 'application');
   pot.setAttribute('aria-label', t('alchemy.stirArea'));
   pot.addEventListener('pointerdown', onPotPointerDown);
   pot.addEventListener('pointermove', onPotPointerMove);
   pot.addEventListener('pointerup', onPotPointerUp);
   pot.addEventListener('pointercancel', onPotPointerUp);
  }
  const rim = el('div', null, 'mf-alchemy-rim');
  const liquid = el('div', null, 'mf-alchemy-liquid');
  const swirl = el('div', null, 'mf-alchemy-swirl');
  for (let i = 0; i < 3; i++) {
   const bubble = el('i', null, 'mf-alchemy-bubble mf-alchemy-bubble-' + (i + 1));
   bubble.setAttribute('aria-hidden', 'true');
   liquid.append(bubble);
  }
  liquid.append(swirl);
  rim.append(liquid);
  pot.append(rim);
  potEl = pot;
  liquidEl = liquid;
  swirlEl = swirl;
  return pot;
 }

 function renderStage(evalRes) {
  const stage = el('section', null, 'mf-alchemy-stage');
  stage.dataset.phase = phase;
  const color = phase === 'stir' && activeRecipe
   ? activeRecipe.color
   : phase === 'result' && lastResult?.recipe
    ? lastResult.recipe.color
    : evalRes.color ?? blendIngredientColor(picked);

  // Ingredient slots (3)
  const slots = el('div', null, 'mf-alchemy-slots');
  slots.setAttribute('role', 'group');
  slots.setAttribute('aria-label', t('alchemy.slotsLabel'));
  for (let i = 0; i < ALCHEMY_MAX_SLOTS; i++) {
   const id = picked[i] ?? null;
   const slotBtn = el('button', null, 'mf-alchemy-slot' + (id ? ' is-filled' : ''));
   slotBtn.type = 'button';
   slotBtn.disabled = !id || phase !== 'mix';
   slotBtn.dataset.slot = String(i);
   if (id) {
    const ic = townItemIcon(doc, id);
    ic.classList.add('mf-a11y-fixed');
    slotBtn.append(ic, el('span', itemName(id)));
    slotBtn.setAttribute('aria-label', t('alchemy.removeSlot', {name: itemName(id)}));
    slotBtn.onclick = () => removeSlot(i);
   } else {
    slotBtn.append(el('span', '+', 'mf-alchemy-slot-plus'));
    slotBtn.setAttribute('aria-label', t('alchemy.emptySlot', {n: i + 1}));
   }
   slots.append(slotBtn);
  }
  stage.append(slots);
  stage.append(renderCauldronVisual(color));

  if (phase === 'stir' && stir) {
   const meterBox = el('div', null, 'mf-alchemy-meters');
   const topInfo = el('div', null, 'mf-alchemy-meter-head');
   zoneLabelEl = el('strong', t('alchemy.zone.' + stirZone(stir.heat)), 'mf-alchemy-zone');
   zoneLabelEl.dataset.zone = stirZone(stir.heat);
   timerEl = el('span', t('alchemy.timeLeft', {s: Math.max(0, STIR_RULES.durationSec - stir.elapsed).toFixed(1)}), 'mf-alchemy-timer');
   topInfo.append(zoneLabelEl, timerEl);

   // Heat bar with sweet zone band
   const heatWrap = el('div', null, 'mf-alchemy-heat-wrap');
   const heatTrack = el('div', null, 'mf-alchemy-heat-track');
   const sweetBand = el('div', null, 'mf-alchemy-sweet-band');
   sweetBand.style.left = Math.round(STIR_RULES.minHeat * 100) + '%';
   sweetBand.style.width = Math.round((STIR_RULES.maxHeat - STIR_RULES.minHeat) * 100) + '%';
   heatFillEl = el('div', null, 'mf-alchemy-heat-fill');
   heatMarkerEl = el('i', null, 'mf-alchemy-heat-marker');
   heatTrack.append(sweetBand, heatFillEl, heatMarkerEl);
   heatWrap.append(el('small', t('alchemy.heatLabel')), heatTrack);

   // Concentration progress bar
   const progWrap = el('div', null, 'mf-alchemy-prog-wrap');
   const progTrack = el('div', null, 'mf-alchemy-prog-track');
   progFillEl = el('div', null, 'mf-alchemy-prog-fill');
   progTrack.append(progFillEl);
   progWrap.append(el('small', t('alchemy.progressLabel')), progTrack);

   const isTouch = !!doc.defaultView?.matchMedia?.('(pointer:coarse)')?.matches;
   const stirGuide = el('p', t(isTouch ? 'alchemy.stirHintTouch' : 'alchemy.stirHint'), 'mf-alchemy-clue');
   const actions = el('div', null, 'mf-alchemy-actions');
   const stirBtn = el('button', t(isTouch ? 'alchemy.stirBtnTouch' : 'alchemy.stirBtn'), 'mf-shop-act mf-alchemy-stir-btn');
   stirBtn.type = 'button';
   stirBtn.onclick = doPulseStir;
   const cancelBtn = el('button', t('alchemy.cancelStir'));
   cancelBtn.type = 'button';
   cancelBtn.onclick = () => {
    stopLoop();
    phase = 'mix';
    clueTone = 'info';
    clueText = t('alchemy.stirCancelled');
    render();
   };
   actions.append(stirBtn, cancelBtn);
   meterBox.append(topInfo, heatWrap, progWrap, stirGuide, actions);
   stage.append(meterBox);
   syncStirVisuals();
   return stage;
  }

  if (phase === 'result' && lastResult) {
   const box = el('div', null, 'mf-alchemy-result');
   box.dataset.grade = lastResult.grade;
   box.setAttribute('role', 'status');
   const outName = itemName(lastResult.recipe.output);
   if (lastResult.grade === 'failed') {
    box.append(
     el('strong', t('alchemy.resultFailed')),
     el('p', t('alchemy.resultFailedNote')),
    );
   } else {
    const ic = townItemIcon(doc, lastResult.recipe.output);
    ic.classList.add('mf-a11y-fixed');
    const headline = lastResult.grade === 'perfect'
     ? t('alchemy.resultPerfect', {name: outName, n: lastResult.count})
     : t('alchemy.resultSuccess', {name: outName, n: lastResult.count});
    box.append(ic, el('strong', headline));
    if (lastResult.discovered) {
     box.append(el('em', t('alchemy.newDiscovery', {name: outName}), 'mf-alchemy-discovered-badge'));
    }
    const note = itemNote(lastResult.recipe.output);
    if (note) box.append(el('p', note));
   }
   const actions = el('div', null, 'mf-alchemy-actions');
   const canAgain = canAffordAlchemyRecipe(lastResult.recipe, economy.state.bag, economy.gold).ok;
   const againBtn = el('button', t('alchemy.brewAgain'), 'mf-shop-act');
   againBtn.type = 'button';
   againBtn.disabled = !canAgain;
   againBtn.onclick = () => startStir(lastResult.recipe);
   const backMixBtn = el('button', t('alchemy.backToMix'));
   backMixBtn.type = 'button';
   backMixBtn.onclick = () => {
    phase = 'mix';
    lastResult = null;
    if (!canAffordAlchemyRecipe(activeRecipe, economy.state.bag, economy.gold).ok) picked = [];
    clueTone = 'info';
    clueText = t('alchemy.intro');
    render();
   };
   actions.append(againBtn, backMixBtn);
   box.append(actions);
   stage.append(box);
   return stage;
  }

  // Mix phase clue & actions
  const clueBox = el('p', clueText || t('alchemy.intro'), 'mf-alchemy-clue');
  clueBox.dataset.tone = clueTone;
  clueBox.setAttribute('role', 'status');
  stage.append(clueBox);

  const actions = el('div', null, 'mf-alchemy-actions');
  if (evalRes.status === 'match') {
   const afford = canAffordAlchemyRecipe(evalRes.recipe, economy.state.bag, economy.gold);
   const brewBtn = el('button', t('alchemy.startStir', {cost: price(evalRes.recipe.gold)}), 'mf-shop-act mf-alchemy-start-btn');
   brewBtn.type = 'button';
   brewBtn.disabled = !afford.ok;
   brewBtn.onclick = () => startStir(evalRes.recipe);
   actions.append(brewBtn);
   if (!afford.ok) {
    clueBox.dataset.tone = 'warn';
    clueBox.textContent = t(afford.reason);
   }
  } else {
   const testBtn = el('button', t('alchemy.testMix'), 'mf-shop-act mf-alchemy-test-btn');
   testBtn.type = 'button';
   testBtn.disabled = picked.length < ALCHEMY_MIN_SLOTS;
   testBtn.onclick = testMix;
   actions.append(testBtn);
  }
  const clearBtn = el('button', t('alchemy.clearSlots'));
  clearBtn.type = 'button';
  clearBtn.disabled = !picked.length;
  clearBtn.onclick = clearSlots;
  actions.append(clearBtn);
  stage.append(actions);
  return stage;
 }

 function renderSidePanel() {
  const side = el('section', null, 'mf-alchemy-side');
  const discovered = new Set(discoveredList());

  const nav = el('nav', null, 'mf-shop-tabs mf-alchemy-side-tabs');
  nav.setAttribute('role', 'tablist');
  const ingTab = el('button', t('alchemy.tabIngredients'));
  ingTab.type = 'button';
  ingTab.setAttribute('role', 'tab');
  ingTab.setAttribute('aria-selected', String(sideTab === 'ingredients'));
  ingTab.onclick = () => { sideTab = 'ingredients'; render(); };
  const bookTab = el('button', t('alchemy.tabBook', {n: discovered.size, total: ALCHEMY_RECIPES.length}));
  bookTab.type = 'button';
  bookTab.setAttribute('role', 'tab');
  bookTab.setAttribute('aria-selected', String(sideTab === 'book'));
  bookTab.onclick = () => { sideTab = 'book'; render(); };
  nav.append(ingTab, bookTab);
  side.append(nav);

  const list = el('div', null, 'mf-alchemy-list');
  if (sideTab === 'ingredients') {
   const grid = el('div', null, 'mf-alchemy-ing-grid');
   for (const id of ALCHEMY_INGREDIENT_IDS) {
    const have = bagCount(id);
    const used = pickedCount(id);
    const left = Math.max(0, have - used);
    const info = ALCHEMY_INGREDIENTS[id];
    const btn = el('button', null, 'mf-alchemy-ing');
    btn.type = 'button';
    btn.dataset.ingredient = id;
    btn.disabled = phase !== 'mix' || left <= 0 || picked.length >= ALCHEMY_MAX_SLOTS;
    const ic = townItemIcon(doc, id);
    ic.classList.add('mf-a11y-fixed');
    const meta = el('span', null, 'mf-alchemy-ing-meta');
    meta.append(
     el('strong', itemName(id)),
     el('small', t('alchemy.essence.' + info.essence) + ' · ×' + left),
    );
    btn.append(ic, meta);
    btn.onclick = () => addIngredient(id);
    grid.append(btn);
   }
   list.append(grid);
  } else {
   for (const recipe of ALCHEMY_RECIPES) {
    const known = discovered.has(recipe.id);
    const card = el('div', null, 'mf-alchemy-recipe' + (known ? ' is-known' : ' is-secret'));
    card.dataset.recipe = recipe.id;
    if (known) {
     const ic = townItemIcon(doc, recipe.output);
     ic.classList.add('mf-a11y-fixed');
     const counts = countIngredients(recipe.inputs);
     const reqText = Object.entries(counts)
      .map(([k, n]) => `${itemName(k)} ${bagCount(k)}/${n}`)
      .join(' · ');
     const meta = el('span', null, 'mf-alchemy-recipe-meta');
     meta.append(
      el('strong', itemName(recipe.output) + ' · ' + price(recipe.gold)),
      el('small', reqText),
     );
     const note = itemNote(recipe.output);
     if (note) meta.append(el('small', note, 'mf-alchemy-recipe-note'));
     const loadBtn = el('button', t('alchemy.loadRecipe'));
     loadBtn.type = 'button';
     loadBtn.disabled = phase === 'stir';
     loadBtn.onclick = () => loadFromBook(recipe.id);
     card.append(ic, meta, loadBtn);
    } else {
     const mark = el('span', '?', 'mf-alchemy-secret-mark');
     mark.setAttribute('aria-hidden', 'true');
     const meta = el('span', null, 'mf-alchemy-recipe-meta');
     meta.append(
      el('strong', t('alchemy.secretTitle', {n: recipe.inputs.length})),
      el('small', t(recipe.hintKey)),
     );
     card.append(mark, meta);
    }
    list.append(card);
   }
  }
  side.append(list);
  return side;
 }

 function render() {
  dialog.replaceChildren();
  dialog.style.height = '';
  dialog.dataset.mode = 'alchemy';
  header(t('alchemy.title'), () => {
   stopLoop();
   onBack();
  });
  const evalRes = evaluateAlchemyMix(picked, discoveredList());
  const layout = el('div', null, 'mf-alchemy-layout');
  layout.append(renderStage(evalRes), renderSidePanel());
  dialog.append(layout);
 }

 render();
 return {
  render,
  dispose() {
   stopLoop();
   dialog.removeEventListener('keydown', onKeyDown);
  },
 };
}
