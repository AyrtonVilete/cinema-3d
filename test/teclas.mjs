// Troca de teclas em Ajustes: mudar, conflito, andar e agir com a nova, lembrar e restaurar.
import { join } from "node:path";
import { CAPTURAS, conferir, dormir, encerrar, entrar, ate, teletransportar } from "./apoio.mjs";

const ana = await entrar("Ana", { mic: false });
const abrir = async () => {
  await ana.evaluate(() => document.getElementById("d-ajustes").showModal());
  if (!(await ana.evaluate(() => document.getElementById("mudar-teclas").open))) await ana.click("#mudar-teclas summary");
};
const trocar = async (acao, tecla) => {
  await ana.click(`#lista-teclas button[data-acao="${acao}"]`);
  await ana.keyboard.press(tecla);
};
const fechar = () => ana.evaluate(() => document.getElementById("d-ajustes").close());
const andou = async (tecla) => {
  await teletransportar(ana, 0, 6, 0, 0);
  const antes = await ana.evaluate(() => cine.eu.pos.z);
  await ana.keyboard.down(tecla);
  await dormir(500);
  await ana.keyboard.up(tecla);
  return Math.abs((await ana.evaluate(() => cine.eu.pos.z)) - antes) > 0.3;
};

await abrir();
await trocar("KeyW", "i"); // I era da qualidade: troca as duas
await trocar("KeyE", "f"); // F era da tela cheia
await ana.screenshot({ path: join(CAPTURAS, "teclas-ajustes.png") });
await ana.click('#lista-teclas button[data-acao="KeyG"]');
await ana.keyboard.press("5");
conferir("número é recusado", /fixa/.test(await ana.textContent("#aviso-tecla")));
await ana.keyboard.press("Escape");
conferir("Esc cancela sem fechar os ajustes", await ana.evaluate(() => document.getElementById("d-ajustes").open));
await fechar();

conferir("anda com a tecla nova", await andou("i"));
conferir("a tecla antiga não anda mais", !(await andou("w")));
conferir("o botão da tela mostra a tecla nova", (await ana.textContent("#b-medidor kbd")) === "W");
const barraca = await ana.evaluate(async () => (await import("/js/lugares.js")).LUGARES.saguao.petisco);
await ana.evaluate(() => cine.rede.enviar({ t: "area", a: "saguao" }));
await ate(ana, () => cine.eu.area === "saguao" && cine.cenario?.barraca);
await teletransportar(ana, barraca.x, barraca.z, 0, -0.1);
await ate(ana, () => !document.getElementById("acao").hidden);
conferir("o aviso de ação mostra F", (await ana.textContent("#acao kbd")) === "F");
await ana.keyboard.press("f");
conferir("F agora usa a barraca", await ate(ana, () => document.getElementById("d-comida").open, null, 4000));
await ana.evaluate(() => document.getElementById("d-comida").close());

await ana.reload();
await ana.fill("#nome", "Ana");
await ana.click("#entrar");
await ate(ana, () => window.cine?.eu.dentro, null, 20_000);
await dormir(1000);
conferir("lembra as teclas depois de recarregar", await andou("i"));

await abrir();
await ana.click("#teclas-padrao");
await fechar();
conferir("restaurar volta o W", await andou("w"));
conferir("e o rótulo original", (await ana.textContent("#b-medidor kbd")) === "I");
await encerrar();
