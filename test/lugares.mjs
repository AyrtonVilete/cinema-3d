// Saguão, bar (sinuca e cartas) e paintball, com duas pessoas.
import { join } from "node:path";
import { CAPTURAS, conferir, dormir, encerrar, entrar, ate, escolherEsporte, teletransportar } from "./apoio.mjs";

const ana = await entrar("Ana", { area: "saguao" });
const bia = await entrar("Bia", { area: "saguao" });
await ate(bia, () => cine.pessoas.size >= 1);
const acao = (p, t) => ate(p, (t) => { const a = document.getElementById("acao"); return !a.hidden && a.textContent.includes(t); }, t);
const foto = (p, n) => p.screenshot({ path: join(CAPTURAS, `lugar-${n}.png`) });
const area = (p) => p.evaluate(() => cine.eu.area);
const carregado = (p, a) => ate(p, (a) => cine.eu.area === a && cine.cenario?.tema === cine.mundo.tema && !document.getElementById("cortina").classList.contains("fechada"), a);

conferir("começa no saguão", await area(ana) === "saguao");
await teletransportar(ana, 0, 6, 0, 0.02);
await dormir(1200);
await foto(ana, "saguao");

async function atravessar(p, x, z, texto, destino) {
  await teletransportar(p, x, z, 0, 0);
  await acao(p, texto);
  await p.keyboard.press("e");
  return carregado(p, destino);
}
conferir("porta do bar", await atravessar(ana, -9.6, -1, "bar", "bar"));
await dormir(600);
conferir("quem ficou não vê quem saiu", await ate(bia, () => [...cine.pessoas.values()][0].avatar.grupo.visible === false));
conferir("o outro entra e os dois se veem", await atravessar(bia, -9.6, -1, "bar", "bar")
  && await ate(ana, () => [...cine.pessoas.values()][0].avatar.grupo.visible));
await teletransportar(ana, 0, 5.6, 0, -0.1);
await dormir(1000);
await foto(ana, "bar");

// Sinuca
for (const p of [ana, bia]) {
  await teletransportar(p, -4.2, 3, 0, -0.5);
  await acao(p, "sinuca");
  await p.keyboard.press("e");
  await p.click("#sinuca-botoes .principal");
  await ate(p, () => cine.jogos.mesaDeSinuca.jogadores.includes(cine.eu.id));
}
conferir("dois sentados na sinuca", await ate(ana, () => cine.jogos.mesaDeSinuca.jogadores.length === 2));
const antes = await ana.evaluate(() => JSON.stringify(cine.jogos.mesaDeSinuca.bolas));
await dormir(600);
await ana.mouse.move(640, 300);
await ana.mouse.down();
await ana.mouse.move(640, 440, { steps: 12 });
await dormir(500);
conferir("arrastar para baixo puxa o taco", await ana.evaluate(() => cine.jogos.sinuca3d.puxada > 0.6));
conferir("o outro vê o taco puxado", await ate(bia, () => cine.jogos.sinuca3d.taco.userData.vara.position.z > 0.3));
await foto(ana, "sinuca-puxando");
await foto(bia, "sinuca-visto");
await ana.mouse.up();
conferir("a tacada chega para os dois", await ate(bia, (a) => JSON.stringify(cine.jogos.mesaDeSinuca.bolas) !== a, antes));
await dormir(5000);
const bolas = (p) => p.evaluate(() => JSON.stringify(cine.jogos.mesaDeSinuca.bolas));
conferir("mesa igual nas duas telas", await bolas(ana) === await bolas(bia));
await foto(bia, "sinuca");
await bia.keyboard.press("c");
await dormir(900);
await foto(bia, "sinuca-cima");
for (const p of [ana, bia]) await p.keyboard.press("Escape");

// Cartas
for (const p of [ana, bia]) {
  await teletransportar(p, 4.4, 3.2, 0, -0.4);
  await acao(p, "cartas");
  await p.keyboard.press("e");
  await p.click("#cartas-botoes .principal");
  await ate(p, () => cine.jogos.mesaDeCartas.jogadores.some((j) => j.id === cine.eu.id));
}
await ana.getByRole("button", { name: "Começar partida" }).click();
conferir("cada um recebe 7 cartas", await ate(ana, () => cine.jogos.mesaDeCartas.mao.length === 7) && await ate(bia, () => cine.jogos.mesaDeCartas.mao.length === 7));
const vezDaAna = await ana.evaluate(() => cine.jogos.mesaDeCartas.vez === cine.eu.id);
const daVez = vezDaAna ? ana : bia;
const jogavel = daVez.locator("#cartas-mao .carta:not([disabled])").first();
if (await jogavel.count() && !(await jogavel.textContent()).startsWith("J")) await jogavel.click();
else {
  await daVez.getByRole("button", { name: "Comprar carta" }).click();
  await daVez.getByRole("button", { name: "Passar a vez" }).click();
}
conferir("a vez passa", await ate(daVez, () => cine.jogos.mesaDeCartas.vez !== cine.eu.id || cine.jogos.mesaDeCartas.mao.length !== 7));
await foto(daVez, "cartas");
for (const p of [ana, bia]) await p.keyboard.press("Escape");

// Paintball
for (const p of [ana, bia]) {
  await p.keyboard.press("l");
  await carregado(p, "saguao");
  await escolherEsporte(p, "arena");
}
await dormir(800);
await ana.keyboard.press("k");
conferir("a partida começa para os dois", await ate(ana, () => cine.eu.time !== null) && await ate(bia, () => cine.eu.time !== null));
const [ta, tb] = [await ana.evaluate(() => cine.eu.time), await bia.evaluate(() => cine.eu.time)];
conferir("times diferentes", ta !== tb);
// Frente a frente, num corredor sem barricadas.
await teletransportar(bia, 2.5, 1.5, Math.PI / 2, 0);
await teletransportar(ana, 7.5, 1.5, Math.PI / 2, -0.1);
await dormir(1200);
await foto(ana, "arena-mira");
await ana.keyboard.press("x");
conferir("o atingido sai de campo", await ate(bia, () => cine.eu.fora === true, null, 5000));
await dormir(700);
await foto(bia, "arena-saindo");
conferir("time vencedor: a partida acaba", await ate(ana, () => cine.eu.time === null) && await ate(bia, () => cine.eu.time === null && !cine.eu.fora));
conferir("a marca de tinta não trava o jogo", await ana.evaluate(() => !!cine.cenario.mancha));
await foto(ana, "arena");

// Voltar ao cinema
for (const p of [ana]) {
  await p.keyboard.press("l");
  await carregado(p, "saguao");
}
conferir("volta ao cinema", await atravessar(ana, 0, -7.6, "cinema", "cinema"));

await encerrar();
