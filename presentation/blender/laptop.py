"""
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 29/12/2026
Nội dung: Dựng laptop của slide 1, 9 và 10, xuất GLB ở tư thế đóng.
"""

import json
from math import cos, pi, radians, sin
from pathlib import Path

import bpy
from mathutils import Vector

OUT = Path(__file__).resolve().parents[1] / "public" / "models"
OPEN = radians(-106)
# Kích thước thiết kế tính bằng mm. Trong Blender, người dùng ở phía -Y.
PIVOT = Vector((0, 108.6, 11))
MM = 0.001
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def material(name, color, metal=0, rough=0.4):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    return mat


alloy = material("Graphite", (.151, .166, .19), .76, .31)
facet = material("DiamondCut", (.36, .399, .445), .88, .21)
pad = material("Satin", (.127, .142, .166), .5, .39)
rubber = material("Gasket", (.012, .014, .018), 0, .66)
black = material("Recess", (.004, .005, .008), 0, .52)
keys = material("Keycaps", (.018, .021, .028), .08, .35)
ink = material("Legends", (.78, .81, .85), .05, .43)
glass = material("Bezel", (.006, .007, .01), .16, .19)
lens = material("Lens", (.014, .036, .08), .54, .12)
display = material("ScreenMaterial", (.012, .019, .032), .12, .24)


def link(name, data):
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    return obj


lid = link("Lid", None)
lid.location = PIVOT * MM


def mesh_object(name, vertices, faces, mats, parent=None):
    origin = PIVOT if parent else Vector()
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(Vector(point) - origin) * MM for point in vertices], [], faces)
    for mat in mats:
        mesh.materials.append(mat)
    obj = link(name, mesh)
    obj.parent = parent
    return obj


def outline(x, y, w, h, radius, z, steps):
    for corner, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for i in range(steps + 1):
            angle = (corner + i / steps) * pi / 2
            yield (x + sx * (w / 2 - radius) + radius * cos(angle),
                   y + sy * (h / 2 - radius) + radius * sin(angle), z)


class Parts:
    """Ghép các chi tiết tĩnh cùng cụm để giảm số lượt vẽ trên web."""

    def __init__(self):
        self.vertices, self.faces, self.surfaces = [], [], []

    def face(self, indices, mat, smooth=False):
        self.faces.append(indices)
        self.surfaces.append((mat, smooth))

    def profile(self, rings, steps=6, transform=None):
        # Mỗi vòng có dạng (x, y, rộng, sâu, bán kính, cao, vật liệu).
        # Nối từ dưới lên rồi có thể đi ngược xuống để tạo hốc.
        count = 4 * (steps + 1)
        for level, (*shape, mat) in enumerate(rings):
            start = len(self.vertices)
            for xyz in outline(*shape, steps):
                self.vertices.append(transform(*xyz) if transform else xyz)
            if level == 0:
                self.face(tuple(reversed(range(start, start + count))), mat)
                continue
            smooth = shape[-1] != rings[level - 1][-2]
            for i in range(count):
                a, b = start + i, start + (i + 1) % count
                self.face((a - count, b - count, b, a), mat, smooth)
        self.face(tuple(range(start, start + count)), mat)

    def plate(self, x, y, w, h, r, lo, hi, mat, bevel=0, steps=5, transform=None):
        def ring(d, height):
            return x, y, w - 2*d, h - 2*d, r - d, height, mat
        rings = [ring(0, lo), ring(0, hi)]
        if bevel:
            rings = [ring(bevel, lo), ring(0, lo + bevel),
                     ring(0, hi - bevel), ring(bevel, hi)]
        self.profile(rings, steps, transform)

    def disc(self, x, y, z, r, mat, count=12, down=False):
        start = len(self.vertices)
        for i in range(count):
            angle = (-1 if down else 1) * i * 2 * pi / count
            self.vertices.append((x + r * cos(angle), y + r * sin(angle), z))
        self.face(tuple(range(start, start + count)), mat)

    def finish(self, name, parent=None):
        mats = list(dict.fromkeys(m for m, _ in self.surfaces))
        obj = mesh_object(name, self.vertices, self.faces, mats, parent)
        for poly, (mat, smooth) in zip(obj.data.polygons, self.surfaces):
            poly.material_index = mats.index(mat)
            poly.use_smooth = smooth
        obj.data.set_sharp_from_angle(angle=radians(55))
        return obj


def chassis():
    base = Parts()
    for x in (-143, 143):
        for y in (-90, 88):
            base.plate(x, y, 22, 8, 3.9, 0, 1.38, rubber, .37)
    base.profile([
        (0, 0, 328, 210, 9, 1.25, alloy),
        (0, 0, 332, 214, 10, 1.57, alloy),
        (0, 0, 336, 218, 11, 2.42, alloy),
        (0, 0, 339.4, 221.4, 12, 3.9, alloy),
        (0, 0, 339.4, 221.4, 12, 4.15, alloy),
        (0, 0, 339.2, 221.2, 12, 4.32, rubber),
        (0, 0, 340, 222, 12, 4.55, alloy),
        (0, 0, 340, 222, 12, 7.12, alloy),
        (0, -2.4, 340, 217.2, 11.8, 7.72, alloy),
        (0, -2.4, 340, 217.2, 11.8, 10.3, alloy),
        (0, -2.4, 339.3, 216.5, 11.45, 10.65, facet),
        (0, 38, 289.4, 111.4, 5, 10.65, alloy),
        (0, 38, 288.4, 110.4, 4.5, 10.4, alloy),
        (0, 38, 287.4, 109.4, 4, 9.05, black),
    ], 10)
    base.plate(0, -62, 144, 78, 5, 10.63, 10.68, black)
    base.plate(0, -62, 142.8, 76.8, 4.5, 10.67, 10.75, facet)
    base.plate(0, -62, 142.2, 76.2, 4.2, 10.74, 10.78, pad)
    # Rãnh phía trước và hai cổng USB-C bên trái, một cổng bên phải.
    base.plate(0, 10.15, 58, 1.6, .79, 110.3, 111.04, rubber, .12,
               transform=lambda x, y, z: (x, -z, y))
    for side, ports in [(-1, (63, 79)), (1, (76,))]:
        def edge(u, v, depth):
            return (side * depth, side * u, v)
        for y in ports:
            base.plate(side*y, 7.35, 10, 3.9, 1.94, 169.93, 170.03, facet, transform=edge)
            base.plate(side*y, 7.35, 9.3, 3.4, 1.69, 170.02, 170.06, black, transform=edge)
            base.plate(side*y, 7.35, 6.7, .7, .34, 170.05, 170.09, pad, transform=edge)
        for row in range(49):
            for col in range(5):
                base.disc(side*(151.6 + col*1.8), -10 + row*1.98 + col%2,
                          10.67, .51, black, 8)
    base.finish("Chassis")


def hinges():
    group = Parts()
    for sign in (-1, 1):
        x = sign * 116
        group.plate(x, 107, 44, 5.35, 1, 7.18, 10.25, rubber, .25)
        for offset, width, mat in [(-17.5, 10.8, alloy), (0, 24, rubber), (17.5, 10.8, alloy)]:
            a = x + offset
            group.plate(0, 0, 4, 4, 1.999, a - width/2, a + width/2, mat, .18, 8,
                        lambda u, v, t: (t, PIVOT.y + u, PIVOT.z + v))
    group.finish("Hinges")


def keyboard():
    board = Parts()
    labels = []
    pitch = 19

    def key(x, y, w, h, text):
        board.profile([
            (x, y, w, h, 2.05, 9.04, black),
            (x, y, w-.42, h-.42, 1.95, 10.23, keys),
            (x, y, w-.78, h-.78, 1.8, 10.55, keys),
            (x, y, w-1.34, h-1.34, 1.58, 10.67, keys),
        ], 3)
        if text:
            labels.append((x, y, text, 4.95 if len(text) == 1 and h > 12 else 3.38))

    def row(y, items, height=16.7):
        left = -7.5 * pitch
        for item in items:
            label, units = item if isinstance(item, tuple) else (item, 1)
            key(left + pitch * units / 2, y, pitch * units - 2.3, height, label)
            left += pitch * units

    row(85.5, [("esc", 1.5), *["F" + str(n) for n in range(1, 13)], ("", 1.5)], 11)
    board.disc(6.75*pitch, 85.5, 10.69, 4.25, pad, 28)
    board.disc(6.75*pitch, 85.5, 10.71, 3.75, glass, 28)
    row(69.4, [*"‘1234567890-=", ("delete", 2)])
    row(50.4, [("tab", 1.5), *"QWERTYUIOP[]", ("\\", 1.5)])
    row(31.4, [("caps lock", 1.75), *"ASDFGHJKL;'", ("enter", 2.25)])
    row(12.4, [("shift", 2.25), *"ZXCVBNM,./", ("shift", 2.75)])
    row(-6.6, ["fn", "ctrl", "alt", ("cmd", 1.25), ("", 5.5), ("cmd", 1.25), "alt"])
    for i, text in enumerate(("<", "v", ">")):
        key((4.5+i)*pitch, -11.25, 16.7, 7.4, text)
    key(5.5*pitch, -1.95, 16.7, 7.4, "^")
    board.finish("Keyboard")

    # Chữ dạng lưới dùng phông có sẵn của Blender, không cần tệp ảnh hay phông ngoài.
    legends = Parts()
    curve = bpy.data.curves.new("Type", "FONT")
    curve.align_x = 'CENTER'
    curve.align_y = 'CENTER'
    curve.resolution_u = 2
    obj = link("Type", curve)
    for x, y, text, size in labels:
        curve.body = text
        source = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        glyph = source.to_mesh()
        start = len(legends.vertices)
        for v in glyph.vertices:
            legends.vertices.append((x + size*v.co.x, y + size*v.co.y, 10.69))
        for poly in glyph.polygons:
            legends.face(tuple(start + i for i in poly.vertices), ink)
        source.to_mesh_clear()
    bpy.data.objects.remove(obj, do_unlink=True)
    legends.finish("Legends")


def panel():
    shell = Parts()
    shell.profile([
        (0, 0, 339.3, 221.3, 11.65, 13.14, alloy),
        (0, 0, 340, 222, 12, 13.49, facet),
        (0, 0, 340, 222, 12, 14.13, alloy),
        (0, 0, 339.5, 221.5, 11.75, 14.61, alloy),
        (0, 0, 338.4, 220.4, 11.2, 15.04, alloy),
        (0, 0, 336.6, 218.6, 10.3, 15.34, alloy),
        (0, 0, 334.4, 216.4, 9.2, 15.45, alloy),
    ], 10)
    shell.plate(0, -2.3, 339.8, 216.6, 11.7, 11.23, 13.2, alloy, .38, 9)
    shell.plate(0, -2.3, 338, 215, 11, 10.98, 11.45, rubber, .2, 9)
    shell.plate(0, -2.3, 336, 213, 10, 10.94, 11.1, glass, .07, 9)
    for x, r, z, mat in [(0, 1.63, 10.92, pad), (0, 1.39, 10.9, black),
                          (0, .87, 10.88, lens), (-4, .45, 10.92, pad), (4, .45, 10.92, pad)]:
        shell.disc(x, -105, z, r, mat, 24, down=True)
    shell.finish("Housing", lid)
    # Nhìn từ +Z trong glTF: mép xa bản lề là cạnh trên, U tăng sang phải.
    w = 162
    h = w / 1.6
    vertices = [(x*w, -h*y, 10.91) for x, y in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
    screen = mesh_object("Screen", vertices, [(0, 1, 2, 3)], [display], lid)
    uv = screen.data.uv_layers.new()
    for loop, pair in zip(uv.data, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop.uv = pair


chassis()
hinges()
keyboard()
panel()
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(OUT / "laptop.glb"), export_format="GLB",
                          export_yup=True, export_draco_mesh_compression_enable=False)
(OUT / "laptop.json").write_text(json.dumps({"openRotationX": OPEN, "screenAspect": 1.6}) + "\n")
