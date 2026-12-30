// Conexão WebSocket com a sala: mensagens JSON, sinal de vida e reconexão automática.
import { FECHOU } from "./comum.js";

/** Marca deste navegador (vale para todas as abas): entrar de novo derruba a entrada antiga. */
const NAVEGADOR = (() => {
  try {
    let id = localStorage.getItem("cine-pipoca-navegador");
    if (!id) localStorage.setItem("cine-pipoca-navegador", (id = crypto.randomUUID()));
    return id;
  } catch {
    return undefined; // sem armazenamento, cada aba conta como uma pessoa
  }
})();

const DEFINITIVOS = new Set([FECHOU.CHEIA, FECHOU.SUBSTITUIDA, FECHOU.ABUSO]);

export class Rede {
  /** @param {{sala:string, perfil:object, aoReceber:Function, aoCair:Function, aoEncerrar:Function}} op */
  constructor(op) {
    Object.assign(this, op);
    this.token = null;
    this.tentativa = 0;
    this.encerrada = false;
    addEventListener("online", () => this.tentarAgora());
    document.addEventListener("visibilitychange", () => !document.hidden && this.tentarAgora());
  }

  conectar() {
    if (this.encerrada) return;
    clearTimeout(this.espera);
    this.espera = null;
    const url = new URL("/api/ws", location.href);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.searchParams.set("sala", this.sala);
    const ws = (this.ws = new WebSocket(url));
    // Uma rede que "engole" pacotes deixaria a conexão pendurada por minutos.
    const prazo = setTimeout(() => this.perdeu(ws, 0), 12_000);

    ws.onopen = () => this.enviar({ t: "entrar", ...this.perfil, retomar: this.token ?? undefined, navegador: NAVEGADOR });
    ws.onmessage = ({ data }) => {
      if (ws !== this.ws) return;
      if (data === "pong") return void (this.aguardandoPong = false);
      const m = JSON.parse(data);
      if (m.t === "bemvindo") {
        clearTimeout(prazo);
        this.token = m.token;
        this.tentativa = 0;
        this.vigiar(ws);
      }
      if (m.t === "erro") this.ultimoErro = m.texto;
      this.aoReceber(m);
    };
    ws.onclose = (e) => {
      clearTimeout(prazo);
      this.perdeu(ws, e.code);
    };
  }

  vigiar(ws) {
    clearInterval(this.pulso);
    this.aguardandoPong = false;
    this.pulso = setInterval(() => {
      if (this.aguardandoPong) return this.perdeu(ws, 0);
      this.aguardandoPong = true;
      if (ws.readyState === WebSocket.OPEN) ws.send("ping");
    }, 20_000);
  }

  perdeu(ws, codigo) {
    if (ws !== this.ws) return;
    this.ws = null;
    clearInterval(this.pulso);
    ws.close();
    if (this.encerrada) return;
    if (DEFINITIVOS.has(codigo)) {
      this.encerrada = true;
      return this.aoEncerrar(codigo, this.ultimoErro);
    }
    const atraso = Math.min(15_000, 800 * 2 ** this.tentativa++) * (0.7 + Math.random() * 0.6);
    this.aoCair(this.tentativa);
    this.espera = setTimeout(() => this.conectar(), atraso);
  }

  tentarAgora() {
    if (this.espera && !this.encerrada) this.conectar();
  }

  enviar(m) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  }

  encerrar() {
    this.encerrada = true;
    clearTimeout(this.espera);
    clearInterval(this.pulso);
    this.ws?.close(1000);
  }
}
