// Sentado no cinema: sem nomes, e quem fica entre você e a tela some só para você.
import { join } from "node:path";
import { CAPTURAS, ate, conferir, dormir, encerrar, entrar, teletransportar } from "./apoio.mjs";

const ana = await entrar("Ana", { mic: false });
const bia = await entrar("Bia", { mic: false });
const caio = await entrar("Caio", { mic: false });
await ate(ana, () => cine.pessoas.size === 2);
const assentos = await ana.evaluate(() => cine.mundo.tema.assentos.map(({ x, z }) => ({ x, z })));
const tela = await ana.evaluate(() => ({ z: cine.mundo.tema.tela.z }));
const minha = assentos.length - 4;
const a = assentos[minha];
// Bia de pé entre a Ana e a tela; Caio atrás dela.
const paraTela = Math.sign(tela.z - a.z);
await teletransportar(bia, a.x, a.z + paraTela * 2.2, 0);
await teletransportar(caio, a.x, a.z - paraTela * 1.8, 0);
await dormir(1500);
const ver = () => ana.evaluate(() => Object.fromEntries([...cine.pessoas.values()].map((p) => [p.avatar.dados.nome, { corpo: p.avatar.corpo.visible, nome: p.avatar.nome.visible }])));
let v = await ver();
conferir("de pé, todos aparecem com nome", v.Bia.corpo && v.Bia.nome && v.Caio.corpo && v.Caio.nome, JSON.stringify(v));

const s = await ana.evaluate((n) => cine.mundo.tema.assentos[n].saida, minha);
await teletransportar(ana, s[0], s[1], Math.atan2(-(a.x - s[0]), -(a.z - s[1])));
await ate(ana, () => document.getElementById("acao").textContent.includes("Sentar"));
await ana.keyboard.press("e");
conferir("sentou", await ate(ana, () => cine.eu.assento >= 0));
await dormir(1500);
v = await ver();
conferir("sentado, somem os nomes", !v.Bia.nome && !v.Caio.nome, JSON.stringify(v));
conferir("quem está na frente da tela some", !v.Bia.corpo, JSON.stringify(v));
conferir("quem está atrás continua", v.Caio.corpo);
await ana.screenshot({ path: join(CAPTURAS, "poltrona-sentado.png") });
conferir("para os outros nada muda", await caio.evaluate(() => [...cine.pessoas.values()].every((p) => p.avatar.corpo.visible)));
await ana.keyboard.press("e");
await dormir(1500);
v = await ver();
conferir("ao levantar, voltam", v.Bia.corpo && v.Bia.nome && v.Caio.nome, JSON.stringify(v));
await encerrar();
