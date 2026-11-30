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
    # r14 (2026-11-30, user: both feet held up looks wrong from the side): one knee up. The lead (left)
    # knee drives up (hip 80, knee 97), the trailing leg that pushed last hangs nearly straight
    # (toe slightly down) with its toe on the clip's ground line, so the game's
    # height is the clearance of that toe; the sword arm comes forward against the raised left knee
    # and the shield arm swings back and out. The somersault and the plunge keep AIR (unchanged).
    AIR1 = A(rootZ=.009, yaw=10, pitch=4, spineFlex=8, spineTwist=6, headFlex=-6, capeLift=25,
             LeftThighEl=80, LeftThighAz=28, LeftOut=0, LeftKnee=97, LeftAnkle=22,
             RightLegIK=1, RightHeelLift=14, RightKneePole=12,
             RightArmAz=30, RightArmEl=58, RightElbow=50, LeftArmAz=122, LeftArmEl=45, LeftElbow=30)
    S = sys.modules['jump_stagger']
    soles = S.Soles(rig)
    AIR1, _, _, _ = S.plant(rig, soles, AIR1, 'Right', soles.idle['Right'])
    return dict(AIR=AIR, AIR1=AIR1)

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
    idle = rig.idle; A = lambda **kw: absolute(idle, **kw)
    p = poses(rig); AIR, AIR1 = p['AIR'], p['AIR1']
    clips = {}
    # 1. Jump_Start: see start_clip() (staggered take-off, built against the game's lift curve).
    # 2. Jump_Air 0.5 s loop (r14): one knee up (AIR1), a slow breath; the hanging leg only rises
    #    from frame 0 (its toe never drops below the ground line the landing reads).
    clips['Jump_Air'] = dict(frames=30, loop=True, lag=lags(armL=2, shoulderR=2, elbowR=3, cape=5), keys=[
        (0, AIR1),
        (15, merged(AIR1, dict(LeftKneeD=AIR1['LeftKneeD'] + 4, LeftThighElD=AIR1['LeftThighElD'] + 3,
                               LeftArmElD=AIR1['LeftArmElD'] + 5, RightArmElD=AIR1['RightArmElD'] + 5, spineFlex=10, capeLift=29))),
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

def start_clip(rig, air0):
    """Jump_Start (2026-11-30 r14, user: the feet leave one after the other). 14 frames from the press:
    f0-3.6 crouch (hips sink 3 cm, both boots planted; the left boot settles from its idle hover),
    f3.6 the game's lift starts and the lead (left) boot peels off heel first while its knee drives up,
    f3.6-7 the trailing (right) leg pushes: knee extends, heel rises, the boot rolls onto its toe and
    its sole follows the lift down so it stays on the real ground, f7 toe-off, f7-14 the trailing
    knee folds and both legs, arms and cape arrive on Jump_Air frame 0 (air0, exact)."""
    S = sys.modules['jump_stagger']; idle = rig.idle; A = lambda **kw: absolute(idle, **kw)
    soles = S.Soles(rig); rig.toe_pivot = S.measure_pivot(rig, soles)
    N, T0, TO, DIP = S.FRAMES, S.TAKEOFF, S.TOEOFF_FRAME, S.DIP
    LEAD, TRAIL = S.LEAD, S.TRAIL
    ground = soles.idle[TRAIL]                      # the standing boot's clearance (3 mm)
    AIRP = poses(rig)['AIR1']
    UP = ['rootZ', 'pitch', 'yaw', 'roll', 'spineFlex', 'spineSide', 'spineTwist', 'headFlex', 'capeLift'] + \
         [sd + k for sd in ('Left', 'Right') for k in ('ArmAzD', 'ArmElD', 'ElbowD')]
    def full(d):
        out = {k: 0.0 for k in UP}; out.update(d); return out
    body = [
        (0, full({})),
        (T0, full(merged(dict(rootZ=-DIP, pitch=8, spineFlex=10, headFlex=-3),
                         A(LeftArmEl=idle['LeftArmEl'] + 3, RightArmEl=idle['RightArmEl'] - 6)))),
        (5.5, full(dict(rootZ=-DIP, pitch=3, spineFlex=2, headFlex=-6, yaw=5, roll=3, spineSide=3, capeLift=30,
                        LeftArmElD=20, RightArmElD=18))),
        (TO, full(merged(dict(rootZ=-DIP, pitch=-1, spineFlex=-5, headFlex=-8, yaw=9, roll=4, spineSide=4, capeLift=60),
                         A(LeftArmAz=95, LeftArmEl=58, LeftElbow=30, RightArmAz=45, RightArmEl=70, RightElbow=45), spineTwist=4))),
        (11, full(merged({k: AIRP.get(k, 0.0) for k in UP}, dict(rootZ=-.004, roll=1, spineSide=1)))),
        (N, full({k: AIRP.get(k, 0.0) for k in UP})),
    ]
    # planted weights: the lead peels off right after the lift starts, the trailing at toe-off
    lead_ik = [(0, 1), (T0, 1), (4.6, .55), (6, .15), (7.5, 0), (N, 0)]
    heel_lead = [(0, 0), (3, 0), (T0, 10), (5, 35), (7, 45), (N, 45)]
    def track(keys, f):
        return J.monotone([k[0] for k in keys], [k[1] for k in keys], f)
    # free-leg (FK) keys; their first key is the planted pose measured at that moment, so the
    # blend from planted to free starts where the leg is
    def planted(f, extra):
        c = J.controls_at(body, f, lag=SOFT_LAG); c.update(extra)
        c['LeftKneePole'] = track([(0,0), (3,-5), (5,-5), (TO,0)], f)
        c.update({'LeftLegIK': 1.0, 'RightLegIK': 1.0}); return c
    def fk_of(P, side):
        m = J.measure(rig, P); R = sys.modules['jump_rom']; R.prepare(rig, J)
        ankle = R.rom(J, rig, P)['ankle' + side[0]]; idle_ankle = R.rom(J, rig, rig.base)['ankle' + side[0]]
        return dict(ThighAz=m[side + 'ThighAz'], ThighEl=m[side + 'ThighEl'], Knee=m[side + 'Knee'], Out=m[side + 'Out'],
                    Ankle=idle_ankle - ankle)
    # The right toe stays fixed in the world during the push. Offset the pelvis
    # against the accelerating gameplay lift to extend the knee evenly.
    trail = {}
    push_hips = {}
    k_take = None
    for f in range(0, TO + 1):
        c = planted(f, {LEAD + 'HeelLift': track(heel_lead, f)})
        z = ground - S.lift_frame(f) / S.SCALE
        c0, P0, res0, _ = S.plant(rig, soles, dict(c, **{TRAIL + 'HeelLift': 0.0}), TRAIL, z)
        if f <= 2:
            trail[f] = (c0[TRAIL + 'FootZ'], 0.0, 0.0, res0); continue
        if k_take is None:
            ct = planted(T0, {}); _, Pt, _, _ = S.plant(rig, soles, ct, TRAIL, ground)
            k_take = J.hinge_value(rig, Pt, TRAIL, 'Knee')
        # Start rolling onto the ball before the fast end of the lift. Solving for a
        # knee angle here concentrated nearly all of the heel rotation in the last frame.
        heel = track([(2,0), (4,10), (5,23), (6,37), (TO,50)],f)
        roll = track([(2,0), (5,0), (TO,3)],f)
        c[TRAIL + 'HeelLift'] = heel
        c[TRAIL + 'ToeRoll'] = roll
        if f > T0:
            desired = k_take + (S.KNEE_TOEOFF - k_take) * S.smooth((f - T0) / (TO - T0))
            low, high = c['rootZ'] - .03, c['rootZ'] + .05
            for _ in range(12):
                c['rootZ'] = (low + high) / 2
                _, P, _, _ = S.plant(rig, soles, c, TRAIL, z)
                if J.hinge_value(rig, P, TRAIL, 'Knee') > desired:
                    low = c['rootZ']
                else:
                    high = c['rootZ']
            push_hips[f] = c['rootZ']
        cc, P, res, _ = S.plant(rig, soles, c, TRAIL, z)
        trail[f] = (cc[TRAIL + 'FootZ'], cc[TRAIL + 'HeelLift'], cc[TRAIL + 'ToeRoll'], res)
    # the lead boot: planted on the ground (it settles from its idle hover during the crouch)
    lead = {}
    for f in range(0, N + 1):
        c = planted(f, {LEAD + 'HeelLift': track(heel_lead, f)})
        hover = soles.idle[LEAD] + (ground - soles.idle[LEAD]) * S.smooth(f / 3.0)
        cc, P, res, ok = S.plant(rig, soles, c, LEAD, hover)
        lead[f] = (cc[LEAD + 'FootZ'], res)
    # free-leg keys
    ct = planted(T0, {LEAD + 'HeelLift': track(heel_lead, T0)}); ct[LEAD + 'FootZ'] = lead[3][0]
    lead0 = fk_of(J.build(rig, ct), LEAD)
    def fkkeys(side, first, mids):
        out = []
        for f, d in [first] + mids:
            out.append((f, A(**{side + 'ThighAz': d['ThighAz'], side + 'ThighEl': d['ThighEl'], side + 'Knee': d['Knee'],
                               side + 'Out': d['Out']}, ) | {side + 'Ankle': d['Ankle']}))
        return out
    AIR1 = poses(rig)['AIR1']
    def air_leg(side):
        return dict(ThighAz=idle[side + 'ThighAz'] + AIR1[side + 'ThighAzD'], ThighEl=idle[side + 'ThighEl'] + AIR1[side + 'ThighElD'],
                    Knee=idle[side + 'Knee'] + AIR1[side + 'KneeD'], Out=idle[side + 'Out'] + AIR1[side + 'ThighOut'], Ankle=AIR1[side + 'Ankle'])
    fk = fkkeys(LEAD, (T0, lead0), [
        (5, dict(ThighAz=40, ThighEl=45, Knee=70, Out=22, Ankle=12)),
        (7.5, dict(ThighAz=22, ThighEl=64, Knee=87, Out=14, Ankle=18)),
        (11, dict(ThighAz=25, ThighEl=77, Knee=94, Out=4, Ankle=21)), (N, air_leg(LEAD))])
    fk.insert(0, (0, fk[0][1]))
    def frame(f):
        c = J.controls_at(body, f, lag=SOFT_LAG)
        c.update(J.controls_at(fk, f))
        c[LEAD + 'LegIK'] = track(lead_ik, f)
        c['LeftKneePole'] = track([(0,0), (3,-5), (5,-5), (TO,0)], f)
        c[LEAD + 'HeelLift'] = track(heel_lead, f); c[LEAD + 'FootZ'] = lead[min(f, N)][0]
        c['rootZ'] = push_hips.get(f, c['rootZ'])
        c[TRAIL + 'LegIK'] = 1
        # Keep the trailing knee and foot on a single continuous chain after
        # toe-off. The body rises; the ankle releases gently from its push.
        release = S.smooth((f - TO) / (N - TO))
        c['RightKneePole'] = air0['RightKneePole'] * release
        for k, start, end in zip(('FootZ', 'HeelLift', 'ToeRoll'), trail[min(f, TO)][:3],
                                 (air0['RightFootZ'], air0['RightHeelLift'], 0)):
            c[TRAIL + k] = start + (end - start) * release
        # the cape starts its air ripple; the last frames ease onto Jump_Air frame 0 exactly
        c['capeWave'] = 5.0 * S.smooth((f - 9) / (N - 9)); c['capePhase'] = 2 * math.pi * (f - N) / 30
        w = S.smooth((f - 11) / (N - 11))
        if w > 0:
            for k in set(c) | set(air0):
                a = c.get(k, J.DEFAULTS.get(k, 0.0)); b = air0.get(k, J.DEFAULTS.get(k, 0.0))
                c[k] = b if w >= 1 else a + (b - a) * w
        return c
    report = dict(trail={f: [round(x, 5) for x in v] for f, v in trail.items()}, lead={f: [round(x, 5) for x in v] for f, v in lead.items()},
                  kneeTakeoff=k_take, lead0=lead0)
    return dict(frames=N, frame_fn=frame, report=report)

def land_clip(rig, air0):
    """Jump_Land r14: the hanging (right) leg lands first, on its toe, and absorbs (heel down, knee
    bends, hips sink); the raised (left) knee comes down and its boot touches about 4 frames later,
    toe first; both legs absorb, then recover to Idle_02 frame 0 (the left boot back to its idle
    hover). 15 frames; the game shows it for its 0.16 s contact unless an input ends it earlier."""
    S = sys.modules['jump_stagger']; idle = rig.idle; A = lambda **kw: absolute(idle, **kw)
    soles = S.Soles(rig); rig.toe_pivot = S.measure_pivot(rig, soles)
    N = 15; LEAD, TRAIL = S.LEAD, S.TRAIL; ground = soles.idle[TRAIL]
    AIR1 = poses(rig)['AIR1']
    UP = ['rootZ', 'pitch', 'yaw', 'roll', 'spineFlex', 'spineSide', 'spineTwist', 'headFlex', 'capeLift'] + \
         [sd + k for sd in ('Left', 'Right') for k in ('ArmAzD', 'ArmElD', 'ElbowD')]
    def full(d):
        out = {k: 0.0 for k in UP}; out.update(d); return out
    body = [
        (0, full({k: AIR1.get(k, 0.0) for k in UP})),
        (4, full(merged(dict(rootZ=-.045, pitch=10, spineFlex=13, headFlex=-9, yaw=5, spineTwist=2, capeLift=12),
                        A(RightArmAz=55, RightArmEl=45, RightElbow=55, LeftArmAz=100, LeftArmEl=38, LeftElbow=32)))),
        (8, full(dict(rootZ=-.02, pitch=3, spineFlex=4, headFlex=-3, yaw=2, capeLift=2, LeftArmElD=4, RightArmElD=4))),
        (12, full({})), (N, full({})),
    ]
    def track(keys, f): return J.monotone([k[0] for k in keys], [k[1] for k in keys], f)
    lead_ik = [(0, 0), (1, 0), (3, 1), (N, 1)]
    left_pole = [(0,0), (4,0), (8,12), (11,12), (N,0)]
    right_pole = [(0,air0['RightKneePole']), (4,0), (8,-5), (11,-5), (N,0)]
    def air_leg(side):
        return {side + 'ThighAzD': AIR1[side + 'ThighAzD'], side + 'ThighElD': AIR1[side + 'ThighElD'],
                side + 'KneeD': AIR1[side + 'KneeD'], side + 'ThighOut': AIR1[side + 'ThighOut'], side + 'Ankle': AIR1[side + 'Ankle']}
    lead_fk = [(0, air_leg(LEAD)),
                 (2.5, merged(A(LeftThighAz=22, LeftThighEl=55, LeftKnee=70, LeftOut=20), LeftAnkle=12)),
                 (4.5, merged(A(LeftThighAz=idle['LeftThighAz'], LeftThighEl=idle['LeftThighEl'] + 12, LeftKnee=40, LeftOut=idle['LeftOut']), LeftAnkle=0)),
                 (N, merged(A(LeftThighAz=idle['LeftThighAz'], LeftThighEl=idle['LeftThighEl'] + 12, LeftKnee=40, LeftOut=idle['LeftOut']), LeftAnkle=0))]
    # the hanging boot as it arrives (Jump_Air frame 0), matched by the planted leg
    heel0 = air0[TRAIL + 'HeelLift']
    heel_lead = [(0, 15), (3, 15), (7, 0), (N, 0)]
    trail, lead = {}, {}
    for f in range(N + 1):
        c = J.controls_at(body, f, lag=SOFT_LAG); c.update({'LeftLegIK': 1.0, 'RightLegIK': 1.0})
        c['LeftKneePole'] = track(left_pole, f)
        c['RightKneePole'] = track(right_pole, f)
        # The right foot lands at its eventual idle footprint and never skids.
        ct = dict(c, **{TRAIL + 'HeelLift': heel0 * (1 - smooth01(f / 8.0))})
        ct, P, res, ok = S.plant(rig, soles, ct, TRAIL, ground)
        trail[f] = (ct[TRAIL + 'FootZ'], ct[TRAIL + 'HeelLift'], res)
        cl = dict(c, **{LEAD + 'HeelLift': track(heel_lead, f)})
        # Leave clearance while transferring the raised boot from its FK arc into
        # the planted chain, then touch down after the right foot has taken the weight.
        hover = ground + track([(0,.13),(1,.12),(2,.075),(3,.024),(4,0),(10,0),(14,soles.idle[LEAD]-ground)], f)
        cl, P, res, ok = S.plant(rig, soles, cl, LEAD, hover)
        lead[f] = (cl[LEAD + 'FootZ'], cl[LEAD + 'HeelLift'], res)
    def frame(f):
        c = J.controls_at(body, f, lag=SOFT_LAG)
        c.update(J.controls_at(lead_fk, f))
        c['LeftLegIK'] = track(lead_ik, f)
        c['RightLegIK'] = 1
        c['LeftKneePole'] = track(left_pole, f)
        c['RightKneePole'] = track(right_pole, f)
        c[TRAIL + 'FootZ'], c[TRAIL + 'HeelLift'] = trail[f][:2]
        c[LEAD + 'FootZ'], c[LEAD + 'HeelLift'] = lead[f][:2]
        # the first frames ease out of Jump_Air frame 0 (air0, the cape's ripple included)
        w = 1 - smooth01(f / 3.0)
        if w > 0:
            for k in set(c) | set(air0):
                if k.endswith('LegIK') or k.endswith('FootX') or k.endswith('FootY') or k.endswith('FootZ') or k.endswith('HeelLift') or k.endswith('KneePole'): continue
                a = c.get(k, J.DEFAULTS.get(k, 0.0)); b = air0.get(k, J.DEFAULTS.get(k, 0.0))
                c[k] = a + (b - a) * w
        # The cloth lags the landing, then settles once the recovering calf is
        # upright. The brief lift also keeps the hem behind the shin.
        c['capeLift'] += track([(0,0), (5,3), (8,21), (10,35), (12,40), (13,32), (14,15), (N,0)], f)
        if f == N: return {'legMode': 1}   # Idle_02 frame 0 exactly
        return c
    report = dict(heel0=heel0, trail={f: [round(x, 5) for x in v] for f, v in trail.items()},
                  lead={f: [round(x, 5) for x in v] for f, v in lead.items()})
    return dict(frames=N, frame_fn=frame, report=report)

def smooth01(x):
    x = 0.0 if x < 0 else 1.0 if x > 1 else x
    return x * x * (3 - 2 * x)

def frames_for(rig, clip):
    if clip.get('frame_fn'):
        return [clip['frame_fn'](f) for f in range(clip['frames'] + 1)]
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
    clips = clip_keys(rig)
    air0 = frames_for(rig, clips['Jump_Air'])[0]
    clips['Jump_Start'] = start_clip(rig, air0)
    clips['Jump_Land'] = land_clip(rig, air0)
    for name, clip in clips.items():
        if names and name not in names: continue
        poses_ = [J.build(rig, c) for c in frames_for(rig, clip)]
        acts[name] = J.bake(rig, name, poses_)
    return acts
