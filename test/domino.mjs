// Dominó no bar: três pessoas sentam e jogam clicando nas peças, até alguém vencer.
import { join } from "node:path";
import { CAPTURAS, conferir, dormir, encerrar, entrar, ate, teletransportar } from "./apoio.mjs";
import { ladosDe } from "../public/js/domino.js";
import { MESA_DOMINO } from "../public/js/lugares.js";

const foto = (p, n) => p.screenshot({ path: join(CAPTURAS, `domino-${n}.png`) });
const mesa = (p) => p.evaluate(() => cine.jogos.mesaDeDomino);
const clicar = async (p, rotulo) => p.click(`#domino-botoes button:has-text("${rotulo}")`);

const gente = [];
for (const nome of ["Ana", "Bia", "Caio"]) gente.push(await entrar(nome, { area: "bar", mic: false }));
const [ana, bia, caio] = gente;
await ate(ana, () => cine.pessoas.size === 2 && cine.cenario?.bartender);

await teletransportar(ana, MESA_DOMINO.x + 1.9, MESA_DOMINO.z, Math.PI / 2, -0.3);
conferir("aparece o botão de jogar dominó", await ate(ana, () => /dominó/.test(document.getElementById("acao").textContent)));
for (const p of gente) {
  await teletransportar(p, MESA_DOMINO.x + 1.9, MESA_DOMINO.z, Math.PI / 2, -0.3);
  await ate(p, () => /dominó/.test(document.getElementById("acao").textContent));
  await p.keyboard.press("e");
  await clicar(p, "Sentar à mesa");
  await ate(p, () => cine.eu.assento >= 0);
}
conferir("os três sentaram nas cadeiras do dominó", (await Promise.all(gente.map((p) => p.evaluate(() => cine.eu.assento)))).join() === "10,12,11",
  (await Promise.all(gente.map((p) => p.evaluate(() => cine.eu.assento)))).join());

await clicar(ana, "Começar partida");
await ate(caio, () => cine.jogos.mesaDeDomino.iniciada);
await dormir(900);
const inicio = await mesa(ana);
conferir("cada um recebe 7 peças e o monte fica com 7", inicio.mao.length === 7 && inicio.monte === 7);
await foto(ana, "inicio");

let jogadas = 0, compras = 0, escolhas = 0, falhou = "";
for (let n = 0; n < 90; n++) {
  const m = await mesa(ana);
  if (!m.iniciada) break;
  const i = (await Promise.all(gente.map((p) => p.evaluate(() => cine.jogos.mesaDeDomino.vez === cine.eu.id)))).indexOf(true);
  const p = gente[i];
  const minha = await mesa(p);
  const opcoes = minha.mao.flatMap((peca) => ladosDe(minha.cadeia, peca, minha.obrigatoria).map((l) => [peca, l]));
  const marca = JSON.stringify([minha.cadeia.length, minha.monte, minha.vez]);
  await dormir(350);
  if (!opcoes.length) {
    await clicar(p, minha.monte ? "Comprar" : "Passar a vez");
    compras++;
  } else {
    const [peca] = opcoes[0];
    const ponto = await p.evaluate((x) => cine.jogos.domino3d.naTela(x), peca);
    await p.mouse.move(...ponto);
    await dormir(120);
    await p.mouse.click(...(await p.evaluate((x) => cine.jogos.domino3d.naTela(x), peca)));
    const lados = ladosDe(minha.cadeia, peca, minha.obrigatoria);
    const fim = minha.cadeia.length ? [minha.cadeia[0].v[0], minha.cadeia.at(-1).v[1]] : null;
    if (lados.length === 2 && fim[0] !== fim[1]) {
      await dormir(400);
      escolhas++;
      if (escolhas === 1) await foto(p, "escolhendo");
      await p.mouse.click(...(await p.evaluate(() => cine.jogos.domino3d.naTela("e"))));
    }
    jogadas++;
  }
  if (!(await ate(p, (a) => { const m = cine.jogos.mesaDeDomino; return !m.iniciada || JSON.stringify([m.cadeia.length, m.monte, m.vez]) !== a; }, marca, 6000))) {
    falhou = `travou na jogada ${n} de ${["Ana", "Bia", "Caio"][i]}: ${JSON.stringify(opcoes[0])}`;
    await foto(p, "travou");
    break;
  }
  if (jogadas === 8) await foto(bia, "meio");
}
const fim = await mesa(caio);
conferir("a partida vai até o fim pelos cliques", !falhou && !fim.iniciada, falhou || `${jogadas} jogadas, ${compras} compras/passes, ${escolhas} escolhas de ponta`);
conferir("no fim, as mãos aparecem", fim.jogadores.every((j) => Array.isArray(j.mao)));
await dormir(900);
await foto(ana, "fim");

await clicar(ana, "Voltar ao bar");
await teletransportar(ana, MESA_DOMINO.x + 2.6, MESA_DOMINO.z - 2.2, 2.3, -0.35);
await dormir(800);
await foto(ana, "de-fora");
await ana.keyboard.press("e");
await ana.evaluate(() => cine.jogos.domino3d.abrir());
await clicar(ana, "Sair da mesa");
conferir("quem sai some da mesa para os outros", await ate(bia, () => cine.jogos.mesaDeDomino.jogadores.length === 2));
await encerrar();
