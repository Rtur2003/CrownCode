"""The APEI proof press: a galley proof press with a locked forme on the bed, a
sheet hinged at the back and a steel cylinder that rolls across on two rails.

  blender -b -P scripts/models/proof_press.py -- public/models/proof-press.glb [preview.png]

The bed, chase, furniture and quoins are one baked mesh. The slug, the sheet
frame and the cylinder move, so they are exported at their own origins and
placed by components/Apei/layout.ts, which repeats the measurements below.
"""
import math
import os
import sys

import bpy
from mathutils import Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit  # noqa: E402

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0])
PREVIEW = os.path.abspath(args[1]) if len(args) > 1 else None

kit.reset()

# ── measurements (repeated in components/Apei/layout.ts) ─────────────
BED_X, BED_Y0, BED_Y1, BED_Z = 5.7, -0.62, 5.22, 0.62
RAIL_Y, RAIL_Z = (-0.34, 4.94), 1.02
CHASE_X, CHASE_Y0, CHASE_Y1, CHASE_BAR = 3.95, 0.16, 4.44, 0.34
SLUG_W, SLUG_D, LINES = 6.1, 0.4, 7
TYPE_X, TYPE_Y0, TYPE_Z = -3.05, 0.92, 1.0
HINGE = (4.56, 1.06)
SHEET_W, SHEET_D = 7.1, 4.0
CYL_R = 0.62


def at(x, y, z):
    return Matrix.Translation((x, y, z))


enamel = kit.material('enamel', '#17261f', 0.36, 0.0, dict(scale=(14, 14, 14), detail=5, rough=(0.3, 0.5)))
iron = kit.material('iron', '#2c2a28', 0.5, 0.85, dict(scale=(5, 5, 5), detail=8, dark='#262422', light='#322f2d', rough=(0.42, 0.6)))
steel = kit.material('steel', '#6f6d69', 0.32, 1.0, dict(scale=(0.4, 260, 260), detail=1, rough=(0.3, 0.36)))
bedtop = kit.material('bedtop', '#43413e', 0.42, 1.0, dict(scale=(0.8, 90, 90), detail=4, dark='#3d3b38', light='#494744', rough=(0.4, 0.47)))
beech = kit.material('beech', '#a9713c', 0.56, 0.0, dict(scale=(1.1, 24, 24), detail=7, distortion=0.3, dark='#7c4b22', light='#c08a4e', rough=(0.48, 0.66)))
beech_y = kit.material('beech-y', '#9c6634', 0.56, 0.0, dict(scale=(24, 1.1, 24), detail=7, distortion=0.3, dark='#734420', light='#b37d44', rough=(0.48, 0.66)))
walnut = kit.material('walnut', '#5b3218', 0.4, 0.0, dict(scale=(22, 1.1, 22), detail=8, distortion=0.35, dark='#3a1d0d', light='#7d4a24', rough=(0.32, 0.48)))
quoin_steel = kit.material('quoin', '#6d6a66', 0.34, 1.0, dict(scale=(60, 60, 60), detail=3, rough=(0.28, 0.44)))
brass = kit.material('brass', '#c8964a', 0.26, 1.0, dict(scale=(0.4, 380, 380), detail=1, rough=(0.27, 0.3)))
dark = kit.material('dark', '#090807', 0.85)

static = []

# Bed: a cast body with a moulded edge, a machined top and rails front and back.
body = kit.rounded_plate('body', BED_X * 2, BED_Y1 - BED_Y0, 0.44, 0.3, at(0, (BED_Y0 + BED_Y1) / 2, 0.16), enamel, 0.045, 8, 3)
static.append(body)
static.append(kit.rounded_plate('plinth', BED_X * 2 + 0.24, BED_Y1 - BED_Y0 + 0.24, 0.16, 0.36, at(0, (BED_Y0 + BED_Y1) / 2, 0.0), enamel, 0.05, 8, 3))
static.append(kit.rounded_plate('top', BED_X * 2 - 0.5, 4.72, 0.05, 0.08, at(0, 2.3, 0.59), bedtop, 0.012))
for y in RAIL_Y:
    static.append(kit.box('rail', (BED_X * 2 - 0.5, 0.22, RAIL_Z - 0.55), at(0, y, (RAIL_Z + 0.55) / 2), steel, 0.018, 2))
    for x in (-1, 1):
        static.append(kit.box('stop', (0.2, 0.3, 0.42), at(x * (BED_X - 0.28), y, RAIL_Z - 0.06), iron, 0.04, 3))
        static.append(kit.lathe('stopbolt', [(0, 0.05), (0.05, 0.05), (0.07, 0.035), (0.07, 0)], 6, at(x * (BED_X - 0.28), y, RAIL_Z + 0.15), brass))
for x in (-4.5, -2.4, 2.4, 4.5):
    static.append(kit.lathe('bolt', [(0, 0.04), (0.06, 0.04), (0.085, 0.02), (0.085, 0)], 6, at(x, BED_Y0 - 0.0, 0.38) @ Matrix.Rotation(math.pi / 2, 4, 'X'), brass))
static.append(kit.rounded_plate('badge', 2.7, 0.3, 0.03, 0.05, at(0, BED_Y0 - 0.0, 0.38) @ Matrix.Rotation(math.pi / 2, 4, 'X') , brass, 0.008))

# Chase: a cast frame, its corners filleted inside, as on the Miller & Richard one.
w, d = CHASE_X * 2, CHASE_Y1 - CHASE_Y0
centre = (CHASE_Y0 + CHASE_Y1) / 2
chase = kit.rounded_plate('chase', w, d, 0.32, 0.1, at(0, centre, 0.64), iron, 0.022, 5, 2)
static.append(kit.cut(chase, [kit.rounded_plate('window', w - 2 * CHASE_BAR, d - 2 * CHASE_BAR, 1.0, 0.07, at(0, centre, 0.4), iron, 0, 4)]))
x0, x1 = -CHASE_X + CHASE_BAR, CHASE_X - CHASE_BAR
y0, y1 = CHASE_Y0 + CHASE_BAR, CHASE_Y1 - CHASE_BAR
type_y1 = TYPE_Y0 + LINES * SLUG_D


def wood(x_a, x_b, y_a, y_b, top=0.9, along='x'):
    gap = 0.008
    return kit.box('furniture', (x_b - x_a - gap, y_b - y_a - gap, top - 0.64), at((x_a + x_b) / 2, (y_a + y_b) / 2, (top + 0.64) / 2), beech if along == 'x' else beech_y, 0.012, 2)


# Furniture: two depths of wood behind the type, reglets and quoins in front and on the right.
static += [wood(x0, -0.9, type_y1, y1, 0.9), wood(-0.9, 1.4, type_y1, y1, 0.88), wood(1.4, x1, type_y1, y1, 0.91)]
static += [wood(x0, x0 + 0.3, y0, 2.1, 0.9, 'y'), wood(x0, x0 + 0.3, 2.1, type_y1, 0.885, 'y'), wood(x0 + 0.3, TYPE_X, y0, type_y1, 0.87, 'y')]
static += [wood(TYPE_X, 0.7, TYPE_Y0 - 0.16, TYPE_Y0, 0.89), wood(0.7, -TYPE_X, TYPE_Y0 - 0.16, TYPE_Y0, 0.9)]
static += [wood(-TYPE_X, -TYPE_X + 0.2, TYPE_Y0 - 0.16, 2.6, 0.9, 'y'), wood(-TYPE_X, -TYPE_X + 0.2, 2.6, type_y1, 0.88, 'y')]


def quoin(cx, cy, length, width, along):
    """Two toothed wedges that slide along each other to lock the forme, with a key hole."""
    import bmesh
    half, teeth, lean, bite = length / 2, 9, width * 0.13, 0.018
    zigzag = []
    for k in range(teeth * 2 + 1):
        x = -half + length * k / (teeth * 2)
        zigzag.append((x, -lean * x / half + (bite if k % 2 else -bite)))
    lower = [(-half, -width / 2), (half, -width / 2), *[(x, y - 0.012) for x, y in reversed(zigzag)]]
    upper = [(half, width / 2), (-half, width / 2), *[(x, y + 0.012) for x, y in zigzag]]
    turn = at(cx, cy, 0.64) @ (Matrix.Rotation(math.pi / 2, 4, 'Z') if along == 'y' else Matrix.Identity(4))
    out = []
    for outline, slide in ((lower, -0.03), (upper, 0.03)):
        bm = bmesh.new()
        ring = [bm.verts.new((x + slide, y, 0)) for x, y in outline]
        top = bmesh.ops.extrude_face_region(bm, geom=[bm.faces.new(ring)])
        bmesh.ops.translate(bm, vec=(0, 0, 0.27), verts=[v for v in top['geom'] if isinstance(v, bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        obj = kit.link('quoin', bm, quoin_steel)
        obj.data.transform(turn)
        out.append(obj)
    kit.cut(out[0], [kit.lathe('keyhole', [(0, 0), (0.055, 0), (0.055, 0.4), (0, 0.4)], 14, turn @ at(-0.03, 0.0, 0.1), dark)])
    kit.cut(out[1], [kit.lathe('keyhole', [(0, 0), (0.055, 0), (0.055, 0.4), (0, 0.4)], 14, turn @ at(-0.03, 0.0, 0.1), dark)])
    return out


front = (y0 + TYPE_Y0 - 0.16) / 2, TYPE_Y0 - 0.16 - y0 - 0.02
for x in (-2.2, 0.2, 2.6):
    static += quoin(x, front[0], 0.95, front[1], 'x')
static += [wood(a, b, y0, TYPE_Y0 - 0.16, 0.84) for a, b in ((x0 + 0.56, -2.72), (-1.68, -0.32), (0.72, 2.08), (3.12, x1))]
right = (x1 - TYPE_X + 0.2) / 2, x1 + TYPE_X - 0.2 - 0.02
for y in (1.55, 3.05):
    static += quoin(right[0], y, 0.95, right[1], 'y')
static += [wood(right[0] - right[1] / 2, x1, a, b, 0.84, 'y') for a, b in ((TYPE_Y0 - 0.16, 1.03), (2.07, 2.53), (3.57, type_y1))]

# Hinge blocks behind the chase, and the rest the open sheet leans on.
for x in (-2.9, 2.9):
    static.append(kit.box('hinge-block', (0.5, 0.16, 0.44), at(x, HINGE[0] + 0.05, 0.84), iron, 0.03, 2))
    for dx in (-0.2, 0.2):
        static.append(kit.lathe('knuckle', [(0, 0), (0.075, 0), (0.075, 0.12), (0, 0.12)], 20, at(x + dx - 0.06, *HINGE) @ Matrix.Rotation(math.pi / 2, 4, 'Y'), brass))

# A quoin key left on the bed.
key = at(-4.86, 0.62, 0.7) @ Matrix.Rotation(-0.3, 4, 'Z')
static.append(kit.lathe('key-shaft', [(0, 0), (0.05, 0.0), (0.055, 0.1), (0.05, 0.9), (0, 0.9)], 16, key @ Matrix.Rotation(-math.pi / 2, 4, 'X'), steel))
static.append(kit.lathe('key-grip', [(0, -0.42), (0.05, -0.42), (0.075, -0.36), (0.05, -0.1), (0.05, 0.1), (0.075, 0.36), (0.05, 0.42), (0, 0.42)], 18, key @ at(0, 0.94, 0) @ Matrix.Rotation(math.pi / 2, 4, 'Y'), steel))
for x in (-4.9, 4.9):
    for y in (0.0, 4.6):
        static.append(kit.lathe('foot', [(0, -0.16), (0.3, -0.16), (0.34, -0.12), (0.34, 0.0), (0, 0.0)], 28, at(x, y, 0), dark))

press = kit.join('Press', static)
kit.smooth(press, 32)

# ── moving parts ─────────────────────────────────────────────────────
lead = kit.material('Lead', '#6d6c6a', 0.5, 0.95)
bearer = kit.material('Steel', '#7d7a75', 0.26, 1.0)
handle = kit.material('Wood', '#50331d', 0.4)
trim = kit.material('Brass', '#c8964a', 0.26, 1.0)

# Origin at the front left of the slug's foot, so a line is placed by its corner.
slug = kit.join('Slug', [
    kit.box('foot', (SLUG_W, SLUG_D - 0.012, 0.26), at(SLUG_W / 2, SLUG_D / 2, 0.13), lead, 0.008, 2),
    kit.box('neck', (SLUG_W - 0.02, SLUG_D - 0.06, 0.08), at(SLUG_W / 2, SLUG_D / 2, 0.285), lead, 0.008, 2),
])
kit.smooth(slug, 35)

# Origin on the hinge axis; the sheet lies along -y when closed.
bars = []
bar, thick = 0.15, 0.05
bars.append(kit.box('back', (SHEET_W + 0.3, bar, thick), at(0, -0.14, 0), bearer, 0.012, 2))
bars.append(kit.box('front', (SHEET_W + 0.3, bar, thick), at(0, -0.14 - SHEET_D - 0.08, 0), bearer, 0.012, 2))
for side in (-1, 1):
    bars.append(kit.box('side', (bar, SHEET_D + 0.2, thick), at(side * (SHEET_W / 2 + 0.075), -0.18 - SHEET_D / 2, 0), bearer, 0.012, 2))
    bars.append(kit.lathe('barrel', [(0, 0), (0.065, 0), (0.065, 0.24), (0, 0.24)], 20, at(side * 2.9 - 0.12, 0, 0) @ Matrix.Rotation(math.pi / 2, 4, 'Y'), trim))
    bars.append(kit.box('strap', (0.22, 0.16, 0.04), at(side * 2.9, -0.08, 0), trim, 0.01, 2))
for x in (-2.6, 0, 2.6):
    bars.append(kit.rounded_plate('clip', 0.62, 0.26, 0.05, 0.05, at(x, -0.16 - SHEET_D, -0.075), trim, 0.012))
    bars.append(kit.rounded_plate('clip-back', 0.62, 0.26, 0.03, 0.05, at(x, -0.16 - SHEET_D, 0.026), trim, 0.008))
bars.append(kit.lathe('knob', [(0, 0), (0.05, 0), (0.045, 0.12), (0.1, 0.2), (0.12, 0.28), (0.09, 0.36), (0, 0.39)], 28, at(0, -0.14 - SHEET_D - 0.14, 0) @ Matrix.Rotation(math.pi / 2, 4, 'X'), handle))
frame = kit.join('SheetFrame', bars)
kit.smooth(frame, 35)

# Axis along y, origin at the front rail, so rolling is a turn around the same axis.
span = RAIL_Y[1] - RAIL_Y[0]
turned = Matrix.Rotation(-math.pi / 2, 4, 'X')
cylinder = kit.join('Cylinder', [
    kit.lathe('drum', [(0.3, 0.2), (0.5, 0.2), (0.53, 0.17), (CYL_R - 0.03, 0.17), (CYL_R - 0.012, 0.19), (CYL_R - 0.012, span - 0.19), (CYL_R - 0.03, span - 0.17), (0.53, span - 0.17), (0.5, span - 0.2), (0.3, span - 0.2)], 96, turned, bearer),
    *[kit.lathe('bearer', [(0.2, z - 0.09), (CYL_R - 0.02, z - 0.09), (CYL_R, z - 0.07), (CYL_R, z + 0.07), (CYL_R - 0.02, z + 0.09), (0.2, z + 0.09)], 96, turned, trim) for z in (0, span)],
    kit.lathe('axle', [(0, -0.34), (0.1, -0.34), (0.11, -0.3), (0.2, -0.12), (0.2, span + 0.12), (0.11, span + 0.3), (0.1, span + 0.34), (0, span + 0.34)], 32, turned, bearer),
    *[kit.lathe('grip', [(0, a), (0.1, a), (0.13, a + s * 0.04), (0.17, a + s * 0.3), (0.15, a + s * 0.7), (0.19, a + s * 0.98), (0.15, a + s * 1.08), (0, a + s * 1.1)], 32, turned, handle) for a, s in ((-0.3, -1), (span + 0.3, 1))],
    *[kit.lathe('ferrule', [(0.12, a), (0.15, a), (0.15, a + s * 0.1), (0.12, a + s * 0.1)], 32, turned, trim) for a, s in ((-0.28, -1), (span + 0.28, 1))],
    *[kit.lathe('rivet', [(0, 0.03), (0.03, 0.03), (0.045, 0.015), (0.045, 0)], 12, Matrix.Rotation(k * math.pi / 3, 4, 'Y') @ at(0.4, -0.09, 0) @ Matrix.Rotation(math.pi / 2, 4, 'X'), bearer) for k in range(6)],
])
kit.smooth(cylinder, 35)
parts = [slug, frame, cylinder]
kit.triangles([press, *parts])

if PREVIEW:
    def place(source, matrix):
        copy = source.copy()
        copy.matrix_world = matrix
        bpy.context.collection.objects.link(copy)

    for line in range(LINES):
        place(slug, at(TYPE_X, TYPE_Y0 + line * SLUG_D, 0.64))
    lift = at(0, *HINGE) @ Matrix.Rotation(math.radians(-106), 4, 'X')
    place(frame, lift)
    place(cylinder, at(-4.66, RAIL_Y[0], RAIL_Z + CYL_R))
    paper = kit.box('paper', (SHEET_W, SHEET_D, 0.012), lift @ at(0, -0.18 - SHEET_D / 2, -0.03), kit.material('paper', '#e9e0cc', 0.9))
    for part in parts:
        part.hide_render = True
    floor = kit.box('floor', (80, 80, 0.02), at(0, 0, -0.17), kit.material('floor', '#0c0b0a', 0.4))
    kit.area('key', (-6, -6, 10), (0, 2.5, 1), (7, 4), 1500, '#fff0dc')
    kit.area('rim', (7, 12, 7), (0, 3, 1), (10, 3), 900, '#ffd9a8')
    kit.area('side', (12, -2, 4), (2, 2, 1), (3, 6), 380, '#c6d8ff')
    kit.preview(PREVIEW, (-3.4, -13.5, 7.2), (0, 2.4, 1.6), 50, (1280, 720), 40)
    if len(args) > 2:
        kit.preview(os.path.abspath(args[2]), (4.6, -4.2, 4.2), (1.7, 1.9, 0.9), 50, (1280, 720), 40)
else:
    kit.unwrap(press)
    kit.bake(press, 2048)
    kit.export(OUT, [press, *parts])
