// Dardos, basquete e boliche: resultado e placar. Sem dependências; o servidor decide
// e o navegador só anima. A física do boliche usa apenas + - * / e raiz, para dar o
// mesmo resultado nos dois lados.

export const JOGOS_DE_ARREMESSO = {
  dardos: { nome: "Dardos", area: "bar", serie: 9, forcaIdeal: 0.6, espera: 900 },
  basquete: { nome: "Basquete", area: "diversao", serie: 10, forcaIdeal: 0.6, espera: 1600 },
  boliche: { nome: "Boliche", area: "diversao", serie: 10, forcaIdeal: null, espera: 3800 },
};
const limitar = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- dardos ----------

export const RAIO_ALVO = 0.45;
export const NUMEROS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
export const ANEIS = { mosca: 0.032, centro: 0.075, triplo: [0.24, 0.285], duplo: [0.4, RAIO_ALVO] };

function dardo({ x, y, forca }, sorte) {
  const erro = 0.015 + Math.abs(forca - 0.6) * 0.14;
  const px = x * RAIO_ALVO * 1.2 + (sorte() - sorte()) * erro;
  const py = y * RAIO_ALVO * 1.2 + (sorte() - sorte()) * erro + (forca - 0.6) * 0.3;
  const r = Math.hypot(px, py);
  const n = NUMEROS[((Math.round(Math.atan2(px, py) / (Math.PI / 10)) % 20) + 20) % 20];
  const [pontos, texto] = r < ANEIS.mosca ? [50, "Na mosca! 50"] : r < ANEIS.centro ? [25, "Centro: 25"] : r > RAIO_ALVO ? [0, "Fora do alvo"]
    : r >= ANEIS.triplo[0] && r <= ANEIS.triplo[1] ? [n * 3, `Triplo ${n}!`] : r >= ANEIS.duplo[0] ? [n * 2, `Duplo ${n}`] : [n, `${n} pontos`];
  return { px, py, pontos, texto };
}

// ---------- basquete ----------

/** A cesta muda de lugar a cada arremesso. */
export const posicaoDaCesta = (n) => [0, -0.5, 0.5, -0.25, 0.25][n % 5];

function cesta({ x, forca }, n, sorte) {
  const ex = x - posicaoDaCesta(n) + (sorte() - 0.5) * 0.04;
  const ef = forca - 0.6 + (sorte() - 0.5) * 0.03;
  const acertou = Math.abs(ex) < 0.13 && Math.abs(ef) < 0.1;
  const limpa = Math.abs(ex) < 0.05 && Math.abs(ef) < 0.04;
  return { ex, ef, cesta: acertou, pontos: acertou ? (limpa ? 3 : 2) : 0, texto: limpa ? "Cesta limpa! 3 pontos" : acertou ? "Cesta! 2 pontos" : Math.abs(ef) >= 0.1 ? (ef < 0 ? "Curto" : "Forte demais") : "Pro lado" };
}

// ---------- boliche ----------

export const PISTA_BOLICHE = { meia: 0.8, canaleta: 0.66, linha: 11, raioBola: 0.17, raioPino: 0.09 };
export const PINOS = [0, 1, 2, 3].flatMap((fila) => Array.from({ length: fila + 1 }, (_, k) => [(k - fila / 2) * 0.34, PISTA_BOLICHE.linha + fila * 0.3]));
export const todosDePe = () => PINOS.map(() => true);

/** Rola a bola. `x` e `desvio` de -1 a 1; `dePe` diz quais pinos ainda estão lá. */
export function rolar({ x, forca, desvio = 0 }, dePe, gravar = false) {
  const { canaleta, raioBola, raioPino } = PISTA_BOLICHE;
  const v = 5 + forca * 6;
  const bola = { x: x * 0.35, s: 0, m: 5, r: raioBola };
  const alvo = x * 0.85 + desvio;
  const d = Math.sqrt((alvo - bola.x) * (alvo - bola.x) + PISTA_BOLICHE.linha * PISTA_BOLICHE.linha);
  bola.vx = ((alvo - bola.x) / d) * v;
  bola.vs = (PISTA_BOLICHE.linha / d) * v;
  const pinos = PINOS.map(([px, ps], i) => ({ x: px, s: ps, vx: 0, vs: 0, m: 1.6, r: raioPino, x0: px, s0: ps, i, fora: !dePe[i], caiu: false }));
  const quadros = [], dt = 1 / 240;
  let canal = false;
  for (let passo = 0; passo < 900; passo++) {
    const corpos = [bola, ...pinos.filter((p) => !p.fora)];
    for (const c of corpos) {
      c.x += c.vx * dt;
      c.s += c.vs * dt;
      if (c !== bola) {
        c.vx *= 0.975;
        c.vs *= 0.975;
      }
    }
    if (!canal && Math.abs(bola.x) > canaleta && bola.s < PISTA_BOLICHE.linha - 0.3) {
      canal = true;
      bola.vx = 0;
      bola.x = bola.x > 0 ? 0.76 : -0.76;
    }
    for (let i = 0; i < corpos.length; i++) {
      for (let j = i + 1; j < corpos.length; j++) {
        const a = corpos[i], b = corpos[j];
        if (canal && a === bola) continue;
        const nx = b.x - a.x, ns = b.s - a.s, q = nx * nx + ns * ns, soma = a.r + b.r;
        if (q >= soma * soma || q === 0) continue;
        const dist = Math.sqrt(q), ux = nx / dist, us = ns / dist;
        const rel = (a.vx - b.vx) * ux + (a.vs - b.vs) * us;
        const sobra = soma - dist;
        b.x += ux * sobra;
        b.s += us * sobra;
        if (rel <= 0) continue;
        const imp = (1.5 * rel) / (1 / a.m + 1 / b.m);
        a.vx -= (imp / a.m) * ux;
        a.vs -= (imp / a.m) * us;
        b.vx += (imp / b.m) * ux;
        b.vs += (imp / b.m) * us;
      }
    }
    for (const p of pinos) {
      if (p.fora || p.caiu) continue;
      const dx = p.x - p.x0, ds = p.s - p.s0;
      if (dx * dx + ds * ds > 0.004 || p.vx * p.vx + p.vs * p.vs > 0.6) p.caiu = true;
    }
    if (gravar && passo % 6 === 0) quadros.push({ bola: [bola.x, Math.min(bola.s, 12.6)], pinos: pinos.map((p) => [p.x, p.s, p.caiu]) });
  }
  return { caidos: pinos.filter((p) => p.caiu).map((p) => p.i), quadros };
}

/** Pontuação oficial de boliche a partir das bolas lançadas. */
export function somaBoliche(bolas) {
  let total = 0, i = 0;
  for (let quadro = 0; quadro < 10 && i < bolas.length; quadro++) {
    if (bolas[i] === 10) {
      total += 10 + (bolas[i + 1] ?? 0) + (bolas[i + 2] ?? 0);
      i += 1;
    } else {
      const soma = bolas[i] + (bolas[i + 1] ?? 0);
      total += soma + (soma === 10 ? bolas[i + 2] ?? 0 : 0);
      i += 2;
    }
  }
  return total;
}

/** Em que jogada (quadro de 1 a 10) está quem já lançou `bolas`, e se a série acabou. */
export function situacaoBoliche(bolas) {
  let i = 0;
  for (let quadro = 1; quadro <= 9; quadro++) {
    if (bolas[i] === 10) i += 1;
    else if (i + 1 < bolas.length) i += 2;
    else return { quadro, fim: false };
    if (i >= bolas.length) return { quadro: quadro + 1, fim: false };
  }
  const ultimo = bolas.slice(i);
  const direito = ultimo[0] === 10 || (ultimo[0] ?? 0) + (ultimo[1] ?? 0) === 10 ? 3 : 2;
  return { quadro: 10, fim: ultimo.length >= direito };
}

// ---------- placar ----------

export const fichaNova = () => ({ jogadas: [], total: 0, melhor: 0, dePe: todosDePe(), fim: false });

/** Faz um arremesso e devolve o que o navegador precisa para mostrar. Altera a ficha. */
export function arremessar(jogo, { x, y, forca }, ficha, sorte = Math.random) {
  if (ficha.fim) Object.assign(ficha, fichaNova(), { melhor: ficha.melhor });
  const params = { x: limitar(x, -1, 1), y: limitar(y, -1, 1), forca: limitar(forca, 0, 1) };
  const n = ficha.jogadas.length;
  let res;
  if (jogo === "dardos") res = dardo(params, sorte);
  else if (jogo === "basquete") res = cesta(params, n, sorte);
  else {
    params.desvio = (sorte() - 0.5) * 0.05;
    const antes = ficha.dePe.slice();
    const { caidos } = rolar(params, antes);
    for (const i of caidos) ficha.dePe[i] = false;
    const sobram = ficha.dePe.filter(Boolean).length;
    const primeira = antes.every(Boolean);
    res = { antes, params, pontos: caidos.length, texto: !sobram ? (primeira ? "STRIKE!" : "Spare!") : caidos.length ? `${caidos.length} ${caidos.length === 1 ? "pino" : "pinos"}` : "Na canaleta ou fora" };
  }
  ficha.jogadas.push(res.pontos);
  if (jogo === "boliche") {
    const antesQuadro = situacaoBoliche(ficha.jogadas.slice(0, -1)).quadro;
    const agora = situacaoBoliche(ficha.jogadas);
    ficha.total = somaBoliche(ficha.jogadas);
    ficha.fim = agora.fim;
    // Novos pinos: quadro novo, ou todos derrubados no último quadro.
    if (agora.quadro !== antesQuadro || ficha.dePe.every((p) => !p)) ficha.dePe = todosDePe();
  } else {
    ficha.total = ficha.jogadas.reduce((s, p) => s + p, 0);
    ficha.fim = ficha.jogadas.length >= JOGOS_DE_ARREMESSO[jogo].serie;
  }
  if (ficha.fim) ficha.melhor = Math.max(ficha.melhor, ficha.total);
  return { n, params, res };
}
