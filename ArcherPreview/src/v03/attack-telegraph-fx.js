// Where and when a foe's blow hurts (2026-12-07; since 2026-12-23 only that: foresight-fx.js paints the way the blow will go).
//
// syncFoeTelegraphZone(foe) keeps one zone per attack, set down when the attack begins: the hit test of 0.3 and 0.4
// (boss-encounter.js) and the picture read the same one, so what is shown is what hurts.
//   - SHAPE_CIRCLE (0): slams, spins, mauls, the landing place of the shaman's spell
//   - SHAPE_CONE   (1): bites, claws, cleaves; the foe's yaw and reach
//   - SHAPE_RECT   (2): charges, leaping kicks, the lane of an arrow
import {BOSS_HEAVY_ATTACKS} from '../boss-spec.js';
import {playerHurtBonus} from '../player-dimensions.js';
import {tellState,unseen} from './attack-tells.js';

export const SHAPE_CIRCLE = 0;
export const SHAPE_CONE = 1;
export const SHAPE_RECT = 2;

const RECT_BOSS_STATES = new Set(['Lunge_Spin_Kick', 'Flying_Fist_Kick', 'Rising_Flying_Kick']);

// Exact 2D ground membership test: used by 0.3 and 0.4 combat (boss-encounter.js).
export function pointInTelegraph(zone, x, z, pad = 0.08) {
  if (!zone || !zone.active) return false;
  const dx = x - zone.cx, dz = z - zone.cz;
  const margin = Number.isFinite(pad) ? Math.max(0, pad) : 0;
  if (zone.shape === SHAPE_CIRCLE) {
    const r = zone.radius + margin;
    return dx * dx + dz * dz <= r * r;
  }
  const sinY = Math.sin(zone.yaw), cosY = Math.cos(zone.yaw);
  const rightX = cosY, rightZ = -sinY;
  const fwdX = sinY, fwdZ = cosY;
  const lx = dx * rightX + dz * rightZ;
  const ly = dx * fwdX + dz * fwdZ;
  if (zone.shape === SHAPE_CONE) {
    const dist = Math.hypot(lx, ly);
    if (dist > zone.radius + margin) return false;
    if (dist <= Math.max(0.15, margin)) return true;
    const halfAngle = Math.max(0.2, zone.halfAngle);
    const ang = Math.abs(Math.atan2(lx, ly));
    if (ang <= halfAngle) return true;
    if (margin <= 0) return false;
    // Euclidean distance from the two side rays (length = zone.radius) for fair edge tolerance
    const rx = Math.sin(halfAngle), ry = Math.cos(halfAngle);
    const ax = Math.abs(lx);
    const alongEdge = Math.max(0, Math.min(zone.radius, ax * rx + ly * ry));
    return Math.hypot(ax - alongEdge * rx, ly - alongEdge * ry) <= margin;
  }
  if (zone.shape === SHAPE_RECT) {
    const halfW = zone.width * 0.5 + margin;
    const minAlong = zone.startOffset - margin;
    const maxAlong = zone.startOffset + zone.length + margin;
    return Math.abs(lx) <= halfW && ly >= minAlong && ly <= maxAlong;
  }
  return false;
}

// Classify an active foe's attack into a reusable descriptor (writes into `out`, zero allocations).
export function classifyFoeTelegraph(foe, out) {
  if (unseen(foe)) return false;
  const b = foe?.brain;
  // A story-driven attack (story.js, the first fight's wolf drills): the story says where the zone is.
  // foe.storyTell = {shape,x,y,z,yaw,width,length,startOffset,radius,halfAngle,progress,danger,serial} or null.
  const told = foe?.storyTell;
  if (told) {
    if (!foe.active || !b || !(b.hp > 0)) return false;
    out.shape = told.shape; out.cx = told.x; out.cy = told.y; out.cz = told.z; out.yaw = told.yaw;
    out.width = told.width; out.length = told.length; out.startOffset = told.startOffset;
    out.radius = told.radius; out.halfAngle = told.halfAngle; out.progress = told.progress;
    out.danger = told.danger; out.serial = told.serial;
    out.lockKey = `story:${told.serial}`;
    return true;
  }
  if (!foe?.active || foe.corpseGone || !b || !(b.hp > 0) || b.stagger > 0 || foe.kind === 'elena') {
    if (foe?.v03LockedCharge) foe.v03LockedCharge = null;
    return false;
  }
  const actorPos = foe.actor?.position;
  if (!actorPos) return false;

  const yaw = foe.motionYaw ?? foe.actor.rotation?.y ?? 0;
  const tell = tellState(foe);
  const tellProg = tell.windup && tell.total > 0 && tell.remaining >= 0
    ? Math.max(0, Math.min(1, 1 - tell.remaining / (tell.total + Math.max(0, tell.hold))))
    : -1;

  // 1) Charge crouch / boar preparation -> Brawl-style straight charge lane (SHAPE_RECT)
  // Lock position, yaw and lane dimensions once at windup start so the lane stays fixed
  // through the entire preparation AND carries over seamlessly into the actual gallop-ram charge.
  const chargePending = b.chargeWindup?.pending;
  const boarPrep = b.boarPreparation;
  if (chargePending || boarPrep) {
    const prepRef = chargePending ?? boarPrep;
    const total = chargePending ? (b.chargeWindup.seconds || 0.55) : 0.9;
    const elapsed = chargePending ? chargePending.elapsed : boarPrep.elapsed;
    let locked = foe.v03LockedCharge;
    if (!locked || locked.prep !== prepRef) {
      const distHint = Number.isFinite(b.lastDistance) ? b.lastDistance : 5.5;
      locked = foe.v03LockedCharge = {
        prep: prepRef,
        ramSerial: null,
        cx: actorPos.x,
        cy: actorPos.y,
        cz: actorPos.z,
        yaw,
        width: Math.max(1.35, (foe.radius ?? 0.65) * 2.15 + 0.55),
        length: Math.max(4.6, Math.min(10.5, distHint + 1.4)),
        startOffset: -0.2,
        lockKey: `charge:${b.serial ?? 0}`,
      };
    }
    out.shape = SHAPE_RECT;
    out.cx = locked.cx;
    out.cy = locked.cy;
    out.cz = locked.cz;
    out.yaw = locked.yaw;
    out.width = locked.width;
    out.length = locked.length;
    out.startOffset = locked.startOffset;
    out.radius = locked.length;
    out.halfAngle = 0;
    out.progress = Math.max(0.04, Math.min(1, elapsed / Math.max(0.1, total)));
    out.danger = 1;
    out.serial = b.serial ?? 0;
    out.lockKey = locked.lockKey;
    return true;
  }

  // 2) Ranged projectile in flight or aiming (goblin-archer / goblin-shaman) -> Circle landing target
  if (foe.profile?.missile && (foe.flying || (b.mode === 'attack' && !b.impacted))) {
    const arrow = foe.profile.missile === 'arrow';
    const aim = foe.aim ?? actorPos;
    let prog = tellProg >= 0 ? Math.min(0.55, tellProg * 0.55) : 0.35;
    if (foe.flying && foe.bolt?.position && foe.aim) {
      const rem = Math.hypot(foe.aim.x - foe.bolt.position.x, foe.aim.z - foe.bolt.position.z);
      const totalDist = Math.max(1.5, Math.hypot(foe.aim.x - actorPos.x, foe.aim.z - actorPos.z));
      prog = Math.max(0.55, Math.min(1, 0.55 + 0.45 * (1 - Math.min(1, rem / totalDist))));
    }
    // An arrow flies straight: a lane from the archer to where it aims (2026-12-08, user: the
    // archer's mark was a circle). The shaman's spell still lands on a spot.
    if (arrow) {
      const dx = aim.x - actorPos.x, dz = aim.z - actorPos.z, along = Math.hypot(dx, dz);
      out.shape = SHAPE_RECT;
      out.cx = actorPos.x;
      out.cy = actorPos.y;
      out.cz = actorPos.z;
      out.yaw = along > 0.05 ? Math.atan2(dx, dz) : yaw;
      out.width = 0.9;
      out.length = Math.max(2.5, along + 0.8);
      out.startOffset = 0.3;
      out.radius = out.length;
      out.halfAngle = 0;
      out.progress = prog;
      out.danger = 0;
      out.serial = b.serial ?? 0;
      out.lockKey = b.serial ?? 0;
      return true;
    }
    out.shape = SHAPE_CIRCLE;
    out.cx = aim.x;
    out.cy = aim.y ?? actorPos.y;
    out.cz = aim.z;
    out.yaw = yaw;
    out.radius = arrow ? 0.72 : 1.15;
    out.width = out.radius * 2;
    out.length = out.radius * 2;
    out.startOffset = 0;
    out.halfAngle = 0;
    out.progress = prog;
    out.danger = arrow ? 0 : 2;
    out.serial = b.serial ?? 0;
    out.lockKey = b.serial ?? 0;
    return true;
  }

  if (b.mode !== 'attack') {
    if (foe.v03LockedCharge) foe.v03LockedCharge = null;
    return false;
  }

  // 3) Wolf / Fox / Boar V02 attacks
  if (b.action) {
    const a = b.action;
    // Active gallop-ram charge -> keep the exact same locked lane from chargeWindup (no jump/double mark)
    if (a.momentumRam && b.ramStage === 'charge') {
      let locked = foe.v03LockedCharge;
      if (locked && (locked.ramSerial === null || locked.ramSerial === b.serial)) {
        locked.ramSerial = b.serial;
      } else {
        const distHint = Number.isFinite(b.lastDistance) ? b.lastDistance : 4.5;
        locked = foe.v03LockedCharge = {
          prep: null,
          ramSerial: b.serial,
          cx: actorPos.x,
          cy: actorPos.y,
          cz: actorPos.z,
          yaw,
          width: Math.max(1.35, (foe.radius ?? 0.65) * 2.15 + 0.55),
          length: Math.max(4.6, Math.min(10.5, distHint + 1.4)),
          startOffset: -0.2,
          lockKey: `charge:${b.serial ?? 0}`,
        };
      }
      out.shape = SHAPE_RECT;
      out.cx = locked.cx;
      out.cy = locked.cy;
      out.cz = locked.cz;
      out.yaw = locked.yaw;
      out.width = locked.width;
      out.length = locked.length;
      out.startOffset = locked.startOffset;
      out.radius = locked.length;
      out.halfAngle = 0;
      out.progress = 0.94;
      out.danger = 1;
      out.serial = b.serial ?? 0;
      out.lockKey = locked.lockKey;
      return true;
    }
    if (foe.v03LockedCharge) foe.v03LockedCharge = null;
    // Never fall through to a melee cone during non-charge gallop-ram transitions (miss-brake/chase/settle)
    if (a.momentumRam && b.ramStage !== 'maul') return false;

    // Standard wolf/canine telegraph window
    const v02 = foe.v02Telegraph;
    if (v02 && v02.stage === 'hidden') return false;
    if (b.impacted && (!v02 || v02.stage !== 'active')) return false;

    const isMaul = v02?.phase === 'maul';
    const minCanineReach = foe.regularWolfId === 'fox' ? 1.25 : foe.regularWolfId ? 1.55 : 1.9;
    const defaultCanineReach = foe.regularWolfId === 'fox' ? 1.45 : foe.regularWolfId ? 1.85 : 2.3;
    let reach = Math.max(minCanineReach, (a.range ?? foe.balance?.biteRange ?? defaultCanineReach) * 0.88);
    let maulX = actorPos.x, maulZ = actorPos.z, maulR = 1.2;
    if (v02 && v02.samples > 0) {
      let maxReach = 0;
      for (let i = 0; i < v02.samples; i++) {
        const pt = v02.points[i];
        const d = Math.hypot(pt.x - actorPos.x, pt.z - actorPos.z) + pt.radius;
        if (d > maxReach) maxReach = d;
        if (i === 0) { maulX = pt.x; maulZ = pt.z; maulR = Math.max(0.95, pt.radius + 0.25); }
      }
      if (maxReach > 0.6) reach = Math.min(6.5, maxReach);
    }

    let prog = tellProg;
    if (prog < 0) {
      if (v02?.stage === 'active') prog = 0.96;
      else {
        const dur = Math.max(0.12, a.contactStart ?? a.impact ?? 0.35);
        prog = Math.max(0.05, Math.min(0.95, (b.time - (a.clipStart ?? 0)) / dur));
      }
    }

    if (isMaul) {
      out.shape = SHAPE_CIRCLE;
      out.cx = maulX;
      out.cy = actorPos.y;
      out.cz = maulZ;
      out.yaw = yaw;
      out.radius = maulR;
      out.width = maulR * 2;
      out.length = maulR * 2;
      out.startOffset = 0;
      out.halfAngle = 0;
      out.progress = prog;
      out.danger = 1;
      out.serial = b.serial ?? 0;
      out.lockKey = `maul:${b.serial ?? 0}`;
      return true;
    }

    out.shape = SHAPE_CONE;
    out.cx = actorPos.x;
    out.cy = actorPos.y;
    out.cz = actorPos.z;
    out.yaw = yaw;
    out.radius = reach;
    out.width = reach * 2;
    out.length = reach;
    out.startOffset = 0;
    out.halfAngle = foe.kind === 'wolf' && !foe.regularWolfId ? 0.88 : 0.68;
    out.progress = prog;
    out.danger = foe.kind === 'wolf' && !foe.regularWolfId ? 1 : 0;
    out.serial = b.serial ?? 0;
    out.lockKey = b.serial ?? 0;
    return true;
  }

  if (foe.v03LockedCharge) foe.v03LockedCharge = null;

  // 4) Chapter enemies (goblin-warrior, hobgoblin-boss, ghoul-warrior, zombie) & BossEncounter (bear, goblin)
  if (b.impacted) return false;
  const spec = foe.motionSpec?.(b.state) ?? null;
  const bonus = playerHurtBonus(foe.player);
  const rawRange = typeof foe.attackRange === 'function' ? foe.attackRange(spec) : (b.profile?.reach ?? 2.2);
  const range = Math.max(1.35, rawRange + bonus);

  const hitIndex = b.move?.hits ? (b.nextHit ?? 0) : 0;
  const hitSpec = b.move?.hits?.[hitIndex] ?? null;
  const multiHit = (b.move?.hits?.length ?? 0) > 1;
  const hitLockKey = multiHit ? `${b.serial ?? 0}:${hitIndex}` : (b.serial ?? 0);

  let prog = tellProg;
  if (prog < 0) {
    if (b.profile && 'elapsed' in b) {
      const targetAt = hitSpec?.at ?? b.profile.windup ?? 0.5;
      const prevAt = hitIndex > 0 ? (b.move.hits[hitIndex - 1]?.at ?? 0) : 0;
      const tele = (b.move ? hitSpec?.heavy : true) && b.profile.telegraph > 0 ? b.profile.telegraph : 0;
      const holdSpent = tele > 0 ? (b.heldHit === hitIndex ? tele : Math.min(tele, b.hold || 0)) : 0;
      const span = Math.max(0.1, (targetAt - prevAt) + tele);
      prog = Math.max(0.05, Math.min(1, ((b.elapsed - prevAt) + holdSpent) / span));
    } else if (b.durations && spec?.impact > 0) {
      const impactTime = (b.durations[b.state] || 1) * spec.impact;
      prog = Math.max(0.05, Math.min(1, b.time / Math.max(0.08, impactTime)));
    } else {
      prog = 0.5;
    }
  }

  const isHeavy = BOSS_HEAVY_ATTACKS.has(b.state) || !!hitSpec?.heavy || !!b.profile?.heavy || !!b.profile?.boss || spec?.kind === 'grab';

  // A stepping lunge (goblin, ghoul) covers ground only during its forward step window; check before spin.
  const lunge = spec?.step?.metres > 0 && b.move === spec && b.elapsed < (spec.step.to ?? Infinity) + 1e-4;
  if (RECT_BOSS_STATES.has(b.state) || lunge) {
    out.shape = SHAPE_RECT;
    out.cx = actorPos.x;
    out.cy = actorPos.y;
    out.cz = actorPos.z;
    out.yaw = yaw;
    out.width = lunge ? 1.3 : Math.max(1.6, (foe.radius ?? 0.8) * 2.0 + 0.65);
    out.length = lunge ? range + spec.step.metres + 0.3 : Math.max(3.4, range + 0.9);
    out.startOffset = -0.25;
    out.radius = out.length;
    out.halfAngle = 0;
    out.progress = prog;
    out.danger = 1;
    out.serial = b.serial ?? 0;
    out.lockKey = hitLockKey;
    return true;
  }

  if (spec?.kind === 'spin') {
    out.shape = SHAPE_CIRCLE;
    out.cx = actorPos.x;
    out.cy = actorPos.y;
    out.cz = actorPos.z;
    out.yaw = yaw;
    out.radius = range;
    out.width = range * 2;
    out.length = range * 2;
    out.startOffset = 0;
    out.halfAngle = 0;
    out.progress = prog;
    out.danger = 1;
    out.serial = b.serial ?? 0;
    out.lockKey = hitLockKey;
    return true;
  }

  // Forward cleave / grab / melee swing -> Cone
  out.shape = SHAPE_CONE;
  out.cx = actorPos.x;
  out.cy = actorPos.y;
  out.cz = actorPos.z;
  out.yaw = yaw;
  out.radius = range;
  out.width = range * 2;
  out.length = range;
  out.startOffset = 0;
  out.halfAngle = spec?.kind === 'grab' ? 0.85 : (foe.kind === 'bear' || b.profile?.boss) ? 1.24 : 1.06;
  out.progress = prog;
  out.danger = isHeavy ? 1 : 0;
  out.serial = b.serial ?? 0;
  out.lockKey = hitLockKey;
  return true;
}

const syncScratch = {
  shape: 0, cx: 0, cy: 0, cz: 0, yaw: 0, radius: 1, width: 1, length: 1,
  startOffset: 0, halfAngle: 1, progress: 0, danger: 0, serial: 0, lockKey: 0,
};

// Latch the foe's ground telegraph once per attack/charge sequence so rendering and hit checks
// always read the exact same locked geometry (never drifting while the foe winds up or strikes).
export function syncFoeTelegraphZone(foe) {
  if (!foe) return null;
  const zone = foe.v03TelegraphZone ?? (foe.v03TelegraphZone = {
    active: false, lockKey: null, serial: -1, shape: 0,
    cx: 0, cy: 0, cz: 0, yaw: 0, radius: 1, width: 1, length: 1,
    startOffset: 0, halfAngle: 1, progress: 0, danger: 0,
  });
  const ok = classifyFoeTelegraph(foe, syncScratch);
  if (!ok) {
    // Keep the latched zone alive across the single impact tick while pending attack events resolve.
    const b = foe.brain;
    const resolvingImpact = zone.active && b && b.hp > 0 && !(b.stagger > 0)
      && zone.serial === (b.serial ?? -2)
      && Array.isArray(foe.pendingEvents)
      && foe.pendingEvents.some(ev => ev?.type === 'attack');
    if (resolvingImpact) return zone;
    zone.active = false;
    return null;
  }
  const key = syncScratch.lockKey ?? syncScratch.serial;
  const latched = zone.active && zone.lockKey === key && zone.shape === syncScratch.shape;
  if (!latched) {
    zone.cx = syncScratch.cx;
    zone.cy = syncScratch.cy;
    zone.cz = syncScratch.cz;
    zone.yaw = syncScratch.yaw;
    zone.radius = syncScratch.radius;
    zone.width = syncScratch.width;
    zone.length = syncScratch.length;
    zone.startOffset = syncScratch.startOffset;
    zone.halfAngle = syncScratch.halfAngle;
  }
  zone.active = true;
  zone.lockKey = key;
  zone.serial = syncScratch.serial;
  zone.shape = syncScratch.shape;
  zone.progress = syncScratch.progress;
  zone.danger = syncScratch.danger;
  return zone;
}
