"""Shared Blender helpers for the site's 3D models: bevelled solids, procedural
materials, and baking a static mesh into one base-colour map and one
occlusion/roughness/metal map, the layout glTF expects."""
import math
import os

import bmesh
import bpy
from mathutils import Matrix, Vector


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA', 'NONE'):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            for device in prefs.devices:
                device.use = device.type != 'CPU'
            break
        except TypeError:
            continue
    scene.cycles.device = 'GPU'
    return scene


# ── solids ───────────────────────────────────────────────────────────

def link(name, bm, material=None):
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if material:
        mesh.materials.append(material)
    return obj


def bevel(obj, width, segments=3, angle=30):
    mod = obj.modifiers.new('bevel', 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(angle)
    mod.harden_normals = True
    return obj


def apply_mods(obj):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    for mod in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.select_set(False)
    return obj


def smooth(obj, angle=35):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    # Large faces keep their flat normal; only the bevels between them bend the light.
    weighted = obj.modifiers.new('weighted', 'WEIGHTED_NORMAL')
    weighted.keep_sharp = True
    weighted.weight = 100
    bpy.ops.object.modifier_apply(modifier=weighted.name)
    obj.select_set(False)
    return obj


def box(name, size, matrix=None, material=None, bevel_width=0.0, segments=3):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    obj = link(name, bm, material)
    if bevel_width:
        bevel(obj, bevel_width, segments)
        apply_mods(obj)
    if matrix is not None:
        obj.data.transform(matrix)
    return obj


def rounded_plate(name, width, depth, height, radius, matrix=None, material=None, edge=0.0, corner_segments=6, edge_segments=2):
    """A slab with rounded corners in plan and, optionally, eased top and bottom edges. Sits on z=0."""
    bm = bmesh.new()
    ring = []
    for cx, cy, start in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for step in range(corner_segments + 1):
            a = math.radians(start + 90 * step / corner_segments)
            ring.append(bm.verts.new((cx * (width / 2 - radius) + math.cos(a) * radius, cy * (depth / 2 - radius) + math.sin(a) * radius, 0)))
    face = bm.faces.new(ring)
    top = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, vec=(0, 0, height), verts=[v for v in top['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = link(name, bm, material)
    if edge:
        bevel(obj, edge, edge_segments, 60)
        apply_mods(obj)
    if matrix is not None:
        obj.data.transform(matrix)
    return obj


def extrude_profile(name, points, x0, x1, material=None, bevel_width=0.0, segments=3):
    """A side profile given as (y, z) points, pulled along x."""
    bm = bmesh.new()
    near = [bm.verts.new((x0, y, z)) for y, z in points]
    far = [bm.verts.new((x1, y, z)) for y, z in points]
    bm.faces.new(near)
    bm.faces.new(list(reversed(far)))
    for i in range(len(points)):
        j = (i + 1) % len(points)
        bm.faces.new((near[j], near[i], far[i], far[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = link(name, bm, material)
    if bevel_width:
        bevel(obj, bevel_width, segments, 8)
        apply_mods(obj)
    return obj


def lathe(name, profile, steps=48, matrix=None, material=None, flute=None):
    """Turn (r, z) points around z. `flute(angle, r, z)` may return a new radius, for knurling."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r <= 1e-6:
            rings.append([bm.verts.new((0, 0, z))])
            continue
        ring = []
        for s in range(steps):
            a = 2 * math.pi * s / steps
            rr = flute(a, r, z) if flute else r
            ring.append(bm.verts.new((math.cos(a) * rr, math.sin(a) * rr, z)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for s in range(steps):
            t = (s + 1) % steps
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                bm.faces.new((a[0], b[s], b[t]))
            elif len(b) == 1:
                bm.faces.new((a[s], b[0], a[t]))
            else:
                bm.faces.new((a[s], b[s], b[t], a[t]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = link(name, bm, material)
    if matrix is not None:
        obj.data.transform(matrix)
    return obj


def cut(obj, cutters):
    """Subtract a list of objects, joined into one cutter first."""
    tool = join('cutter', cutters)
    mod = obj.modifiers.new('cut', 'BOOLEAN')
    mod.operation = 'DIFFERENCE'
    mod.object = tool
    mod.solver = 'EXACT'
    apply_mods(obj)
    bpy.data.objects.remove(tool, do_unlink=True)
    return obj


def join(name, objects):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    out = bpy.context.view_layer.objects.active
    out.name = name
    out.data.name = name
    out.select_set(False)
    return out


def plane_matrix(origin, pitch):
    """Local frame on a surface that rises toward +y by `pitch` radians: x across, y up the slope, z out of it."""
    return Matrix.Translation(Vector(origin)) @ Matrix.Rotation(pitch, 4, 'X')


# ── materials: each has colour, roughness and metal sockets that can be baked ──

def _ramp(nodes, links, source, stops):
    ramp = nodes.new('ShaderNodeValToRGB')
    elements = ramp.color_ramp.elements
    while len(elements) < len(stops):
        elements.new(0.5)
    for element, (at, colour) in zip(elements, stops):
        element.position = at
        element.color = (*colour, 1)
    links.new(source, ramp.inputs[0])
    return ramp.outputs[0]


def srgb(hexcode):
    h = hexcode.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def material(name, colour, rough, metal=0.0, grain=None):
    """`grain`: None, or dict(scale=(x,y,z), detail, dark, light, rough=(lo, hi)) for a noise-driven surface."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    out = nodes.new('ShaderNodeOutputMaterial')
    bsdf = nodes.new('ShaderNodeBsdfPrincipled')
    links.new(bsdf.outputs[0], out.inputs[0])
    colour_node = nodes.new('ShaderNodeRGB')
    colour_node.outputs[0].default_value = (*srgb(colour), 1)
    colour_out = colour_node.outputs[0]
    rough_node = nodes.new('ShaderNodeValue')
    rough_node.outputs[0].default_value = rough
    rough_out = rough_node.outputs[0]
    metal_node = nodes.new('ShaderNodeValue')
    metal_node.outputs[0].default_value = metal
    if grain:
        coords = nodes.new('ShaderNodeTexCoord')
        mapping = nodes.new('ShaderNodeMapping')
        mapping.inputs['Scale'].default_value = grain['scale']
        links.new(coords.outputs['Object'], mapping.inputs[0])
        noise = nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 1.0
        noise.inputs['Detail'].default_value = grain.get('detail', 6)
        noise.inputs['Distortion'].default_value = grain.get('distortion', 0.0)
        links.new(mapping.outputs[0], noise.inputs['Vector'])
        if 'dark' in grain:
            colour_out = _ramp(nodes, links, noise.outputs[0], [(0.32, srgb(grain['dark'])), (0.5, srgb(colour)), (0.68, srgb(grain['light']))])
        lo, hi = grain.get('rough', (rough, rough))
        remap = nodes.new('ShaderNodeMapRange')
        remap.inputs['From Min'].default_value = 0.3
        remap.inputs['From Max'].default_value = 0.7
        remap.inputs['To Min'].default_value = lo
        remap.inputs['To Max'].default_value = hi
        links.new(noise.outputs[0], remap.inputs[0])
        rough_out = remap.outputs[0]
    links.new(colour_out, bsdf.inputs['Base Color'])
    links.new(rough_out, bsdf.inputs['Roughness'])
    links.new(metal_node.outputs[0], bsdf.inputs['Metallic'])
    mat['bake'] = True
    BAKE[name] = (colour_out, rough_out, metal_node.outputs[0])
    return mat


BAKE = {}


# ── baking and export ────────────────────────────────────────────────

def unwrap(obj, margin=0.003, angle=66):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    if not obj.data.uv_layers:
        obj.data.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    obj.select_set(False)


def _bake_pass(obj, image, kind, samples):
    scene = bpy.context.scene
    for slot in obj.material_slots:
        nodes = slot.material.node_tree.nodes
        target = nodes.get('BAKE') or nodes.new('ShaderNodeTexImage')
        target.name = 'BAKE'
        target.image = image
        nodes.active = target
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    scene.cycles.samples = samples
    scene.render.bake.margin = 8
    bpy.ops.object.bake(type=kind)


def _emit(obj, which):
    for slot in obj.material_slots:
        mat = slot.material
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        out = next(n for n in nodes if n.type == 'OUTPUT_MATERIAL')
        emission = nodes.get('EMIT') or nodes.new('ShaderNodeEmission')
        emission.name = 'EMIT'
        for old in list(emission.inputs[0].links):
            links.remove(old)
        links.new(BAKE[mat.name][which], emission.inputs[0])
        links.new(emission.outputs[0], out.inputs[0])


def bake(obj, size, ao_samples=96):
    """Bake `obj` to a base-colour image and an ORM image, and give it one material that uses them."""
    import numpy as np
    # The moving parts wait at the origin; left visible, they would leave their shade on the body.
    others = [o for o in bpy.context.scene.objects if o is not obj]
    for other in others:
        other.hide_render = True
    images = {}
    for key, colourspace in (('ao', 'Non-Color'), ('colour', 'sRGB'), ('rough', 'Non-Color'), ('metal', 'Non-Color')):
        image = bpy.data.images.new(f'{obj.name}_{key}', size, size, float_buffer=False)
        image.colorspace_settings.name = colourspace
        images[key] = image
    _bake_pass(obj, images['ao'], 'AO', ao_samples)
    for which, key in enumerate(('colour', 'rough', 'metal')):
        _emit(obj, which)
        _bake_pass(obj, images[key], 'EMIT', 1)
    data = {}
    for key, image in images.items():
        buffer = np.empty(size * size * 4, dtype=np.float32)
        image.pixels.foreach_get(buffer)
        data[key] = buffer.reshape(-1, 4)
    orm = np.ones((size * size, 4), dtype=np.float32)
    orm[:, 0] = data['ao'][:, 0]
    orm[:, 1] = data['rough'][:, 0]
    orm[:, 2] = data['metal'][:, 0]
    # A share of the occlusion goes into the colour, so creases stay dark under direct light too.
    data['colour'][:, :3] *= (0.45 + 0.55 * data['ao'][:, :1])
    images['colour'].pixels.foreach_set(data['colour'].ravel())
    packed = bpy.data.images.new(f'{obj.name}_orm', size, size)
    packed.colorspace_settings.name = 'Non-Color'
    packed.pixels.foreach_set(orm.ravel())
    for image in (images['colour'], packed):
        image.update()
        image.pack()

    mat = bpy.data.materials.new(f'{obj.name}Baked')
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    colour = nodes.new('ShaderNodeTexImage')
    colour.image = images['colour']
    links.new(colour.outputs[0], bsdf.inputs['Base Color'])
    surface = nodes.new('ShaderNodeTexImage')
    surface.image = packed
    split = nodes.new('ShaderNodeSeparateColor')
    links.new(surface.outputs[0], split.inputs[0])
    links.new(split.outputs[1], bsdf.inputs['Roughness'])
    links.new(split.outputs[2], bsdf.inputs['Metallic'])
    group = bpy.data.node_groups.get('glTF Material Output')
    if group is None:
        group = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
        group.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    settings = nodes.new('ShaderNodeGroup')
    settings.node_tree = group
    links.new(split.outputs[0], settings.inputs['Occlusion'])
    for other in others:
        other.hide_render = False
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    for polygon in obj.data.polygons:
        polygon.material_index = 0
    return obj


def export(path, objects):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_apply=True,
        export_image_format='WEBP', export_image_quality=60, export_yup=True,
        export_animations=False, export_skins=False, export_morph=False, export_extras=False,
    )
    print('EXPORT', path, os.path.getsize(path) // 1024, 'KB')


def triangles(objects):
    total = 0
    for obj in objects:
        obj.data.calc_loop_triangles()
        total += len(obj.data.loop_triangles)
        print('TRIS', obj.name, len(obj.data.loop_triangles))
    print('TRIS total', total)


# ── studio preview ───────────────────────────────────────────────────

def area(name, loc, target, size, power, colour):
    light = bpy.data.lights.new(name, 'AREA')
    light.shape = 'RECTANGLE'
    light.size, light.size_y = size
    light.energy = power
    light.color = srgb(colour)
    obj = bpy.data.objects.new(name, light)
    obj.location = loc
    obj.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(obj)
    return obj


def preview(path, cam, target, lens=50, size=(1600, 900), samples=64, world='#0a0908'):
    scene = bpy.context.scene
    camera = bpy.data.cameras.new('cam')
    camera.lens = lens
    obj = bpy.data.objects.new('cam', camera)
    obj.location = cam
    obj.rotation_euler = (Vector(target) - Vector(cam)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(obj)
    scene.camera = obj
    if scene.world is None:
        scene.world = bpy.data.worlds.new('w')
    scene.world.use_nodes = True
    background = next(n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND')
    background.inputs[0].default_value = (*srgb(world), 1)
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = 'AgX'
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('PREVIEW', path)
