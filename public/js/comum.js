// Constantes compartilhadas entre o servidor (Worker) e o cliente.

export const MAX_PESSOAS = 10;
export const MAX_NOME = 20;
export const MAX_CHAT = 300;
export const REACOES = ["😂", "❤️", "👏", "😱", "😭", "🔥", "👍", "💤"];
export const EMOTES = ["Passinho", "Pião", "Robô", "Festa", "Dormir", "Passinho do Jamal", "Batendo Coxa"];
/** O que a lanchonete serve. Só a pipoca (a primeira) dá para jogar nos outros. */
export const COMIDAS = [
  { nome: "Pipoca", icone: "🍿" }, { nome: "Cachorro-quente", icone: "🌭" }, { nome: "Nachos", icone: "🧀" },
  { nome: "Refrigerante", icone: "🥤" }, { nome: "Chocolate", icone: "🍫" }, { nome: "Algodão-doce", icone: "🍭" },
  { nome: "Pizza", icone: "🍕" },
];
export const DURACAO_CASTIGO = 60; // segundos
/** Quantos votos mandam alguém para o castigo, sendo `outros` as demais pessoas na sala. */
export const votosNecessarios = (outros) => Math.min(outros, Math.max(2, Math.ceil(outros / 2)));
export const DORMIR = EMOTES.indexOf("Dormir");
export const PERSONAGENS = ["Jaqueta", "Capuz", "Chiquinhas", "Cabelo longo", "Capa"];
export const ACESSORIOS = ["Nenhum", "Boné", "Orelhas", "Antenas", "Cartola", "Coroa"];
// ---------- visual do personagem ----------

/** Cores de roupa; as oito primeiras são as da tela de entrada. */
export const CORES_ROUPA = ["#e8b04a", "#e2574c", "#ef8fb0", "#9a6bd6", "#4f8de0", "#3fb8a5", "#79b752", "#d9d2c4",
  "#f4f1ec", "#2c2b33", "#2b3252", "#7a4a2b", "#b99a6b", "#7a1f2b", "#1f5c46", "#5a5f70"];
const CORES_CABELO = ["#231d26", "#4a2a1c", "#8a4b25", "#e9c268", "#f2e9d8", "#e2783c", "#c8323c", "#ef8fb0", "#9a6bd6", "#3f6fd1", "#35a88f", "#8f97a6"];
const PELES = ["#ffe0cc", "#fbd0b0", "#eeb892", "#d99a6c", "#b5774c", "#8a5434", "#5e3722"];
const OLHOS = ["#8a4b1f", "#4a2a20", "#2b6fb3", "#2f7a4a", "#6a3fa0", "#b3303c", "#c28a12", "#5b6675"];

/** Partes do visual. `id` é o nome da peça no modelo 3D (nulo = sem nada). */
export const PECAS = {
  // Personagens prontos, modelados inteiros; "Montar o meu" usa as peças de baixo.
  personagem: { nome: "Personagem", itens: [[null, "Montar o meu"], ["ruiva", "Ruiva"], ["maga", "Maga"], ["guerreiro", "Guerreiro"], ["urbano", "Urbano"]] },
  cabelo: { nome: "Cabelo", itens: [["curto", "Curto"], ["espetado", "Espetado"], ["chanel", "Chanel"], ["longo", "Longo"], ["chiquinhas", "Chiquinhas"], ["rabo", "Rabo de cavalo"], ["coque", "Coque"], ["topete", "Topete"], ["black", "Black power"], [null, "Careca"]], cor: "corCabelo" },
  cima: { nome: "Blusa", itens: [["jaqueta", "Jaqueta"], ["moletom", "Moletom"], ["camiseta", "Camiseta"], ["regata", "Regata"], ["gravata", "Camisa e gravata"], ["kimono", "Kimono"]], cor: "corCima" },
  baixo: { nome: "Parte de baixo", itens: [["jeans", "Calça jeans"], ["cargo", "Calça cargo"], ["short", "Short"], ["saia", "Saia de pregas"], ["longa", "Saia longa"]], cor: "corBaixo" },
  sapato: { nome: "Calçado", itens: [["tenis", "Tênis"], ["bota", "Bota"], ["social", "Sapato"], ["chinelo", "Chinelo"]], cor: "corSapato" },
  chapeu: { nome: "Cabeça", itens: [[null, "Nada"], ["bone", "Boné"], ["touca", "Touca"], ["cartola", "Cartola"], ["coroa", "Coroa"], ["gato", "Orelhas de gato"], ["coelho", "Orelhas de coelho"], ["antenas", "Antenas"]], cor: "corAcess" },
  rosto: { nome: "Rosto", itens: [[null, "Nada"], ["oculos", "Óculos"], ["escuros", "Óculos escuros"], ["mascara", "Máscara"], ["fones", "Fones"]], cor: "corAcess" },
  costas: { nome: "Costas e pescoço", itens: [[null, "Nada"], ["mochila", "Mochila"], ["asas", "Asas"], ["capa", "Capa"], ["cachecol", "Cachecol"]], cor: "corAcess" },
};
export const CORES_VISUAL = {
  pele: { nome: "Pele", cores: PELES }, olho: { nome: "Olhos", cores: OLHOS },
  corCabelo: { nome: "Cor do cabelo", cores: CORES_CABELO }, corCima: { nome: "Cor da blusa", cores: CORES_ROUPA },
  corBaixo: { nome: "Cor de baixo", cores: CORES_ROUPA }, corSapato: { nome: "Cor do calçado", cores: CORES_ROUPA },
  corAcess: { nome: "Cor do acessório", cores: CORES_ROUPA },
};
const LIMITES = [...Object.entries(PECAS).map(([k, p]) => [k, p.itens.length]), ...Object.entries(CORES_VISUAL).map(([k, c]) => [k, c.cores.length])];

/** Só números dentro das listas; nulo se não vier um visual. */
export function limparVisual(v) {
  if (!v || typeof v !== "object") return null;
  return Object.fromEntries(LIMITES.map(([k, n]) => [k, Number.isInteger(v[k]) && v[k] >= 0 && v[k] < n ? v[k] : 0]));
}

const indice = (parte, id) => Math.max(0, PECAS[parte].itens.findIndex((i) => i[0] === id));
// Conjunto pronto de cada personagem da tela de entrada: peças, cabelo, olhos, pele, baixo e calçado.
const PRONTOS = [
  ["espetado", "jaqueta", "cargo", "tenis", null, 0, 0, 1, 12, 9],
  ["curto", "moletom", "jeans", "tenis", null, 1, 3, 2, 10, 8],
  ["chiquinhas", "gravata", "saia", "social", null, 5, 3, 0, 9, 9],
  ["longo", "jaqueta", "jeans", "bota", null, 6, 4, 1, 10, 11],
  ["chanel", "camiseta", "saia", "bota", "capa", 3, 2, 0, 13, 9],
];
const CHAPEU_ANTIGO = [null, "bone", "coelho", "antenas", "cartola", "coroa"];

/** Visual de quem ainda não passou no ateliê. */
export function visualPronto(estilo, cor, acess = 0) {
  const [cabelo, cima, baixo, sapato, costas, corCabelo, olho, pele, corBaixo, corSapato] = PRONTOS[estilo] ?? PRONTOS[0];
  const corCima = Math.max(0, CORES_ROUPA.indexOf(cor));
  return {
    personagem: 0, cabelo: indice("cabelo", cabelo), cima: indice("cima", cima), baixo: indice("baixo", baixo), sapato: indice("sapato", sapato),
    chapeu: indice("chapeu", CHAPEU_ANTIGO[acess] ?? null), rosto: 0, costas: indice("costas", costas),
    pele, olho, corCabelo, corCima, corBaixo, corSapato, corAcess: costas === "capa" ? 13 : 1,
  };
}

export const REGEX_SALA = /^[a-z0-9-]{4,40}$/;

// Códigos de fechamento do WebSocket.
export const FECHOU = { CHEIA: 4001, SUBSTITUIDA: 4002, INATIVA: 4003, ABUSO: 4008 };

export function normalizarSala(texto) {
  return String(texto ?? "").trim().toLowerCase().replace(/[\s_]+/g, "-");
}

export const DURACAO_PULO = 0.6; // segundos

/** Altura do pulo, t segundos depois de sair do chão. */
export function alturaPulo(t) {
  const f = t / DURACAO_PULO;
  return f > 0 && f < 1 ? 2.2 * f * (1 - f) : 0;
}
