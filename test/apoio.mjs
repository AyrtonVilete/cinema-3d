// Ferramentas comuns aos testes: navegador, participantes e medições.
import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

export const BASE = process.env.BASE ?? "http://localhost:8787";
export const CAPTURAS = join(dirname(fileURLToPath(import.meta.url)), "capturas");
await mkdir(CAPTURAS, { recursive: true });

export const sala = `teste-${Math.random().toString(36).slice(2, 12)}`;
export const estado = { falhas: 0, derrubandoGpu: false };
export function conferir(nome, ok, detalhe = "") {
  if (!ok) estado.falhas++;
  console.log(`${ok ? "OK   " : "FALHA"} ${nome}${detalhe === "" ? "" : ` (${detalhe})`}`);
}
export const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

export const navegador = await chromium.launch({
  channel: "chrome",
  ignoreDefaultArgs: ["--mute-audio"], // mudo, o Chrome captura silêncio da aba
  // ...e --disable-audio-output evita que o teste toque nas caixas de som.
  args: [
    "--use-fake-device-for-media-stream", // microfone falso que apita
    "--disable-audio-output",
    "--auto-select-tab-capture-source-by-title=Filme de Teste", "--autoplay-policy=no-user-gesture-required",
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist",
  ],
});

// "Filme" em outra aba: animação colorida e um tom contínuo, capturados de verdade.
{
  const filme = await (await navegador.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await filme.setContent(`<title>Filme de Teste</title><style>body{margin:0}canvas{display:block}</style><canvas width=1280 height=720></canvas><script>
    const g = document.querySelector("canvas").getContext("2d");
    (function f(t) {
      requestAnimationFrame(f);
      const c = g.createLinearGradient(0, 0, 0, 720);
      c.addColorStop(0, "#f6a04d"); c.addColorStop(.55, "#e2566b"); c.addColorStop(.6, "#234f86"); c.addColorStop(1, "#0d2447");
      g.fillStyle = c; g.fillRect(0, 0, 1280, 720);
      g.fillStyle = "#ffe9b0"; g.beginPath(); g.arc(640, 330 + Math.sin(t / 900) * 40, 110, 0, 7); g.fill();
      for (let i = 0; i < 9; i++) { g.fillStyle = "rgba(255,226,170,.25)"; g.fillRect(440 + Math.sin(t / 300 + i) * 40, 440 + i * 30, 400, 7); }
    })(0);
    const a = new AudioContext(), o = a.createOscillator(), v = a.createGain(); v.gain.value = .2; o.connect(v).connect(a.destination); o.start();
  </script>`);
}

export const errosDePagina = [];
/** O antivírus Kaspersky injeta um script próprio nas páginas http; os avisos dele não são do cinema. */
const doAntivirus = (m) => /^https?:\/\/[\w.-]+\.kaspersky-labs\.com\//.test(m.location().url);
export async function entrar(nome, { mic = true, opcoes = {}, codigo = sala, tema, base = BASE, antes, area = "cinema" } = {}) {
  const ctx = await navegador.newContext({
    viewport: { width: 1280, height: 720 }, permissions: mic ? ["microphone"] : [], ...opcoes,
  });
  if (antes) await ctx.addInitScript(antes);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errosDePagina.push(`${nome}: ${e.stack?.split("\n").slice(0, 6).join(" ") ?? e.message}`));
  p.on("console", (m) => ["error", "warning"].includes(m.type()) && !doAntivirus(m) && !(estado.derrubandoGpu && /CONTEXT_LOST|Context Lost/i.test(m.text())) && errosDePagina.push(`${nome}: [${m.type()}] ${m.text()}`));
  await p.goto(`${base}/?sala=${codigo}&area=${area}`);
  await p.fill("#nome", nome);
  if (!mic) await p.uncheck("#com-mic");
  if (tema) await p.click(`#ambientes [data-tema=${tema}]`);
  if (nome === "Ana") await p.screenshot({ path: join(CAPTURAS, "01-entrada.png") });
  await p.click("#entrar");
  await p.waitForSelector("#barra", { timeout: 20_000 });
  await p.waitForFunction(() => cine.cenario?.tema === cine.mundo.tema);
  return p;
}

/** Espera uma condição na página; devolve se ela chegou a valer. */
export async function ate(p, fn, arg, ms = 15_000) {
  try {
    await p.waitForFunction(fn, arg, { timeout: ms, polling: 100 });
    return true;
  } catch {
    return false;
  }
}
export const conectados = (p, n) => ate(p, (n) => cine.malha.pares.size === n
  && [...cine.malha.pares.values()].every((x) => x.pc?.connectionState === "connected"), n, 25_000);
export const teletransportar = (p, x, z, yaw = 0, pitch = 0) => p.evaluate(([x, z, yaw, pitch]) => {
  cine.eu.pos = { x, z };
  Object.assign(cine.controles, { yaw, pitch });
}, [x, z, yaw, pitch]);

/** Do saguão, pela porta ESPORTES, até o esporte escolhido no menu. */
export async function escolherEsporte(p, area) {
  await teletransportar(p, 9.6, -1);
  await ate(p, () => { const a = document.getElementById("acao"); return !a.hidden && a.textContent.includes("esporte"); });
  await p.keyboard.press("e");
  await p.click(`#salas [data-sala=${area}]`);
  return ate(p, (a) => cine.eu.area === a && cine.cenario?.tema === cine.mundo.tema && !document.getElementById("cortina").classList.contains("fechada"), area);
}

/** Conta quadros de vídeo realmente decodificados durante um intervalo. */
export async function quadrosNovos(p, ms = 2000) {
  const ler = () => p.evaluate(() => {
    const v = document.getElementById("video");
    return { n: v.getVideoPlaybackQuality().totalVideoFrames, l: v.videoWidth, a: v.videoHeight, som: v.muted };
  });
  const a = await ler();
  await dormir(ms);
  const b = await ler();
  return { ...b, novos: b.n - a.n };
}
/** Desenha um quadro e lê a cor de dois pontos da tela do cinema na imagem final. */
export const coresNaTela = (p) => p.evaluate(() => {
  const { render, cenario, camera, cena } = cine;
  render.render(cena, camera);
  const c = Object.assign(document.createElement("canvas"), { width: render.domElement.width, height: render.domElement.height });
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(render.domElement, 0, 0);
  return [[-0.35, 0.4], [-0.35, -0.4]].map(([x, y]) => {
    const v = cenario.pontoDaTela(x, y).project(camera);
    return [...g.getImageData(((v.x + 1) / 2) * c.width, ((1 - v.y) / 2) * c.height, 1, 1).data].slice(0, 3);
  });
});
export async function usarComputador(p) {
  const c = await p.evaluate(() => ({ x: cine.mundo.tema.computador.x, z: cine.mundo.tema.computador.z, giro: cine.mundo.tema.computador.giro }));
  await teletransportar(p, c.x, c.z, c.giro);
  await ate(p, () => { const a = document.getElementById("acao"); return !a.hidden && /computador|Parar/.test(a.textContent); });
  await p.keyboard.press("e");
  await p.waitForSelector("#d-computador[open]");
}
export const estatisticas = (p, tipo) => p.evaluate(async (tipo) => {
  const par = [...cine.malha.pares.values()][0];
  const canal = { voz: 0, video: 1, som: 2 }[tipo];
  const r = [...(await par.canais[canal].receiver.getStats()).values()];
  const e = r.find((s) => s.type === "inbound-rtp") ?? {};
  const codec = r.find((s) => s.id === e.codecId) ?? {};
  return { bytes: e.bytesReceived ?? 0, energia: e.totalAudioEnergy ?? 0, fmtp: codec.sdpFmtpLine, mime: codec.mimeType };
}, tipo);

/** Fecha tudo e devolve o código de saída. */
export async function encerrar() {
  conferir("nenhum erro no console", errosDePagina.length === 0, [...new Set(errosDePagina)].slice(0, 12).join(" | "));
  await navegador.close();
  console.log(estado.falhas ? `\n${estado.falhas} falha(s).` : "\nTudo certo.");
  process.exit(estado.falhas ? 1 : 0);
}
