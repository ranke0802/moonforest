# jump_review.py -- fixed-camera review renders of the jump clips (Workbench, textured), Blender 4.5.
import bpy, math, os, sys
from mathutils import Vector

VIEWS = {  # direction from the target toward the camera (armature space, character faces -Y)
    'front': Vector((0, -1, 0.12)),
    'side': Vector((1, 0, 0.08)),
    'three_quarter': Vector((0.75, -1, 0.35)),
}
SHOW = ['Warrior_Body', 'Warrior_Cape', 'Warrior_Face', 'Warrior_Hair', 'Warrior_Neck', 'Warrior_Ear.L', 'Warrior_Ear.R',
        'Golden_Oathblade', 'Bunnyguard_Shield', 'Shield_Forearm_Strap', 'Shield_Rear_Leather_Pad'] + ['Shield_MountPad_%d' % i for i in range(4)]

def _setup(sc):
    keep = dict(engine=sc.render.engine, rx=sc.render.resolution_x, ry=sc.render.resolution_y, pct=sc.render.resolution_percentage,
                cam=sc.camera, fmt=sc.render.image_settings.file_format, light=sc.display.shading.light,
                color=sc.display.shading.color_type, outline=sc.display.shading.show_object_outline,
                film=sc.render.film_transparent)
    sc.render.engine = 'BLENDER_WORKBENCH'; sc.render.resolution_x = 360; sc.render.resolution_y = 430
    sc.render.resolution_percentage = 100; sc.render.image_settings.file_format = 'PNG'; sc.render.film_transparent = False
    sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'TEXTURE'; sc.display.shading.show_object_outline = True
    return keep

def _restore(sc, k):
    sc.render.engine = k['engine']; sc.render.resolution_x = k['rx']; sc.render.resolution_y = k['ry']
    sc.render.resolution_percentage = k['pct']; sc.camera = k['cam']; sc.render.image_settings.file_format = k['fmt']
    sc.display.shading.light = k['light']; sc.display.shading.color_type = k['color']; sc.display.shading.show_object_outline = k['outline']
    sc.render.film_transparent = k['film']

def render_clip(J, name, frames, outdir, views=('front', 'side', 'three_quarter'), center=None, scale=1.25):
    sc = bpy.context.scene; act = J.use_action(name); os.makedirs(outdir, exist_ok=True)
    hidden = {}
    for o in sc.objects:
        if o.type == 'MESH' and o.name not in SHOW:
            hidden[o.name] = o.hide_render; o.hide_render = True
    # ground reference
    me = bpy.data.meshes.new('_review_ground'); me.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [], [(0, 1, 2, 3)])
    ground = bpy.data.objects.new('_review_ground', me); sc.collection.objects.link(ground)
    cd = bpy.data.cameras.new('_review_cam'); cd.type = 'ORTHO'; cd.ortho_scale = scale
    cam = bpy.data.objects.new('_review_cam', cd); sc.collection.objects.link(cam)
    keep = _setup(sc); sc.camera = cam
    target = Vector(center) if center else Vector((0, 0, 0.5))
    files = []
    try:
        for v in views:
            d = VIEWS[v].normalized(); cam.location = target + d * 4
            cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
            for f in frames:
                sc.frame_set(f); p = os.path.join(outdir, '%s_%s_f%03d.png' % (name, v, f))
                sc.render.filepath = p; bpy.ops.render.render(write_still=True); files.append(p)
    finally:
        _restore(sc, keep)
        bpy.data.objects.remove(cam, do_unlink=True); bpy.data.cameras.remove(cd)
        bpy.data.objects.remove(ground, do_unlink=True); bpy.data.meshes.remove(me)
        for n, h in hidden.items(): sc.objects[n].hide_render = h
    return files
