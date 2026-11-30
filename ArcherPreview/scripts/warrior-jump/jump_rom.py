# jump_rom.py -- per-frame human range-of-motion check for the warrior clips (Blender 4.5).
# Angles are anatomical: hinge flexion (0 = straight), hip / shoulder direction of the limb in
# the pelvis / chest frame, wrist and ankle against the rig's rest (bind) pose, which is neutral.
import math, sys
from mathutils import Vector, Quaternion
MX = 'mixamorig:'
# (min, max) degrees; values outside are violations
LIMITS = {
    'knee': (0, 140), 'elbow': (0, 145),
    'hipFlex': (-30, 120), 'hipAbd': (-25, 45),
    'shoulderFlex': (-60, 180), 'shoulderAbd': (-30, 180), 'shoulderCross': (0, 50),
    'wristFlex': (-70, 70), 'wristDev': (-20, 20), 'wristTwist': (-90, 90),
    'ankle': (-50, 40),            # negative = plantarflexion, positive = dorsiflexion (weight-bearing)
    'spineFlex': (-25, 45), 'spineTwist': (-40, 40), 'spineSide': (-30, 30),
    'neckFlex': (-50, 60),
}

def _ang(v):
    return math.degrees(v)

def swing_twist(q):
    """Split a bone-local rotation into twist about local Y and the swing's X / Z angles."""
    q = q.normalized()
    tw = Quaternion((q.w, 0, q.y, 0)); 
    if tw.magnitude < 1e-9: tw = Quaternion()
    tw.normalize(); sw = q @ tw.inverted()
    if sw.w < 0: sw = -sw
    twist = _ang(2 * math.atan2(tw.y, tw.w))
    if twist > 180: twist -= 360
    if twist < -180: twist += 360
    return _ang(2 * math.atan2(sw.x, sw.w)), _ang(2 * math.atan2(sw.z, sw.w)), twist

def rom(J, rig, P):
    out = {}
    L, F, U = J.pelvis(P); cL, cF, cU = J.chest(P)
    for side, sg in (('Left', 1), ('Right', -1)):
        s = side[0]
        out['knee' + s] = J.hinge_value(rig, P, side, 'Knee')
        out['elbow' + s] = J.hinge_value(rig, P, side, 'Elbow')
        d = (J.T(P, MX + side + 'Leg') - J.T(P, MX + side + 'UpLeg')).normalized()
        out['hipFlex' + s] = _ang(math.atan2(d.dot(F), -d.dot(U)))
        out['hipAbd' + s] = _ang(math.asin(max(-1, min(1, d.dot(L) * sg))))
        a = (J.T(P, MX + side + 'ForeArm') - J.T(P, MX + side + 'Arm')).normalized()
        out['shoulderFlex' + s] = _ang(math.atan2(a.dot(cF), -a.dot(cU)))
        out['shoulderAbd' + s] = _ang(math.atan2(a.dot(cL) * sg, -a.dot(cU)))
        out['shoulderCross' + s] = _ang(math.asin(max(0, min(1, -a.dot(cL) * sg))))
        fx, fz, tw = swing_twist(J.to_basis(rig, P, MX + side + 'Hand').to_quaternion())
        out['wristFlex' + s] = fx; out['wristDev' + s] = fz; out['wristTwist' + s] = tw
        shin = (J.T(P, MX + side + 'Foot') - J.T(P, MX + side + 'Leg')).normalized()
        foot = (J.T(P, MX + side + 'ToeBase') - J.T(P, MX + side + 'Foot')).normalized()
        out['ankle' + s] = _ang(shin.angle(foot)) - rig._rest_ankle[side]
    # spine: chest against pelvis
    out['spineFlex'] = J.signed_angle(U, cU, L)
    out['spineSide'] = J.signed_angle(U, cU, F)
    out['spineTwist'] = J.signed_angle(L, cL, U)
    head = P[MX + 'Head'].col[1].xyz.normalized()
    out['neckFlex'] = J.signed_angle(cU, head, cL)
    return out

def prepare(rig, J):
    rig._rest_ankle = {}
    for side in ('Left', 'Right'):
        b = rig.a.data.bones
        shin = (b[MX + side + 'Foot'].head_local - b[MX + side + 'Leg'].head_local).normalized()
        foot = (b[MX + side + 'ToeBase'].head_local - b[MX + side + 'Foot'].head_local).normalized()
        rig._rest_ankle[side] = _ang(shin.angle(foot))

def check(J, rig, names):
    prepare(rig, J); res = {}
    idle = rom(J, rig, rig.base)
    for name in names:
        act = J.use_action(name); n = int(act.frame_range[1]); lo = {}; hi = {}
        for f in range(n + 1):
            r = rom(J, rig, rig.sample(name, f))
            for k, v in r.items():
                if k not in lo or v < lo[k][0]: lo[k] = (v, f)
                if k not in hi or v > hi[k][0]: hi[k] = (v, f)
        viol = []
        for k in lo:
            base = k.rstrip('LR') if k[-1] in 'LR' and k[:-1] in LIMITS else k
            mn, mx = LIMITS[base]
            if lo[k][0] < mn - 0.5: viol.append((k, round(lo[k][0], 1), lo[k][1], 'min %g' % mn))
            if hi[k][0] > mx + 0.5: viol.append((k, round(hi[k][0], 1), hi[k][1], 'max %g' % mx))
        res[name] = {'range': {k: (round(lo[k][0], 1), round(hi[k][0], 1)) for k in lo}, 'violations': viol}
    res['_idle'] = {k: round(v, 1) for k, v in idle.items()}
    return res
