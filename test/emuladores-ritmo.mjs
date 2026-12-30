// Pipoca 64 com duas pessoas: velocidade do jogo, quadros recebidos e atraso do botão à imagem.
// Rode sozinho: outros testes ao mesmo tempo disputam a placa de vídeo e mudam os números.
import { conferir, dormir, encerrar, entrar, ate } from "./apoio.mjs";
import { romDeTeste } from "./rom-teste.mjs";

const ana = await entrar("Ana", { area: "emu-n64", mic: false });
const bia = await entrar("Bia", { area: "emu-n64", mic: false });
await ate(ana, () => cine.pessoas.size === 1);
await ana.evaluate(() => cine.emulador.abrir());
await ana.setInputFiles("#console-rom", { name: "Teste.z64", mimeType: "application/octet-stream", buffer: romDeTeste() });
await ate(ana, () => cine.emulador.console.pronto, null, 40_000);
await bia.evaluate(() => cine.emulador.pegar(1));
await ate(bia, () => cine.emulador.jogando && document.getElementById("video-jogo").videoWidth > 0, null, 20_000);
// Na vida real cada um tem a sua placa de vídeo: em tela cheia, Bia quase não usa a daqui.
await bia.evaluate(() => document.getElementById("b-cheia").click());
await dormir(4000);
console.log("placa:", await ana.evaluate(() => { const g = cine.render.getContext(); return g.getParameter(g.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? g.RENDERER); }));

for (const cheia of [false, true]) {
  if (cheia) await ana.evaluate(() => document.getElementById("b-cheia").click());
  await dormir(1500);
  const [jogo, chega] = await Promise.all([
    ana.evaluate(async () => {
      const f = cine.emulador.local.api.emu.gameManager.functions, a = f.getFrameNum(), t = performance.now();
      await new Promise((r) => setTimeout(r, 4000));
      return Math.round(((f.getFrameNum() - a) * 1000) / (performance.now() - t));
    }),
    bia.evaluate(async () => {
      const ler = async () => [...(await cine.emulador.recebe.pc.getStats()).values()].find((s) => s.type === "inbound-rtp" && s.kind === "video").framesDecoded;
      const a = await ler();
      await new Promise((r) => setTimeout(r, 4000));
      return Math.round((await ler() - a) / 4);
    }),
  ]);
  const onde = cheia ? "dono em tela cheia" : "dono na sala 3D";
  conferir(`${onde}: o jogo roda na velocidade normal`, jogo >= 55, `${jogo} quadros por segundo`);
  conferir(`${onde}: a imagem recebida é fluida`, chega >= 25, `${chega} quadros por segundo`);
}
const medir = (p, n) => p.evaluate(async (n) => {
  const v = document.getElementById("video-jogo");
  const g = Object.assign(document.createElement("canvas"), { width: 64, height: 48 }).getContext("2d", { willReadFrequently: true });
  const claro = () => { g.drawImage(v, 0, 0, 64, 48); return g.getImageData(n % 2 ? 48 : 16, 12, 1, 1).data[0] > 180; };
  const lista = [];
  for (let i = 0; i < 9; i++) {
    const t = performance.now();
    dispatchEvent(new KeyboardEvent("keydown", { code: "KeyJ", bubbles: true, cancelable: true }));
    while (!claro() && performance.now() - t < 2000) await new Promise(requestAnimationFrame);
    lista.push(Math.round(performance.now() - t));
    dispatchEvent(new KeyboardEvent("keyup", { code: "KeyJ", bubbles: true }));
    await new Promise((r) => setTimeout(r, 400 + i * 13));
  }
  return lista.sort((a, b) => a - b)[4];
}, n);
// O cartucho de teste só lê os controles a cada 36 ms e guarda som na fila: parte do atraso é dele.
const [dono, convidada] = [await medir(ana, 0), await medir(bia, 1)];
conferir("atraso do botão à imagem", convidada < 250, `dono ${dono} ms, convidada ${convidada} ms`);
console.log("      medidor da convidada:", await bia.evaluate(() => JSON.stringify(cine.emulador.atraso)));
const espera = await bia.evaluate(async () => {
  let enviou;
  const { canal } = cine.emulador.recebe, enviar = canal.send.bind(canal);
  canal.send = (d) => { enviou ??= performance.now(); enviar(d); };
  const lista = [];
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 150 + i * 3));
    enviou = undefined;
    const t = performance.now();
    dispatchEvent(new KeyboardEvent(i % 2 ? "keyup" : "keydown", { code: "KeyJ", bubbles: true, cancelable: true }));
    lista.push(enviou - t);
  }
  return Math.max(...lista);
});
conferir("o botão sai na hora, sem esperar o quadro da sala", espera < 5, `${espera.toFixed(1)} ms no pior caso`);
await encerrar();
