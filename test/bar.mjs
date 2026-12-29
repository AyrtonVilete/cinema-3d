// Bartender, drinks e bebedeira, com duas pessoas no bar.
import { join } from "node:path";
import { CAPTURAS, conferir, dormir, encerrar, entrar, ate, teletransportar } from "./apoio.mjs";

const foto = (p, n) => p.screenshot({ path: join(CAPTURAS, `bar-${n}.png`) });
const ana = await entrar("Ana", { area: "bar" });
const bia = await entrar("Bia", { area: "bar" });
await ate(ana, () => cine.pessoas.size === 1 && cine.cenario?.bartender);
await teletransportar(ana, -0.6, -3.5, 0, -0.15);
await teletransportar(bia, 2.2, -2.6, 0.75, -0.2);
await dormir(1200);
await foto(ana, "bartender");
conferir("botão do drink aparece perto do balcão", await ate(ana, () => !document.getElementById("b-drink").hidden));
await teletransportar(ana, -0.6, -4, 0, -0.15);
await dormir(400);
for (let n = 1; n <= 4; n++) {
  await ana.keyboard.press("u");
  await dormir(n === 1 ? 1000 : 1600);
  if (n === 1) await foto(bia, "preparando");
  if (n === 1) {
    await dormir(1100);
    await foto(bia, "bebendo");
    await foto(ana, "copo");
  }
  if (n < 4) {
    await dormir(3200);
    conferir(`${n}º drink não deixa a tela turva`, await ana.evaluate(() => !document.body.classList.contains("turvo")));
  }
}
conferir("o 4º drink deixa a tela turva", await ate(ana, () => document.body.classList.contains("turvo")));
conferir("o outro vê o vômito", await ate(bia, () => cine.cenario.bartender.gotas.length > 0 && cine.cenario.bartender.pocas.length === 1));
await dormir(900);
await foto(bia, "vomito");
await foto(ana, "turvo");
conferir("quem não bebeu continua vendo normal", await bia.evaluate(() => !document.body.classList.contains("turvo")));
conferir("a bebedeira passa", await ate(ana, () => !document.body.classList.contains("turvo"), null, 60_000));
await encerrar();
