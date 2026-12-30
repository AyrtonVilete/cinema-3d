import { DurableObject } from "cloudflare:workers";
import { ACESSORIOS, PERSONAGENS, EMOTES, FECHOU, MAX_CHAT, MAX_NOME, MAX_PESSOAS, REACOES, COMIDAS, limparVisual, visualPronto } from "../public/js/comum.js";
import { armaValida } from "../public/js/armas.js";
import { TEMAS, TEMA_PADRAO, pontoInicial, temaValido } from "../public/js/temas.js";
import { limparCarro } from "../public/js/kart.js";
import { Minijogos, quadraNova } from "./minijogos.js";
import { areaValida } from "../public/js/lugares.js";
import { Castigo, PROIBIDO_DE_CASTIGO } from "./castigo.js";
import { Emulador } from "./emulador.js";
import { Jogos, jogosNovos } from "./jogos.js";
import { Lan } from "./lan.js";
import { Sfu } from "./sfu.js";

const TAM_MAX_MENSAGEM = 64 * 1024; // SDP é o maior conteúdo legítimo
const TAM_MAX_COMUM = 2048;
const MAX_CONEXOES = MAX_PESSOAS + 6; // inclui quem conectou e ainda não entrou
const INTERVALO_RONDA = 60_000;
const SEM_SINAL_DE_VIDA = 150_000;
const PRAZO_PARA_ENTRAR = 30_000;
const PRAZO_PREPARANDO = 120_000;
const SALA_ABANDONADA = 30 * 24 * 3600_000; // esquece o tema de salas sem uso
const INTERVALO_TEMA = 4000;
const VALIDADE_TURN = 12 * 3600; // segundos

// Baldes de fichas por tipo de mensagem: [por segundo, rajada].
const LIMITES = {
  mover: [15, 30],
  sinal: [40, 500],
  chat: [0.8, 5],
  reacao: [3, 8],
  pipoca: [3, 6],
  brinquedo: [0.7, 4],
  pulo: [2, 4],
  emote: [3, 8],
  drink: [1, 2],
  jogar: [2, 4],
  modalidade: [2, 4],
  quadra: [1, 3],
  bola: [12, 25],
  gol: [1, 3],
  pegabola: [4, 8],
  arremesso: [3, 6],
  queimado: [2, 4],
  pegar: [3, 6],
  fimpega: [1, 3],
  area: [1, 6],
  sinuca: [2, 6],
  mira: [13, 30],
  clima: [1, 4],
  kart: [14, 30],
  volta: [1, 4],
  item: [2, 4],
  acertou: [6, 10],
  carro: [4, 12],
  cartas: [3, 10],
  domino: [3, 10],
  comer: [1, 4],
  castigar: [1, 4],
  toto: [45, 70],
  console: [3, 10],
  lan: [3, 10],
  tiro: [12, 20],
  acerto: [10, 20],
  sfu: [0.3, 8],
  outros: [4, 15],
};

/**
 * Uma sala de cinema. Todo o estado fica no "attachment" de cada WebSocket,
 * que sobrevive à hibernação; assim, quem sai leva junto o assento e o palco.
 */
export class Sala extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.baldes = new WeakMap();
    this.cacheGelo = null;
    this.sfu = Sfu.criar(env);
    this.tema = null; // nulo até alguém criar a sala
    this.temaMudouEm = 0;
    Object.assign(this, jogosNovos(), { ultimaTacada: 0, partidaEm: 0 });
    ctx.blockConcurrencyWhile(async () => {
      const salvo = await ctx.storage.get("tema");
      if (temaValido(salvo)) this.tema = salvo;
      for (const chave of ["sinuca", "cartas", "domino", "toto", "consoles", "lan", "partida", "mapa", "pista", "clima", "corrida", "quadra", "placares"]) this[chave] = (await ctx.storage.get(chave)) ?? this[chave];
      this.toto.ativa = false; // o relógio da bola não sobrevive a uma reinicialização
    });
    // Respondido pela plataforma sem acordar o objeto.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/api/ice") return this.responderGelo(request);
    if (url.pathname.startsWith("/api/sfu/")) return this.responderSfu(request, url.pathname.split("/").at(-1));

    if (this.ctx.getWebSockets().length >= MAX_CONEXOES) {
      return Response.json({ erro: "Sala cheia." }, { status: 503 });
    }
    const { 0: cliente, 1: servidor } = new WebSocketPair();
    this.ctx.acceptWebSocket(servidor);
    servidor.serializeAttachment({ desde: Date.now() });
    const ronda = Date.now() + INTERVALO_RONDA;
    const marcada = await this.ctx.storage.getAlarm();
    if (marcada === null || marcada > ronda) await this.ctx.storage.setAlarm(ronda);
    return new Response(null, { status: 101, webSocket: cliente });
  }

  get dadosTema() {
    return TEMAS[this.tema ?? TEMA_PADRAO];
  }

  // ---------- participantes ----------

  /** Lista [ws, dados] de quem de fato entrou na sala. */
  presentes(exceto) {
    const lista = [];
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === exceto) continue;
      const dados = ws.deserializeAttachment();
      if (dados?.id) lista.push([ws, dados]);
    }
    return lista;
  }

  enviar(ws, mensagem) {
    try {
      ws.send(typeof mensagem === "string" ? mensagem : JSON.stringify(mensagem));
    } catch {
      // A conexão está fechando; webSocketClose cuida do resto.
    }
  }

  transmitir(mensagem, exceto) {
    const texto = JSON.stringify(mensagem);
    for (const [ws] of this.presentes(exceto)) this.enviar(ws, texto);
  }

  sair(ws, codigo, motivo) {
    const dados = ws.deserializeAttachment();
    ws.serializeAttachment({ desde: 0, saiu: true });
    try {
      ws.close(codigo ?? 1000, motivo ?? "");
    } catch {
      // já fechada
    }
    if (!dados?.id) return;
    if (dados.palco) this.transmitir({ t: "apresentador", id: null, aoVivo: false }, ws);
    this.transmitir({ t: "saiu", id: dados.id }, ws);
    this.largarJogos(dados.id);
    this.conferirPartida();
    this.conferirCorrida();
    this.conferirQuadra();
  }

  // ---------- eventos do WebSocket ----------

  webSocketMessage(ws, bruto) {
    const dados = ws.deserializeAttachment();
    if (!dados || dados.saiu) return;
    if (typeof bruto !== "string" || bruto.length > TAM_MAX_MENSAGEM) {
      return this.sair(ws, FECHOU.ABUSO, "Mensagem inválida");
    }
    let m;
    try {
      m = JSON.parse(bruto);
    } catch {
      return this.punir(ws);
    }
    if (!m || typeof m !== "object" || typeof m.t !== "string") return this.punir(ws);
    if (m.t !== "sinal" && bruto.length > TAM_MAX_COMUM) return this.punir(ws);

    const tipo = Object.hasOwn(LIMITES, m.t) ? m.t : "outros";
    if (!this.gastarFicha(ws, tipo)) {
      if (tipo === "chat") {
        this.enviar(ws, { t: "aviso", texto: "Calma! Você está mandando mensagens rápido demais." });
      }
      return this.punir(ws);
    }

    if (m.t === "entrar") return this.entrar(ws, dados, m);
    if (!dados.id) return this.punir(ws);
    // De castigo, a pessoa só assiste; o que ela tentar é ignorado.
    if (dados.castigo > Date.now() && PROIBIDO_DE_CASTIGO.has(m.t)) return;

    switch (m.t) {
      case "mover": return this.mover(ws, dados, m);
      case "sentar": return this.sentar(ws, dados, m);
      case "levantar": return this.levantar(ws, dados);
      case "sinal": return this.sinal(ws, dados, m);
      case "apresentar": return this.apresentar(ws, dados);
      case "aovivo": return this.aoVivo(ws, dados);
      case "parar": return this.parar(ws, dados);
      case "estado": return this.estado(ws, dados, m);
      case "chat": return this.chat(dados, m);
      case "reacao":
        if (Number.isInteger(m.e) && m.e >= 0 && m.e < REACOES.length) {
          this.transmitir({ t: "reacao", id: dados.id, e: m.e });
        }
        return;
      case "pipoca":
        if (dados.pipoca) this.transmitir({ t: "pipoca", id: dados.id });
        return;
      case "brinquedo": return this.brincar(dados);
      case "pulo":
        if (dados.assento < 0) this.transmitir({ t: "pulo", id: dados.id }, ws);
        return;
      case "emote":
        if (!Number.isInteger(m.e) || m.e < -1 || m.e >= EMOTES.length) return this.punir(ws);
        dados.emote = m.e;
        ws.serializeAttachment(dados);
        this.transmitir({ t: "emote", id: dados.id, e: m.e }, ws);
        return;
      case "jogar": return this.jogarArremesso(ws, dados, m);
      case "modalidade": return this.trocarModalidade(ws, dados, m);
      case "quadra": return this.comecarQuadra(ws, dados);
      case "bola": return this.moverBola(ws, dados, m);
      case "gol": return this.gol(ws, dados, m);
      case "pegabola": return this.pegarBola(ws, dados, m);
      case "arremesso": return this.arremessarBola(ws, dados, m);
      case "queimado": return this.queimado(ws, dados, m);
      case "pegar": return this.pegar(ws, dados, m);
      case "fimpega": return this.fimPega();
      case "drink": return this.pedirDrink(ws, dados);
      case "area": return this.trocarArea(ws, dados, m);
      case "sinuca": return this.acaoSinuca(ws, dados, m);
      case "mira": return this.mira(ws, dados, m);
      case "cartas": return this.acaoCartas(ws, dados, m);
      case "domino": return this.acaoDomino(ws, dados, m);
      case "castigar": return this.votarCastigo(ws, dados, m);
      case "comer":
        if (dados.comida > 0) this.transmitir({ t: "comer", id: dados.id }, ws);
        return;
      case "toto": return this.acaoToto(ws, dados, m);
      case "console": return this.acaoConsole(ws, dados, m);
      case "lan": return this.acaoLan(ws, dados, m);
      case "carro": return this.mudarCarro(ws, dados, m);
      case "visual": {
        const v = limparVisual(m.v);
        if (!v) return this.punir(ws);
        dados.visual = v;
        dados.modelo = "";
        ws.serializeAttachment(dados);
        return this.transmitir({ t: "visual", id: dados.id, v }, ws);
      }
      case "pista": return this.trocarPista(ws, dados, m);
      case "clima": return this.trocarClima(ws, dados, m);
      case "corrida": return this.pedirCorrida(ws, dados, m);
      case "kart": return this.kartAndou(ws, dados, m);
      case "item": return this.usarItem(ws, dados, m);
      case "acertou": return this.acertou(ws, dados, m);
      case "volta": return this.volta(ws, dados, m);
      case "mapa": return this.trocarMapa(ws, dados, m);
      case "partida": return this.comecarPartida(ws, dados);
      case "tiro": return this.tiro(ws, dados, m);
      case "acerto": return this.acerto(ws, dados, m);
      case "tema": return this.trocarTema(ws, dados, m);
      case "sfupronto": return this.sfuPronto(ws, dados);
      case "semimagem": return this.semImagem(ws, dados);
      case "viasfu": return this.viaSfu(ws, dados, m);
      default:
        return this.punir(ws);
    }
  }

  webSocketClose(ws) {
    this.sair(ws);
  }

  webSocketError(ws) {
    this.sair(ws, 1011, "Erro na conexão");
  }

  /** Ronda: derruba conexões mortas e solta o palco esquecido na escolha de tela. */
  async alarm() {
    const agora = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      const d = ws.deserializeAttachment();
      if (!d || d.saiu) continue;
      const vivo = Math.max(this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0, d.desde);
      if (d.id ? agora - vivo > SEM_SINAL_DE_VIDA : agora - d.desde > PRAZO_PARA_ENTRAR) {
        this.sair(ws, FECHOU.INATIVA, "Sem resposta");
      } else if (d.palco === "preparando" && agora - d.palcoDesde > PRAZO_PREPARANDO) {
        this.parar(ws, d);
      }
    }
    if (this.ctx.getWebSockets().some((ws) => !ws.deserializeAttachment()?.saiu)) {
      await this.ctx.storage.delete("vaziaDesde");
      return this.ctx.storage.setAlarm(agora + INTERVALO_RONDA);
    }
    // Sala vazia: guarda o tema por um tempo e depois apaga tudo.
    const vaziaDesde = (await this.ctx.storage.get("vaziaDesde")) ?? agora;
    if (agora - vaziaDesde >= SALA_ABANDONADA) {
      this.tema = null;
      Object.assign(this, jogosNovos());
      return this.ctx.storage.deleteAll();
    }
    await this.ctx.storage.put("vaziaDesde", vaziaDesde);
    await this.ctx.storage.setAlarm(vaziaDesde + SALA_ABANDONADA);
  }

  // ---------- limites ----------

  gastarFicha(ws, tipo) {
    const agora = Date.now();
    let baldes = this.baldes.get(ws);
    if (!baldes) this.baldes.set(ws, (baldes = {}));
    const [taxa, rajada] = LIMITES[tipo];
    const b = (baldes[tipo] ??= { fichas: rajada, em: agora });
    b.fichas = Math.min(rajada, b.fichas + ((agora - b.em) / 1000) * taxa);
    b.em = agora;
    if (b.fichas < 1) return false;
    b.fichas -= 1;
    return true;
  }

  /** Mensagem descartada. Quem insiste demais é desconectado. */
  punir(ws) {
    const agora = Date.now();
    let baldes = this.baldes.get(ws);
    if (!baldes) this.baldes.set(ws, (baldes = {}));
    const f = (baldes.faltas ??= { n: 0, em: agora });
    f.n = Math.max(0, f.n - ((agora - f.em) / 1000) * 2) + 1;
    f.em = agora;
    if (f.n > 100) this.sair(ws, FECHOU.ABUSO, "Muitas mensagens");
  }

  // ---------- ações ----------

  entrar(ws, dados, m) {
    if (dados.id) return;
    // Quem volta de uma queda apresenta o token antigo, e o mesmo navegador (outra aba, página
    // reaberta) traz a mesma marca: nos dois casos a entrada antiga sai antes.
    const uuid = (v) => (typeof v === "string" && v.length === 36 ? v : null);
    const retomar = uuid(m.retomar), navegador = uuid(m.navegador);
    for (const [velho, d] of this.presentes(ws)) {
      if ((retomar && d.token === retomar) || (navegador && d.navegador === navegador)) this.sair(velho, FECHOU.SUBSTITUIDA, "Reconectado");
    }
    const pessoas = this.presentes(ws);
    if (pessoas.length >= MAX_PESSOAS) {
      this.enviar(ws, { t: "erro", texto: `A sala está cheia (máximo de ${MAX_PESSOAS} pessoas).` });
      return this.sair(ws, FECHOU.CHEIA, "Sala cheia");
    }
    // Quem cria a sala escolhe o tema. Numa sala vazia, vale uma escolha explícita.
    if (temaValido(m.tema) && (!this.tema || (m.escolheu === true && !pessoas.length))) this.definirTema(m.tema);
    else if (!this.tema) this.definirTema(TEMA_PADRAO);
    // Sem nada guardado, uma sala vazia começa com as mesas limpas.
    if (!pessoas.length) Object.assign(this, jogosNovos());
    // Quem saiu devendo castigo volta direto para ele, por qualquer porta que entre.
    const falta = this.castigoPendente(limparTexto(m.nome, MAX_NOME) || "Visitante");
    const area = falta ? "cinema" : areaValida(m.area) ? m.area : "saguao";
    const novo = {
      area,
      carro: limparCarro(m.carro),
      correndo: false,
      time: null,
      fora: false,
      desde: Date.now(),
      id: crypto.randomUUID().slice(0, 8),
      token: crypto.randomUUID(),
      navegador, // nunca é enviado aos outros
      nome: limparTexto(m.nome, MAX_NOME) || "Visitante",
      cor: /^#[0-9a-f]{6}$/i.test(m.cor) ? m.cor.toLowerCase() : "#e8b04a",
      acess: Number.isInteger(m.acess) && ACESSORIOS[m.acess] ? m.acess : 0,
      estilo: Number.isInteger(m.estilo) && PERSONAGENS[m.estilo] ? m.estilo : 0,
      modelo: /^[a-z0-9-]{1,40}$/.test(m.modelo) ? m.modelo : "",
      p: pontoInicial(this.lugar({ area })),
      visual: limparVisual(m.visual) ?? visualPronto(m.estilo, String(m.cor).toLowerCase(), m.acess),
      r: [0, 0],
      assento: -1,
      mudo: true,
      pipoca: false,
      comida: -1,
      emote: -1,
      palco: null,
      sfu: null, // publicação do transmissor: { sessao, nomes, pronta }
      assina: null, // sessão com que esta pessoa recebe o filme
    };
    while (pessoas.some(([, d]) => d.id === novo.id)) novo.id = crypto.randomUUID().slice(0, 8);
    ws.serializeAttachment(novo);

    const dono = pessoas.find(([, d]) => d.palco)?.[1];
    this.enviar(ws, {
      t: "bemvindo",
      id: novo.id,
      token: novo.token,
      tema: this.tema,
      area,
      jogos: this.jogosPara(novo.id),
      p: novo.p,
      sfu: !!this.sfu,
      pessoas: pessoas.map(([, d]) => publico(d)),
      apresentador: dono
        ? { id: dono.id, aoVivo: dono.palco === "aovivo", sfu: !!dono.sfu?.pronta }
        : { id: null, aoVivo: false },
    });
    this.transmitir({ t: "entrou", pessoa: publico(novo) }, ws);
    if (falta) this.castigar(ws, novo, falta);
  }

  mover(ws, dados, m) {
    const p = numeros(m.p, 2);
    const r = numeros(m.r, 2);
    if (!p || !r) return this.punir(ws);
    if (dados.assento < 0 && !dados.fora) {
      const { limites } = this.lugar(dados);
      dados.p = [
        arredondar(limitar(p[0], limites.x0, limites.x1)),
        arredondar(limitar(p[1], limites.z0, limites.z1)),
      ];
    }
    dados.r = [arredondar(r[0] % (Math.PI * 2)), arredondar(limitar(r[1], -1.6, 1.6))];
    dados.ag = m.ag === 1 || m.ag === 2 ? m.ag : 0; // de pé, agachado ou deslizando
    dados.arma = armaValida(m.arma) ? m.arma : 0;
    ws.serializeAttachment(dados);
    this.transmitir({ t: "mover", id: dados.id, p: dados.p, r: dados.r, ag: dados.ag, arma: dados.arma }, ws);
  }

  sentar(ws, dados, m) {
    const n = m.n;
    const { assentos } = this.lugar(dados);
    if (!Number.isInteger(n) || !assentos[n]) return this.punir(ws);
    if (this.presentes(ws).some(([, d]) => d.assento === n && d.area === dados.area)) {
      return this.enviar(ws, { t: "aviso", texto: "Essa poltrona já está ocupada." });
    }
    dados.assento = n;
    dados.emote = -1;
    const { x, z } = assentos[n];
    dados.p = [arredondar(x), arredondar(z)];
    ws.serializeAttachment(dados);
    this.transmitir({ t: "assento", id: dados.id, n });
  }

  levantar(ws, dados) {
    if (dados.assento < 0) return;
    dados.p = this.lugar(dados).assentos[dados.assento].saida.map(arredondar);
    dados.assento = -1;
    dados.emote = -1;
    ws.serializeAttachment(dados);
    this.transmitir({ t: "assento", id: dados.id, n: -1, p: dados.p });
    if (dados.area === "lan") this.largarLan(dados.id, true);
  }

  definirTema(id) {
    this.tema = id;
    this.ctx.storage.put("tema", id);
  }

  /** Leva todo mundo para outro ambiente, sem interromper a transmissão. */
  trocarTema(ws, dados, m) {
    if (!temaValido(m.id)) return this.punir(ws);
    const dono = this.presentes().find(([, d]) => d.palco)?.[1];
    if (dono && dono.id !== dados.id) {
      return this.enviar(ws, { t: "aviso", texto: `Só ${dono.nome}, que está no computador, pode trocar de ambiente agora.` });
    }
    if (m.id === this.tema) return;
    if (Date.now() - this.temaMudouEm < INTERVALO_TEMA) {
      return this.enviar(ws, { t: "aviso", texto: "O ambiente acabou de mudar. Espere alguns segundos." });
    }
    this.temaMudouEm = Date.now();
    this.definirTema(m.id);
    const posicoes = {};
    for (const [outro, d] of this.presentes()) {
      if ((d.area ?? "cinema") !== "cinema") continue;
      d.assento = -1;
      d.emote = -1;
      d.p = posicoes[d.id] = pontoInicial(this.dadosTema);
      d.r = [0, 0];
      outro.serializeAttachment(d);
    }
    this.transmitir({ t: "tema", tema: this.tema, por: dados.id, posicoes });
  }

  brincar(dados) {
    if ((dados.area ?? "cinema") !== "cinema") return;
    if (this.dadosTema.brinquedo.noAssento && dados.assento < 0) return;
    this.transmitir({ t: "brinquedo", id: dados.id });
  }

  /** Repassa SDP/ICE para uma pessoa da mesma sala; o remetente é sempre o real. */
  sinal(ws, dados, m) {
    const conteudo = limparSinal(m.dados);
    const canal = ["jogo", "lan"].includes(m.canal) ? m.canal : undefined; // emuladores e lan house usam conexões próprias
    if (!conteudo) return this.punir(ws);
    const alvo = this.presentes(ws).find(([, d]) => d.id === m.para);
    if (alvo) this.enviar(alvo[0], { t: "sinal", de: dados.id, dados: conteudo, canal });
  }

  apresentar(ws, dados) {
    const dono = this.presentes(ws).find(([, d]) => d.palco)?.[1];
    if (dono) return this.enviar(ws, { t: "palco", ok: false, nome: dono.nome });
    if (!dados.palco) {
      dados.palco = "preparando";
      dados.palcoDesde = Date.now();
      ws.serializeAttachment(dados);
      this.transmitir({ t: "apresentador", id: dados.id, aoVivo: false });
    }
    this.enviar(ws, { t: "palco", ok: true });
  }

  aoVivo(ws, dados) {
    if (dados.palco !== "preparando") {
      // O prazo da escolha de tela venceu: avisa o cliente para ele parar.
      if (!dados.palco) this.enviar(ws, { t: "palcoperdido" });
      return;
    }
    dados.palco = "aovivo";
    ws.serializeAttachment(dados);
    this.transmitir({ t: "apresentador", id: dados.id, aoVivo: true });
  }

  parar(ws, dados) {
    if (!dados.palco) return;
    dados.palco = null;
    dados.sfu = null;
    ws.serializeAttachment(dados);
    this.transmitir({ t: "apresentador", id: null, aoVivo: false });
  }

  estado(ws, dados, m) {
    if (typeof m.mudo === "boolean") dados.mudo = m.mudo;
    if (Number.isInteger(m.comida) && m.comida >= -1 && m.comida < COMIDAS.length && !(dados.castigo > Date.now())) {
      dados.comida = m.comida;
      dados.pipoca = m.comida === 0;
    }
    ws.serializeAttachment(dados);
    this.transmitir({ t: "estado", id: dados.id, mudo: dados.mudo, pipoca: dados.pipoca, comida: dados.comida }, ws);
  }

  chat(dados, m) {
    const texto = limparTexto(m.texto, MAX_CHAT);
    if (texto) this.transmitir({ t: "chat", id: dados.id, texto });
  }

  // ---------- SFU (opcional) ----------

  /** O transmissor confirma que a publicação conectou; só então os outros assinam. */
  sfuPronto(ws, dados) {
    if (dados.palco !== "aovivo" || !dados.sfu || dados.sfu.pronta) return;
    dados.sfu.pronta = true;
    ws.serializeAttachment(dados);
    this.transmitir({ t: "sfu", id: dados.id }, ws);
  }

  /** Este espectador está conectado, mas não consegue abrir o vídeo. */
  semImagem(ws, dados) {
    const dono = this.presentes(ws).find(([, d]) => d.palco === "aovivo");
    if (dono) this.enviar(dono[0], { t: "semimagem", id: dados.id });
  }

  /** Conta ao transmissor se este espectador ainda precisa da conexão direta. */
  viaSfu(ws, dados, m) {
    const dono = this.presentes(ws).find(([, d]) => d.palco === "aovivo");
    if (dono && typeof m.ok === "boolean") this.enviar(dono[0], { t: "viasfu", id: dados.id, ok: m.ok });
  }

  /**
   * Rotas de SDP. O cliente nunca informa sessões nem nomes de trilhas: a sala usa
   * apenas os que ela mesma criou para aquela pessoa e para o transmissor atual.
   */
  async responderSfu(request, acao) {
    const erro = (texto, status) => Response.json({ erro: texto }, { status });
    if (request.method !== "POST") return erro("Método não permitido.", 405);
    if (!this.sfu) return erro("SFU não configurado.", 404);
    const achado = this.autenticar(request);
    if (!achado) return erro("Entre na sala primeiro.", 401);
    const [ws, dados] = achado;
    if (!this.gastarFicha(ws, "sfu")) return erro("Muitos pedidos.", 429);
    if (Number(request.headers.get("Content-Length") ?? 0) > TAM_MAX_MENSAGEM) return erro("Pedido grande demais.", 413);
    const texto = await request.text();
    let corpo;
    try {
      corpo = texto.length <= TAM_MAX_MENSAGEM ? JSON.parse(texto || "{}") : null;
    } catch {
      corpo = null;
    }
    if (!corpo || typeof corpo !== "object") return erro("Pedido inválido.", 400);
    // Durante as esperas de rede o estado pode mudar: relê antes de gravar.
    const atual = () => {
      const d = ws.deserializeAttachment();
      return d?.id === dados.id ? d : null;
    };

    try {
      if (acao === "publicar") {
        const mids = [corpo.video, corpo.som].filter((m) => m !== null && m !== undefined);
        if (dados.palco !== "aovivo") return erro("Você não está transmitindo.", 403);
        if (typeof corpo.sdp !== "string" || !mids.length || !mids.every((m) => /^[\w-]{1,16}$/.test(m))) return erro("Pedido inválido.", 400);
        const marca = crypto.randomUUID().slice(0, 8);
        const trilhas = mids.map((mid, i) => ({ mid, trackName: `${i ? "som" : "video"}-${marca}` }));
        const sessao = await this.sfu.novaSessao();
        const sdp = await this.sfu.publicar(sessao, corpo.sdp, trilhas);
        const d = atual();
        if (d?.palco !== "aovivo") return erro("A transmissão já terminou.", 409);
        d.sfu = { sessao, nomes: trilhas.map((t) => t.trackName), pronta: false };
        ws.serializeAttachment(d);
        return Response.json({ sdp });
      }
      if (acao === "assistir") {
        const dono = this.presentes(ws).find(([, d]) => d.sfu?.pronta)?.[1];
        if (!dono) return erro("Nada publicado.", 409);
        const sessao = await this.sfu.novaSessao();
        const sdp = await this.sfu.assinar(sessao, dono.sfu.sessao, dono.sfu.nomes);
        const d = atual();
        if (!d) return erro("Você saiu da sala.", 409);
        d.assina = sessao;
        ws.serializeAttachment(d);
        return Response.json({ sdp });
      }
      // responder
      if (!dados.assina || typeof corpo.sdp !== "string") return erro("Pedido inválido.", 400);
      await this.sfu.responder(dados.assina, corpo.sdp);
      return Response.json({ ok: true });
    } catch (e) {
      console.error("SFU:", e.message);
      return erro("O servidor de vídeo não respondeu como esperado.", 502);
    }
  }

  // ---------- STUN/TURN ----------

  autenticar(request) {
    const token = request.headers.get("Authorization")?.replace(/^Bearer /, "");
    return token && this.presentes().find(([, d]) => d.token === token);
  }

  /** Entrega os servidores ICE apenas a quem está dentro da sala (token de sessão). */
  async responderGelo(request) {
    const achado = this.autenticar(request);
    if (!achado) return Response.json({ erro: "Entre na sala primeiro." }, { status: 401 });
    if (!this.gastarFicha(achado[0], "outros")) {
      return Response.json({ erro: "Muitos pedidos." }, { status: 429 });
    }
    return Response.json(
      { iceServers: await this.servidoresGelo() },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  async servidoresGelo() {
    const { TURN_KEY_ID, TURN_KEY_API_TOKEN, TURN_URLS, TURN_USERNAME, TURN_CREDENTIAL } = this.env;
    const stun = { urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] };

    if (TURN_KEY_ID && TURN_KEY_API_TOKEN) {
      if (this.cacheGelo && this.cacheGelo.ate > Date.now()) return this.cacheGelo.lista;
      try {
        const r = await fetch(
          `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(TURN_KEY_ID)}/credentials/generate-ice-servers`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${TURN_KEY_API_TOKEN}`, "Content-Type": "application/json" },
            body: JSON.stringify({ ttl: VALIDADE_TURN }),
            signal: AbortSignal.timeout(5000),
          },
        );
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const { iceServers } = await r.json();
        // Navegadores bloqueiam a porta 53, o que só atrasa a conexão.
        const lista = [iceServers].flat().map((s) => ({
          ...s,
          urls: [s.urls].flat().filter((u) => !/:53(\?|$)/.test(u)),
        }));
        this.cacheGelo = { lista, ate: Date.now() + 3600_000 };
        return lista;
      } catch (e) {
        console.error("Falha ao gerar credenciais TURN:", e.message);
      }
    }
    if (TURN_URLS && TURN_USERNAME && TURN_CREDENTIAL) {
      const urls = TURN_URLS.split(",").map((u) => u.trim()).filter(Boolean);
      return [stun, { urls, username: TURN_USERNAME, credential: TURN_CREDENTIAL }];
    }
    return [stun];
  }
}

Object.assign(Sala.prototype, Jogos, Minijogos, Castigo, Emulador, Lan, { limparTexto });

// ---------- validação ----------

function publico(d) {
  const { id, nome, cor, acess, estilo = 0, modelo = "", p, r, assento, mudo, pipoca, comida = -1, castigo = 0, emote = -1, area = "cinema", time = null, fora = false, carro, ag = 0, visual, arma = 0 } = d;
  return { id, nome, cor, acess, estilo, modelo, visual, p, r, assento, mudo, pipoca, comida, castigo: Math.max(0, castigo - Date.now()), emote, area, time, fora, carro, ag, arma };
}

/** Remove caracteres de controle e de direção de texto, junta espaços e corta. */
function limparTexto(valor, maximo) {
  if (typeof valor !== "string") return "";
  const limpo = valor
    .replace(/[\p{Cc}\u200b\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  return [...limpo].slice(0, maximo).join("");
}

function numeros(v, n) {
  return Array.isArray(v) && v.length === n && v.every((x) => Number.isFinite(x)) ? v : null;
}

const limitar = (v, min, max) => Math.min(max, Math.max(min, v));
const arredondar = (v) => Math.round(v * 1000) / 1000;

/** Reconstrói o sinal só com os campos conhecidos. */
function limparSinal(d) {
  if (!d || typeof d !== "object") return null;
  if (d.descricao) {
    const { type, sdp } = d.descricao;
    if (!["offer", "answer"].includes(type) || typeof sdp !== "string") return null;
    return { descricao: { type, sdp } };
  }
  if (d.candidato) {
    const { candidate, sdpMid, sdpMLineIndex, usernameFragment } = d.candidato;
    if (typeof candidate !== "string" || candidate.length > 1024) return null;
    return {
      candidato: {
        candidate,
        sdpMid: typeof sdpMid === "string" ? sdpMid.slice(0, 32) : null,
        sdpMLineIndex: Number.isInteger(sdpMLineIndex) ? sdpMLineIndex : null,
        usernameFragment: typeof usernameFragment === "string" ? usernameFragment.slice(0, 256) : null,
      },
    };
  }
  return null;
}
