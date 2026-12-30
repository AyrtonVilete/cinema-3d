// Peças 3D dos consoles e dos controles de cada sala, desenhadas à mão e sem marcas de verdade.
import * as THREE from "three";
import { basico, caixa, padrao } from "./cenarios/base.js";
import { tela } from "./texturas.js";

const espelhar = (metade) => [...metade, ...metade.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
/** Placa de cantos macios a partir de um contorno visto de cima (y vira profundidade). */
function placa(contorno, altura, macio) {
  const curva = new THREE.SplineCurve([...contorno, contorno[0]].map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(curva.getPoints(110)), {
    depth: Math.max(0.001, altura - macio * 2), bevelEnabled: true, bevelThickness: macio, bevelSize: macio, bevelSegments: 4, curveSegments: 1,
  });
  return g.rotateX(-Math.PI / 2).translate(0, macio, 0);
}

const LOGO = ["#d63a2f", "#4fbf5a", "#3d8bff", "#f2c230"];
export const logo = (nome, fundo = "#23252b") => tela(512, 160, (g, l, a) => {
  g.fillStyle = fundo;
  g.fillRect(0, 0, l, a);
  g.font = "italic 900 84px system-ui, sans-serif";
  g.textBaseline = "middle";
  const letras = [...nome.toUpperCase()];
  const cabe = Math.min(84, (84 * (l - 30)) / g.measureText(nome.toUpperCase()).width);
  g.font = `italic 900 ${cabe}px system-ui, sans-serif`;
  const largura = letras.reduce((s, c) => s + g.measureText(c).width, 0);
  let x = (l - largura) / 2;
  letras.forEach((c, i) => {
    g.fillStyle = LOGO[i % 4];
    g.fillText(c, x, a / 2);
    x += g.measureText(c).width;
  });
});

const material = (color, roughness = 0.45) => padrao({ color, roughness });
function peca(g, geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

/** Os consoles têm 1,3 m no desenho e 70 cm na sala: ainda maiores que os de verdade, para serem vistos. */
export const ESCALA_CONSOLE = 0.54;
/** Peças comuns: entradas na frente, luz e cartucho que aparece quando há jogo. */
function acabar(g, { portas, y, z, led, cartucho: [cx, cy, cz, l, a], corCartucho }) {
  const escuro = material("#17181c", 0.6);
  for (const x of portas) {
    peca(g, new THREE.CylinderGeometry(0.058, 0.058, 0.04, 24).rotateX(Math.PI / 2), escuro, x, y, z);
    peca(g, new THREE.TorusGeometry(0.062, 0.009, 8, 28), material("#5a5e68"), x, y, z + 0.017);
  }
  const luz = peca(g, new THREE.CircleGeometry(0.016, 16), basico({ color: "#3a0c0a" }), ...led);
  const cartucho = new THREE.Group();
  peca(cartucho, caixa(l, a, 0.1, 0.03), material(corCartucho, 0.6), 0, a * 0.35, 0);
  const rotulo = tela(512, 300, () => {});
  peca(cartucho, new THREE.PlaneGeometry(l * 0.8, a * 0.62), basico({ map: rotulo }), 0, a * 0.44, 0.052);
  cartucho.position.set(cx, cy, cz);
  cartucho.visible = false;
  g.add(cartucho);
  g.scale.setScalar(ESCALA_CONSOLE);
  return { grupo: g, cartucho, rotulo, led: luz, portas: portas.map((x) => [x * ESCALA_CONSOLE, y * ESCALA_CONSOLE, (z + 0.03) * ESCALA_CONSOLE]) };
}
function nomeDeitado(g, nome, fundo, l, x, y, z) {
  const m = peca(g, new THREE.PlaneGeometry(l, l * 0.3125), basico({ map: logo(nome, fundo) }), x, y, z);
  m.rotation.x = -Math.PI / 2;
}

/** Caixa retangular em dois tons, com a tampa na frente. */
function console8bits(nome) {
  const g = new THREE.Group();
  const claro = material("#cfccc6", 0.6), grafite = material("#4a4a50", 0.6), preto = material("#1a1a1d", 0.6);
  peca(g, caixa(1.24, 0.16, 0.86, 0.02), grafite, 0, 0.08, 0);
  peca(g, caixa(1.3, 0.18, 0.92, 0.025), claro, 0, 0.25, 0);
  peca(g, caixa(1.31, 0.03, 0.5, 0.01), grafite, 0, 0.335, -0.18);
  for (let i = 0; i < 9; i++) peca(g, caixa(0.03, 0.02, 0.4), preto, -0.5 + i * 0.045, 0.35, -0.18);
  peca(g, caixa(0.8, 0.13, 0.04, 0.01), material("#dedbd5", 0.6), 0.18, 0.25, 0.455);
  peca(g, caixa(0.3, 0.13, 0.03, 0.01), preto, -0.45, 0.25, 0.455);
  for (const x of [-0.5, -0.38]) peca(g, caixa(0.08, 0.045, 0.03, 0.008), material("#c02a2a"), x, 0.08, 0.435);
  nomeDeitado(g, nome, "#26262a", 0.5, 0.25, 0.342, 0.27);
  return acabar(g, { portas: [0.2, 0.42], y: 0.08, z: 0.43, led: [-0.27, 0.08, 0.435], cartucho: [0.15, 0.33, -0.18, 0.52, 0.42], corCartucho: "#8d8b86" });
}

/** Corpo claro e arredondado, com chaves roxas. */
function consoleSuper(nome) {
  const g = new THREE.Group();
  const claro = material("#d3d2d6", 0.5), cinza = material("#a3a2ab", 0.5), roxo = material("#6d5bb0", 0.45);
  peca(g, placa(espelhar([[0, 0.42], [0.4, 0.42], [0.56, 0.36], [0.6, 0], [0.56, -0.38], [0.4, -0.44], [0, -0.44]]), 0.2, 0.05), claro, 0, 0, 0);
  peca(g, caixa(0.72, 0.16, 0.86, 0.06), claro, 0, 0.24, -0.01);
  peca(g, caixa(0.5, 0.03, 0.3, 0.02), cinza, 0, 0.325, -0.14);
  peca(g, caixa(0.42, 0.02, 0.09, 0.01), material("#2a2930"), 0, 0.342, -0.14);
  for (const x of [-0.25, 0.25]) peca(g, caixa(0.1, 0.05, 0.17, 0.02), roxo, x, 0.33, 0.13);
  peca(g, caixa(0.2, 0.03, 0.1, 0.02), cinza, 0, 0.33, 0.1);
  nomeDeitado(g, nome, "#3a3942", 0.44, 0, 0.323, 0.3);
  return acabar(g, { portas: [-0.2, 0.2], y: 0.1, z: 0.48, led: [0, 0.1, 0.5], cartucho: [0, 0.33, -0.14, 0.5, 0.34], corCartucho: "#b7b6bd" });
}

/** Preto, com o disco grande no meio. */
function consoleMega(nome) {
  const g = new THREE.Group();
  const preto = material("#1b1c20", 0.35), fosco = material("#101114", 0.7), prata = material("#9aa0aa", 0.35);
  peca(g, placa(espelhar([[0, 0.4], [0.45, 0.4], [0.6, 0.33], [0.62, 0], [0.6, -0.33], [0.45, -0.42], [0, -0.42]]), 0.17, 0.04), preto, 0, 0, 0);
  peca(g, new THREE.CylinderGeometry(0.4, 0.44, 0.08, 56), fosco, 0, 0.2, -0.04);
  peca(g, new THREE.TorusGeometry(0.4, 0.012, 8, 64).rotateX(Math.PI / 2), prata, 0, 0.24, -0.04);
  peca(g, caixa(0.52, 0.05, 0.13, 0.015), preto, 0, 0.255, -0.08);
  peca(g, caixa(0.16, 0.04, 0.06, 0.015), material("#c02a2a"), -0.49, 0.18, 0.2);
  peca(g, caixa(0.05, 0.03, 0.18, 0.01), prata, 0.5, 0.18, 0.1);
  nomeDeitado(g, nome, "#101114", 0.42, 0, 0.243, 0.17);
  return acabar(g, { portas: [-0.18, 0.18], y: 0.085, z: 0.43, led: [-0.49, 0.202, 0.3], cartucho: [0, 0.27, -0.08, 0.48, 0.3], corCartucho: "#15161a" });
}

function console64bits(nome) {
  const g = new THREE.Group();
  const corpo = material("#33363e", 0.5), escuro = material("#17181c", 0.6), cinza = material("#8b8f99", 0.5);
  // Laterais cinturadas e frente em onda, com quatro "pés" salientes.
  peca(g, placa(espelhar([[0, 0.4], [0.36, 0.41], [0.6, 0.4], [0.66, 0.28], [0.57, 0.08], [0.58, -0.12], [0.66, -0.32], [0.56, -0.46], [0.3, -0.42], [0, -0.46]]), 0.2, 0.05), corpo, 0, 0, 0);
  peca(g, placa(espelhar([[0, 0.3], [0.3, 0.3], [0.46, 0.2], [0.44, -0.02], [0.4, -0.2], [0.2, -0.26], [0, -0.28]]), 0.13, 0.05), corpo, 0, 0.17, 0);
  peca(g, caixa(0.56, 0.02, 0.15, 0.008), escuro, 0, 0.3, -0.08);
  for (const x of [-0.27, 0.27]) {
    const botao = peca(g, caixa(0.13, 0.05, 0.1, 0.02), cinza, x, 0.3, 0.1);
    botao.rotation.x = 0.12;
  }
  nomeDeitado(g, nome, "#33363e", 0.34, 0, 0.303, 0.14);
  return acabar(g, { portas: [-0.39, -0.13, 0.13, 0.39], y: 0.105, z: 0.475, led: [0, 0.105, 0.52], cartucho: [0, 0.3, -0.08, 0.5, 0.36], corCartucho: "#7d818b" });
}

const MODELOS = { nes: console8bits, snes: consoleSuper, mega: consoleMega, n64: console64bits };
export const criarConsole = ({ id, nome }) => MODELOS[id](nome);

/** Etiqueta do cartucho com o nome do jogo. */
export function escreverRotulo(textura, jogo) {
  const c = textura.image, g = c.getContext("2d");
  const fundo = g.createLinearGradient(0, 0, c.width, c.height);
  fundo.addColorStop(0, "#1d3f9c");
  fundo.addColorStop(1, "#c2347d");
  g.fillStyle = fundo;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#fff4dc";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "bold 58px system-ui, sans-serif";
  g.fillText(jogo, c.width / 2, c.height / 2, c.width - 40);
  textura.needsUpdate = true;
}

const ESCALA_CONTROLE = 0.34;
/** Peças que os controles compartilham, sobre a face de cima (`alto`). */
function botoeira(g, alto) {
  return {
    redondo: (r, a, cor, x, z, y = alto) => peca(g, new THREE.CylinderGeometry(r * 0.92, r, a, 24), material(cor), x, y, z),
    cruz(cor, x, z, t = 0.16) {
      peca(g, caixa(t, 0.03, t / 3, 0.008), material(cor), x, alto, z);
      peca(g, caixa(t / 3, 0.03, t, 0.008), material(cor), x, alto, z);
    },
    barra(cor, x, z, l = 0.1, giro = 0) {
      peca(g, caixa(l, 0.025, 0.035, 0.012), material(cor), x, alto, z).rotation.y = giro;
    },
  };
}

// Todos ficam deitados, com os botões para cima e o jogador do lado +z.
function controle8bits(cor) {
  const g = new THREE.Group();
  peca(g, caixa(1, 0.1, 0.44, 0.02), material("#cfccc6", 0.6), 0, 0.05, 0);
  peca(g, caixa(0.94, 0.02, 0.32), material("#26262a", 0.6), 0, 0.1, 0.02);
  peca(g, caixa(0.94, 0.022, 0.035), material(cor), 0, 0.101, -0.17);
  const { redondo, cruz, barra } = botoeira(g, 0.118);
  cruz("#101012", -0.32, 0.03);
  for (const x of [-0.09, 0.06]) barra("#101012", x, 0.07);
  for (const x of [0.23, 0.37]) redondo(0.055, 0.03, "#c02a2a", x, 0.07);
  return g;
}

function controleSuper(cor) {
  const g = new THREE.Group();
  peca(g, placa(espelhar([[0, 0.15], [0.16, 0.16], [0.3, 0.23], [0.45, 0.2], [0.53, 0.02], [0.45, -0.18], [0.3, -0.22], [0.16, -0.17], [0, -0.16]]), 0.1, 0.035), material("#d3d2d6", 0.5), 0, 0, 0);
  const { redondo, cruz, barra } = botoeira(g, 0.108);
  redondo(0.19, 0.012, "#a3a2ab", 0.32, 0.01, 0.1);
  cruz("#3a3942", -0.32, 0.01);
  for (const x of [-0.08, 0.05]) barra("#6b6a74", x, 0.04, 0.09, 0.6);
  for (const [x, z, c] of [[0, 0.09, "#f2c230"], [0.09, 0, "#d63a2f"], [-0.09, 0, "#4fbf5a"], [0, -0.09, "#3d8bff"]]) redondo(0.04, 0.03, c, 0.32 + x, 0.01 + z);
  for (const x of [-0.32, 0.32]) peca(g, caixa(0.26, 0.05, 0.05, 0.02), material(cor), x, 0.07, -0.2);
  return g;
}

function controleMega(cor) {
  const g = new THREE.Group();
  peca(g, placa(espelhar([[0, 0.12], [0.2, 0.16], [0.38, 0.28], [0.52, 0.2], [0.55, 0], [0.45, -0.19], [0.25, -0.24], [0, -0.24]]), 0.12, 0.04), material("#1b1c20", 0.4), 0, 0, 0);
  const { redondo, cruz, barra } = botoeira(g, 0.13);
  redondo(0.15, 0.012, "#34363d", -0.33, 0, 0.122);
  cruz("#0c0d0f", -0.33, 0, 0.18);
  for (const [i, x] of [0.17, 0.29, 0.41].entries()) {
    redondo(0.05, 0.03, "#c9ccd2", x, 0.07 - i * 0.045);
    redondo(0.034, 0.03, "#5d616b", x - 0.03, -0.05 - i * 0.04);
  }
  barra("#c9ccd2", 0, -0.08);
  peca(g, caixa(0.34, 0.02, 0.03), material(cor), 0, 0.125, 0.03);
  return g;
}

function controle64bits(cor) {
  const g = new THREE.Group();
  const corpo = material(cor, 0.4), cinza = material("#5d616b"), claro = material("#c9ccd2", 0.5);
  const contorno = espelhar([[0, 0.27], [0.2, 0.29], [0.37, 0.3], [0.48, 0.2], [0.5, 0.02], [0.49, -0.2], [0.45, -0.4], [0.37, -0.44], [0.31, -0.33], [0.27, -0.12],
    [0.18, -0.04], [0.11, -0.12], [0.09, -0.36], [0.05, -0.47], [0, -0.49]]);
  peca(g, placa(contorno, 0.13, 0.05), corpo, 0, 0, 0);
  const alto = 0.135;
  const redondo = (r, a, mat, x, z, y = alto) => peca(g, new THREE.CylinderGeometry(r * 0.92, r, a, 24), mat, x, y, z);
  // Direcional, botão Start, alavanca, A, B e os quatro C.
  peca(g, caixa(0.16, 0.03, 0.052, 0.008), cinza, -0.34, alto, -0.08);
  peca(g, caixa(0.052, 0.03, 0.16, 0.008), cinza, -0.34, alto, -0.08);
  redondo(0.032, 0.025, material("#d63a2f"), 0, -0.1);
  redondo(0.078, 0.02, cinza, 0, 0.1);
  redondo(0.022, 0.09, claro, 0, 0.1, alto + 0.035);
  redondo(0.045, 0.02, claro, 0, 0.1, alto + 0.08);
  redondo(0.042, 0.03, material("#2f62d9"), 0.27, 0.06);
  redondo(0.042, 0.03, material("#2f9e4a"), 0.19, -0.02);
  for (const [x, z] of [[0.36, -0.19], [0.36, -0.07], [0.3, -0.13], [0.42, -0.13]]) redondo(0.028, 0.028, material("#f2c230"), x, z);
  for (const x of [-0.33, 0.33]) peca(g, caixa(0.2, 0.05, 0.06, 0.02), cinza, x, 0.09, -0.31);
  return g;
}

const CONTROLES = { nes: controle8bits, snes: controleSuper, mega: controleMega, n64: controle64bits };
export function criarControle({ id }, cor) {
  const g = CONTROLES[id](cor);
  g.scale.setScalar(ESCALA_CONTROLE);
  return g;
}
