import bpy,sys,math
from mathutils import Vector
src,out=sys.argv[-2:];import json
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=src)
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=6;s.cycles.use_denoising=False;s.cycles.max_bounces=0;s.render.resolution_x=s.render.resolution_y=620;s.view_settings.view_transform='Standard';s.render.threads_mode='FIXED';s.render.threads=2
w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.9,.88,.88,1)
M=[o for o in s.objects if o.type=='MESH']
for m in bpy.data.materials:
    if not m.use_nodes:continue
    t=m.node_tree;im=[n for n in t.nodes if n.type=='TEX_IMAGE' and any(l.to_socket.name=='Base Color' for l in n.outputs[0].links)] or [n for n in t.nodes if n.type=='TEX_IMAGE'];o=[n for n in t.nodes if n.type=='OUTPUT_MATERIAL'][0];e=t.nodes.new('ShaderNodeEmission');t.links.new(im[0].outputs[0],e.inputs[0]);t.links.new(e.outputs[0],o.inputs[0])
P=[o.matrix_world@Vector(c) for o in M for c in o.bound_box];lo=[min(p[i] for p in P) for i in range(3)];hi=[max(p[i] for p in P) for i in range(3)];c=Vector([(a+b)/2 for a,b in zip(lo,hi)]);H=hi[2]-lo[2]
S=.305;c=Vector((-.004,-.012,1.675+(.5-.4575)*S));H=S
nd=json.load(open('/home/claude/jeff/lines-w.json'));NO=[];sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(max(0,min(1,(x-a)/(b-a))))
def strength(r,yaw):
    f=r['fade'];t=yaw*r['side']*(-1 if r['shows']=='away' else 1);fr=r['front'];return fr*(1-sm(0,f['from'],-t)) if t<=0 else (fr+(1-fr)*sm(f['from'],f['full'],t))*(1-sm(f['hold'],f['gone'],t))
for q,r in enumerate(nd['rows']):
    k='l%d'%q;me=bpy.data.meshes.new(k);me.from_pydata([(p[0],-p[2],p[1]) for p in r['p']],[],r['i']);at=me.color_attributes.new('a','FLOAT_COLOR','POINT')
    for i,a in enumerate(r['a']):at.data[i].color=(a,a,a,1)
    ob=bpy.data.objects.new(k,me);s.collection.objects.link(ob);mt=bpy.data.materials.new(k);mt.use_nodes=True;t=mt.node_tree;t.nodes.clear();e=t.nodes.new('ShaderNodeEmission');e.inputs[0].default_value=(*[v**2.2 for v in nd['color']],1);tr=t.nodes.new('ShaderNodeBsdfTransparent');mx=t.nodes.new('ShaderNodeMixShader');va=t.nodes.new('ShaderNodeVertexColor');va.layer_name='a';ml=t.nodes.new('ShaderNodeMath');ml.operation='MULTIPLY';o_=t.nodes.new('ShaderNodeOutputMaterial');t.links.new(va.outputs[0],ml.inputs[0]);t.links.new(ml.outputs[0],mx.inputs[0]);t.links.new(tr.outputs[0],mx.inputs[1]);t.links.new(e.outputs[0],mx.inputs[2]);t.links.new(mx.outputs[0],o_.inputs[0]);me.materials.append(mt);NO.append((r,ml))
s.cycles.transparent_max_bounces=8
cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);s.collection.objects.link(co);s.camera=co;cam.lens_unit='FOV';cam.angle=math.radians(24)
for y in (0,45,-45,90,-90,20,-20):
    [setattr(m.inputs[1],'default_value',strength(r,y)) for r,m in NO];a=math.radians(y);d=Vector((math.sin(a),-math.cos(a),0))*H*2.65;co.location=c+d;co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler();s.render.filepath=f'{out}{y}.png';bpy.ops.render.render(write_still=True)
