// Todas as texturas são desenhadas aqui, em canvas. Nenhuma imagem externa.
import * as THREE from "three";

export function tela(l, a, desenhar, { repetir = false } = {}) {
  const c = document.createElement("canvas");
  c.width = l;
  c.height = a;
  // willReadFrequently mantém o desenho na memória comum: se a GPU reiniciar, ele não se perde.
  desenhar(c.getContext("2d", { willReadFrequently: true }), l, a);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Carpete com leques art déco. */
export const carpete = () => tela(256, 256, (g, l) => {
  g.fillStyle = "#3a0f1b";
  g.fillRect(0, 0, l, l);
  const r = l / 4;
  for (let y = 5; y >= -1; y--) {
    for (let x = -1; x <= 2; x++) {
      const cx = x * r * 2 + (y & 1 ? r : 0) + r;
      const cy = y * r;
      ["#5a1626", "#3a0f1b", "#7b5a2c", "#4a1220"].forEach((cor, i) => {
        g.fillStyle = cor;
        g.beginPath();
        g.arc(cx, cy, r * (1 - i * 0.24), Math.PI, 0);
        g.fill();
      });
    }
  }
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? "0,0,0" : "255,220,190"},.05)`;
    g.fillRect(Math.random() * l, Math.random() * l, 2, 2);
  }
}, { repetir: true });

/** Parede acústica: painéis verticais com friso dourado. */
export const parede = () => tela(512, 512, (g, l, a) => {
  g.fillStyle = "#17303a";
  g.fillRect(0, 0, l, a);
  for (let i = 0; i < 8; i++) {
    const x = (i * l) / 8;
    const gr = g.createLinearGradient(x, 0, x + l / 8, 0);
    gr.addColorStop(0, "#12303f");
    gr.addColorStop(0.15, "#356a80");
    gr.addColorStop(0.8, "#295669");
    gr.addColorStop(1, "#102a37");
    g.fillStyle = gr;
    g.fillRect(x, 0, l / 8, a);
  }
  g.fillStyle = "#a57f3f";
  g.fillRect(0, a * 0.7, l, 5);
  g.fillRect(0, a * 0.72, l, 2);
  g.fillStyle = "#14252e";
  g.fillRect(0, a * 0.725, l, a);
  g.strokeStyle = "#2a4650";
  g.lineWidth = 3;
  for (let i = 0; i < 4; i++) g.strokeRect((i * l) / 4 + 14, a * 0.76, l / 4 - 28, a * 0.18);
}, { repetir: true });

/** Halo macio, usado em luminárias, poeira e brilhos. */
export const halo = () => tela(128, 128, (g, l) => {
  const gr = g.createRadialGradient(l / 2, l / 2, 0, l / 2, l / 2, l / 2);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.3, "rgba(255,255,255,.35)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, l, l);
});

/** Facho para cima e para baixo de uma arandela. */
export const facho = () => tela(128, 512, (g, l, a) => {
  for (const [y0, y1] of [[a * 0.45, 0], [a * 0.55, a]]) {
    const gr = g.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, "rgba(255,196,120,.95)");
    gr.addColorStop(0.35, "rgba(255,170,90,.3)");
    gr.addColorStop(1, "rgba(255,150,70,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(l * 0.4, y0);
    g.lineTo(l * 0.6, y0);
    g.lineTo(l, y1);
    g.lineTo(0, y1);
    g.fill();
  }
  // Suaviza as laterais do cone.
  g.globalCompositeOperation = "destination-in";
  const m = g.createLinearGradient(0, 0, l, 0);
  m.addColorStop(0, "rgba(0,0,0,0)");
  m.addColorStop(0.5, "#000");
  m.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = m;
  g.fillRect(0, 0, l, a);
});

const TITULO = "Georgia, 'Times New Roman', serif";

/** Cartaz de espera exibido no telão. */
export function cartaz({ titulo, dica, proporcao, chamada = "A sessão começa quando alguém transmitir a tela",
  fundo = ["#5d1a26", "#1b0a10"], detalhe = "#e0b566", claro = "#f6e6c4", raios = true, fonte = TITULO, enfeite = null }) {
  const l = 1600, a = Math.round(l / proporcao);
  return tela(l, a, (g) => {
    const f = g.createRadialGradient(l / 2, a / 2, 40, l / 2, a / 2, l * 0.6);
    f.addColorStop(0, fundo[0]);
    f.addColorStop(1, fundo[1]);
    g.fillStyle = f;
    g.fillRect(0, 0, l, a);
    if (raios) {
      g.save();
      g.translate(l / 2, a * 1.05);
      for (let i = -14; i <= 14; i++) {
        g.save();
        g.rotate((i * Math.PI) / 30);
        g.globalAlpha = i % 2 ? 0.1 : 0.03;
        g.fillStyle = detalhe;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(-75, -1700); g.lineTo(75, -1700); g.fill();
        g.restore();
      }
      g.restore();
    }
    enfeite?.(g, l, a);
    g.strokeStyle = detalhe;
    g.lineWidth = 5;
    g.strokeRect(32, 32, l - 64, a - 64);
    g.lineWidth = 2;
    g.strokeRect(47, 47, l - 94, a - 94);
    g.textAlign = "center";
    g.fillStyle = claro;
    g.font = `bold 150px ${fonte}`;
    g.fillText(titulo, l / 2, a * 0.47, l - 160);
    g.fillStyle = detalhe;
    g.font = `italic 48px ${TITULO}`;
    g.fillText(chamada, l / 2, a * 0.47 + 100, l - 160);
    g.fillStyle = claro;
    g.font = "36px system-ui, sans-serif";
    g.fillText(dica, l / 2, a * 0.47 + 190, l - 160);
  });
}

/** Filmes inventados para os pôsteres. */
const POSTERES = [
  { titulo: ["PIPOCA", "SIDERAL"], frase: "No espaço, ninguém divide o balde", cores: ["#132348", "#e9a23b", "#f4ead0"], arte: "planeta" },
  { titulo: ["O ÚLTIMO", "ASSENTO"], frase: "Ele só queria a fileira do meio", cores: ["#7a1f24", "#f0c36a", "#fff0d2"], arte: "poltrona" },
  { titulo: ["MARÉ", "DE NEON"], frase: "A cidade dorme. O mar, não.", cores: ["#0d3b45", "#ef6f5b", "#d9f3ea"], arte: "ondas" },
];

export const poster = (n) => tela(384, 560, (g, l, a) => {
  const p = POSTERES[n];
  const [fundo, forte, claro] = p.cores;
  g.fillStyle = fundo;
  g.fillRect(0, 0, l, a);
  g.fillStyle = forte;
  if (p.arte === "planeta") {
    g.beginPath(); g.arc(l / 2, 200, 100, 0, 7); g.fill();
    g.strokeStyle = claro; g.lineWidth = 9;
    g.beginPath(); g.ellipse(l / 2, 200, 165, 34, -0.35, 0, 7); g.stroke();
    g.fillStyle = claro;
    for (let i = 0; i < 60; i++) g.fillRect((i * 97) % l, (i * 53) % 380, 2.5, 2.5);
  } else if (p.arte === "poltrona") {
    g.beginPath(); g.arc(l / 2, 210, 140, 0, 7); g.fill();
    g.fillStyle = fundo;
    g.beginPath(); g.roundRect(l / 2 - 55, 130, 110, 130, 24); g.fill();
    g.beginPath(); g.roundRect(l / 2 - 85, 215, 170, 70, 18); g.fill();
    g.fillRect(l / 2 - 65, 280, 14, 40); g.fillRect(l / 2 + 51, 280, 14, 40);
  } else {
    g.beginPath(); g.arc(l / 2, 180, 90, 0, 7); g.fill();
    for (let i = 0; i < 6; i++) {
      g.strokeStyle = i % 2 ? claro : forte;
      g.lineWidth = 9;
      g.beginPath();
      for (let x = 0; x <= l; x += 6) g.lineTo(x, 240 + i * 26 + Math.sin(x / 26 + i) * 9);
      g.stroke();
    }
  }
  g.fillStyle = claro;
  g.textAlign = "center";
  g.font = `bold 56px ${TITULO}`;
  p.titulo.forEach((t, i) => g.fillText(t, l / 2, 440 + i * 54, l - 40));
  g.font = `italic 19px ${TITULO}`;
  g.fillText(p.frase, l / 2, 530, l - 40);
});

export const placaSaida = () => tela(256, 96, (g, l, a) => {
  g.fillStyle = "#06301c";
  g.fillRect(0, 0, l, a);
  g.fillStyle = "#7dffb4";
  g.font = "bold 62px system-ui, sans-serif";
  g.textAlign = "center";
  g.fillText("SAÍDA", l / 2, 70);
});

export const letreiroPipoca = (cor = "#8f1d28") => tela(512, 128, (g, l, a) => {
  g.fillStyle = cor;
  g.fillRect(0, 0, l, a);
  g.fillStyle = "#fff3cf";
  g.font = `bold 86px ${TITULO}`;
  g.textAlign = "center";
  g.fillText("PIPOCA", l / 2, 94);
});

export const listras = (n = 10) => tela(256, 64, (g, l, a) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = i % 2 ? "#f5ead2" : "#b3202e";
    g.fillRect((i * l) / n, 0, l / n + 1, a);
  }
}, { repetir: true });

/** Monitor do computador; redesenhado quando o estado do palco muda. */
export function desenharMonitor(g, l, a, { titulo, linha, aoVivo }) {
  g.fillStyle = aoVivo ? "#3a0c12" : "#0c2029";
  g.fillRect(0, 0, l, a);
  g.fillStyle = aoVivo ? "#ff5546" : "#e9bd6a";
  g.fillRect(0, 0, l, 14);
  g.textAlign = "center";
  if (aoVivo) {
    g.beginPath(); g.arc(l / 2, 92, 24, 0, 7); g.fill();
  } else {
    g.beginPath(); g.moveTo(l / 2 - 22, 58); g.lineTo(l / 2 + 30, 90); g.lineTo(l / 2 - 22, 122); g.fill();
  }
  g.fillStyle = "#fff4dc";
  g.font = "bold 46px system-ui, sans-serif";
  g.fillText(titulo, l / 2, 190, l - 30);
  g.font = "28px system-ui, sans-serif";
  g.fillStyle = "#c9d6d6";
  g.fillText(linha, l / 2, 240, l - 30);
}

/** Etiqueta de nome sobre o avatar. */
export function etiqueta(texto, { cor = "#f6e6c4", falando = false, mudo = false } = {}) {
  const fonte = "600 40px system-ui, sans-serif";
  const medir = document.createElement("canvas").getContext("2d");
  medir.font = fonte;
  const largura = Math.ceil(medir.measureText(texto).width) + 86;
  return tela(largura, 72, (g, l, a) => {
    g.fillStyle = falando ? "rgba(20,58,40,.92)" : "rgba(14,18,24,.78)";
    g.beginPath(); g.roundRect(3, 3, l - 6, a - 6, 33); g.fill();
    if (falando) { g.strokeStyle = "#6ff0a4"; g.lineWidth = 5; g.stroke(); }
    g.fillStyle = cor;
    g.beginPath(); g.arc(36, a / 2, 12, 0, 7); g.fill();
    if (mudo) {
      g.strokeStyle = "#0e1218"; g.lineWidth = 5;
      g.beginPath(); g.moveTo(26, a / 2 + 10); g.lineTo(46, a / 2 - 10); g.stroke();
    }
    g.fillStyle = "#fff8e8";
    g.font = fonte;
    g.fillText(texto, 60, 50);
  });
}

/** Balão de fala com quebra de linha. */
export function balao(texto) {
  const fonte = "32px system-ui, sans-serif";
  const g0 = document.createElement("canvas").getContext("2d");
  g0.font = fonte;
  const linhas = [""];
  for (let palavra of texto.split(" ")) {
    while (g0.measureText(palavra).width > 420) {
      let n = palavra.length;
      while (g0.measureText(palavra.slice(0, n)).width > 420) n--;
      linhas.push(palavra.slice(0, n));
      palavra = palavra.slice(n);
    }
    const junto = `${linhas.at(-1)} ${palavra}`.trim();
    if (g0.measureText(junto).width > 420) linhas.push(palavra);
    else linhas[linhas.length - 1] = junto;
  }
  const visiveis = linhas.filter(Boolean).slice(0, 4);
  if (linhas.filter(Boolean).length > 4) visiveis[3] += "…";
  const largura = Math.ceil(Math.max(...visiveis.map((t) => g0.measureText(t).width))) + 48;
  const altura = visiveis.length * 40 + 46;
  return tela(largura, altura, (g, l, a) => {
    g.fillStyle = "rgba(255,247,228,.96)";
    g.beginPath(); g.roundRect(2, 2, l - 4, a - 20, 20); g.fill();
    g.beginPath(); g.moveTo(l / 2 - 14, a - 20); g.lineTo(l / 2 + 14, a - 20); g.lineTo(l / 2, a - 2); g.fill();
    g.fillStyle = "#2a1518";
    g.font = fonte;
    visiveis.forEach((t, i) => g.fillText(t, 24, 44 + i * 40));
  });
}

const emojis = new Map();
export function emoji(simbolo) {
  if (!emojis.has(simbolo)) {
    emojis.set(simbolo, tela(128, 128, (g) => {
      g.font = "96px 'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(simbolo, 64, 70);
    }));
  }
  return emojis.get(simbolo);
}

/** Coluna de luz que some para cima. */
export const coluna = () => tela(8, 256, (g, l, a) => {
  const gr = g.createLinearGradient(0, 0, 0, a);
  gr.addColorStop(0, "rgba(255,255,255,0)");
  gr.addColorStop(1, "rgba(255,255,255,.9)");
  g.fillStyle = gr;
  g.fillRect(0, 0, l, a);
});

/** Grão irregular sobre uma cor lisa. */
function granular(g, l, a, n, forca = 0.06) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? "0,0,0" : "255,255,255"},${forca})`;
    g.fillRect(Math.random() * l, Math.random() * a, 2, 2);
  }
}

/** Piso escuro do IMAX, com linhas finas em ângulo. */
export const carpeteEscuro = () => tela(256, 256, (g, l) => {
  g.fillStyle = "#1a2030";
  g.fillRect(0, 0, l, l);
  g.strokeStyle = "#2f3f63";
  g.lineWidth = 3;
  for (let i = -4; i < 8; i++) {
    g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 128, 128); g.lineTo(i * 64, 256); g.stroke();
  }
  granular(g, l, l, 4000);
}, { repetir: true });

export const deque = () => tela(512, 512, (g, l) => {
  for (let i = 0; i < 8; i++) {
    g.fillStyle = ["#a8734a", "#9a6741", "#b37d52", "#a06c45"][i % 4];
    g.fillRect(0, i * 64, l, 64);
    for (let k = 0; k < 16; k++) {
      g.fillStyle = "rgba(60,30,14,.12)";
      g.fillRect(Math.random() * l, i * 64 + Math.random() * 60, 60 + Math.random() * 160, 2);
    }
    g.fillStyle = "#4b2c1a";
    g.fillRect(0, i * 64, l, 4);
    g.fillRect((i % 2) * 256, i * 64, 4, 64);
  }
}, { repetir: true });

export const azulejo = () => tela(256, 256, (g, l) => {
  g.fillStyle = "#d8f3f4";
  g.fillRect(0, 0, l, l);
  for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) {
    g.fillStyle = ["#39b5c9", "#4cc6d6", "#2ea3bd", "#63d2de"][(x * 7 + y * 5 + x * y) % 4];
    g.fillRect(x * 32 + 2, y * 32 + 2, 28, 28);
  }
}, { repetir: true });

export const asfalto = () => tela(512, 512, (g, l) => {
  g.fillStyle = "#4a4a58";
  g.fillRect(0, 0, l, l);
  granular(g, l, l, 26000, 0.09);
}, { repetir: true });

export const metal = () => tela(512, 512, (g, l) => {
  g.fillStyle = "#6f7c8e";
  g.fillRect(0, 0, l, l);
  for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) {
    g.fillStyle = (x + y) % 2 ? "#7b899c" : "#66738a";
    g.beginPath(); g.roundRect(x * 256 + 6, y * 256 + 6, 244, 244, 22); g.fill();
    g.fillStyle = "#4e5a6c";
    for (const [i, j] of [[28, 28], [228, 28], [28, 228], [228, 228]]) {
      g.beginPath(); g.arc(x * 256 + i, y * 256 + j, 6, 0, 7); g.fill();
    }
  }
  granular(g, l, l, 5000, 0.04);
}, { repetir: true });

/** Silhueta recortada para o horizonte: "cidade" ou "morros". */
export const horizonte = (tipo, cor) => tela(2048, 256, (g, l, a) => {
  g.fillStyle = cor;
  if (tipo === "morros") {
    g.beginPath(); g.moveTo(0, a);
    for (let x = 0; x <= l; x += 8) {
      const f = (x / l) * Math.PI * 2;
      g.lineTo(x, a * 0.55 - Math.sin(f * 3) * 40 - Math.sin(f * 7 + 1) * 22 - Math.sin(f * 17) * 6);
    }
    g.lineTo(l, a); g.fill();
    return;
  }
  for (let x = 0; x < l;) {
    const w = 34 + Math.random() * 60, h = 50 + Math.random() * 165;
    g.fillStyle = cor;
    g.fillRect(x, a - h, w, h);
    for (let i = 8; i < w - 10; i += 13) for (let j = 10; j < h - 8; j += 15) {
      if (Math.random() > 0.42) continue;
      g.fillStyle = ["#ffd58a", "#ffb870", "#9fd8ff"][Math.floor(Math.random() * 3)];
      g.fillRect(x + i, a - h + j, 6, 7);
    }
    x += w + 3;
  }
});

/** Letreiro de néon; o fundo é transparente. */
export const neon = (linhas, cores, l = 1024, a = 360) => tela(l, a, (g) => {
  g.textAlign = "center";
  g.textBaseline = "middle";
  linhas.forEach((t, i) => {
    const tam = i ? a * 0.26 : a * 0.42;
    g.font = i ? `bold ${tam}px system-ui, sans-serif` : `italic bold ${tam}px ${TITULO}`;
    const y = linhas.length > 1 ? (i ? a * 0.78 : a * 0.36) : a / 2;
    g.shadowColor = cores[i];
    g.strokeStyle = cores[i];
    for (const [sombra, larg] of [[40, 9], [18, 6]]) {
      g.shadowBlur = sombra; g.lineWidth = larg;
      g.strokeText(t, l / 2, y, l - 90);
    }
    g.shadowBlur = 6; g.lineWidth = 2.5; g.strokeStyle = "#fff";
    g.strokeText(t, l / 2, y, l - 90);
  });
});
