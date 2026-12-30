// Sinuca, cartas e paintball. Métodos acrescentados à classe Sala; o servidor é quem
// decide o que vale.
import { ARMAS, armaValida } from "../public/js/armas.js";
import * as Cartas from "../public/js/cartas.js";
import { novosConsoles } from "../public/js/consoles.js";
import { novaLan } from "../public/js/lanhouse.js";
import * as Domino from "../public/js/domino.js";
import * as Kart from "../public/js/kart.js";
import * as Sinuca from "../public/js/sinuca.js";
import * as Toto from "../public/js/toto.js";
import { CADEIRAS_DOMINO, areaValida, bancoDoTime, mapaValido, lugarDe, saidaDoTime } from "../public/js/lugares.js";
import { pontoInicial } from "../public/js/temas.js";
import { quadraNova } from "./minijogos.js";

const INTERVALO_PARTIDA = 4000;

export const Jogos = {
  // ---------- áreas ----------

  lugar(d) {
    return lugarDe(d.area ?? "cinema", this.tema ?? "cinema");
  },

  trocarArea(ws, dados, m) {
    if (!areaValida(m.a)) return this.punir(ws);
    if (m.a === (dados.area ?? "cinema")) return;
    this.largarLan(dados.id, true);
    this.largarJogos(dados.id);
    Object.assign(dados, { area: m.a, assento: -1, emote: -1, time: null, fora: false, correndo: false });
    dados.p = pontoInicial(this.lugar(dados));
    dados.r = [0, 0];
    ws.serializeAttachment(dados);
    this.transmitir({ t: "area", id: dados.id, area: dados.area, p: dados.p });
    this.conferirPartida();
    this.transmitir({ t: "largou", id: dados.id });
    this.conferirCorrida();
    this.conferirQuadra();
  },

  /** Solta o lugar nas mesas de quem saiu do bar ou da sala. */
  largarJogos(id) {
    if (!id) return;
    const i = this.sinuca.jogadores.indexOf(id);
    if (i >= 0) {
      this.sinuca.jogadores.splice(i, 1);
      this.sinuca.vez = 0;
      this.publicarSinuca();
    }
    if (Cartas.sair(this.cartas, id)) this.publicarCartas();
    if (Domino.sair(this.domino, id)) this.publicarDomino();
    if (Toto.sair(this.toto, id)) this.publicarToto("lugares");
    this.largarConsoles(id);
    this.largarLan(id);
  },

  jogosPara(id) {
    return { sinuca: this.sinuca, cartas: Cartas.visao(this.cartas, id), domino: Domino.visao(this.domino, id), toto: this.toto, consoles: this.consoles, lan: this.lan, partida: this.partida, mapa: this.mapa, pista: this.pista, clima: this.clima, quadra: this.quadraPara(), placares: this.placares };
  },

  noBar(dados) {
    return dados.area === "bar";
  },

  // ---------- sinuca ----------

  publicarSinuca(tacada) {
    this.ctx.storage.put("sinuca", this.sinuca);
    this.transmitir({ t: "sinuca", jogo: this.sinuca, tacada });
  },

  acaoSinuca(ws, dados, m) {
    const jogo = this.sinuca;
    if (!this.noBar(dados)) return;
    const i = jogo.jogadores.indexOf(dados.id);
    if (m.acao === "sentar") {
      if (i >= 0) return;
      if (jogo.jogadores.length >= 2) return this.enviar(ws, { t: "aviso", texto: "A mesa de sinuca já tem dois jogadores." });
      jogo.jogadores.push(dados.id);
      return this.publicarSinuca();
    }
    if (i < 0) return;
    if (m.acao === "sair") {
      jogo.jogadores.splice(i, 1);
      jogo.vez = 0;
      return this.publicarSinuca();
    }
    if (m.acao === "novo") {
      this.sinuca = { ...Sinuca.novaPartida(), jogadores: jogo.jogadores };
      return this.publicarSinuca();
    }
    if (m.acao !== "tacada" || jogo.vencedor !== null || jogo.jogadores[jogo.vez] !== dados.id) return;
    const { dx, dy, forca } = m;
    const n = Math.hypot(dx, dy);
    if (![dx, dy, forca, n].every(Number.isFinite) || n < 1e-6 || !(forca > 0 && forca <= 1)) return this.punir(ws);
    // Enquanto as bolas rolam na tela dos outros, ninguém joga.
    if (Date.now() - this.ultimaTacada < 1200) return;
    this.ultimaTacada = Date.now();
    this.publicarSinuca(Sinuca.jogar(jogo, dx / n, dy / n, forca));
  },

  /** Só de quem está na vez; serve para os outros verem o taco se mexer. */
  mira(ws, dados, m) {
    if (!this.noBar(dados) || this.sinuca.jogadores[this.sinuca.vez] !== dados.id) return;
    const { dx, dy, forca } = m;
    if (![dx, dy, forca].every(Number.isFinite)) return this.punir(ws);
    this.transmitir({ t: "mira", dx, dy, forca: Math.min(1, Math.max(0, forca)) }, ws);
  },

  // ---------- bar ----------

  /** O efeito dos drinks passa depois de um tempo sem beber. */
  pedirDrink(ws, dados) {
    if (dados.area !== "bar") return;
    const agora = Date.now();
    if (agora - (dados.drinkEm ?? 0) < 4000) return;
    dados.drinks = agora - (dados.drinkEm ?? 0) > 120_000 ? 1 : (dados.drinks ?? 0) + 1;
    dados.drinkEm = agora;
    ws.serializeAttachment(dados);
    this.transmitir({ t: "drink", id: dados.id, n: dados.drinks });
  },

  // ---------- kart ----------

  mudarCarro(ws, dados, m) {
    dados.carro = Kart.limparCarro(m.c);
    ws.serializeAttachment(dados);
    this.transmitir({ t: "carro", id: dados.id, c: dados.carro }, ws);
  },

  trocarPista(ws, dados, m) {
    if (dados.area !== "kart" || this.corrida || !Kart.pistaValida(m.n)) return;
    this.pista = m.n;
    this.ctx.storage.put("pista", m.n);
    this.transmitir({ t: "pista", n: m.n, por: dados.id });
  },

  trocarClima(ws, dados, m) {
    if (dados.area !== "kart" || this.corrida || (m.n !== 0 && m.n !== 1)) return;
    this.clima = m.n;
    this.ctx.storage.put("clima", m.n);
    this.transmitir({ t: "clima", n: m.n, por: dados.id });
  },

  salvarCorrida(corrida) {
    this.corrida = corrida;
    this.ctx.storage.put("corrida", corrida);
  },

  pedirCorrida(ws, dados, m) {
    if (dados.area !== "kart") return;
    if (m.acao === "sair") {
      if (!dados.correndo) return;
      dados.correndo = false;
      ws.serializeAttachment(dados);
      this.enviar(ws, { t: "fimcorrida", ordem: this.corrida?.chegada ?? [] });
      this.transmitir({ t: "largou", id: dados.id }, ws);
      return this.conferirCorrida();
    }
    // Corrida esquecida (aba escondida, por exemplo) não trava a pista para sempre.
    if (this.corrida && Date.now() - this.corrida.inicio > 1_200_000) this.encerrarCorrida();
    if (this.corrida) return this.enviar(ws, { t: "aviso", texto: "Já há uma corrida. Espere ela terminar." });
    const gente = this.presentes().filter(([, d]) => d.area === "kart");
    const espera = 3500;
    for (const [outro, d] of gente) {
      Object.assign(d, { correndo: true, volta: 0, voltaEm: Date.now() + espera, emote: -1 });
      outro.serializeAttachment(d);
    }
    this.salvarCorrida({ pista: this.pista, inicio: Date.now() + espera, chegada: [], primeiro: 0 });
    this.transmitir({ t: "corrida", pista: this.pista, clima: this.clima, corredores: gente.map(([, d]) => d.id), espera });
  },

  kartAndou(ws, dados, m) {
    if (!dados.correndo || !this.corrida) return;
    if (!Array.isArray(m.p) || m.p.length !== 2 || ![...m.p, m.a, m.g].every(Number.isFinite)) return this.punir(ws);
    const texto = { t: "kart", id: dados.id, p: m.p, a: m.a, g: m.g, y: Number.isFinite(m.y) ? Math.min(1, Math.max(0, m.y)) : 0 };
    for (const [outro, d] of this.presentes(ws)) if (d.correndo) this.enviar(outro, texto);
    // Depois que o primeiro chega, os outros têm um tempo para terminar.
    if (this.corrida.primeiro && Date.now() - this.corrida.primeiro > 120_000) this.encerrarCorrida();
  },

  /** Item usado: vai para todos na pista, inclusive quem usou. */
  usarItem(ws, dados, m) {
    if (!dados.correndo || !this.corrida) return;
    const { tipo, uid, x = 0, z = 0, i = 0, alvo = "" } = m;
    if (!["foguete", "manteiga", "bolha"].includes(tipo) || ![x, z, i].every(Number.isFinite)
      || typeof uid !== "string" || uid.length > 60 || typeof alvo !== "string" || alvo.length > 60) return this.punir(ws);
    const msg = { t: "item", id: dados.id, tipo, uid, x, z, i: Math.round(i), alvo };
    for (const [outro, d] of this.presentes()) if (d.correndo) this.enviar(outro, msg);
  },

  acertou(ws, dados, m) {
    if (!dados.correndo || typeof m.uid !== "string" || m.uid.length > 60) return;
    const msg = { t: "acertou", id: dados.id, uid: m.uid, bolha: !!m.bolha };
    for (const [outro, d] of this.presentes(ws)) if (d.correndo) this.enviar(outro, msg);
  },

  volta(ws, dados, m) {
    const corrida = this.corrida;
    if (!dados.correndo || !corrida || m.n !== dados.volta + 1) return;
    const agora = Date.now();
    // A primeira passagem é a da largada; as outras precisam de um tempo possível.
    if (m.n > 1 && agora - dados.voltaEm < Kart.voltaMinima(corrida.pista) * 1000) return;
    dados.volta = m.n;
    if (m.n > 1) dados.voltaEm = agora;
    if (m.n > Kart.VOLTAS) {
      dados.correndo = false;
      const tempo = (agora - corrida.inicio) / 1000;
      corrida.chegada.push({ id: dados.id, tempo });
      corrida.primeiro ||= agora;
      this.salvarCorrida(corrida);
      this.transmitir({ t: "chegou", id: dados.id, pos: corrida.chegada.length, tempo });
    }
    ws.serializeAttachment(dados);
    this.conferirCorrida();
  },

  /** Termina quando ninguém mais está na pista. */
  conferirCorrida() {
    if (this.corrida && !this.presentes().some(([, d]) => d.area === "kart" && d.correndo)) this.encerrarCorrida();
  },

  encerrarCorrida() {
    const ordem = this.corrida.chegada;
    this.salvarCorrida(null);
    for (const [ws, d] of this.presentes()) {
      if (d.correndo) {
        d.correndo = false;
        ws.serializeAttachment(d);
      }
      if (d.area === "kart") this.enviar(ws, { t: "fimcorrida", ordem });
    }
  },

  // ---------- cartas ----------

  publicarCartas() {
    this.ctx.storage.put("cartas", this.cartas);
    for (const [ws, d] of this.presentes()) this.enviar(ws, { t: "cartas", mesa: Cartas.visao(this.cartas, d.id) });
  },

  acaoCartas(ws, dados, m) {
    const mesa = this.cartas;
    if (!this.noBar(dados)) return;
    if (m.acao === "sentar") {
      if (mesa.jogadores.some((j) => j.id === dados.id)) return;
      if (mesa.iniciada) return this.enviar(ws, { t: "aviso", texto: "Espere esta partida acabar para sentar." });
      if (mesa.jogadores.length >= Cartas.MAX_JOGADORES) return this.enviar(ws, { t: "aviso", texto: "A mesa de cartas está cheia." });
      mesa.jogadores.push({ id: dados.id, mao: [] });
    } else if (m.acao === "sair") {
      if (!Cartas.sair(mesa, dados.id)) return;
    } else if (m.acao === "iniciar") {
      if (mesa.iniciada || !mesa.jogadores.some((j) => j.id === dados.id)) return;
      if (!Cartas.iniciar(mesa)) return this.enviar(ws, { t: "aviso", texto: "Precisa de pelo menos duas pessoas na mesa." });
    } else if (!Cartas.agir(mesa, dados.id, m.acao, m.i, m.naipe)) return;
    this.publicarCartas();
  },

  // ---------- dominó ----------

  publicarDomino() {
    this.ctx.storage.put("domino", this.domino);
    for (const [ws, d] of this.presentes()) this.enviar(ws, { t: "domino", mesa: Domino.visao(this.domino, d.id) });
  },

  acaoDomino(ws, dados, m) {
    const mesa = this.domino;
    if (!this.noBar(dados)) return;
    const sentado = () => mesa.jogadores.find((j) => j.id === dados.id);
    if (m.acao === "sentar") {
      if (sentado()) return;
      if (mesa.iniciada) return this.enviar(ws, { t: "aviso", texto: "Espere esta partida acabar para sentar." });
      if (!Domino.sentar(mesa, dados.id)) return this.enviar(ws, { t: "aviso", texto: "A mesa de dominó está cheia." });
      // O boneco vai para a cadeira do lugar, se ninguém estiver nela.
      const cadeira = CADEIRAS_DOMINO + sentado().lugar;
      if (!this.presentes(ws).some(([, d]) => d.area === "bar" && d.assento === cadeira)) this.sentar(ws, dados, { n: cadeira });
    } else if (m.acao === "sair") {
      if (!Domino.sair(mesa, dados.id)) return;
      if (dados.assento >= CADEIRAS_DOMINO && dados.assento < CADEIRAS_DOMINO + Domino.MAX_JOGADORES) this.levantar(ws, dados);
    } else if (m.acao === "iniciar") {
      if (mesa.iniciada || !sentado()) return;
      if (!Domino.iniciar(mesa)) return this.enviar(ws, { t: "aviso", texto: "Precisa de pelo menos duas pessoas na mesa." });
    } else if (!Domino.agir(mesa, dados.id, m.acao, m.p, m.lado)) return;
    this.publicarDomino();
  },

  // ---------- totó ----------

  publicarToto(evento) {
    if (!this.toto.ativa || !this.toto.jogadores.length) this.pararToto();
    this.ctx.storage.put("toto", this.toto);
    const texto = { t: "toto", mesa: this.toto, evento };
    for (const [ws] of this.presentes()) this.enviar(ws, texto);
  },

  pararToto() {
    clearInterval(this.relogioToto);
    this.relogioToto = null;
    this.simToto = null;
  },

  /** A bola só anda no servidor: 30 vezes por segundo, para quem está no bar. */
  andarToto() {
    const mesa = this.toto, sim = this.simToto;
    if (!sim) return;
    const gol = Toto.passo(mesa, sim, 1 / 30);
    if (gol !== null) {
      mesa.placar[gol]++;
      mesa.aviso = `Gol do ${Toto.NOMES_TIMES[gol]}!`;
      if (mesa.placar[gol] >= Toto.GOLS) Object.assign(mesa, { ativa: false, vencedor: gol });
      this.publicarToto("gol");
      if (!mesa.ativa) return;
    }
    const n = (v) => Math.round(v * 1000) / 1000;
    const { x, z, vx, vz } = sim.bola;
    const parada = sim.espera > 0;
    const msg = { t: "totobola", b: [x, z, parada ? 0 : vx, parada ? 0 : vz].map(n), u: sim.u.map(n), c: sim.chute.map(n) };
    for (const [ws, d] of this.presentes()) if (d.area === "bar") this.enviar(ws, msg);
  },

  acaoToto(ws, dados, m) {
    const mesa = this.toto;
    if (!this.noBar(dados)) return;
    if (m.acao === "sentar") {
      if (!Toto.sentar(mesa, dados.id, m.time)) return this.enviar(ws, { t: "aviso", texto: "Esse time já está completo." });
      return this.publicarToto("lugares");
    }
    const eu = mesa.jogadores.find((j) => j.id === dados.id);
    if (!eu) return;
    if (m.acao === "mover") {
      if (!Number.isFinite(m.u)) return this.punir(ws);
      if (this.simToto) this.simToto.alvo[eu.vaga] = Math.min(1, Math.max(-1, m.u));
    } else if (m.acao === "chutar") {
      if (this.simToto) Toto.chutar(this.simToto, eu.vaga);
    } else if (m.acao === "sair") {
      Toto.sair(mesa, dados.id);
      this.publicarToto("lugares");
    } else if (m.acao === "iniciar") {
      if (mesa.ativa) return;
      Object.assign(mesa, { ativa: true, placar: [0, 0], vencedor: null, aviso: "" });
      this.pararToto();
      this.simToto = Toto.novaSimulacao();
      this.relogioToto = setInterval(() => this.andarToto(), 1000 / 30);
      this.publicarToto("inicio");
    }
  },

  // ---------- paintball ----------

  naArena() {
    return this.presentes().filter(([, d]) => d.area === "arena");
  },

  definirPartida(ativa) {
    this.partida = ativa;
    this.ctx.storage.put("partida", ativa);
  },

  /** Qualquer pessoa na arena troca o mapa entre uma partida e outra. */
  trocarMapa(ws, dados, m) {
    if (dados.area !== "arena" || this.partida || !mapaValido(m.n)) return;
    this.mapa = m.n;
    this.ctx.storage.put("mapa", m.n);
    this.transmitir({ t: "mapa", n: m.n, por: dados.id });
  },

  comecarPartida(ws, dados) {
    if (dados.area !== "arena") return;
    if (this.partida) return this.enviar(ws, { t: "aviso", texto: "A partida já começou." });
    const gente = this.naArena();
    if (gente.length < 2) return this.enviar(ws, { t: "aviso", texto: "Chame mais alguém para a arena: precisa de duas pessoas." });
    if (Date.now() - this.partidaEm < INTERVALO_PARTIDA) return;
    this.partidaEm = Date.now();
    // Sorteia a ordem e alterna os times.
    gente.sort(() => Math.random() - 0.5);
    const jogadores = gente.map(([outro, d], i) => {
      const time = i % 2;
      Object.assign(d, { time, fora: false, emote: -1, p: saidaDoTime(time, Math.floor(i / 2)) });
      outro.serializeAttachment(d);
      return { id: d.id, time, p: d.p };
    });
    this.definirPartida(true);
    this.transmitir({ t: "partida", jogadores });
  },

  /** O disparo só é repassado, para os outros desenharem as bolinhas. */
  tiro(ws, dados, m) {
    if (!this.partida || dados.area !== "arena" || dados.time == null || dados.fora) return;
    const trio = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
    if (!armaValida(m.arma) || !trio(m.o) || !Array.isArray(m.ds) || m.ds.length !== ARMAS[m.arma].balas || !m.ds.every(trio)) return this.punir(ws);
    // O tiro tem de sair de perto de quem atirou.
    const o = m.o.map((v) => Math.round(v * 100) / 100);
    if (Math.hypot(o[0] - dados.p[0], o[2] - dados.p[1]) > 3) return;
    const ds = m.ds.map((d) => {
      const n = Math.hypot(...d) || 1;
      return d.map((v) => Math.round((v / n) * 10000) / 10000);
    });
    (this.disparos ??= new WeakMap()).set(ws, { em: Date.now(), arma: m.arma });
    this.transmitir({ t: "tiro", id: dados.id, arma: m.arma, o, ds, time: dados.time }, ws);
  },

  /** A bolinha de quem atirou chegou em alguém: confere se é possível. */
  acerto(ws, dados, m) {
    if (!this.partida || dados.area !== "arena" || dados.time == null || dados.fora) return;
    if (!Array.isArray(m.p) || m.p.length !== 3 || !m.p.every(Number.isFinite)) return this.punir(ws);
    const tiro = this.disparos?.get(ws);
    if (!tiro || Date.now() - tiro.em > 5000) return;
    const alvo = this.naArena().find(([, a]) => a.id === m.alvo);
    if (!alvo) return;
    const [socket, a] = alvo;
    if (a.time == null || a.time === dados.time || a.fora) return;
    // O estouro tem de ser junto do atingido, a uma distância que a bolinha alcança.
    const folga = (ARMAS[tiro.arma].raio ?? 0) + 2.2;
    if (Math.hypot(a.p[0] - m.p[0], a.p[1] - m.p[2]) > folga || Math.hypot(a.p[0] - dados.p[0], a.p[1] - dados.p[1]) > 90) return;
    const banco = this.naArena().filter(([, x]) => x.time === a.time && x.fora).length;
    a.fora = true;
    a.ag = 0;
    a.p = bancoDoTime(a.time, banco);
    socket.serializeAttachment(a);
    this.transmitir({ t: "eliminado", id: a.id, por: dados.id, p: a.p });
    this.conferirPartida();
  },

  /** Acaba a partida quando um time fica sem ninguém em campo. */
  conferirPartida() {
    if (!this.partida) return;
    const gente = this.naArena().map(([, d]) => d);
    const vivos = [0, 1].map((t) => gente.filter((d) => d.time === t && !d.fora).length);
    if (vivos[0] && vivos[1]) return;
    this.definirPartida(false);
    const vencedor = vivos[0] ? 0 : vivos[1] ? 1 : null;
    for (const [ws, d] of this.naArena()) {
      d.time = null;
      d.fora = false;
      ws.serializeAttachment(d);
    }
    this.transmitir({ t: "fimpartida", vencedor });
  },
};

export const jogosNovos = () => ({ sinuca: Sinuca.novaPartida(), cartas: Cartas.novaMesa(), domino: Domino.novaMesa(), toto: Toto.novaMesa(), consoles: novosConsoles(), lan: novaLan(), partida: false, mapa: 0, pista: 0, clima: 0, corrida: null, quadra: quadraNova(), placares: {} });