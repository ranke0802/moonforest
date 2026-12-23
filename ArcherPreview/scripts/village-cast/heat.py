# heat.py in.npz out.npz : Blender's bone-heat weights for a welded mesh and a set of bones.
import bpy,sys,numpy as np
d=np.load(sys.argv[1],allow_pickle=True);V,F,names,heads,tails=d['V'],d['F'],list(d['names']),d['heads'],d['tails']
bpy.ops.wm.read_factory_settings(use_empty=True)
S=10.
m=bpy.data.meshes.new('m');m.from_pydata((V*S).tolist(),[],F.tolist());o=bpy.data.objects.new('m',m);bpy.context.collection.objects.link(o)
a=bpy.data.armatures.new('a');r=bpy.data.objects.new('a',a);bpy.context.collection.objects.link(r);bpy.context.view_layer.objects.active=r;bpy.ops.object.mode_set(mode='EDIT')
for n,h,t in zip(names,heads,tails):
    b=a.edit_bones.new(n);b.head=(h*S).tolist();b.tail=(t*S).tolist()
bpy.ops.object.mode_set(mode='OBJECT');bpy.ops.object.select_all(action='DESELECT');o.select_set(True);r.select_set(True);bpy.context.view_layer.objects.active=r
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
W=np.zeros((len(V),len(names)),np.float32);g={x.index:names.index(x.name) for x in o.vertex_groups}
for v in m.vertices:
    for x in v.groups:W[v.index,g[x.group]]=x.weight
np.savez(sys.argv[2],W=W);print('unweighted',int((W.sum(1)<1e-4).sum()),'of',len(V))
