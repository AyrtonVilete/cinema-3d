// Consoles no navegador. Quem carrega a ROM roda o jogo em um iframe isolado e manda imagem e
// som direto para quem está na sala; os outros mandam de volta só o estado dos seus controles.
import { suavizarRecepcao } from "./adaptador.js";
import { digitando } from "./controles.js";
import { CORES_CONTROLES, LISTA, MAX_NOME_JOGO, MAX_ROM, SOLTO, consoleDaArea, controleDe, desempacotar, diferencas, empacotar, lerCartucho, novoConsole, novosConsoles } from "./consoles.js";
import { FAMILIAS, familiaDe, lerGamepads, traduzir } from "./gamepad.js";
import { TELAO, mesinhasDe } from "./lugares.js";
import { ativarEstereo, comecarRapido } from "./malha.js";

const $ = (id) => document.getElementById(id);
const LARGURA = 640, ALTURA = 480;
const PRAZO_LIGAR = 60_000;
const UPLOAD = 16_000; // kbps divididos entre quem assiste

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
  let enviado = SOLTO, enviadoEm = 0;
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

  async function carregar(arquivo) {
    const erro = (texto) => ($("console-erro").textContent = texto);
    erro("");
    if (!arquivo) return;
    if (estado.dono && !souDono()) return erro(`${nomeDe(estado.dono)} já está com um jogo ligado.`);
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
    const jogo = arquivo.name.replace(/\.[^.]+$/, "").slice(0, MAX_NOME_JOGO);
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
      const rom = new janela.File([dados], cartucho.tipo === "zip" ? "jogo.zip" : `jogo.${cartucho.tipo}`);
      const fluxo = await Promise.race([
        meu.api.ligar({ rom, nome: cartucho.chave, nucleo: $("console-nucleo").value }),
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
      erro("O jogo não ligou. Tente com outro arquivo" + (meu.sala.nucleos.length > 1 ? " ou com o outro emulador, em “Opções”." : "."));
    }
    pintar();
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
    // Uma mensagem atrasada não serve mais: a próxima traz o controle inteiro.
    const canal = pc.createDataChannel("controle", { ordered: true, maxRetransmits: 0 });
    canal.binaryType = "arraybuffer";
    canal.onmessage = ({ data }) => {
      const n = controleDe(estado, id); // cada um só mexe no controle que segura
      const novo = n < 0 ? null : desempacotar(data);
      if (novo) aplicar(n, novo);
    };
    for (const t of local.fluxo.getTracks()) {
      const s = pc.addTrack(t, local.fluxo);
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

  /** Jogo pede fluidez: se a rede apertar, cai a nitidez, não os quadros. */
  async function limitar({ video: s }) {
    const p = s?.getParameters();
    if (!p?.encodings?.length) return;
    const kbps = Math.min(3500, UPLOAD / envios.size);
    const fps = envios.size > 4 ? 30 : 60;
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
      const r = (recebe = { pc, de });
      pc.onicecandidate = ({ candidate }) => candidate && recebe === r && sinalizar(de, { candidato: candidate.toJSON() });
      pc.ondatachannel = ({ channel }) => {
        r.canal = channel;
        channel.onopen = () => (enviadoEm = 0);
      };
      pc.ontrack = ({ receiver, streams }) => {
        suavizarRecepcao(receiver, 0); // sem folga: aqui o atraso incomoda mais que uma falha
        if (recebe === r) definirImagem(streams[0]);
      };
      await pc.setRemoteDescription({ type: "offer", sdp: ativarEstereo(descricao.sdp) });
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
    } else if (recebe?.canal?.readyState === "open" && (mudou || agora - enviadoEm > 100)) {
      recebe.canal.send(empacotar(novo));
      enviado = novo;
      enviadoEm = agora;
    }
  }

  const daVez = (e) => meuControle() >= 0 && (e.code in sala.teclas || (sala.analogico && e.code in ANDAR)) && !e.ctrlKey && !e.metaKey && !e.altKey
    && !digitando(e.target) && !document.querySelector("dialog[open]");
  // Na captura, antes do resto do cinema: jogando, essas teclas são só do jogo.
  addEventListener("keydown", (e) => {
    if (!daVez(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    teclas.add(e.code);
  }, true);
  addEventListener("keyup", (e) => {
    if (teclas.delete(e.code)) e.preventDefault();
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

  /** Menu de salas: quem está em cada uma, controles em uso e o jogo ligado. */
  function pintarSalas() {
    if (!$("d-salas").open) return;
    const foco = document.activeElement?.dataset?.sala;
    $("salas").replaceChildren(...LISTA.map((c) => {
      const { dono, jogo, controles } = consoles[c.id];
      const dentro = [...pessoas.values()].filter((p) => p.avatar.dados.area === c.area).length + (eu.area === c.area);
      const usados = controles.filter(Boolean).length;
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.sala = c.id;
      b.style.setProperty("--sala", c.cor);
      b.disabled = eu.area === c.area;
      const linha = (tag, textContent) => Object.assign(document.createElement(tag), { textContent });
      b.append(linha("b", c.nome), linha("small", c.imita),
        linha("strong", b.disabled ? `Você está aqui · ${dentro} ${dentro === 1 ? "pessoa" : "pessoas"}` : dentro ? `${dentro} ${dentro === 1 ? "pessoa" : "pessoas"} na sala` : "Vazia"),
        linha("span", `${usados} de ${controles.length} controles em uso`),
        linha("span", dono ? `Jogando ${jogo}` : "Nenhum jogo ligado"));
      b.onclick = () => ctx.irPara(c.area);
      return b;
    }));
    if (foco) $("salas").querySelector(`[data-sala="${foco}"]`)?.focus();
    $("salas-saguao").hidden = !naSala();
  }
  function abrirSalas() {
    ctx.controles.soltar();
    $("d-salas").showModal();
    pintarSalas();
    $("salas").querySelector("button:not(:disabled)")?.focus();
  }
  $("salas-saguao").onclick = () => ctx.irPara("saguao");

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
    $("console-rom").accept = [...sala.extensoes, "zip"].map((e) => `.${e}`).join(",");
    $("console-formatos").textContent = `Jogos de ${sala.imita}: ${sala.extensoes.map((e) => `.${e}`).join(", ")} ou .zip.`;
    $("console-nucleo").replaceChildren(...sala.nucleos.map(([valor, nome]) => new Option(nome, valor)));
    $("console-opcoes").hidden = sala.nucleos.length < 2;
  }

  function abrir() {
    $("console-erro").textContent = "";
    pintar();
    $("d-console").showModal();
  }
  $("console-escolher").onclick = () => $("console-rom").click();
  $("console-rom").onchange = (e) => {
    const [arquivo] = e.target.files;
    e.target.value = ""; // permite escolher o mesmo arquivo de novo
    carregar(arquivo);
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
    carregar, abrir, abrirSalas, pegar, largar, desligar, podeJogar, tocar, aoMontar, receberSinal,
    /** Lista de pessoas ou nomes mudou: refaz conexões e placas. */
    aoMudarGente() {
      pintarSalas();
      sincronizarEnvios();
      if (naSala()) {
        pintar();
        aoMontar();
      }
    },
    mensagem({ id, console: c }) {
      consoles[id] = c;
      if (id === sala?.id) aoMudarEstado(c);
      pintarSalas();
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
    atualizar: () => mandarControle(performance.now()),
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
  };
}
