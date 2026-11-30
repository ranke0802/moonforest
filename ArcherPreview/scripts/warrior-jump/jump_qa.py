# jump_qa.py -- penetration / ground checks for the warrior jump clips (Blender 4.5).
# Measures, on the evaluated (skinned) meshes of the game model, how deep vertices of one
# body part sit inside another part's surface, plus weapon / shield / cape against the body.
import bpy, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree

MX = 'mixamorig:'
def _fing(side): return [side + 'Hand'] + [side + 'Hand%s%d' % (f, i) for f in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky') for i in (1, 2, 3, 4)]
REGIONS = {
    'torso': ['Spine', 'Spine1', 'Spine2', 'Neck', 'LeftShoulder', 'RightShoulder'],
    'pelvis': ['Hips'],
    'thighL': ['LeftUpLeg'], 'thighR': ['RightUpLeg'],
    'shinL': ['LeftLeg', 'LeftFoot', 'LeftToeBase', 'LeftToe_End'], 'shinR': ['RightLeg', 'RightFoot', 'RightToeBase', 'RightToe_End'],
    'armL': ['LeftArm'], 'armR': ['RightArm'],
    'foreL': ['LeftForeArm'] + _fing('Left'), 'foreR': ['RightForeArm'] + _fing('Right'),
}
HEAD_OBJS = ['Warrior_Hair', 'Warrior_Face', 'Warrior_Neck', 'Warrior_Ear.L', 'Warrior_Ear.R']
SWORD = ['Golden_Oathblade']
SHIELD = ['Bunnyguard_Shield', 'Shield_Forearm_Strap', 'Shield_Rear_Leather_Pad'] + ['Shield_MountPad_%d' % i for i in range(4)]
CAPE = ['Warrior_Cape']
# (A, B, min distance of A's vertex from a joint to count, joint) : A's vertices inside B's surface
PAIRS = [
    ('thighL', 'torso'), ('thighR', 'torso'), ('shinL', 'torso'), ('shinR', 'torso'),
    ('shinL', 'pelvis'), ('shinR', 'pelvis'), ('thighL', 'thighR'), ('thighR', 'thighL'),
    ('shinL', 'shinR'), ('shinR', 'shinL'), ('shinL', 'thighR'), ('shinR', 'thighL'),
    ('foreL', 'torso'), ('foreR', 'torso'), ('foreL', 'thighL'), ('foreL', 'thighR'), ('foreR', 'thighL'), ('foreR', 'thighR'),
    ('foreL', 'shinL'), ('foreR', 'shinR'), ('foreL', 'shinR'), ('foreR', 'shinL'), ('armL', 'torso*'), ('armR', 'torso*'),
    ('thighL', 'foreL'), ('thighR', 'foreR'),
    ('thighL', 'shinL*'), ('thighR', 'shinR*'),
    ('head', 'thighL'), ('head', 'thighR'), ('head', 'shinL'), ('head', 'shinR'), ('head', 'foreL'), ('head', 'foreR'),
    ('sword', 'body-foreR'), ('sword', 'head'), ('sword', 'shield'),
    ('shield', 'body-foreL'), ('shield', 'head'),
    ('cape', 'thighL'), ('cape', 'thighR'), ('cape', 'shinL'), ('cape', 'shinR'), ('cape', 'foreL'), ('cape', 'foreR'),
    ('cape', 'shield'),
]
# '*' pairs skip A's vertices close to the shared joint (natural skin folding at that joint)
JOINT_SKIP = {('armL', 'torso*'): ('LeftArm', .06), ('armR', 'torso*'): ('RightArm', .06),
              ('thighL', 'shinL*'): ('LeftLeg', .07), ('thighR', 'shinR*'): ('RightLeg', .07)}

class QA:
    def __init__(s):
        s.arm = bpy.data.objects['Armature']; body = bpy.data.objects['Warrior_Body']
        s.body = body; vg = {g.index: g.name for g in body.vertex_groups}
        lookup = {}
        for r, bl in REGIONS.items():
            for b in bl: lookup[MX + b] = r
        s.vreg = []
        for v in body.data.vertices:
            best, bw = None, 0
            for g in v.groups:
                if g.weight > bw: bw = g.weight; best = vg[g.group]
            s.vreg.append(lookup.get(best))
        s.polys = [tuple(p.vertices) for p in body.data.polygons]
        s.preg = {}
        for i, p in enumerate(s.polys):
            regs = [s.vreg[k] for k in p]
            r = max(regs, key=regs.count)  # Polygon order breaks ties consistently across Blender processes.
            if r is not None: s.preg.setdefault(r, []).append(i)
        s.vidx = {r: [i for i, x in enumerate(s.vreg) if x == r] for r in REGIONS}

    def _world(s, ob, dg):
        ev = ob.evaluated_get(dg); me = ev.to_mesh(); mw = ob.matrix_world
        vs = [mw @ v.co for v in me.vertices]; ps = [tuple(p.vertices) for p in me.polygons]
        ev.to_mesh_clear(); return vs, ps

    def surfaces(s):
        """World-space vertices and polygon lists for every region / object group."""
        dg = bpy.context.evaluated_depsgraph_get()
        bv, _ = s._world(s.body, dg)
        V, F = {}, {}
        for r in REGIONS:
            V[r] = bv; F[r] = [s.polys[i] for i in s.preg.get(r, [])]
        def group(names):
            vv, ff = [], []
            for n in names:
                ob = bpy.data.objects.get(n)
                if not ob: continue
                vs, ps = s._world(ob, dg); o = len(vv); vv += vs; ff += [tuple(o + k for k in p) for p in ps]
            return vv, ff
        for key, names in (('head', HEAD_OBJS), ('sword', SWORD), ('shield', SHIELD), ('cape', CAPE)):
            V[key], F[key] = group(names)
        V['body-foreR'] = bv; F['body-foreR'] = [s.polys[i] for r, lst in s.preg.items() if r != 'foreR' for i in lst]
        V['body-foreL'] = bv; F['body-foreL'] = [s.polys[i] for r, lst in s.preg.items() if r != 'foreL' for i in lst]
        return V, F, min(v.z for v in bv)

    def frame(s, baseline=None):
        """Per pair: (worst depth mm, new crossing triangle pairs). Crossings that already exist
        in the baseline (idle) pose are the model's own layering and are not counted."""
        V, F, minz = s.surfaces()
        trees = {k: BVHTree.FromPolygons(V[k], F[k]) for k in V}
        joints = {n: (s.arm.matrix_world @ s.arm.pose.bones[MX + n].head) for n in ('LeftArm', 'RightArm', 'LeftLeg', 'RightLeg')}
        out = {}; sets = {}
        for a, b in PAIRS:
            bk = b.rstrip('*'); ta, tb = trees[a], trees[bk]
            ov = set(ta.overlap(tb))
            if a in REGIONS and bk in REGIONS or (a in REGIONS and bk.startswith('body')):
                # same mesh: drop triangle pairs that share a vertex
                ov = {(i, j) for i, j in ov if not (set(F[a][i]) & set(F[bk][j]))}
            sets[a + '>' + b] = ov
            if baseline is not None: ov = ov - baseline.get(a + '>' + b, set())
            skip = JOINT_SKIP.get((a, b)); worst = 0.0
            if ov:
                va = {k for i, j in ov for k in F[a][i]}; vb = {k for i, j in ov for k in F[bk][j]}
                for verts, tree, src in ((va, tb, V[a]), (vb, ta, V[bk])):
                    for k in verts:
                        p = src[k]
                        if skip and (p - joints[skip[0]]).length < skip[1]: continue
                        hit = tree.find_nearest(p, 0.04)
                        if hit[0] is None: continue
                        loc, nor, idx, dist = hit
                        if (p - loc).dot(nor) < 0 and dist > worst: worst = dist
            out[a + '>' + b] = (round(worst * 1000, 1), len(ov))
        out['minZ'] = round(minz * 1000, 1)
        out['swordZ'] = round(min(p.z for p in V['sword']) * 1000, 1)
        return out, sets

def summarize(rows):
    """rows: list of (frame, out). Worst depth (mm) per pair across frames."""
    agg = {}
    for f, o in rows:
        for k, v in o.items():
            if k == 'minZ': continue
            if k not in agg or v[0] > agg[k][0]: agg[k] = (v[0], v[1], f)
    return agg
