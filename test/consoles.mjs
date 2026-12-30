// Pipocão 8 bits, Super Pipoca e Mega Pipoca: menu de salas, um jogo por sala ao mesmo tempo e
// controles de Xbox e PlayStation (imitados com a identificação que os de verdade enviam).
import { join } from "node:path";
import { CAPTURAS, ate, conferir, dormir, encerrar, entrar, teletransportar } from "./apoio.mjs";
import { CONSOLES, diferencas, lerCartucho } from "../public/js/consoles.js";
import { familiaDe, traduzir } from "../public/js/gamepad.js";
import { romMega, romNes, romSnes } from "./roms-2d.mjs";
import { romDeTeste } from "./rom-teste.mjs";

const foto = (p, n) => p.screenshot({ path: join(CAPTURAS, `consoles-${n}.png`) });
const ROMS = { nes: ["Teste.nes", romNes()], snes: ["Teste.sfc", romSnes()], mega: ["Teste.md", romMega()], n64: ["Teste.z64", romDeTeste()] };
const arquivo = (id) => ({ name: ROMS[id][0], mimeType: "application/octet-stream", buffer: ROMS[id][1] });
const XBOX = "Xbox 360 Controller (XInput STANDARD GAMEPAD)";
const DUALSENSE = "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)";
const DUALSHOCK = "Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)";

// Regras, sem navegador.
for (const id of Object.keys(ROMS)) {
  const achados = Object.values(CONSOLES).map((c) => { const r = lerCartucho(new Uint8Array(ROMS[id][1]), c); return r?.tipo ? c.id : r?.outro.id; });
  conferir(`cartucho de ${id} é reconhecido em qualquer sala`, achados.every((a) => a === id), achados.join());
}
conferir("Xbox, DualSense, DualShock e genérico", [XBOX, DUALSENSE, DUALSHOCK, "Xbox Wireless Controller (Vendor: 045e Product: 0b13)", "USB Gamepad"].map(familiaDe).join() === "xbox,ps,ps,xbox,outro");
for (const c of Object.values(CONSOLES)) {
  const cobertos = (nomes) => c.botoes.every(([b]) => nomes.has(b));
  const doPad = new Set(c.pad.map(([, b]) => b));
  if (c.analogico) for (const b of ["C cima", "C direita"]) doPad.add(b); // ficam na alavanca direita
  const doTeclado = new Set(Object.values(c.teclas));
  conferir(`${c.nome}: todo botão tem tecla e botão no controle`, cobertos(doPad) && cobertos(doTeclado));
  const solto = { botoes: 0, x: 0, y: 0 };
  const alavanca = traduzir(c, { botoes: [], esquerda: [0.9, 0], direita: [0, 0] });
  conferir(`${c.nome}: a alavanca anda para a direita`, diferencas(c, solto, alavanca).some(([i, v]) => i === (c.analogico ? 16 : 7) && v > 0.8));
}

const [ana, bia, caio] = await Promise.all([["Ana", "emu-nes"], ["Bia", "emu-snes"], ["Caio", "saguao"]].map(([nome, area]) => entrar(nome, { area, mic: false })));
await ate(caio, () => cine.pessoas.size === 2);
for (const p of [ana, bia, caio]) {
  await p.evaluate(() => {
    const g = document.getElementById("grafico");
    g.value = "baixo";
    for (const e of ["input", "change"]) g.dispatchEvent(new Event(e, { bubbles: true }));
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
const cor = (p, qual, ms = 6000) => ate(p, (q) => window.cor() === q, qual, ms);
const ligar = async (p, id) => {
  await p.evaluate(() => cine.emulador.abrir());
  await p.setInputFiles("#console-rom", arquivo(id));
  return await ate(p, () => cine.emulador.console.pronto, null, 30_000) && ate(p, () => cine.emulador.jogando);
};
const ir = async (p, area) => {
  await p.evaluate((a) => cine.rede.enviar({ t: "area", a }), area);
  return ate(p, (a) => cine.eu.area === a && cine.cenario?.tema === cine.mundo.tema && !document.getElementById("cortina").classList.contains("fechada"), area);
};

// Dois jogos ao mesmo tempo, um em cada sala, e o menu contando tudo.
await ana.evaluate(() => cine.emulador.abrir());
await ana.setInputFiles("#console-rom", arquivo("snes"));
conferir("jogo de outro console: diz a sala certa", await ate(ana, () => /Super Nintendo.*Super Pipoca/.test(document.getElementById("console-erro").textContent)));
await foto(ana, "janela-8bits");
await ana.evaluate(() => document.getElementById("d-console").close());
conferir("liga um jogo em cada sala ao mesmo tempo", (await Promise.all([ligar(ana, "nes"), ligar(bia, "snes")])).every(Boolean));
await teletransportar(caio, -9.4, -5.6, Math.PI / 2, 0);
await ate(caio, () => !document.getElementById("acao").hidden);
await caio.keyboard.press("e");
const cartao = (id) => caio.evaluate((id) => document.querySelector(`#salas [data-sala=${id}]`)?.innerText ?? "", id);
conferir("o menu mostra pessoas, controles e jogo", /1 pessoa na sala[\s\S]*1 de 2 controles[\s\S]*Jogando Teste/.test(await cartao("nes")) && /Vazia[\s\S]*0 de 4/.test(await cartao("n64")), (await cartao("nes")).replaceAll("\n", " | "));
await bia.keyboard.press("Escape");
conferir("o menu muda na hora", await ate(caio, () => /0 de 2 controles/.test(document.querySelector("#salas [data-sala=snes]").innerText)));
await foto(caio, "menu");
await bia.evaluate(() => cine.emulador.pegar(0));
await caio.click("#salas [data-sala=nes]");
conferir("entra na sala escolhida e recebe só o jogo dela", await ate(caio, () => cine.eu.area === "emu-nes") && await cor(caio, "azul", 20_000) && await caio.evaluate((id) => cine.emulador.recebe.de === id, await ana.evaluate(() => cine.eu.id)));

/** Joga com os dois controles de uma sala: dono com Xbox, convidado com PlayStation. */
async function partida(id, nome, dono, amigo, principal) {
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
  const tecla = Object.entries(CONSOLES[id].teclas).find(([, b]) => b === (id === "mega" ? "B" : "A"))[0];
  await dono.keyboard.down(tecla);
  conferir(`${nome}: o teclado continua valendo`, await cor(amigo, "branco"));
  await dono.keyboard.up(tecla);
}
await partida("nes", "Pipocão 8 bits", ana, caio, 0);
await dormir(600);
await foto(caio, "8bits");
await ir(caio, "emu-snes");
conferir("ao trocar de sala, chega o outro jogo", await cor(caio, "azul", 20_000));
await partida("snes", "Super Pipoca", bia, caio, 1);
conferir("um jogo não interfere no outro", await ana.evaluate(() => cor()) === "azul" && await ana.evaluate(() => cine.emulador.console.pronto));

// Sair da sala desliga o jogo dali, e só o dali.
await ir(ana, "emu-mega");
conferir("quem ligou o jogo saiu: a sala fica livre", await ate(bia, () => cine.eu.area === "emu-snes" && cine.emulador.console.pronto) && await ate(ana, () => !cine.emulador.local && !document.querySelector("#modo-jogo iframe")));
conferir("Mega Pipoca liga", await ligar(ana, "mega"));
await ir(caio, "emu-mega");
await cor(caio, "azul", 20_000);
await partida("mega", "Mega Pipoca", ana, caio, 0);
const energia = await caio.evaluate(async () => {
  const ler = async () => [...(await cine.emulador.recebe.pc.getStats()).values()].find((s) => s.type === "inbound-rtp" && s.kind === "audio").totalAudioEnergy;
  const antes = await ler();
  await new Promise((r) => setTimeout(r, 1000));
  return (await ler()) - antes;
});
conferir("o som chega", energia > 0.0005, energia.toFixed(4));
await ana.evaluate(() => { document.getElementById("console-abrir").click(); document.querySelector("#d-console details:last-of-type").open = true; });
await dormir(400);
await foto(ana, "janela-mega");
await encerrar();
