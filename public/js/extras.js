// Comidas da lanchonete e a gaiola do castigo, em 3D.
import * as THREE from "three";
import { COMIDAS } from "./comum.js";

const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });

function peca(grupo, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  grupo.add(m);
  return m;
}

// Cada comida diz como acaba: `partes` somem uma a uma; `encolher(g, f)` recebe quanto resta (0 a 1).
const montar = [
  null, // a pipoca usa o balde que já existia
  (g) => { // cachorro-quente
    const pao = material("#d99a4e"), deitar = (m) => ((m.rotation.z = Math.PI / 2), m);
    for (const z of [-0.035, 0.035]) deitar(peca(g, new THREE.CapsuleGeometry(0.04, 0.22, 6, 12), pao, 0, 0, z));
    deitar(peca(g, new THREE.CapsuleGeometry(0.032, 0.3, 6, 12), material("#a8382a"), 0, 0.035, 0));
    for (let i = 0; i < 6; i++) peca(g, new THREE.SphereGeometry(0.014, 8, 6), material("#f2c12e"), -0.11 + i * 0.044, 0.07, i % 2 ? 0.012 : -0.012);
    g.userData.encolher = (f) => (g.scale.x = 0.25 + 0.75 * f);
  },
  (g) => { // nachos
    peca(g, new THREE.CylinderGeometry(0.14, 0.11, 0.07, 4), material("#b3202e"), 0, -0.04, 0);
    const chip = new THREE.ConeGeometry(0.06, 0.11, 3), milho = material("#f0bd45");
    for (let i = 0; i < 9; i++) {
      const c = peca(g, chip, milho, Math.cos(i * 2.4) * 0.065, 0.03 + (i % 3) * 0.012, Math.sin(i * 2.4) * 0.065);
      c.rotation.set(0.5 * Math.sin(i), i, 0.5 * Math.cos(i));
      c.scale.z = 0.25;
      (g.userData.partes ??= []).unshift(c);
    }
    peca(g, new THREE.SphereGeometry(0.05, 12, 8), material("#ffd23f"), 0, 0.06, 0).scale.y = 0.4;
  },
  (g) => { // refrigerante
    // Copo transparente, para ver a bebida baixar.
    const bebida = peca(g, new THREE.CylinderGeometry(0.076, 0.06, 0.21, 20).translate(0, 0.105, 0), material("#5a2312", { roughness: 0.2 }), 0, -0.11, 0);
    peca(g, new THREE.CylinderGeometry(0.085, 0.065, 0.24, 20), material("#ffd9d2", { transparent: true, opacity: 0.35, depthWrite: false }));
    peca(g, new THREE.CylinderGeometry(0.09, 0.09, 0.02, 20), material("#d63a2f"), 0, 0.13, 0);
    peca(g, new THREE.CylinderGeometry(0.0795, 0.073, 0.05, 20, 1, true), material("#d63a2f"), 0, -0.02, 0).scale.set(1.04, 1, 1.04);
    g.userData.encolher = (f) => (bebida.scale.y = Math.max(0.03, f));
    peca(g, new THREE.CylinderGeometry(0.01, 0.01, 0.16, 8), material("#2f81f7"), 0.03, 0.2, 0).rotation.z = -0.25;
  },
  (g) => { // chocolate
    peca(g, new THREE.BoxGeometry(0.15, 0.1, 0.03), material("#7a3fa0"), 0, -0.05, 0);
    const quadrado = new THREE.BoxGeometry(0.068, 0.04, 0.024), cacau = material("#4a2515", { roughness: 0.4 });
    g.userData.partes = Array.from({ length: 6 }, (_, i) => peca(g, quadrado, cacau, i % 2 ? 0.037 : -0.037, 0.025 + Math.floor(i / 2) * 0.045, 0));
  },
  (g) => { // algodão-doce
    peca(g, new THREE.CylinderGeometry(0.012, 0.012, 0.26, 8), material("#f4f1e6"), 0, -0.04, 0);
    const nuvem = new THREE.IcosahedronGeometry(0.085, 1), rosa = material("#ff9ecb", { roughness: 1, flatShading: true });
    g.userData.partes = [[0, 0.13, -0.06], [0, 0.13, 0.06], [-0.06, 0.13, 0.01], [0.06, 0.13, 0], [0, 0.16, 0], [0, 0.22, 0]]
      .map(([x, y, z]) => peca(g, nuvem, rosa, x, y, z));
  },
  (g) => { // fatia de pizza
    const fatia = (raio, alto, cor, y) => {
      const m = peca(g, new THREE.CylinderGeometry(raio, raio, alto, 8, 1, false, -0.45, 0.9), material(cor), 0, y, -0.13);
      return m;
    };
    fatia(0.27, 0.025, "#d99a4e", 0);
    fatia(0.235, 0.012, "#ffcf4a", 0.018);
    for (const [x, z] of [[0, 0.02], [0.035, -0.04], [-0.03, -0.03]]) peca(g, new THREE.CylinderGeometry(0.022, 0.022, 0.008, 10), material("#b3202e"), x, 0.028, z);
    g.userData.encolher = (f) => (g.scale.x = g.scale.z = 0.45 + 0.55 * f);
  },
];

/** A comida de número `n`; `balde` cria o da pipoca. */
export function criarComida(n, balde) {
  if (!montar[n]) return balde();
  const g = new THREE.Group();
  montar[n](g);
  return g;
}

/** Tira da comida o que já foi comido: `resta` porções das que ela tinha. */
export function mostrarResto(g, n, resta = COMIDAS[n]?.porcoes) {
  if (!g || !COMIDAS[n]) return;
  const f = Math.min(1, Math.max(0, resta / COMIDAS[n].porcoes)), { partes = [], encolher } = g.userData;
  partes.forEach((p, i) => (p.visible = i < Math.ceil(f * partes.length)));
  encolher?.(f);
}

/** Cercado do castigo, com chapéu de cone, placa e a lanterna do lanterninha. Origem no chão. */
export function criarGaiola() {
  const g = new THREE.Group();
  const ferro = material("#8d949c", { metalness: 0.7, roughness: 0.35 });
  const barra = new THREE.CylinderGeometry(0.016, 0.016, 1.15, 8);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    peca(g, barra, ferro, Math.sin(a) * 0.62, 0.575, Math.cos(a) * 0.62);
  }
  for (const y of [0.04, 1.15]) peca(g, new THREE.TorusGeometry(0.62, 0.022, 8, 40), ferro, 0, y, 0).rotation.x = Math.PI / 2;
  peca(g, new THREE.ConeGeometry(0.16, 0.42, 20), material("#f4f1e6"), 0, 2.02, 0);
  const tela = Object.assign(document.createElement("canvas"), { width: 256, height: 72 });
  const c = tela.getContext("2d");
  c.fillStyle = "#ffd23f";
  c.fillRect(0, 0, 256, 72);
  c.fillStyle = "#201400";
  c.font = "bold 42px system-ui, sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText("CASTIGO", 128, 38);
  const mapa = new THREE.CanvasTexture(tela);
  mapa.colorSpace = THREE.SRGBColorSpace;
  const placa = new THREE.Sprite(new THREE.SpriteMaterial({ map: mapa, depthWrite: false, toneMapped: false }));
  placa.scale.set(0.7, 0.2, 1);
  placa.position.y = 2.42;
  g.add(placa);
  peca(g, new THREE.ConeGeometry(0.75, 2.6, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: "#fff2b0", transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }), 0, 1.35, 0);
  return g;
}
