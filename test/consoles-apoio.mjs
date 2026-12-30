// O que os testes de console dividem: controles imitados, leitura da cor do jogo e uma partida a dois.
import { ate, conferir } from "./apoio.mjs";
import { CONSOLES } from "../public/js/consoles.js";

export const XBOX = "Xbox 360 Controller (XInput STANDARD GAMEPAD)";
export const DUALSENSE = "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)";
export const DUALSHOCK = "Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)";

/** `cor()` do jogo na tela e `pad()`, que imita um controle físico. */
export async function preparar(p) {
  await p.evaluate(() => {
    const tela = Object.assign(document.createElement("canvas"), { width: 8, height: 8 }).getContext("2d", { willReadFrequently: true });
    window.cor = () => {
      const v = document.getElementById("video-jogo");
      if (!v.videoWidth) return "nada";
      tela.drawImage(v, 0, 0, 8, 8);
      const [r, g, b] = tela.getImageData(4, 4, 1, 1).data;
      const [R, G, B] = [r > 150, g > 150, b > 150];
      return R && G && B ? "branco" : R && G ? "amarelo" : R ? "vermelho" : G && !B ? "verde" : "azul";
    };
    /** Controle imitado: `botoes` apertados e quatro eixos. */
    window.pad = (id, botoes = [], axes = [0, 0, 0, 0]) => {
      const novo = { id, index: 0, connected: true, mapping: "standard", axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: botoes.includes(i), value: +botoes.includes(i) })) };
      const primeira = !window.meuPad;
      window.meuPad = novo;
      navigator.getGamepads = () => [window.meuPad, null, null, null];
      if (primeira) dispatchEvent(Object.assign(new Event("gamepadconnected"), { gamepad: novo }));
    };
  });
}
/** Abre a janela do console e escolhe os arquivos. */
export const escolher = async (p, arquivos) => {
  await p.evaluate(() => document.getElementById("d-console").open || cine.emulador.abrir());
  await p.setInputFiles("#console-rom", arquivos);
};
export const cor = (p, qual, ms = 6000) => ate(p, (q) => window.cor() === q, qual, ms);
export const ligar = async (p, arquivos) => {
  await escolher(p, arquivos);
  return await ate(p, () => cine.emulador.console.pronto, null, 30_000) && ate(p, () => cine.emulador.jogando);
};
export const ir = async (p, area) => {
  await p.evaluate((a) => cine.rede.enviar({ t: "area", a }), area);
  return ate(p, (a) => cine.eu.area === a && cine.cenario?.tema === cine.mundo.tema && !document.getElementById("cortina").classList.contains("fechada"), area);
};

/** Joga com os dois controles de uma sala: dono com Xbox, convidado com PlayStation. */
export async function partida(id, nome, dono, amigo, principal) {
  await amigo.evaluate(() => cine.emulador.pegar(1));
  await ate(amigo, () => cine.emulador.jogando);
  await dono.evaluate((i) => pad(i), XBOX);
  await amigo.evaluate((i) => pad(i), DUALSENSE);
  await dono.evaluate(([i, b]) => pad(i, [b]), [XBOX, principal]);
  const a = await cor(amigo, "branco");
  await dono.evaluate((i) => pad(i, [15]), XBOX);
  const b = await cor(amigo, "amarelo");
  await dono.evaluate((i) => pad(i), XBOX);
  conferir(`${nome}: controle de Xbox joga (botão e direcional)`, a && b && await cor(amigo, "azul"), [a, b].join());
  await amigo.evaluate(([i, b]) => pad(i, [b]), [DUALSENSE, principal]);
  const c = await cor(dono, "vermelho");
  await amigo.evaluate((i) => pad(i, [], [0.9, 0.05, 0, 0]), DUALSENSE);
  const d = await cor(dono, "verde");
  await amigo.evaluate((i) => pad(i), DUALSENSE);
  conferir(`${nome}: controle de PlayStation joga (botão e alavanca)`, c && d && await cor(dono, "azul"), [c, d].join());
  const [dicaXbox, dicaPs] = [await dono.textContent("#console-dica"), await amigo.textContent("#console-dica")];
  conferir(`${nome}: a dica mostra os botões de cada controle`, /Menu = Start/.test(dicaXbox) && /[✕○] = /.test(dicaPs) && /Options = Start/.test(dicaPs), dicaPs);
  const tecla = Object.entries(CONSOLES[id].teclas).find(([, b]) => b === ({ mega: "B", ps1: "✕" }[id] ?? "A"))[0];
  await dono.keyboard.down(tecla);
  conferir(`${nome}: o teclado continua valendo`, await cor(amigo, "branco"));
  await dono.keyboard.up(tecla);
}
