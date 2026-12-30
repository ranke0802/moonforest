// Opening fallen-driver poses, wreck-avoiding Dijkstra routing, and wagon-righting physics
// extracted from story.js (R5, 2026-12-10).
import {Quaternion, Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createLiePose, createFlailPose, createRisePoses, createBodyContact, createPushPose} from './story-poses.js';
import {tipQuaternion} from './wagon-rig.js';
import {layOnBack} from './bone-pose.js';
import {WAGON_SEAT} from './wagon-model.js';
import {t, speaker} from './i18n.js';

const WRECK = Object.freeze([[-3.2, 1.5, .2, 4.35], [1.5, 5.3, -1.2, 2.3]]);
const WRECK_MARGIN = .5;
const DRIVER_PACE = 1.8;
const THANKS_RANGE = 2.4;
const THANKS_STAND = 1.9;
export const LIFT_PUSHES = 3;
const HEAVE_SECONDS = .55;
const PUSH_RANGE = 2.5;
const PUSH_RANGE_SQ = PUSH_RANGE * PUSH_RANGE;
const LIFT_REACH = Object.freeze([[0, 2.05, 1.3], [1 / 3, 2.75, 1.45], [2 / 3, 4.05, 1.9], [1, 4.95, 1]]);
const LIFT_ALONG = Object.freeze({player: -.7, helper: .9});
const HELPER_OUT_CLEARANCE = .18;
const COUNT_KEYS = Object.freeze(['lift.one', 'lift.two', 'lift.three']);
const CHEER_SECONDS = 1.6;
// Seconds until the arms that held the reins have left them (wagon-reins.js).
const LET_GO = .35;

export function createDriverLiftController({
 api, hud, log, getLog, scene, wagonRig, wagonFall, driverDown, ease,
 openingWagon, heightAt, freeNear, getWagonModel, getDriverMember,
 isDisposed, isTalking, isDialogueOpen, setNearAndInteract,
 setPrompt, sayOver, clearBubble, emit, easeHands = null,
}) {
 const activeLog = typeof getLog === 'function' ? getLog : () => log;
 const fallen = {
  ahead: {x: 0, z: 1}, state: 'up', time: 0, stir: 0, groan: 0,
  member: null, lie: null, flail: null, rise: null, contact: null,
  ankle: 0, headYaw: 0, hipUp: 0, thrown: false, released: false,
  at: {x: 0, z: 0}, dir: {x: 0, z: 0}, bench: new Vector3(),
  upQ: new Quaternion(), riseQ: new Quaternion(), sideQ: new Quaternion(),
  lieQ: new Quaternion(), freeQ: new Quaternion(),
 };

 function resetDriver() {
  if (fallen.member) {
   try { fallen.member.visual.overlay?.(null); fallen.member.visual.hold?.(null); } catch {}
  }
  fallen.state = 'up'; fallen.time = 0; fallen.stir = 0; fallen.groan = 0;
  fallen.thrown = false; fallen.released = false; fallen.member = null;
  fallen.lie = null; fallen.flail = null; fallen.rise = null; fallen.contact = null;
 }

 const span = (time, row) => ease((time - row[0]) / row[1]);

 function driverOverlay(root, asset, dt) {
  const F = fallen, D = driverDown;
  if (F.state === 'up' || !root.rotationQuaternion) return;
  if (!F.lie) {
   const nodes = asset.transformNodes;
   F.lie = createLiePose(root, {nodes});
   F.flail = createFlailPose(root, {nodes});
   F.rise = createRisePoses(root, {nodes});
   F.contact = createBodyContact(root, {nodes});
   F.ankle = F.lie.feetAbove();
  }
  const hips = F.lie.hips;
  if (!hips) return;
  F.time += dt;
  const at = F.at, ground = heightAt(at.x, at.z), time = F.time;
  let lie = 1, flail = 0, sit = 0, hand = 0, feet = 0, stand = 0, hx = at.x, hy = ground + D.hips, hz = at.z;
  const feetAt = D.sitSeconds + D.holdSeconds, standAt = feetAt + D.crouchSeconds;
  if (F.state === 'thrown') {
   const wagon = getWagonModel()?.root ?? null, leave = span(time, D.leave), k = span(time, D.travel);
   Quaternion.SlerpToRef(F.sideQ, F.lieQ, span(time, D.turn), F.freeQ);
   Quaternion.SlerpToRef(wagon?.rotationQuaternion ?? F.upQ, F.freeQ, leave, root.rotationQuaternion);
   lie = span(time, D.loosen);
   flail = ease((time - D.flail[0]) / D.flail[1]) * (1 - ease((time - D.flail[2]) / D.flail[3]));
   if (wagon) {
    wagon.computeWorldMatrix(true);
    Vector3.TransformCoordinatesFromFloatsToRef(D.bench[0], D.bench[1] + F.hipUp, D.bench[2], wagon.getWorldMatrix(), F.bench);
   }
   const short = (1 - ease((time - D.slide[0]) / D.slide[1])) * D.slide[2], lx = at.x - F.dir.x * short, lz = at.z - F.dir.z * short;
   const gx = lx - F.bench.x, gz = lz - F.bench.z, along = gx * F.ahead.x + gz * F.ahead.z, ka = 1 - (1 - k) * (1 - k), ks = k * k;
   hx = F.bench.x + F.ahead.x * along * ka + (gx - F.ahead.x * along) * ks;
   hz = F.bench.z + F.ahead.z * along * ka + (gz - F.ahead.z * along) * ks;
   hy = F.bench.y + (hy - F.bench.y) * k + Math.sin(k * Math.PI) * D.arc;
   if (!F.released && time >= D.release) { F.released = true; F.member?.visual.hold?.(null, true); }
   if (time >= D.throwSeconds) F.state = 'down';
  } else {
   if (F.state === 'rising') {
    sit = ease(time / D.sitSeconds);
    hand = ease((time - D.sitSeconds) / D.holdSeconds);
    feet = ease((time - feetAt) / D.crouchSeconds);
    stand = ease((time - standAt) / D.standSeconds);
    lie = 1 - sit;
   }
   Quaternion.SlerpToRef(F.riseQ, F.lieQ, lie, root.rotationQuaternion);
   if (F.state === 'down') {
    F.stir += dt;
    const s = F.stir, wince = Math.max(0, Math.sin(s * .47 + .6));
    F.groan = Math.min(1, s / 1.5) * Math.max(0, Math.min(1, .42 + .24 * Math.sin(s * .83) + .2 * Math.sin(s * 1.37 + 1.1) + .5 * wince * wince * wince * wince * wince * wince));
   } else F.groan = Math.max(0, F.groan - dt * 3);
  }
  const since = time - D.impact;
  const jolt = F.thrown && F.state !== 'rising' && since > 0 ? ease(since / D.jolt[0]) * Math.exp(-Math.max(0, since - D.jolt[0]) * D.jolt[1]) : 0;
  root.computeWorldMatrix(true);
  if (F.state === 'rising') {
   F.rise.fade.keep();
   F.lie.apply(1, F.groan); F.rise.sitUp.apply(ease(time / D.riseIn), sit);
   if (time >= D.sitSeconds) F.rise.hand.apply(1, hand);
   if (time >= feetAt) F.rise.feet.apply(1, feet);
   if (stand > 0) F.rise.fade.release(stand);
  } else {
   if (F.state === 'thrown' && time < LET_GO) easeHands?.(root, asset, 1 - ease(time / LET_GO));
   if (flail > 0) F.flail.apply(flail);
   if (lie > 0) F.lie.apply(lie, Math.max(F.groan, jolt));
  }
  hips.computeWorldMatrix(true);
  const ox = hips.absolutePosition.x - root.position.x, oy = hips.absolutePosition.y - root.position.y, oz = hips.absolutePosition.z - root.position.z;
  const rest = ground + F.contact.lift(F.ankle), lying = hy - oy;
  root.position.set(hx - ox + (at.x - hx + ox) * stand, F.state === 'thrown' ? Math.max(rest, lying) : rest + Math.max(0, lying - rest) * lie, hz - oz + (at.z - hz + oz) * stand);
  // Where he lies and sits, the new meadow (0.4, look/ground-clear.js) stays low.
  api.world?.lookClear?.(hx, hz, 1.45, .5);
  if (F.state === 'rising' && time >= standAt + D.standSeconds) {
   const member = F.member, yaw = F.headYaw + Math.PI;
   resetDriver();
   member?.visual.place(at.x, ground, at.z, yaw);
  }
  return F.state === 'down' ? 1 / 30 : 0;
 }

 function layDriver(member, state) {
  const prop = openingWagon();
  if (!member?.visual?.overlay || !prop) return false;
  const yaw = prop.yaw ?? 0, fx = Math.sin(yaw), fz = Math.cos(yaw), sx = Math.cos(yaw) * wagonFall, sz = -Math.sin(yaw) * wagonFall;
  const H = driverDown.head, B = driverDown.bench;
  const seated = state === 'thrown' ? member.visual.holding ?? null : null, height = member.visual.height ?? 1.7;
  resetDriver();
  fallen.member = member; fallen.state = state; fallen.thrown = state === 'thrown'; fallen.released = false; fallen.time = 0;
  fallen.ahead.x = fx; fallen.ahead.z = fz; fallen.at.x = member.npc.x; fallen.at.z = member.npc.z;
  fallen.hipUp = seated ? WAGON_SEAT.hips * height / WAGON_SEAT.height : .95 * height / 1.85;
  if (seated) member.visual.hold(seated, 0);
  fallen.headYaw = Math.atan2(fx * H[0] + sx * H[1], fz * H[0] + sz * H[1]);
  layOnBack(fallen.lieQ, fallen.headYaw);
  tipQuaternion(fallen.sideQ, yaw, wagonFall, Math.PI / 2);
  Quaternion.RotationYawPitchRollToRef(state === 'thrown' ? yaw : fallen.headYaw + Math.PI, 0, 0, fallen.upQ);
  Quaternion.RotationYawPitchRollToRef(fallen.headYaw + Math.PI, 0, 0, fallen.riseQ);
  const ground = heightAt(fallen.at.x, fallen.at.z), bx = prop.x + fx * B[2], bz = prop.z + fz * B[2], gap = Math.hypot(fallen.at.x - bx, fallen.at.z - bz) || 1;
  fallen.dir.x = (fallen.at.x - bx) / gap; fallen.dir.z = (fallen.at.z - bz) / gap;
  fallen.bench.set(bx, heightAt(bx, bz) + B[1] + fallen.hipUp, bz);
  member.x = fallen.at.x; member.z = fallen.at.z;
  member.visual.place(fallen.at.x, ground, fallen.at.z, fallen.headYaw + Math.PI);
  member.visual.overlay(driverOverlay);
  return true;
 }

 // ----- wreck-avoiding Dijkstra route -----
 const route = {member: null, points: [], index: 0, yaw: null, then: null};

 function crossesWreck(a0, s0, a1, s1) {
  for (const box of WRECK) {
   const loA = box[0] - WRECK_MARGIN + .02, hiA = box[1] + WRECK_MARGIN - .02;
   const loS = box[2] - WRECK_MARGIN + .02, hiS = box[3] + WRECK_MARGIN - .02;
   const da = a1 - a0, ds = s1 - s0;
   let enter = 0, leave = 1, hit = true;
   for (let i = 0; i < 4 && hit; i++) {
    const p = i === 0 ? -da : i === 1 ? da : i === 2 ? -ds : ds;
    const q = i === 0 ? a0 - loA : i === 1 ? hiA - a0 : i === 2 ? s0 - loS : hiS - s0;
    if (p === 0) { if (q < 0) hit = false; }
    else {
     const ratio = q / p;
     if (p < 0) { if (ratio > leave) hit = false; else if (ratio > enter) enter = ratio; }
     else { if (ratio < enter) hit = false; else if (ratio < leave) leave = ratio; }
    }
   }
   if (hit && leave - enter > 1e-4) return true;
  }
  return false;
 }

 function buildRoute(fromX, fromZ, toX, toZ) {
  const prop = openingWagon(), points = route.points;
  points.length = 0;
  if (!prop) { points.push({x: toX, z: toZ}); return points; }
  const yaw = prop.yaw ?? 0, fx = Math.sin(yaw), fz = Math.cos(yaw), sx = Math.cos(yaw) * wagonFall, sz = -Math.sin(yaw) * wagonFall, m = WRECK_MARGIN;
  const nodes = [
   [(fromX - prop.x) * fx + (fromZ - prop.z) * fz, (fromX - prop.x) * sx + (fromZ - prop.z) * sz],
   [(toX - prop.x) * fx + (toZ - prop.z) * fz, (toX - prop.x) * sx + (toZ - prop.z) * sz],
  ];
  for (const box of WRECK) {
   for (const a of [box[0] - m, box[1] + m]) {
    for (const c of [box[2] - m, box[3] + m]) {
     if (!WRECK.some(other => other !== box && a > other[0] - m && a < other[1] + m && c > other[2] - m && c < other[3] + m)) {
      nodes.push([a, c]);
     }
    }
   }
  }
  const cost = nodes.map((_, i) => i ? Infinity : 0), before = nodes.map(() => -1), done = nodes.map(() => false);
  for (;;) {
   let best = -1;
   for (let i = 0; i < nodes.length; i++) if (!done[i] && cost[i] < Infinity && (best < 0 || cost[i] < cost[best])) best = i;
   if (best < 0 || best === 1) break;
   done[best] = true;
   for (let i = 0; i < nodes.length; i++) {
    if (done[i] || crossesWreck(nodes[best][0], nodes[best][1], nodes[i][0], nodes[i][1])) continue;
    const next = cost[best] + Math.hypot(nodes[i][0] - nodes[best][0], nodes[i][1] - nodes[best][1]);
    if (next < cost[i]) { cost[i] = next; before[i] = best; }
   }
  }
  if (cost[1] < Infinity) {
   for (let i = before[1]; i > 0; i = before[i]) {
    points.unshift({x: prop.x + fx * nodes[i][0] + sx * nodes[i][1], z: prop.z + fz * nodes[i][0] + sz * nodes[i][1]});
   }
  }
  points.push({x: toX, z: toZ});
  return points;
 }

 function stepRoute() {
  const member = route.member, p = route.points[route.index], from = member.visual.position, last = route.index === route.points.length - 1;
  member.visual.walkTo(p.x, p.z, {yaw: last && route.yaw !== null ? route.yaw : Math.atan2(p.x - (from?.x ?? p.x), p.z - (from?.z ?? p.z)), heightAt, speed: DRIVER_PACE});
 }

 function sendDriver(member, x, z, yaw = null, then = null) {
  const from = member?.visual?.position;
  if (!from || !member.visual.walkTo) return false;
  buildRoute(from.x, from.z, x, z);
  route.member = member; route.index = 0; route.yaw = yaw; route.then = then;
  stepRoute();
  return true;
 }

 function stopRoute() { route.member = null; route.then = null; route.points.length = 0; }

 function followRoute() {
  const member = route.member;
  if (!member) return;
  const at = member.visual.position, p = route.points[route.index];
  if (!at || !p) { stopRoute(); return; }
  const dx = p.x - at.x, dz = p.z - at.z;
  if (dx * dx + dz * dz > .09) return;
  if (++route.index < route.points.length) { stepRoute(); return; }
  const then = route.then;
  stopRoute();
  then?.();
 }

 // ----- driver thanks & wagon lift -----
 const thanks = {done: false};
 const reach = {out: 0, hands: 0};
 const lift = {
  active: false, spot: null, helper: null, count: 0, from: 1, to: 1, time: 0, member: null,
  cued: false, caption: 0, called: -1, callIn: 0, holding: false, clip: false, weight: 0,
  high: 0, step: 0, pose: null, rest: 0, observer: null, scene: null, root: null,
  helperPose: null, helperRest: 0, helperWeight: 0, letGo: null, cheer: 0, cheerMember: null,
 };
 const pushPoses = new WeakMap();

 function liftReach(tip) {
  const rows = LIFT_REACH;
  let i = 1;
  while (i < rows.length - 1 && tip > rows[i][0]) i++;
  const a = rows[i - 1], b = rows[i], k = Math.max(0, Math.min(1, (tip - a[0]) / (b[0] - a[0])));
  reach.out = a[1] + (b[1] - a[1]) * k;
  reach.hands = a[2] + (b[2] - a[2]) * k;
  return reach;
 }

 function driverThanks() {
  const driverMember = getDriverMember();
  if (!driverMember || thanks.done || fallen.state !== 'up' || lift.active || isTalking() || isDialogueOpen() || route.member || scene.active) return;
  const player = api.getPlayer?.()?.position, at = driverMember.visual.position;
  if (!player || !at) return;
  const dx = at.x - player.x, dz = at.z - player.z, gap = Math.hypot(dx, dz) || 1;
  if (gap <= THANKS_RANGE) {
   if (api.battle.combatCount > 0) return;
   thanks.done = true;
   setNearAndInteract(driverMember);
   return;
  }
  sendDriver(driverMember, player.x + dx / gap * THANKS_STAND, player.z + dz / gap * THANKS_STAND, Math.atan2(-dx, -dz));
 }

 function driverMotion() {
  const driverMember = getDriverMember();
  if (!driverMember) return;
  const current = activeLog(), quest = current?.quest()?.id === 'M00', step = quest ? current.step()?.id : null, down = step === 'fight';
  if (down && fallen.state === 'up') layDriver(driverMember, 'down');
  else if (!down && fallen.state === 'down') { fallen.state = 'rising'; fallen.time = 0; }
  if (step === 'wagon') driverThanks();
  followRoute();
 }

 function driverPlaced() {
  if (lift.holding) return true;
  const at = lift.member?.visual?.position;
  if (!at || !lift.helper) return !lift.member?.visual?.walkTo;
  const dx = at.x - lift.helper.x, dz = at.z - lift.helper.z;
  return dx * dx + dz * dz < .36;
 }

 function driverSays(key) {
  if (lift.member) sayOver(lift.member, t(key), 30);
  else hud.setCaption({who: speaker('마부'), text: t(key)});
  lift.caption = 1.3;
 }

 function liftSpots() {
  const prop = openingWagon();
  if (!prop) return null;
  const yaw = prop.yaw ?? 0, f = {x: Math.sin(yaw), z: Math.cos(yaw)}, r = {x: Math.cos(yaw), z: -Math.sin(yaw)};
  const out = liftReach(1).out, A = LIFT_ALONG;
  return {
   player: freeNear({x: prop.x + r.x * wagonFall * out + f.x * A.player, z: prop.z + r.z * wagonFall * out + f.z * A.player}),
   helper: freeNear({x: prop.x + r.x * wagonFall * (out + HELPER_OUT_CLEARANCE) + f.x * A.helper, z: prop.z + r.z * wagonFall * (out + HELPER_OUT_CLEARANCE) + f.z * A.helper}),
   face: {x: prop.x, z: prop.z},
  };
 }

 function startPushPose() {
  const root = api.getPlayer?.(), bscene = api.world?.scene;
  if (!root || !bscene || lift.observer) return;
  let pose = pushPoses.get(root);
  if (!pose) {
   try { pose = createPushPose(root); } catch (error) { console.warn('[MoonForest 0.4] push pose skipped', error); return; }
   pushPoses.set(root, pose);
  }
  lift.pose = pose; lift.rest = pose.feetAbove(); lift.root = root; lift.scene = bscene;
  lift.observer = bscene.onBeforeRenderObservable.add(() => {
   if (!(lift.weight > 0) || !lift.pose || !lift.root) return;
   lift.pose.apply(lift.weight, lift.high, lift.step);
   const at = lift.root.position;
   at.y = heightAt(at.x, at.z) - (lift.pose.feetAbove() - lift.rest);
   // Another body for her (rika-new/scenes.js): her own hands on its side, her own feet on the ground.
   const other = lift.root.metadata?.rikaNew, prop = other ? openingWagon() : null;
   if (prop) other.told('push', lift.weight, heightAt(at.x, at.z), wagonRig.tip, ((at.x - prop.x) * Math.cos(prop.yaw ?? 0) - (at.z - prop.z) * Math.sin(prop.yaw ?? 0)) * wagonFall);
  });
 }

 function stopPushPose() {
  if (lift.observer) lift.scene?.onBeforeRenderObservable.remove(lift.observer);
  lift.observer = null; lift.scene = null; lift.root = null; lift.pose = null; lift.weight = 0;
 }

 // Use the same procedural two-hand push + alternating foot-stepping pose as the warrior
 // (coachman.glb has no right-hand apron constraint; scrubbing the static Push_Wagon clip froze
 // his feet while sliding his root inward and buried his leaning head into the wagon side).
 function helperOverlay(root, asset) {
  if (!lift.helperPose) {
   lift.helperPose = createPushPose(root, {nodes: asset.transformNodes, leftOnly: false});
   lift.helperRest = lift.helperPose.feetAbove();
  }
  if (!(lift.helperWeight > 0)) return;
  lift.helperPose.apply(lift.helperWeight, lift.high, 1 - lift.step);
  root.position.y = heightAt(root.position.x, root.position.z) - (lift.helperPose.feetAbove() - lift.helperRest);
 }

 function endLift() {
  if (lift.holding) { lift.holding = false; try { api.input.setSuspended(false); } catch {} }
  try { (lift.member?.visual ?? lift.letGo)?.overlay?.(null); } catch {}
  if (lift.clip) { try { lift.member?.visual.hold?.(null); } catch {} lift.clip = false; }
  stopPushPose();
  lift.active = false; lift.member = null; lift.cheerMember = null; lift.letGo = null; lift.helperPose = null; lift.helperWeight = 0;
 }

 function startLift(member) {
  const spots = liftSpots();
  if (!spots || !member) return false;
  Object.assign(lift, {
   active: true, spot: spots.player, helper: spots.helper, face: spots.face, count: 0, from: 1, to: 1,
   time: HEAVE_SECONDS, member, cued: false, caption: 0, called: -1, callIn: 0, holding: false, clip: false,
   faced: false, weight: 0, high: 0, step: 0, helperPose: null, helperWeight: 0, letGo: null,
  });
  const yaw = Math.atan2(spots.face.x - spots.helper.x, spots.face.z - spots.helper.z);
  if (member.visual.walkTo) sendDriver(member, spots.helper.x, spots.helper.z, yaw);
  else {
   member.x = spots.helper.x; member.z = spots.helper.z;
   member.visual.place(spots.helper.x, heightAt(spots.helper.x, spots.helper.z), spots.helper.z, yaw);
  }
  return true;
 }

 function nearLift(player) {
  if (!lift.active || !player || !lift.spot) return false;
  if (lift.holding) return true;
  const dx = player.x - lift.spot.x, dz = player.z - lift.spot.z;
  return dx * dx + dz * dz <= PUSH_RANGE_SQ;
 }

 function push() {
  if (!lift.active || lift.time < HEAVE_SECONDS || lift.count >= LIFT_PUSHES || !driverPlaced() || lift.called !== lift.count) return false;
  if (!lift.holding) {
   lift.holding = true; api.input.setSuspended(true); startPushPose();
   lift.clip = false;
   lift.member?.visual.overlay?.(helperOverlay);
  }
  lift.count++; lift.from = lift.to; lift.to = 1 - lift.count / LIFT_PUSHES; lift.time = 0; lift.callIn = .35; lift.caption = .5;
  api.playSound?.(lift.count < LIFT_PUSHES ? 'shield_up' : 'land', {volume: .75});
  return true;
 }

 function stepLiftPhysics(dt, playerNear = true) {
  if (!lift.active) {
   if (lift.weight > 0) { lift.weight = Math.max(0, lift.weight - dt * 5); if (lift.weight === 0) stopPushPose(); }
   if (lift.cheerMember) {
    lift.cheer -= dt;
    if (lift.cheer <= 0) {
     const member = lift.cheerMember; lift.cheerMember = null;
     if (!isDisposed() && !isTalking() && !isDialogueOpen() && api.battle.combatCount === 0) setNearAndInteract(member);
    }
   }
   if (lift.helperWeight > 0 || lift.letGo) {
    lift.helperWeight = Math.max(0, lift.helperWeight - dt * 7);
    if (lift.helperWeight === 0) { try { lift.letGo?.overlay?.(null); } catch {} lift.letGo = null; lift.helperPose = null; }
   }
   return {active: false, finished: false, placed: false};
  }
  if (lift.caption > 0) { lift.caption -= dt; if (lift.caption <= 0) { hud.setCaption(null); clearBubble(); } }
  const placed = driverPlaced();
  if (placed && playerNear && !lift.cued) { lift.cued = true; driverSays('lift.ready'); lift.caption = 0; lift.callIn = 1.6; }
  if (placed && lift.cued && lift.count < LIFT_PUSHES && lift.time >= HEAVE_SECONDS && lift.called !== lift.count && (lift.count > 0 || playerNear)) {
   lift.callIn -= dt;
   if (lift.callIn <= 0) { lift.called = lift.count; driverSays(COUNT_KEYS[lift.count]); lift.caption = 0; }
  }
  if (lift.time < HEAVE_SECONDS) {
   lift.time = Math.min(HEAVE_SECONDS, lift.time + dt);
   const k = ease(lift.time / HEAVE_SECONDS);
   const over = lift.count < LIFT_PUSHES ? Math.sin(k * Math.PI) * .04 : 0;
   wagonRig.pose({along: 0, tip: Math.max(0, lift.from + (lift.to - lift.from) * k - over), side: wagonFall}, {rest: lift.time >= HEAVE_SECONDS && lift.count < LIFT_PUSHES});
   if (lift.time >= HEAVE_SECONDS && lift.count >= LIFT_PUSHES) {
    wagonRig.upright();
    const member = lift.member; lift.active = false; lift.member = null; lift.letGo = member?.visual ?? null;
    if (lift.clip) { lift.clip = false; try { member?.visual.hold?.(null, true); } catch {} }
    setPrompt(null); hud.setCaption(null); clearBubble(); lift.caption = 0;
    if (lift.holding) { lift.holding = false; api.input.setSuspended(false); }
    emit({type: 'talk', npc: 'driver'});
    if (member && !isDisposed()) {
     if (member.visual.has?.('Cheer')) { member.visual.gesture?.('Cheer'); lift.cheer = CHEER_SECONDS; lift.cheerMember = member; }
     else setNearAndInteract(member);
    }
    return {active: false, finished: true, placed};
   }
  }
  if (lift.holding) {
   const prop = openingWagon(), root = api.getPlayer?.();
   if (prop && root) {
    const yaw = prop.yaw ?? 0, fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw) * wagonFall, rz = -Math.sin(yaw) * wagonFall;
    const R = liftReach(wagonRig.tip), k = Math.min(1, dt * 10), at = root.position, face = Math.atan2(-rx, -rz);
    const other = root.metadata?.rikaNew, out = other ? other.stands(wagonRig.tip) : R.out, px = prop.x + rx * out + fx * LIFT_ALONG.player, pz = prop.z + rz * out + fz * LIFT_ALONG.player, go = other ? other.pace(at, px, pz, k, dt) : k;
    at.x += (px - at.x) * go;
    at.z += (pz - at.z) * go;
    if (root.rotation) root.rotation.y = face;
    const helperOut = R.out + HELPER_OUT_CLEARANCE;
    const tx = prop.x + rx * helperOut + fx * LIFT_ALONG.helper, tz = prop.z + rz * helperOut + fz * LIFT_ALONG.helper, stands = lift.member?.visual.position;
    if (stands && (Math.abs(stands.x - tx) > .004 || Math.abs(stands.z - tz) > .004 || !lift.faced)) {
     const hx = stands.x + (tx - stands.x) * k, hz = stands.z + (tz - stands.z) * k;
     lift.faced = true; lift.member.visual.place(hx, heightAt(hx, hz), hz, face);
    }
    lift.high = Math.max(0, Math.min(1, (R.hands - 1) / .9));
   }
   const blend = Math.min(1, dt * 8);
   lift.weight += (1 - lift.weight) * blend;
   lift.helperWeight += (1 - lift.helperWeight) * blend;
   lift.step += (lift.count % 2 - lift.step) * Math.min(1, dt * 6);
  }
  return {active: true, finished: false, placed};
 }

 return {
  fallen,
  route,
  lift,
  thanks,
  resetDriver,
  layDriver,
  sendDriver,
  stopRoute,
  followRoute,
  driverMotion,
  endLift,
  startLift,
  nearLift,
  push,
  stepLiftPhysics,
 };
}
