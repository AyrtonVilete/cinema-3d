// O mesmo navegador não vira duas pessoas; navegadores diferentes com o mesmo nome continuam podendo.
import { BASE, ate, conferir, dormir, encerrar, entrar, sala } from "./apoio.mjs";

const bia = await entrar("Bia", { mic: false });
const ana = await entrar("Ana", { mic: false });
await ate(bia, () => cine.pessoas.size === 1);

// Segunda aba no mesmo navegador.
const outra = await ana.context().newPage();
await outra.goto(`${BASE}/?sala=${sala}&area=cinema`);
await outra.fill("#nome", "Ana");
await outra.uncheck("#com-mic");
await outra.click("#entrar");
await outra.waitForSelector("#barra", { timeout: 20_000 });
await dormir(3000);
conferir("a segunda aba substitui a primeira", await bia.evaluate(() => cine.pessoas.size) === 1);
conferir("a aba antiga é avisada", await ate(ana, () => /outra conexão/.test(document.body.innerText)));
await dormir(4000);
conferir("a antiga não volta sozinha", await bia.evaluate(() => cine.pessoas.size) === 1);

await entrar("Ana", { mic: false });
conferir("outro aparelho com o mesmo nome ainda entra", await ate(bia, () => cine.pessoas.size === 2));
await encerrar();
