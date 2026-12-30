// Consoles no navegador. Quem carrega a ROM roda o jogo em um iframe isolado e manda imagem e
// som direto para quem está na sala; os outros mandam de volta só o estado dos seus controles.
import { suavizarRecepcao } from "./adaptador.js";
import { digitando } from "./controles.js";
import { biosGuardada, guardarBios, prepararJogo } from "./discos.js";
import { CORES_CONTROLES, LISTA, MAX_NOME_JOGO, MAX_ROM, SOLTO, consoleDaArea, controleDe, desempacotar, diferencas, empacotar, lerCartucho, maisNova, novoConsole, novosConsoles } from "./consoles.js";
import { FAMILIAS, familiaDe, lerGamepads, traduzir } from "./gamepad.js";
import { TELAO, mesinhasDe } from "./lugares.js";
import { ativarEstereo, comecarRapido } from "./malha.js";

const $ = (id) => document.getElementById(id);
const LARGURA = 640, ALTURA = 480;
const PRAZO_LIGAR = 120_000; // o núcleo do Neo Geo tem 8 MB para baixar
const UPLOAD = 16_000; // kbps divididos entre quem recebe o jogo
const REPETIR = 60; // ms: depois de uma mudança, o controle é repetido, para uma perda na rede não segurar o botão
const LER_PAD = 5; // ms entre as leituras do controle físico, que não avisa quando muda

/** Alavanca pelo teclado, nos consoles que têm alavanca. */
const ANDAR = { KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
const NOMES_TECLAS = { Space: "Espaço", ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→" };
const nomeTecla = (codigo) => NOMES_TECLAS[codigo] ?? codigo.replace(/^Key|^Digit/, "");

export function criarEmulador(ctx) {
  const { eu, pessoas } = ctx;
  const video = $("video-jogo");
  const teclas = new Set();
  let consoles = novosConsoles(); // o estado de todas as salas, para o menu
  let sala = null; // o console da sala em que estou, ou nulo
  let estado = novoConsole(); // o estado do console da minha sala
  let familia = null; // tipo do controle físico em uso
  let local = null; // o jogo rodando aqui: { iframe, api, fluxo, jogo, estados }
  const envios = new Map(); // id -> { pc, canal }, só no dono
  let recebe = null; // { pc, canal, de }, em quem assiste
  let fila = Promise.resolve();
  let enviado = SOLTO, enviadoEm = 0, mudouEm = 0, ordem = 0;
  let leitor = null; // relógio que lê o controle físico
  let atraso = null, leituraAnterior = null; // o que o medidor mostra
  let querControle = -1; // para retomar o mesmo controle depois de uma queda
  let vista = null;
  let meuId = null, retomar = null; // retomar: o que refazer quando o servidor soltar a minha conexão antiga

  const naSala = () => !!sala;
  const souDono = () => !!local && estado.dono === eu.id;
  const meuControle = () => (naSala() ? controleDe(estado, eu.id) : -1);
  const nomeDe = (id) => (id === eu.id ? ctx.meuNome() : ctx.nomeDe(id) ?? "alguém");
  const enviar = (acao, extra) => ctx.enviar({ t: "console", acao, ...extra });

  // ---------- telão ----------

  function definirImagem(fluxo) {
    if (video.srcObject === (fluxo ?? null)) return;
    video.srcObject = fluxo ?? null;
    if (fluxo) tocar();
    else if (naSala()) ctx.sairDaTelaCheia();
    aoMontar();
  }

  /** O navegador pode recusar o som até a pessoa tocar na página. */
  async function tocar() {
    if (!video.srcObject) return;
    video.volume = ctx.volume();
    video.muted = !!local; // quem roda o jogo já ouve direto do emulador
    try {
      await video.play();
    } catch (e) {
      if (e.name !== "NotAllowedError") return;
      video.muted = true;
      ctx.som.aoBloquear();
      video.play().catch(() => {});
    }
  }

  /** Chamado também quando o cenário da sala acaba de carregar. */
  function aoMontar() {
    const c = ctx.mundo.cenario;
    c?.mostrarConsole?.(estado, nomeDe);
    c?.exibirJogo?.(video.srcObject ? video : null);
  }

  // ---------- o jogo, em quem carregou a ROM ----------

  function abrirIframe() {
    return new Promise((ok, falhar) => {
      const iframe = document.createElement("iframe");
      iframe.title = sala.nome;
      iframe.width = LARGURA;
      iframe.height = ALTURA;
      iframe.tabIndex = -1;
      iframe.src = "/emulador/";
      iframe.onload = () => (iframe.contentWindow?.consoleDaSala ? ok(iframe) : falhar(new Error("A página do emulador não abriu.")));
      $("modo-jogo").append(iframe);
      ajustarIframe();
    });
  }
  /** O jogo é sempre 640x480; em tela cheia ele é ampliado, sem mudar o que os outros recebem. */
  function ajustarIframe() {
    const f = $("modo-jogo").querySelector("iframe");
    if (f) f.style.transform = `translate(-50%, -50%) scale(${Math.min(innerWidth / LARGURA, innerHeight / ALTURA)})`;
  }
  addEventListener("resize", ajustarIframe);

  const erro = (texto) => ($("console-erro").textContent = texto);

  async function carregar(arquivos) {
    erro("");
    if (!arquivos.length) return;
    if (estado.dono && !souDono()) return erro(`${nomeDe(estado.dono)} já está com um jogo ligado.`);
    return sala.bios ? carregarDisco(arquivos) : carregarCartucho(arquivos[0]);
  }

  async function carregarCartucho(arquivo) {
    if (arquivo.size > MAX_ROM) return erro("Esse arquivo é grande demais para ser um jogo de cartucho.");
    let dados;
    try {
      dados = await arquivo.arrayBuffer();
    } catch {
      return erro("Não consegui ler esse arquivo.");
    }
    const cartucho = lerCartucho(new Uint8Array(dados), sala, arquivo.name);
    if (cartucho?.outro) return erro(`Este é um jogo de ${cartucho.outro.imita}. Vá à sala ${cartucho.outro.nome} para jogar.`);
    if (!cartucho) return erro(`Isso não parece um jogo de ${sala.imita}. Use um arquivo ${sala.extensoes.map((e) => `.${e}`).join(", ")} (ou um .zip com ele dentro).`);
    await rodar(arquivo.name, (janela) => ({
      rom: new janela.File([dados], cartucho.tipo === "zip" ? "jogo.zip" : `jogo.${cartucho.tipo}`), nome: cartucho.chave,
    }));
  }

  /** CDs e pacotes: vários arquivos e, às vezes, a BIOS, que fica guardada para as próximas vezes. */
  async function carregarDisco(arquivos) {
    const daqui = sala, nucleo = $("console-nucleo").value;
    let pronto;
    try {
      pronto = await prepararJogo(arquivos, daqui);
    } catch {
      return erro("Não consegui ler esses arquivos.");
    }
    if (pronto.bios) await guardarBios(daqui.id, pronto.bios);
    const bios = pronto.bios ?? (await biosGuardada(daqui.id));
    if (sala !== daqui) return;
    pintarBios(!!bios);
    if (pronto.erro) return erro(pronto.erro);
    if (!pronto.principal) return erro("A BIOS ficou guardada neste navegador. Agora escolha o jogo.");
    if (!bios && daqui.bios.exigida.includes(nucleo)) return erro(`Falta a BIOS do ${daqui.imita} (${daqui.bios.dica}). Selecione esse arquivo junto com o jogo; na próxima vez não precisa.`);
    await rodar(pronto.nome, (janela) => ({
      ...(pronto.zip ? { rom: new janela.File([pronto.arquivos[0].dados], "jogo.zip") } : { disco: pronto }),
      nome: pronto.principal.replace(/\.[^.]+$/, ""),
      bios: bios ? daqui.bios.arquivos.map((nome) => ({ nome, dados: bios })) : [],
    }));
  }

  async function rodar(arquivo, montar) {
    const jogo = arquivo.replace(/\.[^.]+$/, "").slice(0, MAX_NOME_JOGO);
    await desligarLocal();
    const meu = (local = { jogo, sala, estados: Array(sala.controles).fill(SOLTO), pronto: false });
    enviar("ligar", { jogo });
    pintar();
    try {
      meu.iframe = await abrirIframe();
      if (local !== meu) return meu.iframe.remove();
      const janela = meu.iframe.contentWindow;
      meu.api = janela.consoleDaSala;
      meu.api.volume(ctx.volume());
      const fluxo = await Promise.race([
        meu.api.ligar({ ...montar(janela), nucleo: $("console-nucleo").value }),
        new Promise((_, falhar) => setTimeout(() => falhar(new Error("demorou demais")), PRAZO_LIGAR)),
      ]);
      if (local !== meu) return;
      Object.assign(meu, { fluxo, pronto: true });
      for (const t of fluxo.getVideoTracks()) t.contentHint = "motion";
      meu.guardar = setInterval(() => meu.api.guardar(), 20_000);
      enviar("pronto");
      definirImagem(fluxo);
      sincronizarEnvios();
      $("d-console").close();
      // Quem ligou o jogo já senta com um controle na mão.
      if (meuControle() < 0 && podeJogar()) {
        const livre = estado.controles.indexOf(null);
        if (livre >= 0) enviar("pegar", { n: livre });
      }
    } catch (e) {
      console.warn("O jogo não ligou", e);
      if (local !== meu) return;
      desligar();
      erro(e.recusado ? motivo(meu.sala, e.faltam) : "O jogo não ligou. Tente com outro arquivo" + (meu.sala.nucleos.length > 1 ? " ou com o outro emulador, em “Opções”." : "."));
    }
    pintar();
  }

  /** O emulador abriu, mas recusou o jogo. `faltam` são os arquivos que ele procurou no pacote. */
  function motivo(console, faltam) {
    const daBios = faltam.filter((n) => /^(sp-|sp1|sm1|sfix|000-lo)/.test(n));
    if (faltam.length && daBios.length === faltam.length) return `O ${console.bios.dica} está incompleto ou é de outra versão: falta ${faltam.slice(0, 3).join(", ")}.`;
    if (faltam.length) return `Este pacote não serve para o emulador: falta ${faltam.slice(0, 3).join(", ")}. Ele precisa ser da versão do FinalBurn Neo.`;
    if (console.pacote) return "O emulador não conhece este jogo. O .zip precisa ter o nome original do pacote, como mslug.zip.";
    return `O emulador recusou este disco.${console.bios ? ` Selecione junto a BIOS (${console.bios.dica}) ou confira os arquivos.` : ""}`;
  }

  /** Para o jogo daqui. O progresso do cartucho fica guardado neste navegador. */
  async function desligarLocal() {
    const meu = local;
    if (!meu) return;
    local = null;
    clearInterval(meu.guardar);
    fecharEnvios();
    definirImagem(null);
    for (const t of meu.fluxo?.getTracks() ?? []) t.stop();
    if (meu.pronto) {
      meu.api.volume(0);
      meu.api.guardar();
      await new Promise((r) => setTimeout(r, 700)); // a gravação no navegador é assíncrona
    }
    meu.iframe?.remove();
  }
  function desligar() {
    enviar("desligar");
    desligarLocal();
  }
  addEventListener("pagehide", () => local?.api?.guardar());
  // Sem um gesto na página, o navegador segura o som do emulador.
  for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, () => local?.api?.retomarSom(), true);

  /** Passa para o emulador só o que mudou em um controle. */
  function aplicar(n, novo) {
    if (!local?.pronto) return;
    for (const [indice, valor] of diferencas(local.sala, local.estados[n], novo)) local.api.comando(n, indice, valor);
    local.estados[n] = novo;
  }

  // ---------- conexões do jogo: do dono para cada pessoa na sala ----------

  function fecharEnvios() {
    for (const e of envios.values()) {
      clearTimeout(e.prazo);
      e.pc.close();
    }
    envios.clear();
  }

  function sincronizarEnvios() {
    const publico = souDono() && local.pronto && naSala()
      ? [...pessoas].filter(([, p]) => p.avatar.dados.area === sala.area).map(([id]) => id) : [];
    for (const [id, e] of envios) {
      if (publico.includes(id)) continue;
      clearTimeout(e.prazo);
      e.pc.close();
      envios.delete(id);
    }
    for (const id of publico) if (!envios.has(id)) abrirEnvio(id);
    for (const e of envios.values()) limitar(e).catch(() => {});
  }

  async function abrirEnvio(id, tentativa = 0) {
    const envio = {};
    envios.set(id, envio);
    const pc = (envio.pc = new RTCPeerConnection({ iceServers: ctx.geloAgora(), bundlePolicy: "max-bundle" }));
    const valido = () => envios.get(id) === envio;
    // Uma mensagem atrasada não serve mais: a próxima traz o controle inteiro. Sem ordem na rede,
    // uma perda não segura as seguintes; as que chegam trocadas são descartadas aqui.
    const canal = pc.createDataChannel("controle", { ordered: false, maxRetransmits: 0 });
    canal.binaryType = "arraybuffer";
    canal.onmessage = ({ data }) => {
      const n = controleDe(estado, id); // cada um só mexe no controle que segura
      const novo = n < 0 ? null : desempacotar(data);
      if (!novo || !maisNova(novo.ordem, envio.ordem)) return;
      envio.ordem = novo.ordem;
      aplicar(n, novo);
    };
    for (const t of local.fluxo.getTracks()) {
      // Cada um no seu fluxo: juntos, o navegador atrasa a imagem para casar com o som.
      const s = pc.addTrack(t, new MediaStream([t]));
      if (t.kind === "video") envio.video = s;
    }
    pc.onicecandidate = ({ candidate }) => candidate && valido() && sinalizar(id, { candidato: candidate.toJSON() });
    pc.onconnectionstatechange = () => {
      clearTimeout(envio.prazo);
      const s = pc.connectionState;
      if (s === "connected") tentativa = 0;
      if (!["failed", "disconnected"].includes(s) || tentativa >= 5) return;
      envio.prazo = setTimeout(() => {
        if (!valido()) return;
        pc.close();
        abrirEnvio(id, tentativa + 1);
      }, s === "failed" ? 1500 : 5000);
    };
    try {
      const oferta = await pc.createOffer();
      await pc.setLocalDescription({ type: "offer", sdp: ativarEstereo(oferta.sdp) });
      if (valido()) sinalizar(id, { descricao: pc.localDescription.toJSON() });
    } catch (e) {
      if (valido()) console.warn("Falha ao oferecer o jogo", e);
    }
  }

  /** Jogo pede fluidez: se a rede apertar, cai a nitidez, não os quadros. Quem joga tem prioridade. */
  async function limitar(envio) {
    const s = envio.video;
    const p = s?.getParameters();
    if (!p?.encodings?.length) return;
    const joga = (id) => controleDe(estado, id) >= 0;
    const jogando = [...envios.keys()].filter(joga).length;
    const parte = UPLOAD / (envios.size + jogando); // quem joga leva duas partes
    const ativo = [...envios].some(([id, e]) => e === envio && joga(id));
    const kbps = Math.round(ativo ? Math.min(3500, parte * 2) : Math.min(2000, parte));
    const fps = ativo ? 60 : 30;
    if (p.encodings[0].maxBitrate === kbps * 1000 && p.encodings[0].maxFramerate === fps) return;
    Object.assign(p.encodings[0], { maxBitrate: kbps * 1000, maxFramerate: fps });
    p.degradationPreference = "maintain-framerate";
    await s.setParameters(p);
  }

  const sinalizar = (para, dados) => ctx.enviar({ t: "sinal", canal: "jogo", para, dados });

  function fecharRecepcao() {
    recebe?.pc?.close();
    recebe = null;
    if (!local) definirImagem(null);
  }

  /** Toda oferta abre uma conexão nova; as respostas e os candidatos seguem em ordem. */
  function receberSinal(de, dados) {
    fila = fila.then(() => processar(de, dados)).catch((e) => console.warn("Falha no sinal do jogo", e));
  }
  async function processar(de, { descricao, candidato }) {
    if (envios.has(de)) {
      const envio = envios.get(de);
      if (descricao?.type === "answer" && envio.pc.signalingState === "have-local-offer") {
        await envio.pc.setRemoteDescription({ type: "answer", sdp: comecarRapido(ativarEstereo(descricao.sdp), 2000) });
        await limitar(envio);
      } else if (candidato) await envio.pc.addIceCandidate(candidato);
      return;
    }
    if (de !== estado.dono || local || !naSala()) return;
    if (descricao?.type === "offer") {
      recebe?.pc.close();
      const pc = new RTCPeerConnection({ iceServers: ctx.geloAgora(), bundlePolicy: "max-bundle" });
      const r = (recebe = { pc, de, fluxo: new MediaStream() });
      pc.onicecandidate = ({ candidate }) => candidate && recebe === r && sinalizar(de, { candidato: candidate.toJSON() });
      pc.ondatachannel = ({ channel }) => {
        r.canal = channel;
        channel.onopen = () => (enviadoEm = 0);
      };
      pc.ontrack = ({ receiver, track }) => {
        suavizarRecepcao(receiver, 0); // sem folga: aqui o atraso incomoda mais que uma falha
        r.fluxo.addTrack(track);
      };
      await pc.setRemoteDescription({ type: "offer", sdp: ativarEstereo(descricao.sdp) });
      if (recebe === r) definirImagem(r.fluxo);
      const resposta = await pc.createAnswer();
      await pc.setLocalDescription({ type: "answer", sdp: ativarEstereo(resposta.sdp) });
      if (recebe === r) sinalizar(de, { descricao: pc.localDescription.toJSON() });
    } else if (candidato && recebe?.de === de) await recebe.pc.addIceCandidate(candidato);
  }

  // ---------- meu controle ----------

  const podeJogar = () => !ctx.controles.toque || lerGamepads().length > 0;

  function lerControle() {
    let botoes = 0, x = 0, y = 0;
    for (const c of teclas) {
      botoes |= sala.bit[sala.teclas[c]] ?? 0;
      if (sala.analogico && ANDAR[c]) [x, y] = [x + ANDAR[c][0], y + ANDAR[c][1]];
    }
    for (const pad of lerGamepads()) {
      const p = traduzir(sala, pad);
      botoes |= p.botoes;
      [x, y] = [x + p.x, y + p.y];
      if (pad.familia !== familia && (p.botoes || p.x || p.y)) usarFamilia(pad.familia);
    }
    const n = Math.max(1, Math.hypot(x, y));
    return { botoes, x: x / n, y: y / n };
  }

  /** As dicas mostram os botões do controle que a pessoa está usando. */
  function usarFamilia(nova) {
    familia = nova;
    pintar();
  }
  addEventListener("gamepadconnected", ({ gamepad }) => {
    usarFamilia(familiaDe(gamepad.id));
    const { nome } = FAMILIAS[familia];
    if (naSala()) ctx.avisar(`Controle ${nome ? `de ${nome} ` : ""}conectado.${meuControle() < 0 ? " Pegue um controle da sala para jogar." : ""}`);
  });
  addEventListener("gamepaddisconnected", () => {
    if (lerGamepads().length) return;
    usarFamilia(null);
    if (meuControle() >= 0) ctx.avisar("O controle desconectou. O teclado continua funcionando.");
  });

  function mandarControle(agora) {
    const n = meuControle();
    if (n < 0) return;
    const novo = document.querySelector("dialog[open]") ? SOLTO : lerControle();
    const mudou = diferencas(sala, enviado, novo).length > 0;
    if (local) {
      if (mudou) aplicar(n, novo);
      enviado = novo;
    } else if (recebe?.canal?.readyState === "open" && (mudou || agora - mudouEm < REPETIR || agora - enviadoEm > 100)) {
      recebe.canal.send(empacotar(novo, ++ordem));
      enviado = novo;
      enviadoEm = agora;
      if (mudou) mudouEm = agora;
    }
  }

  /** Entre um quadro e outro da sala, o controle físico continua sendo lido. */
  function vigiarPad() {
    const precisa = meuControle() >= 0 && lerGamepads().length > 0;
    if (precisa === !!leitor) return;
    if (!precisa) leitor = clearInterval(leitor);
    else leitor = setInterval(() => mandarControle(performance.now()), LER_PAD);
  }

  // ---------- medidor de atraso ----------

  /** Quadros por segundo do jogo, em quem o roda. */
  function medirJogo() {
    const quadros = local.api.emu?.gameManager?.functions.getFrameNum?.(), em = performance.now();
    const antes = leituraAnterior;
    leituraAnterior = { de: local, quadros, em };
    if (antes?.de !== local || !(quadros >= antes.quadros)) return null;
    return { quadros: Math.round(((quadros - antes.quadros) * 1000) / (em - antes.em)) };
  }

  /** Atraso que a distância acrescenta, em quem recebe: ida e volta na rede mais o preparo da imagem. */
  async function medirRecepcao() {
    const r = recebe, lista = [...(await r.pc.getStats()).values()];
    const v = lista.find((s) => s.type === "inbound-rtp" && s.kind === "video");
    const via = lista.find((s) => s.type === "transport")?.selectedCandidatePairId;
    const par = lista.find((s) => (via ? s.id === via : s.type === "candidate-pair" && s.nominated && s.state === "succeeded"));
    if (!v || par?.currentRoundTripTime === undefined || recebe !== r) return null;
    const agora = v.totalProcessingDelay === undefined ? [v.jitterBufferDelay, v.jitterBufferEmittedCount] : [v.totalProcessingDelay, v.framesDecoded];
    const antes = leituraAnterior;
    leituraAnterior = { de: r, agora };
    if (antes?.de !== r || !(agora[1] > antes.agora[1])) return null;
    const rede = Math.round(par.currentRoundTripTime * 1000);
    const imagem = Math.round(((agora[0] - antes.agora[0]) * 1000) / (agora[1] - antes.agora[1]) + 1000 / 60); // e um quadro até ela ser enviada
    return { rede, imagem, total: rede + imagem };
  }

  async function medirAtraso() {
    const mede = meuControle() >= 0 && estado.pronto && (local?.pronto || recebe);
    atraso = mede ? await (local ? medirJogo() : medirRecepcao()) : null;
    const p = $("console-atraso");
    p.hidden = !mede;
    if (!mede) return;
    let texto = "Medindo o atraso…", ruim = false;
    if (atraso?.total !== undefined) {
      ruim = atraso.total > 120;
      texto = `Atraso: ${atraso.total} ms${!ruim ? "" : atraso.rede > atraso.imagem ? " · a rede está lenta" : " · rede instável ou computador lento"}`;
    } else if (atraso) {
      ruim = atraso.quadros < 45; // jogos europeus rodam a 50
      texto = ruim ? `O jogo está lento neste computador (${atraso.quadros} quadros/s). Tente a tela cheia.` : `O jogo roda aqui, sem atraso de rede (${atraso.quadros} quadros/s)`;
    }
    p.textContent = texto;
    p.classList.toggle("ruim", ruim);
  }
  setInterval(() => medirAtraso().catch(() => {}), 1000);

  const daVez = (e) => meuControle() >= 0 && (e.code in sala.teclas || (sala.analogico && e.code in ANDAR)) && !e.ctrlKey && !e.metaKey && !e.altKey
    && !digitando(e.target) && !document.querySelector("dialog[open]");
  // Na captura, antes do resto do cinema: jogando, essas teclas são só do jogo.
  addEventListener("keydown", (e) => {
    if (!daVez(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    teclas.add(e.code);
    mandarControle(performance.now()); // na hora, sem esperar o próximo quadro da sala
  }, true);
  addEventListener("keyup", (e) => {
    if (!teclas.delete(e.code)) return;
    e.preventDefault();
    mandarControle(performance.now());
  }, true);
  addEventListener("blur", () => {
    teclas.clear();
    mandarControle(performance.now());
  });

  function pegar(n) {
    if (!podeJogar()) return ctx.avisar("No celular dá para assistir. Para jogar, ligue um controle Bluetooth e aperte um botão nele, ou use um computador.");
    if (estado.controles[n]) return ctx.avisar(`O controle ${n + 1} está com ${nomeDe(estado.controles[n])}.`);
    enviar("pegar", { n });
  }
  const largar = () => enviar("largar");

  // ---------- janela e barra ----------

  /** Teclas e botão físico de cada botão do console. */
  function pintarBotoes() {
    const rotulos = FAMILIAS[familia ?? "xbox"].botoes;
    const doPad = (nome) => sala.pad.filter(([, b]) => b === nome).map(([i]) => rotulos[i]).join(" ou ");
    const doTeclado = (nome) => Object.entries(sala.teclas).filter(([, b]) => b === nome).map(([c]) => nomeTecla(c)).join(" ou ");
    const linhas = [["Botão", "Teclado", familia ? FAMILIAS[familia].nome || "Seu controle" : "Xbox"]];
    if (!familia) linhas[0].push("PlayStation");
    if (sala.analogico) linhas.push(["Alavanca", "W A S D", "alavanca esquerda"]);
    for (const [nome] of sala.botoes) {
      const linha = [nome, doTeclado(nome), doPad(nome) || (nome.startsWith("C ") ? "alavanca direita" : "")];
      if (nome === "C baixo" || nome === "C esquerda") linha[2] += " ou alavanca direita";
      linhas.push(linha);
    }
    if (!familia) for (const l of linhas.slice(1)) l.push(l[2].split(" ou ").map((r) => FAMILIAS.ps.botoes[FAMILIAS.xbox.botoes.indexOf(r)] ?? r).join(" ou "));
    $("console-botoes").replaceChildren(...linhas.map((l, i) => {
      const tr = document.createElement("tr");
      tr.append(...l.map((texto, j) => Object.assign(document.createElement(i && j ? "td" : "th"), { textContent: texto, scope: i ? "row" : "col" })));
      return tr;
    }));
    const acoes = sala.botoes.map(([nome]) => nome).filter((nome) => !["Cima", "Baixo", "Esquerda", "Direita"].includes(nome) && !nome.startsWith("C "));
    const partes = familia ? acoes.map((nome) => `${doPad(nome).split(" ou ")[0]} = ${nome}`) : ["W A S D direcional", ...acoes.map((nome) => `${doTeclado(nome).split(" ou ")[0]} = ${nome}`)];
    if (sala.analogico) partes.push(familia ? "alavanca direita = C" : "setas = C");
    $("console-dica").textContent = partes.join(" · ");
  }

  /** Os cartões do menu de salas: controles em uso e o jogo ligado em cada console. */
  const salas = () => LISTA.map((c) => {
    const { dono, jogo, controles } = consoles[c.id];
    return {
      area: c.area, nome: c.nome, cor: c.cor, resumo: c.imita,
      linhas: [`${controles.filter(Boolean).length} de ${controles.length} controles em uso`, dono ? `Jogando ${jogo}` : "Nenhum jogo ligado"],
    };
  });

  function pintar() {
    if (!sala) {
      $("console-hud").hidden = true;
      return document.body.classList.remove("jogando-console");
    }
    const meu = !!local;
    const { dono, jogo, pronto, controles } = estado;
    $("console-estado").textContent = meu ? (local.pronto ? `Você está rodando ${local.jogo}.` : `Ligando ${local.jogo}…`)
      : dono ? `${nomeDe(dono)} ${pronto ? "está rodando" : "está ligando"} ${jogo}.` : "O console está desligado.";
    $("console-livre").hidden = !!dono && !meu;
    $("console-escolher").textContent = meu ? "Trocar de jogo" : "Escolher a ROM";
    $("console-escolher").disabled = meu && !local.pronto;
    $("console-reiniciar").hidden = !meu || !local.pronto;
    $("console-desligar").hidden = !meu;
    $("console-controles").replaceChildren(...controles.map((id, n) => {
      const b = document.createElement("button");
      b.type = "button";
      b.style.borderColor = CORES_CONTROLES[n];
      b.append(Object.assign(document.createElement("b"), { textContent: `Controle ${n + 1}` }),
        Object.assign(document.createElement("span"), { textContent: !id ? "livre" : id === eu.id ? "com você (devolver)" : `com ${nomeDe(id)}` }));
      b.disabled = !!id && id !== eu.id;
      b.onclick = () => {
        if (id === eu.id) return largar();
        pegar(n);
        if (estado.dono) $("d-console").close();
      };
      return b;
    }));
    pintarBotoes();
    const n = meuControle();
    $("console-hud").hidden = n < 0;
    document.body.classList.toggle("jogando-console", n >= 0);
    if (n >= 0) {
      $("console-vez").textContent = `Você está com o controle ${n + 1}${dono ? ` · ${jogo}` : " · nenhum jogo ligado"}`;
      $("console-vez").style.color = CORES_CONTROLES[n];
    }
  }

  /** Ao entrar em uma sala, a janela do console passa a falar dele. */
  function vestirJanela() {
    $("console-nome").textContent = sala.nome;
    const tipos = [...new Set([...sala.extensoes, "zip"])].map((e) => `.${e}`);
    $("console-rom").accept = tipos.join(",");
    $("console-rom").multiple = !!sala.bios;
    $("console-formatos").textContent = `Jogos de ${sala.imita}: ${tipos.join(", ").replace(/, ([^,]+)$/, " ou $1")}.`
      + (sala.disco ? " Se o disco tiver .cue e .bin, selecione todos de uma vez." : sala.pacote ? " Use o .zip como ele é, sem extrair e sem mudar o nome." : "");
    pintarBios(false);
    if (sala.bios) {
      const daqui = sala;
      biosGuardada(sala.id).then((b) => sala === daqui && pintarBios(!!b));
    }
    $("console-nucleo").replaceChildren(...sala.nucleos.map(([valor, nome]) => new Option(nome, valor)));
    $("console-opcoes").hidden = sala.nucleos.length < 2;
  }

  /** O que a pessoa precisa saber sobre a BIOS do console desta sala. */
  function pintarBios(guardada) {
    const p = $("console-bios"), { bios, nucleos, imita } = sala;
    p.hidden = !bios;
    if (!bios) return;
    p.textContent = guardada ? `A BIOS do ${imita} está guardada neste navegador.`
      : bios.exigida.length === nucleos.length ? `O ${imita} só liga com a BIOS dele (${bios.dica}). Na primeira vez, selecione esse arquivo junto com o jogo.`
        : `Se um jogo não abrir, selecione junto a BIOS do ${imita} (${bios.dica}).`;
  }

  function abrir() {
    $("console-erro").textContent = "";
    pintar();
    $("d-console").showModal();
  }
  $("console-escolher").onclick = () => $("console-rom").click();
  $("console-rom").onchange = (e) => {
    const arquivos = [...e.target.files];
    e.target.value = ""; // permite escolher o mesmo arquivo de novo
    carregar(arquivos);
  };
  $("console-reiniciar").onclick = () => {
    local?.api?.reiniciar();
    $("d-console").close();
  };
  $("console-desligar").onclick = desligar;
  $("console-abrir").onclick = abrir;
  $("console-largar").onclick = largar;
  $("console-cheia").onclick = () => ctx.telaCheia();

  // ---------- mensagens ----------

  function aoMudarEstado(novo) {
    const antes = estado;
    estado = novo;
    // Controle que mudou de mão volta ao repouso.
    novo.controles.forEach((id, n) => id !== antes.controles[n] && aplicar(n, SOLTO));
    const n = meuControle();
    if (n !== controleDe(antes, eu.id)) {
      teclas.clear();
      enviado = SOLTO;
      enviadoEm = 0;
      if (n >= 0) document.activeElement?.blur?.();
    }
    querControle = n;
    if (!local && (recebe?.de !== novo.dono || !novo.pronto)) fecharRecepcao();
    if (naSala() && novo.pronto && !antes.pronto) ctx.som.efeito("comecou");
    if (naSala() && antes.dono && !novo.dono && antes.dono !== eu.id) ctx.avisar(`O jogo acabou: ${nomeDe(antes.dono)} desligou o console ou saiu da sala.`);
    if (retomar && (!novo.dono || novo.dono === eu.id)) retomarJogo();
    sincronizarEnvios();
    pintar();
    aoMontar();
  }

  /** Depois de uma queda, volta a ser o dono e a segurar o mesmo controle. */
  function retomarJogo() {
    const { vaga } = retomar;
    retomar = null;
    if (local) {
      enviar("ligar", { jogo: local.jogo });
      if (local.pronto) enviar("pronto");
    }
    if (vaga >= 0 && naSala() && !estado.controles[vaga]) enviar("pegar", { n: vaga });
  }

  return {
    carregar, abrir, salas, pegar, largar, desligar, podeJogar, tocar, aoMontar, receberSinal,
    /** Lista de pessoas ou nomes mudou: refaz conexões e placas. */
    aoMudarGente() {
      ctx.pintarSalas();
      sincronizarEnvios();
      if (naSala()) {
        pintar();
        aoMontar();
      }
    },
    mensagem({ id, console: c }) {
      consoles[id] = c;
      if (id === sala?.id) aoMudarEstado(c);
      ctx.pintarSalas();
    },
    ocupado({ nome }) {
      desligarLocal();
      pintar();
      ctx.avisar(`${nome} ligou um jogo antes de você.`);
      $("d-console").close();
    },
    /** Estado de todos os consoles, ao entrar ou depois de uma queda de conexão. */
    estado(todos) {
      consoles = todos;
      const c = sala ? todos[sala.id] : novoConsole();
      const vaga = querControle, antigo = meuId;
      meuId = eu.id;
      fecharEnvios();
      fecharRecepcao();
      estado = novoConsole();
      retomar = null;
      if (local && c.dono && c.dono !== antigo) {
        desligarLocal();
        ctx.avisar("Enquanto você estava sem conexão, outra pessoa ligou um jogo.");
      }
      // Se o servidor ainda não percebeu a queda, o dono é a minha conexão antiga: espero ele soltar.
      if (local || vaga >= 0) retomar = { vaga };
      aoMudarEstado(c);
      if (retomar && !local) retomarJogo();
    },
    /** Sair da sala de um console desliga o jogo de quem o carregou. */
    aoMudarArea() {
      const nova = consoleDaArea(eu.area) ?? null;
      if (nova === sala) return;
      desligarLocal();
      fecharRecepcao();
      sala = nova;
      estado = sala ? consoles[sala.id] : novoConsole();
      querControle = -1;
      retomar = null;
      teclas.clear();
      enviado = SOLTO;
      if (sala) vestirJanela();
      pintar();
    },
    /** Uma mesa da sala: o que dá para fazer nela agora. */
    livre: (mesa) => mesa.jogo !== "controle" || !estado.controles[mesa.n],
    volume() {
      video.volume = ctx.volume();
      local?.api?.volume(ctx.volume());
    },
    atualizar() {
      vigiarPad();
      mandarControle(performance.now());
    },
    /** Jogando, a câmera se aproxima do telão. */
    filmar(camera, dt) {
      const metade = Math.tan((camera.fov * Math.PI) / 360);
      const longe = Math.max((TELAO.altura / 2 + 0.75) / metade, (TELAO.largura / 2 + 0.25) / (metade * camera.aspect));
      const alvo = [mesinhasDe(sala.controles)[meuControle()].x * 0.12, TELAO.y - 0.35, Math.min(6.8, TELAO.z + longe)];
      vista ??= camera.position.toArray();
      const k = 1 - Math.exp(-5 * dt);
      vista = vista.map((v, i) => v + (alvo[i] - v) * k);
      camera.position.set(...vista);
      camera.lookAt(TELAO.x, TELAO.y - 0.35, TELAO.z);
    },
    soltarCamera: () => (vista = null),
    get temImagem() { return !!video.srcObject; },
    get jogando() { return meuControle() >= 0; },
    get sala() { return sala; },
    get console() { return estado; },
    get local() { return local; },
    get recebe() { return recebe; },
    get envios() { return envios; },
    get atraso() { return atraso; },
  };
}
