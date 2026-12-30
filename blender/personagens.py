# Personagens do Cine Pipoca: corpo anime com esqueleto, cabelos, roupas, sapatos e acessorios.
# Roda no Blender e grava public/personagens/anime.glb:
#   blender --background --python blender/personagens.py -- [--fotos PASTA]
# O boneco olha para -Y (frente do Blender) e a mao esquerda dele fica em +X.
# Os nomes "grupo__peca" e os nomes dos materiais sao lidos por public/js/anime.js.
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

RAIZ = Path(__file__).resolve().parent.parent
SAIDA = RAIZ / "public" / "personagens" / "anime.glb"
V = Vector
TAU = math.tau

# ---------- cena e materiais ----------

bpy.ops.wm.read_factory_settings(use_empty=True)
CENA = bpy.context.scene

CORES = {
    "pele": "#f6cdb0", "rosto": "#f6cdb0", "cabelo": "#3a2430", "cima": "#4f8de0", "cima2": "#f4f1ec",
    "baixo": "#2b3252", "baixo2": "#1d2038", "sapato": "#d8434e", "sola": "#f4f1ec", "preto": "#1c1b22",
    "branco": "#f4f1ec", "ouro": "#f1c04f", "metal": "#b9c0cc", "vidro": "#6fb8d8", "acess": "#e2574c",
}


def linear(hexa):
    c = [int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1]


MATS = {}
for nome, cor in CORES.items():
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = linear(cor)
    m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.7
    m.diffuse_color = linear(cor)
    MATS[nome] = m

# ---------- esqueleto ----------

OMBRO, COTOVELO, PULSO = V((0.152, 0.0, 1.255)), V((0.245, 0.008, 1.022)), V((0.332, 0.0, 0.802))
QUADRIL, JOELHO, TORNOZELO = V((0.084, 0.0, 0.83)), V((0.090, -0.002, 0.46)), V((0.094, 0.012, 0.085))
CENTRO_CABECA = V((0.0, 0.0, 1.515))


def lado(p, s):
    return V((p.x * s, p.y, p.z))


def criar_esqueleto():
    dados = bpy.data.armatures.new("esqueleto")
    obj = bpy.data.objects.new("esqueleto", dados)
    CENA.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")

    def osso(nome, de, ate, pai=None):
        b = dados.edit_bones.new(nome)
        b.head, b.tail = de, ate
        if pai:
            b.parent = dados.edit_bones[pai]

    osso("hips", V((0, 0, 0.84)), V((0, 0, 0.95)))
    osso("spine", V((0, 0, 0.95)), V((0, 0, 1.10)), "hips")
    osso("chest", V((0, 0, 1.10)), V((0, 0, 1.30)), "spine")
    osso("neck", V((0, 0, 1.30)), V((0, 0, 1.38)), "chest")
    osso("head", V((0, 0, 1.38)), V((0, 0, 1.62)), "neck")
    for s, p in ((1, "left"), (-1, "right")):
        osso(p + "Shoulder", V((0.04 * s, 0, 1.27)), lado(OMBRO, s), "chest")
        osso(p + "UpperArm", lado(OMBRO, s), lado(COTOVELO, s), p + "Shoulder")
        osso(p + "LowerArm", lado(COTOVELO, s), lado(PULSO, s), p + "UpperArm")
        osso(p + "Hand", lado(PULSO, s), lado(PULSO + (PULSO - COTOVELO).normalized() * 0.07, s), p + "LowerArm")
        osso(p + "UpperLeg", lado(QUADRIL, s), lado(JOELHO, s), "hips")
        osso(p + "LowerLeg", lado(JOELHO, s), lado(TORNOZELO, s), p + "UpperLeg")
        osso(p + "Foot", lado(TORNOZELO, s), lado(V((0.096, -0.11, 0.03)), s), p + "LowerLeg")
    bpy.ops.object.mode_set(mode="OBJECT")
    return obj


ESQUELETO = criar_esqueleto()

# ---------- construtor de malhas ----------


class Peca:
    """Junta vertices, faces, materiais e pesos de uma peca antes de virar objeto."""

    def __init__(self):
        self.v, self.f, self.fm, self.pesos = [], [], [], []

    def vert(self, p, pesos):
        self.v.append(V(p))
        self.pesos.append(pesos)
        return len(self.v) - 1

    def face(self, ids, mat):
        self.f.append(ids)
        self.fm.append(mat)

    def tubo(self, aneis, mat, lados=20, tampa0=True, tampa1=True, mats=None):
        """aneis: (centro, raio_x, raio_y, pesos). Os aneis ficam atravessados no caminho."""
        ids = []
        centros = [V(a[0]) for a in aneis]
        n = len(aneis)
        frente = V((0, -1, 0))
        for i, (_, rx, ry, pesos) in enumerate(aneis):
            t = (centros[min(i + 1, n - 1)] - centros[max(i - 1, 0)]).normalized()
            if abs(t.z) < 0.3:  # caminho deitado (pes): o anel fica em pe
                u, w = V((1, 0, 0)), V((0, 0, 1))
            else:
                u = V((1, 0, 0))
                u = (u - t * u.dot(t)).normalized()
                w = frente - t * frente.dot(t)
                w.normalize()
                w = -w
            ids.append([self.vert(centros[i] + u * (math.cos(k / lados * TAU) * rx) + w * (math.sin(k / lados * TAU) * ry), pesos)
                        for k in range(lados)])
        for i in range(n - 1):
            m = mats[i] if mats else mat
            for k in range(lados):
                self.face([ids[i][k], ids[i][(k + 1) % lados], ids[i + 1][(k + 1) % lados], ids[i + 1][k]], m)
        for feito, i, m in ((tampa0, 0, mats[0] if mats else mat), (tampa1, n - 1, mats[-1] if mats else mat)):
            if not feito:
                continue
            viz = centros[1] if i == 0 else centros[n - 2]
            ponta = centros[i] + (centros[i] - viz).normalized() * min(aneis[i][1], aneis[i][2]) * 0.45
            c = self.vert(ponta, aneis[i][3])
            for k in range(lados):
                a, b = ids[i][k], ids[i][(k + 1) % lados]
                self.face([b, a, c] if i == 0 else [a, b, c], m)
        return ids

    def bola(self, centro, raios, mat, pesos, seg=16, aneis=10, giro=None):
        base = len(self.v)
        giro = giro or Matrix.Identity(3)
        for j in range(aneis + 1):
            f = math.pi * j / aneis
            for i in range(seg):
                a = TAU * i / seg
                p = V((math.sin(f) * math.cos(a) * raios[0], math.sin(f) * math.sin(a) * raios[1], math.cos(f) * raios[2]))
                self.vert(V(centro) + giro @ p, pesos)
        for j in range(aneis):
            for i in range(seg):
                a, b = base + j * seg + i, base + j * seg + (i + 1) % seg
                self.face([a, a + seg, b + seg, b], mat)

    def caixa(self, centro, tam, mat, pesos, giro=None):
        giro = giro or Matrix.Identity(3)
        ids = [self.vert(V(centro) + giro @ V((x * tam[0] / 2, y * tam[1] / 2, z * tam[2] / 2)), pesos)
               for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
            self.face([ids[i] for i in q], mat)

    def objeto(self, nome, suave=1, uv_rosto=False, quinas=None):
        mats = sorted(set(self.fm))
        malha = bpy.data.meshes.new(nome)
        malha.from_pydata(self.v, [], self.f)
        for m in mats:
            malha.materials.append(MATS[m])
        for p, m in zip(malha.polygons, self.fm):
            p.material_index = mats.index(m)
            p.use_smooth = True
        bm = bmesh.new()
        bm.from_mesh(malha)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6) if False else None
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(malha)
        bm.free()
        obj = bpy.data.objects.new(nome, malha)
        CENA.collection.objects.link(obj)
        grupos = {}
        for i, pesos in enumerate(self.pesos):
            for osso, peso in pesos.items():
                if peso <= 0:
                    continue
                if osso not in grupos:
                    grupos[osso] = obj.vertex_groups.new(name=osso)
                grupos[osso].add([i], peso, "REPLACE")
        if suave:
            mod = obj.modifiers.new("suave", "SUBSURF")
            mod.levels = mod.render_levels = suave
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.modifier_apply(modifier="suave")
        if uv_rosto:
            projetar_rosto(obj)
        obj.parent = ESQUELETO
        obj.modifiers.new("ossos", "ARMATURE").object = ESQUELETO
        return obj


def selecionar(*objs):
    for o in CENA.collection.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[-1]


def fundir(nome, massa, detalhes=None, voxel=0.0058, faces=2600):
    """Une as partes de `massa` (um material so, todas fechadas) e junta os `detalhes` por cima."""
    mat = massa.fm[0]
    fonte = massa.objeto(nome + "_fonte", suave=1)
    obj = fonte.copy()
    obj.data = fonte.data.copy()
    obj.name = nome
    CENA.collection.objects.link(obj)
    obj.modifiers.clear()
    obj.vertex_groups.clear()
    for g in fonte.vertex_groups:
        obj.vertex_groups.new(name=g.name)
    selecionar(obj)
    m = obj.modifiers.new("remalha", "REMESH")
    m.mode, m.voxel_size = "VOXEL", voxel
    bpy.ops.object.modifier_apply(modifier="remalha")
    m = obj.modifiers.new("alisar", "SMOOTH")
    m.factor, m.iterations = 0.6, 8
    bpy.ops.object.modifier_apply(modifier="alisar")
    tris = sum(len(q.vertices) - 2 for q in obj.data.polygons)
    m = obj.modifiers.new("reduzir", "DECIMATE")
    m.ratio = min(1, faces * 2 / tris)
    bpy.ops.object.modifier_apply(modifier="reduzir")
    m = obj.modifiers.new("pesos", "DATA_TRANSFER")
    m.object = fonte
    m.use_vert_data = True
    m.data_types_verts = {"VGROUP_WEIGHTS"}
    m.vert_mapping = "POLYINTERP_NEAREST"
    m.layers_vgroup_select_src, m.layers_vgroup_select_dst = "ALL", "NAME"
    bpy.ops.object.modifier_apply(modifier="pesos")
    obj.data.materials.clear()
    obj.data.materials.append(MATS[mat])
    for q in obj.data.polygons:
        q.material_index, q.use_smooth = 0, True
    bpy.data.objects.remove(fonte)
    if detalhes and detalhes.f:
        extra = detalhes.objeto(nome + "_extra", suave=1)
        extra.modifiers.clear()
        selecionar(extra, obj)
        bpy.ops.object.join()
    obj.name = nome
    obj.parent = ESQUELETO
    obj.modifiers.new("ossos", "ARMATURE").object = ESQUELETO
    return obj


def projetar_rosto(obj):
    """UV de frente: o desenho do rosto e feito no site, num quadrado de 0,32 m."""
    malha = obj.data
    uv = malha.uv_layers.new(name="UVMap").data
    for p in malha.polygons:
        frente = p.center.y < -0.015 and p.center.z > 1.36
        for li in p.loop_indices:
            co = malha.vertices[malha.loops[li].vertex_index].co
            uv[li].uv = (0.5 + co.x / 0.32, 0.5 + (co.z - CENTRO_CABECA.z) / 0.32) if frente else (0.02, 0.02)


def mistura(a, b, t):
    t = min(1, max(0, t))
    return {a: 1 - t, b: t} if a != b else {a: 1}


def peso_tronco(z):
    if z < 0.99:
        return mistura("hips", "spine", (z - 0.91) / 0.08)
    if z < 1.29:
        return mistura("spine", "chest", (z - 1.07) / 0.08)
    return mistura("chest", "neck", (z - 1.30) / 0.05)


def caminho(a, b, c, cima, baixo, pai, passos, raio):
    """Aneis de um membro de dois ossos; `raio(t)` vai de 0 (raiz) a 2 (ponta)."""
    saida = []
    for t in passos:
        p = a.lerp(b, t) if t <= 1 else b.lerp(c, t - 1)
        if t < 0.18:
            pesos = mistura(pai, cima, 0.45 + t * 3)
        elif t <= 1:
            pesos = mistura(cima, baixo, (t - 0.82) / 0.36)
        else:
            pesos = mistura(cima, baixo, 0.5 + (t - 1) / 0.36)
        r = raio(t)
        saida.append((p, r[0], r[1], pesos))
    return saida


def interp(tabela):
    """Funcao linear por partes a partir de pares (t, valor...)."""
    def f(t):
        if t <= tabela[0][0]:
            return tabela[0][1:]
        for (t0, *v0), (t1, *v1) in zip(tabela, tabela[1:]):
            if t <= t1:
                k = (t - t0) / (t1 - t0)
                return [x + (y - x) * k for x, y in zip(v0, v1)]
        return tabela[-1][1:]
    return f


RAIO_BRACO = interp([(0, .040, .040), (0.25, .039, .039), (0.9, .029, .030), (1.15, .031, .031), (1.6, .026, .025), (2, .018, .016)])
RAIO_PERNA = interp([(0, .056, .066), (0.3, .064, .068), (0.95, .045, .047), (1.1, .046, .049), (1.35, .048, .054), (1.9, .028, .030), (2, .030, .032)])
# z, raio x, raio y, deslocamento y
TRONCO = [(0.775, .070, .062, .004), (0.815, .128, .084, .004), (0.86, .142, .090, .006), (0.93, .118, .080, .004), (1.00, .098, .068, .002),
          (1.07, .108, .072, 0), (1.14, .126, .082, -.004), (1.20, .138, .084, -.002), (1.25, .156, .076, .002), (1.285, .132, .064, .004),
          (1.31, .060, .050, .004), (1.33, .036, .036, .004)]


def aneis_tronco(z0, z1, folga=0.0, extra=None):
    f = interp(TRONCO)
    zs = [z0] + [t[0] for t in TRONCO if z0 + 0.012 < t[0] < z1 - 0.012] + [z1]
    saida = []
    for z in zs:
        rx, ry, dy = f(z)
        k = extra(z) if extra else 0
        saida.append((V((0, dy, z)), rx + folga + k, ry + folga + k, peso_tronco(z)))
    return saida


def braco(peca, s, mat, t0, t1, folga=0.0, punho=0.0, tampas=(True, True), mats=None):
    p = "left" if s > 0 else "right"
    passos = [t0] + [t for t in (0.12, 0.28, 0.55, 0.82, 1.0, 1.18, 1.45, 1.75) if t0 + 0.05 < t < t1 - 0.05] + [t1]

    def raio(t):
        rx, ry = RAIO_BRACO(t)
        k = folga + punho * max(0, (t - 1) / 1)
        return rx + k, ry + k

    a, b, c = lado(OMBRO, s), lado(COTOVELO, s), lado(PULSO, s)
    peca.tubo(caminho(a, b, c, p + "UpperArm", p + "LowerArm", p + "Shoulder", passos, raio), mat, 16, *tampas)


def perna(peca, s, mat, t0, t1, folga=0.0, boca=0.0, tampas=(True, True)):
    p = "left" if s > 0 else "right"
    passos = [t0] + [t for t in (0.15, 0.35, 0.65, 0.86, 1.0, 1.14, 1.35, 1.6, 1.85) if t0 + 0.05 < t < t1 - 0.05] + [t1]

    def raio(t):
        rx, ry = RAIO_PERNA(t)
        k = folga + boca * max(0, (t - 1) / 1) ** 2
        return rx + k, ry + k

    a, b, c = lado(QUADRIL, s), lado(JOELHO, s), lado(TORNOZELO, s)
    peca.tubo(caminho(a, b, c, p + "UpperLeg", p + "LowerLeg", "hips", passos, raio), mat, 18, *tampas)


# ---------- pele ----------

def cabeca():
    pc = Peca()
    H = {"head": 1}
    seg, an = 32, 22
    for j in range(an + 1):
        f = math.pi * j / an
        for i in range(seg):
            a = TAU * i / seg
            x, y, z = math.sin(f) * math.cos(a), math.sin(f) * math.sin(a), math.cos(f)
            rx, ry, rz = 0.128, 0.136, 0.148
            px, py, pz = x * rx, y * ry, z * rz
            if z < 0:
                k = z * z
                px *= 1 - 0.42 * k ** 1.2  # afina ate o queixo
                if y < 0:
                    py *= 1 - 0.06 * k
                else:
                    py *= 1 - 0.34 * k  # nuca
                pz *= 1 - 0.07 * max(0, y)
            if y < -0.6:
                py *= 1 - 0.05 * min(1, (-y - 0.6) / 0.4)  # rosto mais reto
            pc.vert(CENTRO_CABECA + V((px, py, pz)), H)
    for j in range(an):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            pc.face([a, a + seg, b + seg, b], "rosto")
    pc.objeto("pele__cabeca", suave=1, uv_rosto=True)

    pc = Peca()
    # nariz pequeno e orelhas
    pc.tubo([(CENTRO_CABECA + V((0, -0.128, -0.030)), .010, .010, H), (CENTRO_CABECA + V((0, -0.139, -0.044)), .006, .005, H)], "pele", 8)
    for s in (-1, 1):
        pc.bola(CENTRO_CABECA + V((0.126 * s, 0.012, -0.025)), (.014, .024, .034), "pele", H, 12, 8)
    pc.tubo([(V((0, 0.006, 1.28)), .040, .040, {"chest": .5, "neck": .5}), (V((0, 0.004, 1.34)), .033, .034, {"neck": 1}),
             (V((0, 0.004, 1.40)), .034, .036, {"neck": .4, "head": .6})], "pele", 16)
    pc.objeto("pele__base", suave=1)


def maos():
    pc = Peca()
    for s, p in ((1, "left"), (-1, "right")):
        H = {p + "Hand": 1}
        pulso = lado(PULSO, s)
        d = (pulso - lado(COTOVELO, s)).normalized()
        fora = V((s, 0, 0)) - d * d.x * s
        fora.normalize()
        frente = V((0, -1, 0))
        pc.tubo([(pulso - d * 0.012, .017, .015, {p + "LowerArm": .5, p + "Hand": .5}), (pulso + d * 0.022, .016, .027, H),
                 (pulso + d * 0.052, .014, .030, H), (pulso + d * 0.066, .010, .027, H)], "pele", 12)
        for k, comp in enumerate((0.042, 0.050, 0.048, 0.036)):
            base = pulso + d * 0.062 + frente * (0.019 - k * 0.0128)
            pc.tubo([(base, .0070, .0070, H), (base + d * comp * 0.55 - fora * 0.004, .0064, .0064, H),
                     (base + d * comp - fora * 0.012, .0050, .0050, H)], "pele", 8)
        base = pulso + d * 0.020 + frente * 0.022
        pc.tubo([(base, .010, .010, H), (base + d * 0.026 + frente * 0.012, .0080, .0080, H), (base + d * 0.046 + frente * 0.016, .0058, .0058, H)], "pele", 8)
    pc.objeto("pele__maos", suave=1)


def pele_corpo():
    pc = Peca()
    for s in (-1, 1):
        braco(pc, s, "pele", 0.02, 1.98)
    pc.objeto("pele__bracos")
    pc = Peca()
    for s in (-1, 1):
        perna(pc, s, "pele", 0.05, 1.98, folga=-0.003)
    pc.objeto("pele__pernas")
    pc = Peca()
    pc.tubo(aneis_tronco(0.80, 1.31, -0.004), "pele", 24)
    pc.objeto("pele__tronco")


# ---------- cabelo ----------

def na_cabeca(az, el, folga=1.0):
    """Ponto em volta da cabeca. az: 0 = frente, 90 = lado esquerdo do boneco; el: 0 = linha dos olhos, 90 = topo."""
    a, e = math.radians(az), math.radians(el)
    return CENTRO_CABECA + V((math.sin(a) * math.cos(e) * 0.140, -math.cos(a) * math.cos(e) * 0.148, math.sin(e) * 0.160)) * folga


def catmull(pts, t):
    n = len(pts) - 1
    i = min(int(t * n), n - 1)
    u = t * n - i
    p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, n)]
    return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3)


def mecha(pc, pts, larg, esp=None, ponta=0.06, passos=8, mat="cabelo", osso="head"):
    """Mecha achatada que afina na ponta, com a face larga virada para fora da cabeca."""
    esp = esp or larg * 0.42
    aneis = []
    pontos = [catmull(pts, i / passos) for i in range(passos + 1)]
    lados = 8
    base = len(pc.v)
    for i, p in enumerate(pontos):
        t = i / passos
        d = (pontos[min(i + 1, passos)] - pontos[max(i - 1, 0)]).normalized()
        fora = p - V((0, 0, min(p.z, CENTRO_CABECA.z)))
        fora -= d * fora.dot(d)
        fora.normalize()
        u = d.cross(fora).normalized()
        k = (0.55 + 0.45 * math.sin(min(1, t * 2.2) * math.pi / 2)) * (1 - (1 - ponta) * t ** 2.2)
        pesos = {osso: 1}
        for j in range(lados):
            a = TAU * j / lados
            pc.vert(p + u * (math.cos(a) * larg * k) + fora * (math.sin(a) * esp * k), pesos)
    for i in range(passos):
        for j in range(lados):
            a, b = base + i * lados + j, base + i * lados + (j + 1) % lados
            pc.face([a, b, b + lados, a + lados], mat)
    for i, sentido in ((0, True), (passos, False)):
        ids = [base + i * lados + j for j in range(lados)]
        pc.face(ids[::-1] if sentido else ids, mat)


def calota(pc, frente=38, lados_el=-8, nuca=-38, folga=1.045):
    """Couro cabeludo: desce pouco na testa, mais dos lados e na nuca."""
    seg, an = 32, 10
    base = len(pc.v)
    for j in range(an + 1):
        for i in range(seg):
            az = 360 * i / seg
            c = math.cos(math.radians(az))
            limite = lados_el + (frente - lados_el) * c ** 2 if c > 0 else lados_el + (nuca - lados_el) * c ** 2
            el = 90 - (90 - limite) * j / an
            p = na_cabeca(az, min(el, 89.5), folga)
            pc.vert(p, {"head": 1})
    for j in range(an):
        for i in range(seg):
            a, b = base + j * seg + i, base + j * seg + (i + 1) % seg
            pc.face([a, a + seg, b + seg, b], "cabelo")
    pc.face([base + i for i in range(seg)], "cabelo")


def franja(pc, lista, larg=0.030):
    """lista: (az da ponta, el da ponta, az da raiz). Mechas do alto da cabeca ate a testa."""
    for az1, el1, az0 in lista:
        mecha(pc, [na_cabeca(az0, 76, 1.04), na_cabeca((az0 + az1) / 2, 50, 1.14), na_cabeca(az1, el1, 1.10)], larg, larg * 0.36)


def topo(pc, rng, n=16, larg=0.038, altura=1.09):
    """Mechas largas que cobrem o alto, saindo do redemoinho."""
    for i in range(n):
        az = 360 * i / n + rng.uniform(-8, 8)
        c = math.cos(math.radians(az))
        fim = 40 if c > 0.5 else 2 if c > -0.3 else -22
        mecha(pc, [na_cabeca(180, 82, 1.02), na_cabeca(az, 62, altura), na_cabeca(az + rng.uniform(-10, 10), fim + rng.uniform(-6, 8), altura - 0.01)], larg, larg * 0.3)


def cabelos():
    rng = random.Random(7)
    frente_lisa = [(-46, 8, -20), (-30, 20, -12), (-14, 17, -4), (2, 23, 2), (18, 17, 8), (34, 21, 15), (48, 6, 24)]

    def fecha(pc, nome):
        pc.objeto("cabelo__" + nome, suave=0)

    pc = Peca()  # curto
    calota(pc, 40, -4, -30)
    topo(pc, rng, 18, 0.036, 1.09)
    franja(pc, [(-40, 14, 10), (-22, 22, 18), (-4, 19, 26), (16, 26, 34), (36, 20, 40)], 0.030)
    for s in (-1, 1):
        mecha(pc, [na_cabeca(62 * s, 40, 1.05), na_cabeca(70 * s, 8, 1.10), na_cabeca(66 * s, -22, 1.05)], 0.022)
    fecha(pc, "curto")

    pc = Peca()  # espetado
    calota(pc, 40, -6, -34)
    topo(pc, rng, 14, 0.036, 1.07)
    franja(pc, [(-42, 8, -14), (-24, 18, -4), (-6, 10, 2), (14, 20, 10), (30, 12, 16), (46, 16, 24)], 0.028)
    for az, el, comp in [(0, 72, 1.42), (50, 66, 1.45), (-55, 64, 1.46), (110, 58, 1.48), (-115, 56, 1.46), (160, 68, 1.44), (-160, 45, 1.48),
                         (90, 30, 1.38), (-92, 28, 1.40), (135, 18, 1.46), (-135, 14, 1.44), (180, 24, 1.50), (178, -6, 1.40), (25, 82, 1.40), (-30, 78, 1.38)]:
        mecha(pc, [na_cabeca(az, el - 14, 1.0), na_cabeca(az + 6, el, 1.20), na_cabeca(az + 16, el + 6, comp + 0.14)], 0.046, 0.022, 0.0)
    for s in (-1, 1):
        mecha(pc, [na_cabeca(58 * s, 36, 1.05), na_cabeca(70 * s, 4, 1.11), na_cabeca(62 * s, -30, 1.12)], 0.022)
    fecha(pc, "espetado")

    pc = Peca()  # chanel
    calota(pc, 42, -20, -45)
    topo(pc, rng, 18, 0.038, 1.10)
    franja(pc, frente_lisa, 0.031)
    for i in range(17):
        az = 60 + i * 15
        s = 1 if az <= 180 else -1
        mecha(pc, [na_cabeca(az, 55, 1.06), na_cabeca(az, 6, 1.20), na_cabeca(az, -34, 1.22), na_cabeca(az - 4 * s, -52, 1.04)], 0.040, 0.015, 0.2)
    fecha(pc, "chanel")

    def comprido(pc, az, z_fim, abre, larg):
        a = math.radians(az)
        fora = V((math.sin(a), -math.cos(a), 0))
        fim = V((fora.x * abre, fora.y * abre + 0.02, z_fim))
        mecha(pc, [na_cabeca(az, 52, 1.07), na_cabeca(az, -4, 1.20), V((fora.x * 0.16, fora.y * 0.14 + 0.02, 1.34)),
                   V((fora.x * (abre - 0.02), fora.y * (abre - 0.02) + 0.03, (1.34 + z_fim) / 2)), fim], larg, 0.016, 0.08, 14)

    pc = Peca()  # longo
    calota(pc, 42, -20, -45)
    topo(pc, rng, 18, 0.038, 1.10)
    franja(pc, frente_lisa, 0.030)
    for i, az in enumerate(range(92, 269, 13)):
        comprido(pc, az, 1.00 + (i % 3) * 0.035, 0.175 + (i % 2) * 0.015, 0.042)
    for s in (-1, 1):
        mecha(pc, [na_cabeca(56 * s, 46, 1.07), na_cabeca(70 * s, -6, 1.17), V((0.135 * s, -0.075, 1.33)), V((0.118 * s, -0.108, 1.17))], 0.025, 0.012, 0.08, 12)
    fecha(pc, "longo")

    pc = Peca()  # chiquinhas
    calota(pc, 42, -14, -40)
    topo(pc, rng, 18, 0.036, 1.08)
    franja(pc, frente_lisa, 0.030)
    for s in (-1, 1):
        no = na_cabeca(112 * s, 24, 1.12)
        pc.bola(no, (.030, .030, .030), "acess", {"head": 1}, 12, 8)
        for k in range(7):
            dx, dy = rng.uniform(-.035, .035), rng.uniform(-.035, .035)
            mecha(pc, [no, no + V((0.085 * s + dx, 0.03 + dy, -0.02)), V((0.245 * s + dx, 0.05 + dy, 1.32)),
                       V((0.215 * s + dx * 1.4, 0.04 + dy, 1.16)), V((0.265 * s + dx, 0.03 + dy, 1.00 + rng.uniform(-.03, .05)))], 0.034, 0.018, 0.05, 14)
        mecha(pc, [na_cabeca(56 * s, 40, 1.07), na_cabeca(70 * s, -2, 1.14), na_cabeca(62 * s, -46, 1.10)], 0.020)
    fecha(pc, "chiquinhas")

    pc = Peca()  # rabo de cavalo
    calota(pc, 42, -16, -40)
    topo(pc, rng, 18, 0.036, 1.07)
    franja(pc, [(-46, 4, -26), (-28, 20, -18), (-8, 25, -12), (40, 22, 0), (54, 6, 12)], 0.030)
    no = na_cabeca(180, 40, 1.12)
    pc.bola(no, (.040, .032, .040), "acess", {"head": 1}, 12, 8)
    for k in range(10):
        dx, dy = rng.uniform(-.05, .05), rng.uniform(-.03, .04)
        mecha(pc, [no, no + V((dx * 0.6, 0.09, 0.025)), V((dx, 0.245 + dy, 1.42)), V((dx * 1.3, 0.215 + dy, 1.22)),
                   V((dx, 0.225 + dy, 1.04 + rng.uniform(-.04, .07)))], 0.040, 0.022, 0.05, 14)
    for s in (-1, 1):
        mecha(pc, [na_cabeca(54 * s, 40, 1.06), na_cabeca(68 * s, -4, 1.13), na_cabeca(64 * s, -44, 1.08)], 0.017)
    fecha(pc, "rabo")

    pc = Peca()  # coque
    calota(pc, 42, -14, -40)
    topo(pc, rng, 18, 0.036, 1.07)
    franja(pc, frente_lisa, 0.028)
    no = na_cabeca(180, 62, 1.22)
    pc.bola(no, (.068, .068, .062), "cabelo", {"head": 1}, 16, 12)
    for k in range(10):
        a = TAU * k / 10
        mecha(pc, [no + V((math.cos(a) * .045, math.sin(a) * .045, -.035)), no + V((math.cos(a + 1.1) * .078, math.sin(a + 1.1) * .078, .005)),
                   no + V((math.cos(a + 2.2) * .030, math.sin(a + 2.2) * .030, .064))], 0.022, 0.012)
    for s in (-1, 1):
        mecha(pc, [na_cabeca(56 * s, 40, 1.07), na_cabeca(72 * s, -6, 1.14), na_cabeca(60 * s, -48, 1.14)], 0.014)
    fecha(pc, "coque")

    pc = Peca()  # topete
    calota(pc, 40, 4, -26)
    topo(pc, rng, 14, 0.032, 1.05)
    for az in range(-40, 41, 16):
        mecha(pc, [na_cabeca(az, 42, 1.0), na_cabeca(az * 0.8, 62, 1.34), na_cabeca(az * 0.5 + 20, 82, 1.34), na_cabeca(180, 66, 1.08)], 0.034, 0.022)
    fecha(pc, "topete")

    pc = Peca()  # black power
    calota(pc, 42, -14, -40)
    for el in range(-20, 91, 17):
        n = max(1, round(17 * math.cos(math.radians(el))))
        for i in range(n):
            az = 360 * i / n + el
            if math.cos(math.radians(az)) > 0.4 and el < 40:
                continue
            p = na_cabeca(az, min(el, 89), 1.30)
            r = 0.052 + rng.uniform(-.006, .008)
            pc.bola(p, (r, r, r), "cabelo", {"head": 1}, 10, 7)
    fecha(pc, "black")


# ---------- roupas de cima ----------

def tronco_aberto(pc, z0, z1, folga, abre, mat, extra=None, lados=28):
    """Jaqueta aberta: o tronco sem a faixa da frente."""
    aneis = aneis_tronco(z0, z1, folga, extra)
    f = interp(TRONCO)
    ids = []
    for c, rx, ry, pesos in aneis:
        meia = abre(c.z)
        ids.append([])
        for k in range(lados + 1):
            a = meia + (TAU - 2 * meia) * k / lados  # 0 = frente
            ids[-1].append(pc.vert(c + V((math.sin(a) * rx, -math.cos(a) * ry, 0)), pesos))
    for i in range(len(aneis) - 1):
        for k in range(lados):
            pc.face([ids[i][k], ids[i][k + 1], ids[i + 1][k + 1], ids[i + 1][k]], mat)


def gola(pc, z, raio, grossura, mat, y=0.004, caida=0.0, seg=24, pesos=None):
    """Aro em volta do pescoco; `caida` abaixa a frente."""
    pesos = pesos or {"chest": .7, "neck": .3}
    lados = 8
    base = len(pc.v)
    for i in range(seg):
        a = TAU * i / seg
        d = V((math.sin(a), -math.cos(a), 0))
        c = V((d.x * raio, d.y * raio * 0.9 + y, z - caida * max(0, math.cos(a))))
        for j in range(lados):
            b = TAU * j / lados
            pc.vert(c + d * (math.cos(b) * grossura) + V((0, 0, math.sin(b) * grossura)), pesos)
    for i in range(seg):
        for j in range(lados):
            a, b = base + i * lados + j, base + i * lados + (j + 1) % lados
            c, d = base + (i + 1) % seg * lados + j, base + (i + 1) % seg * lados + (j + 1) % lados
            pc.face([a, c, d, b], mat)


def ombros(pc, mat, folga):
    for s in (-1, 1):
        p = "left" if s > 0 else "right"
        pc.bola(lado(V((0.128, 0.002, 1.240)), s), (0.040 + folga, 0.040 + folga, 0.034 + folga), mat, {p + "Shoulder": .5, "chest": .5}, 14, 10)


def cimas():
    def mangas(pc, mat, t1, folga, punho=0.0):
        for s in (-1, 1):
            braco(pc, s, mat, 0.03, t1, folga, punho, (True, True))

    pc, det = Peca(), Peca()  # camiseta
    pc.tubo(aneis_tronco(0.91, 1.318, 0.009), "cima", 28)
    ombros(pc, "cima", 0.006)
    mangas(pc, "cima", 0.62, 0.010)
    gola(det, 1.315, 0.047, 0.008, "cima2", caida=0.012)
    fundir("cima__camiseta", pc, det)

    pc = Peca()  # regata
    pc.tubo(aneis_tronco(0.91, 1.275, 0.009), "cima", 28)
    for s in (-1, 1):
        pc.tubo([(V((0.085 * s, -0.052, 1.255)), .018, .012, {"chest": 1}), (V((0.082 * s, 0, 1.303)), .018, .013, {"chest": 1}),
                 (V((0.085 * s, 0.056, 1.255)), .018, .012, {"chest": 1})], "cima", 10)
    fundir("cima__regata", pc)

    pc, det = Peca(), Peca()  # moletom com capuz
    pc.tubo(aneis_tronco(0.925, 1.318, 0.022), "cima", 28)
    ombros(pc, "cima", 0.014)
    for s in (-1, 1):
        braco(pc, s, "cima", 0.03, 1.86, 0.020, -0.006)
        braco(det, s, "cima2", 1.80, 1.96, 0.012, 0.0, (False, False))
    pc.bola(V((0, 0.086, 1.265)), (.090, .056, .072), "cima", {"chest": 1}, 16, 12, Matrix.Rotation(math.radians(-20), 3, "X"))
    det.tubo(aneis_tronco(0.915, 0.958, 0.031), "cima2", 28, False, False)
    gola(det, 1.318, 0.064, 0.021, "cima", y=0.012, caida=0.030)
    H = {"chest": 1}
    for s in (-1, 1):
        det.tubo([(V((0.028 * s, -0.099, 1.268)), .0045, .0045, H), (V((0.033 * s, -0.116, 1.19)), .0045, .0045, H),
                  (V((0.035 * s, -0.115, 1.135)), .0055, .0055, H)], "branco", 8)
    det.tubo([(V((0, -0.084, 0.975)), .068, .016, {"hips": .5, "spine": .5}), (V((0, -0.086, 1.045)), .048, .012, {"spine": 1})], "cima", 14)
    fundir("cima__moletom", pc, det)

    pc, det = Peca(), Peca()  # jaqueta aberta
    det.tubo(aneis_tronco(0.91, 1.31, 0.006), "cima2", 24, False, True)
    abre = lambda z: 0.34 + max(0, z - 1.15) * 3.2
    tronco_aberto(det, 0.905, 1.29, 0.022, abre, "cima")
    ombros(pc, "cima", 0.016)
    for s in (-1, 1):
        braco(pc, s, "cima", 0.03, 1.82, 0.018, -0.002)
        braco(det, s, "preto", 1.77, 1.92, 0.012, 0.0, (False, False))
    gola(det, 1.314, 0.056, 0.014, "cima", y=0.008, caida=0.01)
    fundir("cima__jaqueta", pc, det)

    pc, det = Peca(), Peca()  # camisa com gravata
    pc.tubo(aneis_tronco(0.92, 1.318, 0.008), "cima2", 28)
    ombros(pc, "cima2", 0.005)
    for s in (-1, 1):
        braco(pc, s, "cima2", 0.03, 1.86, 0.009)
        braco(det, s, "cima2", 1.80, 1.94, 0.012, 0.0, (False, False))
        det.tubo([(V((0.012 * s, -0.052, 1.327)), .016, .006, {"chest": 1}), (V((0.040 * s, -0.073, 1.293)), .018, .005, {"chest": 1}),
                  (V((0.050 * s, -0.082, 1.270)), .003, .003, {"chest": 1})], "cima2", 8)
    det.bola(V((0, -0.077, 1.284)), (.017, .012, .016), "cima", {"chest": 1}, 10, 8)
    det.tubo([(V((0, -0.084, 1.270)), .013, .005, {"chest": 1}), (V((0, -0.098, 1.19)), .019, .004, {"chest": 1}),
              (V((0, -0.091, 1.10)), .023, .004, {"spine": 1}), (V((0, -0.086, 1.05)), .026, .004, {"spine": 1}),
              (V((0, -0.083, 1.015)), .002, .002, {"spine": 1})], "cima", 8)
    fundir("cima__gravata", pc, det)

    pc, det = Peca(), Peca()  # kimono curto
    pc.tubo(aneis_tronco(0.945, 1.305, 0.016), "cima", 28)
    ombros(pc, "cima", 0.012)
    for s in (-1, 1):
        braco(pc, s, "cima", 0.03, 1.45, 0.014, 0.060)
        det.tubo([(V((0.062 * s, -0.064, 1.312)), .016, .008, {"chest": 1}), (V((0.030 * s, -0.113, 1.18)), .017, .008, {"chest": 1}),
                  (V((-0.030 * s, -0.102, 1.02)), .017, .008, {"spine": 1})], "cima2", 8)
    det.tubo(aneis_tronco(0.945, 1.015, 0.028), "preto", 28, False, False)
    fundir("cima__kimono", pc, det)


# ---------- roupas de baixo ----------

def saia(pc, z0, z1, raio0, raio1, pregas, mat, folga_y=0.78):
    """Saia: presa no quadril em cima e acompanhando um pouco as coxas embaixo."""
    seg, an = max(24, pregas * 4), 6
    base = len(pc.v)
    for j in range(an + 1):
        t = j / an
        z = z1 + (z0 - z1) * t
        r = raio1 + (raio0 - raio1) * t ** 0.8
        for i in range(seg):
            a = TAU * i / seg
            k = 1 + (0.07 * t if pregas and i % 4 < 2 else 0)
            x, y = math.sin(a) * r * k, -math.cos(a) * r * k * folga_y
            coxa = "leftUpperLeg" if x > 0 else "rightUpperLeg"
            peso = 0.62 * t * min(1, abs(x) / 0.06)
            pc.vert(V((x, y + 0.004, z)), {"hips": 1 - peso, coxa: peso} if peso > 0 else {"hips": 1})
    for j in range(an):
        for i in range(seg):
            a, b = base + j * seg + i, base + j * seg + (i + 1) % seg
            pc.face([a, b, b + seg, a + seg], mat)


def baixos():
    def quadril(pc, mat, folga, fechado=False):
        pc.tubo(aneis_tronco(0.775, 0.945, folga), mat, 24, True, fechado)

    def cos(pc, mat, folga):
        pc.tubo(aneis_tronco(0.920, 0.962, folga + 0.004), mat, 24, False, False)

    pc, det = Peca(), Peca()  # jeans
    quadril(pc, "baixo", 0.008, True)
    cos(det, "baixo2", 0.009)
    det.bola(V((0, -0.096, 0.94)), (.010, .006, .010), "ouro", {"hips": 1}, 8, 6)
    for s in (-1, 1):
        perna(pc, s, "baixo", 0.04, 1.93, 0.009, 0.006)
        perna(det, s, "baixo2", 1.88, 1.97, 0.015, 0.006, (False, False))
    fundir("baixo__jeans", pc, det)

    pc, det = Peca(), Peca()  # cargo
    quadril(pc, "baixo", 0.012, True)
    cos(det, "preto", 0.013)
    for s, p in ((1, "left"), (-1, "right")):
        perna(pc, s, "baixo", 0.04, 1.80, 0.015, 0.022)
        perna(det, s, "baixo2", 1.76, 1.88, 0.015, 0.010, (False, False))
        det.caixa(lado(V((0.162, 0.0, 0.59)), s), (.026, .082, .105), "baixo2", {p + "UpperLeg": 1})
    fundir("baixo__cargo", pc, det)

    pc, det = Peca(), Peca()  # short
    quadril(pc, "baixo", 0.010, True)
    cos(det, "baixo2", 0.011)
    for s in (-1, 1):
        perna(pc, s, "baixo", 0.04, 0.62, 0.014, 0.0)
    fundir("baixo__short", pc, det)

    pc = Peca()  # saia de pregas
    cos(pc, "baixo2", 0.010)
    saia(pc, 0.62, 0.962, 0.218, 0.138, 14, "baixo")
    quadril(pc, "baixo2", 0.003)
    pc.objeto("baixo__saia", suave=1)

    pc = Peca()  # saia longa
    cos(pc, "baixo2", 0.010)
    saia(pc, 0.36, 0.962, 0.238, 0.138, 0, "baixo")
    quadril(pc, "baixo2", 0.003)
    pc.objeto("baixo__longa", suave=1)


# ---------- sapatos ----------

def sola(pc, x, H, mat, z0, alto, larg=0.050):
    pc.tubo([(V((x, 0.052, z0 + alto / 2)), larg * 0.68, alto / 2, H), (V((x, 0.015, z0 + alto / 2)), larg * 0.95, alto / 2, H),
             (V((x, -0.055, z0 + alto / 2)), larg, alto / 2, H), (V((x, -0.115, z0 + alto / 2)), larg * 0.94, alto / 2, H),
             (V((x, -0.142, z0 + alto / 2)), larg * 0.6, alto / 2, H)], mat, 14)


def pe(pc, x, H, mat, larg=0.045, alto=0.040, z=0.055):
    pc.tubo([(V((x, 0.052, z)), larg * 0.72, alto * 0.9, H), (V((x, 0.015, z + 0.006)), larg * 0.92, alto * 1.05, H),
             (V((x, -0.050, z - 0.006)), larg, alto * 0.82, H), (V((x, -0.108, z - 0.014)), larg * 0.93, alto * 0.62, H),
             (V((x, -0.138, z - 0.018)), larg * 0.55, alto * 0.42, H)], mat, 14)


def sapatos():
    def pares(nome, fazer):
        pc = Peca()
        for s, p in ((1, "left"), (-1, "right")):
            fazer(pc, TORNOZELO.x * s, {p + "Foot": 1}, p, s)
        pc.objeto("sapato__" + nome)

    def tenis(pc, x, H, p, s):
        pe(pc, x, H, "sapato")
        sola(pc, x, H, "sola", 0.0, 0.030)
        pc.tubo([(V((x, 0.012, 0.075)), .040, .042, H), (V((x, 0.012, 0.118)), .037, .040, {p + "Foot": .5, p + "LowerLeg": .5})], "sapato", 14, False, False)
        pc.bola(V((x, -0.135, 0.040)), (.030, .016, .022), "sola", H, 10, 8)
        for k in range(3):
            pc.tubo([(V((x - 0.022, -0.035 - k * 0.028, 0.092 - k * 0.010)), .0042, .0042, H), (V((x + 0.022, -0.050 - k * 0.028, 0.089 - k * 0.010)), .0042, .0042, H)], "sola", 6)

    def bota(pc, x, H, p, s):
        L = {p + "LowerLeg": 1}
        pe(pc, x, H, "sapato", 0.049, 0.044, 0.060)
        sola(pc, x, H, "preto", 0.0, 0.036, 0.055)
        pc.tubo([(V((x, 0.012, 0.070)), .048, .050, H), (V((x, 0.010, 0.13)), .050, .054, {p + "Foot": .4, p + "LowerLeg": .6}),
                 (V((x * 0.985, 0.008, 0.245)), .060, .066, L)], "sapato", 16, False, False)
        pc.tubo([(V((x * 0.985, 0.008, 0.235)), .064, .070, L), (V((x * 0.985, 0.007, 0.262)), .063, .069, L)], "preto", 16, False, False)

    def social(pc, x, H, p, s):
        pe(pc, x, H, "sapato", 0.043, 0.033, 0.047)
        sola(pc, x, H, "preto", 0.0, 0.020, 0.046)
        pc.tubo([(V((x, -0.050, 0.070)), .034, .010, H), (V((x, -0.020, 0.084)), .030, .010, H)], "preto", 8)

    def chinelo(pc, x, H, p, s):
        pc.tubo([(V((x, 0.040, 0.048)), .026, .024, H), (V((x, -0.040, 0.042)), .034, .018, H), (V((x, -0.105, 0.034)), .036, .012, H),
                 (V((x, -0.128, 0.032)), .022, .009, H)], "pele", 12)
        pc.tubo([(V((x, 0.012, 0.045)), .028, .030, H), (V((x, 0.012, 0.10)), .028, .030, {p + "Foot": .5, p + "LowerLeg": .5})], "pele", 12, False, False)
        sola(pc, x, H, "sapato", 0.0, 0.028, 0.050)
        for k in (-1, 1):
            pc.tubo([(V((x, -0.096, 0.046)), .006, .006, H), (V((x + 0.022 * k, -0.065, 0.064)), .006, .006, H), (V((x + 0.038 * k, -0.025, 0.036)), .006, .006, H)], "sola", 8)

    pares("tenis", tenis)
    pares("bota", bota)
    pares("social", social)
    pares("chinelo", chinelo)


# ---------- acessorios ----------

def aro(pc, centro, raio, grossura, mat, pesos, giro=None, raio_y=None, arco=TAU, inicio=0, seg=24):
    giro = giro or Matrix.Identity(3)
    raio_y = raio_y or raio
    fechado = arco >= TAU - 1e-3
    pts = [V(centro) + giro @ V((math.cos(inicio + arco * i / seg) * raio, math.sin(inicio + arco * i / seg) * raio_y, 0)) for i in range(seg + 1)]
    lados = 6
    base = len(pc.v)
    n = seg if fechado else seg + 1
    eixo = giro @ V((0, 0, 1))
    for i in range(n):
        d = (pts[i] - V(centro)).normalized()
        for j in range(lados):
            b = TAU * j / lados
            pc.vert(pts[i] + d * (math.cos(b) * grossura) + eixo * (math.sin(b) * grossura), pesos)
    for i in range(n if fechado else n - 1):
        for j in range(lados):
            a, b = base + i * lados + j, base + i * lados + (j + 1) % lados
            c, d = base + (i + 1) % n * lados + j, base + (i + 1) % n * lados + (j + 1) % lados
            pc.face([a, c, d, b], mat)


def acessorios():
    H = {"head": 1}
    C = CENTRO_CABECA
    RX = lambda g: Matrix.Rotation(math.radians(g), 3, "X")
    RY = lambda g: Matrix.Rotation(math.radians(g), 3, "Y")

    def pronto(pc, grupo, nome, suave=1):
        pc.objeto(f"{grupo}__{nome}", suave=suave)

    pc = Peca()  # bone
    seg = 32
    base = len(pc.v)
    for j in range(8):
        for i in range(seg):
            az = 360 * i / seg
            el = 89 - (89 - (30 - 12 * (1 - math.cos(math.radians(az))) / 2)) * j / 7
            pc.vert(na_cabeca(az, el, 1.20), H)
    for j in range(7):
        for i in range(seg):
            a, b = base + j * seg + i, base + j * seg + (i + 1) % seg
            pc.face([a, a + seg, b + seg, b], "acess")
    pc.face([base + i for i in range(seg)], "acess")
    pc.tubo([(na_cabeca(0, 31, 1.18), .098, .010, H), (na_cabeca(0, 24, 1.45), .090, .008, H), (na_cabeca(0, 17, 1.68), .056, .005, H)], "acess", 14)
    pc.bola(na_cabeca(0, 89, 1.22), (.014, .014, .008), "branco", H, 8, 6)
    pronto(pc, "chapeu", "bone")

    pc = Peca()  # touca
    base = len(pc.v)
    for j in range(8):
        for i in range(seg):
            az = 360 * i / seg
            baixo = 27 - 34 * (1 - math.cos(math.radians(az))) / 2
            el = 89 - (89 - baixo) * j / 7
            pc.vert(na_cabeca(az, el, 1.22 if j < 6 else 1.20) + V((0, 0.02 * (1 - j / 7), 0.035 * (1 - j / 7))), H)
    for j in range(7):
        for i in range(seg):
            a, b = base + j * seg + i, base + j * seg + (i + 1) % seg
            pc.face([a, a + seg, b + seg, b], "acess" if j < 5 else "branco")
    pc.face([base + i for i in range(seg)], "acess")
    pc.bola(na_cabeca(180, 82, 1.50), (.036, .036, .036), "branco", H, 12, 10)
    pronto(pc, "chapeu", "touca")

    pc = Peca()  # cartola
    topo_c = C + V((0, 0.008, 0.160))
    pc.tubo([(topo_c, .172, .172, H), (topo_c + V((0, 0, 0.014)), .170, .170, H)], "preto", 28)
    pc.tubo([(topo_c + V((0, 0, 0.012)), .100, .100, H), (topo_c + V((0, 0, 0.10)), .100, .100, H), (topo_c + V((0, 0, 0.185)), .112, .112, H)], "preto", 28, False, True)
    pc.tubo([(topo_c + V((0, 0, 0.018)), .105, .105, H), (topo_c + V((0, 0, 0.052)), .105, .105, H)], "acess", 28, False, False)
    pronto(pc, "chapeu", "cartola", 0)

    pc = Peca()  # coroa
    base_c = C + V((0, 0.01, 0.170))
    pc.tubo([(base_c, .100, .100, H), (base_c + V((0, 0, 0.055)), .108, .108, H)], "ouro", 24, False, False)
    for i in range(8):
        a = TAU * i / 8
        d = V((math.cos(a), math.sin(a), 0))
        pc.tubo([(base_c + d * 0.106 + V((0, 0, 0.045)), .028, .006, H), (base_c + d * 0.115 + V((0, 0, 0.11)), .002, .002, H)], "ouro", 8)
        pc.bola(base_c + d * 0.117 + V((0, 0, 0.115)), (.010, .010, .010), "ouro", H, 8, 6)
        pc.bola(base_c + d * 0.108 + V((0, 0, 0.026)), (.012, .012, .012), "acess" if i % 2 else "vidro", H, 8, 6)
    pronto(pc, "chapeu", "coroa", 0)

    for nome, comp, larg in (("gato", 0.095, 0.046), ("coelho", 0.24, 0.036)):
        pc = Peca()
        for s in (-1, 1):
            raiz = na_cabeca(48 * s, 56, 1.12)
            d = V((0.42 * s, -0.02, 1)).normalized()
            for mat, k, dy, grosso in (("acess", 1.0, 0.0, 0.016), ("branco", 0.66, -0.014, 0.008)):
                pc.tubo([(raiz + V((0, dy, 0)), larg * k, grosso, H), (raiz + d * comp * 0.5 * k + V((0, dy, 0)), larg * k * (0.72 if comp < 0.15 else 1.0), grosso * 0.9, H),
                         (raiz + d * comp * k + V((0, dy, 0)), 0.004 if comp < 0.15 else larg * k * 0.55, 0.004, H)], mat, 12)
        aro(pc, C + V((0, 0.0, 0.0)), 0.162, 0.008, "acess", H, RX(90), 0.178, math.pi * 0.8, math.pi * 0.1)
        pronto(pc, "chapeu", nome)

    pc = Peca()  # antenas
    for s in (-1, 1):
        a, b = na_cabeca(70 * s, 66, 1.02), C + V((0.14 * s, -0.01, 0.30))
        pc.tubo([(a, .005, .005, H), (b, .005, .005, H)], "preto", 8)
        pc.bola(b, (.028, .028, .028), "ouro", H, 12, 10)
    aro(pc, C, 0.160, 0.007, "preto", H, RX(90), 0.176, math.pi * 0.7, math.pi * 0.15)
    pronto(pc, "chapeu", "antenas")

    def armacao(pc, mat, lente, rx, ry):
        for s in (-1, 1):
            c = C + V((0.052 * s, -0.150, -0.012))
            aro(pc, c, rx, 0.0038, mat, H, RX(90), ry, seg=20)
            if lente:
                pc.bola(c, (rx, 0.003, ry), lente, H, 16, 8)
            pc.tubo([(c + V((rx * s, 0, 0.006)), .0032, .0032, H), (C + V((0.140 * s, -0.075, -0.005)), .0032, .0032, H),
                     (C + V((0.143 * s, 0.012, -0.020)), .0032, .0032, H)], mat, 6)
        pc.tubo([(C + V((-0.052 + rx, -0.152, -0.006)), .0030, .0030, H), (C + V((0, -0.156, 0.000)), .0030, .0030, H),
                 (C + V((0.052 - rx, -0.152, -0.006)), .0030, .0030, H)], mat, 6)

    pc = Peca()
    armacao(pc, "preto", None, 0.038, 0.034)
    pronto(pc, "rosto", "oculos", 0)
    pc = Peca()
    armacao(pc, "preto", "preto", 0.042, 0.028)
    pronto(pc, "rosto", "escuros", 0)

    pc = Peca()  # mascara
    pc.tubo([(C + V((0, -0.100, -0.052)), .062, .040, H), (C + V((0, -0.106, -0.082)), .070, .046, H), (C + V((0, -0.082, -0.120)), .040, .030, H)], "preto", 18)
    for s in (-1, 1):
        pc.tubo([(C + V((0.058 * s, -0.11, -0.060)), .003, .003, H), (C + V((0.128 * s, -0.01, -0.030)), .003, .003, H)], "preto", 6)
    pronto(pc, "rosto", "mascara")

    pc = Peca()  # fones
    aro(pc, C + V((0, 0.012, -0.012)), 0.170, 0.012, "preto", H, RX(90), 0.196, math.pi, 0, 20)
    for s in (-1, 1):
        pc.bola(C + V((0.160 * s, 0.012, -0.030)), (.026, .046, .052), "preto", H, 14, 10)
        pc.bola(C + V((0.183 * s, 0.012, -0.030)), (.012, .032, .036), "acess", H, 14, 10)
    pronto(pc, "rosto", "fones", 0)

    P = {"chest": 1}
    pc = Peca()  # mochila
    pc.tubo([(V((0, 0.155, 1.00)), .085, .048, {"spine": 1}), (V((0, 0.165, 1.10)), .100, .068, {"spine": .5, "chest": .5}),
             (V((0, 0.155, 1.215)), .088, .058, P), (V((0, 0.135, 1.265)), .050, .030, P)], "acess", 18)
    pc.bola(V((0, 0.228, 1.065)), (.065, .022, .052), "preto", {"spine": 1}, 14, 10)
    for s in (-1, 1):
        pc.tubo([(V((0.072 * s, 0.10, 1.22)), .014, .006, P), (V((0.084 * s, 0.02, 1.318)), .014, .006, P), (V((0.088 * s, -0.085, 1.245)), .014, .006, P),
                 (V((0.094 * s, -0.104, 1.14)), .012, .006, P), (V((0.100 * s, -0.060, 1.07)), .010, .006, {"spine": 1})], "preto", 10)
    pronto(pc, "costas", "mochila")

    pc = Peca()  # asas
    for s in (-1, 1):
        for k in range(7):
            a = V((0.035 * s, 0.105, 1.20))
            m = V(((0.20 + 0.02 * k) * s, 0.17 + 0.006 * k, 1.34 - 0.055 * k))
            b = V(((0.44 - 0.025 * k) * s, 0.19, 1.40 - 0.13 * k))
            mecha(pc, [a, m, b], 0.042 - k * 0.002, 0.010, 0.05, 10, "branco", "chest")
    pronto(pc, "costas", "asas")

    pc = Peca()  # capa
    zs = [1.305, 1.22, 1.05, 0.86, 0.66, 0.46]
    seg = 14
    base = len(pc.v)
    for j, z in enumerate(zs):
        meia = 0.105 + (1.305 - z) * 0.17
        for i in range(seg + 1):
            u = i / seg * 2 - 1
            y = 0.066 + (1.305 - z) * 0.13 + (0.040 * (1 - u * u) if j < 3 else 0.02 * math.cos(u * 9) * j / 5) + (0.05 if j == 0 else 0.035)
            pesos = P if z > 1.1 else mistura("hips", "chest", (z - 0.80) / 0.3)
            pc.vert(V((u * meia, y - (0.075 * u * u if j == 0 else 0), z)), pesos)
    for j in range(len(zs) - 1):
        for i in range(seg):
            a = base + j * (seg + 1) + i
            pc.face([a, a + 1, a + seg + 2, a + seg + 1], "acess")
    gola(pc, 1.318, 0.060, 0.012, "acess", y=0.012, caida=0.018)
    pc.bola(V((0, -0.058, 1.295)), (.018, .010, .018), "ouro", P, 10, 8)
    pronto(pc, "costas", "capa")

    pc = Peca()  # cachecol
    gola(pc, 1.335, 0.052, 0.026, "acess", y=0.006, caida=0.014)
    pc.tubo([(V((0.035, -0.062, 1.325)), .028, .014, P), (V((0.050, -0.118, 1.22)), .030, .009, P), (V((0.056, -0.112, 1.08)), .034, .008, {"spine": 1})], "acess", 12)
    pronto(pc, "costas", "cachecol")


cabeca()
maos()
pele_corpo()
cabelos()
cimas()
baixos()
sapatos()
acessorios()

# ---------- fotos de conferencia ----------


def fotos(pasta):
    """Renderiza alguns conjuntos para conferir o formato das pecas."""
    conjuntos = {
        "a": ["cabelo__espetado", "cima__jaqueta", "baixo__cargo", "sapato__tenis"],
        "b": ["cabelo__chiquinhas", "cima__gravata", "baixo__saia", "sapato__social", "rosto__oculos"],
        "c": ["cabelo__longo", "cima__moletom", "baixo__jeans", "sapato__bota", "costas__mochila"],
        "d": ["cabelo__rabo", "cima__kimono", "baixo__longa", "sapato__chinelo", "chapeu__gato"],
    }
    sempre = ["pele__cabeca", "pele__base", "pele__maos", "pele__bracos"]
    CENA.render.engine = "BLENDER_WORKBENCH"
    CENA.display.shading.light = "STUDIO"
    CENA.display.shading.color_type = "MATERIAL"
    CENA.display.shading.show_object_outline = True
    CENA.render.resolution_x, CENA.render.resolution_y = 500, 850
    CENA.view_settings.view_transform = "Standard"
    CENA.world = bpy.data.worlds.new("fundo")
    CENA.world.color = (0.12, 0.13, 0.17)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 1.95
    CENA.collection.objects.link(cam)
    CENA.camera = cam
    malhas = [o for o in CENA.collection.objects if o.type == "MESH"]
    ESQUELETO.hide_render = True
    for nome, pecas in conjuntos.items():
        mostrar = set(pecas + sempre)
        if any(p.startswith("baixo__s") or p in ("baixo__longa",) for p in pecas):
            mostrar.add("pele__pernas")
        for o in malhas:
            o.hide_render = o.name not in mostrar
        for vista, ang in (("frente", 0), ("meio", 35), ("tras", 180)):
            a = math.radians(ang)
            cam.location = V((math.sin(a) * 4, -math.cos(a) * 4, 0.88))
            cam.rotation_euler = (math.radians(90), 0, a)
            CENA.render.filepath = str(Path(pasta) / f"{nome}-{vista}.png")
            bpy.ops.render.render(write_still=True)
    for o in malhas:
        o.hide_render = False


args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
if "--fotos" in args:
    fotos(args[args.index("--fotos") + 1])

SAIDA.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(SAIDA), export_format="GLB", export_yup=True, export_apply=False,
                          export_animations=False, export_skins=True, export_morph=False, export_texcoords=True,
                          export_normals=True, export_cameras=False, export_lights=False)
tris = sum(len(p.vertices) - 2 for o in CENA.collection.objects if o.type == "MESH" for p in o.data.polygons)
print(f"PRONTO {SAIDA} {SAIDA.stat().st_size // 1024} KB, {tris} triangulos no total")
