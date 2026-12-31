// A escolha do personagem na entrada: a prévia muda, fica junto das escolhas no celular, e é esse
// o personagem que os outros veem. Dentro da sala não há onde trocar.
import { join } from "node:path";
import { BASE, CAPTURAS, ate, conferir, dormir, encerrar, entrar, navegador, sala } from "./apoio.mjs";

const bia = await entrar("Bia", { area: "saguao", mic: false });
const contexto = await navegador.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
// Sem isto o começo é sorteado, e quem começa homem volta ao penteado que tinha.
await contexto.addInitScript(() => localStorage.getItem("cine-pipoca") || localStorage.setItem("cine-pipoca", JSON.stringify({ estilo: 2 })));
const p = await contexto.newPage();
await p.goto(`${BASE}/?sala=${sala}&area=saguao`);
await dormir(1500);
const previa = async () => { await dormir(400); return (await p.locator("#provador").screenshot()).toString("base64"); };
const aba = (nome) => p.click(`#abas [data-aba="${nome}"]`);
const escolher = (caixa, n) => p.click(`#${caixa} button:nth-child(${n})`);
const ABAS = [
  ["Corpo", [["personagens", 2, "tipo"], ["parte-pele", 5, "pele"]]],
  ["Cabelo", [["parte-penteado", 8, "penteado"], ["parte-tinta", 9, "cor do cabelo"]]],
  ["Rosto", [["parte-olho", 8, "olhos"], ["parte-oculos", 4, "óculos"], ["parte-barba", 4, "barba"]]],
  ["Roupa", [["parte-roupa", 9, "roupa"], ["cores", 5, "cor da roupa"], ["parte-baixo", 4, "parte de baixo"], ["parte-corBaixo", 7, "cor de baixo"], ["parte-tenis", 3, "tênis"]]],
  ["Extras", [["parte-costas", 3, "costas"], ["acessorios", 6, "acessório"]]],
];
// Parte de um visual conhecido: a primeira opção de tudo.
for (const [nome, partes] of ABAS) {
  await aba(nome);
  for (const [caixa] of partes) await escolher(caixa, 1).catch(() => {});
}
const iguais = [];
for (const [nome, partes] of ABAS) {
  await aba(nome);
  await dormir(500);
  let antes = await previa();
  for (const [caixa, n, parte] of partes) {
    await escolher(caixa, n);
    const agora = await previa();
    if (agora === antes) iguais.push(parte);
    antes = agora;
  }
}
conferir("a prévia muda com cada uma das 14 escolhas", !iguais.length, iguais.join());
await aba("Corpo");
await escolher("personagens", 3);
conferir("robô: sem pele nem cabelo, com cor do metal", await p.evaluate(() => !document.getElementById("parte-pele") && !!document.getElementById("parte-metal")));
await escolher("personagens", 4);
conferir("android: pele e metal, e o penteado volta", await p.evaluate(() => !!document.getElementById("parte-pele") && !!document.getElementById("parte-metal")));
await aba("Cabelo");
conferir("o penteado de antes voltou", await p.evaluate(() => document.querySelector("#parte-penteado [aria-pressed=true]").textContent === "Black power"));
const marcado = async (id) => { await aba(id === "barba" ? "Rosto" : "Cabelo"); return p.evaluate((i) => document.querySelector(`#parte-${i} [aria-pressed=true]`).textContent, id); };
const tipo = async (n) => { await aba("Corpo"); await escolher("personagens", n); };
await tipo(1);
await tipo(2);
conferir("de mulher para homem, cabelo e barba trocam junto", await marcado("penteado") === "Topete" && await marcado("barba") === "Por fazer");
await tipo(1);
conferir("de volta, fica como estava", await marcado("penteado") === "Black power" && await marcado("barba") === "Barba cheia");
await tipo(4);
await p.screenshot({ path: join(CAPTURAS, "entrada.png") });
await p.setViewportSize({ width: 390, height: 800 });
await dormir(300);
conferir("no celular a prévia fica logo acima das escolhas", await p.evaluate(() => {
  const [c, cores] = ["provador", "abas"].map((id) => document.getElementById(id).getBoundingClientRect());
  return c.height > 150 && c.bottom <= cores.top && cores.top - c.bottom < 80;
}));
await p.setViewportSize({ width: 1280, height: 800 });
await p.fill("#nome", "Caio");
await p.click("#ingresso button[type=submit], #ingresso .canhoto .principal");
conferir("entra na sala", await ate(p, () => cine.eu.dentro));
conferir("os outros veem o personagem escolhido", await ate(bia, () => [...cine.pessoas.values()].some(({ avatar: { dados: d } }) => d.nome === "Caio" && d.visual.tipo === 3 && d.visual.penteado === 7 && d.visual.costas === 2 && d.acess === 5)));
conferir("lá dentro não há onde trocar", await p.evaluate(() => ["provador", "abas", "partes", "sortear"].every((id) => !document.getElementById(id).checkVisibility())));
await p.reload();
await dormir(1200);
conferir("na volta, o personagem está como ficou", await p.evaluate(() => document.querySelector("#personagens [aria-pressed=true]").textContent === "Android"));
await encerrar();
