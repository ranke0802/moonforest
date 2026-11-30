# jump_stagger.py -- staggered take-off for Jump_Start (2026-11-30, user: the feet leave one after
# the other, not both at once). Runs inside Blender 4.5 with jump_rig loaded as sys.modules['jump_rig'].
#
# The game lifts the whole model (lift node, src/v03/warrior-jump.js): nothing during the 0.06 s
# crouch, then a push of PUSH seconds in which the vertical speed grows as (t/PUSH)^1.5, then a
# plain ballistic arc. While the trailing foot pushes, the clip has to lower that foot by exactly
# the lift (model units = game metres / SCALE) so its sole stays on the real ground; this module
# mirrors the game's curve and measures the real sole (linear-blend skinning of the boot vertices).
import bpy, math, sys
from mathutils import Vector, Matrix

J = sys.modules['jump_rig']
MX = J.MX
FPS = 60
# --- the game's numbers (keep in step with src/v03/warrior-jump.js JUMP) -------------------
CROUCH = .06
TOEOFF_FRAME = 7                       # the trailing toe leaves on this clip frame
PUSH = TOEOFF_FRAME / FPS - CROUCH     # 0.0567 s
POWER = 1.5                            # push speed grows as (t / PUSH) ** POWER
APEX, AIRTIME = 1.1, .7
SCALE = 1.6 / 0.9793707037107424       # 0.3 warrior: model units -> game metres (player-dimensions.js)
_K = 1 / (POWER + 1); _REST = AIRTIME - PUSH
_RG = math.sqrt(2 * APEX) * (_K * PUSH + _REST) / (_K * PUSH * _REST + _REST * _REST / 2)
GRAVITY = _RG * _RG
LAUNCH = GRAVITY * _REST - math.sqrt(2 * APEX) * _RG
PUSH_HEIGHT = _K * PUSH * LAUNCH

def lift(t):
    """Game height (m) of the model above its feet, t seconds after the press (no plunge/double)."""
    a = t - CROUCH
    if a <= 0: return 0.0
    if a <= PUSH: return PUSH_HEIGHT * (a / PUSH) ** (POWER + 1)
    a -= PUSH
    return max(0.0, PUSH_HEIGHT + LAUNCH * a - .5 * GRAVITY * a * a)

def lift_frame(f):
    return lift(f / FPS)

# --- the boots' real soles -------------------------------------------------------------------
class Soles:
    """Linear-blend skinning of the boot vertices (Warrior_Body vertices mostly weighted to a foot's
    Foot / ToeBase / Toe_End bones), so a pose's lowest sole point is known without the depsgraph."""
    def __init__(s, rig):
        s.rig = rig; body = bpy.data.objects['Warrior_Body']
        groups = {g.index: g.name for g in body.vertex_groups}
        bones = set(rig.order)
        arm_inv = rig.a.matrix_world.inverted(); O = arm_inv @ body.matrix_world
        s.verts = {'Left': [], 'Right': []}
        for vtx in body.data.vertices:
            ws = [(groups[g.group], g.weight) for g in vtx.groups if groups[g.group] in bones and g.weight > 0]
            tot = sum(w for _, w in ws)
            if tot <= 0: continue
            for side in ('Left', 'Right'):
                own = sum(w for n, w in ws if n in (MX + side + 'Foot', MX + side + 'ToeBase', MX + side + 'Toe_End'))
                if own / tot > .5:
                    s.verts[side].append((O @ vtx.co, [(n, w / tot) for n, w in ws]))
        s.rest_inv = {n: rig.rest[n].inverted() for n in rig.order}
        s.idle = {side: s.lowest(rig.base, side) for side in ('Left', 'Right')}

    def points(s, P, side):
        M = {}
        out = []
        for co, ws in s.verts[side]:
            p = Vector((0, 0, 0))
            for n, w in ws:
                m = M.get(n)
                if m is None: m = M[n] = P[n] @ s.rest_inv[n]
                p += w * (m @ co)
            out.append(p)
        return out

    def lowest(s, P, side):
        return min(p.z for p in s.points(P, side))

    def contact(s, P, side):
        """Lowest sole point (armature space)."""
        return min(s.points(P, side), key=lambda p: p.z)

def measure_pivot(rig, soles):
    """Toe push pivot per side: the front of the forefoot sole in the idle pose (the boot's toe
    cap curves up past it)."""
    piv = {}
    for side in ('Left', 'Right'):
        P = rig.base; ball = J.T(P, MX + side + 'ToeBase'); tip = J.T(P, MX + side + 'Toe_End'); ank = J.T(P, MX + side + 'Foot')
        fwd = tip - ank; fwd.z = 0; fwd.normalize()
        pts = soles.points(P, side)
        fore = [p for p in pts if 0 <= (p - ball).dot(fwd) <= .045]
        low = min(p.z for p in fore)
        flat = [p for p in fore if p.z < low + .002]
        front = max(flat, key=lambda p: (p - ball).dot(fwd))
        piv[side] = front.copy()
    return piv

def plant(rig, soles, c, side, z_target, iters=4):
    """Moves the side's IK foot target vertically so the boot's lowest point sits at z_target.
    Returns (pose, residual, reached)."""
    c = dict(c); c.setdefault(side + 'FootZ', 0.0)
    P = None
    for _ in range(iters):
        P = J.build(rig, c)
        dz = z_target - soles.lowest(P, side)
        if abs(dz) < 2e-5: break
        c[side + 'FootZ'] += dz
    up = MX + side + 'UpLeg'
    l1 = (J.T(P, MX + side + 'Leg') - J.T(P, up)).length; l2 = (J.T(P, MX + side + 'Foot') - J.T(P, MX + side + 'Leg')).length
    reach = (J.T(P, MX + side + 'Foot') - J.T(P, up)).length
    return c, P, z_target - soles.lowest(P, side), reach < l1 + l2 - 2e-4

# --- Jump_Start: crouch, staggered push, into the air pose --------------------------------------
# Lead = left: Idle_02 stands with the left foot ahead and its knee already bent (9.5 deg), so the
# front knee drives up first while the straight rear (right) leg finishes the push on its toes.
LEAD, TRAIL = 'Left', 'Right'
FRAMES = 14                          # ends on Jump_Air frame 0 (0.233 s after the press)
TAKEOFF = CROUCH * FPS               # 3.6: the game's lift starts
DIP = .03                            # model units the hips sink in the crouch (4.9 cm in game)
KNEE_TOEOFF = 12.0                   # trailing knee flexion left at toe-off (never locked)

def smooth(x):
    x = 0.0 if x < 0 else 1.0 if x > 1 else x
    return x * x * (3 - 2 * x)

def extension(e):
    """Trailing foot: one push parameter -> heel lift about the ball, then the roll over the toe."""
    return 50.0 * min(1.0, e / .8), 10.0 * max(0.0, (e - .8) / .2)

def solve_trailing(rig, soles, c, z_target, knee_target):
    """Heel lift / toe roll so the trailing knee follows knee_target while the boot keeps its sole
    at z_target. Returns (controls, pose, residual, e)."""
    R = sys.modules['jump_rom']
    def at(e):
        cc = dict(c); h, r = extension(e); cc[TRAIL + 'HeelLift'] = h; cc[TRAIL + 'ToeRoll'] = r
        cc, P, res, ok = plant(rig, soles, cc, TRAIL, z_target)
        return cc, P, res, J.hinge_value(rig, P, TRAIL, 'Knee')
    lo = at(0.0)
    if lo[3] >= knee_target: return lo[0], lo[1], lo[2], 0.0
    hi = at(1.0)
    if hi[3] <= knee_target: return hi[0], hi[1], hi[2], 1.0
    a, b = 0.0, 1.0
    for _ in range(22):
        m = (a + b) / 2; r = at(m)
        if r[3] < knee_target: a = m
        else: b = m
    r = at((a + b) / 2)
    return r[0], r[1], r[2], (a + b) / 2

def foot_pitch(P, side):
    """Degrees the foot (ankle -> ball) points up from horizontal (negative: ankle above the ball)."""
    v = J.T(P, MX + side + 'ToeBase') - J.T(P, MX + side + 'Foot')
    return math.degrees(math.atan2(v.z, math.hypot(v.x, v.y)))

def match_plant(rig, soles, c, side, P_ref, iters=6):
    """IK foot controls (HeelLift, FootX/Y/Z) that put the boot where P_ref has it: the same pitch
    and the same lowest sole point (so a free leg can hand over to a planted one without a slide)."""
    c = dict(c)
    c[side + 'HeelLift'] = max(0.0, foot_pitch(rig.base, side) - foot_pitch(P_ref, side))
    want = soles.contact(P_ref, side)
    for k in ('FootX', 'FootY', 'FootZ'): c.setdefault(side + k, 0.0)
    P = None
    for _ in range(iters):
        P = J.build(rig, c); got = soles.contact(P, side); d = want - got
        if d.length < 2e-5: break
        c[side + 'FootX'] += d.x; c[side + 'FootY'] += d.y; c[side + 'FootZ'] += d.z
    return c, P, (want - soles.contact(P, side)).length
