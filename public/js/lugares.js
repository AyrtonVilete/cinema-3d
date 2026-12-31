// Áreas fora da sala de cinema: saguão, bar e arena. Mesmo formato dos temas, usado
// pelo servidor (validação) e pelo cliente (cena). Medidas em metros.
import { LISTA } from "./consoles.js";
import { CADEIRA, LUGARES_PC } from "./lanhouse.js";
import { TEMAS } from "./temas.js";

export const AREAS_IDS = ["saguao", "cinema", "bar", "arena", "kart", "quadra", "diversao", "lan", "locadora", ...LISTA.map((c) => c.area)];
export const ALVO = { x: 9.93, y: 1.7, z: -3.6 };
export const BOLICHE = { x: -4.5, z: 3 };
export const CESTA = { x: 4.5, z: 0.5, distancia: 5, altura: 2.7, abertura: 1.1 };
/** Salas de console: ele fica sob o telão e cada controle, em uma mesinha com o seu pufe. */
export const CONSOLE = { x: 0, z: -4.4, altura: 0.5 };
export const TELAO = { x: 0, y: 2.75, z: -7.86, largura: 5.2, altura: 3.9 };
export const mesinhasDe = (n) => Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * 2.2, z: -1.5, altura: 0.45 }));
/** Locadora: a ilha com todos os jogos, o balcão, o computador dele e o atendente. */
export const LOCADORA = { ilha: { x: 0, z: -0.7 }, balcao: { x: 4.9, z: 3.3 }, computador: 2.55, atendente: { x: 5.8, z: 3.75 } };
/** Uma estante por console e a do PC. `l`: largura; `ry`: para onde a frente olha. */
export const ESTANTES = [
  ["Super Nintendo", -6.29, 0, 3.1, Math.PI / 2], ["Mega Drive", -6.29, -3.35, 3.1, Math.PI / 2],
  ["PlayStation", -4.15, -5.29, 3.9, 0], ["PC", 0, -5.29, 3.9, 0], ["Nintendo 64", 4.15, -5.29, 3.9, 0],
  ["Sega Saturn", 6.29, -3.35, 3.1, -Math.PI / 2], ["Neo Geo", 6.29, 0, 3.1, -Math.PI / 2],
].map(([plataforma, x, z, l, ry]) => ({ plataforma, x, z, l, ry, console: LISTA.find((c) => c.imita === plataforma) ?? null }));
export const PALCO_KART = { x: 0, z: -1.5 };
/** O que há atrás da porta ESPORTES. Assim como "emuladores", "esportes" é um menu, não um lugar. */
export const ESPORTES = [
  { area: "kart", nome: "Kart", cor: "#4dc3ff", resumo: "Corridas em 10 pistas, com itens" },
  { area: "arena", nome: "Paintball", cor: "#7dffb4", resumo: "Dois times em seis mapas" },
  { area: "quadra", nome: "Quadra", cor: "#ff9a5c", resumo: "Futebol, queimada e pega-pega" },
  { area: "diversao", nome: "Boliche", cor: "#b58cff", resumo: "Boliche e basquete" },
];
export const areaValida = (a) => AREAS_IDS.includes(a);

const plano = () => 0;
const sentar = (x, z, yaw, tipo, saida) => ({ x, z, y: 0, yaw, olho: 1.28, tipo, saida: saida ?? [x + Math.sin(yaw) * 0.8, z + Math.cos(yaw) * 0.8] });
const porta = (x, z, destino, texto, alcance = 2) => ({ x, z, destino, texto, alcance });

// ---------- bar ----------
export const SINUCA_3D = { x: -4.2, z: 0.6, largura: 3.6, fundo: 1.8 };
export const MESA_CARTAS = { x: 4.4, z: 0.8 };
const banquetas = [-4.5, -2.7, -0.9, 0.9, 2.7, 4.5].map((x) => sentar(x, -4.9, 0, "banqueta", [x, -4]));
const cadeiras = [0, 1, 2, 3].map((i) => {
  const a = (i * Math.PI) / 2;
  const [x, z] = [MESA_CARTAS.x + Math.sin(a) * 1.3, MESA_CARTAS.z + Math.cos(a) * 1.3];
  return sentar(x, z, a, "cadeira", [MESA_CARTAS.x + Math.sin(a) * 2.1, MESA_CARTAS.z + Math.cos(a) * 2.1]);
});

export const MESA_DOMINO = { x: -5, z: 4.6, raio: 0.95, altura: 0.81 };
/** Uma cadeira por lugar (0 = de frente para a porta, no sentido das demais). */
const cadeirasDomino = [0, 1, 2, 3].map((i) => {
  const a = (i * Math.PI) / 2;
  const ponto = (r) => [MESA_DOMINO.x + Math.sin(a) * r, MESA_DOMINO.z + Math.cos(a) * r];
  return { ...sentar(...ponto(1.3), a, "cadeira", ponto(2.05)), jogo: "domino" };
});
/** Índice da primeira cadeira do dominó na lista de assentos do bar. */
export const CADEIRAS_DOMINO = banquetas.length + cadeiras.length;

export const MESA_TOTO = { x: 5.2, z: 5, altura: 0.86 };

// ---------- arena de paintball ----------
export const CAMPO = { x0: -30, x1: 30, z0: -22, z1: 18 };
export const TIMES = [
  { nome: "Azul", cor: "#3d8bff" },
  { nome: "Vermelho", cor: "#ff4a4a" },
];
// Barricadas: [x, z, largura, fundo, altura, tipo]. Espelhadas para os dois lados, para ser justo.
const espelhar = (meio, lado) => [...meio, ...[-1, 1].flatMap((l) => lado.map(([x, ...r]) => [l * x, ...r]))];

// Lista do meio (x = 0) e lista de um lado, copiada para o outro. Barricadas de 1,1 a 1,3 m
// escondem quem está agachado e deixam atirar de pé.
export const MAPAS = [
  {
    nome: "Trincheiras", chao: "#8a6f4a", grama: "#3f6b39", ceu: ["#16244a", "#7a4a7c", "#ffb074"],
    barricadas: espelhar([[0, -2, 1.2, 6, 2, "parede"], [0, 8, 3.4, 1.2, 1.15, "sacos"], [0, -12, 3.4, 1.2, 1.15, "sacos"], [0, -18.5, 6, 1, 2, "parede"], [0, 14.5, 6, 1, 1.15, "sacos"]], [
      [5, -7, 2.2, 2.2, 1.7, "caixa"], [5.5, 4.5, 3.6, 0.8, 1.15, "sacos"], [10, -2, 0.8, 4, 2, "parede"], [9, 8, 1.3, 1.3, 1.2, "tambor"],
      [11.5, -10.5, 2, 2, 1.7, "caixa"], [14.5, 3, 1.2, 1.2, 1.2, "tambor"], [15, -16, 4, 1.2, 1.15, "sacos"], [16, 12, 4, 1.2, 1.15, "sacos"],
      [18, -6, 0.8, 5, 2, "parede"], [19, 7, 2.2, 2.2, 1.7, "caixa"], [22.5, -1, 1.2, 4, 1.15, "sacos"], [23, -13, 2, 2, 1.2, "pneus"], [23, 11, 2, 2, 1.2, "pneus"],
      [8, -17, 1.6, 1.6, 1.2, "pneus"], [8, 15, 1.6, 1.6, 1.2, "pneus"]]),
  },
  {
    nome: "Labirinto", chao: "#5b6068", grama: "#2c3138", ceu: ["#05070f", "#161a3a", "#3a2a5c"],
    barricadas: espelhar([[0, -14, 0.8, 9, 2.3, "parede"], [0, -2, 8, 0.8, 2.3, "parede"], [0, 9, 0.8, 8, 2.3, "parede"]], [
      [5, -8, 0.8, 8, 2.3, "parede"], [5, 7, 0.8, 5, 2.3, "parede"], [10, -15, 6, 0.8, 2.3, "parede"], [9.5, -2, 5, 0.8, 2.3, "parede"],
      [10, 13, 6, 0.8, 2.3, "parede"], [13, -9, 0.8, 6, 2.3, "parede"], [13.5, 5, 0.8, 7, 2.3, "parede"], [18, -14, 0.8, 7, 2.3, "parede"],
      [17.5, -3, 6, 0.8, 2.3, "parede"], [19, 9, 5, 0.8, 2.3, "parede"], [23, -8, 0.8, 6, 2.3, "parede"], [23, 4, 0.8, 5, 2.3, "parede"],
      [23.5, 14, 3, 0.8, 1.15, "parede"]]),
  },
  {
    nome: "Vila do faroeste", chao: "#c59a62", grama: "#a67c4a", ceu: ["#3b6fb5", "#9cc3e8", "#f4d9a6"],
    barricadas: espelhar([[0, -2, 3.6, 3.6, 2.8, "casa"], [0, -14, 2, 2, 1.2, "tambor"], [0, 9, 4, 1, 1.15, "sacos"]], [
      [7, -10, 5, 3.6, 2.8, "casa"], [7, 6, 5, 3.6, 2.8, "casa"], [6, -2, 1.2, 1.2, 1.2, "tambor"], [11.5, -3, 1.4, 4, 1.2, "feno"],
      [13, 12, 3, 1.4, 1.2, "feno"], [14, -17, 3, 1.4, 1.2, "feno"], [17, -9, 5, 4, 2.8, "casa"], [17, 6, 5, 4, 2.8, "casa"],
      [16, -1, 1.3, 1.3, 1.2, "tambor"], [22, -15, 2, 2, 1.7, "caixa"], [22.5, -2, 1.4, 4, 1.2, "feno"], [22, 13, 2, 2, 1.7, "caixa"]]),
  },
  {
    nome: "Bosque nevado", chao: "#dfe8f2", grama: "#b9c9da", ceu: ["#4a6488", "#93abc6", "#e8eef6"],
    barricadas: espelhar([[0, -16, 1, 1, 3.6, "arvore"], [0, -8, 1, 1, 3.6, "arvore"], [0, 0, 3, 3, 1.2, "neve"], [0, 9, 1, 1, 3.6, "arvore"]], [
      [3.5, -12, 1, 1, 3.6, "arvore"], [4, -4, 2.6, 1.2, 1.15, "neve"], [3.5, 5, 1, 1, 3.6, "arvore"], [6, 14, 2.6, 1.2, 1.15, "neve"], [7, -8.5, 1, 1, 3.6, "arvore"],
      [7.5, 0.5, 1, 1, 3.6, "arvore"], [8, 9, 2.6, 1.2, 1.15, "neve"], [9, -18, 1, 1, 3.6, "arvore"], [10.5, -3, 2.8, 1.2, 1.15, "neve"], [11, 5, 1, 1, 3.6, "arvore"],
      [12, -11, 1, 1, 3.6, "arvore"], [13, 15, 1, 1, 3.6, "arvore"], [14, 0, 1, 1, 3.6, "arvore"], [15.5, -16, 2.8, 1.2, 1.15, "neve"], [16, 9, 2.8, 1.2, 1.15, "neve"],
      [17, -6, 1, 1, 3.6, "arvore"], [19, 3, 2.8, 1.2, 1.15, "neve"], [20, -12, 1, 1, 3.6, "arvore"], [21, 12, 1, 1, 3.6, "arvore"], [23, -3, 1, 1, 3.6, "arvore"], [23, 7, 1.2, 2.6, 1.15, "neve"]]),
  },
  {
    nome: "Porto", chao: "#70757c", grama: "#1f4a63", ceu: ["#1d3a63", "#c96f55", "#ffd28a"],
    barricadas: espelhar([[0, -13, 2.6, 7, 2.6, "conteiner"], [0, 0, 6, 2.6, 2.6, "conteiner"], [0, 11, 2.6, 6, 2.6, "conteiner"]], [
      [7, -6, 2.6, 6, 2.6, "conteiner"], [8, 6, 6, 2.6, 2.6, "conteiner"], [7, -17, 1.6, 1.6, 1.2, "caixa"], [6, 15, 1.6, 1.6, 1.2, "caixa"],
      [13, 0, 1.3, 1.3, 1.2, "tambor"], [14, -14, 6, 2.6, 2.6, "conteiner"], [15, 13, 6, 2.6, 2.6, "conteiner"], [18, -3, 2.6, 6, 2.6, "conteiner"],
      [12, -3, 1.6, 1.6, 1.2, "caixa"], [20, 7, 1.6, 1.6, 1.2, "caixa"], [22, -10, 1.3, 1.3, 1.2, "tambor"], [23, 1, 2, 2, 1.2, "caixa"], [23, 14, 1.3, 1.3, 1.2, "tambor"]]),
  },
  {
    nome: "Fazenda", chao: "#9a7b45", grama: "#5c8a35", ceu: ["#4a90d9", "#a9d4f5", "#eef7ff"],
    barricadas: espelhar([[0, -10, 7, 5, 3, "casa"], [0, 3, 2.4, 2.4, 1.2, "feno"], [0, 14, 5, 1.4, 1.2, "feno"]], [
      [5, -2, 3, 1.4, 1.2, "feno"], [6, 9, 1.4, 3, 1.2, "feno"], [8, -18, 3, 1.4, 1.2, "feno"], [9, -7, 1, 1, 3.6, "arvore"],
      [10, 3, 1.6, 1.6, 1.2, "pneus"], [12, 13, 1, 1, 3.6, "arvore"], [12.5, -13, 1.4, 4, 1.2, "feno"], [13, -1, 4, 1.4, 1.2, "feno"],
      [16, 8, 4, 3, 2.8, "casa"], [17, -8, 1, 1, 3.6, "arvore"], [18, 1, 1.6, 1.6, 1.2, "pneus"], [19, -16, 3, 1.4, 1.2, "feno"],
      [21, -3, 1.4, 4, 1.2, "feno"], [21, 14, 3, 1.4, 1.2, "feno"], [23, -11, 1, 1, 3.6, "arvore"], [23, 6, 1.6, 1.6, 1.2, "pneus"]]),
  },
];
export const mapaValido = (m) => Number.isInteger(m) && !!MAPAS[m];
export const saidaDoTime = (time, n) => [(time ? 1 : -1) * 28.2, -10 + (n % 5) * 4];
export const bancoDoTime = (time, n) => [(time ? 1 : -1) * (3 + (n % 5) * 1.5), 20.4];

/** Uma sala por console, todas com a mesma planta. */
const salaDeConsole = (c) => ({
  nome: c.nome,
  limites: { x0: -8.5, x1: 8.5, z0: -8, z1: 7.5 },
  altura: 6.6,
  piso: plano,
  // Os primeiros assentos são os dos controles, na mesma ordem.
  assentos: [
    ...mesinhasDe(c.controles).map(({ x, z }) => ({ ...sentar(x, z + 1.15, 0, "pufe", [x, z + 2.1]), olho: 1.15, controle: true })),
    ...[-2.1, -0.7, 0.7, 2.1].map((x) => sentar(x, 3.6, 0, "sofa", [x, 2.7])),
  ],
  inicio: { x: 0, z: 5.6, espalhar: 1.2 },
  portas: [porta(0, 6.9, "emuladores", "Trocar de sala ou sair", 1.4)],
  mesas: [
    { jogo: "console", x: CONSOLE.x, z: CONSOLE.z, alcance: 1.9, texto: `Usar o ${c.nome}` },
    ...mesinhasDe(c.controles).map(({ x, z }, n) => ({ jogo: "controle", n, x, z: z + 0.7, alcance: 1.1, texto: `Pegar o controle ${n + 1}` })),
  ],
});

export const AREAS = {
  saguao: {
    nome: "Saguão",
    limites: { x0: -11, x1: 11, z0: -9, z1: 10 },
    altura: 7,
    piso: plano,
    assentos: [-7, 7].flatMap((x) => [-0.55, 0.55].map((d) => sentar(x + d, 7.6, 0, "sofa", [x + d, 6.6]))),
    inicio: { x: 0, z: 5.5, espalhar: 1.6 },
    petisco: { x: 5.6, z: -4.5, alcance: 1.9 }, // na frente da barraca
    portas: [
      porta(0, -8.2, "cinema", "Entrar no cinema", 2.4),
      porta(-10.2, -1, "bar", "Entrar no bar", 2.4),
      porta(10.2, -1, "esportes", "Escolher um esporte", 2.4),
      porta(-10.2, -5.6, "emuladores", "Escolher uma sala de emuladores", 2.2),
      porta(10.2, -5.6, "lan", "Entrar na lan house", 2.2),
      porta(0, 9.2, "locadora", "Entrar na locadora", 2),
    ],
  },
  bar: {
    nome: "Bar",
    limites: { x0: -10, x1: 10, z0: -7, z1: 8 },
    altura: 5.5,
    piso: plano,
    assentos: [...banquetas, ...cadeiras, ...cadeirasDomino],
    inicio: { x: 0, z: 5.4, espalhar: 1.2 },
    portas: [porta(0, 7.4, "saguao", "Voltar ao saguão", 1.6)],
    mesas: [
      { jogo: "sinuca", x: SINUCA_3D.x, z: SINUCA_3D.z, alcance: 2.9, texto: "Jogar sinuca" },
      { jogo: "cartas", x: MESA_CARTAS.x, z: MESA_CARTAS.z, alcance: 2.6, texto: "Jogar cartas" },
      { jogo: "domino", x: MESA_DOMINO.x, z: MESA_DOMINO.z, alcance: 2.3, texto: "Jogar dominó" },
      { jogo: "toto", x: MESA_TOTO.x, z: MESA_TOTO.z, alcance: 1.9, texto: "Jogar totó" },
      { jogo: "dardos", x: ALVO.x - 2.2, z: ALVO.z, alcance: 1.7, texto: "Jogar dardos" },
    ],
  },
  kart: {
    nome: "Garagem do kart",
    limites: { x0: -10, x1: 10, z0: -7, z1: 8 },
    altura: 5.6,
    piso: plano,
    assentos: [],
    inicio: { x: 0, z: 5.6, espalhar: 1.4 },
    portas: [porta(0, 7.4, "esportes", "Trocar de esporte ou sair", 1.6)],
    mesas: [{ jogo: "garagem", x: PALCO_KART.x, z: PALCO_KART.z, alcance: 3.4, texto: "Personalizar o kart" }],
  },
  lan: {
    nome: "Lan house",
    limites: { x0: -6.5, x1: 6.5, z0: -5.5, z1: 5.5 },
    altura: 3.7,
    piso: plano,
    // O assento n é o PC n.
    assentos: LUGARES_PC.map(({ x, z }) => ({ ...sentar(x, z + CADEIRA, 0, "cadeira", [x + 0.75, z + CADEIRA + 0.35]), pc: true })),
    inicio: { x: 0, z: 3.6, espalhar: 1 },
    portas: [porta(0, 4.9, "saguao", "Voltar ao saguão", 1.4)],
  },
  locadora: {
    nome: "Locadora",
    limites: { x0: -6.5, x1: 6.5, z0: -5.5, z1: 5.5 },
    altura: 3.7,
    piso: plano,
    assentos: [],
    inicio: { x: 0, z: 3.4, espalhar: 0.9 },
    portas: [porta(0, 4.9, "saguao", "Voltar ao saguão", 1.4)],
    mesas: [
      { jogo: "acervo", x: LOCADORA.balcao.x - 0.7, z: LOCADORA.computador, alcance: 1.2, texto: "Usar o computador da locadora" },
      ...ESTANTES.map(({ plataforma: n, x, z, ry }) => ({ jogo: "estante", n, x: x + Math.sin(ry) * 0.6, z: z + Math.cos(ry) * 0.6, alcance: 2, texto: `Ver os jogos de ${n}` })),
      { jogo: "estante", n: "", ...LOCADORA.ilha, alcance: 2, texto: "Ver todos os jogos" },
    ],
  },
  diversao: {
    nome: "Boliche e basquete",
    limites: { x0: -9, x1: 9, z0: -11, z1: 8 },
    altura: 5.6,
    piso: plano,
    assentos: [],
    inicio: { x: 0, z: 5.6, espalhar: 1.2 },
    portas: [porta(0, 7.4, "esportes", "Trocar de esporte ou sair", 1.6)],
    mesas: [
      { jogo: "boliche", x: BOLICHE.x, z: BOLICHE.z + 0.8, alcance: 2.2, texto: "Jogar boliche" },
      { jogo: "basquete", x: CESTA.x, z: CESTA.z + 0.8, alcance: 2.2, texto: "Jogar basquete" },
    ],
  },
  ...Object.fromEntries(LISTA.map((c) => [c.area, salaDeConsole(c)])),
  quadra: {
    nome: "Quadra",
    limites: { x0: -15.4, x1: 15.4, z0: -10, z1: 12 },
    altura: 40,
    piso: plano,
    assentos: [],
    inicio: { x: 0, z: 10, espalhar: 2 },
    portas: [porta(0, 11.4, "esportes", "Trocar de esporte ou sair", 1.6)],
  },
  arena: {
    nome: "Arena de paintball",
    limites: { x0: -30, x1: 30, z0: -22, z1: 22 },
    altura: 40,
    piso: plano,
    assentos: [],
    inicio: { x: 0, z: 20.4, espalhar: 2 },
    portas: [porta(-28.5, 20.4, "esportes", "Trocar de esporte ou sair", 1.8)],
  },
};

/** Dados do lugar onde alguém está; no cinema, vale o tema da sala. */
export const lugarDe = (area, tema) => (area === "cinema" ? TEMAS[tema] : AREAS[area]);
export const LUGARES = { ...TEMAS, ...AREAS };
