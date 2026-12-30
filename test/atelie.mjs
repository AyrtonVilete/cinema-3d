// Ateliê: entrar, trocar o visual, os outros verem a troca, e fotos dos personagens.
import { join } from "node:path";
import { CAPTURAS, ate, conferir, dormir, encerrar, entrar, teletransportar } from "./apoio.mjs";

const ana = await entrar("Ana", { area: "atelie", mic: false });
const bia = await entrar("Bia", { area: "atelie", mic: false });
const foto = (p, nome) => p.screenshot({ path: join(CAPTURAS, `atelie-${nome}.png`) });
const temModelo = () => [...cine.pessoas.values()].every((x) => x.avatar.vrm?.anime);
conferir("os outros aparecem com o personagem novo", await ate(ana, temModelo));

await teletransportar(ana, -1.1, -0.6, 0);
await ate(ana, () => /visual/.test(document.getElementById("acao").textContent));
await ana.keyboard.press("e");
conferir("o ateliê abre", await ate(ana, () => !document.getElementById("atelie-hud").hidden && !!cine.cenario.boneco));
await dormir(800);
await foto(ana, "cabelo");
const aba = (nome) => ana.click(`#atelie-abas button:text-is("${nome}")`);
const peca = (nome) => ana.click(`#atelie-itens button:text-is("${nome}")`);
await aba("Cabelo");
await aba("Blusa");
await peca("Moletom");
await aba("Baixo");
await peca("Calça jeans");
await aba("Calçado");
await peca("Bota");
await aba("Costas");
await peca("Mochila");
await dormir(800);
await foto(ana, "corpo");
await aba("Cabelo");
await peca("Longo");
await dormir(500);
conferir("a troca chega aos outros", await ate(bia, () => [...cine.pessoas.values()][0].avatar.dados.visual?.cabelo === 3));
const guardado = await ana.evaluate(() => JSON.parse(localStorage.getItem("cine-pipoca")).visual);
conferir("o visual fica salvo", guardado?.cabelo === 3 && guardado?.cima === 1);
await ana.click("#atelie-pronto");
conferir("fechar devolve o controle", await ana.evaluate(() => !cine.controles.travado));

// Os dois de frente um para o outro, na sala.
await teletransportar(ana, 1, 1.5, 0);
await teletransportar(bia, 1, -0.2, Math.PI);
await dormir(1500);
await foto(ana, "outra-pessoa");
await bia.keyboard.press("h");

// Vários conjuntos prontos no palco, para conferir o desenho.
await teletransportar(ana, -1.1, -0.6, 0);
await dormir(400);
await ana.keyboard.press("e");
await ate(ana, () => cine.atelie.aberto);
const base = { personagem: 0, cabelo: 0, cima: 0, baixo: 0, sapato: 0, chapeu: 0, rosto: 0, costas: 0, pele: 1, olho: 2, corCabelo: 0, corCima: 4, corBaixo: 10, corSapato: 1, corAcess: 1 };
const conjuntos = [
  { cabelo: 1, cima: 0, baixo: 1, corBaixo: 12, olho: 0 },
  { cabelo: 4, cima: 4, baixo: 3, sapato: 2, corCabelo: 5, olho: 3, rosto: 1, corCima: 1 },
  { cabelo: 5, cima: 5, baixo: 4, sapato: 3, corCabelo: 7, olho: 4, chapeu: 5, corCima: 2, pele: 3 },
  { cabelo: 8, cima: 2, baixo: 2, chapeu: 0, corCabelo: 0, pele: 5, olho: 1, rosto: 4, corCima: 6 },
  { cabelo: 2, cima: 3, baixo: 0, corCabelo: 3, chapeu: 1, costas: 3, corAcess: 13 },
  { cabelo: 6, cima: 1, baixo: 3, sapato: 1, corCabelo: 9, costas: 2, chapeu: 4 },
];
for (const [i, c] of conjuntos.entries()) {
  await ana.evaluate((v) => cine.cenario.provar(v), { ...base, ...c });
  await ana.evaluate(() => (document.getElementById("atelie-abas").children[2].click()));
  await dormir(700);
  await ana.screenshot({ path: join(CAPTURAS, `atelie-c${i}.png`), clip: { x: 260, y: 40, width: 380, height: 640 } });
  await ana.evaluate(() => (document.getElementById("atelie-abas").children[1].click()));
  await dormir(500);
  await ana.screenshot({ path: join(CAPTURAS, `atelie-r${i}.png`), clip: { x: 260, y: 120, width: 380, height: 440 } });
}
const fps = await ana.evaluate(() => new Promise((r) => {
  let n = 0;
  const t = performance.now();
  (function f() { if (performance.now() - t < 2000) { n++; requestAnimationFrame(f); } else r(n / 2); })();
}));
console.log("fps", fps);
await encerrar();
