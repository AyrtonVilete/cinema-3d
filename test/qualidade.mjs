// A qualidade escolhida chega de verdade? Mede quem envia e quem recebe, antes e depois do F.
// Uso: `npm run dev` em outro terminal e `node test/qualidade.mjs`.
import { join } from "node:path";
import { CAPTURAS, ate, conferir, dormir, encerrar, entrar, estado, navegador, sala, usarComputador } from "./apoio.mjs";

// "Filme" em 1080p60 cheio de detalhe: conteúdo simples esconderia o problema.
for (const c of navegador.contexts()) await c.close();
const filme = await (await navegador.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
await filme.setContent(`<title>Filme de Teste</title><style>body{margin:0;overflow:hidden}canvas{display:block}</style><canvas width=1920 height=1080></canvas><script>
  const g = document.querySelector("canvas").getContext("2d"), n = document.createElement("canvas"), h = n.getContext("2d");
  n.width = 2200; n.height = 1300;
  for (let i = 0; i < 9000; i++) { h.fillStyle = "hsl(" + Math.random() * 360 + " 60% " + (20 + Math.random() * 50) + "%)"; h.fillRect(Math.random() * 2200, Math.random() * 1300, 6 + Math.random() * 50, 6 + Math.random() * 50); }
  (function p(t) { requestAnimationFrame(p); g.drawImage(n, -140 + Math.sin(t / 700) * 130, -110 + Math.cos(t / 900) * 100); })(0);
</script>`);

const ler = async (p) => {
  const foto = () => p.evaluate(async () => {
    const v = [...(await [...cine.malha.pares.values()][0].pc.getStats()).values()].find((s) => s.type === "inbound-rtp" && s.kind === "video");
    return { l: v.frameWidth, a: v.frameHeight, q: v.framesDecoded, b: v.bytesReceived, t: v.timestamp };
  });
  const x = await foto();
  await dormir(4000);
  const y = await foto();
  return { tamanho: `${y.l}x${y.a}`, fps: Math.round(((y.q - x.q) * 1000) / (y.t - x.t)), mbps: +(((y.b - x.b) * 8) / (y.t - x.t) / 1000).toFixed(1) };
};
const escolher = (p, q) => p.evaluate((v) => { const s = document.getElementById("qualidade"); s.value = v; s.dispatchEvent(new Event("change")); }, q);

async function sessao(nome, q, { rede, semPlaca } = {}) {
  const codigo = `${sala}-${nome}`;
  const ana = await entrar("Ana", { codigo, mic: false, antes: semPlaca && (() => { navigator.mediaCapabilities.encodingInfo = async () => ({ supported: true, powerEfficient: false }); }) });
  if (rede) {
    const cdp = await ana.context().newCDPSession(ana);
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 40, downloadThroughput: -1, uploadThroughput: rede * 125_000, packetQueueLength: 100 });
  }
  await escolher(ana, q);
  const bia = await entrar("Bia", { codigo, mic: false });
  await usarComputador(ana);
  await ana.click("#comecar");
  await ate(bia, () => document.getElementById("video").videoWidth > 0);
  return { ana, bia, fechar: () => Promise.all([ana.context().close(), bia.context().close()]) };
}
const texto = (r) => `${r.tamanho} ${r.fps} fps ${r.mbps} Mbps`;

try {
  for (const semPlaca of [false, true]) {
    const s = await sessao(semPlaca ? "semplaca" : "boa", "1080p60", { semPlaca });
    const nome = `1080p60 ${semPlaca ? "sem usar a placa de vídeo" : "com o codec preferido"}`;
    await dormir(18_000);
    const antes = await ler(s.bia);
    conferir(`${nome}: chega em 1080p60`, antes.tamanho === "1920x1080" && antes.fps >= 50 && antes.mbps > 8, texto(antes));
    await s.bia.bringToFront();
    await s.bia.keyboard.press("i");
    await s.bia.keyboard.press("f");
    await dormir(3000);
    const depois = await ler(s.bia);
    conferir(`${nome}: igual em tela cheia`, depois.tamanho === "1920x1080" && depois.fps >= 50 && depois.mbps > 8, texto(depois));
    conferir("o medidor mostra o que chega", /Recebendo 1920x1080 · \d+ fps/.test(await s.bia.textContent("#medidor")), await s.bia.textContent("#medidor"));
    if (!semPlaca) {
      await s.bia.screenshot({ path: join(CAPTURAS, "medidor-tela-cheia.png") });
      await escolher(s.ana, "720p30");
      await dormir(5000);
      const menor = await ler(s.bia);
      conferir("trocar a qualidade no ar funciona", menor.tamanho === "1280x720" && menor.fps >= 27 && menor.fps <= 36, texto(menor));
      await escolher(s.ana, "1080p60");
      await dormir(9000);
      const volta = await ler(s.bia);
      conferir("e volta a 1080p60", volta.tamanho === "1920x1080" && volta.fps >= 50, texto(volta));
    }
    await s.fechar();
  }
  const fraca = await sessao("fraca", "1080p60", { rede: 3 });
  await dormir(18_000);
  const r = await ler(fraca.bia);
  conferir("upload de 3 Mbps: baixa a resolução e continua fluido", /^(1280x720|85[34]x480)$/.test(r.tamanho) && r.fps >= 45, texto(r));
  await fraca.fechar();
} catch (e) {
  estado.falhas++;
  console.log("FALHA o teste parou:", e.message);
}
await encerrar();
