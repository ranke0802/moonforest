# jump_clips.py -- key poses of the six warrior jump clips (60 fps). Uses jump_rig (loaded as
# sys.modules['jump_rig']) and the Rig instance passed to make().
import math, sys
J = sys.modules['jump_rig']

def absolute(idle, **kw):
    """Helper: absolute joint targets -> idle-relative control deltas."""
    d = {}
    for k, v in kw.items():
        for side in ('Left', 'Right'):
            if k.startswith(side):
                rest = k[len(side):]
                if rest in ('ThighEl', 'ThighAz', 'ArmAz', 'ArmEl'): d[side + rest + 'D'] = v - idle[side + rest]; break
                if rest in ('Knee', 'Elbow'): d[side + rest + 'D'] = v - idle[side + rest]; break
                if rest == 'Out': d[side + 'ThighOut'] = v - idle[side + 'Out']; break
        else:
            d[k] = v
    return d

def both(**kw):
    """Same absolute value for both sides: thighEl=80 -> LeftThighEl=80, RightThighEl=80."""
    out = {}
    for k, v in kw.items():
        K = k[0].upper() + k[1:]
        out['Left' + K] = v; out['Right' + K] = v
    return out

def poses(rig):
    idle = rig.idle
    A = lambda **kw: absolute(idle, **kw)
    AIR = A(yaw=15, pitch=4, spineFlex=10, headFlex=-6, capeLift=25,
            **both(thighEl=80, thighAz=20, out=0, knee=92, ankle=25),
            LeftArmAz=70, LeftArmEl=55, LeftElbow=35, RightArmAz=95, RightArmEl=60, RightElbow=50)
    return dict(AIR=AIR)

def merged(*ds, **kw):
    out = {}
    for d in ds: out.update(d)
    out.update(kw); return out

# Overlapping action (2026-11-30, user: whip the strikes, proximal to distal). Frames each control
# group trails the body: hips and legs lead, then the spine, shoulder, elbow, wrist / sword, cape last.
GROUPS = {
    'spine': ['spineFlex', 'spineTwist', 'spineSide'],
    'head': ['neckFlex', 'headFlex', 'headYaw'],
    'shoulderR': ['RightClav', 'RightArmAzD', 'RightArmElD', 'RightArmTwist'],
    'elbowR': ['RightElbowD'],
    'wristR': ['swordAimW', 'swordAimAz', 'swordAimEl', 'swordAimMax', 'RightWristFlex', 'RightWristDev', 'RightWristTwist'],
    'armL': ['LeftClav', 'LeftArmAzD', 'LeftArmElD', 'LeftArmTwist', 'LeftElbowD', 'LeftWristFlex', 'LeftWristDev', 'LeftWristTwist'],
    'cape': ['capeLift', 'capeCurl', 'capeSpread'],
}
def lags(**g):
    out = {}
    for group, frames in g.items():
        for name in GROUPS[group]: out[name] = frames
    return out
STRIKE_LAG = lags(spine=1, head=1.5, shoulderR=1.5, elbowR=2.5, wristR=3.5, armL=1.5, cape=3)
SOFT_LAG = lags(spine=.5, head=1, shoulderR=1, elbowR=1.5, wristR=2, armL=1, cape=2.5)

def clip_keys(rig):
    idle = rig.idle; A = lambda **kw: absolute(idle, **kw); AIR = poses(rig)['AIR']
    clips = {}
    # 1. Jump_Start 0.10 s: tiny dip, then push and stretch, arms driving up. The height itself is the
    #    game's (jump lift node): the hips only rise as far as the stretched legs reach, toes on the ground.
    clips['Jump_Start'] = dict(frames=6, lag=SOFT_LAG, keys=[
        (0, dict(legMode=1)),
        (2, merged(dict(legMode=1, rootZ=-.022, pitch=6, spineFlex=8, headFlex=-4),
                   A(LeftArmEl=idle['LeftArmEl'] + 3, RightArmEl=idle['RightArmEl'] - 6))),
        (4, dict(legMode=1, rootZ=.006, pitch=2, spineFlex=0, headFlex=-6, LeftHeelLift=22, RightHeelLift=22,
                 LeftArmElD=20, RightArmElD=18, yaw=5, capeLift=16)),
        (6, merged(dict(legMode=1, rootZ=.02, pitch=-1, spineFlex=-6, headFlex=-8, yaw=9, capeLift=32,
                        LeftHeelLift=48, RightHeelLift=48, LeftAnkle=6, RightAnkle=6),
                   A(LeftArmAz=70, LeftArmEl=62, LeftElbow=30, RightArmAz=80, RightArmEl=72, RightElbow=45))),
    ])
    # 2. Jump_Air 0.5 s loop: knees folded toward the chest, arms out for balance, a slow breath.
    clips['Jump_Air'] = dict(frames=30, loop=True, lag=lags(armL=2, shoulderR=2, elbowR=3, cape=5), keys=[
        (0, AIR),
        (15, merged(AIR, dict(LeftKneeD=AIR['LeftKneeD'] + 3, RightKneeD=AIR['RightKneeD'] + 3,
                              LeftThighElD=AIR['LeftThighElD'] + 3, RightThighElD=AIR['RightThighElD'] + 3,
                              LeftArmElD=AIR['LeftArmElD'] + 6, RightArmElD=AIR['RightArmElD'] + 5, spineFlex=12, capeLift=29))),
    ], fn=lambda f: dict(capeWave=5, capePhase=2 * math.pi * f / 30))
    # 3. Jump_Land 0.25 s: contact on planted feet, knees absorb (heels give a little), recover to idle.
    clips['Jump_Land'] = dict(frames=15, lag=SOFT_LAG, keys=[
        (0, merged(dict(legMode=1, rootZ=.012, yaw=12, pitch=3, spineFlex=6, headFlex=-4, capeLift=22,
                        LeftHeelLift=14, RightHeelLift=14),
                   A(LeftArmAz=70, LeftArmEl=52, LeftElbow=35, RightArmAz=92, RightArmEl=55, RightElbow=50))),
        (3, merged(dict(legMode=1, rootZ=-.058, yaw=6, pitch=11, spineFlex=14, headFlex=-10, capeLift=12,
                        LeftHeelLift=15, RightHeelLift=15),
                   A(LeftArmAz=60, LeftArmEl=38, LeftElbow=30, RightArmAz=85, RightArmEl=42, RightElbow=55))),
        (8, dict(legMode=1, rootZ=-.022, yaw=2, pitch=3, spineFlex=4, headFlex=-3, capeLift=2,
                 LeftArmElD=4, RightArmElD=4)),
        (12, dict(legMode=1)),
        (15, dict(legMode=1)),
    ])
    # 4. Jump_Flip 0.5 s: second leap, whole-body forward somersault, back to the air pose.
    TUCK = merged(AIR, A(spineFlex=26, neckFlex=8, headFlex=6, capeLift=75, capeCurl=35,
                         **both(thighEl=90, thighAz=22, out=4, knee=96, ankle=30),
                         LeftArmAz=70, LeftArmEl=55, LeftElbow=60, RightArmAz=85, RightArmEl=60, RightElbow=70))
    UNTUCK = merged(AIR, A(spineFlex=8, capeLift=55,
                           **both(thighEl=70, thighAz=20, out=0, knee=85, ankle=25),
                           LeftArmAz=85, LeftArmEl=70, LeftElbow=35, RightArmAz=100, RightArmEl=72, RightElbow=45))
    OPEN = merged(AIR, A(spineFlex=-4, headFlex=-10, capeLift=30,
                         **both(thighEl=45, thighAz=18, out=2, knee=55, ankle=35),
                         LeftArmAz=55, LeftArmEl=95, LeftElbow=25, RightArmAz=70, RightArmEl=100, RightElbow=35))
    clips['Jump_Flip'] = dict(frames=30, lag=SOFT_LAG, keys=[
        (0, merged(AIR, flip=0)),
        (4, merged(OPEN, flip=6)),
        (10, merged(TUCK, flip=95)),
        (15, merged(TUCK, flip=205)),
        (20, merged(TUCK, flip=300, capeLift=65)),
        (24, merged(UNTUCK, flip=345)),
        (27, merged(AIR, flip=360)),
        (30, merged(AIR, flip=360)),
    ], extra=dict(flipPivotY=.07, flipPivotZ=.03))
    # 5. Jump_Plunge 0.35 s: sword raised overhead, then whipped down hips -> spine -> shoulder ->
    #    elbow -> wrist (each later), a short overshoot past the strike and a settle into the hold.
    WIND = merged(AIR, A(spineFlex=-10, headFlex=-8, capeLift=60,
                         **both(thighEl=85, thighAz=20, out=0, knee=95, ankle=28),
                         RightArmAz=55, RightArmEl=155, RightElbow=45, LeftArmAz=30, LeftArmEl=70, LeftElbow=40))
    DRIVE = merged(AIR, A(pitch=10, spineFlex=26, headFlex=8, capeLift=95, capeCurl=20,
                          **both(thighEl=62, thighAz=18, out=0, knee=88, ankle=30),
                          RightArmAz=30, RightArmEl=57, RightElbow=15, RightArmTwist=-20, LeftArmAz=115, LeftArmEl=62, LeftElbow=35,
                          swordAimW=1, swordAimAz=10, swordAimEl=50))
    OVER = merged(DRIVE, A(pitch=12, spineFlex=31, RightArmEl=50, RightElbow=11, swordAimEl=42, capeLift=100))
    HOLD = merged(DRIVE, A(capeLift=110, **both(thighEl=56, knee=82)))
    clips['Jump_Plunge'] = dict(frames=21, lag=STRIKE_LAG, keys=[
        (0, AIR),
        (7, WIND),
        (11, DRIVE),
        (13, OVER),
        (16, DRIVE),
        (21, HOLD),
    ])
    # 6. Jump_Plunge_Land 0.3 s: contact, the body keeps sinking (hips first, the sword arm and the
    #    blade a little later), settle, recovery led by the hips and shoulder, to idle.
    SLAM = merged(dict(legMode=1, rootZ=-.075, pitch=15, spineFlex=15, headFlex=4, capeLift=60,
                       LeftFootX=.02, RightFootX=-.02, LeftHeelLift=10, RightHeelLift=12),
                  A(RightArmAz=30, RightArmEl=50, RightElbow=15, RightArmTwist=-20, LeftArmAz=110, LeftArmEl=48, LeftElbow=35,
                    swordAimW=1, swordAimAz=10, swordAimEl=55))
    DEEP = merged(SLAM, A(rootZ=-.1, pitch=19, spineFlex=21, headFlex=8, capeLift=30, LeftHeelLift=14, RightHeelLift=14,
                          RightArmEl=44, swordAimEl=52))
    clips['Jump_Plunge_Land'] = dict(frames=18, lag=lags(spine=1, head=1.5, shoulderR=1, elbowR=1.5, wristR=2, armL=1.5, cape=3), keys=[
        (0, SLAM),
        (3, DEEP),
        (5, merged(DEEP, A(RightArmEl=42, swordAimEl=48, capeLift=18))),
        (7, merged(DEEP, A(rootZ=-.097, capeLift=10))),
        (11, merged(dict(legMode=1, rootZ=-.035, pitch=5, spineFlex=5, headFlex=0, capeLift=2, LeftHeelLift=7, RightHeelLift=7),
                    A(swordAimW=0, RightArmAz=idle['RightArmAz'] + 10, RightArmEl=idle['RightArmEl'] + 5))),
        (15, dict(legMode=1)),
        (18, dict(legMode=1)),
    ])
    return clips

def frames_for(rig, clip):
    keys = clip['keys']; n = clip['frames']; extra = clip.get('extra', {})
    out = []
    for f in range(n + 1):
        if clip.get('loop'):
            c = J.controls_at(keys, f, loop=n, lag=clip.get('lag'))
        else:
            c = J.controls_at(keys, f, lag=clip.get('lag'))
        c.update(extra)
        if clip.get('fn'): c.update(clip['fn'](f))
        out.append(c)
    return out

def make(rig, names=None):
    acts = {}
    for name, clip in clip_keys(rig).items():
        if names and name not in names: continue
        poses_ = [J.build(rig, c) for c in frames_for(rig, clip)]
        acts[name] = J.bake(rig, name, poses_)
    return acts
