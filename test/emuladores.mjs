// Sala do Pipoca 64: porta, menu, ROM, quatro controles, imagem e som para todos, trocas e quedas.
import { join } from "node:path";
import { crc32 } from "node:zlib";
import { CAPTURAS, conferir, dormir, encerrar, entrar, ate, teletransportar } from "./apoio.mjs";
import { CONSOLE, mesinhasDe } from "../public/js/lugares.js";
import { romDeTeste } from "./rom-teste.mjs";

const MESINHAS = mesinhasDe(4);
const foto = (p, n) => p.screenshot({ path: join(CAPTURAS, `emuladores-${n}.png`) });
const rom = { name: "Pipoca Teste.z64", mimeType: "application/octet-stream", buffer: romDeTeste() };
/** Um .zip com um só arquivo, sem compressão. */
function zipar(nome, dados) {
  const n = Buffer.from(nome), comum = Buffer.alloc(26);
  comum.writeUInt16LE(20, 0);
  comum.writeUInt32LE(crc32(dados), 10);
  comum.writeUInt32LE(dados.length, 14);
  comum.writeUInt32LE(dados.length, 18);
  comum.writeUInt16LE(n.length, 22);
  const local = Buffer.concat([Buffer.from("PK\x03\x04"), comum, n, dados]);
  const central = Buffer.concat([Buffer.from("PK\x01\x02\x14\x00"), comum, Buffer.alloc(14), n]);
  const fim = Buffer.alloc(22);
  fim.write("PK\x05\x06", "latin1");
  fim.writeUInt16LE(1, 8);
  fim.writeUInt16LE(1, 10);
  fim.writeUInt32LE(central.length, 12);
  fim.writeUInt32LE(local.length, 16);
  return Buffer.concat([local, central, fim]);
}
const acao = (p, t) => ate(p, (t) => { const a = document.getElementById("acao"); return !a.hidden && a.textContent.includes(t); }, t);
const controles = (p) => p.evaluate(() => cine.emulador.console.controles);
/** Cor média de um quadrante da imagem que esta pessoa está vendo. */
const quadrante = (n) => {
  const v = document.getElementById("video-jogo");
  if (!v.videoWidth) return "sem imagem";
  const c = Object.assign(document.createElement("canvas"), { width: 64, height: 48 }), g = c.getContext("2d");
  g.drawImage(v, 0, 0, 64, 48);
  const [r, gr, b] = g.getImageData(n % 2 ? 48 : 16, n > 1 ? 36 : 12, 1, 1).data;
  return r > 180 && gr > 180 && b > 180 ? "branco" : r > 180 && gr > 180 ? "amarelo" : r + gr + b > 30 ? "parado" : "preto";
};
const cor = (p, n, esperado, ms) => ate(p, ([n, esperado]) => window.quadrante(n) === esperado, [n, esperado], ms);

// Regras do cartucho, sem navegador.
const { CONSOLES, lerCartucho, empacotar, desempacotar, maisNova } = await import("../public/js/consoles.js");
const ler = (b) => lerCartucho(b, CONSOLES.n64);
const z = new Uint8Array(rom.buffer), v = z.slice(), n = z.slice();
for (let i = 0; i < z.length; i++) [v[i], n[i]] = [z[i ^ 1], z[i ^ 3]];
conferir("as três ordens de bytes dão o mesmo jogo", ler(z).chave === ler(v).chave && ler(z).chave === ler(n).chave, ler(n).chave);
conferir("arquivo qualquer não é cartucho", ler(new Uint8Array(8192)) === null);
const ida = desempacotar(empacotar({ botoes: 5, x: -1, y: 0.5 }));
conferir("comando velho ou repetido é descartado, também na volta ao zero", maisNova(7, undefined) && maisNova(8, 7) && maisNova(2, 65_534) && !maisNova(7, 7) && !maisNova(6, 7) && !maisNova(65_534, 2));
conferir("o controle cabe em 6 bytes", ida.botoes === 5 && ida.x === -1 && Math.abs(ida.y - 0.5) < 0.01);

const ana = await entrar("Ana", { area: "saguao", mic: false });
await teletransportar(ana, -9.4, -5.6, Math.PI / 2, 0);
conferir("a porta aparece no saguão", await acao(ana, "emuladores"));
await dormir(500);
await foto(ana, "porta");
await ana.keyboard.press("e");
conferir("a porta pergunta em qual sala entrar", await ate(ana, () => document.getElementById("d-salas").open && document.querySelectorAll("#salas button").length === 6));
await ana.click("#salas [data-sala=emu-n64]");
conferir("a escolha leva à sala", await ate(ana, () => cine.eu.area === "emu-n64" && cine.cenario?.tema === cine.mundo.tema && !document.getElementById("cortina").classList.contains("fechada")));
const gente = [ana, ...(await Promise.all(["Bia", "Caio", "Duda", "Edu"].map((nome) => entrar(nome, { area: "emu-n64", mic: false }))))];
const [, bia, caio, duda, edu] = gente;
for (const p of gente) {
  await p.evaluate(`window.quadrante = ${quadrante}`);
  await p.evaluate(() => document.addEventListener("securitypolicyviolation", (e) => console.warn("CSP", e.sourceFile, e.lineNumber, e.target?.outerHTML?.slice(0, 160))));
}
await ate(ana, () => cine.pessoas.size === 4);
await teletransportar(ana, 0, 5.4, 0, -0.02);
await dormir(1000);
await foto(ana, "sala");

// Console e ROM.
await teletransportar(ana, CONSOLE.x, CONSOLE.z + 1.5, 0, -0.55);
conferir("dá para usar o console", await acao(ana, "Pipoca 64"));
await dormir(700);
await foto(ana, "console");
await ana.keyboard.press("e");
await ana.setInputFiles("#console-rom", { name: "foto.z64", mimeType: "image/png", buffer: Buffer.alloc(9000) });
conferir("arquivo errado é recusado com aviso", await ate(ana, () => /não parece/.test(document.getElementById("console-erro").textContent)));
await foto(ana, "janela");
await ana.setInputFiles("#console-rom", rom);
conferir("o jogo liga", await ate(ana, () => cine.emulador.console.pronto, null, 40_000));
conferir("quem ligou recebe o controle 1 e senta", await ate(ana, () => cine.emulador.console.controles[0] === cine.eu.id && cine.eu.assento === 0));
conferir("a imagem chega para os outros quatro", (await Promise.all([bia, caio, duda, edu].map((p) => cor(p, 0, "parado", 20_000)))).every(Boolean));

// Cada um pega um controle.
for (const [p, i] of [[bia, 1], [caio, 2], [duda, 3]]) {
  await teletransportar(p, MESINHAS[i].x, MESINHAS[i].z + 1.1, 0, -0.2);
  await acao(p, `controle ${i + 1}`);
  await p.keyboard.press("e");
  await ate(p, (i) => cine.emulador.console.controles[i] === cine.eu.id, i);
}
conferir("quatro pessoas, quatro controles", new Set(await controles(edu)).size === 4 && !(await controles(edu)).includes(null));
await edu.evaluate(() => cine.rede.enviar({ t: "console", acao: "pegar", n: 1 }));
conferir("controle ocupado é recusado", await ate(edu, () => /está com Bia/.test(document.getElementById("avisos").textContent)));
await dormir(900);
await foto(bia, "jogando");
await teletransportar(edu, 5.2, 4.6, 0.45, -0.08);
await dormir(900);
await foto(edu, "plateia");

// Quem joga recebe 60 quadros por segundo; quem só assiste, 30.
const limites = await ana.evaluate(() => [...cine.emulador.envios].map(([id, e]) => [cine.emulador.console.controles.includes(id), e.video.getParameters().encodings[0]]));
conferir("quem joga tem prioridade na imagem", limites.length === 4 && limites.every(([joga, { maxFramerate: f }]) => f === (joga ? 60 : 30))
  && Math.min(...limites.filter(([j]) => j).map(([, e]) => e.maxBitrate)) > limites.find(([j]) => !j)[1].maxBitrate, JSON.stringify(limites));
conferir("som e imagem viajam separados", await bia.evaluate(() => new Set([...cine.emulador.recebe.pc.remoteDescription.sdp.matchAll(/^a=msid:(\S+)/gm)].map((m) => m[1])).size === 2 && cine.emulador.recebe.fluxo.getTracks().length === 2));
conferir("o atraso aparece para quem joga à distância", await ate(bia, () => /^Atraso: \d+ ms/.test(document.getElementById("console-atraso").textContent)), await bia.textContent("#console-atraso"));
conferir("e a velocidade do jogo, para quem o roda", await ate(ana, () => /\d+ quadros\/s/.test(document.getElementById("console-atraso").textContent)), await ana.textContent("#console-atraso"));

// Comandos: cada um acende só o próprio quadrante, na tela de quem só assiste.
const jogadores = [ana, bia, caio, duda];
for (let i = 0; i < 4; i++) {
  await jogadores[i].keyboard.down("j");
  const acendeu = await cor(edu, i, "branco", 4000);
  const outros = await edu.evaluate((i) => [0, 1, 2, 3].every((k) => k === i || window.quadrante(k) === "parado"), i);
  await jogadores[i].keyboard.up("j");
  conferir(`controle ${i + 1}: A funciona e não mexe nos outros`, acendeu && outros && await cor(edu, i, "parado", 4000));
  await jogadores[i].keyboard.down("d");
  const andou = await cor(edu, i, "amarelo", 4000);
  await jogadores[i].keyboard.up("d");
  conferir(`controle ${i + 1}: direcional funciona`, andou && await cor(edu, i, "parado", 4000));
}
await Promise.all([bia, caio].map((p) => p.keyboard.down("j")));
conferir("dois ao mesmo tempo", await cor(edu, 1, "branco") && await cor(edu, 2, "branco"));
await Promise.all([bia, caio].map((p) => p.keyboard.up("j")));
conferir("jogando, a tecla D não anda nem abre nada", await bia.evaluate(() => cine.eu.assento === 1 && !document.querySelector("dialog[open]")));

// Controle USB ou Bluetooth, imitado: botão 0 é o A e o analógico anda.
const pad = (botoes, eixos) => caio.evaluate(([b, axes]) => {
  navigator.getGamepads = () => [{ connected: true, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: b.includes(i) })) }];
}, [botoes, eixos]);
await pad([0], [0, 0, 0, 0]);
const comA = await cor(edu, 2, "branco", 4000);
await pad([], [0.9, 0, 0, 0]);
conferir("controle USB joga", comA && await cor(edu, 2, "amarelo", 4000));
await pad([], [0, 0, 0, 0]);
conferir("controle USB solto volta ao repouso", await cor(edu, 2, "parado", 4000));

// Som
const energia = await edu.evaluate(async () => {
  const ler = async () => [...(await cine.emulador.recebe.pc.getStats()).values()].find((s) => s.type === "inbound-rtp" && s.kind === "audio").totalAudioEnergy;
  const antes = await ler();
  await new Promise((r) => setTimeout(r, 1000));
  return (await ler()) - antes;
});
conferir("o som do jogo chega", energia > 0.001, energia.toFixed(4));

// Tela cheia, para o dono e para quem recebe.
for (const [p, nome] of [[ana, "dono"], [bia, "convidada"]]) {
  await p.keyboard.press("f");
  await ate(p, () => document.body.classList.contains("assistindo"));
  await dormir(600);
  await foto(p, `cheia-${nome}`);
  await p.keyboard.down("j");
  conferir(`tela cheia: ${nome} continua jogando`, await cor(edu, nome === "dono" ? 0 : 1, "branco", 4000));
  await p.keyboard.up("j");
  await p.keyboard.press("f");
}

// Devolver, passar adiante e cair segurando um botão.
await duda.keyboard.press("Escape");
conferir("Esc devolve o controle e levanta", await ate(duda, () => cine.emulador.console.controles[3] === null && cine.eu.assento === -1));
await edu.evaluate(() => cine.emulador.pegar(3));
await ate(edu, () => cine.emulador.jogando);
await edu.keyboard.down("j");
conferir("outra pessoa assume o controle 4", await cor(duda, 3, "branco"));
await edu.evaluate(() => cine.rede.enviar({ t: "area", a: "saguao" }));
conferir("quem sai da sala solta o botão e o controle", await cor(duda, 3, "parado") && await ate(duda, () => cine.emulador.console.controles[3] === null));
conferir("no saguão, a imagem do jogo para", await ate(edu, () => cine.eu.area === "saguao" && !cine.emulador.temImagem));

// Dono perde a conexão com o servidor: o jogo continua o mesmo.
const antes = await ana.evaluate(() => cine.emulador.local.api.emu.gameManager.functions.getFrameNum());
const idAntigo = await ana.evaluate(() => { const { id } = cine.eu; cine.rede.ws.close(); return id; });
await ate(ana, (id) => cine.eu.id !== id, idAntigo);
conferir("queda do dono: o jogo e o controle voltam", await ate(ana, () => cine.emulador.console.dono === cine.eu.id && cine.emulador.console.pronto && cine.emulador.console.controles[0] === cine.eu.id, null, 20_000)
  && await ana.evaluate((q) => cine.emulador.local.api.emu.gameManager.functions.getFrameNum() > q, antes));
await ana.keyboard.down("j");
conferir("a imagem volta para os outros", await cor(bia, 0, "branco", 15_000));
await ana.keyboard.up("j");

// No celular dá para assistir, mas não para pegar um controle sem ter um de verdade.
await caio.context().close();
const fabi = await entrar("Fabi", { area: "emu-n64", mic: false, opcoes: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } });
await fabi.evaluate(`window.quadrante = ${quadrante}`);
conferir("quem entra no celular recebe o jogo em andamento", await cor(fabi, 0, "parado", 20_000));
await fabi.evaluate(() => cine.emulador.pegar(2));
conferir("no celular, explica por que não dá para jogar", await ate(fabi, () => /controle Bluetooth/.test(document.getElementById("avisos").textContent)) && (await controles(fabi))[2] === null);
await foto(fabi, "celular");
await fabi.evaluate(() => document.getElementById("b-cheia").click());
await dormir(700);
await foto(fabi, "celular-cheia");
await fabi.context().close();

// Trocar de jogo e desligar.
await ana.click("#console-abrir");
await ana.setInputFiles("#console-rom", { name: "Segundo Jogo.zip", mimeType: "application/zip", buffer: zipar("jogo.z64", Buffer.from(rom.buffer)) });
conferir("trocar por um jogo em .zip", await ate(bia, () => cine.emulador.console.jogo === "Segundo Jogo" && cine.emulador.console.pronto, null, 40_000) && await cor(bia, 1, "parado", 15_000));
await ana.click("#console-abrir");
await ana.click("#console-desligar");
conferir("desligar acaba o jogo para todos", await ate(bia, () => !cine.emulador.console.dono && !cine.emulador.temImagem));
conferir("o emulador sai da página", await ate(ana, () => !document.querySelector("#modo-jogo iframe")));
await encerrar();
