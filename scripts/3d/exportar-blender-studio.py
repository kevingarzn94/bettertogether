import bpy, sys
args = sys.argv[sys.argv.index("--") + 1:]
nombre, salida = args
obj = bpy.data.objects[nombre]
ojos = [o for o in bpy.data.objects if o.parent == obj and ".eye." in o.name]
for o in bpy.context.view_layer.objects: o.select_set(False)
for o in [obj] + ojos:
    o.hide_set(False); o.hide_viewport = False; o.select_set(True)
for m in obj.modifiers:
    if m.type == 'MULTIRES': m.levels = 0; print("multires total", m.total_levels)
mat = bpy.data.materials.new("Maniqui"); mat.use_nodes = True
b = mat.node_tree.nodes.get("Principled BSDF"); b.inputs["Base Color"].default_value = (0.94, 0.86, 0.84, 1); b.inputs["Roughness"].default_value = 0.62
for o in [obj] + ojos:
    o.data.materials.clear(); o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth = True
bpy.context.view_layer.objects.active = obj
print("vértices", len(obj.data.vertices), "dims", tuple(round(x, 3) for x in obj.dimensions), "pos", tuple(round(x, 3) for x in obj.location))
bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', use_selection=True, export_apply=True, export_texcoords=False,
    export_materials='EXPORT', export_cameras=False, export_lights=False, export_extras=False, export_yup=True, export_animations=False)
