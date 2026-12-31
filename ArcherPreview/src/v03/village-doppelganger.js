// MoonForest 0.4 Village Doppelganger Swordsmanship Sparring Duel.
// Started by talking to Sword Instructor Baltan (foster-father) in the Village.
// Reuses the identical warrior-v3 model, drawn as an ink shadow (ink-shadow-look.js) + left-hip scabbard +
// royal cape collision + full Liechtenauer 8-guard duel AI & sharp-on-sharp Blade Binding!

import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer.js';
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader.js';
import { CharacterAnimator } from '../animation.js';
import { configurePlayerSize } from '../player-dimensions.js';
import { applyCharacterSurfaceStyle } from '../character-style.js';
import { attachCharacterOutlines } from '../character-outlines.js';
import { createCapeTuner } from '../motion-review/cape-tuner.js';
import { wantsNewRika } from './rika-new/flag.js';
import { createCombatReactionPose, REACTION_DURATIONS, warpGetUpTime, warpKnockdownTime } from '../motion-review/combat-reaction-pose.js';
import { createWarriorScabbard, SWORD_COMBAT_LENGTH_SCALE } from './warrior-scabbard.js';
import { createSwordTrailV03 } from './sword-trail-v03.js';
import { createLongswordBiomechanics } from '../longsword-review/longsword-biomechanics.js';
import { createBladeBindPhysics } from '../longsword-review/blade-bind-physics.js';
import { createTapStance } from '../longsword-review/tap-cuts.js';
import { createDuelRival, guardName, rivalLevelName, rivalLevelNote, RIVAL_DIFFICULTIES, RIVAL_DIFFICULTY_ORDER } from '../longsword-review/duel-rival.js';
import { loadTrackedContainer } from '../map-container.js';
import { blockBodies } from './body-block.js';
import { RING, ringBeside } from './sparring-ring.js';
import { careForClips } from './joint-care.js';
import { t } from './i18n.js';
import { createInkShadowLook } from './ink-shadow-look.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));

const STYLE_ID = 'v03-doppelganger-style';
// The bout has its own health, stamina and words: they take the top-left corner, and the everyday vitals, gold, quest
// panel and tips step aside while it runs (html[data-v03-sparring]), so nothing is shown twice or drawn under it. The
// width stops short of the tools and the minimap at the right. HUD editor: hud-layout.js 'sparring'.
const STYLE_CSS = `
html[data-v03-sparring]:not(:has(#app[data-hud-editing])) :is(#player-hud,#gold-balance,.v03-quest,.v03-tip,.v03-hint,.v03-banner){visibility:hidden!important}
.v03-dop-hud{position:fixed;top:max(10px,env(safe-area-inset-top));left:max(12px,env(safe-area-inset-left));z-index:28;display:flex;flex-direction:column;align-items:flex-start;gap:5px;pointer-events:none;width:min(600px,calc(100vw / var(--v03-ui,1) - env(safe-area-inset-left) - env(safe-area-inset-right) - 312px))}
html[data-v03-zoom] .v03-dop-hud{zoom:var(--v03-ui,1)}
.v03-dop-hud[hidden]{display:none!important}
.v03-dop-bar{box-sizing:border-box;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:10px;width:100%;padding:6px 12px;border-radius:var(--mf-radius-lg,6px);background:var(--mf-panel,rgba(12,16,22,.86));border:1px solid var(--mf-line-mid,rgba(235,212,150,.32));box-shadow:0 4px 14px rgba(0,0,0,.4);color:#f3ebd6;font:600 13px/1.2 var(--v03-font,system-ui,sans-serif)}
.v03-dop-side{display:flex;flex-direction:column;gap:3px;min-width:0}
.v03-dop-lbl{display:flex;justify-content:space-between;gap:6px;white-space:nowrap}
.v03-dop-lbl>span{flex:none}
.v03-dop-lbl>[data-dop-name]{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}
.v03-dop-track{height:7px;border-radius:4px;background:rgba(255,255,255,.14);overflow:hidden}
.v03-dop-fill-p{height:100%;background:linear-gradient(90deg,#6fd38a,#a8e890);transition:width .08s}
.v03-dop-fill-r{height:100%;background:linear-gradient(90deg,#e06753,#f29e74);margin-left:auto;transition:width .08s}
.v03-dop-stam-row{display:flex;align-items:center;gap:5px}
.v03-dop-stam-row.is-right{flex-direction:row-reverse}
.v03-dop-stam{flex:1;height:5px;border-radius:3px;background:rgba(255,255,255,.14);overflow:hidden}
.v03-dop-stam>i{display:block;height:100%;background:linear-gradient(90deg,#e8b948,#ffe07a);transition:width .07s}
.v03-dop-stam.is-right>i{margin-left:auto;background:linear-gradient(90deg,#ffe07a,#e8b948)}
.v03-dop-stam.is-low>i{background:linear-gradient(90deg,#e05a47,#ff9676)}
.v03-dop-stam.is-recovering>i{background:linear-gradient(90deg,#68d8c8,#b6f4e4)}
.v03-dop-stam-val{font:inherit;line-height:1;color:#ffe69a;min-width:46px;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.v03-dop-stam-row.is-right .v03-dop-stam-val{text-align:left}
.v03-dop-poise{height:2.5px;border-radius:2px;background:rgba(255,255,255,.08);overflow:hidden}
.v03-dop-poise>i{display:block;height:100%;background:#96b8dc;transition:width .08s}
.v03-dop-poise.is-right>i{margin-left:auto}
.v03-dop-pill{padding:3px 9px;border-radius:999px;border:1px solid transparent;background:rgba(255,255,255,.1);font-size:13px;white-space:nowrap;font-variant-numeric:tabular-nums}
.v03-dop-pill.is-bound{background:rgba(242,208,114,.28);color:#fff2be;border-color:rgba(255,230,140,.6)}
.v03-dop-actions{display:flex;flex-wrap:wrap;gap:5px}
.v03-dop-btn{pointer-events:auto;min-height:28px;padding:3px 10px;border-radius:var(--mf-radius,4px);border:1px solid var(--mf-line-mid,rgba(235,212,150,.4));background:var(--mf-panel-raised,rgba(30,36,44,.9));color:#f5ebd0;font:600 13px/1.2 var(--v03-font,system-ui,sans-serif);cursor:pointer;touch-action:manipulation}
.v03-dop-btn:hover{border-color:#f2dc9c}
.v03-dop-btn.is-exit{border-color:rgba(235,118,104,.55);color:#ffd4ce}
.v03-dop-banner{box-sizing:border-box;padding:5px 12px;border-radius:var(--mf-radius-lg,6px);background:rgba(14,18,24,.78);border:1px solid rgba(235,212,150,.28);color:#f5ebd0;font:600 13px/1.35 var(--v03-font,system-ui,sans-serif);text-align:left;max-width:100%;overflow-wrap:anywhere}
.v03-dop-banner.is-bind{border-color:#f2d072;color:#fff3bf}
.v03-dop-banner.is-counter{border-color:#7be0a2;color:#d6ffdf}
.v03-dop-banner.is-warn{border-color:#f07864;color:#ffd8d0}
@media (pointer:coarse){.v03-dop-btn{min-height:44px;padding:3px 12px}}
/* A narrow upright window has no room beside the tools: the bout's bars go under them. */
@media (max-width:600px){.v03-dop-hud{top:calc(max(10px,env(safe-area-inset-top)) + 54px);width:calc(100vw / var(--v03-ui,1) - env(safe-area-inset-left) - env(safe-area-inset-right) - 24px)}}
`;

export const DOPPELGANGER_MAX_HP = 500; // 5x sparring HP (500 vs 500) for extended medieval fencing bouts!

export function createVillageDoppelganger({
  doc,
  root,
  getWorld,
  getPlayer,
  getController,
  getBattle,
  getLongsword,
  constrainPlayer,
  playSound,
  showDamageNumber,
  flashPoint,
  toast,
  onHudChange = () => {},
  swordTrails = () => true, // the player's setting for the trail of a blade
}) {
  if (!doc.getElementById(STYLE_ID)) {
    const st = doc.createElement('style');
    st.id = STYLE_ID;
    st.textContent = STYLE_CSS;
    doc.head.appendChild(st);
  }

  const bindPhysics = createBladeBindPhysics();
  const rival = createDuelRival({ maxHp: DOPPELGANGER_MAX_HP });

  const playerBindPull = {
    get active() { return bindPhysics.state.active; },
    guardPull: bindPhysics.state.playerGuardPull,
    tipPull: bindPhysics.state.playerTipPull,
    contactTarget: bindPhysics.state.playerContactTarget,
  };
  const rivalBindPull = {
    get active() { return bindPhysics.state.active; },
    guardPull: bindPhysics.state.rivalGuardPull,
    tipPull: bindPhysics.state.rivalTipPull,
    contactTarget: bindPhysics.state.rivalContactTarget,
  };

  // ---------------- Build Duel HUD ----------------
  const hud = doc.createElement('div');
  hud.id = 'v03-doppelganger-hud';
  hud.className = 'v03-dop-hud';
  hud.dataset.ui = '';
  hud.hidden = true;
  hud.innerHTML = `
    <div class="v03-dop-bar">
      <div class="v03-dop-side">
        <div class="v03-dop-lbl"><span data-dop-name data-dop-p-guard></span><span data-dop-p-hp>500</span></div>
        <div class="v03-dop-track"><div class="v03-dop-fill-p" data-dop-p-bar style="width:100%"></div></div>
        <div class="v03-dop-stam-row"><div class="v03-dop-stam" data-dop-p-stam-wrap><i data-dop-p-stam style="width:100%"></i></div><span class="v03-dop-stam-val" data-dop-p-stam-val></span></div>
        <div class="v03-dop-poise"><i data-dop-p-poise style="width:100%"></i></div>
      </div>
      <span class="v03-dop-pill" data-dop-pill></span>
      <div class="v03-dop-side">
        <div class="v03-dop-lbl"><span data-dop-r-hp>500</span><span data-dop-name data-dop-r-guard></span></div>
        <div class="v03-dop-track"><div class="v03-dop-fill-r" data-dop-r-bar style="width:100%"></div></div>
        <div class="v03-dop-stam-row is-right"><div class="v03-dop-stam is-right" data-dop-r-stam-wrap><i data-dop-r-stam style="width:100%"></i></div><span class="v03-dop-stam-val" data-dop-r-stam-val></span></div>
        <div class="v03-dop-poise is-right"><i data-dop-r-poise style="width:100%"></i></div>
      </div>
    </div>
    <div class="v03-dop-actions">
      <button type="button" class="v03-dop-btn" data-dop-diff></button>
      <button type="button" class="v03-dop-btn" data-dop-reset></button>
      <button type="button" class="v03-dop-btn is-exit" data-dop-exit></button>
    </div>
    <div class="v03-dop-banner" data-dop-banner></div>
  `;
  root.appendChild(hud);

  const elPGuard = hud.querySelector('[data-dop-p-guard]');
  const elPHp = hud.querySelector('[data-dop-p-hp]');
  const elPBar = hud.querySelector('[data-dop-p-bar]');
  const elPStamWrap = hud.querySelector('[data-dop-p-stam-wrap]');
  const elPStam = hud.querySelector('[data-dop-p-stam]');
  const elPStamVal = hud.querySelector('[data-dop-p-stam-val]');
  const elPPoise = hud.querySelector('[data-dop-p-poise]');
  const elRGuard = hud.querySelector('[data-dop-r-guard]');
  const elRHp = hud.querySelector('[data-dop-r-hp]');
  const elRBar = hud.querySelector('[data-dop-r-bar]');
  const elRStamWrap = hud.querySelector('[data-dop-r-stam-wrap]');
  const elRStam = hud.querySelector('[data-dop-r-stam]');
  const elRStamVal = hud.querySelector('[data-dop-r-stam-val]');
  const elRPoise = hud.querySelector('[data-dop-r-poise]');
  const elPill = hud.querySelector('[data-dop-pill]');
  const elBanner = hud.querySelector('[data-dop-banner]');
  const btnDiff = hud.querySelector('[data-dop-diff]');
  const btnReset = hud.querySelector('[data-dop-reset]');
  const btnExit = hud.querySelector('[data-dop-exit]');

  let active = false;
  let starting = false;
  let disposed = false;
  let ownerScene = null;
  let rivalContainer = null;
  let rivalRoot = null;
  let rivalAnimator = null;
  let rivalBiomech = null;
  // Its plain attack: the player's own four cuts from guard to guard (tap-cuts.js), both hands on the hilt.
  const rivalTap = createTapStance(), rivalTapNow = { id: 0, cut: null, tap: 'slash', share: 0 }, standing = { blend: 0, phase: 0, mode: 'walk_fb', stride: 0.34, localFwd: 0, localRight: 0, useClipRun: false, sprintBlend: 0 };
  const rivalTapBody = { x: 0, z: 0, yaw: 0, size: 1, ahead: 0, ankles: out => rivalBiomech.anklesNow(out) };
  function rivalPose(dt, state) {
    if (state?.active || rival.rivalLife.state !== 'alive') { rivalTap.drop(); return rival.rivalLife.state === 'alive' ? state : null; }
    const on = !!(state?.tapAttack && state.tapCut); if (!on && !rivalTap.state.active) return state;
    rivalTapNow.id = state.tapActionId; rivalTapNow.cut = state.tapCut; rivalTapNow.tap = state.tapState; rivalTapNow.share = state.tapShare;
    rivalTapBody.x = rival.pos.x; rivalTapBody.z = rival.pos.z; rivalTapBody.yaw = rival.yaw; rivalTapBody.size = rivalBiomech.bodyScale || 1;
    return rivalTap.show(dt, on ? rivalTapNow : null, !!state?.tapHolds && rival.walkState.blend < 0.15, rivalTapBody) ?? state;
  }
  let rivalScabbard = null;
  let rivalCape = null;
  let rivalDouble = null;
  const rivalDoubleFrame = { y: 0, state: null, roll: null, down: false, clip: 'knockdown', time: 0, moving: false };
  let rivalReaction = null;
  let rivalInk = null;
  const rivalInkFrame = { striking: false, vfx: null };
  let rivalNeckNode = null;
  let rivalSpineNode = null;
  let savedSpineQuat = null;
  const flinchAxis = new Vector3(1, 0, 0);
  const flinchQuat = new Quaternion();
  let playerKnockX = 0;
  let playerKnockZ = 0;
  let lastRoundResetSeq = 0;
  let floorRing = null;
  let rivalTrail = null;
  let trailClock = 0;
  const rTrailBlade = [[0, 0, 0], [0, 0, 0]];
  const rTrailPrev = [[0, 0, 0], [0, 0, 0]];
  const rTrailSample = { contacts: [{ blade: rTrailBlade, previous: rTrailPrev }] };
  let savedPlayerHp = null;
  let lastClassicHitActionId = -1;
  let hitstopRemain = 0;
  let playerRecoverTimer = 0;
  let playerDefeatTriggered = false;
  let playerKnockdownStarted = false;
  let arenaCenterX = 3.5;
  let arenaCenterZ = -1.2;
  // Baltan in his chair: {x,z,yaw,watch(at)} from story.js, let go when the bout ends (he belongs to the map).
  let watcher = null;
  const seatBody = [0, 0, RING.seat];
  const middle = { x: 0, z: 0 };
  const betweenThem = () => {
    const player = getPlayer?.();
    middle.x = player ? (player.position.x + rival.pos.x) / 2 : rival.pos.x;
    middle.z = player ? (player.position.z + rival.pos.z) / 2 : rival.pos.z;
    return middle;
  };
  const finisherState = { kind: null, triggered: false, targetX: 0, targetZ: 0 };
  const vNeckWorld = new Vector3();
  const vBeforeRival = new Vector3();
  const vHitPos = new Vector3();
  // What the HUD shows now, as the values behind the words: t() runs only when one of them changes.
  const hudCache = {};
  const forgetHud = () => Object.assign(hudCache, { pHp: -1, rHp: -1, pStam: -1, rStam: -1, rRec: false, pPoise: -1, rPoise: -1, pGuard: '', rGuard: '', bound: null, pill: -1, banner: '', bannerCls: '' });
  function labelHud() {
    forgetHud();
    btnDiff.textContent = t('spar.levelButton', { level: rivalLevelName(rival.difficulty) });
    btnReset.textContent = t('spar.reset');
    btnExit.textContent = t('spar.exit');
    elPGuard.textContent = t('spar.meDuel');
    elRGuard.textContent = t('spar.double');
    elPill.textContent = '';
    elBanner.textContent = t('spar.title');
  }
  function showHud(on) {
    if (hud.hidden === !on) return;
    hud.hidden = !on;
    if (on) doc.documentElement.dataset.v03Sparring = ''; else delete doc.documentElement.dataset.v03Sparring;
    try { onHudChange(); } catch { /* the saved place is taken at the next layout pass */ }
  }

  // Unified Style A calligraphic steel sparks via shared 1-DC pooled particle system (replaces 24 legacy CreateBox meshes).
  function emitSparks(origin, count = 16, speedMul = 1.0, { gold = true, parry = false, clash = false } = {}) {
    if (!origin) return;
    const v03 = getWorld?.()?.v03;
    if (parry && v03?.swordParrySparks) {
      v03.swordParrySparks(origin, { clash });
    } else {
      v03?.emitSteelSparks?.(origin, { count, speedMul, gold });
    }
  }

  // Without a ring in front of Baltan (sparring-ring.js): a clear open spot near the origin / the player with comfortable sparring distance (~3.7m), so duels NEVER start mid-swing!
  function findSafeSparringSpots(world, playerPos, origin) {
    const nav = world?.navigation;
    const base = origin ?? playerPos ?? { x: 4.0, z: -1.2 };
    const candidates = [
      [base.x - 0.8, base.z, base.x - 4.5, base.z],
      [base.x - 0.6, base.z - 1.2, base.x - 4.3, base.z - 1.2],
      [base.x - 0.6, base.z + 1.4, base.x - 4.3, base.z + 1.4],
      [playerPos.x, playerPos.z, playerPos.x - 3.7, playerPos.z],
      [playerPos.x, playerPos.z, playerPos.x, playerPos.z + 3.7],
      [playerPos.x, playerPos.z, playerPos.x, playerPos.z - 3.7],
      [playerPos.x, playerPos.z, playerPos.x + 3.7, playerPos.z],
      [playerPos.x, playerPos.z, playerPos.x - 2.9, playerPos.z],
      [playerPos.x, playerPos.z, playerPos.x, playerPos.z + 2.9],
    ];
    for (const [px, pz, rx, rz] of candidates) {
      const p = { x: px, z: pz }, r = { x: rx, z: rz };
      if (!nav?.free || (nav.free(p, 0.52) && nav.free(r, 0.52) && nav.segmentClear?.(p, r, 0.35) !== false)) {
        return { p, r };
      }
    }
    const yaw = getPlayer?.()?.rotation?.y ?? 0;
    return {
      p: { x: playerPos.x, z: playerPos.z },
      r: { x: playerPos.x + Math.sin(yaw) * 3.6, z: playerPos.z + Math.cos(yaw) * 3.6 },
    };
  }

  function placeDuelists(world, { keepPlayerPos = false } = {}) {
    const player = getPlayer?.();
    if (!player || !rivalRoot) return;
    const prevRivalX = rival.pos.x;
    const prevRivalZ = rival.pos.z;
    let spots = null;
    if (!keepPlayerPos) {
      spots = ringBeside(watcher, world?.navigation, player.position) ?? findSafeSparringSpots(world, player.position, { x: arenaCenterX, z: arenaCenterZ });
      player.position.x = spots.p.x;
      player.position.z = spots.p.z;
      world?.terrain?.place?.(player.position);
    }

    rival.reset();
    rivalTap.drop();
    lastRoundResetSeq = rival.roundResetSeq;
    const ctrl = getController?.();
    if (ctrl && Number.isFinite(ctrl.maxStamina)) ctrl.stamina = ctrl.maxStamina;
    if (ctrl?.knockedDown && playerDefeatTriggered) {
      ctrl.action = null;
      ctrl.state = 'idle';
    }
    if (keepPlayerPos) {
      // Keep the player's exact position untouched; only ensure the rival keeps clean sparring spacing if overlapping.
      rival.pos.set(prevRivalX, player.position.y, prevRivalZ);
      const rx = rival.pos.x - player.position.x, rz = rival.pos.z - player.position.z;
      const rd = Math.hypot(rx, rz);
      if (rd < 1.8) {
        const dirX = rd > 1e-4 ? rx / rd : Math.sin(player.rotation.y);
        const dirZ = rd > 1e-4 ? rz / rd : Math.cos(player.rotation.y);
        vBeforeRival.copyFrom(rival.pos);
        rival.pos.x = player.position.x + dirX * 2.2;
        rival.pos.z = player.position.z + dirZ * 2.2;
        world?.navigation?.constrain?.(rival.pos, vBeforeRival, 0.45);
      }
      world?.terrain?.place?.(rival.pos);
      rival.yaw = Math.atan2(player.position.x - rival.pos.x, player.position.z - rival.pos.z);
    } else {
      rival.pos.set(spots.r.x, 0, spots.r.z);
      world?.terrain?.place?.(rival.pos);
      rival.yaw = Math.atan2(player.position.x - rival.pos.x, player.position.z - rival.pos.z);
      player.rotation.y = Math.atan2(rival.pos.x - player.position.x, rival.pos.z - player.position.z);
    }

    rivalRoot.position.copyFrom(rival.pos);
    rivalRoot.rotation.y = rival.yaw;
    if (floorRing) {
      floorRing.position.set(rival.pos.x, rival.pos.y + 0.02, rival.pos.z);
    }
    bindPhysics.reset();
    rivalTrail?.clear?.();
    rivalCape?.reset();
    rivalScabbard?.resetPeaceful({ combat: true });
    finisherState.kind = null;
    finisherState.triggered = false;
    playerRecoverTimer = 0;
    playerDefeatTriggered = false;
    playerKnockdownStarted = false;
    hitstopRemain = 0;
    playerKnockX = 0;
    playerKnockZ = 0;
  }

  function triggerPlayerDefeatKnockdown() {
    if (playerDefeatTriggered) return;
    playerDefeatTriggered = true;
    playerRecoverTimer = 0;
    finisherState.kind = null;
    finisherState.triggered = false;
    bindPhysics.reset();
    getLongsword?.()?.reset?.();
    const ctrl = getController?.();
    playerKnockdownStarted = Boolean(ctrl?.knockdown?.());
    const player = getPlayer?.();
    if (player) playSound?.('player_hit', { position: player.position, volume: 0.85 });
    rival.stats.lastBanner = t('spar.lost');
    rival.stats.bannerTone = 'warn';
  }

  function readRivalNeckWorld(out) {
    if (rivalNeckNode && !rivalNeckNode.isDisposed?.()) {
      rivalNeckNode.computeWorldMatrix(true);
      out.copyFrom(rivalNeckNode.getAbsolutePosition());
      return out;
    }
    out.set(rival.pos.x, rival.pos.y + 0.24, rival.pos.z);
    return out;
  }

  async function spawnRivalActor(world) {
    const scene = world.scene;
    const base = new URL(`${import.meta.env.BASE_URL}assets/`, doc.defaultView?.location?.href ?? globalThis.location?.href);
    const config = await fetch(new URL('warrior-v3-mobile2k.json', base)).then(r => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    });
    const modelUrl = new URL(config.model, base);
    const rootUrl = modelUrl.href.slice(0, modelUrl.href.lastIndexOf('/') + 1);
    const fileName = modelUrl.pathname.split('/').pop();

    // The new Rika's shadow (rika-new/double.js): the old skin is not drawn, nor are its pictures fetched; no cape.
    const anew = wantsNewRika() ? await import('./rika-new/double.js').catch(() => null) : null;
    const bare = anew && fileName.endsWith('.gltf') ? await anew.bare(modelUrl) : null;
    const container = await loadTrackedContainer(scene, () =>
      SceneLoader.LoadAssetContainerAsync(rootUrl, bare?.text ?? fileName, scene, null, fileName.endsWith('.gltf') ? '.gltf' : '.glb')
    );
    if (disposed || scene.isDisposed) { container.dispose(); return false; }
    container.addAllToScene();
    for (const g of container.animationGroups) g.stop();

    const rootNode = new TransformNode('v03-doppelganger-root', scene);
    // Hidden until it is an ink shadow and in its place: while the scabbard loads it stood at the map's origin as a
    // second Rika.
    rootNode.setEnabled(false);
    for (const n of new Set([...container.meshes, ...container.transformNodes])) {
      if (!n.parent) n.parent = rootNode;
    }
    configurePlayerSize(rootNode, config, { warrior: true });

    for (const mesh of container.meshes) {
      if (!mesh.getTotalVertices?.()) continue;
      mesh.isPickable = false;
      if (mesh.skeleton) {
        if (mesh.isVerticesDataPresent(VertexBuffer.MatricesWeightsExtraKind)) mesh.numBoneInfluencers = 8;
        mesh.skeleton.useTextureToStoreBoneMatrices = true;
        mesh.computeBonesUsingShaders = true;
        mesh.alwaysSelectAsActiveMesh = true;
      }
      try { world.shadows?.addShadowCaster?.(mesh, false); } catch {}
    }
    world.lighting?.registerMeshes?.(container.meshes);
    applyCharacterSurfaceStyle(container, 'player');
    attachCharacterOutlines(container, 'warrior');
    // Its sword is the old one: the light and dark of the ink are read from its painting, which did not come with the bare model.
    const painted = bare ? anew.paintGear({ scene, container, config, base }) : null;

    careForClips(container, { id: 'warrior-v3', scene });
    const anim = new CharacterAnimator(container.animationGroups, config.animations, {
      bindingCacheSize: Object.keys(config.animations).length,
      prewarmBindings: true,
    });
    anim.transition('idle', { clipTime: 0, loop: true });
    anim.update(0);

    const allNodes = [...container.transformNodes, ...container.meshes];
    const swordNode = allNodes.find(n => n?.name === 'Golden_Oathblade' || n?.name?.endsWith(' Golden_Oathblade')) ?? null;

    const scab = createWarriorScabbard({
      scene,
      actor: rootNode,
      nodes: allNodes,
      sword: swordNode,
      shield: null,
      lighting: world.lighting,
      shadows: world.shadows,
      initialMode: 'combat',
      combatSwordScale: SWORD_COMBAT_LENGTH_SCALE,
    });
    const bio = createLongswordBiomechanics({
      scene,
      actor: rootNode,
      nodes: allNodes,
      swordHomeOverride: scab.swordHomeInfo,
      manageShield: true,
      applyInitialScale: false,
    });
    bio.setSwordScale(SWORD_COMBAT_LENGTH_SCALE);
    const cp = anew ? null : createCapeTuner({ scene, root: rootNode, scabbardAnchor: scab.scabbardAnchor, shadows: world.shadows });
    const react = createCombatReactionPose({ actor: rootNode, nodes: allNodes });
    await scab.ready;
    bio.setSwordScale(SWORD_COMBAT_LENGTH_SCALE);
    const double = await anew?.createDouble({ world, scene, container, root: rootNode, sword: swordNode, scabbard: scab, idle: anim.clips.idle, cape: false }).catch(error => { console.warn('[MoonForest 0.4] new Rika', error); return null; }) ?? null;
    const ink = createInkShadowLook({ root: rootNode, nodes: allNodes, worn: double?.meshes ?? null });
    await painted;
    await ink.prepare({ shadows: world.shadows });

    const ring = MeshBuilder.CreateTorus('v03-dop-ring', { diameter: 0.92, thickness: 0.025, tessellation: 24 }, scene);
    const rMat = new StandardMaterial('v03-dop-ring-mat', scene);
    rMat.diffuseColor = new Color3(0.16, 0.24, 0.40);
    rMat.emissiveColor = new Color3(0.14, 0.24, 0.46);
    rMat.alpha = 0.65;
    ring.material = rMat;
    ring.isPickable = false;

    ownerScene = scene;
    rivalContainer = container;
    rivalRoot = rootNode;
    rivalAnimator = anim;
    rivalBiomech = bio;
    rivalScabbard = scab;
    rivalCape = cp;
    rivalDouble = double;
    rivalReaction = react;
    rivalInk = ink;
    rivalNeckNode = allNodes.find(n => n?.name === 'mixamorig:Neck' || n?.name?.endsWith(' mixamorig:Neck')) ?? null;
    rivalSpineNode = allNodes.find(n => n?.name === 'mixamorig:Spine2' || n?.name?.endsWith(' mixamorig:Spine2')) ?? null;
    savedSpineQuat = null;
    floorRing = ring;
    rival.ctrl.setClipDurations({ slash: anim.durations.slash, attack: anim.durations.attack });
    try { rivalTrail = createSwordTrailV03(scene, { shown: swordTrails }); } catch { rivalTrail = null; }
    return true;
  }

  function releaseRivalActor() {
    try { rivalTrail?.dispose?.(); } catch {}
    rivalTrail = null;
    try { floorRing?.material?.dispose?.(); floorRing?.dispose?.(); } catch {}
    floorRing = null;
    rivalInk?.dispose();
    rivalInk = null;
    rivalDouble?.dispose();
    rivalDouble = null;
    try { rivalCape?.dispose?.(); } catch {}
    rivalCape = null;
    try { rivalScabbard?.dispose?.(); } catch {}
    rivalScabbard = null;
    try { rivalBiomech?.dispose?.(); } catch {}
    rivalBiomech = null;
    rivalTap.drop();
    try { rivalRoot?.dispose?.(); } catch {}
    rivalRoot = null;
    try { rivalContainer?.dispose?.(); } catch {}
    rivalContainer = null;
    rivalAnimator = null;
    rivalReaction = null;
    rivalNeckNode = null;
    rivalSpineNode = null;
    savedSpineQuat = null;
    ownerScene = null;
  }

  async function start({ difficulty = 'intermediate', origin = null, watcher: onlooker = null } = {}) {
    if (starting || disposed) return false;
    const world = getWorld?.();
    const player = getPlayer?.();
    if (!world?.scene || world.scene.isDisposed || !player) return false;
    if (world.mapId !== 'village') {
      toast?.(t('spar.toast.village'));
      return false;
    }
    starting = true;
    try {
      rival.setDifficulty(RIVAL_DIFFICULTIES[difficulty] ? difficulty : 'intermediate');
      rival.setAiMode('duel');
      if (origin && Number.isFinite(origin.x) && Number.isFinite(origin.z)) {
        arenaCenterX = origin.x;
        arenaCenterZ = origin.z;
      } else {
        arenaCenterX = player.position.x;
        arenaCenterZ = player.position.z;
      }
      watcher?.watch?.(null);
      watcher = onlooker;
      if (watcher) { seatBody[0] = watcher.x; seatBody[1] = watcher.z; }
      if (!rivalRoot || ownerScene !== world.scene) {
        releaseRivalActor();
        toast?.(t('spar.toast.loading'));
        const ok = await spawnRivalActor(world);
        if (!ok || disposed || getWorld?.()?.mapId !== 'village') return false;
      }
      const battle = getBattle?.();
      if (battle?.combat && savedPlayerHp === null) {
        savedPlayerHp = battle.combat.hp;
      }
      active = true;
      placeDuelists(world);
      rivalRoot.setEnabled(true);
      labelHud();
      showHud(true);
      watcher?.watch?.(betweenThem);
      toast?.(getLongsword?.()?.eligible ? t('spar.toast.start', { level: rivalLevelName(rival.difficulty) }) : t('spar.toast.plainStart'));
      return true;
    } catch (err) {
      console.warn('[VillageDoppelganger] start failed', err);
      toast?.(t('spar.toast.failed'));
      stop();
      return false;
    } finally {
      starting = false;
    }
  }

  function stop({ silent = false } = {}) {
    const wasActive = active;
    active = false;
    showHud(false);
    watcher?.watch?.(null);
    watcher = null;
    bindPhysics.reset();
    finisherState.kind = null;
    finisherState.triggered = false;
    const ctrlOnStop = getController?.();
    if (ctrlOnStop?.knockedDown && playerDefeatTriggered) {
      ctrlOnStop.action = null;
      ctrlOnStop.state = 'idle';
    }
    playerDefeatTriggered = false;
    playerKnockdownStarted = false;
    playerRecoverTimer = 0;
    getLongsword?.()?.reset?.();
    const battle = getBattle?.();
    if (battle?.combat && savedPlayerHp !== null) {
      battle.combat.hp = Math.max(1, Math.min(battle.combat.maxHp, savedPlayerHp));
      savedPlayerHp = null;
    }
    releaseRivalActor();
    if (wasActive && !silent) toast?.(t('spar.toast.ended'));
  }

  btnExit.addEventListener('click', () => stop());
  btnReset.addEventListener('click', () => {
    if (!active) return;
    placeDuelists(getWorld?.());
    toast?.(t('spar.toast.reset'));
  });
  btnDiff.addEventListener('click', () => {
    if (!active) return;
    const idx = RIVAL_DIFFICULTY_ORDER.indexOf(rival.difficulty);
    const next = RIVAL_DIFFICULTY_ORDER[(idx + 1) % RIVAL_DIFFICULTY_ORDER.length];
    rival.setDifficulty(next);
    const level = rivalLevelName(next);
    btnDiff.textContent = t('spar.levelButton', { level });
    placeDuelists(getWorld?.());
    toast?.(t('spar.toast.level', { level, desc: rivalLevelNote(next) }));
  });

  function canExecute() {
    const player = getPlayer?.();
    if (!active || !player) return false;
    return rival.canExecuteRival(player.position);
  }

  function onPlayerDodge() {
    if (!active) return false;
    finisherState.kind = null;
    finisherState.triggered = false;
    hitstopRemain = 0;
    const wasBound = bindPhysics.state.active || getLongsword?.()?.state?.mode === 'lever_clash';
    bindPhysics.releaseBind(0.75);
    if (wasBound) {
      rival.stats.lastBanner = t('spar.rolledOut');
      rival.stats.bannerTone = 'normal';
    }
    return true;
  }

  function tryExecute() {
    const player = getPlayer?.();
    const lsRT = getLongsword?.();
    if (!active || !player || !lsRT?.eligible || finisherState.kind) return false;
    if (!rival.canExecuteRival(player.position)) return false;
    lsRT.prepareForFinisher?.();
    hitstopRemain = 0;
    bindPhysics.reset();
    readRivalNeckWorld(vNeckWorld);
    finisherState.kind = 'execute';
    finisherState.triggered = false;
    finisherState.targetX = vNeckWorld.x;
    finisherState.targetZ = vNeckWorld.z;
    lsRT.lever.beginNeckExecution();
    return true;
  }

  function sampleLifeClip(anim, react, life, floorY) {
    if (life.state === 'falling' || life.state === 'down' || life.state === 'thrown_falling' || life.state === 'thrown_down') {
      const kdDur = anim.durations.knockdown ?? 2.267;
      const isFalling = life.state === 'falling' || life.state === 'thrown_falling';
      const t = isFalling ? life.elapsed : REACTION_DURATIONS.knockdownImproved;
      anim.transition('knockdown', { clipTime: warpKnockdownTime(t, kdDur), loop: false, blendDuration: 0.08 });
      rivalDoubleFrame.clip = 'knockdown'; rivalDoubleFrame.time = warpKnockdownTime(t, kdDur);
      anim.update(1 / 60);
      react?.apply({ kind: 'knockdown', elapsed: t, progress: clamp(t / REACTION_DURATIONS.knockdownImproved, 0, 1), floorY });
    } else if (life.state === 'getting_up') {
      const guDur = anim.durations.getUp ?? 0.967;
      const t = life.elapsed;
      anim.transition('getUp', { clipTime: warpGetUpTime(t, guDur), loop: false, blendDuration: 0.08 });
      rivalDoubleFrame.clip = 'getUp'; rivalDoubleFrame.time = warpGetUpTime(t, guDur);
      anim.update(1 / 60);
      react?.apply({ kind: 'getUp', elapsed: t, progress: clamp(t / REACTION_DURATIONS.getUpImproved, 0, 1), floorY });
    }
  }

  // Called each frame in main.js render(dt) BEFORE onAfterAnimationsObservable
  function updateBeforeAnim(dt) {
    if (!active || !rivalRoot || !rivalAnimator) return;
    const world = getWorld?.();
    if (!world || world.mapId !== 'village') { stop({ silent: true }); return; }
    const player = getPlayer?.();
    const ctrl = getController?.();
    if (!player) return;

    if (savedSpineQuat && rivalSpineNode && !rivalSpineNode.isDisposed?.()) {
      rivalSpineNode.rotationQuaternion?.copyFrom?.(savedSpineQuat);
      savedSpineQuat = null;
    }
    rivalBiomech?.restore();
    rivalScabbard?.restore();
    rivalReaction?.restore();

    let simDt = dt;
    if (hitstopRemain > 0) {
      hitstopRemain = Math.max(0, hitstopRemain - dt);
      simDt *= 0.08;
    }

    const lsRT = getLongsword?.();
    let ls = lsRT?.state ?? { active: false, mode: 'idle', currentGuard: 'zwerch_hub', phase: 1 };
    const playerRolling = ctrl?.state === 'dodge' || ctrl?.action?.state === 'dodge';

    // Any lever strike initiated near a thrown-down Rival automatically converts into Neck Execution (-50% HP)!
    if (!finisherState.kind && !playerRolling && rival.playerLife.state === 'alive' && lsRT?.eligible &&
        ls.mode === 'lever_move' && ls.transition?.isStrike &&
        ls.transition?.arcStyle !== 'execute_neck' && rival.canExecuteRival(player.position)) {
      tryExecute();
      ls = lsRT.state;
    }

    // When the player is defeated in sparring, play the real knockdown (+ getUp) animation first,
    // then reset HP/stamina only without moving the player's position!
    if (rival.playerLife.state !== 'alive') {
      if (!playerDefeatTriggered) triggerPlayerDefeatKnockdown();
      playerRecoverTimer += dt;
      const knockedDownNow = Boolean(ctrl?.knockedDown);
      const readyToReset = playerKnockdownStarted
        ? ((playerRecoverTimer >= 0.45 && !knockedDownNow) || playerRecoverTimer >= 4.5)
        : (playerRecoverTimer >= 2.4);
      if (readyToReset) {
        placeDuelists(world, { keepPlayerPos: true });
        toast?.(t('spar.toast.again'));
        return;
      }
    } else {
      playerRecoverTimer = 0;
      playerDefeatTriggered = false;
      playerKnockdownStarted = false;
    }

    // Drive active Neck Execution milestones
    if (finisherState.kind === 'execute' && lsRT) {
      if (ls.mode !== 'lever_move' || ls.transition?.arcStyle !== 'execute_neck') {
        finisherState.kind = null; finisherState.triggered = false;
      } else {
        readRivalNeckWorld(vNeckWorld);
        const nx = vNeckWorld.x - player.position.x, nz = vNeckWorld.z - player.position.z;
        const nd = Math.hypot(nx, nz);
        if (nd > 1e-4) {
          const wantYaw = Math.atan2(nx, nz);
          player.rotation.y = wrapAngle(player.rotation.y + wrapAngle(wantYaw - player.rotation.y) * (1 - Math.exp(-18 * simDt)));
          if (ls.phase < 0.45 && nd > 0.64) {
            const stepIn = Math.min(nd - 0.62, 4.8 * simDt);
            vBeforeRival.copyFrom(player.position);
            player.position.x += (nx / nd) * stepIn;
            player.position.z += (nz / nd) * stepIn;
            constrainPlayer?.(vBeforeRival);
            world.terrain?.place?.(player.position);
          }
        }
        if (!finisherState.triggered && ls.phase >= 0.46) {
          finisherState.triggered = true;
          rival.completeNeckExecution(bindPhysics);
          emitSparks(vNeckWorld, 20, 1.15);
          flashPoint?.('kill', vNeckWorld, 0.95);
          playSound?.('slash_heavy', { position: vNeckWorld, volume: 0.8 });
          showDamageNumber?.(vNeckWorld, Math.round(rival.maxHp * 0.5), true, 'enemy');
          hitstopRemain = Math.max(hitstopRemain, 0.12);
        }
      }
    }

    // Step Rival AI & constrain safely onto village navigation & terrain!
    vBeforeRival.copyFrom(rival.pos);
    const rState = rival.step(simDt, { playerPos: player.position, playerState: ls, bindState: bindPhysics.state });
    if (rival.roundResetSeq !== lastRoundResetSeq) {
      lastRoundResetSeq = rival.roundResetSeq;
      placeDuelists(world, { keepPlayerPos: true });
      toast?.(t('spar.toast.round'));
      return;
    }
    world.navigation?.constrain?.(rival.pos, vBeforeRival, 0.45);
    if (watcher) blockBodies(rival.pos, vBeforeRival, seatBody, 1);   // not through Baltan in his chair
    world.terrain?.place?.(rival.pos);

    // Smooth player impact knockback recoil from clashes / hits!
    if (!playerRolling && Math.hypot(playerKnockX, playerKnockZ) > 0.02) {
      vBeforeRival.copyFrom(player.position);
      player.position.x += playerKnockX * simDt;
      player.position.z += playerKnockZ * simDt;
      constrainPlayer?.(vBeforeRival);
      world.terrain?.place?.(player.position);
      const decay = Math.exp(-10.5 * simDt);
      playerKnockX *= decay;
      playerKnockZ *= decay;
    } else if (playerRolling) {
      playerKnockX = 0;
      playerKnockZ = 0;
    }

    rivalRoot.position.copyFrom(rival.pos);
    rivalRoot.rotation.y = rival.yaw;
    if (floorRing) floorRing.position.set(rival.pos.x, rival.pos.y + 0.02, rival.pos.z);

    if (rival.rivalLife.state !== 'alive') {
      sampleLifeClip(rivalAnimator, rivalReaction, rival.rivalLife, rival.pos.y);
    } else if (rState?.tapAttack && !rState.tapCut) {
      rivalAnimator.transition(rState.tapState, {
        clipTime: Math.min(rivalAnimator.durations[rState.tapState] ?? 1, rState.tapClipTime),
        loop: false, blendDuration: 0.06,
      });
      rivalAnimator.update(Math.max(simDt, 1 / 60));
    } else if (!rState?.active && rival.walkState.blend > 0.15) {
      rivalAnimator.transition('run', { loop: true, timeScale: 0.95, blendDuration: 0.14 });
      rivalAnimator.update(simDt);
    } else {
      rivalAnimator.transition('idle', { loop: true, timeScale: 0.7, blendDuration: 0.12 });
      rivalAnimator.update(simDt);
    }

    if (rivalScabbard) {
      const rMoving = rival.walkState.blend > 0.15;
      rivalScabbard.update({
        dt: simDt,
        state: rState?.tapAttack ? rState.tapState : (rMoving ? 'run' : 'idle'),
        moving: rMoving,
        inCombat: rival.rivalLife.state === 'alive',
        guarding: !!rState?.active || rivalTap.state.active,
        dead: rival.rivalLife.state !== 'alive',
      });
    }

    // If player rolls in main game, immediately break blade bind and keep clean personal-space glide!
    if (playerRolling) {
      if (bindPhysics.state.active) {
        bindPhysics.releaseBind(0.75);
      }
      const pdx = player.position.x - rival.pos.x, pdz = player.position.z - rival.pos.z;
      const pd = Math.hypot(pdx, pdz);
      if (pd < 0.86 && pd > 1e-4) {
        vBeforeRival.copyFrom(player.position);
        player.position.x = rival.pos.x + (pdx / pd) * 0.86;
        player.position.z = rival.pos.z + (pdz / pd) * 0.86;
        constrainPlayer?.(vBeforeRival);
        world.terrain?.place?.(player.position);
      }
    }
  }

  // Called inside main.js onAfterAnimationsObservable AFTER player biomechanics & strike sampling!
  function resolveAfterAnim(dt, combatResult, classicSample) {
    if (!active || !rivalRoot || !rivalBiomech) return;
    const player = getPlayer?.();
    const ctrl = getController?.();
    const lsRT = getLongsword?.();
    if (!player) return;

    const rState = rival.state;
    const ls = lsRT?.state ?? { active: false, mode: 'idle', currentGuard: 'zwerch_hub', phase: 1 };
    const bothAlive = rival.playerLife.state === 'alive' && rival.rivalLife.state === 'alive';
    const playerInvuln = ctrl?.state === 'dodge';

    // Immediately detach bind on frame 1 of behind-head Umschlagen
    const pBreaking = ls.mode === 'lever_move' && !!ls.transition?.breaksBind && ls.phase >= 0.01;
    const rBreaking = rState?.mode === 'lever_move' && !!rState?.transition?.breaksBind && rState.phase >= 0.01;
    if (bothAlive && bindPhysics.state.active && (pBreaking || rBreaking)) {
      bindPhysics.releaseBind(0.52);
    }
    const hadBind = bothAlive && !playerInvuln && bindPhysics.state.active && !pBreaking && !rBreaking;

    const rShown = rivalPose(dt, rState);
    rivalBiomech.apply({
      leverState: rShown,
      floorY: rival.pos.y,
      targetWorldPos: player.position,
      walk: rShown === rivalTap.state ? standing : rival.walkState,
      bindPull: hadBind ? rivalBindPull : null,
    });

    if (bothAlive) {
      // Case A: Player is in Medieval Swordsmanship Mode -> full sharp-on-sharp 1:1 duel exchange!
      if (lsRT?.eligible && lsRT.biomech) {
        const prevPHp = rival.playerHp;
        const prevRHp = rival.rivalHp;
        const ex = rival.resolveExchange({
          playerCtrl: lsRT.lever,
          playerState: ls,
          playerMetrics: lsRT.biomech.metrics,
          playerPos: player.position,
          rivalMetrics: rivalBiomech.metrics,
          bindPhysics,
          playerInvuln,
        });
        if (ex.playerPushBack > 0 && !playerInvuln) {
          const px = player.position.x - rival.pos.x, pz = player.position.z - rival.pos.z;
          const pd = Math.hypot(px, pz) || 1;
          const spd = ex.playerPushBack * 11.5;
          playerKnockX = (px / pd) * spd;
          playerKnockZ = (pz / pd) * spd;
        }
        // (the new Rika's face takes it: rika-new/frame.js meets)
        if (ex.perfectParry || ex.clashed) player.metadata?.rikaNew?.meets('block');
        if (ex.perfectParry && ex.sparkPos) {
          emitSparks(ex.sparkPos, 15, 1.15, { parry: true, clash: ex.parryKind === 'clash' });
          flashPoint?.('parry', ex.sparkPos, 0.78);
          // Crisp high-pitched ringing steel-on-steel clash sound!
          playSound?.('parry', { position: ex.sparkPos, volume: 0.90, rate: ex.parryKind === 'clash' ? 1.56 : 1.44 });
          playSound?.('charge_ready', { position: ex.sparkPos, volume: 0.24, rate: 1.82 });
          const ctrlNow = getController?.();
          if (ctrlNow && Number.isFinite(ctrlNow.stamina)) {
            ctrlNow.stamina = Math.min(ctrlNow.maxStamina ?? 100, ctrlNow.stamina + 14);
          }
          vHitPos.set(player.position.x, player.position.y + 1.55, player.position.z);
          showDamageNumber?.(vHitPos, ex.parryKind === 'clash' ? 'CLASH!' : 'PARRY', true, 'block');
        } else if (ex.deflected && ex.sparkPos) {
          emitSparks(ex.sparkPos, ex.wideDeflect ? 13 : 9, ex.wideDeflect ? 1.1 : 0.95, { parry: !!ex.wideDeflect, gold: !!ex.wideDeflect });
          flashPoint?.(ex.wideDeflect ? 'parry' : 'guard', ex.sparkPos, ex.wideDeflect ? 0.72 : 0.62);
          playSound?.('parry', { position: ex.sparkPos, volume: 0.76, rate: ex.wideDeflect ? 1.50 : 1.38 });
        } else if (ex.hitZone === 'armor' && ex.sparkPos) {
          emitSparks(ex.sparkPos, 7, 0.72, { gold: false });
          flashPoint?.('guard', ex.sparkPos, 0.56);
          playSound?.('boss_hit', { position: ex.sparkPos, volume: 0.55 });
        }
        if (rival.rivalHp < prevRHp) {
          const dmg = prevRHp - rival.rivalHp;
          vHitPos.set(rival.pos.x, rival.pos.y + 1.25, rival.pos.z);
          emitSparks(vHitPos, dmg >= 25 ? 11 : 7, dmg >= 25 ? 0.92 : 0.74, { gold: dmg >= 25 });
          flashPoint?.(dmg >= 25 ? 'heavy' : 'light', vHitPos, dmg >= 25 ? 0.72 : 0.62);
          showDamageNumber?.(vHitPos, dmg, dmg >= 25, 'enemy');
          playSound?.('boss_hit', { position: vHitPos, volume: 0.75 });
        }
        if (rival.playerHp < prevPHp) {
          const dmg = prevPHp - rival.playerHp;
          vHitPos.set(player.position.x, player.position.y + 1.2, player.position.z);
          flashPoint?.('hurt', vHitPos, 0.60);
          showDamageNumber?.(vHitPos, dmg, dmg >= 25, 'player');
          playSound?.('player_hit', { position: vHitPos, volume: 0.65 });
          player.metadata?.rikaNew?.meets('player');
        }
        if (rival.playerLife.state !== 'alive') {
          triggerPlayerDefeatKnockdown();
        }
        if (ex.hitstopSec > 0) hitstopRemain = Math.max(hitstopRemain, ex.hitstopSec);

        const lsNow = lsRT.lever.state;
        const rNow = rival.state;
        const pB = lsNow.mode === 'lever_move' && !!lsNow.transition?.breaksBind && lsNow.phase >= 0.01;
        const rB = rNow?.mode === 'lever_move' && !!rNow?.transition?.breaksBind && rNow.phase >= 0.01;
        bindPhysics.update(dt, {
          pGuard: lsRT.biomech.metrics.guardWorld, pTip: lsRT.biomech.metrics.tipWorld,
          rGuard: rivalBiomech.metrics.guardWorld, rTip: rivalBiomech.metrics.tipWorld,
          playerActive: lsNow.active, rivalActive: rNow.active,
          playerBreaking: pB, rivalBreaking: rB,
          playerPushing: lsNow.mode === 'lever_move' && lsNow.transition?.kind === 'winden_drag',
          rivalPushing: rNow.mode === 'lever_move' && rNow.transition?.kind === 'winden_drag',
          actorDist: Vector3.Distance(player.position, rival.pos),
        });

        if (!playerInvuln && (ex.clashed || bindPhysics.state.active)) {
          lsRT.biomech.restore();
          rivalBiomech.restore();
          lsRT.biomech.apply({
            leverState: !lsNow.active && lsRT.tap?.state.active ? lsRT.tap.state : lsNow, floorY: player.position.y, targetWorldPos: rival.pos,
            walk: lsRT.walkState, bindPull: bindPhysics.state.active ? playerBindPull : null,
            deterministic: true, preservePrevBlade: true,
          });
          rivalBiomech.apply({
            leverState: !rNow.active && rivalTap.state.active ? rivalTap.state : rNow, floorY: rival.pos.y, targetWorldPos: player.position,
            walk: !rNow.active && rivalTap.state.active ? standing : rival.walkState, bindPull: bindPhysics.state.active ? rivalBindPull : null,
            deterministic: true, preservePrevBlade: true,
          });
        }
        if (ex.clashed || bindPhysics.state.justBound) {
          emitSparks(bindPhysics.state.contactWorld, ex.clashed ? 13 : 8, ex.clashed ? 1.0 : 0.76, { parry: !!ex.clashed, clash: !!ex.clashed, gold: !!ex.clashed });
          flashPoint?.(ex.clashed ? 'parry' : 'guard', bindPhysics.state.contactWorld, ex.clashed ? 0.72 : 0.58);
          // Sharp ringing steel-on-steel clash / bind contact sound!
          playSound?.('parry', { position: bindPhysics.state.contactWorld, volume: ex.clashed ? 0.84 : 0.66, rate: ex.clashed ? 1.60 : 1.44 });
          if (ex.clashed) playSound?.('charge_ready', { position: bindPhysics.state.contactWorld, volume: 0.22, rate: 1.85 });
        }
      } else {
        // Case B: Standard 0.3 combat (Swordsmanship OFF or Shield equipped) -> still fully playable against Doppelganger!
        if (classicSample?.contacts?.length && classicSample.actionId !== lastClassicHitActionId) {
          const dist = Vector3.Distance(player.position, rival.pos);
          if (dist < 2.25) {
            lastClassicHitActionId = classicSample.actionId;
            const dmg = Math.min(35, Math.max(10, Math.round((classicSample.window?.damage ?? 20) * 0.65)));
            rival.rivalHp = Math.max(0, rival.rivalHp - dmg);
            const kx = rival.pos.x - player.position.x, kz = rival.pos.z - player.position.z;
            const kd = Math.hypot(kx, kz) || 1;
            vBeforeRival.copyFrom(rival.pos);
            rival.pos.x += (kx / kd) * 0.28;
            rival.pos.z += (kz / kd) * 0.28;
            getWorld?.()?.navigation?.constrain?.(rival.pos, vBeforeRival, 0.45);
            getWorld?.()?.terrain?.place?.(rival.pos);
            vHitPos.set(rival.pos.x, rival.pos.y + 1.25, rival.pos.z);
            emitSparks(vHitPos, 9, 0.80, { gold: dmg >= 25 });
            flashPoint?.(dmg >= 25 ? 'heavy' : 'light', vHitPos, dmg >= 25 ? 0.72 : 0.60);
            showDamageNumber?.(vHitPos, dmg, dmg >= 25, 'enemy');
            playSound?.('boss_hit', { position: vHitPos, volume: 0.75 });
            if (rival.rivalHp <= 0) {
              rival.rivalLife.state = 'falling';
              rival.rivalLife.elapsed = 0;
              rival.stats.lastBanner = t('spar.won');
              rival.stats.bannerTone = 'counter';
            }
          }
        }
        // Rival strikes against standard-mode player (shield guard blocks!)
        if ((rState.activeCut || rState.tapActiveHit) && !playerInvuln && rival.stats._classicHitId !== rState.strikeId) {
          const dTip = Vector3.Distance(rivalBiomech.metrics.tipWorld, player.position);
          const dAct = Vector3.Distance(rival.pos, player.position);
          if (dAct < 2.15 && dTip < 1.65) {
            rival.stats._classicHitId = rState.strikeId;
            if (combatResult?.guarding) {
              vHitPos.set(player.position.x, player.position.y + 1.1, player.position.z);
              emitSparks(vHitPos, 12, 0.92, { gold: false });
              flashPoint?.('guard', vHitPos, 0.76);
              playSound?.('block', { position: vHitPos, volume: 0.75 });
              player.metadata?.rikaNew?.meets('block');
              rival.stats.lastBanner = t('spar.shieldHeld');
              rival.stats.bannerTone = 'counter';
            } else {
              const dmg = rState.tapAttack ? 12 : 16;
              rival.playerHp = Math.max(0, rival.playerHp - dmg);
              const px = player.position.x - rival.pos.x, pz = player.position.z - rival.pos.z;
              const pd = Math.hypot(px, pz) || 1;
              playerKnockX = (px / pd) * 2.6;
              playerKnockZ = (pz / pd) * 2.6;
              vHitPos.set(player.position.x, player.position.y + 1.15, player.position.z);
              flashPoint?.('hurt', vHitPos, 0.60);
              showDamageNumber?.(vHitPos, dmg, false, 'player');
              playSound?.('player_hit', { position: vHitPos, volume: 0.7 });
              player.metadata?.rikaNew?.meets('player');
              if (rival.playerHp <= 0) {
                rival.playerLife.state = 'falling';
                rival.playerLife.elapsed = 0;
                triggerPlayerDefeatKnockdown();
              }
            }
          }
        }
      }
    } else if (bindPhysics.state.active) {
      bindPhysics.reset();
    }

    // Visual hit-flinch torso jolt on Rival (restored cleanly next frame before animator!)
    if (rival.rivalLife.state === 'alive' && rival.rivalFlinch > 0.005 && rivalSpineNode?.rotationQuaternion && !rivalSpineNode.isDisposed?.()) {
      savedSpineQuat = rivalSpineNode.rotationQuaternion.clone();
      const flinchRatio = clamp(rival.rivalFlinch / 0.34, 0, 1);
      Quaternion.RotationAxisToRef(flinchAxis, -0.34 * Math.sin(flinchRatio * Math.PI * 0.5), flinchQuat);
      rivalSpineNode.rotationQuaternion.multiplyInPlace(flinchQuat);
    }

    // Style A calligraphic sword trail for Doppelganger rival (monochrome ink, 0-alloc)
    trailClock += Math.max(0, Number.isFinite(dt) ? dt : 0);
    const rNowTrail = rival.state;
    const rTr = rNowTrail?.transition;
    const rShowTrail = rival.rivalLife.state === 'alive' && (
      (rNowTrail?.mode === 'lever_move' && (rTr?.isStrike || rNowTrail?.activeCut) && rTr?.arcStyle !== 'wrestle_throw') ||
      (!!rNowTrail?.tapAttack && (!rNowTrail.tapCut || rivalTap.cutting && rivalTap.state.phase >= 0.2 && rivalTap.state.phase <= 0.84))
    );
    rivalInkFrame.striking = rShowTrail;
    rivalInkFrame.vfx = getWorld?.()?.v03?.bossSkillVfx ?? null;
    rivalInk?.update(dt, rivalInkFrame);
    if (rivalTrail) {
      if (rShowTrail && rivalBiomech?.metrics) {
        const rm = rivalBiomech.metrics;
        rTrailBlade[0][0] = rm.guardWorld.x; rTrailBlade[0][1] = rm.guardWorld.y; rTrailBlade[0][2] = rm.guardWorld.z;
        rTrailBlade[1][0] = rm.tipWorld.x; rTrailBlade[1][1] = rm.tipWorld.y; rTrailBlade[1][2] = rm.tipWorld.z;
        rTrailPrev[0][0] = rm.prevGuardWorld.x; rTrailPrev[0][1] = rm.prevGuardWorld.y; rTrailPrev[0][2] = rm.prevGuardWorld.z;
        rTrailPrev[1][0] = rm.prevTipWorld.x; rTrailPrev[1][1] = rm.prevTipWorld.y; rTrailPrev[1][2] = rm.prevTipWorld.z;
        const rTier = (rTr?.powerTier ?? 1) >= 3 || rTr?.heavy ? 'ember' : 'slash';
        rivalTrail.update(rTrailSample, 'longsword', trailClock, 'original', 0, rTier);
      } else {
        rivalTrail.update(null, 'idle', trailClock);
      }
    }

    // Step rival royal cloth cape with scabbard collision
    rivalCape?.step(dt, rival.pos.y);
    if (rivalDouble) {
      const how = rivalDoubleFrame, alive = rival.rivalLife.state === 'alive';
      how.y = rival.pos.y; how.state = !alive ? null : rivalTap.state.active && !rival.state?.active ? rivalTap.state : rival.state; how.down = !alive; how.moving = rival.walkState.blend > 0.15;
      rivalDouble.draw(dt, how);
    }

    // Change-guarded HUD update
    if (hudCache.pHp !== rival.playerHp) {
      hudCache.pHp = rival.playerHp;
      elPHp.textContent = String(rival.playerHp);
      elPBar.style.width = `${clamp((rival.playerHp / rival.maxHp) * 100, 0, 100).toFixed(1)}%`;
    }
    if (hudCache.rHp !== rival.rivalHp) {
      hudCache.rHp = rival.rivalHp;
      elRHp.textContent = String(rival.rivalHp);
      elRBar.style.width = `${clamp((rival.rivalHp / rival.maxHp) * 100, 0, 100).toFixed(1)}%`;
    }
    const pStamMax = Math.max(1, ctrl?.maxStamina ?? 100);
    const pStamCur = Math.round(clamp(Number.isFinite(ctrl?.stamina) ? ctrl.stamina : pStamMax, 0, pStamMax));
    if (hudCache.pStam !== pStamCur) {
      hudCache.pStam = pStamCur;
      const pct = clamp((pStamCur / pStamMax) * 100, 0, 100);
      elPStam.style.width = `${pct.toFixed(1)}%`;
      elPStamVal.textContent = t('spar.stamina', { n: pStamCur });
      elPStamWrap.classList.toggle('is-low', pStamCur < 18);
    }
    const rStamMax = Math.max(1, rival.rivalMaxStamina ?? 100);
    const rStamCur = Math.round(clamp(rival.rivalStamina ?? rStamMax, 0, rStamMax));
    const rRec = Boolean(rival.rivalRecoveringStamina);
    if (hudCache.rStam !== rStamCur || hudCache.rRec !== rRec) {
      hudCache.rStam = rStamCur;
      hudCache.rRec = rRec;
      const pct = clamp((rStamCur / rStamMax) * 100, 0, 100);
      elRStam.style.width = `${pct.toFixed(1)}%`;
      elRStamVal.textContent = t(rRec ? 'spar.staminaBack' : 'spar.stamina', { n: rStamCur });
      elRStamWrap.classList.toggle('is-recovering', rRec);
      elRStamWrap.classList.toggle('is-low', !rRec && rStamCur < 18);
    }
    const pp = Math.round(rival.playerPoise);
    if (hudCache.pPoise !== pp) { hudCache.pPoise = pp; elPPoise.style.width = `${pp}%`; }
    const rp = Math.round(rival.rivalPoise);
    if (hudCache.rPoise !== rp) { hudCache.rPoise = rp; elRPoise.style.width = `${rp}%`; }

    const rolling = ctrl?.state === 'dodge' || ctrl?.action?.state === 'dodge';
    const nextPG = rolling ? 'roll' : ls.active ? ls.currentGuard : 'duel';
    if (hudCache.pGuard !== nextPG) {
      hudCache.pGuard = nextPG;
      elPGuard.textContent = rolling ? t('spar.meRoll') : ls.active ? t('spar.meGuard', { guard: guardName(nextPG, 'zwerch_hub') }) : t('spar.meDuel');
    }
    const nextRG = rRec ? 'rest' : rState.active ? rState.currentGuard : rState.tapAttack ? 'tap' : 'wait';
    if (hudCache.rGuard !== nextRG) {
      hudCache.rGuard = nextRG;
      elRGuard.textContent = t('spar.doubleLine', { role: !rRec && rState.active ? guardName(nextRG, 'zwerch_hub') : t('spar.role.' + nextRG) });
    }
    // Percent while the blades are bound, tenths of a metre otherwise.
    const bound = bindPhysics.state.active;
    const nextPill = Math.round(bound ? bindPhysics.state.leveragePlayer * 100 : Vector3.Distance(player.position, rival.pos) * 10);
    if (hudCache.pill !== nextPill || hudCache.bound !== bound) {
      hudCache.pill = nextPill;
      hudCache.bound = bound;
      elPill.textContent = bound ? t('spar.bind', { n: nextPill }) : t('spar.range', { m: (nextPill / 10).toFixed(1) });
      elPill.classList.toggle('is-bound', bound);
    }

    const nextBCls = rival.stats.bannerTone === 'bind' ? 'v03-dop-banner is-bind'
      : rival.stats.bannerTone === 'counter' ? 'v03-dop-banner is-counter'
      : rival.stats.bannerTone === 'warn' ? 'v03-dop-banner is-warn' : 'v03-dop-banner';
    if (hudCache.banner !== rival.stats.lastBanner || hudCache.bannerCls !== nextBCls) {
      hudCache.banner = rival.stats.lastBanner;
      hudCache.bannerCls = nextBCls;
      elBanner.textContent = hudCache.banner;
      elBanner.className = nextBCls;
    }
  }

  function dispose() {
    disposed = true;
    stop({ silent: true });
    hud.remove();
  }

  return {
    get active() { return active; },
    get inBind() { return active && bindPhysics.state.active; },
    get position() { return active ? rival.pos : null; },
    get playerBindPull() { return playerBindPull; },
    get difficulty() { return rival.difficulty; },
    get maxHp() { return rival.maxHp; },
    get playerHp() { return rival.playerHp; },
    get rivalHp() { return rival.rivalHp; },
    get rivalStamina() { return rival.rivalStamina; },
    get rivalRecoveringStamina() { return rival.rivalRecoveringStamina; },
    start,
    stop,
    canExecute,
    tryExecute,
    onPlayerDodge,
    updateBeforeAnim,
    resolveAfterAnim,
    dispose,
  };
}
