// Personagens originais em estilo anime, montados em código: rosto, cabelo, roupa e membros.
// A frente é o -z. Mãos e pés continuam sendo pontos soltos que as animações movem;
// braços e pernas são ligados até eles a cada quadro.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ANDROID, CARECA, HOMEM, PARTE, ROBO, limparVisual, visualDoEstilo } from "./visual.js";

export const OMBRO = { x: 0.17, y: 0.98 };
const OMBRO_HOMEM = 0.212;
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

function cabecaGeo(queixo = 0.34) {
  return afinar(new THREE.SphereGeometry(R, 32, 24), queixo);
}

function afinar(g, queixo) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y >= 0) continue;
    const f = (y / R) ** 2; // afina até o queixo
    p.setX(i, p.getX(i) * (1 - queixo * f));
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

/** Cabeça do robô: um cubo de cantos bem redondos. */
function cabecaDeLata() {
  const g = new THREE.SphereGeometry(1, 36, 28);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.divideScalar((v.x ** 6 + v.y ** 6 + v.z ** 6) ** (1 / 6));
    p.setXYZ(i, v.x * 0.235, v.y * 0.215, v.z * 0.215);
  }
  g.computeVertexNormals();
  return g;
}

/** Bolinhas de cabelo espalhadas pelo alto e pela nuca. */
const cachos = (n, raio, longe) => Array.from({ length: n }, (_, i) => {
  const y = 1 - (i / n) * 1.25, a = i * 2.39996, r = Math.sqrt(1 - Math.min(1, y * y));
  const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
  if (y < 0.42 && z < 0.12 - Math.abs(x) * 0.35) return null; // o rosto fica livre
  const g = new THREE.IcosahedronGeometry(raio, 2);
  g.translate(x * longe, y * longe + 0.01, z * longe);
  return g;
}).filter(Boolean);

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
  rabo: () => [
    ...calota(0.6),
    ...franja([[-0.13, 0.15, 0.5], [-0.05, 0.17, 0.4], [0.04, 0.15, 0.4], [0.13, 0.13, 0.3]], 0.062),
    new THREE.TorusGeometry(0.05, 0.022, 8, 16).translate(0, 0.13, 0.28),
    mecha([[0, 0.13, 0.24], [0, 0.2, 0.38], [0, 0.02, 0.46], [0, -0.28, 0.4], [0.03, -0.5, 0.44]], 0.085),
  ],
  coque: () => [
    ...calota(0.6),
    ...franja([[-0.14, 0.13, -0.5], [-0.07, 0.12, -0.4], [0.07, 0.12, 0.4], [0.14, 0.13, 0.5]], 0.055),
    new THREE.SphereGeometry(0.115, 18, 14).translate(0, 0.33, 0.07),
    new THREE.TorusGeometry(0.085, 0.024, 8, 20).rotateX(Math.PI / 2).translate(0, 0.255, 0.06),
  ],
  black: () => [...calota(0.62), ...cachos(110, 0.085, 0.31)],
  cacheado: () => [...calota(0.66), ...cachos(80, 0.052, 0.268),
    ...[-0.13, -0.05, 0.04, 0.12].map((x) => new THREE.IcosahedronGeometry(0.048, 2).translate(x, 0.17, -0.2))],
  moicano: () => Array.from({ length: 9 }, (_, i) => {
    const a = -0.75 + i * 0.32; // da testa até a nuca
    return tufo(0, Math.cos(a) * 0.23, Math.sin(a) * 0.23, 0, Math.cos(a), Math.sin(a) + 0.15, 0.075, 0.24 - Math.abs(i - 3) * 0.018, 0.9).scale(0.6, 1, 1);
  }),
  raspado: () => [
    new THREE.SphereGeometry(R * 1.025, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.27),
    new THREE.SphereGeometry(R * 1.025, 28, 14, Math.PI * 1.9, Math.PI * 1.2, Math.PI * 0.27, Math.PI * 0.33),
  ],
  // Lados baixos e a frente jogada para cima e para trás.
  topete: () => [
    ...calota(0.55),
    ...[-0.13, -0.065, 0, 0.065, 0.13].flatMap((x) => [
      mecha([[x, 0.17, -0.19], [x * 1.05, 0.285, -0.225], [x * 0.95, 0.325, -0.1], [x * 0.8, 0.28, 0.08]], 0.062, 0.35),
      mecha([[x, 0.22, -0.08], [x * 0.9, 0.3, 0.02], [x * 0.7, 0.23, 0.17]], 0.055, 0.3),
    ]),
  ],
  // Risca de um lado e tudo penteado para o outro.
  social: () => [
    ...calota(0.58),
    ...[-0.2, -0.13, -0.05, 0.04, 0.13].map((z, i) => mecha([[-0.12, 0.215 + (z > -0.1 ? 0.025 : 0), z], [0.01, 0.29 - i * 0.004, z - 0.02], [0.14, 0.235, z], [0.235, 0.1, z * 0.75 + 0.02]], 0.058, 0.4)),
    ...[-0.12, -0.02, 0.08].map((z) => mecha([[-0.13, 0.22, z], [-0.2, 0.17, z], [-0.245, 0.06, z * 0.9 + 0.02]], 0.035, 0.4)),
  ],
  // Lados raspados e só o topo mais cheio.
  degrade: () => [
    new THREE.SphereGeometry(R * 1.022, 28, 14, Math.PI * 1.9, Math.PI * 1.2, Math.PI * 0.27, Math.PI * 0.3),
    new THREE.SphereGeometry(R * 1.1, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.27),
    ...Array.from({ length: 17 }, (_, i) => {
      const a = i * 2.39996, r = 0.15 * Math.sqrt(i / 17);
      return tufo(Math.cos(a) * r, 0.235 - r * 0.25, Math.sin(a) * r - 0.02, Math.cos(a) * 0.4, 1, -0.45, 0.05, 0.1, 0.8);
    }),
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

/** Na ordem de PARTE.penteado; careca não tem fios. */
const PENTEADOS = ["espetado", "curto", "chiquinhas", "longo", "chanel", "rabo", "coque", "black", "cacheado", "moicano", "raspado", null, "topete", "social", "degrade"];
const ROUPAS = ["jaqueta", "jaqueta", "capuz", "gravata", "capa", "camiseta", "regata", "terno", "macacao", "dez"];

const formas = {};
const forma = (nome, criar) => (formas[nome] ??= criar());
const olhos = new Map();

/** Olho grande de anime: íris em degradê, dois brilhos e o traço dos cílios. */
function texturaOlho(cor, cilios) {
  const chave = cor + cilios;
  if (olhos.has(chave)) return olhos.get(chave);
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
  g.lineWidth = cilios ? 17 : 11;
  g.beginPath();
  g.moveTo(8, 60);
  g.quadraticCurveTo(58, cilios ? 4 : 12, 120, cilios ? 44 : 52);
  g.stroke();
  if (cilios) {
    g.lineWidth = 7;
    for (const [x, y, dx, dy] of [[112, 42, 14, -16], [98, 32, 10, -18]]) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + dx, y + dy);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  olhos.set(chave, t);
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
    const ombro = tmp[0].set(l * (av.ombro ?? OMBRO.x), OMBRO.y, 0);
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
export function montarPersonagem(av, pessoa) {
  const v = limparVisual(pessoa.visual ?? visualDoEstilo(pessoa.estilo));
  const tom = (parte) => PARTE[parte].cores[v[parte]];
  const robo = v.tipo === ROBO, android = v.tipo === ANDROID, homem = v.tipo === HOMEM;
  const estilo = ROUPAS[v.roupa], saiaNoCorpo = v.baixo === 2, bermuda = v.baixo === 3;
  const corpoDe = homem ? "homem" : robo ? "largo" : "fino";
  if (homem) av.ombro = OMBRO_HOMEM;
  const cor = new THREE.Color(pessoa.cor);
  const mats = av.materiais;
  const guardar = (m) => (mats.push(m), m);
  const novo = (c, extra) => guardar(toon(c, extra));
  const brilho = (c, extra) => guardar(new THREE.MeshBasicMaterial({ color: c, toneMapped: false, ...extra }));
  const roupa = novo(cor);
  const roupaEscura = novo(cor.clone().multiplyScalar(0.62));
  const branco = novo("#f6f3ee");
  const metal = novo(tom("metal"));
  const pele = robo ? metal : novo(tom("pele"));
  const maoMat = android ? metal : pele;
  const calca = novo(tom("corBaixo"));
  const cabelo = novo(tom("tinta"));
  const preto = novo("#1c1b22");
  const tenisMat = novo(tom("tenis"));
  const luz = brilho(robo || android ? tom("olho") : "#ffffff");
  const corpo = av.corpo;

  // Tronco: quadril, cintura, peito e ombros.
  const perfil = homem // costas em V: ombros bem mais largos que a cintura
    ? [[0, 0.57], [0.148, 0.57], [0.158, 0.66], [0.168, 0.76], [0.222, 0.88], [0.24, 0.95], [0.226, 1.01], [0.1, 1.075], [0, 1.085]]
    : robo
    ? [[0, 0.57], [0.15, 0.57], [0.162, 0.66], [0.158, 0.76], [0.204, 0.92], [0.198, 1], [0.085, 1.06], [0, 1.07]]
    : [[0, 0.57], [0.155, 0.57], [0.17, 0.65], [0.138, 0.77], [0.18, 0.91], [0.172, 1], [0.075, 1.06], [0, 1.07]];
  const tronco = forma(`tronco-${corpoDe}`, () => new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), 20));
  const terno = estilo === "terno", branca = estilo === "gravata", regata = estilo === "regata", macacao = estilo === "macacao";
  const torso = riscar(peca(corpo, tronco, branca || macacao ? branco : roupa), 1.035);
  torso.scale.z = homem ? 0.63 : 0.8;
  if (homem) torso.children[0].scale.y = 1.006; // sem o traço grosso em cima dos ombros
  peca(corpo, forma("pescoco", () => new THREE.CylinderGeometry(0.052, 0.058, 0.1, 12)), robo ? preto : pele, 0, 1.09, 0).scale.set(homem ? 1.42 : 1, homem ? 1.25 : 1, homem ? 1.3 : 1);

  const larg = homem || robo ? 1.07 : 1;
  const faixa = (r1, r2, alto, y, mat) => {
    const m = peca(corpo, new THREE.CylinderGeometry(r1, r2, alto, 20, 1, true), mat, 0, y, 0);
    m.scale.set(homem && y > 0.85 ? 1.16 : 1, 1, 0.8);
    mat.side = THREE.DoubleSide;
    return m;
  };
  const bloco = (l, a, p, mat, x, y, z) => peca(corpo, new THREE.BoxGeometry(l, a, p), mat, x, y, z);
  const capuz = forma("capuz", () => new THREE.TorusGeometry(0.115, 0.052, 10, 24));
  const crescer = (m, n) => (m.scale.multiplyScalar(n), m);
  const gola = (mat) => (crescer(peca(corpo, forma("gola", () => new THREE.TorusGeometry(0.075, 0.018, 8, 22)), mat, 0, homem ? 1.07 : 1.055, 0), homem ? 1.18 : 1).rotation.x = Math.PI / 2);
  const gravata = (mat, no) => {
    const g = peca(corpo, new THREE.ConeGeometry(0.042, 0.22, 4), mat, 0, 0.885, -0.152 * larg);
    g.rotation.x = Math.PI;
    g.scale.z = 0.3;
    bloco(0.05, 0.04, 0.025, no, 0, 1.0, -0.14 * larg);
  };
  if (estilo === "jaqueta") {
    // Camiseta aparecendo pelo zíper aberto, ou o zíper fechado.
    bloco(v.roupa === 1 ? 0.018 : 0.1, 0.36, 0.02, branco, 0, 0.83, -0.137 * larg);
    const c = riscar(peca(corpo, capuz, branco, 0, homem ? 1.06 : 1.035, 0.035), 1.04);
    c.rotation.x = Math.PI / 2 - 0.25;
    for (const x of [-0.065, 0.065]) peca(corpo, new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), branco, x, 0.93, -0.163 * larg);
    faixa(0.168, 0.168, 0.06, 0.6, roupaEscura);
  } else if (estilo === "capuz") {
    faixa(0.196 * larg, 0.188 * larg, 0.11, 0.93, branco);
    faixa(0.17, 0.17, 0.07, 0.6, roupaEscura);
    bloco(0.19, 0.11, 0.03, roupaEscura, 0, 0.71, -0.13);
    const c = riscar(peca(corpo, capuz, roupa, 0, 1.05, 0.05), 1.04);
    c.rotation.x = Math.PI / 2 - 0.5;
    c.scale.setScalar(1.15);
    for (const x of [-0.05, 0.05]) peca(corpo, new THREE.CylinderGeometry(0.009, 0.009, 0.17, 6), branco, x, 0.91, -0.168 * larg);
  } else if (branca) gravata(roupa, roupaEscura);
  else if (estilo === "capa") {
    const capa = forma("capa", () => new THREE.CylinderGeometry(0.075, 0.27, 0.22, 20, 1, true));
    roupaEscura.side = THREE.DoubleSide;
    riscar(peca(corpo, capa, roupaEscura, 0, 0.98, 0), 1.02).scale.set(homem ? 1.14 : 1, 1, 0.82);
    peca(corpo, new THREE.SphereGeometry(0.025, 10, 8), novo("#f1c04f"), 0, 1.01, -0.135);
    faixa(0.16, 0.16, 0.05, 0.73, preto);
  } else if (terno) {
    bloco(0.105, 0.24, 0.02, branco, 0, 0.93, -0.148 * larg);
    for (const l of [-1, 1]) bloco(0.045, 0.25, 0.02, roupaEscura, l * 0.062, 0.93, -0.156 * larg).rotation.z = l * -0.28;
    gravata(roupaEscura, preto);
    for (const y of [0.76, 0.69]) peca(corpo, new THREE.SphereGeometry(0.011, 8, 6), preto, 0, y, -0.137);
    bloco(0.05, 0.022, 0.02, branco, 0.105, 0.95, -0.14 * larg);
  } else if (macacao) {
    // Peitilho e alças da cor da pessoa sobre a camiseta branca.
    faixa(0.172, 0.176, 0.17, 0.655, roupa);
    bloco(0.19, 0.2, 0.03, roupa, 0, 0.83, -0.137 * larg);
    bloco(0.09, 0.06, 0.02, roupaEscura, 0, 0.83, -0.157 * larg);
    for (const l of [-1, 1]) {
      const alca = peca(corpo, new THREE.TorusGeometry(0.135, 0.016, 6, 18, Math.PI), roupa, l * 0.08, 0.92, 0);
      alca.rotation.y = Math.PI / 2;
      peca(corpo, new THREE.SphereGeometry(0.014, 8, 6), novo("#f1c04f"), l * 0.08, 0.905, -0.155 * larg);
    }
    gola(branco);
  } else {
    gola(regata ? roupa : roupaEscura);
    if (estilo === "dez") {
      for (const x of [-0.12, 0.12]) bloco(0.022, 0.3, 0.02, branco, x, 0.83, -0.115 * larg);
      for (const [z, giro] of [[-0.168 * larg, Math.PI], [0.168 * larg, 0]]) {
        peca(corpo, forma("dez", () => new THREE.PlaneGeometry(0.15, 0.15)), guardar(new THREE.MeshBasicMaterial({ map: texturaDez(), transparent: true })), 0, 0.86, z).rotation.y = giro;
      }
    }
  }
  const cintura = macacao ? roupa : calca;
  if (saiaNoCorpo) {
    const saia = forma("saia", () => new THREE.CylinderGeometry(0.155, 0.265, 0.2, 20, 1, true));
    cintura.side = THREE.DoubleSide;
    riscar(peca(corpo, saia, cintura, 0, 0.6, 0), 1.02).scale.z = 0.85;
  } else faixa(0.166, 0.158, 0.05, 0.575, cintura);
  if (android) {
    // Reator no peito e anéis de luz nas juntas.
    const r = peca(corpo, forma("reator", () => new THREE.CircleGeometry(0.026, 20)), luz, 0.09, 0.9, -0.168 * larg);
    r.rotation.y = Math.PI;
    peca(corpo, forma("colar", () => new THREE.TorusGeometry(0.057, 0.008, 8, 24)), luz, 0, 1.1, 0).rotation.x = Math.PI / 2;
  }

  montarCabeca(av, { v, robo, android, homem, novo, brilho, guardar, metal, pele, cabelo, preto, luz, tom });
  montarCostas(corpo, v.costas, { roupa, roupaEscura, branco, metal, preto, novo, brilho });

  // Mãos, pés e os membros que os ligam ao corpo.
  av.maos = [-0.29, 0.29].map((x) => riscar(peca(corpo, forma("mao", () => new THREE.SphereGeometry(0.052, 12, 10)), maoMat, x, 0.56, -0.03), 1.1)).map((m) => crescer(m, homem ? 1.2 : 1));
  const manga = regata ? pele : branca || macacao ? branco : roupa;
  const curta = regata || estilo === "camiseta" || estilo === "dez" || macacao;
  const antebraco = android && (curta || estilo === "capa") ? metal : curta || estilo === "capa" ? pele : branca ? preto : roupa;
  av.bracos = [0, 1].map(() => membro(corpo, manga, antebraco, homem ? [0.086, 0.066, 0.051] : [0.066, 0.052, 0.042], 0.48));
  if (!curta) {
    const punho = estilo === "jaqueta" || terno ? branco : branca ? roupa : roupaEscura;
    for (const b of av.bracos) peca(b.b, forma("punho", () => new THREE.CylinderGeometry(0.052, 0.052, 0.14, 12)), punho, 0, 0.42, 0).scale.set(homem ? 1.2 : 1, 1, homem ? 1.2 : 1);
  }

  av.pes = [-0.11, 0.11].map((x) => {
    const pe = new THREE.Group();
    pe.position.set(x, 0.07, 0);
    av.grupo.add(pe);
    const tenis = riscar(peca(pe, forma("tenis", () => new THREE.SphereGeometry(0.085, 16, 12)), tenisMat, 0, 0.005, -0.035), 1.07);
    tenis.scale.set(0.95, 0.72, 1.5);
    if (homem) pe.scale.setScalar(1.1);
    peca(pe, forma("sola", () => new THREE.CylinderGeometry(0.085, 0.088, 0.035, 18)), v.tenis === 1 ? preto : branco, 0, -0.045, -0.035).scale.z = 1.5;
    peca(pe, forma("cano", () => new THREE.CylinderGeometry(0.056, 0.062, 0.07, 12)), branco, 0, 0.055, 0.015);
    return pe;
  });
  const canela = saiaNoCorpo ? preto : bermuda ? (android ? metal : pele) : cintura;
  av.pernas = [0, 1].map(() => membro(av.grupo, saiaNoCorpo ? pele : cintura, canela, homem ? [0.1, 0.079, 0.059] : [0.092, 0.07, 0.052], 0.56));
  if (v.baixo === 1) {
    for (const [i, p] of av.pernas.entries()) {
      // Bolso lateral da calça cargo, preso à coxa (que é esticada no eixo y).
      peca(p.a, new THREE.BoxGeometry(0.045, 0.42, 0.11), cintura, (i ? 1 : -1) * 0.075, 0.08, 0);
    }
  }
  return { roupa, roupaEscura };
}

function texturaDez() {
  return forma("textura-dez", () => {
    const c = Object.assign(document.createElement("canvas"), { width: 128, height: 128 });
    const g = c.getContext("2d");
    g.fillStyle = "#ffffff";
    g.font = "bold 112px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("10", 64, 70, 124);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

/** Cabeça e rosto. Fica em y=1,3 e é o que gira para onde a pessoa olha. */
function montarCabeca(av, { v, robo, android, homem, novo, guardar, metal, pele, cabelo, preto, luz, tom, brilho }) {
  const cabeca = (av.cabeca = new THREE.Group());
  cabeca.position.y = homem ? 1.33 : 1.31;
  av.corpo.add(cabeca);
  const queixo = homem ? -0.26 : 0.34; // negativo alarga: maxilar quadrado
  riscar(peca(cabeca, robo ? forma("lata", cabecaDeLata) : forma(`cabeca-${queixo}`, () => cabecaGeo(queixo)), pele), 1.035);
  if (robo) {
    // Tela escura no lugar do rosto, com olhos e boca de luz.
    const tela = peca(cabeca, forma("lata", cabecaDeLata), preto, 0, -0.005, -0.03);
    tela.scale.set(0.86, 0.74, 0.9);
    for (const l of [-1, 1]) {
      riscar(peca(cabeca, forma("fone", () => new THREE.CylinderGeometry(0.07, 0.07, 0.05, 20).rotateZ(Math.PI / 2)), metal, l * 0.25, 0, 0), 1.06);
      peca(cabeca, forma("fone-luz", () => new THREE.CylinderGeometry(0.034, 0.034, 0.012, 16).rotateZ(Math.PI / 2)), luz, l * 0.278, 0, 0);
    }
    if (v.penteado === CARECA) {
      peca(cabeca, forma("haste", () => new THREE.CylinderGeometry(0.01, 0.014, 0.14, 8)), preto, 0.12, 0.27, 0.04);
      peca(cabeca, forma("bolota", () => new THREE.SphereGeometry(0.03, 12, 10)), luz, 0.12, 0.35, 0.04);
    }
    av.olhos = [-1, 1].map((l) => {
      const o = new THREE.Group();
      o.position.set(l * 0.088, 0.02, -0.226);
      peca(o, forma("olho-luz", () => new THREE.SphereGeometry(0.036, 16, 12)), luz).scale.set(1, 1.35, 0.3);
      cabeca.add(o);
      return o;
    });
    av.boca = peca(cabeca, forma("boca", () => new THREE.SphereGeometry(0.038, 14, 10)), luz, 0, -0.095, -0.224);
    av.boca.scale.set(1.5, 0.25, 0.25);
  } else {
    for (const l of [-1, 1]) peca(cabeca, forma("orelha", () => new THREE.SphereGeometry(0.038, 10, 8)), pele, l * 0.245, -0.02, 0.01);
    const olho = guardar(new THREE.MeshBasicMaterial({ map: texturaOlho(tom("olho"), !homem), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    const plano = forma("olho", () => new THREE.PlaneGeometry(0.108, 0.135));
    av.olhos = [-1, 1].map((l) => {
      const o = new THREE.Group();
      o.position.set(l * 0.092, -0.005, -0.241);
      const m = peca(o, plano, olho);
      m.rotation.y = Math.PI + l * 0.36;
      m.scale.set(l * (homem ? 0.86 : 1), homem ? 0.66 : 1, 1); // o segundo olho é o espelho do primeiro
      cabeca.add(o);
      const sobrancelha = peca(cabeca, forma("sobrancelha", () => new THREE.BoxGeometry(0.075, 0.012, 0.012)), cabelo, l * 0.095, homem ? 0.056 : 0.09, homem ? -0.24 : -0.234);
      sobrancelha.rotation.set(0, l * -0.4, l * (homem ? 0.16 : 0.1));
      sobrancelha.scale.set(homem ? 1.2 : 1, homem ? 2.1 : 1, homem ? 1.6 : 1);
      return o;
    });
    const bochecha = homem ? null : guardar(new THREE.MeshBasicMaterial({ color: "#ff7f86", transparent: true, opacity: 0.35 }));
    for (const l of homem ? [] : [-1, 1]) {
      const b = peca(cabeca, forma("bochecha", () => new THREE.CircleGeometry(0.03, 16)), bochecha, l * 0.135, -0.078, -0.2);
      b.rotation.y = Math.PI + l * 0.6;
      b.scale.y = 0.55;
    }
    peca(cabeca, forma("nariz", () => new THREE.ConeGeometry(0.014, 0.03, 6)), pele, 0, -0.06, -0.246).rotation.x = -1.2;
    if (homem) peca(cabeca, forma("narigao", () => new THREE.ConeGeometry(0.026, 0.085, 4).rotateY(Math.PI / 4).rotateX(-0.2)), pele, 0, -0.04, -0.247);
    av.boca = peca(cabeca, forma("boca", () => new THREE.SphereGeometry(0.038, 14, 10)), novo(homem ? new THREE.Color(tom("pele")).multiplyScalar(0.52) : "#b03050"), 0, -0.122, -0.212);
    av.boca.scale.set(1.1, 0.25, 0.4);
    if (android) {
      // Placa de metal em metade do rosto e uma luz na têmpora.
      const placa = forma("placa", () => afinar(new THREE.SphereGeometry(R * 1.014, 18, 14, Math.PI * 1.66, Math.PI * 0.5, Math.PI * 0.6, Math.PI * 0.26), queixo));
      metal.side = THREE.DoubleSide;
      peca(cabeca, placa, metal);
      peca(cabeca, forma("friso", () => afinar(new THREE.SphereGeometry(R * 1.02, 18, 2, Math.PI * 1.66, Math.PI * 0.5, Math.PI * 0.595, Math.PI * 0.014), queixo)), luz);
      const t = peca(cabeca, forma("tempora", () => new THREE.TorusGeometry(0.022, 0.007, 8, 20)), luz, 0.222, 0.055, -0.13);
      t.rotation.y = -1.05;
    }
    barba(cabeca, v.barba, cabelo, queixo, guardar);
  }

  if (v.penteado !== CARECA) {
    const nome = PENTEADOS[v.penteado];
    const fios = forma(`cabelo-${nome}`, () => mergeGeometries(CABELOS[nome]().map((g) => (g.index ? g.toNonIndexed() : g))));
    cabelo.side = THREE.DoubleSide;
    riscar(peca(cabeca, fios, cabelo), 1.012);
  }
  oculos(cabeca, v.oculos, { preto, guardar, brilho, novo });

  // Onde os enfeites (boné, coroa…) se encaixam.
  av.enfeite = new THREE.Group();
  av.enfeite.scale.setScalar(0.82);
  av.enfeite.position.y = 0.03;
  cabeca.add(av.enfeite);
}

function barba(cabeca, n, mat, queixo, guardar) {
  if (!n) return;
  if (n === 4) {
    // Por fazer: só a sombra dos fios no maxilar e em cima da boca.
    const sombra = guardar(new THREE.MeshBasicMaterial({ color: mat.color, transparent: true, opacity: 0.27, depthWrite: false }));
    const casca = (de, tanto, topo, alto) => afinar(new THREE.SphereGeometry(R * 1.012, 28, 10, Math.PI * de, Math.PI * tanto, Math.PI * topo, Math.PI * alto), queixo);
    peca(cabeca, forma(`sombra-${queixo}`, () => mergeGeometries([casca(0.95, 1.1, 0.7, 0.3), casca(0.95, 0.24, 0.55, 0.15), casca(1.81, 0.24, 0.55, 0.15), casca(1.43, 0.14, 0.622, 0.026)])), sombra);
    return;
  }
  if (n !== 2) {
    for (const l of [-1, 1]) {
      const m = peca(cabeca, forma("bigode", () => new THREE.CapsuleGeometry(0.014, 0.05, 4, 10)), mat, l * 0.034, -0.09, -0.236);
      m.rotation.set(0, l * -0.25, l * 1.25);
    }
  }
  if (n === 2) peca(cabeca, forma("cavanhaque", () => new THREE.SphereGeometry(0.05, 14, 10)), mat, 0, -0.205, -0.15).scale.set(1, 1, 0.9);
  if (n === 3) {
    const casca = (de, tanto, topo, alto) => afinar(new THREE.SphereGeometry(R * 1.05, 24, 10, Math.PI * de, Math.PI * tanto, Math.PI * topo, Math.PI * alto), queixo);
    mat.side = THREE.DoubleSide;
    riscar(peca(cabeca, forma(`barba-${queixo}`, () => mergeGeometries([casca(0.95, 1.1, 0.7, 0.3), casca(0.95, 0.27, 0.5, 0.21), casca(1.78, 0.27, 0.5, 0.21)])), mat), 1.015);
  }
}

function oculos(cabeca, n, { preto, guardar }) {
  if (!n) return;
  const lente = (cor, opacity) => guardar(new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: opacity > 0.85 }));
  if (n === 4) {
    const visor = peca(cabeca, forma("visor", () => new THREE.CylinderGeometry(0.272, 0.272, 0.085, 28, 1, true, Math.PI * 0.56, Math.PI * 0.88)), lente("#19d3ff", 0.75), 0, 0, 0);
    visor.renderOrder = 2;
    return;
  }
  const cores = n === 1 ? ["#dff4ff", "#dff4ff"] : n === 2 ? ["#15131a", "#15131a"] : ["#ff3b3b", "#2f6bff"];
  [-1, 1].forEach((l, i) => {
    const g = new THREE.Group();
    g.position.set(l * 0.094, -0.004, -0.268);
    g.rotation.y = l * -0.3;
    cabeca.add(g);
    const redondo = n === 1;
    peca(g, redondo ? forma("aro", () => new THREE.TorusGeometry(0.068, 0.009, 8, 28)) : forma("aro4", () => new THREE.TorusGeometry(0.082, 0.011, 6, 4).rotateZ(Math.PI / 4).scale(1.15, 0.9, 1)), preto);
    peca(g, redondo ? forma("lente", () => new THREE.CircleGeometry(0.066, 24)) : forma("lente4", () => new THREE.PlaneGeometry(0.128, 0.1)), lente(cores[i], n === 1 ? 0.18 : n === 2 ? 0.92 : 0.6)).renderOrder = 2;
    const haste = peca(cabeca, forma("perna", () => new THREE.BoxGeometry(0.01, 0.014, 0.25)), preto, l * 0.226, 0.01, -0.12);
    haste.rotation.y = l * -0.36;
  });
  peca(cabeca, forma("ponte", () => new THREE.BoxGeometry(0.05, 0.012, 0.012)), preto, 0, 0.005, -0.285);
}

/** O que vai nas costas, atrás do tronco (+z). */
function montarCostas(corpo, n, { roupa, roupaEscura, branco, metal, preto, novo, brilho }) {
  if (n === 1) {
    riscar(peca(corpo, forma("mochila", () => new THREE.CapsuleGeometry(0.13, 0.14, 8, 18).scale(1, 1, 0.62)), roupaEscura, 0, 0.84, 0.215), 1.04);
    riscar(peca(corpo, forma("bolso", () => new THREE.CapsuleGeometry(0.075, 0.05, 6, 14).rotateZ(Math.PI / 2).scale(1, 1, 0.6)), roupa, 0, 0.77, 0.29), 1.05);
    for (const l of [-1, 1]) {
      const a = peca(corpo, forma("alca", () => new THREE.TorusGeometry(0.15, 0.017, 6, 18)), preto, l * 0.125, 0.89, 0.02);
      a.rotation.y = Math.PI / 2;
    }
  } else if (n === 2) {
    const pena = forma("pena", () => new THREE.SphereGeometry(0.5, 12, 8).scale(0.16, 1, 0.05).translate(0, 0.5, 0));
    for (const l of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const p = riscar(peca(corpo, pena, branco, l * 0.06, 0.93, 0.17 + i * 0.012), 1.04);
        p.scale.set(1, 0.62 - i * 0.055, 1);
        p.rotation.set(0.25, 0, l * -(0.7 + i * 0.32));
      }
    }
  } else if (n === 3) {
    for (const l of [-1, 1]) {
      riscar(peca(corpo, forma("tanque", () => new THREE.CapsuleGeometry(0.065, 0.2, 6, 16)), metal, l * 0.085, 0.85, 0.215), 1.05);
      peca(corpo, forma("bocal", () => new THREE.CylinderGeometry(0.035, 0.058, 0.07, 14)), preto, l * 0.085, 0.66, 0.215);
      peca(corpo, forma("chama", () => new THREE.ConeGeometry(0.04, 0.16, 12).rotateX(Math.PI)), brilho("#ff9a2e"), l * 0.085, 0.55, 0.215);
      peca(corpo, forma("nucleo", () => new THREE.ConeGeometry(0.02, 0.09, 10).rotateX(Math.PI)), brilho("#fff3b0"), l * 0.085, 0.585, 0.215);
    }
    peca(corpo, new THREE.BoxGeometry(0.1, 0.06, 0.05), roupa, 0, 0.9, 0.2);
  } else if (n === 4) {
    const pano = novo(roupa.color);
    pano.side = THREE.DoubleSide;
    const g = forma("capa-longa", () => new THREE.CylinderGeometry(0.17, 0.33, 0.86, 20, 1, true, -Math.PI * 0.44, Math.PI * 0.88).scale(1, 1, 0.8));
    riscar(peca(corpo, g, pano, 0, 0.6, 0.04), 1.015);
    peca(corpo, forma("no-capa", () => new THREE.TorusGeometry(0.1, 0.026, 8, 24)), pano, 0, 1.045, 0.01).rotation.x = Math.PI / 2;
  }
}
