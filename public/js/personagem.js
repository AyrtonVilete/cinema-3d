// Personagens originais em estilo anime, montados em código: rosto, cabelo, roupa e membros.
// A frente é o -z. Mãos e pés continuam sendo pontos soltos que as animações movem;
// braços e pernas são ligados até eles a cada quadro.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const OMBRO = { x: 0.17, y: 0.98 };
const QUADRIL = { x: 0.095, y: 0.6 };
const R = 0.25; // raio da cabeça

// Sombra em três tons, como em desenho.
const tons = new THREE.DataTexture(new Uint8Array([120, 190, 255]), 3, 1, THREE.RedFormat);
tons.needsUpdate = true;

const toon = (cor, extra = {}) => new THREE.MeshToonMaterial({ color: cor, gradientMap: tons, ...extra });
const contorno = new THREE.MeshBasicMaterial({ color: "#1a1018", side: THREE.BackSide });

function peca(pai, g, m, x = 0, y = 0, z = 0) {
  const p = new THREE.Mesh(g, m);
  p.position.set(x, y, z);
  pai.add(p);
  return p;
}

/** Traço escuro em volta, desenhando a peça de novo um pouco maior e do avesso. */
function riscar(malha, folga = 1.045) {
  const c = new THREE.Mesh(malha.geometry, contorno);
  c.scale.setScalar(folga);
  malha.add(c);
  return malha;
}

// ---------- formas compartilhadas ----------

function cabecaGeo() {
  const g = new THREE.SphereGeometry(R, 32, 24);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y >= 0) continue;
    const f = (y / R) ** 2; // afina até o queixo
    p.setX(i, p.getX(i) * (1 - 0.34 * f));
    p.setZ(i, p.getZ(i) * (1 - 0.16 * f));
  }
  g.computeVertexNormals();
  return g;
}

/** Tubo que afina na ponta, usado nas mechas compridas. */
function mecha(pontos, raio, ponta = 0.12) {
  const curva = new THREE.CatmullRomCurve3(pontos.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curva, 14, raio, 10, false);
  const p = g.attributes.position, centro = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= 14; i++) {
    curva.getPointAt(i / 14, centro);
    const f = 1 - (1 - ponta) * (i / 14) ** 1.6;
    for (let j = 0; j <= 10; j++) {
      const n = i * 11 + j;
      v.fromBufferAttribute(p, n).sub(centro).multiplyScalar(f).add(centro);
      p.setXYZ(n, v.x, v.y, v.z);
    }
  }
  return g;
}

/** Espinho de cabelo apontando na direção dada. */
function tufo(x, y, z, dx, dy, dz, larg, comp, achatado = 0.55) {
  const g = new THREE.ConeGeometry(larg, comp, 12, 1);
  g.scale(1, 1, achatado);
  g.translate(0, comp / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize()));
  g.translate(x, y, z);
  return g;
}

/** Calota: o topo inteiro e, mais abaixo, só os lados e a nuca. */
function calota(baixo = 0.7) {
  const r = R * 1.07;
  return [
    new THREE.SphereGeometry(r, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.3),
    new THREE.SphereGeometry(r, 28, 14, Math.PI * 1.84, Math.PI * 1.32, Math.PI * 0.3, Math.PI * (baixo - 0.3)),
  ];
}

/** Franja: tufos caindo sobre a testa. `lista` = [x, comprimento, inclinação]. */
const franja = (lista, larg = 0.062) => lista.map(([x, comp, inc]) => tufo(x, 0.228, -0.168, inc, -1, -0.45, larg * 1.45, comp * 1.1, 0.32));

const CABELOS = {
  espetado: () => [
    ...calota(0.66),
    ...franja([[-0.14, 0.17, -0.45], [-0.065, 0.19, -0.2], [0.02, 0.15, 0.25], [0.1, 0.18, 0.45], [0.17, 0.14, 0.6]]),
    ...[[0, 0.24, 0, 0.1, 1, -0.25], [0.11, 0.22, 0.02, 0.7, 0.9, 0], [-0.12, 0.21, 0.02, -0.8, 0.85, -0.1], [0.05, 0.22, 0.11, 0.3, 0.7, 0.8], [-0.08, 0.2, 0.14, -0.4, 0.5, 0.9],
      [0.21, 0.09, 0.08, 1, 0.2, 0.4], [-0.21, 0.09, 0.08, -1, 0.15, 0.4], [0.1, 0.02, 0.22, 0.4, -0.3, 1], [-0.1, 0.02, 0.22, -0.4, -0.35, 1], [0, 0.12, 0.23, 0, 0.1, 1],
      [0.23, 0.02, -0.08, 0.35, -1, -0.05], [-0.23, 0.02, -0.08, -0.35, -1, -0.05]].map((t) => tufo(...t, 0.085, 0.2)),
  ],
  curto: () => [
    ...calota(0.68),
    ...franja([[-0.13, 0.16, 0.5], [-0.05, 0.18, 0.55], [0.04, 0.16, 0.5], [0.13, 0.12, 0.35]], 0.07),
    ...[[0.06, 0.24, -0.02, 0.8, 0.6, 0.1], [-0.05, 0.25, 0.04, 0.3, 0.9, 0.4], [0.23, -0.02, -0.07, 0.2, -1, 0], [-0.23, -0.02, -0.07, -0.2, -1, 0]].map((t) => tufo(...t, 0.07, 0.15)),
  ],
  chiquinhas: () => [
    ...calota(0.68),
    ...franja([[-0.15, 0.17, -0.3], [-0.075, 0.16, -0.05], [0, 0.17, 0.05], [0.075, 0.16, 0.1], [0.15, 0.17, 0.3]], 0.058),
    ...[-1, 1].flatMap((l) => [
      mecha([[l * 0.2, 0.15, 0.08], [l * 0.36, 0.14, 0.12], [l * 0.42, -0.12, 0.13], [l * 0.36, -0.42, 0.11], [l * 0.43, -0.66, 0.08]], 0.095),
      tufo(l * 0.22, -0.02, -0.11, l * 0.1, -1, -0.05, 0.045, 0.26),
    ]),
  ],
  longo: () => [
    ...calota(0.72),
    ...franja([[-0.14, 0.17, -0.25], [-0.07, 0.165, 0], [0, 0.16, 0], [0.07, 0.165, 0], [0.14, 0.17, 0.25]], 0.055),
    ...[-0.14, -0.07, 0, 0.07, 0.14].map((x) => mecha([[x, 0.12, 0.17], [x * 1.25, -0.12, 0.25], [x * 1.3, -0.4, 0.22], [x * 1.45, -0.62, 0.2]], 0.075, 0.2)),
    ...[-1, 1].map((l) => mecha([[l * 0.21, 0.13, -0.06], [l * 0.25, -0.08, -0.1], [l * 0.21, -0.35, -0.13]], 0.05)),
  ],
  chanel: () => [
    ...calota(0.72),
    ...franja([[-0.13, 0.15, -0.4], [-0.055, 0.17, -0.15], [0.03, 0.17, 0.15], [0.115, 0.15, 0.4]], 0.068),
    ...Array.from({ length: 9 }, (_, i) => {
      const a = -1.95 + i * 0.4875; // de um lado ao outro, passando pela nuca
      const s = Math.sin(a), c = Math.cos(a);
      return mecha([[s * 0.2, 0.14, c * 0.2], [s * 0.31, -0.04, c * 0.3], [s * 0.26, -0.2, c * 0.25]], 0.085, 0.3);
    }),
  ],
};

export const ESTILOS = [
  { cabelo: "espetado", tinta: "#1d1a22", olho: "#8a4b1f", pele: "#f7cfae", roupa: "jaqueta", calca: "#b99a6b", bolsos: true },
  { cabelo: "curto", tinta: "#4a2a1c", olho: "#6b7a2a", pele: "#eeba93", roupa: "capuz", calca: "#23232b", bolsos: true },
  { cabelo: "chiquinhas", tinta: "#e2783c", olho: "#2f7a4a", pele: "#fbd8bd", roupa: "gravata", calca: "#2a2833", saia: true },
  { cabelo: "longo", tinta: "#5c1f2c", olho: "#6a3fa0", pele: "#f3c7a8", roupa: "jaqueta", calca: "#28304f", fechada: true },
  { cabelo: "chanel", tinta: "#e9c268", olho: "#2b6fb3", pele: "#fbd5b8", roupa: "capa", calca: "#4a3340", saia: true },
];

const formas = {};
const forma = (nome, criar) => (formas[nome] ??= criar());
const olhos = new Map();

/** Olho grande de anime: íris em degradê, dois brilhos e o traço dos cílios. */
function texturaOlho(cor) {
  if (olhos.has(cor)) return olhos.get(cor);
  const c = Object.assign(document.createElement("canvas"), { width: 128, height: 160 });
  const g = c.getContext("2d");
  const oval = (x, y, rx, ry, tinta) => {
    g.fillStyle = tinta;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, 7);
    g.fill();
  };
  oval(64, 88, 52, 64, "#ffffff");
  const d = g.createLinearGradient(0, 36, 0, 148);
  d.addColorStop(0, "#160d14");
  d.addColorStop(0.45, cor);
  d.addColorStop(1, "#ffe6b0");
  oval(64, 92, 38, 54, d);
  oval(64, 90, 17, 27, "#140b12");
  oval(48, 66, 13, 17, "#ffffff");
  oval(82, 122, 7, 8, "#ffffff");
  g.strokeStyle = "#1c1016";
  g.lineCap = "round";
  g.lineWidth = 17;
  g.beginPath();
  g.moveTo(8, 60);
  g.quadraticCurveTo(58, 4, 120, 44);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  olhos.set(cor, t);
  return t;
}

// ---------- membros ----------

const cima = new THREE.Vector3(0, 1, 0);
const tmp = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

/** Um braço ou perna de duas partes. */
function membro(pai, mat1, mat2, raios, comprimento) {
  const osso = (r1, r2, mat) => {
    const m = peca(pai, new THREE.CylinderGeometry(r2, r1, 1, 12), mat);
    riscar(m, 1).children[0].scale.set(1.14, 1, 1.14);
    return m;
  };
  return {
    a: osso(raios[0], raios[1], mat1), b: osso(raios[1], raios[2], mat2),
    junta: peca(pai, new THREE.SphereGeometry(raios[1], 12, 10), mat1), comprimento,
  };
}

function esticar(m, de, ate) {
  const d = tmp[4].subVectors(ate, de);
  const n = d.length() || 1e-4;
  m.position.addVectors(de, ate).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(cima, d.divideScalar(n));
  m.scale.y = n;
}

/** Leva o membro do ombro (ou quadril) até a mão (ou pé), dobrando para `lado`. */
function ligar(m, de, ate, lado) {
  const d = tmp[2].subVectors(ate, de);
  const dist = d.length() || 1e-4;
  const meio = tmp[3].copy(de).addScaledVector(d, 0.5);
  const sobra = (m.comprimento / 2) ** 2 - (dist / 2) ** 2;
  if (sobra > 0) {
    d.divideScalar(dist);
    lado.addScaledVector(d, -lado.dot(d)).normalize();
    meio.addScaledVector(lado, Math.sqrt(sobra));
  }
  m.junta.position.copy(meio);
  esticar(m.a, de, meio);
  esticar(m.b, meio, ate);
}

/** Atualiza braços e pernas depois que as animações moveram mãos, pés e corpo. */
export function ligarMembros(av) {
  av.corpo.updateMatrix();
  for (let i = 0; i < 2; i++) {
    const l = i ? 1 : -1;
    const ombro = tmp[0].set(l * OMBRO.x, OMBRO.y, 0);
    const mao = av.maos[i].position;
    ligar(av.bracos[i], ombro, mao, new THREE.Vector3(l * 0.6, -0.2, 0.8));
    const quadril = tmp[1].set(l * QUADRIL.x, QUADRIL.y, 0).applyMatrix4(av.corpo.matrix);
    const pe = av.pes[i].position;
    // O joelho dobra para a frente do corpo (e para cima quando está deitado).
    ligar(av.pernas[i], quadril, pe, new THREE.Vector3(0, 0, -1).applyQuaternion(av.corpo.quaternion));
  }
}

// ---------- montagem ----------

/** Monta o personagem dentro do avatar `av` (que já tem `grupo` e `corpo`). */
export function montarPersonagem(av, estilo, corDaPessoa) {
  const e = ESTILOS[estilo] ?? ESTILOS[0];
  const cor = new THREE.Color(corDaPessoa);
  const mats = av.materiais;
  const novo = (c, extra) => {
    const m = toon(c, extra);
    mats.push(m);
    return m;
  };
  const roupa = novo(cor);
  const roupaEscura = novo(cor.clone().multiplyScalar(0.62));
  const branco = novo("#f6f3ee");
  const pele = novo(e.pele);
  const calca = novo(e.calca);
  const cabelo = novo(e.tinta);
  const preto = novo("#1c1b22");
  const corpo = av.corpo;

  // Tronco: quadril, cintura, peito e ombros.
  const tronco = forma("tronco", () => new THREE.LatheGeometry(
    [[0, 0.57], [0.15, 0.57], [0.165, 0.66], [0.15, 0.76], [0.19, 0.92], [0.185, 1], [0.08, 1.06], [0, 1.07]].map(([r, y]) => new THREE.Vector2(r, y)), 20));
  const branca = e.roupa === "gravata";
  riscar(peca(corpo, tronco, branca ? branco : roupa), 1.035).scale.z = 0.8;
  peca(corpo, forma("pescoco", () => new THREE.CylinderGeometry(0.052, 0.058, 0.1, 12)), pele, 0, 1.09, 0);

  const faixa = (r1, r2, alto, y, mat) => {
    const m = peca(corpo, new THREE.CylinderGeometry(r1, r2, alto, 20, 1, true), mat, 0, y, 0);
    m.scale.z = 0.8;
    mat.side = THREE.DoubleSide;
    return m;
  };
  const capuz = forma("capuz", () => new THREE.TorusGeometry(0.115, 0.052, 10, 24));
  if (e.roupa === "jaqueta") {
    // Camiseta aparecendo pelo zíper aberto, ou o zíper fechado.
    peca(corpo, new THREE.BoxGeometry(e.fechada ? 0.018 : 0.1, 0.36, 0.02), branco, 0, 0.83, -0.137);
    const c = riscar(peca(corpo, capuz, branco, 0, 1.035, 0.035), 1.04);
    c.rotation.x = Math.PI / 2 - 0.25;
    for (const x of [-0.065, 0.065]) peca(corpo, new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), branco, x, 0.93, -0.163);
    faixa(0.168, 0.168, 0.06, 0.6, roupaEscura);
  } else if (e.roupa === "capuz") {
    faixa(0.196, 0.188, 0.11, 0.93, branco);
    faixa(0.17, 0.17, 0.07, 0.6, roupaEscura);
    peca(corpo, new THREE.BoxGeometry(0.19, 0.11, 0.03), roupaEscura, 0, 0.71, -0.13);
    const c = riscar(peca(corpo, capuz, roupa, 0, 1.05, 0.05), 1.04);
    c.rotation.x = Math.PI / 2 - 0.5;
    c.scale.setScalar(1.15);
    for (const x of [-0.05, 0.05]) peca(corpo, new THREE.CylinderGeometry(0.009, 0.009, 0.17, 6), branco, x, 0.91, -0.168);
  } else if (e.roupa === "gravata") {
    const g = peca(corpo, new THREE.ConeGeometry(0.042, 0.22, 4), roupa, 0, 0.885, -0.142);
    g.rotation.x = Math.PI;
    g.scale.z = 0.3;
    peca(corpo, new THREE.BoxGeometry(0.05, 0.04, 0.025), roupaEscura, 0, 1.0, -0.132);
  } else {
    const capa = forma("capa", () => new THREE.CylinderGeometry(0.075, 0.27, 0.22, 20, 1, true));
    roupaEscura.side = THREE.DoubleSide;
    riscar(peca(corpo, capa, roupaEscura, 0, 0.98, 0), 1.02).scale.z = 0.82;
    peca(corpo, new THREE.SphereGeometry(0.025, 10, 8), novo("#f1c04f"), 0, 1.01, -0.135);
    faixa(0.16, 0.16, 0.05, 0.73, preto);
  }
  if (e.saia) {
    const saia = forma("saia", () => new THREE.CylinderGeometry(0.155, 0.265, 0.2, 20, 1, true));
    const mat = branca ? roupa : roupaEscura;
    mat.side = THREE.DoubleSide;
    riscar(peca(corpo, saia, mat, 0, 0.6, 0), 1.02).scale.z = 0.85;
  }

  // Cabeça e rosto. Fica em y=1,3 e é o que gira para onde a pessoa olha.
  const cabeca = (av.cabeca = new THREE.Group());
  cabeca.position.y = 1.31;
  corpo.add(cabeca);
  riscar(peca(cabeca, forma("cabeca", cabecaGeo), pele), 1.035);
  for (const l of [-1, 1]) peca(cabeca, forma("orelha", () => new THREE.SphereGeometry(0.038, 10, 8)), pele, l * 0.245, -0.02, 0.01);
  const olho = new THREE.MeshBasicMaterial({ map: texturaOlho(e.olho), transparent: true, depthWrite: false, toneMapped: false });
  mats.push(olho);
  const plano = forma("olho", () => new THREE.PlaneGeometry(0.108, 0.135));
  av.olhos = [-1, 1].map((l) => {
    const o = new THREE.Group();
    o.position.set(l * 0.092, -0.005, -0.241);
    const m = peca(o, plano, olho);
    m.rotation.y = Math.PI + l * 0.36;
    m.scale.x = l; // o segundo olho é o espelho do primeiro
    olho.side = THREE.DoubleSide;
    cabeca.add(o);
    const sobrancelha = peca(cabeca, forma("sobrancelha", () => new THREE.BoxGeometry(0.075, 0.012, 0.012)), cabelo, l * 0.095, 0.09, -0.232);
    sobrancelha.rotation.set(0, l * -0.4, l * 0.1);
    return o;
  });
  const bochecha = new THREE.MeshBasicMaterial({ color: "#ff7f86", transparent: true, opacity: 0.35 });
  mats.push(bochecha);
  for (const l of [-1, 1]) {
    const b = peca(cabeca, forma("bochecha", () => new THREE.CircleGeometry(0.03, 16)), bochecha, l * 0.135, -0.078, -0.2);
    b.rotation.y = Math.PI + l * 0.6;
    b.scale.y = 0.55;
  }
  peca(cabeca, forma("nariz", () => new THREE.ConeGeometry(0.014, 0.03, 6)), pele, 0, -0.06, -0.246).rotation.x = -1.2;
  av.boca = peca(cabeca, forma("boca", () => new THREE.SphereGeometry(0.038, 14, 10)), novo("#8a2b3c"), 0, -0.122, -0.212);
  av.boca.scale.set(1.1, 0.25, 0.4);

  const fios = forma(`cabelo-${e.cabelo}`, () => mergeGeometries(CABELOS[e.cabelo]()));
  cabelo.side = THREE.DoubleSide;
  riscar(peca(cabeca, fios, cabelo), 1.012);

  // Onde os enfeites (boné, coroa…) se encaixam.
  av.enfeite = new THREE.Group();
  av.enfeite.scale.setScalar(0.82);
  av.enfeite.position.y = 0.03;
  cabeca.add(av.enfeite);

  // Mãos, pés e os membros que os ligam ao corpo.
  av.maos = [-0.29, 0.29].map((x) => riscar(peca(corpo, forma("mao", () => new THREE.SphereGeometry(0.052, 12, 10)), pele, x, 0.56, -0.03), 1.1));
  const manga = branca ? branco : roupa;
  av.bracos = [0, 1].map(() => membro(corpo, manga, e.roupa === "capa" ? pele : branca ? preto : roupa, [0.066, 0.052, 0.042], 0.48));
  for (const b of av.bracos) peca(b.b, forma("punho", () => new THREE.CylinderGeometry(0.052, 0.052, 0.14, 12)), e.roupa === "jaqueta" ? branco : branca ? roupa : roupaEscura, 0, 0.42, 0);

  av.pes = [-0.11, 0.11].map((x) => {
    const pe = new THREE.Group();
    pe.position.set(x, 0.07, 0);
    av.grupo.add(pe);
    const tenis = riscar(peca(pe, forma("tenis", () => new THREE.SphereGeometry(0.085, 16, 12)), preto, 0, 0.005, -0.035), 1.07);
    tenis.scale.set(0.95, 0.72, 1.5);
    peca(pe, forma("sola", () => new THREE.CylinderGeometry(0.085, 0.088, 0.035, 18)), branco, 0, -0.045, -0.035).scale.z = 1.5;
    peca(pe, forma("cano", () => new THREE.CylinderGeometry(0.056, 0.062, 0.07, 12)), branco, 0, 0.055, 0.015);
    return pe;
  });
  const coxa = e.saia ? (branca ? preto : pele) : calca;
  av.pernas = [0, 1].map(() => membro(av.grupo, coxa, e.saia ? (branca ? preto : calca) : calca, [0.092, 0.07, 0.052], 0.56));
  if (e.bolsos) {
    for (const [i, p] of av.pernas.entries()) {
      // Bolso lateral da calça cargo, preso à coxa (que é esticada no eixo y).
      peca(p.a, new THREE.BoxGeometry(0.045, 0.42, 0.11), calca, (i ? 1 : -1) * 0.075, 0.08, 0);
    }
  }
  return { roupa, roupaEscura };
}
