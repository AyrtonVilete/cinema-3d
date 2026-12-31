// Emote "Batendo Coxa": os outros veem, os joelhos abrem e batem, e tudo volta ao normal depois.
import { join } from "node:path";
import { CAPTURAS, ate, conferir, dormir, encerrar, entrar, teletransportar } from "./apoio.mjs";
import { EMOTES } from "../public/js/comum.js";

const n = EMOTES.indexOf("Batendo Coxa");
const ana = await entrar("Ana", { mic: false, area: "saguao" });
const bia = await entrar("Bia", { mic: false, area: "saguao" });
await ate(bia, () => cine.pessoas.size === 1);
await teletransportar(ana, 0, 1, Math.PI);
await teletransportar(bia, 0, 3.6, 0, -0.18);
await dormir(1200);
await ana.keyboard.press("g");
await ana.keyboard.press(String(n + 1));
conferir("o outro vê o emote", await ate(bia, (n) => [...cine.pessoas.values()][0].avatar.emote === n, n));
// `joelho` é o quanto as coxas abrem; as mãos ficam juntas acima da cabeça.
const d = await bia.evaluate(async () => {
  const av = [...cine.pessoas.values()][0].avatar;
  let min = 9, max = -9;
  for (let i = 0; i < 60; i++) {
    await new Promise(requestAnimationFrame);
    min = Math.min(min, av.joelho); max = Math.max(max, av.joelho);
  }
  return { min: +min.toFixed(2), max: +max.toFixed(2), maos: +av.maos[0].position.y.toFixed(2) };
});
conferir("os joelhos abrem e batem, com as mãos no alto", d.max > 1 && d.min < 0 && d.maos > 1.5, JSON.stringify(d));
for (let i = 0; i < 6; i++) {
  await dormir(130);
  await bia.screenshot({ path: join(CAPTURAS, `coxa-${i}.png`), clip: { x: 440, y: 100, width: 400, height: 520 } });
}
await ana.keyboard.press("g");
await ana.keyboard.press(String(n + 1));
await dormir(1000);
conferir("ao parar, volta ao normal", await bia.evaluate(() => { const a = [...cine.pessoas.values()][0].avatar; return a.emote === -1 && a.joelho === 0; }));
await encerrar();
