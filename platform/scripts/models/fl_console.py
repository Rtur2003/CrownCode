"""The FL-MCP console: a desk-top step sequencer with FL Studio's 4 by 16 channel
rack on the deck and a small mixer on the raised panel.

  blender -b -P scripts/models/fl_console.py -- public/models/fl-console.glb [preview.png]

The body is one mesh with baked maps. Everything that moves in the page (pad,
knob, fader cap, button, big knob) is exported once at the origin and placed by
components/FlMcp/layout.ts, which repeats the measurements below.
"""
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit  # noqa: E402

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0])
PREVIEW = os.path.abspath(args[1]) if len(args) > 1 else None

kit.reset()

# ── measurements (repeated in components/FlMcp/layout.ts) ────────────
HALF = 6.2
DECK = ((0.16, 0.64), (4.35, 1.01))
PANEL = ((4.35, 1.01), (5.85, 2.18))
PAD_W, PAD_D = 0.50, 0.62
STEP_GAP, GROUP_GAP, ROW_PITCH = 0.095, 0.13, 0.78
PADS_X, PADS_Y = -4.05, 0.86
STRIPS = [-0.42, 0.53, 1.48, 2.43, 3.38]
SCREEN = (-5.86, -1.16, 0.30, 1.62)
BUTTONS = [(-5.45, 'play'), (1.75, 'draft'), (3.35, 'apply'), (4.95, 'rollback')]


def pitch(line):
    (y0, z0), (y1, z1) = line
    return math.atan2(z1 - z0, y1 - y0)


deck = kit.plane_matrix((0, *DECK[0]), pitch(DECK))
panel = kit.plane_matrix((0, *PANEL[0]), pitch(PANEL))


def pad_x(step):
    return PADS_X + PAD_W / 2 + step * (PAD_W + STEP_GAP) + (step // 4) * GROUP_GAP


def pad_y(row):
    return PADS_Y + PAD_D / 2 + (3 - row) * ROW_PITCH


# ── materials ────────────────────────────────────────────────────────
shell = kit.material('shell', '#1d1916', 0.5, 0.0, dict(scale=(90, 90, 90), detail=3, rough=(0.42, 0.6)))
plate = kit.material('plate', '#0f0d0c', 0.34, 0.55, dict(scale=(0.5, 300, 300), detail=1, rough=(0.33, 0.39)))
well = kit.material('well', '#050404', 0.8)
walnut = kit.material('walnut', '#50331d', 0.42, 0.0, dict(scale=(13, 0.7, 13), detail=5, distortion=0.5, dark='#38220f', light='#6b4728', rough=(0.34, 0.5)))
brass = kit.material('brass', '#c8964a', 0.26, 1.0, dict(scale=(0.4, 380, 380), detail=1, rough=(0.27, 0.3)))
rubber = kit.material('rubber', '#0a0909', 0.9)

static = []

# Body, then the cheeks that stand a little proud of it.
PROFILE = [(0.12, 0.12), (0.0, 0.24), (0.0, 0.50), DECK[0], DECK[1], PANEL[1], (6.08, 2.18), (6.22, 2.04), (6.22, 0.24), (6.10, 0.12)]
static.append(kit.extrude_profile('body', PROFILE, -HALF, HALF, shell, 0.035, 3))
CHEEK = [(0.02, 0.06), (-0.14, 0.22), (-0.14, 0.56), (0.08, 0.76), (4.29, 1.13), (5.80, 2.31), (6.16, 2.31), (6.36, 2.10), (6.36, 0.22), (6.20, 0.06)]
for side in (-1, 1):
    inner, outer = side * HALF, side * (HALF + 0.34)
    static.append(kit.extrude_profile('trim', [(y * 0.988 + 0.035, z * 0.985 + 0.01) for y, z in CHEEK], min(inner, inner + side * 0.05), max(inner, inner + side * 0.05), brass, 0.012, 2))
    static.append(kit.extrude_profile('cheek', CHEEK, min(inner + side * 0.05, outer), max(inner + side * 0.05, outer), walnut, 0.07, 4))
    for y, z in ((0.75, 0.42), (5.55, 0.55), (5.6, 1.6)):
        turn = Matrix.Translation((outer, y, z)) @ Matrix.Rotation(side * math.pi / 2, 4, 'Y')
        static.append(kit.lathe('screw', [(0, 0.03), (0.045, 0.03), (0.05, 0.022), (0.105, 0.02), (0.12, 0.0), (0.12, -0.03)], 24, turn, brass))

# Deck plate with a rounded well for every pad.
pads_w = pad_x(15) - pad_x(0) + PAD_W
plate_w, plate_d = pads_w + 0.42, pad_y(0) - pad_y(3) + PAD_D + 0.62
plate_c = Vector(((pad_x(0) + pad_x(15)) / 2, (pad_y(0) + pad_y(3)) / 2 + 0.08, 0))
deck_plate = kit.rounded_plate('deckplate', plate_w, plate_d, 0.07, 0.12, deck @ Matrix.Translation(plate_c), plate, 0.016)
holes = []
for row in range(4):
    for step in range(16):
        at = deck @ Matrix.Translation((pad_x(step), pad_y(row), -0.06))
        holes.append(kit.rounded_plate('hole', PAD_W + 0.055, PAD_D + 0.055, 0.3, 0.085, at, well, 0, 3))
for step in range(16):
    at = deck @ Matrix.Translation((pad_x(step), pad_y(0) + PAD_D / 2 + 0.21, 0.035))
    holes.append(kit.lathe('lamp', [(0, 0), (0.04, 0), (0.04, 0.2), (0, 0.2)], 12, at, well))
static.append(kit.cut(deck_plate, holes))

# Channel strip on the left of the pads.
strip = kit.rounded_plate('channels', 1.62, plate_d, 0.07, 0.12, deck @ Matrix.Translation((-5.2, plate_c.y, 0)), plate, 0.016)
static.append(kit.cut(strip, [
    kit.lathe('lamp', [(0, 0), (0.05, 0), (0.05, 0.2), (0, 0.2)], 14, deck @ Matrix.Translation((-5.83, pad_y(row), 0.035)), well) for row in range(4)
]))
for row in range(4):
    static.append(kit.lathe('collar', [(0.255, 0), (0.255, 0.012), (0.235, 0.022), (0.2, 0.022)], 40, deck @ Matrix.Translation((-5.45, pad_y(row), 0.07)), brass))

# Front row: play on the left, the three edit buttons on the right.
for x, name in BUTTONS:
    width = 0.86 if name == 'play' else 1.4
    seat = kit.rounded_plate('seat', width + 0.12, 0.5, 0.05, 0.11, deck @ Matrix.Translation((x, 0.36, 0)), brass, 0.014)
    static.append(kit.cut(seat, [kit.rounded_plate('hole', width + 0.03, 0.41, 0.3, 0.085, deck @ Matrix.Translation((x, 0.36, -0.1)), well, 0, 4)]))
static.append(kit.rounded_plate('badge', 2.5, 0.34, 0.028, 0.05, deck @ Matrix.Translation((-2.6, 0.36, 0)), brass, 0.008))

# Raised panel: display bezel, meter and fader slots, tempo knob seat.
face = kit.rounded_plate('face', 11.96, 1.72, 0.05, 0.1, panel @ Matrix.Translation((0, 0.955, 0)), plate, 0.014)
slots = []
for x in STRIPS:
    slots.append(kit.rounded_plate('slot', 0.2, 1.3, 0.3, 0.03, panel @ Matrix.Translation((x, 0.98, -0.05)), well, 0, 2))
    slots.append(kit.rounded_plate('slot', 0.065, 1.3, 0.3, 0.03, panel @ Matrix.Translation((x + 0.42, 0.98, -0.12)), well, 0, 3))
static.append(kit.cut(face, slots))
sx0, sx1, sy0, sy1 = SCREEN
bezel = kit.rounded_plate('bezel', sx1 - sx0 + 0.22, sy1 - sy0 + 0.22, 0.13, 0.12, panel @ Matrix.Translation(((sx0 + sx1) / 2, (sy0 + sy1) / 2, 0.02)), brass, 0.03, 6, 3)
static.append(kit.cut(bezel, [kit.rounded_plate('hole', sx1 - sx0, sy1 - sy0, 0.4, 0.06, panel @ Matrix.Translation(((sx0 + sx1) / 2, (sy0 + sy1) / 2, 0.055)), well, 0, 4)]))
static.append(kit.lathe('tempo-seat', [(0.66, 0.05), (0.66, 0.075), (0.63, 0.095), (0.5, 0.095)], 64, panel @ Matrix.Translation((5.02, 0.98, 0)), brass))
for x in (-5.88, 5.88):
    for y in (0.17, 1.74):
        static.append(kit.lathe('screw', [(0, 0.062), (0.03, 0.062), (0.034, 0.075), (0.05, 0.075), (0.06, 0.066), (0.06, 0.04)], 20, panel @ Matrix.Translation((x, y, 0)), brass))
for x in (-5.5, 5.5):
    for y in (0.7, 5.5):
        static.append(kit.lathe('foot', [(0, 0), (0.24, 0), (0.28, 0.03), (0.28, 0.14), (0, 0.14)], 28, Matrix.Translation((x, y, 0)), rubber))
# Sockets on the back: two MIDI, one USB, power.
for x in (-4.6, -3.7):
    turn = Matrix.Translation((x, 6.22, 1.1)) @ Matrix.Rotation(-math.pi / 2, 4, 'X')
    static.append(kit.lathe('din', [(0.3, 0), (0.3, 0.06), (0.26, 0.08), (0.2, 0.08), (0.2, 0.02), (0, 0.02)], 32, turn, brass))
static.append(kit.box('usb', (0.42, 0.1, 0.18), Matrix.Translation((-2.7, 6.24, 1.1)), brass, 0.02, 2))

body = kit.join('Body', static)
kit.smooth(body, 32)

# ── the parts the page moves ─────────────────────────────────────────
silicone = kit.material('Pad', '#2a2420', 0.55)
capmat = kit.material('Cap', '#15110f', 0.4)
trim = kit.material('Trim', '#c8964a', 0.26, 1.0)


def dished_pad(name, width, depth, height, dish, reach=0.18):
    """A soft key: rounded corners, eased top edge, and a shallow dish in the top."""
    rings, r = [], 0.1
    levels = [(0.0, 0.0), (0.0, height * 0.6), (0.006, height * 0.74), (0.022, height * 0.88), (0.046, height * 0.97), (0.075, height), (0.105, height - dish * 0.3), (0.145, height - dish * 0.75), (0.18, height - dish)]
    levels = [level for level in levels if level[0] <= reach]
    import bmesh
    bm = bmesh.new()
    for inset, z in levels:
        ring = []
        w, d, rr = width / 2 - inset, depth / 2 - inset, max(0.03, r - inset * 0.4)
        for cx, cy, start in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
            for s in range(7):
                a = math.radians(start + 90 * s / 6)
                ring.append(bm.verts.new((cx * (w - rr) + math.cos(a) * rr, cy * (d - rr) + math.sin(a) * rr, z)))
        rings.append(ring)
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return kit.smooth(kit.link(name, bm, silicone), 50)


pad = dished_pad('Pad', PAD_W, PAD_D, 0.18, 0.016)
button = dished_pad('Button', 1.4, 0.38, 0.15, 0.004, 0.105)
play = dished_pad('PlayButton', 0.86, 0.38, 0.15, 0.004, 0.105)


def knurl(count, depth, z0, z1):
    return lambda a, r, z: r - (depth * (0.5 + 0.5 * math.cos(a * count)) if z0 <= z <= z1 else 0)


knob = kit.join('Knob', [
    kit.lathe('knob', [(0.2, 0), (0.2, 0.05), (0.178, 0.07), (0.17, 0.27), (0.155, 0.3), (0.12, 0.306), (0, 0.306)], 60, None, capmat, knurl(20, 0.012, 0.06, 0.28)),
    kit.box('mark', (0.026, 0.13, 0.012), Matrix.Translation((0, 0.1, 0.308)), trim),
])
kit.smooth(knob, 40)
tempo = kit.join('TempoKnob', [
    kit.lathe('skirt', [(0.5, 0), (0.5, 0.06), (0.47, 0.09)], 72, None, capmat),
    kit.lathe('grip', [(0.47, 0.06), (0.45, 0.1), (0.44, 0.4), (0.415, 0.44)], 144, None, capmat, knurl(48, 0.014, 0.09, 0.41)),
    kit.lathe('top', [(0.415, 0.44), (0.36, 0.452), (0.34, 0.44), (0, 0.44)], 72, None, trim),
    kit.box('mark', (0.035, 0.2, 0.014), Matrix.Translation((0, 0.22, 0.445)), capmat),
])
kit.smooth(tempo, 40)
fader = kit.join('Fader', [
    kit.box('stem', (0.05, 0.12, 0.16), Matrix.Translation((0, 0, 0.0)), trim),
    kit.extrude_profile('cap', [(-0.15, 0.06), (-0.135, 0.2), (-0.06, 0.17), (0.0, 0.158), (0.06, 0.17), (0.135, 0.2), (0.15, 0.06)], -0.15, 0.15, capmat, 0.014, 2),
    kit.box('line', (0.302, 0.018, 0.02), Matrix.Translation((0, 0, 0.152)), trim),
])
kit.smooth(fader, 35)
parts = [pad, button, play, knob, tempo, fader]
kit.triangles([body, *parts])

if PREVIEW:
    glow = bpy.data.materials.new('glow')
    glow.use_nodes = True
    shade = next(n for n in glow.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shade.inputs['Base Color'].default_value = (*kit.srgb('#f59e0b'), 1)
    shade.inputs['Emission Color'].default_value = (*kit.srgb('#ff9a1f'), 1)
    shade.inputs['Emission Strength'].default_value = 5
    beat = [[0, 4, 8, 12], [4, 12], [2, 6, 10, 14, 15], [0, 3, 6, 9, 12, 14]]

    def place(source, matrix, mat=None):
        copy = source.copy()
        if mat:
            copy.data = source.data.copy()
            copy.data.materials.clear()
            copy.data.materials.append(mat)
        copy.matrix_world = matrix
        bpy.context.collection.objects.link(copy)

    for row in range(4):
        for step in range(16):
            place(pad, deck @ Matrix.Translation((pad_x(step), pad_y(row), 0.0)), glow if step in beat[row] else None)
        place(knob, deck @ Matrix.Translation((-5.45, pad_y(row), 0.07)) @ Matrix.Rotation(-0.6 + row * 0.5, 4, 'Z'))
    for x, name in BUTTONS:
        place(play if name == 'play' else button, deck @ Matrix.Translation((x, 0.36, 0.0)), glow if name in ('play',) else None)
    for i, x in enumerate(STRIPS):
        place(fader, panel @ Matrix.Translation((x + 0.42, 0.6 + i * 0.17, 0.05)))
    place(tempo, panel @ Matrix.Translation((5.02, 0.98, 0.09)) @ Matrix.Rotation(0.5, 4, 'Z'))
    screen = kit.box('screen', (sx1 - sx0, sy1 - sy0, 0.01), panel @ Matrix.Translation(((sx0 + sx1) / 2, (sy0 + sy1) / 2, 0.07)), kit.material('glass', '#1a0e04', 0.08))
    for part in parts:
        part.hide_render = True
    floor = kit.box('floor', (80, 80, 0.02), Matrix.Translation((0, 0, -0.01)), kit.material('floor', '#0b0908', 0.35))
    kit.area('key', (-7, -5, 11), (0, 3, 0.8), (7, 3), 1400, '#ffdfb8')
    kit.area('rim', (6, 14, 6), (0, 4, 1), (12, 2), 1300, '#ffb866')
    kit.area('side', (13, 0, 5), (3, 3, 1), (2, 7), 420, '#a9c6ff')
    kit.preview(PREVIEW, (-6.2, -11.5, 9.6), (0.1, 2.75, 0.85), 48)
    if len(args) > 2:
        kit.preview(os.path.abspath(args[2]), (-7.6, -3.2, 4.4), (-2.6, 2.9, 1.0), 55)
else:
    kit.unwrap(body)
    kit.bake(body, 2048)
    kit.export(OUT, [body, *parts])
