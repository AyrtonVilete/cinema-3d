// A página do PC da lan house sozinha, sem a sala: dois PCs ligados por mensagens entre as páginas.
import { BASE, ate, conferir, dormir, encerrar, navegador } from "./apoio.mjs";
import { arquivosDoCs } from "./cs-teste.mjs";
import { separar, doMapa } from "../public/js/csarquivos.js";

const cs = arquivosDoCs(["de_teste"], 1) /* um lugar por time: nascem um na mira do outro */;
// O config.cfg do CS original liga os menus gráficos, que o motor não tem.
cs.set("Half-Life/cstrike/config.cfg", Buffer.from('bind "m" "chooseteam"\nsetinfo "_vgui_menus" "1"\n'));
const nomes = [...cs.keys()];
const { arquivos } = separar(nomes);
const pacote = arquivos.filter(([c]) => doMapa(c, "de_teste")).map(([c, i]) => [c, cs.get(nomes[i]).toString("base64")]);
const ctx = await navegador.newContext({ viewport: { width: 640, height: 400 } });
const p = await ctx.newPage();
const linhas = [];
if (process.env.VER) setInterval(() => { while (linhas.length) console.log("::", linhas.shift().slice(0, 900)); }, 200);
p.on("console", (m) => linhas.push(m.text()));
p.on("response", (r) => /lan\/|404/.test(r.status() + r.url()) && linhas.push(`${r.status()} ${r.url()}`));
p.on("pageerror", (e) => linhas.push(`ERRO ${e.stack}`));
await p.goto(`${BASE}/icone.svg`).catch(() => {});
await p.goto(`${BASE}/?sala=x`);
const abrir = (n) => p.evaluate(async ([n, pacote]) => {
  const f = Object.assign(document.createElement("iframe"), { src: "/lan/", width: 320, height: 240 });
  f.style.cssText = `position:fixed;z-index:99;top:0;left:${n * 320}px;border:0`;
  document.body.append(f);
  await new Promise((r) => (f.onload = r));
  window.pcs ??= [];
  const pc = pcs[n] = f.contentWindow.pcDaLan;
  const arquivos = pacote.map(([c, b]) => [c, async () => new Blob([Uint8Array.from(atob(b), (x) => x.charCodeAt(0))])]);
  try {
    await Promise.race([
      pc.ligar({ n, nome: `PC ${n + 1}"; quit`, arquivos, mapa: n ? null : "de_teste", servidor: 0, vagas: 8, volume: 0, enviar: (d, b) => pcs[d]?.receber(n, b.slice().buffer) }),
      new Promise((_, nao) => setTimeout(() => nao(new Error("demorou")), 25000)),
    ]);
    return "dentro";
  } catch (e) { return `${e?.stack ?? String(e)} ${e?.name}\n${pc.registro.slice(-25).join("\n")}`; }
}, [n, pacote]);
for (const n of [0, 1]) {
  const r = await abrir(n);
  conferir(`PC ${n + 1} entra na partida`, r === "dentro", r === "dentro" ? "" : r);
  if (r !== "dentro") console.log(linhas.slice(-10).join("\n"));
}
const comando = async (i, c, ms = 700) => { await p.evaluate(([i, c]) => { pcs[i].registro.push(`> ${c}`); pcs[i].comando(c); }, [i, c]); await dormir(ms); };
/** O que um PC escreveu depois do comando. */
const depois = (i, c, r) => p.evaluate(([i, c, r]) => { const l = pcs[i].registro; return l.slice(l.lastIndexOf(`> ${c}`)).some((t) => new RegExp(r, "i").test(t)); }, [i, c, r]);
await comando(0, "chooseteam", 600);
conferir("o menu de times é o de texto, mesmo com o config.cfg original", await p.evaluate(() => pcs.every((x) => !x.registro.some((t) => /touch\/chooseteam/.test(t)))));
await comando(0, "mp_freezetime 0", 100);
for (const [i, c] of [[0, "jointeam 2"], [0, "joinclass 1"], [1, "jointeam 1"], [1, "joinclass 1"]]) await comando(i, c);
await dormir(3500); // a rodada recomeça quando os dois times têm gente
await comando(0, "echo ouvindo", 50);
await comando(1, "say oi", 600);
conferir("a conversa atravessa a rede", await depois(0, "echo ouvindo", "misc/talk")); // o aviso sonoro da mensagem
await p.screenshot({ path: "test/capturas/lan-pagina.png" });
await comando(0, "echo cuidado", 50);
for (let i = 0; i < 12; i++) {
  await comando(1, "+attack", 60);
  await comando(1, "-attack", 180);
}
await dormir(500);
if (process.env.VER) console.log(await p.evaluate(() => pcs.map((x) => x.registro.slice(-25).join("\n")).join("\n=====\n")));
conferir("o tiro de um PC derruba o outro", await depois(0, "echo cuidado", "killed|pl_die|player/(die|death|bhit|headshot)"));
await encerrar();
