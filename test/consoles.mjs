// Pipoca Station, Super Pipoca e Mega Pipoca: menu de salas, um jogo por sala ao mesmo tempo e
// controles de Xbox e PlayStation (imitados com a identificação que os de verdade enviam).
import { join } from "node:path";
import { CAPTURAS, ate, conferir, dormir, encerrar, entrar, teletransportar } from "./apoio.mjs";
import { DUALSENSE, DUALSHOCK, XBOX, cor, escolher, ir, ligar, partida, preparar } from "./consoles-apoio.mjs";
import { discoPs1 } from "./discos-teste.mjs";
import { CONSOLES, diferencas, lerCartucho } from "../public/js/consoles.js";
import { familiaDe, traduzir } from "../public/js/gamepad.js";
import { romMega, romSnes } from "./roms-2d.mjs";
import { romDeTeste } from "./rom-teste.mjs";

const foto = (p, n) => p.screenshot({ path: join(CAPTURAS, `consoles-${n}.png`) });
const ROMS = { snes: ["Teste.sfc", romSnes()], mega: ["Teste.md", romMega()], n64: ["Teste.z64", romDeTeste()] };
const solto = (name, buffer) => ({ name, mimeType: "application/octet-stream", buffer });
const arquivo = (id) => (id === "ps1" ? [solto("Teste.bin", discoPs1()), solto("Teste.cue", Buffer.from('FILE "Teste.bin" BINARY\n  TRACK 01 MODE2/2352\n    INDEX 01 00:00:00\n'))] : solto(...ROMS[id]));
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

const [ana, bia, caio] = await Promise.all([["Ana", "emu-ps1"], ["Bia", "emu-snes"], ["Caio", "saguao"]].map(([nome, area]) => entrar(nome, { area, mic: false })));
await ate(caio, () => cine.pessoas.size === 2);
for (const p of [ana, bia, caio]) {
  await preparar(p);
}
// Dois jogos ao mesmo tempo, um em cada sala, e o menu contando tudo.
await escolher(ana, arquivo("snes"));
conferir("jogo de outro console: diz a sala certa", await ate(ana, () => /Super Nintendo.*Super Pipoca/.test(document.getElementById("console-erro").textContent)));
await foto(ana, "janela-ps1");
await ana.evaluate(() => document.getElementById("d-console").close());
conferir("liga um jogo em cada sala ao mesmo tempo", (await Promise.all([ligar(ana, arquivo("ps1")), ligar(bia, arquivo("snes"))])).every(Boolean));
await teletransportar(caio, -9.4, -5.6, Math.PI / 2, 0);
await ate(caio, () => !document.getElementById("acao").hidden);
await caio.keyboard.press("e");
const cartao = (id) => caio.evaluate((id) => document.querySelector(`#salas [data-sala=emu-${id}]`)?.innerText ?? "", id);
conferir("o menu mostra pessoas, controles e jogo", /1 pessoa na sala[\s\S]*1 de 2 controles[\s\S]*Jogando Teste/.test(await cartao("ps1")) && /Vazia[\s\S]*0 de 4/.test(await cartao("n64")), (await cartao("ps1")).replaceAll("\n", " | "));
await bia.keyboard.press("Escape");
conferir("o menu muda na hora", await ate(caio, () => /0 de 2 controles/.test(document.querySelector("#salas [data-sala=emu-snes]").innerText)));
await foto(caio, "menu");
await bia.evaluate(() => cine.emulador.pegar(0));
await caio.click("#salas [data-sala=emu-ps1]");
conferir("entra na sala escolhida e recebe só o jogo dela", await ate(caio, () => cine.eu.area === "emu-ps1") && await cor(caio, "azul", 20_000) && await caio.evaluate((id) => cine.emulador.recebe.de === id, await ana.evaluate(() => cine.eu.id)));

await partida("ps1", "Pipoca Station", ana, caio, 0);
await dormir(600);
await foto(caio, "ps1");
await ir(caio, "emu-snes");
conferir("ao trocar de sala, chega o outro jogo", await cor(caio, "azul", 20_000));
await partida("snes", "Super Pipoca", bia, caio, 1);
conferir("um jogo não interfere no outro", await ana.evaluate(() => cor()) === "azul" && await ana.evaluate(() => cine.emulador.console.pronto));

// Sair da sala desliga o jogo dali, e só o dali.
await ir(ana, "emu-mega");
conferir("quem ligou o jogo saiu: a sala fica livre", await ate(bia, () => cine.eu.area === "emu-snes" && cine.emulador.console.pronto) && await ate(ana, () => !cine.emulador.local && !document.querySelector("#modo-jogo iframe")));
conferir("Mega Pipoca liga", await ligar(ana, arquivo("mega")));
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
