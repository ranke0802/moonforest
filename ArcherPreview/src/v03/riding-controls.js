import { arrangeTopActions } from '../hud-top-actions.js';
import { releaseFocusAfterPointer } from './hud-focus.js';

export function createRidingControls(root, toggle) {
  const doc = root.ownerDocument;
  const attack = root.querySelector('#attack-button');
  const guard = root.querySelector('#guard-button');
  const dodge = root.querySelector('#dodge-button');
  const button = doc.createElement('button');
  const cool = attack ? doc.createElement('i') : null;
  if (cool) {
    cool.className = 'v03-ride-cool';
    cool.setAttribute('aria-hidden', 'true');
    cool.hidden = true;
    attack.append(cool);
  }
  let coolShown = false, coolRatio = -1;
  function setCooldown(ratio) {
    if (!cool) return;
    const clamped = Number.isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) : 0;
    const active = clamped > 0.005;
    if (!active) {
      if (coolShown) {
        coolShown = false; coolRatio = 0; cool.hidden = true;
        cool.style.removeProperty('--cool-progress');
        delete attack?.dataset?.v03RideCool;
      }
      return;
    }
    const rounded = Math.round(clamped * 100) / 100;
    if (!coolShown) { coolShown = true; cool.hidden = false; if (attack) attack.dataset.v03RideCool = '1'; }
    if (rounded !== coolRatio) {
      coolRatio = rounded;
      cool.style.transform = `scaleY(${rounded})`;
      cool.style.setProperty('--cool-progress', String(rounded));
    }
  }
  button.type = 'button';
  button.className = 'v03-ride-toggle';
  button.dataset.ui = '';
  button.hidden = true;
  button.setAttribute('aria-keyshortcuts', 'H');
  // The caption sits in its own node: the HUD sprite layer (hud-raster-v1.js) is a
  // sibling that a textContent write on the button would remove.
  const caption = doc.createElement('span');
  caption.className = 'v03-ride-caption';
  button.append(caption);
  root.querySelector('.top-actions').append(button);
  arrangeTopActions(root);
  button.onclick = toggle;
  const releaseFocus = releaseFocusAfterPointer(button);
  let state;
  const overrides = [];

  function change() {
    root.dispatchEvent(new doc.defaultView.Event('v03ridingchange', { bubbles: true }));
  }
  function override(node, attribute, value) {
    if (!node) return;
    let entry = overrides.find(item => item.node === node && item.attribute === attribute);
    if (!entry) {
      entry = {node, attribute, prior:node.getAttribute(attribute)};
      overrides.push(entry);
    }
    entry.value = value;
    if (value === null) node.removeAttribute(attribute);
    else node.setAttribute(attribute, value);
  }
  function restore() {
    for (const {node, attribute, prior, value} of overrides) {
      if (node.getAttribute(attribute) !== value) continue;
      if (prior === null) node.removeAttribute(attribute);
      else node.setAttribute(attribute, prior);
    }
    overrides.length = 0;
  }
  function show(next, available, labels) {
    const mounted = next === 'mounted';
    const wasMounted = state === 'mounted';
    const label = mounted ? labels.dismount : (next === 'loading' || next === 'approaching') ? labels.cancel : labels.mount;
    button.hidden = !available;
    button.disabled = next === 'mounting' || next === 'dismounting' || next === 'departing' || next === 'falling';
    if (caption.textContent !== label) caption.textContent = label;
    button.setAttribute('aria-label', label);
    button.title = label + ' (H)';
    button.setAttribute('aria-pressed', String(mounted));
    root.dataset.v03Riding = state = next;
    // The touch interaction gives its label back before the attack button is taken; it takes the button
    // again over the charge right after (interact-button.js, 2026-12-02: the interaction on horseback too).
    if (mounted && !wasMounted) change();
    if (mounted) {
      // 2026-11-27: attack = the charge (rams foes), held dodge = the run.
      override(attack, 'aria-label', labels.charge);
      override(attack, 'title', labels.charge + ' (J)');
      override(guard, 'aria-label', labels.dismount);
      override(guard, 'title', labels.dismount + ' (F)');
      override(guard, 'aria-keyshortcuts', 'F');
      override(guard, 'aria-pressed', null);
      override(dodge, 'aria-label', labels.run);
      override(dodge, 'title', labels.run + ' (Shift)');
    } else if (wasMounted) {
      // The touch interaction gives its label back first, so restore() finds the charge label it replaces.
      change();
      restore();
    }
  }
  return { button, show, setCooldown, dispose() {
    restore();
    delete root.dataset.v03Riding;
    button.onclick = null;
    releaseFocus();
    delete attack?.dataset?.v03RideCool;
    cool?.remove();
    button.remove();
  } };
}
