// Lan house: quem criou a partida, o mapa e quem está jogando. O jogo roda no navegador de cada um
// e os pacotes vão direto entre os PCs. Métodos da classe Sala.
import * as L from "../public/js/lanhouse.js";

export const Lan = {
  publicarLan() {
    this.ctx.storage.put("lan", this.lan);
    this.transmitir({ t: "lan", lan: this.lan });
  },

  /** Levantar da cadeira, mudar de área ou sair da sala tira a pessoa da partida. */
  largarLan(id, quis = false) {
    if (L.sair(this.lan, id, quis)) this.publicarLan();
  },

  acaoLan(ws, dados, m) {
    if (dados.area !== "lan") return;
    if (m.acao === "sair") return this.largarLan(dados.id, true);
    if (!(dados.assento >= 0 && dados.assento < L.PCS)) return this.enviar(ws, { t: "aviso", texto: "Sente em um dos PCs primeiro." });
    if (m.acao === "criar") {
      if (this.lan.dono === dados.id) return;
      if (this.lan.dono) return this.enviar(ws, { t: "lanocupada", codigo: m.codigo });
      if (!L.criar(this.lan, dados.id, dados.assento, m.mapa, m.codigo)) return this.punir(ws);
    } else if (m.acao === "pronta") {
      if (!L.ficarPronta(this.lan, dados.id)) return;
    } else if (m.acao === "entrar") {
      if (!L.entrar(this.lan, dados.id, m.codigo)) return;
    } else return this.punir(ws);
    this.publicarLan();
  },
};
