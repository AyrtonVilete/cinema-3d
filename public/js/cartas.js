// Mau-Mau com baralho comum. As regras rodam só no servidor, para ninguém ver a mão alheia.
// Carta = valor + 13 * naipe (0..51).

export const NAIPES = ["♠", "♥", "♦", "♣"];
export const VALORES = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const MAX_JOGADORES = 4;
const MAO_INICIAL = 7;

export const naipeDe = (c) => Math.floor(c / 13);
export const valorDe = (c) => VALORES[c % 13];
export const nomeDaCarta = (c) => `${valorDe(c)}${NAIPES[naipeDe(c)]}`;

export const novaMesa = () => ({ jogadores: [], iniciada: false, monte: [], descarte: [], naipe: 0, vez: 0, sentido: 1, comprou: false, vencedor: null, aviso: "" });

function embaralhar(lista, sorte = Math.random) {
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(sorte() * (i + 1));
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
  return lista;
}

export function iniciar(mesa) {
  if (mesa.jogadores.length < 2) return false;
  const monte = embaralhar(Array.from({ length: 52 }, (_, i) => i));
  for (const j of mesa.jogadores) j.mao = monte.splice(0, MAO_INICIAL);
  // A primeira carta virada não pode ser especial.
  const i = monte.findIndex((c) => !["A", "7", "J", "Q"].includes(valorDe(c)));
  const [primeira] = monte.splice(i, 1);
  Object.assign(mesa, { iniciada: true, monte, descarte: [primeira], naipe: naipeDe(primeira), vez: 0, sentido: 1, comprou: false, vencedor: null, aviso: "" });
  return true;
}

export const podeJogar = (mesa, carta) => valorDe(carta) === "J" || naipeDe(carta) === mesa.naipe
  || valorDe(carta) === valorDe(mesa.descarte.at(-1));

function puxar(mesa, jogador, n) {
  for (let i = 0; i < n; i++) {
    if (!mesa.monte.length) {
      const topo = mesa.descarte.pop();
      mesa.monte = embaralhar(mesa.descarte);
      mesa.descarte = [topo];
    }
    if (mesa.monte.length) jogador.mao.push(mesa.monte.pop());
  }
}

const proximo = (mesa, pular = 1) => {
  const n = mesa.jogadores.length;
  return (((mesa.vez + mesa.sentido * pular) % n) + n) % n;
};
const passar = (mesa, pular) => {
  mesa.vez = proximo(mesa, pular);
  mesa.comprou = false;
};

/** `acao`: "jogar" (com índice e naipe), "comprar" ou "passar". Devolve se valeu. */
export function agir(mesa, id, acao, i, naipe) {
  const jogador = mesa.jogadores[mesa.vez];
  if (!mesa.iniciada || mesa.vencedor !== null || jogador?.id !== id) return false;
  if (acao === "comprar") {
    if (mesa.comprou) return false;
    puxar(mesa, jogador, 1);
    mesa.comprou = true;
    mesa.aviso = "";
    return true;
  }
  if (acao === "passar") {
    if (!mesa.comprou) return false;
    passar(mesa, 1);
    return true;
  }
  const carta = jogador.mao[i];
  if (acao !== "jogar" || carta === undefined || !podeJogar(mesa, carta)) return false;
  const valor = valorDe(carta);
  if (valor === "J" && !(Number.isInteger(naipe) && naipe >= 0 && naipe < 4)) return false;
  jogador.mao.splice(i, 1);
  mesa.descarte.push(carta);
  mesa.naipe = valor === "J" ? naipe : naipeDe(carta);
  mesa.aviso = "";
  if (!jogador.mao.length) {
    mesa.vencedor = id;
    mesa.iniciada = false;
    return true;
  }
  let pular = 1;
  if (valor === "A") {
    pular = 2;
    mesa.aviso = "Ás: o próximo perde a vez.";
  } else if (valor === "7") {
    puxar(mesa, mesa.jogadores[proximo(mesa)], 2);
    mesa.aviso = "Sete: o próximo compra 2.";
  } else if (valor === "Q") {
    mesa.sentido *= -1;
    if (mesa.jogadores.length === 2) pular = 2; // com dois, inverter é jogar de novo
    mesa.aviso = "Dama: a ordem inverteu.";
  } else if (valor === "J") mesa.aviso = `Valete: agora é ${NAIPES[mesa.naipe]}.`;
  passar(mesa, pular);
  return true;
}

export function sair(mesa, id) {
  const i = mesa.jogadores.findIndex((j) => j.id === id);
  if (i < 0) return false;
  const [j] = mesa.jogadores.splice(i, 1);
  if (mesa.iniciada) {
    mesa.monte.unshift(...j.mao);
    if (i < mesa.vez) mesa.vez--;
    mesa.vez = mesa.vez % (mesa.jogadores.length || 1);
    mesa.comprou = false;
    if (mesa.jogadores.length < 2) Object.assign(mesa, { iniciada: false, aviso: "A partida acabou: faltam jogadores." });
  }
  return true;
}

/** O que uma pessoa pode ver da mesa. */
export function visao(mesa, id) {
  const eu = mesa.jogadores.find((j) => j.id === id);
  return {
    jogadores: mesa.jogadores.map((j) => ({ id: j.id, cartas: j.mao.length })),
    iniciada: mesa.iniciada,
    topo: mesa.descarte.at(-1) ?? null,
    naipe: mesa.naipe,
    vez: mesa.iniciada ? mesa.jogadores[mesa.vez]?.id : null,
    comprou: mesa.comprou,
    vencedor: mesa.vencedor,
    aviso: mesa.aviso,
    mao: eu?.mao ?? [],
  };
}
