"""Prepara um modelo do Tripo para o jogo: reduz, encolhe a textura, cria o esqueleto
(ossos com os nomes que public/js/vrm.js procura) e exporta.
blender -b --factory-startup --python blender/preparar.py -- entrada.glb saida.glb"""
import sys
import bpy
import bmesh
from mathutils import Vector as V

entrada, saida = sys.argv[sys.argv.index("--") + 1:][:2]
ALTURA, TRIANGULOS, TEXTURA = 1.65, 60000, 2048
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=entrada)
cena = bpy.context.scene
malhas = [o for o in cena.objects if o.type == "MESH"]
corpo = next(o for o in malhas if not o.name.startswith("franja"))
franja = next((o for o in malhas if o.name.startswith("franja")), None)


def ativar(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


for o in malhas:
    mundo = o.matrix_world.copy()
    o.parent = None
    o.data.transform(mundo)
    o.matrix_world.identity()
for o in [o for o in cena.objects if o.type != "MESH"]:
    bpy.data.objects.remove(o)
zmin = min(v.co.z for v in corpo.data.vertices)
k = ALTURA / (max(v.co.z for v in corpo.data.vertices) - zmin)
for o in malhas:
    for v in o.data.vertices:
        v.co = V((v.co.x * k, v.co.y * k, (v.co.z - zmin) * k))

# Une os vértices partidos nas costuras da textura antes de reduzir, para não abrir fendas.
ativar(corpo)
bm = bmesh.new()
bm.from_mesh(corpo.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.00008)
bm.to_mesh(corpo.data)
bm.free()
bpy.ops.mesh.customdata_custom_splitnormals_clear()


def no_rosto(p):  # área do rosto: a pintura e a forma dela são preservadas
    return abs(p.x) < 0.085 and ALTURA * 0.86 < p.z < ALTURA * 0.975 and p.y < 0.0


# A redução poupa o rosto (peso 0 no grupo), senão os olhos entortam.
grupo = corpo.vertex_groups.new(name="reduzir")
for v in corpo.data.vertices:
    grupo.add([v.index], 0.0 if no_rosto(v.co) else 1.0, "REPLACE")
mod = corpo.modifiers.new("menos", "DECIMATE")
mod.vertex_group = "reduzir"
mod.ratio = min(1, TRIANGULOS / len(corpo.data.polygons))
bpy.ops.object.modifier_apply(modifier=mod.name)
corpo.vertex_groups.clear()
for p in corpo.data.polygons:
    p.use_smooth = True
print("ROSTO", sum(1 for v in corpo.data.vertices if no_rosto(v.co)), "vertices")

# Alisa o rosto: os sulcos de olho e boca do gerador viram sombra torta com a luz do jogo.
bm = bmesh.new()
bm.from_mesh(corpo.data)
alvo = [v for v in bm.verts if no_rosto(v.co) and v.normal.y < -0.3]
for _ in range(12):
    bmesh.ops.smooth_vert(bm, verts=alvo, factor=0.5, use_axis_x=False, use_axis_y=True, use_axis_z=False)
bm.to_mesh(corpo.data)
bm.free()

# Material simples: só a cor.
for mat in corpo.data.materials:
    arvore = mat.node_tree
    bsdf = next(n for n in arvore.nodes if n.type == "BSDF_PRINCIPLED")
    for nome in ("Normal", "Roughness", "Metallic"):
        for l in list(bsdf.inputs[nome].links):
            arvore.links.remove(l)
    bsdf.inputs["Roughness"].default_value = 0.75
    bsdf.inputs["Metallic"].default_value = 0.0
    for n in arvore.nodes:
        if n.type == "TEX_IMAGE" and n.outputs["Color"].is_linked and max(n.image.size) > TEXTURA:
            n.image.scale(TEXTURA, TEXTURA)
            n.image.pack()

# ---------- medidas ----------
co = [v.co for v in corpo.data.vertices]


def mediana(valores, padrao):
    valores = sorted(valores)
    return valores[len(valores) // 2] if valores else padrao


ponta = max(abs(p.x) for p in co)
faixa = [p for p in co if ponta * 0.55 < abs(p.x) < ponta * 0.7 and p.z > ALTURA * 0.6]
bz, by = mediana([p.z for p in faixa], 1.33), mediana([p.y for p in faixa], 0.0)
px = mediana([abs(p.x) for p in co if ALTURA * 0.08 < p.z < ALTURA * 0.14 and abs(p.x) < 0.25], 0.10)
ombro, pulso = 0.17, ponta * 0.80
cotovelo = (ombro + pulso) / 2
quadril, joelho, torno = ALTURA * 0.50, ALTURA * 0.28, ALTURA * 0.055
print("MEDIDAS ponta", round(ponta, 3), "braco_z", round(bz, 3), "perna_x", round(px, 3))

dados = bpy.data.armatures.new("esqueleto")
esq = bpy.data.objects.new("esqueleto", dados)
cena.collection.objects.link(esq)
ativar(esq)
bpy.ops.object.mode_set(mode="EDIT")


def osso(nome, de, ate, pai=None):
    b = dados.edit_bones.new(nome)
    b.head, b.tail = V(de), V(ate)
    if pai:
        b.parent = dados.edit_bones[pai]


pescoco = bz + 0.05
osso("hips", (0, by, quadril), (0, by, quadril + 0.11))
osso("spine", (0, by, quadril + 0.11), (0, by, quadril + 0.27), "hips")
osso("chest", (0, by, quadril + 0.27), (0, by, pescoco - 0.02), "spine")
osso("neck", (0, by, pescoco - 0.02), (0, by, pescoco + 0.06), "chest")
osso("head", (0, by, pescoco + 0.06), (0, by, ALTURA), "neck")
for s, p in ((1, "left"), (-1, "right")):
    osso(p + "Shoulder", (0.04 * s, by, bz - 0.02), (ombro * s, by, bz), "chest")
    osso(p + "UpperArm", (ombro * s, by, bz), (cotovelo * s, by + 0.012, bz), p + "Shoulder")
    osso(p + "LowerArm", (cotovelo * s, by + 0.012, bz), (pulso * s, by, bz), p + "UpperArm")
    osso(p + "Hand", (pulso * s, by, bz), ((pulso + 0.07) * s, by, bz), p + "LowerArm")
    anca, meio_x = min(px, 0.095), (min(px, 0.095) + px) / 2
    osso(p + "UpperLeg", (anca * s, by, quadril), (meio_x * s, by - 0.006, joelho), "hips")
    osso(p + "LowerLeg", (meio_x * s, by - 0.006, joelho), (px * s, by + 0.012, torno), p + "UpperLeg")
    osso(p + "Foot", (px * s, by + 0.012, torno), (px * s, by - 0.12, 0.03), p + "LowerLeg")
bpy.ops.object.mode_set(mode="OBJECT")

# ---------- pesos: calculados numa cópia fechada (remesh) e passados para a malha ----------
molde = corpo.copy()
molde.data = corpo.data.copy()
cena.collection.objects.link(molde)
ativar(molde)
r = molde.modifiers.new("v", "REMESH")
r.mode, r.voxel_size = "VOXEL", 0.014
bpy.ops.object.modifier_apply(modifier=r.name)
d = molde.modifiers.new("d", "DECIMATE")
d.ratio = min(1, 20000 / max(1, len(molde.data.polygons)))
bpy.ops.object.modifier_apply(modifier=d.name)
molde.vertex_groups.clear()
esq.select_set(True)
bpy.context.view_layer.objects.active = esq
bpy.ops.object.parent_set(type="ARMATURE_AUTO")
sem = sum(1 for v in molde.data.vertices if not v.groups)
print("PESOS molde", len(molde.data.vertices), "sem peso", sem)
if sem > len(molde.data.vertices) * 0.01:  # o cálculo automático falhou: peso pela distância ao osso
    ossos = [(b.name, b.head_local.copy(), b.tail_local.copy()) for b in dados.bones if "Shoulder" not in b.name]
    grupos = {n: molde.vertex_groups.get(n) or molde.vertex_groups.new(name=n) for n, _, _ in ossos}
    for v in molde.data.vertices:
        if v.groups:
            continue
        perto = []
        for n, a, b in ossos:
            if (n.startswith("left") and v.co.x < -0.02) or (n.startswith("right") and v.co.x > 0.02):
                continue
            t = max(0, min(1, (v.co - a).dot(b - a) / (b - a).length_squared))
            perto.append(((v.co - a - (b - a) * t).length, n))
        perto.sort()
        pesos = [(n, 1 / max(d, 0.01) ** 5) for d, n in perto[:3]]
        total = sum(w for _, w in pesos)
        for n, w in pesos:
            grupos[n].add([v.index], w / total, "REPLACE")

ativar(corpo)
for b in dados.bones:
    corpo.vertex_groups.new(name=b.name)
t = corpo.modifiers.new("t", "DATA_TRANSFER")
t.object, t.use_vert_data = molde, True
t.data_types_verts, t.vert_mapping = {"VGROUP_WEIGHTS"}, "POLYINTERP_NEAREST"
t.layers_vgroup_select_src, t.layers_vgroup_select_dst = "ALL", "NAME"
bpy.ops.object.modifier_apply(modifier=t.name)
bpy.data.objects.remove(molde)

nomes = [g.name for g in corpo.vertex_groups]
for v in corpo.data.vertices:
    p = v.co
    w = {nomes[g.group]: g.weight for g in v.groups if g.weight > 0.005}
    # Osso de braço só vale para o que está mesmo no braço (cabelo e capa não vão junto).
    # A maga tem capa rente aos braços; nos outros, a manga inteira acompanha o braço.
    raio = (0.072 if abs(p.x) < 0.42 else 0.14) if "maga" in saida else (0.14 if abs(p.x) < ombro + 0.06 else 0.2)
    no_braco = abs(p.x) > ombro - 0.02 and ((p.z - bz) ** 2 + (p.y - by) ** 2) ** 0.5 < raio
    tronco = "chest" if p.z > quadril + 0.27 else "spine" if p.z > quadril + 0.11 else "hips"
    if not no_braco:
        for n in [n for n in w if "Arm" in n or "Hand" in n]:
            w[tronco] = w.get(tronco, 0) + w.pop(n)
    elif abs(p.x) > ombro + 0.05:
        s = "left" if p.x > 0 else "right"
        x = abs(p.x)
        mistura = lambda a: min(1, max(0, (x - a + 0.035) / 0.07))
        fc, fp = mistura(cotovelo), mistura(pulso)
        w = {s + "UpperArm": 1 - fc, s + "LowerArm": fc * (1 - fp), s + "Hand": fp}
    # Cabeça inteira, rosto incluído, firme no osso da cabeça.
    if p.z > pescoco + 0.07 and abs(p.x) < 0.22:
        w = {"head": 1}
    if not w:
        w = {tronco: 1}
    melhores = sorted(w.items(), key=lambda i: -i[1])[:4]
    total = sum(x for _, x in melhores) or 1
    for g in list(v.groups):
        corpo.vertex_groups[g.group].remove([v.index])
    for n, x in melhores:
        if x > 0:
            corpo.vertex_groups[n].add([v.index], x / total, "REPLACE")

# Sombreado de desenho no rosto: a luz trata a face como uma curva lisa.
centro = V((0, by + 0.04, ALTURA * 0.91))
normais = []
for v in corpo.data.vertices:
    n = v.normal.copy()
    if no_rosto(v.co):
        borda = max(abs(v.co.x) / 0.085, abs(v.co.z - ALTURA * 0.918) / (ALTURA * 0.058))
        forca = min(1, max(0, (1 - borda) / 0.25))
        liso = (v.co - centro)
        liso = V((liso.x * 0.6, liso.y, liso.z * 0.35)).normalized()
        n = n.lerp(liso, forca).normalized()
    normais.append(n)
corpo.data.normals_split_custom_set_from_vertices(normais)
corpo.name = "corpo"
for o in [corpo] + ([franja] if franja else []):
    if o is franja:
        o.vertex_groups.new(name="head").add(range(len(o.data.vertices)), 1.0, "REPLACE")
    o.parent = esq
    if not any(m.type == "ARMATURE" for m in o.modifiers):
        o.modifiers.new("ossos", "ARMATURE").object = esq
bpy.ops.export_scene.gltf(filepath=saida, export_format="GLB", export_yup=True, export_apply=False,
                          export_animations=False, export_skins=True, export_morph=False,
                          export_image_format="JPEG", export_image_quality=88,
                          export_cameras=False, export_lights=False)
print("PRONTO", saida, sum(len(o.data.polygons) for o in (corpo, franja) if o))
