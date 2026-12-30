// Foto e quadros por segundo de cada sala (SUFIXO separa antes e depois).
import { join } from "node:path";
import { CAPTURAS, dormir, encerrar, entrar, ate } from "./apoio.mjs";
const s = process.env.SUFIXO ?? "depois";
const ana = await entrar("Ana", { area: "cinema" });
const pronto = () => ate(ana, () => cine.cenario?.tema === cine.mundo.tema && !document.getElementById("cortina").classList.contains("fechada"), null, 30_000);
const fps = () => ana.evaluate(() => new Promise((fim) => { let n = 0; const t0 = performance.now(); const q = () => { if (++n < 90) return requestAnimationFrame(q); fim(Math.round(90000 / (performance.now() - t0))); }; q(); }));
const foto = async (nome) => {
  await dormir(1800);
  console.log(nome.padEnd(10), await fps(), "fps");
  await ana.screenshot({ path: join(CAPTURAS, `sala-${s}-${nome}.png`) });
};
for (const id of ["cinema", "imax", "oled", "piscina", "drivein", "estacao"]) {
  await dormir(3500); // o servidor limita a troca de ambiente
  await ana.evaluate((id) => cine.rede.enviar({ t: "tema", id }), id);
  await ate(ana, (id) => cine.mundo.id === id, id);
  await pronto();
  await foto(id);
}
for (const area of ["saguao", "bar", "quadra", "arena", "kart", "lan", "locadora", "emu-ps1", "emu-n64", "emu-saturn", "emu-snes", "emu-mega", "emu-neogeo"]) {
  await ana.evaluate((a) => cine.rede.enviar({ t: "area", a }), area);
  await ate(ana, (a) => cine.eu.area === a, area);
  await pronto();
  await foto(area);
}
await encerrar();
