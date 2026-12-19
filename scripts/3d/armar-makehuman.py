# Maniquí realista con MPFB (MakeHuman para Blender, contenido CC0): cuerpo, esqueleto «game_engine» (nombres de Unreal),
# dos formas de peso (morph targets) y las animaciones de Universal Animation Library (CC0) redirigidas por nombre de hueso.
# Uso: Blender -b --python armar_mpfb.py -- <female|male> <UAL1_Standard.glb> <salida.glb>
import bpy, addon_utils, sys, math
from mathutils import Matrix, Vector, Quaternion
args = sys.argv[sys.argv.index("--") + 1:]
GENERO, UAL, SALIDA = args[0], args[1], args[2]
addon_utils.enable("bl_ext.user_default.mpfb", default_set=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
bpy.ops.wm.read_factory_settings(use_empty=True)

def humano(peso, con_rig):
    md = TargetService.get_default_macro_info_dict()
    md["gender"] = 0.0 if GENERO == "female" else 1.0
    md["weight"] = peso
    md["muscle"] = 0.5
    md["proportions"] = 0.5
    h = HumanService.create_human(macro_detail_dict=md)
    # Pezones planos: cuerpo realista pero neutro (con «ropa» deportiva pintada encima, más abajo).
    import os
    from bl_ext.user_default.mpfb.services.locationservice import LocationService
    for t in ("nipple-point-decr", "nipple-size-decr"):
        TargetService.load_target(h, os.path.join(LocationService.get_mpfb_data("targets"), "breast", t + ".target.gz"), weight=1.0)
    rig = HumanService.add_builtin_rig(h, "game_engine") if con_rig else None
    bpy.context.view_layer.objects.active = h
    for o in bpy.context.selected_objects: o.select_set(False)
    h.select_set(True)
    if h.data.shape_keys:
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    # Solo el cuerpo y los ojos (las demás ayudas de MakeHuman son para ropa, pelo y dientes).
    for m in list(h.modifiers):
        if m.type == 'MASK': h.modifiers.remove(m)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='DESELECT')
    for g in ("body", "helper-l-eye", "helper-r-eye"):
        h.vertex_groups.active_index = h.vertex_groups[g].index
        bpy.ops.object.vertex_group_select()
    bpy.ops.mesh.select_all(action='INVERT')
    bpy.ops.mesh.delete(type='VERT')
    bpy.ops.object.mode_set(mode='OBJECT')
    return h, rig

base, rig = humano(0.5, True)
formas = {}
for nombre, peso in (("delgado", 0.0), ("robusto", 1.0)):
    v, _ = humano(peso, False)
    formas[nombre] = [x.co.copy() for x in v.data.vertices]
    bpy.data.objects.remove(v, do_unlink=True)
assert all(len(f) == len(base.data.vertices) for f in formas.values())
base.shape_key_add(name="Basis")
for nombre, cos in formas.items():
    k = base.shape_key_add(name=nombre, from_mix=False)
    for i, co in enumerate(cos): k.data[i].co = co
    k.value = 0.0
# Grupos de vértices: solo los del esqueleto (los demás no van al glTF).
huesos = {b.name for b in rig.data.bones}
for g in list(base.vertex_groups):
    if g.name not in huesos: base.vertex_groups.remove(g)
mat = bpy.data.materials.new("Maniqui"); mat.diffuse_color = (0.94, 0.86, 0.84, 1)
mat.use_nodes = True
bsdf = mat.node_tree.nodes.get("Principled BSDF"); bsdf.inputs["Base Color"].default_value = (0.94, 0.86, 0.84, 1); bsdf.inputs["Roughness"].default_value = 0.62
base.data.materials.clear(); base.data.materials.append(mat)
# Ropa deportiva con cortes rectos: camiseta sin mangas y pantaloneta. Brazos, manos, cuello y cabeza quedan fuera.
gi = {g.index: g.name for g in base.vertex_groups}
def dominante(v):
    return gi[max(v.groups, key=lambda g: g.weight).group] if v.groups else ""
FUERA = ("upperarm", "lowerarm", "hand", "thumb", "index", "middle", "ring", "pinky", "neck", "head", "calf", "foot", "ball")
z_de = lambda n: (rig.matrix_world @ rig.data.bones[n].head_local).z
rodilla, cadera_z = z_de("calf_l"), z_de("thigh_l")
corte = rodilla + (cadera_z - rodilla) * 0.5
cuello = z_de("neck_01") - 0.035
# Zona de ropa por vértice (1 = tronco y cadera; 0 = brazos, manos, cuello, cabeza, piernas bajo la rodilla).
# El corte recto de la pantaloneta y del cuello lo hace el sombreador con la altura en reposo (extras «corte» y «cuello»).
for p in base.data.polygons: p.use_smooth = True
attr = base.data.color_attributes.new("ropa", 'BYTE_COLOR', 'POINT')
for v in base.data.vertices:
    d = dominante(v)
    x = 0.0 if (not d or d.startswith(FUERA)) else 1.0
    attr.data[v.index].color = (x, x, x, 1.0)
base.data.color_attributes.active_color = attr
base["corte"] = round(corte, 4); base["cuello"] = round(cuello, 4)
base.name = "Maniqui"; rig.name = "Esqueleto"

# ── Animaciones: importar la librería y redirigir por nombre ──
antes = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=UAL)
nuevos = [o for o in bpy.data.objects if o not in antes]
src = next(o for o in nuevos if o.type == 'ARMATURE')
NOMBRE = {"Root": "root", "head": "Head"}
par = {b.name: NOMBRE.get(b.name, b.name) for b in rig.data.bones if NOMBRE.get(b.name, b.name) in src.data.bones}
print("huesos emparejados", len(par), "de", len(rig.data.bones))

def hijo_principal(bone):
    # Dirección del hueso: hacia la cabeza de su hijo principal (o su propio eje si no tiene hijos).
    hs = [c for c in bone.children if not c.name.endswith("_leaf_l") and not c.name.endswith("_leaf_r")] or list(bone.children)
    return hs[0] if hs else None

def direccion(obj, bone):
    mw = obj.matrix_world
    h = mw @ bone.head_local
    c = hijo_principal(bone)
    if c is not None and c.name in obj.data.bones and (mw @ c.head_local - h).length > 1e-5:
        return (mw @ c.head_local - h).normalized()
    return (mw.to_3x3() @ (bone.tail_local - bone.head_local)).normalized()

# Referencia: el esqueleto destino girado para que cada hueso apunte como en la pose de reposo de la librería.
src.animation_data_create(); src.animation_data.action = None
bpy.context.scene.frame_set(0); bpy.context.view_layer.update()
S_rest = {n: (src.matrix_world @ src.data.bones[n].matrix_local).to_quaternion() for n in par.values()}
T_rest = {b.name: (rig.matrix_world @ b.matrix_local).to_quaternion() for b in rig.data.bones}
T_ref = {}
for b in rig.data.bones:
    if b.name in par and not b.name in ("Root", "pelvis"):
        sb = src.data.bones[par[b.name]]
        d_t, d_s = direccion(rig, b), direccion(src, sb)
        T_ref[b.name] = d_t.rotation_difference(d_s) @ T_rest[b.name]
    else:
        T_ref[b.name] = T_rest[b.name]
alto_t = (rig.matrix_world @ rig.data.bones["pelvis"].head_local).z
alto_s = (src.matrix_world @ src.data.bones["pelvis"].head_local).z
escala = alto_t / alto_s
p_rest_s = src.matrix_world @ src.data.bones["pelvis"].head_local
print("pelvis destino %.3f · fuente %.3f" % (alto_t, alto_s))

def orden(bones):
    out = []
    def r(b):
        out.append(b); [r(c) for c in b.children]
    for b in bones:
        if b.parent is None: r(b)
    return out
ORDEN = orden(rig.data.bones)
inv_mw_t = rig.matrix_world.inverted()

CLIPS = {"Idle_Loop": "Reposo", "Walk_Loop": "Caminar", "Dance_Loop": "Celebrar"}
rig.animation_data_create()
for fuente, nombre in CLIPS.items():
    act = bpy.data.actions[fuente]
    src.animation_data.action = act
    if hasattr(src.animation_data, "action_slot") and act.slots: src.animation_data.action_slot = act.slots[0]
    f0, f1 = int(act.frame_range[0]), int(act.frame_range[1])
    nueva = bpy.data.actions.new(nombre)
    rig.animation_data.action = nueva
    for f in range(f0, f1 + 1):
        bpy.context.scene.frame_set(f)
        pose_arm = {}
        for b in ORDEN:
            pb = rig.pose.bones[b.name]
            rest_rel = (b.parent.matrix_local.inverted() @ b.matrix_local) if b.parent else b.matrix_local
            padre = pose_arm[b.parent.name] if b.parent else Matrix.Identity(4)
            libre = padre @ rest_rel  # sin rotación propia
            if b.name in par and b.name != "Root":
                sp = src.pose.bones[par[b.name]]
                S_w = (src.matrix_world @ sp.matrix).to_quaternion()
                q_w = S_w @ S_rest[par[b.name]].inverted() @ T_ref[b.name]
                rot = (inv_mw_t.to_quaternion() @ q_w).to_matrix().to_4x4()
                pos = libre.to_translation()
                if b.name == "pelvis":
                    p_s = src.matrix_world @ sp.head
                    p_w = (rig.matrix_world @ b.head_local) + (p_s - p_rest_s) * escala
                    pos = inv_mw_t @ p_w
                M = Matrix.Translation(pos) @ rot
            else:
                M = libre
            pose_arm[b.name] = M
            basis = (padre @ rest_rel).inverted() @ M
            loc, q, _ = basis.decompose()
            pb.rotation_mode = 'QUATERNION'
            pb.rotation_quaternion = q
            pb.keyframe_insert("rotation_quaternion", frame=f)
            if b.name == "pelvis":
                pb.location = loc
                pb.keyframe_insert("location", frame=f)
    tr = rig.animation_data.nla_tracks.new(); tr.name = nombre
    tr.strips.new(nombre, f0, nueva)
    rig.animation_data.action = None
    print("clip", nombre, f1 - f0 + 1, "cuadros")

for o in nuevos: bpy.data.objects.remove(o, do_unlink=True)
for pb in rig.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
bpy.ops.object.select_all(action='DESELECT')
base.select_set(True); rig.select_set(True)
bpy.ops.export_scene.gltf(filepath=SALIDA, export_format='GLB', use_selection=True, export_apply=False,
    export_skins=True, export_morph=True, export_morph_normal=True, export_animations=True,
    export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_materials='EXPORT', export_texcoords=False,
    export_cameras=False, export_lights=False, export_extras=True, export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_yup=True)
print("listo", SALIDA, len(base.data.vertices), "vértices")
