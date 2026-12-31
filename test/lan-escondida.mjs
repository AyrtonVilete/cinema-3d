// O dono da partida troca de aba. Aqui o navegador freia abas escondidas como na vida real
// (os outros testes desligam isso), e mesmo assim a partida tem de continuar para quem joga.
import { rmSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { chromium } from "playwright-core";
import { arquivosDoCs } from "./cs-teste.mjs";

const BASE = process.env.BASE ?? "http://localhost:8787";
let falhas = 0;
const conferir = (nome, ok, d = "") => { if (!ok) falhas++; console.log(`${ok ? "OK   " : "FALHA"} ${nome}${d === "" ? "" : ` (${d})`}`); };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const pasta = join(tmpdir(), `cine-escondida-${process.pid}`);
process.on("exit", () => rmSync(pasta, { recursive: true, force: true })); // também se o teste quebrar
for (const [c, b] of arquivosDoCs(["de_teste"], 1)) {
  await mkdir(dirname(join(pasta, c)), { recursive: true });
  await writeFile(join(pasta, c), b);
}
const navegador = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-audio-output"] });
const ctx = await navegador.newContext({ viewport: { width: 640, height: 480 } });
const sala = `escondida-${Math.random().toString(36).slice(2, 10)}`;
const ate = (p, f, ms = 40_000) => p.waitForFunction(f, null, { timeout: ms, polling: 200 }).then(() => true, () => false);
async function entrar(nome, n) {
  const p = await ctx.newPage();
  // As duas dividem o navegador aqui; sem uma marca para cada, a segunda derrubaria a primeira.
  await p.addInitScript(() => localStorage.removeItem("cine-pipoca-navegador"));
  p.on("crash", () => conferir(`a aba de ${nome} caiu`, false));
  await p.goto(`${BASE}/?sala=${sala}&area=lan`);
  await p.fill("#nome", nome);
  await p.uncheck("#com-mic");
  await p.click("#entrar");
  await p.waitForSelector("#barra");
  await p.evaluate((n) => { cine.rede.enviar({ t: "sentar", n }); }, n);
  await ate(p, () => cine.eu.assento >= 0);
  await p.evaluate(() => cine.lan.abrir());
  await ate(p, () => cine.lan.copia !== undefined);
  if (await p.evaluate(() => !cine.lan.copia)) await p.setInputFiles("#lan-pasta", join(pasta, "Half-Life"));
  return p;
}
const ana = await entrar("Ana", 0);
await ana.waitForSelector("#lan-criar:not([hidden])");
await ana.click("#lan-criar button");
conferir("a dona abre a partida", await ate(ana, () => cine.lan.partida.pronta));
const bia = await entrar("Bia", 1);
await bia.waitForSelector("#lan-entrar:not([hidden]):not([disabled])");
await bia.bringToFront();
await bia.click("#lan-entrar");
conferir("dá para entrar com a dona em outra aba", await ate(bia, () => cine.lan.local?.pronto));
const comando = (p, c) => Promise.race([p.evaluate((c) => cine.lan.local.api.comando(c), c), dormir(3000)]);
for (const [p, c] of [[ana, "jointeam 2"], [ana, "joinclass 1"], [bia, "jointeam 1"], [bia, "joinclass 1"]]) { await comando(p, c); await dormir(700); }
let mudos = 0;
const pior = [];
for (let s = 0; s < 14; s++) {
  await dormir(700);
  await comando(bia, s % 2 ? "-forward" : "+forward");
  const t = Date.now();
  const r = await Promise.race([ana.evaluate(() => 1), dormir(2500)]);
  if (!r) mudos++;
  pior.push(Date.now() - t);
}
conferir("a aba escondida responde o tempo todo", mudos === 0, `pior resposta ${Math.max(...pior)} ms`);
const pings = [];
for (let i = 0; i < 5; i++) {
  await bia.evaluate(() => { const { api } = cine.lan.local; api.registro.push("> status"); api.comando("status"); });
  await dormir(1200);
  const linha = await bia.evaluate(() => { const l = cine.lan.local.api.registro; return l.slice(l.lastIndexOf("> status")).find((t) => /Bia/.test(t)) ?? ""; });
  pings.push(+(/\]\s+\d+\s+-?\d+\s+(\d+)/.exec(linha)?.[1] ?? 9999));
}
// Com a dona à vista são uns 11 ms; escondida, o navegador dá menos vez à aba dela.
conferir("a partida continua viva para quem joga", [...pings].sort((a, b) => a - b)[2] < 120, `ping ${pings.join(", ")} ms`);
await ana.bringToFront();
await dormir(1500);
await comando(bia, "echo voltou");
await comando(bia, "status");
conferir("a dona volta e segue na partida", await ate(bia, () => { const l = cine.lan.local.api.registro; return l.slice(l.findLastIndex((t) => /voltou/.test(t))).some((t) => /# score/.test(t)); }, 5000));
await navegador.close();
console.log(falhas ? `\n${falhas} falha(s).` : "\nTudo certo.");
process.exit(falhas ? 1 : 0);
