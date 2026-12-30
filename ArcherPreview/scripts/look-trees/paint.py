#!/usr/bin/env python3
"""MoonForest 0.4, the look of the land: the painted cells of trees, bushes, ferns and what falls from them.

Everything is drawn here by formula (numpy), nothing is taken from anywhere. One cell is 256 x 256, four numbers a pixel:
  R tone      0..1, how light the painter made this spot (leaf fold, rib, the shade one leaf throws on the next)
  G leaf      0..1, one number per leaf: the band of light and the hue tip leaf by leaf
  B thick     0..1, how many leaves lie over each other here (light comes through one leaf, not through four)
  A edge      distance to the outline, .5 = outline (stays sharp close by and does not thin out in the smaller copies)
Bark cells (1.00 m wide, 1.45 m high, going on over all four edges): R light and dark in large soft forms (the shader cuts it into planes with sharp edges), G how far
the next drawn furrow or mark is (0 in it), B moss, A a number for every plate.
usage: paint.py out.webp [sheet.png]
"""
import sys, math
import numpy as np
from PIL import Image
from scipy import ndimage as nd

N = 256          # a cell as it is kept
S = 3            # drawn this many times larger
M = N * S
yy, xx = np.mgrid[0:M, 0:M].astype(np.float32)
xx = (xx + .5) / M - .5      # -.5 .. .5, x to the right
yy = .5 - (yy + .5) / M      # y up


class Cell:
    def __init__(self, seed):
        self.r = np.random.default_rng(seed)
        self.tone = np.zeros((M, M), np.float32)
        self.leaf = np.zeros((M, M), np.float32)
        self.count = np.zeros((M, M), np.float32)
        self.mask = np.zeros((M, M), bool)

    def box(self, x, y, reach):
        x0 = int(np.clip((x - reach + .5) * M, 0, M - 1)); x1 = int(np.clip((x + reach + .5) * M + 1, 1, M))
        y0 = int(np.clip((.5 - y - reach) * M, 0, M - 1)); y1 = int(np.clip((.5 - y + reach) * M + 1, 1, M))
        return slice(y0, y1), slice(x0, x1)

    def put(self, sel, inside, tone, number, soft, drop=.34, off=(.35, -.55)):
        """One leaf over what is there; soft: width of the shade it throws, in cells."""
        s = max(1., soft * M)
        shade = nd.gaussian_filter(inside.astype(np.float32), s * .55, mode='constant')
        shade = nd.shift(shade, (-off[1] * s, off[0] * s), order=0, mode='constant')
        self.tone[sel] *= 1 - drop * np.clip(shade * 1.25, 0, 1)
        self.tone[sel] = np.where(inside, tone, self.tone[sel])
        self.leaf[sel] = np.where(inside, number, self.leaf[sel])
        self.count[sel] += inside
        self.mask[sel] |= inside

    def blade(self, x, y, angle, length, width, kind, tone, number=None, bend=0., drop=.34):
        """A leaf with its stalk at x,y, pointing along angle."""
        r = self.r
        sel = self.box(x + math.cos(angle) * length * .5, y + math.sin(angle) * length * .5, length * .75 + width)
        px, py = xx[sel] - x, yy[sel] - y
        c, s = math.cos(angle), math.sin(angle)
        u = (px * c + py * s) / length
        v = (-px * s + py * c) / length
        v = v - bend * u * u
        w = profile(kind, u, v, r.random() * 6.28) * (width / length)
        inside = (np.abs(v) < w) & (u > 0) & (u < 1)
        side = v / np.maximum(w, 1e-4)
        t = tone + .055 * np.sign(v) + .10 * (u - .45) - .10 * np.clip(np.abs(side) - .78, 0, .22) / .22
        rib = np.exp(-(v / .018) ** 2) * (u < .93)
        t = t + .10 * rib
        if kind in ('beech', 'lime', 'cherry', 'oak', 'hazel'):
            q = (u - np.abs(v) * 1.1) * (7 if kind != 'beech' else 10)
            vein = np.exp(-((q - np.round(q)) / .11) ** 2) * (np.abs(side) < .86)
            t = t + .035 * vein
        self.put(sel, inside, np.clip(t, 0, 1).astype(np.float32), r.random() if number is None else number, length * .10, drop)

    def comb(self, x, y, angle, length, width, tone, number=None, bend=0., drop=.40, space=.0135, blunt=.55):
        """A twig of a fir: needles side by side that lie forward, a dark line where they grow, light at its young end."""
        r = self.r
        sel = self.box(x + math.cos(angle) * length * .5, y + math.sin(angle) * length * .5, length * (.62 + abs(bend)) + width)
        px, py = xx[sel] - x, yy[sel] - y; c, s = math.cos(angle), math.sin(angle)
        u = (px * c + py * s) / length; v = (-px * s + py * c) - bend * u * u * length
        q = np.clip(u, 0, 1); w = width * np.where(q < .10, .35 + 6.5 * q, np.clip(1 - (q - .10) / .90, 0, 1) ** blunt) + .0035
        a = np.abs(v); k = (u * length - a * .80) / space + r.random(); tooth = np.abs((k % 1) - .5) * 2                       # 0 in the middle of a needle
        reach = w * (.78 + .22 * np.sin(np.floor(k) * 2.4 + np.sign(v)))                                                # no two needles of one length
        inside = (u > -.01) & (u < 1.0) & ((a < reach * .42) | ((a < reach) & (tooth < .72 - .30 * a / np.maximum(reach, 1e-4))))
        t = tone + .17 * (q - .35) + .09 * np.clip(a / np.maximum(w, 1e-4), 0, 1) - .15 * np.exp(-(v / .0042) ** 2) * (q < .9) + .05 * np.sign(v) * np.sign(bend + 1e-6) - .10 * (tooth > .62)
        self.put(sel, inside, np.clip(t, 0, 1).astype(np.float32), r.random() if number is None else number, .018, drop, off=(.30, -.60))

    def stick(self, x0, y0, x1, y1, w0, w1, tone=.18, number=0., bend=0.):
        """A twig from one place to another."""
        dx, dy = x1 - x0, y1 - y0
        L = math.hypot(dx, dy) + 1e-6
        sel = self.box((x0 + x1) / 2, (y0 + y1) / 2, L * .5 + abs(bend) * L + w0 * 2)
        px, py = xx[sel] - x0, yy[sel] - y0
        u = (px * dx + py * dy) / (L * L)
        v = (-px * dy + py * dx) / L - bend * L * 4 * u * (1 - u)
        w = w0 + (w1 - w0) * np.clip(u, 0, 1)
        inside = (np.abs(v) < w) & (u > 0) & (u < 1)
        t = tone + .14 * np.clip(v / np.maximum(w, 1e-5), -1, 1)
        self.put(sel, inside, np.clip(t, 0, 1).astype(np.float32), number, w0 * .8, .2)

    def done(self):
        """To 256: tone and leaf number of what is covered spread outward, so that no dark or empty edge comes in."""
        inner = nd.distance_transform_edt(self.mask); outer = nd.distance_transform_edt(~self.mask)
        d = nd.uniform_filter(((inner - outer) / S).astype(np.float32), S)[S // 2::S, S // 2::S]   # in kept pixels
        del inner, outer
        edge = np.clip(.5 + d / 10., 0, 1)
        idx = nd.distance_transform_edt(~self.mask, return_distances=False, return_indices=True)
        tone = self.tone[idx[0], idx[1]]; leaf = self.leaf[idx[0], idx[1]]
        thick = np.clip(self.count, 0, 4)[idx[0], idx[1]] / 4
        del idx
        tone = nd.uniform_filter(tone, S)[S // 2::S, S // 2::S]
        leaf = leaf[S // 2::S, S // 2::S]
        thick = nd.uniform_filter(nd.gaussian_filter(thick.astype(np.float32), S * .5), S)[S // 2::S, S // 2::S]
        edge[:2, :] = 0; edge[-2:, :] = 0; edge[:, :2] = 0; edge[:, -2:] = 0      # cells are repeated by the sampler
        return np.stack([tone, leaf, thick, edge], -1)


    def bare(self):
        """To 256 for what is only lines: the outline is the share of the pixel that is covered (a distance would lose twigs a pixel wide), so that from afar they melt into a veil."""
        idx = nd.distance_transform_edt(~self.mask, return_distances=False, return_indices=True); mean = lambda a: nd.uniform_filter(a.astype(np.float32), S)[S // 2::S, S // 2::S]
        edge = np.clip(mean(self.mask) * 1.15, 0, 1); edge[:1, :] = 0; edge[-1:, :] = 0; edge[:, :1] = 0; edge[:, -1:] = 0
        return np.stack([mean(self.tone[idx[0], idx[1]]), self.leaf[idx[0], idx[1]][S // 2::S, S // 2::S], np.full((N, N), .25, np.float32), edge], -1)


def profile(kind, u, v, ph):
    """Half the width of a leaf at u (0 stalk .. 1 tip), 1 = widest."""
    u = np.clip(u, 0, 1)
    if kind == 'oak':      # round lobes, widest past the middle
        base = np.clip(np.sin(np.pi * u ** 1.25), 0, 1) ** .72
        return .5 * base * (1 + .11 * np.sin(u * 6.283 * 3.2 + ph * .15 + np.sign(v) * .5))
    if kind == 'lime':     # a heart
        return .5 * np.where(u < .28, np.sqrt(np.clip(u / .28, 0, 1)), np.cos(np.clip((u - .28) / .72, 0, 1) * 1.5708).clip(0, 1) ** .85)
    if kind == 'birch':    # a small kite
        return .5 * np.where(u < .32, (u / .32) ** .7, np.clip(1 - (u - .32) / .68, 0, 1) ** 1.05) * (1 + .05 * np.sin(u * 80))
    if kind == 'beech':    # a plain oval with a tip
        return .5 * np.clip(np.sin(np.pi * u ** .92), 0, 1) ** .85
    if kind == 'hazel':
        return .5 * np.where(u < .5, np.clip(np.sin(u * np.pi), 0, 1) ** .6, np.clip(np.sin(u * np.pi), 0, 1) ** .9)
    if kind == 'cherry':
        return .5 * np.clip(np.sin(np.pi * u ** .9), 0, 1) ** .95
    if kind == 'petal':    # a round petal with its notch
        w = np.clip(np.sin(np.pi * u ** 1.45), 0, 1) ** .55
        return .5 * w * np.where(u > .86, np.clip((np.abs(v) * 9 + (1 - u) * 3.0), 0, 1), 1)
    if kind == 'needle':
        return .5 * np.clip(np.sin(np.pi * u), 0, 1) ** .4
    if kind == 'twiglet':  # a side twig of a fir with its needles
        saw = np.abs(((u * 11 + np.sign(v) * .25) % 1) - .5) * 2
        return .5 * np.where(u < .10, u / .10, np.clip(1 - (u - .10) / .90, 0, 1) ** .62) * (.70 + .30 * saw)
    if kind == 'pinna':    # a leaflet of a fern
        return .5 * (1 - u) ** .75 * (1 + .18 * np.sin(u * 60))
    return .5 * np.clip(np.sin(np.pi * u), 0, 1) ** .7


def bunch(seed, kind, length, width, count, reach=.43, open_=.0, tones=(.42, .66), wide=1., spread=.10):
    """A bunch of leaves seen from outside the crown. The leaves lie like shingles: each points away from the middle and a little down,
    the outer ones under the inner ones; near the rim they stand looser, so that the outline is made of leaves and not of a circle."""
    c = Cell(seed); r = c.r
    # an uneven outline: a few humps
    h1, h2, h3 = r.random(3) * 6.283
    rim = lambda a: reach * (.90 + .17 * math.sin(a * 2 + h1) + .12 * math.sin(a * 3 + h2) + .08 * math.sin(a * 5 + h3) + .05 * math.sin(a * 9 + h1))
    leaves = []
    for i in range(count):
        a = i * 2.399963 + r.normal() * .3
        q = math.sqrt((i + .5) / count)
        R = rim(a) - length * .52
        x, y = math.cos(a) * q * R * wide, math.sin(a) * q * R
        if q > .55 and r.random() < open_ * (q - .55) / .45: continue
        out = a + r.normal() * .75                                   # mostly outward
        dx, dy = math.cos(out) * (.35 + q), math.sin(out) * (.35 + q) - .30
        th = math.atan2(dy, dx) + r.normal() * .30
        leaves.append((x, y, th, q + r.normal() * .28))
    leaves.sort(key=lambda l: -l[3])
    m = len(leaves)
    for i, (x, y, th, q) in enumerate(leaves):
        f = i / max(1, m - 1)
        s = .74 + r.random() * .50
        L, W = length * s, width * s * (.85 + r.random() * .3)
        x -= math.cos(th) * L * .5; y -= math.sin(th) * L * .5       # the leaf lies about its place
        ex, ey = x + math.cos(th) * L, y + math.sin(th) * L
        if max(abs(ex), abs(ey), abs(x), abs(y)) > .478: continue    # nothing is cut by the edge of the cell
        t = tones[0] + (tones[1] - tones[0]) * f + r.normal() * spread * .8
        c.blade(x, y, th, L, W, kind, t, bend=r.normal() * .14, drop=.24)
    # some leaves stand out of the rim on their own stalks
    for i in range(9):
        a = i * .698 + r.normal() * .25; R = rim(a) - length * .30; L = length * (.80 + r.random() * .35); x, y = math.cos(a) * R, math.sin(a) * R; th = a + r.normal() * .5
        if max(abs(x + math.cos(th) * L), abs(y + math.sin(th) * L)) < .478: c.blade(x, y, th, L, width * L / length, kind, tones[1] + r.normal() * .06, bend=r.normal() * .16, drop=.20)
    return c.done()


def spray(seed, kind, length, width, pairs, spread=.95, tones=(.44, .70), side=2, size=.94):
    """The end of a twig with its leaves, growing from the foot of the cell to its top: it stands out of the round of a crown."""
    c = Cell(seed); r = c.r
    stems = [(0., -.47, r.normal() * .10, size, 1.)]
    for j in range(side):                                              # one or two side shoots
        f = .22 + .26 * j + r.random() * .10; sgn = 1 if (j + seed) % 2 else -1
        stems.append((r.normal() * .01, -.47 + size * f, sgn * (.62 + r.random() * .30), size * (.52 - .10 * j), .7))
    leaves = []
    for x0, y0, lean, L, k in stems:
        bend = -lean * .30
        way = lambda t: math.pi / 2 - lean - bend * t
        x, y, n = x0, y0, max(4, int(pairs * L / size + .5)); pts = [(x, y)]
        for i in range(24):
            t = (i + 1) / 24; x += math.cos(way(t)) * L / 24; y += math.sin(way(t)) * L / 24; pts.append((x, y))
        for i in range(24):
            w = .0085 * k * (1 - i / 26); c.stick(*pts[i], *pts[i + 1], w, w * .96, tone=.20)
        for i in range(n):
            t = .16 + .84 * (i + .4) / n; q = pts[min(24, int(t * 24))]
            for sgn in (-1, 1):
                if r.random() < .06: continue
                a = way(t) + sgn * spread * (1.05 - .45 * t) + r.normal() * .16
                leaves.append((q[0], q[1], a, t, k))
        leaves.append((pts[-1][0], pts[-1][1], way(1.), 1., k))
    r.shuffle(leaves); m = len(leaves)
    for i, (x, y, a, t, k) in enumerate(leaves):
        s = (.72 + r.random() * .42) * (1.06 - .30 * t) * (.86 + .14 * k)
        L, W = length * s, width * s * (.85 + r.random() * .3)
        ex, ey = x + math.cos(a) * L, y + math.sin(a) * L
        if max(abs(ex), abs(ey)) > .478: continue
        c.blade(x, y, a, L, W, kind, tones[0] + (tones[1] - tones[0]) * i / m + r.normal() * .06, bend=r.normal() * .16, drop=.26)
    return c.done()


def crowd(seed, kind, length, width, count, tones=(.30, .72)):
    """Leaves side by side over the whole cell and on over its edges: what lies behind in a crown."""
    c = Cell(seed); r = c.r
    pts = [(r.random() - .5, r.random() - .5, r.random() * 6.283) for _ in range(count)]
    for i, (x, y, a) in enumerate(pts):
        t = tones[0] + (tones[1] - tones[0]) * i / count + r.normal() * .05
        s, num, b = .8 + r.random() * .4, r.random(), r.normal() * .1
        for ox in (-1, 0, 1):
            for oy in (-1, 0, 1):
                if abs(x + ox) < .5 + length and abs(y + oy) < .5 + length:
                    c.blade(x + ox, y + oy, a, length * s, width * s, kind, t, num, bend=b)
    return c.done()


def show(cells, path, cols=4):
    """A sheet to look at: painted in three tones over a sky."""
    rows = (len(cells) + cols - 1) // cols
    out = np.zeros((rows * N, cols * N, 3), np.float32) + np.array([.60, .75, .92], np.float32)
    for i, q in enumerate(cells):
        e = np.clip((q[..., 3] - .5) * 5 + .5, 0, 1)[..., None]
        t = q[..., 0] + (q[..., 1] - .5) * .22
        lo, mid, hi = (np.array(v) for v in ((.36, .42, .24), (.56, .57, .27), (.74, .72, .40)))
        b1 = np.clip((t - .38) / .10 + .5, 0, 1)[..., None]; b2 = np.clip((t - .62) / .10 + .5, 0, 1)[..., None]
        col = lo + (mid - lo) * b1; col = col + (hi - col) * b2
        y, x = (i // cols) * N, (i % cols) * N
        out[y:y + N, x:x + N] = out[y:y + N, x:x + N] * (1 - e) + col * e
    Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(path)


def twigs(seed):
    """The end of a limb in winter (after photographs of an oak and a cherry in January, looked at only): a shoot with a few side shoots that leave it at a narrow angle and bend to go its own way, each with one or two short twigs; all tips run outward, of
    uneven length, so that the rim of a crown is a fringe and no row of round fans. Little chains of straight pieces that turn at every bud, buds at the nodes and tips. It grows from the lower edge of the cell upward."""
    c = Cell(seed); r = c.r; lines = []; buds = []; up = math.pi / 2

    def shoot(x, y, a, L, w, order, hand):
        n = max(2, int(round((11 if order == 0 else 2.4 + L * 10) * (.9 + .2 * r.random()))))
        for k in range(n):
            t = k / n; l = L / n * (.72 + .56 * r.random()); a += hand * (.10 if order < 2 else .16) + (r.random() - .5) * .16 + (up - a) * (.10 if order else .12); hand = -hand
            x1, y1 = x + math.cos(a) * l, y + math.sin(a) * l; w0, w1 = w * (1 - .60 * t), w * (1 - .60 * (t + 1 / n))
            if abs(x1) > .488 or y1 > .488: break
            lines.append((w0, x, y, x1, y1, w0, w1)); buds.append((x1, y1, a, .0040 if k < n - 1 else .0060))
            if order < 3 and k < n - 1 and (k > 0 or order) and r.random() < (.97 if order == 0 else .80 if order == 1 else .34):
                side = a + hand * (.48 + .42 * r.random()); long = min((.60 - .46 * t) * (.60 + .75 * r.random()), (.40 - y1) * 1.02 + .07 * r.random()) if order == 0 else L * (.34 + .36 * r.random())
                shoot(x1, y1, side, long, max(.0016, w1 * .66), order + 1, 1 if r.random() < .5 else -1)
                if order == 0 and r.random() < .55: shoot(x1, y1, a - hand * (.50 + .45 * r.random()), long * (.40 + .5 * r.random()), max(.0016, w1 * .5), 1, 1)
            elif r.random() < .16: b = a + hand * (.7 + .4 * r.random()); s = .012 + .018 * r.random(); lines.append((.0017, x1, y1, x1 + math.cos(b) * s, y1 + math.sin(b) * s, .0018, .0014)); buds.append((x1 + math.cos(b) * s, y1 + math.sin(b) * s, b, .0045))
            x, y = x1, y1

    shoot(0., -.498, up + (r.random() - .5) * .1, .84, .0056, 0, 1)
    for w, x0, y0, x1, y1, w0, w1 in sorted(lines): c.stick(x0, y0, x1, y1, w0, w1, tone=.52, number=.3 + .3 * r.random())
    for x, y, a, s in buds: c.stick(x, y, x + math.cos(a) * s * 2.6, y + math.sin(a) * s * 2.6, s * .56, s * .28, tone=.60, number=.95)
    return c.bare()


def flower(c, x, y, R, tone, number, turn=None):
    """Five petals about a darker eye, turned a little away from the lens."""
    r = c.r; a0 = r.random() * 6.283 if turn is None else turn; lean, squash = r.random() * 6.283, r.random() * .42
    for k in range(5):
        a = a0 + k * 1.2566 + r.normal() * .08; f = 1 - squash * math.cos(a - lean) ** 2
        c.blade(x, y, a, R * f, R * .98 * (1 - squash * .35), 'petal', tone + r.normal() * .035, number, drop=.16)
    sel = c.box(x, y, R * .4); d = np.hypot(xx[sel] - x, yy[sel] - y) / R
    c.tone[sel] = np.where(d < .20, .30, np.where(d < .30, c.tone[sel] * .80, c.tone[sel]))


def bloom(seed, count, R=.060, reach=.41, open_=.30):
    c = Cell(seed); r = c.r; h1, h2 = r.random(2) * 6.283; rows = []
    for i in range(count):
        a = i * 2.399963 + r.normal() * .35; q = math.sqrt((i + .5) / count); w = reach * (1 + .12 * math.sin(a * 3 + h1) + .08 * math.sin(a * 5 + h2)) - R * .5
        if q > .6 and r.random() < open_ * (q - .6) / .4: continue
        rows.append((math.cos(a) * q * w, math.sin(a) * q * w, q + r.normal() * .25))
    rows.sort(key=lambda t: -t[2])
    for i, (x, y, q) in enumerate(rows):
        f = i / len(rows)
        if r.random() < .12:                                          # a bud or a young bronze leaf between them
            c.blade(x, y, r.random() * 6.283, R * 1.3, R * .5, 'cherry', .22, r.random(), drop=.12); continue
        flower(c, x, y, R * (.82 + r.random() * .36), .52 + .20 * f + r.normal() * .04, r.random())
    return c.done()


def bloom_twig(seed, R=.052):
    """A thin dark twig, blossom in clusters along it."""
    c = Cell(seed); r = c.r; pts = [(0., -.47)]; a = math.pi / 2 + r.normal() * .06
    for i in range(26): a += r.normal() * .055; pts.append((pts[-1][0] + math.cos(a) * .035, pts[-1][1] + math.sin(a) * .035))
    ways = [pts]
    for f, sg in ((8, 1), (14, -1)):
        q = [pts[f]]; b = math.pi / 2 - sg * .8
        for i in range(9): b += sg * .045 + r.normal() * .05; q.append((q[-1][0] + math.cos(b) * .032, q[-1][1] + math.sin(b) * .032))
        ways.append(q)
    for w in ways:
        for i in range(len(w) - 1): t = .0095 * (1 - .7 * i / len(w)); c.stick(*w[i], *w[i + 1], t, t * .97, tone=.12)
    for w in ways:
        for i in range(3, len(w), 3 if w is pts else 2):
            x, y = w[i]
            for k in range(3 + int(r.random() * 3)):
                b = r.random() * 6.283; d = R * (.5 + r.random() * .9); fx, fy = x + math.cos(b) * d, y + math.sin(b) * d
                if max(abs(fx), abs(fy)) < .47 - R: flower(c, fx, fy, R * (.8 + r.random() * .35), .60 + r.normal() * .08, r.random())
    return c.done()


def fir_bough(seed, pairs=17, wide=.42, lean=0.):
    """A bough of a fir seen from above and outside: twigs left and right that lie forward, slim, with air between them, the longest near its foot; shorter ones upon them."""
    c = Cell(seed); r = c.r; bow = r.normal() * .04 + lean
    mid = lambda t: (bow * math.sin(t * 2.6), -.485 + t * .955)
    for i in range(20): a, b = mid(i / 20), mid((i + 1) / 20); c.stick(*a, *b, .0060 * (1 - i / 22), .0060 * (1 - (i + 1) / 22), tone=.24)
    rows = []
    for i in range(pairs):
        for sg in (-1, 1):
            t = .02 + .93 * ((i + (.5 if sg > 0 else 0) + r.normal() * .16) / pairs) ** .93; t = min(.96, max(.0, t))
            L = wide * (.40 + .60 * min(1, t / .20)) * (1 - t) ** .70 * (.76 + r.random() * .36) + .040; rows.append((t, sg, L))
    rows.sort()
    for t, sg, L in rows:                                              # a dark layer under it, so that one does not look through its middle
        if t < .90: c.comb(*mid(min(.95, t + .022)), math.pi / 2 - sg * (.92 - .40 * t + r.normal() * .08), min(L * .84, .40), .030, .17 + r.normal() * .03, r.random() * .5, bend=sg * .18, drop=.1, space=.017)
    for t, sg, L in rows:                                              # from the stem to the tip: the outer lie over the inner
        x, y = mid(t); a = math.pi / 2 - sg * (1.08 - .50 * t + r.normal() * .07); ex = x + math.cos(a) * L
        if abs(ex) > .474: L *= .474 / abs(ex) * .97
        tone = .36 + .20 * t + r.normal() * .06; bend = sg * (.20 + r.random() * .10)
        if L > .15:                                                    # its own side twigs lie under it
            for f, k in ((.26, -1), (.44, 1), (.60, -1)):
                q = .30 * L * (1 - f * .5); c.comb(x + math.cos(a + bend * f) * L * f, y + math.sin(a + bend * f) * L * f, a + k * .62 + bend, q, .0205, tone - .05, r.random(), bend=-k * .16, drop=.26, space=.016)
        c.comb(x, y, a, L, .0280, tone, r.random(), bend=bend, space=.0165)
    c.comb(*mid(.90), math.pi / 2 - bow, .085, .024, .62, .7, drop=.2, space=.0165)
    return c.done()


def fir_tongue(seed, count=15, wide=.30):
    """What hangs from a bough of a fir: a handful of slim twigs side by side, from one place down to points of unequal length; no rib, no leaf's outline."""
    c = Cell(seed); r = c.r; rows = []
    for i in range(count):
        f = (i + .5) / count * 2 - 1; f += r.normal() * .06; q = r.random()
        rows.append((q, f, .95 * (.34 + .66 * math.sqrt(max(0, 1 - f * f * .84))) * (.74 + .28 * r.random())))
    rows.sort()
    for deep in (1, 0):                                                # first the dark ones behind, then those in front
        for q, f, L in rows:
            if deep: L *= .90
            x, y = f * .115 + r.normal() * .012, -.475 + abs(f) * .05 + (.05 * q if not deep else 0); a = math.pi / 2 - f * (.40 + .10 * r.random()) - (.10 * r.normal() if deep else 0)
            L = min(L, (.474 - y) / max(.3, math.sin(a)), .47 / max(.05, abs(math.cos(a))) * .92); tone = (.15 + .05 * q) if deep else (.36 + .20 * q + r.normal() * .04); bend = f * .16
            if not deep and L > .5:
                for g, k in ((.30, 1), (.46, -1), (.62, 1), (.76, -1)): c.comb(x + math.cos(a + bend * g) * L * g, y + math.sin(a + bend * g) * L * g, a + k * .46, L * (.27 - .14 * g), .0215, tone - .03, r.random(), bend=-k * .14, drop=.24, space=.016)
            c.comb(x, y, a, L, .034 if deep else .0300, tone, r.random() * (.5 if deep else 1), bend=bend, drop=.10 if deep else .36, space=.0170, blunt=.50)
    return c.done()


def fir_curtain(seed, count=25):
    """What hangs from the whole length of a bough of a spruce: slim twigs side by side from one line down to points of unequal length."""
    c = Cell(seed); r = c.r; rows = []
    for i in range(count):
        f = (i + .5) / count * 2 - 1 + r.normal() * .02; rows.append((r.random(), f, (.27 + .33 * r.random() ** .8) * (1 - .30 * f * f)))
    rows.sort()
    for deep in (1, 0):
        for q, f, L in rows:
            x, y = max(-.44, min(.44, f * .43)), -.36 + r.normal() * .012 + abs(f) * .02; a = math.pi / 2 - f * .12 + r.normal() * .05; a = a if abs(x + math.cos(a) * L) < .46 else math.pi / 2
            tone = (.15 + .05 * q) if deep else (.36 + .20 * q + r.normal() * .04)
            if not deep and L > .34:
                for g, k in ((.34, 1), (.56, -1), (.74, 1)): c.comb(x + math.cos(a) * L * g, y + math.sin(a) * L * g, a + k * .42, L * (.24 - .12 * g), .0190, tone - .03, r.random(), bend=-k * .14, drop=.24, space=.016)
            c.comb(x, y, a, L * (.90 if deep else 1), .031 if deep else .0265, tone, r.random() * (.5 if deep else 1), bend=f * .06, drop=.10 if deep else .36, space=.0165, blunt=.50)
    return c.done()


def frond(seed, pairs=17, wide=.235):
    c = Cell(seed); r = c.r; bow = .05 * (1 if seed % 2 else -1)
    mid = lambda t: (bow * math.sin(t * 2.8), -.48 + t * .955)
    for i in range(22): a, b = mid(i / 22), mid((i + 1) / 22); c.stick(*a, *b, .0085 * (1 - i / 25), .0085 * (1 - (i + 1) / 25), tone=.40)
    for i in range(pairs):
        t = .10 + .88 * i / pairs
        for sg in (-1, 1):
            x, y = mid(t + (.012 if sg > 0 else 0)); L = wide * math.sin(math.pi * min(1, .20 + .80 * t)) ** .8 * (1.02 - .25 * t) * (.92 + r.random() * .16) + .016
            c.blade(x, y, math.pi / 2 - sg * (1.30 - .55 * t + r.normal() * .04), L, .046 * (1.1 - .6 * t), 'pinna', .46 + .20 * t + r.normal() * .05, r.random(), bend=sg * .10, drop=.26)
    return c.done()


# ---- bark: goes on over its edges on all four sides
def wave(cells_x, cells_y, seed, n=N):
    """Smooth noise that repeats after one cell of the sheet."""
    r = np.random.default_rng(seed); v = r.random((cells_y, cells_x)).astype(np.float32)
    x = np.arange(n) / n * cells_x; y = np.arange(n) / n * cells_y; i, j = x.astype(int), y.astype(int); f, g = x - i, y - j; f = f * f * (3 - 2 * f); g = (g * g * (3 - 2 * g))[:, None]
    a = v[j][:, i] * (1 - f) + v[j][:, (i + 1) % cells_x] * f; b = v[(j + 1) % cells_y][:, i] * (1 - f) + v[(j + 1) % cells_y][:, (i + 1) % cells_x] * f
    return a * (1 - g) + b * g


def plates(nx, ny, seed, stretch, warp=.0, n=N):
    """Cells of cracked bark: how near the next crack is (0 in it), and a number for every plate."""
    r = np.random.default_rng(seed); X, Y = np.meshgrid(np.arange(n) / n, np.arange(n) / n)
    if warp: X = X + warp * (wave(5, 3, seed + 1) - .5); Y = Y + warp * 1.6 * (wave(4, 4, seed + 2) - .5)
    best = np.full((n, n), 9., np.float32); second = best.copy(); num = np.zeros((n, n), np.float32)
    for j in range(ny):
        for i in range(nx):
            px, py, q = (i + .5 * (j % 2) + r.random() * .7) / nx, (j + r.random() * .8) / ny, r.random()
            dx = np.abs((X - px + .5) % 1 - .5) * nx; dy = np.abs((Y - py + .5) % 1 - .5) * ny * stretch; d = np.sqrt(dx * dx + dy * dy)
            near = d < best; second = np.where(near, best, np.minimum(second, d)); num = np.where(near, q, num); best = np.where(near, d, best)
    return second - best, num


def ease(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def marks(seed, count, wide, high, bow=.0):
    """Short level marks strewn over the bark, 1 in their middle; wide, high: from .. to, half sizes in cells."""
    r = np.random.default_rng(seed); X, Y = np.meshgrid(np.arange(N) / N, np.arange(N) / N); out = np.zeros((N, N))
    for _ in range(count):
        x, y, w, h, q = r.random(), r.random(), wide[0] + r.random() ** 1.6 * (wide[1] - wide[0]), high[0] + r.random() * (high[1] - high[0]), r.random() * 6.3
        dx = (X - x + .5) % 1 - .5; dy = (Y - y + .5) % 1 - .5 + bow * np.sin(dx * 9 + q); d = (np.abs(dx) / w) ** 2.2 + (np.abs(dy) / h) ** 2; out = np.maximum(out, np.clip(1.4 - d, 0, 1))
    return out


def lay_over(a, b, k=.06):
    """The higher of two surfaces, run together softly."""
    h = np.clip(.5 + .5 * (a - b) / k, 0, 1); return b * (1 - h) + a * h + k * h * (1 - h)


def ridges(seed, across, along, braid=.55, sharp=1.0, breaks=.5):
    """Bark that has split lengthwise: ridges that swing, part and run together again (a net of long meshes), broken across here and there. 0 in a furrow, 1 on a ridge."""
    e, q = plates(across, along, seed, .22, .16); e2, q2 = plates(across * 2 - 1, along * 2, seed + 40, .26, .12)
    h = ease(.0, .62 * sharp, e); fine = ease(.0, .42, e2); gap = ease(.34, .66, wave(across, along * 2 + 1, seed + 11)); h = h + (1 - h) * gap * breaks
    return h * (1 - braid * .35 * (1 - fine)), q * .65 + q2 * .35, fine


def relief(h, tone, wide=.64, high=.92, deep=.012):
    """R tone, G height, B and A its slope across and along (for a height of deep metres between furrow and ridge)."""
    n = h.shape[0]; dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * n / wide * deep; dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * .5 * n / high * deep
    return np.stack([np.clip(tone, 0, 1), np.clip(h, 0, 1), np.clip(.5 + dx * .5, 0, 1), np.clip(.5 + dy * .5, 0, 1)], -1)


def net(seed, nx, ny, cleft=.20, rough=1.0, jitter=.42, cracks=9., crack=.75, sway=1.0, even=None):
    """The bark of an old tree: ridges that part and join again like the meshes of a net (long lozenges), clefts between them, ragged edges; every ridge broken across into plates. -> height 0..1, a number for every plate.
    even: (from, to) metres: the clefts are as wide as that everywhere, also where one ridge ends above another (else they gape there, and from ten metres off the bark is spotted like a giraffe: main, 2026-12-30)."""
    r = np.random.default_rng(seed); X, Y = np.meshgrid(np.arange(N) / N, np.arange(N) / N)
    jag = (wave(46, 30, seed + 5) - .5) * .020 + (wave(96, 70, seed + 6) - .5) * .012; X2 = X + sway * .035 * (wave(5, 3, seed + 1) - .5) + rough * jag; Y2 = Y + sway * .05 * (wave(4, 4, seed + 2) - .5) + rough * (wave(60, 40, seed + 7) - .5) * .016
    best = np.full((N, N), 9.); second = best.copy(); num = np.zeros((N, N))
    for i in range(nx):
        up = .5 * (i % 2) + .45 * r.random()                           # every column stands at a height of its own: no level rows
        for j in range(ny):
            px = (i + .5 + (r.random() - .5) * jitter) / nx; py = (j + up + (r.random() - .5) * jitter * 1.2) / ny; q = r.random(); k = 1 + .30 * (r.random() - .5)
            dx = ((X2 - px + .5) % 1 - .5) * nx; dy = ((Y2 - py + .5) % 1 - .5) * ny; d = np.sqrt(dx * dx * 1.15 + dy * dy * .80) * k
            near = d < best; second = np.where(near, best, np.minimum(second, d)); num = np.where(near, q, num); best = np.where(near, d, best)
    e = second - best; wide = .6 + .9 * wave(7, 6, seed + 11)
    if even:
        # (how far it is to the cleft, in metres: what is left of the way, over how fast it grows; measured over a hand's breadth, so that the ragged edges stay)
        soft = lambda v: nd.gaussian_filter(np.abs(v), 4, mode='wrap'); gx = soft(np.roll(e, -1, 1) - e) * N / .64; gy = soft(np.roll(e, -1, 0) - e) * N / .92; steep = np.maximum(np.hypot(gx, gy), 2.5); far = e / steep * (1 + 1.4 * ease(.55, .95, gy / steep)); h = ease(even[0] * wide, even[1] * wide, far)
    else: h = ease(.03 * wide, .03 * wide + cleft, e)
    # broken across: every ridge by itself, some of the cracks only half through
    f = np.abs((Y2 * cracks + num * 7.3 + .35 * (wave(24, 5, seed + 13) - .5) + .5) % 1 - .5) * 2; gone = ease(.42, .60, wave(17, 9, seed + 14)); across = (1 - ease(.05, .17, f)) * gone
    return np.clip(h * (1 - crack * across), 0, 1), num


def bark(kind, seed):
    """Drawn as a hand would: a few large forms that follow the wood. What makes a kind is its relief; the shader lays light, line and moss into it."""
    fine = wave(44, 10, seed + 5) * .5 + wave(76, 20, seed + 6) * .5; big = wave(4, 3, seed + 3); r = np.random.default_rng(seed); X, Y = np.meshgrid(np.arange(N) / N, np.arange(N) / N)
    if kind == 'oak':                                                  # deep dark clefts, thin and long; between them flat ridges four to seven centimetres wide that run on up and down for half a metre before they part, seldom broken across
        h, q = net(seed, 10, 2, 0, 1.0, .62, 4., .42, 1.7, even=(.0022, .0135)); top = ease(.55, 1., h); h = np.clip(h * (.80 + .20 * q) + .10 * (fine - .5) * top, 0, 1)
        return relief(h, .42 + .24 * top + .16 * (q - .5) + .12 * (big - .5) + .12 * (wave(60, 26, seed + 9) - .5), deep=.026)
    if kind == 'dead':                                                 # weathered, split wide open
        h, q, f = ridges(seed, 5, 1, .75, .70, .22); return relief(h, .50 + .24 * (h - .5) + .14 * (q - .5) + .18 * (big - .5) + .10 * (fine - .5), deep=.026)
    if kind == 'lime':                                                 # the same, finer and flatter
        h, q = net(seed, 15, 2, 0, .8, .62, 4., .25, 1.6, even=(.0014, .0105)); h = np.clip(.34 + .66 * h * (.86 + .14 * q) + .06 * (fine - .5), 0, 1)
        return relief(h, .48 + .16 * (h - .7) + .12 * (q - .5) + .16 * (big - .5) + .10 * (wave(60, 26, seed + 9) - .5), deep=.015)
    if kind == 'old':                                                  # the foot of an old cherry: split upright into rough blocks that stand off
        h, q = net(seed, 13, 4, .30, 1.3, .60, 12., .85); h = np.clip(h * (.74 + .26 * q) + .12 * (fine - .5), 0, 1)
        return relief(h, .44 + .18 * (h - .5) + .22 * (q - .5) + .14 * (big - .5) + .12 * (wave(60, 26, seed + 9) - .5), deep=.022)
    if kind == 'fir':                                                  # grey shingles with round lower edges, each lying over the one below it; red-brown only in the gaps between them
        h = np.full((N, N), .20); tone = np.full((N, N), .86) + .10 * (fine - .5); rows, cols = 11, 9
        for j in range(rows * cols):                                   # from the lowest row up
            k = j // cols; w = .030 + .052 * r.random() ** 1.4; t = .046 + .050 * r.random(); x0 = (j % cols + .5 * (k % 2) + (r.random() - .5) * .75) / cols; y0 = 1 - (k + .5 + (r.random() - .5) * .8) / rows; q = r.random(); lean_ = (r.random() - .5) * .5
            dy = (Y - y0 + .5) % 1 - .5; dx = (X - x0 + .5) % 1 - .5 + lean_ * dy + .006 * np.sin(dy * 60 + q * 9); low = np.clip(dy / t, -1, 1); d = np.sqrt((np.abs(dx) / (w * (1.02 - .10 * low))) ** 2.6 + np.abs(dy / t) ** (3.2 if True else 2))
            inside = d < 1; edge = (d >= 1) & (d < 1.12 + .10 * q) & (low > .05 - .5 * q); body = .56 + .30 * np.clip(.5 + .5 * low, 0, 1) + .10 * (q - .5) - .10 * ease(.80, 1.0, d) + .10 * (fine - .5)
            h = np.where(inside, body, np.where(edge, np.minimum(h, .08 + .26 * (1 - q)), h)); tone = np.where(inside, np.clip(.44 + .26 * (q - .5) + .14 * (fine - .5) + .10 * low, 0, .70), tone)
        return relief(h, tone, deep=.016)
    if kind == 'birch':                                                # paper white, level dark dashes, black splits
        dash = marks(seed + 1, 40, (.03, .18), (.0045, .0095), .005); scar = np.zeros((N, N))
        for _ in range(4):
            x, y, w = r.random(), r.random(), .06 + .06 * r.random(); dx, dy = (X - x + .5) % 1 - .5, (Y - y + .5) % 1 - .5; d = np.abs(dx) / w + np.abs(dy + dx * dx * 4 - .01) / (w * .50); scar = np.maximum(scar, np.clip(1.6 - d * 1.2, 0, 1))
        curl = wave(3, 9, seed + 2); h = np.clip(.86 - .86 * scar - .78 * dash + .10 * (curl - .5), 0, 1); return relief(h, .60 + .14 * (wave(4, 9, seed) - .5) + .05 * (fine - .5) - .10 * np.maximum(dash, scar), deep=.007)
    if kind == 'cherry':                                               # lenses of ochre cork with a dark rim, a finger to a hand long, in loose level rows; between them silky grey bark, drawn upright in fine streaks
        band = np.zeros((N, N)); rim = np.zeros((N, N)); y0 = 0.
        while y0 < .985:
            y0 += .018 + r.random() ** 1.6 * .075; full = r.random(); x = r.random(); left = r.random() ** .5 * (1.0 if full > .25 else .4)
            while left > .02:
                kindof = r.random(); w = (.050 + .065 * r.random()) if kindof < .22 else (.007 + .010 * r.random()) if kindof < .55 else (.020 + .026 * r.random()); gap = (.006 + .02 * r.random()) if r.random() < .45 else (.05 + .24 * r.random() ** 1.3)
                cx = x + w; bow = (r.random() - .5) * .014; t = .0030 + min(w, .05) * .058 + r.random() * .0014; yy = y0 + (r.random() - .5) * .014
                dx = (X - cx + .5) % 1 - .5; dy = (Y - yy + .5) % 1 - .5 + bow * np.cos(np.clip(dx / w, -2, 2) * 1.5) + .0022 * (wave(50, 12, seed + 15) - .5); d = np.abs(dx / w) ** (2.0 if w < .04 else 3.2) + (dy / t) ** 2
                band = np.maximum(band, np.clip(1.45 - d * 1.1, 0, 1)); rim = np.maximum(rim, np.clip(1 - np.abs(np.sqrt(d) - 1.28) / .42, 0, 1)); x += 2 * w + gap; left -= 2 * w + gap
        silk = wave(60, 5, seed + 2) * .6 + wave(110, 9, seed + 4) * .4; ring = marks(seed + 2, 5, (.14, .40), (.0030, .0048), .006); rim = rim * (band < .30)
        h = np.clip(.62 + .30 * band - .46 * rim + .14 * (silk - .5) - .45 * ring, 0, 1); tone = .44 + .20 * (silk - .5) + .20 * (big - .5) - .10 * ring
        return relief(h, np.where(band > .30, .82 + .18 * band, np.clip(tone, 0, .70)), deep=.009)
    if kind == 'beech':                                                # smooth; closed scars like eyes, fine level wrinkles round them, pale clouds of lichen
        eye = np.zeros((N, N)); fold = np.zeros((N, N))
        for x, y, w in ((.22, .24, .075), (.70, .66, .095), (.47, .90, .045), (.90, .30, .050)):
            dx = (X - x + .5) % 1 - .5; dy = (Y - y + .5) % 1 - .5; d = np.hypot(dx / w, (dy + dx * dx * 2.2) / (w * .40)); eye = np.maximum(eye, np.clip(1 - np.abs(d - .72) / .26, 0, 1)); eye = np.maximum(eye, np.clip(1.1 - d * 2.6, 0, 1))
            f = np.exp(-(dx / (w * 1.7)) ** 2 - (dy / (w * .95)) ** 2); fold = np.maximum(fold, f * (.5 + .5 * np.cos((np.abs(dy) + dx * dx * 2.0 + .020 * (wave(9, 7, seed + 21) - .5)) / .030 * 2 * np.pi)) ** 3 * (d > 1.05) * ease(.30, .62, wave(7, 9, seed + 22)))
        line = marks(seed + 1, 46, (.02, .12), (.0024, .0038), .007); cloud = ease(.52, .66, wave(5, 5, seed + 9) * .7 + wave(13, 13, seed + 10) * .3)
        h = np.clip(.72 - .50 * eye - .24 * fold - .22 * line + .05 * (wave(9, 9, seed + 12) - .5), 0, 1); return relief(h, .50 + .20 * cloud + .10 * (big - .5) - .10 * eye, deep=.006)
    raise ValueError(kind)


def rings(seed):
    """Wood where it broke: year rings, cracks, darker towards the bark."""
    r = np.random.default_rng(seed); X, Y = np.meshgrid(np.arange(N) / N - .5, np.arange(N) / N - .5); a = np.arctan2(Y, X); d = np.hypot(X, Y) * 2
    w = d * (1 + .05 * np.sin(a * 3 + 1) + .03 * np.sin(a * 7)) + .03 * wave(6, 6, seed); ring = .5 + .5 * np.sin(w * 78); crack = np.zeros((N, N))
    for k in range(9): b = r.random() * 6.283; q = np.abs(np.angle(np.exp(1j * (a - b)))) * d; crack = np.maximum(crack, np.clip(1 - q / .018, 0, 1) * (d > .12 + r.random() * .3))
    tone = .60 + .12 * ring - .42 * crack - .30 * np.clip(d - .80, 0, .2) / .2 + .10 * (wave(40, 40, seed + 1) - .5)
    return np.stack([np.clip(tone, 0, 1), np.clip(.6 + .2 * ring - .5 * crack, 0, 1), np.clip(wave(5, 5, seed + 2) * .8, 0, 1), np.full((N, N), .1)], -1)


RECIPES = {
    'rings': lambda: rings(71),
    'oak-a': lambda: bunch(1, 'oak', .165, .100, 230),
    'oak-b': lambda: spray(2, 'oak', .200, .120, 7),
    'lime-a': lambda: bunch(3, 'lime', .140, .124, 230),
    'lime-b': lambda: spray(4, 'lime', .175, .155, 7),
    'birch-a': lambda: bunch(5, 'birch', .100, .080, 330, open_=.40),
    'birch-b': lambda: spray(15, 'birch', .125, .100, 11, spread=.80),
    'beech-a': lambda: bunch(6, 'beech', .150, .090, 250, open_=.20),
    'beech-b': lambda: spray(16, 'beech', .185, .110, 8, spread=.85),
    'bloom-a': lambda: bloom(21, 92),
    'bloom-b': lambda: bloom_twig(22),
    'fir-a': lambda: fir_tongue(34),
    'fir-b': lambda: fir_bough(31),
    'fir-c': lambda: fir_curtain(36),
    'bush-a': lambda: bunch(41, 'hazel', .125, .088, 330, open_=.35, tones=(.40, .68)),
    'bush-b': lambda: spray(42, 'hazel', .135, .096, 11, spread=.78),
    'fern-a': lambda: frond(51),
    'fern-b': lambda: frond(52, pairs=15, wide=.26),
    'bark-oak': lambda: bark('oak', 61), 'bark-lime': lambda: bark('lime', 62), 'bark-birch': lambda: bark('birch', 63),
    'bark-fir': lambda: bark('fir', 64), 'bark-cherry': lambda: bark('cherry', 65), 'bark-dead': lambda: bark('dead', 66),
    'bark-beech': lambda: bark('beech', 67), 'bark-old': lambda: bark('old', 68),
    'leaves': lambda: crowd(7, 'oak', .165, .100, 260, tones=(.36, .64)),
    'twigs': lambda: twigs(81),
}


def cell(name, folder):
    q = RECIPES[name]()
    (np.clip(q, 0, 1) * 255 + .5).astype(np.uint8).tofile(folder + '/' + name + '.rgba')
    return q


ORDER = ['oak-a', 'oak-b', 'lime-a', 'lime-b', 'birch-a', 'birch-b', 'beech-a', 'beech-b', 'bloom-a', 'bloom-b', 'fir-a', 'fir-b', 'bush-a', 'bush-b',
         'fern-a', 'fern-b', 'leaves', 'rings', 'bark-oak', 'bark-lime', 'bark-birch', 'bark-fir', 'bark-cherry', 'bark-dead', 'bark-beech', 'bark-old', 'fir-c', 'twigs']   # trees-grow.js CELLS


def pack(folder, out, quality=92):
    """All cells into one picture: every cell twice side by side, first tone/leaf/thickness as red/green/blue, then the outline as grey (a picture with
    real transparency would lose the numbers under it)."""
    across = 4; rows = -(-len(ORDER) // across); sheet = np.zeros((rows * N, across * 2 * N, 3), np.uint8); missing = []
    for i, name in enumerate(ORDER):
        f = folder + '/' + name + '.rgba'
        try: q = np.fromfile(f, dtype=np.uint8).reshape(N, N, 4)
        except FileNotFoundError: missing.append(name); q = np.zeros((N, N, 4), np.uint8) + np.array([128, 128, 64, 255], np.uint8)
        y, x = (i // across) * N, (i % across) * 2 * N
        sheet[y:y + N, x:x + N] = q[..., :3]; sheet[y:y + N, x + N:x + 2 * N] = q[..., 3:]
    Image.fromarray(sheet).save(out, quality=quality, method=6)
    import os
    print(out, sheet.shape, os.path.getsize(out) // 1024, 'KB', 'not painted yet: ' + ' '.join(missing) if missing else '')


if __name__ == '__main__':
    # paint.py <folder> <name>...           paints these cells into <folder>/<name>.rgba
    # paint.py <folder> --pack <file.webp>  puts all cells of the folder into one picture
    import time, os
    folder = sys.argv[1]; os.makedirs(folder, exist_ok=True)
    if len(sys.argv) > 3 and sys.argv[2] == '--pack': pack(folder, sys.argv[3]); sys.exit()
    names = sys.argv[2:] or list(RECIPES)
    for n in names:
        t0 = time.time(); cell(n, folder); print(n, round(time.time() - t0, 1), 's', flush=True)
