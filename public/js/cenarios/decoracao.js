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
/** Balde de pipoca com pernas: o herói inventado de todas as salas. `t` é o tamanho do pixel. */
function heroi(g, x, y, t, cor = "#d63a2f") {
  const mapa = ["..p.pp..", ".pppppp.", "pppppppp", "rwrwrwrw", "rwkwrkrw", "rwrwrwrw", ".rwrwrw.", ".rwrwrw.", ".b....b.", "bb....bb"];
  const cores = { p: "#fff0b8", r: cor, w: "#ffffff", k: "#141414", b: "#5a3216" };
  mapa.forEach((linha, j) => [...linha].forEach((c, i) => cores[c] && faixa(g, cores[c], x + i * t, y + j * t, t, t)));
}

// ---------- painéis: cada um recebe o canvas e desenha uma fase ----------

const PAINEIS = {
  ps1: [
    (g, l, a) => {
      degrade(g, ["#0b1036", "#3a2a78", "#e0608a", "#ffb46a"], l, 230);
      bola(g, "#ffe2a0", 520, 214, 74);
      // Cidade facetada e a pista suspensa.
      const r = sorteio(21);
      for (let i = 0; i < 26; i++) {
        const x = i * 42 - 20, h = 50 + r(130), w = 26 + r(22);
        forma(g, "#241f55", [[x, 236], [x, 236 - h], [x + w, 236 - h - 12], [x + w, 236]]);
        forma(g, "#171441", [[x + w, 236], [x + w, 236 - h - 12], [x + w + 12, 236 - h], [x + w + 12, 236]]);
        for (let j = 0; j < h - 16; j += 16) if (r(3)) faixa(g, r(2) ? "#ffd27a" : "#6fd8ff", x + 6 + r(w - 14), 226 - j, 7, 5);
      }
      degrade(g, ["#1a1740", "#0c0b24"], l, 160, 234);
      forma(g, "#464c78", [[470, 236], [570, 236], [1010, 384], [40, 384]]);
      forma(g, "#5a628f", [[500, 236], [540, 236], [700, 384], [350, 384]]);
      for (const d of [-1, 1]) {
        forma(g, "#2ad4d9", [[520 + d * 48, 236], [520 + d * 52, 236], [520 + d * 480, 384], [520 + d * 440, 384]]);
        for (let i = 1; i < 6; i++) bola(g, "#bffcff", 520 + d * (50 + i * i * 14), 236 + i * i * 5, 2 + i * 1.6);
      }
      for (const [x, y, t, cor, sombra] of [[330, 290, 13, "#e8483e", "#9c2420"], [640, 262, 8, "#5aa8ff", "#2a62b0"], [560, 318, 15, "#f2c230", "#a87f12"]]) {
        bola(g, "rgba(42,212,217,.5)", x, y + t * 3.4, t * 5, t * 0.9);
        forma(g, cor, [[x - t * 5, y + t * 2], [x, y - t], [x + t * 5, y + t * 2], [x, y + t * 3]]);
        forma(g, sombra, [[x, y - t], [x + t * 5, y + t * 2], [x, y + t * 3]]);
        forma(g, "#d8f4ff", [[x - t, y + t * 0.6], [x, y - t * 0.4], [x + t, y + t * 0.6], [x, y + t * 1.2]]);
      }
    },
    (g, l, a) => {
      degrade(g, ["#101a2e", "#28465a", "#5a7a72"], l, a);
      bola(g, "#e8f0d8", 800, 78, 40);
      forma(g, "#1c3140", [[0, 260], [150, 120], [300, 230], [420, 150], [600, 250], [820, 140], [1024, 240], [1024, 384], [0, 384]]);
      // Mansão no alto, com janelas acesas.
      for (const [x, w, h] of [[400, 90, 120], [500, 130, 170], [620, 90, 130]]) {
        forma(g, "#2e2a40", [[x - w / 2, 262], [x - w / 2, 262 - h], [x + w * 0.2, 262 - h], [x + w * 0.2, 262]]);
        forma(g, "#201d30", [[x + w * 0.2, 262], [x + w * 0.2, 262 - h], [x + w / 2, 262 - h + 14], [x + w / 2, 262]]);
        forma(g, "#4a3350", [[x - w * 0.6, 262 - h], [x - w * 0.12, 262 - h - 60], [x + w * 0.6, 262 - h + 10], [x + w * 0.2, 262 - h]]);
        for (let j = 0; j < 3; j++) faixa(g, "#ffc85a", x - w * 0.32, 262 - h + 24 + j * 40, 15, 22);
      }
      forma(g, "#22362c", [[0, 280], [300, 256], [760, 254], [1024, 290], [1024, 384], [0, 384]]);
      forma(g, "#6a5a48", [[490, 262], [530, 262], [660, 384], [330, 384]]);
      for (const [x, h] of [[90, 170], [220, 130], [820, 150], [950, 190]]) for (let i = 0; i < 3; i++) {
        forma(g, i % 2 ? "#14261f" : "#1a3228", [[x - h * (0.36 - i * 0.07), 340 - i * h * 0.27], [x, 340 - h * 0.5 - i * h * 0.27], [x + h * (0.36 - i * 0.07), 340 - i * h * 0.27]]);
      }
      for (const [x, y, t] of [[690, 296, 44], [742, 304, 34], [708, 254, 32]]) {
        faixa(g, "#a8743a", x, y, t, t);
        forma(g, "#6e4820", [[x + t, y], [x + t * 1.3, y - t * 0.2], [x + t * 1.3, y + t * 0.8], [x + t, y + t]]);
        forma(g, "#c8945a", [[x, y], [x + t * 0.3, y - t * 0.2], [x + t * 1.3, y - t * 0.2], [x + t, y]]);
      }
      heroi(g, 452, 262, 9);
    },
  ],
  saturn: [
    (g, l, a) => {
      faixa(g, "#070716", 0, 0, l, a);
      const r = sorteio(17);
      for (let i = 0; i < 130; i++) faixa(g, ["#ffffff", "#8a9cff", "#ffc8a0"][i % 3], r(l), r(a), 1 + (i % 9 === 0), 1);
      for (let i = 0; i < 18; i++) bola(g, "rgba(150,60,170,.09)", 60 + r(150), 40 + r(50), 40, 18);
      // Planeta com anéis: metade atrás, metade na frente.
      const anel = (de, ate) => [["#7a5a3a", 74], ["#d8a868", 66], ["#a87c48", 58]].forEach(([cor, raio]) => {
        g.strokeStyle = cor;
        g.lineWidth = 5;
        g.beginPath();
        g.ellipse(262, 58, raio, raio * 0.24, -0.25, de, ate);
        g.stroke();
      });
      anel(Math.PI, Math.PI * 2);
      bola(g, "#e8b878", 262, 58, 36);
      g.save();
      g.clip();
      for (const [y, h, cor] of [[28, 8, "#c88f50"], [46, 6, "#f4d8a0"], [60, 9, "#c88f50"], [80, 8, "#a86c38"]]) faixa(g, cor, 220, y, 90, h);
      g.restore();
      anel(0, Math.PI);
      for (const [x, y, t, cor] of [[52, 60, 3, "#e8f0ff"], [96, 96, 2, "#ff8a5c"]]) {
        forma(g, cor, [[x, y], [x + t * 12, y + t * 3], [x, y + t * 6], [x + t * 3, y + t * 3]]);
        forma(g, "#5a7ad6", [[x + t * 3, y + t * 2], [x + t * 8, y + t * 3], [x + t * 3, y + t * 4]]);
        for (let i = 0; i < 4; i++) faixa(g, i % 2 ? "#ffd23c" : "#ff7a3c", x - 4 - i * 5, y + t * 3 - 1, 4, 3);
        for (let i = 0; i < 4; i++) faixa(g, "#7dffe0", x + t * 14 + i * 15, y + t * 3, 9, 1.5);
      }
      for (const [x, y] of [[196, 22], [214, 110], [184, 88], [160, 34]]) {
        bola(g, "#8a3ac0", x, y, 7, 5);
        bola(g, "#e08aff", x, y - 2, 3, 2);
      }
    },
    (g, l, a) => {
      degrade(g, ["#ff7a4a", "#ffb86a", "#ffe6b0"], l, 90);
      bola(g, "#fff2d0", 176, 58, 26);
      forma(g, "#a8506a", [[0, 90], [70, 40], [130, 84], [230, 34], [300, 80], [352, 50], [352, 96], [0, 96]]);
      for (const x of [22, 302]) {
        for (const d of [0, 24]) faixa(g, "#b02a2a", x + d, 34, 5, 64);
        faixa(g, "#8a1c1c", x - 8, 28, 46, 7);
        faixa(g, "#b02a2a", x - 3, 42, 36, 4);
      }
      faixa(g, "#8a5a34", 0, 96, l, 36);
      for (let i = -8; i < 30; i++) forma(g, i % 2 ? "#a06c40" : "#94623a", [[176 + (i - 11) * 16, 96], [176 + (i - 10) * 16, 96], [176 + (i - 10) * 30, 132], [176 + (i - 11) * 30, 132]]);
      faixa(g, "#5a3418", 0, 94, l, 3);
      heroi(g, 112, 80, 4, "#3d6be0");
      heroi(g, 206, 80, 4, "#d63a2f");
      forma(g, "#fff2a0", [[176, 78], [181, 90], [194, 88], [184, 97], [190, 110], [177, 103], [168, 113], [168, 100], [156, 95], [170, 91]]);
      for (const [x, cor, w] of [[18, "#4fd06a", 118], [216, "#f2c230", 78]]) {
        faixa(g, "#141420", x, 7, 122, 8);
        faixa(g, cor, x + 2, 9, w, 4);
      }
      faixa(g, "#141420", 160, 4, 32, 15);
      g.fillStyle = "#ffffff";
      g.font = "bold 12px system-ui, sans-serif";
      g.fillText("60", 169, 16);
    },
  ],
  neogeo: [
    (g, l, a) => {
      degrade(g, ["#4a7ab0", "#a8c8d0", "#f0d8a0"], l, 86);
      const r = sorteio(31);
      for (let i = 0; i < 9; i++) for (let k = 0; k < 5; k++) bola(g, "rgba(255,246,224,.55)", 20 + i * 42 + r(26), 16 + r(16), 8 + r(9), 5);
      for (let x = 0; x < l; x += 3) faixa(g, "#7a8a70", x, 72 - Math.abs(Math.sin(x / 40)) * 20 - r(3), 3, 40);
      // Ruínas, trincheira e um tanque de lata de pipoca.
      for (const [x, w, h] of [[8, 46, 52], [232, 62, 60]]) {
        for (let i = 0; i < w; i += 6) {
          const y = 92 - h + r(14);
          faixa(g, "#b09070", x + i, y, 6, 92 - y);
          faixa(g, "#8a6c50", x + i, y, 1, 92 - y);
        }
        for (let j = 0; j < h - 22; j += 18) for (let i = 8; i < w - 10; i += 18) faixa(g, "#3a2c28", x + i, 92 - h + 20 + j, 8, 10);
      }
      faixa(g, "#94703e", 0, 90, l, 30);
      for (let i = 0; i < 90; i++) faixa(g, i % 2 ? "#6e5028" : "#b89058", r(l), 92 + r(28), 3 + r(5), 1);
      for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) bola(g, j ? "#c8a870" : "#a88850", 178 + i * 9 + j * 4, 92 - j * 5, 5.5, 3.5);
      const [x, y] = [70, 66];
      faixa(g, "#2c3022", x, y + 20, 62, 11);
      for (let i = 0; i < 6; i++) bola(g, "#59604a", x + 6 + i * 10, y + 26, 5);
      forma(g, "#6a7a3a", [[x + 2, y + 20], [x + 10, y + 8], [x + 50, y + 8], [x + 60, y + 20]]);
      bola(g, "#7c8e44", x + 28, y + 6, 15, 10);
      faixa(g, "#4c5828", x + 40, y + 1, 32, 5);
      faixa(g, "#6a7a3a", x + 68, y - 1, 7, 9);
      heroi(g, x + 20, y - 18, 2);
      for (const [bx, by, t] of [[164, 66, 15], [156, 58, 9], [174, 56, 10]]) {
        bola(g, "#e8482a", bx, by, t);
        bola(g, "#ffa83c", bx, by, t * 0.7);
        bola(g, "#fff2b0", bx, by, t * 0.35);
      }
      heroi(g, 204, 66, 2, "#4fbf5a");
    },
    (g, l, a) => {
      degrade(g, ["#12102c", "#4a1c50", "#b03a5a"], l, 70);
      // Ringue de rua à noite, com plateia.
      const r = sorteio(13);
      for (let i = 0; i < 12; i++) {
        faixa(g, i % 2 ? "#1c1838" : "#241e46", i * 28, 18 + r(22), 26, 60);
        for (let j = 0; j < 4; j++) if (r(3)) faixa(g, "#ffd27a", i * 28 + 5 + r(14), 40 + j * 8, 4, 4);
      }
      for (let j = 0; j < 3; j++) for (let i = 0; i < 34; i++) {
        const px = i * 10 - (j % 2) * 5, py = 62 + j * 8 + r(3);
        bola(g, ["#e8b890", "#a8744c", "#6e4630", "#f4d4b0"][r(4)], px, py, 4);
        faixa(g, ["#d63a2f", "#3d8bff", "#f2c230", "#4fbf5a", "#8a5cff"][r(5)], px - 5, py + 4, 10, 8);
      }
      degrade(g, ["#5a5a70", "#3c3c50"], l, 34, 86);
      for (const y of [80, 86]) faixa(g, "#f2c230", 0, y, l, 2);
      for (const px of [6, 306]) faixa(g, "#c0c4d0", px, 72, 8, 22);
      heroi(g, 96, 74, 4, "#f2c230");
      heroi(g, 188, 74, 4, "#8a5cff");
      for (let i = 0; i < 9; i++) bola(g, i % 2 ? "#6fd8ff" : "#ffffff", 134 + i * 5.4, 92 + Math.sin(i * 1.7) * 3, 3 + (i === 8) * 5);
      faixa(g, "#0a0a14", 118, 8, 84, 20);
      g.strokeStyle = g.fillStyle = "#ff4f6a";
      g.lineWidth = 1;
      g.strokeRect(120.5, 10.5, 79, 15);
      g.font = "bold 12px system-ui, sans-serif";
      g.fillText("ROUND 1", 131, 22);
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
const TAMANHOS = { ps1: [1024, 384, tela], saturn: [352, 132, pixels], neogeo: [320, 120, pixels], snes: [384, 144, pixels], mega: [320, 144, pixels], n64: [1024, 384, tela] };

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
  if (["n64", "ps1"].includes(id)) bola(g, "rgba(0,0,0,.3)", l / 2, 476, 120, 20);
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
  /** Caixotes empilhados e um disco enorme em um pedestal. */
  ps1(s, z) {
    const madeira = fosco("#a8743a"), ripa = fosco("#6e4820"), base = fosco("#3c4058", 0.4);
    for (const [x, y, t] of [[-7.35, 0.4, 0.8], [-6.5, 0.36, 0.72], [-6.95, 1.12, 0.66]]) {
      s.bloco(caixa(t, t, t, 0.02), madeira, x, y, z);
      for (const d of [-0.42, 0.42]) {
        s.bloco(caixa(t + 0.03, t * 0.14, t + 0.03, 0.01), ripa, x, y + d * t, z);
        s.bloco(caixa(t * 0.14, t, t + 0.03, 0.01), ripa, x + d * t, y, z);
      }
    }
    s.colisores.push([-7.8, -6.1, z - 0.45, z + 0.45]);
    s.bloco(new THREE.CylinderGeometry(0.5, 0.6, 0.5, 32), base, 7, 0.25, z);
    s.bloco(new THREE.RingGeometry(0.14, 0.78, 56), new THREE.MeshPhysicalMaterial({ color: "#c8d0e0", metalness: 0.75, roughness: 0.18, iridescence: 1, iridescenceIOR: 1.8, side: THREE.DoubleSide }), 7, 1.35, z);
    s.bloco(new THREE.TorusGeometry(0.78, 0.018, 8, 64), base, 7, 1.35, z);
    s.bloco(new THREE.TorusGeometry(0.14, 0.03, 8, 32), base, 7, 1.35, z);
    s.colisores.push([6.4, 7.6, z - 0.6, z + 0.6]);
  },
  /** Planeta com anéis e um portal vermelho. */
  saturn(s, z) {
    const pedra = fosco("#4b4e68", 0.5), vermelho = fosco("#c03028", 0.5), preto = fosco("#1c1c24");
    s.bloco(new THREE.CylinderGeometry(0.3, 0.5, 0.6, 28), pedra, -7, 0.3, z);
    s.bloco(new THREE.SphereGeometry(0.62, 36, 24), fosco("#e8b878", 0.6), -7, 1.6, z);
    for (const [r, cor] of [[0.86, "#d8a868"], [1, "#a87c48"], [1.12, "#7a5a3a"]]) s.bloco(new THREE.TorusGeometry(r, 0.055, 6, 72).scale(1, 1, 0.3), fosco(cor), -7, 1.6, z, { rx: Math.PI / 2 - 0.3, rz: 0 });
    s.colisores.push([-7.5, -6.5, z - 0.5, z + 0.5]);
    for (const x of [6.35, 7.65]) {
      s.bloco(new THREE.CylinderGeometry(0.1, 0.12, 2.1, 18), vermelho, x, 1.05, z);
      s.bloco(new THREE.CylinderGeometry(0.15, 0.16, 0.2, 18), preto, x, 0.1, z);
      s.colisores.push([x - 0.16, x + 0.16, z - 0.16, z + 0.16]);
    }
    s.bloco(caixa(1.62, 0.1, 0.13, 0.02), vermelho, 7, 1.72, z);
    s.bloco(caixa(1.95, 0.14, 0.2, 0.03), vermelho, 7, 2.12, z);
    s.bloco(caixa(2.1, 0.08, 0.26, 0.03), preto, 7, 2.23, z);
  },
  /** Trincheira com tambores e uma alavanca de fliperama gigante. */
  neogeo(s, z) {
    const saco = fosco("#c8a870", 0.95), sombra = fosco("#a88850", 0.95), tambor = fosco("#6a7a3a", 0.6), faixaCor = fosco("#f2c230");
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - (j > 2); i++) {
      s.bloco(new THREE.SphereGeometry(0.27, 16, 10).scale(1, 0.48, 0.75), (i + j) % 2 ? saco : sombra, -7.7 + i * 0.44 + (j % 2) * 0.2, 0.13 + j * 0.22, z + 0.1);
    }
    s.bloco(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 28), tambor, -6.1, 0.45, z - 0.05);
    for (const y of [0.18, 0.72]) s.bloco(new THREE.TorusGeometry(0.3, 0.022, 8, 32), faixaCor, -6.1, y, z - 0.05, { rx: Math.PI / 2 });
    s.colisores.push([-8, -5.75, z - 0.35, z + 0.35]);
    s.bloco(caixa(1.5, 0.5, 0.9, 0.08), fosco("#1c1d24", 0.4), 7, 0.25, z);
    s.bloco(new THREE.CylinderGeometry(0.07, 0.07, 1.2, 18), fosco("#c9ccd2", 0.3), 6.65, 1.05, z);
    s.bloco(new THREE.SphereGeometry(0.3, 28, 20), fosco("#d63a2f", 0.25), 6.65, 1.8, z);
    ["#d63a2f", "#f2c230", "#4fbf5a", "#3d8bff"].forEach((cor, i) => s.bloco(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 24), fosco(cor, 0.35), 7.15 + (i % 2) * 0.32, 0.54, z - 0.15 + Math.floor(i / 2) * 0.32));
    s.colisores.push([6.2, 7.8, z - 0.5, z + 0.5]);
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
  ps1: {
    parede: "#343a52", moldura: "#c3cad8", fitas: ["#6fd8ff", "#e0608a"], sofa: "#4a5170", ceu: "#dfe6f4", chao: "#22242f",
    luzes: ["#6fd8ff", "#ff9ac0"], carpete: () => fliperama("#1c1f2e", ["#6f9be0", "#e0685f", "#d98ac0", "#4fb89a"]), enfeite: ENFEITES.ps1,
    jogos: [["VELOCIDADE ZERO", "#3a2a78"], ["MANSÃO DO MILHO", "#28465a"], ["ILHA DOS CAIXOTES", "#e07a2a"], ["BALDE SECRETO", "#3a5a4a"]],
  },
  saturn: {
    parede: "#33284a", moldura: "#ff7a59", fitas: ["#ff7a59", "#8a9cff"], sofa: "#8a3a3a", ceu: "#ffe4d8", chao: "#241c2e",
    luzes: ["#ff9a5c", "#8a9cff"], carpete: () => fliperama("#181428", ["#ff7a59", "#8a9cff", "#ffd23c", "#e08aff"]), enfeite: ENFEITES.saturn,
    jogos: [["ANÉIS DE SAL", "#c88f50"], ["LUTA NO DOJO", "#b02a2a"], ["SONHO DE PIPOCA", "#5a3ac0"], ["RALI DO MILHO", "#2f8a6a"]],
  },
  neogeo: {
    parede: "#2c2a22", moldura: "#f2c230", fitas: ["#f2c230", "#ff4f6a"], sofa: "#6a2a30", ceu: "#fff0d0", chao: "#201c18",
    luzes: ["#ffc85a", "#ff6a6a"], carpete: () => xadrez("#1c1a18", "#3a2426"), enfeite: ENFEITES.neogeo,
    jogos: [["LATA EM GUERRA", "#94703e"], ["TORNEIO DO MILHO", "#b03a5a"], ["FÚRIA SALGADA", "#d6602a"], ["GOL NEO", "#2f9e48"]],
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
