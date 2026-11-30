# jump_rig.py -- MoonForest 0.3 warrior jump clips, authored on the game rig
# (warrior-v2, content 867a6286...). Runs inside Blender 4.5:
#   ns={}; exec(open(PATH,encoding='utf-8').read(), ns)
# A pose is a dict of named controls. Every control is measured against
# Idle_02 frame 0 (all controls at their idle value = the idle pose), so clips
# start/end exactly on idle and in-between poses interpolate as plain numbers.
# The pose is built in armature space (bone pose matrices) and converted to
# bone basis keys once per frame (60 fps, every frame keyed, linear).
import bpy, math, json
from mathutils import Matrix, Vector, Quaternion

MX = 'mixamorig:'
ARM = 'Armature'
FPS = 60

def arm_ob():
    return bpy.data.objects[ARM]

def use_action(name):
    a = arm_ob(); ad = a.animation_data or a.animation_data_create()
    ad.use_nla = False
    act = bpy.data.actions[name]; ad.action = act
    if act.slots: ad.action_slot = act.slots[0]
    return act

def clamp(x, a, b):
    return a if x < a else b if x > b else x

def signed_angle(u, v, axis):
    u = u - axis * u.dot(axis); v = v - axis * v.dot(axis)
    if u.length < 1e-9 or v.length < 1e-9: return 0.0
    u.normalize(); v.normalize()
    return math.degrees(math.atan2(axis.dot(u.cross(v)), clamp(u.dot(v), -1, 1)))

class Rig:
    def __init__(s, base_action='Idle_02', base_frame=0):
        a = arm_ob(); s.a = a; bones = a.data.bones
        s.rest = {b.name: b.matrix_local.copy() for b in bones}
        s.parent = {b.name: (b.parent.name if b.parent else None) for b in bones}
        s.children = {b.name: [c.name for c in b.children] for b in bones}
        s.order = []
        def walk(n):
            s.order.append(n)
            for c in s.children[n]: walk(c)
        for b in bones:
            if b.parent is None: walk(b.name)
        s.sub = {}
        for n in reversed(s.order):
            lst = [n]
            for c in s.children[n]: lst.extend(s.sub[c])
            s.sub[n] = lst
        s.base_action = base_action; s.base_frame = base_frame
        s.base = s.sample(base_action, base_frame)
        s.cloth = sorted(n for n in s.order if n.startswith('DEF-Cloth.'))
        s.elbow_local = {}
        for side in ('Left', 'Right'):
            u = T(s.base, MX + side + 'ForeArm') - T(s.base, MX + side + 'Arm'); v = T(s.base, MX + side + 'Hand') - T(s.base, MX + side + 'ForeArm')
            s.elbow_local[side] = (s.base[MX + side + 'ForeArm'].to_3x3().inverted() @ u.cross(v)).normalized()
        s.hinge_sign = {}
        for side in ('Left', 'Right'):
            s.hinge_sign[side + 'Knee'] = s._probe_knee(side)
            s.hinge_sign[side + 'Elbow'] = s._probe_elbow(side)
        s.idle = measure(s, s.base)
        # toe push pivot (ToeRoll): the toe tip unless a caller measures the front of the sole
        s.toe_pivot = {side: T(s.base, MX + side + 'Toe_End') for side in ('Left', 'Right')}
        # blade direction (grip -> tip) in the right hand's frame, from the sword mesh in the idle pose
        sw = bpy.data.objects['Golden_Oathblade']; s._show_base()
        hand = s.a.matrix_world @ s.a.pose.bones[MX + 'RightHand'].matrix
        hp = hand.translation
        tip = max((sw.matrix_world @ v.co for v in sw.data.vertices), key=lambda p: (p - hp).length)
        grip = min((sw.matrix_world @ v.co for v in sw.data.vertices), key=lambda p: (p - hp).length)
        s.blade_local = (hand.to_3x3().inverted() @ (tip - hp)).normalized()
        s.blade_len = (tip - hp).length
    def _show_base(s):
        use_action(s.base_action); bpy.context.scene.frame_set(s.base_frame)

    def sample(s, action, frame):
        use_action(action); sc = bpy.context.scene
        f = math.floor(frame); sc.frame_set(int(f), subframe=frame - f)
        return {pb.name: pb.matrix.copy() for pb in s.a.pose.bones}

    def copy(s, P):
        return {k: v.copy() for k, v in P.items()}

    # --- hinge axes -------------------------------------------------------
    def knee_axis(s, P, side):
        return P[MX + side + 'Leg'].col[2].xyz.normalized()
    def elbow_axis(s, P, side):
        # the elbow's own bending axis, read from the idle pose's bent elbow and carried in the
        # forearm's frame (the rest-pose axes of this rig are twisted against the real hinge)
        return (P[MX + side + 'ForeArm'].to_3x3() @ s.elbow_local[side]).normalized()
    def _probe_knee(s, side):
        # natural flexion moves the ankle backwards against the foot's forward direction
        P = s.copy(s.base)
        toe = P[MX + side + 'ToeBase'].translation; ank0 = P[MX + side + 'Foot'].translation.copy()
        fwd = (toe - ank0); fwd.z = 0; fwd.normalize()
        rot_sub(s, P, MX + side + 'Leg', s.knee_axis(P, side), 5)
        return 1 if (P[MX + side + 'Foot'].translation - ank0).dot(fwd) < 0 else -1
    def _probe_elbow(s, side):
        P = s.copy(s.base); a0 = bend(P, MX + side + 'Arm', MX + side + 'ForeArm', MX + side + 'Hand')
        rot_sub(s, P, MX + side + 'ForeArm', s.elbow_axis(P, side), 3)
        return 1 if bend(P, MX + side + 'Arm', MX + side + 'ForeArm', MX + side + 'Hand') > a0 else -1

# --- elementary operations (armature space) --------------------------------
def T(P, n): return P[n].translation.copy()

def rot_sub_q(rig, P, n, q, pivot=None):
    p = P[n].translation.copy() if pivot is None else Vector(pivot)
    S = Matrix.Translation(p) @ q.to_matrix().to_4x4() @ Matrix.Translation(-p)
    for b in rig.sub[n]: P[b] = S @ P[b]

def rot_sub(rig, P, n, axis, deg, pivot=None):
    if abs(deg) < 1e-7 or axis.length < 1e-9: return
    rot_sub_q(rig, P, n, Quaternion(axis.normalized(), math.radians(deg)), pivot)

def move_sub(rig, P, n, v):
    M = Matrix.Translation(Vector(v))
    for b in rig.sub[n]: P[b] = M @ P[b]

def bend(P, a, b, c):
    u = T(P, b) - T(P, a); v = T(P, c) - T(P, b)
    return math.degrees(u.angle(v))

def pelvis(P):
    l = T(P, MX + 'LeftUpLeg'); r = T(P, MX + 'RightUpLeg')
    L = (l - r).normalized(); U0 = (T(P, MX + 'Spine1') - (l + r) / 2).normalized()
    F = L.cross(U0).normalized(); U = F.cross(L).normalized()
    return L, F, U

def chest(P):
    L = (T(P, MX + 'LeftArm') - T(P, MX + 'RightArm')).normalized()
    U0 = (T(P, MX + 'Neck') - T(P, MX + 'Spine1')).normalized()
    F = L.cross(U0).normalized(); U = F.cross(L).normalized()
    return L, F, U

def set_hinge(rig, P, side, joint, target):
    if joint == 'Knee':
        a, b, c = MX + side + 'UpLeg', MX + side + 'Leg', MX + side + 'Foot'; axis_fn = rig.knee_axis
    else:
        a, b, c = MX + side + 'Arm', MX + side + 'ForeArm', MX + side + 'Hand'; axis_fn = rig.elbow_axis
    sign = rig.hinge_sign[side + joint]
    for _ in range(3):
        cur = bend(P, a, b, c)
        # measure on the anatomical side: a hyper-extended joint reads as negative
        ax = axis_fn(P, side); u = T(P, b) - T(P, a); v = T(P, c) - T(P, b)
        if sign * ax.dot(u.cross(v)) < 0: cur = -cur
        d = target - cur
        if abs(d) < 0.02: break
        rot_sub(rig, P, b, ax, sign * d)

def hinge_value(rig, P, side, joint):
    if joint == 'Knee':
        a, b, c = MX + side + 'UpLeg', MX + side + 'Leg', MX + side + 'Foot'; ax = rig.knee_axis(P, side)
    else:
        a, b, c = MX + side + 'Arm', MX + side + 'ForeArm', MX + side + 'Hand'; ax = rig.elbow_axis(P, side)
    cur = bend(P, a, b, c); u = T(P, b) - T(P, a); v = T(P, c) - T(P, b)
    return cur if rig.hinge_sign[side + joint] * ax.dot(u.cross(v)) >= 0 else -cur

def aim(rig, P, n, child, target_dir, weight=1.0):
    cur = (T(P, child) - T(P, n)).normalized(); q = cur.rotation_difference(target_dir.normalized())
    if weight != 1.0: q = Quaternion().slerp(q, weight)
    rot_sub_q(rig, P, n, q)

def dir_from(frame_L, frame_F, frame_U, side_sign, az, el):
    # el: 0 = straight down, 90 = horizontal, 180 = up; az: 0 = forward, 90 = outward
    h = frame_F * math.cos(math.radians(az)) + frame_L * side_sign * math.sin(math.radians(az))
    return (-frame_U) * math.cos(math.radians(el)) + h * math.sin(math.radians(el))

def az_el(v, L, F, U, side_sign):
    v = v.normalized(); el = math.degrees(math.acos(clamp(-v.dot(U), -1, 1)))
    az = math.degrees(math.atan2(v.dot(L) * side_sign, v.dot(F)))
    return az, el

def twist_to(rig, P, n, child, hinge_now, hinge_want):
    axis = (T(P, child) - T(P, n)).normalized()
    ang = signed_angle(hinge_now, hinge_want, axis)
    rot_sub(rig, P, n, axis, ang)

SIDES = {'Left': 1, 'Right': -1}

def measure(rig, P):
    """Control values that reproduce pose P (used for the idle zero point)."""
    m = {}
    L, F, U = pelvis(P); cL, cF, cU = chest(P)
    for side, sg in SIDES.items():
        az, el = az_el(T(P, MX + side + 'Leg') - T(P, MX + side + 'UpLeg'), L, F, U, sg)
        m[side + 'ThighAz'] = az; m[side + 'ThighEl'] = el
        m[side + 'Knee'] = hinge_value(rig, P, side, 'Knee')
        thigh = (T(P, MX + side + 'Leg') - T(P, MX + side + 'UpLeg')).normalized()
        m[side + 'Out'] = -sg * signed_angle(L, rig.knee_axis(P, side), thigh)
        az, el = az_el(T(P, MX + side + 'ForeArm') - T(P, MX + side + 'Arm'), cL, cF, cU, sg)
        m[side + 'ArmAz'] = az; m[side + 'ArmEl'] = el
        m[side + 'Elbow'] = hinge_value(rig, P, side, 'Elbow')
    m['pelvisF'] = tuple(F); m['chestF'] = tuple(cF)
    return m

# --- the pose builder -------------------------------------------------------
DEFAULTS = dict(
    rootX=0.0, rootY=0.0, rootZ=0.0, yaw=0.0, pitch=0.0, roll=0.0,
    flip=0.0, flipPivotY=0.0, flipPivotZ=0.10,
    spineFlex=0.0, spineTwist=0.0, spineSide=0.0, neckFlex=0.0, headFlex=0.0, headYaw=0.0,
    legMode=0.0,   # 0 = FK legs (air), 1 = planted IK legs
    swordAimW=0.0, swordAimAz=0.0, swordAimEl=0.0,   # turn the sword hand so the blade points (az, el) in the chest frame
    swordAimMax=45.0,  # ... but never bend the wrist more than this (the wrist has no twist bones)
    capeLift=0.0, capeCurl=0.0, capeSpread=0.0, capeWave=0.0, capePhase=0.0,
)
for _s in SIDES:
    DEFAULTS.update({_s + k: 0.0 for k in (
        'ThighAzD', 'ThighElD', 'ThighOut', 'KneeD', 'Ankle', 'Toe',
        'FootX', 'FootY', 'FootZ', 'HeelLift', 'KneePole',
        'Clav', 'ArmAzD', 'ArmElD', 'ArmTwist', 'ElbowD', 'WristFlex', 'WristDev', 'WristTwist', 'ToeRoll')})
    # per-leg planted weight (1 planted IK, 0 free FK, between: the foot peels off); -1 = follow legMode
    DEFAULTS[_s + 'LegIK'] = -1.0

def leg_pose(rig, P, v, side, sg, planted, L, F, U, feet_idle, ankle_toe):
    """One leg: free (FK thigh direction, knee twist and bend) or planted (IK to the idle foot moved
    by FootX/Y/Z, heel lifted about the ball, then rolled over the toe pivot)."""
    idle = rig.idle
    up, leg, foot = MX + side + 'UpLeg', MX + side + 'Leg', MX + side + 'Foot'
    if not planted:
        az = idle[side + 'ThighAz'] + v[side + 'ThighAzD']; el = idle[side + 'ThighEl'] + v[side + 'ThighElD']
        aim(rig, P, up, leg, dir_from(L, F, U, sg, az, el))
        # knee direction: hinge axis toward the pelvis side axis, turned outwards by ThighOut
        thigh = (T(P, leg) - T(P, up)).normalized()
        want = Quaternion(thigh, math.radians(-sg * (idle[side + 'Out'] + v[side + 'ThighOut']))) @ L
        twist_to(rig, P, up, leg, rig.knee_axis(P, side), want)
        set_hinge(rig, P, side, 'Knee', idle[side + 'Knee'] + v[side + 'KneeD'])
    else:
        ank0, fq0, toe0 = feet_idle[side]
        off = Vector((v[side + 'FootX'], v[side + 'FootY'], v[side + 'FootZ']))
        # heel lift rotates the idle foot about the ball of the foot (toe base)
        axis = (toe0 - ank0).cross(Vector((0, 0, 1))).normalized()
        lift = Quaternion(axis, math.radians(-v[side + 'HeelLift']))
        ank_t = toe0 + off + lift @ (ank0 - toe0); foot_q = lift @ fq0
        toe_q = rig.base[MX + side + 'ToeBase'].to_quaternion()
        if abs(v[side + 'ToeRoll']) > 1e-7:
            # toe push: the whole foot turns about the front of the sole (rig.toe_pivot), lifting the ball
            piv = rig.toe_pivot[side] + off
            roll = Quaternion(axis, math.radians(-v[side + 'ToeRoll']))
            ank_t = piv + roll @ (ank_t - piv); foot_q = roll @ foot_q; toe_q = roll @ toe_q
        if (ank_t - T(P, foot)).length > 1e-5:
            for _ in range(4):
                leg_ik(rig, P, side, ank_t)
        # knee direction: turn the leg about the hip-ankle line (positive = knee outwards)
        rot_sub(rig, P, up, (ank_t - T(P, up)), -sg * v[side + 'KneePole'], pivot=T(P, up))
        q = foot_q @ P[foot].to_quaternion().inverted()
        if abs(q.angle) > 1e-6: rot_sub_q(rig, P, foot, q)
        toe = MX + side + 'ToeBase'
        q = toe_q @ P[toe].to_quaternion().inverted()
        if abs(q.angle) > 1e-6: rot_sub_q(rig, P, toe, q)
    if ankle_toe:
        ax = rig.knee_axis(P, side)
        rot_sub(rig, P, foot, ax, v[side + 'Ankle'])
        rot_sub(rig, P, MX + side + 'ToeBase', ax, v[side + 'Toe'])

def build(rig, c):
    """Pose (armature-space bone matrices) for control dict c (missing = default)."""
    v = dict(DEFAULTS); v.update(c)
    P = rig.copy(rig.base); idle = rig.idle
    hips = MX + 'Hips'
    # whole body: yaw about the vertical through the hips, pitch/roll about the pelvis axes
    rot_sub(rig, P, hips, Vector((0, 0, 1)), v['yaw'])
    L, F, U = pelvis(P)
    rot_sub(rig, P, hips, L, v['pitch']); rot_sub(rig, P, hips, F, v['roll'])
    move_sub(rig, P, hips, (v['rootX'], v['rootY'], v['rootZ']))
    # spine chain (upper body only): forward curl, twist, side bend
    for n, share in (('Spine', .3), ('Spine1', .35), ('Spine2', .35)):
        L, F, U = pelvis(P) if n == 'Spine' else chest(P)
        rot_sub(rig, P, MX + n, L, v['spineFlex'] * share)
        rot_sub(rig, P, MX + n, U, v['spineTwist'] * share)
        rot_sub(rig, P, MX + n, F, -v['spineSide'] * share)
    cL, cF, cU = chest(P)
    rot_sub(rig, P, MX + 'Neck', cL, v['neckFlex'])
    rot_sub(rig, P, MX + 'Head', cL, v['headFlex']); rot_sub(rig, P, MX + 'Head', cU, v['headYaw'])
    # legs
    L, F, U = pelvis(P)
    # heel lift rolls the foot over the ball (toe joint), and the toes stay flat on the ground
    feet_idle = {s: (T(rig.base, MX + s + 'Foot'), rig.base[MX + s + 'Foot'].to_quaternion(), T(rig.base, MX + s + 'ToeBase')) for s in SIDES}
    for side, sg in SIDES.items():
        w = v[side + 'LegIK']
        if w < 0:
            # legacy: one switch for both legs, ankle / toe controls on top of either mode
            leg_pose(rig, P, v, side, sg, v['legMode'] >= 0.5, L, F, U, feet_idle, True)
        elif w >= 1 - 1e-6:
            leg_pose(rig, P, v, side, sg, True, L, F, U, feet_idle, False)
        elif w <= 1e-6:
            leg_pose(rig, P, v, side, sg, False, L, F, U, feet_idle, True)
        else:
            # a foot leaving (or reaching) the ground: blend the planted and the free leg per bone
            # in parent space (rotations slerped down the chain), so the foot peels off smoothly
            Pk = dict(P); Pf = dict(P)
            leg_pose(rig, Pk, v, side, sg, True, L, F, U, feet_idle, False)
            leg_pose(rig, Pf, v, side, sg, False, L, F, U, feet_idle, True)
            for b in rig.sub[MX + side + 'UpLeg']:
                par = rig.parent[b]
                lk = Pk[par].inverted() @ Pk[b]; lf = Pf[par].inverted() @ Pf[b]
                tk, qk, sk = lk.decompose(); tf, qf, sf = lf.decompose()
                if qk.dot(qf) < 0: qf = -qf
                lb = Matrix.LocRotScale(tf.lerp(tk, w), qf.slerp(qk, w), sf.lerp(sk, w))
                P[b] = P[par] @ lb
    # arms
    cL, cF, cU = chest(P)
    for side, sg in SIDES.items():
        sh, ar, fo, ha = MX + side + 'Shoulder', MX + side + 'Arm', MX + side + 'ForeArm', MX + side + 'Hand'
        rot_sub(rig, P, sh, cF, sg * v[side + 'Clav'])
        cL, cF, cU = chest(P)
        az = idle[side + 'ArmAz'] + v[side + 'ArmAzD']; el = idle[side + 'ArmEl'] + v[side + 'ArmElD']
        aim(rig, P, ar, fo, dir_from(cL, cF, cU, sg, az, el))
        rot_sub(rig, P, ar, (T(P, fo) - T(P, ar)), sg * v[side + 'ArmTwist'])
        set_hinge(rig, P, side, 'Elbow', idle[side + 'Elbow'] + v[side + 'ElbowD'])
        m = P[ha]
        rot_sub(rig, P, ha, m.col[0].xyz, v[side + 'WristFlex'])
        rot_sub(rig, P, ha, m.col[2].xyz, v[side + 'WristDev'])
        rot_sub(rig, P, ha, m.col[1].xyz, v[side + 'WristTwist'])
    if v['swordAimW'] > 1e-6:
        cL, cF, cU = chest(P); ha = MX + 'RightHand'
        cur = (P[ha].to_3x3() @ rig.blade_local).normalized()
        want = dir_from(cL, cF, cU, -1, v['swordAimAz'], v['swordAimEl'])
        q = cur.rotation_difference(want)
        if math.degrees(q.angle) > v['swordAimMax']: q = Quaternion(q.axis, math.radians(v['swordAimMax']))
        q = Quaternion().slerp(q, clamp(v['swordAimW'], 0, 1))
        rot_sub_q(rig, P, ha, q)
    # whole-body somersault about the armature side axis through a pivot near the centre of mass
    if abs(v['flip']) > 1e-7:
        hp = T(P, hips); L, F, U = pelvis(P)
        piv = hp + F * v['flipPivotY'] + U * v['flipPivotZ']
        rot_sub(rig, P, hips, Vector((1, 0, 0)), v['flip'], pivot=piv)
    cape(rig, P, v)
    return P

def leg_ik(rig, P, side, ank_t):
    up, leg, foot = MX + side + 'UpLeg', MX + side + 'Leg', MX + side + 'Foot'
    hip = T(P, up); l1 = (T(P, leg) - hip).length; l2 = (T(P, foot) - T(P, leg)).length
    d = clamp((ank_t - hip).length, abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4)
    inner = math.degrees(math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1)))
    set_hinge(rig, P, side, 'Knee', 180 - inner)
    q = (T(P, foot) - hip).rotation_difference(ank_t - hip); rot_sub_q(rig, P, up, q, pivot=hip)

def cape(rig, P, v):
    """Bend the cape grid (9 rows x 5 columns, all children of Spine2) about the shoulder line.
    capeLift: degrees the hem swings back/up away from the back; capeCurl: extra bend in
    the lower rows; capeSpread: hem widens; capeWave: amplitude of a travelling ripple."""
    lift, curl, spread, wave, ph = v['capeLift'], v['capeCurl'], v['capeSpread'], v['capeWave'], v['capePhase']
    if max(abs(lift), abs(curl), abs(spread), abs(wave)) < 1e-6: return
    sp = P[MX + 'Spine2']; spi = sp.inverted()
    cL, cF, cU = chest(P)
    # chest side axis in Spine2 space
    Ls = (spi.to_3x3() @ cL).normalized()
    Fs = (spi.to_3x3() @ cF).normalized()
    base_sp_inv = rig.base[MX + 'Spine2'].inverted()
    for col in range(5):
        names = ['DEF-Cloth.%02d.%02d' % (r, col) for r in range(9)]
        # idle grid point positions/rotations in Spine2 space
        pts = [base_sp_inv @ rig.base[n] for n in names]
        across = (col - 2) / 2.0
        newp = [pts[0].translation.copy()]; acc = Quaternion()
        rots = []
        for r in range(9):
            k = r + 1
            a = lift * (0.04 + 0.12 * (k / 9.0)) + curl * (k / 9.0) ** 2 * 0.25 \
                + wave * math.sin(ph - 0.8 * k) * (k / 9.0)
            acc = Quaternion(Ls, math.radians(a)) @ acc  # positive = hem swings back/up, away from the legs
            sideq = Quaternion(Fs, math.radians(-spread * across * (k / 9.0) * 0.15))
            q = sideq @ acc
            rots.append(q)
            if r < 8:
                seg = pts[r + 1].translation - pts[r].translation
                newp.append(newp[r] + q @ seg)
        for r in range(9):
            m = pts[r].copy(); q = rots[r]
            R = (q.to_matrix() @ m.to_3x3()).to_4x4(); R.translation = newp[r]
            P[names[r]] = sp @ R

def to_basis(rig, P, n):
    par = rig.parent[n]
    if par is None: return rig.rest[n].inverted() @ P[n]
    return (P[par] @ rig.rest[par].inverted() @ rig.rest[n]).inverted() @ P[n]

def bake(rig, name, poses, fps=FPS):
    """poses: list of armature-space pose dicts, one per frame from 0. Creates/replaces action `name`."""
    a = rig.a
    old = bpy.data.actions.get(name)
    if old: bpy.data.actions.remove(old)
    act = bpy.data.actions.new(name); act.use_fake_user = True
    ad = a.animation_data; ad.use_nla = False; ad.action = act
    slot = act.slots.new('OBJECT', a.name) if not act.slots else act.slots[0]
    ad.action_slot = slot
    n = len(poses); prev = {}
    data = {}
    for f, P in enumerate(poses):
        for b in rig.order:
            loc, rot, sca = to_basis(rig, P, b).decompose()
            if b in prev and prev[b].dot(rot) < 0: rot = -rot
            prev[b] = rot
            d = data.setdefault(b, ([], [], []))
            d[0].append(loc); d[1].append(rot); d[2].append(sca)
    for b, (locs, rots, scas) in data.items():
        for path, arr, width in (('location', locs, 3), ('rotation_quaternion', rots, 4), ('scale', scas, 3)):
            dp = 'pose.bones["%s"].%s' % (b, path)
            for i in range(width):
                fc = act.fcurve_ensure_for_datablock(a, dp, index=i)
                fc.keyframe_points.clear(); fc.keyframe_points.add(n)
                co = []
                for f in range(n): co += [float(f), float(arr[f][i])]
                fc.keyframe_points.foreach_set('co', co)
                fc.keyframe_points.foreach_set('interpolation', [1] * n)  # LINEAR
                fc.update()
    return act

# --- control curves -----------------------------------------------------------
def monotone(xs, ys, x):
    """Fritsch-Carlson monotone cubic through (xs, ys)."""
    n = len(xs)
    if x <= xs[0]: return ys[0]
    if x >= xs[-1]: return ys[-1]
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
    m = [d[0]] + [0.0] * (n - 2) + [d[-1]]
    for i in range(1, n - 1):
        m[i] = 0.0 if d[i - 1] * d[i] <= 0 else (d[i - 1] + d[i]) / 2
    for i in range(n - 1):
        if d[i] == 0: m[i] = m[i + 1] = 0.0; continue
        a, b = m[i] / d[i], m[i + 1] / d[i]
        s = a * a + b * b
        if s > 9: t = 3 / math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]
    i = max(j for j in range(n - 1) if xs[j] <= x)
    h = xs[i + 1] - xs[i]; t = (x - xs[i]) / h
    h00 = 2 * t ** 3 - 3 * t ** 2 + 1; h10 = t ** 3 - 2 * t ** 2 + t; h01 = -2 * t ** 3 + 3 * t ** 2; h11 = t ** 3 - t ** 2
    return h00 * ys[i] + h10 * h * m[i] + h01 * ys[i + 1] + h11 * h * m[i + 1]

def controls_at(keys, f, base=None, loop=None, lag=None):
    """keys: list of (frame, dict). Missing controls in a key take that clip's `base` dict
    (or the default). loop: period in frames (first key repeated at the end)."""
    base = base or {}
    names = set(base)
    for _, k in keys: names |= set(k)
    out = {}
    ks = list(keys)
    if loop: ks = ks + [(loop, ks[0][1])]
    xs = [k[0] for k in ks]
    lag = lag or {}
    for nm in names:
        ys = [k[1].get(nm, base.get(nm, DEFAULTS.get(nm, 0.0))) for k in ks]
        t = f - lag.get(nm, 0.0)   # overlapping action: distal controls follow the proximal ones late
        if loop: t %= loop          # a looping clip stays exactly periodic
        if loop:
            # periodic: pad one key on each side for smooth wrap
            xs2 = [xs[-2] - loop] + xs + [xs[1] + loop]; ys2 = [ys[-2]] + ys + [ys[1]]
            out[nm] = monotone(xs2, ys2, t)
        else:
            out[nm] = monotone(xs, ys, t)
    return out

def apply_pose(rig, P):
    """Show a pose without keys (the armature's action is detached)."""
    ad = rig.a.animation_data; ad.action = None
    for b in rig.order:
        pb = rig.a.pose.bones[b]
        loc, rot, sca = to_basis(rig, P, b).decompose()
        pb.location = loc; pb.rotation_quaternion = rot; pb.scale = sca
    bpy.context.view_layer.update()
