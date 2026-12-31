// Dardos, boliche, basquete, futebol, queimada e pega-pega, com duas pessoas.
import { join } from "node:path";
import { CAPTURAS, conferir, dormir, encerrar, entrar, ate, escolherEsporte, teletransportar } from "./apoio.mjs";

const foto = (p, n) => p.screenshot({ path: join(CAPTURAS, `mini-${n}.png`) });
const carregado = (p, a) => ate(p, (a) => cine.eu.area === a && cine.cenario?.tema === cine.mundo.tema && !document.getElementById("cortina").classList.contains("fechada"), a);
const porta = async (p, x, z, texto, destino) => {
  await teletransportar(p, x, z);
  await ate(p, (t) => { const a = document.getElementById("acao"); return !a.hidden && a.textContent.includes(t); }, texto);
  await p.keyboard.press("e");
  return carregado(p, destino);
};
const ambos = async (f) => { for (const p of [ana, bia]) await f(p); };

const ana = await entrar("Ana", { area: "saguao" });
const bia = await entrar("Bia", { area: "saguao" });
await teletransportar(ana, 0, 7.5, 0, 0.05);
await dormir(1200);
await foto(ana, "saguao");

async function arremesso(p, forca = 0.6, dx = 0, dy = 0) {
  await p.mouse.move(640 + dx * 384, 360 - dy * 216);
  await p.mouse.down();
  await p.waitForFunction((f) => Math.abs(document.getElementById("barra-arremesso").value - f) < 0.03, forca, { polling: "raf" });
  await p.mouse.up();
}
async function jogar(jogo, x, z, texto) {
  await teletransportar(ana, x, z);
  await ate(ana, (t) => { const a = document.getElementById("acao"); return !a.hidden && a.textContent.includes("Jogar " + t); }, jogo);
  await dormir(300);
  await ana.keyboard.press("e");
  await dormir(500);
  await arremesso(ana, 0.6, jogo === "boliche" ? 0.14 : 0);
  conferir(`${jogo}: o placar chega para os dois`, await ate(bia, (j) => Object.values(cine.jogos && cine.arremesso.placares[j]).some((f) => f.jogadas.length === 1), jogo));
  await dormir(jogo === "boliche" ? 1400 : jogo === "basquete" ? 650 : 700);
  await foto(ana, jogo);
  await dormir(2500);
  await ana.keyboard.press("Escape");
}

await ambos((p) => porta(p, -9.6, -1, "bar", "bar"));
await jogar("dardos", 7.7, -3.6, "dardos");
await ambos(async (p) => { await p.keyboard.press("l"); await carregado(p, "saguao"); });
conferir("porta dos esportes leva ao boliche", (await escolherEsporte(ana, "diversao")) && (await escolherEsporte(bia, "diversao")));
await teletransportar(ana, 0, 5, 0, -0.1);
await dormir(900);
await foto(ana, "diversao");
await jogar("boliche", -4.5, 3.8, "boliche");
await jogar("basquete", 4.5, 1.3, "basquete");

// A porta de saída abre o mesmo menu: dá para ir direto a outro esporte ou voltar ao saguão.
await teletransportar(ana, 0, 7, 0, 0);
await ate(ana, () => { const a = document.getElementById("acao"); return !a.hidden && a.textContent.includes("Trocar de esporte"); });
await ana.keyboard.press("e");
conferir("o menu conta as pessoas de cada esporte", await ate(ana, () => /Você está aqui · 2 pessoas/.test(document.querySelector("#salas [data-sala=diversao]")?.innerText)
  && document.querySelectorAll("#salas button").length === 4 && !document.getElementById("salas-saguao").hidden));
await foto(ana, "esportes");
await ana.click("#salas [data-sala=quadra]");
conferir("do boliche direto para a quadra", await carregado(ana, "quadra"));
await bia.keyboard.press("l");
await carregado(bia, "saguao");
await dormir(400);
conferir("quem está no saguão abre o menu e vê a outra na quadra", await (async () => {
  await teletransportar(bia, 9.6, -1);
  await ate(bia, () => { const a = document.getElementById("acao"); return !a.hidden && a.textContent.includes("esporte"); });
  await bia.keyboard.press("e");
  return ate(bia, () => /1 pessoa na sala/.test(document.querySelector("#salas [data-sala=quadra]")?.innerText) && document.getElementById("salas-saguao").hidden);
})());
await bia.click("#salas [data-sala=quadra]");
conferir("as duas na quadra", await carregado(bia, "quadra"));

// Futebol
await ana.keyboard.press("k");
conferir("futebol começa para os dois", await ate(bia, () => cine.quadra.estado.ativa && cine.quadra.estado.modo === 0));
await dormir(900);
await foto(ana, "futebol-saida");
await teletransportar(ana, -1.2, -1, -Math.PI / 2, -0.25);
await dormir(500);
await foto(ana, "futebol-bola");
await ana.keyboard.press("x");
conferir("o outro vê a bola chutada", await ate(bia, () => cine.quadra.bola.x > 4));
// Gol: da marca, bem em frente à boca.
await teletransportar(ana, 12, -1, -Math.PI / 2, -0.2);
await dormir(2500);
const antesGols = await ana.evaluate(() => cine.quadra.estado.placar[0]);
for (let i = 0; i < 6 && await ana.evaluate((n) => cine.quadra.estado.placar[0] === n, antesGols); i++) {
  const b = await ana.evaluate(() => ({ x: cine.quadra.bola.x, z: cine.quadra.bola.z }));
  await teletransportar(ana, b.x - 1.2, b.z, -Math.PI / 2, -0.2);
  await ana.keyboard.press("x");
  await dormir(1500);
}
conferir("gol conta para os dois", await ate(bia, () => cine.quadra.estado.placar[0] + cine.quadra.estado.placar[1] >= 1));
await foto(bia, "futebol-gol");

// Termina o futebol saindo e voltando, e troca para queimada.
await ambos(async (p) => { await p.keyboard.press("l"); await carregado(p, "saguao"); });
await ambos((p) => escolherEsporte(p, "quadra"));
await ana.keyboard.press("n");
conferir("troca para queimada", await ate(bia, () => cine.quadra.estado.modo === 1));
await dormir(2200);
await ana.keyboard.press("k");
await ambos((p) => ate(p, () => cine.quadra.estado.ativa));
const azul = await ana.evaluate(() => cine.quadra.estado.times[cine.eu.id] === 0) ? ana : bia;
const outro = azul === ana ? bia : ana;
await teletransportar(azul, -3, -1, -Math.PI / 2, 0);
await teletransportar(outro, 5, -1, Math.PI / 2, 0);
await dormir(800);
await teletransportar(azul, -3, -1, -Math.PI / 2, 0);
const b = await azul.evaluate(() => ({ x: cine.quadra.bolas[1].x, z: cine.quadra.bolas[1].z }));
await teletransportar(azul, Math.min(-0.5, b.x), b.z, -Math.PI / 2, 0);
conferir("pega a bola", await ate(azul, () => cine.quadra.mao !== null));
await teletransportar(azul, -3, -1, -Math.PI / 2, 0);
await teletransportar(outro, 4, -1, Math.PI / 2, 0);
await dormir(900);
await foto(outro, "queimada");
await azul.keyboard.press("x");
conferir("a bolada queima e o time vence", await ate(outro, () => !cine.quadra.estado.ativa && cine.quadra.estado.fora.length === 0, null, 8000));
await foto(outro, "queimada-fim");

// Pega-pega
await dormir(2200);
await ana.keyboard.press("n");
conferir("troca para pega-pega", await ate(bia, () => cine.quadra.estado.modo === 2));
await dormir(2200);
await ana.keyboard.press("k");
await ambos((p) => ate(p, () => cine.quadra.estado.ativa));
const pega = await ana.evaluate(() => cine.quadra.estado.pegador === cine.eu.id) ? ana : bia;
const foge = pega === ana ? bia : ana;
await dormir(3200);
await teletransportar(foge, 2, -1, Math.PI / 2, 0);
await teletransportar(pega, -3, -1, -Math.PI / 2, -0.05);
await dormir(900);
await foto(foge, "pega");
await teletransportar(pega, 1.3, -1, -Math.PI / 2, 0);
conferir("encostar passa a vez", await ate(foge, () => cine.quadra.estado.pegador === cine.eu.id));
await foto(pega, "pega-coroa");
await encerrar();
