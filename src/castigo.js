// Lanterninha: a sala de cinema vota, e quem atrapalha o filme fica um tempo de castigo.
// Métodos acrescentados à classe Sala.
import { DURACAO_CASTIGO, votosNecessarios } from "../public/js/comum.js";
import { pontoInicial } from "../public/js/temas.js";

const VALIDADE_DO_VOTO = 60_000;
/** O que não se faz de castigo (andar e levantar inclusive). */
export const PROIBIDO_DE_CASTIGO = new Set(["mover", "sentar", "levantar", "pipoca", "comer", "brinquedo", "pulo", "emote",
  "chat", "reacao", "area", "tema", "castigar"]);

export const Castigo = {
  votarCastigo(ws, dados, m) {
    const noCinema = () => this.presentes().filter(([, d]) => (d.area ?? "cinema") === "cinema");
    if ((dados.area ?? "cinema") !== "cinema") return;
    const gente = noCinema();
    const alvo = gente.find(([, d]) => d.id === m.alvo);
    if (!alvo || m.alvo === dados.id) return;
    const [socket, a] = alvo;
    if (a.castigo > Date.now()) return this.enviar(ws, { t: "aviso", texto: `${a.nome} já está de castigo.` });
    const agora = Date.now();
    this.votos ??= new Map();
    const votos = this.votos.get(a.id) ?? new Map();
    this.votos.set(a.id, votos);
    for (const [quem, em] of votos) if (agora - em > VALIDADE_DO_VOTO || !gente.some(([, d]) => d.id === quem)) votos.delete(quem);
    votos.set(dados.id, agora);
    const precisa = votosNecessarios(gente.length - 1);
    if (votos.size < precisa) return this.transmitir({ t: "voto", alvo: a.id, por: dados.id, tem: votos.size, precisa });
    this.votos.delete(a.id);
    this.castigar(socket, a, DURACAO_CASTIGO * 1000);
  },

  /** Senta a pessoa no canto do castigo. Sair e voltar da sala não livra. */
  castigar(ws, dados, duracao) {
    const inicio = pontoInicial(this.lugar(dados));
    Object.assign(dados, { castigo: Date.now() + duracao, assento: -1, emote: -1, comida: -1, pipoca: false, p: inicio });
    ws.serializeAttachment(dados);
    (this.castigados ??= new Map()).set(dados.nome.toLowerCase(), dados.castigo);
    this.transmitir({ t: "castigo", id: dados.id, p: dados.p, resta: duracao });
  },

  castigoPendente(nome) {
    return Math.max(0, (this.castigados?.get(nome.toLowerCase()) ?? 0) - Date.now());
  },
};
