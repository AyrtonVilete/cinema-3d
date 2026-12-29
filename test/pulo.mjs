// Pulo e tela limpa, com duas pessoas na sala.
import { join } from "node:path";
import { CAPTURAS, conferir, dormir, encerrar, entrar, ate } from "./apoio.mjs";

const ana = await entrar("Ana");
const bia = await entrar("Bia");
await ate(ana, () => cine.pessoas.size >= 1);
await ate(bia, () => cine.pessoas.size >= 1);
await dormir(1000);

const chao = await ana.evaluate(() => cine.camera.position.y);
const alturaNaBia = () => bia.evaluate(() => [...cine.pessoas.values()][0].avatar.sobe);
await ana.keyboard.press("Space");
let topoAna = chao;
let topoBia = 0;
for (let i = 0; i < 8; i++) {
  topoAna = Math.max(topoAna, await ana.evaluate(() => cine.camera.position.y));
  topoBia = Math.max(topoBia, await alturaNaBia());
  await dormir(60);
}
conferir("espaço faz a câmera subir", topoAna - chao > 0.3, (topoAna - chao).toFixed(2));
conferir("a outra pessoa vê o pulo", topoBia > 0.25, topoBia.toFixed(2));
await dormir(800);
const depois = await ana.evaluate(() => cine.camera.position.y);
conferir("volta para o chão", Math.abs(depois - chao) < 0.08, (depois - chao).toFixed(2));

const visiveis = () => ana.evaluate(() => ["mira", "barra", "topo", "pessoas"]
  .filter((id) => getComputedStyle(document.getElementById(id)).display !== "none"));
await ana.keyboard.press("h");
await dormir(300);
conferir("H esconde botões e ponto central", (await visiveis()).length === 0, (await visiveis()).join());
await ana.screenshot({ path: join(CAPTURAS, "tela-limpa.png") });
await ana.keyboard.press("h");
conferir("H mostra tudo de novo", (await visiveis()).length === 4);
await ana.click("#b-limpa");
await ana.keyboard.press("h");
conferir("botão Limpar tela e volta pelo H", (await visiveis()).length === 4);

await encerrar();
