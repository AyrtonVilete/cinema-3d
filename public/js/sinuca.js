// Física e regras da sinuca (bola 8 simplificada). O servidor decide o resultado e os
// clientes repetem a mesma conta para animar. Só usa + - * / e raiz, que dão o mesmo
// resultado em qualquer navegador.

export const MESA = { l: 200, a: 100, r: 2.8, boca: 6 };
export const CACAPAS = [[0, 0], [100, -1.5], [200, 0], [0, 100], [100, 101.5], [200, 100]];
export const FORCA_MAX = 7.5; // unidades por passo
const ATRITO = 0.022;

export const tipoDaBola = (n) => (n === 0 ? "branca" : n === 8 ? "oito" : n < 8 ? "lisas" : "listradas");

export function arrumar() {
  const ordem = [1, 9, 2, 10, 8, 3, 11, 4, 14, 5, 6, 13, 7, 15, 12];
  const bolas = [{ n: 0, x: 50, y: 50, fora: false }];
  let i = 0;
  for (let col = 0; col < 5; col++) {
    for (let k = 0; k <= col; k++) {
      bolas.push({ n: ordem[i++], x: 140 + col * MESA.r * 1.76, y: 50 + (k - col / 2) * MESA.r * 2.04, fora: false });
    }
  }
  return bolas.sort((a, b) => a.n - b.n);
}

/** Começa uma tacada; `dx, dy` é a direção (vetor unitário) e `forca` vai de 0 a 1. */
export function taco(bolas, dx, dy, forca) {
  const v = bolas.map((b) => ({ ...b, vx: 0, vy: 0 }));
  v[0].vx = dx * forca * FORCA_MAX;
  v[0].vy = dy * forca * FORCA_MAX;
  return v;
}

/** Avança um passo; acrescenta em `caidas` as bolas encaçapadas. Devolve se algo ainda se mexe. */
export function passo(v, caidas) {
  const { l, a, r, boca } = MESA;
  const PARTES = 4;
  for (let s = 0; s < PARTES; s++) {
    for (const b of v) {
      if (b.fora) continue;
      b.x += b.vx / PARTES;
      b.y += b.vy / PARTES;
      if (CACAPAS.some(([x, y]) => (b.x - x) * (b.x - x) + (b.y - y) * (b.y - y) < boca * boca)) {
        b.fora = true;
        b.vx = b.vy = 0;
        caidas.push(b.n);
        continue;
      }
      if (b.x < r || b.x > l - r) { b.x = b.x < r ? r : l - r; b.vx *= -0.86; }
      if (b.y < r || b.y > a - r) { b.y = b.y < r ? r : a - r; b.vy *= -0.86; }
    }
    for (let i = 0; i < v.length; i++) {
      const p = v[i];
      if (p.fora) continue;
      for (let j = i + 1; j < v.length; j++) {
        const q = v[j];
        if (q.fora) continue;
        const dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy;
        if (d2 >= 4 * r * r || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, sobra = (2 * r - d) / 2;
        p.x -= nx * sobra; p.y -= ny * sobra;
        q.x += nx * sobra; q.y += ny * sobra;
        const batida = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
        if (batida <= 0) continue;
        const k = batida * 0.98;
        p.vx -= k * nx; p.vy -= k * ny;
        q.vx += k * nx; q.vy += k * ny;
      }
    }
  }
  let movendo = false;
  for (const b of v) {
    const vel = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (vel <= ATRITO) { b.vx = b.vy = 0; continue; }
    const k = (vel - ATRITO) / vel;
    b.vx *= k;
    b.vy *= k;
    movendo = true;
  }
  return movendo;
}

export function simular(bolas, dx, dy, forca) {
  const v = taco(bolas, dx, dy, forca);
  const caidas = [];
  for (let i = 0; i < 3000 && passo(v, caidas); i++);
  const fim = v.map(({ n, x, y, fora }) => ({ n, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, fora }));
  return { bolas: fim, caidas };
}

export const novaPartida = () => ({ jogadores: [], vez: 0, bolas: arrumar(), grupos: [null, null], vencedor: null, aviso: "" });

/** Aplica uma tacada às regras. Altera o jogo e devolve o que os clientes animam. */
export function jogar(jogo, dx, dy, forca) {
  const antes = jogo.bolas;
  const eu = jogo.vez, outro = 1 - eu, solo = jogo.jogadores.length < 2;
  const limpei = jogo.grupos[eu] !== null && antes.every((b) => tipoDaBola(b.n) !== jogo.grupos[eu] || b.fora);
  const { bolas, caidas } = simular(antes, dx, dy, forca);
  jogo.bolas = bolas;
  const falta = caidas.includes(0);
  const contadas = caidas.filter((n) => n !== 0 && n !== 8);
  if (falta) {
    // A branca volta para a marca, desviando de quem estiver lá.
    const branca = bolas[0];
    branca.fora = false;
    branca.x = 50;
    branca.y = 50;
    while (bolas.some((b) => b !== branca && !b.fora && (b.x - branca.x) ** 2 + (b.y - branca.y) ** 2 < 4 * MESA.r * MESA.r)) {
      branca.x += MESA.r * 2;
    }
  }
  if (caidas.includes(8)) {
    jogo.vencedor = limpei && !falta ? eu : outro;
    jogo.aviso = limpei && !falta ? "Bola 8 na caçapa!" : "A bola 8 caiu antes da hora.";
  } else {
    if (!falta && !solo && jogo.grupos[eu] === null && contadas.length) {
      jogo.grupos[eu] = tipoDaBola(contadas[0]);
      jogo.grupos[outro] = jogo.grupos[eu] === "lisas" ? "listradas" : "lisas";
    }
    const acertou = solo ? contadas.length > 0 : contadas.some((n) => tipoDaBola(n) === jogo.grupos[eu]);
    jogo.aviso = falta ? "A branca caiu: passa a vez." : acertou ? "Encaçapou! Joga de novo." : "";
    if ((falta || !acertou) && !solo) jogo.vez = outro;
  }
  return { antes, dx, dy, forca };
}
