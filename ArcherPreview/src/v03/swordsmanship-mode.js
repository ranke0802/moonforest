// The two-handed longsword is how Rika fights (0.4, 2026-12-22, user: "검술이 기본인 형태로").
// With no shield worn, holding the attack button (or the left click) and dragging takes one of eight
// guards; going from one guard to another is a cut. A shield in the shield slot brings back the
// one-handed sword and shield. The switch below turns the guards off for anyone who only wants to tap.
export const SWORDSMANSHIP_MODE_KEY = 'moonforest:swordsmanship-mode:v1';

let value = null;
let storage = null;
const listeners = new Set();

function read() {
  if (value !== null) return value;
  try {
    storage ??= globalThis.localStorage ?? null;
    const raw = storage?.getItem(SWORDSMANSHIP_MODE_KEY);
    value = raw === null || raw === undefined ? true : raw === '1' || raw === 'true';
  } catch {
    value = true;
  }
  return value;
}

export function setupSwordsmanshipMode({ store = null } = {}) {
  if (store) storage = store;
  value = null;
  return read();
}

export function swordsmanshipMode() {
  return read();
}

export function setSwordsmanshipMode(enabled) {
  const next = Boolean(enabled);
  const changed = read() !== next;
  value = next;
  try {
    storage?.setItem(SWORDSMANSHIP_MODE_KEY, next ? '1' : '0');
  } catch { /* kept for this visit */ }
  if (changed) {
    for (const fn of listeners) {
      try { fn(next); } catch { /* listener error isolated */ }
    }
  }
  return value;
}

export function onSwordsmanshipModeChange(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// The switch in the Settings dialog (on unless the player turned it off).
export function mountSwordsmanshipSettings({ doc, host, t }) {
  if (!doc || !host || host.querySelector('[data-swordsmanship-mode]')) return null;
  const make = (tag, cls, text) => {
    const el = doc.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const row = make('label', 'mf-a11y-row mf-swordsmanship-row');
  const toggle = make('input');
  toggle.type = 'checkbox';
  toggle.id = 'v03-swordsmanship-mode-toggle';
  toggle.checked = read();
  toggle.setAttribute('data-swordsmanship-mode', '');
  const title = make('span', '', t ? t('settings.swordsmanship') : '장검술');
  const note = make('small', 'mf-a11y-note', t ? t('settings.swordsmanshipNote') : '공격 버튼을 누른 채 끌면 여덟 방향으로 자세를 잡습니다.');
  toggle.addEventListener('change', () => { setSwordsmanshipMode(toggle.checked); });
  const unsub = onSwordsmanshipModeChange(next => { toggle.checked = next; });
  row.append(title, toggle);

  // Place right inside Combat Effects or Display section so players spot it effortlessly.
  const combatBody = host.querySelector('#v03-slow-fx-settings .settings-section-body')
    ?? host.querySelector('.settings-display-options');
  if (combatBody) {
    combatBody.prepend(row, note);
    return { element: row, dispose() { unsub(); row.remove(); note.remove(); } };
  }
  const section = make('details', 'settings-section');
  section.id = 'v03-swordsmanship-settings';
  section.open = true;
  const summary = make('summary', '', t ? t('settings.swordsmanship') : '장검술');
  const body = make('div', 'settings-section-body');
  body.append(row, note);
  section.append(summary, body);
  host.prepend(section);
  return { element: section, dispose() { unsub(); section.remove(); } };
}
