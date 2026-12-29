// Dados de cada ambiente, usados pelo servidor (validação) e pelo cliente (cena).
// Medidas em metros. A tela fica em z negativo; yaw 0 olha para ela.

const sentar = (x, z, y = 0, o = {}) => {
  const yaw = o.yaw ?? 0;
  return { x, z, y, yaw, olho: 1.28, saida: [x - Math.sin(yaw) * 0.85, z - Math.cos(yaw) * 0.85], ...o };
};

/** Fileiras retas em degraus, em dois blocos com corredor central. */
function fileirasRetas({ zDegrau, profDegrau, altDegrau, fileiras, porBloco, passo, inicioX, recuo }) {
  const lista = [];
  for (let f = 0; f < fileiras; f++) {
    for (let j = -porBloco; j < porBloco; j++) {
      const k = j < 0 ? -j - 1 : j;
      lista.push(sentar((inicioX + k * passo) * (j < 0 ? -1 : 1), zDegrau + f * profDegrau + recuo, f * altDegrau));
    }
  }
  return lista;
}
const pisoEmDegraus = ({ zDegrau, profDegrau, altDegrau, fileiras }) => (x, z) =>
  Math.max(0, Math.min(fileiras, Math.floor((z - zDegrau) / profDegrau))) * altDegrau;

const CINEMA = { zDegrau: -5.2, profDegrau: 2.2, altDegrau: 0.38, fileiras: 5, porBloco: 5, passo: 0.95, inicioX: 1.35, recuo: 1.4 };
const IMAX = { zDegrau: -6.5, profDegrau: 2.1, altDegrau: 0.6, fileiras: 7, porBloco: 6, passo: 1.2, inicioX: 1.75, recuo: 1.35 };

const OLED = { zDegrau: -4.4, profDegrau: 2.6, altDegrau: 0.45, fileiras: 3, porBloco: 4, passo: 1.25, inicioX: 1.55, recuo: 1.5 };

// ---------- piscina ----------
export const PISCINA = { x0: -7, x1: 7, z0: -8.5, z1: 5, fundo: -0.85 };
function pisoPiscina(x, z) {
  const d = Math.min(x - PISCINA.x0, PISCINA.x1 - x, z - PISCINA.z0, PISCINA.z1 - z);
  if (d <= 0) return 0;
  const t = Math.min(1, d / 0.5);
  return PISCINA.fundo * t * t * (3 - 2 * t);
}
const BOIAS = [[-4.4, -4.6, "rosca"], [0, -5.2, "flamingo"], [4.4, -4.6, "pizza"], [-2.3, -1.6, "colchao"], [2.3, -1.6, "rosca"],
  [-4.6, 1.6, "pizza"], [0, 1.8, "rosca"], [4.6, 1.6, "flamingo"]];
const assentosPiscina = [
  ...BOIAS.map(([x, z, tipo]) => sentar(x, z, -0.42, { tipo, boia: true, saida: [x, z + 1.15] })),
  ...[-1, 1].flatMap((l) => [-5.5, -2.7, 0.1, 2.9].map((z) => sentar(l * 9.6, z, -0.08, { tipo: "espreguicadeira", yaw: l * 0.45 }))),
  ...[-4.8, -2.4, 2.4, 4.8].map((x) => sentar(x, 7.4, -0.08, { tipo: "espreguicadeira" })),
];

// ---------- drive-in ----------
const pisoDriveIn = (x, z) => Math.max(0, Math.min(1, (z + 9) / 21)) * 1.3;
export const CARROS = [-5.5, 1.5, 8.5].flatMap((z) => [-11, -3.7, 3.7, 11].map((x) => ({ x, z })));
const assentosDriveIn = CARROS.flatMap(({ x, z }) =>
  [-1, 1].map((l) => sentar(x + l * 0.42, z + 0.35, pisoDriveIn(x, z) + 0.06, { tipo: "carro", olho: 1.36, saida: [x + l * 1.45, z + 0.2] })));

// ---------- estação ----------
export const ESTACAO = { foco: -14, raios: [11.6, 14.2, 16.8], alt: 0.45 };
const pisoEstacao = (x, z) => ESTACAO.raios.filter((r) => Math.hypot(x, z - ESTACAO.foco) >= r).length * ESTACAO.alt;
const assentosEstacao = [[10.4, 3], [13.1, 4], [15.7, 5]].flatMap(([raio, metade], f) =>
  [-1, 1].flatMap((l) => Array.from({ length: metade }, (_, k) => {
    const a = (l * (1.45 + k * 1.55)) / raio;
    return sentar(raio * Math.sin(a), ESTACAO.foco + raio * Math.cos(a), f * ESTACAO.alt, { yaw: a, tipo: "capsula" });
  })));

// `movel` é onde fica o objeto; x/z é onde a pessoa para na frente dele.
const movel = (x, z, giro, alcance = 1.9) => ({
  movel: [x, z], giro, x: x + Math.sin(giro) * 1.15, z: z + Math.cos(giro) * 1.15, alcance,
});
const ESQUERDA = Math.PI / 2, DIREITA = -Math.PI / 2, FUNDO = Math.PI;

export const TEMAS = {
  cinema: {
    nome: "Cinema clássico",
    frase: "Poltronas vermelhas, cortina e pipoca",
    medidas: CINEMA,
    limites: { x0: -8, x1: 8, z0: -11, z1: 11 },
    altura: 8.6,
    tela: { largura: 13, altura: 5.9, y: 4.75, z: -10.65 },
    piso: pisoEmDegraus(CINEMA),
    assentos: fileirasRetas(CINEMA),
    inicio: { x: 0, z: 8.8, espalhar: 1 },
    computador: { ...movel(7.45, 8.4, DIREITA), dica: "Vá até o computador, no canto direito do fundo da sala" },
    petisco: movel(-7.35, 8.6, ESQUERDA),
    brinquedo: { ...movel(-7.3, 5.9, ESQUERDA, 1.3), texto: "Tocar o gongo" },
  },
  imax: {
    nome: "Sala IMAX",
    frase: "Tela curva gigante, do chão ao teto",
    medidas: IMAX,
    limites: { x0: -14, x1: 14, z0: -19, z1: 15 },
    altura: 18,
    tela: { largura: 27, altura: 14.4, y: 8.3, z: -18.4, raio: 24 },
    piso: pisoEmDegraus(IMAX),
    assentos: fileirasRetas(IMAX),
    inicio: { x: 0, z: 11.5, espalhar: 1.2 },
    computador: { ...movel(13.4, 11.6, DIREITA), dica: "O computador fica no fundo da sala, à direita, sob o facho de luz" },
    petisco: movel(-13.3, 11.6, ESQUERDA),
    brinquedo: { ...movel(-3.4, 14.5, FUNDO, 1.5), texto: "Disparar o show de luzes" },
  },
  oled: {
    nome: "Sala OLED",
    frase: "Painel gigante, preto puro e luz de fundo",
    medidas: OLED,
    limites: { x0: -12, x1: 12, z0: -12, z1: 11 },
    altura: 11,
    tela: { largura: 17, altura: 9.6, y: 5.6, z: -11.6 },
    piso: pisoEmDegraus(OLED),
    assentos: fileirasRetas(OLED),
    inicio: { x: 0, z: 8.2, espalhar: 1.2 },
    computador: { ...movel(11.4, 8.6, DIREITA), dica: "O computador fica no fundo da sala, à direita" },
    petisco: movel(-11.35, 8.6, ESQUERDA),
    brinquedo: { ...movel(-11.3, 5.6, ESQUERDA, 1.3), texto: "Show de cores na luz de fundo" },
  },
  piscina: {
    nome: "Festa na piscina",
    frase: "Telão de LED, boias e luzes de festa",
    limites: { x0: -14.5, x1: 14.5, z0: -14, z1: 13 },
    altura: 40,
    tela: { largura: 19, altura: 10.7, y: 7.2, z: -14.6 },
    piso: pisoPiscina,
    nadavel: (x, z) => pisoPiscina(x, z) < -0.5,
    assentos: assentosPiscina,
    inicio: { x: 0, z: 10.6, espalhar: 1.5 },
    computador: { ...movel(12.4, 9.4, -2.356), dica: "Transmita da cabine do DJ, no canto direito" },
    petisco: movel(-12.4, 9.4, 2.356),
    brinquedo: { ...movel(-8.9, 6.3, 2.6, 1.5), texto: "Disparar o canhão de confete" },
  },
  drivein: {
    nome: "Drive-in",
    frase: "Carros conversíveis sob as estrelas",
    limites: { x0: -19, x1: 19, z0: -18, z1: 18 },
    altura: 60,
    tela: { largura: 25, altura: 11.4, y: 9, z: -21 },
    piso: pisoDriveIn,
    assentos: assentosDriveIn,
    inicio: { x: 0, z: 14.6, espalhar: 1.5 },
    computador: { ...movel(12.5, 15.4, -2.6), dica: "Transmita da cabine de projeção, no fundo à direita" },
    petisco: movel(-12.5, 15.4, 2.6),
    brinquedo: { noAssento: true, texto: "Buzinar" },
  },
  estacao: {
    nome: "Estação espacial",
    frase: "Janela panorâmica em órbita de um planeta",
    limites: { x0: -12, x1: 12, z0: -13, z1: 12 },
    altura: 11,
    tela: { largura: 21, altura: 9.6, y: 5.7, z: -13.6, raio: 40 },
    piso: pisoEstacao,
    assentos: assentosEstacao,
    inicio: { x: 0, z: 8.8, espalhar: 1.2 },
    computador: { ...movel(9.6, 9.4, -2.356), dica: "Transmita do painel de comando, no fundo à direita" },
    petisco: movel(-9.6, 9.4, 2.356),
    brinquedo: { ...movel(3.6, 11.4, FUNDO, 1.6), texto: "Desligar a gravidade" },
  },
};
export const TEMA_PADRAO = "cinema";
export const temaValido = (id) => typeof id === "string" && Object.hasOwn(TEMAS, id);

/** Ponto de chegada com um leve sorteio, para as pessoas não nascerem empilhadas. */
export function pontoInicial(tema) {
  const { x, z, espalhar } = tema.inicio;
  return [x + (Math.random() * 2 - 1) * espalhar, z + (Math.random() * 2 - 1) * espalhar * 0.5]
    .map((v) => Math.round(v * 100) / 100);
}

/** Balanço de quem está na água; `n` diferencia cada boia ou pessoa. */
export const balanco = (tempo, n = 0) => Math.sin(tempo * 1.3 + n * 1.7) * 0.05;
