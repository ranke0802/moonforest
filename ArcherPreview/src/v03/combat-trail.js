import {encounterInCombat} from '../combat-readability.js';

const KEY = 'moonforest:combat-trail:0.3:v1';
const MAX_EVENTS = 16, MAX_OPPONENTS = 6, WRITE_MS = 2000;

function read(store) {
  try {
    const record = JSON.parse(store?.getItem(KEY) || 'null');
    return record?.version === 1 && Array.isArray(record.events) ? record : null;
  } catch { return null; }
}

// sample() keeps the last compared opponents in MAX_OPPONENTS fixed slots and builds the JSON signature
// and the snapshots only when a value differs or a record is due. Equal scalars give the same JSON, so an
// unchanged sample is decided without it. A value that is not a scalar is never kept: it reads as OPAQUE
// and never compares equal (that sample takes the JSON path).
const OPAQUE = Object.freeze({});
const scalar = v => v === null || (typeof v !== 'object' && typeof v !== 'function' && typeof v !== 'bigint');
function emptySlot() { return {kind: OPAQUE, id: OPAQUE, name: OPAQUE, mode: OPAQUE, motion: OPAQUE, hp: OPAQUE, phase: OPAQUE, opaque: false}; }
// actorInfo's reads, in its order, into a slot. True when every value equals the slot's last one: slots hold only
// scalars (or OPAQUE) between samples, so an equal value is a scalar and only a changed one needs the check.
function noteActor(slot, foe) {
  const kind = foe.summonKind ?? foe.regularWolfId ?? foe.actorDefinitionId ?? foe.kind;
  const id = foe.actorId ?? foe.id ?? null, name = foe.displayName ?? (kind === 'bear' ? '그리즐리 베어' : kind);
  const mode = foe.brain?.mode ?? null, motion = foe.brain?.state ?? null, hp = foe.brain?.hp ?? null, phase = foe.phase ?? null;
  let same = true;
  if (kind !== slot.kind) { same = false; if (!scalar(kind)) slot.opaque = true; }
  if (id !== slot.id) { same = false; if (!scalar(id)) slot.opaque = true; }
  if (name !== slot.name) { same = false; if (!scalar(name)) slot.opaque = true; }
  if (mode !== slot.mode) { same = false; if (!scalar(mode)) slot.opaque = true; }
  if (motion !== slot.motion) { same = false; if (!scalar(motion)) slot.opaque = true; }
  if (hp !== slot.hp) { same = false; if (!scalar(hp)) slot.opaque = true; }
  if (phase !== slot.phase) { same = false; if (!scalar(phase)) slot.opaque = true; }
  slot.kind = kind; slot.id = id; slot.name = name; slot.mode = mode; slot.motion = motion; slot.hp = hp; slot.phase = phase;
  return same;
}
// The same object actorInfo() builds for that foe.
function snapshot(slot) {
  return {kind: slot.kind, id: slot.id, name: slot.name, mode: slot.mode, motion: slot.motion, hp: slot.hp, phase: slot.phase};
}
const SLOT_KEYS = ['kind', 'id', 'name', 'mode', 'motion', 'hp', 'phase'];
function scrub(slot) {
  if (!slot.opaque) return;
  for (let i = 0; i < SLOT_KEYS.length; i++) if (!scalar(slot[SLOT_KEYS[i]])) slot[SLOT_KEYS[i]] = OPAQUE;
  slot.opaque = false;
}
function put(store, json) {
  try { store?.setItem(KEY, json); } catch { /* Storage may be disabled or full. */ }
}

function actorInfo(foe) {
  const kind = foe.summonKind ?? foe.regularWolfId ?? foe.actorDefinitionId ?? foe.kind;
  return {
    kind, id: foe.actorId ?? foe.id ?? null,
    name: foe.displayName ?? (kind === 'bear' ? '그리즐리 베어' : kind),
    mode: foe.brain?.mode ?? null, motion: foe.brain?.state ?? null,
    hp: foe.brain?.hp ?? null, phase: foe.phase ?? null,
  };
}

// Keep the last real fight across a kill, a manual close and intermediate title
// documents. Reads do not consume the evidence. Only scalar snapshots are retained.
export function createCombatTrail({local, session, now = Date.now, build = () => []}) {
  const previous = read(session) ?? read(local);
  const startedAt = now();
  let record = null, dirty = false, lastWrite = -Infinity, nextSample = 0;
  let signature = '', engaged = false, lastCritical = -Infinity, lastSampleAt = -Infinity, lastDefeatAt = -Infinity, pendingDefeat = null;
  // The opponents, map, count and player HP behind `signature` (valid only after a completed sample with foes).
  const seen = Array.from({length: MAX_OPPONENTS}, emptySlot);
  let seenMap = OPAQUE, seenHp = OPAQUE, seenCount = 0, seenValid = false;
  function snapshots(count) {
    const list = [];
    for (let i = 0; i < count && i < MAX_OPPONENTS; i++) list.push(snapshot(seen[i]));
    return list;
  }
  function flush() {
    if (!dirty) return;
    const json = JSON.stringify(record);
    put(local, json);
    put(session, json);
    dirty = false;
    lastWrite = now();
  }
  function append(map, event, foe, playerHp, detail = null, critical = false) {
    const at = now();
    if (!record) record = {version: 1, startedAt, build: build(), events: []};
    if (record.events.length >= MAX_EVENTS) record.events.shift();
    // Same keys in the same order as before ({at, map, event, playerHp, opponent?, detail?}).
    const entry = {at, map, event, playerHp};
    if (foe) entry.opponent = actorInfo(foe);
    if (detail) entry.detail = detail;
    record.events.push(entry);
    dirty = true;
    // First contact is durable immediately. Collapse simultaneous kills from a
    // crowd into the next checkpoint. A graphics loss/frame exception flushes below.
    if (critical && at - lastCritical >= 250) {
      lastCritical = at;
      flush();
    } else if (at - lastWrite >= WRITE_MS) flush();
  }
  return {
    previous,
    get current() { return record ? {...record, events: record.events.slice()} : null; },
    flush,
    sample(dt, map, foes, playerHp) {
      nextSample -= dt;
      if (nextSample > 0) return;
      nextSample = 0.75;
      let count = 0, same = seenValid && map === seenMap && playerHp === seenHp;
      seenValid = false;
      for (const foe of foes) {
        if (!foe.active || !foe.brain || foe.brain.hp <= 0 || foe.category === 'npc' || foe.type === 'npc' || !encounterInCombat(foe)) continue;
        if (++count <= MAX_OPPONENTS && !noteActor(seen[count - 1], foe)) same = false;
      }
      if (count) {
        if (count !== seenCount) same = false;
        // same: these values gave `signature`, so next === signature without building it.
        const opponents = same ? null : snapshots(count);
        for (let i = 0; i < count && i < MAX_OPPONENTS; i++) scrub(seen[i]);
        const next = same ? signature : JSON.stringify([map, count, opponents, playerHp]);
        if (next !== signature || now() - lastSampleAt >= 10000) {
          append(map, engaged ? 'combat-state' : 'combat-start', null, playerHp, {count, opponents: opponents ?? snapshots(count)});
          signature = next;
          lastSampleAt = now();
        }
        seenMap = scalar(map) ? map : OPAQUE; seenHp = scalar(playerHp) ? playerHp : OPAQUE; seenCount = count; seenValid = true;
      } else if (engaged) {
        append(map, 'combat-ended', null, playerHp);
        signature = '';
      }
      engaged = count > 0;
      if (dirty && now() - lastWrite >= WRITE_MS) flush();
    },
    // detail (main.js, frame diagnostics on only): the damage and the worn blade after the hit.
    hit(map, kind, foe, playerHp, detail = null) {
      if (!foe?.kind && !foe?.summonKind) return;
      append(map, kind === 'enemy' ? 'hit-enemy' : kind === 'player' ? 'hit-player' : kind,
        foe, playerHp, detail, foe.brain?.hp <= 0 || playerHp <= 0);
    },
    defeat(map, foe, playerHp, completed = false) {
      const id = foe.id ?? foe.kind;
      if (!completed && now() - lastDefeatAt >= 500) {
        lastDefeatAt = now();
        pendingDefeat = id;
      }
      append(map, completed ? 'defeat-handler-return' : 'defeat-handler-enter', foe, playerHp);
      if (pendingDefeat === id) flush();
      if (completed && pendingDefeat === id) pendingDefeat = null;
    },
    fault(map, event, playerHp, message) {
      if (!record) return;
      append(map, event, null, playerHp, message ? String(message).slice(0, 160) : null);
      flush();
    },
  };
}
