// Lanchonete, passinho novo e o castigo por votação, com três pessoas na sala.
import { join } from "node:path";
import { CAPTURAS, conferir, dormir, encerrar, entrar, ate, teletransportar } from "./apoio.mjs";

const foto = (p, n) => p.screenshot({ path: join(CAPTURAS, `castigo-${n}.png`) });
const gente = [];
for (const nome of ["Ana", "Bia", "Caio"]) gente.push(await entrar(nome, { mic: false }));
const [ana, bia, caio] = gente;
await ate(ana, () => cine.pessoas.size === 2);
const outro = (p, nome) => p.evaluate((n) => { const a = [...cine.pessoas.values()].find((x) => x.avatar.dados.nome === n).avatar; return { comida: a.servido, emote: a.emote, gaiola: !!a.gaiola, mordendo: a.mordida != null, p: a.dados.p }; }, nome);

// Lanchonete
const balcao = await ana.evaluate(() => cine.mundo.tema.petisco);
await teletransportar(ana, balcao.x + 0.9, balcao.z, Math.PI / 2, -0.1);
conferir("o balcão abre a lanchonete", await ate(ana, () => /lanchonete/.test(document.getElementById("acao").textContent)));
await ana.keyboard.press("e");
await ana.waitForSelector("#d-comida[open]");
await foto(ana, "cardapio");
await teletransportar(ana, 0, 7, 0, 0);
await teletransportar(bia, 0, 4.6, Math.PI, -0.2);
await ana.click('#comidas button:has-text("Cachorro")');
conferir("os outros veem a comida na mão", await ate(bia, () => [...cine.pessoas.values()].some((x) => x.avatar.servido === 1)));
await dormir(900);
await foto(bia, "com-lanche");
await foto(ana, "primeira-pessoa");
await ana.keyboard.press("p");
conferir("P come, e os outros veem", await ate(bia, () => [...cine.pessoas.values()].some((x) => x.avatar.mordida != null), null, 4000));
for (const [n, nome] of [[2, "Nachos"], [3, "Refrigerante"], [4, "Chocolate"], [5, "Algodão"], [6, "Pizza"], [0, "Pipoca"]]) {
  await ana.evaluate(() => document.getElementById("d-comida").showModal());
  await ana.click(`#comidas button:has-text("${nome}")`);
  conferir(`${nome} aparece para os outros`, await ate(bia, (n) => [...cine.pessoas.values()].some((x) => x.avatar.servido === n), n, 5000));
  await dormir(500);
  if (n) await foto(bia, `comida-${n}`);
}

// Passinho novo
await ana.keyboard.press("g");
await ana.keyboard.press("6");
conferir("o outro vê o passinho do Jamal", await ate(bia, () => [...cine.pessoas.values()].some((x) => x.avatar.emote === 5)));
for (let i = 0; i < 4; i++) {
  await dormir(650);
  await foto(bia, `passinho-${i}`);
}
await ana.keyboard.press("g");
await ana.keyboard.press("6");

// Castigo: com duas outras pessoas, precisa dos dois votos.
const votar = async (p, nome) => {
  if (await p.evaluate(() => document.getElementById("lista").hidden)) await p.click("#abrir-pessoas");
  await p.click(`#lista button[title="Chamar o lanterninha para ${nome}"]`);
};
await votar(bia, "Ana");
await dormir(600);
conferir("um voto só não castiga", !(await outro(bia, "Ana")).gaiola && await ana.evaluate(() => !cine.eu.castigoAte));
await votar(caio, "Ana");
conferir("com dois votos, Ana vai para o castigo", await ate(ana, () => !document.getElementById("castigo").hidden));
conferir("os outros veem a gaiola e a comida some", await ate(bia, () => [...cine.pessoas.values()].some((x) => x.avatar.gaiola && x.avatar.servido === -1)));
await teletransportar(bia, 0, 5.6, 0, -0.2);
const onde = await ana.evaluate(() => ({ ...cine.eu.pos }));
await teletransportar(bia, onde.x, onde.z - 3, Math.PI, -0.1);
await dormir(900);
await foto(bia, "gaiola");
await foto(ana, "de-castigo");
await ana.keyboard.down("w");
await ana.keyboard.press("g");
await ana.keyboard.press("p");
await dormir(700);
await ana.keyboard.up("w");
conferir("de castigo não anda, não dança e não come", await ana.evaluate((o) => Math.hypot(cine.eu.pos.x - o.x, cine.eu.pos.z - o.z) < 0.01 && document.getElementById("emotes").hidden && cine.eu.comida === -1, onde));

// Sair e voltar não livra.
await ana.reload();
await ana.fill("#nome", "Ana");
await ana.click("#entrar");
conferir("sair e voltar não livra do castigo", await ate(ana, () => !document.getElementById("castigo").hidden, null, 20_000));
conferir("o castigo acaba sozinho", await ate(ana, () => document.getElementById("castigo").hidden, null, 75_000));
conferir("a gaiola some para os outros", await ate(bia, () => [...cine.pessoas.values()].every((x) => !x.avatar.gaiola)));
await encerrar();
