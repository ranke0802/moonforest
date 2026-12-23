"""The wagon's one texture, drawn in code: python3 paint.py OUT.png

The game's hand-painted look: wide flat fields of colour, a few strands of grain that swell and die away, a light line along
the upper edge of every board and a dark one along the lower. Rows repeat along their length. Drawn at twice the size.
"""
import os, sys
import numpy as np, cv2
from scipy.ndimage import map_coordinates
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atlas import A
from shapes import SIZE
K = 2
def noise(h, w, cy, cx, r, y=None, x=None):
    """Smooth noise -1..1, repeating along x: cy by cx cells over the picture (or at places y, x given in cells)."""
    g = r.uniform(-1, 1, (int(cy) + 5, int(cx))); yy, xx = np.mgrid[0:h, 0:w] if y is None else (None, None)
    y = yy * cy / h if y is None else y; x = xx * cx / w if x is None else x
    g = np.concatenate([g, g, g], 1); return map_coordinates(g, [np.clip(y + 2, 0, cy + 4), x + cx], order=3, mode='nearest', prefilter=True) * 1.25
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (np.asarray(b, float) - a) * (t[..., None] if np.ndim(t) else t)
def flat(x, levels, soft=.10):
    """Broad fields: the noise in a few even tones with a short painted edge between them."""
    y = (x + 1) / 2 * levels; i = np.floor(y); f = y - i; return (i + step(.5 - soft * 2.5, .5 + soft * 2.5, f)) / levels * 2 - 1
def warm(c, k):
    """Lighter toward straw, darker toward red umber."""
    c = np.array(c, float); return np.clip(c * k * (np.array([1.01, 1.02, .96]) if k > 1 else np.array([1.02, .975, .975])), 0, 255)
def cloth(c, k):
    """Cloth: lighter toward white, darker toward a greyed rose brown."""
    c = np.array(c, float); return np.clip(c * k * (np.array([1., 1.003, 1.01]) if k > 1 else np.array([1.005, .975, .965]) ** (1 + (1 - k) * 2)), 0, 255)

def wood(h, w, base, seed, lines=6, amp=1.0, knots=2, contrast=1.0):
    r = np.random.default_rng(seed); yy, xx = np.mgrid[0:h, 0:w].astype(float); v = yy / h; u = xx / w; px = h / 132 / K
    g = v * lines + amp * .55 * noise(h, w, 1.2, 7, r) + amp * .22 * noise(h, w, 2, 19, r); eyes = []
    for i in range(knots):
        ku, kv = (i + r.uniform(.2, .8)) / knots, r.uniform(.32, .68); dx = (u - ku + .5) % 1 - .5; dx *= w / h; dy = v - kv; q = np.sqrt((dx / .55) ** 2 + (dy / .20) ** 2); g += r.choice([-1, 1]) * 1.05 * np.exp(-q * q * 1.6) * np.sign(dy + 1e-9) * np.minimum(1, np.abs(dy) * 9); eyes.append((dx, dy, r.uniform(.55, .85)))
    tone = flat(.75 * noise(h, w, 2, 5, r, y=np.clip(g * .30, 0, 3), x=u * 5) + .45 * noise(h, w, 3, 13, r), 4, .09)
    c = np.ones((h, w, 3)) * np.array(base, float); hi, lo = warm(base, 1.10), warm(base, .885); c = np.where(tone[..., None] > 0, mix(c, hi, np.clip(tone, 0, 1) * contrast), mix(c, lo, np.clip(-tone, 0, 1) * contrast))
    gy, gx = np.gradient(g); grad = np.maximum(np.hypot(gx, gy), .25 * lines / h)
    def strands(shift, thick, share, freq, seed_):
        q = np.random.default_rng(seed_); level = np.round(g + shift); d = np.abs(g + shift - level) / grad; m = np.zeros((h, w))
        for l in np.unique(level): along = noise(1, w, 1, freq, q)[0] - (1 - 2 * share) ; m = np.where(level == l, step(-.8 * K, .8 * K, np.clip(along * 2.2, 0, 1)[None, :] * thick * K * (.6 + .8 * px) - d) * (along > 0)[None, :], m)
        return m
    fine = np.maximum(strands(.27, 1.0, .46, 11, seed + 5), strands(.74, .9, .42, 14, seed + 8)); main = strands(0, 1.55, .44, 9, seed + 6); crack = strands(.52, 1.7, .13, 7, seed + 7)
    lit = lambda m, n: np.maximum(0, np.roll(m, n * K, 0) - m)
    c = mix(c, warm(base, .80), fine * .50 * contrast); c = mix(c, warm(base, 1.22), lit(main, 2) * .55 * contrast); c = mix(c, warm(base, .66), main * .70 * contrast); c = mix(c, warm(base, 1.25), lit(crack, 2) * .65); c = mix(c, warm(base, .42), crack * .82)
    for dx, dy, s in eyes:
        q = np.sqrt((dx / (.20 * s)) ** 2 + (dy / (.115 * s)) ** 2) * (1 + .10 * np.sin(3 * np.arctan2(dy, dx) + s * 9)); c = mix(c, warm(base, .74), step(1.25, .85, q) * .8); c = mix(c, warm(base, .56), step(.80, .60, q) * .9); c = mix(c, warm(base, .42), step(.42, .25, q) * .9); c = mix(c, warm(base, 1.14), step(1.36, 1.2, q) * step(1.05, 1.15, q) * (dy > 0) * .5)
    # the edges: worn light above, dark below
    n1 = noise(1, w, 1, 37, r)[0]; n2 = noise(1, w, 1, 71, r)[0]; n3 = noise(1, w, 1, 23, r)[0]; n4 = noise(1, w, 1, 190, r)[0]
    top = .058 + .020 * n1 + .012 * n2; c = mix(c, warm(base, 1.30), step(.012, -.012, v - top[None, :]) * .92); c = mix(c, warm(base, 1.14), step(.014, -.014, v - (top + .030 + .03 * np.clip(n3, 0, 1))[None, :]) * .45)
    chip = np.clip(n4 * 1.7 - 1.05, 0, 1); c = mix(c, warm(base, .88), step(.012, -.012, v - (top * 1.2 * chip ** .7)[None, :]) * (chip > 0)[None, :] * .6)
    low = .945 - .014 * n1 - .010 * n2; c = mix(c, warm(base, .80), step(-.09, .02, v - low[None, :]) * .75); c = mix(c, warm(base, .50), step(-.010, .010, v - low[None, :]) * .95); c = mix(c, warm(base, .72), step(.976, .986, v) * .5)
    return c

def stroke(shape, pts, thick):
    """A brush stroke that swells and dies away: a mask."""
    m = np.zeros(shape, np.uint8); p = np.array(pts, float); t = np.linspace(0, 1, 40)[:, None]
    q = (1 - t) ** 3 * p[0] + 3 * t * (1 - t) ** 2 * p[1] + 3 * t * t * (1 - t) * p[2] + t ** 3 * p[3]
    for i in range(39): s = (i + .5) / 39; k = max(1, int(round(thick * np.sin(np.pi * min(1, s * 1.0) ** .7) ** .8))); cv2.line(m, tuple(int(x * 16) for x in q[i]), tuple(int(x * 16) for x in q[i + 1]), 255, k, cv2.LINE_AA, 4)
    return m.astype(np.float32) / 255
def fold(c, pts, thick, depth, soft, side, base):
    """A fold in cloth: one crisp side, one that melts, a light lip on the crisp side."""
    h, w = c.shape[:2]; m = stroke((h, w), pts, thick); b = cv2.GaussianBlur(m, (0, 0), soft); n = np.array([-(pts[3][1] - pts[0][1]), pts[3][0] - pts[0][0]], float); n = n / np.linalg.norm(n) * side
    move = lambda q, k: cv2.warpAffine(q, np.float32([[1, 0, n[0] * k], [0, 1, n[1] * k]]), (w, h)); keep = 1 - np.clip(cv2.GaussianBlur(move(np.maximum(m, move(m, -thick)), -thick * .9), (0, 0), 1.5 * K) * 1.6, 0, 1)
    c = mix(c, cloth(base, 1.09), np.clip(move(cv2.GaussianBlur(m, (0, 0), 3 * K), -thick * 1.5) * depth, 0, 1) * .75); c = mix(c, cloth(base, .84), np.clip(move(b, soft * .7) * 2.4 * depth, 0, .85) * keep); return mix(c, cloth(base, .70), np.clip(cv2.GaussianBlur(m, (0, 0), 1.2 * K) * depth, 0, .8))
def stitches(c, a, b, color, light, gap=11, long_=6.5, thick=1.5):
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); d = (b - a) / L; m = np.zeros(c.shape[:2], np.uint8); s = 3. * K
    while s + long_ * K < L: p, q = a + d * s, a + d * (s + long_ * K); cv2.line(m, tuple(int(x * 16) for x in p), tuple(int(x * 16) for x in q), 255, int(thick * K), cv2.LINE_AA, 4); s += gap * K
    m = m.astype(np.float32) / 255; c = mix(c, light, np.maximum(0, np.roll(m, -K, 0) - m) * .7); return mix(c, color, m * .9)

def canvas(h, w):
    r = np.random.default_rng(31); base = (232, 221, 200); yy, xx = np.mgrid[0:h, 0:w].astype(float); v, u = yy / h, xx / w; c = np.ones((h, w, 3)) * np.array(base, float)
    tone = flat(.8 * noise(h, w, 2, 6, r) + .35 * noise(h, w, 4, 15, r) - .55 * (1 - np.abs(v - .5) * 2) ** 1.2 + .25, 4, .10); c = np.where(tone[..., None] > 0, mix(c, cloth(base, 1.06), np.clip(tone, 0, 1)), mix(c, cloth(base, .905), np.clip(-tone, 0, 1)))
    # over the bows (the row's upper and lower edge) it is stretched: light on the bow, a soft hollow beside it
    for e in (v, 1 - v): c = mix(c, cloth(base, .86), np.exp(-((e - .115 - .02 * noise(1, w, 1, 9, r)[0][None, :]) / .035) ** 2) * .62); c = mix(c, cloth(base, 1.085), step(.085, .035, e + .012 * noise(1, w, 1, 31, r)[0][None, :]) * .85)
    # drawn from the ties up into the cloth, and from bow to bow
    for end in (0, 1):
        X = lambda x: x * w if end == 0 else (1 - x) * w
        for y0, y1, x1, t, d in ((.08, .47, .135, 12, .80), (.92, .56, .150, 12, .75), (.12, .30, .215, 10, .60), (.88, .70, .235, 10, .60), (.34, .43, .095, 7, .50), (.67, .60, .085, 7, .50)):
            y0 += r.uniform(-.02, .02); fold_ = [(X(.012), y0 * h), (X(x1 * .35), (y0 + (y1 - y0) * .15) * h), (X(x1 * .7), (y0 + (y1 - y0) * .55) * h), (X(x1), y1 * h)]; c = fold(c, fold_, t * K * .55, d, 13 * K, 1 if y0 < .5 else -1, base)
    for i in range(7):
        x = (.20 + .60 * (i + r.uniform(.25, .75)) / 7) * w; s = 1 if i % 2 else -1; at = lambda q: (q if s > 0 else 1 - q) * h; lean = r.uniform(.03, .06) * w * r.choice([-1, 1]); far = r.uniform(.42, .62)
        c = fold(c, [(x, at(.07)), (x + lean * .15, at(.07 + far * .35)), (x + lean * .5, at(.07 + far * .7)), (x + lean, at(.07 + far))], 5 * K, r.uniform(.40, .60), 15 * K, 1 if lean > 0 else -1, base)
    # a seam from hem to hem
    y = .305 * h; line = np.exp(-((yy - y) / (1.1 * K)) ** 2); c = mix(c, cloth(base, .90), np.exp(-((yy - y - 5 * K) / (4 * K)) ** 2) * .5); c = mix(c, cloth(base, .66), line * .85); c = mix(c, cloth(base, 1.1), np.exp(-((yy - y + 2.5 * K) / (1.2 * K)) ** 2) * .8)
    for q in (-6, 6): c = stitches(c, (0, y + q * K), (w, y + q * K), cloth(base, .66), cloth(base, 1.1), 10, 5.5, 1.2)
    # road dust near the hems
    e = np.minimum(u, 1 - u) + .016 * noise(h, w, 3, 40, r); c = c * (1 - .10 * step(.085, .045, e)[..., None] * np.array([.6, 1., 1.6])); c = c * (1 - .10 * step(.040, .012, e)[..., None] * np.array([.6, 1., 1.6])); return c

def hem(h, w):
    r = np.random.default_rng(41); base = (206, 190, 163); yy = np.mgrid[0:h, 0:w][0] / h; c = np.ones((h, w, 3)) * np.array(base, float); t = flat(noise(h, w, 1.5, 30, r), 3); c = np.where(t[..., None] > 0, mix(c, cloth(base, 1.09), np.clip(t, 0, 1)), mix(c, cloth(base, .90), np.clip(-t, 0, 1)))
    c = mix(c, cloth(base, 1.2), step(.16, .10, yy) * .8); c = mix(c, cloth(base, .58), np.exp(-((yy - .20) / .035) ** 2) * .85); c = mix(c, cloth(base, .62), step(.86, .94, yy) * .85); c = stitches(c, (0, .36 * h), (w, .36 * h), cloth(base, .5), cloth(base, 1.2), 12, 7, 1.6); return stitches(c, (0, .74 * h), (w, .74 * h), cloth(base, .5), cloth(base, 1.2), 12, 7, 1.6)
def rope(h, w):
    base = (196, 160, 104); yy, xx = np.mgrid[0:h, 0:w].astype(float); n = round(w / (22 * K)); s = (xx / w * n + .9 * np.sin((yy / h - .5) * 2.6) * .8) % 1; c = np.ones((h, w, 3)) * np.array(base, float); c = mix(c, warm(base, 1.18), np.exp(-((s - .38) / .17) ** 2)); c = mix(c, warm(base, .52), step(.80, .92, s) + step(.10, .0, s)); c = mix(c, warm(base, .70), step(.68, .95, yy / h) * .7); return mix(c, warm(base, 1.12), step(.22, .08, yy / h) * .3)
def leather(h, w):
    r = np.random.default_rng(43); base = (104, 66, 42); yy = np.mgrid[0:h, 0:w][0] / h; c = np.ones((h, w, 3)) * np.array(base, float); t = flat(noise(h, w, 1.5, 24, r), 3); c = np.where(t[..., None] > 0, mix(c, warm(base, 1.14), np.clip(t, 0, 1)), mix(c, warm(base, .85), np.clip(-t, 0, 1))); c = mix(c, warm(base, 1.5), step(.16, .08, yy) * .8); c = mix(c, warm(base, .5), step(.84, .93, yy) * .9)
    for y in (.27, .73): c = stitches(c, (0, y * h), (w, y * h), (178, 142, 98), warm(base, .6), 10, 5, 1.1)
    return c
def iron(h, w, edges=True):
    r = np.random.default_rng(47); base = np.array([88., 91., 103.]); yy = np.mgrid[0:h, 0:w][0] / h; c = np.ones((h, w, 3)) * base; t = flat(.7 * noise(h, w, 2, 22 if edges else 3, r) + .5 * noise(h, w, 4, 60 if edges else 5, r), 4); c = np.where(t[..., None] > 0, mix(c, base * 1.13, np.clip(t, 0, 1)), mix(c, base * .86, np.clip(-t, 0, 1)))
    rust = step(.45, .7, noise(h, w, 3, 34 if edges else 4, r)); c = mix(c, (104, 84, 78), rust * .4)
    if edges: n = noise(1, w, 1, 80, r)[0][None, :]; c = mix(c, (150, 157, 173), step(.02, -.02, yy - .11 - .03 * n) * .9); c = mix(c, base * .42, step(-.02, .02, yy - .89 - .02 * n) * .9)
    return c
def blanket(h, w):
    r = np.random.default_rng(53); base = (222, 214, 196); yy, xx = np.mgrid[0:h, 0:w].astype(float); c = np.ones((h, w, 3)) * np.array(base, float); t = flat(noise(h, w, 2, 16, r) , 3); c = np.where(t[..., None] > 0, mix(c, cloth(base, 1.05), np.clip(t, 0, 1)), mix(c, cloth(base, .88), np.clip(-t, 0, 1)))
    s = (xx / w * 8) % 1 + .004 * np.sin(yy / h * 20); 
    for a, b, k in ((.30, .36, .55), (.39, .45, .72), (.48, .54, .55), (.90, .925, .66)): c = mix(c, cloth(base, k), step(a - .004, a + .004, s) * step(b + .004, b - .004, s) * .9)
    c = mix(c, cloth(base, 1.12), step(.09, .04, yy / h) * .7); return mix(c, cloth(base, .62), step(.90, .97, yy / h) * .8)
def burlap(h, w):
    r = np.random.default_rng(59); base = (194, 166, 122); yy, xx = np.mgrid[0:h, 0:w].astype(float); v, u = yy / h, xx / w; c = np.ones((h, w, 3)) * np.array(base, float); t = flat(noise(h, w, 3, 4, r) + .3 * noise(h, w, 6, 9, r), 4); c = np.where(t[..., None] > 0, mix(c, cloth(base, 1.10), np.clip(t, 0, 1)), mix(c, cloth(base, .87), np.clip(-t, 0, 1)))
    for i in range(14): x = (i + r.uniform(.15, .85)) / 14 * w; l = r.choice([.18, .26, .44, .58]) * r.uniform(.9, 1.1); c = fold(c, [(x, .06 * h), (x + r.uniform(-.01, .01) * w, l * .35 * h), (x + r.uniform(-.03, .03) * w, l * .7 * h), (x + r.uniform(-.05, .05) * w, l * h)], r.uniform(4, 6) * K, r.uniform(.55, .85), 12 * K, r.choice([-1, 1]), base)
    for i in range(6): x = (i + r.uniform(.2, .8)) / 6 * w; s = r.choice([-1, 1]); y = r.uniform(.50, .62); c = fold(c, [(x, y * h), (x + s * .03 * w, (y + .10) * h), (x + s * .04 * w, (y + .20) * h), (x + s * .02 * w, (y + .32) * h)], 4 * K, .38, 14 * K, s, base)
    weave = (np.sin(xx * np.pi / (3 * K)) * np.sin(yy * np.pi / (3 * K))); c *= (1 + .035 * weave)[..., None]; x = .10 * w; c = mix(c, cloth(base, .55), np.exp(-((xx - x) / (1.3 * K)) ** 2) * .8)
    for y in np.arange(.08, .95, .042): cv2.line(c, (int(x - 6 * K), int(y * h)), (int(x + 6 * K), int(y * h + 5 * K)), tuple(float(q) for q in cloth(base, .5)), int(1.6 * K), cv2.LINE_AA)
    return mix(c, cloth(base, .72), step(.86, 1.0, v) * .7)
def end(h, w, seed, base=(186, 142, 95)):
    r = np.random.default_rng(seed); yy, xx = np.mgrid[0:h, 0:w].astype(float); cx, cy = r.uniform(.3, .7) * w, (.5 if h == w else r.uniform(.9, 1.2)) * h; d = np.hypot(xx - cx, yy - cy) / (13 * K); an = np.arctan2(yy - cy, xx - cx); d = d + .35 * noise(h, w, 4, 4, r) + .12 * np.sin(an * 5); c = np.ones((h, w, 3)) * np.array(base, float)
    t = flat(noise(h, w, 3, 3, r), 3); c = np.where(t[..., None] > 0, mix(c, warm(base, 1.08), np.clip(t, 0, 1)), mix(c, warm(base, .88), np.clip(-t, 0, 1))); f = np.abs(d - np.round(d)); ring = step(.17, .07, f) * (.55 + .45 * np.sin(np.round(d) * 2.4)); c = mix(c, warm(base, .74), ring * .7)
    for i in range(7): a = r.uniform(0, 6.28); l0, l1 = r.uniform(5, 25) * K, r.uniform(40, 110) * K; m = stroke((h, w), [(cx + np.cos(a) * l0, cy + np.sin(a) * l0), (cx + np.cos(a) * (l0 * .6 + l1 * .4), cy + np.sin(a) * (l0 * .6 + l1 * .4)), (cx + np.cos(a + .04) * (l0 * .3 + l1 * .7), cy + np.sin(a + .04) * (l0 * .3 + l1 * .7)), (cx + np.cos(a) * l1, cy + np.sin(a) * l1)], 3.2 * K); c = mix(c, warm(base, .42), m * .9)
    return c
def bolt(h, w):
    yy, xx = np.mgrid[0:h, 0:w].astype(float); x, y = xx / w * 2 - 1, yy / h * 2 - 1; an = np.degrees(np.arctan2(y, x)); base = np.array([98., 101., 117.]); c = np.ones((h, w, 3)) * base; c = mix(c, base * 1.62, step(-150, -140, an) * step(-28, -40, an)); c = mix(c, base * 1.12, ((an > 145) | (an < -145)).astype(float)); c = mix(c, base * .50, step(30, 42, an) * step(150, 138, an)); r = np.hypot(x, y); c = mix(c, base * .42, step(.93, 1.02, r) * .8); return mix(c, base * 1.95, step(.20, .10, np.hypot(x + .10, y + .22)) * .9)
def glass(h, w):
    yy, xx = np.mgrid[0:h, 0:w].astype(float); x, y = xx / w * 2 - 1, yy / h * 2 - 1; c = np.ones((h, w, 3)) * np.array([238., 178., 88.]); d = np.hypot(x * 1.2, (y - .15) * .95); c = mix(c, (255, 222, 140), step(.95, .55, d)); c = mix(c, (255, 247, 212), step(.46, .28, np.hypot(x * 1.7, (y - .2) * .8))); return mix(c, (170, 104, 48), step(.80, .96, np.abs(y)) * .7)
def roll(h, w):
    yy, xx = np.mgrid[0:h, 0:w].astype(float); x, y = xx / w * 2 - 1, yy / h * 2 - 1; base = (222, 214, 196); q = np.hypot(x, y) * 5.2 + np.arctan2(y, x) / (2 * np.pi); f = np.abs(q - np.round(q)); c = np.ones((h, w, 3)) * np.array(base, float) * .93; c = mix(c, warm(base, 1.06), step(.25, .45, f)); return mix(c, warm(base, .45), step(.16, .08, f) * .9)

def staves(h, w):
    """Seven boards standing side by side, darker where they meet."""
    out = []
    for i in range(7): r = np.random.default_rng(90 + i); k = 1 + r.uniform(-.09, .09); t = wood(w // 7, h, np.array((142, 105, 74)) * k, 400 + i, 3, .7, 0); out.append(t)
    return cv2.resize(np.rot90(np.concatenate(out, 0)).copy(), (w, h), interpolation=cv2.INTER_AREA)
def link(h, w):
    yy, xx = np.mgrid[0:h, 0:w].astype(float); x, y = xx / w * 2 - 1, yy / h * 2 - 1; base = np.array([104., 107., 121.]); c = np.ones((h, w, 3)) * base; r = np.sqrt((x / .70) ** 2 + (y / .46) ** 2); c = mix(c, base * 1.45, step(-.45, -.80, y) * .9); c = mix(c, base * .55, step(.45, .85, y) * .9); return mix(c, (30, 25, 26), step(1.08, .92, r))

def paint():
    im = np.zeros((SIZE, SIZE, 3)); im[:] = (110, 78, 48)
    def row(s, pic): h, w = pic.shape[:2]; p = cv2.resize(pic.astype(np.float32), (SIZE, s.bottom - s.top), interpolation=cv2.INTER_AREA); im[s.top:s.bottom] = p; im[max(0, s.top - 4):s.top] = p[0]; im[s.bottom:s.bottom + 4] = p[-1]
    def tile(t, pic):
        x, y, w, h = t.box; p = cv2.resize(pic.astype(np.float32), (w, h), interpolation=cv2.INTER_AREA); q = cv2.copyMakeBorder(p, 4, 4, 4, 4, cv2.BORDER_REPLICATE); a, b = max(0, y - 4), min(SIZE, y + h + 4); im[a:b, max(0, x - 4):x + w + 4] = q[a - y + 4:b - y + 4, max(0, 4 - x):]
    H = lambda s: ((s.bottom - s.top) * K, SIZE * K)
    tones = [(158, 119, 82), (146, 109, 76), (166, 128, 91), (152, 115, 83), (160, 120, 80), (141, 105, 74)]
    for i, s in enumerate(A['planks']): row(s, wood(*H(s), tones[i], 100 + i * 17, (6, 7, 5, 6, 7, 6)[i], (1, .8, 1.2, 1, .9, 1.1)[i], (1, 1, 2, 0, 1, 1)[i]))
    for i, s in enumerate(A['beams']): row(s, wood(*H(s), [(130, 96, 66), (118, 87, 61), (138, 102, 71)][i], 300 + i * 13, 4, .8, (1, 0, 1)[i]))
    row(A['canvas'], canvas(*H(A['canvas']))); row(A['hem'], hem(*H(A['hem']))); row(A['rope'], rope(*H(A['rope']))); row(A['leather'], leather(*H(A['leather']))); row(A['iron'], iron(*H(A['iron']))); row(A['blanket'], blanket(*H(A['blanket'])))
    B = lambda t: (t.box[3] * K, t.box[2] * K)
    tile(A['burlap'], burlap(*B(A['burlap']))); [tile(t, end(*B(t), 70 + i)) for i, t in enumerate(A['ends'])]; tile(A['bolt'], bolt(*B(A['bolt']))); tile(A['irontile'], iron(*B(A['irontile']), False)); tile(A['glass'], glass(*B(A['glass']))); tile(A['roll'], roll(*B(A['roll']))); tile(A['staves'], staves(*B(A['staves']))); tile(A['link'], link(*B(A['link']))); tile(A['dark'], np.ones((*B(A['dark']), 3)) * (44, 31, 24))
    return np.clip(im + .5, 0, 255).astype(np.uint8)
if __name__ == '__main__': cv2.imwrite(sys.argv[1], paint()[:, :, ::-1])
