# Export the 3D character for this ad as a GLB in the scratchpad (never into the repo: the model is a CGTrader asset).
#   <blender-python> girl_export.py <FuturisticGirl.blend> <texture dir> <out.glb> [decimate ratio, 1 = full]
# Relinks her four texture maps, turns her to face -Y (Blender front, so +Z in three.js), drops the floor and cameras,
# optionally decimates, scales the maps to 2048 and writes a static GLB. The page rigs and poses her itself (index.html).
import bpy, sys, os, math
blend, tex, out = sys.argv[-4], sys.argv[-3], sys.argv[-2]
ratio = float(sys.argv[-1])
bpy.ops.wm.open_mainfile(filepath=blend)
for im in bpy.data.images:
    if im.name.startswith("FuturisticGirl_01_"):
        im.filepath = os.path.join(tex, im.name); im.reload()
        if im.size[0] > 2048: im.scale(2048, 2048)
        print("map", im.name, im.size[:], im.colorspace_settings.name)
for o in list(bpy.data.objects):
    if o.name != "FuturisticGirl": bpy.data.objects.remove(o, do_unlink=True)
g = bpy.data.objects["FuturisticGirl"]
bpy.context.view_layer.objects.active = g; g.select_set(True)
# she faces +X in the file; turn her -90 degrees about Z so she faces -Y, then bake the transform into the mesh
g.rotation_euler = (math.radians(90), 0, math.radians(-90))  # the file's own X rotation (FBX import) plus the turn
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
if ratio < 1:
    m = g.modifiers.new("dec", "DECIMATE"); m.ratio = ratio; m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier="dec")
print("faces", len(g.data.polygons), "verts", len(g.data.vertices), "dims", tuple(round(d, 3) for d in g.dimensions))
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_image_format="JPEG",
                          export_jpeg_quality=88, export_apply=True, export_yup=True, export_animations=False)
print("wrote", out, os.path.getsize(out) // 1024, "KB")
