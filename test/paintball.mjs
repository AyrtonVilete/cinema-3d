// Paintball: agachar, deslizar, armas, recarga, cobertura e o estouro do lançador.
import { join } from "node:path";
import { CAPTURAS, ate, conferir, dormir, encerrar, entrar, teletransportar } from "./apoio.mjs";

const ana = await entrar("Ana", { area: "arena" });
const bia = await entrar("Bia", { area: "arena" });
const foto = (p, n) => p.screenshot({ path: join(CAPTURAS, `paintball-${n}.png`) });
const comecar = async () => {
  await dormir(4200);
  await ana.keyboard.press("k");
  return await ate(ana, () => cine.eu.time !== null) && await ate(bia, () => cine.eu.time !== null);
};
const daBia = () => ana.evaluate(() => [...cine.pessoas.values()][0].avatar.dados);
const atirar = async (p) => { await p.keyboard.down("x"); await dormir(60); await p.keyboard.up("x"); };

conferir("a partida começa", await comecar());
await foto(ana, "saida");

conferir("o nome do adversário fica escondido", await ana.evaluate(() => [...cine.pessoas.values()][0].avatar.nome.visible === false));

// Cobertura: Bia atrás dos sacos de 1,15 m, Ana do outro lado.
await teletransportar(bia, 5.5, 5.5, 0, 0);
await teletransportar(ana, 5.5, 0, Math.PI, -0.025);
await bia.keyboard.down("c");
await dormir(1200);
conferir("os outros veem quem agacha", (await daBia()).ag === 1, (await daBia()).ag);
await foto(ana, "agachada");
conferir("agachado, o olho desce", await bia.evaluate(() => cine.camera.position.y < 1.15), await bia.evaluate(() => cine.camera.position.y));
await atirar(ana);
await dormir(900);
await teletransportar(ana, 5.5, 0, Math.PI, -0.12);
await atirar(ana);
await dormir(900);
conferir("agachado atrás da barricada não é atingido", await bia.evaluate(() => !cine.eu.fora && cine.eu.time !== null));
conferir("munição gasta", await ana.evaluate(() => cine.paintball.municao === 23), await ana.evaluate(() => cine.paintball.municao));
await ana.keyboard.press("r");
conferir("recarrega", await ate(ana, () => cine.paintball.municao === 25, null, 4000));
await bia.keyboard.up("c");
await teletransportar(ana, 5.5, 0, Math.PI, -0.025);
await dormir(900);
await foto(ana, "de-pe");
await atirar(ana);
conferir("de pé, a cabeça aparece e é atingida", await ate(bia, () => cine.eu.fora === true, null, 4000));
conferir("a partida acaba", await ate(ana, () => cine.eu.time === null));

// Deslizar (fora de partida também vale).
await dormir(2500);
await teletransportar(ana, -20, 1.5, -Math.PI / 2, 0);
await ana.keyboard.down("Shift");
await ana.keyboard.down("w");
await dormir(500);
const antes = await ana.evaluate(() => cine.eu.pos.x);
await ana.keyboard.down("c");
await dormir(350);
const meio = await ana.evaluate(() => [cine.eu.ag, cine.eu.pos.x]);
conferir("correndo, agachar desliza", meio[0] === 2 && meio[1] - antes > 1.8, JSON.stringify([meio[0], meio[1] - antes]));
await dormir(800);
conferir("o deslize acaba agachado", await ana.evaluate(() => cine.eu.ag === 1));
for (const k of ["c", "w", "Shift"]) await ana.keyboard.up(k);
await dormir(300);
conferir("soltando, fica de pé", await ana.evaluate(() => cine.eu.ag === 0));

// Metralhadora: segurar o gatilho dispara em sequência.
conferir("nova partida", await comecar());
await ana.keyboard.press("2");
await dormir(700);
await teletransportar(ana, 3, -18, 0, 0);
await ana.keyboard.down("x");
await dormir(900);
await foto(ana, "metralhadora");
await ana.keyboard.up("x");
const gasto = await ana.evaluate(() => 60 - cine.paintball.municao);
conferir("automática", gasto >= 6 && gasto <= 11, gasto);

// Luneta.
await ana.keyboard.press("4");
await dormir(600);
await ana.mouse.click(640, 200); // captura o ponteiro
await ana.mouse.down({ button: "right" });
await dormir(500);
const fov = await ana.evaluate(() => [cine.camera.fov, cine.paintball.mirando]);
conferir("a luneta aproxima", fov[0] < 30, JSON.stringify(fov));
await foto(ana, "luneta");
await ana.mouse.up({ button: "right" });
await ana.evaluate(() => document.exitPointerLock());

// Lançador: o estouro no chão alcança quem está perto, mesmo agachado.
await ana.keyboard.press("5");
await dormir(700);
await teletransportar(bia, 3, 2, 0, 0);
await teletransportar(ana, 3, -5, Math.PI, -0.02);
await bia.keyboard.down("c");
await dormir(900);
await foto(ana, "lancador");
await atirar(ana);
conferir("o lançador atinge pelo estouro", await ate(bia, () => cine.eu.fora === true, null, 5000));
await bia.keyboard.up("c");
await dormir(900);
await foto(ana, "manchas");

await encerrar();
