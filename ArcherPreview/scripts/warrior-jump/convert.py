# Convert Blender armature-space pose dumps of the jump clips into glTF node-local TRS keys
# for the game's warrior-v2 rig, validate against the shipped Idle_02, compact and write JSON.
# Usage: python3 convert.py <warrior-v2 .gltf> <pose_dump.json or .json.gz> <out .json>
# (the dump: armature-space pose matrices of every bone per frame, plus Idle_02 frames 0/37/74
#  for the axis/bone-roll calibration and its validation; see the Blender session notes)
import json, os, sys, numpy as np
from scipy.spatial.transform import Rotation as R
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gltf_pose import GLTF, pose_from_anim, world, mat, read_pose_dump
MODEL, DUMP, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
G = GLTF(MODEL); D = read_pose_dump(DUMP)
bones = D['bones']; bidx = [G.idx[b] for b in bones]
C = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float)   # glTF (Y up) -> Blender (Z up)
Ci = np.linalg.inv(C)
A = G.anim('Idle_02')
def gworld(t): return world(G, pose_from_anim(G, A, t))
def M(flat): return np.array(flat, float).reshape(4, 4)
W0 = gworld(0.0); P0 = D['check']['Idle_02@0']
K = [np.linalg.inv(M(P0[i])) @ C @ W0[n] for i, n in enumerate(bidx)]
def to_gworld(Pframe):
    W = dict(W0)   # non-bone nodes keep the idle (armature node, meshes, gear)
    for i, n in enumerate(bidx): W[n] = Ci @ M(Pframe[i]) @ K[i]
    return W
# validation against the game's own Idle_02 at other times
val = {}
for key in ('Idle_02@37', 'Idle_02@74'):
    f = int(key.split('@')[1]); Wg = gworld(f / 60); Wb = to_gworld(D['check'][key])
    perr = max(np.linalg.norm(Wg[n][:3, 3] - Wb[n][:3, 3]) for n in bidx)
    rerr = max(np.degrees((R.from_matrix(Wg[n][:3, :3] / np.linalg.norm(Wg[n][:3, :3], axis=0)) * R.from_matrix(Wb[n][:3, :3] / np.linalg.norm(Wb[n][:3, :3], axis=0)).inv()).magnitude()) for n in bidx)
    val[key] = {'maxPosErrM': float(perr), 'maxRotErrDeg': float(rerr)}
print('validation', val)
def local_trs(W, n):
    p = G.parent[n]; L = np.linalg.inv(W[p]) @ W[n] if p >= 0 else W[n]
    t = L[:3, 3].copy(); s = np.linalg.norm(L[:3, :3], axis=0); q = R.from_matrix(L[:3, :3] / s).as_quat()
    return t, q, s
# base = shipped Idle_02 first key of every channel (what the runtime reads)
base = {}
for (n, path), (t, v) in A.items(): base[(n, path)] = v[0].copy()
def qerr(a, b): return np.degrees(2 * np.arccos(min(1.0, abs(float(np.dot(a, b))))))
def reduce_keys(vals, is_rot, tol):
    n = len(vals); keep = {0, n - 1}
    def err(i, a, b):
        u = (i - a) / (b - a)
        if is_rot:
            x = vals[a] * (1 - u) + vals[b] * u; x /= np.linalg.norm(x); return qerr(x, vals[i])
        return float(np.linalg.norm(vals[a] * (1 - u) + vals[b] * u - vals[i]))
    def split(a, b):
        if b - a < 2: return
        e, i = max((err(i, a, b), i) for i in range(a + 1, b))
        if e > tol: keep.add(i); split(a, i); split(i, b)
    split(0, n - 1); return sorted(keep)
ROT_TOL, POS_TOL = 0.2, 0.0004    # degrees, metres (model space, before the game's x1.81 scale)
CAPE_ROT_TOL, CAPE_POS_TOL = 0.5, 0.001
clips = []; stats = {}
for name, frames in D['clips'].items():
    Ws = [to_gworld(fr) for fr in frames]; nf = len(frames)
    channels = []
    for n in sorted(set(k[0] for k in base)):
        node = G.names[n]
        series = [local_trs(Ws[f], n) for f in range(nf)]
        for path, k in (('translation', 0), ('rotation', 1), ('scale', 2)):
            vals = [np.array(s[k]) for s in series]
            if path == 'rotation':
                ref = base[(n, 'rotation')]
                for i in range(nf):
                    prev = vals[i - 1] if i else ref
                    if np.dot(vals[i], prev) < 0: vals[i] = -vals[i]
                diff = max(qerr(v, ref) for v in vals); moving = max(qerr(v, vals[0]) for v in vals)
                same = diff < 0.05; const = moving < 0.05
            else:
                ref = base[(n, path)]
                diff = max(float(np.abs(v - ref).max()) for v in vals); moving = max(float(np.abs(v - vals[0]).max()) for v in vals)
                same = diff < 0.00005; const = moving < 0.00005
            if same: continue
            if path == 'scale': raise SystemExit('unexpected scale channel %s %s' % (node, name))
            cloth = node.startswith('DEF-Cloth.')   # the runtime cape spring rides on these anyway
            tol = (CAPE_ROT_TOL if cloth else ROT_TOL) if path == 'rotation' else (CAPE_POS_TOL if cloth else POS_TOL)
            idx = [0] if const else reduce_keys(vals, path == 'rotation', tol)
            channels.append({'node': node, 'path': path, 'frames': idx, 'values': [round(float(x), 4) for i in idx for x in vals[i]]})
    clip = {'name': name, 'fps': 60, 'frames': nf - 1, 'duration': round((nf - 1) / 60, 6), 'channels': channels}
    clips.append(clip); stats[name] = {'channels': len(channels), 'keys': sum(len(c['frames']) for c in channels)}
print(stats)
model_hash = '867a628605740bc662fc1bb7b1c35e5f7ac594c5405737d62d47cae3872c5aab'
data = {'format': 'moonforest-authored-clips-1', 'rig': 'warrior-v2', 'sourceContentHash': model_hash,
        'base': 'Idle_02 frame 0 (channels not listed keep it)', 'fps': 60,
        'note': 'Authored in Blender on the shipped rig (blender-workbench projects/violet-vanguard-jump). frames: 60 fps key frames; values: flat glTF node-local translation xyz (m) or rotation xyzw per key; linear between keys.',
        'clips': clips}
txt = json.dumps(data, separators=(',', ':')) + '\n'
with open(OUT, 'w', encoding='utf-8', newline='\n') as output:
    output.write(txt)
print('bytes', len(txt))
json.dump({'validation': val, 'stats': stats}, open(OUT + '.report.json', 'w'), indent=1)
