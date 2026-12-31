// A barraca do saguão: a vendedora, os produtos à mostra e a comida que acaba, some e vai para o cinema.
import { join } from "node:path";
import { CAPTURAS, ate, conferir, dormir, encerrar, entrar, teletransportar } from "./apoio.mjs";
import { COMIDAS } from "../public/js/comum.js";

const [ana, bia] = await Promise.all(["Ana", "Bia"].map((nome) => entrar(nome, { area: "saguao", mic: false })));
const foto = (p, n) => p.screenshot({ path: join(CAPTURAS, `barraca-${n}.png`) });
const visto = (n, resta) => ate(bia, ([n, resta]) => [...cine.pessoas.values()].some(({ avatar: a }) => a.servido === n && (resta == null || a.dados.resta === resta)), [n, resta], 6000);
const pedir = async (nome) => {
  await ana.keyboard.press("e");
  await ana.click(`#comidas button:has-text("${nome}")`);
};

await teletransportar(ana, 5.6, -4.4, 0, -0.15);
await teletransportar(bia, 3, -2.2, -0.75, -0.1);
conferir("na porta do cinema, E pede na barraca", await ate(ana, () => { const a = document.getElementById("acao"); return !a.hidden && /barraca/.test(a.textContent); }));
conferir("há alguém vendendo, que cumprimenta quem chega", await ate(ana, () => cine.cenario.barraca.moca.temporarios.some((t) => t.userData.tipo === "balao")));
conferir("todos os produtos estão no carrinho", await ana.evaluate((n) => cine.cenario.barraca.produtos.length === n, COMIDAS.length));
await foto(ana, "frente");

await pedir("Cachorro");
conferir("a vendedora entrega o pedido, nas duas telas", (await Promise.all([ana, bia].map((p) => ate(p, () => cine.cenario.barraca.moca.servido === 1, null, 4000)))).every(Boolean));
conferir("a outra vê a comida inteira", await visto(1, 4));
await foto(bia, "entrega");
for (let falta = 3; falta >= 1; falta--) {
  await ana.keyboard.press("p");
  conferir(`mordida: resta ${falta}`, await visto(1, falta) && await ate(ana, (f) => document.getElementById("b-pipoca").textContent.includes(`(${f})`), falta));
  await ate(ana, () => cine.eu.mordida === null);
}
await ana.keyboard.press("p");
conferir("na última mordida a comida some para as duas", await visto(-1) && await ana.evaluate(() => cine.eu.comida === -1 && document.getElementById("b-pipoca").hidden && document.getElementById("b-lixo").hidden));

await pedir("Pizza");
await visto(6);
await ana.keyboard.press("Backspace");
conferir("Apagar joga a comida fora", await visto(-1) && await ana.evaluate(() => cine.eu.comida === -1));

await pedir("Pipoca");
await visto(0, 10);
await ana.keyboard.press("x");
conferir("X come a pipoca", await visto(0, 9));
await ate(ana, () => cine.eu.mordida === null);
await ana.keyboard.press("p");
conferir("jogar pipoca nos outros também gasta", await visto(0, 8) && await ate(ana, () => cine.eu.resta === 8));
await pedir("Pipoca");
conferir("pedir de novo enche o balde", await visto(0, 10));

const ir = (p) => p.evaluate(() => cine.rede.enviar({ t: "area", a: "cinema" }));
await ana.keyboard.press("x");
await visto(0, 9);
await Promise.all([ana, bia].map(ir));
await Promise.all([ana, bia].map((p) => ate(p, () => cine.eu.area === "cinema" && cine.cenario?.tema === cine.mundo.tema)));
conferir("a comida vai junto para o cinema", await visto(0, 9) && await ana.evaluate(() => cine.eu.resta === 9));
const caio = await entrar("Caio", { area: "cinema", mic: false });
conferir("quem entra depois vê quanto resta", await ate(caio, () => [...cine.pessoas.values()].some(({ avatar: a }) => a.servido === 0 && a.dados.resta === 9)));
conferir("dentro do cinema não há mais barraca", await ana.evaluate(() => !cine.mundo.tema.petisco));
for (let i = 0; i < 9; i++) {
  await ana.keyboard.press("p");
  await dormir(420);
}
conferir("jogada a última pipoca, o balde some", await visto(-1));
await encerrar();
