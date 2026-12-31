# Repinta o rosto na textura: blender -b --python blender/rosto_pintar.py -- nome entrada.glb face.png saida.glb
import json, sys
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

nome, entrada, face, saida = sys.argv[sys.argv.index("--") + 1:][:4]
F = json.loads((Path(__file__).parent / "rostos.json").read_text(encoding="utf-8"))[nome]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=entrada)
obj = next(o for o in bpy.context.scene.objects if o.type == "MESH")
me = obj.data
me.calc_loop_triangles()
co = [obj.matrix_world @ v.co for v in me.vertices]
tris = me.loop_triangles
uvs = me.uv_layers.active.data
bvh = BVHTree.FromPolygons(co, [tuple(t.vertices) for t in tris])


def pixels(img):
    w, h = img.size
    a = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(h, w, 4)


# Imagens ligadas ao material: cor, relevo e brilho.
bsdf = next(n for n in me.materials[0].node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def imagem_de(soquete):
    pilha = [l.from_node for l in bsdf.inputs[soquete].links]
    while pilha:
        n = pilha.pop()
        if n.type == "TEX_IMAGE":
            return n.image
        pilha += [l.from_node for i in n.inputs for l in i.links]


cor_img, rel_img, mr_img = imagem_de("Base Color"), imagem_de("Normal"), imagem_de("Roughness")
cor = pixels(cor_img)
H, W = cor.shape[:2]
frente = pixels(bpy.data.images.load(face))
FS = frente.shape[0]


def amostra(a, u, v):
    h, w = a.shape[:2]
    return a[np.clip((v * h).astype(int), 0, h - 1), np.clip((u * w).astype(int), 0, w - 1)]


x0, cz, rx, rz = F["x0"], F["centro_z"], F["raio_x"], F["raio_z"]
# Junta os pontos de textura visíveis de frente na área do rosto e do pescoço.
T, P = [], []  # (linha, coluna) e posição
for t in tris:
    p = [co[i] for i in t.vertices]
    c = (p[0] + p[1] + p[2]) / 3
    if not (abs(c.x - x0) < rx * 1.25 and 0.845 < c.z < (1.001 if "franja" in F else cz + rz * 1.15) and c.y < 0.02) or t.normal.y > -0.05:
        continue
    q = np.array([uvs[i].uv for i in t.loops]) * (W, H)
    lo, hi = np.floor(q.min(0)).astype(int) - 1, np.ceil(q.max(0)).astype(int) + 1
    xs, ys = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1]))
    xs, ys = xs.ravel(), ys.ravel()
    d = (q[1, 1] - q[2, 1]) * (q[0, 0] - q[2, 0]) + (q[2, 0] - q[1, 0]) * (q[0, 1] - q[2, 1])
    if abs(d) < 1e-9:
        continue
    l0 = ((q[1, 1] - q[2, 1]) * (xs + .5 - q[2, 0]) + (q[2, 0] - q[1, 0]) * (ys + .5 - q[2, 1])) / d
    l1 = ((q[2, 1] - q[0, 1]) * (xs + .5 - q[2, 0]) + (q[0, 0] - q[2, 0]) * (ys + .5 - q[2, 1])) / d
    l = np.stack([l0, l1, 1 - l0 - l1], 1)
    dentro = (l.min(1) > -0.08) & (xs >= 0) & (xs < W) & (ys >= 0) & (ys < H)
    if not dentro.any():
        continue
    pos = l[dentro] @ np.array(p)
    T.append(np.stack([ys[dentro], xs[dentro]], 1))
    P.append(pos)
T, P = np.concatenate(T), np.concatenate(P)
visivel = np.zeros(len(P), bool)
for i, p in enumerate(P):
    hit = bvh.ray_cast(Vector((p[0], -1, p[2])), Vector((0, 1, 0)))[0]
    visivel[i] = hit is not None and p[1] - hit.y < 0.0025
T, P = T[visivel], P[visivel]
atual = cor[T[:, 0], T[:, 1], :3]
r, g, b = atual[:, 0], atual[:, 1], atual[:, 2]
x, z = P[:, 0] - x0, P[:, 2]
if F["cabelo"] == "vermelho":
    cabelo = (g < r * 0.47) & (b < r * 0.45) & (r > 0.2)
elif F["cabelo"] == "preto":  # escuro e fora da testa, que fica limpa
    cabelo = ((r + g + b) / 3 < 0.3) & ~((np.abs(x) < 0.031) & (z < 0.963))
elif F["cabelo"] == "branco":
    cabelo = (atual.max(1) - atual.min(1) < 0.1) & ((r + g + b) / 3 > 0.42) & ~((np.abs(x) < 0.031) & (z < 0.963))
else:
    cabelo = (b > r - 0.045) & ((r + g + b) / 3 > 0.42)
# Dentro dos olhos antigos tudo é repintado, menos fio de cabelo por cima.
nos_olhos = ((np.abs(x) - F["olho_x"]) / (F["olho_l"] * .62)) ** 2 + ((z - F["olho_z"]) / (F["olho_a"] * .75)) ** 2 < 1
sobrancelhas = (np.abs(np.abs(x) - F["olho_x"]) < F["olho_l"] * .7) & (np.abs(z - F["sobrancelha_z"]) < 0.004)
if F["cabelo"] == "lilas":
    cabelo &= ~nos_olhos
elif F["cabelo"] == "vermelho":  # sobrancelha castanha antiga não é fio de cabelo
    cabelo &= ~(sobrancelhas & (g > r * 0.3))
queixo = (np.abs(x) < 0.027) & (z > 0.864) & (z < cz - rz * 0.72)  # ali não há cabelo, só mancha
cabelo &= ~queixo
dist = np.sqrt((x / rx) ** 2 + ((z - cz) / rz) ** 2)
alfa = np.clip((1.12 - dist) / 0.22, 0, 1)

# Cor da pele: a mediana das bochechas.
boche = (np.abs(np.abs(x) - 0.019) < 0.006) & (np.abs(z - F["nariz_z"]) < 0.005) & ~cabelo & (r > b + 0.1) & (r > 0.55)
pele = np.median(atual[boche], axis=0)
print("PELE", np.round(pele * 255).astype(int), "amostras", int(boche.sum()), "pontos", len(T))

# Sombreado suave: um pouco mais escuro nas bordas e sob o queixo, mais claro no meio.
luz = 1.03 - 0.07 * np.clip(dist, 0, 1) ** 3
base = np.clip(pele[None, :] * luz[:, None], 0, 1)
alfa[cabelo] = 0
novo = atual * (1 - alfa[:, None]) + base * alfa[:, None]

# Pescoço e queixo: tira a mancha acinzentada ou avermelhada, sem mexer na gola.
saturacao = atual.max(1) - atual.min(1)
media = (r + g + b) / 3
manchado = (saturacao < 0.24) | (g < r * 0.5) | (b > r - 0.06)
pescoco = manchado & (media < 0.8) & (media > 0.15) & (z < cz - rz * 0.72) & (z > 0.858) & (np.abs(x) < 0.028)
sombra = np.clip(0.95 - np.maximum(0, 0.874 - z) * 2.5, 0.86, 0.95)
peso = np.clip((0.028 - np.abs(x)) / 0.007, 0, 1) * np.clip((z - 0.858) / 0.006, 0, 1) * (1 - alfa)
novo[pescoco] = novo[pescoco] * (1 - peso[pescoco, None]) + (pele[None, :] * sombra[pescoco, None]) * peso[pescoco, None]

# Olhos, sobrancelhas, nariz e boca por cima.
u, v = 0.5 + x / 0.10, (z - 0.865) / 0.10
dentro = (u > 0) & (u < 1) & (v > 0) & (v < 1) & ~cabelo
traco = np.zeros((len(T), 4), np.float32)
traco[dentro] = amostra(frente, u[dentro], v[dentro])
a = traco[:, 3:4]
novo = novo * (1 - a) + traco[:, :3] * a
if "franja" in F:  # por baixo das mechas é cabelo, não pele nem olho
    pol = F["franja"]["area"]
    dentro_f = np.zeros(len(T), bool)
    for (x1, z1), (x2, z2) in zip(pol, pol[1:] + pol[:1]):
        cruza = (z1 > z) != (z2 > z)
        dentro_f ^= cruza & (x < (x2 - x1) * (z - z1) / (z2 - z1 + 1e-12) + x1)
    novo[dentro_f] = np.array(F["franja"]["cor"]) / 255 * 0.8
    alfa[dentro_f] = 1
cor[T[:, 0], T[:, 1], :3] = novo
pintado = np.maximum(alfa, a[:, 0]) > 0.5


def gravar(img, a):
    img.pixels.foreach_set(a.ravel())
    img.update()
    img.pack()


gravar(cor_img, cor)
# Onde foi repintado, o relevo e o brilho antigos (com os olhos tortos) são apagados.
for img, valor, canais in ((rel_img, (0.5, 0.5, 1.0), slice(0, 3)), (mr_img, (0.62, 0.0), slice(1, 3))):
    if not img:
        continue
    a2 = pixels(img)
    h2, w2 = a2.shape[:2]
    li, co2 = T[pintado, 0] * h2 // H, T[pintado, 1] * w2 // W
    a2[li, co2, canais] = valor
    gravar(img, a2)
bpy.ops.export_scene.gltf(filepath=saida, export_format="GLB", export_image_format="AUTO")
print("PRONTO", saida)
