// Área de emuladores: quem ligou cada console e quem segura cada controle. O jogo em si roda no
// navegador do dono; imagem, som e comandos vão direto entre as pessoas. Métodos da classe Sala.
import * as C from "../public/js/consoles.js";

export const Emulador = {
  publicarConsole(id) {
    this.ctx.storage.put("consoles", this.consoles);
    this.transmitir({ t: "console", id, console: this.consoles[id] });
  },

  /** Solta o que a pessoa tinha em qualquer sala de console. */
  largarConsoles(pessoa) {
    for (const [id, c] of Object.entries(this.consoles)) if (C.sair(c, pessoa)) this.publicarConsole(id);
  },

  acaoConsole(ws, dados, m) {
    const sala = C.consoleDaArea(dados.area);
    if (!sala) return;
    const c = this.consoles[sala.id];
    const nomeDe = (id) => this.presentes().find(([, d]) => d.id === id)?.[1].nome ?? "alguém";
    if (m.acao === "pegar") {
      if (!Number.isInteger(m.n) || m.n < 0 || m.n >= sala.controles) return this.punir(ws);
      if (c.controles[m.n] === dados.id) return;
      if (!C.pegar(c, dados.id, m.n)) return this.enviar(ws, { t: "aviso", texto: `O controle ${m.n + 1} está com ${nomeDe(c.controles[m.n])}.` });
      // Cada controle tem o seu pufe, se ninguém estiver nele.
      if (dados.assento !== m.n && !this.presentes(ws).some(([, d]) => d.area === dados.area && d.assento === m.n)) this.sentar(ws, dados, { n: m.n });
    } else if (m.acao === "largar") {
      const n = C.controleDe(c, dados.id);
      if (!C.largar(c, dados.id)) return;
      if (dados.assento === n) this.levantar(ws, dados);
    } else if (m.acao === "ligar") {
      const jogo = typeof m.jogo === "string" ? this.limparTexto(m.jogo, C.MAX_NOME_JOGO) : "";
      if (!C.ligar(c, dados.id, jogo || "Jogo sem nome")) return this.enviar(ws, { t: "consoleocupado", nome: nomeDe(c.dono) });
    } else if (m.acao === "pronto") {
      if (c.dono !== dados.id || c.pronto) return;
      c.pronto = true;
    } else if (m.acao === "desligar") {
      if (!C.desligar(c, dados.id)) return;
    } else return this.punir(ws);
    this.publicarConsole(sala.id);
  },
};
