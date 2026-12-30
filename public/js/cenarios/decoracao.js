// O tema de cada sala de console: painéis, pôsteres, carpete e enfeites no clima dos jogos da
// época. Tudo desenhado aqui e original: nenhum personagem, capa ou cenário de jogo de verdade.
import * as THREE from "three";
import { tela } from "../texturas.js";
import { caixa, padrao } from "./base.js";

/** Sorteio com semente: o desenho sai igual para todo mundo. */
function sorteio(s) {
  return (max) => (s = (s * 16807) % 2147483647) % max;
}

/** Desenho em baixa resolução, com o pixel aparente. */
function pixels(l, a, desenhar) {
  const t = tela(l, a, desenhar);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return t;
}

const faixa = (g, cor, x, y, l, a) => {
  g.fillStyle = cor;
  g.fillRect(Math.round(x), Math.round(y), Math.round(l), Math.round(a));
};
function degrade(g, cores, l, a, y = 0) {
  const d = g.createLinearGradient(0, y, 0, y + a);
  cores.forEach((c, i) => d.addColorStop(i / (cores.length - 1), c));
  g.fillStyle = d;
  g.fillRect(0, y, l, a);
}
const bola = (g, cor, x, y, r, ry = r) => {
  g.fillStyle = cor;
  g.beginPath();
  g.ellipse(x, y, r, ry, 0, 0, 7);
  g.fill();
};
const forma = (g, cor, pontos) => {
  g.fillStyle = cor;
  g.beginPath();
  pontos.forEach((p) => g.lineTo(...p));
  g.fill();
};
/** Balde de pipoca com pernas: o herói inventado das quatro salas. `t` é o tamanho do pixel. */
function heroi(g, x, y, t, cor = "#d63a2f") {
  const mapa = ["..p.pp..", ".pppppp.", "pppppppp", "rwrwrwrw", "rwkwrkrw", "rwrwrwrw", ".rwrwrw.", ".rwrwrw.", ".b....b.", "bb....bb"];
  const cores = { p: "#fff0b8", r: cor, w: "#ffffff", k: "#141414", b: "#5a3216" };
  mapa.forEach((linha, j) => [...linha].forEach((c, i) => cores[c] && faixa(g, cores[c], x + i * t, y + j * t, t, t)));
}

// ---------- painéis: cada um recebe o canvas e desenha uma fase ----------

const PAINEIS = {
  nes: [
    (g, l, a) => {
      faixa(g, "#5c94fc", 0, 0, l, a);
      for (const [x, y] of [[20, 12], [92, 20], [150, 9], [214, 18]]) {
        faixa(g, "#ffffff", x, y + 4, 26, 6);
        faixa(g, "#ffffff", x + 5, y, 15, 5);
        faixa(g, "#a8d0ff", x + 3, y + 9, 20, 2);
      }
      for (const [x, n] of [[6, 5], [118, 3], [196, 6]]) for (let i = 0; i < n; i++) faixa(g, i % 2 ? "#00a800" : "#58d854", x + (n - i) * 5, 78 - (n - i) * 5, i * 10 + 10, 5);
      for (let x = 0; x < l; x += 12) {
        faixa(g, "#c84c0c", x, 78, 12, 18);
        faixa(g, "#fcbcb0", x, 78, 11, 1);
        faixa(g, "#3a1400", x + 11, 78, 1, 18);
        faixa(g, "#3a1400", x, 86, 12, 1);
      }
      for (const [x, y, n] of [[52, 46, 4], [132, 40, 5], [170, 58, 2]]) for (let i = 0; i < n; i++) {
        const especial = i % 2;
        faixa(g, "#3a1400", x + i * 11, y, 11, 11);
        faixa(g, especial ? "#fca044" : "#c84c0c", x + i * 11, y, 10, 10);
        if (especial) faixa(g, "#fff0b8", x + i * 11 + 3, y + 3, 4, 4);
      }
      for (const [x, h] of [[100, 18], [228, 26]]) {
        faixa(g, "#e06a00", x + 2, 78 - h, 14, h);
        faixa(g, "#ffb04a", x + 4, 78 - h, 3, h);
        faixa(g, "#e06a00", x, 78 - h, 18, 6);
      }
      heroi(g, 68, 58, 2);
    },
    (g, l, a) => {
      faixa(g, "#080818", 0, 0, l, a);
      const r = sorteio(11);
      for (let i = 0; i < 70; i++) faixa(g, i % 3 ? "#7c7cfc" : "#ffffff", r(l), r(60), 1, 1);
      bola(g, "#fcd8a8", 214, 20, 11);
      faixa(g, "#503000", 0, 82, l, 14);
      for (let x = 0; x < l; x += 8) faixa(g, "#ac7c00", x, 82, 7, 5);
      for (const [x, w, h] of [[14, 40, 44], [150, 54, 52]]) {
        faixa(g, "#7c7c7c", x, 82 - h, w, h);
        for (let i = 0; i < w; i += 8) faixa(g, "#7c7c7c", x + i, 78 - h, 5, 4);
        for (let j = 0; j < h; j += 6) for (let i = (j % 12) ? 4 : 0; i < w; i += 8) faixa(g, "#545454", x + i, 82 - h + j, 1, 5);
        faixa(g, "#fca044", x + w / 2 - 5, 66, 10, 16);
      }
      for (const [x, y] of [[80, 60], [98, 50], [116, 40]]) faixa(g, "#0078f8", x, y, 14, 4);
      heroi(g, 116, 20, 2, "#0078f8");
    },
  ],
  snes: [
    (g, l, a) => {
      degrade(g, ["#ff9a4a", "#ffd98a", "#8fd0b0"], l, a);
      bola(g, "#fff2c0", 290, 40, 20);
      for (const [cor, y, h, p] of [["#5fa08c", 88, 26, 60], ["#2f7a5c", 104, 22, 42]]) for (let x = 0; x <= l; x += 2) faixa(g, cor, x, y - Math.abs(Math.sin(x / p)) * h, 2, a);
      const r = sorteio(5);
      for (let i = 0; i < 9; i++) {
        const x = 12 + i * 44, y = 46 + r(22);
        for (let j = 0; j < a - y; j += 4) faixa(g, j % 8 ? "#7a4a22" : "#93602f", x + Math.sin(j / 16) * 4, y + j, 7, 4);
        for (let k = 0; k < 7; k++) {
          const v = (k / 6) * Math.PI;
          for (let n = 0; n < 24; n += 2) faixa(g, n % 4 ? "#1f8a3c" : "#46b84e", x + 3 + Math.cos(v) * n, y - Math.sin(v) * n * 0.5 + (n * n) / 34, 4, 3);
        }
      }
      faixa(g, "#5a3216", 0, 128, l, 16);
      for (let x = 0; x < l; x += 4) faixa(g, "#46b84e", x, 125 - (x % 12) / 4, 4, 6);
      for (let i = 0; i < 6; i++) bola(g, "#ffd23c", 150 + i * 14, 92 - Math.sin((i / 5) * 3.1) * 18, 4);
      heroi(g, 116, 95, 3, "#7a5cd6");
    },
    (g, l, a) => {
      degrade(g, ["#2a2f7a", "#7a5cd6", "#ffb0a0"], l, 70);
      for (let x = 0; x <= l; x += 2) faixa(g, "#46348a", x, 62 - Math.abs(Math.sin(x / 38) * 22 + Math.sin(x / 13) * 6), 2, 40);
      degrade(g, ["#3f9a4a", "#7fd05a"], l, 74, 70);
      // Pista em perspectiva, girando para o fundo.
      for (let y = 70; y < a; y++) {
        const k = (y - 68) / 76, w = 14 + k * 190, x = l / 2 + Math.sin((1 - k) * 2.6) * 60 * (1 - k) - w / 2;
        const listra = Math.floor(14 / (k + 0.09)) % 2;
        faixa(g, listra ? "#ffffff" : "#d63a2f", x - w * 0.06, y, w * 1.12, 1);
        faixa(g, listra ? "#6a6a78" : "#62626f", x, y, w, 1);
      }
      for (const [x, y, t, cor] of [[146, 104, 2, "#3d8bff"], [214, 92, 1.4, "#4fbf5a"], [176, 114, 3, "#d63a2f"]]) {
        faixa(g, "#1a1a20", x - t * 2, y + t * 6, t * 12, t * 3);
        faixa(g, cor, x - t, y + t * 4, t * 10, t * 4);
        bola(g, "#fff0b8", x + t * 4, y + t * 2, t * 3);
      }
    },
  ],
  mega: [
    (g, l, a) => {
      degrade(g, ["#1f6fe0", "#8fd4ff"], l, 90);
      degrade(g, ["#2a62c8", "#4a9af0"], l, 24, 74);
      for (let i = 0; i < 40; i++) faixa(g, "#bfe4ff", (i * 53) % l, 76 + (i * 7) % 20, 8, 1);
      for (let x = 0; x < l; x += 2) {
        const y = 92 - Math.sin(x / 34) * 14 - Math.sin(x / 61) * 9;
        faixa(g, "#35c23a", x, y - 5, 2, 7);
        for (let j = y + 2; j < a; j += 8) faixa(g, (Math.floor(x / 8) + Math.floor((j - y) / 8)) % 2 ? "#c8702a" : "#8a4316", x, j, 2, 8);
      }
      g.lineWidth = 9;
      for (const [cor, w] of [["#8a4316", 12], ["#e08a3c", 6]]) {
        g.strokeStyle = cor;
        g.lineWidth = w;
        g.beginPath();
        g.arc(258, 58, 32, 0, 7);
        g.stroke();
      }
      g.strokeStyle = "#ffd23c";
      g.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.ellipse(70 + i * 20, 52 - Math.sin((i / 5) * 3.1) * 20, 5, 6, 0, 0, 7);
        g.stroke();
      }
      heroi(g, 24, 48, 3, "#1f6fe0");
    },
    (g, l, a) => {
      degrade(g, ["#0a0a22", "#3a1a4a", "#a03a4a"], l, 100);
      const r = sorteio(9);
      for (let x = 0; x < l; x += 34) {
        const h = 40 + r(46);
        faixa(g, "#15142c", x, 100 - h, 30, h);
        for (let i = 4; i < 26; i += 7) for (let j = 6; j < h - 6; j += 9) if (r(3)) faixa(g, r(2) ? "#ffd27a" : "#5aa8ff", x + i, 100 - h + j, 3, 4);
      }
      faixa(g, "#4a4a58", 0, 100, l, 10);
      faixa(g, "#2a2a34", 0, 110, l, 34);
      for (let x = 0; x < l; x += 40) faixa(g, "#d8c04a", x, 124, 22, 3);
      for (const [x, cor, texto] of [[30, "#ff4f9a", "FLIPER"], [232, "#2ad4d9", "PIPOCA"]]) {
        faixa(g, "#0a0a14", x, 66, 66, 18);
        g.strokeStyle = g.fillStyle = cor;
        g.lineWidth = 1;
        g.strokeRect(x + 2.5, 68.5, 61, 13);
        g.font = "bold 12px system-ui, sans-serif";
        g.fillText(texto, x + 10, 79);
      }
      heroi(g, 130, 82, 3, "#1f6fe0");
      heroi(g, 196, 82, 3, "#4fbf5a");
      forma(g, "#ffd23c", [[172, 84], [177, 92], [188, 90], [180, 97], [186, 106], [175, 102], [168, 110], [167, 99], [157, 95], [168, 92]]);
    },
  ],
  n64: [
    (g, l, a) => {
      degrade(g, ["#2f7fe8", "#a8dcff"], l, a);
      const ilha = (x, y, w, topo) => {
        forma(g, "#7a5230", [[x - w, y], [x + w, y], [x + w * 0.45, y + w * 0.6], [x, y + w * 1.05], [x - w * 0.5, y + w * 0.55]]);
        forma(g, "#94683f", [[x - w, y], [x, y], [x, y + w * 1.05], [x - w * 0.5, y + w * 0.55]]);
        forma(g, topo, [[x - w, y], [x - w * 0.55, y - w * 0.2], [x + w * 0.6, y - w * 0.2], [x + w, y], [x + w * 0.4, y + w * 0.13], [x - w * 0.5, y + w * 0.11]]);
      };
      for (const [x, y, r] of [[120, 90, 40], [500, 60, 52], [900, 120, 46]]) for (const d of [-1, 0, 1]) bola(g, "rgba(255,255,255,.85)", x + d * r, y - (d ? 0 : r * 0.35), r, r * 0.6);
      ilha(520, 220, 150, "#57b84a");
      ilha(180, 200, 78, "#6cc65a");
      ilha(860, 250, 96, "#57b84a");
      // Castelo de poucos polígonos.
      for (const [x, w, h] of [[440, 38, 96], [600, 38, 96], [520, 66, 124]]) {
        faixa(g, "#e8dcc6", x - w / 2, 206 - h, w, h);
        faixa(g, "#c8b89c", x, 206 - h, w / 2, h);
        forma(g, "#d63a2f", [[x - w * 0.7, 206 - h], [x, 206 - h - w * 1.1], [x, 206 - h]]);
        forma(g, "#a82a22", [[x + w * 0.7, 206 - h], [x, 206 - h - w * 1.1], [x, 206 - h]]);
      }
      faixa(g, "#6b4226", 506, 168, 28, 38);
      for (const [x, y] of [[258, 196], [320, 186], [382, 196], [660, 214], [720, 220]]) bola(g, "#ffd23c", x, y, 13, 15);
      heroi(g, 144, 104, 8);
    },
    (g, l, a) => {
      degrade(g, ["#ff8a5c", "#ffd98a"], l, 190);
      forma(g, "#8a5a8a", [[0, 190], [130, 80], [260, 170], [400, 60], [560, 180], [720, 90], [900, 175], [1024, 110], [1024, 200], [0, 200]]);
      degrade(g, ["#4fa848", "#7fcf5a"], l, 200, 184);
      forma(g, "#5c5f6b", [[470, 184], [540, 184], [900, 384], [90, 384]]);
      for (let i = 0; i < 7; i++) {
        const k = (i / 7) ** 1.7, y = 188 + k * 196;
        forma(g, "#fff4dc", [[502 - k * 8, y], [508 + k * 8, y], [508 + k * 12, y + 5 + k * 22], [500 - k * 12, y + 5 + k * 22]]);
      }
      for (const [x, y, t, cor, h] of [[330, 236, 11, "#3d8bff", "#1f5fc0"], [610, 220, 8, "#4fbf5a", "#2f8a3a"], [520, 284, 14, "#d63a2f", "#a02018"]]) {
        for (const d of [0, 8.4]) faixa(g, "#1a1a20", x + d * t - t, y + t * 3.4, t * 2.4, t * 3);
        forma(g, cor, [[x, y + t * 2], [x + t * 8, y + t * 2], [x + t * 9, y + t * 5], [x - t, y + t * 5]]);
        forma(g, h, [[x + t * 4, y + t * 2], [x + t * 8, y + t * 2], [x + t * 9, y + t * 5], [x + t * 4, y + t * 5]]);
        for (const [i, j] of [[3, 0], [5, 0], [4, -1.2]]) bola(g, "#fff0b8", x + i * t, y + j * t, t * 1.3);
      }
    },
  ],
};
const TAMANHOS = { nes: [256, 96, pixels], snes: [384, 144, pixels], mega: [320, 144, pixels], n64: [1024, 384, tela] };

export function paineis(id) {
  const [l, a, como] = TAMANHOS[id];
  return PAINEIS[id].map((desenhar) => como(l, a, desenhar));
}

/** Pôster de um jogo inventado, com o herói da pipoca. */
export const poster = (id, titulo, cor, n) => tela(420, 600, (g, l, a) => {
  degrade(g, [cor, "#10122c"], l, a);
  g.save();
  g.translate(l / 2, 330);
  g.fillStyle = "rgba(255,255,255,.13)";
  for (let i = 0; i < 12; i++) {
    g.rotate(Math.PI / 6);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-46, -480);
    g.lineTo(46, -480);
    g.fill();
  }
  g.restore();
  if (id === "n64") bola(g, "rgba(0,0,0,.3)", l / 2, 476, 120, 20);
  heroi(g, l / 2 - 88, 252, 22, ["#d63a2f", "#3d8bff", "#4fbf5a", "#8a5cff"][n % 4]);
  g.textAlign = "center";
  g.fillStyle = "#fff4dc";
  g.strokeStyle = "#10122c";
  g.lineWidth = 12;
  g.lineJoin = "round";
  g.font = "italic 900 64px system-ui, sans-serif";
  titulo.split(" ").forEach((p, i) => {
    g.strokeText(p, l / 2, 92 + i * 66, l - 40);
    g.fillText(p, l / 2, 92 + i * 66, l - 40);
  });
  g.strokeStyle = "#fff4dc";
  g.lineWidth = 8;
  g.strokeRect(10, 10, l - 20, a - 20);
});

// ---------- carpetes ----------

const xadrez = (a, b, lado = 64) => tela(512, 512, (g, l) => {
  for (let i = 0; i < l / lado; i++) for (let j = 0; j < l / lado; j++) faixa(g, (i + j) % 2 ? a : b, i * lado, j * lado, lado, lado);
}, { repetir: true });

/** Fundo escuro com riscos e formas em cores vivas, como nos fliperamas. */
const fliperama = (fundo, cores) => tela(512, 512, (g, l) => {
  faixa(g, fundo, 0, 0, l, l);
  const r = sorteio(7);
  g.lineWidth = 6;
  g.lineCap = g.lineJoin = "round";
  for (let i = 0; i < 30; i++) {
    g.save();
    g.translate(40 + r(l - 80), 40 + r(l - 80));
    g.rotate(r(628) / 100);
    g.strokeStyle = cores[i % cores.length];
    g.beginPath();
    if (i % 3 === 0) [-22, -11, 0, 11, 22].forEach((p, n) => g.lineTo(p, n % 2 ? 8 : -8));
    else if (i % 3 === 1) g.arc(0, 0, 10, 0, 7);
    else [[-11, 9], [11, 9], [0, -11], [-11, 9]].forEach((p) => g.lineTo(...p));
    g.stroke();
    g.restore();
  }
}, { repetir: true });

// ---------- enfeites 3D, um de cada lado do telão ----------

const fosco = (color, roughness = 0.75) => padrao({ color, roughness });

const ENFEITES = {
  /** Escada de blocos e um cano por onde sai pipoca. */
  nes(s, z) {
    const tijolo = fosco("#c8562a"), ouro = fosco("#f2a53c", 0.4), cano = fosco("#e07a1c", 0.35), milho = fosco("#fff0b8");
    [3, 2, 1].forEach((n, i) => {
      for (let j = 0; j < n; j++) s.bloco(caixa(0.58, 0.58, 0.58, 0.03), j === n - 1 ? ouro : tijolo, -7.6 + i * 0.6, 0.3 + j * 0.6, z);
    });
    s.colisores.push([-7.9, -6.1, z - 0.3, z + 0.3]);
    s.bloco(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 28), cano, 7, 0.55, z);
    s.bloco(new THREE.CylinderGeometry(0.52, 0.52, 0.34, 28), cano, 7, 1.2, z);
    for (let i = 0; i < 11; i++) s.bloco(new THREE.IcosahedronGeometry(0.17, 1), milho, 7 + Math.cos(i * 2.4) * 0.27, 1.42 + (i % 4) * 0.08, z + Math.sin(i * 2.4) * 0.27);
    s.colisores.push([6.5, 7.5, z - 0.5, z + 0.5]);
  },
  /** Coqueiro e torre de castelo. */
  snes(s, z) {
    const tronco = fosco("#8a5a2c"), folha = fosco("#2f9e48"), pedra = fosco("#b9b2c8"), telha = fosco("#6d5bb0");
    for (let i = 0; i < 9; i++) s.bloco(new THREE.CylinderGeometry(0.13, 0.17, 0.36, 12), tronco, -7 + Math.sin(i / 4) * 0.35, 0.18 + i * 0.33, z);
    for (let i = 0; i < 8; i++) {
      const v = (i / 8) * Math.PI * 2;
      s.bloco(new THREE.SphereGeometry(0.6, 12, 6).scale(1, 0.09, 0.28), folha, -6.66 + Math.cos(v) * 0.5, 3.02, z + Math.sin(v) * 0.5, { ry: -v, rz: -0.35 });
    }
    s.colisores.push([-7.3, -6.7, z - 0.3, z + 0.3]);
    s.bloco(new THREE.CylinderGeometry(0.62, 0.72, 2.2, 16), pedra, 7, 1.1, z);
    for (let i = 0; i < 8; i++) s.bloco(caixa(0.24, 0.26, 0.2), pedra, 7 + Math.cos(i * Math.PI / 4) * 0.58, 2.3, z + Math.sin(i * Math.PI / 4) * 0.58, { ry: -i * Math.PI / 4 });
    s.bloco(new THREE.ConeGeometry(0.52, 0.95, 16), telha, 7, 2.75, z);
    s.bloco(caixa(0.4, 0.7, 0.1, 0.04), fosco("#5a3216"), 7, 0.4, z + 0.68);
    s.colisores.push([6.25, 7.75, z - 0.75, z + 0.75]);
  },
  /** Looping xadrez e uma torre de argolas douradas. */
  mega(s, z) {
    const a = fosco("#c8702a"), b = fosco("#8a4316"), grama = fosco("#35b83c"), ouro = padrao({ color: "#ffcf3c", metalness: 0.6, roughness: 0.25 });
    for (let i = 0; i < 24; i++) {
      const v = (i / 24) * Math.PI * 2;
      s.bloco(caixa(0.3, 0.2, 0.5), i % 2 ? a : b, -6.9 + Math.cos(v) * 1.05, 1.3 + Math.sin(v) * 1.05, z, { rz: v + Math.PI / 2 });
    }
    s.bloco(caixa(2.4, 0.2, 0.8, 0.05), grama, -6.9, 0.1, z);
    s.colisores.push([-8.1, -5.7, z - 0.4, z + 0.4]);
    s.solido(b, 7, z, 1, 0.8, 0.5);
    s.bloco(caixa(1.06, 0.1, 0.86, 0.03), grama, 7, 0.53, z);
    for (const y of [1, 1.62, 2.24]) s.bloco(new THREE.TorusGeometry(0.26, 0.055, 14, 36), ouro, 7, y, z);
  },
  /** Ilhas flutuantes de poucos polígonos, com castelo e árvores. */
  n64(s, z) {
    const facetado = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true });
    const terra = facetado("#8a5f38"), grama = facetado("#57b84a"), parede = facetado("#e8dcc6"), telha = facetado("#d63a2f"), folha = facetado("#2f8f42");
    const ilha = (x, y, r) => {
      s.bloco(new THREE.ConeGeometry(r, r * 1.2, 8).rotateX(Math.PI), terra, x, y - r * 0.6, z);
      s.bloco(new THREE.CylinderGeometry(r * 1.03, r, 0.16, 8), grama, x, y + 0.05, z);
    };
    ilha(-7, 1.75, 0.85);
    for (const [d, h] of [[-0.36, 0.55], [0.36, 0.55], [0, 0.85]]) {
      s.bloco(new THREE.CylinderGeometry(0.17, 0.19, h, 8), parede, -7 + d, 1.85 + h / 2, z);
      s.bloco(new THREE.ConeGeometry(0.25, 0.36, 8), telha, -7 + d, 2.03 + h, z);
    }
    ilha(7, 1.6, 0.7);
    for (const [d, e] of [[-0.25, 0.1], [0.28, -0.1], [0.02, -0.3]]) {
      s.bloco(new THREE.CylinderGeometry(0.05, 0.06, 0.25, 6), terra, 7 + d, 1.8, z + e);
      s.bloco(new THREE.ConeGeometry(0.22, 0.55, 7), folha, 7 + d, 2.15, z + e);
    }
  },
};

/** Tudo o que muda de uma sala para outra. */
export const DECORACAO = {
  nes: {
    parede: "#3a4f9e", moldura: "#c8562a", fitas: ["#ff7a59", "#ffd23c"], sofa: "#a83a2a", ceu: "#dfe4ff", chao: "#3a2a2a",
    luzes: ["#ff9a5c", "#5c94fc"], carpete: () => xadrez("#7a2a1e", "#8f3524"), enfeite: ENFEITES.nes,
    jogos: [["MILHO PULADOR", "#5c94fc"], ["CASTELO DO SAL", "#e06a00"], ["PIPOCA INVADERS", "#00a86a"], ["PANELA 1985", "#b8408a"]],
  },
  snes: {
    parede: "#4a3f7a", moldura: "#a98bff", fitas: ["#a98bff", "#ff8ac8"], sofa: "#6d5bb0", ceu: "#e6dcff", chao: "#2a2f3a",
    luzes: ["#a98bff", "#59d1a0"], carpete: () => fliperama("#241c4a", ["#a98bff", "#4fbf5a", "#f2c230", "#d63a2f"]), enfeite: ENFEITES.snes,
    jogos: [["SELVA DO MILHO", "#2f9e48"], ["LENDA DA MANTEIGA", "#c89a2a"], ["TURBO BALDE", "#d63a2f"], ["COZINHA FINAL", "#5a4ac0"]],
  },
  mega: {
    parede: "#16264a", moldura: "#4aa8ff", fitas: ["#4aa8ff", "#ffd23c"], sofa: "#1f3f8a", ceu: "#cfe4ff", chao: "#1a1c2a",
    luzes: ["#4aa8ff", "#ffb03c"], carpete: () => xadrez("#141826", "#1f2a48"), enfeite: ENFEITES.mega,
    jogos: [["PIPOCA VELOZ", "#1f6fe0"], ["RUAS DE SAL", "#a03a4a"], ["MILHO KOMBATE", "#c89a1a"], ["GOL DE PLACA", "#2f9e48"]],
  },
  n64: {
    parede: "#262a5c", moldura: "#59d17a", fitas: ["#2ad4d9", "#ff4f9a"], sofa: "#5a3b9c", ceu: "#cfd6ff", chao: "#2a1f4a",
    luzes: ["#2ad4d9", "#ff4f9a"], carpete: () => fliperama("#14163a", ["#2ad4d9", "#ff4f9a", "#ffd23c", "#7a5cff"]), enfeite: ENFEITES.n64,
    jogos: [["PIPOCA 3D", "#2f7fe8"], ["KART DA MANTEIGA", "#e0703a"], ["ILHA DO MILHO", "#2f9e48"], ["ESTOURO TOTAL", "#8a3ac0"]],
  },
};

/** Tela de um fliperama, com um jogo inventado. */
export const telaDeFliperama = (titulo, cor, n) => tela(256, 208, (g, l, a) => {
  faixa(g, "#080a18", 0, 0, l, a);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) if ((i * 7 + j * 5 + n) % 4) faixa(g, cor, 28 + i * 42, 70 + j * 26, 22, 12);
  heroi(g, l / 2 - 16, a - 46, 4);
  g.fillStyle = "#ffffff";
  g.font = "bold 26px system-ui, sans-serif";
  g.textAlign = "center";
  g.fillText(titulo, l / 2, 42, l - 20);
});
