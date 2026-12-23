"""Pictures of the wagon without the game: python3 view.py TEXTURE.png OUT.jpg [view ...]. The game's look: unlit paint times vertex light, an ink hull."""
import ctypes, os, subprocess, sys
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
HERE = os.path.dirname(os.path.abspath(__file__)); ptr = lambda a: a.ctypes.data_as(ctypes.c_void_p); _lib = None
def lib():
    global _lib
    if _lib is None:
        so = '/tmp/wagon-render.so'; subprocess.check_call(['gcc', '-O3', '-march=native', '-ffast-math', '-shared', '-fPIC', '-o', so, os.path.join(HERE, 'render.c'), '-lm']); _lib = ctypes.CDLL(so)
    return _lib
def lookat(eye, at, fov, asp, near=.05, far=200):
    eye, at = np.array(eye, float), np.array(at, float); f = at - eye; f /= np.linalg.norm(f); s = np.cross(f, [0, 1, 0]); s /= np.linalg.norm(s); u = np.cross(s, f)
    V = np.eye(4); V[0, :3] = s; V[1, :3] = u; V[2, :3] = -f; V[:3, 3] = -V[:3, :3] @ eye; t = 1 / np.tan(fov / 2)
    return np.array([[t / asp, 0, 0, 0], [0, t, 0, 0], [0, 0, -(far + near) / (far - near), -2 * far * near / (far - near)], [0, 0, -1, 0]]) @ V
def srgb(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
def part(m, o=(0, 0, 0)): return np.concatenate([m['p'] + np.array(o), m['n'], m['uv'], m['c']], 1).astype(np.float32), m['f'].astype(np.int32)
def render(tex, parts, eye, at, W=960, H=540, fov=.8, ss=2, ink=.6, cull=1, gain=.857, bg=((.55, .70, .86), (.62, .68, .40))):
    """parts: [(texture or None for `tex`, vertices n x 11, faces)]. cull 2 paints any back face magenta."""
    L = lib(); w, h = W * ss, H * ss; vp = np.ascontiguousarray(lookat(eye, at, fov, W / H), np.float32); f = np.array(at, float) - np.array(eye, float); hor = .5 * h + h * .5 / np.tan(fov / 2) * (f[1] / np.hypot(f[0], f[2]))
    col = np.empty((h, w, 3), np.float32); k = np.clip((np.arange(h) - hor) / (4 * ss) + .5, 0, 1)[:, None, None]; col[:] = ((1 - k) * np.array(bg[0]) + k * np.array(bg[1])) ** 2.2 / gain; z = np.zeros((h, w), np.float32); inkc = np.array([.035, .025, .035], np.float32); last = 0
    for t, v, f_ in parts:
        t = tex if t is None else t
        if t is not last: a = np.ascontiguousarray(t, np.uint8); L.settex(ptr(a), a.shape[1], a.shape[0]); last = t
        v = np.ascontiguousarray(v, np.float32); f_ = np.ascontiguousarray(f_, np.int32); L.render(ptr(v), len(v), ptr(f_), len(f_), ptr(vp), w, h, ptr(col), ptr(z), ctypes.c_float(ink * ss * H / 1080), cull, ptr(inkc))
    im = cv2.resize(srgb(col * gain).astype(np.float32), (W, H), interpolation=cv2.INTER_AREA); return (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)
# The story's own cameras stand among these (wagon-model.js frame: x left, z ahead).
VIEWS = {'front45': ((3.9, 2.35, 5.2), (.05, 1.35, .35), .70), 'back45': ((-3.7, 2.5, -5.6), (0, 1.35, -.5), .62), 'side': ((7.5, 1.7, .3), (0, 1.4, .3), .75), 'left': ((-7.5, 1.9, -.6), (0, 1.4, -.2), .75),
         'seat': ((1.147, 1.96, 2.39), (0, 1.93, 1.34), .8), 'bed2': ((-1.07, 2.10, 2.39), (-.27, 1.94, 1.28), .8), 'bed': ((.5, 2.18, 3.25), (0, 1.84, 1.29), .8), 'sleep': ((.3, 2.03, .45), (0, 1.63, -1.05), .8), 'wake': ((.4, 2.09, .05), (0, 1.79, -1.05), .8), 'inside': ((0, 2.05, -2.1), (0, 1.5, 1.0), .95),
         'bench': ((1.5, 2.2, 3.0), (0, 1.2, 1.4), .7), 'tail': ((-1.5, 1.9, -4.3), (0, 1.4, -2.4), .7), 'wheel': ((2.9, 1.2, -.1), (1.0, .9, -.6), .8), 'under': ((2.6, .45, 2.8), (0, .75, .4), .7), 'low': ((3.6, .9, 4.2), (0, 1.3, .4), .7), 'fall': ((5.0, 2.5, 8.6), (0, 1.15, -.2), .8)}
def shot(tex, parts, name, **k): e, a, f = VIEWS[name]; return render(tex, parts, e, a, fov=f, **k)
def sheet(ims, cols):
    ims = list(ims); ims += [np.zeros_like(ims[0])] * (-len(ims) % cols); return np.concatenate([np.concatenate(ims[i:i + cols], 1) for i in range(0, len(ims), cols)], 0)
def save(name, im): cv2.imwrite(name, im[:, :, ::-1], [cv2.IMWRITE_JPEG_QUALITY, 92])
if __name__ == '__main__':
    import build
    tex = cv2.imread(sys.argv[1])[:, :, ::-1]; names = sys.argv[3:] or ['front45', 'back45', 'bench', 'sleep', 'inside', 'bed']; cull = 1
    if names[0] == '--back': cull = 2; names = names[1:]
    parts = [(None, *part(m, o)) for _, m, o in build.wagon()]; save(sys.argv[2], sheet([shot(tex, parts, n, cull=cull) for n in names], 3 if len(names) > 4 else 2))
