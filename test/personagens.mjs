// Os quatro personagens prontos: escolher na entrada, o outro ver, e fotos em pé, andando e sentado.
import { join } from "node:path";
import { BASE, CAPTURAS, ate, conferir, dormir, encerrar, entrar, navegador, sala, teletransportar } from "./apoio.mjs";

const bia = await entrar("Bia", { area: "saguao", mic: false });
for (const [i, nome] of ["Ruiva", "Maga", "Guerreiro", "Urbano"].entries()) {
  const ana = await (await navegador.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await ana.goto(`${BASE}/?sala=${sala}&area=saguao`);
  await ana.fill("#nome", "Ana");
  await ana.uncheck("#com-mic");
  await ana.click(`#personagens button:text-is("${nome}")`);
  conferir(`${nome}: a entrada avisa que vem pronto`, await ana.isVisible("#modelo-nota"));
  await dormir(2500);
  await ana.screenshot({ path: join(CAPTURAS, `prontos-${i}-entrada.png`) });
  await ana.click("#entrar");
  await ana.waitForSelector("#barra", { timeout: 20_000 });
  conferir(`${nome}: o outro vê`, await ate(bia, (id) => { const a = [...cine.pessoas.values()][0]?.avatar; return a?.dados.modelo === id && !!a.vrm; }, nome.toLowerCase()));
  await teletransportar(ana, 0, 1, Math.PI);
  await teletransportar(bia, 0, 3.4, 0, -0.15);
  await dormir(1200);
  await bia.screenshot({ path: join(CAPTURAS, `prontos-${i}-pe.png`), clip: { x: 340, y: 60, width: 600, height: 660 } });
  await ana.context().close();
  await ate(bia, () => cine.pessoas.size === 0);
}
await encerrar();
