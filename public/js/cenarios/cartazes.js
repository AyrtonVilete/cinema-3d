// Cartazes de filmes que não existem, desenhados em código para as paredes do saguão.
import * as THREE from "three";

const [L, A] = [512, 708];
const forma = (g, cor, pontos) => {
  g.fillStyle = cor;
  g.beginPath();
  pontos.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
};
const bola = (g, cor, x, y, rx, ry = rx, giro = 0) => {
  g.fillStyle = cor;
  g.beginPath();
  g.ellipse(x, y, rx, ry, giro, 0, 7);
  g.fill();
};
const caixa = (g, cor, x, y, l, a, r = 0) => {
  g.fillStyle = cor;
  g.beginPath();
  g.roundRect(x, y, l, a, r);
  g.fill();
};
const ceu = (g, ...cores) => {
  const d = g.createLinearGradient(0, 0, 0, A);
  cores.forEach((c, i) => d.addColorStop(i / (cores.length - 1), c));
  g.fillStyle = d;
  g.fillRect(0, 0, L, A);
};
const halo = (g, cor, x, y, r) => {
  const d = g.createRadialGradient(x, y, 0, x, y, r);
  d.addColorStop(0, cor);
  d.addColorStop(1, "transparent");
  g.fillStyle = d;
  g.fillRect(x - r, y - r, r * 2, r * 2);
};
/** Sorteio sempre igual, para todos verem o mesmo cartaz. */
const dados = (n) => () => ((n = (n * 16807) % 2147483647) % 10000) / 10000;
const estrelas = (g, n, ate) => {
  const d = dados(n);
  for (let i = 0; i < n; i++) bola(g, `rgba(255,255,255,${0.3 + d() * 0.7})`, d() * L, d() * ate, 0.7 + d() * 1.8);
};
const balde = (g, x, y, e) => {
  g.save();
  g.translate(x, y);
  g.scale(e, e);
  for (const [i, j] of [[-34, -52], [-12, -64], [14, -62], [36, -50], [0, -48], [-22, -44], [24, -42]]) bola(g, "#fff0c0", i, j, 17);
  for (let i = 0; i < 6; i++) forma(g, i % 2 ? "#f8f0e0" : "#d2303c", [[-48 + i * 16, -40], [-32 + i * 16, -40], [-22 + i * 11 / 1.03, 50], [-33 + i * 11, 50]]);
  g.restore();
};

export const FILMES = [
  { titulo: "Maré de Neon", frase: "A cidade afundou. A festa, não.", genero: "Ficção · 1h52", tinta: "#ff9ae0", desenhar(g) {
    ceu(g, "#160a35", "#5b1a78", "#ff5f8f", "#0d2350");
    bola(g, "#ffd76a", 256, 300, 105);
    for (let i = 0; i < 6; i++) caixa(g, "#a02a7c", 140, 300 + i * 19, 232, 4 + i * 2);
    const d = dados(41);
    for (let i = 0; i < 15; i++) {
      const x = i * 36 - 8, a = 90 + d() * 190;
      caixa(g, i % 2 ? "#1a0f3d" : "#241352", x, 440 - a, 34, a);
      for (let y = 450 - a; y < 425; y += 17) for (const k of [6, 19]) if (d() > 0.45) caixa(g, d() > 0.5 ? "#5fe0ff" : "#ffcf6b", x + k, y, 7, 8);
    }
    for (let i = 0; i < 9; i++) {
      g.strokeStyle = i % 2 ? "#5fe0ff" : "#ff77c8";
      g.lineWidth = 4;
      g.beginPath();
      for (let x = 0; x <= L; x += 8) g.lineTo(x, 446 + i * 18 + Math.sin(x / (32 + i * 5) + i) * (5 + i));
      g.stroke();
    }
    forma(g, "#0b0718", [[170, 470], [340, 470], [312, 502], [196, 502]]);
    bola(g, "#0b0718", 256, 420, 13);
    forma(g, "#0b0718", [[240, 434], [272, 434], [278, 472], [234, 472]]);
  } },
  { titulo: "O Último Assento", frase: "Quem sentar por último, não levanta.", genero: "Terror · 1h38", tinta: "#ff5546", desenhar(g) {
    ceu(g, "#050406", "#1a0709", "#3a0c10");
    forma(g, "rgba(255,238,190,.16)", [[256, 0], [60, 560], [452, 560]]);
    for (let f = 0; f < 4; f++) {
      const y = 330 + f * 62, l = 50 + f * 14;
      for (let i = -3; i <= 3; i++) if (f !== 1 || i) caixa(g, `rgb(${40 + f * 14},${8 + f * 2},${12 + f * 2})`, 256 + i * l * 1.18 - l / 2, y, l, l * 1.15, 12);
    }
    caixa(g, "#d2303c", 216, 366, 80, 96, 16);
    caixa(g, "#8e1a24", 208, 430, 96, 40, 10);
    bola(g, "#070405", 256, 352, 27, 32);
    forma(g, "#070405", [[212, 440], [226, 384], [286, 384], [300, 440]]);
    for (const x of [246, 266]) bola(g, "#ffdf5a", x, 350, 4.5);
  } },
  { titulo: "Pipoca Sideral", frase: "No espaço, ninguém ouve você mastigar.", genero: "Aventura · 2h04", tinta: "#8fd8ff", desenhar(g) {
    ceu(g, "#04061a", "#101a4a", "#2a2470");
    estrelas(g, 170, A);
    halo(g, "rgba(120,90,255,.5)", 390, 160, 200);
    bola(g, "#e08a4a", 390, 160, 74);
    for (const [y, c] of [[136, "#f2b070"], [164, "#b9622e"], [188, "#f2b070"]]) caixa(g, c, 322, y, 136, 9, 5);
    g.strokeStyle = "#ffe0a8";
    g.lineWidth = 10;
    g.beginPath();
    g.ellipse(390, 160, 124, 27, -0.3, -0.35, Math.PI + 0.35);
    g.stroke();
    g.save();
    g.translate(222, 372);
    g.rotate(0.38);
    forma(g, "#ff9a2e", [[-30, 86], [30, 86], [0, 210]]);
    forma(g, "#fff3b0", [[-16, 86], [16, 86], [0, 156]]);
    for (const l of [-1, 1]) forma(g, "#c8323e", [[l * 40, 20], [l * 88, 98], [l * 34, 82]]);
    balde(g, 0, 32, 1.12);
    bola(g, "rgba(160,220,255,.35)", 0, -30, 68, 58);
    g.restore();
    const d = dados(9);
    for (let i = 0; i < 16; i++) bola(g, "#fff0c0", d() * L, 440 + d() * 90, 5 + d() * 7);
  } },
  { titulo: "Noite no Farol", frase: "A luz apagou. Alguém acendeu.", genero: "Mistério · 1h47", tinta: "#ffe08a", desenhar(g) {
    ceu(g, "#081426", "#14365a", "#2f6680");
    estrelas(g, 60, 260);
    forma(g, "rgba(255,232,150,.5)", [[300, 176], [-40, 70], [-40, 268]]);
    forma(g, "rgba(255,232,150,.25)", [[300, 176], [560, 110], [560, 240]]);
    forma(g, "#0a1420", [[150, 540], [230, 440], [390, 430], [512, 500], [512, 560], [150, 560]]);
    forma(g, "#f3ead6", [[272, 208], [328, 208], [350, 446], [250, 446]]);
    for (let i = 0; i < 3; i++) forma(g, "#c8323e", [[268 - i * 7, 250 + i * 70], [332 + i * 7, 250 + i * 70], [335 + i * 7, 284 + i * 70], [265 - i * 7, 284 + i * 70]]);
    caixa(g, "#1b2733", 262, 200, 76, 10);
    caixa(g, "#ffe89a", 278, 158, 44, 42);
    forma(g, "#c8323e", [[268, 158], [332, 158], [300, 122]]);
    halo(g, "rgba(255,240,170,.8)", 300, 178, 70);
    for (let i = 0; i < 6; i++) {
      g.strokeStyle = `rgba(160,220,235,${0.6 - i * 0.07})`;
      g.lineWidth = 5;
      g.beginPath();
      for (let x = 0; x <= L; x += 8) g.lineTo(x, 498 + i * 13 + Math.abs(Math.sin(x / 40 + i * 1.3)) * -12);
      g.stroke();
    }
    forma(g, "#04080e", [[96, 502], [106, 440], [126, 440], [136, 502]]);
    bola(g, "#04080e", 116, 428, 12);
  } },
  { titulo: "O Roubo do Milho", frase: "Cinco ladrões. Uma espiga. Nenhum plano.", genero: "Comédia · 1h41", tinta: "#1d1a22", desenhar(g) {
    ceu(g, "#ffd23f", "#ffb627", "#ff8a3a");
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, b = a + 0.2;
      forma(g, "rgba(255,255,255,.22)", [[256, 300], [256 + Math.cos(a) * 640, 300 + Math.sin(a) * 640], [256 + Math.cos(b) * 640, 300 + Math.sin(b) * 640]]);
    }
    bola(g, "#f2a516", 256, 270, 62, 140);
    for (let y = -7; y <= 7; y++) for (let x = -2; x <= 2; x++) if (Math.hypot(x / 2.7, y / 7.6) < 1) bola(g, "#ffe06a", 256 + x * 24, 270 + y * 17.5, 11, 8.5);
    for (const l of [-1, 1]) {
      g.fillStyle = "#3f8a3a";
      g.beginPath();
      g.moveTo(256, 430);
      g.quadraticCurveTo(256 + l * 128, 370, 256 + l * 104, 208);
      g.quadraticCurveTo(256 + l * 58, 330, 256, 430);
      g.fill();
    }
    caixa(g, "#1d1a22", 192, 214, 128, 42, 20);
    for (const x of [228, 284]) (bola(g, "#ffffff", x, 235, 15, 12), bola(g, "#1d1a22", x + 4, 237, 6));
    for (let i = 0; i < 5; i++) {
      const x = 76 + i * 90, y = 500 + (i % 2) * 12;
      bola(g, "#1d1a22", x, y - 66, 23);
      caixa(g, "#1d1a22", x - 30, y - 46, 60, 90, 20);
      caixa(g, "#f3ead6", x - 17, y - 73, 34, 11, 5);
    }
  } },
  { titulo: "Coração de Lata", frase: "Ele foi feito para servir. Ela o ensinou a dançar.", genero: "Romance · 1h55", tinta: "#ffe3ea", desenhar(g) {
    ceu(g, "#3a1650", "#a83a78", "#ff9a7a");
    halo(g, "rgba(255,240,200,.9)", 256, 260, 220);
    g.fillStyle = "#e0395a";
    g.beginPath();
    g.moveTo(256, 440);
    g.bezierCurveTo(30, 290, 110, 100, 256, 206);
    g.bezierCurveTo(402, 100, 482, 290, 256, 440);
    g.fill();
    caixa(g, "#b9c2d0", 146, 226, 84, 72, 18);
    caixa(g, "#1b2230", 156, 240, 64, 40, 12);
    for (const x of [174, 202]) bola(g, "#5fe0ff", x, 260, 7);
    caixa(g, "#6d7686", 184, 198, 6, 28);
    bola(g, "#ffcf6b", 187, 196, 8);
    caixa(g, "#a2acbc", 150, 306, 76, 110, 16);
    bola(g, "#e0395a", 188, 346, 13);
    bola(g, "#f3c7a8", 316, 262, 31, 35);
    g.fillStyle = "#3a1c14";
    g.beginPath();
    g.arc(316, 254, 37, Math.PI, 0);
    g.lineTo(362, 344);
    g.lineTo(340, 330);
    g.lineTo(342, 262);
    g.fill();
    forma(g, "#ffd27a", [[298, 298], [336, 298], [372, 430], [270, 430]]);
    g.lineCap = "round";
    for (const [c, l, x0, y0] of [["#a2acbc", 14, 222, 322], ["#f3c7a8", 11, 300, 312]]) {
      g.strokeStyle = c;
      g.lineWidth = l;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(260, 352);
      g.stroke();
    }
    for (const x of [164, 206]) caixa(g, "#6d7686", x - 9, 416, 18, 74, 6);
    for (const x of [306, 336]) caixa(g, "#f3c7a8", x - 6, 430, 12, 60, 5);
    bola(g, "rgba(40,10,40,.4)", 256, 496, 170, 16);
  } },
  { titulo: "Montanha Sussurrante", frase: "Ela sabe o seu nome.", genero: "Suspense · 2h11", tinta: "#d8f4ff", desenhar(g) {
    ceu(g, "#0e2a3c", "#4b8a9c", "#e4f0ea");
    bola(g, "#f8fbf4", 380, 130, 42);
    forma(g, "#6c97a4", [[0, 420], [110, 210], [210, 380], [330, 180], [512, 400], [512, 560], [0, 560]]);
    forma(g, "#27485a", [[20, 560], [256, 150], [492, 560]]);
    forma(g, "#f3faf8", [[256, 150], [186, 272], [222, 258], [246, 292], [272, 254], [304, 288], [326, 272]]);
    // O rosto adormecido na pedra.
    g.strokeStyle = "#0c1f2b";
    g.lineWidth = 7;
    g.lineCap = "round";
    for (const x of [212, 300]) {
      g.beginPath();
      g.arc(x, 346, 22, 0.15, Math.PI - 0.15);
      g.stroke();
    }
    forma(g, "#1d3746", [[256, 352], [240, 404], [274, 404]]);
    bola(g, "#0c1f2b", 256, 444, 32, 13);
    const d = dados(77);
    for (let i = 0; i < 30; i++) {
      const x = d() * 530 - 10, y = 480 + d() * 66, h = 40 + d() * 44;
      forma(g, i % 2 ? "#10303a" : "#0b242d", [[x, y - h], [x - h * 0.28, y], [x + h * 0.28, y]]);
    }
    caixa(g, "#ffcf6b", 236, 500, 40, 34, 3);
    forma(g, "#7a2a24", [[226, 502], [286, 502], [256, 474]]);
  } },
  { titulo: "Duelo ao Meio-Dia", frase: "Só um vai sair com o lanche.", genero: "Faroeste · 1h33", tinta: "#fff0cc", desenhar(g) {
    ceu(g, "#d8542a", "#f29a3c", "#ffd98a");
    bola(g, "#fff0b8", 256, 270, 98);
    forma(g, "#a8482a", [[0, 420], [0, 300], [70, 300], [84, 360], [150, 366], [170, 420]]);
    forma(g, "#a8482a", [[512, 420], [512, 270], [424, 270], [410, 340], [356, 350], [340, 420]]);
    caixa(g, "#c97a3e", 0, 418, L, 150);
    for (const [x, e] of [[66, 1], [452, 0.8]]) {
      caixa(g, "#3f5a2c", x - 11 * e, 446 - 120 * e, 22 * e, 120 * e, 11);
      caixa(g, "#3f5a2c", x - 40 * e, 446 - 92 * e, 14 * e, 40 * e, 7);
      caixa(g, "#3f5a2c", x - 40 * e, 446 - 60 * e, 40 * e, 13 * e, 6);
      caixa(g, "#3f5a2c", x + 26 * e, 446 - 78 * e, 14 * e, 34 * e, 7);
      caixa(g, "#3f5a2c", x, 446 - 52 * e, 40 * e, 13 * e, 6);
    }
    // Um de costas, enorme, e o outro lá longe.
    const cowboy = (x, y, e) => {
      g.save();
      g.translate(x, y);
      g.scale(e, e);
      bola(g, "#1d120e", 0, -148, 44, 9);
      caixa(g, "#1d120e", -22, -182, 44, 34, 9);
      bola(g, "#1d120e", 0, -134, 19, 21);
      forma(g, "#1d120e", [[-34, -112], [34, -112], [42, -20], [-42, -20]]);
      forma(g, "#1d120e", [[-34, -22], [-6, -22], [-22, 70], [-46, 70]]);
      forma(g, "#1d120e", [[34, -22], [6, -22], [22, 70], [46, 70]]);
      for (const l of [-1, 1]) forma(g, "#1d120e", [[l * 30, -108], [l * 60, -40], [l * 52, -26], [l * 26, -74]]);
      g.restore();
    };
    cowboy(306, 412, 0.42);
    cowboy(170, 474, 1.2);
    balde(g, 244, 444, 0.42);
  } },
];

function escrever(g, texto, y, tamanho, cor, fonte, max = L - 56) {
  g.fillStyle = cor;
  g.font = `${fonte.replace("%", `${tamanho}px`)}`;
  g.fillText(texto, L / 2, y, max);
}

export function cartaz({ titulo, frase, genero, tinta, desenhar }) {
  const c = Object.assign(document.createElement("canvas"), { width: L, height: A });
  const g = c.getContext("2d");
  desenhar(g);
  const claro = tinta !== "#1d1a22", d = g.createLinearGradient(0, 490, 0, A);
  d.addColorStop(0, "transparent");
  d.addColorStop(0.3, claro ? "rgba(6,5,12,.88)" : "rgba(255,210,63,.94)");
  d.addColorStop(1, claro ? "#06050c" : "#ffd23f");
  g.fillStyle = d;
  g.fillRect(0, 490, L, A - 490);
  g.textAlign = "center";
  g.textBaseline = "middle";
  const nome = titulo.toUpperCase(), partes = nome.length > 13 ? dividir(nome) : [nome];
  partes.forEach((p, i) => escrever(g, p, (partes.length > 1 ? 562 : 584) + i * 50, partes.length > 1 ? 50 : 60, tinta, "bold % Georgia, serif"));
  const claroOuNao = claro ? "#f3ead6" : "#3a2414";
  escrever(g, frase, 650, 22, claroOuNao, "italic % Georgia, serif");
  escrever(g, genero, 683, 18, claroOuNao, "600 % system-ui, sans-serif");
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Quebra o título no espaço mais perto do meio. */
function dividir(t) {
  const meio = t.length / 2;
  const corte = [...t].map((c, i) => (c === " " ? i : -1)).filter((i) => i > 0).sort((a, b) => Math.abs(a - meio) - Math.abs(b - meio))[0];
  return corte ? [t.slice(0, corte), t.slice(corte + 1)] : [t];
}
