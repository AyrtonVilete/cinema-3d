"""Desenha olhos, sobrancelhas, nariz e boca (fundo transparente) para repintar o rosto.
O quadro cobre 0,10 x 0,10 unidades do modelo, centrado no rosto, com z de 0,865 a 0,965."""
import json, sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter

S, E = 2048, 2  # tamanho final e superamostragem
PX = S * E / 0.10
FICHAS = json.loads((Path(__file__).parent / "rostos.json").read_text(encoding="utf-8"))


def pt(dx, z):
    return (S * E / 2 + dx * PX, (0.965 - z) * PX)


def bez(a, b, c, d, n=60):
    return [tuple((1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * b[i] + 3 * (1 - t) * t * t * c[i] + t ** 3 * d[i] for i in range(2))
            for t in (k / n for k in range(n + 1))]


def mm(v):
    return v / 1000 * PX


def faixa(img, pontos, grossuras, cor):
    """Traço que afina nas pontas."""
    d = ImageDraw.Draw(img)
    n = len(pontos) - 1
    for i, (x, y) in enumerate(pontos):
        t = i / n
        a, b, c = grossuras
        r = (a + (b - a) * min(1, t * 2) if t < .5 else b + (c - b) * (t - .5) * 2) / 2
        d.ellipse((x - r, y - r, x + r, y + r), fill=cor)


def borrado(base, desenhar, raio):
    c = Image.new("RGBA", base.size, (0, 0, 0, 0))
    desenhar(ImageDraw.Draw(c))
    base.alpha_composite(c.filter(ImageFilter.GaussianBlur(raio)))


def olho(img, f, lado):
    ex, ez, w, h = f["olho_x"] * lado, f["olho_z"], f["olho_l"], f["olho_a"]
    ponto = lambda u, v: pt(ex + u * lado * w / 2, ez + v * h / 2)  # u: -1 canto de dentro, 1 de fora
    cima = bez(ponto(-1, -.15), ponto(-.6, .9), ponto(.35, 1.2), ponto(1, .35))
    baixo = bez(ponto(1, .35), ponto(.65, -.75), ponto(-.45, -1.05), ponto(-1, -.15))
    contorno = cima + baixo
    mascara = Image.new("L", img.size, 0)
    ImageDraw.Draw(mascara).polygon(contorno, fill=255)
    bola = Image.new("RGBA", img.size, (250, 247, 246, 255))
    d = ImageDraw.Draw(bola)
    cx, cy = pt(ex - lado * w * .02, ez + h * .02)
    r = h * PX * .56
    escuro, meio, claro = (tuple(c) for c in f["iris"])
    d.ellipse((cx - r * 1.07, cy - r * 1.07, cx + r * 1.07, cy + r * 1.07), fill=escuro)
    for i in range(40):  # degradê: escuro em cima, claro embaixo
        t = i / 39
        cor = tuple(int(escuro[k] + (meio[k] - escuro[k]) * min(1, t * 1.7) + (claro[k] - meio[k]) * max(0, t * 1.9 - .9)) for k in range(3))
        k = 1 - t * .55
        d.ellipse((cx - r * k, cy - r * k + r * t * .42, cx + r * k, cy + r * k + r * t * .02), fill=cor)
    d.ellipse((cx - r * .42, cy - r * .42, cx + r * .42, cy + r * .42), fill=(22, 12, 20))
    borrado(bola, lambda g: g.polygon(cima + [ponto(1, .05), ponto(0, .45), ponto(-1, -.3)], fill=(60, 30, 55, 150)), mm(.7))
    d = ImageDraw.Draw(bola)
    bx, by = cx - r * .42, cy - r * .42
    d.ellipse((bx - r * .25, by - r * .27, bx + r * .25, by + r * .27), fill=(255, 255, 255))
    d.ellipse((cx + r * .33, cy + r * .33, cx + r * .55, cy + r * .55), fill=(255, 255, 255))
    bola.putalpha(mascara)
    img.alpha_composite(bola)
    linha = tuple(f["cilio"]) + (255,)
    h_ = f.get("homem", False)
    faixa(img, cima, (mm(.5), mm(1.05), mm(.8)) if h_ else (mm(.55), mm(1.35), mm(1.15)), linha)
    if not h_:
        faixa(img, bez(ponto(.82, .55), ponto(1.02, .55), ponto(1.14, .66), ponto(1.24, .92), 20), (mm(1.0), mm(.55), mm(.1)), linha)
    faixa(img, baixo[:len(baixo) // 2 + 6], (mm(.5), mm(.34), mm(.08)), linha[:3] + (200,))
    faixa(img, bez(ponto(-.75, .95), ponto(-.3, 1.55), ponto(.45, 1.6), ponto(.95, 1.02)), (mm(.08), mm(.36), mm(.1)), tuple(f["dobra"]) + (170,))
    s = f["sobrancelha_z"]
    faixa(img, bez(pt(ex - lado * w * .52, s - .0008), pt(ex - lado * w * .2, s + .0018), pt(ex + lado * w * .2, s + .0022), pt(ex + lado * w * .62, s + .0002)),
          (mm(2.0), mm(1.7), mm(.4)) if h_ else (mm(1.45), mm(1.1), mm(.2)), tuple(f["sobrancelha"]) + (245,))


def rosto(nome, f):
    img = Image.new("RGBA", (S * E, S * E), (0, 0, 0, 0))
    for lado in (-1, 1):
        x, y = pt(f["olho_x"] * 1.35 * lado, f["nariz_z"] + .004)
        borrado(img, lambda g: g.ellipse((x - mm(8), y - mm(4.5), x + mm(8), y + mm(4.5)), fill=(232, 105, 100, 0 if f.get("homem") else 34)), mm(3.6))
        olho(img, f, lado)
    nz, bz = f["nariz_z"], f["boca_z"]
    # nariz: sombra pequena embaixo da ponta e um brilho em cima
    borrado(img, lambda g: g.ellipse((*pt(-.0022, nz - .0006), *pt(.0022, nz - .0024)), fill=(176, 92, 78, 125)), mm(.45))
    borrado(img, lambda g: g.ellipse((*pt(-.0008, nz + .0026), *pt(.0008, nz + .0008)), fill=(255, 238, 228, 150)), mm(.4))
    for lado in (-1, 1):
        borrado(img, lambda g: g.ellipse((*pt(lado * .0017 - .0007, nz - .0009), *pt(lado * .0017 + .0007, nz - .0018)), fill=(120, 55, 50, 150)), mm(.18))
    # sombra de um lado do dorso, para o nariz aparecer de frente
    borrado(img, lambda g: g.line(bez(pt(.0016, nz + .0125), pt(.0012, nz + .008), pt(.0026, nz + .003), pt(.003, nz), 30), fill=(184, 104, 90, 88), width=int(mm(1.1))), mm(.6))
    borrado(img, lambda g: g.line([pt(-.0026, nz - .0004), pt(0, nz - .0016), pt(.0026, nz - .0004)], fill=(150, 72, 62, 120), width=int(mm(.45))), mm(.25))
    # boca
    w = f["boca_l"] / 2
    cor = tuple(f["labio"])
    topo = bez(pt(-w, bz + .0003), pt(-w * .55, bz + .0012), pt(-w * .3, bz + .0026), pt(0, bz + .0016)) + \
        bez(pt(0, bz + .0016), pt(w * .3, bz + .0026), pt(w * .55, bz + .0012), pt(w, bz + .0003))
    meio = bez(pt(w, bz + .0003), pt(w * .4, bz - .0007), pt(-w * .4, bz - .0007), pt(-w, bz + .0003))
    ImageDraw.Draw(img).polygon(topo + meio, fill=cor + (245,))
    baixo = bez(pt(-w * .86, bz - .0002), pt(-w * .45, bz - .0048), pt(w * .45, bz - .0048), pt(w * .86, bz - .0002))
    borrado(img, lambda g: g.polygon(baixo, fill=tuple(min(255, c + 22) for c in cor) + (190,)), mm(.22))
    faixa(img, bez(pt(-w * 1.08, bz + .0007), pt(-w * .45, bz - .001), pt(w * .45, bz - .001), pt(w * 1.08, bz + .0007)),
          (mm(.2), mm(.8), mm(.2)), (112, 38, 46, 255))
    borrado(img, lambda g: g.ellipse((*pt(-.0022, bz - .0016), *pt(.0004, bz - .0027)), fill=(255, 225, 220, 40 if f.get("homem") else 140)), mm(.3))
    img.resize((S, S), Image.LANCZOS).save(Path(sys.argv[1]) / f"face-{nome}.png")


for nome, ficha in FICHAS.items():
    rosto(nome, ficha)
