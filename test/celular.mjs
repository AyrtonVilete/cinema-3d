// Espectador no celular: reprodução bloqueada, rede sem saída, codec e tela cheia.
// Uso: `npm run dev` em outro terminal e `node test/celular.mjs`.
import { join } from "node:path";
import { CAPTURAS, ate, conferir, dormir, encerrar, entrar, estado, navegador, quadrosNovos, sala, usarComputador } from "./apoio.mjs";

const opcoes = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2,
  userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36" };
const texto = (p) => p.evaluate(() => { const a = document.getElementById("aviso-filme"); return a.hidden ? "" : a.textContent; });

/** Entra pelo celular com um trecho de código que imita a restrição do aparelho. */
async function celular(nome, codigo, imitar, arg) {
  const original = navegador.newContext.bind(navegador);
  navegador.newContext = async (o) => {
    const c = await original(o);
    await c.addInitScript(imitar, arg);
    return c;
  };
  try {
    return await entrar(nome, { codigo, mic: false, opcoes });
  } finally {
    navegador.newContext = original;
  }
}
/** play() só funciona dentro de um toque; `mudoPode` libera o vídeo sem som (iOS e Android). */
const bloquearPlay = (mudoPode) => {
  const tocar = HTMLMediaElement.prototype.play;
  let liberado = false;
  addEventListener("click", (e) => { liberado = !!e.target.closest?.("#aviso-filme, #ativar-som"); setTimeout(() => (liberado = false), 50); }, true);
  HTMLMediaElement.prototype.play = function () {
    if (this.jaLiberado || liberado || (mudoPode && this.muted)) {
      if (liberado) this.jaLiberado = true;
      return tocar.call(this);
    }
    return Promise.reject(new DOMException("bloqueado", "NotAllowedError"));
  };
};

try {
  const codigo = `${sala}-cel`;
  const ana = await entrar("Ana", { codigo, tema: "piscina" });
  await usarComputador(ana);
  await ana.click("#comecar");
  await ate(ana, () => cine.palco.aoVivo);

  const livre = await celular("Livre", codigo, () => {});
  conferir("celular sem bloqueio recebe o filme", await ate(livre, () => document.getElementById("video").videoWidth > 0) && (await quadrosNovos(livre)).novos > 15);
  conferir("sem aviso quando está tudo bem", (await texto(livre)) === "");
  conferir("botão de tela cheia visível no toque", await livre.isVisible("#ver-cheia"));
  await livre.screenshot({ path: join(CAPTURAS, "celular-sala.png") });
  await livre.tap("#ver-cheia");
  await dormir(700);
  conferir("tela cheia por toque mostra o vídeo", await livre.evaluate(() => document.body.classList.contains("assistindo") && getComputedStyle(document.getElementById("modo-video")).opacity === "1"));
  await livre.screenshot({ path: join(CAPTURAS, "celular-tela-cheia.png") });
  await livre.tap("#b-cheia");
  await dormir(500);
  conferir("volta para a sala", !await livre.evaluate(() => document.body.classList.contains("assistindo")));
  await livre.context().close();

  const mudo = await celular("Muda", codigo, bloquearPlay, true);
  await ate(mudo, () => !document.getElementById("aviso-filme").hidden && /som/.test(document.getElementById("aviso-filme").textContent));
  conferir("som bloqueado: o filme passa mudo, com botão", /ligar o som/.test(await texto(mudo)) && (await quadrosNovos(mudo)).novos > 15, await texto(mudo));
  await mudo.screenshot({ path: join(CAPTURAS, "celular-sem-som.png") });
  await mudo.tap("#aviso-filme button");
  await dormir(500);
  conferir("o toque liga o som", await mudo.evaluate(() => { const v = document.getElementById("video"); return !v.muted && !v.paused; }) && (await texto(mudo)) === "");
  await mudo.context().close();

  const travado = await celular("Tita", codigo, bloquearPlay, false);
  await ate(travado, () => /Toque para assistir/.test(document.getElementById("aviso-filme").textContent));
  conferir("tudo bloqueado: pede um toque para assistir", /Toque para assistir/.test(await texto(travado)), await texto(travado));
  await travado.tap("#aviso-filme button");
  await dormir(800);
  conferir("o toque inicia filme e som", (await quadrosNovos(travado)).novos > 15 && !await travado.evaluate(() => document.getElementById("video").muted));
  // Uma ligação pausa o vídeo; ele precisa voltar sozinho.
  await travado.evaluate(() => document.getElementById("video").pause());
  await dormir(1200);
  conferir("volta a tocar depois de uma pausa do sistema", !await travado.evaluate(() => document.getElementById("video").paused));
  await travado.context().close();

  // Sem avisos de quadro (requestVideoFrameCallback mudo), a textura ainda atualiza.
  const semAviso = await celular("Rita", codigo, () => { HTMLVideoElement.prototype.requestVideoFrameCallback = () => 0; });
  await ate(semAviso, () => cine.cenario.texVideo);
  const versao = () => semAviso.evaluate(() => cine.cenario.texVideo.version);
  const v0 = await versao();
  await dormir(2000);
  conferir("telão 3D atualiza sem requestVideoFrameCallback", (await versao()) > v0 + 20, `${(await versao()) - v0} cópias`);
  await semAviso.context().close();

  // Aparelho que recebe os pacotes mas não abre o formato: pede o codec padrão.
  const outro = await celular("Olga", codigo, () => {
    for (const [n, valor] of [["videoWidth", 0], ["readyState", 0]]) {
      const real = Object.getOwnPropertyDescriptor(n === "videoWidth" ? HTMLVideoElement.prototype : HTMLMediaElement.prototype, n);
      Object.defineProperty(n === "videoWidth" ? HTMLVideoElement.prototype : HTMLMediaElement.prototype, n, { get() { return window.semImagem === false ? real.get.call(this) : valor; } });
    }
  });
  conferir("sem imagem: o transmissor volta ao codec padrão", await ate(ana, () => [...cine.malha.pares.values()].some((p) => p.adaptador?.semCodec), null, 25_000));
  await outro.context().close();

  // Operadora com CGNAT: nenhuma rota direta. Só "relay", sem TURN, imita isso.
  const preso = await celular("Nina", codigo, () => {
    const Real = RTCPeerConnection;
    window.RTCPeerConnection = class extends Real { constructor(c) { super({ ...c, iceTransportPolicy: "relay" }); } };
  });
  conferir("rede sem saída explica o problema", await ate(preso, () => /Wi-Fi/.test(document.getElementById("aviso-filme").textContent), null, 30_000), await texto(preso));
  await preso.screenshot({ path: join(CAPTURAS, "celular-sem-conexao.png") });
  conferir("oferece tentar de novo", await preso.isVisible("#aviso-filme button"));
  await preso.tap("#aviso-filme button");
  await dormir(500);
} catch (e) {
  estado.falhas++;
  console.log("FALHA o teste parou:", e.message);
}
await encerrar();
