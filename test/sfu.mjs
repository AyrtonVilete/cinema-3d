// Caminho pelo servidor de vídeo, contra um SFU de mentira que fala o mesmo protocolo HTTP
// da Cloudflare e repassa mídia de verdade usando uma aba do Chrome.
// NÃO substitui um teste com o serviço real. Sobe o próprio Worker na porta 8798.
import { createServer } from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { ate, conectados, conferir, dormir, encerrar, entrar, errosDePagina, estado, navegador, quadrosNovos, sala, usarComputador } from "./apoio.mjs";

const TOKEN = "token-de-teste";
const base = "http://localhost:8798";
const pagina = await (await navegador.newContext()).newPage();
await pagina.evaluate(() => {
  const sessoes = {}, trilhas = {};
  let n = 0;
  const completo = (pc) => new Promise((r) => {
    const ver = () => pc.iceGatheringState === "complete" && r(pc.localDescription.sdp);
    pc.addEventListener("icegatheringstatechange", ver);
    ver();
    setTimeout(() => r(pc.localDescription.sdp), 1500);
  });
  window.sfu = {
    sessoes,
    nova() { const id = `s${++n}`; sessoes[id] = new RTCPeerConnection(); return id; },
    async publicar(id, sdp, lista) {
      const pc = sessoes[id];
      await pc.setRemoteDescription({ type: "offer", sdp });
      for (const t of lista) trilhas[`${id}/${t.trackName}`] = pc.getTransceivers().find((x) => x.mid === t.mid).receiver.track;
      await pc.setLocalDescription(await pc.createAnswer());
      return completo(pc);
    },
    async assinar(id, lista) {
      const pc = sessoes[id];
      for (const t of lista) {
        const trilha = trilhas[`${t.sessionId}/${t.trackName}`];
        if (!trilha) return null;
        pc.addTransceiver(trilha, { direction: "sendonly" });
      }
      await pc.setLocalDescription(await pc.createOffer());
      return completo(pc);
    },
    responder: (id, sdp) => sessoes[id].setRemoteDescription({ type: "answer", sdp }),
    derrubar: (id) => sessoes[id].close(),
  };
});

let pedidos = 0;
let quebrado = false;
const servidor = createServer(async (req, res) => {
  let corpo = "";
  for await (const c of req) corpo += c;
  const responder = (status, dados) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(dados));
  };
  pedidos++;
  if (req.headers.authorization !== `Bearer ${TOKEN}`) return responder(401, { errorCode: "nao_autorizado" });
  if (quebrado) return responder(500, { errorCode: "quebrado" });
  const [, id, acao] = req.url.match(/^\/apps\/app-de-teste\/sessions\/(\w+)(?:\/(.+))?$/) ?? [];
  const m = corpo ? JSON.parse(corpo) : {};
  try {
    if (id === "new") return responder(201, { sessionId: await pagina.evaluate(() => sfu.nova()) });
    if (acao === "tracks/new" && m.tracks[0].location === "local") {
      const sdp = await pagina.evaluate(([i, s, t]) => sfu.publicar(i, s, t), [id, m.sessionDescription.sdp, m.tracks]);
      return responder(200, { requiresImmediateRenegotiation: false, sessionDescription: { type: "answer", sdp }, tracks: m.tracks });
    }
    if (acao === "tracks/new") {
      const sdp = await pagina.evaluate(([i, t]) => sfu.assinar(i, t), [id, m.tracks]);
      return sdp ? responder(200, { requiresImmediateRenegotiation: true, sessionDescription: { type: "offer", sdp }, tracks: m.tracks })
        : responder(200, { tracks: [{ errorCode: "not_found_track_error", errorDescription: "trilha inexistente" }] });
    }
    if (acao === "renegotiate" && req.method === "PUT") {
      await pagina.evaluate(([i, s]) => sfu.responder(i, s), [id, m.sessionDescription.sdp]);
      return responder(200, {});
    }
  } catch (e) {
    return responder(500, { errorCode: "erro", errorDescription: e.message });
  }
  responder(404, { errorCode: "rota" });
});
await new Promise((r) => servidor.listen(0, "127.0.0.1", r));

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const dados = await mkdtemp(join(tmpdir(), "cine-sfu-"));
const worker = spawn(process.execPath, [
  join(raiz, "node_modules/wrangler/bin/wrangler.js"), "dev", "--port", "8798", "--inspector-port", "9339", "--persist-to", dados,
  "--var", `SFU_URL:http://127.0.0.1:${servidor.address().port}`, "SFU_APP_ID:app-de-teste", `SFU_APP_TOKEN:${TOKEN}`,
], { cwd: raiz, env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" }, stdio: ["ignore", "pipe", "pipe"] });
let registro = "";
for (const s of [worker.stdout, worker.stderr]) s.on("data", (d) => (registro += d));

const enviandoDireto = (p) => p.evaluate(() => [...cine.malha.pares.values()].filter((x) => x.canais?.[1].sender.track).length);
try {
  let pronto = false;
  for (let i = 0; i < 60 && !pronto; i++) {
    pronto = !!(await fetch(base).catch(() => null));
    if (!pronto) await dormir(1000);
  }
  if (!pronto) throw new Error(`o Worker de teste não subiu: ${registro.slice(-600)}`);
  const codigo = `${sala}-sfu`;
  const chamar = (acao, token) => fetch(`${base}/api/sfu/${acao}?sala=${codigo}`, {
    method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {}, body: "{}",
  }).then((r) => r.status);
  conferir("rotas do SFU exigem entrar na sala", (await chamar("assistir")) === 401 && (await chamar("publicar", crypto.randomUUID())) === 401);

  const ana = await entrar("Ana", { codigo, base });
  const bia = await entrar("Bia", { codigo, base, mic: false });
  await conectados(ana, 1);
  await usarComputador(ana);
  await ana.click("#comecar");
  await ate(bia, () => document.getElementById("video").videoWidth > 0);
  conferir("com 1 espectador fica na conexão direta", !await ana.evaluate(() => !!cine.publicando));
  const caio = await entrar("Caio", { codigo, base, mic: false });
  conferir("com 2 espectadores todos passam para o servidor", await ate(bia, () => cine.viaSfu) && await ate(caio, () => cine.viaSfu));
  await dormir(2500);
  conferir("o envio direto do filme para", (await enviandoDireto(ana)) === 0, await enviandoDireto(ana));
  const [q1, q2] = [await quadrosNovos(bia), await quadrosNovos(caio)];
  conferir("o filme passa pelo servidor", q1.novos > 15 && q2.novos > 15, `${q1.novos} e ${q2.novos} quadros`);
  const duda = await entrar("Duda", { codigo, base, mic: false });
  conferir("quem chega depois também usa o servidor", await ate(duda, () => cine.viaSfu) && (await quadrosNovos(duda)).novos > 15);
  conferir("espectador não consegue publicar", (await chamar("publicar", await bia.evaluate(() => cine.rede.token))) === 403);

  // Quem não consegue conexão direta (4G com CGNAT) recebe mesmo assim.
  const nina = await entrar("Nina", { codigo, base, mic: false, antes: () => {
    const Real = RTCPeerConnection;
    window.RTCPeerConnection = class extends Real {
      constructor(c) { super(/sfu\.js/.test(new Error().stack) ? c : { ...c, iceTransportPolicy: "relay" }); }
    };
  } });
  conferir("sem conexão direta, o filme chega pelo servidor", await ate(nina, () => cine.viaSfu) && (await quadrosNovos(nina)).novos > 15);
  await dormir(1200);
  conferir("e nenhum aviso de rede aparece", await nina.isHidden("#aviso-filme"));
  await nina.context().close();

  // Servidor cai no meio do filme: todos voltam para a conexão direta.
  quebrado = true;
  await pagina.evaluate(() => Object.keys(sfu.sessoes).forEach((i) => sfu.derrubar(i)));
  const trio = [bia, caio, duda];
  conferir("queda do servidor devolve todos à conexão direta", (await Promise.all(trio.map((p) => ate(p, () => !cine.viaSfu, null, 40_000)))).every(Boolean));
  await dormir(4000);
  const volta = await Promise.all(trio.map((p) => quadrosNovos(p)));
  conferir("o filme continua pela conexão direta", volta.every((q) => q.novos > 15), volta.map((q) => q.novos).join(", "));

  // Servidor recusando desde o começo: a transmissão nem percebe.
  await usarComputador(ana);
  await ana.click("#parar");
  await ana.evaluate(() => document.getElementById("d-computador").close());
  conferir("encerra a transmissão", await ate(bia, () => cine.palco.id === null));
  await usarComputador(ana);
  await ana.click("#comecar");
  await ate(bia, () => cine.palco.aoVivo && document.getElementById("video").videoWidth > 0);
  await dormir(3000);
  const q = await quadrosNovos(bia);
  conferir("servidor fora do ar: a conexão direta segue normal", q.novos > 15 && !await bia.evaluate(() => cine.viaSfu), `${q.novos} quadros`);
  // Respostas 502/409 fazem parte destes cenários de falha.
  for (let i = errosDePagina.length; i--;) if (/status of (502|409)/.test(errosDePagina[i])) errosDePagina.splice(i, 1);
  console.log("      pedidos ao SFU de mentira:", pedidos);
} catch (e) {
  estado.falhas++;
  console.log("FALHA o teste parou:", e.message);
} finally {
  for (const c of navegador.contexts()) await c.close();
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(worker.pid), "/T", "/F"]);
  else worker.kill();
  servidor.close();
  await dormir(800);
  await rm(dados, { recursive: true, force: true }).catch(() => {});
}
await encerrar();
