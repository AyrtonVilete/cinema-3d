// Teste de ponta a ponta com navegadores reais (Chrome sem janela, mídia falsa).
// Uso: deixe `npm run dev` rodando e execute `npm test`. Capturas em test/capturas.
import { join } from "node:path";
import { request } from "node:http";
import {
  BASE, CAPTURAS, ate, conectados, conferir, coresNaTela, dormir, encerrar, entrar, errosDePagina, estado, estatisticas,
  navegador, quadrosNovos, sala, teletransportar, usarComputador,
} from "./apoio.mjs";

try {
  // ---------- presença e conexão ----------
  const ana = await entrar("Ana");
  const bia = await entrar("Bia <b>x</b>");
  conferir("as duas se veem na sala", await ate(ana, () => cine.pessoas.size === 1) && await ate(bia, () => cine.pessoas.size === 1));
  conferir("conexão ponto a ponto chega a connected", await conectados(ana, 1) && await conectados(bia, 1));

  await dormir(2500);
  const voz = await estatisticas(bia, "voz");
  conferir("áudio do microfone chega", voz.bytes > 0 && voz.energia > 0, `${voz.bytes} bytes, energia ${voz.energia.toFixed(4)}`);
  conferir("indicador de fala acende", await ate(bia, () => [...cine.pessoas.values()][0].avatar.falando, null, 8000));
  conferir("Opus negociado em estéreo", /stereo=1/.test(voz.fmtp ?? ""), voz.fmtp);

  // ---------- movimento e assentos ----------
  const zAntes = await ana.evaluate(() => cine.eu.pos.z);
  await ana.keyboard.down("w");
  await dormir(900);
  await ana.keyboard.up("w");
  const zDepois = await ana.evaluate(() => cine.eu.pos.z);
  conferir("W anda para a frente", zDepois < zAntes - 1, `${zAntes.toFixed(2)} -> ${zDepois.toFixed(2)}`);
  conferir("a outra pessoa vê o movimento", await ate(bia, (z) => Math.abs([...cine.pessoas.values()][0].avatar.grupo.position.z - z) < 0.1, zDepois));

  await teletransportar(ana, 3.25, -0.2);
  await ana.keyboard.down("w");
  await dormir(1200);
  await ana.keyboard.up("w");
  const preso = await ana.evaluate(() => cine.eu.pos.z);
  conferir("poltronas bloqueiam a passagem", preso > -1 && preso < -0.6, `z=${preso.toFixed(2)}`);

  await ana.keyboard.press("e");
  conferir("E senta na poltrona", await ate(ana, () => cine.eu.assento >= 0));
  const assento = await ana.evaluate(() => cine.eu.assento);
  conferir("a outra pessoa vê quem sentou", await ate(bia, (n) => [...cine.pessoas.values()][0].avatar.dados.assento === n, assento));
  await bia.evaluate((n) => cine.rede.enviar({ t: "sentar", n }), assento);
  await dormir(500);
  conferir("assento ocupado é recusado", await bia.evaluate(() => cine.eu.assento === -1));
  await teletransportar(bia, 0, 4.4, 0.55, -0.02);
  await dormir(900);
  await bia.screenshot({ path: join(CAPTURAS, "02-sala-acesa.png") });
  await ana.keyboard.press("e");
  conferir("E levanta", await ate(ana, () => cine.eu.assento === -1));

  // ---------- conversa e brincadeiras ----------
  await ana.keyboard.press("t");
  await ana.fill("#texto-chat", "<img src=x onerror=alert(1)> oi");
  await ana.keyboard.press("Enter");
  conferir("chat chega como texto puro", await ate(bia, () =>
    [...document.querySelectorAll("#mensagens p")].some((p) => p.textContent.includes("<img src=x"))
    && !document.querySelector("#mensagens img")));
  await bia.keyboard.press("1");
  conferir("reação aparece sobre o avatar", await ate(ana, () =>
    [...cine.pessoas.values()][0].avatar.temporarios.some((t) => t.userData.tipo === "emoji")));
  await teletransportar(bia, -6, 8.6, Math.PI / 2);
  await ate(bia, () => /lanchonete/i.test(document.getElementById("acao").textContent));
  await bia.keyboard.press("e");
  await bia.click('#comidas button:has-text("Pipoca")');
  await ate(ana, () => [...cine.pessoas.values()][0].avatar.dados.pipoca);
  await dormir(300);
  await bia.keyboard.press("p");
  conferir("pipoca arremessada aparece para a outra", await ate(ana, () => cine.cenario.pipocas.itens.length > 0));
  await bia.screenshot({ path: join(CAPTURAS, "03-pipoqueira.png") });

  // ---------- microfone ----------
  await ana.keyboard.press("m");
  conferir("M silencia e avisa os outros", await ana.evaluate(() => !cine.som.microfone.enabled)
    && await ate(bia, () => [...cine.pessoas.values()][0].avatar.dados.mudo));
  await ana.keyboard.press("m");
  await ana.keyboard.press("o");
  await ana.check("#ptt");
  await ana.click("#d-ajustes .fechar");
  const solto = await ana.evaluate(() => cine.som.microfone.enabled);
  await ana.keyboard.down("v");
  const segurando = await ana.evaluate(() => cine.som.microfone.enabled);
  await ana.keyboard.up("v");
  conferir("apertar para falar (V)", !solto && segurando && await ana.evaluate(() => !cine.som.microfone.enabled));

  // ---------- transmissão ----------
  await usarComputador(ana);
  await ana.screenshot({ path: join(CAPTURAS, "04-computador.png") });
  const saimo = await ana.evaluate(() => [...document.querySelectorAll("a.saimo")].map((a) => [a.href, a.target, a.rel].join(" ")));
  conferir("atalho do Saimo abre em outra aba, isolado", saimo.length === 2 && saimo.every((s) => s === "https://saimo-tv.com.br/home _blank noopener noreferrer") && await ana.isVisible("#comp-livre a.saimo"));
  conferir("botão de compartilhar aparece sem rolar", await ana.locator("#comecar").evaluate((b) => { const r = b.getBoundingClientRect(), d = b.closest("dialog").getBoundingClientRect(); return r.bottom <= d.bottom; }));
  await ana.click("#comecar");
  conferir("transmissão entra no ar", await ate(bia, () => cine.palco.aoVivo));
  await ate(bia, () => document.getElementById("video").videoWidth > 0);
  let q = await quadrosNovos(bia);
  conferir("quadros de vídeo chegam à espectadora", q.novos > 15, `${q.novos} quadros em 2 s, ${q.l}x${q.a}`);
  await teletransportar(bia, 0, 4.4, 0, 0.05);
  await dormir(1200);
  const [ceu, mar] = await coresNaTela(bia);
  conferir("o filme aparece na tela do cinema 3D", ceu[0] > 150 && ceu[0] > ceu[2] + 80 && mar[2] > mar[0] + 50 && mar[0] < 60, `céu ${ceu}, mar ${mar}`);
  conferir("apresentadora se vê sem som; espectadora com som", await ana.evaluate(() => document.getElementById("video").muted) && !q.som);
  const comSom = await ana.evaluate(() => cine.telaLocal.getAudioTracks().length);
  if (comSom) {
    await dormir(1500);
    const s = await estatisticas(bia, "som");
    conferir("áudio da aba chega", s.bytes > 0 && s.energia > 0.001, `${s.bytes} bytes, energia ${s.energia.toFixed(4)}`);
  } else console.log("AVISO a captura falsa não trouxe áudio; o som da tela não foi exercitado aqui");
  const limite = () => ana.evaluate(() => [...cine.malha.pares.values()][0].canais[1].sender.getParameters().encodings[0].maxBitrate);
  conferir("teto automático para 1 espectador", (await limite()) === 8_000_000, await limite());
  await ana.evaluate(() => {
    const s = document.getElementById("qualidade");
    s.value = "480p30";
    s.onchange();
  });
  await dormir(500);
  conferir("troca de qualidade ao vivo", (await limite()) === 1_200_000, await limite());

  await usarComputador(bia);
  conferir("trava: a outra vê o computador ocupado", await bia.isVisible("#comp-ocupado") && !(await bia.isVisible("#comecar")));
  await bia.click("#d-computador .fechar.secundario");
  await bia.evaluate(() => { cine.rede.enviar({ t: "apresentar" }); cine.rede.enviar({ t: "aovivo" }); cine.rede.enviar({ t: "parar" }); });
  await dormir(500);
  conferir("trava: servidor recusa quem força a mensagem", await ana.evaluate(() => cine.palco.id === cine.eu.id && cine.palco.aoVivo));

  // ---------- quem chega depois ----------
  const caio = await entrar("Caio", { mic: false });
  conferir("terceira pessoa, sem microfone, conecta com todas", await conectados(caio, 2));
  await ate(caio, () => document.getElementById("video").videoWidth > 0);
  q = await quadrosNovos(caio);
  conferir("quem chega depois recebe o vídeo", q.novos > 15, `${q.novos} quadros em 2 s`);

  await teletransportar(ana, 2.3, -0.2);
  await teletransportar(caio, -1.6, -0.2);
  await dormir(300);
  await ana.keyboard.press("e");
  await caio.keyboard.press("e");
  await teletransportar(bia, 0, 5, 0.02, 0.02);
  await dormir(3500);
  await ana.keyboard.press("6");
  await dormir(500);
  await bia.screenshot({ path: join(CAPTURAS, "05-sessao.png") });
  await caio.screenshot({ path: join(CAPTURAS, "06-vista-sentado.png") });
  await teletransportar(bia, 0.3, -8.6, Math.PI - 0.15, 0.12);
  await dormir(900);
  await bia.screenshot({ path: join(CAPTURAS, "07-plateia.png") });

  await bia.keyboard.press("f");
  await dormir(600);
  conferir("F mostra só o filme", await bia.evaluate(() => document.body.classList.contains("assistindo")
    && getComputedStyle(document.getElementById("modo-video")).opacity === "1"));
  await bia.screenshot({ path: join(CAPTURAS, "08-tela-cheia.png") });
  await bia.keyboard.press("f");

  // ---------- encerrar e reabrir ----------
  await ana.evaluate(() => cine.telaLocal.getVideoTracks()[0].dispatchEvent(new Event("ended")));
  conferir("parar pela barra do navegador libera o palco", await ate(bia, () => cine.palco.id === null));
  await ana.keyboard.press("e");
  await ate(ana, () => cine.eu.assento === -1);
  await usarComputador(ana);
  await ana.click("#comecar");
  await ate(bia, () => cine.palco.aoVivo && document.getElementById("video").videoWidth > 0);
  q = await quadrosNovos(bia);
  conferir("segunda transmissão funciona na mesma conexão", q.novos > 15, `${q.novos} quadros`);

  await ana.context().close();
  conferir("apresentadora sai e o palco é liberado", await ate(bia, () => cine.palco.id === null && cine.pessoas.size === 1));
  await usarComputador(bia);
  await bia.click("#comecar");
  await ate(caio, () => cine.palco.aoVivo && document.getElementById("video").videoWidth > 0);
  q = await quadrosNovos(caio);
  conferir("outra pessoa assume a transmissão", q.novos > 15, `${q.novos} quadros`);

  // ---------- reconexão ----------
  const idAntigo = await bia.evaluate(() => { const id = cine.eu.id; cine.rede.ws.close(); return id; });
  conferir("reconecta sozinha", await ate(bia, (id) => cine.eu.id !== id && cine.rede.ws?.readyState === 1, idAntigo));
  conferir("sem avatar fantasma após reconectar", await ate(caio, () => cine.pessoas.size === 1));
  conferir("conexão refeita", await conectados(caio, 1));
  await ate(caio, () => cine.palco.aoVivo && document.getElementById("video").videoWidth > 0);
  q = await quadrosNovos(caio);
  conferir("transmissão retomada após a queda", q.novos > 15, `${q.novos} quadros`);

  // ---------- reinício de ICE simultâneo ----------
  await Promise.all([bia, caio].map((p) => p.evaluate(() => [...cine.malha.pares.values()][0].pc.restartIce())));
  await dormir(2500);
  conferir("reinício de ICE dos dois lados se resolve", await conectados(bia, 1) && await conectados(caio, 1)
    && await caio.evaluate(() => [...cine.malha.pares.values()][0].pc.signalingState === "stable"));
  q = await quadrosNovos(caio);
  conferir("vídeo continua após o reinício de ICE", q.novos > 15, `${q.novos} quadros`);

  // ---------- celular ----------
  const celular = await entrar("Duda", { mic: false, opcoes: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } });
  await conectados(celular, 2);
  const j = await celular.locator("#joystick").boundingBox();
  const zc = await celular.evaluate(() => cine.eu.pos.z);
  await celular.mouse.move(j.x + j.width / 2, j.y + j.height / 2);
  await celular.mouse.down();
  await celular.mouse.move(j.x + j.width / 2, j.y + 4);
  await dormir(700);
  await celular.mouse.up();
  conferir("controle de toque anda", (await celular.evaluate(() => cine.eu.pos.z)) < zc - 0.8);
  await dormir(1500);
  await celular.screenshot({ path: join(CAPTURAS, "09-celular.png") });

  // ---------- queda da GPU ----------
  await teletransportar(caio, 0, 4.4, 0.3, 0.05);
  await caio.keyboard.press("e").catch(() => {});
  await dormir(500);
  estado.derrubandoGpu = true;
  await (await navegador.newBrowserCDPSession()).send("Browser.crashGpuProcess").catch(() => {});
  await dormir(5000);
  await teletransportar(caio, 0, 4.4, 0.3, 0.05);
  await dormir(800);
  const [ceu2, mar2] = await coresNaTela(caio);
  conferir("a cena volta depois de uma queda da GPU", ceu2[0] > 150 && mar2[2] > mar2[0] + 50, `céu ${ceu2}, mar ${mar2}`);
  await caio.screenshot({ path: join(CAPTURAS, "10-apos-queda-gpu.png") });

  // ---------- segurança do servidor ----------
  await testarServidor();
} catch (e) {
  estado.falhas++;
  console.log("FALHA o teste parou:", e.message);
}
await encerrar();

// Cliente WebSocket cru, para enviar o que o app nunca enviaria.
async function cru(codigo, entrada = { t: "entrar", nome: "Robô", cor: "#ffffff" }) {
  const ws = new WebSocket(`${BASE.replace("http", "ws")}/api/ws?sala=${codigo}`);
  const c = { ws, msgs: [], fechou: null, enviar: (m) => ws.send(typeof m === "string" ? m : JSON.stringify(m)) };
  ws.onmessage = (e) => c.msgs.push(e.data === "pong" ? { t: "pong" } : JSON.parse(e.data));
  ws.onclose = (e) => (c.fechou = e.code);
  await new Promise((r) => (ws.onopen = r));
  if (entrada) c.enviar(entrada);
  c.achar = async (t, ms = 2000) => {
    for (const fim = Date.now() + ms; Date.now() < fim; await dormir(20)) {
      const m = c.msgs.find((x) => x.t === t);
      if (m) return m;
    }
    return null;
  };
  return c;
}

function http(caminho, headers) {
  return new Promise((ok, erro) => {
    request(BASE + caminho, { headers }, (r) => { r.resume(); ok(r.statusCode); }).on("error", erro).end();
  });
}

async function testarServidor() {
  const cod = `${sala}-srv`;
  const a = await cru(cod, { t: "entrar", nome: "\u202eMal\u0000  <i>" + "x".repeat(50), cor: "red;}", acess: 99 });
  const bemA = await a.achar("bemvindo");
  const b = await cru(cod);
  const bemB = await b.achar("bemvindo");
  const pa = bemB.pessoas[0];
  conferir("servidor limpa nome, cor e acessório", [...pa.nome].length <= 20 && !/[\u0000-\u001f\u202e]/.test(pa.nome) && /^#/.test(pa.cor) && pa.acess === 0, JSON.stringify(pa.nome));
  conferir("token de sessão não vaza para os outros", !JSON.stringify(bemB.pessoas).includes(bemA.token));

  a.enviar({ t: "sinal", para: bemB.id, de: "falso", dados: { candidato: { candidate: "x", extra: "y" } } });
  const s = await b.achar("sinal");
  conferir("remetente do sinal não pode ser forjado", s?.de === bemA.id && !("extra" in s.dados.candidato));
  a.enviar({ t: "chat", id: bemB.id, nome: "Outro", texto: "z".repeat(900) });
  const c = await b.achar("chat");
  conferir("autor do chat vem do servidor e o texto é cortado", c?.id === bemA.id && c.texto.length === 300);

  const antes = b.msgs.length;
  for (const m of ["{", "null", "[]", { t: "mover", p: [1e999, 0], r: [0, 0] }, { t: "mover", p: "x" }, { t: "sentar", n: 9999 },
    { t: "reacao", e: "constructor" }, { t: "__proto__" }, { t: "sinal", para: bemB.id, dados: { descricao: { type: "x", sdp: 1 } } }]) a.enviar(m);
  await dormir(400);
  conferir("mensagens malformadas são descartadas", b.msgs.length === antes && a.fechou === null);

  b.msgs.length = 0;
  for (let i = 0; i < 40; i++) a.enviar({ t: "chat", texto: `spam ${i}` });
  await dormir(600);
  const n = b.msgs.filter((m) => m.t === "chat").length;
  conferir("limite de mensagens no chat", n > 0 && n <= 6, `${n} de 40 passaram`);

  b.msgs.length = 0;
  a.enviar("ping");
  conferir("sinal de vida respondido", !!(await a.achar("pong")));
  a.enviar(JSON.stringify({ t: "sinal", lixo: "x".repeat(70_000) }));
  await dormir(500);
  conferir("mensagem gigante derruba a conexão", a.fechou === 4008 && !!(await b.achar("saiu")), a.fechou);

  conferir("credenciais ICE exigem estar na sala", (await http(`/api/ice?sala=${cod}`)) === 401
    && (await http(`/api/ice?sala=${cod}`, { Authorization: "Bearer undefined" })) === 401
    && (await http(`/api/ice?sala=${cod}`, { Authorization: `Bearer ${bemB.token}` })) === 200);
  conferir("outra origem é recusada", (await http(`/api/ice?sala=${cod}`, { Origin: "https://malicioso.example" })) === 403);
  conferir("código inválido é recusado", (await http("/api/ws?sala=a")) === 400);

  const naoEntrou = await cru(cod, null);
  naoEntrou.enviar({ t: "chat", texto: "fantasma" });
  await dormir(300);
  conferir("quem não entrou não fala", !b.msgs.some((m) => m.texto === "fantasma"));

  const lot = `${sala}-lot`;
  const cheios = [];
  for (let i = 0; i < 10; i++) cheios.push(await cru(lot));
  await cheios[9].achar("bemvindo");
  const extra = await cru(lot);
  const erro = await extra.achar("erro");
  await dormir(200);
  conferir("11ª pessoa é recusada com aviso", !!erro && extra.fechou === 4001, erro?.texto);
  const volta = await cru(lot, { t: "entrar", nome: "Volta", retomar: (await cheios[0].achar("bemvindo")).token });
  conferir("quem reconecta retoma a própria vaga na sala cheia", !!(await volta.achar("bemvindo")));
  for (const x of [b, naoEntrou, volta, ...cheios]) x.ws.close();
}
