// MoonForest 0.3 Medieval Swordsmanship Mode setting (default OFF).
// When enabled AND no shield is equipped, the attack button / left-click hold becomes
// the 8-direction Liechtenauer Dynamic Lever combat system.
export const SWORDSMANSHIP_MODE_KEY = 'moonforest:swordsmanship-mode:v1';

let value = null;
let storage = null;
const listeners = new Set();

function read() {
  if (value !== null) return value;
  try {
    storage ??= globalThis.localStorage ?? null;
    const raw = storage?.getItem(SWORDSMANSHIP_MODE_KEY);
    value = raw === '1' || raw === 'true';
  } catch {
    value = false;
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

// Mounts a clean toggle row inside the Settings dialog (default OFF).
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
  const title = make('span', '', t ? t('settings.swordsmanship') : '중세 검술 모드 (다이나믹 레버)');
  const note = make('small', 'mf-a11y-note', t ? t('settings.swordsmanshipNote') : '기본 꺼짐. 켜고 방패를 착용 해제(미착용)하면 공격 버튼 꾹 누르기·드래그가 8방위 중세 검술 다이나믹 레버로 전환됩니다.');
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
  const summary = make('summary', '', t ? t('settings.swordsmanship') : '중세 검술 모드');
  const body = make('div', 'settings-section-body');
  body.append(row, note);
  section.append(summary, body);
  host.prepend(section);
  return { element: section, dispose() { unsub(); section.remove(); } };
}
