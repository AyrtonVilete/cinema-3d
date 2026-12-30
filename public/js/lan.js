// Lan house: cada pessoa senta em um PC e roda o CS 1.6 dela em um iframe isolado. O PC de quem
// cria a partida é o servidor; os outros se ligam direto a ele, em estrela, pela própria sala.
import { CORES_CONTROLES } from "./consoles.js";
import { precisa, separar, wadsDoMapa } from "./csarquivos.js";
import * as guardado from "./csguardado.js";
import { PCS, novaLan } from "./lanhouse.js";

const $ = (id) => document.getElementById(id);
const PRAZO_LIGAR = 120_000;
const CARENCIA = 8000; // quanto esperar por quem perdeu a conexão com a sala
const ENTUPIDO = 256 * 1024; // como em uma rede de verdade, pacote que não cabe se perde
const MAPA_INICIAL = "de_dust2";

export function criarLan(ctx) {
  const { eu, pessoas } = ctx;
  let estado = novaLan();
  let copia; // a ficha dos arquivos guardados: indefinida até ler, nula se não há
  let copiando = -1;
  let local = null; // o jogo aberto aqui: { vaga, codigo, mapa, servidor, iframe, api, pronto }
  const pares = new Map(); // número do PC -> { pc, canal, de }
  let fila = Promise.resolve();
  let naTela = false, sumiuEm = 0, ultimoAviso = 0;

  const naLan = () => eu.area === "lan";
  const nomeDe = (id) => (id === eu.id ? ctx.meuNome() : ctx.nomeDe(id) ?? "alguém");
  const enviar = (acao, extra) => ctx.enviar({ t: "lan", acao, ...extra });
  const erro = (texto = "") => ($("lan-erro").textContent = texto);
  /** Quem está em cada PC, pela cadeira. */
  function ocupantes() {
    const l = Array(PCS).fill(null);
    if (naLan() && eu.assento >= 0) l[eu.assento] = eu.id;
    for (const [id, { avatar: { dados } }] of pessoas) if (dados.area === "lan" && dados.assento >= 0) l[dados.assento] = id;
    return l;
  }

  // ---------- os arquivos do jogo ----------

  async function verCopia() {
    if (copia !== undefined) return;
    try {
      copia = await guardado.ficha();
    } catch (e) {
      console.warn("O navegador não deixou abrir os arquivos guardados", e);
      copia = null;
    }
    pintar();
  }
  async function escolher(lista) {
    erro();
    if (!lista.length || copiando >= 0) return;
    const achado = separar(lista.map((f) => f.webkitRelativePath || f.name));
    if (achado.erro) return erro(achado.erro);
    copiando = 0;
    pintar();
    try {
      copia = await guardado.guardar(achado.arquivos.map(([c, i]) => [c, lista[i]]), achado.mapas, (p) => {
        copiando = p;
        $("lan-progresso").value = p;
      });
    } catch (e) {
      console.warn("Não consegui guardar os arquivos do jogo", e);
      copia = null;
      erro(e?.name === "QuotaExceededError" ? "Não há espaço livre no computador para guardar o jogo no navegador." : "Não consegui guardar os arquivos neste navegador. Em janela anônima isso pode ser bloqueado.");
    }
    copiando = -1;
    pintar();
  }

  /** O que o jogo vai ler para este mapa: [caminho, função que devolve o conteúdo]. */
  async function separarParaOMapa(mapa) {
    const bsp = copia.caminhos.find((c) => c.toLowerCase() === `cstrike/maps/${mapa.toLowerCase()}.bsp`);
    if (!bsp) throw new Error("Você não tem este mapa.");
    const wads = wadsDoMapa(new Uint8Array(await (await guardado.ler(bsp)).arrayBuffer()));
    return copia.caminhos.filter((c) => precisa(c, mapa, wads)).map((c) => [c, () => guardado.ler(c)]);
  }

  // ---------- ligar e desligar o jogo ----------

  function abrirIframe() {
    return new Promise((ok, falhar) => {
      const iframe = document.createElement("iframe");
      iframe.title = "Counter-Strike 1.6";
      iframe.allow = "fullscreen; autoplay";
      iframe.src = "/lan/";
      iframe.onload = () => (iframe.contentWindow?.pcDaLan ? ok(iframe) : falhar(new Error("A página do jogo não abriu.")));
      $("lan-tela").append(iframe);
    });
  }

  const temMapa = (mapa) => !!copia?.mapas.some((m) => m.toLowerCase() === mapa.toLowerCase());

  async function ligar(dadosDaPartida) {
    if (local || !copia || eu.assento < 0) return;
    if (ctx.controles.toque) return ctx.avisar("No celular dá para assistir. Para jogar, use um computador.");
    erro();
    const meu = (local = { vaga: eu.assento, pronto: false, ...dadosDaPartida });
    const sou = meu.servidor === meu.vaga;
    sumiuEm = 0;
    enviar(sou ? "criar" : "entrar", { mapa: meu.mapa, codigo: meu.codigo });
    $("d-lan").close();
    mostrar(true);
    progresso("Abrindo o jogo…");
    try {
      const arquivos = await separarParaOMapa(meu.mapa);
      if (local !== meu) return;
      meu.iframe = await abrirIframe();
      if (local !== meu) return meu.iframe.remove();
      meu.api = meu.iframe.contentWindow.pcDaLan;
      meu.api.escutar((esc, preso) => {
        $("lan-jogo").classList.toggle("solto", !preso);
        if (!preso && !esc) ctx.controles.soltar();
      });
      if (!sou) await conectar(meu);
      if (local !== meu) return;
      await Promise.race([
        meu.api.ligar({
          n: meu.vaga, nome: ctx.meuNome(), arquivos, mapa: sou ? meu.mapa : null, servidor: meu.servidor, vagas: PCS, volume: ctx.volume(),
          enviar: mandarPacote,
          aoLer: (p) => local === meu && progresso(p < 1 ? `Lendo os arquivos… ${Math.round(p * 100)}%` : sou ? "Abrindo o mapa…" : "Entrando na partida…"),
          aoCair: (e) => local === meu && encerrar(`O jogo parou: ${e.message}`),
        }),
        new Promise((_, falhar) => setTimeout(() => falhar(new Error("demorou demais")), PRAZO_LIGAR)),
      ]);
      if (local !== meu) return;
      meu.pronto = true;
      if (sou) enviar("pronta");
      progresso("");
      $("lan-jogo").classList.add("solto");
      if (naTela) meu.api.focar();
    } catch (e) {
      console.warn("O jogo não abriu", e, meu.api?.registro?.slice(-15));
      if (local !== meu) return;
      encerrar();
      abrir();
      erro(e.message === "sem ligação" ? `Não consegui ligar o seu PC ao de ${nomeDe(estado.dono)}. A rede de um dos dois pode estar bloqueando.`
        : `O jogo não abriu (${e.message}). Se o arquivo do mapa veio de outro lugar, tente um mapa original.`);
    }
    pintar();
  }

  const progresso = (texto) => {
    $("lan-carregando").hidden = !texto;
    $("lan-carregando").textContent = texto;
  };

  /** Fecha o jogo daqui. Se este PC é o servidor, a partida acaba para todos. */
  function encerrar(aviso) {
    const meu = local;
    if (!meu) return;
    local = null;
    fecharPares();
    meu.iframe?.remove();
    mostrar(false);
    progresso("");
    if (naLan()) enviar("sair");
    if (aviso) ctx.avisar(aviso);
    pintar();
  }

  /** O jogo por cima de tudo, ou a sala com o jogo seguindo por trás. */
  function mostrar(ligado) {
    naTela = ligado;
    $("lan-jogo").hidden = !local && !ligado;
    $("lan-jogo").classList.toggle("atras", !ligado);
    $("lan-jogo").classList.add("solto");
    local?.api?.esconder(!ligado);
    if (ligado) {
      ctx.controles.soltar();
      local?.api?.focar();
    } else {
      if (document.fullscreenElement === $("lan-jogo")) document.exitFullscreen();
      window.focus();
    }
    aoMontar();
  }
  async function telaCheia() {
    if (document.fullscreenElement) return document.exitFullscreen();
    try {
      await $("lan-jogo").requestFullscreen();
      // Em tela cheia dá para segurar o Ctrl+W, que agachado para a frente fecharia a aba.
      await local?.iframe?.contentWindow.navigator.keyboard?.lock?.(["ControlLeft", "ControlRight", "KeyW", "KeyA", "KeyS", "KeyD", "KeyR", "KeyT", "KeyN", "Tab"]);
    } catch { /* sem suporte: o aviso ao fechar a aba continua valendo */ }
    local?.api?.focar();
  }
  addEventListener("beforeunload", (e) => local?.pronto && e.preventDefault());

  // ---------- a rede entre os PCs ----------

  const sinalizar = (para, dados) => ctx.enviar({ t: "sinal", canal: "lan", para, dados });
  function mandarPacote(n, pacote) {
    const c = pares.get(n)?.canal;
    if (c?.readyState === "open" && c.bufferedAmount < ENTUPIDO) c.send(pacote);
  }
  function fecharPar(n) {
    const p = pares.get(n);
    pares.delete(n);
    p?.pc.close();
  }
  const fecharPares = () => [...pares.keys()].forEach(fecharPar);

  function novoPar(n, de) {
    fecharPar(n);
    const pc = new RTCPeerConnection({ iceServers: ctx.geloAgora() });
    // Sem ordem e sem repetição, como o UDP que o jogo espera.
    const canal = pc.createDataChannel("cs", { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    canal.binaryType = "arraybuffer";
    const par = { pc, canal, de };
    pares.set(n, par);
    canal.onmessage = ({ data }) => data instanceof ArrayBuffer && pares.get(n) === par && local?.api?.receber(n, data);
    pc.onicecandidate = ({ candidate }) => candidate && pares.get(n) === par && sinalizar(par.de, { candidato: candidate.toJSON() });
    return par;
  }

  /** Liga este PC ao servidor da partida; se cair, tenta de novo enquanto a partida existir. */
  function conectar(meu, tentativa = 0) {
    return new Promise((ok, falhar) => {
      const par = novoPar(meu.servidor, estado.dono);
      const deNovo = () => {
        if (local !== meu || pares.get(meu.servidor) !== par) return;
        clearTimeout(prazo);
        if (!estado.dono) return setTimeout(deNovo, 1000); // o dono está voltando de uma queda
        if (tentativa >= 5) {
          if (meu.pronto) encerrar("A ligação com o servidor da partida caiu.");
          return falhar(new Error("sem ligação"));
        }
        conectar(meu, tentativa + 1).then(ok, falhar);
      };
      const prazo = setTimeout(deNovo, 12_000);
      par.canal.onopen = () => {
        clearTimeout(prazo);
        tentativa = 0;
        ok();
      };
      par.canal.onclose = () => setTimeout(deNovo, 1000);
      par.pc.onconnectionstatechange = () => par.pc.connectionState === "failed" && deNovo();
      par.pc.createOffer().then((o) => par.pc.setLocalDescription(o))
        .then(() => pares.get(meu.servidor) === par && sinalizar(par.de, { descricao: par.pc.localDescription.toJSON() })).catch(deNovo);
    });
  }

  function receberSinal(de, dados) {
    fila = fila.then(() => processar(de, dados)).catch((e) => console.warn("Falha no sinal da lan house", e));
  }
  async function processar(de, { descricao, candidato }) {
    if (!local) return;
    if (descricao?.type === "offer") {
      // Só o servidor atende, e só quem está sentado em um PC. O número do PC vem da cadeira.
      const n = local.servidor === local.vaga ? ocupantes().indexOf(de) : -1;
      if (n < 0 || n === local.vaga) return;
      const par = novoPar(n, de);
      await par.pc.setRemoteDescription(descricao);
      await par.pc.setLocalDescription(await par.pc.createAnswer());
      if (pares.get(n) === par) sinalizar(de, { descricao: par.pc.localDescription.toJSON() });
      return;
    }
    const par = [...pares.values()].find((p) => p.de === de);
    if (descricao?.type === "answer" && par?.pc.signalingState === "have-local-offer") await par.pc.setRemoteDescription(descricao);
    else if (candidato && par?.pc.remoteDescription) await par.pc.addIceCandidate(candidato);
  }

  // ---------- a partida, vista daqui ----------

  function aoMudarEstado(novo) {
    const antes = estado;
    estado = novo;
    if (naLan() && novo.pronta && !antes.pronta && novo.dono !== eu.id) ctx.avisar(`${nomeDe(novo.dono)} abriu uma partida em ${novo.mapa}. Sente em um PC para entrar.`);
    if (local) {
      const minha = novo.codigo === local.codigo;
      if (!minha && (novo.fim === local.codigo || novo.dono)) {
        encerrar(antes.dono && antes.dono !== eu.id ? `A partida acabou: ${nomeDe(antes.dono)} desligou o servidor.` : "A partida acabou.");
      } else sumiuEm = minha ? 0 : sumiuEm || performance.now();
    }
    pintar();
  }

  /** Uma vez por quadro: levantou, a partida sumiu ou a conexão com a sala voltou? */
  function atualizar(agora) {
    if (!local) return;
    if (!naLan() || eu.assento !== local.vaga) return encerrar();
    const dentro = estado.codigo === local.codigo && estado.jogando.includes(eu.id);
    if (dentro || agora - ultimoAviso < 1500) return;
    ultimoAviso = agora;
    const sou = local.servidor === local.vaga;
    if (!sou && sumiuEm && agora - sumiuEm > CARENCIA) return encerrar("A partida acabou: o PC que era o servidor saiu da sala.");
    if (!voltando) return;
    // Depois de uma queda, o servidor da sala já me tirou do lugar: refaço tudo sem parar o jogo.
    ctx.enviar({ t: "sentar", n: local.vaga });
    if (sou || estado.codigo === local.codigo) enviar(sou ? "criar" : "entrar", { mapa: local.mapa, codigo: local.codigo });
    if (sou && local.pronto) enviar("pronta");
  }
  let voltando = false;

  // ---------- janela do PC ----------

  function pintar() {
    aoMontar();
    if (!$("d-lan").open) return;
    const { dono, mapa, pronta, jogando } = estado;
    const n = eu.assento;
    $("lan-titulo").textContent = `PC ${n + 1}`;
    $("lan-titulo").style.color = CORES_CONTROLES[n % CORES_CONTROLES.length];
    const tem = !!copia, meu = !!local;
    const falta = dono && tem && !temMapa(mapa);
    $("lan-estado").textContent = meu ? `Você está jogando em ${local.mapa}.`
      : !dono ? "Nenhuma partida aberta. Quem criar escolhe o mapa, e os outros entram."
        : !pronta ? `${nomeDe(dono)} está abrindo ${mapa}…`
          : `${nomeDe(dono)} abriu ${mapa} · ${jogando.length} ${jogando.length === 1 ? "pessoa jogando" : "pessoas jogando"}`;
    const ocupado = copiando >= 0;
    $("lan-sem-jogo").hidden = tem || ocupado || copia === undefined;
    $("lan-copiando").hidden = !ocupado;
    $("lan-criar").hidden = !tem || ocupado || !!dono || meu;
    $("lan-entrar").hidden = !tem || ocupado || !dono || meu;
    $("lan-entrar").disabled = !pronta || falta;
    $("lan-entrar").textContent = pronta ? "Entrar na partida" : "Esperando abrir…";
    $("lan-falta").hidden = !falta;
    $("lan-falta").textContent = falta ? `Sua cópia do jogo não tem o mapa ${mapa}. Peça outro mapa ou coloque o arquivo em cstrike/maps e escolha a pasta de novo.` : "";
    $("lan-voltar").hidden = !meu;
    $("lan-sair").hidden = !meu;
    $("lan-arquivos").hidden = !tem || ocupado || meu;
    if (tem && $("lan-mapa").options.length !== copia.mapas.length) {
      $("lan-mapa").replaceChildren(...copia.mapas.map((m) => new Option(m, m)));
      $("lan-mapa").value = copia.mapas.find((m) => m.toLowerCase() === MAPA_INICIAL) ?? copia.mapas[0];
    }
  }
  function abrir() {
    if (eu.assento < 0) return;
    if (local) return mostrar(true);
    ctx.controles.soltar();
    erro();
    if (!$("d-lan").open) $("d-lan").showModal();
    pintar();
    verCopia();
  }
  const jogarNaPartida = () => ligar({ mapa: estado.mapa, codigo: estado.codigo, servidor: estado.vaga });
  for (const b of document.querySelectorAll(".lan-pasta")) b.onclick = () => $("lan-pasta").click();
  $("lan-pasta").onchange = (e) => {
    const lista = [...e.target.files];
    e.target.value = "";
    escolher(lista);
  };
  $("lan-criar").onsubmit = (e) => {
    e.preventDefault();
    ligar({ mapa: $("lan-mapa").value, codigo: crypto.getRandomValues(new Uint32Array(1))[0] || 1, servidor: eu.assento });
  };
  $("lan-entrar").onclick = jogarNaPartida;
  $("lan-voltar").onclick = () => {
    $("d-lan").close();
    mostrar(true);
  };
  $("lan-apagar").onclick = async () => {
    await guardado.apagar().catch(() => {});
    copia = null;
    $("lan-mapa").replaceChildren();
    pintar();
  };
  $("lan-levantar").onclick = () => {
    $("d-lan").close();
    ctx.enviar({ t: "levantar" });
  };
  $("lan-sair").onclick = $("lan-desligar").onclick = () => encerrar();
  $("lan-ver-sala").onclick = () => mostrar(false);
  $("lan-cheia").onclick = telaCheia;

  /** Chamado também quando o cenário da sala acaba de carregar. */
  function aoMontar() {
    ctx.mundo.cenario?.mostrarLan?.(estado, ocupantes(), nomeDe);
  }

  return {
    abrir, encerrar, mostrar, aoMontar, receberSinal, atualizar,
    mensagem: ({ lan }) => aoMudarEstado(lan),
    ocupada({ codigo }) {
      if (local?.codigo !== codigo || local.pronto) return; // retomando depois de uma queda
      encerrar("Outra pessoa abriu uma partida antes de você.");
    },
    /** Estado ao entrar na sala ou depois de uma queda de conexão. */
    estado(novo) {
      voltando = !!local;
      aoMudarEstado(novo);
    },
    aoMudarGente: pintar,
    aoMudarArea() {
      if (!naLan()) encerrar();
    },
    volume: () => local?.api?.volume(ctx.volume()),
    get naTela() { return naTela; },
    get local() { return local; },
    get partida() { return estado; },
    get pares() { return pares; },
    get copia() { return copia; },
  };
}
