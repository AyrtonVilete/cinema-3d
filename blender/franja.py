# Cria mechas de franja em 3D por cima do rosto: blender -b --python blender/franja.py -- nome entrada.glb saida.glb
import json, math, sys
from pathlib import Path
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

nome, entrada, saida = sys.argv[sys.argv.index("--") + 1:][:3]
F = json.loads((Path(__file__).parent / "rostos.json").read_text(encoding="utf-8"))[nome]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=entrada)
obj = next(o for o in bpy.context.scene.objects if o.type == "MESH")
me = obj.data
bvh = BVHTree.FromPolygons([obj.matrix_world @ v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons])


def curva(pts, t):  # Catmull-Rom
    n = len(pts) - 1
    i = min(int(t * n), n - 1)
    u = t * n - i
    p0, p1, p2, p3 = (pts[max(0, min(n, i + k))] for k in (-1, 0, 1, 2))
    return tuple(0.5 * (2 * p1[j] + (p2[j] - p0[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u * u
                        + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * u ** 3) for j in range(2))


def materiais():
    saida_ = []
    for k, fator in enumerate((0.82, 1.0, 1.18)):
        m = bpy.data.materials.new(f"franja{k}")
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        cor = [min(1, c / 255 * fator) for c in F["franja"]["cor"]]
        linear = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in cor]
        b.inputs["Base Color"].default_value = (*linear, 1)
        b.inputs["Roughness"].default_value = 0.42
        saida_.append(m)
    return saida_


N, LADOS = 36, 8
mats = materiais()
verts, faces, qual = [], [], []
for n, mecha in enumerate(F["franja"]["mechas"]):
    pts, largura, camada = mecha["pontos"], mecha["largura"], mecha.get("camada", 0)
    # Profundidade: encosta na superfície vista de frente, sem pulos bruscos.
    xz = [curva(pts, i / N) for i in range(N + 1)]
    ys = []
    for dx, z in xz:
        meia = largura / 2
        achados = [bvh.ray_cast(Vector((F["x0"] + dx + d, -1, z)), Vector((0, 1, 0)))[0] for d in (-meia, 0, meia)]
        achados = [h.y for h in achados if h is not None]
        ys.append(min(achados) if achados else None)
    for i in range(N + 1):
        if ys[i] is None:
            ys[i] = next((ys[j] for d in range(1, N + 1) for j in (i - d, i + d) if 0 <= j <= N and ys[j] is not None), 0)
    for _ in range(6):
        ys = [min(ys[i], (ys[max(0, i - 1)] + ys[i] + ys[min(N, i + 1)]) / 3) for i in range(N + 1)]
    centro = [Vector((F["x0"] + dx, y - 0.0022 - camada * 0.0012, z)) for (dx, z), y in zip(xz, ys)]
    base = len(verts)
    for i, c in enumerate(centro):
        t = i / N
        tang = (centro[min(N, i + 1)] - centro[max(0, i - 1)]).normalized()
        lado = tang.cross(Vector((0, -1, 0))).normalized()
        fora = lado.cross(tang).normalized()
        if fora.y > 0:
            fora = -fora
        w = largura / 2 * min(1, 0.55 + t * 2) * (1 - max(0, (t - 0.45) / 0.55) ** 1.7 * 0.96)
        for k in range(LADOS):
            a = k / LADOS * math.tau
            verts.append(c + lado * math.cos(a) * w + fora * math.sin(a) * max(0.0004, w * 0.3))
    for i in range(N):
        for k in range(LADOS):
            a, b = base + i * LADOS + k, base + i * LADOS + (k + 1) % LADOS
            faces.append((a, b, b + LADOS, a + LADOS))
            qual.append(mecha.get("tom", n % 3))
    faces += [tuple(range(base, base + LADOS))[::-1], tuple(range(base + N * LADOS, base + (N + 1) * LADOS))]
    qual += [1, 1]

malha = bpy.data.meshes.new("franja")
malha.from_pydata(verts, [], faces)
for m in mats:
    malha.materials.append(m)
for p, q in zip(malha.polygons, qual):
    p.material_index, p.use_smooth = q, True
import bmesh
bm = bmesh.new()
bm.from_mesh(malha)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(malha)
bm.free()
bpy.context.scene.collection.objects.link(bpy.data.objects.new("franja", malha))
bpy.ops.export_scene.gltf(filepath=saida, export_format="GLB", export_image_format="AUTO")
print("PRONTO", len(F["franja"]["mechas"]), "mechas")
