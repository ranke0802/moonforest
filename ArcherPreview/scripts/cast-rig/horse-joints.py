"""The wagon horse's legs, joint by joint (user 2026-12-26: "말이 발 절 때 관절이 휘어진 다리가 열받아 휘어진 파이프 같음").

As shipped the skin around the knee turned over 11 units of a 17-unit bone (y 20..31), the fetlock over 7: bent, the leg
curved like a hose. Here every leg bone is rigid, and each joint is a block of its own (the carpus, the fetlock's ball,
the hock) on a joint that turns half as far as the bone below it: two short hinges, one above and one below the block,
so the knee keeps its thickness and its corner. The eight joints (knee.L ...) are appended to the skin; wagon-horse.js turns
them once a frame, after the pose. The foreleg's skin is shaped a little too (SHAPE), the girth
put behind the elbow (GIRTH). Texture, clips and the first 29 joints are as they were.

  python3 horse-joints.py <as shipped to 5bf86a65>.glb <out>.glb
  (the first: git show 5bf86a65:ArcherPreview/src/v03/models/wagon-horse-rig.glb)
"""
import json
import struct
import sys

import numpy as np

# The block on the outside of the bend, above and below the joint's own point, and half the width of its two hinges there; on the
# inside, where the skin folds, the block is a thin wedge and the hinges are softer. reach: how far the leg's surface lies from
# the joint's point; inner: the way the inside of the bend looks (the knee and the fetlocks fold to the back, the hock to the front).
JOINTS = [
    # block, bone above, bone below, (up, down, hinge) outside, (up, down, hinge) inside, reach, inner
    ("knee", "fore", "fcan", (2.9, 2.9, 0.8), (0.9, 0.9, 1.5), 2.8, -1),
    ("fet", "fcan", "fhoof", (1.7, 1.5, 0.7), (0.9, 0.9, 1.1), 2.2, -1),
    ("hock", "gaskin", "hcan", (2.9, 2.9, 0.9), (0.9, 0.9, 1.5), 3.2, 1),
    ("hfet", "hcan", "hhoof", (1.7, 1.5, 0.7), (0.9, 0.9, 1.1), 2.2, -1),
]
# The foreleg's own shape (height, across, along): the carpus stands out from the bones above and below it, and the cannon is lean.
SHAPE = [(31.0, 1.0, 1.0), (28.0, 1.07, 1.07), (25.5, 1.14, 1.14), (23.0, 1.10, 1.10), (20.0, 0.95, 0.94), (16.5, 0.91, 0.90), (12.5, 0.93, 0.92), (9.5, 1.03, 1.03), (6.5, 1.0, 1.0)]
LEGS = [("arm", "fore", "fcan", "fhoof"), ("thigh", "gaskin", "hcan", "hhoof")]
# The upper bone's hold on the muscle fades out from the first height down to the second (it reached down to the knee); the third:
# how much lower it holds behind the bone than before it (the point of the elbow stays with the breast).
UPPER = {"arm": (39.0, 32.5, 0.6), "thigh": (36.5, 32.5, 0.0)}

# The girth hung in the way of the elbow (2.5 units inside the leg at the back of each stride) and clear of the belly. It goes
# straight round him this much further back, under the same pad, its shaft rings with it, and lies this close to his skin.
GIRTH = (4.5, 0.3)
# The breast strap stood 4 units before the breast and ended beside the shafts in the air: drawn taut round the breast from girth to
# girth, half as thick, this far off the skin. In front it goes
# with the shoulders under it, towards the girth less and less (going with them everywhere, it waved like rubber).
BREAST = (0.45, 0.3)


def smooth(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0), 0, 1)
    return t * t * (3 - 2 * t)


def shape(points, normals, share, bind):
    """The carpus out, the cannon in, about the line through the bones; the normals follow."""
    from numpy import interp
    rows = np.array(SHAPE[::-1])
    moved, turned = points.copy(), normals.copy()
    for side in ("L", "R"):
        line = np.array([bind[f"{n}.{side}"][:3, 3] for n in ("fhoof", "fcan", "fore")])
        on = share[side][:, None]
        y = points[:, 1]
        # A smooth curve through the rows: the piecewise one, averaged over a unit and a half.
        reach = np.linspace(-1.2, 1.2, 9)
        size = np.stack([np.mean([interp(y + d, rows[:, 0], rows[:, k]) for d in reach], 0) for k in (1, 2)], 1)
        steep = np.stack([np.mean([interp(y + d + .05, rows[:, 0], rows[:, k]) - interp(y + d - .05, rows[:, 0], rows[:, k]) for d in reach], 0) / .1 for k in (1, 2)], 1)
        middle = np.stack([interp(y, line[:, 1], line[:, 0]), interp(y, line[:, 1], line[:, 2])], 1)
        off = points[:, [0, 2]] - middle
        moved[:, [0, 2]] += off * (size - 1) * on
        n = normals.copy()
        n[:, [0, 2]] /= size
        n[:, 1] -= (n[:, [0, 2]] * off * steep).sum(1)
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        turned += (n - normals) * on
    return moved, turned / np.linalg.norm(turned, axis=1, keepdims=True)


def breast(points, normals, skin, full):
    """The strap's ring sections laid along the outline of the trunk at its height; returns its vertices, points, normals, weights."""
    of = np.flatnonzero((np.abs(points[:, 0]) < 15.2) & (points[:, 1] > 47.5) & (points[:, 1] < 50.5) & (points[:, 2] > 15.9))
    p, n = points[of], normals[of]
    # As it was drawn: an ellipse about (0, 16), 14.2 by 12.5, a flat hexagon across.
    thick = np.where(np.abs(p[:, 1] - 49) < 0.1, 0.9, 0.45)
    miss = [np.abs((p[:, 0] / (14.2 + d)) ** 2 + ((p[:, 2] - 16) / (12.5 + d)) ** 2 - 1) for d in (thick, -thick)]
    off = np.where(miss[0] < miss[1], thick, -thick)
    turn = np.arctan2((p[:, 2] - 16) / (12.5 + off), p[:, 0] / (14.2 + off))
    old = np.stack([np.cos(turn) * 12.5, np.sin(turn) * 14.2], 1)
    old /= np.linalg.norm(old, axis=1, keepdims=True)
    # The outline: the taut line (convex) round the skin at that height, both sides alike.
    back = 9 - GIRTH[0]
    near = (np.abs(skin[:, 1] - 49) < 2.2) & (skin[:, 2] > back - 1)
    flat = np.concatenate([skin[near][:, [0, 2]], skin[near][:, [0, 2]] * [-1, 1]])
    ways = np.radians(np.linspace(-10, 190, 401))
    look = np.stack([np.cos(ways), np.sin(ways)], 1)
    reach = (flat @ look.T).max(0) + BREAST[0] + BREAST[1]
    slope = np.gradient(reach, ways)
    line = look * reach[:, None] + np.stack([-np.sin(ways), np.cos(ways)], 1) * slope[:, None]
    line = line[line[:, 1] > back]
    line = np.concatenate([[[line[0, 0], back]], line, [[line[-1, 0], back]]])
    # Its ends go into the girth.
    into = smooth(back + 5, back, line[:, 1])
    line[:, 0] += np.sign(line[:, 0]) * into * np.maximum(0, 14.3 - np.abs(line[:, 0]))
    along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    at = turn / np.pi * along[-1]
    centre = np.stack([np.interp(at, along, line[:, k]) for k in (0, 1)], 1)
    ahead = np.stack([np.interp(at + 0.6, along, line[:, k]) - np.interp(at - 0.6, along, line[:, k]) for k in (0, 1)], 1)
    ahead /= np.linalg.norm(ahead, axis=1, keepdims=True)
    out = np.stack([ahead[:, 1], -ahead[:, 0]], 1)
    laid = np.stack([centre[:, 0] + out[:, 0] * off * BREAST[0] / 0.9, p[:, 1], centre[:, 1] + out[:, 1] * off * BREAST[0] / 0.9], 1)
    side = (n[:, [0, 2]] * old).sum(1)
    way = (n[:, 0] * -old[:, 1] + n[:, 2] * old[:, 0])
    lit = np.stack([out[:, 0] * side + ahead[:, 0] * way, n[:, 1], out[:, 1] * side + ahead[:, 1] * way], 1)
    lit /= np.linalg.norm(lit, axis=1, keepdims=True)
    # Carried by the skin beneath, evenly over a wide stretch; at the girth by the chest as the girth is.
    middle = np.stack([centre[:, 0], np.full(len(p), 49.0), centre[:, 1]], 1)
    pull = np.exp(-((middle[:, None] - skin[None]) ** 2).sum(2) / (2 * 5.0 ** 2))
    held = pull @ full
    held /= held.sum(1, keepdims=True)
    return of, laid, lit, held, np.interp(centre[:, 1], [back + 1, back + 20], [1, 0])


def main(source, target):
    data = open(source, "rb").read()
    size = struct.unpack_from("<I", data, 12)[0]
    model = json.loads(data[20:20 + size])
    binary = bytearray(data[28 + size:])

    def view(index):
        a = model["accessors"][index]
        b = model["bufferViews"][a["bufferView"]]
        kind = {5121: np.uint8, 5126: np.float32}[a["componentType"]]
        n = {"VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
        assert "byteStride" not in b and not a.get("normalized")
        return np.frombuffer(bytes(binary), kind, a["count"] * n, b.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, n)

    skin = model["skins"][0]
    nodes = model["nodes"]
    joints = skin["joints"]
    names = [nodes[i]["name"] for i in joints]
    assert len(names) == 29, "already done"
    inverse = view(skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1)
    bind = {n: np.linalg.inv(inverse[k].astype(float)) for k, n in enumerate(names)}
    parent = {c: i for i, n in enumerate(nodes) for c in n.get("children", [])}

    added = []
    for block, above, below, *_ in JOINTS:
        for side in ("L", "R"):
            child = joints[names.index(f"{below}.{side}")]
            node = {k: list(nodes[child][k]) for k in ("translation", "rotation", "scale") if k in nodes[child]}
            nodes.append({"name": f"{block}.{side}", **node})
            nodes[parent[child]]["children"].append(len(nodes) - 1)
            joints.append(len(nodes) - 1)
            added.append(inverse[names.index(f"{below}.{side}")])
    every = [nodes[i]["name"] for i in joints]
    matrices = np.concatenate([inverse, np.stack(added)]).astype(np.float32).transpose(0, 2, 1).tobytes()
    while len(binary) % 4:
        binary.append(0)
    model["bufferViews"].append({"buffer": 0, "byteOffset": len(binary), "byteLength": len(matrices)})
    model["accessors"].append({"bufferView": len(model["bufferViews"]) - 1, "componentType": 5126, "count": len(every), "type": "MAT4"})
    skin["inverseBindMatrices"] = len(model["accessors"]) - 1
    binary += matrices

    body = next(n for n in nodes if n.get("name") == "wagon_horse")
    attributes = model["meshes"][body["mesh"]]["primitives"][0]["attributes"]
    points = view(attributes["POSITION"]).astype(float)
    slots = view(attributes["JOINTS_0"])
    weights = view(attributes["WEIGHTS_0"])
    full = np.zeros((len(points), len(every)))
    np.add.at(full, (np.arange(len(points))[:, None], slots), weights)
    index = {n: i for i, n in enumerate(every)}
    normals = view(attributes["NORMAL"]).astype(float)
    of = {side: full[:, [index[f"{n}.{side}"] for n in ("fore", "fcan", "fhoof")]].sum(1) for side in ("L", "R")}
    moved, turned = shape(points, normals, of, bind)
    for leg in LEGS:
        for side in ("L", "R"):
            top, *chain = [index[f"{n}.{side}"] for n in leg]
            share = full[:, chain].sum(1)
            blocks = [row for row in JOINTS if row[2] in leg]
            low = np.zeros(len(points))       # what is below the joints passed so far
            rest = np.ones(len(points))
            result = np.zeros((len(points), len(every)))
            on = share > 0
            for block, above, below, outer, inner, reach, way in blocks:
                at = bind[f"{below}.{side}"][:3, 3]
                fold = smooth(-reach, reach, (points[:, 2] - at[2]) * way)
                up, down, half = (a + (b - a) * fold for a, b in zip(outer, inner))
                axis_up = -bind[f"{above}.{side}"][:3, 1]
                axis_down = bind[f"{below}.{side}"][:3, 1]
                higher = smooth(up - half, up + half, (points - at) @ axis_up)
                lower = smooth(down - half, down + half, (points - at) @ axis_down) * (1 - higher)
                result[:, index[f"{above}.{side}"]] += rest * higher
                result[:, index[f"{block}.{side}"]] += rest * (1 - higher - lower)
                rest = rest * lower
            result[:, chain[-1]] += rest
            # The muscle's fade, and the leg's whole share as before.
            y0, y1, slant = UPPER[leg[0]]
            keep = smooth(y1, y0, points[:, 1] - slant * (points[:, 2] - 15))
            given = full[:, top] * (1 - keep) * on
            before = full.copy()
            full[:, top] -= given
            share = share + given
            full[:, chain] = 0
            full += result * share[:, None]
            # Above the elbow and the stifle, in the soft parts, nothing changes.
            soft = smooth(37.0, 41.0, points[:, 1])[:, None]
            full = full * (1 - soft) + before * soft
    # The breast between the forelegs belongs to the breast: it was drawn out in a point under him by whichever leg went forward.
    x = np.abs(points[:, 0])
    under = 0.85 * smooth(6.0, 3.2, x) * smooth(15.0, 12.0, points[:, 2]) * smooth(33.0, 36.0, points[:, 1])
    limbs = [index[f"{n}.{side}"] for n in ("fore", "arm") for side in ("L", "R")]
    full[:, index["chest"]] += full[:, limbs].sum(1) * under
    full[:, limbs] *= (1 - under)[:, None]
    harness = next(n for n in nodes if n.get("name") == "harness")
    strap = model["meshes"][harness["mesh"]]["primitives"][0]["attributes"]["POSITION"]
    girth = view(strap).astype(float)
    ring = (np.abs(girth[:, 0]) < 15.7) & (girth[:, 2] > 7.3) & (girth[:, 2] < 10.7)
    shafts = (np.abs(girth[:, 0]) > 13.4) & (girth[:, 1] > 44) & (girth[:, 1] < 52) & (girth[:, 2] < 12.3)
    girth[ring | shafts, 2] -= GIRTH[0]
    # Round the body: from under him (0 degrees) up to the pad, the band's inside against the widest of the trunk there.
    turn = lambda p: (np.degrees(np.arctan2(np.abs(p[:, 0]), 51 - p[:, 1])), np.hypot(p[:, 0], p[:, 1] - 51))
    trunk = full[:, [index[n] for n in ("chest", "spine", "scap.L", "scap.R")]].sum(1) > 0.6
    trunk &= np.abs(moved[:, 2] - (9 - GIRTH[0])) < 2.2
    (angle, out), (at, far) = turn(moved[trunk]), turn(girth[ring])
    marks = np.arange(0, 181, 6.0)
    body = np.array([out[np.abs(angle - m) < 8].max(initial=0) for m in marks])
    band = np.array([far[np.abs(at - m) < 6].min(initial=99) for m in marks])
    by = np.interp(at, marks, body + GIRTH[1] - band) * (1 - smooth(112, 138, at))
    girth[np.flatnonzero(ring)[:, None], [0, 1]] = np.stack([girth[ring, 0] * (1 + by / far), 51 + (girth[ring, 1] - 51) * (1 + by / far)], 1)
    straps = model["meshes"][harness["mesh"]]["primitives"][0]["attributes"]
    shine = view(straps["NORMAL"]).astype(float)
    of, laid, lit, held, fast = breast(girth, shine, moved, full)
    girth[of], shine[of] = laid, lit
    held *= (1 - fast)[:, None]
    held[:, index["chest"]] += fast
    tied = np.argsort(-held, axis=1)[:, :4]
    grip = np.take_along_axis(held, tied, 1)
    strap_joints, strap_weights = view(straps["JOINTS_0"]).copy(), view(straps["WEIGHTS_0"]).copy()
    strap_joints[of], strap_weights[of] = tied, grip / grip.sum(1, keepdims=True)
    order = np.argsort(-full, axis=1)[:, :4]
    kept = np.take_along_axis(full, order, 1)
    print("influences", int((full > 1e-4).sum(1).max()), "dropped at most", float((full.sum(1) - kept.sum(1)).max()))
    kept[kept < 1e-4] = 0
    kept /= kept.sum(1, keepdims=True)
    order[kept == 0] = 0
    a = model["accessors"][attributes["JOINTS_0"]]
    for accessor, rows in ((attributes["JOINTS_0"], order.astype(np.uint8)), (attributes["WEIGHTS_0"], kept.astype(np.float32)),
                           (attributes["POSITION"], moved.astype(np.float32)), (attributes["NORMAL"], turned.astype(np.float32)), (strap, girth.astype(np.float32)),
                           (straps["NORMAL"], shine.astype(np.float32)), (straps["JOINTS_0"], strap_joints), (straps["WEIGHTS_0"], strap_weights)):
        a = model["accessors"][accessor]
        start = model["bufferViews"][a["bufferView"]].get("byteOffset", 0) + a.get("byteOffset", 0)
        raw = rows.tobytes()
        binary[start:start + len(raw)] = raw
    model["buffers"][0]["byteLength"] = len(binary)
    text = json.dumps(model, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    while len(binary) % 4:
        binary.append(0)
    with open(target, "wb") as out:
        out.write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(binary)))
        out.write(struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(binary), b"BIN\0") + bytes(binary))
    print(target, len(every), "joints")


if __name__ == "__main__":
    main(*sys.argv[1:3])
