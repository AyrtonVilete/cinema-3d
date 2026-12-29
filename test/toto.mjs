// Totó no bar: quatro pessoas, duas em cada time; varas, chute, gols e o placar para todos.
import { join } from "node:path";
import { CAPTURAS, conferir, dormir, encerrar, entrar, ate, teletransportar } from "./apoio.mjs";
import { MESA_TOTO } from "../public/js/lugares.js";

const foto = (p, n) => p.screenshot({ path: join(CAPTURAS, `toto-${n}.png`) });
const vista = (p) => p.evaluate(() => cine.jogos.toto3d.vista);
const clicar = (p, rotulo) => p.click(`#toto-botoes button:has-text("${rotulo}")`);

const gente = [];
for (const nome of ["Ana", "Bia", "Caio", "Duda"]) {
  const p = await entrar(nome, { area: "bar", mic: false, opcoes: nome === "Duda" ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : {} });
  gente.push(p);
}
const [ana, bia, caio, duda] = gente;
await ate(ana, () => cine.pessoas.size === 3 && cine.cenario?.bartender);

await teletransportar(ana, MESA_TOTO.x, MESA_TOTO.z + 1.5, 0, -0.45);
conferir("aparece o botão de jogar totó", await ate(ana, () => /totó/.test(document.getElementById("acao").textContent)));
await dormir(500);
await foto(ana, "de-fora");
await ana.keyboard.press("e");
await clicar(ana, "Jogar no Azul");
for (const [p, time] of [[bia, "Vermelho"], [caio, "Azul"], [duda, "Vermelho"]]) {
  await p.evaluate(() => cine.jogos.toto3d.abrir());
  await clicar(p, `Jogar no ${time}`);
}
await ate(ana, () => cine.jogos.toto3d.mesa.jogadores.length === 4);
await clicar(ana, "Começar partida");
conferir("a bola aparece para todos", (await Promise.all(gente.map((p) => ate(p, () => cine.jogos.toto3d.mesa.ativa)))).every(Boolean));
await dormir(1500);
const antes = (await vista(caio)).bola;
await dormir(600);
const depois = (await vista(caio)).bola;
conferir("a bola anda", Math.hypot(depois[0] - antes[0], depois[1] - antes[1]) > 0.02, `${antes} → ${depois}`);

await ana.mouse.move(640, 120);
conferir("o mouse move as varas e os outros veem", await ate(bia, () => cine.jogos.toto3d.vista.u[0] < -0.9), (await vista(bia)).u[0]);
await caio.mouse.move(640, 600);
conferir("o parceiro move a própria dupla de varas", await ate(bia, () => cine.jogos.toto3d.vista.u[2] > 0.9));
await ana.mouse.move(640, 360);
await dormir(400);
await ana.mouse.down();
await ana.mouse.up();
conferir("o clique chuta e os outros veem", await ate(bia, () => cine.jogos.toto3d.vista.chute[0] < 0.25, null, 3000));
await bia.keyboard.down("w");
conferir("a tecla W move as varas", await ate(ana, () => cine.jogos.toto3d.vista.u[1] > 0.9), (await vista(ana)).u[1]);
await bia.keyboard.up("w");
await foto(ana, "jogo");
await foto(bia, "lado-vermelho");
await foto(duda, "celular");
await duda.tap("#b-toto");
conferir("o botão Chutar do celular funciona", await ate(ana, () => cine.jogos.toto3d.vista.chute[3] < 0.3, null, 3000));
conferir("os jogadores ficam dos lados da mesa", await ana.evaluate((z) => [...cine.pessoas.values()].filter((p) => p.avatar.dados.p[1] < z).length === 2, MESA_TOTO.z));

conferir("sai gol e o placar muda para todos", await ate(duda, () => cine.jogos.toto3d.mesa.placar[0] + cine.jogos.toto3d.mesa.placar[1] > 0, null, 120_000));
await foto(ana, "gol");
for (const p of gente) await clicar(p, "Sair da mesa");
conferir("com a mesa vazia, o placar zera", await ate(ana, () => cine.jogos.toto3d.mesa.jogadores.length === 0 && !cine.jogos.toto3d.mesa.ativa));
await encerrar();
