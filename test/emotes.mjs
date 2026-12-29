// Emotes e sono, com duas pessoas na sala.
import { join } from "node:path";
import { CAPTURAS, conferir, dormir, encerrar, entrar, ate, teletransportar } from "./apoio.mjs";

const ana = await entrar("Ana");
const bia = await entrar("Bia");
await ate(bia, () => cine.pessoas.size >= 1);
await dormir(800);
// Ana no corredor, Bia logo à frente olhando para ela.
await teletransportar(ana, 0, 7, 0);
await teletransportar(bia, 0, 4.2, Math.PI, -0.15);
const verAna = () => teletransportar(bia, -1.3, 4.6, Math.atan2(-1.3, -2.4), -0.2);
await dormir(800);
const naBia = () => bia.evaluate(() => { const a = [...cine.pessoas.values()][0].avatar; return { e: a.emote, x: a.corpo.rotation.x, sentado: a.sentado }; });

for (let i = 0; i < 4; i++) {
  if (i === 1) { await verAna(); await dormir(500); }
  await ana.keyboard.press("g");
  await ana.keyboard.press(String(i + 1));
  await dormir(1100);
  conferir(`emote ${i + 1}: a outra pessoa vê`, (await naBia()).e === i);
  await ana.screenshot({ path: join(CAPTURAS, `emote-${i + 1}.png`) });
}
conferir("de pé, a própria pessoa se vê", await ana.evaluate(() => !!cine.meuBoneco));
await ana.keyboard.down("w");
await dormir(250);
await ana.keyboard.up("w");
await dormir(500);
conferir("andar interrompe a dança", (await naBia()).e === -1 && await ana.evaluate(() => cine.eu.emote === -1 && !cine.meuBoneco));

await teletransportar(ana, 0, 7, 0);
await ana.keyboard.press("z");
await dormir(2500);
conferir("Z deita o boneco para dormir", (await naBia()).x > 1.2);
await ana.screenshot({ path: join(CAPTURAS, "emote-dormir-pe.png") });
await bia.screenshot({ path: join(CAPTURAS, "emote-dormir-visto.png") });
const cida = await entrar("Cida", { mic: false });
await ate(cida, () => cine.pessoas.size >= 2);
conferir("quem chega depois vê quem está dormindo", await cida.evaluate(() => [...cine.pessoas.values()].some((p) => p.avatar.emote === 4)));
await ana.keyboard.press("z");
await dormir(600);
conferir("Z de novo acorda", (await naBia()).e === -1);

// Sentado, durante o filme.
const a = await ana.evaluate(() => cine.mundo.tema.assentos[4]);
await teletransportar(ana, a.saida[0], a.saida[1], Math.atan2(-(a.x - a.saida[0]), -(a.z - a.saida[1])));
await ate(ana, () => document.getElementById("acao").textContent.includes("Sentar"));
await ana.keyboard.press("e");
await ate(ana, () => cine.eu.assento >= 0);
await ana.keyboard.press("z");
await teletransportar(bia, a.x, a.z - 1.7, Math.PI, -0.25);
await dormir(2000);
const s = await naBia();
conferir("dorme sentado, sem sair da primeira pessoa", s.e === 4 && s.sentado && await ana.evaluate(() => !cine.meuBoneco));
await bia.screenshot({ path: join(CAPTURAS, "emote-dormir-sentado.png") });
await ana.keyboard.press("e");
await dormir(700);
conferir("levantar acorda", (await naBia()).e === -1);

await encerrar();
