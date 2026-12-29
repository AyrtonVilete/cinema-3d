// Lado do navegador dos jogos: janelas da sinuca e das cartas, e o paintball.
import * as THREE from "three";
import { NAIPES, naipeDe, podeJogar, valorDe } from "./cartas.js";
import { criarDomino3d } from "./domino3d.js";
import { criarSinuca3d } from "./sinuca3d.js";
import { criarToto3d } from "./toto3d.js";

const $ = (id) => document.getElementById(id);
const botao = (texto, fazer, classe = "secundario") => {
  const b = Object.assign(document.createElement("button"), { type: "button", textContent: texto, className: classe });
  b.onclick = fazer;
  return b;
};

/** `ctx` dá acesso ao estado do jogo principal: eu, nomeDe, enviar, avisar, som, mundo. */
export function criarJogos(ctx) {
  let cartas = null, valete = -1;
  const nome = (id) => (id === ctx.eu.id ? "você" : ctx.nomeDe(id) ?? "alguém");

  const sinuca3d = criarSinuca3d(ctx);
  const domino3d = criarDomino3d(ctx);
  const toto3d = criarToto3d(ctx);

  // ---------- cartas ----------

  const carta = (c, extra = {}) => {
    const b = Object.assign(document.createElement("button"), { type: "button", className: `carta${naipeDe(c) === 1 || naipeDe(c) === 2 ? " vermelha" : ""}` }, extra);
    b.append(Object.assign(document.createElement("b"), { textContent: valorDe(c) }), NAIPES[naipeDe(c)]);
    return b;
  };

  function pintarCartas() {
    if (!cartas) return;
    const { jogadores, iniciada, topo, naipe, vez, comprou, vencedor, aviso, mao } = cartas;
    const sentado = jogadores.some((j) => j.id === ctx.eu.id);
    const minha = iniciada && vez === ctx.eu.id;
    $("cartas-placar").replaceChildren(...jogadores.map((j) => Object.assign(document.createElement("li"), {
      textContent: `${nome(j.id)}${iniciada ? `: ${j.cartas} ${j.cartas === 1 ? "carta" : "cartas"}` : ""}`,
      className: j.id === vez ? "vez" : "",
    })));
    $("cartas-vez").textContent = vencedor ? `${nome(vencedor) === "você" ? "Você venceu!" : `${nome(vencedor)} venceu!`}`
      : !iniciada ? `${aviso || "Sentem de 2 a 4 pessoas e comecem a partida."}`
        : `${aviso ? `${aviso} ` : ""}${minha ? "Sua vez." : `Vez de ${nome(vez)}.`} Naipe da mesa: ${NAIPES[naipe]}`;
    $("cartas-mesa").replaceChildren(...(iniciada || vencedor ? [carta(topo, { disabled: true })] : []));
    if (!minha) valete = -1;
    const mesa = { naipe, descarte: [topo] };
    $("cartas-mao").replaceChildren(...mao.map((c, i) => carta(c, {
      disabled: !minha || !podeJogar(mesa, c),
      onclick: () => {
        if (valorDe(c) !== "J") return ctx.enviar({ t: "cartas", acao: "jogar", i });
        valete = i;
        pintarCartas();
      },
    })));
    $("cartas-botoes").replaceChildren(
      ...(valete >= 0 ? NAIPES.map((s, n) => botao(`Pedir ${s}`, () => {
        ctx.enviar({ t: "cartas", acao: "jogar", i: valete, naipe: n });
        valete = -1;
      }, "principal")) : []),
      ...(minha && !comprou ? [botao("Comprar carta", () => ctx.enviar({ t: "cartas", acao: "comprar" }))] : []),
      ...(minha && comprou ? [botao("Passar a vez", () => ctx.enviar({ t: "cartas", acao: "passar" }))] : []),
      ...(!sentado && !iniciada && jogadores.length < 4 ? [botao("Sentar à mesa", () => ctx.enviar({ t: "cartas", acao: "sentar" }), "principal")] : []),
      ...(sentado && !iniciada && jogadores.length >= 2 ? [botao("Começar partida", () => ctx.enviar({ t: "cartas", acao: "iniciar" }), "principal")] : []),
      ...(sentado ? [botao("Sair da mesa", () => ctx.enviar({ t: "cartas", acao: "sair" }))] : []),
    );
  }

  return {
    sinuca3d,
    domino3d,
    toto3d,
    abrirCartas() {
      pintarCartas();
      $("d-cartas").showModal();
    },
    /** Estado completo, recebido ao entrar ou reconectar. */
    estado(jogos) {
      sinuca3d.estado(jogos.sinuca);
      cartas = jogos.cartas;
      domino3d.estado(jogos.domino);
      toto3d.estado(jogos.toto);
      pintarCartas();
    },
    sinuca: (m) => sinuca3d.mensagem(m),
    mira: (m) => sinuca3d.mira(m),
    cartas({ mesa }) {
      const eraMinha = cartas?.iniciada && cartas.vez === ctx.eu.id;
      cartas = mesa;
      if (!eraMinha && mesa.iniciada && mesa.vez === ctx.eu.id && !$("d-cartas").open && ctx.eu.area === "bar") ctx.avisar("É a sua vez nas cartas.");
      pintarCartas();
    },
    domino: (m) => domino3d.mensagem(m),
    toto: (m) => toto3d.mensagem(m),
    totobola: (m) => toto3d.bola(m),
    atualizar(dt) {
      sinuca3d.atualizar(dt);
      domino3d.atualizar(dt);
      toto3d.atualizar(dt);
    },
    repintar() {
      sinuca3d.pintar();
      domino3d.pintar();
      toto3d.pintar();
      pintarCartas();
    },
    get mesaDeDomino() { return domino3d.mesa; },
    get mesaDeSinuca() { return sinuca3d.jogo; },
    get mesaDeCartas() { return cartas; },
  };
}
