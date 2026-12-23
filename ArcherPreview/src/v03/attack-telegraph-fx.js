import {BoundingInfo, Mesh, Vector3, VertexData} from '@babylonjs/core';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {CAVE_FOG_GLSL} from '../cave-fog-cover.js';
import {BOSS_HEAVY_ATTACKS} from '../boss-spec.js';
import {playerHurtBonus} from '../player-dimensions.js';
import {hitMarkMaterial} from './hit-marks.js';
import {tellState,unseen} from './attack-tells.js';
import {acquireVfxAtlas,releaseVfxAtlas} from './vfx-atlas.js';

// Where and when a foe's blow lands, told by the ground itself (2026-12-07; painted anew 2026-12-23, user: "이상한 소리와 함께
// 허접한 이펙트", "애들 장난감 같지 않음?" of the flat orange fans and rings).
//
// The earth in the blow's reach is singed: soot with a torn hem that lies exactly on the reach, and furrows torn along the
// way the blow goes (a beast's claws: five narrow ones; a weapon: three; a charge: the ruts of its run; an arrow: one; a slam: cracks
// from its middle). A front of embers eats its way from the foe to the hem and arrives with the blow: how far it still has to
// go is how long there is. At the last moment the hem itself burns. Then the furrows flare up and the soot blows away.
//   - SHAPE_CIRCLE (0): slams, spins, mauls, the landing place of the shaman's spell (violet embers)
//   - SHAPE_CONE   (1): bites, claws, cleaves; the foe's yaw and reach
//   - SHAPE_RECT   (2): charges, leaping kicks, the lane of an arrow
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
const IMPACT_FLASH_SECONDS = 0.30;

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
 precision highp float;
 uniform sampler2D uAtlas;
 uniform float uTime;
 varying vec3 vWorld;
 varying vec2 vUV;
 varying vec4 vTeleA; // shape, progress (1..2: the blow has landed), strength, cone: half angle, run: length over width
 varying vec4 vTeleB; // metres (radius, run: half width), seed, furrows, danger (0, 1 heavy or charge, 2 witchcraft)
 ${CAVE_FOG_GLSL}
 float dice(float n){return fract(sin(n*12.9898+4.137)*4375.85453);}
 void main(){
  float strength=vTeleA.z,shape=vTeleA.x;
  if(strength<=0.004||caveFogHidesInk(vWorld))discard;
  float prog=clamp(vTeleA.y,0.,1.),struck=max(0.,vTeleA.y-1.),metres=max(0.2,vTeleB.x),seed=vTeleB.y,many=max(1.,vTeleB.z),kind=vTeleB.w;
  vec4 earth=texture2D(uAtlas,vWorld.xz*0.21+seed*0.37),grit=texture2D(uAtlas,vWorld.zx*0.79-seed*0.21);
  float wander=(earth.g-0.5)*0.34+(grit.g-0.5)*0.12;
  // hem: metres to the border. go: 0 at the foe, 1 where the blow ends. span: metres from the one to the other.
  // lane: which furrow, and how far beside its middle, in furrows. gap: metres between two of them here.
  float hem,go,span,lane,gap;
  if(shape<0.5){
   float r=length(vUV);if(r>1.)discard;
   go=r;span=metres;hem=(1.-r)*metres;lane=(atan(vUV.x,vUV.y)/6.2831853+0.5)*many;gap=6.2831853*r*metres/many;
  }else if(shape<1.5){
   float r=length(vUV),turn=atan(vUV.x,vUV.y),half0=max(0.2,vTeleA.w);if(r>1.||abs(turn)>half0)discard;
   go=r;span=metres;hem=min((1.-r)*metres,r*metres*sin(min(1.5707,half0-abs(turn))));
   float bend=(go-0.55)*(go-0.55)*0.42*(seed>0.5?1.:-1.);lane=(turn/half0*0.86+bend)*0.5*many+0.5*(many-1.);gap=2.*half0*r*metres/(0.86*many);
  }else{
   if(abs(vUV.x)>1.||vUV.y<0.||vUV.y>1.)discard;
   span=max(0.6,vTeleA.w)*2.*metres;go=vUV.y;hem=min((1.-abs(vUV.x))*metres,(1.-go)*span);
   hem=min(hem,go*span+0.10);lane=vUV.x*0.5*many+0.5*(many-1.);gap=2.*metres/many;
  }
  // The hem is torn, never beyond the reach: what the picture shows is where it hurts.
  float torn=hem-0.015-0.16*max(0.,earth.g-0.42)-0.10*max(0.,grit.g-0.45),inside=smoothstep(0.,0.035,torn);
  if(inside<=0.002)discard;
  // The front: metres it has still to go here (less than none: it has passed).
  float ahead=(go-prog)*span+wander*0.9,burnt=smoothstep(0.06,-0.06,ahead),lock=smoothstep(0.80,0.97,prog);
  // The furrows: pointed at both ends, each with its own beginning and end.
  float cell=floor(lane+0.5);cell=shape<0.5?mod(cell,many):clamp(cell,0.,many-1.);
  float own=dice(cell+seed*31.),own2=dice(cell*3.1+seed*17.),from=shape>1.5?0.02+0.10*own:shape<0.5?0.05+0.10*own:0.13+0.13*own,to=shape<0.5?0.62+0.36*own2:0.84+0.14*own2;
  float off=(shape<0.5?(fract(lane+0.5)-0.5)-(own-0.5)*0.55-(own2-0.5)*0.9*(go-0.3):lane-cell-(own-0.5)*0.34)*gap+wander*(shape<0.5?1.05:shape<1.5?0.34:0.62)+(shape<0.5?(grit.g-0.5)*0.13:0.),deepest=(kind>0.5&&kind<1.5?0.075:0.055)*(many<3.5?1.35:1.)*(0.55+0.75*own2);
  float wide=min(gap*0.42,deepest)*smoothstep(from,from+0.20,go)*(1.-smoothstep(to-0.42,to,go))*(0.60+0.80*grit.r);
  float beside=abs(off),cut=(1.-smoothstep(wide*0.80,wide+0.012,beside))*step(0.004,wide),core=(1.-smoothstep(wide*0.30,wide*0.62,beside))*step(0.010,wide);
  float thrown=cut<0.5?(1.-smoothstep(wide*1.1,wide*2.3+0.02,abs(off+wide*0.6)))*step(0.004,wide)*smoothstep(0.42,0.62,grit.a):0.;
  // Embers: in the furrows behind the front, along the front, in the hem, as crumbs on burnt ground.
  float trail=burnt*exp(min(0.,ahead)*1.7),line=(1.-smoothstep(0.012,0.050+0.045*grit.r,abs(ahead)))*smoothstep(0.30,0.52,grit.g*0.6+earth.r*0.55)*smoothstep(0.03,0.10,prog)*(1.-struck);
  float rim=(1.-smoothstep(0.010,0.045+0.03*grit.r,torn-0.012))*smoothstep(0.24-0.22*lock,0.52-0.22*lock,earth.a*0.55+grit.r*0.5);
  float crumb=smoothstep(0.80,0.92,grit.b*0.5+grit.g*0.75)*burnt*exp(min(0.,ahead)*2.4);
  float heat=max(max(core*max(trail*0.95+0.12*burnt,lock*burnt),line*0.92),max(rim*(0.40+0.14*prog+0.60*lock),crumb*0.55));
  heat=max(heat,struck*max(core,rim*0.8));heat=clamp(heat,0.,1.);
  vec3 low=kind>1.5?vec3(0.20,0.03,0.24):vec3(0.34,0.030,0.012),mid=kind>1.5?vec3(0.62,0.15,0.58):vec3(0.93,0.23,0.045),hot=kind>1.5?vec3(1.,0.74,0.93):vec3(1.,0.76,0.36);
  vec3 ember=mix(mix(low,mid,smoothstep(0.10,0.52,heat)),hot,smoothstep(0.66,1.,heat));
  // Soot: thin in the open, thick at the hem, in the furrows and where the front has been.
  float soot=0.15+0.27*burnt+0.44*(1.-smoothstep(0.02,0.34,torn+0.10*(grit.g-0.5)));soot*=0.62+0.62*earth.a;
  soot=max(min(0.74,soot)*(1.-0.35*thrown),cut*0.90);
  vec3 ground0=mix(vec3(0.050,0.036,0.032),vec3(0.30,0.22,0.16),thrown*0.55*(1.-cut));
  float glow=smoothstep(0.08,0.40,heat),near=(1.-smoothstep(0.,0.24,beside-wide))*step(0.01,wide)*max(trail,struck)*0.17+(1.-smoothstep(0.,0.30,abs(ahead)))*0.11*step(0.03,prog)*(1.-struck);
  float a=max(soot,glow*0.94);
  vec3 col=mix(ground0*a,ember*a,glow)+mid*near*(1.-glow)*(1.+0.9*struck);
  float there=inside*strength;
  gl_FragColor=vec4(col*there,clamp(a,0.,0.96)*there);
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

// How many furrows a blow tears: the claws of a beast, the ruts of a charge, the shaft of an arrow, the cracks of a slam.
const CLAWED = new Set(['bear', 'wolf', 'boar', 'fox', 'ghoul-warrior', 'zombie']);
function furrowsOf(foe, zone) {
  if (zone.shape === SHAPE_CIRCLE) return zone.radius > 1.7 ? 11 : 8;
  if (zone.shape === SHAPE_RECT) return zone.width < 1 ? 1 : 4;
  return foe?.v02ContactParts || foe?.regularWolfId || CLAWED.has(foe?.kind) ? 5 : 3;
}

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

  const atlas = acquireVfxAtlas(scene);
  const material = hitMarkMaterial(
    scene,
    'v03-attack-telegraph',
    vertex,
    fragment,
    ['position', 'localUV', 'teleA', 'teleB'],
    ['uTime'],
    ['uAtlas'],
  );
  if (atlas) material.setTexture('uAtlas', atlas);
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
    seed: 0,
    furrows: 3,
  }));
  const scratch = {
    shape: 0, cx: 0, cy: 0, cz: 0, yaw: 0, radius: 1, width: 1, length: 1,
    startOffset: 0, halfAngle: 1, progress: 0, danger: 0, serial: 0, lockKey: 0,
  };

  let ready = false, disposed = false, liveCount = 0, serial = 0.23, lastClock = now() / 1000;
  const preparation = prepareModelShaders({meshes: [mesh]}, {includeInstanceVariants: false, keepPrograms: false})
    .then(() => { ready = !disposed; })
    .catch(error => { if (!disposed && !scene.isDisposed) console.warn('[MoonForest 0.4] attack telegraph preparation', error); });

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
    const halfW = slot.width * 0.5, metres = shape === SHAPE_RECT ? halfW : slot.radius;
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
        teleB[p4] = metres;
        teleB[p4 + 1] = slot.seed;
        teleB[p4 + 2] = slot.furrows;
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
          slot.furrows = furrowsOf(foe, zone);
          slot.seed = (serial = (serial + 0.381966) % 1);
        }
        slot.progress = zone.progress;
        slot.danger = zone.danger;
        slot.alpha = 1;
      }
    }

    // Step 3: convert just-impacted slots into a short flare; drop interrupted ones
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
      releaseVfxAtlas(scene);
    },
  };
}
