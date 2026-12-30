// MoonForest 0.4 Main-Game Medieval Swordsmanship (Dynamic Lever) Runtime.
// Activates ONLY when:
//   1. Settings -> Swordsmanship Mode is ON (the default since 0.4), AND
//   2. No shield is worn: all eight guards, both hands on the grip. With a shield (0.4, user 2026-12-22): only the
//      held attack, from five striking stances (overhead, low, either side, straight ahead), the shield arm free, AND
//   3. Equipped weapon is a sword (not bow / staff / club), AND
//   4. Player is in live 0.3 play (not riding, cutscene, dialogue, dead, captured, or airborne).
//
// Zero per-frame heap allocations on the hot loop; cleanly yields every bone & HUD element
// back to the main game the instant Swordsmanship Mode is turned OFF or a shield is equipped.

import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { boostSwordStrike } from '../equipment-stats.js';
import { hitScale } from '../hit-scale.js';
import { createLeverController, HEAVY_STRIKE, LEVER_CONFIG } from '../longsword-review/lever-controller.js';
import { createLongswordBiomechanics } from '../longsword-review/longsword-biomechanics.js';
import { GUARD_SECTORS, GUARDS, HUB_META } from '../longsword-review/meisterhau-data.js';
import { createTapStance, nextTapCut, TAP_SHIFT } from '../longsword-review/tap-cuts.js';
import { V2_STAMINA_COST } from '../warrior-v2.js';
import { evaluateSwordParry, SWORD_PARRY_CONFIG } from './sword-parry.js';
import { guardMeetsLine, LINE_GUARD } from './attack-lines.js';
import { POINTER_LOCK_GRACE_MS } from '../longsword-review/lever-pad-ui.js';
import { t } from './i18n.js';
import { guardCutDamage } from './strike-power.js';
import { BAND_HOLD, BANDS, layBand, RING_BOX, SPRITE_DISC } from './blade-band.js';
import { answerArrow, answerShift, keyedGuard, keyRingGuard, KEY_SLACK_MS, slantLetGo } from './guard-answer.js';
import { screenSide } from './threat-edge.js';
import { canStrike } from '../foe-seen.js';
import { isLowMeleeTarget } from '../player-melee-aim.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
const TAP_LOW_REACH = 3.6; // metres to something low that a tap can still reach with its step


const STYLE_ID = 'v03-longsword-style';
const STYLE_CSS = `
/* The band round the attack button (blade-band.js); while the guard button is held on touch, round that one. */
.v03-ls-pad{position:fixed;left:0;top:0;width:116px;height:116px;z-index:26;transform:translate(-50%,-50%);user-select:none;-webkit-user-select:none;touch-action:none;pointer-events:none;opacity:var(--mf-touch-art,.58);transition:opacity .12s ease;--ls-line:1.7;--ls-near:2.3;--ls-case:3.4}
.v03-ls-pad[hidden]{display:none!important}
.v03-ls-pad.is-lever-open{opacity:.94}
.v03-ls-pad .ls-lever-svg{width:100%;height:100%;display:block;overflow:visible}
.v03-ls-pad .ls-lever-svg>*{pointer-events:none}
.v03-ls-pad .ls-wedge{fill:rgba(235,209,170,.68);stroke:rgba(22,16,8,.62);stroke-width:var(--ls-case);stroke-linejoin:round;paint-order:stroke}
.v03-ls-pad .ls-wedge.is-active{fill:#f6d67f;stroke:#fff6d8;stroke-width:var(--ls-line);paint-order:normal}
.v03-ls-pad .ls-hub-ring{display:none;fill-rule:evenodd;stroke-width:var(--ls-line)}
.v03-ls-pad .ls-hub-ring.is-active{display:block;fill:#f6d67f;stroke:rgba(22,16,8,.5)}
.v03-ls-pad.is-parry-ready .ls-hub-ring:not(.is-threat){display:block;fill:#ffe57a;stroke:#fffbe0;filter:drop-shadow(0 0 5px rgba(255,214,92,.95))}
/* Where the mouse takes hold of it: painted with nothing. */
.v03-ls-pad .ls-hub-center-guide{fill:transparent}
.v03-ls-pad:not(.is-touch-ring) .ls-lever-svg>.ls-hub-center-guide{pointer-events:all}
.v03-ls-pad .ls-lever-knob{display:none;fill:#f7e2a4;stroke:#241e14;stroke-width:1.4}
.v03-ls-pad.is-lever-open:not(.is-touch-ring) .ls-lever-knob{display:block}
/* Sword and shield: four striking stances and the middle. */
.v03-ls-pad.is-heavy-set .ls-wedge.is-guard{display:none}
/* The guard that meets the coming blow (attack-lines.js): red while it comes, bright red just before it lands, blue once the sword is there. */
.v03-ls-pad .ls-wedge.is-threat{fill:rgba(196,30,34,.96);stroke:#ffd9d2;stroke-width:var(--ls-line);paint-order:normal}
.v03-ls-pad .ls-hub-ring.is-threat{display:block;fill:rgba(196,30,34,.96);stroke:#ffd9d2}
.v03-ls-pad.is-threat-near .ls-wedge.is-threat{fill:rgb(255,58,48);stroke:#fff;stroke-width:var(--ls-near)}
.v03-ls-pad.is-threat-near .ls-hub-ring.is-threat{fill:rgb(255,58,48);stroke:#fff}
.v03-ls-pad.is-met .ls-wedge.is-threat{fill:rgba(120,196,255,.96);stroke:#eef9ff}
.v03-ls-pad.is-met .ls-hub-ring.is-threat{fill:rgba(120,196,255,.96);stroke:#eef9ff}
/* Where to move the blade, and (outside the band) where a foe out of the picture stands. */
.v03-ls-pad .ls-answer,.v03-ls-pad .ls-unseen{fill:rgb(196,30,34);stroke:#1c0506;stroke-width:var(--ls-case);stroke-linejoin:round;paint-order:stroke}
.v03-ls-pad.is-threat-near .ls-answer,.v03-ls-pad.is-threat-near .ls-unseen{fill:rgb(255,58,48);stroke:#2a0204}
.v03-ls-pad.is-met .ls-answer{display:none}
.v03-ls-pad:not(.has-threat) .ls-answer,.v03-ls-pad:not(.is-unseen) .ls-unseen{display:none}
/* A blow is coming: only brighter, never larger. */
.v03-ls-pad.has-threat{opacity:1}
/* The key letter makes room for the band; the button wakes with it. */
#app[data-raster-hud][data-hud-input=pc] .action-controls[data-character] #attack-button.has-blade-band>kbd{left:50px}
html #app[data-raster-hud][data-hud-input=pc] .action-controls[data-character] #attack-button.is-blade-open{opacity:.95}
body.v03-ls-cursor-hidden,body.v03-ls-cursor-hidden *{cursor:none!important}
/* On touch it is there while a finger holds the button, and when a blow is coming: then it shows where to drag. */
.v03-ls-pad.is-touch-ring{z-index:28;opacity:0;--ls-line:.95;--ls-near:1.28;--ls-case:1.9}
.v03-ls-pad.is-touch-ring.is-lever-open{opacity:.94}
.v03-ls-pad.is-touch-ring.has-threat{opacity:1}
`;

// Compute crescent sword-wave roll angle (radians from warrior's left toward up) matching the
// intentional guard-to-guard swing plane (e.g. 11->5 = +45°, 1->7 = -45°, 9->3 = 0°, 12->6 = ±90°),
// falling back to the 3D blade tip delta only when from/to guard coordinates are identical or absent.
export function computeLongswordWaveRoll(tipWorld, prevTipWorld, heading, fromGuardId, toGuardId, isThrust = false) {
  if (isThrust) return Math.PI * 0.5;
  let sweepLeft = 0, sweepUp = 0;
  const fromG = GUARDS[fromGuardId];
  const toG = GUARDS[toGuardId];
  if (fromG && toG) {
    sweepLeft = -(toG.x - fromG.x);
    sweepUp = toG.y - fromG.y;
  }
  if (Math.hypot(sweepLeft, sweepUp) < 1e-4 && tipWorld && prevTipWorld) {
    const sx = tipWorld.x - prevTipWorld.x;
    const sy = tipWorld.y - prevTipWorld.y;
    const sz = tipWorld.z - prevTipWorld.z;
    const leftX = Math.cos(heading), leftZ = -Math.sin(heading);
    sweepLeft = sx * leftX + sz * leftZ;
    sweepUp = sy;
  }
  if (Math.hypot(sweepLeft, sweepUp) < 1e-4) return 0;
  if (sweepLeft < 0) { sweepLeft = -sweepLeft; sweepUp = -sweepUp; }
  return Math.atan2(sweepUp, sweepLeft);
}

export function createV03LongswordRuntime({
  doc,
  root,
  canvas,
  getWorld,
  getPlayer,
  getAnimator,
  getController,
  getCamera,
  getBattle,
  getScabbard,
  getMoveInput,
  getBaseRunSpeed,
  isEligible,
  getDoppelganger,
  getSprintHeld,
  getThreat,
  // The guard the blade comes up in while no side is pointed at: before Elena the high one (user 2026-12-28: "옥스로 막도록 해줘").
  getRestGuard,
  getStyle,
  // whom a blow that begins now goes at (main.js, as it turns her to him)
  getStrikeTarget,
  onTapAttack,
  onDodgeRoll,
  constrainPlayer,
  playSound,
  showDamageNumber,
  toast,
}) {
  const win = doc.defaultView;
  if (!doc.getElementById(STYLE_ID)) {
    const st = doc.createElement('style');
    st.id = STYLE_ID;
    st.textContent = STYLE_CSS;
    doc.head.appendChild(st);
  }

  const restGuard = () => (style === 'shield' ? null : getRestGuard?.() ?? null);
  const lever = createLeverController({
    restGuard,
    onConsumeStrikeStamina: () => {
      const ctrl = getController?.();
      return ctrl ? ctrl.spendStamina('slash', V2_STAMINA_COST.slash) : true;
    },
    // Into the guard that is lit: guard and cut in one (guard-answer.js). The J key takes its stances to strike from
    // them later, except the one that is lit (stepKeyAttack), and behind a shield no guard is lit.
    answerShift: (from, to, plain) => {
      if (style === 'shield' || key.down && !key.answers) return null;
      const threat = getThreat?.(), a = getPlayer?.()?.position, b = threat?.foe?.actor?.position;
      return answerShift(from, to, plain, threat, a && b ? Math.hypot(b.x - a.x, b.z - a.z) - (threat.foe.bodyRadius ?? threat.foe.radius ?? 0.45) : 0);
    },
  });
  // The normal attack (tap-cuts.js): four cuts from guard to guard. Its rules are the hero's controller's as ever; here is which cut comes, and what it looks like.
  const tap = createTapStance();
  const tapNow = { id: null, cut: null, tap: 'slash', share: 0 }, tapBody = { x: 0, z: 0, yaw: 0, size: 1, ahead: 0, moves: false, ankles: out => (biomech ? biomech.anklesNow(out) : out.fill(0)) };
  let tapOn = false, tapHolds = false, tapDt = 0;
  // Asked by the controller as a tap begins (warrior-v2.js cutOf). A chain goes on with the next cut; a new one begins with the cut out of the guard she stands in, else with the first.
  function cutOf(kind, action) {
    if (disposed || action?.air || style === 'shield' || !isEligible()) return null;
    const ctrl = getController?.(), ls = lever.state, up = ls.active && !ls.leverActive, last = !up && (ctrl?.attackIndex ?? 0) > 1 ? tap.cut?.index ?? -1 : -1;
    // At a wolf or a goblin she goes down with it: the blade passes at the height of its back.
    const foe = getStrikeTarget?.() ?? null, a = getPlayer?.()?.position, b = foe?.actor?.position, low = !!a && !!b && isLowMeleeTarget(foe) && Math.hypot(b.x - a.x, b.z - a.z) < TAP_LOW_REACH;
    const cut = nextTapCut(last, up ? ls.currentGuard : tap.guard, low);
    if (up) { tap.from(ls.currentGuard, ls.weight); lever.cancelForDodge(); }
    return cut;
  }
  // The sword is up already when the ring takes it over from a tap: it goes on from there instead of coming up once more.
  const lent = {}; let lentGuard = null, lentUp = 0;
  function takenOver(ls) {
    if (!lentGuard) return ls;
    if (!ls.active || ls.mode !== 'lever_enter' && ls.weight >= lentUp - 1e-3) { lentGuard = null; return ls; }
    Object.assign(lent, ls); lent.weight = Math.max(ls.weight, lentUp);
    if (ls.mode === 'lever_enter' && ls.currentGuard !== lentGuard) { lent.mode = 'lever_move'; lent.fromGuard = lentGuard; lent.transition = TAP_SHIFT; lent.phase = lent.stepProgress = ls.weight; lent.activeCut = false; }
    return lent;
  }
  const walkState = { blend: 0, sprintBlend: 0, useClipRun: false, mode: 'walk_fb', stride: 0.34, clipTimeScale: 1.5, phase: 0, localFwd: 0, localRight: 0 };

  let boundActor = null;
  let boundScene = null;
  let biomech = null;
  let disposed = false;
  let wasEligible = false, wasEditing = false;
  let lastStrikeSoundId = -1;
  let lastWaveStrikeId = -1;
  let pendingDrawAction = null; // null | { kind: 'thrust' } | { kind: 'tap' }
  let wasRolling = false;
  let postRollFaceTimer = 0;
  let savedGuardForDodge = null;
  let savedDodgeNx = 0, savedDodgeNy = 0;
  let clashCooldown = 0;
  let parryFlashRemain = 0;
  const parryOutScratch = { outcome: 'none', reason: 'none', damageScale: 1, staminaDelta: 0 };
  const bladeMidScratch = { x: 0, y: 0, z: 0 };
  const bladeWayScratch = { x: 0, y: 0, z: 0 };

  // Reusable scratch buffers (0-alloc per frame!)
  const vBefore = new Vector3();
  const vTarget = new Vector3();
  const strikeBlade = [[0, 0, 0], [0, 0, 0]];
  const strikePrev = [[0, 0, 0], [0, 0, 0]];
  const strikeAxis = [1, 0, 0];
  const strikeLateral = { axis: strikeAxis, halfWidth: 0.34 };
  const strikeWindow = { id: 'longsword', damage: 20, heavy: false, noKnockdown: true, roof: false, interruptsBoss: false, halfWidth: 0.34 };
  const strikeContact = { window: strikeWindow, blade: strikeBlade, previous: strikePrev, lateral: strikeLateral };
  const strikeContacts = [strikeContact];
  const radialOrigin = { x: 0, y: 0, z: 0 };
  let radialRadiusNow = 0;
  const spinRadialAttack = {
    contains(pos, nav, extraRadius = 0) {
      if (!pos || !(radialRadiusNow > 0)) return false;
      const dx = pos.x - radialOrigin.x, dz = pos.z - radialOrigin.z;
      const limit = radialRadiusNow + Math.max(0, extraRadius || 0);
      if (dx * dx + dz * dz > limit * limit) return false;
      if (Math.abs((pos.y ?? radialOrigin.y) - radialOrigin.y) > 2.2) return false;
      return !nav?.segmentClear || nav.segmentClear(radialOrigin, pos, 0, true);
    },
  };
  const strikeSample = {
    actionId: 0,
    elapsed: 0,
    blade: strikeBlade,
    previous: strikePrev,
    window: strikeWindow,
    contacts: strikeContacts,
    bladeRadius: 0.14,
    powerTier: 1,
    radialAttack: null,
    wave: null,
  };
  const waveSpec = {
    actionId: 0,
    windowId: 'longsword',
    fire: false,
    damage: 20,
    heavy: false,
    roll: 0,
    thrust: false,
  };
  // Visual-only trail scratch sample for smooth Style A sword trails across every guard-to-guard sweep
  // (never returned to combat collision — keeps hit windows & damage 100% untouched!)
  const trailBlade = [[0, 0, 0], [0, 0, 0]];
  const trailPrev = [[0, 0, 0], [0, 0, 0]];
  const trailContact = { window: strikeWindow, blade: trailBlade, previous: trailPrev, lateral: strikeLateral };
  const trailSample = { actionId: 0, elapsed: 0, blade: trailBlade, previous: trailPrev, contacts: [trailContact], powerTier: 1, activeCut: false, pierces: false, finishes: false };
  let trailValid = false;

  // ---------------- Build Unified Label-Free 8-Direction Dynamic Lever Ring ----------------
  const isTouchHud = () => {
    const mode = root?.dataset?.hudInput;
    if (mode === 'touch') return true;
    if (mode === 'pc') return false;
    return !Boolean(win?.matchMedia?.('(pointer: fine) and (min-width: 861px)')?.matches);
  };
  const size = RING_BOX;
  const cx = size / 2, cy = size / 2;
  // A press on the ring farther out than this takes the guard on that side at once (startLever). It is a matter of the
  // hand and not of what is drawn: it stayed when the ring became a band.
  const rInner = 52;
  const rVis = 17.3, knobR = 4.1; // the dot of the mouse, inside the button

  if (!isTouchHud()) {
    lever.setInputProfile({ maxRadiusPx: 30, outerEnterR: 0.58, hubReturnR: 0.45 });
  }

  const padHost = doc.createElement('div');
  padHost.id = 'v03-ls-pad';
  padHost.className = isTouchHud() ? 'v03-ls-pad is-touch-ring' : 'v03-ls-pad'; // before the HUD editor sees it
  padHost.dataset.ui = '';
  padHost.hidden = true;
  padHost.setAttribute('aria-label', 'Swordsmanship 8-direction ring');

  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('class', 'ls-lever-svg');

  const wedgeEls = new Map();
  for (const s of GUARD_SECTORS) {
    const path = doc.createElementNS(SVG_NS, 'path');
    path.setAttribute('class', HEAVY_STRIKE[s.id] === undefined ? 'ls-wedge is-guard' : 'ls-wedge');
    svg.appendChild(path);
    wedgeEls.set(s.id, path);
  }

  const hubCircle = doc.createElementNS(SVG_NS, 'path');
  hubCircle.setAttribute('class', 'ls-hub-ring');
  svg.appendChild(hubCircle);

  const holdPlace = doc.createElementNS(SVG_NS, 'path');
  holdPlace.setAttribute('d', BAND_HOLD);
  holdPlace.setAttribute('class', 'ls-hub-center-guide');
  svg.appendChild(holdPlace);

  const knob = doc.createElementNS(SVG_NS, 'circle');
  knob.setAttribute('cx', cx); knob.setAttribute('cy', cy); knob.setAttribute('r', knobR);
  knob.setAttribute('class', 'ls-lever-knob');
  svg.appendChild(knob);

  // The arrow head toward the lit guard, and the mark outside the band for a foe out of the picture.
  const answerMark = doc.createElementNS(SVG_NS, 'path');
  answerMark.setAttribute('class', 'ls-answer');
  svg.appendChild(answerMark);
  const unseenMark = doc.createElementNS(SVG_NS, 'path');
  unseenMark.setAttribute('class', 'ls-unseen');
  svg.appendChild(unseenMark);

  padHost.append(svg);
  root.appendChild(padHost);

  let anchorDirty = true;
  let lastRingLeft = '', lastRingTop = '', lastRingSize = '';
  let lastKx = NaN, lastKy = NaN;
  let band = null, bandKey = '';
  const invalidateAnchor = () => { anchorDirty = true; };
  const attackBtn = doc.getElementById('attack-button');
  // The painted disc of a button, not its box: with the mouse the box holds the key letter too.
  function discOf(node) {
    if (!node || node.hidden) return null;
    const art = node.querySelector?.('.hud-v1-sprite') ?? node.querySelector?.('.jump-face');
    let r = art?.getBoundingClientRect?.(), part = art && !art.classList.contains('jump-face') ? SPRITE_DISC : 1;
    if (!(r?.width > 0)) { r = node.getBoundingClientRect(); part = SPRITE_DISC; }
    if (!(r.width > 0) || !(r.height > 0)) return null;
    return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5, r: Math.min(r.width, r.height) * 0.5 * part };
  }

  // Which shape each piece has now. Called when one of them changes, not every frame.
  function drawBand() {
    if (!band) return;
    const straight = lastThreatLine === 'center', lit = lastThreatLine ? LINE_GUARD[lastThreatLine] : '';
    for (const [id, el] of wedgeEls) {
      const piece = band.pieces[id]; if (!piece) continue;
      const d = id === lit ? piece.take : id === lastGuardHl ? (straight ? piece.beside : piece.held) : piece.quiet;
      if (el.getAttribute('d') !== d) el.setAttribute('d', d);
    }
    const hoop = straight ? band.straight : band.quiet;
    if (hubCircle.getAttribute('d') !== hoop) hubCircle.setAttribute('d', hoop);
    if (unseenMark.getAttribute('d') !== band.mark) unseenMark.setAttribute('d', band.mark);
  }

  // Reads the page, so only after something moved: a new window, another button under the thumb, the HUD editor.
  function syncTouchRingAnchor(force = false) {
    const touchMode = isTouchHud();
    if (touchMode !== padHost.classList.contains('is-touch-ring')) padHost.classList.toggle('is-touch-ring', touchMode);
    if (force !== true && !anchorDirty) return;
    anchorDirty = false;
    const own = discOf(attackBtn);
    if (!own || own.r < 5) return;
    const kind = touchMode ? 'touch' : 'pc', things = [];
    for (const node of [doc.getElementById('guard-button'), doc.getElementById('dodge-button'), doc.getElementById('jump-button'), doc.getElementById('potion-button')]) {
      const other = discOf(node);
      if (other) things.push({ x: other.x - own.x, y: other.y - own.y, r: other.r });
    }
    if (!touchMode) for (const node of [attackBtn.querySelector('kbd'), root?.querySelector?.('.keyboard-hint')]) {
      const box = node?.getBoundingClientRect?.();
      if (box?.width > 0) things.push({ l: box.left - own.x, rt: box.right - own.x, t: box.top - own.y, b: box.bottom - own.y });
    }
    const wide = win?.innerWidth, high = win?.innerHeight;
    // The edges of the window: four walls.
    if (wide > 0 && high > 0) things.push({ l: -9e3, rt: 9e3, t: -9e3, b: -own.y }, { l: -9e3, rt: 9e3, t: high - own.y, b: 9e3 }, { l: -9e3, rt: -own.x, t: -9e3, b: 9e3 }, { l: wide - own.x, rt: 9e3, t: -9e3, b: 9e3 });
    band = layBand(kind, own.r, things, 3, style === 'shield');
    drawBand();
    const padSize = `${(own.r / BANDS[kind].unit * size).toFixed(1)}px`, ax = `${own.x.toFixed(1)}px`, ay = `${own.y.toFixed(1)}px`;
    if (ax !== lastRingLeft) { padHost.style.left = ax; lastRingLeft = ax; }
    if (ay !== lastRingTop) { padHost.style.top = ay; lastRingTop = ay; }
    if (padSize !== lastRingSize) { padHost.style.width = padSize; padHost.style.height = padSize; lastRingSize = padSize; }
  }

  // The HUD editor and its layout write a button's place into its style, after the window has told us of its new size.
  // Only those three are looked at: the attack button's style also carries its charge.
  const placeOf = () => {
    let key = '';
    for (const node of [attackBtn, doc.getElementById('dodge-button'), doc.getElementById('jump-button'), doc.getElementById('potion-button')]) if (node) key += `${node.hidden ? 1 : 0}${node.style.translate}/${node.style.scale};`;
    return key;
  };
  const watcher = typeof win?.MutationObserver === 'function' ? new win.MutationObserver(() => {
    const key = placeOf();
    if (key === bandKey) return;
    bandKey = key; anchorDirty = true;
    // The game stands still while the HUD is edited: follow the button there and then.
    if (!padHost.hidden && root?.hasAttribute?.('data-hud-editing')) syncTouchRingAnchor();
  }) : null;
  if (watcher) for (const node of [attackBtn, doc.getElementById('dodge-button'), doc.getElementById('jump-button'), doc.getElementById('potion-button')]) if (node) watcher.observe(node, { attributes: true, attributeFilter: ['style', 'hidden'] });

  // ---------------- Pointer & Pointer-Lock Lever Input (Canvas Right-Click untouched!) ----------------
  let leverPointerId = null;
  let leverSource = null; // 'pad' | 'canvas'
  let lastPointerType = 'mouse';
  let lockRequested = false;
  let lockGraceTimer = null;
  let inLockGrace = false;
  let graceNx = 0, graceNy = 0;
  let engagedThisPress = false;
  let deferredForDraw = false;
  let deferredInfo = null;
  let pressStartMs = 0;
  let lastGuardHl = '', bladeOpen = false;
  let lastThreatLine = null, lastThreatNear = false, lastMet = false, lastArrow = '', lastUnseen = '';
  const foeSide = { x: 0, y: 0, behind: false, seen: true };

  const isPointerLocked = () => {
    const el = doc.pointerLockElement;
    return !!(el && (el === padHost || el === canvas));
  };
  const acquirePointerLock = targetEl => {
    if (!targetEl?.requestPointerLock || isPointerLocked() || lockRequested) return;
    lockRequested = true;
    try {
      const p = targetEl.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(() => { lockRequested = false; });
    } catch { lockRequested = false; }
  };
  const releasePointerLock = () => {
    lockRequested = false;
    if (isPointerLocked() && doc.exitPointerLock) {
      try { doc.exitPointerLock(); } catch {}
    }
  };
  const setCursorLocked = locked => {
    doc.body.classList.toggle('v03-ls-cursor-hidden', !!locked);
  };
  const cancelLockGrace = () => {
    if (lockGraceTimer !== null) { win.clearTimeout(lockGraceTimer); lockGraceTimer = null; }
    inLockGrace = false;
  };
  const finishLockGrace = () => {
    cancelLockGrace();
    if (leverPointerId === null) { setCursorLocked(false); releasePointerLock(); }
  };
  const startLockGrace = (nx = 0, ny = 0) => {
    cancelLockGrace();
    inLockGrace = true;
    graceNx = clamp(nx, -1, 1);
    graceNy = clamp(ny, -1, 1);
    const m = Math.hypot(graceNx, graceNy);
    if (m > 1) { graceNx /= m; graceNy /= m; }
    setCursorLocked(true);
    lockGraceTimer = win.setTimeout(finishLockGrace, POINTER_LOCK_GRACE_MS);
  };
  const stepGraceDelta = (dx, dy) => {
    const scale = 1 / Math.max(18, lever.config?.maxRadiusPx ?? 30);
    let nx = graceNx + (Number.isFinite(dx) ? dx : 0) * scale;
    let ny = graceNy - (Number.isFinite(dy) ? dy : 0) * scale;
    const m = Math.hypot(nx, ny);
    if (m > 1) { nx /= m; ny /= m; }
    graceNx = nx; graceNy = ny;
  };

  function getInBind() {
    return !!getDoppelganger?.()?.inBind;
  }

  function isFinisherActive() {
    const ls = lever.state;
    return ls.mode === 'lever_move' && (ls.transition?.arcStyle === 'wrestle_throw' || ls.transition?.arcStyle === 'execute_neck');
  }

  function prepareForFinisher() {
    cancelPointer();
    getScabbard?.()?.cancelAttackDraw?.();
  }

  // Sword and shield against the two-handed longsword: read every frame, applied when it changes.
  let style = 'longsword';
  let strikeAtPress = 0;
  let dropStance = false;
  function syncStyle() {
    const next = getStyle?.() === 'shield' ? 'shield' : 'longsword';
    if (next === style) return;
    style = next;
    cancelPointer(); releaseKeyAttack(false); lever.releaseToIdle();
    lever.setGuardSet(style === 'shield' ? 'heavy' : 'all');
    padHost.classList.toggle('is-heavy-set', style === 'shield');
    anchorDirty = true;
  }
  // Letting go of a held attack strikes from the stance it was held in (the shield style always, the J key in both).
  function strikeFromStance() {
    const held = lever.state.currentGuard, target = HEAVY_STRIKE[held === restGuard() ? 'zwerch_hub' : held];
    if (target === undefined) return false;
    dropStance = true;
    return target === null ? lever.triggerThrust({ inBind: getInBind() }) : lever.triggerGuard(target, { keepHolding: false });
  }

  // J: a tap is the light cut; held, the arrow or WASD direction picks the stance (forward overhead, back low, the
  // sides across, none straight ahead) and letting go strikes. Two keys at once are the slants between them, as on the ring
  // (user 2026-12-30: "j 누른 상태에서 방향키 상하 좌우만 됨. 대각선도 적용해줘"): forward and a side the Ochs, back and a side the Pflug.
  const key = { down: false, at: 0, open: false, strike: 0, stance: '', answers: false, serial: -1, walked: 0, slack: 0 };
  function releaseKeyAttack(strike) {
    const wasOpen = key.open;
    key.down = false; key.open = false; key.stance = '';
    if (strike && wasOpen && lever.state.strikeId === key.strike) return strikeFromStance();
    if (wasOpen && leverPointerId === null) { dropStance = true; }
    return false;
  }
  function keyAttack(held) {
    if (!isEligible()) { releaseKeyAttack(false); return false; }
    if (held) {
      if (key.down || leverPointerId !== null || isFinisherActive()) return key.down;
      const scab = getScabbard?.();
      if (scab?.needsAttackDraw?.({ airborne: !!getController?.()?.airborne })) return false;
      key.down = true; key.open = false; key.at = performance.now(); key.strike = lever.state.strikeId; key.stance = '';
      return true;
    }
    if (!key.down) return false;
    const tap = !key.open;
    releaseKeyAttack(true);
    if (tap) { if (lever.state.active) lever.releaseToIdle(); onTapAttack?.(); }
    return true;
  }
  function stepKeyAttack() {
    if (!key.down) return;
    if (!key.open && performance.now() - key.at < LEVER_CONFIG.holdEnterSec * 1000) return;
    if (!key.open) { key.open = true; key.strike = lever.state.strikeId; }
    const mv = currentMoveLocal();
    // The lit side takes the guard that meets it. Not with a key that was down for walking when it lit: that one asks for nothing.
    const threat = getThreat?.(), line = threat?.line ?? null, side = (mv.x > 0.3 ? 1 : mv.x < -0.3 ? 2 : 0) + (mv.y > 0.3 ? 4 : mv.y < -0.3 ? 8 : 0);
    if (line && threat.serial !== key.serial) { key.serial = threat.serial; key.walked = side; } else if (side !== key.walked) key.walked = 0;
    const lit = side && side === key.walked ? '' : keyedGuard(mv.x, mv.y, line);
    const stance = lit || keyRingGuard(mv.x, mv.y) || (restGuard() ?? 'zwerch_hub');
    if (stance === key.stance && lever.state.active) { key.slack = 0; return; }
    // Two fingers never leave two keys in the same moment: from a slant to one of its two neighbours only when that is still asked for a little later.
    if (!lit && slantLetGo(key.stance, mv.x, mv.y)) { key.slack ||= performance.now(); if (performance.now() - key.slack < KEY_SLACK_MS) return; }
    key.slack = 0;
    key.answers = !!lit;
    key.stance = stance;
    lever.triggerGuard(stance, { keepHolding: true });
  }

  function currentMoveLocal() {
    const mv = getMoveInput?.();
    return { x: mv?.x ?? 0, y: mv?.y ?? 0 };
  }

  function startLever(e, source, useRectCenter) {
    if (leverPointerId !== null || !isEligible() || isFinisherActive() || getController?.()?.knockedDown) return false;
    if (style === 'shield' && shieldRaised()) return false;
    strikeAtPress = lever.state.strikeId; dropStance = false;
    // Clicking / attacking while Village Doppelganger is thrown down immediately launches Neck Execution (-50% HP)!
    const dopNow = getDoppelganger?.();
    if (dopNow?.active && dopNow.canExecute?.()) {
      return !!dopNow.tryExecute?.();
    }
    const ptrType = e.pointerType || 'mouse';
    const attackBtnEl = source === 'attack-btn' ? doc.getElementById('attack-button') : null;
    if (source === 'attack-btn') syncTouchRingAnchor();
    const scab = getScabbard?.();
    if (scab?.needsAttackDraw?.({ airborne: !!getController?.()?.airborne })) {
      if (scab.beginAttackDraw({ held: true })) {
        cancelLockGrace();
        leverPointerId = e.pointerId;
        leverSource = source;
        lastPointerType = ptrType;
        pressStartMs = performance.now();
        engagedThisPress = false;
        deferredForDraw = true;
        pendingDrawAction = null;
        try {
          if (source === 'pad' && !isPointerLocked()) padHost.setPointerCapture?.(e.pointerId);
          else if (attackBtnEl) attackBtnEl.setPointerCapture?.(e.pointerId);
        } catch {}
        deferredInfo = {
          source, useRectCenter, clientX: e.clientX, clientY: e.clientY, pointerType: ptrType,
          isTouchMorphBtn: source === 'attack-btn' || (ptrType !== 'mouse' && source === 'pad' && !padHost.classList.contains('is-lever-open')),
        };
        return true;
      }
    }
    const wasLockedOrGrace = isPointerLocked() || inLockGrace;
    const savedNx = graceNx, savedNy = graceNy;
    cancelLockGrace();
    leverPointerId = e.pointerId;
    leverSource = source;
    lastPointerType = ptrType;
    pressStartMs = performance.now();
    engagedThisPress = wasLockedOrGrace || source === 'pad';
    try {
      if (source === 'pad' && !isPointerLocked()) padHost.setPointerCapture?.(e.pointerId);
      else if (attackBtnEl) attackBtnEl.setPointerCapture?.(e.pointerId);
    } catch {}
    let ox = e.clientX, oy = e.clientY, immediate = false;
    const isTouchMorphBtn = source === 'attack-btn' || (ptrType !== 'mouse' && source === 'pad' && !padHost.classList.contains('is-lever-open'));
    if (source === 'attack-btn' && attackBtnEl) {
      const rect = attackBtnEl.getBoundingClientRect();
      if (rect.width > 12 && rect.height > 12) {
        ox = rect.left + rect.width * 0.5;
        oy = rect.top + rect.height * 0.5;
      }
    } else if (useRectCenter && !wasLockedOrGrace && !isTouchMorphBtn) {
      const rect = padHost.getBoundingClientRect();
      ox = rect.left + rect.width * 0.5;
      oy = rect.top + rect.height * 0.5;
      immediate = Math.hypot(e.clientX - ox, e.clientY - oy) >= rect.width * (rInner / size) * 0.92;
    }
    const mv = currentMoveLocal();
    const finger = ptrType === 'mouse' || !isTouchMorphBtn ? null : { x: e.clientX, y: e.clientY };
    const res = lever.pressStart(ox, oy, { immediate, moveRight: mv.x, moveFwd: mv.y, inBind: getInBind(), touch: finger });
    if (res === 'thrust') {
      engagedThisPress = true;
    } else if (useRectCenter && !wasLockedOrGrace && !isTouchMorphBtn) {
      lever.pressMove(e.clientX, e.clientY, { moveRight: mv.x, moveFwd: mv.y, absolute: true });
    } else if (wasLockedOrGrace && (Math.abs(savedNx) > 1e-3 || Math.abs(savedNy) > 1e-3)) {
      const maxR = lever.config?.maxRadiusPx ?? 30;
      lever.pressMoveDelta(savedNx * maxR, -savedNy * maxR, { moveRight: mv.x, moveFwd: mv.y });
    }
    if (ptrType === 'mouse' && (source === 'pad' || res === 'thrust' || wasLockedOrGrace)) {
      acquirePointerLock(source === 'pad' ? padHost : canvas);
    }
    setCursorLocked(ptrType === 'mouse');
    return true;
  }

  function moveLever(e) {
    if (e.pointerId !== leverPointerId) return;
    if (isFinisherActive()) return;
    if (wasRolling) {
      // Keep tracking lever direction silently while rolling if player holds mouse/touch through the roll!
      const maxR = Math.max(18, lever.config?.maxRadiusPx ?? 30);
      if (isPointerLocked()) {
        savedDodgeNx = clamp(savedDodgeNx + (e.movementX ?? 0) / maxR, -1, 1);
        savedDodgeNy = clamp(savedDodgeNy - (e.movementY ?? 0) / maxR, -1, 1);
      }
      return;
    }
    if (deferredForDraw) {
      if (deferredInfo) { deferredInfo.clientX = e.clientX; deferredInfo.clientY = e.clientY; }
      return;
    }
    if (e.pointerType === 'mouse' && (lever.state.leverActive || lever.state.active)) {
      engagedThisPress = true;
      if (!isPointerLocked()) acquirePointerLock(leverSource === 'pad' ? padHost : canvas);
    }
    const mv = currentMoveLocal();
    if (isPointerLocked()) {
      lever.pressMoveDelta(e.movementX ?? 0, e.movementY ?? 0, { moveRight: mv.x, moveFwd: mv.y });
    } else {
      lever.pressMove(e.clientX, e.clientY, { moveRight: mv.x, moveFwd: mv.y });
    }
  }

  // The shield is up (held or pushing): the arm that guards does not strike a stance.
  function shieldRaised() {
    const ctrl = getController?.();
    return Boolean(ctrl?.guarding || ctrl?.shieldPending || ctrl?.shieldHeld || ctrl?.action?.state === 'shieldPush');
  }

  function endLever(e) {
    if (e.pointerId !== leverPointerId) return;
    if (wasRolling) {
      leverPointerId = null; leverSource = null; engagedThisPress = false;
      cancelLockGrace(); setCursorLocked(false); releasePointerLock();
      return;
    }
    if (isFinisherActive()) {
      leverPointerId = null; leverSource = null; engagedThisPress = false;
      cancelLockGrace(); setCursorLocked(false); releasePointerLock();
      return;
    }
    if (deferredForDraw) {
      deferredForDraw = false; deferredInfo = null;
      leverPointerId = null; leverSource = null; engagedThisPress = false;
      getScabbard?.()?.setAttackDrawHeld?.(false);
      return;
    }
    const lsBefore = lever.state;
    const shouldKeepGrace = e.pointerType === 'mouse' &&
      (engagedThisPress || isPointerLocked() || lsBefore.leverActive || lsBefore.active);
    const keepNx = lsBefore.leverNx ?? 0, keepNy = lsBefore.leverNy ?? 0;
    leverPointerId = null; leverSource = null; engagedThisPress = false;
    const outcome = lever.pressEnd();
    if (style === 'shield' && outcome === 'release' && lever.state.strikeId === strikeAtPress) strikeFromStance();
    if (shouldKeepGrace && (outcome !== 'tap' || isPointerLocked())) {
      startLockGrace(keepNx, keepNy);
    } else {
      cancelLockGrace(); setCursorLocked(false); releasePointerLock();
    }
    if (outcome === 'tap') {
      const dop = getDoppelganger?.();
      if (dop?.active && dop.tryExecute?.()) return;
      // Forward short tap straight to the main game's native 1-2 attack combo!
      lever.releaseToIdle();
      onTapAttack?.();
    }
  }

  function resumeDeferredPress() {
    if (!deferredForDraw || leverPointerId === null || !deferredInfo) return false;
    const info = deferredInfo;
    deferredForDraw = false; deferredInfo = null;
    engagedThisPress = true;
    let ox = info.clientX, oy = info.clientY;
    if (info.source === 'attack-btn') {
      const ab = doc.getElementById('attack-button');
      const rect = ab?.getBoundingClientRect?.();
      if (rect && rect.width > 12 && rect.height > 12) {
        ox = rect.left + rect.width * 0.5;
        oy = rect.top + rect.height * 0.5;
      }
    } else if (info.useRectCenter && !info.isTouchMorphBtn) {
      const rect = padHost.getBoundingClientRect();
      ox = rect.left + rect.width * 0.5;
      oy = rect.top + rect.height * 0.5;
    }
    const mv = currentMoveLocal();
    lever.pressStart(ox, oy, { immediate: true, moveRight: mv.x, moveFwd: mv.y, inBind: getInBind() });
    if (info.useRectCenter && !info.isTouchMorphBtn) {
      lever.pressMove(info.clientX, info.clientY, { moveRight: mv.x, moveFwd: mv.y, absolute: true });
    }
    if (info.pointerType === 'mouse') {
      acquirePointerLock(info.source === 'pad' ? padHost : canvas);
      setCursorLocked(true);
    }
    return true;
  }

  function cancelPointer() {
    cancelLockGrace();
    deferredForDraw = false; deferredInfo = null; pendingDrawAction = null;
    leverPointerId = null; leverSource = null; engagedThisPress = false;
    setCursorLocked(false); releasePointerLock();
    doc.getElementById('attack-button')?.removeAttribute('data-hud-sprite-state');
    padHost.classList.remove('is-lever-open', 'is-stance-grace');
  }

  // Event listeners with AbortController for clean disposal
  const abort = new AbortController();
  const sig = { signal: abort.signal };

  doc.addEventListener('pointerlockchange', () => {
    if (!isPointerLocked()) {
      lockRequested = false;
      if (inLockGrace) { cancelLockGrace(); if (leverPointerId === null) setCursorLocked(false); }
    }
  }, sig);

  padHost.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) {
      if (inLockGrace && leverPointerId === null) finishLockGrace();
      return;
    }
    e.preventDefault(); e.stopPropagation();
    startLever(e, 'pad', true);
  }, sig);
  padHost.addEventListener('pointermove', e => {
    if (e.pointerId === leverPointerId) { e.preventDefault(); moveLever(e); }
    else if (e.pointerType === 'mouse' && inLockGrace && leverPointerId === null && isPointerLocked()) {
      e.preventDefault(); stepGraceDelta(e.movementX ?? 0, e.movementY ?? 0);
    }
  }, sig);
  padHost.addEventListener('pointerup', endLever, sig);
  padHost.addEventListener('pointercancel', endLever, sig);

  // Hook in capture phase onto native #attack-button so main.js's original listeners stay untouched
  // while Swordsmanship Mode cleanly owns taps & hold-drags (except when showing .v03-interact)!
  const nativeAttackBtn = doc.getElementById('attack-button');
  if (nativeAttackBtn) {
    const capSig = { capture: true, signal: abort.signal };
    const ownsAttackBtn = () => Boolean(isEligible() && !nativeAttackBtn.classList.contains('v03-interact'));
    nativeAttackBtn.addEventListener('pointerdown', e => {
      if (!ownsAttackBtn()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault(); e.stopImmediatePropagation();
      nativeAttackBtn.setAttribute('data-hud-sprite-state', 'held');
      startLever(e, 'attack-btn', false);
    }, capSig);
    nativeAttackBtn.addEventListener('pointermove', e => {
      if (leverSource === 'attack-btn' && e.pointerId === leverPointerId) {
        e.preventDefault(); e.stopImmediatePropagation();
        if (deferredForDraw && deferredInfo) {
          const dist = Math.hypot(e.clientX - deferredInfo.clientX, e.clientY - deferredInfo.clientY);
          if (dist >= 10) engagedThisPress = true;
        }
        moveLever(e);
      }
    }, capSig);
    const onNativeAttackEnd = e => {
      if (leverSource === 'attack-btn' && e.pointerId === leverPointerId) {
        e.stopImmediatePropagation();
        nativeAttackBtn.removeAttribute('data-hud-sprite-state');
        endLever(e);
      }
    };
    nativeAttackBtn.addEventListener('pointerup', onNativeAttackEnd, capSig);
    nativeAttackBtn.addEventListener('pointercancel', onNativeAttackEnd, capSig);
    nativeAttackBtn.addEventListener('lostpointercapture', e => {
      if (leverSource === 'attack-btn' && e.pointerId === leverPointerId) e.stopImmediatePropagation();
    }, capSig);
    nativeAttackBtn.addEventListener('click', e => {
      if (ownsAttackBtn()) e.stopImmediatePropagation();
    }, capSig);
  }

  // Canvas left-mouse lever hook (leaves right-mouse orbit, wheel zoom & touch camera 100% to PlaygroundInput!)
  if (canvas) {
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || !isEligible()) return;
      if (doc.querySelector('dialog[open]')) return;
      if (e.button !== 0) return;
      startLever(e, 'canvas', false);
    }, sig);
    canvas.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      if (leverSource === 'canvas' && e.pointerId === leverPointerId) {
        if ((e.buttons & 1) === 0) endLever(e);
        else moveLever(e);
      } else if (inLockGrace && leverPointerId === null && isPointerLocked()) {
        stepGraceDelta(e.movementX ?? 0, e.movementY ?? 0);
      }
    }, sig);
    const onCanvasUp = e => {
      if (e.pointerType === 'mouse' && leverSource === 'canvas' && e.pointerId === leverPointerId) endLever(e);
    };
    canvas.addEventListener('pointerup', onCanvasUp, sig);
    canvas.addEventListener('pointercancel', onCanvasUp, sig);
  }

  win?.addEventListener('keydown', e => {
    if (e.repeat || !isEligible()) return;
    if (doc.querySelector('dialog[open]') || /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName ?? '')) return;
    if (e.code === 'KeyE') {
      // Only trigger Thrust if no NPC/story interaction prompt is waiting!
      const promptShown = doc.querySelector('.v03-prompt:not([hidden])');
      if (promptShown) return;
      const dop = getDoppelganger?.();
      if (dop?.active && dop.tryExecute?.()) { e.preventDefault(); return; }
      const scab = getScabbard?.();
      if (scab?.needsAttackDraw?.({ airborne: !!getController?.()?.airborne })) {
        pendingDrawAction = { kind: 'thrust' };
        scab.beginAttackDraw({ held: true });
        e.preventDefault();
        return;
      }
      if (lever.triggerThrust({ inBind: getInBind() })) e.preventDefault();
      else toast?.(t('hud.noThrust'));
    } else if (e.code === 'Escape' && lever.state.active) {
      lever.releaseToIdle();
    }
  }, sig);

  win?.addEventListener('resize', invalidateAnchor, sig);
  win?.addEventListener('blur', () => {
    cancelPointer(); releaseKeyAttack(false);
    lever.releaseToIdle();
  }, sig);

  // ---------------- Biomechanics Binding (rebinds cleanly on character/map load) ----------------
  function ensureBiomech() {
    const actor = getPlayer?.();
    const world = getWorld?.();
    const scene = world?.scene ?? null;
    if (!actor || !scene || scene.isDisposed) return null;
    if (biomech && boundActor === actor && boundScene === scene) return biomech;
    biomech?.dispose?.();
    biomech = null;
    boundActor = actor;
    boundScene = scene;
    const scab = getScabbard?.();
    const nodes = actor.getDescendants?.(false) ?? [];
    biomech = createLongswordBiomechanics({
      scene,
      actor,
      nodes,
      swordHomeOverride: scab?.swordHomeInfo ?? null,
      manageShield: false,
      applyInitialScale: false,
    });
    const anim = getAnimator?.();
    if (anim?.durations) {
      lever.setClipDurations({ slash: anim.durations.slash, attack: anim.durations.attack });
    }
    return biomech;
  }

  function findCombatTargetWorld(actor) {
    const dop = getDoppelganger?.();
    if (dop?.active && dop.position) {
      vTarget.copyFrom(dop.position);
      return vTarget;
    }
    const battle = getBattle?.();
    const nearest = battle?.nearestTarget?.(actor.position);
    if (nearest?.actor?.position && Vector3.Distance(actor.position, nearest.actor.position) < 9.0) {
      vTarget.copyFrom(nearest.actor.position);
      return vTarget;
    }
    const yaw = actor.rotation.y;
    vTarget.set(actor.position.x + Math.sin(yaw) * 2.0, actor.position.y, actor.position.z + Math.cos(yaw) * 2.0);
    return vTarget;
  }

  // from: the guard held now ('zwerch_hub' while the blade is down); met: it turns this blow already.
  function showThreat(line, near, from = 'zwerch_hub', met = false) {
    const lit = line ? LINE_GUARD[line] : '';
    if (line !== lastThreatLine) {
      lastThreatLine = line;
      hubCircle.classList.toggle('is-threat', lit === 'zwerch_hub');
      for (const [id, el] of wedgeEls) el.classList.toggle('is-threat', id === lit);
      padHost.classList.toggle('has-threat', !!line);
      drawBand();
    }
    if (near !== lastThreatNear) { lastThreatNear = near; padHost.classList.toggle('is-threat-near', near); }
    if (met !== lastMet) { lastMet = met; padHost.classList.toggle('is-met', met); }
    const way = line && !met ? from + lit : '';
    if (way !== lastArrow) { lastArrow = way; if (way) answerMark.setAttribute('d', answerArrow(from, lit, isTouchHud() ? 'touch' : 'pc')); }
  }
  // A foe behind the eye or beside the picture: its side, in steps of ten degrees, outside the band.
  function showUnseen(foe) {
    const m = foe ? getCamera?.()?.getTransformationMatrix?.()?.m : null, p = foe?.actor?.position;
    let turn = '';
    if (m && p) {
      screenSide(m, p.x, p.y + 0.9, p.z, foeSide);
      // As the arrow at the edge of the picture (threat-edge.js): what is behind the eye points down.
      if (!foeSide.seen) turn = `rotate(${Math.round(Math.atan2(foeSide.x, foeSide.behind ? -Math.abs(foeSide.y) - 0.6 : foeSide.y) * 5.73) * 10} 100 100)`;
    }
    if (turn === lastUnseen) return;
    if (!turn !== !lastUnseen) padHost.classList.toggle('is-unseen', !!turn);
    lastUnseen = turn; if (turn) unseenMark.setAttribute('transform', turn);
  }

  function syncHud(ls, eligible, isRolling = false) {
    if (eligible !== wasEligible) {
      wasEligible = eligible;
      padHost.hidden = !eligible;
      attackBtn?.classList.toggle('has-blade-band', eligible);
      if (!eligible) { bladeOpen = false; attackBtn?.classList.remove('is-blade-open'); }
      if (eligible) syncTouchRingAnchor(true);
      if (!eligible) {
        cancelPointer();
        lever.releaseToIdle();
      }
    }
    if (!eligible) { if (lastThreatLine) { showThreat(null, false); showUnseen(null); } return; }

    const touchMode = isTouchHud();
    if (touchMode !== padHost.classList.contains('is-touch-ring')) {
      syncTouchRingAnchor(true);
      lever.setInputProfile(touchMode
        ? { maxRadiusPx: 54, outerEnterR: 0.44, hubReturnR: 0.34 }
        : { maxRadiusPx: 30, outerEnterR: 0.58, hubReturnR: 0.45 });
    }
    const active = !!(ls && (ls.active || ls.leverActive));
    const graceRemain = ls?.stanceGraceRemain ?? 0;
    const isStanceGrace = touchMode && leverPointerId === null && active && graceRemain > 0.01;
    if (leverPointerId !== null && lastPointerType === 'mouse' && active) {
      engagedThisPress = true;
      if (!isPointerLocked()) acquirePointerLock(leverSource === 'pad' ? padHost : canvas);
      setCursorLocked(true);
    }
    const heldLongEnough = leverPointerId !== null && (performance.now() - pressStartMs) >= 1000 * (touchMode && lastPointerType !== 'mouse' ? LEVER_CONFIG.touchHoldEnterSec : LEVER_CONFIG.holdEnterSec);
    const openWheel = !touchMode
      ? (active || inLockGrace)
      : ((leverPointerId !== null && (active || engagedThisPress || heldLongEnough)) || inLockGrace);
    // The HUD editor moves the buttons without a resize.
    const editing = !!root?.hasAttribute?.('data-hud-editing');
    if (editing !== wasEditing) { wasEditing = editing; anchorDirty = true; }
    if (anchorDirty && (!touchMode || openWheel || lastThreatLine)) syncTouchRingAnchor();
    padHost.classList.toggle('is-lever-open', openWheel);
    padHost.classList.toggle('is-stance-grace', isStanceGrace);
    const parryReady = Boolean(parryFlashRemain > 0 || getWorld?.()?.v03?.parryCounterOpen);
    padHost.classList.toggle('is-parry-ready', parryReady);

    if (!touchMode) {
      const free = leverPointerId === null;
      const nx = free && inLockGrace ? graceNx : (ls?.leverNx ?? 0);
      const ny = free && inLockGrace ? graceNy : (ls?.leverNy ?? 0);
      const kx = Math.round((cx + nx * rVis) * 10) * 0.1;
      const ky = Math.round((cy - ny * rVis) * 10) * 0.1;
      if (kx !== lastKx || ky !== lastKy) {
        lastKx = kx; lastKy = ky;
        const sx = kx.toFixed(1), sy = ky.toFixed(1);
        knob.setAttribute('cx', sx);
        knob.setAttribute('cy', sy);
      }
    }

    const hlGuard = active ? ls.currentGuard : '';
    if (hlGuard !== lastGuardHl) {
      lastGuardHl = hlGuard;
      hubCircle.classList.toggle('is-active', hlGuard === 'zwerch_hub');
      for (const [id, el] of wedgeEls) el.classList.toggle('is-active', id === hlGuard);
      drawBand();
    }

    // The blow to answer (attack-lines.js): its guard lights up, brighter in the last quarter second.
    const threat = getThreat?.() ?? null;
    const threatLine = style === 'shield' ? null : threat?.line ?? null;
    showThreat(threatLine, !!threatLine && threat.remaining < 0.26, active ? ls.currentGuard : 'zwerch_hub', !!threatLine && meetsLine(threatLine));
    if (threatLine || lastUnseen) showUnseen(threatLine ? threat.foe : null);
    const awake = openWheel || !!threatLine;
    if (awake !== bladeOpen) { bladeOpen = awake; attackBtn?.classList.toggle('is-blade-open', awake); }

  }

  // Called in main.js render(dt) BEFORE controller.update & animator.update!
  function stepBeforeAnim(dt, movement) {
    syncStyle();
    if (clashCooldown > 0) clashCooldown = Math.max(0, clashCooldown - dt);
    if (parryFlashRemain > 0) parryFlashRemain = Math.max(0, parryFlashRemain - dt);
    const eligible = Boolean(isEligible());
    if (!eligible) {
      syncHud(lever.state, false, false);
      walkState.blend = 0; walkState.sprintBlend = 0; walkState.useClipRun = false;
      return false;
    }
    const actor = getPlayer?.();
    const camera = getCamera?.();
    const ctrl = getController?.();
    if (!actor || !camera || !ctrl) {
      syncHud(lever.state, true, false);
      return false;
    }
    ensureBiomech();

    // Check BOTH ctrl.state AND ctrl.action?.state so frame 0 of a dodge roll is NEVER swallowed!
    const isRolling = ctrl.state === 'dodge' || ctrl.action?.state === 'dodge';
    if (isRolling) {
      if (!wasRolling) {
        if (lever.state.active && !savedGuardForDodge) {
          savedGuardForDodge = lever.state.currentGuard;
          savedDodgeNx = lever.state.leverNx ?? 0;
          savedDodgeNy = lever.state.leverNy ?? 0;
        }
        wasRolling = true;
      }
      if (lever.state.active) lever.cancelForDodge();
      syncHud(lever.state, true, true);
      return false;
    }
    if (ctrl.airborne || ctrl.dead || ctrl.captured || ctrl.staggered || ctrl.groggy || ctrl.knockedDown) {
      wasRolling = false;
      savedGuardForDodge = null;
      if (lever.state.active) lever.cancelForDodge();
      syncHud(lever.state, true, false);
      return false;
    }
    if (wasRolling) {
      wasRolling = false;
      postRollFaceTimer = 0.28;
      const resumeGuard = savedGuardForDodge;
      savedGuardForDodge = null;
      if (resumeGuard && !lever.state.active) {
        lever.restoreGuardAfterDodge(resumeGuard, {
          keepPressed: leverPointerId !== null,
          nx: savedDodgeNx,
          ny: savedDodgeNy,
        });
      }
    }

    const mx = movement?.x ?? 0, my = movement?.y ?? 0;
    const camAlpha = camera.alpha;
    const cFwdX = -Math.cos(camAlpha), cFwdZ = -Math.sin(camAlpha);
    const cRightX = -cFwdZ, cRightZ = cFwdX;
    const wDirX = cFwdX * my + cRightX * mx;
    const wDirZ = cFwdZ * my + cRightZ * mx;
    const wMag = Math.hypot(wDirX, wDirZ);
    const uDirX = wMag > 1e-4 ? wDirX / wMag : 0;
    const uDirZ = wMag > 1e-4 ? wDirZ / wMag : 0;

    const aFwdX = Math.sin(actor.rotation.y), aFwdZ = Math.cos(actor.rotation.y);
    const aRightX = -aFwdZ, aRightZ = aFwdX;
    const localFwd = wDirX * aFwdX + wDirZ * aFwdZ;
    const localRight = wDirX * aRightX + wDirZ * aRightZ;

    if (style === 'shield' && lever.state.active && lever.state.mode !== 'lever_move' && shieldRaised()) { cancelPointer(); releaseKeyAttack(false); lever.releaseToIdle(); }
    stepKeyAttack();
    const ls = lever.step(dt, { moveRight: localRight, moveFwd: localFwd, inBind: getInBind() });
    if (dropStance && ls.mode === 'lever_hold') { dropStance = false; if (leverPointerId === null && !key.down) lever.releaseToIdle(); }

    // Hold stamina regeneration ONLY during an active strike swing (while holding swordsmanship stance, stamina recovers normally!)
    if (ls.mode === 'lever_move' && ls.transition?.isStrike && ctrl) {
      ctrl.staminaSpent = true;
    }

    // Play the longsword's own swing SFX (approved 2026-12-23, sfx-extra.js) when a fresh guard-to-guard strike initiates (including air swings!)
    if (ls.mode === 'lever_move' && ls.transition?.isStrike && ls.strikeId !== lastStrikeSoundId) {
      lastStrikeSoundId = ls.strikeId;
      const heavyCut = ls.transition.powerTier >= 3 || ls.transition.arcStyle === 'execute_neck';
      playSound?.(heavyCut ? 'v04_sword_heavy' : 'v04_sword_swing', { position: actor.position });
    }

    syncHud(ls, true, false);
    if (!ls.active) {
      walkState.blend = 0; walkState.sprintBlend = 0; walkState.useClipRun = false;
      return false;
    }

    // In-stance step lunge + free walking + native Run_03 two-leg SPRINT (Shift held)!
    vBefore.copyFrom(actor.position);
    const isStrikingNow = ls.mode === 'lever_move' && !!ls.transition?.isStrike;
    const isFinisher = isFinisherActive();
    const walkMag = Math.min(1, wMag);
    const sprinting = !!(ctrl.sprinting || ctrl.sprintHeld || getSprintHeld?.() || movement?.run) && walkMag > 0.05 && !isStrikingNow && !isFinisher;
    const runSpd = getBaseRunSpeed?.() ?? 4.4371;
    const isBackpedalStance = !sprinting && localFwd < -0.25 && -localFwd >= Math.abs(localRight) * 0.55;
    const isStrafeStance = !sprinting && Math.abs(localRight) > Math.abs(localFwd) * 1.15 && Math.abs(localRight) > 0.2;
    const isPeacefulNow = !((getBattle?.()?.combatCount ?? 0) > 0 || getDoppelganger?.()?.active);
    const backpedalStanceSpd = isPeacefulNow ? 1.85 * 1.4 : 1.85;
    const stanceWalkSpeed = isFinisher
      ? 0.5
      : (isStrikingNow ? 1.45 : (sprinting ? runSpd * 1.52 : (isBackpedalStance ? backpedalStanceSpd : (isStrafeStance ? 2.05 : 2.85))));

    // Vom Tag 4x explosive dash (`stopAtEnemy`): brake sharply right in front of the nearest enemy
    // along the dash corridor so the player NEVER passes through the foe and lands the mid-dash circle cleave cleanly!
    let stepFwd = ls.stepDeltaFwd;
    if (ls.transition?.stopAtEnemy && stepFwd > 1e-4) {
      let maxAllowedFwd = stepFwd;
      const checkDashStop = (ex, ez, foeR) => {
        const rx = ex - actor.position.x, rz = ez - actor.position.z;
        const fwdProj = rx * aFwdX + rz * aFwdZ;
        if (fwdProj <= 0.15 || fwdProj > 6.5) return;
        const latProj = Math.abs(rx * aRightX + rz * aRightZ);
        if (latProj > (foeR + 0.95)) return;
        const stopDist = foeR + 0.92;
        const room = Math.max(0, fwdProj - stopDist);
        if (room < maxAllowedFwd) maxAllowedFwd = room;
      };
      const dopStop = getDoppelganger?.();
      if (dopStop?.active && dopStop.position) checkDashStop(dopStop.position.x, dopStop.position.z, 0.45);
      const battleStop = getBattle?.();
      if (battleStop?.encounters?.length) {
        for (let i = 0; i < battleStop.encounters.length; i++) {
          const foe = battleStop.encounters[i];
          if (!canStrike(foe)) continue;
          checkDashStop(foe.actor.position.x, foe.actor.position.z, foe.radius ?? foe.bodyRadius ?? 0.48);
        }
      }
      stepFwd = maxAllowedFwd;
    }

    let dx = aFwdX * stepFwd + aRightX * ls.stepDeltaRight;
    let dz = aFwdZ * stepFwd + aRightZ * ls.stepDeltaRight;
    if (walkMag > 0.05) {
      dx += uDirX * stanceWalkSpeed * walkMag * dt;
      dz += uDirZ * stanceWalkSpeed * walkMag * dt;
    }
    actor.position.x += dx;
    actor.position.z += dz;
    constrainPlayer?.(vBefore);
    getWorld?.()?.terrain?.place?.(actor.position);

    // Face opponent (Doppelganger or nearest engaged enemy) unless sprinting away;
    // outside combat, stay cleanly aligned to screen forward.
    if (sprinting) {
      const wantYaw = Math.atan2(uDirX, uDirZ);
      actor.rotation.y = wrapAngle(actor.rotation.y + wrapAngle(wantYaw - actor.rotation.y) * (1 - Math.exp(-12 * dt)));
    } else {
      const dop = getDoppelganger?.();
      const battle = getBattle?.();
      const hasLockTarget = !!(dop?.active || (battle?.combatCount > 0));
      if (hasLockTarget) {
        postRollFaceTimer = 0;
        const tgt = findCombatTargetWorld(actor);
        const tx = tgt.x - actor.position.x, tz = tgt.z - actor.position.z;
        if (tx * tx + tz * tz > 0.16) {
          const wantYaw = Math.atan2(tx, tz);
          actor.rotation.y = wrapAngle(actor.rotation.y + wrapAngle(wantYaw - actor.rotation.y) * (1 - Math.exp(-9.5 * dt)));
        }
      } else {
        const camFwdYaw = Math.atan2(cFwdX, cFwdZ);
        const rate = postRollFaceTimer > 0 ? 22 : 12;
        if (postRollFaceTimer > 0) postRollFaceTimer = Math.max(0, postRollFaceTimer - dt);
        actor.rotation.y = wrapAngle(actor.rotation.y + wrapAngle(camFwdYaw - actor.rotation.y) * (1 - Math.exp(-rate * dt)));
      }
    }

    const movedX = actor.position.x - vBefore.x, movedZ = actor.position.z - vBefore.z;
    const movedDist = Math.hypot(movedX, movedZ);
    const isWalkingInGuard = walkMag > 0.05 && !isStrikingNow && !isFinisher;
    // Lower-body locomotion split:
    //   - Sprint (Shift): native Run_03 two-leg sprint synced to actual ground speed
    //   - Forward / Backward walk: ground-locked zero-slip natural stride IK (0.34m)
    //   - Sideways strafe (A / D): broad relaxed medieval side step IK (0.22m, zero crossing/slip)
    walkState.useClipRun = sprinting;
    walkState.mode = isStrafeStance ? 'strafe' : 'walk_fb';
    walkState.stride = isStrafeStance ? 0.22 : 0.34;
    const actualSpeed = dt > 1e-4 ? movedDist / dt : 0;
    walkState.clipTimeScale = sprinting ? clamp(actualSpeed / Math.max(0.5, runSpd), 0.75, 1.75) : 1.0;
    walkState.blend += (((isWalkingInGuard && !sprinting) ? walkMag : 0) - walkState.blend) * (1 - Math.exp(-14 * dt));
    walkState.sprintBlend += ((sprinting ? 1 : 0) - walkState.sprintBlend) * (1 - Math.exp(-10 * dt));
    if (!sprinting && walkState.blend > 0.01 && movedDist > 1e-5) {
      const bodyScale = Math.max(0.5, biomech?.bodyScale ?? 1);
      const cycleDist = 4 * walkState.stride * bodyScale;
      walkState.phase = (walkState.phase + movedDist / Math.max(0.15, cycleDist)) % 1;
      walkState.localFwd = (movedX * aFwdX + movedZ * aFwdZ) / movedDist;
      walkState.localRight = (movedX * aRightX + movedZ * aRightZ) / movedDist;
    }
    return true;
  }

  // main.js, after the controller's own step: whether a cut of the normal attack is on in this frame (her legs then stand under it, no clip of a swing plays).
  function tapBeforeAnim(dt, result, durations) {
    const ctrl = getController?.(), cut = result?.cut ?? null;
    if (ctrl && ctrl.cutOf !== cutOf && 'cutOf' in ctrl) ctrl.cutOf = cutOf;
    tapDt = dt; tapOn = false; tapHolds = false; tapBody.moves = !!result?.moving;
    const down = !!(result?.knockedDown || result?.captured || result?.airborne || ctrl?.dead || result?.state === 'dodge' || result?.state === 'plunge' || result?.state === 'judgment' || result?.state === 'shieldPush' || result?.state === 'chainThrow');
    if (lever.state.active) { if (tap.state.active) { lentGuard = tap.guard; lentUp = tap.weight; tap.drop(); } return false; }
    if (down || style === 'shield' || disposed) { if (tap.state.active) tap.drop(); return false; }
    if (cut && (result.actionId != null || result.staggered)) {
      tapNow.id = result.actionId ?? result.cutId; tapNow.cut = cut; tapNow.tap = result.state; tapNow.share = clamp((result.clipTime ?? 0) / (durations?.[result.state] || (result.state === 'slash' ? 1.5 : 3)), 0, 1);
      tapOn = true;
    } else tapHolds = !result?.moving && result?.state === 'idle' && (ctrl?.comboRemaining ?? 0) > 0 && isEligible();
    return tapOn;
  }

  // Called in main.js right BEFORE animator.update() to restore bone overlays!
  function restore() {
    biomech?.restore();
  }

  // Called when warriorScabbard finishes an attack-button draw! Returns true if consumed.
  function consumeAttackDraw(readyDraw) {
    if (!isEligible()) return false;
    const act = pendingDrawAction;
    pendingDrawAction = null;
    if (act?.kind === 'thrust') {
      lever.triggerThrust({ inBind: getInBind() });
      return true;
    }
    if (readyDraw === 'hold') {
      if (resumeDeferredPress()) return true;
      lever.triggerGuard('zwerch_hub', { keepHolding: false });
      return true;
    }
    cancelPointer();
    const dop = getDoppelganger?.();
    if (dop?.active && dop.tryExecute?.()) return true;
    onTapAttack?.();
    return true;
  }

  // The cut that is on, the guard held after it, or the way down from there.
  function poseTap(bio, actor) {
    if (!tapOn && !tap.state.active) return;
    const p = actor.position, dop = getDoppelganger?.(), battle = getBattle?.();
    tapBody.x = p.x; tapBody.z = p.z; tapBody.yaw = actor.rotation.y; tapBody.size = bio.bodyScale || 1;
    walkState.blend = 0; walkState.sprintBlend = 0; walkState.useClipRun = false;
    posing.leverState = tap.show(tapDt, tapOn ? tapNow : null, tapHolds, tapBody);
    if (posing.leverState && (dop?.active || battle?.combatCount > 0)) posing.targetWorldPos = findCombatTargetWorld(actor);
    tapBody.ahead = 0;
  }
  function trailTap(bio) {
    const s = tap.state, m = bio.metrics; if (!tap.cutting || s.phase < 0.2 || s.phase > 0.84) return;
    trailBlade[0][0] = m.guardWorld.x; trailBlade[0][1] = m.guardWorld.y; trailBlade[0][2] = m.guardWorld.z; trailBlade[1][0] = m.tipWorld.x; trailBlade[1][1] = m.tipWorld.y; trailBlade[1][2] = m.tipWorld.z;
    trailPrev[0][0] = m.prevGuardWorld.x; trailPrev[0][1] = m.prevGuardWorld.y; trailPrev[0][2] = m.prevGuardWorld.z; trailPrev[1][0] = m.prevTipWorld.x; trailPrev[1][1] = m.prevTipWorld.y; trailPrev[1][2] = m.prevTipWorld.z;
    trailSample.actionId = 940000 + s.strikeId; trailSample.elapsed = s.phase; trailSample.powerTier = s.tapCut?.tap === 'attack' ? 2 : 1; trailSample.activeCut = s.activeCut; trailSample.pierces = trailSample.finishes = false; trailValid = true;
  }
  // What the pose is built from, rewritten each frame.
  const posing = { leverState: null, floorY: 0, targetWorldPos: null, walk: walkState, bindPull: null, oneHanded: false };
  // Called inside onAfterAnimationsObservable AFTER warriorScabbard.update()!
  function applyAfterAnim(attackBonus, dimensions) {
    const actor = getPlayer?.();
    const ls = lever.state;
    const bio = ensureBiomech();
    if (!bio || !actor) return null;
    const scab = getScabbard?.();
    if (!scab?.swordInScabbard) {
      const wantScale = scab?.combatSwordScale ?? 1.15;
      if (Math.abs(bio.swordScale - wantScale) > 1e-4) bio.setSwordScale(wantScale);
    }
    if (!ls.active || !isEligible()) {
      trailValid = false; lentGuard = null;
      posing.leverState = posing.targetWorldPos = posing.bindPull = null; posing.oneHanded = false; posing.floorY = actor.position.y;
      if (!ls.active) poseTap(bio, actor);
      bio.apply(posing);
      if (posing.leverState) trailTap(bio);
      return null;
    }
    const dop = getDoppelganger?.();
    const battle = getBattle?.();
    const tgt = (dop?.active || (battle?.combatCount > 0)) ? findCombatTargetWorld(actor) : null;
    posing.leverState = takenOver(ls);
    posing.floorY = actor.position.y;
    posing.targetWorldPos = tgt;
    posing.bindPull = dop?.active ? dop.playerBindPull : null;
    posing.oneHanded = style === 'shield';
    bio.apply(posing);

    const m = bio.metrics;
    const tr = ls.transition;
    const pTier = tr?.powerTier ?? 1;
    // Update purely visual Style A sword trail sample during active cuts/thrusts/executions (exclude wrestle grapple)
    const showSweep = (ls.mode === 'lever_move' && (tr?.isStrike || ls.activeCut) && tr?.arcStyle !== 'wrestle_throw') || ls.activeCut;
    if (showSweep) {
      trailBlade[0][0] = m.guardWorld.x; trailBlade[0][1] = m.guardWorld.y; trailBlade[0][2] = m.guardWorld.z;
      trailBlade[1][0] = m.tipWorld.x; trailBlade[1][1] = m.tipWorld.y; trailBlade[1][2] = m.tipWorld.z;
      trailPrev[0][0] = m.prevGuardWorld.x; trailPrev[0][1] = m.prevGuardWorld.y; trailPrev[0][2] = m.prevGuardWorld.z;
      trailPrev[1][0] = m.prevTipWorld.x; trailPrev[1][1] = m.prevTipWorld.y; trailPrev[1][2] = m.prevTipWorld.z;
      trailSample.actionId = 900000 + ls.strikeId;
      trailSample.elapsed = ls.phase;
      trailSample.powerTier = (tr?.arcStyle === 'thrust' || tr?.arcStyle === 'execute_neck') ? Math.max(pTier, 3) : pTier;
      trailSample.activeCut = !!ls.activeCut;
      trailSample.finishes = tr?.arcStyle === 'execute_neck';
      trailSample.pierces = tr?.arcStyle === 'thrust' || trailSample.finishes;
      trailValid = true;
    } else {
      trailValid = false;
    }

    // Build main-game compatible strike sample whenever cutting/thrusting so ALL monsters & scenery react!
    if (!ls.activeCut) return null;
    const baseDmg = guardCutDamage(tr);
    const isFromVomTag = ls.fromGuard === 'vom_tag';
    const isHeavyStrike = Boolean(pTier >= 3 || tr?.heavy || tr?.arcStyle === 'thrust' || tr?.arcStyle === 'execute_neck' || tr?.arcStyle === 'spin_cleave');
    const boosted = boostSwordStrike({ id: tr?.kind ?? 'longsword', damage: baseDmg, heavy: isHeavyStrike, interruptsBoss: isHeavyStrike }, attackBonus);
    strikeWindow.id = boosted.id;
    strikeWindow.damage = boosted.damage;
    strikeWindow.heavy = isHeavyStrike;
    // Only skills originating from Vom Tag (12 o'clock) knock enemies down; other heavy skills still shove back cleanly without knockdown.
    strikeWindow.noKnockdown = !isFromVomTag;
    strikeWindow.roof = isFromVomTag; // blade-rules.js: what the blow does besides its damage
    strikeWindow.interruptsBoss = isHeavyStrike;
    strikeBlade[0][0] = m.guardWorld.x; strikeBlade[0][1] = m.guardWorld.y; strikeBlade[0][2] = m.guardWorld.z;
    strikeBlade[1][0] = m.tipWorld.x; strikeBlade[1][1] = m.tipWorld.y; strikeBlade[1][2] = m.tipWorld.z;
    strikePrev[0][0] = m.prevGuardWorld.x; strikePrev[0][1] = m.prevGuardWorld.y; strikePrev[0][2] = m.prevGuardWorld.z;
    strikePrev[1][0] = m.prevTipWorld.x; strikePrev[1][1] = m.prevTipWorld.y; strikePrev[1][2] = m.prevTipWorld.z;
    const heading = actor.rotation.y;
    const reach = hitScale.playerStrike ?? 1;
    strikeAxis[0] = Math.cos(heading); strikeAxis[1] = 0; strikeAxis[2] = -Math.sin(heading);
    strikeLateral.halfWidth = 0.32 * (dimensions?.ratio ?? 1) * reach;
    strikeSample.actionId = 900000 + ls.strikeId;
    strikeSample.elapsed = ls.phase;
    strikeSample.bladeRadius = (dimensions?.bladeRadius ?? 0.12) * reach;
    strikeSample.powerTier = pTier;
    if (tr?.radialRadius > 0) {
      radialOrigin.x = actor.position.x; radialOrigin.y = actor.position.y; radialOrigin.z = actor.position.z;
      radialRadiusNow = tr.radialRadius * reach;
      strikeSample.radialAttack = spinRadialAttack;
    } else {
      radialRadiusNow = 0;
      strikeSample.radialAttack = null;
    }

    // Directional Sword Wave trigger (when player has learned the Sword Wave passive):
    // fires ONCE per strike right as the blade sweeps through the strike core, tilted to match the swing plane!
    if (tr?.isStrike && tr.arcStyle !== 'wrestle_throw') {
      const winStart = tr.activeWindow?.[0] ?? 0.22;
      const winEnd = tr.activeWindow?.[1] ?? 0.74;
      const releasePhase = winStart + (winEnd - winStart) * 0.28;
      const isThrust = tr.arcStyle === 'thrust' || tr.arcStyle === 'execute_neck';
      const shouldFire = ls.strikeId !== lastWaveStrikeId && ls.phase >= releasePhase;
      if (shouldFire) lastWaveStrikeId = ls.strikeId;
      waveSpec.actionId = strikeSample.actionId;
      waveSpec.windowId = strikeWindow.id;
      waveSpec.fire = shouldFire;
      waveSpec.damage = strikeWindow.damage;
      waveSpec.heavy = pTier >= 3 || isThrust;
      waveSpec.thrust = isThrust;
      waveSpec.roll = shouldFire
        ? computeLongswordWaveRoll(m.tipWorld, m.prevTipWorld, heading, ls.fromGuard, ls.toGuard, isThrust)
        : 0;
      strikeSample.wave = waveSpec;
    } else {
      strikeSample.wave = null;
    }
    return strikeSample;
  }

  // Whether the guard held now would turn a blow along this line (the mark on the foe turns blue).
  function meetsLine(line) {
    const s = lever.state;
    return Boolean(style !== 'shield' && line && s.active && !(s.mode === 'lever_move' && s.transition?.isStrike && !s.transition.answers) && guardMeetsLine(s.currentGuard, line));
  }

  function evaluateIncomingHit({ foe = null, source = null, grab = false, ignoresGuard = false, line = null } = {}) {
    const actor = getPlayer?.();
    const ctrl = getController?.();
    const res = evaluateSwordParry({
      eligible: Boolean(isEligible()),
      lsState: lever.state,
      guardChangeAge: lever.state.guardChangeAge ?? 99,
      clashCooldown,
      playerPos: actor?.position ?? null,
      playerYaw: actor?.rotation?.y ?? 0,
      sourcePos: source ?? foe?.actor?.position ?? null,
      grab: !!grab,
      ignoresGuard: !!ignoresGuard,
      stamina: Number.isFinite(ctrl?.stamina) ? ctrl.stamina : 100,
      line: style === 'shield' ? null : line,
      neverBroken: foe?.combatProfile?.breaksGuard === false,
    }, parryOutScratch);
    if (res.outcome === 'timing_parry' || res.outcome === 'clash_parry') {
      if (res.outcome === 'clash_parry' && res.reason !== 'answering_cut') clashCooldown = SWORD_PARRY_CONFIG.clashCooldownSec;
      parryFlashRemain = 0.45;
      lever.clearStrikeCooldown();
    } else if (res.outcome === 'guard_break') {
      lever.applyDeflect('alber', { staggerSec: 0.35, wide: true, blowDown: true });
    }
    const m = biomech?.metrics;
    let point = null;
    if (m?.guardWorld && m?.tipWorld && Number.isFinite(m.guardWorld.x) && Number.isFinite(m.tipWorld.x)) {
      bladeMidScratch.x = (m.guardWorld.x + m.tipWorld.x) * 0.5;
      bladeMidScratch.y = (m.guardWorld.y + m.tipWorld.y) * 0.5;
      bladeMidScratch.z = (m.guardWorld.z + m.tipWorld.z) * 0.5;
      point = bladeMidScratch;
      // The way of her blade, hilt to point: the edges drag along it (looks only).
      bladeWayScratch.x = m.tipWorld.x - m.guardWorld.x; bladeWayScratch.y = m.tipWorld.y - m.guardWorld.y; bladeWayScratch.z = m.tipWorld.z - m.guardWorld.z;
    }
    return {
      outcome: res.outcome,
      reason: res.reason,
      damageScale: res.damageScale,
      staminaDelta: res.staminaDelta,
      point,
      way: point ? bladeWayScratch : null,
    };
  }

  function reset() {
    wasRolling = false;
    dropStance = false; releaseKeyAttack(false);
    lastWaveStrikeId = -1;
    savedGuardForDodge = null;
    clashCooldown = 0;
    parryFlashRemain = 0;
    cancelPointer();
    lever.reset();
    tap.drop(); lentGuard = null; tapOn = tapHolds = false;
    trailValid = false;
    biomech?.restore();
    walkState.blend = 0; walkState.sprintBlend = 0; walkState.useClipRun = false;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    abort.abort();
    watcher?.disconnect();
    attackBtn?.classList.remove('has-blade-band', 'is-blade-open');
    cancelPointer();
    const ctrl = getController?.(); if (ctrl?.cutOf === cutOf) ctrl.cutOf = null;
    tap.drop();
    biomech?.dispose?.();
    biomech = null;
    padHost.remove();
  }

  return {
    invalidateAnchor,
    get active() { return Boolean(lever.state.active && isEligible()); },
    get eligible() { return Boolean(isEligible()); },
    // both hands on the hilt and this file's pose on her body: a guard, a cut out of the ring, or the normal attack
    get holds() { return Boolean(lever.state.active && isEligible() || tap.state.active || tapOn); },
    // how far it is up in both hands, 0..1 (what she stands in under it: warrior-scabbard.js)
    get raised() { return lever.state.active ? lever.state.weight : tap.weight; },
    get tap() { return tap; },
    tapBeforeAnim,
    // how far her step at the foe still goes (main.js strikeLungeStep)
    goesAhead(metres) { tapBody.ahead = metres > 0 ? metres : 0; },
    get sprintingInStance() { return Boolean(lever.state.active && walkState.useClipRun); },
    get useLowerWalkClip() { return Boolean(lever.state.active && walkState.useClipRun); },
    get lowerWalkTimeScale() { return walkState.clipTimeScale; },
    get walkMode() { return walkState.mode; },
    get lever() { return lever; },
    get biomech() { return biomech; },
    get state() { return lever.state; },
    get walkState() { return walkState; },
    get visualTrailSample() { return trailValid ? trailSample : null; },
    get isInClashOrBind() { return Boolean(getInBind() || lever.state.mode === 'lever_clash'); },
    get isGuardingBlade() {
      if (!lever.state.active || !isEligible()) return false;
      const g = GUARDS[lever.state.currentGuard];
      return Boolean(g?.defends || lever.state.currentGuard === 'zwerch_hub');
    },
    isFinisherActive,
    prepareForFinisher,
    keyAttack,
    get style() { return style; },
    meetsLine,
    evaluateIncomingHit,
    cancelForDodge() {
      // Remember the active medieval guard so it resumes smoothly the instant the roll finishes!
      if (lever.state.active) {
        savedGuardForDodge = lever.state.currentGuard;
        savedDodgeNx = lever.state.leverNx ?? 0;
        savedDodgeNy = lever.state.leverNy ?? 0;
      }
      wasRolling = true;
      // Preserve active mouse/touch hold if the player tapped Shift while holding left-click!
      if (leverPointerId === null) cancelPointer();
      lever.cancelForDodge();
      tap.drop(); lentGuard = null;
    },
    stepBeforeAnim,
    restore,
    consumeAttackDraw,
    applyAfterAnim,
    reset,
    dispose,
  };
}
