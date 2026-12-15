import {BoundingInfo, Mesh, Vector3, VertexData} from '@babylonjs/core';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {CAVE_FOG_GLSL} from '../cave-fog-cover.js';
import {BOSS_HEAVY_ATTACKS} from '../boss-spec.js';
import {playerHurtBonus} from '../player-dimensions.js';
import {hitMarkMaterial} from './hit-marks.js';
import {tellState} from './attack-tells.js';

// RPG / Brawl-style ground attack telegraph renderer for 0.3 (2026-12-07).
//
// Draws terrain-conforming danger zones with crisp outer boundaries, subtle hazard hatching,
// a real-time fill wave synchronized to impact timing, leading-edge glow, parry-window pulse,
// and animated chevrons for directional charges:
//   - SHAPE_CIRCLE (0): AOE slams/spins, mauls, ranged arrow/ember landing zones (with target ticks)
//   - SHAPE_CONE   (1): directional melee cleaves/bites/swipes matching monster yaw & reach
//   - SHAPE_RECT   (2): straight charge lanes (wolf gallop-ram crouch/charge, boar charge, leap kicks)
//
// Cost: ONE batched mesh (TELEGRAPH_SLOTS × 7×7 grid = 392 verts / 576 tris max), ONE draw call
// while any telegraph is visible, disabled (0 draws) otherwise. Zero per-frame heap allocations.
// Shader compiles once behind the map-loading cover via prepareModelShaders (0 in-play shaders).
// Lifetime: scene-scoped (same as hitMarks & attackCues). reset() on map leave, dispose() on exit.

export const SHAPE_CIRCLE = 0;
export const SHAPE_CONE = 1;
export const SHAPE_RECT = 2;

export const TELEGRAPH_SLOTS = 8;
const GRID = 7; // 7x7 vertices (6x6 quads) per slot so zones wrap smoothly over hills/slopes
const VERTS_PER_SLOT = GRID * GRID;
const QUADS_PER_SLOT = (GRID - 1) * (GRID - 1);
const TOTAL_VERTS = TELEGRAPH_SLOTS * VERTS_PER_SLOT;
const LIFT = 0.045;
const IMPACT_FLASH_SECONDS = 0.14;

const RECT_BOSS_STATES = new Set(['Lunge_Spin_Kick', 'Flying_Fist_Kick', 'Rising_Flying_Kick']);

// Exact 2D ground membership test matching the telegraph shader's coordinate frame.
// Used by 0.3 combat (boss-encounter.js) so the rendered danger zone is the actual hit zone.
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

const vertex = `
 precision highp float;
 attribute vec3 position;
 attribute vec2 localUV;
 attribute vec4 teleA;
 attribute vec4 teleB;
 uniform mat4 viewProjection;
 varying vec3 vWorld;
 varying vec2 vUV;
 varying vec4 vTeleA;
 varying vec4 vTeleB;
 void main(){
  vWorld = position;
  vUV = localUV;
  vTeleA = teleA;
  vTeleB = teleB;
  gl_Position = viewProjection * vec4(position, 1.0);
 }`;

const fragment = `
 precision mediump float;
 uniform float uTime;
 varying vec3 vWorld;
 varying vec2 vUV;
 varying vec4 vTeleA;
 varying vec4 vTeleB;
 ${CAVE_FOG_GLSL}

 void main(){
  float masterAlpha = vTeleA.z;
  if(masterAlpha <= 0.004 || caveFogHidesInk(vWorld)) discard;

  float shape = vTeleA.x;
  float rawProg = vTeleA.y;
  float param = vTeleA.w;
  float prog = clamp(rawProg, 0.0, 1.0);
  float impactFlash = max(0.0, rawProg - 1.0);
  vec3 baseColor = vTeleB.rgb;
  float dangerKind = vTeleB.w; // 0 normal, 1 heavy/charge, 2 arcane/ranged

  float inside = 0.0;
  float edgeDist = 1.0;
  float fillCoord = 0.0;
  float extraPattern = 0.0;

  if(shape < 0.5){
   // CIRCLE AOE / RANGED TARGET
   float r = length(vUV);
   if(r > 1.02) discard;
   inside = 1.0 - smoothstep(0.985, 1.015, r);
   edgeDist = 1.0 - r;
   fillCoord = r;
   // Subtle target crosshair ticks on outer ring + center dot for readability
   float ax = abs(vUV.x), ay = abs(vUV.y);
   float crossLine = (1.0 - smoothstep(0.015, 0.04, min(ax, ay))) * smoothstep(0.72, 0.78, r) * (1.0 - smoothstep(0.93, 0.97, r));
   float centerDot = (1.0 - smoothstep(0.07, 0.12, r)) * (dangerKind > 1.5 ? 0.95 : 0.45);
   float innerGuide = (1.0 - smoothstep(0.012, 0.03, abs(r - 0.5))) * 0.22;
   extraPattern = max(crossLine * 0.7, max(centerDot, innerGuide));
  } else if(shape < 1.5){
   // CONE / ARC CLEAVE (forward is +vUV.y)
   float r = length(vUV);
   if(r > 1.02) discard;
   float halfAngle = max(0.2, param);
   float ang = r > 0.001 ? abs(atan(vUV.x, vUV.y)) : 0.0;
   float angMargin = halfAngle - ang;
   // Euclidean perpendicular distance to both side rays keeps border thickness uniform from center to tip
   float sideDist = r * sin(clamp(angMargin, -1.57, 1.57));
   float arcDist = 1.0 - r;
   if(sideDist < -0.025 || r < 0.02) discard;
   inside = (1.0 - smoothstep(0.985, 1.015, r)) * smoothstep(-0.02, 0.015, sideDist);
   edgeDist = min(arcDist, max(0.0, sideDist));
   fillCoord = r;
   // Faint radial rib along centerline + mid arc
   float centerRay = (1.0 - smoothstep(0.012, 0.032, abs(vUV.x))) * smoothstep(0.18, 0.28, r) * (1.0 - smoothstep(0.88, 0.95, r)) * 0.25;
   float midArc = (1.0 - smoothstep(0.012, 0.028, abs(r - 0.55))) * 0.2;
   extraPattern = max(centerRay, midArc);
  } else {
   // RECTANGULAR CHARGE LANE (vUV.x in [-1,1], vUV.y in [0,1] forward)
   float ax = abs(vUV.x);
   float ay = vUV.y;
   if(ax > 1.03 || ay < -0.03 || ay > 1.03) discard;
   float aspect = max(0.6, param);
   float dx = 1.0 - ax;
   float dyFront = (1.0 - ay) * aspect * 2.0;
   float dyBack = ay * aspect * 2.0;
   inside = (1.0 - smoothstep(0.97, 1.02, ax)) * smoothstep(-0.02, 0.015, ay) * (1.0 - smoothstep(0.985, 1.02, ay));
   edgeDist = min(dx, min(dyFront, dyBack));
   fillCoord = ay;
   // Animated forward-flowing Brawl-style chevrons (>>>) inside the lane
   float chevCount = clamp(aspect * 1.15, 2.0, 6.0);
   float chevWave = fract(ay * chevCount - uTime * 2.1 - ax * 0.45);
   float chevBand = smoothstep(0.08, 0.22, chevWave) * (1.0 - smoothstep(0.28, 0.42, chevWave));
   float chevMask = smoothstep(0.08, 0.2, dx) * smoothstep(0.04, 0.14, ay) * (1.0 - smoothstep(0.86, 0.96, ay));
   // Bold tip arrow at front of the lane
   float tipArrow = (1.0 - smoothstep(0.0, 0.09, abs((1.0 - ay) * aspect * 1.5 - ax * 0.55 - 0.12))) * smoothstep(0.74, 0.84, ay) * smoothstep(0.12, 0.22, dx);
   extraPattern = max(chevBand * chevMask * 0.58, tipArrow * 0.72);
  }

  if(inside <= 0.002) discard;

  // Crisp outer border + dark outer rim for high contrast on both sunlit grass and dark cave stone
  float borderW = shape > 1.5 ? 0.11 : 0.068;
  float outerBorder = 1.0 - smoothstep(borderW * 0.55, borderW, edgeDist);
  float darkRim = (1.0 - smoothstep(0.0, borderW * 0.42, edgeDist)) * 0.55;

  // Subtle diagonal hazard stripes in the uncharged zone
  float stripeCoord = shape > 1.5 ? (vUV.x * 3.0 + vUV.y * max(2.0, param * 3.0)) : (vUV.x * 4.5 + vUV.y * 4.5);
  float stripes = (0.5 + 0.5 * sin(stripeCoord * 6.2831)) * 0.085;

  // Real-time charging fill wave advancing to the outer rim (touches rim at impact)
  float fillEdge = max(0.02, prog);
  float filled = 1.0 - smoothstep(fillEdge - 0.045, fillEdge + 0.015, fillCoord);
  float waveDist = (fillCoord - fillEdge) / 0.048;
  float leadingWave = exp(-waveDist * waveDist) * smoothstep(0.02, 0.12, prog) * (1.0 - smoothstep(0.97, 1.0, prog) * 0.3);

  // Parry / imminent-impact gold-white flash when progress >= 84%
  float imminent = smoothstep(0.82, 0.98, prog);
  float pulse = 0.5 + 0.5 * sin(uTime * 28.0);
  float hotFlash = max(imminent * (0.45 + 0.55 * pulse), impactFlash);

  vec3 rimColor = mix(baseColor * 1.35, vec3(1.0, 0.93, 0.68), hotFlash * 0.72);
  vec3 fillColor = mix(baseColor * 0.85, vec3(1.0, 0.52, 0.16), prog * 0.55 + (dangerKind > 0.5 && dangerKind < 1.5 ? 0.25 : 0.0));
  vec3 waveColor = mix(vec3(1.0, 0.86, 0.42), vec3(1.0, 0.98, 0.88), hotFlash);

  float baseAlpha = (0.14 + stripes) * (1.0 - filled * 0.35);
  float fillAlpha = filled * (0.24 + 0.16 * prog);
  float borderAlpha = outerBorder * (0.82 + 0.16 * hotFlash);
  float patternAlpha = extraPattern * (0.34 + 0.28 * filled);
  float waveAlpha = leadingWave * 0.68;

  vec3 col = baseColor * baseAlpha
           + fillColor * fillAlpha
           + rimColor * borderAlpha
           + waveColor * (waveAlpha + patternAlpha * 0.65)
           + vec3(1.0, 0.95, 0.82) * impactFlash * 0.55;

  // Premultiplied alpha: darken underneath rim slightly so bright grass never washes out the warning
  float outAlpha = clamp((baseAlpha + fillAlpha + borderAlpha * 0.9 + patternAlpha * 0.55 + waveAlpha * 0.6 + darkRim + impactFlash * 0.35) * inside * masterAlpha, 0.0, 0.95);
  vec3 premul = (col * inside + vec3(0.06, 0.01, 0.01) * darkRim * inside) * masterAlpha;
  gl_FragColor = vec4(premul, outAlpha);
 }`;

function buildGeometry() {
  const data = new VertexData();
  const indices = new Uint32Array(TELEGRAPH_SLOTS * QUADS_PER_SLOT * 6);
  let k = 0;
  for (let s = 0; s < TELEGRAPH_SLOTS; s++) {
    const base = s * VERTS_PER_SLOT;
    for (let gy = 0; gy < GRID - 1; gy++) {
      for (let gx = 0; gx < GRID - 1; gx++) {
        const a = base + gy * GRID + gx;
        const b = a + 1;
        const c = a + GRID;
        const d = c + 1;
        indices[k++] = a;
        indices[k++] = c;
        indices[k++] = b;
        indices[k++] = b;
        indices[k++] = c;
        indices[k++] = d;
      }
    }
  }
  data.positions = new Float32Array(TOTAL_VERTS * 3);
  data.indices = indices;
  return data;
}

// Classify an active foe's attack into a reusable descriptor (writes into `out`, zero allocations).
export function classifyFoeTelegraph(foe, out) {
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
      const tele = b.profile.telegraph > 0 ? b.profile.telegraph : 0;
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

const DANGER_COLORS = [
  [0.98, 0.24, 0.14], // 0: standard melee / arrow — vivid crimson-vermilion
  [1.0, 0.14, 0.12],  // 1: heavy / charge / boss — intense scarlet-amber
  [0.95, 0.20, 0.52], // 2: arcane / shaman — crimson-magenta
];

export function createAttackTelegraph({scene, encounters = () => null, ground = () => null, now = () => performance.now()} = {}) {
  const mesh = new Mesh('v03-attack-telegraph', scene);
  buildGeometry().applyToMesh(mesh, true);

  const positions = new Float32Array(TOTAL_VERTS * 3);
  const localUVs = new Float32Array(TOTAL_VERTS * 2);
  const teleA = new Float32Array(TOTAL_VERTS * 4);
  const teleB = new Float32Array(TOTAL_VERTS * 4);

  mesh.setVerticesData('position', positions, true, 3);
  mesh.setVerticesData('localUV', localUVs, true, 2);
  mesh.setVerticesData('teleA', teleA, true, 4);
  mesh.setVerticesData('teleB', teleB, true, 4);

  const material = hitMarkMaterial(
    scene,
    'v03-attack-telegraph',
    vertex,
    fragment,
    ['position', 'localUV', 'teleA', 'teleB'],
    ['uTime'],
  );
  material.setFloat('uTime', 0);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.receiveShadows = false;
  mesh.doNotSyncBoundingInfo = true;
  mesh.setBoundingInfo(new BoundingInfo(new Vector3(-1e4, -1e4, -1e4), new Vector3(1e4, 1e4, 1e4)));
  mesh.setEnabled(false);

  // Per-slot active/flash cache (plain pre-allocated objects, zero per-frame allocations)
  const slots = Array.from({length: TELEGRAPH_SLOTS}, () => ({
    active: false,
    flashing: false,
    flashAge: 0,
    foe: null,
    serial: -1,
    lockKey: null,
    shape: 0,
    cx: 0,
    cy: 0,
    cz: 0,
    yaw: 0,
    radius: 1,
    width: 1,
    length: 1,
    startOffset: 0,
    halfAngle: 1,
    progress: 0,
    danger: 0,
    alpha: 0,
  }));
  const scratch = {
    shape: 0, cx: 0, cy: 0, cz: 0, yaw: 0, radius: 1, width: 1, length: 1,
    startOffset: 0, halfAngle: 1, progress: 0, danger: 0, serial: 0, lockKey: 0,
  };

  let ready = false, disposed = false, liveCount = 0, lastClock = now() / 1000;
  const preparation = prepareModelShaders({meshes: [mesh]}, {includeInstanceVariants: false, keepPrograms: false})
    .then(() => { ready = !disposed; })
    .catch(error => { if (!disposed && !scene.isDisposed) console.warn('[MoonForest 0.3] attack telegraph preparation', error); });

  function writeSlot(slotIndex, slot) {
    const baseV = slotIndex * VERTS_PER_SLOT;
    if (!slot.active || slot.alpha <= 0.004) {
      for (let i = 0; i < VERTS_PER_SLOT; i++) {
        teleA[(baseV + i) * 4 + 2] = 0;
      }
      return;
    }
    const shape = slot.shape;
    const sinY = Math.sin(slot.yaw), cosY = Math.cos(slot.yaw);
    const rightX = cosY, rightZ = -sinY;
    const fwdX = sinY, fwdZ = cosY;
    const rgb = DANGER_COLORS[slot.danger] ?? DANGER_COLORS[0];
    const halfW = slot.width * 0.5;
    const param = shape === SHAPE_RECT
      ? slot.length / Math.max(0.5, slot.width)
      : shape === SHAPE_CONE ? slot.halfAngle : 0;

    let v = baseV;
    for (let gy = 0; gy < GRID; gy++) {
      const ty = gy / (GRID - 1);
      for (let gx = 0; gx < GRID; gx++) {
        const tx = gx / (GRID - 1);
        const lx = tx * 2 - 1;
        const ly = shape === SHAPE_RECT ? ty : ty * 2 - 1;
        let wx, wz;
        if (shape === SHAPE_RECT) {
          const along = slot.startOffset + ly * slot.length;
          wx = slot.cx + rightX * (lx * halfW) + fwdX * along;
          wz = slot.cz + rightZ * (lx * halfW) + fwdZ * along;
        } else if (shape === SHAPE_CONE) {
          wx = slot.cx + (rightX * lx + fwdX * ly) * slot.radius;
          wz = slot.cz + (rightZ * lx + fwdZ * ly) * slot.radius;
        } else {
          wx = slot.cx + lx * slot.radius;
          wz = slot.cz + ly * slot.radius;
        }
        const h = ground(wx, wz);
        const wy = (Number.isFinite(h) ? h : slot.cy) + LIFT;

        const p3 = v * 3, p2 = v * 2, p4 = v * 4;
        positions[p3] = wx;
        positions[p3 + 1] = wy;
        positions[p3 + 2] = wz;
        localUVs[p2] = lx;
        localUVs[p2 + 1] = ly;
        teleA[p4] = shape;
        teleA[p4 + 1] = slot.progress;
        teleA[p4 + 2] = slot.alpha;
        teleA[p4 + 3] = param;
        teleB[p4] = rgb[0];
        teleB[p4 + 1] = rgb[1];
        teleB[p4 + 2] = rgb[2];
        teleB[p4 + 3] = slot.danger;
        v++;
      }
    }
  }

  function reset() {
    for (let s = 0; s < TELEGRAPH_SLOTS; s++) {
      const slot = slots[s];
      slot.active = false;
      slot.flashing = false;
      slot.flashAge = 0;
      slot.foe = null;
      slot.lockKey = null;
      slot.alpha = 0;
    }
    liveCount = 0;
    if (!disposed && !mesh.isDisposed()) mesh.setEnabled(false);
  }

  function update() {
    if (disposed || scene.isDisposed) return;
    const clock = now() / 1000;
    const dt = Math.max(0, Math.min(0.1, clock - lastClock));
    lastClock = clock;

    // Step 1: advance existing impact flashes & mark active slots stale until re-claimed
    for (let s = 0; s < TELEGRAPH_SLOTS; s++) {
      const slot = slots[s];
      if (!slot.active) continue;
      if (slot.flashing) {
        slot.flashAge += dt;
        if (slot.flashAge >= IMPACT_FLASH_SECONDS) {
          slot.active = false;
          slot.flashing = false;
          slot.foe = null;
          slot.alpha = 0;
        } else {
          const k = slot.flashAge / IMPACT_FLASH_SECONDS;
          slot.progress = 1 + (1 - k);
          slot.alpha = 1 - k * k;
        }
      } else {
        slot._seen = false;
      }
    }

    // Step 2: collect live attacks from encounters
    const list = encounters();
    if (list && list.length) {
      for (let i = 0; i < list.length; i++) {
        const foe = list[i];
        // Always suppress the legacy single-line ring in 0.3 so no attack ever double-draws
        if (foe?.ring?.isVisible) foe.ring.isVisible = false;
        const zone = syncFoeTelegraphZone(foe);
        if (!zone) continue;

        // Reuse this foe's slot or pick an empty slot
        let slot = null;
        for (let s = 0; s < TELEGRAPH_SLOTS; s++) {
          if (slots[s].active && !slots[s].flashing && slots[s].foe === foe) { slot = slots[s]; break; }
        }
        if (!slot) {
          for (let s = 0; s < TELEGRAPH_SLOTS; s++) {
            if (!slots[s].active) { slot = slots[s]; break; }
          }
        }
        if (!slot) continue;
        // Render the exact locked zone from syncFoeTelegraphZone (Single Source of Truth with hit detection).
        const key = zone.lockKey ?? zone.serial;
        const latched = slot.active && !slot.flashing && slot.foe === foe && slot.lockKey === key && slot.shape === zone.shape;
        slot.active = true;
        slot.flashing = false;
        slot.flashAge = 0;
        slot.foe = foe;
        slot._seen = true;
        slot.serial = zone.serial;
        slot.lockKey = key;
        slot.shape = zone.shape;
        if (!latched) {
          slot.cx = zone.cx;
          slot.cy = zone.cy;
          slot.cz = zone.cz;
          slot.yaw = zone.yaw;
          slot.radius = zone.radius;
          slot.width = zone.width;
          slot.length = zone.length;
          slot.startOffset = zone.startOffset;
          slot.halfAngle = zone.halfAngle;
        }
        slot.progress = zone.progress;
        slot.danger = zone.danger;
        slot.alpha = 1;
      }
    }

    // Step 3: convert just-impacted slots into a crisp 0.14s impact flash; drop interrupted ones
    let activeNow = 0;
    for (let s = 0; s < TELEGRAPH_SLOTS; s++) {
      const slot = slots[s];
      if (!slot.active) continue;
      if (!slot.flashing && !slot._seen) {
        const foe = slot.foe;
        const struck = foe && foe.active && (foe.brain?.hp ?? 0) > 0 && !(foe.brain?.stagger > 0) && slot.progress >= 0.65;
        if (struck) {
          slot.flashing = true;
          slot.flashAge = 0;
          slot.progress = 2;
          slot.alpha = 1;
          slot.foe = null;
        } else {
          slot.active = false;
          slot.foe = null;
          slot.alpha = 0;
        }
      }
      if (slot.active) activeNow++;
    }

    liveCount = activeNow;
    if (!activeNow) {
      if (mesh.isEnabled()) mesh.setEnabled(false);
      return;
    }
    if (!ready) return;

    material.setFloat('uTime', clock % 3600);
    for (let s = 0; s < TELEGRAPH_SLOTS; s++) writeSlot(s, slots[s]);
    mesh.updateVerticesData('position', positions, false, false);
    mesh.updateVerticesData('localUV', localUVs, false, false);
    mesh.updateVerticesData('teleA', teleA, false, false);
    mesh.updateVerticesData('teleB', teleB, false, false);
    if (!mesh.isEnabled()) mesh.setEnabled(true);
  }

  return {
    scene,
    mesh,
    preparation,
    get live() { return liveCount; },
    get ready() { return ready; },
    update,
    reset,
    inspect() {
      const active = [];
      for (let s = 0; s < TELEGRAPH_SLOTS; s++) {
        const sl = slots[s];
        if (sl.active) active.push({shape: sl.shape, progress: sl.progress, radius: sl.radius, width: sl.width, length: sl.length, flashing: sl.flashing, danger: sl.danger});
      }
      return {ready, live: liveCount, slots: active};
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      reset();
      material.dispose(true, false);
      mesh.dispose(false, false);
    },
  };
}
