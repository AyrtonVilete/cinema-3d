// Emote "Batendo Coxa": os outros veem, os joelhos abrem e batem, e tudo volta ao normal depois.
import { join } from "node:path";
import { CAPTURAS, ate, conferir, dormir, encerrar, entrar, teletransportar } from "./apoio.mjs";
import { EMOTES } from "../public/js/comum.js";

const n = EMOTES.indexOf("Batendo Coxa");
const personagem = (k) => `localStorage.setItem("cine-pipoca", JSON.stringify({ visual: ${k} }))`;
const ana = await entrar("Ana", { mic: false, area: "saguao" });
const bia = await entrar("Bia", { mic: false, area: "saguao" });
await ate(bia, () => cine.pessoas.size === 1 && !!cine.pessoas.values().next().value.avatar.vrm);
await teletransportar(ana, 0, 1, Math.PI);
await teletransportar(bia, 0, 3.6, 0, -0.18);
await dormir(1200);
await ana.keyboard.press("g");
await ana.keyboard.press(String(n + 1));
conferir("o outro vê o emote", await ate(bia, (n) => [...cine.pessoas.values()][0].avatar.emote === n, n));
const joelhos = () => bia.evaluate(async () => {
  const av = [...cine.pessoas.values()][0].avatar, o = av.vrm.ossos, v = o.leftLowerLeg.position.clone();
  let min = 9, max = 0;
  for (let i = 0; i < 60; i++) {
    await new Promise(requestAnimationFrame);
    const d = o.leftLowerLeg.getWorldPosition(v.clone()).distanceTo(o.rightLowerLeg.getWorldPosition(v.clone()));
    min = Math.min(min, d); max = Math.max(max, d);
  }
  return { min: +min.toFixed(2), max: +max.toFixed(2) };
});
const d = await joelhos();
conferir("os joelhos abrem e batem", d.max - d.min > 0.2 && d.min < 0.2, JSON.stringify(d));
for (let i = 0; i < 6; i++) {
  await dormir(130);
  await bia.screenshot({ path: join(CAPTURAS, `coxa-${i}.png`), clip: { x: 440, y: 100, width: 400, height: 520 } });
}
await ana.keyboard.press("g");
await ana.keyboard.press(String(n + 1));
await dormir(1000);
conferir("ao parar, volta ao normal", await bia.evaluate(() => { const a = [...cine.pessoas.values()][0].avatar; return a.emote === -1 && a.joelho === 0; }));
await encerrar();
