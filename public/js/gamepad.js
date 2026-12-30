// Controles físicos (Xbox, PlayStation e outros), sempre na numeração padrão do navegador.
// O navegador só mostra um controle depois que a pessoa aperta algum botão nele.

export const FAMILIAS = {
  xbox: { nome: "Xbox", botoes: ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "View", "Menu", "L3", "R3", "↑", "↓", "←", "→"] },
  ps: { nome: "PlayStation", botoes: ["✕", "○", "□", "△", "L1", "R1", "L2", "R2", "Create/Share", "Options", "L3", "R3", "↑", "↓", "←", "→"] },
  outro: { nome: "", botoes: ["botão de baixo", "botão da direita", "botão da esquerda", "botão de cima", "L", "R", "gatilho L", "gatilho R", "Select", "Start", "L3", "R3", "↑", "↓", "←", "→"] },
};

export function familiaDe(id) {
  if (/xbox|xinput|045e/i.test(id)) return "xbox";
  if (/054c|dualsense|dualshock|playstation|^wireless controller/i.test(id)) return "ps";
  return "outro";
}

const FOLGA = 0.18; // alavancas gastas não param exatamente no centro
const eixo = (v) => (Number.isFinite(v) ? v : 0);

/** Alguns navegadores entregam o controle de PlayStation na ordem crua do aparelho. */
const CRU_PS = [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11];
function normalizar(g) {
  const familia = familiaDe(g.id ?? "");
  const aperto = (b) => !!b && (b.pressed || b.value > 0.4); // gatilhos são analógicos
  let botoes, eixos;
  if (g.mapping !== "standard" && familia === "ps") {
    botoes = CRU_PS.map((i) => aperto(g.buttons[i]));
    // O direcional em cruz vem em um eixo só, em oito passos a partir de cima; fora disso, solto.
    const h = g.axes[9];
    const passo = h >= -1.01 && h <= 1.01 ? Math.round(((h + 1) * 7) / 2) : -1;
    botoes[12] = [7, 0, 1].includes(passo);
    botoes[15] = [1, 2, 3].includes(passo);
    botoes[13] = [3, 4, 5].includes(passo);
    botoes[14] = [5, 6, 7].includes(passo);
    eixos = [g.axes[0], g.axes[1], g.axes[2], g.axes[5]];
  } else {
    botoes = Array.from(g.buttons, aperto);
    eixos = [...g.axes];
  }
  const alavanca = (x, y) => {
    const n = Math.hypot(x, y);
    if (n < FOLGA) return [0, 0];
    const k = Math.min(1, (n - FOLGA) / (0.95 - FOLGA)) / n; // sem degrau ao sair do centro
    return [x * k, y * k];
  };
  return { familia, botoes, esquerda: alavanca(eixo(eixos[0]), eixo(eixos[1])), direita: alavanca(eixo(eixos[2]), eixo(eixos[3])) };
}

export const lerGamepads = () => [...(navigator.getGamepads?.() ?? [])].filter((g) => g?.connected).map(normalizar);

/** Estado do controle do console a partir de um controle físico: { botoes (bits), x, y }. */
export function traduzir(console, pad) {
  let botoes = 0;
  for (const [i, nome] of console.pad) if (pad.botoes[i]) botoes |= console.bit[nome];
  const [x, y] = pad.esquerda, [cx, cy] = pad.direita;
  const { bit } = console;
  if (console.analogico) {
    if (cx < -0.5) botoes |= bit["C esquerda"];
    if (cx > 0.5) botoes |= bit["C direita"];
    if (cy < -0.5) botoes |= bit["C cima"];
    if (cy > 0.5) botoes |= bit["C baixo"];
    return { botoes, x, y };
  }
  // Nos consoles sem alavanca, ela vale como o direcional.
  if (x < -0.45) botoes |= bit.Esquerda;
  if (x > 0.45) botoes |= bit.Direita;
  if (y < -0.45) botoes |= bit.Cima;
  if (y > 0.45) botoes |= bit.Baixo;
  return { botoes, x: 0, y: 0 };
}
