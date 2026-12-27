// First-fight tutorial drill & input lock controller extracted from story.js (R5, 2026-12-10).
// Owns lesson locks, tutorial wolf choreography (feed/charge/snap/stand), and coaching hint progression.
import {reducedMotion} from './accessibility.js';
import {SIGNATURE_SFX} from './combat-feel.js';

const LOCKABLE = Object.freeze(['move', 'camera', 'attack', 'dodge', 'guard', 'potion', 'jump']);
const NO_ROWS = Object.freeze([]);
const GAZE_THRESHOLD = 0.22; // ~12.5 deg off-center so encounter turn-in frames the wolf cleanly without locking input.
const GAZE_SECONDS = 0.45;

const DRILL = Object.freeze({
 turn: .5, breath: .6, rest: 1.3, flinch: .5, near: 1.65, far: 2.3,
 charge: Object.freeze({ready: .85, glintAt: .30, speed: 7, past: 2.6, min: 4.6, max: 10.5, half: .95, damage: 40, push: .9}),
 snap: Object.freeze({ready: .62, parryGlintLead: .16, impact: .28, seconds: .85, surge: 1.2, reach: 2, cone: .75, damage: 30, push: .6}),
});

export const TUTORIAL_BEATS = Object.freeze({
 turn: Object.freeze({dim: 0, cool: 0, sat: 1, hold: 0, fade: 0, fovPunch: .055, fovSeconds: .55}),
 unleash: Object.freeze({dim: 0, cool: 0, sat: 1, hold: 0, fade: 0, fovPunch: .065, fovSeconds: .48}),
});

const AROUND = Object.freeze([.5, 1, 1.4, 1.75, 2.1]);
const LIGHT_SWINGS = ['slash', 'attack'];

export function createCoachDrillController({
 api, doc, hud, log, getLog, scene, tips, coachState, hintSeconds, touch,
 getStarted, getContent, heightAt, wolfRunSpeed, wolfGait, holdWolf, releaseWolf, feedWolf, t,
 lessonUp = () => false, flashPoint = null, onEncounterBeat = null, isCameraControlled = null, reduced = reducedMotion,
}) {
 const activeLog = typeof getLog === 'function' ? getLog : () => log;
 const lessonActive = () => {
  const current = activeLog();
  const map = api.world?.mapId;
  if (map && map !== 'great-plains') return false;
  return getStarted() && current?.quest()?.id === 'M00' && current?.step()?.id === 'fight' && coachState.index < (getContent().COMBAT_HINTS?.length ?? 0);
 };
 const lessonWolf = () => lessonActive() ? getContent().COMBAT_HINTS[coachState.index]?.wolf ?? null : null;

 // A lesson of another way of fighting (sword and shield against the longsword) is passed over.
 const fits = hint => !hint?.style || hint.style === (api.combatStyle?.() ?? 'longsword');
 const longsword = () => api.world?.v03Longsword ?? null;
 let finishLine = null;
 let lockKey = '';
 let lockAllow = null;
 let lockFor = '';
 let wolfPlay = null;

 function allows(kind) {
  if (scene.active) return kind === 'dodge' && scene.rollWindow;
  if (!lessonActive()) return true;
  const allow = getContent().COMBAT_HINTS[coachState.index]?.allow;
  return !allow || allow.includes(kind);
 }

 function lockList(allow) {
  if (allow !== lockAllow) {
   lockFor = LOCKABLE.filter(kind => !allow.includes(kind)).join(' ');
   lockAllow = allow;
  }
  return lockFor;
 }

 function showLocks() {
  const allow = scene.active ? NO_ROWS : lessonActive() ? getContent().COMBAT_HINTS[coachState.index]?.allow : null;
  const key = allow ? lockList(allow) : '';
  if (key === lockKey) return;
  lockKey = key;
  if (key) doc.documentElement.dataset.v03Lock = key;
  else delete doc.documentElement.dataset.v03Lock;
 }

 const strike = {
  foe: null, play: null, phase: 'feed', time: 0, wait: 0, serial: 0, hp: 0, yaw: 0,
  dx: 0, dz: 0, sx: 0, sz: 0, left: 0, along: 0, dodged: false, hit: false, judged: false, slide: 0,
  glintReady: false, glintParry: false, side: 1, stand: 0,
 };
 const wolfTell = {
  shape: 2, x: 0, y: 0, z: 0, yaw: 0, width: 0, length: 0, startOffset: 0,
  radius: 0, halfAngle: 0, progress: 0, danger: 1, serial: 0,
 };
 const wolfSpot = {x: 0, z: 0}, wolfWay = {x: 0, z: 0};
 const glintPos = {x: 0, y: 0, z: 0};
 // Option A soft encounter gaze: eases camera alpha toward the wolf on turn-in without locking player controls.
 const gaze = {active: false, elapsed: 0, duration: GAZE_SECONDS, startAlpha: 0, delta: 0, lastApplied: 0};
 const userTurningCamera = () => {
  if (typeof isCameraControlled === 'function' && isCameraControlled()) return true;
  const input = api.input;
  return !!(input?.cameraPointers?.size > 0 || input?.mousePointer != null);
 };
 function cancelSoftGaze() { gaze.active = false; }
 function startSoftGaze(playerPos, wolfPos) {
  gaze.active = false;
  if (reduced() || userTurningCamera()) return false;
  const cam = api.world?.camera;
  if (!cam || !Number.isFinite(cam.alpha) || !playerPos || !wolfPos) return false;
  const dx = playerPos.x - wolfPos.x, dz = playerPos.z - wolfPos.z;
  if (dx * dx + dz * dz < 0.09) return false;
  const desired = Math.atan2(dz, dx);
  const delta = Math.atan2(Math.sin(desired - cam.alpha), Math.cos(desired - cam.alpha));
  if (Math.abs(delta) <= GAZE_THRESHOLD) return false;
  gaze.active = true;
  gaze.elapsed = 0;
  gaze.duration = GAZE_SECONDS;
  gaze.startAlpha = cam.alpha;
  gaze.delta = delta;
  gaze.lastApplied = cam.alpha;
  return true;
 }
 function stepSoftGaze(dt) {
  if (!gaze.active) return;
  const cam = api.world?.camera;
  if (!cam || !Number.isFinite(cam.alpha) || reduced() || userTurningCamera()) { gaze.active = false; return; }
  // Respect any direct external camera alpha change (keyboard/drag/touch) immediately.
  if (Math.abs(cam.alpha - gaze.lastApplied) > 0.02) { gaze.active = false; return; }
  gaze.elapsed += dt;
  const u = Math.min(1, gaze.elapsed / gaze.duration);
  const eased = u * u * (3 - 2 * u);
  const next = gaze.startAlpha + gaze.delta * eased;
  cam.alpha = next;
  gaze.lastApplied = next;
  if (u >= 1) gaze.active = false;
 }

 function glintWolf(foe, danger = false) {
  if (!flashPoint || !foe?.actor?.position) return false;
  const yaw = foe.actor.rotation?.y ?? strike.yaw ?? 0;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const head = foe.nodes?.head ?? foe.nodes?.jaw ?? null;
  const abs = head?.getAbsolutePosition?.();
  if (abs && Number.isFinite(abs.x) && Number.isFinite(abs.y) && Number.isFinite(abs.z)) {
   glintPos.x = abs.x + fx * .16; glintPos.y = abs.y + .08; glintPos.z = abs.z + fz * .16;
  } else {
   const P = foe.actor.position;
   glintPos.x = P.x + fx * .55; glintPos.y = P.y + .92; glintPos.z = P.z + fz * .55;
  }
  return flashPoint(danger ? 'glintDanger' : 'glint', glintPos.x, glintPos.y, glintPos.z);
 }

 // Mirror tutorial drill windup/bite into foe.tellState so attack-cue-fx draws swing ribbons without brain.update.
 function syncDrillTell(foe, active, remaining = -1, isCharge = false) {
  if (!foe) return;
  const s = foe.tellState ??= {serial: -1, charge: false, windup: false, total: 0, hold: 0, held: false, factor: 1, remaining: -1, since: 0, impactSerial: -1};
  if (!active) {
   if (s.windup) { s.windup = false; s.since = 0; s.impactSerial = s.serial; }
   s.remaining = -1; s.charge = false; s.factor = 1; s.hold = 0;
   return;
  }
  s.serial = 9000 + strike.serial;
  s.charge = isCharge;
  s.windup = true;
  s.remaining = remaining;
  s.factor = 1;
 }

 const wolfFree = (foe, x, z) => {
  const nav = api.world?.navigation;
  if (!nav?.free) return true;
  wolfSpot.x = x; wolfSpot.z = z;
  return nav.free(wolfSpot, foe.radius ?? .5);
 };

 function wolfMove(foe, ux, uz, dist) {
  const P = foe.actor.position, x = P.x + ux * dist, z = P.z + uz * dist;
  if (!wolfFree(foe, x, z)) return false;
  P.x = x; P.z = z; P.y = heightAt(x, z);
  return true;
 }

 // Something stands between them (the wagon, the fallen horse): along it, on the side taken last, else on the other.
 // The wolf used to stop there: it never bit, and the lesson of the parry had nothing to parry (2026-12-28).
 function wolfAround(foe, ux, uz, dist) {
  for (let turn = 0; turn < 2; turn++) {
   for (const a of AROUND) {
    const c = Math.cos(a), s = Math.sin(a) * strike.side, x = ux * c + uz * s, z = uz * c - ux * s;
    if (wolfMove(foe, x, z, dist)) { wolfWay.x = x; wolfWay.z = z; return true; }
   }
   strike.side = -strike.side;
  }
  return false;
 }

 function wolfFace(actor, tx, tz, dt, rate = 7) {
  if (!actor.rotation) return;
  let turn = Math.atan2(tx - actor.position.x, tz - actor.position.z) - actor.rotation.y;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  const step = rate * dt;
  actor.rotation.y += Math.abs(turn) <= step ? turn : Math.sign(turn) * step;
 }

 const wolfRest = (foe, wait) => {
  strike.phase = 'rest'; strike.time = 0; strike.wait = wait; foe.storyTell = null; syncDrillTell(foe, false);
 };

 function drillWolf(foe, play, dt, hurt) {
  const actor = foe.actor, player = api.getPlayer?.();
  if (!actor?.position || !player?.position) {
   if (foe.storyHold) releaseWolf(foe);
   return;
  }
  if (strike.foe !== foe) { strike.foe = foe; strike.play = null; }
  if (!foe.storyHold) holdWolf(foe);
  const P = actor.position, W = player.position, controller = api.getController?.(), state = controller?.guarding ? 'guard' : controller?.shieldPending ? 'shieldPush' : controller?.state;
  if (strike.play !== play) {
   const turned = strike.play === null || strike.play === 'feed';
   strike.play = play;
   // Preserve an active parry/block flinch recoil when a successful guard immediately advances the lesson.
   if (strike.phase !== 'flinch') wolfRest(foe, turned ? DRILL.turn : DRILL.breath);
   if (turned) {
    glintWolf(foe, true);
    onEncounterBeat?.(TUTORIAL_BEATS.turn);
    api.playSound?.(SIGNATURE_SFX.wolfSnarl, {position: P, volume: .72, rate: .92});
    startSoftGaze(W, P);
   }
  }
  if (!(dt > 0)) return;
  stepSoftGaze(dt);
  foe.tickFlash?.(dt);
  strike.time += dt; P.y = heightAt(P.x, P.z); scene.wolfRate = 1;
  const gapX = W.x - P.x, gapZ = W.z - P.z, dist = Math.hypot(gapX, gapZ);
  if (hurt && strike.phase !== 'charge') {
   strike.phase = 'flinch'; strike.time = 0; foe.storyTell = null; syncDrillTell(foe, false);
   strike.slide = controller?.state === 'shieldPush' ? .65 : controller?.state === 'judgment' ? .85 : .25;
  }
  if (strike.phase === 'flinch') {
   scene.wolfGait = 'flinch';
   const k = Math.max(0, 1 - strike.time / DRILL.flinch);
   if (dist > 1e-3 && k > 0 && !wolfMove(foe, -gapX / dist, -gapZ / dist, strike.slide * 2 / DRILL.flinch * k * dt)) strike.slide = 0;
   if (strike.time >= DRILL.flinch) wolfRest(foe, DRILL.breath);
   return;
  }
  if (strike.phase === 'close') {
   const speed = wolfRunSpeed(foe);
   if (dist <= DRILL.near) { strike.stand = 0; wolfRest(foe, .2); scene.wolfGait = 'stand'; return; }
   const ux = gapX / dist, uz = gapZ / dist, step = Math.min(dist - DRILL.near + .05, speed * dt);
   if (wolfMove(foe, ux, uz, step)) wolfFace(actor, W.x, W.z, dt, 12);
   // Near enough for its teeth already: it bites from where it stands.
   else if (dist <= DRILL.snap.reach - .1 || !wolfAround(foe, ux, uz, step)) { strike.stand = dist; wolfRest(foe, .2); scene.wolfGait = 'stand'; return; }
   else wolfFace(actor, P.x + wolfWay.x, P.z + wolfWay.z, dt, 12);
   wolfGait(foe, speed); return;
  }
  if (strike.phase === 'ready') {
   // Crouch anticipation pose instead of frozen stand (uses Wolf_Backward_Brace_V02 in holdWolf).
   scene.wolfGait = 'brace';
   const spec = DRILL[play];
   wolfTell.progress = Math.max(.04, Math.min(1, strike.time / spec.ready));
   if (play === 'charge') {
    syncDrillTell(foe, true, Math.max(0, spec.ready - strike.time), true);
    if (!strike.glintReady && strike.time >= spec.glintAt) {
     strike.glintReady = true;
     glintWolf(foe, true);
    }
    if (wolfTell.progress >= .4 && state === 'dodge') strike.dodged = true;
   } else {
    syncDrillTell(foe, true, Math.max(0, spec.ready - strike.time) + DRILL.snap.impact, false);
    // Fire golden parry-timing glint on the stationary crouched wolf ~0.44s before bite contact
    // (0.16s brace tail + 0.28s bite windup) so human reaction time lands squarely inside the 0.25s parry window.
    if (!strike.glintParry && strike.time >= spec.ready - spec.parryGlintLead) {
     strike.glintParry = true;
     glintWolf(foe, false);
     api.playSound?.(SIGNATURE_SFX.glintParry, {position: P, volume: .42, rate: 1.48});
    }
   }
   if (strike.time < spec.ready) return;
   strike.phase = play === 'charge' ? 'charge' : 'bite'; strike.time = 0;
   if (play !== 'charge') strike.dodged = false;
   strike.hit = false; strike.judged = false; strike.along = 0; strike.sx = P.x; strike.sz = P.z;
   if (play === 'charge') {
    syncDrillTell(foe, false);
    api.playSound?.('land', {position: P, volume: .38, rate: 1.35});
   }
   return;
  }
  if (strike.phase === 'charge') {
   const C = DRILL.charge, step = Math.min(strike.left, C.speed * dt);
   wolfTell.progress = .96; strike.dodged ||= state === 'dodge';
   const moved = step > 0 && wolfMove(foe, strike.dx, strike.dz, step);
   if (moved) { strike.left -= step; strike.along += step; }
   wolfGait(foe, C.speed);
   const ahead = (W.x - strike.sx) * strike.dx + (W.z - strike.sz) * strike.dz;
   if (!strike.judged && strike.along >= ahead - .35) {
    strike.judged = true;
    const aside = Math.abs((W.x - strike.sx) * strike.dz - (W.z - strike.sz) * strike.dx);
    if (aside <= C.half && ahead > -.5 && foe.brain?.hp > 0) {
     foe.player ??= player;
     if (state === 'dodge') foe.onDamage?.(W.clone ? W.clone() : W, 'Dodge', false, 'evade', 0, false, null, foe);
     else { strike.hit = true; foe.hitPlayer?.(C.damage, P, {push: C.push}); }
    }
   }
   if (!moved || strike.left <= 0) {
    if (!strike.judged) strike.judged = true;
    if (!strike.hit && strike.dodged) coachState.evaded = true;
    wolfRest(foe, DRILL.rest);
   }
   return;
  }
  if (strike.phase === 'bite') {
   const S = DRILL.snap; scene.wolfGait = 'snap';
   if (strike.time < S.impact) {
    syncDrillTell(foe, true, Math.max(0, S.impact - strike.time), false);
    const yaw = actor.rotation?.y ?? strike.yaw;
    wolfMove(foe, Math.sin(yaw), Math.cos(yaw), S.surge * (1 - strike.time / S.impact) * dt);
   }
   if (!strike.judged && strike.time >= S.impact) {
    strike.judged = true; foe.storyTell = null; syncDrillTell(foe, false);
    let off = Math.atan2(gapX, gapZ) - (actor.rotation?.y ?? strike.yaw);
    off = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
    if (dist <= S.reach && off <= S.cone + .2 && foe.brain?.hp > 0) {
     foe.player ??= player;
     const at = W.clone ? W.clone() : W;
     // The longsword answers first: the bite comes straight on, so the middle guard (or F just before) turns it.
     const met = state === 'dodge' ? null : longsword()?.evaluateIncomingHit?.({foe, source: P, line: 'center'}) ?? null;
     if (met && (met.outcome === 'timing_parry' || met.outcome === 'clash_parry' || met.outcome === 'blade_block')) {
      try { (met.outcome === 'blade_block' ? api.battle?.combat?.onSwordBlock : api.battle?.combat?.onSwordParry)?.(foe, met); } catch (error) { console.warn('[sword parry]', error); }
      foe.onDamage?.(at, met.outcome === 'blade_block' ? 'GUARD' : 'PARRY', met.outcome !== 'blade_block', 'block', 0, false, null, foe);
      foe.triggerFlash?.(.45, {parry: true});
      strike.phase = 'flinch'; strike.time = 0; strike.slide = met.outcome === 'blade_block' ? .3 : 1.05;
      coachState.blocked = true;
      return;
     }
     if (state === 'dodge') foe.onDamage?.(at, 'Dodge', false, 'evade', 0, false, null, foe);
     else if (state === 'guard' || state === 'shieldPush') {
      const action = controller?.action;
      const actionId = action?.id ?? action?.actionId;
      const actionElapsed = Number.isFinite(action?.elapsed) ? action.elapsed : action?.actionElapsed;
      const casting = action?.state === 'shieldPush' && actionId != null;
      const just = api.battle?.combat?.justGuard;
      const isJust = !!(just && casting && Number.isFinite(actionElapsed) && actionElapsed <= just.window);
      if (isJust) {
       foe.lastHit = '저스트 가드';
       try { api.battle.combat.onJustGuard?.(foe); } catch (error) { console.warn('[just guard]', error); }
       foe.onDamage?.(at, 'BLOCK', false, 'block', 0, false, null, foe);
       foe.triggerFlash?.(.45, {parry: true});
       strike.phase = 'flinch'; strike.time = 0; strike.slide = 1.05;
      } else {
       foe.onDamage?.(at, 'BLOCK', false, 'block', 0, false, null, foe);
       api.playSound?.('block', {position: W, volume: .85});
       foe.triggerFlash?.(.24);
       // Regular held block absorbs in place (flinch pose without sliding out of follow-up melee reach);
       // timed Ember Parry above drives the full knockback recoil slide.
       strike.phase = 'flinch'; strike.time = 0; strike.slide = 0;
      }
      if (state === 'guard' || controller?.shieldPending || isJust) coachState.blocked = true;
      return;
     } else foe.hitPlayer?.(S.damage, P, {push: S.push});
    }
   }
   if (strike.time >= S.seconds) wolfRest(foe, DRILL.rest);
   return;
  }
  scene.wolfGait = 'stand'; wolfFace(actor, W.x, W.z, dt);
  if (play === 'stand') {
   if (dist > DRILL.far) { strike.phase = 'close'; strike.time = 0; }
   return;
  }
  if (strike.time < strike.wait) return;
  if (play === 'snap' && dist > (strike.stand && strike.stand <= DRILL.snap.reach - .1 ? DRILL.snap.reach - .1 : DRILL.near + .1)) { strike.phase = 'close'; strike.time = 0; return; }
  if (actor.rotation && dist > 1e-3) actor.rotation.y = Math.atan2(gapX, gapZ);
  strike.phase = 'ready'; strike.time = 0; strike.dodged = false; strike.glintReady = false; strike.glintParry = false;
  const yaw = actor.rotation?.y ?? Math.atan2(gapX, gapZ);
  strike.yaw = yaw;
  wolfTell.x = P.x; wolfTell.y = P.y; wolfTell.z = P.z; wolfTell.yaw = yaw;
  wolfTell.progress = .04; wolfTell.serial = ++strike.serial;
  if (play === 'charge') {
   const C = DRILL.charge, length = Math.max(C.min, Math.min(C.max, dist + C.past));
   strike.dx = Math.sin(yaw); strike.dz = Math.cos(yaw); strike.left = length;
   wolfTell.shape = 2; wolfTell.width = Math.max(1.35, (foe.radius ?? .65) * 2.15 + .55);
   wolfTell.length = length; wolfTell.startOffset = -.2; wolfTell.radius = length; wolfTell.halfAngle = 0; wolfTell.danger = 1;
  } else {
   const S = DRILL.snap;
   wolfTell.shape = 1; wolfTell.radius = S.reach; wolfTell.width = S.reach * 2;
   wolfTell.length = S.reach; wolfTell.startOffset = 0; wolfTell.halfAngle = S.cone; wolfTell.danger = 0;
  }
  foe.storyTell = wolfTell;
 }

 function directWolf(dt = 0) {
  // Lessons of the opening fight only. A chapter without them holds beasts for reasons of its own (chapter 2: the hill
  // without its bear, a told picture): this let them go again every frame, with a snarl, and the bear stood there (user 2026-12-23).
  if (!getContent().COMBAT_HINTS?.length) { wolfPlay = null; return; }
  const lesson = lessonActive() ? getContent().COMBAT_HINTS[coachState.index] : null;
  const play = scene.active ? 'hold' : lesson?.wolf ?? null;
  for (const foe of api.battle.encounters ?? []) {
   const brain = foe.brain;
   if (!foe.active || !brain || !(brain.hp > 0)) continue;
   const hurt = strike.foe === foe && brain.hp < strike.hp - .01;
   if (play) {
    brain.hp = Math.max(brain.hp, brain.maxHp * .35);
    const combat = api.battle.combat;
    if (combat && combat.hp < combat.maxHp * .35) combat.hp = combat.maxHp * .35;
   }
   if (play === 'feed') {
    if (!foe.storyHold && !scene.active) feedWolf(foe);
    strike.foe = foe; strike.play = 'feed'; strike.phase = 'feed';
   } else if ((play === 'charge' || play === 'snap' || play === 'stand') && !scene.active) {
    drillWolf(foe, play, dt, hurt);
   } else if (!scene.active && (foe.storyHold && !foe.storyHold.told || foe.storyTell)) {
    strike.foe = null; strike.play = null; syncDrillTell(foe, false); cancelSoftGaze();
    foe.triggerFlash?.(0);
    releaseWolf(foe);
    glintWolf(foe, true);
    onEncounterBeat?.(TUTORIAL_BEATS.unleash);
    api.playSound?.(SIGNATURE_SFX.wolfSnarl, {position: foe.actor?.position, volume: .72, rate: 1.08});
    api.playSound?.('land', {position: foe.actor?.position, volume: .45, rate: .62});
   }
   if (strike.foe === foe) strike.hp = brain.hp;
   if (play === 'hold' && brain.mode !== 'attack' && brain.mode !== 'down' && brain.mode !== 'recover') {
    brain.behavior = 'observe'; brain.observation = Math.max(brain.observation ?? 0, .6);
   }
   if (play !== wolfPlay) brain.configureAttacks?.({});
  }
  wolfPlay = play;
 }

 // The line and the ring are given back, unless a later lesson has them (party/party-lessons.js).
 function hush() {
  if (lessonUp()) return;
  hud.setHint(null);
  if (!tips.showing) hud.setRing(null);
 }

 function coach(dt = 0) {
  const current = activeLog(), quest = current?.quest(), step = current?.step(), hints = getContent().COMBAT_HINTS ?? [];
  directWolf(dt); showLocks();
  const map = api.world?.mapId;
  if (scene.active || (map && map !== 'great-plains')) {
   hush();
   return;
  }
  if (quest?.id === 'M00' && step?.id === 'fight' && coachState.index >= hints.length) {
   if (lessonUp()) return; // wounded in the free fight: the potion is shown first
   hud.setHint(finishLine ??= t('hint.finishWolf'));
   if (!tips.showing) hud.setRing(null);
   return;
  }
  if (quest?.id !== 'M00' || step?.id !== 'fight') {
   hush();
   return;
  }
  const controller = api.getController(), player = api.getPlayer()?.position, camera = api.world.camera;
  if (player) {
   if (coachState.lastX !== null) coachState.moved += Math.hypot(player.x - coachState.lastX, player.z - coachState.lastZ);
   coachState.lastX = player.x; coachState.lastZ = player.z;
  }
  if (coachState.alpha === null && camera) coachState.alpha = camera.alpha;
  const sword = longsword()?.state;
  if (sword && sword.strikeId !== coachState.strikeId) {
   // The first reading only marks where the count stands: a cut made before the lesson does not finish it.
   // A tap counts one up too, with the last cut's line still written there: only what is done from a guard is a cut.
   if (coachState.strikeId !== undefined && sword.active !== false && sword.transition?.isStrike) { coachState.cuts = (coachState.cuts ?? 0) + 1; coachState.blows = (coachState.blows ?? 0) + 1; }
   coachState.strikeId = sword.strikeId;
  }
  const stateName = controller?.guarding ? 'guard' : controller?.shieldPending ? 'shieldPending' : controller?.state;
  // Each light swing, chained or not (done.blows).
  const swing = LIGHT_SWINGS.includes(stateName) ? controller.action?.id ?? stateName + (controller.attackIndex ?? 0) : null;
  if (swing !== null && swing !== coachState.swing) coachState.blows = (coachState.blows ?? 0) + 1;
  coachState.swing = swing;
  for (; coachState.index < hints.length; coachState.index++) {
   if (!fits(hints[coachState.index])) continue;
   const done = hints[coachState.index].done;
   const chained = controller?.attackIndex ?? 0;
   const acting = done.states ? done.states.includes(stateName) && (!done.combo || chained >= done.combo) && (!done.charged || chained === 0) : false;
   if (done.hold) { if (acting) coachState.held += dt; }
   const finished = coachState.shown >= hintSeconds || (
    done.moved !== undefined ? coachState.moved >= done.moved
     : done.camera !== undefined ? Math.abs((camera?.alpha ?? 0) - (coachState.alpha ?? 0)) >= done.camera
      : done.evade ? coachState.evaded
       : done.block ? coachState.blocked
        : done.cuts ? (coachState.cuts ?? 0) >= done.cuts
         : done.hold ? coachState.held >= done.hold
          : acting || !!done.blows && (coachState.blows ?? 0) >= done.blows
   );
   if (!finished) break;
   coachState.shown = 0; coachState.moved = 0; coachState.held = 0; coachState.nudge = 0;
   coachState.evaded = false; coachState.blocked = false; coachState.cuts = 0; coachState.blows = 0; coachState.alpha = camera?.alpha ?? null;
  }
  showLocks(); directWolf();
  coachState.shown += dt;
  const hint = hints[coachState.index];
  const tapped = hint?.done.hold || hint?.done.block
   ? stateName === 'shieldPush'
   : hint?.done.charged ? (stateName === 'attack' || stateName === 'slash') && (controller?.attackIndex ?? 0) > 0 : false;
  if (tapped && coachState.nudgeFrom !== stateName) coachState.nudge = 3;
  coachState.nudgeFrom = tapped ? stateName : null;
  coachState.nudge = Math.max(0, coachState.nudge - dt);
  if (hint) hud.setHint(coachState.nudge > 0 ? t('hint.holdLonger') : hint.text, touch ? hint.touch : hint.keys);
  else hud.setHint(finishLine ??= t('hint.finishWolf'));
  if (!tips.showing) hud.setRing(hint?.target ?? null);
 }

 return {
  strike,
  lessonActive,
  lessonWolf,
  allows,
  showLocks,
  directWolf,
  coach,
  get gazeActive() { return gaze.active; },
  cancelSoftGaze,
  resetStrike() { strike.foe = null; strike.play = null; cancelSoftGaze(); },
 };
}
