"""Building blocks for the story wagon (build.py): every part is one closed shell of its own.

Frame: x to the wagon's left, y up, z ahead (the root's frame of wagon-model.js), metres.
The game draws painted models unlit, so a part's normals serve only its ink line: they are smooth over the whole part
(no gaps at the edges of the line), and turned inward for nails and thin irons (ink=False: no line round them).
"""
import numpy as np

SIZE = 2048
def unit(v): v = np.asarray(v, float); return v / max(1e-12, np.linalg.norm(v))

class Strip:
    """A row of the texture that repeats along its length. top, bottom: pixels; density: pixels a metre along it."""
    def __init__(self, top, bottom, density): self.top, self.bottom, self.density = top, bottom, density
    def uv(self, along, t, offset): return (along * self.density / SIZE + offset, (self.top + (self.bottom - self.top) * t) / SIZE)
class Tile:
    """A picture of its own: s and t run 0..1 over it."""
    def __init__(self, left, top, width, height): self.box = (left, top, width, height)
    def uv(self, s, t): x, y, w, h = self.box; return ((x + w * s) / SIZE, (y + h * t) / SIZE)

class Wrap:
    """A tile carried round a turned part: there and back, so its ends meet."""
    def __init__(self, tile, turns=1): self.tile, self.turns = tile, turns

class Mesh:
    def __init__(self): self.p, self.n, self.uv, self.c, self.f, self.part, self.parts = [], [], [], [], [], [], []
    def add(self, points, uvs, faces, tint=(1, 1, 1), ink=True, name='', mirror=False, colors=None, lit=1.0):
        """Adds a closed part. The winding is put right from its volume, the normals are welded by place."""
        p = np.array(points, float); f = np.array(faces, int); uv = np.array(uvs, float)
        c = np.tile(np.array(tint, float), (len(p), 1)) if colors is None else np.array(colors, float) * np.array(tint, float)
        if mirror: p = p * [-1, 1, 1]
        a, b, d = p[f[:, 0]], p[f[:, 1]], p[f[:, 2]]
        if np.einsum('ij,ij->i', a, np.cross(b, d)).sum() < 0: f = f[:, ::-1]
        a, b, d = p[f[:, 0]], p[f[:, 1]], p[f[:, 2]]; g = np.cross(b - a, d - a); keep = np.linalg.norm(g, axis=1) > 1e-10; f, g = f[keep], g[keep]
        _, weld = np.unique(np.round(p * 1e5).astype(np.int64), axis=0, return_inverse=True); weld = weld.ravel(); n = np.zeros((weld.max() + 1, 3))
        a, b, d = p[f[:, 0]], p[f[:, 1]], p[f[:, 2]]; u = g / np.linalg.norm(g, axis=1, keepdims=True)
        for i, (q, r, s) in enumerate(((a, b, d), (b, d, a), (d, a, b))):
            e1 = r - q; e2 = s - q; w = np.arccos(np.clip(np.einsum('ij,ij->i', e1, e2) / np.maximum(1e-12, np.linalg.norm(e1, axis=1) * np.linalg.norm(e2, axis=1)), -1, 1)); np.add.at(n, weld[f[:, i]], u * w[:, None])
        n /= np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True)); base = sum(len(x) for x in self.p)
        self.p.append(p); self.n.append(n[weld] * (1 if ink else -1)); self.uv.append(uv); self.c.append(c); self.f.append(f + base); self.part.append(np.full(len(p), len(self.parts))); self.parts.append((name, len(f), lit))
    def done(self):
        """One mesh of all the parts, without the corners no face uses."""
        p, n, uv, c, f, part = (np.concatenate(x) for x in (self.p, self.n, self.uv, self.c, self.f, self.part)); used = np.unique(f); to = np.zeros(len(p), int); to[used] = np.arange(len(used))
        return dict(p=p[used], n=n[used], uv=uv[used], c=c[used], f=to[f], part=part[used], parts=self.parts)

class Kit:
    def __init__(self, seed, atlas): self.r = np.random.default_rng(seed); self.a = atlas; self.m = Mesh(); self.name = ''
    def rnd(self, k=1.): return self.r.uniform(-k, k)
    def shade(self, k=.07): v = 1 + self.rnd(k); w = self.rnd(.025); return np.array([v * (1 + w), v, v * (1 - w * 1.4)])

    # ---- a timber: a length of chamfered section, its face painted from one row of planks ----
    def board(self, p0, p1, wide, thick, up, strip=None, chamfer=.008, at=(0, 1), both=True, tint=None, ink=True, bow=0., rough=0., taper=1., end=None, name=None, mirror=False, dark=(1, 1), edge=None, lift=None, face=None):
        """From p0 to p1, `wide` across toward `up`, `thick` along the face (left-handed from up and the run). both: the back is chamfered as well.
        at: where along it a section stands. bow, rough: how far it bends and how uneven its edges are. taper: the far end's width."""
        p0, p1 = np.array(p0, float), np.array(p1, float); run = p1 - p0; length = np.linalg.norm(run); d = run / length; A = np.array(up, float); A = unit(A - d * A.dot(d)); B = np.cross(d, A)
        if face is not None and B[np.argmax(np.abs(B))] * face < 0: B = -B
        strip = strip or self.a['planks'][self.r.integers(len(self.a['planks']))]; edge = edge or strip; off = self.r.uniform(); tint = self.shade() if tint is None else np.array(tint, float)
        w, t, c = wide / 2, thick / 2, min(chamfer, wide * .3, thick * .45)
        k = c / wide * 1.0
        chains = [[(w, t - c, 0), (w - c, t, max(.05, k)), (-(w - c), t, 1 - max(.05, k)), (-w, t - c, 1)]] if c > 0 else [[(w, t, .06), (-w, t, .94)]]
        back = [[(-w, -(t - c), 1), (-(w - c), -t, 1 - max(.05, k)), (w - c, -t, max(.05, k)), (w, -(t - c), 0)]] if both and c > 0 else [[(-w, -t, .94), (w, -t, .06)]]
        lo, hi = (.52, .52 + min(.42, thick / wide * .9)), (.10, .10 + min(.4, thick / wide * .9))
        low = [(-w, chains[0][-1][1], lo[0]), (-w, back[0][0][1], lo[1])]; top = [(w, back[0][-1][1], hi[1]), (w, chains[0][0][1], hi[0])]
        loops = chains + [low] + back + [top]; P, U, F, C = [], [], [], []; n = len(at); jit = [(self.rnd(rough), self.rnd(rough), self.rnd(rough)) for _ in at]
        def place(i, a, b):
            s = at[i]; e = 1 + (taper - 1) * s; o = p0 + d * length * s + B * bow * 4 * s * (1 - s)
            if lift is not None: o = o + A * lift(s)
            return o + A * (a * e + (jit[i][0] if a > 0 else jit[i][1])) + B * b
        for chain in loops:
            base = len(P); q = len(chain)
            for i in range(n):
                for a, b, v in chain: P.append(place(i, a, b)); U.append(strip.uv(at[i] * length, v, off)); C.append(dark[0] if i == 0 else dark[1] if i == n - 1 else 1.)
            for i in range(n - 1):
                for j in range(q - 1): x = base + i * q + j; F += [(x, x + 1, x + q), (x + 1, x + q + 1, x + q)]
        ring = [(a, b) for chain in loops for a, b, _ in chain[:-1]]; tile = end or self.a['ends'][self.r.integers(len(self.a['ends']))]; s0, t0 = self.r.uniform(.12, .5), self.r.uniform(.2, .6); sc = min(.36 / max(wide, thick), 3.2)
        for i, flip in ((0, 1), (n - 1, 0)):
            base = len(P)
            for a, b in ring: P.append(place(i, a, b)); U.append(tile.uv(np.clip(s0 + a * sc + .2, .02, .98), np.clip(t0 + b * sc, .02, .98))); C.append(dark[0] if i == 0 else dark[1])
            for j in range(1, len(ring) - 1): F.append((base, base + j + 1, base + j) if flip else (base, base + j, base + j + 1))
        self.m.add(P, U, F, tint, ink, name or self.name, mirror, np.array(C)[:, None] * np.ones(3))

    # ---- a section carried along a line (bows, ropes, straps, spokes) ----
    def sweep(self, path, side, section, strip, tint=None, ink=True, scale=None, closed=False, name=None, mirror=False, density=1., cap=None, shades=None):
        """section: points (a, b, v) round it, a along `side` (a direction or one per place), b away from it."""
        path = np.array(path, float); n = len(path); side = np.broadcast_to(np.array(side, float), (n, 3)); off = self.r.uniform(); tint = self.shade() if tint is None else np.array(tint, float)
        t = np.roll(path, -1, 0) - np.roll(path, 1, 0) if closed else np.gradient(path, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
        A = side - t * np.einsum('ij,ij->i', side, t)[:, None]; A /= np.linalg.norm(A, axis=1, keepdims=True); B = np.cross(t, A)
        seg = np.linalg.norm(np.diff(path, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)]); q = len(section); P, U, F, C = [], [], [], []; rows = n + (1 if closed else 0)
        total = s[-1] + (np.linalg.norm(path[0] - path[-1]) if closed else 0); s = np.append(s, total)
        if closed: density = max(1, round(total * strip.density * density / SIZE)) * SIZE / (total * strip.density) if total * strip.density * density > SIZE * .6 else density
        for i in range(rows):
            k = i % n; e = 1. if scale is None else scale[k]
            for j in range(q + 1): a, b, v = section[j % q]; v = 1. if j == q else v; P.append(path[k] + (A[k] * a + B[k] * b) * e); U.append(strip.uv(s[i] * density, v, off)); C.append(1. if shades is None else shades[k])
        for i in range(rows - 1):
            for j in range(q): x = i * (q + 1) + j; F += [(x, x + 1, x + q + 1), (x + 1, x + q + 2, x + q + 1)]
        if not closed:
            for i, flip in ((0, 1), (n - 1, 0)):
                base = len(P); e = 1. if scale is None else scale[i]
                for a, b, v in section: P.append(path[i] + (A[i] * a + B[i] * b) * e); U.append(strip.uv(s[i] * density + b, .3 + .4 * v, off) if cap is None else cap.uv(.5 + a * 3.2, .5 + b * 3.2)); C.append(1. if shades is None else shades[i])
                for j in range(1, q - 1): F.append((base, base + j + 1, base + j) if flip else (base, base + j, base + j + 1))
        self.m.add(P, U, F, tint, ink, name or self.name, mirror, np.array(C)[:, None] * np.ones(3))

    # ---- turned work: a profile (along the axis, radius, strip, v) round an axis ----
    def lathe(self, center, axis, start, profile, segs, tint=None, ink=True, name=None, mirror=False, closed=False, offset=0., squash=None, repeat=None, shades=None):
        """Each stretch of the profile has its own strip (or Tile for a flat end). closed: the profile is a ring of its own (a tyre)."""
        c = np.array(center, float); X = unit(axis); Y = np.array(start, float); Y = unit(Y - X * Y.dot(X)); Z = np.cross(X, Y); tint = self.shade(.04) if tint is None else np.array(tint, float); P, U, F, C = [], [], [], []; off = self.r.uniform()
        m = len(profile)
        for j in range(m if closed else m - 1):
            x0, r0 = profile[j][:2]; x1, r1 = profile[(j + 1) % m][:2]; pic, v0, v1 = profile[j][2:5]; sh = profile[j][5] if len(profile[j]) > 5 else 1.
            base = len(P); round_ = 2 * np.pi * max(r0, r1)
            for i in range(segs + 1):
                a = 2 * np.pi * i / segs + offset; e = Y * np.cos(a) + Z * np.sin(a)
                if i == segs: e = Y * np.cos(offset) + Z * np.sin(offset)
                for x, r, v in ((x0, r0, v0), (x1, r1, v1)):
                    q = c + X * x + e * r; P.append(q if squash is None else squash(q)); C.append(sh)
                    if isinstance(pic, Wrap): k = (i / segs * pic.turns) % 1.; U.append(pic.tile.uv(.02 + .96 * (1 - abs(1 - 2 * k)), v))
                    elif isinstance(pic, Tile): U.append(pic.uv(.5 + .47 * np.cos(a) * v, .5 + .47 * np.sin(a) * v))
                    else: n = repeat or max(1, round(round_ * pic.density / SIZE * 4)) / 4; U.append(((i / segs) * n + off, (pic.top + (pic.bottom - pic.top) * v) / SIZE))
            for i in range(segs): x = base + i * 2; F += [(x, x + 1, x + 2), (x + 1, x + 3, x + 2)]
        self.m.add(P, U, F, tint, ink, name or self.name, mirror, np.array(C)[:, None] * np.ones(3))

    # ---- nails and bolts ----
    def nail(self, at, out, size=.011, high=.006, mirror=False, turn=None):
        n = unit(out); a = unit(np.cross(n, [0, 1, 0] if abs(n[1]) < .9 else [1, 0, 0])); b = np.cross(n, a); t = self.rnd(.5) if turn is None else turn; u = a * np.cos(t) + b * np.sin(t); w = np.cross(n, u); c = np.array(at, float) - n * .002; pic = self.a['bolt']; P, U, F = [], [], []
        rim = [c + (u * x + w * y) * size for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))]; tip = c + n * (high + .002)
        P = rim + [tip]; U = [pic.uv(.5 + .45 * x, .5 + .45 * y) for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))] + [pic.uv(.5, .5)]; F = [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (0, 2, 1), (0, 3, 2)]
        self.m.add(P, U, F, (1, 1, 1), False, 'nail', mirror)
    def bolt(self, at, out, size=.02, high=.012, mirror=False):
        n = unit(out); a = unit(np.cross(n, [.3, 1, .2])); b = np.cross(n, a); c = np.array(at, float) - n * .002; pic = self.a['bolt']; an = np.arange(6) * np.pi / 3 + self.rnd(.4)
        P = [c + (a * np.cos(t) + b * np.sin(t)) * size for t in an] + [c + n * (high + .002)]; U = [pic.uv(.5 + .47 * np.cos(t), .5 + .47 * np.sin(t)) for t in an] + [pic.uv(.5, .5)]
        self.m.add(P, U, [(i, (i + 1) % 6, 6) for i in range(6)] + [(0, i + 1, i) for i in range(1, 5)], (1, 1, 1), False, 'bolt', mirror)
    def iron(self, p0, p1, wide, up, out=.005, mirror=False, ink=True, at=(0, 1), bow=0., name='iron', taper=1.): self.board(p0, p1, wide, out, up, self.a['iron'], .0, at, False, self.shade(.05), ink, bow, 0, taper, self.a['irontile'], name, mirror)
