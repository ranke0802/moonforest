// Lightweight MoonForest-themed control upgrade for native <select> elements.
// - 2~3 options: inline segmented toggle buttons (.mf-seg-group)
// - 4+ options: custom dropdown listbox picker (.mf-picker-wrap)
// Keeps the original <select> synchronized in the DOM (visually hidden) so
// existing change handlers, translations, and automated tests continue to work.
const boundSelects = new WeakMap();

export function upgradeSelect(select, { forceDropdown = false } = {}) {
  if (!select || select.tagName !== 'SELECT') return null;
  const existing = boundSelects.get(select);
  if (existing) {
    existing.sync();
    return existing;
  }
  const doc = select.ownerDocument;
  const win = doc?.defaultView;
  if (!doc) return null;

  const isSegmented = !forceDropdown && select.options.length > 0 && select.options.length <= 3;
  select.classList.add('mf-native-select');
  select.dataset.mfPickerBound = isSegmented ? 'seg' : 'menu';
  select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');

  const wrap = doc.createElement('span');
  wrap.className = isSegmented ? 'mf-seg-group mf-a11y-fixed' : 'mf-picker-wrap mf-a11y-fixed';
  const ariaLabel = select.getAttribute('aria-label') || select.title || '';

  let open = false;
  let trigger = null;
  let menu = null;
  const cleanups = [];

  const listen = (node, type, fn, opts) => {
    node?.addEventListener(type, fn, opts);
    cleanups.push(() => node?.removeEventListener(type, fn, opts));
  };

  function commitValue(value) {
    if (select.disabled) return;
    const changed = select.value !== value;
    const opts = [...select.options];
    for (const opt of opts) {
      if (opt.value !== value) {
        opt.selected = false;
        opt.removeAttribute('selected');
      }
    }
    const chosen = opts.find(opt => opt.value === value);
    if (chosen) {
      chosen.selected = true;
      chosen.setAttribute('selected', '');
    }
    try { select.value = value; } catch { /* linkedom HTMLSelectElement.value is getter-only */ }
    sync();
    if (changed && win?.Event) {
      select.dispatchEvent(new win.Event('change', { bubbles: true }));
    }
  }

  function closeMenu(restoreFocus = false) {
    if (!open || !menu || !trigger) return;
    open = false;
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus?.({ preventScroll: true });
  }

  function openMenu() {
    if (open || !menu || !trigger || select.disabled) return;
    open = true;
    menu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    const selected = menu.querySelector('[aria-selected="true"]') ?? menu.firstElementChild;
    selected?.focus?.({ preventScroll: true });
  }

  function buildSegmented() {
    wrap.setAttribute('role', 'group');
    if (ariaLabel) wrap.setAttribute('aria-label', ariaLabel);
    const opts = [...select.options];
    const current = select.value;
    const existing = [...wrap.children];
    const same = existing.length === opts.length && existing.every((b, i) => b.dataset.value === opts[i].value);
    if (same) {
      for (let i = 0; i < opts.length; i++) {
        const btn = existing[i], option = opts[i];
        if (btn.textContent !== option.textContent) btn.textContent = option.textContent;
        btn.disabled = select.disabled || option.disabled;
        btn.setAttribute('aria-pressed', String(option.value === current));
      }
      return;
    }
    wrap.replaceChildren();
    for (const option of opts) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'mf-seg-btn';
      btn.textContent = option.textContent;
      btn.disabled = select.disabled || option.disabled;
      btn.dataset.value = option.value;
      btn.setAttribute('aria-pressed', String(option.value === current));
      if (option.lang) btn.lang = option.lang;
      btn.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        commitValue(option.value);
      });
      wrap.append(btn);
    }
  }

  function buildDropdown() {
    if (!trigger) {
      trigger = doc.createElement('button');
      trigger.type = 'button';
      trigger.className = 'mf-picker-trigger';
      trigger.setAttribute('aria-haspopup', 'listbox');
      trigger.setAttribute('aria-expanded', 'false');
      if (ariaLabel) trigger.setAttribute('aria-label', ariaLabel);
      menu = doc.createElement('div');
      menu.className = 'mf-picker-menu';
      menu.setAttribute('role', 'listbox');
      menu.hidden = true;
      wrap.append(trigger, menu);

      listen(trigger, 'click', event => {
        event.preventDefault();
        event.stopPropagation();
        if (open) closeMenu(false);
        else openMenu();
      });
      listen(trigger, 'keydown', event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openMenu();
        }
      });
      listen(menu, 'keydown', event => {
        if (!open) return;
        const items = [...menu.querySelectorAll('.mf-picker-item:not([disabled])')];
        if (!items.length) return;
        const idx = items.indexOf(doc.activeElement);
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          closeMenu(true);
        } else if (event.key === 'ArrowDown') {
          event.preventDefault();
          items[(idx + 1 + items.length) % items.length].focus?.({ preventScroll: true });
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          items[(idx - 1 + items.length) % items.length].focus?.({ preventScroll: true });
        } else if (event.key === 'Home') {
          event.preventDefault();
          items[0].focus?.({ preventScroll: true });
        } else if (event.key === 'End') {
          event.preventDefault();
          items[items.length - 1].focus?.({ preventScroll: true });
        }
      });
      listen(doc, 'pointerdown', event => {
        if (open && !wrap.contains(event.target)) closeMenu(false);
      }, true);
      listen(doc, 'keydown', event => {
        if (open && event.key === 'Escape') {
          event.preventDefault();
          event.stopImmediatePropagation?.();
          closeMenu(true);
        }
      }, true);
    }

    const opts = [...select.options];
    const selectedOpt = opts.find(o => o.value === select.value) ?? opts[0];
    trigger.textContent = selectedOpt?.textContent ?? '';
    trigger.disabled = select.disabled;
    const label = select.getAttribute('aria-label') || ariaLabel;
    if (label) trigger.setAttribute('aria-label', label + (selectedOpt ? ': ' + selectedOpt.textContent : ''));
    menu.replaceChildren();
    for (const option of opts) {
      const item = doc.createElement('button');
      item.type = 'button';
      item.className = 'mf-picker-item';
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(option.value === select.value));
      item.dataset.value = option.value;
      item.disabled = option.disabled;
      if (option.lang) item.lang = option.lang;
      item.textContent = option.textContent;
      item.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
        commitValue(option.value);
      });
      menu.append(item);
    }
  }

  function sync() {
    wrap.hidden = select.hidden;
    if (isSegmented) buildSegmented();
    else buildDropdown();
  }

  select.after(wrap);
  sync();
  listen(select, 'change', sync);

  let observer = null;
  if (typeof win?.MutationObserver === 'function') {
    observer = new win.MutationObserver(() => sync());
    observer.observe(select, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'hidden', 'aria-label'] });
  }

  const handle = {
    element: wrap,
    kind: isSegmented ? 'segmented' : 'dropdown',
    sync,
    close: () => closeMenu(false),
    dispose() {
      closeMenu(false);
      observer?.disconnect();
      for (const stop of cleanups) stop();
      wrap.remove();
      select.classList.remove('mf-native-select');
      delete select.dataset.mfPickerBound;
      select.removeAttribute('aria-hidden');
      select.tabIndex = 0;
      boundSelects.delete(select);
    },
  };
  boundSelects.set(select, handle);
  return handle;
}

export function upgradeSelects(container, { exclude = null } = {}) {
  if (!container?.querySelectorAll) return [];
  const upgraded = [];
  for (const select of container.querySelectorAll('select')) {
    if (exclude?.(select)) continue;
    if (select.closest('.mf-bench-select-hidden') || select.classList.contains('mf-bench-select-hidden')) continue;
    const handle = upgradeSelect(select);
    if (handle) upgraded.push(handle);
  }
  return upgraded;
}
