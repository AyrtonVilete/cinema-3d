// Constantes compartilhadas entre o servidor (Worker) e o cliente.

export const MAX_PESSOAS = 10;
export const MAX_NOME = 20;
export const MAX_CHAT = 300;
export const REACOES = ["😂", "❤️", "👏", "😱", "😭", "🔥", "👍", "💤"];
export const EMOTES = ["Passinho", "Pião", "Robô", "Festa", "Dormir", "Passinho do Jamal"];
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
