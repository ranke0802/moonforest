// Shared combat runtime primitives across all four encounter families
// (BossEncounter, WolfV02Encounter, ElenaEncounter, ChapterEncounter / GoblinEncounter).
// Zero-allocation per-frame helpers preserving exact combat contact & timing contracts (R6, 2026-12-10).

export const xzDistance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const angleDelta = (to, from) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * Signed forward alignment dot product in XZ plane (returns 1 when distance <= 0.01).
 */
export function computeFacingDot(actorPos, yaw, targetPos) {
 const dx = targetPos.x - actorPos.x;
 const dz = targetPos.z - actorPos.z;
 const dist = Math.hypot(dx, dz);
 if (dist <= 0.01) return 1;
 return (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / dist;
}

/**
 * Zero-allocation bone-pair hurt capsule sampler.
 * Reuses permanent slot objects and restores output array length even if a caller
 * mutates the returned array (e.g., GoblinEncounter pushing an assist capsule).
 */
export function sampleBoneCapsules(nodes, pairs, scale, state) {
 let slots = state.slots;
 if (!slots || slots.length !== pairs.length) {
  slots = pairs.map(() => ({points: [[0, 0, 0], [0, 0, 0]], radius: 0}));
  state.slots = slots;
 }
 const out = state.out ??= [];
 for (let i = 0; i < pairs.length; i++) {
  const pair = pairs[i];
  const capsule = slots[i];
  const a = nodes[pair[0]].getAbsolutePosition();
  const pa = capsule.points[0];
  pa[0] = a.x; pa[1] = a.y; pa[2] = a.z;
  const b = nodes[pair[1]].getAbsolutePosition();
  const pb = capsule.points[1];
  pb[0] = b.x; pb[1] = b.y; pb[2] = b.z;
  capsule.radius = pair[2] * scale;
  out[i] = capsule;
 }
 out.length = pairs.length;
 return out;
}

/**
 * Updates a reusable vertical capsule slot in place (e.g. GoblinEncounter crouch height assist).
 */
export function updateVerticalCapsule(slot, x, bottomY, topY, z, radius) {
 const capsule = slot ?? {points: [[0, 0, 0], [0, 0, 0]], radius: 0};
 capsule.points[0][0] = capsule.points[1][0] = x;
 capsule.points[0][1] = bottomY;
 capsule.points[1][1] = topY;
 capsule.points[0][2] = capsule.points[1][2] = z;
 capsule.radius = radius;
 return capsule;
}

/**
 * Static-map XZ line-of-sight check shared across wolf, elena, and chapter encounters.
 */
export function hasLineOfSight(world, from, to) {
 const nav = world?.navigation;
 return !nav || nav.segmentClear(from, to, 0, true);
}

/**
 * Cached line-of-sight probe that avoids redundant segmentClear queries while an enemy
 * watches from rest unless the player, actor, navigation instance, or placement revision moves.
 */
export function createSightProbe({interval = 0.1, moveThreshold = 0.55} = {}) {
 let timer = 0;
 let lastPlayerX = Infinity;
 let lastPlayerZ = Infinity;
 let lastActorX = Infinity;
 let lastActorZ = Infinity;
 let lastNavigation = null;
 let lastRevision = -1;
 let value = false;

 return {
  get value() { return value; },
  reset() {
   timer = 0;
   lastPlayerX = Infinity;
   lastPlayerZ = Infinity;
   lastActorX = Infinity;
   lastActorZ = Infinity;
   lastNavigation = null;
   lastRevision = -1;
   value = false;
  },
  sample(dt, {world, actorPos, targetPos, inWatchZone, dynamic}) {
   timer -= dt;
   if (!inWatchZone) {
    value = false;
    lastPlayerX = Infinity;
    return false;
   }
   const movedEnough = Math.abs(lastPlayerX - targetPos.x) + Math.abs(lastPlayerZ - targetPos.z) > moveThreshold;
   if (timer <= 0 || movedEnough) {
    const rev = world?.placementRevision;
    const nav = world?.navigation;
    if (
     dynamic ||
     lastPlayerX !== targetPos.x ||
     lastPlayerZ !== targetPos.z ||
     lastActorX !== actorPos.x ||
     lastActorZ !== actorPos.z ||
     lastNavigation !== nav ||
     lastRevision !== rev
    ) {
     value = hasLineOfSight(world, actorPos, targetPos);
     lastPlayerX = targetPos.x;
     lastPlayerZ = targetPos.z;
     lastActorX = actorPos.x;
     lastActorZ = actorPos.z;
     lastNavigation = nav;
     lastRevision = rev;
    }
    timer = interval;
   }
   return value;
  },
 };
}

/**
 * Shared watch-to-combat confirmation timer used by territory-gated enemies.
 * Returns { confirmed, timer } without mutating external brain objects directly.
 */
export function stepWatchConfirm(currentTimer, dt, {hasSight, withinCombat, confirmSeconds}) {
 const step = Math.max(0, dt);
 if (hasSight && withinCombat) {
  const next = (currentTimer ?? 0) + step;
  if (next + 1e-6 >= confirmSeconds) return {confirmed: true, timer: 0};
  return {confirmed: false, timer: next};
 }
 return {
  confirmed: false,
  timer: withinCombat ? Math.max(0, (currentTimer ?? 0) - step) : 0,
 };
}
