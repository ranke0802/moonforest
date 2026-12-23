"""The story wagon of both chapters (user 2026-12-23: the inside of the wagon and its joints looked crude, and it is the game's first picture).

python3 build.py OUT.glb TEXTURE.png    (then pack.mjs OUT.glb covered-wagon-v3.glb)

Four meshes with one material: the body, the shafts (hinged by wagon-model.js), and the two pairs of wheels, each with its axle
at its own origin. Every plank, post, bow, iron and sack is a closed part of its own; the light on them is worked out here
(how much of the sky and how much of the neighbours each corner sees) and kept as vertex colour: painted models have no
light of their own in the game. Frame while building: x left, y up, z ahead; written with the front at -x, as the old model.
"""
import sys, json, struct, os, subprocess, ctypes
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shapes import Kit, Mesh, Wrap, unit, SIZE
from atlas import A

# ---- the measures the story keeps (story.js BED, wagon-model.js WAGON_SEAT, WAGON_SHAFTS) ----
FLOOR, FOOT, BENCH, WALL = 1.01, .92, 1.36, 1.12           # tops of the bed, the footboard and the bench; the front wall's face
FRONT, REAR = (.51, .57), (-1.87, .65)                      # the axles: how far ahead, the wheels' radius
TRACK = 1.14
RAYS = int(os.environ.get('WAGON_RAYS', 128))              # the light's fineness
BOWS = [1.055, .355, -.345, -1.045, -1.745, -2.445]
SPAN, RISE, SPRING = .785, 1.185, 1.78                      # the bows: half their width, their height, where they begin to bend

def bow(t, grow=0.): th = np.pi * t; return np.array([(SPAN + grow) * np.cos(th), SPRING + (RISE + grow) * np.sin(th)])

def timber(k):
    a = k.a; B = a['beams']
    k.name = 'floor'
    for i in range(6): x = -.6575 + i * .263; k.board([x, FLOOR - .0175, 1.075 + k.rnd(.004)], [x, FLOOR - .0175, -2.455 + k.rnd(.006)], .2622, .035, [1, 0, 0], a['planks'][(i * 5 + 1) % 6], 0.006, (0, .5, 1), False, rough=.0015, tint=k.shade(.09) * [.93, .92, .92])
    k.name = 'frame'
    for s in (1, -1): k.board([s * .83, .932, 1.135], [s * .83, .932, -2.53], .088, .078, [0, 1, 0], B[0 if s > 0 else 2], .011, (0, .5, 1), both=False, dark=(.96, .96))
    k.board([-.79, .932, 1.083], [.79, .932, 1.083], .096, .060, [0, 1, 0], B[2], 0, both=False)
    for i, z in enumerate((.93, .1, -.72, -1.5)): k.board([-.79, .93, z], [.79, .93, z], .07, .07, [0, 1, 0], B[i % 3], 0, both=False)
    k.board([-.93, .932, -2.485], [.93, .932, -2.485], .078, .08, [0, 1, 0], B[1], .011, both=False, dark=(.96, .96))
    # Posts at the corners, the planks let into them, the rails' tenons coming through.
    k.name = 'post'
    for s in (1, -1):
        for z in (1.07, -2.47):
            k.board([s * .853, .80, z], [s * .853, 1.768, z], .098, .098, [0, 0, 1], B[1 if z > 0 else 0], .014, dark=(.85, 1))
            for y in (1.115, 1.655): k.board([s * .853, y - .022, z], [s * .853, y + .022, z], .110, .110, [0, 0, 1], a['iron'], .0, both=False, tint=k.shade(.04), end=a['irontile'], name='iron')
            for y in (1.115, 1.655):
                k.nail([s * .908, y, z + .028], [s, 0, 0], .010, .007); k.nail([s * .908, y, z - .028], [s, 0, 0], .010, .007)
                e = 1 if z > 0 else -1
                if e < 0: k.nail([s * .853, y, z + e * .055], [0, 0, e], .010, .007)
            e = 1 if z > 0 else -1
            k.board([s * .89, 1.355, z], [s * .916, 1.355, z], .050, .042, [0, 1, 0], B[1], 0, both=False, name='tenon')
    k.name = 'side'
    for s in (1, -1):
        y0 = .984
        for i, h in enumerate((.200, .195, .191, .198)):
            z0, z1 = 1.045, -2.445; k.board([s * .838, y0 + h / 2, z0], [s * .838, y0 + h / 2, z1], h - .003, .034, [0, 1, 0], a['planks'][(i * 2 + (s < 0) * 3 + i // 3) % 6], .0075, (0, .03, .5, .97, 1), s > 0, rough=.0014, dark=(.80, .80)); y0 += h
        k.name = 'rail'; k.board([s * .853, 1.790, 1.145], [s * .853, 1.790, -2.545], .108, .044, [s, 0, 0], B[2 if s > 0 else 0], .010, (0, .33, .67, 1), dark=(.98, .98)); k.name = 'side'
        for z in BOWS[1:5]:
            k.board([s * .8765, .878, z], [s * .8765, 1.767, z], .072, .038, [0, 0, 1], B[1], .009, both=False, name='stake', dark=(.88, 1), face=s)
            for y in (.932, 1.655): k.bolt([s * .8955, y, z], [s, 0, 0], .019, .012)
            for y in (1.13, 1.32, 1.51): k.nail([s * .8955, y + k.rnd(.004), z + k.rnd(.004)], [s, 0, 0], .0105, .007)
        for z in (.98, -2.38):
            for y in (1.085, 1.28, 1.475, 1.67): k.nail([s * .855, y + k.rnd(.006), z + k.rnd(.004)], [s, 0, 0], .0095, .006)
    k.name = 'front'; y0 = .984
    for i, h in enumerate((.200, .195, .191, .198)): k.board([-.81, y0 + h / 2, WALL - .017], [.81, y0 + h / 2, WALL - .017], h - .003, .034, [0, 1, 0], a['planks'][(i * 2 + 1) % 6], .0075, (0, .05, .5, .95, 1), False, rough=.0014, dark=(.82, .82), face=1); y0 += h
    k.board([-.80, 1.790, 1.0655], [.80, 1.790, 1.0655], .104, .044, [0, 0, 1], B[1], .010, (0, .5, 1), both=False)
    for x in (-.70, .70):
        for y in (1.085, 1.28, 1.475, 1.67): k.nail([x + k.rnd(.004), y + k.rnd(.006), WALL], [0, 0, 1], .0095, .006)
    for x in (-.42, .42): k.board([x, 1.012, 1.074], [x, 1.767, 1.074], .07, .022, [1, 0, 0], B[0], 0, both=False, name='rib')

def tailgate(k):
    a = k.a; z = -2.487; k.name = 'tailgate'; y0 = 1.0
    for i, h in enumerate((.205, .200, .205)): k.board([-.795, y0 + h / 2, z], [.795, y0 + h / 2, z], h - .003, .034, [0, 1, 0], a['planks'][(i * 2 + 4) % 6], .0075, (0, .05, .5, .95, 1), False, rough=.0014, dark=(.82, .82), face=-1); y0 += h
    for x in (-.47, .47):
        k.board([x, 1.015, z - .029], [x, 1.60, z - .029], .075, .024, [1, 0, 0], a['beams'][0], .007, (0, 1), False, face=-1)
        k.iron([x, .955, z - .0435], [x, 1.40, z - .0435], .036, [1, 0, 0], .006, taper=.72)
        for y in (1.05, 1.16, 1.30): k.nail([x, y, z - .0465], [0, 0, -1], .010, .007)
        k.board([x - .048, .965, z - .043], [x + .048, .965, z - .043], .028, .028, [0, 1, 0], a['iron'], .008, name='iron', end=a['irontile'])
    k.board([-.80, 1.625, z], [.80, 1.625, z], .06, .04, [0, 0, 1], a['beams'][2], .008, (0, .5, 1), False, name='tailgate')
    # The chains it hangs by, from its upper corners to the posts.
    k.name = 'chain'
    for s in (1, -1):
        p0, p1 = np.array([s * .66, 1.595, z - .036]), np.array([s * .853, 1.735, -2.538]); n = 8
        pts = [p0 + (p1 - p0) * i / n + np.array([0, -.060, -.012]) * 4 * (i / n) * (1 - i / n) for i in range(n + 1)]
        for i in range(n):
            d = unit(pts[i + 1] - pts[i]); side = unit(np.cross(d, [0, 0, 1])); out = np.cross(d, side); w, t = (side, out) if i % 2 else (unit(side + out * 1.1), unit(out - side * 1.1)); A0, B0 = pts[i] - d * .007, pts[i + 1] + d * .007; P, U, F = [], [], []
            for e in (1, -1):
                for q, x in ((A0, 0), (B0, 1)):
                    for y in (1, -1): P.append(q + w * y * .0115 + t * e * .0045); U.append(a['link'].uv(x, .5 - .5 * y))
            F = [(0, 1, 2), (1, 3, 2), (4, 6, 5), (5, 6, 7), (0, 2, 4), (2, 6, 4), (1, 5, 3), (3, 5, 7), (0, 4, 1), (1, 4, 5), (2, 3, 6), (3, 7, 6)]; k.m.add(P, U, F, (1.1, 1.1, 1.1), False, 'chain')
        for p in (p0, p1): k.bolt(p + np.array([0, 0, .012 if p is p0 else .008]), [0, 0, -1], .018, .014)

def seat(k):
    a = k.a; B = a['beams']; k.name = 'bench'   # no wider than her skirt hangs over: its corner came through at .80
    k.board([-.70, BENCH - .0175, 1.246], [.70, BENCH - .0175, 1.246], .212, .035, [0, 0, 1], a['planks'][2], .008, (0, .5, 1), True, rough=.0012, dark=(.95, .95))
    k.board([-.70, BENCH - .0175, 1.475], [.70, BENCH - .0175, 1.475], .236, .035, [0, 0, 1], a['planks'][4], .008, (0, .5, 1), True, rough=.0012, dark=(.95, .95))
    k.board([-.66, 1.287, 1.556], [.66, 1.287, 1.556], .074, .030, [0, 1, 0], B[2], .007, both=False)
    for s in (1, -1):
        k.board([s * .62, .92, 1.225], [s * .62, 1.325, 1.225], .19, .036, [0, 0, 1], a['planks'][1], 0, both=False, name='bench', dark=(.75, .85))
        k.board([s * .62, .92, 1.41], [s * .62, 1.325, 1.45], .17, .036, [0, 0, 1], a['planks'][3], 0, both=False, name='bench', dark=(.75, .85))
        for z in (1.225, 1.42): k.nail([s * .62, BENCH, z], [0, 1, 0], .010, .005)
        for z in (1.17, 1.55): k.nail([s * .50, BENCH, z], [0, 1, 0], .008, .004)
    # The footboard on its two bearers, with a low kerb for the heels to brace against.
    k.name = 'footboard'
    for i, (z, w) in enumerate(((1.268, .272), (1.543, .268), (1.812, .260))): k.board([-.80, FOOT - .0175, z], [.80, FOOT - .0175, z], w - .006, .035, [0, 0, 1], a['planks'][(i * 2 + 5) % 6], .008, (0, .5, 1), False, rough=.0015, dark=(.93, .93), face=1)
    k.board([-.80, .935, 1.955], [.80, .935, 1.955], .105, .034, [0, .94, .34], B[0], .008, (0, .5, 1), True, dark=(.95, .95))
    for s in (1, -1):
        k.board([s * .665, .850, 1.02], [s * .665, .850, 1.93], .070, .058, [0, 1, 0], B[1], .009, both=False, name='frame')
        for z in (1.268, 1.543, 1.812): k.nail([s * .665, FOOT, z], [0, 1, 0], .010, .005)
        # The step: two irons and a tread.
        for z in (1.50, 1.74): k.iron([s * .79, .90, z], [s * .845, .545, z], .026, [0, 0, 1], .009, name='step')
        k.board([s * .845, .535, 1.455], [s * .845, .535, 1.785], .115, .026, [s, 0, 0], a['planks'][0], 0, both=False, name='step')
        # The irons the shafts hang in.
        k.iron([s * .700, .885, 1.17], [s * .700, .700, 1.17], .055, [0, 0, 1], .010, name='iron')
        k.bolt([s * .705, .757, 1.17], [s, 0, 0], .022, .018)

def gear(k):
    """What carries the bed: axle beds, bolsters, the turning plate, the reach pole."""
    a = k.a; B = a['beams']; k.name = 'gear'
    for (z, r), top in ((FRONT, .70), (REAR, .888)):
        k.board([-.985, r, z], [.985, r, z], .11, .105, [0, 1, 0], B[0], .014, both=False)
        if z > 0: k.board([-.80, .835, z], [.80, .835, z], .10, .13, [0, 1, 0], B[2], 0, both=False)
        else: k.board([-.80, .796, z], [.80, .796, z], .18, .10, [0, 1, 0], B[2], 0, both=False)
        for s in (1, -1): k.iron([s * .62, r - .06, z], [s * .62, .885, z], .135 if z > 0 else .125, [0, 0, 1], .045, name='iron')
    z, r = FRONT; k.lathe([0, .625, z], [0, 1, 0], [1, 0, 0], [(0, 0, a['irontile'], 0, 1), (0, .24, a['iron'], 1, .6), (.045, .30, a['iron'], .6, .1), (.115, .30, a['irontile'], 1, 0), (.115, 0, a['irontile'], 0, 0)], 12)
    k.board([0, .60, .47], [0, .655, REAR[0]], .085, .075, [0, 1, 0], B[1], 0, both=False)
    for s in (1, -1): k.board([s * .52, .655, REAR[0] + .05], [s * .05, .625, -.75], .06, .05, [0, 1, 0], B[2], 0, both=False)

def wheel_pair(k, radius, spokes):
    """Both wheels of an axle round (0, 0): felloes with their joints, spokes, a turned hub, the tyre."""
    a = k.a; B = a['beams']; I = a['iron']; R = radius; segs = spokes * 2
    hub = [(-.160, 0, a['irontile'], 0, 1, .8), (-.160, .078, B[0], .05, .95, .85), (.0, .104, B[0], .95, .1, 1.02), (.075, .086, I, .05, .95, 1.05), (.112, .074, I, .95, .2, 1.), (.150, .036, a['irontile'], 1, 0, 1.1), (.152, 0, a['irontile'], 0, 0)]
    for s in (1, -1):
        c = [s * TRACK, 0, 0]; k.name = 'hub'; k.lathe(c, [s, 0, 0], [0, 1, 0], hub, 8)
        # The wooden ring and its tyre: five or six felloes, two spokes to each, a dark joint between them.
        k.name = 'rim'; tint = k.shade(.04); d, w = .029, .036; P, U, F, C = [], [], [], []; per = 4
        prof = [(-d, R - .088, B[2], .95, .70, .88), (d, R - .088, B[2], .07, .93, 1.), (w, R - .015, I, .08, .30, 1.12), (w, R, I, .15, .85, 1.), (-w, R, I, .30, .08, 1.05), (-w, R - .015, B[2], .93, .07, .97)]
        for j in range(segs // per):
            off, tone = k.r.uniform(), 1 + k.rnd(.08)
            for q in range(6):
                x0, r0, pic, v0, v1, lit = prof[q]; x1, r1 = prof[(q + 1) % 6][:2]; base = len(P); wood = pic is not I
                for i in range(per + 1):
                    an = 2 * np.pi * (((j * per + i) % segs) + .5) / segs; e = np.array([0, np.cos(an), np.sin(an)]); sh = lit * ((tone * (.74 if i in (0, per) else 1.)) if wood else 1.)
                    for x, r, v in ((x0, r0, v0), (x1, r1, v1)): P.append(np.array(c) + np.array([s * x, 0, 0]) + e * r); U.append(pic.uv(2 * np.pi * R * i / segs, v, off)); C.append(np.array(tint if wood else (1, 1, 1)) * sh)
                for i in range(per): x = base + i * 2; F += [(x, x + 1, x + 2), (x + 1, x + 3, x + 2)]
        k.m.add(P, U, F, (1, 1, 1), True, 'rim', False, np.array(C))
        k.name = 'spoke'
        for i in range(spokes):
            an = 2 * np.pi * (i * 2 + 1.5) / segs; e = np.array([0, np.cos(an), np.sin(an)]); r0, r1 = .080, R - .080; q = lambda r: np.array(c) + e * r + np.array([s * .012 * (1 - (r - r0) / (r1 - r0)), 0, 0])
            t = np.array([0, -np.sin(an), np.cos(an)]); k.board(q(r0), q(r1), .056, .040, t, B[(i + (s > 0)) % 3], 0, both=False, taper=.74, tint=k.shade(.06) * 1.02, dark=(.74, .92))
    k.name = 'axle'; k.lathe([-1.0, 0, 0], [1, 0, 0], [0, 1, 0], [(0, 0, a['irontile'], 0, 1), (0, .045, a['iron'], .1, .9), (2.0, .045, a['irontile'], 1, 0), (2.0, 0, a['irontile'], 0, 0)], 6, ink=False)

def cover(k):
    """Five bays of canvas over six bows, drawn over the rails, hemmed and tied; the ends gathered on a string."""
    a = k.a; k.name = 'bow'; ts = np.linspace(0, 1, 13)
    for i, z in enumerate(BOWS):
        line = [np.array([SPAN, FLOOR + .005])] + [bow(t) for t in ts] + [np.array([-SPAN, FLOOR + .005])]
        path = [[x, y, z] for x, y in line]; out = [[-1, 0, 0]] + [[-np.cos(np.pi * t), -np.sin(np.pi * t), 0] for t in ts] + [[1, 0, 0]]
        k.sweep(path, [0, 0, 1], [(.024, -.0105, .06), (.024, .0105, .12), (-.024, .0105, .94), (-.024, -.0105, .88)], a['beams'][i % 3], tint=k.shade(.06) * [1.05, 1.04, 1.0])
    for t in (.24, .5, .76): x, y = bow(t, -.017); o = unit([np.cos(np.pi * t), np.sin(np.pi * t), 0]); k.board([x, y, 1.09], [x, y, -2.48], .050, .012, np.cross(o, [0, 0, 1]), a['planks'][3], 0, both=False, name='lath')
    arc = np.linspace(.068, .932, 15); half = [(.936, 1.612), (.934, 1.662), (.921, 1.836)]
    def row(kind, z, sag, lip=0.):
        """One line of the cover across the wagon: (x, y, z) from hem to hem."""
        pts = []
        for i, (x, y) in enumerate(half): pts.append([x - (sag * .5 if i < 2 else sag * .25), y + (sag * 1.5 if i < 2 else 0), z])
        for t in arc: x, y = bow(t, .026 - sag); pts.append([x, y, z + lip * np.sin(np.pi * t) ** .8])
        for i, (x, y) in enumerate(half[::-1]): j = 2 - i; pts.append([-(x - (sag * .5 if j < 2 else sag * .25)), y + (sag * 1.5 if j < 2 else 0), z])
        return np.array(pts, float)
    def gather(p, z, s, sx, depth):
        """The end drawn in on its string: every other fold stands out."""
        q = p.copy(); n = len(q)
        for i in range(n):
            f = 1 if i % 2 else -1; edge = min(i, n - 1 - i); k_ = 0 if edge < 3 else min(1, (edge - 2) / 3)
            q[i, 0] = p[i, 0] * (1 - (1 - s) * k_ - (1 - sx) * (1 - k_)) + 0; q[i, 1] = 1.90 + (p[i, 1] - 1.90) * (1 - (1 - s) * k_); q[i, 2] = p[i, 2] + z + f * depth * k_
            q[i, :2] += f * depth * .5 * k_ * unit([p[i, 0], p[i, 1] - 1.9])
        return q
    rows = []   # (points, where in the bay 0..1, which bay)
    f = row('', 1.155, 0, .10); rows += [(gather(f, .030, .92, .975, .015), 0., 'f'), (f, .20, 'f')]
    for i, z in enumerate(BOWS):
        rows.append((row('', z, 0), (.42 if i == 0 else 1.) , 'f' if i == 0 else i - 1));
        if i < 5: rows.append((row('', (z + BOWS[i + 1]) / 2, .020 + k.rnd(.002)), .5, i))
    b = row('', -2.555, 0, -.09); rows += [(b, .24, 'b'), (gather(b, -.060, .88, .985, .014), .12, 'b'), (gather(b, -.050, .70, .965, .026), .0, 'b')]
    n = len(rows[0][0]); P, U, F, C = [], [], [], []; T = .011; cv, hm = a['canvas'], a['hem']
    pts = np.array([r[0] for r in rows]); m = len(rows)
    # Both faces: the inside a finger's breadth in from the outside.
    g = np.zeros_like(pts); du = np.gradient(pts, axis=1); dv = np.gradient(pts, axis=0); g = np.cross(du, dv); g /= np.linalg.norm(g, axis=2, keepdims=True)
    mid = pts - [0, 1.7, 0]; mid[:, :, 2] = 0
    if (g * mid).sum() < 0: g = -g
    inner = pts - g * T; inner[:, 0:2, 0] = pts[:, 0:2, 0] - T; inner[:, -2:, 0] = pts[:, -2:, 0] + T
    seg = np.linalg.norm(np.diff(pts[4], axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)]); s /= s[-1]
    def strip_of(i):   # the bay between line i and i+1, and where its two lines lie in the painted bay
        A_, B_ = rows[i], rows[i + 1]
        if A_[2] == 'f' or B_[2] == 'f': return 'f', A_[1], B_[1]
        if B_[2] == 'b': return 'b', .42 if A_[2] != 'b' else A_[1], B_[1]
        bay = B_[2]; v0 = 0. if A_[1] == 1. or A_[2] == 'f' else A_[1]; return bay, v0, B_[1]
    # shading of its own: folds of the gathered ends, the hollow between two bows
    def tone(i, j, inside):
        kind = rows[i][2]; t = 1.
        gathered = (i < 1) or (i >= m - 2)
        if gathered and 2 < j < n - 3: t *= (1.02 if (j % 2) != inside else .74)
        if rows[i][1] == .5: t *= .955
        return t
    for inside in (0, 1):
        grid = inner if inside else pts
        for i in range(m - 1):
            bay, v0, v1 = strip_of(i)
            if i == 2: v0 = 0.
            flip = (hash(str(bay)) % 2) if not isinstance(bay, int) else bay % 2; turn = isinstance(bay, int) and bay in (1, 2)
            for r0, r1, pic in ((0, 1, hm), (1, n - 2, cv), (n - 2, n - 1, hm)):
                base = len(P); w = r1 - r0 + 1
                for q, v in ((i, v0), (i + 1, v1)):
                    for j in range(r0, r1 + 1):
                        P.append(grid[q, j]); C.append(tone(q, j, inside) * (np.array([1.05, 1., .91]) if inside else np.ones(3)))
                        if pic is hm: z = grid[q, j][2]; U.append(hm.uv(z, .95 if j in (0, n - 1) else .05, .3))
                        else: u = 1 - s[j] if flip else s[j]; vv = 1 - v if turn else v; U.append(((3 + u * (SIZE - 6)) / SIZE, (cv.top + 3 + (cv.bottom - cv.top - 6) * vv) / SIZE))
                for j in range(w - 1): x = base + j; q_ = [(x, x + 1, x + w), (x + 1, x + w + 1, x + w)]; F += [t[::-1] for t in q_] if inside else q_
    # The turned edge all round.
    ring = [(0, j) for j in range(n)] + [(i, n - 1) for i in range(1, m)] + [(m - 1, j) for j in range(n - 2, -1, -1)] + [(i, 0) for i in range(m - 2, 0, -1)]; base = len(P); run = 0
    for q in range(len(ring) + 1):
        i, j = ring[q % len(ring)]
        if q: i0, j0 = ring[q - 1]; run += np.linalg.norm(pts[i, j] - pts[i0, j0])
        for g_, v in ((pts, .1), (inner, .9)): P.append(g_[i, j]); U.append(hm.uv(run, v, 0)); C.append(np.ones(3) * 1.02)
    for q in range(len(ring)): x = base + q * 2; F += [(x, x + 1, x + 2), (x + 1, x + 3, x + 2)]
    k.m.add(P, U, F, (1, 1, 1), True, 'cover', False, np.array(C), 'cover')
    # Ties: from an eyelet in the hem at every bow down to an iron eye on the stake.
    k.name = 'tie'
    for s_ in (1, -1):
        for i, z in enumerate(BOWS):
            z = min(max(z, -2.42), 1.02); x = .912 if i in (0, 5) else .905; e = np.array([s_ * x, 1.50, z]); top = np.array([s_ * .944, 1.640, z])
            sec = [(.0075, 0, .05), (0, .0075, .35), (-.0075, 0, .65), (0, -.0075, .95)]
            k.sweep([top + [0, .012, 0], e + [s_ * .012, .006, 0]], [0, 0, 1], sec, a['rope'], tint=(1, 1, 1), ink=False)
            for d in ((1, -1)[i % 2],): q = e + [s_ * .014, .008, 0]; k.sweep([q, q + [s_ * .012, -.070, d * .022]], [1, 0, 0], sec, a['rope'], tint=(.96, .94, .92), ink=False, scale=[1.1, .8])
            k.bolt(e - [s_ * .010, 0, 0], [s_, 0, 0], .021, .020)

def lantern(k, at, size=1., hang=.10, posts=4):
    a = k.a; c = np.array(at, float); I, G = a['iron'], a['glass']; S = size; k.name = 'lantern'
    k.lathe(c, [0, 1, 0], [1, 0, .4], [(0, 0, a['irontile'], 0, 1), (0, .058 * S, I, 0, .5), (.022 * S, .058 * S, I, .6, .3), (.024 * S, .044 * S, Wrap(G, 3), 1, 0, 1.25), (.130 * S, .044 * S, I, .9, .5), (.134 * S, .064 * S, I, .1, .6), (.186 * S, .020 * S, I, .6, .3), (.206 * S, .016 * S, a['irontile'], 1, 0), (.206 * S, 0, a['irontile'], 0, 0)], 8)
    for i in range(posts): an = np.pi / 4 + i * np.pi / 2; e = np.array([np.cos(an), 0, np.sin(an)]) * .052 * S; k.board(c + e + [0, .020 * S, 0], c + e + [0, .136 * S, 0], .009, .009, e, I, 0, both=False, end=a['irontile'], ink=False)
    p = [c + [0, .200 * S + hang * q, 0] for q in (0, 1)]; k.sweep(p, [1, 0, 0], [(.005, 0, .2), (0, .005, .5), (-.005, 0, .8), (0, -.005, .5)], I, ink=False)

def sack(k, at, r, h, lean=(0, 0), squeeze=1., yaw=0., tint=(1, 1, 1), tie=True):
    a = k.a; W = Wrap(a['burlap'], 1); c = np.array(at, float); cy, sy = np.cos(yaw), np.sin(yaw); seedp = k.r.uniform(0, 6.28, 4); k.name = 'sack'
    def slump(q):
        d = q - c; t = d[1] / h; an = np.arctan2(d[2], d[0]); bump = 1 + .05 * np.sin(2 * an + seedp[0]) + .035 * np.sin(3 * an + seedp[1] + 3 * t) + .03 * np.cos(5 * an + seedp[2])
        x, z = d[0] * bump, d[2] * bump * squeeze; o = np.array([x * cy + z * sy, d[1] * (1 + .03 * np.sin(an + seedp[3])), -x * sy + z * cy]); return c + o + np.array([lean[0], 0, lean[1]]) * t * t
    pr = [(0, 0, a['burlap'], .1, .8, .7), (0, r * .80, W, 1, .90, .78), (h * .10, r * .99, W, .90, .66, .92), (h * .34, r * 1.04, W, .66, .44), (h * .58, r * .93, W, .44, .24, 1.03), (h * .76, r * .62, W, .24, .13, 1.04)]
    pr += [(h * .85, r * .25, a['rope'], .1, .9, .95), (h * .89, r * .25, W, .10, .02, .9), (h, r * .36, a['burlap'], .5, .1, .7), (h * .955, 0, a['burlap'], 0, 0)] if tie else [(h * .84, r * .20, a['burlap'], .4, 0), (h * .85, 0, a['burlap'], 0, 0)]
    k.lathe(c, [0, 1, 0], [1, 0, 0], pr, 9, tint=np.array(tint) * k.shade(.03), squash=slump)

def goods(k):
    """What he carries: kept clear of the place where the warrior sleeps (her back at z -1.25, her feet at 0) and of the camera before her."""
    a = k.a; B = a['beams']; P = a['planks']
    sack(k, [-.235, FLOOR - .004, -1.70], .275, .545, (.10, -.05), .86, .3)
    sack(k, [.245, FLOOR - .004, -1.725], .270, .50, (-.09, -.06), .84, 1.9, (.95, .93, .90))
    sack(k, [-.50, FLOOR - .004, -2.17], .255, .68, (.07, -.02), 1., .9, (.97, .96, .95))
    sack(k, [.55, FLOOR - .004, .70], .215, .50, (.03, .02), 1., 2.2, (.96, .95, .92))
    # A crate with battened corners, two blankets and a bedroll on it.
    k.name = 'crate'; x0, x1, z0, z1, y0, y1 = .20, .76, -2.40, -1.99, FLOOR, 1.40
    for i in range(2):
        y = y0 + .02 + .1775 * i + .085
        for z in (z0, z1): k.board([x0 + .01, y, z], [x1 - .01, y, z], .172, .022, [0, 1, 0], P[(i + 2) % 6], 0, both=False, tint=k.shade(.05) * [1.04, 1.02, .97])
        for x in (x0, x1): k.board([x, y, z0], [x, y, z1], .172, .022, [0, 1, 0], P[(i + 4) % 6], 0, both=False, tint=k.shade(.05) * [1.04, 1.02, .97])
    for x in (x0 + .03, x1 - .03):
        for z in (z0 - .014, z1 + .014): k.board([x, y0 + .006, z], [x, y1 - .012, z], .055, .018, [1, 0, 0], B[0], 0, both=False)
    k.board([x0 - .015, y1, (z0 + z1) / 2], [x1 + .015, y1, (z0 + z1) / 2], z1 - z0 + .05, .028, [0, 0, 1], P[0], .005)
    k.name = 'blanket'; y = y1 + .014
    for i, (w, d, h, t, sh) in enumerate(((.42, .32, .055, (.80, .42, .34), .02), (.40, .31, .050, (.62, .66, .50), -.015))): k.board([.27 + sh, y + h / 2, -2.20 + sh], [.27 + sh + w, y + h / 2, -2.20], d, h, [0, 0, 1], a['blanket'], .018, tint=t, end=a['roll']); y += h - .002
    def bedroll(c, axis, L, r, tint):
        """Rolled and buckled round with two straps."""
        c = np.array(c, float); X = unit(axis); W, S, E = a['blanket'], a['leather'], a['roll']; g = .004; rows = [(0, 0, E, 0, 1, .9), (.016, r, W, 0, .2)]
        for q, v in ((.22, .2), (.74, .8)): rows += [(L * q, r + g, S, .1, .95), (L * q + .034, r + g, W, v, .8 if v < .5 else 1)]
        k.lathe(c - X * L / 2, X, [0, 1, 0], rows + [(L - .016, r, E, 1, 0, .9), (L, 0, E, 0, 0)], 9, tint=tint, name='blanket')
    bedroll([.47, y + .082, -2.19], [1, 0, .08], .50, .085, (.50, .56, .66))
    bedroll([-.655, FLOOR + .100, -.62], [.03, 0, 1], .62, .100, (.72, .60, .42))
    # A coil of rope on a peg.
    k.name = 'rope'; c = np.array([.752, 1.47, -1.40]); k.lathe([.822, 1.625, -1.40], [-1, .12, 0], [0, 1, 0], [(0, 0, B[0], 0, 1), (0, .013, B[0], .2, .8), (.10, .011, a['ends'][0], 1, 0), (.102, 0, a['ends'][0], 0, 0)], 5, name='peg')
    for i, (ry, rz, dx) in enumerate(((.168, .118, .0), (.152, .104, -.030))):
        path = [c + [dx + .004 * np.sin(3 * t + i), np.cos(t) * ry - (.03 if np.cos(t) < 0 else 0) * i, np.sin(t) * rz] for t in np.linspace(0, 2 * np.pi, 13)[:-1]]
        k.sweep(path, [1, 0, 0], [(.017, 0, .05), (0, .019, .35), (-.017, 0, .65), (0, -.019, .95)], a['rope'], tint=(1 - .05 * i,) * 3, closed=True)
    lantern(k, [-.36, 2.215, BOWS[4]], 1.05, .30, 0)
    # Outside: a water cask on its shelf, a tool box, the lamp by the driver.
    k.name = 'cask'; z = -.695; w = .152; I, T = a['iron'], a['ends'][0]; g = .005; V = Wrap(a['staves'], 2)
    prof = [(0, 0, T, 0, 1, .8), (0, w * .87, V, 1, .90, .88), (.045, w * .94 + g, I, .9, .1), (.078, w * .965 + g, V, .82, .66), (.145, w * 1.02 + g, I, .9, .1), (.178, w * 1.03 + g, V, .58, .38), (.262, w * 1.02 + g, I, .9, .1), (.295, w * 1.01 + g, V, .30, 0, 1.02), (.42, w * .87, T, 1, .85, 1.05), (.42, w * .77, T, .8, .78, .7), (.405, w * .77, T, .78, 0, .95), (.405, 0, T, 0, 0)]
    k.lathe([1.052, .905, z], [0, 1, 0], [1, 0, 0], prof, 12, tint=(.94, .90, .86))
    k.board([.868, .888, z], [1.215, .888, z], .30, .034, [0, 0, 1], P[1], .007, name='shelf')
    for q in (-.11, .11): k.board([.868, .77, z + q], [1.17, .862, z + q], .04, .035, [0, 1, 0], B[0], 0, both=False, name='shelf')
    k.lathe([1.200, .985, z], [1, 0, 0], [0, 1, 0], [(0, 0, B[1], 0, 1), (0, .013, B[1], 0, 1), (.045, .010, B[1], 0, 1), (.047, .018, B[1], 0, 1), (.060, .016, a['ends'][0], 1, 0), (.062, 0, a['ends'][0], 0, 0)], 5, name='tap', ink=False)
    k.name = 'toolbox'; x0, x1 = -.897, -1.095; z0, z1 = -.41, -.98
    k.board([(x0 + x1) / 2, 1.06, z0], [(x0 + x1) / 2, 1.06, z1], .20, .198, [0, 1, 0], P[3], .010, both=False, dark=(.9, .9)); k.board([(x0 + x1) / 2 - .008, 1.176, z0 + .015], [(x0 + x1) / 2 - .008, 1.176, z1 - .015], .222, .030, [-1, -.16, 0], P[0], .008, both=False)
    for z in (-.52, -.87): k.iron([-1.100, .965, z], [-1.100, 1.150, z], .030, [0, 0, 1], .008); k.nail([-1.104, 1.05, z], [-1, 0, 0], .009, .006)
    k.iron([-1.105, 1.175, -.695], [-1.105, 1.095, -.695], .042, [0, 0, 1], .008); k.bolt([-1.108, 1.105, -.695], [-1, 0, 0], .013, .014)
    k.name = 'iron'; k.iron([.905, 1.735, 1.07], [1.045, 1.735, 1.07], .018, [0, 1, 0], .012); k.iron([.905, 1.655, 1.07], [1.00, 1.732, 1.07], .014, [0, 1, 0], .010, ink=False); lantern(k, [1.030, 1.455, 1.07], 1.12, .058)

def shafts(k):
    """Two bent ash shafts on a cross bar, with the irons they hang in and those the harness hooks to."""
    a = k.a; B = a['beams']; k.name = 'shaft'
    line = [(.600, .757, 1.145), (.600, .755, 1.45), (.580, .768, 1.68), (.505, .808, 1.93), (.445, .868, 2.18), (.422, .940, 2.48), (.420, 1.004, 2.90), (.420, 1.062, 3.32), (.420, 1.112, 3.72), (.414, 1.133, 3.97), (.403, 1.112, 4.128)]
    for s in (1, -1):
        sec = [(np.cos(t) * .040, np.sin(t) * .040, v) for t, v in zip(np.arange(6) * np.pi / 3, (.06, .30, .72, .95, .72, .30))]
        k.sweep([(s * x, y, z) for x, y, z in line], [0, 1, 0], sec, B[0 if s > 0 else 2], scale=[1.0, 1.0, 1.0, .98, .96, .94, .92, .90, .88, .84, .66], tint=k.shade(.03) * [1.05, 1.04, 1.02], shades=[.9, 1, 1, 1, 1, 1, 1, 1, 1, 1, .92])
        for z, y, r in ((2.62, .963, .043), (3.40, 1.073, .041), (4.02, 1.127, .038)):
            x = np.interp(z, [p[2] for p in line], [p[0] for p in line]); d = unit([0, np.interp(z + .1, [p[2] for p in line], [p[1] for p in line]) - np.interp(z - .1, [p[2] for p in line], [p[1] for p in line]), .2]); k.lathe([s * x, np.interp(z, [p[2] for p in line], [p[1] for p in line]), z], d, [0, 1, 0], [(-.018, r, a['iron'], .1, .9), (.018, r, a['iron'], .5, .5, .7), (0, r - .014, a['iron'], .5, .5, .7)], 6, name='iron', closed=True, offset=0, ink=False)
    k.board([-.66, .757, 1.235], [.66, .757, 1.235], .066, .058, [0, 1, 0], B[1], .009, both=False, dark=(.9, .9))
    k.board([-.42, .752, 1.385], [.42, .752, 1.385], .052, .040, [0, 1, 0], B[2], .010, both=False, dark=(.9, .9), name='singletree')
    k.iron([0, .752, 1.23], [0, .752, 1.412], .060, [1, 0, 0], .064, name='iron')
    for s in (1, -1): k.iron([s * .39, .752, 1.40], [s * .39, .738, 1.452], .024, [1, 0, 0], .012, ink=False)

def light(meshes, offsets):
    """Vertex light from the sky and the neighbours' nearness, with the warm dusk of the inside. meshes: done() dicts in the wagon's frame."""
    here = os.path.dirname(os.path.abspath(__file__)); so = os.path.join('/tmp', 'wagon-render.so')
    subprocess.check_call(['gcc', '-O3', '-march=native', '-ffast-math', '-shared', '-fPIC', '-o', so, os.path.join(here, 'render.c'), '-lm']); L = ctypes.CDLL(so); ptr = lambda x: x.ctypes.data_as(ctypes.c_void_p)
    tris = np.concatenate([(m['p'] + o)[m['f']] for m, o in zip(meshes, offsets)]).reshape(-1, 9).astype(np.float32); L.bvh(ptr(tris), len(tris))
    for m, o in zip(meshes, offsets):
        p, f = m['p'] + o, m['f']; T = p[f]; g = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); area = np.linalg.norm(g, axis=1); g /= np.maximum(1e-12, area)[:, None]; mid = T.mean(1); sumw = np.zeros(len(p)); near = np.zeros(len(p)); sky = np.zeros(len(p)); up = np.zeros(len(p))
        for i in range(3):
            q = T[:, i] * .86 + mid * .14; q = np.ascontiguousarray(q, np.float32); n = np.ascontiguousarray(g, np.float32); out = np.zeros((len(q), 2), np.float32); L.ao(ptr(q), ptr(n), len(q), RAYS, ctypes.c_float(.55), ptr(out)); w = area + 1e-9
            for acc, val in ((near, out[:, 0]), (sky, out[:, 1]), (up, g[:, 1])): np.add.at(acc, f[:, i], val * w)
            np.add.at(sumw, f[:, i], w)
        near, sky, up = near / sumw, sky / sumw, up / sumw
        near = np.clip((near - .18) / .72, 0, 1) ** .85; sky = np.clip(sky / .72, 0, 1); kind = np.array([1 if x[2] == 'cover' else 0 for x in m['parts']])[m['part']]
        face = 1 + .07 * np.clip(up, 0, 1) - .20 * np.clip(-up, 0, 1)
        lum = (.50 + .50 * near) * (.62 + .38 * sky ** .7) * face; lum = np.where(kind == 1, np.maximum(lum, .64 + .30 * near) + .04 * near, lum)
        # In the shade the wood goes toward a deep red brown, the canvas (the sun behind it) toward honey.
        shade = np.clip((1 - lum) / .6, 0, 1)[:, None]; wood = np.array([1.05, .955, .90]); cloth = np.array([1.07, .985, .86]); m['c'] = np.clip(m['c'] * lum[:, None] * (1 + (np.where(kind[:, None] == 1, cloth, wood) - 1) * shade), 0, 1.25)

def check(m):
    """Every part closed (each edge shared by two faces) and turned outward throughout (the two run along it opposite ways). Returns what is wrong."""
    wrong = {}; key = np.round(m['p'] * 1e5).astype(np.int64); _, weld = np.unique(np.concatenate([key, m['part'][:, None]], 1), axis=0, return_inverse=True); f = weld.ravel()[m['f']]; own = m['part'][m['f'][:, 0]]
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); who = np.concatenate([own] * 3); uniq, n = np.unique(e, axis=0, return_counts=True); have = {tuple(x): c for x, c in zip(uniq.tolist(), n.tolist())}
    for (a, c), w in zip(e.tolist(), who.tolist()):
        if have[(a, c)] != 1 or have.get((c, a), 0) != 1: wrong[m['parts'][w][0]] = wrong.get(m['parts'][w][0], 0) + 1
    return wrong

def write(path, named, png):
    """named: [(name, mesh, origin)] in the wagon's frame; the file has its front at -x."""
    turn = lambda v: np.stack([-v[:, 2], v[:, 1], v[:, 0]], 1); blob = b''; views, acc, nodes, ms = [], [], [], []
    top = max(m['c'].max() for _, m, _ in named); top = max(1., top)
    def put(x, kind, comp, target, norm=False, box=False):
        nonlocal blob; x = np.ascontiguousarray(x); blob += b'\0' * (-len(blob) % 4); views.append(dict(buffer=0, byteOffset=len(blob), byteLength=x.nbytes, target=target)); blob += x.tobytes(); e = dict(bufferView=len(views) - 1, componentType=comp, count=len(x) if x.ndim > 1 else x.size, type=kind)
        if norm: e['normalized'] = True
        if box: e['min'] = [float(v) for v in x.min(0)]; e['max'] = [float(v) for v in x.max(0)]
        acc.append(e); return len(acc) - 1
    for name, m, o in named:
        c = np.clip(m['c'] / top, 0, 1); prim = dict(attributes=dict(POSITION=put(turn(m['p']).astype(np.float32), 'VEC3', 5126, 34962, box=True), NORMAL=put(turn(m['n']).astype(np.float32), 'VEC3', 5126, 34962), TEXCOORD_0=put(m['uv'].astype(np.float32), 'VEC2', 5126, 34962), COLOR_0=put(c.astype(np.float32), 'VEC3', 5126, 34962)), indices=put(m['f'].astype(np.uint32).ravel(), 'SCALAR', 5125, 34963), material=0)
        ms.append(dict(name=name, primitives=[prim])); nodes.append(dict(name=name, mesh=len(ms) - 1, translation=[float(-o[2]), float(o[1]), float(o[0])]))
    img = open(png, 'rb').read(); blob += b'\0' * (-len(blob) % 4); views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(img))); blob += img; blob += b'\0' * (-len(blob) % 4)
    doc = dict(asset=dict(version='2.0', generator='MoonForest scripts/wagon/build.py'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=ms, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))], images=[dict(bufferView=len(views) - 1, mimeType='image/png', name='wagon')], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=33071)], textures=[dict(sampler=0, source=0)],
               materials=[dict(name='wagon', pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), baseColorFactor=[1, 1, 1, 1], metallicFactor=0, roughnessFactor=1))])
    j = json.dumps(doc, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(blob)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(blob), b'BIN\0') + blob)

def wagon():
    body = Kit(7, A); timber(body); tailgate(body); seat(body); gear(body); cover(body); goods(body); sh = Kit(11, A); shafts(sh); front = Kit(13, A); wheel_pair(front, FRONT[1], 10); rear = Kit(17, A); wheel_pair(rear, REAR[1], 12)
    out = [('covered_wagon', body.m.done(), np.zeros(3)), ('wagon_shafts', sh.m.done(), np.zeros(3)), ('wagon_wheels_front', front.m.done(), np.array([0, FRONT[1], FRONT[0]])), ('wagon_wheels_rear', rear.m.done(), np.array([0, REAR[1], REAR[0]]))]
    light([m for _, m, _ in out], [o for _, _, o in out]); return out

if __name__ == '__main__':
    parts = wagon(); count = {}
    for name, m, _ in parts:
        print(name, 'triangles', len(m['f']), 'vertices', len(m['p']), 'open or turned edges', check(m) or 'none')
        for n, t, _ in m['parts']: count[n] = count.get(n, 0) + t
    print('all', sum(len(m['f']) for _, m, _ in parts), dict(sorted(count.items(), key=lambda x: -x[1])))
    if len(sys.argv) > 2: write(sys.argv[1], parts, sys.argv[2])
