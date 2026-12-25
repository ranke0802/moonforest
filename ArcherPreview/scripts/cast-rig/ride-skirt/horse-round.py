#!/usr/bin/env python3
"""horse-round.py HORSE.json [OUT.js] : how far out the horse and its saddle are, ring by ring, for src/v03/data/horse-round.js (skirt-fall.js).
HORSE.json: {"wagon_horse": {"p": [x, y, z, ...], "t": [corner, ...]}, "v03-riding-saddle": {...}} as they stand in the game, in the saddle's own metres (take.js, dump
'stand'). Rays go out from a line through the barrel; what hangs (leathers and irons, more than 24 cm to the side and below the flaps) is left out."""
import base64, json, math, sys
import numpy as np
Y, Z, STEP, RINGS, SIDES, UNIT = -.30, -1.0, .05, 37, 48, .0025

def table(parts):
    tri = []
    for name, part in parts.items():
        p, t = np.array(part['p']).reshape(-1, 3), np.array(part['t']).reshape(-1, 3)
        if 'saddle' in name:  # the last pieces of either side: strap and iron
            hung = (np.abs(p[:, 0]) > .24) & (p[:, 1] < -.029)
            t = t[~hung[t].all(1)]
        tri.append(p[t])
    tri = np.concatenate(tri); a, e, f = tri[:, 0], tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]; out = np.zeros((RINGS, SIDES))
    for i in range(RINGS):
        for k in range(SIDES):
            turn = (k / SIDES - .5) * 2 * math.pi; d = np.array([math.sin(turn), math.cos(turn), 0.]); n = np.cross(d, f); det = (e * n).sum(1)
            with np.errstate(all='ignore'):
                s = np.array([0., Y, Z + i * STEP]) - a; u = (s * n).sum(1) / det; q = np.cross(s, e); v = (q @ d) / det; far = (f * q).sum(1) / det
                hit = (np.abs(det) > 1e-12) & (u >= 0) & (v >= 0) & (u + v <= 1) & (far > 0) & (far < .615)
            out[i, k] = far[hit].max() if hit.any() else 0
            if abs(turn) > 2.3:  # its legs: cloth that hangs beside them is not held off by them
                out[i, k] = min(out[i, k], .4)
    return out

if __name__ == '__main__':
    R = table(json.load(open(sys.argv[1]))); text = base64.b64encode(np.clip(np.round(R / UNIT), 0, 255).astype(np.uint8).tobytes()).decode()
    if len(sys.argv) > 2:
        old = open(sys.argv[2]).read(); at = old.index("data:'") + 6; open(sys.argv[2], 'w').write(old[:at] + text + old[old.index("'", at):])
    print('rings', RINGS, 'sides', SIDES, 'widest', R.max().round(3))
